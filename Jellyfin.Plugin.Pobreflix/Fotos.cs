using System.Text.Json;
using Jellyfin.Data;
using Jellyfin.Data.Events.Users;
using Jellyfin.Database.Implementations.Entities;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Controller.Events;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Providers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Fotos de perfil prontas. Ao ligar a opção, quem já tem conta e está sem foto recebe uma sorteada.
/// Quem for criado depois também recebe uma (é a que aparece nos apps de TV, que não abrem o site)
/// e escolhe a sua no primeiro acesso pelo site.
/// </summary>
public sealed class Fotos : IHostedService, IDisposable
{
    /* a ordem é a da tela */
    public static readonly IReadOnlyList<(string Id, string Nome)> Lista =
    [
        ("feliz", "Feliz"), ("piscada", "Piscada"), ("risada", "Risada"), ("lingua", "Língua"), ("apaixonado", "Apaixonado"), ("estrela", "Estrela"),
        ("surpreso", "Surpreso"), ("sono", "Sono"), ("oculos-escuros", "Óculos escuros"), ("nerd", "Nerd"), ("bravo", "Bravo"), ("gatinho", "Gatinho"),
        ("bigode", "Bigode"), ("ciclope", "Ciclope"), ("vampiro", "Vampiro"), ("segredo", "Segredo"), ("sorrisao", "Sorrisão"), ("desconfiado", "Desconfiado"),
        ("tonto", "Tonto"), ("oculos-3d", "Óculos 3D"), ("tapa-olho", "Tapa-olho"), ("timido", "Tímido"), ("robozinho", "Robozinho"), ("musica", "Música")
    ];

    private static readonly Dictionary<string, byte[]> _imagens = Lista.ToDictionary(f => f.Id, f => Abrir(f.Id), StringComparer.Ordinal);

    private readonly SemaphoreSlim _vez = new(1, 1);
    private readonly IUserManager _usuarios;
    private readonly IProviderManager _imagensJellyfin;
    private readonly string _pastaUsuarios;
    private readonly string _arquivo;
    private readonly ILogger<Fotos> _logger;
    private Estado? _estado;

    public Fotos(IUserManager usuarios, IProviderManager imagens, IServerConfigurationManager config, IApplicationPaths caminhos, ILogger<Fotos> logger)
    {
        _usuarios = usuarios;
        _imagensJellyfin = imagens;
        _pastaUsuarios = config.ApplicationPaths.UserConfigurationDirectoryPath;
        _arquivo = Path.Combine(caminhos.DataPath, "pobreflix", "fotos.json");
        _logger = logger;
    }

    public static bool Ligado => Plugin.Instance?.Configuration is { Ativo: true, SugerirFoto: true };

    public static bool TryGet(string id, out byte[] dados) => _imagens.TryGetValue(id, out dados!);

    public Task StartAsync(CancellationToken cancellationToken)
    {
        if (Plugin.Instance is { } p)
        {
            p.ConfigurationChanged += AoMudarOpcoes;
        }

        _ = Conferir();
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        if (Plugin.Instance is { } p)
        {
            p.ConfigurationChanged -= AoMudarOpcoes;
        }

        return Task.CompletedTask;
    }

    public void Dispose() => _vez.Dispose();

    /// <summary>Dá uma foto a quem ainda não passou por aqui. Nunca troca a foto de quem já tem.</summary>
    public async Task Conferir()
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (!Ligado)
            {
                /* desligou: ao ligar de novo, todos os que existirem contam como antigos */
                _estado = null;
                File.Delete(_arquivo);
                return;
            }

            var e = _estado ??= Ler();
            var primeira = e is null;
            e ??= new Estado();
            var todos = _usuarios.GetUsers().ToList();
            var novos = todos.Where(u => !e.Vistos.Contains(u.Id)).ToList();
            if (!primeira && novos.Count == 0)
            {
                return;
            }

