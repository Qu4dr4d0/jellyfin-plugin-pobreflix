namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Vigia as pastas das bibliotecas: diz se cada uma responde e tem algo dentro.
/// Logo depois de ligar, o Jellyfin ocupa os discos de rede e a primeira leitura pode demorar ou falhar;
/// nesse começo a vigia tenta de novo e só dá a pasta como caída se a demora for longa.
/// </summary>
public sealed class Vigia(Func<string, bool> ler, Func<TimeSpan> ligadoHa)
{
    private static readonly TimeSpan _validade = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan _espera = TimeSpan.FromSeconds(3);
    private static readonly TimeSpan _comeco = TimeSpan.FromMinutes(3);
    private static readonly TimeSpan _tolera = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan _pausa = TimeSpan.FromMilliseconds(700);
    private readonly object _trava = new();
    private readonly Dictionary<string, Checagem> _pastas = new(StringComparer.Ordinal);

    public async Task<bool> NoAr(string pasta)
    {
        Checagem c;
        lock (_trava)
        {
            /* enquanto uma leitura estiver presa, não abre outra: no máximo uma por pasta */
            if (!_pastas.TryGetValue(pasta, out c!) || (c.Leitura.IsCompleted && DateTime.UtcNow - c.Em > _validade))
            {
                var comeco = ligadoHa() < _comeco;
                _pastas[pasta] = c = new Checagem(Task.Factory.StartNew(() => Tentar(pasta, comeco ? 3 : 1), CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default), DateTime.UtcNow, comeco);
            }
        }

        var resta = _espera - (DateTime.UtcNow - c.Em);
        if (!c.Leitura.IsCompleted && resta > TimeSpan.Zero)
        {
            await Task.WhenAny(c.Leitura, Task.Delay(resta)).ConfigureAwait(false);
        }

        if (!c.Leitura.IsCompleted)
        {
            /* ainda sem resposta: no começo é cedo para dizer que caiu */
            return c.Comeco && DateTime.UtcNow - c.Em < _tolera;
        }

        return c.Leitura.IsCompletedSuccessfully && await c.Leitura.ConfigureAwait(false);
    }

    private bool Tentar(string pasta, int vezes)
    {
        for (var i = 1; ; i++)
        {
            if (ler(pasta))
            {
                return true;
            }

            if (i >= vezes)
            {
                return false;
            }

            Thread.Sleep(_pausa);
        }
    }

    private sealed record Checagem(Task<bool> Leitura, DateTime Em, bool Comeco);
}
