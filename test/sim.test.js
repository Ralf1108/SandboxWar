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
