using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Arquivos do site embutidos na DLL.</summary>
public static class Arquivos
{
    private static readonly Dictionary<string, (byte[] Dados, string Tipo)> _itens = Carregar();

    /// <summary>Muda quando qualquer arquivo muda: o navegador nunca usa versão velha.</summary>
    public static string Versao { get; } = CalcularVersao();

    public static bool TryGet(string nome, out byte[] dados, out string tipo)
    {
        var achou = _itens.TryGetValue(nome, out var i);
        dados = i.Dados ?? [];
        tipo = i.Tipo ?? string.Empty;
        return achou;
    }

    private static Dictionary<string, (byte[] Dados, string Tipo)> Carregar()
    {
        var d = new Dictionary<string, (byte[] Dados, string Tipo)>(StringComparer.OrdinalIgnoreCase);
        foreach (var (nome, tipo) in new[]
        {
            ("pobreflix.js", "text/javascript; charset=utf-8"),
            ("pobreflix-player.js", "text/javascript; charset=utf-8"),
            ("pobreflix-tema.css", "text/css; charset=utf-8"),
            ("pobreflix-logo.svg", "image/svg+xml")
        })
        {
            using var s = typeof(Arquivos).Assembly.GetManifestResourceStream("Jellyfin.Plugin.Pobreflix.Web." + nome)
                ?? throw new InvalidOperationException("Recurso ausente: " + nome);
            using var m = new MemoryStream();
            s.CopyTo(m);
            d[nome] = (m.ToArray(), tipo);
        }

        return d;
    }

    private static string CalcularVersao()
    {
        using var h = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var k in _itens.Keys.Order(StringComparer.Ordinal))
        {
            h.AppendData(_itens[k].Dados);
        }

        return Convert.ToHexString(h.GetHashAndReset())[..10].ToLowerInvariant();
    }
}

/// <summary>
/// Acrescenta uma linha (o script) na página principal, só na hora de enviar.
/// Nenhum arquivo do Jellyfin é alterado: desinstalar o plugin remove tudo.
/// </summary>
public class PaginaInicialFilter(ILogger<PaginaInicialFilter> logger) : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(Tratar);
        next(app);
    };

    private static string Linha(PluginConfiguration cfg)
    {
        var url = (cfg.PedidosUrl ?? string.Empty).Trim();
        var valido = Uri.TryCreate(url, UriKind.Absolute, out var uri)
            && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
        var json = JsonSerializer.Serialize(new
        {
            pedidos = valido ? uri!.AbsoluteUri.TrimEnd('/') : string.Empty,
            login = cfg.TelaLogin,
            bib = cfg.PaginasBiblioteca,
            top10 = cfg.Top10,
            temas = cfg.FileirasTematicas,
            player = cfg.Player,
            android = cfg.PlayerAndroid,
            busca = cfg.Busca,
            novidades = cfg.Novidades,
            sagas = cfg.Sagas,
            ainda = cfg.AindaAssistindo
        });
        /* endereço relativo a /web/: funciona também quando o Jellyfin usa URL base */
        return $"<script defer src=\"../Pobreflix/web/pobreflix.js?v={Arquivos.Versao}\" data-pobreflix data-cfg=\"{WebUtility.HtmlEncode(json)}\"></script>";
    }

    private async Task Tratar(HttpContext ctx, RequestDelegate next)
    {
        var caminho = ctx.Request.Path.Value ?? string.Empty;
        var pagina = caminho.EndsWith("/web/", StringComparison.OrdinalIgnoreCase)
            || caminho.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase);
        var cfg = Plugin.Instance?.Configuration;
        if (!pagina || !HttpMethods.IsGet(ctx.Request.Method) || cfg is null || !cfg.Ativo)
        {
            await next(ctx).ConfigureAwait(false);
            return;
        }

        /* precisa do HTML inteiro e sem compactar */
        foreach (var h in new[] { "Accept-Encoding", "If-None-Match", "If-Modified-Since", "Range" })
        {
            ctx.Request.Headers.Remove(h);
        }

        var original = ctx.Response.Body;
        using var buffer = new MemoryStream();
        ctx.Response.Body = buffer;
        try
        {
            await next(ctx).ConfigureAwait(false);
        }
        finally
        {
            ctx.Response.Body = original;
        }

        var dados = buffer.ToArray();
        if (ctx.Response.StatusCode == StatusCodes.Status200OK
            && (ctx.Response.ContentType ?? string.Empty).Contains("text/html", StringComparison.OrdinalIgnoreCase))
        {
            var html = Encoding.UTF8.GetString(dados);
            var fim = html.LastIndexOf("</head>", StringComparison.OrdinalIgnoreCase);
            if (fim < 0)
            {
                logger.LogWarning("Pobreflix: página principal sem </head>, visual não aplicado");
            }
            else if (!html.Contains("data-pobreflix", StringComparison.Ordinal))
            {
                dados = Encoding.UTF8.GetBytes(html.Insert(fim, Linha(cfg)));
            }

            ctx.Response.Headers.Remove("ETag");
            ctx.Response.Headers.Remove("Last-Modified");
            ctx.Response.Headers.CacheControl = "no-cache";
        }

        if (dados.Length > 0)
        {
            ctx.Response.ContentLength = dados.Length;
            await original.WriteAsync(dados, ctx.RequestAborted).ConfigureAwait(false);
        }
    }
}

