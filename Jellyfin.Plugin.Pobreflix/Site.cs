using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using MediaBrowser.Common.Api;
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
            ("pobreflix-tv.js", "text/javascript; charset=utf-8"),
            ("pobreflix-pedidos.js", "text/javascript; charset=utf-8"),
            ("pobreflix-contas.js", "text/javascript; charset=utf-8"),
            ("pobreflix-tema.css", "text/css; charset=utf-8")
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
/// Acrescenta o script na página principal e troca o nome e o ícone do aplicativo, só na hora de
/// enviar. Nenhum arquivo do Jellyfin é alterado: desinstalar o plugin remove tudo.
/// </summary>
public partial class PaginaInicialFilter(Marca marca, ILogger<PaginaInicialFilter> logger) : IStartupFilter
{
    private const string Cor = "#141414";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(Tratar);
        next(app);
    };

    [GeneratedRegex("<title>[^<]*</title>", RegexOptions.IgnoreCase)]
    private static partial Regex TagTitulo();

    [GeneratedRegex("<meta name=\"application-name\"[^>]*>", RegexOptions.IgnoreCase)]
    private static partial Regex TagNome();

    [GeneratedRegex("<link rel=\"(?:apple-touch-icon|(?:shortcut )?icon)\"[^>]*>", RegexOptions.IgnoreCase)]
    private static partial Regex TagsIcone();

    [GeneratedRegex("<body[^>]*>", RegexOptions.IgnoreCase)]
    private static partial Regex TagCorpo();

    /// <summary>
    /// Abertura: a marca cobre a tela desde o primeiro instante e o pobreflix.js só a tira com tudo montado.
    /// Se ele não carregar, ou passar tempo demais, ela sai sozinha.
    /// </summary>
    private const string Abertura = "<div id=\"pf-abre\" aria-hidden=\"true\"></div>"
        + "<script>setTimeout(function(){var a=document.getElementById('pf-abre');if(a&&!a.pfViva)a.remove()},12000)</script>";

    /* endereços relativos a /web/: funcionam também quando o Jellyfin usa URL base */
    private string Peca(string nome) => $"../Pobreflix/Marca/{nome}?v={marca.Versao}";

    /// <summary>Texto entre aspas dentro de uma folha de estilo na página.</summary>
    private static string TextoCss(string s) =>
        "\"" + string.Concat(s.Select(c => c is '"' or '\\' or '<' or '>' or '&' || char.IsControl(c) ? $"\\{(int)c:x} " : c.ToString())) + "\"";

    /// <summary>Enquanto o Jellyfin carrega, a marca no lugar do logo dele: logo, senão ícone, senão nome.</summary>
    private string Carregando()
    {
        var img = marca.Tem("logo") ? "logo" : marca.TemIcone ? "icone-512" : null;
        /* nome comprido: letra menor, para caber numa linha */
        var letra = (138d / marca.Nome.Length).ToString("0.#", CultureInfo.InvariantCulture);
        var css = img is null
            ? "display:flex;align-items:center;justify-content:center;width:80%;background-image:none}#reactRoot .splashLogo::before{content:" + TextoCss(marca.Nome)
                + ";overflow:hidden;color:#e3262f;font:700 min(44px," + letra + "vw)/1.3 \"Helvetica Neue\",Helvetica,Arial,sans-serif;letter-spacing:-1px;white-space:nowrap;text-overflow:ellipsis}"
            : $"width:min({(img == "logo" ? "56vw,360px" : "30vw,140px")});background-image:url({Peca(img)})}}";
        /* a mesma marca, na capa que fica por cima de tudo */
        var capa = img is null
            ? "}#pf-abre::before{content:" + TextoCss(marca.Nome) + ";max-width:80%;overflow:hidden;color:#e3262f;font:700 min(44px," + letra + "vw)/1.3 \"Helvetica Neue\",Helvetica,Arial,sans-serif;letter-spacing:-1px;white-space:nowrap;text-overflow:ellipsis}"
            : $";background-image:url({Peca(img)});background-position:center;background-repeat:no-repeat;background-size:min({(img == "logo" ? "56vw,360px" : "30vw,140px")}) auto}}";
        return $"<style>html{{background-color:{Cor}}}#reactRoot .splashLogo{{{css}"
            + $"#pf-abre{{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background-color:{Cor};transition:opacity .3s{capa}"
            + "#pf-abre.fim{opacity:0;pointer-events:none}"
            /* conexão lenta: depois de um tempo, um sinal de que continua carregando */
            + "#pf-abre::after{content:\"\";position:absolute;left:50%;top:68%;width:32px;height:32px;margin-left:-16px;box-sizing:border-box;border-radius:50%;border:3px solid rgba(255,255,255,.18);border-top-color:#e50914;opacity:0;animation:pf-abre-g .9s linear infinite,pf-abre-v .4s 3s forwards}"
            + "@keyframes pf-abre-g{to{transform:rotate(360deg)}}@keyframes pf-abre-v{to{opacity:1}}</style>"
            + $"<link rel=\"preload\" as=\"style\" href=\"../Pobreflix/web/pobreflix-tema.css?v={Arquivos.Versao}\">";
    }

    private string Linha(PluginConfiguration cfg)
    {
        var url = (cfg.PedidosUrl ?? string.Empty).Trim();
        var valido = Uri.TryCreate(url, UriKind.Absolute, out var uri)
            && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
        var json = JsonSerializer.Serialize(new
        {
            nome = marca.Nome,
            servidor = marca.NomeServidor,
            proprio = !string.IsNullOrWhiteSpace(cfg.Nome),
            meu = marca.NomePagina,
            pagina = cfg.PaginaPessoal,
            marca = marca.Versao,
            logo = marca.ProporcaoLogo,
            icone = marca.TemIcone,
            app = cfg.SugerirApp,
            foto = cfg.SugerirFoto,
            pedidos = valido ? uri!.AbsoluteUri.TrimEnd('/') : string.Empty,
            pedir = Pedidos.Aberto,
            login = cfg.TelaLogin,
            acesso = Acesso.Aberto,
            bib = cfg.PaginasBiblioteca,
            top10 = cfg.Top10,
            temas = cfg.FileirasTematicas,
            player = cfg.Player,
            android = cfg.PlayerAndroid,
            original = cfg.SoOriginal,
            busca = cfg.Busca,
            novidades = cfg.Novidades,
            sagas = cfg.Sagas,
            ainda = cfg.AindaAssistindo,
            apoio = ApoioController.Aberto,
            contas = Contas.ComPerfis || Contas.Aberto ? new { perfis = Contas.ComPerfis, email = Contas.Aberto, mural = cfg.Mural, so = cfg.SoEmail && Contas.Aberto, google = Google.Aberto ? Google.Publico(cfg)!.GetLeftPart(UriPartial.Authority) : string.Empty } : null
        });
        return $"<script defer onerror=\"var a=document.getElementById('pf-abre');if(a)a.remove()\" src=\"../Pobreflix/web/pobreflix.js?v={Arquivos.Versao}\" data-pobreflix data-cfg=\"{WebUtility.HtmlEncode(json)}\"></script>"
            + (Contas.ComPerfis || Contas.Aberto ? $"<script defer onerror=\"window.PFCT=null\" src=\"../Pobreflix/web/pobreflix-contas.js?v={Arquivos.Versao}\"></script>" : string.Empty);
    }

    /// <summary>Nome e ícone que o navegador usa na aba e ao instalar o site como aplicativo.</summary>
    private string Pagina(string html, PluginConfiguration cfg)
    {
        var nome = WebUtility.HtmlEncode(marca.Nome);
        var tags = new StringBuilder()
            .Append($"<meta name=\"application-name\" content=\"{nome}\"><meta name=\"apple-mobile-web-app-title\" content=\"{nome}\">")
            .Append("<meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black\">");
        html = TagNome().Replace(TagTitulo().Replace(html, _ => $"<title>{nome}</title>", 1), string.Empty);
        if (marca.TemIcone)
        {
            html = TagsIcone().Replace(html, string.Empty);
            tags.Append($"<link rel=\"icon\" type=\"image/png\" sizes=\"48x48\" href=\"{Peca("icone-48")}\"><link rel=\"icon\" type=\"image/png\" sizes=\"192x192\" href=\"{Peca("icone-192")}\">")
                .Append($"<link rel=\"apple-touch-icon\" sizes=\"180x180\" href=\"{Peca("icone-180")}\">");
        }

        var fim = html.LastIndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        return TagCorpo().Replace(html.Insert(fim, tags.Append(Carregando()).Append(Linha(cfg)).ToString()), m => m.Value + Abertura, 1);
    }

    private byte[]? Manifesto(byte[] original)
    {
        if (JsonNode.Parse(original) is not JsonObject m)
        {
            return null;
        }

        /* endereço de início e escopo ficam os do Jellyfin: quem já instalou continua com o mesmo aplicativo */
        m["name"] = marca.Nome;
        m["short_name"] = marca.Nome;
        m["description"] = "Filmes e séries";
        m["lang"] = "pt-BR";
        m["theme_color"] = Cor;
        m["background_color"] = Cor;
        if (marca.TemIcone)
        {
            var icones = new JsonArray();
            foreach (var (peca, lado, uso) in new[] { ("icone-192", 192, "any"), ("icone-512", 512, "any"), ("mascara-512", 512, "maskable") })
            {
                icones.Add(new JsonObject { ["src"] = Peca(peca), ["sizes"] = $"{lado}x{lado}", ["type"] = "image/png", ["purpose"] = uso });
            }

            m["icons"] = icones;
        }

        return JsonSerializer.SerializeToUtf8Bytes(m);
    }

    private async Task Tratar(HttpContext ctx, RequestDelegate next)
    {
        var caminho = ctx.Request.Path.Value ?? string.Empty;
        var pagina = caminho.EndsWith("/web/", StringComparison.OrdinalIgnoreCase)
            || caminho.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase);
        var manifesto = caminho.EndsWith("/web/manifest.json", StringComparison.OrdinalIgnoreCase);
        var cfg = Plugin.Instance?.Configuration;
        /* endereço curto para conectar uma TV pelo celular */
        if (caminho.EndsWith("/tv", StringComparison.OrdinalIgnoreCase) && caminho.Count(c => c == '/') <= 2 && HttpMethods.IsGet(ctx.Request.Method) && (Contas.ComPerfis || Contas.Aberto))
        {
            var codigo = ctx.Request.Query["c"].ToString();
            ctx.Response.Redirect("web/?pftv=" + (codigo.Length == 6 && codigo.All(char.IsAsciiDigit) ? codigo : "1"));
            return;
        }

        if (!(pagina || manifesto) || !HttpMethods.IsGet(ctx.Request.Method) || cfg is null || !cfg.Ativo)
        {
            await next(ctx).ConfigureAwait(false);
            return;
        }

        /* precisa do arquivo inteiro e sem compactar */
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
        if (ctx.Response.StatusCode == StatusCodes.Status200OK)
        {
            var mudou = false;
            try
            {
                if (manifesto)
                {
                    var novo = Manifesto(dados);
                    mudou = novo is not null;
                    dados = novo ?? dados;
                }
                else if ((ctx.Response.ContentType ?? string.Empty).Contains("text/html", StringComparison.OrdinalIgnoreCase))
                {
                    mudou = true;
                    var html = Encoding.UTF8.GetString(dados);
                    if (!html.Contains("</head>", StringComparison.OrdinalIgnoreCase))
                    {
                        logger.LogWarning("Pobreflix: página principal sem </head>, visual não aplicado");
                    }
                    else if (!html.Contains("data-pobreflix", StringComparison.Ordinal))
                    {
                        dados = Encoding.UTF8.GetBytes(Pagina(html, cfg));
                    }
                }
            }
            catch (JsonException e)
            {
                logger.LogWarning(e, "Pobreflix: manifest.json do Jellyfin não abre, enviado sem mudança");
            }

            if (mudou)
            {
                ctx.Response.Headers.Remove("ETag");
                ctx.Response.Headers.Remove("Last-Modified");
                ctx.Response.Headers.CacheControl = "no-cache";
            }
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
public class PobreflixController(Ranking ranking, Disponibilidade disponibilidade, Versoes versoes, Sagas sagas, Marca marca) : ControllerBase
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

        Guardar();
        return File(dados, tipo);
    }

    /// <summary>Logo, ícones e telas de abertura. Públicos: aparecem no login e na instalação do aplicativo.</summary>
    [HttpGet("Marca/{peca}")]
    [AllowAnonymous]
    public async Task<ActionResult> PecaDaMarca(string peca)
    {
        if (await marca.Obter(peca).ConfigureAwait(false) is not { } png)
        {
            return NotFound();
        }

        Guardar();
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(png, "image/png");
    }

    /// <summary>O que está valendo agora. Só administradores.</summary>
    [HttpGet("Marca")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult<EstadoMarca> VerMarca() => new EstadoMarca(marca.NomePadrao, marca.Tem("logo"), marca.TemIcone, marca.Versao);

    /// <summary>Troca o logo ou o ícone. Só administradores.</summary>
    [HttpPost("Marca/{tipo}")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public ActionResult GravarMarca(string tipo, [FromBody] EnvioMarca envio)
    {
        if (!Marca.TipoValido(tipo))
        {
            return NotFound();
        }

        var png = new byte[(envio.Png.Length * 3 / 4) + 3];
        return Convert.TryFromBase64String(envio.Png, png, out var n) && marca.Gravar(tipo, png[..n]) ? NoContent() : BadRequest();
    }

    /// <summary>Remove o logo ou o ícone. Só administradores.</summary>
    [HttpDelete("Marca/{tipo}")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult ApagarMarca(string tipo)
    {
        if (!Marca.TipoValido(tipo))
        {
            return NotFound();
        }

        marca.Apagar(tipo);
        return NoContent();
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

    /* com a versão no endereço, o navegador guarda por um ano; sem ela, por uma hora */
    private void Guardar() =>
        Response.Headers.CacheControl = Request.Query.ContainsKey("v") ? "public, max-age=31536000, immutable" : "public, max-age=3600";
}
