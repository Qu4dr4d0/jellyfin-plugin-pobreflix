using System.Buffers.Binary;
using System.IO.Compression;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>
/// Imagem RGBA de 8 bits. Lê e grava só o PNG que o navegador gera (8 bits, sem entrelaçamento):
/// assim o plugin não depende de biblioteca de imagem e nunca guarda outro tipo de arquivo.
/// </summary>
public sealed class Imagem(int largura, int altura, byte[] pontos)
{
    private const uint Ihdr = 0x49484452, Idat = 0x49444154, Iend = 0x49454E44;
    private static readonly byte[] _assinatura = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly uint[] _crc = TabelaCrc();

    public int Largura { get; } = largura;

    public int Altura { get; } = altura;

    public byte[] Pontos { get; } = pontos;

    public bool Opaca()
    {
        for (var i = 3; i < Pontos.Length; i += 4)
        {
            if (Pontos[i] != 255)
            {
                return false;
            }
        }

        return true;
    }

    /// <summary>Nulo quando não é um PNG válido, é de outro formato ou passa do tamanho.</summary>
    public static Imagem? Ler(byte[] png, int maxLargura, int maxAltura)
    {
        if (png.Length < 57 || !png.AsSpan(0, 8).SequenceEqual(_assinatura))
        {
            return null;
        }

        int l = 0, a = 0, canais = 0;
        using var compactado = new MemoryStream();
        for (var p = 8; p + 12 <= png.Length;)
        {
            var n = BinaryPrimitives.ReadUInt32BigEndian(png.AsSpan(p));
            if (n > png.Length - p - 12)
            {
                return null;
            }

            var tipo = BinaryPrimitives.ReadUInt32BigEndian(png.AsSpan(p + 4));
            var d = png.AsSpan(p + 8, (int)n);
            if (tipo == Ihdr)
            {
                if (n != 13 || canais != 0)
                {
                    return null;
                }

                var (lu, au) = (BinaryPrimitives.ReadUInt32BigEndian(d), BinaryPrimitives.ReadUInt32BigEndian(d[4..]));
                canais = d[9] == 6 ? 4 : d[9] == 2 ? 3 : 0;
                if (lu == 0 || au == 0 || lu > maxLargura || au > maxAltura || d[8] != 8 || canais == 0 || d[10] != 0 || d[11] != 0 || d[12] != 0)
                {
                    return null;
                }

                (l, a) = ((int)lu, (int)au);
            }
            else if (tipo == Idat)
            {
                compactado.Write(d);
            }
            else if (tipo == Iend)
            {
                break;
            }

            p += 12 + (int)n;
        }

        if (canais == 0)
        {
            return null;
        }

        var passo = l * canais;
        var bruto = new byte[(passo + 1) * a];
        try
        {
            compactado.Position = 0;
            using var z = new ZLibStream(compactado, CompressionMode.Decompress);
            z.ReadExactly(bruto);
        }
        catch (Exception e) when (e is InvalidDataException or EndOfStreamException)
        {
            return null;
        }

        var saida = new byte[l * a * 4];
        for (var y = 0; y < a; y++)
        {
            var ini = y * (passo + 1);
            var filtro = bruto[ini++];
            if (filtro > 4)
            {
                return null;
            }

            for (var x = 0; x < passo; x++)
            {
                var esq = x >= canais ? bruto[ini + x - canais] : 0;
                var cima = y > 0 ? bruto[ini + x - passo - 1] : 0;
                var diag = x >= canais && y > 0 ? bruto[ini + x - passo - 1 - canais] : 0;
                bruto[ini + x] = (byte)(bruto[ini + x] + filtro switch
                {
                    1 => esq,
                    2 => cima,
                    3 => (esq + cima) / 2,
                    4 => Paeth(esq, cima, diag),
                    _ => 0
                });
            }

            for (var x = 0; x < l; x++)
            {
                int o = ini + (x * canais), s = ((y * l) + x) * 4;
                saida[s] = bruto[o];
                saida[s + 1] = bruto[o + 1];
                saida[s + 2] = bruto[o + 2];
                saida[s + 3] = canais == 4 ? bruto[o + 3] : (byte)255;
            }
        }

        return new Imagem(l, a, saida);
    }

    public byte[] Gravar()
    {
        var canais = Opaca() ? 3 : 4;
        var passo = Largura * canais;
        using var compactado = new MemoryStream();
        using (var z = new ZLibStream(compactado, CompressionLevel.Optimal, true))
        {
            var (acima, atual, linha) = (new byte[passo], new byte[passo], new byte[passo + 1]);
            linha[0] = 2; /* cada linha guarda só a diferença para a de cima: fundo liso quase não ocupa */
            for (var y = 0; y < Altura; y++)
            {
                for (var x = 0; x < Largura; x++)
                {
                    Pontos.AsSpan(((y * Largura) + x) * 4, canais).CopyTo(atual.AsSpan(x * canais));
                }

                for (var x = 0; x < passo; x++)
                {
                    linha[x + 1] = (byte)(atual[x] - acima[x]);
                }

                z.Write(linha);
                (acima, atual) = (atual, acima);
            }
        }

        var cab = new byte[13];
        BinaryPrimitives.WriteInt32BigEndian(cab, Largura);
        BinaryPrimitives.WriteInt32BigEndian(cab.AsSpan(4), Altura);
        cab[8] = 8;
        cab[9] = (byte)(canais == 3 ? 2 : 6);

        using var png = new MemoryStream();
        png.Write(_assinatura);
        Bloco(png, Ihdr, cab);
        Bloco(png, Idat, compactado.ToArray());
        Bloco(png, Iend, []);
        return png.ToArray();
    }

