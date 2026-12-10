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
    F.step(ac, { pitch: 0, roll: 0, yaw: 0, throttle: 0.42 }, DT, Te);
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
  ok(ac.speed > 170 && ac.speed < 230, `Hoechstfahrt plausibel (${ac.speed.toFixed(0)} m/s)`);
  const yaw0 = M.toEuler(ac.q).yaw;
  let turned = 0, prev = yaw0;
  for (let t = 0; t < 8; t += DT) { // Rechtskurve mit 60 Grad Querlage
    const e = M.toEuler(ac.q);
    F.step(ac, { pitch: 0.55, roll: M.clamp((-1.05 - e.roll) * -2, -1, 1), yaw: 0, throttle: 1 }, DT, Te);
    const y = M.toEuler(ac.q).yaw; let d = y - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    turned += d; prev = y;
  }
  ok(turned < -1.2 && turned > -3 && ac.gload < 6.8, `Rechtskurve dreht den Kurs (${(-turned * 57.3).toFixed(0)} Grad in 8 s, ${ac.gload.toFixed(1)} g)`);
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
  const fresh = () => { const w = W.create({ seed: 7 }); const p = W.addPlayer(w, 'a'); return { w, p }; };
  const airborne = (p, x, y, z, v, pitch) => { p.ac.pos = { x, y, z }; p.ac.q = M.fromEuler(0, pitch || 0, 0);
    p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), v); p.ac.onGround = false; p.ac.gear = false; };

  { const { w, p } = fresh();
    ok(w.targets.length === 26 && w.targets.filter((t) => W.TYPES[t.type].air).length === 4, `26 Ziele (davon 4 in der Luft)`);
    ok(W.count(p, 'bomb') === 2 && W.count(p, 'rockets') === 14 && W.count(p, 'agm') === 2 && W.count(p, 'arm') === 1 && W.count(p, 'aam') === 2 && W.count(p, 'cluster') === 1 && p.ac.mass > F.P.emptyMass + 2000,
      `Standardbeladung auf 10 Stationen, ${p.ac.mass.toFixed(0)} kg`); }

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
    ok(W.count(p, 'bomb') === 1, 'Bombe verbraucht');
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
    const d = 1200, h = 300;
    p.ac.pos = { x: t.x, y: t.y + h, z: t.z + d }; p.ac.q = M.fromEuler(0, -Math.atan2(h - 5, d), 0);
    p.ac.vel = M.mul(M.rot(p.ac.q, { x: 0, y: 0, z: -1 }), 130); p.ac.onGround = false; p.ac.gear = false;
    p.weapon = 'rockets';
    for (let i = 0; i < 60 * 4 && t.alive; i++) W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0.4, release: i < 90 } }, DT);
    ok(W.count(p, 'rockets') < 14 && !t.alive, `Raketen zerstoeren die Halle (${14 - W.count(p, 'rockets')} Raketen)`);
  }
  { // Maverick erfasst und trifft einen fahrenden Panzer
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'panzer');
    airborne(p, t.x + 300, t.y + 600, t.z + 3500, 130, -0.12); p.weapon = 'agm';
    ok(W.findLock(w, p, 'agm') !== null && W.findLock(w, p, 'aam') === null, 'Maverick erfasst Bodenziel, Sidewinder nicht');
    const lock = W.findLock(w, p, 'agm');
    for (let i = 0; i < 60 * 25 && lock.alive; i++) W.step(w, { a: Object.assign({}, idle, { release: i === 0 }) }, DT);
    ok(!lock.alive && W.count(p, 'agm') === 1, 'Maverick zerstoert das erfasste Ziel (' + W.TYPES[lock.type].name + ')');
  }
  { // HARM nimmt nur Radarziele
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'radar');
    airborne(p, t.x, t.y + 700, t.z + 4000, 130, -0.15); p.weapon = 'arm';
    const lock = W.findLock(w, p, 'arm');
    ok(lock && W.TYPES[lock.type].radar, 'HARM erfasst ein Radarziel (' + (lock && W.TYPES[lock.type].name) + ')');
    for (let i = 0; i < 60 * 20 && lock.alive; i++) W.step(w, { a: Object.assign({}, idle, { release: i === 0 }) }, DT);
    ok(!lock.alive, 'HARM zerstoert es');
  }
  { // Sidewinder gegen Hubschrauber; ohne Erfassung kein Start
    const { w, p } = fresh(); const t = w.targets.find((q) => q.type === 'heli');
    W.step(w, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
    airborne(p, t.x, t.y + 100, t.z + 2500, 130, 0); p.weapon = 'aam';
    for (let i = 0; i < 60 * 15 && t.alive; i++) W.step(w, { a: Object.assign({}, idle, { release: i === 0 }) }, DT);
    ok(!t.alive && W.count(p, 'aam') === 1, 'Sidewinder schiesst den Hubschrauber ab');
    { const { w: w3, p: p3 } = fresh(); const j = w3.targets.find((q) => q.type === 'jet'); W.step(w3, { a: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: true } }, DT);
      airborne(p3, j.x, j.y, j.z + 3000, 150, 0); p3.weapon = 'aam';
      for (let i = 0; i < 60 * 20 && j.alive; i++) W.step(w3, { a: Object.assign({}, idle, { release: i % 120 === 0 }) }, DT);
      ok(!j.alive, 'Sidewinder holt ein Jagdflugzeug ein (' + (2 - W.count(p3, 'aam')) + ' verschossen)');
      ok(W.allowed(0).join() === 'none,aam' && W.allowed(3).length === 7, 'Fluegelspitzen nehmen nur Sidewinder'); }
    const { w: w2, p: p2 } = fresh(); airborne(p2, 5000, 900, 5000, 130, 0); p2.q; p2.ac.q = M.fromEuler(Math.PI, 0, 0); p2.weapon = 'agm';
    W.step(w2, { a: Object.assign({}, idle, { release: true }) }, DT);
    ok(W.count(p2, 'agm') === 2 && w2.events.some((e) => e.type === 'nolock'), 'ohne Erfassung bleibt die Lenkwaffe am Flugzeug');
  }
  { // Streubombe zerlegt sich und trifft die geparkten Lastwagen
    const w = W.create({ seed: 7 }); const p = W.addPlayer(w, 'a', { stations: ['none', 'cluster', 'none', 'none', 'none', 'none', 'none', 'none', 'cluster', 'none'], gunFull: false });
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
  process.exitCode = failCountNow() ? 1 : 0;
}
function failCountNow() { return fail; }
