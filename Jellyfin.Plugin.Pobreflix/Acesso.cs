using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Api;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;
using MediaBrowser.Model.Cryptography;
using MediaBrowser.Model.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Pedidos de acesso feitos na tela de login. A conta só é criada quando um administrador aprova:
/// até lá existe apenas o pedido, com a senha embaralhada do mesmo jeito que o Jellyfin guarda as dele.
/// </summary>
public partial class Acesso(
    IApplicationPaths caminhos,
    IUserManager usuarios,
    ILibraryManager biblioteca,
    ISessionManager sessoes,
    ICryptoProvider cripto,
    ILogger<Acesso> logger)
{
    /// <summary>Pedidos esperando ao mesmo tempo: o endereço é público.</summary>
    public const int MaxEsperando = 20;
    private const int MaxRespondidos = 5;

    private readonly string _arquivo = Path.Combine(caminhos.DataPath, "pobreflix", "acessos.json");
    private readonly SemaphoreSlim _vez = new(1);
    private readonly Limite _envios = new(10, 60, TimeSpan.FromHours(1));
    private readonly Limite _consultas = new(20, 200, TimeSpan.FromMinutes(10));
    private List<Pedido>? _pedidos;

    public static bool Aberto => Plugin.Instance?.Configuration is { Ativo: true, TelaLogin: true, PedirAcesso: true } c && Escolhidas(c).Count > 0;

    /* mais curta que a do Jellyfin: de 3 a 16, começa com letra, sem espaço nem acento */
    [GeneratedRegex(@"^[a-z][a-z0-9_\-]{2,15}\z")]
    private static partial Regex NomeValido();

    public async Task<string> Pedir(EnvioPedido p, string origem)
    {
        if (!Aberto)
        {
            return "fechado";
        }

        var nome = (p.Nome ?? string.Empty).Trim().ToLowerInvariant();
        var quem = string.Join(' ', (p.Quem ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        if (!NomeValido().IsMatch(nome) || p.Senha is not { Length: >= 6 and <= 128 }
            || quem.Length is < 3 or > 200 || quem.Any(char.IsControl))
        {
            return "invalido";
        }

        if (!_envios.Pode(origem))
        {
            return "espere";
        }

        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            var l = Ler();
            if (l.Count(x => x.Situacao == Situacoes.Esperando) >= MaxEsperando)
            {
                return "cheio";
            }

            if (usuarios.GetUserByName(nome) is not null || Esperando(l, nome) is not null)
            {
                return "nome";
            }

            Gravar([.. l, new Pedido(Guid.NewGuid(), nome, quem, DateTime.UtcNow, Situacoes.Esperando, null, cripto.CreatePasswordHash(p.Senha).ToString())]);
            logger.LogInformation("Pobreflix: novo pedido de acesso");
            return "ok";
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>Só responde a quem sabe a senha do pedido: ninguém descobre nomes por aqui.</summary>
    public async Task<bool> EstaEsperando(EnvioPedido p, string origem)
    {
        if (string.IsNullOrEmpty(p.Nome) || p.Senha is not { Length: >= 6 and <= 128 } || !_consultas.Pode(origem))
        {
            return false;
        }

        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            return Esperando(Ler(), p.Nome)?.Senha is { } s && cripto.Verify(PasswordHash.Parse(s), p.Senha);
        }
        finally
        {
            _vez.Release();
        }
    }

    public async Task<EstadoAcesso> Ver()
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            var l = Ler();
            return new EstadoAcesso(
                Aberto,
                [.. l.Where(x => x.Situacao == Situacoes.Esperando).OrderByDescending(x => x.Em).Select(Mostrar)],
                [.. l.Where(x => x.Situacao != Situacoes.Esperando).OrderByDescending(x => x.RespondidoEm).Select(Mostrar)]);
        }
        finally
        {
            _vez.Release();
        }
    }

    public async Task<string> Responder(Guid id, bool aprovar)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            var l = Ler();
            var p = l.Find(x => x.Id == id && x.Situacao == Situacoes.Esperando);
            if (p is null)
            {
                return "sumiu";
            }

            if (aprovar)
            {
                var pastas = Pastas();
                if (pastas.Length == 0)
                {
                    return "bibliotecas";
                }

                if (usuarios.GetUserByName(p.Nome) is not null)
                {
                    return "nome";
                }

                await Criar(p, pastas).ConfigureAwait(false);
            }

            var feito = p with { Situacao = aprovar ? Situacoes.Aprovado : Situacoes.Recusado, RespondidoEm = DateTime.UtcNow, Senha = null };
            var novos = l.Select(x => x.Id == id ? feito : x).ToList();
            var ficam = novos.Where(x => x.Situacao != Situacoes.Esperando).OrderByDescending(x => x.RespondidoEm).Take(MaxRespondidos).Select(x => x.Id).ToHashSet();
            Gravar(novos.FindAll(x => x.Situacao == Situacoes.Esperando || ficam.Contains(x.Id)));
            logger.LogInformation("Pobreflix: pedido de acesso {Situacao}", feito.Situacao);
            return "ok";
        }
        finally
        {
            _vez.Release();
        }
    }

    private static HashSet<Guid> Escolhidas(PluginConfiguration c) =>
        [.. (c.AcessoBibliotecas ?? string.Empty).Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(s => Guid.TryParse(s, out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty)];

    private static Pedido? Esperando(List<Pedido> l, string nome) =>
        l.Find(x => x.Situacao == Situacoes.Esperando && string.Equals(x.Nome, nome, StringComparison.OrdinalIgnoreCase));

    private static PedidoVisto Mostrar(Pedido p) => new(p.Id, p.Nome, p.Quem, p.Em, p.Situacao, p.RespondidoEm);

    /// <summary>As bibliotecas marcadas que ainda existem.</summary>
    private Guid[] Pastas()
    {
        var c = Escolhidas(Plugin.Instance!.Configuration);
        return [.. biblioteca.GetVirtualFolders().Select(v => Guid.TryParse(v.ItemId, out var g) ? g : Guid.Empty).Where(c.Contains)];
    }

    /// <summary>
    /// O Jellyfin cria contas liberadas e sem senha. Por isso a conta nasce com um nome sorteado,
    /// recebe a senha e as permissões, e só no fim ganha o nome pedido.
    /// </summary>
    private async Task Criar(Pedido p, Guid[] pastas)
    {
        var cfg = Plugin.Instance!.Configuration;
        var provisorio = "pedido-" + Guid.NewGuid().ToString("N");
        var id = (await usuarios.CreateUserAsync(provisorio).ConfigureAwait(false)).Id;
        try
        {
            var u = usuarios.GetUserById(id)!;
            u.Password = p.Senha;
            await usuarios.UpdateUserAsync(u).ConfigureAwait(false);

            /* parte das permissões padrão do Jellyfin e fecha o que não foi escolhido */
            var pol = usuarios.GetUserDto(usuarios.GetUserById(id)!, string.Empty).Policy;
            pol.IsAdministrator = false;
            pol.IsHidden = true;
            pol.IsDisabled = false;
            pol.EnableAllFolders = false;
            pol.EnabledFolders = pastas;
            pol.EnableAllChannels = false;
            pol.EnabledChannels = [];
            pol.EnableContentDeletion = false;
            pol.EnableContentDeletionFromFolders = [];
            pol.EnableRemoteControlOfOtherUsers = false;
            pol.EnableSharedDeviceControl = false;
            pol.EnableLiveTvManagement = false;
            pol.EnableLiveTvAccess = false;
            pol.EnableCollectionManagement = false;
            pol.EnableSubtitleManagement = false;
            pol.EnableLyricManagement = false;
            pol.EnableMediaConversion = false;
            pol.EnableContentDownloading = cfg.AcessoBaixar;
            pol.EnableVideoPlaybackTranscoding = cfg.AcessoConverter;
            pol.SyncPlayAccess = cfg.AcessoGrupo ? SyncPlayUserAccessType.CreateAndJoinGroups : SyncPlayUserAccessType.None;
            await usuarios.UpdatePolicyAsync(id, pol).ConfigureAwait(false);

            if (usuarios.GetUserById(id)?.Password != p.Senha)
            {
                throw new InvalidOperationException("A senha não ficou guardada");
            }

            await sessoes.RevokeUserTokens(id, string.Empty).ConfigureAwait(false);
            await usuarios.RenameUser(id, provisorio, p.Nome).ConfigureAwait(false);
        }
        catch
        {
            /* nunca deixa para trás uma conta pela metade */
            await usuarios.DeleteUserAsync(id).ConfigureAwait(false);
            throw;
        }
    }

    private List<Pedido> Ler()
    {
        if (_pedidos is not null)
        {
            return _pedidos;
        }

        /* arquivo estragado dá erro em vez de virar lista vazia: assim nada é gravado por cima */
        return _pedidos = File.Exists(_arquivo) ? JsonSerializer.Deserialize<List<Pedido>>(File.ReadAllBytes(_arquivo)) ?? [] : [];
    }

    private void Gravar(List<Pedido> l)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(_arquivo)!);
        var novo = _arquivo + ".novo";
        File.Delete(novo);
        var op = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.Write };
        if (!OperatingSystem.IsWindows())
        {
            op.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        }

        using (var f = new FileStream(novo, op))
        {
            JsonSerializer.Serialize(f, l);
        }

        File.Move(novo, _arquivo, true);
        _pedidos = l;
    }

    private static class Situacoes
    {
        public const string Esperando = "esperando", Aprovado = "aprovado", Recusado = "recusado";
    }

    private sealed record Pedido(Guid Id, string Nome, string Quem, DateTime Em, string Situacao, DateTime? RespondidoEm, string? Senha);

    /// <summary>Quantas vezes cada endereço, e todos juntos, podem tentar dentro do período.</summary>
    private sealed class Limite(int porOrigem, int total, TimeSpan periodo)
    {
        private readonly Queue<(DateTime Em, string Origem)> _vezes = new();

        public bool Pode(string origem)
        {
            lock (_vezes)
            {
                while (_vezes.TryPeek(out var v) && DateTime.UtcNow - v.Em > periodo)
                {
                    _vezes.Dequeue();
                }

                if (_vezes.Count >= total || _vezes.Count(v => v.Origem == origem) >= porOrigem)
                {
                    return false;
                }

                _vezes.Enqueue((DateTime.UtcNow, origem));
                return true;
            }
        }
    }
}

