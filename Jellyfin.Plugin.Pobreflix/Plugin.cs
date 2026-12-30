using Jellyfin.Data.Events.Users;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Events;
using MediaBrowser.Controller.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Opções mostradas no painel.</summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Liga ou desliga todo o visual sem desinstalar.</summary>
    public bool Ativo { get; set; } = true;

    /// <summary>Nome mostrado no menu, no Top 10 e no aplicativo. Vazio usa o nome do servidor.</summary>
    public string Nome { get; set; } = string.Empty;

    /// <summary>Nome da página com Continuar assistindo, Minha lista e curtidos. Vazio usa "Meu" e o nome acima.</summary>
    public string NomePagina { get; set; } = string.Empty;

    /// <summary>Mostra a página pessoal (Continuar assistindo, Minha lista e curtidos) no menu.</summary>
    public bool PaginaPessoal { get; set; } = true;

    /// <summary>Mostra uma vez, em cada aparelho, o aviso para instalar o site como aplicativo.</summary>
    public bool SugerirApp { get; set; } = true;

    /// <summary>Fotos de perfil prontas: sorteia para quem está sem foto e quem é novo escolhe no primeiro acesso. Só elas valem.</summary>
    public bool SugerirFoto { get; set; }

    /// <summary>Endereço do Seerr/Jellyseerr. Vazio esconde o botão Pedidos.</summary>
    public string PedidosUrl { get; set; } = string.Empty;

    /// <summary>Chave de API do Seerr. Com ela os pedidos são feitos dentro do site. Nunca vai para a página.</summary>
    public string PedidosChave { get; set; } = string.Empty;

    /// <summary>Endereço do Seerr na rede de casa, para o servidor não depender da internet. Vazio usa o de cima.</summary>
    public string PedidosLocal { get; set; } = string.Empty;

    /// <summary>Mostra "Apoie" no menu, com o Pix abaixo. Só para quem já entrou.</summary>
    public bool Apoio { get; set; }

    /// <summary>Chave Pix ou um código Copia e Cola pronto.</summary>
    public string ApoioPix { get; set; } = string.Empty;

    public string ApoioNome { get; set; } = string.Empty;

    public string ApoioCidade { get; set; } = string.Empty;

    public bool TelaLogin { get; set; } = true;

    public bool PaginasBiblioteca { get; set; } = true;

    public bool Top10 { get; set; } = true;

    public bool FileirasTematicas { get; set; } = true;

    /// <summary>Controles do Pobreflix por cima do vídeo.</summary>
    public bool Player { get; set; } = true;

    /// <summary>No app Android, abre os vídeos na página em vez do player do app.</summary>
    public bool PlayerAndroid { get; set; } = true;

    /// <summary>E-mail para quem pediu um título, quando ele é aprovado, recusado ou chega.</summary>
    public bool AvisarQuemPediu { get; set; }

    /// <summary>E-mail para os administradores com os pedidos novos, no máximo um por dia.</summary>
    public bool AvisarPedidosNovos { get; set; }

    /// <summary>Tira a escolha de qualidade de quem não é administrador: o vídeo vai sempre como está no arquivo.</summary>
    public bool SoOriginal { get; set; }

    /// <summary>Busca no estilo Netflix, com o campo no menu do topo.</summary>
    public bool Busca { get; set; } = true;

    /// <summary>Fileira "Chegou esta semana" e selos nos cartões.</summary>
    public bool Novidades { get; set; } = true;

    /// <summary>Fileira "Sagas para maratonar" e, no painel de cada filme, os outros da coleção.</summary>
    public bool Sagas { get; set; } = true;

    /// <summary>Depois de 3 episódios seguidos sem ninguém mexer, o player pausa e pergunta.</summary>
    public bool AindaAssistindo { get; set; } = true;

    /// <summary>Reconhece legenda em português sem idioma no nome e cria as contas novas já em português.</summary>
    public bool PortuguesPrimeiro { get; set; } = true;

    /// <summary>Junta as cópias do mesmo filme ou episódio num título só.</summary>
    public bool UnirVersoes { get; set; } = true;

    /// <summary>Uma pasta por linha: cópias dentro delas nunca são a principal se houver outra.</summary>
    public string PastasPorUltimo { get; set; } = string.Empty;

    /// <summary>Mostra "Pedir acesso" na tela de login. Só vale com alguma biblioteca escolhida abaixo.</summary>
    public bool PedirAcesso { get; set; }

    /// <summary>Códigos das bibliotecas que quem for aprovado vê, separados por vírgula.</summary>
    public string AcessoBibliotecas { get; set; } = string.Empty;

    public bool AcessoBaixar { get; set; }

    public bool AcessoConverter { get; set; } = true;

    public bool AcessoGrupo { get; set; } = true;

    /// <summary>Vários perfis em cada conta, com "Quem está assistindo?".</summary>
    public bool Perfis { get; set; }

    /// <summary>Entrar com um código no e-mail. Só vale com a chave e o endereço de quem envia.</summary>
    public bool EntrarComEmail { get; set; }

    /// <summary>Tira usuário e senha da tela de entrar. O endereço com ?senha continua mostrando.</summary>
    public bool SoEmail { get; set; }

    /// <summary>Capas do catálogo atrás da tela de entrar com e-mail. Só títulos até 14 anos.</summary>
    public bool Mural { get; set; } = true;

    /// <summary>Chave do Resend. Nunca vai para a página.</summary>
    public string EmailChave { get; set; } = string.Empty;

    /// <summary>De quem chegam os e-mails, num domínio verificado no Resend.</summary>
    public string EmailRemetente { get; set; } = string.Empty;

    /// <summary>Endereço do site na internet: vai nos e-mails, no QR da TV e no Google.</summary>
    public string EnderecoPublico { get; set; } = string.Empty;

    public string GoogleId { get; set; } = string.Empty;

    /// <summary>Nunca vai para a página.</summary>
    public string GoogleSegredo { get; set; } = string.Empty;
}

