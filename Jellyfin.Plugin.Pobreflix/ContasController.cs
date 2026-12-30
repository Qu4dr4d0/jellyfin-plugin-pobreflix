using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Jellyfin.Data;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Api;
using MediaBrowser.Common.Net;
using MediaBrowser.Controller.Authentication;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Net;
using MediaBrowser.Controller.Session;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Entrar com a conta do Google. O navegador vai ao Google e volta; quem troca o código pela identidade é o
/// servidor. Só entra quem já tem conta com o mesmo e-mail.
/// </summary>
public class Google(IHttpClientFactory fabrica, ILogger<Google> logger)
{
#if TESTE
    private static readonly string _raiz = Environment.GetEnvironmentVariable("PF_TESTE_GOOGLE") ?? "http://127.0.0.1:9";
    private static readonly string _ir = _raiz + "/auth", _troca = _raiz + "/token";
#else
    private const string _ir = "https://accounts.google.com/o/oauth2/v2/auth", _troca = "https://oauth2.googleapis.com/token";
#endif
    private readonly Dictionary<string, Ida> _idas = [];

    public static bool Aberto => Plugin.Instance?.Configuration is { Ativo: true, TelaLogin: true, EntrarComEmail: true } c
        && !string.IsNullOrWhiteSpace(c.GoogleId) && !string.IsNullOrWhiteSpace(c.GoogleSegredo) && Publico(c) is { Scheme: "https" };

    /// <summary>O endereço do site na internet, sem a barra do fim.</summary>
    public static Uri? Publico(PluginConfiguration c) =>
        Uri.TryCreate((c.EnderecoPublico ?? string.Empty).Trim().TrimEnd('/'), UriKind.Absolute, out var u) && u.Scheme is "http" or "https" ? u : null;

    public static string Volta(PluginConfiguration c) => Publico(c)!.AbsoluteUri.TrimEnd('/') + "/Pobreflix/Contas/Google/Volta";

    public (string Endereco, string Segredo) Comecar()
    {
        var c = Plugin.Instance!.Configuration;
        var ida = new Ida(Contas.Sorteio(), Contas.Sorteio(), Contas.Sorteio(), DateTime.UtcNow.AddMinutes(10));
        var estado = Contas.Sorteio();
        lock (_idas)
        {
            foreach (var velha in _idas.Where(i => i.Value.Ate < DateTime.UtcNow).Select(i => i.Key).ToArray())
            {
                _idas.Remove(velha);
            }

            _idas[estado] = ida;
        }

        var desafio = Convert.ToBase64String(SHA256.HashData(Encoding.ASCII.GetBytes(ida.Prova))).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return ($"{_ir}?response_type=code&scope=openid%20email&prompt=select_account&code_challenge_method=S256&code_challenge={desafio}"
            + $"&client_id={Uri.EscapeDataString(c.GoogleId.Trim())}&redirect_uri={Uri.EscapeDataString(Volta(c))}&state={estado}&nonce={ida.Nonce}", ida.Segredo);
    }

    /// <summary>O e-mail confirmado pelo Google e o segredo do navegador que começou; nulo se algo não bater.</summary>
    public async Task<(string Email, string Segredo)?> Terminar(string? estado, string? codigo)
    {
        Ida? ida;
        lock (_idas)
        {
            if (string.IsNullOrEmpty(estado) || !_idas.Remove(estado, out ida))
            {
                return null;
            }
        }

        if (string.IsNullOrEmpty(codigo) || ida.Ate < DateTime.UtcNow)
        {
            return null;
        }

        var c = Plugin.Instance!.Configuration;
        try
        {
            using var corpo = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["code"] = codigo,
                ["client_id"] = c.GoogleId.Trim(),
                ["client_secret"] = c.GoogleSegredo.Trim(),
                ["redirect_uri"] = Volta(c),
                ["grant_type"] = "authorization_code",
                ["code_verifier"] = ida.Prova
            });
            using var limite = new CancellationTokenSource(TimeSpan.FromSeconds(20));
            using var r = await fabrica.CreateClient(NamedClient.Default).PostAsync(new Uri(_troca), corpo, limite.Token).ConfigureAwait(false);
            if (!r.IsSuccessStatusCode)
            {
                logger.LogWarning("Pobreflix: o Google recusou a entrada, resposta {Codigo}", (int)r.StatusCode);
                return null;
            }