[ApiController]
[Route("Pobreflix/Acesso")]
public class AcessoController(Acesso acesso) : ControllerBase
{
    /// <summary>
    /// Quem está pedindo. Atrás do Cloudflare ou de outro proxy na mesma rede, todos chegam com o endereço
    /// dele; aí vale o que ele informa. Se alguém inventar esse valor, o limite total ainda segura.
    /// </summary>
    private string Origem
    {
        get
        {
            var ip = HttpContext.Connection.RemoteIpAddress;
            if (ip is null || !DaRede(ip.IsIPv4MappedToIPv6 ? ip.MapToIPv4() : ip))
            {
                return ip?.ToString() ?? string.Empty;
            }

            var dito = Request.Headers["CF-Connecting-IP"].ToString();
            dito = dito.Length > 0 ? dito : Request.Headers["X-Forwarded-For"].ToString().Split(',')[^1];
            return IPAddress.TryParse(dito.Trim(), out var real) ? real.ToString() : ip.ToString();
        }
    }

    /// <summary>Envia um pedido. Público: quem pede ainda não tem conta.</summary>
    [HttpPost]
    [AllowAnonymous]
    [RequestSizeLimit(4096)]
    public async Task<ActionResult<RespostaAcesso>> Pedir([FromBody] EnvioPedido p) =>
        new RespostaAcesso(await acesso.Pedir(p, Origem).ConfigureAwait(false));

