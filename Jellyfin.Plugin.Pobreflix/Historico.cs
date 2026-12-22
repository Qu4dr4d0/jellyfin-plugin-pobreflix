using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Entities.Movies;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Uma reprodução: usuário, item, segundos de fato assistidos e data.</summary>
public record Reproducao(Guid U, Guid I, int S, DateTime D);

/// <summary>Registro próprio das reproduções (um JSON por linha), na pasta de dados do Jellyfin.</summary>
public class Historico
{
    private readonly object _trava = new();
    private readonly string _arquivo;
    private readonly string _playbackReporting;
    private readonly ILogger<Historico> _logger;
    private List<Reproducao>? _itens;

    public Historico(IApplicationPaths caminhos, ILogger<Historico> logger)
    {
        _logger = logger;
        var pasta = Path.Combine(caminhos.DataPath, "pobreflix");
        Directory.CreateDirectory(pasta);
        _arquivo = Path.Combine(pasta, "reproducoes.jsonl");
        _playbackReporting = Path.Combine(caminhos.DataPath, "playback_reporting.db");
    }

    public IReadOnlyList<Reproducao> Todas()
    {
        lock (_trava)
        {
            return Carregar().ToArray();
        }
    }

    public void Registrar(Reproducao r)
    {
        lock (_trava)
        {
            var itens = Carregar();
            File.AppendAllText(_arquivo, JsonSerializer.Serialize(r) + "\n");
            itens.Add(r);
        }
    }

    private List<Reproducao> Carregar()
    {
        if (_itens is not null)
        {
            return _itens;
        }

        var l = new List<Reproducao>();
        if (File.Exists(_arquivo))
        {
            foreach (var linha in File.ReadLines(_arquivo))
            {
                try
                {
                    if (JsonSerializer.Deserialize<Reproducao>(linha) is { } r)
                    {
                        l.Add(r);
                    }
                }
                catch (JsonException)
                {
                    /* linha cortada por queda de energia: ignora só ela */
                }
            }
        }
        else
        {
            l = Importar();
            File.WriteAllLines(_arquivo, l.Select(r => JsonSerializer.Serialize(r)));
        }

        return _itens = l;
    }

    /// <summary>Na primeira vez, aproveita o que o plugin Playback Reporting já tiver (só leitura).</summary>
    private List<Reproducao> Importar()
    {
        var l = new List<Reproducao>();
        if (!File.Exists(_playbackReporting))
        {
            return l;
        }

        try
        {
            var origem = new SqliteConnectionStringBuilder { DataSource = _playbackReporting, Mode = SqliteOpenMode.ReadOnly, Pooling = false };
            using var c = new SqliteConnection(origem.ToString());
            c.Open();
            using var q = c.CreateCommand();
            q.CommandText = "select UserId, ItemId, PlayDuration, DateCreated from PlaybackActivity";
            using var r = q.ExecuteReader();
            while (r.Read())
            {
                if (Guid.TryParse(r[0]?.ToString(), out var u) && Guid.TryParse(r[1]?.ToString(), out var i) && int.TryParse(r[2]?.ToString(), out var s))
                {
                    _ = DateTime.TryParse(r[3]?.ToString(), CultureInfo.InvariantCulture, out var d);
                    l.Add(new Reproducao(u, i, s, d));
                }
            }

            _logger.LogInformation("Pobreflix: {Total} reproduções importadas do Playback Reporting", l.Count);
        }
        catch (SqliteException e)
        {
            _logger.LogWarning(e, "Pobreflix: não foi possível importar do Playback Reporting");
        }

        return l;
    }
}

/// <summary>Mede o tempo realmente assistido; vídeo em pausa não conta.</summary>
public class Observador(ISessionManager sessoes, Historico historico, ILogger<Observador> logger) : IHostedService
{
    /* os apps avisam a cada ~10 s; intervalo maior que isto é aparelho que sumiu */
    private static readonly TimeSpan _maxIntervalo = TimeSpan.FromSeconds(60);
    private readonly ConcurrentDictionary<string, Andamento> _tocando = new();

    public Task StartAsync(CancellationToken cancellationToken)
    {
        sessoes.PlaybackStart += AoAndar;
        sessoes.PlaybackProgress += AoAndar;
        sessoes.PlaybackStopped += AoParar;
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        sessoes.PlaybackStart -= AoAndar;
        sessoes.PlaybackProgress -= AoAndar;
        sessoes.PlaybackStopped -= AoParar;
        return Task.CompletedTask;
    }

    private static string? Chave(PlaybackProgressEventArgs e)
        => e.Item is Movie or Episode && e.Session is not null ? e.Session.Id + "|" + e.Item.Id : null;

    private void AoAndar(object? sender, PlaybackProgressEventArgs e)
    {
        if (Chave(e) is { } k)
        {
            _tocando.GetOrAdd(k, _ => new Andamento()).Avancar(e.IsPaused);
        }
    }

    private void AoParar(object? sender, PlaybackStopEventArgs e)
    {
        try
        {
            if (Chave(e) is not { } k || !_tocando.TryRemove(k, out var a))
            {
                return;
            }

            a.Avancar(true);
            var seg = (int)a.Visto.TotalSeconds;
            if (seg < 10)
            {
                return;
            }

            foreach (var u in e.Users)
            {
                historico.Registrar(new Reproducao(u.Id, e.Item.Id, seg, DateTime.UtcNow));
            }
        }
        catch (Exception ex)
        {
            /* um erro aqui nunca pode atrapalhar a reprodução */
            logger.LogWarning(ex, "Pobreflix: reprodução não registrada");
        }
    }

    private sealed class Andamento
    {
        private readonly object _trava = new();
        private DateTime _ultimo = DateTime.UtcNow;
        private bool _pausado;

        public TimeSpan Visto { get; private set; }

        public void Avancar(bool pausado)
        {
            lock (_trava)
            {
                var agora = DateTime.UtcNow;
                var d = agora - _ultimo;
                if (!_pausado)
                {
                    Visto += d < _maxIntervalo ? d : _maxIntervalo;
                }

                _ultimo = agora;
                _pausado = pausado;
            }
        }
    }
}
