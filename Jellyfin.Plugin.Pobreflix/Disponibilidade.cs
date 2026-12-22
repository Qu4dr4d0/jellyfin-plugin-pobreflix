using MediaBrowser.Controller.Library;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Diz quais títulos estão numa pasta de biblioteca fora do ar (ex.: disco de rede desligado).
/// Uma pasta conta como fora do ar quando não existe, está vazia ou não responde a tempo.
/// </summary>
public class Disponibilidade(ILibraryManager biblioteca, ILogger<Disponibilidade> logger)
{
    private static readonly TimeSpan _validade = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan _espera = TimeSpan.FromSeconds(3);
    private readonly object _trava = new();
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
