using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;
using Jellyfin.Data.Enums;
using Jellyfin.Database.Implementations.Entities;
using MediaBrowser.Common.Api;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Net;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Um cartaz. Estado: "tem", "pedido" ou vazio (dá para pedir). Item: código no Jellyfin, se a pessoa pode ver.</summary>
public record TituloPedido(string Tipo, int Id, string Nome, string Data, string Poster, string Fundo, string Estado, string? Item);

public record PaginaTitulos(IReadOnlyList<TituloPedido> Titulos, int Pagina, int Paginas);

public record InicioPedidos(IReadOnlyList<TituloPedido> Filmes, IReadOnlyList<TituloPedido> Series, IReadOnlyList<TituloPedido> Breve);

/// <summary>Estado: "tem", "pedido", "parte" (faltam episódios, dá para pedir) ou vazio.</summary>
public record TemporadaPedido(int Numero, int Episodios, int Tem, string Data, string Estado);

/// <summary>Meu: número do pedido desta pessoa que ainda espera resposta, se houver.</summary>
public record FichaPedido(
    string Tipo,
    int Id,
    string Nome,
    string Data,
    int Minutos,
    double Nota,
    string Sinopse,
    IReadOnlyList<string> Elenco,
    IReadOnlyList<string> Generos,
    string Poster,
    string Fundo,
    string Trailer,
    string Estado,
    string? Item,
    int? Meu,
    IReadOnlyList<TemporadaPedido> Temporadas);

/// <summary>Estado: "espera", "aprovado", "chegou" ou "recusado". Por: só para administradores.</summary>
public record PedidoFeito(int Numero, string Tipo, int Id, string Nome, string Data, string Fundo, string Poster, IReadOnlyList<int> Temporadas, string Estado, DateTime Em, string? Item, string? Por);

public record PaginaPedidos(IReadOnlyList<PedidoFeito> Pedidos, int Total);

/// <summary>Em que pé está um pedido, para os avisos. Quem: usuário do Jellyfin, vazio se a conta do Seerr não é ligada a um.</summary>
public record Andamento(int Numero, Guid Quem, string Tipo, int Id, IReadOnlyList<int> Temporadas, string Estado, string? Item, DateTime Em);

public record NovoPedido(string Tipo, int Id, IReadOnlyList<int>? Temporadas);

public record SituacaoPedidos(bool Ligado, string Texto);

/// <summary>O que deu errado, no código que vai para o navegador.</summary>
public class FalhaPedidos(int codigo, string texto, Exception? causa = null) : Exception(texto, causa)
{
    public int Codigo { get; } = codigo;
}

/// <summary>
/// Conversa com o Seerr em nome de quem está usando o site. A chave fica só no servidor: o navegador
/// fala com o plugin, já autenticado pelo Jellyfin, e nunca com o Seerr.
/// </summary>
public class Pedidos(IHttpClientFactory fabrica, ILibraryManager biblioteca, IUserManager usuarios, IApplicationPaths caminhos, Contas contas, ILogger<Pedidos> logger)
{
    public const int PorPagina = 20;
    private const string Pt = "language=pt-BR";
    private static readonly TimeSpan _espera = TimeSpan.FromSeconds(20);
    private readonly ConcurrentDictionary<string, (DateTime Ate, JsonElement Dados)> _guardados = new();
    private readonly object _trava = new();
    private readonly SemaphoreSlim _contas = new(1);
    private Dictionary<string, int> _ids = [];
    private DateTime _idsEm;
    private ILookup<(string Tipo, int Id), BaseItem>? _locais;
    private DateTime _locaisEm;
    private readonly string _arquivo = Path.Combine(caminhos.DataPath, "pobreflix", "pedidos-escondidos.json");
    private readonly object _travaEscondidos = new();
    private Dictionary<Guid, HashSet<int>>? _escondidos;

    /// <summary>Com endereço e chave, os pedidos são feitos dentro do site; sem a chave, o menu só abre o Seerr.</summary>
    public static bool Aberto => Plugin.Instance?.Configuration is { Ativo: true } c && Endereco(c) is not null && !string.IsNullOrWhiteSpace(c.PedidosChave);

