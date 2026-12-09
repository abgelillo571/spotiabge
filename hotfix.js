// SpotiAbge hotfix — se descarga y ejecuta cada vez que se abre la app
// (y al pulsar "Reparar ahora"). Si esta vacio no hace nada.
//
// Aqui se pueden redefinir las funciones de la app cuando Spotify cambie algo, por ejemplo:
//   window.addAndAuto      -> lee titulo/artista/caratula del reproductor (nombres de canciones)
//   window.fetchMediaItems -> listas que ve Android Auto
//   window.searchMediaItems-> busqueda / voz en Android Auto
//   window.playFromUri     -> reproducir algo elegido en el coche
// y forzar hashes concretos:
//   window.__splDiscHashes['fetchPlaylist'] = '<hash>';
//
// Debe ser seguro ejecutarlo varias veces.

var SAB_HOTFIX_VER = '2026-12-09a';

// ---------------------------------------------------------------------------------------------
// Registro comun (se ve en el panel de la llave) y version del parche
window.__sabHotfixVer = SAB_HOTFIX_VER;
window.sabLog = window.sabLog || function(m){
  try {
    var l = JSON.parse(localStorage.getItem('sab_watch_log') || '[]');
    var d = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; };
    l.push(p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + ' ' + m);
    localStorage.setItem('sab_watch_log', JSON.stringify(l.slice(-80)));
  } catch (e) {}
  try { AndBridge.dbg('w', 'hotfix ' + m); } catch (e) {}
};

// ---------------------------------------------------------------------------------------------
// Auto-actualizacion (2026-12-03): antes el parche solo se aplicaba al recargar la pagina, y la app
// puede pasar dias sin recargarse. Ahora cada 20 min mira si hay version nueva y la aplica al momento,
// sin cortar la musica.
try {
(function sabAutoUpdate(){
  if (window.__sabAutoUpd) return;
  window.__sabAutoUpd = true;
  var DEF = 'https://raw.githubusercontent.com/abgelillo571/spotiabge/main/hotfix.js';
  function check(){
    var u = window.sabHotfixUrl ? window.sabHotfixUrl() : DEF;
    if (!u) return;
    var f = window.oriFetch || window.fetch.bind(window);
    f(u + (u.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), {credentials: 'omit', cache: 'no-store'})
      .then(function(r){ return r.ok ? r.text() : null; })
      .then(function(c){
        var m = c && c.match(/SAB_HOTFIX_VER = '([^']+)'/);
        if (!m || m[1] === window.__sabHotfixVer) return;
        try { localStorage.setItem('sab_hotfix_code', c); localStorage.setItem('sab_hotfix_at', String(Date.now())); } catch (e) {}
        window.sabLog('parche nuevo ' + m[1] + ' (antes ' + window.__sabHotfixVer + ')');
        try { (new Function(c))(); window.__sabHotfixRan = 'auto ' + m[1]; }
        catch (e) { window.__sabHotfixErr = 'auto: ' + e; }
      })
      .catch(function(){});
  }
  setTimeout(check, 20000);
  setInterval(check, 20 * 60000);
})();
} catch (e) { window.sabLog('error en sabAutoUpdate: ' + e); }

// ---------------------------------------------------------------------------------------------
// Panel de la llave: version del parche y ultimas lineas del registro (para hacer captura si algo falla)
try {
(function sabPanelInfo(){
  if (window.__sabPanelInfo) return;
  window.__sabPanelInfo = true;
  setInterval(function(){
    var h = document.getElementById('sab-host'), r = h && h.shadowRoot, card = r && r.querySelector('.card');
    if (!card) return;
    var box = r.querySelector('[data-a=hfinfo]');
    if (!box) {
      box = document.createElement('div');
      box.className = 'hint'; box.setAttribute('data-a', 'hfinfo');
      box.style.cssText = 'font-size:11px;line-height:1.35;white-space:pre-wrap;max-height:9em;overflow:auto;opacity:.85';
      card.appendChild(box);
    }
    var l = [];
    try { l = JSON.parse(localStorage.getItem('sab_watch_log') || '[]'); } catch (e) {}
    box.textContent = 'Parche ' + window.__sabHotfixVer + '\n' + l.slice(-12).reverse().join('\n');
  }, 2000);
})();
} catch (e) { window.sabLog('error en sabPanelInfo: ' + e); }