[ApiController]
[Route("Pobreflix")]
public class PobreflixController(Ranking ranking, Disponibilidade disponibilidade, Versoes versoes, Sagas sagas) : ControllerBase
{
    /// <summary>Arquivos do visual. Públicos porque a tela de login também usa.</summary>
    [HttpGet("web/{nome}")]
    [AllowAnonymous]
    public ActionResult Arquivo(string nome)
    {
        if (!Arquivos.TryGet(nome, out var dados, out var tipo))
        {
            return NotFound();
        }

        Response.Headers.CacheControl = Request.Query.ContainsKey("v") ? "public, max-age=31536000, immutable" : "public, max-age=3600";
        return File(dados, tipo);
    }

    /// <summary>Só a ordem dos títulos: sem nomes, contagens ou histórico. Exige login.</summary>
    [HttpGet("Top10")]
    [Authorize]
    public ActionResult<ResultadoTop10> Top10() => ranking.Obter();

    /// <summary>Dos títulos enviados, devolve os que estão numa pasta fora do ar. Exige login.</summary>
    [HttpPost("ForaDoAr")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<string>>> ForaDoAr([FromBody] Guid[] ids) =>
        ids.Length > 500 ? BadRequest() : Ok(await disponibilidade.ForaDoAr(ids).ConfigureAwait(false));

    /// <summary>Dos títulos enviados, quais não tocam agora e quais tocam por outra cópia. Exige login.</summary>
    [HttpPost("Disponibilidade")]
    [Authorize]
    public async Task<ActionResult<Situacao>> Conferir([FromBody] Guid[] ids)
    {
        if (ids.Length > 500)
        {
            return BadRequest();
        }

        return Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var uid)
            ? Ok(await disponibilidade.Conferir(ids, uid).ConfigureAwait(false))
            : Unauthorized();
    }

    /// <summary>As cópias de um filme ou episódio; vazio quando só há uma. Exige login.</summary>
    [HttpGet("Versoes/{id}")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<Versao>>> ListarVersoes(Guid id) =>
        Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var uid)
            ? Ok(await versoes.Listar(id, uid).ConfigureAwait(false))
            : Unauthorized();

    /// <summary>Coleções com dois filmes ou mais que este usuário pode ver. Exige login.</summary>
    [HttpGet("Sagas")]
    [Authorize]
    public ActionResult<IReadOnlyList<Saga>> ListarSagas() =>
        Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var uid) ? Ok(sagas.Listar(uid)) : Unauthorized();
}
