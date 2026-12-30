/* Contas com e-mail e perfis: entrar por codigo ou pelo Google, "Quem esta assistindo?", PIN, perfis e
   aparelhos. Carregado logo depois do pobreflix.js, so quando a opcao esta ligada.
   Tambem roda em navegador antigo de TV: sem :is, :has, inset, aspect-ratio, gap no flex nem ?. */
(function () {
  'use strict';
  var M = window.PFC, C = M && M.cfg.contas;
  if (!C) return;
  var esc = M.esc, EU = { uid: null, em: 0, d: null, falhou: false };
  function ehTv() { return document.documentElement.classList.contains('layout-tv'); }
  function ler(onde, k) { try { return window[onde].getItem(k); } catch (e) { return null; } }
  function gravar(onde, k, v) { try { if (v == null) window[onde].removeItem(k); else window[onde].setItem(k, v); } catch (e) { /* sem memoria */ } }
  function limpo(s) { return String(s || '').replace(/-/g, '').toLowerCase(); }
  function api(m, rota, d) {
    var A = window.ApiClient, o = { type: m, url: A.getUrl('Pobreflix/' + (rota && rota.charAt(0) !== '/' ? rota : 'Contas' + rota)), dataType: 'json' };
    if (d) { o.contentType = 'application/json'; o.data = JSON.stringify(d); }
    return A.ajax(o);
  }

  var FALHAS = {
    codigo: 'Esse código não está certo.', venceu: 'Esse código não vale mais. Peça outro.', espere: 'Muitas tentativas seguidas. Espere um pouco e tente de novo.',
    invalido: 'Confira o que você digitou.', fechado: 'Isto está desligado no momento.', sumiu: 'Este perfil não está mais disponível.', recusado: 'Não foi possível entrar neste aparelho.',
    pin: 'PIN errado. Tente de novo.', nome: 'Já existe um perfil com esse nome.', cheio: 'Esta conta já tem o máximo de perfis.', usado: 'Este e-mail já está em outra conta.',
    dono: 'Só o perfil principal pode mudar isto.', admin: 'Este é o perfil do administrador: ele precisa de um PIN enquanto houver outros perfis.'
  };
  var REDE = 'Não foi possível agora. Tente de novo.';
  function falha(r) { return FALHAS[r] || REDE; }

  /* ---------- estilos ---------- */
  function svg(d, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>'; }
  var I = {
    cad: svg('<rect x="4.500" y="10.500" width="15" height="10.500" rx="2"/><path d="M8 10.500V7a4 4 0 0 1 8 0v3.500"/>'), mais: svg('<path d="M12 5v14M5 12h14"/>'),
    lapis: svg('<path d="M3.500 20.500l1.100-5.200L16.200 3.700a2 2 0 0 1 2.800 0l1.300 1.300a2 2 0 0 1 0 2.800L8.700 19.400zM13.900 6l4.100 4.100"/>'), x: svg('<path d="M5 5l14 14M19 5L5 19"/>'),
    ok: svg('<path d="M4 12.500l5.500 5.500L20 6.500"/>'), volta: svg('<path d="M20.500 12h-17M10 5.500 3.500 12l6.500 6.500"/>'), seta: svg('<path d="M9 5l7 7-7 7"/>'),
    apaga: svg('<path d="M8.500 5H21v14H8.500L2.500 12zM12 9.500l5 5M17 9.500l-5 5"/>'),
    aparelho: svg('<rect x="2.500" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>')
  };
  var GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>';
  var L = 'body.pf-login #loginPage.pf-lg', Q = '#pf-quem';
  var CSS = [
    /* dentro da tela de login, com as medidas dela */
    L + '.pf-mail-on > div:not(.pf-lg-topo):not(.pf-mail){display:none!important}' + L + ':not(.pf-mail-on) > .pf-mail{display:none!important}',
    L + '.pf-tem-mail .btnForgotPassword{display:none!important}',
    '.pfc-f h1{margin:0 0 8px;font-size:32px;font-weight:700;line-height:40px;color:#fff}.pfc-f h1:focus{outline:0}.pfc-f p{margin:0 0 24px;font-size:16px;line-height:24px;color:rgba(255,255,255,.7)}.pfc-f p b{color:#fff;overflow-wrap:anywhere;word-break:break-word}',
    '.pfc-f .cp{position:relative;margin:0 0 12px}.pfc-f .cp label{position:absolute;left:16px;top:16px;font-size:16px;line-height:24px;color:rgba(255,255,255,.7);pointer-events:none;transition:top .1s,font-size .1s,line-height .1s}',
    '.pfc-f .cp input:focus ~ label,.pfc-f .cp input:not(:placeholder-shown) ~ label,.pfc-f .cp textarea:focus ~ label,.pfc-f .cp textarea:not(:placeholder-shown) ~ label{top:6px;font-size:12px;line-height:16px}',
    '.pfc-f .cp input,.pfc-f .cp textarea{display:block;box-sizing:border-box;width:100%;height:56px;margin:0;padding:24px 16px 8px;border:1px solid rgba(128,128,128,.7);border-radius:4px;background:rgba(22,22,22,.7);color:#fff;font-family:inherit;font-size:16px;line-height:24px;resize:none;-webkit-appearance:none;appearance:none}.pfc-f .cp textarea{height:88px}',
    '.pfc-f .cp input:focus,.pfc-f .cp textarea:focus{border-color:#fff;outline:2px solid #fff;outline-offset:2px}.pfc-f [aria-invalid="true"]{border-color:#eb3942!important}.pfc-f .cp input:-webkit-autofill{-webkit-box-shadow:0 0 0 100px #161616 inset;-webkit-text-fill-color:#fff;caret-color:#fff}',
    '.pfc-f .err{margin:8px 0 0;font-size:14px;line-height:20px;color:#ff7a80}.pfc-f .err:empty,.pfc-f .nm:empty{display:none}.pfc-f .nm{margin:-4px 0 14px;font-size:13px;line-height:18px;color:#ff7a80}.pfc-f .nm.bom{color:#5fd38d}.pfc-f .cp input.bom{border-color:#5fd38d}.pfc-f .dica{margin:-4px 0 0;font-size:13px;line-height:18px;color:rgba(255,255,255,.6)}',
    '.pfc-f .bt{display:-webkit-box;display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;height:48px;margin:16px 0 0;padding:0 16px;border:0;border-radius:4px;background:#e50914;color:#fff;font-family:inherit;font-size:17px;font-weight:600;cursor:pointer;transition:background .2s}.pfc-f .bt:hover{background:#c11119}.pfc-f .bt:disabled{opacity:.6;cursor:default}.pfc-f .bt:focus-visible{outline:2px solid #fff;outline-offset:3px}',
    '.pfc-f .bt.g{background:rgba(128,128,128,.4)}.pfc-f .bt.g:hover{background:rgba(128,128,128,.28)}.pfc-f .bt.b{background:#fff;color:#1f1f1f}.pfc-f .bt.b:hover{background:#e6e6e6}.pfc-f .bt svg{width:20px;height:20px;margin-right:12px;flex:none}',
    '.pfc-f .ou{display:flex;align-items:center;margin:20px 0 4px;font-size:14px;color:rgba(255,255,255,.7)}.pfc-f .ou::before,.pfc-f .ou::after{content:"";flex:1;border-top:1px solid rgba(128,128,128,.4)}.pfc-f .ou span{padding:0 16px}',
    '.pfc-f .pe{margin-top:22px;text-align:center;font-size:16px;line-height:24px;color:rgba(255,255,255,.7)}.pfc-f .elo{display:inline;width:auto;margin:0;padding:6px 0;border:0;background:none;color:#fff;font:inherit;font-weight:700;cursor:pointer}.pfc-f .elo:hover{text-decoration:underline}.pfc-f .elo:disabled{color:rgba(255,255,255,.5);font-weight:400;text-decoration:none;cursor:default}.pfc-f .elo:focus-visible{outline:2px solid #fff;outline-offset:3px;border-radius:2px}',
    /* caixinhas de numeros: um campo so, invisivel, por cima dos desenhos */
    '.pfc-n{position:relative;display:flex;margin:0 -5px}.pfc-n input{position:absolute;z-index:1;top:0;left:0;box-sizing:border-box;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;font-size:16px;cursor:text}',
    '.pfc-n i{display:flex;align-items:center;justify-content:center;flex:1;box-sizing:border-box;height:66px;margin:0 5px;border:1px solid rgba(128,128,128,.7);border-radius:4px;background:rgba(22,22,22,.7);color:#fff;font-size:28px;font-weight:700;font-style:normal}.pfc-n.pin{width:300px;max-width:100%;margin:0 auto}.pfc-n input:focus ~ i.on,.layout-tv .pfc-n i.on{border-color:#fff;box-shadow:0 0 0 2px #fff}.pfc-n.mal i{border-color:#eb3942}',
    /* entrada: mural de capas ao fundo, titulo e um campo so. Medidas da pagina inicial da Netflix */
    L + '.pf-tem-mail,' + L + '.pf-tem-mail .manualLoginForm *:not(.material-icons),' + L + '.pf-tem-mail .readOnlyContent *:not(.material-icons),' + L + ' .pfc-en{font-family:"Helvetica Neue",Helvetica,Arial,"Segoe UI",Roboto,sans-serif}',
    '#pf-login-fundo .mu{position:absolute;top:0;right:0;bottom:0;left:0;overflow:hidden;background:#000;opacity:0;transition:opacity .5s}#pf-login-fundo.porta .mu{opacity:1}#pf-login-fundo .mr{position:absolute;top:50%;left:50%;opacity:0;transition:opacity .6s}#pf-login-fundo .mr.on{opacity:.82}#pf-login-fundo .mr div{display:flex}#pf-login-fundo .mr span{flex:none;display:block;border-radius:6px;overflow:hidden;background:#161616}#pf-login-fundo .mr img{display:block;width:100%;height:100%;object-fit:cover}',
    '#pf-login-fundo .mv{position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(7deg,rgba(0,0,0,.85) 10%,rgba(0,0,0,.82) 32%,rgba(0,0,0,.765) 46%,rgba(0,0,0,.686) 61%,rgba(0,0,0,.63) 75%,rgba(0,0,0,.6) 97%)}',
    '#pf-login-fundo .mc{position:absolute;bottom:0;left:50%;box-sizing:border-box;width:130%;min-width:640px;height:100px;border:4px solid transparent;border-bottom:0;border-radius:50% 50% 0 0/100% 100% 0 0;transform:translateX(-50%);background:radial-gradient(50% 500% at 50% -420%,rgba(64,97,231,.4) 80%,rgba(0,0,0,.1) 100%) padding-box,linear-gradient(#000,#000) padding-box,linear-gradient(to right,#210d16 16%,#b82869,#e50914,#b82869,#210d16 84%) border-box}',
    L + ' .pfc-en{display:none!important}' + L + '.pf-porta .pfc-en{display:block!important;flex:none;height:32px;margin:0!important;padding:4px 16px;border:0;border-radius:4px;background:#e50914;color:#fff;font-family:inherit;font-size:14px;font-weight:500;line-height:14px;cursor:pointer;transition:background .2s}' + L + ' .pfc-en:hover{background:#c11119}' + L + ' .pfc-en:focus-visible{outline:2px solid #fff;outline-offset:2px}',
    L + '.pf-porta{display:flex!important;flex-direction:column;min-height:100vh;min-height:100dvh}' + L + '.pf-porta .pf-lg-topo{flex:none;width:100%;height:88px;padding:0 32px}' + L + '.pf-porta .pf-lg-topo::after{display:none}' + L + '.pf-porta .pf-lg-topo > :first-child{margin:0 auto 0 0}',
    L + '.pf-porta > div.pf-mail{flex:1 0 auto;display:flex;align-items:center;justify-content:center;width:auto;max-width:none;margin:0!important;padding:8px 32px 124px!important}',
    '.pf-mail .pt{width:432px;max-width:100%;text-align:center}.pf-mail .pt h1{margin:0 0 16px;font-size:32px;line-height:40px;letter-spacing:-.02em;text-wrap:balance}.pf-mail .pt h2{margin:0 0 16px;font-size:16px;font-weight:400;line-height:24px;color:#fff;text-wrap:balance}.pf-mail .pt .cp{margin:0;text-align:left}.pf-mail .pt .cp input{height:48px;padding:20px 16px 4px;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}.pf-mail .pt .cp label{top:12px}.pf-mail .pt .cp input:focus ~ label,.pf-mail .pt .cp input:not(:placeholder-shown) ~ label{top:5px}',
    '.pf-mail .pt .bt.va{display:inline-flex;width:auto;min-height:48px;margin:16px auto 0;padding:8px 20px;font-size:18px;font-weight:500;line-height:18px;white-space:nowrap}.pf-mail .pt .va svg{width:20px;height:20px;margin:0 -4px 0 10px}.pf-mail .pt .err{text-align:left}.pf-mail .pt .goo{display:inline-flex;width:auto;height:44px;margin:20px auto 0;padding:0 20px;font-size:15px;font-weight:500}',
    '@media (min-width:800px){.pf-mail .pt .ln{display:flex;align-items:flex-start}.pf-mail .pt .ln .cw{flex:1;min-width:0}.pf-mail .pt .ln .cp input{height:56px;padding:24px 16px 8px}.pf-mail .pt .ln .cp label{top:16px}.pf-mail .pt .ln .cp input:focus ~ label,.pf-mail .pt .ln .cp input:not(:placeholder-shown) ~ label{top:7px}.pf-mail .pt .ln .bt.va{flex:none;height:56px;margin:0 0 0 8px;padding:12px 24px}}',
    '@media (min-width:960px){.pf-mail .pt{width:508px}.pf-mail .pt h1{font-size:40px;line-height:50px}' + L + '.pf-porta .pf-lg-topo{padding:0 80px}}',
    '@media (min-width:1280px){.pf-mail .pt{width:588px}.pf-mail .pt h1{font-size:56px;line-height:70px}.pf-mail .pt h2{margin-bottom:16px}.pf-mail .pt .ln .bt.va{font-size:24px;line-height:24px}.pf-mail .pt .va svg{width:24px;height:24px;margin-left:12px}' + L + '.pf-porta .pf-lg-topo{padding:0 148px}}',
    '@media (min-width:1920px){.pf-mail .pt{width:664px}.pf-mail .pt h1{font-size:62px;line-height:78px}' + L + '.pf-porta .pf-lg-topo{padding:0 calc((100% - 1197px) / 2)}}',
    '@media (max-width:599.95px){' + L + '.pf-porta .pf-lg-topo{height:80px;padding:0 24px}.pf-mail .pt h1{font-size:30px;font-size:min(31px,7.7vw);line-height:1.25}}',
    '@media (max-height:560px) and (min-width:800px){.pf-mail .pt h1{margin-bottom:8px;font-size:32px;line-height:38px}' + L + '.pf-porta .pf-lg-topo{height:64px}' + L + '.pf-porta > div.pf-mail{padding-bottom:64px!important}#pf-login-fundo .mc{height:56px}}',
    /* codigo e criar conta: coluna de 440, email numa faixa com Trocar */
    '.pf-mail .eml{display:flex;align-items:center;box-sizing:border-box;min-height:44px;margin:24px 0;padding:10px 16px;border-radius:4px;background:rgba(128,128,128,.4);font-size:16px;line-height:24px}.pf-mail .eml span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pf-mail .eml button{flex:none;margin:-10px -16px -10px 0;padding:14px 16px;border:0;background:none;color:#fff;font-family:inherit;font-size:12px;font-weight:700;line-height:16px;text-decoration:underline;cursor:pointer}.pf-mail .eml button:focus-visible{outline:2px solid #fff;outline-offset:-4px;border-radius:4px}',
    '.pf-mail .pfc-n{width:384px;max-width:calc(100% + 8px);margin:0 -4px}.pf-mail .pfc-n i{height:72px;margin:0 4px;font-size:32px}.pf-mail .pfc-n.vai i{opacity:.6}.pf-mail .nt{margin:12px 0 0;font-size:13px;line-height:22px;color:rgba(255,255,255,.7)}.pf-mail .nt .elo{padding:2px 0;font-weight:500;text-decoration:underline}.pf-mail .nt .elo:disabled{text-decoration:none}',
    '.pf-mail .aju{margin-top:40px}.pf-mail .aju>button{display:inline-flex;align-items:center;padding:6px 0;border:0;background:none;color:#fff;font-family:inherit;font-size:16px;line-height:24px;cursor:pointer}.pf-mail .aju>button svg{width:18px;height:18px;margin-left:4px;transform:rotate(90deg);transition:transform .15s}.pf-mail .aju>button[aria-expanded="true"] svg{transform:rotate(-90deg)}.pf-mail .aju>button:focus-visible{outline:2px solid #fff;outline-offset:3px;border-radius:2px}.pf-mail .aju div[hidden]{display:none}.pf-mail .aju p{margin:8px 0 4px;font-size:14px;line-height:21px}.pf-mail .aju .elo{font-size:14px}',
    /* telas por cima do site */
    'html.pfc-aberto,html.pfc-aberto body{overflow:hidden!important}' + Q + '{position:fixed;z-index:1600;top:0;right:0;bottom:0;left:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:#141414;color:#fff;font-family:"Helvetica Neue",Helvetica,Arial,"Segoe UI",Roboto,sans-serif;outline:0;animation:pfc-e .2s}@keyframes pfc-e{from{opacity:0}}',
    Q + ' *{box-sizing:border-box}' + Q + ' button{font-family:inherit;-webkit-tap-highlight-color:transparent}' + Q + ' .meio{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100%;padding:72px 24px;padding-top:calc(72px + env(safe-area-inset-top,0px));padding-bottom:calc(48px + env(safe-area-inset-bottom,0px));text-align:center}',
    Q + ' .fx{position:fixed;z-index:2;top:12px;right:12px;top:calc(12px + env(safe-area-inset-top,0px));width:44px;height:44px;padding:10px;border:0;border-radius:50%;background:rgba(40,40,40,.9);color:#fff;cursor:pointer}' + Q + ' .fx svg{display:block;width:24px;height:24px}' + Q + ' .fx:focus-visible{outline:2px solid #fff}',
    Q + ' .t1{margin:0 0 36px;font-size:52px;line-height:1.150;font-weight:500;letter-spacing:-.5px}' + Q + ' .t1:focus{outline:0}',
    Q + ' .pfs{display:flex;flex-wrap:wrap;justify-content:center;margin:0 -14px}' + Q + ' .pf{width:148px;margin:0 14px 20px;padding:0;border:0;background:none;color:#a3a3a3;font-size:18px;line-height:24px;cursor:pointer;outline:0;transition:color .15s}',
    Q + ' .pf>span{position:relative;display:block;width:148px;height:148px;margin-bottom:14px;border-radius:8px;background:#2a2a2a center/cover;overflow:hidden}' + Q + ' .pf>span b{display:block;font-size:60px;line-height:148px;color:#fff;background:#3f5d7d}' + Q + ' .pf .mais svg{width:64px;height:64px;margin:42px;color:#a3a3a3}',
    Q + ' .pf .lap{position:absolute;top:0;right:0;bottom:0;left:0;background:rgba(0,0,0,.55)}' + Q + ' .pf .lap svg{width:44px;height:44px;margin:52px;color:#fff}' + Q + ' .pf em{display:block;font-style:normal;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' + Q + ' .pf small{display:block;height:22px;font-size:13px;color:#8c8c8c}' + Q + ' .pf small svg{width:16px;height:16px}',
    Q + ' .pf:focus-visible{color:#fff}' + Q + ' .pf:focus-visible>span{box-shadow:0 0 0 4px #fff}@media (hover:hover){' + Q + ' .pf:hover{color:#fff}' + Q + ' .pf:hover>span{box-shadow:0 0 0 4px #fff}}' + Q + ' .pf:disabled{opacity:.35;cursor:default}',
    Q + ' .ger{margin-top:28px;padding:10px 24px;border:1px solid #808080;border-radius:4px;background:none;color:#b3b3b3;font-size:16px;line-height:22px;cursor:pointer}' + Q + ' .ger:hover,' + Q + ' .ger:focus-visible{border-color:#fff;color:#fff;outline:0}' + Q + ' .ger.b{background:#fff;border-color:#fff;color:#141414;font-weight:700}',
    Q + ' .pfc-f{width:440px;max-width:100%;text-align:left}' + Q + ' .pfc-f.c{text-align:center}' + Q + ' .av{display:block;width:104px;height:104px;margin:0 auto 20px;border-radius:8px;background:#2a2a2a center/cover;overflow:hidden}' + Q + ' .av b{display:block;font-size:44px;line-height:104px;text-align:center;background:#3f5d7d}',
    Q + ' button.av{position:relative;margin:24px auto;padding:0;border:0;color:#fff;cursor:pointer;overflow:visible}' + Q + ' button.av b{border-radius:8px}' + Q + ' button.av i{position:absolute;right:-8px;bottom:-8px;width:36px;height:36px;padding:9px;border-radius:50%;background:#fff;color:#141414}' + Q + ' button.av svg{display:block;width:18px;height:18px}' + Q + ' button.av:focus-visible{outline:3px solid #fff;outline-offset:3px}',
    Q + ' .fts{display:grid;grid-template-columns:repeat(6,1fr);grid-gap:8px;margin:0 0 20px}' + Q + ' .fts[hidden]{display:none}' + Q + ' .fts button{width:100%;padding:0;border:0;border-radius:6px;background:none;cursor:pointer;line-height:0}' + Q + ' .fts img{width:100%;border-radius:6px}' + Q + ' .fts button.on,' + Q + ' .fts button:focus-visible{box-shadow:0 0 0 3px #fff;outline:0}',
    Q + ' .lg{display:flex;align-items:center;width:100%;min-height:64px;margin:12px 0 0;padding:12px 16px;border:0;border-radius:4px;background:rgba(255,255,255,.07);color:#fff;font-size:16px;line-height:22px;text-align:left;cursor:pointer}' + Q + ' .lg>span{flex:1;min-width:0;padding-right:16px}' + Q + ' .lg small{display:block;font-size:13px;line-height:18px;color:rgba(255,255,255,.65)}' + Q + ' .lg:focus-visible{outline:2px solid #fff;outline-offset:2px}' + Q + ' .lg[hidden]{display:none}',
    Q + ' .lg u{position:relative;flex:none;width:48px;height:28px;border-radius:14px;background:#5a5a5a;transition:background .15s}' + Q + ' .lg u::after{content:"";position:absolute;top:4px;left:4px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .15s}' + Q + ' .lg[aria-checked="true"] u{background:#2f9e55}' + Q + ' .lg[aria-checked="true"] u::after{transform:translateX(20px)}',
    Q + ' .px{margin-top:16px}' + Q + ' .px[hidden]{display:none}' + Q + ' .px>span{display:block;margin-bottom:10px;font-size:14px;color:rgba(255,255,255,.7);text-align:center}' + Q + ' .pin i{height:58px}',
    Q + ' .duo{display:flex;margin:0 -6px}' + Q + ' .duo .bt{flex:1;margin:20px 6px 0}' + Q + ' .bt.r{background:none;color:#ff7a80;margin-top:12px}' + Q + ' .bt.r:hover{background:rgba(255,255,255,.06)}',
    Q + ' .aps{margin:0;padding:0;list-style:none}' + Q + ' .aps li{display:flex;align-items:center;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.1)}' + Q + ' .aps svg{flex:none;width:26px;height:26px;margin-right:16px;color:#b3b3b3}' + Q + ' .aps div{flex:1;min-width:0;overflow-wrap:anywhere}' + Q + ' .aps small{display:block;font-size:13px;line-height:18px;color:rgba(255,255,255,.6)}' + Q + ' .aps button{flex:none;margin-left:12px;padding:8px 14px;border:0;border-radius:4px;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:600;cursor:pointer}' + Q + ' .aps em{flex:none;font-size:13px;font-style:normal;color:#6fdc8c}',
    Q + ' .gir{width:48px;height:48px;border-radius:50%;border:4px solid rgba(255,255,255,.2);border-top-color:#e50914;animation:pfc-g .9s linear infinite}@keyframes pfc-g{to{transform:rotate(360deg)}}' + Q + ' .certo{display:block;width:72px;height:72px;margin:0 auto 24px;padding:18px;border-radius:50%;background:#2f9e55}',
    '.pf-ed.pfc-ss .senha:not(.pfc-l),.pf-ed.pfc-ss form:not(.fnome),.pf-ed.pfc-ss .fnome .usr{display:none!important}.pfc-l{display:flex!important;align-items:center;width:100%;text-align:left}',
    '@media (max-width:600px){' + Q + ' .t1{margin-bottom:28px;font-size:30px}' + Q + ' .pfs{width:300px;margin:0 auto}' + Q + ' .pf{width:118px;margin:0 16px 14px;font-size:16px}' + Q + ' .pf>span{width:118px;height:118px;margin-bottom:10px}' + Q + ' .pf>span b{line-height:118px;font-size:48px}' + Q + ' .pf .mais svg{margin:27px}' + Q + ' .pf .lap svg{margin:37px}' + Q + ' .pfc-f h1,.pfc-f h1{font-size:28px;line-height:36px}.pfc-n{margin:0 -4px}.pfc-n i{height:58px;margin:0 4px;font-size:24px}}',
    '@media (max-height:500px) and (min-width:560px){' + Q + ' .meio{padding-top:20px;padding-bottom:20px}' + Q + ' .t1{margin-bottom:16px;font-size:28px}' + Q + ' .pf,' + Q + ' .pf>span{width:96px}' + Q + ' .pf>span{height:96px}' + Q + ' .pf>span b{line-height:96px}' + Q + ' .pf .mais svg{margin:16px}' + Q + ' .pf .lap svg{margin:26px}' + Q + ' .ger{margin-top:8px}}',
    /* TV: tudo em proporcao da tela */
    '.layout-tv ' + Q + ' .meio{padding:4vw}.layout-tv ' + Q + ' .t1{margin-bottom:3.200vw;font-size:3.600vw}.layout-tv ' + Q + ' .pfs{flex-wrap:nowrap;width:auto}.layout-tv ' + Q + ' .pf{width:12vw;margin:0 1.200vw;font-size:1.600vw;line-height:1.400}.layout-tv ' + Q + ' .pf>span{width:12vw;height:12vw;margin-bottom:1.200vw;border-radius:.6vw}.layout-tv ' + Q + ' .pf>span b{line-height:12vw;font-size:5vw}.layout-tv ' + Q + ' .pf small{height:1.800vw;font-size:1.250vw;line-height:1.800vw}.layout-tv ' + Q + ' .pf small svg{width:1.400vw;height:1.400vw}',
    '.layout-tv ' + Q + ' .pf:focus{color:#fff}.layout-tv ' + Q + ' .pf:focus>span{box-shadow:0 0 0 .35vw #fff}.layout-tv ' + Q + ' .ger{margin-top:3vw;padding:.9vw 2.200vw;font-size:1.400vw;line-height:1.400}.layout-tv ' + Q + ' .ger:focus{border-color:#fff;background:#fff;color:#141414;outline:0}',
    '.layout-tv ' + Q + ' .pfc-f{width:44vw}.layout-tv ' + Q + ' .pfc-f h1{font-size:2.600vw;line-height:1.250}.layout-tv ' + Q + ' .pfc-f p{font-size:1.500vw;line-height:1.450;margin-bottom:1.800vw}.layout-tv ' + Q + ' .err{font-size:1.400vw;line-height:1.400}.layout-tv ' + Q + ' .c .pfc-n{margin-top:1.400vw}.layout-tv ' + Q + ' .av{width:8vw;height:8vw;margin-bottom:1.200vw}.layout-tv ' + Q + ' .av b{line-height:8vw;font-size:3.500vw}.layout-tv ' + Q + ' .pfc-n{width:22vw;margin:0 auto}.layout-tv ' + Q + ' .pfc-n.seis{width:32vw}.layout-tv ' + Q + ' .pfc-n i{height:4.600vw;margin:0 .4vw;font-size:2.200vw}',
    Q + ' .tec{display:flex;flex-wrap:wrap;justify-content:center;width:21vw;margin:1.800vw auto 0}' + Q + ' .tec button{width:6vw;height:3.900vw;margin:.4vw;padding:0;border:0;border-radius:.4vw;background:rgba(255,255,255,.12);color:#fff;font-size:1.900vw;font-weight:600;outline:0}' + Q + ' .tec svg{width:2vw;height:2vw;vertical-align:middle}' + Q + ' .tec button:focus{background:#fff;color:#141414}' + Q + ' .tec i{width:6vw;margin:.4vw}',
    Q + ' .tvl{display:flex;align-items:center;justify-content:space-between;width:80vw;text-align:left}' + Q + ' .tvl h1{margin:0 0 2.400vw;font-size:3.400vw;line-height:1.150;font-weight:700}' + Q + ' .tvl ol{margin:0;padding:0;list-style:none;font-size:1.700vw;line-height:1.500;color:#d6d6d6}' + Q + ' .tvl li{display:flex;margin-bottom:1.500vw}' + Q + ' .tvl li>b{flex:none;width:2.600vw;height:2.600vw;margin-right:1.400vw;border-radius:50%;background:rgba(255,255,255,.16);text-align:center;font-size:1.400vw;line-height:2.600vw;color:#fff}' + Q + ' .tvl .cod{display:block;color:#fff;font-size:4.600vw;font-weight:700;line-height:1.200;letter-spacing:.5vw}' + Q + ' .tvl strong{color:#fff}' + Q + ' .qr{flex:none;width:25vw;height:25vw;margin-left:5vw;padding:1.600vw;border-radius:1vw;background:#fff}' + Q + ' .qr svg{display:block;width:100%;height:100%}',
    '@media (prefers-reduced-motion:reduce){' + Q + '{animation:none}}'
  ].join('\n');
  function estilos() {
    if (document.getElementById('pf-contas-css')) return;
    var st = document.createElement('style'); st.id = 'pf-contas-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  /* ---------- pecas ---------- */
  function campo(id, rotulo, extra, area) {
    return '<div class="cp"><' + (area ? 'textarea' : 'input') + ' id="pfc-' + id + '" placeholder=" " ' + extra + '>' + (area ? '</textarea>' : '') + '<label for="pfc-' + id + '">' + rotulo + '</label></div>';
  }
  function htmlNums(n, pin, rotulo) {
    var s = ''; for (var k = 0; k < n; k++) s += '<i></i>';
    return '<div class="pfc-n' + (pin ? ' pin' : '') + (n === 6 ? ' seis' : '') + '"><input type="' + (pin ? 'password' : 'text') + '" inputmode="numeric" pattern="[0-9]*" autocomplete="' + (pin ? 'off' : 'one-time-code') + '" aria-label="' + rotulo + '"' + (ehTv() ? ' tabindex="-1" readonly' : '') + '>' + s + '</div>';
  }
  /* pronto: chamado quando completa */
  function ligarNums(caixa, pronto) {
    var inp = caixa.querySelector('input'), c = [].slice.call(caixa.querySelectorAll('i')), pin = caixa.classList.contains('pin'), v = '';
    var o = {
      valor: function () { return v; },
      por: function (s) {
        var antes = v;
        v = String(s).replace(/\D/g, '').slice(0, c.length);
        if (inp.value !== v) inp.value = v;
        c.forEach(function (e, k) { e.textContent = v.charAt(k) ? (pin ? '\u2022' : v.charAt(k)) : ''; e.classList.toggle('on', k === Math.min(v.length, c.length - 1)); });
        caixa.classList.remove('mal');
        if (v.length === c.length && antes !== v && pronto) pronto(v);
      },
      erro: function () { o.por(''); caixa.classList.add('mal'); o.foco(); },
      foco: function () { if (!ehTv()) inp.focus({ preventScroll: true }); }
    };
    inp.addEventListener('input', function () { o.por(inp.value); });
    o.por('');
    return o;
  }
  function avatar(p) {
    if (p.Foto) return ' style="background-image:url(\'' + M.foto(p.Foto) + '\')">';
    if (p.Imagem) return ' style="background-image:url(\'' + esc(window.ApiClient.getUrl('Users/' + p.Id + '/Images/Primary', { height: 300 })) + '\')">';
    return '><b>' + esc((p.Nome || '?').charAt(0).toUpperCase()) + '</b>';
  }
  /* roda uma acao com o botao parado; mostra o motivo se nao der */
  function rodar(bt, err, fazer) {
    if (bt && bt.disabled) return Promise.resolve();
    if (bt) bt.disabled = true;
    if (err) err.textContent = '';
    return Promise.resolve(fazer()).catch(function (e) {
      console.warn('[pobreflix] contas', e && (e.status || e)); if (err) err.textContent = REDE;
    }).then(function () { if (bt) bt.disabled = false; });
  }

  /* ---------- tela por cima do site ---------- */
  var T = { el: null, fecha: null, foco: null };
  function abrir(html, op) {
    op = op || {};
    estilos();
    var t = T.el, antes = !t && document.activeElement;
    if (!t) {
      t = document.createElement('div');
      t.id = 'pf-quem'; t.tabIndex = -1; t.setAttribute('role', 'dialog'); t.setAttribute('aria-modal', 'true');
      document.body.appendChild(t);
      T.el = t; T.foco = antes;
      document.documentElement.classList.add('pfc-aberto');
    }
    T.fecha = op.fecha || null;
    t.innerHTML = (op.fecha && !ehTv() ? '<button type="button" class="fx" aria-label="Fechar">' + I.x + '</button>' : '') + '<div class="meio">' + html + '</div>';
    t.scrollTop = 0;
    var x = t.querySelector('.fx'); if (x) x.onclick = function () { voltar(); };
    var h = t.querySelector('h1'); if (h) t.setAttribute('aria-label', h.textContent);
    if (ehTv()) { var f = t.querySelector('[data-foco]') || t.querySelector('button:not([disabled])'); if (f) f.focus(); } else t.focus({ preventScroll: true });
    if (window.PFTV && window.PFTV.sincronizar) window.PFTV.sincronizar();
    return t;
  }
  function voltar() { var f = T.fecha; if (f) f(); }
  function fechar() {
    if (!T.el) return;
    T.el.remove(); T.el = null; T.fecha = null;
    document.documentElement.classList.remove('pfc-aberto');
    if (T.foco && T.foco.isConnected && T.foco.focus && !ehTv()) T.foco.focus({ preventScroll: true });
    if (window.PFTV && window.PFTV.sincronizar) window.PFTV.sincronizar();
  }
  function esperando() { abrir('<div class="gir" role="status" aria-label="Carregando"></div>'); }

  /* na TV, a pagina de tras termina de abrir e puxa o foco: ele volta */
  document.addEventListener('focusin', function (e) {
    var t = T.el; if (!t || !ehTv()) return;
    if (t.contains(e.target)) { t.pfFoco = e.target; return; }
    var f = t.pfFoco && t.contains(t.pfFoco) ? t.pfFoco : t.querySelector('[data-foco]') || t.querySelector('button:not([disabled])');
    if (f) f.focus();
  });
  /* teclado e controle remoto: nada passa para a pagina de tras */
  window.addEventListener('keydown', function (e) {
    var t = T.el;
    if (!t || e.ctrlKey || e.altKey || e.metaKey) return;
    var k = e.keyCode, a = document.activeElement, tv = ehTv(), l = [].filter.call(t.querySelectorAll('button:not([disabled]),input:not([tabindex="-1"]),textarea'), function (b) { return b.offsetWidth > 0; });
    if (k === 9 && l.length) {
      var n = l.indexOf(a);
      if (n < 0 || (e.shiftKey ? n === 0 : n === l.length - 1)) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
      return;
    }
    if (k === 27 || tv && (k === 461 || k === 10009 || k === 8)) { e.preventDefault(); e.stopImmediatePropagation(); voltar(); return; }
    if (!tv) { e.stopPropagation(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (k >= 48 && k <= 57 || k >= 96 && k <= 105) { if (t.pfNum) t.pfNum(String((k - 48) % 48)); return; }
    if (k === 13) { if (t.contains(a) && a.click) a.click(); return; }
    var d = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] }[k];
    if (!d) return;
    if (l.indexOf(a) < 0) { if (l[0]) l[0].focus(); return; }
    var r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, melhor = null, menos = 1e9;
    l.forEach(function (b) {
      if (b === a) return;
      var q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - x, dy = q.top + q.height / 2 - y, frente = dx * d[0] + dy * d[1], lado = Math.abs(d[0] ? dy : dx);
      if (frente < 8 || d[0] && lado > r.height / 2 + q.height / 2) return;
      var dist = frente + lado * 2;
      if (dist < menos) { menos = dist; melhor = b; }
    });
    if (melhor) melhor.focus();
  }, true);

  /* ---------- entrada ---------- */
  /* guarda a entrada onde o Jellyfin guarda a dele e abre o site de novo */
  function guardar(r, escolhido) {
    var c = {};
    try { c = JSON.parse(localStorage.getItem('jellyfin_credentials') || '{}') || {}; } catch (e) { c = {}; }
    var l = c.Servers || (c.Servers = []), id = r.Servidor || window.ApiClient.serverId(), s = l.filter(function (x) { return x.Id === id; })[0];
    if (!s) { s = { Id: id, ManualAddress: window.ApiClient.serverAddress(), LastConnectionMode: 2 }; l.push(s); }
    s.AccessToken = r.Token; s.UserId = limpo(r.Usuario); s.DateLastAccessed = Date.now();
    localStorage.setItem('jellyfin_credentials', JSON.stringify(c));
    localStorage.setItem('enableAutoLogin', 'true');
    gravar('sessionStorage', 'pf-perfil', escolhido ? limpo(r.Usuario) : null); gravar('localStorage', 'pf-perfil-em', null);
    esperando();
    history.replaceState(null, '', location.pathname + location.search + '#/home');
    location.reload();
  }

  /* com ?senha no endereco, usuario e senha aparecem mesmo no modo so e-mail: e a saida de quem administra se o e-mail falhar */
  var comEndereco = /[?&]senha(?=[=&]|$)/.test(location.search), so = !!C.so && !comEndereco;
  var bilhete = null, erroVolta = '', usarSenha = comEndereco;
  (function () {
    /* o que veio no endereco sai dele na hora */
    var m = /[?&]pftv=(\d+)/.exec(location.search), h = /[?&](pfg|pfl|pfge)=(\w+)/.exec(location.hash);
    if (m) { gravar('sessionStorage', 'pf-tv', m[1].length === 6 ? m[1] : '1'); history.replaceState(history.state, '', location.pathname + location.hash); }
    if (!h) return;
    if (h[1] === 'pfge') erroVolta = h[2] === 'conta' ? 'Esse Google não tem conta aqui. Informe seu email para criar uma.' : 'Não foi possível entrar com o Google. Tente de novo.';
    else bilhete = { Pedido: h[2], Segredo: h[1] === 'pfg' ? ler('sessionStorage', 'pf-g') || '' : '' };
    gravar('sessionStorage', 'pf-g', null);
    history.replaceState(history.state, '', location.pathname + location.search + '#/login');
  })();
  function usarBilhete() {
    var A = window.ApiClient;
    if (!bilhete || !A || !A.ajax || !A.deviceId || !A.deviceId()) return !!bilhete;
    var b = bilhete; bilhete = null;
    esperando();
    api('POST', '/Bilhete', b).catch(function () { return { Resultado: '' }; }).then(function (r) {
      if (r.Resultado === 'ok') { guardar(r); return; }
      fechar();
      erroVolta = r.Resultado === 'venceu' ? 'Esse link não vale mais. Peça outro.' : REDE;
      var lp = document.querySelector('#loginPage .pf-mail'); if (lp) lp.remove();
    });
    return true;
  }

  function podeGoogle() { return !!C.google && C.google === location.origin && !/; wv\)/.test(navigator.userAgent) && !window.NativeShell && !window.NativeInterface; }

  /* chamado enquanto a tela de login do Jellyfin esta aberta */
  function login(lp) {
    estilos();
    EU = { uid: null, em: 0, d: null, falhou: false };
    if (T.el && T.el.pfDono !== 'login' && !T.el.querySelector('.gir')) fechar();
    gravar('sessionStorage', 'pf-perfil', null); gravar('localStorage', 'pf-perfil-em', null);
    if (usarBilhete()) return;
    if (ehTv()) { loginTv(lp); return; }
    if (!C.email) return;
    lp.classList.add('pf-tem-mail');
    var cx = lp.querySelector(':scope > .pf-mail');
    if (!cx) {
      cx = document.createElement('div'); cx.className = 'pf-mail pfc-f';
      lp.appendChild(cx);
      if (erroVolta) usarSenha = false;
      lp.classList.toggle('pf-mail-on', !usarSenha); telaEmail(cx, '');
    }
    var topo = lp.querySelector('.pf-lg-topo');
    if (topo && !so && !topo.querySelector('.pfc-en')) {
      var en = document.createElement('button'); en.type = 'button'; en.className = 'pfc-en'; en.textContent = 'Entrar';
      en.onclick = function () { comSenha(cx); };
      topo.appendChild(en);
    }
    var ro = lp.querySelector('.readOnlyContent');
    if (ro && !ro.querySelector('.pfc-vem')) {
      var d = document.createElement('div'); d.className = 'pf-novo pfc-vem';
      d.innerHTML = '<button type="button" class="pf-elo">Entrar com email</button>';
      d.firstChild.onclick = function () { usarSenha = false; lp.classList.add('pf-mail-on'); telaEmail(cx, ''); };
      ro.insertBefore(d, ro.querySelector('.pf-novo'));
    }
  }
  function trocarTela(cx, html) {
    var lp = cx.closest('#loginPage');
    cx.innerHTML = html;
    if (lp) { lp.scrollTop = 0; window.scrollTo(0, 0); }
    return function (q) { return cx.querySelector(q); };
  }
  function comTeclado() { return window.matchMedia('(hover:hover)').matches; }

  function porta(cx, sim) {
    var lp = cx.closest('#loginPage'), f = document.getElementById('pf-login-fundo'); sim = sim && !usarSenha;
    if (lp) lp.classList.toggle('pf-porta', sim);
    if (f) { f.classList.toggle('porta', sim); if (sim) mural(f); }
  }
  function comSenha(cx) {
    usarSenha = true; porta(cx, false);
    var lp = cx.closest('#loginPage'), n = lp.querySelector('#txtManualName'); lp.classList.remove('pf-mail-on'); lp.scrollTop = 0; window.scrollTo(0, 0);
    if (n && comTeclado()) n.focus({ preventScroll: true });
  }

  /* capas do catalogo, inclinadas. Uma lista so por visita; a quantidade sai do tamanho da tela */
  var MU = null;
  function mural(f) {
    if (!C.mural) return;
    MU = MU || api('GET', '/Mural').catch(function (e) { console.warn('[pobreflix] mural', e && (e.status || e)); MU = null; return []; });
    MU.then(function (l) {
      if (!l.length || !f.isConnected) return;
      var w = window.innerWidth, h = window.innerHeight, m = f.querySelector('.mu'), t = f.getAttribute('data-t');
      /* o teclado do celular so encolhe a altura: nao refaz */
      if (m && t && Math.abs(w - t.split('x')[0]) < 40 && h <= +t.split('x')[1] + 40) return;
      f.setAttribute('data-t', w + 'x' + h);
      if (m) m.remove();
      var a = Math.round(w >= 1500 ? w * .1 : w >= 960 ? 150 : 118), g = Math.round(a / 15), lar = w * 1.05 + h * .45, alt = h * 1.05 + w * .2, k = 0, s = '';
      var grande = a * Math.min(window.devicePixelRatio || 1, 2) > 200, A = window.ApiClient;
      for (var y = 0; y < alt; y += a + g) {
        var x = 0, d = '', ini = -Math.round(a * (.2 + (k * 7 % 10) / 10));
        for (; x < lar - ini; k++) {
          var q = l[k % l.length], pe = q.P && k % 4 === 2, c = Math.round(pe ? a * 2 / 3 : a * 16 / 9);
          d += '<span style="width:' + c + 'px;height:' + a + 'px;margin-right:' + g + 'px"><img alt="" decoding="async" src="' + esc(A.getUrl('Items/' + q.I + '/Images/' + (pe ? 'Primary' : 'Thumb'), { maxHeight: grande ? 300 : 200, quality: 75, tag: pe ? q.P : q.D })) + '"></span>';
          x += c + g;
        }
        s += '<div style="margin:0 0 ' + g + 'px ' + ini + 'px">' + d + '</div>';
      }
      m = document.createElement('div'); m.className = 'mu'; m.setAttribute('aria-hidden', 'true');
      m.innerHTML = '<div class="mr" style="width:' + Math.round(lar) + 'px;height:' + Math.round(alt) + 'px;-webkit-transform:translate(-50%,-50%) rotate(8deg) skewX(-14deg);transform:translate(-50%,-50%) rotate(8deg) skewX(-14deg)">' + s + '</div><div class="mv"></div><div class="mc"></div>';
      f.appendChild(m);
      /* aparece de uma vez, quando a maioria chegou */
      var r = m.querySelector('.mr'), im = [].slice.call(m.querySelectorAll('img')), n = 0;
      var mostra = function () { r.classList.add('on'); }, um = function () { if (++n >= im.length * .8) mostra(); };
      im.forEach(function (i) { i.onload = um; i.onerror = function () { i.remove(); um(); }; });
      setTimeout(mostra, 4000);
    });
  }
  var espera = 0;
  window.addEventListener('resize', function () {
    clearTimeout(espera);
    espera = setTimeout(function () { var f = document.getElementById('pf-login-fundo'); if (f && f.classList.contains('porta')) mural(f); }, 250);
  });

  /* um campo so: quem tem conta recebe o codigo, quem nao tem vai para Criar conta */
  function telaEmail(cx, email) {
    var q = trocarTela(cx, '<div class="pt"><h1>Filmes, séries e muito mais, sem limites</h1><form novalidate><h2>Quer assistir? Informe seu email para entrar ou criar uma conta.</h2><div class="ln"><div class="cw">' +
      campo('email', 'Email', 'type="email" inputmode="email" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="120" aria-describedby="pfc-er"') +
      '<div class="err" id="pfc-er" role="alert"></div></div><button type="submit" class="bt va">Vamos lá' + I.seta + '</button></div></form>' +
      (podeGoogle() ? '<button type="button" class="bt b goo">' + GOOGLE + 'Continuar com o Google</button>' : '') + '</div>');
    var i = q('#pfc-email'), err = q('.err'), bt = q('.bt');
    porta(cx, true);
    i.value = email; err.textContent = erroVolta; erroVolta = '';
    i.addEventListener('input', function () { err.textContent = ''; i.removeAttribute('aria-invalid'); });
    q('form').onsubmit = function (e) {
      e.preventDefault();
      var v = i.value.trim().toLowerCase(), ruim = 'Informe um email válido.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { err.textContent = ruim; i.setAttribute('aria-invalid', 'true'); i.focus(); return; }
      rodar(bt, err, function () {
        return api('POST', '/Codigo', { Email: v }).then(function (r) {
          if (r.Resultado === 'ok') telaCodigo(cx, v, r.Pedido);
          else if (r.Resultado === 'esperando') telaEspera(cx, v, 'Seu pedido está esperando resposta', 'Quando ele for aprovado, avisamos em');
          else if (r.Resultado === 'nova' && M.cfg.acesso) telaCriar(cx, v);
          else err.textContent = r.Resultado === 'invalido' ? ruim : r.Resultado === 'nova' ? 'Não há conta com esse email.' : falha(r.Resultado);
        });
      });
    };
    if (q('.goo')) q('.goo').onclick = function () {
      rodar(this, err, function () {
        return api('POST', '/Google').then(function (r) {
          if (r.Resultado !== 'ok') { err.textContent = falha(r.Resultado); return; }
          gravar('sessionStorage', 'pf-g', r.Pedido); location.href = r.Endereco;
        });
      });
    };
    /* na chegada a tela fica limpa, como na Netflix; quem volta para trocar ja pode digitar */
    if (email && comTeclado() && !usarSenha) { i.focus({ preventScroll: true }); i.select(); }
  }

  /* depois de 30 segundos da para pedir outro */
  function reenviar(bt, err, pedir) {
    var falta = 30;
    bt.disabled = true;
    (function conta() {
      if (!bt.isConnected) return;
      bt.textContent = falta ? 'Reenviar em ' + falta + ' s' : 'Reenviar código.';
      if (!falta) { bt.disabled = false; return; }
      falta--; setTimeout(conta, 1000);
    })();
    bt.onclick = function () { rodar(bt, err, pedir).then(function () { if (bt.isConnected && !err.textContent) reenviar(bt, err, pedir); }); };
  }

  function faixa(email) { return '<div class="eml"><span>' + esc(email) + '</span><button type="button" class="outro">Trocar</button></div>'; }
  function telaCodigo(cx, email, pedido) {
    var q = trocarTela(cx, '<h1 tabindex="-1">Informe o código que enviamos para o seu email</h1>' + faixa(email) + '<form novalidate>' + htmlNums(6, false, 'Código de 6 números') +
      '<div class="err" role="alert"></div></form><p class="nt">Este código expira em 15 minutos.<br>Não recebeu o código? <button type="button" class="elo novo"></button></p>' +
      '<div class="aju"><button type="button" aria-expanded="false" aria-controls="pfc-aju">Ajuda' + I.seta + '</button><div id="pfc-aju" hidden><p>O código pode levar um minuto para chegar. Veja também a caixa de spam e a aba Promoções.</p>' + (so ? '' : '<button type="button" class="elo sen">Entrar com usuário e senha</button>') + '</div></div>');
    porta(cx, false);
    var err = q('.err'), cx6 = q('.pfc-n'), indo = false, n = ligarNums(cx6, function () { enviar(); });
    function enviar() {
      if (n.valor().length < 6) { err.textContent = 'Digite os 6 números.'; n.foco(); return; }
      if (indo) return;
      indo = true; cx6.classList.add('vai');
      rodar(null, err, function () {
        return api('POST', '/Entrar', { Pedido: pedido, Codigo: n.valor() }).then(function (r) {
          if (r.Resultado === 'ok') { guardar(r); return; }
          n.erro(); err.textContent = falha(r.Resultado);
        });
      }).then(function () { indo = false; cx6.classList.remove('vai'); });
    }
    q('.pfc-n input').addEventListener('input', function () { if (n.valor().length < 6) err.textContent = ''; });
    q('form').onsubmit = function (e) { e.preventDefault(); enviar(); };
    reenviar(q('.novo'), err, function () { return api('POST', '/Codigo', { Email: email }).then(function (r) { if (r.Resultado === 'ok') { pedido = r.Pedido; n.por(''); n.foco(); } else err.textContent = falha(r.Resultado); }); });
    q('.outro').onclick = function () { telaEmail(cx, email); };
    q('.aju>button').onclick = function () { var d = q('#pfc-aju'); d.hidden = !d.hidden; this.setAttribute('aria-expanded', !d.hidden); };
    if (!so) q('.sen').onclick = function () { comSenha(cx); };
    n.foco();
  }

  function telaCriar(cx, email) {
    var q = trocarTela(cx, '<h1>Crie sua conta</h1><p>Falta pouco! Assim que sua conta for aprovada, avisamos neste email.</p>' + faixa(email) + '<form novalidate>' +
      campo('nome', 'Nome do perfil', 'type="text" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" aria-describedby="pfc-nomem"') + '<div class="nm" id="pfc-nomem" role="status"></div>' +
      campo('quem', 'Quem é você?', 'maxlength="200"', true) + '<div class="dica">Escreva algo que ajude a reconhecer você.</div>' +
      '<div class="err" role="alert"></div><button type="submit" class="bt">Pedir acesso</button></form>');
    porta(cx, false);
    var err = q('.err'), nome = q('#pfc-nome'), quem = q('#pfc-quem'), serve = M.nomeServe(nome, q('.nm'));
    q('form').addEventListener('input', function (e) { err.textContent = ''; e.target.removeAttribute('aria-invalid'); });
    q('.outro').onclick = function () { telaEmail(cx, email); };
    q('form').onsubmit = function (e) {
      e.preventDefault();
      if (serve.ruim()) { serve.nao(); return; }
      if (quem.value.trim().length < 3) { err.textContent = 'Diga quem você é.'; quem.setAttribute('aria-invalid', 'true'); quem.focus(); return; }
      rodar(q('.bt'), err, function () {
        return api('POST', 'Acesso', { Nome: nome.value, Email: email, Quem: quem.value }).then(function (r) {
          if (r.Resultado === 'nome') { serve.nao(); return; }
          if (r.Resultado !== 'ok') { err.textContent = { cheio: 'Há muitos pedidos esperando. Tente de novo mais tarde.', fechado: 'Não estamos aceitando contas novas no momento.' }[r.Resultado] || falha(r.Resultado); return; }
          telaEspera(cx, email, 'Pedido enviado', 'Agora é só esperar a aprovação. A resposta chega em');
        });
      });
    };
    if (comTeclado()) nome.focus({ preventScroll: true });
  }
  function telaEspera(cx, email, titulo, texto) {
    var q = trocarTela(cx, '<h1 tabindex="-1">' + titulo + '</h1><p>' + texto + ' <b>' + esc(email) + '</b>, e é com esse email que você entra.</p><button type="button" class="bt g">Voltar ao início</button>');
    porta(cx, false);
    q('.bt').onclick = function () { telaEmail(cx, ''); };
    q('h1').focus({ preventScroll: true });
  }
  function nomeCerto(s) { s = String(s).trim().replace(/\s+/g, ' '); return s.length > 0 && s.length <= 20 && !/[^0-9A-Za-z\u00c0-\u024f '._\-]/.test(s) && /^[0-9A-Za-z\u00c0-\u024f]/.test(s) && !/['_\-]$/.test(s); }

  /* ---------- entrar na TV: o celular autoriza pela Conexao rapida do Jellyfin ---------- */
  var tvl = { vez: 0, senha: false };
  function loginTv(lp) {
    var ro = lp.querySelector('.readOnlyContent');
    if (ro && tvl.senha && !ro.querySelector('.pfc-cel')) {
      var b = document.createElement('div'); b.className = 'pf-novo pfc-cel';
      b.innerHTML = '<button type="button" class="pf-elo">Entrar com o celular</button>';
      b.firstChild.onclick = function () { tvl.senha = false; };
      ro.appendChild(b);
    }
    if (T.el || tvl.senha || tvl.abrindo) return;
    var A = window.ApiClient, vez = ++tvl.vez;
    if (!A || !A.getJSON) return;
    tvl.abrindo = true;
    A.getJSON(A.getUrl('QuickConnect/Enabled')).then(function (sim) {
      if (!sim) throw 0;
      return A.ajax({ type: 'POST', url: A.getUrl('QuickConnect/Initiate'), dataType: 'json' });
    }).then(function (r) {
      return A.getJSON(A.getUrl('Pobreflix/Contas/Qr/' + r.Code)).then(function (qr) { return [r, qr]; });
    }).then(function (x) {
      tvl.abrindo = false;
      if (vez !== tvl.vez || M.usuario()) return;
      var r = x[0], qr = x[1];
      var t = abrir('<div class="tvl"><div><h1>Entre pelo celular</h1><ol><li><b>1</b><span>Aponte a câmera para o código ao lado, ou abra <strong>' + esc(qr.Endereco) + '</strong></span></li><li><b>2</b><span>Entre na sua conta, se o celular pedir</span></li><li><b>3</b><span>Confirme este código<span class="cod">' + r.Code.slice(0, 3) + ' ' + r.Code.slice(3) + '</span></span></li></ol><button type="button" class="ger">' + (so ? 'Mostrar outro código' : 'Entrar com usuário e senha') + '</button></div>' +
        '<div class="qr"><svg viewBox="0 0 ' + qr.Lado + ' ' + qr.Lado + '" shape-rendering="crispEdges" role="img" aria-label="QR"><path d="' + qr.Traco + '" fill="#000"/></svg></div></div>');
      t.pfDono = 'login';
      t.querySelector('.ger').onclick = function () { if (so) { tvl.vez++; fechar(); return; } tvl.senha = true; tvl.vez++; fechar(); var n = document.querySelector('#loginPage #txtManualName'); if (n) n.focus(); };
      (function ver() {
        if (vez !== tvl.vez) return;
        A.getJSON(A.getUrl('QuickConnect/Connect', { secret: r.Secret })).then(function (s) {
          if (vez !== tvl.vez) return;
          if (!s.Authenticated) { setTimeout(ver, 3000); return; }
          tvl.vez++;
          return A.ajax({ type: 'POST', url: A.getUrl('Users/AuthenticateWithQuickConnect'), contentType: 'application/json', dataType: 'json', data: JSON.stringify({ Secret: r.Secret }) })
            .then(function (e) { guardar({ Token: e.AccessToken, Usuario: e.User.Id, Servidor: e.ServerId }); });
        }).catch(function (e) {
          /* o codigo venceu: outro aparece no lugar. Sem rede, tenta de novo */
          if (e && e.status === 404) { tvl.vez++; fechar(); } else setTimeout(ver, 5000);
        });
      })();
    }).catch(function (e) { if (e) console.warn('[pobreflix] tv, entrar', e.status || e); tvl.abrindo = false; tvl.senha = true; });
  }

  /* no celular, depois de entrar */
  function conectarTv(cod) {
    gravar('sessionStorage', 'pf-tv', null);
    var t = abrir('<div class="pfc-f"><h1>Conectar TV</h1><p>Confira se o código é o mesmo que está na sua TV agora. A TV entra na sua conta.</p><form novalidate>' + htmlNums(6, false, 'Código da TV') +
      '<div class="err" role="alert"></div><button type="submit" class="bt">Conectar</button><button type="button" class="bt g">Agora não</button></form></div>', { fecha: seguir });
    var err = t.querySelector('.err'), n = ligarNums(t.querySelector('.pfc-n'));
    if (cod.length === 6) n.por(cod); else n.foco();
    t.querySelector('.bt.g').onclick = seguir;
    t.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      if (n.valor().length < 6) { err.textContent = 'Digite os 6 números que aparecem na TV.'; n.foco(); return; }
      rodar(t.querySelector('.bt'), err, function () {
        var A = window.ApiClient;
        return A.ajax({ type: 'POST', url: A.getUrl('QuickConnect/Authorize', { code: n.valor(), userId: A.getCurrentUserId() }), dataType: 'json' }).then(function (sim) {
          if (sim !== true && sim !== 'true') throw 0;
          abrir('<div class="pfc-f c"><span class="certo">' + I.ok + '</span><h1>TV conectada</h1><p>Ela já vai abrir a sua conta.</p><button type="button" class="bt g">Fechar</button></div>', { fecha: seguir }).querySelector('.bt').onclick = seguir;
        }, function (x) { if (x && x.status && x.status < 500) { n.erro(); err.textContent = 'Esse código não está na tela da TV. Confira e tente de novo.'; } else throw x; });
      });
    };
  }

  /* ---------- quem esta assistindo ---------- */
  function carregar() { return api('GET', '').then(function (r) { if (limpo(r.Eu) === limpo(M.usuario())) EU.d = r; return r; }); }
  function jaEscolheu() {
    var uid = limpo(EU.uid);
    if (ler('sessionStorage', 'pf-perfil') === uid) return true;
    var em = +ler('localStorage', 'pf-perfil-em');
    /* outra aba, ou o site reaberto logo em seguida. Na TV pergunta sempre que abre */
    if (!ehTv() && em && Date.now() - em < 18e5) { gravar('sessionStorage', 'pf-perfil', uid); return true; }
    return false;
  }
  function escolheu() { gravar('sessionStorage', 'pf-perfil', limpo(EU.uid)); bateu = 0; }
  var bateu = 0;

  /* chamado a cada meio segundo com alguem dentro */
  function sincronizar(uid) {
    if (usarBilhete()) return;
    if (EU.uid !== uid) { EU = { uid: uid, em: 0, d: null, falhou: false }; if (T.el) fechar(); tvl.vez++; }
    if (!EU.d && Date.now() - EU.em > 10000) {
      EU.em = Date.now();
      carregar().then(function () { seguir(); }).catch(function (e) { console.warn('[pobreflix] contas', e && e.status); EU.falhou = true; });
    }
    if (EU.d && !T.el && Date.now() - bateu > 6e4 && jaEscolheu()) { bateu = Date.now(); gravar('localStorage', 'pf-perfil-em', bateu); }
    if (EU.convite && !T.el && !document.getElementById('pf-abre') && !document.getElementById('pf-fotos') && !document.getElementById('pf-app') && /^#\/home/.test(location.hash)) { EU.convite = false; telaMeuEmail(true); }
  }
  /* o que falta mostrar antes do site, uma coisa de cada vez */
  function seguir() {
    var d = EU.d;
    if (!d) { fechar(); return; }
    if (d.Perfis && d.Lista.length > 1 && !jaEscolheu()) { quem(true); return; }
    fechar();
    var tv = ler('sessionStorage', 'pf-tv');
    if (tv && !ehTv()) { conectarTv(tv); return; }
    if (C.email && d.Dono && !d.Email && !ehTv() && Date.now() - (+ler('localStorage', 'pf-email-depois') || 0) > 6048e5) EU.convite = true;
  }

  function quem(obrigatoria) {
    var d = EU.d;
    if (!d) return;
    var tv = ehTv(), pode = d.Dono && d.Lista.length < d.Maximo && !tv;
    var t = abrir('<h1 class="t1">Quem está assistindo?</h1><div class="pfs">' + d.Lista.map(function (p, i) {
      return '<button type="button" class="pf" data-i="' + i + '"' + (limpo(p.Id) === limpo(EU.uid) ? ' data-foco' : '') + '><span' + avatar(p) + '</span><em>' + esc(p.Nome) + '</em><small>' + (p.Pin ? I.cad : p.Infantil ? 'Infantil' : '') + '</small></button>';
    }).join('') + (pode ? '<button type="button" class="pf add"><span class="mais">' + I.mais + '</span><em>Adicionar</em><small></small></button>' : '') + '</div>' +
      (tv ? '<button type="button" class="ger sair">Usar outra conta</button>' : d.Infantil ? '' : '<button type="button" class="ger man">Gerenciar perfis</button>'), { fecha: obrigatoria ? null : fechar });
    t.addEventListener('click', clicou);
    function clicou(e) {
      var b = e.target.closest('.pf,.ger'); if (!b || !t.contains(b)) return;
      if (b.classList.contains('add')) { t.removeEventListener('click', clicou); novoPerfil(function () { quem(obrigatoria); }); return; }
      if (b.classList.contains('man')) { t.removeEventListener('click', clicou); gerenciar(function () { quem(obrigatoria); }); return; }
      if (b.classList.contains('sair')) { b.disabled = true; var A = window.ApiClient, fim = function () { location.hash = ''; location.reload(); }; A.logout().then(fim, fim); return; }
      var p = d.Lista[+b.getAttribute('data-i')]; if (!p) return;
      t.removeEventListener('click', clicou);
      var volta = function () { quem(obrigatoria); };
      if (p.Pin && (obrigatoria || limpo(p.Id) !== limpo(EU.uid))) telaPin(p, volta);
      else if (limpo(p.Id) === limpo(EU.uid)) { escolheu(); seguir(); }
      else { esperando(); entrar(p, {}, function (r) { volta(); avisar(falha(r)); }); }
    }
  }
  function avisar(tx) {
    var m = T.el && T.el.querySelector('.meio'); if (!m) return;
    var e = document.createElement('div'); e.className = 'pfc-f c'; e.innerHTML = '<div class="err" role="alert"></div>'; e.firstChild.textContent = tx; m.appendChild(e);
  }
  function entrar(p, dados, ruim) {
    return api('POST', '/Perfis/' + p.Id + '/Entrar', dados).then(function (r) {
      if (r.Resultado !== 'ok') { ruim(r.Resultado); return; }
      if (r.Token) { guardar(r, true); return; }
      escolheu();
      if (dados.Codigo) p.Pin = false;
      seguir();
    }).catch(function (e) { console.warn('[pobreflix] perfil', e && (e.status || e)); ruim(''); });
  }
  function teclado() {
    return '<div class="tec">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (k) { return '<button type="button" data-k="' + k + '"' + (k === 5 ? ' data-foco' : '') + '>' + k + '</button>'; }).join('') + '<i></i><button type="button" data-k="0">0</button><button type="button" data-k="a" aria-label="Apagar">' + I.apaga + '</button></div>';
  }
  function ligarTeclado(t, n) {
    t.pfNum = function (k) { if (t.contains(document.activeElement)) n.por(k === 'a' ? n.valor().slice(0, -1) : n.valor() + k); };
    [].forEach.call(t.querySelectorAll('.tec button'), function (b) { b.onclick = function () { t.pfNum(b.getAttribute('data-k')); }; });
  }

  function telaPin(p, volta) {
    var tv = ehTv(), vai = false;
    var t = abrir('<div class="pfc-f c"><span class="av"' + avatar(p) + '</span><h1>Digite o PIN de ' + esc(p.Nome) + '</h1><p></p>' + htmlNums(4, true, 'PIN de 4 números') + '<div class="err" role="alert"></div>' + (tv ? teclado() : '') +
      (C.email && EU.d.TemEmail ? '<div class="pe"><button type="button" class="elo esq' + (tv ? ' ger' : '') + '">Esqueci o PIN</button></div>' : '') + (tv ? '' : '<div class="pe"><button type="button" class="elo vol">Voltar</button></div>') + '</div>', { fecha: volta });
    t.querySelector('p').remove();
    var err = t.querySelector('.err'), n = ligarNums(t.querySelector('.pfc-n'), function (v) {
      if (vai) return; vai = true; err.textContent = '';
      entrar(p, { Pin: v }, function (r) { vai = false; n.erro(); err.textContent = falha(r); });
    });
    if (tv) ligarTeclado(t, n); else t.querySelector('.vol').onclick = volta;
    var esq = t.querySelector('.esq');
    if (esq) esq.onclick = function () {
      rodar(esq, err, function () {
        return api('POST', '/Perfis/' + p.Id + '/EsqueciPin').then(function (r) { if (r.Resultado === 'ok') telaEsqueci(p, r.Pedido, volta); else err.textContent = falha(r.Resultado); });
      });
    };
    n.foco();
  }
  function telaEsqueci(p, pedido, volta) {
    var tv = ehTv(), vai = false;
    var t = abrir('<div class="pfc-f c"><h1>Digite o código</h1><p>Ele foi para o e-mail da conta. O PIN de ' + esc(p.Nome) + ' será retirado, e você pode criar outro depois.</p>' + htmlNums(6, false, 'Código de 6 números') + '<div class="err" role="alert"></div>' + (tv ? teclado() : '<div class="pe"><button type="button" class="elo vol">Voltar</button></div>') + '</div>', { fecha: volta });
    var err = t.querySelector('.err'), n = ligarNums(t.querySelector('.pfc-n'), function (v) {
      if (vai) return; vai = true; err.textContent = '';
      entrar(p, { Pedido: pedido, Codigo: v }, function (r) { vai = false; n.erro(); err.textContent = falha(r); });
    });
    if (tv) ligarTeclado(t, n); else t.querySelector('.vol').onclick = volta;
    n.foco();
  }

  /* ---------- gerenciar ---------- */
  function gerenciar(volta) {
    var d = EU.d; if (!d) return;
    var sai = volta || fechar;
    var t = abrir('<h1 class="t1">Gerenciar perfis</h1><div class="pfs">' + d.Lista.map(function (p, i) {
      var pode = d.Dono || limpo(p.Id) === limpo(EU.uid);
      return '<button type="button" class="pf" data-i="' + i + '"' + (pode ? '' : ' disabled') + ' aria-label="Editar ' + esc(p.Nome) + '"><span' + avatar(p) + '<span class="lap">' + I.lapis + '</span></span><em>' + esc(p.Nome) + '</em><small>' + (p.Pin ? I.cad : p.Infantil ? 'Infantil' : '') + '</small></button>';
    }).join('') + (d.Dono && d.Lista.length < d.Maximo ? '<button type="button" class="pf add"><span class="mais">' + I.mais + '</span><em>Adicionar</em><small></small></button>' : '') + '</div><button type="button" class="ger b">Concluído</button>', { fecha: sai });
    [].forEach.call(t.querySelectorAll('.pf[data-i]'), function (b) { b.onclick = function () { editar(d.Lista[+b.getAttribute('data-i')], function () { gerenciar(volta); }); }; });
    if (t.querySelector('.add')) t.querySelector('.add').onclick = function () { novoPerfil(function () { gerenciar(volta); }); };
    t.querySelector('.ger').onclick = sai;
  }
  function novoPerfil(volta) {
    /* pelo perfil infantil se chega aos outros: o do administrador precisa de PIN antes */
    if (EU.d.PinAntes) editar(EU.d.Lista[0], volta, 'Antes de adicionar perfis, crie um PIN para o seu: ele é o do administrador, e sem PIN qualquer um da conta entraria nele.');
    else editar(null, volta);
  }

  function editar(p, volta, recado) {
    var d = EU.d, novo = !p, fts = M.fotos() || [], usadas = d.Lista.map(function (x) { return x.Foto; });
    var v = { foto: p ? p.Foto : null, kids: !!(p && p.Infantil), pin: !!(p && p.Pin) || !!recado };
    if (novo && fts.length) { var livres = fts.filter(function (f) { return usadas.indexOf(f.Id) < 0; }); v.foto = (livres.length ? livres : fts)[Math.floor(Math.random() * (livres.length || fts.length))].Id; }
    var dele = p && limpo(p.Id) === limpo(EU.uid), idade = novo || d.Dono && !p.Dono;
    var t = abrir('<div class="pfc-f"><h1>' + (novo ? 'Adicionar perfil' : 'Editar perfil') + '</h1>' + (recado ? '<p>' + esc(recado) + '</p>' : '<p></p>') + '<form novalidate>' +
      (fts.length ? '<button type="button" class="av" aria-label="Trocar foto"></button><div class="fts" hidden>' + fts.map(function (f) { return '<button type="button" data-f="' + esc(f.Id) + '" aria-label="' + esc(f.Nome) + '"><img alt="" loading="lazy" src="' + M.foto(f.Id) + '"></button>'; }).join('') + '</div>' : '') +
      campo('pnome', 'Nome', 'type="text" maxlength="' + (p && p.Dono ? 16 : 20) + '" autocomplete="off"') + (p && p.Dono && !so && !d.SemSenha ? '<div class="dica">Também é o seu usuário para entrar com senha.</div>' : '') +
      (idade ? '<button type="button" class="lg kid" role="switch"><span>Perfil infantil<small>Só títulos livres e até 10 anos</small></span><u></u></button>' : '') +
      '<button type="button" class="lg pn" role="switch"><span>Pedir PIN para entrar<small>4 números</small></span><u></u></button>' +
      '<div class="px atual" hidden><span>PIN atual</span>' + htmlNums(4, true, 'PIN atual') + '</div><div class="px nv" hidden><span></span>' + htmlNums(4, true, 'PIN novo') + '</div>' +
      '<div class="err" role="alert"></div><div class="duo"><button type="button" class="bt g can">Cancelar</button><button type="submit" class="bt">Salvar</button></div>' + (!novo && d.Dono && !p.Dono ? '<button type="button" class="bt r">Excluir perfil</button>' : '') + '</form></div>', { fecha: volta });
    var q = function (s) { return t.querySelector(s); }, err = q('.err'), nome = q('#pfc-pnome'), tem = !!(p && p.Pin);
    if (!recado) q('p').remove();
    nome.value = p ? p.Nome : '';
    var atual = ligarNums(q('.atual .pfc-n')), nv = ligarNums(q('.nv .pfc-n'));
    function pintar() {
      if (fts.length) { q('.av').style.backgroundImage = v.foto ? 'url("' + M.foto(v.foto) + '")' : ''; q('.av').innerHTML = (v.foto ? '' : '<b>' + esc((nome.value || '?').charAt(0).toUpperCase()) + '</b>') + '<i>' + I.lapis + '</i>'; [].forEach.call(t.querySelectorAll('.fts button'), function (b) { b.classList.toggle('on', b.getAttribute('data-f') === v.foto); }); }
      if (idade) q('.kid').setAttribute('aria-checked', v.kids);
      q('.pn').setAttribute('aria-checked', v.pin);
      /* so quem esta no proprio perfil precisa provar que sabe o PIN; o principal troca o dos outros */
      q('.atual').hidden = !(tem && dele && (!v.pin || v.trocar));
      q('.nv').hidden = !(v.pin && (!tem || v.trocar));
      q('.nv span').textContent = tem ? 'PIN novo' : 'Escolha 4 números';
      q('.pn small').textContent = tem && v.pin && !v.trocar ? 'Toque aqui para trocar o PIN' : '4 números';
    }
    if (fts.length) {
      q('.av').onclick = function () { q('.fts').hidden = !q('.fts').hidden; };
      q('.fts').onclick = function (e) { var b = e.target.closest('button'); if (b) { v.foto = b.getAttribute('data-f'); v.mudou = true; q('.fts').hidden = true; pintar(); q('.av').focus(); } };
    }
    if (idade) q('.kid').onclick = function () { v.kids = !v.kids; pintar(); };
    q('.pn').onclick = function (e) {
      /* com PIN: a chave liga e desliga; o resto da linha abre a troca */
      if (tem && v.pin && !v.trocar && !e.target.closest('u')) v.trocar = true; else { v.pin = !v.pin; v.trocar = false; }
      err.textContent = ''; pintar();
      if (!q('.atual').hidden) atual.foco(); else if (!q('.nv').hidden) nv.foco();
    };
    q('.can').onclick = volta;
    nome.addEventListener('input', function () { err.textContent = ''; nome.removeAttribute('aria-invalid'); if (!v.foto) pintar(); });
    q('form').onsubmit = function (e) {
      e.preventDefault();
      var o = {};
      if (!nomeCerto(nome.value)) { err.textContent = 'Escreva um nome, só com letras e números.'; nome.setAttribute('aria-invalid', 'true'); nome.focus(); return; }
      if (novo || nome.value.trim() !== p.Nome) o.Nome = nome.value;
      if (idade) o.Infantil = v.kids;
      if (v.foto && (novo || v.mudou)) o.Foto = v.foto;
      if (!q('.atual').hidden) { if (atual.valor().length < 4) { err.textContent = 'Digite o PIN atual.'; atual.foco(); return; } o.PinAtual = atual.valor(); }
      if (!q('.nv').hidden) { if (nv.valor().length < 4) { err.textContent = 'Escolha 4 números para o PIN.'; nv.foco(); return; } o.Pin = nv.valor(); } else if (tem && !v.pin) o.Pin = '';
      rodar(q('.duo .bt:not(.g)'), err, function () {
        return api('POST', '/Perfis' + (novo ? '' : '/' + p.Id), o).then(function (r) {
          if (r.Resultado !== 'ok') { err.textContent = r.Resultado === 'pin' ? 'O PIN atual não está certo.' : falha(r.Resultado); if (r.Resultado === 'pin') atual.erro(); return; }
          if (dele && (o.Foto || o.Nome)) M.mudou(o.Foto);
          return carregar().then(function () { atualizarConta(); if (recado) novoPerfil(volta); else volta(); });
        });
      });
    };
    if (q('.bt.r')) q('.bt.r').onclick = function () { apagar(p, function () { editar(p, volta); }, volta); };
    pintar();
    if (recado) nv.foco(); else if (novo && comTeclado()) nome.focus({ preventScroll: true });
  }
  function apagar(p, desiste, volta) {
    var t = abrir('<div class="pfc-f c"><span class="av"' + avatar(p) + '</span><h1>Excluir ' + esc(p.Nome) + '?</h1><p>O histórico, a lista e as preferências deste perfil somem para sempre.</p><div class="err" role="alert"></div><button type="button" class="bt sim">Excluir perfil</button><button type="button" class="bt g">Manter perfil</button></div>', { fecha: desiste });
    t.querySelector('.g').onclick = desiste;
    t.querySelector('.sim').onclick = function () {
      var err = t.querySelector('.err');
      rodar(this, err, function () {
        return api('DELETE', '/Perfis/' + p.Id).then(function (r) { if (r.Resultado !== 'ok') { err.textContent = falha(r.Resultado); return; } return carregar().then(function () { atualizarConta(); volta(); }); });
      });
    };
  }

  /* ---------- e-mail da conta ---------- */
  function telaMeuEmail(convite) {
    var tem = EU.d && EU.d.Email, sai = function () { if (convite) gravar('localStorage', 'pf-email-depois', Date.now()); fechar(); };
    var t = abrir('<div class="pfc-f"><h1>' + (tem ? 'Trocar e-mail' : 'Cadastre seu e-mail') + '</h1><p>' + (tem ? 'Um código vai para o e-mail novo, para confirmar.' : 'Com ele você entra sem senha: é só digitar o código que chega.' + (C.so ? '' : ' O usuário e a senha de agora continuam valendo.')) + '</p><form novalidate>' +
      campo('meu', 'E-mail', 'type="email" inputmode="email" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="120"') + '<div class="err" role="alert"></div><button type="submit" class="bt">Continuar</button><button type="button" class="bt g">' + (convite ? 'Agora não' : 'Cancelar') + '</button></form></div>', { fecha: sai });
    var i = t.querySelector('input'), err = t.querySelector('.err');
    t.querySelector('.g').onclick = sai;
    i.addEventListener('input', function () { err.textContent = ''; });
    t.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var v = i.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { err.textContent = 'Digite um e-mail válido.'; i.focus(); return; }
      rodar(t.querySelector('.bt'), err, function () { return api('POST', '/Email', { Email: v }).then(function (r) { if (r.Resultado === 'ok') confirmarEmail(v, r.Pedido, sai); else err.textContent = r.Resultado === 'invalido' ? 'Digite um e-mail válido.' : falha(r.Resultado); }); });
    };
    if (comTeclado()) i.focus({ preventScroll: true });
  }
  function confirmarEmail(email, pedido, sai) {
    var t = abrir('<div class="pfc-f"><h1>Digite o código</h1><p>Enviamos para <b>' + esc(email) + '</b>. Veja também a caixa de spam.</p><form novalidate>' + htmlNums(6, false, 'Código de 6 números') + '<div class="err" role="alert"></div><button type="submit" class="bt">Confirmar</button></form><div class="pe"><button type="button" class="elo novo"></button></div></div>', { fecha: sai });
    var err = t.querySelector('.err'), n = ligarNums(t.querySelector('.pfc-n'), function () { enviar(); });
    function enviar() {
      if (n.valor().length < 6) { err.textContent = 'Digite os 6 números.'; n.foco(); return; }
      rodar(t.querySelector('.bt'), err, function () {
        return api('POST', '/Email/Confirmar', { Pedido: pedido, Codigo: n.valor() }).then(function (r) {
          if (r.Resultado !== 'ok') { n.erro(); err.textContent = falha(r.Resultado); return; }
          return carregar().then(function () {
            atualizarConta();
            abrir('<div class="pfc-f c"><span class="certo">' + I.ok + '</span><h1>E-mail confirmado</h1><p>Da próxima vez, entre com <b>' + esc(email) + '</b>.</p><button type="button" class="bt g">Fechar</button></div>', { fecha: fechar }).querySelector('.bt').onclick = fechar;
          });
        });
      });
    }
    t.querySelector('form').onsubmit = function (e) { e.preventDefault(); enviar(); };
    reenviar(t.querySelector('.novo'), err, function () { return api('POST', '/Email', { Email: email }).then(function (r) { if (r.Resultado === 'ok') { pedido = r.Pedido; n.por(''); n.foco(); } else err.textContent = falha(r.Resultado); }); });
    n.foco();
  }

  /* ---------- aparelhos ---------- */
  function quando(iso) {
    var d = new Date(iso), dias = Math.floor((Date.now() - d) / 864e5);
    return dias < 1 ? 'usado hoje' : dias < 2 ? 'usado ontem' : dias < 30 ? 'usado há ' + dias + ' dias' : 'usado em ' + d.toLocaleDateString('pt-BR');
  }
  function telaAparelhos() {
    esperando(); T.fecha = fechar;
    api('GET', '/Aparelhos').then(function (l) {
      if (!T.el) return;
      var t = abrir('<div class="pfc-f"><h1>Aparelhos conectados</h1><p>Onde a sua conta está aberta. Não reconhece algum? Saia dele por aqui.</p><ul class="aps">' + l.map(function (a) {
        return '<li>' + I.aparelho + '<div>' + esc(a.Nome) + '<small>' + esc(a.App) + ' \u2022 ' + esc(a.Perfil) + ' \u2022 ' + (a.Este ? 'agora' : quando(a.Em)) + '</small></div>' + (a.Este ? '<em>Este aparelho</em>' : '<button type="button" data-id="' + a.Id + '" aria-label="Sair de ' + esc(a.Nome) + '">Sair</button>') + '</li>';
      }).join('') + '</ul><div class="err" role="alert"></div>' + (l.length > 1 ? '<button type="button" class="bt g todos">Sair de todos os outros</button>' : '') + '</div>', { fecha: fechar });
      function sair(b, id) {
        rodar(b, t.querySelector('.err'), function () {
          var A = window.ApiClient;
          return A.ajax({ type: 'DELETE', url: A.getUrl('Pobreflix/Contas/Aparelhos' + (id ? '/' + id : '')) }).then(telaAparelhos);
        });
      }
      [].forEach.call(t.querySelectorAll('.aps button'), function (b) { b.onclick = function () { sair(b, b.getAttribute('data-id')); }; });
      if (t.querySelector('.todos')) t.querySelector('.todos').onclick = function () { sair(this); };
    }).catch(function (e) { console.warn('[pobreflix] aparelhos', e && e.status); if (T.el) { abrir('<div class="pfc-f c"><h1>' + REDE + '</h1><button type="button" class="bt g">Fechar</button></div>', { fecha: fechar }).querySelector('.bt').onclick = fechar; } });
  }

  /* ---------- dentro de Conta > Perfil ---------- */
  var bloco = null;
  function conta(b) { if (b === bloco) return; bloco = b; atualizarConta(); }
  function atualizarConta() {
    var b = bloco, d = EU.d;
    if (!b || !b.isConnected) return;
    if (!d) { setTimeout(function () { if (EU.d) atualizarConta(); }, 1500); return; }
    estilos();
    var eu = d.Lista.filter(function (p) { return limpo(p.Id) === limpo(EU.uid); })[0], velho = b.querySelector('.pfc-ct');
    b.classList.toggle('pfc-ss', !d.Dono || d.SemSenha || !!C.so && !!d.Email);
    if (eu) b.querySelector('.nome b').textContent = eu.Nome;
    if (velho) velho.remove();
    var c = document.createElement('div'), linha = function (k, rot, val, acao) { return '<button type="button" class="pf-ed-c senha pfc-l" data-k="' + k + '"><span><small>' + rot + '</small><b>' + esc(val) + '</b></span><span class="tr"><em>' + acao + '</em>' + svg('<path d="M9 5l7 7-7 7"/>') + '</span></button>'; };
    c.className = 'pfc-ct';
    c.innerHTML = (C.email && d.Dono ? linha('email', 'E-mail para entrar', d.Email || 'Não cadastrado', d.Email ? 'Trocar' : 'Cadastrar') : '') +
      (d.Perfis && !d.Infantil ? linha('perfis', 'Perfis da conta', d.Lista.length === 1 ? 'Só o seu' : d.Lista.map(function (p) { return p.Nome; }).join(', '), 'Gerenciar') : '') +
      (d.Dono ? linha('aparelhos', 'Aparelhos conectados', 'Onde a conta está aberta', 'Ver') : '');
    c.onclick = function (e) {
      var l = e.target.closest('[data-k]'); if (!l) return;
      ({ email: function () { telaMeuEmail(false); }, perfis: function () { gerenciar(); }, aparelhos: telaAparelhos })[l.getAttribute('data-k')]();
    };
    b.querySelector('.pf-ed-d').appendChild(c);
  }

  /* ---------- menu do usuario ---------- */
  function menu() {
    if (!EU.d || !EU.d.Perfis) return;
    M.item('pfc-troca', '<path d="M4 8.500h14.500M15 5l3.500 3.500L15 12M20 15.500H5.500M9 12l-3.500 3.500L9 19"/>', EU.d.Lista.length > 1 ? 'Trocar de perfil' : 'Perfis', '', function () { setTimeout(function () { quem(false); }, 200); });
  }

  window.PFCT = {
    login: login, sincronizar: sincronizar, conta: conta, menu: menu, quem: function () { quem(false); },
    temPerfis: function () { return !!(EU.d && EU.d.Perfis); },
    renomear: function (n) { var e = EU.d && EU.d.Lista.filter(function (p) { return limpo(p.Id) === limpo(EU.uid); })[0]; if (e) { e.Nome = n; atualizarConta(); } },
    nome: function () { var e = EU.d && EU.d.Lista.filter(function (p) { return limpo(p.Id) === limpo(EU.uid); })[0]; return e ? e.Nome : ''; },
    infantil: function () { return !!(EU.d && EU.d.Infantil); },
    pedir: function (lp) { usarSenha = false; lp.classList.add('pf-mail-on'); telaEmail(lp.querySelector('.pf-mail'), ''); },
    /* a abertura espera saber se a tela de perfis aparece */
    pronto: function () { return M.usuario() ? !!EU.d || EU.falhou : !!T.el || ehTv() && tvl.senha || !ehTv() && (!C.email || !!document.querySelector('#loginPage .pf-mail')); },
    aberto: function () { return !!T.el; }
  };
})();
