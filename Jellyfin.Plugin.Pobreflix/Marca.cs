using System.Globalization;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Nome, logo e ícone de quem instalou. O plugin não traz marca própria: sem logo aparece o nome,
/// sem nome vale o do servidor, e sem ícone fica o do Jellyfin. As imagens ficam na pasta de dados
/// do Jellyfin, então continuam lá quando o plugin é atualizado.
/// </summary>
public partial class Marca
{
    public const int LadoIcone = 512, MaxLarguraLogo = 1200, MaxAlturaLogo = 400;

    /// <summary>#141414, o fundo do site.</summary>
    private const byte Fundo = 0x14;
    private const int MaxProntas = 24;

    private readonly string _pasta;
    private readonly IServerApplicationHost _servidor;
    private readonly ILogger<Marca> _logger;
    private readonly object _trava = new();
    private readonly SemaphoreSlim _vez = new(1);
    private readonly Dictionary<string, byte[]> _prontas = new(StringComparer.Ordinal);
    private Dictionary<string, (byte[] Png, Imagem Img)>? _originais;
    private string _versao = string.Empty;

    public Marca(IApplicationPaths caminhos, IServerApplicationHost servidor, ILogger<Marca> logger)
    {
        _pasta = Path.Combine(caminhos.DataPath, "pobreflix", "marca");
        _servidor = servidor;
        _logger = logger;
    }

    public string NomeServidor => _servidor.FriendlyName;

    /// <summary>No Docker, sem um nome escolhido, o servidor se chama pelo código do contêiner: não serve de marca.</summary>
    public string NomePadrao => string.IsNullOrWhiteSpace(NomeServidor) || CodigoDocker().IsMatch(NomeServidor) ? "Jellyfin" : NomeServidor;

    public string Nome
    {
        get
        {
            var n = Plugin.Instance?.Configuration.Nome?.Trim();
            return string.IsNullOrEmpty(n) ? NomePadrao : n;
        }
    }

    /// <summary>Sem um nome escolhido, o do servidor costuma ser o do computador: "Meu" na frente ficaria estranho.</summary>
    public string NomePagina
    {
        get
        {
            var cfg = Plugin.Instance?.Configuration;
            var (pagina, nome) = (cfg?.NomePagina?.Trim(), cfg?.Nome?.Trim());
            return !string.IsNullOrEmpty(pagina) ? pagina : string.IsNullOrEmpty(nome) || nome.Length > 18 ? "Meu espaço" : "Meu " + nome;
        }
    }

    /// <summary>Muda quando uma imagem é trocada ou removida: vai no endereço delas.</summary>
    public string Versao
    {
        get
        {
            lock (_trava)
            {
                Originais();
                return _versao;
            }
        }
    }

    public bool TemIcone => Tem("icone");

    /// <summary>Largura dividida pela altura; zero sem logo.</summary>
    public double ProporcaoLogo
    {
        get
        {
            lock (_trava)
            {
                return Originais().TryGetValue("logo", out var l) ? Math.Round((double)l.Img.Largura / l.Img.Altura, 4) : 0;
            }
        }
    }

    public static bool TipoValido(string tipo) => tipo is "logo" or "icone";

    public bool Tem(string tipo)
    {
        lock (_trava)
        {
            return Originais().ContainsKey(tipo);
        }
    }

    /// <summary>Falso quando o arquivo não é um PNG no formato esperado; aí nada muda.</summary>
    public bool Gravar(string tipo, byte[] png)
    {
        if (Abrir(tipo, png) is null)
        {
            return false;
        }

        lock (_trava)
        {
            Directory.CreateDirectory(_pasta);
            var destino = Caminho(tipo);
            File.WriteAllBytes(destino + ".novo", png);
            File.Move(destino + ".novo", destino, true);
            _originais = null;
        }

        return true;
    }

    public void Apagar(string tipo)
    {
        lock (_trava)
        {
            if (File.Exists(Caminho(tipo)))
            {
                File.Delete(Caminho(tipo));
            }

            _originais = null;
        }
    }