// ---------------------------------------------------------------------------------------------
try {
// Menu de los 3 puntos (2026-12-06). Spotify cambio el menu a "react-aria" (div[role=menu] con
// menuRow) y los scripts de la app buscaban ul[role=menu]: el menu salia flotando descolocado
// (pensado para 1920 px) y sin "Descargar". Aqui: hoja desde abajo a todo el ancho, fondo oscuro
// que cierra al tocarlo, cabecera con la cancion, submenus ("Anadir a lista") tambien como hoja,
// opcion "Descargar" y el boton atras del movil la cierra.
(function sabMenuSheet(){
  if (window.__sabMenuSheet) return;
  window.__sabMenuSheet = true;
  var ROOT = '[data-tippy-root]:has(> #context-menu > [data-encore-id="menu"])';
  var MENU = '#context-menu > [data-encore-id="menu"]';
  var POP = '[data-encore-id="popover"]:has([role="menu"])';
  var css =
    ROOT + '{position:fixed!important;inset:auto 0 0 0!important;transform:none!important;margin:0!important;width:100%!important;max-width:100%!important;z-index:2147483646!important}' +
    ROOT + ' #context-menu{width:100%!important;max-width:100%!important}' +
    MENU + '{width:100%!important;max-width:100%!important;min-width:0!important;max-height:62vh!important;overflow-y:auto!important;overscroll-behavior:contain;' +
      'border-radius:18px 18px 0 0!important;box-shadow:0 -10px 40px rgba(0,0,0,.65)!important;padding:4px 0 calc(14px + env(safe-area-inset-bottom,0px))!important;background:#1f1f1f!important;scrollbar-width:none}' +
    MENU + '::-webkit-scrollbar{display:none}' +
    MENU + '::before{content:"";display:block;width:36px;height:4px;border-radius:2px;background:rgba(255,255,255,.28);margin:8px auto 6px}' +
    MENU + ' [data-encore-id="menuRow"]{min-height:48px!important;padding-block:10px!important;padding-inline:16px!important}' +
    MENU + ' [data-encore-id="menuRow"] [aria-hidden="true"]:has(> [data-encore-id="text"]){display:none!important}' + // atajos de teclado (P, L, Alt+A)
    POP + '{position:fixed!important;inset:auto 0 0 0!important;transform:none!important;width:100%!important;max-width:100%!important;max-height:70vh!important;z-index:2147483647!important;' +
      'border-radius:18px 18px 0 0!important;box-shadow:0 -10px 40px rgba(0,0,0,.7)!important;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))!important;overflow-y:auto!important}' +
    POP + ' [data-encore-id="menuRow"]{min-height:46px!important;padding-inline:16px!important}' +
    '#sab-menu-dim{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2147483645;animation:sabDim .15s ease-out}' +
    '[data-sab-hid]{visibility:hidden!important}' + // the app's floating player bar sits above everything
    '.sab-menu-dl{display:flex!important;align-items:center;gap:12px;color:#fff;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.sab-menu-dl:active{background:rgba(255,255,255,.1)}' +
    '.sab-menu-dl svg{width:16px;height:16px;flex-shrink:0;fill:currentColor}' +
    '@keyframes sabDim{from{opacity:0}to{opacity:1}}' +
    '.sab-menu-head{display:flex;align-items:center;gap:12px;padding:2px 16px 12px;margin-bottom:4px;border-bottom:1px solid rgba(255,255,255,.1)}' +
    '.sab-menu-head img{width:48px;height:48px;border-radius:6px;object-fit:cover;flex-shrink:0;background:rgba(255,255,255,.08)}' +
    '.sab-menu-head div{min-width:0;flex:1}' +
    '.sab-menu-head b{display:block;font-size:15px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.sab-menu-head span{display:block;font-size:12px;color:rgba(255,255,255,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';
  var st = document.createElement('style');
  st.id = 'sab-menu-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var DL = 'M8 1a1 1 0 0 1 1 1v6.586l2.293-2.293a1 1 0 1 1 1.414 1.414l-4 4a1 1 0 0 1-1.414 0l-4-4a1 1 0 1 1 1.414-1.414L7 8.586V2a1 1 0 0 1 1-1zM2 13a1 1 0 0 1 1-1h10a1 1 0 1 1 0 2H3a1 1 0 0 1-1-1z';
  var open = false;

  function menu(){ return document.querySelector(MENU); }
  function esc(){
    var m = document.querySelector('[data-tippy-root] [role="menu"]:last-of-type') || menu();
    if (!m) return;
    var k = {key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true};
    m.dispatchEvent(new KeyboardEvent('keydown', k));
    m.dispatchEvent(new KeyboardEvent('keyup', k));
  }
  function close(){
    // a submenu closes first, then the main menu
    var pops = document.querySelectorAll(POP);
    esc();
    setTimeout(function(){ if (pops.length && menu()) esc(); }, 120);
    setTimeout(function(){ if (menu()) { var b = document.querySelector('[data-context-menu-open="true"]'); if (b) b.click(); } }, 400);
  }
  window.__splCloseCtxSheet = close;

  function notify(v){
    if (v === open) return;
    open = v;
    try { if (window.AndBridge && AndBridge.ctxMenuState) AndBridge.ctxMenuState(v); } catch (e) {}
  }

  function track(){
    var t = window.__splMenuTrack;
    if (t && t.trackId) return t;
    var b = document.querySelector('[data-context-menu-open="true"]');
    var row = b && b.closest('[data-testid="tracklist-row"]');
    if (!row) return null;
    var a = row.querySelector('a[href*="/track/"]'), img = row.querySelector('img');
    var m = a && (a.getAttribute('href') || '').match(/\/track\/([A-Za-z0-9]+)/);
    if (!m) return null;
    var arts = [].map.call(row.querySelectorAll('a[href*="/artist/"]'), function(x){ return (x.textContent || '').trim(); });
    var al = row.querySelector('a[href*="/album/"]');
    return {trackId: m[1], title: (a.textContent || '').trim(), artist: arts.filter(function(x, i){ return x && arts.indexOf(x) === i; }).join(', '),
      album: al ? (al.textContent || '').trim() : '', cover: img ? (img.currentSrc || img.src || '').replace(/ab67616d0000[0-9a-f]{4}/i, 'ab67616d0000b273') : ''};
  }

  // album pages: rows have no cover, use the page header's
  function pageCover(){
    var hd = document.querySelector('[data-testid="entity-header"], [data-testid="album-page"] header, main header');
    var i = hd && hd.querySelector('img');
    return i ? (i.currentSrc || i.src || '').replace(/ab67616d0000[0-9a-f]{4}/i, 'ab67616d0000b273') : '';
  }

  function decorate(m){
    var t = track();
    if (t && !t.cover) { t = Object.assign({}, t); t.cover = pageCover(); }
    if (t && !t.album && /\/album\//.test(location.pathname)) {
      var et = document.querySelector('[data-testid="entityTitle"]');
      if (et) { t = Object.assign({}, t); t.album = (et.textContent || '').trim(); }
    }
    if (t && !m.querySelector('.sab-menu-head')) {
      var h = document.createElement('div');
      h.className = 'sab-menu-head';
      h.setAttribute('role', 'presentation');
      var img = document.createElement('img'); img.alt = ''; if (t.cover) img.src = t.cover;
      var d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
      b.textContent = t.title || ''; s.textContent = t.artist || '';
      d.appendChild(b); d.appendChild(s); h.appendChild(img); h.appendChild(d);
      m.insertBefore(h, m.firstChild);
    }
    // "Descargar" (the app's offline mode plays these files)
    if (t && window.AndBridge && AndBridge.downloadTrack && !m.querySelector('.sab-menu-dl')) {
      {
        var c = document.createElement('div');
        c.className = 'sab-menu-dl encore-text-body-small';
        c.setAttribute('role', 'menuitem');
        c.setAttribute('data-encore-id', 'menuRow');
        c.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + DL + '"></path></svg><span>Descargar</span>';
        c.addEventListener('click', function(e){
          e.preventDefault(); e.stopPropagation();
          try {
            AndBridge.downloadTrack(JSON.stringify({trackId: t.trackId, title: t.title || '', artist: t.artist || '', album: t.album || '',
              cover: t.cover || '', trackNumber: t.trackNumber || 0, discNumber: t.discNumber || 0, year: t.year || 0}));
          } catch (x) {}
          close();
        }, true);
        var head = m.querySelector('.sab-menu-head');
        m.insertBefore(c, head ? head.nextSibling : m.firstChild);
      }
    }
  }

  var dim = null;
  // hide the app's own overlays (player bar, mascot) that use the top z-index while a menu is open
  function cover(on){
    if (!on) { [].forEach.call(document.querySelectorAll('[data-sab-hid]'), function(e){ e.removeAttribute('data-sab-hid'); }); return; }
    [].forEach.call(document.body.children, function(e){
      if (e.id === 'sab-menu-dim' || e.hasAttribute('data-tippy-root') || e.hasAttribute('data-sab-hid')) return;
      var cs = getComputedStyle(e);
      if (cs.position === 'fixed' && +cs.zIndex >= 2147483000) e.setAttribute('data-sab-hid', '');
    });
  }
  function sync(){
    var m = menu();
    if (m) {
      decorate(m);
      if (!dim) {
        dim = document.createElement('div');
        dim.id = 'sab-menu-dim';
        // close on the first touch, but keep the backdrop a moment so the same tap's click/up never reaches the page
        var eat = function(e){ e.preventDefault(); e.stopPropagation(); };
        ['pointerup', 'mousedown', 'mouseup', 'click', 'touchend'].forEach(function(n){ dim.addEventListener(n, eat, true); });
        dim.addEventListener('pointerdown', function(e){ eat(e); close(); }, true);
        document.body.appendChild(dim);
      }
      cover(true);
      notify(true);
    } else {
      if (dim) { var d = dim; dim = null; d.style.background = 'transparent'; setTimeout(function(){ d.remove(); }, 450); }
      cover(false);
      notify(false);
      window.__splMenuTrack = window.__splMenuTrack && document.querySelector('[data-context-menu-open="true"]') ? window.__splMenuTrack : null;
    }
  }
  // only body's direct children change when a menu opens/closes (tippy roots are appended to body)
  var pend = 0;
  new MutationObserver(function(){
    if (pend) return;
    pend = setTimeout(function(){ pend = 0; sync(); }, 30);
  }).observe(document.body, {childList: true});
  // the menu content arrives a moment after its root
  document.addEventListener('click', function(e){
    if (e.target && e.target.closest && e.target.closest('[aria-haspopup="menu"], [data-testid="more-button"]')) {
      setTimeout(sync, 80); setTimeout(sync, 300);
    }
  }, true);
  document.addEventListener('contextmenu', function(){ setTimeout(sync, 80); setTimeout(sync, 300); }, true);
})();
} catch (e) { window.sabLog('error en sabMenuSheet: ' + e); }

