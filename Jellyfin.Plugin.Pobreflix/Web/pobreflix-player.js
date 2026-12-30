/* Player do Pobreflix para Jellyfin 12.x (cliente web).
   Desenha os controles por cima do video e comanda o player do proprio Jellyfin,
   que continua cuidando de legenda, transcodificacao, atalhos e progresso. */
(function () {
  'use strict';
  if (window.PobreflixPlayer) return;
  window.PobreflixPlayer = { rotulos: rotulos };

  var T = 1e7; /* ticks por segundo */
  var ESPERA_CONTROLES = 3000, ESPERA_PAUSA = 8000, CONTAGEM = 10, SKIP_VISIVEL = 8;
  var VELS = [0.5, 0.75, 1, 1.25, 1.5];
  var P = null; /* player ativo */
  /* "ainda esta assistindo?": 3 episodios seguidos sem ninguem mexer; no seguinte, aos 2 minutos, pausa e pergunta */
  var SEGUIDOS = 3, AINDA_EM = 120, AINDA = !document.currentScript || document.currentScript.getAttribute('data-ainda') !== '0';
  function svg(d, extra) { return '<svg viewBox="0 0 40 40" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>'; }
  var DEZ = '<text x="20" y="26" text-anchor="middle">10</text>';
  var I = {
    voltar: svg('<path d="M35 20H6M17 8 5 20l12 12"/>'),
    pausa: svg('<g class="ch"><rect x="8" y="5" width="8.5" height="30" rx="1"/><rect x="23.5" y="5" width="8.5" height="30" rx="1"/></g>'),
    play: svg('<path class="ch" d="M10 5.5v29L34 20z"/>'),
    r10: svg('<path d="M9 9.500A16 16 0 1 0 20 5"/><path d="M19.500 .500 15 5l4.500 4.500"/>' + DEZ),
    f10: svg('<path d="M31 9.500A16 16 0 1 1 20 5"/><path d="M20.500 .500 25 5l-4.500 4.500"/>' + DEZ),
    vol: svg('<path d="M3 14.500v11h7L19 33V7l-9 7.500z"/><path class="o1" d="M25 14a9 9 0 0 1 0 12"/><path class="o2" d="M30 9a16 16 0 0 1 0 22"/><path class="ox" d="M26 15l10 10M36 15 26 25"/>'),
    prox: svg('<path d="M7 7v26l20-13zM33.500 7v26"/>'),
    eps: svg('<rect x="3" y="18" width="25" height="15" rx="1.500"/><path d="M8.500 12.500H32a2 2 0 0 1 2 2V27M14 7h22a2 2 0 0 1 2 2v12"/>'),
    leg: svg('<path d="M4 6h32v23H25v6l-8-6H4z"/><path d="M10 14h9M24 14h6M10 21h5M20 21h10"/>'),
    vel: svg('<path d="M9.500 33A16 16 0 1 1 30.500 33"/><path d="M20 22 27 14"/><circle class="ch" cx="20" cy="22" r="2.400"/>'),
    cfg: svg('<circle cx="20" cy="20" r="5.500"/><path d="M17 4h6l1 4.700 3.300 1.900 4.600-1.500 3 5.200-3.600 3.200v3.800l3.600 3.200-3 5.200-4.600-1.500L24 31.300 23 36h-6l-1-4.700-3.300-1.900-4.600 1.500-3-5.200 3.600-3.200v-3.800L5.100 14.300l3-5.200 4.600 1.500L16 8.700z"/>'),
    seta: svg('<path d="M15 9l11 11-11 11"/>'),
    cheia: svg('<path d="M3 14V6h9M28 6h9v8M37 26v8h-9M12 34H3v-8"/>'),
    sair: svg('<path d="M12 5v9H3M37 14h-9V5M28 35v-9h9M3 26h9v9"/>'),
    cast: svg('<path d="M4 13V7h32v26H23M4 19a14 14 0 0 1 14 14M4 26a7 7 0 0 1 7 7"/>'),
    x: svg('<path d="M9 9l22 22M31 9 9 31"/>'),
    /* os tres do aviso: tocar, do inicio e sair */
    aPlay: svg('<path class="ch" d="M9 4.600v30.800a1.500 1.500 0 0 0 2.200 1.300L39 21.300a1.500 1.500 0 0 0 0-2.600L11.200 3.300A1.500 1.500 0 0 0 9 4.600z"/>'),
    aIni: svg('<path d="M5 5v30M34.500 6.600v26.800a.800.800 0 0 1-1.200.700L13 21a1.200 1.200 0 0 1 0-2L33.300 5.900a.800.800 0 0 1 1.200.700z"/>'),
    aSair: svg('<path d="M5 5l30 30M35 5 5 35"/>')
  };

  var CSS = [
    /* esconde os controles originais, que continuam existindo e recebendo os cliques */
    'html.pf-pl-on #videoOsdPage .videoOsdBottom,html.pf-pl-on #videoOsdPage .upNextContainer,html.pf-pl-on .skinHeader,html.pf-pl-on .videoOsd-appBar,html.pf-pl-on .skip-button-container,html.pf-pl-on #pf-mob{visibility:hidden!important;pointer-events:none!important}',
    'html.pf-pl-on .videoSubtitles{transition:transform .2s}html.pf-pl-ctl .videoSubtitles{transform:translateY(-7.5rem)}',
    'html.pf-pl-on .htmlvideoplayer::-webkit-media-text-track-container{transition:transform .2s}html.pf-pl-ctl .htmlvideoplayer::-webkit-media-text-track-container{transform:translateY(-15%)}',
    '@media(max-height:430px){html.pf-pl-ctl .videoSubtitles{transform:translateY(-5rem)}html.pf-pl-ctl .htmlvideoplayer::-webkit-media-text-track-container{transform:translateY(-7%)}}',
    /* menus do Jellyfin (qualidade, transmitir): os botoes que serviam de ancora estao escondidos */
    'html.pf-pl-on .actionSheet.dialog{position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:0!important;margin:auto!important;width:fit-content!important;height:fit-content!important;max-width:94vw;max-height:90vh!important;overflow-y:auto}',
    'html.pf-pl-parado .videoSubtitles,html.pf-pl-parado .htmlvideoplayer::-webkit-media-text-track-container{opacity:0}',
    '#pf-pl{--u:clamp(30px,2.6vw,58px);--se:env(safe-area-inset-left,0px);--sd:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--st:env(safe-area-inset-top,0px);',
    ' position:fixed;top:0;right:0;bottom:0;left:0;z-index:1100;color:#fff;font-family:"Helvetica Neue",Arial,sans-serif;font-size:clamp(14px,1.17vw,26px);line-height:1.25;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;cursor:none}',
    '#pf-pl.ctl,#pf-pl.menu{cursor:default}',
    '#pf-pl *{box-sizing:border-box}',
    '#pf-pl button{background:none;border:0;padding:0;margin:0;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '#pf-pl button:focus{outline:none}#pf-pl button:focus-visible{outline:2px solid #fff;outline-offset:3px;border-radius:4px}',
    '#pf-pl [hidden]{display:none!important}',
    '#pf-pl svg{display:block;width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}',
    '#pf-pl svg text{fill:currentColor;stroke:none;font:700 13px Arial,sans-serif}#pf-pl svg .ch{fill:currentColor;stroke:none}',
    '#pf-pl .toque{position:absolute;top:0;right:0;bottom:0;left:0;touch-action:manipulation}',
    '#pf-pl .some{opacity:0;pointer-events:none;transition:opacity .2s}#pf-pl.ctl .some{opacity:1}#pf-pl.ctl .some>*{pointer-events:auto}',
    '#pf-pl .topo{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:.8em;padding:calc(1.75vw + var(--st)) calc(1.75vw + var(--sd)) 3em calc(1.75vw + var(--se));background:linear-gradient(to bottom,rgba(0,0,0,.6),transparent)}',
    '#pf-pl .topo .tit{flex:1;text-align:center;visibility:hidden}',
    '#pf-pl .bt{width:var(--u);height:var(--u);flex:none;transition:transform .15s}',
    '@media(hover:hover){#pf-pl .bt:hover{transform:scale(1.3)}}#pf-pl .bt.ab{transform:scale(1.3)}#pf-pl .bt.pulo{animation:pfpl-p .3s}@keyframes pfpl-p{40%{transform:scale(1.15) rotate(var(--g,-25deg))}}',
    '#pf-pl .base{position:absolute;left:0;right:0;bottom:0;padding:7em calc(2.6vw + var(--sd)) calc(2.2vw + var(--sb)) calc(1.2vw + var(--se));background:linear-gradient(to top,rgba(0,0,0,.88),transparent)}',
    /* barra do tempo */
    '#pf-pl .faixa{display:flex;align-items:center;gap:1em;margin-bottom:1.7vw}#pf-pl.menu:not(.m) .faixa{visibility:hidden}',
    '#pf-pl .barra{position:relative;flex:1;height:20px;cursor:pointer;touch-action:none}',
    '#pf-pl .tr{position:absolute;left:0;right:0;top:50%;height:3px;margin-top:-1.5px;background:rgba(255,255,255,.38);transition:height .2s,margin .2s}',
    '#pf-pl .barra:hover .tr,#pf-pl .barra.arr .tr{height:7px;margin-top:-3.5px}',
    '#pf-pl .tr i,#pf-pl .tr b{position:absolute;left:0;top:0;bottom:0;width:0}#pf-pl .tr i{background:rgba(255,255,255,.55)}#pf-pl .tr b{background:#e50914}',
    '#pf-pl .bola{position:absolute;top:50%;width:14px;height:14px;margin:-7px;border-radius:50%;background:#e50914;transition:transform .2s}#pf-pl .barra.arr .bola{transform:scale(1.4)}',
    '#pf-pl .dica{position:absolute;bottom:24px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}',
    '#pf-pl .dica .mini{background:#000 no-repeat;box-shadow:0 2px 12px rgba(0,0,0,.6)}#pf-pl .dica span{background:#262626;border-radius:14px;font-size:.8em;font-weight:700;padding:.45em .9em}',
    '#pf-pl .resta{font-size:.82em;min-width:3em;text-align:right;font-variant-numeric:tabular-nums}',
    /* linha de botoes (PC) */
    '#pf-pl .faixa{margin-right:-1.4vw}#pf-pl.m .faixa{margin-right:0}#pf-pl .linha{display:flex;align-items:center;gap:2.2vw}#pf-pl .linha [data-a=cfg]{margin-left:1.7vw}#pf-pl .linha .tit{flex:1;min-width:0;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pf-pl .volc{position:relative;flex:none}#pf-pl .volp{position:absolute;left:50%;bottom:100%;width:2.2em;height:9.5em;margin-left:-1.1em;padding:1.1em 0;background:#262626;border-radius:4px;cursor:pointer;touch-action:none;display:none}',
    '#pf-pl .volp:before{content:"";position:absolute;left:0;right:0;top:100%;height:.8em}#pf-pl .volc:hover .volp,#pf-pl .volp.arr{display:block}',
    '#pf-pl .volp div{position:relative;width:.45em;height:100%;margin:auto;background:#7a7a7a}#pf-pl .volp b{position:absolute;left:0;right:0;bottom:0;background:#e50914}#pf-pl .volp b:after{content:"";position:absolute;left:50%;top:0;width:1em;height:1em;margin:-.5em;border-radius:50%;background:#e50914}',
    '#pf-pl .ox{display:none}#pf-pl .v1 .o2,#pf-pl .v0 .o1,#pf-pl .v0 .o2{display:none}#pf-pl .v0 .ox{display:inline}',
    /* centro e rodape (celular) */
    '#pf-pl .centro,#pf-pl .rodape,#pf-pl:not(.m) .so-m{display:none}',
    '#pf-pl.m .linha,#pf-pl.m .topo .so-pc{display:none}',
    '#pf-pl.m{--u:28px;font-size:15px}',
    '#pf-pl.m .fundo{position:absolute;top:0;right:0;bottom:0;left:0;background:rgba(0,0,0,.45)}',
    '#pf-pl.m .topo{background:none;padding:calc(14px + var(--st)) calc(20px + var(--sd)) 10px calc(20px + var(--se))}#pf-pl.m .topo .tit{visibility:visible;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pf-pl.m .topo .bt,#pf-pl.m .centro .bt{position:relative}#pf-pl.m .topo .bt:after,#pf-pl.m .centro .bt:after{content:"";position:absolute;top:-10px;right:-10px;bottom:-10px;left:-10px}',
    '#pf-pl.m .centro{position:absolute;left:0;right:0;top:50%;display:flex;justify-content:center;align-items:center;gap:min(17vw,130px);transform:translateY(-50%);height:0}',
    '#pf-pl.m .centro .bt{width:46px;height:46px}#pf-pl.m .centro .bt.pp{width:56px;height:56px}',
    '#pf-pl.m .base{background:none;padding:0 calc(20px + var(--sd)) calc(14px + var(--sb)) calc(20px + var(--se))}',
    '#pf-pl.m .faixa{margin-bottom:8px;gap:14px}#pf-pl.m .barra{height:32px}#pf-pl.m .resta{font-size:14px}',
    '#pf-pl.m .rodape{display:flex;justify-content:space-around;gap:4px}',
    '#pf-pl.m .rodape button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 6px;font-size:14px;white-space:nowrap}#pf-pl.m .rodape svg{width:22px;height:22px;flex:none}',
    '@media(max-width:560px){#pf-pl.m .rodape{gap:2px}#pf-pl.m .rodape button{flex:1 1 0;min-width:0;flex-direction:column;justify-content:flex-start;gap:5px;font-size:11.5px;line-height:1.15;white-space:normal;padding:4px 0}@media(max-width:350px){#pf-pl.m .rodape button{font-size:10.5px}}#pf-pl.m .rodape svg{width:24px;height:24px}#pf-pl.m .centro{gap:15vw}}',
    /* menus */
    '#pf-pl .pop{position:absolute;right:calc(1vw + var(--sd));bottom:calc(5.4vw + var(--sb));background:#262626;border-radius:7px;display:flex;flex-direction:column;max-height:calc(100% - 13vw);overflow:hidden;cursor:default}',
    '#pf-pl .pop h3{margin:0;font-size:1.16em;font-weight:600}#pf-pl .rol{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:#777 transparent}',
    '#pf-pl .fechar{display:none}',
    '#pf-pl .pop.al{width:min(37em,92vw)}#pf-pl .cols{display:flex;min-height:0;flex:1}#pf-pl .col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;padding:1.1em 0 .6em}#pf-pl .col h3{padding:0 1em .8em 2.08em}',
    '#pf-pl .col .rol{max-height:17em}',
    '#pf-pl .op{position:relative;display:block;width:100%;text-align:left;padding:.75em 1em .75em 2.6em!important;font-size:.93em!important;color:#b3b3b3!important}#pf-pl .op:hover{background:#3a3a3a!important;color:#fff!important}',
    '#pf-pl .op.s{color:#fff!important;font-weight:600}#pf-pl .op.s:before{content:"";position:absolute;left:1.05em;top:.85em;width:.4em;height:.72em;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(40deg)}',
    '#pf-pl .pop.ve{width:min(41em,92vw);padding:1.5em 1.5em 1.1em}#pf-pl .vels{position:relative;display:flex;justify-content:space-between;margin:1.7em 0 .8em}#pf-pl .vels:before{content:"";position:absolute;left:10%;right:10%;top:.95em;height:2px;background:#666}',
    '#pf-pl .vels button{position:relative;flex:1 1 0;padding-top:2.7em;color:#b3b3b3}#pf-pl .vels button:before{content:"";position:absolute;left:50%;top:.62em;width:.7em;height:.7em;margin-left:-.35em;border-radius:50%;background:#d0d0d0}',
    '#pf-pl .vels .s{color:#fff;font-weight:600}#pf-pl .vels .s:before{background:#fff;width:.9em;height:.9em;margin-left:-.45em;top:.52em;box-shadow:0 0 0 .3em #262626,0 0 0 .45em #ddd}',
    '#pf-pl .pop.cf{width:min(27em,92vw)}#pf-pl .cf .corpo{display:flex;flex-direction:column;min-height:0}#pf-pl .cf h3,#pf-pl .cf .cab{padding:1em .96em .65em;font-size:1.16em;font-weight:600}#pf-pl .cf .cab{display:flex;align-items:center;gap:.7em;width:100%;text-align:left}#pf-pl .cf .cab svg{width:1em;height:1em;flex:none}#pf-pl .cf .rol{padding-bottom:.6em}',
    '#pf-pl .aj{display:flex;align-items:center;gap:.8em;width:100%;padding:.75em 1.2em!important;text-align:left;font-size:.93em!important}#pf-pl .aj:hover{background:#3a3a3a!important}#pf-pl .aj span{flex:1;min-width:0}#pf-pl .aj em{font-style:normal;color:#b3b3b3;text-align:right}#pf-pl .aj svg{width:.9em;height:.9em;flex:none;color:#b3b3b3}#pf-pl .aj:disabled{opacity:.45;cursor:default}',
    '#pf-pl .desl{display:flex;align-items:center;justify-content:center;gap:.6em;padding:.6em 1.2em}#pf-pl .desl button{flex:none;min-width:3.4em;padding:.6em .5em;border-radius:4px;background:#3a3a3a}#pf-pl .desl button:hover{background:#4d4d4d}#pf-pl .desl b{min-width:4.2em;text-align:center;font-size:1.16em;font-variant-numeric:tabular-nums}#pf-pl .cf p{margin:0;padding:.3em 1.2em .8em;color:#b3b3b3;font-size:.86em;line-height:1.4}',
    '#pf-pl .dados{position:absolute;z-index:2;left:calc(1.75vw + var(--se));top:calc(2.4vw + var(--u) + var(--st));width:min(27em,calc(100% - 3.5vw));max-height:calc(100% - 12em);overflow-y:auto;background:rgba(38,38,38,.94);border-radius:7px;padding:.9em 1.2em 1em;font-size:.86em;cursor:default}#pf-pl .dados .x{position:absolute;right:.5em;top:.5em;width:2.4em;height:2.4em;padding:.7em}#pf-pl .dados h4{margin:.8em 0 .25em;font-size:1em}#pf-pl .dados h4:first-of-type{margin-top:0}#pf-pl .dados div{display:flex;gap:1em;line-height:1.5}#pf-pl .dados div span{color:#b3b3b3;flex:none;width:9.5em}#pf-pl .dados div b{font-weight:400;min-width:0;overflow-wrap:anywhere}',
    '#pf-pl.m .dados{top:calc(60px + var(--st));left:calc(16px + var(--se));width:min(360px,calc(100% - 32px));font-size:12.5px;max-height:calc(100% - 172px - var(--sb))}#pf-pl.m .dados .x{width:40px;height:40px;padding:12px;right:0;top:0}#pf-pl.menu .dados{display:none}',
    '#pf-pl .pop.ep{width:min(44em,94vw);height:min(34em,calc(100% - 13vw))}#pf-pl .ep .cab{display:flex;align-items:center;gap:.7em;padding:.75em 1.2em;font-size:1.25em;font-weight:600;text-align:left;width:100%}#pf-pl .ep .cab svg{width:1em;height:1em;flex:none}',
    '#pf-pl .ep .rol{flex:1;min-height:0}#pf-pl .e{border:3px solid transparent}#pf-pl .e>button{display:flex;align-items:center;gap:1em;width:100%;min-height:4.1em;padding:.5em 1.5em .5em 2em;text-align:left;font-weight:600}#pf-pl .e>button:hover{background:#333}',
    '#pf-pl .e>button span:first-child{min-width:1.1em}#pf-pl .e>button .n{flex:1;min-width:0}#pf-pl .e em{flex:none;width:7em;height:2px;background:#7a7a7a;position:relative}#pf-pl .e em i{position:absolute;left:0;top:0;bottom:0;background:#e50914}',
    '#pf-pl .e .det{display:none}#pf-pl .e.ab{background:#141414;border-color:#fff}#pf-pl .e.ab>button{min-height:3.4em}#pf-pl .e.ab>button:hover{background:none}#pf-pl .e.ab .det{display:flex;gap:1.4em;padding:0 1.5em 1.4em}',
    '#pf-pl .e .cena{position:relative;flex:none;width:12.5em;aspect-ratio:16/9;background:#000 center/cover}#pf-pl .e .cena span{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;align-items:center;justify-content:center;font-weight:600}#pf-pl .e .cena svg{width:2.6em;height:2.6em;padding:.6em;border:1.5px solid #fff;border-radius:50%;background:rgba(0,0,0,.5)}#pf-pl .e.at .cena span{background:rgba(0,0,0,.55)}',
    '#pf-pl .e p{margin:0;font-size:.93em;line-height:1.35;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}',
    /* menus no celular: ocupam a tela */
    '#pf-pl.m .pop,#pf-pl.m .pop.ep{left:0;right:0;top:0;bottom:0;width:auto;height:auto;max-height:none;border-radius:0;background:rgba(20,20,20,.97);padding:calc(14px + var(--st)) calc(12px + var(--sd)) var(--sb) calc(12px + var(--se));z-index:3}',
    '#pf-pl.m .fechar{display:block;position:absolute;right:calc(14px + var(--sd));top:calc(12px + var(--st));width:44px;height:44px;padding:11px;z-index:2}',
    '#pf-pl.m .pop.ve{justify-content:center;align-items:stretch;padding-left:calc(20px + var(--se));padding-right:calc(20px + var(--sd))}#pf-pl.m .col .rol{max-height:none;flex:1}#pf-pl.m .op,#pf-pl.m .aj,#pf-pl.m .desl button{min-height:44px}#pf-pl.m .pop.cf .corpo{flex:1;width:100%;max-width:560px;margin:0 auto}#pf-pl.m .cf .cab,#pf-pl.m .cf h3{padding:10px 60px 14px 12px}',
    '#pf-pl.m .ep .cab{padding:10px 60px 14px 12px}#pf-pl.m .e>button{padding:.5em 12px}#pf-pl.m .e em{width:3.6em}#pf-pl.m .e.ab .det{padding:0 12px 14px;gap:14px}',
    '@media(max-width:560px){#pf-pl.m .cols{flex-direction:column}#pf-pl.m .col{flex:0 1 auto;max-height:50%}#pf-pl.m .e .cena{width:42%}#pf-pl.m .e p{-webkit-line-clamp:5}}',
    '#pf-pl.m.menu .some{opacity:0}#pf-pl.m.menu .some>*{pointer-events:none}',
    /* pular e proximo episodio */
    '#pf-pl .acao{position:absolute;right:calc(4vw + var(--sd));bottom:calc(5vw + var(--sb));display:flex;gap:.8em;transition:bottom .2s}#pf-pl.ctl .acao{bottom:calc(10.4vw + var(--sb))}#pf-pl.menu .acao{display:none}',
    '#pf-pl .acao button{position:relative;overflow:hidden;min-height:2.6em;padding:.6em 1.4em;border-radius:4px;font-weight:600;white-space:nowrap;background:rgba(30,30,30,.78)}#pf-pl .acao button:hover{background:rgba(75,75,75,.9)}',
    '#pf-pl .acao .pular{border:1px solid rgba(255,255,255,.75)}#pf-pl .acao .ir{background:#b5b5b5;color:#000}#pf-pl .acao .ir:hover{background:#c8c8c8}#pf-pl .acao .ir i{position:absolute;top:0;bottom:0;left:0;width:0;background:#fff}#pf-pl .acao .ir.cheio{background:#fff}#pf-pl .acao .ir span{position:relative;display:flex;align-items:center;gap:.5em}#pf-pl .acao .ir svg{width:1em;height:1em}',
    '#pf-pl.m .acao{right:calc(20px + var(--sd));bottom:calc(28px + var(--sb))}#pf-pl.m.ctl .acao{bottom:calc(112px + var(--sb))}#pf-pl.m .acao button{min-height:44px}',
    /* pausa */
    '#pf-pl .pausado{position:absolute;top:0;right:0;bottom:0;left:0;background:rgba(0,0,0,.72);opacity:0;pointer-events:none;transition:opacity .4s;display:flex;flex-direction:column;justify-content:center;padding:4vw calc(12vw + var(--sd)) 4vw calc(12vw + var(--se));color:#ccc}#pf-pl.parado .pausado{opacity:1}',
    '#pf-pl .pausado h2{margin:.1em 0 .05em;color:#fff;font-size:2.7em;font-weight:600;line-height:1.15}#pf-pl .pausado h4{margin:.15em 0;color:#fff;font-size:1.2em;font-weight:600}#pf-pl .pausado h4+h4{margin-top:.9em}#pf-pl .pausado p{margin:.6em 0 0;max-width:43em;font-size:.95em;line-height:1.4;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}',
    '#pf-pl .pausado .st{position:absolute;right:calc(11vw + var(--sd));bottom:calc(5vw + var(--sb))}',
    '#pf-pl.m .pausado{padding:20px calc(8vw + var(--sd)) 20px calc(8vw + var(--se));font-size:14px}#pf-pl.m .pausado h2{font-size:clamp(26px,6vw,36px)}@media(max-height:430px){#pf-pl.m .pausado p{-webkit-line-clamp:3}}#pf-pl.m .pausado .st{right:calc(8vw + var(--sd));bottom:calc(24px + var(--sb))}',
    /* carregando e toque duplo */
    '#pf-pl .gira{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px;border-radius:50%;border:4px solid rgba(255,255,255,.18);border-top-color:#e50914;animation:pfpl-g .9s linear infinite;pointer-events:none}@keyframes pfpl-g{to{transform:rotate(360deg)}}#pf-pl.m.carr .centro .pp{visibility:hidden}',
    '#pf-pl .eco{position:absolute;top:0;bottom:0;width:38%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-size:16px;font-weight:700;text-shadow:0 1px 4px rgba(0,0,0,.6);background:rgba(255,255,255,.14);pointer-events:none;transition:opacity .25s}#pf-pl .eco.vai{opacity:0}#pf-pl .eco.e{left:0;border-radius:0 50% 50% 0/0 100% 100% 0}#pf-pl .eco.d{right:0;border-radius:50% 0 0 50%/100% 0 0 100%}',
    '#pf-pl .eco div{display:flex;gap:3px}#pf-pl .eco.e div{transform:scaleX(-1)}#pf-pl .eco i{border-left:13px solid #fff;border-top:9px solid transparent;border-bottom:9px solid transparent;opacity:.25;animation:pfpl-e .6s infinite}#pf-pl .eco i:nth-child(2){animation-delay:.12s}#pf-pl .eco i:nth-child(3){animation-delay:.24s}@keyframes pfpl-e{0%,70%,100%{opacity:.25}25%{opacity:1}}@media(prefers-reduced-motion:reduce){#pf-pl .eco i{animation:none;opacity:1}}',
    /* TV: tela propria, medida num video da Netflix nesta TV (u = 1 ponto numa tela de 1920) */
    '#pf-pl.tv{--u:2.9vw;font-size:28u;cursor:none}#pf-pl.tv .topo,#pf-pl.tv .base,#pf-pl.tv .centro{display:none!important}#pf-pl .tvp{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none}',
    '#pf-pl .tv-g{position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;transition:opacity .22s linear;background:linear-gradient(rgba(0,0,0,.6),rgba(0,0,0,0) 26%),linear-gradient(0deg,rgba(0,0,0,.78),rgba(0,0,0,0) 38%)}#pf-pl.ctl .tv-g{opacity:1}#pf-pl.proc .tv-g{background:rgba(0,0,0,.4)}',
    '#pf-pl .tv-t,#pf-pl .tv-b{position:absolute;left:0;right:0;opacity:0;transition:transform .24s cubic-bezier(.2,.7,.3,1),opacity .2s linear}#pf-pl .tv-t{top:0;height:240u;transform:translateY(-90u)}#pf-pl .tv-b{bottom:0;height:230u;transform:translateY(90u)}#pf-pl.ctl .tv-t,#pf-pl.ctl .tv-b{opacity:1;transform:none}#pf-pl.menu .tv-t,#pf-pl.proc .tv-t{opacity:0;transform:translateY(-90u)}#pf-pl.menu .tv-b{opacity:0;transform:translateY(90u)}',
    '#pf-pl .tvp button{position:absolute;display:flex;align-items:center;justify-content:center;transform:none;transition:none}#pf-pl .tv-t button{top:96u;width:84u;height:84u;padding:21u;border-radius:50%}#pf-pl .tv-t [data-a=voltar]{left:157u}#pf-pl .tv-t [data-a=inicio]{left:270u}#pf-pl .tv-t [data-a=eps]{left:383u}#pf-pl .tv-t [data-a=prox]{left:496u}#pf-pl .tvp svg{width:100%;height:100%;stroke-width:3.4}',
    '#pf-pl .tvp button.fc{background:#fff;color:#1c1c1c}#pf-pl .tv-t u{display:none;position:absolute;left:0;top:102u;text-decoration:none;font-size:26u;font-weight:600;white-space:nowrap;color:#fff}#pf-pl .tv-t .fc u{display:block}#pf-pl .tv-o{position:absolute;left:178u;top:198u;font-size:24u;font-weight:600}#pf-pl .tv-t .fc~.tv-o{display:none}#pf-pl .tv-n{position:absolute;right:120u;top:118u;max-width:1100u;font-size:30u;font-weight:700;line-height:40u;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 2px 8px rgba(0,0,0,.7)}',
    '#pf-pl .tv-b .pp{left:171u;top:25u;width:96u;height:96u;padding:27u;border-radius:50%}#pf-pl.proc .tv-b .pp,#pf-pl.proc .tv-p{visibility:hidden}#pf-pl .tv-b .t1,#pf-pl .tv-b .t2{position:absolute;top:53u;font-size:29u;font-weight:600;line-height:40u;font-variant-numeric:tabular-nums}#pf-pl .tv-b .t1{right:1504u}#pf-pl .tv-b .t2{left:1556u}',
    '#pf-pl .tv-r{position:absolute;left:438u;width:1098u;top:70u;height:7u;border-radius:4u;background:rgba(255,255,255,.55)}#pf-pl .tv-r i,#pf-pl .tv-r b{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:4u}#pf-pl .tv-r i{background:rgba(255,255,255,.75)}#pf-pl .tv-r b{background:#e50914}',
    '#pf-pl .tv-p{position:absolute;left:402u;right:40u;top:134u;display:flex;white-space:nowrap}#pf-pl .tv-p>div{display:flex}#pf-pl .tvp .tv-p button{position:relative;height:50u;padding:0 24u;margin-right:16u;border-radius:25u;background:rgba(130,140,158,.55);font-size:25u;font-weight:600}#pf-pl .tvp .tv-p button.fc{background:#fff}#pf-pl .tvp .tv-p svg{width:27u;height:27u;stroke-width:4;margin-right:10u}#pf-pl .tvp .tv-p .so{width:50u;padding:0}#pf-pl .tvp .tv-p .so svg{margin:0}',
    /* procurar um ponto: tira de cenas (quando o servidor tem as miniaturas) ou so o tempo, e OK confirma */
    '#pf-pl .tv-s{display:none}#pf-pl.proc .tv-s{display:block}#pf-pl .tira{position:absolute;left:0;right:0;bottom:252u;height:270u}#pf-pl .tira div{position:absolute;left:720u;bottom:0;border-radius:8u;background:#111 no-repeat;transition:transform .13s cubic-bezier(.2,.7,.3,1)}#pf-pl .tira::after{content:"";position:absolute;left:720u;bottom:0;width:480u;height:var(--h);border:5u solid #fff;border-radius:10u}#pf-pl .tira.sem{display:none}',
    '#pf-pl .bolha{position:absolute;bottom:196u;transform:translateX(-50%);padding:10u 28u;border-radius:14u;background:#fff;color:#1c1c1c;font-size:44u;line-height:58u;font-weight:700;font-variant-numeric:tabular-nums}#pf-pl .tv-s small{position:absolute;left:438u;width:1098u;bottom:64u;text-align:center;font-size:25u;font-weight:600;color:#e0e0e0}',
    '#pf-pl .clas{position:absolute;left:140u;top:112u;display:flex;align-items:center;font-size:29u;font-weight:600;line-height:44u;text-shadow:0 2px 8px #000;opacity:0;transition:opacity .4s linear;pointer-events:none}#pf-pl .clas.on{opacity:1}#pf-pl.ctl .clas{opacity:0;transition-duration:.1s}#pf-pl .clas::before{content:"";width:6u;height:62u;margin-right:18u;background:#e50914;transform:scaleY(0);transition:transform .35s ease-out}#pf-pl .clas.on::before{transform:none}#pf-pl .clas .pf-idade{min-width:44u;height:44u;line-height:44u;margin:0 16u;border-radius:6u;text-align:center;font-size:27u;font-weight:800;text-shadow:none}',
    '#pf-pl.tv .op.fc,#pf-pl.tv .aj.fc,#pf-pl.tv .cab.fc,#pf-pl.tv .vels .fc,#pf-pl.tv .desl .fc{background:#fff!important;color:#1c1c1c!important}#pf-pl.tv .op.s.fc:before{border-color:#1c1c1c}',
    /* legendas e idioma: painel preto a direita, com o video aparecendo ao lado */
    '#pf-pl.tv .pop.al{left:1102u;right:0;top:0;bottom:0;width:auto;max-height:none;border-radius:0;background:#07080b;padding:66u 0 80u 127u;overflow-y:auto;scrollbar-width:none;display:block}#pf-pl.tv .pop.al::-webkit-scrollbar{display:none}#pf-pl.tv .al .cols{display:block}#pf-pl.tv .al .col{padding:0 0 56u}#pf-pl.tv .al .col .rol{max-height:none;overflow:visible}#pf-pl.tv .al h3{padding:0 0 16u 6u;font-size:33u;font-weight:700;line-height:54u}#pf-pl.tv .al .op{width:560u;height:64u;padding:0 30u 0 92u!important;border-radius:32u;font-size:28u!important;font-weight:600;line-height:64u;color:#f0f0f0!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pf-pl.tv .al .op.s:before{left:44u;top:14u;width:12u;height:24u;border-width:0 4u 4u 0}#pf-pl.tv .al .op.fc{color:#1c1c1c!important}',
    /* aparencia da legenda */
    '#pf-pl.tv .pop.es{left:0;right:0;bottom:0;top:auto;height:330u;max-height:none;border-radius:0;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.85) 45%);display:block;overflow:visible}#pf-pl .es .gp{position:absolute;top:170u}#pf-pl .es h4{margin:0 0 10u;font-size:26u;line-height:36u;font-weight:600}#pf-pl .es .gp div{display:flex}#pf-pl.tv .es .gp button{position:relative;min-width:104u;height:54u;margin-right:16u;padding:0 22u;border-radius:27u;background:rgba(130,140,158,.6);font-weight:700;color:#fff;display:flex;align-items:center;justify-content:center}#pf-pl.tv .es .gp button.fc{background:#fff;color:#1c1c1c}#pf-pl .es .gp .s::before{content:"";width:9u;height:18u;margin-right:16u;border:solid currentColor;border-width:0 3u 3u 0;transform:rotate(40deg)}#pf-pl .es .gp span{padding:0 9u;line-height:40u;border-radius:3u}#pf-pl .es .amostra{position:absolute;left:0;right:0;top:-10u;text-align:center}',
    '#pf-pl.tv .acao button.fc,#pf-pl.tv:not(.ctl) .acao button:last-child{background:#fff;color:#000}#pf-pl.tv .ainda button.fc{background:#fff;color:#000}',
    '#pf-pl.tv .e .cena{width:12.5em;height:7em}#pf-pl.tv .pop{bottom:8vw}#pf-pl.tv .rol{scrollbar-width:none}#pf-pl.tv .rol::-webkit-scrollbar{display:none}#pf-pl.tv.ctl .acao{bottom:330u}#pf-pl.tv.proc .acao{display:none}#pf-pl.tv .gira{border-color:transparent;border-top-color:#e50914;border-right-color:#e50914}html.layout-tv.pf-pl-ctl .videoSubtitles{transform:translateY(-190u)}html.layout-tv.pf-pl-ctl .htmlvideoplayer::-webkit-media-text-track-container{transform:translateY(-17%)}',
    /* ainda esta assistindo? */
    '#pf-pl .ainda{--r:10px;position:absolute;top:0;right:0;bottom:0;left:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:calc(16px + var(--st)) calc(24px + var(--sd)) calc(16px + var(--sb)) calc(24px + var(--se));background:rgba(0,0,0,.8);overflow-y:auto;cursor:default;outline:none}@media(max-width:1280px),(max-height:720px){#pf-pl:not(.m) .ainda{--r:9px}}',
    '#pf-pl .ainda>div{display:flex;gap:calc(1.8*var(--r));margin:auto}#pf-pl .ainda button{position:relative;display:flex;align-items:center;justify-content:center;gap:calc(.72*var(--r));padding:calc(.6*var(--r)) calc(1.8*var(--r));border-radius:calc(.3*var(--r));background:rgba(133,133,133,.6);color:#fff;font-size:calc(1.6*var(--r));font-weight:500;line-height:calc(2.4*var(--r));white-space:nowrap;transition:background-color 125ms linear}',
    '#pf-pl .ainda button:active{background:rgba(133,133,133,.45)}@media(hover:hover){#pf-pl .ainda button:hover{background:rgba(75,75,75,.6)}}#pf-pl .ainda button:focus-visible{outline:2px solid #fff;outline-offset:2px;border-radius:calc(.6*var(--r))}#pf-pl .ainda svg{flex:none;width:calc(2.4*var(--r));height:calc(2.4*var(--r));stroke-width:3.3;stroke-linecap:butt;stroke-linejoin:miter}',
    '#pf-pl.perg{cursor:default}#pf-pl.perg>:not(.ainda):not(.toque){display:none!important}',
    /* dedo: botoes de 44 px; sem largura para os tres lado a lado, ficam um embaixo do outro */
    '#pf-pl.m .ainda{padding-left:calc(16px + var(--se));padding-right:calc(16px + var(--sd));container-type:inline-size}#pf-pl.m .ainda>div{gap:12px}#pf-pl.m .ainda button{min-height:44px;padding-left:14px;padding-right:14px}',
    '@media(max-width:719.95px){#pf-pl .ainda>div{flex-direction:column;width:min(320px,100%)}}@container(max-width:670px){#pf-pl .ainda>div{flex-direction:column;width:min(320px,100%)}}'
  ].join('\n').replace(/(-?\d+)u\b/g, function (m, n) { return (n / 19.2).toFixed(3) + 'vw'; });

  var PULO = { tras: 10, frente: 30 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api() { return window.ApiClient; }
  function json(url, q) { return api().getJSON(api().getUrl(url, q)); }
  function hora(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function pct(v) { return Math.max(0, Math.min(100, v)) + '%'; }
  function visivel(b) { return !!b && !b.classList.contains('hide') && !b.disabled; }

  /* ---------- nomes das faixas ---------- */
  var ISO_B = { fre: 'fr', ger: 'de', chi: 'zh', dut: 'nl', gre: 'el', cze: 'cs', rum: 'ro', per: 'fa', slo: 'sk', alb: 'sq', arm: 'hy', baq: 'eu', bur: 'my', geo: 'ka', ice: 'is', mac: 'mk', may: 'ms', wel: 'cy', pob: 'pt-BR' };
  var nomes = null;
  function idioma(c) {
    if (!c || /^(und|unk|zxx|mis)$/i.test(c)) return '';
    try {
      nomes = nomes || new Intl.DisplayNames(['pt-BR'], { type: 'language' });
      var n = nomes.of(ISO_B[c.toLowerCase()] || c);
      if (n && n.toLowerCase() !== c.toLowerCase()) return n.charAt(0).toUpperCase() + n.slice(1);
    } catch (e) { /* codigo desconhecido */ }
    return '';
  }
  function rotulos(lista) {
    var l = lista.map(function (s) {
      var tit = s.Title || '', n = idioma(s.Language) || tit || (s.Type === 'Audio' ? '\u00c1udio' : s.IsExternal ? 'Legenda externa' : 'Legenda');
      if (/bra[sz]il/i.test(tit + ' ' + (s.LocalizedLanguage || '')) && !/brasil/i.test(n)) n += ' (Brasil)';
      if (s.IsForced && s.Type === 'Subtitle') n += ' (forçadas)';
      if (s.IsHearingImpaired) n += ' (CC)';
      if (/coment|comment/i.test(tit) && n !== tit) n += ' - Comentários';
      if (/descri/i.test(tit) && n !== tit) n += ' - Audiodescrição';
      return { i: s.Index, n: n, s: s };
    });
    /* nomes repetidos ganham o que os diferencia */
    var cont = {};
    l.forEach(function (x) { cont[x.n] = (cont[x.n] || 0) + 1; });
    l.forEach(function (x) {
      if (cont[x.n] < 2) return;
      var s = x.s, d = s.Type === 'Audio' ? [String(s.Codec || '').toUpperCase(), s.ChannelLayout].filter(Boolean).join(' ') : (s.Title || String(s.Codec || '').toUpperCase());
      if (d && d !== x.n) x.n += ' · ' + d;
    });
    /* ainda iguais: numera */
    var vez = {}, tot = {};
    l.forEach(function (x) { tot[x.n] = (tot[x.n] || 0) + 1; });
    l.forEach(function (x) { var k = x.n; if (tot[k] > 1) { vez[k] = (vez[k] || 0) + 1; x.n = k + ' ' + vez[k]; } });
    return l;
  }

  /* o "playbackManager" do Jellyfin, que aplica proporcao, qualidade, repeticao e atraso da legenda */
  var pmgr;
  function gerente() {
    if (pmgr !== undefined) return pmgr;
    pmgr = null;
    try {
      var req = null, k, x, m;
      (window.webpackChunk = window.webpackChunk || []).push([['pobreflix' + Date.now()], {}, function (r) { req = r; }]);
      for (k in req.m) {
        if (!/\.setSubtitleOffset=function/.test(Function.prototype.toString.call(req.m[k]))) continue;
        m = req(k);
        for (x in m) { var g = m[x]; if (g && ['getCurrentPlayer', 'setAspectRatio', 'getAspectRatio', 'getSupportedAspectRatios', 'getMaxStreamingBitrate', 'setMaxStreamingBitrate', 'enableAutomaticBitrateDetection', 'getRepeatMode', 'setRepeatMode', 'setSubtitleOffset', 'getPlayerSubtitleOffset', 'canHandleOffsetOnCurrentSubtitle'].every(function (n) { return typeof g[n] === 'function'; })) return (pmgr = g); }
      }
    } catch (e) { console.warn('[pobreflix] ajustes', e); }
    return pmgr;
  }

  /* ---------- quantos titulos vieram sozinhos, sem ninguem mexer ---------- */
  var vigia = { n: 0, id: null, auto: false, x: null, y: null };
  function mexeu() { vigia.n = 0; vigia.auto = false; }
  function novoTitulo(id) {
    if (vigia.id === id) return;
    vigia.n = vigia.auto ? vigia.n + 1 : 0; vigia.auto = false; vigia.id = id;
  }
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (t) { window.addEventListener(t, mexeu, { capture: true, passive: true }); });
  window.addEventListener('pointermove', function (e) {
    /* o navegador inventa movimentos quando a tela muda embaixo do mouse parado: so conta se saiu do lugar */
    if (e.pointerType !== 'mouse') return;
    if (vigia.x !== null && Math.abs(e.clientX - vigia.x) + Math.abs(e.clientY - vigia.y) > 6) mexeu();
    else if (vigia.x !== null) return;
    vigia.x = e.clientX; vigia.y = e.clientY;
  }, { capture: true, passive: true });
  /* quem ligou a pergunta do proprio Jellyfin neste aparelho fica so com a dele; e em grupo (SyncPlay) um nao pausa os outros */
  function podePerguntar() {
    if (!AINDA) return false;
    var g = gerente(), j = null;
    try { j = localStorage.getItem(api().getCurrentUserId() + '-stillWatchingPrompt'); } catch (e) { /* sem armazenamento */ }
    return !(j && j !== 'disabled') && !(g && g.syncPlayEnabled);
  }

  /* ---------- aparencia da legenda na TV ---------- */
  var LT = { p: ['pequeno', 2.2], m: ['médio', 2.9], g: ['grande', 3.8] };
  var LE = { sombra: ['sombra', '#fff', 'none', '0 0 .12em #000,0 .05em .14em #000,0 0 .3em rgba(0,0,0,.7)'], caixa: ['fundo preto', '#fff', '#000', 'none'], amarela: ['amarela', '#ffe600', '#000', 'none'], clara: ['fundo branco', '#000', '#fff', 'none'] };
  function lerEstilo() { try { return JSON.parse(localStorage.getItem('pf-leg-tv')) || {}; } catch (e) { return {}; } }
  function cssEstilo(t, e, sel) { return (t ? 'font-size:' + LT[t][1] + 'vw' + sel : '') + (e ? 'color:' + LE[e][1] + sel + 'background:' + LE[e][2] + sel + 'text-shadow:' + LE[e][3] + sel : ''); }
  function aplicarEstilo() {
    var x = lerEstilo(), s = document.getElementById('pf-leg-css');
    if (!s) { s = document.createElement('style'); s.id = 'pf-leg-css'; document.head.appendChild(s); }
    var c = cssEstilo(LT[x.t] && x.t, LE[x.e] && x.e, '!important;');
    s.textContent = c ? 'html .videoSubtitles .videoSubtitlesInner{' + c + '}html video.htmlvideoplayer.htmlvideoplayer::cue{' + c + '}' : '';
  }

  /* ---------- montagem ---------- */
  function htmlTv() {
    return '<div class="tvp"><div class="tv-g"></div><div class="tv-t"><button type="button" data-a="voltar">' + I.voltar + '<u>Voltar</u></button><button type="button" data-a="inicio">' + svg('<path d="M9 9.500A16 16 0 1 0 20 5"/><path d="M19.500 .500 15 5l4.500 4.500"/><path class="ch" d="M16 13.500v14L27 20.500z"/>') + '<u>Assistir do início</u></button><button type="button" data-a="eps" hidden>' + I.eps + '<u>Episódios</u></button><button type="button" data-a="prox" hidden>' + I.prox + '<u>Próximo episódio</u></button><span class="tv-o">OPÇÕES</span><div class="tv-n"></div></div>' +
      '<div class="tv-b"><button type="button" class="pp" data-a="pp">' + I.pausa + '</button><span class="t1"></span><div class="tv-r"><i></i><b></b></div><span class="t2"></span><div class="tv-p"><div class="cmb"></div><button type="button" data-a="leg" hidden>Outro…</button><button type="button" class="est" data-a="est" hidden>Aa</button><button type="button" class="so" data-a="cfg">' + I.cfg + '</button></div></div>' +
      '<div class="tv-s"><div class="tira"></div><div class="bolha"></div><small>OK para assistir daqui</small></div><div class="clas"></div></div>';
  }
  function html() {
    function b(cls, ico, rot, extra) { return '<button type="button" class="bt ' + cls + '" aria-label="' + rot + '" title="' + rot + '"' + (extra || '') + '>' + ico + '</button>'; }
    function r(a, ico, rot) { return '<button type="button" data-a="' + a + '" hidden>' + ico + '<span>' + rot + '</span></button>'; }
    return '<div class="fundo some"></div><div class="toque"></div>' +
      '<div class="pausado"><span>Você está assistindo a</span><h2></h2><h4 class="t1"></h4><h4 class="t2"></h4><p></p><span class="st">Pausado</span></div>' +
      '<div class="gira" hidden></div>' +
      '<div class="topo some">' + b('', I.voltar, 'Voltar', ' data-a="voltar"') + '<div class="tit"></div>' + b('', I.cast, 'Transmitir', ' data-a="cast" hidden') + b('so-m', I.cheia, 'Tela cheia', ' data-a="cheia" hidden') + '</div>' +
      '<div class="centro some">' + b('', I.r10, 'Voltar 10 segundos', ' data-a="r10"') + b('pp', I.pausa, 'Pausar', ' data-a="pp"') + b('', I.f10, 'Avançar 10 segundos', ' data-a="f10"') + '</div>' +
      '<div class="base some"><div class="faixa"><div class="barra" role="slider" aria-label="Tempo" tabindex="-1"><div class="tr"><i></i><b></b></div><div class="bola"></div><div class="dica" hidden><div class="mini" hidden></div><span></span></div></div><div class="resta"></div></div>' +
      '<div class="linha">' + b('pp', I.pausa, 'Pausar', ' data-a="pp"') + b('', I.r10, 'Voltar 10 segundos', ' data-a="r10"') + b('', I.f10, 'Avançar 10 segundos', ' data-a="f10"') +
      '<div class="volc">' + b('vol', I.vol, 'Volume', ' data-a="mudo"') + '<div class="volp"><div><b></b></div></div></div><div class="tit"></div>' +
      b('', I.prox, 'Próximo', ' data-a="prox" hidden') + b('', I.eps, 'Episódios', ' data-a="eps" hidden') + b('', I.cfg, 'Ajustes', ' data-a="cfg"') + b('', I.leg, 'Áudio e legendas', ' data-a="leg" hidden') + b('', I.vel, 'Velocidade', ' data-a="vel"') + b('', I.cheia, 'Tela cheia', ' data-a="cheia" hidden') + '</div>' +
      '<div class="rodape">' + r('vel', I.vel, 'Velocidade').replace(' hidden', '') + r('eps', I.eps, 'Episódios') + r('cfg', I.cfg, 'Ajustes').replace(' hidden', '') + r('leg', I.leg, 'Áudio e legendas') + r('prox', I.prox, 'Próximo') + '</div></div>' +
      '<div class="acao" hidden></div>';
  }

  function criar(video, pagina) {
    var el = document.createElement('div');
    el.id = 'pf-pl';
    var TV = document.documentElement.classList.contains('layout-tv'), fc = null;
    if (TV) el.className = 'tv';
    el.innerHTML = html(); if (TV) { el.querySelector('.base').insertAdjacentHTML('afterend', htmlTv()); aplicarEstilo(); }
    document.body.appendChild(el);
    var $ = function (s) { return el.querySelector(s); }, $$ = function (s) { return [].slice.call(el.querySelectorAll(s)); };
    var N = function (s) { return pagina.querySelector(s); }; /* controles originais */
    var S = { item: null, fonte: null, sessao: null, segs: [], prox: null, auto: true, audio: null, leg: null, vivo: true, menu: null };
    var tCtl = 0, tPausa = 0, alvo = null, alvoEm = 0, arrasta = null, toque = 'mouse', ultimoToque = 0, tToque = 0, ladoToque = 0, tSalto = 0, salto = null, seqItem = 0;
    var barra = $('.barra'), trI = $('.tr i'), trB = $('.tr b'), bola = $('.bola'), dica = $('.dica'), acao = $('.acao'), volp = $('.volp');
    var slider = N('.osdPositionSlider');
    if (slider) slider.step = '0.0001'; /* o original pula de 0,7 em 0,7 s num filme de 2 h */
    document.documentElement.classList.add('pf-pl-on');

    /* ---------- tempo ---------- */
    function dur() { return S.item && S.item.RunTimeTicks ? S.item.RunTimeTicks / T : (isFinite(video.duration) ? video.duration : 0); }
    function pos() {
      if (alvo != null && Date.now() - alvoEm < 2500) {
        if (Math.abs(real() - alvo) > 1.5 || video.seeking) return alvo;
        alvo = null;
      }
      return real();
    }
    /* em algumas transcodificacoes o relogio do video nao comeca do zero; ai vale o do Jellyfin */
    function real() {
      var d = dur();
      if (!d || !isFinite(video.duration) || Math.abs(video.duration - d) < 15) return video.currentTime;
      return slider ? parseFloat(slider.value) / 100 * d : video.currentTime;
    }
    function irPara(s) {
      var d = dur();
      clearTimeout(tSalto);
      if (!d || !slider) return;
      s = Math.max(0, Math.min(d - 1, s));
      alvo = s; alvoEm = Date.now();
      slider.value = s / d * 100;
      slider.dispatchEvent(new Event('change', { bubbles: true }));
      pintar();
    }
    /* tempos escolhidos pela pessoa em Reprodução, nas configurações do Jellyfin (padrão dele: volta 10, avança 30) */
    function pintarSaltos() {
      [['r10', PULO.tras, 'Voltar '], ['f10', PULO.frente, 'Avançar ']].forEach(function (x) {
        $$('[data-a="' + x[0] + '"]').forEach(function (b) {
          b.innerHTML = I[x[0]].replace('>10<', '>' + x[1] + '<');
          b.title = x[2] + x[1] + ' segundos'; b.setAttribute('aria-label', b.title);
        });
      });
    }
    function lerSaltos() {
      var A = api();
      json('DisplayPreferences/usersettings', { userId: A.getCurrentUserId(), client: 'emby' }).then(function (r) {
        var c = r.CustomPrefs || {};
        PULO.tras = Math.round(parseInt(c.skipBackLength, 10) / 1000) || 10;
        PULO.frente = Math.round(parseInt(c.skipForwardLength, 10) / 1000) || 30;
        if (S.vivo) pintarSaltos();
      }).catch(function (e) { console.warn('[pobreflix] tempo de pular', e); });
    }
    function pular(l) { irPara(pos() + l * (l < 0 ? PULO.tras : PULO.frente)); girar(l); }
    function girar(n) {
      $$('[data-a="' + (n < 0 ? 'r10' : 'f10') + '"]').forEach(function (b) {
        b.style.setProperty('--g', n < 0 ? '-25deg' : '25deg');
        b.classList.remove('pulo'); void b.offsetWidth; b.classList.add('pulo');
      });
    }

    /* ---------- pintura ---------- */
    function pintar() {
      var d = dur(), p = arrasta === 'barra' && alvo != null ? alvo : pos();
      var w = d ? p / d * 100 : 0;
      trB.style.width = pct(w); bola.style.left = pct(w);
      var fim = 0;
      for (var i = 0; i < video.buffered.length; i++) if (video.buffered.start(i) <= video.currentTime + 1) fim = Math.max(fim, video.buffered.end(i));
      trI.style.width = pct(d ? (fim + real() - video.currentTime) / d * 100 : 0);
      $('.resta').textContent = d ? hora(d - p) : '';
      barra.setAttribute('aria-valuenow', Math.round(w)); barra.setAttribute('aria-valuetext', hora(p));
      if (TV) pintarTv(p, d);
      if (!S.menu) acoes(p, d);
      if (vigia.n >= SEGUIDOS && !S.ainda && S.item && vigia.id === S.item.Id && d && p >= Math.min(AINDA_EM, d / 2) && !video.paused && !video.seeking && podePerguntar()) perguntar();
    }

    /* ---------- TV: tempo, opcoes rapidas de audio e legenda, classificacao ---------- */
    function horaTv(s) { var t = hora(s); return /^\d:\d\d$/.test(t) ? '0' + t : t; }
    function pintarTv(p, d) {
      if (S.busca) p = S.busca.p;
      $('.tv-r b').style.width = pct(d ? p / d * 100 : 0); $('.tv-r i').style.width = trI.style.width;
      $('.tv-b .t1').textContent = horaTv(p); $('.tv-b .t2').textContent = d ? horaTv(d - p) : '';
    }
    function combos() {
      var f = S.fonte && S.fonte.MediaStreams || [], pt = function (x) { return /^(por|pt|pob)/i.test(x.s.Language || '') || /portugu/i.test(x.n); };
      var au = rotulos(f.filter(function (s) { return s.Type === 'Audio'; })), le = rotulos(f.filter(function (s) { return s.Type === 'Subtitle'; }));
      var aPt = au.find(pt), aOr = au.find(function (x) { return !pt(x); }), lPt = le.find(function (x) { return pt(x) && !x.s.IsForced; }) || (le.length === 1 ? le[0] : null), c = [];
      function n(x) { return x.n.split(' · ')[0]; }
      if (aPt) c.push({ n: n(aPt), a: aPt.i, l: -1 });
      if (aOr) { if (lPt) c.push({ n: n(aOr) + ' com legendas', a: aOr.i, l: lPt.i }); if (!lPt || !aPt) c.push({ n: n(aOr), a: aOr.i, l: -1 }); }
      if (aPt && lPt) c.push({ n: n(aPt) + ' com legendas', a: aPt.i, l: lPt.i });
      return au.length + le.length > 1 ? c : [];
    }
    function pintarPilulas() {
      var c = combos(), l = S.leg == null ? -1 : S.leg, k = JSON.stringify(c) + S.audio + '/' + l, cx = $('.cmb');
      $('.est').hidden = !(S.fonte && (S.fonte.MediaStreams || []).some(function (s) { return s.Type === 'Subtitle' && s.IsTextSubtitleStream; }));
      if (cx._k === k) return; cx._k = k;
      var i = [].indexOf.call(cx.children, fc);
      cx.innerHTML = c.map(function (x) { return '<button type="button" data-cb="' + x.a + ',' + x.l + '">' + (x.a === S.audio && x.l === l ? svg('<path d="M6 21l9 9L34 10"/>') : '') + esc(x.n) + '</button>'; }).join('');
      if (i >= 0) focar(cx.children[i] || $('.tv-b .pp'));
    }
    async function combinar(v) {
      var x = v.split(','), a = +x[0], l = +x[1], mA = a !== S.audio, mL = l !== (S.leg == null ? -1 : S.leg);
      S.audio = a; S.leg = l; pintarPilulas();
      try {
        if (mL) await comando('SetSubtitleStreamIndex', { Index: String(l) });
        if (mA) { if (mL) await new Promise(function (r) { setTimeout(r, 500); }); await comando('SetAudioStreamIndex', { Index: String(a) }); }
      } catch (e) { console.warn('[pobreflix] faixa', e); }
    }
    function classificar() {
      var c = $('.clas'), r = S.item && S.item.OfficialRating || '', m = String(r).match(/(?:^|[-\s])(L|AL|10|12|14|16|18)$/i), X = window.PFTV;
      if (S.clas !== 1 || !m || !X || !X.seloIdade) return;
      S.clas = 2; c.innerHTML = 'Classificação' + X.seloIdade(r) + '<span>' + (/L$/i.test(m[1]) ? 'Livre para todos os públicos' : 'Não recomendado para menores de ' + m[1] + ' anos') + '</span>';
      setTimeout(function () { c.classList.add('on'); }, 250); setTimeout(function () { c.classList.remove('on'); }, 5600);
    }

    /* ---------- TV: procurar um ponto do video. O video para, as setas andam de 10 em 10 s, OK confirma e Voltar desiste ---------- */
    function passo(l, seguido) {
      var d = dur(), b = S.busca; if (!d || !slider) return;
      if (!b) {
        b = S.busca = { p: pos(), tocava: !video.paused, n: 0, c: {} };
        if (b.tocava) FAZ.pp();
        el.classList.add('proc'); $('.tira').innerHTML = '';
      }
      b.n = seguido ? b.n + 1 : 0;
      var q = b.n > 45 ? 60 : b.n > 18 ? 30 : 10;
      b.p = Math.max(0, Math.min(d - 5, l > 0 ? Math.floor(b.p / 10 + .01) * 10 + q : Math.ceil(b.p / 10 - .01) * 10 - q));
      clearTimeout(b.t); b.t = setTimeout(function () { sairBusca(true); }, 6000);
      mostrar(); pintarTira(); pintar();
    }
    function pintarTira() {
      var b = S.busca, d = dur(), tk = trick(), ti = $('.tira'), bo = $('.bolha'), A = api(), u = innerWidth / 1920, v = {};
      ti.classList.toggle('sem', !tk); bo.hidden = !!tk;
      bo.textContent = horaTv(b.p); bo.style.left = (438 + 1098 * b.p / d) * u + 'px';
      if (!tk) return;
      var L = 480 * u, k = L / tk.Width, H = tk.Height * k, pf = tk.TileWidth * tk.TileHeight; ti.style.setProperty('--h', H + 'px');
      for (var i = -3; i <= 3; i++) {
        var t = b.p + i * 10; if (t < 0 || t > d) continue;
        var ch = Math.round(t), e = b.c[ch]; v[ch] = 1;
        if (!e) {
          var n = Math.min(tk.ThumbnailCount - 1, Math.floor(t * 1000 / tk.Interval)), q = n % pf;
          e = b.c[ch] = document.createElement('div');
          e.style.cssText = 'width:' + L + 'px;height:' + H + 'px;background-size:' + tk.TileWidth * L + 'px auto;background-position:-' + (q % tk.TileWidth) * L + 'px -' + Math.floor(q / tk.TileWidth) * H + 'px;transform:translate3d(' + (i + (b.ant == null ? 0 : b.p > b.ant ? 1 : -1)) * 492 * u + 'px,0,0);background-image:url("' + A.getUrl('Videos/' + S.item.Id + '/Trickplay/' + tk.Width + '/' + Math.floor(n / pf) + '.jpg', { ApiKey: A.accessToken(), MediaSourceId: S.fonte.Id }) + '")';
          ti.appendChild(e); e.getBoundingClientRect();
        }
        e.style.transform = 'translate3d(' + i * 492 * u + 'px,0,0)';
      }
      Object.keys(b.c).forEach(function (x) { if (!v[x]) { b.c[x].remove(); delete b.c[x]; } });
      b.ant = b.p;
    }
    function sairBusca(vai) {
      var b = S.busca; if (!b) return;
      clearTimeout(b.t); S.busca = null; el.classList.remove('proc');
      if (vai) { irPara(b.p); S.quieto = Date.now() + 1500; esconder(true); } else mostrar();
      if (b.tocava && video.paused) FAZ.pp();
      focar($('.tv-b .pp')); pintar();
    }

    /* ---------- ainda esta assistindo? ---------- */
    function perguntar() {
      var a = S.ainda = document.createElement('div');
      a.className = 'ainda'; a.tabIndex = -1;
      a.setAttribute('role', 'dialog'); a.setAttribute('aria-modal', 'true'); a.setAttribute('aria-label', 'Você ainda está assistindo?');
      a.innerHTML = '<div><button type="button" data-a="aContinuar">' + I.aPlay + '<span>Continuar assistindo</span></button>' +
        '<button type="button" data-a="aInicio">' + I.aIni + '<span>Assistir desde o início</span></button>' +
        '<button type="button" data-a="aSair">' + I.aSair + '<span>Voltar à navegação</span></button></div>';
      fecharMenu(); esconder(true);
      el.appendChild(a); el.classList.add('perg');
      video.pause();
      a.focus({ preventScroll: true }); conferirFoco();
    }
    function responder(tocar) {
      if (!S.ainda) return;
      S.ainda.remove(); S.ainda = null; el.classList.remove('perg');
      mexeu();
      if (tocar && video.paused) FAZ.pp();
      mostrar();
    }
    function parado(v) { el.classList.toggle('parado', v); document.documentElement.classList.toggle('pf-pl-parado', v); }
    function pintarPausa() {
      var pa = video.paused && !video.ended;
      $$('.pp').forEach(function (b) { if (b._p === pa) return; b._p = pa; b.innerHTML = pa ? I.play : I.pausa; b.title = pa ? 'Assistir' : 'Pausar'; b.setAttribute('aria-label', b.title); });
      clearTimeout(tPausa);
      if (S.ainda) { parado(false); return; }
      if (pa) tPausa = setTimeout(function () { if (video.paused && !S.menu && !arrasta && !S.busca && S.item) { esconder(true); parado(true); } }, ESPERA_PAUSA);
      else parado(false);
    }
    function pintarVolume() {
      var s = N('.osdVolumeSlider'), v = video.muted ? 0 : parseFloat(s ? s.value : 100) || 0;
      $('.volp b').style.height = pct(v);
      var b = $('.vol'); b.classList.toggle('v0', v <= 0); b.classList.toggle('v1', v > 0 && v < 50);
    }
    function pintarCheia() {
      var c = !!(document.fullscreenElement || document.webkitFullscreenElement);
      $$('[data-a="cheia"]').forEach(function (b) { b.innerHTML = c ? I.sair : I.cheia; b.title = c ? 'Sair da tela cheia' : 'Tela cheia'; b.setAttribute('aria-label', b.title); });
    }
    function mostra(a, v) { $$('[data-a="' + a + '"]').forEach(function (b) { b.hidden = !v; }); }
    function botaoCast() {
      return [].slice.call(document.querySelectorAll('.skinHeader button,.videoOsd-appBar button,header button')).find(function (b) {
        return !el.contains(b) && !b.classList.contains('hide') && (b.classList.contains('headerCastButton') || b.querySelector('.material-icons.cast,.cast_connected,[data-testid^="Cast"]'));
      });
    }
    function pintarBotoes() {
      var ep = S.item && S.item.Type === 'Episode';
      mostra('prox', !!S.prox || visivel(N('.btnNextTrack')) && !(ep && S.ultimo));
      mostra('eps', ep && S.item.SeriesId);
      var f = S.fonte && S.fonte.MediaStreams || [];
      mostra('leg', f.filter(function (s) { return s.Type === 'Audio'; }).length > 1 || f.some(function (s) { return s.Type === 'Subtitle'; }));
      /* no iPhone a tela cheia troca pelos controles da Apple; a pagina ja ocupa a tela */
      mostra('cheia', visivel(N('.btnFullscreen')) && (document.fullscreenEnabled || document.webkitFullscreenEnabled));
      mostra('cast', !!botaoCast()); if (TV) pintarPilulas();
    }
    function pintarTitulo() {
      var it = S.item; if (!it) return;
      var ep = it.Type === 'Episode', nt = 'T' + it.ParentIndexNumber + ':E' + it.IndexNumber;
      var pc = ep ? '<b>' + esc(it.SeriesName) + '</b> ' + (it.IndexNumber != null ? 'E' + it.IndexNumber : '') + '&nbsp; ' + esc(it.Name) : '<b>' + esc(it.Name) + '</b>';
      $('.linha .tit').innerHTML = pc;
      $('.topo .tit').innerHTML = ep ? (it.IndexNumber != null ? '<b>' + nt + '</b> ' : '') + esc(it.Name) : '<b>' + esc(it.Name) + '</b>';
      if (TV) $('.tv-n').textContent = ep ? it.SeriesName + (it.IndexNumber != null ? '  ' + nt : '') + '  ' + it.Name : it.Name;
      $('.pausado h2').textContent = ep ? it.SeriesName : it.Name;
      $('.pausado .t1').textContent = ep ? (it.ParentIndexNumber === 0 ? 'Especiais' : it.SeasonName || 'Temporada ' + it.ParentIndexNumber) : [it.ProductionYear, it.OfficialRating].filter(Boolean).join(' · ');
      $('.pausado .t2').textContent = ep ? it.Name + (it.IndexNumber != null ? ': Ep. ' + it.IndexNumber : '') : '';
      $('.pausado p').textContent = it.Overview || '';
    }

    /* ---------- mostrar e esconder ---------- */
    function mostrar() {
      if (S.ainda || S.quieto > Date.now()) return;
      el.classList.add('ctl'); parado(false);
      document.documentElement.classList.add('pf-pl-ctl');
      clearTimeout(tCtl);
      tCtl = setTimeout(function () { if (!video.paused && !S.menu && !arrasta && !S.busca) esconder(); else if (!video.paused) mostrar(); }, ESPERA_CONTROLES);
      if (video.paused) pintarPausa();
    }
    function esconder(forcar) {
      if (!forcar && (S.menu || arrasta)) return;
      clearTimeout(tCtl);
      el.classList.remove('ctl'); dica.hidden = true;
      document.documentElement.classList.remove('pf-pl-ctl');
      if (TV) classificar();
    }

    /* ---------- qual titulo esta tocando ---------- */
    async function identificar() {
      var seq = ++seqItem, A = api(), uid = A.getCurrentUserId();
      for (var n = 0; n < 14 && S.vivo && seq === seqItem; n++) {
        try {
          var ss = (await json('Sessions', { deviceId: A.deviceId() })).filter(function (s) { return s.NowPlayingItem; });
          var s = ss[0], np = s && s.NowPlayingItem;
          if (np && seq === seqItem) {
            var semDur = !np.RunTimeTicks;
            /* logo apos trocar de episodio o servidor ainda pode informar o anterior */
            var bate = semDur || !isFinite(video.duration) || Math.abs(video.duration - np.RunTimeTicks / T) < 15;
            if (bate && !(n < 4 && S.anterior && np.Id === S.anterior) || n >= 6) {
              S.sessao = s.Id;
              if (S.item && S.item.Id !== np.Id) limpar();
              if (semDur || /^(TvChannel|Program|Recording)$/.test(np.Type)) { ignorado = video; fechar(); return; } /* TV ao vivo: controles originais */
              if (S.item && S.item.Id === np.Id && S.fonte) return;
              var it = await A.getItem(uid, np.Id);
              if (seq !== seqItem || !S.vivo) return;
              var ps = s.PlayState || {};
              S.item = it; novoTitulo(it.Id); S.clas = 1;
              S.fonte = (it.MediaSources || []).find(function (m) { return m.Id === ps.MediaSourceId; }) || (it.MediaSources || [])[0] || null;
              S.audio = ps.AudioStreamIndex != null ? ps.AudioStreamIndex : S.fonte && S.fonte.DefaultAudioStreamIndex;
              S.leg = ps.SubtitleStreamIndex != null ? ps.SubtitleStreamIndex : -1;
              pintarTitulo(); pintarBotoes(); pintar();
              extras(it, seq);
              return;
            }
          }
        } catch (e) { console.warn('[pobreflix] player', e); }
        await new Promise(function (r) { setTimeout(r, 700); });
      }
    }
    async function extras(it, seq) {
      var A = api(), uid = A.getCurrentUserId();
      json('MediaSegments/' + it.Id).then(function (r) {
        if (seq === seqItem) S.segs = (r.Items || []).map(function (s) { return { t: s.Type, a: s.StartTicks / T, b: s.EndTicks / T }; });
      }).catch(function () {});
      A.getCurrentUser().then(function (u) { S.auto = !(u.Configuration && u.Configuration.EnableNextEpisodeAutoPlay === false); S.semQualidade = !!(u.Policy && u.Policy.EnableVideoPlaybackTranscoding === false); }).catch(function () {});
      if (it.Type !== 'Episode' || !it.SeriesId) return;
      try {
        var r = await json('Shows/' + it.SeriesId + '/Episodes', { userId: uid, startItemId: it.Id, limit: 2, isMissing: false });
        if (seq === seqItem) { S.prox = (r.Items || []).find(function (e) { return e.Id !== it.Id; }) || null; S.ultimo = !S.prox; pintarBotoes(); }
      } catch (e) { /* sem proximo */ }
    }
    function limpar() {
      if (S.busca) { clearTimeout(S.busca.t); S.busca = null; el.classList.remove('proc'); }
      S.item = S.fonte = S.prox = null; S.segs = []; S.creditos = S.ultimo = false; S.conta = 0; S.segVisto = null; alvo = null;
      acao.hidden = true; acao._k = '';
      fecharMenu();
    }
    function trocou() {
      S.anterior = S.item && S.item.Id; S.troca = false;
      limpar(); identificar();
    }
    /* o Jellyfin perde a legenda de texto quando recarrega o video (troca de audio ou qualidade): seleciona de novo */
    function religarLegenda() {
      clearTimeout(S.tLeg);
      var id = S.item && S.item.Id;
      S.tLeg = setTimeout(async function () {
        var l = S.leg, f = S.fonte && (S.fonte.MediaStreams || []).find(function (s) { return s.Index === l && s.Type === 'Subtitle'; });
        if (!S.vivo || !f || !f.IsTextSubtitleStream || !S.item || S.item.Id !== id) return;
        if (document.querySelector('.videoSubtitles,.libassjs-canvas-parent') || [].some.call(video.textTracks, function (t) { return t.mode === 'showing' && t.cues && t.cues.length; })) return;
        try { await comando('SetSubtitleStreamIndex', { Index: '-1' }); await new Promise(function (r) { setTimeout(r, 600); }); if (S.leg === l) await comando('SetSubtitleStreamIndex', { Index: String(l) }); } catch (e) { /* fica sem legenda; da para escolher no menu */ }
      }, 2500);
    }
    async function comando(nome, args) {
      if (!S.sessao) return;
      var A = api();
      await A.ajax({ type: 'POST', url: A.getUrl('Sessions/' + S.sessao + '/Command'), contentType: 'application/json', data: JSON.stringify({ Name: nome, Arguments: args }) });
    }
    async function tocarItem(it) {
      var A = api(), q = { playCommand: 'PlayNow', itemIds: it.Id }, ini = it.UserData && it.UserData.PlaybackPositionTicks;
      if (ini) q.startPositionTicks = ini;
      carregando(true); S.troca = true;
      try { await A.ajax({ type: 'POST', url: A.getUrl('Sessions/' + S.sessao + '/Playing', q) }); } catch (e) { carregando(false); console.warn('[pobreflix] tocar', e); }
    }
    function proximo() {
      if (S.indo && Date.now() - S.indo < 3000) return;
      S.indo = Date.now();
      acao.hidden = true;
      var b = N('.btnNextTrack');
      if (visivel(b)) { S.troca = true; b.click(); } else if (S.prox) tocarItem(S.prox);
    }

    /* ---------- pular abertura e proximo episodio ---------- */
    var NOME_SEG = { Intro: 'Pular abertura', Recap: 'Pular resumo', Commercial: 'Pular comercial', Preview: 'Pular prévia', Outro: 'Pular créditos' };
    function acoes(p, d) {
      if (!d || !S.item) return;
      var seg = S.segs.find(function (s) { return p >= s.a && p < s.b - 1 && NOME_SEG[s.t]; });
      var cred = S.segs.find(function (s) { return s.t === 'Outro'; });
      var ultimo = S.item.Type === 'Episode' && S.prox;
      /* cena depois dos creditos: so oferece pular, nunca troca de episodio sozinho */
      var ini = cred && cred.b > d - 20 ? cred.a : d - (d < 900 ? 20 : 30);
      var noFim = ultimo && d > 120 && p >= ini && repeticao() !== 'RepeatOne';
      if (!noFim) { S.creditos = false; S.conta = 0; }
      if (noFim && !S.creditos) {
        if (acao._k !== 'fim') {
          acao._k = 'fim';
          acao.innerHTML = '<button type="button" data-a="creditos">Assistir aos créditos</button><button type="button" class="ir" data-a="prox"><i></i><span>' + I.play + 'Próximo episódio</span></button>';
          acao.querySelector('.ir').classList.toggle('cheio', !S.auto);
        }
        acao.hidden = false;
        var agora = Date.now();
        if (S.auto && !video.paused && !video.seeking) S.conta += Math.min(1, (agora - (S.contaEm || agora)) / 1000);
        S.contaEm = agora;
        acao.querySelector('.ir i').style.width = S.auto ? pct(S.conta / CONTAGEM * 100) : '0';
        if (S.auto && S.conta >= CONTAGEM) { S.creditos = true; vigia.auto = true; proximo(); }
        return;
      }
      if (seg && !(seg.t === 'Outro' && (noFim || seg.b > d - 5))) {
        if (S.segVisto !== seg) { S.segVisto = seg; S.segEm = Date.now(); }
        var k = seg.t + seg.a;
        if (acao._k !== k) { acao._k = k; acao.innerHTML = '<button type="button" class="pular" data-a="pular">' + NOME_SEG[seg.t] + '</button>'; }
        acao.hidden = !(el.classList.contains('ctl') || Date.now() - S.segEm < SKIP_VISIVEL * 1000);
        return;
      }
      S.segVisto = null;
      acao.hidden = true;
    }

    /* ---------- menus ---------- */
    function fecharMenu() {
      if (!S.menu) return;
      S.menu.remove(); S.menu = null;
      el.classList.remove('menu'); $$('.bt.ab').forEach(function (b) { b.classList.remove('ab'); });
      mostrar();
    }
    function abrirMenu(cls, a, conteudo) {
      var mesmo = S.menu && S.menu._a === a;
      fecharMenu();
      if (mesmo) return null;
      var m = document.createElement('div');
      m.className = 'pop ' + cls; m._a = a;
      m.innerHTML = '<button type="button" class="fechar" data-a="fechar" aria-label="Fechar">' + I.x + '</button>' + conteudo;
      m.addEventListener('wheel', function (e) { e.stopPropagation(); }, { passive: true });
      el.appendChild(m); S.menu = m;
      el.classList.add('menu'); $$('.linha [data-a="' + a + '"]').forEach(function (b) { b.classList.add('ab'); });
      mostrar();
      return m;
    }
    function menuLegendas() {
      var f = S.fonte && S.fonte.MediaStreams || [];
      function col(tit, tipo, lista, sel) {
        return '<div class="col"><h3>' + tit + '</h3><div class="rol">' + lista.map(function (x) {
          return '<button type="button" class="op' + (x.i === sel ? ' s' : '') + '" data-f="' + tipo + '" data-i="' + x.i + '">' + esc(x.n) + '</button>';
        }).join('') + '</div></div>';
      }
      var au = rotulos(f.filter(function (s) { return s.Type === 'Audio'; })), le = rotulos(f.filter(function (s) { return s.Type === 'Subtitle'; }));
      var cA = au.length ? col('Idioma', 'audio', au, S.audio) : '', cL = col('Legendas', 'leg', [{ i: -1, n: 'Desligadas' }].concat(le), S.leg == null ? -1 : S.leg);
      abrirMenu('al', 'leg', '<div class="cols">' + (TV ? cL + cA : cA + cL) + '</div>');
    }
    function menuEstilo() {
      var x = lerEstilo(), t = LT[x.t] ? x.t : 'm', e = LE[x.e] ? x.e : 'sombra';
      var tx = '<div class="amostra"><span style="' + cssEstilo(t, e, ';') + '">Sua legenda vai ficar assim</span></div>' +
        '<div class="gp" style="left:' + 560 / 19.2 + 'vw"><h4>Tamanho: ' + LT[t][0] + '</h4><div>' + Object.keys(LT).map(function (k) { return '<button type="button" data-lt="' + k + '" class="' + (k === t ? 's' : '') + '"><span style="font-size:' + LT[k][1] * .5 + 'vw">Aa</span></button>'; }).join('') + '</div></div>' +
        '<div class="gp" style="left:' + 1010 / 19.2 + 'vw"><h4>Estilo: ' + LE[e][0] + '</h4><div>' + Object.keys(LE).map(function (k) { return '<button type="button" data-le="' + k + '" class="' + (k === e ? 's' : '') + '"><span' + (k === 'sombra' ? '' : ' style="color:' + LE[k][1] + ';background:' + LE[k][2] + '"') + '>Aa</span></button>'; }).join('') + '</div></div>';
      if (S.menu && S.menu._a === 'est') S.menu.innerHTML = tx; else abrirMenu('es', 'est', tx);
    }
    function menuVelocidade() {
      abrirMenu('ve', 'vel', '<h3>Velocidade de reprodução</h3><div class="vels">' + VELS.map(function (v) {
        return '<button type="button" data-v="' + v + '" class="' + (Math.abs(video.playbackRate - v) < .01 ? 's' : '') + '">' + String(v).replace('.', ',') + 'x' + (v === 1 ? ' (Normal)' : '') + '</button>';
      }).join('') + '</div>');
    }
    /* ---------- ajustes (engrenagem) ---------- */
    function mbps(b) { return b >= 1e6 ? String(Math.round(b / 1e5) / 10).replace('.', ',') + ' Mbps' : Math.round(b / 1e3) + ' kbps'; }
    function repeticao() { var g = gerente(); try { return g ? g.getRepeatMode() : 'RepeatNone'; } catch (e) { return 'RepeatNone'; } }
    var TELAS = { auto: 'Automático', cover: 'Preencher (corta as bordas)', fill: 'Esticar' };
    var REPETE = { RepeatNone: 'Nenhum', RepeatOne: 'Repetir este', RepeatAll: 'Repetir a lista' };
    var TAXAS = [120e6, 80e6, 60e6, 40e6, 20e6, 15e6, 10e6, 8e6, 6e6, 4e6, 3e6, 2e6, 1.5e6, 1e6, 72e4, 42e4];
    function lerAjustes() {
      var g = gerente(), j = g.getCurrentPlayer(), auto = g.enableAutomaticBitrateDetection(j), max = g.getMaxStreamingBitrate(j);
      var fv = (S.fonte && S.fonte.MediaStreams || []).find(function (s) { return s.Type === 'Video'; });
      return { g: g, j: j, auto: auto, max: max, tela: g.getAspectRatio(j) || 'auto', orig: S.fonte && S.fonte.Bitrate || fv && fv.BitRate || 0, vel: video.playbackRate, desl: S.desl && Date.now() - S.desl.em < 1500 ? S.desl.v : g.getPlayerSubtitleOffset(j) || 0, podeDesl: S.leg != null && S.leg >= 0 && !!g.canHandleOffsetOnCurrentSubtitle(j) };
    }
    function menuAjustes() {
      if (!gerente()) { fecharMenu(); N('.btnVideoOsdSettings').click(); focarDialogo(); return; } /* versao do Jellyfin que nao conheco: menu original */
      var m = abrirMenu('cf', 'cfg', '<div class="corpo"></div>');
      if (m) ajustes(m, '');
    }
    function txVel(v) { return String(v).replace('.', ',') + 'x'; }
    function ajustes(m, qual) {
      var c = m.querySelector('.corpo'), a = lerAjustes();
      m._aj = qual;
      function lin(k, n, v) { return '<button type="button" class="aj" data-aj="' + k + '"><span>' + n + '</span><em>' + esc(v || '') + '</em>' + (k === 'dados' ? '' : I.seta) + '</button>'; }
      if (!qual) {
        c.innerHTML = '<h3>Ajustes</h3><div class="rol">' + lin('tela', 'Proporção da tela', (TELAS[a.tela] || a.tela).replace(/ \(.*/, '')) + lin('vel', 'Velocidade de reprodução', txVel(a.vel)) +
          (S.semQualidade || document.documentElement.classList.contains('pf-original') ? '' : lin('qual', 'Qualidade', a.auto ? 'Automática' + (a.orig && a.max < a.orig ? ' · ' + mbps(a.max) : '') : mbps(a.max))) + lin('rep', 'Modo de repetição', REPETE[repeticao()]) +
          lin('desl', 'Deslocamento de legendas', a.desl ? txDesl(a.desl) : '') + lin('dados', 'Dados de reprodução', S.dados ? 'Ligado' : '') + '</div>';
        return;
      }
      var TIT = { tela: 'Proporção da tela', vel: 'Velocidade de reprodução', qual: 'Qualidade', rep: 'Modo de repetição', desl: 'Deslocamento de legendas' };
      var h = '<button type="button" class="cab" data-a="ajv" aria-label="Voltar para Ajustes">' + I.voltar + '<span>' + TIT[qual] + '</span></button>';
      if (qual === 'desl') {
        c.innerHTML = h + (a.podeDesl ? '<div class="desl"><button type="button" data-op="-0.5">-0,5</button><button type="button" data-op="-0.1">-0,1</button><b>' + txDesl(a.desl) + '</b><button type="button" data-op="0.1">+0,1</button><button type="button" data-op="0.5">+0,5</button></div><p>Legenda atrasada? Use +. Adiantada? Use -.</p><button type="button" class="aj" data-op="zero"><span>Voltar ao normal</span></button>'
          : '<p>' + (S.leg != null && S.leg >= 0 ? 'Esta legenda não permite ajuste: ela já vem dentro da imagem ou do vídeo.' : 'Ligue uma legenda para poder ajustar.') + '</p>');
        return;
      }
      var lista = [], sel;
      if (qual === 'tela') { lista = a.g.getSupportedAspectRatios(a.j).map(function (x) { return [x.id, TELAS[x.id] || x.name]; }); sel = a.tela; }
      if (qual === 'vel') { lista = VELS.map(function (v) { return [v, txVel(v) + (v === 1 ? ' (Normal)' : '')]; }); sel = a.vel; }
      if (qual === 'rep') { lista = Object.keys(REPETE).map(function (k) { return [k, REPETE[k]]; }); sel = repeticao(); }
      if (qual === 'qual') {
        /* acima da qualidade do arquivo nao muda nada: deixa so a primeira que cobre o original */
        var teto = TAXAS.filter(function (t) { return t >= a.orig; }).pop() || TAXAS[0];
        lista = [['auto', 'Automática']].concat(TAXAS.filter(function (t) { return !a.orig || t <= teto || !a.auto && t === a.max; }).map(function (t) { return [t, mbps(t) + (a.orig && t === teto ? ' (original)' : '')]; }));
        sel = a.auto ? 'auto' : a.max;
      }
      c.innerHTML = h + '<div class="rol">' + lista.map(function (x) { return '<button type="button" class="op' + (String(x[0]) === String(sel) ? ' s' : '') + '" data-op="' + esc(x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
      var s = c.querySelector('.s'), r = c.querySelector('.rol'); if (s) r.scrollTop = Math.max(0, s.offsetTop - r.offsetTop - r.clientHeight / 2);
    }
    function txDesl(v) { v = Math.round(v * 10) / 10; return (v > 0 ? '+' : '') + String(v).replace('.', ',') + ' s'; }
    function aplicarAjuste(m, qual, v) {
      var a = lerAjustes();
      try {
        if (qual === 'tela') a.g.setAspectRatio(v, a.j);
        if (qual === 'vel') mudarVel(v);
        if (qual === 'rep') a.g.setRepeatMode(v, a.j);
        if (qual === 'desl') { /* o Jellyfin demora um instante para informar o valor novo */
          var nd = v === 'zero' ? 0 : Math.max(-30, Math.min(30, Math.round((a.desl + parseFloat(v)) * 10) / 10));
          S.desl = { v: nd, em: Date.now() }; a.g.setSubtitleOffset(nd, a.j);
        }
        if (qual === 'qual' && v !== (a.auto ? 'auto' : String(a.max))) {
          var au = v === 'auto';
          fecharMenu(); carregando(true);
          a.g.setMaxStreamingBitrate({ enableAutomaticBitrateDetection: au, maxBitrate: au ? 0 : parseInt(v, 10) }, a.j);
          return;
        }
      } catch (e) { console.warn('[pobreflix] ajuste', e); }
      ajustes(m, qual);
    }
    function mudarVel(v) {
      video.playbackRate = parseFloat(v);
      try { sessionStorage.setItem('playbackRateSpeed', v); } catch (e) { /* sem armazenamento */ }
    }
    /* painel "Dados de reproducao": fica aberto enquanto o video roda */
    var MOTIVOS = { ContainerNotSupported: 'formato do arquivo', VideoCodecNotSupported: 'formato do vídeo', AudioCodecNotSupported: 'formato do áudio', SubtitleCodecNotSupported: 'formato da legenda', ContainerBitrateExceedsLimit: 'limite de qualidade', VideoBitrateNotSupported: 'limite de qualidade', AudioIsExternal: 'áudio separado', SecondaryAudioNotSupported: 'faixa de áudio escolhida', AudioChannelsNotSupported: 'canais de áudio', VideoRangeTypeNotSupported: 'HDR', VideoLevelNotSupported: 'nível do vídeo', VideoProfileNotSupported: 'perfil do vídeo', VideoBitDepthNotSupported: 'profundidade de cor', VideoResolutionNotSupported: 'resolução' };
    function fecharDados() { clearInterval(S.tDados); if (S.dados) S.dados.remove(); S.dados = null; }
    function abrirDados() {
      var d = document.createElement('div'); d.className = 'dados';
      d.innerHTML = '<button type="button" class="x" data-a="dadosx" aria-label="Fechar dados">' + I.x + '</button><section></section>';
      el.appendChild(d); S.dados = d;
      pintarDados(); S.tDados = setInterval(pintarDados, 2000);
    }
    async function pintarDados() {
      var A = api(), d = S.dados, s = null;
      try { s = (await json('Sessions', { deviceId: A.deviceId() })).find(function (x) { return x.NowPlayingItem; }); } catch (e) { /* mostra o que tem */ }
      if (!d || S.dados !== d) return;
      var t = s && s.TranscodingInfo, pm = s && s.PlayState && s.PlayState.PlayMethod, f = S.fonte && S.fonte.MediaStreams || [];
      var v = f.find(function (x) { return x.Type === 'Video'; }) || {}, a = f.find(function (x) { return x.Type === 'Audio' && x.Index === S.audio; }) || f.find(function (x) { return x.Type === 'Audio'; }) || {};
      var q = video.getVideoPlaybackQuality ? video.getVideoPlaybackQuality() : null, b = 0, i;
      for (i = 0; i < video.buffered.length; i++) if (video.buffered.start(i) <= video.currentTime + 1) b = Math.max(b, video.buffered.end(i) - video.currentTime);
      function cod(c) { return String(c || '').toUpperCase(); }
      function l(n, x) { return x ? '<div><span>' + n + '</span><b>' + esc(x) + '</b></div>' : ''; }
      var conv = pm === 'Transcode' && t;
      d.querySelector('section').innerHTML = '<h4>Reprodução</h4>' + l('Método', conv ? (t.IsVideoDirect ? 'Conversão leve (vídeo original)' : 'Conversão no servidor') : pm === 'DirectStream' ? 'Direta (outro formato)' : 'Direta') +
        (conv ? l('Motivo', (t.TranscodeReasons || []).map(function (r) { return MOTIVOS[r] || r; }).filter(function (x, k, y) { return y.indexOf(x) === k; }).join(', ')) + l('Velocidade', t.Framerate ? Math.round(t.Framerate) + ' quadros/s' : '') : '') +
        l('Recebendo', conv && t.Bitrate ? mbps(t.Bitrate) : '') + l('Carregado', Math.round(b) + ' s à frente') + l('Quadros perdidos', q ? q.droppedVideoFrames + ' de ' + q.totalVideoFrames : '') +
        '<h4>Vídeo</h4>' + l('Na tela', video.videoWidth ? video.videoWidth + 'x' + video.videoHeight : '') + l('Convertido para', conv && !t.IsVideoDirect ? cod(t.VideoCodec) : '') +
        l('Original', [cod(v.Codec), v.Width ? v.Width + 'x' + v.Height : '', v.VideoRange, v.BitRate ? mbps(v.BitRate) : ''].filter(Boolean).join(' · ')) +
        '<h4>Áudio</h4>' + l('Convertido para', conv && !t.IsAudioDirect ? cod(t.AudioCodec) + (t.AudioChannels ? ' · ' + t.AudioChannels + (t.AudioChannels > 1 ? ' canais' : ' canal') : '') : '') +
        l('Original', [cod(a.Codec), a.ChannelLayout, a.BitRate ? mbps(a.BitRate) : ''].filter(Boolean).join(' · ')) +
        '<h4>Arquivo</h4>' + l('Formato', cod(S.fonte && S.fonte.Container)) + l('Taxa total', S.fonte && S.fonte.Bitrate ? mbps(S.fonte.Bitrate) : '') + l('Tamanho', S.fonte && S.fonte.Size ? String(Math.round(S.fonte.Size / 107374182.4) / 10).replace('.', ',') + ' GB' : '');
    }
    async function menuEpisodios() {
      var m = abrirMenu('ep', 'eps', '<button type="button" class="cab" data-a="temps"></button><div class="rol"></div>');
      if (m) listarEpisodios(m, S.item.SeasonId, S.item.SeasonName || 'Temporada ' + S.item.ParentIndexNumber);
    }
    async function listarEpisodios(m, temp, nome) {
      var A = api(), rol = m.querySelector('.rol'), cab = m.querySelector('.cab');
      cab.innerHTML = I.voltar + '<span>' + esc(nome) + '</span>'; cab.disabled = false; rol.innerHTML = '';
      try {
        var r = await json('Shows/' + S.item.SeriesId + '/Episodes', { userId: A.getCurrentUserId(), seasonId: temp, fields: 'Overview', isMissing: false });
        if (S.menu !== m) return;
        m._eps = {};
        rol.innerHTML = r.Items.map(function (e) {
          m._eps[e.Id] = e;
          var at = e.Id === S.item.Id, ud = e.UserData || {}, pr = at ? pos() / dur() * 100 : ud.Played ? 100 : ud.PlayedPercentage || 0;
          var img = e.ImageTags && e.ImageTags.Primary ? ' data-bg="' + esc(A.getUrl('Items/' + e.Id + '/Images/Primary', { maxWidth: 480, quality: 85, tag: e.ImageTags.Primary })) + '"' : '';
          return '<div class="e' + (at ? ' at' : '') + '" data-e="' + e.Id + '"><button type="button" class="abre"><span>' + (e.IndexNumber != null ? e.IndexNumber : '') + '</span><span class="n">' + esc(e.Name) + '</span><em><i style="width:' + pct(pr) + '"></i></em></button>' +
            '<div class="det"><button type="button" class="cena"' + img + ' aria-label="Assistir">' + (at ? '<span>Assistindo</span>' : '<span>' + I.play + '</span>') + '</button><p>' + esc(e.Overview) + '</p></div></div>';
        }).join('');
        var a = rol.querySelector('.at') || rol.querySelector('.e');
        if (a) { abrirEp(a); rol.scrollTop = Math.max(0, a.offsetTop - rol.offsetTop - 4); }
      } catch (e) { rol.innerHTML = '<p style="padding:1em 2em">Não consegui carregar os episódios.</p>'; }
    }
    function abrirEp(d) {
      [].forEach.call(d.parentNode.querySelectorAll('.e.ab'), function (x) { x.classList.remove('ab'); });
      d.classList.add('ab');
      var c = d.querySelector('.cena[data-bg]');
      if (c) { c.style.backgroundImage = 'url("' + c.getAttribute('data-bg') + '")'; c.removeAttribute('data-bg'); }
    }
    async function listarTemporadas(m) {
      var rol = m.querySelector('.rol'), cab = m.querySelector('.cab');
      cab.innerHTML = '<span>' + esc(S.item.SeriesName) + '</span>'; cab.disabled = true; rol.innerHTML = '';
      try {
        var r = await json('Shows/' + S.item.SeriesId + '/Seasons', { userId: api().getCurrentUserId(), isMissing: false });
        if (S.menu !== m) return;
        rol.innerHTML = r.Items.map(function (t) { return '<button type="button" class="op' + (t.Id === S.item.SeasonId ? ' s' : '') + '" data-t="' + t.Id + '">' + esc(t.Name) + '</button>'; }).join('');
      } catch (e) { fecharMenu(); }
    }

    /* ---------- cliques ---------- */
    function focarDialogo() {
      setTimeout(function () {
        var d = document.querySelector('.dialogContainer .dialog.opened'), b = d && !d.contains(document.activeElement) && d.querySelector('button');
        if (b) b.focus();
      }, 450);
    }
    var FAZ = {
      inicio: function () { irPara(0); if (video.paused) FAZ.pp(); }, est: menuEstilo,
      voltar: function () { var b = document.querySelector('.skinHeader .headerBackButton:not(.hide)'); if (b) b.click(); else history.back(); },
      cast: function () { var b = botaoCast(); if (b) { b.click(); focarDialogo(); } },
      pp: function () { N('.btnPause').click(); },
      r10: function () { pular(-1); }, f10: function () { pular(1); },
      mudo: function () { N('.buttonMute').click(); setTimeout(pintarVolume, 60); },
      prox: proximo,
      eps: menuEpisodios, leg: menuLegendas, vel: menuVelocidade, cfg: menuAjustes, ajv: function () { ajustes(S.menu, ''); }, dadosx: fecharDados,
      cheia: function () { N('.btnFullscreen').click(); },
      fechar: fecharMenu,
      aContinuar: function () { responder(true); }, aInicio: function () { responder(true); irPara(0); }, aSair: function () { FAZ.voltar(); },
      temps: function () { listarTemporadas(S.menu); },
      creditos: function () { S.creditos = true; acao.hidden = true; acao._k = ''; },
      pular: function () { if (S.segVisto) irPara(S.segVisto.b); acao.hidden = true; }
    };
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button'), x;
      if (b) {
        if (e.detail) b.blur(); /* clique de mouse ou dedo nao deixa o botao preso ao teclado */
        if ((x = b.getAttribute('data-a'))) { mostrar(); FAZ[x](); return; }
        if ((x = b.getAttribute('data-f'))) {
          var i = parseInt(b.getAttribute('data-i'), 10);
          S[x] = i;
          comando(x === 'audio' ? 'SetAudioStreamIndex' : 'SetSubtitleStreamIndex', { Index: String(i) }).catch(function (er) { console.warn('[pobreflix] faixa', er); });
          [].forEach.call(b.parentNode.children, function (o) { o.classList.toggle('s', o === b); });
          return;
        }
        if ((x = b.getAttribute('data-cb'))) { mostrar(); combinar(x); return; }
        if (b.hasAttribute('data-lt') || b.hasAttribute('data-le')) {
          var es = lerEstilo(); if (b.hasAttribute('data-lt')) es.t = b.getAttribute('data-lt'); else es.e = b.getAttribute('data-le');
          try { localStorage.setItem('pf-leg-tv', JSON.stringify(es)); } catch (er) { /* sem armazenamento */ }
          aplicarEstilo(); menuEstilo(); return;
        }
        if ((x = b.getAttribute('data-aj'))) { if (x === 'dados') { fecharMenu(); if (S.dados) fecharDados(); else abrirDados(); } else ajustes(S.menu, x); return; }
        if ((x = b.getAttribute('data-op'))) { aplicarAjuste(S.menu, S.menu._aj, x); return; }
        if ((x = b.getAttribute('data-v'))) {
          video.playbackRate = parseFloat(x);
          try { sessionStorage.setItem('playbackRateSpeed', x); } catch (er) { /* sem armazenamento */ }
          [].forEach.call(b.parentNode.children, function (o) { o.classList.toggle('s', o === b); });
          return;
        }
        if ((x = b.getAttribute('data-t'))) { listarEpisodios(S.menu, x, b.textContent); return; }
        if (b.classList.contains('abre')) { abrirEp(b.parentNode); return; }
        if (b.classList.contains('cena')) {
          var id = b.closest('.e').getAttribute('data-e'), ep = S.menu._eps[id];
          fecharMenu(); if (id !== S.item.Id) tocarItem(ep);
          return;
        }
        return;
      }
      if (S.ainda || !e.target.closest('.toque,.fundo')) return;
      if (S.menu) { fecharMenu(); return; }
      if (toque === 'mouse') { mostrar(); FAZ.pp(); return; }
      /* dedo: um toque mostra ou esconde; dois toques no lado pulam */
      var agora = Date.now(), lado = e.clientX < innerWidth * .36 ? -1 : e.clientX > innerWidth * .64 ? 1 : 0;
      /* depois do toque duplo, cada toque a mais no mesmo lado soma mais um pulo */
      if (lado && lado === ladoToque && agora - ultimoToque < (salto ? 650 : 320)) {
        clearTimeout(tToque); ultimoToque = agora;
        saltar(lado);
        return;
      }
      ultimoToque = agora; ladoToque = lado; clearTimeout(tToque);
      var tinha = el.classList.contains('ctl');
      tToque = setTimeout(function () { if (tinha) esconder(); else mostrar(); }, lado ? 260 : 0);
    });
    /* soma os toques e so entao pula uma vez: a cada pulo o servidor pode ter de recomecar a conversao */
    function saltar(l) {
      var d = dur();
      if (!d || !slider) return;
      if (!salto || salto.l !== l) {
        if (salto) { clearTimeout(salto.fim); salto.el.remove(); }
        salto = { l: l, n: 0, el: document.createElement('div') };
        salto.el.className = 'eco ' + (l < 0 ? 'e' : 'd');
        salto.el.innerHTML = '<div><i></i><i></i><i></i></div><span></span>';
        el.appendChild(salto.el);
      }
      var s = salto, q = l < 0 ? PULO.tras : PULO.frente, p = Math.max(0, Math.min(d - 1, pos() + l * q));
      s.n += q; s.el.lastChild.textContent = s.n + ' segundos';
      alvo = p; alvoEm = Date.now();
      clearTimeout(tSalto); tSalto = setTimeout(function () { irPara(p); }, 300);
      pintar(); girar(l);
      clearTimeout(s.fim);
      s.fim = setTimeout(function () {
        if (salto === s) salto = null;
        s.el.classList.add('vai'); setTimeout(function () { s.el.remove(); }, 260);
      }, 700);
    }    el.addEventListener('dblclick', function (e) { e.stopPropagation(); if (toque === 'mouse' && e.target.closest('.toque,.fundo') && !S.menu && visivel(N('.btnFullscreen'))) FAZ.cheia(); });
    el.addEventListener('pointerdown', function (e) { toque = e.pointerType || 'mouse'; }, true);
    var ux = 0, uy = 0;
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || Math.abs(e.clientX - ux) + Math.abs(e.clientY - uy) < 4) return;
      ux = e.clientX; uy = e.clientY; mostrar();
    });
    el.addEventListener('contextmenu', function (e) { if (toque !== 'mouse') e.preventDefault(); });

    /* ---------- barra do tempo ---------- */
    function fracao(e) { var r = barra.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); }
    function mostrarDica(f) {
      var d = dur(); if (!d) return;
      var s = f * d, mini = dica.querySelector('.mini'), tk = trick();
      dica.hidden = false; dica.querySelector('span').textContent = hora(s);
      mini.hidden = !tk;
      if (tk) {
        var n = Math.min(tk.ThumbnailCount - 1, Math.floor(s * 1000 / tk.Interval)), porFolha = tk.TileWidth * tk.TileHeight, folha = Math.floor(n / porFolha), q = n % porFolha;
        var larg = el.classList.contains('m') ? 150 : Math.min(240, innerWidth * .145), k = larg / tk.Width, A = api();
        mini.style.cssText = 'width:' + larg + 'px;height:' + tk.Height * k + 'px;background-size:' + tk.TileWidth * larg + 'px auto;background-position:-' + (q % tk.TileWidth) * larg + 'px -' + Math.floor(q / tk.TileWidth) * tk.Height * k + 'px;background-image:url("' +
          A.getUrl('Videos/' + S.item.Id + '/Trickplay/' + tk.Width + '/' + folha + '.jpg', { ApiKey: A.accessToken(), MediaSourceId: S.fonte.Id }) + '")';
      }
      var w = barra.offsetWidth, m = dica.offsetWidth / 2;
      dica.style.left = Math.max(m, Math.min(w - m, f * w)) + 'px';
    }
    function trick() {
      if (TV && innerWidth < 640) return null;
      var t = S.item && S.item.Trickplay && S.fonte && S.item.Trickplay[S.fonte.Id]; if (!t) return null;
      var l = Object.keys(t).map(function (k) { return t[k]; }).sort(function (a, b) { return a.Width - b.Width; });
      return l.find(function (x) { return x.Width >= 300; }) || l[l.length - 1] || null;
    }
    barra.addEventListener('pointerdown', function (e) {
      if (e.button || !dur()) return;
      e.preventDefault(); barra.setPointerCapture(e.pointerId);
      arrasta = 'barra'; barra.classList.add('arr');
      alvo = fracao(e) * dur(); alvoEm = Date.now(); mostrarDica(fracao(e)); pintar();
    });
    barra.addEventListener('pointermove', function (e) {
      if (arrasta === 'barra') { alvo = fracao(e) * dur(); alvoEm = Date.now(); pintar(); mostrarDica(fracao(e)); }
      else if (e.pointerType === 'mouse') mostrarDica(fracao(e));
    });
    function soltar(e) {
      if (arrasta !== 'barra') return;
      arrasta = null; barra.classList.remove('arr'); dica.hidden = true;
      if (e.type === 'pointerup') irPara(fracao(e) * dur()); else alvo = null;
      mostrar();
    }
    barra.addEventListener('pointerup', soltar); barra.addEventListener('pointercancel', soltar);
    barra.addEventListener('pointerleave', function () { if (arrasta !== 'barra') dica.hidden = true; });

    /* ---------- volume ---------- */
    function volume(e) {
      var r = volp.firstChild.getBoundingClientRect(), v = Math.round(Math.max(0, Math.min(1, (r.bottom - e.clientY) / r.height)) * 100), s = N('.osdVolumeSlider');
      if (!s) return;
      if (video.muted && v) N('.buttonMute').click();
      s.value = v;
      s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }));
      pintarVolume();
    }
    volp.addEventListener('pointerdown', function (e) { e.preventDefault(); volp.setPointerCapture(e.pointerId); arrasta = 'vol'; volp.classList.add('arr'); volume(e); });
    volp.addEventListener('pointermove', function (e) { if (arrasta === 'vol') volume(e); });
    ['pointerup', 'pointercancel'].forEach(function (t) { volp.addEventListener(t, function () { arrasta = null; volp.classList.remove('arr'); }); });

    /* ---------- teclado: 10 s nas setas, como nos botoes; o resto e do Jellyfin ---------- */
    function tecla(e) {
      if (TV) { teclaTv(e); return; }
      var fo = e.key === 'Escape' && document.querySelector('.dialogContainer .actionSheet.opened');
      if (fo) { e.preventDefault(); e.stopImmediatePropagation(); history.back(); return; } /* o menu do Jellyfin ocupa uma posicao no historico */
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.dialogContainer .dialog.opened') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      var k = e.key;
      if (S.ainda) {
        var bs = [].slice.call(S.ainda.querySelectorAll('button')), at = bs.indexOf(document.activeElement);
        e.stopImmediatePropagation();
        if (/^F\d+$/.test(k)) return;
        e.preventDefault();
        if (k === 'Enter' || k === ' ') { if (!e.repeat) (bs[at] || bs[0]).click(); }
        else if (k === 'Escape' || k === 'Backspace') bs[2].click();
        else if (/^(Arrow(Right|Down)|Tab)$/.test(k) && !e.shiftKey) bs[(at + 1) % 3].focus();
        else if (/^(Arrow(Left|Up)|Tab)$/.test(k)) bs[at < 1 ? 2 : at - 1].focus();
        return;
      }
      if (k === 'Escape' && S.menu) { e.preventDefault(); e.stopImmediatePropagation(); fecharMenu(); return; }
      if (!S.menu && !e.shiftKey && /^(ArrowLeft|ArrowRight|j|J|l|L)$/.test(k)) {
        e.preventDefault(); e.stopImmediatePropagation(); mostrar();
        pular(/^(ArrowLeft|j|J)$/.test(k) ? -1 : 1); return;
      }
      if (S.menu && /^Arrow/.test(k)) { e.stopImmediatePropagation(); return; }
      mostrar(); setTimeout(pintarVolume, 80);
    }
    /* ---------- controle remoto (TV) ----------
       esquerda e direita pulam no tempo; OK pausa; cima e baixo mostram os botoes; Voltar esconde e depois sai */
    var TEC = { 37: 'esq', 38: 'cima', 39: 'dir', 40: 'baixo', 13: 'ok', 10009: 'voltar', 461: 'voltar', 27: 'voltar', 8: 'voltar',
      415: 'play', 19: 'play', 10252: 'play', 179: 'play', 413: 'parar', 412: 'tras', 417: 'frente', 10233: 'prox' };
    function focar(b) {
      if (fc) fc.classList.remove('fc');
      fc = b || null; if (!fc) return;
      fc.classList.add('fc');
      if (fc.classList.contains('abre')) abrirEp(fc.parentNode);
      if (S.menu && S.menu.contains(fc)) fc.scrollIntoView({ block: 'nearest' });
    }
    function alvosTv() {
      return [].slice.call((S.ainda || S.menu || el).querySelectorAll(S.ainda ? 'button' : 'button:not(.fechar):not(.cena):not([disabled])')).filter(function (b) { return b.getClientRects().length; });
    }
    function focoPadrao() {
      if (S.ainda) return S.ainda.querySelector('button');
      if (S.menu) return S.menu.querySelector('.at .abre,.s') || alvosTv()[0];
      return acao.hidden ? $('.tv-b .pp') : acao.querySelector('.ir,.pular');
    }
    /* as linhas do player, de cima para baixo */
    function linhasTv() {
      function v(l) { return l.filter(function (b) { return b.getClientRects().length; }); }
      return [v($$('.tv-t button')), acao.hidden ? [] : v($$('.acao button')), [$('.tv-b .pp')], v($$('.tv-p button'))].filter(function (l) { return l.length; });
    }
    function conferirFoco() { if (TV && (S.menu || S.ainda) && !(fc && (S.ainda || S.menu).contains(fc))) focar(focoPadrao()); }
    function vizinho(k) {
      var a = fc.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, m = null, md = 1e9, hor = k === 'esq' || k === 'dir', sg = k === 'esq' || k === 'cima' ? -1 : 1;
      alvosTv().forEach(function (b) {
        if (b === fc) return;
        var r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
        
        var p = (hor ? dx : dy) * sg, l = Math.abs(hor ? dy : dx);
        if (p < 4 || hor && l > Math.max(a.height, r.height) / 2 + 4) return;
        if (p + l * 2 < md) { md = p + l * 2; m = b; }
      });
      return m;
    }
    function teclaTv(e) {
      if (document.querySelector('.dialogContainer .dialog.opened')) return;
      var k = TEC[e.keyCode]; if (!k) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var aberto = el.classList.contains('ctl');
      if (S.busca) {
        if (k === 'esq' || k === 'dir') passo(k === 'esq' ? -1 : 1, e.repeat);
        else if (e.repeat) return;
        else if (k === 'ok' || k === 'play') sairBusca(true); else if (k === 'voltar') sairBusca(false); else if (k === 'parar') { S.busca = null; FAZ.voltar(); }
        return;
      }
      if (k === 'play') { if (!e.repeat) { if (S.ainda) responder(true); else FAZ.pp(); mostrar(); } return; }
      if (k === 'parar') { FAZ.voltar(); return; }
      if (k === 'prox') { if (S.prox) proximo(); return; }
      if ((k === 'tras' || k === 'frente') && !S.menu && !S.ainda) { passo(k === 'tras' ? -1 : 1, e.repeat); return; }
      if (S.ainda || S.menu) {
        conferirFoco();
        if (k === 'voltar') { if (S.ainda) FAZ.aSair(); else if (S.menu._aj) { ajustes(S.menu, ''); focar(focoPadrao()); } else { var de = S.menu._a; fecharMenu(); focar($('.tvp [data-a="' + de + '"]') || focoPadrao()); } return; }
        if (k === 'ok') {
          if (e.repeat || !fc) return;
          var b = fc.classList.contains('abre') ? fc.parentNode.querySelector('.cena') : fc, id = ['data-aj', 'data-op', 'data-i', 'data-v', 'data-lt', 'data-le'].filter(function (x) { return b.hasAttribute(x); })[0], v = id && b.getAttribute(id);
          b.click();
          if (S.menu && !S.menu.contains(fc)) focar(v && id !== 'data-aj' && S.menu.querySelector('[' + id + '="' + v + '"]') || focoPadrao());
          if (!S.menu && !S.ainda) focar($('.tv-b .pp'));
          mostrar(); return;
        }
        var n = vizinho(k); if (n) focar(n);
        mostrar(); return;
      }
      if (k === 'voltar') { if (aberto && !video.paused) esconder(true); else FAZ.voltar(); return; }
      if (!aberto) {
        if (k === 'esq' || k === 'dir') { focar($('.tv-b .pp')); passo(k === 'esq' ? -1 : 1, e.repeat); return; }
        var pul = !acao.hidden && acao.querySelector('.ir,.pular');
        if (k === 'ok') { if (e.repeat) return; if (pul) { pul.click(); return; } FAZ.pp(); }
        S.quieto = 0; mostrar(); focar(k === 'ok' ? $('.tv-b .pp') : focoPadrao()); return;
      }
      mostrar();
      if (!fc || !fc.isConnected || !fc.getClientRects().length) focar(focoPadrao());
      if (k === 'ok') { if (e.repeat) return; fc.click(); conferirFoco(); return; }
      var ls = linhasTv(), li = ls.findIndex(function (l) { return l.indexOf(fc) >= 0; }), at = li < 0 ? 0 : ls[li].indexOf(fc), pp = $('.tv-b .pp');
      if (k === 'esq' || k === 'dir') { if (fc === pp) passo(k === 'esq' ? -1 : 1, e.repeat); else if (li >= 0) focar(ls[li][Math.max(0, Math.min(ls[li].length - 1, at + (k === 'esq' ? -1 : 1)))]); return; }
      if (k === 'cima') { if (li > 0) focar(ls[li - 1][0]); return; }
      if (li < ls.length - 1) focar(ls[li + 1][0]); else if (!e.repeat) esconder(true);
    }
    window.addEventListener('keydown', tecla, true);
    /* ---------- video ---------- */
    function carregando(v) { $('.gira').hidden = !v; el.classList.toggle('carr', !!v); }
    var ouve = {
      play: function () {
        if (S.ainda) responder(false); /* tocou pelo fone ou pela tela de bloqueio: tem gente */
        else if (S.pausaEm && Date.now() - S.pausaEm > 1500) mexeu();
        S.pausaEm = 0; pintarPausa(); mostrar();
      },
      pause: function () { S.pausaEm = video.ended || S.troca ? 0 : Date.now(); pintarPausa(); mostrar(); },
      ended: function () { vigia.auto = true; },
      waiting: function () { carregando(true); }, seeking: function () { carregando(true); },
      playing: function () { carregando(false); pintarPausa(); }, seeked: function () { carregando(false); pintar(); }, canplay: function () { carregando(false); },
      volumechange: function () { setTimeout(pintarVolume, 30); }, timeupdate: pintar, progress: pintar,
      loadedmetadata: function () { if (S.troca || !S.item || Math.abs(video.duration - dur()) > 15) trocou(); else { identificar(); religarLegenda(); } }
    };
    Object.keys(ouve).forEach(function (k) { video.addEventListener(k, ouve[k]); });
    document.addEventListener('fullscreenchange', pintarCheia); document.addEventListener('webkitfullscreenchange', pintarCheia);
    function medida() {
      var m = !TV && (innerWidth < 768 || innerHeight < 430 || matchMedia('(hover:none) and (pointer:coarse)').matches);
      if (el.classList.contains('m') !== m) { fecharMenu(); el.classList.toggle('m', m); }
    }
    window.addEventListener('resize', medida);
    var tic = setInterval(function () {
      pintar(); pintarBotoes(); conferirFoco();
      /* troca de episodio com a mesma duracao, ou pelo botao do Jellyfin */
      if (S.item && ++S.volta % 10 === 0) identificar();
    }, 1000);
    S.volta = 0;

    function fechar() {
      if (!S.vivo) return;
      S.vivo = false;
      clearInterval(tic); clearTimeout(tCtl); clearTimeout(tPausa); clearTimeout(tToque); clearTimeout(tSalto); clearTimeout(S.tLeg); clearInterval(S.tDados);
      window.removeEventListener('keydown', tecla, true); window.removeEventListener('resize', medida);
      document.removeEventListener('fullscreenchange', pintarCheia); document.removeEventListener('webkitfullscreenchange', pintarCheia);
      Object.keys(ouve).forEach(function (k) { video.removeEventListener(k, ouve[k]); });
      el.remove();
      document.documentElement.classList.remove('pf-pl-on', 'pf-pl-ctl', 'pf-pl-parado');
      P = null;
    }

    medida(); pintarPausa(); pintarVolume(); pintarCheia(); pintarBotoes(); pintarSaltos(); lerSaltos(); mostrar();
    carregando(video.readyState < 3);
    identificar();
    return { fechar: fechar, video: video, pagina: pagina };
  }

  var ignorado = null;
  function conferir() {
    var pagina = document.querySelector('#videoOsdPage:not(.hide)'), video = document.querySelector('.videoPlayerContainer video');
    var ativo = /^#\/video(\?|$|\/)/.test(location.hash) && pagina && video;
    if (P && (!ativo || P.video !== video || P.pagina !== pagina)) P.fechar();
    if (!video) ignorado = null;
    document.documentElement.classList.toggle('pf-sem-pular', !ignorado);
    if (ativo && !P && ignorado !== video) {
      if (!document.getElementById('pf-pl-css')) { var s = document.createElement('style'); s.id = 'pf-pl-css'; s.textContent = CSS; document.head.appendChild(s); }
      try { P = criar(video, pagina); } catch (e) { ignorado = video; document.documentElement.classList.remove('pf-pl-on', 'pf-pl-ctl', 'pf-pl-parado', 'pf-sem-pular'); var x = document.getElementById('pf-pl'); if (x) x.remove(); console.warn('[pobreflix] player', e); }
    }
  }
  setInterval(conferir, 250);
  window.addEventListener('hashchange', conferir);
  conferir();
})();
