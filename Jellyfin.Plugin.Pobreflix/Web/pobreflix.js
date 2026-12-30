/* Pobreflix para Jellyfin 12.x (cliente web)
   Carregado pela pagina principal do Jellyfin. Para qualquer usuario logado:
   aplica o tema (pobreflix-tema.css), a barra do celular e o destaque
   grande no topo da tela inicial. */
(function () {
  'use strict';
  var ultimoUsuario = null;
  var me = document.currentScript;
  var BASE = me.src.replace(/pobreflix\.js.*$/, '');
  var VER = (me.src.match(/[?&]v=([^&]+)/) || [])[1] || '';
  /* opcoes do painel (Plugins > Pobreflix), enviadas junto com a pagina */
  var CFG = { nome: 'Jellyfin', servidor: '', proprio: false, meu: 'Meu espaço', pagina: true, marca: '', logo: 0, icone: false, app: false, foto: false, pedidos: '', login: true, bib: true, top10: true, temas: true, player: true, android: true, busca: true, tv: true, novidades: true, sagas: true, ainda: true, apoio: false, original: false };
  try { Object.assign(CFG, JSON.parse(me.getAttribute('data-cfg') || '{}')); } catch (e) { console.warn('[pobreflix] opcoes', e); }
  var tema = null, montando = false, escolha = null, escolhaEm = 0, heroEspera = 0;

  /* ---------- marca de quem instalou (Plugins > Pobreflix) ----------
     O plugin nao traz logo: sem um escolhido aparece o nome, e sem nome vale o do servidor. */
  function pecaMarca(p) { return BASE.replace(/web\/$/, 'Marca/') + p + '?v=' + CFG.marca; }
  function textoCss(s) { return '"' + String(s).replace(/[\\"]/g, '\\$&').replace(/[\r\n\f]+/g, ' ') + '"'; }
  /* comprido ou quadrado, o logo ocupa mais ou menos a mesma area na barra */
  function medirLogo(area, min, max, larg) {
    var a = Math.min(Math.max(Math.sqrt(area / CFG.logo), min), max, larg / CFG.logo);
    return [Math.round(a * CFG.logo), Math.round(a)];
  }
  (function () {
    document.documentElement.classList.toggle('pf-sem-meu', !CFG.pagina);
    /* nome comprido: letra menor, ate um limite */
    var letra = Math.max(17, Math.min(26, 430 / CFG.nome.length));
    var v = ['--pf-nome:' + textoCss(CFG.nome), '--pf-nome-t:' + letra.toFixed(1) + 'px', '--pf-meu:' + textoCss(CFG.meu)];
    if (CFG.logo) {
      v.push('--pf-logo:url("' + pecaMarca('logo') + '")');
      [['', 2775, 22, 40, 170], ['-cel', 1776, 18, 32, 136], ['-login', 7080, 28, 52, 270], ['-login-cel', 4530, 24, 44, 210]].forEach(function (m) {
        var t = medirLogo(m[1], m[2], m[3], m[4]);
        v.push('--pf-logo-l' + m[0] + ':' + t[0] + 'px', '--pf-logo-a' + m[0] + ':' + t[1] + 'px');
      });
      document.documentElement.classList.add('pf-com-logo');
    }
    var st = document.createElement('style');
    st.id = 'pf-marca'; st.textContent = ':root{' + v.join(';') + '}';
    document.head.appendChild(st);
  })();

  function usuario() {
    var A = window.ApiClient;
    try { return A && A.getCurrentUserId ? A.getCurrentUserId() : null; } catch (e) { return null; }
  }

  /* ---------- destaque ---------- */
  var CSS_HERO = [
    '#pf-hero{position:relative;margin-top:-80px;padding:92px var(--pf-pad) 0;isolation:isolate}',
    '#pf-hero .pf-amb{position:absolute;inset:0 0 -180px 0;z-index:-1;overflow:hidden;pointer-events:none}',
    '#pf-hero .pf-amb::before{content:"";position:absolute;inset:-120px;background:var(--pf-img) center/cover;filter:blur(90px) saturate(1.5) brightness(.55);transform:scale(1.1)}',
    '#pf-hero .pf-amb::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,rgba(20,20,20,0) 55%,#141414 100%)}',
    '#pf-hero .pf-card{position:relative;border-radius:24px;overflow:hidden;height:min(calc((100vw - 2 * var(--pf-pad)) * 1119 / 2440),calc(100vh - 152px));min-height:420px;background:#000 var(--pf-img) center 20%/cover no-repeat;box-shadow:0 20px 60px rgba(0,0,0,.45)}',
    '#pf-hero .pf-card::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.78) 0%,rgba(0,0,0,.45) 32%,rgba(0,0,0,0) 62%),linear-gradient(0deg,rgba(0,0,0,.65) 0%,rgba(0,0,0,0) 45%)}',
    /* se faltar altura (janela baixa, logo muito alto), so o logo encolhe */
    '#pf-hero .pf-in{position:absolute;left:48px;right:48px;bottom:48px;max-height:calc(100% - 60px);display:flex;flex-direction:column;align-items:flex-start}',
    '#pf-hero .pf-in>*{flex-shrink:0}',
    '#pf-hero .pf-logo{max-width:33%;max-height:260px;min-height:0;flex-shrink:1;object-fit:contain;object-position:left bottom;margin-bottom:22px;filter:drop-shadow(0 4px 14px rgba(0,0,0,.6))}',
    '#pf-hero .pf-tit{font-size:56px;font-weight:800;line-height:1.05;max-width:40%;margin:0 0 20px;text-shadow:0 3px 14px rgba(0,0,0,.7)}',
    '#pf-hero .pf-meta{display:flex;align-items:center;flex-wrap:wrap;font-size:16px;color:#fff;margin-bottom:14px}',
    '#pf-hero .pf-meta .s{display:flex;align-items:center;white-space:nowrap}',
    '#pf-hero .pf-meta .s+.s::before{content:"\\2022";margin:0 8px;color:rgba(255,255,255,.7)}',
    '#pf-hero .pf-cls{margin-left:10px;border:1px solid rgba(255,255,255,.7);border-radius:4px;padding:1px 6px;font-size:13px;font-weight:600}',
    '#pf-hero .pf-syn{font-size:24px;line-height:30px;max-width:878px;width:36%;min-width:420px;margin:0 0 26px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;text-shadow:0 2px 8px rgba(0,0,0,.6)}',
    '#pf-hero .pf-bts{display:flex;gap:11px}',
    /* os dois botoes com a mesma caixa: um e <button>, o outro <a>, e o navegador mede diferente sem border-box */
    '#pf-hero .pf-bt{box-sizing:border-box;display:inline-flex;align-items:center;gap:10px;height:48px;margin:0;padding:0 20px 0 16px;border:0;border-radius:9999px;font-family:inherit;font-size:18px;font-weight:500;line-height:18px;white-space:nowrap;cursor:pointer;text-decoration:none!important;transition:background .2s}',
    '#pf-hero .pf-bt svg{width:24px;height:24px;flex:none}',
    '#pf-hero .pf-play{background:#fff!important;color:#000!important}',
    '#pf-hero .pf-play:hover{background:rgba(255,255,255,.78)!important}',
    '#pf-hero .pf-more{background:rgba(128,128,128,.4)!important;color:#fff!important;backdrop-filter:blur(6px)}',
    '#pf-hero .pf-more:hover{background:rgba(128,128,128,.28)!important}',
    '#pf-hero .pf-tags{position:absolute;right:48px;bottom:48px;display:flex;gap:8px}',
    '#pf-hero .pf-tag{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:8px;background:rgba(0,0,0,.55);backdrop-filter:blur(8px);font-size:15px;font-weight:500;color:#fff}',
    '#pf-hero .pf-tag b{color:#e3262f;font-weight:800}',
    /* celular: cartao em pe (2:3), tudo empilhado, botoes da largura toda */
    '@media (max-width:899.95px){',
    '#pf-hero{margin-top:-72px;padding:82px var(--pf-pad) 0}',
    '#pf-hero .pf-card{height:auto;aspect-ratio:2/3;min-height:0;border-radius:16px;background-position:center top}',
    '#pf-hero .pf-card::before{background:linear-gradient(0deg,rgba(0,0,0,.92) 0%,rgba(0,0,0,.7) 30%,rgba(0,0,0,0) 62%)}',
    '#pf-hero .pf-in{left:16px;right:16px;bottom:16px;max-height:calc(100% - 28px)}',
    '#pf-hero .pf-logo{max-width:100%;max-height:150px;margin-bottom:16px}',
    '#pf-hero .pf-tit{font-size:36px;max-width:100%}',
    /* o que nao couber passa para a linha de baixo; cada item comeca com 19px de ponto, e o ponto que cair no
       inicio de uma linha some no recorte da esquerda (13px: esconde o ponto e deixa 6px para a sombra da letra) */
    '#pf-hero .pf-meta{font-size:14px;font-weight:600;row-gap:3px;margin:0 0 12px -19px;clip-path:inset(-12px -12px -12px 13px);text-shadow:0 1px 6px rgba(0,0,0,.75)}',
    '#pf-hero .pf-meta .s::before,#pf-hero .pf-meta .s+.s::before{content:"\\2022";width:19px;margin:0;text-align:center;color:rgba(255,255,255,.7)}',
    '#pf-hero .pf-cls{margin-left:7px;font-size:11px;padding:0 4px}',
    '#pf-hero .pf-syn{font-size:15px;line-height:26px;width:100%;min-width:0;max-width:none;margin:0 0 16px}',
    '#pf-hero .pf-bts{flex-direction:column;align-self:stretch;gap:8px}',
    '#pf-hero .pf-bt{width:100%;height:40px;justify-content:center;padding:0 16px;font-size:15px;font-weight:600}',
    '#pf-hero .pf-play svg{width:22px;height:22px}',
    '#pf-hero .pf-more svg{display:none}',
    '#pf-hero .pf-tags{display:none}',
    '}',
    /* tablet em pe e celular deitado: cartao deitado, que cabe inteiro na tela */
    '@media (min-width:600px) and (max-width:899.95px),(min-width:500px) and (max-height:500px){',
    '#pf-hero .pf-card{aspect-ratio:auto;height:min(calc((100vw - 2 * var(--pf-pad)) * 2 / 3),calc(100vh - 100px));min-height:236px;border-radius:16px;background-position:center 20%}',
    '#pf-hero .pf-card::before{background:linear-gradient(90deg,rgba(0,0,0,.78) 0%,rgba(0,0,0,.45) 40%,rgba(0,0,0,0) 72%),linear-gradient(0deg,rgba(0,0,0,.65) 0%,rgba(0,0,0,0) 50%)}',
    '#pf-hero .pf-in{left:24px;right:24px;bottom:24px;max-height:calc(100% - 40px)}',
    '#pf-hero .pf-logo{max-width:46%;max-height:150px;margin-bottom:14px}',
    '#pf-hero .pf-tit{font-size:36px;max-width:60%;margin-bottom:14px}',
    '#pf-hero .pf-syn{font-size:16px;line-height:23px;width:58%;min-width:0;max-width:520px;margin:0 0 16px}',
    '#pf-hero .pf-bts{flex-direction:row;align-self:flex-start;gap:10px}',
    '#pf-hero .pf-bt{width:auto;height:42px;padding:0 20px 0 16px;font-size:16px}',
    '#pf-hero .pf-more svg{display:block}',
    '}',
    '@media (min-width:500px) and (max-height:500px){',
    '#pf-hero .pf-in{bottom:18px;max-height:calc(100% - 32px)}',
    '#pf-hero .pf-logo{max-height:110px;margin-bottom:10px}',
    '#pf-hero .pf-syn{-webkit-line-clamp:2;margin-bottom:12px}',
    '#pf-hero .pf-tags{display:none}',
    /* paginas Filmes, Series e generos: o titulo da pagina ocupa mais 62px em cima */
    '#pf-hero[id$="bib"] .pf-card{height:calc(100vh - 162px);min-height:200px}',
    '#pf-hero[id$="bib"] .pf-syn{-webkit-line-clamp:1}',
    '}',
    '@media (min-width:900px) and (max-height:500px){#pf-hero[id$="bib"] .pf-card{height:calc(100vh - 192px)}}'
  ].join('\n');

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  /* op.filtro: limita o sorteio (ex.: so filmes de uma biblioteca); cada filtro guarda a sua escolha */
  var escolhasBib = {};
  /* ---------- titulos fora do ar ----------
     O servidor diz quais nao tocam agora (ex.: disco de rede desligado) e, quando ha outra copia que toca, qual e.
     Vale por 60 s; na duvida (erro), considera que toca. */
  var DISP = {}, DISP_VALE = 60e3;
  function foraDoAr(id) { return !!(DISP[id] && DISP[id].fora); }
  function copiaQueToca(id) { return DISP[id] && DISP[id].troca || id; }
  async function conferirIds(ids, idade) {
    var A = window.ApiClient, agora = Date.now(), faltam = [];
    ids.forEach(function (id) {
      var d = DISP[id];
      if (id && (!d || agora - d.em > (idade == null ? DISP_VALE : idade)) && faltam.indexOf(id) < 0) faltam.push(id);
    });
    for (var i = 0; i < faltam.length; i += 400) {
      var parte = faltam.slice(i, i + 400);
      try {
        var r = await A.ajax({ type: 'POST', url: A.getUrl('Pobreflix/Disponibilidade'), contentType: 'application/json', dataType: 'json', data: JSON.stringify(parte) });
        var fora = r.Fora || r.fora || [], troca = r.Troca || r.troca || {};
        parte.forEach(function (id) { DISP[id] = { em: Date.now(), fora: fora.indexOf(id) >= 0, troca: troca[id] }; });
      } catch (e) {
        console.warn('[pobreflix] fora do ar', e);
        parte.forEach(function (id) { DISP[id] = { em: Date.now(), fora: false }; });
      }
    }
  }
  function idsDe(itens) { return itens.map(function (i) { return i.Id; }); }
  async function soNoAr(A, itens) {
    await conferirIds(idsDe(itens));
    return itens.filter(function (i) { return !foraDoAr(i.Id); });
  }
  /* os que tocam primeiro; os outros no fim, sem mudar a ordem de cada grupo */
  function noArPrimeiro(itens) {
    return itens.filter(function (i) { return !foraDoAr(i.Id); }).concat(itens.filter(function (i) { return foraDoAr(i.Id); }));
  }

  var ICO_SINAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5"/><circle cx="12" cy="20" r=".6"/></svg>';
  var CARTOES_DISP = '.homeSectionsContainer .card[data-id], #pf-busca .card[data-id]';

  function pintarCartaoFora(c) {
    var f = foraDoAr(c.getAttribute('data-id')), l = c.querySelector('.pf-indisp');
    c.classList.toggle('pf-semsinal', f);
    if (!f) { if (l) l.remove(); return; }
    var base = c.querySelector('.cardScalable');
    if (l || !base) return;
    l = document.createElement('span');
    l.className = 'pf-indisp'; l.textContent = c.classList.contains('pf-t10') ? 'Indisponível' : 'Indisponível no momento';
    base.appendChild(l);
  }
  var confEm = 0, confIndo = false;
  /* cartoes novos: na hora; os que ja estao na tela: de novo a cada minuto, para apagar ou acender sozinhos */
  async function marcarForaDoAr() {
    if (confIndo) return;
    var A = window.ApiClient; if (!A) return;
    var todos = [].slice.call(document.querySelectorAll(CARTOES_DISP)), refaz = Date.now() - confEm > DISP_VALE;
    var alvo = refaz ? todos : todos.filter(function (c) { return !c.hasAttribute('data-disp'); });
    alvo = alvo.filter(function (c) { return !/^(CollectionFolder|UserView|BoxSet|Person)$/.test(c.getAttribute('data-type') || ''); });
    var pn = document.getElementById('pf-painel');
    if (refaz) confEm = Date.now();
    if (!alvo.length && !(refaz && pn)) return;
    confIndo = true;
    try {
      /* o que ja se sabe aparece antes de perguntar */
      alvo.forEach(function (c) { c.setAttribute('data-disp', ''); pintarCartaoFora(c); });
      var ids = alvo.map(function (c) { return c.getAttribute('data-id'); });
      if (refaz && pn) ids = ids.concat([].map.call(pn.querySelectorAll('[data-disp-id]'), function (e) { return e.getAttribute('data-disp-id'); }));
      await conferirIds(ids, refaz ? 20e3 : null);
      alvo.forEach(pintarCartaoFora);
      if (pn) pintarPainelFora(pn);
    } finally { confIndo = false; }
  }

  /* painel aberto: botao, aviso, episodios e semelhantes (cada um com data-disp-id) */
  function pintarPainelFora(ov) {
    ov.querySelectorAll('[data-disp-id]').forEach(function (e) {
      var f = foraDoAr(e.getAttribute('data-disp-id'));
      if (!e.classList.contains('pf-pn-play')) { e.classList.toggle('pf-semsinal', f); return; }
      if (f === e.classList.contains('pf-off')) return;
      e.classList.toggle('pf-off', f);
      e.setAttribute('aria-disabled', f ? 'true' : 'false');
      e.innerHTML = f ? ICO_SINAL + '<span>Indisponível<em> no momento</em></span>' : ICO.play + '<span>' + (e.getAttribute('data-rotulo') || 'Assistir') + '</span>';
      var n = ov.querySelector('.pf-pn-foraviso');
      if (n) n.remove();
      if (!f) return;
      n = document.createElement('div');
      n.className = 'pf-pn-foraviso';
      n.innerHTML = ICO_SINAL + '<span>O servidor deste título está fora do ar. Você pode guardá-lo em Minha lista e assistir quando voltar.</span>';
      ov.querySelector('.pf-pn-retomar').before(n);
    });
  }
  async function escolher(A, filtro) {
    var chave = filtro ? JSON.stringify(filtro) : '';
    var g = chave ? escolhasBib[chave] : { it: escolha, em: escolhaEm };
    /* mesmo titulo por 30 min, enquanto o arquivo estiver no ar */
    if (g && g.it && Date.now() - g.em < 30 * 60e3 && (await soNoAr(A, [g.it])).length) return g.it;
    async function buscar(inicio, limite) {
      var r = await A.getJSON(A.getUrl('Items', Object.assign({
        userId: A.getCurrentUserId(), Recursive: true, IncludeItemTypes: 'Movie,Series',
        SortBy: 'DateCreated', SortOrder: 'Descending', StartIndex: inicio, Limit: limite, ImageTypes: 'Backdrop,Logo',
        Fields: 'Overview,Genres,ChildCount,ProductionYear,OfficialRating,DateCreated,DateLastMediaAdded,CommunityRating'
      }, filtro || {})));
      return { cheia: (r.Items || []).length === limite, itens: (r.Items || []).filter(function (i) {
        return i.Overview && i.BackdropImageTags && i.BackdropImageTags.length && i.ImageTags && i.ImageTags.Logo;
      }) };
    }
    var p = await buscar(0, 40), pool = await soNoAr(A, p.itens);
    /* sobraram poucos no ar: procura tambem entre os 300 mais novos */
    if (p.cheia && pool.length < 10 && pool.length < p.itens.length) pool = pool.concat(await soNoAr(A, (await buscar(40, 260)).itens));
    if (!pool.length) pool = p.itens;   // tudo fora do ar: melhor o destaque do que um buraco
    if (!pool.length) return null;
    var it = pool[Math.floor(Math.random() * pool.length)];
    if (chave) escolhasBib[chave] = { it: it, em: Date.now() };
    else { escolha = it; escolhaEm = Date.now(); }
    return it;
  }

  async function montarDestaque(home, op) {
    op = op || {};
    var heroId = op.id || 'pf-hero';
    if (!op.id && (montando || Date.now() < heroEspera)) return;
    if (!op.id) montando = true;
    try {
      var A = window.ApiClient;
      if (!document.getElementById('pf-hero-css')) {
        var st = document.createElement('style'); st.id = 'pf-hero-css';
        st.textContent = CSS_HERO.replace(/#pf-hero/g, ':is(#pf-hero,#pf-hero-bib)'); document.head.appendChild(st);
      }
      var it = await escolher(A, op.filtro);
      if (!it && !op.id) heroEspera = Date.now() + 60e3;   // nada para destacar: nao fica perguntando sem parar
      if (!it || !home.isConnected || home.querySelector(':scope > #' + heroId)) return;
      var bg = A.getUrl('Items/' + it.Id + '/Images/Backdrop/0', { maxWidth: larguraFundo(), quality: 90 });
      var logo = A.getUrl('Items/' + it.Id + '/Images/Logo', { maxWidth: larguraFundo() > 1280 ? 900 : 600 });
      var meta = [it.Type === 'Series' ? 'Série' : 'Filme'];
      if (it.Genres && it.Genres.length) meta.push(nomeGen(it.Genres[0]));
      if (it.ProductionYear) meta.push(it.ProductionYear);
      if (it.Type === 'Series' && it.ChildCount) meta.push(it.ChildCount + (it.ChildCount > 1 ? ' temporadas' : ' temporada'));
      if (it.Type === 'Movie' && it.RunTimeTicks) { var m = Math.round(it.RunTimeTicks / 6e8); meta.push(Math.floor(m / 60) + 'h ' + (m % 60) + 'min'); }
      var novo = await textoSelo(it).catch(function () { return ''; });
      if (!home.isConnected || home.querySelector(':scope > #' + heroId)) return;
      var det = '#/details?id=' + it.Id + '&serverId=' + A.serverId();
      var iPlay = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4v16a1 1 0 0 0 1.5.86l13-8a1 1 0 0 0 0-1.72l-13-8A1 1 0 0 0 6 4z"/></svg>';
      var iInfo = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.5v.5" stroke-linecap="round"/></svg>';
      var hero = document.createElement('div');
      hero.id = heroId;
      hero.style.setProperty('--pf-img', 'url("' + bg + '")');
      hero.innerHTML =
        '<div class="pf-amb"></div><div class="pf-card"><div class="pf-in">' +
        '<img class="pf-logo" alt="' + esc(it.Name) + '" src="' + logo + '">' +
        /* a classificacao vai dentro do ultimo item: nunca fica sozinha numa linha */
        '<div class="pf-meta">' + meta.map(function (x, n) {
          return '<span class="s">' + esc(x) + (n === meta.length - 1 && it.OfficialRating ? '<span class="pf-cls">' + esc(it.OfficialRating) + '</span>' : '') + '</span>';
        }).join('') + '</div>' +
        '<p class="pf-syn">' + esc(it.Overview) + '</p>' +
        '<div class="pf-bts"><button type="button" class="pf-bt pf-play">' + iPlay + 'Assistir</button>' +
        '<a class="pf-bt pf-more" href="' + det + '">' + iInfo + 'Mais informações</a></div></div>' +
        '<div class="pf-tags">' + (novo ? '<span class="pf-tag">' + (CFG.proprio ? '<b>' + esc(Array.from(CFG.nome)[0].toUpperCase()) + '</b>' : '') + novo + '</span>' : '') +
        (it.CommunityRating ? '<span class="pf-tag">\u2605 ' + it.CommunityRating.toFixed(1) + '</span>' : '') + '</div></div>';
      hero.querySelector('.pf-logo').onerror = function () { this.outerHTML = '<h1 class="pf-tit">' + esc(it.Name) + '</h1>'; };
      // Assistir: pede ao servidor para tocar nesta propria sessao (caminho do controle remoto do Jellyfin)
      hero.querySelector('.pf-play').onclick = function () { tocar(it); };

      home.prepend(hero);
    } catch (e) {
      if (!op.id) heroEspera = Date.now() + 5e3;
      console.warn('[pobreflix] destaque', e);
    } finally {
      if (!op.id) montando = false;
    }
  }

  /* ---------- barra do celular: marca + botao "Mais" com as bibliotecas ---------- */
  var bibliotecas = null, montandoMenu = false;

  function marcarAtivo() {
    var box = document.getElementById('pf-mob');
    if (!box) return;
    var h = location.hash;
    box.querySelectorAll('.pf-menu a:not(.pf-mped)').forEach(function (a) {
      var id = a.getAttribute('data-id');
      a.classList.toggle('on', id ? h.indexOf(id) >= 0 : /^#\/home\?(.*&)?tab=1/.test(h));
    });
  }

  async function montarMenu() {
    var tb = document.querySelector('header.MuiAppBar-root .MuiToolbar-root');
    if (!tb) return;
    if (tb.querySelector(':scope > #pf-mob')) { marcarAtivo(); return; }
    if (montandoMenu) return;
    montandoMenu = true;
    try {
      var A = window.ApiClient;
      if (!bibliotecas) {
        var r = await A.getJSON(A.getUrl('UserViews', { userId: A.getCurrentUserId() }));
        /* ordem como na barra do PC: bibliotecas e depois a pagina pessoal (o Pedidos vem por ultimo) */
        bibliotecas = [].concat((r.Items || []).map(function (v) {
          var t = v.CollectionType, q = '?topParentId=' + v.Id + '&collectionType=' + t;
          var h = t === 'movies' ? '#/movies' + q : t === 'tvshows' ? '#/tv' + q : t === 'boxsets' ? '#/boxsets' + q
            : t === 'music' ? '#/music' + q : '#/list?parentId=' + v.Id + '&serverId=' + A.serverId();
          return { n: v.Name, h: h, id: v.Id };
        }), CFG.pagina ? [{ n: CFG.meu, h: '#/home?tab=1', id: '' }] : []);
      }
      if (tb.querySelector(':scope > #pf-mob')) return;
      var box = document.createElement('div');
      box.id = 'pf-mob';
      box.innerHTML = '<a class="pf-mlogo" href="#/home">' + esc(CFG.nome) + '</a>' +
        '<div class="pf-mwrap"><button type="button" class="pf-mais" aria-haspopup="true" aria-expanded="false">Mais<i></i></button>' +
        '<div class="pf-menu" role="menu">' + bibliotecas.map(function (b) {
          return '<a role="menuitem" href="' + b.h + '" data-id="' + b.id + '">' + esc(b.n) + '</a>';
        }).join('') + (PEDIDOS ? '<a role="menuitem" class="pf-mped" href="' + esc(PEDIDOS) + '"' + (PEDIR ? '>Pedidos' : ' target="_blank" rel="noopener">Pedidos' + ICO_FORA) + '</a>' : '') + '</div></div>';
      box.querySelector('.pf-mais').onclick = function (e) {
        e.stopPropagation();
        var aberto = box.classList.toggle('open');
        this.setAttribute('aria-expanded', aberto);
      };
      box.querySelector('.pf-menu').onclick = function () { box.classList.remove('open'); };
      var primeiro = tb.firstElementChild;
      if (primeiro && primeiro.tagName === 'BUTTON') primeiro.after(box); else tb.prepend(box);
      marcarAtivo();
    } catch (e) {
      console.warn('[pobreflix] menu', e);
    } finally {
      montandoMenu = false;
    }
  }

  /* ---------- PC: item "Pedidos" (Seerr) no menu do topo, com o visual do ultimo item ---------- */
  function montarPedidos() {
    if (!PEDIDOS) return;
    var stk = document.querySelector('header.MuiAppBar-root .MuiToolbar-root .MuiStack-root');
    if (!stk || stk.querySelector(':scope > .pf-ped')) return;
    var itens = [].slice.call(stk.querySelectorAll(':scope > a'));
    var ult = itens[itens.length - 1];
    if (!ult || itens.length < 2) return;
    var a = document.createElement('a');
    a.className = ult.className.replace(/\bMui-selected\b|\bMui-focusVisible\b/g, '') + ' pf-ped';
    a.href = PEDIDOS;
    if (!PEDIR) { a.target = '_blank'; a.rel = 'noopener'; }
    a.innerHTML = 'Pedidos' + (PEDIR ? '' : ICO_FORA);
    stk.appendChild(a);
  }

  /* ---------- PC: menu do topo com muitas bibliotecas ou nomes compridos ----------
     Aperta em dois passos ate caber (ver pf-justo no tema). So mede de novo quando algo muda. */
  function caberNoTopo() {
    var stk = document.querySelector('header.MuiAppBar-root .MuiToolbar-root > .MuiStack-root');
    if (!stk || !tema || !tema.sheet) return;
    var medida = function () { return [window.innerWidth, stk.textContent, stk.clientWidth, stk.scrollWidth].join('|'); };
    if (stk.pfMedida === medida()) return;
    stk.classList.remove('pf-justo', 'pf-justo2');
    ['pf-justo', 'pf-justo2'].some(function (c) {
      if (stk.scrollWidth <= stk.clientWidth + 1) return true;
      stk.classList.add(c);
    });
    stk.pfMedida = medida();
  }
  window.addEventListener('resize', caberNoTopo);

  /* ---------- Grupos e Transmitir: ficam no menu do usuario (ver itensDoTopo) ---------- */
  var OPCOES = [
    { nome: 'Grupos', classe: 'pf-ogr', ico: 'grupos', alvo: /sincronizad|syncplay/i },
    { nome: 'Transmitir', classe: 'pf-otr', ico: 'transmitir', alvo: /transmitir|cast/i }
  ];

  function botaoOriginal(re) {
    return [].slice.call(document.querySelectorAll('header.MuiAppBar-root .MuiToolbar-root > div.MuiBox-root .MuiIconButton-root'))
      .filter(function (b) { return re.test(b.getAttribute('aria-label') || ''); })[0];
  }

  document.addEventListener('click', function (e) {
    var box = document.getElementById('pf-mob');
    if (box && !box.contains(e.target)) box.classList.remove('open');
  });

  /* ---------- tela de login no estilo Netflix ----------
     So muda o visual dos elementos do proprio Jellyfin (usuario, senha, lembrar-me,
     entrar, Quick Connect, esqueci a senha). Medidas da tela de entrar da Netflix:
     topo de 92px com linha fina, coluna de 440px, campos de 56px, botao de 48px. */
  var L = 'body.pf-login #loginPage.pf-lg';
  /* com a chave do Seerr no painel, os pedidos sao uma pagina do proprio site; sem ela, o menu abre o Seerr */
  var PEDIR = !!CFG.pedir, PEDIDOS = PEDIR ? '#/search?pfped=explorar' : CFG.pedidos;
  var ICO_FORA = '<svg class="pf-fora" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
  var CSS_LOGIN = [
    'body.pf-login{background:#000!important}',
    'body.pf-login .skinHeader,body.pf-login .MuiAppBar-root,body.pf-login .backdropContainer,body.pf-login .backgroundContainer{display:none!important}',
    '#pf-login-fundo{position:fixed;inset:0;z-index:0;pointer-events:none;background:radial-gradient(120% 70% at 50% 0%,rgba(110,22,28,.55) 0%,rgba(60,10,14,.35) 45%,rgba(0,0,0,0) 75%),linear-gradient(180deg,#3a1215 0%,#260a0c 38%,#0a0203 68%,#000 82%)}',
    L + '{display:block!important;background:transparent!important;padding:0!important;z-index:1;color:#fff;overflow-y:auto}',
    L + ' .pf-lg-topo{position:relative;box-sizing:border-box;display:flex;align-items:center;height:92px;padding:0 32px 4px}',
    L + ' .pf-lg-topo::after{content:"";position:absolute;left:0;right:0;bottom:0;border-bottom:1px solid rgba(128,128,128,.2)}',
    L + ' .pf-lg-topo > *{display:block;min-width:0;margin:0 auto 0 max(0px,calc((100% - 1200px) / 2))}',
    L + ' .pf-lg-topo img{width:var(--pf-logo-l-login);height:var(--pf-logo-a-login);max-width:100%;object-fit:contain;object-position:left center}',
    L + ' .pf-lg-topo strong{color:#e3262f;font-family:"Helvetica Neue",Helvetica,Arial,"Segoe UI",Roboto,sans-serif;font-size:calc(var(--pf-nome-t) * 1.3);font-weight:700;line-height:44px;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    L + ' > div:not(.pf-lg-topo){box-sizing:border-box;width:440px;max-width:calc(100% - 48px);margin:32px auto 48px!important;padding:0!important;background:transparent}',
    L + ' .manualLoginForm{max-width:none!important;margin:0!important;padding:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important}',
    L + ' .manualLoginForm > div{background:transparent!important}',
    L + ' .manualLoginForm > div:first-of-type{display:block!important;padding:0!important;background:transparent!important}',
    L + ' .sectionTitle{margin:0 0 24px!important;padding:0!important;font-size:32px!important;font-weight:700!important;line-height:40px;color:#fff;text-align:left}',
    L + ' .inputContainer{position:relative;margin:0 0 12px!important}',
    L + ' .inputLabel{position:absolute!important;left:16px;top:16px;z-index:1;margin:0!important;font-size:16px!important;line-height:24px;color:rgba(255,255,255,.7)!important;pointer-events:none;transform:none!important;transition:top .1s,font-size .1s,line-height .1s}',
    L + ' .inputContainer:has(input:focus) .inputLabel,' + L + ' .inputContainer:has(input:not(:placeholder-shown)) .inputLabel{top:6px;font-size:12px!important;line-height:16px}',
    L + ' .emby-input{box-sizing:border-box;height:56px;padding:24px 16px 8px!important;border:1px solid rgba(128,128,128,.7)!important;border-radius:4px!important;background:rgba(22,22,22,.7)!important;color:#fff!important;font-size:16px!important;line-height:24px}',
    L + ' .emby-input:focus{border-color:#fff!important;outline:2px solid #fff;outline-offset:2px;box-shadow:none!important}',
    L + ' .emby-input:-webkit-autofill{-webkit-box-shadow:0 0 0 100px #161616 inset!important;-webkit-text-fill-color:#fff!important;caret-color:#fff}',
    L + ' .checkboxContainer{display:flex!important;align-items:center;margin:4px 0 16px!important;padding-left:26px!important;min-height:20px;font-size:14px;color:rgba(255,255,255,.7)}',
    L + ' .checkboxContainer .checkboxLabel{font-size:14px;color:rgba(255,255,255,.7)}',
    L + ' .checkboxOutline{box-sizing:border-box;left:0!important;top:50%!important;transform:translateY(-50%);width:16px!important;height:16px!important;border:1px solid rgba(255,255,255,.7)!important;border-radius:2px!important;background:transparent!important;display:flex!important;align-items:center;justify-content:center}',
    L + ' .checkboxIcon{font-size:14px!important;color:#fff!important}',
    L + ' .emby-button{box-sizing:border-box;display:block;width:100%;height:48px;margin:0!important;padding:0 16px!important;border:0!important;border-radius:4px!important;font-family:inherit;font-size:18px!important;font-weight:500!important;line-height:48px;text-transform:none!important;color:#fff!important;transition:background .2s}',
    L + ' .button-submit{background:#e50914!important}',
    L + ' .button-submit:hover{background:#c11119!important}',
    L + ' .readOnlyContent{max-width:none!important;margin:0!important;padding:0!important}',
    L + ' .btnQuick{margin-top:12px!important;background:rgba(128,128,128,.4)!important}',
    L + ' .btnQuick:hover{background:rgba(128,128,128,.28)!important}',
    L + ' .btnForgotPassword{width:auto!important;height:auto!important;margin:16px auto 0!important;padding:0!important;background:transparent!important;font-size:16px!important;font-weight:400!important;line-height:20px!important;text-align:center}',
    L + ' .btnForgotPassword:hover{text-decoration:underline!important}',
    /* no app do celular aparece tambem o Alterar Servidor */
    L + ' .btnSelectServer{margin-top:24px!important;background:rgba(128,128,128,.4)!important}',
    L + ' .btnSelectServer:hover{background:rgba(128,128,128,.28)!important}',
    /* pedir acesso: outra tela dentro da pagina de login; o formulario do Jellyfin so fica escondido */
    L + ' .pf-novo{margin-top:20px;font-size:16px;line-height:24px;text-align:center;color:rgba(255,255,255,.7)}',
    L + ' .pf-elo{display:inline;width:auto;margin:0;padding:4px 0;border:0;background:none;color:#fff;font:inherit;font-weight:700;cursor:pointer}',
    L + ' .pf-elo:hover{text-decoration:underline}',
    L + ' .pf-elo:focus-visible{outline:2px solid #fff;outline-offset:3px;border-radius:2px}',
    L + ' .pf-aviso{margin:0 0 20px;padding:14px 16px;border-radius:4px;background:#d89d31;color:#000;font-size:15px;line-height:21px}',
    L + '.pf-pedindo > div:not(.pf-lg-topo):not(.pf-acesso){display:none!important}',
    L + ' .pf-acesso h1{margin:0 0 8px;font-size:32px;font-weight:700;line-height:40px}',
    L + ' .pf-acesso p{margin:0 0 24px;font-size:16px;line-height:24px;color:rgba(255,255,255,.7)}',
    L + ' .pf-acesso p b{color:#fff;overflow-wrap:anywhere}',
    L + ' .pf-cp{position:relative;margin:0 0 12px}',
    L + ' .pf-cp label{position:absolute;left:16px;top:16px;font-size:16px;line-height:24px;color:rgba(255,255,255,.7);pointer-events:none;transition:top .1s,font-size .1s,line-height .1s}',
    L + ' .pf-cp :is(input,textarea):is(:focus,:not(:placeholder-shown)) ~ label{top:6px;font-size:12px;line-height:16px}',
    L + ' .pf-cp :is(input,textarea){display:block;box-sizing:border-box;width:100%;height:56px;margin:0;padding:24px 16px 8px;border:1px solid rgba(128,128,128,.7);border-radius:4px;background:rgba(22,22,22,.7);color:#fff;font-family:inherit;font-size:16px;line-height:24px;resize:none;appearance:none}',
    L + ' .pf-cp textarea{height:88px}',
    L + ' .pf-cp :is(input,textarea):focus{border-color:#fff;outline:2px solid #fff;outline-offset:2px}',
    L + ' .pf-cp :is(input,textarea)[aria-invalid="true"]{border-color:#eb3942}',
    L + ' .pf-cp input:-webkit-autofill{-webkit-box-shadow:0 0 0 100px #161616 inset;-webkit-text-fill-color:#fff;caret-color:#fff}',
    L + ' .pf-cp .pf-ver{padding-right:92px}',
    L + ' .pf-cp .pf-elo{position:absolute;right:8px;top:8px;height:40px;padding:0 8px;font-size:14px;font-weight:500;color:rgba(255,255,255,.8)}',
    L + ' .pf-erro{margin:6px 0 0;font-size:13px;line-height:18px;color:#ff7a80}',
    L + ' .pf-erro:empty{display:none}',
    L + ' .pf-dica{margin:-4px 0 0;font-size:13px;line-height:18px;color:rgba(255,255,255,.6)}',
    L + ' #pf-di-nome{display:none;margin:-6px 0 14px}',
    L + ' .pf-cp:has([aria-invalid="true"]) + #pf-di-nome{display:block}',
    L + ' .pf-bt-lg{box-sizing:border-box;display:block;width:100%;height:48px;margin:24px 0 0;padding:0 16px;border:0;border-radius:4px;background:#e50914;color:#fff;font-family:inherit;font-size:18px;font-weight:500;cursor:pointer;transition:background .2s}',
    L + ' .pf-bt-lg:hover{background:#c11119}',
    L + ' .pf-bt-lg:disabled{opacity:.6;cursor:default}',
    L + ' .pf-bt-lg:focus-visible{outline:2px solid #fff;outline-offset:2px}',
    L + ' .pf-bt-lg.g{background:rgba(128,128,128,.4)}',
    L + ' .pf-bt-lg.g:hover{background:rgba(128,128,128,.28)}',
    L + ' .pf-feito{text-align:center}',
    L + ' .pf-feito svg{display:block;box-sizing:border-box;width:64px;height:64px;margin:8px auto 24px;padding:18px;border-radius:50%;background:rgba(255,255,255,.16)}',
    L + ' .pf-feito h1:focus{outline:none}',
    L + ' .loginDisclaimerContainer:has(.loginDisclaimer:empty){display:none!important}',
    L + ' .loginDisclaimer{margin-top:36px;font-size:13px;line-height:16px;color:rgba(255,255,255,.5);text-align:left}',
    '@media (max-width:599.95px){',
    L + ' .pf-lg-topo{height:72px;padding:0 24px}',
    L + ' .pf-lg-topo img{width:var(--pf-logo-l-login-cel);height:var(--pf-logo-a-login-cel)}',
    L + ' .pf-lg-topo strong{font-size:calc(var(--pf-nome-t) * 1.1);line-height:36px}',
    L + ' > div:not(.pf-lg-topo){margin-top:28px!important}',
    '}'
  ].join('\n');

  function montarLogin() {
    var lp = document.querySelector('#loginPage:not(.hide)');
    var fundo = document.getElementById('pf-login-fundo');
    if (!lp) {
      document.body.classList.remove('pf-login');
      if (fundo) fundo.remove();
      return;
    }
    if (!document.getElementById('pf-login-css')) {
      var st = document.createElement('style'); st.id = 'pf-login-css'; st.textContent = CSS_LOGIN; document.head.appendChild(st);
    }
    document.body.classList.add('pf-login');
    lp.classList.add('pf-lg');
    if (!fundo) {
      fundo = document.createElement('div');
      fundo.id = 'pf-login-fundo';
      document.body.insertBefore(fundo, document.body.firstChild);
    }
    if (!lp.querySelector('.pf-lg-topo')) {
      var topo = document.createElement('div');
      topo.className = 'pf-lg-topo';
      topo.innerHTML = CFG.logo ? '<img alt="' + esc(CFG.nome) + '" src="' + pecaMarca('logo') + '">' : '<strong>' + esc(CFG.nome) + '</strong>';
      lp.insertBefore(topo, lp.firstChild);
    }
    if (window.PFCT) window.PFCT.login(lp);
    var ro = lp.querySelector('.readOnlyContent');
    if (CFG.acesso && ro) {
      if (!ro.querySelector('.pf-novo')) {
        var nv = document.createElement('div');
        nv.className = 'pf-novo';
        nv.innerHTML = 'Ainda não tem conta? <button type="button" class="pf-elo">' + (window.PFCT && CFG.contas.email ? 'Criar conta' : 'Pedir acesso') + '</button>';
        nv.querySelector('button').onclick = function () { abrirPedido(lp); };
        /* logo abaixo do Esqueci a senha */
        var eq = ro.querySelector('.btnForgotPassword');
        if (eq) eq.insertAdjacentElement('afterend', nv); else ro.appendChild(nv);
      }
      vigiarEntrada();
    }
    var h = lp.querySelector('.manualLoginForm .sectionTitle');
    if (h && h.textContent !== 'Entrar') h.textContent = 'Entrar';
    var es = lp.querySelector('.btnForgotPassword span');
    if (es && es.textContent !== 'Esqueci a senha') es.textContent = 'Esqueci a senha';
    lp.querySelectorAll('.manualLoginForm input.emby-input').forEach(function (i) {
      if (!i.hasAttribute('placeholder')) i.setAttribute('placeholder', ' ');
    });
  }

  /* ---------- pedir acesso ----------
     A pessoa escolhe usuario e senha; a conta so e criada quando um administrador aprova. */
  var FALHAS_PEDIDO = {
    nome: 'Esse nome não está disponível. Escolha outro.',
    cheio: 'Há muitos pedidos esperando. Tente de novo mais tarde.',
    espere: 'Muitas tentativas seguidas. Tente de novo daqui a uma hora.',
    fechado: 'Os pedidos de acesso estão fechados no momento.',
    invalido: 'Confira os dados e tente de novo.'
  };
  /* a mesma regra do servidor: de 3 a 16, comeca com letra, sem espaco nem acento */
  function erroNome(n) {
    if (!n) return 'Escolha um nome de usuário.';
    if (/\s/.test(n)) return 'Não use espaço. No lugar dele, use _';
    if (/[^a-z0-9_\-]/.test(n)) return 'Use só letras sem acento, números, _ e -';
    if (!/^[a-z]/.test(n)) return 'Comece com uma letra.';
    if (n.length < 3) return 'Use pelo menos 3 caracteres.';
    return n.length > 16 ? 'Use no máximo 16 caracteres.' : '';
  }
  function enviarAcesso(rota, dados) {
    var A = window.ApiClient;
    return A.ajax({ type: 'POST', url: A.getUrl('Pobreflix/Acesso' + rota), contentType: 'application/json', dataType: 'json', data: JSON.stringify(dados) })
      .then(function (r) { return r.Resultado; });
  }
  function avisoLogin(lp, texto) {
    var f = lp.querySelector('.manualLoginForm'), a = lp.querySelector('.pf-aviso');
    if (a) a.remove();
    if (!texto || !f) return;
    a = document.createElement('div');
    a.className = 'pf-aviso'; a.setAttribute('role', 'alert'); a.textContent = texto;
    var t = f.querySelector('.sectionTitle');
    if (t) t.after(a); else f.prepend(a);
  }

  /* quem tenta entrar antes da resposta ve que o pedido ainda espera, em vez de "senha errada" */
  function vigiarEntrada() {
    var A = window.ApiClient;
    if (!A || A.pfEntrada || !A.authenticateUserByName) return;
    A.pfEntrada = true;
    var original = A.authenticateUserByName;
    A.authenticateUserByName = function (nome, senha) {
      nome = (nome || '').trim();   /* o teclado do celular deixa um espaco no fim */
      var lp = document.querySelector('#loginPage.pf-lg');
      if (lp) avisoLogin(lp, '');
      return original.call(A, nome, senha).catch(function (erro) {
        if (!lp || !erro || erro.status !== 401 || !nome || !senha) throw erro;
        return enviarAcesso('/Situacao', { Nome: nome, Senha: senha }).catch(function () { return ''; }).then(function (r) {
          if (r !== 'esperando') throw erro;
          avisoLogin(lp, 'Seu pedido ainda está esperando aprovação. Tente de novo mais tarde.');
          var s = lp.querySelector('#txtManualPassword'); if (s) s.value = '';
          if (window.Dashboard && window.Dashboard.hideLoadingMsg) window.Dashboard.hideLoadingMsg();
          return new Promise(function () {});   /* o aviso ja explicou: o Jellyfin nao mostra o dele */
        });
      });
    };
  }

  var pedidoHist = false;
  function fecharPedido(modo, nome) {
    var lp = document.querySelector('#loginPage.pf-pedindo');
    if (lp) {
      lp.classList.remove('pf-pedindo');
      var p = lp.querySelector('.pf-acesso'); if (p) p.remove();
      lp.scrollTop = 0; window.scrollTo(0, 0);
      var i = nome && lp.querySelector('#txtManualName'); if (i) i.value = nome;
    }
    if (pedidoHist) { pedidoHist = false; if (modo !== 'voltou') { esperandoPop = function () {}; history.back(); } }
  }

  function abrirPedido(lp) {
    if (window.PFCT && CFG.contas.email) { window.PFCT.pedir(lp); return; }
    if (lp.classList.contains('pf-pedindo')) return;
    avisoLogin(lp, '');
    var c = document.createElement('div');
    c.className = 'pf-acesso';
    var campo = function (id, rotulo, extra, tag) {
      return '<div class="pf-cp"><' + (tag || 'input') + ' id="pf-ac-' + id + '" placeholder=" " aria-describedby="pf-er-' + id + '" ' + extra + '>' + (tag ? '</' + tag + '>' : '') +
        '<label for="pf-ac-' + id + '">' + rotulo + '</label>' + (id === 'senha' ? '<button type="button" class="pf-elo" aria-pressed="false">Mostrar</button>' : '') +
        '<div class="pf-erro" id="pf-er-' + id + '" role="alert"></div></div>';
    };
    c.innerHTML = '<h1>Pedir acesso</h1><p>Preencha e espere a aprovação.</p><form novalidate>' +
      campo('nome', 'Usuário', 'type="text" maxlength="40" style="text-transform:lowercase" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"') +
      '<div class="pf-dica" id="pf-di-nome">De 3 a 16 letras e números, sem espaço nem acento. Também pode usar _ e -</div>' +
      campo('senha', 'Senha', 'type="password" class="pf-ver" maxlength="128" autocomplete="new-password"') +
      campo('repete', 'Repita a senha', 'type="password" maxlength="128" autocomplete="new-password"') +
      campo('quem', 'Quem é você?', 'maxlength="200"', 'textarea') +
      '<div class="pf-dica">Escreva algo que ajude a reconhecer você.</div>' +
      '<button type="submit" class="pf-bt-lg">Enviar pedido</button><div class="pf-erro" id="pf-er-geral" role="alert" style="text-align:center;margin-top:12px"></div></form>' +
      '<div class="pf-novo">Já tem conta? <button type="button" class="pf-elo">Entrar</button></div>';
    var el = function (id) { return c.querySelector('#pf-ac-' + id); };
    el('nome').setAttribute('aria-describedby', 'pf-er-nome pf-di-nome');
    var erro = function (id, t) {
      c.querySelector('#pf-er-' + id).textContent = t || '';
      if (el(id)) el(id).setAttribute('aria-invalid', t ? 'true' : 'false');
    };
    c.querySelector('.pf-cp .pf-elo').onclick = function () {
      var v = el('senha').type === 'password';
      el('senha').type = el('repete').type = v ? 'text' : 'password';
      this.textContent = v ? 'Esconder' : 'Mostrar'; this.setAttribute('aria-pressed', v);
    };
    c.querySelector('.pf-novo .pf-elo').onclick = function () { fecharPedido(); };
    ['nome', 'senha', 'repete', 'quem'].forEach(function (id) {
      el(id).addEventListener('input', function () { erro(id); erro('geral'); });
      /* passou para o proximo campo com um usuario invalido: avisa logo. So ao entrar em outro campo:
         num botao, o aviso empurraria a tela e o toque se perderia */
      if (id !== 'nome') el(id).addEventListener('focus', function () { var n = el('nome').value.trim().toLowerCase(); if (n) erro('nome', erroNome(n)); });
    });
    c.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var nome = el('nome').value.trim().toLowerCase(), senha = el('senha').value, quem = el('quem').value.trim(), bt = c.querySelector('.pf-bt-lg');
      if (bt.disabled) return;
      erro('geral');
      erro('nome', erroNome(nome));
      erro('senha', senha.length < 6 ? 'A senha precisa ter pelo menos 6 caracteres.' : '');
      erro('repete', el('repete').value !== senha ? 'As senhas estão diferentes.' : '');
      erro('quem', quem.length < 3 ? 'Diga quem você é.' : '');
      var ruim = c.querySelector('[aria-invalid="true"]');
      if (ruim) { ruim.focus(); return; }
      bt.disabled = true; bt.textContent = 'Enviando...';
      enviarAcesso('', { Nome: nome, Senha: senha, Quem: quem }).catch(function (er) { console.warn('[pobreflix] pedido', er); return 'falhou'; }).then(function (r) {
        if (!c.isConnected) return;
        if (r === 'ok') { pedidoEnviado(c, nome); return; }
        bt.disabled = false; bt.textContent = 'Enviar pedido';
        erro(r === 'nome' ? 'nome' : 'geral', FALHAS_PEDIDO[r] || 'Não foi possível enviar agora. Tente de novo.');
        if (r === 'nome') el('nome').focus();
      });
    };
    lp.appendChild(c);
    lp.classList.add('pf-pedindo');
    lp.scrollTop = 0; window.scrollTo(0, 0);
    try { history.pushState(history.state, '', location.href); pedidoHist = true; } catch (e) { /* sem passo no historico */ }
    if (window.matchMedia('(hover:hover)').matches) el('nome').focus({ preventScroll: true });
  }

  function pedidoEnviado(c, nome) {
    c.classList.add('pf-feito');
    c.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6.5V12l3.5 2.2"/></svg>' +
      '<h1 tabindex="-1">Pedido enviado</h1><p>Agora é só esperar a aprovação. Quando for aprovado, entre com o usuário <b>' + esc(nome) + '</b> e a senha que você escolheu.</p>' +
      '<button type="button" class="pf-bt-lg g">Voltar para Entrar</button>';
    c.querySelector('button').onclick = function () { fecharPedido('', nome); };
    window.scrollTo(0, 0); if (c.parentNode) c.parentNode.scrollTop = 0;
    c.querySelector('h1').focus({ preventScroll: true });
  }

  /* ---------- foto de perfil ----------
     As fotos prontas vem do servidor. Quem e novo escolhe a sua no primeiro acesso: a tela nao tem
     como fechar. Os outros trocam quando quiserem, no menu do usuario. Funciona com o controle da TV:
     setas e OK. As regras de estilo evitam recursos novos, porque o navegador das TVs e antigo. */
  var FOTO = { uid: null, em: 0, dados: null, nova: null }, fotoHist = false;
  var CSS_FOTO = [
    '#pf-fotos{position:fixed;top:0;right:0;bottom:0;left:0;z-index:1500;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:#141414;color:#fff;font-family:"Helvetica Neue",Helvetica,Arial,"Segoe UI",Roboto,sans-serif;outline:0;animation:pf-fotos .2s}',
    '@keyframes pf-fotos{from{opacity:0}}',
    '#pf-fotos.sai{opacity:0;transition:opacity .25s}',
    '#pf-fotos *{box-sizing:border-box}',
    '#pf-fotos button{margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent}',
    '#pf-fotos .in{max-width:1040px;margin:0 auto;padding:36px 16px 40px;padding-top:calc(36px + env(safe-area-inset-top,0px));padding-bottom:calc(40px + env(safe-area-inset-bottom,0px))}',
    '#pf-fotos h1{margin:0;text-align:center;font-size:28px;line-height:1.2;font-weight:700}',
    '#pf-fotos p{margin:8px 0 28px;text-align:center;color:#a3a3a3;font-size:16px;line-height:1.4}',
    '#pf-fotos p.erro{color:#ffb74d}',
    '#pf-fotos .fila{display:grid;grid-template-columns:repeat(4,1fr);grid-gap:12px;max-width:960px;margin:0 auto}',
    '#pf-fotos .foto{position:relative;display:block;width:100%;height:0;padding-bottom:100%;border-radius:8px;transition:transform .18s,opacity .18s}',
    '#pf-fotos .foto img{position:absolute;top:0;left:0;display:block;width:100%;height:100%;border-radius:8px;background:#2a2a2a}',
    '#pf-fotos .foto::after{content:"";position:absolute;top:-4px;right:-4px;bottom:-4px;left:-4px;border:3px solid transparent;border-radius:12px}',
    '#pf-fotos .foto i{display:none;position:absolute;right:6px;bottom:6px;width:28px;height:28px;padding:6px;border-radius:50%;background:#fff}',
    '#pf-fotos .foto i svg{display:block;width:16px;height:16px}',
    '#pf-fotos .foto.sim::after,#pf-fotos.tec .foto:focus::after{border-color:#fff}',
    '#pf-fotos .foto.sim,#pf-fotos.tec .foto:focus{transform:scale(1.04);z-index:1}',
    '#pf-fotos .foto.sim i{display:block}',
    '#pf-fotos .escolheu .foto:not(.sim){opacity:.35}',
    '#pf-fotos .x{position:fixed;z-index:2;top:12px;right:12px;top:calc(12px + env(safe-area-inset-top,0px));width:44px;height:44px;padding:10px;border-radius:50%;background:#262626}',
    '#pf-fotos .x svg{display:block;width:24px;height:24px}',
    '#pf-fotos.tec .x:focus{box-shadow:0 0 0 3px #fff}',
    '@media (hover:hover){#pf-fotos .fila:not(.escolheu) .foto:hover{transform:scale(1.04);z-index:1}#pf-fotos .fila:not(.escolheu) .foto:hover::after{border-color:#fff}#pf-fotos .x:hover{background:#3a3a3a}}',
    '@media (min-width:600px){#pf-fotos .in{padding:48px 40px 56px}#pf-fotos .fila{grid-template-columns:repeat(6,1fr);grid-gap:16px}#pf-fotos .x{top:20px;right:20px}}',
    '@media (min-width:1000px){#pf-fotos .in{display:flex;flex-direction:column;justify-content:center;min-height:100vh}#pf-fotos .fila{width:100%}#pf-fotos h1{font-size:36px}#pf-fotos p{margin-bottom:36px;font-size:18px}#pf-fotos .fila{grid-template-columns:repeat(8,1fr)}}',
    /* tela larga e baixa (celular deitado): cabe mais por linha */
    '@media (min-width:600px) and (max-height:500px){#pf-fotos .in{padding-top:20px;padding-bottom:24px}#pf-fotos p{margin:4px 0 16px}#pf-fotos .fila{grid-template-columns:repeat(8,1fr);grid-gap:12px}}',
    /* TV: tudo na mesma tela, sem rolar */
    'html.layout-tv #pf-fotos .in{max-width:none;padding:6vh 5vw}html.layout-tv #pf-fotos h1{font-size:5.4vh}html.layout-tv #pf-fotos p{margin:1vh 0 5vh;font-size:2.7vh}html.layout-tv #pf-fotos .fila{grid-template-columns:repeat(8,1fr);grid-gap:2.4vh;max-width:158vh}',
    '@media (prefers-reduced-motion:reduce){#pf-fotos,#pf-fotos *{animation:none!important;transition:none!important}}'
  ].join('');
  function urlFoto(id) { return BASE.replace(/web\/$/, 'Fotos/') + id; }

  function verFoto() {
    if (!CFG.foto) return;
    var uid = ultimoUsuario, A = window.ApiClient;
    if (FOTO.uid !== uid) { FOTO = { uid: uid, em: 0, dados: null, nova: null }; fecharFotos('navegou'); }
    if (!FOTO.dados && Date.now() - FOTO.em > 15000) {
      FOTO.em = Date.now();
      A.getJSON(A.getUrl('Pobreflix/Fotos')).then(function (r) {
        if (uid !== ultimoUsuario) return;
        FOTO.dados = r; verFoto();
      }).catch(function (e) { console.warn('[pobreflix] fotos', e); });
    }
    if (FOTO.dados && FOTO.dados.Precisa && !document.getElementById('pf-fotos') && !/^#\/video/.test(location.hash)) abrirFotos(true);
    fotoNoTopo();
    montarPerfil();
  }

  /* o topo do Jellyfin guarda a foto com que a pagina abriu ate recarregar: poe a que vale agora */
  function fotoNoTopo() {
    /* na TV e no visual antigo o topo e outro */
    var bt = document.querySelector('.headerUserButton'), f = bt && bt.querySelector('.headerUserButtonRound'), tv = FOTO.nova || !f && FOTO.dados && FOTO.dados.Atual;
    if (bt && tv && !(f && f.style.backgroundImage.indexOf(urlFoto(tv)) > -1)) {
      bt.classList.add('headerUserButtonRound');
      bt.innerHTML = '<div class="headerButton headerButtonRight paper-icon-button-light headerUserButtonRound"></div>';
      bt.firstChild.style.backgroundImage = 'url("' + urlFoto(tv) + '")';
    }
    var av = document.querySelector('header.MuiAppBar-root [aria-controls="app-user-menu"] .MuiAvatar-root');
    if (!av) return;
    var im = av.querySelector('img'), id = FOTO.nova || !im && FOTO.dados && FOTO.dados.Atual;
    if (!id) return;
    if (!im) {
      /* entrou antes de receber a foto: o Jellyfin mostra um boneco no lugar */
      im = document.createElement('img');
      im.className = 'MuiAvatar-img pf-fav'; im.alt = '';
      av.appendChild(im);
    }
    if (im.getAttribute('src') !== urlFoto(id)) im.setAttribute('src', urlFoto(id));
  }

  /* ---------- pagina Perfil: "Editar perfil" ----------
     A pagina do Jellyfin continua por baixo, escondida. Quando o administrador abre o perfil de outra
     pessoa, fica a do Jellyfin. */
  var PERFIL = { uid: null, em: 0, u: null };
  var OLHO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="r" d="M4 20 20 4" stroke-linecap="round"/></svg>';
  var LAPIS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 20.5l1.1-5.2L16.2 3.7a2 2 0 0 1 2.8 0l1.3 1.3a2 2 0 0 1 0 2.8L8.7 19.4zM13.9 6l4.1 4.1M4.6 15.3l4.1 4.1"/></svg>';

  function montarPerfil() {
    var uid = ultimoUsuario, A = window.ApiClient, h = document.documentElement;
    if (!uid || !A) return;
    h.classList.add('pf-editar'); h.classList.toggle('pf-prontas', !!CFG.foto);
    var p = document.getElementById('userProfilePage'), dentro = p && p.firstElementChild;
    if (!dentro) return;
    var limpo = function (s) { return String(s).replace(/-/g, '').toLowerCase(); };
    var de = (/[?&]userId=([^&]+)/i.exec(location.hash) || [])[1] || '', bloco = p.querySelector('.pf-ed');
    if (limpo(de) !== limpo(uid)) { if (bloco) bloco.remove(); p.setAttribute('data-pf-ed', 'outro'); return; }
    if (PERFIL.uid !== uid) PERFIL = { uid: uid, em: 0, u: null, abrirSenha: PERFIL.abrirSenha };
    if (!PERFIL.u) {
      if (Date.now() - PERFIL.em < 5000) return;
      PERFIL.em = Date.now();
      A.getUser(uid).then(function (r) { if (uid === ultimoUsuario) { PERFIL.u = r; montarPerfil(); } })
        .catch(function (e) { console.warn('[pobreflix] perfil', e); p.setAttribute('data-pf-ed', 'outro'); });
      return;
    }
    if (!bloco) {
      bloco = criarPerfil(p, PERFIL.u);
      /* quando a pagina reaparece, o pedido ao servidor garante que "tem senha" e as permissoes estao em dia */
      dentro.appendChild(bloco);
      if (PERFIL.abrirSenha && bloco.querySelector('.senha')) bloco.querySelector('.senha').click();
      PERFIL.abrirSenha = false;
    }
    if (window.PFCT) window.PFCT.conta(bloco);
    p.setAttribute('data-pf-ed', 'meu');
    /* a mesma imagem que o Jellyfin mostra, ou a que acabou de ser escolhida */
    var im = bloco.querySelector('.pf-ed-foto span'), dele = p.querySelector('#image');
    var fundo = FOTO.nova ? 'url("' + urlFoto(FOTO.nova) + '")' : dele ? dele.style.backgroundImage : '';
    if (im.getAttribute('data-f') !== fundo) { im.setAttribute('data-f', fundo); im.style.backgroundImage = fundo; }
    /* sem a sugestao de foto quem troca e o Jellyfin, que nao atualiza a do topo */
    var topo = !CFG.foto && document.querySelector('header.MuiAppBar-root [aria-controls="app-user-menu"] .MuiAvatar-root img'), url = topo && (/^url\(["']?(.*?)["']?\)$/.exec(fundo) || [])[1];
    if (url && im.pfTopo !== undefined && im.pfTopo !== url) topo.setAttribute('src', url);
    if (url) im.pfTopo = url;
    var pode = CFG.foto ? !!(FOTO.dados && FOTO.dados.Pode) : podeMudar(PERFIL.u) && !h.classList.contains('layout-tv');
    var bf = bloco.querySelector('.pf-ed-foto');
    if (bf.disabled === pode) bf.disabled = !pode;
    var tira = bloco.querySelector('.pf-ed-tirar'), apagar = p.querySelector('#btnDeleteImage');
    tira.hidden = CFG.foto || !pode || !apagar || apagar.classList.contains('hide');
    if (h.classList.contains('layout-tv') && !bloco.pfFoco) { bloco.pfFoco = true; focarPerfil(bloco, 0); }
  }
  /* na TV o controle precisa de um ponto de partida; o Jellyfin mexe no foco enquanto abre a pagina, por isso insiste um pouco */
  function focarPerfil(b, n) {
    var a = document.activeElement, livre = !a || a === document.body || (!a.offsetParent && !b.contains(a));
    if (!b.isConnected || n > 12) return;
    if (livre && !document.getElementById('pf-fotos')) {
      var f = b.querySelector('.pf-ed-foto'), alvo = f.disabled ? b.querySelector('.senha') : f;
      if (alvo) alvo.focus();
    }
    setTimeout(function () { focarPerfil(b, n + 1); }, 250);
  }
  /* o administrador pode impedir alguem de mudar o proprio perfil */
  function podeMudar(u) { return !!u.Policy && (u.Policy.IsAdministrator || u.Policy.EnableUserPreferenceAccess); }

  function criarPerfil(p, u) {
    var b = document.createElement('div'), campo = function (n, rot, ac) {
      return '<label class="pf-ed-c" data-c="' + n + '"><small>' + rot + '</small><input type="password" name="' + n + '" autocomplete="' + ac + '" maxlength="128" autocapitalize="off" spellcheck="false"><button type="button" class="olho" aria-label="Mostrar senha">' + OLHO + '</button></label>';
    };
    b.className = 'pf-ed';
    b.innerHTML = '<h1>Editar perfil</h1><div class="pf-ed-l"><div class="pf-ed-f"><button type="button" class="pf-ed-foto" aria-label="Trocar foto"><span></span><i>' + LAPIS + '</i></button><button type="button" class="pf-ed-tirar" hidden>Remover foto</button></div>' +
      '<div class="pf-ed-d">' + (podeMudar(u) && !(window.PFCT && window.PFCT.infantil()) ? '<button type="button" class="pf-ed-c nome pode"><span><small>Nome do perfil</small><b>' + esc(u.Name) + '</b></span><span class="tr"><em>Trocar nome</em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></span></button>' +
        '<form class="fnome" hidden novalidate><label class="pf-ed-c"><small>Nome do perfil</small><input type="text" name="nome" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false"></label><p class="nm" role="status"></p><p class="usr">Este também é o seu usuário. Para entrar com senha, use o nome novo.</p><p class="erro" role="alert"></p><div class="bts"><button type="submit" class="ok">Salvar</button><button type="button" class="nao">Cancelar</button></div></form>' :
        '<div class="pf-ed-c nome"><small>Nome do perfil</small><b>' + esc(u.Name) + '</b></div>') +
      (podeMudar(u) ? '<button type="button" class="pf-ed-c senha"><span><small>Senha</small><b></b></span><span class="tr"><em></em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></span></button>' +
        '<form class="fsenha" hidden novalidate><input type="text" name="username" autocomplete="username" value="' + esc(u.Name) + '" tabindex="-1" aria-hidden="true" readonly hidden>' +
        campo('atual', 'Senha atual', 'current-password') + campo('nova', 'Nova senha', 'new-password') + campo('de-novo', 'Confirmar nova senha', 'new-password') +
        '<p class="erro" role="alert"></p><div class="bts"><button type="submit" class="ok">Salvar</button><button type="button" class="nao">Cancelar</button></div></form>' : '') +
      '<p class="feito" role="status"></p></div></div>';
    b.querySelector('.pf-ed-foto').onclick = function () {
      if (CFG.foto) abrirFotos(false);
      else { var env = p.querySelector('#uploadImage'); if (env) { env.value = ''; env.click(); } }
    };
    b.querySelector('.pf-ed-tirar').onclick = function () { var x = p.querySelector('#btnDeleteImage'); if (x) x.click(); };
    ligarNome(b, u);
    var linha = b.querySelector('.senha'), form = b.querySelector('.fsenha');
    if (!form) return b;
    var erro = form.querySelector('.erro'), feito = b.querySelector('.feito'), ok = form.querySelector('.ok'), c = form.elements, salvando = false;
    function resumo() {
      var tem = u.HasConfiguredPassword !== false && u.HasPassword !== false;
      linha.querySelector('b').textContent = tem ? '••••••••' : 'Sem senha';
      linha.querySelector('b').className = tem ? 'pts' : '';
      linha.querySelector('em').textContent = tem ? 'Trocar senha' : 'Criar senha';
      form.querySelector('[data-c="atual"]').hidden = !tem;
      return tem;
    }
    function falha(t, onde) {
      erro.textContent = t;
      form.querySelectorAll('.pf-ed-c').forEach(function (x) { x.classList.toggle('mal', !!onde && x.getAttribute('data-c') === onde); });
      if (onde) c[onde].focus();
    }
    function fechar(foco) {
      form.reset(); falha('');
      form.querySelectorAll('.olho.sim').forEach(function (o) { o.click(); });
      form.hidden = true; linha.hidden = false;
      if (foco) linha.focus();
    }
    resumo();
    linha.onclick = function () {
      feito.textContent = ''; linha.hidden = true; form.hidden = false;
      c[resumo() ? 'atual' : 'nova'].focus();
    };
    form.querySelector('.nao').onclick = function () { if (!salvando) fechar(true); };
    form.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !salvando) { e.stopPropagation(); fechar(true); } });
    form.addEventListener('input', function () { if (erro.textContent) falha(''); });
    form.querySelectorAll('.olho').forEach(function (o) {
      o.onclick = function (e) {
        e.preventDefault();
        var sim = o.classList.toggle('sim');
        o.previousElementSibling.type = sim ? 'text' : 'password';
        o.setAttribute('aria-label', sim ? 'Esconder senha' : 'Mostrar senha');
      };
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (salvando) return;
      var tem = resumo(), nova = c.nova.value, uid = ultimoUsuario;
      /* sem a senha atual o servidor decide: ha contas antigas sem senha nenhuma */
      if (nova.length < 6) return falha('A nova senha precisa ter pelo menos 6 caracteres.', 'nova');
      if (nova !== c['de-novo'].value) return falha('As senhas não são iguais.', 'de-novo');
      salvando = true; ok.disabled = true; ok.textContent = 'Salvando…'; falha('');
      Promise.resolve(window.ApiClient.updateUserPassword(uid, tem ? c.atual.value : '', nova)).then(function () {
        u.HasConfiguredPassword = u.HasPassword = true;
        resumo(); fechar(true);
        feito.textContent = tem ? 'Senha alterada. Nos outros aparelhos, entre com a senha nova.' : 'Senha criada.';
      }).catch(function (x) {
        console.warn('[pobreflix] senha', x && x.status);
        if (tem && x && (x.status === 401 || x.status === 403)) falha(c.atual.value ? 'A senha atual não está certa.' : 'Digite a senha atual.', 'atual');
        else falha('Não foi possível salvar. Tente de novo.');
      }).then(function () { salvando = false; ok.disabled = false; ok.textContent = 'Salvar'; });
    });
    return b;
  }
  /* "Nome valido" ou "Nome invalido" enquanto a pessoa digita; o servidor decide e nao diz o motivo.
     Usado aqui e na tela de criar conta. */
  function nomeServe(inp, msg, deAgora) {
    var vez = 0, relogio = 0, ruim = false;
    function valor() { return inp.value.trim().replace(/\s+/g, ' '); }
    function por(r) {
      ruim = r === 'invalido';
      msg.textContent = ruim ? 'Nome inválido' : r === 'ok' ? 'Nome válido' : '';
      [msg, inp, inp.parentNode].forEach(function (e) { e.classList.toggle('bom', r === 'ok'); e.classList.toggle('mal', ruim); });
      if (ruim) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
    }
    inp.addEventListener('input', function () {
      var v = ++vez; clearTimeout(relogio); por('');
      relogio = setTimeout(function () {
        var n = valor(), A = window.ApiClient;
        if (v !== vez || !n || deAgora && n === deAgora()) return;
        if (n.length < 3 || n.length > 16) { por('invalido'); return; }
        A.ajax({ type: 'POST', url: A.getUrl('Pobreflix/Contas/NomeServe'), contentType: 'application/json', data: JSON.stringify({ Nome: n }), dataType: 'json' })
          .then(function (r) { if (v === vez) por(r.Resultado); }, function () { /* sem resposta: vale a conferencia ao enviar */ });
      }, 500);
    });
    return {
      valor: valor,
      ruim: function () { var n = valor(); return ruim || n.length < 3 || n.length > 16; },
      nao: function () { vez++; clearTimeout(relogio); por('invalido'); inp.focus(); },
      limpar: function () { vez++; clearTimeout(relogio); por(''); }
    };
  }
  function ligarNome(b, u) {
    var linha = b.querySelector('.nome.pode'), form = b.querySelector('.fnome'), feito = b.querySelector('.feito'), salvando = false;
    if (!linha) return;
    var inp = form.elements.nome, erro = form.querySelector('.erro'), ok = form.querySelector('.ok'), mostra = linha.querySelector('b');
    var serve = nomeServe(inp, form.querySelector('.nm'), function () { return mostra.textContent; });
    function fechar() { serve.limpar(); erro.textContent = ''; form.hidden = true; linha.hidden = false; linha.focus(); }
    linha.onclick = function () { feito.textContent = ''; serve.limpar(); inp.value = mostra.textContent; linha.hidden = true; form.hidden = false; inp.focus(); inp.select(); };
    form.querySelector('.nao').onclick = function () { if (!salvando) fechar(); };
    form.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !salvando) { e.stopPropagation(); fechar(); } });
    form.addEventListener('input', function () { erro.textContent = ''; });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (salvando) return;
      var n = serve.valor(), A = window.ApiClient;
      if (n === mostra.textContent) { fechar(); return; }
      if (serve.ruim()) { serve.nao(); return; }
      salvando = true; ok.disabled = true; ok.textContent = 'Salvando…';
      A.ajax({ type: 'POST', url: A.getUrl('Pobreflix/Contas/Nome'), contentType: 'application/json', data: JSON.stringify({ Nome: n }), dataType: 'json' }).then(function (r) {
        if (r.Resultado === 'invalido' || r.Resultado === 'nome') { serve.nao(); return; }
        if (r.Resultado !== 'ok') { erro.textContent = 'Não foi possível salvar. Tente de novo.'; return; }
        u.Name = n; mostra.textContent = n;
        var us = b.querySelector('.fsenha [name="username"]'); if (us) us.value = n;
        if (window.PFCT) window.PFCT.renomear(n);
        fechar(); feito.textContent = 'Nome alterado.';
      }).catch(function (x) { console.warn('[pobreflix] nome', x && x.status); erro.textContent = 'Não foi possível salvar. Tente de novo.'; })
        .then(function () { salvando = false; ok.disabled = false; ok.textContent = 'Salvar'; });
    });
  }
  /* a pagina do Jellyfin nao pode aparecer antes da nossa */
  window.addEventListener('hashchange', function () {
    if (/^#\/userprofile/i.test(location.hash)) [30, 100, 200, 350].forEach(function (ms) { setTimeout(montarPerfil, ms); });
    else if (PERFIL.u) { PERFIL.u = null; PERFIL.em = 0; }
  });
  function abrirFotos(obrigatoria) {
    if (document.getElementById('pf-fotos') || !FOTO.dados) return;
    if (!document.getElementById('pf-fotos-css')) {
      var st = document.createElement('style');
      st.id = 'pf-fotos-css'; st.textContent = CSS_FOTO; document.head.appendChild(st);
    }
    var t = document.createElement('div'), atual = obrigatoria ? null : FOTO.dados.Atual;
    t.id = 'pf-fotos'; t.tabIndex = -1; t.setAttribute('role', 'dialog'); t.setAttribute('aria-modal', 'true'); t.setAttribute('aria-labelledby', 'pf-fotos-t');
    if (obrigatoria) t.setAttribute('data-obrigatoria', '');
    t.innerHTML = (obrigatoria ? '' : '<button type="button" class="x" aria-label="Fechar">' + ICO_X + '</button>') +
      '<div class="in"><h1 id="pf-fotos-t">Escolha sua foto</h1><p role="status">Você pode trocar quando quiser.</p><div class="fila">' +
      FOTO.dados.Lista.map(function (f) {
        return '<button type="button" class="foto' + (f.Id === atual ? ' sim' : '') + '" data-f="' + esc(f.Id) + '" aria-label="' + esc(f.Nome) + '"' + (f.Id === atual ? ' aria-pressed="true"' : '') + '><img alt="" draggable="false" src="' + urlFoto(f.Id) + '">' +
          '<i><svg viewBox="0 0 16 16"><path d="M2 8.5 6 12.5 14 4" fill="none" stroke="#141414" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></i></button>';
      }).join('') + '</div></div>';
    t.addEventListener('click', function (e) {
      if (e.target.closest('.x')) { fecharFotos(); return; }
      var b = e.target.closest('.foto');
      if (b) escolherFoto(t, b);
    });
    document.body.appendChild(t);
    document.documentElement.classList.add('pf-escolhendo');
    if (!obrigatoria) try { history.pushState(history.state, '', location.href); fotoHist = true; } catch (e) { /* sem passo no historico */ }
    /* na TV o controle precisa de um ponto de partida; nos outros, so quando usarem o teclado */
    if (document.documentElement.classList.contains('layout-tv')) focarFoto(t, t.querySelector('.foto.sim') || t.querySelector('.foto'));
    else t.focus({ preventScroll: true });
  }

  function focarFoto(t, b) {
    t.classList.add('tec');
    b.focus();
    if (b.scrollIntoView && b.classList.contains('foto')) { var r = b.getBoundingClientRect(); if (r.top < 60 || r.bottom > t.clientHeight - 20) t.scrollTop += r.top - (t.clientHeight - r.height) / 2; }
  }

  function escolherFoto(t, b) {
    var fila = t.querySelector('.fila'), aviso = t.querySelector('p'), id = b.getAttribute('data-f'), A = window.ApiClient, uid = ultimoUsuario;
    if (fila.classList.contains('escolheu')) return;
    var antes = fila.querySelector('.sim'), comecou = Date.now();
    if (antes) antes.classList.remove('sim');
    b.classList.add('sim'); fila.classList.add('escolheu');
    A.ajax({ type: 'POST', url: A.getUrl('Pobreflix/Fotos/' + id) }).then(function () {
      if (uid !== ultimoUsuario) return;
      FOTO.dados.Precisa = false; FOTO.dados.Atual = id; FOTO.nova = id;
      verFoto();
      setTimeout(function () { fecharFotos(); }, Math.max(0, 900 - (Date.now() - comecou)));
    }).catch(function (e) {
      console.warn('[pobreflix] foto', e);
      b.classList.remove('sim'); fila.classList.remove('escolheu');
      if (antes) antes.classList.add('sim');
      aviso.className = 'erro'; aviso.textContent = 'Não foi possível salvar. Tente de novo.';
    });
  }

  function fecharFotos(modo) {
    var t = document.getElementById('pf-fotos');
    if (fotoHist) { fotoHist = false; if (!modo) { esperandoPop = function () {}; history.back(); } }
    if (!t) return;
    t.id = ''; t.remove();
    document.documentElement.classList.remove('pf-escolhendo');
  }

  /* setas, OK e Voltar: tambem os codigos dos controles de TV. Nada passa para a pagina de tras */
  function teclaFotos(e) {
    var t = document.getElementById('pf-fotos');
    if (!t || e.ctrlKey || e.altKey || e.metaKey) return false;
    var k = { 37: 'e', 38: 'c', 39: 'd', 40: 'b', 27: 'v', 461: 'v', 10009: 'v', 9: 't', 13: 'o', 32: 'o' }[e.keyCode];
    if (e.key === 'GoBack' || e.key === 'BrowserBack') k = 'v';
    if (!k) return false;
    e.stopPropagation();
    if (k === 'o') { if (!t.contains(document.activeElement)) { e.preventDefault(); focarFoto(t, t.querySelector('.foto')); } return true; }
    e.preventDefault();
    if (k === 'v') { if (!t.hasAttribute('data-obrigatoria')) fecharFotos(); return true; }
    var fotos = Array.prototype.slice.call(t.querySelectorAll('.foto')), x = t.querySelector('.x'), at = document.activeElement, i = fotos.indexOf(at);
    if (k === 't') {
      var todos = x ? [x].concat(fotos) : fotos, n = todos.indexOf(at);
      focarFoto(t, todos[n < 0 ? 0 : (n + (e.shiftKey ? todos.length - 1 : 1)) % todos.length]);
      return true;
    }
    if (i < 0) { focarFoto(t, t.querySelector('.foto.sim') || fotos[0]); return true; }
    var col = 1;
    while (col < fotos.length && fotos[col].offsetTop === fotos[0].offsetTop) col++;
    if (k === 'c' && i < col && x) { focarFoto(t, x); return true; }
    var para = i + { e: -1, d: 1, c: -col, b: col }[k];
    if (fotos[para]) focarFoto(t, fotos[para]);
    return true;
  }

  /* ---------- Apoie: o Pix de quem cuida do servidor ----------
     A chave so vem do servidor para quem ja entrou. O QR e para quem ve em outra tela; no
     proprio celular, o botao copia o codigo para colar no aplicativo do banco. */
  var apoioHist = false, apoioDe = null;
  var CSS_APOIO = [
    '#pf-apoio{position:fixed;top:0;right:0;bottom:0;left:0;z-index:1500;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(0,0,0,.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#fff;font-family:"Helvetica Neue",Helvetica,Arial,"Segoe UI",Roboto,sans-serif;outline:0;animation:pf-apoio .2s;--w:min(1040px,calc(100vw - 48px),calc((100vh - 72px) * 2));--u:calc(var(--w) / 100)}',
    '@keyframes pf-apoio{from{opacity:0}}',
    '#pf-apoio *{box-sizing:border-box}',
    '#pf-apoio button{margin:0;border:0;color:inherit;font-family:inherit;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent}',
    '#pf-apoio .x{position:fixed;top:calc(20px + env(safe-area-inset-top,0px));right:20px;width:44px;height:44px;padding:10px;border-radius:50%;background:rgba(60,60,60,.85)}',
    '#pf-apoio .x svg{display:block;width:24px;height:24px}',
    '#pf-apoio.tec .x:focus,#pf-apoio.tec .cp:focus{box-shadow:0 0 0 3px #141414,0 0 0 6px #fff}',
    '#pf-apoio .ct{display:flex;align-items:center;gap:calc(var(--u) * 6.875);width:var(--w);min-height:calc(var(--u) * 50);padding:0 calc(var(--u) * 6.875);border-radius:16px;background:radial-gradient(calc(var(--u) * 56) calc(var(--u) * 44) at 22% 50%,rgba(229,9,20,.3),rgba(229,9,20,0) 70%),#141414;box-shadow:0 0 0 1px rgba(255,255,255,.12),0 30px 90px rgba(0,0,0,.8)}',
    '#pf-apoio .qr{flex:none;width:calc(var(--u) * 32.5);padding:calc(var(--u) * 2.75);padding-bottom:calc(var(--u) * 1.9);border-radius:calc(var(--u) * 1.75);background:#fff;color:#141414;text-align:center}',
    '#pf-apoio .qr div{position:relative;width:100%;height:0;padding-bottom:100%}',
    '#pf-apoio .qr svg,#pf-apoio .qr img{position:absolute;top:0;left:0;display:block;width:100%;height:100%}',
    '#pf-apoio .qr img{top:50%;left:50%;transform:translate(-50%,-50%);border-radius:18%;object-fit:contain}',
    '#pf-apoio .qr p{margin:calc(var(--u) * 1.6) 0 0;font-size:calc(var(--u) * 1.625);line-height:1.2;font-weight:700}',
    '#pf-apoio .tx{flex:1;min-width:0}',
    '#pf-apoio .lg{display:block;max-width:calc(var(--u) * 20.6);max-height:calc(var(--u) * 9);margin-bottom:calc(var(--u) * 3.25);object-fit:contain;object-position:left center}',
    '#pf-apoio strong.lg{max-width:100%;color:#e3262f;font-size:calc(var(--u) * 3.6);line-height:1.2;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '#pf-apoio h1{margin:0 0 calc(var(--u) * 1.625);font-size:calc(var(--u) * 5.75);line-height:1.04;font-weight:700;letter-spacing:-.025em}',
    '#pf-apoio .s{margin:0;font-size:calc(var(--u) * 2.3125);line-height:1.35;color:#d2d2d2;overflow-wrap:anywhere}',
    '#pf-apoio .f{display:flex;align-items:center;gap:calc(var(--u) * .75);margin-top:calc(var(--u) * 3.375);font-size:calc(var(--u) * 1.75);font-weight:700}',
    '#pf-apoio .f img{display:block;width:calc(var(--u) * 4.5);height:calc(var(--u) * 4.5);border-radius:16%}',
    '#pf-apoio .f span{margin-left:calc(var(--u) * .9)}',
    '#pf-apoio .cp{display:none;flex:none;width:min(var(--w),400px);min-height:48px;padding:0 16px;border-radius:4px;background:#fff;color:#141414;font-size:17px;font-weight:700}',
    '#pf-apoio .cd{width:min(var(--w),400px);max-height:96px;padding:10px 12px;border-radius:4px;background:#262626;overflow:auto;font-size:13px;line-height:18px;overflow-wrap:anywhere;-webkit-user-select:all;user-select:all}',
    /* telas de toque: quem esta no proprio celular nao tem como apontar a camera para ele */
    '@media (hover:none){html:not(.layout-tv) #pf-apoio{--w:min(1040px,calc(100vw - 48px),calc((100vh - 112px) * 2))}html:not(.layout-tv) #pf-apoio .cp{display:block}}',
    '@media (max-width:599.95px) and (orientation:portrait){html:not(.layout-tv) #pf-apoio{--w:min(400px,calc(100vw - 32px),calc((100vh - 190px) / 1.31))}#pf-apoio .x{top:calc(12px + env(safe-area-inset-top,0px));right:12px}',
    '#pf-apoio .ct{flex-direction:column;gap:calc(var(--u) * 5.5);padding:calc(var(--u) * 7.5) calc(var(--u) * 6.5);text-align:center;background:radial-gradient(calc(var(--u) * 95) calc(var(--u) * 80) at 50% 62%,rgba(229,9,20,.32),rgba(229,9,20,0) 72%),#141414}',
    '#pf-apoio .tx{display:contents}#pf-apoio .lg{order:1;max-width:calc(var(--u) * 36);max-height:calc(var(--u) * 14);margin:0;object-position:center}#pf-apoio strong.lg{font-size:calc(var(--u) * 6.4);max-width:100%}',
    '#pf-apoio h1{order:2;margin:0;font-size:calc(var(--u) * 8.75)}#pf-apoio .s{order:3;margin-top:calc(var(--u) * -3.2);font-size:calc(var(--u) * 4.25)}',
    '#pf-apoio .qr{order:4;width:calc(var(--u) * 60);padding:calc(var(--u) * 4.75);border-radius:calc(var(--u) * 3.25)}#pf-apoio .qr p{display:none}',
    '#pf-apoio .f{order:5;gap:calc(var(--u) * 1.5);margin:0;font-size:calc(var(--u) * 3.75)}#pf-apoio .f img{width:calc(var(--u) * 8.5);height:calc(var(--u) * 8.5)}#pf-apoio .f span{margin-left:calc(var(--u) * 1.5)}}',
    'html.layout-tv #pf-apoio{--w:min(82vw,calc(82vh * 2))}',
    '@media (prefers-reduced-motion:reduce){#pf-apoio{animation:none}}'
  ].join('\n');

  function abrirApoio() {
    if (document.getElementById('pf-apoio')) return;
    if (!document.getElementById('pf-apoio-css')) {
      var st = document.createElement('style');
      st.id = 'pf-apoio-css'; st.textContent = CSS_APOIO; document.head.appendChild(st);
    }
    var t = document.createElement('div'), codigo = '';
    apoioDe = document.activeElement;
    t.id = 'pf-apoio'; t.tabIndex = -1; t.setAttribute('role', 'dialog'); t.setAttribute('aria-modal', 'true'); t.setAttribute('aria-labelledby', 'pf-apoio-t');
    t.innerHTML = '<button type="button" class="x" aria-label="Fechar">' + ICO_X + '</button><div class="ct"><div class="qr"><div></div><p>Aponte a câmera do celular</p></div><div class="tx">' +
      (CFG.logo ? '<img class="lg" alt="' + esc(CFG.nome) + '" src="' + pecaMarca('logo') + '">' : '<strong class="lg">' + esc(CFG.nome) + '</strong>') +
      '<h1 id="pf-apoio-t">Gostou do projeto?</h1><p class="s" role="status">Ajude o ' + esc(CFG.nome) + ' a se manter e a ganhar novidades. Qualquer valor faz diferença.</p>' +
      '<div class="f">' + ['apaixonado', 'sorrisao', 'oculos-3d'].map(function (f) { return '<img alt="" src="' + urlFoto(f) + '">'; }).join('') + '<span>Obrigado pelo apoio!</span></div></div></div>' +
      '<button type="button" class="cp" disabled>Copiar código Pix</button>';
    var bt = t.querySelector('.cp');
    t.addEventListener('click', function (e) { if (e.target === t || e.target.closest('.x')) fecharApoio(); });
    bt.onclick = function () {
      copiarTexto(codigo, t).then(function () { bt.textContent = 'Copiado. Cole no app do banco'; }, function () {
        /* sem permissao para copiar: mostra o codigo para a pessoa selecionar */
        if (t.querySelector('.cd')) return;
        var c = document.createElement('div'); c.className = 'cd'; c.textContent = codigo; bt.after(c);
        bt.textContent = 'Segure o código para copiar';
      });
    };
    document.body.appendChild(t);
    document.documentElement.classList.add('pf-escolhendo');
    try { history.pushState(history.state, '', location.href); apoioHist = true; } catch (e) { /* sem passo no historico */ }
    if (document.documentElement.classList.contains('layout-tv')) { t.classList.add('tec'); t.querySelector('.x').focus(); } else t.focus({ preventScroll: true });
    window.ApiClient.getJSON(window.ApiClient.getUrl('Pobreflix/Apoio')).then(function (r) {
      codigo = r.Codigo; bt.disabled = false;
      t.querySelector('.qr div').innerHTML = '<svg viewBox="0 0 ' + r.Lado + ' ' + r.Lado + '" role="img" aria-label="QR code do Pix"><path shape-rendering="crispEdges" fill="#141414" d="' + esc(r.Traco) + '"/></svg>' +
        (r.Miolo ? '<img alt="" src="' + pecaMarca('icone-180') + '" style="width:' + ((r.Miolo - 1.6) / r.Lado * 100).toFixed(2) + '%;height:' + ((r.Miolo - 1.6) / r.Lado * 100).toFixed(2) + '%">' : '');
    }).catch(function (e) {
      console.warn('[pobreflix] apoio', e);
      t.querySelector('.s').textContent = 'Não foi possível abrir o Pix agora. Tente de novo mais tarde.';
    });
  }

  function copiarTexto(s, onde) {
    var antigo = function () {
      var a = document.createElement('textarea');
      a.value = s; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      onde.appendChild(a); a.select(); a.setSelectionRange(0, s.length);
      var foi = false;
      try { foi = document.execCommand('copy'); } catch (e) { /* tratado abaixo */ }
      a.remove();
      if (!foi) throw new Error('sem copia');
    };
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(s).catch(antigo) : new Promise(function (ok) { antigo(); ok(); });
  }

  function fecharApoio(modo) {
    var t = document.getElementById('pf-apoio');
    if (apoioHist) { apoioHist = false; if (!modo) { esperandoPop = function () {}; history.back(); } }
    if (!t) return;
    t.id = ''; t.remove();
    document.documentElement.classList.remove('pf-escolhendo');
    if (modo !== 'navegou' && apoioDe && apoioDe.isConnected) apoioDe.focus({ preventScroll: true });
    apoioDe = null;
  }

  function teclaApoio(e) {
    var t = document.getElementById('pf-apoio');
    if (!t || e.ctrlKey || e.altKey || e.metaKey) return false;
    var voltar = /^(27|461|10009)$/.test(e.keyCode) || e.key === 'GoBack' || e.key === 'BrowserBack', andar = /^(9|37|38|39|40)$/.test(e.keyCode), ok = e.keyCode === 13 || e.keyCode === 32;
    if (!voltar && !andar && !ok) return false;
    e.stopPropagation();
    if (ok && t.contains(document.activeElement) && document.activeElement !== t) return true;
    e.preventDefault();
    if (voltar) { fecharApoio(); return true; }
    var b = [].slice.call(t.querySelectorAll('button')).filter(function (x) { return x.offsetWidth && !x.disabled; });
    t.classList.add('tec');
    b[(b.indexOf(document.activeElement) + 1) % b.length].focus();
    return true;
  }

  /* ultimo item: no Mais do celular e na barra do computador */
  function montarApoio() {
    if (!CFG.apoio) return;
    var clicar = function (e) {
      e.preventDefault(); e.stopPropagation();
      var m = document.getElementById('pf-mob'); if (m) m.classList.remove('open');
      abrirApoio();
    };
    var menu = document.querySelector('#pf-mob .pf-menu');
    if (menu && !menu.querySelector('.pf-map')) {
      var a = document.createElement('a');
      a.className = 'pf-map' + (PEDIDOS ? '' : ' pf-mped'); a.href = '#'; a.setAttribute('role', 'menuitem'); a.textContent = 'Apoie'; a.onclick = clicar;
      menu.appendChild(a);
    }
    var stk = document.querySelector('header.MuiAppBar-root .MuiToolbar-root .MuiStack-root');
    if (!stk || stk.querySelector(':scope > .pf-apo')) return;
    var itens = [].slice.call(stk.querySelectorAll(':scope > a')), ult = itens[itens.length - 1];
    if (!ult || itens.length < 2) return;
    var d = document.createElement('a');
    d.className = ult.className.replace(/\bMui-selected\b|\bMui-focusVisible\b|\bpf-ped\b/g, '') + ' pf-apo';
    d.href = '#'; d.textContent = 'Apoie'; d.onclick = clicar;
    stk.appendChild(d);
  }

  /* ---------- Conta: as paginas de configuracao com menu lateral e cartoes ----------
     Os campos continuam sendo os do Jellyfin, e e ele quem salva; aqui entram o menu e os titulos. A
     lista de links do Jellyfin (mypreferencesmenu) leva direto ao Perfil. Quando o administrador abre as de outra pessoa,
     e na TV, ficam as do Jellyfin. */
  function icoCt(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var CT_VOLTA = icoCt('<path d="M20.5 12h-17M10 5.5 3.5 12l6.5 6.5"/>');
  var CT_ICO = {
    grupos: '<circle cx="8.6" cy="8" r="3.6"/><path d="M1.8 20v-1.2a4.6 4.6 0 0 1 4.6-4.6h4.4a4.6 4.6 0 0 1 4.6 4.6V20zM15.2 4.7a3.6 3.6 0 0 1 0 6.6M18.2 14.7a4.6 4.6 0 0 1 4 4.5V20h-3.4"/>',
    transmitir: '<path d="M2.5 8.5V6a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H14M2.5 12.2a7.8 7.8 0 0 1 7.8 7.8M2.5 16.2A3.8 3.8 0 0 1 6.3 20M2.6 19.9h.01"/>'
  };
  /* r: endereco; s: o que so existe naquela pagina */
  var CT = [
    { r: 'userprofile', s: '#userProfilePage', n: 'Perfil', i: '<circle cx="12" cy="7.5" r="4.5"/><path d="M4 21v-1a5.5 5.5 0 0 1 5.5-5.5h5A5.5 5.5 0 0 1 20 20v1z"/>' },
    { r: 'mypreferencesplayback', s: '#languagePreferencesPage', n: 'Reprodução', i: '<circle cx="12" cy="12" r="9.5"/><path d="M10 8.2v7.6l6-3.8z"/>' },
    { r: 'mypreferencessubtitles', s: '.subtitlesettings', n: 'Legendas', i: '<rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="M6 12h3.5M12.5 12H18M6 15.5h6M15 15.5h3"/>' },
    { r: 'mypreferencesdisplay', s: '#displayPreferencesPage', n: 'Exibição', i: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>' },
    { r: 'mypreferenceshome', s: '.homeScreenSettingsContainer', n: 'Tela inicial', i: '<rect x="3" y="4" width="18" height="6.5" rx="1.5"/><path d="M3 14.5h18M3 19h18"/>' },
    { r: 'mypreferencescontrols', s: '#controlsPreferencesPage', n: 'Controles', i: '<path d="M7 7h10a5 5 0 0 1 4.9 6l-.7 3.4a2.4 2.4 0 0 1-4.3.9L15.300 15H8.700l-1.600 2.300a2.400 2.400 0 0 1-4.300-.9L2.100 13A5 5 0 0 1 7 7zM7.500 9.500v3M6 11h3M15.500 10.200h.01M17.500 12h.01"/>' },
    { r: 'quickconnect', s: '#quickConnectPreferencesPage', n: 'Conexão rápida', i: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12.800 7.500 10 12h4l-2.800 4.500"/>' }
  ];
  var CT_LISTA = {}, ctRapida = null;
  function ctLink(r) { return '#/' + r + '?userId=' + encodeURIComponent(ultimoUsuario); }
  function ctRota() {
    var m = /^#\/(\w+)/.exec(location.hash), r = m && m[1].toLowerCase(), it = r === 'mypreferencesmenu' ? CT_LISTA : m && CT.filter(function (x) { return x.r === r; })[0];
    if (!it || !ultimoUsuario || ehTv()) return null;
    var limpo = function (s) { return String(s).replace(/-/g, '').toLowerCase(); }, de = (/[?&]userId=([^&]+)/i.exec(location.hash) || [])[1];
    return !de || limpo(de) === limpo(ultimoUsuario) ? it : null;
  }
  function montarConta() {
    var it = ctRota(), h = document.documentElement;
    h.classList.toggle('pf-conta', !!it);
    if (!it) return;
    if (it === CT_LISTA) { location.replace(ctLink('userprofile')); return; }
    if (ctRapida === null) {
      ctRapida = false;
      window.ApiClient.getJSON(window.ApiClient.getUrl('QuickConnect/Enabled')).then(function (r) { ctRapida = r === true; h.classList.toggle('pf-ct-rapida', ctRapida); }).catch(function () { /* sem conexao rapida */ });
    }
    var pg = [].filter.call(document.querySelectorAll('.page:not(.hide)'), function (p) { return p.matches(it.s) || p.querySelector(it.s); })[0];
    if (!pg) return;
    if (!pg.classList.contains('pf-ct')) {
      var nav = document.createElement('nav');
      nav.className = 'pf-ct-nav'; nav.setAttribute('aria-label', 'Conta');
      nav.innerHTML = '<a class="volta" href="#/home">' + CT_VOLTA + '<span>Voltar ao ' + esc(CFG.nome) + '</span></a>' +
        '<div class="its">' + CT.map(function (x) { return '<a href="' + ctLink(x.r) + '" class="' + (x === it ? 'on' : '') + (x.r === 'quickconnect' ? ' rap' : '') + '"' + (x === it ? ' aria-current="page"' : '') + '>' + icoCt(x.i) + '<span>' + x.n + '</span></a>'; }).join('') + '</div>';
      var t = document.createElement('h1');
      t.className = 'pf-ct-t'; t.textContent = it.n;
      pg.appendChild(nav); pg.appendChild(t);
      pg.classList.add('pf-ct');
      /* no celular os itens ficam numa faixa que rola de lado: mostra o atual */
      var its = nav.querySelector('.its'), on = its.querySelector('.on');
      its.scrollLeft = on.offsetLeft - (its.clientWidth - on.offsetWidth) / 2;
    }
    arrumarTextos(pg, it);
  }
  /* o formulario do Jellyfin chega depois da pagina, e alguns nomes dele sao traducoes ao pe da letra */
  var CT_NOMES = { 'Ainda procurando prompt': 'Perguntar se ainda estou assistindo', 'Ações de Segmento de Mídia': 'Partes que podem ser puladas', 'Abertura Segmentos': 'Abertura', 'Prévia Segmentos': 'Prévia do próximo episódio', 'Resumo Segmentos': 'Resumo do episódio anterior',
    'Comercial Segmentos': 'Comerciais', 'Créditos Segmentos': 'Créditos finais', 'Intensidade do texto': 'Espessura do texto', 'Configurações de Áudio': 'Áudio', 'Qualidade do Vídeo': 'Qualidade do vídeo', 'Aparência da Legenda': 'Aparência da legenda' };
  function arrumarTextos(pg, it) {
    pg.querySelectorAll('form :is(h2, h3, .selectLabel):not([data-pf-n])').forEach(function (e) {
      var t = e.textContent.trim();
      if (!t || e.children.length) return;
      e.setAttribute('data-pf-n', '');
      if (CT_NOMES[t]) e.textContent = CT_NOMES[t];
      /* a primeira parte com o mesmo nome da pagina: o titulo ja diz */
      if (e.tagName === 'H2' && (t === it.n || t === 'Início' && it.r === 'mypreferenceshome') && e.parentElement.matches('form > .verticalSection:first-child')) e.parentElement.classList.add('pf-ct-igual');
    });
  }
  /* a pagina do Jellyfin nao pode aparecer antes da nossa */
  function verConta() {
    var it = ctRota();
    document.documentElement.classList.toggle('pf-conta', !!it);
    if (it) [0, 30, 80, 150, 250, 400].forEach(function (ms) { setTimeout(montarConta, ms); });
  }
  window.addEventListener('hashchange', verConta);

  /* itens nossos no menu do usuario, logo depois de Perfil (ou do item dado) */
  function itemMenu(classe, icone, texto, endereco, fazer, depois) {
    var m = document.querySelector('#app-user-menu ul[role="menu"]');
    if (!m) return null;
    var it = m.querySelector('.' + classe);
    if (it) return it;
    var igual = m.querySelector('.pf-fom') || m.querySelector('a[role="menuitem"]') || m.querySelector('[role="menuitem"]');
    if (!igual) return null;
    it = document.createElement('a');
    it.className = igual.className.replace(/\bMui-(selected|focusVisible)\b|\bpf-\w+/g, '') + ' pf-acm ' + classe;
    it.setAttribute('role', 'menuitem'); it.tabIndex = -1; it.href = endereco || '#';
    it.innerHTML = '<span class="pf-aci"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icone + '</svg></span><span>' + texto + '</span><b></b>';
    it.onclick = function (e) {
      var f = document.querySelector('#app-user-menu .MuiBackdrop-root');
      if (fazer) e.preventDefault();
      if (f) f.click();
      if (fazer) fazer();
    };
    (depois || igual).after(it);
    return it;
  }
  /* Grupos e Transmitir: os botoes do topo ficam escondidos e abrem daqui */
  function itensDoTopo() {
    var m = document.querySelector('#app-user-menu ul[role="menu"]'), aj = m && m.querySelector('[data-testid="SettingsIcon"]');
    if (!aj) return;
    aj = aj.closest('[role="menuitem"]');
    var tx = aj.querySelector('.MuiListItemText-primary');
    if (tx && tx.textContent !== 'Conta') tx.textContent = 'Conta';
    OPCOES.slice().reverse().forEach(function (o) {
      var orig = botaoOriginal(o.alvo), it = m.querySelector('.' + o.classe);
      if (!orig) { if (it) it.remove(); return; }
      it = itemMenu(o.classe, CT_ICO[o.ico], o.nome, '', function () { setTimeout(function () { abrirDoTopo(o.alvo); }, 260); }, aj);
      if (!it) return;
      /* em grupo, ou transmitindo para outro aparelho */
      var t = orig.querySelector('.MuiBadge-dot:not(.MuiBadge-invisible), [data-testid="CastConnectedIcon"]') ? 'Ligado' : '';
      if (it.lastChild.textContent !== t) it.lastChild.textContent = t;
    });
  }
  /* o menu do Jellyfin abre junto ao botao dele: antes de clicar, poe o botao, invisivel, sobre a foto do usuario */
  function abrirDoTopo(alvo) {
    var orig = botaoOriginal(alvo), av = document.querySelector('header.MuiAppBar-root [aria-controls="app-user-menu"]');
    if (!orig || !av) return;
    var r = av.getBoundingClientRect(), p = { display: 'inline-flex', visibility: 'hidden', position: 'fixed', top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' };
    Object.keys(p).forEach(function (k) { orig.style.setProperty(k, p[k], 'important'); });
    orig.click();
    /* "Nao ha destinos de cast disponiveis", dito de um jeito que se entende */
    [30, 150, 400, 1000].forEach(function (ms) {
      setTimeout(function () {
        document.querySelectorAll('#app-remote-play-menu .MuiListItemText-primary, #app-remote-play-menu li').forEach(function (e) {
          var t = e.firstChild;
          if (t && t.nodeType === 3 && /destinos de cast/i.test(t.nodeValue)) t.nodeValue = 'Nenhum aparelho encontrado';
        });
      }, ms);
    });
    setTimeout(function () { Object.keys(p).forEach(function (k) { orig.style.removeProperty(k); }); }, 600);
  }
  function marcarMenu() {
    if (CFG.foto && FOTO.dados && FOTO.dados.Pode) itemMenu('pf-fom', '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8.8 9.2v.6M15.2 9.2v.6M7.8 14.2a5 5 0 0 0 8.4 0"/>', 'Trocar foto', '', function () { setTimeout(function () { abrirFotos(false); }, 260); });
    marcarAcesso();
    itensDoTopo();
    if (window.PFCT) window.PFCT.menu();
  }
  /* poe os itens assim que o menu abre, sem ele aparecer e crescer depois */
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[aria-controls="app-user-menu"]')) [0, 60, 200].forEach(function (ms) { setTimeout(marcarMenu, ms); });
  }, true);

  /* ---------- pedidos de acesso esperando: numero no icone do usuario (so administradores) ---------- */
  var acessoN = 0, acessoEm = 0, acessoAdmin = null;
  window.addEventListener('pf-acesso', function (e) { acessoN = e.detail || 0; acessoEm = Date.now(); marcarAcesso(); });
  function verAcesso() {
    if (acessoAdmin === false) return;
    if (Date.now() - acessoEm > 120000) {
      acessoEm = Date.now();
      var uid = ultimoUsuario, A = window.ApiClient;
      (acessoAdmin ? Promise.resolve(true) : ehAdmin()).then(function (sim) {
        if (uid !== ultimoUsuario) return;
        acessoAdmin = sim;
        return sim && A.getJSON(A.getUrl('Pobreflix/Acesso')).then(function (r) { if (uid === ultimoUsuario) { acessoN = r.Esperando.length; marcarAcesso(); } });
      }).catch(function (e) { console.warn('[pobreflix] pedidos de acesso', e); });
    }
    marcarAcesso();
  }
  function marcarAcesso() {
    var b = document.querySelector('header.MuiAppBar-root [aria-controls="app-user-menu"]');
    if (b) {
      var n = b.querySelector('.pf-acn');
      if (!acessoN) { if (n) n.remove(); }
      else {
        if (!n) { n = document.createElement('span'); n.className = 'pf-acn'; b.appendChild(n); }
        if (n.textContent !== String(acessoN)) n.textContent = acessoN;
      }
    }
    var it = acessoAdmin && itemMenu('pf-acp', '<circle cx="9.2" cy="7" r="4.2"/><path d="M1.6 21.2v-1.4a5 5 0 0 1 5-5h5.2a5 5 0 0 1 5 5v1.4zM19.4 5.4v6.4M16.2 8.6h6.4"/>', 'Pedidos de acesso', '#/configurationpage?name=PobreflixAcesso');
    if (!it) return;
    var t = acessoN ? String(acessoN) : '';
    if (it.lastChild.textContent !== t) it.lastChild.textContent = t;
  }

  /* ---------- paginas Filmes e Series no estilo Netflix ----------
     No lugar da grade do Jellyfin: titulo + "Generos", destaque da biblioteca e fileiras
     (continuar, recentes, Anime e os generos com mais titulos). Escolher um genero leva a
     uma grade so com ele (&pfgen= no endereco, para o Voltar funcionar).
     "Anime" nao e genero no Jellyfin: usa a etiqueta "anime" que o TMDB poe nesses titulos. */
  var GEN_ANIME = 'Anime', TAG_ANIME = 'anime';
  /* para desligar num navegador: localStorage pf-bib = '0' */
  var BIB_LIGADO = function () { if (!CFG.bib) return false; try { return localStorage.getItem('pf-bib') !== '0'; } catch (e) { return true; } };
  var CAMPOS_BIB = 'PrimaryImageAspectRatio,ParentId,DateCreated,DateLastMediaAdded';
  var generosBib = {};

  function paginaBib() {
    var m = location.hash.match(/^#\/(movies|tv)\?(.*)$/);
    if (!m) return null;
    var q = {};
    m[2].split('&').forEach(function (p) { var kv = p.split('='); if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); });
    if (q.tab && q.tab !== '0') return null;
    if (!q.topParentId) return null;
    var page = document.querySelector('.mainAnimatedPage:not(.hide)');
    if (!page) return null;
    /* ainda e a pagina de onde a pessoa saiu: espera a certa, para nao montar duas vezes */
    if (page.id !== (m[1] === 'movies' ? 'moviesPage' : 'tvshowsPage') && /^(moviesPage|tvshowsPage|indexPage|searchPage)$/.test(page.id)) return null;
    return {
      tipo: m[1] === 'movies' ? 'Movie' : 'Series', rota: m[1], pid: q.topParentId, page: page,
      genero: q.pfgen || '', base: '#/' + m[1] + '?topParentId=' + q.topParentId + '&collectionType=' + (q.collectionType || (m[1] === 'movies' ? 'movies' : 'tvshows'))
    };
  }

  /* fundo do destaque na medida da tela (o celular nao precisa de 2560) */
  function larguraFundo() {
    var w = window.innerWidth * (window.devicePixelRatio || 1);
    return w <= 1280 ? 1280 : w <= 1920 ? 1920 : 2560;
  }

  /* ---------- carregar aos poucos ----------
     As fileiras de baixo so sao pedidas ao servidor quando a rolagem chega perto,
     e cada imagem so e baixada quando o cartao esta para aparecer. */
  var itensVistos = {};   /* dados ja recebidos: evita pedir de novo o mesmo titulo */

  /* etapas: funcoes que devolvem html (ou { html, depois }); rodam de "lote" em "lote", na ordem */
  function aosPoucos(alvo, etapas, lote) {
    var s = document.createElement('div'), ocupado = false;
    s.className = 'pf-sentinela';
    alvo.appendChild(s);
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) avancar();
    }, { rootMargin: '0px 0px 700px 0px' });
    async function avancar() {
      if (ocupado) return;
      ocupado = true;
      io.unobserve(s);
      var partes = await Promise.all(etapas.splice(0, lote || 2).map(function (fn) {
        return Promise.resolve().then(fn).catch(function (e) { console.warn('[pobreflix] etapa', e); return ''; });
      }));
      if (!s.isConnected) { io.disconnect(); return; }
      partes.forEach(function (p) {
        if (!p) return;
        s.insertAdjacentHTML('beforebegin', p.html || p);
        if (p.depois) p.depois();
      });
      arrumarCartoes(alvo); montarSetas(alvo);
      ocupado = false;
      if (etapas.length) io.observe(s); else { io.disconnect(); s.remove(); }
    }
    io.observe(s);
  }

  var olhoImg = null;
  function observarImagens(base) {
    if (!olhoImg) {
      var ver = function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          var b = e.target, u = b.getAttribute('data-pf-bg');
          olhoImg.unobserve(b);
          if (u) { b.style.backgroundImage = 'url("' + u + '")'; b.removeAttribute('data-pf-bg'); }
        });
      };
      /* scrollMargin: adianta tambem os proximos cartoes para o lado (navegadores novos) */
      try { olhoImg = new IntersectionObserver(ver, { rootMargin: '300px 0px', scrollMargin: '0px 300px' }); }
      catch (e) { olhoImg = new IntersectionObserver(ver, { rootMargin: '300px 0px' }); }
    }
    base.querySelectorAll('[data-pf-bg]:not([data-pf-olho])').forEach(function (b) { b.setAttribute('data-pf-olho', '1'); olhoImg.observe(b); });
  }

  function htmlCartaoBib(it) {
    itensVistos[it.Id] = it;
    var A = window.ApiClient, ud = it.UserData || {};
    var ep = it.Type === 'Episode';
    var bg = ep && it.ImageTags && it.ImageTags.Primary ? urlImagem(it.Id, 'Primary', it.ImageTags.Primary) : '';
    var pct = ud.PlayedPercentage && !ud.Played ? ud.PlayedPercentage : 0;
    return '<div class="card pf-bcard' + (ep ? ' overflowBackdropCard' : '') + '" data-id="' + it.Id + '" data-type="' + it.Type + '" data-serverid="' + A.serverId() +
      '" data-isfolder="' + (it.IsFolder ? 'true' : 'false') + '" data-mediatype="' + (it.MediaType || '') + '">' +
      '<div class="cardBox"><div class="cardScalable"><div class="cardPadder"></div>' +
      '<a class="cardImageContainer cardContent coveredImage" href="' + detalhes(it.Id) + '" aria-label="' + esc(it.SeriesName || it.Name || '') + '"' +
      (bg ? ' data-pf-bg="' + esc(bg) + '"' : '') + '>' +
      (it.pfSaga ? '<span class="pf-nsaga">' + it.pfSaga.filmes.length + ' filmes</span>' : '') +
      (pct ? '<div class="innerCardFooter fullInnerCardFooter innerCardFooterClear"><div class="itemProgressBar"><div class="itemProgressBarForeground" style="width:' + pct.toFixed(1) + '%"></div></div></div>' : '') +
      '</a></div></div></div>';
  }

  /* mesma obra em duas pastas (ex.: filmes e filmes4k): mostra uma vez so */
  function semRepetir(itens) {
    var vistos = {};
    return (itens || []).filter(function (it) {
      var k = (it.Name || '').toLowerCase() + '|' + (it.ProductionYear || '');
      if (vistos[k]) return false;
      vistos[k] = 1; return true;
    });
  }

  function htmlFileira(titulo, itens) {
    itens = semRepetir(itens);
    if (ehTv()) return { titulo: titulo, itens: itens };   /* a TV desenha as fileiras do jeito dela */
    return '<div class="verticalSection emby-scroller-container pf-bfila"><h2 class="sectionTitle sectionTitle-cards padded-left">' + esc(titulo) + '</h2>' +
      /* scrollX: o Jellyfin nao troca de aba ao deslizar o dedo dentro da fileira */
      '<div class="emby-scroller pf-rolar scrollX"><div class="itemsContainer scrollSlider">' + itens.map(htmlCartaoBib).join('') + '</div></div></div>';
  }

  async function listarGeneros(b) {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var k = b.pid + '|' + b.tipo;
    if (generosBib[k] && Date.now() - generosBib[k].em < 10 * 60e3) return generosBib[k].lista;
    var r = await A.getJSON(A.getUrl('Genres', { userId: uid, parentId: b.pid, IncludeItemTypes: b.tipo, Recursive: true, SortBy: 'SortName', Fields: 'ItemCounts' }));
    var lista = (r.Items || []).map(function (g) { return { nome: g.Name, n: (b.tipo === 'Movie' ? g.MovieCount : g.SeriesCount) || 0 }; })
      .filter(function (g) { return g.n > 0; });
    var an = await A.getJSON(A.getUrl('Items', { userId: uid, parentId: b.pid, IncludeItemTypes: b.tipo, Recursive: true, Tags: TAG_ANIME, Limit: 0 }));
    if (an.TotalRecordCount) lista.push({ nome: GEN_ANIME, n: an.TotalRecordCount, anime: true });
    lista.sort(function (x, y) { return nomeGen(x.nome).localeCompare(nomeGen(y.nome), 'pt'); });
    generosBib[k] = { lista: lista, em: Date.now() };
    return lista;
  }

  /* generos de series que o TMDB manda em ingles: so muda o nome mostrado */
  var NOME_GEN = { 'Sci-Fi & Fantasy': 'Ficção científica e fantasia', 'Action & Adventure': 'Ação e aventura', 'Kids': 'Infantil',
    'War & Politics': 'Guerra e política', 'News': 'Notícias', 'Reality': 'Reality show', 'Soap': 'Novela', 'Talk': 'Talk show' };
  function nomeGen(n) { return NOME_GEN[n] || n; }

  function filtroGenero(nome) { return nome === GEN_ANIME ? { Tags: TAG_ANIME } : { Genres: nome }; }

  /* titulo da pagina de cada genero (como a Netflix: "Filmes pra gelar a espinha") */
  var TIT_GEN = {
    Movie: { 'Ação': 'Filmes cheios de adrenalina', 'Animação': 'Filmes de animação para todas as idades', 'Anime': 'Filmes de anime',
      'Aventura': 'Aventuras de tirar o fôlego', 'Cinema TV': 'Filmes feitos para a TV', 'Comédia': 'Filmes pra rir com gosto',
      'Crime': 'Filmes policiais de roer as unhas', 'Documentário': 'Documentários que abrem os olhos', 'Drama': 'Dramas que mexem com a gente',
      'Família': 'Filmes para curtir em família', 'Fantasia': 'Filmes de fantasia cheios de magia', 'Faroeste': 'Faroestes de respeito',
      'Ficção científica': 'Ficção científica de outro mundo', 'Guerra': 'Filmes de guerra marcantes', 'História': 'Filmes que contam a história',
      'Mistério': 'Mistérios para desvendar', 'Música': 'Filmes embalados por música', 'Romance': 'Filmes românticos de suspirar',
      'Terror': 'Filmes pra gelar a espinha', 'Thriller': 'Suspenses de tirar o sono' },
    Series: { 'Action & Adventure': 'Séries de ação e aventura', 'Animação': 'Séries animadas', 'Anime': 'Séries de anime',
      'Comédia': 'Séries pra rir com gosto', 'Crime': 'Séries policiais viciantes', 'Documentário': 'Séries documentais que abrem os olhos',
      'Drama': 'Séries dramáticas para maratonar', 'Família': 'Séries para ver em família', 'Kids': 'Séries para a criançada',
      'Mistério': 'Séries de mistério para desvendar', 'Sci-Fi & Fantasy': 'Séries de ficção científica e fantasia', 'Faroeste': 'Séries de faroeste',
      'War & Politics': 'Séries de guerra e política', 'Reality': 'Reality shows', 'Romance': 'Séries românticas', 'Terror': 'Séries pra gelar a espinha' }
  };
  function tituloGen(tipo, g) {
    var t = TIT_GEN[tipo][g];
    if (t) return t;
    return (tipo === 'Movie' ? 'Filmes de ' : 'Séries de ') + nomeGen(g).toLowerCase();
  }

  /* fileiras sem ordem propria: os que tocam vem primeiro (por data ou continuar, a ordem fica) */
  async function filaNoAr(p, itens) {
    if (p.u || /^Date/.test(p.q.SortBy || '')) return htmlFileira(p.t, itens);
    itens = semRepetir(itens);
    await conferirIds(idsDe(itens));
    return htmlFileira(p.t, noArPrimeiro(itens).slice(0, 20));
  }

  async function preencherBib(el, b) {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var nomeBib = b.tipo === 'Movie' ? 'Filmes' : 'Séries';
    var base = { userId: uid, parentId: b.pid, IncludeItemTypes: b.tipo, Recursive: true, Fields: CAMPOS_BIB, EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1 };
    var secoes;

    if (b.genero) {
      /* pagina do genero: barrinha vermelha + titulo, destaque do genero e fileiras */
      el.innerHTML = '<div class="pf-btopo pf-btopo-gen"><span class="pf-bbarra"></span><h1>' + esc(tituloGen(b.tipo, b.genero)) + '</h1></div>' +
        '<div class="homeSectionsContainer pf-bsecoes"></div>';
      secoes = el.querySelector('.pf-bsecoes');
      try {
        var fg = filtroGenero(b.genero);
        var bg = Object.assign({}, base, fg);
        montarDestaque(secoes, { id: 'pf-hero-bib', filtro: Object.assign({ parentId: b.pid, IncludeItemTypes: b.tipo }, fg) });
        var ano = new Date().getFullYear();
        var nm = nomeGen(b.genero).toLowerCase();
        var ped = [
          { t: 'Novidades', q: Object.assign({}, bg, { SortBy: b.tipo === 'Series' ? 'DateLastContentAdded' : 'DateCreated', SortOrder: 'Descending', Limit: 20 }) },
          { t: 'Mais bem avaliados', q: Object.assign({}, bg, { SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 20 }) },
          { t: 'Lançamentos dos últimos anos', q: Object.assign({}, bg, { MinPremiereDate: (ano - 3) + '-01-01T00:00:00Z', SortBy: 'PremiereDate', SortOrder: 'Descending', Limit: 20 }) },
          { t: 'Clássicos', q: Object.assign({}, bg, { MaxPremiereDate: '1999-12-31T23:59:59Z', SortBy: 'Random', Limit: 40 }) },
          { t: 'Escolhidos para você', q: Object.assign({}, bg, { SortBy: 'Random', Limit: 40 }) }
        ];
        var etapas = ped.map(function (p) {
          return async function () {
            var r = await A.getJSON(A.getUrl('Items', p.q));
            return r.Items && r.Items.length >= 4 ? filaNoAr(p, r.Items) : '';
          };
        });
        /* a grade com todos os titulos tambem vem em paginas */
        var PAG = 48, jaNaGrade = {};
        var pagina = async function (ini) {
          var r = await A.getJSON(A.getUrl('Items', Object.assign({}, bg, { SortBy: 'SortName', StartIndex: ini, Limit: PAG })));
          var h = semRepetir(r.Items).filter(function (it) {
            var k = (it.Name || '').toLowerCase() + '|' + (it.ProductionYear || '');
            if (jaNaGrade[k]) return false;
            return (jaNaGrade[k] = true);
          }).map(htmlCartaoBib).join('');
          return { h: h, total: r.TotalRecordCount || 0 };
        };
        etapas.push(async function () {
          var p = await pagina(0);
          if (!p.total) return '<p class="pf-bvazio">Nenhum título neste gênero.</p>';
          return {
            html: '<div class="verticalSection pf-btodos"><h2 class="sectionTitle sectionTitle-cards padded-left">Todos os títulos de ' + esc(nm) + '</h2><div class="pf-bgrade">' + p.h + '</div></div>',
            depois: function () {
              var resto = [];
              for (var i = PAG; i < p.total; i += PAG) (function (i) { resto.push(async function () { return (await pagina(i)).h; }); })(i);
              if (resto.length) aosPoucos(secoes.querySelector('.pf-bgrade'), resto, 1);
            }
          };
        });
        aosPoucos(secoes, etapas, 2);
      } catch (e) {
        console.warn('[pobreflix] genero', e);
        secoes.innerHTML = '<p class="pf-bvazio">Não foi possível carregar este gênero.</p>';
      }
      return;
    }

    el.innerHTML = '<div class="pf-btopo"><h1><a href="' + b.base + '">' + nomeBib + '</a></h1>' +
      '<div class="pf-gen"><button type="button" class="pf-gen-bt" aria-haspopup="true">Gêneros<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 9.5h11L12 15.5z"/></svg></button><div class="pf-gen-menu" role="menu"></div></div></div>' +
      '<div class="homeSectionsContainer pf-bsecoes"></div>';
    secoes = el.querySelector('.pf-bsecoes');
    var gen = el.querySelector('.pf-gen');
    gen.querySelector('.pf-gen-bt').onclick = function (e) { e.stopPropagation(); gen.classList.toggle('open'); };
    document.addEventListener('click', function fora(e) {
      if (!gen.isConnected) { document.removeEventListener('click', fora); return; }
      if (!gen.contains(e.target)) gen.classList.remove('open');
    });
    listarGeneros(b).then(function (lista) {
      gen.querySelector('.pf-gen-menu').innerHTML = lista.map(function (g) {
        return '<a role="menuitem" href="' + b.base + '&pfgen=' + encodeURIComponent(g.nome) + '">' + esc(nomeGen(g.nome)) + '</a>';
      }).join('');
    }).catch(function (e) { console.warn('[pobreflix] generos', e); });

    try {
      {
        montarDestaque(secoes, { id: 'pf-hero-bib', filtro: { parentId: b.pid, IncludeItemTypes: b.tipo } });
        var lista = await listarGeneros(b);
        var top = lista.filter(function (g) { return !g.anime && g.n >= 6; }).sort(function (x, y) { return y.n - x.n; }).slice(0, 10);
        var pedidos = [
          { t: 'Continuar assistindo', u: 'Users/' + uid + '/Items/Resume', q: { userId: uid, parentId: b.pid, MediaTypes: 'Video', Limit: 20, Fields: CAMPOS_BIB, EnableImageTypes: 'Primary,Backdrop,Thumb,Logo' } },
          { t: 'Adicionados recentemente', q: Object.assign({}, base, { SortBy: b.tipo === 'Series' ? 'DateLastContentAdded' : 'DateCreated', SortOrder: 'Descending', Limit: 20 }) }
        ];
        if (lista.some(function (g) { return g.anime; })) pedidos.push({ t: GEN_ANIME, q: Object.assign({}, base, filtroGenero(GEN_ANIME), { SortBy: 'Random', Limit: 40 }) });
        top.forEach(function (g) { pedidos.push({ t: nomeGen(g.nome), q: Object.assign({}, base, filtroGenero(g.nome), { SortBy: 'Random', Limit: 40 }) }); });
        var temas = CFG.temas && b.tipo === 'Movie' ? await prepararTemas('filmes', b.pid) : null;
        if (!el.isConnected) return;
        var fixas = pedidos.length - top.length, nt = 0, etapas = [];
        pedidos.forEach(function (p, i) {
          etapas.push(async function () {
            var r = await A.getJSON(A.getUrl(p.u || 'Items', p.q));
            return r.Items && r.Items.length ? filaNoAr(p, r.Items) : '';
          });
          /* em Filmes, os temas entram alternados com os generos */
          if (temas && i >= fixas - 1 && nt < 10) { nt++; etapas.push(temas); }
        });
        aosPoucos(secoes, etapas, 2);
      }
    } catch (e) {
      console.warn('[pobreflix] biblioteca', e);
      secoes.innerHTML = '<p class="pf-bvazio">Não foi possível carregar a biblioteca.</p>';
    }
  }

  function montarBib() {
    var b = BIB_LIGADO() ? paginaBib() : null;
    document.documentElement.classList.toggle('pf-bib-on', !!b);
    if (!b) return;
    var chave = b.pid + '|' + b.genero;
    var el = b.page.querySelector(':scope > #pf-bib');
    if (el && el.getAttribute('data-chave') === chave) {
      var s = el.querySelector('.pf-bsecoes');
      if (s) { arrumarCartoes(s); montarSetas(s); }
      return;
    }
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'pf-bib';
    el.setAttribute('data-chave', chave);
    b.page.classList.add('pf-bib-pg');
    b.page.prepend(el);
    preencherBib(el, b);
  }

  /* ---------- pagina pessoal, "Meu ..." (aba Favoritos da inicial, como a "Minha Netflix") ----------
     Fileiras: Continuar assistindo, Minha lista (favoritos), Assistir novamente
     (filmes vistos e series com episodios vistos) e Series e filmes que voce curtiu. */
  async function preencherMeu(el) {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var img = { Fields: CAMPOS_BIB, EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1 };
    var sec = el.querySelector('.pf-bsecoes');
    try {
      var r = await Promise.all([
        A.getJSON(A.getUrl('Users/' + uid + '/Items/Resume', Object.assign({ userId: uid, MediaTypes: 'Video', Limit: 30 }, img))),
        A.getJSON(A.getUrl('Items', Object.assign({ userId: uid, Recursive: true, Filters: 'IsFavorite', IncludeItemTypes: 'Movie,Series,BoxSet', SortBy: 'SortName', Limit: 60 }, img, { Fields: CAMPOS_BIB + ',SortName' }))),
        A.getJSON(A.getUrl('Items', Object.assign({ userId: uid, Recursive: true, Filters: 'IsPlayed', IncludeItemTypes: 'Movie', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 40 }, img))),
        A.getJSON(A.getUrl('Items', { userId: uid, Recursive: true, Filters: 'IsPlayed', IncludeItemTypes: 'Episode', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 200, Fields: 'SeriesId' })),
        A.getJSON(A.getUrl('Items', Object.assign({ userId: uid, Recursive: true, Filters: 'Likes', IncludeItemTypes: 'Movie,Series', SortBy: 'SortName', Limit: 60 }, img))),
        buscarSagas(true).catch(function () { return []; })
      ]);
      var lista = r[1].Items || [], cols = r[5].filter(function (s) { return s.fav && !lista.some(function (i) { return i.Id === s.id; }); });
      if (cols.length) {
        var nome = function (i) { return i.Type === 'BoxSet' ? nomeSaga(i.Name) : i.SortName || i.Name || ''; };
        lista = lista.concat(await itensPorId(cols.map(function (s) { return s.id; }), CAMPOS_BIB).catch(function () { return []; }))
          .sort(function (a, b) { return nome(a).localeCompare(nome(b), 'pt', { numeric: true }); });
      }
      lista.forEach(function (i) { i.pfSaga = i.Type === 'BoxSet' && r[5].filter(function (s) { return s.id === i.Id; })[0] || undefined; });
      /* series: a data de quando foi visto o ultimo episodio */
      var quando = {}, ordem = [];
      (r[3].Items || []).forEach(function (ep) {
        if (!ep.SeriesId || quando[ep.SeriesId]) return;
        quando[ep.SeriesId] = (ep.UserData && ep.UserData.LastPlayedDate) || '';
        ordem.push(ep.SeriesId);
      });
      var series = ordem.length ? await A.getJSON(A.getUrl('Items', Object.assign({ userId: uid, ids: ordem.slice(0, 40).join(',') }, img))) : { Items: [] };
      var novamente = (r[2].Items || []).map(function (m) { return { d: (m.UserData && m.UserData.LastPlayedDate) || '', it: m }; })
        .concat((series.Items || []).map(function (s) { return { d: quando[s.Id] || '', it: s }; }))
        .sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : 0; })
        .map(function (x) { return x.it; }).slice(0, 40);
      if (!el.isConnected) return;
      var html = '';
      if ((r[0].Items || []).length) html += htmlFileira('Continuar assistindo', r[0].Items);
      html += lista.length ? htmlFileira('Minha lista', lista)
        : '<div class="verticalSection pf-meu-vazio"><h2 class="sectionTitle sectionTitle-cards padded-left">Minha lista</h2>' +
          '<p>Use o botão <b>+</b> nos títulos para guardar aqui o que você quer assistir depois.</p></div>';
      if (novamente.length) html += htmlFileira('Assistir novamente', novamente);
      if ((r[4].Items || []).length) html += htmlFileira('Séries e filmes que você curtiu', r[4].Items);
      sec.innerHTML = html;
      arrumarCartoes(sec); montarSetas(sec);
    } catch (e) {
      console.warn('[pobreflix] meu', e);
      sec.innerHTML = '<p class="pf-bvazio">Não foi possível carregar.</p>';
    }
  }

  function montarMeu() {
    var naAba = /^#\/home\?(.*&)?tab=1(&|$)/.test(location.hash);
    var tab = naAba && document.querySelector('.mainAnimatedPage:not(.hide) .tabContent.is-active[data-index="1"]');
    document.documentElement.classList.toggle('pf-meu-on', !!tab);
    var velho = document.getElementById('pf-meu');
    if (!tab) { if (velho) velho.remove(); return; }
    if (velho && velho.parentElement === tab) return;
    if (velho) velho.remove();
    var el = document.createElement('div');
    el.id = 'pf-meu';
    el.innerHTML = '<div class="homeSectionsContainer pf-bsecoes"></div>';
    tab.classList.add('pf-meu-tab');
    tab.prepend(el);
    preencherMeu(el);
  }

  /* ---------- selos "Novidade" e "Novos episódios" ----------
     Em series vale a data dos episodios: a da pasta muda quando ela e movida ou recriada. */
  var DIAS_SELO = 14, primeiroEp = {};
  function recente(d, dias) { return !!d && Date.now() - new Date(d) < dias * 864e5; }

  async function textoSelo(it) {
    if (it.Type === 'Movie') return recente(it.DateCreated, DIAS_SELO) ? 'Novidade' : '';
    if (it.Type !== 'Series' || !recente(it.DateLastMediaAdded, DIAS_SELO)) return '';
    if (!recente(it.DateCreated, DIAS_SELO)) return 'Novos episódios';
    /* pasta e episodio recentes: so e novidade se o episodio mais antigo tambem for */
    if (!primeiroEp[it.Id]) {
      var A = window.ApiClient;
      primeiroEp[it.Id] = A.getJSON(A.getUrl('Items', { userId: A.getCurrentUserId(), parentId: it.Id, Recursive: true, IncludeItemTypes: 'Episode',
        IsMissing: false, SortBy: 'DateCreated', SortOrder: 'Ascending', Limit: 1, Fields: 'DateCreated', EnableImages: false, EnableTotalRecordCount: false }))
        .then(function (r) { return r.Items && r.Items[0] && r.Items[0].DateCreated; });
      primeiroEp[it.Id].catch(function () { delete primeiroEp[it.Id]; });
    }
    return recente(await primeiroEp[it.Id], DIAS_SELO) ? 'Novidade' : 'Novos episódios';
  }

  function porSelos(raiz) {
    raiz.querySelectorAll('.card[data-id]:not([data-selo])').forEach(function (c) {
      var it = itensVistos[c.getAttribute('data-id')], top = c.classList.contains('pf-t10');
      if (!it) return;
      c.setAttribute('data-selo', '');
      if (!CFG.novidades && !top) return;
      textoSelo(it).then(function (t) {
        var img = t && c.querySelector('.cardImageContainer');
        if (!img || img.querySelector('.pf-selo,.pf-t10-selo')) return;
        var s = document.createElement('span');
        s.className = top ? 'pf-t10-selo' : 'pf-selo'; s.textContent = t;
        img.appendChild(s);
      }).catch(function (e) { console.warn('[pobreflix] selo', e); });
    });
  }

  /* ---------- "Chegou esta semana" (tela inicial, no lugar de "Filmes recentes" e "Series recentes") ---------- */
  var semana = null, semanaEm = 0, montandoSemana = false, SEMANA_MIN = 6;

  async function buscarSemana() {
    if (semana && Date.now() - semanaEm < 5 * 60e3) return semana;
    var A = window.ApiClient;
    var q = { userId: A.getCurrentUserId(), Recursive: true, SortOrder: 'Descending', Limit: 40, Fields: CAMPOS_BIB,
      EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1, EnableTotalRecordCount: false };
    var r = await Promise.all([
      A.getJSON(A.getUrl('Items', Object.assign({}, q, { IncludeItemTypes: 'Movie', SortBy: 'DateCreated' }))),
      A.getJSON(A.getUrl('Items', Object.assign({}, q, { IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded' })))
    ]);
    var chegou = function (it) { return (it.Type === 'Series' ? it.DateLastMediaAdded : it.DateCreated) || ''; };
    var todos = semRepetir((r[0].Items || []).concat(r[1].Items || []).filter(chegou)
      .sort(function (x, y) { return new Date(chegou(y)) - new Date(chegou(x)); }));
    var novos = todos.filter(function (it) { return recente(chegou(it), 7); });
    /* semana fraca: completa com os ultimos que entraram e muda o titulo */
    semana = novos.length >= SEMANA_MIN ? { t: 'Chegou esta semana', l: novos } : { t: 'Adicionados recentemente', l: todos.slice(0, 20) };
    semanaEm = Date.now();
    return semana;
  }

  async function montarSemana(home) {
    if (montandoSemana || home.querySelector(':scope > #pf-semana')) return;
    var deles = home.querySelector(':scope > div[class^="section"]:not(.verticalSection)');
    var antes = deles || home.querySelector(':scope > #pf-top10-s, :scope > #pf-temas');
    montandoSemana = true;
    var el = document.createElement('div');
    el.id = 'pf-semana';
    home.insertBefore(el, antes);
    home.classList.add('pf-tem-semana');   // esconde as duas fileiras do Jellyfin
    try {
      var s = await buscarSemana();
      if (s.l.length) { el.innerHTML = htmlFileira(s.t, s.l); arrumarCartoes(home); montarSetas(home); }
      else home.classList.remove('pf-tem-semana');
    } catch (e) {
      home.classList.remove('pf-tem-semana');
      console.warn('[pobreflix] semana', e);
    } finally {
      montandoSemana = false;
    }
  }
  /* ---------- Top 10 (tela inicial, no lugar de "Minha midia") ----------
     O ranking soma todos os usuarios e vem pronto do servidor (Ranking.cs:
     so a ordem dos titulos, sem nomes de quem viu. */
  var top10 = null, top10Em = 0;

  async function buscarTop10() {
    if (top10 && Date.now() - top10Em < 5 * 60e3) return top10;
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var rk = await A.getJSON(A.getUrl('Pobreflix/Top10'));
    rk = { filmes: rk.Filmes || rk.filmes || [], series: rk.Series || rk.series || [] };
    var ids = rk.filmes.concat(rk.series);
    /* pede como o proprio usuario: so voltam os titulos que ele pode ver */
    var r = ids.length ? await A.getJSON(A.getUrl('Items', {
      userId: uid, ids: ids.join(','), Fields: 'DateCreated,DateLastMediaAdded', EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1
    })) : { Items: [] };
    var porId = {};
    (r.Items || []).forEach(function (it) { porId[it.Id] = it; });
    function lista(l) {
      return (l || []).map(function (id) { return porId[id]; }).filter(function (it) { return it && it.ImageTags && it.ImageTags.Primary; }).slice(0, 10);
    }
    top10 = { filmes: lista(rk.filmes), series: lista(rk.series) }; top10Em = Date.now();
    return top10;
  }

  /* numeros do Top 10: desenho proprio, 100x142, largos de proposito (o poster cobre a ponta direita).
     Em caminhos, e nao em letra, para sairem iguais em qualquer aparelho. */
  function elipse(cx, cy, rx, ry) { return 'M' + (cx - rx) + ' ' + cy + 'a' + rx + ' ' + ry + ' 0 1 0 ' + 2 * rx + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + -2 * rx + ' 0Z'; }
  var NUM_T10 = [
    'M47 14 88 2H102V140H64V40L47 46Z',
    'M27 46C28 19 48 2 79 2C110 2 131 18 131 45C131 62 122 75 106 88L75 112H133V140H28V112L82 68C91 61 96 56 96 47C96 37 90 31 79 31C68 31 62 36 61 46Z',
    'M26 41C27 16 47 2 77 2C108 2 128 16 128 38C128 53 120 63 106 69C123 75 132 86 132 102C132 126 110 140 77 140C46 140 26 127 25 103H61C62 110 68 113 77 113C89 113 96 109 96 100C96 90 89 86 77 86H61V57H77C88 57 94 52 94 43C94 34 88 29 77 29C68 29 62 33 61 41Z',
    'M70 2H122V84H142V112H122V140H87V112H23V84ZM87 40 57 84H87Z',
    'M34 2H126V31H64L62 52C68 48 76 46 86 46C115 46 134 64 134 92C134 122 111 140 78 140C47 140 27 126 25 102H61C62 109 68 112 78 112C91 112 99 106 99 93C99 81 91 74 79 74C71 74 66 76 62 81H29Z',
    'M56 84C57 52 67 31 88 31C95 31 100 33 103 38L131 26C122 9 107 2 84 2C45 2 22 30 22 73C22 116 44 140 79 140C112 140 134 123 134 97C134 72 116 58 93 58C76 58 63 67 56 84Z' + elipse(78.5, 93, 19.5, 20),
    'M28 2H133V31L84 140H46L95 33H28Z',
    'M54 69C37 63 28 53 28 38C28 15 48 2 78 2C108 2 128 15 128 38C128 53 119 63 102 69C122 75 133 86 133 102C133 127 111 140 78 140C45 140 23 127 23 102C23 86 34 75 54 69Z' + elipse(78, 42, 19, 16) + elipse(78, 98, 20.5, 16),
    'M100 58C99 90 89 111 68 111C61 111 56 109 53 104L25 116C34 133 49 140 72 140C111 140 134 112 134 69C134 26 112 2 77 2C44 2 22 19 22 45C22 70 40 84 63 84C80 84 93 75 100 58Z' + elipse(77.5, 49, 19.5, 20),
    /* o zero passa na frente do 1: a linha do 1 para onde ele comeca */
    'M66 25V3H54L16 16V44L31 39V139H66V117' + elipse(108, 71, 56, 69) + elipse(108, 71, 21.5, 40)
  ];
  function htmlCartaoTop(it, i) {
    var n = i + 1, e = escolherImagem(it, false);
    itensVistos[it.Id] = Object.assign({}, itensVistos[it.Id], it);
    var g = 'pf-t10-' + it.Type + n;
    return '<div class="card pf-t10" data-pf="1" data-id="' + it.Id + '" data-type="' + it.Type + '" data-serverid="' + window.ApiClient.serverId() +
      '" data-isfolder="' + (it.IsFolder ? 'true' : 'false') + '" data-mediatype="' + (it.MediaType || '') + '"' +
      ' data-pf-img="' + esc(e.img || '') + '" data-pf-logo="' + esc(e.logo || '') + '" data-pf-tit="' + esc(e.tit ? it.Name : '') + '">' +
      '<div class="cardBox"><div class="cardScalable"><div class="cardPadder"></div>' +
      '<svg class="pf-t10-n" viewBox="0 0 100 142" preserveAspectRatio="xMaxYMid meet" aria-hidden="true"><defs><linearGradient id="' + g + '" gradientUnits="userSpaceOnUse" x1="' + (n === 1 ? 18 : 63) + '" y1="0" x2="' + (n === 1 ? 128 : 103) + '" y2="0">' +
      '<stop stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity=".13"/></linearGradient></defs>' +
      '<path d="' + NUM_T10[i] + '" stroke="url(#' + g + ')"/></svg>' +
      '<a class="cardImageContainer cardContent" href="' + detalhes(it.Id) + '" aria-label="' + n + 'º: ' + esc(it.Name || '') + '" data-pf-bg="' + esc(urlImagem(it.Id, 'Primary', it.ImageTags.Primary)) + '">' +
      '</a></div></div></div>';
  }

  var montandoTop = false;
  /* filmes logo abaixo do destaque; series depois das fileiras do Jellyfin */
  async function montarTop10(home) {
    if (montandoTop || home.querySelector(':scope > #pf-top10')) return;
    montandoTop = true;
    var el = document.createElement('div'), el2 = document.createElement('div');
    el.id = 'pf-top10'; el2.id = 'pf-top10-s';
    el.className = el2.className = 'pf-top10';
    var hero = home.querySelector(':scope > #pf-hero');
    if (hero) hero.after(el); else home.prepend(el);
    var ts = home.querySelector(':scope > #pf-temas');
    if (ts) ts.before(el2); else home.appendChild(el2);
    try {
      var d = await buscarTop10();
      var fila = function (titulo, l) {
        return l.length < 3 ? '' : '<div class="verticalSection emby-scroller-container"><h2 class="sectionTitle sectionTitle-cards padded-left">' + titulo + '</h2>' +
          '<div class="emby-scroller pf-rolar scrollX"><div class="itemsContainer scrollSlider">' + l.map(htmlCartaoTop).join('') + '</div></div></div>';
      };
      var top = CFG.proprio ? esc(CFG.nome) + ': top 10' : 'Top 10';
      el.innerHTML = fila(top + ' em filmes', d.filmes);
      el2.innerHTML = fila(top + ' em séries', d.series);
      arrumarCartoes(home); montarSetas(home);
    } catch (e) {
      console.warn('[pobreflix] top 10', e);
    } finally {
      montandoTop = false;
    }
  }

  /* ---------- sagas (colecoes com 2 filmes ou mais) ----------
     A lista vem do plugin (Sagas.cs): com a biblioteca "Colecoes" desligada, a pesquisa do Jellyfin nao
     devolve nenhuma. Serve ao painel do filme, a fileira da inicial, a busca e a Minha lista. */
  var sagasProm = null, sagasEm = 0;
  function buscarSagas(deNovo) {
    if (sagasProm && !deNovo && Date.now() - sagasEm < 10 * 60e3) return sagasProm;
    var A = window.ApiClient, p = A.getJSON(A.getUrl('Pobreflix/Sagas')).then(function (l) {
      return (l || []).map(function (s) { return { id: s.Id, nome: nomeSaga(s.Nome), filmes: s.Filmes, vistos: s.Vistos, ticks: s.Duracao, fav: s.Favorita }; });
    });
    sagasProm = p; sagasEm = Date.now();
    p.catch(function () { if (sagasProm === p) sagasProm = null; });
    return p;
  }
  /* "Batman: Coleção", "Coleção IT: A Coisa", "Atlas Shrugged Collection": fica so o nome */
  function nomeSaga(n) {
    n = String(n || '').trim();
    return n.replace(/:\s*Coleção\s+d[aeo]s?\s+/i, ': ').replace(/^(Coleção|Collection)\s*[:\-\u2013]?\s+/i, '')
      .replace(/\s*[:\-\u2013]?\s*(Coleção|Collection)$/i, '').trim() || n;
  }
  function temFilme(s, id) { return s.filmes.some(function (f) { return f.indexOf(id) >= 0; }); }
  /* da colecao ou do filme; filme em mais de uma: vale a menor, que e a mais certeira */
  async function sagaDe(it) {
    var l = (await buscarSagas()).filter(function (s) { return it.Type === 'BoxSet' ? s.id === it.Id : temFilme(s, it.Id); });
    return l.sort(function (a, b) { return a.filmes.length - b.filmes.length; })[0] || null;
  }
  async function itensPorId(ids, campos) {
    var A = window.ApiClient, por = {};
    var r = await A.getJSON(A.getUrl('Items', { userId: A.getCurrentUserId(), ids: ids.join(','), Fields: campos, EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1 }));
    (r.Items || []).forEach(function (i) { por[i.Id] = i; });
    return ids.map(function (i) { return por[i]; }).filter(Boolean);
  }
  /* os filmes da saga, na ordem em que foram lancados */
  function filmesDaSaga(s) { return itensPorId(s.filmes.slice(0, 100).map(function (f) { return f[0]; }), CAMPOS_CARTAO); }
  /* o que o Assistir da colecao toca: o filme em andamento, ou o primeiro que falta ver, e os seguintes na fila */
  async function filaDaSaga(s) {
    var l = await filmesDaSaga(s);
    await conferirIds(idsDe(l), 20e3);
    l.forEach(function (f, i) { f.pfN = i + 1; });
    l = l.filter(function (f) { return !foraDoAr(f.Id); });
    var ud = function (f) { return f.UserData || {}; };
    var i = l.findIndex(function (f) { return ud(f).PlaybackPositionTicks > 0; });
    if (i < 0) i = l.findIndex(function (f) { return !ud(f).Played && s.vistos.indexOf(f.Id) < 0; });
    return l.slice(Math.max(i, 0));
  }

  /* fileira da inicial: as comecadas primeiro e as terminadas no fim; a ordem muda a cada dia */
  async function fileiraSagas() {
    var chave = window.ApiClient.getCurrentUserId() + new Date().toDateString(), l = await buscarSagas();
    var longas = l.filter(function (s) { return s.filmes.length > 2; });
    if (longas.length > 7) l = longas;   // com dois filmes so quando ha poucas sagas
    l = l.map(function (s) { return { s: s, p: (s.vistos.length >= s.filmes.length ? -2 : s.vistos.length ? 2 : 0) + sorte('saga' + s.id + chave) }; })
      .sort(function (a, b) { return b.p - a.p; }).slice(0, 40).map(function (x) { return x.s; });
    if (l.length < 3) return '';
    await conferirIds([].concat.apply([], l.map(function (s) { return s.filmes.map(function (f) { return f[0]; }); })));
    var toca = function (s) { return s.filmes.some(function (f) { return !foraDoAr(f[0]); }); };
    l = l.filter(toca).concat(l.filter(function (s) { return !toca(s); })).slice(0, 20);
    var itens = await itensPorId(l.map(function (s) { return s.id; }), CAMPOS_BIB);
    itens.forEach(function (i) { i.pfSaga = l.filter(function (s) { return s.id === i.Id; })[0]; });
    return itens.length < 3 ? '' : htmlFileira('Sagas para maratonar', itens);
  }

  /* ---------- fileiras tematicas ("Filmes de fuga", "Apocalipse zumbi"...) ----------
     Cada tema junta etiquetas do TMDB (em ingles). g = precisa ter um destes generos;
     x = nao pode ter nenhum destes; mes = so aparece nesses meses (e sempre entra).
     Filme novo entra sozinho; tema com menos de TEMA_MIN titulos nao aparece. */
  var TEMA_MIN = 8;
  /* leve: 1 = tema de clima leve, sem titulos com estes assuntos */
  var PESADO = /abuse|rape|incest|sexual violence|pedophil|child prostitution|sexual exploitation|human trafficking/i;
  var TEMAS = [
    { t: 'Filmes de fuga', k: 'escape|prison escape|prison break|escape from jail|escaped convict|attempt to escape|on the run|fugitive' },
    { t: 'Baseados em fatos reais', gr: 'real', k: 'based on true story|true story' },
    { t: 'Vingança é um prato que se come frio', k: 'revenge|vengeance|revenge thriller', x: 'Animação|Família' },
    { t: 'Grandes golpes e assaltos', k: 'heist|diamond heist|casino heist|bank robbery|bank heist|robbery', g: 'Crime' },
    { t: 'Na mira de assassinos em série', gr: 'terror', k: 'serial killer' },
    { t: 'Apocalipse zumbi', k: 'zombie|zombie apocalypse|zombie horror', x: 'Família' },
    { t: 'Viagens no tempo', k: 'time travel|time loop|time machine' },
    { t: 'Clima de Natal', k: 'christmas|christmas eve|saving christmas|christmas tree|santa claus|christmas party|christmas spirit', g: 'Família|Comédia|Fantasia', x: 'Terror', mes: [12] },
    { t: 'Para o Dia das Bruxas', gr: 'alem', k: 'halloween|haunted house|witch', g: 'Terror', mes: [10] },
    { t: 'Super-heróis em ação', gr: 'heroi', k: 'superhero' },
    { t: 'Futuros nada animadores', k: 'dystopia|post-apocalyptic future|post-apocalyptic' },
    { t: 'Aventuras no espaço', gr: 'espaco', k: 'space travel|space|spacecraft|outer space|astronaut', g: 'Ficção científica' },
    { t: 'Eles não são deste mundo', gr: 'espaco', k: 'alien|alien invasion|extraterrestrial|alien life-form' },
    { t: 'Robôs e inteligência artificial', k: 'artificial intelligence (a.i.)|robot|android|cyborg', g: 'Ficção científica' },
    { t: 'Um toque de magia', gr: 'magia', k: 'magic|wizard|sorcery', g: 'Fantasia' },
    { t: 'Era uma vez...', gr: 'magia', k: 'fairy tale|based on fairy tale|princess', g: 'Fantasia', x: 'Terror' },
    { t: 'Mestres das artes marciais', k: 'martial arts|kung fu|ninja|samurai', g: 'Ação' },
    { t: 'Espiões e agentes secretos', k: 'spy|secret agent|espionage', x: 'Terror' },
    { t: 'Terror com sangue frio', gr: 'terror', k: 'slasher|masked killer', g: 'Terror' },
    { t: 'Forças sobrenaturais', gr: 'alem', k: 'supernatural horror|demon|demonic possession|exorcism|ghost', g: 'Terror' },
    { t: 'Noite dos vampiros', k: 'vampire|dracula' },
    { t: 'Terror que mexe com o corpo', k: 'body horror', g: 'Terror' },
    { t: 'Lutando para sobreviver', k: 'survival|fight for survival|struggle for survival|survival thriller|survival adventure' },
    { t: 'Vidas que viraram filme', gr: 'real', k: 'biography|based on memoir or autobiography' },
    { t: 'Do livro para as telas', k: 'based on novel or book' },
    { t: 'Saídos dos quadrinhos', gr: 'heroi', k: 'based on comic|based on graphic novel' },
    { t: 'Do videogame para o cinema', k: 'based on video game' },
    { t: 'Musicais para cantar junto', k: 'musical' },
    { t: 'Mulheres no comando', k: 'female protagonist|strong woman' },
    { t: 'Dirigidos por mulheres', k: 'woman director' },
    { t: 'Amizade acima de tudo', k: 'friendship|best friend', leve: 1 },
    { t: 'Rindo do que não devia', k: 'dark comedy|satire', g: 'Comédia' },
    { t: 'Paródias sem noção', k: 'parody|spoof', g: 'Comédia' },
    { t: 'Nova York como cenário', k: 'new york city' },
    { t: 'De volta aos anos 80', k: '1980s' },
    { t: 'De volta aos anos 70', k: '1970s' },
    { t: 'Coisas da adolescência', k: 'high school|teenage romance|coming of age', x: 'Terror', leve: 1 },
    { t: 'Mafiosos e gângsteres', gr: 'crime', k: 'mafia|gangster|organized crime|mobster', g: 'Crime' },
    { t: 'O mundo do tráfico', gr: 'crime', k: 'drug dealer|drug trafficking|drug cartel|drugs', g: 'Crime' },
    { t: 'No campo de batalha', k: 'world war ii|war|vietnam war|soldier', g: 'Guerra' },
    { t: 'Monstros gigantes', k: 'giant monster|kaiju|creature feature|giant animal' },
    { t: 'Dinossauros à solta', k: 'dinosaur' },
    { t: 'Animais que roubam a cena', k: 'talking animal|anthropomorphism|dog|animals', g: 'Família' },
    { t: 'Pé na tábua', k: 'car race|street race|car chase|racing', g: 'Ação' },
    { t: 'Suor, garra e vitória', k: 'sports|boxing|football (soccer)|baseball|basketball|american football' },
    { t: 'Piratas e caça ao tesouro', k: 'pirate|treasure hunt|treasure', g: 'Aventura' },
    { t: 'Suspenses psicológicos', k: 'psychological thriller|psychological horror|psychopath', g: 'Thriller' },
    { t: 'Quem é o culpado?', k: 'detective|murder mystery|whodunit|investigation|murder investigation', g: 'Crime|Mistério' },
    { t: 'Pé na estrada', k: 'road trip|road movie' },
    { t: 'Pais e filhos', k: 'father son relationship|parent child relationship|father daughter relationship|mother daughter relationship|mother son relationship', x: 'Terror', leve: 1 },
    { t: 'Dizem que é amor', k: 'wedding|falling in love|love|romcom', g: 'Romance', leve: 1 },
    { t: 'Reis, rainhas e intrigas', k: 'king|queen|royalty|kingdom', x: 'Animação|Terror' },
    { t: 'Clássicos com cara nova', k: 'remake|live action remake' }
  ];

  /* numero fixo entre 0 e 1 para um texto: o sorteio muda por dia e por pessoa, nao a cada visita */
  function sorte(txt) {
    var h = 2166136261;
    for (var i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  /* o que a pessoa viu e curtiu: etiquetas (curtida vale 2) e os ultimos filmes vistos */
  var perfil = null;
  async function buscarPerfil(uid) {
    if (perfil && perfil.uid === uid && Date.now() - perfil.em < 10 * 60e3) return perfil;
    var A = window.ApiClient;
    var q = { userId: uid, Recursive: true, IncludeItemTypes: 'Movie', Fields: 'Tags', EnableImages: false };
    var r = await Promise.all([
      A.getJSON(A.getUrl('Items', Object.assign({ Filters: 'IsPlayed', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 40 }, q))),
      A.getJSON(A.getUrl('Items', Object.assign({ Filters: 'Likes', Limit: 60 }, q)))
    ]);
    var p = { uid: uid, em: Date.now(), tags: [], vistos: semRepetir(r[0].Items) };
    p.vistos.forEach(function (it) { p.tags.push({ n: 1, k: it.Tags || [] }); });
    semRepetir(r[1].Items).forEach(function (it) { p.tags.push({ n: 2, k: it.Tags || [] }); });
    p.tags.forEach(function (x) { x.k = x.k.map(function (s) { return s.toLowerCase(); }); });
    perfil = p;
    return p;
  }

  /* devolve uma funcao que, a cada chamada, traz a fileira do proximo tema que tem titulos suficientes */
  var temaPronto = {};
  async function prepararTemas(onde, pid) {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var hoje = new Date(), chave = [onde, uid, hoje.getFullYear() + '-' + hoje.getMonth() + '-' + hoje.getDate(), pid || ''].join('|');
    var p = await buscarPerfil(uid).catch(function () { return { tags: [], vistos: [] }; });
    var img = { Fields: CAMPOS_BIB + ',Genres,Tags', EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1, EnableTotalRecordCount: false };
    var ordem = TEMAS.filter(function (m) { return !m.mes || m.mes.indexOf(hoje.getMonth() + 1) >= 0; }).map(function (m) {
      var ks = m.k.split('|');
      var gosto = p.tags.reduce(function (s, x) { return s + (x.k.some(function (k) { return ks.indexOf(k) >= 0; }) ? x.n : 0); }, 0);
      return { m: m, p: (m.mes ? 10 : 0) + Math.min(gosto, 5) / 5 * 0.6 + sorte(m.t + chave) };
    }).sort(function (a, b) { return b.p - a.p; });
    /* gr = temas parecidos: so um deles por dia */
    var grupos = {};
    ordem = ordem.filter(function (o) { if (!o.m.gr) return true; if (grupos[o.m.gr]) return false; return (grupos[o.m.gr] = true); });

    async function guardar(k, buscar) {
      var c = temaPronto[k];
      if (c && Date.now() - c.em < 10 * 60e3) return c.itens;
      var itens = await buscar();
      temaPronto[k] = { itens: itens, em: Date.now() };
      return itens;
    }
    function carregar(m) {
      return guardar(chave + m.t, async function () {
        var q = Object.assign({ userId: uid, Recursive: true, IncludeItemTypes: 'Movie', Tags: m.k, SortBy: 'Random', Limit: 40 }, img);
        if (m.g) q.Genres = m.g;
        if (pid) q.parentId = pid;
        var r = await A.getJSON(A.getUrl('Items', q));
        var fora = m.x ? m.x.split('|') : [];
        return semRepetir(r.Items).filter(function (it) {
          return !(m.leve && PESADO.test((it.Tags || []).join('|'))) && !(it.Genres || []).some(function (g) { return fora.indexOf(g) >= 0; });
        });
      });
    }
    /* titulo que ja apareceu numa fileira de cima vai para o fim das outras */
    var vistos = {};
    function fileira(titulo, itens) {
      var novos = itens.filter(function (it) { return !vistos[it.Id]; }), rep = itens.filter(function (it) { return vistos[it.Id]; });
      itens = noArPrimeiro(novos.concat(rep)).slice(0, 20);
      itens.slice(0, 8).forEach(function (it) { vistos[it.Id] = 1; });
      return htmlFileira(titulo, itens);
    }
    var i = 0;
    async function proximo() {
      while (i < ordem.length) {
        var m = ordem[i++].m;
        var itens = await carregar(m).catch(function () { return []; });
        if (itens.length >= TEMA_MIN) { await conferirIds(idsDe(itens)); return fileira(m.t, itens); }
      }
      return '';
    }
    /* "Porque voce assistiu a ...": um dos ultimos filmes vistos, trocando a cada dia */
    proximo.porque = async function () {
      if (!p.vistos.length) return '';
      var ult = p.vistos.slice(0, 6), v = ult[Math.floor(sorte('visto' + chave) * ult.length)], nomeV = (v.Name || '').toLowerCase();
      var sim = await guardar(chave + 'sim' + v.Id, async function () {
        var s = await A.getJSON(A.getUrl('Items/' + v.Id + '/Similar', Object.assign({ userId: uid, limit: 24 }, img)));
        return semRepetir(s.Items).filter(function (it) { return it.Type === 'Movie' && (it.Name || '').toLowerCase() !== nomeV; });
      });
      if (sim.length < TEMA_MIN) return '';
      await conferirIds(idsDe(sim));
      return fileira('Porque você assistiu a ' + v.Name, sim);
    };
    return proximo;
  }

  var montandoTemas = false;
  async function montarTemas(home) {
    if (montandoTemas || home.querySelector(':scope > #pf-temas')) return;
    montandoTemas = true;
    var el = document.createElement('div');
    el.id = 'pf-temas';
    home.appendChild(el);
    try {
      var t = null, pega = async function () { t = t || prepararTemas('inicial'); return t; };
      var tema = async function () { return (await pega())(); };
      var etapas = CFG.temas ? [tema, async function () { return (await pega()).porque(); }, tema, tema, tema, tema, tema, tema, tema, tema] : [];
      if (CFG.sagas) etapas.splice(2, 0, fileiraSagas);
      aosPoucos(el, etapas, 2);
    } catch (e) {
      console.warn('[pobreflix] temas', e);
    } finally {
      montandoTemas = false;
    }
  }

  /* ---------- busca no estilo Netflix ----------
     O campo fica no menu do topo (no celular, numa barra propria) e a pagina de busca do Jellyfin
     da lugar a: sugestoes (colecoes, titulos parecidos, generos e pessoas) e uma grade com filmes e
     series. Vazio: generos e recomendados. O texto vai no endereco, para o Voltar funcionar.
     filtro: "g:genero", "p:id da pessoa" ou "c:id da colecao" */
  var BQ = { q: '', f: '', seq: 0, url: null, campo: null, el: null, timer: null, aberto: false, indo: false, daqui: false, limpou: false, partida: '', vigia: null };
  /* no computador a lupa fica recolhida e o campo abre por cima do menu, sem trocar de pagina;
     so ao digitar vai para a busca, e ao apagar tudo volta para onde estava */
  function largo() { return window.innerWidth >= 900 && !document.documentElement.classList.contains('layout-tv'); }
  var ICO_B = {
    lupa: '<svg class="pf-cp-lupa" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M15.5 15.5L22 22"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="rgba(128,128,128,.4)"/><path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    voltar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4M11 5l-7 7 7 7"/></svg>',
    colecao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="1"/><path d="M6 8v8M10 8v8M14 8l4 8"/></svg>',
    tocar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><path d="M9.8 8v8l6.2-4z" fill="currentColor"/></svg>'
  };
  /* mesmo assunto com nomes diferentes em filmes e series (TMDB) */
  var PAR_GEN = { 'Ação': 'Action & Adventure', 'Aventura': 'Action & Adventure', 'Ficção científica': 'Sci-Fi & Fantasy', 'Fantasia': 'Sci-Fi & Fantasy', 'Guerra': 'War & Politics', 'Família': 'Kids' };

  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function emRetrato() { return window.innerWidth < 600; }

  function rotaBusca() {
    var m = location.hash.match(/^#\/search(?:\?(.*))?$/);
    if (!CFG.busca || !m || rotaPed() || document.documentElement.classList.contains('layout-tv')) return null;
    var p = new URLSearchParams(m[1] || '');
    return { q: p.get('pfq') || p.get('query') || '', f: p.get('pff') || '' };
  }

  /* ---------- pagina de pedidos (pobreflix-pedidos.js), no lugar da busca original do Jellyfin ---------- */
  var pedCarga = 0;
  function rotaPed() {
    var m = PEDIR && !ehTv() && location.hash.match(/^#\/search\?(.*)$/), p = m && new URLSearchParams(m[1]);
    if (!p || !p.has('pfped')) return null;
    return { aba: /^(meus|aprovar|aprovados|recusados)$/.test(p.get('pfped')) ? p.get('pfped') : 'explorar', q: (p.get('pfpq') || '').trim() };
  }
  function linkPedir(q) { return '#/search?pfped=explorar&pfpq=' + encodeURIComponent(q); }
  function montarPed() {
    if (!PEDIR) return;
    var r = rotaPed(), page = r && document.querySelector('#searchPage:not(.hide)');
    document.documentElement.classList.toggle('pf-ped-on', !!page);
    document.querySelectorAll('header.MuiAppBar-root .pf-ped, #pf-mob .pf-mped:not(.pf-map)').forEach(function (a) { a.classList.toggle('on', !!r); });
    if (!page) { if (!r && window.PFPED && window.PFPED.esconder) window.PFPED.esconder(); return; }
    if (window.PFPED && window.PFPED.mostrar) { window.PFPED.mostrar(page, r); return; }
    if (Date.now() < pedCarga) return;
    pedCarga = Date.now() + 15e3;                                     // nao carregou: tenta de novo depois
    carregarPed(montarPed);
  }
  function carregarPed(pronto, falhou) {
    window.PFPED = { cfg: CFG, esc: esc, ICO: ICO, ICO_X: ICO_X, avisar: avisar, tocar: tocar, abrirPainel: abrirPainel, duracao: duracao, imagens: observarImagens, setas: montarSetas, nomeGen: nomeGen,
      itensPorId: function (ids) { return itensPorId(ids, CAMPOS_BIB); } };
    var s = document.createElement('script');
    s.src = BASE + 'pobreflix-pedidos.js?v=' + VER;
    s.onload = pronto; s.onerror = falhou || null;
    document.head.appendChild(s);
  }

  function gravarBusca() {
    var p = new URLSearchParams();
    if (BQ.q) p.set('pfq', BQ.q);        // nao 'query': a busca original, escondida, pesquisaria junto e pode travar a pagina
    if (BQ.f) p.set('pff', BQ.f);
    var s = p.toString();
    var st = history.state;
    if (BQ.daqui) { st = Object.assign({}, st, { pfv: 1 }); BQ.daqui = false; }   // a pagina de antes e a anterior no historico
    try { history.replaceState(st, '', '#/search' + (s ? '?' + s : '')); } catch (e) { /* segue sem guardar */ }
    BQ.url = location.hash;
  }

  /* ---------- em Pedidos, a busca da barra procura o que pedir ----------
     PC: o campo do topo fica aberto e o da pagina some. Celular: a barra nao tem espaco, vale o da pagina,
     e a lupa do topo so aparece depois que ele sai da tela. */
  var NOME_CAMPO = 'Títulos, pessoas e gêneros', NOME_PEDIR = 'Buscar filme ou série para pedir';
  function nomearCampo(t) { var i = BQ.campo.querySelector('input'); if (i.placeholder !== t) { i.placeholder = t; i.setAttribute('aria-label', t); } }
  function campoPed() {
    var r = rotaPed(), v = !!(r && CFG.busca && largo() && document.documentElement.classList.contains('pf-ped-on') && porCampo());
    document.documentElement.classList.toggle('pf-ped-barra', v);
    if (!v) {
      if (!BQ.ped) return;
      BQ.ped = false;
      if (!BQ.campo) return;
      nomearCampo(NOME_CAMPO);
      if (!rotaBusca()) { BQ.q = BQ.f = ''; BQ.aberto = false; BQ.campo.pintar(); }
      posCampo();
      return;
    }
    var i = BQ.campo.querySelector('input');
    if (!BQ.ped) { clearTimeout(BQ.timer); BQ.ped = BQ.aberto = true; nomearCampo(NOME_PEDIR); i.value = r.q; }
    else if (document.activeElement !== i && i.value !== r.q) i.value = r.q;
    BQ.campo.querySelector('.pf-cp-x').hidden = !i.value;
    posCampo();
  }
  function rolouPed() {
    var f = !largo() && rotaPed() && document.querySelector('#pf-pedidos .pf-pd-campo'), h = f && document.querySelector('header.MuiAppBar-root');
    document.documentElement.classList.toggle('pf-ped-rolou', !!h && f.getBoundingClientRect().bottom < h.getBoundingClientRect().bottom);
  }
  document.addEventListener('scroll', rolouPed, { capture: true, passive: true });
  document.addEventListener('click', function (e) {
    var lk = !largo() && rotaPed() && e.target.closest && e.target.closest('header.MuiAppBar-root a[href*="search"]:not([href*="pfped"])'), i = lk && document.querySelector('#pf-pedidos .pf-pd-campo input');
    if (!i) return;
    e.preventDefault(); e.stopPropagation();
    window.scrollTo(0, 0);                                            // o foco vem no proprio toque: o iPhone so assim abre o teclado
    i.focus({ preventScroll: true });
  }, true);

  function criarCampo() {
    var f = document.createElement('form');
    f.id = 'pf-campo'; f.setAttribute('role', 'search');
    f.innerHTML = '<button type="button" class="pf-cp-volta" aria-label="Voltar">' + ICO_B.voltar + '</button><strong>Busca</strong>' +
      '<div class="pf-cp-cx">' + ICO_B.lupa + '<input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="100" ' +
      'placeholder="' + NOME_CAMPO + '" aria-label="' + NOME_CAMPO + '"><button type="button" class="pf-cp-x" aria-label="Limpar" hidden>' + ICO_B.x + '</button></div>';
    var inp = f.querySelector('input'), x = f.querySelector('.pf-cp-x');
    f.pintar = function () { if (inp.value !== BQ.q) inp.value = BQ.q; x.hidden = !inp.value; };
    function digitou(ja) {
      if (BQ.ped && rotaPed()) { x.hidden = !inp.value; if (window.PFPED && window.PFPED.procurar) window.PFPED.procurar(inp.value, ja === true); return; }
      BQ.q = inp.value; BQ.f = ''; x.hidden = !inp.value;
      clearTimeout(BQ.timer);
      BQ.partida = location.hash;
      BQ.timer = setTimeout(irBuscar, inp.value.trim() || largo() ? 250 : 0);
    }
    inp.addEventListener('input', function () { digitou(); });
    f.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (largo()) { if (!inp.value) inp.blur(); }
        else if (inp.value) { inp.value = ''; digitou(); } else inp.blur();
      }
      if (e.target === inp && e.key !== 'Tab') e.stopPropagation();   // os atalhos do Jellyfin nao valem enquanto digita
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); clearTimeout(BQ.timer);
      if (BQ.ped && rotaPed()) { digitou(true); return; }
      if (!BQ.f) { BQ.partida = location.hash; irBuscar(); }
      if (!largo()) inp.blur();                                       // fecha o teclado do celular
    });
    /* vazio e sem foco: recolhe (trocar de janela nao conta) */
    f.addEventListener('focusout', function (e) {
      if (!largo() || inp.value || f.contains(e.relatedTarget) || !document.hasFocus() || rotaBusca() || rotaPed()) return;
      BQ.aberto = false; posCampo();
    });
    x.addEventListener('mousedown', function (e) { e.preventDefault(); });   // o foco continua no campo
    x.onclick = function () {
      inp.value = ''; digitou(true); inp.focus();
      if (BQ.ped && rotaPed()) return;
      if (largo()) { clearTimeout(BQ.timer); irBuscar(); }
    };
    f.querySelector('.pf-cp-volta').onclick = function () {
      var st = history.state;
      if (st && st.idx > 0) history.back(); else location.hash = '#/home';
    };
    return f;
  }

  /* poe o campo depois do grupo da lupa, antes do perfil */
  function porCampo() {
    var lk = document.querySelector('header.MuiAppBar-root .MuiToolbar-root > div.MuiBox-root a[href*="search"]');
    if (!lk) return false;
    if (!BQ.campo) BQ.campo = criarCampo();
    if (!BQ.campo.isConnected) {
      var cx = lk; while (!cx.parentElement.classList.contains('MuiToolbar-root')) cx = cx.parentElement;
      cx.after(BQ.campo);
      BQ.campo.pfLargo = largo();
    }
    return true;
  }
  /* o campo termina onde a lupa termina, como na Netflix; os links que ficariam por baixo somem enquanto ele esta aberto */
  function posCampo() {
    var f = BQ.campo, tb = f && f.parentElement, lk = tb && tb.querySelector(':scope > div.MuiBox-root a[href*="search"]');
    if (!lk) return;
    var L = largo(), ab = L && BQ.aberto, a = lk.getBoundingClientRect(), t = tb.getBoundingClientRect(), larg = 400;
    /* em Pedidos ele fica aberto o tempo todo: encolhe para nao cobrir o menu */
    if (L && BQ.ped) tb.querySelectorAll('.MuiStack-root > a').forEach(function (l) { var d = l.getBoundingClientRect(); if (d.width) larg = Math.min(larg, a.right - d.right - 16); });
    larg = Math.max(240, Math.round(larg));
    var esq = a.right - larg;
    f.classList.toggle('pf-largo', L);
    if (L && a.width) {
      f.style.setProperty('--pf-larg', larg + 'px');
      f.style.setProperty('--pf-dir', Math.round(t.right - a.right) + 'px');
      f.style.setProperty('--pf-topo', Math.round(a.top + a.height / 2 - t.top - 28) + 'px');
    }
    f.classList.toggle('pf-aberto', ab);
    tb.querySelectorAll('.MuiStack-root > a').forEach(function (l) { l.classList.toggle('pf-sob', ab && l.getBoundingClientRect().right > esq - 8); });
  }
  /* acompanha de perto a troca de pagina, em vez de esperar a proxima volta do relogio */
  function seguirBusca() {
    var fim = Date.now() + 2500;
    clearInterval(BQ.vigia);
    BQ.vigia = setInterval(function () {
      try { montarBusca(); } catch (e) { console.warn('[pobreflix] busca', e); }
      if (Date.now() > fim || (!BQ.indo && !BQ.limpou)) { clearInterval(BQ.vigia); document.documentElement.classList.remove('pf-busca-indo'); BQ.indo = BQ.limpou = false; }
    }, 50);
  }
  function irBuscar() {
    var tem = BQ.q.trim();
    if (rotaBusca()) {
      if (tem || !largo()) { executarBusca(); return; }
      BQ.limpou = true; BQ.indo = false; BQ.seq++;
      if (history.state && history.state.pfv) history.back(); else location.hash = '#/home';
      seguirBusca();
      return;
    }
    if (!tem || location.hash !== BQ.partida) return;
    BQ.indo = BQ.daqui = true; BQ.limpou = false;
    document.documentElement.classList.add('pf-busca-indo');
    location.hash = '#/search?pfq=' + encodeURIComponent(tem);
    seguirBusca();
  }
  window.addEventListener('hashchange', function () { if (CFG.busca && !BQ.indo && !BQ.limpou && BQ.campo) seguirBusca(); });
  window.addEventListener('resize', function () { if (BQ.campo) posCampo(); });
  /* ja no toque da lupa: o iPhone so abre o teclado se o foco vier do proprio toque */
  document.addEventListener('click', function (e) {
    var lk = e.target.closest && e.target.closest('header.MuiAppBar-root a[href*="search"]:not([href*="pfped"])');
    if (!lk || !CFG.busca || rotaPed() || !document.getElementById('pf-tema') || e.ctrlKey || e.metaKey || e.shiftKey || document.documentElement.classList.contains('layout-tv')) return;
    BQ.q = ''; BQ.f = '';
    if (!porCampo()) return;
    BQ.campo.pintar();
    if (largo()) { e.preventDefault(); e.stopPropagation(); BQ.aberto = true; posCampo(); }
    BQ.campo.querySelector('input').focus();
  }, true);

  function montarBusca() {
    var r = rotaBusca(), L = largo() && CFG.busca;
    var page = r && document.querySelector('#searchPage:not(.hide)');
    if (L) porCampo();                                              // recolhido, pronto para abrir
    var on = !!(page && porCampo());
    document.documentElement.classList.toggle('pf-busca-on', on);
    if (BQ.ped && r) campoPed();                                      // saiu de Pedidos direto para uma busca
    if (!r) {
      if (BQ.url !== null) {
        BQ.seq++; BQ.el = BQ.url = null;
        if (BQ.limpou && L) {                                       // apagou tudo: volta com o campo ainda aberto
          BQ.limpou = false;
          BQ.campo.querySelector('input').focus();
        } else {
          clearTimeout(BQ.timer);
          BQ.q = BQ.f = ''; BQ.aberto = false;
          if (BQ.campo && L) BQ.campo.pintar();
          else if (BQ.campo) { BQ.campo.remove(); BQ.campo = null; }
        }
      }
      if (BQ.campo && !L && BQ.campo.pfLargo) { BQ.campo.remove(); BQ.campo = null; BQ.aberto = false; }
      if (BQ.campo) posCampo();
      return;
    }
    if (!on) return;
    BQ.aberto = true;
    posCampo();
    var novo = !page.querySelector(':scope > #pf-busca'), inp = BQ.campo.querySelector('input');
    if (novo) {
      BQ.el = document.createElement('div');
      BQ.el.id = 'pf-busca';
      page.classList.add('pf-busca-pg');
      page.prepend(BQ.el);
    }
    if (novo || BQ.url !== location.hash) {
      if (BQ.limpou) return;
      if (BQ.indo) { BQ.q = inp.value; BQ.f = ''; }                 // pode ter digitado mais enquanto a pagina abria
      else { BQ.q = r.q; BQ.f = r.f; }
      BQ.url = location.hash;
      BQ.campo.pintar();
      if (!BQ.q || BQ.indo) inp.focus();
      BQ.indo = false;
      executarBusca();
    }
  }
  function camposBusca(q) {
    return Object.assign({ userId: window.ApiClient.getCurrentUserId(), Recursive: true, IncludeItemTypes: 'Movie,Series', Fields: CAMPOS_BIB,
      EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1 }, q);
  }
  function pedir(q, rota) { var A = window.ApiClient; return A.getJSON(A.getUrl(rota || 'Items', camposBusca(q))); }
  function semErro(p) { return p.catch(function (e) { console.warn('[pobreflix] busca', e); return { Items: [] }; }); }

  /* generos de filmes e series juntos, do que tem mais titulos para o que tem menos */
  var genBusca = null;
  async function generosBusca() {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    if (genBusca && genBusca.uid === uid && Date.now() - genBusca.em < 10 * 60e3) return genBusca.l;
    var r = await A.getJSON(A.getUrl('Genres', { userId: uid, IncludeItemTypes: 'Movie,Series', Recursive: true, Fields: 'ItemCounts' }));
    var tem = {};
    (r.Items || []).forEach(function (g) { tem[g.Name] = (g.MovieCount || 0) + (g.SeriesCount || 0); });
    var l = Object.keys(tem).filter(function (n) {
      return !Object.keys(PAR_GEN).some(function (p) { return PAR_GEN[p] === n && tem[p]; });
    }).map(function (n) { return { nome: n, n: tem[n] }; }).sort(function (a, b) { return b.n - a.n; });
    genBusca = { uid: uid, em: Date.now(), l: l };
    return l;
  }
  function filtroGen(n) { return { Genres: n + (PAR_GEN[n] ? '|' + PAR_GEN[n] : '') }; }

  /* recomendados: parecidos com os ultimos filmes vistos, misturados com titulos bem avaliados ainda nao vistos */
  var recBusca = null;
  async function recomendados() {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    if (recBusca && recBusca.uid === uid && Date.now() - recBusca.em < 30 * 60e3) return recBusca.l;
    var p = await buscarPerfil(uid).catch(function () { return { vistos: [] }; });
    var rs = await Promise.all(p.vistos.slice(0, 3).map(function (v) { return semErro(pedir({ limit: 12 }, 'Items/' + v.Id + '/Similar')); })
      .concat(semErro(pedir({ Filters: 'IsUnplayed', MinCommunityRating: 7, SortBy: 'Random', Limit: 40, EnableTotalRecordCount: false }))));
    var listas = rs.map(function (r) { return (r.Items || []).filter(function (i) { return /^(Movie|Series)$/.test(i.Type) && !(i.UserData && i.UserData.Played); }); });
    var l = [];
    for (var i = 0; i < 40; i++) listas.forEach(function (x) { if (x[i]) l.push(x[i]); });
    l = (await soNoAr(A, semRepetir(l).slice(0, 48))).slice(0, 30);
    if (l.length) recBusca = { uid: uid, em: Date.now(), l: l };
    return l;
  }

  /* ---- desenho ---- */
  function htmlCartaoBusca(it) {
    if (!emRetrato()) return htmlCartaoBib(it);
    itensVistos[it.Id] = it;
    var t = it.ImageTags && it.ImageTags.Primary;
    return '<div class="card pf-bposter" data-pf="1" data-id="' + it.Id + '" data-type="' + it.Type + '" data-serverid="' + window.ApiClient.serverId() + '" data-isfolder="' + (it.IsFolder ? 'true' : 'false') + '" data-mediatype="' + (it.MediaType || '') + '">' +
      '<div class="cardBox"><div class="cardScalable"><div class="cardPadder"></div><a class="cardImageContainer cardContent" href="' + detalhes(it.Id) + '" aria-label="' + esc(it.Name || '') + '"' +
      (t ? ' data-pf-bg="' + esc(urlImagem(it.Id, 'Primary', t)) + '">' : '><span class="pf-ctit">' + esc(it.Name || '') + '</span>') + '</a></div></div></div>';
  }
  function htmlGrade(itens, titulo) {
    return '<div class="homeSectionsContainer pf-bsbloco">' + (titulo ? '<h2>' + esc(titulo) + '</h2>' : '') + '<div class="pf-bsgrade">' + itens.map(htmlCartaoBusca).join('') + '</div></div>';
  }
  /* celular: recomendados em lista, com o botao de assistir */
  function htmlLista(itens, titulo) {
    var A = window.ApiClient;
    return '<div class="pf-bsbloco pf-bslista"><h2>' + esc(titulo) + '</h2>' + itens.slice(0, 15).map(function (it) {
      itensVistos[it.Id] = it;
      var e = escolherImagem(it, false);
      return '<div class="card pf-blinha" data-pf="1" data-id="' + it.Id + '" data-type="' + it.Type + '" data-serverid="' + A.serverId() + '"><div class="pf-blimg"' + (e.img ? ' data-pf-bg="' + esc(e.img) + '"' : '') + '></div>' +
        '<a href="' + detalhes(it.Id) + '">' + esc(it.Name || '') + '</a><button type="button" class="pf-bltocar" aria-label="Assistir ' + esc(it.Name || '') + '">' + ICO_B.tocar + '</button></div>';
    }).join('') + '</div>';
  }
  function htmlSugestoes(titulo, l) {
    if (!l.length) return '';
    return '<div class="pf-bssug"><p>' + titulo + '</p><div class="pf-bschips scrollX">' + l.map(function (s) {
      return '<button type="button" class="pf-chip' + (s.f && s.f === BQ.f ? ' on' : '') + '" data-f="' + esc(s.f || '') + '" data-q="' + esc(s.q || s.n) + '">' + (s.col ? ICO_B.colecao : '') + '<span>' + esc(s.n) + '</span></button>';
    }).join('') + '</div></div>';
  }
  function htmlNada(q) {
    if (PEDIR) return '<div class="pf-bsnada pf-bsnada-ped"><h2>Nenhum resultado para \u201c' + esc(q) + '\u201d</h2><p>Confira se o nome está certo ou faça um pedido.</p><a class="pf-bspedir" href="' + esc(linkPedir(q)) + '">Fazer um pedido</a></div>';
    return '<div class="pf-bsnada"><p>Não encontramos resultados para "' + esc(q) + '".</p><p>Sugestões:</p><ul><li>Tente palavras-chave diferentes</li><li>Busque por filme, série, ator ou diretor</li><li>Busque um gênero, como comédia, romance ou ação</li></ul>' +
      (PEDIDOS ? '<a class="pf-bspedir" href="' + esc(PEDIDOS.replace(/\/+$/, '') + '/search?query=' + encodeURIComponent(q)) + '" target="_blank" rel="noopener">Fazer um pedido</a>' : '') + '</div>';
  }
  function chipsGenero(l) { return l.slice(0, 14).map(function (g) { return { n: nomeGen(g.nome), f: 'g:' + g.nome }; }); }

  function pintarBusca(html) {
    var el = BQ.el, rol = el.querySelector('.pf-bschips'), px = rol && BQ.f ? rol.scrollLeft : 0;
    el.innerHTML = html;
    if (px && el.querySelector('.pf-bschips')) el.querySelector('.pf-bschips').scrollLeft = px;
    el.querySelectorAll('.pf-chip').forEach(function (b) {
      b.onclick = function () {
        clearTimeout(BQ.timer);
        BQ.q = b.getAttribute('data-q'); BQ.f = b.getAttribute('data-f');
        BQ.campo.pintar();
        window.scrollTo(0, 0);
        executarBusca();
      };
    });
    el.querySelectorAll('.pf-bltocar').forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); tocar(itensVistos[b.closest('.card').getAttribute('data-id')]); };
    });
    el.querySelectorAll('.pf-bsgrade').forEach(arrumarCartoes);
    observarImagens(el);
  }

  /* "Homem de Ferro 2" e "Homem de Ferro 3" viram a sugestao "Homem de Ferro" */
  function familias(itens, nq, fora) {
    var n = {}, nome = {};
    itens.forEach(function (it) {
      var b = (it.Name || '').replace(/\s*(:|\s[-\u2013])\s.*$/, '').replace(/\s+(\d{1,2}|[IVX]+)$/, '').trim(), k = semAcento(b);
      if (b.length < 3 || k === nq || k.indexOf(nq) < 0) return;
      n[k] = (n[k] || 0) + 1; nome[k] = nome[k] || b;
    });
    return Object.keys(n).filter(function (k) { return n[k] > 1 && !fora[k]; }).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 3)
      .map(function (k) { return { n: nome[k], q: nome[k] }; });
  }

  async function buscarTexto(q, vale) {
    var A = window.ApiClient, nq = semAcento(q), uid = A.getCurrentUserId();
    var r = await Promise.all([
      pedir({ SearchTerm: q, Limit: 120 }),
      semErro(pedir({ SearchTerm: q, IncludeItemTypes: 'BoxSet', Limit: 4 })),
      nq.length < 2 ? { Items: [] } : semErro(A.getJSON(A.getUrl('Persons', { userId: uid, searchTerm: q, limit: 20, EnableImages: false }))),
      generosBusca().catch(function () { return []; }),
      nq.length < 2 ? [] : buscarSagas().catch(function () { return []; })
    ]);
    if (!vale()) return;
    var itens = semRepetir(r[0].Items);
    var pes = (r[2].Items || []).filter(function (p) { return (' ' + semAcento(p.Name)).indexOf(' ' + nq) >= 0; })
      .sort(function (a, b) { return (semAcento(b.Name).indexOf(nq) === 0) - (semAcento(a.Name).indexOf(nq) === 0); });
    var gens = nq.length < 3 ? [] : r[3].filter(function (g) { return semAcento(nomeGen(g.nome)).indexOf(nq) === 0; });

    /* poucos titulos com esse nome: completa com os da pessoa ou do genero procurado */
    var extra = [];
    if (gens.length && semAcento(nomeGen(gens[0].nome)) === nq) extra.push(pedir(Object.assign({ SortBy: 'PremiereDate', SortOrder: 'Descending', Limit: 60 }, filtroGen(gens[0].nome))));
    if (pes.length && (semAcento(pes[0].Name) === nq || itens.length < 6 && nq.length > 3))
      extra.push(pedir({ PersonIds: pes[0].Id, SortBy: 'PremiereDate', SortOrder: 'Descending', Limit: 60 }));
    if (extra.length) {
      (await Promise.all(extra.map(semErro))).forEach(function (x) { itens = itens.concat(x.Items || []); });
      if (!vale()) return;
      itens = semRepetir(itens);
    }

    var usados = {};
    var onde = function (s) { return (' ' + semAcento(s.nome)).indexOf(' ' + nq); };
    var cols = r[4].filter(function (s) { return onde(s) >= 0; }).sort(function (a, b) { return onde(a) - onde(b) || b.filmes.length - a.filmes.length; });
    (r[1].Items || []).forEach(function (c) { if (!cols.some(function (s) { return s.id === c.Id; })) cols.push({ id: c.Id, nome: nomeSaga(c.Name) }); });
    cols = cols.slice(0, 4).map(function (s) {
      usados[semAcento(s.nome)] = 1;
      return { n: 'Coleção ' + s.nome, q: s.nome, f: 'c:' + s.id, col: 1 };
    });
    var sug = cols.concat(familias(itens, nq, usados), gens.slice(0, 3).map(function (g) { return { n: nomeGen(g.nome), f: 'g:' + g.nome }; }),
      pes.slice(0, 4).map(function (p) { return { n: p.Name, f: 'p:' + p.Id }; }));

    var html = htmlSugestoes('Mais títulos para explorar:', sug);
    if (itens.length) {
      var sim = [];
      if (itens.length < 6) {
        var ja = {}, kja = function (i) { return (i.Name || '').toLowerCase() + '|' + (i.ProductionYear || ''); }; itens.forEach(function (i) { ja[i.Id] = ja[kja(i)] = 1; });
        sim = semRepetir((await semErro(pedir({ limit: 20 }, 'Items/' + itens[0].Id + '/Similar'))).Items).filter(function (i) { return /^(Movie|Series)$/.test(i.Type) && !ja[i.Id] && !ja[kja(i)]; });
        if (!vale()) return;
      }
      pintarBusca(html + htmlGrade(itens) + (PEDIR ? '<div class="pf-bsoutro"><span>Procurando outro título?</span><a class="pf-bspedir" href="' + esc(linkPedir(q)) + '">Fazer um pedido</a></div>' : '') + (sim.length > 3 ? htmlGrade(sim, 'Talvez você também goste') : ''));
      return;
    }
    var rec = PEDIR ? [] : await recomendados().catch(function () { return []; });
    if (vale()) pintarBusca(html + htmlNada(q) + (rec.length ? htmlGrade(rec.slice(0, 18), 'Talvez você goste') : ''));
  }

  async function buscarFiltro(q, f, vale) {
    var tipo = f.charAt(0), id = f.slice(2), PAG = 48;
    var qs = tipo === 'g' ? Object.assign({ SortBy: 'PremiereDate', SortOrder: 'Descending' }, filtroGen(id))
      : tipo === 'p' ? { PersonIds: id, SortBy: 'PremiereDate', SortOrder: 'Descending' } : { ParentId: id, SortBy: 'PremiereDate', SortOrder: 'Ascending' };
    var ja = {};
    var pagina = async function (ini) {
      var r = await pedir(Object.assign({ StartIndex: ini, Limit: PAG }, qs));
      return { total: r.TotalRecordCount || 0, itens: (r.Items || []).filter(function (it) {
        var k = semAcento(it.Name) + '|' + (it.ProductionYear || '');
        return ja[k] ? false : (ja[k] = true);
      }) };
    };
    var r = await Promise.all([pagina(0), tipo === 'g' ? generosBusca().catch(function () { return []; }) : []]);
    if (!vale()) return;
    var p = r[0];
    pintarBusca((tipo === 'g' ? htmlSugestoes('Gêneros:', chipsGenero(r[1])) : '') + (p.itens.length ? htmlGrade(p.itens) : htmlNada(q)));
    var resto = [];
    for (var i = PAG; i < p.total; i += PAG) (function (i) { resto.push(async function () { return (await pagina(i)).itens.map(htmlCartaoBusca).join(''); }); })(i);
    if (resto.length && BQ.el.querySelector('.pf-bsgrade')) aosPoucos(BQ.el.querySelector('.pf-bsgrade'), resto, 1);
  }

  async function executarBusca() {
    var n = ++BQ.seq, el = BQ.el, q = BQ.q.trim(), f = BQ.f;
    if (!el || !rotaBusca()) return;
    var vale = function () { return n === BQ.seq && el === BQ.el && el.isConnected; };
    gravarBusca();
    el.classList.add('pf-bsespera');
    try {
      if (f) await buscarFiltro(q, f, vale);
      else if (q) await buscarTexto(q, vale);
      else {
        var r = await Promise.all([generosBusca().catch(function () { return []; }), recomendados()]);
        if (vale()) pintarBusca(htmlSugestoes('Buscar por gênero:', chipsGenero(r[0])) + (!r[1].length ? '' : emRetrato() ? htmlLista(r[1], 'Recomendados para você') : htmlGrade(r[1], 'Recomendados para você')));
      }
    } catch (e) {
      console.warn('[pobreflix] busca', e);
      if (vale()) el.innerHTML = '<div class="pf-bsnada"><p>Não foi possível buscar agora. Tente de novo.</p></div>';
    } finally {
      if (vale()) el.classList.remove('pf-bsespera');
    }
  }
  /* virou o aparelho: cartazes em pe <-> deitados */
  var retratoAntes = emRetrato();
  window.addEventListener('resize', function () {
    if (retratoAntes === emRetrato()) return;
    retratoAntes = emRetrato();
    if (BQ.el && BQ.el.isConnected && rotaBusca()) executarBusca();
  });

  /* ---------- liga/desliga conforme o usuario ---------- */
  /* o player fica num arquivo separado: espera a tela inicial aparecer, ou o primeiro video */
  /* o app do Android abre os videos num player proprio, fora da pagina: pede que use o da pagina */
  function videoNaPagina() {
    var x = window.ExoPlayer;
    if (!x) return false;
    x.canPlayItem = function () { return false; };
    return true;
  }
  if (window.NativePlayer && CFG.player && CFG.android) {
    var tNativo = setInterval(function () { if (videoNaPagina()) clearInterval(tNativo); }, 200);
  }

  /* o botao de pular do Jellyfin aparece antes de o player terminar de montar: ja comeca escondido.
     se o player falhar, a classe sai e ele volta */
  if (CFG.player) {
    var semPular = document.createElement('style');
    semPular.textContent = 'html.pf-sem-pular:not(.layout-tv) .skip-button-container{visibility:hidden!important;pointer-events:none!important}';
    document.head.appendChild(semPular);
    document.documentElement.classList.add('pf-sem-pular');
  }

  var playerPedido = false, inicioEm = Date.now();
  function carregarPlayer() {
    if (playerPedido || !CFG.player || Date.now() - inicioEm < 4000 && !/^#\/video/.test(location.hash)) return;
    playerPedido = true;
    var s = document.createElement('script');
    s.src = BASE + 'pobreflix-player.js?v=' + VER;
    s.setAttribute('data-ainda', CFG.ainda ? '1' : '0');
    s.onerror = function () { document.documentElement.classList.remove('pf-sem-pular'); };
    document.head.appendChild(s);
  }

  /* ---------- inicial vazia ----------
     Ao sair do video o Jellyfin monta a inicial de novo e pede as bibliotecas ao servidor. Se
     esse pedido falha ou nunca responde (comum no iPhone depois de minutos de video, com a
     conexao antiga ja morta), ele nao tenta outra vez e a tela fica preta. Aqui: pede para
     remontar aos 2,5 s e aos 6 s; se nao adiantar e o servidor responder, recarrega a pagina. */
  var inicialVazia = { sec: null, em: 0, n: 0, prox: 0, vendo: false };
  function vigiarInicial(naInicial) {
    var v = inicialVazia, agora = Date.now();
    var sec = naInicial ? document.querySelector('.homePage:not(.hide) .tabContent[data-index="0"] .sections') : null;
    if (!naInicial || (sec && sec.childElementCount)) { v.em = 0; return; }
    if (!v.em || v.sec !== sec) { v.sec = sec; v.em = agora; v.n = 0; v.prox = agora + 2500; return; }
    if (agora < v.prox || v.vendo) return;
    v.n++;
    if (v.n <= 2) {
      v.prox = agora + (v.n === 1 ? 3500 : 2000);
      if (sec) sec.dispatchEvent(new CustomEvent('settingschange'));
      return;
    }
    v.prox = agora + 5000;
    var ultima = 0;
    try { ultima = +sessionStorage.getItem('pf-recarga') || 0; } catch (e) { return; }
    if (agora - ultima < 120e3) {   // nunca recarrega em repeticao: so segue pedindo para remontar
      if (sec) sec.dispatchEvent(new CustomEvent('settingschange'));
      return;
    }
    v.vendo = true;
    var corta = window.AbortController ? new AbortController() : null;
    var tp = setTimeout(function () { v.vendo = false; if (corta) corta.abort(); }, 5000);
    fetch(window.ApiClient.getUrl('System/Info/Public'), { cache: 'no-store', signal: corta ? corta.signal : undefined }).then(function (r) {
      if (!r.ok || !v.em || !v.vendo) return;   // fora do ar, ou a tela ja apareceu
      try { sessionStorage.setItem('pf-recarga', String(Date.now())); } catch (e) { return; }
      location.reload();
    }).catch(function () { /* sem conexao: tenta de novo daqui a pouco */ }).then(function () { clearTimeout(tp); v.vendo = false; });
  }

  /* ---------- aplicativo ----------
     O navegador ja deixa instalar o Jellyfin; o servidor troca o nome e o icone pelos de quem
     instalou o plugin. Aqui fica o aviso de que da para instalar, uma vez so em cada aparelho.
     Nao aparece nos apps do Jellyfin, na TV nem para quem ja instalou. No iPhone a pagina nao
     pode instalar sozinha, entao o aviso diz onde tocar. */
  var APP = { pedido: null, visto: false, desde: 0 };
  (function () {
    var ua = navigator.userAgent;
    var apple = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    APP.apple = apple && window.isSecureContext && /Safari\//.test(ua) && !/Instagram|FBAN|FBAV|GSA\//.test(ua);
    /* desde o iOS 26 o Compartilhar pode estar dentro do botao de tres pontos */
    APP.pontos = +(ua.match(/Version\/(\d+)/) || [])[1] >= 26;
    try { APP.visto = localStorage.getItem('pf-app') === '1'; } catch (e) { /* sem armazenamento */ }
    if (navigator.standalone || matchMedia('(display-mode: standalone)').matches || window.NativeShell || window.NativeInterface || window.NativePlayer || /Tizen|Web0S|SmartTV|SMART-TV/i.test(ua)) APP.visto = true;
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); APP.pedido = e; });
    window.addEventListener('appinstalled', function () { appVisto(); fecharApp(); });
    /* tela de abertura: o iPhone nao usa o manifesto, pede uma imagem do tamanho exato da tela */
    if (apple && (CFG.logo || CFG.icone)) {
      var px = window.devicePixelRatio || 1, l = Math.round(Math.min(screen.width, screen.height) * px), a = Math.round(Math.max(screen.width, screen.height) * px);
      [['portrait', l, a], ['landscape', a, l]].forEach(function (o) {
        var k = document.createElement('link');
        k.rel = 'apple-touch-startup-image'; k.media = '(orientation: ' + o[0] + ')'; k.href = pecaMarca('abertura-' + o[1] + 'x' + o[2]);
        document.head.appendChild(k);
      });
    }
  })();

  function appVisto() {
    APP.visto = true;
    try { localStorage.setItem('pf-app', '1'); } catch (e) { /* sem armazenamento: vale so ate recarregar */ }
  }

  function fecharApp() { var v = document.getElementById('pf-app'); if (v) v.remove(); }

  function avisoApp(home) {
    var v = document.getElementById('pf-app');
    if (!home) { APP.desde = 0; if (v) fecharApp(); return; }
    if (v || APP.visto || !CFG.app || !(APP.pedido || APP.apple)) return;
    if (!home.querySelector('.verticalSection') || document.querySelector('#pf-painel, #pf-menuct, #pf-fotos, #pf-quem, #pf-apoio, .dialogContainer .dialog')) { APP.desde = 0; return; }
    if (!APP.desde) APP.desde = Date.now();
    if (Date.now() - APP.desde < 5000) return;
    var cel = matchMedia('(hover: none)').matches;
    v = document.createElement('div');
    v.id = 'pf-app'; v.setAttribute('role', 'region'); v.setAttribute('aria-label', 'Instalar aplicativo');
    v.innerHTML = (CFG.icone ? '<img alt="" src="' + pecaMarca('icone-192') + '">' : '<span class="pf-app-i">' + esc(Array.from(CFG.nome)[0].toUpperCase()) + '</span>') +
      '<div><strong>' + esc(CFG.nome) + ' como aplicativo</strong>' +
      (APP.pedido ? '<p>' + (cel ? 'Abre direto da tela inicial, em tela cheia.' : 'Abre em janela própria, sem a barra do navegador.') + '</p>'
        : '<p>Toque em <span class="pf-app-c">' + ICO_COMPARTILHAR + 'Compartilhar</span>' + (APP.pontos ? ' (fica no botão <b>•••</b>)' : '') + ' e depois em <b>Adicionar à Tela de Início</b>.</p>') + '</div>' +
      '<div class="pf-app-b">' + (APP.pedido ? '<button type="button" data-a="nao">Agora não</button><button type="button" data-a="sim">Instalar</button>' : '<button type="button" data-a="nao">Entendi</button>') + '</div>';
    v.onclick = function (e) {
      var b = e.target.closest('button[data-a]');
      if (!b) return;
      var p = APP.pedido;
      appVisto(); fecharApp();
      if (b.getAttribute('data-a') === 'sim' && p) { APP.pedido = null; Promise.resolve(p.prompt()).catch(function (er) { console.warn('[pobreflix] instalar', er); }); }
    };
    document.body.appendChild(v);
    /* so conta como visto depois de alguns segundos na tela */
    setTimeout(function () { if (v.isConnected) appVisto(); }, 4000);
  }
  var ICO_COMPARTILHAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"/></svg>';

  /* painel do servidor, paginas de plugins e gerenciador de metadados: tem menu lateral proprio */
  function marcarGerencia() { document.documentElement.classList.toggle('pf-gerencia', /^#\/(dashboard|configurationpage|metadata)\b/i.test(location.hash)); }
  window.addEventListener('hashchange', marcarGerencia);

  function sincronizar() {
    marcarGerencia();
    /* o Jellyfin escreve o nome do servidor na aba do navegador */
    if (CFG.nome !== CFG.servidor && document.title === CFG.servidor) document.title = CFG.nome;
    try { if (CFG.login) montarLogin(); } catch (e) { console.warn('[pobreflix] login', e); }
    /* vale para qualquer usuario logado; na tela de login fica o visual padrao */
    var uid = usuario();
    if (uid !== ultimoUsuario) {
      /* trocou de conta: refaz o menu (cada usuario tem suas bibliotecas) e o destaque */
      ultimoUsuario = uid;
      acessoN = 0; acessoEm = 0; acessoAdmin = null;
      bibliotecas = null; escolha = null; heroEspera = 0; DISP = {}; top10 = null; semana = null; perfil = null; recBusca = null; genBusca = null; sagasProm = null;
      ['pf-mob', 'pf-hero', 'pf-top10', 'pf-top10-s', 'pf-semana', 'pf-temas', 'pf-app'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
    }
    var admin = !!uid;
    if (admin) marcarForaDoAr().catch(function (e) { console.warn('[pobreflix] fora do ar', e); });
    if (admin && !tema) {
      tema = document.createElement('link');
      tema.rel = 'stylesheet'; tema.id = 'pf-tema'; tema.href = BASE + 'pobreflix-tema.css?v=' + VER;
      document.head.appendChild(tema);
      if (VELHO) temaVelho(tema);
    }
    if (!admin) {
      if (tema) { tema.remove(); tema = null; }
      var h = document.getElementById('pf-hero'); if (h) h.remove();
      var mb = document.getElementById('pf-mob'); if (mb) mb.remove();
      document.documentElement.classList.remove('pf-conta'); ctRapida = null;
      if (window.PFTV && window.PFTV.sincronizar) window.PFTV.sincronizar();
      escolha = null; bibliotecas = null; FOTO.uid = null; fecharFotos('navegou'); fecharApoio('navegou');
      return;
    }
    if (window.PFCT) window.PFCT.sincronizar(uid);
    document.documentElement.classList.toggle('pf-infantil', !!(window.PFCT && window.PFCT.infantil()));
    if (ehTv() && CFG.tv) { carregarPlayer(); ligarTv(); return; }
    carregarPlayer();
    trocou();                                                         // antes de qualquer montagem: e aqui que a troca as vezes aparece primeiro
    montarMenu();
    montarPedidos();
    montarApoio();
    caberNoTopo();
    try { montarPerfil(); montarConta(); } catch (e) { console.warn('[pobreflix] perfil e conta', e); }
    try { verFoto(); marcarMenu(); verAcesso(); } catch (e) { console.warn('[pobreflix] foto e pedidos de acesso', e); }
    try { montarBib(); } catch (e) { console.warn('[pobreflix] biblioteca', e); }
    try { montarMeu(); } catch (e) { console.warn('[pobreflix] meu', e); }
    try { marcarContinuar(); } catch (e) { console.warn('[pobreflix] continuar', e); }
    try { montarBusca(); } catch (e) { console.warn('[pobreflix] busca', e); }
    try { montarPed(); campoPed(); rolouPed(); } catch (e) { console.warn('[pobreflix] pedidos', e); }
    var naInicial = /^#\/home(\?|$)/.test(location.hash) && !/[?&]tab=[1-9]/.test(location.hash);
    try { vigiarInicial(naInicial); } catch (e) { console.warn('[pobreflix] inicial', e); }
    if (!naInicial) { avisoApp(null); return; }
    var home = document.querySelector('.tabContent.is-active .homeSectionsContainer') || document.querySelector('.homeSectionsContainer');
    if (home && home.querySelector('.verticalSection') && !home.querySelector(':scope > #pf-hero')) montarDestaque(home);
    if (home && home.querySelector('.verticalSection')) { if (CFG.top10) montarTop10(home); if (CFG.novidades) montarSemana(home); if (CFG.temas || CFG.sagas) montarTemas(home); }
    if (home) { arrumarCartoes(home); montarSetas(home); }
    try { avisoApp(home); } catch (e) { console.warn('[pobreflix] aplicativo', e); }
  }

  /* ---------- TV ----------
     No modo TV do Jellyfin a tela inicial e outra, feita para o controle (pobreflix-tv.js). */
  function ehTv() { return document.documentElement.classList.contains('layout-tv'); }
  var tvPedida = false;
  function ligarTv() {
    if (CFG.foto) { try { verFoto(); } catch (e) { console.warn('[pobreflix] foto', e); } }
    if (window.PFTV && window.PFTV.sincronizar) { window.PFTV.sincronizar(); return; }
    if (tvPedida) return;
    tvPedida = true;
    window.PFTV = { cfg: CFG, marca: pecaMarca, esc: esc, tocar: tocar, faixas: faixas, escolher: escolher, buscarSemana: buscarSemana, buscarTop10: buscarTop10,
      buscarSagas: buscarSagas, sagaDe: sagaDe, filmesDaSaga: filmesDaSaga, nomeSaga: nomeSaga, itensPorId: itensPorId, prepararTemas: prepararTemas,
      listarGeneros: listarGeneros, generosBusca: generosBusca, nomeGen: nomeGen, filtroGenero: filtroGenero, recomendados: recomendados,
      semRepetir: semRepetir, noArPrimeiro: noArPrimeiro, conferirIds: conferirIds, foraDoAr: foraDoAr, textoSelo: textoSelo, buscarDados: buscarDados,
      duracao: duracao, seloIdade: seloIdade, pessoas: pessoas, semAcento: semAcento, removerDeContinuar: removerDeContinuar, numeros: NUM_T10,
      foto: CFG.foto ? function () { if (!FOTO.dados) return false; abrirFotos(); return true; } : null,
      pedidos: !PEDIR ? null : function () {
        if (window.PFPED && window.PFPED.util) return Promise.resolve(window.PFPED.util);
        return new Promise(function (ok, erro) { carregarPed(function () { ok(window.PFPED.util); }, erro); });
      } };
    var s = document.createElement('script');
    s.src = BASE + 'pobreflix-tv.js?v=' + VER;
    s.onerror = function () { tvPedida = false; };
    document.head.appendChild(s);
  }

  /* navegador antigo de TV: escreve por extenso o que ele nao entende (:is e inset) */
  var VELHO = !(window.CSS && CSS.supports && CSS.supports('selector(:is(a))'));
  function cssVelho(css) {
    function partir(s) {
      var r = [], n = 0, i = 0, a = 0;
      for (; i < s.length; i++) { var c = s.charAt(i); if (c === '(' || c === '[') n++; else if (c === ')' || c === ']') n--; else if (c === ',' && !n) { r.push(s.slice(a, i)); a = i + 1; } }
      r.push(s.slice(a)); return r;
    }
    function abrirIs(s) {
      var i = s.indexOf(':is('); if (i < 0) return [s];
      var n = 1, j = i + 4;
      while (j < s.length && n) { var c = s.charAt(j++); if (c === '(') n++; else if (c === ')') n--; }
      var r = [];
      partir(s.slice(i + 4, j - 1)).forEach(function (p) { r = r.concat(abrirIs(s.slice(0, i) + p.trim() + s.slice(j))); });
      return r;
    }
    return css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[{};])(\s*)([^{};@]*:is\([^{};]*)\{/g, function (t, a, b, sel) {
      return a + b + [].concat.apply([], partir(sel).map(abrirIs)).join(',') + '{';
    }).replace(/([{;\s])inset:([^;}!]+)/g, function (t, a, v) {
      var p = v.trim().match(/(?:[^\s(]+\([^)]*\)|\S)+/g) || ['0'];
      return a + 'top:' + p[0] + ';right:' + (p[1] || p[0]) + ';bottom:' + (p[2] || p[0]) + ';left:' + (p[3] || p[1] || p[0]);
    });
  }
  function temaVelho(link) {
    fetch(link.href).then(function (r) { return r.text(); }).then(function (t) {
      if (tema !== link) return;
      var st = document.createElement('style'); st.id = 'pf-tema'; st.textContent = cssVelho(t);
      link.replaceWith(st); tema = st;
    }).catch(function (e) { console.warn('[pobreflix] tema', e); });
  }
  if (VELHO) {
    /* os estilos escritos pelo proprio plugin passam por aqui tambem */
    new MutationObserver(function (l) {
      l.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) {
        if (n.tagName === 'STYLE' && /^pf-/.test(n.id) && !n.pfOk && /:is\(|inset:/.test(n.textContent)) { n.pfOk = true; n.textContent = cssVelho(n.textContent); }
      }); });
    }).observe(document.head, { childList: true });
  }

  /* ---------- fileiras: todos os cartoes deitados, com logotipo ---------- */
  var arrumando = false;

  /* 480 cobre o cartao e a previa na maioria das telas; so telas grandes e densas pedem 720 */
  var LARG_CARTAO = window.innerWidth > 1000 && window.devicePixelRatio > 1.4 || window.innerWidth > 2000 ? 720 : 480;

  function urlImagem(id, tipo, tag, idx) {
    var A = window.ApiClient;
    return A.getUrl('Items/' + id + '/Images/' + tipo + (idx != null ? '/' + idx : ''), { maxWidth: LARG_CARTAO, tag: tag, quality: 85 });
  }

  /* escolhe a imagem deitada e se precisa do logotipo por cima */
  function escolherImagem(it, jaDeitado) {
    var t = it.ImageTags || {};
    var logo = t.Logo ? urlImagem(it.Id, 'Logo', t.Logo)
      : it.ParentLogoImageTag ? urlImagem(it.ParentLogoItemId, 'Logo', it.ParentLogoImageTag) : null;
    if (jaDeitado) {
      /* episodios em "A seguir" mostram a cena do episodio: poe o logotipo da serie */
      return { img: null, logo: (it.Type === 'Episode' && t.Primary) ? logo : null };
    }
    if (t.Thumb) return { img: urlImagem(it.Id, 'Thumb', t.Thumb), logo: null };
    if (it.BackdropImageTags && it.BackdropImageTags.length) return { img: urlImagem(it.Id, 'Backdrop', it.BackdropImageTags[0], 0), logo: logo, tit: !logo };
    /* colecao sem imagem deitada: usa a do primeiro filme */
    if (it.pfSaga) return { img: urlImagem(it.pfSaga.filmes[0][0], 'Backdrop', '', 0), logo: logo, tit: !logo };
    if (it.ParentThumbImageTag) return { img: urlImagem(it.ParentThumbItemId, 'Thumb', it.ParentThumbImageTag), logo: null };
    if (it.ParentBackdropImageTags && it.ParentBackdropImageTags.length) return { img: urlImagem(it.ParentBackdropItemId, 'Backdrop', it.ParentBackdropImageTags[0], 0), logo: logo, tit: !logo };
    return { img: null, logo: logo, tit: !logo };
  }

  function aplicarCartao(c, it) {
    var box = c.querySelector('.cardImageContainer');
    if (!it || !box || it.Type === 'CollectionFolder' || it.Type === 'UserView') return;
    var e = escolherImagem(it, c.classList.contains('overflowBackdropCard'));
    if (e.img) {
      box.classList.remove('lazy');
      box.removeAttribute('data-src');
      box.style.backgroundImage = '';
      box.setAttribute('data-pf-bg', e.img);
      var canvas = box.querySelector('canvas'); if (canvas) canvas.remove();
    }
    box.querySelectorAll('.pf-clogo,.pf-ctit').forEach(function (x) { x.remove(); });
    if (e.logo) {
      var im = document.createElement('img');
      im.className = 'pf-clogo'; im.alt = ''; im.loading = 'lazy'; im.src = e.logo;
      im.onerror = function () { im.remove(); };
      box.appendChild(im);
      box.classList.add('pf-escurecer');
    } else if (e.tit) {
      var s = document.createElement('span');
      s.className = 'pf-ctit'; s.textContent = it.SeriesName || (it.Type === 'BoxSet' ? nomeSaga(it.Name) : it.Name) || '';
      box.appendChild(s);
      box.classList.add('pf-escurecer');
    }
  }

  function nada() { return Promise.resolve(); }

  async function arrumarCartoes(home) {
    var novos = [];
    /* ao trocar de aba o Jellyfin chama pause/resume em toda .itemsContainer: sem isto a tela quebra */
    home.querySelectorAll('.pf-rolar > .itemsContainer').forEach(function (x) { if (!x.pause) { x.pause = nada; x.resume = nada; } });
    /* cartoes nossos: os dados ja estao aqui; so os do Jellyfin precisam de consulta */
    home.querySelectorAll('.card[data-id]:not([data-pf])').forEach(function (c) {
      var it = itensVistos[c.getAttribute('data-id')];
      if (it) { c.setAttribute('data-pf', '1'); aplicarCartao(c, it); } else novos.push(c);
    });
    observarImagens(home); porSelos(home);
    if (arrumando || !novos.length) return;
    arrumando = true;
    novos = novos.slice(0, 60);
    novos.forEach(function (c) { c.setAttribute('data-pf', '1'); });
    try {
      var A = window.ApiClient;
      var ids = novos.map(function (c) { return c.getAttribute('data-id'); }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      var r = await A.getJSON(A.getUrl('Items', {
        userId: A.getCurrentUserId(), ids: ids.join(','), enableImageTypes: 'Primary,Backdrop,Thumb,Logo', fields: 'ParentId,DateCreated,DateLastMediaAdded'
      }));
      (r.Items || []).forEach(function (it) { itensVistos[it.Id] = it; });
      novos.forEach(function (c) { aplicarCartao(c, itensVistos[c.getAttribute('data-id')]); });
      observarImagens(home); porSelos(home);
    } catch (err) {
      console.warn('[pobreflix] fileiras', err);
    } finally {
      arrumando = false;
    }
  }
  /* setas laterais que andam uma "pagina" de cartoes */
  var SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4.5l7.5 7.5L9 19.5"/></svg>';

  function atualizarSetas(sec) {
    var sc = sec.querySelector('.emby-scroller');
    var esq = sec.querySelector(':scope > .pf-seta.esq'), dir = sec.querySelector(':scope > .pf-seta.dir');
    if (!sc || !esq || !dir) return;
    var um = sc.querySelector('.card');
    var alt = um ? um.offsetHeight : sc.offsetHeight - 24, meio = sc.offsetTop + 8 + alt / 2;
    [esq, dir].forEach(function (b) { b.style.top = Math.round(meio - 28) + 'px'; b.style.setProperty('--pf-alt', alt + 'px'); });
    var p = posicao(sc);
    esq.classList.toggle('fim', p <= 4);
    dir.classList.toggle('fim', p >= limite(sc) - 4);
  }

  /* o rolador do Jellyfin (emby-scroller) pode mover por transform, nao pela rolagem comum */
  function posicao(sc) { return sc.getScrollPosition ? sc.getScrollPosition() : sc.scrollLeft; }
  /* movida por transform, a fileira "encolhe" o scrollWidth no tanto que ja andou: soma de volta */
  function limite(sc) {
    var dentro = sc.querySelector('.scrollSlider, .itemsContainer'), m = dentro ? getComputedStyle(dentro).transform : 'none';
    return sc.scrollWidth - sc.clientWidth + (m && m !== 'none' ? Math.max(0, -new DOMMatrix(m).m41) : 0);
  }
  function irPara(sc, p) {
    p = Math.max(0, Math.min(p, limite(sc)));
    if (sc.scrollToPosition) sc.scrollToPosition(p, false); else sc.scrollTo({ left: p, behavior: 'smooth' });
  }

  function montarSetas(home) {
    [].slice.call(home.querySelectorAll('.verticalSection')).forEach(function (sec) {
      var sc = sec.querySelector('.emby-scroller');
      if (!sc || !sec.querySelector('.card') || sec.querySelector(':scope > .pf-seta')) return;
      ['esq', 'dir'].forEach(function (lado) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'pf-seta ' + lado;
        b.setAttribute('aria-label', lado === 'esq' ? 'Voltar' : 'Ver mais títulos');
        b.innerHTML = lado === 'esq' ? SETA.replace('<svg', '<svg style="transform:scaleX(-1)"') : SETA;
        b.onclick = function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          var cartao = sc.querySelector('.card');
          var passo = cartao ? Math.floor((sc.clientWidth - 40) / (cartao.offsetWidth + 8)) * (cartao.offsetWidth + 8) : sc.clientWidth * 0.8;
          irPara(sc, posicao(sc) + (lado === 'esq' ? -passo : passo));
          setTimeout(function () { atualizarSetas(sec); }, 50);
          setTimeout(function () { atualizarSetas(sec); }, 600);
        };
        sec.appendChild(b);
      });
      var aoRolar = function () { atualizarSetas(sec); };
      if (sc.addScrollEventListener) sc.addScrollEventListener(aoRolar, { passive: true });
      else sc.addEventListener('scroll', aoRolar, { passive: true });
      sec.addEventListener('mouseenter', function () { atualizarSetas(sec); });
      atualizarSetas(sec);
    });
  }

  /* ---------- previa ao passar o mouse: o cartao cresce e mostra botoes e informacoes ---------- */
  var ESPERA = 450, ESCALA = 1.5;
  var dados = {}, prevCartao = null, prevTimer = null, prevEl = null;
  var ICO = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4v16a1 1 0 0 0 1.5.86l13-8a1 1 0 0 0 0-1.72l-13-8A1 1 0 0 0 6 4z"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    /* polegar: contorno, cheio e para baixo */
    like: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="' + 'M7 10v10H3V10zM7 10l4-7c1.7 0 2.7 1.2 2.4 2.9L12.8 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7' + '"/></svg>',
    gostei: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 10v10H3V10zM7 10l4-7c1.7 0 2.7 1.2 2.4 2.9L12.8 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7z"/></svg>',
    naoGostei: '<svg viewBox="0 0 24 24" fill="currentColor" style="transform:rotate(180deg)"><path d="M7 10v10H3V10zM7 10l4-7c1.7 0 2.7 1.2 2.4 2.9L12.8 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7z"/></svg>',
    naoGosteiC: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="transform:rotate(180deg)"><path d="M7 10v10H3V10zM7 10l4-7c1.7 0 2.7 1.2 2.4 2.9L12.8 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/></svg>',
    gosteiC: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 10v10H3V10zM7 10l4-7c1.7 0 2.7 1.2 2.4 2.9L12.8 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/></svg>',
    abrir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5l6 6 6-6"/></svg>'
  };

  var DICA_FAV = ['Adicionar à Minha lista', 'Remover da Minha lista'];
  /* avaliacao: as duas que o Jellyfin guarda no servidor (Likes = false / true) */
  var AVAL = [
    { v: 'nao', ico: 'naoGostei', dica: 'Não é para mim', nome: 'não é para mim' },
    { v: 'gostei', ico: 'gostei', dica: 'Gostei', nome: 'gostei' }
  ];
  function avaliacao(it) {
    var l = it.UserData ? it.UserData.Likes : null;
    return l === false ? 'nao' : l === true ? 'gostei' : null;
  }
  function iconeAval(v) { return v === 'nao' ? ICO.naoGostei : v === 'gostei' ? ICO.gostei : ICO.like; }

  /* dica (tooltip) igual a da Netflix: caixa clara com seta, centrada no botao, sem sair da previa */
  function mostrarDica(el, alvo) {
    var d = el.querySelector(':scope > .pf-dica');
    if (!d) { d = document.createElement('div'); d.className = 'pf-dica'; d.innerHTML = '<span></span><i></i>'; el.appendChild(d); }
    d.firstChild.textContent = alvo.getAttribute('data-dica');
    var pr = el.getBoundingClientRect(), br = alvo.getBoundingClientRect();
    var w = d.offsetWidth, cx = br.left + br.width / 2 - pr.left;
    var left = Math.max(8, Math.min(cx - w / 2, pr.width - 8 - w));
    d.style.left = left + 'px';
    d.style.top = (br.top - pr.top - d.offsetHeight - 4) + 'px';
    d.lastChild.style.left = (cx - left - 10) + 'px';
    d.classList.add('on');
  }
  function esconderDica(el) { var d = el.querySelector(':scope > .pf-dica'); if (d) d.classList.remove('on'); }
  function ligarDicas(base) {
    base.addEventListener('mouseover', function (e) {
      var alvo = e.target.closest('[data-dica]');
      if (alvo && base.contains(alvo)) mostrarDica(base, alvo); else esconderDica(base);
    });
    base.addEventListener('mouseout', function (e) {
      if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-dica]')) esconderDica(base);
    });
  }

  /* botoes Favoritos (+) e avaliacao (polegar com pilula), usados na previa e no painel */
  function htmlFav(it) {
    var on = !!(it.UserData && it.UserData.IsFavorite);
    return '<button type="button" class="pf-pv-bt pf-pv-fav" aria-label="Minha lista" data-dica="' + DICA_FAV[on ? 1 : 0] + '">' + (on ? ICO.ok : ICO.mais) + '</button>';
  }
  function htmlAcoes(it) {
    return htmlFav(it) +
      '<div class="pf-pv-aval"><button type="button" class="pf-pv-bt pf-pv-like" aria-label="Avaliação">' + iconeAval(avaliacao(it)) + '</button>' +
      '<div class="pf-pv-pilula" role="group" aria-label="Avaliação">' + AVAL.map(function (a) {
        return '<button type="button" class="pf-pv-op" data-v="' + a.v + '" aria-label="' + a.dica + '" data-dica="' + a.dica + '">' + ICO[a.ico + 'C'] + '</button>';
      }).join('') + '</div></div>';
  }
  function ligarFav(fav, it, base) {
    var A = window.ApiClient;
    fav.onclick = async function (e) {
      e.stopPropagation();
      var on = !(it.UserData && it.UserData.IsFavorite);
      try {
        await A.ajax({ type: on ? 'POST' : 'DELETE', url: A.getUrl('Users/' + A.getCurrentUserId() + '/FavoriteItems/' + it.Id) });
        it.UserData = it.UserData || {}; it.UserData.IsFavorite = on;
        fav.innerHTML = on ? ICO.ok : ICO.mais;
        fav.setAttribute('data-dica', DICA_FAV[on ? 1 : 0]);
        if (fav.matches(':hover')) mostrarDica(base, fav);
      } catch (er) { console.warn('[pobreflix] favorito', er); }
    };
  }
  function ligarAcoes(raiz, it, base) {
    var A = window.ApiClient;
    ligarFav(raiz.querySelector('.pf-pv-fav'), it, base);
    /* avaliacao: passar o mouse no polegar abre a pilula com "nao e para mim" e "gostei" */
    var aval = raiz.querySelector('.pf-pv-aval'), like = aval.querySelector('.pf-pv-like'), tFecha = null;
    function pintarAval() {
      var v = avaliacao(it);
      like.innerHTML = iconeAval(v);
      aval.querySelectorAll('.pf-pv-op').forEach(function (b) {
        var a = AVAL.filter(function (x) { return x.v === b.getAttribute('data-v'); })[0];
        var sel = a.v === v;
        b.classList.toggle('sel', sel);
        b.innerHTML = ICO[a.ico + (sel ? '' : 'C')];
        var dica = sel ? 'Avaliado como: ' + a.nome + ' (clique para remover)' : a.dica;
        b.setAttribute('data-dica', dica); b.setAttribute('aria-label', dica);
      });
    }
    pintarAval();
    aval.addEventListener('mouseenter', function () { clearTimeout(tFecha); aval.classList.add('aberta'); });
    aval.addEventListener('mouseleave', function () { tFecha = setTimeout(function () { aval.classList.remove('aberta'); }, 150); });
    like.onclick = function () { aval.classList.toggle('aberta'); };
    aval.querySelector('.pf-pv-pilula').onclick = async function (e) {
      var b = e.target.closest('.pf-pv-op'); if (!b) return;
      var v = b.getAttribute('data-v'), novo = avaliacao(it) === v ? null : v;
      var url = A.getUrl('Users/' + A.getCurrentUserId() + '/Items/' + it.Id + '/Rating', novo ? { likes: novo === 'gostei' } : {});
      try {
        await A.ajax({ type: novo ? 'POST' : 'DELETE', url: url });
        it.UserData = it.UserData || {};
        it.UserData.Likes = novo ? novo === 'gostei' : null;
        b.classList.remove('pulo'); b.getBoundingClientRect(); b.classList.add('pulo');
        pintarAval();
        if (b.matches(':hover')) mostrarDica(base, b);
      } catch (er) { console.warn('[pobreflix] avaliacao', er); }
    };
  }

  function detalhes(id) { return '#/details?id=' + id + '&serverId=' + window.ApiClient.serverId(); }

  /* toca neste aparelho pelo proprio Jellyfin: um cartao escondido com o botao "play"/"resume"
     dentro de uma fileira da tela inicial, que o Jellyfin trata como um clique normal */
  function tocarAqui(alvo, inicio) {
    /* so as fileiras do Jellyfin respondem ao clique; as nossas (Top 10, temas) nao */
    var FIL = '.homeSectionsContainer .itemsContainer[is="emby-itemscontainer"]';
    var cont = document.querySelector('.tabContent.is-active ' + FIL) || document.querySelector(FIL);
    if (!cont) return false;
    var c = document.createElement('div');
    c.className = 'card';
    c.style.display = 'none';
    var at = { id: alvo.Id, serverid: window.ApiClient.serverId(), type: alvo.Type, mediatype: alvo.MediaType || 'Video',
      isfolder: alvo.IsFolder ? 'true' : 'false', positionticks: String(inicio || 0) };
    Object.keys(at).forEach(function (k) { c.setAttribute('data-' + k, at[k]); });
    c.innerHTML = '<button type="button" class="itemAction" data-action="' + (inicio ? 'resume' : 'play') + '"></button>';
    cont.appendChild(c);
    try { c.querySelector('button').click(); } finally { setTimeout(function () { c.remove(); }, 0); }
    return true;
  }

  /* "Informacoes da midia": a janela e do proprio Jellyfin (menu do cartao > Informacoes da midia).
     Pede esse menu escondido e escolhe a opcao, para nao refazer nada. So administradores veem o botao. */
  var ICO_PONTOS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
  function esperar(fn, ms) {
    return new Promise(function (ok) {
      var fim = Date.now() + ms;
      (function ver() { var r = fn(); if (r || Date.now() > fim) ok(r); else setTimeout(ver, 25); })();
    });
  }
  var abrindoInfo = false;
  async function abrirInfoMidia(it) {
    if (abrindoInfo) return;
    abrindoInfo = true;
    var h = document.documentElement, cont = document.createElement('div');
    cont.style.display = 'none';
    cont.innerHTML = '<div is="emby-itemscontainer" class="itemsContainer"><div class="card"><button type="button" class="itemAction" data-action="menu"></button></div></div>';
    var c = cont.querySelector('.card');
    var at = { id: it.Id, serverid: window.ApiClient.serverId(), type: it.Type, mediatype: it.MediaType || 'Video', isfolder: 'false' };
    Object.keys(at).forEach(function (k) { c.setAttribute('data-' + k, at[k]); });
    h.classList.add('pf-info-abre');
    document.body.appendChild(cont);
    try {
      /* o Jellyfin liga os cliques da fileira; sem passar pela tela inicial ele ainda nao carregou essa peca,
         mas as paginas de filmes e series tem uma fileira dele que serve */
      if (!await esperar(function () { return cont.firstChild.refreshItems; }, 400)) {
        var deles = [].filter.call(document.querySelectorAll('.itemsContainer'), function (x) { return !x.closest('[id^="pf-"]') && !cont.contains(x); })[0];
        if (!deles) { fecharPainel().then(function () { location.hash = detalhes(it.Id); }); return; }
        c.style.display = 'none';
        deles.appendChild(c);
      }
      c.querySelector('button').click();
      var op = await esperar(function () { return document.querySelector('.actionSheet [data-id="moremediainfo"]'); }, 5000);
      if (!op) throw 'sem a opcao';
      op.click();
      var jan = await esperar(function () { var m = document.querySelector('.mediaInfoContent'); return m && m.firstChild && m.closest('.dialog'); }, 5000);
      if (!jan) throw 'sem a janela';
      jan.classList.add('pf-info');
      if (it.Type === 'Episode') jan.querySelector('.formDialogHeaderTitle').textContent += ' \u2013 T' + (it.ParentIndexNumber || 1) + ':E' + (it.IndexNumber || 1);
    } catch (e) {
      console.warn('[pobreflix] informacoes', e);
      var as = document.querySelector('.actionSheet');
      if (as) history.back();
      avisar('Não foi possível abrir as informações. Tente de novo.');
    } finally {
      c.remove(); cont.remove(); h.classList.remove('pf-info-abre'); abrindoInfo = false;
    }
  }
  async function ehAdmin() {
    try { var eu = await window.ApiClient.getCurrentUser(); return !!(eu && eu.Policy && eu.Policy.IsAdministrator); } catch (e) { return false; }
  }
  /* ---------- qualidade original (opcional) ----------
     Quem nao e administrador toca sempre o arquivo como ele e. O Jellyfin guarda a escolha em cada aparelho: a de antes fica
     anotada, e volta quando a opcao e desligada ou quando um administrador entra. */
  var ORIG = { uid: '', vale: false }, ORIG_CH = { 'enableautobitratebitrate-Video-true': 'false', 'enableautobitratebitrate-Video-false': 'false', 'maxbitrate-Video-true': '120000000', 'maxbitrate-Video-false': '120000000', maxVideoWidth: '0' };
  function guardarOriginal() {
    try {
      var L = window.localStorage, antes = L.getItem('pf-qualidade'), k;
      if (ORIG.vale) {
        if (!antes) { antes = {}; for (k in ORIG_CH) antes[k] = L.getItem(k); L.setItem('pf-qualidade', JSON.stringify(antes)); }
        for (k in ORIG_CH) if (L.getItem(k) !== ORIG_CH[k]) L.setItem(k, ORIG_CH[k]);
      } else if (antes) {
        L.removeItem('pf-qualidade'); antes = JSON.parse(antes);
        for (k in ORIG_CH) if (antes[k] == null) L.removeItem(k); else L.setItem(k, antes[k]);
      }
    } catch (e) { /* sem armazenamento */ }
  }
  async function verOriginal() {
    var A = window.ApiClient, uid = A && A.getCurrentUserId && A.getCurrentUserId();
    if (!uid) return;
    if (uid !== ORIG.uid) {
      ORIG.uid = uid;
      var vale = false;
      if (CFG.original) {
        try { var eu = await A.getCurrentUser(); vale = !(eu.Policy && eu.Policy.IsAdministrator); } catch (e) { if (ORIG.uid === uid) ORIG.uid = ''; return; }
        if (ORIG.uid !== uid) return;
      }
      ORIG.vale = vale;
      document.documentElement.classList.toggle('pf-original', vale);
    }
    guardarOriginal();
  }
  setInterval(verOriginal, 1000);
  /* poe o botao no fim da linha; em serie, vale o episodio que o Assistir toca */
  async function porInfoMidia(ov, it) {
    var A = window.ApiClient, bts = ov.querySelector('.pf-pn-bts');
    if (!it || !/^(Movie|Episode|Video|MusicVideo)$/.test(it.Type)) return;
    if (!await ehAdmin()) return;
    if (!bts.isConnected || bts.querySelector('.pf-pn-info')) return;
    var b = document.createElement('button'), dica = 'Informações de mídia' + (it.Type === 'Episode' ? ' (T' + (it.ParentIndexNumber || 1) + ':E' + (it.IndexNumber || 1) + ')' : '');
    b.type = 'button'; b.className = 'pf-pv-bt pf-pn-info'; b.innerHTML = ICO_PONTOS;
    b.setAttribute('aria-label', dica); b.setAttribute('data-dica', dica);
    b.onclick = function (e) { e.stopPropagation(); abrirInfoMidia(it); };
    bts.appendChild(b);
  }

  /* ---------- baixar ----------
     CanDownload ja diz se o usuario tem permissao. Nos aplicativos quem baixa e o proprio aplicativo,
     como no menu do Jellyfin; no navegador, o arquivo original vai para os downloads. */
  var ICO_BAIXAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10.5l5 5 5-5M4 20.5h16"/></svg>';
  function podeBaixar(it) {
    if (!it || !it.CanDownload || !/^(Movie|Episode|Video|MusicVideo)$/.test(it.Type)) return false;
    if (/Tizen|Web0S|SmartTV|SMART-TV/i.test(navigator.userAgent)) return false;
    var n = window.NativeShell;
    return !n || !!(n.downloadFiles || n.downloadFile);
  }
  function tamanho(b) {
    if (!b) return '';
    var gb = b / 1073741824;
    return gb >= 1 ? gb.toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1048576)) + ' MB';
  }
  var baixando = false;
  async function baixar(it) {
    if (baixando) return;
    baixando = true;
    try {
      var A = window.ApiClient;
      await conferirIds([it.Id]);
      if (foraDoAr(it.Id)) { avisar('Indisponível no momento. O servidor deste título está fora do ar.'); return; }
      /* a mesma copia que o Assistir tocaria */
      var v = await versaoParaTocar(it.Id), id = v ? v.Id : copiaQueToca(it.Id);
      var x = await A.getItem(A.getCurrentUserId(), id);
      if (!x.CanDownload) { avisar('Você não tem permissão para baixar este título.'); return; }
      var fonte = (x.MediaSources || []).filter(function (m) { return m.Id === id; })[0] || (x.MediaSources || [])[0] || {};
      var nome = x.Type === 'Episode' ? (x.SeriesName ? x.SeriesName + ' ' : '') + rotuloEp(x) : x.Name || it.Name;
      var arq = String(fonte.Path || x.Path || '').replace(/^.*[\\/]/, '') || nome.replace(/[\\/:*?"<>|]/g, ' ') + '.' + String(fonte.Container || x.Container || 'mkv').split(',')[0];
      var pedido = { url: A.getUrl('Items/' + id + '/Download', { ApiKey: A.accessToken() }), item: x, itemId: id, serverId: A.serverId(), title: nome, filename: arq }, n = window.NativeShell;
      if (n && n.downloadFiles) n.downloadFiles([pedido]);
      else if (n && n.downloadFile) n.downloadFile(pedido);
      else {
        var a = document.createElement('a');
        a.href = pedido.url; a.download = arq; a.style.display = 'none';
        document.body.appendChild(a); a.click(); a.remove();
      }
      avisar('Baixando ' + nome + (fonte.Size ? ' (' + tamanho(fonte.Size) + ')' : '') + '.');
    } catch (e) {
      console.warn('[pobreflix] baixar', e);
      avisar('Não foi possível baixar agora. Tente de novo.');
    } finally { baixando = false; }
  }

  /* ---------- versoes (copias do mesmo titulo, unidas pelo Jellyfin) ----------
     Automatica: a melhor qualidade que estiver no ar. A escolha da pessoa fica guardada por titulo neste aparelho;
     se a escolhida estiver fora do ar, vale a automatica. */
  function qualidade(v) {
    var w = v.Largura || 0, h = v.Altura || 0;
    return w >= 3800 || h >= 2000 ? 2160 : w >= 2500 || h >= 1400 ? 1440 : w >= 1800 || h >= 1000 ? 1080 : w >= 1200 || h >= 700 ? 720 : w >= 1000 || h >= 560 ? 576 : w >= 640 || h >= 400 ? 480 : 360;
  }
  function rotuloVersao(v) { return v.Nome || (qualidade(v) === 2160 ? '4K' : qualidade(v) + 'p'); }
  function lerEscolhas() { try { return JSON.parse(localStorage.getItem('pf-versoes') || '{}') || {}; } catch (e) { return {}; } }
  function guardarEscolha(id, versao) {
    var m = lerEscolhas();
    delete m[id];
    if (versao) m[id] = versao;
    Object.keys(m).slice(0, -200).forEach(function (k) { delete m[k]; });
    try { localStorage.setItem('pf-versoes', JSON.stringify(m)); } catch (e) { /* sem espaco: vale so agora */ }
  }
  async function buscarVersoes(id) {
    var A = window.ApiClient;
    var l = await Promise.race([A.getJSON(A.getUrl('Pobreflix/Versoes/' + id)), new Promise(function (r) { setTimeout(r, 4000); })]);
    return (l || []).sort(function (a, b) { return b.Confere - a.Confere || qualidade(b) - qualidade(a) || b.Principal - a.Principal || b.Tamanho - a.Tamanho; });
  }
  /* o Jellyfin guarda o ponto na copia que tocou; para a pessoa vale o ultimo, seja qual for a copia */
  function pontoDoTitulo(l) {
    var u = l.filter(function (v) { return v.Confere; }).sort(function (a, b) { return (Date.parse(b.Quando) || 0) - (Date.parse(a.Quando) || 0) || b.Posicao - a.Posicao; })[0];
    return u ? u.Posicao : 0;
  }
  function donoDe(l, id) { return (l.filter(function (v) { return v.Principal; })[0] || { Id: id }).Id; }
  async function versaoAutomatica(l) {
    /* so entre as que com certeza sao o mesmo titulo: arquivos na mesma pasta podem ser outros filmes */
    var boas = l.filter(function (v) { return v.NoAr && v.Confere; });
    if (!boas.length) return null;
    /* 4K so em tela que mostra 4K: nas outras o servidor teria de converter o video a toa */
    if (Math.min(screen.width, screen.height) * (window.devicePixelRatio || 1) < 1600) {
      var ate = boas.filter(function (v) { return qualidade(v) < 2160; });
      if (ate.length) boas = ate;
    }
    /* idioma de audio preferido do usuario, quando so algumas copias tem */
    try {
      var eu = await window.ApiClient.getCurrentUser(), lg = (eu.Configuration || {}).AudioLanguagePreference;
      var com = lg ? boas.filter(function (v) { return v.Audios.indexOf(lg) >= 0; }) : [];
      if (com.length) boas = com;
    } catch (e) { /* sem preferencia */ }
    return boas[0];
  }
  async function versaoParaTocar(id) {
    try {
      var l = await buscarVersoes(id);
      if (l.length < 2) return null;
      /* "Continuar assistindo" pode trazer a copia em que a pessoa parou: a escolha vale para o titulo */
      var dono = donoDe(l, id), escolhida = lerEscolhas()[dono];
      var v = l.filter(function (x) { return x.Id === escolhida && x.NoAr; })[0] || await versaoAutomatica(l);
      return v && { Id: v.Id, dono: dono, ponto: v.Confere ? pontoDoTitulo(l) : v.Posicao };
    } catch (e) { console.warn('[pobreflix] versoes', e); return null; }
  }
  /* pede ao Jellyfin para tocar o titulo com aquela copia: o progresso continua sendo do titulo.
     fila: titulos que vem depois (saga) */
  /* idioma e legenda escolhidos na pagina do titulo (TV): guardados por titulo, pelo nome da faixa */
  function faixas(id, m) {
    var k = 'pf-faixas-' + window.ApiClient.getCurrentUserId(), o = {};
    try { o = JSON.parse(localStorage.getItem(k) || '{}'); if (m) { o[id] = Object.assign(o[id] || {}, m); localStorage.setItem(k, JSON.stringify(o)); } } catch (e) { /* sem memoria */ }
    return o[id] || null;
  }
  async function faixasPara(titulo, id, versao) {
    var g = faixas(titulo), R = window.PobreflixPlayer && window.PobreflixPlayer.rotulos, A = window.ApiClient;
    if (!g || !R) return null;
    var l = (await A.getItem(A.getCurrentUserId(), id)).MediaSources || [], f = l.filter(function (m) { return m.Id === versao; })[0] || l[0], q = f && { mediaSourceId: f.Id };
    if (!q) return null;
    function achar(tipo, n) { var x = R(f.MediaStreams.filter(function (s) { return s.Type === tipo; })).filter(function (s) { return s.n === n; })[0]; return x && x.i; }
    var a = g.a && achar('Audio', g.a), s = g.l === '' ? -1 : g.l && achar('Subtitle', g.l);
    if (a != null && a !== '') q.audioStreamIndex = a;
    if (s != null) q.subtitleStreamIndex = s;
    return q.audioStreamIndex == null && q.subtitleStreamIndex == null ? null : q;
  }
  async function tocarVersao(alvo, versao, inicio, fila, extra) {
    var A = window.ApiClient;
    try {
      var ss = await A.getJSON(A.getUrl('Sessions', { deviceId: A.deviceId() }));
      if (!ss.length) throw 'sem sessao';
      var q = { playCommand: 'PlayNow', itemIds: [alvo.Id].concat(idsDe(fila || []).map(copiaQueToca)).join(',') };
      if (versao) q.mediaSourceId = versao;
      if (inicio) q.startPositionTicks = inicio;
      if (extra) Object.assign(q, extra);
      await A.ajax({ type: 'POST', url: A.getUrl('Sessions/' + ss[0].Id + '/Playing', q) });
      if (await esperar(function () { return /^#\/video/.test(location.hash) || document.querySelector('.videoPlayerContainer'); }, 5000)) return true;
    } catch (e) { console.warn('[pobreflix] versao', e); }
    return tocarAqui(Object.assign({}, alvo, { Id: versao || alvo.Id }), inicio);
  }
  var nomeLingua = null;
  function linguas(l) {
    try { nomeLingua = nomeLingua || new Intl.DisplayNames(['pt-BR'], { type: 'language' }); } catch (e) { return ''; }
    return l.slice(0, 3).map(function (c) {
      try { var n = nomeLingua.of(c); return n === c ? '' : n.charAt(0).toUpperCase() + n.slice(1); } catch (e) { return ''; }
    }).filter(Boolean).join(', ');
  }
  async function porVersoes(ov, it, l) {
    var auto = await versaoAutomatica(l), antes = ov.querySelector('.pf-pn-retomar');
    if (l.length < 2 || !antes || ov.querySelector('.pf-ver')) return;
    var box = document.createElement('div'), dono = donoDe(l, it.Id);
    box.className = 'pf-ver';
    function pintar() {
      var esc1 = lerEscolhas()[dono], sel = l.filter(function (v) { return v.Id === esc1 && v.NoAr; })[0];
      function linha(id, nome, sub, v) {
        var on = sel ? sel.Id === id : !id, fora = v && !v.NoAr;
        return '<button type="button" role="option" data-v="' + id + '" aria-selected="' + on + '"' + (on ? ' class="on"' : '') + (fora ? ' disabled' : '') + '>' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">' + (on ? '<path d="M4 12.5l5.5 5.5L20 6.5"/>' : '') + '</svg>' +
          '<span>' + esc(nome) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + (fora ? '<em>Indisponível</em>' : '') + '</button>';
      }
      box.innerHTML = '<button type="button" class="pf-ver-bt" aria-haspopup="listbox" aria-expanded="false"><span>Versão: ' + esc(sel ? rotuloVersao(sel) : 'Automática') + '</span>' +
        (!sel && auto ? '<small>' + rotuloVersao(auto) + '</small>' : '') + '<i></i></button><div class="pf-ver-menu" role="listbox">' +
        linha('', 'Automática', 'A melhor qualidade que estiver no ar') +
        l.map(function (v) {
          var gb = v.Tamanho ? (v.Tamanho >= 1e9 ? (v.Tamanho / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.round(v.Tamanho / 1e6) + ' MB') : '';
          return linha(v.Id, rotuloVersao(v), [v.Nome ? (qualidade(v) === 2160 ? '4K' : qualidade(v) + 'p') : '', gb, linguas(v.Audios)].filter(Boolean).join(' \u00b7 '), v);
        }).join('') + '</div>';
    }
    function abrir(sim) { box.classList.toggle('aberto', sim); box.querySelector('.pf-ver-bt').setAttribute('aria-expanded', box.classList.contains('aberto')); if (box.classList.contains('aberto')) box.querySelector('.pf-ver-menu').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    pintar();
    box.onclick = function (e) {
      if (e.target.closest('.pf-ver-bt')) { abrir(); return; }
      var o = e.target.closest('[data-v]');
      if (!o || o.disabled) return;
      guardarEscolha(dono, o.getAttribute('data-v'));
      pintar();
      abrir(false);
      box.querySelector('.pf-ver-bt').focus({ preventScroll: true });
    };
    ov.addEventListener('click', function (e) { if (box.classList.contains('aberto') && !e.composedPath().includes(box)) abrir(false); });
    antes.before(box);
  }

  async function tocar(it) {
    var A = window.ApiClient, alvo = it, inicio = 0, fila = [];
    try {
      if (it.Type === 'BoxSet') {
        var sg = await sagaDe(it).catch(function () { return null; });
        if (sg) {
          fila = await filaDaSaga(sg);
          if (!fila.length) { avisar('Indisponível no momento. O servidor destes títulos está fora do ar.'); return; }
          alvo = fila.shift();
        }
      }
      if (it.Type === 'Series' || it.Type === 'Season') {
        var q = { userId: A.getCurrentUserId(), seriesId: it.SeriesId || it.Id, limit: 1, enableResumable: true };
        var nu = await A.getJSON(A.getUrl('Shows/NextUp', q));
        if (nu.Items && nu.Items.length) alvo = nu.Items[0];
        else {
          /* nada em andamento: comeca do primeiro episodio */
          var pr = await A.getJSON(A.getUrl('Shows/' + (it.SeriesId || it.Id) + '/Episodes', { userId: A.getCurrentUserId(), limit: 1 }));
          if (pr.Items && pr.Items.length) alvo = pr.Items[0];
        }
      }
      if (alvo.UserData && alvo.UserData.PlaybackPositionTicks) inicio = alvo.UserData.PlaybackPositionTicks;
      await conferirIds([alvo.Id], 20e3);
      if (foraDoAr(alvo.Id)) { avisar('Indisponível no momento. O servidor deste título está fora do ar.'); return; }
      if (copiaQueToca(alvo.Id) !== alvo.Id) alvo = Object.assign({}, alvo, { Id: copiaQueToca(alvo.Id) });
      if (alvo.Type === 'Movie' || alvo.Type === 'Episode') {
        var tit = alvo.SeriesId || alvo.Id, ver = await versaoParaTocar(alvo.Id);
        if (ver) inicio = it.pfInicio ? 0 : ver.ponto;
        if (ver && ver.dono !== alvo.Id) alvo = Object.assign({}, alvo, { Id: ver.dono });
        var fx = await faixasPara(tit, alvo.Id, ver && ver.Id).catch(function () { return null; });
        if (fx && await tocarVersao(alvo, null, it.pfInicio ? 0 : inicio, fila, fx)) return;
        if (ver && ver.Id !== alvo.Id && await tocarVersao(alvo, ver.Id, inicio, fila)) return;
      }
      if (fila.length && await tocarVersao(alvo, null, inicio, fila)) return;
      if (it.pfInicio) inicio = 0;
      if (tocarAqui(alvo, inicio)) return;
      /* sem fileira na tela: pede ao servidor para tocar nesta sessao */
      var ss = await A.getJSON(A.getUrl('Sessions', { deviceId: A.deviceId() }));
      if (!ss.length) throw 0;
      var q = { playCommand: 'PlayNow', itemIds: alvo.Id };
      if (inicio) q.startPositionTicks = inicio;
      await A.ajax({ type: 'POST', url: A.getUrl('Sessions/' + ss[0].Id + '/Playing', q) });
    } catch (e) { location.hash = detalhes(it.Id); }
  }

  function buscarDados(id) {
    if (dados[id]) return dados[id];
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var campos = 'Genres,OfficialRating,ChildCount,ProductionYear,RunTimeTicks,Width,Height,CommunityRating,DateCreated';
    dados[id] = A.getJSON(A.getUrl('Users/' + uid + '/Items/' + id, { fields: campos })).then(function (it) {
      if (it.Type !== 'Episode' || !it.SeriesId) return { it: it, serie: null };
      return A.getJSON(A.getUrl('Users/' + uid + '/Items/' + it.SeriesId, { fields: campos }))
        .then(function (s) { return { it: it, serie: s }; }, function () { return { it: it, serie: null }; });
    });
    dados[id].catch(function () { delete dados[id]; });
    return dados[id];
  }

  function duracao(ticks) {
    var m = Math.round(ticks / 6e8);
    return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'min' : m + 'min';
  }

  function fecharPrevia(rapido) {
    clearTimeout(prevTimer); prevTimer = null; prevCartao = null;
    var el = prevEl; prevEl = null;
    if (!el) return;
    if (rapido) { el.remove(); return; }
    el.classList.remove('on');
    setTimeout(function () { el.remove(); }, 220);
  }

  function montarPrevia(card, d) {
    var A = window.ApiClient;
    var it = d.it, s = d.serie || it;
    var box = card.querySelector('.cardImageContainer');
    var r = card.querySelector('.cardScalable').getBoundingClientRect();
    if (!box || !r.width) return;
    var img = (box.style.backgroundImage || '').replace(/^url\(["']?|["']?\)$/g, '');
    var logo = box.querySelector('.pf-clogo'), tit = box.querySelector('.pf-ctit');
    if (card.classList.contains('pf-t10')) {   /* o cartao mostra o poster; a previa usa a imagem deitada */
      img = card.getAttribute('data-pf-img') || img;
      logo = card.getAttribute('data-pf-logo') ? { src: card.getAttribute('data-pf-logo') } : null;
      tit = card.getAttribute('data-pf-tit') ? { textContent: card.getAttribute('data-pf-tit') } : null;
    }
    var ud = it.UserData || {};

    var meta = [];
    meta.push('<span>' + (s.Type === 'Series' ? 'Série' : s.Type === 'Movie' ? 'Filme' : esc(s.Type === 'BoxSet' ? 'Coleção' : '')) + '</span>');
    if (s.OfficialRating) meta.push('<span class="pf-pv-cls">' + esc(s.OfficialRating) + '</span>');
    if (s.Type === 'Series' && s.ChildCount) meta.push('<span>' + s.ChildCount + (s.ChildCount > 1 ? ' temporadas' : ' temporada') + '</span>');
    else if (it.RunTimeTicks && it.Type !== 'Episode') meta.push('<span>' + duracao(it.RunTimeTicks) + '</span>');
    var sg = (itensVistos[it.Id] || {}).pfSaga;
    if (sg) meta.push('<span>' + sg.filmes.length + ' filmes</span>', '<span>' + duracao(sg.ticks) + '</span>');
    if (it.Height >= 2000 || it.Width >= 3800) meta.push('<span class="pf-pv-hd">4K</span>');
    else if (it.Height >= 700 || it.Width >= 1260) meta.push('<span class="pf-pv-hd">HD</span>');
    if (s.CommunityRating) meta.push('<span class="pf-pv-nota">\u2605 ' + s.CommunityRating.toFixed(1) + '</span>');

    var ep = '';
    if (it.Type === 'Episode') {
      ep = '<div class="pf-pv-ep"><b>T' + (it.ParentIndexNumber || 1) + ':E' + (it.IndexNumber || 1) + '</b> \u201c' + esc(it.Name || '') + '\u201d</div>';
    }
    var prog = '';
    if (ud.PlaybackPositionTicks && it.RunTimeTicks) {
      var pct = Math.min(100, ud.PlaybackPositionTicks / it.RunTimeTicks * 100);
      prog = '<div class="pf-pv-prog"><div class="pf-pv-barra"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<span>' + Math.round(ud.PlaybackPositionTicks / 6e8) + ' de ' + duracao(it.RunTimeTicks) + '</span></div>';
    }
    var dicaAbrir = (s.Type === 'Series' || it.Type === 'Episode') ? 'Episódios e informações' : 'Mais informações';
    var generos = (s.Genres || []).slice(0, 3).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('');

    var el = document.createElement('div');
    el.id = 'pf-previa';
    el.innerHTML =
      '<a class="pf-pv-img" href="' + detalhes(it.Id) + '"' + (img ? ' style="background-image:url(&quot;' + esc(img) + '&quot;)"' : '') + '>' +
      (logo ? '<img class="pf-pv-logo" alt="" src="' + esc(logo.src) + '">' : tit ? '<span class="pf-pv-tit">' + esc(tit.textContent) + '</span>' : '') + '</a>' +
      '<div class="pf-pv-info">' +
      '<div class="pf-pv-bts">' +
      '<button type="button" class="pf-pv-bt pf-pv-play" aria-label="Assistir">' + ICO.play + '</button>' +
      htmlAcoes(it) +
      (ud.PlaybackPositionTicks ? '<button type="button" class="pf-pv-bt pf-pv-tirar" aria-label="Remover de Continuar assistindo" data-dica="Remover de Continuar assistindo">' + ICO_X + '</button>' : '') +
      '<a class="pf-pv-bt pf-pv-abrir" aria-label="' + dicaAbrir + '" data-dica="' + dicaAbrir + '" href="' + detalhes(it.Id) + '">' + ICO.abrir + '</a>' +
      '</div>' + ep + prog +
      '<div class="pf-pv-meta">' + meta.join('') + '</div>' +
      (generos ? '<div class="pf-pv-gen">' + generos + '</div>' : '') +
      '</div>';
    var lg = el.querySelector('.pf-pv-logo'); if (lg) lg.onerror = function () { lg.remove(); };

    /* tamanho e lugar: 1,5x o cartao, centrado nele; nas pontas encosta na margem da fileira */
    var w = Math.round(r.width * ESCALA), ih = Math.round(w * 9 / 16);
    var margem = Math.max(8, Math.min(72, r.left));
    var left = r.left + r.width / 2 - w / 2;
    left = Math.max(margem, Math.min(left, innerWidth - margem - w));
    el.style.width = w + 'px';
    el.style.setProperty('--pf-pv-ih', ih + 'px');
    document.body.appendChild(el);
    var h = el.offsetHeight;
    var top = r.top - (ih - r.height) / 2 - r.height * 0.33;
    top = Math.max(76, Math.min(top, innerHeight - h - 8));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    /* comeca do tamanho e lugar do cartao e cresce */
    var ox = r.left + r.width / 2 - left, oy = r.top + r.height / 2 - top;
    el.style.transformOrigin = ox + 'px ' + oy + 'px';
    el.style.setProperty('--pf-pv-s', (r.width / w).toFixed(4));
    el.getBoundingClientRect();
    el.classList.add('on');

    el.querySelector('.pf-pv-play').onclick = function () { if (el.classList.contains('pf-semsinal')) return; fecharPrevia(true); tocar(it); };
    var tirar = el.querySelector('.pf-pv-tirar');
    if (tirar) tirar.onclick = function () { semPreviaAte = Date.now() + 1500; fecharPrevia(true); removerDeContinuar(it); };
    ligarAcoes(el, it, el);
    ligarDicas(el);
    el.addEventListener('click', function (e) { if (e.target.closest('a')) fecharPrevia(true); });
    el.addEventListener('mouseleave', function () { fecharPrevia(); });
    /* fora do ar: o botao de tocar da previa fica apagado */
    var apagar = function () {
      if (!foraDoAr(it.Id)) return;
      var b = el.querySelector('.pf-pv-play');
      el.classList.add('pf-semsinal'); b.innerHTML = ICO_SINAL;
      b.setAttribute('aria-label', 'Indisponível no momento'); b.setAttribute('data-dica', 'Indisponível no momento');
    };
    apagar();
    conferirIds([it.Id]).then(apagar);
    prevEl = el;
  }

  function podePrevia() {
    return matchMedia('(hover: hover) and (min-width: 900px)').matches && document.getElementById('pf-tema');
  }

  document.addEventListener('mouseover', function (e) {
    if (!podePrevia() || Date.now() < semPreviaAte || (prevEl && prevEl.contains(e.target))) return;
    var card = e.target.closest && e.target.closest('.homeSectionsContainer .card[data-id]');
    if (!card || card === prevCartao) return;
    var tipo = card.getAttribute('data-type');
    if (tipo === 'CollectionFolder' || tipo === 'UserView' || card.closest('#pf-hero')) return;
    fecharPrevia(true);
    prevCartao = card;
    var id = card.getAttribute('data-id');
    var pedido = buscarDados(id);   // ja comeca a buscar enquanto espera
    prevTimer = setTimeout(function () {
      pedido.then(function (d) {
        if (prevCartao !== card || !card.matches(':hover')) return;
        montarPrevia(card, d);
      }, function () {});
    }, ESPERA);
  });
  document.addEventListener('mouseout', function (e) {
    if (!prevCartao || prevEl) return;
    var para = e.relatedTarget;
    if (!para || !prevCartao.contains(para)) { clearTimeout(prevTimer); prevCartao = null; }
  });
  window.addEventListener('scroll', function () { if (prevEl || prevCartao) fecharPrevia(true); }, { passive: true, capture: true });
  window.addEventListener('blur', function () { fecharPrevia(true); });

  /* ---------- painel de detalhes (abre por cima da tela inicial, como na Netflix) ---------- */
  var painelSeq = 0, rolagemAntes = null;
  var CAMPOS_PN = 'Overview,Genres,People,Studios,ProductionYear,OfficialRating,RunTimeTicks,ChildCount,CommunityRating,Width,Height,PremiereDate,EndDate,Status';
  var CAMPOS_CARTAO = 'Overview,ProductionYear,OfficialRating,RunTimeTicks,ChildCount,Width,Height';
  var TIPOS_PN = /^(Movie|Series|Season|Episode|BoxSet)$/;
  var ICO_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /* classificacao etaria: quadradinho colorido para as do Brasil (L, 10, 12, 14, 16, 18) */
  var COR_CLS = { L: '#0c9447', '10': '#0f7dc2', '12': '#f8c411', '14': '#e67824', '16': '#db2827', '18': '#1d1815' };
  function seloIdade(r) {
    if (!r) return '';
    var m = String(r).match(/(?:^|[-\s])(L|AL|10|12|14|16|18)$/i);
    if (m) {
      var k = m[1].toUpperCase() === 'AL' ? 'L' : m[1].toUpperCase();
      return '<span class="pf-idade" style="background:' + COR_CLS[k] + (k === '12' ? ';color:#000' : '') + '" title="' + esc(r) + '">' + k + '</span>';
    }
    return '<span class="pf-pv-cls">' + esc(r) + '</span>';
  }
  function seloHD(it) {
    if (it.Height >= 2000 || it.Width >= 3800) return '<span class="pf-pv-hd">4K</span>';
    if (it.Height >= 700 || it.Width >= 1260) return '<span class="pf-pv-hd">HD</span>';
    return '';
  }
  function img(id, tipo, w, idx) {
    return window.ApiClient.getUrl('Items/' + id + '/Images/' + tipo + (idx != null ? '/' + idx : ''), { maxWidth: w, quality: 90 });
  }
  function pessoas(it, tipo, n) {
    return (it.People || []).filter(function (p) { return p.Type === tipo; }).slice(0, n || 99).map(function (p) { return p.Name; });
  }

  /* Voltar do celular (Android e iOS) e do navegador: abrir o painel cria um passo no
     historico, com o mesmo endereco; voltar esse passo so fecha o painel.
     modo: 'voltou' (o passo ja saiu), 'navegou' (foi para outra tela; o passo fica para tras)
     ou nada (X, Esc, clique fora, tocar): tira o passo e so depois continua. */
  var painelHist = false, esperandoPop = null;
  window.addEventListener('popstate', function (e) {
    if (pedidoHist && document.querySelector('#loginPage.pf-pedindo')) { e.stopImmediatePropagation(); fecharPedido('voltou'); return; }
    if (esperandoPop) { var r = esperandoPop; esperandoPop = null; e.stopImmediatePropagation(); r(); return; }
    if (apoioHist && document.getElementById('pf-apoio')) { e.stopImmediatePropagation(); fecharApoio('voltou'); return; }
    if (fotoHist && document.getElementById('pf-fotos')) { e.stopImmediatePropagation(); fecharFotos('voltou'); return; }
    if (menuHist && document.getElementById('pf-menuct')) { e.stopImmediatePropagation(); fecharMenuCont('voltou'); return; }
    if (painelHist && document.getElementById('pf-painel')) {
      if (e.state && e.state.pfPainel) return;   // so fechou uma janela do Jellyfin que estava por cima do painel
      e.stopImmediatePropagation(); fecharPainel('voltou');
    }
  }, true);

  function fecharPainel(modo) {
    var p = document.getElementById('pf-painel');
    painelSeq++;
    var espera = Promise.resolve();
    if (painelHist) {
      painelHist = false;
      if (modo !== 'voltou' && modo !== 'navegou') {
        espera = new Promise(function (res) {
          esperandoPop = res;
          history.back();
          setTimeout(function () { if (esperandoPop === res) { esperandoPop = null; res(); } }, 800);
        });
      }
    }
    if (!p) return espera;
    p.id = 'pf-painel-saindo';   // um novo painel pode abrir enquanto este some
    p.classList.remove('on');
    setTimeout(function () { p.remove(); }, 220);
    if (rolagemAntes) {
      document.documentElement.style.overflow = rolagemAntes[0];
      document.body.style.overflow = rolagemAntes[1];
      rolagemAntes = null;
    }
    return espera;
  }

  async function abrirPainel(id) {
    fecharPrevia(true);
    var A = window.ApiClient, uid = A.getCurrentUserId(), seq = ++painelSeq, foco = {};
    try {
      /* repetido em dois servidores: abre a copia que toca */
      await conferirIds([id]);
      id = copiaQueToca(id);
      var it = await A.getJSON(A.getUrl('Users/' + uid + '/Items/' + id, { fields: CAMPOS_PN }));
      if ((it.Type === 'Episode' || it.Type === 'Season') && it.SeriesId) {
        foco = { temporada: it.Type === 'Season' ? it.Id : it.SeasonId, episodio: it.Type === 'Episode' ? it.Id : null };
        it = await A.getJSON(A.getUrl('Users/' + uid + '/Items/' + it.SeriesId, { fields: CAMPOS_PN }));
      }
      if (!TIPOS_PN.test(it.Type)) throw 'tipo';
      if (it.Type === 'BoxSet') foco.saga = await sagaDe(it).catch(function () { return null; });
      if (seq !== painelSeq) return;
      montarPainel(it, foco);
    } catch (e) {
      console.warn('[pobreflix] painel', e);
      if (seq === painelSeq) location.hash = detalhes(id);
    }
  }

  function montarPainel(it, foco) {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var velho = document.getElementById('pf-painel');
    var ov = velho || document.createElement('div');
    /* reaproveitando o painel aberto (clique num semelhante), ele precisa continuar visivel */
    ov.id = 'pf-painel'; ov.className = 'pf-painel' + (velho ? ' on' : '');
    var t = it.ImageTags || {};
    var fundo = it.BackdropImageTags && it.BackdropImageTags.length ? img(it.Id, 'Backdrop', 1920, 0)
      : t.Thumb ? img(it.Id, 'Thumb', 1920) : t.Primary ? img(it.Id, 'Primary', 1280) : '';
    var serie = it.Type === 'Series', colecao = it.Type === 'BoxSet', saga = foco.saga;

    var meta = [];
    if (it.ProductionYear) meta.push('<span>' + it.ProductionYear + '</span>');
    if (serie && it.ChildCount) meta.push('<span>' + it.ChildCount + (it.ChildCount > 1 ? ' temporadas' : ' temporada') + '</span>');
    else if (it.RunTimeTicks) meta.push('<span>' + duracao(it.RunTimeTicks) + '</span>');
    if (saga) meta.push('<span>' + saga.filmes.length + ' filmes</span>', '<span>' + duracao(saga.ticks) + '</span>');
    else if (colecao && it.ChildCount) meta.push('<span>' + it.ChildCount + ' títulos</span>');
    meta.push(seloHD(it));
    if (it.CommunityRating) meta.push('<span class="pf-pn-nota">\u2605 ' + it.CommunityRating.toFixed(1) + '</span>');

    var elenco = pessoas(it, 'Actor'), generos = it.Genres || [];
    var dir = '';
    if (elenco.length) dir += '<p><span class="pf-pn-rot">Elenco:</span> ' + esc(elenco.slice(0, 3).join(', ')) +
      (elenco.length > 3 ? ', <a href="#" class="pf-pn-maisel">mais</a>' : '') + '</p>';
    if (generos.length) dir += '<p><span class="pf-pn-rot">Gêneros:</span> ' + esc(generos.slice(0, 4).join(', ')) + '</p>';
    if (it.Studios && it.Studios.length) dir += '<p><span class="pf-pn-rot">' + (serie ? 'Canal/estúdio:' : 'Estúdio:') + '</span> ' + esc(it.Studios.slice(0, 2).map(function (s) { return s.Name; }).join(', ')) + '</p>';

    /* "Sobre": ficha completa no fim */
    var sobre = [];
    function linha(rot, val) { if (val && val.length) sobre.push('<p><span class="pf-pn-rot">' + rot + '</span> ' + esc(val.join(', ')) + '</p>'); }
    linha(serie ? 'Criação/direção:' : 'Direção:', pessoas(it, 'Director', 4));
    linha('Elenco:', elenco.slice(0, 15));
    linha('Roteiro:', pessoas(it, 'Writer', 5));
    linha('Gêneros:', generos);
    linha('Estúdio:', (it.Studios || []).map(function (s) { return s.Name; }));
    if (it.OfficialRating) sobre.push('<p><span class="pf-pn-rot">Classificação:</span> ' + seloIdade(it.OfficialRating) + ' <span class="pf-pn-clstxt">' + esc(it.OfficialRating) + '</span></p>');

    var nome = esc(colecao ? 'Coleção ' + nomeSaga(it.Name) : it.Name || '');
    ov.innerHTML =
      '<div class="pf-pn" role="dialog" aria-modal="true" aria-label="' + nome + '">' +
      '<div class="pf-pn-topo"' + (fundo ? ' style="background-image:url(&quot;' + esc(fundo) + '&quot;)"' : '') + '>' +
      '<button type="button" class="pf-pn-x" aria-label="Fechar">' + ICO_X + '</button>' +
      '<div class="pf-pn-capa">' +
      (t.Logo ? '<img class="pf-pn-logo" alt="' + nome + '" src="' + esc(img(it.Id, 'Logo', 900)) + '">' : '<h2 class="pf-pn-tit">' + nome + '</h2>') +
      '<div class="pf-pn-bts"><button type="button" class="pf-pn-play">' + ICO.play + '<span>Assistir</span></button>' + htmlAcoes(it) +
      (podeBaixar(it) ? '<button type="button" class="pf-pv-bt pf-pn-baixar" aria-label="Baixar" data-dica="Baixar">' + ICO_BAIXAR + '<span>Baixar</span></button>' : '') + '</div>' +
      '</div></div>' +
      '<div class="pf-pn-corpo">' +
      '<div class="pf-pn-det"><div class="pf-pn-esq">' +
      '<div class="pf-pn-meta">' + meta.join('') + '</div>' +
      (it.OfficialRating ? '<div class="pf-pn-cls">' + seloIdade(it.OfficialRating) + '</div>' : '') +
      '<div class="pf-pn-retomar"></div>' +
      (it.Overview ? '<p class="pf-pn-sin">' + esc(it.Overview) + '</p>' : '') +
      '</div><div class="pf-pn-dir">' + dir + '</div></div>' +
      (serie ? '<section class="pf-pn-eps"><div class="pf-pn-cab"><h3>Episódios</h3><div class="pf-tsel"></div></div><div class="pf-eps-lista"><div class="pf-pn-carreg"></div></div></section>' : '') +
      '<section class="pf-pn-sem"><h3>' + (colecao ? 'Nesta coleção' : 'Títulos semelhantes') + '</h3><div class="pf-pn-grade"></div></section>' +
      (sobre.length ? '<section class="pf-pn-sobre"><h3>Sobre <b>' + nome + '</b></h3>' + sobre.join('') + '</section>' : '') +
      '</div></div>';

    var pn = ov.querySelector('.pf-pn');
    var lg = ov.querySelector('.pf-pn-logo'); if (lg) lg.onerror = function () { lg.outerHTML = '<h2 class="pf-pn-tit">' + nome + '</h2>'; };
    ov.querySelector('.pf-pn-x').onclick = function () { fecharPainel(); };
    ov.onclick = function (e) { if (e.target === ov) fecharPainel(); };
    var mel = ov.querySelector('.pf-pn-maisel');
    if (mel) mel.onclick = function (e) { e.preventDefault(); var s = ov.querySelector('.pf-pn-sobre'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    ligarAcoes(ov.querySelector('.pf-pn-bts'), it, pn);
    var bx = ov.querySelector('.pf-pn-baixar'); if (bx) bx.onclick = function (e) { e.stopPropagation(); baixar(it); };
    ligarDicas(pn);

    /* Assistir: filme continua de onde parou; serie toca o proximo episodio */
    var play = ov.querySelector('.pf-pn-play');
    var alvoPlay = it, versoesDoFilme = it.Type === 'Movie' ? buscarVersoes(it.Id) : null;
    play.onclick = function () { if (!play.classList.contains('pf-off')) fecharPainel().then(function () { tocar(alvoPlay); }); };
    if (it.Type !== 'BoxSet') { play.setAttribute('data-disp-id', it.Id); pintarPainelFora(ov); }
    (async function () {
      var alvo = it;
      if (serie) {
        try {
          /* veio de um episodio (ex.: "Continuar assistindo"): e ele que continua; senao, o proximo da serie */
          if (foco.episodio) alvo = await A.getJSON(A.getUrl('Users/' + uid + '/Items/' + foco.episodio));
          else {
            var nu = await A.getJSON(A.getUrl('Shows/NextUp', { userId: uid, seriesId: it.Id, limit: 1, enableResumable: true }));
            alvo = nu.Items && nu.Items[0];
          }
        } catch (e) { alvo = null; }
        if (alvo && !foco.temporada) { foco.temporada = alvo.SeasonId; foco.episodio = alvo.Id; }
        if (alvo) alvoPlay = alvo;
        else {
          try { var pe = await A.getJSON(A.getUrl('Shows/' + it.Id + '/Episodes', { userId: uid, limit: 1 })); porInfoMidia(ov, pe.Items && pe.Items[0]); } catch (e) { /* sem episodios */ }
        }
      }
      /* saga: o filme que o Assistir vai tocar; nenhum no ar, vale o primeiro, e o botao diz que esta indisponivel */
      if (saga) alvo = (await filaDaSaga(saga).catch(function () { return []; }))[0] || { Id: saga.filmes[0][0] };
      if (!colecao) porInfoMidia(ov, alvo);
      if (alvo && (saga || !colecao)) { play.setAttribute('data-disp-id', alvo.Id); conferirIds([alvo.Id]).then(function () { pintarPainelFora(ov); }); }
      var ud = alvo && alvo.UserData || {};
      if (alvo && /^(Movie|Episode)$/.test(alvo.Type)) {
        try {
          var copias = await (alvo === it ? versoesDoFilme : buscarVersoes(alvo.Id));
          if (copias.length > 1) ud = Object.assign({}, ud, { PlaybackPositionTicks: pontoDoTitulo(copias) });
        } catch (e) { /* fica o ponto do proprio item */ }
      }
      var qual = alvo && (alvo.Type === 'Episode' ? 'T' + (alvo.ParentIndexNumber || 1) + ':E' + (alvo.IndexNumber || 1) : saga && alvo.pfN ? 'Filme ' + alvo.pfN + ' de ' + saga.filmes.length : '');
      if (qual) qual = '<div class="pf-pn-epatual"><b>' + qual + '</b> \u201c' + esc(alvo.Name || '') + '\u201d</div>';
      if (alvo && ud.PlaybackPositionTicks && alvo.RunTimeTicks) {
        play.setAttribute('data-rotulo', 'Continuar');
        if (!play.classList.contains('pf-off')) play.querySelector('span').textContent = 'Continuar';
        var pct = Math.min(100, ud.PlaybackPositionTicks / alvo.RunTimeTicks * 100);
        ov.querySelector('.pf-pn-retomar').innerHTML = qual + '<div class="pf-pv-prog"><div class="pf-pv-barra"><i style="width:' + pct.toFixed(1) + '%"></i></div><span>' +
          Math.round(ud.PlaybackPositionTicks / 6e8) + ' de ' + duracao(alvo.RunTimeTicks) + '</span></div>';
      } else if (saga && alvo.pfN > 1) ov.querySelector('.pf-pn-retomar').innerHTML = qual;
      if (serie) montarTemporadas(ov, it, foco);
    })();
    if (it.Type === 'Movie') versoesDoFilme.then(function (l) { return porVersoes(ov, it, l); }).catch(function (e) { console.warn('[pobreflix] versoes', e); });

    var pSaga = colecao ? Promise.resolve(saga) : it.Type === 'Movie' && CFG.sagas ? sagaDe(it).catch(function (e) { console.warn('[pobreflix] saga', e); return null; }) : Promise.resolve(null);
    if (!colecao) montarSaga(ov, it, pSaga);
    montarSemelhantes(ov, it, pSaga);

    if (!velho) {
      rolagemAntes = [document.documentElement.style.overflow, document.body.style.overflow];
      /* so no body: travar tambem o html fazia a pagina pular para o topo */
      document.body.style.overflow = 'hidden';
      document.body.appendChild(ov);
      ov.getBoundingClientRect();
      ov.classList.add('on');
      if (!painelHist) {
        try { history.pushState(Object.assign({}, history.state, { pfPainel: 1 }), '', location.href); painelHist = true; } catch (e) {}
      }
    } else {
      ov.scrollTop = 0;
    }
    ov.querySelector('.pf-pn-x').focus({ preventScroll: true });
  }

  async function montarTemporadas(ov, serie, foco) {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var box = ov.querySelector('.pf-tsel');
    try {
      var r = await A.getJSON(A.getUrl('Shows/' + serie.Id + '/Seasons', { userId: uid, fields: 'ChildCount' }));
      var ts = r.Items || [];
      if (!ts.length) { ov.querySelector('.pf-eps-lista').innerHTML = ''; return; }
      var atual = ts.filter(function (s) { return s.Id === foco.temporada; })[0] ||
        ts.filter(function (s) { return s.IndexNumber > 0; })[0] || ts[0];
      function rotulo(s) { return s.Name || ('Temporada ' + s.IndexNumber); }
      box.innerHTML = '<button type="button" class="pf-tsel-bt"' + (ts.length < 2 ? ' disabled' : '') + '><span></span>' + (ts.length > 1 ? '<i></i>' : '') + '</button>' +
        '<div class="pf-tsel-menu" role="listbox">' + ts.map(function (s) {
          return '<button type="button" role="option" data-id="' + s.Id + '">' + esc(rotulo(s)) +
            (s.ChildCount ? ' <small>(' + s.ChildCount + ' episódio' + (s.ChildCount > 1 ? 's' : '') + ')</small>' : '') + '</button>';
        }).join('') + '</div>';
      var bt = box.querySelector('.pf-tsel-bt');
      bt.onclick = function (e) { e.stopPropagation(); box.classList.toggle('aberto'); };
      ov.addEventListener('click', function (e) { if (!box.contains(e.target)) box.classList.remove('aberto'); });
      box.querySelector('.pf-tsel-menu').onclick = function (e) {
        var o = e.target.closest('[data-id]'); if (!o) return;
        box.classList.remove('aberto');
        var s = ts.filter(function (x) { return x.Id === o.getAttribute('data-id'); })[0];
        escolher(s);
      };
      function escolher(s) {
        atual = s;
        bt.querySelector('span').textContent = rotulo(s);
        box.querySelectorAll('[data-id]').forEach(function (o) { o.classList.toggle('on', o.getAttribute('data-id') === s.Id); });
        montarEpisodios(ov, serie, s, foco.episodio);
      }
      escolher(atual);
    } catch (e) {
      console.warn('[pobreflix] temporadas', e);
      ov.querySelector('.pf-eps-lista').innerHTML = '';
    }
  }

  async function montarEpisodios(ov, serie, temporada, focoEp) {
    var A = window.ApiClient, uid = A.getCurrentUserId();
    var lista = ov.querySelector('.pf-eps-lista');
    lista.innerHTML = '<div class="pf-pn-carreg"></div>';
    try {
      var r = await A.getJSON(A.getUrl('Shows/' + serie.Id + '/Episodes', { userId: uid, seasonId: temporada.Id, fields: 'Overview,CanDownload' }));
      var eps = r.Items || [], admin = await ehAdmin();
      var reserva = serie.BackdropImageTags && serie.BackdropImageTags.length ? img(serie.Id, 'Backdrop', 400, 0) : '';
      lista.innerHTML = eps.map(function (e) {
        var ud = e.UserData || {};
        var pic = e.ImageTags && e.ImageTags.Primary ? img(e.Id, 'Primary', 400) : reserva;
        var pct = ud.Played ? 100 : (ud.PlaybackPositionTicks && e.RunTimeTicks ? Math.min(100, ud.PlaybackPositionTicks / e.RunTimeTicks * 100) : 0);
        return '<div class="pf-ep' + (e.Id === focoEp ? ' atual' : '') + '" data-id="' + e.Id + '" data-disp-id="' + e.Id + '" role="button" tabindex="0">' +
          '<div class="pf-ep-n">' + (e.IndexNumber != null ? e.IndexNumber : '') + '</div>' +
          '<div class="pf-ep-img"' + (pic ? ' style="background-image:url(&quot;' + esc(pic) + '&quot;)"' : '') + '>' +
          '<span class="pf-play-circ">' + ICO.play + '</span>' +
          (pct ? '<div class="pf-ep-prog"><i style="width:' + pct.toFixed(1) + '%"></i></div>' : '') + '</div>' +
          '<div class="pf-ep-txt"><div class="pf-ep-top"><b>' + (e.IndexNumber != null ? '<i class="pf-ep-num">' + e.IndexNumber + '. </i>' : '') + esc(e.Name || '') + '</b>' +
          '<div class="pf-ep-dir">' + (e.RunTimeTicks ? '<span>' + duracao(e.RunTimeTicks) + '</span>' : '') +
          (podeBaixar(e) ? '<button type="button" class="pf-ep-info pf-ep-bx" aria-label="Baixar o episódio ' + (e.IndexNumber != null ? e.IndexNumber : '') + '" data-dica="Baixar">' + ICO_BAIXAR + '</button>' : '') +
          (admin ? '<button type="button" class="pf-ep-info pf-ep-mid" aria-label="Informações de mídia do episódio ' + (e.IndexNumber != null ? e.IndexNumber : '') + '" data-dica="Informações de mídia">' + ICO_PONTOS + '</button>' : '') + '</div></div>' +
          (e.Overview ? '<p>' + esc(e.Overview) + '</p>' : '') + '</div></div>';
      }).join('') || '<p class="pf-pn-vazio">Nenhum episódio nesta temporada.</p>';
      lista.querySelectorAll('.pf-ep').forEach(function (el) {
        el.onclick = function (ev) {
          var e = eps.filter(function (x) { return x.Id === el.getAttribute('data-id'); })[0];
          if (ev.target.closest('.pf-ep-bx')) { baixar(e); return; }
          if (ev.target.closest('.pf-ep-info')) { abrirInfoMidia(e); return; }
          if (el.classList.contains('pf-semsinal')) { avisar('Indisponível no momento. O servidor deste título está fora do ar.'); return; }
          fecharPainel().then(function () { tocar(e); });
        };
        el.onkeydown = function (ev) { if (ev.key === 'Enter' && ev.target === el) el.click(); };
      });
      conferirIds(idsDe(eps)).then(function () { pintarPainelFora(ov); });
      expandirEpisodios(ov, lista, focoEp);
    } catch (e) {
      console.warn('[pobreflix] episodios', e);
      lista.innerHTML = '<p class="pf-pn-vazio">Não foi possível carregar os episódios.</p>';
    }
  }

  /* lista longa igual a Netflix: 10 episodios; o botao abre ate 30; rolando ate o fim carrega o resto */
  var EPS_INICIO = 10, EPS_ABRIR = 30, EPS_LOTE = 30;
  function expandirEpisodios(ov, lista, focoEp) {
    var sec = lista.closest('.pf-pn-eps');
    var velho = sec.querySelector('.pf-pn-divisor'); if (velho) velho.remove();
    if (sec._obs) { sec._obs.disconnect(); sec._obs = null; }
    var itens = [].slice.call(lista.querySelectorAll('.pf-ep'));
    if (itens.length <= EPS_INICIO) return;
    var pos = itens.findIndex(function (e) { return e.getAttribute('data-id') === focoEp; });
    var limite = EPS_INICIO, aberto = false;
    var div = document.createElement('div');
    div.className = 'pf-pn-divisor';
    div.innerHTML = '<button type="button" class="pf-pv-bt" aria-label="Mostrar mais" data-dica="Mostrar mais">' + ICO.abrir + '</button>';
    sec.appendChild(div);
    var bt = div.querySelector('button');
    var sentinela = document.createElement('div');
    sentinela.className = 'pf-eps-fim';
    function aplicar() {
      itens.forEach(function (e, i) { e.classList.toggle('oculto', i >= limite); });
      sec.classList.toggle('tudo', aberto);
      var d = aberto ? 'Mostrar menos' : 'Mostrar mais';
      bt.setAttribute('data-dica', d); bt.setAttribute('aria-label', d);
      if (aberto && limite < itens.length) lista.appendChild(sentinela); else sentinela.remove();
    }
    /* o episodio em andamento fica sempre visivel */
    if (pos >= EPS_INICIO) { aberto = true; limite = Math.min(itens.length, Math.max(EPS_ABRIR, pos + 1)); }
    sec._obs = new IntersectionObserver(function (es) {
      if (!aberto || !es.some(function (x) { return x.isIntersecting; })) return;
      limite = Math.min(itens.length, limite + EPS_LOTE);
      aplicar();
    }, { root: ov, rootMargin: '0px 0px 200px 0px' });
    sec._obs.observe(sentinela);
    bt.onclick = function () {
      aberto = !aberto;
      limite = aberto ? Math.min(itens.length, EPS_ABRIR) : EPS_INICIO;
      aplicar();
      mostrarDica(ov.querySelector('.pf-pn'), bt);
      if (!aberto) sec.scrollIntoView({ block: 'start' });
    };
    aplicar();
  }

  var MOSTRAR_SEM = 9, MOSTRAR_SAGA = 6, MOSTRAR_COL = 30;
  /* cartoes de titulos do painel; do "mostrar" em diante ficam atras do botao Mostrar mais */
  function preencherGrade(ov, sec, itens, mostrar) {
    var grade = sec.querySelector('.pf-pn-grade');
    grade.innerHTML = itens.map(function (x, i) {
      var e = escolherImagem(x, false);
      var dur = x.Type === 'Series' && x.ChildCount ? x.ChildCount + (x.ChildCount > 1 ? ' temporadas' : ' temporada') : x.RunTimeTicks ? duracao(x.RunTimeTicks) : '';
      return '<div class="pf-sc' + (i >= mostrar ? ' extra' : '') + '" data-i="' + i + '"' + (x.Type === 'BoxSet' ? '' : ' data-disp-id="' + x.Id + '"') + '>' +
        '<div class="pf-sc-img"' + (e.img ? ' style="background-image:url(&quot;' + esc(e.img) + '&quot;)"' : '') + '>' +
        (e.logo ? '<img class="pf-sc-logo" alt="" loading="lazy" src="' + esc(e.logo) + '">' : (e.tit || !e.img) ? '<span class="pf-sc-tit">' + esc(x.Name || '') + '</span>' : '') +
        (dur ? '<span class="pf-sc-dur">' + dur + '</span>' : '') +
        '<span class="pf-play-circ">' + ICO.play + '</span><span class="pf-indisp">Indisponível no momento</span></div>' +
        '<div class="pf-sc-info"><div class="pf-sc-lin"><div class="pf-sc-meta">' + seloIdade(x.OfficialRating) + seloHD(x) +
        (x.ProductionYear ? '<span>' + x.ProductionYear + '</span>' : '') + '</div>' + htmlFav(x) + '</div>' +
        (x.Overview ? '<p class="pf-sc-sin">' + esc(x.Overview) + '</p>' : '') + '</div></div>';
    }).join('');
    grade.querySelectorAll('.pf-sc').forEach(function (c) {
      var x = itens[+c.getAttribute('data-i')];
      ligarFav(c.querySelector('.pf-pv-fav'), x, ov.querySelector('.pf-pn'));
      c.querySelector('.pf-sc-img').onclick = function (ev) { ev.stopPropagation(); if (c.classList.contains('pf-semsinal')) { abrirPainel(x.Id); return; } fecharPainel().then(function () { tocar(x); }); };
      c.querySelector('.pf-sc-info').onclick = function (ev) { if (!ev.target.closest('button')) abrirPainel(x.Id); };
      var lg = c.querySelector('.pf-sc-logo');
      if (lg) lg.onerror = function () { lg.outerHTML = '<span class="pf-sc-tit">' + esc(x.Name || '') + '</span>'; };
    });
    conferirIds(idsDe(itens)).then(function () { pintarPainelFora(ov); });
    if (itens.length <= mostrar) return;
    var div = document.createElement('div');
    div.className = 'pf-pn-divisor';
    div.innerHTML = '<button type="button" class="pf-pv-bt" aria-label="Mostrar mais" data-dica="Mostrar mais">' + ICO.abrir + '</button>';
    sec.appendChild(div);
    var b = div.querySelector('button');
    b.onclick = function () {
      var ab = sec.classList.toggle('tudo');
      b.setAttribute('data-dica', ab ? 'Mostrar menos' : 'Mostrar mais');
      b.setAttribute('aria-label', b.getAttribute('data-dica'));
      mostrarDica(ov.querySelector('.pf-pn'), b);
      if (!ab) sec.scrollIntoView({ block: 'start' });
    };
  }

  /* os outros filmes da mesma colecao, antes dos semelhantes, como na Netflix */
  async function montarSaga(ov, it, pSaga) {
    var sem = ov.querySelector('.pf-pn-sem'), s = await pSaga;
    if (!s || !ov.contains(sem)) return;
    var sec = document.createElement('section');
    sec.className = 'pf-pn-sem pf-pn-saga';
    sec.innerHTML = '<h3>' + ICO_B.colecao + '<span>Coleção ' + esc(s.nome) + '</span></h3><div class="pf-pn-grade"></div>';
    sem.before(sec);
    try {
      var itens = (await filmesDaSaga(s)).filter(function (x) { return !s.filmes.some(function (f) { return f.indexOf(it.Id) >= 0 && f.indexOf(x.Id) >= 0; }); });
      if (itens.length) preencherGrade(ov, sec, itens, MOSTRAR_SAGA); else sec.remove();
    } catch (e) {
      console.warn('[pobreflix] saga', e);
      sec.remove();
    }
  }

  async function montarSemelhantes(ov, it, pSaga) {
    var A = window.ApiClient, uid = A.getCurrentUserId(), colecao = it.Type === 'BoxSet';
    var sec = ov.querySelector('.pf-pn-sem');
    try {
      var q = { userId: uid, fields: CAMPOS_CARTAO, enableImageTypes: 'Primary,Backdrop,Thumb,Logo' };
      var pedido = colecao ? null : A.getJSON(A.getUrl('Items/' + it.Id + '/Similar', Object.assign({ limit: 26 }, q)));
      var s = await pSaga;
      var r = colecao && s ? { Items: await filmesDaSaga(s) }
        : await (pedido || A.getJSON(A.getUrl('Items', Object.assign({ parentId: it.Id, sortBy: 'ProductionYear,SortName' }, q))));
      /* tira o proprio titulo e copias dele (mesmo nome e ano) que o Jellyfin as vezes devolve como "semelhante",
         e os da saga, que ja estao logo acima */
      var vistos = {};
      vistos[(it.Name || '').toLowerCase() + '|' + (it.ProductionYear || '')] = 1;
      var itens = (r.Items || []).filter(function (x) {
        if (!TIPOS_PN.test(x.Type) || x.Id === it.Id) return false;
        if (colecao) return true;
        var k = (x.Name || '').toLowerCase() + '|' + (x.ProductionYear || '');
        if (vistos[k] || s && temFilme(s, x.Id)) return false;
        vistos[k] = 1;
        return true;
      });
      if (!colecao) itens = itens.slice(0, 18);
      if (itens.length) preencherGrade(ov, sec, itens, colecao ? MOSTRAR_COL : MOSTRAR_SEM); else sec.remove();
    } catch (e) {
      console.warn('[pobreflix] semelhantes', e);
      sec.remove();
    }
  }
  /* ---------- tirar de "Continuar assistindo" ----------
     O Jellyfin monta a fileira com o que tem ponto salvo; remover e apagar esse ponto (so do
     usuario logado) e "Desfazer" grava o mesmo ponto de volta. No PC o X fica na previa; nas telas
     de toque, cada cartao da fileira tem um botao de tres pontos que abre um menu embaixo. */
  var ICO_PTS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>';
  var ICO_MENU = {
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7v.4"/></svg>',
    tirar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/></svg>'
  };
  var semPreviaAte = 0;   // o cartao que desliza para baixo do mouse nao abre a previa na hora
  var foraCont = {}, menuHist = false, avisoTimer = null, removendo = false;

  /* o Jellyfin guarda a fileira por 60 s no navegador: quem recarrega logo depois de remover
     veria o titulo de novo. Lembra os removidos por esse tempo. */
  var FORA_CH = 'pf-semsinal-continuar', foraDe = null;
  function lerFora() {
    var uid = usuario();
    if (foraDe === uid) return;
    foraDe = uid; foraCont = {};
    try {
      var g = JSON.parse(localStorage.getItem(FORA_CH) || 'null');
      if (g && g.u === uid) Object.keys(g.i).forEach(function (id) { if (Date.now() - g.i[id] < 75e3) foraCont[id] = { em: g.i[id], secs: [] }; });
    } catch (e) { /* sem armazenamento */ }
    reverContinuar();
  }
  function guardarFora() {
    var i = {};
    Object.keys(foraCont).forEach(function (id) { if (Date.now() - foraCont[id].em < 75e3) i[id] = foraCont[id].em; });
    try {
      if (Object.keys(i).length) localStorage.setItem(FORA_CH, JSON.stringify({ u: usuario(), i: i })); else localStorage.removeItem(FORA_CH);
    } catch (e) { /* sem armazenamento */ }
  }

  function rotuloEp(it) { return it.Type === 'Episode' ? 'T' + (it.ParentIndexNumber || 1) + ':E' + (it.IndexNumber || 1) : ''; }
  function nomeCont(it) { return it.Type === 'Episode' && it.SeriesName ? it.SeriesName + ' ' + rotuloEp(it) : it.Name || ''; }

  /* acha as fileiras (as do Jellyfin e as nossas), poe o botao nos cartoes e esconde os removidos */
  function marcarContinuar() {
    lerFora();
    document.querySelectorAll('.homeSectionsContainer .verticalSection').forEach(function (sec) {
      if (!sec.classList.contains('pf-cont')) {
        var h = sec.querySelector('.sectionTitle');
        if (!h || !/^(continuar assistindo|continue watching)$/i.test(h.textContent.trim())) return;
        sec.classList.add('pf-cont');
      }
      var cs = sec.querySelectorAll('.card[data-id]'), tem = 0;
      cs.forEach(function (c) {
        var fora = !!foraCont[c.getAttribute('data-id')];
        c.classList.toggle('pf-saiu', fora);
        if (!fora) tem++;
        var cx = c.querySelector('.cardScalable');
        if (!cx || cx.querySelector('.pf-pts')) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'pf-pts'; b.innerHTML = ICO_PTS;
        b.setAttribute('aria-label', 'Mais opções');
        b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); abrirMenuCont(c.getAttribute('data-id')); };
        cx.appendChild(b);
      });
      sec.classList.toggle('pf-cont-vazia', cs.length > 0 && !tem);
    });
    /* o mesmo titulo em outras fileiras: some so a barrinha */
    document.querySelectorAll('.homeSectionsContainer .card.pf-sembarra').forEach(function (c) { if (!foraCont[c.getAttribute('data-id')]) c.classList.remove('pf-sembarra'); });
    Object.keys(foraCont).forEach(function (id) {
      document.querySelectorAll('.homeSectionsContainer .card[data-id="' + id + '"]').forEach(function (c) { c.classList.add('pf-sembarra'); });
    });
  }

  /* voltou do player: se a pessoa assistiu de novo a um titulo removido, ele volta para a fileira */
  function reverContinuar() {
    var A = window.ApiClient, ids = Object.keys(foraCont);
    if (!ids.length || !usuario()) return;
    A.getJSON(A.getUrl('Items', { userId: A.getCurrentUserId(), ids: ids.join(',') })).then(function (r) {
      var volta = (r.Items || []).filter(function (it) { return it.UserData && it.UserData.PlaybackPositionTicks; });
      if (volta.length) voltarCartao(volta);
    }).catch(function (e) { console.warn('[pobreflix] continuar', e); });
  }

  function gravarPonto(id, ticks) {
    var A = window.ApiClient;
    delete dados[id];
    if (itensVistos[id] && itensVistos[id].UserData) itensVistos[id].UserData.PlaybackPositionTicks = ticks;
    return A.ajax({ type: 'POST', url: A.getUrl('UserItems/' + id + '/UserData', { userId: A.getCurrentUserId() }),
      data: JSON.stringify({ PlaybackPositionTicks: ticks }), contentType: 'application/json' });
  }

  async function removerDeContinuar(it) {
    if (removendo) return;
    removendo = true;
    var A = window.ApiClient, uid = A.getCurrentUserId(), feitos = [];
    try {
      /* ponto atual (pode ter mudado em outro aparelho) e copias do mesmo titulo, ex.: filmes e filmes4k */
      var r = await Promise.all([
        A.getJSON(A.getUrl('Users/' + uid + '/Items/' + it.Id)),
        A.getJSON(A.getUrl('Users/' + uid + '/Items/Resume', { userId: uid, MediaTypes: 'Video', Limit: 100 }))
      ]);
      var eu = r[0], chave = function (x) { return [x.Type, x.SeriesName || '', x.ParentIndexNumber || '', x.IndexNumber || '', (x.Name || '').toLowerCase(), x.ProductionYear || ''].join('|'); };
      var alvos = [eu].concat((r[1].Items || []).filter(function (x) { return x.Id !== eu.Id && chave(x) === chave(eu); }))
        .map(function (x) { return { id: x.Id, it: x, ticks: (x.UserData && x.UserData.PlaybackPositionTicks) || 0, prog: x.UserData && x.UserData.PlayedPercentage }; });
      /* copias unidas: a lista so traz a ultima vista, mas o ponto antigo das outras faria o titulo voltar.
         Vao na frente para que, no Desfazer, a ultima vista continue sendo a ultima gravada */
      try {
        alvos = (await buscarVersoes(eu.Id)).filter(function (v) { return v.Confere && v.Posicao && !alvos.some(function (a) { return a.id === v.Id; }); })
          .map(function (v) { return { id: v.Id, it: Object.assign({}, eu, { Id: v.Id }), ticks: v.Posicao, copia: true }; }).concat(alvos);
      } catch (e) { /* segue com o que ja tem */ }
      for (var i = 0; i < alvos.length; i++) { await gravarPonto(alvos[i].id, 0); feitos.push(alvos[i]); }
      alvos.forEach(function (a) {
        foraCont[a.id] = { em: Date.now(), secs: [].filter.call(document.querySelectorAll('.pf-cont'), function (s) { return s.querySelector('.card[data-id="' + a.id + '"]'); }) };
      });
      guardarFora();
      marcarContinuar();
      avisar('"' + nomeCont(eu) + '" saiu de Continuar assistindo', async function () {
        try {
          for (var j = 0; j < alvos.length; j++) { if (alvos[j].ticks) await gravarPonto(alvos[j].id, alvos[j].ticks); alvos[j].it.UserData = Object.assign({}, alvos[j].it.UserData, { PlaybackPositionTicks: alvos[j].ticks, PlayedPercentage: alvos[j].prog }); }
          voltarCartao(alvos.filter(function (a) { return !a.copia; }).map(function (a) { return a.it; }));
        } catch (e) { console.warn('[pobreflix] desfazer', e); avisar('Não foi possível desfazer. Tente de novo.'); }
      });
    } catch (e) {
      console.warn('[pobreflix] remover', e);
      for (var k = 0; k < feitos.length; k++) { try { await gravarPonto(feitos[k].id, feitos[k].ticks); } catch (er) { /* segue */ } }
      avisar('Não foi possível remover. Tente de novo.');
    } finally { removendo = false; }
  }

  /* se o Jellyfin refez a fileira nesse meio tempo, o cartao nao esta mais la: poe um nosso no comeco */
  function voltarCartao(itens) {
    var onde = {};
    itens.forEach(function (it) { onde[it.Id] = (foraCont[it.Id] || { secs: [] }).secs; delete foraCont[it.Id]; });
    guardarFora();
    itens.slice(0, 1).forEach(function (it) {
      onde[it.Id].forEach(function (sec) {
        var ic = sec.querySelector('.itemsContainer');
        if (!sec.isConnected || !ic || itens.some(function (x) { return sec.querySelector('.card[data-id="' + x.Id + '"]'); })) return;
        ic.insertAdjacentHTML('afterbegin', htmlCartaoBib(it));
        sec.classList.remove('hide');
      });
    });
    marcarContinuar();
  }

  function avisar(texto, desfazer) {
    if (window.PFTV && window.PFTV.avisar && ehTv()) { window.PFTV.avisar(texto); return; }
    clearTimeout(avisoTimer);
    var v = document.getElementById('pf-aviso'); if (v) v.remove();
    var el = document.createElement('div');
    el.id = 'pf-aviso'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + esc(texto) + '</span>' + (desfazer ? '<button type="button">Desfazer</button>' : '');
    if (desfazer) el.querySelector('button').onclick = function () { clearTimeout(avisoTimer); el.remove(); desfazer(); };
    document.body.appendChild(el);
    avisoTimer = setTimeout(function () { el.remove(); }, desfazer ? 8000 : 4000);
  }

  /* o Voltar do celular fecha o menu, como no painel */
  function fecharMenuCont(modo) {
    var m = document.getElementById('pf-menuct'), espera = Promise.resolve();
    if (menuHist) {
      menuHist = false;
      if (!modo) espera = new Promise(function (res) {
        esperandoPop = res;
        history.back();
        setTimeout(function () { if (esperandoPop === res) { esperandoPop = null; res(); } }, 800);
      });
    }
    if (m) { m.id = ''; m.classList.remove('on'); setTimeout(function () { m.remove(); }, 200); }
    return espera;
  }

  async function abrirMenuCont(id) {
    if (document.getElementById('pf-menuct')) return;
    var it;
    delete dados[id];
    try { it = (await buscarDados(id)).it; } catch (e) { avisar('Não foi possível abrir. Tente de novo.'); return; }
    await conferirIds([it.Id]);
    if (document.getElementById('pf-menuct')) return;
    var m = document.createElement('div'), semTocar = foraDoAr(it.Id);
    m.id = 'pf-menuct'; m.className = 'pf-menuct';
    m.innerHTML = '<div class="pf-mc" role="dialog" aria-modal="true" aria-label="' + esc(nomeCont(it)) + '">' +
      '<div class="pf-mc-topo"><div><strong>' + esc(it.SeriesName || it.Name || '') + '</strong>' + (it.Type === 'Episode' ? '<small>' + rotuloEp(it) + ' \u201c' + esc(it.Name || '') + '\u201d</small>' : '') + '</div>' +
      '<button type="button" class="pf-mc-x" aria-label="Fechar">' + ICO_X + '</button></div>' +
      '<button type="button" data-a="tocar"' + (semTocar ? ' disabled' : '') + '>' + (semTocar ? ICO_SINAL + 'Indisponível no momento' : ICO.play + 'Continuar de onde parou') + '</button>' +
      '<button type="button" data-a="info">' + ICO_MENU.info + (it.Type === 'Episode' ? 'Episódios e informações' : 'Mais informações') + '</button>' +
      '<button type="button" data-a="tirar">' + ICO_MENU.tirar + 'Remover de Continuar assistindo</button></div>';
    m.addEventListener('click', function (e) {
      var b = e.target.closest('button'), a = b && b.getAttribute('data-a');
      if (!b && e.target.closest('.pf-mc')) return;
      fecharMenuCont().then(function () {
        if (a === 'tocar') tocar(it); else if (a === 'info') abrirPainel(id); else if (a === 'tirar') removerDeContinuar(it);
      });
    });
    document.body.appendChild(m);
    m.getBoundingClientRect();
    m.classList.add('on');
    try { history.pushState(history.state, '', location.href); menuHist = true; } catch (e) { /* sem passo no historico */ }
    m.querySelector('[data-a="tocar"]').focus({ preventScroll: true });
  }

  /* cliques que abrem o painel: cartoes da tela inicial, das bibliotecas (Filmes, Series, Animes,
     Colecoes), de Favoritos e da busca, o "Mais informacoes" do destaque e a previa.
     Ficam com o Jellyfin: os botoes do cartao, a selecao de varios itens, a pagina de detalhes
     antiga e tipos que o painel nao mostra (pastas, musicas, pessoas). */
  document.addEventListener('click', function (e) {
    if (!document.getElementById('pf-tema') || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var id = null;
    var link = e.target.closest('#pf-hero a.pf-more, #pf-hero-bib a.pf-more, #pf-previa a[href*="#/details?id="]');
    if (link) id = (link.getAttribute('href').match(/[?&]id=([^&]+)/) || [])[1];
    else {
      var card = e.target.closest('.card[data-id], .listItem[data-id]');
      if (card && !card.closest('#pf-hero, #pf-painel, #pf-previa, #itemDetailPage, .dialogContainer, .actionSheet') &&
        card.closest('.homeSectionsContainer, .page:not(.hide)') &&
        TIPOS_PN.test(card.getAttribute('data-type') || '') &&
        !card.querySelector('.itemSelectionPanel') &&
        !e.target.closest('button, .cardOverlayButton, .itemProgressBar, .listItemButton, input, .chkItemSelect')) id = card.getAttribute('data-id');
    }
    if (!id) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    abrirPainel(id);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (teclaApoio(e) || teclaFotos(e)) return;
    var info = e.key === 'Escape' && document.querySelector('.pf-info .btnCancel');
    if (info) { e.stopPropagation(); info.click(); return; }
    if (e.key === 'Escape' && document.getElementById('pf-menuct')) { e.stopPropagation(); fecharMenuCont(); return; }
    if (e.key === 'Escape' && document.getElementById('pf-painel') && !document.querySelector('.dialogContainer .dialog')) { e.stopPropagation(); fecharPainel(); }
  }, true);

  /* ---------- abertura ----------
     A marca (#pf-abre, posta pelo servidor na pagina) cobre a tela enquanto o Jellyfin carrega e o
     plugin monta tudo por baixo. So sai com a pagina parada e as imagens visiveis ja baixadas; se
     algo demorar demais, sai assim mesmo. */
  var CORT = { el: null, ini: 0, n: 0, mud: 0, olho: null, volta: 0, saindo: false, vez: 0, tela: '' };
  function vigiado(f) {
    return function () {
      var r = f.apply(this, arguments), vez = CORT.vez;
      if (CORT.el && r && r.then) {
        CORT.n++;
        var de = Date.now(), foi = function () { if (CORT.el && CORT.vez === vez) { CORT.n--; if (Date.now() - de > 30) CORT.mud = Date.now(); } };
        r.then(foi, foi);
      }
      return r;
    };
  }
  montarDestaque = vigiado(montarDestaque); montarTop10 = vigiado(montarTop10); montarSemana = vigiado(montarSemana); montarTemas = vigiado(montarTemas);
  arrumarCartoes = vigiado(arrumarCartoes); preencherBib = vigiado(preencherBib); preencherMeu = vigiado(preencherMeu);

  /* troca: cobre so a troca de menu, com menos espera que a abertura */
  function cobrir(el, troca) {
    if (CORT.el || !el) return;
    var calma = troca ? 100 : 300, limite = troca ? 4000 : 9000;
    CORT.el = el; CORT.ini = CORT.mud = Date.now(); CORT.n = 0; CORT.saindo = false; CORT.vez++;
    el.pfViva = true;
    CORT.olho = new MutationObserver(function () { CORT.mud = Date.now(); });
    CORT.olho.observe(document.body, { childList: true, subtree: true });
    CORT.volta = setInterval(function () {
      /* olha antes de chamar as montagens: logo depois da chamada todas ainda contam como em andamento */
      var t = Date.now();
      if (t - CORT.ini > limite) { descobrir(); return; }
      if (!CORT.saindo && !CORT.n && t - CORT.mud > calma && (troca ? telaPronta() : paginaPronta())) {
        var vez = CORT.vez;
        CORT.saindo = true; imagensVisiveis(troca ? 1200 : 2500).then(function () { if (CORT.vez === vez) descobrir(); });
      }
      try { sincronizar(); } catch (e) { console.warn('[pobreflix] abertura', e); }
    }, troca ? 50 : 100);
  }
  function descobrir() {
    var el = CORT.el;
    if (!el) return;
    clearInterval(CORT.volta); CORT.olho.disconnect(); CORT.el = null;
    document.documentElement.classList.remove('pf-trocando');
    el.classList.add('fim');
    setTimeout(function () { el.remove(); }, 350);
  }
  function paginaPronta() {
    var pg = document.querySelector('.page:not(.hide)');
    if (CFG.contas && window.PFCT !== null) {
      if (!window.PFCT || !window.PFCT.pronto()) return false;
      if (window.PFCT.aberto()) return true;
    }
    if (!ultimoUsuario) return !!(CFG.login && document.querySelector('#loginPage:not(.hide)') ? document.querySelector('.pf-lg .pf-lg-topo') : pg);
    if (!tema || !tema.sheet) return false;
    if (ehTv() && CFG.tv) return !!(document.documentElement.classList.contains('pf-tv-on') ? document.querySelector('#tv .pag') : window.PFTV && window.PFTV.sincronizar && pg);
    if (document.querySelector('.mdlSpinnerActive')) return false;
    if (/^#\/home(\?|$)/.test(location.hash) && !/[?&]tab=[1-9]/.test(location.hash)) {
      var home = document.querySelector('.homeSectionsContainer');
      return !!(home && home.querySelector('.verticalSection') && (home.querySelector(':scope > #pf-hero') || Date.now() < heroEspera));
    }
    return !!pg;
  }
  /* espera as imagens que a pessoa vai ver primeiro, no maximo o tempo dado */
  function imagensVisiveis(max) {
    var urls = {}, alt = window.innerHeight, larg = window.innerWidth;
    var dentro = function (e) { var r = e.getBoundingClientRect(); return r.width && r.top < alt && r.bottom > 0 && r.left < larg && r.right > 0; };
    document.querySelectorAll('#pf-hero, #pf-hero-bib').forEach(function (h) { var u = /url\("(.*?)"\)/.exec(h.style.getPropertyValue('--pf-img')); if (u) urls[u[1]] = 1; });
    document.querySelectorAll('.cardImageContainer, .pf-blimg').forEach(function (c) {
      if (!dentro(c)) return;
      var u = c.getAttribute('data-pf-bg') || (/url\("(.*?)"\)/.exec(c.style.backgroundImage) || [])[1];
      if (u) urls[u] = 1;
    });
    document.querySelectorAll('#pf-hero img, #pf-hero-bib img, .card img, header img, .pf-lg-topo img').forEach(function (i) { if (i.src && !i.complete && dentro(i)) urls[i.src] = 1; });
    var todas = Promise.all(Object.keys(urls).map(function (u) {
      return new Promise(function (ok) { var i = new Image(); i.onload = i.onerror = ok; i.src = u; });
    }));
    return Promise.race([todas, new Promise(function (ok) { setTimeout(ok, max); })]);
  }
  cobrir(document.getElementById('pf-abre'));

  /* ---------- troca de menu ----------
     O Jellyfin mostra a pagina dele assim que troca, antes de a nossa ser montada. Um fundo liso
     (#pf-troca), por baixo do topo, cobre a tela desde o toque ate a nossa estar pronta. */
  function telaNossa() {
    var x = location.hash, m;
    if (!ultimoUsuario || !tema || ehTv()) return '';
    if (/^#\/home(\?|$)/.test(x)) return /[?&]tab=1(&|$)/.test(x) ? 'meu' : /[?&]tab=[2-9]/.test(x) ? '' : 'inicial';
    if ((m = x.match(/^#\/(movies|tv)\?(.*)$/))) {
      var p = new URLSearchParams(m[2]);
      return BIB_LIGADO() && p.get('topParentId') && (!p.get('tab') || p.get('tab') === '0') ? 'bib|' + p.get('topParentId') + '|' + (p.get('pfgen') || '') : '';
    }
    return rotaPed() ? 'pedidos' : rotaBusca() ? 'busca' : ctRota() ? 'conta' : '';
  }
  function telaPronta() {
    var h = document.documentElement.classList, t = CORT.tela, tem = function (s) { var e = document.querySelector('.mainAnimatedPage:not(.hide) ' + s); return e && e.childElementCount ? e : null; };
    if (!tema || !tema.sheet) return false;
    if (t === 'inicial') {
      var home = tem('.tabContent.is-active .homeSectionsContainer');
      return !!(home && home.id !== 'pf-meu' && !home.closest('#pf-meu') && home.querySelector('.verticalSection') && (home.querySelector(':scope > #pf-hero') || Date.now() < heroEspera));
    }
    if (t === 'meu') return h.contains('pf-meu-on') && !!tem('#pf-meu .pf-bsecoes');
    if (t.indexOf('bib|') === 0) {
      var b = tem('> #pf-bib');
      return h.contains('pf-bib-on') && !!b && 'bib|' + b.getAttribute('data-chave') === t && !!b.querySelector('.pf-bsecoes > .verticalSection, .pf-bvazio');
    }
    if (t === 'pedidos') return h.contains('pf-ped-on') && !!document.querySelector('#pf-pedidos > *');
    if (t === 'busca') return h.contains('pf-busca-on') && !!document.querySelector('#pf-busca > *');
    if (t === 'conta') { var c = document.querySelector('.page.pf-ct:not(.hide)'); return !!c && (c.id !== 'userProfilePage' || c.hasAttribute('data-pf-ed')); }
    return true;
  }
  /* Em Filmes e Series a grade do Jellyfin fica escondida atras da nossa, mas montar e desmontar os
     100 cartoes dela prendia o navegador por mais de um segundo a cada troca: basta pedir um. */
  var abrirXhr = window.XMLHttpRequest && XMLHttpRequest.prototype.open;
  if (abrirXhr) XMLHttpRequest.prototype.open = function (metodo, url) {
    var a = [].slice.call(arguments);
    try {
      var u = String(url);
      if (/^get$/i.test(metodo) && /\/Items\?/.test(u) && /[?&]startIndex=0(&|$)/i.test(u) && /[?&]includeItemTypes=(Movie|Series)(&|$)/i.test(u) && telaNossa().indexOf('bib|') === 0) a[1] = u.replace(/([?&]limit=)\d+/i, function (t, p) { return p + '1'; });
    } catch (e) { console.warn('[pobreflix] grade', e); }
    return abrirXhr.apply(this, a);
  };
  var telaAtual = '';
  function trocou() {
    var nova = telaNossa(), minha = CORT.el && CORT.el.id === 'pf-troca';
    if (nova === telaAtual) return;
    telaAtual = nova;
    if (CORT.el && !minha) return;                                    // a abertura ja cobre tudo
    if (!nova) { if (minha) descobrir(); return; }
    CORT.tela = nova;
    if (minha) { CORT.vez++; CORT.n = 0; CORT.saindo = false; CORT.ini = CORT.mud = Date.now(); return; }   // trocou de novo antes de abrir
    var velha = document.getElementById('pf-troca'); if (velha) velha.remove();
    var c = document.createElement('div');
    c.id = 'pf-troca'; c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    document.documentElement.classList.add('pf-trocando');
    cobrir(c, true);
  }

  /* acabou de entrar: a inicial tambem so aparece pronta. O Jellyfin troca de pagina pelo historico,
     sem hashchange, entao a troca e vista na propria chamada */
  function entrou(antes) {
    if (CORT.el || !/#\/login/i.test(antes || '') || !/^#\/home/.test(location.hash)) return;
    var velha = document.getElementById('pf-abre'); if (velha) velha.remove();
    var ab = document.createElement('div');
    ab.id = 'pf-abre'; ab.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ab); cobrir(ab);
  }
  ['pushState', 'replaceState'].forEach(function (m) {
    var orig = history[m];
    history[m] = function () {
      var antes = location.href, r = orig.apply(this, arguments);
      try { entrou(antes); if (location.href !== antes) { trocou(); verConta(); } } catch (e) { console.warn('[pobreflix] entrada', e); }
      return r;
    };
  });

  /* o Jellyfin ja troca de pagina no popstate, que chega antes do hashchange */
  window.addEventListener('popstate', function () { try { trocou(); } catch (e) { console.warn('[pobreflix] troca', e); } }, true);
  /* o que o pobreflix-contas.js usa daqui; ele vem logo depois deste */
  if (CFG.contas) window.PFC = { cfg: CFG, esc: esc, nomeServe: nomeServe, usuario: usuario, foto: urlFoto, item: itemMenu, fotos: function () { return CFG.foto && FOTO.dados ? FOTO.dados.Lista : null; },
    mudou: function (id) { if (id) { FOTO.nova = id; if (FOTO.dados) { FOTO.dados.Atual = id; FOTO.dados.Precisa = false; } } verFoto(); } };
  setInterval(function () { if (!document.hidden) sincronizar(); }, 500);
  window.addEventListener('hashchange', function (e) {
    entrou(e.oldURL); trocou();
    if (/#\/video/.test(e.oldURL || '')) setTimeout(reverContinuar, 1500);
    var box = document.getElementById('pf-mob'); if (box) box.classList.remove('open');
    fecharPrevia(true);
    fecharPainel('navegou');
    fecharMenuCont('navegou');
    sincronizar();
  });
})();
