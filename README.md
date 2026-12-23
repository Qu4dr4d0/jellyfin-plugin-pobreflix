# Pobreflix para Jellyfin

Plugin que dá ao Jellyfin um visual de streaming, em português.

## O que muda

- Destaque grande na tela inicial, prévia ao passar o mouse e painel de detalhes
- Top 10 de filmes e séries, somando todos os usuários (ninguém vê quem assistiu a quê)
- Chegou esta semana: o que entrou nos últimos 7 dias, e selos Novidade e Novos episódios nos cartões
- Aviso Indisponível no momento quando a pasta do título está fora do ar; com outra cópia no servidor, toca por ela
- Títulos repetidos num cartão só, com escolha da versão dos filmes (não altera arquivos; substitui o Merge Versions)
- Informações de mídia do título e de cada episódio (só administradores)
- Fileiras temáticas que mudam todo dia: Filmes de fuga, Apocalipse zumbi, Clima de Natal...
- Sagas para maratonar: as coleções numa fileira da tela inicial e, no painel de cada filme, os outros da mesma coleção
- Páginas de Filmes e Séries em fileiras, com menu de gêneros
- Meu Pobreflix: Continuar assistindo, Minha lista, Assistir novamente e o que você curtiu
- Remover de Continuar assistindo, com Desfazer
- Busca própria: resultados enquanto digita, por título, pessoa ou gênero, com sugestões
- Player próprio, no PC e no celular: episódios, áudio e legendas, velocidade, pular abertura (com o Intro Skipper) e próximo episódio
- Depois de 3 episódios seguidos sem ninguém mexer, o player pausa e pergunta se continua
- Tela de login própria e botão Pedidos (Seerr/Jellyseerr), opcional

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

## Dados

O Top 10 guarda, na pasta de dados do Jellyfin (`data/pobreflix/reproducoes.jsonl`), o código do usuário, o título, os segundos vistos e a data. Nada sai do servidor. Se o plugin Playback Reporting já existir, o histórico dele é aproveitado na primeira vez.

## Compilar

```
dotnet publish Jellyfin.Plugin.Pobreflix -c Release
```
