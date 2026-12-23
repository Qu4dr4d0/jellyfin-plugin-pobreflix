using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;
using MediaBrowser.Controller.Trickplay;
using MediaBrowser.Model.Configuration;
using MediaBrowser.Model.Tasks;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Gera as miniaturas da barra do vídeo pelo próprio Jellyfin, mas escolhendo os títulos: o Jellyfin só
/// liga isso por biblioteca inteira, e ler os vídeos de outro servidor gastaria a internet dele.
/// Ficam de fora as "Pastas que ficam por último". Nada é escrito nas pastas de mídia por esta tarefa.
/// </summary>
public class Miniaturas(
    ILibraryManager biblioteca,
    ITrickplayManager trickplay,
    ISessionManager sessoes,
    ITaskManager tarefas,
    ILogger<Miniaturas> logger) : IScheduledTask
{
    private static readonly TimeSpan _espera = TimeSpan.FromSeconds(20);

    public string Name => "Miniaturas da barra do vídeo";

    public string Key => "PobreflixMiniaturas";

    public string Description => "Cria as imagens que aparecem ao arrastar a barra do tempo. Pula as pastas que ficam por último e espera enquanto um vídeo estiver sendo convertido para alguém.";

    public string Category => "Pobreflix";

    public IEnumerable<TaskTriggerInfo> GetDefaultTriggers() =>
    [
        new TaskTriggerInfo { Type = TaskTriggerInfoType.DailyTrigger, TimeOfDayTicks = TimeSpan.FromHours(4).Ticks, MaxRuntimeTicks = TimeSpan.FromHours(5).Ticks }
    ];

    public async Task ExecuteAsync(IProgress<double> progress, CancellationToken cancellationToken)
    {
        var cfg = Plugin.Instance?.Configuration;
        if (cfg is null || !cfg.Miniaturas)
        {
            return;
        }

        PararTarefaDoJellyfin();

        var fora = Versoes.Pastas(cfg.PastasPorUltimo);
        var videos = biblioteca.GetItemList(new InternalItemsQuery
        {
            IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Episode],
            Recursive = true,
            IsVirtualItem = false,
            GroupByPresentationUniqueKey = false
        }).OfType<Video>()
            .Where(v => !string.IsNullOrEmpty(v.Path) && !fora.Exists(p => Versoes.Dentro(v.Path, p)))
            .OrderByDescending(v => v.DateCreated).ToList();

        var opcoes = new LibraryOptions { EnableTrickplayImageExtraction = true };
        var falhas = 0;
        for (var i = 0; i < videos.Count; i++)
        {
            while (sessoes.Sessions.Any(s => s.NowPlayingItem is not null && s.TranscodingInfo is { IsVideoDirect: false }))
            {
                await Task.Delay(_espera, cancellationToken).ConfigureAwait(false);
            }

            cancellationToken.ThrowIfCancellationRequested();
            var v = videos[i];
            try
            {
                if (File.Exists(v.Path))
                {
                    await trickplay.RefreshTrickplayDataAsync(v, false, opcoes, cancellationToken).ConfigureAwait(false);
                }
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                falhas++;
                logger.LogWarning(e, "Pobreflix: não foi possível criar as miniaturas de {Nome}", v.Name);
            }

            progress.Report(100d * (i + 1) / videos.Count);
        }

        logger.LogInformation("Pobreflix: miniaturas conferidas em {Total} vídeos, {Falhas} falhas", videos.Count, falhas);
    }

    /* a tarefa diária do Jellyfin APAGA as miniaturas das bibliotecas em que a opção dele está desligada:
       se nenhuma biblioteca usa a opção dele, ela só serviria para desfazer esta aqui */
    private void PararTarefaDoJellyfin()
    {
        if (biblioteca.GetVirtualFolders().Any(b => b.LibraryOptions?.EnableTrickplayImageExtraction == true))
        {
            return;
        }

        foreach (var t in tarefas.ScheduledTasks.Where(t => t.ScheduledTask.Key == "RefreshTrickplayImages" && t.Triggers.Count > 0))
        {
            t.Triggers = [];
            logger.LogInformation("Pobreflix: horário automático da tarefa {Nome} do Jellyfin retirado, para ela não apagar as miniaturas", t.Name);
        }
    }
}