public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
    }

    public static Plugin? Instance { get; private set; }

    public override string Name => "Pobreflix";

    public override Guid Id => Guid.Parse("7d0c5c0e-3b0b-4c55-9b0e-52f1a0c6e2d4");

    public override string Description => "Visual de streaming para o Jellyfin: destaque, fileiras temáticas, Top 10 e painel de detalhes.";

    public IEnumerable<PluginPageInfo> GetPages() =>
    [
        new PluginPageInfo { Name = Name, DisplayName = Name, EnableInMainMenu = true, MenuIcon = "palette", EmbeddedResourcePath = "Jellyfin.Plugin.Pobreflix.Configuration.configPage.html" },
        new PluginPageInfo { Name = "PobreflixAcesso", DisplayName = "Pedidos de acesso", EnableInMainMenu = true, MenuIcon = "person_add", EmbeddedResourcePath = "Jellyfin.Plugin.Pobreflix.Configuration.acessoPage.html" },
        new PluginPageInfo { Name = "PobreflixContas", DisplayName = "Contas e perfis", EnableInMainMenu = true, MenuIcon = "group", EmbeddedResourcePath = "Jellyfin.Plugin.Pobreflix.Configuration.contasPage.html" }
    ];
}

public class ServiceRegistrator : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddSingleton<IStartupFilter, PaginaInicialFilter>();
        serviceCollection.AddSingleton<Historico>();
        serviceCollection.AddSingleton<Ranking>();
        serviceCollection.AddSingleton<Disponibilidade>();
        serviceCollection.AddSingleton<Versoes>();
        serviceCollection.AddSingleton<Sagas>();
        serviceCollection.AddSingleton<Pedidos>();
        serviceCollection.AddSingleton<Marca>();
        serviceCollection.AddSingleton<Acesso>();
        serviceCollection.AddSingleton<Fotos>();
        serviceCollection.AddSingleton<Carteiro>();
        serviceCollection.AddSingleton<Google>();
        serviceCollection.AddSingleton<Contas>();
        serviceCollection.AddSingleton<Mural>();
        serviceCollection.AddHostedService(s => s.GetRequiredService<Contas>());
        serviceCollection.AddScoped<IEventConsumer<UserDeletedEventArgs>, ContaApagada>();
        serviceCollection.Configure<MvcOptions>(o => o.Filters.Add(new SoFotosProntas()));
        serviceCollection.AddScoped<IEventConsumer<UserCreatedEventArgs>, ContaNova>();
        serviceCollection.AddHostedService(s => s.GetRequiredService<Fotos>());
        serviceCollection.AddHostedService<AvisosDePedidos>();
        serviceCollection.AddHostedService<Observador>();
        serviceCollection.AddHostedService<UniaoAutomatica>();
        Idioma.Registrar(serviceCollection);
    }
}