    /// <summary>
    /// logo; icone-512, icone-192 e icone-48; mascara-512 (Android corta em círculo);
    /// icone-180 (iPhone, sem transparência); abertura-LxA (tela de abertura do iPhone).
    /// </summary>
    public async Task<byte[]?> Obter(string peca)
    {
        if (Pronta(peca) is { } ja)
        {
            return ja;
        }

        /* uma por vez e sem prender o servidor: o endereço é público */
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (Pronta(peca) is { } agora)
            {
                return agora;
            }

            Dictionary<string, (byte[] Png, Imagem Img)> o;
            lock (_trava)
            {
                o = Originais();
            }

            var feita = Montar(peca, o);
            lock (_trava)
            {
                if (feita is not null && ReferenceEquals(o, _originais))
                {
                    if (peca.StartsWith("abertura-", StringComparison.Ordinal) && _prontas.Count >= MaxProntas)
                    {
                        _prontas.Clear();
                    }

                    _prontas[peca] = feita;
                }
            }

            return feita;
        }
        finally
        {
            _vez.Release();
        }
    }

    private byte[]? Pronta(string peca)
    {
        lock (_trava)
        {
            Originais();
            return _prontas.GetValueOrDefault(peca);
        }
    }

    [GeneratedRegex("^[0-9a-f]{12}$")]
    private static partial Regex CodigoDocker();

    private static byte[]? Montar(string peca, Dictionary<string, (byte[] Png, Imagem Img)> o)
    {
        var logo = o.TryGetValue("logo", out var lg) ? lg.Img : null;
        if (peca == "logo")
        {
            return logo is null ? null : lg.Png;
        }

        var icone = o.TryGetValue("icone", out var ic) ? ic.Img : null;
        if (peca.StartsWith("abertura-", StringComparison.Ordinal))
        {
            return Medidas(peca[9..]) is var (l, a) && (logo ?? icone) is not null ? Abertura(l, a, logo, icone) : null;
        }

        if (icone is null)
        {
            return null;
        }

        /* desenho solto (fundo transparente) ganha fundo escuro e margem; ícone com fundo próprio vai inteiro */
        var opaca = icone.Opaca();
        return peca switch
        {
            "icone-512" => ic.Png,
            "icone-192" => icone.Reduzir(192, 192).Gravar(),
            "icone-48" => icone.Reduzir(48, 48).Gravar(),
            "icone-180" => (opaca ? icone.Reduzir(180, 180) : Imagem.NoCentro(180, 180, Fundo, icone.Reduzir(136, 136))).Gravar(),
            "mascara-512" => opaca ? ic.Png : Imagem.NoCentro(512, 512, Fundo, icone.Reduzir(308, 308)).Gravar(),
            _ => null
        };
    }

    private static (int L, int A)? Medidas(string s)
    {
        var p = s.Split('x');
        return p.Length == 2
            && int.TryParse(p[0], NumberStyles.None, CultureInfo.InvariantCulture, out var l)
            && int.TryParse(p[1], NumberStyles.None, CultureInfo.InvariantCulture, out var a)
            && l is >= 320 and <= 3200 && a is >= 320 and <= 3200 ? (l, a) : null;
    }

    private static byte[] Abertura(int l, int a, Imagem? logo, Imagem? icone)
    {
        var lado = Math.Min(l, a);
        Imagem frente;
        if (logo is not null)
        {
            var e = Math.Min(Math.Min(lado * .56 / logo.Largura, lado * .3 / logo.Altura), 1);
            frente = logo.Reduzir((int)Math.Round(logo.Largura * e), (int)Math.Round(logo.Altura * e));
        }
        else
        {
            var n = (int)(lado * .3);
            frente = icone!.Reduzir(n, n);
            frente = icone.Opaca() ? frente.Arredondar() : frente;
        }

        return Imagem.NoCentro(l, a, Fundo, frente).Gravar();
    }

    private static Imagem? Abrir(string tipo, byte[] png) => tipo == "logo"
        ? Imagem.Ler(png, MaxLarguraLogo, MaxAlturaLogo)
        : Imagem.Ler(png, LadoIcone, LadoIcone) is { Largura: LadoIcone, Altura: LadoIcone } i ? i : null;

    private string Caminho(string tipo) => Path.Combine(_pasta, tipo + ".png");

    private Dictionary<string, (byte[] Png, Imagem Img)> Originais()
    {
        if (_originais is not null)
        {
            return _originais;
        }

        var d = new Dictionary<string, (byte[] Png, Imagem Img)>(StringComparer.Ordinal);
        using var h = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var tipo in new[] { "logo", "icone" })
        {
            try
            {
                if (!File.Exists(Caminho(tipo)))
                {
                    continue;
                }

                var png = File.ReadAllBytes(Caminho(tipo));
                if (Abrir(tipo, png) is { } img)
                {
                    d[tipo] = (png, img);
                    h.AppendData(System.Text.Encoding.ASCII.GetBytes(tipo));
                    h.AppendData(png);
                }
                else
                {
                    _logger.LogWarning("Pobreflix: {Tipo} guardado não abre, usando o padrão", tipo);
                }
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                _logger.LogWarning(e, "Pobreflix: não foi possível ler {Tipo}", tipo);
            }
        }

        _versao = Convert.ToHexString(h.GetHashAndReset())[..8].ToLowerInvariant();
        _prontas.Clear();
        return _originais = d;
    }
}

/// <summary>Imagem enviada pela página de opções, em base64.</summary>
public record EnvioMarca(string Png);

/// <summary>O que está valendo agora, para a página de opções.</summary>
public record EstadoMarca(string NomePadrao, bool Logo, bool Icone, string Versao);