            var usadas = todos.Select(Atual).OfType<string>().ToHashSet(StringComparer.Ordinal);
            foreach (var u in novos)
            {
                e.Vistos.Add(u.Id);
                if (u.ProfileImage is not null)
                {
                    continue;
                }

                try
                {
                    var livres = Lista.Select(f => f.Id).Where(f => !usadas.Contains(f)).ToArray();
                    var foto = livres.Length > 0 ? livres[Random.Shared.Next(livres.Length)] : Lista[Random.Shared.Next(Lista.Count)].Id;
                    await Colocar(u, foto).ConfigureAwait(false);
                    usadas.Add(foto);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Pobreflix: não foi possível dar uma foto ao usuário {Id}", u.Id);
                }

                if (!primeira)
                {
                    e.Escolher.Add(u.Id);
                }
            }

            var existem = todos.Select(u => u.Id).ToHashSet();
            e.Vistos.IntersectWith(existem);
            e.Escolher.IntersectWith(existem);
            Gravar(e);
            _estado = e;
        }
        catch (Exception ex)
        {
            /* foto de perfil nunca pode atrapalhar o servidor */
            _logger.LogWarning(ex, "Pobreflix: fotos de perfil");
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>O que o site precisa saber para esta pessoa.</summary>
    public async Task<(bool Pode, bool Precisa, string? Atual)> Situacao(Guid id)
    {
        if (!Ligado || _usuarios.GetUserById(id) is not { } u || !Pode(u))
        {
            return (false, false, null);
        }

        if (_estado?.Vistos.Contains(id) != true)
        {
            await Conferir().ConfigureAwait(false);
            u = _usuarios.GetUserById(id) ?? u;
        }

        var atual = Atual(u);
        /* se já tiver uma foto própria, não precisa mais escolher */
        var precisa = _estado?.Escolher.Contains(id) == true && (atual is not null || u.ProfileImage is null);
        return (true, precisa, atual);
    }

    public async Task<bool> Escolher(Guid id, string foto)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (!Ligado || _usuarios.GetUserById(id) is not { } u || !Pode(u))
            {
                return false;
            }

            await Colocar(u, foto).ConfigureAwait(false);
            if (_estado?.Escolher.Remove(id) == true)
            {
                Gravar(_estado);
            }

            return true;
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>A mesma regra do Jellyfin: o administrador pode impedir alguém de mudar o próprio perfil.</summary>
    private static bool Pode(User u) => u.HasPermission(PermissionKind.IsAdministrator) || u.EnableUserPreferenceAccess;

    /// <summary>Grava como o Jellyfin faz quando a pessoa envia uma foto.</summary>
    private async Task Colocar(User u, string foto)
    {
        var pasta = Path.GetFullPath(Path.Combine(_pastaUsuarios, u.Username));
        if (!pasta.StartsWith(Path.GetFullPath(_pastaUsuarios) + Path.DirectorySeparatorChar, StringComparison.Ordinal))
        {
            throw new InvalidOperationException("Pasta de usuário inválida");
        }

        if (u.ProfileImage is not null)
        {
            await _usuarios.ClearProfileImageAsync(u).ConfigureAwait(false);
        }

        u.ProfileImage = new ImageInfo(Path.Combine(pasta, "profile.png"));
        using var s = new MemoryStream(_imagens[foto], false);
        await _imagensJellyfin.SaveImage(s, "image/png", u.ProfileImage.Path).ConfigureAwait(false);
        await _usuarios.UpdateUserAsync(u).ConfigureAwait(false);
    }

    /// <summary>Qual das fotos prontas a pessoa usa agora; nulo se for uma foto dela.</summary>
    internal static string? Atual(User u)
    {
        try
        {
            if (u.ProfileImage?.Path is not { } c || !File.Exists(c))
            {
                return null;
            }

            var tamanho = new FileInfo(c).Length;
            var iguais = _imagens.Where(i => i.Value.Length == tamanho).ToArray();
            if (iguais.Length == 0)
            {
                return null;
            }

            var dados = File.ReadAllBytes(c);
            return iguais.FirstOrDefault(i => i.Value.AsSpan().SequenceEqual(dados)).Key;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    private static byte[] Abrir(string id)
    {
        using var s = typeof(Fotos).Assembly.GetManifestResourceStream("Jellyfin.Plugin.Pobreflix.Fotos." + id + ".png")
            ?? throw new InvalidOperationException("Recurso ausente: " + id);
        using var m = new MemoryStream();
        s.CopyTo(m);
        return m.ToArray();
    }

    private void AoMudarOpcoes(object? sender, MediaBrowser.Model.Plugins.BasePluginConfiguration e) => _ = Conferir();

    private Estado? Ler()
    {
        try
        {
            return File.Exists(_arquivo) ? JsonSerializer.Deserialize<Estado>(File.ReadAllText(_arquivo)) : null;
        }
        catch (JsonException e)
        {
            /* arquivo estragado: recomeça, e ninguém é obrigado a escolher de novo */
            _logger.LogWarning(e, "Pobreflix: fotos.json ilegível");
            return null;
        }
    }

    private void Gravar(Estado e)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(_arquivo)!);
        var novo = _arquivo + ".novo";
        File.WriteAllText(novo, JsonSerializer.Serialize(e));
        File.Move(novo, _arquivo, true);
    }

    private sealed class Estado
    {
        public HashSet<Guid> Vistos { get; set; } = [];

        public HashSet<Guid> Escolher { get; set; } = [];
    }
}

