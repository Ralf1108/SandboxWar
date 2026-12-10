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
  const favKeys = ['craft', 'stations', 'gunType', 'gunFull', 'bay', 'fuel', 'shipGuns'];
  // Zuletzt geflogene Bewaffnung merken und beim naechsten Start wieder laden
  const saveLast = () => { try { const l = {}; for (const k of favKeys) if (loadout[k] !== undefined) l[k] = loadout[k]; localStorage.setItem('tiefflug.lastLoadout', JSON.stringify(l)); } catch (e) { /* privater Modus */ } };
  try {
    const l = JSON.parse(localStorage.getItem('tiefflug.lastLoadout') || 'null');
    if (l && Array.isArray(l.stations) && l.stations.length === loadout.stations.length && l.stations.every((t, i) => W.allowed(i).includes(t))) {
      for (const k of favKeys) if (l[k] !== undefined) loadout[k] = l[k];
      if (!W.GUNS[loadout.gunType]) delete loadout.gunType;
    }
  } catch (e) { /* kaputter Eintrag: Standard behalten */ }
  const loadFavs = () => { try { const f = JSON.parse(localStorage.getItem('tiefflug.favs') || '[]'); return Array.isArray(f) ? f : []; } catch (e) { return []; } };
  const saveFavs = (f) => { try { localStorage.setItem('tiefflug.favs', JSON.stringify(f)); } catch (e) { /* privater Modus */ } };
  // Konto und Geldoption bleiben im Browser gespeichert
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* privates Fenster */ } } };
  { const d0 = store.get('tiefflug.diff', 'mittel'); loadout.difficulty = d0 === 'aus' ? 'gott' : W.DIFFICULTY[d0] ? d0 : 'mittel'; }
  let lastLB = false, shotCam = null; // K gedrueckt: wartet auf das ausgeloeste Geschoss
  const SHOTCAM_KINDS = { bomb: 'Bomben', cluster: 'Bomben', nuke: 'Bomben', small: 'Bomben', rocket: 'Raketen', missile: 'Raketen' };
  let account = +store.get('tiefflug.money', W.MONEY.start), mode = store.get('tiefflug.mode', 'karriere'), economy = false, savedMoney = null;
  if (!W.MODES[mode]) mode = 'karriere';
  economy = !!W.MODES[mode].money;
  if (!isFinite(account)) account = W.MONEY.start;
  if (![0.5, 0.75, 1].includes(loadout.fuel)) loadout.fuel = 1; // sonst gilt die gemerkte Tankfuellung
  let camMode = 'chase', paused = false, acc = 0, last = 0, endShown = false, crashAt = 0;

  document.body.insertAdjacentHTML('beforeend', TF.Art.DEFS);
  TF.Terrain.init(7);
  TF.Render.init(document.getElementById('view'));
  TF.Hud.init(document.getElementById('hud'));
  if (params.get('touch') === '1' || (params.get('touch') !== '0' && window.matchMedia('(pointer: coarse)').matches)) TF.Input.setupTouch(document.getElementById('touch'));
  else TF.Input.setupButtons(document.getElementById('touch'));
  window.addEventListener('resize', () => { TF.Render.resize(); TF.Hud.resize(); });

  // ---------- Steuerung (Startbildschirm, Pause und Hilfe mit H) ----------
  // Jede Taste auf einer eigenen Zeile: links die Taste, rechts was sie tut
  const keyRows = (rows) => '<div class="ktab">' + rows.map(([k, t]) => '<b>' + k + '</b><span>' + t + '</span>').join('') + '</div>';
  const controlsHtml = () => (TF.Input.touch
    ? keyRows([
        ['Linker Knüppel', 'nach unten ziehen = steigen, seitlich = rollen'], ['Schubregler', 'rechts: Schub'],
        ['Kanone', 'Hauptwaffe feuern'], ['Bombe', 'gewählte Bombe abwerfen'], ['Rakete', 'gewählte Rakete feuern'], ['Bombe (oben)', 'nächste Bombe'], ['Rakete (oben)', 'nächste Rakete'],
        ['Klappen', 'Landeklappen'], ['Bremse', 'Luftbremse (halten)'], ['Boost', 'Schubdüse zünden (halten)'],
        ['Sicht', 'außen / Cockpit / nach unten / nach hinten'], ['Zurück', 'nach hinten schauen (halten)'], ['Kamera', 'Bombe/Rakete auslösen, Kamera folgt'], ['Aufrichten', 'nach Zusammenstoß (freies Spiel, Unverwundbar)'],
        ['Ton', 'an / aus'], ['Hilfe / Pause / Neu', 'oben rechts']]) +
      '<p class="kstart">Zum Start: Schub ganz hoch, bei etwa 230 km/h Knüppel nach unten ziehen.</p>'
    : keyRows([
        ['W / S', 'Schub mehr / weniger'], ['Pfeil runter / hoch', 'ziehen / drücken'], ['Pfeil links / rechts', 'rollen'], ['A / D', 'Seitenruder'],
        ['Leertaste', 'Hauptwaffe feuern'], ['B (oder Enter)', 'Bombe abwerfen'], ['N', 'nächste Bombe (auch Bombenteppich)'], ['M', 'Rakete feuern (Sidewinder, Maverick, HARM, Raketen)'], [',', 'nächste Rakete'],
        ['F', 'Landeklappen'], ['X', 'Luftbremse (halten)'], ['Umschalt', 'Schubdüse / Booster (halten)'], ['C', 'Sicht: außen / Cockpit / nach unten / nach hinten'], ['V', 'nach hinten schauen (halten)'], ['K', 'Bombe/Rakete auslösen, Kamera folgt (nochmal K: zurück)'],
        ['U', 'Aufrichten (freies Spiel, Unverwundbar)'], ['Maus', 'Flugzeug folgt dem Zeiger; Hubschrauber und Panzerturm drehen zum Zeiger; Schiff: Kamera'], ['Maustasten', 'links Hauptwaffe, rechts Rakete, Mitte Bombe'], ['Waffenfeld', 'Klick oder Tipp auf ein Waffenfeld unten feuert diese Waffe'], ['O', 'Maussteuerung an / aus (Klick ins Spiel fängt die Maus, Esc gibt sie frei)'], ['Panzer', 'W/S oder Pfeil hoch/runter fahren, A/D Wanne drehen, Maus oder Q/E Turm, Maus oder Bild auf/ab Rohr'], ['T', 'Ton an / aus'], ['H oder F1', 'diese Hilfe'], ['P / Esc', 'Pause'], ['R', 'Neustart']]) +
      '<p class="kstart">Zum Start: W halten bis 100 % Schub, bei etwa 230 km/h Pfeil runter.</p>');

  // ---------- Startmenue: Spielmodus, Schwierigkeit, Ton (spaeter ueber "Einstellungen" erreichbar) ----------
  function showMenu() {
    TF.Input.active = false; world = null;
    const render = () => {
      screen.innerHTML = `<div class="panel menu">
        <h1>Sandbox War</h1>
        <p class="brief">Eine Insel, fünf Fahrzeuge, viel zu viele Waffen: Flugzeug, Hubschrauber, Panzer, Sternenjäger oder Schlachtkreuzer wählen, ausrüsten und Sachen kaputt machen.</p>
        <h2>Spielmodus</h2>
        <div class="diff">${Object.keys(W.MODES).map((k) => `<button data-e="${k}" class="st ${mode === k ? 'sel' : ''}">${W.MODES[k].name}</button>`).join('')}</div>
        <small class="modeinfo">${W.MODES[mode].info}</small>
        <h2>Schwierigkeit</h2>
        <div class="diff">${['leicht', 'mittel', 'schwer', 'gott'].map((d) => `<button data-d="${d}" class="st ${loadout.difficulty === d ? 'sel' : ''}">${W.DIFFICULTY[d].name}</button>`).join('')}</div>
        <h2>Ton</h2>
        <div class="diff two"><button data-s="1" class="st ${TF.Sound.on ? 'sel' : ''}">An</button><button data-s="0" class="st ${TF.Sound.on ? '' : 'sel'}">Aus</button></div>
        <button id="go" class="go">Weiter zur Bewaffnung</button>
      </div>`;
      screen.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.e; economy = !!W.MODES[mode].money; store.set('tiefflug.mode', mode); render(); }));
      screen.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { loadout.difficulty = b.dataset.d; store.set('tiefflug.diff', loadout.difficulty); render(); }));
      screen.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { TF.Sound.start(); TF.Sound.set(b.dataset.s === '1'); TF.Sound.play('click'); render(); }));
      screen.querySelector('#go').addEventListener('click', () => { TF.Sound.start(); showLoadout(); });
    };
    screen.hidden = false; render();
  }

  // Favoritenmenue: Knopf oben rechts im Flugzeugbild (Handy quer: im Kopf), Liste zum Laden, "Neu" mit Namensfeld
  const favMenu = (favOpen, favNew) => `<div class="favwrap"><button class="st favbtn" data-favtoggle>★ Favoriten</button>${favOpen ? `<div class="favmenu">
      ${loadFavs().map((f, i) => `<div class="favrow"><button data-fav="${i}" class="st">${f.name.replace(/[<>&"]/g, '')}</button><button data-del="${i}" class="st del" title="löschen">×</button></div>`).join('') || '<p class="none">Noch keine Favoriten</p>'}
      ${favNew ? `<div class="favrow"><input id="favname" maxlength="18" placeholder="Name" value="Setup ${loadFavs().length + 1}"><button id="favsave" class="st sel">Speichern</button></div>` : '<button id="favnew" class="st">+ Neu: aktuelle Bewaffnung speichern</button>'}
    </div>` : ''}</div>`;

  // ---------- Bewaffnungsbildschirm: alles auf einer Seite. result = Ergebnis des letzten Einsatzes ----------
  const turretGrid = () => { // 12 Tuerme: oben und unten je vorn, Mitte, hinten, links und rechts; Klick wechselt die Waffe
    const g = W.shipGunsOf(loadout), nm = (k) => (k === 'none' ? 'leer' : W.GUNS[k].short), pos = ['vorn l', 'vorn r', 'Mitte l', 'Mitte r', 'hinten l', 'hinten r'];
    const row = (from, title) => `<div class="turrets"><span>${title}</span>${pos.map((p, j) => `<button data-tu="${from + j}" class="st ${g[from + j]}"><small>${p}</small><b>${nm(g[from + j])}</b></button>`).join('')}</div>`;
    return row(0, 'oben') + row(6, 'unten') + `<div class="turrets all"><span>alle</span>${['none'].concat(W.SHIP_GUNS).map((k) => `<button data-tall="${k}" class="st">${nm(k)}</button>`).join('')}</div>`;
  };
  function showLoadout(result, keep) { // keep: laufende Welt (Neubewaffnen am Boden), sonst neuer Flug
    TF.Input.active = false; world = null; toggleHint(false);
    const kp = keep && keep.players[ME]; if (kp && kp.money !== null) account = kp.money;
    let sel = loadout.craft === 'ship' ? 3 : loadout.craft === 'tank' ? 2 : W.noBay(loadout.craft) ? 2 : 1, favOpen = false, favNew = false; // gewaehlte Station, Favoritenmenue
    const setCraft = (c) => { // Fluggeraet wechseln: Lasten, die es nicht tragen kann, fallen weg
      loadout.craft = W.craftOf(c); loadout.gunType = W.gunFor(loadout.craft, loadout.gunType);
      loadout.stations = loadout.stations.map((t, i) => (W.allowed(i, loadout.craft).includes(t) ? t : 'none'));
      if (W.allowed(sel, loadout.craft).length < 2) sel = Math.max(0, loadout.stations.findIndex((_, i) => W.allowed(i, loadout.craft).length > 1));
    };
    const render = () => {
      const mass = W.loadoutMass(loadout), cost = W.loadoutCost(loadout) - (kp ? W.fuelCap(loadout.stations) * (loadout.fuel === undefined ? 1 : loadout.fuel) * W.MONEY.fuel : 0) /* Neubewaffnen: Tanken extra */, rest = account - cost, G = W.MONEY, price = (n) => (economy ? W.fmt(n) : '');
      const S0 = W.STORES;
      screen.innerHTML = `<div class="panel loadout">
        <div class="head"><h1>Bewaffnung</h1><span class="tag">${W.MODES[mode].name} · ${W.DIFFICULTY[loadout.difficulty].name}</span><span class="headfav">${favMenu(favOpen, favNew)}</span><button id="menu" class="st">Einstellungen</button></div>
        ${result ? `<div class="result ${result.good ? 'good' : 'bad'}"><b>${result.title}</b> ${result.text}</div>` : ''}
        ${kp ? `<div class="result good"><b>Auf dem Flugplatz:</b> neue Bewaffnung wird voll aufgeladen. Zustand ${Math.round(kp.hp)} % <button id="repair" class="st" ${kp.hp >= 100 ? 'disabled' : ''}>Reparieren${economy && kp.hp < 100 ? ' · ' + W.fmt(W.repairCost(kp)) : ''}</button> Tank ${Math.round(100 * kp.fuel / kp.fuelMax)} % <button id="refuel" class="st" ${kp.fuel >= kp.fuelMax - 1 ? 'disabled' : ''}>Tanken${economy && kp.fuel < kp.fuelMax - 1 ? ' · ' + W.fmt(W.refuelCost(kp)) : ''}</button></div>` : ''}
        <p class="brief"><b>Auftrag:</b> Panzer der Kolonne, drei Depothallen und zwei Tanks im Norden zerstören, dann landen. Stadt (West) und Hafenort (Ost) sind zivil. Wartung auf dem gelben Vorfeld.</p>
        <div class="cols">
          <div class="left">
            <div class="craft diff"><span>1 · Fluggerät</span>${Object.keys(W.CRAFT).map((k) => `<button data-c="${k}" class="st ${(loadout.craft || 'jet') === k ? 'sel' : ''}">${W.CRAFT[k].name}<small>${W.energyOf(k)} Energie</small></button>`).join('')}</div>
            <div class="energy">Energie <b>${W.energyOf(loadout.craft || 'jet')} Punkte</b><i style="width:${Math.min(100, W.energyOf(loadout.craft || 'jet') / 17)}%"></i></div>
            <div class="hangar">${TF.Art.plane(loadout.stations, sel, loadout.craft)}${favMenu(favOpen, favNew)}</div>
            <h3 class="step">2 · Hauptwaffe${loadout.craft === 'ship' ? ' am Bug (Leertaste) und 12 Waffentürme (feuern selbst)' : ''}</h3>${loadout.craft === 'ship' ? turretGrid() : ''}<div class="gunrow"><button id="gun" class="st gun" title="Klick: volle oder halbe Munition">${TF.Art.gun(loadout.gunFull, loadout.gunType)}<span>${W.gunOf(loadout).name}: ${Math.round((loadout.gunFull ? 1 : 0.5) * W.gunOf(loadout).full)}× ${price((loadout.gunFull ? 1 : 0.5) * W.gunOf(loadout).full * W.gunOf(loadout).price)}</span></button>
              <div class="guntypes">${W.gunsFor(loadout.craft).map((k) => `<button data-g="${k}" class="st ${loadout.gunType === k ? 'sel' : ''}">${W.GUNS[k].short}</button>`).join('')}</div></div>
            <h3 class="step">3 · ${loadout.craft === 'tank' ? 'Raketen und Booster' : 'Raketen und Bomben'}</h3><div class="stations">${loadout.stations.map((st, i) => (W.allowed(i, loadout.craft).length < 2) ? '' : `<button data-i="${i}" class="st ${st} ${i === sel ? 'active' : ''}">${TF.Art.store(st)}<small>${W.TIPS.includes(i) ? 'Spitze' : loadout.craft === 'tank' ? W.TANK_NAMES[i] : 'Station ' + i}</small><b>${S0[st].short || 'leer'}</b></button>`).join('')}</div>
            <div class="diff fuel" ${W.noBay(loadout.craft) ? 'style="display:none"' : ''}><span>Bombenschacht</span>${W.BAY.options.map((n) => `<button data-b="${n}" class="st ${loadout.bay === n ? 'sel' : ''}">${n ? n + ' Stück' : 'leer'}${economy && n ? '<small>' + price(n * G.small) + '</small>' : ''}</button>`).join('')}</div>
            <div class="diff fuel"><span>Treibstoff</span>${[0.5, 0.75, 1].map((f) => `<button data-f="${f}" class="st ${loadout.fuel === f ? 'sel' : ''}">${f * 100} %${economy ? '<small>' + price(W.fuelCap(loadout.stations) * f * G.fuel) + '</small>' : ''}</button>`).join('')}</div>
          </div>
          <div class="right">${false ? `<h2>Kampfpanzer</h2><p class="info">Hauptwaffe ist die Kanone im Turm (Leertaste), Zielhilfe bis 1,8 km, 120 mm reicht 4,3 km.<br><br><b>Fahren:</b> Pfeil hoch/runter vor und zurück, Pfeil links/rechts Wanne drehen.<br><b>Turm:</b> A/D dreht den Turm, W/S hebt und senkt das Rohr.<br>Bäume, Gebäude, Wasser und steile Hänge halten ihn auf.</p>` : `
            <h2>${W.TIPS.includes(sel) ? 'Flügelspitze ' + (sel ? 'rechts' : 'links') : loadout.craft === 'tank' ? W.TANK_NAMES[sel] + ' bestücken' : 'Station ' + sel + ' bestücken'}</h2>
            <div class="palette">${W.allowed(sel, loadout.craft).map((t) => { const S = S0[t]; return `<button data-t="${t}" title="${S.info}" class="st ${t} ${loadout.stations[sel] === t ? 'sel' : ''}">${TF.Art.store(t)}<b>${t === 'none' ? 'leer' : S.short}</b><small>${t === 'none' ? '–' : (S.rack + S.unit * S.n) + ' kg' + (economy ? ' · ' + price(G.stores[t]) : '')}</small></button>`; }).join('')}</div>
            <p class="info">${S0[loadout.stations[sel]].info}</p>`}
          </div>
        </div>
        <div class="foot">
          ${economy ? `<div class="sum ${rest < 0 ? 'bad' : ''}"><span>Konto <b>${W.fmt(account)}</b></span><span>Einkauf <b>${W.fmt(-cost)}</b></span><span>Rest <b>${W.fmt(rest)}</b></span>${account < 12000 ? '<button id="reset" class="st">Neues Konto</button>' : ''}</div>` : ''}
          <span class="mass">Startmasse ${(TF.Flight.of(loadout.craft).emptyMass + mass).toFixed(0)} kg</span>
          <button id="go" class="go" ${economy && rest < 0 ? 'disabled' : ''}>${economy && rest < 0 ? 'Zu teuer – es fehlen ' + W.fmt(-rest) : kp ? 'Weiterfliegen' : 'Start'}</button>
        </div>
      </div>`;
      screen.querySelectorAll('[data-tu]').forEach((b) => b.addEventListener('click', () => { // Turm: naechste Waffe
        const g = W.shipGunsOf(loadout), o = ['none'].concat(W.SHIP_GUNS), i = +b.dataset.tu; g[i] = o[(o.indexOf(g[i]) + 1) % o.length]; loadout.shipGuns = g; render(); }));
      screen.querySelectorAll('[data-tall]').forEach((b) => b.addEventListener('click', () => { loadout.shipGuns = W.SHIP_TURRETS.map(() => b.dataset.tall); render(); }));
      screen.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { setCraft(b.dataset.c); render(); }));
      screen.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { sel = +b.dataset.i; render(); }));
      screen.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { loadout.stations[sel] = b.dataset.t; render(); }));
      screen.querySelector('#gun').addEventListener('click', () => { loadout.gunFull = !loadout.gunFull; render(); });
      screen.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { loadout.gunType = b.dataset.g; render(); }));
      screen.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { loadout.bay = +b.dataset.b; render(); }));
      screen.querySelectorAll('[data-favtoggle]').forEach((b) => b.addEventListener('click', () => { favOpen = !favOpen; favNew = false; render(); }));
      screen.querySelectorAll('[data-fav]').forEach((b) => b.addEventListener('click', () => { const f = loadFavs()[+b.dataset.fav]; if (f) { for (const k of favKeys) if (f.l[k] !== undefined) loadout[k] = JSON.parse(JSON.stringify(f.l[k])); } favOpen = false; render(); }));
      screen.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { const f = loadFavs(); f.splice(+b.dataset.del, 1); saveFavs(f); render(); }));
      screen.querySelectorAll('#favnew').forEach((b) => b.addEventListener('click', () => { favNew = true; render(); const inp = [...screen.querySelectorAll('#favname')].find((i) => i.offsetParent); if (inp) { inp.focus(); inp.select(); } }));
      const doSave = () => {
        const inp = [...screen.querySelectorAll('#favname')].find((i) => i.offsetParent), f = loadFavs(), /* sichtbares Feld (Bild oder Kopf) */ name = ((inp && inp.value) || '').trim().slice(0, 18) || 'Setup ' + (f.length + 1);
        const l = {}; for (const k of favKeys) l[k] = JSON.parse(JSON.stringify(loadout[k])); f.push({ name, l }); saveFavs(f.slice(-8)); favNew = false; render();
      };
      screen.querySelectorAll('#favsave').forEach((b) => b.addEventListener('click', doSave));
      screen.querySelectorAll('#favname').forEach((i) => i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') doSave(); if (e.key === 'Escape') { favNew = false; render(); } }));
      screen.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { loadout.fuel = +b.dataset.f; render(); }));
      const rs = screen.querySelector('#reset'); if (rs) rs.addEventListener('click', () => { account = G.start; store.set('tiefflug.money', account); render(); });
      screen.querySelector('#menu').addEventListener('click', showMenu);
      screen.querySelector('#go').addEventListener('click', () => kp ? resumeRearmed(keep) : startGame());
      const rf = screen.querySelector('#refuel'); if (rf) rf.addEventListener('click', () => { W.refuel(kp); if (kp.money !== null) account = kp.money; TF.Sound.play('click'); render(); });
      const rp = screen.querySelector('#repair'); if (rp) rp.addEventListener('click', () => { W.repair(kp); if (kp.money !== null) account = kp.money; TF.Sound.play('click'); render(); });
    };
    screen.hidden = false; render();
  }

  const hint = document.createElement('div'); hint.id = 'hint'; hint.hidden = true; document.body.appendChild(hint);
  let hintTimer = 0;
  function toggleHint(show, secs) {
    show = show === undefined ? hint.hidden : show;
    clearTimeout(hintTimer);
    hint.innerHTML = '<b class="t">Steuerung</b><span class="x">H blendet aus</span><div class="keys help">' + controlsHtml() + '</div>';
    hint.hidden = !show;
    if (show && secs) hintTimer = setTimeout(() => { hint.hidden = true; }, secs * 1000);
  }
  function resumeRearmed(keep) { // neue Bewaffnung uebernehmen und im selben Flug weitermachen
    saveLast();
    W.rearm(keep, ME, loadout); world = keep; if (world.players[ME].money !== null) account = world.players[ME].money;
    TF.Input.reset(); TF.Input.active = true; screen.hidden = true; screen.innerHTML = ''; TF.Input.setBoost(keep.players[ME].boostMax > 0);
    paused = false; acc = 0; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    TF.Sound.play('service'); TF.Hud.say('Neu bewaffnet', 3);
  }
  function startGame() {
    if (!params.get('debug')) saveLast();
    TF.Render.follow = null; shotCam = null; world = W.create({ seed: 7, difficulty: loadout.difficulty });
    TF.Sound.start(); TF.Sound.play('click');
    W.addPlayer(world, ME, Object.assign({}, loadout, { infinite: !!W.MODES[mode].infinite, money: !economy ? undefined : params.get('debug') ? W.MONEY.start : account }));
    savedMoney = null;
    TF.Render.reset(); TF.Input.reset(); TF.Input.active = true; TF.Input.setBoost(world.players[ME].boostMax > 0);
    screen.hidden = true; screen.innerHTML = '';
    paused = false; endShown = false; crashAt = 0; acc = 0;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // Tastatur gehoert dem Spiel, nicht dem Start-Knopf
    TF.Hud.say('Schub geben und nach Norden starten', 6);
    if (!params.get('debug')) toggleHint(true, 12); // Steuerung zu Beginn jedes Flugs kurz einblenden
  }

  function showEnd(title, textLine, good) {
    endShown = true; TF.Input.active = false;
    const p = world.players[ME];
    let txt = textLine + ' Zerstört: ' + p.kills + ' militärische Ziele' + (world.mission.civil ? ', ' + world.mission.civil + ' zivile Gebäude' : '') + '.';
    if (p.money !== null) txt += ' Prämien +' + W.fmt(p.earned) + (p.fines ? ', Abzüge ' + W.fmt(-p.fines) : '') + ', Konto ' + W.fmt(p.money) + '.';
    showLoadout({ title, text: txt, good });
  }
  // Tab oder Fenster verlassen: Spiel pausiert wie mit Esc (nur wenn es gerade laeuft)
  const autoPause = () => { if (world && !paused && !endShown) togglePause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('blur', autoPause);
  function togglePause() {
    if (!world || endShown) return;
    paused = !paused;
    if (!paused) TF.Input.lock(); else TF.Input.unlock(); // Weiter: Maus wieder fangen
    if (!paused && document.activeElement && document.activeElement.blur) document.activeElement.blur(); // nach Weiter: Fokus nicht auf dem Knopf lassen
    if (paused) {
      toggleHint(false);
      screen.innerHTML = '<div class="panel small wide"><h1>Pause</h1><h2>Steuerung</h2><div class="keys help">' + controlsHtml() + '</div><div class="pausebtns"><button id="tomenu" class="st">Hauptmenü</button><button id="cont" class="go">Weiter</button><button id="quit" class="st">Abbrechen</button></div>' + (W.canRearm(world.players[ME]) ? '<div class="pausebtns"><button id="rearm" class="st">Bewaffnung ändern · Reparieren</button></div>' : '') + '</div>';
      screen.hidden = false;
      screen.querySelector('#cont').addEventListener('click', togglePause);
      screen.querySelector('#quit').addEventListener('click', () => { paused = false; world = null; showLoadout(); }); // zur Bewaffnung
      screen.querySelector('#tomenu').addEventListener('click', () => { // erst nachfragen: das laufende Spiel geht verloren
        const box = screen.querySelector('.pausebtns');
        box.innerHTML = '<span class="ask">Aktuelles Spiel beenden und zum Hauptmenü?</span><button id="menuno" class="st">Nein, weiterspielen</button><button id="menuyes" class="go bad">Ja, Spiel beenden</button>';
        box.querySelector('#menuyes').addEventListener('click', () => { paused = false; world = null; showMenu(); });
        box.querySelector('#menuno').addEventListener('click', () => togglePause());
        box.querySelector('#menuno').focus();
      });
      const ra = screen.querySelector('#rearm'); if (ra) ra.addEventListener('click', () => showLoadout(null, world)); // am Boden: neu bewaffnen, Flug geht weiter
    } else { screen.hidden = true; screen.innerHTML = ''; }
  }

  // ---------- Ton zu den Ereignissen der Simulation ----------
  function sound(e) {
    const S = TF.Sound, me = world.players[ME], mine = e.owner === ME;
    const dist = e.pos ? Math.hypot(e.pos.x - me.ac.pos.x, e.pos.y - me.ac.pos.y, e.pos.z - me.ac.pos.z) : 0;
    if (e.type === 'explosion') S.explosion(dist, e.size);
    else if (e.type === 'destroyed') S.explosion(dist, e.big ? 40 : 22);
    else if (e.type === 'nuke') S.nuke(dist);
    else if (e.type === 'boost' && e.id === ME) S.play('boost');
    else if (e.type === 'burst') S.play('flak', dist);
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
    else if (e.type === 'autogear' && mine) { S.play('gear'); TF.Hud.say(e.down ? 'Fahrwerk automatisch aus' : 'Fahrwerk automatisch ein', 1.5); }
    else if (e.type === 'message' && mine && /zerstört: \+/.test(e.text)) S.play('reward');
    else if (e.type === 'message' && mine && /Ziviles Gebäude/.test(e.text)) S.play('fine');
    else if (e.type === 'message' && /Einsatz erfolgreich/.test(e.text)) S.play('won');
  }

  // ---------- Maussteuerung ----------
  // Flugzeug, Sternenjaeger: folgen dem Zeiger (seitlich = Schraeglage, oben/unten = ziehen/druecken).
  // Hubschrauber: dreht zum Zeiger. Panzer: Turm dreht zum Zeiger, oben/unten hebt/senkt das Rohr. Schiff: Zeiger dreht die Kamera.
  // Tasten haben Vorrang: solange Knueppel oder Seitenruder gedrueckt sind, ruht die Maus.
  function mouseSteer(inp, p, dt) {
    TF.Render.mouseLook = null;
    if (!p || !TF.Input.mouseSteer() || TF.Render.follow) return;
    const m = TF.Input.mouse, dz = (v) => (Math.abs(v) < 0.06 ? 0 : (v - Math.sign(v) * 0.06) / 0.94), nx = dz(m.nx), ny = dz(m.ny), ac = p.ac;
    // Tasten haben nur Vorrang auf der Achse, die die Maus gerade steuert (Gas geben stoert die Maus nicht)
    const keysBusy = p.craft === 'heli' ? !!inp.rudder : p.craft === 'tank' ? !!inp.raw.qe || !!inp.raw.pg : Math.abs(inp.pitch) > 0.05 || Math.abs(inp.roll) > 0.05 || inp.rudder;
    if (p.craft === 'ship') { TF.Render.mouseLook = { yaw: -nx * Math.PI, pitch: ny * 0.5 }; return; }
    if (keysBusy) return;
    if (p.craft === 'tank') { inp.turret = M.clamp(nx * 2.5, -1, 1); inp.elev = M.clamp(-ny * 1.5, -1, 1); return; }
    if (p.craft === 'heli') { inp.rudder = inp.yaw = M.clamp(nx * 2.2, -1, 1); return; }
    if (ac.onGround) { inp.yaw = M.clamp(nx * 2, -1, 1); return; } // am Boden: Bugrad lenkt
    const r = M.rot(ac.q, { x: 1, y: 0, z: 0 }), u = M.rot(ac.q, { x: 0, y: 1, z: 0 }), bank = Math.atan2(r.y, u.y);
    inp.roll = M.clamp((nx * 1.15 + bank) * 2.5, -1, 1);                       // Schraeglage zum Zeiger
    inp.pitch = M.clamp(-ny * 1.4 + Math.abs(Math.sin(bank)) * 0.35, -1, 1); // ziehen/druecken, in der Kurve etwas mitziehen
  }

  // ---------- Schleife ----------
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000 || 0, 0.1); last = now;
    for (const c of TF.Input.takeCommands()) {
      if (c === 'pause') togglePause();
      else if (c === 'sound') TF.Hud.say(TF.Sound.toggle() ? 'Ton an' : 'Ton aus', 1.5);
      else if (world && !paused && ['flaps', 'weapon', 'missile'].includes(c)) { TF.Sound.play(c === 'missile' ? 'weapon' : c); W.command(world, ME, c); }
      else if (c === 'restart') { if (world) showLoadout(); }
      else if (c === 'help' && world && !paused) { toggleHint(); continue; }
      else if (c === 'lockpause') autoPause(); // Mauslock mit Esc geloest: Pause
      else if (c === 'mouse') TF.Hud.say(TF.Input.toggleMouse() ? 'Maussteuerung an (O: aus)' : 'Maussteuerung aus (O: an)', 1.6);
      else if (c === 'camera') { if (TF.Render.follow || shotCam) { TF.Render.follow = null; shotCam = null; } else { camMode = camMode === 'chase' ? 'cockpit' : camMode === 'cockpit' ? 'down' : camMode === 'down' ? 'back' : 'chase'; TF.Input.backView = camMode === 'back'; TF.Hud.say({ chase: 'Außensicht', cockpit: 'Cockpitsicht', down: 'Blick nach unten', back: 'Rückblick' }[camMode], 1.2); } } // C: Aussen -> Cockpit -> Rueckblick; beendet erst die Geschoss-Kamera
      else if (c === 'shotcam' && world && !paused) { // K: Waffe ausloesen und Geschoss mit der Kamera verfolgen; nochmal K: zurueck
        if (TF.Render.follow || shotCam) { TF.Render.follow = null; shotCam = null; }
        else shotCam = { from: world.nextId, fire: true, wait: 0.6 };
      }
      else if (world && !paused) W.command(world, ME, c);
    }
    if (!world) { TF.Sound.update(null); idleView(now); return; }
    if (!paused) {
      acc += dt;
      while (acc >= DT) {
        const myIn = TF.Input.read(DT);
        if (world.players[ME].craft === 'tank') { const k = myIn.raw; myIn.drive = k.ws; myIn.steer = k.ad; myIn.turret = k.qe; myIn.elev = k.pg; } // Panzer: eigene Tastenbelegung
        mouseSteer(myIn, world.players[ME], DT);
        if (shotCam && shotCam.fire) { const pw = world.players[ME]; myIn[W.groupOf(pw.weapon) === 'mis' ? 'launch' : 'release'] = true; shotCam.fire = false; } // K loest die aktive Waffe einmal aus
        { const fo = TF.Render.follow, ac = world.players[ME].ac; // Geschoss-Kamera: Autopilot haelt Hoehe und Fluegel waagerecht, solange man nicht steuert
          if (fo && !ac.onGround && !ac.crashed && Math.abs(myIn.pitch) < 0.05 && Math.abs(myIn.roll) < 0.05) {
            if (fo.alt === undefined) fo.alt = Math.max(ac.pos.y, TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z) + 150);
            const e = M.toEuler(ac.q);
            myIn.pitch = M.clamp((fo.alt - ac.pos.y) * 0.004 - ac.vel.y * 0.03, -0.6, 0.6); myIn.roll = M.clamp(e.roll * 2, -1, 1);
          } }
        W.step(world, { [ME]: myIn }, DT);
        if (shotCam) { // neues eigenes Geschoss suchen und an die Kamera geben
          const s = world.shots.find((q) => q.id >= shotCam.from && q.owner === ME && SHOTCAM_KINDS[q.kind]);
          if (s) { TF.Render.follow = { id: s.id, kind: s.kind, pos: Object.assign({}, s.pos), vel: Object.assign({}, s.vel), hold: 0 }; shotCam = null; TF.Hud.say(SHOTCAM_KINDS[s.kind] + '-Kamera – K: zurück', 2.5); }
          else if ((shotCam.wait -= DT) <= 0) { shotCam = null; TF.Hud.say('Nichts ausgelöst – keine Bombe oder Rakete gewählt', 2); }
        }
        { const lb = TF.Input.lookBack(); if (TF.Render.follow && lb && !lastLB) TF.Render.follow = null; lastLB = lb; } // neues V beendet die Geschoss-Kamera; mit gehaltenem V und K folgt sie trotzdem der Rakete
        { const fo = TF.Render.follow; // Verfolgung: Geschoss weg = Einschlag, dann noch 3 s stehen bleiben
          if (fo) { const s = fo.hold ? null : world.shots.find((q) => q.id === fo.id);
            if (s) { fo.pos = Object.assign({}, s.pos); fo.vel = Object.assign({}, s.vel); }
            else if ((fo.hold += DT) > 3) TF.Render.follow = null; } }
        acc -= DT;
        for (const e of world.events) {
          if (e.type === 'message' && (!e.owner || e.owner === ME)) TF.Hud.say(e.text, 8);
          if (e.type === 'hit' && e.owner === ME) TF.Hud.hitAt = performance.now();
          if (e.type === 'nolock' && e.owner === ME) TF.Hud.say(e.text || 'Kein Ziel erfasst', 1.5);
          if (e.type === 'crash' && e.owner === ME) crashAt = world.time;
          sound(e);
        }
        TF.Render.handleEvents(world.events);
        world.events.length = 0;
      }
    }
    TF.Render.lookBack = TF.Input.lookBack();
    TF.Render.frame(world, ME, paused ? 0 : dt, camMode);
    if (!params.get('nohud')) TF.Hud.draw(world, ME, camMode); // Testhilfe: &nohud=1
    const p = world.players[ME];
    { const inp = TF.Input.read(0), guided = W.MISSILES[p.misW] && W.count(p, p.misW) > 0 && !p.ac.onGround;
      TF.Sound.update(p, inp, guided && !!W.findLock(world, p, p.misW), paused || endShown);
      if (p.service && !p.serviceDone && !paused) TF.Sound.play('service'); }
    if (p.money !== null && !params.get('debug') && Math.round(p.money) !== savedMoney) { savedMoney = account = Math.round(p.money); store.set('tiefflug.money', account); } // Konto laufend sichern
    if (!endShown && p.ac.crashed && world.time - crashAt > 2.2) showEnd('Abgestürzt:', p.ac.crashed + '.', false);
    if (!endShown && world.mission.state === 'won') {
      if (world.mission.civil) showEnd('Auftrag erfüllt – mit zivilen Schäden.', 'Alle Hauptziele zerstört und gelandet.', true);
      else showEnd('Einsatz erfolgreich!', 'Alle Hauptziele zerstört und sicher gelandet.', true);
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
  if (params.get('cam') === 'cockpit' || params.get('cam') === 'down') camMode = params.get('cam');
  if (params.get('thr')) setTimeout(() => { if (world) { world.players[ME].ac.throttle = +params.get('thr'); world.players[ME].ac.boost = params.get('boost') ? 1 : 0; TF.Render.snapAnim = true; } }, 0); // Testhilfe: Schub setzen
  if (params.get('flaps')) setTimeout(() => { if (!world) return; const a0 = world.players[ME].ac; a0.flaps = params.get('flaps') === '1'; if (params.get('gear')) a0.gear = params.get('gear') === '1'; TF.Render.snapAnim = true; }, 0); // Testhilfe: &flaps=1&gear=0
  if (params.get('cam') === 'show') { TF.Render.show = +(params.get('yaw') || 0.8); TF.Render.showDist = +(params.get('dist') || 19); TF.Render.showUp = +(params.get('up') || 3.5); }
  if (dbg) {
    if (params.get('gun')) loadout.gunType = params.get('gun'); // Testhilfen: &gun=laser|dlaser|railgun, &bay=300, &w=carpet
    if (params.get('bay')) loadout.bay = +params.get('bay');
    if (params.get('craft') === 'ship') { loadout.craft = 'ship'; loadout.stations = loadout.stations.map(() => 'none'); }
    if (params.get('craft') === 'tank') { loadout.craft = 'tank'; loadout.gunType = 'tankgun'; loadout.stations = ['none', 'none', 'rockets', 'aam', 'agm', 'boost', 'none', 'none']; }
    if (params.get('craft') === 'heli' || params.get('craft') === 'star') { loadout.craft = params.get('craft'); loadout.stations = ['none', 'none', 'rockets', 'agm', 'agm', 'rockets', 'none', 'none']; } // &craft=heli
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
    if (dbg === 'town') { const s = TF.Terrain.SITES[2]; ac.pos = { x: s.x - 150, y: s.elev + 170, z: s.z + 900 }; ac.q = M.fromEuler(0, -0.12, 0); ac.vel = { x: 0, y: -10, z: -110 }; ac.onGround = false; ac.gear = false; }
    if (dbg === 'nuke') { const s = TF.Terrain.SITES[0]; p.stations[3] = params.get('w') || 'hbomb'; p.left[3] = 1; p.weapon = p.stations[3]; ac.pos = { x: s.x + 600 + (+params.get('dx') || 0), y: s.elev + (+params.get('alt') || 900), z: s.z + 5200 + (+params.get('dz') || 0) }; ac.q = M.fromEuler(0.1, 0, 0); ac.vel = { x: -13, y: 0, z: -130 }; ac.onGround = false; ac.gear = false;
      world.shots.push({ id: 9999, kind: 'nuke', sub: p.weapon, owner: ME, life: 99, pos: { x: s.x, y: s.elev + 40, z: s.z }, vel: { x: 0, y: -30, z: 0 } }); run(2.5, {}); TF.Render.frame(world, ME, 0.016, camMode); for (let i = 0; i < 30; i++) TF.Render.frame(world, ME, (+params.get('t') || 14) / 30, camMode); /* grosse Schritte: schont die CPU */ TF.Render.nukeFlash = 0; }
    if (dbg === 'service') { const A = TF.Terrain.AIRFIELD; ac.pos.x = A.x - 200; ac.pos.z = A.z + 200; p.hp = 35; p.fuel = 300; run(0.5, { throttle: 0, brake: true }); }
    if (dbg === 'flak') { const fl = world.targets.find((t) => t.type === 'flak'); ac.pos = { x: fl.x + 100, y: fl.y + 300, z: fl.z + 2300 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -130 }; ac.onGround = false; ac.gear = false; run(+params.get('t') || 9, {}); }
    if (dbg === 'strafe') { for (const t of world.targets) if (t.s !== undefined) t.speed = 0; place(950, 230, 130); run(+params.get('t') || 1.1, { fire: true }); }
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
  } else showMenu();
  if (params.get('mx')) { // Testhilfe: Mauszeiger setzen, Rechtsklick nach 2 s, Zustand in #dbgout
    setTimeout(() => window.dispatchEvent(new MouseEvent('mousemove', { clientX: +params.get('mx'), clientY: +params.get('my') || innerHeight / 2 })), 300);
    setTimeout(() => window.dispatchEvent(new PointerEvent('pointerdown', { clientX: 5, clientY: 5, button: 2, pointerType: 'mouse', pointerId: 9 })), +params.get('rc') || 2300);
    const out = document.body.appendChild(document.createElement('pre')); out.id = 'dbgout';
    setInterval(() => { if (!world) return; const p = world.players[ME], e = M.toEuler(p.ac.q); out.textContent = 'roll ' + (e.roll * 57.3).toFixed(0) + ' yaw ' + (e.yaw * 57.3).toFixed(0) + ' pitch ' + (e.pitch * 57.3).toFixed(0) + ' aam ' + W.count(p, 'aam') + ' t ' + world.time.toFixed(1); }, 200);
  }
  TF.Main = { get world() { return world; }, get paused() { return paused; }, ME }; // Testhilfe: Zugriff auf die laufende Welt
  requestAnimationFrame(frame);
})();
