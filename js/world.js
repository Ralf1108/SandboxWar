// Tiefflug – Weltzustand: Spieler, Ziele, Geschosse, Mission. Laeuft in Browser und Node.
// Der gesamte Zustand besteht aus einfachen Daten (JSON-faehig) -> Snapshot fuer Mehrspieler.
(function (G) {
  'use strict';
  const TF = (G.TF = G.TF || {});
  const M = TF.M, F = TF.Flight;
  const W = (TF.World = {});

  // ---------- Aussenlasten ----------
  W.STATIONS = 6;
  W.STORES = {
    none:    { name: 'leer',                 mass: 0,   drag: 0 },
    bomb:    { name: 'Bombe 250 kg',         mass: 250, drag: 0.003, bombs: 1 },
    rockets: { name: 'Raketenbehälter (7×)', mass: 220, drag: 0.004, rockets: 7 },
  };
  W.GUN = { full: 1100, roundMass: 0.7, rate: 30, perShot: 2, speed: 1000, life: 2.2, damage: 7, spread: 0.004 };
  W.BOMB = { radius: 45, damage: 400 };
  W.ROCKET = { radius: 14, damage: 170, burn: 1.2, accel: 420, life: 7, mass: 20 };
  W.DEFAULT_LOADOUT = { stations: ['rockets', 'bomb', 'bomb', 'bomb', 'bomb', 'rockets'], gunFull: true };

  // ---------- Zieltypen: r = Trefferkugel, h = Hoehe der Kugelmitte ----------
  W.TYPES = {
    panzer: { name: 'Panzer', hp: 100, r: 5, h: 1.6, primary: true },
    lkw:    { name: 'Lastwagen', hp: 40, r: 4.5, h: 1.6 },
    halle:  { name: 'Depothalle', hp: 220, r: 13, h: 5, primary: true },
    tanklager: { name: 'Treibstofftank', hp: 80, r: 7, h: 4, primary: true },
    baracke: { name: 'Baracke', hp: 120, r: 9, h: 3 },
    radar:  { name: 'Radarturm', hp: 90, r: 6, h: 8 },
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
    const p = { id, ac, stations: loadout.stations.slice(), bombs: 0, rockets: 0, gun: loadout.gunFull ? W.GUN.full : W.GUN.full / 2,
      weapon: 'bomb', gunTimer: 0, relTimer: 0, kills: 0 };
    for (const s of p.stations) { p.bombs += W.STORES[s].bombs || 0; p.rockets += W.STORES[s].rockets || 0; }
    if (!p.bombs && p.rockets) p.weapon = 'rocket';
    W.updateMass(p);
    world.players[id] = p;
    return p;
  };
  // Masse und Zusatzwiderstand aus den noch vorhandenen Lasten
  W.updateMass = function (p) {
    let pods = 0;
    for (const s of p.stations) if (s === 'rockets') pods++;
    p.ac.mass = F.P.emptyMass + p.gun * W.GUN.roundMass + p.bombs * W.STORES.bomb.mass + pods * 80 + p.rockets * W.ROCKET.mass;
    p.ac.storeDrag = p.bombs * W.STORES.bomb.drag + pods * W.STORES.rockets.drag;
  };
  W.loadoutMass = function (loadout) {
    let m = (loadout.gunFull ? W.GUN.full : W.GUN.full / 2) * W.GUN.roundMass;
    for (const s of loadout.stations) m += W.STORES[s].mass;
    return m;
  };

  // Einmalige Befehle (im Mehrspielermodus als Nachricht verschickt)
  W.command = function (world, id, cmd) {
    const p = world.players[id]; if (!p || p.ac.crashed) return;
    if (cmd === 'gear' && !p.ac.onGround) p.ac.gear = !p.ac.gear;
    else if (cmd === 'flaps') p.ac.flaps = !p.ac.flaps;
    else if (cmd === 'weapon') p.weapon = p.weapon === 'bomb' ? (p.rockets ? 'rocket' : 'bomb') : (p.bombs ? 'bomb' : 'rocket');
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

  function stepShots(world, dt) {
    const Te = TF.Terrain, keep = [];
    for (const s of world.shots) {
      s.life -= dt;
      if (s.kind === 'rocket' && s.burn > 0) {
        s.burn -= dt;
        s.vel = M.add(s.vel, M.mul(M.norm(s.vel), W.ROCKET.accel * dt));
      }
      s.vel.y -= (s.kind === 'rocket' ? 4 : 9.81) * dt;
      if (s.kind === 'bomb') s.vel = M.mul(s.vel, 1 - 0.015 * dt);
      const next = M.add(s.pos, M.mul(s.vel, dt));
      let hit = null;
      for (const t of world.targets) {
        if (t.alive && segDist(s.pos, next, targetCenter(t)) < W.TYPES[t.type].r) { hit = t; break; }
      }
      const ground = Te.surfaceAt(next.x, next.z);
      if (hit) {
        if (s.kind === 'round') { damage(world, hit, W.GUN.damage, s.owner); world.events.push({ type: 'spark', pos: targetCenter(hit) }); }
        else explode(world, targetCenter(hit), s.kind === 'bomb' ? W.BOMB : W.ROCKET, s.owner);
      } else if (next.y <= ground) {
        const p = { x: next.x, y: ground, z: next.z };
        if (s.kind === 'round') world.events.push({ type: 'puff', pos: p, water: Te.isWater(p.x, p.z) });
        else explode(world, p, s.kind === 'bomb' ? W.BOMB : W.ROCKET, s.owner);
      } else if (s.life > 0) { s.pos = next; keep.push(s); }
    }
    world.shots = keep;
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
    if (inp.release && p.relTimer <= 0 && !ac.onGround) {
      if (p.weapon === 'bomb' && p.bombs > 0) {
        p.bombs--; p.relTimer = 0.4;
        const side = p.bombs % 2 ? 2.5 : -2.5;
        world.shots.push({ id: world.nextId++, kind: 'bomb', owner: p.id, life: 60,
          pos: M.add(ac.pos, M.add(M.mul(u, -1.5), M.mul(r, side))), vel: M.add(ac.vel, M.mul(u, -3)) });
        world.events.push({ type: 'release', owner: p.id });
      } else if (p.weapon === 'rocket' && p.rockets > 0) {
        p.rockets--; p.relTimer = 0.14;
        const side = p.rockets % 2 ? 4 : -4;
        world.shots.push({ id: world.nextId++, kind: 'rocket', owner: p.id, life: W.ROCKET.life, burn: W.ROCKET.burn,
          pos: M.add(ac.pos, M.add(M.mul(u, -1.2), M.add(M.mul(r, side), M.mul(f, 3)))), vel: M.add(ac.vel, M.mul(f, 40)) });
        world.events.push({ type: 'launch', owner: p.id });
      }
      if (p.weapon === 'bomb' && !p.bombs && p.rockets) p.weapon = 'rocket';
      if (p.weapon === 'rocket' && !p.rockets && p.bombs) p.weapon = 'bomb';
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