// ---------------------------------------------------------------------------------------------
try {
// Ahorro con la pantalla apagada (2026-12-06). Xiaomi cierra la parte web si gasta >2 % de CPU con la
// pantalla apagada, y Android la cierra por "uso excesivo de CPU". Los videos de fondo de las canciones
// (Canvas) se seguian descodificando con la pantalla apagada: la app solo los paraba al apagarla, no los
// que empiezan al cambiar de cancion despues. Aqui: con la pagina oculta ningun Canvas puede arrancar,
// los que suenan se paran, y al volver a la app se reanudan.
(function sabPower(){
  if (window.__sabPower) return;
  window.__sabPower = true;
  var P = HTMLMediaElement.prototype, play = P.play;
  function main(v){ try { return !!(window.splMediaEl && window.splMediaEl() === v); } catch (e) { return false; } }
  function isCanvas(v){
    if (!v || v.tagName !== 'VIDEO' || main(v)) return false;
    try {
      if (v.hasAttribute('loop')) return true;
      if (v.closest && v.closest('[data-testid*="canvas"], [class*="Canvas"], [class*="canvas"]')) return true;
      if (v.muted && v.closest && !v.closest('[data-testid="now-playing-bar"]')) return true;
    } catch (e) {}
    return false;
  }
  P.play = function(){
    if (document.hidden && isCanvas(this)) { this.__sabHeld = true; return Promise.resolve(); }
    return play.apply(this, arguments);
  };
  function park(){
    var n = 0;
    document.querySelectorAll('video').forEach(function(v){
      if (isCanvas(v) && !v.paused) { v.__sabHeld = true; try { v.pause(); n++; } catch (e) {} }
    });
    return n;
  }
  function resume(){
    document.querySelectorAll('video').forEach(function(v){
      if (!v.__sabHeld) return;
      v.__sabHeld = false;
      try { var p = play.call(v); if (p && p.catch) p.catch(function(){}); } catch (e) {}
    });
  }
  window.sabParkCanvas = park;
  document.addEventListener('visibilitychange', function(){ if (document.hidden) park(); else resume(); });
  setInterval(function(){ if (document.hidden) park(); }, 15000);
  if (document.hidden) park();
})();
} catch (e) { window.sabLog('error en sabPower: ' + e); }

