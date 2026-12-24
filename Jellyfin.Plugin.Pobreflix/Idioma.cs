using System.Collections.Concurrent;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Channels;
using Jellyfin.Data.Enums;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Persistence;
using MediaBrowser.Model.Entities;
using MediaBrowser.Model.Globalization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Português primeiro. Para o Jellyfin só é português o que está marcado "por": a legenda ".pt-BR.srt" e a que
/// não diz o idioma no nome ficam de fora, e o vídeo abre sem elas. Aqui a marcação é completada na leitura.
/// Nenhum arquivo muda, nem o banco de dados: desligar a opção volta tudo ao que era.
/// </summary>
public static partial class Idioma
{
    public const string Portugues = "por";

    /* comuns em português e raras nas outras línguas; algumas também sem acento, porque há legenda escrita assim */
    private static readonly HashSet<string> _comuns = new(
        ("não nao você voce vocês voces uma isso isto muito então entao ele ela eles elas eu com em meu minha seu foi são estou está vou "
        + "também tambem agora bem obrigado obrigada sim tem tenho quem ainda onde fazer dizer nosso já só até tudo coisa aqui ao mãe pai pode quero acho").Split(' '),
        StringComparer.OrdinalIgnoreCase);

    public static bool Ligado => Plugin.Instance?.Configuration is { Ativo: true, PortuguesPrimeiro: true };

    /// <summary>Põe <see cref="FaixasEmPortugues"/> na frente do guardador de faixas do Jellyfin. Se ele não existir, nada muda.</summary>
    public static void Registrar(IServiceCollection servicos)
    {
        servicos.AddSingleton<Legendas>();
        servicos.AddHostedService<LeitorDeLegendas>();
        for (var i = servicos.Count - 1; i >= 0; i--)
        {
            var d = servicos[i];
            if (d.ServiceType == typeof(IMediaStreamRepository) && !d.IsKeyedService)
            {
                servicos[i] = new ServiceDescriptor(
                    d.ServiceType,
                    s => FaixasEmPortugues.Criar(
                        (IMediaStreamRepository)(d.ImplementationInstance ?? d.ImplementationFactory?.Invoke(s) ?? ActivatorUtilities.CreateInstance(s, d.ImplementationType!)),
                        s.GetRequiredService<Legendas>(),
                        s.GetRequiredService<ILocalizationManager>(),
                        s.GetRequiredService<ILogger<FaixasEmPortugues>>()),
                    d.Lifetime);
                return;
            }
        }
    }

    public static bool EhPortugues(string texto)
    {
        int palavras = 0, comuns = 0;
        foreach (Match m in Palavra().Matches(texto))
        {
            if (m.Groups[1].Success)
            {
                palavras++;
                comuns += _comuns.Contains(m.Value) ? 1 : 0;
            }
        }

        /* medido em 1.500 legendas: em português dá mais de 8%; em inglês e espanhol, menos de 1% */
        return palavras >= 10 && comuns >= palavras * 0.05;
    }

    /// <summary>O nome do áudio às vezes diz o que faltou marcar: "Português-BR", "PTBR", "Dublagem clássica".</summary>
    public static bool DizPortugues(string? nome) => nome is not null && NomePortugues().IsMatch(nome);

