// Tiefflug – Ablauf: Bewaffnungsbildschirm, Spielschleife, Ende
(function () {
  'use strict';
  const TF = window.TF, W = TF.World, M = TF.M;
  const ME = 'local';                 // eigene Spielerkennung (im Mehrspielermodus die Peer-Kennung)
  const DT = 1 / 60;
  const screen = document.getElementById('screen');
  const params = new URLSearchParams(location.search);
  let world = null, loadout = JSON.parse(JSON.stringify(W.DEFAULT_LOADOUT));
  // Konto und Geldoption bleiben im Browser gespeichert
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* privates Fenster */ } } };
  let account = +store.get('tiefflug.money', W.MONEY.start), mode = store.get('tiefflug.mode', 'karriere'), economy = false, savedMoney = null;
  if (!W.MODES[mode]) mode = 'karriere';
  economy = !!W.MODES[mode].money;
  if (!isFinite(account)) account = W.MONEY.start;
  loadout.fuel = 1;
  let camMode = 'chase', paused = false, acc = 0, last = 0, endShown = false, crashAt = 0;

  document.body.insertAdjacentHTML('beforeend', TF.Art.DEFS);
  TF.Terrain.init(7);
  TF.Render.init(document.getElementById('view'));
  TF.Hud.init(document.getElementById('hud'));
  if (params.get('touch') === '1' || (params.get('touch') !== '0' && window.matchMedia('(pointer: coarse)').matches)) TF.Input.setupTouch(document.getElementById('touch'));
  else TF.Input.setupButtons(document.getElementById('touch'));
  window.addEventListener('resize', () => { TF.Render.resize(); TF.Hud.resize(); });

  // ---------- Steuerung (Startbildschirm, Pause und Hilfe mit H) ----------
  const controlsHtml = () => (TF.Input.touch
    ? '<b>Linker Knüppel</b> nach unten ziehen = steigen, seitlich = rollen · <b>Schubregler</b> rechts<br>' +
      '<b>Kanone</b> / <b>Abwurf</b> feuern · <b>Waffe</b> wechselt · <b>Fahrw.</b>, <b>Klappen</b>, <b>Bremse</b>, <b>Sicht</b>, <b>Pause</b> oben rechts<br>' +
      'Zum Start: Schub ganz hoch, bei etwa 230 km/h Knüppel nach unten ziehen.'
    : '<b>W / S</b> Schub · <b>Pfeil runter / hoch</b> ziehen / drücken · <b>Pfeil links / rechts</b> rollen · <b>A / D</b> Seitenruder<br>' +
      '<b>Leertaste</b> Kanone · <b>Enter</b> oder <b>B</b> Bombe / Rakete · <b>V</b> Waffe wechseln<br>' +
      '<b>G</b> Fahrwerk · <b>F</b> Klappen · <b>X</b> Bremse · <b>C</b> Sicht · <b>M</b> Ton<br>' +
      '<b>H</b> oder <b>F1</b> diese Hilfe · <b>P</b> / <b>Esc</b> Pause · <b>R</b> Neustart<br>' +
      'Zum Start: W halten bis 100 % Schub, bei etwa 230 km/h Pfeil runter.');

  // ---------- Bewaffnungsbildschirm ----------
  function showLoadout() {
    TF.Input.active = false;
    let sel = 1; // gewaehlte Station
    const render = () => {
      const mass = W.loadoutMass(loadout), cost = W.loadoutCost(loadout), rest = account - cost, G = W.MONEY, price = (n) => (economy ? ' · ' + W.fmt(n) : '');
      screen.innerHTML = `<div class="panel">
        <h1>Tiefflug</h1>
        <p class="brief"><b>Auftrag:</b> Eine Kolonne aus Panzern und Lastwagen rollt auf das Depot im Norden der Insel zu.
        Zerstöre alle Panzer, die drei Depothallen und die zwei Treibstofftanks. Kehre danach zum Flugplatz zurück und lande.
        Hubschrauber, zwei Jagdflugzeuge, Panzer und radargeführte Flakpanzer schießen zurück. Treibstoff und Zustand sind begrenzt:
        Auf dem gelb markierten Vorfeld vor den Hallen wird repariert, getankt und aufmunitioniert, sobald das Flugzeug dort steht.
        Die Stadt im Westen und der Hafenort im Osten sind zivil und keine Ziele.</p>
        <h2>Spielmodus</h2>
        <div class="bank ${economy && rest < 0 ? 'bad' : ''}">
          <div class="diff">${Object.keys(W.MODES).map((k) => `<button data-e="${k}" class="st ${mode === k ? 'sel' : ''}">${W.MODES[k].name}</button>`).join('')}</div>
          <small class="modeinfo">${W.MODES[mode].info}</small>
          ${economy ? `<div class="sum"><span>Konto <b>${W.fmt(account)}</b></span><span>Einkauf <b>${W.fmt(-cost)}</b></span><span>Rest <b>${W.fmt(rest)}</b></span></div>
          <small>Waffen, Munition, Treibstoff und Wartung kosten Geld. Zerstörte militärische Ziele bringen Prämien (Lastwagen ${W.fmt(G.reward.lkw)} bis Jagdflugzeug ${W.fmt(G.reward.jet)}), der erfüllte Auftrag ${W.fmt(G.won)}. Jedes zerstörte zivile Gebäude kostet ${W.fmt(G.civil)}. Gekauftes wird nicht erstattet.
          ${account < 12000 ? '<button id="reset" class="st">Neues Konto (' + W.fmt(G.start) + ')</button>' : ''}</small>` : ''}
        </div>
        <h2>Bewaffnung <small>– Station wählen, dann unten die Waffe dafür aussuchen</small></h2>
        <div class="hangar">${TF.Art.plane(loadout.stations, sel)}</div>
        <div class="stations">${loadout.stations.map((s, i) => `<button data-i="${i}" class="st ${s} ${i === sel ? 'active' : ''}">${TF.Art.store(s)}<small>${W.TIPS.includes(i) ? 'Flügelspitze' : 'Station ' + i}</small>${W.STORES[s].name}</button>`).join('')}</div>
        <h2>${W.TIPS.includes(sel) ? 'Flügelspitze ' + (sel ? 'rechts' : 'links') : 'Station ' + sel} bestücken mit</h2>
        <div class="palette">${W.allowed(sel).map((t) => { const S = W.STORES[t]; return `<button data-t="${t}" class="st ${t} ${loadout.stations[sel] === t ? 'sel' : ''}">${TF.Art.store(t)}<b>${S.name}</b><small>${S.info}${t === 'none' ? '' : ' · ' + (S.rack + S.unit * S.n) + ' kg'}${t === 'none' ? '' : price(G.stores[t])}</small></button>`; }).join('')}</div>
        <button id="gun" class="st gun">${TF.Art.gun(loadout.gunFull)}<span>${loadout.gunFull ? 'Kanone: volle Munition (' + W.GUN.full + ')' : 'Kanone: halbe Munition (' + W.GUN.full / 2 + ')'}${price((loadout.gunFull ? 1 : 0.5) * W.GUN.full * G.round)}</span></button>
        <h2>Treibstoff</h2>
        <div class="diff">${[0.5, 0.75, 1].map((f) => `<button data-f="${f}" class="st ${loadout.fuel === f ? 'sel' : ''}">${f * 100} % · ${(TF.Flight.P.fuelMax * f).toFixed(0)} kg${price(TF.Flight.P.fuelMax * f * G.fuel)}</button>`).join('')}</div>
        <h2>Schwierigkeit</h2>
        <div class="diff">${['leicht', 'mittel', 'schwer', 'aus'].map((d) => `<button data-d="${d}" class="st ${loadout.difficulty === d ? 'sel' : ''}">${W.DIFFICULTY[d].name}</button>`).join('')}</div>
        <p class="mass">Zuladung mit Treibstoff ${mass.toFixed(0)} kg · Startmasse ${(TF.Flight.P.emptyMass + mass).toFixed(0)} kg</p>
        <button id="snd" class="st snd">${TF.Sound.on ? 'Ton: an' : 'Ton: aus'}</button>
        <button id="go" class="go" ${economy && rest < 0 ? 'disabled' : ''}>${economy && rest < 0 ? 'Zu teuer – es fehlen ' + W.fmt(-rest) : 'Start'}</button>
        <details ${TF.Input.touch ? '' : 'open'}><summary>Steuerung</summary>
        <p class="keys">${controlsHtml()}</p></details>
      </div>`;
      screen.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
        sel = +b.dataset.i; render();
      }));
      screen.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { loadout.difficulty = b.dataset.d; render(); }));
      screen.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { loadout.stations[sel] = b.dataset.t; render(); }));
      screen.querySelector('#gun').addEventListener('click', () => { loadout.gunFull = !loadout.gunFull; render(); });
      screen.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { loadout.fuel = +b.dataset.f; render(); }));
      screen.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.e; economy = !!W.MODES[mode].money; store.set('tiefflug.mode', mode); render(); }));
      const rs = screen.querySelector('#reset'); if (rs) rs.addEventListener('click', () => { account = G.start; store.set('tiefflug.money', account); render(); });
      screen.querySelector('#snd').addEventListener('click', () => { TF.Sound.start(); TF.Sound.toggle(); TF.Sound.play('click'); render(); });
      screen.querySelector('#go').addEventListener('click', startGame);
    };
    screen.hidden = false; render();
  }

  function startGame() {
    world = W.create({ seed: 7, difficulty: loadout.difficulty });
    TF.Sound.start(); TF.Sound.play('click');
    W.addPlayer(world, ME, Object.assign({}, loadout, { infinite: !!W.MODES[mode].infinite, money: !economy ? undefined : params.get('debug') ? W.MONEY.start : account }));
    savedMoney = null;
    TF.Render.reset(); TF.Input.reset(); TF.Input.active = true;
    screen.hidden = true; screen.innerHTML = '';
    paused = false; endShown = false; crashAt = 0; acc = 0;
    TF.Hud.say('Schub geben und nach Norden starten', 6);
  }

  function showEnd(title, textLine) {
    endShown = true; TF.Input.active = false;
    const p = world.players[ME];
    screen.innerHTML = `<div class="panel small"><h1>${title}</h1><p>${textLine}</p><p>Zerstörte militärische Ziele: ${p.kills}<br>Zerstörte zivile Gebäude: ${world.mission.civil}</p>
      ${p.money === null ? '' : `<p>Ausgaben: ${W.fmt(-p.spent)}<br>Prämien: +${W.fmt(p.earned)}<br>Abzüge: ${W.fmt(-p.fines)}<br><b>Konto: ${W.fmt(p.money)}</b></p>`}
      <button id="again" class="go">Neuer Einsatz</button></div>`;
    screen.hidden = false;
    screen.querySelector('#again').addEventListener('click', showLoadout);
  }
  function togglePause() {
    if (!world || endShown) return;
    paused = !paused;
    if (paused) {
      screen.innerHTML = '<div class="panel small wide"><h1>Pause</h1><h2>Steuerung</h2><p class="keys help">' + controlsHtml() + '</p><button id="cont" class="go">Weiter</button> <button id="quit" class="st">Abbrechen</button></div>';
      screen.hidden = false;
      screen.querySelector('#cont').addEventListener('click', togglePause);
      screen.querySelector('#quit').addEventListener('click', () => { paused = false; world = null; showLoadout(); });
    } else { screen.hidden = true; screen.innerHTML = ''; }
  }

  // ---------- Ton zu den Ereignissen der Simulation ----------
  function sound(e) {
    const S = TF.Sound, me = world.players[ME], mine = e.owner === ME;
    const dist = e.pos ? Math.hypot(e.pos.x - me.ac.pos.x, e.pos.y - me.ac.pos.y, e.pos.z - me.ac.pos.z) : 0;
    if (e.type === 'explosion') S.explosion(dist, e.size);
    else if (e.type === 'destroyed') S.explosion(dist, e.big ? 40 : 22);
    else if (e.type === 'nuke') S.nuke(dist);
    else if (e.type === 'burst') S.play('flak', dist);
    else if (e.type === 'spark' || e.type === 'puff') S.play(e.type, dist);
    else if (e.type === 'hit' && mine) S.play('hit');
    else if (e.type === 'crash' && mine) S.play('crash');
    else if (e.type === 'release' && mine) {
      S.play('release');
      const hit = W.predictBomb(me.ac, e.store); // Fallzeit fuer das Pfeifen
      if (hit) S.bombFall(hit.time, !!W.NUKES[e.store]);
    }
    else if (e.type === 'launch' && mine) S.play(e.missile ? 'missile' : 'rocket');
    else if (e.type === 'nolock' && mine) S.play('nolock');
    else if (e.type === 'message' && mine && /zerstört: \+/.test(e.text)) S.play('reward');
    else if (e.type === 'message' && mine && /Ziviles Gebäude/.test(e.text)) S.play('fine');
    else if (e.type === 'message' && /Einsatz erfolgreich/.test(e.text)) S.play('won');
  }

  // ---------- Schleife ----------
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000 || 0, 0.1); last = now;
    for (const c of TF.Input.takeCommands()) {
      if (c === 'pause' || c === 'help') togglePause();
      else if (c === 'sound') TF.Hud.say(TF.Sound.toggle() ? 'Ton an' : 'Ton aus', 1.5);
      else if (world && !paused && ['gear', 'flaps', 'weapon'].includes(c)) { TF.Sound.play(c); W.command(world, ME, c); }
      else if (c === 'restart') { if (world) showLoadout(); }
      else if (c === 'camera') camMode = camMode === 'chase' ? 'cockpit' : 'chase';
      else if (world && !paused) W.command(world, ME, c);
    }
    if (!world) { TF.Sound.update(null); idleView(now); return; }
    if (!paused) {
      acc += dt;
      while (acc >= DT) {
        W.step(world, { [ME]: TF.Input.read(DT) }, DT);
        acc -= DT;
        for (const e of world.events) {
          if (e.type === 'message' && (!e.owner || e.owner === ME)) TF.Hud.say(e.text, 8);
          if (e.type === 'hit' && e.owner === ME) TF.Hud.hitAt = performance.now();
          if (e.type === 'nolock' && e.owner === ME) TF.Hud.say('Kein Ziel erfasst', 1.5);
          if (e.type === 'crash' && e.owner === ME) crashAt = world.time;
          sound(e);
        }
        TF.Render.handleEvents(world.events);
        world.events.length = 0;
      }
    }
    TF.Render.frame(world, ME, paused ? 0 : dt, camMode);
    TF.Hud.draw(world, ME, camMode);
    const p = world.players[ME];
    { const inp = TF.Input.read(0), guided = W.MISSILES[p.weapon] && W.count(p, p.weapon) > 0 && !p.ac.onGround;
      TF.Sound.update(p, inp, guided && !!W.findLock(world, p, p.weapon), paused || endShown);
      if (p.service && !p.serviceDone && !paused) TF.Sound.play('service'); }
    if (p.money !== null && !params.get('debug') && Math.round(p.money) !== savedMoney) { savedMoney = account = Math.round(p.money); store.set('tiefflug.money', account); } // Konto laufend sichern
    if (!endShown && p.ac.crashed && world.time - crashAt > 2.2) showEnd('Abgestürzt', p.ac.crashed + '.');
    if (!endShown && world.mission.state === 'won') {
      if (world.mission.civil) showEnd('Auftrag erfüllt – mit zivilen Schäden', 'Alle Hauptziele zerstört und gelandet, aber zivile Gebäude wurden getroffen.');
      else showEnd('Einsatz erfolgreich', 'Alle Hauptziele zerstört und sicher gelandet.');
    }
  }
  // Hinter dem Bewaffnungsbildschirm: das Flugzeug steht auf der Bahn
  let idle = null;
  function idleView() {
    if (!idle) { idle = W.create({ seed: 7 }); W.addPlayer(idle, ME, loadout); TF.Render.reset(); }
    idle.players[ME].stations = loadout.stations; idle.players[ME].left = loadout.stations.map((t) => W.STORES[t].n);
    TF.Render.frame(idle, ME, 0.016, 'chase');
  }
  const origStart = startGame;
  startGame = function () { idle = null; origStart(); };

  // ---------- Testhilfen: ?debug=ground|fly|strafe|bomb, &cam=cockpit ----------
  const dbg = params.get('debug');
  if (params.get('cam') === 'cockpit') camMode = 'cockpit';
  if (dbg) {
    startGame();
    const p = world.players[ME], ac = p.ac, T = world.targets.find((t) => t.type === (dbg === 'bomb' ? 'halle' : 'panzer'));
    const place = (d, h, v) => {
      ac.pos = { x: T.x, y: T.y + h, z: T.z + d }; ac.q = M.fromEuler(0, dbg === 'fly' ? 0 : -Math.atan2(h - 4, d), 0);
      ac.vel = M.mul(M.rot(ac.q, { x: 0, y: 0, z: -1 }), v); ac.onGround = false; ac.gear = false;
    };
    const run = (secs, inp) => { for (let i = 0; i < secs * 60; i++) { W.step(world, { [ME]: Object.assign({ pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }, inp) }, DT); TF.Render.handleEvents(world.events); world.events.length = 0; } };
    if (dbg === 'fly') place(2600, 420, 130);
    if (dbg === 'nukehud') { const s = TF.Terrain.SITES[0]; p.stations[3] = params.get('w') || 'hbomb'; p.left[3] = 1; p.weapon = p.stations[3]; ac.pos = { x: s.x, y: s.elev + (+params.get('h') || 1200), z: s.z + 2500 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -140 }; ac.onGround = false; ac.gear = false; run(0.1, {}); }
    if (dbg === 'crash') { ac.pos = { x: 600, y: TF.Terrain.heightAt(600, -400) + 60, z: -400 }; ac.q = M.fromEuler(0.4, -0.5, 0.3); ac.vel = M.mul(M.rot(ac.q, { x: 0, y: 0, z: -1 }), 120); ac.onGround = false; ac.gear = false;
      run(2, {}); for (let i = 0; i < (+params.get('t') || 4) * 30; i++) TF.Render.frame(world, ME, 1 / 30, camMode); }
    if (dbg === 'town') { const s = TF.Terrain.SITES[2]; ac.pos = { x: s.x - 150, y: s.elev + 170, z: s.z + 900 }; ac.q = M.fromEuler(0, -0.12, 0); ac.vel = { x: 0, y: -10, z: -110 }; ac.onGround = false; ac.gear = false; }
    if (dbg === 'nuke') { const s = TF.Terrain.SITES[0]; p.stations[3] = params.get('w') || 'hbomb'; p.left[3] = 1; p.weapon = p.stations[3]; ac.pos = { x: s.x + 600, y: s.elev + 900, z: s.z + 5200 }; ac.q = M.fromEuler(0.1, 0, 0); ac.vel = { x: -13, y: 0, z: -130 }; ac.onGround = false; ac.gear = false;
      world.shots.push({ id: 9999, kind: 'nuke', sub: p.weapon, owner: ME, life: 99, pos: { x: s.x, y: s.elev + 40, z: s.z }, vel: { x: 0, y: -30, z: 0 } }); run(2.5, {}); TF.Render.frame(world, ME, 0.016, camMode); for (let i = 0; i < (+params.get('t') || 14) * 30; i++) TF.Render.frame(world, ME, 1 / 30, camMode); TF.Render.nukeFlash = 0; }
    if (dbg === 'service') { const A = TF.Terrain.AIRFIELD; ac.pos.x = A.x - 200; ac.pos.z = A.z + 200; p.hp = 35; p.fuel = 300; run(0.5, { throttle: 0, brake: true }); }
    if (dbg === 'flak') { const fl = world.targets.find((t) => t.type === 'flak'); ac.pos = { x: fl.x + 100, y: fl.y + 300, z: fl.z + 2300 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -130 }; ac.onGround = false; ac.gear = false; run(+params.get('t') || 9, {}); }
    if (dbg === 'strafe') { for (const t of world.targets) if (t.s !== undefined) t.speed = 0; place(950, 230, 130); run(+params.get('t') || 1.1, { fire: true }); }
    if (dbg === 'bomb') { place(1500, 380, 130); ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -130 }; run(4.6, {}); run(0.9, { release: true }); run(+params.get('t') || 4.2, {}); }
    paused = dbg !== 'ground' && params.get('run') !== '1';
    window.TFDebug = { world };
  } else showLoadout();
  requestAnimationFrame(frame);
})();