            var token = (await r.Content.ReadFromJsonAsync<JsonElement>(limite.Token).ConfigureAwait(false)).GetProperty("id_token").GetString()!;
            /* veio direto do Google, por conexão segura: não é preciso conferir a assinatura */
            var meio = token.Split('.')[1].Replace('-', '+').Replace('_', '/');
            using var d = JsonDocument.Parse(Convert.FromBase64String(meio.PadRight((meio.Length + 3) / 4 * 4, '=')));
            var j = d.RootElement;
            var confirmado = j.TryGetProperty("email_verified", out var v) && (v.ValueKind == JsonValueKind.True || (v.ValueKind == JsonValueKind.String && v.GetString() == "true"));
            return confirmado && j.GetProperty("iss").GetString() is "https://accounts.google.com" or "accounts.google.com"
                && j.GetProperty("aud").GetString() == c.GoogleId.Trim() && j.GetProperty("nonce").GetString() == ida.Nonce
                && j.GetProperty("exp").GetInt64() > DateTimeOffset.UtcNow.ToUnixTimeSeconds()
                && Carteiro.Endereco(j.GetProperty("email").GetString()) is { } email ? (email, ida.Segredo) : null;
        }
        catch (Exception e) when (e is HttpRequestException or OperationCanceledException or JsonException or KeyNotFoundException or FormatException or InvalidOperationException or IndexOutOfRangeException)
        {
            logger.LogWarning(e, "Pobreflix: entrada pelo Google");
            return null;
        }
    }

    private sealed record Ida(string Prova, string Nonce, string Segredo, DateTime Ate);
}

