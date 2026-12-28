// Sandbox War – Weltzustand: Spieler, Ziele, Geschosse, Mission. Laeuft in Browser und Node.
// Der gesamte Zustand besteht aus einfachen Daten (JSON-faehig) -> Snapshot fuer Mehrspieler.
(function (G) {
  'use strict';
  const TF = (G.TF = G.TF || {});
  const M = TF.M, F = TF.Flight;
  const W = (TF.World = {});

  // ---------- Aussenlasten ----------
  W.STATIONS = 8;
  W.TIPS = [0, 7]; // Fluegelspitzen: nur leer oder Sidewinder
  // armor: Anteil des Gegnerschadens, der ankommt (kleiner = mehr Energie)
  // ---------- Fahrzeuge ----------
  // Alles, was die Simulation ueber ein Fahrzeug wissen muss, steht in seinem Eintrag (Vorgaben: CRAFT_BASE).
  // Ein neues Fahrzeug braucht: diesen Eintrag, ein Fahrmodell (flight.js: F.KINDS), ein 3D-Modell (render.js: BODIES),
  // ein Bild fuer die Bewaffnung (art.js: A.CRAFTS) und Flugtipps (main.js: COACH). Siehe VEHICLES.md, "Adding a vehicle".
  //   x: Lage der 8 Stationen quer (m) · allowed(i): was an Station i haengen darf · bay: Bombenschacht
  //   ground: faehrt am Boden (Hindernisse halten auf statt Absturz) · fuelRate: Verbrauch relativ zum Jet
  //   muzzle [hoch, vor]: Muendung der Hauptwaffe · railUp / dropUp: Hoehe, aus der Lenkwaffen / Bomben starten · hitR: Trefferradius
  //   gunX: feste Muendungen quer (m) · twinX: halber Abstand der Zwillingswaffe · heavyGun: 120 mm statt Bordkanone · sel: zuerst gewaehlte Station · slots: Namen der Stationen · storesTitle: Ueberschrift
  //   view: Verfolgerkamera (far hinter, up ueber dem Fahrzeug, farCrash nach Absturz) und Cockpit (eye [hoch, vor])
  //   demo: Beladung der Testhilfe &craft=...
  //   cls: Steuerklasse 'plane' | 'hover' | 'ground' (Befehlssatz und Steuerlogik je Klasse, siehe main.js CLASSES)
  //   gimbal: so weit (rad) schwenken Hauptwaffe und Lenkwaffen-Suchkopf von der Nase zur Blickrichtung (inp.aim)
  //   turnToAim: der Rumpf dreht sich zur Blickrichtung (Hubschrauber) · turret: Turm und Rohr folgen dem Blick (Panzer)
  const hung = (nukes) => ['none'].concat(W.ORDER.filter((t) => !W.STORES[t].bay && (nukes || !W.STORES[t].nuke)), ['tank', 'boost']);
  const GUIDED = ['none', 'aam', 'agm', 'arm', 'rockets'];
  W.CRAFT_BASE = { protect: 0, cls: 'plane', gimbal: 0.1, turnToAim: false, turret: false, armor: 1, bay: 150, ground: false, fuelRate: 1, muzzle: [-0.6, 9], railUp: -1.5, dropUp: -1.3, hitR: 0, heavyGun: false, gunX: null, twinX: 8.4, sel: 1,
    slots: null, storesTitle: 'Missiles and bombs', view: { far: 44, up: 13, farCrash: 48, eye: [1.25, 3.2] }, demo: ['none', 'none', 'rockets', 'agm', 'agm', 'rockets', 'none', 'none'] };
  W.CRAFT = {
    jet: { protect: 10, hud: { warn: ['stall', 'pullup', 'toofast', 'gear'], status: ['gear'] }, name: 'Ground-attack jet', info: 'Rugged all-rounder, biggest payload',
      x: [-8.75, -6.6, -4.0, -2.2, 2.2, 4.0, 6.6, 8.75], // Stationen unter dem Fluegel
      allowed: (i) => (W.TIPS.includes(i) ? ['none', 'aam'] : hung(W.HEAVY.includes(i))) },
    heli: { protect: 5, name: 'Attack helicopter', info: 'Hovers and strikes precisely', hud: { status: ['rotor'], speed: { max: 300, unit: 100 } }, cls: 'hover', gimbal: 0.9, turnToAim: true, armor: 1.25, bay: 50, sel: 2,
      x: [0, 0, -3.0, -2.15, 2.15, 3.0, 0, 0], // Stationen 2..5 an den Stummelfluegeln
      allowed: (i) => (W.HELI_ST.includes(i) ? hung(false) : ['none']) },
    booth: { protect: 5, name: 'Flying phone booth', info: 'A classic red phone box on four jets', hud: { speed: { max: 200, unit: 50 } }, cls: 'hover', gimbal: 0.9, turnToAim: true, armor: 1.143, bay: false, fuelRate: 0.05, body: 1.0, muzzle: [-0.15, 1.0], railUp: -0.1, twinX: 0.3, sel: 3,
      x: [0, 0, 0, -0.75, 0.75, 0, 0, 0], slots: ['', 'Roof rack', '', 'Left side', 'Right side'], storesTitle: 'Missiles and booster',
      allowed: (i) => (i === 3 || i === 4 ? GUIDED : i === 1 ? ['none', 'boost'] : ['none']), view: { far: 12, up: 4, farCrash: 30, eye: [1.55, 0.25] },
      demo: ['none', 'boost', 'none', 'aam', 'agm', 'none', 'none', 'none'] },
    star: { bay: 200, protect: 5, name: 'Star fighter', info: 'Very fast, short take-off', gunX: [-6.5, 6.5], // Kanonen an den Fluegelspitzen
      x: [0, -5.6, -4.3, -2.5, 2.5, 4.3, 5.6, 0], // 1 und 6 ganz aussen, 2 und 5 oben auf den Fluegeln (nur Raketen), 3 und 4 darunter
      allowed: (i) => (W.STAR_TOP.includes(i) ? GUIDED : W.STAR_ST.includes(i) ? hung(true) : ['none']) },
    tank: { protect: 30, name: 'Main battle tank', info: 'Heavy armour, 120 mm gun', cls: 'ground', body: 1.8, crush: true, gimbal: 0, turret: true, armor: 0.4, bay: false, ground: true, fuelRate: 0.6, muzzle: [0.9, 9], railUp: 2.2, heavyGun: true, sel: 2,
      x: [0, 0, -2.3, -0.9, 0.9, 2.3, 0, 0], slots: ['', '', 'Left side', 'Turret left', 'Turret right', 'Right side'], storesTitle: 'Missiles and boosters',
      allowed: (i) => (i >= 2 && i <= 5 ? GUIDED.concat('boost') : ['none']), view: { far: 20, up: 6.5, farCrash: 48, eye: [1.25, 3.2] },
      demo: ['none', 'none', 'rockets', 'aam', 'agm', 'boost', 'none', 'none'] },
    ship: { bay: 500, protect: 25, name: 'Battlecruiser', info: 'Flying fortress, 12 turrets', hud: { status: ['turrets'] }, cls: 'hover', gimbal: 1.2, armor: 0.12, muzzle: [-0.6, 140], railUp: -9, dropUp: -9, hitR: 60, sel: 3,
      x: [0, 0, 0, -14, 14, 0, 0, 0], // zwei Stationen unter dem Rumpf
      allowed: (i) => (i === 3 || i === 4 ? hung(true) : ['none']), view: { far: 330, up: 70, farCrash: 420, eye: [27, -8] },
      demo: ['none', 'none', 'none', 'agm', 'rockets', 'none', 'none', 'none'] },
    heavy: { protect: 40, name: 'Heavy twin-gun tank', info: 'Slow giant with two 120 mm guns', cls: 'ground', body: 2.3, crush: true, gimbal: 0, turret: true, armor: 0.25, bay: false, ground: true, fuelRate: 0.9, muzzle: [1.0, 10], railUp: 2.5, heavyGun: true, sel: 3,
      gunX: [-0.42, 0.42], gunF: 10, gunU: 1.0, // zwei Rohre nebeneinander, beide feuern zugleich
      x: [0, 0, 0, -2.05, 2.05, 0, 0, 0], slots: ['', 'Rear deck', '', 'Launcher left', 'Launcher right'], storesTitle: 'Missile launchers and booster',
      allowed: (i) => (i === 3 || i === 4 ? GUIDED : i === 1 ? ['none', 'boost'] : ['none']), view: { far: 24, up: 7.5, farCrash: 52, eye: [1.5, 3.8] },
      demo: ['none', 'boost', 'none', 'rockets', 'agm', 'none', 'none', 'none'] },
    bike: { protect: 0, name: 'Combat motorbike', info: 'Tiny and very fast, two missile racks', body: 0.5, crashSpeed: 41.7, hud: { speed: { max: 500, unit: 100 } }, cls: 'ground', gimbal: 0.6, armor: 1.6, bay: false, ground: true, fuelRate: 0.012, muzzle: [0.15, 1.7], railUp: 0.1, twinX: 0.3, sel: 3,
      x: [0, 0, 0, -0.62, 0.62, 0, 0, 0], slots: ['', 'Rear rack', '', 'Left side', 'Right side'], storesTitle: 'Missiles and booster',
      allowed: (i) => (i === 3 || i === 4 ? GUIDED : i === 1 ? ['none', 'boost'] : ['none']), view: { far: 10, up: 3.2, farCrash: 30, eye: [0.75, 0.1] },
      demo: ['none', 'boost', 'none', 'rockets', 'agm', 'none', 'none', 'none'] },
    trike: { protect: 0, name: 'Battle tricycle', info: 'Oversized kids\' trike: one gun, one booster', body: 0.6, crashSpeed: 41.7, hud: { speed: { max: 200, unit: 50 } }, cls: 'ground', gimbal: 0.6, armor: 2, bay: false, ground: true, fuelRate: 0.008, muzzle: [0.55, 1.4], railUp: 0.4, twinX: 0.2, sel: 1,
      x: [0, 0, 0, 0, 0, 0, 0, 0], slots: ['', 'Rear step'], storesTitle: 'Booster',
      allowed: (i) => (i === 1 ? ['none', 'boost'] : ['none']), view: { far: 9, up: 3, farCrash: 30, eye: [1.15, 0.1] },
      demo: ['none', 'boost', 'none', 'none', 'none', 'none', 'none', 'none'] },
    tub: { protect: 10, name: 'Battle bathtub', info: 'Sturdy and splashy, two missile racks', body: 0.9, crashSpeed: 41.7, hud: { speed: { max: 300, unit: 50 } }, cls: 'ground', gimbal: 0.6, armor: 0.8, bay: false, ground: true, fuelRate: 0.015, muzzle: [0.1, 1.55], railUp: 0.1, twinX: 0.25, sel: 3,
      x: [0, 0, 0, -0.74, 0.74, 0, 0, 0], slots: ['', 'Rear rack', '', 'Left side', 'Right side'], storesTitle: 'Missiles and booster',
      allowed: (i) => (i === 3 || i === 4 ? GUIDED : i === 1 ? ['none', 'boost'] : ['none']), view: { far: 11, up: 3.6, farCrash: 30, eye: [0.85, 0.2] },
      demo: ['none', 'boost', 'none', 'rockets', 'agm', 'none', 'none', 'none'] },
    roadster: { protect: 0, name: 'Rattle roadster', info: 'Old open-top car: cheap, slow, honks', body: 0.9, crashSpeed: 41.7, hud: { speed: { max: 200, unit: 50 } }, cls: 'ground', gimbal: 0.6, armor: 1.333, bay: false, ground: true, fuelRate: 0.015, muzzle: [0.25, 2.1], railUp: 0.1, twinX: 0.25, sel: 3,
      x: [0, 0, 0, -0.82, 0.82, 0, 0, 0], slots: ['', 'Luggage rack', '', 'Left running board', 'Right running board'], storesTitle: 'Missiles and booster',
      allowed: (i) => (i === 3 || i === 4 ? GUIDED : i === 1 ? ['none', 'boost'] : ['none']), view: { far: 12, up: 3.8, farCrash: 30, eye: [0.95, 0.1] },
      demo: ['none', 'boost', 'none', 'rockets', 'agm', 'none', 'none', 'none'] },
    bus: { bay: 100, protect: 10, name: 'Rocket bus', info: 'Flying coach: sluggish, tough, big payload', armor: 0.8, muzzle: [-0.6, 6.5], sel: 3,
      x: [0, -0.8, -4.0, -2.6, 2.6, 4.0, 0.8, 0], slots: ['', 'Roof left', 'Left wing, outer', 'Left wing, inner', 'Right wing, inner', 'Right wing, outer', 'Roof right'],
      allowed: (i) => (i >= 2 && i <= 5 ? hung(true) : i === 1 || i === 6 ? GUIDED.concat('boost') : ['none']), // Dach: Lenkwaffen oder Booster
      view: { far: 40, up: 12, farCrash: 48, eye: [0.7, 5.9] }, demo: ['none', 'aam', 'rockets', 'bomb', 'bomb', 'rockets', 'boost', 'none'] },
    freighter: { bay: 300, protect: 15, name: 'Star freighter', info: 'Fast armoured hauler, two main weapons', armor: 0.5, guns: 2, gunX: [-1.0, 1.0], muzzle: [-0.5, 9], railUp: -1.8, dropUp: -1.8, sel: 3,
      x: [0, -4.6, -3.1, -1.6, 1.6, 3.1, 4.6, 0], // sechs Stationen unter dem Tragrumpf
      allowed: (i) => (i >= 1 && i <= 6 ? hung(true) : ['none']), view: { far: 56, up: 16, farCrash: 60, eye: [1.3, 7.4] },
      demo: ['none', 'aam', 'agm', 'bomb', 'bomb', 'rockets', 'aam', 'none'] },
  };
  for (const k of Object.keys(W.CRAFT)) W.CRAFT[k] = Object.assign({}, W.CRAFT_BASE, W.CRAFT[k]);
  // Reihenfolge in der Fahrzeugwahl: Boden, Hubschrauber und Bus, Jets, grosse Schiffe (neue Fahrzeuge ohne Eintrag kommen ans Ende)
  W.CRAFT_ORDER = ['tank', 'heavy', 'bike', 'tub', 'roadster', 'trike', 'heli', 'booth', 'bus', 'jet', 'star', 'freighter', 'ship'].filter((k) => W.CRAFT[k]); for (const k of Object.keys(W.CRAFT)) if (!W.CRAFT_ORDER.includes(k)) W.CRAFT_ORDER.push(k);
  W.craftDef = (c) => W.CRAFT[c] || W.CRAFT.jet;
  // ---------- Steuerklassen (PC: Maus schaut und zielt, WASD faehrt) ----------
  // aim = { yaw, pitch }: Blickrichtung in Weltwinkeln. inp.raw = { ws, ad, qe }: Tasten als -1 / 0 / 1.
  // W.control uebersetzt beides in die Eingaben des Fahrmodells und gibt die Blickrichtung als inp.aim mit.
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  W.aimVec = (aim) => ({ x: -Math.sin(aim.yaw) * Math.cos(aim.pitch), y: Math.sin(aim.pitch), z: -Math.cos(aim.yaw) * Math.cos(aim.pitch) });
  W.CONTROLS = {
    plane(inp, ac, C, aim) {
      if (inp.raw.ws < 0) inp.brake = inp.airbrake = true; // S: Schub zurueck und zugleich Luftbremse (am Boden die Radbremse), keine eigene Taste noetig
      const e = M.toEuler(ac.q);
      if (Math.abs(inp.pitch) > 0.05 || Math.abs(inp.roll) > 0.05) { aim.yaw = e.yaw; aim.pitch = M.clamp(e.pitch, -1.2, 1.2); return; } // Pfeiltasten: von Hand, der Blick folgt der Nase
      const a = W.aimVec(aim), f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), u = M.rot(ac.q, { x: 0, y: 1, z: 0 }), r = M.rot(ac.q, { x: 1, y: 0, z: 0 });
      const lx = M.dot(a, r), ly = M.dot(a, u), lz = M.dot(a, f), yawE = Math.atan2(lx, lz), pitchE = Math.atan2(ly, Math.hypot(lx, lz)); // Blick im Flugzeugsystem
      if (ac.onGround) { if (!inp.rudder) inp.yaw = M.clamp(yawE * 2, -1, 1); inp.pitch = M.clamp(pitchE * 3, -1, 1); return; } // am Boden: Bugrad lenkt, hochschauen hebt ab
      // Fahrt halten: ohne W / S merkt sich das Flugzeug die erreichte Fahrt und gibt von selbst mehr Schub, wenn es langsamer wird
      // (Steigflug, enge Kurve). Weniger Schub als eingestellt gibt es nie: langsamer wird man nur mit S.
      if (inp.raw.ws) aim.vHold = null; else { aim.vHold = Math.max(aim.vHold || 0, ac.speed); inp.throttle = M.clamp(Math.max(inp.throttle, inp.throttle + (aim.vHold - ac.speed) * 0.06), 0, 1); }
      const bank = Math.atan2(r.y, u.y), he = wrapA(e.yaw - aim.yaw); // he > 0: Blick liegt rechts
      inp.roll = M.clamp((M.clamp(he * 4, -1.25, 1.25) + bank) * 2.5, -1, 1); if (!inp.rudder) inp.yaw = M.clamp(yawE * 2, -1, 1);           // in die Kurve legen
      inp.pitch = M.clamp(pitchE * 4 + Math.min(0.6, Math.abs(he)) * Math.abs(Math.sin(bank)) * 0.8, -1, 1); // ziehen, in der Kurve mitziehen
    },
    hover(inp, ac, C, aim) {
      const k = inp.raw;
      if (k.ws) inp.pitch = -k.ws;                    // W vor, S zurueck; losgelassen: haelt an
      inp.throttle = 0.5 + 0.5 * k.qe;                // E steigen, Q sinken; losgelassen: haelt die Hoehe
      inp.rudder = 0; inp.yaw = 0;
      if (C.turnToAim) { if (k.ad) inp.roll = k.ad; inp.rudder = inp.yaw = M.clamp(wrapA(M.toEuler(ac.q).yaw - aim.yaw) * 2.5, -1, 1); } // A/D seitlich, Nase zum Blick
      else if (k.ad) inp.roll = k.ad;                 // grosses Schiff: A/D drehen, der Blick ist frei
    },
    ground(inp, ac, C, aim) {
      const k = inp.raw; inp.drive = k.ws; inp.steer = k.ad; inp.rudder = 0; inp.yaw = 0;
      if (C.turret) { inp.turret = M.clamp(wrapA((ac.hullYaw || 0) + (ac.turret || 0) - aim.yaw) * 5, -1, 1); inp.elev = M.clamp((aim.pitch - (ac.elev || 0)) * 5, -1, 1); } // Turm und Rohr zum Blick
    },
  };
  W.control = function (p, inp, aim) {
    const C = W.craftDef(p.craft);
    (W.CONTROLS[C.cls] || W.CONTROLS.plane)(inp, p.ac, C, aim);
    inp.aim = W.aimVec(aim);
    return inp;
  };

  // Zielrichtung der Waffen: die Nase; wer eine Blickrichtung mitgibt (inp.aim, am PC die Maus), bekommt sie, soweit die
  // Waffe schwenken kann (gimbal). Darueber hinaus bleibt sie am Rand des Schwenkbereichs stehen.
  W.aimDir = function (p) {
    const f = M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), a = p.lastInput && p.lastInput.aim, g = W.craftDef(p.craft).gimbal;
    if (!a || !g) return f;
    const ang = Math.acos(M.clamp(M.dot(f, a), -1, 1));
    if (ang <= g) return a;
    const axis = M.norm(M.sub(a, M.mul(f, M.dot(f, a)))); // senkrecht zur Nase, in Richtung des Blicks
    return M.add(M.mul(f, Math.cos(g)), M.mul(axis, Math.sin(g)));
  };
  W.protectOf = (craft) => W.craftDef(craft).protect || 0; // Panzerung in % (haelt diesen Anteil jedes Treffers ab, zusaetzlich zu den Health-Punkten)
  W.energyOf = (craft) => Math.round(100 / (W.ARMOR * (W.CRAFT[craft] || W.CRAFT.jet).armor)); // Energie in Punkten zum Vergleich
  W.craftOf = (c) => (W.CRAFT[c] ? c : 'jet');
  // ---------- Anzeigen je Steuerklasse (ein Fahrzeug kann mit hud: {...} einzelne Felder ueberschreiben) ----------
  // gauges: Instrumente der Leiste; marks: Zeichen im Bild; warn: Warnungen; status: Textzeilen; speed: Skala des Fahrtmessers
  W.HUD = {
    plane:  { gauges: ['lever', 'speed', 'hp', 'fuel', 'alt', 'vario'], marks: ['horizon', 'path', 'gload'], warn: ['stall', 'pullup', 'toofast'], status: [], speed: { max: 900, unit: 100, bands: true } },
    hover:  { gauges: ['speed', 'hp', 'fuel', 'alt', 'vario'], marks: ['horizon'], warn: ['pullup'], status: [], speed: { max: 500, unit: 100 } },
    ground: { gauges: ['speed', 'hp', 'fuel'], marks: [], warn: [], status: [], speed: { max: 100, unit: 20 } },
  };
  W.hudOf = function (craft) {
    const D = W.craftDef(craft), h = Object.assign({}, W.HUD[D.cls] || W.HUD.plane, D.hud || {}), can = new Set();
    for (let i = 0; i < 8; i++) for (const t of D.allowed(i) || []) can.add(t);
    h.missiles = W.MIS_ORDER.some((t) => can.has(t)); h.bombs = !!D.bay || W.BOMB_ORDER.some((t) => can.has(t)); // Waffenfelder nur, wenn das Fahrzeug so etwas tragen kann
    return h;
  };
  W.bayMax = (c) => +W.craftDef(c).bay || 0; // Fassungsvermoegen des Bombenschachts (Kleinbomben)
  W.bayOptions = (c) => { const m = W.bayMax(c); return m ? [0, Math.round(m / 2), m] : [0]; };
  W.bayOf = (L) => Math.min(L.bay || 0, W.bayMax(L.craft));
  W.noBay = (c) => !W.craftDef(c).bay; // Bombenschacht im Flugzeug, Sternenjaeger und Schlachtkreuzer
  W.STAR_X = W.CRAFT.star.x;
  W.STAR_ST = [1, 2, 3, 4, 5, 6];
  W.STAR_TOP = [2, 5];
  W.HELI_ST = [2, 3, 4, 5]; // Hubschrauber: vier Stationen an den Stummelfluegeln, keine Kernwaffen, kein Schacht
  // kind = Waffenart beim Ausloesen, n = Stueck je Station, unit = Masse je Stueck, rack = Masse des Traegers
  W.STORES = {
    none:    { name: 'empty',                   short: '–',          n: 0, unit: 0,   rack: 0,  drag: 0 },
    bomb:    { name: '4 bombs, 250 kg each',    short: 'Bombs',      n: 4, unit: 250, rack: 30, drag: 0.005 },
    cluster: { name: 'Cluster bomb',            short: 'Cluster', n: 1, unit: 240, rack: 0,  drag: 0.003 },
    rockets: { name: 'Rocket pod (11×)',        short: 'Rockets',    n: 11, unit: 20, rack: 100, drag: 0.005 },
    agm:     { name: '3 Maverick (air-to-ground)', short: 'Maverick',   n: 3, unit: 220, rack: 45, drag: 0.005, guided: true },
    arm:     { name: '2 HARM (anti-radar)',     short: 'HARM',       n: 2, unit: 360, rack: 20, drag: 0.004, guided: true },
    aam:     { name: '4 Sidewinder (air-to-air)', short: 'Sidewinder', n: 4, unit: 85, rack: 30, drag: 0.003, guided: true },
    carpet:  { name: 'Bomb bay (small bombs)', short: 'Carpet bombing', n: 0, unit: 0, rack: 0, drag: 0, bay: true }, // im Rumpf, nicht an Stationen
    tank:    { name: 'Drop tank 1100 kg',       short: 'Drop tank', n: 1, unit: 0,   rack: 140, drag: 0.005, tank: true },
    boost:   { name: 'Rocket booster',     short: 'Booster',    n: 1, unit: 0,   rack: 260, drag: 0.004, boost: true },
    abomb:   { name: 'Atomic bomb',             short: 'A-bomb',  n: 1, unit: 500,  rack: 0, drag: 0.005, nuke: true },
    hbomb:   { name: 'Hydrogen bomb',           short: 'H-bomb',    n: 1, unit: 1000, rack: 0, drag: 0.007, nuke: true },
    fbomb:   { name: 'Fusion bomb (giant)',     short: 'Fusion bomb', n: 1, unit: 1800, rack: 0, drag: 0.010, nuke: true },
  };
  // Kurzbeschreibung fuer die Waffenauswahl
  const INFO = { none: 'Leave the slot empty: less weight and drag', bomb: 'Four free-fall bombs, large blast radius', cluster: 'Opens into 24 bomblets, good against columns',
    rockets: 'Eleven unguided rockets, can be fired in a salvo', agm: 'Three guided missiles against ground targets, up to 8 km', arm: 'Two guided missiles, radar targets only, up to 9 km', aam: 'Four guided missiles, air targets only, up to 4 km', boost: 'Extra rocket engine: hold Shift for a burst of speed, burns 40 s, charge shown in percent', tank: 'More fuel (+1100 kg) for long missions, not a weapon',
    abomb: 'Nuclear fission. Destroys everything within 700 m', hbomb: 'Nuclear fusion. Destroys everything within 2 km', fbomb: 'The biggest fusion bomb. Radius 4.8 km – almost the whole island' };
  for (const k in INFO) W.STORES[k].info = INFO[k];
  // Zwei Waffengruppen: Raketen (M feuert, Komma schaltet) und Bomben (B wirft ab, N schaltet), je nach Staerke geordnet
  W.MIS_ORDER = ['aam', 'agm', 'arm', 'rockets'];
  W.BOMB_ORDER = ['bomb', 'cluster', 'abomb', 'hbomb', 'fbomb', 'carpet'];
  W.ORDER = W.MIS_ORDER.concat(W.BOMB_ORDER);
  W.groupOf = (t) => (W.MIS_ORDER.includes(t) ? 'mis' : 'bomb');
  // Bombenschacht im Rumpf: Vorrat waehlbar, bei gehaltenem Abwurf rate Bomben je Sekunde abwechselnd aus zwei Reihen
  W.BAY = { options: [0, 150, 300], unit: 2.7, rate: 12, radius: 14, damage: 120, spread: 2.5 };
  W.TANK = { fuel: 1100 }; // kg je Zusatztank
  W.BOOST = { time: 40, thrust: 200000 }; // je Schubduese 200 kN; alle Duesen brennen gleichzeitig 40 s
  W.boostPods = (stations) => stations.filter((t) => t === 'boost').length;
  W.boostCap = (stations) => (W.boostPods(stations) ? W.BOOST.time : 0);
  W.fuelCap = (stations, craft) => TF.Flight.of(craft).fuelMax + stations.filter((t) => t === 'tank').length * W.TANK.fuel;
  W.HEAVY = [1, 2, 3, 4, 5, 6]; // Kernwaffen an jeder Station unter dem Fluegel (nicht an den Spitzen)
  W.GUN = { name: 'Autocannon', short: 'Cannon', full: 1500, roundMass: 0.7, rate: 30, perShot: 2, speed: 1000, life: 2.2, damage: 7, spread: 0.004, price: 2, vis: 'round' };
  // Bordwaffen zur Wahl (zum Spass): beam = fliegt ohne Geschossfall, twin = feuert aus beiden Fluegelspitzen
  W.GUNS = {
    minigun: W.GUN,
    laser:   { name: 'Beam laser', short: 'Beam laser', full: 1000, roundMass: 0, drain: 80, dps: 110, range: 2500, speed: 3e5, price: 3, beam: true, continuous: true, vis: 'laser' }, // Dauerstrahl: full = Energie, drain je Sekunde
    dlaser:  { name: 'Twin laser', short: 'Twin laser', full: 1000, roundMass: 0, rate: 6, perShot: 2, speed: 2200, life: 1.3, damage: 24, spread: 0.0015, price: 6, beam: true, twin: true, vis: 'laser' },
    tankgun: { name: 'Tank gun 120 mm', short: '120 mm', full: 40, roundMass: 20, rate: 0.35, perShot: 1, speed: 1650, life: 2.6, damage: 380, spread: 0.0006, price: 400, vis: 'round', tankOnly: true, he: true }, // he: Granate explodiert beim Einschlag // nur Kampfpanzer
    railgun: { name: 'Railgun', short: 'Railgun', full: 150, roundMass: 2, rate: 0.7, perShot: 1, speed: 7000, life: 0.572, damage: 450, spread: 0, price: 40, beam: true, vis: 'rail', range: 4000 }, // trifft bis 4 km
  };
  // Zielhilfe der Hauptwaffe: liegt ein Gegner im Kreis um das Zielkreuz (Kegel um die Nase), zielt die Waffe selbst
  // auf ihn, mit Vorhalt fuer seine Bewegung, die eigene Fahrt und (bei Geschossen mit Fall) die Schwerkraft.
  W.AUTOAIM = { cone: 0.1, range: 1800 }; // range: Kanone und Laser; Waffen mit groesserer Reichweite (Railgun) zielen weiter
  // Schlachtkreuzer: Geschuetztuerme oben, unten und an beiden Seiten feuern selbst auf Gegner in ihrem Halbraum
  // (Lage im Schiff: x rechts, y oben, z hinten; n: Richtung, in die der Turm schauen kann)
  W.SHIP_TURRETS = [];
  for (const side of [1, -1]) for (const [z, x, h] of [[-95, 9, 4.3], [0, 12, 6.3], [95, 9, 6.1]]) for (const sx of [-1, 1]) W.SHIP_TURRETS.push({ x: sx * x, y: side * h, z, n: { x: 0, y: side, z: 0 } });
  W.SHIP_GUNS = ['minigun', 'laser', 'dlaser', 'railgun']; // je Turm waehlbar (oder 'none')
  W.SHIP_DEFAULT = ['dlaser', 'dlaser', 'laser', 'laser', 'railgun', 'railgun', 'minigun', 'minigun', 'railgun', 'railgun', 'dlaser', 'dlaser']; // 0-5 oben, 6-11 unten
  W.shipGunsOf = (l) => { const g = Array.isArray(l && l.shipGuns) && l.shipGuns.length === 12 ? l.shipGuns : W.SHIP_DEFAULT; return g.map((k) => (W.SHIP_GUNS.includes(k) ? k : 'none')); };
  // Turmwerte aus der Bordwaffe: hoechstens 8 Schuss/s, Schaden je Sekunde wie die Waffe
  W.turretOf = (k) => { const G = W.GUNS[k], rate = G.continuous ? 5 : Math.min(8, G.rate * (G.perShot || 1)), dps = G.continuous ? G.dps : G.rate * (G.perShot || 1) * G.damage;
    return { range: W.gunReach(G), rate, damage: dps / rate, speed: G.continuous ? 6000 : G.speed, vis: G.vis, rail: G.vis === 'rail' }; };
  W.TURRET = { cone: -0.15 };
  W.SHELL = { radius: 12, damage: 120 }; // Sprenggranate der Panzerkanone: Feuerball und Splitter im Umkreis
  W.gunsFor = (craft) => Object.keys(W.GUNS).filter((k) => (W.craftDef(craft).heavyGun ? k !== 'minigun' : !W.GUNS[k].tankOnly)); // Panzer: 120 mm statt Bordkanone
  // Kaufpreise der Fahrzeuge (Soeldner: einmal kaufen, dann gehoert es dem Spieler; der Erdkaempfer ist frei)
  W.PRICES = { jet: 0, bike: 15000, tub: 10000, roadster: 5000, trike: 3000, booth: 25000, heli: 30000, tank: 40000, heavy: 90000, bus: 50000, star: 80000, freighter: 150000, ship: 400000 };
  W.priceOf = (craft) => W.PRICES[W.craftOf(craft)] || 0;
  // Zweite Hauptwaffe (Fahrzeuge mit guns: 2, z. B. Sternenfrachter): eigener Typ, eigener Vorrat, eigene Muendung
  function setGun2(p, loadout) {
    p.gunType2 = W.craftDef(p.craft).guns === 2 ? W.gunFor(p.craft, loadout.gunType2 || loadout.gunType) : null;
    p.gun2 = p.gunType2 ? (loadout.gunFull ? 1 : 0.5) * W.GUNS[p.gunType2].full : 0; p.gunTimer2 = 0;
  }
  W.gunFor = (craft, g) => (W.gunsFor(craft).includes(g) ? g : W.craftDef(craft).heavyGun ? 'tankgun' : 'minigun');
  W.gunReach = (G) => (G.range ? G.range : G.speed * G.life); // Kanone 2,2 km, Doppellaser 2,9 km, Beam-Laser 2,5 km, Railgun 4 km
  W.aimRange = (G) => Math.max(W.AUTOAIM.range, G.vis === 'rail' ? G.range : 0);
  W.autoAimTarget = function (world, p, from, f) { // nur auswaehlen (auch fuer die Anzeige)
    if (p.sk && !p.sk.autoaim) return null; // Zielhilfe ist ein Skill
    const G = W.gunOf(p); let best = null, bestAng = W.AUTOAIM.cone;
    for (const t of world.targets) {
      if (!t.alive || W.TYPES[t.type].civil) continue;
      const c = targetCenter(t), d = M.sub(c, from), dist = M.len(d);
      if (dist > Math.min(W.aimRange(G), W.gunReach(G), W.radarRange(p)) || dist < 40) continue;
      const ang = Math.acos(M.clamp(M.dot(d, f) / dist, -1, 1));
      if (ang < bestAng) { bestAng = ang; best = { t, c, dist }; }
    }
    return best;
  };
  // Auto-Fire (Skill): liegt ein Gegner unter dem Zielkreuz und in Reichweite? Mit Auto-Aim genuegt der Zielkreis.
  W.underAim = function (world, p, from, f) {
    const reach = W.gunReach(W.gunOf(p));
    for (const t of world.targets) {
      if (!t.alive || W.TYPES[t.type].civil) continue;
      const c = targetCenter(t), d = M.sub(c, from), dist = M.len(d);
      if (dist > reach || dist < 40) continue;
      const ang = Math.acos(M.clamp(M.dot(d, f) / dist, -1, 1));
      if (ang < (p.sk.autoaim && dist < W.aimRange(W.gunOf(p)) ? W.AUTOAIM.cone : Math.max(0.012, Math.atan2(W.TYPES[t.type].r, dist)))) return true;
    }
    return false;
  };
  W.autoAim = function (world, p, from, f) {
    const G = W.gunOf(p), ac = p.ac, best = W.autoAimTarget(world, p, from, f);
    if (!best) { p.aimTrack = null; return null; }
    const tr = p.aimTrack, now = world.time;
    let tv = { x: 0, y: 0, z: 0 };
    if (tr && tr.id === best.t.id && now > tr.time) tv = M.mul(M.sub(best.c, tr.c), 1 / (now - tr.time));
    if (!tr || tr.id !== best.t.id || now - tr.time > 0.1) p.aimTrack = { id: best.t.id, c: best.c, time: now, v: tv }; else tv = tr.v || tv;
    if (G.continuous) return { target: best.t, dir: M.norm(M.sub(best.c, from)) }; // Strahl trifft sofort
    const rel = M.sub(tv, ac.vel); let aim = best.c;
    for (let i = 0; i < 3; i++) { // Flugzeit iterieren
      const tof = M.len(M.sub(aim, from)) / G.speed;
      aim = M.add(best.c, M.mul(rel, tof)); aim.y += (G.beam ? 0 : 0.5 * 9.81 * tof * tof);
    }
    return { target: best.t, dir: M.norm(M.sub(aim, from)), aim };
  };
  const gunMemo = {};
  W.gunOf = (o) => { // o: Spieler oder Beladung; beim Spieler mit dem Skill Reichweite (laengere Flugzeit bzw. Strahllaenge)
    const k = (o && o.gunType) || 'minigun', G = W.GUNS[k] || W.GUN, r = o && o.sk ? o.sk.range : 1; if (!r || r === 1) return G;
    const key = k + ':' + r; return gunMemo[key] || (gunMemo[key] = Object.assign({}, G, G.range ? { range: G.range * r } : {}, G.life ? { life: G.life * r } : {}));
  };
  W.BOMB = { radius: 45, damage: 400 };
  W.BOMBLET = { radius: 18, damage: 130, count: 24, burstHeight: 140, spread: 40 }; // spread: Trefferradius am Boden fuer die Anzeige (Streuung ~22 m + Sprengradius 18 m)
  // Kernwaffen (zum Spass, Reichweiten auf die kleine Insel zugeschnitten). Fallen am Bremsschirm:
  // sink = Sinkgeschwindigkeit m/s, damit das Flugzeug wegkommt. self = Schaden am Flugzeug im Zentrum
  W.NUKES = {
    abomb: { radius: 700,  damage: 4000, self: 260, sink: 32, crater: 150, depth: 35 },
    hbomb: { radius: 2000, damage: 4000, self: 320, sink: 26, crater: 350, depth: 70 },
    fbomb: { radius: 4800, damage: 4000, self: 400, sink: 22, crater: 700, depth: 120 },
  };
  W.ROCKET = { radius: 14, damage: 170, burn: 1.2, accel: 420, life: 7, seek: { range: 600, cone: 0.6, turn: 3.5 } };
  // Raketen: Ziele bis 600 m vor der Nase; jede Rakete nimmt ein eigenes, noch nicht beschossenes Ziel
  W.rocketTargets = function (world, p) {
    const ac = p.ac, f = p.lastInput && p.lastInput.lookBack ? M.rot(ac.q, { x: 0, y: 0, z: 1 }) : W.aimDir(p), S = W.ROCKET.seek, out = [];
    const claimed = new Set(world.shots.filter((s) => s.kind === 'rocket' && s.owner === p.id && s.target !== null).map((s) => s.target));
    for (const t of world.targets) {
      if (!t.alive || W.TYPES[t.type].civil) continue;
      const c = { x: t.x, y: t.y + W.TYPES[t.type].h, z: t.z }, d = M.sub(c, ac.pos), L = M.len(d);
      if (L > S.range || L < 20) continue;
      const ang = Math.acos(M.clamp(M.dot(M.mul(d, 1 / L), f), -1, 1));
      if (ang <= S.cone) out.push({ t, ang, claimed: claimed.has(t.id) });
    }
    return out.sort((a, b) => a.ang - b.ang);
  };
  W.MIS_TURN_SPEED = 280; // m/s: schneller fliegt keine Lenkwaffe, solange sie noch umkehrt
  W.MIS_ARC = 0.3; // Anteil der Wendigkeit auf Entfernung (ueber 2 km): Lenkwaffen fliegen weite Boegen
  // Lenkwaffen: seek = welche Ziele, cone = Erfassungswinkel (rad), turn = Wendigkeit (rad/s)
  W.MISSILES = {
    agm: { seek: 'ground', range: 8000, cone: 0.45, speed: 320, accel: 180, turn: 0.9, radius: 12, damage: 330, life: 40 },
    arm: { seek: 'radar',  range: 9000, cone: 0.58, speed: 600, accel: 320, turn: 0.8, radius: 15, damage: 260, life: 30 },
    aam: { seek: 'air',    range: 4000, cone: 0.52, speed: 750, accel: 450, turn: 2.6, radius: 12, damage: 140, life: 9, prox: 18 }, // Reichweite begrenzt: 9 s Flug, Annaeherungszuender 18 m
  };
  // Action cam (inp.drop): die Lenkwaffe faellt erst antriebslos vom Fahrzeug weg und zuendet dann (time s, push m/s nach unten, clear = Mindesthoehe m, kick m/s beim Zuenden)
  W.MIS_DROP = { time: 0.5, push: 2.5, clear: 15, kick: 30 };
  W.DEFAULT_LOADOUT = { stations: ['aam', 'agm', 'rockets', 'bomb', 'bomb', 'rockets', 'arm', 'aam'], gunFull: true, bay: 150, difficulty: 'mittel' };
  // Was an einer Station haengen darf
  W.allowed = (i, craft) => W.craftDef(craft).allowed(i);

  // ---------- Gegnerfeuer, Schwierigkeit, Eigenes Flugzeug ----------
  // gun: Reichweite m, Schuss/s, Schaden je Treffer, Geschossgeschwindigkeit, Streuung rad; cone = nur nach vorn (Jagdflugzeug)
  W.ENEMY_GUNS = {
    // Flak schiesst Granaten mit Zeitzuender: sie platzen in der Naehe (burst = Sprengradius m, fuse = Zuenderfehler), kein Volltreffer noetig
    flak:   { range: 1700, rate: 5,  dmg: 12, speed: 900, spread: 0.045, burst: 24, fuse: 0.16 },
    panzer: { range: 900,  rate: 4,  dmg: 2, speed: 800, spread: 0.030 },
    heli:   { range: 1200, rate: 6,  dmg: 3, speed: 850, spread: 0.022 },
    jet:    { range: 900,  rate: 10, dmg: 4, speed: 950, spread: 0.015, cone: 0.25 },
    flakwagen: { range: 1700, rate: 5, dmg: 12, speed: 900, spread: 0.045, burst: 24, fuse: 0.16 },
    kanonenwagen: { range: 3000, rate: 0.3, dmg: 40, speed: 750, spread: 0.012, burst: 32, fuse: 0.05 }, // Schienengeschuetz: weit, selten, schwer
    jagdpanzer: { range: 900, rate: 4, dmg: 2, speed: 800, spread: 0.030 },
  };
  // Feuerstoesse: so lange schiessen, so lange Pause
  W.BURST = { on: 1.2, off: 2.4 };
  W.ARMOR = 0.5; // eigenes Flugzeug haelt doppelt so viel aus: Schaden durch Gegnerfeuer halbiert
  W.DIFFICULTY = {
    aus:    { name: 'Practice (enemies hold fire)', spread: 1, dmg: 0, rate: 0 }, // nur fuer Tests, nicht im Menue
    gott:   { name: 'Invulnerable', spread: 1.0, dmg: 1.0, rate: 1.0, god: true, info: 'Enemies shoot as on Medium, but you take no damage and cannot crash. For sightseeing and trying weapons.' }, // Gegner schiessen, man nimmt keinen Schaden
    leicht: { name: 'Easy', spread: 1.9, dmg: 0.6, rate: 0.7, info: 'Enemies aim badly, fire slower and hit for 40 % less. Good for learning to fly.' },
    mittel: { name: 'Medium', spread: 1.0, dmg: 1.0, rate: 1.0, info: 'The standard: flak and fighters hurt, but a careful pilot gets home.' },
    schwer: { name: 'Hard', spread: 0.6, dmg: 1.4, rate: 1.3, info: 'Enemies aim much better, fire 30 % faster and hit 40 % harder. More fighters take off from the air base.' },
  };
  W.HIT_RADIUS = 6;                       // Trefferkugel des eigenen Flugzeugs
  W.FUEL = { idle: 0.25, full: 4.0 };     // Verbrauch kg/s im Leerlauf und bei Vollschub
  W.SERVICE = { hp: 15, fuel: 150, gun: 60, store: 1.5 }; // Wartung: je Sekunde bzw. Sekunden je Aussenlast
  // Wartungsflaeche = Vorfeld vor den Hallen
  // ---------- Skills: mit Geld gekaufte Verbesserungen (bleiben ueber alle Einsaetze) ----------
  // Grundwerte: Stufe 0 bis max, jede Stufe bringt per Prozent und kostet cost x Stufe. Faehigkeiten (feature): einmal kaufen.
  // Ein neuer Skill: Eintrag hier und die Stelle, an der sein Wert wirkt (p.sk.<id>: Faktor bzw. true/false).
  W.SKILLS = {
    speed:    { name: 'Engine tuning',    per: 3,  max: 10, cost: 3000, text: '% top speed' },
    armor:    { name: 'Armour plating',   per: 5,  max: 10, cost: 3000, text: '% health' },
    ammo:     { name: 'Ammunition belts', per: 5,  max: 10, cost: 2000, text: '% main weapon ammunition and bomb bay' },
    fuel:     { name: 'Fuel tanks',       per: 5,  max: 10, cost: 1500, text: '% fuel' },
    regen:    { name: 'Self-repair',      per: 1,  max: 10, cost: 4000, text: '% health every 10 seconds', add: true },
    firerate: { name: 'Fast loader',      per: 3,  max: 10, cost: 3000, text: '% rate of fire of the main weapon' },
    booster:  { name: 'Booster fuel',     per: 10, max: 10, cost: 1500, text: '% booster burn time' },
    bounty:   { name: 'Negotiator',       per: 5,  max: 10, cost: 2500, text: '% bounty for everything destroyed' },
    range:    { name: 'Long barrels',     per: 4,  max: 10, cost: 2500, text: '% range of the main weapon' },
    radar:    { name: 'Radar',            per: 5,  max: 10, cost: 2500, text: '% radar range (4 km at the start): target markers, missile lock and auto-aim only work inside it' },
    autoaim:  { name: 'Auto-aim',         feature: true, cost: 15000, text: 'The main weapon aims by itself at the enemy inside the aiming circle. You pull the trigger.' },
    autofire: { name: 'Auto-fire',        feature: true, cost: 25000, text: 'The main weapon fires by itself as soon as an enemy is under the crosshair. With Auto-aim it aims and fires alone.' },
    sniper:   { name: 'Binoculars',       feature: true, cost: 12000, text: 'Hold the middle mouse button (or Z) for a four-times zoom: aim calmly at targets far away. The mouse turns slower while you zoom.' },
    rescue:   { name: 'Emergency repair', feature: true, cost: 20000, text: 'Once per flight: instead of being shot down you are patched up to 50 % health.' },
  };
  W.RADAR = 4000; // Grundreichweite des Bordradars in m; ausserhalb gibt es keine Zielmarken, keine Erfassung, keine Zielhilfe
  W.radarRange = (p) => W.RADAR * ((p && p.sk && p.sk.radar) || 1);
  W.skillLevel = (skills, id) => { const S = W.SKILLS[id], n = Math.floor(+(skills && skills[id]) || 0); return S ? M.clamp(n, 0, S.feature ? 1 : S.max) : 0; };
  W.skillCost = (id, level) => (W.SKILLS[id].feature ? W.SKILLS[id].cost : W.SKILLS[id].cost * level); // Preis der Stufe level
  W.skillSpent = (skills) => Object.keys(W.SKILLS).reduce((sum, id) => { for (let l = 1; l <= W.skillLevel(skills, id); l++) sum += W.skillCost(id, l); return sum; }, 0);
  // Wirkung der Skills als Faktoren. Ohne Angabe (Tests, alte Aufrufe): alles 1, Zielhilfe an wie frueher.
  W.skillSet = function (skills) {
    const k = {};
    for (const id of Object.keys(W.SKILLS)) { const S = W.SKILLS[id], l = W.skillLevel(skills, id); k[id] = S.feature ? l > 0 : S.add ? l * S.per : 1 + (l * S.per) / 100; }
    if (!skills) { k.autoaim = true; k.radar = 3; } // ohne Angabe (alte Tests): Zielhilfe an, Radar reicht ueber jede Waffe hinaus
    return k;
  };
  // Schlachtkreuzer: Munition der Geschuetztuerme je Waffenart (ein Vorrat fuer alle Tuerme dieser Art)
  W.TURRET_STOCK = 0.25; // je Turm ein Viertel des Vorrats der Bordwaffe
  function turretPool(p) {
    p.pool = null; if (!W.SHIP_TURRETS.length || p.craft !== 'ship') return;
    p.pool = {}; for (const k of p.shipGuns) if (k !== 'none') p.pool[k] = (p.pool[k] || 0) + Math.round(W.GUNS[k].full * W.TURRET_STOCK * p.sk.ammo);
    p.fullPool = Object.assign({}, p.pool);
  }
  // Vorrat je Waffenart fuer die Anzeige: Bordwaffe und Tuerme derselben Art zusammen
  W.ammoByGun = function (p) {
    const out = {}; out[p.gunType] = p.gun; if (p.gunType2) out[p.gunType2] = (out[p.gunType2] || 0) + p.gun2; if (p.pool) for (const k in p.pool) out[k] = (out[k] || 0) + p.pool[k];
    return out;
  };
  function skillScale(p) { // Munition, Schacht, Booster und Tempo nach den Skills (nach dem Beladen aufrufen)
    const k = p.sk; p.gun2 = Math.round((p.gun2 || 0) * k.ammo); p.gun = Math.round(p.gun * k.ammo); p.bay = Math.round(p.bay * k.ammo);
    p.boostMax *= k.booster; p.boost = p.boostMax; p.ac.spdK = k.speed; p.rescued = false; turretPool(p);
  }
  function hurt(world, p, amount) { // Schaden am Spieler: Panzerung (Skill) mindert, Notreparatur faengt einmal ab
    if (p.ac.invulnerable) return;
    p.hp = Math.max(0, p.hp - amount * (1 - W.protectOf(p.craft) / 100) / p.sk.armor);
    if (p.hp <= 0 && p.sk.rescue && !p.rescued) { p.rescued = true; p.hp = 50; world.events.push({ type: 'message', owner: p.id, text: 'Emergency repair: back to 50 % health' }); }
  }
  W._hurt = hurt; // fuer Tests

  // ---------- Geld (Credits). p.money === null bedeutet freies Spiel ohne Geld ----------
  W.MONEY = {
    start: 70000,
    stores: { none: 0, bomb: 3000, cluster: 2500, rockets: 3000, agm: 12000, arm: 8000, aam: 8000, tank: 1500, boost: 4000, abomb: 60000, hbomb: 150000, fbomb: 400000 },
    // (Treibstoff, Munition, Reparatur und Kleinbomben kosten nichts)
    reward: { panzer: 6000, lkw: 2000, flak: 8000, halle: 5000, tanklager: 5000, baracke: 1500, radar: 10000, heli: 9000, jet: 15000,
              wohnhaus: 1000, kirche: 2000, hochhaus: 3000, lok: 8000, waggon: 1500, flakwagen: 8000, kanonenwagen: 15000, bahnhof: 2000, hangar: 8000, jagdpanzer: 6000, bruecke: 10000 }, // Soeldner: alles Zerstoerte bringt Geld, auch zivile Gebaeude
    civil: 0,                             // frueher Abzug je zivilem Gebaeude; Soeldner bekommen jetzt Geld dafuer
    won: 20000,                           // Praemie fuer den erfuellten Auftrag samt Landung
  };
  W.fmt = (n) => (n < 0 ? '−' : '') + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+$)/g, ',') + ' Cr';
  const fuelOf = (loadout) => W.fuelCap(loadout.stations, loadout.craft) * (loadout.fuel === undefined ? 1 : loadout.fuel);
  const gunL = (loadout) => W.GUNS[W.gunFor(loadout.craft, loadout.gunType)]; // Bordwaffe passend zum Fahrzeug
  const roundsOf = (loadout) => (loadout.gunFull ? gunL(loadout).full : gunL(loadout).full / 2);
  // Schon bezahlte Stationen (Kaufen in der Waffenliste): loadout.paid[i] = gekaufter Typ; solange er noch drin ist, kostet er beim Start nichts mehr
  // Geld: bezahlt wird nur beim Kauf (Fahrzeug, Waffe im Slot, Skills) im Menue – die Simulation zieht nie Geld ab. Tanken, Munition, Reparatur und Nachladen sind frei.
  // Am Boden auf dem Flugplatz neu bewaffnen (Pause -> Bewaffnung aendern): neue Beladung voll, Kosten wie beim Start
  W.canRearm = (p) => p.ac.onGround && !p.ac.crashed && p.ac.speed < 3 && TF.Terrain.nearAirfield(p.ac.pos.x, p.ac.pos.z); // auch auf dem Gras rund um den Platz
  W.rearm = function (world, id, loadout) {
    const p = world.players[id], craft = W.craftOf(loadout.craft === undefined ? p.craft : loadout.craft), fuelFrac = p.fuelMax ? p.fuel / p.fuelMax : 1, changed = craft !== p.craft;
    if (changed) { // anderes Fahrzeug gewaehlt: steht an derselben Stelle, gleiche Richtung; Zustand und Tankfuellung (in Prozent) bleiben
      const o = p.ac, n = F.create(o.pos.x, TF.Terrain.surfaceAt(o.pos.x, o.pos.z) + F.of(craft).gearHeight, o.pos.z, M.toEuler(o.q).yaw, craft);
      n.invulnerable = o.invulnerable; n.noCrash = o.noCrash; p.ac = n; p.craft = craft;
    }
    p.stations = loadout.stations.slice(); p.left = p.stations.map((t) => W.STORES[t].n); // der Hangar laedt alles voll
    p.shipGuns = W.shipGunsOf(loadout);
    setGun2(p, loadout); p.gunType = W.gunFor(p.craft, loadout.gunType); p.gun = roundsOf(loadout); p.bay = W.bayOf(Object.assign({}, loadout, { craft: p.craft }));
    p.boostMax = W.boostCap(p.stations); p.boost = p.boostMax;
    if (loadout.skills !== undefined) p.sk = W.skillSet(loadout.skills);
    skillScale(p);
    p.fuelMax = W.fuelCap(p.stations, p.craft) * p.sk.fuel; p.fuel = p.fuelMax; p.hp = 100; // Hangar: vollgetankt und repariert
    p.full = { left: p.stations.map((t) => W.STORES[t].n), gun: p.gun, gun2: p.gun2, bay: p.bay };
    p.bombW = p.misW = null; W.fixSel(p); p.weapon = p.misW || p.bombW || 'bomb'; p.selSeen = p.weapon; // Raketen zuerst: eine Bombe am Boden traefe einen selbst
    W.updateMass(p);
  };
  // Hangar nach der Landung: alles gratis voll (Belohnung fuers Landen) – Zustand, Tank, Booster, Munition, alle Stationen, Bombenschacht
  W.service = function (p) {
    p.hp = 100; p.fuel = p.fuelMax; p.boost = p.boostMax;
    if (p.full) { p.left = p.full.left.slice(); p.gun = p.full.gun; if (p.full.gun2 !== undefined) p.gun2 = p.full.gun2; p.bay = p.full.bay; }
    if (p.pool && p.fullPool) for (const k in p.fullPool) p.pool[k] = p.fullPool[k];
    W.updateMass(p);
  };

  // ---------- Spielmodi ----------
  // karriere: Auftrag, begrenzte Vorraete, kein Geld. soeldner: Auftrag mit Geld. frei: unendlich Munition, zum Spass.
  W.MODES = {
    karriere: { name: 'Career', info: 'Each mission gives you its vehicle. Arm it as you like and complete the mission; money does not matter.' },
    soeldner: { name: 'Mercenary', info: 'Buy vehicles and weapons, earn a bounty for everything you destroy. Fuel, ammo and repairs are free.', money: true },
    frei:     { name: 'Free play', info: 'Just for fun: unlimited ammo and fuel, no money.', infinite: true },
  };

  W.inService = function (x, z) {
    const A = TF.Terrain.AIRFIELD;
    const v = A.svc || [-275, -125, -60, 360]; // Wartungsflaeche relativ zum Platz (Traeger: schmaler Streifen neben der Bahn)
    return x > A.x + v[0] && x < A.x + v[1] && z > A.z + v[2] && z < A.z + v[3];
  };

  // ---------- Zieltypen: r = Trefferkugel, h = Hoehe der Kugelmitte ----------
  W.TYPES = {
    panzer: { name: 'Tank', hp: 100, r: 5, h: 1.6, primary: true },
    lkw:    { name: 'Truck', hp: 40, r: 4.5, h: 1.6 },
    flak:   { name: 'Flak tank', hp: 70, r: 5, h: 2 },
    halle:  { name: 'Depot hall', hp: 220, r: 13, h: 5, primary: true, building: true },
    tanklager: { name: 'Fuel tank', hp: 80, r: 7, h: 4, primary: true, building: true },
    baracke: { name: 'Barracks', hp: 120, r: 9, h: 3, building: true },
    radar:  { name: 'Radar tower', hp: 90, r: 6, h: 8, radar: true, building: true }, // fuehrt alle Gegner; Ziel der HARM
    heli:   { name: 'Helicopter', hp: 45, r: 7, h: 0, air: true },
    wohnhaus: { name: 'House', hp: 60, r: 7, h: 3, civil: true },
    hochhaus: { name: 'High-rise', hp: 200, r: 10, h: 14, top: 30, civil: true },
    kirche:   { name: 'Church', hp: 120, r: 9, h: 8, top: 18, civil: true },
    jet:    { name: 'Fighter jet', hp: 60, r: 8, h: 0, air: true },
    lok:    { name: 'Locomotive', hp: 160, r: 7, h: 3 },          // Zuege: faellt die Lok aus, steht der Zug
    waggon: { name: 'Freight car', hp: 60, r: 6.5, h: 2.6 },
    flakwagen: { name: 'Flak car', hp: 80, r: 6.5, h: 3 },
    kanonenwagen: { name: 'Rail gun car', hp: 150, r: 7, h: 3.5 },
    bahnhof: { name: 'Station', hp: 150, r: 11, h: 5, civil: true },
    hangar: { name: 'Hangar', hp: 220, r: 17, h: 8, building: true }, // Militaerbasis: solange ein Hangar steht, kommt Verstaerkung
    jagdpanzer: { name: 'Hunter tank', hp: 100, r: 5, h: 1.6 },    // faehrt von der Basis auf den Spieler zu
    bruecke: { name: 'Bridge', hp: 260, r: 40, h: 0, building: true }, // ein Brueckenfeld (80 m) zwischen zwei Inseln
  };
  // Auftraege: welche Zieltypen Hauptziele sind. random: zufaellige Insel mit zufaelliger Besatzung (nur freies Spiel).
  W.MISSIONS = {
    strike: { name: 'Strike in the north', info: 'Destroy the tank column, the depot halls and the fuel tanks', primary: ['panzer', 'halle', 'tanklager'], seed: 7, craft: 'jet' },
    rails:  { craft: 'heli', name: 'Iron road', info: 'Stop all three trains (locomotives, rail guns and flak cars) and level the hangars of the air base', primary: ['lok', 'kanonenwagen', 'flakwagen', 'hangar'], seed: 31, armoured: true, layout: 'twin' }, // Zwillingsinsel mit Meeresarm, dritter Panzerzug, Flak an den Bahnhoefen
    carrier: { craft: 'star', name: 'Island hopping', info: 'Take off from the carrier, cut the bridges between the islands and destroy the radar, the depot and the outposts', primary: ['bruecke', 'radar', 'halle', 'tanklager'], seed: 53, layout: 'isles' },
    random: { name: 'Random island', info: 'A new island with unknown defences every time. Scout it and destroy the main targets', primary: null, random: true, craft: 'jet' },
  };
  W.isPrimary = (world, t) => world.mission.primary.includes(t.type);
  W.TRAIN = { speed: 24, accel: 1.2, brake: 2.5, gap: 15, wait: 12 }; // m/s, m/s2, Wagenabstand m, Halt am Bahnhof s
  // Nachschub auf Knopfdruck (W.spawnWave): Obergrenzen fuer gleichzeitig Lebende (Rechenzeit, Datenmenge im Mehrspieler) und die Zuege zur Auswahl
  W.SPAWN = { maxAlive: 420, maxJets: 12, maxTanks: 16, maxHelis: 10, maxTrains: 5,
    trains: [['lok', 'flakwagen', 'waggon', 'waggon'], ['lok', 'kanonenwagen', 'flakwagen', 'waggon'], ['lok', 'waggon', 'flakwagen', 'waggon', 'waggon']] };
  W.BASE = { every: 60, jets: 4, tanks: 4, tankSpeed: 11, standoff: 500 }; // Welle alle 60 s; Obergrenzen lebender Verstaerkung (Jaeger x Schwierigkeit)

  function rnd(world) { // eigener Zufall im Zustand -> auf allen Rechnern gleich
    world.rng = (Math.imul(world.rng, 1664525) + 1013904223) | 0;
    return (world.rng >>> 0) / 4294967296;
  }

  // Punkt auf der Strasse nach Weglaenge s
  W.roadPoint = function (s) {
    const R = TF.Terrain.ROAD;
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i], b = R[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (s <= L || i === R.length - 2) {
        const t = M.clamp(s / L, 0, 1);
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: Math.atan2(-(b.x - a.x), -(b.z - a.z)) };
      }
      s -= L;
    }
  };
  W.roadLength = () => TF.Terrain.ROAD.reduce((s, p, i, R) => (i ? s + Math.hypot(p.x - R[i - 1].x, p.z - R[i - 1].z) : 0), 0);

  W.create = function (opts) {
    opts = opts || {};
    const Te = TF.Terrain;
    const MI0 = W.MISSIONS[opts.mission] || W.MISSIONS.strike, seed = opts.seed || 7;
    const layout = opts.layout || MI0.layout || (MI0.random ? ['classic', 'twin'][seed % 2] : 'classic'); // Zufallsinsel: Grundriss aus dem Startwert
    if (Te.key !== seed + ':' + layout) Te.init(seed, layout);
    Te.resetCraters();
    const world = { noBounds: !!opts.noBounds, craters: [], burns: [], felled: {}, seed: Te.seed, layout, difficulty: W.DIFFICULTY[opts.difficulty] ? opts.difficulty : 'mittel', time: 0, rng: Te.seed * 7919, nextId: 1, players: {}, targets: [], shots: [], events: [], mission: { state: 'fly', left: 0, civil: 0, id: W.MISSIONS[opts.mission] ? opts.mission : 'strike', primary: [] } };
    const MI = W.MISSIONS[world.mission.id];
    const add = (type, x, z, heading, extra) => {
      const T = W.TYPES[type];
      world.targets.push(Object.assign({ id: world.nextId++, type, x, y: Te.heightAt(x, z), z, heading: heading || 0, hp: T.hp, alive: true }, extra));
    };
    const depot = Te.SITES[0], post = Te.SITES[1];
    add('halle', depot.x - 60, depot.z - 40, 0.3); add('halle', depot.x + 10, depot.z - 70, 0.3); add('halle', depot.x + 70, depot.z + 30, 1.2);
    add('tanklager', depot.x - 70, depot.z + 60); add('tanklager', depot.x - 40, depot.z + 85);
    add('lkw', depot.x + 20, depot.z + 10, 0.9); add('lkw', depot.x + 32, depot.z + 16, 0.9);
    for (let i = 0; i < 6; i++) add('baracke', post.x - 90 + (i % 3) * 70, post.z - 60 + Math.floor(i / 3) * 90, 0.15);
    add('radar', post.x + 150, post.z - 20);
    add('flak', depot.x + 120, depot.z - 60, 0.4); add('flak', post.x - 160, post.z + 60, 2.0);
    // Hubschrauber kreisen ueber Depot und Stellung
    add('heli', depot.x, depot.z, 0, { cx: depot.x, cz: depot.z, rad: 420, ang: 0, alt: depot.elev + 150 });
    add('heli', post.x, post.z, 0, { cx: post.x, cz: post.z, rad: 520, ang: 2.5, alt: post.elev + 190 });
    // Zwei Jagdflugzeuge patrouillieren in weitem Kreis ueber der Inselmitte
    for (const [ang, alt] of [[1.0, 750], [1.0 + Math.PI, 900]]) {
      const cx = 300, cz = -1800, rad = 2600;
      add('jet', cx + Math.cos(ang) * rad, cz + Math.sin(ang) * rad, 0, { px: cx, pz: cz, rad, alt, a: ang + Math.PI / 2, spd: 110 });
      world.targets[world.targets.length - 1].y = alt;
    }
    // Zivile Orte: Haeuser im Raster, Hochhaeuser und Kirche in der Mitte. Keine Ziele!
    for (const town of Te.TOWNS) {
      const s = Te.SITES[town.site]; let towers = town.towers;
      for (let c = 0; c < town.cols; c++) for (let r = 0; r < town.rows; r++) {
        const x = s.x + (c - (town.cols - 1) / 2) * town.gap, z = s.z + (r - (town.rows - 1) / 2) * town.gap;
        const mid = Math.abs(c - (town.cols - 1) / 2) < 1.6 && Math.abs(r - (town.rows - 1) / 2) < 1.1;
        if (c === 0 && r === 0) add('kirche', x, z, 0);
        else if (mid && towers > 0) { towers--; add('hochhaus', x, z, 0); }
        else if (rnd(world) > 0.12) add('wohnhaus', x + (rnd(world) - 0.5) * 14, z + (rnd(world) - 0.5) * 14, rnd(world) > 0.5 ? 0 : Math.PI / 2);
      }
    }
    // Kolonne: 4 Panzer und 2 Lastwagen fahren die Strasse entlang zum Depot
    ['panzer', 'panzer', 'lkw', 'panzer', 'lkw', 'panzer'].forEach((type, i) => {
      const s = 700 - i * 45, p = W.roadPoint(s);
      add(type, p.x, p.z, p.heading, { s, speed: 6 });
    });
    // Bahnhoefe (zivil) an den Halten der Orte
    for (const st of Te.railStops()) if (st.house) { const p = Te.railPoint(st.s), nx = Math.cos(p.heading), nz = -Math.sin(p.heading); add('bahnhof', p.x + nx * 17, p.z + nz * 17, p.heading); }
    // Zuege auf dem Ring: Lok voraus, dahinter Wagen im Abstand W.TRAIN.gap
    world.trains = [];
    const TRAINS = [[0, ['lok', 'kanonenwagen', 'flakwagen', 'waggon', 'waggon', 'flakwagen', 'waggon']], [Te.railLength() / 2, ['lok', 'waggon', 'waggon', 'flakwagen', 'waggon', 'waggon']]];
    if (MI.armoured) { // Iron road: ein dritter, schwer bewaffneter Zug und Flak an jedem Bahnhof
      TRAINS.push([Te.railLength() * 0.78, ['lok', 'kanonenwagen', 'flakwagen', 'flakwagen', 'kanonenwagen']]);
      for (const st of Te.railStops()) { const q = Te.railPoint(st.s); add('flak', q.x + Math.cos(q.heading) * 45 + 30, q.z + Math.sin(q.heading) * 45 + 30, rnd(world) * 6); }
    }
    TRAINS.slice(0, MI.armoured ? 3 : Te.L.trains).forEach(([s0, cars], k) => {
      const tr = { s: s0, speed: 0, wait: W.TRAIN.wait * (k ? 0.5 : 1), last: -1, cars: [] };
      cars.forEach((type, i) => { const rs = s0 - i * W.TRAIN.gap, p = Te.railPoint(rs); add(type, p.x, p.z, p.heading, { rs, train: k }); tr.cars.push(world.targets[world.targets.length - 1].id); });
      world.trains.push(tr);
    });
    // Bruecken zwischen Inseln: entlang der Verbindungslinie das Wasser suchen und mit Feldern von 80 m ueberspannen
    for (const [ia, ib] of Te.L.bridges) { const a = Te.L.ISLANDS[ia], b = Te.L.ISLANDS[ib], L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      let s0 = -1, s1 = -1; for (let d = 0; d <= L; d += 10) if (Te.heightAt(a.x + ux * d, a.z + uz * d) < 3) { if (s0 < 0) s0 = d; s1 = d; }
      if (s0 < 0) continue; s0 -= 30; s1 += 30; const n = Math.max(1, Math.ceil((s1 - s0) / 80)), len = (s1 - s0) / n;
      for (let k = 0; k < n; k++) { const d = s0 + (k + 0.5) * len; add('bruecke', a.x + ux * d, a.z + uz * d, Math.atan2(-ux, -uz), { len }); world.targets[world.targets.length - 1].y = 13; } }
    // Aussenposten auf kleinen Inseln: Treibstoff, Halle, Flak
    for (const q of Te.SITES) if (q.name === 'outpost') { add('halle', q.x - 30, q.z - 20, rnd(world) * 3); add('tanklager', q.x + 40, q.z + 10); add('tanklager', q.x + 62, q.z + 30); add('flak', q.x - 20, q.z + 70, rnd(world) * 6); }
    // Militaerbasis: drei Hangars und Flak; Verstaerkung in Wellen (stepBase)
    { const b = Te.SITES.find((q) => q.name === 'basis');
      for (const dx of [-110, 0, 110]) add('hangar', b.x + dx, b.z - 70, 0);
      add('flak', b.x - 190, b.z + 60, 1.0); add('flak', b.x + 190, b.z + 40, 2.6);
      world.base = { timer: W.BASE.every, wave: 0, x: b.x, z: b.z }; }
    if (MI.random) { // Levelgenerator: Besatzung wuerfeln (Insel kommt aus dem Startwert)
      const site = () => Te.SITES[Math.floor(rnd(world) * Te.SITES.length)], off = (r) => (rnd(world) - 0.5) * 2 * r;
      for (let i = 1 + Math.floor(rnd(world) * 4); i > 0; i--) { const q = site(); add('flak', q.x + off(q.r), q.z + off(q.r), rnd(world) * 6); }
      for (let i = Math.floor(rnd(world) * 3); i > 0; i--) { const q = site(); add('heli', q.x, q.z, 0, { cx: q.x, cz: q.z, rad: 350 + rnd(world) * 300, ang: rnd(world) * 6, alt: q.elev + 140 + rnd(world) * 80 }); }
      for (let i = Math.floor(rnd(world) * 3); i > 0; i--) { const ang = rnd(world) * 6, rad = 1800 + rnd(world) * 1200, alt = 600 + rnd(world) * 500;
        add('jet', Math.cos(ang) * rad, -1500 + Math.sin(ang) * rad, 0, { px: 0, pz: -1500, rad, alt, a: ang + Math.PI / 2, spd: 110 }); world.targets[world.targets.length - 1].y = alt; }
      for (let i = Math.floor(rnd(world) * 4); i > 0; i--) { const s = 700 - (6 + i) * 45, p = W.roadPoint(Math.max(0, s)); add(rnd(world) < 0.6 ? 'panzer' : 'lkw', p.x, p.z, p.heading, { s: Math.max(0, s), speed: 6 }); }
      for (let i = Math.floor(rnd(world) * 4); i > 0; i--) { const q = Te.SITES[0]; add(rnd(world) < 0.5 ? 'tanklager' : 'baracke', q.x + off(170), q.z + off(170), rnd(world) * 3); }
      world.mission.primary = (rnd(world) < 0.5 ? W.MISSIONS.strike : W.MISSIONS.rails).primary.slice();
    } else world.mission.primary = MI.primary.slice();
    { // Eigene Flak am Flugplatz (oder auf dem Traeger): schiesst nur auf feindliche Jaeger, ist kein Ziel
      const A = TF.Terrain.AIRFIELD, spots = A.carrier ? [[-20, -300], [20, 320]] : [[-110, -A.halfLen * 0.45], [110, A.halfLen * 0.45]];
      world.allies = spots.map(([dx, dz], i) => { const x = A.x + dx, z = A.z + dz; return { id: 'ally' + i, type: 'flak', x, z, y: A.carrier ? A.elev : TF.Terrain.heightAt(x, z), heading: 0, timer: i * 0.3, alive: true, hp: 100 }; });
    }
    world.mission.left = world.targets.filter((t) => W.isPrimary(world, t)).length;
    world.firstExtra = world.nextId; // ab dieser Nummer: Verstaerkung und Nachschub
    return world;
  };
  // Wracks der Verstaerkung: nur die letzten bleiben liegen, sonst waechst eine lange Runde endlos (Speicher, Bildrate, Welt fuer neue Mitspieler).
  // Die Ziele der Insel selbst bleiben immer; Wagen, die noch an einem Zug haengen, auch (stepTrains sucht sie).
  W.WRECKS = 120;
  W.tidy = function (world) {
    const old = world.targets.filter((t) => !t.alive && t.id >= world.firstExtra && !(t.train >= 0)); if (old.length <= W.WRECKS) return;
    const gone = new Set(old.slice(0, old.length - W.WRECKS)); world.targets = world.targets.filter((t) => !gone.has(t));
  };

  W.MP_ROW = 45;
  W.addPlayer = function (world, id, loadout) {
    const A = TF.Terrain.AIRFIELD;
    loadout = loadout || W.DEFAULT_LOADOUT;
    const slot = Object.keys(world.players).length; // mehrere Spieler stehen versetzt hintereinander
    const craft = W.craftOf(loadout.craft), CP = F.of(craft), row = loadout.row; // Mehrspieler: eine Reihe auf der Bahn, Nummer 1 ganz hinten, jede weitere W.MP_ROW m davor
    const ac = row !== undefined ? F.create(A.x, A.elev + CP.gearHeight, A.z + A.halfLen - 80 - row * W.MP_ROW, 0, craft)
      : F.create(A.x + (slot % 2 ? 9 : -9) * (slot > 0), A.elev + CP.gearHeight, A.z + A.halfLen - 80 + Math.floor(slot / 2) * 40, 0, craft);
    const p = { id, ac, craft, stations: loadout.stations.slice(), left: loadout.stations.map((t) => W.STORES[t].n),
      gunType: W.gunFor(craft, loadout.gunType), gun: roundsOf(loadout), weapon: 'bomb', bombW: 'bomb', misW: 'aam', gunTimer: 0, relTimer: 0, kills: 0,
      hp: 100, shipGuns: W.shipGunsOf(loadout), fuel: fuelOf(loadout), fuelMax: W.fuelCap(loadout.stations, craft), boost: W.boostCap(loadout.stations), boostMax: W.boostCap(loadout.stations), service: false, storeTimer: 0, money: null, earned: 0, spent: 0, infinite: !!loadout.infinite, bay: W.bayOf({ craft, bay: loadout.bay }), bayOpen: 0 };
    if (typeof loadout.money === 'number') p.money = loadout.money; // der Start kostet nichts
    p.sk = W.skillSet(loadout.skills); setGun2(p, loadout); skillScale(p); p.fuelMax *= p.sk.fuel; p.fuel *= p.sk.fuel;
    p.full = { left: p.left.slice(), gun: p.gun, gun2: p.gun2, bay: p.bay }; // Sollzustand fuer die Wartung
    if (W.DIFFICULTY[world.difficulty].god) ac.invulnerable = true; // Unverwundbar: kein Schaden, kein Absturz
    if (p.infinite) ac.noCrash = true; // freies Spiel: Aufprall wirft das Flugzeug herum, Taste T richtet es wieder auf
    W.fixSel(p); p.weapon = p.misW || p.bombW || 'bomb'; p.selSeen = p.weapon; // nach dem Hangar: Raketen statt Bomben gewaehlt
    W.updateMass(p);
    world.players[id] = p;
    return p;
  };
  // Vorrat einer Waffenart ueber alle Stationen
  W.count = (p, type) => type === 'carpet' ? (p.bay || 0) : p.stations.reduce((n, t, i) => n + (t === type ? p.left[i] : 0), 0);
  // naechste vorhandene Waffe der Gruppe (group: 'bomb' oder 'mis'; ohne Angabe die Gruppe der aktiven Waffe)
  W.nextWeapon = function (p, group, dir) { // dir -1: rueckwaerts (Mausrad)
    group = group || W.groupOf(p.weapon);
    const list = group === 'mis' ? W.MIS_ORDER : W.BOMB_ORDER, key = group === 'mis' ? 'misW' : 'bombW', n = list.length;
    const i = list.indexOf(p[key]);
    for (let k = 1; k <= n; k++) { const t = list[(((i + k * (dir || 1)) % n) + n) % n]; if (W.carries(p, t)) { p[key] = t; p.weapon = t; return t; } } // leere bleiben in der Reihe (Anzeige EMPTY)
    return null;
  };
  // Mitgefuehrt (auch wenn schon leer): an einer Station geladen oder Schacht mit Bomben gestartet
  W.carries = (p, t) => (t === 'carpet' ? !!(p.full && p.full.bay > 0) || p.bay > 0 : p.stations.includes(t));
  // Auswahl gueltig halten: eine leer geschossene Waffe bleibt gewaehlt (kein heimlicher Wechsel), nur nicht mitgefuehrte werden ersetzt
  W.fixSel = function (p) {
    for (const [key, list] of [['bombW', W.BOMB_ORDER], ['misW', W.MIS_ORDER]]) {
      if (p[key] && W.carries(p, p[key])) continue;
      p[key] = list.find((t) => W.count(p, t)) || list.find((t) => W.carries(p, t)) || null;
    }
  };
  // Ein Stueck verbrauchen, abwechselnd links und rechts; liefert die Station oder -1
  function take(p, type) {
    const idx = []; p.stations.forEach((t, i) => { if (t === type && p.left[i] > 0) idx.push(i); });
    if (!idx.length) return -1;
    const i = W.count(p, type) % 2 ? idx[idx.length - 1] : idx[0];
    if (!p.infinite) p.left[i]--;
    return i;
  }
  W.STATION_X = W.CRAFT.jet.x; // Lage der Stationen (m): steht bei den Fahrzeugen (W.CRAFT)
  W.HELI_X = W.CRAFT.heli.x;
  W.TANK_X = W.CRAFT.tank.x; W.TANK_NAMES = W.CRAFT.tank.slots;
  W.SHIP_X = W.CRAFT.ship.x;
  W.stationX = (p, i) => W.craftDef(p.craft).x[i];
  // Masse und Zusatzwiderstand aus den noch vorhandenen Lasten
  W.updateMass = function (p) {
    let m = TF.Flight.Pof(p.ac).emptyMass + p.fuel + p.gun * W.gunOf(p).roundMass + (p.bay || 0) * W.BAY.unit, d = 0;
    p.stations.forEach((t, i) => { const S = W.STORES[t]; m += S.rack + S.unit * p.left[i]; if (p.left[i] > 0) d += S.drag; });
    p.ac.mass = m; p.ac.storeDrag = d;
  };
  // Startlauf eines Flugzeugs mit dieser Beladung: Vollgas, Blick 12 Grad nach oben; gemessen bis die Raeder den Boden verlassen.
  // Liefert { time (s), speed (m/s), dist (m) } oder null (kein Flugzeug oder hebt in 90 s nicht ab). Ergebnis wird gemerkt.
  const takeoffMemo = {};
  W.takeoff = function (loadout) {
    const craft = W.craftOf(loadout.craft); if (W.craftDef(craft).cls !== 'plane') return null;
    const key = JSON.stringify([craft, loadout.stations, loadout.bay, loadout.fuel, loadout.gunFull, loadout.gunType, loadout.skills]);
    if (key in takeoffMemo) return takeoffMemo[key];
    const w = W.create({ seed: 1, difficulty: 'gott' }), p = W.addPlayer(w, 't', Object.assign({}, loadout, { money: undefined, infinite: false })), x0 = p.ac.pos.x, z0 = p.ac.pos.z;
    for (const t of w.targets) t.alive = false; // nur der Startlauf
    // Blick 20 Grad nach oben: so zieht ein Spieler etwa. Flacher hebt es spaeter ab (Jet 280 km/h bei 12 Grad), steiler frueher (200 bei 34 Grad)
    const aim = { yaw: M.toEuler(p.ac.q).yaw, pitch: 0.35 }, raw = { pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 1 };
    let res = null;
    for (let i = 0; i < 60 * 90; i++) { W.step(w, { t: W.control(p, Object.assign({}, raw, { raw: { ws: 1, ad: 0, qe: 0, pg: 0 } }), aim) }, 1 / 60); if (p.ac.crashed) break; // je Schritt frische Eingaben: W.control schreibt Knueppel hinein, das gaelte sonst als Handsteuerung
      if (!p.ac.onGround) { res = { time: (i + 1) / 60, speed: p.ac.speed, dist: Math.hypot(p.ac.pos.x - x0, p.ac.pos.z - z0) }; break; } }
    return (takeoffMemo[key] = res);
  };
  // Hoechsttempo eines Fahrzeugs ohne Aussenlasten in m/s: Boden und Schweber aus dem Fahrmodell, Flugzeuge gemessen
  // (Start, dann 70 s Vollgas im flachen Steigflug). Wird gemerkt.
  const topMemo = {};
  W.topSpeed = function (craft) {
    craft = W.craftOf(craft); if (craft in topMemo) return topMemo[craft];
    const P = F.of(craft); let top = P.speedMax || 0;
    if (W.craftDef(craft).cls === 'plane') {
      const w = W.create({ seed: 1, difficulty: 'gott' }), p = W.addPlayer(w, 't', Object.assign({}, W.DEFAULT_LOADOUT, { craft, stations: W.DEFAULT_LOADOUT.stations.map(() => 'none'), bay: 0, fuel: 0.5, gunType: W.gunFor(craft, 'minigun') }));
      for (const t of w.targets) t.alive = false;
      // Waagerechtflug in 300 m Hoehe, bis sich die Fahrt eingependelt hat; je Schritt frische Eingaben (W.control schreibt Knueppel hinein)
      const ac = p.ac, y0 = ac.pos.y + 300, aim = { yaw: M.toEuler(ac.q).yaw, pitch: 0 }, v0 = 0.7 * P.vTop;
      ac.pos.y = y0; ac.onGround = false; ac.gear = false; ac.vel = { x: -Math.sin(aim.yaw) * v0, y: 0, z: -Math.cos(aim.yaw) * v0 }; w.noBounds = true;
      for (let i = 0; i < 60 * 40 && !ac.crashed; i++) { aim.pitch = M.clamp((y0 - ac.pos.y) * 0.002 - ac.vel.y * 0.01, -0.2, 0.2);
        W.step(w, { t: W.control(p, { pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 1, raw: { ws: 1, ad: 0, qe: 0, pg: 0 } }, aim) }, 1 / 60); }
      top = ac.speed;
    }
    return (topMemo[craft] = top);
  };
  // Booster: gemessener Tempogewinn mit n Boostern gegenueber der Hoechstfahrt ohne (0.6 = +60 %); haengt stark vom Fahrzeug ab
  const gainMemo = {};
  W.boostGain = function (craft, n) {
    craft = W.craftOf(craft); n = n || 1; const key = craft + n; if (key in gainMemo) return gainMemo[key];
    const st = W.DEFAULT_LOADOUT.stations.map(() => 'none'); let k = 0; for (let i = 0; i < st.length && k < n; i++) if (W.allowed(i, craft).includes('boost')) { st[i] = 'boost'; k++; }
    if (!k) return (gainMemo[key] = 0);
    const cls = W.craftDef(craft).cls, w = W.create({ seed: 1, difficulty: 'gott' }), p = W.addPlayer(w, 't', Object.assign({}, W.DEFAULT_LOADOUT, { craft, stations: st, bay: 0, fuel: 0.5, gunType: W.gunFor(craft, 'minigun') }));
    for (const t of w.targets) t.alive = false;
    const aim = { yaw: M.toEuler(p.ac.q).yaw, pitch: 0.21 }; let base = 0, top = 0;
    for (let i = 0; i < 60 * 70 && !p.ac.crashed; i++) { const on = i >= 60 * 55;
      if (cls !== 'plane') aim.pitch = 0; else if (!p.ac.onGround && p.ac.pos.y > 150) aim.pitch = 0.01;
      W.step(w, { t: W.control(p, { pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 1, boost: on, raw: { ws: 1, ad: 0, qe: cls === 'hover' && i < 240 ? 1 : 0, pg: 0 } }, aim) }, 1 / 60);
      const v = Math.hypot(p.ac.vel.x, p.ac.vel.z); if (!on) base = Math.max(base, v); top = Math.max(top, v); }
    return (gainMemo[key] = base > 5 ? top / base - 1 : 0);
  };
  // Messfluege (Startlauf, Hoechstfahrt, Booster) laufen auf einer eigenen Probeinsel; danach steht das Gelaende des laufenden Einsatzes wieder da
  const probed = (fn) => function () { const Te = TF.Terrain, keep = { heights: Te.heights, base: Te.base, craters: Te.craters, seed: Te.seed, key: Te.key, noise: Te.noise, _trees: Te._trees }, lay = Te.layout, elev = Te.SITES.map((s) => s.elev);
    try { return fn.apply(this, arguments); } finally { if (keep.heights) { Te.use(lay); Object.assign(Te, keep); Te.SITES.forEach((s, i) => { s.elev = elev[i]; }); } } };
  for (const k of ['takeoff', 'topSpeed', 'boostGain']) if (W[k]) W[k] = probed(W[k]);
  W.loadoutMass = function (loadout) {
    let m = fuelOf(loadout) + roundsOf(loadout) * gunL(loadout).roundMass + W.bayOf(loadout) * W.BAY.unit;
    for (const t of loadout.stations) m += W.STORES[t].rack + W.STORES[t].unit * W.STORES[t].n;
    return m;
  };

  // Einmalige Befehle (im Mehrspielermodus als Nachricht verschickt)
  W.command = function (world, id, cmd) {
    const p = world.players[id]; if (!p || p.ac.crashed) return;
    else if (cmd === 'weapon') W.nextWeapon(p, 'bomb'); // N: naechste Bombe
    else if (cmd === 'weaponPrev') W.nextWeapon(p, 'bomb', -1); else if (cmd === 'missilePrev') W.nextWeapon(p, 'mis', -1); // Touch-Pfeile: voriger Typ
    else if (cmd === 'missile') W.nextWeapon(p, 'mis'); // Komma: naechste Rakete
    else if (cmd === 'wnext' || cmd === 'wprev') W.nextWeapon(p, null, cmd === 'wnext' ? 1 : -1); // Mausrad: Typ in der aktiven Gruppe
    else if (cmd === 'swapgroup') { const g = W.groupOf(p.weapon) === 'mis' ? 'bomb' : 'mis', o = g === 'mis' ? p.misW : p.bombW; // Mitteltaste: Raketen <-> Bomben
      if (o && W.carries(p, o)) p.weapon = o; else W.nextWeapon(p, g); } // der gemerkte Typ bleibt, auch leer (Anzeige EMPTY); nur wenn er gar nicht geladen ist, der naechste der Gruppe
    else if (cmd === 'upright' && (p.ac.noCrash || p.ac.invulnerable)) W.upright(p.ac);
  };
  // Aufrichten (freies Spiel, Unverwundbar): waagerecht, Kurs behalten, genug Hoehe und Fahrt
  W.upright = function (ac) {
    const e = M.toEuler(ac.q), f = { x: -Math.sin(e.yaw), y: 0, z: -Math.cos(e.yaw) };
    ac.q = M.fromEuler(e.yaw, 0.03, 0); ac.w = { x: 0, y: 0, z: 0 };
    ac.pos.y = Math.max(ac.pos.y, TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z) + 150);
    ac.vel = M.mul(f, Math.max(120, M.len(ac.vel))); ac.onGround = false; ac.gear = false; ac.tumble = 0;
  };
  // Zusammenstoss mit Baeumen und Gebaeuden: normal Absturz, im freien Spiel/Unverwundbar herumgeworfen
  // Kampfpanzer: Baeume und Gebaeude halten ihn auf (kein Absturz)
  // Hindernisradien fuer Bodenfahrzeuge: Stamm statt Krone, Grundriss statt Trefferkugel; body = halbe Fahrzeugbreite (W.CRAFT.body)
  W.treeFoot = (t) => 0.9 * t.s;
  W.footOf = (T) => (T.foot !== undefined ? T.foot : T.building || T.civil ? T.r * 0.85 : T.r * 0.5);
  function tankBlock(world, p) { // nicht festkleben: aus dem Hindernis schieben und daran entlanggleiten, nur frontal bleibt man stehen
    const ac = p.ac, body = W.craftDef(p.craft).body || 1.5; let slow = 1;
    const push = (ox, oz, R) => { const dx = ac.pos.x - ox, dz = ac.pos.z - oz, d = Math.hypot(dx, dz); if (d >= R) return;
      const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0; ac.pos.x = ox + nx * R; ac.pos.z = oz + nz * R;
      const v = Math.hypot(ac.vel.x, ac.vel.z), into = v > 0.3 ? Math.max(0, -(ac.vel.x * nx + ac.vel.z * nz) / v) : 0; slow = Math.min(slow, into > 0.96 ? 0 : 1 - 0.04 * into); }; // nur frontal steht man; sonst rutscht man mit etwas Reibung vorbei
    const D = W.craftDef(p.craft), v0 = Math.hypot(ac.vel.x, ac.vel.z);
    for (const t of TF.Terrain.treesNear(ac.pos.x, ac.pos.z)) {
      if (world.felled[t.i] || world.craters.some((c) => Math.hypot(t.x - c.x, t.z - c.z) < (c.blast || c.r * 4))) continue;
      const R = W.treeFoot(t) + body, dx = ac.pos.x - t.x, dz = ac.pos.z - t.z, d = Math.hypot(dx, dz); if (d >= R) continue;
      if (D.crush) { // Panzer: faehrt den Baum um, er knickt in Fahrtrichtung und bleibt liegen
        world.felled[t.i] = true; if (world.mp) world.mp.out.push({ k: 'f', i: t.i }); world.events.push({ type: 'treefall', i: t.i, from: { x: ac.pos.x - ac.vel.x, z: ac.pos.z - ac.vel.z } }); if (ac.spd !== undefined) ac.spd *= 0.93; continue; }
      const into = v0 > 0.3 && d > 0.01 ? Math.max(0, -(ac.vel.x * dx + ac.vel.z * dz) / (v0 * d)) : 0;
      if (D.crashSpeed && v0 * into > D.crashSpeed && !ac.noCrash && !ac.invulnerable) { // Motorrad: schneller als 150 km/h gegen den Stamm
        world.events.push({ type: 'explosion', pos: Object.assign({}, ac.pos), size: 8 }); ac.crashed = 'Hit a tree at ' + Math.round(v0 * 3.6) + ' km/h'; ac.vel = { x: 0, y: 0, z: 0 }; ac.spd = 0; ac.throttle = 0; return; }
      push(t.x, t.z, R);
    }
    for (const t of world.targets) { const T = W.TYPES[t.type]; if (T.air || !t.alive || t.type === 'bruecke') continue; push(t.x, t.z, W.footOf(T) + body); }
    for (const t of world.allies || []) push(t.x, t.z, W.footOf(W.TYPES[t.type]) + body); // eigene Flak am Platz ist ebenfalls ein Hindernis
    if (slow < 1) { if (ac.spd !== undefined) ac.spd *= slow; ac.vel.x *= slow; ac.vel.z *= slow; }
  }
  function obstacles(world, p, dt) {
    const ac = p.ac; if (W.craftDef(p.craft).ground) { if (!ac.crashed) tankBlock(world, p); return; } // Bodenfahrzeuge: Hindernisse halten auf
    if (ac.crashed || ac.onGround) return;
    if (ac.tumble > 0) { ac.tumble -= dt; return; }
    const x = ac.pos.x, z = ac.pos.z, y = ac.pos.y;
    let hit = null, what = '';
    for (const t of TF.Terrain.treesNear(x, z)) {
      if (y > t.y + 15 * t.s || world.felled[t.i]) continue;
      if (world.craters.some((c) => Math.hypot(t.x - c.x, t.z - c.z) < (c.blast || c.r * 4))) continue; // im Kernwaffenradius umgeknickt
      if (Math.hypot(x - t.x, z - t.z) < Math.max(1.2, 4.6 * (1 - (y - t.y) / (15 * t.s))) * t.s + 2) { hit = t; what = 'a tree'; break; } // Tanne: unten breit, oben spitz
    }
    if (!hit) for (const t of world.targets.concat(world.allies || [])) { // eigene Flak zaehlt auch (wird dabei nicht beschaedigt)
      const T = W.TYPES[t.type]; if (T.air) continue;
      const top = t.y + (t.alive ? T.h * 2 + 1 : T.h * 0.6);
      if (y - 1.5 > top || Math.hypot(x - t.x, z - t.z) > W.footOf(T) + 3) continue;
      hit = t; what = T.name; if (t.alive && !String(t.id).startsWith('ally')) damage(world, t, 9999, p.id); break;
    }
    if (!hit) return;
    world.events.push({ type: 'explosion', pos: Object.assign({}, ac.pos), size: 8 });
    if (ac.noCrash || ac.invulnerable) {
      ac.vel = M.mul(ac.vel, 0.55); ac.vel.y = Math.max(ac.vel.y, 8);
      ac.w = { x: (rnd(world) - 0.5) * 6, y: (rnd(world) - 0.5) * 4, z: (rnd(world) - 0.5) * 9 }; ac.tumble = 0.8;
      world.events.push({ type: 'message', owner: p.id, text: 'Collision with ' + what + ' – press U to right yourself' });
    } else { ac.crashed = 'Collision with ' + what; ac.vel = { x: 0, y: 0, z: 0 }; ac.throttle = 0; }
  }

  // Welches Ziel wuerde die gewaehlte Lenkwaffe jetzt erfassen? (kleinster Winkel zur Flugzeugnase)
  // Suchkopf: passendes Ziel mit dem kleinsten Winkel zur Blickrichtung f, gesehen von pos
  W.findLock = function (world, p, type, from, maxRange) { // maxRange: groesser als die Reichweite, um Ziele ausserhalb anzuzeigen
    const spec = W.MISSILES[type]; if (!spec) return null;
    // Blickrichtung: Nase, im Rueckblick nach hinten (die Rakete startet nach vorn und dreht dann im Bogen auf das Ziel)
    const back = !from && p.lastInput && p.lastInput.lookBack;
    // Sidewinder (Luftziele): erfasst in der freien Blickrichtung der Maus, auch seitlich und hinter dem Flugzeug; die anderen bleiben im Schwenkbereich der Waffen
    const look = !from && spec.seek === 'air' && p.lastInput && p.lastInput.aim;
    const f = from ? from.dir : back ? M.rot(p.ac.q, { x: 0, y: 0, z: 1 }) : look ? M.norm(look) : W.aimDir(p), pos = from ? from.pos : p.ac.pos, minD = from ? 30 : 150;
    let best = null, bestAng = spec.cone * (from ? 1.25 : 1);
    // schon von einer eigenen Rakete verfolgte Ziele ueberspringen: jeder Druck nimmt das naechste Ziel
    const claimed = p ? new Set(world.shots.filter((s) => s.kind === 'missile' && s.owner === p.id && s.target !== null).map((s) => s.target)) : null;
    for (const t of world.targets) {
      const T = W.TYPES[t.type];
      if (!t.alive || T.civil || (claimed && claimed.has(t.id))) continue;
      if (spec.seek === 'air' ? !T.air : spec.seek === 'radar' ? !T.radar : T.air) continue;
      const d = M.sub(targetCenter(t), pos), dist = M.len(d);
      if (dist > (maxRange || spec.range) || dist < minD || (!from && p && dist > W.radarRange(p))) continue; // der Spieler erfasst nur im Radar; der Suchkopf im Flug sucht selbst
      const ang = Math.acos(M.clamp(M.dot(d, f) / dist, -1, 1));
      if (ang < bestAng) { bestAng = ang; best = t; }
    }
    return best;
  };

  const targetCenter = (t) => ({ x: t.x, y: t.y + W.TYPES[t.type].h, z: t.z });
  // kleinster Abstand Punkt c zur Strecke a->b
  function segDist(a, b, c) {
    const ab = M.sub(b, a), l2 = M.dot(ab, ab);
    const t = l2 ? M.clamp(M.dot(M.sub(c, a), ab) / l2, 0, 1) : 0;
    return M.len(M.sub(M.add(a, M.mul(ab, t)), c));
  }

  W.damageTarget = (world, t, amount, owner) => damage(world, t, amount, owner); // fuer Tests
  function damage(world, t, amount, owner) {
    if (!t.alive || mute) return;
    // toedlicher Treffer: 1 Punkt Zugabe, sonst bliebe das Ziel bei den anderen wegen der Rundung mit einem Rest stehen (Strahllaser)
    if (world.mp && !applying) world.mp.out.push({ k: 'd', i: t.id, a: Math.round((amount >= t.hp ? amount + 1 : amount) * 100) / 100, o: owner === world.mp.me ? 1 : 0 });
    t.hp -= amount;
    if (t.hp <= 0) {
      t.alive = false; t.hp = 0; let rew = 0; // Praemie (Soeldner), steht im Ereignis 'destroyed'
      if (W.TYPES[t.type].civil) {
        const o = world.players[owner], r = Math.round((W.MONEY.reward[t.type] || 0) * (o ? o.sk.bounty : 1));
        if (o && o.money !== null) { o.money += r; o.earned += r; rew = r; }
        else if (!world.mission.civil) world.events.push({ type: 'message', text: 'Civilian buildings hit!' });
        world.mission.civil++;
      } else if (world.players[owner]) {
        const o = world.players[owner], r = Math.round((W.MONEY.reward[t.type] || 0) * o.sk.bounty); if (!o.remote) o.kills++; // Mitspieler melden ihre Abschuesse selbst (Lagepaket)
        if (o.money !== null) { o.money += r; o.earned += r; rew = r; }
      }
      world.events.push({ type: 'destroyed', id: t.id, owner, name: W.TYPES[t.type].name, civil: !!W.TYPES[t.type].civil, reward: rew, pos: targetCenter(t), big: W.TYPES[t.type].r > 6, dir: hitVel ? M.norm(hitVel) : null });
      if (t.type === 'radar' && !W.radarUp(world)) world.events.push({ type: 'message', text: 'Radar tower destroyed – enemies now see only half as far' });
    }
  }
  let hitVel = null; // Geschwindigkeit des treffenden Geschosses (nur waehrend stepShots)
  let mute = false, applying = false; // Mehrspieler: mute = Geschoss eines Mitspielers (nur Bild, kein Schaden); applying = Schaden kommt aus dem Netz (nicht zurueckschicken)
  function explode(world, pos, spec, owner) {
    world.events.push({ type: 'explosion', pos, size: spec.radius });
    for (const t of world.targets) {
      if (!t.alive) continue;
      const d = Math.max(0, M.len(M.sub(targetCenter(t), pos)) - W.TYPES[t.type].r * 0.6);
      if (d < spec.radius) damage(world, t, spec.damage * (1 - d / spec.radius), owner);
    }
  }

  function addCrater(world, c) {
    world.craters.push(c); TF.Terrain.applyCrater(c);
    world.events.push({ type: 'crater', crater: c });
    for (const t of world.targets) if (!W.TYPES[t.type].air && Math.hypot(t.x - c.x, t.z - c.z) < c.r * 1.5) t.y = TF.Terrain.heightAt(t.x, t.z);
  }
  function nukeExplode(world, pos, sub, owner) {
    const spec = W.NUKES[sub];
    world.events.push({ type: 'nuke', pos, radius: spec.radius, sub });
    world.burns.push({ x: Math.round(pos.x), z: Math.round(pos.z), r: spec.radius }); // verbrannte Erde: bleibt in der Welt (auch fuer spaeter Beitretende)
    if (mute) return; // Kernwaffe eines Mitspielers: nur das Bild; Krater und Schaden meldet sein Rechner
    // Krater in den Boden reissen (nicht im Meer); Bodenziele und Flugzeuge am Boden sinken mit ein
    if (!TF.Terrain.isWater(pos.x, pos.z)) {
      const c = { x: pos.x, z: pos.z, r: spec.crater, depth: spec.depth, blast: spec.radius * 0.6 };
      addCrater(world, c);
      if (world.mp) world.mp.out.push({ k: 'c', c });
    }
    for (const t of world.targets) {
      if (!t.alive) continue;
      const d = M.len(M.sub(targetCenter(t), pos));
      if (d < spec.radius) damage(world, t, spec.damage * (1 - d / spec.radius), owner);
    }
    for (const id in world.players) { // die Druckwelle trifft auch das eigene Flugzeug
      const p = world.players[id], d = Math.hypot(p.ac.pos.x - pos.x, p.ac.pos.z - pos.z); // zaehlt nur der Abstand vom Mittelpunkt, nicht die Hoehe
      if (!p.ac.crashed && !p.remote && d < spec.radius) {
        hurt(world, p, spec.self * (1 - d / spec.radius));
        if (p.hp <= 0) p.shotDown = 'Torn apart by your own blast';
        world.events.push({ type: 'hit', owner: id, pos: Object.assign({}, p.ac.pos), hp: p.hp });
      }
    }
  }
  // Fall am Bremsschirm: waagerecht schnell abgebremst, Sinken begrenzt
  function nukeFall(vel, sink, dt) {
    const k = Math.max(0, 1 - 0.7 * dt);
    return { x: vel.x * k, y: Math.max(-sink, vel.y - 9.81 * dt), z: vel.z * k };
  }
  const SPEC = { bomb: W.BOMB, rocket: W.ROCKET, bomblet: W.BOMBLET, small: W.BAY };
  const specOf = (s) => (s.kind === 'missile' ? W.MISSILES[s.sub] : SPEC[s.kind]);
  // Nase einer noch fallenden Lenkwaffe (einzelne Zahlen, damit sie auch uebers Netz gehen)
  const noseOf = W.shotNose = (s) => { const n = { x: +s.nx, y: +s.ny, z: +s.nz }; return isFinite(n.x + n.y + n.z) && M.len(n) > 0.1 ? M.norm(n) : M.norm(s.vel); };
  function stepShots(world, dt) {
    const Te = TF.Terrain, keep = [], spawned = [];
    for (const s of world.shots) {
      s.life -= dt; mute = !!s.ghost;
      let gravity = s.beam ? 0 : 9.81; // Laser und Railgun fliegen gerade
      if (s.kind === 'rocket') {
        gravity = 2.5;
        if (s.burn > 0) { s.burn -= dt; s.vel = M.add(s.vel, M.mul(M.norm(s.vel), W.ROCKET.accel * dt)); }
        const rt = s.target !== null && s.target !== undefined && world.targets.find((q) => q.id === s.target && q.alive);
        if (rt) { // gelenkt: Richtung schrittweise aufs Ziel drehen, Tempo bleibt
          const v = M.len(s.vel), want = M.norm(M.sub({ x: rt.x, y: rt.y + W.TYPES[rt.type].h * 0.6, z: rt.z }, s.pos)), dir = M.mul(s.vel, 1 / (v || 1));
          const k = Math.min(1, W.ROCKET.seek.turn * dt / Math.max(0.01, Math.acos(M.clamp(M.dot(dir, want), -1, 1))));
          s.vel = M.mul(M.norm(M.add(M.mul(dir, 1 - k), M.mul(want, k))), v); gravity = 0;
        }
      } else if (s.kind === 'missile' && s.drop > 0) { // Action cam: faellt noch, Triebwerk aus
        s.drop = Math.min(s.drop, W.MIS_DROP.time) - dt; s.life += dt;
        if (s.drop <= 0) { s.drop = 0; const n = noseOf(s); s.vel = M.add(s.vel, M.mul(n, W.MIS_DROP.kick)); gravity = 0; world.events.push({ type: 'ignite', owner: s.owner, missile: s.sub }); }
      } else if (s.kind === 'missile') {
        const spec = W.MISSILES[s.sub];
        let v = M.len(s.vel), dir = M.mul(s.vel, 1 / (v || 1));
        let t = s.target !== null && world.targets.find((q) => q.id === s.target && q.alive);
        if (!t) { // kein oder zerstoertes Ziel: Suchkopf sucht selbst weiter vor sich
          const found = W.findLock(world, null, s.sub, { pos: s.pos, dir });
          if (found) { t = found; s.target = found.id; world.events.push({ type: 'seekerlock', owner: s.owner, missile: s.sub, target: found.id }); } else s.target = null;
        }
        const v0 = v; v = Math.min(spec.speed, v + spec.accel * dt);
        if (t) { // Richtung mit begrenzter Drehrate auf das Ziel nachfuehren
          gravity = 0;
          const aim = targetCenter(t);
          if (s.tp && s.tp.id === t.id) { // Vorhalt aus der Zielbewegung seit dem letzten Schritt
            const tv = M.mul(M.sub(aim, s.tp.pos), 1 / dt), tgo = Math.min(4, M.len(M.sub(aim, s.pos)) / Math.max(200, v));
            s.tp = { id: t.id, pos: Object.assign({}, aim) }; aim.x += tv.x * tgo; aim.y += tv.y * tgo; aim.z += tv.z * tgo;
          } else s.tp = { id: t.id, pos: Object.assign({}, aim) };
          if (spec.seek !== 'air') { // Bodenziele von oben anfliegen, damit kein Huegel im Weg ist
            const flat = Math.hypot(aim.x - s.pos.x, aim.z - s.pos.z);
            aim.y += Math.min(420, Math.max(0, flat - 250) * 0.2); // hoher Bogen: steigen, dann von oben einstechen
          }
          const want = M.norm(M.sub(aim, s.pos));
          const togo = M.len(M.sub(aim, s.pos)), near = M.clamp(1 - (togo - 300) / 1700, 0, 1); // weit weg traege (grosser Bogen), nah am Ziel volle Wendigkeit (trifft trotzdem)
          const ang = Math.acos(M.clamp(M.dot(dir, want), -1, 1)), max = spec.turn * (W.MIS_ARC + (1 - W.MIS_ARC) * near) * dt;
          // Kehre: solange das Ziel weit neben oder hinter der Flugrichtung liegt, bleibt die Rakete langsam (enger Bogen statt Kreisel ums Ziel) und beschleunigt erst, wenn sie darauf zeigt
          const vTurn = Math.min(spec.speed, W.MIS_TURN_SPEED), cap = ang > 0.9 ? vTurn : ang > 0.4 ? vTurn + (spec.speed - vTurn) * (0.9 - ang) / 0.5 : spec.speed;
          v = v0 > cap ? Math.max(cap, v0 - 900 * dt) : Math.min(cap, v);
          if (ang <= max) dir = want;
          else { // echte Drehung um die Achse dir x want (Ziel hinten: waagerechte Kehre, nicht in den Boden)
            let ax = M.cross(dir, want);
            if (M.dot(dir, want) < 0) ax = M.cross({ x: dir.x, y: 0, z: dir.z }, { x: want.x, y: 0, z: want.z }); // Ziel hinten: erst waagerecht kehren
            if (M.len(ax) < 1e-3) ax = { x: 0, y: 1, z: 0 }; ax = M.norm(ax);
            const c = Math.cos(max), sn = Math.sin(max), ad = M.dot(ax, dir);
            dir = M.norm(M.add(M.add(M.mul(dir, c), M.mul(M.cross(ax, dir), sn)), M.mul(ax, ad * (1 - c))));
          }
        } else gravity = 3;
        s.vel = M.mul(dir, v);
      } else if (s.kind === 'nuke') { s.vel = nukeFall(s.vel, W.NUKES[s.sub].sink, dt); gravity = 0; }
      else if (s.kind === 'bomb' || s.kind === 'cluster' || s.kind === 'bomblet' || s.kind === 'small') s.vel = M.mul(s.vel, 1 - 0.015 * dt);
      if (s.kind === 'eround') gravity = 0;
      s.vel.y -= gravity * dt;
      const next = M.add(s.pos, M.mul(s.vel, dt));
      const ground = Te.surfaceAt(next.x, next.z);
      if (s.kind === 'cluster' && next.y - ground < W.BOMBLET.burstHeight) { // Streubombe oeffnet sich
        world.events.push({ type: 'burst', pos: next });
        for (let i = 0; i < W.BOMBLET.count; i++) {
          const a = rnd(world) * 6.283, r = 3 + rnd(world) * 13;
          spawned.push({ id: world.nextId++, kind: 'bomblet', owner: s.owner, ghost: s.ghost, life: 20, pos: Object.assign({}, next),
            vel: { x: s.vel.x + Math.cos(a) * r, y: s.vel.y, z: s.vel.z + Math.sin(a) * r } });
        }
        continue;
      }
      if (s.kind === 'eround') {
        let struck = false;
        if (s.blast) { // Flakgranate: platzt nach Ablauf des Zuenders, Splitter treffen alles im Sprengradius (zur Mitte hin staerker)
          if (s.life > 0 && next.y > ground) { s.pos = next; keep.push(s); continue; }
          world.events.push({ type: 'flakburst', pos: next, big: s.blast > 40 });
          for (const id in world.players) { const p = world.players[id], R = s.blast + (W.craftDef(p.craft).hitR || W.HIT_RADIUS), d = M.len(M.sub(p.ac.pos, next));
            if (p.ac.crashed || p.remote || d >= R) continue;
            hurt(world, p, s.dmg * (1 - d / R) * (W.CRAFT[p.craft] || W.CRAFT.jet).armor); world.events.push({ type: 'hit', owner: id, pos: Object.assign({}, p.ac.pos), hp: p.hp }); }
          continue;
        }
        for (const id in world.players) {
          const p = world.players[id];
          if (!p.ac.crashed && segDist(s.pos, next, p.ac.pos) < (W.craftDef(p.craft).hitR || W.HIT_RADIUS)) { // Schlachtkreuzer: grosses Ziel
            if (p.remote) { struck = true; break; } // Mitspieler: den Treffer rechnet sein eigener Rechner
            hurt(world, p, s.dmg * (W.CRAFT[p.craft] || W.CRAFT.jet).armor); struck = true; // Panzerung je Fahrzeug
            world.events.push({ type: 'hit', owner: id, pos: Object.assign({}, p.ac.pos), hp: p.hp });
            break;
          }
        }
        if (!struck && next.y > ground && s.life > 0) { s.pos = next; keep.push(s); }
        continue;
      }
      let hit = null;
      const seg = Math.abs(next.x - s.pos.x) + Math.abs(next.z - s.pos.z), prox = s.kind === 'missile' ? specOf(s).prox || 0 : 0;
      for (const t of world.targets) {
        if (!t.alive) continue;
        const T = W.TYPES[t.type], fuse = prox && T.air ? Math.max(T.r, prox) : T.r; // Annaeherungszuender gegen Luftziele
        const lim = seg + fuse + 2; if (Math.abs(t.x - next.x) > lim || Math.abs(t.z - next.z) > lim) continue; // weit weg: ohne genaue Rechnung weiter (spart die meiste Zeit)
        let c = targetCenter(t);
        if (T.building || T.civil) { // Gebaeude sind Saeulen, keine Kugeln: die Trefferkugel gleitet auf die Hoehe des Geschosses (Erdgeschoss bis Dach)
          const lo = t.y + Math.min(T.h, T.r * 0.5), hi = t.y + Math.max(T.h, (T.top || 0) - T.r * 0.5);
          c = { x: c.x, y: M.clamp((s.pos.y + next.y) / 2, lo, hi), z: c.z }; }
        if (segDist(s.pos, next, c) < fuse) { hit = t; break; }
      }
      hitVel = s.kind === 'round' ? null : s.vel; // Flugrichtung des Treffers: Truemmer fliegen mit
      if (hit) {
        if (s.kind === 'round') { damage(world, hit, s.dmg || W.GUN.damage, s.owner); if (s.he) explode(world, targetCenter(hit), W.SHELL, s.owner); else world.events.push({ type: 'spark', owner: s.owner, pos: targetCenter(hit) }); }
        else if (s.kind === 'nuke') nukeExplode(world, targetCenter(hit), s.sub, s.owner);
        else explode(world, targetCenter(hit), specOf(s), s.owner);
      } else if (next.y <= ground) {
        const p = { x: next.x, y: ground, z: next.z };
        if (s.kind === 'round') { if (s.he) explode(world, p, W.SHELL, s.owner); else world.events.push({ type: 'puff', pos: p, water: Te.isWater(p.x, p.z) }); }
        else if (s.kind === 'nuke') nukeExplode(world, p, s.sub, s.owner);
        else explode(world, p, specOf(s), s.owner);
      } else if (s.life > 0) { s.pos = next; keep.push(s); }
      hitVel = null;
    }
    mute = false;
    world.shots = keep.concat(spawned);
  }

  // Welche Geschuetze dem Blick folgen: die auf der Seite, auf die man schaut (alle drei), die vorderen beim Blick nach vorn,
  // die hinteren beim Blick nach hinten; oben/unten nur, soweit das Geschuetz dorthin schwenken kann. a = Blick im Schiffssystem.
  W.turretBears = (tu, a) => (a.x * Math.sign(tu.x) > 0.35 || (tu.z < 0 && a.z < -0.7) || (tu.z > 0 && a.z > 0.7)) && a.x * tu.n.x + a.y * tu.n.y + a.z * tu.n.z > W.TURRET.cone;
  function shipTurrets(world, p, inp, dt) {
    const ac = p.ac; p.turretT = p.turretT || W.SHIP_TURRETS.map((_, i) => i * 0.07);
    let fired = null;
    // Blick der Maus: Geschuetze in dessen Richtung zielen auf den Punkt, auf den man schaut (oder den Gegner dort) und
    // feuern mit der Feuertaste; alle anderen suchen sich wie bisher selbst ein Ziel.
    const av = inp && inp.aim, aL = av ? M.rot({ x: -ac.q.x, y: -ac.q.y, z: -ac.q.z, w: ac.q.w }, av) : null;
    let manual = null; p.turretsOnAim = 0;
    if (av) {
      let dist = 2600, hit = null;
      for (const t of world.targets) { // Gegner nahe der Blicklinie: darauf zielen (mit Vorhalt)
        if (!t.alive || W.TYPES[t.type].civil) continue;
        const c = targetCenter(t), d = M.sub(c, ac.pos), L = M.len(d);
        if (L < dist && M.dot(d, av) / L > Math.cos(0.07)) { dist = L; hit = { t, c }; }
      }
      if (!hit) { dist = 1800; for (let d = 100; d < 2600; d += 50) { const q = M.add(ac.pos, M.mul(av, d)); if (q.y < TF.Terrain.surfaceAt(q.x, q.z)) { dist = d; break; } } } // sonst der Punkt am Boden (oder 1,8 km voraus)
      manual = { hit, point: hit ? hit.c : M.add(ac.pos, M.mul(av, dist)) };
    }
    W.SHIP_TURRETS.forEach((tu, i) => {
      const k = p.shipGuns[i]; if (k === 'none') return; const T = W.turretOf(k);
      if (!p.infinite && p.pool && !(p.pool[k] > 0)) { p.turretT[i] = 1; return; } // Vorrat dieser Waffenart leer
      const onAim = !!manual && W.turretBears(tu, aL); if (onAim) p.turretsOnAim++;
      p.turretT[i] -= dt; if (p.turretT[i] > 0) return;
      const pos = M.add(ac.pos, M.rot(ac.q, tu)), n = M.rot(ac.q, tu.n);
      let best = null, bd = T.range;
      if (onAim) { // folgt dem Blick: feuert nur mit der Feuertaste
        if (!inp.fire) { p.turretT[i] = 0; return; }
        const L = M.len(M.sub(manual.point, pos)); if (L > T.range * 1.2) { p.turretT[i] = 0.1; return; }
        best = manual.hit || { t: null, c: manual.point }; bd = L;
      } else for (const t of world.targets) {
        if (!t.alive || W.TYPES[t.type].civil) continue;
        const c = targetCenter(t), d = M.sub(c, pos), L = M.len(d);
        if (L < bd && M.dot(d, n) / L > W.TURRET.cone) { bd = L; best = { t, c }; }
      }
      if (!best) { p.turretT[i] = 0.3; return; }
      let tv = { x: 0, y: 0, z: 0 };
      if (best.t) { const prev = p.turretAim && p.turretAim[best.t.id];
        if (prev && world.time > prev.time) tv = M.mul(M.sub(best.c, prev.c), 1 / (world.time - prev.time));
        p.turretAim = p.turretAim || {}; p.turretAim[best.t.id] = { c: best.c, time: world.time }; }
      const aim = M.add(best.c, M.mul(M.sub(tv, ac.vel), bd / T.speed)), dir = M.norm(M.sub(aim, pos));
      world.shots.push({ id: world.nextId++, kind: 'round', owner: p.id, life: T.range / T.speed + 0.2, dmg: T.damage, beam: T.vis !== 'round', vis: T.vis, pos, vel: M.add(ac.vel, M.mul(dir, T.speed)) });
      if (!p.infinite && p.pool) p.pool[k] = Math.max(0, p.pool[k] - (W.GUNS[k].perShot || 1));
      if (T.rail) world.events.push({ type: 'gun', owner: p.id, gun: 'railgun', from: pos, dir, len: bd, turret: true });
      p.turretT[i] = 1 / T.rate + rnd(world) * 0.15 / T.rate; fired = fired || k;
    });
    if (fired && fired !== 'railgun') world.events.push({ type: 'gun', owner: p.id, gun: fired === 'minigun' ? 'dlaser' : fired, turret: true }); // Ton
  }

  function stepWeapons(world, p, inp, dt) {
    const ac = p.ac;
    if (p.craft === 'ship' && !ac.crashed) shipTurrets(world, p, inp, dt);
    p.gunTimer -= dt; p.gunTimer2 = (p.gunTimer2 || 0) - dt; p.relTimer -= dt; p.gunHot = Math.max(0, (p.gunHot || 0) - dt); p.bayOpen = Math.max(0, (p.bayOpen || 0) - dt);
    if (ac.crashed) return;
    const f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), u = M.rot(ac.q, { x: 0, y: 1, z: 0 }), r = M.rot(ac.q, { x: 1, y: 0, z: 0 });
    const mzU = W.craftDef(p.craft).muzzle[0], mzF = W.craftDef(p.craft).muzzle[1]; // Muendung: Panzer am Rohr ueber der Wanne, Schiff am Bug
    const fg = W.aimDir(p); // dorthin zielen Hauptwaffe und Raketen (Blickrichtung, soweit die Waffe schwenkt)
    if (p.sk.autofire && !inp.fire && p.gun > 0 && W.underAim(world, p, M.add(ac.pos, M.add(M.mul(f, mzF), M.mul(u, mzU))), fg)) inp = Object.assign({}, inp, { fire: true }); // Auto-Fire
    p.beamTo = null;
    const shootMain = (only) => { // only: Muendungen dieser Waffe (zwei Hauptwaffen), sonst die des Fahrzeugs
    if (inp.fire && p.gun > 0 && W.gunOf(p).continuous) { // Strahllaser: trifft sofort entlang der Nase, verbraucht Energie
      const G = W.gunOf(p), from = M.add(ac.pos, M.add(M.mul(f, mzF), M.mul(u, mzU)));
      if (!p.infinite) p.gun = Math.max(0, p.gun - G.drain * dt);
      const aaB = W.autoAim(world, p, from, fg), bf = aaB ? aaB.dir : fg; // Zielhilfe: Strahl auf das Ziel im Kreis
      let hitT = null, len = G.range;
      for (const t of world.targets) {
        if (!t.alive) continue;
        const c = targetCenter(t), along = M.dot(M.sub(c, from), bf);
        if (along < 0 || along > len) continue;
        if (segDist(from, M.add(from, M.mul(bf, G.range)), c) < W.TYPES[t.type].r) { len = along; hitT = t; }
      }
      for (let d = 20; d < len; d += 20) { const q = M.add(from, M.mul(bf, d)); if (q.y < TF.Terrain.surfaceAt(q.x, q.z)) { len = d; hitT = null; break; } }
      if (hitT) damage(world, hitT, G.dps * dt, p.id);
      p.beamTo = M.add(from, M.mul(bf, len)); p.beamHit = !!hitT || len < G.range; p.gunHot = 0.2; p.gunDir = bf;
    } else if (inp.fire && p.gun > 0 && p.gunTimer <= 0) {
      const G = W.gunOf(p);
      p.gunTimer = 1 / (G.rate * p.sk.firerate); if (!p.infinite) p.gun = Math.max(0, p.gun - G.perShot);
      const CD = W.craftDef(p.craft), muzzles = only || CD.gunX || (G.twin ? [-CD.twinX, CD.twinX] : [0]); // Sternenjaeger: Kanonen an den Fluegelspitzen
      const aa = W.autoAim(world, p, M.add(ac.pos, M.add(M.mul(f, mzF), M.mul(u, mzU))), fg); // Zielhilfe: Gegner im Kreis
      const gf = M.add(ac.pos, M.add(M.mul(f, mzF), M.mul(u, mzU))); // Muendung fuer die Anzeige
      const shotDir = aa ? (aa.aim ? M.norm(M.sub(aa.aim, gf)) : aa.dir) : fg; // Zielhilfe: Schuss geht sichtbar aufs Ziel
      for (const mx of muzzles) {
        const sx = (rnd(world) - 0.5) * 2 * G.spread, sy = (rnd(world) - 0.5) * 2 * G.spread;
        const from = M.add(ac.pos, M.add(M.mul(f, mx ? (CD.gunF || 1) : mzF), M.add(M.mul(u, mx ? (CD.gunU === undefined ? -0.4 : CD.gunU) : mzU), M.mul(r, mx)))); // gunF/gunU: Muendung der festen Rohre (Doppelrohr-Panzer)
        const base = aa ? (aa.aim ? M.norm(M.sub(aa.aim, from)) : aa.dir) : fg;
        let dir = M.norm(M.add(base, M.add(M.mul(r, sx), M.mul(u, sy))));
        if (mx && !aa) dir = M.norm(M.sub(M.add(ac.pos, M.mul(fg, 600)), from)); // Doppellaser: Strahlen treffen sich in 600 m
        world.shots.push({ id: world.nextId++, kind: 'round', owner: p.id, life: G.life, dmg: G.damage, beam: !!G.beam, vis: G.vis, he: !!G.he, main: true, pos: from, vel: M.add(ac.vel, M.mul(dir, G.speed)) });
      }
      p.gunHot = 0.2; p.gunDir = shotDir; // Mehrspieler: geht als Feuer-Bit und Richtung in die Lage, die Kugeln erzeugt jeder Rechner selbst
      world.events.push({ type: 'gun', owner: p.id, gun: p.gunType, from: gf, dir: shotDir, len: aa && aa.aim ? M.len(M.sub(aa.aim, gf)) : null }); // len: Spur endet am Ziel
    } };
    if (!p.gunType2) shootMain(null);
    else { // zwei Hauptwaffen: links die erste, rechts die zweite; jede mit eigenem Typ, Vorrat und Takt
      const gx = W.craftDef(p.craft).gunX || [-1, 1], swap = () => { let t = p.gunType; p.gunType = p.gunType2; p.gunType2 = t; t = p.gun; p.gun = p.gun2; p.gun2 = t; t = p.gunTimer; p.gunTimer = p.gunTimer2; p.gunTimer2 = t; };
      shootMain([gx[0]]); swap(); shootMain([gx[1]]); swap();
    }
    // Waffe von aussen gesetzt (Test, Debug): in ihre Gruppe uebernehmen
    if (p.weapon !== p.selSeen) { if (W.groupOf(p.weapon) === 'mis') p.misW = p.weapon; else p.bombW = p.weapon; }
    // B (release) wirft die gewaehlte Bombe ab, M (launch) feuert die gewaehlte Rakete; die zuletzt benutzte Gruppe ist aktiv
    if (inp.launch && p.misW) p.weapon = p.misW; else if (inp.release && p.bombW) p.weapon = p.bombW;
    const trig = (inp.launch && p.weapon === p.misW) || (inp.release && p.weapon === p.bombW);
    if (p.bombW === 'carpet' && p.bay > 0) p.bayOpen = Math.max(p.bayOpen, 0.6); // Bombenteppich gewaehlt: Klappen stehen offen, Abwurf faellt sofort
    if (p.weapon === 'carpet' && trig && p.bay > 0 && p.bayOpen > 0.45) { // Bombenteppich (nach kurzem Oeffnen der Klappen)
      p.carpetT = (p.carpetT || 0) + dt;
      while (p.carpetT >= 1 / W.BAY.rate && p.bay > 0) {
        p.carpetT -= 1 / W.BAY.rate; p.bayN = (p.bayN || 0) + 1; p.bayOpen = 1.2;
        if (!p.infinite) p.bay--;
        const side = p.bayN % 2 ? 0.35 : -0.35, back = ((p.bayN >> 1) % 4) * 0.8 - 1.2;
        const sv = M.add(M.mul(r, (rnd(world) - 0.5) * 2 * W.BAY.spread), M.mul(f, (rnd(world) - 0.5) * W.BAY.spread));
        world.shots.push({ id: world.nextId++, kind: 'small', owner: p.id, life: 60, pos: M.add(ac.pos, M.add(M.mul(u, W.craftDef(p.craft).dropUp), M.add(M.mul(r, side), M.mul(f, back)))), vel: M.add(ac.vel, M.add(M.mul(u, -2), sv)) });
        world.events.push({ type: 'release', owner: p.id, store: 'carpet', n: p.bayN });
      }
      if (!p.bay) W.nextWeapon(p, 'bomb');
    } else p.carpetT = 0;
    const fresh = trig && !p.trigWas; p.trigWas = !!trig; // jeder neue Klick loest sofort aus (keine Nachladezeit); gehalten gilt die Folgezeit
    if (p.weapon !== 'carpet' && trig && (p.relTimer <= 0 || fresh) && W.count(p, p.weapon) > 0) {
      const type = p.weapon, spec = W.MISSILES[type];
      const lock = spec ? W.findLock(world, p, type) : null;
      // Ziel im Visier, aber ausserhalb der Reichweite: nicht verschwenden, nicht starten
      const cand = spec ? W.findLock(world, p, type, null, spec.range * 3) : null;
      const far = cand && M.len(M.sub({ x: cand.x, y: cand.y + W.TYPES[cand.type].h, z: cand.z }, ac.pos)) > spec.range;
      if (far) { p.relTimer = 0.6; world.events.push({ type: 'nolock', owner: p.id, text: 'Target too far – max ' + (spec.range / 1000).toFixed(0) + ' km' }); }
      else { // Lenkwaffen starten auch ohne Erfassung: ihr Suchkopf schaltet im Flug selbst auf
        const side = W.stationX(p, take(p, type));
        const from = M.add(ac.pos, M.add(M.mul(u, W.craftDef(p.craft).railUp), M.mul(r, side)));
        const shot = { id: world.nextId++, owner: p.id, pos: from };
        if (W.STORES[type].nuke) {
          p.relTimer = 1; Object.assign(shot, { kind: 'nuke', sub: type, life: 300, vel: M.add(ac.vel, M.mul(u, -3)) });
          world.events.push({ type: 'release', owner: p.id, store: type });
        } else if (type === 'bomb' || type === 'cluster') {
          p.relTimer = 0.4; Object.assign(shot, { kind: type, life: 60, vel: M.add(ac.vel, M.mul(u, -3)) });
          world.events.push({ type: 'release', owner: p.id, store: type });
        } else if (type === 'rockets') {
          const rt = W.rocketTargets(world, p).find((c) => !c.claimed); // eine Rakete je Ziel
          p.relTimer = 0.14; Object.assign(shot, { target: rt ? rt.t.id : null, kind: 'rocket', life: W.ROCKET.life, burn: W.ROCKET.burn, pos: M.add(from, M.mul(f, 3)), vel: M.mul(fg, Math.max(0, M.dot(ac.vel, fg)) + 40) }); // startet genau in Richtung der Nase (wohin du ziehst), nicht in Flugrichtung
          world.events.push({ type: 'launch', owner: p.id });
        } else {
          p.relTimer = 0.8; Object.assign(shot, { kind: 'missile', sub: type, target: lock ? lock.id : null, life: spec.life, pos: M.add(from, M.mul(f, 3)), vel: M.add(ac.vel, M.mul(fg, 30)) });
          const D = W.MIS_DROP, drop = !!inp.drop && !ac.onGround && W.craftDef(p.craft).cls !== 'ground' && from.y - TF.Terrain.surfaceAt(from.x, from.z) > D.clear;
          if (drop) Object.assign(shot, { drop: D.time, nx: f.x, ny: f.y, nz: f.z, pos: from, vel: M.add(ac.vel, M.mul(u, -D.push)) }); // nur mit Action cam und genug Luft darunter
          world.events.push({ type: 'launch', owner: p.id, missile: type, target: lock ? lock.id : null, drop });
        }
        world.shots.push(shot);
        if (!W.count(p, p.weapon)) W.nextWeapon(p, W.groupOf(p.weapon));
      }
    }
    W.fixSel(p); if (!W.count(p, p.weapon)) p.weapon = (W.groupOf(p.weapon) === 'mis' ? p.misW : p.bombW) || p.bombW || p.misW || p.weapon;
    p.selSeen = p.weapon;
    W.updateMass(p);
  }

  function stepTargets(world, dt) {
    const Te = TF.Terrain, total = W.roadLength();
    const column = world.targets.filter((t) => t.s !== undefined).sort((a, b) => b.s - a.s);
    let limit = total - 30; // Fahrzeuge halten Abstand; ein Wrack blockiert die Nachfolger
    for (const t of column) {
      if (t.alive) {
        t.s = Math.min(t.s + t.speed * dt, limit);
        const p = W.roadPoint(t.s);
        t.x = p.x; t.z = p.z; t.heading = p.heading; t.y = Te.heightAt(p.x, p.z);
      }
      limit = t.s - 22;
    }
    for (const t of world.targets) {
      if (t.cx === undefined) continue;
      if (t.alive) {
        t.ang += ((t.spd || 38) / t.rad) * dt; // Hubschrauber 38 m/s, Jagdflugzeuge 110 m/s
        t.x = t.cx + Math.cos(t.ang) * t.rad; t.z = t.cz + Math.sin(t.ang) * t.rad; t.y = t.alt;
        t.heading = -t.ang + Math.PI;
      } else { // abgeschossen: faellt zu Boden
        const g = Te.surfaceAt(t.x, t.z);
        if (t.y > g) { t.vy = (t.vy || 0) - 9.81 * dt; t.y = Math.max(g, t.y + t.vy * dt); if (t.y <= g) world.events.push({ type: 'explosion', pos: { x: t.x, y: g, z: t.z }, size: 22 }); }
      }
    }
  }

  // Zuege: fahren den Ring ab und halten an jedem Bahnhof. Ohne Lok steht der Zug; ein zerstoerter Wagen kuppelt alles dahinter ab.
  function stepTrains(world, dt) {
    if (!world.trains) return;
    const Te = TF.Terrain, L = Te.railLength(), stops = Te.railStops(), C = W.TRAIN, byId = new Map();
    for (const t of world.targets) if (t.rs !== undefined) byId.set(t.id, t);
    world.trains.forEach((tr, k) => {
      const cut = tr.cars.findIndex((id) => !byId.get(id).alive);
      if (cut >= 0) { for (const id of tr.cars.slice(cut)) byId.get(id).train = -1; tr.cars = tr.cars.slice(0, cut); } // abgekuppelt: bleibt als Hindernis stehen
      if (!tr.cars.length) { tr.speed = 0; return; }
      let vt = C.speed;
      for (const t of byId.values()) if (t.train !== k) { const d = (((t.rs - tr.s) % L) + L) % L; if (d > 0 && d < 60) vt = 0; } // Wrack oder anderer Zug voraus
      if (tr.wait > 0) { tr.wait -= dt; vt = 0; }
      else { let ds = 1e9, ni = -1; stops.forEach((st, i) => { if (i === tr.last) return; const d = (((st.s - tr.s) % L) + L) % L; if (d < ds) { ds = d; ni = i; } });
        vt = Math.min(vt, Math.sqrt(2 * C.brake * 0.6 * ds) + 0.6);
        if (ds < 1.5 && vt > 0) { tr.wait = C.wait; tr.last = ni; vt = 0; tr.speed = 0; } }
      tr.speed += M.clamp(vt - tr.speed, -C.brake * dt, C.accel * dt);
      tr.s = (tr.s + tr.speed * dt) % L;
      tr.cars.forEach((id, i) => { const t = byId.get(id), p = Te.railPoint(tr.s - i * C.gap); t.rs = (((tr.s - i * C.gap) % L) + L) % L; t.x = p.x; t.z = p.z; t.heading = p.heading; t.y = Te.heightAt(p.x, p.z); });
    });
  }
  // Militaerbasis: solange ein Hangar steht, startet jede Minute eine Welle Jaeger (2 oder 3) und zwei Jagdpanzer fahren los.
  // Die Verstaerkung haelt auf den naechsten Spieler zu. Obergrenzen: W.BASE.
  // Nachschub auf Knopfdruck (Mehrspieler: nur der Host): ein zufaelliger Wurf neuer Gegner. Jeder Wurf bringt einen
  // Stuetzpunkt an einer freien Stelle im Land (Gebaeude, Flak, Panzer, Lastwagen, manchmal ein Radar, Hubschrauber darueber),
  // Jaeger von der See, Jagdpanzer und, wenn auf dem Ring Platz ist, einen Zug. Obergrenzen: W.SPAWN.
  // Gibt zurueck, was dazukam ({ text, n }), oder null, wenn die Welt voll ist.
  W.spawnWave = function (world) {
    if (world.mp && !world.mp.host) return null;
    const C = W.SPAWN, D = W.DIFFICULTY[world.difficulty], Te = TF.Terrain, n0 = world.targets.length, A = Te.AIRFIELD;
    const live = world.targets.filter((t) => t.alive), count = (f) => live.filter(f).length, ri = (a, b) => a + Math.floor(rnd(world) * (b - a + 1));
    if (live.length >= C.maxAlive) return null;
    const mk = (type, x, z, extra) => { const T = W.TYPES[type], t = Object.assign({ id: world.nextId++, type, x, y: Te.heightAt(x, z), z, heading: rnd(world) * 6.28, hp: T.hp, alive: true }, extra); world.targets.push(t); return t; };
    const free = (x, z, r) => !Te.isWater(x, z) && Te.heightAt(x, z) > 3 && !Te.nearAirfield(x, z) && Math.hypot(x - A.x, z - A.z) > 1800 && !world.targets.some((t) => t.alive && Math.hypot(t.x - x, t.z - z) < r);
    const made = {}, note = (k, n) => { if (n) made[k] = (made[k] || 0) + n; };
    // Stuetzpunkt
    for (let n = 0; n < 80; n++) { const x = (rnd(world) - 0.5) * Te.SIZE * 0.8, z = (rnd(world) - 0.5) * Te.SIZE * 0.8;
      if (!free(x, z, 160) || !free(x + 70, z + 50, 30) || !free(x - 70, z - 50, 30)) continue;
      const put = (type, dx, dz, extra) => { if (Te.isWater(x + dx, z + dz)) return 0; mk(type, x + dx, z + dz, extra); return 1; };
      note('building', put(rnd(world) < 0.5 ? 'halle' : 'baracke', 0, 0)); for (let i = ri(0, 2); i > 0; i--) note('building', put('tanklager', 45 + i * 22, -30 + i * 14));
      if (rnd(world) < 0.4) note('radar', put('radar', -60, 40));
      for (let i = ri(1, 2); i > 0; i--) note('flak', put('flak', -50 + i * 70, 70 - i * 30));
      for (let i = ri(1, 3); i > 0; i--) note('tank', put('panzer', -40 + i * 16, -60));
      for (let i = ri(0, 2); i > 0; i--) note('truck', put('lkw', 20 + i * 12, 30));
      if (count((t) => t.type === 'heli') < C.maxHelis) for (let i = ri(0, 2); i > 0; i--) { mk('heli', x, z, { cx: x, cz: z, rad: 300 + rnd(world) * 300, ang: rnd(world) * 6.28, alt: Te.heightAt(x, z) + 130 + rnd(world) * 90 }); note('helicopter', 1); }
      break; }
    // Jaeger von der See und Jagdpanzer: halten auf den naechsten Spieler zu (wave)
    const near = nearestPlayer(world, { x: 0, y: 0, z: 0 }, 1e9, false, true), pp = near ? near.p.ac.pos : { x: A.x, y: 600, z: A.z };
    const nJ = D.rate ? Math.max(0, Math.min(ri(1, 3), C.maxJets - count((t) => t.type === 'jet'))) : 0, ang = rnd(world) * Math.PI * 2, R = Te.SIZE * 0.46;
    for (let i = 0; i < nJ; i++) { const x = Math.cos(ang) * R + i * 60, z = Math.sin(ang) * R, alt = Math.max(500, pp.y);
      mk('jet', x, z, { wave: true, px: pp.x, pz: pp.z, rad: 1400, alt, a: Math.atan2(pp.z - z, pp.x - x), spd: 110, heading: 0 }).y = alt; }
    note('fighter', nJ);
    let nT = Math.max(0, Math.min(ri(1, 3), C.maxTanks - count((t) => t.type === 'jagdpanzer')));
    for (let n = 0; n < 60 && nT > 0; n++) { const x = (rnd(world) - 0.5) * Te.SIZE * 0.8, z = (rnd(world) - 0.5) * Te.SIZE * 0.8;
      if (!free(x, z, 40) || Math.hypot(x - pp.x, z - pp.z) < 900) continue;
      for (let i = 0; nT > 0 && i < 3; i++) if (!Te.isWater(x + i * 40, z)) { mk('jagdpanzer', x + i * 40, z, { wave: true }); nT--; note('hunter tank', 1); } }
    // Zug: eine freie Stelle auf dem Ring suchen
    if (world.trains && Te.railLength && Te.railLength() > 0 && world.trains.filter((tr) => tr.cars.length).length < C.maxTrains) { const L = Te.railLength(), cars = C.trains[ri(0, C.trains.length - 1)], len = cars.length * W.TRAIN.gap;
      for (let n = 0; n < 12; n++) { const s0 = rnd(world) * L;
        if (world.targets.some((t) => t.rs !== undefined && ((((s0 - t.rs) % L) + L) % L < len + 150 || (((t.rs - s0) % L) + L) % L < 150))) continue;
        const k = world.trains.length, tr = { s: s0, speed: 0, wait: 0, last: -1, cars: [] };
        cars.forEach((type, i) => { const rs = (((s0 - i * W.TRAIN.gap) % L) + L) % L, q = Te.railPoint(rs); tr.cars.push(mk(type, q.x, q.z, { rs, train: k, heading: q.heading }).id); });
        world.trains.push(tr); note('train', 1); break; } }
    const n = world.targets.length - n0; if (!n) return null;
    if (world.mp) for (let i = n0; i < world.targets.length; i++) world.mp.out.push({ k: 't', t: wire(world.targets[i]) }); // an die Mitspieler
    if (world.mission.state !== 'fly' && world.targets.slice(n0).some((t) => W.isPrimary(world, t))) world.mission.state = 'fly'; // neue Hauptziele: der Auftrag laeuft wieder
    const text = Object.keys(made).map((k) => made[k] + ' ' + k + (made[k] > 1 ? 's' : '')).join(', ');
    world.events.push({ type: 'message', text: 'New enemies: ' + text });
    return { n, text };
  };
  function stepWave(world, dt) { // Verstaerkung (Basis und Nachschub) folgt dem naechsten Spieler
    const Te = TF.Terrain; let near;
    for (const t of world.targets) {
      if (!t.wave || !t.alive) continue;
      if (near === undefined) near = nearestPlayer(world, { x: t.x, y: 0, z: t.z }, 1e9, false, true) || null; // Jagdpanzer fahren auch auf einen Spieler in der Schutzzone zu (schiessen aber nicht)
      if (!near) return;
      const pp = near.p.ac.pos;
      if (t.type === 'jet') { t.px = pp.x; t.pz = pp.z; }
      else { const dx = pp.x - t.x, dz = pp.z - t.z, d = Math.hypot(dx, dz);
        if (d > W.BASE.standoff) { const nx = t.x + (dx / d) * W.BASE.tankSpeed * dt, nz = t.z + (dz / d) * W.BASE.tankSpeed * dt;
          if (!Te.isWater(nx, nz)) { t.x = nx; t.z = nz; t.y = Te.heightAt(nx, nz); } }
        t.heading = Math.atan2(-dx, -dz); }
    }
  }
  function stepBase(world, dt) {
    const B = world.base, D = W.DIFFICULTY[world.difficulty], Te = TF.Terrain;
    if (!B || !D.rate) return;
    const near = nearestPlayer(world, { x: B.x, y: 0, z: B.z }, 1e9, false, true);
    const hangars = world.targets.filter((t) => t.type === 'hangar' && t.alive);
    if (!hangars.length) { if (!B.down) { B.down = true; world.events.push({ type: 'message', text: 'Military base destroyed – no more reinforcements' }); } return; }
    if (world.mp && !world.mp.host) return; // Mehrspieler: Wellen startet nur der Host
    B.timer -= dt; if (B.timer > 0 || !near) return;
    B.timer = W.BASE.every; B.wave++;
    const alive = (type) => world.targets.filter((t) => t.wave && t.alive && t.type === type).length, pp = near.p.ac.pos;
    const nJ = Math.max(0, Math.min(2 + (B.wave % 2), Math.round(W.BASE.jets * D.rate) - alive('jet'))), nT = Math.max(0, Math.min(2, W.BASE.tanks - alive('jagdpanzer')));
    const mk = (type, x, z, extra) => { const T = W.TYPES[type]; world.targets.push(Object.assign({ id: world.nextId++, type, x, y: Te.heightAt(x, z), z, heading: 0, hp: T.hp, alive: true, wave: true }, extra)); };
    for (let i = 0; i < nJ; i++) { const h = hangars[i % hangars.length], a = Math.atan2(pp.z - h.z, pp.x - h.x);
      mk('jet', h.x + i * 30, h.z + 60, { px: pp.x, pz: pp.z, rad: 1400, alt: Math.max(500, pp.y), a, spd: 110 }); world.targets[world.targets.length - 1].y += 25; }
    for (let i = 0; i < nT; i++) mk('jagdpanzer', B.x - 30 + i * 60, B.z + 150, {});
    if (nJ || nT) world.events.push({ type: 'message', text: 'Enemy base: ' + [nJ ? nJ + (nJ > 1 ? ' fighters take off' : ' fighter takes off') : '', nT ? nT + (nT > 1 ? ' hunter tanks roll out' : ' hunter tank rolls out') : ''].filter(Boolean).join(', ') });
  }

  // Naechster fliegender, lebender Spieler in Reichweite
  // Schutzzone: am eigenen Flugplatz (oder Traeger) und tiefer als 150 m wird niemand beschossen oder verfolgt
  W.safeAtBase = (p) => TF.Terrain.nearAirfield(p.ac.pos.x, p.ac.pos.z) && p.ac.pos.y - TF.Terrain.surfaceAt(p.ac.pos.x, p.ac.pos.z) < 150;
  function nearestPlayer(world, pos, range, airborneOnly, evenSafe) {
    let best = null, bd = range;
    for (const id in world.players) {
      const p = world.players[id];
      if (p.ac.crashed || p.hp <= 0 || (airborneOnly && p.ac.onGround) || (!evenSafe && W.safeAtBase(p))) continue;
      const d = M.len(M.sub(p.ac.pos, pos));
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { p: best, d: bd } : null;
  }
  // Eigene Flak: Sprenggranaten auf feindliche Jaeger in Reichweite (Treffer im Sprengradius, Streuung waechst mit der Entfernung)
  W.ALLY_FLAK = { range: 2400, every: 0.9, radius: 20, damage: 22 };
  function stepAllies(world, dt) {
    const G = W.ALLY_FLAK;
    for (const a of world.allies || []) {
      let best = null, bd = G.range;
      for (const t of world.targets) if (t.type === 'jet' && t.alive) { const d = Math.hypot(t.x - a.x, t.y - a.y, t.z - a.z); if (d < bd) { bd = d; best = t; } }
      if (!best) continue;
      a.heading = Math.atan2(-(best.x - a.x), -(best.z - a.z));
      if ((a.timer -= dt) > 0) continue;
      a.timer = G.every;
      const spread = 6 + bd * 0.012, pos = { x: best.x + (rnd(world) - 0.5) * 2 * spread, y: best.y + (rnd(world) - 0.5) * 2 * spread, z: best.z + (rnd(world) - 0.5) * 2 * spread };
      world.events.push({ type: 'flakburst', pos, big: false });
      const miss = Math.hypot(pos.x - best.x, pos.y - best.y, pos.z - best.z);
      if (miss < G.radius) damage(world, best, G.damage * (1 - miss / G.radius) + 5, null);
    }
  }
  function stepJets(world, dt) {
    const Te = TF.Terrain;
    for (const t of world.targets) {
      if (t.type !== 'jet') continue;
      if (!t.alive) { // abgeschossen: faellt zu Boden
        const g = Te.surfaceAt(t.x, t.z);
        if (!t.down && t.y > g) { t.vy = (t.vy || 0) - 9.81 * dt; t.y = Math.max(g, t.y + t.vy * dt); t.x += Math.cos(t.a) * 60 * dt; t.z += Math.sin(t.a) * 60 * dt;
          if (t.y <= g) { t.down = true; t.y = Te.surfaceAt(t.x, t.z); world.events.push({ type: 'explosion', pos: { x: t.x, y: t.y, z: t.z }, size: 26 }); } } // aufgeschlagen: bleibt liegen (am Hang rutschte das Wrack sonst weiter und explodierte in jedem Schritt neu)
        else if (!t.down) t.down = true;
        continue;
      }
      // Verfolgt fliegende Spieler im Umkreis von 4,5 km, sonst Patrouille auf dem Kreis
      const prey = world.difficulty === 'aus' ? null : nearestPlayer(world, t, 4500 * W.sight(world), true); // Jaeger: Sicht 4,5 km, ohne Radar halb
      let tx, tz, ty = t.alt, rate = 0.22;
      if (prey) { tx = prey.p.ac.pos.x; tz = prey.p.ac.pos.z; ty = prey.p.ac.pos.y; rate = 0.38; }
      else { const th = Math.atan2(t.z - t.pz, t.x - t.px) + 0.35; tx = t.px + Math.cos(th) * t.rad; tz = t.pz + Math.sin(th) * t.rad; }
      let da = Math.atan2(tz - t.z, tx - t.x) - t.a;
      da = wrapA(da); // t.a waechst beim Kreisen ueber 2 Pi hinaus
      const turn = M.clamp(da, -rate * dt, rate * dt);
      t.a += turn; t.bank = (t.bank || 0) + (M.clamp(-da * 2, -1, 1) - (t.bank || 0)) * Math.min(1, 2 * dt);
      t.x += Math.cos(t.a) * t.spd * dt; t.z += Math.sin(t.a) * t.spd * dt;
      ty = Math.max(ty, Te.surfaceAt(t.x, t.z) + 150);
      t.y += M.clamp(ty - t.y, -30 * dt, 30 * dt);
      t.heading = Math.atan2(-Math.cos(t.a), -Math.sin(t.a));
    }
  }
  // Der Radarturm fuehrt alle Gegner. Solange er steht, gelten die vollen Reichweiten; ist er zerstoert, halbieren
  // sich Sicht und Reichweite aller Einheiten (Boden und Luft).
  W.RADAR_DOWN = { range: 0.5 };
  W.radarUp = (world) => world.targets.some((t) => t.type === 'radar' && t.alive);
  W.sight = (world) => (W.radarUp(world) ? 1 : W.RADAR_DOWN.range);
  function stepEnemyFire(world, dt) {
    const D = W.DIFFICULTY[world.difficulty];
    if (!D.rate) return;
    const radar = W.radarUp(world);
    for (const t of world.targets) {
      const gun = W.ENEMY_GUNS[t.type];
      if (!gun || !t.alive) continue;
      const range = gun.range * (radar ? 1 : W.RADAR_DOWN.range); // ohne Radarfahrzeug halbe Reichweite
      const from = targetCenter(t), near = nearestPlayer(world, from, range, false);
      t.cool = (t.cool || 0) - dt; t.burst = (t.burst || 0) - dt;
      if (!near) continue;
      const ac = near.p.ac;
      if (gun.cone) { // Jagdflugzeug schiesst nur, wenn der Spieler vor der Nase ist
        const d = M.norm(M.sub(ac.pos, from)), f = { x: Math.cos(t.a), y: 0, z: Math.sin(t.a) };
        if (Math.acos(M.clamp(M.dot(d, f), -1, 1)) > gun.cone) continue;
      }
      if (t.burst <= -W.BURST.off / D.rate) t.burst = W.BURST.on; // neuer Feuerstoss
      if (t.burst <= 0 || t.cool > 0) continue;
      t.cool = 1 / (gun.rate * D.rate);
      const seed = Math.floor(rnd(world) * 65536);
      W.enemyShot(world, t, near.p, seed);
      if (world.mp) world.mp.out.push({ k: 'e', i: t.id, n: near.p.remote ? near.p.num || 0 : world.mp.num || 0, r: seed }); // Mehrspieler: nur Schuetze, Ziel und Wuerfelwert
    }
  }
  // Ein Schuss eines Gegners auf einen Spieler. Streuung und Zeitzuender kommen aus einem kleinen Zufallsgenerator mit dem
  // Wuerfelwert seed: jeder Rechner rechnet denselben Schuss (Mehrspieler: der Host schickt nur Schuetze, Ziel, Wuerfelwert)
  W.enemyShot = function (world, t, p, seed) {
    const gun = W.ENEMY_GUNS[t.type], D = W.DIFFICULTY[world.difficulty]; if (!gun || !p) return null;
    let s = (seed >>> 0) + 0x6d2b79f5;
    const rr = () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    const ac = p.ac, from = targetCenter(t), dist = M.len(M.sub(ac.pos, from));
    // Vorhalt: wo ist das Fahrzeug, wenn das Geschoss ankommt? Dazu Streuung je nach Schwierigkeit
    const lead = M.add(ac.pos, M.mul(ac.vel, dist / gun.speed));
    const dir = M.norm(M.sub(lead, from)), sp = gun.spread * D.spread;
    dir.x += (rr() - 0.5) * 2 * sp; dir.y += (rr() - 0.5) * 2 * sp; dir.z += (rr() - 0.5) * 2 * sp;
    const fuse = gun.burst ? (dist / gun.speed) * (1 + (rr() - 0.5) * 2 * gun.fuse) : 0; // Zeitzuender: platzt etwas zu frueh oder zu spaet
    const shot = { id: world.nextId++, kind: 'eround', owner: 0, dmg: gun.dmg * D.dmg * W.ARMOR, life: gun.burst ? fuse : (gun.range * 1.4) / gun.speed, blast: gun.burst || 0,
      pos: M.add(from, M.mul(dir, 8)), vel: M.mul(M.norm(dir), gun.speed) };
    world.shots.push(shot); return shot;
  };
  // Treibstoff, Abschuss, Wartung auf dem Vorfeld
  // Kampfgebiet = die Karte (Te.SIZE im Quadrat). Ausserhalb: Warnung im HUD; mehr als W.BOUNDS.kill m draussen: Explosion
  // (unverwundbar: nur die Warnung).
  W.BOUNDS = { kill: 1500 };
  W.outside = (pos) => Math.max(0, Math.max(Math.abs(pos.x), Math.abs(pos.z)) - TF.Terrain.SIZE / 2);
  function stepPlayerState(world, p, inp, dt) {
    const ac = p.ac;
    if (ac.crashed) { p.outside = 0; return inp; }
    p.outside = W.outside(ac.pos);
    if (p.outside > W.BOUNDS.kill && !ac.invulnerable && !world.noBounds) { // world.noBounds: nur Testfluege ueber weite Strecken
      world.events.push({ type: 'explosion', pos: Object.assign({}, ac.pos), size: 14 });
      p.hp = 0; p.shotDown = 'Left the combat area'; ac.crashed = 'Left the combat area'; ac.vel = { x: 0, y: 0, z: 0 }; ac.throttle = 0; return inp;
    }
    if (p.hp > 0 && p.hp < 100 && p.sk.regen) p.hp = Math.min(100, p.hp + p.sk.regen * 0.1 * dt); // Selbstreparatur: je Stufe 1 % in 10 s
    if (p.hp <= 0) { // abgeschossen: steuerlos
      const gr = TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z); // auch im freien Spiel (dort prallt man sonst nur ab): am Boden ist Schluss
      if (ac.onGround || (ac.noCrash && ac.pos.y - gr < F.Pof(ac).gearHeight + 4)) { F.crash(ac, p.shotDown || 'Shot down', gr, true); return inp; }
      p.shotDown = p.shotDown || 'Shot down';
      return { pitch: -0.25, roll: 0.7, yaw: 0, throttle: 0 };
    }
    if (!p.infinite) p.fuel = Math.max(0, p.fuel - (W.FUEL.idle + (W.FUEL.full - W.FUEL.idle) * ac.throttle) * dt * W.craftDef(p.craft).fuelRate);
    if (W.craftDef(p.craft).ground && p.fuel <= 0 && !p.infinite) ac.spd = 0; // leer: steht
    if (p.fuel <= 0) {
      if (!p.dry) { p.dry = true; world.events.push({ type: 'message', owner: p.id, text: 'Out of fuel – engines off!' }); }
      inp = Object.assign({}, inp, { throttle: 0 });
    } else p.dry = false;
    const was = p.service;
    { // Schubduese: solange gehalten und Ladung da ist, viel Zusatzschub
      const want = !!inp.boost && p.boost > 0 && !ac.crashed && p.fuel > 0, was = ac.boost > 0;
      ac.boost = want ? W.boostPods(p.stations) : 0; // Anzahl brennender Duesen
      if (want && !p.infinite) p.boost = Math.max(0, p.boost - dt);
      if (want && !was) world.events.push({ type: 'boost', id: p.id });
      else if (!want && was && p.boost <= 0) world.events.push({ type: 'message', id: p.id, text: 'Boosters empty' });
    }
    p.service = ac.onGround && ac.speed < 1 && W.inService(ac.pos.x, ac.pos.z);
    // Fahrwerk automatisch: unter 60 m ueber Grund aus, ueber 120 m ein (keine Handsteuerung; am Boden immer ausgefahren)
    if (!ac.onGround && !ac.crashed && p.craft === 'jet') { // Hubschrauber: feste Kufen
      const agl = ac.pos.y - TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z), zone = agl < 60 ? 'low' : agl > 120 ? 'high' : p.gearZone;
      if (zone !== p.gearZone) {
        if (zone === 'low' && !ac.gear) { ac.gear = true; world.events.push({ type: 'autogear', owner: p.id, down: true }); }
        if (zone === 'high' && ac.gear) { ac.gear = false; world.events.push({ type: 'autogear', owner: p.id, down: false }); }
        p.gearZone = zone;
      }
    } else p.gearZone = 'low';
    if (p.service) {
      const S = W.SERVICE;
      // Jede Leistung kostet; ohne Geld (money null = freies Spiel) ist alles frei. Gekauft wird nur, was das Konto hergibt.
      const G = W.MONEY, free = true; // Wartung auf dem Vorfeld ist frei wie der Hangar
      const buy = (want) => want;
      p.hp += buy(Math.min(100 - p.hp, S.hp * dt), G.hp);
      p.fuel += buy(Math.min(p.fuelMax - p.fuel, S.fuel * dt), G.fuel);
      p.boost = Math.min(p.boostMax, p.boost + dt * 2); // Schubduesen laden auf dem Vorfeld nach
      p.gun += buy(Math.min(p.full.gun - p.gun, S.gun * dt * W.gunOf(p).full / W.GUN.full), W.gunOf(p).price);
      if (p.gunType2) p.gun2 += buy(Math.min(p.full.gun2 - p.gun2, S.gun * dt * W.GUNS[p.gunType2].full / W.GUN.full), W.GUNS[p.gunType2].price);
      if (p.pool) for (const k in p.pool) p.pool[k] += buy(Math.min(p.fullPool[k] - p.pool[k], S.gun * dt * W.GUNS[k].full / W.GUN.full), W.GUNS[k].price); // Turmmunition
      if (p.bay < p.full.bay) p.bay = Math.min(p.full.bay, p.bay + Math.max(1, Math.floor(30 * dt))); // Kleinbomben gratis
      p.storeTimer -= dt;
      let broke = !free && p.money < 1 && (p.hp < 100 || p.fuel < p.fuelMax || p.gun < p.full.gun || p.bay < p.full.bay);
      if (p.storeTimer <= 0) {
        const open = p.left.map((n, k) => k).filter((k) => p.left[k] < p.full.left[k]);
        const i = open[0];
        if (i !== undefined) { p.left[i] = p.full.left[i]; p.storeTimer = S.store; W.fixSel(p); }
        else if (open.length) broke = true;
      }
      const done = p.hp > 99.9 && p.fuel > p.fuelMax - 1 && p.gun > p.full.gun - 0.1 && (!p.gunType2 || p.gun2 > p.full.gun2 - 0.1) && p.bay >= p.full.bay && p.left.every((n, k) => n >= p.full.left[k]); // mit Spielraum: das Triebwerk verbraucht im Leerlauf ein wenig
      if (!was) { p.serviceDone = done; if (!p.serviceDone) world.events.push({ type: 'message', owner: p.id, text: 'Service: repairing, refuelling, rearming …' }); }
      else if (!p.serviceDone && done) { p.serviceDone = true; world.events.push({ type: 'message', owner: p.id, text: 'Service complete – ready for take-off' }); }
    }
    return inp;
  }

  function stepMission(world) {
    const m = world.mission, players = Object.values(world.players);
    if (m.state === 'won') return;
    const left = world.targets.filter((t) => t.alive && W.isPrimary(world, t)).length;
    m.left = left;
    if (m.state === 'fly' && left === 0) { m.state = 'rtb'; world.events.push({ type: 'message', text: 'Mission complete – return to the airfield and land!' }); }
    if (m.state === 'rtb' && players.some((p) => !p.ac.crashed && p.hp > 0 && p.ac.onGround && p.ac.speed < 3 && TF.Terrain.nearAirfield(p.ac.pos.x, p.ac.pos.z))) {
      m.state = 'won'; world.events.push({ type: 'message', text: 'Landed. Mission successful!' });
      for (const p of players) if (p.money !== null && !p.ac.crashed) { p.money += W.MONEY.won; p.earned += W.MONEY.won; }
    }
  }

  // inputs: { spielerId: { pitch, roll, yaw, throttle, brake, airbrake, fire, release } }
  W.step = function (world, inputs, dt) {
    world.time += dt;
    const mp = world.mp, auth = !mp || mp.host, n0 = world.shots.length; // auth: dieser Rechner fuehrt die Gegner (allein oder als Host)
    for (const id in world.players) {
      const p = world.players[id];
      if (p.remote) { stepRemote(world, p, dt); continue; } // Mitspieler: Lage kommt aus dem Netz
      let inp = inputs[id] || p.lastInput || { pitch: 0, roll: 0, yaw: 0, throttle: p.ac.throttle };
      p.lastInput = inp;
      const was = p.ac.crashed;
      inp = stepPlayerState(world, p, inp, dt);
      F.step(p.ac, inp, dt, TF.Terrain);
      obstacles(world, p, dt);
      if (!was && p.ac.crashed) {
        if (p.shotDown) p.ac.crashed = p.shotDown;
        world.events.push({ type: 'crash', owner: id, pos: Object.assign({}, p.ac.pos), reason: p.ac.crashed });
      }
      stepWeapons(world, p, inp, dt);
    }
    if (mp) for (let i = n0; i < world.shots.length; i++) if (!world.shots[i].main && !world.shots[i].ghost) mp.out.push(wireShot(world.shots[i])); // eigene neue Geschosse an die Mitspieler (Bordwaffe nicht: Feuer-Bit in der Lage)
    stepShots(world, dt);
    const nT = world.targets.length, nS = world.shots.length;
    stepTargets(world, dt); stepTrains(world, dt); stepWave(world, dt); stepBase(world, dt); if (auth) stepAllies(world, dt);
    stepJets(world, dt);
    if (auth) stepEnemyFire(world, dt);
    if (mp) { for (let i = nT; i < world.targets.length; i++) mp.out.push({ k: 't', t: wire(world.targets[i]) }); // Verstaerkung und Gegnerfeuer des Hosts
    }
    stepMission(world); W.tidy(world);
  };

  // ---------- Mehrspieler ----------
  // Jeder Rechner simuliert die ganze Welt und sein eigenes Fahrzeug. Ausgetauscht werden nur Daten (world.mp.out -> W.netApply):
  //   'u' Lage des eigenen Fahrzeugs (W.netState, binaer mit W.netPack, bis 10-mal je Sekunde), 'p' Fahrzeug und Beladung,
  //   's' neue Geschosse (beim Empfaenger nur Bild: ghost), 'd' Schaden an Zielen, 'c' Krater, 'f' umgefahrener Baum,
  //   vom Host: 't' neue Gegner, 'y' Lage der beweglichen Gegner und Zustand aller Ziele (W.netSync), 'w' ganze Welt (W.netSnap).
  // Der Host fuehrt Gegnerfeuer, Verstaerkung und eigene Flak; faellt er aus, uebernimmt der naechste (world.mp.host).
  const r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10;
  // Geschoss knapp verpackt: a = [Art, Ort (dm), Geschwindigkeit (dm/s), Lebensdauer]; s = alles Uebrige, nur wenn vorhanden
  function wireShot(o) {
    const rest = {}; let any = false;
    for (const k in o) { const v = o[k]; if (k === 'id' || k === 'owner' || k === 'kind' || k === 'pos' || k === 'vel' || k === 'life' || k === 'ghost' || k === 'tp' || v === false || v === null || v === undefined || v === 0) continue;
      rest[k] = typeof v === 'number' ? Math.round(v * 1000) / 1000 : v; any = true; }
    const m = { k: 's', a: [o.kind, r1(o.pos.x), r1(o.pos.y), r1(o.pos.z), r1(o.vel.x), r1(o.vel.y), r1(o.vel.z), r2(o.life)] };
    if (any) m.s = wire(rest);
    return m;
  }
  // Lage binaer: Ort 3 x float32, Geschwindigkeit 3 x int16 (2 cm/s), Lage 4 x int16, Schub, Zustand, Merker je 1 Byte,
  // Turm, Rohr, Fahrt je int16; Panzer dazu die Wanne (4 x int16). 35 Bytes (Panzer 43) statt 80.
  W.netPack = function (u) {
    const hull = u[12] & 16, b = new Uint8Array(hull ? 49 : 41), d = new DataView(b.buffer), i16 = (o, v, k) => d.setInt16(o, Math.max(-32767, Math.min(32767, Math.round(v * k))));
    d.setFloat32(0, u[0]); d.setFloat32(4, u[1]); d.setFloat32(8, u[2]);
    i16(12, u[3], 50); i16(14, u[4], 50); i16(16, u[5], 50);
    i16(18, u[6], 32767); i16(20, u[7], 32767); i16(22, u[8], 32767); i16(24, u[9], 32767);
    b[26] = Math.round(Math.max(0, Math.min(1, u[10])) * 255); b[27] = Math.max(0, Math.min(200, Math.ceil(u[11] * 2))); b[28] = u[12];
    i16(29, u[13], 10000); i16(31, u[14], 10000); i16(33, u[15], 50);
    i16(35, u[20] || 0, 10000); i16(37, u[21] || 0, 10000); // Zielrichtung der Bordwaffe (Gier, Nick)
    d.setUint16(39, Math.max(0, Math.min(65535, Math.round(u[22] || 0)))); // Abschuesse des Spielers
    if (hull) { i16(41, u[16], 32767); i16(43, u[17], 32767); i16(45, u[18], 32767); i16(47, u[19], 32767); }
    return b;
  };
  W.netUnpack = function (b) {
    if (!b || (b.length !== 41 && b.length !== 49)) return null;
    const d = new DataView(b.buffer, b.byteOffset, b.length), g = (o, k) => d.getInt16(o) / k, hull = b.length === 49;
    return [d.getFloat32(0), d.getFloat32(4), d.getFloat32(8), g(12, 50), g(14, 50), g(16, 50), g(18, 32767), g(20, 32767), g(22, 32767), g(24, 32767), b[26] / 255, b[27] / 2, b[28],
      g(29, 10000), g(31, 10000), g(33, 50), hull ? g(41, 32767) : 0, hull ? g(43, 32767) : 0, hull ? g(45, 32767) : 0, hull ? g(47, 32767) : 1, g(35, 10000), g(37, 10000), d.getUint16(39)];
  };
  const wire = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
  W.mpStart = function (world, host) { world.mp = { me: 'local', host: !!host, out: [] }; return world; };
  W.netId = (peer) => 'n' + peer;
  function stepRemote(world, p, dt) {
    const n = p.net, ac = p.ac; if (!n) return;
    remoteGun(world, p, dt);
    n.age = Math.min(0.6, n.age + dt);
    const k = n.fresh ? 1 : Math.min(1, 12 * dt); n.fresh = false;
    for (const a of ['x', 'y', 'z']) { ac.pos[a] += (n.pos[a] + n.vel[a] * n.age - ac.pos[a]) * k; ac.vel[a] = n.vel[a]; }
    const d = ac.q.x * n.q.x + ac.q.y * n.q.y + ac.q.z * n.q.z + ac.q.w * n.q.w, sg = d < 0 ? -1 : 1;
    ac.q = M.qnorm ? M.qnorm({ x: ac.q.x + (n.q.x * sg - ac.q.x) * k, y: ac.q.y + (n.q.y * sg - ac.q.y) * k, z: ac.q.z + (n.q.z * sg - ac.q.z) * k, w: ac.q.w + (n.q.w * sg - ac.q.w) * k }) : n.q;
    ac.speed = M.len(ac.vel);
  }
  // Bordwaffe eines Mitspielers: er meldet nur "feuert" und die Richtung, die Kugeln (Bilder ohne Schaden) entstehen hier
  function remoteGun(world, p, dt) {
    p.gunTimer = (p.gunTimer || 0) - dt; p.beamTo = null;
    if (p.netFire && !p.ac.crashed && p.gunType && W.GUNS[p.gunType].continuous) { // Strahllaser: nur das Bild, bis zum ersten Ziel oder zum Boden
      const G = W.GUNS[p.gunType], from = p.ac.pos, dir = p.netDir || M.rot(p.ac.q, { x: 0, y: 0, z: -1 }); let len = G.range;
      for (const t of world.targets) { if (!t.alive) continue; const c = targetCenter(t), al = M.dot(M.sub(c, from), dir); if (al > 0 && al < len && segDist(from, M.add(from, M.mul(dir, G.range)), c) < W.TYPES[t.type].r) len = al; }
      for (let d = 20; d < len; d += 20) { const q = M.add(from, M.mul(dir, d)); if (q.y < TF.Terrain.surfaceAt(q.x, q.z)) len = d; }
      p.beamTo = M.add(from, M.mul(dir, len)); p.beamHit = len < G.range; return;
    }
    if (!p.netFire || p.ac.crashed || p.gunTimer > 0) return;
    const G = W.GUNS[p.gunType]; if (!G || G.continuous) return;
    p.gunTimer = 1 / G.rate;
    const ac = p.ac, CD = W.craftDef(p.craft), f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), u = M.rot(ac.q, { x: 0, y: 1, z: 0 }), r = M.rot(ac.q, { x: 1, y: 0, z: 0 });
    const mzU = CD.muzzle[0], mzF = CD.muzzle[1], dir0 = p.netDir || f;
    for (const mx of CD.gunX || (G.twin ? [-CD.twinX, CD.twinX] : [0])) {
      const from = M.add(ac.pos, M.add(M.mul(f, mx ? (CD.gunF || 1) : mzF), M.add(M.mul(u, mx ? (CD.gunU === undefined ? -0.4 : CD.gunU) : mzU), M.mul(r, mx))));
      const s = G.spread, dir = M.norm(M.add(dir0, M.add(M.mul(r, (Math.random() - 0.5) * 2 * s), M.mul(u, (Math.random() - 0.5) * 2 * s))));
      world.shots.push({ id: world.nextId++, kind: 'round', owner: p.id, ghost: true, life: G.life, dmg: 0, beam: !!G.beam, vis: G.vis, he: !!G.he, pos: from, vel: M.add(ac.vel, M.mul(dir, G.speed)) });
    }
  }
  // Lage des eigenen Fahrzeugs als Zahlenreihe (wird binaer verschickt)
  W.netState = function (p) {
    const a = p.ac, h = a.hull || { x: 0, y: 0, z: 0, w: 1 }, fire = p.gunHot > 0 && !a.crashed, gd = p.gunDir || { x: 0, y: 0, z: -1 };
    return [a.pos.x, a.pos.y, a.pos.z, a.vel.x, a.vel.y, a.vel.z, a.q.x, a.q.y, a.q.z, a.q.w, a.throttle, p.hp,
      (a.gear ? 1 : 0) + (a.onGround ? 2 : 0) + (a.crashed ? 4 : 0) + (a.boost > 0 ? 8 : 0) + (a.hull ? 16 : 0) + (fire ? 32 : 0), a.turret || 0, a.elev || 0, a.spd || 0, h.x, h.y, h.z, h.w,
      Math.atan2(gd.x, -gd.z), Math.asin(Math.max(-1, Math.min(1, gd.y))), p.kills || 0];
  };
  W.netSync = function (world, full) { // Host: bewegliche Gegner, Zuege, Basis; full: dazu der Zustand aller beschaedigten Ziele
    const m = [], y = { k: 'y', time: r1(world.time), m }, seen = (world.mp && (world.mp.ySeen || (world.mp.ySeen = {}))) || {};
    for (const t of world.targets) if (t.alive && t.rs === undefined && (t.s !== undefined || t.cx !== undefined || t.wave || t.type === 'jet')) {
      const o = seen[t.id]; if (!full && o && Math.abs(o[0] - t.x) + Math.abs(o[1] - t.y) + Math.abs(o[2] - t.z) < 1.5) continue; // steht still: nichts zu berichtigen
      seen[t.id] = [t.x, t.y, t.z];
      m.push([t.id, Math.round(t.x), Math.round(t.y), Math.round(t.z), r2(t.heading), t.s !== undefined ? r1(t.s) : Math.round((t.cx !== undefined ? t.ang : t.a || 0) * 1000) / 1000]); }
    if (world.trains) y.tr = world.trains.map((tr) => [r1(tr.s), r1(tr.speed), r1(tr.wait || 0), tr.last === undefined ? -1 : tr.last]);
    if (world.base) y.b = [r1(world.base.timer), world.base.wave];
    if (full) y.h = world.targets.filter((t) => t.hp < W.TYPES[t.type].hp).map((t) => [t.id, r1(t.hp)]);
    return y;
  };
  W.netSnap = function (world) { // ganze Welt fuer einen neuen Mitspieler (ohne Spieler und Geschosse)
    return { k: 'w', opts: { seed: world.seed, layout: world.layout, difficulty: world.difficulty, mission: world.mission.id }, time: world.time, nextId: world.nextId, rng: world.rng,
      targets: wire(world.targets), trains: wire(world.trains || null), base: wire(world.base || null), allies: wire(world.allies || null), craters: wire(world.craters), burns: world.burns, felled: Object.keys(world.felled), mission: wire(world.mission) };
  };
  W.netWorld = function (snap) { // Welt aus W.netSnap aufbauen
    const world = W.create(snap.opts); TF.Terrain.trees(); // Baumliste vor den Kratern anlegen: sie haengt von den Hoehen ab und muss ueberall gleich sein
    world.time = snap.time; world.nextId = snap.nextId; world.rng = snap.rng; world.targets = snap.targets.filter((t) => t && own(W.TYPES, t.type) && isFinite(t.x + t.y + t.z + t.hp + t.id)); world.mission = snap.mission;
    if (![world.time, world.nextId, world.rng].every((v) => typeof v === 'number' && isFinite(v))) throw new Error('unusable world');
    if (snap.trains) { const ids = new Set(world.targets.map((t) => t.id)); world.trains = snap.trains; for (const tr of world.trains) tr.cars = tr.cars.filter((id) => ids.has(id)); } if (snap.base) world.base = snap.base; if (snap.allies) world.allies = snap.allies;
    for (const c of snap.craters || []) { world.craters.push(c); TF.Terrain.applyCrater(c); }
    for (const i of snap.felled || []) world.felled[i] = true;
    for (const b of snap.burns || []) if (b && isFinite(b.x + b.z + b.r)) world.burns.push({ x: b.x, z: b.z, r: b.r });
    return W.mpStart(world, false);
  };
  // Geschosse der Bordwaffe kompakt: alle Schuss einer Sammelnachricht mit gleichem Aussehen werden ein Eintrag 'g'
  // (Ganzzahlen, jeder Schuss als Abstand zum vorigen); beim Empfaenger sind es wieder einzelne Bilder ('s', ghost)
  W.netRounds = function (list) { // Kugeln (round: Geschuetztuerme, eround: Gegnerfeuer des Hosts) mit gleichem Aussehen und gleicher Flugzeit: ein Eintrag
    const out = [], groups = {}; let E = null;
    for (const m of list) {
      if (m && m.k === 'e') { if (!E) { E = { k: 'E', a: [] }; out.push(E); } E.a.push(m.i, m.n, m.r); continue; } // Gegnerschuesse: je drei Zahlen
      const kind = m && m.k === 's' && m.a ? m.a[0] : null;
      if (kind !== 'round' && kind !== 'eround') { out.push(m); continue; }
      const extra = Object.assign({}, m.s || {}); if (kind === 'round') delete extra.dmg; // fremde Kugeln sind nur Bilder
      const key = kind + '|' + m.a[7] + '|' + JSON.stringify(extra);
      let g = groups[key];
      if (!g) { g = groups[key] = { k: 'g', n: kind, l: m.a[7], a: [], last: null }; if (Object.keys(extra).length) g.s = extra; out.push(g); }
      const now = m.a.slice(1, 7).map(Math.round);
      g.a.push(...(g.last ? now.map((v, i) => v - g.last[i]) : now)); g.last = now;
    }
    for (const g of out) if (g.k === 'g') delete g.last;
    return out;
  };
  W.netLeave = function (world, peer) { delete world.players[W.netId(peer)]; };
  // Nachricht eines Mitspielers anwenden; from: seine Peer-Kennung
  // Mehrspieler: Farbe eines Mitspielers nach seiner Raumnummer (Kasten im Bild, Pfeil auf der Karte, Punkt im Radar)
  W.MP_COLORS = ['#4fc3ff', '#ff7ad9', '#7dff6a', '#ffb347', '#b58cff', '#ff5e5e', '#3ee0c8', '#f5f56a',
    '#2f6bff', '#c98a4b', '#00a35c', '#ff2fa0', '#a9b7c6', '#8a3ffc', '#b30f2d', '#c3f000'];
  W.playerColor = (p) => W.MP_COLORS[((p && p.num ? p.num : 1) - 1) % W.MP_COLORS.length];
  // Der Raum ist offen: nur bekannte Namen und Werte annehmen, sonst wirft jeder weitere Zeitschritt einen Fehler
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), KINDS = ['round', 'eround', 'missile', 'rocket', 'bomb', 'cluster', 'small', 'bomblet', 'nuke'];
  W.netApply = function (world, from, msg) {
    const id = W.netId(from), tOf = (i) => world.targets.find((t) => t.id === i);
    if (msg.k === 'p') { // Fahrzeug und Beladung
      const old = world.players[id], L = { craft: msg.craft, stations: msg.stations, gunType: msg.gun, shipGuns: msg.ship, infinite: true };
      if (!own(W.CRAFT, L.craft) || !Array.isArray(L.stations) || L.stations.length !== W.craftDef(L.craft).x.length || L.stations.some((t) => !own(W.STORES, t))) return;
      const p = W.addPlayer(world, id, L); p.remote = true; p.name = String(msg.name || 'Player').slice(0, 32); p.num = Math.max(1, Math.min(99, +msg.num || 0)) || null;
      if (Array.isArray(msg.left) && msg.left.length === p.left.length) p.left = msg.left.map((n) => +n || 0);
      if (old) { p.net = old.net; p.kills = old.kills; p.hp = old.hp; p.ac.pos = old.ac.pos; p.ac.q = old.ac.q; p.ac.vel = old.ac.vel; } else p.ac.pos.y = -9999; // bis zur ersten Lage unsichtbar
    } else if (msg.k === 'u') { // Lage
      const p = world.players[id], u = msg.u; if (!p || !u || u.length < 20 || u.some((v) => typeof v !== 'number' || !isFinite(v))) return;
      const ac = p.ac, f = u[12];
      p.net = { pos: { x: u[0], y: u[1], z: u[2] }, vel: { x: u[3], y: u[4], z: u[5] }, q: { x: u[6], y: u[7], z: u[8], w: u[9] }, age: 0, fresh: !p.net };
      ac.throttle = u[10]; p.hp = u[11]; ac.gear = !!(f & 1); ac.onGround = !!(f & 2); ac.crashed = f & 4 ? 'Crashed' : null; ac.boost = f & 8 ? 1 : 0;
      ac.turret = u[13]; ac.elev = u[14]; ac.spd = u[15]; if (f & 16) ac.hull = { x: u[16], y: u[17], z: u[18], w: u[19] };
      if (u.length > 22) p.kills = Math.max(0, Math.round(u[22])); // Abschuesse zaehlt jeder Spieler selbst
      p.netFire = !!(f & 32); const cp = Math.cos(u[21] || 0); p.netDir = { x: Math.sin(u[20] || 0) * cp, y: Math.sin(u[21] || 0), z: -Math.cos(u[20] || 0) * cp };
    } else if (msg.k === 's') { // Geschoss: fliegt hier nur als Bild mit (Gegnerfeuer des Hosts trifft den eigenen Spieler)
      const a = msg.a; if (!Array.isArray(a) || a.length < 8 || typeof a[0] !== 'string' || a.slice(1).some((v) => typeof v !== 'number' || !isFinite(v))) return;
      const s = Object.assign({}, msg.s && typeof msg.s === 'object' ? msg.s : null, { kind: a[0], pos: { x: a[1], y: a[2], z: a[3] }, vel: { x: a[4], y: a[5], z: a[6] }, life: a[7] });
      if (!KINDS.includes(s.kind) || (s.kind === 'missile' && !own(W.MISSILES, s.sub)) || (s.kind === 'nuke' && !own(W.NUKES, s.sub))) return;
      s.id = world.nextId++;
      if (s.kind === 'eround') s.owner = 0; else { s.owner = id; s.ghost = true; }
      world.shots.push(s);
    } else if (msg.k === 'g') { // Kugeln zusammengefasst (W.netRounds)
      const a = msg.a, kind = msg.n === 'eround' ? 'eround' : 'round'; if (!Array.isArray(a) || a.length % 6 || a.length > 6 * 400 || !(msg.l > 0 && msg.l < 30)) return;
      const extra = {}; for (const k in (msg.s && typeof msg.s === 'object' ? msg.s : {})) { const v = msg.s[k]; if (k !== 'id' && k !== 'owner' && k !== 'ghost' && (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string')) extra[k] = v; }
      const v = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < a.length; i += 6) {
        for (let j = 0; j < 6; j++) v[j] = (i ? v[j] : 0) + (+a[i + j] || 0);
        const s = Object.assign({}, extra, { id: world.nextId++, kind, life: msg.l, pos: { x: v[0], y: v[1], z: v[2] }, vel: { x: v[3], y: v[4], z: v[5] } });
        if (kind === 'eround') s.owner = 0; else { s.owner = id; s.ghost = true; s.dmg = 0; }
        world.shots.push(s);
      }
    } else if (msg.k === 'e') { W.netApply(world, from, { k: 'E', a: [msg.i, msg.n, msg.r] }); // einzeln (ohne Sammelnachricht)
    } else if (msg.k === 'E') { // Gegnerschuesse vom Host: Schuetze, Raumnummer des Ziels, Wuerfelwert (W.enemyShot)
      const a = msg.a; if (!Array.isArray(a) || a.length % 3 || a.length > 3 * 500) return;
      for (let i = 0; i < a.length; i += 3) {
        const t = tOf(a[i]), n = +a[i + 1], pl = world.mp && n === world.mp.num ? world.players.local : Object.values(world.players).find((q) => q.remote && q.num === n);
        if (t && pl && isFinite(a[i + 2])) W.enemyShot(world, t, pl, +a[i + 2]);
      }
    } else if (msg.k === 'd') { // Schaden an einem Ziel
      const t = tOf(msg.i); if (!t || !(msg.a > 0)) return;
      applying = true; damage(world, t, +msg.a, msg.o ? id : null); applying = false;
    } else if (msg.k === 'c') { if (msg.c && isFinite(msg.c.x + msg.c.z) && Object.values(W.NUKES).some((n) => n.crater === msg.c.r && n.depth === msg.c.depth)) addCrater(world, msg.c); }
    else if (msg.k === 'f') { if (!world.felled[msg.i]) { world.felled[msg.i] = true; world.events.push({ type: 'treefall', i: msg.i, from: null }); } }
    else if (msg.k === 't') { // neuer Gegner vom Host
      const t = msg.t; if (!t || !own(W.TYPES, t.type) || !isFinite(t.x + t.y + t.z + t.hp + t.id) || tOf(t.id)) return;
      world.targets.push(t); world.nextId = Math.max(world.nextId, t.id + 1);
      if (t.rs !== undefined && t.train >= 0 && world.trains) { const tr = world.trains[t.train] || (world.trains[t.train] = { s: t.rs, speed: 0, wait: 0, last: -1, cars: [] }); if (!tr.cars.includes(t.id)) tr.cars.push(t.id); } // Wagen eines neuen Zuges
      if (world.mission.state !== 'fly' && world.mission.state !== undefined && W.isPrimary(world, t)) world.mission.state = 'fly';
    } else if (msg.k === 'y') { // Abgleich vom Host
      if (world.mp && world.mp.host) return;
      const nums = (a, n) => Array.isArray(a) && a.length >= n && a.slice(0, n).every((v) => typeof v === 'number' && isFinite(v)), rows = (l, n) => (Array.isArray(l) ? l.filter((a) => nums(a, n)) : []);
      if (nums([msg.time], 1)) world.time = msg.time;
      for (const a of rows(msg.m, 6)) { const t = tOf(a[0]); if (!t || !t.alive) continue;
        const far = Math.hypot(a[1] - t.x, a[3] - t.z) > 40, k = far ? 1 : 0.5;
        t.x += (a[1] - t.x) * k; t.y += (a[2] - t.y) * k; t.z += (a[3] - t.z) * k; t.heading = a[4];
        if (t.s !== undefined) t.s = a[5]; else if (t.cx !== undefined) t.ang = a[5]; else if (t.a !== undefined) t.a = a[5]; }
      if (Array.isArray(msg.tr) && world.trains) msg.tr.forEach((a, i) => { const tr = world.trains[i]; if (!tr || !nums(a, 4)) return; tr.s = a[0]; tr.speed = a[1]; tr.wait = a[2]; if (a[3] >= 0) tr.last = a[3]; });
      if (nums(msg.b, 2) && world.base) { world.base.timer = msg.b[0]; world.base.wave = msg.b[1]; }
      for (const a of rows(msg.h, 2)) { const t = tOf(a[0]); if (t && t.alive && t.hp - a[1] > 0.06) { applying = true; damage(world, t, t.hp - a[1], null); applying = false; } }
    }
  };

  // Wo wuerde eine jetzt ausgeloeste Bombe einschlagen? (fuer das Zielkreuz)
  W.predictBomb = function (ac, type) {
    const nuke = W.NUKES[type];
    const u = M.rot(ac.q, { x: 0, y: 1, z: 0 });
    let pos = Object.assign({}, ac.pos), vel = M.add(ac.vel, M.mul(u, -3));
    const dt = 0.05;
    for (let t = 0; t < (nuke ? 200 : 40); t += dt) {
      if (nuke) vel = nukeFall(vel, nuke.sink, dt); else { vel.y -= 9.81 * dt; vel = M.mul(vel, 1 - 0.015 * dt); }
      pos = M.add(pos, M.mul(vel, dt));
      const g = TF.Terrain.surfaceAt(pos.x, pos.z);
      if (pos.y <= g) return { x: pos.x, y: g, z: pos.z, time: t };
    }
    return null;
  };

  // Abwurfrechnung fuer Kernwaffen: Ueberlebt das Flugzeug, wenn es jetzt abwirft und geradeaus weiterfliegt?
  // Liefert Fallzeit, Abstand bei der Zuendung, erwarteten Schaden und die Mindesthoehe ueber Grund fuer diese Fahrt.
  W.nukeEscape = function (ac, type) {
    const spec = W.NUKES[type]; if (!spec) return null;
    const V = Math.hypot(ac.vel.x, ac.vel.z), ground = TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z), agl = ac.pos.y - ground;
    const out = { radius: spec.radius, agl, speed: V, time: 0, dist: 0, damage: 0, safe: false, minAgl: null };
    const hit = W.predictBomb(ac, type);
    if (hit) {
      out.time = hit.time;
      const then = M.add(ac.pos, M.mul(ac.vel, hit.time)); // Flugzeug bei der Zuendung (Geradeausflug)
      out.dist = Math.hypot(then.x - hit.x, then.z - hit.z); // waagerechter Abstand vom Einschlag
      out.damage = out.dist < spec.radius ? spec.self * (1 - out.dist / spec.radius) : 0;
      out.safe = out.damage === 0;
    }
    // Mindesthoehe: Bombe sinkt mit spec.sink und bleibt nach etwa V/0,7 m waagerecht stehen
    for (let h = 50; h <= 6000; h += 25) {
      const T = h / spec.sink + 1.5;
      if (V * T - V / 0.7 >= spec.radius * 1.05) { out.minAgl = h; break; } // laengere Fallzeit = mehr Abstand
    }
    return out;
  };

  // Snapshot fuer spaeter beitretende Mitspieler (reine Daten)
  W.snapshot = (world) => JSON.parse(JSON.stringify(world));
  W.restore = function (snap) {
    if (TF.Terrain.seed !== snap.seed) TF.Terrain.init(snap.seed);
    TF.Terrain.resetCraters(); for (const c of snap.craters || []) TF.Terrain.applyCrater(c); // Krater gehoeren zum Weltzustand
    return JSON.parse(JSON.stringify(snap));
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
