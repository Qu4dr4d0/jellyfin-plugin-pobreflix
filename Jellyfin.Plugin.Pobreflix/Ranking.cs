using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Entities.Movies;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;

namespace Jellyfin.Plugin.Pobreflix;

public record ResultadoTop10(IReadOnlyList<string> Filmes, IReadOnlyList<string> Series);

/// <summary>
/// Top 10 somando todos os usuários. Conta como espectador quem terminou ou viu 5 minutos.
/// Ordem: mais espectadores, mais conclusões, mais tempo assistido.
/// </summary>
public class Ranking(ILibraryManager biblioteca, IUserManager usuarios, IUserDataManager dadosUsuario, Historico historico)
{
    private const double MinSegundos = 300;
    private static readonly TimeSpan _validade = TimeSpan.FromMinutes(10);
    private readonly object _trava = new();
    private ResultadoTop10? _pronto;
    private DateTime _em;

    public ResultadoTop10 Obter()
    {
        lock (_trava)
        {
            if (_pronto is null || DateTime.UtcNow - _em > _validade)
            {
                _pronto = Calcular();
                _em = DateTime.UtcNow;
            }

            return _pronto;
        }
    }

    private static double Duracao(BaseItem i) => (i.RunTimeTicks ?? 0) / (double)TimeSpan.TicksPerSecond;

    private ResultadoTop10 Calcular()
    {
        var itens = new Dictionary<Guid, BaseItem?>();
        BaseItem? Item(Guid id)
        {
            if (!itens.TryGetValue(id, out var i))
            {
                itens[id] = i = biblioteca.GetItemById(id);
            }

            return i;
        }

        var seg = new Dictionary<(Guid U, Guid I), double>();
        var terminou = new HashSet<(Guid U, Guid I)>();
        var existentes = usuarios.GetUsers().ToList();
        var ids = existentes.Select(u => u.Id).ToHashSet();

        foreach (var r in historico.Todas())
        {
            if (!ids.Contains(r.U) || Item(r.I) is not { } i)
            {
                continue;
            }

            /* cada sessão vale no máximo a duração do título */
            var dur = Duracao(i);
            seg[(r.U, r.I)] = seg.GetValueOrDefault((r.U, r.I)) + (dur > 0 ? Math.Min(r.S, dur) : r.S);
        }

        /* o que o próprio Jellyfin guarda: vale também para o que foi visto antes do plugin */
        BaseItemKind[] tipos = [BaseItemKind.Movie, BaseItemKind.Episode];
        foreach (var u in existentes)
        {
            var vistos = biblioteca.GetItemList(new InternalItemsQuery(u) { IncludeItemTypes = tipos, Recursive = true, IsPlayed = true, IncludeAlternateVersions = true, GroupByPresentationUniqueKey = false });
            var parados = biblioteca.GetItemList(new InternalItemsQuery(u) { IncludeItemTypes = tipos, Recursive = true, IsResumable = true, IncludeAlternateVersions = true, GroupByPresentationUniqueKey = false });
            foreach (var i in vistos.Concat(parados))
            {
                var d = dadosUsuario.GetUserData(u, i);
                if (d is null || d.PlayCount <= 0)
                {
                    continue;
                }

                itens[i.Id] = i;
                var k = (u.Id, i.Id);
                if (d.Played)
                {
                    terminou.Add(k);
                }

                var s = d.Played ? Duracao(i) : d.PlaybackPositionTicks / (double)TimeSpan.TicksPerSecond;
                seg[k] = Math.Max(seg.GetValueOrDefault(k), s);
            }
        }

        var filmes = new Dictionary<string, Linha>();
        var series = new Dictionary<string, Linha>();
        foreach (var (k, s) in seg)
        {
            var fim = terminou.Contains(k);
            if (s < MinSegundos && !fim)
            {
                continue;
            }

            var i = Item(k.I);
            /* cópias unidas (Merge Versions): conta para o título principal, que é o que aparece no site */
            if (i is Video { PrimaryVersionId: { } pv } && Item(pv) is { } principal)
            {
                i = principal;
            }

            var alvo = i is Episode ep ? Item(ep.SeriesId) : i as Movie;
            if (alvo is null)
            {
                continue;
            }

            /* a mesma obra em duas pastas conta como uma só */
            var nome = (alvo.Name ?? string.Empty).ToLowerInvariant() + "|" + alvo.ProductionYear;
            var lista = alvo is Series ? series : filmes;
            if (!lista.TryGetValue(nome, out var l))
            {
                lista[nome] = l = new Linha(nome);
            }

            l.Usuarios.Add(k.U);
            l.Fim += fim ? 1 : 0;
            l.Segundos += s;
            l.Ids[alvo.Id] = l.Ids.GetValueOrDefault(alvo.Id) + s;
        }

        return new ResultadoTop10(Ordenar(filmes), Ordenar(series));
    }

    /* 20 por lista: sobra para quem não tem acesso a algum título */
    private static List<string> Ordenar(Dictionary<string, Linha> d) => d.Values
        .OrderByDescending(l => l.Usuarios.Count)
        .ThenByDescending(l => l.Fim)
        .ThenByDescending(l => l.Segundos)
        .ThenBy(l => l.Nome, StringComparer.Ordinal)
        .Take(20)
        .Select(l => l.Ids.MaxBy(x => x.Value).Key.ToString("N"))
        .ToList();

    private sealed class Linha(string nome)
    {
        public string Nome { get; } = nome;

        public HashSet<Guid> Usuarios { get; } = [];

        public int Fim { get; set; }

        public double Segundos { get; set; }

        public Dictionary<Guid, double> Ids { get; } = [];
    }
}
