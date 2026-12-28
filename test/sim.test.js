// Tests der Simulation ohne Browser: node test/sim.test.js
require('../js/terrain.js'); require('../js/flight.js');
const TF = globalThis.TF, Te = TF.Terrain.init(7), F = TF.Flight, M = TF.M;
let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const DT = 1 / 60, A = Te.AIRFIELD;
const startAc = () => F.create(A.x, A.elev + F.P.gearHeight, A.z + A.halfLen - 60, 0); // Suedende, Blick nach Norden

// --- Gelaende ---
ok(Math.abs(Te.heightAt(A.x, A.z) - A.elev) < 0.01, 'Flugplatz ist eben');
ok(Math.abs(Te.heightAt(A.x + 20, A.z - 900) - A.elev) < 0.01, 'Bahnende ist eben');
ok(Te.isWater(6000, 6000) && !Te.isWater(0, 0), 'Meer am Rand, Land in der Mitte');
ok(Te.SITES.every((s) => s.elev > 5), 'Ortslagen liegen an Land');
ok(Te.ROAD.every((p) => !Te.isWater(p.x, p.z)), 'Strasse liegt an Land');

// --- Start ---
{
  const ac = startAc();
  let t = 0, liftoffZ = null, maxAlt = 0;
  for (; t < 60 && !ac.crashed; t += DT) {
    const pull = ac.speed > 62 ? (ac.pos.y < A.elev + 120 ? 0.45 : 0.05) : 0;
    F.step(ac, { pitch: pull, roll: 0, yaw: 0, throttle: 1 }, DT, Te);
    if (liftoffZ === null && !ac.onGround) liftoffZ = ac.pos.z;
    maxAlt = Math.max(maxAlt, ac.pos.y);
  }
  ok(!ac.crashed, 'Start ohne Absturz' + (ac.crashed ? ' (' + ac.crashed + ')' : ''));
  ok(liftoffZ !== null && liftoffZ > A.z - A.halfLen, `hebt vor dem Bahnende ab (nach ${liftoffZ === null ? '-' : (A.z + A.halfLen - 60 - liftoffZ).toFixed(0)} m)`);
  ok(maxAlt > A.elev + 150, `steigt (max. ${maxAlt.toFixed(0)} m)`);
}
// --- Geradeausflug ohne Eingabe bleibt stabil ---
{
  const ac = startAc(); ac.pos.y = 600; ac.onGround = false; ac.gear = false; ac.vel = { x: 0, y: 0, z: -130 };
  let minAlt = 1e9, maxAlt = 0, t = 0;
  for (; t < 90 && !ac.crashed; t += DT) {
    F.step(ac, { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }, DT, Te);
    minAlt = Math.min(minAlt, ac.pos.y); maxAlt = Math.max(maxAlt, ac.pos.y);
  }
  ok(!ac.crashed && minAlt > 300 && maxAlt < 1500, `haendefrei stabil (Hoehe ${minAlt.toFixed(0)}–${maxAlt.toFixed(0)} m, Fahrt ${ac.speed.toFixed(0)} m/s)`);
}
// --- Hoechstfahrt und Kurve ---
{
  const ac = startAc(); ac.pos.y = 800; ac.onGround = false; ac.gear = false; ac.vel = { x: 0, y: 0, z: -150 };
  for (let t = 0; t < 120; t += DT) { // Hoehe halten mit einfachem Regler
    const e = M.toEuler(ac.q);
    F.step(ac, { pitch: M.clamp((800 - ac.pos.y) * 0.004 - ac.vel.y * 0.02 - e.pitch * 0, -1, 1), roll: 0, yaw: 0, throttle: 1 }, DT, Te);
  }
  ok(ac.speed > 125 && ac.speed < 145, `Hoechstfahrt plausibel (${ac.speed.toFixed(0)} m/s)`);
  const yaw0 = M.toEuler(ac.q).yaw;
  let turned = 0, prev = yaw0;
  for (let t = 0; t < 8; t += DT) { // Rechtskurve mit 60 Grad Querlage
    const e = M.toEuler(ac.q);
    F.step(ac, { pitch: 0.55, roll: M.clamp((-1.05 - e.roll) * -2, -1, 1), yaw: 0, throttle: 1 }, DT, Te);
    const y = M.toEuler(ac.q).yaw; let d = y - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    turned += d; prev = y;
  }
  ok(turned < -1.9 && turned > -6.5 && ac.gload < 9.3, `Rechtskurve dreht den Kurs (${(-turned * 57.3).toFixed(0)} Grad in 8 s, ${ac.gload.toFixed(1)} g)`);
}
// --- Abstuerze ---
{
  const ac = startAc(); ac.pos.y = 300; ac.onGround = false; ac.vel = { x: 0, y: -40, z: -100 }; ac.q = M.fromEuler(0, -0.4, 0);
  for (let t = 0; t < 30 && !ac.crashed; t += DT) F.step(ac, { pitch: -0.3, roll: 0, yaw: 0, throttle: 0.5 }, DT, Te);
  ok(!!ac.crashed, 'Sturzflug in den Boden endet im Absturz (' + ac.crashed + ')');
}
if (process.exitCode === undefined) process.exitCode = fail ? 1 : 0;
module.exports = { ok, startAc, DT, failCount: () => fail };

