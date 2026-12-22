using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Diz quais títulos estão numa pasta de biblioteca fora do ar (ex.: disco de rede desligado).
/// Uma pasta conta como fora do ar quando não existe, está vazia ou não responde a tempo.
/// </summary>
public class Disponibilidade(ILibraryManager biblioteca, IUserManager usuarios, ILogger<Disponibilidade> logger)
{
    private static readonly TimeSpan _validade = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan _espera = TimeSpan.FromSeconds(3);
    private readonly object _trava = new();
    private readonly object _travaIndice = new();
    private Dictionary<string, List<Guid>>? _indice;
    private DateTime _indiceEm;
    private readonly Dictionary<string, Checagem> _pastas = new(StringComparer.Ordinal);

    public async Task<IReadOnlyList<string>> ForaDoAr(IEnumerable<Guid> ids)
    {
        var raizes = biblioteca.GetVirtualFolders()
            .SelectMany(v => v.Locations ?? [])
            .Select(p => p.TrimEnd('/', '\\'))
            .Where(p => p.Length > 0)
            .Distinct(StringComparer.Ordinal)
            .OrderByDescending(p => p.Length)
            .ToList();

        var porRaiz = new Dictionary<string, List<Guid>>(StringComparer.Ordinal);
        foreach (var id in ids.Distinct())
        {
            var caminho = biblioteca.GetItemById(id)?.Path;
            var raiz = string.IsNullOrEmpty(caminho) ? null : raizes.Find(r => Dentro(caminho, r));
            if (raiz is null)
            {
                continue;
            }

            if (!porRaiz.TryGetValue(raiz, out var lista))
            {
                porRaiz[raiz] = lista = [];
            }

            lista.Add(id);
        }

        var respostas = await Task.WhenAll(porRaiz.Select(async r => (r.Value, NoAr: await NoAr(r.Key).ConfigureAwait(false)))).ConfigureAwait(false);
        return respostas.Where(r => !r.NoAr).SelectMany(r => r.Value).Select(i => i.ToString("N")).ToList();
    }

    /// <summary>
    /// Separa os títulos fora do ar dos que têm outra cópia que toca (versão unida pelo Jellyfin,
    /// ou o mesmo nome e ano em outra pasta). Só vale cópia que o usuário pode ver.
    /// </summary>
    public async Task<Situacao> Conferir(IEnumerable<Guid> ids, Guid usuarioId)
    {
        var fora = (await ForaDoAr(ids).ConfigureAwait(false)).Select(Guid.Parse).ToHashSet();
        var troca = new Dictionary<string, string>();
        if (fora.Count == 0)
        {
            return new Situacao([], troca);
        }

        var usuario = usuarios.GetUserById(usuarioId);
        var candidatos = new Dictionary<Guid, List<Guid>>();
        foreach (var id in fora.ToList())
        {
            var item = biblioteca.GetItemById(id);
            /* versões unidas são o mesmo título: se uma toca, ele não está fora do ar, e quem escolhe a cópia é o player */
            var unidas = item is Video vv && usuario is not null ? Unidas(vv).Where(o => !o.Id.Equals(id) && o.IsVisibleStandalone(usuario)).Select(o => o.Id).Distinct().ToList() : [];
            if (unidas.Count > 0 && (await ForaDoAr(unidas).ConfigureAwait(false)).Count < unidas.Count)
            {
                fora.Remove(id);
                continue;
            }

            var outros = item is null || usuario is null ? [] : Copias(item).Where(o => !o.Id.Equals(id) && o.IsVisibleStandalone(usuario)).Select(o => o.Id).Distinct().ToList();
            if (outros.Count > 0)
            {
                candidatos[id] = outros;
            }
        }

        if (candidatos.Count > 0)
        {
            var mortos = (await ForaDoAr(candidatos.Values.SelectMany(v => v)).ConfigureAwait(false)).Select(Guid.Parse).ToHashSet();
            foreach (var (id, outros) in candidatos)
            {
                var viva = outros.Find(o => !mortos.Contains(o));
                if (!viva.Equals(Guid.Empty))
                {
                    troca[id.ToString("N")] = viva.ToString("N");
                    fora.Remove(id);
                }
            }
        }

        return new Situacao(fora.Select(i => i.ToString("N")).ToList(), troca);
    }

