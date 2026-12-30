/* Pedidos dentro do site: a pagina, o painel de cada titulo e as respostas dos administradores.
   Carregado pelo pobreflix.js na primeira vez que a pagina abre. Fala so com o plugin
   (Pobreflix/Pedidos/...), que conversa com o Seerr: a chave dele nunca chega aqui.
   Endereco: #/search?pfped=explorar|meus|aprovar&pfpq=texto */
(function () {
  'use strict';
  var P = window.PFPED, esc = P.esc, NOME = P.cfg.nome;
  var IMG = 'https://image.tmdb.org/t/p/';
  var el = null, seq = 0, admin = null, esperando = 0, chave = null, espera = null;

  var CSS = [
    '#pf-pedidos{padding:28px 0 64px;color:#fff}',
    '#pf-pedidos h1{margin:0;font-size:32px;font-weight:700;line-height:41px}',
    '#pf-pedidos button,#pf-pedidos a,.pf-pdp button{font-family:inherit}',
    '.pf-pd-topo{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding:0 var(--pf-pad)}',
    '.pf-pd-topo p{margin:4px 0 0;font-size:16px;line-height:22px;color:rgba(255,255,255,.7)}',
    '.pf-pd-campo{position:relative;box-sizing:border-box;flex:0 1 400px;height:48px;margin:0}',
    '.pf-pd-campo>svg{position:absolute;left:16px;top:12px;width:24px;height:24px;pointer-events:none}',
    '.pf-pd-campo input{box-sizing:border-box;width:100%;height:100%;margin:0;padding:0 48px 0 50px;border:1px solid rgba(128,128,128,.7);border-radius:24px;outline:0;background:#161616;color:#fff;font:400 16px/24px inherit;font-family:inherit;font-size:16px;-webkit-appearance:none}',
    '.pf-pd-campo input::placeholder{color:rgb(150,150,150);opacity:1}',
    '.pf-pd-campo input:focus{border-color:#fff}',
    '.pf-pd-campo button{position:absolute;right:6px;top:4px;width:40px;height:40px;margin:0;padding:9px;border:0;border-radius:50%;background:none;color:#e5e5e5;cursor:pointer}',
    '.pf-pd-campo button[hidden]{display:none}.pf-pd-campo button svg{display:block;width:22px;height:22px}',
    '.pf-pd-abas{display:flex;gap:8px;padding:20px var(--pf-pad) 8px;overflow-x:auto;scrollbar-width:none}',
    '.pf-pd-abas::-webkit-scrollbar{display:none}',
    '.pf-pd-abas a{display:inline-flex;align-items:center;flex:none;box-sizing:border-box;height:40px;padding:0 18px;border-radius:20px;background:rgba(128,128,128,.25);color:rgba(255,255,255,.85);font-size:16px;font-weight:500;text-decoration:none;white-space:nowrap;transition:background .15s}',
    '.pf-pd-abas a.on{background:#fff;color:#000}',
    '.pf-pd-abas b{margin-left:8px;font-weight:500;opacity:.6}',
    '@media(hover:hover){.pf-pd-abas a:not(.on):hover{background:rgba(255,255,255,.2)}}',
    '.pf-pd-corpo{padding-top:16px;transition:opacity .15s}.pf-pd-corpo.indo{opacity:.5}',
    /* cartazes */
    '#pf-pedidos .homeSectionsContainer{--pf-n:9}',
    '@media(max-width:2559.95px){#pf-pedidos .homeSectionsContainer{--pf-n:8}}',
    '@media(max-width:1599.95px){#pf-pedidos .homeSectionsContainer{--pf-n:7}}',
    '@media(max-width:1279.95px){#pf-pedidos .homeSectionsContainer{--pf-n:6}}',
    '@media(max-width:959.95px){#pf-pedidos .homeSectionsContainer{--pf-n:5}}',
    '@media(max-width:599.95px){#pf-pedidos .homeSectionsContainer{--pf-n:3;--pf-rad:4px}}',
    '#pf-pedidos .pf-rolar{overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none;scroll-behavior:smooth;overscroll-behavior-x:contain;touch-action:pan-x pan-y}',
    '#pf-pedidos .pf-rolar::-webkit-scrollbar{display:none}#pf-pedidos .pf-rolar .itemsContainer{display:flex;flex-wrap:nowrap}',
    '#pf-pedidos .pf-cz{position:relative;display:block;box-sizing:border-box;aspect-ratio:2/3;border:0;border-radius:var(--pf-rad)!important;background:#262626!important;color:#fff;cursor:pointer;overflow:hidden!important;font-size:16px;text-align:center}',
    '.pf-cz-im{position:absolute;inset:0;border-radius:inherit;background:center/cover no-repeat}',
    '#pf-pedidos .pf-cz::after{content:"";position:absolute;inset:0;border-radius:inherit;background:rgba(255,255,255,0);transition:background .15s}',
    '@media(hover:hover){#pf-pedidos .pf-cz:hover::after{background:rgba(255,255,255,.1)}}',
    '#pf-pedidos :is(.pf-cz,.pf-pd-img):focus-visible{outline:3px solid #fff;outline-offset:-3px}',
    '.pf-cz-mais{position:absolute;right:8px;top:8px;box-sizing:border-box;width:34px;height:34px;padding:6px;border:1.5px solid rgba(255,255,255,.7);border-radius:50%;background:rgba(20,20,20,.7)}',
    '.pf-cz-mais svg{display:block;width:100%;height:100%}',
    '.pf-cz-st{position:absolute;left:0;right:0;bottom:0;padding:28px 6px 10px;background:linear-gradient(0deg,rgba(0,0,0,.92) 25%,rgba(0,0,0,0));font-size:14px;font-weight:600;line-height:18px}',
    '.pf-cz-grade{display:grid;grid-template-columns:repeat(var(--pf-n),minmax(0,1fr));gap:16px var(--pf-gap);padding:4px var(--pf-pad) 0}',
    '#pf-pedidos .pf-cz-grade .pf-cz{width:auto!important}',
    /* lista, no jeito dos episodios */
    '.pf-pd-lista{padding:0 var(--pf-pad)}',
    '.pf-pd-l{display:flex;align-items:center;gap:20px;padding:18px 0;border-bottom:1px solid #404040}',
    '.pf-pd-l:last-child{border-bottom:0}',
    '.pf-pd-img{position:relative;flex:none;box-sizing:border-box;width:200px;aspect-ratio:16/9;margin:0;padding:0;border:0;border-radius:4px;background:#2f2f2f center/cover no-repeat;cursor:pointer}',
    '.pf-pd-tx{flex:1;min-width:0}.pf-pd-tx h3{margin:0 0 6px;font-size:18px;font-weight:700;line-height:24px;overflow-wrap:anywhere}',
    '.pf-pd-tx p{margin:0;font-size:15px;line-height:21px;color:#a3a3a3}',
    '.pf-pd-fim{flex:none;display:flex;align-items:center;gap:16px}',
    '.pf-pd-st{font-size:16px;line-height:22px;color:#d2d2d2;white-space:nowrap}.pf-pd-st.fraco{color:#8c8c8c}',
    '.pf-pd-tag{display:inline-block;padding:3px 8px;border-radius:2px;background:#e50914;color:#fff;font-size:13px;font-weight:700;line-height:18px;white-space:nowrap}',
    '.pf-pd-bt{display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;height:40px;margin:0;padding:0 20px;border:0;border-radius:4px;background:#fff;color:#000!important;font-size:16px;font-weight:700;line-height:20px;text-decoration:none;white-space:nowrap;cursor:pointer;transition:background .15s}',
    '.pf-pd-bt svg{width:22px;height:22px;flex:none}.pf-pd-bt:hover{background:rgba(255,255,255,.75)}',
    '.pf-pd-bt.e{background:rgba(109,109,110,.7);color:#fff!important}.pf-pd-bt.e:hover{background:rgba(109,109,110,.4)}',
    '.pf-pd-bt:disabled{opacity:.5;cursor:default}.pf-pd-bt:focus-visible,.pf-pd-x:focus-visible,.pf-pd-abas a:focus-visible{outline:2px solid #fff;outline-offset:2px}',
    '.pf-pd-x{display:flex;align-items:center;justify-content:center;box-sizing:border-box;flex:none;width:40px;height:40px;margin:0;padding:9px;border:1px solid rgba(255,255,255,.5);border-radius:50%;background:rgba(42,42,42,.6);color:#fff;cursor:pointer;transition:border-color .15s}',
    '.pf-pd-x:hover{border-color:#fff}.pf-pd-x svg{width:20px;height:20px}',
    '.pf-pd-vazio{padding:72px var(--pf-pad);text-align:center;color:rgba(255,255,255,.7);font-size:16px;line-height:24px;overflow-wrap:anywhere}',
    '.pf-pd-vazio h2{margin:0 0 8px;font-size:24px;font-weight:600;line-height:32px;color:#fff}',
    '.pf-pd-vazio .pf-pd-bt{margin-top:24px}',
    '.pf-pd-mais{display:flex;justify-content:center;padding:28px var(--pf-pad) 0}',
    '.pf-pd-carreg{height:112px;margin:0 var(--pf-pad) 18px;border-radius:4px;background:linear-gradient(90deg,#1c1c1c 0%,#272727 50%,#1c1c1c 100%);background-size:200% 100%;animation:pf-carreg 1.2s linear infinite}',
    /* painel do titulo */
    '.pf-pdp .pf-pn{overflow:clip}',
    '.pf-pdp .pf-pn-capa{width:auto;right:var(--pf-pn-pad)}.pf-pdp .pf-pn-tit{max-width:75%}',
    '.pf-pdp .pf-pn-bts{flex-wrap:wrap}',
    '.pf-pdp .pf-pd-bt{height:42px;font-size:18px}.pf-pdp .pf-pd-bt.dito{background:none;color:#fff!important;padding:0 12px 0 0;cursor:default}',
    '.pf-pd-nota{margin:20px 0 0;padding-top:16px;border-top:1px solid #404040;font-size:15px;line-height:22px;color:#a3a3a3}',
    '.pf-pd-tps{margin:0;padding:0;list-style:none}',
    '.pf-pd-tp{display:flex;align-items:center;gap:16px;box-sizing:border-box;width:100%;min-height:60px;margin:0;padding:8px 4px;border:0;border-bottom:1px solid #404040;background:none;color:#fff;font-size:16px;line-height:22px;text-align:left;cursor:pointer}',
    '.pf-pd-tp:last-child{border-bottom:0}.pf-pd-tp :is(b,em){flex:none;white-space:nowrap}.pf-pd-tp s{text-decoration:none}.pf-pd-tp:disabled{color:#8c8c8c;cursor:default}.pf-pd-tp:not(:disabled):hover{background:rgba(255,255,255,.05)}',
    '.pf-pd-tp:focus-visible{outline:2px solid #fff;outline-offset:-2px}',
    '.pf-pd-tp b{font-weight:700}.pf-pd-tp span{color:#a3a3a3}.pf-pd-tp em{margin-left:auto;font-style:normal;color:#d2d2d2;text-align:right}.pf-pd-tp:disabled :is(span,em){color:#8c8c8c}',
    '.pf-pd-tp i{flex:none;box-sizing:border-box;width:24px;height:24px;padding:2px;border:2px solid #a3a3a3;border-radius:4px;color:#000}',
    '.pf-pd-tp i svg{display:none;width:100%;height:100%}.pf-pd-tp[aria-checked=true] i{border-color:#fff;background:#fff}.pf-pd-tp[aria-checked=true] i svg{display:block}',
    '.pf-pd-tp:disabled i{visibility:hidden}',
    '.pf-pd-barra{position:sticky;bottom:0;z-index:4;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px var(--pf-pn-pad);background:#232323;border-top:1px solid #404040;font-size:16px}',
    '.pf-pdp .pf-pn-corpo{padding-bottom:40px}.pf-pdp .pf-pn-corpo section h3{margin:32px 0 8px}',
    '@media(max-width:899.95px){#pf-pedidos{padding-top:16px}.pf-pd-img{width:150px}.pf-pd-l{gap:16px;padding:14px 0}.pf-pd-tx h3{font-size:16px;line-height:21px;margin-bottom:4px}.pf-pd-tx p{font-size:14px;line-height:19px}.pf-pd-st{font-size:15px}',
    '.pf-pdp .pf-pn-capa{right:auto}.pf-pdp .pf-pn-tit{max-width:none}.pf-pdp .pf-pd-bt:not(.dito):first-child{flex:1}.pf-pdp .pf-pn{display:flex;flex-direction:column}.pf-pdp .pf-pn-corpo{flex:1}.pf-pd-barra{padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px))}}',
    '@media(max-width:599.95px){.pf-pd-topo{display:block}.pf-pd-campo{height:44px;margin-top:14px}.pf-pd-campo>svg{left:12px;top:11px;width:22px;height:22px}.pf-pd-campo input{padding-left:44px;border:0;border-radius:4px;background:#333}.pf-pd-campo button{top:2px}',
    '#pf-pedidos h1{font-size:26px;line-height:33px}.pf-pd-topo p{font-size:15px;line-height:20px}.pf-pd-abas{padding-top:14px;padding-bottom:4px}.pf-pd-abas a{height:36px;padding:0 14px;font-size:14px}',
    '.pf-cz-st{font-size:12px;line-height:15px;padding-bottom:7px}.pf-cz-mais{right:5px;top:5px;width:28px;height:28px;padding:5px}.pf-cz-grade{row-gap:8px}',
    '#pf-pedidos .homeSectionsContainer .verticalSection>h2.sectionTitle{font-size:18px!important;font-weight:700!important;line-height:24px!important}',
    '.pf-pd-l{flex-wrap:wrap;gap:12px}.pf-pd-img{width:124px}.pf-pd-tx{min-width:calc(100% - 200px)}.pf-pd-st{font-size:14px;line-height:19px}',
    '.pf-pd-l:not(.larga) .pf-pd-fim :is(.pf-pd-st,.pf-pd-tag){display:none}.pf-pd-l:not(.larga) .pf-pd-bt{width:40px;padding:0;border-radius:50%}.pf-pd-l:not(.larga) .pf-pd-bt span{display:none}',
    '.pf-pd-l:not(.larga) .pf-pd-fim{flex-direction:column;gap:12px}.pf-pd-l.larga .pf-pd-fim{width:100%}.pf-pd-l.larga .pf-pd-bt{flex:1}.pf-pd-vazio{padding-top:48px}.pf-pd-vazio h2{font-size:20px;line-height:27px}}',
    '@media(max-width:599.95px){.pf-pd-tp s{display:none}.pf-pd-tp{gap:12px;font-size:15px}.pf-pdp .pf-pd-bt{font-size:16px;padding:0 16px}.pf-pdp .pf-pd-bt.dito{flex:1 0 100%;justify-content:flex-start;height:28px;padding:0}}',
    '.pf-pd-tx .so-cel{display:none}@media(max-width:599.95px){.pf-pd-l:not(.larga) .so-cel{display:block;margin-top:5px;color:#d2d2d2}.so-cel .pf-pd-tag{font-size:12px;line-height:16px;padding:1px 6px}}'
  ].join('');

  var LUPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M15.5 15.5L22 22"/></svg>';

  /* ---------- textos ---------- */
  function dia(s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; }
  function porExtenso(d) { return d.toLocaleDateString('pt-BR', d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }); }
  function quando(iso) {
    var d = new Date(iso), h = new Date(), n = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : n < 7 ? 'há ' + n + ' dias' : 'em ' + porExtenso(d);
  }
  function ano(s) { return (s || '').slice(0, 4); }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  /* 1,2,3,5 -> "Temporadas 1 a 3 e 5" */
  function textoTemporadas(l) {
    if (!l || !l.length) return '';
    var g = [];
    l.forEach(function (n) { var u = g[g.length - 1]; if (u && n === u[1] + 1) u[1] = n; else g.push([n, n]); });
    var p = [];
    g.forEach(function (x) { if (x[1] - x[0] > 1) p.push(x[0] + ' a ' + x[1]); else for (var i = x[0]; i <= x[1]; i++) p.push(i); });
    return (l.length > 1 ? 'Temporadas ' : 'Temporada ') + (p.length > 1 ? p.slice(0, -1).join(', ') + ' e ' + p[p.length - 1] : p[0]);
  }
  function ponto(l) { return l.filter(Boolean).map(function (x) { return esc(x); }).join(' \u2022 '); }

  /* ---------- servidor ---------- */
  function url(p, q) { return window.ApiClient.getUrl('Pobreflix/Pedidos' + (p ? '/' + p : ''), q); }
  function ler(p, q) { return window.ApiClient.getJSON(url(p, q)); }
  function mandar(tipo, p, dados) {
    return window.ApiClient.ajax(Object.assign({ type: tipo, url: url(p) }, dados ? { contentType: 'application/json', data: JSON.stringify(dados) } : {}));
  }
  function motivo(e, feito) {
    var s = e && e.status;
    console.warn('[pobreflix] pedidos', e);
    return s === 409 ? feito || 'Este pedido já foi respondido.' : s === 403 ? 'Você não pode fazer este pedido. Talvez tenha chegado ao limite.' : 'Não deu certo agora. Tente de novo daqui a pouco.';
  }
  function htmlErro() { return '<div class="pf-pd-vazio"><h2>Os pedidos estão fora do ar</h2>Tente de novo daqui a pouco.<br><button type="button" class="pf-pd-bt" data-a="denovo">Tentar de novo</button></div>'; }

  /* ---------- cartazes ---------- */
  function htmlEstado(e) {
    return e === 'tem' ? '<span class="pf-cz-st">Já temos</span>' : e === 'pedido' ? '<span class="pf-cz-st">Já pedido</span>' : '<span class="pf-cz-mais">' + P.ICO.mais + '</span>';
  }
  function htmlCartaz(t) {
    return '<button type="button" class="card pf-cz" data-tipo="' + t.Tipo + '" data-num="' + t.Id + '" data-item="' + (t.Item || '') + '" aria-label="' +
      esc(t.Nome + (t.Estado === 'tem' ? ', já temos' : t.Estado === 'pedido' ? ', já pedido' : '')) + '"><span class="pf-cz-im" data-pf-bg="' + esc(IMG + 'w342' + t.Poster) + '"></span><span class="pf-cz-e">' + htmlEstado(t.Estado) + '</span></button>';
  }
  function htmlFila(titulo, l) {
    return !l.length ? '' : '<div class="verticalSection emby-scroller-container"><h2 class="sectionTitle sectionTitle-cards padded-left">' + titulo + '</h2>' +
      '<div class="emby-scroller pf-rolar scrollX"><div class="itemsContainer scrollSlider">' + l.map(htmlCartaz).join('') + '</div></div></div>';
  }
  /* pediu ou desistiu: os cartazes na tela acompanham */
  function marcar(tipo, id, estado) {
    document.querySelectorAll('#pf-pedidos .pf-cz[data-tipo="' + tipo + '"][data-num="' + id + '"]').forEach(function (c) { c.querySelector('.pf-cz-e').innerHTML = htmlEstado(estado); });
  }

  /* ---------- lista de pedidos ---------- */
  var ESTADO = { espera: 'Aguardando aprovação', aprovado: 'Aprovado', recusado: 'Não aprovado' };
  function htmlStatus(p) {
    return p.Estado === 'chegou' ? '<span class="pf-pd-tag">Já chegou</span>' : '<span class="pf-pd-st' + (p.Estado === 'recusado' ? ' fraco' : '') + '">' + ESTADO[p.Estado] + '</span>';
  }
  /* de onde vem cada lista e o que dizer quando ela esta vazia */
  var LISTAS = {
    meus: ['Meus', 'Nenhum pedido por aqui', 'Peça um filme ou uma série e acompanhe por aqui.<br><a class="pf-pd-bt" href="#/search?pfped=explorar">Explorar títulos</a>'],
    aprovar: ['Esperando', 'Nenhum pedido esperando', 'Quando alguém pedir um título, ele aparece aqui.'],
    aprovados: ['Aprovados', 'Nenhum pedido aprovado', 'Os pedidos que você aprovar aparecem aqui.'],
    recusados: ['Recusados', 'Nenhum pedido recusado', 'Os pedidos que você recusar aparecem aqui.']
  };
  function htmlLinha(p, aba) {
    var resposta = aba === 'aprovar', st = aba === 'meus' || p.Estado === 'chegou' ? htmlStatus(p) : aba === 'aprovados' ? '<span class="pf-pd-st">Ainda não chegou</span>' : '';
    var im = p.Fundo ? IMG + 'w500' + p.Fundo : p.Poster ? IMG + 'w342' + p.Poster : '', fim;
    if (resposta) fim = p.Estado === 'chegou'
      ? '<span class="pf-pd-st">Já está no site</span><button type="button" class="pf-pd-bt" data-a="Atendido">Dar como atendido</button>'
      : '<button type="button" class="pf-pd-bt e" data-a="Recusar">Recusar</button><button type="button" class="pf-pd-bt" data-a="Aprovar">Aprovar</button>';
    else fim = st + (p.Estado === 'espera' ? '<button type="button" class="pf-pd-x" data-a="cancelar" title="Cancelar pedido" aria-label="Cancelar o pedido de ' + esc(p.Nome) + '">' + P.ICO_X + '</button>'
      : p.Estado === 'chegou' && p.Item ? '<button type="button" class="pf-pd-bt" data-a="assistir" aria-label="Assistir ' + esc(p.Nome) + '">' + P.ICO.play + '<span>Assistir</span></button>' : '') +
      (aba === 'meus' && p.Estado !== 'espera' ? '<button type="button" class="pf-pd-x" data-a="Esconder" title="Remover do histórico" aria-label="Remover do histórico: ' + esc(p.Nome) + '">' + P.ICO_X + '</button>' : '');
    return '<div class="pf-pd-l' + (resposta ? ' larga' : '') + '" data-numero="' + p.Numero + '"><button type="button" class="pf-pd-img" data-a="abrir" aria-label="' + esc(p.Nome) + '"' + (im ? ' data-pf-bg="' + esc(im) + '"' : '') + '></button>' +
      '<div class="pf-pd-tx"><h3>' + esc(p.Nome) + '</h3><p>' + ponto(p.Tipo === 'tv' ? ['Série', textoTemporadas(p.Temporadas)] : ['Filme', ano(p.Data)]) + '</p>' +
      '<p>Pedido ' + (p.Por ? 'por ' + esc(p.Por) + ', ' : '') + quando(p.Em) + '</p>' + (resposta || !st ? '' : '<div class="so-cel">' + st + '</div>') + '</div>' +
      '<div class="pf-pd-fim">' + fim + '</div></div>';
  }

  function assistir(p) {
    if (p.Tipo === 'tv') { P.abrirPainel(p.Item); return; }
    P.itensPorId([p.Item]).then(function (l) { if (l[0]) P.tocar(l[0]); else P.avisar('Não foi possível abrir. Tente de novo.'); });
  }

  function ligarLista(cx, pedidos, resposta, saiu) {
    cx.onclick = function (e) {
      var b = e.target.closest('[data-a]'), l = b && b.closest('.pf-pd-l'), p = l && pedidos[l.getAttribute('data-numero')], a = b && b.getAttribute('data-a');
      if (!p) return;
      if (a === 'abrir') { if (p.Item && p.Tipo === 'movie') P.abrirPainel(p.Item); else abrir(p.Tipo, p.Id); return; }
      if (a === 'assistir') { assistir(p); return; }
      /* recusar pede um segundo toque: a pessoa ve a resposta na hora */
      if (a === 'Recusar' && !b.pfCerto) {
        b.pfCerto = true; b.textContent = 'Recusar mesmo?';
        setTimeout(function () { if (b.isConnected && !b.disabled) { b.pfCerto = false; b.textContent = 'Recusar'; } }, 4000);
        return;
      }
      var bts = l.querySelectorAll('.pf-pd-fim button');
      bts.forEach(function (x) { x.disabled = true; });
      (a === 'cancelar' ? mandar('DELETE', p.Numero) : mandar('POST', p.Numero + '/' + a)).then(function () {
        l.remove(); saiu(p);
        if (resposta) { esperando = Math.max(0, esperando - 1); pintarAbas(); }
        if (a === 'cancelar') marcar(p.Tipo, p.Id, '');
        function redesenhar() { if (chave && chave.aba === 'meus') desenhar(chave); }
        if (a === 'Esconder') P.avisar('Removido do histórico', function () {
          mandar('DELETE', p.Numero + '/Esconder').then(redesenhar).catch(function (er) { P.avisar(motivo(er)); });
        });
        else P.avisar(a === 'cancelar' ? 'Pedido cancelado' : a === 'Aprovar' ? '"' + p.Nome + '" aprovado' : a === 'Recusar' ? '"' + p.Nome + '" recusado' : 'Pedido dado como atendido', a !== 'cancelar' ? null : function () {
          mandar('POST', '', { Tipo: p.Tipo, Id: p.Id, Temporadas: p.Temporadas }).then(redesenhar).catch(function (er) { P.avisar(motivo(er)); });
        });
        if (!cx.querySelector('.pf-pd-l') && el) desenhar(chave);
      }).catch(function (er) {
        P.avisar(er && er.status === 404 ? 'Este pedido não existe mais.' : motivo(er));
        if (er && (er.status === 409 || er.status === 404)) desenhar(chave); else bts.forEach(function (x) { x.disabled = false; });
      });
    };
  }

  async function listar(corpo, aba, vale) {
    var resposta = aba === 'aprovar', cx = document.createElement('div'), por = {}, vistos = 0;
    cx.className = 'pf-pd-lista';
    async function pagina() {
      var r = await ler(LISTAS[aba][0], { pular: vistos });
      if (!vale()) return;
      vistos += r.Pedidos.length;
      if (resposta) { esperando = r.Total; pintarAbas(); }
      var novos = r.Pedidos.filter(function (p) { return !por[p.Numero]; });
      novos.forEach(function (p) { por[p.Numero] = p; });
      cx.insertAdjacentHTML('beforeend', novos.map(function (p) { return htmlLinha(p, aba); }).join(''));
      P.imagens(cx);
      var m = corpo.querySelector('.pf-pd-mais'); if (m) m.remove();
      if (r.Pedidos.length && vistos < r.Total) porMais(corpo, pagina);
      return r.Total;
    }
    corpo.innerHTML = '<div class="pf-pd-carreg"></div><div class="pf-pd-carreg"></div><div class="pf-pd-carreg"></div>';
    var n = await pagina();
    if (!vale()) return;
    corpo.querySelectorAll('.pf-pd-carreg').forEach(function (x) { x.remove(); });
    if (!n) {
      corpo.innerHTML = '<div class="pf-pd-vazio"><h2>' + LISTAS[aba][1] + '</h2>' + LISTAS[aba][2] + '</div>';
      return;
    }
    corpo.prepend(cx);
    /* a lista do servidor encolheu: a proxima pagina comeca um antes */
    ligarLista(cx, por, resposta, function (p) { delete por[p.Numero]; vistos--; });
  }
  function porMais(corpo, fazer) {
    corpo.insertAdjacentHTML('beforeend', '<div class="pf-pd-mais"><button type="button" class="pf-pd-bt e">Mostrar mais</button></div>');
    var b = corpo.querySelector('.pf-pd-mais button');
    b.onclick = function () { b.disabled = true; fazer().catch(function (e) { b.disabled = false; P.avisar(motivo(e)); }); };
  }

  /* ---------- explorar e buscar ---------- */
  async function explorar(corpo, q, vale) {
    if (!q) {
      if (!corpo.querySelector('.pf-cz')) corpo.innerHTML = '<div class="pf-pd-carreg"></div><div class="pf-pd-carreg"></div>';
      var r = await ler('Inicio');
      if (!vale()) return;
      corpo.innerHTML = '<div class="homeSectionsContainer">' + htmlFila('Em alta', r.Filmes) + htmlFila('Séries em alta', r.Series) + htmlFila('Em breve nos cinemas', r.Breve) + '</div>';
      P.imagens(corpo); P.setas(corpo);
      return;
    }
    var n = 0, vistos = {};
    if (!corpo.querySelector('.pf-cz')) corpo.innerHTML = '<div class="pf-pd-carreg"></div><div class="pf-pd-carreg"></div>';
    async function pagina() {
      var r = await ler('Buscar', { q: q, pagina: n + 1 });
      if (!vale()) return;
      n++;
      var l = r.Titulos.filter(function (t) { var k = t.Tipo + t.Id; return vistos[k] ? false : (vistos[k] = true); });
      if (n === 1) corpo.innerHTML = '<div class="homeSectionsContainer"><div class="pf-cz-grade"></div></div>';
      var g = corpo.querySelector('.pf-cz-grade'), m = corpo.querySelector('.pf-pd-mais');
      if (m) m.remove();
      g.insertAdjacentHTML('beforeend', l.map(htmlCartaz).join(''));
      P.imagens(g);
      if (n < r.Paginas) { if (l.length < 6 && n < 4) return pagina(); porMais(corpo, pagina); }
      if (!g.children.length) corpo.innerHTML = '<div class="pf-pd-vazio"><h2>Nenhum resultado para \u201c' + esc(q) + '\u201d</h2>Confira se o nome está certo ou tente o título original.</div>';
    }
    await pagina();
  }

  /* ---------- pagina ---------- */
  function endereco(aba, q) { return '#/search?pfped=' + aba + (q ? '&pfpq=' + encodeURIComponent(q) : ''); }
  function pintarAbas() {
    if (!el) return;
    var abas = [['explorar', 'Explorar'], ['meus', 'Meus pedidos']].concat(admin ? [['aprovar', 'Para aprovar'], ['aprovados', 'Aprovados'], ['recusados', 'Recusados']] : []), nav = el.querySelector('.pf-pd-abas');
    nav.innerHTML = abas.map(function (a) {
      var on = chave && chave.aba === a[0];
      return '<a href="' + endereco(a[0]) + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + a[1] + (a[0] === 'aprovar' && esperando ? '<b>' + esperando + '</b>' : '') + '</a>';
    }).join('');
    /* no celular as abas rolam: a escolhida fica a vista */
    var on = nav.querySelector('.on');
    if (on) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
  }

  async function desenhar(r) {
    if (!el) return;
    var meu = el, n = ++seq, corpo = el.querySelector('.pf-pd-corpo'), vale = function () { return n === seq && meu === el && meu.isConnected; };
    chave = r;
    var inp = el.querySelector('input');
    if (document.activeElement !== inp && inp.value !== r.q) inp.value = r.q;
    el.querySelector('.pf-pd-campo button').hidden = !inp.value;
    pintarAbas();
    corpo.classList.add('indo');
    try {
      if (LISTAS[r.aba]) await listar(corpo, r.aba, vale);
      else await explorar(corpo, r.q, vale);
    } catch (e) {
      console.warn('[pobreflix] pedidos', e);
      if (vale()) { corpo.innerHTML = htmlErro(); corpo.querySelector('[data-a]').onclick = function () { desenhar(chave); }; }
    } finally {
      if (vale()) corpo.classList.remove('indo');
    }
  }

  function criar(page) {
    if (!document.getElementById('pf-ped-css')) {
      var st = document.createElement('style'); st.id = 'pf-ped-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    var d = document.createElement('div');
    d.id = 'pf-pedidos';
    d.innerHTML = '<div class="pf-pd-topo"><div><h1>Pedidos</h1><p>Não achou no ' + esc(NOME) + '? Peça aqui.</p></div>' +
      '<form class="pf-pd-campo" role="search">' + LUPA + '<input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="100" placeholder="Buscar filme ou série" aria-label="Buscar filme ou série para pedir">' +
      '<button type="button" aria-label="Limpar" hidden>' + P.ICO_X + '</button></form></div><nav class="pf-pd-abas" aria-label="Pedidos"></nav><div class="pf-pd-corpo"></div>';
    var inp = d.querySelector('input'), x = d.querySelector('.pf-pd-campo button');
    function buscar() {
      clearTimeout(espera);
      if (!el) return;
      var q = inp.value.trim(), igual = chave && chave.aba === 'explorar';
      x.hidden = !inp.value;
      if (igual && chave.q === q) return;
      if (!igual) { if (q) location.hash = endereco('explorar', q); return; }
      try { history.replaceState(history.state, '', endereco('explorar', q)); } catch (e) { /* segue sem guardar */ }
      desenhar({ aba: 'explorar', q: q });
    }
    inp.addEventListener('input', function () { x.hidden = !inp.value; clearTimeout(espera); espera = setTimeout(buscar, 350); });
    inp.addEventListener('keydown', function (e) { if (e.key !== 'Tab' && e.key !== 'Escape') e.stopPropagation(); });
    d.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); buscar(); if (window.innerWidth < 900) inp.blur(); });
    x.onclick = function () { inp.value = ''; buscar(); inp.focus(); };
    d.querySelector('.pf-pd-corpo').addEventListener('click', function (e) {
      var c = e.target.closest('.pf-cz');
      if (!c) return;
      if (c.getAttribute('data-item') && c.getAttribute('data-tipo') === 'movie') P.abrirPainel(c.getAttribute('data-item'));
      else abrir(c.getAttribute('data-tipo'), +c.getAttribute('data-num'));
    });
    page.classList.add('pf-ped-pg');
    page.prepend(d);
    return d;
  }

  P.mostrar = function (page, r) {
    if (el && el.parentElement === page) {
      if (chave.aba !== r.aba || chave.q !== r.q) { if (chave.aba !== r.aba) window.scrollTo(0, 0); desenhar(r); }
      return;
    }
    if (el) el.remove();
    el = criar(page);
    window.scrollTo(0, 0);
    desenhar(r);
    var uid = window.ApiClient.getCurrentUserId();
    if (admin && admin !== uid) admin = null;
    window.ApiClient.getCurrentUser().then(function (u) {
      if (!u.Policy || !u.Policy.IsAdministrator) return;
      admin = uid; pintarAbas();
      return ler('Esperando').then(function (x) { esperando = x.Total; pintarAbas(); });
    }).catch(function (e) { console.warn('[pobreflix] pedidos', e); });
  };
  /* a TV usa as mesmas regras e textos, com telas proprias (pobreflix-tv.js) */
  P.util = { ler: ler, mandar: mandar, motivo: motivo, quando: quando, dia: dia, porExtenso: porExtenso, ano: ano, plural: plural, textoTemporadas: textoTemporadas, estado: ESTADO, img: IMG };
  /* o campo da barra do topo (PC) escreve no da pagina, que continua mandando na busca */
  P.procurar = function (q, ja) {
    var i = el && el.querySelector('.pf-pd-campo input');
    if (!i || i.value === q && !ja) return;
    i.value = q;
    if (ja) i.form.requestSubmit(); else i.dispatchEvent(new Event('input'));
  };
  P.esconder = function () { if (!el) return; clearTimeout(espera); el.remove(); el = null; chave = null; seq++; };

  /* ---------- painel do titulo ---------- */
  var pnl = null, pseq = 0, passo = false, aoVoltar = null, foco = null, rolagem = null;

  function fechar(modo) {
    var p = pnl, fim = Promise.resolve();
    pseq++;
    if (passo) {
      passo = false;
      if (!modo) fim = new Promise(function (ok) {
        aoVoltar = ok; history.back();
        setTimeout(function () { if (aoVoltar === ok) { aoVoltar = null; ok(); } }, 800);
      });
    }
    if (!p) return fim;
    pnl = null; p.id = ''; p.classList.remove('on');
    setTimeout(function () { p.remove(); }, 220);
    if (rolagem) { document.documentElement.style.overflow = rolagem[0]; document.body.style.overflow = rolagem[1]; rolagem = null; }
    if (modo !== 'navegou' && foco && foco.isConnected) foco.focus({ preventScroll: true });
    return fim;
  }
  window.addEventListener('popstate', function (e) {
    if (aoVoltar) { var r = aoVoltar; aoVoltar = null; e.stopImmediatePropagation(); r(); return; }
    if (passo && pnl) { e.stopImmediatePropagation(); fechar('voltou'); }
  }, true);
  window.addEventListener('hashchange', function () { if (pnl) fechar('navegou'); });
  document.addEventListener('keydown', function (e) {
    if (!pnl) return;
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); return; }
    if (e.key !== 'Tab') return;
    var b = [].filter.call(pnl.querySelectorAll('button,a[href]'), function (x) { return x.offsetWidth && !x.disabled; }), i = b.indexOf(document.activeElement);
    if (b.length && (i < 0 || (e.shiftKey ? i === 0 : i === b.length - 1))) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); }
  }, true);

  async function abrir(tipo, id) {
    var n = ++pseq;
    if (!pnl) foco = document.activeElement;
    try {
      var f = await ler('Titulo/' + tipo + '/' + id);
      if (n === pseq) montar(f);
    } catch (e) { if (n === pseq) P.avisar(motivo(e)); }
  }

  function montar(f) {
    var serie = f.Tipo === 'tv', novo = !pnl, topo = pnl ? pnl.scrollTop : 0;
    var livres = f.Temporadas.filter(function (t) { return t.Estado === '' || t.Estado === 'parte'; }), escolhidas = {};
    var d = dia(f.Data), futuro = d && d > new Date();
    var meta = [futuro ? 'Estreia em ' + porExtenso(d) : ano(f.Data), serie ? plural(f.Temporadas.length, 'temporada', 'temporadas') : f.Minutos ? P.duracao(f.Minutos * 6e8) : '']
      .filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + (f.Nota ? '<span class="pf-pn-nota">\u2605 ' + f.Nota.toFixed(1).replace('.', ',') + '</span>' : '');
    var pode = serie ? livres.length > 0 : f.Estado === '';
    var bts = '';
    if (f.Item) bts += '<button type="button" class="pf-pd-bt" data-a="assistir">' + P.ICO.play + 'Assistir</button>';
    if (!serie && pode) bts += '<button type="button" class="pf-pd-bt" data-a="pedir">' + P.ICO.mais + 'Pedir filme</button>';
    if (f.Meu) bts += '<span class="pf-pd-bt dito">Aguardando aprovação</span><button type="button" class="pf-pd-bt e" data-a="desistir">Cancelar pedido</button>';
    else if (f.Estado === 'pedido' && !pode) bts += '<span class="pf-pd-bt dito">Já pedido</span>';
    if (f.Trailer) bts += '<a class="pf-pd-bt e" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/watch?v=' + encodeURIComponent(f.Trailer) + '">Trailer</a>';
    var nota = f.Meu ? 'Você acompanha a resposta em Meus pedidos.' : pode ? 'O pedido passa por aprovação. Você acompanha a resposta em Meus pedidos.'
      : f.Estado === 'tem' && !f.Item ? 'Este título já está no ' + NOME + ', mas não aparece na sua conta.' : f.Estado === 'pedido' ? 'Alguém já pediu este título. Quando chegar, ele aparece no ' + NOME + '.' : '';
    var ov = pnl || document.createElement('div');
    ov.id = 'pf-ped-painel'; ov.className = 'pf-painel pf-pdp' + (novo ? '' : ' on');
    ov.innerHTML = '<div class="pf-pn" role="dialog" aria-modal="true" aria-label="' + esc(f.Nome) + '">' +
      '<div class="pf-pn-topo"' + (f.Fundo || f.Poster ? ' style="background-image:url(&quot;' + esc(IMG + (f.Fundo ? 'w1280' + f.Fundo : 'w780' + f.Poster)) + '&quot;)"' : '') + '>' +
      '<button type="button" class="pf-pn-x" data-a="fechar" aria-label="Fechar">' + P.ICO_X + '</button>' +
      '<div class="pf-pn-capa"><h2 class="pf-pn-tit">' + esc(f.Nome) + '</h2><div class="pf-pn-bts">' + bts + '</div></div></div>' +
      '<div class="pf-pn-corpo"><div class="pf-pn-det"><div><div class="pf-pn-meta">' + meta + '</div>' + (f.Sinopse ? '<p class="pf-pn-sin">' + esc(f.Sinopse) + '</p>' : '') + '</div>' +
      '<div class="pf-pn-dir">' + (f.Elenco.length ? '<p><span class="pf-pn-rot">Elenco:</span> ' + esc(f.Elenco.join(', ')) + '</p>' : '') + (f.Generos.length ? '<p><span class="pf-pn-rot">Gêneros:</span> ' + esc(f.Generos.map(P.nomeGen).join(', ')) + '</p>' : '') + '</div></div>' +
      (serie && f.Temporadas.length ? '<section><h3>' + (pode ? 'Quais temporadas você quer?' : 'Temporadas') + '</h3><div class="pf-pd-tps">' +
        (livres.length > 1 ? '<button type="button" class="pf-pd-tp" role="checkbox" aria-checked="false" data-t="0"><i>' + P.ICO.ok + '</i><b>' + (livres.length === f.Temporadas.length ? 'Todas as temporadas' : 'Todas as que faltam') + '</b></button>' : '') +
        f.Temporadas.map(function (t) {
          var ft = dia(t.Data), livre = t.Estado === '' || t.Estado === 'parte';
          return '<button type="button" class="pf-pd-tp" role="checkbox" aria-checked="false" data-t="' + t.Numero + '"' + (livre ? '' : ' disabled') + '><i>' + P.ICO.ok + '</i><b>Temporada ' + t.Numero + '</b><span>' +
            plural(t.Episodios, 'episódio', 'episódios') + (!ft ? '' : ft > new Date() ? ' \u2022 estreia em ' + porExtenso(ft) : '<s> \u2022 ' + ft.getFullYear() + '</s>') + '</span><em>' + (t.Estado === 'tem' ? 'Já temos' : t.Estado === 'pedido' ? 'Já pedida' : t.Estado === 'parte' ? 'Temos ' + t.Tem : '') + '</em></button>';
        }).join('') + '</div></section>' : '') + (nota ? '<p class="pf-pd-nota">' + esc(nota) + '</p>' : '') + '</div>' +
      (serie && pode ? '<div class="pf-pd-barra"><span></span><button type="button" class="pf-pd-bt" data-a="pedir">Pedir</button></div>' : '') + '</div>';

    function contar() {
      if (!serie || !pode) return;
      var k = livres.filter(function (t) { return escolhidas[t.Numero]; }).length;
      ov.querySelectorAll('.pf-pd-tp').forEach(function (b) { var t = +b.getAttribute('data-t'); b.setAttribute('aria-checked', t ? !!escolhidas[t] : k === livres.length); });
      ov.querySelector('.pf-pd-barra span').textContent = k ? plural(k, 'temporada escolhida', 'temporadas escolhidas') : 'Escolha as temporadas';
      ov.querySelector('.pf-pd-barra button').disabled = !k;
    }
    if (livres.length === 1) escolhidas[livres[0].Numero] = true;
    contar();

    ov.onclick = function (e) {
      if (e.target === ov) { fechar(); return; }
      var t = e.target.closest('.pf-pd-tp');
      if (t) {
        var n = +t.getAttribute('data-t'), on = t.getAttribute('aria-checked') !== 'true';
        if (n) escolhidas[n] = on; else livres.forEach(function (x) { escolhidas[x.Numero] = on; });
        contar(); return;
      }
      var b = e.target.closest('button[data-a]'), a = b && b.getAttribute('data-a');
      if (a === 'fechar') fechar();
      else if (a === 'assistir') fechar().then(function () { assistir(f); });
      else if (a === 'pedir') {
        b.disabled = true;
        mandar('POST', '', { Tipo: f.Tipo, Id: f.Id, Temporadas: serie ? livres.filter(function (x) { return escolhidas[x.Numero]; }).map(function (x) { return x.Numero; }) : null }).then(function () {
          P.avisar('Pedido enviado!'); if (f.Estado !== 'tem') marcar(f.Tipo, f.Id, 'pedido');
          if (pnl === ov) abrir(f.Tipo, f.Id);
        }).catch(function (er) { b.disabled = false; P.avisar(motivo(er, 'Este título já foi pedido.')); if (er && er.status === 409 && pnl === ov) abrir(f.Tipo, f.Id); });
      } else if (a === 'desistir') {
        b.disabled = true;
        mandar('DELETE', f.Meu).then(function () {
          P.avisar('Pedido cancelado'); if (f.Estado !== 'tem') marcar(f.Tipo, f.Id, '');
          if (pnl === ov) abrir(f.Tipo, f.Id);
          if (chave && chave.aba === 'meus') desenhar(chave);
        }).catch(function (er) { b.disabled = false; P.avisar(motivo(er)); });
      }
    };
    if (!novo) { ov.scrollTop = topo; return; }
    pnl = ov;
    document.body.appendChild(ov);
    rolagem = [document.documentElement.style.overflow, document.body.style.overflow];
    document.documentElement.style.overflow = document.body.style.overflow = 'hidden';
    ov.getBoundingClientRect(); ov.classList.add('on');
    try { history.pushState(history.state, '', location.href); passo = true; } catch (e) { /* sem passo no historico */ }
    ov.querySelector('.pf-pn-x').focus({ preventScroll: true });
  }
})();
