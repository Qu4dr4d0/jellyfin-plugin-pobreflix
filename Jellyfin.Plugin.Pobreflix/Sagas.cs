using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Entities.Movies;
using MediaBrowser.Controller.Library;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Uma coleção. Filmes: em ordem de lançamento, cada um como [título que aparece, outras cópias dele...].
/// Vistos: os que a pessoa já terminou, em qualquer cópia. Duracao: a soma dos filmes, em ticks.
/// </summary>
public record Saga(string Id, string Nome, IReadOnlyList<IReadOnlyList<string>> Filmes, IReadOnlyList<string> Vistos, long Duracao, bool Favorita);

/// <summary>
/// Coleções com dois filmes ou mais. A lista sai daqui porque, com a biblioteca "Coleções" desligada,
/// a pesquisa do Jellyfin não devolve nenhuma, embora cada coleção continue abrindo normalmente.
/// </summary>
public class Sagas(ILibraryManager biblioteca, IUserManager usuarios)
{
    private static readonly TimeSpan _validade = TimeSpan.FromMinutes(10);
    private readonly object _trava = new();
    private List<Grupo>? _prontas;
    private DateTime _em;

    /// <summary>Só entram os filmes que este usuário pode ver.</summary>
    public IReadOnlyList<Saga> Listar(Guid usuarioId)
    {
        var usuario = usuarios.GetUserById(usuarioId);
        var todas = usuario is null ? [] : Todas();
        if (todas.Count == 0)
        {
            return [];
        }

        HashSet<Guid> Ids(bool? vistos) => biblioteca.GetItemIds(new InternalItemsQuery(usuario)
        {
            IncludeItemTypes = [BaseItemKind.Movie],
            Recursive = true,
            IsVirtualItem = false,
            IncludeAlternateVersions = true,
            GroupByPresentationUniqueKey = false,
            IsPlayed = vistos
        }).ToHashSet();

        var pode = Ids(null);
        var terminou = Ids(true);
        var favoritas = biblioteca.GetItemIds(new InternalItemsQuery(usuario)
        {
            IncludeItemTypes = [BaseItemKind.BoxSet],
            ItemIds = todas.Select(g => g.Colecao.Id).ToArray(),
            IsFavorite = true
        }).ToHashSet();

        var lista = new List<Saga>();
        foreach (var g in todas)
        {
            var filmes = g.Titulos
                .Select(t => (Mostra: t.Ids.Find(pode.Contains), t.Ids, t.Duracao))
                .Where(t => !t.Mostra.Equals(Guid.Empty))
                .ToList();
            if (filmes.Count < 2 || !g.Colecao.IsVisibleStandalone(usuario))
            {
                continue;
            }

            lista.Add(new Saga(
                g.Colecao.Id.ToString("N"),
                g.Colecao.Name ?? string.Empty,
                filmes.Select(t => (IReadOnlyList<string>)t.Ids.Prepend(t.Mostra).Distinct().Select(i => i.ToString("N")).ToList()).ToList(),
                filmes.Where(t => t.Ids.Exists(terminou.Contains)).Select(t => t.Mostra.ToString("N")).ToList(),
                filmes.Sum(t => t.Duracao),
                favoritas.Contains(g.Colecao.Id)));
        }

        return lista;
    }

    private List<Grupo> Todas()
    {
        lock (_trava)
        {
            if (_prontas is null || DateTime.UtcNow - _em > _validade)
            {
                _prontas = Montar();
                _em = DateTime.UtcNow;
            }

            return _prontas;
        }
    }

    private List<Grupo> Montar()
    {
        var filmes = biblioteca.GetItemList(new InternalItemsQuery
        {
            IncludeItemTypes = [BaseItemKind.Movie],
            Recursive = true,
            IsVirtualItem = false,
            IncludeAlternateVersions = true,
            GroupByPresentationUniqueKey = false
        }).OfType<Movie>().DistinctBy(m => m.Id).ToDictionary(m => m.Id);
        var copias = filmes.Values.Where(m => m.PrimaryVersionId.HasValue).ToLookup(m => m.PrimaryVersionId!.Value, m => m.Id);

        var grupos = new List<Grupo>();
        foreach (var c in biblioteca.GetItemList(new InternalItemsQuery { IncludeItemTypes = [BaseItemKind.BoxSet], Recursive = true }).OfType<BoxSet>())
        {
            var titulos = c.LinkedChildren
                .Select(l => l.ItemId is Guid i ? filmes.GetValueOrDefault(i) : null)
                .OfType<Movie>()
                .Select(m => m.PrimaryVersionId is Guid p && filmes.TryGetValue(p, out var principal) ? principal : m)
                .DistinctBy(m => m.Id)
                /* o mesmo filme em duas pastas, sem união das cópias, conta uma vez */
                .GroupBy(m => (Nome: (m.Name ?? string.Empty).ToLowerInvariant(), m.ProductionYear))
                .OrderBy(g => g.Min(Lancamento)).ThenBy(g => g.First().SortName, StringComparer.OrdinalIgnoreCase)
                .Select(g => new Titulo(g.Select(m => m.Id).Concat(g.SelectMany(m => copias[m.Id])).ToList(), g.Max(m => m.RunTimeTicks ?? 0)))
                .ToList();
            if (titulos.Count > 1)
            {
                grupos.Add(new Grupo(c, titulos));
            }
        }

        return grupos;
    }

    /* sem data: fim do ano do filme; sem ano: por último */
    private static DateTime Lancamento(Movie m) =>
        m.PremiereDate ?? (m.ProductionYear is int ano and > 0 and < 9999 ? new DateTime(ano, 12, 31, 0, 0, 0, DateTimeKind.Utc) : DateTime.MaxValue);

    /* Ids: primeiro as principais, depois as outras cópias */
    private sealed record Titulo(List<Guid> Ids, long Duracao);

    private sealed record Grupo(BoxSet Colecao, List<Titulo> Titulos);
}