    /// <summary>O começo do arquivo já basta para saber a língua.</summary>
    public static string Comeco(string caminho)
    {
        using var s = new FileStream(caminho, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        var b = new byte[64 * 1024];
        var d = b.AsSpan(0, s.ReadAtLeast(b, b.Length, false));
        if (d.StartsWith(Encoding.Unicode.Preamble))
        {
            return Encoding.Unicode.GetString(d);
        }

        if (d.StartsWith(Encoding.BigEndianUnicode.Preamble))
        {
            return Encoding.BigEndianUnicode.GetString(d);
        }

        /* legenda antiga vem em Latin-1: lida como UTF-8, cada letra com acento vira o sinal de erro */
        var t = Encoding.UTF8.GetString(d);
        return t.Count(c => c == '\uFFFD') > t.Length / 1000 ? Encoding.Latin1.GetString(d) : t;
    }

    /// <summary>
    /// Conta sem idioma escolhido passa a preferir português: o dublado abre dublado e sem legenda;
    /// o que não tem dublagem abre com a legenda.
    /// </summary>
    public static async Task Preferir(IUserManager usuarios, Guid id)
    {
        if (!Ligado || usuarios.GetUserById(id) is not { } u)
        {
            return;
        }

        var c = usuarios.GetUserDto(u).Configuration;
        if (!string.IsNullOrEmpty(c.AudioLanguagePreference) || !string.IsNullOrEmpty(c.SubtitleLanguagePreference))
        {
            return;
        }

        c.AudioLanguagePreference = c.SubtitleLanguagePreference = Portugues;
        c.SubtitleMode = SubtitlePlaybackMode.Smart;
        c.PlayDefaultAudioTrack = false;
        await usuarios.UpdateConfigurationAsync(id, c).ConfigureAwait(false);
    }

    /* pula <i>, <font ...> e {\an8}; as palavras ficam no grupo 1 */
    [GeneratedRegex(@"<[^>\n]*>|\{[^}\n]*\}|(\p{L}+)")]
    private static partial Regex Palavra();

    [GeneratedRegex(@"\b(pt[-_. ]?br|portugu|dubla)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex NomePortugues();
}

/// <summary>
/// O guardador de faixas do Jellyfin, com o português completado na leitura. O que ele grava passa igual.
/// O intermediário é montado na hora: se uma versão futura do Jellyfin mudar o guardador, o que for novo passa
/// direto, em vez de o plugin inteiro deixar de carregar.
/// </summary>
public class FaixasEmPortugues : DispatchProxy
{
    /* "pon" é a língua de uma ilha da Micronésia, vizinha de "por" nas listas de idioma: em filme, é engano de quem marcou */
    private static readonly HashSet<string> _variantes = new(["pt-br", "pob", "pt-pt", "pt", "pon"], StringComparer.OrdinalIgnoreCase);

    private IMediaStreamRepository _original = null!;
    private Legendas _legendas = null!;
    private ILocalizationManager _idiomas = null!;
    private ILogger _logger = null!;
    private bool _avisou;

    public static IMediaStreamRepository Criar(IMediaStreamRepository original, Legendas legendas, ILocalizationManager idiomas, ILogger logger)
    {
        var novo = Create<IMediaStreamRepository, FaixasEmPortugues>();
        var f = (FaixasEmPortugues)novo;
        (f._original, f._legendas, f._idiomas, f._logger) = (original, legendas, idiomas, logger);
        return novo;
    }

    protected override object? Invoke(MethodInfo? targetMethod, object?[]? args)
    {
        var r = targetMethod!.Invoke(_original, BindingFlags.DoNotWrapExceptions, null, args, null);
        try
        {
            if (Idioma.Ligado)
            {
                if (r is IReadOnlyList<MediaStream> lidas)
                {
                    Completar(lidas);
                }
                else if (args?.OfType<IReadOnlyList<MediaStream>>().FirstOrDefault() is { } gravadas)
                {
                    /* legenda nova ou trocada: lê logo, para estar pronta quando alguém abrir o vídeo */
                    foreach (var f in gravadas.Where(Desconhecida))
                    {
                        _legendas.Conferir(f.Path);
                    }
                }
            }
        }
        catch (Exception e)
        {
            /* todo vídeo aberto passa por aqui: na pior hipótese, as faixas seguem como o Jellyfin leu */
            _logger.Log(_avisou ? LogLevel.Debug : LogLevel.Warning, e, "Pobreflix: idioma das faixas");
            _avisou = true;
        }

        return r;
    }

    private void Completar(IReadOnlyList<MediaStream> faixas)
    {
        var audios = faixas.Where(f => f.Type == MediaStreamType.Audio).ToList();
        foreach (var f in audios)
        {
            if (Variante(f))
            {
                f.Language = Idioma.Portugues;
            }
            else if (SemIdioma(f) && Idioma.DizPortugues(f.Title))
            {
                Marcar(f, Idioma.Portugues);
            }
        }

        /* Um áudio que não diz o idioma pode ser a dublagem. Nessa dúvida a legenda só entra sozinha com cara de filme
           legendado: um áudio só e, ao lado, só a ".srt" sem idioma. A ".pt-BR.srt" quase sempre é baixada depois, até
           para o que é dublado: ela fica como o Jellyfin já tratava, e a ".srt" que estiver junto não prova nada */
        var duvida = audios.Any(SemIdioma) && !audios.Any(f => f.Language == Idioma.Portugues);
        var legendado = audios.Count == 1 && !faixas.Any(f => f.Type == MediaStreamType.Subtitle && Variante(f));
        foreach (var f in faixas.Where(f => f.Type == MediaStreamType.Subtitle))
        {
            if (Variante(f))
            {
                f.Language = duvida ? f.Language : Idioma.Portugues;
            }
            else if (Desconhecida(f) && _legendas.EmPortugues(f.Path))
            {
                /* "pt" aparece no menu como português, mas não é escolhida sozinha */
                Marcar(f, duvida && !legendado ? "pt" : Idioma.Portugues);
            }
        }
    }

    private static bool Variante(MediaStream f) => f.Language is { } l && _variantes.Contains(l);

    private static bool SemIdioma(MediaStream f) => string.IsNullOrEmpty(f.Language) || f.Language is "und" or "unk" or "unknown";

    private static bool Desconhecida(MediaStream f) =>
        SemIdioma(f) && f is { Type: MediaStreamType.Subtitle, IsExternal: true, Path.Length: > 0 };

    private void Marcar(MediaStream f, string codigo)
    {
        f.Language = codigo;
        f.LocalizedLanguage = _idiomas.GetLanguageDisplayName(Idioma.Portugues);
    }
}

/// <summary>
/// Sabe quais legendas sem idioma no nome estão em português. Lê o começo de cada arquivo uma vez, um por vez
/// e fora do caminho de quem abre o vídeo: a pasta pode estar em outro servidor, lento ou desligado.
/// </summary>
public sealed class Legendas
{
    private static readonly TimeSpan _validade = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan _calma = TimeSpan.FromSeconds(5);
    private readonly Channel<string> _fila = Channel.CreateUnbounded<string>(new UnboundedChannelOptions { SingleReader = true });
    private readonly ConcurrentDictionary<string, byte> _naFila = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, long> _conferida = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, Lida> _lidas = new(StringComparer.Ordinal);
    private readonly string _arquivo;
    private readonly ILogger<Legendas> _logger;

    public Legendas(IApplicationPaths caminhos, ILogger<Legendas> logger)
    {
        _arquivo = Path.Combine(caminhos.DataPath, "pobreflix", "legendas.json");
        _logger = logger;
        try
        {
            if (File.Exists(_arquivo) && JsonSerializer.Deserialize<Dictionary<string, Lida>>(File.ReadAllText(_arquivo)) is { } l)
            {
                _lidas = new(l, StringComparer.Ordinal);
            }
        }
        catch (Exception e) when (e is JsonException or IOException or UnauthorizedAccessException)
        {
            /* é só uma lembrança: sem ela, lê as legendas de novo */
            logger.LogWarning(e, "Pobreflix: legendas.json ilegível");
        }
    }

    /// <summary>
    /// Responde na hora com o que já sabe. Arquivo ainda não lido, ou conferido há mais de 10 minutos
    /// (pode ter sido trocado por outro com o mesmo nome), entra na fila.
    /// </summary>
    public bool EmPortugues(string caminho)
    {
        if (!_conferida.TryGetValue(caminho, out var quando) || Environment.TickCount64 - quando > _validade.TotalMilliseconds)
        {
            Conferir(caminho);
        }

        return _lidas.TryGetValue(caminho, out var l) && l.Portugues;
    }

    public void Conferir(string caminho)
    {
        if (_naFila.TryAdd(caminho, 0))
        {
            _fila.Writer.TryWrite(caminho);
        }
    }

    /// <summary>Atende a fila até o servidor desligar.</summary>
    public async Task Atender(CancellationToken parar)
    {
        var novas = 0;
        while (!parar.IsCancellationRequested)
        {
            /* a busca na biblioteca traz as legendas aos poucos: grava uma vez só, quando a fila sossegar */
            using var calma = CancellationTokenSource.CreateLinkedTokenSource(parar);
            calma.CancelAfter(novas > 0 ? _calma : Timeout.InfiniteTimeSpan);
            try
            {
                await _fila.Reader.WaitToReadAsync(calma.Token).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                if (novas > 0)
                {
                    Gravar();
                    _logger.LogInformation("Pobreflix: {Novas} legendas sem idioma no nome conferidas; {Pt} de {Total} estão em português", novas, _lidas.Values.Count(l => l.Portugues), _lidas.Count);
                    novas = 0;
                }

                continue;
            }

            while (!parar.IsCancellationRequested && _fila.Reader.TryRead(out var c))
            {
                novas += Ler(c) ? 1 : 0;
            }
        }
    }

    private bool Ler(string caminho)
    {
        _naFila.TryRemove(caminho, out _);
        _conferida[caminho] = Environment.TickCount64;
        try
        {
            /* não achou: apagada, ou o servidor dela está desligado. Fica o que já se sabia */
            var f = new FileInfo(caminho);
            if (!f.Exists || (_lidas.TryGetValue(caminho, out var l) && l.Tamanho == f.Length && l.Data == f.LastWriteTimeUtc.Ticks))
            {
                return false;
            }

            _lidas[caminho] = new Lida(f.Length, f.LastWriteTimeUtc.Ticks, Idioma.EhPortugues(Idioma.Comeco(caminho)));
            return true;
        }
        catch (Exception e)
        {
            /* legenda nunca pode atrapalhar o servidor */
            _logger.Log(e is IOException or UnauthorizedAccessException ? LogLevel.Debug : LogLevel.Warning, e, "Pobreflix: legenda {Arquivo}", caminho);
            return false;
        }
    }

    private void Gravar()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_arquivo)!);
            var novo = _arquivo + ".novo";
            File.WriteAllText(novo, JsonSerializer.Serialize(_lidas));
            File.Move(novo, _arquivo, true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            _logger.LogWarning(e, "Pobreflix: legendas.json não gravou");
        }
    }

