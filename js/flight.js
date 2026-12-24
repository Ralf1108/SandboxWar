// Sandbox War – Vektorrechnung und einfaches Flugmodell. Laeuft in Browser und Node.
(function (G) {
  'use strict';
  const TF = (G.TF = G.TF || {});

  // ---------- kleine Vektor-/Quaternion-Bibliothek ----------
  const M = (TF.M = {
    v: (x, y, z) => ({ x, y, z }),
    add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }),
    sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }),
    mul: (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s }),
    dot: (a, b) => a.x * b.x + a.y * b.y + a.z * b.z,
    cross: (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }),
    len: (a) => Math.hypot(a.x, a.y, a.z),
    norm: (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; },
    clamp: (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v),
    qmul: (a, b) => ({
      x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
      y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
      z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
      w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    }),
    qnorm: (q) => { const l = Math.hypot(q.x, q.y, q.z, q.w) || 1; return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l }; },
    rot: (q, v) => { // v mit q drehen
      const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x);
      return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
    },
    // Euler YXZ: yaw (um Y, + = Nase nach links), pitch (um X, + = Nase hoch), roll (um Z, + = linke Schraeglage)
    fromEuler: (yaw, pitch, roll) => {
      const c1 = Math.cos(yaw / 2), s1 = Math.sin(yaw / 2), c2 = Math.cos(pitch / 2), s2 = Math.sin(pitch / 2), c3 = Math.cos(roll / 2), s3 = Math.sin(roll / 2);
      return { x: c1 * s2 * c3 + s1 * c2 * s3, y: s1 * c2 * c3 - c1 * s2 * s3, z: c1 * c2 * s3 - s1 * s2 * c3, w: c1 * c2 * c3 + s1 * s2 * s3 };
    },
    toEuler: (q) => {
      const f = M.rot(q, { x: 0, y: 0, z: -1 }), r = M.rot(q, { x: 1, y: 0, z: 0 }), u = M.rot(q, { x: 0, y: 1, z: 0 });
      const pitch = Math.asin(M.clamp(f.y, -1, 1));
      const yaw = Math.atan2(-f.x, -f.z);
      const roll = Math.atan2(r.y, u.y);
      return { yaw, pitch, roll };
    },
  });

  // ---------- Flugzeugdaten (fiktives Erdkampfflugzeug) ----------
  const F = (TF.Flight = {});
  F.P = {
    emptyMass: 8700,    // kg, ohne Treibstoff und Lasten
    fuelMax: 2800,      // kg Treibstoff
    wingArea: 47,       // m^2
    thrust: 82000,      // N, beide Triebwerke
    boostThrust: 200000, // N je brennender Zusatz-Schubduese (ac.boost = Anzahl)
    cl0: 0.30, clAlpha: 5.0, stall: 0.27, // Auftrieb; Abriss bei ~15,5 Grad
    cd0: 0.070, k: 0.055, vTop: 142.4,                 // Widerstand
    gearDrag: 0.020, brakeDrag: 0.5, // Luftbremse kraeftig
    idleDrag: 0.14,     // Leerlauf: Triebwerke bremsen mit, damit das Flugzeug ohne Schub spuerbar langsamer wird
    pitchRate: 2.16, rollRate: 3.04, yawRate: 0.48, // rad/s bei voller Wirkung (1,6-mal so wendig wie anfangs)
    pitchStab: 7.2, yawStab: 3.0,                 // Windfahnen-Stabilitaet
    sideForce: 2.1,                               // Seitenkraft je Schiebewinkel: Seitenruder lenkt
    gLimit: 7.2,
    gearHeight: 2.2,    // Schwerpunkt ueber Boden, wenn das Flugzeug steht
    landMax: 85,        // m/s: bis hierher (rund 305 km/h) setzt es mit ausgefahrenem Fahrwerk immer heil auf
  };
  // Kampfhubschrauber (eigener Entwurf): Rotorschub ueber den Schubhebel (Kollektiv), Knueppel neigt die Zelle
  F.H = {
    emptyMass: 5200, fuelMax: 1300,
    liftMax: 170000,    // N Rotorschub bei voller Leistung: Schweben bei gut der Haelfte
    boostThrust: 200000,
    dragH: 3.6, dragV: 40, damp: 0.9, // Luftwiderstand waagerecht / senkrecht (quadratisch) und lineare Daempfung je kg
    tiltMax: 0.48, bankMax: 0.62, yawRate: 1.3, attRate: 3.2, // max. Neigung, Querlage (rad), Drehrate, Nachfuehren der Lage
    gearHeight: 1.35, stall: 9,
    speedMax: 69.5, backMax: 15, // m/s: Knueppel ganz vor = Hoechstfahrt vorwaerts, ganz zurueck = rueckwaerts; los = Schweben
    climbMax: 18,       // m/s Steigen bei 100 % bzw. Sinken bei 0 %; 50 % haelt die Hoehe
    rotorIdle: 0.12,    // unter diesem Schub laeuft der Rotor aus (freier Fall); darueber dreht er wieder hoch
    spinDown: 0.22, spinUp: 0.4, // Anteil Drehzahl je Sekunde
  };
  // Fliegende Telefonzelle (eigener Entwurf): Glaszelle auf vier Duesen, Schwebemodell des Hubschraubers, leicht und flink
  // (150 km/h); die Duesen zuenden schneller als ein Rotor hochdreht.
  F.PB = {
    emptyMass: 900, fuelMax: 160,
    liftMax: 62000, boostThrust: 30000, // beladen 2 bis 3,5 t (Kanone, Munition, Raketen)
    dragH: 0.45, dragV: 9, damp: 0.9,
    tiltMax: 0.5, bankMax: 0.55, yawRate: 1.7, attRate: 3.6,
    gearHeight: 0.62, stall: 6, // Sockel auf den Duesen
    speedMax: 41.7, backMax: 10, climbMax: 12,
    rotorIdle: 0.12, spinDown: 0.35, spinUp: 0.9,
  };
  // Sternenjaeger (eigener Entwurf, nur zum Spass): Flugmodell des Flugzeugs mit viel Schub, wenig Widerstand, spaetem Abriss
  F.S = Object.assign({}, F.P, {
    emptyMass: 6500, fuelMax: 2200, wingArea: 40, thrust: 190000,
    cl0: 0.35, clAlpha: 6.0, stall: 0.5, cd0: 0.032, k: 0.04, vTop: 216.1, idleDrag: 0.18,
    pitchRate: 2.7, rollRate: 4.2, yawRate: 0.6, gLimit: 9, gearHeight: 1.7, landMax: 100,
  });
  // Kampfpanzer: faehrt nur am Boden. Knueppel vor/zurueck = fahren, links/rechts = Wanne drehen, Seitenruder = Turm drehen,
  // Schubhebel = Rohrerhoehung. ac.q ist die Blickrichtung von Turm und Rohr (damit zielen Kamera, Zielkreuz und Waffen mit),
  // ac.hull die Lage der Wanne.
  F.T = {
    emptyMass: 54000, fuelMax: 1900, gearHeight: 1.5, stall: 9,
    speedMax: 22.3, backMax: 8, accel: 9, brake: 16, turnRate: 0.75, turretRate: 0.9, // schnell Gas geben und bremsen
    elevMin: -0.4, elevMax: 0.45, slopeMax: 0.62, // Rohr: Weltwinkel; zur Wanne hin -0.3 ... +0.45 rad (bergab zielen geht)
  };
  // Schwerer Doppelrohr-Panzer (eigener Entwurf): Fahrmodell des Kampfpanzers, schwerer, langsamer (55 km/h), traeger Turm
  F.HT = {
    emptyMass: 92000, fuelMax: 2600, gearHeight: 1.7, stall: 9,
    speedMax: 15.3, backMax: 6, accel: 6, brake: 12, turnRate: 0.55, turretRate: 0.7,
    elevMin: -0.35, elevMax: 0.45, slopeMax: 0.58,
  };
  // Schlachtkreuzer (eigener Entwurf, 280 m): schwebt wie ein Luftschiff. Knueppel vor/zurueck = Fahrt (los: halt),
  // links/rechts und Seitenruder = drehen, Schubhebel = Steigen/Sinken (50 % haelt die Hoehe). Setzt nie richtig auf.
  F.C = {
    emptyMass: 400000, fuelMax: 20000, gearHeight: 32, stall: 9,
    speedMax: 97.3, backMax: 20, accel: 6, turnRate: 0.22, climbMax: 20, minAlt: 22, // bis 340 km/h
  };
  // Motorrad (eigener Entwurf): sehr schnell, lenkt ueber die Schraeglage; faehrt nur am Boden.
  // Knueppel vor/zurueck oder drive = Gas/Bremse, links/rechts oder steer = lenken.
  F.B = {
    emptyMass: 260, fuelMax: 30, gearHeight: 0.62, stall: 9,
    speedMax: 72.3, backMax: 6, accel: 17, brake: 28, coast: 4, // bis 260 km/h
    latMax: 13, turnMax: 1.6, slopeMax: 0.8,                  // Querbeschleunigung m/s2 begrenzt die Kurve, hoechste Drehrate rad/s
  };
  // Kampfbadewanne (eigener Entwurf): Wanne auf vier Raedern, Fahrmodell des Motorrads, aber schwerer, langsamer
  // (140 km/h), traeger in der Kurve und sie legt sich kaum hinein, sie schaukelt nur ein wenig.
  F.TUB = {
    emptyMass: 520, fuelMax: 40, gearHeight: 0.55, stall: 7,
    speedMax: 38.9, backMax: 5, accel: 11, brake: 22, coast: 5,
    latMax: 9, turnMax: 1.3, slopeMax: 0.7, lean: 0.25,
  };
  // Kampfdreirad (eigener Entwurf): Riesen-Kinderdreirad, Fahrmodell des Motorrads, 70 km/h, kippt nicht in die Kurve
  F.TRI = {
    emptyMass: 120, fuelMax: 12, gearHeight: 0.5, stall: 5,
    speedMax: 19.4, backMax: 3, accel: 9, brake: 20, coast: 6,
    latMax: 7, turnMax: 1.8, slopeMax: 0.6, lean: 0.1,
  };
  // Klapperkiste (eigener Entwurf): altes Cabrio, Fahrmodell des Motorrads, gemuetlich (110 km/h), legt sich kaum
  F.ROAD = {
    emptyMass: 700, fuelMax: 45, gearHeight: 0.62, stall: 6,
    speedMax: 30.6, backMax: 5, accel: 8, brake: 18, coast: 5,
    latMax: 8, turnMax: 1.2, slopeMax: 0.65, lean: 0.15,
  };
  // Raketenbus (eigener Entwurf): fliegender Reisebus mit Stummelfluegeln. Flugmodell des Flugzeugs: viel Schub,
  // viel Widerstand, traege um alle Achsen; hebt bei rund 250 km/h ab und schafft etwa 470 km/h.
  F.V = Object.assign({}, F.P, {
    emptyMass: 11000, fuelMax: 3200, wingArea: 62, thrust: 150000,
    cl0: 0.32, clAlpha: 4.6, stall: 0.3, cd0: 0.085, k: 0.06, vTop: 192.4,
    pitchRate: 1.6, rollRate: 2.0, gLimit: 5, gearHeight: 1.9,
  });
  // Sternenfrachter (eigener Entwurf): flacher Tragrumpf, sehr viel Schub, wenig Widerstand; schwer, aber wendig.
  // Hebt bei rund 190 km/h ab.
  F.G = Object.assign({}, F.P, {
    emptyMass: 15000, fuelMax: 4200, wingArea: 95, thrust: 300000,
    cl0: 0.3, clAlpha: 5.2, stall: 0.42, cd0: 0.04, k: 0.05, vTop: 192.9, idleDrag: 0.18,
    pitchRate: 2.3, rollRate: 3.2, yawRate: 0.6, gLimit: 8, gearHeight: 2.4, landMax: 100,
  });
  // Fahrmodelle: je Fahrzeug die Kennwerte und (ausser beim Flugzeugmodell) eine eigene Schrittfunktion.
  // Neues Fahrzeug: F.KINDS.name = { P: Kennwerte, step: (ac, inp, dt, Terrain) => ... } (ohne step: Flugzeugmodell mit P)
  F.LAND_SINK = 20; // m/s: schneller sinkend aufsetzen = Absturz (72 km/h senkrecht); die Anzeige warnt ab 15 m/s
  F.KINDS = { jet: { P: F.P }, star: { P: F.S }, heli: { P: F.H, step: (...a) => F.stepHeli(...a) }, booth: { P: F.PB, step: (...a) => F.stepHeli(...a) }, tank: { P: F.T, step: (...a) => F.stepTank(...a) }, heavy: { P: F.HT, step: (...a) => F.stepTank(...a) },
    ship: { P: F.C, step: (...a) => F.stepShip(...a) }, bike: { P: F.B, step: (...a) => F.stepBike(...a) }, tub: { P: F.TUB, step: (...a) => F.stepBike(...a) }, trike: { P: F.TRI, step: (...a) => F.stepBike(...a) }, roadster: { P: F.ROAD, step: (...a) => F.stepBike(...a) }, bus: { P: F.V }, freighter: { P: F.G } };
  F.of = (kind) => (F.KINDS[kind] || F.KINDS.jet).P;
  F.Pof = (ac) => F.of(ac && ac.kind);
  const GRAV = 9.81;

  F.create = function (x, y, z, yaw, kind) {
    const P = F.of(kind);
    return { kind: F.KINDS[kind] ? kind : 'jet',
      pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, q: M.fromEuler(yaw || 0, 0, 0), w: { x: 0, y: 0, z: 0 },
      throttle: 0, gear: true, onGround: true, crashed: null,
      mass: P.emptyMass + P.fuelMax, storeDrag: 0,
      alpha: 0, speed: 0, gload: 1,
    };
  };

  // inp: { pitch, roll, yaw: -1..1, throttle: 0..1, brake: bool, airbrake: bool }
  F.step = function (ac, inp, dt, Terrain) {
    if (ac.crashed) return;
    if (F.KINDS[ac.kind] && F.KINDS[ac.kind].step) return F.KINDS[ac.kind].step(ac, inp, dt, Terrain);
    const P = F.Pof(ac);
    ac.throttle = M.clamp(inp.throttle, 0, 1);
    const f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), u = M.rot(ac.q, { x: 0, y: 1, z: 0 }), r = M.rot(ac.q, { x: 1, y: 0, z: 0 });
    const V = M.len(ac.vel);
    const vf = M.dot(ac.vel, f), vu = M.dot(ac.vel, u), vr = M.dot(ac.vel, r);
    const alpha = V > 2 ? Math.atan2(-vu, Math.max(vf, 0.5)) : 0;
    const beta = V > 2 ? Math.atan2(vr, Math.max(vf, 0.5)) : 0;
    const rho = 1.225 * Math.exp(-Math.max(0, ac.pos.y) / 9000);
    const qd = 0.5 * rho * V * V;

    // Auftriebsbeiwert mit weichem Stroemungsabriss
    const cl0 = P.cl0;
    let cl = cl0 + P.clAlpha * alpha;
    const aa = Math.abs(alpha);
    if (aa > P.stall) {
      const peak = cl0 * Math.sign(alpha || 1) * (alpha > 0 ? 1 : -1) + P.clAlpha * P.stall * Math.sign(alpha);
      cl = peak * Math.max(0.35, 1 - (aa - P.stall) * 2.2);
    }
    const cd = P.cd0 + P.k * cl * cl + ac.storeDrag + (ac.gear ? P.gearDrag : 0) +
      (inp.airbrake ? P.brakeDrag : 0) + P.idleDrag * Math.pow(1 - ac.throttle, 3) + (aa > P.stall ? (aa - P.stall) * 1.5 : 0) +
      (P.vTop && !ac.boost ? P.cd0 * 2 * Math.pow(V / (P.vTop * (ac.spdK || 1)), 24) : 0); // Wellenwiderstand: steigt kurz vor der Hoechstfahrt steil an (Flugverhalten darunter bleibt, Booster durchbricht die Grenze)

    let force = M.mul(f, (ac.throttle * P.thrust * (ac.spdK ? ac.spdK * ac.spdK : 1) + (ac.boost || 0) * P.boostThrust) * Math.pow(rho / 1.225, 0.7)); // boost: Zusatz-Schubduese
    if (V > 0.5) {
      const vhat = M.mul(ac.vel, 1 / V);
      const liftDir = M.norm(M.cross(r, vhat));
      const lift = qd * P.wingArea * cl;
      force = M.add(force, M.mul(liftDir, lift));
      force = M.add(force, M.mul(vhat, -qd * P.wingArea * cd));
      force = M.add(force, M.mul(r, -qd * P.wingArea * P.sideForce * beta));
      ac.gload = lift / (ac.mass * GRAV);
    } else ac.gload = ac.onGround ? 1 : 0;
    const acc = M.mul(force, 1 / ac.mass);
    acc.y -= GRAV;
    ac.vel = M.add(ac.vel, M.mul(acc, dt));
    ac.pos = M.add(ac.pos, M.mul(ac.vel, dt));

    // Drehung: Ruder geben Drehraten vor, die Zelle richtet sich in den Fahrtwind aus
    const auth = Math.min(1, Math.max(ac.onGround ? 0 : 0.5, (V / 75) * (V / 75))); // in der Luft nie unter halber Ruderwirkung
    // Der Knueppel gibt einen Anstellwinkel vor; begrenzt auf +6,5 g / -2,5 g (schont Pilot und Zelle)
    const gCap = (n) => ((n * ac.mass * GRAV) / Math.max(1, qd * P.wingArea) - cl0) / P.clAlpha;
    const alphaCmd = M.clamp((inp.pitch * P.pitchRate) / P.pitchStab, Math.min(0, gCap(-2.5)), Math.max(0, gCap(P.gLimit)));
    // Schraeglage ohne Querruder: echtes Seitenruder legt sanft auf 28 Grad; sonst haelt das Flugzeug die Kurve
    // und richtet sich erst nach 3 s ganz ohne Steuereingabe (Knueppel und Seitenruder los) sehr langsam auf (hoechstens rund 5 Grad je Sekunde)
    const bank = Math.atan2(r.y, u.y), rud = inp.rudder !== undefined ? inp.rudder : 0;
    ac.noRoll = Math.abs(inp.roll) < 0.05 && Math.abs(inp.pitch) < 0.05 && !rud ? (ac.noRoll || 0) + dt : 0;
    let bankHelp = 0;
    if (Math.abs(inp.roll) < 0.05 && rud) bankHelp = (-rud * 0.5 - bank) * 2;
    else if (!ac.onGround && ac.noRoll > 3 && Math.abs(bank) < 2.2) bankHelp = M.clamp(-bank * 0.1, -0.09, 0.09) * Math.min(1, (ac.noRoll - 3) / 4);
    const wt = {
      x: (alphaCmd - alpha) * P.pitchStab * auth,
      y: -inp.yaw * P.yawRate * auth - beta * P.yawStab * auth,
      z: (-inp.roll * P.rollRate + bankHelp) * auth,
    };
    if (!ac.onGround && inp.pitch < -0.05) wt.x = Math.min(wt.x, inp.pitch * P.pitchRate * 0.7); // Druecken senkt die Nase immer zuegig, auch langsam im steilen Steigflug
    const k = Math.min(1, 6 * dt);
    ac.w.x += (wt.x - ac.w.x) * k; ac.w.y += (wt.y - ac.w.y) * k; ac.w.z += (wt.z - ac.w.z) * k;

    // Bodenkontakt
    const ground = Terrain.surfaceAt(ac.pos.x, ac.pos.z);
    if (ac.holdT > 0) ac.holdT -= dt;
    // nach dem Aufsetzen klebt das Flugzeug kurz am Boden (holdT): es springt nicht wieder hoch, sondern rollt gleich
    if (ac.pos.y <= ground + P.gearHeight || (ac.holdT > 0 && ac.pos.y < ground + P.gearHeight + 3)) {
      let e = M.toEuler(ac.q);
      if (Terrain.isWater(ac.pos.x, ac.pos.z)) return F.crash(ac, 'Crashed into the sea', ground);
      if (!ac.onGround && !(ac.holdT > 0)) { // Aufsetzen pruefen
        // Grosszuegig: mit ausgefahrenem Fahrwerk und nicht schneller als landMax setzt das Flugzeug immer heil auf,
        // egal wie hart oder schief. Zum Absturz fuehren nur: zu schnell, Sturzflug, Rueckenlage, Bauchlandung, Gelaende ueber 270 km/h.
        if (V > P.landMax) return F.crash(ac, 'Landed too fast', ground);
        if (!ac.gear && ac.vel.y < -3) return F.crash(ac, 'Belly landing without landing gear', ground);
        if (ac.vel.y < -F.LAND_SINK || Math.abs(e.roll) > 1.4 || e.pitch < -0.7) return F.crash(ac, 'Hit the ground', ground);
        // Gras neben der Bahn zaehlt wie die Bahn: wer langsam genug aufsetzt, landet auch dort (nur die Fahrtgrenze gilt)
        ac.gear = true; ac.vel.y = 0; ac.w = { x: 0, y: 0, z: 0 }; ac.holdT = 2;
        ac.q = M.fromEuler(e.yaw, M.clamp(e.pitch, 0, 0.1), 0); e = M.toEuler(ac.q); // gerade hinstellen: kein Hochspringen, rollt sofort
      } else if (!Terrain.onAirfield(ac.pos.x, ac.pos.z) && V > 75) {
        return F.crash(ac, 'Flipped over in rough terrain', ground);
      }
      ac.onGround = true;
      ac.pos.y = ground + P.gearHeight;
      if (ac.vel.y < 0) ac.vel.y = 0;
      // Reifen: kein seitliches Rutschen, Rollwiderstand und Bremse
      const fh = M.norm({ x: f.x, y: 0, z: f.z }), rh = { x: -fh.z, y: 0, z: fh.x };
      let along = ac.vel.x * fh.x + ac.vel.z * fh.z, side = ac.vel.x * rh.x + ac.vel.z * rh.z;
      side *= Math.exp(-9 * dt);
      const dec = (0.025 + (inp.brake ? 0.95 : 0)) * GRAV * dt; // Radbremse: knapp 1 g, aus 200 km/h in rund 6 s
      if (inp.brake) along *= Math.exp(-0.4 * dt);                  // dazu Luftwiderstand der ausgefahrenen Bremsklappen
      along = Math.abs(along) <= dec ? 0 : along - Math.sign(along) * dec;
      ac.vel.x = fh.x * along + rh.x * side; ac.vel.z = fh.z * along + rh.z * side;
      // Bugradlenkung, Querlage 0, Nase nicht unter den Horizont
      const steer = -inp.yaw * 0.45 * Math.min(1, Math.abs(along) / 8) / (1 + Math.abs(along) / 35);
      const pitch = M.clamp(e.pitch + ac.w.x * dt, 0, 0.23);
      if (pitch <= 0 && ac.w.x < 0) ac.w.x = 0;
      ac.w.y = steer; ac.w.z = 0;
      ac.q = M.fromEuler(e.yaw + steer * dt, pitch, e.roll * Math.exp(-6 * dt));
    } else {
      ac.onGround = false;
      const h = dt / 2; // Lage mit Koerperdrehraten weiterdrehen
      ac.q = M.qnorm(M.qmul(ac.q, { x: ac.w.x * h, y: ac.w.y * h, z: ac.w.z * h, w: 1 }));
    }
    ac.alpha = alpha; ac.speed = V;
  };

  // Hubschrauber: Schubhebel = Rotorschub, Knueppel vor/zurueck = Nase runter/hoch (fliegt dorthin), links/rechts = Querlage
  // (seitwaerts, im Vorwaertsflug auch Kurve), Seitenruder = Drehen auf der Stelle. Ohne Eingabe richtet er sich gerade aus.
  F.stepHeli = function (ac, inp, dt, Terrain) { // Hubschrauber und Telefonzelle: Werte aus der eigenen Tabelle (F.H, F.PB)
    const P = F.Pof(ac);
    ac.throttle = M.clamp(inp.throttle, 0, 1);
    const e = M.toEuler(ac.q), V = M.len(ac.vel);
    const rho = 1.225 * Math.exp(-Math.max(0, ac.pos.y) / 9000);
    const rud = inp.rudder !== undefined ? inp.rudder : inp.yaw || 0;
    // Lage: Ziele aus dem Knueppel, weich nachgefuehrt
    const k = Math.min(1, P.attRate * dt);
    // Knueppel vor/zurueck gibt eine Fahrt vor (vor = vorwaerts bis Hoechstfahrt, los = Schweben, zurueck = rueckwaerts);
    // die Nase neigt sich selbst so weit, dass er beschleunigt bzw. abbremst. Links/rechts ohne Eingabe: seitliches Treiben wird abgefangen.
    const hf = { x: -Math.sin(e.yaw), z: -Math.cos(e.yaw) }, hr = { x: -hf.z, z: hf.x };
    const vF = ac.vel.x * hf.x + ac.vel.z * hf.z, vS = ac.vel.x * hr.x + ac.vel.z * hr.z;
    const st = -M.clamp(inp.pitch, -1, 1), vCmd = st >= 0 ? st * P.speedMax * (ac.spdK || 1) : st * P.backMax;
    // Vorhalt: so viel Neigung, wie der Luftwiderstand bei der gewuenschten Fahrt braucht. Ohne ihn bliebe immer ein Rest zum Sollwert (211 statt 250 km/h).
    // Der Skill Tempo senkt den Widerstand, sonst reichte die Neigung nicht fuer die hoehere Fahrt.
    const sk = ac.spdK || 1, dragQ = P.dragH / (sk * sk), dragL = (P.damp * ac.mass * 0.02) / sk;
    const lead = Math.atan((dragQ * vCmd * vCmd + dragL * Math.abs(vCmd)) / (ac.mass * GRAV)) * Math.sign(vCmd);
    const pitchT = M.clamp(-(vCmd - vF) * 0.035 - lead, -P.tiltMax, P.tiltMax);
    const rollIn = M.clamp(inp.roll, -1, 1), rollT = Math.abs(rollIn) > 0.05 ? -rollIn * P.bankMax : M.clamp(vS * 0.04, -0.3, 0.3);
    let pitch = e.pitch + (pitchT - e.pitch) * k;
    let roll = e.roll + (rollT - e.roll) * k;
    const fwd = Math.max(0, -(ac.vel.x * Math.sin(e.yaw) + ac.vel.z * Math.cos(e.yaw))); // Vorwaertsfahrt
    let yaw = e.yaw + (-rud * P.yawRate + roll * 0.9 * Math.min(1, fwd / 30)) * dt;        // im Vorwaertsflug: Kurve aus der Querlage
    ac.q = M.fromEuler(yaw, pitch, roll);
    ac.w = { x: 0, y: 0, z: 0 };
    // Kraefte: Rotorschub entlang der Rotorachse, Zusatz-Schubduesen nach vorn, Widerstand, Schwerkraft
    const u = M.rot(ac.q, { x: 0, y: 1, z: 0 }), f = M.rot(ac.q, { x: 0, y: 0, z: -1 });
    // Rotordrehzahl: Schub fast ganz weg -> Rotor laeuft in rund 4,5 s aus, der Hubschrauber faellt frei; Schub geben dreht ihn in 2,5 s hoch
    if (ac.rotor === undefined) ac.rotor = ac.onGround ? 0 : 1;
    ac.rotor = ac.throttle < P.rotorIdle ? Math.max(0, ac.rotor - P.spinDown * dt) : Math.min(1, ac.rotor + P.spinUp * dt);
    // Schub = Steig-/Sinkrate: 50 % haelt die Hoehe, darueber steigt er (je mehr, desto schneller), darunter sinkt er.
    // Der Rotor stellt den noetigen Schub selbst ein (begrenzt auf liftMax); laeuft er aus, faellt der Hubschrauber.
    const vyCmd = (ac.throttle - 0.5) * 2 * P.climbMax, upY = Math.max(0.35, M.rot(ac.q, { x: 0, y: 1, z: 0 }).y);
    const need = (ac.mass * (GRAV + M.clamp((vyCmd - ac.vel.y) * 1.2, -GRAV * 0.8, 14))) / upY;
    const lift = M.clamp(need, 0, P.liftMax * Math.pow(rho / 1.225, 0.8)) * ac.rotor * ac.rotor;
    let force = M.mul(u, lift);
    force = M.add(force, M.mul(f, (ac.boost || 0) * P.boostThrust));
    const vh = Math.hypot(ac.vel.x, ac.vel.z);
    force.x -= (dragQ * vh + dragL) * ac.vel.x;
    force.z -= (dragQ * vh + dragL) * ac.vel.z;
    force.y -= (2 + (P.dragV - 2) * ac.rotor) * Math.abs(ac.vel.y) * ac.vel.y + P.damp * ac.mass * ac.vel.y * 0.3 * ac.rotor; // ohne Rotor kaum Bremse: freier Fall
    const acc = M.mul(force, 1 / ac.mass); acc.y -= GRAV;
    ac.vel = M.add(ac.vel, M.mul(acc, dt));
    ac.pos = M.add(ac.pos, M.mul(ac.vel, dt));
    ac.gload = lift / (ac.mass * GRAV); ac.alpha = 0; ac.speed = M.len(ac.vel); ac.gear = true;
    // Boden: Kufen, landen ueberall, nur nicht zu hart oder zu schief; Wasser ist Absturz
    const ground = Terrain.surfaceAt(ac.pos.x, ac.pos.z);
    if (ac.pos.y <= ground + P.gearHeight) {
      if (Terrain.isWater(ac.pos.x, ac.pos.z)) return F.crash(ac, 'Crashed into the sea', ground);
      if (!ac.onGround && (ac.vel.y < -9 || Math.abs(e.roll) > 0.7 || Math.abs(e.pitch) > 0.7 || vh > 35)) return F.crash(ac, ac.vel.y < -9 ? 'Landed too hard' : 'Rotor touched the ground', ground);
      ac.onGround = true; ac.pos.y = ground + P.gearHeight;
      if (ac.vel.y < 0) ac.vel.y = 0;
      const fr = Math.exp(-(inp.brake ? 6 : 3) * dt); ac.vel.x *= fr; ac.vel.z *= fr; // Kufen bremsen
      ac.q = M.fromEuler(yaw, pitch * Math.exp(-8 * dt), roll * Math.exp(-8 * dt));
    } else ac.onGround = false;
  };

  F.stepShip = function (ac, inp, dt, Terrain) {
    const P = F.C;
    if (ac.shipYaw === undefined) { ac.shipYaw = M.toEuler(ac.q).yaw; ac.spd = 0; }
    ac.throttle = M.clamp(inp.throttle, 0, 1);
    const st = -M.clamp(inp.pitch, -1, 1), vCmd = st >= 0 ? st * P.speedMax * (ac.spdK || 1) : st * P.backMax;
    ac.spd += M.clamp(vCmd - ac.spd, -P.accel * dt * (inp.brake ? 2.5 : 1), P.accel * dt);
    const turn = (-M.clamp(inp.roll, -1, 1) - (inp.rudder || 0)) * P.turnRate;
    ac.turnK = (ac.turnK || 0) + (turn - (ac.turnK || 0)) * Math.min(1, dt);
    ac.shipYaw += ac.turnK * dt;
    const hf = { x: -Math.sin(ac.shipYaw), z: -Math.cos(ac.shipYaw) };
    const vyCmd = (ac.throttle - 0.5) * 2 * P.climbMax;
    ac.vel.y = (ac.vel.y || 0) + M.clamp(vyCmd - (ac.vel.y || 0), -3 * dt, 3 * dt);
    ac.pos.x += hf.x * ac.spd * dt; ac.pos.z += hf.z * ac.spd * dt; ac.pos.y += ac.vel.y * dt;
    // Mindesthoehe: unter dem Rumpf (Bug und Heck) immer Platz; dort "steht" er
    let floor = Terrain.surfaceAt(ac.pos.x, ac.pos.z);
    for (const d of [-130, -60, 60, 130]) floor = Math.max(floor, Terrain.surfaceAt(ac.pos.x + hf.x * d, ac.pos.z + hf.z * d));
    ac.onGround = false;
    if (ac.pos.y < floor + P.minAlt) { ac.pos.y = floor + P.minAlt; if (ac.vel.y < 0) ac.vel.y = 0; ac.onGround = Math.abs(ac.spd) < 3; }
    ac.vel = { x: hf.x * ac.spd, y: ac.vel.y, z: hf.z * ac.spd };
    ac.q = M.fromEuler(ac.shipYaw, M.clamp(ac.vel.y * 0.006, -0.06, 0.06), -ac.turnK * 0.5); // leichte Schraeglage in der Kurve
    ac.gear = true; ac.alpha = 0; ac.gload = 1; ac.speed = Math.abs(ac.spd); ac.w = { x: 0, y: ac.turnK, z: 0 };
  };

  F.stepTank = function (ac, inp, dt, Terrain) { // Kampfpanzer und schwerer Panzer: Werte aus der eigenen Tabelle (F.T, F.HT)
    const P = F.Pof(ac);
    if (ac.hullYaw === undefined) { ac.hullYaw = M.toEuler(ac.q).yaw; ac.turret = 0; ac.spd = 0; }
    const bk = ac.boost ? 1 + 0.6 * ac.boost : 1; // Booster am Panzer: schneller und kraeftiger
    const st = M.clamp(-inp.pitch + (inp.drive || 0), -1, 1), vCmd = st >= 0 ? st * P.speedMax * (ac.spdK || 1) * bk : st * P.backMax; // Pfeil hoch oder W
    const rate = inp.brake || Math.sign(vCmd) !== Math.sign(ac.spd) && Math.abs(ac.spd) > 0.3 ? P.brake : P.accel * bk;
    ac.spd += M.clamp((inp.brake ? 0 : vCmd) - ac.spd, -rate * dt, rate * dt);
    const turn = -M.clamp(inp.roll + (inp.steer || 0), -1, 1) * P.turnRate * (Math.abs(ac.spd) > 0.5 ? 1 : 0.8);
    ac.hullYaw += turn * dt;
    ac.turret += -(inp.turret !== undefined ? inp.turret : inp.rudder || 0) * P.turretRate * dt;
    if (inp.elev !== undefined) ac.elevK = M.clamp((ac.elevK === undefined ? 0.47 : ac.elevK) + inp.elev * 0.7 * dt, 0, 1); // Rohr: Maus oder Bild auf/ab (0.47 = waagerecht)
    const elev = inp.elev !== undefined ? P.elevMin + ac.elevK * (P.elevMax - P.elevMin) : -0.1 + M.clamp(inp.throttle, 0, 1) * 0.45; // ohne Maus: Schubhebel richtet das Rohr
    const hf = { x: -Math.sin(ac.hullYaw), z: -Math.cos(ac.hullYaw) }, hr = { x: -hf.z, z: hf.x };
    ac.prevPos = { x: ac.pos.x, y: ac.pos.y, z: ac.pos.z };
    const nx = ac.pos.x + hf.x * ac.spd * dt, nz = ac.pos.z + hf.z * ac.spd * dt;
    const g0 = Terrain.surfaceAt(ac.pos.x, ac.pos.z), g1 = Terrain.surfaceAt(nx, nz), step = Math.hypot(nx - ac.pos.x, nz - ac.pos.z);
    if (Terrain.isWater(nx, nz) || (step > 0.01 && (g1 - g0) / step > P.slopeMax) || offDeck(Terrain, nx, nz, g0, g1)) ac.spd = 0; // Wasser, die Kante des Traegerdecks und zu steile Haenge halten ihn auf
    else { ac.pos.x = nx; ac.pos.z = nz; }
    const g = Terrain.surfaceAt(ac.pos.x, ac.pos.z);
    // Wanne folgt dem Gelaende: Neigung aus Hoehen vorn/hinten und links/rechts
    const hF = Terrain.surfaceAt(ac.pos.x + hf.x * 3.5, ac.pos.z + hf.z * 3.5), hB = Terrain.surfaceAt(ac.pos.x - hf.x * 3.5, ac.pos.z - hf.z * 3.5);
    const hR = Terrain.surfaceAt(ac.pos.x + hr.x * 1.8, ac.pos.z + hr.z * 1.8), hL = Terrain.surfaceAt(ac.pos.x - hr.x * 1.8, ac.pos.z - hr.z * 1.8);
    const pitch = Math.atan2(hF - hB, 7), roll = Math.atan2(hR - hL, 3.6); // Talseite tiefer (Vorzeichen geprueft im Test)
    ac.hull = M.fromEuler(ac.hullYaw, pitch, roll);
    const elevW = M.clamp(elev, pitch - 0.3, pitch + 0.45); // Rohr folgt dem Blick, begrenzt durch die Wanne
    ac.q = M.fromEuler(ac.hullYaw + ac.turret, elevW, 0);
    const vy = (g + P.gearHeight - ac.pos.y) / Math.max(dt, 1e-3);
    ac.pos.y = g + P.gearHeight;
    ac.vel = { x: hf.x * ac.spd, y: M.clamp(vy, -20, 20), z: hf.z * ac.spd };
    ac.onGround = true; ac.gear = true; ac.alpha = 0; ac.gload = 1;
    ac.speed = Math.abs(ac.spd); ac.throttle = Math.abs(ac.spd) / P.speedMax; ac.elev = elevW; ac.w = { x: 0, y: turn, z: 0 };
  };

  // Traeger: das Deck ist Gelaende mit steiler Bordwand; ein Schritt ueber die Kante ist gesperrt (hinauf kaeme man nie wieder)
  function offDeck(Terrain, x, z, g0, g1) {
    const A = Terrain.AIRFIELD, e = A && A.elev - 0.5;
    return !!(A && A.carrier) && g0 >= e && g1 < e && Math.abs(x - A.x) < A.flatX + 60 && Math.abs(z - A.z) < A.flatZ + 60;
  }

  F.stepBike = function (ac, inp, dt, Terrain) { // Motorrad, Badewanne, Klapperkiste: Werte aus der eigenen Tabelle (F.B, F.TUB, F.ROAD)
    const P = F.Pof(ac);
    if (ac.hullYaw === undefined) { ac.hullYaw = M.toEuler(ac.q).yaw; ac.spd = 0; ac.lean = 0; }
    const bk = ac.boost ? 1 + 0.6 * ac.boost : 1, top = P.speedMax * (ac.spdK || 1) * bk; // Booster: schneller und kraeftiger
    const st = M.clamp(-inp.pitch + (inp.drive || 0), -1, 1), vCmd = st >= 0 ? st * top : st * P.backMax;
    const braking = inp.brake || (st < 0 && ac.spd > 0.3) || (st > 0 && ac.spd < -0.3);
    const rate = braking ? P.brake : st === 0 ? P.coast : P.accel * bk * (1 - 0.65 * Math.min(1, Math.abs(ac.spd) / top)); // oben heraus laesst der Zug nach
    ac.spd += M.clamp((inp.brake ? 0 : vCmd) - ac.spd, -rate * dt, rate * dt);
    const sIn = M.clamp(inp.roll + (inp.steer || 0), -1, 1), v = Math.abs(ac.spd);
    const turn = -sIn * Math.min(P.turnMax, P.latMax / Math.max(v, 1)) * Math.min(1, v / 3) * (ac.spd < 0 ? -1 : 1); // im Stand dreht es nicht
    ac.hullYaw += turn * dt;
    ac.lean += (Math.atan(ac.spd * turn / GRAV) * (P.lean === undefined ? 1 : P.lean) - ac.lean) * Math.min(1, 6 * dt); // legt sich in die Kurve (die Wanne kaum)
    const hf = { x: -Math.sin(ac.hullYaw), z: -Math.cos(ac.hullYaw) };
    ac.prevPos = { x: ac.pos.x, y: ac.pos.y, z: ac.pos.z };
    const nx = ac.pos.x + hf.x * ac.spd * dt, nz = ac.pos.z + hf.z * ac.spd * dt;
    const g0 = Terrain.surfaceAt(ac.pos.x, ac.pos.z), g1 = Terrain.surfaceAt(nx, nz), step = Math.hypot(nx - ac.pos.x, nz - ac.pos.z);
    if (Terrain.isWater(nx, nz) || (step > 0.01 && (g1 - g0) / step > P.slopeMax) || offDeck(Terrain, nx, nz, g0, g1)) ac.spd = 0; // Wasser, die Kante des Traegerdecks und zu steile Haenge halten es auf
    else { ac.pos.x = nx; ac.pos.z = nz; }
    const g = Terrain.surfaceAt(ac.pos.x, ac.pos.z);
    const pitch = Math.atan2(Terrain.surfaceAt(ac.pos.x + hf.x, ac.pos.z + hf.z) - Terrain.surfaceAt(ac.pos.x - hf.x, ac.pos.z - hf.z), 2);
    ac.q = M.fromEuler(ac.hullYaw, pitch, ac.lean);
    const vy = (g + P.gearHeight - ac.pos.y) / Math.max(dt, 1e-3);
    ac.pos.y = g + P.gearHeight;
    ac.vel = { x: hf.x * ac.spd, y: M.clamp(vy, -30, 30), z: hf.z * ac.spd };
    ac.onGround = true; ac.gear = true; ac.alpha = 0; ac.gload = 1;
    ac.speed = v; ac.throttle = Math.min(1, v / P.speedMax); ac.w = { x: 0, y: turn, z: 0 };
  };

  F.crash = function (ac, reason, ground, force) { // force: abgeschossen, kein Abprallen
    if (!force && (ac.invulnerable || ac.noCrash)) { // Unverwundbar oder freies Spiel: statt Absturz vom Boden abprallen, waagerecht ausgerichtet
      const e = M.toEuler(ac.q);
      ac.q = M.fromEuler(e.yaw, 0.12, 0); ac.w = { x: 0, y: 0, z: 0 };
      ac.pos.y = ground + F.Pof(ac).gearHeight + 1.5; ac.vel.y = Math.max(6, Math.abs(ac.vel.y) * 0.3); ac.onGround = false;
      return;
    }
    ac.crashed = reason; ac.pos.y = ground + 1; ac.vel = { x: 0, y: 0, z: 0 }; ac.throttle = 0;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
