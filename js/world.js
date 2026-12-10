// Tiefflug – Weltzustand: Spieler, Ziele, Geschosse, Mission. Laeuft in Browser und Node.
// Der gesamte Zustand besteht aus einfachen Daten (JSON-faehig) -> Snapshot fuer Mehrspieler.
(function (G) {
  'use strict';
  const TF = (G.TF = G.TF || {});
  const M = TF.M, F = TF.Flight;
  const W = (TF.World = {});

  // ---------- Aussenlasten ----------
  W.STATIONS = 10;
  W.TIPS = [0, 9]; // Fluegelspitzen: nur leer oder Sidewinder
  // kind = Waffenart beim Ausloesen, n = Stueck je Station, unit = Masse je Stueck, rack = Masse des Traegers
  W.STORES = {
    none:    { name: 'leer',                    short: '–',          n: 0, unit: 0,   rack: 0,  drag: 0 },
    bomb:    { name: 'Bombe 250 kg',            short: 'Bomben',     n: 1, unit: 250, rack: 0,  drag: 0.003 },
    cluster: { name: 'Streubombe',              short: 'Streubomben', n: 1, unit: 240, rack: 0,  drag: 0.003 },
    rockets: { name: 'Raketenbehälter (7×)',    short: 'Raketen',    n: 7, unit: 20,  rack: 80, drag: 0.004 },
    agm:     { name: 'Maverick (Luft-Boden)',   short: 'Maverick',   n: 1, unit: 220, rack: 20, drag: 0.003, guided: true },
    arm:     { name: 'HARM (Anti-Radar)',       short: 'HARM',       n: 1, unit: 360, rack: 20, drag: 0.004, guided: true },
    aam:     { name: 'Sidewinder (Luft-Luft)',  short: 'Sidewinder', n: 1, unit: 85,  rack: 15, drag: 0.002, guided: true },
  };
  W.ORDER = ['bomb', 'cluster', 'rockets', 'agm', 'arm', 'aam']; // Reihenfolge beim Waffenwechsel
  W.GUN = { full: 1100, roundMass: 0.7, rate: 30, perShot: 2, speed: 1000, life: 2.2, damage: 7, spread: 0.004 };
  W.BOMB = { radius: 45, damage: 400 };
  W.BOMBLET = { radius: 18, damage: 130, count: 24, burstHeight: 140 };
  W.ROCKET = { radius: 14, damage: 170, burn: 1.2, accel: 420, life: 7 };
  // Lenkwaffen: seek = welche Ziele, cone = Erfassungswinkel (rad), turn = Wendigkeit (rad/s)
  W.MISSILES = {
    agm: { seek: 'ground', range: 8000, cone: 0.35, speed: 320, accel: 180, turn: 0.9, radius: 12, damage: 330, life: 40 },
    arm: { seek: 'radar',  range: 9000, cone: 0.45, speed: 600, accel: 320, turn: 0.8, radius: 15, damage: 260, life: 30 },
    aam: { seek: 'air',    range: 7000, cone: 0.40, speed: 700, accel: 420, turn: 1.7, radius: 12, damage: 140, life: 20 },
  };
  W.DEFAULT_LOADOUT = { stations: ['aam', 'agm', 'cluster', 'rockets', 'bomb', 'bomb', 'rockets', 'agm', 'arm', 'aam'], gunFull: true };
  // Was an einer Station haengen darf
  W.allowed = (i) => (W.TIPS.includes(i) ? ['none', 'aam'] : ['none'].concat(W.ORDER));

  // ---------- Zieltypen: r = Trefferkugel, h = Hoehe der Kugelmitte ----------
  W.TYPES = {
    panzer: { name: 'Panzer', hp: 100, r: 5, h: 1.6, primary: true },
    lkw:    { name: 'Lastwagen', hp: 40, r: 4.5, h: 1.6 },
    flak:   { name: 'Flakpanzer', hp: 70, r: 5, h: 2, radar: true },
    halle:  { name: 'Depothalle', hp: 220, r: 13, h: 5, primary: true },
    tanklager: { name: 'Treibstofftank', hp: 80, r: 7, h: 4, primary: true },
    baracke: { name: 'Baracke', hp: 120, r: 9, h: 3 },
    radar:  { name: 'Radarturm', hp: 90, r: 6, h: 8, radar: true },
    heli:   { name: 'Hubschrauber', hp: 45, r: 7, h: 0, air: true },
    jet:    { name: 'Jagdflugzeug', hp: 60, r: 8, h: 0, air: true },
  };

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
    if (Te.seed !== (opts.seed || 7)) Te.init(opts.seed || 7);
    const world = { seed: Te.seed, time: 0, rng: Te.seed * 7919, nextId: 1, players: {}, targets: [], shots: [], events: [], mission: { state: 'fly', left: 0 } };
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
    add('jet', 0, 0, 0, { cx: 300, cz: -1800, rad: 2600, ang: 1.0, alt: 750, spd: 110 });
    add('jet', 0, 0, 0, { cx: 300, cz: -1800, rad: 2600, ang: 1.0 + Math.PI, alt: 900, spd: 110 });
    // Kolonne: 4 Panzer und 2 Lastwagen fahren die Strasse entlang zum Depot
    ['panzer', 'panzer', 'lkw', 'panzer', 'lkw', 'panzer'].forEach((type, i) => {
      const s = 700 - i * 45, p = W.roadPoint(s);
      add(type, p.x, p.z, p.heading, { s, speed: 6 });
    });
    world.mission.left = world.targets.filter((t) => W.TYPES[t.type].primary).length;
    return world;
  };

  W.addPlayer = function (world, id, loadout) {
    const A = TF.Terrain.AIRFIELD;
    loadout = loadout || W.DEFAULT_LOADOUT;
    const slot = Object.keys(world.players).length; // mehrere Spieler stehen versetzt hintereinander
    const ac = F.create(A.x + (slot % 2 ? 9 : -9) * (slot > 0), A.elev + F.P.gearHeight, A.z + A.halfLen - 80 + Math.floor(slot / 2) * 40, 0);
    const p = { id, ac, stations: loadout.stations.slice(), left: loadout.stations.map((t) => W.STORES[t].n),
      gun: loadout.gunFull ? W.GUN.full : W.GUN.full / 2, weapon: 'bomb', gunTimer: 0, relTimer: 0, kills: 0 };
    if (!W.count(p, p.weapon)) W.nextWeapon(p);
    W.updateMass(p);
    world.players[id] = p;
    return p;
  };
  // Vorrat einer Waffenart ueber alle Stationen
  W.count = (p, type) => p.stations.reduce((n, t, i) => n + (t === type ? p.left[i] : 0), 0);
  W.nextWeapon = function (p) {
    const i = W.ORDER.indexOf(p.weapon);
    for (let k = 1; k <= W.ORDER.length; k++) { const t = W.ORDER[(i + k) % W.ORDER.length]; if (W.count(p, t)) { p.weapon = t; return; } }
  };
  // Ein Stueck verbrauchen, abwechselnd links und rechts; liefert die Station oder -1
  function take(p, type) {
    const idx = []; p.stations.forEach((t, i) => { if (t === type && p.left[i] > 0) idx.push(i); });
    if (!idx.length) return -1;
    const i = W.count(p, type) % 2 ? idx[idx.length - 1] : idx[0];
    p.left[i]--; return i;
  }
  W.STATION_X = [-10.25, -8.3, -6.6, -3.9, -2.4, 2.4, 3.9, 6.6, 8.3, 10.25]; // Lage der Stationen unter dem Fluegel (m)
  // Masse und Zusatzwiderstand aus den noch vorhandenen Lasten
  W.updateMass = function (p) {
    let m = TF.Flight.P.emptyMass + p.gun * W.GUN.roundMass, d = 0;
    p.stations.forEach((t, i) => { const S = W.STORES[t]; m += S.rack + S.unit * p.left[i]; if (p.left[i] > 0) d += S.drag; });
    p.ac.mass = m; p.ac.storeDrag = d;
  };
  W.loadoutMass = function (loadout) {
    let m = (loadout.gunFull ? W.GUN.full : W.GUN.full / 2) * W.GUN.roundMass;
    for (const t of loadout.stations) m += W.STORES[t].rack + W.STORES[t].unit * W.STORES[t].n;
    return m;
  };

  // Einmalige Befehle (im Mehrspielermodus als Nachricht verschickt)
  W.command = function (world, id, cmd) {
    const p = world.players[id]; if (!p || p.ac.crashed) return;
    if (cmd === 'gear' && !p.ac.onGround) p.ac.gear = !p.ac.gear;
    else if (cmd === 'flaps') p.ac.flaps = !p.ac.flaps;
    else if (cmd === 'weapon') W.nextWeapon(p);
  };

  // Welches Ziel wuerde die gewaehlte Lenkwaffe jetzt erfassen? (kleinster Winkel zur Flugzeugnase)
  W.findLock = function (world, p, type) {
    const spec = W.MISSILES[type]; if (!spec) return null;
    const f = M.rot(p.ac.q, { x: 0, y: 0, z: -1 });
    let best = null, bestAng = spec.cone;
    for (const t of world.targets) {
      const T = W.TYPES[t.type];
      if (!t.alive) continue;
      if (spec.seek === 'air' ? !T.air : spec.seek === 'radar' ? !T.radar : T.air) continue;
      const d = M.sub(targetCenter(t), p.ac.pos), dist = M.len(d);
      if (dist > spec.range || dist < 150) continue;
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

  function damage(world, t, amount, owner) {
    if (!t.alive) return;
    t.hp -= amount;
    if (t.hp <= 0) {
      t.alive = false; t.hp = 0;
      if (world.players[owner]) world.players[owner].kills++;
      world.events.push({ type: 'destroyed', id: t.id, pos: targetCenter(t), big: W.TYPES[t.type].r > 6 });
    }
  }
  function explode(world, pos, spec, owner) {
    world.events.push({ type: 'explosion', pos, size: spec.radius });
    for (const t of world.targets) {
      if (!t.alive) continue;
      const d = Math.max(0, M.len(M.sub(targetCenter(t), pos)) - W.TYPES[t.type].r * 0.6);
      if (d < spec.radius) damage(world, t, spec.damage * (1 - d / spec.radius), owner);
    }
  }

  const SPEC = { bomb: W.BOMB, rocket: W.ROCKET, bomblet: W.BOMBLET };
  const specOf = (s) => (s.kind === 'missile' ? W.MISSILES[s.sub] : SPEC[s.kind]);
  function stepShots(world, dt) {
    const Te = TF.Terrain, keep = [], spawned = [];
    for (const s of world.shots) {
      s.life -= dt;
      let gravity = 9.81;
      if (s.kind === 'rocket') {
        gravity = 2.5;
        if (s.burn > 0) { s.burn -= dt; s.vel = M.add(s.vel, M.mul(M.norm(s.vel), W.ROCKET.accel * dt)); }
      } else if (s.kind === 'missile') {
        const spec = W.MISSILES[s.sub], t = world.targets.find((q) => q.id === s.target && q.alive);
        let v = M.len(s.vel), dir = M.mul(s.vel, 1 / (v || 1));
        v = Math.min(spec.speed, v + spec.accel * dt);
        if (t) { // Richtung mit begrenzter Drehrate auf das Ziel nachfuehren
          gravity = 0;
          const aim = targetCenter(t);
          if (spec.seek !== 'air') { // Bodenziele von oben anfliegen, damit kein Huegel im Weg ist
            const flat = Math.hypot(aim.x - s.pos.x, aim.z - s.pos.z);
            aim.y += Math.min(260, Math.max(0, flat - 250) * 0.14);
          }
          const want = M.norm(M.sub(aim, s.pos));
          const ang = Math.acos(M.clamp(M.dot(dir, want), -1, 1)), max = spec.turn * dt;
          dir = ang <= max ? want : M.norm(M.add(M.mul(dir, 1 - max / ang), M.mul(want, max / ang)));
        } else gravity = 3;
        s.vel = M.mul(dir, v);
      } else if (s.kind === 'bomb' || s.kind === 'cluster' || s.kind === 'bomblet') s.vel = M.mul(s.vel, 1 - 0.015 * dt);
      s.vel.y -= gravity * dt;
      const next = M.add(s.pos, M.mul(s.vel, dt));
      const ground = Te.surfaceAt(next.x, next.z);
      if (s.kind === 'cluster' && next.y - ground < W.BOMBLET.burstHeight) { // Streubombe oeffnet sich
        world.events.push({ type: 'burst', pos: next });
        for (let i = 0; i < W.BOMBLET.count; i++) {
          const a = rnd(world) * 6.283, r = 3 + rnd(world) * 13;
          spawned.push({ id: world.nextId++, kind: 'bomblet', owner: s.owner, life: 20, pos: Object.assign({}, next),
            vel: { x: s.vel.x + Math.cos(a) * r, y: s.vel.y, z: s.vel.z + Math.sin(a) * r } });
        }
        continue;
      }
      let hit = null;
      for (const t of world.targets) {
        if (t.alive && segDist(s.pos, next, targetCenter(t)) < W.TYPES[t.type].r) { hit = t; break; }
      }
      if (hit) {
        if (s.kind === 'round') { damage(world, hit, W.GUN.damage, s.owner); world.events.push({ type: 'spark', pos: targetCenter(hit) }); }
        else explode(world, targetCenter(hit), specOf(s), s.owner);
      } else if (next.y <= ground) {
        const p = { x: next.x, y: ground, z: next.z };
        if (s.kind === 'round') world.events.push({ type: 'puff', pos: p, water: Te.isWater(p.x, p.z) });
        else explode(world, p, specOf(s), s.owner);
      } else if (s.life > 0) { s.pos = next; keep.push(s); }
    }
    world.shots = keep.concat(spawned);
  }

  function stepWeapons(world, p, inp, dt) {
    const ac = p.ac;
    p.gunTimer -= dt; p.relTimer -= dt;
    if (ac.crashed) return;
    const f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), u = M.rot(ac.q, { x: 0, y: 1, z: 0 }), r = M.rot(ac.q, { x: 1, y: 0, z: 0 });
    if (inp.fire && p.gun > 0 && p.gunTimer <= 0) {
      p.gunTimer = 1 / W.GUN.rate; p.gun = Math.max(0, p.gun - W.GUN.perShot);
      const sx = (rnd(world) - 0.5) * 2 * W.GUN.spread, sy = (rnd(world) - 0.5) * 2 * W.GUN.spread;
      const dir = M.norm(M.add(f, M.add(M.mul(r, sx), M.mul(u, sy))));
      world.shots.push({ id: world.nextId++, kind: 'round', owner: p.id, life: W.GUN.life,
        pos: M.add(ac.pos, M.add(M.mul(f, 9), M.mul(u, -0.6))), vel: M.add(ac.vel, M.mul(dir, W.GUN.speed)) });
      world.events.push({ type: 'gun', owner: p.id });
    }
    if (inp.release && p.relTimer <= 0 && !ac.onGround && W.count(p, p.weapon) > 0) {
      const type = p.weapon, spec = W.MISSILES[type];
      const lock = spec ? W.findLock(world, p, type) : null;
      if (spec && !lock) {
        p.relTimer = 0.6; world.events.push({ type: 'nolock', owner: p.id });
      } else {
        const side = W.STATION_X[take(p, type)];
        const from = M.add(ac.pos, M.add(M.mul(u, -1.5), M.mul(r, side)));
        const shot = { id: world.nextId++, owner: p.id, pos: from };
        if (type === 'bomb' || type === 'cluster') {
          p.relTimer = 0.4; Object.assign(shot, { kind: type, life: 60, vel: M.add(ac.vel, M.mul(u, -3)) });
          world.events.push({ type: 'release', owner: p.id });
        } else if (type === 'rockets') {
          p.relTimer = 0.14; Object.assign(shot, { kind: 'rocket', life: W.ROCKET.life, burn: W.ROCKET.burn, pos: M.add(from, M.mul(f, 3)), vel: M.add(ac.vel, M.mul(f, 40)) });
          world.events.push({ type: 'launch', owner: p.id });
        } else {
          p.relTimer = 0.8; Object.assign(shot, { kind: 'missile', sub: type, target: lock.id, life: spec.life, pos: M.add(from, M.mul(f, 3)), vel: M.add(ac.vel, M.mul(f, 30)) });
          world.events.push({ type: 'launch', owner: p.id, missile: type, target: lock.id });
        }
        world.shots.push(shot);
        if (!W.count(p, p.weapon)) W.nextWeapon(p);
      }
    }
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

  function stepMission(world) {
    const m = world.mission, players = Object.values(world.players);
    if (m.state === 'won') return;
    const left = world.targets.filter((t) => t.alive && W.TYPES[t.type].primary).length;
    m.left = left;
    if (m.state === 'fly' && left === 0) { m.state = 'rtb'; world.events.push({ type: 'message', text: 'Auftrag erfüllt – zurück zum Flugplatz und landen!' }); }
    if (m.state === 'rtb' && players.some((p) => !p.ac.crashed && p.ac.onGround && p.ac.speed < 3 && TF.Terrain.onAirfield(p.ac.pos.x, p.ac.pos.z))) {
      m.state = 'won'; world.events.push({ type: 'message', text: 'Gelandet. Einsatz erfolgreich!' });
    }
  }

  // inputs: { spielerId: { pitch, roll, yaw, throttle, brake, airbrake, fire, release } }
  W.step = function (world, inputs, dt) {
    world.time += dt;
    for (const id in world.players) {
      const p = world.players[id], inp = inputs[id] || p.lastInput || { pitch: 0, roll: 0, yaw: 0, throttle: p.ac.throttle };
      p.lastInput = inp;
      const was = p.ac.crashed;
      F.step(p.ac, inp, dt, TF.Terrain);
      if (!was && p.ac.crashed) world.events.push({ type: 'crash', owner: id, pos: Object.assign({}, p.ac.pos), reason: p.ac.crashed });
      stepWeapons(world, p, inp, dt);
    }
    stepShots(world, dt);
    stepTargets(world, dt);
    stepMission(world);
  };

  // Wo wuerde eine jetzt ausgeloeste Bombe einschlagen? (fuer das Zielkreuz)
  W.predictBomb = function (ac) {
    const u = M.rot(ac.q, { x: 0, y: 1, z: 0 });
    let pos = Object.assign({}, ac.pos), vel = M.add(ac.vel, M.mul(u, -3));
    const dt = 0.05;
    for (let t = 0; t < 40; t += dt) {
      vel.y -= 9.81 * dt; vel = M.mul(vel, 1 - 0.015 * dt);
      pos = M.add(pos, M.mul(vel, dt));
      const g = TF.Terrain.surfaceAt(pos.x, pos.z);
      if (pos.y <= g) return { x: pos.x, y: g, z: pos.z, time: t };
    }
    return null;
  };

  // Snapshot fuer spaeter beitretende Mitspieler (reine Daten)
  W.snapshot = (world) => JSON.parse(JSON.stringify(world));
  W.restore = function (snap) {
    if (TF.Terrain.seed !== snap.seed) TF.Terrain.init(snap.seed);
    return JSON.parse(JSON.stringify(snap));
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
