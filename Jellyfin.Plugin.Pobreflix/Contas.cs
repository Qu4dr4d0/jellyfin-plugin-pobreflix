using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Jellyfin.Data;
using Jellyfin.Data.Enums;
using Jellyfin.Data.Events;
using Jellyfin.Data.Events.Users;
using Jellyfin.Data.Queries;
using Jellyfin.Database.Implementations.Entities;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Devices;
using MediaBrowser.Controller.Events;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;
using MediaBrowser.Model.Cryptography;
using MediaBrowser.Model.Users;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Pobreflix;

/// <summary>Um perfil é um usuário do Jellyfin: histórico, lista e idioma já são só dele.</summary>
public sealed record Perfil(Guid Usuario, string Nome, string? Pin, bool Infantil);

/// <summary>Um e-mail e os perfis de quem usa. O primeiro perfil é o do dono.</summary>
public sealed record Conta(Guid Dono, string? Email, bool SemSenha, IReadOnlyList<Perfil> Perfis);

/// <summary>
/// Contas com e-mail e vários perfis. Quem já tinha usuário não precisa de nada: a conta dele aparece aqui
/// quando cadastra o e-mail ou cria o segundo perfil. O login por usuário e senha do Jellyfin não muda.
/// </summary>
public sealed partial class Contas(
    IApplicationPaths caminhos,
    IUserManager usuarios,
    ISessionManager sessoes,
    IDeviceManager aparelhos,
    ICryptoProvider cripto,
    Fotos fotos,
    Carteiro carteiro,
    ILogger<Contas> logger) : IHostedService
{
    public const int MaxPerfis = 5;
    /// <summary>Livres e até 10 anos; sem classificação não aparece.</summary>
    private const int IdadeInfantil = 10;
    private const int MaxErros = 5;

    private readonly string _arquivo = Path.Combine(caminhos.DataPath, "pobreflix", "contas.json");
    private readonly SemaphoreSlim _vez = new(1);
    private readonly ConcurrentDictionary<string, Codigo> _codigos = new();
    private readonly ConcurrentDictionary<string, Bilhete> _bilhetes = new();
    private readonly Limite _porOrigem = new(15, 120, TimeSpan.FromHours(1));
    private readonly Limite _porEmail = new(5, 1000, TimeSpan.FromHours(1));
    private readonly Limite _tentativas = new(40, 600, TimeSpan.FromMinutes(15));
    private readonly Limite _pins = new(8, 1000, TimeSpan.FromMinutes(15));
    private IReadOnlyList<Conta>? _contas;

    /// <summary>Entrar com código no e-mail. Só com a chave e o endereço de quem envia.</summary>
    public static bool Aberto => Plugin.Instance?.Configuration is { Ativo: true, TelaLogin: true, EntrarComEmail: true } && Carteiro.Pronto;

    public static bool ComPerfis => Plugin.Instance?.Configuration is { Ativo: true, Perfis: true };

    [GeneratedRegex(@"^[\p{L}\p{N}](?:[\p{L}\p{N} '._\-]{0,18}[\p{L}\p{N}.])?\z")]
    private static partial Regex NomeValido();

    /* tudo que o Jellyfin aceita num usuário, de 3 a 16; só não começa com ponto nem com aspa */
    [GeneratedRegex(@"^[\p{L}\p{Nd}_\-](?:[\p{L}\p{Nd} '._@+\-]{1,14})[\p{L}\p{Nd}'._@+\-]\z")]
    private static partial Regex UsuarioValido();

    [GeneratedRegex(@"^[0-9]{4}\z")]
    private static partial Regex PinValido();

    /// <summary>O nome com os espaços arrumados, ou nulo se não servir.</summary>
    public static string? Nome(string? s) => Arrumar(s) is var n && NomeValido().IsMatch(n) ? n : null;

    /// <summary>O mesmo, para o nome de uma conta: ele é também o usuário do Jellyfin.</summary>
    public static string? NomeDeConta(string? s) => Arrumar(s) is var n && UsuarioValido().IsMatch(n) ? n : null;

    private static string Arrumar(string? s)
    {
        s = string.Join(' ', (s ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        try
        {
            /* o acento digitado à parte vira a letra acentuada: "João" é sempre o mesmo nome */
            return s.Normalize(NormalizationForm.FormC);
        }
        catch (ArgumentException)
        {
            return string.Empty;
        }
    }

    /// <summary>Alguém, fora esta pessoa, já usa este nome.</summary>
    public bool NomeOcupado(string nome, Guid menos) =>
        (usuarios.GetUserByName(nome) is { } u && u.Id != menos)
        || Todas().Any(c => c.Perfis.Skip(1).Any(p => p.Usuario != menos && string.Equals(p.Nome, nome, StringComparison.OrdinalIgnoreCase)));

    /* ---------- consulta ---------- */

    /// <summary>A conta desta pessoa. Quem nunca usou nada daqui é uma conta com um perfil só.</summary>
    public Conta? De(Guid uid)
    {
        if (Todas().FirstOrDefault(c => c.Perfis.Any(p => p.Usuario == uid)) is { } conta)
        {
            return ComNome(conta);
        }

        return usuarios.GetUserById(uid) is { } u ? new Conta(uid, null, false, [new Perfil(uid, u.Username, null, false)]) : null;
    }

    /// <summary>O nome do perfil principal é sempre o do usuário, mesmo que alguém o troque pelo painel do Jellyfin.</summary>
    private Conta ComNome(Conta c) => usuarios.GetUserById(c.Dono) is { } u && u.Username != c.Perfis[0].Nome
        ? c with { Perfis = [c.Perfis[0] with { Nome = u.Username }, .. c.Perfis.Skip(1)] } : c;

    /// <summary>O usuário principal da conta; os pedidos de filmes são contados por ele.</summary>
    public Guid Dono(Guid uid) => Todas().FirstOrDefault(c => c.Perfis.Any(p => p.Usuario == uid))?.Dono ?? uid;

    public bool Infantil(Guid uid) => Todas().Any(c => c.Perfis.Any(p => p.Usuario == uid && p.Infantil));

    public bool EmailUsado(string email) => PorEmail(email) is not null;

    /// <summary>Uma conta por usuário do Jellyfin, para o administrador.</summary>
    public IReadOnlyList<Conta> Listar()
    {
        var l = Todas();
        var ja = l.SelectMany(c => c.Perfis).Select(p => p.Usuario).ToHashSet();
        return [.. l.Select(ComNome), .. usuarios.GetUsers().Where(u => !ja.Contains(u.Id)).Select(u => De(u.Id)!)];
    }

    private Conta? PorEmail(string email) => Todas().FirstOrDefault(c => c.Email == email);

    /* ---------- códigos por e-mail ---------- */

    /// <summary>
    /// Manda o código de entrada. "nova": não há conta, e a tela segue para criar uma. As tentativas por origem são poucas, para ninguém testar uma lista de e-mails.
    /// "esperando": há um pedido de acesso sem resposta com este e-mail.
    /// </summary>
    public (string Resultado, string? Pedido) PedirEntrada(string email, string origem, Func<string, bool> esperando)
    {
        if (!_porOrigem.Pode(origem))
        {
            return ("espere", null);
        }

        if (PorEmail(email)?.Dono is not { } dono)
        {
            return (esperando(email) ? "esperando" : "nova", null);
        }

        if (!_porEmail.Pode(email))
        {
            return ("espere", null);
        }

        var (id, codigo) = Novo("entrar", email, dono, Guid.Empty);
        Avisar(email, codigo, "Seu código para entrar");
        return ("ok", id);
    }

    /// <summary>O usuário que pode entrar com este código; "codigo" ou "venceu" se não der.</summary>
    public (Guid Dono, string Erro) Conferir(string? pedido, string? codigo, string origem) =>
        Gastar("entrar", pedido, codigo, origem, out var c) is { Length: > 0 } erro ? (Guid.Empty, erro) : (c!.Dono, string.Empty);

    /// <summary>Cadastro ou troca do e-mail: o código vai para o endereço novo.</summary>
    public string? PedirEmail(Guid dono, string email, string origem)
    {
        if (!_porOrigem.Pode(origem) || !_porEmail.Pode(email))
        {
            return null;
        }

        var (id, codigo) = Novo("email", email, dono, Guid.Empty);
        Avisar(email, codigo, "Confirme seu e-mail");
        return id;
    }

    public async Task<string> ConfirmarEmail(Guid dono, string? pedido, string? codigo, string origem)
    {
        if (Gastar("email", pedido, codigo, origem, out var c) is { Length: > 0 } erro)
        {
            return erro;
        }

        return c!.Dono == dono ? await GuardarEmail(dono, c.Email).ConfigureAwait(false) : "codigo";
    }

    /// <summary>Email nulo: tira. "usado": outra conta já tem este e-mail.</summary>
    public async Task<string> GuardarEmail(Guid dono, string? email)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (email is not null && PorEmail(email) is { } outra && outra.Dono != dono)
            {
                return "usado";
            }

            if (De(dono) is not { } conta || conta.Dono != dono)
            {
                return "sumiu";
            }

            Trocar(conta with { Email = email });
            if (conta.Email is { } antigo && antigo != email && Carteiro.Pronto)
            {
                carteiro.Mandar(antigo, "O e-mail da sua conta mudou", "O e-mail da sua conta mudou", "Este endereço não entra mais na conta. Se não foi você quem mudou, avise quem cuida do servidor.");
            }

            return "ok";
        }
        finally
        {
            _vez.Release();
        }
    }

    public string? PedirPin(Conta conta, Guid alvo, string origem)
    {
        if (conta.Email is null || !_porOrigem.Pode(origem) || !_porEmail.Pode(conta.Email))
        {
            return null;
        }

        var (id, codigo) = Novo("pin", conta.Email, conta.Dono, alvo);
        Avisar(conta.Email, codigo, "Seu código para trocar o PIN");
        return id;
    }

    private void Avisar(string email, string codigo, string titulo) =>
        carteiro.Mandar(email, $"{codigo} é o seu código", titulo, "Digite este código na tela. Ele vale por 15 minutos. Se não foi você quem pediu, ignore esta mensagem e não passe o código para ninguém.", codigo);

    private (string Id, string Codigo) Novo(string tipo, string email, Guid dono, Guid alvo)
    {
        foreach (var velho in _codigos.Where(c => c.Value.Ate < DateTime.UtcNow).ToArray())
        {
            _codigos.TryRemove(velho.Key, out _);
        }

        var id = Sorteio();
        var codigo = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6", System.Globalization.CultureInfo.InvariantCulture);
        _codigos[id] = new Codigo(tipo, email, dono, alvo, codigo, DateTime.UtcNow.AddMinutes(15));
        return (id, codigo);
    }

    /// <summary>Vazio se o código está certo; ele só vale uma vez.</summary>
    private string Gastar(string tipo, string? pedido, string? codigo, string origem, out Codigo? certo)
    {
        certo = null;
        if (!_tentativas.Pode(origem))
        {
            return "espere";
        }

        if (string.IsNullOrEmpty(pedido) || !_codigos.TryGetValue(pedido, out var c) || c.Tipo != tipo || c.Ate < DateTime.UtcNow)
        {
            return "venceu";
        }

        /* conta a tentativa antes de olhar: várias ao mesmo tempo não passam do limite */
        if (c.Tentar() > MaxErros)
        {
            _codigos.TryRemove(pedido, out _);
            return "venceu";
        }

        var dito = string.Concat((codigo ?? string.Empty).Where(char.IsAsciiDigit));
        if (!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(dito.PadRight(6)), Encoding.ASCII.GetBytes(c.Numero)) || c.Dono == Guid.Empty)
        {
            return "codigo";
        }

        if (!_codigos.TryRemove(pedido, out _))
        {
            return "venceu";
        }

        certo = c;
        return string.Empty;
    }

    /* ---------- bilhetes: volta do Google e link de entrada do administrador ---------- */

    /// <summary>Vale uma vez. Com segredo, só entra o navegador que começou.</summary>
    public string NovoBilhete(Guid dono, string segredo, TimeSpan vale)
    {
        foreach (var velho in _bilhetes.Where(b => b.Value.Ate < DateTime.UtcNow).ToArray())
        {
            _bilhetes.TryRemove(velho.Key, out _);
        }

        var id = Sorteio();
        _bilhetes[id] = new Bilhete(dono, segredo, DateTime.UtcNow + vale);
        return id;
    }

    public Guid? UsarBilhete(string? id, string? segredo, string origem) =>
        _tentativas.Pode(origem) && !string.IsNullOrEmpty(id) && _bilhetes.TryGetValue(id, out var b) && b.Ate > DateTime.UtcNow
            && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(b.Segredo), Encoding.UTF8.GetBytes(segredo ?? string.Empty))
            && _bilhetes.TryRemove(id, out _) ? b.Dono : null;

    /// <summary>O dono da conta com este e-mail, já confirmado pelo Google.</summary>
    public Guid? DonoDoEmail(string email) => PorEmail(email)?.Dono;

    public static string Sorteio() => Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();

    /* ---------- perfis ---------- */

    /// <summary>"pin": falta ou está errado. "espere": errou demais.</summary>
    public async Task<string> PodeEntrar(Conta conta, Perfil p, string? pin, string? pedido, string? codigo, string origem)
    {
        if (usuarios.GetUserById(p.Usuario) is not { } u || u.HasPermission(PermissionKind.IsDisabled))
        {
            return "sumiu";
        }

        if (p.Pin is null)
        {
            return "ok";
        }

        if (!string.IsNullOrEmpty(pedido))
        {
            if (Gastar("pin", pedido, codigo, origem, out var c) is { Length: > 0 } erro)
            {
                return erro;
            }

            if (c!.Alvo != p.Usuario || c.Dono != conta.Dono)
            {
                return "codigo";
            }

            await Mudar(conta.Dono, l => l.Select(x => x.Usuario == p.Usuario ? x with { Pin = null } : x)).ConfigureAwait(false);
            return "ok";
        }

        return PinCerto(p, pin);
    }

    private string PinCerto(Perfil p, string? pin)
    {
        if (p.Pin is null)
        {
            return "ok";
        }

        if (string.IsNullOrEmpty(pin))
        {
            return "pin";
        }

        return !_pins.Pode(p.Usuario.ToString()) ? "espere" : pin.Length == 4 && cripto.Verify(PasswordHash.Parse(p.Pin), pin) ? "ok" : "pin";
    }

    public async Task<string> CriarPerfil(Guid quem, DadosPerfil d)
    {
        var nome = Nome(d.Nome);
        if (nome is null || (!string.IsNullOrEmpty(d.Pin) && !PinValido().IsMatch(d.Pin)))
        {
            return "invalido";
        }

        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (De(quem) is not { } conta || conta.Dono != quem || usuarios.GetUserById(quem) is not { } dono)
            {
                return "dono";
            }

            if (conta.Perfis.Count >= MaxPerfis)
            {
                return "cheio";
            }

            if (Repetido(conta, nome, Guid.Empty))
            {
                return "nome";
            }

            /* de qualquer perfil se chega aos outros: sem PIN, o infantil entraria no do administrador */
            if (dono.HasPermission(PermissionKind.IsAdministrator) && conta.Perfis[0].Pin is null)
            {
                return "admin";
            }

            var infantil = d.Infantil == true;
            var id = await CriarUsuario(nome, null, Politica(dono, infantil)).ConfigureAwait(false);
            try
            {
                /* começa com o áudio e as legendas que o dono usa */
                var de = usuarios.GetUserDto(dono, string.Empty).Configuration;
                var c = usuarios.GetUserDto(usuarios.GetUserById(id)!, string.Empty).Configuration;
                c.AudioLanguagePreference = de.AudioLanguagePreference;
                c.SubtitleLanguagePreference = de.SubtitleLanguagePreference;
                c.SubtitleMode = de.SubtitleMode;
                c.PlayDefaultAudioTrack = de.PlayDefaultAudioTrack;
                await usuarios.UpdateConfigurationAsync(id, c).ConfigureAwait(false);
                await PorFoto(id, d.Foto).ConfigureAwait(false);
                Trocar(conta with { Perfis = [.. conta.Perfis, new Perfil(id, nome, Embaralhar(d.Pin), infantil)] });
            }
            catch
            {
                await usuarios.DeleteUserAsync(id).ConfigureAwait(false);
                throw;
            }

            return "ok";
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>O dono muda todos; os outros, só o próprio, e nunca se é infantil. Pin: nulo mantém, vazio tira.</summary>
    public async Task<string> MudarPerfil(Guid quem, Guid alvo, DadosPerfil d)
    {
        var nome = d.Nome is null ? null : Nome(d.Nome);
        if ((d.Nome is not null && nome is null) || (!string.IsNullOrEmpty(d.Pin) && !PinValido().IsMatch(d.Pin)))
        {
            return "invalido";
        }

        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (De(quem) is not { } conta || conta.Perfis.FirstOrDefault(p => p.Usuario == alvo) is not { } perfil || usuarios.GetUserById(conta.Dono) is not { } dono)
            {
                return "sumiu";
            }

            var ehDono = conta.Dono == quem;
            if ((!ehDono && quem != alvo) || Infantil(quem) || (d.Infantil is not null && d.Infantil != perfil.Infantil && (!ehDono || alvo == conta.Dono)))
            {
                return "dono";
            }

            if (nome is not null && Repetido(conta, nome, alvo))
            {
                return "nome";
            }

            /* o nome do principal é o usuário dele no Jellyfin */
            var rebatiza = alvo == conta.Dono && nome is not null && nome != perfil.Nome;
            if (rebatiza && PodeRebatizar(dono, d.Nome, out nome) is { } nao)
            {
                return nao;
            }

            var novo = perfil with { Nome = nome ?? perfil.Nome, Infantil = d.Infantil ?? perfil.Infantil };
            if (d.Pin is not null && (perfil.Pin is not null || d.Pin.Length > 0))
            {
                if (quem == alvo && PinCerto(perfil, d.PinAtual) is var r && r != "ok")
                {
                    return r;
                }

                if (d.Pin.Length == 0 && alvo == conta.Dono && conta.Perfis.Count > 1 && dono.HasPermission(PermissionKind.IsAdministrator))
                {
                    return "admin";
                }

                novo = novo with { Pin = Embaralhar(d.Pin) };
            }

            if (rebatiza)
            {
                await usuarios.RenameUser(alvo, dono.Username, novo.Nome).ConfigureAwait(false);
            }

            Trocar(conta with { Perfis = [.. conta.Perfis.Select(p => p.Usuario == alvo ? novo : p)] });
            if (alvo != conta.Dono)
            {
                if (novo.Nome != perfil.Nome && usuarios.GetUserById(alvo) is { } u)
                {
                    var livre = Livre(novo.Nome, alvo);
                    if (livre != u.Username)
                    {
                        await usuarios.RenameUser(alvo, u.Username, livre).ConfigureAwait(false);
                    }
                }

                await Acertar(dono, novo).ConfigureAwait(false);
            }

            await PorFoto(alvo, d.Foto).ConfigureAwait(false);
            return "ok";
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>
    /// A pessoa troca o próprio nome, com ou sem vários perfis. É o usuário do Jellyfin que muda: o histórico,
    /// a lista, a senha e os aparelhos ficam presos ao código dele, não ao nome.
    /// </summary>
    public async Task<string> MudarNome(Guid eu, string? nome)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (De(eu) is not { } conta || usuarios.GetUserById(eu) is not { } u)
            {
                return "sumiu";
            }

            if (Infantil(eu))
            {
                return "dono";
            }

            if (PodeRebatizar(u, nome, out var novo) is { } nao)
            {
                return nao;
            }

            if (novo != u.Username)
            {
                await usuarios.RenameUser(eu, u.Username, novo!).ConfigureAwait(false);
            }

            Trocar(conta with { Perfis = [.. conta.Perfis.Select(p => p.Usuario == eu ? p with { Nome = novo! } : p)] });
            return "ok";
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>Nulo: pode. O administrador pode impedir alguém de mudar o próprio perfil, como no Jellyfin.</summary>
    private string? PodeRebatizar(User u, string? pedido, out string? nome)
    {
        nome = NomeDeConta(pedido);
        return !u.HasPermission(PermissionKind.IsAdministrator) && !u.EnableUserPreferenceAccess ? "dono"
            : nome is null ? "invalido" : NomeOcupado(nome, u.Id) ? "nome" : null;
    }

    /// <summary>O nome que a pessoa usa agora; nulo se ela não existe mais.</summary>
    public string? NomeDe(Guid uid) => De(uid)?.Perfis.FirstOrDefault(p => p.Usuario == uid)?.Nome;

    /// <summary>Apaga o perfil e o histórico dele. O do dono não sai.</summary>
    public async Task<string> ApagarPerfil(Guid quem, Guid alvo)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (De(quem) is not { } conta || conta.Dono != quem || alvo == quem)
            {
                return "dono";
            }

            if (conta.Perfis.All(p => p.Usuario != alvo))
            {
                return "sumiu";
            }

            Trocar(conta with { Perfis = [.. conta.Perfis.Where(p => p.Usuario != alvo)] });
            if (usuarios.GetUserById(alvo) is not null)
            {
                await sessoes.RevokeUserTokens(alvo, string.Empty).ConfigureAwait(false);
                await usuarios.DeleteUserAsync(alvo).ConfigureAwait(false);
            }

            return "ok";
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>O administrador tira o PIN de todos os perfis de quem esqueceu.</summary>
    public Task TirarPins(Guid dono) => Mudar(dono, l => l.Select(p => p with { Pin = null }));

    private async Task Mudar(Guid dono, Func<IEnumerable<Perfil>, IEnumerable<Perfil>> como)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (Todas().FirstOrDefault(c => c.Dono == dono) is { } conta)
            {
                Trocar(conta with { Perfis = [.. como(conta.Perfis)] });
            }
        }
        finally
        {
            _vez.Release();
        }
    }

    private static bool Repetido(Conta c, string nome, Guid menos) =>
        c.Perfis.Any(p => p.Usuario != menos && string.Equals(p.Nome, nome, StringComparison.OrdinalIgnoreCase));

    private string? Embaralhar(string? pin) => string.IsNullOrEmpty(pin) ? null : cripto.CreatePasswordHash(pin).ToString();

    private async Task PorFoto(Guid id, string? foto)
    {
        if (!string.IsNullOrEmpty(foto) && Fotos.TryGet(foto, out _))
        {
            /* primeiro conta como conhecido, com uma sorteada; depois recebe a escolhida */
            await fotos.Conferir().ConfigureAwait(false);
            await fotos.Escolher(id, foto).ConfigureAwait(false);
        }
    }

    /* ---------- usuários do Jellyfin por trás ---------- */

    /// <summary>Conta nova, aprovada pelo administrador, que só entra pelo e-mail.</summary>
    public async Task CriarConta(string nome, string email, Action<UserPolicy> permissoes)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            var id = await CriarUsuario(nome, null, null, permissoes).ConfigureAwait(false);
            Trocar(new Conta(id, email, true, [new Perfil(id, nome, null, false)]));
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>
    /// O Jellyfin cria contas liberadas e sem senha, e sem senha qualquer um entra. Por isso a conta nasce com
    /// um nome sorteado, recebe a senha e as permissões, e só no fim ganha o nome.
    /// Senha nula: uma sorteada que ninguém conhece.
    /// </summary>
    public async Task<Guid> CriarUsuario(string nome, string? senha, UserPolicy? politica, Action<UserPolicy>? permissoes = null, bool exato = false)
    {
        senha ??= cripto.CreatePasswordHash(Sorteio()).ToString();
        var provisorio = "pedido-" + Guid.NewGuid().ToString("N");
        var id = (await usuarios.CreateUserAsync(provisorio).ConfigureAwait(false)).Id;
        try
        {
            var u = usuarios.GetUserById(id)!;
            u.Password = senha;
            await usuarios.UpdateUserAsync(u).ConfigureAwait(false);
            var pol = politica ?? usuarios.GetUserDto(usuarios.GetUserById(id)!, string.Empty).Policy;
            permissoes?.Invoke(pol);
            Fechar(pol);
            await usuarios.UpdatePolicyAsync(id, pol).ConfigureAwait(false);
            if (usuarios.GetUserById(id)?.Password != senha)
            {
                throw new InvalidOperationException("A senha não ficou guardada");
            }

            await sessoes.RevokeUserTokens(id, string.Empty).ConfigureAwait(false);
            await usuarios.RenameUser(id, provisorio, exato ? nome : Livre(nome, id)).ConfigureAwait(false);
            return id;
        }
        catch
        {
            /* nunca deixa para trás uma conta pela metade */
            await usuarios.DeleteUserAsync(id).ConfigureAwait(false);
            throw;
        }
    }

    /// <summary>O que ninguém criado por aqui pode fazer.</summary>
    private static void Fechar(UserPolicy pol)
    {
        pol.IsAdministrator = false;
        pol.IsHidden = true;
        pol.EnableContentDeletion = false;
        pol.EnableContentDeletionFromFolders = [];
        pol.EnableRemoteControlOfOtherUsers = false;
        pol.EnableSharedDeviceControl = false;
        pol.EnableLiveTvManagement = false;
        pol.EnableCollectionManagement = false;
        pol.EnableSubtitleManagement = false;
        pol.EnableLyricManagement = false;
        pol.EnableMediaConversion = false;
    }

    /// <summary>As mesmas bibliotecas e permissões do dono; no infantil, só até a idade.</summary>
    private UserPolicy Politica(User dono, bool infantil)
    {
        var pol = usuarios.GetUserDto(dono, string.Empty).Policy;
        Fechar(pol);
        pol.EnableUserPreferenceAccess = true;
        pol.InvalidLoginAttemptCount = 0;
        if (infantil)
        {
            pol.MaxParentalRating = Math.Min(pol.MaxParentalRating ?? IdadeInfantil, IdadeInfantil);
            pol.MaxParentalSubRating = null;
            pol.BlockUnratedItems = Enum.GetValues<UnratedItem>();
            pol.EnableLiveTvAccess = false;
            pol.EnableAllChannels = false;
            pol.EnabledChannels = [];
        }

        return pol;
    }

    /// <summary>Dois lugares podem ter uma "Ana": no Jellyfin a segunda vira "Ana 2", na tela continua "Ana".</summary>
    private string Livre(string nome, Guid menos)
    {
        for (var n = 1; ; n++)
        {
            var tenta = n == 1 ? nome : $"{nome} {n}";
            if (usuarios.GetUserByName(tenta) is not { } u || u.Id == menos)
            {
                return tenta;
            }
        }
    }

    /// <summary>Mudou alguma coisa no dono (bibliotecas, bloqueio): os outros perfis acompanham.</summary>
    private async Task Acertar(User dono, Perfil p)
    {
        if (usuarios.GetUserById(p.Usuario) is not { } u)
        {
            return;
        }

        var nova = Politica(dono, p.Infantil);
        var agora = usuarios.GetUserDto(u, string.Empty).Policy;
        nova.InvalidLoginAttemptCount = agora.InvalidLoginAttemptCount;
        if (JsonSerializer.Serialize(nova) == JsonSerializer.Serialize(agora))
        {
            return;
        }

        await usuarios.UpdatePolicyAsync(p.Usuario, nova).ConfigureAwait(false);
        if (nova.IsDisabled)
        {
            await sessoes.RevokeUserTokens(p.Usuario, string.Empty).ConfigureAwait(false);
        }
    }

    public Task StartAsync(CancellationToken cancellationToken)
    {
        usuarios.OnUserUpdated += AoMudar;
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        usuarios.OnUserUpdated -= AoMudar;
        return Task.CompletedTask;
    }

    private void AoMudar(object? sender, GenericEventArgs<User> e)
    {
        try
        {
            if (Todas().Any(c => c.Dono == e.Argument.Id && c.Perfis.Count > 1))
            {
                _ = Acompanhar(e.Argument.Id);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Pobreflix: contas");
        }
    }

    private async Task Acompanhar(Guid id)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (usuarios.GetUserById(id) is { } dono && Todas().FirstOrDefault(c => c.Dono == id) is { } conta)
            {
                foreach (var p in conta.Perfis.Skip(1))
                {
                    await Acertar(dono, p).ConfigureAwait(false);
                }
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Pobreflix: perfis não acompanharam o dono");
        }
        finally
        {
            _vez.Release();
        }
    }

    /// <summary>Usuário apagado no painel: some da conta; se era o dono, os perfis dele vão junto.</summary>
    public async Task Apagado(Guid id)
    {
        await _vez.WaitAsync().ConfigureAwait(false);
        try
        {
            if (Todas().FirstOrDefault(c => c.Perfis.Any(p => p.Usuario == id)) is not { } conta)
            {
                return;
            }

            if (conta.Dono != id)
            {
                Trocar(conta with { Perfis = [.. conta.Perfis.Where(p => p.Usuario != id)] });
                return;
            }

            Gravar([.. Todas().Where(c => c.Dono != id)]);
            foreach (var p in conta.Perfis.Skip(1).Where(p => usuarios.GetUserById(p.Usuario) is not null))
            {
                await sessoes.RevokeUserTokens(p.Usuario, string.Empty).ConfigureAwait(false);
                await usuarios.DeleteUserAsync(p.Usuario).ConfigureAwait(false);
            }
        }
        finally
        {
            _vez.Release();
        }
    }

    /* ---------- aparelhos ---------- */

    public IReadOnlyList<AparelhoVisto> Aparelhos(Conta conta, string? atual) =>
        [.. conta.Perfis.SelectMany(p => aparelhos.GetDevices(new DeviceQuery { UserId = p.Usuario }).Items.Select(d => (Perfil: p.Nome, Aparelho: d)))
            .OrderByDescending(x => x.Aparelho.AccessToken == atual).ThenByDescending(x => x.Aparelho.DateLastActivity)
            .Select(x => new AparelhoVisto(x.Aparelho.Id, x.Aparelho.DeviceName, x.Aparelho.AppName, x.Perfil, x.Aparelho.DateLastActivity, x.Aparelho.AccessToken == atual))];

    /// <summary>Id nulo: sai de todos, menos do atual.</summary>
    public async Task SairDe(Conta conta, int? id, string? atual)
    {
        foreach (var d in conta.Perfis.SelectMany(p => aparelhos.GetDevices(new DeviceQuery { UserId = p.Usuario }).Items).ToList())
        {
            if (id is null ? d.AccessToken != atual : d.Id == id)
            {
                await sessoes.Logout(d).ConfigureAwait(false);
            }
        }
    }

    /* ---------- arquivo ---------- */

    private IReadOnlyList<Conta> Todas()
    {
        /* arquivo estragado dá erro em vez de virar lista vazia: assim nada é gravado por cima */
        return _contas ??= File.Exists(_arquivo) ? JsonSerializer.Deserialize<List<Conta>>(File.ReadAllBytes(_arquivo)) ?? [] : [];
    }

    private void Trocar(Conta c)
    {
        var l = Todas().Where(x => x.Dono != c.Dono).ToList();
        /* sem e-mail, com um perfil só e sem nada escolhido, não há o que guardar */
        if (c.Email is not null || c.SemSenha || c.Perfis.Count > 1 || c.Perfis[0].Pin is not null || c.Perfis[0].Nome != usuarios.GetUserById(c.Dono)?.Username)
        {
            l.Add(c);
        }

        Gravar(l);
    }

    private void Gravar(List<Conta> l)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(_arquivo)!);
        var novo = _arquivo + ".novo";
        File.Delete(novo);
        var op = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.Write };
        if (!OperatingSystem.IsWindows())
        {
            op.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        }

        using (var f = new FileStream(novo, op))
        {
            JsonSerializer.Serialize(f, l);
        }

        File.Move(novo, _arquivo, true);
        _contas = l;
    }

    private sealed class Codigo(string tipo, string email, Guid dono, Guid alvo, string numero, DateTime ate)
    {
        private int _tentativas;

        public string Tipo => tipo;

        public string Email => email;

        public Guid Dono => dono;

        public Guid Alvo => alvo;

        public string Numero => numero;

        public DateTime Ate => ate;

        public int Tentar() => Interlocked.Increment(ref _tentativas);
    }

    private sealed record Bilhete(Guid Dono, string Segredo, DateTime Ate);
}

/// <summary>Pin: nulo mantém, vazio tira.</summary>
public sealed record DadosPerfil(string? Nome, bool? Infantil, string? Foto, string? Pin, string? PinAtual);

public sealed record AparelhoVisto(int Id, string Nome, string App, string Perfil, DateTime Em, bool Este);

public class ContaApagada(Contas contas, ILogger<ContaApagada> logger) : IEventConsumer<UserDeletedEventArgs>
{
    public Task OnEvent(UserDeletedEventArgs eventArgs)
    {
        /* fora daqui: quem está apagando pode ser o próprio plugin, que ainda segura a vez */
        _ = Task.Run(async () =>
        {
            try
            {
                await contas.Apagado(eventArgs.Argument.Id).ConfigureAwait(false);
            }
            catch (Exception e)
            {
                logger.LogWarning(e, "Pobreflix: conta apagada");
            }
        });
        return Task.CompletedTask;
    }
}
