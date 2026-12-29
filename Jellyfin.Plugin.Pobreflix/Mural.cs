using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Um título do mural. D: marca da imagem deitada. P: marca da capa em pé, se houver.</summary>
public record Quadro(string I, string D, string? P);

/// <summary>
/// As capas inclinadas atrás da tela de entrar com e-mail. A página é pública: só entram títulos com
/// classificação conhecida, até 14 anos, e sai apenas o código de cada um. A escolha muda uma vez por semana.
/// </summary>
public class Mural(ILibraryManager biblioteca)
{
    private const int Idade = 14, Quantos = 80, Minimo = 12;
    private readonly object _trava = new();
    private IReadOnlyList<Quadro> _quadros = [];
    private DateTime _ate;

    public IReadOnlyList<Quadro> Listar()
    {
        lock (_trava)
        {
            if (DateTime.UtcNow >= _ate)
            {
                _quadros = Montar();
                /* biblioteca ainda vazia, logo depois de instalar: olha de novo daqui a pouco */
                _ate = DateTime.UtcNow + (_quadros.Count < Minimo ? TimeSpan.FromMinutes(5) : TimeSpan.FromHours(12));
            }

            return _quadros;
        }
    }

    private List<Quadro> Montar()
    {
        var bons = biblioteca.GetItemList(new InternalItemsQuery
            {
                IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Series],
                Recursive = true,
                IsVirtualItem = false,
                ImageTypes = [ImageType.Thumb]
            })
            .Where(i => i.InheritedParentalRatingValue is >= 0 and <= Idade && i.HasImage(ImageType.Thumb, 0))
            .GroupBy(i => i.Name, StringComparer.OrdinalIgnoreCase)
            .Select(g => g.First())
            .OrderBy(i => i.Id)
            .ToArray();
        new Random((int)(DateTime.UtcNow.Ticks / TimeSpan.TicksPerDay / 7)).Shuffle(bons);
        var lista = bons.Take(Quantos).Select(i => new Quadro(i.Id.ToString("N"), Marca(i, ImageType.Thumb)!, Marca(i, ImageType.Primary))).ToList();
        return lista.Count < Minimo ? [] : lista;
    }

    private static string? Marca(BaseItem i, ImageType tipo) => i.GetImageInfo(tipo, 0) is { } f ? f.DateModified.Ticks.ToString("x", System.Globalization.CultureInfo.InvariantCulture) : null;
}
