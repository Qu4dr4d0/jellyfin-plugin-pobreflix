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
  var ESQ = 68, FW = 902, FH = 507, PW = 312, VAO = 20, PASSO = 815, TOPO = 196, NW = 128;
  /* movimento medido quadro a quadro num video da Netflix nesta mesma TV: mais da metade do caminho nos primeiros quadros, para em 0,28 s */
  var LADO = '.27s cubic-bezier(.05,.7,.2,1)', DESCE = '.27s cubic-bezier(.05,.7,.2,1)';
  var IMG = { EnableImageTypes: 'Primary,Backdrop,Thumb,Logo', ImageTypeLimit: 1, EnableTotalRecordCount: false,
    Fields: 'PrimaryImageAspectRatio,DateCreated,DateLastMediaAdded,Genres,OfficialRating,Overview,ChildCount' };

  function ico(d, cheio) { return '<svg viewBox="0 0 24 24" fill="' + (cheio ? 'currentColor' : 'none') + '"' + (cheio ? '' : ' stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') + '>' + d + '</svg>'; }
  var I = {
    busca: ico('<circle cx="10.500" cy="10.500" r="7"/><path d="M16 16l5.500 5.500"/>'),
    play: ico('<path d="M5 2.700a1 1 0 0 1 1.500-.900l16 9.300a1 1 0 0 1 0 1.800l-16 9.300A1 1 0 0 1 5 21.300z"/>', true),
    inicio: ico('<path d="M3 12a9 9 0 1 0 3-6.700L3 8"/><path d="M3 3v5h5"/>'),
    info: ico('<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7v.100"/>'),
    mais: ico('<path d="M12 4v16M4 12h16"/>'), ok: ico('<path d="M4 12.500l5.500 5.500L20 6.500"/>'),
    eps: ico('<rect x="2" y="12" width="13" height="8.500" rx="1.500"/><path d="M5.500 8H18a1 1 0 0 1 1 1v7.500M9 4h12a1 1 0 0 1 1 1v7.500"/>'),
    quatro: ico('<rect x="2" y="4" width="8.500" height="6.500" rx="1.300"/><rect x="13.500" y="4" width="8.500" height="6.500" rx="1.300"/><rect x="2" y="13.500" width="8.500" height="6.500" rx="1.300"/><rect x="13.500" y="13.500" width="8.500" height="6.500" rx="1.300"/>'),
    fala: ico('<path d="M3 4h18v13h-4v4l-4.500-4H3zM6.500 8.500h4M13.500 8.500h4M6.500 12.500h7M16.500 12.500h1"/>'),
    creditos: ico('<rect x="2" y="4.500" width="20" height="15" rx="1.500"/><path d="M6 9.500h12M8 14.500h8"/>'),
    colecao: ico('<rect x="2" y="4" width="20" height="16" rx="1.800"/><path d="M6.500 8v8M10 8v8M13.500 8l3.500 8"/>'),
    gosteiC: ico('<path stroke="currentColor" stroke-width="1.500" stroke-linejoin="round" d="M6 11v10H3V11zM8 11l3.500-8c1.700 0 2.500 1.300 2.500 3v4h5.500a2 2 0 0 1 2 2.300l-1.200 7A2 2 0 0 1 18.300 21H8z"/>', true),
    naoC: ico('<path stroke="currentColor" stroke-width="1.500" stroke-linejoin="round" d="M18 13V3h3v10zM16 13l-3.500 8c-1.700 0-2.500-1.300-2.500-3v-4H4.500a2 2 0 0 1-2-2.300l1.200-7A2 2 0 0 1 5.700 3H16z"/>', true),
    gostei: ico('<path d="M7 11v10H3V11zM7 11l4-8c1.700 0 3 1.300 3 3v4h5.500a2 2 0 0 1 2 2.300l-1.200 7A2 2 0 0 1 18.300 21H7"/>'),
    nao: ico('<path d="M17 13V3h4v10zM17 13l-4 8c-1.700 0-3-1.300-3-3v-4H4.500a2 2 0 0 1-2-2.300l1.200-7A2 2 0 0 1 5.700 3H17"/>'),
    tirar: ico('<path d="M5 5l14 14M19 5L5 19"/>'), ajuste: ico('<circle cx="12" cy="12" r="3.200"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
    cxV: ico('<rect x="4" y="4" width="16" height="16" rx="2.5"/>'), cxC: ico('<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 12.300l3 3 5.200-6"/>'),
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
    /* com o foco no menu ele fica do tamanho cheio; com o foco na pagina, encolhe. A pilula corre de um nome para o outro */
    '#tv .menu .ops{position:absolute;left:50%;top:32px;display:flex;white-space:nowrap;transform:translateX(-50%) scale(.82);transition:transform .2s ease-out}#tv.nomenu .menu .ops{transform:translateX(-50%) scale(1)}',
    '#tv .menu .op{height:72px;line-height:72px;padding:0 31px;border-radius:36px;font-size:32px;font-weight:600;color:#f2f2f2;white-space:nowrap;transition:color .1s linear}',
    '#tv .menu .op svg{width:40px;height:40px;margin:16px -15px}',
    /* uma peca so: feita de pedacos sobrepostos, a TV mostra as emendas quando ela fica transparente. Animar a largura roda liso na TV (medido) */
    '#tv .menu .pil{position:absolute;left:0;top:0;z-index:-1;width:72px;height:72px;border-radius:36px;background:rgba(255,255,255,.24);transition:transform .27s cubic-bezier(.35,.1,.2,1),width .27s cubic-bezier(.35,.1,.2,1),opacity .1s linear}#tv .menu .pil.ja{transition:none}#tv.nomenu .menu .pil{background:#fff}#tv.noperfil .menu .pil{opacity:0}',
    '#tv .menu .op.foco{color:#333}',
    '#tv .menu .eu{position:absolute;left:68px;top:42px;width:52px;height:52px;border-radius:6px;background:#333 center/cover;text-align:center;line-height:52px;font-weight:700}#tv .menu .eu::after{content:"";position:absolute;left:66px;top:23px;border:8px solid transparent;border-top-color:#e5e5e5;border-bottom:0}',
    '#tv .menu .prf{position:absolute;left:52px;top:28px;width:430px;border-radius:10px;background:#3b3d40;box-shadow:0 8px 40px rgba(0,0,0,.6);opacity:0;visibility:hidden;transition:opacity .16s linear,visibility 0s .16s}#tv.noperfil .menu .prf{opacity:1;visibility:visible;transition-delay:0s,0s}',
    '#tv .prf div{display:flex;align-items:center;height:76px;padding-left:20px;border-radius:9px;font-size:28px;font-weight:600;color:#ececec;white-space:nowrap}#tv .prf div.foco{background:#fff;color:#2a2a2a}#tv .prf svg{width:34px;height:34px;margin:0 27px 0 9px;flex:none}#tv .prf b{flex:none;width:50px;height:50px;margin-right:20px;border-radius:6px;background:#555 center/cover;text-align:center;line-height:50px;color:#fff}#tv .prf p{margin:0;line-height:31px}#tv .prf small{display:block;font-size:22px;line-height:27px;font-weight:500;opacity:.75}',
    '#tv .menu .marca{position:absolute;right:68px;top:46px;width:212px;height:44px;background:right center/contain no-repeat;color:#e50914;font-weight:800;font-size:34px;line-height:44px;text-align:right}',
    /* fileiras */
    '#tv .pag{position:absolute;left:0;top:0;width:1920px;height:1080px;transition:opacity .25s}',
    '#tv .mundo{position:absolute;left:0;top:0;width:1920px;transition:transform ' + DESCE + ';will-change:transform}',
    '#tv .lin{position:absolute;left:0;top:0;width:1920px;height:' + PASSO + 'px}',
    /* a fileira de baixo acende enquanto sobe; a que sai apaga primeiro no cartao, depois nos posteres */
    '#tv .fx,#tv .fc,#tv .lin h2,#tv .hero,#tv .fundo,#tv .tit{transition:opacity .16s linear}#tv .lin.longe .fx,#tv .lin.longe .fc,#tv .lin.longe h2,#tv .lin.longe .hero{opacity:.5}',
    '#tv .lin.passou .fx{opacity:0;transition-duration:.14s}#tv .lin.passou .fc,#tv .lin.passou h2,#tv .lin.passou .hero,#tv .lin.passou .fundo,#tv .lin.passou .tit{opacity:0;transition-duration:.1s}',
    '#tv .lin h2{position:absolute;left:68px;top:130px;margin:0;font-size:31px;line-height:44px;font-weight:700;color:#fff;white-space:nowrap}',
    '#tv .ct{position:absolute;left:0;top:' + TOPO + 'px;width:' + PW + 'px;height:' + FH + 'px;transition:transform ' + LADO + ',opacity .16s linear;will-change:transform}',
    '#tv .ct.ja,#tv .cam.ja,#tv .tx.ja,#tv .ds.ja{transition:none!important}#tv .ct.atras{opacity:.5}#tv .ct.sob{opacity:0;transition-duration:.28s,.12s}',
    '#tv .ct .po{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:12px;overflow:hidden;background:#222 center/cover no-repeat}',
    '#tv.rapido .ct,#tv.rapido .mundo,#tv.rapido .cam{transition-duration:.12s;transition-timing-function:linear}',
    '#tv .ct b{position:absolute;left:18px;right:18px;top:50%;transform:translateY(-50%);text-align:center;font-size:30px;line-height:38px}',
    /* Top 10 como na Netflix: numero da altura do poster, so o contorno, ao lado e por tras dele */
    '#tv .ct .num{position:absolute;left:-' + NW + 'px;top:6px;width:146px;height:228px;overflow:visible}#tv .ct .num stop:first-child{stop-opacity:.75}#tv .ct .num stop:last-child{stop-opacity:.4}#tv .dez .ct.sob{opacity:1}#tv .dez .fc{left:' + (ESQ + NW) + 'px}',
    '#tv .ct .num path{fill:none;stroke-width:4px;stroke-linejoin:round;vector-effect:non-scaling-stroke}',
    '#tv .ct.fora .po{filter:grayscale(1) brightness(.5)}',
    '#tv .pg{position:absolute;left:20px;right:20px;bottom:16px;height:6px;background:rgba(255,255,255,.35);border-radius:3px;overflow:hidden}',
    '#tv .pg i{display:block;height:100%;background:#e50914}',
    /* o foco: parado na tela */
    '#tv .fc{position:absolute;left:' + ESQ + 'px;top:' + TOPO + 'px;width:' + FW + 'px;z-index:3}',
    '#tv .foco-im{position:relative;height:' + FH + 'px;border-radius:12px;overflow:hidden;background:#1b1b1b}',
    '#tv .foco-im .cam{position:absolute;left:0;top:0;width:100%;height:100%;background:center/cover no-repeat;opacity:0;transition:opacity .15s linear}#tv .foco-im .cam.on{opacity:1}',
    '#tv .foco-im .tx{position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;transition:opacity .1s linear}#tv .foco-im .tx.on{opacity:1;transition:opacity .14s linear .04s}',
    '#tv .dss{position:relative}#tv .ds{position:absolute;left:0;top:0;width:100%;opacity:0;transition:opacity .07s linear}#tv .ds.on{opacity:1;transition:opacity .2s linear .05s,transform .26s cubic-bezier(.1,.6,.3,1)}',
    '#tv .foco-im .deg{position:absolute;left:0;right:0;bottom:0;height:60%;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.72))}',
    '#tv .foco-im .brd{position:absolute;left:0;top:0;right:0;bottom:0;border:4px solid #fff;border-radius:12px}#tv .fc.solta .brd{border-color:transparent}',
    '#tv .foco-im .lg{position:absolute;left:26px;bottom:30px;max-width:330px;max-height:150px}',
    '#tv .foco-im .nm{position:absolute;left:26px;bottom:30px;width:520px;font-size:44px;line-height:50px;font-weight:800;text-shadow:0 2px 10px #000}',
    '#tv .foco-im .pgs .lg,#tv .foco-im .pgs .nm{bottom:46px}',
    '#tv .selos{position:absolute;right:22px;bottom:26px;display:flex}',
    '#tv .selos span{background:rgba(20,20,20,.86);border-radius:10px;height:52px;line-height:52px;padding:0 18px;margin-left:12px;font-size:24px;font-weight:600}',
    '#tv .selos span i{display:inline-block;width:10px;height:22px;background:#e50914;border-radius:3px;margin-right:12px;vertical-align:-3px}',
    '#tv .mt{margin-top:24px;height:34px;line-height:34px;font-size:25px;font-weight:600;white-space:nowrap;overflow:hidden}',
    '#tv .mt em{font-style:normal;color:#8c8c8c;margin:0 12px}#tv .cor .mt em{margin:0 16px}',
    '#tv .pf-idade{display:inline-block;min-width:34px;height:34px;line-height:34px;border-radius:5px;text-align:center;font-size:21px;font-weight:800;padding:0 4px;vertical-align:top}',
    '#tv .sn{margin-top:10px;color:#b8b8b8;font-size:28px;line-height:39px;max-height:117px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}',
    /* destaque */
    '#tv .hero{position:absolute;left:68px;top:140px;width:1784px;height:780px;border-radius:18px;overflow:hidden;background:#1b1b1b center 20%/cover no-repeat}',
    '#tv .hero::before{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(0,0,0,.8),rgba(0,0,0,.35) 45%,rgba(0,0,0,0) 70%),linear-gradient(0deg,rgba(0,0,0,.7),rgba(0,0,0,0) 50%)}',
    '#tv .hero::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;border:4px solid transparent;border-radius:18px}',
    '#tv .hero.foco::after{border-color:rgba(255,255,255,.9)}',
    '#tv .hero>.pv::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(0,0,0,.7),rgba(0,0,0,.25) 40%,rgba(0,0,0,0) 62%),linear-gradient(0deg,rgba(0,0,0,.6),rgba(0,0,0,0) 45%)}',
    '#tv .hero .in{position:absolute;left:60px;bottom:52px;width:860px}',
    '#tv .hero .lg{display:block;max-width:600px;max-height:240px;margin-bottom:26px}',
    '#tv .hero .nm{font-size:72px;line-height:80px;font-weight:800;margin-bottom:22px}',
    '#tv .hero .sn{color:#e5e5e5}',
    '#tv .bts{display:flex;margin-top:30px}',
    '#tv .bt{display:flex;align-items:center;height:72px;padding:0 34px 0 28px;margin-right:18px;border-radius:10px;background:rgba(110,110,110,.55);font-size:29px;font-weight:700;white-space:nowrap}',
    '#tv .bt svg{width:34px;height:34px;margin-right:16px;flex:none}',
    '#tv .bt.foco{background:#fff;color:#000}',
    /* pagina do titulo (medidas tiradas da tela da Netflix nesta TV) */
    '#tv .preto{position:absolute;left:0;top:0;width:1920px;height:1080px;background:#000}',
    '#tv .fun{position:absolute;left:860px;top:0;width:1060px;height:640px;overflow:hidden}',
    '#tv .fun .fi{position:absolute;left:3px;top:0;right:0;bottom:4px;background:center 20%/cover no-repeat;opacity:0;transition:opacity .34s linear}#tv .fun .fi.on{opacity:1}#tv .tt.vendo .fun .fi{opacity:0}',
    '#tv .fun::after{content:"";position:absolute;left:-2px;top:0;right:0;bottom:-2px;background:linear-gradient(90deg,#000 1%,rgba(0,0,0,.55) 15%,rgba(0,0,0,0) 36%),linear-gradient(0deg,#000 1.5%,rgba(0,0,0,.6) 15%,rgba(0,0,0,0) 40%)}',
    '#tv .pv{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;visibility:hidden}#tv .pv.on{visibility:visible}',
    '#tv .pv video{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;background:#000}',
    '#tv .pv i{position:absolute;left:0;top:0;right:0;bottom:0;background:#000;transition:opacity .3s linear}#tv .pv.on.ja i{opacity:0}',
    '#tv .tt>.pv::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(0,0,0,.88),rgba(0,0,0,.72) 26%,rgba(0,0,0,0) 58%),linear-gradient(0deg,rgba(0,0,0,.5),rgba(0,0,0,0) 34%)}',
    '#tv .foco-im .pv i{transition-duration:.12s}',
    /* destaque recolhido enquanto o foco esta no menu: so o logo e a linha de informacoes */
    '#tv .hero .sn,#tv .hero .aqui{overflow:hidden;opacity:0;max-height:0;margin:0;transition:opacity .2s linear,max-height .24s cubic-bezier(.2,.7,.3,1),margin .24s}#tv .hero.foco .sn{opacity:1;max-height:117px;margin-top:10px}#tv .hero.foco .aqui{opacity:1;max-height:104px}#tv .hero.foco.vendo .sn{opacity:0;max-height:0;margin:0}',
    /* troca de aba, como no video da Netflix: a pagina velha apaga, o logo novo surge no escuro, a imagem acende e a fileira de baixo vem por ultimo.
       "pre" deixa a pagina nova montada e quase invisivel por cima da velha, para a TV carregar tudo antes de comecar */
    '@keyframes tvacende{from{opacity:0}}#tv .pag.pre{opacity:.01;transition:none}#tv .pag.apaga{opacity:0;transition:opacity .18s ease-in}',
    '#tv .pag.pre,#tv .pag.entra,#tv .pag.sai,#tv .pre .hero,#tv .pre .amb,#tv .pre .hero .in,#tv .pre .lin~.lin,#tv .pre .lin:first-child h2,#tv .pre .lin:first-child .fc,#tv .pre .lin:first-child .ct,#tv .pre .gr,#tv .pre .bsc,#tv .entra .hero,#tv .entra .amb,#tv .entra .hero .in,#tv .entra .lin~.lin,#tv .entra .lin:first-child h2,#tv .entra .lin:first-child .fc,#tv .entra .lin:first-child .ct,#tv .entra .gr,#tv .entra .bsc{will-change:opacity}#tv .pag.entra{transition:none}',
    '#tv .entra .hero,#tv .entra .amb{animation:tvacende .32s ease-out .08s backwards}#tv .entra .hero .in{animation:tvacende .2s ease-out .04s backwards}#tv .entra .lin~.lin{animation:tvacende .26s ease-out .28s backwards}',
    '#tv .entra .lin:first-child h2,#tv .entra .lin:first-child .fc,#tv .entra .lin:first-child .ct,#tv .entra .gr,#tv .entra .bsc{animation:tvacende .3s ease-out .08s backwards}',
    '#tv .amb{position:absolute;left:0;top:0;width:1920px;height:1080px;background:center/cover no-repeat;opacity:.42}#tv .amb::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.5) 50%,#000 88%)}',
    '#tv .tt .cor .mt,#tv .tt .cab{transition:opacity .2s linear}#tv .tt.indo .some,#tv .tt.indo .jan,#tv .tt.indo .cl,#tv .tt.indo .idi{opacity:0!important}',
    '#tv .txt{position:absolute;left:80px;top:0;width:820px;transition:opacity .16s linear}#tv .tt.troca .txt{opacity:0}',
    '#tv .cab{position:absolute;left:0;top:52px;width:720px;height:158px;display:flex;align-items:flex-end}#tv .cab .lg{max-width:715px;max-height:158px}#tv .cab .nm{font-size:62px;line-height:68px;font-weight:800;max-height:136px;overflow:hidden}',
    '#tv .cor{position:absolute;left:0;top:230px;width:820px}',
    '#tv .cor .mt,#tv .mini .mt{margin:0;height:38px;line-height:38px;font-size:24px;font-weight:500;color:#bcbcbc;display:flex;align-items:center}#tv .mt .joia{width:30px;height:30px;margin-right:10px}#tv .mt .joia svg{width:30px;height:30px}',
    '#tv .qd{display:inline-block;height:34px;line-height:29px;border:2px solid #5a5a5a;border-radius:7px;padding:0 7px;margin-left:16px;font-size:23px;font-weight:700;color:#fff}',
    '#tv .cor .l2{display:flex;align-items:center;height:38px;font-size:22px;font-weight:500;color:#e5e5e5}#tv .cor .l2 .pf-idade{margin-right:14px}',
    '#tv .cor .ng{margin-top:22px;font-size:28px;line-height:39px;font-weight:700}#tv .cor .sn{margin-top:10px;color:#f0f0f0;font-size:29px;line-height:39px;max-height:117px;-webkit-line-clamp:3}',
    /* sinopse comprida: recebe o foco e abre inteira no lugar dos botoes */
    '#tv .snc{position:relative}#tv .snc::before{content:"";position:absolute;left:-20px;top:-10px;right:-20px;bottom:-10px;border:3px solid #fff;border-radius:14px;background:rgba(255,255,255,.14);opacity:0;transition:opacity .16s linear}#tv .snc.foco::before{opacity:1}#tv .snc .sn{position:relative}',
    '#tv .tt.lendo .snc::before{opacity:0}#tv .tt.lendo .snc .sn{display:block;max-height:702px}#tv .tt.lendo .pes,#tv .tt.lendo .jan,#tv .tt.lendo .cl{opacity:0}#tv .txt::before{content:"";position:absolute;left:-80px;top:0;width:1920px;height:1080px;background:linear-gradient(90deg,rgba(0,0,0,.8) 40%,rgba(0,0,0,.35) 75%);opacity:0;transition:opacity .2s linear}#tv .tt.lendo .txt::before{opacity:1}',
    '#tv .cor .pes{margin-top:13px;color:#a3a3a3;font-size:24px;line-height:38px}#tv .cor .pes div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tv .tt.nacol .pes{display:none}',
    /* botoes: janela de quatro, a lista corre por dentro */
    '#tv .jan{position:absolute;left:80px;top:0;width:900px;transition:opacity .16s linear}#tv .tt.troca .jan{opacity:1}',
    '#tv .jan .li,#tv .ics{position:absolute;left:0;transition:transform .24s cubic-bezier(.1,.6,.3,1),opacity .2s linear}',
    '#tv .li{width:562px;height:64px;margin-top:-32px;border-radius:32px;display:flex;align-items:center;padding-left:32px;font-size:28px;font-weight:500;color:#f0f0f0;white-space:nowrap}',
    '#tv .li>svg{width:38px;height:38px;margin-right:20px;flex:none}#tv .li.foco{background:#fff;color:#2a2a2a;font-weight:500}#tv .li .pg{left:auto;right:34px;bottom:29px;width:130px;background:rgba(128,128,128,.6)}',
    '#tv .ics{height:76px;margin-top:-38px;display:flex;align-items:center;left:14px}',
    '#tv .ic{position:relative;width:76px;height:76px;margin-right:12px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#f0f0f0}#tv .ic svg{width:40px;height:40px}',
    '#tv .ic.foco{background:#fff;color:#1a1a1a}#tv .ic u{display:none}#tv .ic.foco u{display:block;position:absolute;left:50%;bottom:92px;transform:translateX(-50%);background:#fff;color:#2a2a2a;border-radius:6px;padding:9px 26px;font-size:23px;line-height:36px;font-weight:500;text-decoration:none;white-space:nowrap}',
    '#tv .ic.foco u::after{content:"";position:absolute;left:50%;top:100%;margin-left:-9px;border:9px solid transparent;border-top-color:#fff}#tv .ic.sp{width:2px;height:34px;border-radius:0;background:#555;margin:0 14px 0 4px}',
    /* colecao: fica espiando embaixo e sobe quando recebe o foco */
    '#tv .cl{position:absolute;left:0;top:0;width:1920px;height:460px;transition:transform .3s cubic-bezier(.1,.6,.3,1),opacity .2s linear}',
    '#tv .cl h4{position:absolute;left:94px;top:-22px;margin:0;display:flex;align-items:center;font-size:29px;line-height:44px;font-weight:700;white-space:nowrap}#tv .cl h4 svg{width:42px;height:42px;margin-right:16px}',
    '#tv .cl .cp{position:absolute;left:0;top:34px;width:237px;height:355px;border-radius:12px;background:#222 center/cover no-repeat;overflow:hidden;transition:transform .24s cubic-bezier(.1,.6,.3,1)}#tv .cl .cp b{position:absolute;left:12px;right:12px;top:120px;text-align:center;font-size:26px;line-height:34px}',
    '#tv .cl .cp.foco::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;border:4px solid transparent;border-radius:12px}#tv .tt.nacol .cp.foco::after{border-color:#fff}#tv .cp.fora{filter:grayscale(1) brightness(.5)}',
    /* idioma e legendas */
    '#tv .idi{position:absolute;left:152px;top:372px;width:700px;height:700px;overflow:hidden;opacity:0;visibility:hidden;transform:translate3d(44px,0,0);transition:transform .25s cubic-bezier(.1,.6,.3,1),opacity .2s linear,visibility 0s .25s}#tv .idi>div{transition:transform .24s cubic-bezier(.1,.6,.3,1)}',
    '#tv .tt.noidi .idi{opacity:1;visibility:visible;transform:none;transition-delay:.1s,.1s,0s}#tv .idi h4{margin:0 0 14px;font-size:30px;line-height:60px;font-weight:700}#tv .idi .li{position:relative;margin:0;height:62px;width:542px;padding-left:34px}#tv .idi .li svg{margin-right:18px;width:36px;height:36px}#tv .idi h4+.li~h4{margin-top:30px}',
    '#tv .cor .some,#tv .jan,#tv .cl{will-change:transform}#tv .cor .some{transition:transform .22s cubic-bezier(.3,0,.7,1),opacity .18s linear}#tv .tt.noidi .some,#tv .tt.noidi .jan,#tv .tt.noidi .cl{opacity:0}#tv .tt.noidi .cor .some,#tv .tt.noidi .jan{transform:translate3d(-44px,0,0)}#tv .jan{transition:transform .22s cubic-bezier(.3,0,.7,1),opacity .18s linear}',
    /* entrada e saida das telas */
    '#tv .tela{transition:transform .26s cubic-bezier(.1,.6,.3,1),opacity .2s linear}#tv .tela.vem{opacity:0;transform:translate3d(44px,0,0)}#tv .tela.vem.volta{transform:translate3d(-44px,0,0)}#tv .tela.vai{opacity:0;transform:translate3d(-44px,0,0)}#tv .tela.vai.volta{transform:translate3d(44px,0,0)}',
    '#tv .tt.breu .txt,#tv .tt.breu .jan,#tv .tt.breu .cl,#tv .tt.breu .fun .fi{opacity:0}#tv .tt.breu{background:#000}',
    /* telas de duas colunas: episodios, titulos semelhantes e creditos */
    '#tv .mini{position:absolute;left:80px;top:0;width:560px}#tv .mini .cab{top:92px;width:505px;height:118px}#tv .mini .cab .lg{max-width:505px;max-height:118px}#tv .mini .cab .nm{font-size:44px;line-height:50px;max-height:100px}#tv .mini .mt{position:absolute;top:230px;left:0}#tv .mini .mt .pf-idade{margin-left:18px}',
    '#tv .mini .ics{left:-8px;top:333px}#tv .esq{position:absolute;left:80px;top:0;width:547px}#tv .esq .li{position:absolute;left:0;width:547px;transition:transform .24s cubic-bezier(.1,.6,.3,1),opacity .2s linear}#tv .esq .li span{flex:1;overflow:hidden;text-overflow:ellipsis}#tv .esq .li s{text-decoration:none;font-size:24px;padding:0 27px 0 12px}#tv .esq .li.sel{background:#6e6e6e;color:#fff}#tv .esq .li.foco{background:#fff!important;color:#2a2a2a!important}',
    '#tv .dcab{position:absolute;left:793px;top:80px;height:46px;display:flex;align-items:center;font-size:34px;font-weight:700;white-space:nowrap}#tv .dcab em{font-style:normal;color:#8c8c8c;margin:0 16px;font-size:26px}#tv .dcab small{font-size:23px;font-weight:500;margin-left:14px}',
    '#tv .cor2{position:absolute;left:795px;top:148px;width:1100px;transition:transform .27s cubic-bezier(.1,.6,.3,1)}#tv .qdr{position:absolute;left:787px;top:140px;width:458px;height:264px;border:4px solid #fff;border-radius:14px;transition:opacity .1s linear}',
    '#tv .it{position:absolute;left:0;width:1100px;transition:opacity .22s linear}#tv .it .th{position:absolute;left:0;top:0;width:442px;height:248px;border-radius:10px;background:#222 center/cover no-repeat;overflow:hidden}#tv .it .th .ne{position:absolute;left:18px;bottom:14px;font-size:26px;line-height:34px;font-weight:700;text-shadow:0 1px 6px #000}#tv .it .th .pg{bottom:6px;left:14px;right:14px}#tv .it .th.cg .ne{bottom:20px}',
    '#tv .it .th .deg{position:absolute;left:0;right:0;bottom:0;height:50%;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.7))}#tv .it .th .lg{position:absolute;left:18px;bottom:18px;max-width:230px;max-height:96px}#tv .it .th .nm{position:absolute;left:18px;right:18px;bottom:16px;font-size:30px;line-height:34px;font-weight:800;text-shadow:0 1px 6px #000}',
    '#tv .it .tx{position:absolute;left:482px;top:12px;width:590px}#tv .it h3{margin:0;font-size:29px;line-height:42px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tv .it .mt{margin:0;height:34px;line-height:34px;font-size:24px;font-weight:500;display:flex;align-items:center}#tv .it .mt .pf-idade,#tv .it .mt .pf-pv-cls{margin:0 14px}#tv .pf-pv-cls{border:2px solid #5a5a5a;border-radius:6px;padding:0 7px;line-height:28px;font-size:21px;font-weight:700}#tv .cor .pf-pv-cls{margin-right:14px}#tv .mini .pf-pv-cls{margin-left:18px}#tv .it .sn{margin-top:8px;font-size:25px;line-height:32px;max-height:128px;-webkit-line-clamp:4;color:#cfcfcf}#tv .it .du{margin-top:8px;font-size:24px;line-height:34px;color:#cfcfcf}',
    '#tv .it.antes{opacity:0}#tv .apagada .it{opacity:.5}#tv .apagada .it.antes{opacity:0}#tv .trocaL .it{opacity:0!important}#tv .apagada+.qdr{opacity:0}',
    '#tv .crd{position:absolute;left:790px;top:66px;width:1080px;font-size:27px;line-height:37px;font-weight:600;transition:transform .27s cubic-bezier(.1,.6,.3,1)}#tv .crd h5{margin:0 0 12px;font-size:26px;line-height:38px;font-weight:500;color:#d8d8d8}#tv .crd section{padding-bottom:34px}#tv .crd .pf-idade{min-width:58px;height:58px;line-height:58px;font-size:32px;margin:2px 0 12px}',
    /* busca: teclado e categorias na mesma coluna, que sobe quando o foco desce para as categorias */
    '#tv .gr>div{transition:transform .24s cubic-bezier(.1,.6,.3,1);will-change:transform}',
    '#tv .bsc{position:absolute;left:68px;top:0;width:440px;transition:transform .42s cubic-bezier(.1,.6,.3,1);will-change:transform}#tv .bsc.sobe{transform:translate3d(0,-348px,0)}',
    '#tv .tec{position:absolute;left:0;top:141px;width:402px;display:flex;flex-wrap:wrap;transition:opacity .3s linear}#tv .bsc.sobe .tec{opacity:.4}',
    '#tv .tec div{width:64px;height:62px;line-height:62px;margin:0 3px 3px 0;border-radius:5px;text-align:center;font-size:31px;font-weight:500;background:#2c2f34;color:#ececec}',
    '#tv .tec .lg2{width:198px}#tv .tec svg{width:38px;height:38px;margin:12px auto}#tv .tec .foco{box-shadow:inset 0 0 0 4px #fff}#tv .tec .bate{background:#fff;color:#000}',
    '#tv .sug{position:absolute;left:0;top:612px;width:440px;height:820px;overflow:hidden}#tv .sug>div{transition:transform .22s cubic-bezier(.1,.6,.3,1)}#tv .sug p{margin:0 0 4px;width:398px;height:62px;line-height:62px;padding:0 28px;border-radius:31px;font-size:29px;font-weight:600;color:#ececec;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tv .sug .sel{background:#6e6e6e;color:#fff}#tv .sug .foco{background:#fff;color:#2a2a2a}',
    '#tv .gr{position:absolute;left:560px;top:130px;width:1290px;height:950px;overflow:hidden;transition:opacity .35s linear}#tv .gr.apg{opacity:.34}#tv .gr.nada{opacity:0;transition-duration:.12s}#tv .gr.ja{transition:none}#tv .gr h2{margin:0 0 20px 8px;font-size:36px;line-height:54px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#tv .gr .cx{display:flex;flex-wrap:wrap;padding-left:4px}',
    '#tv .gr .cz{position:relative;width:294px;height:412px;margin:4px;border-radius:10px;background:#222 center/cover no-repeat;overflow:hidden}#tv .gr .cz b{position:absolute;left:14px;right:14px;top:150px;text-align:center;font-size:29px;line-height:38px}',
    '#tv .gr .cz.foco::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;border:5px solid #fff;border-radius:10px}',
    /* caixas */
    '#tv .veu{position:absolute;left:0;top:0;width:1920px;height:1080px;background:rgba(0,0,0,.78);z-index:8;display:flex;align-items:center;justify-content:center}',
    '#tv .cxa{width:720px;padding:52px 56px 46px;border-radius:18px;background:#1f1f1f;text-align:center}#tv .cxa h1{margin:0 0 32px;font-size:40px;line-height:50px;font-weight:700}',
    '#tv .cxa .bt{justify-content:center;margin:0 0 14px;padding:0 28px}',
    '#tv .avs{position:absolute;left:50%;bottom:70px;transform:translateX(-50%);z-index:9;background:#fff;color:#000;border-radius:10px;padding:18px 34px;font-size:27px;font-weight:600;white-space:nowrap}',
    '#tv .roda{position:absolute;left:924px;top:504px;width:72px;height:72px;border-radius:50%;border:5px solid transparent;border-top-color:#e50914;border-right-color:#e50914;animation:tvroda .8s linear infinite;z-index:7}',
    '@keyframes tvroda{to{transform:rotate(360deg)}}',
    /* pedidos */
    '#tv .ep{position:absolute;left:0;right:0;bottom:0;padding:64px 8px 16px;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.92) 62%);text-align:center;font-size:24px;line-height:30px;font-weight:600;color:#fff}',
    '#tv .abt{position:absolute;left:0;top:584px;display:flex}#tv .abt .bt{min-width:250px;justify-content:center}',
    '#tv .rec{position:absolute;left:0;top:420px;width:1920px;text-align:center}#tv .rec h1{margin:0 0 14px;font-size:44px;line-height:56px;font-weight:700}#tv .rec p{margin:0;color:#b3b3b3}',
    '#tv .pd .txt .cab{width:780px}#tv .pd .cor .sn{color:#f0f0f0;-webkit-line-clamp:4;max-height:156px}#tv .pd .cor .sn.curta{-webkit-line-clamp:3;max-height:117px}#tv .pd .pes.av{white-space:normal;color:#e5e5e5}#tv .pd .cor .ng{margin-top:26px}',
    '#tv .pd .jan .li{width:640px}#tv .pd .li s{margin-left:auto;padding:0 32px 0 20px;text-decoration:none;font-size:24px}#tv .pd .li.preso{color:#8f8f8f}#tv .pd .li.preso.foco{background:#6e6e6e;color:#fff}#tv .pd.nacol .jan{opacity:0}',
    '#tv .pdb{position:absolute;left:80px;top:962px;width:640px;height:72px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:#e50914;font-size:29px;font-weight:700}#tv .pdb svg{width:34px;height:34px;margin-right:14px}#tv .pdb.vazio{background:#333;color:#a8a8a8}#tv .pdb.foco{background:#fff;color:#000}',
    '#tv .pd .cl h4{left:80px}#tv .pd .cl .ep{font-size:22px}#tv .pd:not(.nacol) .cl{opacity:.5}',
    '#tv .pdg h1{position:absolute;left:68px;top:54px;margin:0;width:1780px;font-size:40px;line-height:52px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tv .pdg>.mt{position:absolute;left:68px;top:92px;width:1780px;color:#bcbcbc}#tv .pdg>.mt b{color:#fff}#tv .pdg .gr{left:60px;top:176px;width:1830px;height:904px}',
    '#tv .pdr{padding:26px 0 30px 8px;display:flex;align-items:center;color:#b3b3b3}#tv .pdr .bt{margin:0 0 0 28px;color:#fff}#tv .pdr .bt.foco{color:#000}#tv .pdr.so{display:block;padding-top:220px;text-align:center}#tv .pdr.so h3{margin:0 0 12px;font-size:42px;line-height:54px;color:#fff}#tv .pdr.so .bt{display:inline-flex;margin:34px 0 0}',
    /* conta */
    '#tv .cta h1{position:absolute;left:80px;top:92px;margin:0;font-size:56px;line-height:68px;font-weight:800}#tv .cta .dir{position:absolute;left:793px;top:104px;width:1050px;transition:opacity .16s linear}#tv .cta .dir.apg{opacity:.5}#tv .cta .dir h2{margin:0 0 34px;font-size:36px;line-height:48px;font-weight:700}#tv .cta .dir>p{margin:22px 34px;color:#a3a3a3;font-size:25px}',
    '#tv .opc{display:flex;align-items:center;min-height:124px;padding:0 34px;margin-bottom:14px;border-radius:14px;background:#1f1f1f}#tv .opc>div{flex:1}#tv .opc b{display:block;font-size:30px;line-height:40px;font-weight:600}#tv .opc small{display:block;font-size:24px;line-height:34px;color:#a8a8a8}#tv .opc u{text-decoration:none;font-size:26px;margin-left:24px;color:#d8d8d8;max-width:440px;text-align:right}#tv .opc.foco{background:#fff;color:#1a1a1a}#tv .opc.foco small,#tv .opc.foco u{color:#4a4a4a}',
    '#tv .chv{position:relative;width:76px;height:42px;border-radius:21px;background:#5a5a5a;flex:none}#tv .chv::after{content:"";position:absolute;left:5px;top:5px;width:32px;height:32px;border-radius:50%;background:#fff}#tv .chv.on{background:#e50914}#tv .chv.on::after{left:39px}#tv .opc .chv+u{width:130px}#tv .fot{width:76px;height:76px;border-radius:8px;background:#333 center/cover;flex:none}',
    '#tv .cxa>svg{width:84px;height:84px;margin:-10px auto 14px}#tv .cxa>p{margin:-18px 0 32px;color:#cfcfcf;line-height:38px}'
  ].join('');

  /* ---------- pecas ---------- */
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function url(id, tipo, tag, q) { return A.getUrl('Items/' + id + '/Images/' + tipo, Object.assign({ tag: tag, quality: 85 }, q)); }
  function fundo(u) { return u ? 'url("' + u + '")' : 'none'; }
  function cartaz(it) {
    if (it.pf) return it.pf.Poster ? U.img + 'w342' + it.pf.Poster : '';
    var t = it.ImageTags || {}, q = { maxWidth: 330 };
    if (it.Type === 'Episode' && it.SeriesPrimaryImageTag) return url(it.SeriesId, 'Primary', it.SeriesPrimaryImageTag, q);
    return t.Primary && it.Type !== 'Episode' ? url(it.Id, 'Primary', t.Primary, q) : '';
  }
  function cena(it, larg) {
    if (it.pf) return imgPed(it.pf, larg);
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
    if (it.Type === 'Episode') p.push('T' + (it.ParentIndexNumber || 1) + ':E' + (it.IndexNumber || 1) + (it.Name ? ': ' + esc(it.Name) : ''));
    else if (it.Type !== 'BoxSet') p.push(it.Type === 'Series' ? 'Série' : 'Filme');
    if (it.Type !== 'Episode' && s.Genres && s.Genres[0]) p.push(esc(X.nomeGen(s.Genres[0])));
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
    raiz = el('<div id="tv"><div class="corpo"></div><div class="menu"><div class="ops"></div><div class="marca"></div><div class="eu"></div><div class="prf"></div></div></div>');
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
    if (X.pedidos && !(window.PFCT && window.PFCT.infantil())) menu.push({ t: 'ped', n: 'Pedidos' });
    menuEl.querySelector('.ops').innerHTML = menu.map(function (m) { return '<div class="op">' + m.n + '</div>'; }).join('') + '<i class="pil ja"></i>';
    var f = menuEl.querySelector('.eu');
    if (eu.PrimaryImageTag) { f.style.backgroundImage = fundo(A.getUrl('Users/' + eu.Id + '/Images/Primary', { tag: eu.PrimaryImageTag, height: 120 })); f.textContent = ''; }
    else { f.style.backgroundImage = 'none'; f.textContent = (eu.Name || '?').charAt(0).toUpperCase(); }
    var m = menuEl.querySelector('.marca');
    if (CFG.logo) { m.style.backgroundImage = fundo(X.marca('logo')); m.textContent = ''; } else m.textContent = CFG.nome;
  }
  function pintarMenu() {
    var o = menuEl.querySelectorAll('.op'), a = mFoco > 0 ? mFoco - 1 : mSel, pil = menuEl.querySelector('.pil'), q = o[a];
    for (var i = 0; i < o.length; i++) o[i].classList.toggle('foco', mFoco === i + 1);
    raiz.classList.toggle('nomenu', mFoco > 0); raiz.classList.toggle('noperfil', mFoco === 0);
    raiz.classList.toggle('sem-menu', pilha.length > 1);
    if (q && q.offsetWidth) {
      pil.style.width = q.offsetWidth + 'px'; pil.style.transform = 'translate3d(' + q.offsetLeft + 'px,0,0)';
      if (pil.classList.contains('ja')) { pil.getBoundingClientRect(); pil.classList.remove('ja'); }
    }
    if (mFoco === 0) pintarPerfil();
  }
  /* parar na foto abre a caixinha do perfil, como na Netflix */
  var pFoco = 0;
  function itensPerfil() {
    var troca = window.PFCT && window.PFCT.temPerfis();
    return [{ n: troca && window.PFCT.nome() || (eu ? eu.Name : 'Perfil'), s: 'Trocar de perfil', faz: function () { if (troca) { window.PFCT.quem(); return; } abrirCaixa('Sair desta conta para entrar com outra?', [{ n: 'Cancelar' }, { n: 'Trocar de perfil', i: I.sair, faz: function () { A.logout().then(function () { location.hash = ''; location.reload(); }, function () { location.reload(); }); } }]); } },
      { n: previaLigada() ? 'Desligar as prévias' : 'Ligar as prévias', i: I.play, fica: true, faz: function () { try { localStorage.setItem('pf-tv-previa', previaLigada() ? 'nao' : 'sim'); } catch (e) { /* sem memoria */ } avisar(previaLigada() ? 'Prévias e início automático ligados.' : 'Prévias e início automático desligados.'); } },
      { n: 'Conta', i: I.ajuste, faz: abrirConta },
      { n: 'Fechar o ' + (CFG.nome || 'aplicativo'), i: I.sair, faz: caixaSair }];
  }
  function pintarPerfil() {
    var l = itensPerfil(), c = menuEl.querySelector('.prf'), f = menuEl.querySelector('.eu');
    pFoco = Math.max(0, Math.min(l.length - 1, pFoco));
    c.innerHTML = l.map(function (x, i) { return '<div' + (i === pFoco ? ' class="foco"' : '') + '>' + (i ? x.i + '<p>' + esc(x.n) + '</p>' : '<b>' + esc(f.textContent) + '</b><p>' + esc(x.n) + '<small>' + x.s + '</small></p>') + '</div>'; }).join('');
    c.querySelector('b').style.backgroundImage = f.style.backgroundImage;
  }
  /* ---------- pagina de fileiras ----------
     linhas: { t: titulo, l: itens, f: coluna } | { hero: it, f } */
  function novaPagina(linhas, mais) {
    var p = { linhas: linhas, r: 0, mais: mais, el: el('<div class="pag"><div class="mundo"></div></div>'), carregando: false };
    p.mundo = p.el.firstElementChild; return p;
  }
  function altura() { return PASSO; }
  function yDe(p, i) { var y = 0; for (var k = 0; k < i; k++) y += altura(p.linhas[k]); return y; }

  /* lugar de cada poster. Aberta: o escolhido (d = 0) fica escondido atras da moldura;
     indo para a direita ele entra pela borda direita dela, e o anterior sai pela esquerda */
  function xDe(l, j, aberta, saindo) {
    var d = j - l.f, n = l.top ? NW : 0, passo = PW + VAO + n, E = ESQ + n;
    if (!aberta || d < 0) return E + d * passo;
    if (!d) return saindo || n ? E : ESQ + FW - PW;
    return E + FW + VAO + 6 + n + (d - 1) * passo;
  }
  function lugar(c, x) { c.style.transform = 'translate3d(' + x + 'px,0,0)'; }
  function criarCt(l, j) {
    var it = l.l[j], u = cartaz(it), g = 'tvn' + (++nGrad);
    var c = el('<div class="ct ja">' + (l.top ? '<svg class="num" viewBox="0 0 100 142" preserveAspectRatio="none"><defs><linearGradient id="' + g + '" gradientUnits="userSpaceOnUse" x1="' + (j ? 63 : 18) + '" y1="0" x2="' + (j ? 103 : 128) + '" y2="0"><stop stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient></defs><path d="' + X.numeros[j] + '" stroke="url(#' + g + ')"/></svg>' : '') +
      '<div class="po">' + (u ? '' : '<b>' + esc(nome(it)) + '</b>') + barra(pct(it)) + (it.pf && estadoPed(it) ? '<span class="ep">' + estadoPed(it) + '</span>' : '') + '</div></div>');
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
       lugar(c, xDe(l, j, aberta, anda && sent < 0));
    });
    Object.keys(l.cts).forEach(function (k) { if (+k < de - 2 || +k > ate + 3) { l.cts[k].remove(); delete l.cts[k]; } });
    l.ant = l.f; l.aberta = aberta;
  }
  function htmlBts(l, foco) {
    return '<div class="bts">' + l.bts.map(function (b, i) { return '<div class="bt' + (foco && i === l.f ? ' foco' : '') + (i ? '' : ' pri') + '">' + b.i + '<span>' + esc(b.n) + '</span>' + barra(b.p) + '</div>'; }).join('') + '</div>';
  }
  function criarLinha(p, i) {
    var l = p.linhas[i];
    l.el = el('<div class="lin' + (l.top ? ' dez' : '') + '"></div>'); l.cts = null; l.ant = null; l.aberta = null; l.fc = null; l.fk = null;
    l.el.style.transform = 'translate3d(0,' + yDe(p, i) + 'px,0)';
    if (l.hero) {
      var h = l.hero, lg = logo(h);
      l.el.innerHTML = '<div class="amb fundo"></div><div class="hero"><div class="in">' + (lg ? '<img class="lg" src="' + esc(lg) + '">' : '<div class="nm">' + esc(nome(h)) + '</div>') +
        '<div class="mt">' + linhaInfo({ it: h }, h) + '</div><div class="sn">' + esc(h.Overview || '') + '</div><div class="aqui"></div></div></div>';
      l.el.firstElementChild.style.backgroundImage = fundo(cena(h, 24)); l.el.children[1].style.backgroundImage = fundo(cena(h, 1784));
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
        if (i > p.r && l.aberta && p.vivo) l.fecha = setTimeout(function () { if (l.el && p.linhas.indexOf(l) > p.r) fecharFila(l); }, 290);
        else if (i <= p.r) { pintarFila(l, true); pintarFoco(p, l, ativa, noMenu); if (l.bot) pintarBots(l, ativa && !noMenu); if (l.traz && ativa && l.f > l.l.length - 7) l.traz(p); }
        else fecharFila(l);
      }
      else {
        l.el.querySelector('.aqui').innerHTML = htmlBts(l, ativa && !noMenu);
        var h = l.el.querySelector('.hero'); if (h) h.classList.toggle('foco', ativa && !noMenu);
      }
    });
    p.vivo = true; previaDaFila(p, noMenu);
    if (p.mais && !p.carregando && p.r >= p.linhas.length - 3) carregarMais(p);
  }
  /* parado num cartao, comeca a previa dentro dele; no destaque tambem */
  function previaDaFila(p, noMenu) {
    var l = p.linhas[p.r], it = l && (l.l ? l.l[l.f] : l.hero), k = p.r + ':' + (it && it.Id);
    if (P() !== p || noMenu || !it || it.pf) return pararPrevia();
    if (pv && pv.k === k) return;
    var h = l.hero && l.el.querySelector('.hero');
    previa(h || l.fc && l.fc.firstElementChild, it, 1500, h && function (on) { h.classList.toggle('vendo', on); }); if (pv) pv.k = k;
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
  /* troca de cartao: a imagem nova cruza com a antiga, sem sair do lugar; o nome e os selos antigos apagam, depois entram os novos;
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
      c.classList.toggle('ja', primeira); c.style.backgroundImage = fundo(u); c.classList.add('on'); cs[v].classList.remove('on');
    }
    var im = pre[u];
    if (u && im && im.complete && im.naturalWidth) entrar();
    else if (u) { im = new Image(); im.onload = entrar; im.src = u; pre[u] = im; }
    else { cs[v].classList.remove('on'); }
    tx.className = 'tx ja' + (pr ? ' pgs' : ''); d2.className = 'ds ja'; d2.style.transform = primeira ? 'none' : 'translate3d(' + 16 * dir + 'px,0,0)';
    tx.innerHTML = (lg ? '<img class="lg" src="' + esc(lg) + '">' : '<div class="nm">' + esc(nome(it)) + '</div>') + '<div class="selos"></div>' + barra(pr);
    var mt = d2.querySelector('.mt'), sn = d2.querySelector('.sn'), sl = tx.querySelector('.selos');
    mt.innerHTML = it.pf ? infoPed(it) : linhaInfo({ it: it }, it); sn.textContent = it.Overview || '';
    var ss = [];
    if (it.pf && estadoPed(it)) ss.push(estadoPed(it));
    if (X.foraDoAr(it.Id)) ss.push('Indisponível agora');
    function selos() { sl.innerHTML = ss.map(function (s) { return '<span>' + (it.pf ? '' : '<i></i>') + esc(s) + '</span>'; }).join(''); }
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
      if (it.pf) {
        /* a sinopse vem do servidor de pedidos: so para quem parou no cartao */
        if (!l.bot) tFoco = setTimeout(function () { ficha(it.pf).then(function (f) { if (vale()) { mt.innerHTML = infoPed(it, f); sn.textContent = f.Sinopse || ''; } }).catch(function () {}); }, 260);
        return;
      }
      X.buscarDados(it.Id).then(function (d) {
        if (!vale()) return;
        mt.innerHTML = linhaInfo(d, it); sn.textContent = d.it.Overview || (d.serie && d.serie.Overview) || '';
      }).catch(function () {});
      X.textoSelo(it).then(function (s) { if (s && vale()) { ss.unshift(s); selos(); } }).catch(function () {});
    }, 60);
  }
  /* ---------- paginas ---------- */
  /* corte: troca seca. lado: a tela velha sai para a esquerda apagando e a nova entra da direita. volta: o contrario. some: so acende */
  function mostrarPagina(p, anim) {
    pararPrevia();
    var velha = pagEl.lastElementChild, desliza = anim === 'lado' || anim === 'volta', cruza = anim === 'menu' && velha && velha !== p.el;
    if (cruza) while (pagEl.firstElementChild !== velha) pagEl.firstElementChild.remove();
    else if (!desliza || !velha || velha === p.el) pagEl.innerHTML = '';
    else {
      while (pagEl.firstElementChild !== velha) pagEl.firstElementChild.remove();
      velha.classList.add('tela'); velha.classList.toggle('volta', anim === 'volta'); velha.getBoundingClientRect(); velha.classList.add('vai');
      setTimeout(function () { if (P().el !== velha) velha.remove(); }, 280);
    }
    p.el.classList.remove('tela', 'vem', 'vai', 'volta', 'apaga', 'entra', 'pre', 'sai'); if (cruza) { p.el.classList.add('pre'); velha.classList.add('sai'); }
    if (desliza || anim === 'some') { p.el.classList.add('tela', 'vem'); p.el.classList.toggle('volta', anim === 'volta'); if (anim === 'some') p.el.style.transform = 'none'; }
    pagEl.appendChild(p.el); p.vivo = false; p.linhas.forEach(function (l) { l.fk = null; }); pintarMenu(); pintar(p); if (p.reaparecer) p.reaparecer();
    if (desliza || anim === 'some') {
      p.el.getBoundingClientRect();
      setTimeout(function () { p.el.classList.remove('vem'); setTimeout(function () { if (!p.el.classList.contains('vai')) { p.el.classList.remove('tela', 'volta'); p.el.style.transform = ''; } }, 320); }, desliza ? 90 : 20);
    }
    if (anim === 'menu') cruzar(p, cruza ? velha : null);
    var h = p.linhas[p.r + 1]; if (h && h.l) adiantar(h.l[h.f]);
  }
  function cruzar(p, velha) {
    function vai() {
      if (P() !== p) return;
      p.el.classList.remove('pre'); p.el.classList.add('entra'); if (velha) velha.classList.add('apaga');
      /* conta a partir do quadro ja desenhado: se a TV atrasar, a velha nao some antes de apagar */
      requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(function () { if (velha && velha.parentNode && P().el !== velha) velha.remove(); }, 230); }); });
      setTimeout(function () { p.el.classList.remove('entra'); }, 700);
    }
    if (!velha) return vai();
    /* espera a TV acabar de desenhar a pagina nova: dois quadros seguidos no tempo certo, ou 12 no maximo */
    var n = 0, bons = 0, antes = 0;
    requestAnimationFrame(function olha(ag) {
      bons = antes && ag - antes < 25 ? bons + 1 : 0; antes = ag;
      if (++n > 12 || (n > 3 && bons > 1)) vai(); else requestAnimationFrame(olha);
    });
  }
  function roda(liga) { var r = raiz.querySelector('.roda'); if (liga && !r) raiz.appendChild(el('<div class="roda"></div>')); if (!liga && r) r.remove(); }
  function abrir(p, anim) { p.modo = anim; pilha.push(p); mostrarPagina(p, anim); }
  function voltar() { var s = P(); if (s.antesDeVoltar && s.antesDeVoltar()) return; pilha.pop(); if (s.sair) s.sair(); mostrarPagina(P(), s.modo === 'lado' ? 'volta' : 'some'); }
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

  /* parar num nome do menu ja abre a pagina embaixo, com o foco ainda no menu; a pagina velha fica ate a nova estar pronta */
  var vezMenu = 0, tMenu = 0, abrindo = false, querEntrar = false;
  /* espera a imagem do destaque (no maximo 0,8 s), para a pagina nao abrir vazia */
  function imagemPronta(h) {
    var u = h && cena(h, 1784); if (!u) return Promise.resolve();
    return new Promise(function (r) { var im = new Image(); setTimeout(r, 800); im.onerror = r; im.onload = function () { if (im.decode) im.decode().then(r, r); else r(); }; im.src = u; });
  }
  function montarPagina(m) { return Promise.resolve(m.t === 'busca' ? pagBusca() : m.t === 'inicio' ? pagInicio() : m.t === 'bib' ? pagBib(m) : m.t === 'ped' ? pagPedidos() : pagMeu()); }
  /* com a tela inicial ja aberta, deixa as outras paginas do menu prontas, uma por vez */
  var fazendo = {};
  async function preparar() {
    var de = usuarioDe, g = guardadas;
    for (var i = 0; i < menu.length; i++) {
      var m = menu[i], ch = m.t + (m.id || '');
      if (m.t === 'meu' || m.t === 'ped' || m.t === 'inicio' || g[ch]) continue;
      await new Promise(function (r) { setTimeout(r, 400); });
      if (usuarioDe !== de || !ligada()) return;
      try { fazendo[ch] = montarPagina(m); var p = await fazendo[ch]; if (usuarioDe !== de) return; if (p && !g[ch]) g[ch] = { p: p, em: Date.now() }; await imagemPronta(p && p.linhas[0] && p.linhas[0].hero); }
      catch (e) { console.warn('[pobreflix] tv, preparar', e); }
      finally { delete fazendo[ch]; }
    }
  }
  async function irMenu(i, manter) {
    var m = menu[i], ch = m.t + (m.id || ''), v = ++vezMenu;
    clearTimeout(tMenu); mSel = i; querEntrar = false; pintarMenu();
    var g = guardadas[ch], p = g && Date.now() - g.em < 15 * 60e3 ? g.p : null;
    if (!p) {
      abrindo = true; pararPrevia();
      var tr = setTimeout(function () { if (v === vezMenu) roda(true); }, pilha.length ? 700 : 0);
      try { p = await (fazendo[ch] || montarPagina(m)); }
      catch (e) { console.warn('[pobreflix] tv, pagina', e); if (v === vezMenu) avisar('Não foi possível carregar. Tente de novo.'); }
      clearTimeout(tr);
      if (p && m.t !== 'meu' && m.t !== 'ped') guardadas[ch] = { p: p, em: Date.now() };
    }
    if (v === vezMenu && p && p.linhas[0]) { abrindo = true; await imagemPronta(p.linhas[0].hero); }
    if (v !== vezMenu) return;
    abrindo = false; roda(false);
    if (!p) return;
    if (!manter || querEntrar) mFoco = -1;
    p.r = p.comeca || 0; p.comeca = 0; pilha = [p]; mostrarPagina(p, 'menu');
  }
  function entrarPagina() {
    var i = mFoco - 1; clearTimeout(tMenu);
    if (i !== mSel || !P()) return irMenu(i);
    if (abrindo) { querEntrar = true; return; }
    mFoco = -1; pintarMenu(); pintar();
  }
  /* ---------- pagina do titulo ---------- */
  /* ---------- previa: um trecho do proprio video, com som, so quando a TV toca o arquivo direto ---------- */
  /* indoTocar: abrindo um video de verdade; muitas TVs so tocam um de cada vez */
  var pv = null, vezPv = 0, indoTocar = 0, fontesPv = {}, pontoPv = {};
  var HEVC = !!document.createElement('video').canPlayType('video/mp4; codecs="hvc1.1.6.L120.B0"');
  function previaLigada() { try { return localStorage.getItem('pf-tv-previa') !== 'nao'; } catch (e) { return true; } }
  /* leva o volume ate o alvo aos poucos */
  function somPrevia(v, alvo, ms) {
    clearInterval(v.pfSom); var de = v.volume, t0 = Date.now();
    v.pfSom = setInterval(function () { var p = Math.min(1, (Date.now() - t0) / ms); v.volume = de + (alvo - de) * p; if (p === 1) clearInterval(v.pfSom); }, 30);
  }
  /* comeca muda, que toda TV aceita; o som entra com a imagem ja na tela. Se o aparelho recusar, segue muda */
  function soltarSom(v) {
    /* a recusa chega como uma pausa logo depois de ligar o som */
    function recusou() { clearInterval(v.pfSom); v.onpause = null; if (!v.isConnected || !v.getAttribute('src')) return; v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    v.onpause = recusou; setTimeout(function () { v.onpause = null; }, 1500);
    v.volume = 0; v.muted = false; somPrevia(v, .8, 700);
  }
  function pararPrevia() {
    vezPv++;
    if (!pv) return;
    var a = pv; pv = null; clearTimeout(a.t); clearTimeout(a.t2);
    if (a.v && a.v.currentTime) pontoPv[a.id] = a.v.currentTime;
    function solta() { if (a.v) { a.v.onpause = null; clearInterval(a.v.pfSom); try { a.v.pause(); a.v.removeAttribute('src'); a.v.load(); } catch (e) { /* ja parado */ } } if (a.el) a.el.remove(); }
    /* o som some em 0,15 s em vez de cortar seco; ao abrir um video de verdade solta na hora, que a TV so toca um */
    if (a.v && !a.v.muted && a.v.volume && Date.now() >= indoTocar && ligada() && !document.hidden) { a.el.classList.remove('on'); somPrevia(a.v, 0, 150); setTimeout(solta, 170); } else solta();
    if (a.ver) a.ver(false);
  }
  /* o arquivo que serve: H.264 (ou H.265, se a TV souber) ate 1080p, que toca sem o servidor converter nada */
  async function fontePrevia(it) {
    if (fontesPv[it.Id]) return fontesPv[it.Id];
    var alvo = it, ix;
    if (it.Type === 'BoxSet') { var sg = it.pfSaga || await X.sagaDe(it); if (!sg) return null; alvo = { Id: sg.filmes[0][0], Type: 'Movie' }; }
    if (it.Type === 'Series') {
      ix = await lista('Shows/NextUp', { seriesId: it.Id, limit: 1, enableResumable: true });
      if (!ix.length) ix = await lista('Shows/' + it.Id + '/Episodes', { limit: 1 });
      if (!ix.length) return null; alvo = ix[0];
    }
    await X.conferirIds([alvo.Id]);
    if (X.foraDoAr(alvo.Id)) return null;
    var t = await A.getJSON(A.getUrl('Users/' + uid() + '/Items/' + alvo.Id)), r = null;
    (t.MediaSources || []).forEach(function (m) {
      var v = (m.MediaStreams || []).filter(function (s) { return s.Type === 'Video'; })[0];
      if (!v || v.Codec !== 'h264' && !(v.Codec === 'hevc' && HEVC) || v.BitDepth > 8 || v.Height > 1100 || m.Bitrate > 25e6 || !/mp4|mkv|mov|m4v/.test(m.Container || '')) return;
      if (!r || m.Bitrate < r.b) r = { b: m.Bitrate, u: A.getUrl('Videos/' + alvo.Id + '/stream.' + (/mkv/.test(m.Container) ? 'mkv' : 'mp4'), { static: true, mediaSourceId: m.Id }), d: (m.RunTimeTicks || t.RunTimeTicks || 0) / 1e7,
        som: Math.max(0, (m.MediaStreams || []).filter(function (s) { return s.Type === 'Audio' && !s.IsExternal; }).findIndex(function (s) { return s.Index === m.DefaultAudioStreamIndex; })) };
    });
    if (r) fontesPv[it.Id] = r;
    return r;
  }
  function previa(casa, it, espera, ver) {
    pararPrevia();
    if (!previaLigada() || !casa || Date.now() < indoTocar) return;
    var v = vezPv, a = pv = { id: it.Id, ver: null };
    a.t = setTimeout(async function () {
      var f = await semErro(fontePrevia(it));
      if (v !== vezPv || !f || f.d < 120 || !ligada() || document.hidden) return;
      a.el = el('<div class="pv"><video muted playsinline preload="auto"></video><i></i></div>'); a.v = a.el.firstElementChild; a.v.muted = true;
      casa.insertBefore(a.el, casa.querySelector('.deg,.in,.txt'));
      var ini = pontoPv[it.Id] || Math.min(900, f.d * .16), foi = false;
      a.v.addEventListener('timeupdate', function () {
        if (foi || v !== vezPv || a.v.currentTime < ini + .05) return; foi = true;
        a.ver = ver; a.el.classList.add('on'); if (ver) ver(true); soltarSom(a.v);
        a.t2 = setTimeout(function () { if (v === vezPv) a.el.classList.add('ja'); }, casa.classList.contains('foco-im') ? 60 : 300);
        a.t = setTimeout(function () { if (v === vezPv) { a.el.classList.remove('ja'); if (!a.v.muted) somPrevia(a.v, 0, 300); a.t = setTimeout(function () { if (v === vezPv) pararPrevia(); }, 320); } }, 75e3);
      });
      a.v.addEventListener('error', function () { if (v === vezPv) pararPrevia(); });
      a.v.addEventListener('loadedmetadata', function () {
        /* o idioma que a conta usa, quando o aparelho deixa escolher a faixa */
        var fx = a.v.audioTracks; if (fx && fx.length > f.som && !fx[f.som].enabled) for (var i = 0; i < fx.length; i++) fx[i].enabled = i === f.som;
        a.v.currentTime = ini;
      });
      a.v.src = f.u; var pr = a.v.play(); if (pr && pr.catch) pr.catch(function () {});
    }, espera);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pararPrevia(); });

  /* ---------- pecas das paginas de titulo ---------- */
  function htmlLogo(t) { var g = logo(t); return '<div class="cab">' + (g ? '<img class="lg" src="' + esc(g) + '">' : '<div class="nm">' + esc(nome(t)) + '</div>') + '</div>'; }
  function tamanho(t) {
    if (t.Type === 'BoxSet') { var n = t.pfSaga ? t.pfSaga.filmes.length : t.ChildCount || 0; return n + (n === 1 ? ' filme' : ' filmes'); }
    if (t.Type === 'Series') return t.ChildCount ? t.ChildCount + (t.ChildCount > 1 ? ' temporadas' : ' temporada') : '';
    return t.RunTimeTicks ? X.duracao(t.RunTimeTicks) : '';
  }
  function pontos(l) { return l.filter(Boolean).join('<em>•</em>'); }
  function textoIdade(r) {
    var m = String(r || '').match(/(?:^|[-\s])(L|AL|10|12|14|16|18)$/i); if (!m) return '';
    return /L$/i.test(m[1]) ? 'Livre para todos os públicos' : 'Não recomendado para menores de ' + m[1] + ' anos';
  }
  function qualidade(f) {
    var s = f && f.MediaStreams || [], v = s.filter(function (x) { return x.Type === 'Video'; })[0], a = s.filter(function (x) { return x.Type === 'Audio'; }), q = [];
    if (!v) return '';
    if (v.Height > 1200 || v.Width > 2600) q.push('4K'); else if (v.Height >= 700 || v.Width >= 1260) q.push('HD');
    if (v.VideoRange === 'HDR') q.push('HDR');
    if (a.some(function (x) { return /atmos/i.test((x.Profile || '') + (x.DisplayTitle || '')); })) q.push('Atmos'); else if (a.some(function (x) { return x.Channels >= 6; })) q.push('5.1');
    return q.map(function (x) { return '<span class="qd">' + x + '</span>'; }).join('');
  }
  function voto(t) { var u = t.UserData || {}; return u.Likes == null ? '' : u.Likes ? 'gostei' : 'nao'; }
  async function votar(t, qual) {
    var u = t.UserData = t.UserData || {}, r = A.getUrl('Users/' + uid() + '/Items/' + t.Id + '/Rating', qual === voto(t) ? {} : { likes: qual !== 'nao' });
    if (qual === voto(t)) { await A.ajax({ type: 'DELETE', url: r }); u.Likes = null; return; }
    await A.ajax({ type: 'POST', url: r });
    u.Likes = qual !== 'nao';
  }
  async function guardar(t) {
    var u = t.UserData = t.UserData || {}, on = !u.IsFavorite;
    await A.ajax({ type: on ? 'POST' : 'DELETE', url: A.getUrl('Users/' + uid() + '/FavoriteItems/' + t.Id) }); u.IsFavorite = on; delete guardadas.meu;
  }
  function listaIcones(t, comLista) {
    var v = voto(t), l = [['nao', 'Não é para mim', I.nao, I.naoC], ['gostei', 'Gostei', I.gostei, I.gosteiC]].map(function (x) {
      return { n: v === x[0] ? 'Avaliado' : x[1], i: v === x[0] ? x[3] : x[2], faz: function () { return votar(t, x[0]); } };
    });
    if (comLista) l.unshift({ n: t.UserData && t.UserData.IsFavorite ? 'Remover da Minha lista' : 'Adicionar à Minha lista', i: t.UserData && t.UserData.IsFavorite ? I.ok : I.mais, faz: function () { return guardar(t); } });
    return l;
  }
  function htmlIcones(l, foco, comLista) { return l.map(function (x, i) { return '<div class="ic' + (i === foco ? ' foco' : '') + '">' + x.i + '<u>' + esc(x.n) + '</u></div>' + (comLista && !i ? '<div class="ic sp"></div>' : ''); }).join(''); }
  function joia(t) { var v = voto(t); return v ? '<span class="joia">' + (v === 'nao' ? I.naoC : I.gosteiC) + '</span>' : ''; }
  function rodar(f) { var r = f(); return Promise.resolve(r).catch(function (e) { console.warn('[pobreflix] tv, botao', e); avisar('Não deu certo. Tente de novo.'); }); }

  /* tudo o que a pagina de um titulo mostra */
  async function carregarTitulo(it) {
    var id = it.Id, saga = it.pfSaga, r = await Promise.all([A.getJSON(A.getUrl('Users/' + uid() + '/Items/' + id)),
      it.Type === 'Series' ? semErro(lista('Shows/NextUp', { seriesId: id, limit: 1, enableResumable: true })) : null,
      it.Type === 'BoxSet' && !saga ? semErro(X.sagaDe(it)) : null, semErro(X.textoSelo(it))]);
    var t = r[0], ep = r[1] && r[1][0] || null, f = t.MediaSources && t.MediaSources[0] || null;
    if (saga || r[2]) t.pfSaga = saga || r[2];
    if (t.Type === 'Series') {
      if (!ep) { var e1 = await semErro(lista('Shows/' + id + '/Episodes', { limit: 1 })); ep = e1 && e1[0] || null; }
      if (ep) { var d = await semErro(A.getJSON(A.getUrl('Users/' + uid() + '/Items/' + ep.Id))); f = d && d.MediaSources && d.MediaSources[0] || null; }
    }
    return { t: t, ep: ep, fonte: f, selo: r[3] || '' };
  }

  /* ---------- pagina do titulo ----------
     a tela corta para o preto enquanto carrega; depois entra o texto e, por ultimo, a imagem */
  async function abrirTitulo(it, op) {
    if (it.pf) { var lp = P().linhas[P().r]; return abrirPedir(it, lp && lp.ped ? [] : lp && lp.l, lp); }
    if (ocupado) return;
    var t = it;
    if (it.Type === 'Episode' && it.SeriesId) {
      ocupado = true;
      try { t = await A.getJSON(A.getUrl('Users/' + uid() + '/Items/' + it.SeriesId)); } catch (e) { avisar('Não foi possível abrir este título.'); return; } finally { ocupado = false; }
    }
    var p = pagTitulo(t, op || {}); abrir(p, 'corte');
    p.comecar();
  }
  function pagTitulo(t0, op) {
    var p = { linhas: [], titulo: true, k: 1, c: 0, top: 0, zona: 'bts', d: { t: t0, ep: null, fonte: null, selo: '' }, col: null, rows: [], pronta: false,
      el: el('<div class="pag tt breu"><div class="fun"><div class="fi"></div><div class="fi"></div></div><div class="txt"></div><div class="jan"></div><div class="cl"></div><div class="idi"><div></div></div></div>') };
    var q = function (s) { return p.el.querySelector(s); }, txt = q('.txt'), jan = q('.jan'), cl = q('.cl'), idi = q('.idi'), fi = p.el.querySelectorAll('.fi'), fa = 0, fim = 430, tTroca = null, tAuto = 0, vez = 0, colDe = null;

    function imagem() {
      var u = cena(p.d.t, 1280), im = new Image(), v = ++vez, n = 1 - fa;
      if (!u) { fi[fa].classList.remove('on'); return; }
      im.onload = function () { if (v !== vez) return; fi[n].style.backgroundImage = fundo(u); fi[n].classList.add('on'); fi[fa].classList.remove('on'); fa = n; };
      im.src = u;
    }
    function texto() {
      var t = p.d.t, pes = [['Actor', 'Elenco', 3], ['Director', 'Direção', 2], ['Creator', 'Criação', 2]].map(function (x) { var l = X.pessoas(t, x[0], x[2]); return l.length ? '<div>' + x[1] + ': ' + esc(l.join(', ')) + '</div>' : ''; });
      var id = t.OfficialRating ? X.seloIdade(t.OfficialRating) : '';
      txt.innerHTML = htmlLogo(t) + '<div class="cor"><div class="mt"></div><div class="some">' + (id ? '<div class="l2">' + id + '<span>' + textoIdade(t.OfficialRating) + '</span></div>' : '') +
        (p.d.selo ? '<div class="ng">' + esc(p.d.selo) + '</div>' : '') + (t.Overview ? '<div class="snc"><div class="sn">' + esc(t.Overview) + '</div></div>' : '') + '<div class="pes">' + pes.join('') + '</div></div></div>';
      meta();
    }
    function meta() {
      var t = p.d.t, m = txt.querySelector('.mt'); if (!m) return;
      m.innerHTML = p.zona === 'idi' ? pontos([t.ProductionYear, tamanho(t)]) + (t.OfficialRating ? '<span style="margin-left:18px">' + X.seloIdade(t.OfficialRating) + '</span>' : '')
        : joia(t) + pontos([t.ProductionYear, t.Genres && t.Genres[0] ? esc(X.nomeGen(t.Genres[0])) : '', tamanho(t)]) + qualidade(p.d.fonte);
    }
    function montar() {
      var t = p.d.t, ep = p.d.ep, r = [], u = t.UserData || {};
      if (t.Type !== 'BoxSet') r.push({ ics: listaIcones(t) }); else r.push({ ics: [] });
      if (t.Type === 'Series') {
        r.push({ n: ep ? 'Temporada ' + ep.ParentIndexNumber + ':E' + ep.IndexNumber : 'Assistir', i: I.play, p: ep && pct(ep), faz: function () { return tocar(t); } });
        r.push({ n: 'Mais episódios', i: I.eps, faz: function () { return abrirEpisodios(p.d.t, p.d.ep, p); } });
      } else {
        var pp = pct(t);
        r.push({ n: pp ? 'Retomar' : 'Assistir', i: I.play, p: pp, faz: function () { return tocar(t); } });
        if (pp) r.push({ n: 'Assistir do início', i: I.inicio, faz: function () { return doInicio(t); } });
      }
      if (t.Type !== 'BoxSet' && !op.semelhante) r.push({ n: 'Títulos semelhantes', i: I.quatro, faz: function () { return abrirSemelhantes(p.d.t); } });
      if (p.d.fonte && window.PobreflixPlayer && window.PobreflixPlayer.rotulos) r.push({ n: 'Idioma e legendas', i: I.fala, faz: abrirIdioma });
      r.push({ n: p.mexendo || (u.IsFavorite ? 'Remover da Minha lista' : 'Adicionar à Minha lista'), i: u.IsFavorite ? I.ok : I.mais, faz: async function () {
        if (p.mexendo) return;
        p.mexendo = u.IsFavorite ? 'Removendo…' : 'Adicionando…'; montar(); p.pintar();
        try { await guardar(t); } finally { p.mexendo = ''; montar(); p.pintar(); }
      } });
      if (t.Type !== 'BoxSet') r.push({ n: 'Créditos e mais informações', i: I.creditos, faz: function () { return abrirCreditos(p.d.t); } });
      p.rows = r; p.k = Math.min(p.k, r.length - 1);
    }
    /* a sinopse passou das tres linhas? */
    function cabeMais() { var s = txt.querySelector('.sn'); return !!s && s.scrollHeight > s.clientHeight + 4; }
    function ler(on) { p.lendo = on; var s = txt.querySelector('.sn'); if (s) s.scrollTop = 0; p.pintar(); }
    function teclaSinopse(k) {
      var s = txt.querySelector('.sn');
      if (k === 'play') { p.lendo = false; tocar(p.d.t); }
      else if (k === 'ok') ler(!p.lendo);
      else if (p.lendo) { if (k === 'baixo') s.scrollTop += 117; else if (k === 'cima') s.scrollTop -= 117; }
      else if (k === 'baixo') { p.zona = 'bts'; p.pintar(); }
      return true;
    }
    function yLi(i) { return i ? 83 + 69 * (i - 1) : 0; }
    p.pintar = function () {
      var n = p.rows.length, naCol = p.zona === 'col', sem = !p.rows[0] || !p.rows[0].ics.length;
      p.el.classList.toggle('nacol', naCol); p.el.classList.toggle('noidi', p.zona === 'idi'); p.el.classList.toggle('temcol', !!p.col);
      var cor = txt.querySelector('.cor'); if (cor && p.zona !== 'idi' && !p.lendo) fim = 230 + cor.offsetHeight;
      p.el.classList.toggle('lendo', !!p.lendo);
      if (p.zona === 'sin' && !p.lendo && !cabeMais()) p.zona = 'bts';
      var snc = txt.querySelector('.snc'); if (snc) snc.classList.toggle('foco', p.zona === 'sin');
      /* a lista so anda quando o foco chega perto da borda da janela de quatro */
      if (p.k > p.top + 2) p.top = p.k - 2; else if (p.k < p.top + 1) p.top = p.k - 1;
      p.top = Math.max(0, Math.min(p.top, Math.max(0, n - 4)));
      if (sem && p.top < 1) p.top = n > 4 ? Math.max(p.top, 1) : 0;
      var base = fim + 52 - (p.top ? yLi(p.top) - 35 : sem ? 48 : 0), h = [];
      while (jan.children.length > n) jan.lastChild.remove();
      p.rows.forEach(function (r, i) {
        var e = jan.children[i], novo = !e, f = p.zona === 'bts' && i === p.k;
        if (novo) { e = document.createElement('div'); jan.appendChild(e); }
        var html = r.ics ? htmlIcones(r.ics, f ? p.c : -1) : r.i + '<span>' + esc(r.n) + '</span>' + barra(r.p);
        e.className = (r.ics ? 'ics' : 'li') + (f ? ' foco' : '');
        if (e._h !== html) { e.innerHTML = html; e._h = html; }
        var fora = i < p.top || i > p.top + (naCol ? 1 : 3);
        e.style.opacity = fora ? 0 : i === p.top && p.top > 0 || i === p.top + 3 && i < n - 1 ? .5 : 1;
        e.style.transform = 'translate3d(0,' + (base + yLi(i)) + 'px,0)';
      });
      if (p.col) {
        if (cl._de !== p.col) {
          cl._de = p.col;
          cl.innerHTML = '<h4>' + I.colecao + '<span>' + esc(p.col.nome) + '</span></h4>' + p.col.l.map(function (x) { var u = cartaz(x); return '<div class="cp' + (X.foraDoAr(x.Id) ? ' fora' : '') + '"' + (u ? ' style="background-image:' + esc(fundo(u)) + '"' : '') + '>' + (u ? '' : '<b>' + esc(nome(x)) + '</b>') + '</div>'; }).join('');
        }
        var f = p.col.f, ini = Math.max(0, f - 5), ps = cl.querySelectorAll('.cp');
        for (var j = 0; j < ps.length; j++) {
          ps[j].classList.toggle('foco', j === f);
          ps[j].style.transform = 'translate3d(' + (94 + (j - ini) * 219 - (j > f ? 0 : j < f ? 15 : 0) + (j > f ? 15 : 0)) + 'px,0,0) scale(' + (j === f ? 1 : .873) + ')';
        }
        cl.style.transform = 'translate3d(0,' + (naCol ? Math.min(fim + 221, 676) : 1002) + 'px,0)';
      }
      cl.style.display = p.col ? '' : 'none';
      if (p.zona === 'idi') pintarIdioma();
    };
    /* parado no botao de assistir, o video abre sozinho, como na Netflix. Uma vez so por pagina: quem volta do video nao cai nele de novo */
    function armar() {
      clearTimeout(tAuto);
      if (p.jaTocou || !p.pronta || p.zona !== 'bts' || p.k !== 1 || p.d.t.Type === 'BoxSet' || !previaLigada()) return;
      tAuto = setTimeout(function () {
        var t = p.d.t;
        if (p.jaTocou || P() !== p || p.zona !== 'bts' || p.k !== 1 || caixa || mFoco >= 0 || !ligada() || document.hidden || X.foraDoAr(t.Id) || p.d.ep && X.foraDoAr(p.d.ep.Id)) return;
        tocar(t);
      }, 10e3);
    }
    function verPrevia(espera) {
      previa(p.el, p.d.t, espera, function (on) { p.el.classList.toggle('vendo', on); });
    }
    async function colecao() {
      var t = p.d.t, s = t.pfSaga || (t.Type === 'Movie' ? await X.sagaDe(t) : null);
      if (!s) return;
      var l = await X.filmesDaSaga(s); if (l.length < 2 && t.Type !== 'BoxSet') return;
      await X.conferirIds(l.map(function (i) { return i.Id; }));
      p.col = { nome: /^cole/i.test(s.nome) ? s.nome : 'Coleção ' + s.nome, l: l, f: Math.max(0, l.findIndex(function (x) { return x.Id === t.Id; })) }; colDe = t.Id;
    }
    p.comecar = async function () {
      montar(); texto();
      var ja = Date.now(), c = carregarTitulo(t0).then(function (d) { p.d = d; }).catch(function (e) { console.warn('[pobreflix] tv, titulo', e); });
      var s = c.then(function () { return semErro(colecao()); });
      /* espera os dados no escuro, mas nunca mais que um instante */
      await Promise.race([s, new Promise(function (r) { setTimeout(r, 900); })]);
      var falta = 260 - (Date.now() - ja); if (falta > 0) await new Promise(function (r) { setTimeout(r, falta); });
      function mostrar() { montar(); texto(); if (P() === p) p.pintar(); }
      mostrar(); p.el.getBoundingClientRect(); p.pronta = true; p.el.classList.remove('breu');
      setTimeout(imagem, 220);
      if (P() === p) verPrevia(2200);
      await s; if (!p.trocou) mostrar();
      armar();
    };
    p.recarregar = async function () { var d = await carregarTitulo(p.d.t); p.d = d; montar(); texto(); if (P() === p) { p.pintar(); verPrevia(2500); } };
    p.reaparecer = function () { p.pintar(); if (p.pronta) verPrevia(1600); armar(); };
    p.sair = function () { clearTimeout(tTroca); clearTimeout(tAuto); };
    /* andando na colecao: meio segundo parado troca o texto e, logo depois, a imagem */
    function trocarPara(it) {
      clearTimeout(tTroca); p.trocou = true;
      if (it.Id === p.d.t.Id) return;
      var d = carregarTitulo(it).catch(function () { return { t: it, ep: null, fonte: null, selo: '' }; });
      tTroca = setTimeout(async function () {
        var x = await d; if (p.col.l[p.col.f].Id !== it.Id) return;
        pararPrevia(); p.el.classList.add('troca');
        setTimeout(function () { p.d = x; p.k = 1; p.top = Math.max(0, p.rows.length - 4); montar(); p.k = p.rows.length - 1; texto(); p.pintar(); p.el.classList.remove('troca'); }, 150);
        setTimeout(function () { if (p.d === x) { imagem(); if (P() === p) verPrevia(2200); } }, 420);
      }, 420);
    }

    /* idioma e legendas: vale para este titulo (na serie, para todos os episodios) */
    function abrirIdioma() {
      var s = p.d.fonte.MediaStreams || [], R = window.PobreflixPlayer.rotulos, id = p.d.t.Id, g = X.faixas(id) || {};
      var au = R(s.filter(function (x) { return x.Type === 'Audio'; })), le = R(s.filter(function (x) { return x.Type === 'Subtitle'; })), ops = [];
      function atual(l, n, pad) { var a = n != null && l.filter(function (x) { return x.n === n; })[0]; return a ? a.i : pad == null ? -1 : pad; }
      var sa = atual(au, g.a, p.d.fonte.DefaultAudioStreamIndex), sl = g.l === '' ? -1 : atual(le, g.l, p.d.fonte.DefaultSubtitleStreamIndex);
      ops.push({ h: 'Legendas', n: 'Desligadas', t: 'l', i: -1, v: '' }); le.forEach(function (x) { ops.push({ n: x.n, t: 'l', i: x.i, v: x.n }); });
      au.forEach(function (x, j) { ops.push({ h: j ? '' : 'Idioma', n: x.n, t: 'a', i: x.i, v: x.n }); });
      p.idi = { ops: ops, f: 0, a: sa, l: sl }; p.zona = 'idi'; meta(); p.pintar();
    }
    function pintarIdioma() {
      var d = p.idi, c = idi.firstElementChild;
      c.innerHTML = d.ops.map(function (o, i) { return (o.h ? '<h4>' + o.h + '</h4>' : '') + '<div class="li' + (i === d.f ? ' foco' : '') + '">' + (d[o.t] === o.i ? I.ok : '<svg></svg>') + '<span>' + esc(o.n) + '</span></div>'; }).join('');
      var e = c.querySelector('.foco'); c.style.transform = 'translate3d(0,' + -Math.max(0, e.offsetTop + 140 - 690) + 'px,0)';
    }
    function teclaIdioma(k) {
      var d = p.idi;
      if (k === 'cima') d.f = Math.max(0, d.f - 1); else if (k === 'baixo') d.f = Math.min(d.ops.length - 1, d.f + 1);
      else if (k === 'ok') { var o = d.ops[d.f], m = {}; d[o.t] = o.i; m[o.t] = o.v; X.faixas(p.d.t.Id, m); }
      p.pintar(); return true;
    }
    p.antesDeVoltar = function () { if (p.lendo) { ler(false); return true; } if (p.zona !== 'idi') return false; p.zona = 'bts'; p.pintar(); meta(); return true; };
    p.tecla = function (k) { clearTimeout(tAuto); var r = tecla1(k); armar(); return r; };
    function tecla1(k) {
      if (!p.pronta) return true;
      if (p.zona === 'idi') return teclaIdioma(k);
      if (p.zona === 'sin') return teclaSinopse(k);
      if (p.zona === 'col') {
        var c = p.col;
        if (k === 'esq' && c.f) c.f--; else if (k === 'dir' && c.f < c.l.length - 1) c.f++;
        else if (k === 'cima') { p.zona = 'bts'; p.k = p.rows.length - 1; if (c.l[c.f].Id !== p.d.t.Id) trocarPara(c.l[c.f]); p.pintar(); return true; }
        else if (k === 'ok') { p.zona = 'bts'; p.k = 1; p.top = 0; p.pintar(); return true; }
        else if (k === 'play') { tocar(c.l[c.f]); return true; } else return true;
        trocarPara(c.l[c.f]); p.pintar(); return true;
      }
      var r = p.rows[p.k], min = p.rows[0].ics.length ? 0 : 1;
      if (k === 'cima') { if (p.k > min) { p.k--; if (!p.k) p.c = 0; } else if (cabeMais()) p.zona = 'sin'; }
      else if (k === 'baixo') {
        if (p.k < p.rows.length - 1) p.k++;
        else if (p.col) { p.zona = 'col'; if (p.d.t.Type === 'BoxSet') trocarPara(p.col.l[p.col.f]); }
      }
      else if (k === 'esq') { if (r.ics && p.c) p.c--; } else if (k === 'dir') { if (r.ics && p.c < r.ics.length - 1) p.c++; }
      else if (k === 'play') { tocar(p.d.t); return true; }
      else if (k === 'ok') { rodar(r.ics ? r.ics[p.c].faz : r.faz).then(function () { if (r.ics) { montar(); meta(); p.pintar(); } }); return true; }
      else return false;
      p.pintar(); return true;
    }
    return p;
  }

  /* da pagina do titulo: ficam so o logo, a linha de informacoes e a imagem ate o video abrir */
  async function tocar(it) {
    if (it.pf) return abrirTitulo(it);
    indoTocar = Date.now() + 15e3; pararPrevia();
    var p = P(), t = p && p.titulo, v = indoTocar; if (t) p.el.classList.add('indo');
    pilha.forEach(function (x) { x.jaTocou = true; });
    function desfaz() { if (v !== indoTocar) return; roda(false); if (t) p.el.classList.remove('indo'); }
    setTimeout(function () { if (v === indoTocar && ligada()) roda(true); }, t ? 1500 : 0);
    setTimeout(desfaz, 15e3);
    try { await X.tocar(it); } catch (e) { desfaz(); }
  }
  async function doInicio(it) { return tocar(Object.assign({}, it, { pfInicio: true })); }

  /* ---------- telas de duas colunas ---------- */
  function mini(t, comIdade) { return '<div class="mini">' + htmlLogo(t) + '<div class="mt">' + pontos([t.ProductionYear, tamanho(t)]) + (comIdade && t.OfficialRating ? X.seloIdade(t.OfficialRating) : '') + '</div></div>'; }
  /* lista da direita: a moldura fica parada no alto e os itens correm por baixo dela */
  function correr(corpo, i, passo, some) {
    corpo.style.transform = 'translate3d(0,' + -i * passo + 'px,0)';
    [].forEach.call(corpo.children, function (d, j) {
      d.classList.toggle('antes', j < i - 1 || some && j < i);
      if (j > i - 3 && j < i + 6) { var th = d.firstElementChild; if (th.dataset.u) { th.style.backgroundImage = fundo(th.dataset.u); th.dataset.u = ''; } }
    });
  }
  function rolarEsq(e, i, y0, n) { var m = Math.max(0, Math.min(i - 5, n - 8)); [].forEach.call(e.children, function (d, j) { d.style.transform = 'translate3d(0,' + (y0 + (j - m) * 70) + 'px,0)'; d.style.opacity = j < m || j > m + 8 ? 0 : 1; }); }

  async function abrirEpisodios(serie, ep) {
    if (ocupado) return; ocupado = true;
    try {
      var ts = await lista('Shows/' + serie.Id + '/Seasons', { Fields: 'ChildCount,OfficialRating' });
      if (!ts.length) { avisar('Nenhum episódio no momento.'); ocupado = false; return; }
      var p = { el: el('<div class="pag">' + mini(serie) + '<div class="esq"></div><div class="dcab"></div><div class="cor2"></div><div class="qdr"></div></div>'), t: 0, e: 0, c: 0, zona: 'lst', eps: [], linhas: [] };
      ts.forEach(function (s, i) { if (ep && s.Id === ep.SeasonId) p.t = i; });
      var esq = p.el.querySelector('.esq'), cor = p.el.querySelector('.cor2'), dcab = p.el.querySelector('.dcab'), ics = el('<div class="ics"></div>'), vez = 0, espera = null;
      p.el.querySelector('.mini').appendChild(ics);
      esq.innerHTML = ts.map(function (s) { var n = s.ChildCount || 0; return '<div class="li"><span>' + esc(s.Name) + '</span><s>' + (n ? n + (n > 1 ? ' episódios' : ' episódio') : '') + '</s></div>'; }).join('');
      p.pintar = function () {
        ics.innerHTML = htmlIcones(listaIcones(serie, true), p.zona === 'ics' ? p.c : -1, true);
        [].forEach.call(esq.children, function (d, i) { d.classList.toggle('sel', i === p.t && p.zona !== 'tmp'); d.classList.toggle('foco', p.zona === 'tmp' && i === p.t); });
        rolarEsq(esq, p.t, 443, ts.length);
        cor.classList.toggle('apagada', p.zona !== 'lst'); correr(cor, p.e, 281, true);
      };
      async function carregar(alvo, some) {
        var v = ++vez, l = await lista('Shows/' + serie.Id + '/Episodes', { seasonId: ts[p.t].Id });
        await X.conferirIds(l.map(function (i) { return i.Id; }));
        if (v !== vez) return;
        if (some) { cor.classList.add('trocaL'); await new Promise(function (r) { setTimeout(r, 110); }); if (v !== vez) return; }
        p.eps = l; p.e = 0;
        l.forEach(function (x, i) { if (alvo && x.Id === alvo.Id) p.e = i; });
        var id = ts[p.t].OfficialRating || serie.OfficialRating;
        dcab.innerHTML = esc(ts[p.t].Name) + (id ? '<em>•</em>' + X.seloIdade(id) + '<small>' + textoIdade(id) + '</small>' : '');
        cor.style.transition = 'none';
        cor.innerHTML = l.map(function (x, i) {
          var im = x.ImageTags && x.ImageTags.Primary ? url(x.Id, 'Primary', x.ImageTags.Primary, { maxWidth: 480 }) : cena(x, 480), g = x.UserData && x.UserData.Played ? 100 : pct(x);
          return '<div class="it" style="top:' + i * 281 + 'px"><div class="th' + (g ? ' cg' : '') + '" data-u="' + esc(im) + '"' + (X.foraDoAr(x.Id) ? ' style="filter:grayscale(1) brightness(.5)"' : '') + '><span class="deg"></span><span class="ne">T' + (x.ParentIndexNumber == null ? 1 : x.ParentIndexNumber) + ':E' + (x.IndexNumber == null ? i + 1 : x.IndexNumber) + '</span>' + barra(g) + '</div><div class="tx"><h3>' + esc(x.Name || 'Episódio ' + (i + 1)) + '</h3><div class="sn" style="margin-top:2px">' + esc(x.Overview || '') + '</div>' + (x.RunTimeTicks ? '<div class="du">(' + X.duracao(x.RunTimeTicks) + ')</div>' : '') + '</div></div>';
        }).join('');
        p.pintar(); cor.getBoundingClientRect(); cor.style.transition = ''; cor.classList.remove('trocaL');
      }
      p.tecla = function (k) {
        if (k === 'play' || k === 'ok' && p.zona === 'lst') { if (p.eps[p.e]) tocar(p.eps[p.e]); return true; }
        if (p.zona === 'ics') {
          var L = listaIcones(serie, true);
          if (k === 'esq') p.c = Math.max(0, p.c - 1); else if (k === 'dir') { if (p.c < L.length - 1) p.c++; else p.zona = 'lst'; } else if (k === 'baixo') p.zona = 'tmp';
          else if (k === 'ok') { rodar(L[p.c].faz).then(p.pintar); return true; }
        } else if (p.zona === 'tmp') {
          var n = p.t + (k === 'cima' ? -1 : k === 'baixo' ? 1 : 0);
          if (k === 'dir' || k === 'ok') { if (p.eps.length) p.zona = 'lst'; } else if (n < 0) { p.zona = 'ics'; p.c = 0; }
          else if (n !== p.t && n < ts.length) { p.t = n; vez++; clearTimeout(espera); espera = setTimeout(function () { carregar(null, true).catch(function () {}); }, 330); }
        } else if (k === 'esq') p.zona = 'tmp';
        else if (k === 'cima') p.e = Math.max(0, p.e - 1); else if (k === 'baixo') p.e = Math.min(p.eps.length - 1, p.e + 1);
        else return false;
        p.pintar(); return true;
      };
      p.voltou = function () { return carregar(p.eps[p.e]); };
      await carregar(ep); abrir(p, 'lado');
    } catch (e) { console.warn('[pobreflix] tv, episodios', e); avisar('Não foi possível carregar os episódios.'); }
    ocupado = false;
  }

  /* 15 titulos; os que se abrem daqui nao oferecem semelhantes de novo */
  async function abrirSemelhantes(t) {
    if (ocupado) return; ocupado = true;
    try {
      var l = X.semRepetir((await lista('Items/' + t.Id + '/Similar', { limit: 30 })).filter(function (i) { return /^(Movie|Series)$/.test(i.Type) && i.Id !== t.Id; }));
      await X.conferirIds(l.map(function (i) { return i.Id; }));
      l = X.noArPrimeiro(l).slice(0, 15);
      if (!l.length) { avisar('Nenhum título semelhante por aqui.'); ocupado = false; return; }
      var p = { el: el('<div class="pag">' + mini(t, true) + '<div class="esq"><div class="li sel" style="transform:translate3d(0,378px,0)"><span>Títulos semelhantes</span><s>' + l.length + (l.length > 1 ? ' títulos' : ' título') + '</s></div></div><div class="cor2" style="top:146px"></div><div class="qdr" style="top:138px"></div></div>'), e: 0, linhas: [] };
      var cor = p.el.querySelector('.cor2');
      cor.innerHTML = l.map(function (x, i) {
        var g = logo(x);
        return '<div class="it" style="top:' + i * 277 + 'px"><div class="th" data-u="' + esc(cena(x, 480)) + '"' + (X.foraDoAr(x.Id) ? ' style="filter:grayscale(1) brightness(.5)"' : '') + '><span class="deg"></span>' + (g ? '<img class="lg" src="' + esc(g) + '">' : '<div class="nm">' + esc(nome(x)) + '</div>') + '</div><div class="tx"><h3>' + esc(nome(x)) + '</h3><div class="mt">' + (x.ProductionYear || '') + (x.OfficialRating ? X.seloIdade(x.OfficialRating) : '&nbsp; ') + tamanho(x) + '</div><div class="sn">' + esc(x.Overview || '') + '</div></div></div>';
      }).join('');
      p.pintar = function () { correr(cor, p.e, 277, false); };
      p.tecla = function (k) {
        if (k === 'cima') p.e = Math.max(0, p.e - 1); else if (k === 'baixo') p.e = Math.min(l.length - 1, p.e + 1);
        else if (k === 'ok') { abrirTitulo(l[p.e], { semelhante: true }); return true; } else if (k === 'play') { tocar(l[p.e]); return true; }
        p.pintar(); return true;
      };
      abrir(p, 'lado');
    } catch (e) { console.warn('[pobreflix] tv, semelhantes', e); avisar('Não foi possível carregar os títulos semelhantes.'); }
    ocupado = false;
  }

  function abrirCreditos(t) {
    var s = [['Elenco', X.pessoas(t, 'Actor', 20)], ['Criação', X.pessoas(t, 'Creator', 6)], ['Direção', X.pessoas(t, 'Director', 6)], ['Roteiro', X.pessoas(t, 'Writer', 6)], ['Gêneros', (t.Genres || []).map(X.nomeGen)]]
      .filter(function (x) { return x[1].length; }).map(function (x) { return [x[0], x[1].map(function (n) { return '<div>' + esc(n) + '</div>'; }).join('')]; });
    if (t.OfficialRating) s.push(['Classificação etária', X.seloIdade(t.OfficialRating) + '<div>' + (textoIdade(t.OfficialRating) || esc(t.OfficialRating)) + '</div>']);
    if (!s.length) { avisar('Sem mais informações sobre este título.'); return; }
    var p = { el: el('<div class="pag">' + mini(t, true) + '<div class="esq">' + s.map(function (x) { return '<div class="li"><span>' + x[0] + '</span></div>'; }).join('') + '</div><div class="crd">' + s.map(function (x) { return '<section><h5>' + x[0] + '</h5>' + x[1] + '</section>'; }).join('') + '</div></div>'), e: 0, linhas: [] };
    var esq = p.el.querySelector('.esq'), crd = p.el.querySelector('.crd');
    p.pintar = function () {
      [].forEach.call(esq.children, function (d, i) { d.classList.toggle('foco', i === p.e); }); rolarEsq(esq, p.e, 378, s.length);
      crd.style.transform = 'translate3d(0,' + -crd.children[p.e].offsetTop + 'px,0)';
    };
    p.tecla = function (k) { if (k === 'cima') p.e = Math.max(0, p.e - 1); else if (k === 'baixo') p.e = Math.min(s.length - 1, p.e + 1); p.pintar(); return true; };
    abrir(p, 'lado');
  }

  /* ---------- busca ---------- */
  function pagBusca() {
    var T = 'abcdefghijklmnopqrstuvwxyz1234567890'.split(''), COL = 4, FIXO = 5, CABE = 11;
    var p = { el: el('<div class="pag"><div class="gr"><div><h2></h2><div class="cx"></div></div></div><div class="bsc"><div class="tec"></div><div class="sug"><div></div></div></div></div>'), linhas: [], q: '', zona: 'tec', k: 2, s: 0, g: 0, its: [], sugs: [], de: 'tec' };
    var bsc = p.el.querySelector('.bsc'), tec = p.el.querySelector('.tec'), sug = p.el.querySelector('.sug').firstElementChild, gr = p.el.querySelector('.gr'), h2 = gr.querySelector('h2'), espera, mem = {}, vendo = null, quer = null, cats = null;
    /* espaco e apagar; embaixo, 36 letras (6 por linha) */
    tec.innerHTML = '<div class="lg2">' + I.espaco + '</div><div class="lg2">' + I.apaga + '</div>' + T.map(function (c) { return '<div>' + c + '</div>'; }).join('');
    p.pintar = function () {
      var aqui = mFoco < 0, noSug = p.zona === 'sug' || p.zona === 'gr' && p.de === 'sug';
      [].forEach.call(tec.children, function (d, i) { d.classList.toggle('foco', aqui && p.zona === 'tec' && i === p.k); });
      [].forEach.call(sug.children, function (d, i) { d.classList.toggle('foco', aqui && p.zona === 'sug' && i === p.s); d.classList.toggle('sel', noSug && i === p.s && !(aqui && p.zona === 'sug')); });
      [].forEach.call(gr.querySelectorAll('.cz'), function (d, i) { d.classList.toggle('foco', aqui && p.zona === 'gr' && i === p.g); });
      var bp = gr.querySelector('.pdr .bt'); if (bp) bp.classList.toggle('foco', aqui && !!noPed());
      bsc.classList.toggle('sobe', noSug);
      sug.style.transform = 'translate3d(0,' + -66 * (noSug ? Math.max(0, Math.min(p.s - FIXO, p.sugs.length - CABE)) : 0) + 'px,0)';
      gr.firstElementChild.style.transform = 'translate3d(0,' + -(p.zona === 'gr' ? Math.floor(Math.max(0, Math.min(p.g, p.its.length - 1)) / COL) : 0) * 420 + 'px,0)';
    };
    function porSugs(l) { p.sugs = l; if (p.s >= l.length) p.s = 0; if (!l.length && p.zona === 'sug') p.zona = 'tec'; sug.innerHTML = l.map(function (s) { return '<p>' + esc(s.n) + '</p>'; }).join(''); }
    function por(r) {
      p.its = r.its; p.g = 0; h2.textContent = r.t;
      gr.querySelector('.cx').innerHTML = r.its.map(function (it) { var u = cartaz(it); return '<div class="cz" style="background-image:' + esc(fundo(u)) + '">' + (u ? '' : '<b>' + esc(nome(it)) + '</b>') + '</div>'; }).join('');
      /* depois dos resultados (ou no lugar deles), pedir o que nao temos */
      p.ped = X.pedidos && !(window.PFCT && window.PFCT.infantil()) && r.ped || '';
      var pd = gr.querySelector('.pdr'); if (pd) pd.remove();
      h2.style.display = p.ped && !r.its.length ? 'none' : '';
      if (p.ped) gr.firstElementChild.appendChild(el('<div class="pdr' + (r.its.length ? '' : ' so') + '">' + (r.its.length ? '<span>Procurando outro título?</span>' : '<h3>Nenhum resultado para "' + esc(p.ped) + '"</h3><span>Confira se o nome está certo ou faça um pedido.</span><br>') + '<div class="bt"><span>Fazer um pedido</span></div></div>'));
      if (!r.its.length && !p.ped && p.zona === 'gr') p.zona = p.de;
    }
    function porFiltro(f) { return lista('Items', Object.assign({ Recursive: true, IncludeItemTypes: 'Movie,Series', Limit: 60 }, f.q)).then(function (l) { return { t: f.n, its: X.semRepetir(l) }; }); }
    async function porTexto(q) {
      if (!q) {
        var rec = await Promise.all([X.recomendados(), cats || semErro(X.generosBusca())]);
        cats = cats || (rec[1] || []).map(function (g) { return { n: X.nomeGen(g.nome), q: Object.assign({ SortBy: 'Random' }, X.filtroGenero(g.nome)) }; }).sort(function (a, b) { return a.n.localeCompare(b.n, 'pt'); });
        return { t: 'Recomendados para você', its: rec[0].slice(0, 40), sugs: cats };
      }
      var r = await Promise.all([lista('Items', { Recursive: true, IncludeItemTypes: 'Movie,Series', Limit: 60, SearchTerm: q }),
        q.length < 2 ? [] : semErro(A.getJSON(A.getUrl('Persons', { userId: uid(), searchTerm: q, limit: 20, EnableImages: false })).then(function (x) { return x.Items || []; }))]);
      var its = X.semRepetir(r[0]), nq = X.semAcento(q);
      var ps = (r[1] || []).filter(function (x) { return (' ' + X.semAcento(x.Name)).indexOf(' ' + nq) >= 0; }).map(function (x) { return { n: x.Name, q: { PersonIds: x.Id, SortBy: 'PremiereDate', SortOrder: 'Descending' } }; });
      var s = (cats || []).filter(function (g) { return X.semAcento(g.n).indexOf(nq) === 0; }).concat(ps).slice(0, 9);
      if (!its.length && s.length) { var f = await porFiltro(s[0]); f.sugs = s; f.ped = q; return f; }
      return { t: its.length ? 'Resultados para "' + q + '"' : 'Nada encontrado para "' + q + '"', its: its, sugs: s, ped: q };
    }
    function noPed() { return p.zona === 'gr' && p.ped && p.g >= p.its.length; }
    /* parar numa categoria ja mostra os titulos dela; enquanto o foco anda, os de antes ficam apagados */
    function mostrar(atraso) {
      var s = p.zona === 'sug' ? p.sugs[p.s] : null, q = p.q.trim(), ch = s ? 'c:' + s.n : 'q:' + q;
      clearTimeout(espera); quer = ch;
      if (ch === vendo) { gr.classList.remove('apg', 'nada'); return; }
      if (s) gr.classList.add('apg');
      espera = setTimeout(async function () {
        var r = mem[ch];
        if (!r) {
          if (s) gr.classList.add('nada');
          try { r = await (s ? porFiltro(s) : porTexto(q)); mem[ch] = r; } catch (e) { console.warn('[pobreflix] tv, busca', e); r = { t: 'Não foi possível buscar agora', its: [], sugs: p.sugs }; }
        }
        if (quer !== ch) return;
        vendo = ch; por(r); if (r.sugs && p.zona !== 'sug') porSugs(r.sugs);
        gr.classList.add('ja'); gr.classList.remove('apg', 'nada'); gr.getBoundingClientRect(); gr.classList.remove('ja');
        p.pintar();
      }, atraso);
    }
    p.tecla = function (k) {
      var n = p.k;
      if (p.zona === 'tec') {
        var lin = n < 2 ? 0 : 1 + Math.floor((n - 2) / 6), col = n < 2 ? n * 3 : (n - 2) % 6;
        if (k === 'ok') {
          if (n === 0) { if (p.q && !/ $/.test(p.q)) p.q += ' '; } else if (n === 1) p.q = p.q.slice(0, -1); else p.q += T[n - 2];
          var d = tec.children[n]; d.classList.add('bate'); setTimeout(function () { d.classList.remove('bate'); }, 110);
          h2.textContent = p.q ? 'Resultados para "' + p.q + '"' : 'Recomendados para você'; mostrar(350);
        } else if (k === 'esq') { if (n > 1 ? col > 0 : n > 0) p.k--; }
        else if (k === 'dir') { if (n > 1 ? col < 5 : n < 1) p.k++; else if (p.its.length || p.ped) { p.de = 'tec'; p.zona = 'gr'; } }
        else if (k === 'cima') { if (!lin) return false; p.k = lin === 1 ? (col < 3 ? 0 : 1) : n - 6; }
        else if (k === 'baixo') { if (!lin) p.k = 2 + col; else if (lin < 6) p.k = n + 6; else if (p.sugs.length) { p.zona = 'sug'; p.s = 0; mostrar(450); } }
        else return false;
      } else if (p.zona === 'sug') {
        if (k === 'cima') { if (p.s) p.s--; else p.zona = 'tec'; mostrar(p.zona === 'tec' ? 0 : 450); }
        else if (k === 'baixo') { if (p.s < p.sugs.length - 1) { p.s++; mostrar(450); } }
        else if (k === 'dir' || k === 'ok') { if (vendo === quer && p.its.length) { p.de = 'sug'; p.zona = 'gr'; } }
        else if (k !== 'esq') return false;
      } else if (noPed()) {
        if (k === 'cima') { if (!p.its.length) return false; p.g = p.its.length - 1; } else if (k === 'esq') { p.zona = p.de; p.g = 0; } else if (k === 'ok') { procurarPedir(p.ped); return true; }
      } else {
        if (k === 'esq') { if (p.g % COL) p.g--; else p.zona = p.de; } else if (k === 'dir') { if (p.g % COL < COL - 1 && p.g < p.its.length - 1) p.g++; }
        else if (k === 'cima') { if (p.g < COL) return false; p.g -= COL; } else if (k === 'baixo') { if (Math.floor(p.g / COL) < Math.floor((p.its.length - 1) / COL)) p.g = Math.min(p.its.length - 1, p.g + COL); else if (p.ped) p.g = p.its.length; }
        else if (k === 'ok') abrirTitulo(p.its[p.g]); else if (k === 'play') tocar(p.its[p.g]); else return false;
      }
      p.pintar(); return true;
    };
    mostrar(0); return p;
  }
  /* ---------- Pedidos ----------
     Os titulos que ainda nao temos viram cartoes iguais aos outros: { pf: titulo ou pedido, ped: de que lista veio } */
  var U = null, fichas = {}, pedVai = '', ultPed = {};
  function ligarPed() { return U ? Promise.resolve(U) : X.pedidos().then(function (u) { U = u; return u; }); }
  function paraPedir(t, ped) { return { Id: ped ? ped + t.Numero : t.Tipo + t.Id, Type: t.Tipo === 'tv' ? 'Series' : 'Movie', Name: t.Nome, pf: t, ped: ped || '' }; }
  function imgPed(t, larg) { return t.Fundo ? U.img + (larg > 1000 ? 'w1280' : larg < 500 ? 'w500' : 'w1280') + t.Fundo : t.Poster ? U.img + 'w780' + t.Poster : ''; }
  function ficha(t, nova) {
    var k = t.Tipo + '/' + t.Id;
    if (nova || !fichas[k]) { fichas[k] = U.ler('Titulo/' + k); fichas[k].catch(function () { delete fichas[k]; }); }
    return fichas[k];
  }
  function estadoPed(it) {
    var e = it.pf.Estado;
    if (!it.ped) return e === 'tem' ? 'Já temos' : e === 'pedido' ? 'Já pedido' : '';
    if (e === 'chegou') return it.ped === 'aprovar' ? 'Já está no site' : 'Já chegou';
    return it.ped === 'aprovar' ? '' : it.ped === 'aprovados' ? 'Ainda não chegou' : U.estado[e] || '';
  }
  function infoPed(it, f) {
    var t = it.pf, serie = t.Tipo === 'tv', d = U.dia(t.Data);
    if (it.ped) return pontos([serie ? 'Série' : 'Filme', serie ? U.textoTemporadas(t.Temporadas) : U.ano(t.Data), 'Pedido ' + (t.Por ? 'por ' + esc(t.Por) + ', ' : '') + U.quando(t.Em)]);
    return pontos([serie ? 'Série' : 'Filme', d && d > new Date() ? 'Estreia em ' + U.porExtenso(d) : U.ano(t.Data), !f ? '' : serie ? U.plural(f.Temporadas.length, 'temporada', 'temporadas') : f.Minutos ? X.duracao(f.Minutos * 6e8) : '', f && f.Generos[0] ? esc(X.nomeGen(f.Generos[0])) : '']);
  }
  function falhaPed(e, feito) { avisar(U ? U.motivo(e, feito) : 'Não deu certo agora. Tente de novo daqui a pouco.'); }

  function filaPed(t, r, ped, rota) {
    if (!r || !r.Pedidos.length) return null;
    var l = fila(t, r.Pedidos.map(function (x) { return paraPedir(x, ped); }), { ped: ped, total: r.Total });
    var indo = false;
    l.nomear = function () { l.t = ped === 'aprovar' ? t + ' (' + l.total + ')' : t; };
    l.nomear();
    /* listas compridas chegam aos pedacos */
    l.traz = function (p) {
      if (indo || l.l.length >= l.total) return;
      indo = true;
      U.ler(rota, { pular: l.l.length }).then(function (n) {
        var ha = {}; l.l.forEach(function (x) { ha[x.Id] = 1; });
        var novos = n.Pedidos.map(function (x) { return paraPedir(x, ped); }).filter(function (x) { return !ha[x.Id]; });
        l.total = novos.length ? n.Total : l.l.length; l.l = l.l.concat(novos); indo = false;
        if (novos.length && P() === p) pintar(p);
      }).catch(function (e) { console.warn('[pobreflix] tv, pedidos', e); l.total = l.l.length; });
    };
    if (ped === 'aprovar') { l.bot = function () { return botoesAprovar(l.l[l.f], l); }; l.nb = null; l.tecla = function (k) { return teclaAprovar(l, k); }; }
    return l;
  }
  async function linhasPed() {
    await ligarPed();
    var adm = eu && eu.Policy && eu.Policy.IsAdministrator, falhou = 0;
    /* uma lista que falhou fica como estava, em vez de sumir da tela */
    if (ultPed.de !== uid()) ultPed = { de: uid() };
    function pega(rota) { return U.ler(rota).then(function (r) { ultPed[rota] = r; return r; }, function (e) { falhou++; console.warn('[pobreflix] tv, pedidos', e); return ultPed[rota] || null; }); }
    var r = await Promise.all([pega('Inicio'), pega('Meus'), adm ? pega('Esperando') : null, adm ? pega('Aprovados') : null, adm ? pega('Recusados') : null]);
    var i = r[0] || { Filmes: [], Series: [], Breve: [] };
    function cartoes(l) { return l.map(function (t) { return paraPedir(t); }); }
    var ls = [filaPed('Para aprovar', r[2], 'aprovar', 'Esperando'), fila('Em alta', cartoes(i.Filmes)), filaPed('Meus pedidos', r[1], 'meus', 'Meus'),
      fila('Séries em alta', cartoes(i.Series)), fila('Em breve nos cinemas', cartoes(i.Breve)), filaPed('Aprovados', r[3], 'aprovados', 'Aprovados'), filaPed('Recusados', r[4], 'recusados', 'Recusados')].filter(Boolean);
    if (!ls.length && falhou) throw new Error('pedidos fora do ar');
    return ls;
  }
  async function pagPedidos() {
    var ls;
    try { ls = await linhasPed(); } catch (e) { console.warn('[pobreflix] tv, pedidos', e); }
    if (!ls || !ls.length) return recado('Os pedidos estão fora do ar', 'Tente de novo daqui a pouco.');
    var p = novaPagina(ls); p.ped = true;
    if (pedVai) { ls.forEach(function (l, i) { if (l.ped === pedVai) p.comeca = i; }); pedVai = ''; }
    /* voltando de um titulo: o que foi pedido, cancelado ou respondido aparece mudado */
    p.reaparecer = function () { if (p.sujo) recarregarPed(p); };
    return p;
  }
  function recado(t, s) {
    var p = novaPagina([]);
    p.el.innerHTML = '<div class="rec"><h1>' + esc(t) + '</h1><p>' + esc(s) + '</p></div>';
    p.pintar = function () {}; p.tecla = function (k) { return k !== 'cima'; }; return p;
  }
  async function recarregarPed(p) {
    p.sujo = false;
    try {
      var velha = p.linhas[p.r], ls = await linhasPed(), r = -1;
      if (!ls.length) return;
      ls.forEach(function (l, i) { p.linhas.forEach(function (v) { if (v.t === l.t || v.ped && v.ped === l.ped) l.f = Math.min(v.f, l.l.length - 1); }); if (velha && (velha.ped ? l.ped === velha.ped : l.t === velha.t)) r = i; });
      p.linhas.forEach(function (l) { if (l.el) l.el.remove(); });
      p.linhas = ls; p.r = r >= 0 ? r : Math.min(p.r, ls.length - 1); p.vivo = false;
      if (P() === p) pintar(p);
    } catch (e) { console.warn('[pobreflix] tv, pedidos', e); }
  }
  function sujarPed() { pilha.forEach(function (x) { if (x.ped) x.sujo = true; }); }
  function verMeus() { pedVai = 'meus'; for (var i = 0; i < menu.length; i++) if (menu[i].t === 'ped') return irMenu(i); }

  /* responder: os botoes ficam embaixo do cartao, na propria fileira */
  function botoesAprovar(it, l) {
    if (it.pf.Estado === 'chegou') return [{ n: 'Dar como atendido', i: I.ok, faz: function () { return responder(it, l, 'Atendido', 'Pedido dado como atendido'); } }];
    return [{ n: 'Aprovar', i: I.ok, faz: function () { return responder(it, l, 'Aprovar', '"' + it.Name + '" aprovado'); } },
      { n: 'Recusar', i: I.tirar, faz: function () { abrirCaixa('Recusar "' + it.Name + '"?', [{ n: 'Cancelar' }, { n: 'Recusar', faz: function () { responder(it, l, 'Recusar', '"' + it.Name + '" recusado'); } }]); } }];
  }
  function teclaAprovar(l, k) {
    if (l.nb == null) { if (k !== 'baixo') return false; l.nb = 0; return true; }
    var b = l.bot();
    if (k === 'esq') l.nb = Math.max(0, l.nb - 1); else if (k === 'dir') l.nb = Math.min(b.length - 1, l.nb + 1);
    else if (k === 'cima') l.nb = null; else if (k === 'baixo') { l.nb = null; return false; }
    else if (k === 'ok') b[l.nb].faz();
    return true;
  }
  function pintarBots(l, ativa) {
    var c = l.fc && l.fc.querySelector('.abt'); if (!l.fc) return;
    if (!c) { c = el('<div class="abt"></div>'); l.fc.appendChild(c); }
    var no = ativa && l.nb != null; l.fc.classList.toggle('solta', !ativa || no);
    c.innerHTML = l.bot().map(function (b, i) { return '<div class="bt' + (no && i === l.nb ? ' foco' : '') + '">' + b.i + '<span>' + b.n + '</span></div>'; }).join('');
  }
  async function responder(it, l, acao, texto) {
    if (it.indo) return; it.indo = true;
    try {
      await U.mandar('POST', it.pf.Numero + '/' + acao); avisar(texto); ficha(it.pf, true).catch(function () {});
    } catch (e) {
      it.indo = false;
      avisar(e && e.status === 404 ? 'Este pedido não existe mais.' : U.motivo(e));
      if (!e || e.status !== 404 && e.status !== 409) return;
    }
    var topo = P();
    pilha.forEach(function (p) {
      if (p.linhas.indexOf(l) < 0) return;
      var i = l.l.indexOf(it); if (i >= 0) { l.l.splice(i, 1); l.total--; }
      l.f = Math.max(0, Math.min(l.f, l.l.length - 1)); l.nb = null; l.nomear(); p.sujo = true;
      if (p === topo) { trocarFila(p, l); recarregarPed(p); }
    });
    if (topo.pedir) voltar();
  }

  /* ---------- pagina de um titulo que da para pedir ---------- */
  async function abrirPedir(it, grupo, fileira) {
    if (ocupado) return; ocupado = true;
    var tr = setTimeout(function () { roda(true); }, 500), t = it.pf;
    try {
      /* filme que ja temos: abre a pagina normal dele */
      if (t.Item && t.Tipo === 'movie' && !it.ped) {
        var real = (await X.itensPorId([t.Item], IMG.Fields))[0];
        if (real) { ocupado = false; abrirTitulo(real); return; }
      }
      await ligarPed();
      abrir(pagPedir(it, await ficha(t, true), grupo || [], fileira), 'lado');
    } catch (e) { falhaPed(e); }
    finally { clearTimeout(tr); roda(false); ocupado = false; }
  }
  function assistirPed(id) {
    return X.itensPorId([id], IMG.Fields).then(function (l) { if (!l[0]) return avisar('Não foi possível abrir. Tente de novo.'); if (l[0].Type === 'Movie') return tocar(l[0]); return abrirTitulo(l[0]); });
  }
  function pagPedir(it, f, grupo, fileira) {
    var p = { linhas: [], pedir: true, k: 0, top: 0, zona: 'l', f: f, esc: {}, rows: [], indo: false,
      el: el('<div class="pag tt pd"><div class="fun"><div class="fi"></div></div><div class="txt"></div><div class="jan"></div><div class="pdb"></div><div class="cl"></div></div>') };
    var q = function (s) { return p.el.querySelector(s); }, txt = q('.txt'), jan = q('.jan'), pdb = q('.pdb'), cl = q('.cl'), serie = f.Tipo === 'tv', fim = 430, nc = 0, livres = [], comTemp = false;
    grupo = grupo.filter(function (x) { return x.Id !== it.Id && !(x.pf.Tipo === f.Tipo && x.pf.Id === f.Id); }).slice(0, 24);
    var u = imgPed(f, 1280), im = new Image();
    im.onload = function () { var e = q('.fi'); e.style.backgroundImage = fundo(u); e.classList.add('on'); }; if (u) im.src = u;

    function meus() { return it.ped === 'meus' && it.pf.Estado !== 'espera'; }
    function montar() {
      f = p.f; livres = f.Temporadas.filter(function (t) { return t.Estado === '' || t.Estado === 'parte'; });
      var pode = serie ? livres.length > 0 : f.Estado === '', r = [], adm = /^(aprovar|aprovados|recusados)$/.test(it.ped);
      comTemp = serie && f.Temporadas.length > 0 && !it.ped;
      p.pode = pode && !adm && !(serie && it.ped);
      if (it.ped === 'aprovar') r = botoesAprovar(it, fileira);
      if (f.Item) r.push({ n: 'Assistir', i: I.play, faz: function () { return assistirPed(f.Item); } });
      if (!serie && p.pode) r.push({ n: 'Pedir filme', i: I.mais, faz: function () { return pedir(null); } });
      var num = it.ped === 'meus' && it.pf.Estado === 'espera' ? it.pf.Numero : f.Meu;
      if (num && !adm) r.push({ n: 'Cancelar pedido', i: I.tirar, faz: function () { abrirCaixa('Cancelar o pedido de "' + f.Nome + '"?', [{ n: 'Voltar' }, { n: 'Cancelar pedido', faz: function () { cancelar(num); } }]); } });
      if (meus() && !p.fora) r.push({ n: 'Remover do histórico', i: I.tirar, faz: esconder });
      if (it.ped === 'meus' && serie && livres.length) r.push({ n: 'Pedir outras temporadas', i: I.mais, faz: function () { return abrirPedir(paraPedir({ Tipo: f.Tipo, Id: f.Id, Nome: f.Nome, Data: f.Data, Poster: f.Poster, Fundo: f.Fundo, Estado: f.Estado, Item: f.Item })); } });
      var antes = r.length;
      if (!it.ped && !serie) r.push({ n: 'Meus pedidos', i: I.eps, faz: verMeus });
      if (comTemp) {
        if (p.pode && livres.length > 1) r.push({ n: livres.length === f.Temporadas.length ? 'Todas as temporadas' : 'Todas as que faltam', todas: true });
        f.Temporadas.forEach(function (t) {
          var d = U.dia(t.Data), livre = t.Estado === '' || t.Estado === 'parte';
          r.push({ n: 'Temporada ' + t.Numero, t: t.Numero, preso: !livre, s: t.Estado === 'tem' ? 'Já temos' : t.Estado === 'pedido' ? 'Já pedida' : t.Estado === 'parte' ? 'Temos ' + t.Tem + ' de ' + t.Episodios : d && d > new Date() ? 'Estreia em ' + U.porExtenso(d) : U.plural(t.Episodios, 'episódio', 'episódios') });
        });
        if (livres.length === 1) p.esc[livres[0].Numero] = true;
      }
      p.rows = r; p.k = Math.max(0, Math.min(p.k, r.length - 1)); if (p.zona === 'bt' && !(comTemp && p.pode)) p.zona = 'l';
      var nota = f.Nota ? '\u2605 ' + f.Nota.toFixed(1).replace('.', ',') : '', dt = U.dia(f.Data), st = it.ped ? estadoPed(it) : f.Meu ? 'Aguardando aprovação' : f.Estado === 'tem' ? 'Já temos' : f.Estado === 'pedido' && !pode ? 'Já pedido' : '';
      if (p.novoEstado != null) st = p.novoEstado;
      var aviso = it.ped === 'aprovar' ? 'Pedido por ' + (it.pf.Por || 'alguém') + ', ' + U.quando(it.pf.Em) + (it.pf.Temporadas && it.pf.Temporadas.length ? '. ' + U.textoTemporadas(it.pf.Temporadas) : '') + '.'
        : f.Meu ? 'Você acompanha a resposta em Meus pedidos.' : p.pode ? 'O pedido passa por aprovação.' : f.Estado === 'pedido' && !it.ped ? 'Alguém já pediu este título. Quando chegar, ele aparece aqui.' : f.Estado === 'tem' && !f.Item ? 'Este título já está no site, mas não aparece na sua conta.' : '';
      txt.innerHTML = '<div class="cab"><div class="nm">' + esc(f.Nome) + '</div></div><div class="cor"><div class="mt">' +
        pontos([dt && dt > new Date() ? 'Estreia em ' + U.porExtenso(dt) : U.ano(f.Data), serie ? U.plural(f.Temporadas.length, 'temporada', 'temporadas') : f.Minutos ? X.duracao(f.Minutos * 6e8) : '', f.Generos[0] ? esc(X.nomeGen(f.Generos[0])) : '', nota]) + (st ? '<span class="qd">' + esc(st) + '</span>' : '') + '</div>' +
        (f.Sinopse ? '<div class="sn' + (comTemp ? ' curta' : '') + '">' + esc(f.Sinopse) + '</div>' : '') + (!comTemp && f.Elenco.length ? '<div class="pes"><div>Elenco: ' + esc(f.Elenco.slice(0, 4).join(', ')) + '</div></div>' : '') +
        (comTemp && !antes ? '<div class="ng">' + (p.pode ? 'Quais temporadas você quer?' : 'Temporadas') + '</div>' : '') + (aviso && !(comTemp && p.pode) ? '<div class="pes av">' + esc(aviso) + '</div>' : '') + '</div>';
    }
    function escolhidas() { return livres.filter(function (t) { return p.esc[t.Numero]; }).map(function (t) { return t.Numero; }); }
    p.pintar = function () {
      var cor = txt.querySelector('.cor'), n = p.rows.length, naCol = p.zona === 'col', bar = comTemp && p.pode, y0, cabe, ne = escolhidas().length;
      fim = 230 + cor.offsetHeight; y0 = fim + 56; cabe = Math.max(2, Math.floor(((bar ? 930 : 1010) - y0) / 69) + (bar ? 0 : 1));
      if (p.k > p.top + cabe - 1) p.top = p.k - cabe + 1; else if (p.k < p.top) p.top = p.k;
      p.top = Math.max(0, Math.min(p.top, n - cabe));
      p.el.classList.toggle('nacol', naCol);
      while (jan.children.length > n) jan.lastChild.remove();
      p.rows.forEach(function (r, i) {
        var e = jan.children[i]; if (!e) { e = document.createElement('div'); jan.appendChild(e); }
        var marca = r.t || r.todas, on = r.todas ? ne === livres.length : !!p.esc[r.t] || r.preso;
        var h = (marca ? on ? I.cxC : I.cxV : r.i) + '<span>' + esc(r.n) + '</span>' + (r.s ? '<s>' + esc(r.s) + '</s>' : '');
        e.className = 'li' + (p.zona === 'l' && i === p.k ? ' foco' : '') + (r.preso ? ' preso' : '');
        if (e._h !== h) { e.innerHTML = h; e._h = h; }
        e.style.opacity = i < p.top || i > p.top + cabe - 1 ? 0 : i === p.top && p.top > 0 || i === p.top + cabe - 1 && i < n - 1 ? .5 : 1;
        e.style.transform = 'translate3d(0,' + (y0 + (i - p.top) * 69) + 'px,0)';
      });
      pdb.style.display = bar ? '' : 'none';
      if (bar) { pdb.style.top = Math.min(962, y0 + n * 69 + 4) + 'px'; pdb.className = 'pdb' + (p.zona === 'bt' ? ' foco' : '') + (ne ? '' : ' vazio'); pdb.innerHTML = ne ? I.mais + '<span>Pedir ' + U.plural(ne, 'temporada', 'temporadas') + '</span>' : '<span>Escolha as temporadas</span>'; }
      var temCol = !serie && grupo.length > 1; cl.style.display = temCol ? '' : 'none';
      if (!temCol) return;
      if (!cl.firstChild) cl.innerHTML = '<h4><span>Outros que você pode pedir</span></h4>' + grupo.map(function (x) { var c = cartaz(x), s = estadoPed(x); return '<div class="cp"' + (c ? ' style="background-image:' + esc(fundo(c)) + '"' : '') + '>' + (c ? '' : '<b>' + esc(x.Name) + '</b>') + (s ? '<span class="ep">' + s + '</span>' : '') + '</div>'; }).join('');
      var ini = Math.max(0, nc - 5), ps = cl.querySelectorAll('.cp');
      for (var j = 0; j < ps.length; j++) {
        ps[j].classList.toggle('foco', j === nc);
        ps[j].style.transform = 'translate3d(' + (80 + (j - ini) * 219 - (j < nc ? 15 : 0) + (j > nc ? 15 : 0)) + 'px,0,0) scale(' + (j === nc ? 1 : .873) + ')';
      }
      cl.style.transform = 'translate3d(0,' + (naCol ? 660 : Math.min(1002, Math.max(800, y0 + n * 69 + 20))) + 'px,0)';
    };
    async function refazer(estado) {
      sujarPed(); p.novoEstado = estado;
      try { p.f = await ficha(f, true); } catch (e) { console.warn('[pobreflix] tv, pedidos', e); }
      /* os cartazes das telas de tras acompanham */
      pilha.forEach(function (x) { (x.its || []).forEach(function (y) { if (y.pf && !y.ped && y.pf.Tipo === p.f.Tipo && y.pf.Id === p.f.Id) y.pf.Estado = p.f.Estado; }); });
      montar(); if (P() === p) p.pintar();
    }
    async function agirUma(fazer) { if (p.indo) return; p.indo = true; try { await fazer(); } catch (e) { falhaPed(e, 'Este título já foi pedido.'); if (e && e.status === 409) await refazer(null); } finally { p.indo = false; } }
    function pedir(temps) {
      return agirUma(async function () {
        await U.mandar('POST', '', { Tipo: f.Tipo, Id: f.Id, Temporadas: temps });
        p.esc = {}; p.k = 0; p.zona = 'l'; await refazer(null);
        /* pedido de administrador ja nasce aprovado */
        abrirCaixa('Pedido enviado!', [{ n: 'Continuar' }, { n: 'Ver meus pedidos', faz: verMeus }], { i: I.ok, t: '"' + f.Nome + '"' + (p.f.Meu ? ' está esperando aprovação. Acompanhe em Meus pedidos.' : ' foi pedido. Acompanhe em Meus pedidos.') });
      });
    }
    function cancelar(num) { return agirUma(async function () { await U.mandar('DELETE', num); avisar('Pedido cancelado'); if (it.ped === 'meus') { sujarPed(); ficha(f, true).catch(function () {}); if (P() === p) voltar(); } else await refazer(''); }); }
    function esconder() { return agirUma(async function () { await U.mandar('POST', it.pf.Numero + '/Esconder'); avisar('Removido do histórico'); sujarPed(); if (P() === p) voltar(); }); }
    p.tecla = function (k) {
      var r = p.rows[p.k], bar = comTemp && p.pode, n = p.rows.length;
      if (p.zona === 'col') {
        if (k === 'esq' && nc) nc--; else if (k === 'dir' && nc < grupo.length - 1) nc++; else if (k === 'cima') p.zona = 'l';
        else if (k === 'ok') { abrirPedir(grupo[nc], grupo); return true; }
      } else if (p.zona === 'bt') {
        if (k === 'cima' || k === 'esq') p.zona = 'l';
        else if (k === 'ok') { var e = escolhidas(); if (e.length) pedir(e); else avisar('Escolha pelo menos uma temporada.'); return true; }
      }
      else if (k === 'cima') { if (p.k) p.k--; }
      else if (k === 'baixo') { if (p.k < n - 1) p.k++; else if (bar) p.zona = 'bt'; else if (!serie && grupo.length > 1) p.zona = 'col'; }
      else if (k === 'dir') { if (bar) p.zona = 'bt'; }
      else if (k === 'ok' && r) {
        if (r.faz) { rodar(r.faz); return true; }
        if (!p.pode || r.preso) return true;
        if (r.todas) { var tudo = escolhidas().length < livres.length; livres.forEach(function (t) { p.esc[t.Numero] = tudo; }); } else p.esc[r.t] = !p.esc[r.t];
      }
      p.pintar(); return true;
    };
    montar();
    /* comeca na primeira temporada que da para pedir */
    if (comTemp && p.pode) for (var i = 0; i < p.rows.length; i++) if (p.rows[i].todas || p.rows[i].t && !p.rows[i].preso) { p.k = i; break; }
    p.reaparecer = function () { p.pintar(); };
    return p;
  }

  /* ---------- procurar um titulo para pedir (a partir da busca) ---------- */
  async function procurarPedir(q) {
    if (ocupado) return; ocupado = true;
    var tr = setTimeout(function () { roda(true); }, 400);
    try {
      await ligarPed();
      var COL = 6, n = 1, r = await U.ler('Buscar', { q: q, pagina: 1 }), vistos = {}, indo = false;
      function novos(l) { return l.filter(function (t) { var k = t.Tipo + t.Id; return vistos[k] ? false : (vistos[k] = true); }).map(function (t) { return paraPedir(t); }); }
      var its = novos(r.Titulos);
      if (!its.length) { abrir(recado('Nenhum resultado para "' + q + '"', 'Confira se o nome está certo ou tente o título original.'), 'lado'); return; }
      var p = { its: its, g: 0, linhas: [], el: el('<div class="pag pdg"><h1>Fazer um pedido: "' + esc(q) + '"</h1><div class="mt"></div><div class="gr"><div><div class="cx"></div></div></div></div>') };
      var cx = p.el.querySelector('.cx'), mt = p.el.querySelector('.mt');
      p.pintar = function () {
        while (cx.children.length < its.length) {
          var it = its[cx.children.length], c = cartaz(it);
          cx.appendChild(el('<div class="cz" style="background-image:' + esc(fundo(c)) + '">' + (c ? '' : '<b>' + esc(it.Name) + '</b>') + '<span class="ep"></span></div>'));
        }
        [].forEach.call(cx.children, function (d, i) { d.classList.toggle('foco', i === p.g); var s = estadoPed(its[i]), e = d.lastChild; e.textContent = s; e.style.display = s ? '' : 'none'; });
        cx.parentNode.style.transform = 'translate3d(0,' + -Math.floor(p.g / COL) * 420 + 'px,0)';
        mt.innerHTML = '<b>' + esc(its[p.g].Name) + '</b><em>•</em>' + infoPed(its[p.g]);
        if (p.g > its.length - COL * 2 && n < r.Paginas && !indo) {
          indo = true;
          U.ler('Buscar', { q: q, pagina: n + 1 }).then(function (x) { n++; indo = false; its.push.apply(its, novos(x.Titulos)); if (P() === p) p.pintar(); }).catch(function (e) { console.warn('[pobreflix] tv, pedidos', e); });
        }
      };
      p.tecla = function (k) {
        if (k === 'esq') { if (p.g % COL) p.g--; } else if (k === 'dir') { if (p.g % COL < COL - 1 && p.g < its.length - 1) p.g++; }
        else if (k === 'cima') { if (p.g >= COL) p.g -= COL; } else if (k === 'baixo') { if (Math.floor(p.g / COL) < Math.floor((its.length - 1) / COL)) p.g = Math.min(its.length - 1, p.g + COL); }
        else if (k === 'ok') { abrirPedir(its[p.g], its); return true; }
        p.pintar(); return true;
      };
      p.reaparecer = p.pintar; abrir(p, 'lado');
    } catch (e) { falhaPed(e); }
    finally { clearTimeout(tr); roda(false); ocupado = false; }
  }

  /* ---------- Conta ----------
     So o que faz sentido no sofa; o resto continua nos ajustes completos */
  async function abrirConta() {
    if (ocupado) return; ocupado = true;
    var u;
    try { u = await A.getUser(uid()); } catch (e) { avisar('Não foi possível abrir a sua conta. Tente de novo.'); return; } finally { ocupado = false; }
    var C = u.Configuration || {};
    function lingua(v) { return [['', 'Qualquer idioma'], [/^(por|pob|pt)/.test(v || '') ? v : 'por', 'Português'], ['eng', 'Inglês'], ['spa', 'Espanhol'], ['jpn', 'Japonês']].concat(!v || /^(por|pob|pt|eng|spa|jpn)/.test(v) ? [] : [[v, v.toUpperCase()]]); }
    var MODOS = [['Smart', 'Quando o áudio for em outro idioma'], ['Always', 'Sempre'], ['OnlyForced', 'Só nas falas em outro idioma'], ['Default', 'Como vier no vídeo'], ['None', 'Nunca']];
    async function gravar(k, v) {
      var antes = C, novo = Object.assign({}, C); novo[k] = v; C = novo; p.pintar();
      try { await A.updateUserConfiguration(uid(), novo); } catch (e) { console.warn('[pobreflix] tv, conta', e); C = antes; if (P() === p) p.pintar(); avisar('Não foi possível salvar. Tente de novo.'); }
    }
    function liga(n, s, k, padrao) { var on = C[k] == null ? padrao : !!C[k]; return { n: n, s: s, on: on, faz: function () { return gravar(k, !on); } }; }
    function escolhe(n, s, k, ops) {
      var a = 0; ops.forEach(function (o, i) { if (o[0] === (C[k] || '')) a = i; });
      return { n: n, s: s, v: ops[a][1], faz: function () { abrirCaixa(n, ops.map(function (o, i) { return { n: o[1], i: i === a ? I.ok : '', faz: function () { gravar(k, o[0]); } }; }), { f: a }); } };
    }
    function secoes() {
      return [
        { n: 'Perfil', l: [
          X.foto ? { n: 'Foto do perfil', s: 'Escolha entre as fotos prontas', foto: true, faz: function () { if (!X.foto()) avisar('As fotos ainda estão carregando. Tente de novo.'); } } : null,
          { n: 'Trocar de perfil', s: window.PFCT && window.PFCT.temPerfis() ? 'Escolha quem está assistindo' : 'Sai de ' + u.Name + ' nesta TV', faz: function () { itensPerfil()[0].faz(); } }], p: 'A senha você troca no celular ou no computador.' },
        { n: 'Reprodução', l: [
          escolhe('Idioma do áudio', 'O preferido, quando o vídeo tiver', 'AudioLanguagePreference', lingua(C.AudioLanguagePreference)),
          liga('Próximo episódio automático', 'Começa sozinho quando o episódio acaba', 'EnableNextEpisodeAutoPlay', true),
          liga('Lembrar o áudio escolhido', 'Usa a mesma escolha no episódio seguinte', 'RememberAudioSelections', true),
          { n: 'Prévias e início automático', s: 'Vale só para esta TV', on: previaLigada(), faz: function () { try { localStorage.setItem('pf-tv-previa', previaLigada() ? 'nao' : 'sim'); } catch (e) { /* sem memoria */ } p.pintar(); } }] },
        { n: 'Legendas', l: [
          escolhe('Idioma das legendas', 'O preferido, quando o vídeo tiver', 'SubtitleLanguagePreference', lingua(C.SubtitleLanguagePreference)),
          escolhe('Mostrar legendas', 'Quando elas aparecem sozinhas', 'SubtitleMode', MODOS),
          liga('Lembrar a legenda escolhida', 'Usa a mesma escolha no episódio seguinte', 'RememberSubtitleSelections', true)] },
        { n: 'Mais ajustes', l: [{ n: 'Abrir os ajustes completos', s: 'Tela do Jellyfin, com todas as opções', faz: function () { location.hash = '#/mypreferencesmenu'; } }] }
      ].map(function (x) { x.l = x.l.filter(Boolean); return x; });
    }
    var p = { linhas: [], s: 0, k: 0, zona: 'esq', el: el('<div class="pag cta"><h1>Conta</h1><div class="esq"></div><div class="dir"><h2></h2><div></div><p></p></div></div>') };
    var esq = p.el.querySelector('.esq'), dir = p.el.querySelector('.dir');
    esq.innerHTML = secoes().map(function (x) { return '<div class="li"><span>' + x.n + '</span></div>'; }).join('');
    p.pintar = function () {
      var S = secoes(), s = S[p.s];
      [].forEach.call(esq.children, function (d, i) { d.classList.toggle('foco', p.zona === 'esq' && i === p.s); d.classList.toggle('sel', p.zona !== 'esq' && i === p.s); d.style.transform = 'translate3d(0,' + (262 + i * 76) + 'px,0)'; });
      dir.classList.toggle('apg', p.zona === 'esq');
      dir.children[0].textContent = s.n; dir.children[2].textContent = s.p || '';
      dir.children[1].innerHTML = s.l.map(function (o, i) {
        return '<div class="opc' + (p.zona === 'dir' && i === p.k ? ' foco' : '') + '"><div><b>' + esc(o.n) + '</b><small>' + esc(o.s) + '</small></div>' +
          (o.foto ? '<i class="fot" style="background-image:' + esc(menuEl.querySelector('.eu').style.backgroundImage || 'none') + '"></i>' : o.on != null ? '<i class="chv' + (o.on ? ' on' : '') + '"></i><u>' + (o.on ? 'Ligado' : 'Desligado') + '</u>' : '<u>' + esc(o.v || '') + '</u>') + '</div>';
      }).join('');
    };
    p.tecla = function (k) {
      var S = secoes(), n = S[p.s].l.length;
      if (p.zona === 'esq') { if (k === 'cima') p.s = Math.max(0, p.s - 1); else if (k === 'baixo') p.s = Math.min(S.length - 1, p.s + 1); else if (k === 'dir' || k === 'ok') { p.zona = 'dir'; p.k = 0; } }
      else if (k === 'esq') p.zona = 'esq'; else if (k === 'cima') p.k = Math.max(0, p.k - 1); else if (k === 'baixo') p.k = Math.min(n - 1, p.k + 1);
      else if (k === 'ok') { rodar(S[p.s].l[p.k].faz); return true; }
      p.pintar(); return true;
    };
    mFoco = -1; abrir(p, 'lado');
  }

  /* ---------- caixas e avisos ---------- */
  function abrirCaixa(titulo, bts, op) {
    op = op || {};
    caixa = { bts: bts, f: op.f || 0, el: el('<div class="veu"><div class="cxa">' + (op.i || '') + '<h1>' + esc(titulo) + '</h1>' + (op.t ? '<p>' + esc(op.t) + '</p>' : '') + '<div></div></div></div>') };
    raiz.appendChild(caixa.el); pintarCaixa();
  }
  function pintarCaixa() { caixa.el.querySelector('.cxa').lastElementChild.innerHTML = caixa.bts.map(function (b, i) { return '<div class="bt' + (i === caixa.f ? ' foco' : '') + '">' + (b.i || '') + '<span>' + esc(b.n) + '</span></div>'; }).join(''); }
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
      else { if (!okLongo && okEm && Date.now() - okEm > 550) { var p1 = P(), l1 = p1 && p1.linhas[p1.r]; if (!caixa && mFoco < 0 && l1 && l1.l && !l1.l[l1.f].pf) { okLongo = true; caixaCartao(l1.l[l1.f], l1); } } return; }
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
    if (mFoco === 0 && k !== 'dir') {
      if (k === 'cima') pFoco--; else if (k === 'baixo') pFoco++;
      else if (k === 'voltar') { mFoco = mSel + 1; pFoco = 0; }
      else if (k === 'ok') { var it = itensPerfil()[pFoco]; it.faz(); }
      return pintarMenu();
    }
    if (mFoco >= 0) {
      if (k === 'esq' || k === 'dir') {
        var f0 = mFoco; mFoco = Math.max(0, Math.min(menu.length, mFoco + (k === 'dir' ? 1 : -1))); if (f0 === mFoco) return;
        clearTimeout(tMenu); pFoco = 0;
        if (mFoco && mFoco - 1 !== mSel) tMenu = setTimeout(function () { irMenu(mFoco - 1, true); }, 560);
      } else if (k === 'ok' || k === 'baixo') return entrarPagina();
      else if (k === 'voltar') { if (mSel !== 1 || mFoco !== 2) { mFoco = 2; if (mSel !== 1) return irMenu(1, true); } else return caixaSair(); }
      return pintarMenu();
    }
    if (k === 'voltar') {
      if (pilha.length > 1) return voltar();
      p.linhas.forEach(function (x) { if (x.bot) x.nb = null; });
      p.r = 0; mFoco = mSel + 1; pintarMenu(); return pintar();
    }
    if (p.tecla) { if (!p.tecla(k) && k === 'cima' && pilha.length === 1) { mFoco = mSel + 1; pintarMenu(); pintar(); } return; }
    var l = p.linhas[p.r]; if (!l) return;
    if (l.tecla && l.tecla(k)) return pintar(p);
    var n = (l.l || l.bts).length;
    if (k === 'esq' && l.f > 0) l.f--;
    else if (k === 'dir' && l.f < n - 1) l.f++;
    else if (k === 'cima') { if (p.r) p.r--; else if (pilha.length === 1 && !seguido) { mFoco = mSel + 1; pintarMenu(); } else return; }
    else if (k === 'baixo') { if (p.r < p.linhas.length - 1) p.r++; else return; }
    else if (k === 'ok') { if (l.bts) { var r = l.bts[l.f].faz(); if (r && r.catch) r.catch(function (e) { console.warn('[pobreflix] tv, botao', e); avisar('Não deu certo. Tente de novo.'); }); } else abrirTitulo(l.l[l.f]); return; }
    else if (k === 'play') return tocar(l.l ? l.l[l.f] : l.hero);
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
    var on = naInicial() && !document.getElementById('pf-fotos') && !document.getElementById('pf-quem');
    h.classList.toggle('pf-tv-on', on);
    if (!on) { estava = false; pararPrevia(); mandar('pronto'); return; }
    if (usuarioDe !== u) {
      if (aprontando) return; aprontando = true; usuarioDe = u; guardadas = {}; pilha = []; pagEl.innerHTML = ''; fecharCaixa(); roda(true); mFoco = -1;
      montarTopo().then(function () { return irMenu(1); }).then(function () { setTimeout(preparar, 1500); }).catch(function (e) { console.warn('[pobreflix] tv', e); usuarioDe = null; }).then(function () { aprontando = false; mandar('pronto'); });
    } else if (!estava && emVideo) { emVideo = false; atualizar(); }
    if (!estava && document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    estava = true;
  };
  /* voltou do video: o ponto e a fileira Continuar assistindo mudaram */
  async function atualizar() {
    roda(false); indoTocar = 0; pilha.forEach(function (x) { x.el.classList.remove('indo'); });
    delete guardadas.meu;
    var p = P(), g = guardadas.inicio;
    try {
      if (p && p.titulo) {
        await p.recarregar();
      } else if (p && p.voltou) { p.voltou(); var b = pilha[pilha.length - 2]; if (b && b.titulo) await b.recarregar(); }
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
