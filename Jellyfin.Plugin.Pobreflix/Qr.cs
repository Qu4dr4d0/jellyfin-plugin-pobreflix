using System.Text;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>QR code (ISO 18004) em modo de bytes, correção M, versões 1 a 20: até 666 bytes.</summary>
public sealed class Qr
{
    private static readonly int[] _correcao = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26];
    private static readonly int[] _blocos = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];

    private readonly int _versao;
    private readonly bool[,] _cor;
    private readonly bool[,] _fixo;

    private Qr(int versao, byte[] dados)
    {
        _versao = versao;
        Lado = (versao * 4) + 17;
        _cor = new bool[Lado, Lado];
        _fixo = new bool[Lado, Lado];
        DesenharFixos();
        DesenharDados(Intercalar(dados));
        var melhor = 0;
        var menor = int.MaxValue;
        for (var m = 0; m < 8; m++)
        {
            Mascara(m);
            Formato(m);
            var p = Penalidade();
            if (p < menor)
            {
                (melhor, menor) = (m, p);
            }

            Mascara(m);
        }

        Mascara(melhor);
        Formato(melhor);
    }

    /// <summary>Quantidade de quadradinhos em cada lado, sem a margem.</summary>
    public int Lado { get; }

    public bool Escuro(int x, int y) => _cor[y, x];

    /// <summary>Nulo quando o texto não cabe.</summary>
    public static Qr? Fazer(string texto)
    {
        var t = Encoding.UTF8.GetBytes(texto);
        for (var v = 1; v <= 20; v++)
        {
            var cabe = Codigos(v) - (_correcao[v] * _blocos[v]);
            var contagem = v < 10 ? 8 : 16;
            if (4 + contagem + (t.Length * 8) > cabe * 8)
            {
                continue;
            }

            var bits = new List<bool>(cabe * 8);
            void Por(int valor, int n)
            {
                for (var i = n - 1; i >= 0; i--)
                {
                    bits.Add(((valor >> i) & 1) != 0);
                }
            }

            Por(4, 4);
            Por(t.Length, contagem);
            foreach (var b in t)
            {
                Por(b, 8);
            }

            Por(0, Math.Min(4, (cabe * 8) - bits.Count));
            Por(0, (8 - (bits.Count % 8)) % 8);
            for (var enche = 0xEC; bits.Count < cabe * 8; enche ^= 0xEC ^ 0x11)
            {
                Por(enche, 8);
            }

            var dados = new byte[cabe];
            for (var i = 0; i < bits.Count; i++)
            {
                dados[i >> 3] |= (byte)((bits[i] ? 1 : 0) << (7 - (i & 7)));
            }

            return new Qr(v, dados);
        }

        return null;
    }

    /// <summary>Desenho para um path de SVG, em faixas horizontais. O miolo pode ficar vazio, para um ícone.</summary>
    public string Traco(int vazio)
    {
        var s = new StringBuilder();
        var de = (Lado - vazio) / 2;
        for (var y = 0; y < Lado; y++)
        {
            for (var x = 0; x < Lado; x++)
            {
                var n = 0;
                while (x + n < Lado && _cor[y, x + n] && !(vazio > 0 && y >= de && y < de + vazio && x + n >= de && x + n < de + vazio))
                {
                    n++;
                }

                if (n > 0)
                {
                    s.Append('M').Append(x).Append(' ').Append(y).Append('h').Append(n).Append("v1h-").Append(n).Append('z');
                    x += n;
                }
            }
        }

        return s.ToString();
    }

    /* total de bytes (dados e correcao) que cabem na versao */
    private static int Codigos(int v)
    {
        var r = (((16 * v) + 128) * v) + 64;
        if (v >= 2)
        {
            var n = (v / 7) + 2;
            r -= (((25 * n) - 10) * n) - 55;
            if (v >= 7)
            {
                r -= 36;
            }
        }

        return r / 8;
    }

    private static byte Vezes(byte a, byte b)
    {
        var z = 0;
        for (var i = 7; i >= 0; i--)
        {
            z = (z << 1) ^ ((z >> 7) * 0x11D);
            z ^= ((b >> i) & 1) * a;
        }

        return (byte)z;
    }

    private static byte[] Divisor(int grau)
    {
        var r = new byte[grau];
        r[grau - 1] = 1;
        byte raiz = 1;
        for (var i = 0; i < grau; i++)
        {
            for (var j = 0; j < grau; j++)
            {
                r[j] = Vezes(r[j], raiz);
                if (j + 1 < grau)
                {
                    r[j] ^= r[j + 1];
                }
            }

            raiz = Vezes(raiz, 2);
        }

        return r;
    }

    private static byte[] Resto(ReadOnlySpan<byte> dados, byte[] divisor)
    {
        var r = new byte[divisor.Length];
        foreach (var b in dados)
        {
            var f = (byte)(b ^ r[0]);
            Array.Copy(r, 1, r, 0, r.Length - 1);
            r[^1] = 0;
            for (var i = 0; i < r.Length; i++)
            {
                r[i] ^= Vezes(divisor[i], f);
            }
        }

        return r;
    }

    private byte[] Intercalar(byte[] dados)
    {
        var blocos = _blocos[_versao];
        var ecc = _correcao[_versao];
        var total = Codigos(_versao);
        var curtos = blocos - (total % blocos);
        var tamanho = (total / blocos) - ecc;
        var divisor = Divisor(ecc);
        var partes = new List<(byte[] Dados, byte[] Ecc)>();
        for (int i = 0, k = 0; i < blocos; i++)
        {
            var n = tamanho + (i < curtos ? 0 : 1);
            var d = dados.AsSpan(k, n).ToArray();
            partes.Add((d, Resto(d, divisor)));
            k += n;
        }

        var r = new List<byte>(total);
        for (var i = 0; i <= tamanho; i++)
        {
            r.AddRange(partes.Where(p => i < p.Dados.Length).Select(p => p.Dados[i]));
        }

        for (var i = 0; i < ecc; i++)
        {
            r.AddRange(partes.Select(p => p.Ecc[i]));
        }

        return r.ToArray();
    }

    private void Fixar(int x, int y, bool escuro)
    {
        _cor[y, x] = escuro;
        _fixo[y, x] = true;
    }

    private void DesenharFixos()
    {
        for (var i = 0; i < Lado; i++)
        {
            Fixar(6, i, i % 2 == 0);
            Fixar(i, 6, i % 2 == 0);
        }

        foreach (var (cx, cy) in new[] { (3, 3), (Lado - 4, 3), (3, Lado - 4) })
        {
            for (var dy = -4; dy <= 4; dy++)
            {
                for (var dx = -4; dx <= 4; dx++)
                {
                    var (x, y, d) = (cx + dx, cy + dy, Math.Max(Math.Abs(dx), Math.Abs(dy)));
                    if (x >= 0 && x < Lado && y >= 0 && y < Lado)
                    {
                        Fixar(x, y, d != 2 && d != 4);
                    }
                }
            }
        }

        var pos = Alinhamentos();
        for (var i = 0; i < pos.Length; i++)
        {
            for (var j = 0; j < pos.Length; j++)
            {
                if ((i == 0 && j == 0) || (i == 0 && j == pos.Length - 1) || (i == pos.Length - 1 && j == 0))
                {
                    continue;
                }

                for (var dy = -2; dy <= 2; dy++)
                {
                    for (var dx = -2; dx <= 2; dx++)
                    {
                        Fixar(pos[i] + dx, pos[j] + dy, Math.Max(Math.Abs(dx), Math.Abs(dy)) != 1);
                    }
                }
            }
        }

        Formato(0);
        if (_versao >= 7)
        {
            var resto = _versao;
            for (var i = 0; i < 12; i++)
            {
                resto = (resto << 1) ^ ((resto >> 11) * 0x1F25);
            }

            var bits = (_versao << 12) | resto;
            for (var i = 0; i < 18; i++)
            {
                var b = ((bits >> i) & 1) != 0;
                Fixar(Lado - 11 + (i % 3), i / 3, b);
                Fixar(i / 3, Lado - 11 + (i % 3), b);
            }
        }
    }

    private int[] Alinhamentos()
    {
        if (_versao == 1)
        {
            return [];
        }

        var n = (_versao / 7) + 2;
        var passo = (((_versao * 8) + (n * 3) + 5) / ((n * 4) - 4)) * 2;
        var r = new int[n];
        r[0] = 6;
        for (int i = n - 1, p = Lado - 7; i >= 1; i--, p -= passo)
        {
            r[i] = p;
        }

        return r;
    }

    /* o nivel M vale 0 nos dois primeiros bits */
    private void Formato(int mascara)
    {
        var resto = mascara;
        for (var i = 0; i < 10; i++)
        {
            resto = (resto << 1) ^ ((resto >> 9) * 0x537);
        }

        var bits = ((mascara << 10) | resto) ^ 0x5412;
        bool B(int i) => ((bits >> i) & 1) != 0;
        for (var i = 0; i <= 5; i++)
        {
            Fixar(8, i, B(i));
        }

        Fixar(8, 7, B(6));
        Fixar(8, 8, B(7));
        Fixar(7, 8, B(8));
        for (var i = 9; i < 15; i++)
        {
            Fixar(14 - i, 8, B(i));
        }

        for (var i = 0; i < 8; i++)
        {
            Fixar(Lado - 1 - i, 8, B(i));
        }

        for (var i = 8; i < 15; i++)
        {
            Fixar(8, Lado - 15 + i, B(i));
        }

        Fixar(8, Lado - 8, true);
    }

    private void DesenharDados(byte[] dados)
    {
        var i = 0;
        for (var dir = Lado - 1; dir >= 1; dir -= 2)
        {
            if (dir == 6)
            {
                dir = 5;
            }

            for (var v = 0; v < Lado; v++)
            {
                for (var j = 0; j < 2; j++)
                {
                    var x = dir - j;
                    var y = ((dir + 1) & 2) == 0 ? Lado - 1 - v : v;
                    if (!_fixo[y, x] && i < dados.Length * 8)
                    {
                        _cor[y, x] = ((dados[i >> 3] >> (7 - (i & 7))) & 1) != 0;
                        i++;
                    }
                }
            }
        }
    }

    private void Mascara(int m)
    {
        for (var y = 0; y < Lado; y++)
        {
            for (var x = 0; x < Lado; x++)
            {
                var vira = m switch
                {
                    0 => (x + y) % 2 == 0,
                    1 => y % 2 == 0,
                    2 => x % 3 == 0,
                    3 => (x + y) % 3 == 0,
                    4 => ((x / 3) + (y / 2)) % 2 == 0,
                    5 => ((x * y) % 2) + ((x * y) % 3) == 0,
                    6 => (((x * y) % 2) + ((x * y) % 3)) % 2 == 0,
                    _ => (((x + y) % 2) + ((x * y) % 3)) % 2 == 0
                };
                _cor[y, x] ^= vira && !_fixo[y, x];
            }
        }
    }

    private int Penalidade()
    {
        var p = 0;
        var escuros = 0;
        for (var deitado = 0; deitado < 2; deitado++)
        {
            for (var a = 0; a < Lado; a++)
            {
                var seguidos = 0;
                var cor = false;
                var janela = 0;
                for (var b = 0; b < Lado; b++)
                {
                    var c = deitado == 0 ? _cor[a, b] : _cor[b, a];
                    seguidos = b > 0 && c == cor ? seguidos + 1 : 1;
                    cor = c;
                    p += seguidos == 5 ? 3 : seguidos > 5 ? 1 : 0;
                    /* desenho parecido com o dos cantos */
                    janela = ((janela << 1) | (c ? 1 : 0)) & 0x7FF;
                    p += b >= 10 && janela is 0b10111010000 or 0b00001011101 ? 40 : 0;
                    escuros += deitado == 0 && c ? 1 : 0;
                }
            }
        }

        for (var y = 0; y + 1 < Lado; y++)
        {
            for (var x = 0; x + 1 < Lado; x++)
            {
                p += _cor[y, x] == _cor[y, x + 1] && _cor[y, x] == _cor[y + 1, x] && _cor[y, x] == _cor[y + 1, x + 1] ? 3 : 0;
            }
        }

        var total = Lado * Lado;
        return p + (Math.Abs((escuros * 20) - (total * 10)) / total * 10);
    }
}