    private static Uri? Endereco(PluginConfiguration c)
    {
        var url = string.IsNullOrWhiteSpace(c.PedidosLocal) ? c.PedidosUrl : c.PedidosLocal;
        return Uri.TryCreate((url ?? string.Empty).Trim().TrimEnd('/') + "/api/v1/", UriKind.Absolute, out var u)
            && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps) ? u : null;
    }

    public async Task<SituacaoPedidos> Conferir()
    {
        if (!Aberto)
        {
            return new SituacaoPedidos(false, "Falta o endereço ou a chave.");
        }

        try
        {
            var r = await Chamar(HttpMethod.Get, "request/count", null).ConfigureAwait(false);
            return new SituacaoPedidos(true, $"Ligado. {Num(r, "pending")} pedidos esperando resposta.");
        }
        catch (FalhaPedidos e)
        {
            return new SituacaoPedidos(false, e.Codigo == StatusCodes.Status403Forbidden ? "O Seerr respondeu, mas não aceitou a chave." : "O Seerr não respondeu nesse endereço.");
        }
    }

    public async Task<InicioPedidos> Inicio(Guid uid)
    {
        var r = await Task.WhenAll(
            Guardado("discover/trending?page=1&mediaType=movie&timeWindow=week&" + Pt, 15),
            Guardado("discover/trending?page=2&mediaType=movie&timeWindow=week&" + Pt, 15),
            Guardado("discover/trending?page=1&mediaType=tv&timeWindow=week&" + Pt, 15),
            Guardado("discover/trending?page=2&mediaType=tv&timeWindow=week&" + Pt, 15),
            Guardado("discover/movies/upcoming?page=1&" + Pt, 15)).ConfigureAwait(false);
        var hoje = DateTime.UtcNow.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var filmes = Cartazes(uid, r[0], r[1]);
        return new InicioPedidos(
            filmes,
            Cartazes(uid, r[2], r[3]),
            Cartazes(uid, r[4]).Where(t => string.CompareOrdinal(t.Data, hoje) > 0 && !filmes.Any(f => f.Id == t.Id)).ToList());
    }

    public async Task<PaginaTitulos> Buscar(Guid uid, string texto, int pagina)
    {
        var r = await Guardado($"search?query={Uri.EscapeDataString(texto)}&page={pagina}&{Pt}", 5).ConfigureAwait(false);
        return new PaginaTitulos(Cartazes(uid, r), pagina, Num(r, "totalPages"));
    }

    public async Task<FichaPedido> Ficha(Guid uid, string tipo, int id)
    {
        var conta = await Conta(uid, false).ConfigureAwait(false);
        var d = await Chamar(HttpMethod.Get, $"{tipo}/{id}?{Pt}", null).ConfigureAwait(false);
        var usuario = usuarios.GetUserById(uid);
        var copias = Copias(usuario, tipo, id);
        var mi = Obj(d, "mediaInfo");
        var pedidos = Lista(mi, "requests").Where(p => Num(p, "status") is 1 or 2 && !Sim(p, "is4k")).ToList();
        var temporadas = new List<TemporadaPedido>();
        if (tipo == "tv")
        {
            var tem = Episodios(usuario, copias);
            var pedidas = pedidos.SelectMany(p => Lista(p, "seasons")).Where(s => Num(s, "status") is 1 or 2).Select(s => Num(s, "seasonNumber")).ToHashSet();
            var prontas = Lista(mi, "seasons").Where(s => Num(s, "status") == 5).Select(s => Num(s, "seasonNumber")).ToHashSet();
            foreach (var t in Lista(d, "seasons").Where(t => Num(t, "seasonNumber") > 0 && Num(t, "episodeCount") > 0).OrderBy(t => Num(t, "seasonNumber")))
            {
                var n = Num(t, "seasonNumber");
                var total = Num(t, "episodeCount");
                var aqui = tem.GetValueOrDefault(n);
                temporadas.Add(new TemporadaPedido(n, total, aqui, Txt(t, "airDate"), aqui >= total || (aqui == 0 && prontas.Contains(n)) ? "tem" : pedidas.Contains(n) ? "pedido" : aqui > 0 ? "parte" : string.Empty));
            }
        }

        var estado = Estado(copias.Count > 0, mi);
        if (estado == "pedido" && Num(mi, "status") == 2 && pedidos.Count == 0)
        {
            /* um pedido cancelado pode deixar o título marcado no Seerr sem nenhum pedido valendo */
            estado = string.Empty;
        }

        var trailers = Lista(d, "relatedVideos").Where(v => Txt(v, "site") == "YouTube" && Txt(v, "type") is "Trailer" or "Teaser").ToList();
        var video = trailers.Find(v => Txt(v, "type") == "Trailer") is { ValueKind: JsonValueKind.Object } v1 ? v1 : trailers.FirstOrDefault();
        return new FichaPedido(
            tipo,
            id,
            Nome(d),
            Data(d),
            tipo == "movie" ? Num(d, "runtime") : 0,
            d.TryGetProperty("voteAverage", out var nota) && nota.ValueKind == JsonValueKind.Number ? nota.GetDouble() : 0,
            Txt(d, "overview"),
            Lista(Obj(d, "credits"), "cast").Take(5).Select(p => Txt(p, "name")).Where(Legivel).ToList(),
            Lista(d, "genres").Take(4).Select(g => Txt(g, "name")).ToList(),
            Txt(d, "posterPath"),
            Txt(d, "backdropPath"),
            Txt(video, "key"),
            estado,
            Codigo(copias),
            conta is int c && pedidos.Find(p => Num(p, "status") == 1 && Num(Obj(p, "requestedBy"), "id") == c) is { ValueKind: JsonValueKind.Object } meu ? Num(meu, "id") : null,
            temporadas);
    }

    public async Task Pedir(Guid uid, NovoPedido novo)
    {
        var conta = await Conta(uid, true).ConfigureAwait(false) ?? throw new FalhaPedidos(StatusCodes.Status502BadGateway, "conta sem ligação com o Seerr");
        object corpo = novo.Tipo == "tv"
            ? new { mediaType = "tv", mediaId = novo.Id, seasons = novo.Temporadas!.Distinct().Order().ToArray(), is4k = false }
            : new { mediaType = "movie", mediaId = novo.Id, is4k = false };
        var r = await Chamar(HttpMethod.Post, "request", corpo, conta).ConfigureAwait(false);
        _guardados.Clear();
        /* 202 com uma mensagem no lugar do pedido: não sobrou temporada para pedir */
        if (Num(r, "id") == 0)
        {
            throw new FalhaPedidos(StatusCodes.Status409Conflict, "nada a pedir");
        }
    }

    public async Task<PaginaPedidos> Meus(Guid uid, int pular)
    {
        if (await Conta(uid, false).ConfigureAwait(false) is not int conta)
        {
            return new PaginaPedidos([], 0);
        }

        /* os que a pessoa tirou do histórico só existem aqui: vem tudo e a página é cortada depois */
        var fora = Escondidos(uid);
        var r = await Chamar(HttpMethod.Get, $"request?take=1000&skip=0&filter=all&sort=added&requestedBy={conta}", null, conta).ConfigureAwait(false);
        var l = Lista(r, "results").Where(p => !fora.Contains(Num(p, "id"))).ToList();
        return await Montar(uid, l.Skip(pular).Take(PorPagina), l.Count, false).ConfigureAwait(false);
    }

    /// <summary>Tira do histórico da pessoa um pedido dela que já teve resposta. Nada muda no Seerr nem para os administradores.</summary>
    public async Task Esconder(Guid uid, int numero)
    {
        var conta = await Conta(uid, false).ConfigureAwait(false);
        var p = await Chamar(HttpMethod.Get, $"request/{numero}", null).ConfigureAwait(false);
        if (conta is null || Num(Obj(p, "requestedBy"), "id") != conta)
        {
            throw new FalhaPedidos(StatusCodes.Status404NotFound, "pedido de outra pessoa");
        }

        if (await Feito(uid, p, false).ConfigureAwait(false) is { Estado: "espera" })
        {
            throw new FalhaPedidos(StatusCodes.Status409Conflict, "o pedido ainda espera resposta");
        }

        MudarEscondidos(uid, l => l.Add(numero));
    }

    public Task Mostrar(Guid uid, int numero)
    {
        MudarEscondidos(uid, l => l.Remove(numero));
        return Task.CompletedTask;
    }

    private HashSet<int> Escondidos(Guid uid)
    {
        lock (_travaEscondidos)
        {
            return LerEscondidos().TryGetValue(uid, out var l) ? [.. l] : [];
        }
    }

    private void MudarEscondidos(Guid uid, Func<HashSet<int>, bool> mudar)
    {
        lock (_travaEscondidos)
        {
            var todos = LerEscondidos();
            HashSet<int> l = todos.TryGetValue(uid, out var tem) ? [.. tem] : [];
            if (!mudar(l))
            {
                return;
            }

            var novos = new Dictionary<Guid, HashSet<int>>(todos) { [uid] = l };
            if (l.Count == 0)
            {
                novos.Remove(uid);
            }

            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(_arquivo)!);
                File.WriteAllText(_arquivo + ".novo", JsonSerializer.Serialize(novos));
                File.Move(_arquivo + ".novo", _arquivo, true);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                logger.LogWarning(e, "Pobreflix: não foi possível gravar pedidos-escondidos.json");
                throw new FalhaPedidos(StatusCodes.Status500InternalServerError, "não gravou", e);
            }

            _escondidos = novos;
        }
    }

    private Dictionary<Guid, HashSet<int>> LerEscondidos()
    {
        if (_escondidos is null)
        {
            try
            {
                _escondidos = File.Exists(_arquivo) ? JsonSerializer.Deserialize<Dictionary<Guid, HashSet<int>>>(File.ReadAllText(_arquivo)) : null;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
            {
                logger.LogWarning(e, "Pobreflix: pedidos-escondidos.json ilegível");
            }

            _escondidos ??= [];
        }

        return _escondidos;
    }

    public async Task<PaginaPedidos> Esperando(Guid uid, int pular)
    {
        var r = await Chamar(HttpMethod.Get, $"request?take={PorPagina}&skip={pular}&filter=pending&sort=added", null).ConfigureAwait(false);
        return await Montar(uid, Lista(r, "results"), Num(Obj(r, "pageInfo"), "results"), true).ConfigureAwait(false);
    }

    /// <summary>O que já teve resposta, de todas as pessoas, a mais recente primeiro. O Seerr não filtra os recusados: vem tudo e a escolha é aqui.</summary>
    public async Task<PaginaPedidos> Respondidos(Guid uid, bool aprovados, int pular)
    {
        var r = await Chamar(HttpMethod.Get, "request?take=1000&skip=0&filter=all&sort=modified", null).ConfigureAwait(false);
        var l = Lista(r, "results").Where(p => aprovados ? Num(p, "status") is 2 or 4 or 5 : Num(p, "status") == 3).ToList();
        return await Montar(uid, l.Skip(pular).Take(PorPagina), l.Count, true).ConfigureAwait(false);
    }

    /// <summary>A pessoa desiste do próprio pedido, enquanto ninguém respondeu.</summary>
    public async Task Cancelar(Guid uid, int numero)
    {
        var conta = await Conta(uid, false).ConfigureAwait(false);
        var p = await Pendente(numero).ConfigureAwait(false);
        if (conta is null || Num(Obj(p, "requestedBy"), "id") != conta)
        {
            throw new FalhaPedidos(StatusCodes.Status404NotFound, "pedido de outra pessoa");
        }

        await Chamar(HttpMethod.Delete, $"request/{numero}", null, conta).ConfigureAwait(false);
        _guardados.Clear();
    }

    public async Task Responder(int numero, bool aprovar)
    {
        await Pendente(numero).ConfigureAwait(false);
        await Chamar(HttpMethod.Post, $"request/{numero}/{(aprovar ? "approve" : "decline")}", null).ConfigureAwait(false);
        _guardados.Clear();
    }

    /// <summary>O título já está no site: avisa o Seerr, que dá os pedidos dele como concluídos.</summary>
    public async Task Atender(Guid uid, int numero)
    {
        var p = await Pendente(numero).ConfigureAwait(false);
        var m = Obj(p, "media");
        if (await Feito(uid, p, true).ConfigureAwait(false) is not { Estado: "chegou" })
        {
            throw new FalhaPedidos(StatusCodes.Status409Conflict, "o título não está na biblioteca");
        }

        var temporadas = Lista(p, "seasons").Select(s => new { seasonNumber = Num(s, "seasonNumber") }).ToArray();
        await Chamar(HttpMethod.Post, $"media/{Num(m, "id")}/available", new { is4k = false, seasons = temporadas }).ConfigureAwait(false);
        _guardados.Clear();
    }

    private async Task<JsonElement> Pendente(int numero)
    {
        var p = await Chamar(HttpMethod.Get, $"request/{numero}", null).ConfigureAwait(false);
        return Num(p, "status") == 1 ? p : throw new FalhaPedidos(StatusCodes.Status409Conflict, "o pedido já foi respondido");
    }

    /* ---------- pedidos ---------- */

    private async Task<PaginaPedidos> Montar(Guid uid, IEnumerable<JsonElement> pedidos, int total, bool comNome)
    {
        using var vez = new SemaphoreSlim(6);
        var feitos = await Task.WhenAll(pedidos.Select(async p =>
        {
            await vez.WaitAsync().ConfigureAwait(false);
            try
            {
                return await Feito(uid, p, comNome).ConfigureAwait(false);
            }
            finally
            {
                vez.Release();
            }
        })).ConfigureAwait(false);
        return new PaginaPedidos(feitos, total);
    }

    private async Task<PedidoFeito> Feito(Guid uid, JsonElement p, bool comNome)
    {
        var m = Obj(p, "media");
        var tipo = Txt(p, "type") == "tv" ? "tv" : "movie";
        var id = Num(m, "tmdbId");
        JsonElement d = default;
        try
        {
            /* o pedido só traz o número do título; nome e imagem mudam pouco */
            d = await Guardado($"{tipo}/{id}?{Pt}", 24 * 60).ConfigureAwait(false);
        }
        catch (FalhaPedidos e)
        {
            logger.LogDebug(e, "Pobreflix: título {Tipo} {Id} sem ficha", tipo, id);
        }

        var (estado, copias, temporadas) = Situar(uid, p);
        var nome = Nome(d);
        return new PedidoFeito(
            Num(p, "id"),
            tipo,
            id,
            nome.Length > 0 ? nome : "Título sem nome",
            Data(d),
            Txt(d, "backdropPath"),
            Txt(d, "posterPath"),
            temporadas,
            estado,
            Criado(p),
            Codigo(copias),
            comNome ? NomeDeQuemPediu(Obj(p, "requestedBy")) : null);
    }

    private static DateTime Criado(JsonElement p) => p.TryGetProperty("createdAt", out var em) && em.TryGetDateTime(out var quando) ? quando.ToUniversalTime() : DateTime.UtcNow;

    private (string Estado, List<BaseItem> Copias, List<int> Temporadas) Situar(Guid uid, JsonElement p)
    {
        var m = Obj(p, "media");
        var tipo = Txt(p, "type") == "tv" ? "tv" : "movie";
        var usuario = uid == Guid.Empty ? null : usuarios.GetUserById(uid);
        var copias = Copias(usuario, tipo, Num(m, "tmdbId"));
        var temporadas = Lista(p, "seasons").Select(s => Num(s, "seasonNumber")).Order().ToList();
        var chegou = copias.Count > 0;
        if (chegou && tipo == "tv")
        {
            var tem = Episodios(usuario, copias);
            chegou = temporadas.TrueForAll(n => tem.GetValueOrDefault(n) > 0);
        }

        var estado = chegou || (Num(m, "status") == 5 && Num(p, "status") != 1) || Num(p, "status") == 5 ? "chegou"
            : Num(p, "status") switch { 1 => "espera", 3 => "recusado", _ => "aprovado" };
        return (estado, copias, temporadas);
    }

    /// <summary>Todos os pedidos, vistos por quem pediu. Os que já se sabe que chegaram não são procurados de novo na biblioteca.</summary>
    public async Task<IReadOnlyList<Andamento>> Andamentos(Func<int, bool> chegou)
    {
        var r = await Chamar(HttpMethod.Get, "request?take=1000&skip=0&filter=all&sort=added", null).ConfigureAwait(false);
        var l = new List<Andamento>();
        foreach (var p in Lista(r, "results").Where(p => !Sim(p, "is4k")))
        {
            var numero = Num(p, "id");
            var quem = Guid.TryParse(Txt(Obj(p, "requestedBy"), "jellyfinUserId"), out var g) ? g : Guid.Empty;
            var (estado, copias, temporadas) = chegou(numero) ? ("chegou", [], []) : Situar(quem, p);
            l.Add(new Andamento(numero, quem, Txt(p, "type") == "tv" ? "tv" : "movie", Num(Obj(p, "media"), "tmdbId"), temporadas, estado, Codigo(copias), Criado(p)));
        }

        return l;
    }

    public async Task<string?> NomeDoTitulo(string tipo, int id)
    {
        try
        {
            return Nome(await Guardado($"{tipo}/{id}?{Pt}", 24 * 60).ConfigureAwait(false));
        }
        catch (FalhaPedidos)
        {
            return null;
        }
    }

    /// <summary>O nome que a pessoa escolheu aqui; senão, o que o serviço de pedidos conhece.</summary>
    private string NomeDeQuemPediu(JsonElement quem) =>
        (Guid.TryParse(Txt(quem, "jellyfinUserId"), out var id) ? contas.NomeDe(id) : null) ?? Txt(quem, "displayName");

    /* ---------- o que já existe aqui ---------- */

    private List<TituloPedido> Cartazes(Guid uid, params JsonElement[] paginas)
    {
        var usuario = usuarios.GetUserById(uid);
        var vistos = new HashSet<(string, int)>();
        var lista = new List<TituloPedido>();
        foreach (var x in paginas.SelectMany(p => Lista(p, "results")))
        {
            var tipo = Txt(x, "mediaType");
            var nome = Nome(x);
            if (tipo is not ("movie" or "tv") || Sim(x, "adult") || nome.Length == 0 || !Legivel(nome) || Txt(x, "posterPath").Length == 0 || !vistos.Add((tipo, Num(x, "id"))))
            {
                continue;
            }

            var copias = Copias(usuario, tipo, Num(x, "id"));
            lista.Add(new TituloPedido(tipo, Num(x, "id"), nome, Data(x), Txt(x, "posterPath"), Txt(x, "backdropPath"), Estado(copias.Count > 0, Obj(x, "mediaInfo")), Codigo(copias)));
        }

        return lista;
    }

    private static string Estado(bool aqui, JsonElement mi) =>
        aqui ? "tem" : Num(mi, "status") switch { 4 or 5 => "tem", 2 or 3 => "pedido", _ => string.Empty };

    /* nomes que sobraram em outro alfabeto não ajudam quem procura em português */
    private static bool Legivel(string nome) => !nome.EnumerateRunes().Any(r => Rune.IsLetter(r) && r.Value > 0x24F && r.Value is < 0x1E00 or > 0x1EFF);

    private static string? Codigo(List<BaseItem> copias) => copias.Count > 0 ? copias[0].Id.ToString("N") : null;

    /// <summary>As cópias que esta pessoa pode ver, a principal primeiro.</summary>
    private List<BaseItem> Copias(User? usuario, string tipo, int id)
    {
        ILookup<(string, int), BaseItem> locais;
        lock (_trava)
        {
            if (_locais is null || DateTime.UtcNow - _locaisEm > TimeSpan.FromMinutes(3))
            {
                _locais = biblioteca.GetItemList(new InternalItemsQuery
                {
                    IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Series],
                    Recursive = true,
                    IsVirtualItem = false,
                    IncludeAlternateVersions = true,
                    GroupByPresentationUniqueKey = false
                })
                    .Select(i => (Item: i, Numero: int.TryParse(i.GetProviderId(MetadataProvider.Tmdb), NumberStyles.None, CultureInfo.InvariantCulture, out var n) ? n : 0))
                    .Where(i => i.Numero > 0)
                    .OrderBy(i => i.Item is Video { PrimaryVersionId: not null })
                    .ToLookup(i => (i.Item is Series ? "tv" : "movie", i.Numero), i => i.Item);
                _locaisEm = DateTime.UtcNow;
            }

            locais = _locais;
        }

        return usuario is null ? [] : locais[(tipo, id)].Where(i => i.IsVisibleStandalone(usuario)).ToList();
    }

    /// <summary>Quantos episódios de cada temporada estão na biblioteca.</summary>
    private Dictionary<int, int> Episodios(User? usuario, List<BaseItem> series)
    {
        if (usuario is null || series.Count == 0)
        {
            return [];
        }

        return biblioteca.GetItemList(new InternalItemsQuery(usuario)
        {
            IncludeItemTypes = [BaseItemKind.Episode],
            AncestorIds = series.Select(s => s.Id).ToArray(),
            Recursive = true,
            IsVirtualItem = false
        })
            .OfType<Episode>()
            .Where(e => e.ParentIndexNumber is > 0 && e.IndexNumber.HasValue)
            .GroupBy(e => e.ParentIndexNumber!.Value)
            /* um arquivo pode ter mais de um episódio */
            .ToDictionary(g => g.Key, g => g.SelectMany(e => Enumerable.Range(e.IndexNumber!.Value, Math.Clamp((e.IndexNumberEnd ?? e.IndexNumber.Value) - e.IndexNumber.Value + 1, 1, 50))).Distinct().Count());
    }

    /* ---------- Seerr ---------- */

    /// <summary>A conta do Seerr ligada a esta pessoa. Criar: se ela nunca entrou lá, o próprio Seerr cria a partir do Jellyfin.</summary>
    private async Task<int?> Conta(Guid uid, bool criar)
    {
        /* os perfis de uma conta pedem todos em nome dela */
        var chave = contas.Dono(uid).ToString("N");
        await _contas.WaitAsync().ConfigureAwait(false);
        try
        {
            if (_ids.TryGetValue(chave, out var id) && DateTime.UtcNow - _idsEm < TimeSpan.FromMinutes(10))
            {
                return id;
            }

            if (criar || DateTime.UtcNow - _idsEm > TimeSpan.FromMinutes(1))
            {
                await LerContas().ConfigureAwait(false);
            }

            if (criar && !_ids.ContainsKey(chave))
            {
                await Chamar(HttpMethod.Post, "user/import-from-jellyfin", new { jellyfinUserIds = new[] { chave } }).ConfigureAwait(false);
                await LerContas().ConfigureAwait(false);
            }

            return _ids.TryGetValue(chave, out id) ? id : null;
        }
        finally
        {
            _contas.Release();
        }
    }

    private async Task LerContas()
    {
        var r = await Chamar(HttpMethod.Get, "user?take=1000", null).ConfigureAwait(false);
        var ids = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        foreach (var u in Lista(r, "results"))
        {
            if (Guid.TryParse(Txt(u, "jellyfinUserId"), out var g))
            {
                ids[g.ToString("N")] = Num(u, "id");
            }
        }

        _ids = ids;
        _idsEm = DateTime.UtcNow;
    }

    private async Task<JsonElement> Guardado(string caminho, int minutos)
    {
        if (_guardados.TryGetValue(caminho, out var g) && g.Ate > DateTime.UtcNow)
        {
            return g.Dados;
        }

        var d = await Chamar(HttpMethod.Get, caminho, null).ConfigureAwait(false);
        if (_guardados.Count > 600)
        {
            _guardados.Clear();
        }

        _guardados[caminho] = (DateTime.UtcNow.AddMinutes(minutos), d);
        return d;
    }

    private async Task<JsonElement> Chamar(HttpMethod metodo, string caminho, object? corpo, int? conta = null)
    {
        var cfg = Plugin.Instance?.Configuration;
        if (!Aberto || cfg is null || Endereco(cfg) is not { } raiz)
        {
            throw new FalhaPedidos(StatusCodes.Status404NotFound, "pedidos desligados");
        }

        using var req = new HttpRequestMessage(metodo, new Uri(raiz, caminho));
        req.Headers.TryAddWithoutValidation("X-Api-Key", cfg.PedidosChave.Trim());
        if (conta is int c)
        {
            req.Headers.Add("X-API-User", c.ToString(CultureInfo.InvariantCulture));
        }

        if (corpo is not null)
        {
            req.Content = new StringContent(JsonSerializer.Serialize(corpo), Encoding.UTF8, "application/json");
        }

        try
        {
            using var fim = new CancellationTokenSource(_espera);
            using var r = await fabrica.CreateClient(NamedClient.Default).SendAsync(req, fim.Token).ConfigureAwait(false);
            var texto = await r.Content.ReadAsStringAsync(fim.Token).ConfigureAwait(false);
            if (!r.IsSuccessStatusCode)
            {
                logger.LogWarning("Pobreflix: o Seerr respondeu {Codigo} em {Metodo} {Caminho}", (int)r.StatusCode, metodo, caminho.Split('?')[0]);
                throw new FalhaPedidos(
                    r.StatusCode switch
                    {
                        HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden => StatusCodes.Status403Forbidden,
                        HttpStatusCode.NotFound => StatusCodes.Status404NotFound,
                        HttpStatusCode.Conflict => StatusCodes.Status409Conflict,
                        _ => StatusCodes.Status502BadGateway
                    },
                    "resposta do Seerr");
            }

            if (texto.Length == 0)
            {
                return default;
            }

            using var doc = JsonDocument.Parse(texto);
            return doc.RootElement.Clone();
        }
        catch (Exception e) when (e is HttpRequestException or OperationCanceledException or JsonException)
        {
            logger.LogWarning("Pobreflix: o Seerr não respondeu em {Caminho}: {Erro}", caminho.Split('?')[0], e.Message);
            throw new FalhaPedidos(StatusCodes.Status502BadGateway, "sem resposta do Seerr", e);
        }
    }

    /* ---------- leitura das respostas ---------- */

    private static string Nome(JsonElement x) => Txt(x, "title") is { Length: > 0 } t ? t : Txt(x, "name");

    private static string Data(JsonElement x) => Txt(x, "releaseDate") is { Length: > 0 } t ? t : Txt(x, "firstAirDate");

    private static JsonElement Obj(JsonElement x, string nome) =>
        x.ValueKind == JsonValueKind.Object && x.TryGetProperty(nome, out var v) && v.ValueKind == JsonValueKind.Object ? v : default;

    private static IEnumerable<JsonElement> Lista(JsonElement x, string nome) =>
        x.ValueKind == JsonValueKind.Object && x.TryGetProperty(nome, out var v) && v.ValueKind == JsonValueKind.Array ? v.EnumerateArray() : [];

    private static string Txt(JsonElement x, string nome) =>
        x.ValueKind == JsonValueKind.Object && x.TryGetProperty(nome, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : string.Empty;

    private static int Num(JsonElement x, string nome) =>
        x.ValueKind == JsonValueKind.Object && x.TryGetProperty(nome, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n) ? n : 0;

    private static bool Sim(JsonElement x, string nome) =>
        x.ValueKind == JsonValueKind.Object && x.TryGetProperty(nome, out var v) && v.ValueKind == JsonValueKind.True;
}

