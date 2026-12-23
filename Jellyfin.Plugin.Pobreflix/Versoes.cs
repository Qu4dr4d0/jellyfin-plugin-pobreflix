using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Entities.Movies;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Uma cópia do título. Confere = é com certeza o mesmo título; quando é falso, o Jellyfin só achou os
/// arquivos na mesma pasta (podem ser filmes diferentes) e a escolha automática não usa essa cópia.
/// </summary>
public record Versao(string Id, string? Nome, int Largura, int Altura, long Tamanho, IReadOnlyList<string> Audios, bool NoAr, bool Principal, bool Confere, long Posicao, DateTime? Quando);

/// <summary>
/// Junta as cópias do mesmo filme ou episódio (mesmo número do TMDB/IMDb, na mesma biblioteca) num título só.
/// Usa o recurso de versões do próprio Jellyfin: nenhum arquivo muda, e "Dividir versões" desfaz.
/// </summary>
public class Versoes(
    ILibraryManager biblioteca,
    IMediaSourceManager midias,
    IUserManager usuarios,
    IUserDataManager dadosUsuario,
    Disponibilidade disponibilidade,
    ILogger<Versoes> logger)
{
    private readonly SemaphoreSlim _uma = new(1, 1);

    /// <summary>As cópias de um título que este usuário pode ver. Vazio quando só existe uma.</summary>
    public async Task<IReadOnlyList<Versao>> Listar(Guid id, Guid usuarioId)
    {
        var usuario = usuarios.GetUserById(usuarioId);
        if (usuario is null || biblioteca.GetItemById(id) is not Video v || v is not (Movie or Episode) || !v.IsVisibleStandalone(usuario))
        {
            return [];
        }

        var principal = v.PrimaryVersionId is Guid p && biblioteca.GetItemById(p) is Video pv ? pv : v;
        var todas = principal.GetAllVersions().DistinctBy(x => x.Id).Where(x => x.IsVisibleStandalone(usuario)).ToList();
        if (todas.Count < 2)
        {
            return [];
        }

        var fora = (await disponibilidade.ForaDoAr(todas.Select(x => x.Id)).ConfigureAwait(false)).ToHashSet(StringComparer.Ordinal);
        var unidas = biblioteca.GetLinkedAlternateVersions(principal).Select(x => x.Id).ToHashSet();
        return todas.Select(x =>
        {
            var n = x.Id.ToString("N");
            var confere = x.Id.Equals(principal.Id) || unidas.Contains(x.Id) || MesmoTitulo(x, principal);
            var audios = midias.GetMediaStreams(x.Id)
                .Where(s => s.Type == MediaStreamType.Audio && !string.IsNullOrEmpty(s.Language) && s.Language != "und")
                .Select(s => s.Language!).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            var d = dadosUsuario.GetUserData(usuario, x);
            return new Versao(n, confere ? null : Path.GetFileNameWithoutExtension(x.Path), x.Width, x.Height, x.Size ?? 0, audios, !fora.Contains(n), x.Id.Equals(principal.Id), confere, d?.PlaybackPositionTicks ?? 0, d?.LastPlayedDate);
        }).ToList();
    }

    /// <summary>Procura cópias soltas e junta; também passa a principal para a pasta preferida.</summary>
    public async Task<int> Unir(CancellationToken parar)
    {
        var cfg = Plugin.Instance?.Configuration;
        if (cfg is null || !cfg.UnirVersoes || !await _uma.WaitAsync(0, parar).ConfigureAwait(false))
        {
            return 0;
        }

        try
        {
            var porUltimo = Pastas(cfg.PastasPorUltimo);
            var bibliotecas = biblioteca.GetVirtualFolders()
                .SelectMany(v => (v.Locations ?? []).Select(l => (Raiz: l.TrimEnd('/', '\\'), Nome: v.ItemId ?? v.Name ?? string.Empty)))
                .Where(b => b.Raiz.Length > 0).OrderByDescending(b => b.Raiz.Length).ToList();

            var principais = biblioteca.GetItemList(new InternalItemsQuery
            {
                IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Episode],
                Recursive = true,
                IsVirtualItem = false,
                GroupByPresentationUniqueKey = false
            }).OfType<Video>().Where(v => !v.PrimaryVersionId.HasValue && v.OwnerId.Equals(Guid.Empty) && !string.IsNullOrEmpty(v.Path)).ToList();

            var feitos = 0;
            foreach (var g in principais.Select(v => (V: v, K: Chave(v, bibliotecas))).Where(x => x.K is not null).GroupBy(x => x.K!, x => x.V, StringComparer.Ordinal))
            {
                parar.ThrowIfCancellationRequested();
                try
                {
                    if (await UnirGrupo(g.ToList(), porUltimo).ConfigureAwait(false))
                    {
                        feitos++;
                    }
                }
                catch (Exception e) when (e is not OperationCanceledException)
                {
                    logger.LogWarning(e, "Pobreflix: não foi possível juntar as cópias de {Nome}", g.First().Name);
                }
            }

            if (feitos > 0)
            {
                logger.LogInformation("Pobreflix: cópias juntadas em {Total} títulos", feitos);
            }

            return feitos;
        }
        finally
        {
            _uma.Release();
        }
    }

    internal static List<string> Pastas(string? texto) => (texto ?? string.Empty)
        .Split(['\n', '\r', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Select(p => p.TrimEnd('/', '\\')).Where(p => p.Length > 0).ToList();

    internal static bool Dentro(string caminho, string raiz) =>
        caminho.StartsWith(raiz, StringComparison.Ordinal) && (caminho.Length == raiz.Length || caminho[raiz.Length] is '/' or '\\');

    private static string? Numero(BaseItem i)
    {
        foreach (var p in new[] { MetadataProvider.Tmdb, MetadataProvider.Imdb, MetadataProvider.Tvdb })
        {
            var n = i.GetProviderId(p);
            if (!string.IsNullOrWhiteSpace(n) && n != "0")
            {
                return p + ":" + n;
            }
        }

        return null;
    }

    private static bool MesmoTitulo(BaseItem a, BaseItem b)
    {
        var n = Numero(a);
        return n is not null && n == Numero(b);
    }

    /* a biblioteca entra na chave: juntar cópias de bibliotecas diferentes esconderia o título de quem só vê uma delas */
    private static string? Chave(Video v, List<(string Raiz, string Nome)> bibliotecas)
    {
        var b = bibliotecas.Find(x => Dentro(v.Path, x.Raiz)).Nome;
        if (b is null || v.Video3DFormat.HasValue)
        {
            return null;
        }

        if (v is Movie)
        {
            var n = Numero(v);
            return n is null ? null : $"{b}|filme|{n}";
        }

        if (v is Episode e && e.ParentIndexNumber is int t && e.IndexNumber is int i && e.Series is { } serie && Numero(serie) is { } s)
        {
            return $"{b}|{s}|{t}|{i}|{e.IndexNumberEnd}";
        }

        return null;
    }

    private async Task<bool> UnirGrupo(List<Video> grupo, List<string> porUltimo)
    {
        int Peso(Video v) => porUltimo.Exists(p => Dentro(v.Path, p)) ? 1 : 0;

        /* arquivos que o Jellyfin agrupou por estarem na mesma pasta ficam presos à principal deles: ela não pode virar secundária */
        var presos = grupo.Where(v => biblioteca.GetLocalAlternateVersionIds(v).Any()).ToList();
        if (presos.Count > 1)
        {
            return false;
        }

        var ligadas = grupo.SelectMany(biblioteca.GetLinkedAlternateVersions).DistinctBy(v => v.Id).Where(v => !grupo.Exists(x => x.Id.Equals(v.Id))).ToList();
        if (grupo.Count < 2 && (ligadas.Count == 0 || presos.Count > 0 || Peso(grupo[0]) == 0))
        {
            return false;
        }

        /* mesma série e número, mas o cadastro diz que são episódios diferentes: não junta */
        if (grupo.OfType<Episode>().Select(Numero).Where(n => n is not null).GroupBy(n => n!.Split(':')[0]).Any(x => x.Distinct().Count() > 1))
        {
            return false;
        }

        var todas = grupo.Concat(ligadas).ToList();
        var nova = presos.FirstOrDefault()
            ?? todas.OrderBy(Peso).ThenByDescending(v => !v.PrimaryVersionId.HasValue && biblioteca.GetLinkedAlternateVersions(v).Any()).ThenByDescending(v => v.Width).ThenBy(v => v.Id).First();
        if (grupo.Count == 1 && nova.Id.Equals(grupo[0].Id))
        {
            return false;
        }

        var outras = todas.Where(v => !v.Id.Equals(nova.Id)).ToList();
        Preferencias(nova, outras);

        /* ItemUpdateType.None: grava só no banco; com outro tipo o Jellyfin também escreveria arquivos .nfo nas pastas */
        /* a nova principal primeiro: se algo parar no meio, nenhum título fica escondido */
        if (nova.PrimaryVersionId.HasValue)
        {
            nova.SetPrimaryVersionId(null);
        }

        nova.LinkedAlternateVersions = outras.Select(v => new LinkedChild { ItemId = v.Id, Type = LinkedChildType.LinkedAlternateVersion }).ToArray();
        await nova.UpdateToRepositoryAsync(ItemUpdateType.None, CancellationToken.None).ConfigureAwait(false);
        foreach (var v in outras)
        {
            v.LinkedAlternateVersions = [];
            v.SetPrimaryVersionId(nova.Id);
            await v.UpdateToRepositoryAsync(ItemUpdateType.None, CancellationToken.None).ConfigureAwait(false);
            await biblioteca.RerouteLinkedChildReferencesAsync(v.Id, nova.Id).ConfigureAwait(false);
        }

        /* de novo no fim: gravar as outras pode ter mexido nas ligações */
        await nova.UpdateToRepositoryAsync(ItemUpdateType.None, CancellationToken.None).ConfigureAwait(false);
        return true;
    }

    /* o ponto em que parou o Jellyfin já soma entre as cópias; Minha lista e curtidas ficam em cada uma, então passam para a principal */
    private void Preferencias(Video nova, List<Video> outras)
    {
        foreach (var u in usuarios.GetUsers().ToList())
        {
            var d = dadosUsuario.GetUserData(u, nova);
            if (d is null)
            {
                continue;
            }

            var mudou = false;
            foreach (var o in outras.Select(v => dadosUsuario.GetUserData(u, v)).OfType<UserItemData>())
            {
                if (o.IsFavorite && !d.IsFavorite)
                {
                    d.IsFavorite = mudou = true;
                }

                if (o.Rating.HasValue && !d.Rating.HasValue)
                {
                    d.Rating = o.Rating;
                    mudou = true;
                }
            }

            if (mudou)
            {
                dadosUsuario.SaveUserData(u, nova, d, UserDataSaveReason.UpdateUserData, CancellationToken.None);
            }
        }
    }
}

/// <summary>Junta as cópias um pouco depois de a biblioteca mudar, e uma vez ao ligar o servidor.</summary>
public class UniaoAutomatica(ILibraryManager biblioteca, Versoes versoes, ILogger<UniaoAutomatica> logger) : IHostedService, IDisposable
{
    private static readonly TimeSpan _calma = TimeSpan.FromSeconds(30);
    private readonly CancellationTokenSource _fim = new();
    private Timer? _timer;

    public Task StartAsync(CancellationToken cancellationToken)
    {
        _timer = new Timer(_ => _ = Rodar(), null, TimeSpan.FromSeconds(60), Timeout.InfiniteTimeSpan);
        biblioteca.ItemAdded += AoEntrar;
        biblioteca.ItemUpdated += AoMudar;
        if (Plugin.Instance is { } p)
        {
            p.ConfigurationChanged += AoConfigurar;
        }

        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        biblioteca.ItemAdded -= AoEntrar;
        biblioteca.ItemUpdated -= AoMudar;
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
        GC.SuppressFinalize(this);
    }

    private void AoConfigurar(object? sender, MediaBrowser.Model.Plugins.BasePluginConfiguration e) => Marcar();

    private void AoMudar(object? sender, ItemChangeEventArgs e)
    {
        /* as gravações da própria união chegam sem motivo (None) e edições não trazem cópia nova: ficam de fora */
        if (e.Item is Movie or Episode && (e.UpdateReason & (ItemUpdateType.MetadataImport | ItemUpdateType.MetadataDownload)) != 0)
        {
            Marcar();
        }
    }

    private void AoEntrar(object? sender, ItemChangeEventArgs e)
    {
        if (e.Item is Movie or Episode)
        {
            Marcar();
        }
    }
    /* cada mudança empurra o relógio: roda quando a biblioteca sossegar */
    private void Marcar()
    {
        try
        {
            _timer?.Change(_calma, Timeout.InfiniteTimeSpan);
        }
        catch (ObjectDisposedException)
        {
        }
    }

    private async Task Rodar()
    {
        try
        {
            if (biblioteca.IsScanRunning)
            {
                Marcar();
                return;
            }

            await versoes.Unir(_fim.Token).ConfigureAwait(false);
        }
        catch (OperationCanceledException)
        {
        }
        catch (Exception e)
        {
            logger.LogWarning(e, "Pobreflix: união das cópias");
        }
    }
}