[ApiController]
[Route("Pobreflix/Contas")]
[RequestSizeLimit(4096)]
public class ContasController(
    Contas contas,
    Acesso acesso,
    Mural mural,
    Google google,
    Carteiro carteiro,
    Marca marca,
    IUserManager usuarios,
    ISessionManager sessoes,
    IAuthorizationContext autorizacao,
    ILogger<ContasController> logger) : ControllerBase
{
    private Guid Eu => Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var g) ? g : Guid.Empty;

    private string De => Origem.De(HttpContext);

    /* ---------- sem login ---------- */

    /// <summary>Manda o código para o e-mail. Responde igual se a conta não existir.</summary>
    [HttpPost("Codigo")]
    [AllowAnonymous]
    public ActionResult<Resposta> Codigo([FromBody] EnvioConta d)
    {
        if (!Contas.Aberto)
        {
            return new Resposta("fechado");
        }

        if (Carteiro.Endereco(d.Email) is not { } email)
        {
            return new Resposta("invalido");
        }

        var (resultado, pedido) = contas.PedirEntrada(email, De, acesso.EsperandoEmail);
        return new Resposta(resultado, pedido);
    }

    /// <summary>Os títulos do mural de capas. A tela de entrar é pública, então esta lista também é.</summary>
    [HttpGet("Mural")]
    [AllowAnonymous]
    public ActionResult<IReadOnlyList<Quadro>> VerMural() =>
        Contas.Aberto && Plugin.Instance!.Configuration.Mural ? Ok(mural.Listar()) : Ok(Array.Empty<Quadro>());

    /// <summary>Se este nome serve. Não diz o motivo quando não serve, e as tentativas são contadas.</summary>
    [HttpPost("NomeServe")]
    [AllowAnonymous]
    public async Task<ActionResult<Resposta>> NomeServe([FromBody] DadosPerfil d) =>
        Eu == Guid.Empty && !(Contas.Aberto && Acesso.Aberto) ? new Resposta("fechado") : new Resposta(await acesso.NomeServe(d.Nome, Eu, De).ConfigureAwait(false));

    [HttpPost("Entrar")]
    [AllowAnonymous]
    public async Task<ActionResult<Resposta>> Entrar([FromBody] EnvioConta d)
    {
        if (!Contas.Aberto)
        {
            return new Resposta("fechado");
        }

        var (dono, erro) = contas.Conferir(d.Pedido, d.Codigo, De);
        return erro.Length > 0 ? new Resposta(erro) : await Abrir(dono).ConfigureAwait(false);
    }

    [HttpPost("Google")]
    [AllowAnonymous]
    public ActionResult<Resposta> IrAoGoogle()
    {
        if (!Google.Aberto)
        {
            return new Resposta("fechado");
        }

        var (endereco, segredo) = google.Comecar();
        return new Resposta("ok", segredo, Endereco: endereco);
    }

    /// <summary>O Google devolve a pessoa aqui. O bilhete só serve no navegador que começou.</summary>
    [HttpGet("Google/Volta")]
    [AllowAnonymous]
    public async Task<ActionResult> VoltaDoGoogle([FromQuery] string? state, [FromQuery] string? code)
    {
        Response.Headers.CacheControl = "no-store";
        Response.Headers["Referrer-Policy"] = "no-referrer";
        const string Login = "../../../web/#/login?";
        if (!Google.Aberto || await google.Terminar(state, code).ConfigureAwait(false) is not { } r)
        {
            return Redirect(Login + "pfge=falhou");
        }

        return contas.DonoDoEmail(r.Email) is { } dono
            ? Redirect(Login + "pfg=" + contas.NovoBilhete(dono, r.Segredo, TimeSpan.FromMinutes(2)))
            : Redirect(Login + "pfge=conta");
    }

    /// <summary>Troca o bilhete do Google, ou o link feito pelo administrador, pela entrada.</summary>
    [HttpPost("Bilhete")]
    [AllowAnonymous]
    public async Task<ActionResult<Resposta>> Bilhete([FromBody] EnvioConta d) =>
        contas.UsarBilhete(d.Pedido, d.Segredo, De) is { } dono ? await Abrir(dono).ConfigureAwait(false) : new Resposta("venceu");

    /// <summary>QR com o endereço para conectar uma TV. O código é o da Conexão rápida do Jellyfin.</summary>
    [HttpGet("Qr/{codigo:regex(^[[0-9]]{{6}}$)}")]
    [AllowAnonymous]
    public ActionResult Desenho(string codigo)
    {
        var raiz = Plugin.Instance?.Configuration is { } c && Google.Publico(c) is { } u ? u.AbsoluteUri.TrimEnd('/') : $"{Request.Scheme}://{Request.Host}{Request.PathBase}";
        return Qr.Fazer($"{raiz}/tv?c={codigo}") is { } qr ? new JsonResult(new { qr.Lado, Traco = qr.Traco(0), Endereco = raiz[(raiz.IndexOf("//", StringComparison.Ordinal) + 2)..] + "/tv" }, new JsonSerializerOptions()) : NotFound();
    }

    /* ---------- com login ---------- */

    [HttpGet]
    [Authorize]
    public ActionResult<ContaVista> Ver()
    {
        Response.Headers.CacheControl = "no-store";
        if (contas.De(Eu) is not { } c)
        {
            return Unauthorized();
        }

        var dono = c.Dono == Eu;
        return new ContaVista(
            Contas.ComPerfis,
            Contas.Aberto,
            Eu,
            dono,
            contas.Infantil(Eu),
            Contas.MaxPerfis,
            dono ? c.Email : null,
            c.Email is not null,
            c.SemSenha,
            dono && c.Perfis[0].Pin is null && usuarios.GetUserById(Eu)?.HasPermission(PermissionKind.IsAdministrator) == true,
            [.. c.Perfis.Where(p => Contas.ComPerfis || p.Usuario == Eu).Select(p => Mostrar(p, c.Dono))]);
    }

    private PerfilVisto Mostrar(Perfil p, Guid dono)
    {
        var u = usuarios.GetUserById(p.Usuario);
        return new PerfilVisto(p.Usuario, p.Nome, p.Infantil, p.Pin is not null, p.Usuario == dono, Fotos.Ligado && u is not null ? Fotos.Atual(u) : null, u?.ProfileImage is not null);
    }

    /// <summary>O próprio nome. Vale mesmo com e-mail e perfis desligados.</summary>
    [HttpPost("Nome")]
    [Authorize]
    public async Task<ActionResult<Resposta>> Nome([FromBody] DadosPerfil d) => new Resposta(await contas.MudarNome(Eu, d.Nome).ConfigureAwait(false));

    [HttpPost("Perfis")]
    [Authorize]
    public async Task<ActionResult<Resposta>> Criar([FromBody] DadosPerfil d) =>
        Contas.ComPerfis ? new Resposta(await contas.CriarPerfil(Eu, d).ConfigureAwait(false)) : new Resposta("fechado");

    [HttpPost("Perfis/{id:guid}")]
    [Authorize]
    public async Task<ActionResult<Resposta>> Mudar(Guid id, [FromBody] DadosPerfil d) =>
        Contas.ComPerfis ? new Resposta(await contas.MudarPerfil(Eu, id, d).ConfigureAwait(false)) : new Resposta("fechado");

    [HttpDelete("Perfis/{id:guid}")]
    [Authorize]
    public async Task<ActionResult<Resposta>> Apagar(Guid id) =>
        Contas.ComPerfis ? new Resposta(await contas.ApagarPerfil(Eu, id).ConfigureAwait(false)) : new Resposta("fechado");

    /// <summary>Troca de perfil neste aparelho. Escolher o mesmo só confere o PIN.</summary>
    [HttpPost("Perfis/{id:guid}/Entrar")]
    [Authorize]
    public async Task<ActionResult<Resposta>> Trocar(Guid id, [FromBody] EnvioConta d)
    {
        if (!Contas.ComPerfis || contas.De(Eu) is not { } c || c.Perfis.FirstOrDefault(p => p.Usuario == id) is not { } perfil)
        {
            return new Resposta("sumiu");
        }

        var r = await contas.PodeEntrar(c, perfil, d.Pin, d.Pedido, d.Codigo, De).ConfigureAwait(false);
        if (r != "ok" || id == Eu)
        {
            return new Resposta(r);
        }

        var velho = (await autorizacao.GetAuthorizationInfo(Request).ConfigureAwait(false)).Token;
        var nova = await Abrir(id).ConfigureAwait(false);
        if (nova.Value is { Resultado: "ok" } && !string.IsNullOrEmpty(velho))
        {
            /* a página ainda pode ter pedidos no caminho com a entrada antiga: ela acaba um pouco depois */
            _ = Task.Run(async () =>
            {
                try
                {
                    await Task.Delay(TimeSpan.FromSeconds(15)).ConfigureAwait(false);
                    await sessoes.Logout(velho).ConfigureAwait(false);
                }
                catch (Exception e)
                {
                    logger.LogWarning(e, "Pobreflix: saída do perfil anterior");
                }
            });
        }

        return nova;
    }

    /// <summary>Esqueceu o PIN: um código vai para o e-mail da conta.</summary>
    [HttpPost("Perfis/{id:guid}/EsqueciPin")]
    [Authorize]
    public ActionResult<Resposta> EsqueciPin(Guid id)
    {
        if (!Contas.Aberto || contas.De(Eu) is not { Email: not null } c || c.Perfis.All(p => p.Usuario != id))
        {
            return new Resposta("fechado");
        }

        return contas.PedirPin(c, id, De) is { } pedido ? new Resposta("ok", pedido) : new Resposta("espere");
    }

    [HttpPost("Email")]
    [Authorize]
    public ActionResult<Resposta> NovoEmail([FromBody] EnvioConta d)
    {
        if (!Contas.Aberto)
        {
            return new Resposta("fechado");
        }

        if (contas.De(Eu) is not { } c || c.Dono != Eu)
        {
            return new Resposta("dono");
        }

        return Carteiro.Endereco(d.Email) is not { } email ? new Resposta("invalido")
            : contas.PedirEmail(Eu, email, De) is { } id ? new Resposta("ok", id) : new Resposta("espere");
    }

    [HttpPost("Email/Confirmar")]
    [Authorize]
    public async Task<ActionResult<Resposta>> ConfirmarEmail([FromBody] EnvioConta d) =>
        new Resposta(await contas.ConfirmarEmail(Eu, d.Pedido, d.Codigo, De).ConfigureAwait(false));

    [HttpGet("Aparelhos")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<AparelhoVisto>>> VerAparelhos() =>
        contas.De(Eu) is { } c && c.Dono == Eu ? Ok(contas.Aparelhos(c, await Atual().ConfigureAwait(false))) : Forbid();

    /// <summary>Sai de um aparelho; sem número, de todos os outros.</summary>
    [HttpDelete("Aparelhos/{id:int?}")]
    [Authorize]
    public async Task<ActionResult> SairDe(int? id = null)
    {
        if (contas.De(Eu) is not { } c || c.Dono != Eu)
        {
            return Forbid();
        }

        await contas.SairDe(c, id, await Atual().ConfigureAwait(false)).ConfigureAwait(false);
        return NoContent();
    }

    private async Task<string?> Atual() => (await autorizacao.GetAuthorizationInfo(Request).ConfigureAwait(false)).Token;

    /* ---------- administradores ---------- */

    [HttpGet("Todas")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult<PainelContas> VerTodas()
    {
        Response.Headers.CacheControl = "no-store";
        return new PainelContas(
            Contas.Aberto,
            Google.Aberto,
            carteiro.UltimoErro,
            Plugin.Instance?.Configuration is { } c && Google.Publico(c) is not null ? Google.Volta(c) : string.Empty,
            [.. contas.Listar().Select(x => new ContaNoPainel(x.Dono, usuarios.GetUserById(x.Dono)?.Username ?? x.Perfis[0].Nome, x.Email, x.Perfis.Any(p => p.Pin is not null), [.. x.Perfis.Select(p => p.Nome)])).OrderBy(x => x.Usuario, StringComparer.CurrentCultureIgnoreCase)]);
    }

    /// <summary>Link que entra direto, para quando o e-mail não chega. Vale uma vez, por uma hora.</summary>
    [HttpPost("{dono:guid}/Link")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult<Resposta> Link(Guid dono) =>
        contas.De(dono) is { } c && c.Dono == dono ? new Resposta("ok", contas.NovoBilhete(dono, string.Empty, TimeSpan.FromHours(1))) : new Resposta("sumiu");

    [HttpPost("{dono:guid}/Email")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<Resposta>> PorEmail(Guid dono, [FromBody] EnvioConta d)
    {
        var email = Carteiro.Endereco(d.Email);
        return email is null && !string.IsNullOrWhiteSpace(d.Email) ? new Resposta("invalido") : new Resposta(await contas.GuardarEmail(dono, email).ConfigureAwait(false));
    }

    [HttpPost("{dono:guid}/SemPin")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<Resposta>> SemPin(Guid dono)
    {
        await contas.TirarPins(dono).ConfigureAwait(false);
        return new Resposta("ok");
    }

    /// <summary>E-mail de teste, para conferir a chave.</summary>
    [HttpPost("Testar")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<Resposta>> Testar([FromBody] EnvioConta d) =>
        Carteiro.Endereco(d.Email) is not { } email ? new Resposta("invalido")
            : await carteiro.Enviar(email, "Teste do " + marca.Nome, "Funcionou", "Se você está lendo isto, os e-mails do servidor estão chegando.").ConfigureAwait(false)
                ? new Resposta("ok") : new Resposta("falhou", carteiro.UltimoErro);

    /// <summary>Abre a sessão como a Conexão rápida do Jellyfin faz, para o aparelho que está pedindo.</summary>
    private async Task<ActionResult<Resposta>> Abrir(Guid uid)
    {
        Response.Headers.CacheControl = "no-store";
        if (usuarios.GetUserById(uid) is not { } u || u.HasPermission(PermissionKind.IsDisabled))
        {
            return new Resposta("sumiu");
        }

        var a = await autorizacao.GetAuthorizationInfo(Request).ConfigureAwait(false);
        if (string.IsNullOrEmpty(a.DeviceId) || string.IsNullOrEmpty(a.Client))
        {
            return BadRequest();
        }

        try
        {
            var r = await sessoes.AuthenticateDirect(new AuthenticationRequest
            {
                UserId = uid,
                Username = u.Username,
                App = a.Client,
                AppVersion = a.Version,
                DeviceId = a.DeviceId,
                DeviceName = a.Device,
                RemoteEndPoint = De
            }).ConfigureAwait(false);
            return new Resposta("ok", Token: r.AccessToken, Usuario: uid, Servidor: r.ServerId);
        }
        catch (Exception e) when (e is AuthenticationException or SecurityException)
        {
            logger.LogWarning(e, "Pobreflix: entrada recusada pelo Jellyfin");
            return new Resposta("recusado");
        }
    }
}

public sealed record EnvioConta(string? Email, string? Pedido, string? Codigo, string? Segredo, string? Pin);

/// <summary>Resultado: ok, ou o motivo. Pedido: o que volta junto com o código, ou o segredo do bilhete.</summary>
public sealed record Resposta(string Resultado, string? Pedido = null, string? Token = null, Guid? Usuario = null, string? Servidor = null, string? Endereco = null);

public sealed record PerfilVisto(Guid Id, string Nome, bool Infantil, bool Pin, bool Dono, string? Foto, bool Imagem);

public sealed record ContaVista(bool Perfis, bool ComEmail, Guid Eu, bool Dono, bool Infantil, int Maximo, string? Email, bool TemEmail, bool SemSenha, bool PinAntes, IReadOnlyList<PerfilVisto> Lista);

public sealed record ContaNoPainel(Guid Dono, string Usuario, string? Email, bool Pin, IReadOnlyList<string> Perfis);

public sealed record PainelContas(bool Aberto, bool Google, string Erro, string Volta, IReadOnlyList<ContaNoPainel> Contas);