    /// <summary>Diz se o pedido com este nome e esta senha ainda espera resposta. Público.</summary>
    [HttpPost("Situacao")]
    [AllowAnonymous]
    [RequestSizeLimit(4096)]
    public async Task<ActionResult<RespostaAcesso>> Situacao([FromBody] EnvioPedido p) =>
        new RespostaAcesso(await acesso.EstaEsperando(p, Origem).ConfigureAwait(false) ? "esperando" : "nao");

    /// <summary>Os pedidos, sem as senhas. Só administradores.</summary>
    [HttpGet]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<EstadoAcesso>> Ver()
    {
        Response.Headers.CacheControl = "no-store";
        return await acesso.Ver().ConfigureAwait(false);
    }

    /// <summary>Cria a conta com as permissões escolhidas nas opções. Só administradores.</summary>
    [HttpPost("{id:guid}/Aprovar")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<RespostaAcesso>> Aprovar(Guid id) => new RespostaAcesso(await acesso.Responder(id, true).ConfigureAwait(false));

    /// <summary>Recusa o pedido; nenhuma conta é criada. Só administradores.</summary>
    [HttpPost("{id:guid}/Recusar")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<RespostaAcesso>> Recusar(Guid id) => new RespostaAcesso(await acesso.Responder(id, false).ConfigureAwait(false));

    private static bool DaRede(IPAddress ip)
    {
        var b = ip.GetAddressBytes();
        return IPAddress.IsLoopback(ip) || ip.IsIPv6LinkLocal || ip.IsIPv6UniqueLocal
            || (b.Length == 4 && (b[0] == 10 || (b[0] == 172 && b[1] is >= 16 and <= 31) || (b[0] == 192 && b[1] == 168)));
    }
}

/// <summary>O que a pessoa escreve na tela Pedir acesso.</summary>
public record EnvioPedido(string? Nome, string? Senha, string? Quem);

/// <summary>ok, ou o motivo de não ter dado certo.</summary>
public record RespostaAcesso(string Resultado);

/// <summary>Um pedido como o administrador vê.</summary>
public record PedidoVisto(Guid Id, string Nome, string Quem, DateTime Em, string Situacao, DateTime? RespondidoEm);

/// <summary>Os pedidos esperando e os últimos respondidos.</summary>
public record EstadoAcesso(bool Aberto, IReadOnlyList<PedidoVisto> Esperando, IReadOnlyList<PedidoVisto> Respondidos);
