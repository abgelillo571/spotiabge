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

var SAB_HOTFIX_VER = '2026-12-03a';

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
// Vigilante anti-cuelgues (2026-11-14): con la pantalla apagada el reproductor web a veces se
// queda "sonando" sin avanzar o atascado al final de una cancion, y el boton del auricular ya no
// hace nada. Si la musica deberia sonar (la ultima orden fue play) y no avanza, la recupera:
//   1) pausa+play   2) siguiente cancion si esta atascada al final   3) recarga y sigue sonando.
// Nunca pelea contra una pausa tuya (auricular, desconexion BT, coche) ni contra otro dispositivo.
// Guarda un registro en localStorage 'sab_watch_log' para diagnosticar luego.
try {
(function sabWatchdog(){
  if (window.__sabWatch) return;
  if (typeof window.actPlayPause !== 'function' || typeof window.splIsPlaying !== 'function') {
    setTimeout(sabWatchdog, 3000);
    return;
  }
  window.__sabWatch = true;
  var S = window.__sabWatchState = {want: false, lastPos: -1, sameSince: 0, step: 0, lastAct: 0, userPauseAt: 0};
  var TICK = 5000, STUCK = 25000, GAP = 20000;

  function log(m){ try { window.sabLog(m); } catch (e) {} }
  window.sabWatchLog = function(){ try { return JSON.parse(localStorage.getItem('sab_watch_log') || '[]'); } catch (e) { return []; } };

  // remember what the user asked for (headset / car / notification all go through actPlayPause)
  var orig = window.actPlayPause;
  window.actPlayPause = function(play){
    if (play === false) { S.want = false; S.userPauseAt = Date.now(); }
    else if (play === true) { S.want = true; S.step = 0; S.sameSince = Date.now(); }
    else { S.want = !(window.splIsPlaying() === true); if (!S.want) S.userPauseAt = Date.now(); }
    return orig.apply(this, arguments);
  };
  window.actPlayPause.__sabWatched = true;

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
    } catch (e) {}
    log('recargando el reproductor y reanudando');
    location.reload();
  }

  function tick(){
    try {
      var now = Date.now(), playing = window.splIsPlaying(), q = pos();
      // follow what is really happening when the user starts music from the app itself
      if (playing === true && !S.want && now - S.userPauseAt > 3000) { S.want = true; S.step = 0; }
      if (!S.want || remote() || q.p < 0) { S.lastPos = q.p; S.sameSince = now; return; }
      // only forward movement proves it plays; a jump back to 0 is just a (maybe frozen) new track
      // after an action it must really play again (3 s+), not just tick a few ms and stop
      if (q.p > S.lastPos && S.lastPos >= 0 && S.step && q.p - S.base < 3000) { S.lastPos = q.p; return; }
      if (q.p > S.lastPos && S.lastPos >= 0) { S.lastPos = q.p; S.sameSince = now; if (S.step) log('recuperado (paso ' + S.step + ')'); S.step = 0; return; }
      if (q.p !== S.lastPos) { S.lastPos = q.p; if (S.step === 0) S.sameSince = now; return; }
      var stuck = now - S.sameSince;
      // stopped on its own (not frozen while "playing"): wait longer, it may be a phone call
      if (stuck < (playing === true ? STUCK : 60000) || now - S.lastAct < (playing === true ? GAP : 60000)) return;
      S.lastAct = now;
      S.base = q.p;
      var atEnd = q.d > 0 && q.p >= q.d - 2500;
      S.step++;
      if (S.step === 1) {
        log('parado ' + Math.round(stuck / 1000) + 's (pos ' + q.p + '/' + q.d + ', sonando=' + playing + ') -> ' + (atEnd ? 'siguiente' : 'pausa+play'));
        try { AndBridge.wakeUp(); } catch (e) {}
        if (atEnd) window.actSkipForward();
        else if (playing === true) { orig(false); setTimeout(function(){ orig(true); }, 1500); }
        else orig(true);
      } else if (S.step === 2) {
        log('sigue parado -> siguiente cancion');
        window.actSkipForward();
        setTimeout(function(){ if (window.splIsPlaying() !== true) orig(true); }, 2500);
      } else {
        reloadAndResume();
        S.step = 0;
      }
    } catch (e) { log('error ' + e); }
  }
  // remember the intent so a page reload after Xiaomi kills the WebView ("ScreenOffCPUCheckKill") keeps playing
  function saveIntent(){ try { localStorage.setItem('sab_intent', JSON.stringify({want: S.want, t: Date.now()})); } catch (e) {} }
  setInterval(function(){ tick(); saveIntent(); }, TICK);
  var prev = null;
  try { prev = JSON.parse(localStorage.getItem('sab_intent') || 'null'); } catch (e) {}
  if (window.splIsPlaying() === true) S.want = true;
  else if (prev && prev.want && Date.now() - prev.t < 5 * 60000) {
    S.want = true; S.sameSince = Date.now();
    log('el reproductor se reinicio mientras sonaba -> reanudando');
    var n = 0, iv = setInterval(function(){
      n++;
      if (window.splIsPlaying() === true || n > 40) { clearInterval(iv); return; }
      if (window.pBtn && window.spotDevId && n % 4 === 1) { try { AndBridge.wakeUp(); } catch (e) {} orig(true); }
    }, 1500);
  }
  log('vigilante activo');

  // reCAPTCHA is only needed to log in, but keeps running and burns CPU with the screen off
  setInterval(function(){
    if (!document.hidden || !window.spotAuthToken) return;
    try { document.querySelectorAll('iframe[src*="recaptcha"]').forEach(function(f){ f.remove(); }); } catch (e) {}
  }, 30000);
})();
} catch (e) { window.sabLog('error en sabWatchdog: ' + e); }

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
