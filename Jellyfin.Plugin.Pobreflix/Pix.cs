using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Monta o Pix Copia e Cola (BR Code) sem valor, que não vence: quem apoia escolhe quanto.
/// Também aceita um código pronto, copiado do aplicativo do banco.
/// </summary>
public static partial class Pix
{
    [GeneratedRegex("^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$")]
    private static partial Regex Aleatoria();

    [GeneratedRegex(@"^[a-z0-9.!#$'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$")]
    private static partial Regex Email();

    /// <summary>Devolve o código, ou o motivo de não dar para montar.</summary>
    public static (string? Codigo, string? Erro) Montar(string? chave, string? nome, string? cidade)
    {
        chave = (chave ?? string.Empty).Trim();
        if (chave.Length == 0)
        {
            return (null, "Preencha a chave Pix.");
        }

        if (chave.StartsWith("0002", StringComparison.Ordinal))
        {
            return Pronto(chave);
        }

        var (certa, erro) = Chave(chave);
        if (certa is null)
        {
            return (null, erro);
        }

        var n = Limpo(nome, 25);
        var c = Limpo(cidade, 15);
        if (n.Length == 0 || c.Length == 0)
        {
            return (null, n.Length == 0 ? "Preencha o nome de quem recebe." : "Preencha a cidade.");
        }

        var s = Campo("00", "01")
            + Campo("26", Campo("00", "br.gov.bcb.pix") + Campo("01", certa))
            + Campo("52", "0000") + Campo("53", "986") + Campo("58", "BR")
            + Campo("59", n) + Campo("60", c) + Campo("62", Campo("05", "***")) + "6304";
        return (s + Crc(s), null);
    }

    private static (string? Codigo, string? Erro) Pronto(string s)
    {
        var certo = s.Length is > 40 and <= 600
            && s.Contains("br.gov.bcb.pix", StringComparison.OrdinalIgnoreCase)
            && s[^8..^4] == "6304"
            && string.Equals(s[^4..], Crc(s[..^4]), StringComparison.OrdinalIgnoreCase);
        return certo ? (s, null) : (null, "Esse código Pix está incompleto. Copie de novo no aplicativo do banco.");
    }

    /* na duvida, recusa: uma chave trocada mandaria o dinheiro para outra pessoa */
    private static (string? Chave, string? Erro) Chave(string s)
    {
        var m = s.ToLowerInvariant();
        if (Aleatoria().IsMatch(m))
        {
            return (m, null);
        }

        if (m.Contains('@', StringComparison.Ordinal))
        {
            return m.Length <= 77 && Email().IsMatch(m) ? (m, null) : (null, "Esse e-mail não parece certo.");
        }

        var d = string.Concat(s.Where(char.IsAsciiDigit));
        if (s.StartsWith('+'))
        {
            return d.StartsWith("55", StringComparison.Ordinal) && d.Length is 12 or 13 && s.All(c => char.IsAsciiDigit(c) || "+() -".Contains(c, StringComparison.Ordinal))
                ? ("+" + d, null)
                : (null, "Telefone: use +55, o DDD e o número.");
        }

        if (s.All(c => char.IsAsciiDigit(c) || c is '.' or '-' or '/'))
        {
            if ((d.Length == 11 && Confere(d, 9, 11)) || (d.Length == 14 && Confere(d, 12, 9)))
            {
                return (d, null);
            }

            return (null, d.Length is 10 or 11 ? "CPF inválido. Se for telefone, comece com +55." : "Essa chave não parece certa.");
        }

        return (null, "Essa chave não parece certa. Copie de novo no aplicativo do banco.");
    }

    /* digitos verificadores do CPF (pesos ate 11) e do CNPJ (pesos ate 9) */
    private static bool Confere(string d, int corpo, int maior)
    {
        if (d.Distinct().Count() == 1)
        {
            return false;
        }

        for (var n = corpo; n < corpo + 2; n++)
        {
            var soma = 0;
            for (int i = n - 1, peso = 2; i >= 0; i--, peso = peso == maior ? 2 : peso + 1)
            {
                soma += (d[i] - '0') * peso;
            }

            var r = soma % 11;
            if (d[n] - '0' != (r < 2 ? 0 : 11 - r))
            {
                return false;
            }
        }

        return true;
    }

    /* sem acentos e so com o que todos os bancos aceitam */
    private static string Limpo(string? s, int maximo)
    {
        var r = new StringBuilder();
        foreach (var c in (s ?? string.Empty).Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
            {
                r.Append(char.IsAsciiLetterOrDigit(c) || c is '.' or '-' ? c : ' ');
            }
        }

        var t = string.Join(' ', r.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries));
        return (t.Length > maximo ? t[..maximo] : t).Trim();
    }

    private static string Campo(string id, string valor) => id + valor.Length.ToString("00", CultureInfo.InvariantCulture) + valor;

    /// <summary>CRC-16/CCITT-FALSE, em quatro letras.</summary>
    private static string Crc(string s)
    {
        var r = 0xFFFF;
        foreach (var b in Encoding.UTF8.GetBytes(s))
        {
            r ^= b << 8;
            for (var i = 0; i < 8; i++)
            {
                r = ((r & 0x8000) != 0 ? (r << 1) ^ 0x1021 : r << 1) & 0xFFFF;
            }
        }

        return r.ToString("X4", CultureInfo.InvariantCulture);
    }
}
