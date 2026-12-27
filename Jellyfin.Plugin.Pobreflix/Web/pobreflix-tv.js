/* Pobreflix na TV: tela feita para o controle remoto (Samsung, LG e outras que abrem o site no modo TV).
   Desenhada em 1920x1080 e escalada para a tela. O foco fica parado e as fileiras correm por baixo dele.
   Precisa rodar em navegador antigo de TV: sem :is, :has, inset, aspect-ratio nem ?. */
(function () {
  'use strict';
  var X = window.PFTV;
  if (!X || X.ligada) return;
  X.ligada = true;
  var A = window.ApiClient, esc = X.esc, CFG = X.cfg;
  function uid() { return A.getCurrentUserId(); }

  /* ---------- medidas ---------- */
  var ESQ = 68, FW = 902, FH = 507, PW = 312, VAO = 20, PASSO = 815, TOPO = 196, NW = 300;
  /* movimento medido quadro a quadro na animacao oficial da Netflix: 700 ms de lado, 850 ms de uma fileira a outra */
  var LADO = '.7s cubic-bezier(.2,.35,.25,.9)', DESCE = '.85s cubic-bezier(.1,.65,.5,1)';
  var IMG = { EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1, EnableTotalRecordCount: false,
    Fields: 'PrimaryImageAspectRatio,DateCreated,DateLastMediaAdded,Genres,OfficialRating,Overview,ChildCount' };

  function ico(d, cheio) { return '<svg viewBox="0 0 24 24" fill="' + (cheio ? 'currentColor' : 'none') + '"' + (cheio ? '' : ' stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') + '>' + d + '</svg>'; }
  var I = {
    busca: ico('<circle cx="10.500" cy="10.500" r="7"/><path d="M16 16l5.500 5.500"/>'),
    play: ico('<path d="M5 2.700a1 1 0 0 1 1.500-.900l16 9.300a1 1 0 0 1 0 1.800l-16 9.300A1 1 0 0 1 5 21.300z"/>', true),
    inicio: ico('<path d="M3 12a9 9 0 1 0 3-6.700L3 8"/><path d="M3 3v5h5"/>'),
    info: ico('<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7v.100"/>'),
    mais: ico('<path d="M12 4v16M4 12h16"/>'), ok: ico('<path d="M4 12.500l5.500 5.500L20 6.500"/>'),
    eps: ico('<rect x="2" y="9" width="15" height="11" rx="1.500"/><path d="M6 5.500h14.500a1 1 0 0 1 1 1V16"/>'),
    gostei: ico('<path d="M7 11v10H3V11zM7 11l4-8c1.700 0 3 1.300 3 3v4h5.500a2 2 0 0 1 2 2.300l-1.200 7A2 2 0 0 1 18.300 21H7"/>'),
    nao: ico('<path d="M17 13V3h4v10zM17 13l-4 8c-1.700 0-3-1.300-3-3v-4H4.500a2 2 0 0 1-2-2.300l1.200-7A2 2 0 0 1 5.700 3H17"/>'),
    tirar: ico('<path d="M5 5l14 14M19 5L5 19"/>'), ajuste: ico('<circle cx="12" cy="12" r="3.200"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
    sair: ico('<path d="M10 3H4v18h6M9 12h12M17 8l4 4-4 4"/>'), apaga: ico('<path d="M8 5h13v14H8l-6-7z"/><path d="M12 9.500l5 5M17 9.500l-5 5"/>'), espaco: ico('<path d="M3 10v5h18v-5"/>')
  };

  var CSS = [
    'html.pf-tv-on,html.pf-tv-on body{overflow:hidden!important;background:#000!important}',
    'html.pf-tv-on .mainAnimatedPages,html.pf-tv-on header.MuiAppBar-root,html.pf-tv-on .skinHeader{visibility:hidden!important}',
    '#tv{position:fixed;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;z-index:1200;overflow:hidden;background:#000;color:#fff;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-size:28px;line-height:40px;display:none;user-select:none;-webkit-user-select:none}',
    'html.pf-tv-on #tv{display:block}',
    '#tv *{box-sizing:border-box;font-family:inherit}#tv svg{display:block}',
    /* topo */
    '#tv .menu{position:absolute;left:0;top:0;width:1920px;height:132px;z-index:5;transition:transform .3s,opacity .3s}',
    '#tv.sem-menu .menu{transform:translateY(-140px);opacity:0}',
    '#tv .menu .ops{position:absolute;left:0;right:0;top:36px;display:flex;justify-content:center}',
    '#tv .menu .op{height:64px;line-height:64px;padding:0 26px;margin:0 3px;border-radius:32px;font-size:27px;font-weight:600;color:#e5e5e5;white-space:nowrap}',
    '#tv .menu .op svg{width:34px;height:34px;margin:15px -4px}',
    '#tv .menu .op.sel{background:#3a3a3a;color:#fff}',
    '#tv .menu .op.foco{background:#fff;color:#000}',
    '#tv .menu .eu{position:absolute;left:68px;top:42px;width:52px;height:52px;border-radius:6px;background:#333 center/cover;text-align:center;line-height:52px;font-weight:700}',
    '#tv .menu .eu.foco{box-shadow:0 0 0 4px #000,0 0 0 8px #fff}',
    '#tv .menu .marca{position:absolute;right:68px;top:46px;width:212px;height:44px;background:right center/contain no-repeat;color:#e50914;font-weight:800;font-size:34px;line-height:44px;text-align:right}',
    /* fileiras */
    '#tv .pag{position:absolute;left:0;top:0;width:1920px;height:1080px;transition:opacity .25s}',
    '#tv .mundo{position:absolute;left:0;top:0;width:1920px;transition:transform ' + DESCE + ';will-change:transform}',
    '#tv .lin{position:absolute;left:0;top:0;width:1920px;height:' + PASSO + 'px}',
    /* a fileira de baixo acende enquanto sobe; a que sai apaga primeiro no cartao, depois nos posteres */
    '#tv .fx,#tv .fc,#tv .lin h2,#tv .hero,#tv .fundo,#tv .tit{transition:opacity .28s linear}#tv .lin.longe .fx,#tv .lin.longe .fc,#tv .lin.longe h2,#tv .lin.longe .hero{opacity:.5}',
    '#tv .lin.passou .fx{opacity:0;transition-duration:.45s}#tv .lin.passou .fc,#tv .lin.passou h2,#tv .lin.passou .hero,#tv .lin.passou .fundo,#tv .lin.passou .tit{opacity:0;transition-duration:.3s}',
    '#tv .lin h2{position:absolute;left:68px;top:130px;margin:0;font-size:31px;line-height:44px;font-weight:700;color:#fff;white-space:nowrap}',
    '#tv .ct{position:absolute;left:0;top:' + TOPO + 'px;width:' + PW + 'px;height:' + FH + 'px;transition:transform ' + LADO + ',opacity .35s linear;will-change:transform}',
    '#tv .ct.ja,#tv .cam.ja,#tv .tx.ja,#tv .ds.ja{transition:none!important}#tv .ct.atras{opacity:.5}#tv .ct.sob{opacity:0;transition-duration:.7s,.5s}',
    '#tv .ct .po{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:12px;overflow:hidden;background:#222 center/cover no-repeat}',
    '#tv.rapido .ct,#tv.rapido .mundo,#tv.rapido .cam{transition-duration:.16s;transition-timing-function:linear}',
    '#tv .ct b{position:absolute;left:18px;right:18px;top:50%;transform:translateY(-50%);text-align:center;font-size:30px;line-height:38px}',
    /* Top 10 como na Netflix: numero da altura do poster, so o contorno, ao lado e por tras dele */
    '#tv .ct .num{position:absolute;left:-' + NW + 'px;top:0;width:' + NW + 'px;height:' + FH + 'px;overflow:hidden}#tv .ct.atras .num,#tv .ct.semn .num{visibility:hidden}',
    '#tv .ct .num path{fill:none;stroke-width:5px;stroke-linejoin:round;vector-effect:non-scaling-stroke}',
    '#tv .ct.fora .po{filter:grayscale(1) brightness(.5)}',
    '#tv .pg{position:absolute;left:20px;right:20px;bottom:16px;height:6px;background:rgba(255,255,255,.35);border-radius:3px;overflow:hidden}',
    '#tv .pg i{display:block;height:100%;background:#e50914}',
    /* o foco: parado na tela */
    '#tv .fc{position:absolute;left:' + ESQ + 'px;top:' + TOPO + 'px;width:' + FW + 'px;z-index:3}',
    '#tv .foco-im{position:relative;height:' + FH + 'px;border-radius:12px;overflow:hidden;background:#1b1b1b}',
    '#tv .foco-im .cam{position:absolute;left:-36px;top:0;width:' + (FW + 72) + 'px;height:100%;background:center/cover no-repeat;visibility:hidden;transition:transform ' + LADO + '}#tv .foco-im .cam.on{visibility:visible}',
    '#tv .foco-im .tx{position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;transition:opacity .16s linear}#tv .foco-im .tx.on{opacity:1;transition:opacity .18s linear .18s}',
    '#tv .dss{position:relative}#tv .ds{position:absolute;left:0;top:0;width:100%;opacity:0;transition:opacity .2s linear}#tv .ds.on{opacity:1;transition:opacity .28s linear .26s,transform .5s cubic-bezier(.2,.6,.3,1) .22s}',
    '#tv .foco-im .deg{position:absolute;left:0;right:0;bottom:0;height:60%;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.72))}',
    '#tv .foco-im .brd{position:absolute;left:0;top:0;right:0;bottom:0;border:4px solid #fff;border-radius:12px}#tv .fc.solta .brd{border-color:transparent}',
    '#tv .foco-im .lg{position:absolute;left:26px;bottom:30px;max-width:330px;max-height:150px}',
    '#tv .foco-im .nm{position:absolute;left:26px;bottom:30px;width:520px;font-size:44px;line-height:50px;font-weight:800;text-shadow:0 2px 10px #000}',
    '#tv .foco-im .pgs .lg,#tv .foco-im .pgs .nm{bottom:46px}',
    '#tv .selos{position:absolute;right:22px;bottom:26px;display:flex}',
    '#tv .selos span{background:rgba(20,20,20,.86);border-radius:10px;height:52px;line-height:52px;padding:0 18px;margin-left:12px;font-size:24px;font-weight:600}',
    '#tv .selos span i{display:inline-block;width:10px;height:22px;background:#e50914;border-radius:3px;margin-right:12px;vertical-align:-3px}',
    '#tv .mt{margin-top:24px;height:34px;line-height:34px;font-size:25px;font-weight:600;white-space:nowrap;overflow:hidden}',
    '#tv .mt em{font-style:normal;color:#8c8c8c;margin:0 12px}',
    '#tv .pf-idade{display:inline-block;min-width:34px;height:34px;line-height:34px;border-radius:5px;text-align:center;font-size:21px;font-weight:800;padding:0 4px;vertical-align:top}',
    '#tv .sn{margin-top:10px;color:#b8b8b8;font-size:28px;line-height:39px;max-height:117px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}',
    /* destaque */
    '#tv .hero{position:absolute;left:68px;top:140px;width:1784px;height:780px;border-radius:18px;overflow:hidden;background:#1b1b1b center 20%/cover no-repeat}',
    '#tv .hero::before{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(0,0,0,.8),rgba(0,0,0,.35) 45%,rgba(0,0,0,0) 70%),linear-gradient(0deg,rgba(0,0,0,.7),rgba(0,0,0,0) 50%)}',
    '#tv .hero::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;border:4px solid transparent;border-radius:18px}',
    '#tv .hero.foco::after{border-color:rgba(255,255,255,.9)}',
    '#tv .hero .in{position:absolute;left:60px;bottom:52px;width:860px}',
    '#tv .hero .lg{display:block;max-width:600px;max-height:240px;margin-bottom:26px}',
    '#tv .hero .nm,#tv .tit .nm{font-size:72px;line-height:80px;font-weight:800;margin-bottom:22px}',
    '#tv .hero .sn{color:#e5e5e5}',
    '#tv .bts{display:flex;margin-top:30px}',
    '#tv .bt{display:flex;align-items:center;height:72px;padding:0 34px 0 28px;margin-right:18px;border-radius:10px;background:rgba(110,110,110,.55);font-size:29px;font-weight:700;white-space:nowrap}',
    '#tv .bt svg{width:34px;height:34px;margin-right:16px;flex:none}',
    '#tv .bt.foco{background:#fff;color:#000}',
    /* pagina do titulo */
    '#tv .fundo{position:absolute;left:480px;top:0;width:1440px;height:810px;background:center top/cover no-repeat;transition:opacity .3s}',
    '#tv .fundo::after{content:"";position:absolute;left:-2px;top:0;right:0;bottom:-3px;background:linear-gradient(90deg,#000,rgba(0,0,0,.5) 28%,rgba(0,0,0,0) 60%),linear-gradient(0deg,#000,rgba(0,0,0,0) 45%)}',
    '#tv .tit{position:absolute;left:68px;top:84px;width:900px}',
    '#tv .tit .cab{height:210px;display:flex;align-items:flex-end;margin-bottom:22px}#tv .tit .cab .nm{margin:0}',
    '#tv .tit .lg{max-width:600px;max-height:210px}',
    '#tv .tit .mt{margin-top:0}#tv .tit .sn{color:#ddd}#tv .tit .pes{margin-top:8px;color:#8c8c8c;font-size:23px;line-height:32px;height:32px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '#tv .tit .bts{flex-direction:column;margin-top:20px;width:560px}',
    '#tv .tit .bt{height:64px;margin:0 0 6px;background:transparent;color:#d0d0d0;font-size:28px;position:relative}',
    '#tv .tit .bt.pri{background:rgba(110,110,110,.45);color:#fff}',
    '#tv .tit .bt.foco{background:#fff;color:#000}',
    '#tv .tit .bt .pg{left:auto;right:26px;bottom:29px;width:130px;background:rgba(128,128,128,.6)}',
    /* episodios */
    '#tv .eps h1{position:absolute;left:68px;top:56px;margin:0;font-size:44px;line-height:56px;font-weight:800}',
    '#tv .tmp{position:absolute;left:68px;top:150px;width:380px;height:900px;overflow:hidden}',
    '#tv .tmp div div{height:66px;line-height:66px;padding:0 26px;border-radius:10px;font-size:28px;font-weight:600;color:#a8a8a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#tv .tmp .sel{color:#fff;background:#2b2b2b}#tv .tmp .foco{background:#fff!important;color:#000!important}',
    '#tv .lst{position:absolute;left:500px;top:150px;width:1420px;height:930px;overflow:hidden}',
    '#tv .lst>div,#tv .tmp>div,#tv .gr>div{transition:transform .28s cubic-bezier(.3,.1,.2,1);will-change:transform}',
    '#tv .ep{position:relative;height:236px;width:1352px;padding:14px;border-radius:14px;border:4px solid transparent}',
    '#tv .ep.foco{border-color:#fff;background:#1f1f1f}',
    '#tv .ep .th{position:absolute;left:14px;top:14px;width:356px;height:200px;border-radius:10px;background:#222 center/cover no-repeat;overflow:hidden}',
    '#tv .ep .tx{margin-left:392px}',
    '#tv .ep h3{margin:4px 0 0;font-size:29px;line-height:40px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:140px}',
    '#tv .ep .du{position:absolute;right:24px;top:18px;color:#a8a8a8;font-size:24px}',
    '#tv .ep .sn{font-size:25px;line-height:35px;max-height:105px}',
    /* busca */
    '#tv .cpo{position:absolute;left:68px;top:150px;width:500px;height:70px;border-bottom:3px solid #666;font-size:36px;line-height:66px;white-space:nowrap;overflow:hidden;color:#fff}#tv .cpo.vz{color:#8c8c8c}',
    '#tv .tec{position:absolute;left:62px;top:244px;width:516px;display:flex;flex-wrap:wrap}',
    '#tv .tec div{width:74px;height:66px;line-height:66px;margin:5px 6px;border-radius:8px;text-align:center;font-size:30px;background:#262626;color:#ddd}',
    '#tv .tec .lg2{width:246px}#tv .tec svg{width:38px;height:38px;margin:14px auto}#tv .tec .foco{background:#fff;color:#000}',
    '#tv .sug{position:absolute;left:68px;top:806px;width:500px}#tv .sug div{height:52px;line-height:52px;padding:0 16px;border-radius:8px;font-size:26px;color:#a8a8a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tv .sug .foco{background:#fff;color:#000}',
    '#tv .gr{position:absolute;left:640px;top:132px;width:1280px;height:948px;overflow:hidden}#tv .gr h2{margin:12px 0 18px 8px;font-size:31px;line-height:44px}',
    '#tv .gr .cx{display:flex;flex-wrap:wrap}',
    '#tv .gr .cz{position:relative;width:226px;height:339px;margin:8px;border-radius:10px;background:#222 center/cover no-repeat;overflow:hidden}#tv .gr .cz b{position:absolute;left:12px;right:12px;top:110px;text-align:center;font-size:26px;line-height:34px}',
    '#tv .gr .cz.foco::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;border:5px solid #fff;border-radius:10px}',
    /* caixas */
    '#tv .veu{position:absolute;left:0;top:0;width:1920px;height:1080px;background:rgba(0,0,0,.78);z-index:8;display:flex;align-items:center;justify-content:center}',
    '#tv .cxa{width:720px;padding:52px 56px 46px;border-radius:18px;background:#1f1f1f;text-align:center}#tv .cxa h1{margin:0 0 32px;font-size:40px;line-height:50px;font-weight:700}',
    '#tv .cxa .bt{justify-content:center;margin:0 0 14px;padding:0 28px}',
    '#tv .avs{position:absolute;left:50%;bottom:70px;transform:translateX(-50%);z-index:9;background:#fff;color:#000;border-radius:10px;padding:18px 34px;font-size:27px;font-weight:600;white-space:nowrap}',
    '#tv .roda{position:absolute;left:910px;top:490px;width:100px;height:100px;border-radius:50%;border:8px solid rgba(255,255,255,.18);border-top-color:#e50914;animation:tvroda .9s linear infinite;z-index:7}',
    '@keyframes tvroda{to{transform:rotate(360deg)}}'
  ].join('');

  /* ---------- pecas ---------- */
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function url(id, tipo, tag, q) { return A.getUrl('Items/' + id + '/Images/' + tipo, Object.assign({ tag: tag, quality: 85 }, q)); }
  function fundo(u) { return u ? 'url("' + u + '")' : 'none'; }
  function cartaz(it) {
    var t = it.ImageTags || {}, q = { maxWidth: 330 };
    if (it.Type === 'Episode' && it.SeriesPrimaryImageTag) return url(it.SeriesId, 'Primary', it.SeriesPrimaryImageTag, q);
    return t.Primary && it.Type !== 'Episode' ? url(it.Id, 'Primary', t.Primary, q) : '';
  }
  function cena(it, larg) {
    var t = it.ImageTags || {}, q = { maxWidth: larg || 960 };
    if (it.BackdropImageTags && it.BackdropImageTags.length) return url(it.Id, 'Backdrop/0', it.BackdropImageTags[0], q);
    if (it.ParentBackdropImageTags && it.ParentBackdropImageTags.length) return url(it.ParentBackdropItemId, 'Backdrop/0', it.ParentBackdropImageTags[0], q);
    if (it.pfSaga && it.pfSaga.filmes[0]) return url(it.pfSaga.filmes[0][0], 'Backdrop/0', undefined, q);
    if (t.Thumb) return url(it.Id, 'Thumb', t.Thumb, q);
    return t.Primary ? url(it.Id, 'Primary', t.Primary, q) : '';
  }
  function logo(it) {
    var t = it.ImageTags || {};
    return t.Logo ? url(it.Id, 'Logo', t.Logo, { maxWidth: 600 }) : it.ParentLogoImageTag ? url(it.ParentLogoItemId, 'Logo', it.ParentLogoImageTag, { maxWidth: 600 }) : '';
  }
  function nome(it) { return it.SeriesName || (it.Type === 'BoxSet' ? X.nomeSaga(it.Name) : it.Name) || ''; }
  function pct(it) { var u = it.UserData || {}; return u.PlayedPercentage > 1 && u.PlaybackPositionTicks ? Math.min(98, u.PlayedPercentage) : 0; }
  function barra(p) { return p ? '<span class="pg"><i style="width:' + p.toFixed(1) + '%"></i></span>' : ''; }
  function linhaInfo(d, it) {
    var s = d.serie || d.it, p = [];
    if (it.Type === 'Episode') p.push('T' + (it.ParentIndexNumber || 1) + ' E' + (it.IndexNumber || 1) + (it.Name ? ': ' + esc(it.Name) : ''));
    else if (s.Genres && s.Genres[0]) p.push(esc(X.nomeGen(s.Genres[0])));
    if (s.ProductionYear && it.Type !== 'Episode') p.push(s.ProductionYear);
    if (it.Type === 'BoxSet') p.push((it.pfSaga ? it.pfSaga.filmes.length : s.ChildCount || 0) + ' filmes');
    else if (it.Type === 'Series') { if (s.ChildCount) p.push(s.ChildCount + (s.ChildCount > 1 ? ' temporadas' : ' temporada')); }
    else if (d.it.RunTimeTicks) p.push(X.duracao(d.it.RunTimeTicks));
    if (s.OfficialRating) p.push(X.seloIdade(s.OfficialRating));
    return p.join('<em>•</em>');
  }
  function lista(rota, q) { return A.getJSON(A.getUrl(rota, Object.assign({ userId: uid() }, IMG, q))).then(function (r) { return r.Items || []; }); }

  /* ---------- tela ---------- */
  var raiz, menuEl, pagEl, st;
  var menu = [], mSel = 0, mFoco = -1;     /* mFoco: -1 = foco fora do menu */
  var pilha = [], caixa = null, usuarioDe = null, eu = null, ocupado = false, guardadas = {};
  function P() { return pilha[pilha.length - 1]; }

  function montar() {
    st = document.createElement('style'); st.id = 'pf-tv-css'; st.textContent = CSS; document.head.appendChild(st);
    raiz = el('<div id="tv"><div class="corpo"></div><div class="menu"><div class="eu"></div><div class="ops"></div><div class="marca"></div></div></div>');
    document.body.appendChild(raiz);
    pagEl = raiz.querySelector('.corpo'); menuEl = raiz.querySelector('.menu');
    medir(); window.addEventListener('resize', medir);
  }
  /* o teclado da TV encolhe a janela: vale a largura */
  function medir() { raiz.style.transform = 'scale(' + window.innerWidth / 1920 + ')'; }

  async function montarTopo() {
    var r = await Promise.all([A.getJSON(A.getUrl('UserViews', { userId: uid() })), A.getCurrentUser()]);
    eu = r[1];
    menu = [{ t: 'busca', n: I.busca }, { t: 'inicio', n: 'Início' }];
    (r[0].Items || []).forEach(function (v) {
      if (v.CollectionType === 'movies' || v.CollectionType === 'tvshows') menu.push({ t: 'bib', n: esc(v.Name), id: v.Id, tipo: v.CollectionType === 'movies' ? 'Movie' : 'Series' });
    });
    menu.push({ t: 'meu', n: esc(CFG.pagina ? CFG.meu : 'Minha lista') });
    menuEl.querySelector('.ops').innerHTML = menu.map(function (m) { return '<div class="op">' + m.n + '</div>'; }).join('');
    var f = menuEl.querySelector('.eu');
    if (eu.PrimaryImageTag) { f.style.backgroundImage = fundo(A.getUrl('Users/' + eu.Id + '/Images/Primary', { tag: eu.PrimaryImageTag, height: 120 })); f.textContent = ''; }
    else { f.style.backgroundImage = 'none'; f.textContent = (eu.Name || '?').charAt(0).toUpperCase(); }
    var m = menuEl.querySelector('.marca');
    if (CFG.logo) { m.style.backgroundImage = fundo(X.marca('logo')); m.textContent = ''; } else m.textContent = CFG.nome;
  }
  function pintarMenu() {
    var o = menuEl.querySelectorAll('.op');
    for (var i = 0; i < o.length; i++) { o[i].classList.toggle('foco', mFoco === i + 1); o[i].classList.toggle('sel', mSel === i); }
    menuEl.querySelector('.eu').classList.toggle('foco', mFoco === 0);
    raiz.classList.toggle('sem-menu', pilha.length > 1);
  }

  /* ---------- pagina de fileiras ----------
     linhas: { t: titulo, l: itens, f: coluna } | { hero: it, f } | { tit: it, bts: [], f } */
  function novaPagina(linhas, mais) {
    var p = { linhas: linhas, r: 0, mais: mais, el: el('<div class="pag"><div class="mundo"></div></div>'), carregando: false };
    p.mundo = p.el.firstElementChild; return p;
  }
  function altura(l) { return l.tit ? 850 : PASSO; }
  function yDe(p, i) { var y = 0; for (var k = 0; k < i; k++) y += altura(p.linhas[k]); return y; }

  /* lugar de cada poster. Aberta: o escolhido (d = 0) fica escondido atras da moldura;
     indo para a direita ele entra pela borda direita dela, e o anterior sai pela esquerda */
  function xDe(l, j, aberta, saindo) {
    var d = j - l.f, n = l.top ? NW : 0, passo = PW + VAO + n;
    if (!aberta) return ESQ + n + d * passo;
    if (d < 0) return ESQ + d * (PW + VAO);
    if (!d) return saindo ? ESQ : ESQ + FW - PW;
    return ESQ + FW + VAO + 6 + n + (d - 1) * passo;
  }
  function lugar(c, x) { c.style.transform = 'translate3d(' + x + 'px,0,0)'; }
  function criarCt(l, j) {
    var it = l.l[j], u = cartaz(it), g = 'tvn' + (++nGrad);
    var c = el('<div class="ct ja">' + (l.top ? '<svg class="num" viewBox="0 0 100 142" preserveAspectRatio="xMaxYMid slice"><defs><linearGradient id="' + g + '" gradientUnits="userSpaceOnUse" x1="' + (j ? 63 : 18) + '" y1="0" x2="' + (j ? 103 : 128) + '" y2="0"><stop stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient></defs><path d="' + X.numeros[j] + '" stroke="url(#' + g + ')"/></svg>' : '') +
      '<div class="po">' + (u ? '' : '<b>' + esc(nome(it)) + '</b>') + barra(pct(it)) + '</div></div>');
    if (u) c.querySelector('.po').style.backgroundImage = fundo(u);
    if (X.foraDoAr(it.Id)) c.classList.add('fora');
    l.fx.appendChild(c); return c;
  }
  var nGrad = 0;
  function pintarFila(l, aberta) {
    if (!l.cts) { l.cts = {}; l.fx = el('<div class="fx"></div>'); l.el.appendChild(l.fx); }
    /* abrir ou fechar a fileira e na hora, como na Netflix; so o passo de lado desliza */
    var ant = l.ant == null ? l.f : l.ant, pulo = l.aberta !== aberta, sent = l.f > ant ? 1 : -1, anda = !pulo && l.f !== ant;
    var de = Math.max(0, l.f - 2), ate = Math.min(l.l.length - 1, l.f + 6), velha = { f: ant, top: l.top }, todos = [];
    for (var j = de; j <= ate; j++) {
      var c = l.cts[j], novo = !c; if (novo) c = l.cts[j] = criarCt(l, j);
      if (novo || pulo || anda && aberta && j === ant) { c.classList.add('ja'); lugar(c, xDe(pulo ? l : velha, j, aberta, sent > 0)); }
      todos.push([c, j]);
    }
    if (todos.length) l.fx.getBoundingClientRect();
    todos.forEach(function (t) {
      var c = t[0], j = t[1];
      c.classList.toggle('ja', pulo); c.classList.toggle('atras', aberta && j < l.f); c.classList.toggle('sob', aberta && j === l.f);
      c.classList.toggle('semn', anda && sent < 0 && j === l.f); lugar(c, xDe(l, j, aberta, anda && sent < 0));
    });
    Object.keys(l.cts).forEach(function (k) { if (+k < de - 2 || +k > ate + 3) { l.cts[k].remove(); delete l.cts[k]; } });
    l.ant = l.f; l.aberta = aberta;
  }
  function htmlBts(l, foco) {
    return '<div class="bts">' + l.bts.map(function (b, i) { return '<div class="bt' + (foco && i === l.f ? ' foco' : '') + (i ? '' : ' pri') + '">' + b.i + '<span>' + esc(b.n) + '</span>' + barra(b.p) + '</div>'; }).join('') + '</div>';
  }
  function criarLinha(p, i) {
    var l = p.linhas[i];
    l.el = el('<div class="lin"></div>'); l.cts = null; l.ant = null; l.aberta = null; l.fc = null; l.fk = null;
    l.el.style.transform = 'translate3d(0,' + yDe(p, i) + 'px,0)';
    if (l.hero) {
      var h = l.hero, lg = logo(h);
      l.el.innerHTML = '<div class="hero"><div class="in">' + (lg ? '<img class="lg" src="' + esc(lg) + '">' : '<div class="nm">' + esc(nome(h)) + '</div>') +
        '<div class="mt">' + linhaInfo({ it: h }, h) + '</div><div class="sn">' + esc(h.Overview || '') + '</div><div class="aqui"></div></div></div>';
      l.el.firstElementChild.style.backgroundImage = fundo(cena(h, 1784));
    } else if (l.tit) {
      var t = l.tit, lt = logo(t);
      l.el.innerHTML = '<div class="fundo"></div><div class="tit"><div class="cab">' + (lt ? '<img class="lg" src="' + esc(lt) + '">' : '<div class="nm">' + esc(nome(t)) + '</div>') + '</div>' +
        '<div class="mt">' + linhaInfo({ it: t }, t) + '</div><div class="sn">' + esc(t.Overview || '') + '</div><div class="pes">' + esc(l.pes || '') + '</div><div class="aqui"></div></div>';
      l.el.firstElementChild.style.backgroundImage = fundo(cena(t, 1440));
    } else l.el.innerHTML = '<h2>' + esc(l.t) + '</h2>';
    p.mundo.appendChild(l.el);
  }
  function pintar(p) {
    p = p || P(); if (p.pintar) return p.pintar();
    var noMenu = mFoco >= 0 && pilha.length === 1;
    p.mundo.style.transform = 'translate3d(0,' + -yDe(p, p.r) + 'px,0)';
    p.linhas.forEach(function (l, i) {
      if (i < p.r - 1 || i > p.r + 2) { if (l.el) { l.el.remove(); l.el = null; l.cts = null; } return; }
      if (!l.el) criarLinha(p, i);
      var ativa = i === p.r;
      l.el.classList.toggle('longe', i > p.r); l.el.classList.toggle('passou', i < p.r);
      if (l.l) {
        clearTimeout(l.fecha);
        if (i > p.r && l.aberta && p.vivo) l.fecha = setTimeout(function () { if (l.el && p.linhas.indexOf(l) > p.r) fecharFila(l); }, 850);
        else if (i <= p.r) { pintarFila(l, true); pintarFoco(p, l, ativa, noMenu); }
        else fecharFila(l);
      }
      else {
        l.el.querySelector('.aqui').innerHTML = htmlBts(l, ativa && !noMenu);
        var h = l.el.querySelector('.hero'); if (h) h.classList.toggle('foco', ativa && !noMenu);
      }
    });
    p.vivo = true;
    if (p.mais && !p.carregando && p.r >= p.linhas.length - 3) carregarMais(p);
  }
  async function carregarMais(p) {
    p.carregando = true;
    try {
      var n = 0;
      while (n < 3 && p.mais) {
        var l = await p.mais();
        if (!l) { p.mais = null; break; }
        if (l.itens && l.itens.length > 3) { p.linhas.push({ t: l.titulo, l: l.itens, f: 0, top: l.top }); n++; if (P() === p) pintar(p); }
      }
    } catch (e) { console.warn('[pobreflix] tv, mais fileiras', e); p.mais = null; }
    p.carregando = false;
  }

  /* ---------- o cartao em foco ---------- */
  var tFoco = null, pre = {};
  function fecharFila(l) { pintarFila(l, false); if (l.fc) { l.fc.remove(); l.fc = null; l.fk = null; } }
  function adiantar(it) {
    var u = it && cena(it); if (!u) return;
    if (!pre[u]) { if (Object.keys(pre).length > 40) pre = {}; var im = new Image(); im.src = u; pre[u] = im; if (im.decode) im.decode().catch(function () {}); }
    var g = logo(it); if (g && !pre[g]) { var i2 = new Image(); i2.src = g; pre[g] = i2; }
  }
  /* troca de cartao: a imagem nova entra na hora e assenta de lado; o nome e os selos antigos apagam, depois entram os novos;
     a linha de baixo apaga e volta vindo um pouco da direita */
  function pintarFoco(p, l, ativa, noMenu) {
    var it = l.l[l.f]; if (!it) return;
    var primeira = !l.fc;
    if (primeira) {
      l.fc = el('<div class="fc"><div class="foco-im"><div class="cam"></div><div class="cam"></div><div class="deg"></div><div class="tx"></div><div class="tx"></div><div class="brd"></div></div><div class="dss"><div class="ds"><div class="mt"></div><div class="sn"></div></div><div class="ds"><div class="mt"></div><div class="sn"></div></div></div></div>');
      l.el.appendChild(l.fc); l.cam = 0; l.ff = l.f;
    }
    l.fc.classList.toggle('solta', noMenu);
    if (it.Id === l.fk) return;
    var chave = l.fk = it.Id, dir = l.f >= l.ff ? 1 : -1; l.ff = l.f;
    var lg = logo(it), pr = pct(it), u = cena(it), v = l.cam, n = l.cam = 1 - v;
    var cs = l.fc.querySelectorAll('.cam'), ts = l.fc.querySelectorAll('.tx'), ds = l.fc.querySelectorAll('.ds'), c = cs[n], tx = ts[n], d2 = ds[n];
    function vale() { return l.fk === chave && l.fc && l.cam === n; }
    function entrar() {
      if (!vale()) return;
      c.classList.add('ja'); c.style.backgroundImage = fundo(u);
      c.style.transform = primeira ? 'none' : 'translate3d(' + 34 * dir + 'px,0,0)';
      c.classList.add('on'); cs[v].classList.remove('on');
      if (!primeira) { c.getBoundingClientRect(); c.classList.remove('ja'); c.style.transform = 'none'; }
    }
    var im = pre[u];
    if (u && im && im.complete && im.naturalWidth) entrar();
    else if (u) { im = new Image(); im.onload = entrar; im.src = u; pre[u] = im; }
    else { cs[v].classList.remove('on'); }
    tx.className = 'tx ja' + (pr ? ' pgs' : ''); d2.className = 'ds ja'; d2.style.transform = primeira ? 'none' : 'translate3d(' + 16 * dir + 'px,0,0)';
    tx.innerHTML = (lg ? '<img class="lg" src="' + esc(lg) + '">' : '<div class="nm">' + esc(nome(it)) + '</div>') + '<div class="selos"></div>' + barra(pr);
    var mt = d2.querySelector('.mt'), sn = d2.querySelector('.sn'), sl = tx.querySelector('.selos');
    mt.innerHTML = linhaInfo({ it: it }, it); sn.textContent = it.Overview || '';
    var ss = [];
    if (X.foraDoAr(it.Id)) ss.push('Indisponível agora');
    if (l.top) ss.push('Nº ' + (l.f + 1) + (it.Type === 'Series' ? ' em séries' : ' em filmes'));
    function selos() { sl.innerHTML = ss.map(function (s) { return '<span><i></i>' + esc(s) + '</span>'; }).join(''); }
    selos();
    ts[v].classList.remove('on', 'ja'); ds[v].classList.remove('on', 'ja');
    tx.getBoundingClientRect();
    if (!primeira) { tx.classList.remove('ja'); d2.classList.remove('ja'); }
    tx.classList.add('on'); d2.classList.add('on'); d2.style.transform = 'none';
    if (!ativa) return;
    clearTimeout(tFoco);
    tFoco = setTimeout(function () {
      adiantar(l.l[l.f + 1]); adiantar(l.l[l.f - 1]); adiantar(l.l[l.f + 2]);
      var ab = p.linhas[p.r + 1]; if (ab && ab.l) adiantar(ab.l[ab.f]);
      X.buscarDados(it.Id).then(function (d) {
        if (!vale()) return;
        mt.innerHTML = linhaInfo(d, it); sn.textContent = d.it.Overview || (d.serie && d.serie.Overview) || '';
      }).catch(function () {});
      X.textoSelo(it).then(function (s) { if (s && vale()) { ss.unshift(s); selos(); } }).catch(function () {});
    }, 60);
  }
  /* ---------- paginas ---------- */
  function mostrarPagina(p, vaiJunto) {
    pagEl.innerHTML = ''; pagEl.appendChild(p.el); p.vivo = false; p.linhas.forEach(function (l) { l.fk = null; }); pintarMenu(); pintar(p);
    var h = p.linhas[p.r + 1]; if (h && h.l) adiantar(h.l[h.f]);
  }
  function roda(liga) { var r = raiz.querySelector('.roda'); if (liga && !r) raiz.appendChild(el('<div class="roda"></div>')); if (!liga && r) r.remove(); }
  function abrir(p) { pilha.push(p); mostrarPagina(p); }
  function voltar() { pilha.pop(); mostrarPagina(P()); }
  function fila(t, l, ex) { return l && l.length ? Object.assign({ t: t, l: l, f: 0 }, ex) : null; }
  function semErro(p) { return p.catch(function (e) { console.warn('[pobreflix] tv', e); return null; }); }

  function heroi(filtro) {
    return X.escolher(A, filtro).then(function (it) {
      return it && { hero: it, f: 0, bts: [{ n: 'Assistir', i: I.play, p: 0, faz: function () { tocar(it); } }, { n: 'Mais informações', i: I.info, faz: function () { abrirTitulo(it); } }] };
    });
  }
  function resumo() { return lista('Users/' + uid() + '/Items/Resume', { MediaTypes: 'Video', Limit: 24 }).then(function (l) { return fila('Continuar assistindo', l, { cont: true }); }); }

  async function pagInicio() {
    var topN = CFG.proprio ? CFG.nome + ': top 10' : 'Top 10';
    var r = await Promise.all([
      semErro(heroi()), semErro(resumo()),
      semErro(lista('Shows/NextUp', { Limit: 24, enableResumable: false }).then(function (l) { return fila('A seguir', l); })),
      CFG.novidades ? semErro(X.buscarSemana().then(function (s) { return fila(s.t, s.l.slice(0, 30)); })) : null,
      CFG.top10 ? semErro(X.buscarTop10()) : null
    ]);
    var t = r[4] || { filmes: [], series: [] };
    var ls = [r[0], r[1], r[2], t.filmes.length > 2 ? fila(topN + ' em filmes', t.filmes, { top: true }) : null, r[3]];
    var fim = [t.series.length > 2 ? { titulo: topN + ' em séries', itens: t.series, top: true } : null], temas = null, etapa = 0;
    return novaPagina(ls.filter(Boolean), async function () {
      if (fim.length) return fim.shift() || {};
      if (etapa === 0) { etapa = 1; if (CFG.sagas) { var s = await semErro(sagas()); if (s) return { titulo: 'Sagas para maratonar', itens: s }; } }
      if (!CFG.temas) return null;
      if (!temas) { temas = await X.prepararTemas('tv'); var pq = await semErro(temas.porque()); if (pq) return pq; }
      if (++etapa > 14) return null;
      return (await temas()) || null;
    });
  }
  async function sagas() {
    var s = (await X.buscarSagas()).filter(function (x) { return x.filmes.length > 2; }).sort(function () { return Math.random() - .5; }).slice(0, 20);
    var por = {}; s.forEach(function (x) { por[x.id] = x; });
    var l = await X.itensPorId(s.map(function (x) { return x.id; }), IMG.Fields);
    l.forEach(function (i) { i.pfSaga = por[i.Id]; }); return l;
  }
  async function pagBib(m) {
    var b = { pid: m.id, tipo: m.tipo }, q = { parentId: m.id, IncludeItemTypes: m.tipo, Recursive: true };
    var r = await Promise.all([
      semErro(heroi({ parentId: m.id, IncludeItemTypes: m.tipo })),
      semErro(lista('Items', Object.assign({}, q, { SortBy: m.tipo === 'Series' ? 'DateLastContentAdded' : 'DateCreated', SortOrder: 'Descending', Limit: 24 }))),
      semErro(lista('Items', Object.assign({}, q, { SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 24 }))),
      semErro(X.listarGeneros(b))
    ]);
    var g = (r[3] || []).slice().sort(function (x, y) { return y.n - x.n; });
    return novaPagina([r[0], fila('Novidades', X.semRepetir(r[1])), fila('Mais bem avaliados', X.semRepetir(r[2]))].filter(Boolean), async function () {
      var x = g.shift(); if (!x) return null;
      var l = X.semRepetir(await lista('Items', Object.assign({}, q, X.filtroGenero(x.nome), { SortBy: 'Random', Limit: 40 })));
      await X.conferirIds(l.map(function (i) { return i.Id; }));
      return { titulo: X.nomeGen(x.nome), itens: X.noArPrimeiro(l).slice(0, 24) };
    });
  }
  async function pagMeu() {
    var r = await Promise.all([
      semErro(resumo()),
      semErro(lista('Items', { Recursive: true, Filters: 'IsFavorite', IncludeItemTypes: 'Movie,Series,BoxSet', SortBy: 'SortName', Limit: 60 })),
      semErro(lista('Items', { Recursive: true, Filters: 'IsPlayed', IncludeItemTypes: 'Movie', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 40 })),
      semErro(lista('Items', { Recursive: true, Filters: 'Likes', IncludeItemTypes: 'Movie,Series', SortBy: 'SortName', Limit: 60 }))
    ]);
    var ls = [r[0], fila('Minha lista', X.semRepetir(r[1] || [])), fila('Assistir novamente', X.semRepetir(r[2] || [])), fila('Séries e filmes que você curtiu', X.semRepetir(r[3] || []))].filter(Boolean);
    if (ls.length) return novaPagina(ls);
    var p = novaPagina([]); p.pintar = function () { p.el.innerHTML = '<div style="position:absolute;top:480px;width:1920px;text-align:center;color:#b3b3b3">O que você guardar em Minha lista aparece aqui.</div>'; }; p.tecla = function (k) { return k === 'cima'; }; return p;
  }

  async function irMenu(i, manter) {
    var m = menu[i], ch = m.t + (m.id || '');
    if (ocupado) return; ocupado = true;
    mSel = i; pintarMenu();
    var g = guardadas[ch], p = g && Date.now() - g.em < 15 * 60e3 ? g.p : null;
    if (!p) {
      pagEl.innerHTML = ''; roda(true);
      try { p = m.t === 'busca' ? pagBusca() : m.t === 'inicio' ? await pagInicio() : m.t === 'bib' ? await pagBib(m) : await pagMeu(); }
      catch (e) { console.warn('[pobreflix] tv, pagina', e); avisar('Não foi possível carregar. Tente de novo.'); }
      roda(false);
      if (p && m.t !== 'meu') guardadas[ch] = { p: p, em: Date.now() };
    }
    ocupado = false;
    if (!p) return;
    p.r = 0; pilha = [p]; if (!manter) mFoco = -1;
    mostrarPagina(p);
  }

  /* ---------- pagina do titulo ---------- */
  /* abre na hora com o que a fileira ja tem; o resto (retomar, elenco, colecao) completa em seguida */
  async function abrirTitulo(it) {
    if (ocupado) return;
    var t = it;
    if (it.Type === 'Episode' && it.SeriesId) {
      ocupado = true;
      try { t = await A.getJSON(A.getUrl('Users/' + uid() + '/Items/' + it.SeriesId)); } catch (e) { avisar('Não foi possível abrir este título.'); return; } finally { ocupado = false; }
    }
    var l = { tit: t, f: 0, bts: [], ep: null }, p = novaPagina([l]);
    p.titulo = l; montarBts(l); abrir(p);
    try { await completar(p, l); extras(p, l.tit); } catch (e) { console.warn('[pobreflix] tv, titulo', e); }
  }
  async function completar(p, l) {
    var id = l.tit.Id, saga = l.tit.pfSaga;
    var r = await Promise.all([A.getJSON(A.getUrl('Users/' + uid() + '/Items/' + id)),
      l.tit.Type === 'Series' ? semErro(lista('Shows/NextUp', { seriesId: id, limit: 1, enableResumable: true })) : null,
      l.tit.Type === 'BoxSet' && !saga ? semErro(X.sagaDe(l.tit)) : null]);
    l.tit = r[0]; l.tit.pfSaga = saga || r[2] || undefined; l.ep = r[1] && r[1][0] || null;
    montarBts(l);
    if (l.el) {
      var e = X.pessoas(l.tit, 'Actor', 4);
      l.el.querySelector('.mt').innerHTML = linhaInfo({ it: l.tit }, l.tit); l.el.querySelector('.sn').textContent = l.tit.Overview || '';
      l.pes = e.length ? 'Elenco: ' + e.join(', ') : ''; l.el.querySelector('.pes').textContent = l.pes;
    }
    if (P() === p) pintar(p);
  }
  async function extras(p, t) {
    try {
      if (t.pfSaga) p.linhas.push({ t: 'Filmes da coleção', l: await X.filmesDaSaga(t.pfSaga), f: 0 });
      else if (t.Type === 'Movie') { var s = await X.sagaDe(t); if (s) p.linhas.push({ t: s.nome, l: await X.filmesDaSaga(s), f: 0 }); }
      if (P() === p) pintar(p);
      if (t.Type !== 'BoxSet') {
        var l = X.semRepetir((await lista('Items/' + t.Id + '/Similar', { limit: 24 })).filter(function (i) { return /^(Movie|Series)$/.test(i.Type); }));
        await X.conferirIds(l.map(function (i) { return i.Id; }));
        if (l.length) p.linhas.push({ t: 'Títulos semelhantes', l: X.noArPrimeiro(l), f: 0 });
        if (P() === p) pintar(p);
      }
    } catch (e) { console.warn('[pobreflix] tv, extras', e); }
  }
  function montarBts(l) {
    var t = l.tit, u = t.UserData || {}, b = [], ep = l.ep;
    if (t.Type === 'Series') {
      var np = ep && pct(ep);
      b.push({ n: ep ? (np ? 'Retomar' : 'Assistir') + ' T' + ep.ParentIndexNumber + ' E' + ep.IndexNumber : 'Assistir', i: I.play, p: np, faz: function () { tocar(t); } });
      b.push({ n: 'Episódios', i: I.eps, faz: function () { abrirEpisodios(l.tit, l.ep); } });
    } else {
      var pp = pct(t);
      b.push({ n: pp ? 'Retomar' : 'Assistir', i: I.play, p: pp, faz: function () { tocar(t); } });
      if (pp) b.push({ n: 'Assistir do início', i: I.inicio, faz: function () { doInicio(t); } });
    }
    b.push({ n: u.IsFavorite ? 'Na minha lista' : 'Minha lista', i: u.IsFavorite ? I.ok : I.mais, faz: async function () {
      var on = !u.IsFavorite;
      await A.ajax({ type: on ? 'POST' : 'DELETE', url: A.getUrl('Users/' + uid() + '/FavoriteItems/' + t.Id) }); u.IsFavorite = on; t.UserData = u; await refazer(l);
    } });
    if (t.Type !== 'BoxSet') [['Gostei', I.gostei, true], ['Não é para mim', I.nao, false]].forEach(function (g) {
      var sim = u.Likes === g[2];
      if (u.Likes != null && !sim) return;
      b.push({ n: sim ? (g[2] ? 'Você gostou' : 'Não é para você') : g[0], i: sim ? I.ok : g[1], faz: async function () {
        await A.ajax({ type: sim ? 'DELETE' : 'POST', url: A.getUrl('Users/' + uid() + '/Items/' + t.Id + '/Rating', sim ? {} : { likes: g[2] }) }); u.Likes = sim ? null : g[2]; t.UserData = u; await refazer(l);
      } });
    });
    l.bts = b; l.f = Math.min(l.f, b.length - 1);
  }
  function refazer(l) { montarBts(l); pintar(); }

  async function tocar(it) { roda(true); setTimeout(function () { roda(false); }, 12000); try { await X.tocar(it); } catch (e) { roda(false); } }
  async function doInicio(it) { return tocar(Object.assign({}, it, { pfInicio: true })); }

  /* ---------- episodios ---------- */
  async function abrirEpisodios(serie, ep) {
    if (ocupado) return; ocupado = true;
    try {
      var ts = await lista('Shows/' + serie.Id + '/Seasons', {});
      if (!ts.length) { avisar('Nenhum episódio no momento.'); ocupado = false; return; }
      var p = { el: el('<div class="pag eps"><h1>' + esc(serie.Name) + '</h1><div class="tmp"><div></div></div><div class="lst"><div></div></div></div>'), t: 0, e: 0, lado: 1, eps: [], linhas: [] };
      ts.forEach(function (s, i) { if (ep && s.Id === ep.SeasonId) p.t = i; });
      var tEl = p.el.querySelector('.tmp').firstElementChild, eEl = p.el.querySelector('.lst').firstElementChild, vez = 0, espera = null;
      tEl.innerHTML = ts.map(function (s) { return '<div>' + esc(s.Name) + '</div>'; }).join('');
      p.pintar = function () {
        [].forEach.call(tEl.children, function (d, i) { d.classList.toggle('sel', i === p.t); d.classList.toggle('foco', !p.lado && i === p.t); });
        tEl.style.transform = 'translate3d(0,' + -Math.max(0, p.t - 9) * 66 + 'px,0)';
        [].forEach.call(eEl.children, function (d, i) {
          d.classList.toggle('foco', !!p.lado && i === p.e);
          if (Math.abs(i - p.e) < 7) { var th = d.querySelector('.th'); if (th.dataset.u) { th.style.backgroundImage = fundo(th.dataset.u); th.dataset.u = ''; } }
        });
        eEl.style.transform = 'translate3d(0,' + -Math.max(0, Math.min(p.e - 1, p.eps.length - 3.8)) * 236 + 'px,0)';
      };
      async function carregar(alvo) {
        var v = ++vez, l = await lista('Shows/' + serie.Id + '/Episodes', { seasonId: ts[p.t].Id });
        if (v !== vez) return;
        await X.conferirIds(l.map(function (i) { return i.Id; }));
        p.eps = l; p.e = 0;
        l.forEach(function (x, i) { if (alvo && x.Id === alvo.Id) p.e = i; });
        eEl.innerHTML = l.map(function (x) {
          var im = x.ImageTags && x.ImageTags.Primary ? url(x.Id, 'Primary', x.ImageTags.Primary, { maxWidth: 380 }) : cena(x, 380);
          return '<div class="ep"' + (X.foraDoAr(x.Id) ? ' style="opacity:.45"' : '') + '><div class="th" data-u="' + esc(im) + '">' + barra(x.UserData && x.UserData.Played ? 100 : pct(x)) + '</div><div class="tx"><h3>' + (x.IndexNumber != null ? x.IndexNumber + '. ' : '') + esc(x.Name || '') + '</h3><div class="du">' + (x.RunTimeTicks ? X.duracao(x.RunTimeTicks) : '') + '</div><div class="sn">' + esc(x.Overview || '') + '</div></div></div>';
        }).join('');
        p.pintar();
      }
      p.tecla = function (k) {
        if (k === 'esq') { if (p.lado) p.lado = 0; }
        else if (k === 'dir') { if (p.eps.length) p.lado = 1; }
        else if (k === 'ok' || k === 'play') { if (!p.lado) p.lado = 1; else if (p.eps[p.e]) tocar(p.eps[p.e]); }
        else if (k === 'cima' || k === 'baixo') {
          var d = k === 'cima' ? -1 : 1;
          if (p.lado) p.e = Math.max(0, Math.min(p.eps.length - 1, p.e + d));
          else { var n = Math.max(0, Math.min(ts.length - 1, p.t + d)); if (n !== p.t) { p.t = n; clearTimeout(espera); espera = setTimeout(function () { carregar(); }, 220); } }
        } else return false;
        p.pintar(); return true;
      };
      p.voltou = function () { carregar(p.eps[p.e]); };
      await carregar(ep); abrir(p);
    } catch (e) { console.warn('[pobreflix] tv, episodios', e); avisar('Não foi possível carregar os episódios.'); }
    ocupado = false;
  }

  /* ---------- busca ---------- */
  function pagBusca() {
    var T = 'abcdefghijklmnopqrstuvwxyz1234567890'.split(''), COL = 5;
    var p = { el: el('<div class="pag"><div class="cpo vz"></div><div class="tec"></div><div class="sug"></div><div class="gr"><div><h2></h2><div class="cx"></div></div></div></div>'), linhas: [], q: '', zona: 'tec', k: 2, s: 0, g: 0, its: [], sugs: [] };
    var cpo = p.el.querySelector('.cpo'), tec = p.el.querySelector('.tec'), sug = p.el.querySelector('.sug'), gr = p.el.querySelector('.gr'), espera, vez = 0;
    /* 36 letras (6 por linha) e, embaixo, espaco e apagar */
    tec.innerHTML = '<div class="lg2">' + I.espaco + '</div><div class="lg2">' + I.apaga + '</div>' + T.map(function (c) { return '<div>' + c + '</div>'; }).join('');
    p.pintar = function () {
      var aqui = mFoco < 0;
      cpo.textContent = p.q || 'Filmes, séries e pessoas'; cpo.classList.toggle('vz', !p.q);
      [].forEach.call(tec.children, function (d, i) { d.classList.toggle('foco', aqui && p.zona === 'tec' && i === p.k); });
      [].forEach.call(sug.children, function (d, i) { d.classList.toggle('foco', aqui && p.zona === 'sug' && i === p.s); });
      [].forEach.call(gr.querySelectorAll('.cz'), function (d, i) { d.classList.toggle('foco', aqui && p.zona === 'gr' && i === p.g); });
      gr.firstElementChild.style.transform = 'translate3d(0,' + -Math.max(0, Math.floor(p.g / COL) - (p.zona === 'gr' ? 0 : 9)) * 355 + 'px,0)';
    };
    function por(titulo, its) {
      p.its = its; p.g = 0; gr.querySelector('h2').textContent = titulo;
      gr.querySelector('.cx').innerHTML = its.map(function (it) { var u = cartaz(it); return '<div class="cz" style="background-image:' + esc(fundo(u)) + '">' + (u ? '' : '<b>' + esc(nome(it)) + '</b>') + '</div>'; }).join('');
      if (!its.length && p.zona === 'gr') p.zona = 'tec';
      p.pintar();
    }
    async function buscar(filtro) {
      var v = ++vez, q = p.q.trim();
      var base = { Recursive: true, IncludeItemTypes: 'Movie,Series', Limit: 60 };
      try {
        if (filtro) { var lf = X.semRepetir(await lista('Items', Object.assign(base, filtro.q))); if (v === vez) por(filtro.n, lf); return; }
        if (!q) { p.sugs = []; sug.innerHTML = ''; var rec = await X.recomendados(); if (v === vez) por('Recomendados para você', rec.slice(0, 40)); return; }
        var r = await Promise.all([lista('Items', Object.assign(base, { SearchTerm: q })),
          q.length < 2 ? [] : semErro(A.getJSON(A.getUrl('Persons', { userId: uid(), searchTerm: q, limit: 20, EnableImages: false })).then(function (x) { return x.Items || []; })),
          q.length < 3 ? [] : semErro(X.generosBusca())]);
        if (v !== vez) return;
        var its = X.semRepetir(r[0]), nq = X.semAcento(q);
        r[1] = (r[1] || []).filter(function (x) { return (' ' + X.semAcento(x.Name)).indexOf(' ' + nq) >= 0; });
        p.sugs = (r[2] || []).filter(function (g) { return X.semAcento(X.nomeGen(g.nome)).indexOf(nq) === 0; }).slice(0, 2).map(function (g) { return { n: X.nomeGen(g.nome), q: Object.assign({ SortBy: 'Random' }, X.filtroGenero(g.nome)) }; })
          .concat((r[1] || []).map(function (x) { return { n: x.Name, q: { PersonIds: x.Id, SortBy: 'PremiereDate', SortOrder: 'Descending' } }; })).slice(0, 5);
        sug.innerHTML = p.sugs.map(function (s) { return '<div>' + esc(s.n) + '</div>'; }).join('');
        if (p.zona === 'sug') { p.s = 0; if (!p.sugs.length) p.zona = 'tec'; }
        if (!its.length && p.sugs.length) { buscar(p.sugs[0]); return; }
        por(its.length ? 'Resultados' : 'Nada encontrado para "' + q + '"', its);
      } catch (e) { console.warn('[pobreflix] tv, busca', e); }
    }
    p.tecla = function (k) {
      var n = p.k;
      if (p.zona === 'tec') {
        var lin = n < 2 ? 0 : 1 + Math.floor((n - 2) / 6), col = n < 2 ? n * 3 : (n - 2) % 6;
        if (k === 'ok') {
          if (n === 0) { if (p.q && !/ $/.test(p.q)) p.q += ' '; } else if (n === 1) p.q = p.q.slice(0, -1); else p.q += T[n - 2];
          clearTimeout(espera); espera = setTimeout(function () { buscar(); }, 350);
        } else if (k === 'esq') { if (n > 1 ? col > 0 : n > 0) p.k--; }
        else if (k === 'dir') { if (n > 1 ? col < 5 : n < 1) p.k++; else if (p.its.length) p.zona = 'gr'; }
        else if (k === 'cima') { if (!lin) return false; p.k = lin === 1 ? (col < 3 ? 0 : 1) : n - 6; }
        else if (k === 'baixo') { if (!lin) p.k = 2 + col; else if (lin < 6) p.k = n + 6; else if (p.sugs.length) { p.zona = 'sug'; p.s = 0; } }
        else return false;
      } else if (p.zona === 'sug') {
        if (k === 'cima') { if (p.s) p.s--; else p.zona = 'tec'; } else if (k === 'baixo') p.s = Math.min(p.sugs.length - 1, p.s + 1);
        else if (k === 'dir') { if (p.its.length) p.zona = 'gr'; } else if (k === 'ok') buscar(p.sugs[p.s]); else if (k !== 'esq') return false;
      } else {
        if (k === 'esq') { if (p.g % COL) p.g--; else p.zona = 'tec'; } else if (k === 'dir') { if (p.g % COL < COL - 1 && p.g < p.its.length - 1) p.g++; }
        else if (k === 'cima') { if (p.g < COL) return false; p.g -= COL; } else if (k === 'baixo') { if (Math.floor(p.g / COL) < Math.floor((p.its.length - 1) / COL)) p.g = Math.min(p.its.length - 1, p.g + COL); }
        else if (k === 'ok') abrirTitulo(p.its[p.g]); else if (k === 'play') tocar(p.its[p.g]); else return false;
      }
      p.pintar(); return true;
    };
    buscar(); return p;
  }

  /* ---------- caixas e avisos ---------- */
  function abrirCaixa(titulo, bts) {
    caixa = { bts: bts, f: 0, el: el('<div class="veu"><div class="cxa"><h1>' + esc(titulo) + '</h1><div></div></div></div>') };
    raiz.appendChild(caixa.el); pintarCaixa();
  }
  function pintarCaixa() { caixa.el.querySelector('h1').nextElementSibling.innerHTML = caixa.bts.map(function (b, i) { return '<div class="bt' + (i === caixa.f ? ' foco' : '') + '">' + (b.i || '') + '<span>' + esc(b.n) + '</span></div>'; }).join(''); }
  function fecharCaixa() { if (caixa) { caixa.el.remove(); caixa = null; } }
  var tAviso;
  function avisar(t) {
    clearTimeout(tAviso); roda(false);
    var v = raiz.querySelector('.avs'); if (v) v.remove();
    v = el('<div class="avs">' + esc(t) + '</div>'); raiz.appendChild(v); tAviso = setTimeout(function () { v.remove(); }, 4000);
  }
  X.avisar = avisar;
  function mandar(m) { try { if (window.parent !== window) window.parent.postMessage({ pf: m }, '*'); } catch (e) { /* fora do aplicativo */ } }
  function fecharApp() {
    mandar('sair');
    try { if (window.NativeShell && NativeShell.AppHost && NativeShell.AppHost.exit) NativeShell.AppHost.exit(); else if (window.parent === window) window.close(); } catch (e) { /* sem como sair */ }
  }
  function caixaPerfil() {
    abrirCaixa(eu ? eu.Name : 'Perfil', [
      { n: 'Ajustes', i: I.ajuste, faz: function () { location.hash = '#/mypreferencesmenu'; } },
      { n: 'Sair da conta', i: I.sair, faz: function () { abrirCaixa('Sair da conta nesta TV?', [{ n: 'Cancelar' }, { n: 'Sair da conta', faz: function () { A.logout().then(function () { location.hash = ''; location.reload(); }, function () { location.reload(); }); } }]); } },
      { n: 'Fechar', i: I.tirar }]);
  }
  function caixaSair() { abrirCaixa('Deseja sair?', [{ n: 'Sair', faz: fecharApp }, { n: 'Cancelar' }]); }
  /* segurar OK num cartao: acoes rapidas */
  function caixaCartao(it, l) {
    var b = [{ n: 'Assistir', i: I.play, faz: function () { tocar(it); } }, { n: 'Mais informações', i: I.info, faz: function () { abrirTitulo(it); } }];
    if (l.cont) b.push({ n: 'Remover da fileira', i: I.tirar, faz: async function () {
      await X.removerDeContinuar(it); l.l.splice(l.l.indexOf(it), 1); l.f = Math.max(0, Math.min(l.f, l.l.length - 1)); trocarFila(P(), l);
    } });
    abrirCaixa(nome(it), b);
  }
  function trocarFila(p, l) {
    if (l.el) { l.el.remove(); l.el = null; l.cts = null; }
    if (!l.l.length) { p.linhas.splice(p.linhas.indexOf(l), 1); p.r = Math.min(p.r, p.linhas.length - 1); p.linhas.forEach(function (x) { if (x.el) { x.el.remove(); x.el = null; x.cts = null; } }); }
    pintar(p);
  }

  /* ---------- controle remoto ---------- */
  var TECLA = { 37: 'esq', 38: 'cima', 39: 'dir', 40: 'baixo', 13: 'ok', 10009: 'voltar', 461: 'voltar', 27: 'voltar', 8: 'voltar', 415: 'play', 10252: 'play', 179: 'play' };
  var okEm = 0, okLongo = false;
  function ligada() { return document.documentElement.classList.contains('pf-tv-on'); }
  function tecla(e) {
    if (!ligada()) return;
    var k = TECLA[e.keyCode]; if (!k) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    raiz.classList.toggle('rapido', !!e.repeat);
    if (k === 'ok') {
      if (!e.repeat) { okEm = Date.now(); okLongo = false; var p0 = P(), l0 = p0 && p0.linhas[p0.r]; if (!caixa && mFoco < 0 && l0 && l0.l) return; }   /* cartao: decide ao soltar */
      else { if (!okLongo && okEm && Date.now() - okEm > 550) { var p1 = P(), l1 = p1 && p1.linhas[p1.r]; if (!caixa && mFoco < 0 && l1 && l1.l) { okLongo = true; caixaCartao(l1.l[l1.f], l1); } } return; }
      okEm = 0;
    }
    agir(k, e.repeat);
  }
  function soltou(e) {
    if (!ligada() || TECLA[e.keyCode] !== 'ok') return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (okEm && !okLongo) agir('ok');
    okEm = 0;
  }
  function agir(k, seguido) {
    if (caixa) {
      if (k === 'cima') caixa.f = Math.max(0, caixa.f - 1); else if (k === 'baixo') caixa.f = Math.min(caixa.bts.length - 1, caixa.f + 1);
      else if (k === 'voltar') return fecharCaixa();
      else if (k === 'ok') { var b = caixa.bts[caixa.f]; fecharCaixa(); if (b.faz) b.faz(); return; }
      return pintarCaixa();
    }
    var p = P(); if (!p || ocupado) { if (k === 'voltar' && !ocupado) caixaSair(); return; }
    if (mFoco >= 0) {
      if (k === 'esq') mFoco = Math.max(0, mFoco - 1); else if (k === 'dir') mFoco = Math.min(menu.length, mFoco + 1);
      else if (k === 'ok') { if (!mFoco) return caixaPerfil(); if (mFoco - 1 !== mSel) return irMenu(mFoco - 1); mFoco = -1; }
      else if (k === 'baixo') { if (!mFoco || mFoco - 1 === mSel) mFoco = -1; else return irMenu(mFoco - 1); }
      else if (k === 'voltar') { if (mSel !== 1) return irMenu(1, true).then(function () { mFoco = 2; pintarMenu(); pintar(); }); return caixaSair(); }
      pintarMenu(); return pintar();
    }
    if (k === 'voltar') {
      if (pilha.length > 1) return voltar();
      p.r = 0; mFoco = mSel + 1; pintarMenu(); return pintar();
    }
    if (p.tecla) { if (!p.tecla(k) && k === 'cima' && pilha.length === 1) { mFoco = mSel + 1; pintarMenu(); pintar(); } return; }
    var l = p.linhas[p.r]; if (!l) return;
    var vertical = !!l.tit, ant = vertical ? 'cima' : 'esq', seg = vertical ? 'baixo' : 'dir', n = (l.l || l.bts).length;
    if (k === ant && l.f > 0) l.f--;
    else if (k === seg && l.f < n - 1) l.f++;
    else if (k === 'cima') { if (p.r) p.r--; else if (pilha.length === 1 && !seguido) { mFoco = mSel + 1; pintarMenu(); } else return; }
    else if (k === 'baixo') { if (p.r < p.linhas.length - 1) p.r++; else return; }
    else if (k === 'ok') { if (l.bts) { var r = l.bts[l.f].faz(); if (r && r.catch) r.catch(function (e) { console.warn('[pobreflix] tv, botao', e); avisar('Não deu certo. Tente de novo.'); }); } else abrirTitulo(l.l[l.f]); return; }
    else if (k === 'play') return tocar(l.l ? l.l[l.f] : l.hero || l.tit);
    else return;
    pintar(p);
  }

  /* ---------- quando aparece ---------- */
  var estava = false, emVideo = false, aprontando = false;
  function naInicial() { return /^#\/home(\?|$)/.test(location.hash) || !location.hash || location.hash === '#/'; }
  X.sincronizar = function () {
    var u = uid(), h = document.documentElement;
    if (!u) { h.classList.remove('pf-tv-on'); estava = false; mandar('pronto'); return; }
    if (/^#\/video/.test(location.hash)) { emVideo = true; roda(false); }
    var on = naInicial() && !document.getElementById('pf-fotos');
    h.classList.toggle('pf-tv-on', on);
    if (!on) { estava = false; mandar('pronto'); return; }
    if (usuarioDe !== u) {
      if (aprontando) return; aprontando = true; usuarioDe = u; guardadas = {}; pilha = []; pagEl.innerHTML = ''; fecharCaixa(); roda(true); mFoco = -1;
      montarTopo().then(function () { return irMenu(1); }).catch(function (e) { console.warn('[pobreflix] tv', e); usuarioDe = null; }).then(function () { aprontando = false; mandar('pronto'); });
    } else if (!estava && emVideo) { emVideo = false; atualizar(); }
    if (!estava && document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    estava = true;
  };
  /* voltou do video: o ponto e a fileira Continuar assistindo mudaram */
  async function atualizar() {
    roda(false);
    delete guardadas.meu;
    var p = P(), g = guardadas.inicio;
    try {
      if (p && p.titulo) {
        await completar(p, p.titulo);
      } else if (p && p.voltou) { p.voltou(); var b = pilha[pilha.length - 2]; if (b && b.titulo) await completar(b, b.titulo); }
      if (g) {
        var novo = await resumo(), ls = g.p.linhas, i = ls.findIndex(function (l) { return l.cont; });
        if (i >= 0) { if (ls[i].el) ls[i].el.remove(); ls.splice(i, 1); if (!novo && g.p.r >= i && g.p.r > 0) g.p.r--; }
        if (novo) { ls.splice(1, 0, novo); if (i < 0 && g.p.r > 0) g.p.r++; }
        ls.forEach(function (l) { if (l.el) { l.el.remove(); l.el = null; l.cts = null; } });
        if (P() === g.p) pintar(g.p);
      }
    } catch (e) { console.warn('[pobreflix] tv, atualizar', e); }
  }

  montar();
  window.addEventListener('keydown', tecla, true);
  window.addEventListener('keyup', soltou, true);
  window.addEventListener('hashchange', X.sincronizar);
  X.agir = agir;
  X.sincronizar();
})();