    private sealed record Lida(long Tamanho, long Data, bool Portugues);
}

/// <summary>Passa pela biblioteca um minuto depois de o servidor ligar (ou ao ligar a opção) atrás de legendas ainda não lidas.</summary>
public sealed class LeitorDeLegendas(ILibraryManager biblioteca, IMediaStreamRepository faixas, Legendas legendas, ILogger<LeitorDeLegendas> logger) : IHostedService, IDisposable
{
    private readonly CancellationTokenSource _fim = new();
    private Timer? _timer;
    private bool _passou;

    public Task StartAsync(CancellationToken cancellationToken)
    {
        if (faixas is not FaixasEmPortugues || Plugin.Instance is not { } p)
        {
            logger.LogWarning("Pobreflix: este Jellyfin não deixa completar o idioma das legendas");
            return Task.CompletedTask;
        }

        _ = Task.Run(() => legendas.Atender(_fim.Token), CancellationToken.None);
        _timer = new Timer(_ => Passar(), null, TimeSpan.FromSeconds(60), Timeout.InfiniteTimeSpan);
        p.ConfigurationChanged += AoConfigurar;
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        if (Plugin.Instance is { } p)
        {
            p.ConfigurationChanged -= AoConfigurar;
        }

        _fim.Cancel();
        _timer?.Change(Timeout.InfiniteTimeSpan, Timeout.InfiniteTimeSpan);
        return Task.CompletedTask;
    }