[ApiController]
[Route("Pobreflix/Pedidos")]
[Authorize]
public class PedidosController(Pedidos pedidos, Contas contas) : ControllerBase
{
    [HttpGet("Inicio")]
    public Task<ActionResult<InicioPedidos>> Inicio() => Tentar(pedidos.Inicio);

    [HttpGet("Buscar")]
    public Task<ActionResult<PaginaTitulos>> Buscar([FromQuery] string q, [FromQuery] int pagina = 1) =>
        string.IsNullOrWhiteSpace(q) || q.Length > 100 || pagina is < 1 or > 500
            ? Task.FromResult<ActionResult<PaginaTitulos>>(BadRequest())
            : Tentar(uid => pedidos.Buscar(uid, q.Trim(), pagina));

    [HttpGet("Titulo/{tipo:regex(^(movie|tv)$)}/{id:int:min(1)}")]
    public Task<ActionResult<FichaPedido>> Titulo(string tipo, int id) => Tentar(uid => pedidos.Ficha(uid, tipo, id));

    [HttpGet("Meus")]
    public Task<ActionResult<PaginaPedidos>> Meus([FromQuery] int pular = 0) => Tentar(uid => pedidos.Meus(uid, Math.Max(0, pular)));

    [HttpPost]
    public async Task<ActionResult> Pedir([FromBody] NovoPedido novo) =>
        novo is not { Tipo: "movie" or "tv", Id: > 0 } || (novo.Tipo == "tv" && (novo.Temporadas is not { Count: > 0 and <= 100 } t || t.Any(n => n < 1)))
            ? BadRequest()
            : await Fazer(uid => pedidos.Pedir(uid, novo)).ConfigureAwait(false);