// ================= Welt, Waffen, Mission =================
require('../js/world.js');
{
  const W = TF.World;
  const idle = { pitch: 0, roll: 0, yaw: 0, throttle: 0.45 };
  const fresh = (difficulty) => { const w = W.create({ seed: 7, difficulty: difficulty || 'aus' }); const p = W.addPlayer(w, 'a'); return { w, p }; };
  const airborne = (p, x, y, z, v, pitch) => { p.ac.pos = { x, y, z }; p.ac.q = M.fromEuler(0, pitch || 0, 0);
    p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), v); p.ac.onGround = false; p.ac.gear = false; };

  { const { w, p } = fresh();
    const mil = w.targets.filter((t) => !W.TYPES[t.type].civil), civ = w.targets.length - mil.length;
    ok(mil.length === 44 && mil.filter((t) => W.TYPES[t.type].air).length === 4 && civ > 40 && w.targets.every((t) => t.y > 1), `${mil.length} militaerische Ziele (4 in der Luft, 13 Zugteile, 3 Hangars), ${civ} zivile Gebaeude`);
    ok(W.count(p, 'bomb') === 8 && W.count(p, 'rockets') === 22 && W.count(p, 'agm') === 3 && W.count(p, 'arm') === 2 && W.count(p, 'aam') === 8 && p.ac.mass > F.P.emptyMass + F.P.fuelMax + 2000,
      `Standardbeladung auf 8 Stationen, ${p.ac.mass.toFixed(0)} kg`); }

  { // Bombe trifft den vorhergesagten Punkt und zerstoert ein stehendes Ziel dort
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'tanklager');
    airborne(p, t.x, t.y + 400, t.z + 1500, 130);
    let pred = null, dropped = false;
    for (let i = 0; i < 60 * 40 && t.alive; i++) {
      pred = W.predictBomb(p.ac);
      const rel = !dropped && pred && pred.z <= t.z + 5;
      if (rel) dropped = true;
      W.step(w, { a: Object.assign({}, idle, { release: rel }) }, DT);
    }
    ok(dropped && !t.alive, 'Bombe nach Zielkreuz zerstoert den Treibstofftank');
    ok(W.count(p, 'bomb') === 7, 'Bombe verbraucht (4 je Station)');
  }
  { // Tiefangriff mit der Kanone auf einen Panzer
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'panzer'); t.speed = 0;
    const d = 900, h = 220;
    p.ac.pos = { x: t.x, y: t.y + h, z: t.z + d }; p.ac.q = M.fromEuler(0, -Math.atan2(h - 6, d), 0);
    p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), 130); p.ac.onGround = false; p.ac.gear = false;
    const gun0 = p.gun;
    for (let i = 0; i < 60 * 3 && t.alive; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.4, fire: true } }, DT);
    ok(!t.alive, `Kanone zerstoert Panzer (${gun0 - p.gun} Schuss)`);
  }
  { // Raketen
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'halle');
    const d = 1000, h = 300; // schwere Standardbeladung sinkt etwas, daher naeher dran
    p.ac.pos = { x: t.x, y: t.y + h, z: t.z + d }; p.ac.q = M.fromEuler(0, -Math.atan2(h - 5, d), 0);
    p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), 130); p.ac.onGround = false; p.ac.gear = false;
    p.weapon = 'rockets';
    for (let i = 0; i < 60 * 4 && t.alive; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.4, launch: i < 90 } }, DT);
    ok(W.count(p, 'rockets') < 22 && !t.alive, `Raketen zerstoeren die Halle (${22 - W.count(p, 'rockets')} Raketen)`);
  }
  { // Maverick erfasst und trifft einen fahrenden Panzer
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'panzer');
    airborne(p, t.x + 300, t.y + 600, t.z + 3500, 130, -0.12); p.weapon = 'agm';
    ok(W.findLock(w, p, 'agm') !== null && W.findLock(w, p, 'aam') === null, 'Maverick erfasst Bodenziel, Sidewinder nicht');
    const lock = W.findLock(w, p, 'agm');
    for (let i = 0; i < 60 * 25 && lock.alive; i++) W.step(w, { a: Object.assign({}, idle, { launch: i === 0 }) }, DT);
    ok(!lock.alive && W.count(p, 'agm') === 2, 'Maverick zerstoert das erfasste Ziel (' + W.TYPES[lock.type].name + ')');
  }
  { // HARM nimmt nur Radarziele
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'radar');
    airborne(p, t.x, t.y + 700, t.z + 4000, 130, -0.15); p.weapon = 'arm';
    const lock = W.findLock(w, p, 'arm');
    ok(lock && W.TYPES[lock.type].radar, 'HARM erfasst ein Radarziel (' + (lock && W.TYPES[lock.type].name) + ')');
    for (let i = 0; i < 60 * 20 && lock.alive; i++) W.step(w, { a: Object.assign({}, idle, { launch: i === 0 }) }, DT);
    ok(!lock.alive, 'HARM zerstoert es');
  }
  { // Sidewinder gegen Hubschrauber; ohne Erfassung kein Start
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'heli');
    W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    airborne(p, t.x, t.y + 100, t.z + 2500, 130, 0); p.weapon = 'aam';
    for (let i = 0; i < 60 * 15 && t.alive; i++) W.step(w, { a: Object.assign({}, idle, { launch: i === 0 }) }, DT);
    ok(!t.alive && W.count(p, 'aam') === 7, 'Sidewinder schiesst den Hubschrauber ab');
    { const { w: w3, p: p3 } = fresh(); const j = w3.targets.find((q) => q.type === 'jet'); W.step(w3, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
      airborne(p3, j.x, j.y, j.z + 3000, 150, 0); p3.weapon = 'aam';
      for (let i = 0; i < 60 * 20 && j.alive; i++) W.step(w3, { a: Object.assign({}, idle, { launch: i % 120 === 0 }) }, DT);
      ok(!j.alive, 'Sidewinder holt ein Jagdflugzeug ein (' + (6 - W.count(p3, 'aam')) + ' verschossen)');
      ok(W.allowed(0).join() === 'none,aam' && W.allowed(7).join() === 'none,aam' && W.allowed(1).length === 12 && W.allowed(1).includes('tank') && W.allowed(1).includes('boost') && W.allowed(1).includes('fbomb'), 'Fluegelspitzen nehmen nur Sidewinder'); }
    const { w: w2, p: p2 } = fresh(); airborne(p2, 5000, 900, 5000, 130, 0); p2.q; p2.ac.q = M.fromEuler(Math.PI, 0, 0); p2.weapon = 'agm';
    W.step(w2, { a: Object.assign({}, idle, { launch: true }) }, DT);
    ok(W.count(p2, 'agm') === 2 && w2.events.some((e) => e.type === 'launch' && e.target === null), 'ohne Erfassung startet die Lenkwaffe trotzdem und sucht selbst');
    { // Sidewinder ohne Erfassung abgefeuert (Ziel knapp neben dem Suchkegel): Suchkopf schaltet im Flug auf und verfolgt
      const w4 = W.create({ seed: 7, difficulty: 'aus' }), p4 = W.addPlayer(w4, 'a'), j = w4.targets.find((t) => t.type === 'jet');
      for (const q of w4.targets) if (W.TYPES[q.type].air && q !== j) { q.alive = false; q.hp = 0; } /* nur ein Luftziel */
      for (let i = 0; i < 60; i++) W.step(w4, {}, DT);
      const dx = j.x - 0, dz = j.z - 0, L = Math.hypot(dx, dz);
      airborne(p4, j.x - dx / L * 3200, j.y, j.z - dz / L * 3200, 150, 0); /* in Reichweite, Nase aber 0,45 rad neben dem Ziel: keine Erfassung beim Start */ p4.ac.q = M.fromEuler(Math.atan2(-dx, -dz) + 0.57, 0, 0); p4.ac.vel = M.mul(M.rot(p4.ac.q, { x: 0, y: 0, z: -1 }), 150);
      p4.weapon = 'aam'; const noLock = !W.findLock(w4, p4, 'aam');
      let locked = false;
      for (let i = 0; i < 60 * 25 && j.alive; i++) { W.step(w4, { a: Object.assign({}, idle, { launch: i === 0 }) }, DT); if (w4.events.some((e) => e.type === 'seekerlock')) locked = true; if (process.argv.includes('--dbg') && i % 30 === 0) { const m = w4.shots.find((s) => s.kind === 'missile'); console.log('dbg t', i / 60, m && m.pos, w4.events.map((e) => e.type).join()); } w4.events.length = 0; }
      if (process.argv.includes('--dbg')) console.log('dbg', W.count(p4, 'aam'), p4.stations.join(), w4.shots.length, noLock, locked, w4.targets.filter((q) => W.TYPES[q.type].air).map((q) => q.alive));
      ok(noLock && locked && !j.alive, 'Sidewinder ohne Erfassung: Suchkopf schaltet im Flug selbst auf ein Luftziel, verfolgt und trifft es');
    }
  }
  { // Streubombe zerlegt sich und trifft die geparkten Lastwagen
    const w = W.create({ seed: 7, difficulty: 'aus' }); const p = W.addPlayer(w, 'a', { stations: ['none', 'cluster', 'none', 'none', 'none', 'none', 'cluster', 'none'], gunFull: false });
    const t = w.targets.find((q) => q.type === 'lkw' && q.s === undefined);
    airborne(p, t.x, t.y + 400, t.z + 1500, 130); p.ac.mass;
    let dropped = false, sawBomblets = false;
    for (let i = 0; i < 60 * 40 && t.alive; i++) {
      const pred = W.predictBomb(p.ac), rel = !dropped && pred && pred.z <= t.z + 5;
      if (rel) dropped = true;
      W.step(w, { a: Object.assign({}, idle, { release: rel }) }, DT);
      if (w.shots.some((q) => q.kind === 'bomblet')) sawBomblets = true;
    }
    ok(p.weapon === 'cluster' && sawBomblets && !t.alive, 'Streubombe oeffnet sich und zerstoert den Lastwagen');
  }
  { // Gegner schiessen zurueck: Ueberflug ueber den Flakpanzer kostet Zustand, je nach Schwierigkeit
    const pass = (difficulty) => {
      const { w, p } = fresh(difficulty); const t = w.targets.find((q) => q.type === 'flak');
      for (const q of w.targets) if (q.type === 'jet') q.alive = false; // nur die Flak pruefen
      airborne(p, t.x + 150, t.y + 350, t.z + 2500, 130);
      for (let i = 0; i < 60 * 30 && !p.ac.crashed; i++) W.step(w, { a: idle }, DT);
      return p;
    };
    const off = pass('aus'), easy = pass('leicht'), hard = pass('schwer');
    ok(off.hp === 100, 'Uebung: kein Gegnerfeuer');
    ok(hard.hp < 100 && hard.hp < easy.hp, `Gegnerfeuer trifft (Flakgranaten platzen in der Naehe, auf leicht oft daneben): leicht ${easy.hp.toFixed(0)} %, schwer ${hard.hp.toFixed(0)} %`);
  }
  { // Zustand 0 -> steuerlos -> "Abgeschossen"
    const { w, p } = fresh(); airborne(p, 0, 400, 0, 130); p.hp = 0;
    for (let i = 0; i < 60 * 30 && !p.ac.crashed; i++) W.step(w, { a: Object.assign({}, idle, { fire: true }) }, DT);
    ok(p.ac.crashed === 'Shot down' && p.gun === W.GUN.full, 'ohne Zustand stuerzt das Flugzeug ab (' + p.ac.crashed + ')');
  }
  { // Treibstoff: Verbrauch nach Schub, leer -> kein Schub
    const { w, p } = fresh(); airborne(p, 0, 900, 0, 130);
    const f0 = p.fuel; for (let i = 0; i < 600; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 1 } }, DT);
    const used = f0 - p.fuel;
    ok(Math.abs(used - 40) < 1, `Vollschub verbraucht 4 kg/s (${used.toFixed(1)} kg in 10 s)`);
    p.fuel = 0.5; for (let i = 0; i < 120; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 1 } }, DT);
    ok(p.fuel === 0 && p.ac.throttle === 0, 'leerer Tank: Triebwerke aus');
  }
  { // Wartung auf dem Vorfeld: Reparatur, Tanken, Aufmunitionieren
    const { w, p } = fresh(); const A = Te.AIRFIELD;
    p.ac.pos.x = A.x - 200; p.ac.pos.z = A.z + 150; p.hp = 30; p.fuel = 200; p.gun = 100; p.left = p.left.map(() => 0);
    ok(W.inService(p.ac.pos.x, p.ac.pos.z) && !W.inService(A.x, A.z), 'Vorfeld ist Wartungsflaeche, die Bahn nicht');
    for (let i = 0; i < 60 * 40; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    ok(p.hp === 100 && p.fuel === F.P.fuelMax && p.gun === W.GUN.full && W.count(p, 'rockets') === 22 && W.count(p, 'aam') === 8, 'nach 40 s Wartung wieder voll');
    const { w: w2, p: p2 } = fresh(); p2.hp = 50; for (let i = 0; i < 600; i++) W.step(w2, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    ok(p2.hp === 50, 'auf der Bahn wird nicht repariert');
  }
  { // Kernwaffen: nur innere Stationen, Bremsschirm, Wirkung, Druckwelle, zivile Verluste
    ok(W.allowed(3).includes('fbomb') && W.allowed(1).includes('abomb') && W.allowed(6).includes('hbomb') && !W.allowed(0).includes('hbomb') && W.STORES.fbomb.n === 1, 'Kernwaffen an jeder Station unter dem Fluegel, je 1 Stueck, nicht an den Spitzen');
    const drop = (type, runSecs, alt) => {
      alt = alt || 1500;
      const w = W.create({ seed: 7, difficulty: 'aus', noBounds: true }); const p = W.addPlayer(w, 'a', { stations: ['none', 'none', 'none', type, 'none', 'none', 'none', 'none'], gunFull: false });
      const t = w.targets.find((q) => q.type === 'halle');
      airborne(p, t.x, t.y + alt, t.z + 3000, 150);
      let dropped = false, boom = null, dist = 0;
      for (let i = 0; i < 60 * runSecs && !p.ac.crashed; i++) {
        const pred = W.predictBomb(p.ac, type), rel = !dropped && pred && pred.z <= t.z;
        if (rel) dropped = true;
        const e = M.toEuler(p.ac.q); // nach dem Abwurf Hoehe halten und mit Vollschub weg
        W.step(w, { a: { pitch: M.clamp((t.y + alt - p.ac.pos.y) * 0.004 - p.ac.vel.y * 0.02, -1, 1), roll: M.clamp(e.roll * 2, -1, 1), yaw: 0, throttle: 1, release: rel } }, DT);
        for (const ev of w.events) if (ev.type === 'nuke') { boom = ev; dist = M.len(M.sub(p.ac.pos, ev.pos)); }
        w.events.length = 0;
      }
      return { w, p, t, boom, dist };
    };
    const a = drop('abomb', 90);
    ok(a.boom && Math.hypot(a.boom.pos.x - a.t.x, a.boom.pos.z - a.t.z) < 150, `Atombombe trifft den vorhergesagten Punkt (Abstand des Flugzeugs ${(a.dist / 1000).toFixed(1)} km)`);
    ok(!a.t.alive && a.w.targets.filter((q) => q.type === 'halle' && !q.alive).length === 3 && a.p.hp === 100, 'Atombombe zerstoert das Depot, Flugzeug bleibt heil');
    ok(a.w.mission.civil === 0, 'Atombombe aufs Depot: keine zivilen Gebaeude getroffen');
    const f = drop('fbomb', 120);
    { const c = f.w.craters[0], h0 = Te.base[0] !== undefined;
      const mid = Te.heightAt(c.x, c.z), rim = Te.heightAt(c.x + c.r * 1.02, c.z);
      ok(c && c.r === 700 && mid < rim - 80 && f.w.targets.filter((q) => q.type === 'halle').every((q) => Math.abs(q.y - Te.heightAt(q.x, q.z)) < 0.01), `Fusionsbombe reisst einen Krater (Mitte ${mid.toFixed(0)} m, Wall ${rim.toFixed(0)} m), Ziele sinken mit ein`);
      const snap = W.snapshot(f.w); W.create({ seed: 7 });
      ok(Math.abs(Te.heightAt(c.x, c.z) - mid) > 80, 'neue Welt: Krater ist wieder weg');
      W.restore(snap); ok(Math.abs(Te.heightAt(c.x, c.z) - mid) < 0.01, 'Snapshot stellt den Krater wieder her'); }
    ok(f.boom && f.w.mission.civil > 40 && f.w.mission.left === 0, `Fusionsbombe zerstoert alle Hauptziele und ${f.w.mission.civil} zivile Gebaeude`);
    ok(f.p.hp === 100, `aus 1500 m Hoehe entkommt das Flugzeug (Abstand ${(f.dist / 1000).toFixed(1)} km)`);
    { // Abwurfrechnung stimmt mit dem tatsaechlichen Ausgang ueberein
      const { p } = fresh();
      airborne(p, -900, 144 + 1500, 300, 150); const hi = W.nukeEscape(p.ac, 'abomb');
      airborne(p, -900, 144 + 200, 300, 150); const lo = W.nukeEscape(p.ac, 'hbomb');
      ok(hi.safe && hi.damage === 0 && hi.dist > hi.radius && hi.time > 30, `Abwurfrechnung Atombombe aus 1500 m: sicher (Fallzeit ${hi.time.toFixed(0)} s, Abstand ${(hi.dist / 1000).toFixed(1)} km)`);
      ok(!lo.safe && lo.damage > 20 && lo.minAgl > 200, `Abwurfrechnung H-Bombe aus 200 m: zu nah (Schaden ${lo.damage.toFixed(0)} %, Mindesthoehe ${lo.minAgl} m)`);
      airborne(p, -900, 144 + lo.minAgl + 25, 300, 150);
      ok(W.nukeEscape(p.ac, 'hbomb').safe, 'ab der genannten Mindesthoehe ist der Abwurf sicher');
    }
    const h = drop('hbomb', 60, 200);
    ok(h.boom && h.p.hp < 100, `Tiefabwurf der H-Bombe: Druckwelle trifft das Flugzeug (Zustand ${h.p.hp.toFixed(0)} %, Abstand ${(h.dist / 1000).toFixed(1)} km)`);
  }
  { // Geld: Einkauf, Praemien, Abzug fuer zivile Gebaeude, bezahlte Wartung
    const w = W.create({ seed: 7, difficulty: 'aus' }), L = Object.assign({}, W.DEFAULT_LOADOUT, { money: 70000 });
    const p = W.addPlayer(w, 'a', L);
    ok(p.money === 70000 && W.loadoutCost === undefined, `Der Start kostet nichts: Konto ${p.money}`);
    ok(W.addPlayer(W.create({ seed: 7 }), 'b', Object.assign({}, L, { fuel: 0.5 })).fuel === F.P.fuelMax / 2, 'halber Tank moeglich');
    const tank = w.targets.find((t) => t.type === 'panzer'), haus = w.targets.find((t) => t.type === 'wohnhaus');
    w.shots.push({ id: 900, kind: 'bomb', owner: 'a', life: 9, pos: { x: tank.x, y: tank.y + 6, z: tank.z }, vel: { x: 0, y: -60, z: 0 } });
    for (let i = 0; i < 30; i++) W.step(w, {}, DT);
    ok(!tank.alive && p.money >= 70000 + 6000 && p.earned >= 6000, `Panzer zerstoert: Praemie gutgeschrieben (Konto ${p.money})`);
    const m0 = p.money;
    w.shots.push({ id: 901, kind: 'bomb', owner: 'a', life: 9, pos: { x: haus.x, y: haus.y + 8, z: haus.z }, vel: { x: 0, y: -60, z: 0 } });
    for (let i = 0; i < 30; i++) W.step(w, {}, DT);
    ok(!haus.alive && p.money >= m0 + W.MONEY.reward[haus.type] , `ziviles Gebaeude zerstoert: Soeldner bekommt +${W.MONEY.reward[haus.type]}`);
    // Wartung auf dem Vorfeld ist frei
    const A = TF.Terrain.AIRFIELD; p.ac.pos.x = A.x - 200; p.ac.pos.z = A.z + 100; p.ac.vel = { x: 0, y: 0, z: 0 };
    p.hp = 60; p.fuel = 800; p.left[3] = 0; const m1 = p.money;
    for (let i = 0; i < 60 * 80; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    ok(p.hp === 100 && p.fuel === F.P.fuelMax && p.left[3] === 4 && p.money === m1, `Vorfeld: alles aufgefuellt, kostet nichts (Konto ${p.money})`);
    ok(fresh().p.money === null, 'ohne Kontoangabe freies Spiel ohne Geld');
  }
  { // Freies Spiel: unendlich Munition
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { infinite: true }));
    airborne(p, 0, 900, 0, 150);
    let bombs = 0;
    for (let i = 0; i < 60 * 8; i++) { W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.6, fire: true, release: i % 30 === 0 } }, DT); bombs += w.events.filter((e) => e.type === 'release').length; w.events.length = 0; }
    ok(bombs > 4 && W.count(p, 'bomb') === 8 && p.gun === W.GUN.full && p.money === null && p.fuel === p.fuelMax, `freies Spiel: ${bombs} Bomben geworfen, Vorrat und Kanone bleiben voll`);
  }
  { // Kolonne faehrt, Mission: alle Hauptziele weg -> Rueckflug -> Landung
    const { w, p } = fresh(); const tank = w.targets.find((q) => q.type === 'panzer'); const s0 = tank.s;
    for (let i = 0; i < 600; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    ok(tank.s > s0 + 50 && w.mission.state === 'fly' && w.mission.left === 9, 'Kolonne faehrt, 9 Hauptziele offen');
    for (const t of w.targets) if (W.TYPES[t.type].primary) { t.alive = false; t.hp = 0; }
    p.ac.vel.z = -20; // rollt noch
    W.step(w, {}, DT);
    ok(w.mission.state === 'rtb', 'alle Hauptziele zerstoert -> Rueckflug');
    for (let i = 0; i < 600; i++) W.step(w, {}, DT);
    ok(w.mission.state === 'won', 'steht auf dem Flugplatz -> gewonnen');
    const snap = W.snapshot(w), w2 = W.restore(snap);
    W.step(w, { a: idle }, DT); W.step(w2, { a: idle }, DT);
    ok(JSON.stringify(W.snapshot(w)) === JSON.stringify(W.snapshot(w2)), 'Snapshot laesst sich laden und laeuft gleich weiter');
  }
  { // Zusatztank: mehr Treibstoff, Masse, keine Waffe
    const L = { stations: ['none', 'tank', 'none', 'bomb', 'bomb', 'none', 'tank', 'none'], gunFull: true };
    const p = W.addPlayer(W.create({ seed: 7, difficulty: 'aus' }), 'a', L);
    ok(p.fuelMax === F.P.fuelMax + 2 * W.TANK.fuel && p.fuel === p.fuelMax && W.loadoutMass(L) > W.loadoutMass(Object.assign({}, L, { stations: L.stations.map((t) => (t === 'tank' ? 'none' : t)) })) + 2000,
      `zwei Zusatztanks: ${p.fuelMax} kg Treibstoff`);
    p.weapon = 'bomb'; W.nextWeapon(p); W.nextWeapon(p); ok(p.weapon === 'bomb', 'Zusatztank ist keine waehlbare Waffe');
  }
  { // Unverwundbar: Gegner schiessen, aber kein Schaden und kein Absturz
    const w = W.create({ seed: 7, difficulty: 'gott' }), p = W.addPlayer(w, 'a');
    const fl = w.targets.find((t) => t.type === 'flak'); airborne(p, fl.x, fl.y + 300, fl.z + 600, 130, 0);
    let hits = 0; for (let i = 0; i < 60 * 20; i++) { W.step(w, { a: idle }, DT); hits += w.events.filter((e) => e.type === 'hit').length; w.events.length = 0; }
    p.ac.q = M.fromEuler(0, -0.8, 0); p.ac.vel = M.rot(p.ac.q, { x: 0, y: 0, z: -120 });
    for (let i = 0; i < 60 * 15; i++) W.step(w, { a: idle }, DT);
    w.shots.push({ id: 990, kind: 'bomb', owner: 'a', life: 9, pos: Object.assign({}, p.ac.pos), vel: { x: 0, y: -1, z: 0 } });
    for (let i = 0; i < 30; i++) W.step(w, { a: idle }, DT);
    ok(hits > 0 && p.hp === 100 && !p.ac.crashed, `unverwundbar: ${hits} Treffer, Sturz ins Gelaende und eigene Bombe ohne Schaden`);
  }
  { // Bombenschacht: Bombenteppich, 12 je Sekunde, Klappen gehen erst auf
    const cruise = Object.assign({}, idle, { throttle: 0.8 }); // mit 0,45 Schub sinkt der (seit 500 km/h Hoechstfahrt langsamere) Jet zu stark
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { bay: 150 }), L0 = Object.assign({}, L, { bay: 0 });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', L);
    ok(p.bay === 150 && W.bayOf(Object.assign({}, L, { bay: 300 })) === 150 && W.loadoutMass(L) === W.loadoutMass(L0) + 150 * W.BAY.unit, 'Schacht: Jet fasst 150 Kleinbomben (mehr wird gekappt), mit Masse');
    const hall = w.targets.find((q) => q.type === 'halle');
    airborne(p, hall.x, hall.y + 250, hall.z + 1500, 140, 0); p.weapon = 'carpet';
    for (let i = 0; i < 60 * 3; i++) W.step(w, { a: Object.assign({}, cruise, { release: true }) }, DT);
    const dropped = 150 - p.bay;
    ok(dropped >= 28 && dropped <= 36 && p.bayOpen > 0, `Bombenteppich: ${dropped} Bomben in 3 s, Klappen offen`);
    let booms = 0; for (let i = 0; i < 60 * 12; i++) { W.step(w, { a: cruise }, DT); booms += w.events.filter((e) => e.type === 'explosion').length; w.events.length = 0; }
    const openSel = p.bayOpen > 0; p.weapon = 'bomb'; for (let i = 0; i < 60 * 2; i++) W.step(w, { a: cruise }, DT);
    ok(booms >= dropped - 2 && openSel && p.bayOpen === 0, `${booms} Einschlaege, Klappen offen solange gewaehlt, nach Waffenwechsel zu`);
  }
  { // Bordwaffen: Railgun zerstoert einen Panzer mit einem Schuss, Laser fliegt ohne Fall
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { gunType: 'railgun' }));
    const t2 = w.targets.find((q) => q.type === 'panzer'); t2.speed = 0;
    const d = 900, h = 220; p.ac.pos = { x: t2.x, y: t2.y + h, z: t2.z + d }; p.ac.q = M.fromEuler(0, -Math.atan2(h - 6, d), 0);
    p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), 130); p.ac.onGround = false; p.ac.gear = false;
    const g0 = p.gun; W.step(w, { a: Object.assign({}, idle, { fire: true }) }, DT);
    for (let i = 0; i < 30; i++) W.step(w, { a: idle }, DT);
    ok(p.gun === g0 - 1 && g0 === 150 && !t2.alive, 'Railgun: ein Schuss, Panzer zerstoert');
    const w2 = W.create({ seed: 7, difficulty: 'aus' }), p2 = W.addPlayer(w2, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { gunType: 'dlaser' }));
    airborne(p2, 0, 800, 0, 130, 0); W.step(w2, { a: Object.assign({}, idle, { fire: true }) }, DT);
    const beams = w2.shots.filter((s) => s.kind === 'round' && s.beam);
    ok(beams.length === 2 && beams.every((s) => Math.abs(s.vel.y) < 3) && p2.ac.mass < W.addPlayer(W.create({ seed: 7 }), 'b').ac.mass - 700, 'Doppellaser: zwei Strahlen ohne Fall, leichter als Kanone');
  }
  { // Seitenruder lenkt, Leerlauf bremst, Zusammenstoss, Aufrichten
    const { w, p } = fresh(); airborne(p, 0, 600, 0, 140); p.ac.throttle = 0.55;
    const y0 = M.toEuler(p.ac.q).yaw;
    for (let i = 0; i < 60 * 6; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 1, rudder: 1, throttle: 0.55 } }, DT);
    let dy = M.toEuler(p.ac.q).yaw - y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    ok(Math.abs(dy) > 0.5, `Seitenruder dreht den Kurs (${(Math.abs(dy) * 57.3).toFixed(0)} Grad in 6 s)`);
    const { w: w2, p: p2 } = fresh(); airborne(p2, 0, 900, 0, 140);
    for (let i = 0; i < 60 * 6; i++) W.step(w2, { a: { pitch: 0.05, roll: 0, yaw: 0, throttle: 0 } }, DT);
    const v6 = M.len(p2.ac.vel) * 3.6; ok(v6 < 400, `ohne Schub in 6 s von 504 auf ${v6.toFixed(0)} km/h`);
    const hit = (mode) => {
      const L = Object.assign({}, W.DEFAULT_LOADOUT, { infinite: mode === 'frei' });
      const w3 = W.create({ seed: 7, difficulty: 'mittel' }), p3 = W.addPlayer(w3, 'a', L);
      const t = TF.Terrain.trees().list.find((q) => q.y > 30 && q.y < 200);
      airborne(p3, t.x, t.y + 6, t.z + 60, 120, 0);
      for (let i = 0; i < 60; i++) W.step(w3, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 } }, DT);
      return p3;
    };
    const pn = hit('normal'), pf = hit('frei');
    ok(/tree/.test(pn.ac.crashed || ''), `normal: Baum gerammt -> ${pn.ac.crashed}`);
    ok(!pf.ac.crashed, 'freies Spiel: Baum gerammt, Flugzeug wird herumgeworfen statt abzustuerzen');
    W.command({ players: { a: pf } }, 'a', 'upright');
    const e = M.toEuler(pf.ac.q);
    ok(Math.abs(e.roll) < 0.01 && pf.ac.pos.y > TF.Terrain.surfaceAt(pf.ac.pos.x, pf.ac.pos.z) + 140 && M.len(pf.ac.vel) >= 119, 'Taste T richtet auf: waagerecht, 150 m ueber Grund, Fahrt');
  }
  { // Im Stand am Boden: Raketen, Bomben und Schacht lassen sich ausloesen
    const { w, p } = fresh(); const r0 = W.count(p, 'rockets'), b0 = W.count(p, 'bomb'), s0 = p.bay;
    p.weapon = 'rockets'; for (let i = 0; i < 30; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true, launch: i < 5 } }, DT);
    p.weapon = 'bomb'; for (let i = 0; i < 30; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true, release: i < 5 } }, DT);
    p.weapon = 'carpet'; for (let i = 0; i < 60; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true, release: true } }, DT);
    ok(p.ac.onGround && W.count(p, 'rockets') < r0 && W.count(p, 'bomb') < b0 && p.bay < s0, `am Boden ausgeloest: ${r0 - W.count(p, 'rockets')} Raketen, ${b0 - W.count(p, 'bomb')} Bombe, ${s0 - p.bay} aus dem Schacht`);
  }
  { // Kurve halten: kein Ausrichten, solange gesteuert wird; ohne Eingabe erst spaet und sehr sanft
    const run = (pull) => { const { w, p } = fresh(); airborne(p, 0, 900, 0, 140); let r = 1;
      for (let i = 0; i < 60 * 10; i++) { r = i < 12 ? 1 : r * 0.92; W.step(w, { a: { pitch: i < 12 ? 0 : pull, roll: r, yaw: r * 0.5, rudder: 0, throttle: 0.6 } }, DT); }
      return Math.abs(M.toEuler(p.ac.q).roll) * 57.3; };
    const held = run(0.25), free = run(0);
    ok(held > 60 && free > 35 && free < held, `Schraeglage nach 10 s: ${held.toFixed(0)} Grad beim Ziehen (kein Ausrichten), ${free.toFixed(0)} Grad ohne Eingabe (sanft)`);
  }
  { // Lenkwaffe mit Ziel ausserhalb der Reichweite startet nicht
    const { w, p } = fresh(); const j = w.targets.find((q) => W.TYPES[q.type].air);
    const dx = 0, dz = 1, L = 1; airborne(p, j.x, j.y, j.z + 7000, 150, 0); p.weapon = 'aam';
    const n0 = W.count(p, 'aam'); let msg = '';
    for (let i = 0; i < 10; i++) { j.speed = 0; W.step(w, { a: Object.assign({}, idle, { launch: true }) }, DT); for (const e of w.events) if (e.type === 'nolock') msg = e.text; w.events.length = 0; }
    ok(W.count(p, 'aam') === n0 && /too far/.test(msg), `Sidewinder auf Ziel in 7 km: nicht gestartet (${msg})`);
  }
  { // Fahrwerk automatisch: ueber 120 m ein, unter 60 m aus
    const { w, p } = fresh(); const g0 = TF.Terrain.surfaceAt(0, 0);
    airborne(p, 0, g0 + 40, 0, 120, 0); p.ac.gear = true; p.gearZone = 'low';
    for (let i = 0; i < 60 * 12 && p.ac.pos.y - TF.Terrain.surfaceAt(p.ac.pos.x, p.ac.pos.z) < 140; i++) W.step(w, { a: { pitch: 0.5, roll: 0, yaw: 0, throttle: 1 } }, DT);
    const upHigh = !p.ac.gear;
    p.ac.pos.y = TF.Terrain.surfaceAt(p.ac.pos.x, p.ac.pos.z) + 45; W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.6 } }, DT);
    ok(upHigh && p.ac.gear, 'Fahrwerk faehrt ueber 120 m selbst ein und unter 60 m selbst aus');
  }
  { // Sidewinder auf einen Jaeger dicht hinter dem Spieler: eine Kehre und Treffer, kein Kreiseln ums Ziel (frueher zwei bis drei Runden)
    const shot = (dist, side) => { const w = W.create({ seed: 7, difficulty: 'unverwundbar' }), p = W.addPlayer(w, 'a'), t = w.targets.find((q) => q.type === 'jet');
      for (const q of w.targets) if (q !== t) { if (W.TYPES[q.type].air || q.speed !== undefined) q.speed = 0; if (W.TYPES[q.type].air) q.alive = false; }
      w.allies = []; airborne(p, 0, 600, 0, 140, 0); p.weapon = 'aam'; t.x = side; t.z = dist; t.y = 600; t.a = -Math.PI / 2; // der Jaeger fliegt dem Spieler nach
      let turned = 0, prev = null, secs = 0;
      for (let i = 0; i < 60 * 9 && t.alive; i++) { const aim = M.norm({ x: t.x - p.ac.pos.x, y: t.y - p.ac.pos.y, z: t.z - p.ac.pos.z });
        W.step(w, { a: Object.assign({}, idle, { aim, launch: i === 0 }) }, DT); const m = w.shots.find((s) => s.kind === 'missile');
        if (m) { secs += DT; const h = Math.atan2(m.vel.x, -m.vel.z); if (prev !== null) turned += Math.abs(Math.atan2(Math.sin(h - prev), Math.cos(h - prev))); prev = h; } }
      return { hit: !t.alive, deg: turned * 180 / Math.PI, secs }; };
    const r = [shot(300, 0), shot(600, 0), shot(1000, 200), shot(3000, 0)];
    ok(r.every((q) => q.hit && q.deg < 330) && r[0].secs < 3.5 && r[3].secs < 8.5, 'Sidewinder nach hinten: trifft auf 300 m bis 3 km mit einer Kehre (' + r.map((q) => q.deg.toFixed(0) + '° ' + q.secs.toFixed(1) + ' s').join(', ') + ')');
  }
  { // Abgeschossener Jaeger: schlaegt genau einmal auf und bleibt liegen, auch am Hang (rutschte frueher bergab und explodierte in jedem Schritt)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a'), t = w.targets.find((q) => q.type === 'jet');
    let best = null; // Stelle mit starkem Gefaelle suchen und den Jaeger hangabwaerts fallen lassen
    for (let x = -3000; x <= 3000; x += 100) for (let z = -3000; z <= 3000; z += 100) { if (Te.isWater(x, z)) continue;
      for (const a of [0, 1.57, 3.14, 4.71]) { const drop = Te.surfaceAt(x, z) - Te.surfaceAt(x + Math.cos(a) * 200, z + Math.sin(a) * 200); if (!Te.isWater(x + Math.cos(a) * 200, z + Math.sin(a) * 200) && (!best || drop > best.drop)) best = { x, z, a, drop }; } }
    t.alive = false; t.x = best.x; t.z = best.z; t.a = best.a; t.y = Te.surfaceAt(t.x, t.z) + 40; t.vy = 0;
    let booms = 0, rest = null, moved = 0;
    for (let i = 0; i < 60 * 12; i++) { W.step(w, { a: idle }, DT); booms += w.events.filter((e) => e.type === 'explosion').length; w.events.length = 0;
      if (t.down && !rest) rest = { x: t.x, z: t.z }; else if (rest) moved = Math.max(moved, Math.hypot(t.x - rest.x, t.z - rest.z)); }
    ok(best.drop > 15 && booms === 1 && t.down && moved === 0, 'Abgeschossener Jaeger schlaegt einmal auf und bleibt liegen (Gefaelle ' + best.drop.toFixed(0) + ' m, Explosionen ' + booms + ')');
  }
  { // Maus nach hinten: die Sidewinder erfasst ein Luftziel hinter dem Flugzeug in der freien Blickrichtung, kehrt im Bogen um und trifft; die Maverick bleibt im Schwenkbereich
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a'), t = w.targets.find((q) => W.TYPES[q.type].air);
    for (const q of w.targets) if (q !== t && (W.TYPES[q.type].air || q.speed !== undefined)) q.speed = 0;
    for (const q of w.targets) if (q.rs !== undefined) q.alive = false;
    t.speed = 0; airborne(p, t.x, (t.y || 0) + 60, t.z - 1500, 140, 0); p.weapon = 'aam';
    const rear = Object.assign({}, idle, { aim: { x: 0, y: -0.04, z: 1 } }), ahead = Object.assign({}, idle, { aim: { x: 0, y: 0, z: -1 } });
    W.step(w, { a: rear }, DT); const lockR = W.findLock(w, p, 'aam'), gnd = w.targets.find((q) => q.alive && !W.TYPES[q.type].air && !W.TYPES[q.type].civil);
    p.lastInput = ahead; const lockA = W.findLock(w, p, 'aam'); p.lastInput = rear;
    let turned = false;
    for (let i = 0; i < 60 * 20 && t.alive; i++) { W.step(w, { a: Object.assign({}, rear, { launch: i === 0 }) }, DT); const m = w.shots.find((s) => s.kind === 'missile'); if (m && m.vel.z > 50) turned = true; }
    ok(lockR === t && lockA !== t && turned && !t.alive && !!gnd, 'Sidewinder: Blick nach hinten erfasst das Luftziel, die Rakete kehrt um und trifft; Blick nach vorn erfasst es nicht');
  }
  { // Rueckblick: Sidewinder und Maverick erfassen Ziele hinter dem Flugzeug, starten nach vorn und drehen im Bogen um
    const shootBack = (type, pick, dist, h) => {
      const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a'), t = w.targets.find(pick);
      for (const q of w.targets) if (q !== t && (W.TYPES[q.type].air || q.speed !== undefined)) q.speed = 0;
      for (const q of w.targets) if (q.rs !== undefined) q.alive = false; // die Zuege fahren in der Naehe vorbei: hier nicht gefragt
      t.speed = 0; airborne(p, t.x, (t.y || 0) + h, t.z - dist, 140, 0); // Nase nach Norden, Ziel liegt suedlich = hinten
      p.weapon = type; const back = Object.assign({}, idle, { lookBack: true });
      W.step(w, { a: back }, DT); const lockB = W.findLock(w, p, type), lockF = (p.lastInput = idle, W.findLock(w, p, type));
      let turned = false;
      for (let i = 0; i < 60 * 30 && t.alive; i++) { W.step(w, { a: Object.assign({}, back, { launch: i === 0 }) }, DT);
        const m = w.shots.find((s) => s.kind === 'missile'); if (m && m.vel.z > 50) turned = true; }
      return { lockB: lockB === t, lockF: !!lockF, turned, hit: !t.alive };
    };
    const a = shootBack('aam', (q) => q.type === 'jet', 2500, 0), g = shootBack('agm', (q) => q.type === 'panzer', 3000, 500);
    ok(a.lockB && !a.lockF && a.turned && a.hit, `Rueckblick: Sidewinder erfasst Jaeger hinten, dreht um und trifft (${JSON.stringify(a)})`);
    ok(g.lockB && g.turned && g.hit, `Rueckblick: Maverick erfasst Panzer hinten, dreht um und trifft (${JSON.stringify(g)})`);
  }
  { // Zielhilfe: Gegner im Kreis (Nase 2,5 Grad daneben) wird mit der Kanone getroffen, ohne Zielhilfe nicht
    const run = (auto) => {
      const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a'), t = w.targets.find((q) => q.type === 'panzer');
      for (const q of w.targets) if (q.speed !== undefined) q.speed = 0;
      const c = { x: t.x, y: t.y + 2, z: t.z }; airborne(p, c.x, c.y + 120, c.z + 900, 140, 0);
      const d = M.norm(M.sub(c, p.ac.pos)), yaw = Math.atan2(-d.x, -d.z) + 0.045, pitch = Math.asin(d.y);
      p.ac.q = M.fromEuler(yaw, pitch, 0);
      const keep = W.AUTOAIM.cone; if (!auto) W.AUTOAIM.cone = 0;
      const hp0 = t.hp; for (let i = 0; i < 60 * 2; i++) { p.ac.q = M.fromEuler(yaw, pitch, 0); W.step(w, { a: Object.assign({}, idle, { fire: true }) }, DT); }
      W.AUTOAIM.cone = keep; return hp0 - t.hp;
    };
    const withA = run(true), without = run(false);
    ok(withA > 20 && without < 5, `Zielhilfe: Panzer 2,6 Grad neben der Nase – mit Zielhilfe ${withA.toFixed(0)} Schaden, ohne ${without.toFixed(0)}`);
  }
  { // Zwei Waffengruppen: B wirft die gewaehlte Bombe, M feuert die gewaehlte Rakete; N und Komma schalten getrennt
    const { w, p } = fresh(); airborne(p, 0, 900, 0, 140);
    const sel0 = p.bombW + '/' + p.misW;
    W.command(w, 'a', 'missile'); const mis1 = p.misW; W.command(w, 'a', 'weapon'); const bomb1 = p.bombW;
    const b0 = W.count(p, bomb1), m0 = W.count(p, mis1);
    for (let i = 0; i < 10; i++) W.step(w, { a: Object.assign({}, idle, { release: true }) }, DT); for (let i = 0; i < 60; i++) W.step(w, { a: idle }, DT);
    W.step(w, { a: Object.assign({}, idle, { launch: true }) }, DT);
    ok(sel0 === 'bomb/aam' && mis1 === 'agm' && bomb1 === 'carpet' && W.count(p, bomb1) < b0 && W.count(p, mis1) === m0 - 1,
      `Waffengruppen: Start ${sel0}, Komma -> ${mis1}, N -> ${bomb1}, B und M loesen je ihre Waffe aus`);
  }
  { // Mehrere Raketen nacheinander: jede nimmt ein anderes Ziel (schon verfolgte Ziele werden uebersprungen)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a'), tanks = w.targets.filter((q) => q.type === 'panzer');
    for (const q of w.targets) if (q.speed !== undefined) q.speed = 0;
    const c = tanks[0]; airborne(p, c.x + 200, c.y + 700, c.z + 3000, 130, -0.2); p.weapon = 'agm';
    const ids = [];
    for (let k = 0; k < 3; k++) { W.step(w, { a: Object.assign({}, idle, { launch: true }) }, DT); for (const e of w.events) if (e.type === 'launch' && e.target) ids.push(e.target); w.events.length = 0; for (let i = 0; i < 60; i++) W.step(w, { a: idle }, DT); w.events.length = 0; }
    ok(ids.length === 3 && new Set(ids).size === 3, `drei Mavericks nacheinander auf drei verschiedene Ziele (${ids.join(', ')})`);
  }
  { // Am Boden neu bewaffnen, reparieren und tanken (Soeldner: alles kostet)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { money: 500000 }));
    W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    p.hp = 40; p.fuel = 500; const m0 = p.money, can = W.canRearm(p);
    W.rearm(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { stations: ['aam', 'cluster', 'cluster', 'bomb', 'bomb', 'cluster', 'cluster', 'aam'] }));
    ok(can && W.count(p, 'cluster') === 4 && p.bombW === 'bomb' && p.hp === 100 && Math.abs(p.fuel - p.fuelMax) < 1 && p.money === m0,
      'Neubewaffnen am Boden: Streubomben geladen, repariert, vollgetankt, kostet nichts');
  }
  { // Neubewaffnen mit anderem Fahrzeug: Fahrzeug wechselt an Ort und Stelle
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT));
    W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    const x0 = p.ac.pos.x, z0 = p.ac.pos.z, f0 = M.rot(p.ac.q, { x: 0, y: 0, z: -1 }); p.hp = 60; p.fuel = p.fuelMax / 2;
    W.rearm(w, 'a', { craft: 'tank', gunType: 'tankgun', gunFull: true, fuel: 1, stations: ['none', 'none', 'rockets', 'aam', 'agm', 'none', 'none', 'none'] });
    const f1 = M.rot(p.ac.q, { x: 0, y: 0, z: -1 });
    for (let i = 0; i < 120; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true, drive: 0, steer: 0 } }, DT);
    ok(p.craft === 'tank' && p.ac.kind === 'tank' && p.gunType === 'tankgun' && Math.hypot(p.ac.pos.x - x0, p.ac.pos.z - z0) < 2 && M.dot(f0, f1) > 0.99 && p.hp === 100 && p.fuel > 0.99 * p.fuelMax && !p.ac.crashed && W.count(p, 'agm') === 3,
      `Neubewaffnen mit Fahrzeugwechsel: aus dem Jet wird der Panzer am selben Platz (Zustand ${p.hp} %, Tank ${Math.round(100 * p.fuel / p.fuelMax)} %)`);
  }
  { // Schubduese: zwei Duesen je 50 kN, Umschalt halten beschleunigt deutlich, Ladung reicht 10 s
    const run = (boost) => {
      const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { stations: ['none', 'boost', 'none', 'none', 'none', 'none', 'boost', 'none'] }));
      airborne(p, 0, 800, -2000, 140, 0);
      for (let i = 0; i < 60 * 6; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 1, boost } }, DT);
      return p;
    };
    const a = run(false), b = run(true), pct = Math.round(100 * b.boost / b.boostMax);
    ok(b.boostMax === W.BOOST.time && W.BOOST.time === 40 && M.len(b.ac.vel) > M.len(a.ac.vel) + 25 && pct === 85 && a.boost === 40,
      `Schubduese: 6 s Boost ${Math.round(M.len(a.ac.vel) * 3.6)} -> ${Math.round(M.len(b.ac.vel) * 3.6)} km/h, Ladung noch ${pct} %`);
  }
  { // Radarturm: steht er, feuert die Flak auf 1,2 km; ist er zerstoert, nicht mehr (Reichweite 1700 x 0,5)
    const run = (killRadar) => {
      const w = W.create({ seed: 7, difficulty: 'mittel' }), p = W.addPlayer(w, 'a', W.DEFAULT_LOADOUT);
      const f = w.targets.find((t) => t.type === 'flak');
      for (const t of w.targets) if (t !== f && t.type !== 'radar') { t.alive = false; t.hp = 0; }
      if (killRadar) for (const t of w.targets) if (t.type === 'radar') { t.alive = false; t.hp = 0; }
      let fired = 0;
      for (let i = 0; i < 60 * 15; i++) { // Spieler kreist in 1,2 km Abstand in 400 m Hoehe um die Flak
        const a = i / 60 * 0.12; p.ac.pos = { x: f.x + Math.cos(a) * 1200, y: f.y + 400, z: f.z + Math.sin(a) * 1200 }; p.ac.vel = { x: -Math.sin(a) * 144, y: 0, z: Math.cos(a) * 144 };
        p.ac.onGround = false; p.ac.gear = false; const n0 = w.shots.length; W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.7 } }, DT);
        fired += w.shots.filter((s) => s.kind === 'eround').length > 0 && w.shots.length > n0 ? 1 : 0;
      }
      return fired;
    };
    const up = run(false), down = run(true);
    ok(up > 10 && down === 0, `Radarturm steht: Flak feuert auf 1,26 km (${up} Schuesse); Radar zerstoert: schweigt (${down})`);
  }
  { // Raketen: aus 500 m schraeg auf drei Panzer, jede Rakete nimmt ein anderes Ziel und trifft
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', W.DEFAULT_LOADOUT);
    const tanks = w.targets.filter((t) => t.type === 'panzer' && t.alive).slice(0, 3);
    for (const t of w.targets) if (!tanks.includes(t)) { t.alive = false; t.hp = 0; }
    const c = tanks.reduce((a, t) => ({ x: a.x + t.x / 3, y: a.y + t.y / 3, z: a.z + t.z / 3 }), { x: 0, y: 0, z: 0 });
    p.ac.pos = { x: c.x, y: c.y + 260, z: c.z + 430 }; p.ac.onGround = false; p.ac.gear = false;
    const d = M.norm(M.sub(c, p.ac.pos)); p.ac.q = M.fromEuler(0, Math.asin(d.y), 0); p.ac.vel = M.mul(d, 120); p.misW = p.weapon = 'rockets';
    const n0 = W.count(p, 'rockets'), ids = [];
    for (let i = 0; i < 3; i++) { W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.5, launch: true } }, DT); for (let k = 0; k < 10; k++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 } }, DT); }
    for (const s of w.shots) if (s.kind === 'rocket') ids.push(s.target);
    for (let i = 0; i < 60 * 4; i++) { p.ac.vel = { x: 0, y: 0, z: 0 }; W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0 } }, DT); }
    const dead = tanks.filter((t) => !t.alive).length;
    ok(n0 - W.count(p, 'rockets') === 3 && new Set(ids).size === 3 && !ids.includes(null) && dead === 3, `Raketen: 3 Schuss auf 3 verschiedene Panzer, ${dead} zerstoert`);
  }
  { // Hubschrauber: hebt senkrecht ab, schwebt, fliegt vorwaerts, dreht auf der Stelle, landet neben der Bahn
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'heli', stations: ['none', 'none', 'rockets', 'agm', 'agm', 'rockets', 'none', 'none'], bay: 150 });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'h', L), ac = p.ac;
    const run = (s, inp) => { for (let i = 0; i < s * 60; i++) W.step(w, { h: Object.assign({ pitch: 0, roll: 0, yaw: 0, throttle: 0 }, inp) }, 1 / 60); };
    const agl = () => ac.pos.y - TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z);
    ok(W.bayMax('heli') === 50 && [['star', 200], ['freighter', 300], ['ship', 500], ['bus', 100], ['tank', 0], ['bike', 0]].every(([c, n]) => W.bayMax(c) === n) && W.allowed(1, 'heli').length === 1 && !W.allowed(3, 'heli').includes('abomb') && W.allowed(3, 'heli').includes('agm'), 'Hubschrauber: vier Stationen, keine Kernwaffen, Schacht fuer 50 Kleinbomben; Schachtgroessen je Fahrzeug');
    const z0 = ac.pos.z; run(8, { throttle: 0.85 });
    ok(agl() > 40 && Math.abs(ac.pos.z - z0) < 30 && !ac.crashed, `Hubschrauber steigt senkrecht: ${agl().toFixed(0)} m in 8 s`);
    run(20, { throttle: 0.8, pitch: -1 });
    ok(M.len(ac.vel) * 3.6 > 180 && !ac.crashed, `Hubschrauber vorwaerts: ${(M.len(ac.vel) * 3.6).toFixed(0)} km/h`);
    run(12, { throttle: 0.6, pitch: 0.5 }); const y0 = M.toEuler(ac.q).yaw; run(3, { throttle: 0.58, rudder: 1 });
    ok(Math.abs(M.toEuler(ac.q).yaw - y0) > 1, 'Hubschrauber dreht mit dem Seitenruder auf der Stelle');
    ac.pos.y = TF.Terrain.surfaceAt(ac.pos.x, ac.pos.z) + 25; ac.vel = { x: 0, y: 0, z: 0 }; ac.q = M.fromEuler(0, 0, 0);
    run(30, { throttle: 0.3 });
    ok(ac.onGround && !ac.crashed, 'Hubschrauber setzt mit wenig Schub sanft auf');
  }
  { // Hubschrauber: Knueppel vor = vorwaerts, loslassen = bremst bis zum Schweben, zurueck = rueckwaerts
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'heli', stations: ['none', 'none', 'rockets', 'agm', 'agm', 'rockets', 'none', 'none'] });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'h', L), ac = p.ac;
    const run = (s, inp) => { for (let i = 0; i < s * 60; i++) W.step(w, { h: Object.assign({ pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }, inp) }, 1 / 60); };
    const fwd = () => { const e = M.toEuler(ac.q); return (ac.vel.x * -Math.sin(e.yaw) + ac.vel.z * -Math.cos(e.yaw)) * 3.6; };
    run(10, { throttle: 0.9 }); run(20, { pitch: -1 }); const v1 = fwd(); run(15, {}); const v2 = fwd(); run(10, { pitch: 1 }); const v3 = fwd();
    ok(v1 > 150 && Math.abs(v2) < 5 && v3 < -30 && !ac.crashed, `Knueppel vor: ${v1.toFixed(0)} km/h; losgelassen nach 15 s: ${v2.toFixed(0)} km/h (Schweben); zurueck: ${v3.toFixed(0)} km/h`);
  }
  { // Hubschrauber: 50 % Schub haelt die Hoehe, 75 % steigt, 25 % sinkt
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'heli', stations: ['none', 'none', 'rockets', 'agm', 'agm', 'rockets', 'none', 'none'] });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'h', L), ac = p.ac;
    const run = (s, inp) => { for (let i = 0; i < s * 60; i++) W.step(w, { h: Object.assign({ pitch: 0, roll: 0, yaw: 0, throttle: 0 }, inp) }, 1 / 60); };
    run(15, { throttle: 0.8 }); const h0 = ac.pos.y; run(6, { throttle: 0.5 }); const hold = ac.pos.y - h0;
    run(4, { throttle: 0.75 }); const up = ac.vel.y; run(5, { throttle: 0.25 }); const down = ac.vel.y;
    ok(Math.abs(hold) < 15 && up > 7 && down < -7, `Schub 50 % haelt die Hoehe (${hold.toFixed(0)} m), 75 % steigt ${up.toFixed(1)} m/s, 25 % sinkt ${(-down).toFixed(1)} m/s`);
  }
  { // Railgun: Zielhilfe und Treffer bis 4 km, Kanone nur bis 1,8 km Zielhilfe
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'r', Object.assign({}, W.DEFAULT_LOADOUT, { gunType: 'railgun' }));
    const t = w.targets.find((q) => q.type === 'panzer'); for (const q of w.targets) if (q !== t && !W.TYPES[q.type].civil) { q.alive = false; q.hp = 0; }
    const ac = p.ac; ac.onGround = false; ac.gear = false; ac.pos = { x: t.x, y: t.y + 700, z: t.z + 3600 };
    const d = M.sub({ x: t.x, y: t.y + 1, z: t.z }, ac.pos); ac.q = M.fromEuler(Math.atan2(-d.x, -d.z), Math.asin(d.y / M.len(d)) + 0.02, 0); ac.vel = M.mul(M.rot(ac.q, { x: 0, y: 0, z: -1 }), 120);
    for (let i = 0; i < 90 && t.alive; i++) W.step(w, { r: { pitch: 0, roll: 0, yaw: 0, throttle: 0.5, fire: true } }, 1 / 60);
    ok(!t.alive, `Railgun trifft einen Panzer aus 3,7 km Abstand (Reichweite ${W.gunReach(W.GUNS.railgun)} m)`);
  }
  { // Hubschrauber: Schub ganz weg -> Rotor laeuft aus, freier Fall; Schub geben -> Rotor dreht hoch
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'heli', stations: ['none', 'none', 'rockets', 'agm', 'agm', 'rockets', 'none', 'none'] });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'h', L), ac = p.ac;
    const run = (s, inp) => { for (let i = 0; i < s * 60; i++) W.step(w, { h: Object.assign({ pitch: 0, roll: 0, yaw: 0, throttle: 0 }, inp) }, 1 / 60); };
    run(30, { throttle: 0.9 }); run(1, { throttle: 0.6 }); // erst hoch genug steigen
    run(5, { throttle: 0 }); const r5 = ac.rotor, vy = ac.vel.y;
    ok(r5 < 0.01 && vy < -25, `Schub weg: Rotor steht nach 5 s (${Math.round(r5 * 100)} %), freier Fall mit ${(-vy).toFixed(0)} m/s`);
    run(3, { throttle: 0.9 });
    ok(!ac.crashed && ac.rotor > 0.9 && ac.vel.y > vy, `Schub geben: Rotor wieder ${Math.round(ac.rotor * 100)} %, Fall gebremst`);
  }
  { // Raketen starten in Richtung der Nase, auch wenn Flugrichtung und Nase auseinanderliegen (Hubschrauber im Vorwaertsflug)
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'heli', stations: ['none', 'none', 'rockets', 'none', 'none', 'rockets', 'none', 'none'] });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'h', L), ac = p.ac;
    for (const q of w.targets) { q.alive = false; q.hp = 0; }
    ac.onGround = false; ac.rotor = 1; ac.pos.y += 300; ac.q = M.fromEuler(0, -0.4, 0); ac.vel = { x: 0, y: 0, z: -60 }; p.weapon = 'rockets'; p.misW = 'rockets';
    W.step(w, { h: { pitch: -1, roll: 0, yaw: 0, throttle: 0.7, launch: true } }, 1 / 60);
    const s = w.shots.find((q) => q.kind === 'rocket'), f = M.rot(ac.q, { x: 0, y: 0, z: -1 });
    ok(s && M.dot(M.norm(s.vel), f) > 0.99, `Rakete startet entlang der Nase (Abweichung ${s ? (Math.acos(Math.min(1, M.dot(M.norm(s.vel), f))) * 57.3).toFixed(1) : '?'} Grad)`);
  }
  { // Sternenjaeger: sechs Stationen, Schacht, kurzer Start, schnell
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'star', stations: ['none', 'none', 'agm', 'rockets', 'abomb', 'agm', 'none', 'none'], bay: 150 });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 's', L), ac = p.ac, z0 = ac.pos.z; let lift = null;
    ok(ac.kind === 'star' && p.bay === 150 && W.allowed(3, 'star').includes('fbomb') && W.allowed(6, 'star').includes('bomb') && !W.allowed(2, 'star').includes('bomb') && W.allowed(0, 'star').length === 1, 'Sternenjaeger: sechs Stationen (oben nur Raketen), Kernwaffen unten, Bombenschacht');
    for (let i = 0; i < 60 * 30; i++) { const tt = i / 60; W.step(w, { s: { pitch: tt > 3 && tt < 8 ? 0.35 : 0, roll: 0, yaw: 0, throttle: 1 } }, 1 / 60); if (lift === null && !ac.onGround) lift = z0 - ac.pos.z; }
    ok(lift !== null && lift < 250 && M.len(ac.vel) * 3.6 > 600 && !ac.crashed, `Sternenjaeger hebt nach ${Math.round(lift)} m ab, nach 30 s ${(M.len(ac.vel) * 3.6).toFixed(0)} km/h`);
  }
  { // Kampfpanzer: faehrt, dreht Turm, bleibt am Boden, Kanone trifft einen Panzer
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'tank', gunType: 'minigun', stations: W.DEFAULT_LOADOUT.stations.slice(), bay: 150 });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'k', L), ac = p.ac;
    ok(ac.kind === 'tank' && p.gunType === 'tankgun' && p.bay === 0 && W.allowed(3, 'tank').includes('aam') && !W.allowed(3, 'tank').includes('bomb') && W.allowed(5, 'tank').includes('boost') && W.allowed(1, 'tank').length === 1, 'Kampfpanzer: 120 mm, vier Slots fuer Raketen und Booster, keine Bomben, kein Schacht');
    const run = (s, inp) => { for (let i = 0; i < s * 60; i++) W.step(w, { k: Object.assign({ pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 0.2 }, inp) }, 1 / 60); };
    const z0 = ac.pos.z; run(8, { pitch: -1 });
    ok(ac.onGround && ac.speed * 3.6 > 60 && z0 - ac.pos.z > 80, `Panzer faehrt: ${(ac.speed * 3.6).toFixed(0)} km/h, ${Math.round(z0 - ac.pos.z)} m`);
    run(4, { pitch: 0 }); const t0 = ac.turret; run(2, { rudder: 1 });
    ok(ac.speed < 1 && Math.abs(ac.turret - t0) > 1.5, 'Panzer haelt an, Turm dreht mit A/D');
    // Schiessen: feindlicher Panzer 900 m vor dem Turm
    const t = w.targets.find((q) => q.type === 'panzer'); for (const q of w.targets) if (q !== t && !W.TYPES[q.type].civil) { q.alive = false; q.hp = 0; }
    t.speed = 0; delete t.s; const yaw = M.toEuler(ac.q).yaw; t.x = ac.pos.x - Math.sin(yaw) * 900; t.z = ac.pos.z - Math.cos(yaw) * 900; t.y = TF.Terrain.surfaceAt(t.x, t.z);
    for (let i = 0; i < 60 * 8 && t.alive; i++) W.step(w, { k: { pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 0.2, fire: true } }, 1 / 60);
    ok(!t.alive && !ac.crashed, `120 mm trifft einen Panzer in 900 m (Munition ${p.gun}/40)`);
  }
  { // Tolerante Landung: 7 m/s Sinken und 30 Grad Querlage auf der Bahn gehen gut; danach Radbremse aus 200 km/h
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'l'), ac = p.ac, A = TF.Terrain.AIRFIELD;
    ac.onGround = false; ac.gear = true; ac.pos = { x: A.x, y: A.elev + F.P.gearHeight + 0.3, z: A.z + 200 };
    ac.q = M.fromEuler(0, 0.1, 0.5); ac.vel = { x: 0, y: -7, z: -58 }; ac.throttle = 0;
    for (let i = 0; i < 30; i++) W.step(w, { l: { pitch: 0, roll: 0, yaw: 0, throttle: 0 } }, 1 / 60);
    ok(ac.onGround && !ac.crashed && ac.vel.y >= 0, 'Landung mit 7 m/s Sinken und 29 Grad Querlage: kein Absturz, kein Hochspringen');
    let t = 0; ac.vel = { x: 0, y: 0, z: -56 };
    while (M.len(ac.vel) > 0.5 && t < 20) { W.step(w, { l: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, 1 / 60); t += 1 / 60; }
    ok(t < 7 && !ac.crashed, `Radbremse: aus 200 km/h Stillstand in ${t.toFixed(1)} s`);
  }
  { // Luftbremse: in 5 s deutlich langsamer als ohne
    const fly = (brake) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'b'), ac = p.ac;
      ac.onGround = false; ac.gear = false; ac.pos.y += 900; ac.q = M.fromEuler(0, 0.04, 0); ac.vel = { x: 0, y: 0, z: -140 };
      for (let i = 0; i < 300; i++) W.step(w, { b: { pitch: 0, roll: 0, yaw: 0, throttle: 0, airbrake: brake } }, 1 / 60);
      return M.len(ac.vel) * 3.6; };
    const a = fly(false), b = fly(true);
    ok(a - b > 70, `Luftbremse: nach 5 s ${b.toFixed(0)} statt ${a.toFixed(0)} km/h`);
  }
  { // Schlachtkreuzer: schwebt, faehrt, dreht; Tuerme schiessen selbst einen Panzer ab; Granate des Panzers explodiert
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'ship', stations: W.DEFAULT_LOADOUT.stations.map(() => 'none') });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'c', L), ac = p.ac;
    const run = (s, inp) => { for (let i = 0; i < s * 60; i++) W.step(w, { c: Object.assign({ pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 0.5 }, inp) }, 1 / 60); };
    const y0 = ac.pos.y; run(10, { throttle: 1 }); const climb = ac.pos.y - y0;
    const z0 = ac.pos.z; run(20, { pitch: -1, throttle: 0.5 }); const v = ac.speed * 3.6;
    const yaw0 = M.toEuler(ac.q).yaw; run(10, { pitch: -1, roll: 1 });
    ok(climb > 60 && v > 120 && Math.abs(M.toEuler(ac.q).yaw - yaw0) > 0.5 && !ac.crashed, `Schlachtkreuzer: steigt ${climb.toFixed(0)} m in 10 s, ${v.toFixed(0)} km/h, dreht`);
    const t = w.targets.find((q) => q.type === 'panzer'); for (const q of w.targets) if (q !== t && !W.TYPES[q.type].civil) { q.alive = false; q.hp = 0; }
    t.speed = 0; delete t.s; t.x = ac.pos.x + 900; t.z = ac.pos.z; t.y = TF.Terrain.surfaceAt(t.x, t.z);
    run(10, { pitch: 0 });
    ok(!t.alive, 'Geschuetztuerme treffen selbst einen Panzer in 900 m seitlich');
  }
  { // Steil und langsam: Druecken bringt die Nase zuegig herunter
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'n'), ac = p.ac;
    ac.onGround = false; ac.gear = false; ac.pos.y += 1500; ac.q = M.fromEuler(0, 1.1, 0); ac.vel = M.rot(ac.q, { x: 0, y: 0, z: -45 }); ac.throttle = 1;
    let t = 0; while (M.toEuler(ac.q).pitch > 0 && t < 10) { W.step(w, { n: { pitch: -1, roll: 0, yaw: 0, throttle: 1 } }, 1 / 60); t += 1 / 60; }
    ok(t < 1.5, `Nase aus 63 Grad Steigflug bei 160 km/h in ${t.toFixed(1)} s waagerecht`);
  }
  { // Panzer: Sidewinder vom Turmdach trifft einen Hubschrauber
    const L = Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'tank', gunType: 'tankgun', stations: ['none', 'none', 'none', 'aam', 'none', 'none', 'none', 'none'] });
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 't', L), ac = p.ac;
    const h = w.targets.find((q) => q.type === 'heli'); for (const q of w.targets) if (W.TYPES[q.type].air && q !== h) { q.alive = false; q.hp = 0; }
    const f = M.rot(ac.q, { x: 0, y: 0, z: -1 }); h.x = ac.pos.x + f.x * 1500; h.z = ac.pos.z + f.z * 1500; h.y = ac.pos.y + 150; h.speed = 0; delete h.s; h.orbit = null;
    p.misW = 'aam'; let t = 0;
    for (let i = 0; i < 60 * 12 && h.alive; i++) { W.step(w, { t: { pitch: 0, roll: 0, yaw: 0, throttle: 0.6, launch: i < 3 } }, 1 / 60); t = i / 60; }
    ok(!h.alive && W.count(p, 'aam') === 3, `Panzer: Sidewinder vom Turmdach trifft Hubschrauber in 1,5 km (${t.toFixed(1)} s)`);
  }
  { // Strahllaser: Dauerstrahl mit 1000 Energie, trifft ohne Flugzeit
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { gunType: 'laser' }));
    const t2 = w.targets.find((q) => q.type === 'panzer'); t2.speed = 0;
    const d = 900, h = 220; p.ac.pos = { x: t2.x, y: t2.y + h, z: t2.z + d }; p.ac.q = M.fromEuler(0, -Math.atan2(h - 6, d), 0);
    p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), 130); p.ac.onGround = false; p.ac.gear = false;
    let secs = 0; for (let i = 0; i < 60 * 4 && t2.alive; i++, secs += DT) { W.step(w, { a: Object.assign({}, idle, { fire: true }) }, DT); }
    ok(p.gunType === 'laser' && !t2.alive && p.gun < 1000 && p.gun > 700 && !w.shots.some((s) => s.kind === 'round'), `Strahllaser: Panzer nach ${secs.toFixed(1)} s, Energie ${p.gun.toFixed(0)} von 1000 (reicht ${(1000 / W.GUNS.laser.drain).toFixed(1)} s)`);
    ok(W.GUNS.dlaser.full === 1000, 'Doppellaser: 1000 Schuss');
  }
  { // Motorrad: faehrt am Boden, sehr schnell, legt sich in die Kurve; Raketen links und rechts, Booster hinten
    const ride = (stations, secs, inp) => {
      const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'bike', stations }));
      for (let i = 0; i < 60 * secs; i++) W.step(w, { a: inp(i / 60) }, DT);
      return p;
    };
    const none = ['none', 'none', 'none', 'none', 'none', 'none', 'none', 'none'], go = { pitch: -1, roll: 0, yaw: 0, throttle: 1 };
    const a = ride(none, 12, () => go), b = ride(['none', 'boost', 'none', 'none', 'none', 'none', 'none', 'none'], 8, () => Object.assign({ boost: true }, go));
    const c = ride(none, 8, (t) => Object.assign({}, go, { roll: t > 5 ? 1 : 0 }));
    ok(a.craft === 'bike' && a.ac.onGround && !a.ac.crashed && a.ac.speed > 65 && a.ac.speed < 75 && b.ac.speed > a.ac.speed + 30,
      `Motorrad: ${Math.round(a.ac.speed * 3.6)} km/h, mit Booster ${Math.round(b.ac.speed * 3.6)} km/h`);
    ok(c.ac.lean < -0.5 && Math.abs(c.ac.hullYaw) > 0.3, `Motorrad legt sich in die Kurve (Schraeglage ${Math.round(-c.ac.lean * 57.3)} Grad)`);
    const slots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => W.allowed(i, 'bike'));
    ok(slots[3].includes('rockets') && slots[4].includes('agm') && !slots[3].includes('bomb') && String(slots[1]) === 'none,boost' && slots.filter((x) => x.length > 1).length === 3 && W.noBay('bike') && W.gunFor('bike', 'railgun') === 'railgun',
      'Motorrad: Raketen links und rechts, Booster hinten, Hauptwaffe frei waehlbar, kein Bombenschacht');
    ok(Object.keys(W.CRAFT).every((k) => F.KINDS[k] && W.CRAFT[k].x.length === 8 && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => W.allowed(i, k)[0] === 'none') && W.CRAFT[k].demo.every((t, i) => W.allowed(i, k).includes(t))),
      'Fahrzeugregister: jedes Fahrzeug hat Fahrmodell, 8 Stationen und eine zulaessige Probebeladung');
  }
  { // Raketenbus: fliegt mit dem Flugzeugmodell, hebt beladen ab, traeger als der Jet
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'bus', stations: W.CRAFT.bus.demo.slice() }));
    let off = 0;
    for (let i = 0; i < 60 * 40 && !p.ac.crashed; i++) { const ac = p.ac;
      W.step(w, { a: { pitch: ac.onGround ? (ac.speed > 69 ? 0.6 : 0) : ac.pos.y < 400 ? 0.15 : 0, roll: 0, yaw: 0, throttle: 1 } }, DT);
      if (!off && !ac.onGround) off = ac.speed; }
    ok(p.craft === 'bus' && !p.ac.crashed && off > 60 && off < 80 && p.ac.pos.y > 300 && p.ac.speed > 110 && F.V.rollRate < F.P.rollRate && W.energyOf('bus') === 250,
      `Raketenbus: hebt bei ${Math.round(off * 3.6)} km/h ab, nach 40 s ${Math.round(p.ac.speed * 3.6)} km/h in ${Math.round(p.ac.pos.y)} m`);
    ok(W.allowed(1, 'bus').includes('boost') && !W.allowed(1, 'bus').includes('bomb') && W.allowed(3, 'bus').includes('fbomb') && !W.noBay('bus'), 'Raketenbus: Dach traegt Lenkwaffen oder Booster, Fluegel alles, Bombenschacht vorhanden');
  }
  { // Sternenfrachter: schwer, aber schnell; hebt frueh ab, Zwillingskanonen, sechs Stationen
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'freighter', stations: W.CRAFT.freighter.demo.slice() }));
    let off = 0; const gun0 = p.gun;
    for (let i = 0; i < 60 * 25 && !p.ac.crashed; i++) { const ac = p.ac;
      W.step(w, { a: { pitch: ac.onGround ? (ac.speed > 47 ? 0.6 : 0) : ac.pos.y < 300 ? 0.12 : 0, roll: 0, yaw: 0, throttle: 1, fire: i > 60 * 24 } }, DT);
      if (!off && !ac.onGround) off = ac.speed; }
    ok(p.craft === 'freighter' && !p.ac.crashed && off > 45 && off < 62 && p.ac.speed > 125 && W.energyOf('freighter') === 400 && p.gun < gun0,
      `Sternenfrachter: hebt bei ${Math.round(off * 3.6)} km/h ab, nach 25 s ${Math.round(p.ac.speed * 3.6)} km/h; Zwillingskanonen feuern`);
  }
  { // Steuerklassen am PC: die Maus gibt die Blickrichtung vor (aim), WASD faehrt, E/Q steigt und sinkt
    const deg = 57.3, mk = (craft) => { const w = W.create({ seed: 7, difficulty: 'aus' }); return { w, p: W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft, stations: W.CRAFT[craft].demo.slice(), gunType: W.gunFor(craft, 'minigun') })) }; };
    const keys = (raw, thr) => ({ pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: thr || 0, raw: Object.assign({ ws: 0, ad: 0, qe: 0, pg: 0 }, raw) });
    const run = (w, p, aim, raw, secs, thr) => { for (let i = 0; i < 60 * secs && !p.ac.crashed; i++) W.step(w, { a: W.control(p, keys(raw, thr), aim) }, DT); };
    ok(Object.keys(W.CRAFT).every((k) => W.CONTROLS[W.CRAFT[k].cls]) && ['jet', 'star', 'bus', 'freighter'].every((k) => W.CRAFT[k].cls === 'plane') && W.CRAFT.heli.cls === 'hover' && W.CRAFT.ship.cls === 'hover' && W.CRAFT.tank.cls === 'ground' && W.CRAFT.bike.cls === 'ground',
      'Steuerklassen: Flugzeuge (plane), Schweber (hover), Bodenfahrzeuge (ground)');
    const planes = ['jet', 'star', 'bus', 'freighter'].map((c) => { const { w, p } = mk(c), ac = p.ac;
      ac.pos = { x: 0, y: 1200, z: 0 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -150 }; ac.onGround = false; ac.gear = false;
      run(w, p, { yaw: -90 / deg, pitch: 10 / deg }, {}, 15, 1); const e = M.toEuler(ac.q);
      return { c, ok: !ac.crashed && Math.abs(e.yaw * deg + 90) < 3 && Math.abs(e.pitch * deg - 10) < 4 && Math.abs(e.roll * deg) < 8 && ac.throttle === 1 }; });
    ok(planes.every((q) => q.ok), 'Flugzeuge fliegen dorthin, wohin man schaut (90 Grad rechts, 10 Grad hoch, nach 15 s ausgerichtet); Schub bleibt stehen' + planes.filter((q) => !q.ok).map((q) => ' ' + q.c).join(''));
    { const { w, p } = mk('jet'), aim = { yaw: 0, pitch: 0 };
      for (let i = 0; i < 60 * 30 && !p.ac.crashed; i++) { if (p.ac.speed * 3.6 > 225) aim.pitch = 12 / deg; W.step(w, { a: W.control(p, keys({}, 1), aim) }, DT); }
      ok(!p.ac.crashed && !p.ac.onGround && p.ac.pos.y - A.elev > 50, `Start mit der Maus: hochschauen hebt ab (${Math.round(p.ac.pos.y - A.elev)} m nach 30 s)`); }
    { const { w, p } = mk('heli'), aim = { yaw: 0, pitch: 0 }, g0 = p.ac.pos.y;
      run(w, p, aim, { qe: 1 }, 6); const up = p.ac.pos.y - g0; run(w, p, aim, {}, 6); const hold = p.ac.pos.y - g0, vy = p.ac.vel.y;
      run(w, p, aim, { ws: 1 }, 8); const fwd = p.ac.speed; run(w, p, aim, {}, 8); const rest = Math.hypot(p.ac.vel.x, p.ac.vel.z);
      aim.yaw = 90 / deg; run(w, p, aim, {}, 4);
      ok(up > 20 && Math.abs(vy) < 0.3 && hold > up && Math.abs(p.ac.pos.y - g0 - hold) < 3 && fwd > 20 && rest < 4 && Math.abs(M.toEuler(p.ac.q).yaw * deg - 90) < 4,
        `Hubschrauber: E steigt (${Math.round(up)} m), losgelassen haelt er die Hoehe, W fliegt vor (${Math.round(fwd * 3.6)} km/h), losgelassen schwebt er, Nase dreht zum Blick`); }
    { const { w, p } = mk('ship'), aim = { yaw: 1, pitch: 0 }, g0 = p.ac.pos.y;
      run(w, p, aim, { qe: 1 }, 8); run(w, p, aim, {}, 8); const h = p.ac.pos.y - g0, vy = p.ac.vel.y; run(w, p, aim, { ws: 1 }, 10); const v = p.ac.speed; run(w, p, aim, {}, 20); const yaw0 = p.ac.shipYaw; run(w, p, aim, { ad: 1 }, 4);
      ok(h > 100 && Math.abs(vy) < 0.3 && v > 40 && p.ac.speed < 2 && Math.abs(yaw0) < 0.01 && p.ac.shipYaw < -0.3,
        `Schlachtkreuzer: E/Q Hoehe (${Math.round(h)} m, haelt), W faehrt (${Math.round(v * 3.6)} km/h), losgelassen steht er; der Blick dreht ihn nicht, A/D schon`); }
    { const { w, p } = mk('tank'), aim = { yaw: 60 / deg, pitch: 8 / deg };
      run(w, p, aim, { ws: 1 }, 6); const v = p.ac.speed; run(w, p, aim, {}, 6);
      const err = Math.acos(Math.min(1, M.dot(W.aimDir(p), W.aimVec(aim)))) * deg;
      ok(v > 15 && p.ac.speed < 0.5 && err < 3 && Math.abs(p.ac.hullYaw) < 0.05, `Panzer: W faehrt (${Math.round(v * 3.6)} km/h), losgelassen steht er; Turm und Rohr folgen dem Blick (Fehler ${err.toFixed(1)} Grad)`); }
    { const { w, p } = mk('bike'), aim = { yaw: 20 / deg, pitch: 2 / deg };
      run(w, p, aim, { ws: 1 }, 6); const v = p.ac.speed; run(w, p, aim, {}, 6);
      const d = W.aimDir(p), a = W.aimVec(aim); aim.yaw = 2; W.control(p, keys({}), aim); p.lastInput = keys({}); p.lastInput.aim = W.aimVec(aim);
      const far = Math.acos(M.clamp(M.dot(W.aimDir(p), M.rot(p.ac.q, { x: 0, y: 0, z: -1 })), -1, 1));
      ok(v > 55 && p.ac.speed < v - 15 && p.ac.speed > 5 && M.dot(d, a) > 0.9999 && Math.abs(far - W.CRAFT.bike.gimbal) < 0.01,
        `Motorrad: losgelassen wird es langsamer (${Math.round(v * 3.6)} -> ${Math.round(p.ac.speed * 3.6)} km/h); Waffe folgt dem Blick bis ${Math.round(W.CRAFT.bike.gimbal * deg)} Grad`); }
    { // Hauptwaffe schiesst dorthin, wohin man schaut
      const { w, p } = mk('heli'), ac = p.ac; ac.pos = { x: 0, y: 900, z: 0 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: 0 }; ac.onGround = false;
      const aim = { yaw: -30 / deg, pitch: -15 / deg }, inp = W.control(p, keys({}), aim); inp.fire = true; inp.rudder = 0; inp.yaw = 0;
      W.step(w, { a: inp }, DT); const s = w.shots.find((q) => q.kind === 'round' && q.owner === 'a');
      ok(s && M.dot(M.norm(s.vel), W.aimVec(aim)) > 0.999, 'Hubschrauber: die Bordwaffe schiesst in die Blickrichtung, nicht entlang der Nase'); }
  }
  { // Grosszuegige Landung: Fahrwerk draussen und nicht zu schnell = heil unten, kein Hochspringen; zu schnell = Absturz
    const land = (craft, v, sink, roll, pull, x) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft })), ac = p.ac, P = F.of(craft);
      ac.pos = { x: x === undefined ? A.x : x, y: Te.surfaceAt(x === undefined ? A.x : x, A.z) + P.gearHeight + 4, z: A.z + 300 }; ac.q = M.fromEuler(0, 0.05, roll); ac.vel = { x: 0, y: -sink, z: -v }; ac.onGround = false; ac.gear = true;
      let up = 0; for (let i = 0; i < 60 * 4 && !ac.crashed; i++) { W.step(w, { a: { pitch: up ? 0 : pull, roll: 0, yaw: 0, throttle: 0 } }, DT); if (ac.onGround) up = up || 1; else if (up) up = 2; }
      return { ac, bounced: up === 2 }; };
    const hard = land('jet', 70, 18, 0.6, 0.4), fast = land('jet', 95, 8, 0, 0), bus = land('bus', 75, 15, -0.5, 0.4), fr = land('freighter', 95, 12, 0.3, 0.4);
    ok(hard.ac.onGround && !hard.ac.crashed && !hard.bounced && Math.abs(M.toEuler(hard.ac.q).roll) < 0.05, 'Landung grosszuegig: 250 km/h, 18 m/s Sinken, 34 Grad Querlage, voll gezogen: steht heil auf den Raedern und springt nicht hoch');
    ok(fast.ac.crashed === 'Landed too fast' && F.P.landMax === 85, 'Landung zu schnell (342 km/h): Absturz');
    ok(bus.ac.onGround && !bus.ac.crashed && fr.ac.onGround && !fr.ac.crashed && !fr.bounced, 'Raketenbus und Sternenfrachter landen ebenso grosszuegig');
  }
  { // Schlachtkreuzer: Geschuetze auf der Blickseite folgen der Maus und feuern mit der Feuertaste, die anderen zielen selbst
    const cnt = (ax, ay, az) => W.SHIP_TURRETS.filter((tu) => W.turretBears(tu, M.norm({ x: ax, y: ay, z: az }))).length;
    ok(cnt(0, 0, -1) === 4 && cnt(0, 0, 1) === 4 && cnt(1, 0, 0) === 6 && cnt(-1, 0, 0) === 6 && cnt(1, -0.5, 0) === 3 && cnt(0.7, 0, -0.75) === 8,
      'Schlachtkreuzer: nach vorn 4 Geschuetze, nach hinten 4, zur Seite 6 (schraeg nach unten 3), schraeg voraus 8');
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'ship', stations: W.CRAFT.ship.demo.slice() })), ac = p.ac;
    for (const t of w.targets) t.alive = false; // keine Gegner: selbst zielende Geschuetze bleiben still
    ac.pos = { x: 0, y: 900, z: 0 }; ac.q = M.fromEuler(0, 0, 0); ac.onGround = false;
    const aim = { yaw: -Math.PI / 2, pitch: 0 }, key = (fire) => { const i = W.control(p, { pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 0, raw: { ws: 0, ad: 0, qe: 0, pg: 0 } }, aim); i.fire = fire; return i; };
    for (let i = 0; i < 30; i++) W.step(w, { a: key(false) }, DT); const quiet = w.shots.filter((s) => s.kind === 'round').length;
    p.gun = 0; // Buggeschuetz leer: es zaehlen nur die Geschuetztuerme
    for (let i = 0; i < 30; i++) W.step(w, { a: key(true) }, DT);
    const rounds = w.shots.filter((s) => s.kind === 'round' && Math.abs(s.pos.x) > 5), right = rounds.filter((s) => M.dot(M.norm(M.sub(s.vel, ac.vel)), W.aimVec(aim)) > 0.97);
    ok(quiet === 0 && p.turretsOnAim === 6 && right.length >= 6 && right.length === rounds.length, `Schlachtkreuzer: Blick nach rechts, Feuertaste: ${right.length} Schuesse der sechs Seitengeschuetze in die Blickrichtung, ohne Taste keiner`);
  }
  { // Skills: Grundwerte in Stufen und Faehigkeiten
    const mk = (skills, craft, extra) => { const w = W.create({ seed: 7, difficulty: 'mittel' }); return { w, p: W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: craft || 'jet', skills }, extra)) }; };
    const base = mk({}).p, up = mk({ ammo: 10, fuel: 4, booster: 5, speed: 10 }, 'jet', { stations: ['none', 'boost', 'none', 'none', 'none', 'none', 'none', 'none'] }).p;
    ok(up.gun === base.gun * 1.5 && up.bay === Math.round(base.bay * 1.5) && Math.abs(up.fuelMax - F.P.fuelMax * 1.2) < 1e-6 && up.fuel === up.fuelMax && up.boostMax === W.BOOST.time * 1.5 && up.ac.spdK === 1.3,
      `Skills: +50 % Munition (${base.gun} -> ${up.gun}), +20 % Treibstoff, +50 % Booster, Tempo x1,3`);
    ok(W.skillCost('speed', 4) === 4 * W.SKILLS.speed.cost && W.skillSpent({ speed: 2, autoaim: 1 }) === 3 * W.SKILLS.speed.cost + W.SKILLS.autoaim.cost && W.skillLevel({ speed: 99 }, 'speed') === 10 && W.skillLevel({ autoaim: 5 }, 'autoaim') === 1,
      'Skills: Preis steigt je Stufe, Stufen sind begrenzt');
    const top = (sk) => { const { w, p } = mk(sk, 'bike'); for (let i = 0; i < 60 * 15; i++) W.step(w, { a: { pitch: -1, roll: 0, yaw: 0, throttle: 1 } }, DT); return p.ac.speed; };
    const v0 = top({}), v1 = top({ speed: 10 });
    ok(Math.abs(v1 / v0 - 1.3) < 0.01, `Skill Tempo: Motorrad ${Math.round(v0 * 3.6)} -> ${Math.round(v1 * 3.6)} km/h (+30 %)`);
    const shoot = (sk) => { const { w, p } = mk(sk); p.ac.pos = { x: 0, y: 900, z: 0 }; p.ac.onGround = false; p.ac.vel = { x: 0, y: 0, z: -120 };
      w.shots.push({ id: w.nextId++, kind: 'eround', owner: 0, dmg: 20, life: 1, pos: { x: 0, y: 900, z: -3 }, vel: { x: 0, y: 0, z: 0 } }); W.step(w, { a: idle }, DT); return p; };
    const h0 = shoot({}).hp, h1 = shoot({ armor: 10 }).hp;
    ok(h0 < 100 && Math.abs((100 - h0) / (100 - h1) - 1.5) < 0.01, `Skill Panzerung: derselbe Treffer kostet ${(100 - h0).toFixed(1)} statt mit Stufe 10 nur ${(100 - h1).toFixed(1)} Punkte`);
    { const { w, p } = mk({ regen: 10 }); for (const t of w.targets) t.alive = false; p.hp = 50; for (let i = 0; i < 600; i++) W.step(w, { a: idle }, DT); ok(Math.abs(p.hp - 60) < 0.2, `Skill Selbstreparatur Stufe 10: 10 % in 10 s (${p.hp.toFixed(1)} %)`); }
    { const { w, p } = mk({ rescue: 1 }); p.ac.pos = { x: 0, y: 900, z: 0 }; p.ac.onGround = false; p.ac.vel = { x: 0, y: 0, z: -120 }; p.hp = 3;
      const hit = () => { w.shots.push({ id: w.nextId++, kind: 'eround', owner: 0, dmg: 50, life: 1, pos: Object.assign({}, p.ac.pos), vel: { x: 0, y: 0, z: 0 } }); W.step(w, { a: idle }, DT); };
      hit(); const first = p.hp; p.hp = 3; hit(); ok(first === 50 && p.hp === 0, 'Skill Notreparatur: faengt den Abschuss einmal je Einsatz ab (50 %), beim zweiten Mal nicht mehr'); }
    { // Auto-Aim und Auto-Fire: Gegner knapp neben der Nase
      const setup = (sk) => { const { w, p } = mk(sk), t2 = w.targets.find((q) => q.type === 'panzer'); t2.speed = 0; for (const t of w.targets) if (t !== t2) t.alive = false;
        const d = 900, h = 220; p.ac.pos = { x: t2.x + 40, y: t2.y + h, z: t2.z + d }; p.ac.q = M.fromEuler(0, -Math.atan2(h - 2, d), 0); p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), 100); p.ac.onGround = false; p.ac.gear = false;
        return { w, p, t2 }; };
      const fireAt = (sk, fire) => { const { w, p, t2 } = setup(sk), g0 = p.gun; let near = 0;
        for (let i = 0; i < 20; i++) W.step(w, { a: Object.assign({}, idle, { fire }) }, DT);
        for (const s of w.shots) if (s.kind === 'round') { const to = M.norm(M.sub({ x: t2.x, y: t2.y + 2, z: t2.z }, s.pos)); if (M.dot(M.norm(s.vel), to) > 0.9995) near++; }
        return { used: g0 - p.gun, near }; };
      const plain = fireAt({}, true), aa = fireAt({ autoaim: 1 }, true), af = fireAt({ autofire: 1 }, false), both = fireAt({ autoaim: 1, autofire: 1 }, false), none = fireAt({ autoaim: 1 }, false);
      ok(plain.used > 0 && plain.near === 0 && aa.near > 0, 'Skill Auto-Aim: ohne Skill geht der Schuss geradeaus vorbei, mit Skill aufs Ziel');
      ok(none.used === 0 && af.used === 0 && both.used > 0 && both.near > 0, 'Skill Auto-Fire: schiesst von selbst, sobald ein Gegner unter dem Zielkreuz liegt (mit Auto-Aim genuegt der Zielkreis)');
      const { w, p, t2 } = setup({ autofire: 1 }); p.ac.pos.x = t2.x; for (let i = 0; i < 10; i++) W.step(w, { a: idle }, DT);
      ok(w.shots.some((s) => s.kind === 'round'), 'Skill Auto-Fire allein: feuert, wenn die Nase genau auf dem Gegner liegt'); }
    { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { skills: { bounty: 10 }, money: 100000 })), t2 = w.targets.find((q) => q.type === 'panzer'), m0 = p.money;
      W.damageTarget(w, t2, 1e6, 'a'); ok(!t2.alive && p.money - m0 === Math.round(W.MONEY.reward.panzer * 1.5), `Skill Verhandler: +50 % Praemie (${p.money - m0} statt ${W.MONEY.reward.panzer})`); }
  }
  { // Anzeigen je Steuerklasse
    const hu = (c) => W.hudOf(c), has = (c, k) => hu(c).gauges.includes(k);
    ok(has('jet', 'alt') && has('jet', 'vario') && has('jet', 'lever') && hu('jet').warn.includes('stall'), 'Anzeigen Flugzeug: Schubhebel, Hoehe, Steigen, Stall-Warnung');
    ok(has('heli', 'alt') && has('ship', 'vario') && !has('heli', 'lever') && !hu('ship').warn.includes('stall') && !hu('heli').marks.includes('gload'), 'Anzeigen Schweber: Hoehe und Steigen, kein Schubhebel, keine Stall-Warnung');
    ok(['tank', 'bike'].every((c) => !has(c, 'alt') && !has(c, 'vario') && !has(c, 'lever') && has(c, 'speed') && has(c, 'fuel') && !hu(c).warn.length && !hu(c).bombs && hu(c).missiles), 'Anzeigen Boden: nur Fahrt, Zustand, Treibstoff; kein Bombenfeld');
    ok(Object.keys(W.CRAFT).every((c) => { const p = TF.Flight.of(c), top = (p.speedMax || 0) * 3.6; return hu(c).speed.max >= top && has(c, 'hp'); }) && hu('heli').bombs && hu('tank').speed.max === 100, 'Anzeigen: Fahrtmesser-Skala reicht je Fahrzeug bis zur Hoechstfahrt');
  }
  { // Startlauf: Zeit bis zum Abheben je Beladung
    const L = (craft, st, extra) => Object.assign({}, W.DEFAULT_LOADOUT, { craft, stations: st || W.CRAFT[craft].demo.slice(), fuel: 1 }, extra);
    const full = W.takeoff(L('jet')), light = W.takeoff(L('jet', Array(8).fill('none'), { bay: 0, fuel: 0.5 }));
    ok(full && light && light.time < full.time - 3 && light.speed < full.speed && full.time > 8 && full.time < 30, `Startlauf Jet: beladen ${full.time.toFixed(1)} s bis ${Math.round(full.speed * 3.6)} km/h (${Math.round(full.dist)} m), leer ${light.time.toFixed(1)} s`);
    ok(W.takeoff(L('heli')) === null && W.takeoff(L('tank')) === null && W.takeoff(L('bus')).time > 5, 'Startlauf: nur Flugzeuge haben einen (Hubschrauber und Panzer nicht)');
  }
  { // Panzer am Hang: Wanne neigt sich zur Talseite (quer) und hangauf/-ab (laengs)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'tank', stations: W.DEFAULT_LOADOUT.stations.map(() => 'none'), bay: 0 }));
    let b = null; for (let x = -3000; x < 3000; x += 97) for (let z = -3000; z < 3000; z += 89) { if (Te.isWater(x, z)) continue; const gx = (Te.heightAt(x + 5, z) - Te.heightAt(x - 5, z)) / 10, gz = (Te.heightAt(x, z + 5) - Te.heightAt(x, z - 5)) / 10, sl = Math.hypot(gx, gz); if (sl < 0.5 && (!b || sl > b.sl)) b = { x, z, sl, gx, gz }; }
    const tilt = (yaw) => { const ac = p.ac; ac.pos.x = b.x; ac.pos.z = b.z; ac.hullYaw = yaw; ac.turret = 0; ac.spd = 0; W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0 } }, DT);
      const hr = { x: Math.cos(yaw), z: -Math.sin(yaw) }, hf = { x: -Math.sin(yaw), z: -Math.cos(yaw) }, at = (d, k) => Te.heightAt(ac.pos.x + d.x * k, ac.pos.z + d.z * k);
      return { side: (at(hr, 5) - at(hr, -5)) * M.rot(ac.hull, { x: 1, y: 0, z: 0 }).y, len: (at(hf, 5) - at(hf, -5)) * M.rot(ac.hull, { x: 0, y: 0, z: -1 }).y }; };
    const across = tilt(Math.atan2(b.gz, -b.gx)), along = tilt(Math.atan2(b.gx, b.gz));
    ok(across.side > 0.5 && along.len > 0.5, 'Panzer am Hang: die Wanne neigt sich mit dem Gelaende (quer zur Talseite, laengs hangab)');
  }
  { // Leere Rakete bleibt auch nach Mitteltaste hin und zurueck gewaehlt (kein Sprung zur Maverick)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT));
    p.weapon = p.misW = 'aam'; p.stations.forEach((t, i) => { if (t === 'aam') p.left[i] = 0; });
    W.command(w, 'a', 'swapgroup'); const bomb = p.weapon; W.command(w, 'a', 'swapgroup');
    ok(W.groupOf(bomb) === 'bomb' && p.weapon === 'aam' && W.count(p, 'aam') === 0 && W.count(p, 'agm') > 0, `Leere Sidewinder bleibt nach Mitteltaste gewaehlt (${p.weapon})`);
  }
  { // Nach Start und Hangar ist die Rakete gewaehlt, nicht die Bombe (am Boden traefe die einen selbst)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT)); const start = p.weapon;
    W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT); p.weapon = p.bombW; W.rearm(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT));
    ok(W.groupOf(start) === 'mis' && W.groupOf(p.weapon) === 'mis', `Start und Hangar: Rakete gewaehlt (${start}, ${p.weapon})`);
  }
  { // Hangar nach der Landung: alles gratis voll (Zustand, Tank, Munition, Stationen, Schacht)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { bay: 150, money: 50000 }));
    p.hp = 30; p.fuel = 100; p.gun = 10; p.bay = 3; p.left = p.left.map(() => 0); const m0 = p.money; W.service(p);
    ok(p.hp === 100 && p.fuel === p.fuelMax && p.gun === p.full.gun && p.bay === 150 && p.left.every((n, i) => n === W.STORES[p.stations[i]].n) && p.money === m0, 'Hangar: gratis repariert, betankt und nachgeladen');
  }
  { // Eigene Flak ist ein Hindernis: der Panzer faehrt nicht hindurch
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'tank', stations: W.DEFAULT_LOADOUT.stations.map(() => 'none'), bay: 0 }));
    const f = w.allies[0], ac = p.ac; ac.pos.x = f.x; ac.pos.z = f.z + 25; ac.pos.y = Te.surfaceAt(ac.pos.x, ac.pos.z) + 1; ac.hullYaw = 0; ac.turret = 0; ac.spd = 0; let close = 1e9;
    for (let i = 0; i < 8 * 60; i++) { W.step(w, { a: { pitch: -1, roll: 0, yaw: 0, throttle: 0 } }, DT); close = Math.min(close, Math.hypot(ac.pos.x - f.x, ac.pos.z - f.z)); }
    ok(close > W.footOf(W.TYPES.flak) && f.alive, `Eigene Flak haelt den Panzer auf (naechster Abstand ${close.toFixed(1)} m)`);
  }
  { // Panzer zielt bergab: Rohr folgt dem Blick bis deutlich unter die Waagerechte
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'tank', stations: W.DEFAULT_LOADOUT.stations.map(() => 'none'), bay: 0 }));
    const yaw = M.toEuler(p.ac.q).yaw, aim = { yaw, pitch: -0.3 };
    for (let i = 0; i < 4 * 60; i++) W.step(w, { a: W.control(p, { pitch: 0, roll: 0, yaw: 0, throttle: 0, raw: { ws: 0, ad: 0, qe: 0, pg: 0 } }, aim) }, DT);
    const e = M.toEuler(p.ac.q).pitch, hull = M.toEuler(p.ac.hull).pitch;
    ok(e < -0.2 && e > hull - 0.31, `Panzer zielt bergab: Rohr ${(e * 57.3).toFixed(0)}° (Wanne ${(hull * 57.3).toFixed(0)}°)`);
  }
  { // Eigene Flak am Flugplatz holt feindliche Jaeger herunter, schadet dem Spieler nicht und ist kein Ziel
    const w = W.create({ seed: 7, difficulty: 'mittel' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT)); p.ac.invulnerable = true;
    for (let i = 0; i < 60 * 240; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0 } }, DT);
    const dead = w.targets.filter((t) => t.type === 'jet' && !t.alive).length;
    ok(w.allies.length === 2 && dead > 0 && !w.targets.some((t) => t.id === w.allies[0].id), `Eigene Flak: ${dead} feindliche Jaeger am Flugplatz abgeschossen`);
  }
  { // Leer geschossene Waffe bleibt gewaehlt (kein heimlicher Wechsel auf die Maverick), das Mausrad zeigt auch leere
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT));
    p.misW = p.weapon = 'aam'; p.stations.forEach((t, i) => { if (t === 'aam') p.left[i] = 0; }); W.fixSel(p);
    const stay = p.misW === 'aam' && W.count(p, 'aam') === 0, seen = new Set(); for (let k = 0; k < 4; k++) seen.add(W.nextWeapon(p, 'mis'));
    ok(stay && seen.has('aam') && seen.has('agm'), `Leere Waffe bleibt gewaehlt und erscheint beim Durchschalten (${[...seen].join(', ')})`);
  }
  { // Schutzzone: am Flugplatz (unter 150 m) schiesst niemand, auch nicht das Schienengeschuetz (Reichweite 3 km)
    const w = W.create({ seed: 31, difficulty: 'mittel', mission: 'rails' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT));
    const gun = w.targets.find((t) => t.type === 'kanonenwagen'); let shots = 0;
    for (let i = 0; i < 60 * 30; i++) { gun.x = p.ac.pos.x + 1500; gun.z = p.ac.pos.z; W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0 } }, 1 / 60); shots += w.shots.filter((q) => q.kind === 'eround').length; w.shots = w.shots.filter((q) => q.kind !== 'eround'); }
    ok(W.safeAtBase(p) && shots === 0 && p.hp === 100 && W.ENEMY_GUNS.kanonenwagen.range === 3000, `Schutzzone am Flugplatz: ${shots} Schuesse auf den stehenden Spieler, Schienengeschuetz 3 km`);
  }
  { // Karriere: jede Mission gibt ihr Fahrzeug vor
    ok(Object.keys(W.MISSIONS).every((k) => W.CRAFT[W.MISSIONS[k].craft]) && W.MISSIONS.strike.craft === 'jet' && W.MISSIONS.rails.craft === 'heli' && W.MISSIONS.carrier.craft === 'star', 'Karriere: jede Mission hat ein Fahrzeug');
  }
  { // Panzerung: haelt beim Panzer 30 % jedes Treffers ab, das Motorrad hat keine
    const hit = (craft) => { const w = W.create({ seed: 7, difficulty: 'mittel' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft })); const before = p.hp; W._hurt(w, p, 10); return before - p.hp; };
    ok(W.protectOf('tank') === 30 && W.protectOf('bike') === 0 && Math.abs(hit('tank') - 7) < 1e-9 && Math.abs(hit('bike') - 10) < 1e-9, `Panzerung: Panzer verliert ${hit('tank')} statt 10, Motorrad ${hit('bike')}`);
  }
  { // Kampfbadewanne: faehrt wie das Motorrad, aber langsamer, legt sich kaum in die Kurve; Raketen links und rechts, Booster hinten
    const ride = (stations, secs, inp) => {
      const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'tub', stations }));
      for (let i = 0; i < 60 * secs; i++) W.step(w, { a: inp(i / 60) }, DT);
      return p;
    };
    const none = ['none', 'none', 'none', 'none', 'none', 'none', 'none', 'none'], go = { pitch: -1, roll: 0, yaw: 0, throttle: 1 };
    const a = ride(none, 12, () => go), b = ride(['none', 'boost', 'none', 'none', 'none', 'none', 'none', 'none'], 8, () => Object.assign({ boost: true }, go));
    const c = ride(none, 8, (t) => Object.assign({}, go, { roll: t > 5 ? 1 : 0 }));
    ok(a.craft === 'tub' && a.ac.onGround && !a.ac.crashed && Math.abs(a.ac.speed * 3.6 - 140) < 6 && b.ac.speed > a.ac.speed + 15 && W.energyOf('tub') === 250,
      `Badewanne: ${Math.round(a.ac.speed * 3.6)} km/h, mit Booster ${Math.round(b.ac.speed * 3.6)} km/h, ${W.energyOf('tub')} Health`);
    ok(c.ac.lean < 0 && c.ac.lean > -0.2 && Math.abs(c.ac.hullYaw) > 0.3, `Badewanne legt sich kaum in die Kurve (${Math.round(-c.ac.lean * 57.3)} Grad)`);
    const slots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => W.allowed(i, 'tub'));
    ok(slots[3].includes('aam') && slots[4].includes('agm') && String(slots[1]) === 'none,boost' && slots.filter((x) => x.length > 1).length === 3 && W.noBay('tub') && W.gunFor('tub', 'railgun') === 'railgun',
      'Badewanne: Raketen links und rechts, Booster hinten, Hauptwaffe vorn frei waehlbar, kein Bombenschacht');
  }
  { // Klapperkiste: langsamstes Radfahrzeug, billig, 150 Health; Raketen auf den Trittbrettern, Booster hinten
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'roadster', stations: ['none', 'none', 'none', 'none', 'none', 'none', 'none', 'none'] }));
    for (let i = 0; i < 60 * 14; i++) W.step(w, { a: { pitch: -1, roll: 0, yaw: 0, throttle: 1 } }, DT);
    const slots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => W.allowed(i, 'roadster'));
    ok(p.ac.onGround && !p.ac.crashed && Math.abs(p.ac.speed * 3.6 - 110) < 5 && W.energyOf('roadster') === 150 && W.priceOf('roadster') < W.priceOf('tub') && slots[3].includes('aam') && String(slots[1]) === 'none,boost' && W.noBay('roadster'),
      `Klapperkiste: ${Math.round(p.ac.speed * 3.6)} km/h, ${W.energyOf('roadster')} Health, ${W.priceOf('roadster')} Cr, Raketen auf den Trittbrettern, Booster hinten`);
  }
  { // Fliegende Telefonzelle: schwebt wie der Hubschrauber, beladen steigt sie, fliegt vorwaerts und haelt losgelassen die Hoehe
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'booth', stations: ['none', 'boost', 'none', 'aam', 'agm', 'none', 'none', 'none'] }));
    const h = () => p.ac.pos.y - TF.Terrain.surfaceAt(p.ac.pos.x, p.ac.pos.z), run = (s, a) => { for (let i = 0; i < 60 * s; i++) W.step(w, { a }, DT); };
    run(6, { pitch: 0, roll: 0, yaw: 0, throttle: 1 }); const up = h();
    run(25, { pitch: -1, roll: 0, yaw: 0, throttle: 0.5 }); const v = p.ac.speed * 3.6, h1 = h();
    run(10, { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }); const h2 = h();
    const slots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => W.allowed(i, 'booth'));
    ok(up > 25 && v > 110 && Math.abs(h2 - h1) < 8 && p.ac.speed < 8 && !p.ac.crashed && W.CRAFT.booth.cls === 'hover' && W.energyOf('booth') === 175 && slots[3].includes('aam') && String(slots[1]) === 'none,boost' && W.noBay('booth'),
      `Telefonzelle: steigt beladen ${Math.round(up)} m in 6 s, fliegt ${Math.round(v)} km/h, haelt die Hoehe (${Math.round(h1)} -> ${Math.round(h2)} m), ${W.energyOf('booth')} Health`);
  }
  { // Schwerer Doppelrohr-Panzer: 800 Health, 55 km/h, beide Rohre feuern zugleich (ein Schuss = zwei Granaten, der Kampfpanzer hat eine)
    const mk = (c) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: c, stations: ['none', c === 'heavy' ? 'boost' : 'none', 'none', 'rockets', 'agm', 'none', 'none', 'none'] })); for (const t of w.targets) t.alive = false; return { w, p }; };
    const { w, p } = mk('heavy');
    for (let i = 0; i < 60 * 14; i++) W.step(w, { a: { pitch: -1, roll: 0, yaw: 0, throttle: 1 } }, DT);
    const v = p.ac.speed * 3.6;
    const booms = (c) => { const q = mk(c); for (let i = 0; i < 60; i++) W.step(q.w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0 } }, DT); q.w.events.length = 0; for (let i = 0; i < 30; i++) W.step(q.w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, fire: true } }, DT); return q.w.events.filter((e) => e.type === 'explosion').length; };
    const two = booms('heavy'), one = booms('tank');
    ok(Math.abs(v - 55) < 4 && W.energyOf('heavy') === 800 && W.protectOf('heavy') === 40 && p.gunType === 'tankgun' && two === 2 * one && one >= 1 && String(W.allowed(1, 'heavy')) === 'none,boost' && W.allowed(3, 'heavy').includes('rockets'),
      `Schwerer Panzer: ${Math.round(v)} km/h, ${W.energyOf('heavy')} Health, ein Schuss gibt ${two} Einschlaege (Kampfpanzer ${one})`);
  }
  { // Kampfdreirad: 70 km/h, 100 Health, nur Hauptwaffe vorn und ein Booster hinten
    const ride = (st, boost) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'trike', stations: st })); for (let i = 0; i < 60 * 10; i++) W.step(w, { a: { pitch: -1, roll: 0, yaw: 0, throttle: 1, boost } }, DT); return p; };
    const none = ['none', 'none', 'none', 'none', 'none', 'none', 'none', 'none'], a = ride(none, false), b = ride(['none', 'boost', 'none', 'none', 'none', 'none', 'none', 'none'], true);
    const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => W.allowed(i, 'trike').length > 1);
    ok(Math.abs(a.ac.speed * 3.6 - 70) < 4 && b.ac.speed > a.ac.speed + 10 && !a.ac.crashed && W.energyOf('trike') === 100 && String(free) === '1' && String(W.allowed(1, 'trike')) === 'none,boost' && W.noBay('trike') && W.gunFor('trike', 'railgun') === 'railgun',
      `Dreirad: ${Math.round(a.ac.speed * 3.6)} km/h, mit Booster ${Math.round(b.ac.speed * 3.6)} km/h, ${W.energyOf('trike')} Health, nur ein Slot (Booster) und die Hauptwaffe`);
  }
  { // Hubschrauber und Telefonzelle erreichen die angezeigte Fahrt wirklich, auch beladen und mit dem Skill Tempo
    const fly = (craft, x) => { const w = W.create({ seed: 7, difficulty: 'gott' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft, stations: Array(8).fill('none'), bay: 0 }, x)), aim = { yaw: 0, pitch: 0 }; w.targets.forEach((t) => { t.alive = false; }); w.noBounds = true;
      p.ac.pos.y += 400; p.ac.onGround = false; p.ac.rotor = 1; for (let i = 0; i < 60 * 40; i++) { W.step(w, { a: W.control(p, { pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 0, raw: { ws: 1, ad: 0, qe: 0, pg: 0 } }, aim) }, DT); w.events.length = 0; } return p.ac.speed * 3.6; };
    const v = [fly('heli'), fly('heli', { stations: W.CRAFT.heli.demo, bay: 50 }), fly('heli', { skills: { speed: 10 } }), fly('booth')].map(Math.round);
    ok(v.every((q, i) => Math.abs(q - [250, 250, 325, 150][i]) <= 4), `Schweber erreichen die angezeigte Fahrt: Hubschrauber ${v[0]}, beladen ${v[1]}, Tempo Stufe 10 ${v[2]}, Telefonzelle ${v[3]} km/h`); }
  { const k = (c) => Math.round(W.topSpeed(c) * 3.6);
    ok([['tank', 80], ['heavy', 55], ['bike', 260], ['tub', 140], ['roadster', 110], ['trike', 70], ['heli', 250], ['booth', 150], ['bus', 650], ['jet', 500], ['star', 800], ['freighter', 700], ['ship', 350]].every(([c, v]) => Math.abs(k(c) - v) <= 3), `Hoechsttempo fuer die Fahrzeugwahl: Jet ${k('jet')}, Sternenjaeger ${k('star')}, Bus ${k('bus')}, Frachter ${k('freighter')}, Hubschrauber ${k('heli')}, Kreuzer ${k('ship')} km/h`); }
  { // Zuege, Bahnhoefe und Militaerbasis
    const Te = TF.Terrain, mk = (d) => { const w = W.create({ seed: 7, difficulty: d || 'aus' }), p = W.addPlayer(w, 'a'); return { w, p }; };
    const run = (w, secs) => { for (let i = 0; i < 60 * secs; i++) { W.step(w, { a: idle }, DT); w.events.length = 0; } };
    { const { w } = mk(), tr = w.trains[0], lok = w.targets.find((t) => t.type === 'lok'), stops = Te.railStops(), L = Te.railLength(); let maxV = 0, halts = 0, was = false, slope = 0;
      for (let i = 0; i < 60 * 240; i++) { W.step(w, { a: idle }, DT); w.events.length = 0; maxV = Math.max(maxV, tr.speed); const h = tr.wait > 0; if (h && !was) halts++; was = h; }
      for (let s = 0; s < L; s += 25) { const a = Te.railPoint(s), b = Te.railPoint(s + 25); slope = Math.max(slope, Math.abs(Te.heightAt(a.x, a.z) - Te.heightAt(b.x, b.z)) / 25); if (Te.isWater(a.x, a.z)) slope = 9; }
      const cars = tr.cars.map((id) => w.targets.find((t) => t.id === id)), gap = Math.hypot(cars[0].x - cars[1].x, cars[0].z - cars[1].z);
      ok(stops.length === 6 && w.targets.filter((t) => t.type === 'bahnhof').length === 4 && tr.s > 3000 && Math.abs(maxV - W.TRAIN.speed) < 0.1 && halts >= 2 && Math.abs(gap - W.TRAIN.gap) < 1.5 && Math.abs(lok.y - Te.heightAt(lok.x, lok.z)) < 0.01,
        `Zug: faehrt den Ring (${Math.round(L / 100) / 10} km, 6 Halte) mit ${maxV.toFixed(0)} m/s, haelt an Bahnhoefen (${halts} Halte in 4 min), Wagen folgen im Abstand`);
      ok(slope < 0.2, `Bahndamm: Strecke bleibt an Land und flach (groesste Steigung ${(slope * 100).toFixed(0)} %)`); }
    { const { w } = mk(), tr = w.trains[0], cars = tr.cars.map((id) => w.targets.find((t) => t.id === id)); run(w, 30);
      W.damageTarget(w, cars[3], 1e6, 'a'); const tail = cars[5].rs; run(w, 20); const front = cars[1].rs, moved = cars[5].rs === tail && tr.cars.length === 3 && tr.speed > 5;
      W.damageTarget(w, cars[0], 1e6, 'a'); run(w, 10);
      ok(moved && tr.cars.length === 0 && cars[1].rs === front && tr.speed === 0, 'Zug: zerstoerter Wagen kuppelt die hinteren ab, ohne Lok steht der Rest'); }
    { const { w, p } = mk('mittel'); p.ac.invulnerable = true; w.allies = []; const j0 = w.targets.filter((t) => t.type === 'jet').length; let msg = 0; // ohne eigene Flak (die holt die Jaeger sonst herunter)
      for (let i = 0; i < 60 * 200; i++) { W.step(w, { a: Object.assign({}, idle, { throttle: 0 }) }, DT); for (const e of w.events) if (e.type === 'message' && /Enemy base/.test(e.text)) msg++; w.events.length = 0; } // Spieler bleibt am Platz stehen
      const jets = w.targets.filter((t) => t.type === 'jet' && t.wave), hunters = w.targets.filter((t) => t.type === 'jagdpanzer'), d0 = Math.hypot(w.base.x - p.ac.pos.x, w.base.z - p.ac.pos.z);
      ok(msg === 2 && jets.length === W.BASE.jets && hunters.length === W.BASE.tanks && hunters.every((t) => Math.hypot(t.x - p.ac.pos.x, t.z - p.ac.pos.z) < d0 - 300) && w.mission.left === 9,
        `Militaerbasis: Wellen im Minutentakt, hoechstens ${jets.length} Jaeger und ${hunters.length} Jagdpanzer zugleich, die Panzer fahren auf den Spieler zu`);
      for (const t of w.targets) if (t.type === 'hangar') W.damageTarget(w, t, 1e6, 'a'); const n = w.targets.length; run(w, 130);
      ok(w.base.down && w.targets.length === n, 'Militaerbasis: ohne Hangars keine Verstaerkung mehr'); }
    { const { w, p } = mk('mittel'), k = w.targets.find((t) => t.type === 'kanonenwagen'); p.ac.pos = { x: k.x + 2500, y: k.y + 600, z: k.z }; p.ac.onGround = false; p.ac.vel = { x: 0, y: 0, z: -100 };
      for (const t of w.targets) if (t !== k && W.ENEMY_GUNS[t.type]) t.alive = false; let shots = 0;
      for (let i = 0; i < 60 * 8; i++) { const n = w.nextId; W.step(w, { a: idle }, DT); shots += w.shots.filter((s) => s.kind === 'eround' && s.id >= n).length; w.events.length = 0; }
      ok(shots >= 1 && shots <= 4, `Schienengeschuetz: schiesst auf 2,5 km, aber selten (${shots} Schuss in 8 s)`); }
  }
  { // Fahrt halten, Sekundaerwaffen mit der Maus, Sinkrate
    const { w, p } = fresh(), ac = p.ac; ac.pos = { x: 0, y: 1500, z: 0 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -140 }; ac.onGround = false; ac.gear = false;
    const key = (ws, thr) => ({ pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: thr, raw: { ws, ad: 0, qe: 0, pg: 0 } }), aim = { yaw: 0, pitch: 0 }; let thrMax = 0;
    for (let i = 0; i < 60 * 20; i++) W.step(w, { a: W.control(p, key(0, 0.55), aim) }, DT); const v0 = ac.speed; aim.pitch = 0.25;
    for (let i = 0; i < 60 * 15; i++) { const inp = W.control(p, key(0, 0.55), aim); thrMax = Math.max(thrMax, inp.throttle); W.step(w, { a: inp }, DT); }
    ok(thrMax > 0.9 && W.control(p, key(-1, 0.3), aim).throttle === 0.3, `Fahrt halten: im Steigflug gibt das Flugzeug von selbst mehr Schub (55 % -> ${Math.round(thrMax * 100)} %), mit S gilt wieder der eingestellte Schub`);
    p.weapon = p.misW; const m0 = p.misW; W.command(w, 'a', 'wnext'); const m1 = p.misW; W.command(w, 'a', 'wprev'); const back = p.misW === m0; W.command(w, 'a', 'swapgroup'); const g1 = W.groupOf(p.weapon); W.command(w, 'a', 'wnext'); W.command(w, 'a', 'swapgroup');
    ok(m1 !== m0 && back && g1 === 'bomb' && W.groupOf(p.weapon) === 'mis' && p.misW === m0, 'Sekundaerwaffen: Mausrad waehlt den Typ vor und zurueck, Mitteltaste wechselt zwischen Raketen und Bomben');
    const land = (vy) => { const q = fresh(), a = q.p.ac, A = TF.Terrain.AIRFIELD; a.pos = { x: A.x, y: A.elev + F.P.gearHeight + 1.2, z: A.z }; a.q = M.fromEuler(0, 0.03, 0); a.vel = { x: 0, y: vy, z: -60 }; a.onGround = false; a.gear = true;
      for (let i = 0; i < 30 && !a.crashed && !a.onGround; i++) W.step(q.w, { a: idle }, DT); return a.crashed; };
    ok(!land(-17) && /ground/.test(land(-24) || ''), `Sinkrate: Aufsetzen mit 17 m/s geht gut, mit 24 m/s ist es ein Absturz (Grenze ${F.LAND_SINK} m/s)`);
  }
  { // Skill Reichweite, Fernglas als Faehigkeit, Turmmunition je Waffenart
    const mk = (skills, craft) => { const w = W.create({ seed: 7, difficulty: 'aus' }); return { w, p: W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: craft || 'jet', skills }, craft ? { stations: W.CRAFT[craft].demo.slice() } : {})) }; };
    const a = mk({}).p, b = mk({ range: 10, sniper: 1 }).p;
    ok(Math.abs(W.gunReach(W.gunOf(b)) / W.gunReach(W.gunOf(a)) - 1.4) < 1e-9 && b.sk.sniper && !a.sk.sniper && W.gunOf(a) === W.GUNS[a.gunType], `Skill Reichweite: Hauptwaffe ${Math.round(W.gunReach(W.gunOf(a)))} -> ${Math.round(W.gunReach(W.gunOf(b)))} m; Fernglas ist eine Faehigkeit`);
    const { w, p } = mk({}, 'ship'), types = [...new Set(p.shipGuns.filter((k) => k !== 'none'))], am = W.ammoByGun(p), sum0 = Object.values(p.pool).reduce((x, y) => x + y, 0);
    p.ac.pos = { x: -900, y: 400, z: -2200 }; p.ac.onGround = false; for (let i = 0; i < 60 * 12; i++) W.step(w, { a: idle }, DT);
    const sum1 = Object.values(p.pool).reduce((x, y) => x + y, 0); for (const k in p.pool) p.pool[k] = 0; const n = w.nextId; for (let i = 0; i < 60 * 3; i++) W.step(w, { a: idle }, DT);
    ok(types.length >= 1 && types.every((k) => p.fullPool[k] > 0) && am[p.gunType] >= p.gun && sum1 < sum0 && !w.shots.some((s) => s.id >= n && s.kind === 'round'), `Schlachtkreuzer: Turmmunition je Waffenart (${types.join(', ')}), Tuerme verbrauchen sie (${sum0} -> ${sum1}) und schweigen, wenn sie leer ist`);
  }
  { // Auftraege und Zufallsinsel
    const r = W.create({ seed: 7, difficulty: 'aus', mission: 'rails' }), s = W.create({ seed: 7, difficulty: 'aus' });
    ok(r.mission.left === 14 && r.trains.length === 3 && s.trains.length === 2 && s.mission.left === 9 && s.mission.id === 'strike' && r.targets.filter((t) => W.isPrimary(r, t)).every((t) => ['lok', 'kanonenwagen', 'flakwagen', 'hangar'].includes(t.type)) && !W.isPrimary(r, r.targets.find((t) => t.type === 'panzer')),
      'Auftrag Iron road: Hauptziele sind Loks, Schienengeschuetze, Flakwagen und Hangars (14, drei Zuege), die Panzerkolonne nicht');
    { const p = W.addPlayer(r, 'a'); for (const t of r.targets) if (W.isPrimary(r, t)) W.damageTarget(r, t, 1e6, 'a'); W.step(r, { a: idle }, DT); const st = r.mission.state; W.step(r, { a: idle }, DT);
      ok((st === 'rtb' || st === 'won') && r.mission.state === 'won', 'Auftrag Iron road: alle Hauptziele zerstoert und am Platz gelandet = gewonnen'); }
    const gen = (seed) => W.create({ seed, difficulty: 'mittel', mission: 'random' }), a = gen(4711), a2 = gen(4711), b = gen(815), key = (w) => w.targets.map((t) => t.type + Math.round(t.x)).join();
    const A = TF.Terrain.AIRFIELD, landB = b.targets.filter((t) => !W.TYPES[t.type].air).every((t) => t.y > 0.5), flatB = Math.abs(TF.Terrain.heightAt(A.x, A.z) - A.elev) < 0.01;
    ok(key(a) === key(a2) && key(a) !== key(b) && a.mission.left > 0 && b.mission.left > 0 && landB && flatB && b.seed === 815, `Zufallsinsel: gleicher Startwert = gleiche Insel, anderer = andere Besatzung (${a.targets.length} und ${b.targets.length} Ziele); alles steht an Land, der Flugplatz ist eben`);
    { const R = W.create({ seed: W.MISSIONS.rails.seed, difficulty: 'mittel', mission: 'rails' }), Te2 = TF.Terrain; let steep = 0, low = 1e9;
      for (let q = 0; q < Te2.railLength(); q += 40) { const p0 = Te2.railPoint(q), p1 = Te2.railPoint(q + 40); low = Math.min(low, Te2.heightAt(p0.x, p0.z)); steep = Math.max(steep, Math.abs(Te2.heightAt(p1.x, p1.z) - Te2.heightAt(p0.x, p0.z)) / 40); }
      ok(W.MISSIONS.rails.seed !== W.MISSIONS.strike.seed && R.mission.left === 14 && R.targets.filter((t) => !W.TYPES[t.type].air).every((t) => !Te2.isWater(t.x, t.z)) && low > 3 && steep < 0.25,
        `Iron road hat eine eigene Insel (Startwert ${W.MISSIONS.rails.seed}): alle Ziele an Land, Gleis ueber Wasser (tiefster Punkt ${low.toFixed(0)} m), Steigung hoechstens ${(steep * 100).toFixed(0)} %`); }
    W.create({ seed: 7 }); // feste Insel fuer die folgenden Tests
  }
  { // S nimmt Schub zurueck und setzt die Luftbremse
    const dec = (ws) => { const { w, p } = fresh(), ac = p.ac; ac.pos = { x: 0, y: 1500, z: 0 }; ac.q = M.fromEuler(0, 0, 0); ac.vel = { x: 0, y: 0, z: -160 }; ac.onGround = false; ac.gear = false; const aim = { yaw: 0, pitch: 0 }; let ab = false;
      for (let i = 0; i < 60 * 6; i++) { const inp = W.control(p, { pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 0, raw: { ws, ad: 0, qe: 0, pg: 0 } }, aim); ab = !!inp.airbrake; W.step(w, { a: inp }, DT); } return { v: ac.speed, ab }; };
    const off = dec(0), on = dec(-1);
    ok(on.ab && !off.ab && on.v < off.v - 8, `S bremst Flugzeuge mit der Luftbremse: nach 6 s ohne Schub ${Math.round(off.v * 3.6)} km/h, mit S ${Math.round(on.v * 3.6)} km/h`);
  }
  { // Flak: Granaten mit Zeitzuender platzen in der Naehe, statt jedes Mal zu treffen
    let lost = 0, bursts = 0, shots = 0; const N = 6;
    for (let k = 0; k < N; k++) { const w = W.create({ seed: 20 + k, difficulty: 'mittel' }), p = W.addPlayer(w, 'a'), t = w.targets.find((q) => q.type === 'flak'); for (const o of w.targets) if (o !== t) o.alive = false;
      const ac = p.ac; ac.q = M.fromEuler(-Math.PI / 2, 0, 0); ac.onGround = false; ac.gear = false; ac.pos = { x: t.x - 2500, y: t.y + 200, z: t.z + 40 };
      for (let i = 0; i < 60 * 34; i++) { const n = w.nextId; ac.pos.y = t.y + 200; ac.vel = { x: 150, y: 0, z: 0 }; W.step(w, { a: idle }, DT); shots += w.shots.filter((s) => s.kind === 'eround' && s.id >= n).length; bursts += w.events.filter((e) => e.type === 'flakburst').length; w.events.length = 0; }
      lost += 100 - p.hp; }
    ok(bursts > 0 && bursts >= shots - N * 2 && lost / N > 2 && lost / N < 20, `Flak: ${Math.round(shots / N)} Granaten je Ueberflug platzen in der Luft, im Schnitt ${(lost / N).toFixed(1)} % Schaden (vorher rund 24 %)`);
  }
  { // Sternenfrachter: zwei Hauptwaffen mit eigenem Typ und Vorrat; Fahrzeugpreise
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'freighter', stations: W.CRAFT.freighter.demo.slice(), gunType: 'minigun', gunType2: 'railgun' }));
    const ac = p.ac; ac.pos = { x: 0, y: 900, z: 0 }; ac.onGround = false; const g1 = p.gun, g2 = p.gun2, kinds = new Set();
    for (let i = 0; i < 60 * 3; i++) { W.step(w, { a: Object.assign({}, idle, { fire: true }) }, DT); for (const e of w.events) if (e.type === 'gun') kinds.add(e.gun); w.events.length = 0; }
    const j = W.addPlayer(W.create({ seed: 7, difficulty: 'aus' }), 'a');
    ok(p.gunType === 'minigun' && p.gunType2 === 'railgun' && g2 === W.GUNS.railgun.full && p.gun < g1 && p.gun2 < g2 && kinds.has('minigun') && kinds.has('railgun') && !j.gunType2 && W.ammoByGun(p).railgun === p.gun2,
      `Sternenfrachter: zwei Hauptwaffen feuern zusammen, jede aus eigenem Vorrat (Kanone ${g1} -> ${p.gun}, Railgun ${g2} -> ${p.gun2}); andere Fahrzeuge haben eine`);
    ok(W.priceOf('jet') === 0 && Object.keys(W.CRAFT).every((k) => W.PRICES[k] !== undefined) && W.priceOf('ship') > W.priceOf('freighter') && W.priceOf('freighter') > W.priceOf('bike'), 'Fahrzeugpreise: jeder Eintrag hat einen Preis, der Erdkaempfer ist frei');
  }
  { // Mitteltaste wechselt auch dann, wenn der gemerkte Typ der anderen Gruppe gar nicht geladen ist
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { stations: ['agm', 'agm', 'cluster', 'cluster', 'cluster', 'cluster', 'agm', 'agm'], bay: 0 }));
    W.step(w, { a: idle }, DT); const g0 = W.groupOf(p.weapon); W.command(w, 'a', 'swapgroup'); const w1 = p.weapon; W.command(w, 'a', 'swapgroup'); const w2 = p.weapon;
    ok(W.groupOf(w1) !== g0 && W.groupOf(w2) === g0 && W.count(p, w1) > 0 && W.count(p, w2) > 0, `Mitteltaste: ohne Sidewinder und ohne normale Bomben wechselt sie zwischen ${w2} und ${w1}`);
  }
  { // Grundrisse: Iron road liegt auf der Zwillingsinsel, Island hopping startet vom Traeger zwischen kleinen Inseln mit Bruecken
    const r = W.create({ mission: 'rails', seed: W.MISSIONS.rails.seed }), dry = (w) => w.targets.every((t) => W.TYPES[t.type].air || t.type === 'bruecke' || !Te.isWater(t.x, t.z));
    let wet = 0; for (let s = 0; s < Te.railLength(); s += 25) { const q = Te.railPoint(s); if (Te.heightAt(q.x, q.z) < 1) wet++; }
    const mid = Te.heightAt(200, -300); // Meeresarm zwischen West- und Ostinsel
    ok(r.layout === 'twin' && Te.AIRFIELD.x === 2900 && wet === 0 && dry(r) && mid < 0 && r.trains.length === 3, `Iron road: Zwillingsinsel, Meeresarm in der Mitte (${mid.toFixed(0)} m), Bahn und Ziele an Land`);
    const c = W.create({ mission: 'carrier', seed: W.MISSIONS.carrier.seed }), A2 = Te.AIRFIELD, br = c.targets.filter((t) => t.type === 'bruecke');
    const p = W.addPlayer(c, 'a', W.DEFAULT_LOADOUT);
    ok(c.layout === 'isles' && A2.carrier && Te.heightAt(A2.x, A2.z) === A2.elev && Te.isWater(A2.x + 220, A2.z) && Te.isWater(A2.x, A2.z - A2.flatZ - 120) && dry(c), 'Island hopping: Traegerdeck steht im Meer, alle Bodenziele an Land');
    ok(br.length >= 6 && br.filter((t) => Te.isWater(t.x, t.z)).length >= br.length - 6 && br.every((t) => W.isPrimary(c, t)) && c.trains.length === 1, `Island hopping: ${br.length} Brueckenfelder ueber Wasser sind Hauptziele`);
    for (let i = 0; i < 60; i++) W.step(c, { a: idle }, DT);
    ok(!p.ac.crashed && p.ac.onGround && W.canRearm(p) && Math.abs(p.ac.pos.y - A2.elev) < 4, 'Island hopping: der Spieler steht auf dem Deck und kann dort neu bewaffnen');
    const left0 = c.mission.left; W.damageTarget(c, br[0], 1e6, 'a'); W.step(c, { a: idle }, DT);
    ok(!br[0].alive && c.mission.left === left0 - 1, 'Island hopping: ein zerstoertes Brueckenfeld zaehlt als Hauptziel');
    const s = W.create({ mission: 'strike', seed: 7 }); ok(s.layout === 'classic' && Te.AIRFIELD === A, 'Strike in the north: wieder die klassische Insel');
    ok(W.CRAFT_ORDER.join() === 'tank,heavy,bike,tub,roadster,trike,heli,booth,bus,jet,star,freighter,ship' && W.boostGain('bike') > 0.4 && W.boostGain('ship') === 0, 'Fahrzeugreihenfolge und gemessener Booster-Gewinn');
  }
  { // Motorrad steht vor einem Hochhaus: auch flache Schuesse ins Erdgeschoss treffen (Gebaeude sind Saeulen, keine Kugeln)
    const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'bike', stations: W.DEFAULT_LOADOUT.stations.map(() => 'none'), bay: 0 }));
    const h = w.targets.find((t) => t.type === 'hochhaus'); p.ac.pos.x = h.x; p.ac.pos.z = h.z + 40; p.ac.pos.y = Te.heightAt(h.x, h.z + 40) + 1;
    const aim = { yaw: M.toEuler(p.ac.q).yaw, pitch: 0 };
    for (let i = 0; i < 120; i++) W.step(w, { a: W.control(p, { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true, fire: i > 20, raw: { ws: 0, ad: 0, qe: 0, pg: 0 } }, aim) }, DT);
    ok(h.hp < W.TYPES.hochhaus.hp, `Motorrad vor dem Hochhaus: waagerechte Schuesse treffen das Erdgeschoss (${Math.round(h.hp)} von ${W.TYPES.hochhaus.hp})`);
  }
  { // Hindernisse fuer Bodenfahrzeuge: am Stamm knapp vorbei geht, frontal bleibt man stehen, schraeg gleitet man vorbei
    const tr = Te.trees().list.filter((t) => t.s > 1.2 && Math.abs(Te.heightAt(t.x, t.z + 40) - t.y) < 3 && Te.treesNear(t.x, t.z).filter((q) => Math.hypot(q.x - t.x, q.z - t.z) < 45).length === 1)[0];
    const drive = (off) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'bike', stations: W.DEFAULT_LOADOUT.stations.map(() => 'none'), bay: 0 }));
      p.ac.pos.x = tr.x + off; p.ac.pos.z = tr.z + 30; p.ac.pos.y = Te.heightAt(p.ac.pos.x, p.ac.pos.z) + 1; const aim = { yaw: M.toEuler(p.ac.q).yaw, pitch: 0 };
      for (let i = 0; i < 360; i++) W.step(w, { a: W.control(p, { pitch: 0, roll: 0, yaw: 0, throttle: 1, raw: { ws: 1, ad: 0, qe: 0, pg: 0 } }, aim) }, DT); return tr.z - p.ac.pos.z; };
    const head = drive(0), graze = drive(1), near = drive(1.8);
    ok(head < 0 && graze > 100 && near > 150, `Motorrad am Baum: frontal steht es (${head.toFixed(0)} m), 1 m daneben gleitet es vorbei (${graze.toFixed(0)} m), 1,8 m daneben frei (${near.toFixed(0)} m)`);
  }
  { // Radar: 4 km Grundreichweite, Skill +5 % je Stufe; Lenkwaffen erfassen nur im Radar
    const mk = (skills) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { skills }));
      for (const t of w.targets) if (t.type !== 'panzer') t.alive = false; const t = w.targets.find((q) => q.alive); for (const q of w.targets) if (q !== t) q.alive = false;
      return { w, p, t, at: (d) => { p.ac.pos = { x: t.x, y: t.y + 300, z: t.z + d }; p.ac.q = M.fromEuler(0, -Math.atan2(300, d), 0); return W.findLock(w, p, 'agm'); } }; };
    const a = mk({}), b = mk({ radar: 10 });
    ok(W.radarRange(a.p) === 4000 && W.radarRange(b.p) === 6000, 'Radar: 4 km Grundreichweite, Stufe 10 bringt 6 km');
    ok(!!a.at(3500) && !a.at(5000) && !!b.at(5000) && !b.at(6500), 'Radar: die Maverick (8 km) erfasst nur innerhalb der Radarreichweite');
  }
  { // Kampfgebiet: ausserhalb der Karte nur eine Warnung, mehr als W.BOUNDS.kill m draussen explodiert man (unverwundbar nicht)
    const fly = (difficulty) => { const w = W.create({ seed: 7, difficulty }), p = W.addPlayer(w, 'a', W.DEFAULT_LOADOUT), a = p.ac;
      a.pos = { x: 0, y: 900, z: -(Te.SIZE / 2 + 1000) }; a.vel = { x: 0, y: 0, z: -150 }; a.onGround = false; a.gear = false; a.throttle = 0.8;
      let warned = 0, at = null;
      for (let i = 0; i < 60 * 8 && !a.crashed; i++) { W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.8 } }, DT); if (p.outside > 0 && !warned) warned = p.outside; }
      if (a.crashed) at = W.outside(a.pos); return { p, a, warned, at }; };
    const r = fly('aus'), g = fly(Object.keys(W.DIFFICULTY).find((k) => W.DIFFICULTY[k].god));
    ok(r.warned > 900 && r.warned < 1100 && r.a.crashed === 'Left the combat area' && r.at > W.BOUNDS.kill && r.at < W.BOUNDS.kill + 30 && r.p.hp === 0,
      `Kampfgebiet: Warnung ab dem Kartenrand (${Math.round(r.warned)} m draussen), Explosion bei ${Math.round(r.at)} m`);
    ok(!g.a.crashed && g.p.outside > W.BOUNDS.kill, `Kampfgebiet: unverwundbar fliegt weiter (${Math.round(g.p.outside)} m draussen)`);
  }
  { // Baum frontal: das Motorrad explodiert ueber 150 km/h, der Panzer faehrt ihn um und rollt weiter
    const tr = Te.trees().list.filter((t) => t.s > 1.2 && Math.abs(Te.heightAt(t.x, t.z + 150) - t.y) < 6 && Te.treesNear(t.x, t.z).filter((q) => Math.hypot(q.x - t.x, q.z - t.z) < 45).length === 1)[0];
    const drive = (craft, dist, secs) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', Object.assign({}, W.DEFAULT_LOADOUT, { craft, stations: W.DEFAULT_LOADOUT.stations.map(() => 'none'), bay: 0 }));
      p.ac.pos.x = tr.x; p.ac.pos.z = tr.z + dist; p.ac.pos.y = Te.heightAt(tr.x, tr.z + dist) + 1; const aim = { yaw: M.toEuler(p.ac.q).yaw, pitch: 0 }; let fell = 0;
      for (let i = 0; i < secs * 60; i++) { W.step(w, { a: W.control(p, { pitch: 0, roll: 0, yaw: 0, throttle: 1, raw: { ws: 1, ad: 0, qe: 0, pg: 0 } }, aim) }, DT); fell += w.events.filter((e) => e.type === 'treefall').length; w.events.length = 0; }
      return { p, w, fell, past: tr.z - p.ac.pos.z }; };
    const slow = drive('bike', 12, 4), fast = drive('bike', 150, 6), tank = drive('tank', 20, 6);
    ok(!slow.p.ac.crashed && slow.past < 0, 'Motorrad langsam gegen den Baum: bleibt stehen, kein Absturz');
    ok(/tree/.test(fast.p.ac.crashed || ''), `Motorrad schnell gegen den Baum: ${fast.p.ac.crashed}`);
    ok(!tank.p.ac.crashed && tank.fell === 1 && tank.w.felled[tr.i] && tank.past > 20, `Panzer faehrt den Baum um und rollt weiter (${tank.past.toFixed(0)} m dahinter)`);
  }
  { // Mehrspieler, Datenmenge: Bordwaffe zusammengefasst, Abgleich nur fuer bewegte Gegner, Spuren der Welt fuer Spaetkommer
    const cp = (o) => JSON.parse(JSON.stringify(o)), L = Object.assign({}, W.DEFAULT_LOADOUT, { infinite: true });
    const h = W.mpStart(W.create({ seed: 7, difficulty: 'mittel', mission: 'strike' }), true), hp = W.addPlayer(h, 'local', L);
    const tr = TF.Terrain.trees().list; hp.ac.pos = { x: hp.ac.pos.x, y: 400, z: hp.ac.pos.z };
    const sent = [], made = [], seen = new Set();
    for (let i = 0; i < 24; i++) { W.step(h, { local: { pitch: 0, roll: 0, yaw: 0, throttle: 1, fire: true } }, DT); sent.push(...h.mp.out.splice(0));
      for (const q of h.shots) if (q.kind === 'round' && !seen.has(q.id)) { seen.add(q.id); made.push(q); } }
    ok(made.length >= 4 && !sent.some((m) => m.k === 's' && m.a[0] === 'round') && (W.netState(hp)[12] & 32), `Mehrspieler: Bordwaffe schickt keine Kugeln, nur das Feuer-Bit in der Lage (${made.length} Schuss, 0 Nachrichten)`);
    { const g2 = W.create({ seed: 7 }); W.netApply(g2, 4, { k: 'p', name: 'M', craft: hp.craft, stations: hp.stations, left: hp.left, gun: hp.gunType });
      W.netApply(g2, 4, { k: 'u', u: W.netUnpack(W.netPack(W.netState(hp))) }); for (let i = 0; i < 24; i++) W.step(g2, {}, DT);
      const gh = g2.shots.filter((q) => q.ghost && q.kind === 'round'), d = gh.length && M.norm(gh[gh.length - 1].vel), hd = M.norm(made[made.length - 1].vel);
      ok(gh.length >= made.length * 0.6 && d && M.dot(d, hd) > 0.99 && gh.every((q) => !q.dmg), `Mehrspieler: der Mitspieler erzeugt die Kugeln selbst (${gh.length} Bilder ohne Schaden, gleiche Richtung)`); }
    const t1 = (v) => Math.round(v * 10) / 10, list = made.map((q) => ({ k: 's', a: ['round', t1(q.pos.x), t1(q.pos.y), t1(q.pos.z), t1(q.vel.x), t1(q.vel.y), t1(q.vel.z), 2.5], s: { dmg: q.dmg, vis: q.vis } })); // so gehen Kugeln von Geschuetztuermen (Schlachtkreuzer) raus
    const rounds = list, packed = W.netRounds(cp(list)), plain = JSON.stringify(list).length, small = JSON.stringify(packed).length;
    const g = W.create({ seed: 7 }); W.netApply(g, 4, cp(W.netRounds(cp(list))).find((m) => m.k === 'g'));
    const back = g.shots.filter((q) => q.ghost && q.kind === 'round'), last = rounds[rounds.length - 1].a, lb = back[back.length - 1];
    ok(rounds.length >= 4 && back.length === rounds.length && Math.abs(lb.pos.x - last[1]) <= 1 && Math.abs(lb.vel.z - last[6]) <= 1 && small * 3 < plain,
      `Mehrspieler: ${rounds.length} Schuss der Bordwaffe als ein Eintrag (${small} statt ${plain} Zeichen), beim Mitspieler wieder ${back.length} Bilder`);
    { const e = [0, 1, 2].map((i) => ({ k: 's', a: ['eround', -780 + i, 152, -2754, 24, 571, 695, 1.98], s: { dmg: 1.5 } })).concat([{ k: 's', a: ['eround', -700, 150, -2700, 20, 500, 600, 0.6], s: { dmg: 6, blast: 24 } }]);
      const pk = W.netRounds(cp(e)), g3 = W.create({ seed: 7 }); for (const m of cp(pk)) W.netApply(g3, 1, m);
      const fl = g3.shots.filter((q) => q.kind === 'eround');
      ok(pk.length === 2 && fl.length === 4 && fl.every((q) => q.owner === 0 && !q.ghost && q.dmg > 0) && fl.some((q) => q.blast === 24 && q.life === 0.6),
        `Mehrspieler: Gegnerfeuer des Hosts zusammengefasst (${e.length} Schuss in ${pk.length} Eintraegen), trifft beim Mitspieler mit vollem Schaden`); }
    const y1 = W.netSync(h, false), y2 = W.netSync(h, false), y3 = W.netSync(h, true);
    ok(y2.m.length < y1.m.length && y3.m.length >= y1.m.length, `Mehrspieler: Abgleich schickt nur, was sich bewegt hat (${y1.m.length}, gleich danach ${y2.m.length}, voll ${y3.m.length})`);
    h.burns.push({ x: 100, z: -2000, r: 600 }); h.felled[5] = true;
    const j = W.netWorld(cp(W.netSnap(h)));
    ok(j.burns.length === 1 && j.burns[0].r === 600 && Object.keys(j.felled).length === Object.keys(h.felled).length, 'Mehrspieler: verbrannte Erde und umgefahrene Baeume kommen beim Beitretenden an');
  }
  { // Mehrspieler: zwei (und drei) Welten tauschen nur Daten aus, wie ueber das Netz
    const cp = (o) => JSON.parse(JSON.stringify(o)), IN = { pitch: 0, roll: 0, yaw: 0, throttle: 0 };
    const L = (row) => Object.assign({}, W.DEFAULT_LOADOUT, { infinite: true, row });
    const info = (w, name) => { const p = w.players.local; return { k: 'p', name, craft: p.craft, stations: p.stations, left: p.left, gun: p.gunType }; };
    const host = W.mpStart(W.create({ seed: 7, difficulty: 'mittel', mission: 'strike' }), true); W.addPlayer(host, 'local', L(0));
    for (let i = 0; i < 120; i++) W.step(host, {}, DT);
    host.mp.out.length = 0;
    const cl = W.netWorld(cp(W.netSnap(host))); W.addPlayer(cl, 'local', L(1));
    const obs = W.netWorld(cp(W.netSnap(host))); W.addPlayer(obs, 'local', L(2));
    ok(cl.targets.length === host.targets.length && cl.targets.every((t, i) => t.id === host.targets[i].id && Math.abs(t.x - host.targets[i].x) < 0.01) && cl.mp && !cl.mp.host && cl.nextId === host.nextId,
      `Mehrspieler: der Beitretende bekommt die Welt des Hosts (${cl.targets.length} Ziele, gleiche Kennungen)`);
    { const h = W.addPlayer(W.create({ seed: 7 }), 'x', L(0)).ac.pos, c = cl.players.local.ac.pos, o = obs.players.local.ac.pos;
      ok(c.x === h.x && o.x === h.x && Math.abs(h.z - c.z - W.MP_ROW) < 0.01 && Math.abs(c.z - o.z - W.MP_ROW) < 0.01 && Te.nearAirfield(o.x, o.z), `Mehrspieler: Startaufstellung in einer Reihe auf der Bahn, Nummer 1 hinten, jeder weitere ${W.MP_ROW} m davor`); }
    ok(new Set(W.MP_COLORS).size === 16, 'Mehrspieler: 16 verschiedene Farben fuer 16 Spieler');
    { const z = W.addPlayer(W.create({ seed: 7 }), 'x', L(15)).ac.pos.z, used = A.z + A.halfLen - z; // der Traeger ist mit 2 x 700 m die kuerzeste Bahn
      ok(used < 1400 - 500, `Mehrspieler: Startplatz 16 liegt ${used.toFixed(0)} m vom Bahnende, auch auf dem Traeger bleiben ${(1400 - used).toFixed(0)} m Anlauf`); }
    W.netApply(cl, 1, info(host, 'Host')); W.netApply(host, 2, info(cl, 'Guest')); W.netApply(obs, 2, info(cl, 'Guest'));
    { const w2 = W.create({ seed: 7 }); W.netApply(w2, 5, Object.assign(info(cl, 'Mate'), { num: 3 })); const m = w2.players[W.netId(5)];
      ok(m && m.num === 3 && W.playerColor(m) === W.MP_COLORS[2] && W.playerColor({ num: 1 }) !== W.playerColor({ num: 2 }), `Mehrspieler: Mitspieler behaelt seine Raumnummer und bekommt eine eigene Farbe (${m && W.playerColor(m)})`); }
    const pump = (withObs) => { // Nachrichten zustellen: Host <-> Gast, der Beobachter hoert dem Gast zu
      W.netApply(cl, 1, { k: 'u', u: W.netUnpack(W.netPack(W.netState(host.players.local))) }); W.netApply(host, 2, { k: 'u', u: W.netUnpack(W.netPack(W.netState(cl.players.local))) }); // durch das Binaerformat
      for (const m of host.mp.out.splice(0)) W.netApply(cl, 1, cp(m));
      for (const m of cl.mp.out.splice(0)) { W.netApply(host, 2, cp(m)); if (withObs && withObs(m)) W.netApply(obs, 2, cp(m)); }
    };
    const run = (secs, inC, withObs) => { for (let i = 0; i < secs * 60; i++) { W.step(host, {}, DT); W.step(cl, { local: inC || IN }, DT); W.step(obs, {}, DT); pump(withObs); host.events.length = 0; cl.events.length = 0; obs.events.length = 0; } };
    run(1);
    { const g = host.players.n2, c = cl.players.local;
      ok(g && g.remote && g.name === 'Guest' && M.len(M.sub(g.ac.pos, c.ac.pos)) < 1 && cl.players.n1 && M.len(M.sub(cl.players.n1.ac.pos, host.players.local.ac.pos)) < 1,
        'Mehrspieler: jeder sieht das Fahrzeug des anderen an dessen Platz'); }
    { // Schaden: der Gast zerstoert ein Ziel, beim Host faellt es auch und zaehlt fuer den Gast
      const t = cl.targets.find((q) => q.type === 'halle' && q.alive), th = host.targets.find((q) => q.id === t.id);
      W.damageTarget(cl, t, 1, 'local'); pump(); const hp1 = th.hp, c1 = t.hp;
      W.damageTarget(cl, t, 1e6, 'local'); pump();
      const ev = host.events.find((e) => e.type === 'destroyed' && e.id === t.id);
      ok(Math.abs(hp1 - c1) < 0.02 && c1 < W.TYPES[t.type].hp && !th.alive && !t.alive && host.players.n2.kills === 1 && ev && ev.owner === 'n2' && host.mp.out.every((m) => m.k !== 'd'),
        'Mehrspieler: Schaden des Gasts kommt beim Host an (Ziel zerstoert, Abschuss zaehlt fuer den Gast, kein Echo)');
      host.events.length = 0; }
    { // Bombe des Gasts: fliegt beim Host und beim Beobachter als Bild mit; nur die Schadensmeldung zerstoert das Ziel
      const t = cl.targets.find((q) => q.type === 'tanklager' && q.alive), p = cl.players.local;
      p.stations[3] = 'bomb'; p.left[3] = W.STORES.bomb.n; p.weapon = 'bomb'; p.bombW = 'bomb';
      p.ac.pos = { x: t.x, y: t.y + 250, z: t.z }; p.ac.vel = { x: 0, y: 0, z: 0 }; p.ac.onGround = false; p.ac.gear = false;
      const before = host.shots.length;
      W.step(host, {}, DT); W.step(cl, { local: Object.assign({ release: true }, IN) }, DT); W.step(obs, {}, DT);
      const sent = cl.mp.out.filter((m) => m.k === 's' && m.a[0] === 'bomb').length; pump((m) => m.k === 's');
      const gh = host.shots.find((q) => q.kind === 'bomb' && q.ghost && q.owner === 'n2');
      let boomObs = 0; for (let i = 0; i < 12 * 60 && t.alive; i++) { W.step(host, {}, DT); W.step(cl, { local: IN }, DT); W.step(obs, {}, DT); boomObs += obs.events.filter((e) => e.type === 'explosion').length; pump((m) => m.k === 's'); host.events.length = 0; cl.events.length = 0; obs.events.length = 0; }
      for (let i = 0; i < 60; i++) { W.step(obs, {}, DT); boomObs += obs.events.filter((e) => e.type === 'explosion').length; obs.events.length = 0; }
      const th = host.targets.find((q) => q.id === t.id), to = obs.targets.find((q) => q.id === t.id);
      ok(sent >= 1 && gh && !t.alive && !th.alive && to.alive && to.hp === W.TYPES[to.type].hp && boomObs >= 1,
        `Mehrspieler: Bombe des Gasts ist beim Host ein Geisterschuss (Bild und Explosion, kein eigener Schaden); das Ziel faellt durch die Schadensmeldung`);
    }
    { // Gegnerfeuer: nur der Host schiesst; sein Geschoss trifft beim Gast den Gast, beim Host nicht dessen Abbild
      const p = cl.players.local, g = host.players.n2; p.hp = 100; p.ac.invulnerable = false;
      const shot = () => ({ kind: 'eround', dmg: 10, life: 2, blast: 0, pos: { x: p.ac.pos.x, y: p.ac.pos.y + 60, z: p.ac.pos.z }, vel: { x: 0, y: -300, z: 0 } }); // von oben, damit kein Hang im Weg ist
      W.netApply(cl, 1, { k: 's', a: ['eround', p.ac.pos.x, p.ac.pos.y + 60, p.ac.pos.z, 0, -300, 0, 2], s: { dmg: 10 } }); host.shots.push(Object.assign({ id: host.nextId++, owner: 0 }, shot()));
      g.hp = 100; for (let i = 0; i < 30; i++) { W.step(cl, { local: IN }, DT); W.step(host, {}, DT); cl.mp.out.length = 0; host.mp.out.length = 0; }
      ok(p.hp < 100 && g.hp === 100, `Mehrspieler: Gegnerfeuer trifft nur auf dem Rechner des Getroffenen (Gast ${p.hp.toFixed(0)} %, Abbild beim Host unberuehrt)`);
      const solo = W.netWorld(cp(W.netSnap(host))), sp = W.addPlayer(solo, 'local', L(1)), fl = solo.targets.find((q) => q.type === 'flak' && q.alive);
      sp.ac.pos = { x: fl.x, y: fl.y + 400, z: fl.z + 300 }; sp.ac.onGround = false; sp.ac.gear = false; sp.ac.vel = { x: 0, y: 0, z: 0 };
      let er = 0; for (let i = 0; i < 8 * 60; i++) { sp.ac.pos = { x: fl.x, y: fl.y + 400, z: fl.z + 300 }; W.step(solo, { local: IN }, DT); er += solo.shots.filter((q) => q.kind === 'eround').length; }
      solo.mp.host = true; let erH = 0; for (let i = 0; i < 8 * 60; i++) { sp.ac.pos = { x: fl.x, y: fl.y + 400, z: fl.z + 300 }; W.step(solo, { local: IN }, DT); erH += solo.shots.filter((q) => q.kind === 'eround').length; }
      ok(er === 0 && erH > 0 && solo.mp.out.some((m) => m.k === 'e' && m.i > 0 && m.r >= 0) && !solo.mp.out.some((m) => m.k === 's' && m.a[0] === 'eround'), 'Mehrspieler: ohne Host-Rolle feuert kein Gegner; wer Host wird, uebernimmt das Gegnerfeuer und meldet nur Schuetze, Ziel und Wuerfelwert');
      { // derselbe Schuss auf jedem Rechner: Host rechnet ihn, der Gast bekommt nur Schuetze, Raumnummer und Wuerfelwert
        const a = W.netWorld(cp(W.netSnap(host))), b = W.netWorld(cp(W.netSnap(host))); a.mp.num = 1; b.mp.num = 2;
        const pa = W.addPlayer(a, 'local', L(0)), pb = W.addPlayer(b, 'local', L(1)), fl2 = a.targets.find((q) => q.type === 'flak' && q.alive);
        W.netApply(a, 7, { k: 'p', name: 'B', num: 2, craft: pb.craft, stations: pb.stations, left: pb.left, gun: pb.gunType });
        const target = { x: fl2.x + 200, y: fl2.y + 300, z: fl2.z + 100 }; pb.ac.pos = Object.assign({}, target); pb.ac.vel = { x: 120, y: 0, z: 0 };
        const ra = a.players[W.netId(7)]; ra.ac.pos = Object.assign({}, target); ra.ac.vel = { x: 120, y: 0, z: 0 };
        const sa = W.enemyShot(a, fl2, ra, 4711), n0 = b.shots.length; a.mp.out.length = 0;
        W.netApply(b, 1, cp(W.netRounds([{ k: 'e', i: fl2.id, n: 2, r: 4711 }])[0])); const sb = b.shots[n0];
        const same = sb && Math.abs(sa.vel.x - sb.vel.x) < 1e-6 && Math.abs(sa.vel.y - sb.vel.y) < 1e-6 && Math.abs(sa.life - sb.life) < 1e-9 && sb.owner === 0 && sb.dmg > 0;
        const other = W.enemyShot(a, fl2, ra, 4712);
        ok(same && Math.abs(other.vel.x - sa.vel.x) + Math.abs(other.vel.y - sa.vel.y) > 1e-3, `Mehrspieler: Gegnerschuss aus Wuerfelwert, beim Gast genau derselbe Schuss (${JSON.stringify(W.netRounds([{ k: 'e', i: fl2.id, n: 2, r: 4711 }])[0]).length} Zeichen statt eines ganzen Geschosses)`); }
    }
    { // Nachschub auf Knopfdruck: ein zufaelliger Wurf, beim Gast mit denselben Kennungen
      const n = host.targets.length, nc = cl.targets.length, tr0 = host.trains.length, Te = TF.Terrain; host.mp.out.length = 0;
      const none = W.spawnWave(cl), r = W.spawnWave(host), neu = host.targets.slice(n), has = (ty) => neu.filter((t) => t.type === ty).length;
      const sent = host.mp.out.filter((m) => m.k === 't').length, msgs = 0; pump();
      const tr = host.trains[tr0], ctr = cl.trains[tr0], ground = neu.filter((t) => !W.TYPES[t.type].air && t.rs === undefined);
      ok(none === null && cl.targets.length === nc + neu.length && r && r.n === neu.length && has('lok') === 1 && has('halle') + has('baracke') === 1 && has('flak') >= 1 && has('panzer') >= 1 && has('jet') >= 1 && has('jagdpanzer') >= 1
        && ground.every((t) => !Te.isWater(t.x, t.z) && !Te.nearAirfield(t.x, t.z)) && new Set(host.targets.map((t) => t.id)).size === host.targets.length,
        `Nachschub auf Knopfdruck: ${r && r.text}`);
      ok(msgs === 0 && sent === neu.length && ctr && ctr.cars.join() === tr.cars.join() && cl.targets.slice(nc).every((t) => host.targets.find((q) => q.id === t.id && q.type === t.type)),
        'Mehrspieler: Nachschub wirft nur der Host, der Gast bekommt Gegner und Zug mit denselben Kennungen');
      for (let i = 0; i < 300; i++) { W.step(host, {}, DT); W.step(cl, {}, DT); } host.mp.out.length = 0;
      const lok = host.targets.find((t) => t.id === tr.cars[0]), clok = cl.targets.find((t) => t.id === tr.cars[0]);
      let waves = 1; while (W.spawnWave(host) && waves < 60) waves++;
      const al = host.targets.filter((t) => t.alive), c = (ty) => al.filter((t) => t.type === ty).length;
      ok(tr.speed > 1 && ctr.speed > 1 && Math.hypot(lok.x - clok.x, lok.z - clok.z) < 5 && waves > 3 && waves < 60 && c('jet') <= W.SPAWN.maxJets && c('jagdpanzer') <= W.SPAWN.maxTanks && c('heli') <= W.SPAWN.maxHelis && host.trains.filter((q) => q.cars.length).length <= W.SPAWN.maxTrains,
        `Nachschub: der neue Zug faehrt bei Host und Gast; nach ${waves} Wuerfen ist die Welt voll (${al.length} Ziele), Obergrenzen halten`);
      host.targets.length = n + neu.length; host.trains.length = tr0 + 1; host.mp.out.length = 0; // weitere Wuerfe wieder entfernen
    }
    { // Verstaerkung und Abgleich vom Host
      const n = cl.targets.length; host.base.timer = 0; host.mp.out.length = 0;
      host.players.local.ac.pos.y += 0; W.step(host, {}, DT);
      const spawned = host.mp.out.filter((m) => m.k === 't').length; pump();
      ok(spawned > 0 && cl.targets.length === n + spawned && cl.targets.slice(n).every((t) => host.targets.find((q) => q.id === t.id && q.type === t.type)) && cl.nextId > cl.targets[cl.targets.length - 1].id,
        `Mehrspieler: Verstaerkung des Hosts erscheint beim Gast mit denselben Kennungen (${spawned} neue Gegner)`);
      for (let i = 0; i < 120; i++) { W.step(host, {}, DT); host.mp.out.length = 0; }
      const j = host.targets.find((q) => q.type === 'jet' && q.alive), jc = cl.targets.find((q) => q.id === j.id), d0 = Math.hypot(j.x - jc.x, j.z - jc.z);
      const hurtT = host.targets.find((q) => q.type === 'panzer' && q.alive); hurtT.hp -= 5; const tc = cl.targets.find((q) => q.id === hurtT.id);
      W.netApply(cl, 1, cp(W.netSync(host, true))); W.netApply(cl, 1, cp(W.netSync(host, true)));
      ok(d0 > 50 && Math.hypot(j.x - jc.x, j.z - jc.z) < 1 && Math.abs(tc.hp - hurtT.hp) < 0.02 && Math.abs(cl.time - host.time) < 0.02,
        `Mehrspieler: der Abgleich holt bewegte Gegner und den Zustand der Ziele auf den Stand des Hosts (Jaeger ${d0.toFixed(0)} m daneben -> 0)`);
      { const tk = W.addPlayer(W.create({ seed: 7 }), 't', Object.assign({}, W.DEFAULT_LOADOUT, { craft: 'tank', stations: W.CRAFT.tank.demo.slice() })), w2 = { players: {}, targets: [] };
        for (let i = 0; i < 60; i++) F.step(tk.ac, { pitch: 0, roll: 0, yaw: 0, throttle: 1, drive: 1, steer: 0.3, turret: 0.5, elev: 0.2 }, DT, Te);
        const u = W.netState(tk), b = W.netPack(u), v = W.netUnpack(b), j = W.netPack(W.netState(host.players.local));
        const err = Math.max(...u.map((x, i) => Math.abs(x - v[i]) / (i < 3 ? 1 : i === 11 ? 1 : 1)));
        ok(b.length === 49 && j.length === 41 && err < 0.51 && Math.abs(u[0] - v[0]) < 0.01 && Math.abs(u[13] - v[13]) < 0.001 && Math.abs(u[6] - v[6]) < 0.0001 && v[11] >= u[11],
          `Mehrspieler: Lage binaer in ${j.length} Bytes (Panzer ${b.length}) statt 80, Ort und Lage bleiben genau`); }
      { const g = host.players.n2, me0 = host.players.local; me0.kills = 7; // Abschusszaehler: jeder zaehlt selbst, das Lagepaket traegt die Zahl
        const v = W.netUnpack(W.netPack(W.netState(me0))); W.netApply(cl, 1, { k: 'u', u: v });
        const tgt = host.targets.find((t) => t.alive && !W.TYPES[t.type].civil), k0 = g ? g.kills : 0;
        if (g) W.netApply(host, 2, { k: 'd', i: tgt.id, a: 1e6, o: 1 });
        const seen = Object.values(cl.players).find((q) => q.remote && q.kills === 7);
        ok(v[22] === 7 && !!seen && (!g || (g.kills === k0 && !tgt.alive)), `Mehrspieler: Abschuesse gehen im Lagepaket mit (7 kommen an), ein Abschuss des Mitspielers zaehlt nur bei ihm selbst`); }
      W.netLeave(host, 2); ok(!host.players.n2, 'Mehrspieler: wer geht, verschwindet aus der Welt');
    }
  }
  { // Durchsicht Dezember 2026: behobene Fehler
    const Te = TF.Terrain, none = Array(8).fill('none'), go = { pitch: 0, roll: 0, yaw: 0, throttle: 0 };
    const load = (craft, x) => Object.assign({}, W.DEFAULT_LOADOUT, { craft, stations: none.slice(), bay: 0 }, x);
    const mp = () => W.mpStart(W.create({ seed: 7, difficulty: 'aus' }), true);
    { const w = mp(); W.addPlayer(w, 'local', load('jet')); const a = [0, 500, 0, 0, -10, 0, 9]; let err = null;
      for (const [k, sub] of [['missile', 'x'], ['missile', 'constructor'], ['nuke', undefined], ['quatsch', 'aam']]) W.netApply(w, 'b', { k: 's', a: [k, ...a], s: { sub } });
      W.netApply(w, 'b', { k: 'p', craft: 'jet', stations: Array(8).fill('constructor') }); W.netApply(w, 'b', { k: 'c', c: { x: 0, z: 0, r: 4000, depth: 3000 } });
      try { for (let i = 0; i < 60; i++) W.step(w, { local: go }, DT); } catch (e) { err = e.message; }
      const bad = w.shots.length; W.netApply(w, 'b', { k: 's', a: ['missile', ...a], s: { sub: 'agm' } });
      ok(!err && !bad && w.shots.length === 1 && !w.players.nb && !w.craters.length, 'Mehrspieler: unbekannte Geschosse, Lasten und Krater werden verworfen, echte angenommen' + (err ? ' (' + err + ')' : '')); }
    { const A = mp(), B = mp(); let good = true;
      for (const type of ['hangar', 'halle', 'panzer']) { const t = A.targets.find((q) => q.type === type && q.alive); for (let i = 0; i < 400 && t.alive; i++) W.damageTarget(A, t, 110 * DT, 'local'); for (const m of A.mp.out.splice(0)) W.netApply(B, 'a', m); good = good && !t.alive && !B.targets.find((q) => q.id === t.id).alive; }
      ok(good, 'Mehrspieler: ein Abschuss mit dem Strahllaser kommt trotz gerundeter Schadenswerte an'); }
    { const w = mp(), p = W.addPlayer(w, 'local', load('jet', { gunType: 'laser' })); W.step(w, { local: Object.assign({}, go, { fire: true }) }, DT); const u = W.netUnpack(W.netPack(W.netState(p)));
      const v = mp(); W.netApply(v, 'a', { k: 'p', craft: 'jet', stations: none, gun: 'laser' }); W.netApply(v, 'a', { k: 'u', u }); W.step(v, {}, DT); const on = !!v.players.na.beamTo; u[12] &= ~32; W.netApply(v, 'a', { k: 'u', u }); W.step(v, {}, DT);
      ok(on && !v.players.na.beamTo, 'Mehrspieler: der Strahllaser eines Mitspielers ist zu sehen, solange er feuert'); }
    { const lost = (craft, y) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', load(craft, { infinite: true })); if (y) { p.ac.pos.y += y; p.ac.onGround = false; p.ac.vel = { x: 0, y: 0, z: -120 }; } p.hp = 0; let n = 0, ev = 0; for (; n < 60 * 90 && !p.ac.crashed; n++) { W.step(w, { a: go }, DT); ev += w.events.filter((e) => e.type === 'crash').length; w.events.length = 0; } return p.ac.crashed && ev === 1; };
      ok(lost('jet', 600) && lost('heli', 300) && lost('tank', 0), 'Freies Spiel: mit 0 Health ist Schluss, auch aus der Luft (kein endloses Abprallen)'); }
    { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', load('jet', { skills: { speed: 10 } })), q = W.addPlayer(w, 'b', load('jet'));
      for (const x of [p, q]) { x.ac.onGround = false; x.ac.gear = false; x.ac.pos.y = 900; x.ac.vel = { x: 0, y: 0, z: -130 }; } w.noBounds = true; const aim = { yaw: 0, pitch: 0 }, bim = { yaw: 0, pitch: 0 }, inp = () => ({ pitch: 0, roll: 0, yaw: 0, rudder: 0, throttle: 1, raw: { ws: 1, ad: 0, qe: 0, pg: 0 } });
      for (let i = 0; i < 60 * 60; i++) { W.step(w, { a: W.control(p, inp(), aim), b: W.control(q, inp(), bim) }, DT); w.events.length = 0; }
      ok(p.ac.speed > q.ac.speed * 1.2 && !p.ac.crashed, `Engine tuning wirkt auch im Flugzeug: Jet ${Math.round(q.ac.speed * 3.6)} km/h, Stufe 10 ${Math.round(p.ac.speed * 3.6)} km/h`); }
    { Te.key = null; W.create({ seed: 7 }); const el = Te.SITES.map((s) => s.elev).join(), n = Te.noise(1.3, 2.7); W.takeoff(load('star', { bay: 0 })); 
      ok(Te.SITES.map((s) => s.elev).join() === el && Te.noise(1.3, 2.7) === n, 'Messflug: Ortshoehen und Rauschen der Insel bleiben unveraendert'); }
    { const w = W.create({ seed: 7 }); Te.trees(); const a = Te.trees().list.map((t) => Math.round(t.x)).join(); const c = { x: 1500, z: 1500, r: 700, depth: 120 }; w.craters.push(c); Te.applyCrater(c); const snap = JSON.parse(JSON.stringify(W.netSnap(w))); Te.key = null; W.netWorld(snap);
      ok(Te.trees().list.map((t) => Math.round(t.x)).join() === a, 'Mehrspieler: nach einem Krater beitreten ergibt denselben Wald'); W.create({ seed: 7 }); }
    { const w = W.create({ mission: 'carrier', difficulty: 'aus' }), res = ['tank', 'bike'].map((craft, i) => { const p = W.addPlayer(w, 'c' + i, load(craft)); for (let k = 0; k < 60 * 40; k++) { const inp = { ['c' + i]: { pitch: 0, roll: 0, yaw: 0, throttle: 0, drive: 1, steer: k < 90 ? 1 : 0 } }; W.step(w, inp, DT); w.events.length = 0; } return p.ac.pos.y; });
      ok(res.every((y) => y > Te.AIRFIELD.elev), 'Traeger: Bodenfahrzeuge fahren nicht ueber die Deckkante'); }
    { const w = W.create({ seed: 7, difficulty: 'aus' }); ok(W.addPlayer(w, 'a', load('heli', { bay: 150 })).bay === 50 && W.addPlayer(w, 'b', load('bus', { bay: 150 })).bay === 100, 'Bombenschacht: beim Start hoechstens so viel, wie hineinpasst'); }
    { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', load('jet')), S = Te.AIRFIELD; let x0 = null; for (let x = -400; x < 400 && !x0; x += 10) for (let z = -1100; z < 1100; z += 10) if (W.inService(S.x + x, S.z + z)) { x0 = { x: S.x + x, z: S.z + z }; break; }
      p.ac.pos.x = x0.x; p.ac.pos.z = x0.z; p.fuel -= 300; let done = 0; for (let i = 0; i < 60 * 60; i++) { W.step(w, { a: go }, DT); done += w.events.filter((e) => /Service complete/.test(e.text || '')).length; w.events.length = 0; }
      ok(done === 1, 'Wartung meldet genau einmal, dass sie fertig ist'); }
    { const w = mp(); W.addPlayer(w, 'local', load('jet')); const t = w.targets.find((q) => q.alive && q.s !== undefined), x0 = t.x; w.mp.host = false;
      for (const y of [{ time: 'x', m: [[t.id, 1, 'a', 3, 0, 0]], tr: [5], b: [null, 1], h: true }, { time: null, m: 7, tr: 'x', b: 3, h: [[t.id]] }]) W.netApply(w, 'b', Object.assign({ k: 'y' }, y));
      W.step(w, { local: go }, DT); ok(isFinite(w.time) && Math.abs(t.x - x0) < 5 && w.targets.every((q) => isFinite(q.x + q.y + q.z)), 'Mehrspieler: ein kaputter Abgleich des Hosts wird verworfen');
      const snap = JSON.parse(JSON.stringify(W.netSnap(w))); snap.targets.push({ id: 9999, type: 'constructor' }); if (snap.trains) snap.trains[0].cars.push(12345); const v = W.netWorld(snap); let err = ''; W.addPlayer(v, 'local', load('jet'));
      try { for (let i = 0; i < 30; i++) W.step(v, { local: go }, DT); } catch (e) { err = e.message; } ok(!err && !v.targets.some((q) => q.id === 9999), 'Mehrspieler: eine Welt mit unbekannten Zielen und Wagen laeuft trotzdem ' + err); }
    { const w = mp(), p = W.addPlayer(w, 'local', load('jet', { infinite: true })), own = w.targets.length; p.ac.pos.y = 900; p.ac.onGround = false; p.ac.vel = { x: 0, y: 0, z: -130 }; let err = '', most = 0;
      try { for (let k = 0; k < 60; k++) { W.spawnWave(w); for (const t of w.targets.slice()) if (t.id >= w.firstExtra && t.alive) W.damageTarget(w, t, 1e6, 'local'); p.hp = 100; for (let i = 0; i < 5; i++) W.step(w, { local: go }, DT); w.events.length = 0; w.mp.out.length = 0; most = Math.max(most, w.targets.length); } } catch (e) { err = e.message; }
      ok(!err && w.targets.length <= own + W.WRECKS + 60 && w.targets.filter((t) => t.id < w.firstExtra).length === own, `Lange Runde: alte Wracks der Verstaerkung werden weggeraeumt (${own} Ziele der Insel, hoechstens ${most}) ` + err); }
    { const armed = (craft, type) => load(craft, { stations: W.craftDef(craft).x.map(() => type) }), run = (drop, craft, y) => { const w = W.create({ seed: 7, difficulty: 'aus' }), p = W.addPlayer(w, 'a', armed(craft, 'aam')); if (y) airborne(p, 5000, y, 5000, 130, 0); p.weapon = 'aam'; for (const q of w.targets) if (W.TYPES[q.type].air) { q.alive = false; q.hp = 0; } const y0 = p.ac.pos.y; let lit = null, sank = 0, s;
        for (let i = 0; i < 90; i++) { W.step(w, { a: Object.assign({}, idle, { launch: i === 0, drop }) }, DT); s = w.shots.find((q) => q.kind === 'missile') || s; if (s && s.drop > 0) sank = y0 - s.pos.y; if (lit === null && w.events.some((e) => e.type === 'ignite')) lit = i / 60; w.events.length = 0; }
        return { lit, sank, s, v: s ? M.len(s.vel) : 0 }; };
      const d = run(true, 'jet', 900), n = run(false, 'jet', 900), g = run(true, 'tank', 0);
      ok(d.lit > 0.4 && d.lit < 0.6 && d.sank > 1.5 && d.sank < 6 && d.v > 200, `Action cam: Lenkwaffe faellt ${d.sank.toFixed(1)} m, zuendet nach ${(d.lit || 0).toFixed(2)} s und beschleunigt auf ${Math.round(d.v)} m/s`);
      ok(n.lit === null && n.s && !n.s.drop && n.v > d.v, 'Ohne Action cam zuendet die Lenkwaffe sofort');
      ok(g.lit === null && g.s && !g.s.drop, 'Bodenfahrzeuge: auch mit Action cam sofortige Zuendung');
      const a = W.create({ seed: 7, difficulty: 'aus' }), pj = W.addPlayer(a, 'a', armed('jet', 'aam')), jet = a.targets.find((t) => t.type === 'jet'); for (const q of a.targets) if (W.TYPES[q.type].air && q !== jet) { q.alive = false; q.hp = 0; }
      airborne(pj, jet.x, jet.y, jet.z + 2500, 130, 0); pj.weapon = 'aam'; for (let i = 0; i < 60 * 10 && jet.alive; i++) { W.step(a, { a: Object.assign({}, idle, { launch: i === 0, drop: true }) }, DT); a.events.length = 0; }
      ok(!jet.alive, 'Action cam: die fallende Sidewinder trifft danach ihr Ziel');
      const w = mp(); W.addPlayer(w, 'local', load('jet')); W.netApply(w, 'b', { k: 's', a: ['missile', 0, 900, 0, 0, 0, -130, 20], s: { sub: 'agm', drop: 99, nx: 'x' } }); for (let i = 0; i < 40; i++) W.step(w, { local: go }, DT);
      const gh = w.shots.find((q) => q.ghost); ok(gh && gh.drop === 0 && isFinite(gh.pos.x + gh.pos.y + gh.pos.z), 'Mehrspieler: fallende Lenkwaffe eines Mitspielers zuendet auch hier, unsinnige Werte schaden nicht'); }
  }
  process.exitCode = failCountNow() ? 1 : 0;
}
function failCountNow() { return fail; }