    /// <summary>Diminui pela média da área (não aumenta).</summary>
    public Imagem Reduzir(int l, int a)
    {
        l = Math.Clamp(l, 1, Largura);
        a = Math.Clamp(a, 1, Altura);
        if (l == Largura && a == Altura)
        {
            return this;
        }

        /* cores multiplicadas pela transparência, para a borda não escurecer */
        double fx = (double)Largura / l, fy = (double)Altura / a;
        var meio = new float[l * Altura * 4];
        for (var y = 0; y < Altura; y++)
        {
            for (var x = 0; x < l; x++)
            {
                double ini = x * fx, fim = ini + fx;
                var s = ((y * l) + x) * 4;
                for (var i = (int)ini; i < Largura && i < fim; i++)
                {
                    var o = ((y * Largura) + i) * 4;
                    var peso = (float)(Math.Min(i + 1, fim) - Math.Max(i, ini)) * Pontos[o + 3];
                    meio[s] += Pontos[o] * peso;
                    meio[s + 1] += Pontos[o + 1] * peso;
                    meio[s + 2] += Pontos[o + 2] * peso;
                    meio[s + 3] += peso;
                }
            }
        }

        var saida = new byte[l * a * 4];
        var c = new float[4];
        for (var y = 0; y < a; y++)
        {
            double ini = y * fy, fim = ini + fy;
            for (var x = 0; x < l; x++)
            {
                Array.Clear(c);
                for (var i = (int)ini; i < Altura && i < fim; i++)
                {
                    var peso = (float)(Math.Min(i + 1, fim) - Math.Max(i, ini));
                    var o = ((i * l) + x) * 4;
                    for (var k = 0; k < 4; k++)
                    {
                        c[k] += meio[o + k] * peso;
                    }
                }

                var s = ((y * l) + x) * 4;
                for (var k = 0; k < 3 && c[3] > 0; k++)
                {
                    saida[s + k] = (byte)Math.Clamp((c[k] / c[3]) + .5f, 0, 255);
                }

                saida[s + 3] = (byte)Math.Clamp((c[3] / (fx * fy)) + .5, 0, 255);
            }
        }

        return new Imagem(l, a, saida);
    }

    /// <summary>Cantos redondos, com a curva dos ícones de celular.</summary>
    public Imagem Arredondar()
    {
        var saida = (byte[])Pontos.Clone();
        var r = Math.Min(Largura, Altura) * .22;
        for (var y = 0; y < Altura; y++)
        {
            for (var x = 0; x < Largura; x++)
            {
                double px = x + .5, py = y + .5;
                double dx = Math.Max(Math.Max(r - px, px - (Largura - r)), 0), dy = Math.Max(Math.Max(r - py, py - (Altura - r)), 0);
                if (dx > 0 && dy > 0)
                {
                    var i = (((y * Largura) + x) * 4) + 3;
                    saida[i] = (byte)(saida[i] * Math.Clamp(r - Math.Sqrt((dx * dx) + (dy * dy)) + .5, 0, 1));
                }
            }
        }

        return new Imagem(Largura, Altura, saida);
    }

    /// <summary>Fundo liso com a imagem no centro.</summary>
    public static Imagem NoCentro(int l, int a, byte fundo, Imagem frente)
    {
        var saida = new byte[l * a * 4];
        saida.AsSpan().Fill(fundo);
        for (var i = 3; i < saida.Length; i += 4)
        {
            saida[i] = 255;
        }

        int x0 = (l - frente.Largura) / 2, y0 = (a - frente.Altura) / 2;
        for (var y = Math.Max(0, -y0); y < frente.Altura && y + y0 < a; y++)
        {
            for (var x = Math.Max(0, -x0); x < frente.Largura && x + x0 < l; x++)
            {
                int o = ((y * frente.Largura) + x) * 4, s = (((y + y0) * l) + x + x0) * 4, t = frente.Pontos[o + 3];
                for (var k = 0; k < 3; k++)
                {
                    saida[s + k] = (byte)(((frente.Pontos[o + k] * t) + (fundo * (255 - t)) + 127) / 255);
                }
            }
        }

        return new Imagem(l, a, saida);
    }

    private static int Paeth(int esq, int cima, int diag)
    {
        var p = esq + cima - diag;
        int pe = Math.Abs(p - esq), pc = Math.Abs(p - cima), pd = Math.Abs(p - diag);
        return pe <= pc && pe <= pd ? esq : pc <= pd ? cima : diag;
    }

    private static void Bloco(Stream s, uint tipo, byte[] dados)
    {
        var b = new byte[dados.Length + 12];
        BinaryPrimitives.WriteInt32BigEndian(b, dados.Length);
        BinaryPrimitives.WriteUInt32BigEndian(b.AsSpan(4), tipo);
        dados.CopyTo(b, 8);
        var c = uint.MaxValue;
        foreach (var x in b.AsSpan(4, dados.Length + 4))
        {
            c = _crc[(c ^ x) & 255] ^ (c >> 8);
        }

        BinaryPrimitives.WriteUInt32BigEndian(b.AsSpan(dados.Length + 8), ~c);
        s.Write(b);
    }

    private static uint[] TabelaCrc()
    {
        var t = new uint[256];
        for (uint i = 0; i < 256; i++)
        {
            var c = i;
            for (var k = 0; k < 8; k++)
            {
                c = (c & 1) != 0 ? 0xEDB88320 ^ (c >> 1) : c >> 1;
            }

            t[i] = c;
        }

        return t;
    }
}
