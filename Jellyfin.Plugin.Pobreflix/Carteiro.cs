using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using MediaBrowser.Common.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Quantas vezes cada origem, e todas juntas, podem tentar dentro do período.</summary>
internal sealed class Limite(int porOrigem, int total, TimeSpan periodo)
{
    private readonly Queue<(DateTime Em, string Origem)> _vezes = new();

    public bool Pode(string origem)
    {
        lock (_vezes)
        {
            while (_vezes.TryPeek(out var v) && DateTime.UtcNow - v.Em > periodo)
            {
                _vezes.Dequeue();
            }

            if (_vezes.Count >= total || _vezes.Count(v => v.Origem == origem) >= porOrigem)
            {
                return false;
            }

            _vezes.Enqueue((DateTime.UtcNow, origem));
            return true;
        }
    }
}

/// <summary>De onde vem um pedido público.</summary>
internal static class Origem
{
    /// <summary>
    /// Atrás do Cloudflare ou de outro proxy na mesma rede, todos chegam com o endereço dele; aí vale o que
    /// ele informa. Se alguém inventar esse valor, o limite total ainda segura.
    /// </summary>
    public static string De(HttpContext ctx)
    {
        var ip = ctx.Connection.RemoteIpAddress;
        if (ip is null || !DaRede(ip.IsIPv4MappedToIPv6 ? ip.MapToIPv4() : ip))
        {
            return ip?.ToString() ?? string.Empty;
        }

        var dito = ctx.Request.Headers["CF-Connecting-IP"].ToString();
        dito = dito.Length > 0 ? dito : ctx.Request.Headers["X-Forwarded-For"].ToString().Split(',')[^1];
        return IPAddress.TryParse(dito.Trim(), out var real) ? real.ToString() : ip.ToString();
    }

    private static bool DaRede(IPAddress ip)
    {
        var b = ip.GetAddressBytes();
        return IPAddress.IsLoopback(ip) || ip.IsIPv6LinkLocal || ip.IsIPv6UniqueLocal
            || (b.Length == 4 && (b[0] == 10 || (b[0] == 172 && b[1] is >= 16 and <= 31) || (b[0] == 192 && b[1] == 168)));
    }
}

/// <summary>Envia os e-mails pelo Resend. A chave fica só no servidor.</summary>
public class Carteiro(IHttpClientFactory fabrica, Marca marca, ILogger<Carteiro> logger)
{
#if TESTE
    private static readonly string _api = Environment.GetEnvironmentVariable("PF_TESTE_EMAIL") ?? "http://127.0.0.1:9/emails";
#else
    private const string _api = "https://api.resend.com/emails";
#endif
    /* o plano grátis do Resend envia 100 por dia: sobra um pouco para os avisos do administrador */
    private readonly Limite _dia = new(90, 90, TimeSpan.FromHours(24));

    public static bool Pronto => Plugin.Instance?.Configuration is { } c && !string.IsNullOrWhiteSpace(c.EmailChave) && Endereco(c.EmailRemetente) is not null;

    /// <summary>O que deu errado no último envio; vazio se deu certo.</summary>
    public string UltimoErro { get; private set; } = string.Empty;

    /// <summary>O endereço em letras minúsculas, ou nulo se não parecer um e-mail.</summary>
    public static string? Endereco(string? s)
    {
        s = (s ?? string.Empty).Trim().ToLowerInvariant();
        var a = s.IndexOf('@');
        return s.Length is >= 6 and <= 120 && a > 0 && a == s.LastIndexOf('@') && s.IndexOf('.', a) > a + 1 && !s.EndsWith('.') && !s.Contains("..", StringComparison.Ordinal)
            && s.All(c => char.IsAsciiLetterOrDigit(c) || "@.!#$%&'*+/=?^_`{|}~-".Contains(c)) ? s : null;
    }

    /// <summary>Envia sem fazer ninguém esperar: a resposta da tela não pode mostrar, pelo tempo, se a conta existe.</summary>
    public void Mandar(string para, string assunto, string titulo, string texto, string? codigo = null, string? link = null) =>
        _ = Task.Run(() => Enviar(para, assunto, titulo, texto, codigo, link));

