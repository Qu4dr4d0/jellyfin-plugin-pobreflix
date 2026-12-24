using MediaBrowser.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Item "Apoie" do menu: o Pix de quem cuida do servidor. Vem desligado e sem nenhuma chave.</summary>
[ApiController]
[Route("Pobreflix/Apoio")]
public class ApoioController(Marca marca) : ControllerBase
{
    /// <summary>Quadradinhos vazios no meio do QR, para o ícone.</summary>
    private const int Miolo = 9;

    /// <summary>Verdadeiro quando a opção está ligada e a chave serve.</summary>
    public static bool Aberto => Plugin.Instance?.Configuration is { Ativo: true, Apoio: true } c && Pix.Montar(c.ApoioPix, c.ApoioNome, c.ApoioCidade).Codigo is not null;

    /// <summary>O código e o desenho do QR. Exige login: a chave nunca vai na página pública.</summary>
    [HttpGet]
    [Authorize]
    public ActionResult<PixPronto> Ver() =>
        Aberto && Plugin.Instance?.Configuration is { } c ? Fazer(new DadosPix(c.ApoioPix, c.ApoioNome, c.ApoioCidade)) : NotFound();

    /// <summary>Mostra nas opções como vai ficar, antes de salvar. Só administradores.</summary>
    [HttpPost("Conferir")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult<PixPronto> Conferir([FromBody] DadosPix dados) => Fazer(dados);

    private PixPronto Fazer(DadosPix d)
    {
        Response.Headers.CacheControl = "no-store";
        var (codigo, erro) = Pix.Montar(d.Pix, d.Nome, d.Cidade);
        if (codigo is null || Qr.Fazer(codigo) is not { } qr)
        {
            return new PixPronto(string.Empty, 0, string.Empty, 0, erro ?? "Esse código é comprido demais.");
        }

        var miolo = marca.TemIcone ? Miolo : 0;
        return new PixPronto(codigo, qr.Lado, qr.Traco(miolo), miolo, string.Empty);
    }
}

public record DadosPix(string? Pix, string? Nome, string? Cidade);

public record PixPronto(string Codigo, int Lado, string Traco, int Miolo, string Erro);
