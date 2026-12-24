// Sandbox War – Ablauf: Bewaffnungsbildschirm, Spielschleife, Ende
(function () {
  'use strict';
  const TF = window.TF, W = TF.World, M = TF.M;
  const ME = 'local';                 // eigene Spielerkennung (im Mehrspielermodus die Peer-Kennung)
  const DT = 1 / 60;
  const screen = document.getElementById('screen');
  const params = new URLSearchParams(location.search);
  let world = null, loadout = JSON.parse(JSON.stringify(W.DEFAULT_LOADOUT));
  loadout.gunType = loadout.gunType || 'minigun'; loadout.bay = loadout.bay === undefined ? 150 : loadout.bay;
  // Favoriten: gespeicherte Bewaffnungen (Stationen, Bordwaffe, Munition, Schacht, Treibstoff) im Browser
  const favKeys = ['craft', 'stations', 'gunType', 'gunType2', 'gunFull', 'bay', 'shipGuns'];
  // Zuletzt geflogene Bewaffnung merken und beim naechsten Start wieder laden
  const saveLast = () => { keepCraft(); try { const l = {}; for (const k of favKeys) if (loadout[k] !== undefined) l[k] = loadout[k]; if (paidSlots) l.stations = loanOf(loadout.craft); localStorage.setItem('sandboxwar.lastLoadout', JSON.stringify(l)); } catch (e) { /* privater Modus */ } };
  try {
    const l = JSON.parse(localStorage.getItem('sandboxwar.lastLoadout') || 'null');
    if (l && Array.isArray(l.stations) && l.stations.length === loadout.stations.length && l.stations.every((t, i) => W.allowed(i).includes(t))) {
      for (const k of favKeys) if (l[k] !== undefined) loadout[k] = l[k];
      if (!W.GUNS[loadout.gunType]) delete loadout.gunType;
    }
  } catch (e) { /* kaputter Eintrag: Standard behalten */ }
  // Bewaffnung je Fahrzeug: beim Wechsel des Fahrzeugs kommt dessen letzte Bewaffnung zurueck
  const craftKeys = ['stations', 'gunType', 'gunType2', 'bay', 'shipGuns'];
  let perCraft = {}; try { const o = JSON.parse(localStorage.getItem('sandboxwar.loadouts') || '{}'); if (o && typeof o === 'object') perCraft = o; } catch (e) { /* kaputter Eintrag */ }
  // Soeldner: in den Slots stecken nur gekaufte Waffen (paidSlots). Gemerkt wird immer die Bewaffnung der anderen Spielarten, sonst waere sie nach einem Besuch im Soeldner-Hangar leer
  let paidSlots = false, loanSlots = loadout.stations.slice();
  const loanOf = (c) => { const m = perCraft[W.craftOf(c)], l = m && Array.isArray(m.stations) && m.stations.length === loadout.stations.length ? m.stations : loanSlots; return l.map((t, i) => (W.allowed(i, c).includes(t) ? t : 'none')); };
  const keepCraft = () => { if (!paidSlots) loanSlots = loadout.stations.slice(); const l = {}; for (const k of craftKeys) if (loadout[k] !== undefined) l[k] = JSON.parse(JSON.stringify(loadout[k])); if (paidSlots) l.stations = loanOf(loadout.craft); perCraft[W.craftOf(loadout.craft)] = l; try { localStorage.setItem('sandboxwar.loadouts', JSON.stringify(perCraft)); } catch (e) { /* privater Modus */ } };
  const loadFavs = () => { try { const f = JSON.parse(localStorage.getItem('sandboxwar.favs') || '[]'); return Array.isArray(f) ? f : []; } catch (e) { return []; } };
  const saveFavs = (f) => { try { localStorage.setItem('sandboxwar.favs', JSON.stringify(f)); } catch (e) { /* privater Modus */ } };
  // Konto und Geldoption bleiben im Browser gespeichert
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* privates Fenster */ } } };
  { const d0 = store.get('sandboxwar.diff', 'mittel'); loadout.difficulty = d0 === 'aus' ? 'gott' : W.DIFFICULTY[d0] ? d0 : 'mittel'; }
  let lastLB = false, shotCam = null, invert = store.get('sandboxwar.invert', '0') === '1'; // invert: Pfeil hoch = steigen // K gedrueckt: wartet auf das ausgeloeste Geschoss
  const SHOTCAM_KINDS = { bomb: 'Bomb', cluster: 'Bomb', nuke: 'Bomb', small: 'Bomb', rocket: 'Rocket', missile: 'Missile' };
  let account = +store.get('sandboxwar.money', W.MONEY.start), mode = store.get('sandboxwar.mode', 'karriere'), economy = false, savedMoney = null;
  if (!W.MODES[mode]) mode = 'karriere';
  economy = !!W.MODES[mode].money;
  if (!isFinite(account)) account = W.MONEY.start;
  let skills = {}; try { skills = JSON.parse(store.get('sandboxwar.skills', '{}')) || {}; } catch (e) { skills = {}; } // gekaufte Skills: { id: Stufe }
  // ---------- Spielerprofile: Name, Portraet, Konto, Skills, Bilanz und erledigte Auftraege (sandboxwar.players) ----------
  const MISSIONS = {}; for (const id in W.MISSIONS) if (!W.MISSIONS[id].random) MISSIONS[id] = W.MISSIONS[id]; // Auftraege mit Bilanz (ohne Zufallsinsel)
  let mission = store.get('sandboxwar.mission', 'strike'), levelSeed = 7; // gewaehlter Auftrag; Startwert der Insel (jeder Auftrag hat seine eigene)
  const menuSeed = () => W.MISSIONS[missionOk()].seed || 7; // Insel hinter den Menues: die des gewaehlten Auftrags
  const missionOk = () => { if (!W.MISSIONS[mission]) mission = 'strike'; return mission; };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clock = (sec) => Math.floor(sec / 60) + ':' + String(Math.round(sec) % 60).padStart(2, '0');
  let players = [], me = null;
  try { const a = JSON.parse(store.get('sandboxwar.players', '[]')); if (Array.isArray(a)) players = a.filter((q) => q && q.id && q.name); } catch (e) { players = []; }
  const career = () => mode === 'karriere', careerCraft = () => W.MISSIONS[forceMission || missionOk()].craft || 'jet'; // Karriere: der Auftrag gibt das Fahrzeug vor
  const owns = (c) => (career() ? W.craftOf(c) === careerCraft() : !!W.MODES[mode].infinite || !W.priceOf(c) || !!(me && (me.owned || []).includes(W.craftOf(c)))); // Soeldner: Fahrzeuge kauft man einmal
  // Soeldner: gekaufte Waffen je Fahrzeug gehoeren dem Spieler (me.paid[craft][slot]); nur sie stecken in den Slots
  const paidOf = () => { if (!me) return []; me.paid = me.paid || {}; const k = W.craftOf(loadout.craft); return me.paid[k] || (me.paid[k] = []); };
  let lastOwn = 'jet';
  const syncOwned = () => { // Fahrzeug und Slots auf das bringen, was der Spieler in dieser Spielart hat
    if (!owns(loadout.craft)) switchCraft(career() ? careerCraft() : owns(lastOwn) ? lastOwn : 'jet'); // ein nur angesehenes Fahrzeug: zurueck zum letzten eigenen
    lastOwn = loadout.craft;
    loadout.gunFull = true;
    if (!economy && paidSlots) { paidSlots = false; loadout.stations = loanOf(loadout.craft); }
    if (economy) { if (!paidSlots) keepCraft(); paidSlots = true; const pd = paidOf(); loadout.stations = loadout.stations.map((t, i) => (pd[i] && W.allowed(i, loadout.craft).includes(pd[i]) ? pd[i] : 'none')); }
  };
  const syncMoney = () => { const kp = frozen && frozen.players[ME]; if (kp && kp.money !== null) kp.money = account; saveProfile(); }; // nach jedem Kauf: Konto des laufenden Flugs und Profil
  const newPlayer = (name, face, money, sk) => ({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), name, face, money, skills: sk || {}, stats: { sorties: 0, won: 0, kills: 0, earned: 0 }, missions: {} });
  function usePlayer(pl) { // Profil aktivieren: Konto und Skills gehoeren dem Spieler
    me = pl; pl.stats = pl.stats || { sorties: 0, won: 0, kills: 0, earned: 0 }; pl.missions = pl.missions || {}; pl.skills = pl.skills || {};
    account = isFinite(+pl.money) ? +pl.money : W.MONEY.start; skills = pl.skills; savedMoney = null;
    if (!pl.temp) store.set('sandboxwar.player', pl.id);
  }
  function saveProfile() { // Konto und Skills ins Profil und in den Browserspeicher
    if (!me) return; me.money = Math.round(account); me.skills = skills;
    if (!me.temp) store.set('sandboxwar.players', JSON.stringify(players));
  }
  window.addEventListener('storage', (e) => { // ein anderer Tab hat Profile gespeichert: uebernehmen, sonst ueberschriebe dieser sie mit seinem alten Stand (nicht waehrend eines Einsatzes)
    if (e.key !== 'sandboxwar.players' || !me || me.temp || world || frozen || mp) return;
    try { const a = JSON.parse(e.newValue || '[]').filter((q) => q && q.id && q.name), q = a.find((x) => x.id === me.id); if (q) { players = a; usePlayer(q); } } catch (err) { /* kaputter Eintrag */ } });
  function record(p, m, won) { // Bilanz nach einem Einsatz; won: Auftrag erfuellt und gelandet
    if (!me || params.get('debug')) return;
    const st = me.stats; st.sorties++; st.kills += p.kills; if (p.money !== null) st.earned += Math.round(p.earned);
    if (won && MISSIONS[world.mission.id]) { st.won++; const r = me.missions[world.mission.id] || (me.missions[world.mission.id] = { won: 0, best: null, diffs: [] });
      r.won++; if (r.best === null || world.time < r.best) r.best = Math.round(world.time); if (!r.diffs.includes(world.difficulty)) r.diffs.push(world.difficulty); if (!m.civil) r.clean = true; }
    saveProfile();
  }
  loadout.fuel = 1; // man startet immer vollgetankt (keine Auswahl mehr; nachtanken im Hangar)
  let played = false; // ein Spiel lief: das Hauptmenue raeumt danach das Bild dahinter auf
  let camMode = 'chase', paused = false, acc = 0, last = 0, endShown = false, crashAt = 0;

  document.body.insertAdjacentHTML('beforeend', TF.Art.DEFS);
  if (params.get('notch')) for (const [k, v] of Object.entries(innerWidth > innerHeight ? { '--sl': 47, '--sr': 47, '--sb': 21 } : { '--st': 47, '--sb': 34 })) document.documentElement.style.setProperty(k, v + 'px'); // Testhilfe &notch=1: Raender eines Handys mit Kamera-Aussparung
  TF.Terrain.init(7);
  let glShow = params.get('gl') === '1' || store.get('sandboxwar.gl', '0') === '1'; // Grafikdiagnose unten links
  TF.Render.init(document.getElementById('view'));
  // Grafikproblem (verlorener WebGL-Kontext, Shaderfehler) sichtbar melden; ?gl=1 zeigt die Zeile immer
  { const gn = document.createElement('div'); gn.id = 'glnote'; gn.hidden = true; document.body.appendChild(gn); let seen = 0, was = false; // ohne Problem (note 0) bleibt die Zeile weg; glShow: Schalter in den Einstellungen oder ?gl=1
    gn.addEventListener('click', () => { gn.hidden = true; });
    setInterval(() => { const g = TF.Render.gl, always = glShow; if (always !== was) { was = always; gn.hidden = !always; } if (!g || (!always && g.note === seen)) return; const bad = g.lost > g.restored || g.errors.length > 0;
      if (g.note !== seen) { seen = g.note; gn.hidden = false; }
      gn.className = bad ? 'bad' : ''; gn.textContent = (g.lost > g.restored ? (g.reload ? 'The graphics card stopped drawing (WebGL context lost). Trying again with simpler graphics … ' : 'The graphics card stopped drawing (WebGL context lost), also with the simplest graphics. Update the graphics driver, try another browser, or let the browser use the faster graphics card of this computer (Windows: Settings › Display › Graphics). ') : g.note ? 'Graphics problem detected, switched to simple graphics. ' : '') + TF.Render.glInfo() + (always ? '' : ' (click to hide)'); }, 1000); }
  TF.Hud.init(document.getElementById('hud'));
  if (params.get('touch') === '1' || (params.get('touch') !== '0' && window.matchMedia('(pointer: coarse)').matches)) TF.Input.setupTouch(document.getElementById('touch'));
  else TF.Input.setupButtons(document.getElementById('touch'));
  window.addEventListener('resize', () => { TF.Render.resize(); TF.Hud.resize(); });

  // ---------- Steuerung (Pause und Hilfe mit F1) ----------
  // Jede Taste auf einer eigenen Zeile: links die Taste, rechts was sie tut
  const keyRows = (rows) => '<div class="ktab">' + rows.map(([k, t]) => '<b>' + k + '</b><span>' + t + '</span>').join('') + '</div>';
  // Steuerung: nur die Tasten des Fahrzeugs, das man gerade hat (Steuerklasse und was es tragen kann)
  const DRIVE = { // Fahrzeile je Steuerklasse; ein Fahrzeug kann seine eigene bekommen
    plane: ['W / S', 'set the throttle and it stays; the aircraft flies to where you look. A / D rudder, arrow keys fly by hand'],
    hover: ['W A S D', 'fly forward, back and sideways; E / Q climb and descend. Released it hovers and holds its height; the nose turns to your view'],
    ground: ['W A S D', 'W / S drive, A / D steer; released it slows down. The front weapon follows your view'],
    ship: ['W A S D', 'W / S move, A / D turn, E / Q climb and descend; released it stops and holds its height. The turrets on the side you look at follow your view and fire with the left mouse button, the others aim by themselves'],
    tank: ['W A S D', 'W / S drive, A / D turn the hull; released it rolls to a stop. Turret and gun follow your view'],
  };
  const controlsHtml = () => {
    const craft = W.craftOf(world && world.players[ME] ? world.players[ME].craft : loadout.craft), D = W.craftDef(craft), HU = W.hudOf(craft), plane = D.cls === 'plane', t = TF.Input.touch;
    const to = plane ? W.takeoff(Object.assign({}, loadout, { craft, skills })) : null, kmh = to ? Math.round(to.speed * 3.6 / 10) * 10 : 230;
    const rows = (t ? [
      ['Left stick', plane ? (invert ? 'push up' : 'pull down') + ' = climb, sideways = roll' : D.cls === 'ground' ? 'up = drive, down = reverse, sideways = steer' : 'up = forward, sideways = turn'], ['Throttle slider', (plane ? 'next to the stick: throttle; ' : D.cls === 'hover' ? 'next to the stick: climb and descend; ' : D.turret ? 'next to the stick: raises the gun; ' : '') + 'held at the very bottom: ' + (plane ? 'air brake' : 'brake')],
      ['Main weapon', 'bottom right: hold the field to fire'], HU.missiles && ['Missile field', 'tap: fire the selected missile; arrows on its left: other type'], HU.bombs && ['Bomb field', 'tap: drop the selected bomb; arrows on its left: other type'],
      ['Eye tab', 'above a weapon field: fire and follow with the action cam'], ['Boost', 'fire booster (hold); only shown with a booster on board'],
      ['Menu', 'red, under the map: pause, hangar, main menu']]
    : [
      ['Mouse', 'look around and aim: the crosshair shows where the weapons fire (click captures the mouse, Esc releases it)'],
      ['Mouse buttons', 'left main weapon, right the selected missile' + (HU.bombs ? ' or bomb (yellow frame)' : '') + ''],
      HU.missiles && HU.bombs && ['Middle button', 'switch between missiles and bombs'], ['Mouse wheel', 'choose the type of the selected weapon'],
      DRIVE[craft] || DRIVE[D.cls],
      !plane && ['X', 'brake (hold)'], ['Shift', 'booster (hold)'], ['C', 'view: outside / cockpit / down / rear'], ['V', 'look back (hold)'], ['K', 'action cam: fire the selected weapon and follow it (K again: back)'],
      skills.sniper && ['Hold middle button', 'binoculars: four-times zoom (also Z)'], ['Space / M / B', 'main weapon / missile / bomb on the keyboard'], ['U', 'upright (free play, invulnerable)'], ['T', 'sound on / off'], ['F1', 'this help'], ['H', 'hangar (standing at the airfield)'], ['P / Esc', 'pause']]).filter(Boolean);
    const start = plane ? (t ? 'Take-off: full throttle, ' + (invert ? 'push the stick up' : 'pull the stick down') + ' at about ' + kmh + ' km/h.' : 'Take-off: hold W until 100 % throttle, at about ' + kmh + ' km/h look up with the mouse. Landing: wheels down and not too fast (watch for TOO FAST) and you always touch down safely.')
      : D.cls === 'hover' ? (t ? 'Take-off: push the throttle slider up.' : 'Take-off: hold E. Landing: descend slowly with Q.') : '';
    return '<p class="kcraft">' + D.name + '</p>' + keyRows(rows) + (start ? '<p class="kstart">' + start + '</p>' : '');
  };

  // ---------- Startmenue: Spielmodus, Schwierigkeit, Ton (spaeter ueber "Einstellungen" erreichbar) ----------
  // ---------- Hauptmenue: Spieler, Schnellstart, neues Spiel, Skills, Spielerwahl, Einstellungen ----------
  const diffName = (d) => (W.DIFFICULTY[d] ? W.DIFFICULTY[d].name : d);
  const missionRows = () => Object.keys(MISSIONS).map((id) => { const r = me.missions[id];
      return `<div class="mrow ${r ? 'done' : ''}"><i>${r ? '✔' : '○'}</i><b>${MISSIONS[id].name}</b><span>${r ? 'completed ' + r.won + '× · best ' + clock(r.best) + ' · ' + r.diffs.map(diffName).join(', ') + (r.clean ? ' · no civilian damage' : '') : 'not completed yet'}</span></div>`; }).join('');
  let forceMission = null; // Quick start: Zufallsinsel, egal welcher Auftrag gewaehlt ist
  function showMenu() {
    mpLeave(); // Hauptmenue: raus aus dem Mehrspieler-Raum
    const wasGame = !!(world || frozen) || played; played = false; frozen = null;
    if (wasGame) { idle = null; hangarKeep = null; TF.Render.follow = null; camMode = 'chase'; TF.Hud.clear(); TF.Hud.blank(); } // nichts vom Spiel bleibt hinter dem Hauptmenue: frische Insel, keine Anzeigen, keine Rauchfahnen
    TF.Input.active = false; world = null; coach.hidden = true; coachSt = null;
    if (!me) return showNewPlayer();
    if (levelSeed !== menuSeed()) { levelSeed = menuSeed(); idle = null; briefWorld = null; } // Menues zeigen die Insel des gewaehlten Auftrags
    const P = TF.Art.PORTRAITS[me.face] || TF.Art.PORTRAITS[0], st = me.stats, sl = Object.keys(W.SKILLS).reduce((n, id) => n + W.skillLevel(skills, id), 0);
    forceMission = null;
    screen.innerHTML = `<div class="panel menu main">
      <div class="hero">${TF.Art.hero()}<div class="herotxt"><h1>Sandbox War</h1><p>Three islands, ${Object.keys(W.CRAFT).length} vehicles, far too many weapons.</p></div></div>
      <div class="pcard"><div class="pface">${TF.Art.portrait(me.face)}</div>
        <div class="pinfo"><b>${esc(me.name)}</b><span>${P.role} · ${W.fmt(account)}</span>
          <small>${st.sorties} flights · ${st.won} missions won · ${st.kills} targets destroyed · ${sl} skill levels</small></div>
        <button id="mplayers" class="st">Change player</button></div>
      <div class="mainbtns"><button id="quick" class="go">Quick start<small>${W.CRAFT[W.craftOf(career() ? 'jet' : owns(loadout.craft) ? loadout.craft : 'jet')].name} on a random island</small></button>
        <button id="fly" class="st">Fly<small>${W.MISSIONS[missionOk()].name} · ${W.MODES[mode].name} · ${diffName(loadout.difficulty)} – choose mission, mode and difficulty</small></button>
        <button id="multi" class="st">Multiplayer<small>One shared world: fly together against the island's defences</small></button></div>
    </div>`;
    screen.querySelector('#quick').addEventListener('click', () => { TF.Sound.start(); forceMission = 'random'; startGame(); });
    screen.querySelector('#fly').addEventListener('click', () => { TF.Sound.start(); showSetup(); });
    screen.querySelector('#multi').addEventListener('click', () => { TF.Sound.start(); showMultiplayer(); });
    screen.querySelector('#mplayers').addEventListener('click', () => showPlayers());
    screen.hidden = false;
  }
  // Neues Spiel: Spielart und Schwierigkeit, dann zur Bewaffnung oder gleich starten
  // Hangar: nach der Wahl von Auftrag oder Spielart. Skills, Fahrzeug, Waffen, dann Start.
  function switchCraft(c) { // Fluggeraet wechseln: Lasten, die es nicht tragen kann, fallen weg
    keepCraft(); // bisheriges Fahrzeug merken
    loadout.craft = W.craftOf(c);
    const m = perCraft[loadout.craft]; // gemerkte Bewaffnung dieses Fahrzeugs
    if (m && Array.isArray(m.stations) && m.stations.length === loadout.stations.length) for (const k of craftKeys) if (m[k] !== undefined) loadout[k] = JSON.parse(JSON.stringify(m[k]));
    loadout.gunType = W.gunFor(loadout.craft, loadout.gunType);
    loadout.stations = loadout.stations.map((t, i) => (W.allowed(i, loadout.craft).includes(t) ? t : 'none'));
  }
  // Eigene Nachfrage-Box (ueber allem): Spiel wirklich beenden? Nur Frage und zwei Knoepfe
  function confirmEndGame(resume) { // resume: bei "No" gleich weiterspielen (Menue-Knopf im Flug)
    if (document.getElementById('askov')) return;
    const ov = document.createElement('div'); ov.id = 'askov';
    ov.innerHTML = '<div class="askbox"><h2>End the current game?</h2><p>The flight ends here and counts in your record. Bounties you earned stay in your account.</p><div class="askbtns"><button id="askno" class="st">No, keep playing</button><button id="askyes" class="go bad">Yes, end game</button></div></div>';
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.querySelector('#askno').addEventListener('click', () => { close(); if (resume === true && paused) togglePause(); });
    ov.querySelector('#askyes').addEventListener('click', () => { close(); const w = frozen || world, p = w && w.players[ME]; if (p) { if (p.money !== null) account = p.money; record(p, w.mission, false); } hangarKeep = null; frozen = null; paused = false; world = null; played = true; showMenu(); });
    ov.querySelector('#askno').focus(); // (H und Esc tun nichts, solange die Frage offen ist: siehe Tastenhandler)
  }
  let hangarKeep = null, frozen = null; // frozen: laufende Welt, solange Hangar oder Waffen im Einsatz offen sind // laufender Einsatz, solange man im Hangar am Platz steht (H: weiterfliegen)
  const liveWorld = (w) => (w && mp && mp.world) || w; // Mehrspieler: nach einer neuen Verbindung gilt die neue Welt, nicht die beim Oeffnen des Menues gemerkte
  function showHangar(keep) {
    keep = keep && keep.players ? liveWorld(keep) : null; hangarKeep = keep; hangarBtn.hidden = true; if (!keep) forceMission = null; // im Einsatz bleibt die Zufallsinsel des Schnellstarts
   
    const first = keep && frozen !== keep; if (keep) world = null;
    const kp = keep && keep.players[ME]; if (kp && first) { W.service(kp); if (kp.money !== null) account = kp.money; saveProfile(); } // gelandet: gratis repariert, betankt, nachgeladen; Praemien aufs Konto
    syncOwned(); frozen = keep;
    TF.Input.active = false;
    const slots = loadout.stations.filter((_, i) => W.allowed(i, loadout.craft).length > 1), nSlots = slots.length, emptySlots = slots.filter((t) => t === 'none').length; // leere Slots: Hinweis im Waffenknopf
    screen.innerHTML = `<div class="panel menu">
      <div class="head"><h1>Hangar</h1><span class="tag">${mp ? 'Multiplayer · ' + esc(mpWho()) : (kp ? 'Flight in progress · ' : '') + W.MISSIONS[forceMission || missionOk()].name + ' · ' + W.MODES[mode].name + ' · ' + diffName(loadout.difficulty)}</span></div>
      <h2>${career() ? 'Mission vehicle' : 'Your vehicles'}</h2>
      <div class="pickgrid fleet">${W.CRAFT_ORDER.filter((k) => owns(k)).map((k) => `<button data-c="${k}" class="st ${W.craftOf(loadout.craft) === k ? 'sel' : ''}"><span class="mini">${TF.Art.plane([], -1, k)}</span><b>${W.CRAFT[k].name}</b><small class="pts">${Math.round(W.topSpeed(k) * 3.6 / 10) * 10} km/h · ${W.energyOf(k)} health</small></button>`).join('')}</div>
      <div class="mainbtns hangarbtns">
        <button id="toarms" class="st ic ${emptySlots ? 'warn' : ''}">${TF.Art.icon('weapons')}<span>Choose weapons<small>${emptySlots ? emptySlots + ' of ' + nSlots + ' slots empty' : 'all ' + nSlots + ' slots loaded'} · ${W.gunOf(loadout).short}</small></span>${emptySlots ? '<span class="bigwarn">' + TF.Art.icon('warn') + '</span>' : ''}</button></div>
      <div class="hangarsmall">
        ${economy ? `<button id="toload" class="st ic">${TF.Art.icon('vehicle')}<span>Buy vehicle</span></button>` : ''}
        <button id="skills" class="st ic">${TF.Art.icon('skills')}<span>Skill upgrades</span></button></div>
      <div class="hangarfoot">
        <button id="back" class="st back">‹ ${kp ? 'Main menu' : 'Back'}</button>
        <button id="go" class="go ic">${TF.Art.icon('takeoff')}<span>${kp ? 'Continue flight<small>key H</small>' : 'Take off'}</span></button></div>
    </div>`;
    const home = () => showHangar(keep);
    screen.querySelector('#skills').addEventListener('click', () => { hangarKeep = null; showSkills(() => { syncMoney(); home(); }); });
    { const tl = screen.querySelector('#toload'); if (tl) tl.addEventListener('click', () => { hangarKeep = null; showLoadout(null, keep, 'craft'); }); }
    screen.querySelector('#toarms').addEventListener('click', () => { hangarKeep = null; showLoadout(null, keep, 'arms'); });
    screen.querySelectorAll('.fleet [data-c]').forEach((b) => b.addEventListener('click', () => { switchCraft(b.dataset.c); syncOwned(); TF.Sound.play('click'); home(); }));
    screen.querySelector('#go').addEventListener('click', () => { hangarKeep = null; keep ? resumeRearmed(keep) : startGame(); });
    screen.querySelector('#back').addEventListener('click', () => (kp ? confirmEndGame() : showMenu())); // im Einsatz erst nachfragen: das laufende Spiel geht verloren
    screen.hidden = false;
  }
  function showSetup() { // Fly: Spielart, links die Auftraege (mit Zufallsinsel), rechts die Beschreibung, darunter Schwierigkeit
    const setMode = (m) => { mode = m; economy = !!W.MODES[mode].money; store.set('sandboxwar.mode', mode); };
    const render = () => {
      const MI = W.MISSIONS[missionOk()];
      const row = (k) => { const T = W.MISSIONS[k], r = me.missions[k];
        return `<button data-m="${k}" class="st ${missionOk() === k ? 'sel' : ''}"><b>${r ? '✔ ' : ''}${T.name}</b><small>${T.random ? 'new island every time' : r ? 'completed ' + r.won + '× · best ' + clock(r.best) : 'not completed yet'}</small></button>`; };
      screen.innerHTML = `<div class="panel menu mis">
        <div class="head"><h1>Fly</h1></div>
        <h2>Game mode</h2>
        <div class="diff">${Object.keys(W.MODES).map((k) => `<button data-e="${k}" class="st ${mode === k ? 'sel' : ''}">${W.MODES[k].name}</button>`).join('')}</div>
        <small class="modeinfo">${W.MODES[mode].info}</small>
        <h2>Mission</h2>
        <div class="misgrid">
          <div class="mislist">${Object.keys(W.MISSIONS).map(row).join('')}</div>
          <div class="briefing"><canvas id="bmap" width="440" height="440"></canvas><div class="legend"><b>${MI.name}</b>
            <span><i class="k1"></i>Main targets: ${MI.info.toLowerCase()}</span>
            <span><i class="k2"></i>Defences: flak, radar tower, helicopters, fighters, trains, air base</span>${MI.layout === 'isles' ? '<span><i class="k2"></i>Carrier deck: ground vehicles cannot leave it – take something that flies</span>' : ''}
            <span><i class="k3"></i>Civilian towns and stations: do not hit</span>
            <span><i class="k4"></i>${MI.layout === 'isles' ? 'Take off from and land on the carrier' : 'Then land at the airfield'}. Repair, fuel and ammo are free in the hangar</span>
            ${career() ? `<span><i class="k4"></i>Your vehicle in Career: ${W.CRAFT[careerCraft()].name}</span>` : ''}
            <small>Tip: take out the radar tower first. While it stands, enemies see and shoot twice as far.</small></div></div>
        </div>
        <h2>Difficulty</h2>
        <div class="diff">${['leicht', 'mittel', 'schwer', 'gott'].map((d) => `<button data-d="${d}" class="st ${loadout.difficulty === d ? 'sel' : ''}" title="${W.DIFFICULTY[d].info}">${W.DIFFICULTY[d].name}</button>`).join('')}</div>
        <small class="modeinfo" id="diffinfo">${W.DIFFICULTY[loadout.difficulty].info}</small>
        <div class="menubtns"><button id="back" class="st">‹ Back</button><button id="gomis" class="go">Hangar ›</button></div>
      </div>`;
      drawBriefMap(screen.querySelector('#bmap'));
      screen.querySelector('#bmap').addEventListener('click', () => { // Karte antippen: gross anzeigen, nochmal tippen schliesst
        const ov = document.createElement('div'); ov.id = 'mapzoom'; ov.title = 'Click to close'; const S = Math.min(1100, Math.floor(Math.min(innerWidth, innerHeight) * 0.94));
        ov.innerHTML = `<canvas width="${S}" height="${S}"></canvas><span>click to close</span>`; document.body.appendChild(ov); drawBriefMap(ov.querySelector('canvas'));
        ov.addEventListener('click', () => ov.remove()); });
      screen.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', () => { setMode(b.dataset.e); render(); }));
      screen.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { loadout.difficulty = b.dataset.d; store.set('sandboxwar.diff', loadout.difficulty); render(); }));
      screen.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { mission = b.dataset.m; store.set('sandboxwar.mission', mission); briefWorld = null; levelSeed = menuSeed(); idle = null; render(); }));
      screen.querySelector('#gomis').addEventListener('click', showHangar);
      screen.querySelector('#back').addEventListener('click', showMenu);
    };
    screen.hidden = false; render();
  }
  // Einstellungen: Zahnrad oben rechts, in jedem Menue erreichbar; liegt als Blatt ueber dem aktuellen Bildschirm
  const gear = document.createElement('button'); gear.id = 'gear'; gear.title = 'Settings'; gear.textContent = '⚙'; gear.hidden = true; document.body.appendChild(gear);
  const setov = document.createElement('div'); setov.id = 'setov'; setov.hidden = true; document.body.appendChild(setov);
  const cash = document.createElement('div'); cash.id = 'cash'; cash.hidden = true; document.body.appendChild(cash); // Kontostand: in jedem Menue oben rechts neben dem Zahnrad
  // Vollbild (Touch): Knopf links neben dem Zahnrad; beim ersten Besuch zeigt eine Sprechblase darauf, bis man sie antippt oder Vollbild nutzt
  const fsEl = document.documentElement, fsReq = fsEl.requestFullscreen || fsEl.webkitRequestFullscreen, fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const fsBtn = document.createElement('button'); fsBtn.id = 'fsbtn'; fsBtn.title = 'Full screen'; fsBtn.hidden = true; document.body.appendChild(fsBtn);
  const fsHint = document.createElement('div'); fsHint.id = 'fshint'; fsHint.innerHTML = '<b>Tap here for full screen</b><span>more room for the game</span>'; fsHint.hidden = true; document.body.appendChild(fsHint);
  const fsSeen = () => { try { return localStorage.getItem('sandboxwar.fsHint') === '1'; } catch (e) { return false; } }, fsDone = () => { fsHint.hidden = true; try { localStorage.setItem('sandboxwar.fsHint', '1'); } catch (e) {} };
  const fsDraw = () => { fsBtn.innerHTML = fsOn() ? '<svg viewBox="0 0 24 24"><path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/></svg>'; fsBtn.title = fsOn() ? 'Leave full screen' : 'Full screen'; };
  fsDraw(); document.addEventListener('fullscreenchange', fsDraw); document.addEventListener('webkitfullscreenchange', fsDraw);
  fsBtn.addEventListener('click', () => { fsDone(); try { if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const r = fsReq.call(fsEl); if (r && r.catch) r.catch(() => {}); } } catch (e) {} });
  fsHint.addEventListener('click', fsDone);
  const fsShow = () => { const t = document.documentElement.classList.contains('touch'); const fly = !!world && screen.hidden; fsBtn.hidden = !fsReq || (gear.hidden && !fly); /* Desktop: immer links neben dem Zahnrad, in den Menues wie im Flug; Touch im Flug: unter der Karte */ fsBtn.classList.toggle('ingame', fly && t); document.documentElement.classList.toggle('hasfs', !fsBtn.hidden && !(fly && t)); fsHint.hidden = fsBtn.hidden || !t || !!world || fsOn() || fsSeen() || !setov.hidden; };
  new MutationObserver(() => { document.documentElement.classList.toggle('front', !screen.hidden && !world && !!screen.querySelector('.panel.main, .panel.players')); document.documentElement.classList.toggle('touch', !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || params.get('touch') === '1'); { const t = document.documentElement.classList.contains('touch'); gear.hidden = world ? (screen.hidden ? t : !screen.querySelector('.pausepanel, .debrief')) : screen.hidden; } /* auch in der Pause und im Einsatzbericht: am Handy kommt man nur so an den Ton */ /* Desktop: das Zahnrad bleibt im Flug stehen und oeffnet dort das Pausenmenue */ if (gear.hidden) setov.hidden = true; fsShow(); cash.hidden = !me || (screen.hidden && !world) || !!screen.querySelector('.fgrid, .pgrid'); /* Spielerwahl zeigt Name und Konto schon selbst */ if (!cash.hidden) cash.textContent = me.name + ' · ' + W.fmt(world && world.players[ME] && typeof world.players[ME].money === 'number' ? world.players[ME].money : account); }).observe(screen, { attributes: true, childList: true });
  function showSettings() {
    const render = () => {
      setov.innerHTML = `<div class="panel menu">
        <div class="head"><h1>Settings</h1></div>
        <div class="opts">
          <div><h2>Sound</h2><div class="diff two"><button data-s="1" class="st ${TF.Sound.on ? 'sel' : ''}">On</button><button data-s="0" class="st ${TF.Sound.on ? '' : 'sel'}">Off</button></div></div>
          <div><h2>Climb with</h2><div class="diff two"><button data-inv="0" class="st ${invert ? '' : 'sel'}">${TF.Input.touch ? 'Stick down' : 'Arrow down'}</button><button data-inv="1" class="st ${invert ? 'sel' : ''}">${TF.Input.touch ? 'Stick up' : 'Arrow up'}</button></div></div>
          <div><h2>Graphics</h2><div class="diff three">${['auto', 'high', 'low'].map((m) => `<button data-gfx="${m}" class="st ${TF.Render.gfx.mode === m ? 'sel' : ''}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div><small class="modeinfo">${{ auto: 'Starts with full graphics and switches off shadows, then lowers the resolution while the picture stutters.', high: 'Shadows and full resolution all the time.', low: 'No shadows, one pixel per screen pixel: for weak graphics chips.' }[TF.Render.gfx.mode]}</small></div>
          <div><h2>Graphics diagnosis</h2><div class="diff two"><button data-gl="1" class="st ${glShow ? 'sel' : ''}">On</button><button data-gl="0" class="st ${glShow ? '' : 'sel'}">Off</button></div></div>
          <div><h2>Multiplayer connection</h2><div class="diff two"><button data-direct="1" class="st ${directOn() ? 'sel' : ''}">Direct</button><button data-direct="0" class="st ${directOn() ? '' : 'sel'}">Server only</button></div><small class="modeinfo">${directOn() ? 'Less delay, but the other players’ devices see your IP address.' : 'The other players do not get your IP address; a little more delay.'}${mp ? ' Counts from the next time you join.' : ''}</small></div>
        </div>
        ${TF.Input.touch ? '' : `<small class="modeinfo">The mouse looks and aims, W A S D drive, E / Q climb and descend. F1 shows all controls in the game.</small>`}
        <div class="menubtns"><button id="setclose" class="st wide">Close</button></div>
      </div>`;
      setov.querySelectorAll('[data-inv]').forEach((b) => b.addEventListener('click', () => { invert = b.dataset.inv === '1'; store.set('sandboxwar.invert', invert ? '1' : '0'); render(); }));
      setov.querySelectorAll('[data-gfx]').forEach((b) => b.addEventListener('click', () => { TF.Render.setGfx(b.dataset.gfx); render(); }));
      setov.querySelectorAll('[data-direct]').forEach((b) => b.addEventListener('click', () => { store.set('sandboxwar.direct', b.dataset.direct); render(); }));
      setov.querySelectorAll('[data-gl]').forEach((b) => b.addEventListener('click', () => { glShow = b.dataset.gl === '1'; store.set('sandboxwar.gl', glShow ? '1' : '0'); render(); }));
      setov.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { TF.Sound.start(); TF.Sound.set(b.dataset.s === '1'); TF.Sound.play('click'); render(); }));
      setov.querySelector('#setclose').addEventListener('click', () => { setov.hidden = true; });
    };
    setov.hidden = false; render();
  }
  gear.addEventListener('click', () => { if (world && screen.hidden) { if (!paused && !endShown) togglePause(); return; } if (setov.hidden) showSettings(); else setov.hidden = true; });
  // Spielerwahl: Karte antippen = dieser Spieler spielt. Loeschen braucht zwei Klicks.
  function showPlayers() {
    let del = null;
    const render = () => {
      screen.innerHTML = `<div class="panel menu players">
        <div class="head"><h1>Players</h1><span class="tag">Each player has their own account, skills and record</span></div>
        <div class="pgrid">${players.map((q) => `<div class="pslot ${me && q.id === me.id ? 'sel' : ''}"><button data-p="${q.id}" class="ppick">${TF.Art.portrait(q.face)}<b>${esc(q.name)}</b><span>${(TF.Art.PORTRAITS[q.face] || TF.Art.PORTRAITS[0]).role}</span><span>${W.fmt(+q.money || 0)}</span><small>${(q.stats && q.stats.won) || 0} missions won</small></button>
          <div class="prow"><button data-edit="${q.id}" class="pedit">Edit</button><button data-del="${q.id}" class="pdel">${del === q.id ? 'Really delete?' : 'Delete'}</button></div></div>`).join('')}
          <div class="pslot"><button id="pnew" class="ppick new"><em>+</em><b>New player</b></button></div></div>
        ${me ? '<div class="menubtns"><button id="back" class="st wide">Back</button></div>' : ''}
      </div>`;
      screen.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { usePlayer(players.find((q) => q.id === b.dataset.p)); TF.Sound.play('click'); showMenu(); }));
      screen.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.del;
        if (del !== id) { del = id; return render(); }
        players = players.filter((q) => q.id !== id); store.set('sandboxwar.players', JSON.stringify(players)); del = null;
        if (me && me.id === id) { me = null; if (players[0]) usePlayer(players[0]); }
        players.length ? render() : showNewPlayer(); }));
      screen.querySelector('#pnew').addEventListener('click', () => showNewPlayer());
      screen.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => showNewPlayer(players.find((q) => q.id === b.dataset.edit))));
      const bk = screen.querySelector('#back'); if (bk) bk.addEventListener('click', showMenu);
    };
    screen.hidden = false; render();
  }
  // Neuer Spieler: Name und eines von sechs Portraets. Der erste Spieler uebernimmt einen alten Spielstand (Konto, Skills).
  function showNewPlayer(edit) { // edit: vorhandener Spieler, nur Name und Gesicht aendern (Konto, Skills, Bilanz bleiben)
    let face = edit ? (+edit.face || 0) : Math.floor(Math.random() * TF.Art.PORTRAITS.length), name = edit ? edit.name : '';
    const first = !players.length && !edit, oldMoney = +store.get('sandboxwar.money', NaN), render = () => {
      let oldSkills = null; try { oldSkills = JSON.parse(store.get('sandboxwar.skills', 'null')); } catch (e) { oldSkills = null; }
      const carry = first && (isFinite(oldMoney) || (oldSkills && Object.keys(oldSkills).length));
      screen.innerHTML = `<div class="panel menu players">
        <div class="head"><h1>${edit ? 'Edit player' : first ? 'Who are you?' : 'New player'}</h1><span class="tag">Pick a face and a name</span></div>
        <div class="fgrid">${TF.Art.PORTRAITS.map((P, k) => `<button data-f="${k}" class="fpick ${k === face ? 'sel' : ''}">${TF.Art.portrait(k)}<span><b>${P.name}</b>${P.role}</span></button>`).join('')}</div>
        <div class="nrow"><input id="pname" maxlength="14" placeholder="${TF.Art.PORTRAITS[face].name}" value="${esc(name)}" autocomplete="off" spellcheck="false"><button id="pcreate" class="go">${edit ? 'Save' : 'Create player'}</button>${first ? '' : '<button id="back" class="st">Cancel</button>'}</div>
        <small class="modeinfo">${edit ? 'Account, skills, vehicles and record stay with this player.' : carry ? 'Your existing account and skills move to this player.' : 'Starts with ' + W.fmt(W.MONEY.start) + '.'} Everything is stored in this browser only.</small>
      </div>`;
      const inp = screen.querySelector('#pname'); inp.addEventListener('input', () => { name = inp.value; });
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') create(); });
      screen.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { face = +b.dataset.f; render(); }));
      const create = () => { const nm = (name.trim() || TF.Art.PORTRAITS[face].name).slice(0, 14);
        if (edit) { edit.name = nm; edit.face = face; if (me && me.id === edit.id) saveProfile(); else store.set('sandboxwar.players', JSON.stringify(players)); TF.Sound.play('click'); return showPlayers(); }
        const pl = newPlayer(nm, face, carry && isFinite(oldMoney) ? oldMoney : W.MONEY.start, carry && oldSkills ? oldSkills : {});
        players.push(pl); usePlayer(pl); saveProfile(); TF.Sound.start(); TF.Sound.play('click'); showMenu(); };
      screen.querySelector('#pcreate').addEventListener('click', create);
      const bk = screen.querySelector('#back'); if (bk) bk.addEventListener('click', () => showPlayers());
    };
    screen.hidden = false; render();
  }

  // ---------- Skills: Laden im Stil alter Ausruestungskataloge (eigener Entwurf). Liste links, Artikel rechts. ----------
  let shopKeys = null;
  function showSkills(back) {
    TF.Input.active = false; world = null; coach.hidden = true; coachSt = null;
    const ids = Object.keys(W.SKILLS); let sel = ids[0], note = '', cart = {}; // cart: vorgemerkte Stufen je Skill, gekauft wird erst mit "Buy"
    const topOf = (id) => (W.SKILLS[id].feature ? 1 : W.SKILLS[id].max);
    const cartCost = () => Object.keys(cart).reduce((sum, id) => { const l = W.skillLevel(skills, id); for (let k = 1; k <= cart[id]; k++) sum += W.skillCost(id, l + k); return sum; }, 0);
    const pick = () => { const l = W.skillLevel(skills, sel) + (cart[sel] || 0); // Klick merkt die naechste Stufe vor
      if (l >= topOf(sel)) note = 'Already at the top.'; else { cart[sel] = (cart[sel] || 0) + 1; note = ''; TF.Sound.play('click'); } render(); };
    const leave = () => { if (shopKeys) { window.removeEventListener('keydown', shopKeys); shopKeys = null; } back(); };
    const buy = () => { const c = cartCost(); if (!c) return;
      if (c > account) { note = 'Not enough credits: ' + W.fmt(c - account) + ' short.'; }
      else { for (const id of Object.keys(cart)) skills[id] = W.skillLevel(skills, id) + cart[id]; account -= c; cart = {}; saveProfile(); TF.Sound.play('click'); note = 'Bought. Your upgrades are active.'; }
      render(); };
    const render = () => {
      const tile = (id) => { const T = W.SKILLS[id], lv = W.skillLevel(skills, id), add = cart[id] || 0, top = T.feature ? 1 : T.max, full = lv + add >= top, c = full ? 0 : W.skillCost(id, lv + add + 1), poor = !full && c > account;
        const tipTxt = T.feature ? T.text : (lv ? 'Now +' + lv * T.per + ' ' + T.text + '. ' : '') + (full ? 'Maximum reached.' : 'Next level: +' + (lv + 1) * T.per + ' ' + T.text + '.');
        return `<button data-sel="${id}" data-tip="${tipTxt.replace(/"/g, '')}" class="st skill ${id === sel ? 'active' : ''} ${full ? 'full' : ''} ${poor ? 'poor' : ''}">${TF.Art.icon(id)}<b>${T.name}</b>
          ${T.feature ? `<span class="pips one"><i class="${lv ? 'on' : add ? 'add' : ''}"></i></span><small>${lv ? 'owned' : add ? 'in your cart' : 'ability'}</small>` : `<span class="pips">${Array.from({ length: T.max }, (_, k) => `<i class="${k < lv ? 'on' : k < lv + add ? 'add' : ''}"></i>`).join('')}</span><small>level ${lv}${add ? ' → ' + (lv + add) : ''} / ${T.max} · +${(lv + add) * T.per}${id === 'regen' ? ' %/10 s' : ' %'}</small>`}
          <u>${full ? (add ? 'in cart' : 'max') : W.fmt(c)}</u></button>`; };
      const cc = cartCost(), nCart = Object.keys(cart).reduce((n, id) => n + cart[id], 0), back = Math.floor(W.skillSpent(skills) / 2);
      const S = W.SKILLS[sel], l = W.skillLevel(skills, sel);
      screen.innerHTML = `<div class="panel loadout skillshop">
        <div class="head"><h1>Skill upgrades</h1><span class="tag">Click skills to put levels in your cart, then Buy</span></div>
        <h3 class="step first">Base values · level 1 to 10</h3>
        <div class="stations slots skills">${ids.filter((id) => !W.SKILLS[id].feature).map(tile).join('')}</div>
        <h3 class="step">Abilities · buy once</h3>
        <div class="stations slots skills">${ids.filter((id) => W.SKILLS[id].feature).map(tile).join('')}</div>
        <p class="info slothint"><b>${S.name}:</b> ${note || (S.feature ? S.text : (l ? 'now +' + l * S.per + ' ' + S.text : 'not upgraded yet') + ((cart[sel] || 0) ? ' · in cart: level ' + (l + cart[sel]) + ' (+' + (l + cart[sel]) * S.per + ' ' + S.text + ')' : '') + (l + (cart[sel] || 0) >= S.max ? ' (maximum)' : ' · next level ' + W.fmt(W.skillCost(sel, l + (cart[sel] || 0) + 1))))}</p>
        <div class="foot">
          <button id="sback" class="st back">‹ Back</button>
          <span class="mass">${nCart ? nCart + ' level' + (nCart > 1 ? 's' : '') + ' in your cart · <a href="#" id="sclear">clear</a>' : 'Skills stay for good and work on every vehicle and in every mode. Selling gives back only 50 %.'}</span>
          ${nCart ? `<button id="sbuy" class="go" ${cc > account ? 'disabled' : ''}>${cc > account ? 'Too expensive · ' + W.fmt(cc) : 'Buy · ' + W.fmt(cc)}</button>` : `<button id="srefund" class="st" ${back ? '' : 'disabled'} title="You get back half of what you paid">Sell all · +${W.fmt(back)}<small>50 % back</small></button>`}
        </div>
      </div>`;
      screen.querySelectorAll('[data-sel]').forEach((b) => b.addEventListener('click', () => { sel = b.dataset.sel; pick(); }));
      const sb = screen.querySelector('#sbuy'); if (sb) sb.addEventListener('click', buy);
      const sc = screen.querySelector('#sclear'); if (sc) sc.addEventListener('click', (e) => { e.preventDefault(); cart = {}; note = ''; render(); });
      const sr = screen.querySelector('#srefund'); if (sr) sr.addEventListener('click', () => { if (!sr.dataset.sure) { TF.Sound.play('click'); sr.dataset.sure = '1'; sr.classList.add('sure'); sr.innerHTML = 'Really sell all skills?<small>you lose half of what you paid · tap again</small>'; return; } account += back; skills = {}; saveProfile(); note = 'All skills sold for 50 % (' + W.fmt(back) + ').'; render(); });
      screen.querySelector('#sback').addEventListener('click', leave);
    };
    if (shopKeys) window.removeEventListener('keydown', shopKeys);
    shopKeys = (e) => { const k = ids.indexOf(sel), f = document.activeElement;
      if (!setov.hidden || ((e.code === 'Space' || e.code === 'Enter') && f && f.tagName === 'BUTTON')) return; // Einstellungen offen, oder ein Knopf hat den Fokus: der bekommt die Taste
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { sel = ids[(k + (e.code === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length]; note = ''; render(); e.preventDefault(); }
      else if (e.code === 'Space') { pick(); e.preventDefault(); } else if (e.code === 'Enter') { buy(); e.preventDefault(); }
      else if (e.code === 'Escape') { leave(); e.preventDefault(); } };
    window.addEventListener('keydown', shopKeys);
    screen.hidden = false; render();
  }

  // Favoritenmenue: Knopf oben rechts im Flugzeugbild (Handy quer: im Kopf), Liste zum Laden, "Neu" mit Namensfeld
  const favMenu = (favOpen, favNew) => `<div class="favwrap"><button class="st favbtn" data-favtoggle>★ Favourites</button>${favOpen ? `<div class="favmenu">
      ${loadFavs().map((f, i) => `<div class="favrow"><button data-fav="${i}" class="st">${f.name.replace(/[<>&"]/g, '')}</button><button data-del="${i}" class="st del" title="delete">×</button></div>`).join('') || '<p class="none">No favourites yet</p>'}
      ${favNew ? `<div class="favrow"><input id="favname" maxlength="18" placeholder="Name" value="Setup ${loadFavs().length + 1}"><button id="favsave" class="st sel">Save</button></div>` : '<button id="favnew" class="st">+ New: save current loadout</button>'}
    </div>` : ''}</div>`;

  // ---------- Bewaffnungsbildschirm: alles auf einer Seite. result = Ergebnis des letzten Einsatzes ----------
  const turretGrid = () => { // 12 Tuerme: oben und unten je vorn, Mitte, hinten, links und rechts; Klick wechselt die Waffe
    const g = W.shipGunsOf(loadout), nm = (k) => (k === 'none' ? 'empty' : W.GUNS[k].short), pos = ['front l', 'front r', 'mid l', 'mid r', 'rear l', 'rear r'];
    const row = (from, title) => `<div class="turrets"><span>${title}</span>${pos.map((p, j) => `<button data-tu="${from + j}" class="st ${g[from + j]}">${g[from + j] === 'none' ? '<span class="noart"></span>' : TF.Art.gun(true, g[from + j])}<small>${p}</small><b>${nm(g[from + j])}</b></button>`).join('')}</div>`;
    return row(0, 'top') + row(6, 'bottom') + `<div class="turrets all"><span>all</span>${['none'].concat(W.SHIP_GUNS).map((k) => `<button data-tall="${k}" class="st">${k === 'none' ? '' : TF.Art.gun(true, k)}<b>${nm(k)}</b></button>`).join('')}</div>`;
  };
  // Auftragskarte: Insel mit Flugplatz, Zielen und Orten
  let briefWorld = null;
  function drawBriefMap(cv, keepWorld) {
    if (!cv) return;
    if (W.MISSIONS[missionOk()].random && !keepWorld) { const c = cv.getContext('2d'); c.fillStyle = '#14304a'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#e8ecf5'; c.font = '700 150px sans-serif'; c.textAlign = 'center'; c.fillText('?', cv.width / 2, cv.height / 2 + 50); c.font = '600 20px sans-serif'; c.fillText('Unknown island', cv.width / 2, cv.height - 40); return; }
    if (keepWorld) briefWorld = keepWorld; else if (!briefWorld || briefWorld.mission.id !== mission || briefWorld.seed !== menuSeed()) briefWorld = null;
    const c = cv.getContext('2d'), S = cv.width, Te = TF.Terrain, P = (x, z) => [(x / Te.SIZE + 0.5) * S, (z / Te.SIZE + 0.5) * S];
    briefWorld = briefWorld || W.create({ seed: menuSeed(), mission });
    c.fillStyle = '#14304a'; c.fillRect(0, 0, S, S); c.drawImage(TF.Hud.mapImage(), 0, 0, S, S);
    const A = Te.AIRFIELD, [ax, az] = P(A.x, A.z - A.halfLen), [bx, bz] = P(A.x, A.z + A.halfLen);
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(ax, az); c.lineTo(bx, bz); c.stroke();
    const sum = {};
    for (const t of briefWorld.targets) { const T = W.TYPES[t.type], [x, z] = P(t.x, t.z);
      const prim = W.isPrimary(briefWorld, t); c.fillStyle = T.civil ? 'rgba(235,240,255,.8)' : prim ? '#ff5a4a' : '#ffcf5a';
      if (T.civil) c.fillRect(x - 1.5, z - 1.5, 3, 3); else if (!T.air) { c.beginPath(); c.arc(x, z, prim ? 4.5 : 3.5, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1; c.stroke(); }
      if (t.wave) continue; // Verstaerkung bewegt sich: nicht in die Auftragskarte
      const g0 = t.type === 'lok' ? 'Train' + (t.train ? ' ' : '') : t.type === 'panzer' ? 'Tank column' : t.type === 'halle' || t.type === 'tanklager' ? 'Depot' : t.type === 'radar' ? 'Radar' : null;
      if (g0) { const q = (sum[g0] = sum[g0] || { x: 0, z: 0, n: 0, top: 1e9 }); q.x += x; q.z += z; q.n++; q.top = Math.min(q.top, z); } }
    const boxes = [], label = (txt, x, y, col) => { c.font = '700 27px "Segoe UI", system-ui, sans-serif'; c.textAlign = 'center';
      { const hw = c.measureText(txt).width / 2 + 6; x = Math.max(hw, Math.min(S - hw, x)); const y0 = y, hit = (yy) => boxes.some((b) => Math.abs(b.x - x) < b.hw + hw && Math.abs(b.y - yy) < 27); for (const dy of [0, -28, 28, -56, 56]) if (!hit(y0 + dy)) { y = y0 + dy; break; } y = Math.max(26, y); boxes.push({ x, y, hw }); } /* Beschriftungen ueberlappen nicht */
      c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y); };
    for (const k in sum) label(k, sum[k].x / sum[k].n, sum[k].top - 12, k === 'Radar' ? '#ffcf5a' : '#ff8a7a');
    for (const tw of Te.TOWNS) { const st = Te.SITES[tw.site], [x, z] = P(st.x, st.z); label(tw.name, x, z - 26, '#e8ecf5'); }
    { const b = Te.SITES.find((q) => q.name === 'basis'), [x, z] = P(b.x, b.z); label('Air base', x, z - 14, '#ffd76a'); }
    { const [x, z] = P(A.x, A.z + A.halfLen); label(A.carrier ? 'Carrier' : 'Airfield', x + 62, z + 4, '#fff'); }
    c.fillStyle = '#fff'; c.font = '700 15px "Segoe UI", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('N', S - 20, 22); c.beginPath(); c.moveTo(S - 20, 26); c.lineTo(S - 25, 40); c.lineTo(S - 15, 40); c.closePath(); c.fill();
  }
  const VTABS = [['ground', 'Ground vehicles', (k) => W.CRAFT[k].cls === 'ground'], ['air', 'Aircraft', (k) => W.CRAFT[k].cls !== 'ground']]; // Fahrzeugkauf: Reiter nach Klasse (Flugzeuge und Schweber zusammen)
  let vehTab = null; // gewaehlter Reiter; null: der des aktuellen Fahrzeugs
  function showLoadout(result, keep, first) { // keep: laufende Welt (Neubewaffnen am Boden), sonst neuer Flug
    TF.Input.active = false; world = null; toggleHint(false); coach.hidden = true; coachSt = null;
    keep = liveWorld(keep); const kp = keep && keep.players[ME]; frozen = kp ? keep : null; if (first !== 'craft') syncOwned();
    let drop = params.get('drop') !== null && !keep ? (params.get('drop') === 'gun' ? 'gun' : +params.get('drop')) : null; // Testhilfe &drop=n; Station, deren Auswahlliste offen ist (Rechtsklick, am Handy Tipp)
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || params.get('touch') === '1';
    const sorted = (i) => W.allowed(i, loadout.craft).slice().sort((a, b) => (a === 'none' ? -1 : b === 'none' ? 1 : W.MONEY.stores[a] - W.MONEY.stores[b])); // leer zuerst, dann nach Preis
    // Kurzerklaerung fuer Tooltip und Liste: was die Waffe kann, Schaden, Radius, Gewicht
    const tip = (t) => { if (t === 'none') return 'Nothing in this slot'; const S = W.STORES[t], D = W.MISSILES[t] || W.NUKES[t] || (t === 'bomb' ? W.BOMB : t === 'cluster' ? W.BOMBLET : t === 'rockets' ? W.ROCKET : null);
      if (t === 'boost') { const g = W.boostGain(loadout.craft); return S.info + (g > 0.01 ? ' · about +' + Math.round(g * 20) * 5 + ' % top speed per booster on this vehicle' : ' · no effect on this vehicle') + ' · ' + S.rack + ' kg'; }
      return (W.MISSILES[t] ? TF.Art.SEEK[W.MISSILES[t].seek].tip.toUpperCase() + ' · ' : '') + S.info + (D ? ' · damage ' + D.damage + (t === 'cluster' ? ' per bomblet' : '') + ', blast ' + (D.radius >= 1000 ? D.radius / 1000 + ' km' : D.radius + ' m') : '') + ' · ' + (S.n > 1 ? S.n + '×, ' : '') + (S.rack + S.unit * S.n) + ' kg'; };
    const gunTip = (k) => { const Gk = W.GUNS[k]; return (Gk.rate >= 1 ? Gk.rate + ' shots per second' : 'one shot every ' + (1 / Gk.rate).toFixed(1) + ' s') + ' · damage ' + Gk.damage + ' · range ' + (W.gunReach(Gk) / 1000).toFixed(1) + ' km · ' + Gk.full + ' rounds'; };
    const slotName = (i) => (W.TIPS.includes(i) ? (i ? 'Right' : 'Left') + ' wingtip' : W.craftDef(loadout.craft).slots ? W.craftDef(loadout.craft).slots[i] : 'Slot ' + i);
    let favNote = '', sel = W.craftDef(loadout.craft).sel, favOpen = false, favNew = false; // gewaehlte Station, Favoritenmenue
    let step = first === 'craft' ? 'craft' : kp || result || first === 'arms' || params.get('step') === 'arms' ? 'arms' : 'craft'; // zwei Schritte: erst das Fahrzeug, dann die Waffen (am Boden und nach einem Flug gleich die Waffen)
    const setCraft = (c) => { switchCraft(c);
      if (W.allowed(sel, loadout.craft).length < 2) sel = Math.max(0, loadout.stations.findIndex((_, i) => W.allowed(i, loadout.craft).length > 1));
    };
    const render = () => {
      const mass = W.loadoutMass(loadout), G = W.MONEY;
      const S0 = W.STORES, to = W.takeoff(Object.assign({}, loadout, { skills }));
      const massLine = 'Take-off mass ' + (TF.Flight.of(loadout.craft).emptyMass + mass).toFixed(0) + ' kg' + (W.craftDef(loadout.craft).cls !== 'plane' ? '' : to ? ' · lifts off at ' + Math.round(to.speed * 3.6) + ' km/h after at least ' + to.time.toFixed(0) + ' s (' + Math.round(to.dist / 10) * 10 + ' m)' : ' · too heavy to lift off');
      const goBtn = `<button id="go" class="go">${kp ? 'Continue flight' : 'Take off'}<small>${massLine}</small></button>`; // Start und Weiterfliegen kosten nichts
      if (step === 'craft') { // Schritt 1: Fahrzeug waehlen
        const c0 = loadout.craft || 'jet', D = W.craftDef(c0), tab = vehTab || (W.craftDef(c0).cls === 'ground' ? 'ground' : 'air'), inTab = VTABS.find((t) => t[0] === tab)[2], CLS = { plane: 'Aircraft', hover: 'Hover', ground: 'Ground vehicle' }, nSt = loadout.stations.filter((_, i) => W.allowed(i, c0).length > 1).length, HU0 = W.hudOf(c0);
        const top = W.topSpeed(c0) * 3.6, bar = (v, max) => `<span class="sbar"><u style="width:${Math.min(100, Math.round(100 * v / max))}%"></u></span>`;
        const emptyTo = D.cls === 'plane' ? W.takeoff(Object.assign({}, loadout, { stations: loadout.stations.map(() => 'none'), bay: 0, skills })) : null;
        const K = W.skillSet(skills), up = (k, base) => (k > 1 ? ` <em class="up">${base} +${Math.round((k - 1) * 100)} %</em>` : ''), e0 = W.energyOf(c0); // Grundwert plus Skills des Spielers
        const extra = Object.keys(W.SKILLS).filter((id) => !['speed', 'armor'].includes(id) && W.skillLevel(skills, id) > 0).map((id) => { const S = W.SKILLS[id], l = W.skillLevel(skills, id); return S.feature ? S.name : S.name + ' +' + l * S.per + (id === 'regen' ? ' %/10 s' : ' %'); });
        const facts = [['Top speed', Math.round(top * K.speed / 10) * 10 + ' km/h' + up(K.speed, Math.round(top / 10) * 10) + bar(top * K.speed, 1200)], ['Health', Math.round(e0 * K.armor) + up(K.armor, e0) + bar(Math.sqrt(e0 * K.armor), Math.sqrt(1700))], ['Armour', W.protectOf(c0) + ' % less damage per hit' + bar(W.protectOf(c0), 40)], ['Class', CLS[D.cls]],
          ['Take-off', to ? Math.round(to.speed * 3.6) + ' km/h, at least ' + to.time.toFixed(0) + ' s and ' + Math.round(to.dist / 10) * 10 + ' m with your load' + (emptyTo ? ' (empty: ' + emptyTo.time.toFixed(0) + ' s)' : '') : D.cls === 'hover' ? 'lifts off vertically, no runway' : D.cls === 'ground' ? 'stays on the ground' : 'too heavy with your load'],
          ['Price', W.priceOf(c0) ? W.fmt(W.priceOf(c0)) + (W.MODES[mode].infinite ? ' · free in Free play' : owns(c0) ? ' · owned' : ' · not owned yet, buy it once') : 'free'],
          ['Main weapon', (D.guns || 1) + (c0 === 'ship' ? ' · 12 gun turrets' : '')], ['Slots', nSt], ['Bomb bay', W.bayMax(c0) ? W.bayMax(c0) + ' small bombs' : 'none']];
        screen.innerHTML = `<div class="panel loadout pick">
          <div class="head"><h1>Buy vehicle</h1><span class="tag">${W.MODES[mode].name} · ${W.DIFFICULTY[loadout.difficulty].name}</span></div>
          <div class="vtabs">${VTABS.map(([id, name, has]) => `<button data-tab="${id}" class="st ${tab === id ? 'on' : ''}">${TF.Art.icon(id === 'ground' ? 'ground' : 'vehicle')}<span>${name}</span><small>${W.CRAFT_ORDER.filter(has).length}</small></button>`).join('')}</div>
          <div class="pickgrid">${W.CRAFT_ORDER.filter(inTab).map((k) => `<button data-c="${k}" class="st ${c0 === k ? 'sel' : ''} ${owns(k) ? '' : 'locked'}"><span class="mini">${TF.Art.plane([], -1, k)}</span><b>${W.CRAFT[k].name}</b><small class="tag2">${W.CRAFT[k].info}</small><small class="pts">${Math.round(W.topSpeed(k) * 3.6 / 10) * 10} km/h · ${W.energyOf(k)} health · ${W.protectOf(k)} % armour</small><small class="cost ${owns(k) ? 'own' : ''}">${W.priceOf(k) ? W.fmt(W.priceOf(k)) + (W.MODES[mode].infinite ? ' · free in Free play' : owns(k) ? ' · owned' : ' · not owned') : 'free'}</small></button>`).join('')}</div>
          <div class="pickinfo"><div class="hangar">${TF.Art.plane(loadout.stations, -1, c0)}</div>
            <div class="pfacts"><h2>${D.name}</h2>${facts.map(([a, b]) => `<div class="fact"><i>${a}</i><b>${b}</b></div>`).join('')}</div></div>
          <div class="foot wide"><button id="menu" class="st back">‹ ${kp ? 'Hangar' : 'Back'}</button><button id="next" class="go" ${!owns(c0) && account < W.priceOf(c0) ? 'disabled' : ''}>${owns(c0) ? 'Next: weapons ›' : account < W.priceOf(c0) ? 'Too expensive · ' + W.fmt(W.priceOf(c0)) : 'Buy · ' + W.fmt(W.priceOf(c0))}</button></div>
        </div>`;
        screen.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { setCraft(b.dataset.c); render(); }));
        screen.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { // Reiter wechseln: das erste Fahrzeug darin waehlen, ein eigenes zuerst
          if (b.dataset.tab === tab) return; TF.Sound.play('click'); vehTab = b.dataset.tab; const has = VTABS.find((t) => t[0] === vehTab)[2], list = W.CRAFT_ORDER.filter(has);
          setCraft(list.find((k) => owns(k)) || list[0]); render(); }));
        screen.querySelector('#menu').addEventListener('click', () => showHangar(keep)); // (ein nicht gekauftes Fahrzeug bleibt nicht gewaehlt: syncOwned im Hangar)
        screen.querySelector('#next').addEventListener('click', () => { if (!owns(c0)) { if (account < W.priceOf(c0)) return; account -= W.priceOf(c0); me.owned = (me.owned || []).concat(W.craftOf(c0)); syncMoney(); TF.Sound.play('click'); render(); return; } // erst kaufen, dann weiter
          syncOwned();
          step = 'arms'; sel = Math.max(0, loadout.stations.findIndex((_, i) => W.allowed(i, loadout.craft).length > 1)); if (W.allowed(W.craftDef(loadout.craft).sel, loadout.craft).length > 1) sel = W.craftDef(loadout.craft).sel; render(); });
        return;
      }
      screen.innerHTML = `<div class="panel loadout">
        <div class="head"><h1>Choose weapons</h1><span class="tag">${W.craftDef(loadout.craft).name} · ${W.energyOf(loadout.craft || 'jet')} health · ${W.MODES[mode].name} · ${W.DIFFICULTY[loadout.difficulty].name}</span><span class="headfav">${favMenu(favOpen, favNew)}</span></div>
        ${result ? `<div class="result ${result.good ? 'good' : 'bad'}"><b>${result.title}</b> ${result.text}</div>` : ''}
        ${favNote ? `<div class="result bad">${favNote}</div>` : ''}
        <div class="armwrap">
            <div class="hangar">${TF.Art.plane(loadout.stations, sel, loadout.craft)}${favMenu(favOpen, favNew)}</div>
            ${(() => { // Faecher unter dem Bild in der Reihenfolge der Stationen; die Hauptwaffe sitzt in der Mitte (Rumpf) und ist genauso gross
              const tiles = loadout.stations.map((st, i) => (W.allowed(i, loadout.craft).length < 2) ? null : `<button data-i="${i}" data-tip="${tip(st)}" class="st ${st} ${i === sel ? 'active' : ''}">${TF.Art.store(st)}${st !== 'none' && !S0[st].boost && st !== 'tank' ? `<em class="cnt">${S0[st].n}×</em>` : ''}${W.MISSILES[st] ? `<em class="vs vs-${W.MISSILES[st].seek}" title="${TF.Art.SEEK[W.MISSILES[st].seek].tip}">${TF.Art.seekIcon(W.MISSILES[st].seek)}</em>` : ''}<small>${slotName(i)}</small><b>${S0[st].short || 'empty'}</b></button>`).filter(Boolean);
              const two = W.craftDef(loadout.craft).guns === 2, g2 = W.gunFor(loadout.craft, loadout.gunType2 || loadout.gunType);
              const gunTile = (n, k) => `<button data-gun="${n}" data-tip="${gunTip(k)}" class="st gunslot">${TF.Art.gun(loadout.gunFull, k)}<small>Main weapon${two ? ' ' + n : ''}</small><b>${W.GUNS[k].short}</b></button>`;
              tiles.splice(Math.ceil(tiles.length / 2), 0, gunTile(1, W.gunFor(loadout.craft, loadout.gunType)), ...(two ? [gunTile(2, g2)] : []));
              return `<div class="stations slots" style="grid-template-columns: repeat(${tiles.length}, minmax(0, 1fr))">${tiles.join('')}</div>`; })()}
            ${loadout.craft === 'ship' ? '<h3 class="step">12 turrets (fire on their own)</h3>' + turretGrid() : ''}
            <div class="diff fuel" ${W.noBay(loadout.craft) ? 'style="display:none"' : ''}><span>Bomb bay</span>${W.bayOptions(loadout.craft).map((n) => `<button data-b="${n}" class="st ${W.bayOf(loadout) === n ? 'sel' : ''}">${n ? n + '×' : 'empty'}</button>`).join('')}</div>
        </div>
        <div class="foot wide ${kp ? 'kp' : ''}">
          <button id="menu" class="st back">‹ Hangar</button>
          ${goBtn}
        </div>
      </div>`;
      if (drop === 'gun' || drop === 'gun2') { const gk = drop === 'gun2' ? 'gunType2' : 'gunType', cur = W.gunFor(loadout.craft, loadout[gk] || loadout.gunType); // Auswahlliste der Hauptwaffe
        screen.insertAdjacentHTML('beforeend', `<div class="slotmenu"><div class="slotlist guns"><h2>Main weapon${drop === 'gun2' ? ' 2' : ''}</h2>${W.gunsFor(loadout.craft).map((k) => { const Gk = W.GUNS[k]; return `<button data-pick="${k}" class="st ${cur === k ? 'sel' : ''}">${TF.Art.gun(true, k)}<b>${Gk.name}</b><u>${Gk.full}×${economy ? ' · free' : ''}</u><small>${gunTip(k)}</small></button>`; }).join('')}</div></div>`);
        screen.querySelector('.slotmenu').addEventListener('click', (e) => { if (e.target.classList.contains('slotmenu')) { drop = null; render(); } });
        screen.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { loadout[gk] = b.dataset.pick; drop = null; render(); }));
      } else
      if (drop !== null) { // Auswahlliste der Station: nach Preis sortiert
        const cur = loadout.stations[drop], paidCur = economy && cur !== 'none', back = paidCur ? Math.round(G.stores[cur] / 2) : 0; // Erstattung: die Haelfte der gekauften Waffe im Slot
        const act = (t) => { if (!economy) return ''; const S = S0[t], net = (t === 'none' ? 0 : G.stores[t]) - back;
          if (t === cur && (paidCur || t === 'none')) return '<span class="buy have">In slot</span>';
          if (t === 'none') return `<button data-buy="none" class="buy">Remove${back ? ' · +' + W.fmt(back) : ''}</button>`;
          return `<button data-buy="${t}" class="buy" ${account < net ? 'disabled' : ''}>${TF.Art.icon('bounty')}<span>${account < net ? 'Too expensive · ' + W.fmt(net) : net < 0 ? 'Swap · +' + W.fmt(-net) : 'Buy · ' + W.fmt(net)}${back && t !== cur ? `<small>${W.fmt(G.stores[t])} − ${W.fmt(back)} back</small>` : ''}</span></button>`; };
        screen.insertAdjacentHTML('beforeend', `<div class="slotmenu"><div class="slotlist ${economy ? 'shop' : ''}"><h2>${slotName(drop)}</h2>${economy && back ? `<p class="refund">The ${S0[cur].short} in this slot gives back half its price (${W.fmt(back)}) when you replace it.</p>` : ''}${sorted(drop).map((t) => { const S = S0[t]; return `<${economy ? 'div' : 'button'} data-pick="${t}" class="st ${cur === t ? 'sel' : ''}">${TF.Art.store(t)}<b>${t === 'none' ? 'empty' : S.short + (S.n > 1 ? ' · ' + S.n + '×' : '')}</b><u>${t === 'none' ? '–' : (S.rack + S.unit * S.n) + ' kg' + (economy ? ' · ' + W.fmt(G.stores[t]) : '')}</u><small>${tip(t)}</small>${act(t)}</${economy ? 'div' : 'button'}>`; }).join('')}</div></div>`);
        screen.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const t = b.dataset.buy, net = (t === 'none' ? 0 : G.stores[t]) - back; if (account < net) return;
          account -= net; loadout.stations[drop] = t; paidOf()[drop] = t === 'none' ? null : t; // gekauft: gehoert dem Spieler, bis er die Waffe ersetzt
          syncMoney(); saveLast();          if (kp && kp.money !== null) kp.money = account; saveProfile(); saveLast(); TF.Sound.play('click'); drop = null; render(); }));
        screen.querySelector('.slotmenu').addEventListener('click', (e) => { if (e.target.classList.contains('slotmenu')) { drop = null; render(); } });
        if (!economy) screen.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { loadout.stations[drop] = b.dataset.pick; drop = null; render(); }));
      }
      screen.querySelectorAll('[data-tu]').forEach((b) => b.addEventListener('click', () => { // Turm: naechste Waffe
        const g = W.shipGunsOf(loadout), o = ['none'].concat(W.SHIP_GUNS), i = +b.dataset.tu; g[i] = o[(o.indexOf(g[i]) + 1) % o.length]; loadout.shipGuns = g; render(); }));
      screen.querySelectorAll('[data-tall]').forEach((b) => b.addEventListener('click', () => { loadout.shipGuns = W.SHIP_TURRETS.map(() => b.dataset.tall); render(); }));
      screen.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { setCraft(b.dataset.c); render(); }));
      screen.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { sel = drop = +b.dataset.i; render(); })); // Klick: Auswahlliste der Station
      screen.querySelectorAll('[data-gun]').forEach((b) => b.addEventListener('click', () => { drop = b.dataset.gun === '2' ? 'gun2' : 'gun'; render(); })); // Hauptwaffe: Klick oeffnet die Liste
      screen.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { loadout.bay = +b.dataset.b; render(); }));
      screen.querySelectorAll('[data-favtoggle]').forEach((b) => b.addEventListener('click', () => { favOpen = !favOpen; favNew = false; render(); }));
      screen.querySelectorAll('[data-fav]').forEach((b) => b.addEventListener('click', () => { const f = loadFavs()[+b.dataset.fav]; favOpen = false; if (!f) return render();
        if (!economy) { for (const k of favKeys) if (f.l[k] !== undefined && (k !== 'craft' || owns(f.l[k]))) loadout[k] = JSON.parse(JSON.stringify(f.l[k])); syncOwned(); return render(); }
        if (W.craftOf(f.l.craft) !== W.craftOf(loadout.craft)) { favNote = 'This favourite is for the ' + W.craftDef(f.l.craft).name + '.'; return render(); } // Soeldner: nur fuer das gewaehlte Fahrzeug; jede andere Waffe wird gekauft
        for (const k of ['gunType', 'gunType2', 'bay', 'shipGuns']) if (f.l[k] !== undefined) loadout[k] = JSON.parse(JSON.stringify(f.l[k]));
        let skipped = 0; const pd = paidOf();
        (f.l.stations || []).forEach((t, i) => { const cur = loadout.stations[i]; if (t === cur || !W.allowed(i, loadout.craft).includes(t)) return; const net = G.stores[t] - Math.round(G.stores[cur] / 2);
          if (account < net) { skipped++; return; } account -= net; loadout.stations[i] = t; pd[i] = t === 'none' ? null : t; });
        syncMoney(); saveLast(); favNote = skipped ? skipped + ' slot' + (skipped > 1 ? 's' : '') + ' not changed: not enough money.' : ''; render(); }));
      screen.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { const f = loadFavs(); f.splice(+b.dataset.del, 1); saveFavs(f); render(); }));
      screen.querySelectorAll('#favnew').forEach((b) => b.addEventListener('click', () => { favNew = true; render(); const inp = [...screen.querySelectorAll('#favname')].find((i) => i.offsetParent); if (inp) { inp.focus(); inp.select(); } }));
      const doSave = () => {
        if (loadFavs().length >= 8) { favNew = false; favNote = 'You can keep 8 favourites: delete one first.'; return render(); }
        const inp = [...screen.querySelectorAll('#favname')].find((i) => i.offsetParent), f = loadFavs(), /* sichtbares Feld (Bild oder Kopf) */ name = ((inp && inp.value) || '').trim().slice(0, 18) || 'Setup ' + (f.length + 1);
        const l = {}; for (const k of favKeys) if (loadout[k] !== undefined) l[k] = JSON.parse(JSON.stringify(loadout[k])); /* ohne die Pruefung warf ein fehlender Wert (z. B. Tuerme) einen Fehler: Speichern tat nichts */ f.push({ name, l }); saveFavs(f.slice(-8)); favNew = false; render();
      };
      screen.querySelectorAll('#favsave').forEach((b) => b.addEventListener('click', doSave));
      screen.querySelectorAll('#favname').forEach((i) => i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') doSave(); if (e.key === 'Escape') { favNew = false; render(); } }));
      screen.querySelector('#menu').addEventListener('click', () => { saveLast(); showHangar(keep); }); // zurueck geht immer in den Hangar (auch im Einsatz)
      screen.querySelector('#go').addEventListener('click', () => kp ? resumeRearmed(keep) : startGame());
    };
    screen.hidden = false; render();
  }

  const hint = document.createElement('div'); hint.id = 'hint'; hint.hidden = true; document.body.appendChild(hint);
  let hintTimer = 0;
  function toggleHint(show, secs) {
    show = show === undefined ? hint.hidden : show;
    clearTimeout(hintTimer);
    hint.innerHTML = '<b class="t">Controls</b><span class="x">F1 hides this</span><div class="keys help">' + controlsHtml() + '</div>';
    hint.hidden = !show;
    if (show && secs) hintTimer = setTimeout(() => { hint.hidden = true; }, secs * 1000);
  }
  // ---------- Flugtipps: ein Schritt nach dem anderen, bis man ihn ausgefuehrt hat ----------
  const coach = document.createElement('div'); coach.id = 'coach'; coach.hidden = true; document.body.appendChild(coach);
  let coachSt = null;
  function coachSteps(p) {
    const toK = W.takeoff(Object.assign({}, loadout, { craft: p.craft, skills })), liftKmh = toK ? Math.round(toK.speed * 3.6 / 10) * 10 : 230; // Abhebefahrt mit der aktuellen Beladung
    const t = TF.Input.touch, k = (a, b) => (t ? b : a), c = p.craft, up = invert ? 'Arrow up' : 'Arrow down', fwd = invert ? 'Arrow down' : 'Arrow up';
    const fly = { h: 'Follow the red <b>▲</b> on the compass to the targets in the north. ' + k('<b>Arrow left / right</b> bank and turn.', 'Move the stick sideways to turn.', 'Move the pointer sideways to turn.'), done: (q, s) => s.t > 10 };
    const fire = { h: k('<b>Space</b> fires the main weapon, <b>M</b> a missile, <b>B</b> a bomb. Drop bombs when the circle on the ground turns red.', 'Bottom right: hold the <b>main weapon</b> field, tap the <b>missile</b> or <b>bomb</b> field above it (arrows: other type). Drop bombs when the circle on the ground turns red.', '<b>Left mouse button</b> fires the main weapon, <b>right</b> the selected missile or bomb (<b>middle button</b> switches, <b>wheel</b> picks the type). Drop bombs when the circle on the ground turns red.'), done: (q, s) => s.fired || s.t > 16 };
    const end = { h: 'Destroy all main targets, then land at the airfield. ' + k('<b>F1</b> shows all controls, <b>Esc</b> pauses.', 'The red <b>Menu</b> button shows all controls.'), done: (q, s) => s.t > 9 };
    // Flugtipps je Fahrzeug; ein neues Fahrzeug bekommt hier seinen Eintrag (sonst gelten die Tipps des Jets)
    const COACH = {
    heavy: () => [
      { h: k('<b>W / S</b> drive, <b>A / D</b> turn the hull. It is heavy: give it time.', 'Push the stick up to drive, sideways to steer. The slider raises the guns. It is heavy: give it time.'), done: (q) => q.ac.speed > 3 },
      { h: k('The <b>mouse</b> aims the turret: both 120 mm guns fire together.', 'Bottom right: hold the <b>120 mm</b> field to fire both guns, tap the <b>missile</b> field above it.'), done: (q, s) => s.fired || s.t > 14 },
      { h: 'The targets are far to the north: follow the red <b>▲</b> on the compass. <b>Shift</b> lights the booster on the rear deck.', done: (q, s) => s.t > 9 }, end],
    tank: () => [
      { h: k('<b>W / S</b> drive, <b>A / D</b> turn the hull.', 'Push the stick up to drive, sideways to steer. The slider raises the gun.'), done: (q) => q.ac.speed > 3 },
      { h: k('The <b>mouse</b> aims turret and gun.', 'Bottom right: hold the <b>120 mm</b> field to fire, tap the <b>missile</b> field above it.'), done: (q, s) => s.fired || s.t > 14 },
      { h: 'The targets are far to the north: follow the red <b>▲</b> on the compass.', done: (q, s) => s.t > 9 }, end],
    booth: () => [
      { h: k('Hold <b>W</b>: the four jets light up and the booth lifts off.', 'Push the throttle slider up: the four jets light up and the booth lifts off.'), done: (q) => !q.ac.onGround },
      { h: k('<b>' + fwd + '</b> tilts the booth forward to fly. <b>A / D</b> turn on the spot. Less throttle to descend.', 'Tilt the stick forward to fly. Less throttle to descend.', 'Move the pointer <b>up</b> to fly forward, sideways to turn. <b>S</b> reduces throttle to descend.'), done: (q, s) => q.ac.speed > 15 || s.t > 12 },
      { h: k('<b>Space</b> fires the gun under the floor, <b>M</b> a missile. <b>Shift</b> lights the booster on the roof.', 'Bottom right: hold the <b>main weapon</b> field, tap the <b>missile</b> field above it.', '<b>Left mouse button</b> fires the gun under the floor, <b>right</b> a missile. <b>Shift</b> lights the booster on the roof.'), done: (q, s) => s.fired || s.t > 14 }, end],
    heli: () => [
      { h: k('Hold <b>W</b>: the rotor spins up and the helicopter lifts off.', 'Push the throttle slider up: the rotor spins up and the helicopter lifts off.'), done: (q) => !q.ac.onGround },
      { h: k('<b>' + fwd + '</b> tilts the nose forward to fly. <b>A / D</b> turn on the spot. Less throttle to descend.', 'Tilt the stick forward to fly. Less throttle to descend.', 'Move the pointer <b>up</b> to fly forward, sideways to turn. <b>S</b> reduces throttle to descend.'), done: (q, s) => s.t > 10 }, fly, fire, end],
    ship: () => [
      { h: k('Hold <b>W</b> to lift off and move. The arrow keys steer.', 'Push the throttle slider up to lift off. The stick steers.', 'Hold <b>W</b> to lift off. Pointer <b>up</b> = forward, sideways = turn.'), done: (q) => !q.ac.onGround },
      { h: 'The 12 turrets fire on their own. ' + k('<b>Space</b> fires the bow gun, <b>B</b> drops bombs.', 'Bottom right: the <b>main weapon</b> field fires the bow gun, the <b>bomb</b> field drops bombs.', '<b>Left mouse button</b> fires the bow gun, <b>right</b> drops bombs.'), done: (q, s) => s.fired || s.t > 12 }, fly, end],
    trike: () => [
      { h: k('Hold <b>W</b> to pedal, <b>S</b> brakes. <b>A / D</b> steer.', 'Push the stick forward to pedal, sideways to steer.', 'Hold <b>W</b> to pedal, <b>S</b> brakes. The <b>pointer</b> steers.'), done: (q) => q.ac.speed > 8 },
      { h: k('<b>Space</b> fires the gun on the handlebar. <b>Shift</b> lights the booster.', 'Bottom right: hold the <b>main weapon</b> field to fire; <b>Boost</b> (top right) lights the booster.', '<b>Left mouse button</b> fires the gun on the handlebar. <b>Shift</b> lights the booster.'), done: (q, s) => s.fired || s.t > 14 },
      { h: 'The targets are far to the north: follow the red <b>▲</b> on the compass. A long way on a tricycle – use the booster.', done: (q, s) => s.t > 9 }, end],
    roadster: () => [
      { h: k('Hold <b>W</b> to accelerate, <b>S</b> brakes. <b>A / D</b> steer.', 'Push the stick forward to drive, sideways to steer.', 'Hold <b>W</b> to accelerate, <b>S</b> brakes. The <b>pointer</b> steers.'), done: (q) => q.ac.speed > 10 },
      { h: k('<b>Space</b> fires the gun in the radiator, <b>M</b> a missile. <b>Shift</b> lights the booster.', 'Bottom right: hold the <b>main weapon</b> field, tap the <b>missile</b> field above it; <b>Boost</b> (top right) lights the booster.', '<b>Left mouse button</b> fires the gun in the radiator, <b>right</b> a missile. <b>Shift</b> lights the booster.'), done: (q, s) => s.fired || s.t > 14 },
      { h: 'The targets are far to the north: follow the red <b>▲</b> on the compass. The old car is slow: the booster helps.', done: (q, s) => s.t > 9 }, end],
    tub: () => [
      { h: k('Hold <b>W</b> to accelerate, <b>S</b> brakes. <b>A / D</b> steer.', 'Push the stick forward to drive, sideways to steer.', 'Hold <b>W</b> to accelerate, <b>S</b> brakes. The <b>pointer</b> steers.'), done: (q) => q.ac.speed > 12 },
      { h: k('<b>Space</b> fires the front weapon, <b>M</b> a missile. <b>Shift</b> lights the booster.', 'Bottom right: hold the <b>main weapon</b> field, tap the <b>missile</b> field above it; <b>Boost</b> (top right) lights the booster.', '<b>Left mouse button</b> fires the front weapon, <b>right</b> a missile. <b>Shift</b> lights the booster.'), done: (q, s) => s.fired || s.t > 14 },
      { h: 'The targets are far to the north: follow the red <b>▲</b> on the compass. Water and steep slopes stop the tub (it has no plug).', done: (q, s) => s.t > 9 }, end],
    bike: () => [
      { h: k('Hold <b>W</b> to accelerate, <b>S</b> brakes. <b>A / D</b> steer.', 'Push the stick forward to ride, sideways to steer.', 'Hold <b>W</b> to accelerate, <b>S</b> brakes. The <b>pointer</b> steers.'), done: (q) => q.ac.speed > 15 },
      { h: k('<b>Space</b> fires the front weapon, <b>M</b> a missile. <b>Shift</b> lights the booster.', 'Bottom right: hold the <b>main weapon</b> field, tap the <b>missile</b> field above it; <b>Boost</b> (top right) lights the booster.', '<b>Left mouse button</b> fires the front weapon, <b>right</b> a missile. <b>Shift</b> lights the booster.'), done: (q, s) => s.fired || s.t > 14 },
      { h: 'The targets are far to the north: follow the red <b>▲</b> on the compass. Water and steep slopes stop the bike.', done: (q, s) => s.t > 9 }, end],
    jet: () => plane(liftKmh) };
    function plane(kmh) { return [
      { h: k('Hold <b>W</b> for full throttle.', 'Push the throttle slider (right) all the way up.'), done: (q) => q.ac.throttle > 0.9 },
      { h: k('At ' + kmh + ' km/h press <b>' + up + '</b> to lift off.', 'At ' + kmh + ' km/h ' + (invert ? 'push the stick up' : 'pull the stick down') + ' to lift off.', 'At ' + kmh + ' km/h move the pointer <b>up</b> to lift off.') + ' The landing gear retracts by itself.', done: (q) => !q.ac.onGround && q.ac.pos.y - TF.Terrain.surfaceAt(q.ac.pos.x, q.ac.pos.z) > 40 },
      fly, fire, end]; }
    const steps = (COACH[c] || COACH.jet)();
    if (!t) { // am PC: Texte der Steuerklasse (Maus schaut und zielt, WASD faehrt); null = Text bleibt
      const fireD = '<b>Left mouse button</b> fires the main weapon at the crosshair, <b>right</b> the selected missile or bomb (<b>middle button</b> switches, <b>wheel</b> picks the type). Drop bombs when the circle on the ground turns red.';
      const kmh = liftKmh, cls = W.craftDef(c).cls;
      const D = c === 'heavy' ? ['<b>W / S</b> drive, <b>A / D</b> turn the hull. Let go and the heavy tank rolls to a stop.', 'The turret follows your view. <b>Left mouse button</b> fires both 120 mm guns, <b>right</b> a missile from the launchers.']
        : c === 'tank' ? ['<b>W / S</b> drive, <b>A / D</b> turn the hull. Let go and the tank rolls to a stop.', 'The turret follows your view. <b>Left mouse button</b> fires the 120 mm gun, <b>right</b> a missile.']
        : c === 'booth' ? ['Hold <b>E</b>: the four jets light up and the booth climbs. <b>Q</b> descends; release both and it holds its height.', '<b>W A S D</b> fly forward, back and sideways. The booth turns to where you look with the mouse.', 'Follow the red <b>▲</b> on the compass to the targets in the north.', fireD]
        : c === 'trike' ? ['Hold <b>W</b> to pedal, <b>S</b> brakes, <b>A / D</b> steer. Let go and the tricycle rolls to a stop.', 'The gun on the handlebar follows your view: <b>left mouse button</b> fires. <b>Shift</b> lights the booster.']
        : c === 'roadster' ? ['Hold <b>W</b> to accelerate, <b>S</b> brakes, <b>A / D</b> steer. Let go and the old car rolls to a stop.', 'The gun in the radiator follows your view: <b>left mouse button</b> fires, <b>right</b> a missile. <b>Shift</b> lights the booster.']
        : c === 'tub' ? ['Hold <b>W</b> to accelerate, <b>S</b> brakes, <b>A / D</b> steer. Let go and the tub rolls to a stop.', 'The front weapon follows your view: <b>left mouse button</b> fires, <b>right</b> a missile. <b>Shift</b> lights the booster.']
        : c === 'bike' ? ['Hold <b>W</b> to accelerate, <b>S</b> brakes, <b>A / D</b> steer. Let go and the bike slows down.', 'The front weapon follows your view: <b>left mouse button</b> fires, <b>right</b> a missile. <b>Shift</b> lights the booster.']
        : c === 'ship' ? ['Hold <b>E</b> to climb, <b>Q</b> descends; released, the ship holds its height. <b>W / S</b> move, <b>A / D</b> turn.', 'The turrets on the side you look at follow your view: <b>left mouse button</b> fires them and the bow gun. The other turrets aim by themselves. <b>Right button</b> drops bombs.', 'Follow the red <b>▲</b> on the compass to the targets in the north.']
        : cls === 'hover' ? ['Hold <b>E</b>: the rotor spins up and the helicopter climbs. <b>Q</b> descends; release both and it holds its height.', '<b>W A S D</b> fly forward, back and sideways. The nose turns to where you look with the mouse.', 'Follow the red <b>▲</b> on the compass to the targets in the north.', fireD]
        : ['Hold <b>W</b> for full throttle. The throttle stays where you set it.', 'At ' + kmh + ' km/h look <b>up</b> with the mouse: the aircraft follows your view. The landing gear retracts by itself.', 'Follow the red <b>▲</b> on the compass to the targets in the north. Look where you want to fly and the aircraft turns there.', fireD];
      steps.forEach((st, i) => { if (D[i]) st.h = D[i]; });
    }
    return steps;
  }
  function startCoach() {
    coachSt = null; coach.hidden = true;
    if (store.get('sandboxwar.coach', '') === 'done' && !params.get('coach')) { TF.Hud.say((W.craftDef(world.players[ME].craft).cls === 'ground' ? 'Drive north to the targets · ' : 'Throttle up and take off to the north · ') + (TF.Input.touch ? 'Menu' : 'F1') + ': controls', 6); return; }
    coachSt = { steps: coachSteps(world.players[ME]), i: -1, t: 0, fired: false }; nextCoach();
  }
  function nextCoach() {
    const s = coachSt; s.i++; s.t = 0; s.fired = false;
    if (s.i >= s.steps.length) { coachSt = null; coach.hidden = true; store.set('sandboxwar.coach', 'done'); return; }
    coach.innerHTML = '<i>' + (s.i + 1) + ' / ' + s.steps.length + '</i><span>' + s.steps[s.i].h + '</span>'; coach.hidden = false;
    coach.classList.remove('in'); void coach.offsetWidth; coach.classList.add('in');
  }
  function stepCoach(dt) { // im Flug je Bild
    const s = coachSt; if (!s) return;
    const p = world.players[ME]; if (p.ac.crashed) { coach.hidden = true; coachSt = null; return; }
    s.t += dt; if (s.t > 0.8 && s.steps[s.i].done(p, s)) nextCoach();
  }
  function resumeRearmed(keep) { // neue Bewaffnung uebernehmen und im selben Flug weitermachen
    keep = liveWorld(keep);
    saveLast();
    W.rearm(keep, ME, Object.assign({}, loadout, { skills })); world = keep; frozen = null; if (world.players[ME].money !== null) world.players[ME].money = account; // Konto: Kaeufe im Hangar sind schon abgezogen
    TF.Input.reset(); TF.Input.backView = camMode === 'back'; TF.Input.active = true; screen.hidden = true; screen.innerHTML = ''; TF.Input.setBoost(keep.players[ME].boostMax > 0);
    paused = false; acc = 0; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    TF.Sound.play('service'); TF.Hud.say('Rearmed', 3);
  }
  function startGame() {
    if (!params.get('debug')) { syncOwned(); saveLast(); } camMode = 'chase'; // nur eigenes Fahrzeug und gekaufte Waffen; jede Runde beginnt in der Aussenansicht
    TF.Render.follow = null; shotCam = null; aim.of = null; const mid = W.MISSIONS[params.get('mission')] ? params.get('mission') : forceMission || missionOk(); levelSeed = W.MISSIONS[mid].random ? 100 + Math.floor(Math.random() * 9000) : W.MISSIONS[mid].seed || 7; if (+params.get('seed')) levelSeed = +params.get('seed');
    world = W.create({ seed: levelSeed, difficulty: loadout.difficulty, mission: mid });
    TF.Sound.start(); TF.Sound.play('click');
    W.addPlayer(world, ME, Object.assign({}, loadout, { skills, infinite: !!W.MODES[mode].infinite, money: !economy ? undefined : params.get('debug') ? W.MONEY.start : account }));
    savedMoney = null;
    TF.Render.reset(); TF.Input.reset(); TF.Input.active = true; TF.Input.setBoost(world.players[ME].boostMax > 0); { const a = world.players[ME].ac; TF.Input.setUpright(!!(a.noCrash || a.invulnerable)); }
    screen.hidden = true; screen.innerHTML = '';
    paused = false; endShown = false; crashAt = 0; acc = 0;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // Tastatur gehoert dem Spiel, nicht dem Start-Knopf
    TF.Hud.clear();
    if (!params.get('debug') || params.get('coach')) startCoach(); // gefuehrte Tipps statt der langen Tastenliste (die zeigt F1)
  }

  // ---------- Abschluss: Ergebnis mit Zahlen, dann nochmal fliegen oder zur Bewaffnung ----------
  function showEnd(title, textLine, good) {
    record(world.players[ME], world.mission, good);
    endShown = true; TF.Input.active = false; toggleHint(false); coach.hidden = true; coachSt = null; TF.Input.unlock();
    const p = world.players[ME], m = world.mission, total = world.targets.filter((t) => W.isPrimary(world, t)).length, tm = Math.round(world.time);
    const stat = (v, l, cls) => `<div class="${cls || ''}"><b>${v}</b><span>${l}</span></div>`;
    screen.innerHTML = `<div class="panel debrief ${good ? 'good' : 'bad'}">
      <span class="badge">${good ? 'Mission report' : 'Flight over'}</span><h1>${title}</h1><p class="lead">${textLine}</p>
      <div class="stats">
        ${stat((total - m.left) + ' / ' + total, 'main targets destroyed', m.left ? '' : 'ok')}
        ${stat(p.kills, 'military targets in total')}
        ${stat(m.civil, 'civilian buildings hit', m.civil ? 'warn' : '')}
        ${stat(Math.floor(tm / 60) + ':' + String(tm % 60).padStart(2, '0'), 'mission time')}
        ${p.money !== null ? stat('+' + W.fmt(p.earned), 'bounties', 'ok') + stat(W.fmt(p.money), 'account') : ''}
      </div>
      <div class="pausebtns"><button id="toload" class="st">Change loadout</button><button id="again" class="go">Fly again</button><button id="tomenu2" class="st">Main menu</button></div>
    </div>`;
    screen.hidden = false;
    screen.querySelector('#again').addEventListener('click', () => startGame());
    screen.querySelector('#toload').addEventListener('click', () => showLoadout());
    screen.querySelector('#tomenu2').addEventListener('click', showMenu);
  }
  // Tab oder Fenster verlassen: Spiel pausiert wie mit Esc (nur wenn es gerade laeuft)
  const autoPause = () => { if (world && !paused && !endShown) togglePause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && !mp) autoPause(); }); // Mehrspieler: keine Pause, die Welt laeuft weiter
  window.addEventListener('blur', () => { if (!mp) autoPause(); });
  // Hangar im laufenden Einsatz: steht man am Flugplatz, erscheint der Knopf (Taste H). Dort tanken, reparieren, nachladen,
  // Waffen, Fahrzeug und Skills aendern; der Einsatz geht danach weiter.
  const hangarBtn = document.createElement('button'); hangarBtn.id = 'hangarBtn'; hangarBtn.hidden = true; hangarBtn.innerHTML = 'Hangar<small>free service · weapons · vehicles</small>'; document.body.appendChild(hangarBtn);
  function openHangar() {
    if (!world || paused || endShown || !W.canRearm(world.players[ME])) return;
    paused = true; TF.Input.unlock(); toggleHint(false); hangarBtn.hidden = true; TF.Sound.play('click'); showHangar(world);
  }
  hangarBtn.addEventListener('click', openHangar);
  window.addEventListener('keydown', (e) => { // im Hangar des Einsatzes: H nochmal = weiterfliegen
    if (e.code !== 'KeyH' || !hangarKeep || screen.hidden || e.repeat || document.getElementById('askov') || !setov.hidden || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    e.preventDefault(); const k = hangarKeep; hangarKeep = null; resumeRearmed(k); });
  function pauseScreen() { // Inhalt des Pausenmenues (im Mehrspieler: "Menu", das Spiel laeuft weiter)
    const atBase = W.canRearm(world.players[ME]); // Hangar nur, wenn man am Platz steht
    screen.innerHTML = '<div class="panel small wide pausepanel"><h1>' + (mp ? 'Menu' : 'Pause') + '</h1>' + (mp ? '<p class="info"><b>No pause in multiplayer:</b> the game keeps running and your vehicle flies on while this menu is open.</p>' + mpScores() + (mpConnText() ? '<p class="info conn">' + [mpConnText()].concat(params.get('netinfo') === '1' ? mpDiag : []).map(esc).join('<br>') + '</p>' : '') : '') + '<h2>Controls</h2><div class="keys help">' + controlsHtml() + '</div>' + (mp ? '<button id="mpopts" class="st mpopts">⚙ Multiplayer options<small>map, new enemies, auto-spawn, reset the world</small></button>' : '') + '<div class="pausebtns">' + (mp ? '<button id="mprestart" class="st restart">↺ Restart at hangar<small>back to your start slot on the runway</small></button>' : '') + '<button id="tomenu" class="st">‹ Main menu</button><button id="rearm" class="st back" ' + (atBase ? '' : 'disabled') + '>‹ Hangar' + (atBase ? '' : '<small>land at the airfield first</small>') + '</button><button id="cont" class="go">Resume</button></div></div>';
    screen.hidden = false;
    screen.querySelector('#cont').addEventListener('click', togglePause);
    { const rs = screen.querySelector('#mprestart'); if (rs) rs.addEventListener('click', () => { TF.Sound.play('click'); mpRespawn(); }); } // Mehrspieler: zurueck auf den Startplatz, in den Hangar
    { const o = screen.querySelector('#mpopts'); if (o) o.addEventListener('click', () => { TF.Sound.play('click'); mpOptions(); }); }
    screen.querySelector('#tomenu').addEventListener('click', confirmEndGame); // erst nachfragen: das laufende Spiel geht verloren
    const ra = screen.querySelector('#rearm'); if (ra) ra.addEventListener('click', () => showHangar(world)); // am Boden: Hangar, Flug geht weiter
  }
  // Mehrspieler-Einstellungen: Karte, neue Gegner, Auto-spawn, Welt neu; aendern darf nur die niedrigste Nummer im Raum, die anderen sehen den Stand
  function mpOptions() {
    if (!mp || !mp.world || !paused) return;
    const lead = mpLead() === mp.conn.peer, cur = mp.world.mission.id, pick = mp.pickMap && W.MISSIONS[mp.pickMap] ? mp.pickMap : cur, dis = lead ? '' : ' disabled';
    const leadName = lead ? 'you' : ((mp.conn.members || []).find((m) => m.peer === mpLead()) || {}).name || 'the lowest number';
    const maps = Object.keys(W.MISSIONS).map((id) => { const m = W.MISSIONS[id]; return '<button class="mpmap' + (id === pick ? ' sel' : '') + (id === cur ? ' cur' : '') + '" data-map="' + id + '"' + dis + '><b>' + esc(m.name) + (id === cur ? ' <i>playing now</i>' : '') + '</b><small>' + esc(m.random ? 'A new island with random defences every time' : m.info) + '</small></button>'; }).join('');
    const same = pick === cur && !W.MISSIONS[pick].random;
    screen.innerHTML = '<div class="panel small wide pausepanel mpoptions"><h1>Multiplayer options</h1><p class="info">' + esc(mpWho()) + '<br>' + (lead ? 'You have the lowest number in the room: your settings count for everybody.' : 'Only ' + esc(leadName) + ' (lowest number in the room) can change these.') + '</p>'
      + '<div class="mpscroll"><h2>Map</h2><div class="mpmaps">' + maps + '</div>'
      + '<button id="mpreset" class="st mpreset"' + dis + '>' + (same ? 'Reset world' : 'New world: ' + esc(W.MISSIONS[pick].name)) + '<small>' + (same ? 'new enemies, everybody back on the runway' : 'everybody moves to this map and starts on the runway') + '</small></button>'
      + '<h2>Enemies</h2><button id="mpspawn" class="st mpspawn"' + dis + '>Spawn enemies<small>a random batch: buildings, tanks, aircraft, a train</small></button>'
      + '<div class="mpauto' + (mp.autoOn ? ' on' : '') + '"><button id="mpautoon" class="st"' + dis + '>Auto-spawn <b>' + (mp.autoOn ? 'ON' : 'OFF') + '</b></button><input id="mpauto" type="range" min="15" max="300" step="15" value="' + mp.auto + '"' + dis + '><b id="mpautov">' + autoText(mp.auto) + '</b></div></div>'
      + '<div class="pausebtns"><button id="mpback" class="st back">‹ Menu</button><button id="cont" class="go">Resume</button></div></div>';
    screen.hidden = false;
    screen.querySelector('#cont').addEventListener('click', togglePause);
    screen.querySelector('#mpback').addEventListener('click', () => { mp.pickMap = null; pauseScreen(); });
    if (!lead) return;
    screen.querySelectorAll('.mpmap').forEach((b) => b.addEventListener('click', () => { TF.Sound.play('click'); mp.pickMap = b.dataset.map; mpOptions(); }));
    { const sb = screen.querySelector('#mpspawn'); sb.addEventListener('click', () => { mpSpawn(); sb.querySelector('small').textContent = 'sent · tap again for more'; }); }
    { const ai = screen.querySelector('#mpauto'), ab = screen.querySelector('#mpautoon');
      ai.addEventListener('input', () => { const v = +ai.value; screen.querySelector('#mpautov').textContent = autoText(v); mpAuto(v, mp.autoOn); });
      ab.addEventListener('click', () => { TF.Sound.play('click'); mpAuto(mp.auto, !mp.autoOn); ab.parentNode.classList.toggle('on', mp.autoOn); ab.querySelector('b').textContent = mp.autoOn ? 'ON' : 'OFF'; }); }
    { const rb = screen.querySelector('#mpreset'); rb.addEventListener('click', () => { if (rb.dataset.sure) { const m = pick; mp.pickMap = null; mpReset(m); } else { rb.dataset.sure = '1'; rb.classList.add('sure'); rb.innerHTML = (same ? 'Really reset the world for everybody?' : 'Really move everybody to ' + esc(W.MISSIONS[pick].name) + '?') + '<small>tap again to confirm</small>'; } }); }
  }
  function togglePause() {
    if (!world || endShown || document.getElementById('askov')) return;
    if (paused && !setov.hidden) { setov.hidden = true; return; } // Esc schliesst erst die Einstellungen; die Nachfrage beantwortet man mit ihren Knoepfen
    paused = !paused;
    if (!paused) TF.Input.lock(); else TF.Input.unlock(); // Weiter: Maus wieder fangen
    if (!paused && document.activeElement && document.activeElement.blur) document.activeElement.blur(); // nach Weiter: Fokus nicht auf dem Knopf lassen
    if (paused) {
      toggleHint(false);
      pauseScreen();
    } else { screen.hidden = true; screen.innerHTML = ''; }
  }

  // ---------- Ton zu den Ereignissen der Simulation ----------
  function sound(e) {
    const S = TF.Sound, me = world.players[ME], mine = e.owner === ME;
    const ear = TF.Render.follow && TF.Render.follow.pos ? TF.Render.follow.pos : me.ac.pos; // Action cam: man hoert vom Geschoss aus
    let dist = e.pos ? Math.hypot(e.pos.x - ear.x, e.pos.y - ear.y, e.pos.z - ear.z) : 0;
    if (e.type === 'destroyed' && mine) dist = Math.min(dist, 60); // eigener Abschuss: kracht immer deutlich und fast ohne Verzoegerung
    if (e.type === 'explosion') S.explosion(dist, e.size);
    else if (e.type === 'destroyed') { S.blast(dist, !!e.big); if (mine && e.reward) S.play('reward'); }
    else if (e.type === 'nuke') S.nuke(dist);
    else if (e.type === 'boost' && e.id === ME) S.play('boost');
    else if (e.type === 'burst' || e.type === 'flakburst') S.play('flak', dist);
    else if (e.type === 'spark' || e.type === 'puff') S.play(e.type, dist);
    else if (e.type === 'hit' && mine) S.play('hit');
    else if (e.type === 'crash' && mine) S.play('crash');
    else if (e.type === 'gun' && mine && e.gun && e.gun !== 'minigun') S.play(e.gun === 'railgun' ? 'rail' : 'laser');
    else if (e.type === 'release' && mine && e.store === 'carpet') { if (e.n % 3 === 1) S.play('bay'); if (e.n % 8 === 1) { const hit = W.predictBomb(me.ac, 'bomb'); if (hit) S.bombFall(hit.time, false); } } // Bombenteppich: nicht jede Bombe pfeift
    else if (e.type === 'release' && mine) {
      S.play('release');
      const hit = W.predictBomb(me.ac, e.store); // Fallzeit fuer das Pfeifen
      if (hit) S.bombFall(hit.time, !!W.NUKES[e.store]);
    }
    else if (e.type === 'launch' && mine) S.play(e.missile ? 'missile' : 'rocket');
    else if (e.type === 'nolock' && mine) S.play('nolock');
    else if (e.type === 'autogear' && mine) { S.play('gear'); TF.Hud.say(e.down ? 'Gear down automatically' : 'Gear up automatically', 1.5); }
    else if (e.type === 'message' && mine && /Civilian buildings hit/.test(e.text)) S.play('fine');
    else if (e.type === 'message' && /Mission successful/.test(e.text)) S.play('won');
  }

  // ---------- Maussteuerung ----------
  // Entweder Maus oder Tastatur (O schaltet um, auch im Startmenue). Mit der Maus gibt die Tastatur nur noch den Schub (W/S).
  // Flugzeug, Sternenjaeger: folgen dem Zeiger (seitlich = Schraeglage, oben/unten = ziehen/druecken).
  // Hubschrauber, Schlachtkreuzer: Zeiger nach oben = vorwaerts, nach unten = rueckwaerts, seitlich = drehen.
  // Motorrad: Zeiger lenkt. Panzer bleibt gemischt: Tasten fahren, die Maus richtet Turm und Rohr.
  // Steuerung am PC: die Maus schaut und zielt immer (Blickrichtung aim, in Weltwinkeln), WASD faehrt.
  // Je Steuerklasse (W.CRAFT[..].cls) ein Befehlssatz (world.js: W.CONTROLS); Touch behaelt Knueppel und Schubregler (dort gibt es kein aim).
  //   plane:  W/S Schub (bleibt stehen) · das Flugzeug fliegt dorthin, wohin man schaut · A/D Seitenruder · Pfeiltasten: von Hand
  //   hover:  W/S vor/zurueck, A/D seitlich (turnToAim) oder drehen · E/Q steigen/sinken · losgelassen: steht und haelt die Hoehe
  //   ground: W/S fahren, A/D lenken · losgelassen: wird langsamer · Turm (turret) folgt dem Blick
  const aim = { yaw: 0, pitch: 0, of: null }, LOOK = 0.0024, wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function steer(inp, p) { // Eingabe des Spielers in die Befehle seiner Steuerklasse uebersetzen
    TF.Render.aim = null;
    if (!p || TF.Input.touch) return;
    const ac = p.ac;
    if (aim.of !== ac) { const e = M.toEuler(ac.q); aim.of = ac; aim.yaw = e.yaw + (+params.get('ay') || 0) / 57.3; aim.pitch = (+params.get('ap') || 0) / 57.3; TF.Input.takeLook(); } // neues Fahrzeug: Blick nach vorn (Testhilfe &ay=, &ap= in Grad)
    const d = TF.Input.takeLook(), zoom = ((inp.zoom && p.sk && p.sk.sniper) || params.get('zoom')) && !p.ac.crashed ? 4 : 1, LK = LOOK / zoom; TF.Render.zoom = zoom; // Fernglas (Skill): Z halten
    aim.yaw = wrapA(aim.yaw - d.dx * LK); aim.pitch = M.clamp(aim.pitch - d.dy * LK, -1.2, 1.2);
    W.control(p, inp, aim); TF.Render.aim = inp.aim; // Befehlssatz der Steuerklasse (world.js: W.CONTROLS)
  }

  // ---------- Mehrspieler: ein fester Raum auf dem Relay BlindSwitch (Bibliothek BlindSwitchClient, js/blindswitchClient.js), freies Spiel auf der ersten Insel ----------
  // Der Erste im Raum legt die Welt an und ist Host; wer dazukommt, holt sie von ihm. Jeder simuliert die Welt und sein eigenes
  // Fahrzeug (world.js, Abschnitt Mehrspieler). Zurueck im Hauptmenue ist man draussen; verlaesst der Letzte den Raum, ist die Welt weg.
  // Raumname und Passwort stehen offen im Quelltext: der Raum ist fuer alle Spieler derselbe.
  const MP = { proto: 6, room: 'SandboxWar', password: 'x123456y', prod: 'wss://blindswitch.icyfield-924dbacc.germanywestcentral.azurecontainerapps.io' };
  let mp = null; // laufende Sitzung
  const mpUrl = () => params.get('relay') || (location.protocol === 'file:' || /^(localhost|127\.)/.test(location.hostname) ? 'ws://localhost:8090' : MP.prod); // von der Platte oder lokal: Relay auf diesem Rechner
  const mpLoadout = () => Object.assign({}, loadout, { skills, infinite: true, row: Math.max(0, (mp.conn.num || 1) - 1) }); // Startplatz nach der Nummer im Raum
  const mpInfo = () => { const p = mp.world.players[ME]; return { k: 'p', name: me ? me.name : 'Player', num: mp.conn.num, craft: p.craft, stations: p.stations, left: p.left, gun: p.gunType, ship: p.shipGuns }; };
  function mpScores() { // Rangliste: Abschuesse aller Spieler im Raum, Farbe nach Nummer
    const w = mp.world, rows = w ? Object.values(w.players).filter((p) => p === w.players[ME] || p.remote) : [];
    rows.sort((a, b) => (b.kills || 0) - (a.kills || 0) || (a.num || 99) - (b.num || 99));
    if (!rows.length) return '<p class="info">' + esc(mpWho()) + '</p>';
    return '<table class="scores"><tr><th>#</th><th>Player</th><th>Kills</th></tr>' + rows.map((p) => { const you = p === w.players[ME], n = you ? mp.conn.num : p.num;
      return '<tr' + (you ? ' class="you"' : '') + '><td style="color:' + W.playerColor(you ? { num: n } : p) + '">' + (n || '–') + '</td><td>' + esc(you ? me.name + ' (you)' : p.name || 'Player') + '</td><td>' + (p.kills || 0) + '</td></tr>'; }).join('') + '</table>';
  }
  const mpWho = () => { const c = mp.conn, l = (c.members || []).map((m) => '#' + m.num + ' ' + m.name + (m.peer === c.peer ? ' (you)' : '') + (m.host ? ' · host' : '')); return l.length ? l.join(', ') : 'connecting …'; };
  function mpScreen(text, failed) {
    screen.innerHTML = `<div class="panel small"><h1>Multiplayer</h1><p class="lead">${esc(text)}</p>
      <p class="info">Everyone who opens Multiplayer plays in the same world: free play, together against the defences of the island. Up to 8 players.</p>
      <div class="pausebtns"><button id="back" class="st back">‹ Main menu</button>${failed ? '<button id="retry" class="go">Try again</button>' : ''}</div></div>`;
    screen.hidden = false;
    screen.querySelector('#back').addEventListener('click', showMenu);
    const r = screen.querySelector('#retry'); if (r) r.addEventListener('click', () => { mpScreen('Connecting …'); mpConnect(); });
  }
  // Direkte Verbindungen: die Geraete der Mitspieler sehen dabei die eigene IP-Adresse. Vor dem ersten Mal fragen, danach in den Einstellungen aenderbar
  const directOn = () => params.get('direct') !== '0' && store.get('sandboxwar.direct', '1') !== '0';
  function showDirectNotice() {
    screen.innerHTML = `<div class="panel small wide"><h1>Multiplayer</h1><h2>How do you want to connect?</h2>
      <p class="info">With a <b>direct connection</b> your device talks straight to the other players: less delay. Their devices then see your IP address, and public servers from Google and Cloudflare help to find the way.</p>
      <p class="info">With <b>server only</b> everything runs over the game server and the other players do not get your IP address.</p>
      <p class="info">Your player name is visible to everybody in the room. You can change this choice in the settings.</p>
      <div class="pausebtns"><button id="back" class="st back">‹ Main menu</button><button id="viaserver" class="st">Server only</button><button id="viadirect" class="go">Direct</button></div></div>`;
    screen.hidden = false;
    screen.querySelector('#back').addEventListener('click', showMenu);
    for (const [id, v] of [['#viaserver', '0'], ['#viadirect', '1']]) screen.querySelector(id).addEventListener('click', () => { TF.Sound.play('click'); store.set('sandboxwar.direct', v); showMultiplayer(true); });
  }
  function showMultiplayer(asked) {
    if (asked !== true && !params.get('room') && store.get('sandboxwar.direct', '') === '') return showDirectNotice();
    mpLeave(); TF.Input.active = false;
    mp = { conn: null, world: null, host: false, need: false, names: {}, pending: [], acc: 0, tU: 0, tSame: 0, tB: 0, tY: 0, nY: 0, tI: 0, info: '', dirty: true, dead: 0, timer: 0, last: performance.now(), auto: 60, autoOn: false, autoT: 0, mode, economy };
    mode = 'frei'; economy = false; syncOwned(); // Mehrspieler ist freies Spiel: alles geliehen, kein Geld
    mpScreen('Connecting …'); mpConnect();
  }
  function mpLeave() {
    if (!mp) return;
    const s = mp; mp = null; clearTimeout(s.timer); if (s.conn) s.conn.close();
    mode = s.mode; economy = s.economy; syncOwned();
  }
  // Network: the BlindSwitchClient library (js/blindswitchClient.js, a copy of its blindswitchClient.classic.js). Relay client with packing
  // (Deflate, parts over 15 kB, order kept) plus direct links (WebRTC): in the same WiFi or over the internet device to device,
  // the relay only to meet and as fallback. &direct=0: relay only; &stun=0: no public STUN servers (direct only within the same network)
  const MP_STATUS = { keys: 'Encrypting …', enter: 'Entering the room …', proof: 'Opening a new room …' };
  function mpOpen(o) {
    const status = o.status;
    return BlindSwitch.connect(Object.assign(o, { direct: directOn(), stun: params.get('stun') === '0' ? [] : BlindSwitch.STUN,
      status: (code) => { if (status) status(MP_STATUS[code] || code); } }));
  }
  // How the links to the other players run (Esc menu); &netinfo=1 adds per player the way and why (troubleshooting)
  function mpConnText() {
    const c = mp && mp.conn, p = c && c.paths && c.paths(), n = p ? p.direct + p.relay : 0;
    if (!n) return '';
    const wifi = p.lan || 0, web = p.direct - wifi, parts = [[wifi, 'WiFi'], [web, 'internet, direct'], [p.relay, 'via the server']].filter((x) => x[0]);
    if (parts.length > 1) return 'Connection: mixed – ' + parts.map((x) => x[0] + ' ' + x[1]).join(', ');
    return wifi ? 'Connection: WiFi (direct)' : web ? 'Connection: internet (direct)' : 'Connection: internet (via the server)';
  }
  let mpDiag = [];
  setInterval(() => {
    const s = mp, c = s && s.conn;
    if (params.get('netinfo') !== '1' || !c || !c.info) return;
    const kinds = (o) => Object.keys(o || {}).filter((k) => k !== 'mdns').map((k) => k + ' ' + o[k] + (k === 'host' && o.mdns ? ' (.local ' + o.mdns + ')' : '')).join(', ') || 'none';
    const way = (x) => (x ? x.type + '/' + x.protocol : '?');
    Promise.all((c.members || []).filter((m) => m.peer && m.peer !== c.peer).map((m) => c.info(m.peer).then((i) => [m, i]))).then((l) => {
      mpDiag = l.map(([m, i]) => '#' + m.num + ' ' + m.name + ': ' + i.state + (i.lan ? ' (WiFi)' : '') + ' · ICE ' + (i.ice || '?') + (i.pair ? ' · way ' + way(i.pair.local) + ' → ' + way(i.pair.remote) + (i.pair.rtt != null ? ' · ' + Math.round(i.pair.rtt * 1000) + ' ms' : '') : '') + (i.why ? ' · back on the server: ' + i.why : '') + ' · own: ' + kinds(i.mine) + ' · theirs: ' + kinds(i.theirs));
    }, () => {});
  }, 1000);
  function mpConnect() {
    const s = mp; if (!s) return;
    // Room name and password: with a password the library encrypts everything end to end (secure.js in the classic script);
    // the relay sees a derived room id, "Player" instead of the names, and sealed bytes.
    s.conn = mpOpen({ url: mpUrl(), room: (params.get('room') || MP.room) + '#' + MP.proto, password: MP.password, /* Protokollnummer: trennt alte Fassungen im Browser-Cache von neuen; &room=: Testraum */ name: me ? me.name : 'Player',
      status: (t) => { if (mp === s && !s.world) mpScreen(t); },
      members: (list, host) => { if (mp === s) mpMembers(list, host); },
      msg: (from, d) => { if (mp === s) mpMsg(from, d); },
      bin: (from, b) => { if (mp === s && s.world && !s.need && W.netUnpack(b)) W.netApply(s.world, from, { k: 'u', u: W.netUnpack(b) }); },
      closed: (why) => { if (mp === s) mpClosed(why); } });
  }
  function mpClosed(why) {
    const s = mp, slow = ['full', 'banned', 'rate-limited', 'busy'].includes(why.code);
    if (!s.world) return mpScreen((why.message || 'Could not reach the multiplayer server') + (mpUrl().startsWith('ws://localhost') ? ' (local test: start the relay on ' + mpUrl() + ')' : ''), true);
    for (const k in s.names) W.netLeave(s.world, +k); // allein weiter, bis die Verbindung wieder steht
    s.names = {}; s.need = true; s.world.mp.host = true; s.pending.length = 0;
    TF.Hud.say((why.message || 'Connection lost') + ' – reconnecting …', 6);
    clearTimeout(s.timer); s.timer = setTimeout(() => { if (mp === s) mpConnect(); }, slow ? 30000 : why.code === 'idle' || why.code === 'expired' ? 500 : 5000);
  }
  function mpMembers(list, host) {
    const s = mp, c = s.conn, isHost = host === c.peer, names = {};
    for (const m of list) if (m.peer !== c.peer) names[m.peer] = m.name;
    for (const k in s.names) if (!(k in names)) { if (s.world) W.netLeave(s.world, +k); TF.Hud.say(s.names[k] + ' left', 4); }
    if (s.world && !s.need) for (const k in names) if (!(k in s.names)) TF.Hud.say(names[k] + ' joined', 4);
    s.names = names; s.dirty = true;
    if (s.world && !s.need) { if (isHost && !s.host) TF.Hud.say('You are the host now', 4); s.host = s.world.mp.host = isHost; return; }
    s.host = isHost;
    if (isHost && s.world) { s.need = false; s.world.mp.host = true; TF.Hud.say('Connected again', 3); } // wieder verbunden und allein: die eigene Welt gilt weiter
    else if (isHost) mpBegin(W.mpStart(W.create({ seed: W.MISSIONS.strike.seed, difficulty: loadout.difficulty, mission: 'strike' }), true));
    else { if (!s.world) mpScreen('Loading the world from ' + ((list.find((m) => m.peer === host) || {}).name || 'the host') + ' …'); mpAskWorld(); }
  }
  function mpAskWorld() { // Welt beim Host erfragen, bis sie da ist
    const s = mp; if (!s || s.host || (s.world && !s.need)) return;
    s.conn.send({ k: 'hi' }, s.conn.host); clearTimeout(s.timer); s.timer = setTimeout(() => { if (mp === s) mpAskWorld(); }, 3000);
  }
  function mpMsg(from, d) {
    const s = mp; if (!d) return;
    if (d.k === 'hi') { if (s.world && !s.need && s.host) { s.conn.send(W.netSnap(s.world), from); if (s.autoOn) s.conn.send({ k: 'a', s: s.auto, on: true }, from); s.dirty = true; } return; }
    if (d.k === 'w') { if (from === s.conn.host && (!s.world || s.need)) { let w = null; try { w = W.netWorld(d); } catch (e) { /* unbrauchbar */ } if (w) mpBegin(w); } return; }
    if (d.k === 'r') { // der Spieler mit der niedrigsten Nummer setzt die Welt zurueck: neue Gegner, alle zurueck auf die Startbahn
      if (mpLead() === from && s.world && !s.need) { let w = null; try { w = W.netWorld(d.w); } catch (e) { /* unbrauchbar */ } if (w) { s.world = null; mpBegin(w); TF.Hud.say((W.MISSIONS[w.mission.id] ? W.MISSIONS[w.mission.id].name + ' · ' : '') + 'World reset by ' + (s.names[from] || 'the lead player') + ' · new enemies, everybody back on the runway', 6); } }
      return; }
    if (d.k === 'a') { if (mpLead() === from && typeof d.s === 'number') { const v = Math.max(15, Math.min(300, Math.round(d.s))), on = !!d.on; if (v !== s.auto || on !== s.autoOn) { s.auto = v; s.autoOn = on; s.autoT = 0; TF.Hud.say('Auto-spawn ' + (on ? autoText(v) : 'off'), 3); } } return; } // Takt fuer neue Gegner, stellt der Spieler mit der niedrigsten Nummer ein
    if (d.k === 'x') { if (s.host && mpLead() === from) mpSpawn(true); return; } // der Spieler mit der niedrigsten Nummer bittet den Host um neue Gegner
    if (d.k === 'n') { if (from === s.conn.host && typeof d.text === 'string') TF.Hud.say(d.text.slice(0, 160), 6); return; }
    if (d.k === 'q') { s.dirty = true; return; } // ein Neuer fragt, wer da ist
    if (!s.world || s.need) return;
    const fromHost = from === s.conn.host;
    for (const m of d.k === 'b' && Array.isArray(d.l) ? d.l : [d]) {
      if (!m || ((m.k === 'y' || m.k === 't' || (m.k === 's' && m.a && m.a[0] === 'eround') || (m.k === 'g' && m.n === 'eround') || m.k === 'E') && !fromHost)) continue; // Gegner fuehrt nur der Host
      try { W.netApply(s.world, from, m); } catch (e) { /* kaputte Nachricht */ }
    }
  }
  const mpLead = () => { let n = 0, peer = 0; for (const m of (mp && mp.conn.members) || []) if (!n || m.num < n) { n = m.num; peer = m.peer; } return peer; }; // wer zuruecksetzen darf: die niedrigste Nummer im Raum
  function mpSpawn(asked) { // ein Wurf neuer Gegner; wirft immer der Host (nur seine neuen Ziele gelten bei allen)
    const s = mp; if (!s || !s.world || s.need) return;
    if (!s.host) { if (mpLead() === s.conn.peer) s.conn.send({ k: 'x' }, s.conn.host); return; }
    if (!asked && mpLead() !== s.conn.peer) return;
    const r = W.spawnWave(s.world), text = r ? 'New enemies: ' + r.text : 'The island is full – destroy some enemies first';
    s.conn.send({ k: 'n', text }); if (!r) TF.Hud.say(text, 5);
  }
  const autoText = (v) => 'every ' + (v < 60 ? v + ' s' : (v % 60 ? (v / 60).toFixed(1) : v / 60) + ' min');
  function mpAuto(v, on) { // nur die niedrigste Nummer: an/aus und Takt v Sekunden; geworfen wird beim Host
    const s = mp; if (!s || mpLead() !== s.conn.peer) return;
    if (on !== s.autoOn) TF.Hud.say('Auto-spawn ' + (on ? autoText(v) : 'off'), 3);
    s.auto = v; s.autoOn = on; s.autoT = 0; s.conn.send({ k: 'a', s: v, on });
  }
  const mpMakeWorld = (id, difficulty, host) => { const m = W.MISSIONS[id] || W.MISSIONS.strike; // Welt auf einer Karte: Auftragsinsel oder neue Zufallsinsel
    return W.mpStart(W.create({ seed: m.random ? 100 + Math.floor(Math.random() * 9000) : m.seed, difficulty, mission: W.MISSIONS[id] ? id : 'strike' }), host); };
  function mpReset(id) { // nur die niedrigste Nummer: frische Welt fuer alle (auch auf einer anderen Karte), ohne dass jemand neu beitreten muss
    const s = mp; if (!s || !s.world || s.need || mpLead() !== s.conn.peer) return;
    const map = W.MISSIONS[id] ? id : s.world.mission.id, moved = map !== s.world.mission.id, w = mpMakeWorld(map, s.world.difficulty, s.host);
    s.conn.send({ k: 'r', w: W.netSnap(w) }); s.world = null; mpBegin(w); TF.Hud.say(moved ? 'New world: ' + W.MISSIONS[map].name + ' · everybody on the runway' : 'World reset · new enemies, everybody back on the runway', 6);
  }
  function mpBegin(w) { // Welt ist da: beim ersten Mal einsteigen, nach einer Unterbrechung die Welt tauschen und weitermachen
    if (!mp.world && shopKeys) { window.removeEventListener('keydown', shopKeys); shopKeys = null; } // neue Welt, waehrend die Skills offen sind: deren Tasten gelten im Flug nicht mehr
    const s = mp, old = s.world, mine = old && old.players[ME]; clearTimeout(s.timer);
    w.mp.host = s.host; w.mp.num = s.conn.num; s.world = w; s.need = false; s.info = ''; s.dirty = true; s.pending.length = 0;
    if (mine) w.players[ME] = mine; else W.addPlayer(w, ME, mpLoadout());
    s.conn.send({ k: 'q' });
    if (old) { if (world === old) world = w; if (frozen === old) frozen = w; if (hangarKeep === old) hangarKeep = w; TF.Render.reset(); TF.Hud.say('Connected again', 3); return; }
    camMode = 'chase'; TF.Render.follow = null; shotCam = null; aim.of = null; idle = null; frozen = null; hangarKeep = null; levelSeed = w.seed; savedMoney = null;
    world = w; TF.Sound.start(); TF.Sound.play('click');
    TF.Render.reset(); TF.Input.reset(); TF.Input.active = true; TF.Input.setBoost(w.players[ME].boostMax > 0); { const a = w.players[ME].ac; TF.Input.setUpright(!!(a.noCrash || a.invulnerable)); }
    screen.hidden = true; screen.innerHTML = ''; paused = false; endShown = false; crashAt = 0; acc = 0; coach.hidden = true; coachSt = null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    TF.Hud.clear();
    const n = Object.keys(s.names).length;
    TF.Hud.say('Multiplayer · you are number ' + s.conn.num + ' · ' + (n ? n + (n > 1 ? ' other players' : ' other player') + ' here' : 'nobody else here yet') + ' · H: hangar', 7);
  }
  function mpRespawn() { // abgeschossen: zurueck auf den eigenen Startplatz und in den Hangar
    const s = mp, w = s.world; s.dead = 0;
    const kills = (w.players[ME] && w.players[ME].kills) || 0; delete w.players[ME]; W.addPlayer(w, ME, mpLoadout()).kills = kills; // Abschuesse bleiben
    aim.of = null; s.keep = null; TF.Render.follow = null; shotCam = null; crashAt = 0; s.dirty = true;
    if (world === w) { paused = true; TF.Input.unlock(); toggleHint(false); showHangar(w); }
  }
  function mpFrame(dt, maxSteps, force) {
    const s = mp; if (!s || !s.world) return;
    const w = s.world;
    if (s.host && s.autoOn && !s.need) { s.autoT += dt; if (s.autoT >= s.auto) { s.autoT = 0; mpSpawn(true); } } // Auto-spawn: der Host wirft im eingestellten Takt
    if (force || world !== w || paused) { // Menue offen oder Tab im Hintergrund: die Welt laeuft weiter, das eigene Fahrzeug haelt Kurs bzw. steht
      s.acc = Math.min(s.acc + dt, 2.2);
      for (let n = 0; s.acc >= DT && n < maxSteps; n++) { s.acc -= DT; const pl = w.players[ME], a = pl.ac, k = s.keep;
        // keine Pause: Schub, Fahrtasten und Blickrichtung vom Moment davor gelten weiter (fliegt und faehrt geradeaus weiter); nur die Waffen ruhen
        const inp = k ? { pitch: 0, roll: 0, yaw: 0, throttle: k.throttle, raw: Object.assign({}, k.raw) } : { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true, raw: { ws: 0, ad: 0, qe: 0, pg: 0 } };
        if (k && aim.of === a && !TF.Input.touch) W.control(pl, inp, aim);
        W.step(w, { [ME]: inp }, DT);
        for (const e of w.events) if (e.type === 'crash' && e.owner === ME) crashAt = w.time;
        TF.Render.handleEvents(w.events); w.events.length = 0; }
    }
    const c = s.conn, p = w.players[ME], out = w.mp.out.splice(0);
    if (s.need || !Object.keys(s.names).length) s.pending.length = 0; // allein: nichts zu senden
    else {
      for (const m of out) s.pending.push(m);
      if ((s.tU += dt) >= 0.1) { s.tU = 0; const b = W.netPack(W.netState(p)); let same = !!s.lastU && s.lastU.length === b.length; for (let i = 0; same && i < b.length; i++) same = s.lastU[i] === b[i];
        if (!same || (s.tSame += 0.1) >= 1) { s.tSame = 0; s.lastU = b; c.sendBin(b); } } // eigene Lage, 10-mal je Sekunde; wer steht, meldet sich nur einmal je Sekunde
      if ((s.tB += dt) >= 0.1 && s.pending.length) { s.tB = 0; c.send({ k: 'b', l: W.netRounds(s.pending.splice(0)) }); } // Geschosse (Bordwaffe zusammengefasst), Schaden, Krater: 10-mal je Sekunde gesammelt
      if (s.host && (s.tY += dt) >= 1) { s.tY = 0; c.send(W.netSync(w, ++s.nY % 5 === 0)); } // Host: bewegte Gegner abgleichen, jede 5. Nachricht alles mit Zustand
      if ((s.tI += dt) >= 0.5 || s.dirty) { s.tI = 0; const i = JSON.stringify(mpInfo()); if (s.dirty || i !== s.info) { s.info = i; s.dirty = false; c.send(JSON.parse(i)); } } // Fahrzeug und Beladung, wenn sie sich aendern
    }
    s.dead = p.ac.crashed || p.hp <= 0 ? s.dead + dt : 0;
    if (s.dead > 3.5) mpRespawn();
  }
  setInterval(() => { // Tab im Hintergrund: der Browser zeichnet nicht mehr, die Welt (und ein Host) muss trotzdem weiterlaufen
    const now = performance.now(); if (!mp || !mp.world || now - mp.last < 300) return; // auch ein verdecktes Fenster zeichnet nicht mehr
    const dt = Math.min((now - mp.last) / 1000, 2); mp.last = now; mpFrame(dt, 130, true);
  }, 250);
  window.addEventListener('pagehide', () => { if (mp && mp.conn) mp.conn.close(); });

  // ---------- Schleife ----------
  const perfAdd = (k, ms) => { const P = TF.Render.perf || (TF.Render.perf = { sim: 0, draw: 0 }); P[k] += (ms - P[k]) * 0.05; }; // Rechenzeit je Bild (Diagnosezeile), gleitend gemittelt
  function frame(now) { // laeuft einmal je Bildschirmaktualisierung (requestAnimationFrame): mehr Bilder als die Wiederholfrequenz gibt es nie
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000 || 0, 0.1); last = now;
    for (const c of TF.Input.takeCommands()) {
      if (c === 'pause') togglePause();
      if (c === 'menu' && world && !endShown && !paused) togglePause(); // Touch: der rote Menue-Knopf oeffnet das Pausenmenue (Hauptmenue, Hangar, Resume)
      if (c === 'hangar') openHangar();
      else if (c === 'sound') TF.Hud.say(TF.Sound.toggle() ? 'Sound on' : 'Sound off', 1.5);
      else if (world && !paused && ['weapon', 'missile', 'weaponPrev', 'missilePrev', 'wnext', 'wprev', 'swapgroup'].includes(c)) { TF.Sound.play('weapon'); W.command(world, ME, c); }
      else if (c === 'help' && world && !paused) { toggleHint(); continue; }
      else if (c === 'lockpause') autoPause(); // Mauslock mit Esc geloest: Pause
      else if (c === 'camera') { if (TF.Render.follow || shotCam) { TF.Render.follow = null; shotCam = null; } else { camMode = camMode === 'chase' ? 'cockpit' : camMode === 'cockpit' ? 'down' : camMode === 'down' ? 'back' : 'chase'; TF.Input.backView = camMode === 'back'; TF.Hud.say({ chase: 'Outside view', cockpit: 'Cockpit view', down: 'Looking down', back: 'Rear view' }[camMode], 1.2); } } // C: Aussen -> Cockpit -> Rueckblick; beendet erst die Geschoss-Kamera
      else if ((c === 'shotcamM' || c === 'shotcamB') && world && !paused) { const pw = world.players[ME], t = c === 'shotcamM' ? pw.misW : pw.bombW; // Lasche im Waffenfeld: diese Gruppe ausloesen und verfolgen
        if (TF.Render.follow || shotCam) { TF.Render.follow = null; shotCam = null; } else if (t && W.count(pw, t) > 0) { pw.weapon = t; shotCam = { from: world.nextId, fire: true, wait: 0.6 }; } }
      else if (c === 'shotcam' && world && !paused) { // K: Waffe ausloesen und Geschoss mit der Kamera verfolgen; nochmal K: zurueck
        if (TF.Render.follow || shotCam) { TF.Render.follow = null; shotCam = null; }
        else shotCam = { from: world.nextId, fire: true, wait: 0.6 };
      }
      else if (world && !paused) W.command(world, ME, c);
    }
    if (mp) { mp.last = performance.now(); mpFrame(dt, 12); }
    if (!world) { TF.Sound.update(null); if (frozen) TF.Render.frame(frozen, ME, 0.016, camMode); else if (!document.documentElement.classList.contains('front')) idleView(now); return; } /* Hauptmenue und Spielerwahl: kein Spielbild dahinter */ // Hangar im Einsatz: der laufende Einsatz bleibt eingefroren im Bild (kein Sprung zum Startplatz)
    if (paused) TF.Input.takeLook(); // Mausweg waehrend der Pause verwerfen
    hangarBtn.hidden = !(world && !paused && !endShown && screen.hidden && !TF.Render.follow && W.canRearm(world.players[ME])); // am Platz gelandet: Knopf Hangar
    if (!hangarBtn.hidden && TF.Hud.barTop && !(window.matchMedia('(pointer: coarse)').matches || params.get('touch') === '1')) { hangarBtn.style.left = '50%'; hangarBtn.style.transform = 'translateX(-50%)'; hangarBtn.style.textAlign = 'center'; hangarBtn.style.top = Math.max(60, TF.Hud.barTop - hangarBtn.offsetHeight - 10) + 'px'; } // unten mittig ueber den Instrumenten
    { const pm = world.players[ME]; cash.hidden = !me; cash.classList.toggle('ingame', screen.hidden && document.documentElement.classList.contains('touch')); // Desktop: gleiche Stelle und Groesse wie in den Menues // Name und Konto auch im Flug oben rechts
      if (me) cash.textContent = me.name + ' · ' + (pm && pm.money !== null ? W.fmt(Math.round(pm.money)) : W.fmt(account)); }
    if (!paused) {
      const ts = mp ? 1 : TF.Render.timeScale || 1; acc += dt; // Mehrspieler: keine Zeitlupe, sonst liefe die eigene Welt den anderen hinterher // Zeitlupe der Actionkamera (K): je Bild ein kleiner Schritt statt seltener grosser (ruckelfrei)
      const t0 = performance.now();
      while (acc >= DT) {
        const myIn = TF.Input.read(DT); if (invert) myIn.pitch = -myIn.pitch;
        if (mp) mp.keep = { throttle: myIn.throttle, raw: Object.assign({}, myIn.raw) }; // Mehrspieler: Schub und Fahrtasten gelten weiter, wenn ein Menue aufgeht
        steer(myIn, world.players[ME]);
        if (myIn.secondary) myIn[W.groupOf(world.players[ME].weapon) === 'mis' ? 'launch' : 'release'] = true; // rechte Maustaste: aktive Sekundaerwaffe
        if (shotCam && shotCam.fire) { const pw = world.players[ME]; myIn[W.groupOf(pw.weapon) === 'mis' ? 'launch' : 'release'] = true; shotCam.fire = false; } // K loest die aktive Waffe einmal aus
        { const fo = TF.Render.follow, ac = world.players[ME].ac; // Geschoss-Kamera: Autopilot haelt Hoehe und Fluegel waagerecht, solange man nicht steuert
          if (fo && !ac.onGround && !ac.crashed && Math.abs(myIn.pitch) < 0.05 && Math.abs(myIn.roll) < 0.05) {
            if (fo.alt === undefined) fo.alt = Math.max(ac.pos.y, TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z) + 150);
            const e = M.toEuler(ac.q);
            myIn.pitch = M.clamp((fo.alt - ac.pos.y) * 0.004 - ac.vel.y * 0.03, -0.6, 0.6); myIn.roll = M.clamp(e.roll * 2, -1, 1);
          } }
        W.step(world, { [ME]: myIn }, DT * ts);
        if (shotCam) { // neues eigenes Geschoss suchen und an die Kamera geben
          const s = world.shots.find((q) => q.id >= shotCam.from && q.owner === ME && SHOTCAM_KINDS[q.kind]);
          if (s) { TF.Render.follow = { id: s.id, kind: s.kind, pos: Object.assign({}, s.pos), vel: Object.assign({}, s.vel), hold: 0 }; shotCam = null; TF.Hud.say('Action cam · ' + SHOTCAM_KINDS[s.kind] + ' – K: back', 2.5, true); }
          else if ((shotCam.wait -= DT) <= 0) { shotCam = null; TF.Hud.say('Nothing released – no bomb or missile selected', 2); }
        }
        { const lb = TF.Input.lookBack(); if (TF.Render.follow && lb && !lastLB) TF.Render.follow = null; lastLB = lb; } // neues V beendet die Geschoss-Kamera; mit gehaltenem V und K folgt sie trotzdem der Rakete
        { const fo = TF.Render.follow; // Verfolgung: Geschoss weg = Einschlag, dann noch 3 s stehen bleiben
          if (fo) { const s = fo.hold ? null : world.shots.find((q) => q.id === fo.id);
            if (s) { fo.pos = Object.assign({}, s.pos); fo.vel = Object.assign({}, s.vel); const tg = s.target && world.targets.find((q) => q.id === s.target && q.alive); // Ziel fuer die Einschlag-Einstellung der Action cam
              fo.tgt = tg ? { x: tg.x, y: tg.y + W.TYPES[tg.type].h * 0.5, z: tg.z, r: W.TYPES[tg.type].r } : null; }
            else if ((fo.hold += DT) > 3) TF.Render.follow = null; } }
        acc -= DT; stepCoach(DT);
        for (const e of world.events) {
          if (e.type === 'message' && (!e.owner || e.owner === ME)) TF.Hud.say(e.text, 8);
          if (e.type === 'hit' && e.owner === ME) TF.Hud.hitAt = performance.now();
          if (e.type === 'spark' && e.owner === ME) TF.Hud.hitMark = performance.now();
          if (e.type === 'destroyed' && e.owner === ME) TF.Hud.pop(e.pos, e.name + ' destroyed' + (e.reward ? '  +' + W.fmt(e.reward) : ''), e.civil ? '#e8ecf5' : '#ffcf5a');
          if (coachSt && e.owner === ME && ((e.type === 'gun' && !e.turret) || e.type === 'release' || e.type === 'launch' || e.type === 'spark')) coachSt.fired = true;
          if (e.type === 'nolock' && e.owner === ME) TF.Hud.say(e.text || 'No target locked', 1.5);
          if (e.type === 'crash' && e.owner === ME) crashAt = world.time;
          sound(e);
        }
        TF.Render.handleEvents(world.events);
        world.events.length = 0;
      }
      perfAdd('sim', performance.now() - t0);
    }
    TF.Render.lookBack = TF.Input.lookBack();
    { const t1 = performance.now();
    TF.Render.frame(world, ME, paused && !mp ? 0 : dt, camMode);
    if (endShown) TF.Hud.blank(); else if (!params.get('nohud')) TF.Hud.draw(world, ME, camMode); // Testhilfe: &nohud=1
    perfAdd('draw', performance.now() - t1); }
    if (TF.Render.gfx.msg) { TF.Hud.say(TF.Render.gfx.msg, 4); TF.Render.gfx.msg = ''; } // Auto-Grafik hat heruntergeschaltet
    if (params.get('nohud')) document.documentElement.classList.add('nohud'); /* Testhilfe: auch Knoepfe und Konto ausblenden */
    const p = world.players[ME];
    { const inp = TF.Input.read(0), guided = W.MISSILES[p.misW] && W.count(p, p.misW) > 0 && !p.ac.onGround;
      TF.Sound.update(p, inp, guided && !TF.Render.follow && !!W.findLock(world, p, p.misW), paused || endShown);
      TF.Sound.seeker(!paused && !endShown && TF.Render.follow && TF.Hud.etaKind === 'missile' ? TF.Hud.eta : null, dt); // Action cam: Suchkopfton der Lenkwaffe
      if (p.service && !p.serviceDone && !paused) TF.Sound.play('service'); }
    if (p.money !== null && !params.get('debug') && Math.round(p.money) !== savedMoney) { savedMoney = account = Math.round(p.money); saveProfile(); } // Konto laufend sichern
    if (mp) return; // Mehrspieler: kein Abschluss; nach einem Absturz geht es am Platz weiter (mpRespawn)
    if (!endShown && p.ac.crashed && world.time - crashAt > 2.2) showEnd('Crashed', p.ac.crashed + '.', false);
    if (!endShown && world.mission.state === 'won') {
      if (world.mission.civil) showEnd('Mission complete – with civilian damage.', 'All main targets destroyed and landed.', true);
      else showEnd('Mission successful!', 'All main targets destroyed and landed safely.', true);
    }
  }
  // Hinter dem Bewaffnungsbildschirm: das Flugzeug steht auf der Bahn
  let idle = null;
  function idleView() {
    if (!idle) { idle = W.create({ seed: levelSeed, mission: world ? world.mission.id : missionOk() }); W.addPlayer(idle, ME, loadout); TF.Render.reset(); } // gleiche Insel wie der laufende Einsatz (Neubewaffnen am Boden)
    idle.players[ME].stations = loadout.stations; idle.players[ME].left = loadout.stations.map((t) => W.STORES[t].n);
    TF.Render.frame(idle, ME, 0.016, 'chase');
  }
  const origStart = startGame;
  startGame = function () { idle = null; frozen = null; origStart(); };

  // ---------- Testhilfen: ?debug=ground|fly|strafe|bomb, &cam=cockpit ----------
  { const found = players.find((q) => q.id === store.get('sandboxwar.player', '')) || players[0]; // aktiver Spieler; Testhilfen spielen mit einem Profil, das nicht gespeichert wird
    if (params.get('debug') || params.get('screen')) usePlayer(Object.assign(newPlayer(params.get('name') || 'Test pilot', 0, account, skills), { temp: true })); else if (found) usePlayer(found); }
    if ((params.get('screen') || params.get('debug')) && W.MODES[params.get('mode')]) { mode = params.get('mode'); economy = !!W.MODES[mode].money; } // Testhilfe &mode=soeldner
  const dbg = params.get('debug');
  if (params.get('cam') === 'cockpit' || params.get('cam') === 'down') camMode = params.get('cam');
  if (params.get('thr')) setTimeout(() => { if (world) { world.players[ME].ac.throttle = +params.get('thr'); world.players[ME].ac.boost = params.get('boost') ? 1 : 0; TF.Render.snapAnim = true; } }, 0); // Testhilfe: Schub setzen
  if (params.get('gear')) setTimeout(() => { if (!world) return; world.players[ME].ac.gear = params.get('gear') === '1'; TF.Render.snapAnim = true; }, 0); // Testhilfe: &gear=0
  if (params.get('keys')) setTimeout(() => { for (const c of params.get('keys').split(',')) window.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true })); }, 0); // Testhilfe &keys=KeyW,ShiftLeft: Tasten gedrueckt halten
  if (params.get('cam') === 'show') { TF.Render.show = +(params.get('yaw') || 0.8); TF.Render.showDist = +(params.get('dist') || 19); TF.Render.showUp = +(params.get('up') || 3.5); }
  if (dbg) {
    if (params.get('gun')) loadout.gunType = params.get('gun'); // Testhilfen: &gun=laser|dlaser|railgun, &bay=300, &w=carpet
    if (params.get('bay')) loadout.bay = +params.get('bay');
    { const dc = params.get('craft'); // Testhilfe &craft=heli|star|tank|ship|bike: Fahrzeug mit seiner Probebeladung (W.CRAFT[..].demo)
      if (W.CRAFT[dc] && dc !== 'jet') { loadout.craft = dc; loadout.gunType = W.gunFor(dc, loadout.gunType); loadout.stations = W.CRAFT[dc].demo.slice(); } }
    startGame();
    if (dbg === 'bomb' && params.get('w')) world.players[ME].weapon = params.get('w');
    const p = world.players[ME], ac = p.ac, T = world.targets.find((t) => t.type === (dbg === 'bomb' ? 'halle' : 'panzer'));
    const place = (d, h, v) => {
      ac.pos = { x: T.x, y: T.y + h, z: T.z + d }; ac.q = M.fromEuler(0, dbg === 'fly' ? 0 : -Math.atan2(h - 4, d), 0);
      ac.vel = M.mul(M.rot(ac.q, { x: 0, y: 0, z: -1 }), v); ac.onGround = false; ac.gear = false;
    };
    const run = (secs, inp) => { for (let i = 0; i < secs * 60; i++) { W.step(world, { [ME]: Object.assign({ pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }, inp) }, DT); TF.Render.handleEvents(world.events); world.events.length = 0; } };
    if (dbg === 'fly') { place(2600, 420, 130); if (params.get('booster')) { p.stations[2] = p.stations[5] = 'boost'; p.left[2] = p.left[5] = 1; p.boostMax = p.boost = 20; } }
    if (dbg === 'nukehud') { const s = TF.Terrain.SITES[0]; p.stations[3] = params.get('w') || 'hbomb'; p.left[3] = 1; p.weapon = p.stations[3]; ac.pos = { x: s.x, y: s.elev + (+params.get('h') || 1200), z: s.z + 2500 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -140 }; ac.onGround = false; ac.gear = false; run(0.1, {}); }
    if (dbg === 'crash') { ac.pos = { x: 600, y: TF.Terrain.heightAt(600, -400) + 60, z: -400 }; ac.q = M.fromEuler(0.4, -0.5, 0.3); ac.vel = M.mul(M.rot(ac.q, { x: 0, y: 0, z: -1 }), 120); ac.onGround = false; ac.gear = false;
      run(2, {}); for (let i = 0; i < (+params.get('t') || 4) * 30; i++) TF.Render.frame(world, ME, 1 / 30, camMode); }
    if (dbg === 'train' || dbg === 'base') { // Testbild: Zug am Bahnhof bzw. Militaerbasis von schraeg oben
      const tr = world.trains[0], c = world.targets.find((t) => t.id === tr.cars[+params.get('car') || 2]), b = world.base, tx = dbg === 'train' ? c.x : b.x, tz = dbg === 'train' ? c.z : b.z - 20, ty = TF.Terrain.heightAt(tx, tz), d = dbg === 'train' ? 75 : 330;
      ac.pos = { x: tx + d * 0.35, y: ty + d * 0.42, z: tz + d }; ac.q = M.fromEuler(Math.atan2(d * 0.35, d), -0.36, 0); ac.vel = { x: 0, y: 0, z: -1 }; ac.onGround = false; camMode = 'cockpit'; TF.Render.frame(world, ME, 1 / 30, camMode); }
    if (dbg === 'bridge') { const b = world.targets.filter((t) => t.type === 'bruecke')[+params.get('n') || 2]; if (b) { ac.pos = { x: b.x + 260, y: 110, z: b.z + 420 }; ac.q = M.fromEuler(0.55, -0.2, 0); ac.vel = { x: -55, y: -10, z: -95 }; ac.onGround = false; ac.gear = 0; } }
    if (params.get('at')) { const [ax, az] = params.get('at').split(',').map(Number); ac.pos.x = ax; ac.pos.z = az; ac.pos.y = TF.Terrain.heightAt(ax, az) + 1.5; } // Testhilfe &at=x,z: Fahrzeug dorthin stellen
    if (params.get('drive')) run(+params.get('drive'), { pitch: -1, roll: 0, yaw: 0, throttle: 1 }); // Testhilfe &drive=8: Bodenfahrzeug so viele Sekunden Vollgas fahren lassen
    if (dbg === 'town') { const s = TF.Terrain.SITES[2]; ac.pos = { x: s.x - 150, y: s.elev + 170, z: s.z + 900 }; ac.q = M.fromEuler(0, -0.12, 0); ac.vel = { x: 0, y: -10, z: -110 }; ac.onGround = false; ac.gear = false; }
    if (dbg === 'nuke') { const s = TF.Terrain.SITES[0]; p.stations[3] = params.get('w') || 'hbomb'; p.left[3] = 1; p.weapon = p.stations[3]; ac.pos = { x: s.x + 600 + (+params.get('dx') || 0), y: s.elev + (+params.get('alt') || 900), z: s.z + 5200 + (+params.get('dz') || 0) }; ac.q = M.fromEuler(0.1, 0, 0); ac.vel = { x: -13, y: 0, z: -130 }; ac.onGround = false; ac.gear = false;
      world.shots.push({ id: 9999, kind: 'nuke', sub: p.weapon, owner: ME, life: 99, pos: { x: s.x, y: s.elev + 40, z: s.z }, vel: { x: 0, y: -30, z: 0 } }); run(2.5, {}); TF.Render.frame(world, ME, 0.016, camMode); for (let i = 0; i < 30; i++) TF.Render.frame(world, ME, (+params.get('t') || 14) / 30, camMode); /* grosse Schritte: schont die CPU */ TF.Render.nukeFlash = 0; }
    if (dbg === 'service') { const A = TF.Terrain.AIRFIELD; ac.pos.x = A.x - 200; ac.pos.z = A.z + 200; p.hp = 35; p.fuel = 300; run(0.5, { throttle: 0, brake: true }); }
    if (dbg === 'flak') { const fl = world.targets.find((t) => t.type === 'flak'); ac.pos = { x: fl.x + 100, y: fl.y + 300, z: fl.z + 2300 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -130 }; ac.onGround = false; ac.gear = false; run(+params.get('t') || 9, {}); }
    if (dbg === 'strafe') { for (const t of world.targets) if (t.s !== undefined) t.speed = 0; place(950, 230, 130); run(+params.get('t') || 1.1, { fire: true }); }
    if (dbg === 'ord') { // Testbild: alle Geschossmodelle im Flug nebeneinander (zwei Reihen), von der Seite gesehen; &d= Abstand
      ac.pos.y += 60; ac.onGround = false; ac.q = M.fromEuler(0, 0, 0); camMode = 'cockpit';
      const d = +params.get('d') || 16, rows = [[['missile', 'aam'], ['missile', 'agm'], ['missile', 'arm'], ['rocket'], ['bomblet'], ['small']], [['bomb'], ['cluster'], ['nuke', 'abomb'], ['nuke', 'hbomb'], ['nuke', 'fbomb']]];
      rows.forEach((row, ri) => row.forEach(([kind, sub], i) => world.shots.push({ kind, sub, burn: 1, life: 99, target: null, owner: ME,
        pos: { x: ac.pos.x + (i - (row.length - 1) / 2) * d * 0.42, y: ac.pos.y + (ri ? -d * 0.2 : d * 0.16), z: ac.pos.z - d }, vel: kind === 'nuke' ? { x: 0, y: -20, z: 0 } : { x: 60, y: params.get('tilt') ? 20 : 0, z: params.get('tilt') ? -40 : 0 } })));
    }
    if (dbg === 'units') { // Testbild: alle Gegnertypen nebeneinander vor dem Cockpit
      ac.pos.y += 60; ac.onGround = false; ac.q = M.fromEuler(0, -0.05, 0); camMode = 'cockpit';
      const fw = M.rot(ac.q, { x: 0, y: 0, z: -1 }), rt = M.rot(ac.q, { x: 1, y: 0, z: 0 });
      const list = params.get('air') ? ['heli', 'jet'] : ['panzer', 'flak', 'lkw'];
      list.forEach((type, i) => {
        const t = world.targets.find((q) => q.type === type); if (!t) return;
        const d = 24, o = (i - (list.length - 1) / 2) * (params.get('air') ? 17 : 9.5);
        t.x = ac.pos.x + fw.x * d + rt.x * o; t.z = ac.pos.z + fw.z * d + rt.z * o; t.y = ac.pos.y + fw.y * d - 2.5 + (type === 'heli' || type === 'jet' ? 3 : 0);
        t.heading = 0.6; t.a = 2.2; t.orbit = null; t.patrol = null;
      });
      TF.Render.frame(world, ME, 1 / 30, camMode);
    }
    if (dbg === 'boom') { // Testbild: Explosion 450 m vor dem Flugzeug im Tiefflug, nach &t Sekunden
      ac.pos.y += 120; ac.onGround = false; ac.q = M.fromEuler(0, -0.2, 0);
      const fw = M.rot(ac.q, { x: 0, y: 0, z: -1 }), bx = ac.pos.x + fw.x * 450, bz = ac.pos.z + fw.z * 450;
      TF.Render.handleEvents([{ type: 'explosion', pos: { x: bx, y: TF.Terrain.surfaceAt(bx, bz), z: bz }, size: +(params.get('size') || 45) }]);
      for (let i = 0; i < (+params.get('t') || 1) * 30; i++) { TF.Render.frame(world, ME, 1 / 30, camMode); world.events.length = 0; } }
    if (dbg === 'bomb') { place(1500, 380, 130); ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -130 }; run(+params.get('pre') || 4.6, {}); run(0.9, { release: !params.get('norel') }); run(+params.get('t') || 4.2, {}); }
    paused = dbg !== 'ground' && params.get('run') !== '1';
    window.TFDebug = { world };
  } else if (params.get('screen') === 'menu') { me.name = 'Rusty'; me.stats = { sorties: 7, won: 2, kills: 41, earned: 0 }; me.missions = { strike: { won: 2, best: 312, diffs: ['mittel', 'schwer'], clean: true } }; showMenu(); // Testhilfen: ?screen=menu|players|newplayer|skills|loadout
  } else if (params.get('screen') === 'players') { players = TF.Art.PORTRAITS.slice(0, 3).map((P, k) => Object.assign(newPlayer(P.name, k * 2, 70000 + k * 12500, {}), { temp: true })); players[0] = me; showPlayers();
  } else if (params.get('screen') === 'newplayer') { showNewPlayer();
  } else if (params.get('screen') === 'mission' || params.get('screen') === 'fly') { showSetup();
  } else if (params.get('screen') === 'multi') { showMultiplayer(); // Testhilfe: ?screen=multi&name=Alice (&relay=ws://...)
  } else if (params.get('screen') === 'hangar') { showHangar();
  } else if (params.get('screen') === 'settings') { showMenu(); showSettings();
  } else if (params.get('screen') === 'skills') { skills = me.skills = { speed: 3, armor: 5, regen: 1, autoaim: 1 }; showSkills(showHangar); // Testhilfe: ?screen=skills
  } else if (params.get('screen') === 'loadout') { const dc = params.get('craft'); if (W.CRAFT[dc]) { loadout.craft = dc; loadout.gunType = W.gunFor(dc, loadout.gunType); loadout.stations = W.CRAFT[dc].demo.slice(); } showLoadout(null, null, params.get('step') === 'arms' ? 'arms' : undefined); } else showMenu(); // Testhilfe: ?screen=loadout, &step=arms: gleich die Waffenauswahl
  TF.Main = { get world() { return world; }, get paused() { return paused; }, get aim() { return aim; }, get mp() { return mp; }, ME }; // Testhilfe: Zugriff auf die laufende Welt
  // New version on the server: reload in the main menu only (js/update.js; nothing happens from file:// or a local server)
  if (TF.watchUpdates) TF.watchUpdates(() => !world && !mp && !screen.hidden && !!screen.querySelector('.panel.main') && setov.hidden);
  requestAnimationFrame(frame);
  if (params.get('pause') && params.get('debug')) setTimeout(() => { if (!paused) togglePause(); }, 1500); // Testhilfe: Pausenmenue zeigen
  if (params.get('hangar') && params.get('debug')) setTimeout(() => { if (world) { paused = true; showHangar(world); } }, +params.get('hangar')); // Testhilfe: Hangar im Einsatz oeffnen
  if (params.get('shotcam') && params.get('debug')) setTimeout(() => TF.Input.push('shotcamM'), +params.get('shotcam')); // Testhilfe: Rakete mit Actionkamera nach n ms
})();
