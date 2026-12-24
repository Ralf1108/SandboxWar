// Sandbox War – Ton: alles wird im Browser erzeugt (Web Audio), es gibt keine Tondateien.
(function () {
  'use strict';
  const TF = globalThis.TF = globalThis.TF || {};
  const S = TF.Sound = { on: true };
  let ctx = null, master = null, noiseBuf = null, eng = null, last = {};
  try { S.on = localStorage.getItem('sandboxwar.sound') !== '0'; } catch (e) { /* privates Fenster */ }

  // Erst nach einer Eingabe des Spielers moeglich (Vorgabe der Browser)
  S.start = function () {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = S.on ? 0.8 : 0;
      const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      makeEngine();
    }
    if (ctx.state !== 'running') ctx.resume(); // auch 'interrupted' (iOS)
  };
  // Tab oder App im Hintergrund: der Bildtakt steht, Dauertoene (Triebwerk, Kanone) wuerden sonst weiterlaufen
  document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  S.set = function (on) {
    S.on = on; try { localStorage.setItem('sandboxwar.sound', on ? '1' : '0'); } catch (e) { /* egal */ }
    if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05);
  };
  S.toggle = () => { S.set(!S.on); return S.on; };

  // ---------- Bausteine ----------
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function noise(o) { // gefiltertes Rauschen: o = { type, f0, f1, q, a, d, vol, delay }
    const t = ctx.currentTime + (o.delay || 0), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.7;
    f.frequency.setValueAtTime(o.f0, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.a + o.d);
    env(g, t, o.a, o.vol, o.d); src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + o.a + o.d + 0.05);
  }
  function tone(o) { // o = { wave, f0, f1, a, d, vol, delay }
    const t = ctx.currentTime + (o.delay || 0), osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.wave || 'sine'; osc.frequency.setValueAtTime(o.f0, t); if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.a + o.d);
    env(g, t, o.a, o.vol, o.d); osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + o.a + o.d + 0.05);
  }
  const every = (key, secs) => { const t = ctx.currentTime; if (last[key] && t - last[key] < secs) return false; last[key] = t; return true; };

  // ---------- Dauertoene: Triebwerk, Fahrtwind, Kanone, Warnungen ----------
  function makeEngine() {
    const mk = (type, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = 0; o.connect(g); o.start(); return { o, g, vol }; };
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(master);
    const rumble = mk('sawtooth', 0.05), whine = mk('triangle', 0.035);
    rumble.g.connect(lp); whine.g.connect(master);
    const loop = (type, freq, q) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(); return { f, g }; };
    eng = { rumble, whine, jet: loop('bandpass', 1400, 0.6), wind: loop('lowpass', 500, 0.5), gun: loop('bandpass', 260, 1.2), gunOsc: mk('sawtooth', 0), beep: mk('square', 0), beam: mk('sawtooth', 0), beam2: mk('square', 0) };
    eng.beam.o.frequency.value = 140; eng.beam2.o.frequency.value = 283; eng.beam.g.connect(master); eng.beam2.g.connect(master); // Summen des Strahllasers
    eng.gunOsc.o.frequency.value = 65; eng.gunOsc.g.connect(lp); eng.beep.g.connect(master);
  }
  // Jedes Bild: p = eigener Spieler, inp = Eingaben, lock = Ziel erfasst, mute = Pause oder Bildschirm offen
  S.update = function (p, inp, lock, mute) {
    if (!ctx || !eng) return;
    const t = ctx.currentTime, set = (param, v, k) => param.setTargetAtTime(v, t, k || 0.08), ac = p && p.ac;
    if (!ac || mute || ac.crashed) { for (const k of ['rumble', 'whine', 'jet', 'wind', 'gun', 'gunOsc', 'beep', 'beam', 'beam2']) set(eng[k].g.gain, 0, 0.05); return; }
    const thr = p.fuel > 0 ? (ac.throttle === undefined ? inp.throttle || 0 : ac.throttle) : 0, v = ac.speed || 0;
    set(eng.rumble.o.frequency, 48 + thr * 55, 0.3); set(eng.rumble.g.gain, 0.03 + thr * 0.06, 0.3);
    set(eng.whine.o.frequency, 420 + thr * 900, 0.4); set(eng.whine.g.gain, 0.006 + thr * 0.022, 0.4);
    set(eng.jet.f.frequency, 700 + thr * 1500, 0.3); set(eng.jet.g.gain, 0.02 + thr * 0.11, 0.3);
    set(eng.wind.f.frequency, 250 + v * 5, 0.3); set(eng.wind.g.gain, Math.min(0.16, v * v / 250000), 0.3);
    // Kanone: tiefes Schnarren, solange gefeuert wird
    const firing = !!(inp && inp.fire) && p.gun > 0 && (!p.gunType || p.gunType === 'minigun');
    const beaming = !!p.beamTo; set(eng.beam.g.gain, beaming ? 0.06 : 0, 0.03); set(eng.beam2.g.gain, beaming ? 0.025 : 0, 0.03);
    if (beaming) eng.beam.o.frequency.value = 135 + Math.random() * 12; // Laser und Railgun haben eigene Einzeltoene
    set(eng.gun.g.gain, firing ? 0.5 : 0, 0.02); set(eng.gunOsc.g.gain, firing ? 0.22 : 0, 0.02);
    // Warntoene: Ueberziehen (schnelles Piepen), Zielerfassung (hoher Dauerton), wenig Treibstoff (langsames Piepen)
    const now = performance.now(), stall = !ac.onGround && Math.abs(ac.alpha || 0) > TF.Flight.Pof(ac).stall * 0.92;
    const low = p.fuel > 0 && p.fuel / (p.fuelMax || TF.Flight.Pof(ac).fuelMax) < 0.15;
    let f = 0, vol = 0;
    if (stall) { f = 1250; vol = Math.floor(now / 110) % 2 ? 0.06 : 0; }
    else if (lock) { f = 1750; vol = Math.floor(now / 70) % 2 ? 0.03 : 0.012; }
    else if (low) { f = 700; vol = now % 1400 < 160 ? 0.05 : 0; }
    if (f) eng.beep.o.frequency.setValueAtTime(f, t);
    set(eng.beep.g.gain, vol, 0.008);
  };

  // ---------- Ereignisse aus der Simulation ----------
  // dist = Abstand zum eigenen Flugzeug in m: leiser und (Schall braucht Zeit) spaeter
  const far = (dist) => ({ vol: 1 / (1 + dist / 350), delay: Math.min(6, dist / 340), lp: Math.max(0.2, 1 - dist / 5000) });
  // Suchkopfton in der Action cam: jeder Ton schwillt ueber 0,2 s an und bricht hart ab, flattert dabei mit 50 Hz (Saegezahn),
  // gleitet leicht nach oben und hat ein kurzes Echo. Mit sinkender Zeit bis zum Einschlag werden die Toene hoeher und folgen dichter
  // (8 s vor dem Einschlag: 1450 Hz, fast 3 s Pause; 4 s: 0,8 s; 2 s: 0,25 s; letzte Sekunde: Triller). Jeder Ton liegt genau eine Stufe (2,2 %) ueber dem vorigen, keine Stufe wird uebersprungen. eta = null: aus.
  const sk = { wait: 0, n: 0, bus: null };
  S.seeker = function (eta, dt) {
    if (!ctx || eta === null || eta === undefined) { sk.wait = 0; sk.n = 0; return; }
    sk.wait -= dt; if (sk.wait > 0) return;
    const f = Math.min(2900, 1450 * Math.pow(1.022, sk.n++)), period = Math.min(3, 0.07 + 0.045 * eta * eta), len = Math.min(0.2, period * 0.6); // Abstand waechst quadratisch mit der Restzeit: weit weg fast 3 s Pause, am Ende ein Triller
    sk.wait = period;
    if (!sk.bus) { // Echo: zwei leise Wiederholungen nach 45 und 90 ms
      sk.bus = ctx.createGain(); sk.bus.connect(master);
      const d = ctx.createDelay(0.5), fb = ctx.createGain(), wet = ctx.createGain(); d.delayTime.value = 0.045; fb.gain.value = 0.38; wet.gain.value = 0.42;
      sk.bus.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(master);
    }
    const t = ctx.currentTime, g = ctx.createGain(), trem = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01); g.gain.linearRampToValueAtTime(0.2, t + len - 0.008); g.gain.linearRampToValueAtTime(0.0001, t + len); // Anschwellen, harter Abbruch
    trem.gain.value = 0.66; lfo.type = 'sawtooth'; lfo.frequency.value = 50; lg.gain.value = 0.34; lfo.connect(lg); lg.connect(trem.gain); lfo.start(t); lfo.stop(t + len + 0.02); // Flattern
    trem.connect(g); g.connect(sk.bus);
    for (const [mul, vol] of [[1, 1], [2, 0.2], [3, 0.12]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; og.gain.value = vol;
      o.frequency.setValueAtTime(f * mul * 0.985, t); o.frequency.linearRampToValueAtTime(f * mul * 1.015, t + len); o.connect(og); og.connect(trem); o.start(t); o.stop(t + len + 0.02); }
  };
  S.explosion = function (dist, size) {
    if (!ctx || !every('ex', 0.05)) return;
    const a = far(dist), big = Math.min(2, (size || 20) / 25);
    noise({ f0: 1800 * a.lp, f1: 60, a: 0.005, d: 0.9 + big * 0.5, vol: 0.9 * a.vol, delay: a.delay });
    tone({ f0: 110, f1: 32, a: 0.005, d: 0.6 + big * 0.3, vol: 0.7 * a.vol, delay: a.delay });
  };
  // Abschuss eines Ziels: harter Knall, Druckwelle, tiefer Schlag, Nachgrollen und prasselnde Truemmer (alles erzeugt, keine Datei)
  S.blast = function (dist, big) {
    if (!ctx || !every('bl', 0.08)) return;
    const a = far(dist), k = big ? 1.35 : 1, v = a.vol, d0 = a.delay;
    noise({ type: 'highpass', f0: 2500, f1: 900, q: 0.7, a: 0.001, d: 0.09, vol: 1.1 * v * a.lp, delay: d0 });                 // Knall
    noise({ f0: 4200 * a.lp, f1: 140, a: 0.002, d: 0.55 * k, vol: 1.2 * v, delay: d0 });                                         // Druckwelle
    noise({ f0: 600, f1: 45, a: 0.01, d: 2.0 * k, vol: 0.9 * v, delay: d0 + 0.03 });                                             // Nachgrollen
    tone({ f0: 150, f1: 26, a: 0.004, d: 0.9 * k, vol: 1.0 * v, delay: d0 });                                                    // tiefer Schlag
    tone({ wave: 'triangle', f0: 62, f1: 24, a: 0.02, d: 1.5 * k, vol: 0.7 * v, delay: d0 + 0.05 });                            // Bassnachhall
    noise({ f0: 900, f1: 80, a: 0.01, d: 0.7 * k, vol: 0.45 * v, delay: d0 + 0.16 }); noise({ f0: 500, f1: 60, a: 0.01, d: 0.9 * k, vol: 0.3 * v, delay: d0 + 0.34 }); // Echo der Explosion
    for (let i = 0; i < (big ? 9 : 6); i++) noise({ type: 'bandpass', f0: 1200 + Math.random() * 2600, f1: 700, q: 2, a: 0.002, d: 0.05 + Math.random() * 0.08, vol: (0.28 - i * 0.02) * v * a.lp, delay: d0 + 0.22 + i * 0.11 + Math.random() * 0.08 }); // Truemmer
  };
  S.nuke = function (dist) {
    if (!ctx) return;
    const d = Math.min(6, dist / 340);
    noise({ f0: 2500, f1: 40, a: 0.02, d: 7, vol: 1, delay: d });
    tone({ f0: 70, f1: 22, a: 0.05, d: 8, vol: 0.9, delay: d });
    noise({ f0: 160, a: 2, d: 12, vol: 0.5, delay: d + 0.5 }); // langes Grollen
  };
  // Pfeifen der fallenden Bombe: hoch und leise beginnend, faellt in der Tonhoehe und wird lauter, bis zum
  // Einschlag. fall = Fallzeit in s; bei langen Faellen (Kernwaffen am Schirm) pfeift nur das letzte Stueck.
  S.bombFall = function (fall, heavy) {
    if (!ctx || !(fall > 0.4)) return;
    const len = Math.min(fall, 7), t0 = ctx.currentTime + (fall - len), t1 = t0 + len;
    const osc = ctx.createOscillator(), vib = ctx.createOscillator(), vibG = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    const top = heavy ? 1300 : 1900, low = heavy ? 260 : 380;
    osc.type = 'sine'; osc.frequency.setValueAtTime(top, t0); osc.frequency.exponentialRampToValueAtTime(low, t1);
    vib.frequency.value = 6; vibG.gain.value = heavy ? 9 : 14; vib.connect(vibG); vibG.connect(osc.frequency); // leichtes Flattern
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.4;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + len * 0.3);
    g.gain.exponentialRampToValueAtTime(0.16, t1 - 0.05); g.gain.linearRampToValueAtTime(0.0001, t1);
    osc.connect(f); f.connect(g); g.connect(master);
    osc.start(t0); vib.start(t0); osc.stop(t1 + 0.05); vib.stop(t1 + 0.05);
    noise({ type: 'bandpass', f0: 2500, f1: 700, q: 1.2, a: len * 0.8, d: len * 0.2, vol: 0.05, delay: fall - len }); // Luftrauschen
  };
  S.play = function (name, dist) {
    if (!ctx) return;
    const a = far(dist || 0);
    if (name === 'laser') { tone({ wave: 'sawtooth', f0: 1900, f1: 240, a: 0.002, d: 0.16, vol: 0.22 }); tone({ wave: 'square', f0: 950, f1: 160, a: 0.002, d: 0.12, vol: 0.1 }); }
    if (name === 'rail') { tone({ wave: 'sine', f0: 180, f1: 2600, a: 0.01, d: 0.12, vol: 0.25 }); noise({ type: 'bandpass', f0: 3000, f1: 400, q: 0.8, a: 0.004, d: 0.5, vol: 0.6, delay: 0.1 }); tone({ wave: 'sine', f0: 70, f1: 30, a: 0.005, d: 0.6, vol: 0.5, delay: 0.1 }); }
    if (name === 'bay') { noise({ type: 'lowpass', f0: 500, a: 0.02, d: 0.25, vol: 0.25 }); }
    if (name === 'release') { tone({ wave: 'square', f0: 170, f1: 90, a: 0.002, d: 0.08, vol: 0.25 }); noise({ type: 'highpass', f0: 1800, a: 0.002, d: 0.06, vol: 0.2 }); }
    else if (name === 'rocket') { if (every('rk', 0.06)) { noise({ type: 'bandpass', f0: 900, f1: 4200, q: 1, a: 0.015, d: 0.3, vol: 0.55 }); noise({ type: 'bandpass', f0: 3600, f1: 700, q: 0.8, a: 0.1, d: 0.6, vol: 0.3, delay: 0.15 }); } } // kurzes Zischen, das hochzieht und verklingt
    else if (name === 'boost') { noise({ type: 'lowpass', f0: 300, f1: 1400, a: 0.08, d: 1.3, vol: 0.7 }); tone({ wave: 'sawtooth', f0: 55, f1: 95, a: 0.05, d: 1.1, vol: 0.25 }); }
    else if (name === 'missile') { // Start einer Lenkwaffe: Zuendknall, dann ein scharfes Zischen, das schnell hochzieht und sich entfernt (wie eine Silvesterrakete)
      noise({ type: 'highpass', f0: 1800, f1: 700, q: 0.7, a: 0.001, d: 0.07, vol: 0.9 });                    // Zuendknall
      tone({ f0: 130, f1: 40, a: 0.004, d: 0.35, vol: 0.6 });                                                  // Stoss
      noise({ type: 'bandpass', f0: 700, f1: 5200, q: 1.1, a: 0.03, d: 0.55, vol: 1.0, delay: 0.02 });         // Zischen zieht hoch
      noise({ type: 'highpass', f0: 3000, f1: 6500, q: 0.7, a: 0.05, d: 0.9, vol: 0.45, delay: 0.03 });        // Fauchen des Triebwerks
      noise({ type: 'bandpass', f0: 4200, f1: 900, q: 0.9, a: 0.25, d: 1.3, vol: 0.4, delay: 0.3 });           // entfernt sich: wird dumpfer und leiser
      tone({ wave: 'sawtooth', f0: 520, f1: 2600, a: 0.02, d: 0.4, vol: 0.05, delay: 0.02 });                  // Pfeifen im Zischen
      noise({ f0: 400, f1: 70, a: 0.05, d: 1.1, vol: 0.35, delay: 0.05 });                                     // Grollen
    }
    else if (name === 'nolock') { tone({ wave: 'square', f0: 220, a: 0.005, d: 0.12, vol: 0.12 }); tone({ wave: 'square', f0: 180, a: 0.005, d: 0.16, vol: 0.12, delay: 0.14 }); }
    else if (name === 'hit') { if (every('hit', 0.07)) { noise({ type: 'bandpass', f0: 2200, q: 3, a: 0.001, d: 0.12, vol: 0.6 }); tone({ wave: 'triangle', f0: 620, f1: 240, a: 0.001, d: 0.18, vol: 0.3 }); } }
    else if (name === 'spark') { if (every('sp', 0.05)) noise({ type: 'bandpass', f0: 3200, q: 4, a: 0.001, d: 0.07, vol: 0.25 * a.vol, delay: a.delay }); }
    else if (name === 'puff') { if (every('pf', 0.05)) noise({ f0: 900, f1: 200, a: 0.002, d: 0.1, vol: 0.2 * a.vol, delay: a.delay }); }
    else if (name === 'flak') { if (every('fl', 0.08)) noise({ f0: 1200, f1: 150, a: 0.002, d: 0.3, vol: 0.6 * a.vol, delay: a.delay }); }
    else if (name === 'crash') { noise({ f0: 3000, f1: 80, a: 0.005, d: 2.2, vol: 1 }); tone({ f0: 90, f1: 28, a: 0.005, d: 1.5, vol: 0.9 }); }
    else if (name === 'gear') { tone({ wave: 'sawtooth', f0: 85, f1: 110, a: 0.05, d: 0.9, vol: 0.12 }); tone({ wave: 'square', f0: 120, f1: 60, a: 0.002, d: 0.09, vol: 0.25, delay: 0.95 }); }
    else if (name === 'weapon' || name === 'click') tone({ wave: 'square', f0: 900, a: 0.001, d: 0.04, vol: 0.08 });
    else if (name === 'reward') { tone({ wave: 'triangle', f0: 880, a: 0.005, d: 0.12, vol: 0.07, delay: 1.1 }); tone({ wave: 'triangle', f0: 1320, a: 0.005, d: 0.22, vol: 0.07, delay: 1.2 }); } // leise und erst nach der Explosion
    else if (name === 'fine') { tone({ wave: 'sawtooth', f0: 220, f1: 150, a: 0.005, d: 0.35, vol: 0.14 }); }
    else if (name === 'won') [523, 659, 784, 1047].forEach((f, i) => tone({ wave: 'triangle', f0: f, a: 0.01, d: 0.35, vol: 0.16, delay: i * 0.16 }));
    else if (name === 'service') { if (every('sv', 0.5)) { noise({ type: 'bandpass', f0: 1500, q: 2, a: 0.01, d: 0.25, vol: 0.12 }); tone({ wave: 'square', f0: 300, a: 0.002, d: 0.03, vol: 0.06, delay: 0.3 }); } }
  };
})();