// ---------------------------------------------------------------------------------------------
try {
// Menos trabajo cada segundo (2026-12-06). La pagina avisaba a la app nativa de la posicion de la cancion
// CADA segundo; la app reconstruia el estado del reproductor para Android Auto, la notificacion, el
// Bluetooth y el widget cada vez. Android ya calcula la posicion solo (sabe a que velocidad avanza), asi que
// solo hace falta avisar cuando algo cambia, al saltar a otro punto, o cada 30 s para corregir.
(function sabPosThrottle(){
  var S = {key: null, pos: 0, at: 0, playing: false, n: 0, sent: 0};
  window.__sabPosStats = S;
  function wrap(){
    var orig = window.updMedia;
    if (typeof orig !== 'function' || orig.__sabPos) return;
    var w = function(){
      S.n++;
      var key, now = Date.now(), pos = window.position;
      try { key = [window.track, window.artist, window.playing, window.repmode, window.isfav, window.shuffle, window.duration, window.cover].join('|'); }
      catch (e) { return orig.apply(this, arguments); }
      var exp = S.pos + (S.playing ? now - S.at : 0);
      var need = key !== S.key || window.__sabLyricsOn || !S.at || typeof pos !== 'number' ||
        Math.abs(pos - exp) > 2500 || now - S.at > 30000;
      if (!need) return;
      S.key = key; S.pos = typeof pos === 'number' ? pos : 0; S.at = now; S.playing = window.playing === true; S.sent++;
      return orig.apply(this, arguments);
    };
    w.__sabPos = true;
    w.__sabOrig = orig;
    window.updMedia = w;
  }
  wrap();
  if (!window.__sabPosIv) window.__sabPosIv = setInterval(wrap, 5000);
})();
} catch (e) { window.sabLog('error en sabPosThrottle: ' + e); }

// ---------------------------------------------------------------------------------------------
try {
// Cambio de cancion sin tirones (2026-12-06). La app manda connect-state / track-playback / melody por
// AndBridge.nFetch, que es una llamada SINCRONA: la pagina entera se quedaba congelada mientras esperaba a
// internet (~1,6 s en cada cambio de cancion). Las versiones nuevas de la app tienen AndBridge.sabFetch, la
// misma peticion pero en segundo plano; con la app vieja esto no hace nada y sigue como antes.
(function sabFetchAsync(){
  if (!window.AndBridge || typeof AndBridge.sabFetch !== 'function') return;
  var cbs = {}, n = 0;
  var S = window.__sabFetchStats = {async: 0, done: 0, timeouts: 0};
  window.__sabFetchDone = function(id, raw){
    var c = cbs[id];
    if (!c) return;
    delete cbs[id];
    S.done++;
    c(raw);
  };
  function nativeFetch(url, optsJson){
    return new Promise(function(resolve){
      var id = 'f' + (++n);
      var t = setTimeout(function(){
        if (!cbs[id]) return;
        delete cbs[id];
        S.timeouts++;
        resolve(JSON.stringify({status: 0, body: 'timeout'}));
      }, 45000);
      cbs[id] = function(raw){ clearTimeout(t); resolve(raw); };
      S.async++;
      AndBridge.sabFetch(id, String(url), optsJson);
    });
  }
  // same as the app's mngFetch (ClassicBridge.js), only the native call is awaited instead of blocking
  var mng = async function(url, opts){
    var o = opts || {};
    var h = o.headers || {};
    var headers = {};
    if (typeof h.forEach === 'function') {
      h.forEach(function(v, k){ headers[k] = v; });
    } else if (typeof h.get === 'function') {
      try {
        headers['Authorization'] = h.get('Authorization');
        headers['Client-Token'] = h.get('Client-Token');
        headers['Content-Type'] = h.get('Content-Type');
      } catch (e) {}
    } else {
      headers = h;
    }
    var body = null;
    if (o.body) body = (typeof o.body === 'string') ? o.body : JSON.stringify(o.body);
    var raw = await nativeFetch(url, JSON.stringify({method: o.method || 'GET', headers: headers, body: body}));
    var data;
    try { data = JSON.parse(raw); }
    catch (e) { throw new Error('Bad native response: ' + raw); }
    if (!data || data.status === 0) throw new Error('network error: ' + (data ? data.body : 'unknown'));
    return {
      status: data.status,
      ok: data.status >= 200 && data.status < 300,
      headers: new Headers(data.headers || {}),
      url: url,
      json: function(){ return Promise.resolve(JSON.parse(data.body || '{}')); },
      text: function(){ return Promise.resolve(data.body || ''); },
      arrayBuffer: function(){ return Promise.resolve(new TextEncoder().encode(data.body || '').buffer); },
      clone: function(){ return this; }
    };
  };
  mng.__sabAsync = true;
  // only where the app uses the native path at all (window.mngFetch exists)
  function wrap(){ if (window.mngFetch && !window.mngFetch.__sabAsync) window.mngFetch = mng; }
  wrap();
  if (!window.__sabFetchIv) window.__sabFetchIv = setInterval(wrap, 5000); // the app may inject its own again
})();
} catch (e) { window.sabLog('error en sabFetchAsync: ' + e); }