    public void Dispose()
    {
        _timer?.Dispose();
        _fim.Dispose();
    }

    private void AoConfigurar(object? sender, MediaBrowser.Model.Plugins.BasePluginConfiguration e)
    {
        if (!Idioma.Ligado)
        {
            _passou = false;
        }
        else if (!_passou)
        {
            _timer?.Change(TimeSpan.Zero, Timeout.InfiniteTimeSpan);
        }
    }

    private void Passar()
    {
        try
        {
            if (!Idioma.Ligado)
            {
                return;
            }

            _passou = true;
            var parar = _fim.Token;
            foreach (var id in biblioteca.GetItemIds(new InternalItemsQuery
            {
                IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Episode, BaseItemKind.Video, BaseItemKind.MusicVideo],
                Recursive = true,
                IsVirtualItem = false,
                IncludeAlternateVersions = true,
                IncludeOwnedItems = true,
                GroupByPresentationUniqueKey = false
            }))
            {
                parar.ThrowIfCancellationRequested();
                /* a própria leitura das faixas põe na fila as legendas que faltam */
                faixas.GetMediaStreams(new MediaStreamQuery { ItemId = id, Type = MediaStreamType.Subtitle });
            }
        }
        catch (Exception e) when (e is OperationCanceledException or ObjectDisposedException)
        {
        }
        catch (Exception e)
        {
            logger.LogWarning(e, "Pobreflix: procura de legendas");
        }
    }
}