/// <summary>Conta nova: espera ela ficar pronta (nome, senha e permissões), põe em português e dá a foto.</summary>
public class ContaNova(Fotos fotos, IUserManager usuarios, ILogger<ContaNova> logger) : IEventConsumer<UserCreatedEventArgs>
{
    public Task OnEvent(UserCreatedEventArgs eventArgs)
    {
        if (Fotos.Ligado || Idioma.Ligado)
        {
            var id = eventArgs.Argument.Id;
            _ = Task.Run(async () =>
            {
                await Task.Delay(TimeSpan.FromSeconds(4)).ConfigureAwait(false);
                try
                {
                    await Idioma.Preferir(usuarios, id).ConfigureAwait(false);
                }
                catch (Exception e)
                {
                    logger.LogWarning(e, "Pobreflix: idioma da conta nova");
                }

                await fotos.Conferir().ConfigureAwait(false);
            });
        }

        return Task.CompletedTask;
    }
}

/// <summary>
/// Com a opção ligada, só valem as fotos prontas: o Jellyfin deixa de aceitar o envio e a remoção de foto
/// de perfil, por qualquer app ou endereço. As fotos que já existem ficam.
/// </summary>
public sealed class SoFotosProntas : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        if (Fotos.Ligado
            && context.ActionDescriptor is ControllerActionDescriptor { ControllerName: "Image" } acao
            && acao.ActionName.Contains("UserImage", StringComparison.Ordinal)
            && !HttpMethods.IsGet(context.HttpContext.Request.Method)
            && !HttpMethods.IsHead(context.HttpContext.Request.Method))
        {
            context.Result = new StatusCodeResult(StatusCodes.Status403Forbidden);
        }
    }

    public void OnActionExecuted(ActionExecutedContext context)
    {
    }
}

[ApiController]
[Route("Pobreflix/Fotos")]
public class FotosController(Fotos fotos) : ControllerBase
{
    private Guid Eu => Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var g) ? g : Guid.Empty;

    [HttpGet]
    [Authorize]
    public async Task<ActionResult> Situacao()
    {
        if (Eu == Guid.Empty)
        {
            return BadRequest();
        }

        var (pode, precisa, atual) = await fotos.Situacao(Eu).ConfigureAwait(false);
        return new JsonResult(new { Pode = pode, Precisa = precisa, Atual = atual, Lista = Fotos.Lista.Select(f => new { f.Id, f.Nome }) }, new JsonSerializerOptions());
    }

    /* só os desenhos do plugin, iguais para todos: a página mostra numa imagem comum, que não envia o login */
    [HttpGet("{foto}")]
    [AllowAnonymous]
    public ActionResult Imagem([FromRoute] string foto)
    {
        if (!Fotos.TryGet(foto, out var dados))
        {
            return NotFound();
        }

        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return File(dados, "image/png");
    }

    [HttpPost("{foto}")]
    [Authorize]
    public async Task<ActionResult> Escolher([FromRoute] string foto)
    {
        if (Eu == Guid.Empty || !Fotos.TryGet(foto, out _))
        {
            return BadRequest();
        }

        return await fotos.Escolher(Eu, foto).ConfigureAwait(false) ? NoContent() : StatusCode(StatusCodes.Status403Forbidden);
    }
}
