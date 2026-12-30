using System.Text.Json;
using Jellyfin.Data;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Library;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Avisa por e-mail quem pediu um título (aprovado, recusado, chegou) e, uma vez por dia, os administradores
/// sobre pedidos novos. Olha a lista de tempos em tempos: assim vale também para o que foi respondido direto
/// no Seerr. O que já existia quando a opção foi ligada não gera aviso.
/// </summary>
public sealed class AvisosDePedidos(
    Pedidos pedidos,
    Contas contas,
    Carteiro carteiro,
    Marca marca,
    IUserManager usuarios,
    IApplicationPaths caminhos,
    ILogger<AvisosDePedidos> logger) : BackgroundService
{
#if TESTE
    private static readonly TimeSpan _minuto = TimeSpan.FromMilliseconds(200);
#else
    private static readonly TimeSpan _minuto = TimeSpan.FromMinutes(1);
#endif
    private const int MaxLinhas = 20, MaxFalhas = 3;
    private static readonly TimeSpan _passo = 5 * _minuto;
    /* respostas dadas em sequência viram um e-mail só */
    private static readonly TimeSpan _entreAvisos = 30 * _minuto;
    private static readonly TimeSpan _juntarNovos = 15 * _minuto;
    private static readonly TimeSpan _entreResumos = 1440 * _minuto;
    private static readonly TimeSpan _depoisDeFalhar = 60 * _minuto;
    private readonly string _arquivo = Path.Combine(caminhos.DataPath, "pobreflix", "avisos-pedidos.json");
    /* os códigos de entrada usam o mesmo limite do Resend: os avisos nunca gastam tudo */
    private readonly Limite _dia = new(10, 50, 1440 * _minuto);
    private readonly Dictionary<Guid, (DateTime Ate, int Vezes)> _falhas = [];
    private Memoria? _memoria;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(2 * _minuto, stoppingToken).ConfigureAwait(false);
            using var relogio = new PeriodicTimer(_passo);
            do
            {
                try
                {
                    await Olhar().ConfigureAwait(false);
                }
                catch (FalhaPedidos e)
                {
                    logger.LogDebug(e, "Pobreflix: avisos de pedidos ficam para a próxima volta");
                }
                catch (Exception e) when (e is not OperationCanceledException)
                {
                    logger.LogWarning(e, "Pobreflix: avisos de pedidos");
                }
            }
            while (await relogio.WaitForNextTickAsync(stoppingToken).ConfigureAwait(false));
        }
        catch (OperationCanceledException)
        {
            /* o servidor está desligando */
        }
    }

    private async Task Olhar()
    {
        if (Plugin.Instance?.Configuration is not { } cfg)
        {
            return;
        }

        if (!cfg.AvisarQuemPediu && !cfg.AvisarPedidosNovos)
        {
            /* ligar de novo recomeça dali, sem avisar o que aconteceu enquanto estava desligado */
            _memoria = null;
            File.Delete(_arquivo);
            return;
        }

        if (!Pedidos.Aberto || !Carteiro.Pronto)
        {
            return;
        }

        var agora = DateTime.UtcNow;
        var m = _memoria ??= Ler();
        var lista = await pedidos.Andamentos(n => m?.Avisados.GetValueOrDefault(n) == "chegou").ConfigureAwait(false);
        if (m is null)
        {
            _memoria = m = new Memoria { Desde = agora, Avisados = lista.ToDictionary(a => a.Numero, a => a.Estado) };
            Gravar(m);
            return;
        }

        var antes = JsonSerializer.Serialize(m);
        var porPessoa = new Dictionary<Guid, List<Andamento>>();
        foreach (var a in lista)
        {
            var visto = m.Avisados.TryGetValue(a.Numero, out var ultimo);
            if (visto && (ultimo == a.Estado || ultimo == "chegou"))
            {
                continue;
            }

            if (!visto && a.Estado == "espera" && a.Em >= m.Desde && cfg.AvisarPedidosNovos && !Administra(a.Quem))
            {
                m.Novos[a.Numero] = agora;
            }

            /* aprovado de primeira é quem não precisa de resposta; o administrador já sabe o que ele mesmo respondeu */
            var calado = a.Estado == "espera" || (!visto && (a.Estado == "aprovado" || a.Em < m.Desde)) || (a.Estado != "chegou" && Administra(a.Quem));
            if (calado || !cfg.AvisarQuemPediu || Email(a.Quem) is null)
            {
                m.Avisados[a.Numero] = a.Estado;
                continue;
            }

            if (!porPessoa.TryGetValue(a.Quem, out var dela))
            {
                porPessoa[a.Quem] = dela = [];
            }

            dela.Add(a);
        }

        if (JsonSerializer.Serialize(m) != antes)
        {
            Gravar(m);
        }

        foreach (var (quem, dela) in porPessoa)
        {
            await AvisarPessoa(m, quem, dela, agora).ConfigureAwait(false);
        }

        await AvisarAdministradores(m, lista, cfg.AvisarPedidosNovos, agora).ConfigureAwait(false);
    }

    private async Task AvisarPessoa(Memoria m, Guid quem, List<Andamento> dela, DateTime agora)
    {
        var falha = _falhas.GetValueOrDefault(quem);
        if (agora < falha.Ate || agora - m.Ultimo.GetValueOrDefault(quem) < _entreAvisos)
        {
            return;
        }

        /* sem o nome do título o aviso não diz nada: espera a próxima volta */
        var prontos = new List<(Andamento Pedido, string Nome)>();
        foreach (var a in dela)
        {
            if (await Nome(a).ConfigureAwait(false) is { } nome)
            {
                prontos.Add((a, nome));
            }
        }

        if (prontos.Count == 0 || Email(quem) is not { } email || !_dia.Pode(quem.ToString()))
        {
            return;
        }

        var c = Escrever(prontos);
        if (await carteiro.Enviar(email, c.Assunto, c.Titulo, c.Texto, null, c.Link, c.Botao).ConfigureAwait(false))
        {
            _falhas.Remove(quem);
            m.Ultimo[quem] = agora;
        }
        else if (falha.Vezes + 1 < MaxFalhas)
        {
            _falhas[quem] = (agora + _depoisDeFalhar, falha.Vezes + 1);
            return;
        }
        else
        {
            _falhas.Remove(quem);
        }

        foreach (var (a, _) in prontos)
        {
            m.Avisados[a.Numero] = a.Estado;
        }

        Gravar(m);
    }

    private Carta Escrever(List<(Andamento Pedido, string Nome)> l)
    {
        if (l.Count == 1)
        {
            var (a, nome) = l[0];
            return a.Estado switch
            {
                "chegou" => new Carta($"Chegou: {nome}", "Seu pedido chegou", $"{nome} já está no {marca.Nome}. É só abrir e assistir.", Link(a.Item is null ? string.Empty : "details?id=" + a.Item), "Assistir"),
                "recusado" => new Carta($"Seu pedido: {nome}", "Seu pedido não foi aprovado", $"Desta vez não deu para atender o pedido de {nome}.", Link("search?pfped=meus"), "Ver meus pedidos"),
                _ => new Carta($"Pedido aprovado: {nome}", "Seu pedido foi aprovado", $"{nome} foi aprovado. Quando chegar, você recebe outro aviso.", Link("search?pfped=meus"), "Ver meus pedidos")
            };
        }

        var grupos = new[] { ("chegou", "Já dá para assistir", "chegaram"), ("aprovado", "Aprovados", "foram aprovados"), ("recusado", "Não aprovados", "não foram aprovados") }
            .Select(g => (Nome: g.Item2, Fim: g.Item3, Itens: l.Where(x => x.Pedido.Estado == g.Item1).Select(x => x.Nome).ToList()))
            .Where(g => g.Itens.Count > 0)
            .ToList();
        var titulo = grupos.Count == 1 ? $"{l.Count} pedidos seus {grupos[0].Fim}" : "Novidades nos seus pedidos";
        return new Carta(titulo, titulo, string.Join("\n\n", grupos.Select(g => (grupos.Count == 1 ? string.Empty : g.Nome + ":\n") + Linhas(g.Itens))), Link("search?pfped=meus"), "Ver meus pedidos");
    }

    private async Task AvisarAdministradores(Memoria m, IReadOnlyList<Andamento> lista, bool ligado, DateTime agora)
    {
        if (m.Novos.Count == 0)
        {
            return;
        }

        var emails = ligado ? contas.Listar().Where(c => c.Email is not null && Administra(c.Dono)).Select(c => c.Email!).ToList() : [];
        var novos = lista.Where(a => a.Estado == "espera" && m.Novos.ContainsKey(a.Numero)).ToList();
        if (emails.Count == 0 || novos.Count == 0)
        {
            m.Novos.Clear();
            Gravar(m);
            return;
        }

        /* quem pede costuma pedir vários: dá um tempo para virem no mesmo aviso */
        if (agora - m.Novos.Values.Min() < _juntarNovos || agora - m.Resumo < _entreResumos)
        {
            return;
        }

        var linhas = new List<string>();
        foreach (var a in novos)
        {
            linhas.Add((await Nome(a).ConfigureAwait(false) ?? "Título sem nome") + (contas.NomeDe(a.Quem) is { } quem ? ", de " + quem : string.Empty));
        }

        var titulo = novos.Count == 1 ? "Novo pedido" : $"{novos.Count} pedidos novos";
        var total = lista.Count(a => a.Estado == "espera");
        var texto = Linhas(linhas) + (total > novos.Count ? $"\n\nAo todo, {total} pedidos esperam resposta." : string.Empty);
        var foi = false;
        foreach (var email in emails)
        {
            foi |= await carteiro.Enviar(email, novos.Count == 1 ? "Novo pedido: " + linhas[0] : titulo, titulo, texto, null, Link("search?pfped=aprovar"), "Ver pedidos").ConfigureAwait(false);
        }

        if (foi)
        {
            m.Novos.Clear();
        }

        m.Resumo = foi ? agora : agora - _entreResumos + _depoisDeFalhar;
        Gravar(m);
    }

    private static string Linhas(List<string> l) =>
        string.Join('\n', l.Take(MaxLinhas).Select(x => "\u2022 " + x)) + (l.Count > MaxLinhas ? $"\ne mais {l.Count - MaxLinhas}" : string.Empty);

    /// <summary>O nome do título, com as temporadas pedidas quando é série.</summary>
    private async Task<string?> Nome(Andamento a)
    {
        if (await pedidos.NomeDoTitulo(a.Tipo, a.Id).ConfigureAwait(false) is not { Length: > 0 } nome)
        {
            return null;
        }

        nome = string.Concat(nome.Where(c => !char.IsControl(c)));
        var t = a.Temporadas;
        return a.Tipo != "tv" || t.Count == 0 ? nome
            : t.Count == 1 ? $"{nome} (temporada {t[0]})"
            : $"{nome} (temporadas {string.Join(", ", t.Take(t.Count - 1))} e {t[^1]})";
    }

    private static string? Link(string pagina) =>
        Google.Publico(Plugin.Instance!.Configuration) is { } raiz ? raiz.AbsoluteUri.TrimEnd('/') + "/web/#/" + (pagina.Length > 0 ? pagina : "home") : null;

    private bool Administra(Guid quem) => quem != Guid.Empty && usuarios.GetUserById(quem)?.HasPermission(PermissionKind.IsAdministrator) == true;

    private string? Email(Guid quem) =>
        quem != Guid.Empty && usuarios.GetUserById(quem) is { } u && !u.HasPermission(PermissionKind.IsDisabled) ? contas.De(quem)?.Email : null;

    private Memoria? Ler()
    {
        try
        {
            return File.Exists(_arquivo) ? JsonSerializer.Deserialize<Memoria>(File.ReadAllBytes(_arquivo)) : null;
        }
        catch (JsonException e)
        {
            /* sem saber o que já foi avisado, recomeça de agora: melhor faltar um aviso que repetir todos */
            logger.LogWarning(e, "Pobreflix: avisos-pedidos.json ilegível");
            return null;
        }
    }

    private void Gravar(Memoria m)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(_arquivo)!);
        File.WriteAllText(_arquivo + ".novo", JsonSerializer.Serialize(m));
        File.Move(_arquivo + ".novo", _arquivo, true);
    }

    private sealed record Carta(string Assunto, string Titulo, string Texto, string? Link, string Botao);

    /// <summary>O que já foi avisado de cada pedido, os novos que ainda não entraram no resumo e quando saiu cada aviso.</summary>
    private sealed class Memoria
    {
        public DateTime Desde { get; set; }

        public Dictionary<int, string> Avisados { get; set; } = [];

        public Dictionary<int, DateTime> Novos { get; set; } = [];

        public DateTime Resumo { get; set; }

        public Dictionary<Guid, DateTime> Ultimo { get; set; } = [];
    }
}
