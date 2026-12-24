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
- Depois de 3 episódios seguidos sem ninguém mexer, o player pausa e pergunta se continua
- Fotos de perfil prontas, opcional: quem está sem foto recebe uma, e quem é novo escolhe a sua no primeiro acesso
- Página *Editar perfil*: foto, nome e troca de senha na mesma tela
- Tela de login própria e botão Pedidos (Seerr/Jellyseerr), opcional
- Pedir acesso na tela de login, opcional: a pessoa escolhe usuário (de 3 a 16 letras, números, _ e -) e senha, e a conta só é criada quando um administrador aprova
- *Apoie* no menu, opcional: QR code do Pix de quem cuida do servidor, com botão para copiar o código no celular
- O logo, o nome e o ícone que você escolher, também ao instalar o site como aplicativo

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

## Pedidos de acesso

Vem desligado. Em *Painel › Pedidos de acesso*, marque as bibliotecas e o que quem for aprovado pode fazer, e ligue *Mostrar "Pedir acesso" na tela de login*.

Ninguém entra antes da aprovação: até lá existe só o pedido, guardado em `data/pobreflix/acessos.json` com a senha embaralhada como o Jellyfin faz. Contas criadas assim nunca são de administrador. Há limite de pedidos por hora e de pedidos esperando.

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