    public async Task<bool> Enviar(string para, string assunto, string titulo, string texto, string? codigo = null, string? link = null, string botao = "Abrir")
    {
        var cfg = Plugin.Instance?.Configuration;
        if (!Pronto || cfg is null)
        {
            UltimoErro = "Falta a chave ou o endereço de quem envia.";
            return false;
        }

        if (!_dia.Pode(string.Empty))
        {
            UltimoErro = "O limite de e-mails de hoje acabou.";
            logger.LogWarning("Pobreflix: limite diário de e-mails atingido");
            return false;
        }

        try
        {
            var nome = string.Concat(marca.Nome.Where(c => !char.IsControl(c) && !"<>\"\\,;:@()[]".Contains(c))).Trim();
            using var req = new HttpRequestMessage(HttpMethod.Post, _api);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", cfg.EmailChave.Trim());
            /* com o tamanho no cabeçalho, em vez de aos pedaços: nem todo servidor aceita */
            req.Content = new StringContent(JsonSerializer.Serialize(new
            {
                from = $"{nome} <{Endereco(cfg.EmailRemetente)}>",
                to = new[] { para },
                subject = assunto,
                html = Html(titulo, texto, codigo, link, botao),
                text = titulo + "\n\n" + texto + (codigo is null ? string.Empty : "\n\n" + codigo) + (link is null ? string.Empty : "\n\n" + link)
            }), Encoding.UTF8, "application/json");
            using var limite = new CancellationTokenSource(TimeSpan.FromSeconds(20));
            using var r = await fabrica.CreateClient(NamedClient.Default).SendAsync(req, limite.Token).ConfigureAwait(false);
            if (r.IsSuccessStatusCode)
            {
                UltimoErro = string.Empty;
                return true;
            }

            UltimoErro = r.StatusCode switch
            {
                HttpStatusCode.Unauthorized => "O Resend não aceitou a chave.",
                HttpStatusCode.Forbidden => "O Resend recusou: confira se o domínio de quem envia está verificado lá.",
                HttpStatusCode.UnprocessableEntity => "O Resend não aceitou o endereço.",
                HttpStatusCode.TooManyRequests => "O limite de e-mails do Resend acabou por enquanto.",
                _ => $"O Resend respondeu com o erro {(int)r.StatusCode}."
            };
            logger.LogWarning("Pobreflix: e-mail não enviado, resposta {Codigo}", (int)r.StatusCode);
        }
        catch (Exception e) when (e is HttpRequestException or OperationCanceledException or FormatException)
        {
            UltimoErro = "O Resend não respondeu. Confira a internet do servidor.";
            logger.LogWarning(e, "Pobreflix: e-mail não enviado");
        }

        return false;
    }

    /* tabelas e estilos na própria etiqueta: é o que os programas de e-mail entendem */
    private string Html(string titulo, string texto, string? codigo, string? link, string botao)
    {
        static string T(string s) => WebUtility.HtmlEncode(s);
        var s = new StringBuilder("<!doctype html><html lang=\"pt-BR\"><body style=\"margin:0;padding:0;background:#f3f3f3\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f3f3f3\"><tr><td align=\"center\" style=\"padding:32px 16px\">")
            .Append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:480px;background:#ffffff;border-radius:8px;font-family:Helvetica,Arial,sans-serif;color:#221f1f\"><tr><td style=\"padding:32px\">")
            .Append($"<div style=\"font-size:26px;font-weight:700;color:#e50914;letter-spacing:-.5px\">{T(marca.Nome)}</div>")
            .Append($"<h1 style=\"margin:28px 0 12px;font-size:24px;line-height:30px\">{T(titulo)}</h1><p style=\"margin:0;font-size:16px;line-height:24px\">{T(texto).Replace("\n", "<br>", StringComparison.Ordinal)}</p>");
        if (codigo is not null)
        {
            s.Append($"<div style=\"margin:24px 0 0;padding:18px 0;border-radius:6px;background:#f3f3f3;text-align:center;font-size:36px;font-weight:700;letter-spacing:8px\">{T(codigo)}</div>");
        }

        if (link is not null)
        {
            s.Append($"<p style=\"margin:24px 0 0\"><a href=\"{T(link)}\" style=\"display:inline-block;padding:14px 28px;border-radius:4px;background:#e50914;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none\">{T(botao)}</a></p>");
        }

        return s.Append("</td></tr></table></td></tr></table></body></html>").ToString();
    }
}
