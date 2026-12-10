// Sandbox War – Gelaende: Hoehenkarte einer erfundenen Insel, aus einem Startwert berechnet.
// Laeuft in Browser und Node. Gleicher Startwert = gleiche Welt (wichtig fuer Mehrspieler).
(function (G) {
  'use strict';
  const TF = (G.TF = G.TF || {});
  const Te = (TF.Terrain = {});

  Te.SIZE = 12800;          // Kantenlaenge der Karte in m
  Te.CELL = 50;             // Rasterweite
  Te.N = Te.SIZE / Te.CELL + 1;
  Te.SEA = 0;               // Meereshoehe

  // Grundrisse (Layouts): jede Insel hat eigenen Flugplatz, Orte, Bahnring und Strasse. Te.use() schaltet um;
  // Te.AIRFIELD, Te.SITES, Te.TOWNS, Te.RAIL, Te.ROAD zeigen immer auf den aktiven Grundriss.
  // SITES: [0] Depot, [1] Stellung mit Radar, 'basis' Militaerbasis, 'outpost' Aussenposten; TOWNS verweisen per Index.
  // land(x, z, noise) -> 0 (Meer) .. 1 (Land). peak: Hoehe der Berge. trains: Zuege auf dem Ring. bridges: Paare von Orten.
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  Te.LAYOUTS = {
    classic: {
      AIRFIELD: { x: 0, z: 2600, halfLen: 1000, halfWid: 23, elev: 12, flatX: 320, flatZ: 1250 }, // Bahn in Nord-Sued-Richtung (entlang z)
      SITES: [
        { name: 'depot', x: -900, z: -2700, r: 260 },
        { name: 'dorf', x: 1500, z: -1300, r: 320 },
        { name: 'stadt', x: -2400, z: 400, r: 340 },
        { name: 'hafen', x: 2500, z: 1700, r: 230 },
        { name: 'ost', x: 3000, z: -600, r: 250 },
        { name: 'west', x: -3300, z: -1900, r: 230 },
        { name: 'basis', x: 900, z: -3750, r: 330 }, // Militaerbasis: Hangars, von hier starten Jaeger und Jagdpanzer
      ],
      // Zivile Orte: Haeuserraster (cols x rows im Abstand gap), in der Mitte Hochhaeuser
      TOWNS: [
        { site: 2, name: 'Town', cols: 8, rows: 6, gap: 62, towers: 6 },
        { site: 3, name: 'Harbour', cols: 5, rows: 4, gap: 58, towers: 0 },
        { site: 4, name: 'Eastfield', cols: 5, rows: 5, gap: 58, towers: 2 },
        { site: 5, name: 'Westport', cols: 4, rows: 4, gap: 58, towers: 0 },
      ],
      // Bahnstrecke: geschlossener Ring von Ort zu Ort (stop: Bahnhof mit Namen, house: Bahnhofsgebaeude steht dort)
      RAIL: [
        { x: -2400, z: 670, stop: 'Town', house: true }, { x: -3050, z: -300 }, { x: -3300, z: -1630, stop: 'Westport', house: true }, { x: -2700, z: -2500 }, { x: -1700, z: -3050 },
        { x: -900, z: -3010, stop: 'Depot' }, { x: 100, z: -3380 }, { x: 900, z: -3380, stop: 'Base' }, { x: 2000, z: -2900 }, { x: 2800, z: -1700 },
        { x: 3000, z: -890, stop: 'Eastfield', house: true }, { x: 3420, z: -500 }, { x: 3350, z: 500 }, { x: 2500, z: 1430, stop: 'Harbour', house: true }, { x: 1400, z: 1250 }, { x: 0, z: 950 }, { x: -1300, z: 1200 },
      ],
      ROAD: [{ x: 3300, z: -3900 }, { x: 2500, z: -2900 }, { x: 1900, z: -1900 }, { x: 1500, z: -1300 }, { x: 700, z: -1500 }, { x: -100, z: -2200 }, { x: -900, z: -2700 }],
      trains: 2, peak: 520, bridges: [],
      land: (x, z, noise) => sm(5900, 4500, Math.hypot(x, z) + (noise(x / 1700 + 9, z / 1700 + 4) - 0.5) * 1600),
    },
    // Zwillingsinsel: ein gewundener Meeresarm ("Fluss") trennt West- und Ostinsel, die Bahn quert ihn auf zwei Daemmen
    twin: {
      AIRFIELD: { x: 2900, z: 1400, halfLen: 1000, halfWid: 23, elev: 12, flatX: 320, flatZ: 1250 },
      SITES: [
        { name: 'depot', x: -3600, z: 1500, r: 260 },
        { name: 'dorf', x: -2300, z: -900, r: 320 },
        { name: 'stadt', x: -1500, z: 1700, r: 340 },
        { name: 'hafen', x: 1500, z: -1500, r: 230 },
        { name: 'ost', x: -2600, z: -2900, r: 250 },
        { name: 'west', x: -4300, z: -500, r: 230 },
        { name: 'basis', x: 3300, z: -2400, r: 330 },
      ],
      TOWNS: [
        { site: 2, name: 'Kingsford', cols: 8, rows: 6, gap: 62, towers: 6 },
        { site: 3, name: 'Quayside', cols: 5, rows: 4, gap: 58, towers: 0 },
        { site: 4, name: 'Northam', cols: 5, rows: 5, gap: 58, towers: 2 },
        { site: 5, name: 'Westerly', cols: 4, rows: 4, gap: 58, towers: 0 },
      ],
      RAIL: [
        { x: -1500, z: 1970, stop: 'Kingsford', house: true }, { x: -2600, z: 2050 }, { x: -3600, z: 1810, stop: 'Depot' }, { x: -4350, z: 900 }, { x: -4020, z: -500, stop: 'Westerly', house: true },
        { x: -3700, z: -1900 }, { x: -2600, z: -2620, stop: 'Northam', house: true }, { x: -1400, z: -3000 }, { x: 600, z: -2850 }, { x: 1500, z: -1770, stop: 'Quayside', house: true },
        { x: 2400, z: -2250 }, { x: 3300, z: -2030, stop: 'Base' }, { x: 3950, z: -1000 }, { x: 2900, z: -400 }, { x: 1900, z: 400 }, { x: 1700, z: 1500 }, { x: 700, z: 2200 }, { x: -400, z: 2250 },
      ],
      ROAD: [{ x: -1500, z: -200 }, { x: -2200, z: 300 }, { x: -3000, z: 800 }, { x: -3600, z: 1500 }],
      trains: 2, peak: 640, bridges: [],
      land: (x, z, noise) => {
        const q = Math.hypot(x / 5600, (z + 300) / 4200) + (noise(x / 1500 + 3, z / 1500 + 8) - 0.5) * 0.28;
        const c = 200 + 500 * Math.sin(z / 1400) + (noise(x / 900 + 1, z / 900 + 5) - 0.5) * 260; // Mittellinie des Meeresarms
        return Math.min(sm(1.0, 0.8, q), sm(170, 430, Math.abs(x - c)));
      },
    },
    // Inselgruppe: Start vom Flugzeugtraeger im Sueden; kleine Inseln, drei davon mit Bruecken verbunden
    isles: {
      AIRFIELD: { x: 0, z: 4300, halfLen: 700, halfWid: 23, elev: 22, flatX: 100, flatZ: 760, carrier: true, margin: 0, svc: [-92, -34, -60, 360] },
      ISLANDS: [{ x: -1500, z: -1200, r: 1900 }, { x: 1600, z: -2000, r: 1100 }, { x: 2500, z: 0, r: 850 }, { x: -4100, z: 500, r: 800 }, { x: -300, z: 1500, r: 650 }, { x: -4300, z: -2600, r: 750 }, { x: 4300, z: -1500, r: 650 }],
      SITES: [
        { name: 'depot', x: -2100, z: -1900, r: 240 },
        { name: 'dorf', x: 2500, z: 0, r: 250 },
        { name: 'stadt', x: -4100, z: 500, r: 250 },
        { name: 'hafen', x: -900, z: -500, r: 230 },
        { name: 'basis', x: 1600, z: -2000, r: 330 },
        { name: 'outpost', x: -300, z: 1500, r: 200 },
        { name: 'outpost', x: -4300, z: -2600, r: 200 },
        { name: 'outpost', x: 4300, z: -1500, r: 200 },
      ],
      TOWNS: [
        { site: 2, name: 'Palm Cove', cols: 5, rows: 4, gap: 58, towers: 0 },
        { site: 3, name: 'Port Reya', cols: 5, rows: 5, gap: 58, towers: 2 },
      ],
      RAIL: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const a = (i / 12) * Math.PI * 2, p = { x: Math.round(-1500 + Math.sin(a) * 1380), z: Math.round(-1200 + Math.cos(a) * 1380) };
        if (i === 0) { p.stop = 'Port Reya'; p.house = true; } if (i === 7) p.stop = 'Depot'; return p; }),
      ROAD: [{ x: -700, z: -2000 }, { x: -1300, z: -1300 }, { x: -1900, z: -1500 }, { x: -2100, z: -1900 }],
      trains: 1, peak: 300, bridges: [[0, 1], [1, 2], [0, 3]], // Paare aus ISLANDS
      land(x, z, noise) { let m = 0; const w = (noise(x / 700 + 2, z / 700 + 6) - 0.5) * 320;
        for (const I of this.ISLANDS) m = Math.max(m, sm(I.r + 110, I.r - 110, Math.hypot(x - I.x, z - I.z) + w)); return m; },
    },
  };
  Te.use = function (name) { const L = Te.LAYOUTS[name] ? name : 'classic'; Te.layout = L; Te.L = Te.LAYOUTS[L];
    for (const k of ['AIRFIELD', 'SITES', 'TOWNS', 'RAIL', 'ROAD']) Te[k] = Te.L[k]; return Te.L; };
  Te.use('classic');
  Te.railLength = () => Te.RAIL.reduce((s, p, i, R) => { const q = R[(i + 1) % R.length]; return s + Math.hypot(q.x - p.x, q.z - p.z); }, 0);
  // Punkt auf dem Ring nach Weglaenge s (laeuft um), mit Fahrtrichtung
  Te.railPoint = function (s) {
    const R = Te.RAIL, total = Te.railLength(); s = ((s % total) + total) % total;
    for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (s <= L || i === R.length - 1) { const t = Math.min(1, s / L); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: Math.atan2(-(b.x - a.x), -(b.z - a.z)) }; }
      s -= L;
    }
  };
  Te.railStops = function () { let s = 0; const out = []; Te.RAIL.forEach((p, i, R) => { if (p.stop) out.push({ s, name: p.stop, house: !!p.house, x: p.x, z: p.z }); const q = R[(i + 1) % R.length]; s += Math.hypot(q.x - p.x, q.z - p.z); }); return out; };

  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  Te.smooth = smooth;

  function makeNoise(seed) {
    const hash = (ix, iz) => {
      let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };
    const value = (x, z) => {
      const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
      const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
      const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    return (x, z) => { // 5 Oktaven, Ergebnis etwa 0..1
      let s = 0, amp = 0.5, f = 1;
      for (let o = 0; o < 5; o++) { s += value(x * f, z * f) * amp; amp *= 0.5; f *= 2.03; }
      return s / 0.96875;
    };
  }

  // Abstand zu einem achsparallelen Rechteck (0 = innen)
  const rectDist = (x, z, cx, cz, hx, hz) => Math.hypot(Math.max(0, Math.abs(x - cx) - hx), Math.max(0, Math.abs(z - cz) - hz));

  // Baeume: feste Liste aus Startwert (Simulation fuer Kollision, Grafik zum Zeichnen), mit Raster fuer schnelle Suche
  Te.trees = function () {
    if (Te._trees) return Te._trees;
    let s = 23; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    const A = Te.AIRFIELD, list = [], grid = new Map();
    const seg = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
    for (let i = 0; i < 60000 && list.length < 5200; i++) {
      const x = (r() - 0.5) * Te.SIZE, z = (r() - 0.5) * Te.SIZE, h = Te.heightAt(x, z);
      if (h < 4 || h > 300) continue;
      if (Te.noise(x / 800 + 50, z / 800 + 7) < 0.52 && r() > 0.035) continue;
      if (Math.abs(x - A.x) < A.flatX + 60 && Math.abs(z - A.z) < A.flatZ + 300) continue;
      if (Te.SITES.some((q) => Math.hypot(x - q.x, z - q.z) < q.r)) continue;
      if (Te.ROAD.some((p, k) => k && seg(x, z, Te.ROAD[k - 1], p) < 28)) continue;
      if (Te.RAIL.some((p, k) => seg(x, z, p, Te.RAIL[(k + 1) % Te.RAIL.length]) < 30)) continue;
      const t = { i: list.length, x, y: h, z, s: 0.7 + r() * 0.8 }; list.push(t); // i: Nummer des Baums (umgefahrene Baeume stehen im Weltzustand)
      const key = Math.floor(x / 100) + ',' + Math.floor(z / 100); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(t);
    }
    return (Te._trees = { list, grid });
  };
  Te.treesNear = function (x, z) { const g = Te.trees().grid, cx = Math.floor(x / 100), cz = Math.floor(z / 100), out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = g.get((cx + i) + ',' + (cz + j)); if (a) out.push(...a); } return out; };
  Te.init = function (seed, layout) {
    const L = Te.use(layout); Te.seed = seed; Te.key = seed + ':' + Te.layout; Te._trees = null;
    const noise = makeNoise(seed), A = Te.AIRFIELD;
    Te.noise = noise;
    const raw = (x, z) => {
      const island = L.land(x, z, noise);                   // 1 = Land, 0 = Meer
      const calm = smooth(300, 2600, rectDist(x, z, A.x, A.z, A.flatX, A.flatZ)); // flach um den Platz
      const n = noise(x / 2600, z / 2600);
      const hills = Math.pow(Math.max(0, n - 0.18) / 0.82, 2.1) * L.peak * (0.12 + 0.88 * calm);
      return island * (9 + hills) - (1 - island) * 26;
    };
    for (const s of Te.SITES) s.elev = Math.max(8, raw(s.x, s.z));
    const N = Te.N, H = (Te.heights = new Float32Array(N * N)), half = Te.SIZE / 2;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * Te.CELL - half, z = j * Te.CELL - half;
      let h = raw(x, z);
      for (const s of Te.SITES) {                           // Ortslagen einebnen
        const k = 1 - smooth(s.r * 0.6, s.r * 1.6, Math.hypot(x - s.x, z - s.z));
        h += (s.elev - h) * k;
      }
      const k = 1 - smooth(0, A.carrier ? 40 : 450, rectDist(x, z, A.x, A.z, A.flatX, A.flatZ)); // Traeger: Deck mit steiler Bordwand
      h += (A.elev - h) * k;                                // Flugplatz einebnen
      H[j * N + i] = h;
    }
    { // Bahndamm: Gelaende entlang der Strecke auf ein geglaettetes Laengsprofil ziehen (keine Bergbahn, kein Wasser)
      const total = Te.railLength(), n = Math.round(total / 50), pts = [];
      for (let k = 0; k < n; k++) { const p = Te.railPoint((k / n) * total); pts.push({ x: p.x, z: p.z, y: Math.max(5, Te.heightAt(p.x, p.z)) }); }
      for (let pass = 0; pass < 3; pass++) { const ys = pts.map((_, k) => { let a = 0; for (let d = -7; d <= 7; d++) a += pts[(k + d + n) % n].y; return a / 15; }); pts.forEach((p, k) => { p.y = ys[k]; }); }
      const bestD = new Float32Array(N * N).fill(1e9), bestY = new Float32Array(N * N);
      for (const p of pts) { const ci = Math.round((p.x + half) / Te.CELL), cj = Math.round((p.z + half) / Te.CELL);
        for (let j = Math.max(0, cj - 5); j <= Math.min(N - 1, cj + 5); j++) for (let i = Math.max(0, ci - 5); i <= Math.min(N - 1, ci + 5); i++) {
          const d = Math.hypot(i * Te.CELL - half - p.x, j * Te.CELL - half - p.z), q = j * N + i; if (d < bestD[q]) { bestD[q] = d; bestY[q] = p.y; } } }
      for (let q = 0; q < N * N; q++) if (bestD[q] < 230) H[q] += (bestY[q] - H[q]) * (1 - smooth(60, 230, bestD[q]));
    }
    Te.base = H.slice(); Te.craters = []; // unberuehrtes Gelaende fuer Neustart ohne Krater
    return Te;
  };

  // Krater (Kernwaffen): Schuessel mit Wall, direkt ins Hoehenraster gerechnet. Gilt fuer Physik und Bild.
  // c = { x, z, r, depth }. Liefert den betroffenen Rasterbereich fuer die Neuberechnung im Bild.
  Te.craterShape = (q, depth) => (q < 1 ? -depth * (1 - q * q) : 0) + depth * 0.16 * Math.exp(-Math.pow((q - 1.02) / 0.2, 2));
  Te.applyCrater = function (c) {
    const N = Te.N, half = Te.SIZE / 2, H = Te.heights, reach = c.r * 1.5;
    const i0 = Math.max(0, Math.floor((c.x - reach + half) / Te.CELL)), i1 = Math.min(N - 1, Math.ceil((c.x + reach + half) / Te.CELL));
    const j0 = Math.max(0, Math.floor((c.z - reach + half) / Te.CELL)), j1 = Math.min(N - 1, Math.ceil((c.z + reach + half) / Te.CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = Math.hypot(i * Te.CELL - half - c.x, j * Te.CELL - half - c.z) / c.r;
      if (q < 1.5) H[j * N + i] += Te.craterShape(q, c.depth);
    }
    Te.craters.push(c);
    return { i0, i1, j0, j1 };
  };
  Te.resetCraters = function () { if (Te.base && Te.craters.length) Te.heights.set(Te.base); Te.craters = []; };
  Te.inCrater = (x, z, k) => Te.craters.some((c) => Math.hypot(x - c.x, z - c.z) < c.r * (k || 1));

  // Gelaendehoehe (bilinear aus dem Raster); ausserhalb der Karte Meeresgrund
  Te.heightAt = function (x, z) {
    const half = Te.SIZE / 2, N = Te.N;
    const gx = (x + half) / Te.CELL, gz = (z + half) / Te.CELL;
    if (gx < 0 || gz < 0 || gx >= N - 1 || gz >= N - 1) return -26;
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, H = Te.heights;
    const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
  // Oberflaeche fuer Flugzeuge und Geschosse: Gelaende oder Wasser
  Te.surfaceAt = (x, z) => Math.max(Te.SEA, Te.heightAt(x, z));
  Te.isWater = (x, z) => Te.heightAt(x, z) < Te.SEA + 0.3;
  Te.onAirfield = function (x, z) {
    const A = Te.AIRFIELD;
    return Math.abs(x - A.x) <= A.flatX && Math.abs(z - A.z) <= A.flatZ;
  };
  // Grosszuegig: auch das Gras rund um den Platz zaehlt als "am Flugplatz gelandet" (Auftrag erfuellt)
  Te.nearAirfield = function (x, z) { const A = Te.AIRFIELD; const m = A.margin === undefined ? 450 : A.margin; return Math.abs(x - A.x) < A.flatX + m && Math.abs(z - A.z) < A.flatZ + m; };
  Te.onRunway = function (x, z) {
    const A = Te.AIRFIELD;
    return Math.abs(x - A.x) < A.halfWid && Math.abs(z - A.z) < A.halfLen;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