    [HttpDelete("{numero:int}")]
    public Task<ActionResult> Cancelar(int numero) => Fazer(uid => pedidos.Cancelar(uid, numero));

    /// <summary>Tira do histórico de quem pediu; o DELETE desfaz.</summary>
    [HttpPost("{numero:int}/Esconder")]
    public Task<ActionResult> Esconder(int numero) => Fazer(uid => pedidos.Esconder(uid, numero));

    [HttpDelete("{numero:int}/Esconder")]
    public Task<ActionResult> Mostrar(int numero) => Fazer(uid => pedidos.Mostrar(uid, numero));

    /// <summary>Pedidos esperando resposta, de todas as pessoas. Só administradores, como tudo daqui para baixo.</summary>
    [HttpGet("Esperando")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public Task<ActionResult<PaginaPedidos>> Esperando([FromQuery] int pular = 0) => Tentar(uid => pedidos.Esperando(uid, Math.Max(0, pular)));

    [HttpGet("Aprovados")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public Task<ActionResult<PaginaPedidos>> Aprovados([FromQuery] int pular = 0) => Tentar(uid => pedidos.Respondidos(uid, true, Math.Max(0, pular)));

    [HttpGet("Recusados")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public Task<ActionResult<PaginaPedidos>> Recusados([FromQuery] int pular = 0) => Tentar(uid => pedidos.Respondidos(uid, false, Math.Max(0, pular)));

    [HttpPost("{numero:int}/Aprovar")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public Task<ActionResult> Aprovar(int numero) => Fazer(_ => pedidos.Responder(numero, true));

    [HttpPost("{numero:int}/Recusar")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public Task<ActionResult> Recusar(int numero) => Fazer(_ => pedidos.Responder(numero, false));

    [HttpPost("{numero:int}/Atendido")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public Task<ActionResult> Atendido(int numero) => Fazer(uid => pedidos.Atender(uid, numero));

    /// <summary>Confere o endereço e a chave salvos no painel.</summary>
    [HttpGet("Situacao")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<SituacaoPedidos>> Situacao() => await pedidos.Conferir().ConfigureAwait(false);

    private async Task<ActionResult<T>> Tentar<T>(Func<Guid, Task<T>> fazer)
    {
        if (!Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var uid) || uid == Guid.Empty)
        {
            return Unauthorized();
        }

        if (contas.Infantil(uid))
        {
            return Forbid();
        }

        try
        {
            return await fazer(uid).ConfigureAwait(false);
        }
        catch (FalhaPedidos e)
        {
            return StatusCode(e.Codigo);
        }
    }

    private async Task<ActionResult> Fazer(Func<Guid, Task> fazer)
    {
        var r = await Tentar(async uid =>
        {
            await fazer(uid).ConfigureAwait(false);
            return true;
        }).ConfigureAwait(false);
        return r.Result ?? NoContent();
    }
}