    private IEnumerable<Video> Unidas(Video v)
    {
        var lista = biblioteca.GetLinkedAlternateVersions(v).ToList();
        if (v.PrimaryVersionId is Guid pid && biblioteca.GetItemById(pid) is Video principal)
        {
            lista.Add(principal);
            lista.AddRange(biblioteca.GetLinkedAlternateVersions(principal));
        }

        return lista;
    }

    private IEnumerable<BaseItem> Copias(BaseItem item)
    {
        var lista = new List<BaseItem>();

        var k = Chave(item);
        if (k is not null && Indice().TryGetValue(k, out var iguais))
        {
            lista.AddRange(iguais.Select(i => biblioteca.GetItemById(i)).OfType<BaseItem>());
        }

        return lista;
    }

    private static string? Chave(BaseItem i) =>
        i.GetBaseItemKind() is BaseItemKind.Movie or BaseItemKind.Series && i.ProductionYear is int ano && !string.IsNullOrEmpty(i.Name)
            ? $"{i.GetBaseItemKind()}|{ano}|{i.Name.ToLowerInvariant()}" : null;

    /* nome e ano -> títulos; refeito a cada 10 minutos, e só quando há algo fora do ar */
    private Dictionary<string, List<Guid>> Indice()
    {
        lock (_travaIndice)
        {
            if (_indice is null || DateTime.UtcNow - _indiceEm > TimeSpan.FromMinutes(10))
            {
                _indice = biblioteca.GetItemList(new InternalItemsQuery { IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Series], Recursive = true })
                    .Where(i => Chave(i) is not null)
                    .GroupBy(i => Chave(i)!, StringComparer.Ordinal)
                    .Where(g => g.Count() > 1)
                    .ToDictionary(g => g.Key, g => g.Select(i => i.Id).ToList(), StringComparer.Ordinal);
                _indiceEm = DateTime.UtcNow;
            }

            return _indice;
        }
    }

    private static bool Dentro(string caminho, string raiz) =>
        caminho.StartsWith(raiz, StringComparison.Ordinal)
        && (caminho.Length == raiz.Length || caminho[raiz.Length] is '/' or '\\');

    private async Task<bool> NoAr(string pasta)
    {
        Checagem c;
        lock (_trava)
        {
            /* enquanto uma leitura estiver presa, não abre outra: no máximo uma por pasta */
            if (!_pastas.TryGetValue(pasta, out c!) || (c.Leitura.IsCompleted && DateTime.UtcNow - c.Em > _validade))
            {
                _pastas[pasta] = c = new Checagem(Task.Factory.StartNew(() => Ler(pasta), CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default), DateTime.UtcNow);
            }
        }

        var resta = _espera - (DateTime.UtcNow - c.Em);
        if (!c.Leitura.IsCompleted && resta > TimeSpan.Zero)
        {
            await Task.WhenAny(c.Leitura, Task.Delay(resta)).ConfigureAwait(false);
        }

        return c.Leitura.IsCompletedSuccessfully && await c.Leitura.ConfigureAwait(false);
    }

    private bool Ler(string pasta)
    {
        try
        {
            return Directory.EnumerateFileSystemEntries(pasta).Any();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            logger.LogDebug(e, "Pobreflix: pasta fora do ar");
            return false;
        }
    }

    private sealed record Checagem(Task<bool> Leitura, DateTime Em);
}

/// <summary>Fora: não tocam agora. Troca: tocam por outra cópia (id pedido, id da cópia).</summary>
public record Situacao(IReadOnlyList<string> Fora, IReadOnlyDictionary<string, string> Troca);
