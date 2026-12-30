# Pobreflix para Jellyfin

Plugin que dá ao Jellyfin um visual de streaming, em português.

## O que muda

- Destaque grande na tela inicial, prévia ao passar o mouse e painel de detalhes
- Top 10 de filmes e séries, somando todos os usuários (ninguém vê quem assistiu a quê)
- Chegou esta semana: o que entrou nos últimos 7 dias, e selos Novidade e Novos episódios nos cartões
- Aviso Indisponível no momento quando a pasta do título está fora do ar; com outra cópia no servidor, toca por ela
- Títulos repetidos num cartão só, com escolha da versão dos filmes (não altera arquivos; substitui o Merge Versions)
- Informações de mídia do título e de cada episódio (só administradores)
- Baixar filmes e episódios, para quem tem a permissão no Jellyfin
- Fileiras temáticas que mudam todo dia: Filmes de fuga, Apocalipse zumbi, Clima de Natal...
- Sagas para maratonar: as coleções numa fileira da tela inicial e, no painel de cada filme, os outros da mesma coleção
- Páginas de Filmes e Séries em fileiras, com menu de gêneros
- Página pessoal: Continuar assistindo, Minha lista, Assistir novamente e o que você curtiu
- Remover de Continuar assistindo, com Desfazer
- Busca própria: resultados enquanto digita, por título, pessoa ou gênero, com sugestões
- Player próprio, no PC e no celular: episódios, áudio e legendas, velocidade, pular abertura (com o Intro Skipper) e próximo episódio
- Português primeiro: reconhece a legenda em português mesmo quando o arquivo não diz o idioma, e as contas novas já começam em português
- Tocar sempre na qualidade original, opcional: a escolha de qualidade some para quem não é administrador, e o servidor não precisa converter a imagem
- Depois de 3 episódios seguidos sem ninguém mexer, o player pausa e pergunta se continua
- Fotos de perfil prontas, opcional: quem está sem foto recebe uma, e quem é novo escolhe a sua no primeiro acesso
- Página *Editar perfil*: foto, nome e troca de senha na mesma tela. O nome é também o usuário do Jellyfin: quem entra com senha passa a usar o novo
- Tela de login própria
- Pedidos de filmes e séries dentro do próprio site, com o Seerr/Jellyseerr por trás (opcional): explorar, pedir temporadas, acompanhar e aprovar. Precisa da chave de API do Seerr, que fica só no servidor
- Avisos dos pedidos por e-mail, opcional: quem pediu sabe quando foi aprovado, recusado ou chegou, e os administradores recebem no máximo um resumo por dia dos pedidos novos
- Pedir acesso na tela de login, opcional: a pessoa escolhe usuário (de 3 a 16 letras, números, _ e -) e senha, e a conta só é criada quando um administrador aprova
- Vários perfis em cada conta, opcional: "Quem está assistindo?", com foto, PIN e perfil infantil
- Entrar com e-mail, opcional: a pessoa recebe um código e não precisa de senha. Também dá para entrar com o Google e, na TV, pelo celular
- *Apoie* no menu, opcional: QR code do Pix de quem cuida do servidor, com botão para copiar o código no celular
- O logo, o nome e o ícone que você escolher, também ao instalar o site como aplicativo

No modo TV do Jellyfin, a tela é outra, feita para o controle remoto: o cartão escolhido fica parado e aberto, e as fileiras correm por baixo dele. Cada título tem a sua página, com episódios, títulos semelhantes, idioma e legendas, créditos e a coleção embaixo. Parado num título, começa uma prévia sem som do próprio vídeo; dá para desligar no menu do perfil. Parar num nome do menu já abre a página, a busca tem as categorias ao lado do teclado e o player troca áudio e legenda num toque.

Vale para o navegador e para os apps que abrem o site do servidor. Apps com tela própria (Android TV, Roku, Swiftfin) não mudam.

## Requisitos

- Jellyfin 12.4 ou mais novo
- Bibliotecas com metadados em **português (Brasil)**: os temas usam os gêneros em português e as etiquetas do TMDB

## Instalação

1. Em *Painel › Plugins › Repositórios*, adicione este endereço:
   `https://raw.githubusercontent.com/Qu4dr4d0/jellyfin-plugin-pobreflix/master/manifest.json`
2. Instale **Pobreflix** pelo catálogo e reinicie o Jellyfin.
3. Em *Plugins › Pobreflix*, ajuste as opções e recarregue a página.

O plugin não altera nenhum arquivo do Jellyfin. Desligar ou desinstalar devolve o visual original.

O Top 10 guarda, na pasta de dados do Jellyfin (`data/pobreflix/reproducoes.jsonl`), o código do usuário, o título, os segundos vistos e a data. Nada sai do servidor. Se o plugin Playback Reporting já existir, o histórico dele é aproveitado na primeira vez.

## Sua marca

O plugin não traz logo: ele entrega o visual, e a marca é sua. Em *Painel › Plugins › Pobreflix* dá para escolher:

- **Nome**: aparece no menu, no login, no Top 10, na aba do navegador e no aplicativo. Vazio usa o nome do servidor
- **Logo**: PNG, SVG, WebP ou JPG, de preferência com fundo transparente. Sem logo, aparece o nome
- **Ícone**: imagem quadrada para a aba do navegador e para o aplicativo. Sem ícone, fica o do Jellyfin
- **Página pessoal no menu**: ligada ou desligada, com o nome que você quiser (por exemplo, Meu Cinema)

As imagens ficam na pasta de dados do Jellyfin (`data/pobreflix/marca`) e continuam lá quando o plugin é atualizado.

