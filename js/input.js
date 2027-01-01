// Sandbox War – Eingabe: Tastatur und Touch. Liefert pro Bild einen Steuerzustand und einmalige Befehle.
(function () {
  'use strict';
  const TF = window.TF, M = TF.M;
  const I = (TF.Input = { touch: false });
  // Speicherstand vom alten Projektnamen uebernehmen (einmalig)
  // Reparatur: eine alte Umbenennung hat bei jedem Laden alle Eintraege verschoben ("sandboxwar.players" -> "sandboxwar.r.players" -> "sandboxwar.r.r.players" ...),
  // dadurch war nach jedem Neuladen alles weg. Verschobene Eintraege zurueckholen (der am wenigsten verschobene ist der neueste) und die Reste loeschen.
  try { const bad = Object.keys(localStorage).filter((k) => /^sandboxwar\.(r\.)+/.test(k)).sort((a, b) => a.length - b.length);
    for (const k of bad) { const n = k.replace(/^sandboxwar\.(r\.)+/, 'sandboxwar.'); if (localStorage.getItem(n) === null) localStorage.setItem(n, localStorage.getItem(k)); localStorage.removeItem(k); } } catch (e) { /* privater Modus */ }
  const keys = {}, cmds = [];
  let stick = { pitch: 0, roll: 0 }, throttle = 0;
  const tstate = { x: 0, y: 0, fire: false, release: false, launch: false, brake: false, back: false, boost: false };

  const ONCE = { KeyC: 'camera', KeyP: 'pause', KeyT: 'sound', F1: 'help', KeyH: 'hangar', Escape: 'pause', KeyU: 'upright', KeyK: 'shotcam' };
  const USED = ['ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyB', 'KeyM', 'KeyZ', 'KeyX', 'KeyV'];
  const flying = () => I.active && document.getElementById('screen').hidden; // in Menues (auch Pause) gehoeren Leertaste und Pfeile den Knoepfen und Reglern
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ONCE[e.code] && !e.repeat && !(e.code === 'Escape' && document.pointerLockElement)) cmds.push(ONCE[e.code]);
    if (USED.includes(e.code) || ONCE[e.code]) { keys[e.code] = true; if (flying() || e.code === 'F1') e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; if (flying() && (USED.includes(e.code) || ONCE[e.code])) e.preventDefault(); }); // Leertaste loest sonst einen fokussierten Knopf aus
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // ---------- Maus ----------
  // Zeiger: Abstand von der Bildmitte (-1..1) steuert je nach Fahrzeug; links Hauptwaffe, rechts Rakete, Mitte Bombe.
  // Ein Tipp/Klick auf ein Waffenfeld der Anzeige loest diese Waffe aus (auch auf dem Handy). Maus schaut und zielt immer.
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  I.mouse = { on: !coarse, inside: false, moved: false, x: 0, y: 0, nx: 0, ny: 0, dx: 0, dy: 0 }; // am PC schaut und zielt immer die Maus
  I.takeLook = () => { const m = I.mouse, d = { dx: m.dx, dy: m.dy }; m.dx = 0; m.dy = 0; return d; }; // Mausweg seit dem letzten Bild (Pixel)
  const held = {}; // pointerId -> Aktion
  const act = () => { const a = { fire: false, launch: false, release: false }; for (const k in held) a[held[k]] = true; return a; };
  // Mauslock: Klick ins Spiel fangt den Zeiger; dann zaehlt nur die Bewegung (virtueller Zeiger, in der Anzeige als Ring).
  // Esc loest den Lock (der Browser macht das selbst) und pausiert das Spiel; "Weiter" fangt ihn wieder.
  // Weiter mit Esc im Pausenmenue: die Maus erst nach dem Loslassen von Esc fangen. Esc ist die Taste, mit der der Browser
  // den Mausfang beendet; sofort gefangen, loeste er ihn wieder und die Pause kam gleich zurueck.
  let lockWait = false, lockAt = 0;
  window.addEventListener('keyup', (e) => { if (e.code === 'Escape' && lockWait) { lockWait = false; setTimeout(() => { if (I.active) I.lock(); }, 0); } });
  I.lock = () => { if (keys.Escape) { lockWait = true; return; } lockAt = performance.now(); const c = document.getElementById('view'); if (I.mouse.on && !I.touch && c && c.requestPointerLock && !document.pointerLockElement) { try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* nicht erlaubt */ } } };
  I.unlock = () => { lockWait = false; if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); };
  document.addEventListener('pointerlockchange', () => { const m = I.mouse; m.locked = !!document.pointerLockElement;
    if (m.locked) { m.nx = 0; m.ny = 0; m.inside = true; m.moved = true; } else if (I.active && performance.now() - lockAt > 400) cmds.push('lockpause'); }); // gleich nach dem Fangen verloren: keine neue Pause
  // pointermove statt mousemove: nach preventDefault() auf pointerdown kommen keine mousemove-Ereignisse mehr, solange die Taste gehalten wird
  window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const m = I.mouse; m.inside = true; m.moved = true;
    if (I.active) { m.dx += e.movementX || 0; m.dy += e.movementY || 0; }
    if (e.button >= 0) chord(e); // weitere Maustasten, solange eine gehalten wird, meldet der Browser als pointermove
    if (m.locked) { m.nx = M.clamp(m.nx + e.movementX / (window.innerWidth * 0.35), -1, 1); m.ny = M.clamp(m.ny + e.movementY / (window.innerHeight * 0.35), -1, 1); return; }
    m.x = e.clientX; m.y = e.clientY;
    m.nx = M.clamp((e.clientX - window.innerWidth / 2) / (window.innerWidth * 0.35), -1, 1); m.ny = M.clamp((e.clientY - window.innerHeight / 2) / (window.innerHeight * 0.35), -1, 1); });
  document.addEventListener('mouseleave', () => { I.mouse.inside = false; });
  // Touch, Raketen- und Bombenfeld: Tippen feuert (beim Loslassen), Halten ab 0,22 s feuert dauernd, hoch oder runter wischen wechselt den Typ
  const wp = {}; // pointerId -> { a, y, t: Zeitgeber, state: 'wait' | 'hold' | 'swiped' }
  const weaponDown = (e, a) => { e.preventDefault(); const id = e.pointerId, q = wp[id] = { a, x: e.clientX, y: e.clientY, state: 'wait' };
    q.t = setTimeout(() => { if (wp[id] === q && q.state === 'wait') { q.state = 'hold'; held[id] = a; } }, 220); };
  window.addEventListener('pointermove', (e) => { const q = wp[e.pointerId]; if (!q || q.state !== 'wait') return; const d = e.clientY - q.y;
    if (Math.abs(d) < 18 || Math.abs(d) < Math.abs(e.clientX - q.x)) return; clearTimeout(q.t); q.state = 'swiped';
    cmds.push(q.a === 'launch' ? (d < 0 ? 'missile' : 'missilePrev') : (d < 0 ? 'weapon' : 'weaponPrev')); });
  const weaponUp = (e, fire) => { const q = wp[e.pointerId]; if (!q) return; clearTimeout(q.t); delete wp[e.pointerId];
    if (q.state === 'wait' && fire && I.active) { const k = 'tap' + q.a; held[k] = q.a; setTimeout(() => { delete held[k]; }, 110); } }; // ein Schuss: die Taste gilt kurz als gedrueckt
  window.addEventListener('pointerup', (e) => weaponUp(e, true)); window.addEventListener('pointercancel', (e) => weaponUp(e, false));
  window.addEventListener('blur', () => { for (const id in wp) { clearTimeout(wp[id].t); delete wp[id]; } });
  window.addEventListener('pointerdown', (e) => {
    if (!I.active || (e.target.closest && e.target.closest('button, input, #screen, #askov, #setov, .stick, .slider'))) return;
    if (e.pointerType === 'mouse' && I.mouse.on && !I.mouse.locked && !I.touch && !(TF.Hud && TF.Hud.hitTest && TF.Hud.hitTest(e.clientX, e.clientY))) I.lock(); // Maus fangen; der Klick wirkt trotzdem sofort (verweigert der Browser den Lock, bleiben alle Tasten benutzbar)
    const hit = !I.mouse.locked && TF.Hud && TF.Hud.hitTest ? TF.Hud.hitTest(e.clientX, e.clientY) : null;
    if (I.touch && (hit === 'launch' || hit === 'release')) { weaponDown(e, hit); return; }
    const a = hit || (e.pointerType === 'mouse' ? ['fire', 'swap', 'secondary'][e.button] : null); // links Hauptwaffe, Mitte Rakete/Bombe wechseln, rechts Sekundaerwaffe
    if (!a && e.pointerType !== 'mouse' && TF.Render && TF.Render.follow) { cmds.push('camback'); e.preventDefault(); return; } // Action cam am Handy: die Waffenfelder sind weg, ein Tipp ins Bild fuehrt zurueck
    if (a === 'menu') { cmds.push('menu'); e.preventDefault(); }
    if (a === 'menu') { /* erledigt */ } else if (a === 'camM' || a === 'camB') { cmds.push(a === 'camM' ? 'shotcamM' : 'shotcamB'); e.preventDefault(); } // Lasche ueber dem Waffenfeld: ausloesen und hinterherfliegen
    else if (a === 'swap') { I.mid = performance.now(); e.preventDefault(); } else if (a) { held[e.pointerType === 'mouse' && !hit ? 'm' + e.button : e.pointerId] = a; e.preventDefault(); }
  });
  I.mid = 0; // Mitteltaste: kurz gedrueckt wechselt Raketen/Bomben, gehalten (ab 0,25 s) ist sie das Fernglas
  const midUp = () => { if (I.mid && performance.now() - I.mid < 250) cmds.push('swapgroup'); I.mid = 0; };
  const chord = (e) => { // e.buttons: 1 links, 2 rechts, 4 Mitte
    const down = !!(e.buttons & [1, 4, 2][e.button]);
    if (e.button === 1) { if (!down) midUp(); else if (I.active) I.mid = performance.now(); }
    else if (e.button === 0 || e.button === 2) { if (!down) delete held['m' + e.button]; else if (I.active) held['m' + e.button] = e.button ? 'secondary' : 'fire'; }
  };
  const up = (e) => { if (e.pointerType === 'mouse') { if (I.mid) midUp(); delete held.m0; delete held.m2; } delete held[e.pointerId]; }; // pointerup kommt erst mit der letzten Maustaste
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('blur', () => { for (const k in held) delete held[k]; I.mid = 0; });
  window.addEventListener('wheel', (e) => { if (I.active && e.deltaY) cmds.push(e.deltaY > 0 ? 'wnext' : 'wprev'); }, { passive: true }); // Mausrad: Typ der aktiven Sekundaerwaffe
  window.addEventListener('contextmenu', (e) => { if (I.active) e.preventDefault(); });
  window.addEventListener('auxclick', (e) => { if (I.active) e.preventDefault(); });
  I.nudgeThrottle = (d) => { throttle = M.clamp(throttle + d, 0, 1); };

  I.reset = function () { throttle = 0; stick = { pitch: 0, roll: 0 }; cmds.length = 0; I.backView = false; if (I.setThrottleKnob) I.setThrottleKnob(0); };
  I.setBoost = function (has) { const b = document.getElementById('bBoost'); if (b) b.style.display = has ? '' : 'none'; }; // Boost-Knopf nur mit Schubduesen
  I.setUpright = function (can) { const b = document.querySelector('#smallBtns .upr'); if (b) b.style.display = can ? '' : 'none'; }; // Aufrichten nur im freien Spiel und unverwundbar
  I.takeCommands = function () { return cmds.splice(0); };
  I.push = (c) => cmds.push(c); // Testhilfen
  I.backView = false; // mit C dauerhaft auf Rueckblick geschaltet
  I.lookBack = () => !!keys.KeyV || tstate.back || I.backView; // Rueckblick, solange gehalten

  // Steuerzustand fuer diesen Zeitschritt
  I.read = function (dt) {
    const ax = (neg, pos) => (keys[pos] ? 1 : 0) - (keys[neg] ? 1 : 0);
    if (I.touch) {
      stick.pitch = tstate.y; stick.roll = tstate.x;
    } else {
      // Tasten sind digital: Knueppel laeuft weich zum Ziel und federt zurueck
      const tp = ax('ArrowUp', 'ArrowDown'), tr = ax('ArrowLeft', 'ArrowRight'), k = Math.min(1, 5 * dt);
      stick.pitch += (tp - stick.pitch) * k; stick.roll += (tr - stick.roll) * k;
      throttle = M.clamp(throttle + ax('KeyS', 'KeyW') * 0.55 * dt, 0, 1);
    }
    const rudder = ax('KeyA', 'KeyD') || ax('KeyQ', 'KeyE'), ma = act();
    const brake = !!keys.KeyX || tstate.brake;
    return {
      pitch: stick.pitch, roll: stick.roll,
      yaw: rudder || stick.roll * 0.5,           // ohne Seitenruder lenkt der Knueppel am Boden mit
      rudder,                                    // nur das echte Seitenruder (fuer die Schraeglage in der Luft)
      lookBack: I.lookBack(),
      raw: { ws: ax('KeyS', 'KeyW'), ad: ax('KeyA', 'KeyD'), qe: ax('KeyQ', 'KeyE') }, // Panzer: W/S fahren, A/D Wanne, Q/E Turm, Bild auf/ab Rohr                    // Rueckblick: Lenkwaffen erfassen Ziele hinter dem Flugzeug
      throttle, brake, airbrake: brake, boost: !!keys.ShiftLeft || !!keys.ShiftRight || tstate.boost,
      fire: !!keys.Space || tstate.fire || ma.fire, release: !!keys.KeyB || tstate.release || ma.release, // B: Bombe
      launch: !!keys.KeyM || tstate.launch || ma.launch, secondary: !!ma.secondary, zoom: !!keys.KeyZ || (I.mid > 0 && performance.now() - I.mid >= 250),                        // M: Rakete
    };
  };

  // ---------- Touch-Bedienung ----------
  // Knopfleiste oben rechts. Desktop: nur Hilfe und Pause (alles andere liegt auf Tasten). Touch: alle Flugfunktionen;
  // Abbrechen geht ueber die Pause.
  const smallBtns = (keysShown) => {
    const k = (key) => (keysShown ? ' <kbd>' + key + '</kbd>' : '');
    if (keysShown) return '<div id="smallBtns"><button data-c="help">Help' + k('F1') + '</button><button data-c="pause">Pause' + k('Esc') + '</button></div>';
    // Touch: Waffen werden ueber die Waffenfelder rechts unten ausgeloest (js/hud.js), deshalb hier nur noch Hilfsknoepfe
    return '<div id="smallBtns"><button data-c="upright" class="upr">Upright</button><button id="bBoost">Boost</button><button data-c="camera">View</button><button id="bBack">Back</button>' +
      '<button data-c="help">Help</button><button data-c="pause">Pause</button></div>';
  };
  const wireSmall = (root, hold) => {
    root.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); cmds.push(b.dataset.c); }));
    for (const [id, key] of [['#bBrake', 'brake'], ['#bBoost', 'boost'], ['#bBack', 'back']]) { const el = root.querySelector(id); if (el) hold(el, key); }
  };
  const holdBtn = (el, key) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); tstate[key] = true; el.classList.add('on'); });
    const up = () => { tstate[key] = false; el.classList.remove('on'); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
  // Desktop: nur die Knopfleiste, mit der Maus bedienbar
  I.setupButtons = function (root) {
    root.hidden = false; root.classList.add('desk');
    root.innerHTML = smallBtns(true);
    wireSmall(root, holdBtn);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  I.setupTouch = function (root) {
    I.touch = true; root.hidden = false;
    root.innerHTML =
      '<div id="stick"><div id="knob"></div></div>' +
      '<div id="thr"><div id="thrKnob"></div><span></span></div>' +
      smallBtns(false);
    const $ = (id) => root.querySelector(id);
    const st = $('#stick'), knob = $('#knob');
    const moveStick = (e) => {
      const r = st.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / (R * 0.8), y = (e.clientY - r.top - R) / (R * 0.8);
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      tstate.x = x; tstate.y = y; // nach unten ziehen = Nase hoch
      knob.style.transform = `translate(${x * R * 0.8}px, ${y * R * 0.8}px)`;
    };
    st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); moveStick(e); });
    st.addEventListener('pointermove', (e) => { if (st.hasPointerCapture(e.pointerId)) moveStick(e); });
    const endStick = () => { tstate.x = tstate.y = 0; knob.style.transform = ''; };
    st.addEventListener('pointerup', endStick); st.addEventListener('pointercancel', endStick);

    const thr = $('#thr'), tk = $('#thrKnob');
    I.setThrottleKnob = (v) => { tk.style.bottom = `calc(${v * 100}% - ${v * 26}px)`; };
    // Regler ganz unten gehalten = Bremse (Flugzeug: Luftbremse); die Beschriftung wechselt dann auf BRAKE
    const thrLabel = thr.querySelector('span'), setBrake = (on) => { if (tstate.brake === on) return; tstate.brake = on; thr.classList.toggle('brake', on); thrLabel.textContent = on ? 'BRAKE' : ''; };
    const moveThr = (e) => { const r = thr.getBoundingClientRect(), raw = 1 - (e.clientY - r.top - 13) / (r.height - 26); throttle = M.clamp(raw, 0, 1); I.setThrottleKnob(throttle); setBrake(raw <= 0.03); };
    const endThr = () => setBrake(false); thr.addEventListener('pointerup', endThr); thr.addEventListener('pointercancel', endThr);
    thr.addEventListener('pointerdown', (e) => { thr.setPointerCapture(e.pointerId); moveThr(e); });
    thr.addEventListener('pointermove', (e) => { if (thr.hasPointerCapture(e.pointerId)) moveThr(e); });

    for (const el of [st, thr]) { el.addEventListener('pointerdown', () => el.classList.add('held')); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => el.classList.remove('held')); } // unberuehrt verblassen Knueppel und Regler (CSS)

    wireSmall(root, holdBtn);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  };
})();