// ---------------------------------------------------------------------------------------------
// Vigilante anti-cuelgues (2026-11-14, v2 2026-12-06c): con la pantalla apagada el reproductor web
// a veces se queda "sonando" sin avanzar, y el boton del auricular ya no hace nada. Si la musica
// deberia sonar y no avanza, la recupera: 1) pausa+play  2) siguiente cancion  3) recarga.
// v2: una pausa NUNCA se deshace sola. Antes, si pausabas desde un sitio que el vigilante no veia
// (boton de Spotify, o la app volvia a meter su script y le quitaba el "chivato"), al minuto le
// volvia a dar a play. Ahora solo actua si el reproductor dice "sonando" y la cancion no avanza.
try {
(function sabWatchdog2(){
  if (window.__sabWatch2) return;
  if (typeof window.actPlayPause !== 'function' || typeof window.splIsPlaying !== 'function') {
    setTimeout(sabWatchdog2, 3000);
    return;
  }
  window.__sabWatch2 = true;
  window.__sabWatch = true;
  // retire the first version if it is still running in this page (it re-played paused music)
  var old = window.__sabWatchState;
  if (old) { try { Object.defineProperty(old, 'want', {get: function(){ return false; }, set: function(){}, configurable: true}); } catch (e) {} }
  var S = window.__sabWatchState2 = {want: false, lastPos: -1, sameSince: 0, step: 0, lastAct: 0, userPauseAt: 0, base: 0, selfUntil: 0, rewraps: 0, resumeUntil: 0};
  var TICK = 5000, STUCK = 25000, GAP = 20000;

  function log(m){ try { window.sabLog(m); } catch (e) {} }
  window.sabWatchLog = function(){ try { return JSON.parse(localStorage.getItem('sab_watch_log') || '[]'); } catch (e) { return []; } };

  function intent(play){
    if (play === false) { S.want = false; S.userPauseAt = Date.now(); }
    else if (play === true) { S.want = true; S.step = 0; S.sameSince = Date.now(); }
    else { S.want = !(window.splIsPlaying() === true); if (!S.want) S.userPauseAt = Date.now(); }
  }
  // headset / car / notification / the app's own buttons all go through actPlayPause; the app
  // re-injects its player script now and then, which replaces it -> check and re-wrap every tick
  function wrap(){
    var cur = window.actPlayPause;
    if (typeof cur !== 'function' || cur.__sabWatched2) return;
    var w = function(play){ intent(play); return cur.apply(this, arguments); };
    w.__sabWatched2 = true;
    w.__sabInner = cur;
    window.actPlayPause = w;
    if (S.rewraps++) log('play/pausa: chivato recolocado');
  }
  wrap();
  // the raw function, for our own recovery actions (they must not change the user's intent)
  function act(play){
    S.selfUntil = Date.now() + 4000;
    var f = window.actPlayPause;
    while (f && f.__sabInner) f = f.__sabInner;
    return (f || window.actPlayPause)(play);
  }
  // Spotify's own play/pause button (big player): real taps only, not the app's programmatic clicks
  document.addEventListener('click', function(e){
    try {
      if (!e.isTrusted || Date.now() < S.selfUntil) return;
      var b = e.target && e.target.closest && e.target.closest('[data-testid=control-button-playpause]');
      if (b) intent(undefined);
    } catch (x) {}
  }, true);

  function pos(){
    var r = document.querySelector('div[data-testid=playback-progressbar] input[type=range]');
    if (!r) return {p: -1, d: 0};
    return {p: parseInt(r.getAttribute('value') || r.value, 10) || 0, d: parseInt(r.getAttribute('max'), 10) || 0};
  }
  function remote(){ try { return !!(window.__splRemoteActive && window.__splRemoteActive()); } catch (e) { return false; } }
  function reloadAndResume(){
    try {
      var last = +(sessionStorage.getItem('sab_recover_at') || 0);
      if (Date.now() - last < 120000) { log('recarga omitida (hubo otra hace poco)'); return; }
      sessionStorage.setItem('sab_recover_at', String(Date.now()));
      sessionStorage.setItem('sab_pending_play', JSON.stringify({req: {resume: true}, t: Date.now()}));
      saveIntent();
    } catch (e) {}
    log('recargando el reproductor y reanudando');
    location.reload();
  }

  var pausedNoted = false;
  function tick(){
    try {
      wrap();
      var now = Date.now(), playing = window.splIsPlaying(), q = pos();
      // follow what is really happening when the user starts music from the app itself
      if (playing === true && !S.want && now - S.userPauseAt > 3000) { S.want = true; S.step = 0; }
      // paused (by the user, a call, another device...): never press play by ourselves
      if (playing !== true && S.want && now - S.lastAct > 15000 && now > S.resumeUntil) {
        if (!pausedNoted) { log('pausado (no lo reanudo yo)'); pausedNoted = true; }
        S.want = false; S.step = 0;
      }
      if (playing === true) pausedNoted = false;
      if (!S.want || playing !== true || remote() || q.p < 0) { S.lastPos = q.p; S.sameSince = now; return; }
      // only forward movement proves it plays; after an action it must really play again (3 s+)
      if (q.p > S.lastPos && S.lastPos >= 0 && S.step && q.p - S.base < 3000) { S.lastPos = q.p; return; }
      if (q.p > S.lastPos && S.lastPos >= 0) { S.lastPos = q.p; S.sameSince = now; if (S.step) log('recuperado (paso ' + S.step + ')'); S.step = 0; return; }
      if (q.p !== S.lastPos) { S.lastPos = q.p; if (S.step === 0) S.sameSince = now; return; }
      var stuck = now - S.sameSince;
      if (stuck < STUCK || now - S.lastAct < GAP) return;
      S.lastAct = now;
      S.base = q.p;
      var atEnd = q.d > 0 && q.p >= q.d - 2500;
      S.step++;
      if (S.step === 1) {
        log('sonando pero parado ' + Math.round(stuck / 1000) + 's (pos ' + q.p + '/' + q.d + ') -> ' + (atEnd ? 'siguiente' : 'pausa+play'));
        try { AndBridge.wakeUp(); } catch (e) {}
        if (atEnd) { S.selfUntil = now + 4000; window.actSkipForward(); }
        else { act(false); setTimeout(function(){ act(true); }, 1500); }
      } else if (S.step === 2) {
        log('sigue parado -> siguiente cancion');
        S.selfUntil = now + 4000;
        window.actSkipForward();
        setTimeout(function(){ if (window.splIsPlaying() !== true) act(true); }, 2500);
      } else {
        reloadAndResume();
        S.step = 0;
      }
    } catch (e) { log('error ' + e); }
  }
  // remember the intent so a page reload after Xiaomi kills the WebView keeps playing (and a paused
  // player stays paused)
  function saveIntent(){ try { localStorage.setItem('sab_intent2', JSON.stringify({want: S.want, t: Date.now()})); } catch (e) {} }
  setInterval(function(){ tick(); saveIntent(); }, TICK);
  function read(k){ try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  // "Reparar Spoti" (car) still writes the old key right before reloading
  var prev = read('sab_intent2'), carfix = read('sab_intent');
  if (carfix && carfix.want && (!prev || carfix.t > prev.t)) prev = carfix;
  if (window.splIsPlaying() === true) S.want = true;
  else if (prev && prev.want && Date.now() - prev.t < 5 * 60000) {
    S.want = true; S.sameSince = Date.now(); S.resumeUntil = Date.now() + 65000;
    log('el reproductor se reinicio mientras sonaba -> reanudando');
    var n = 0, iv = setInterval(function(){
      n++;
      if (window.splIsPlaying() === true || n > 40 || !S.want) { clearInterval(iv); return; }
      if (window.pBtn && window.spotDevId && n % 4 === 1) { try { AndBridge.wakeUp(); } catch (e) {} S.lastAct = Date.now(); act(true); }
    }, 1500);
  }
  log('vigilante v2 activo');

  // reCAPTCHA is only needed to log in, but keeps running and burns CPU with the screen off
  setInterval(function(){
    if (!document.hidden || !window.spotAuthToken) return;
    try { document.querySelectorAll('iframe[src*="recaptcha"]').forEach(function(f){ f.remove(); }); } catch (e) {}
  }, 30000);
})();
} catch (e) { window.sabLog('error en sabWatchdog2: ' + e); }

// ---------------------------------------------------------------------------------------------
// Anuncio atascado (2026-12-09). La app cambia el audio de los anuncios por un silencio corto, asi
// que pasan rapido; pero a veces el reproductor se queda parado en el anuncio y ya no sigue. Si lo
// que suena es un audio corto (anuncio, < 90 s, no una cancion normal) y lleva 12 s sin avanzar,
// sin que tu hayas pausado: 1) play / siguiente  2) recarga el reproductor y sigue con la musica.
try {
(function sabAdUnstick(){
  if (window.__sabAdUnstick) return;
  if (typeof window.splMediaEl !== 'function' || !window.__sabWatchState2) { setTimeout(sabAdUnstick, 3000); return; }
  window.__sabAdUnstick = true;
  var W = window.__sabWatchState2;
  var A = window.__sabAd = {src: '', seenAt: 0, t: -1, since: 0, step: 0, lastAct: 0};
  function log(m){ try { window.sabLog(m); } catch (e) {} }
  function adEl(){
    // normal songs play through MediaSource (blob:), the replaced ads are plain short files
    var q = document.querySelectorAll('audio,video'), best = null;
    for (var i = 0; i < q.length; i++) {
      var e = q[i], s = e.currentSrc || e.src || '';
      if (s && /^blob:/.test(s) && !e.paused) return null;   // a normal song is playing: an old ad element is just left over
      if (!s || /^blob:/.test(s)) continue;
      if (!(e.duration > 0 && e.duration < 90)) continue;
      if (!best || (best.paused && !e.paused)) best = e;
    }
    return best;
  }
  function tick(){
    try {
      var now = Date.now(), e = adEl();
      if (!e) { A.src = ''; A.step = 0; return; }
      var s = e.currentSrc || e.src;
      if (s !== A.src) { A.src = s; A.seenAt = now; A.t = e.currentTime; A.since = now; A.step = 0; return; }
      if (window.splIsPlaying && window.splIsPlaying() === true && !e.paused && !e.ended && e.currentTime !== A.t) { A.t = e.currentTime; A.since = now; return; }
      if (e.currentTime !== A.t) { A.t = e.currentTime; A.since = now; return; }
      if (W.userPauseAt > A.seenAt) return;                // you paused during the ad: leave it
      if (now - A.since < 12000 || now - A.lastAct < 12000) return;
      A.lastAct = now; A.step++;
      if (A.step === 1) {
        log('anuncio atascado (' + (e.ended ? 'terminado' : e.paused ? 'pausado' : 'parado') + ') -> play/siguiente');
        try { AndBridge.wakeUp(); } catch (x) {}
        W.selfUntil = now + 4000;
        if (e.ended) { try { window.actSkipForward(); } catch (x) {} }
        else { try { var p = e.play(); if (p && p.catch) p.catch(function(){}); } catch (x) {} }
        setTimeout(function(){ try { if (window.splIsPlaying() !== true) { W.want = true; window.actPlayPause(true); } } catch (x) {} }, 1500);
      } else {
        A.step = 0;
        var last = 0;
        try { last = +(sessionStorage.getItem('sab_ad_reload_at') || 0); } catch (x) {}
        if (last && now - last < 180000) { log('anuncio sigue atascado (ya recargue hace poco, espero)'); A.lastAct = now + 60000; return; }
        log('anuncio sigue atascado -> recargo y sigo con la musica');
        try {
          sessionStorage.setItem('sab_ad_reload_at', String(now));
          localStorage.setItem('sab_intent2', JSON.stringify({want: true, t: Date.now()}));
          sessionStorage.setItem('sab_pending_play', JSON.stringify({req: {resume: true}, t: Date.now()}));
        } catch (x) {}
        location.reload();
      }
    } catch (x) {}
  }
  setInterval(tick, 3000);
})();
} catch (e) { window.sabLog('error en sabAdUnstick: ' + e); }

// ---------------------------------------------------------------------------------------------
// Volumen atascado bajo (2026-12-02): la app baja la musica mientras Google Maps habla, pero Maps
// deja su canal de voz abierto en silencio y al cambiar de cancion la app lo vuelve a ver y baja la
// musica "para siempre" (hasta que suena una notificacion). Una indicacion de Maps dura pocos
// segundos: la bajada de volumen ahora se deshace sola a los 10 s.
try {
(function sabDuckGuard(){
  var orig = window.__splDuck;
  if (typeof orig !== 'function') { setTimeout(sabDuckGuard, 2000); return; }
  if (orig.__sabGuard) return;
  var timer = 0, since = 0;
  var guarded = function(on){
    clearTimeout(timer);
    if (on) {
      if (!since) { since = Date.now(); window.sabLog('musica bajada (Maps / asistente)'); }
      timer = setTimeout(function(){
        since = 0;
        window.sabLog('bajada atascada -> volumen normal a los 10 s');
        try { orig(false); } catch (e) {}
      }, 10000);
    } else if (since) {
      window.sabLog('volumen normal tras ' + Math.round((Date.now() - since) / 1000) + ' s');
      since = 0;
    }
    return orig(on);
  };
  guarded.__sabGuard = true;
  window.__splDuck = guarded;
  window.sabLog('proteccion de volumen activa');
})();
} catch (e) { window.sabLog('error en sabDuckGuard: ' + e); }

// ---------------------------------------------------------------------------------------------
// Volumen que se queda bajo y no sube (2026-12-06c). Ademas de la bajada por Maps/asistente (ver
// sabDuckGuard), vigila el volumen real de la musica: si baja de golpe sin que hayas tocado una
// barra de volumen y se queda bajo mas de 20 s, lo devuelve a como estaba. Todo queda en el registro
// del panel de la llave ("volumen ...") para saber de donde vino si vuelve a pasar.
try {
(function sabVolWatch(){
  if (window.__sabVolWatch) return;
  if (typeof window.splMediaEl !== 'function') { setTimeout(sabVolWatch, 3000); return; }
  window.__sabVolWatch = true;
  var V = window.__sabVol = {good: -1, last: -1, lowSince: 0, userAt: 0, ducked: false, fixes: 0, lastFixLog: -1e15};
  function log(m){ try { window.sabLog(m); } catch (e) {} }
  function pct(v){ return Math.round(v * 100) + '%'; }
  // know whether the app's "voice is speaking" duck is on (that one is expected to be low)
  function wrapDuck(){
    var d = window.__splDuck;
    if (typeof d !== 'function' || d.__sabVolW) return;
    var w = function(on){ V.ducked = !!on; return d.apply(this, arguments); };
    w.__sabVolW = true; w.__sabGuard = d.__sabGuard;
    window.__splDuck = w;
  }
  // a real touch on any volume bar (the app's or Spotify's) = the user chose the new volume
  function userVol(e){
    try {
      if (!e.isTrusted) return;
      var t = e.target;
      if (t && t.closest && (t.closest('#spl-vol') || t.closest('[data-testid=volume-bar]') || t.closest('[data-testid=volume-bar-toggle-mute-button]'))) V.userAt = Date.now();
    } catch (x) {}
  }
  ['pointerdown', 'input', 'keydown', 'wheel'].forEach(function(n){ document.addEventListener(n, userVol, true); });
  function tick(){
    try {
      wrapDuck();
      var m = window.splMediaEl(), now = Date.now();
      if (!m) return;
      var v = m.volume;                      // the app's duck keeps this at the level Spotify asked for
      if (!(v >= 0 && v <= 1)) return;
      var user = now - V.userAt < 15000;
      if (V.last >= 0 && Math.abs(v - V.last) >= 0.1) {
        log('volumen ' + pct(V.last) + ' -> ' + pct(v) + (user ? ' (tocaste la barra)' : ' (solo)') + (V.ducked ? ' [voz hablando]' : '') + (m.muted ? ' [silencio]' : ''));
      }
      V.last = v;
      if (user || V.good < 0) { V.good = v; V.lowSince = 0; return; }
      if (v >= V.good - 0.05) { if (v > V.good) V.good = v; V.lowSince = 0; return; }
      // lower than the user's level and nobody touched a volume bar
      if (!V.lowSince) V.lowSince = now;
      if (now - V.lowSince < 20000) return;
      V.fixes++;
      if (now - V.lastFixLog > 60000) { log('volumen atascado en ' + pct(v) + ' -> vuelvo a ' + pct(V.good)); V.lastFixLog = now; }
      m.volume = V.good;
      V.last = V.good;
      if (m.muted && !V.ducked) m.muted = false;
      V.lowSince = 0;
    } catch (e) {}
  }
  setInterval(tick, 5000);
  log('vigilante de volumen activo');
})();
} catch (e) { window.sabLog('error en sabVolWatch: ' + e); }

// ---------------------------------------------------------------------------------------------
// Boton "Reparar Spoti" en Android Auto (2026-12-02): fila con una llave inglesa arriba del todo en
// Inicio (al lado de "Tu cola") y en la cola. Al tocarla: devuelve el volumen normal, recarga el
// reproductor y sigue sonando. Sirve para cualquier cuelgue sin tocar el movil ni el Bluetooth.
try {
(function sabCarRepair(){
  var ID = 'sab:fix';
  var ITEM = {id: ID, name: 'Reparar Spoti', subtitle: 'Volumen normal y recargar sin cortar',
    image: 'https://raw.githubusercontent.com/abgelillo571/spotiabge/main/aa/reparar.png', playable: true};

  function log(m){ try { window.sabLog(m); } catch (e) {} }

  window.sabCarFix = function(){
    var t = 0;
    try { t = +(sessionStorage.getItem('sab_carfix_at') || 0); } catch (e) {}
    try { window.__splDuck && window.__splDuck(false); } catch (e) {}   // volumen normal ya
    if (Date.now() - t < 15000) { log('reparar pulsado otra vez, ya se esta recargando'); return; }
    log('reparar desde el coche -> volumen normal + recarga');
    try {
      sessionStorage.setItem('sab_carfix_at', String(Date.now()));
      sessionStorage.removeItem('sab_recover_at');
      sessionStorage.setItem('sab_pending_play', JSON.stringify({req: {resume: true}, t: Date.now()}));
      localStorage.setItem('sab_intent', JSON.stringify({want: true, t: Date.now()}));
    } catch (e) {}
    try { AndBridge.wakeUp(); } catch (e) {}
    setTimeout(function(){ location.reload(); }, 400);
  };

  function withRow(id, items){
    items = (items || []).filter(function(x){ return x && x.id !== ID; });
    var row = JSON.parse(JSON.stringify(ITEM));
    if (id === 'home') {
      // same group as "Tu cola" so both sit together at the top
      row.group = (items[0] && items[0].group) || 'Accesos rápidos';
      items.splice(items.length && items[0].id === 'queue' ? 1 : 0, 0, row);
    } else items.unshift(row);
    return items;
  }

  // the app re-injects its Android Auto script now and then, which replaces these functions:
  // re-wrap whenever that happens (keeping __sabBase so sab_aa keeps chaining to the original)
  function wrap(){
    var f = window.fetchMediaItems;
    if (typeof f === 'function' && !f.__sabFix) {
      var wf = function(id){
        if ((id === 'home' || id === 'queue') && window.__sabCap && !window.__sabCap[id]) {
          window.__sabCap[id] = function(items){
            try { AndBridge.onMediaItemsLoaded(id, JSON.stringify(withRow(id, items))); } catch (e) {}
          };
        }
        return f.apply(this, arguments);
      };
      wf.__sabBase = f.__sabBase || f;
      wf.__sabFix = true;
      window.fetchMediaItems = wf;
    }
    var p = window.playFromUri;
    if (typeof p === 'function' && !p.__sabFix) {
      var wp = function(uri){
        if (uri === ID) return window.sabCarFix();
        return p.apply(this, arguments);
      };
      wp.__sabBase = p.__sabBase || p;
      wp.__sabFix = true;
      window.playFromUri = wp;
    }
  }
  if (window.__sabCarRepair) return;
  window.__sabCarRepair = true;
  wrap();
  setInterval(wrap, 3000);
  // Android Auto keeps Inicio cached in memory: ask for it again so the cache gets the new row
  var tries = 0, iv = setInterval(function(){
    if (++tries > 60) { clearInterval(iv); return; }
    if (!window.spotAuthToken || !window.__sabCap || !(window.fetchMediaItems && window.fetchMediaItems.__sabFix)) return;
    clearInterval(iv);
    try { window.fetchMediaItems('home'); } catch (e) {}
  }, 3000);
})();
} catch (e) { window.sabLog('error en sabCarRepair: ' + e); }

// ---------------------------------------------------------------------------------------------
// Hora en punto (2026-11-14): mientras suena musica, a cada hora en punto una voz dice la hora
// ("Son las tres de la tarde en punto") bajando un momento la musica. Se activa/desactiva en el
// panel de la llave ("Decir la hora en punto"); al activarlo dice la hora actual como prueba.
try {
(function sabHourly(){
  if (window.__sabHourly) return;
  window.__sabHourly = true;
  var BASE = 'https://raw.githubusercontent.com/abgelillo571/spotiabge/main/hora/';
  // newer app builds speak the hour natively (works with the screen off and in offline mode)
  var NATIVE = !!(window.AndBridge && typeof AndBridge.sabSayHourNow === 'function');
  function on(){
    if (NATIVE) { try { return AndBridge.sabGetPref('SabHora') !== 'false'; } catch (e) { return true; } }
    try { return localStorage.getItem('sab_hora') !== 'off'; } catch (e) { return true; }
  }
  function setOn(v){
    if (NATIVE) { try { AndBridge.sabSetPref('SabHora', v ? 'true' : 'false'); } catch (e) {} return; }
    try { localStorage.setItem('sab_hora', v ? 'on' : 'off'); } catch (e) {}
  }
  function say(h){
    if (NATIVE) { try { AndBridge.sabSayHourNow(); } catch (e) {} return; }
    var a = new Audio(BASE + (h < 10 ? '0' : '') + h + '.mp3');
    var m = null, v = 1;
    try { m = window.splMediaEl && window.splMediaEl(); if (m) { v = m.volume; m.volume = Math.min(v, 0.25); } } catch (e) {}
    var back = function(){ try { if (m) m.volume = v; } catch (e) {} };
    a.onended = back; a.onerror = back;
    setTimeout(back, 8000);
    var p = a.play(); if (p && p.catch) p.catch(back);
  }
  window.sabSayHour = function(){ say(new Date().getHours()); };
  var last = -1;
  try { last = +(localStorage.getItem('sab_hora_last') || -1); } catch (e) {}
  if (!NATIVE) setInterval(function(){
    var d = new Date(), key = d.getDate() * 100 + d.getHours();
    if (d.getMinutes() > 1 || key === last || !on()) return;
    if (!(window.splIsPlaying && window.splIsPlaying() === true)) return;
    last = key;
    try { localStorage.setItem('sab_hora_last', String(key)); } catch (e) {}
    say(d.getHours());
  }, 15000);
  // switch in the repair panel (shadow DOM of #sab-host)
  setInterval(function(){
    var h = document.getElementById('sab-host'), r = h && h.shadowRoot, card = r && r.querySelector('.card');
    if (!card || r.querySelector('[data-a=hora]')) return;
    var b = document.createElement('button');
    b.className = 'b s'; b.setAttribute('data-a', 'hora');
    var hint = document.createElement('div'); hint.className = 'hint';
    hint.textContent = 'Una voz dice la hora cada hora en punto mientras suena la musica.';
    var label = function(){ b.textContent = 'Decir la hora en punto: ' + (on() ? 'activado' : 'desactivado'); };
    label();
    b.addEventListener('click', function(e){
      e.stopPropagation();
      setOn(!on());
      label();
      if (on()) window.sabSayHour();
    });
    var det = card.querySelector('details');
    card.insertBefore(hint, det); card.insertBefore(b, hint);
  }, 2000);
})();
} catch (e) { window.sabLog('error en sabHourly: ' + e); }