## Português primeiro

O Jellyfin só trata como português a legenda marcada como `por`. A que vem como `Filme.pt-BR.srt`, ou só `Filme.srt`, fica de fora, e o filme abre sem ela. Com a opção ligada (já vem assim):

- As duas passam a contar como português. Na que não diz o idioma, o plugin lê o começo do texto para saber
- Áudio que não diz o idioma, mas tem nome como *Português-BR* ou *Dublado*, também conta como português
- Quando nada diz o idioma do áudio, o filme pode ser dublado. Nessa dúvida só abre sozinha a legenda `Filme.srt`, quando há um áudio só e nenhuma `Filme.pt-BR.srt` junto, o jeito comum de um filme legendado. As outras ficam no menu do player
- Conta nova já nasce assim: o que é dublado abre dublado e sem legenda; o que não é abre com a legenda em português

Nenhum arquivo é alterado, nem o que o Jellyfin guarda sobre ele: desligar a opção volta tudo ao que era. Vale para todos os apps, inclusive os de TV.

As contas que já existem ficam como estão. Para mudar uma delas, use nas configurações da pessoa: áudio e legenda em *Portuguese*, modo de legenda *Inteligente* e *Reproduzir a faixa de áudio padrão* desmarcado.

## Pedidos de acesso

Vem desligado. Em *Painel › Pedidos de acesso*, marque as bibliotecas e o que quem for aprovado pode fazer, e ligue *Mostrar "Pedir acesso" na tela de login*.

Ninguém entra antes da aprovação: até lá existe só o pedido, guardado em `data/pobreflix/acessos.json` com a senha embaralhada como o Jellyfin faz. Contas criadas assim nunca são de administrador. Há limite de pedidos por hora e de pedidos esperando.

## Contas e perfis

Vem desligado. Fica em *Painel › Contas e perfis*. As duas opções são independentes.

**Vários perfis em cada conta.** Até 5, cada um com histórico, lista e preferências próprios. Cada perfil é um usuário do Jellyfin criado pelo plugin, com as mesmas permissões e bibliotecas da conta, e nunca de administrador. O perfil infantil só mostra o que tem classificação livre ou até 10 anos: título sem classificação fica de fora. Se o perfil principal for de administrador, ele precisa de um PIN antes de haver outros. Apps com tela própria, que não abrem o site, entram sempre no perfil principal.

**Entrar com e-mail.** Os códigos saem pela [Resend](https://resend.com), com a sua chave e um domínio seu verificado lá. A tela de entrar tem um campo só: quem tem conta recebe um código de 6 números, que vale 15 minutos e uma vez só, e quem não tem segue para criar a conta, com um nome de 3 a 16 caracteres, que passa pela sua aprovação. Atrás dela aparecem capas do catálogo, só de títulos até 14 anos (dá para desligar no painel). Usuário e senha continuam funcionando, e quem já tem conta cadastra o e-mail no primeiro acesso. Pelo painel dá para pôr ou trocar o e-mail de alguém e gerar um link de entrada de uso único.

**Só e-mail.** Opcional: tira usuário e senha da tela de entrar, e o painel mostra quais contas ainda estão sem e-mail. As senhas continuam valendo nos aplicativos do Jellyfin. Se o envio de e-mails falhar, `/web/?senha` no fim do endereço do servidor abre a tela com usuário e senha.

**Entrar com o Google.** Precisa do e-mail ligado e de um ID de cliente OAuth seu. Só entra quem já tem conta com o mesmo e-mail.

**Na TV.** A tela de entrada mostra um código para o celular. Usa a Conexão rápida do Jellyfin, que precisa estar ligada.

Tudo fica em `data/pobreflix/contas.json`, no seu servidor. Os PINs são guardados embaralhados.

## Apoie

Vem desligado e sem nenhuma chave: cada servidor usa a sua. Em *Painel › Plugins › Pobreflix*, marque *Mostrar Apoie no menu* e preencha a chave Pix (de preferência aleatória), o nome e a cidade, ou cole um código Pix Copia e Cola sem valor.

O QR code é feito no próprio servidor e só aparece para quem já entrou. A chave é conferida antes de salvar, mas teste com o aplicativo do banco antes de divulgar.

## Fotos de perfil

Vem desligado. Em *Painel › Plugins › Pobreflix*, marque *Ativar sugestão de foto*:

- Quem já tem conta e está sem foto recebe uma sorteada. Quem já tem foto fica com a sua
- Quem for criado depois também recebe uma e, no primeiro acesso, escolhe entre as 24 antes de continuar
- Para mudar depois: *Trocar foto*, no menu do usuário, ou o lápis sobre a foto na página *Perfil*
- Só essas fotos podem ser usadas: enquanto a opção está ligada, ninguém envia nem apaga foto de perfil, por nenhum app

Apps de TV com tela própria não abrem o site: ali aparece a foto sorteada, e a escolha fica para o primeiro acesso no celular, no computador ou na TV LG. Quem não tem permissão para mudar o próprio perfil no Jellyfin só recebe a sorteada.

## Como aplicativo

O site pode ser instalado no celular e no computador, com o nome e o ícone escolhidos acima. Precisa de endereço **https**.

- **Android e computador** (Chrome, Edge, Samsung Internet): botão *Instalar* no aviso da tela inicial, ou *Instalar* no menu do navegador
- **iPhone e iPad** (Safari): *Compartilhar › Adicionar à Tela de Início*

O aviso aparece uma vez em cada aparelho e pode ser desligado nas opções.

## Compilar

```
dotnet publish Jellyfin.Plugin.Pobreflix -c Release
```
