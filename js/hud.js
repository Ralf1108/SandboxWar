// Sandbox War – Anzeigen auf einem 2D-Canvas ueber dem 3D-Bild
(function () {
  'use strict';
  const TF = window.TF, M = TF.M, Te = TF.Terrain, W = TF.World;
  const H = (TF.Hud = {});
  let cv, g, map, message = null;
  const GREEN = '#7dff9a', AMBER = '#ffcf5a', RED = '#ff6a5a';

  H.init = function (canvas) { cv = canvas; g = cv.getContext('2d'); H.resize(); map = null; };
  H.resize = function () {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = window.innerWidth * d; cv.height = window.innerHeight * d;
    g.setTransform(d, 0, 0, d, 0, 0);
  };
  let mapSeed = null; // die Karte gehoert zu einer Insel (Startwert)
  H.mapImage = function () { if (!map || mapSeed !== Te.key) buildMap(); return map; }; // Inselkarte, auch fuer die Auftragskarte
  // Rueckmeldung: Treffer am Zielkreuz (hitMark) und Text, der am zerstoerten Ziel aufsteigt (pop)
  let pops = [];
  H.hitMark = 0;
  H.pop = function (pos, text, color) { pops.push({ pos: Object.assign({}, pos), text, color: color || AMBER, t0: performance.now() }); if (pops.length > 12) pops.shift(); };
  H.blank = function () { g.clearRect(0, 0, window.innerWidth, window.innerHeight); }; // Abschlussbildschirm: keine Anzeige dahinter
  H.clear = function () { pops = []; message = null; H.hitMark = 0; };
  H.say = function (text, secs, top) { message = { text, top: !!top, until: performance.now() + (secs || 5) * 1000 }; }; // top: klein unter der Zielpeilung statt in der Bildmitte

  function buildMap() { // Inselkarte einmal vorzeichnen
    const N = 256; mapSeed = Te.key;
    map = document.createElement('canvas'); map.width = map.height = N;
    const c = map.getContext('2d'), img = c.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const h = Te.heightAt((i / (N - 1) - 0.5) * Te.SIZE, (j / (N - 1) - 0.5) * Te.SIZE), k = (j * N + i) * 4;
      const land = h > 0.3, v = Math.min(1, Math.max(0, h) / 350);
      img.data[k] = land ? 70 + v * 90 : 20; img.data[k + 1] = land ? 100 + v * 60 : 50; img.data[k + 2] = land ? 50 + v * 70 : 80; img.data[k + 3] = land ? 215 : 150;
    }
    c.putImageData(img, 0, 0);
    const P = (p) => [(p.x / Te.SIZE + 0.5) * (N - 1), (p.z / Te.SIZE + 0.5) * (N - 1)]; // Bahnstrecke und Bahnhoefe
    c.strokeStyle = 'rgba(30,26,22,.85)'; c.lineWidth = 1.2; c.setLineDash([3, 2]); c.beginPath(); Te.RAIL.forEach((p, i) => { const [x, y] = P(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(30,26,22,.9)'; for (const p of Te.RAIL) if (p.stop) { const [x, y] = P(p); c.fillRect(x - 1.5, y - 1.5, 3, 3); }
  }

  const FONT = '"Segoe UI", system-ui, Roboto, "Helvetica Neue", Arial, sans-serif';
  let tiny = false; // Hochformat: sehr kleine Instrumente, nur eine Beschriftungszeile
  // plate: dunkles Feld hinter dem Text (lesbar vor hellem Himmel)
  function text(s, x, y, color, size, align, plate) {
    g.font = `700 ${size || 14}px ${FONT}`; g.textAlign = align || 'left';
    if (plate) { const tw = g.measureText(s).width, sz = size || 14, x0 = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
      g.fillStyle = 'rgba(8,12,16,.6)'; g.beginPath(); g.roundRect(x0 - 7, y - sz - 2, tw + 14, sz + 9, 5); g.fill(); }
    g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(s, x, y);
    g.fillStyle = color || GREEN; g.fillText(s, x, y);
  }
  function corners(x, y, r, c) { // Kasten aus vier Ecken um einen Punkt (Mitspieler)
    g.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + sx * r, y + sy * (r - c)); g.lineTo(x + sx * r, y + sy * r); g.lineTo(x + sx * (r - c), y + sy * r); }
    g.stroke();
  }
  function stroke(color, w) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = (w || 1.5) + 2; g.stroke(); g.strokeStyle = color; g.lineWidth = w || 1.5; g.stroke(); }

  // ---------- Rundinstrumente ----------
  function dial(x, y, R) { // Gehaeuse mit Rand
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fillStyle = 'rgba(10,14,16,.72)'; g.fill();
    g.lineWidth = Math.max(2, R * 0.07); g.strokeStyle = 'rgba(160,170,165,.85)'; g.stroke();
  }
  function ticks(x, y, R, a0, a1, n, every, labels, small) { // n Striche von Winkel a0 bis a1, jede every-te lang mit Beschriftung
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n), long = i % every === 0, r1 = R * (long ? 0.74 : 0.84);
      g.beginPath(); g.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.lineTo(x + Math.cos(a) * R * 0.94, y + Math.sin(a) * R * 0.94);
      g.lineWidth = long ? 1.6 : 1; g.strokeStyle = '#e8ece8'; g.stroke();
      if (long && labels) { const l = labels(i / every); if (l !== null) { g.font = `600 ${Math.max(8, R * 0.24)}px ui-monospace, Consolas, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8ece8'; g.fillText(l, x + Math.cos(a) * R * 0.56, y + Math.sin(a) * R * 0.56); g.textBaseline = 'alphabetic'; } }
    }
  }
  function needle(x, y, len, a, width, color) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(-len * 0.18, -width); g.lineTo(len, 0); g.lineTo(-len * 0.18, width); g.closePath(); g.fillStyle = color; g.fill();
    g.restore();
  }
  function arcBand(x, y, R, a0, a1, color) { g.beginPath(); g.arc(x, y, R * 0.89, a0, a1); g.lineWidth = R * 0.1; g.strokeStyle = color; g.stroke(); }
  function caption(x, y, R, big, small2, col, small, force) { // force: zweite Zeile auch im Hochformat (Touch-Waffenfelder)
    text(big, x, y + R + (small ? 13 : 17), col || GREEN, (tiny ? 9 : small ? 11 : 13) - (String(big).length > 7 ? 3 : 0), 'center'); // lange Werte (1667/1667) kleiner
    if (small2 && (!tiny || force)) text(small2, x, y + R + (small ? 25 : 32), GREEN, small ? 9 : 11, 'center');
  }
  // Fahrtmesser: 0 bis 900 km/h ueber 300 Grad, gruener Bereich 250-700, rote Marke 800
  let fast = false; // Booster: ueber dem Skalenende gilt die doppelte Skala, bis die Fahrt wieder deutlich darunter liegt
  function gaugeSpeed(x, y, R, kmh, small, sc) { // sc: Skala je Fahrzeug { max, unit, bands }
    fast = kmh > sc.max * (fast ? 0.85 : 1); if (fast) sc = { max: sc.max * 2, unit: sc.unit * 2, bands: sc.bands };
    dial(x, y, R);
    const a0 = Math.PI * 0.667, span = Math.PI * 1.667, ang = (v) => a0 + span * M.clamp(v / sc.max, 0, 1);
    if (sc.bands) { arcBand(x, y, R, ang(250), ang(700), 'rgba(90,200,110,.85)'); arcBand(x, y, R, ang(700), ang(800), 'rgba(240,200,60,.85)'); arcBand(x, y, R, ang(800), ang(900), 'rgba(230,70,60,.9)'); }
    ticks(x, y, R, a0, a0 + span, Math.round(sc.max / sc.unit) * 2, 2, (k) => (R > 30 || k % 2 === 0 ? String(k) : null), small);
    needle(x, y, R * 0.86, ang(kmh), Math.max(1.6, R * 0.05), '#fff');
    g.beginPath(); g.arc(x, y, R * 0.08, 0, 7); g.fillStyle = '#888'; g.fill();
    text('×' + sc.unit, x, y + R * 0.38, 'rgba(232,236,232,.7)', Math.max(7, R * 0.18), 'center');
    caption(x, y, R, kmh.toFixed(0) + ' km/h', 'Speed', sc.bands && kmh < 230 ? AMBER : GREEN, small);
  }
  // Hoehenmesser: langer Zeiger 1000 m je Umdrehung, kurzer 10 000 m; Ziffern = Hunderter
  function gaugeAlt(x, y, R, alt, agl, onGround, small) {
    dial(x, y, R);
    ticks(x, y, R, -Math.PI / 2, Math.PI * 1.5, 50, 5, (k) => (k < 10 ? String(k) : null), small);
    needle(x, y, R * 0.55, -Math.PI / 2 + (alt / 10000) * Math.PI * 2, Math.max(2.2, R * 0.08), '#cfd6d2');
    needle(x, y, R * 0.88, -Math.PI / 2 + ((alt % 1000) / 1000) * Math.PI * 2, Math.max(1.4, R * 0.045), '#fff');
    g.beginPath(); g.arc(x, y, R * 0.08, 0, 7); g.fillStyle = '#888'; g.fill();
    caption(x, y, R, alt.toFixed(0) + ' m', 'Height ' + Math.max(0, agl).toFixed(0) + ' m', agl < 60 && !onGround ? AMBER : GREEN, small);
  }
  // Variometer: Steigen und Sinken bis 30 m/s; null links, Steigen nach oben, Sinken nach unten
  function gaugeVario(x, y, R, vs, small) {
    dial(x, y, R);
    const ang = (v) => Math.PI + (M.clamp(v, -30, 30) / 30) * Math.PI * 0.94; // Canvas: Winkel im Uhrzeigersinn, Steigen also nach oben
    ticks(x, y, R, ang(-30), ang(30), 12, 2, (k) => { const v = -30 + k * 10; return v === 0 ? '0' : String(Math.abs(v)); }, small);
    text('▲', x + R * 0.28, y - R * 0.3, 'rgba(232,236,232,.6)', Math.max(7, R * 0.18), 'center'); text('▼', x + R * 0.28, y + R * 0.42, 'rgba(232,236,232,.6)', Math.max(7, R * 0.18), 'center');
    needle(x, y, R * 0.86, ang(vs), Math.max(1.6, R * 0.05), vs < -15 ? '#ffb04a' : '#fff');
    g.beginPath(); g.arc(x, y, R * 0.08, 0, 7); g.fillStyle = '#888'; g.fill();
    caption(x, y, R, (vs >= 0 ? '+' : '') + vs.toFixed(0) + ' m/s', 'Climb', vs < -15 ? AMBER : GREEN, small);
  }

  // Schubhebel: Griff faehrt nach oben (vorn) mit dem Schub
  function gaugeLever(x, y, R, thr, small) {
    const tw = R * 0.22, top = y - R, bot = y + R;
    g.fillStyle = 'rgba(10,14,16,.72)'; g.strokeStyle = 'rgba(160,170,165,.85)'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x - R * 0.3, top, R * 0.6, 2 * R, 5); g.fill(); g.stroke();
    g.fillStyle = '#05080a'; g.fillRect(x - tw / 2, top + 6, tw, 2 * R - 12); // Schlitz
    for (let k = 0; k <= 4; k++) { const yy = bot - 6 - (k / 4) * (2 * R - 12); g.fillStyle = '#e8ece8'; g.fillRect(x + R * 0.16, yy - 0.5, R * 0.1, 1); }
    const ky = bot - 6 - thr * (2 * R - 12);
    g.fillStyle = '#5a6066'; g.fillRect(x - 1.5, ky, 3, bot - 6 - ky); // Hebelstange
    const kg = g.createLinearGradient(x - R * 0.28, 0, x + R * 0.28, 0); kg.addColorStop(0, '#2a2f33'); kg.addColorStop(0.5, thr > 0.98 ? '#ffb04a' : '#c8d0d4'); kg.addColorStop(1, '#2a2f33');
    g.fillStyle = kg; g.beginPath(); g.roundRect(x - R * 0.27, ky - R * 0.13, R * 0.54, R * 0.26, 4); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
    caption(x, y, R, (thr * 100).toFixed(0) + ' %', 'Throttle', thr > 0.98 ? AMBER : GREEN, small);
  }
  // Zustand: eigenes Flugzeug von oben, Farbe von gruen ueber gelb nach rot
  function hpColor(hp) {
    const t = M.clamp(hp / 100, 0, 1), lerp = (a, b, k) => Math.round(a + (b - a) * k);
    const c = t > 0.5 ? [lerp(240, 90, (t - 0.5) * 2), lerp(200, 215, (t - 0.5) * 2), lerp(50, 95, (t - 0.5) * 2)] : [lerp(225, 240, t * 2), lerp(45, 200, t * 2), lerp(40, 50, t * 2)];
    return 'rgb(' + c.join(',') + ')';
  }
  // Umrisse von oben fuer die Zustandsanzeige (Einheiten wie beim Jet: +-8,75 fuellt das Instrument). mir: auch gespiegelt, ring: Rotorkreis
  const mirror = (pts) => pts.map(([a, b]) => [-a, b]);
  const SHAPES = {
    heli: { polys: [[[-4, 1.5], [4, 1.5], [4, 0.3], [-4, 0.3]], [[-1.8, -7.2], [1.8, -7.2], [1.8, -8], [-1.8, -8]], [[0, 7], [1.4, 5], [1.4, -1], [0.5, -3], [0.4, -8], [-0.4, -8], [-0.5, -3], [-1.4, -1], [-1.4, 5]]], ring: [0, 1.5, 7.2] },
    tank: { polys: [[[3.2, 7], [5, 7], [5, -7], [3.2, -7]], [[-3.2, 6.3], [3.2, 6.3], [3.2, -6.3], [-3.2, -6.3]], [[-0.45, 8.7], [0.45, 8.7], [0.45, 2], [-0.45, 2]], [[-2.4, 2.2], [2.4, 2.2], [2.4, -3], [-2.4, -3]]], mir: [0] },
    ship: { polys: [[[2.6, -4], [5.6, -7.6], [2.6, -7]], [[0, 8.7], [2.2, 5], [2.8, -6], [1.8, -8.5], [-1.8, -8.5], [-2.8, -6], [-2.2, 5]], [[-1, -1], [1, -1], [1, -4], [-1, -4]]], mir: [0] },
    booth: { polys: [[[-5.6, 5.6], [5.6, 5.6], [5.6, -5.6], [-5.6, -5.6]], [[5.6, 1.2], [7.4, 1.2], [7.4, -1.2], [5.6, -1.2]], [[-0.4, 5.6], [0.4, 5.6], [0.4, 9], [-0.4, 9]]], mir: [1] },
    roadster: { polys: [[[-2.6, 8.7], [2.6, 8.7], [2.4, 4], [3.4, 3.2], [3.4, -3.6], [2.8, -8.4], [-2.8, -8.4], [-3.4, -3.6], [-3.4, 3.2], [-2.4, 4]], [[3.4, 2.4], [4.4, 2.4], [4.4, -2], [3.4, -2]], [[-0.4, 8.6], [0.4, 8.6], [0.4, 10], [-0.4, 10]]], mir: [1] },
    heavy: { polys: [[[3.3, 7.4], [5.2, 7.4], [5.2, -7.4], [3.3, -7.4]], [[-3.3, 7], [3.3, 7], [3.3, -7], [-3.3, -7]], [[-0.85, 9.6], [-0.35, 9.6], [-0.35, 2.4], [-0.85, 2.4]], [[0.35, 9.6], [0.85, 9.6], [0.85, 2.4], [0.35, 2.4]], [[-2.6, 2.6], [2.6, 2.6], [3.2, -0.5], [2.2, -3.2], [-2.2, -3.2], [-3.2, -0.5]]], mir: [0] },
    trike: { polys: [[[-0.6, 8.6], [0.6, 8.6], [0.6, 4.4], [-0.6, 4.4]], [[-4.4, -3.6], [-3.2, -3.6], [-3.2, -6.4], [-4.4, -6.4]], [[3.2, -3.6], [4.4, -3.6], [4.4, -6.4], [3.2, -6.4]], [[-3.4, -4.6], [3.4, -4.6], [3.4, -5.4], [-3.4, -5.4]], [[0, 5], [1.4, 2], [1.2, -4.6], [-1.2, -4.6], [-1.4, 2]], [[-3.2, 5.2], [3.2, 5.2], [3.2, 4.6], [-3.2, 4.6]]] },
    tub: { polys: [[[0.0, 8.3], [1.36, 7.89], [2.59, 6.71], [3.56, 4.88], [4.18, 2.56], [4.4, 0.0], [4.18, -2.56], [3.56, -4.88], [2.59, -6.71], [1.36, -7.89], [0.0, -8.3], [-1.36, -7.89], [-2.59, -6.71], [-3.56, -4.88], [-4.18, -2.56], [-4.4, -0.0], [-4.18, 2.56], [-3.56, 4.88], [-2.59, 6.71], [-1.36, 7.89]], [[4.4, 2.6], [6, 2.6], [6, 0.6], [4.4, 0.6]], [[-0.4, -8.2], [0.4, -8.2], [0.4, -10], [-0.4, -10]]], mir: [1] },
    bike: { polys: [[[-0.7, 8.5], [0.7, 8.5], [0.7, 4.5], [-0.7, 4.5]], [[-0.7, -4.5], [0.7, -4.5], [0.7, -8.5], [-0.7, -8.5]], [[1.5, 0.5], [3.3, 0.5], [3.3, -3.5], [1.5, -3.5]], [[-3.6, 3.7], [3.6, 3.7], [3.6, 2.9], [-3.6, 2.9]], [[0, 5.2], [1.6, 2], [1.3, -4.8], [-1.3, -4.8], [-1.6, 2]]], mir: [2] },
    bus: { polys: [[[-7.5, 1.6], [7.5, 1.6], [7.5, -1.4], [-7.5, -1.4]], [[-4, -6.3], [4, -6.3], [4, -7.8], [-4, -7.8]], [[-2.2, 8.5], [2.2, 8.5], [2.2, -8.2], [-2.2, -8.2]]] },
    freighter: { polys: [[[-3, 8], [3, 8], [7.5, 3], [7.5, -4], [4, -8], [-4, -8], [-7.5, -4], [-7.5, 3]], [[-1.2, 8.8], [1.2, 8.8], [1.2, 6], [-1.2, 6]]] },
    star: { polys: [[[0, 8.7], [1.2, 3], [8, -5], [8, -7], [1.5, -5.5], [1, -8], [-1, -8], [-1.5, -5.5], [-8, -7], [-8, -5], [-1.2, 3]]] },
  };
  function gaugePlane(x, y, R, hp, small, kind, max) { // max: Energiepunkte des Fahrzeugs (mit Panzerungs-Skill); angezeigt wird "jetzt / voll"
    dial(x, y, R);
    const k = R * 0.098; // Meter -> Pixel (17,5 m Spannweite = 1,7 R)
    const col = hp <= 0 ? '#3a3a3a' : hp < 25 && Math.floor(performance.now() / 300) % 2 ? '#ff3a2a' : hpColor(hp);
    g.save(); g.translate(x, y + R * 0.05); g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 1;
    const P = (pts) => { g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px * k, -py * k) : g.moveTo(px * k, -py * k))); g.closePath(); g.fill(); g.stroke(); };
    const S = SHAPES[kind];
    if (S) { // eigener Umriss je Fahrzeug
      S.polys.forEach((pts, i) => { P(pts); if (S.mir && S.mir.includes(i)) P(mirror(pts)); });
      if (S.ring) { g.beginPath(); g.arc(S.ring[0] * k, -S.ring[1] * k, S.ring[2] * k, 0, 7); g.strokeStyle = col; g.globalAlpha = 0.55; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1; }
      g.restore(); caption(x, y, R, Math.ceil(hp * max / 100) + '/' + max, 'Health', hp < 25 ? RED : hp < 50 ? AMBER : GREEN, small); return;
    }
    P([[-8.75, 1.3], [8.75, 1.3], [8.75, -1.3], [-8.75, -1.3]]);                   // Tragflaeche
    P([[-3.1, -5.6], [3.1, -5.6], [3.1, -7.0], [-3.1, -7.0]]);                     // Hoehenleitwerk
    for (const sx of [-1, 1]) { P([[sx * 0.75, -1.4], [sx * 2.35, -1.4], [sx * 2.35, -5.1], [sx * 0.75, -5.1]]); P([[sx * 2.75, -5.2], [sx * 3.05, -5.2], [sx * 3.05, -7.3], [sx * 2.75, -7.3]]); } // Triebwerke, Seitenleitwerke
    P([[0, 8.7], [0.75, 7.6], [1.0, 5.5], [1.0, -4.5], [0.55, -7.0], [-0.55, -7.0], [-1.0, -4.5], [-1.0, 5.5], [-0.75, 7.6]]); // Rumpf
    g.fillStyle = 'rgba(20,40,55,.85)'; g.beginPath(); g.ellipse(0, -5.6 * k, 0.55 * k, 1.3 * k, 0, 0, 7); g.fill(); // Kanzel
    g.restore();
    caption(x, y, R, Math.ceil(hp * max / 100) + '/' + max, 'Health', hp < 25 ? RED : hp < 50 ? AMBER : GREEN, small);
  }
  // Treibstoff: senkrechter Fuellstand; mit Zusatztanks markiert ein Strich den Haupttank
  function gaugeFuel(x, y, R, pct, kg, mainFrac, small) {
    const bw = R * 0.56, top = y - R, hgt = 2 * R;
    g.fillStyle = 'rgba(10,14,16,.72)'; g.strokeStyle = 'rgba(160,170,165,.85)'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x - bw / 2, top, bw, hgt, 5); g.fill(); g.stroke();
    const col = pct < 0.15 ? RED : pct < 0.3 ? AMBER : GREEN, fh = (hgt - 6) * M.clamp(pct, 0, 1);
    g.fillStyle = col; g.fillRect(x - bw / 2 + 3, top + 3 + (hgt - 6) - fh, bw - 6, fh);
    for (let q = 1; q < 4; q++) { const yy = top + 3 + (hgt - 6) * (1 - q / 4); g.fillStyle = 'rgba(232,236,232,.75)'; g.fillRect(x - bw / 2, yy - 0.5, bw * 0.3, 1); }
    if (mainFrac) { const yy = top + 3 + (hgt - 6) * (1 - mainFrac); g.fillStyle = '#ffcf5a'; g.fillRect(x - bw / 2, yy - 1, bw, 2); }
    text('F', x, top + 11, 'rgba(232,236,232,.65)', Math.max(8, R * 0.2), 'center'); text('E', x, top + hgt - 4, 'rgba(232,236,232,.65)', Math.max(8, R * 0.2), 'center');
    caption(x, y, R, kg === Infinity ? '∞' : Math.ceil(pct * 100) + ' %', 'Fuel', pct < 0.15 ? RED : GREEN, small);
  }
  // Zielart einer Lenkwaffe unten links im Waffenfeld: farbige Plakette mit Symbol und Text (passt der Text nicht, nur das Symbol)
  function seekBadge(x0, yb, kind, maxW, R, has) {
    const S = TF.Art && TF.Art.SEEK && TF.Art.SEEK[kind]; if (!S) return;
    const h = Math.max(13, Math.round(R * 0.36)), fs = Math.max(9, Math.round(h * 0.66)), ic = h - 3, img = TF.Art.seekImage(kind);
    g.font = `800 ${fs}px ${FONT}`; const tw = g.measureText(S.label).width, full = ic + tw + 10 <= maxW, w = full ? ic + tw + 10 : ic + 5;
    g.globalAlpha = has ? 1 : 0.5;
    g.fillStyle = S.color; g.beginPath(); g.roundRect(x0, yb - h, w, h, h / 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; g.stroke();
    if (img.complete && img.naturalWidth) { g.save(); g.filter = 'brightness(0)'; g.globalAlpha *= 0.85; g.drawImage(img, x0 + 2.5, yb - h + 1.5, ic, ic); g.restore(); }
    if (full) { g.fillStyle = '#11161a'; g.textAlign = 'left'; g.fillText(S.label, x0 + ic + 5, yb - h * 0.25); }
    g.globalAlpha = 1;
  }
  // Waffenfeld: Bild der gewaehlten Waffe, gleich hoch wie die Rundinstrumente
  function gaugeWeapon(x, y, R, type, group, p, small, noFrame) {
    const img = type && TF.Art ? TF.Art.storeImage(type) : null, active = type && p.weapon === type;
    const bw = 2.5 * R, top = y - R, n = type ? W.count(p, type) : 0, has = n > 0 || (p.infinite && !!type), none = !type; // none: gar nichts geladen (neutral), !has: verschossen (rot)
    g.fillStyle = has || none ? 'rgba(10,14,16,.72)' : 'rgba(150,22,18,.78)'; g.strokeStyle = has ? 'rgba(160,170,165,.85)' : none ? 'rgba(160,170,165,.4)' : '#ff6a5a'; g.lineWidth = 1.5; // leer: rot hinterlegt
    g.beginPath(); g.roundRect(x - bw / 2, top, bw, 2 * R, 8); g.fill(); g.stroke();
    if (img && img.complete && img.naturalWidth) { g.globalAlpha = has ? 1 : 0.35; const iw = bw - 8, ih = iw / 2; g.drawImage(img, x - iw / 2, y - ih / 2 - R * 0.12, iw, ih); g.globalAlpha = 1; }
    if (!none) text(p.infinite ? '∞' : n + '×', x + bw / 2 - 6, top + 2 * R - 6, has ? AMBER : '#fff', Math.max(10, R * 0.32), 'right');
    if (!none && W.MISSILES[type]) seekBadge(x - bw / 2 + 4, top + 2 * R - 4, W.MISSILES[type].seek, bw - 4 - 6 - Math.max(10, R * 0.32) * 1.4, R, has);
    if (none) text('–', x, y + R * 0.15, 'rgba(200,210,205,.6)', Math.max(12, R * 0.5), 'center'); else if (!has) text('EMPTY', x, y + R * 0.15, '#fff', Math.max(12, R * 0.42), 'center');
    if (active && !noFrame) { g.strokeStyle = AMBER; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x - bw / 2 - 2, top - 2, bw + 4, 2 * R + 4, 9); g.stroke(); } // zuletzt benutzte Gruppe
    if (touch()) fieldName(group, x, y, R, type ? W.STORES[type].short : '', has ? AMBER : RED, small);
    else caption(x, y, R, type ? W.STORES[type].short : (group === 'mis' ? 'no missiles' : 'no bombs'), none || touch() ? '' : W.groupOf(p.weapon) === group ? 'Right button' : 'Middle: switch', has ? AMBER : none ? 'rgba(200,210,205,.7)' : RED, small, true);
  }

  const touch = () => !!(TF.Input && TF.Input.touch);
  // Touch: der Waffenname steht nur 2,5 s lang links neben dem Feld (beim Start und nach jedem Wechsel)
  let names = {}, namesOf = null;
  function fieldName(key, x, y, R, name, col, small) {
    const now = performance.now(), q = names[key] && names[key].s === name ? names[key] : (names[key] = { s: name, t: now });
    if (name && now - q.t < 2500) { g.globalAlpha = Math.min(1, (2500 - (now - q.t)) / 400); text(name, x - 1.25 * R - 18, y + 4, col, small ? 12 : 14, 'right', true); g.globalAlpha = 1; }
  }
  // Handy: eine Zahlenzeile (Fahrt, Hoehe) und zwei Balken (Zustand, Treibstoff) statt der Rundinstrumente; y = Oberkante, 30 px hoch
  function strip(x, y, kmh, alt, hp, hpMax, fuel, inf) {
    const bw = 82, k = hp / 100; // hp in Prozent, angezeigt in Punkten
    text(Math.round(kmh) + ' km/h' + (alt === null ? '' : '  ·  ' + Math.round(alt) + ' m'), x, y + 11, GREEN, 13, 'center');
    const bar = (bx, v, label, col) => { g.fillStyle = 'rgba(10,14,16,.6)'; g.beginPath(); g.roundRect(bx, y + 17, bw, 13, 4); g.fill();
      g.save(); g.clip(); g.fillStyle = col; g.fillRect(bx, y + 17, bw * M.clamp(v, 0, 1), 13); g.restore(); text(label, bx + bw / 2, y + 27, '#fff', 10, 'center'); };
    bar(x - bw - 3, k, 'HP ' + Math.ceil(Math.max(0, k * hpMax)), k > 0.5 ? 'rgba(50,160,80,.85)' : k > 0.25 ? 'rgba(200,140,30,.9)' : 'rgba(210,50,40,.9)');
    bar(x + 3, inf ? 1 : fuel, 'FUEL ' + (inf ? '∞' : Math.round(fuel * 100) + ' %'), inf || fuel > 0.15 ? 'rgba(50,120,170,.85)' : 'rgba(210,50,40,.9)');
  }
  function gaugeGun(x, y, R, p, small) { // Hauptwaffe (Leertaste): Bild, Vorrat, Name
    const bw = 2.5 * R, top = y - R, G = W.gunOf(p), has = p.gun > 0 || p.infinite, img = TF.Art && TF.Art.gunImage(p.gunType || 'minigun');
    g.fillStyle = has ? 'rgba(10,14,16,.72)' : 'rgba(150,22,18,.78)'; g.strokeStyle = has ? 'rgba(160,170,165,.85)' : '#ff6a5a'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x - bw / 2, top, bw, 2 * R, 8); g.fill(); g.stroke();
    if (img && img.complete && img.naturalWidth) { g.globalAlpha = has ? 1 : 0.35; const iw = bw - 8, ih = iw * img.naturalHeight / img.naturalWidth; g.drawImage(img, x - iw / 2, y - ih / 2 - R * 0.12, iw, ih); g.globalAlpha = 1; }
    text(p.infinite ? '∞' : Math.ceil(p.gun) + (G.continuous ? ' E' : ''), x + bw / 2 - 6, top + 2 * R - 6, has ? AMBER : '#fff', Math.max(10, R * 0.32), 'right');
    if (!has) text('EMPTY', x, y + R * 0.15, '#fff', Math.max(12, R * 0.42), 'center');
    if (touch()) fieldName('gun', x, y - R * 0.45, R, G.short, has ? AMBER : RED, small); else caption(x, y, R, G.short, touch() ? '' : 'Left button', has ? AMBER : RED, small, true);
  }
  H.hits = [];
  H.hitTest = (x, y) => { for (const r of H.hits) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.a; return null; };
  // Sichere Raender (Kamera-Aussparung, Home-Balken): aus den CSS-Variablen --sl, --sr, --st, --sb; Testhilfe &notch=1
  let ins = { l: 0, r: 0, t: 0, b: 0 }, insAt = -1e9;
  const insets = () => { const now = performance.now(); if (now - insAt > 1000) { insAt = now; const c = getComputedStyle(document.documentElement), v = (k) => parseFloat(c.getPropertyValue(k)) || 0; ins = { l: v('--sl'), r: v('--sr'), t: v('--st'), b: v('--sb') }; } return ins; };
  H.draw = function (world, id, camMode) {
    H.ring = null; H.eta = null; H.etaKind = null; H.hits = [];
    let nukeLine = null; // Abwurfhinweis fuer Kernwaffen
    const w = window.innerWidth, h = window.innerHeight, p = world.players[id];
    g.clearRect(0, 0, w, h);
    if (!p) return;
    if (namesOf !== world) { namesOf = world; names = {}; }
    const ac = p.ac, e = M.toEuler(ac.q), small = Math.min(w, h) < 480, fs = small ? 12 : 15, pad = small ? 8 : 16, IN = insets(), padL = pad + IN.l;
    const HU = W.hudOf(p.craft); // Anzeigen dieses Fahrzeugs (je Steuerklasse)
    const f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), fa = W.aimDir(p); // fa: dorthin zielen die Waffen (Blick der Maus, soweit sie schwenken)
    const agl = ac.pos.y - TF.Flight.Pof(ac).gearHeight - Te.surfaceAt(ac.pos.x, ac.pos.z);
    const heading = ((-e.yaw * 180) / Math.PI + 360) % 360;
    // Aufteilung: Karte oben links, Radar darunter, Kursband oben mittig; Hochformat: alles unter Knopfleiste und Instrumenten
    const touch = !!(TF.Input && TF.Input.touch), portrait = touch && h > w * 1.2;
    tiny = portrait;
    const gp = small ? 6 : 10, R = Math.round(Math.min(M.clamp(Math.min(w * 0.032, h * 0.062), 24, 44), (w - IN.l - IN.r - (touch && !portrait ? 210 : 16) - gp * 8) / (touch ? (portrait ? 9.8 : 14.6) : 21.7), portrait ? (w - pad - 112 - pad - gp * 4) / 9.2 : 99)); // Leiste muss in die Breite passen (Hochformat: rechts neben die Karte)
    const top0 = pad + IN.t, pgy = top0 + 78 + R; // Hochformat: ganz oben der Kompass, links Karte, Menue-Knopf und Radar untereinander, rechts daneben die Instrumente und die Auftragszeile
    const btnH = touch ? (small ? 36 : 40) + 8 : 0; // btnH: Knopfzeile unter der Karte
    const ms = small ? 64 : 104; let rw = small ? 118 : 156, rh = rw * 0.42, rcx = padL + rw / 2, rcy = top0 + ms + (touch ? btnH + 4 + rh * 0.35 : (small ? 26 : 32) + rh * 0.9) + rh / 2, radarInBar = false; // darueber, direkt unter der Karte, steht die Auftragszeile // Radar: am Desktop in der Leiste (siehe unten), bei Touch links unter der Karte

    if (!ac.crashed) {
      // Horizontlinie und Neigungsstriche in der Cockpitsicht: aus der Blickrichtung der Kamera (Maus), nicht aus der Lage der Nase
      if (camMode === 'cockpit' && HU.marks.includes('horizon') && !TF.Render.follow) {
        const v = TF.Render.viewDir(), az = Math.atan2(v.x, -v.z), at = (a, d) => TF.Render.projectDir({ x: Math.sin(a) * Math.cos(d), y: Math.sin(d), z: -Math.cos(a) * Math.cos(d) });
        for (let d = -80; d <= 80; d += 10) {
          const c = at(az, d * Math.PI / 180), s = at(az + 0.02, d * Math.PI / 180); if (!c.front || !s.front || Math.hypot(c.x - w / 2, c.y - h / 2) > h * 0.4) continue;
          const half = d === 0 ? w * 0.3 : 46; g.save(); g.translate(c.x, c.y); g.rotate(Math.atan2(s.y - c.y, s.x - c.x));
          g.beginPath(); g.moveTo(-half, 0); g.lineTo(-22, 0); g.moveTo(22, 0); g.lineTo(half, 0); stroke(GREEN, 1.2);
          if (d) text(String(d), half + 6, 4, GREEN, 11);
          g.restore();
        }
      }
      // Zielkreuz der Kanone: Punkt 1200 m voraus
      { const la = TF.Render.aim; if (la && !ac.crashed && !TF.Render.follow) { // Blickrichtung der Maus: kleiner Ring; die Nase: Winkel (wenn sie woanders hinzeigt)
        const lp = TF.Render.project(M.add(ac.pos, M.mul(la, 1200)));
        if (lp.front) { g.strokeStyle = 'rgba(255,220,120,.9)'; g.lineWidth = 1.6; g.beginPath(); g.arc(lp.x, lp.y, 7, 0, Math.PI * 2); g.stroke(); }
        if (M.dot(f, fa) < 0.9995) { const np = TF.Render.project(M.add(ac.pos, M.mul(f, 1200)));
          if (np.front) { g.beginPath(); g.moveTo(np.x - 9, np.y + 6); g.lineTo(np.x, np.y - 3); g.lineTo(np.x + 9, np.y + 6); stroke('rgba(160,255,170,.75)', 1.6); } } } }
      const aim = TF.Render.project(M.add(ac.pos, M.mul(fa, 1200)));
      if (aim.front && !TF.Render.follow) { // Action cam: kein Zielkreis
        // Zielhilfe-Kreis: so gross wie der Kegel der Zielhilfe; liegt ein Gegner darin, wird er rot und die Waffe zielt selbst
        const fu = M.rot(ac.q, { x: 0, y: 1, z: 0 }), ce = TF.Render.project(M.add(ac.pos, M.mul(M.add(M.mul(fa, Math.cos(W.AUTOAIM.cone)), M.mul(fu, Math.sin(W.AUTOAIM.cone))), 1200)));
        const rad = ce.front ? M.clamp(Math.hypot(ce.x - aim.x, ce.y - aim.y), 22, 90) : 36; H.ring = { x: aim.x, y: aim.y + rad, cy: aim.y, rad }; // Unterkante des Kreises: dort stehen Zielname und Reichweiten
        const muzzle = M.add(ac.pos, M.add(M.mul(f, 9), M.mul(fu, -0.6))), lockT = p.gun > 0 ? W.autoAimTarget(world, p, muzzle, fa) : null;
        const col = lockT ? RED : GREEN;
        g.beginPath(); g.arc(aim.x, aim.y, rad, 0, 7); stroke(col, lockT ? 2.2 : 1.4);
        g.beginPath(); g.moveTo(aim.x - 12, aim.y); g.lineTo(aim.x - 4, aim.y); g.moveTo(aim.x + 4, aim.y); g.lineTo(aim.x + 12, aim.y);
        g.moveTo(aim.x, aim.y - 12); g.lineTo(aim.x, aim.y - 4); g.moveTo(aim.x, aim.y + 4); g.lineTo(aim.x, aim.y + 12); stroke(col);
        g.beginPath(); g.arc(aim.x, aim.y, 1.2, 0, 7); stroke(col);
        if (lockT) {
          const tp = TF.Render.project(lockT.c);
          if (tp.front) { g.beginPath(); g.arc(tp.x, tp.y, 13, 0, 7); stroke(RED, 2); g.beginPath(); g.moveTo(aim.x, aim.y); g.lineTo(tp.x, tp.y); stroke('rgba(255,80,60,.5)', 1); }
          text('AUTO ' + Math.round(lockT.dist) + ' m', aim.x, aim.y + rad + 14, RED, 11, 'center');
        }
      }
      // Flugrichtung
      if (!TF.Render.follow && ac.speed > 30 && HU.marks.includes('path')) {
        const fp = TF.Render.project(M.add(ac.pos, M.mul(ac.vel, 10)));
        if (fp.front) { g.beginPath(); g.arc(fp.x, fp.y, 5, 0, 7); g.moveTo(fp.x - 14, fp.y); g.lineTo(fp.x - 5, fp.y); g.moveTo(fp.x + 5, fp.y); g.lineTo(fp.x + 14, fp.y); g.moveTo(fp.x, fp.y - 5); g.lineTo(fp.x, fp.y - 10); stroke(GREEN, 1.2); }
      }
      // Bomben-Zielpunkt
      if (!TF.Render.follow && (p.bombW === 'bomb' || p.bombW === 'cluster' || p.bombW === 'carpet' || W.NUKES[p.bombW]) && W.count(p, p.bombW) > 0 && !ac.onGround) {
        const hit = W.predictBomb(ac, p.bombW);
        if (hit) {
          // Wirkradius am Boden (nicht bei Kernwaffen: dort nur der Punkt), Ziele darin hervorheben
          const nuke = W.NUKES[p.bombW];
          const blast = nuke ? nuke.radius : p.bombW === 'bomb' ? W.BOMB.radius : p.bombW === 'cluster' ? W.BOMBLET.spread : p.bombW === 'carpet' ? W.BAY.radius + 12 : 0;
          const inRing = blast && !nuke ? world.targets.filter((t) => t.alive && !W.TYPES[t.type].air && Math.hypot(t.x - hit.x, t.z - hit.z) <= blast + W.TYPES[t.type].r) : [];
          const armed = inRing.length > 0; // irgendein Ziel oder Gebaeude im Kreis: rot = jetzt abwerfen
          const RC = armed ? RED : AMBER;
          if (blast) {
            g.beginPath(); let started = false, ok3 = true;
            const segs = nuke ? 96 : 40;
            for (let k = 0; k <= segs; k++) {
              const an = (k / segs) * Math.PI * 2, gx = hit.x + Math.cos(an) * blast, gz = hit.z + Math.sin(an) * blast;
              const q = TF.Render.project({ x: gx, y: Te.surfaceAt(gx, gz) + 0.5, z: gz });
              if (!q.front) { ok3 = false; started = false; continue; } // Kernwaffen: grosser Kreis, Teile hinter der Kamera auslassen
              if (started) g.lineTo(q.x, q.y); else { g.moveTo(q.x, q.y); started = true; }
            }
            if (nuke) { g.setLineDash([10, 6]); stroke('#ff6a3a', 2); g.setLineDash([]); }
            else if (ok3) { g.closePath(); g.fillStyle = armed ? 'rgba(255,60,40,.30)' : 'rgba(255,190,60,.16)'; g.fill(); stroke(RC, armed ? 2.5 : 1.5); }
            for (const t of inRing) {
              const q = TF.Render.project({ x: t.x, y: t.y + W.TYPES[t.type].h + 6, z: t.z });
              if (q.front) { g.beginPath(); g.moveTo(q.x, q.y + 2); g.lineTo(q.x - 6, q.y - 8); g.lineTo(q.x + 6, q.y - 8); g.closePath(); g.fillStyle = W.TYPES[t.type].civil ? '#e8ecf5' : RED; g.fill(); }
            }
          }
          const s = TF.Render.project(hit);
          if (s.front) { g.beginPath(); g.arc(s.x, s.y, 14, 0, 7); g.moveTo(s.x - 4, s.y); g.lineTo(s.x + 4, s.y); g.moveTo(s.x, s.y - 4); g.lineTo(s.x, s.y + 4); stroke(RC, 2);
            text(armed ? 'RELEASE' : W.NUKES[p.bombW] ? W.STORES[p.bombW].short.toUpperCase() + ' · ' + hit.time.toFixed(0) + ' s' : p.bombW === 'carpet' ? 'CARPET' : 'BOMB', s.x, s.y + 30, RC, armed ? 13 : 11, 'center'); }
        }
      }
      // Kernwaffe gewaehlt: Abwurfrechnung zum Ueberleben
      if (!TF.Render.follow && W.NUKES[p.bombW] && W.count(p, p.bombW) > 0) {
        const n = W.nukeEscape(ac, p.bombW), km = (v) => (v / 1000).toFixed(1) + ' km';
        // Sicher ist, wer bei der Zuendung weiter als der Wirkradius vom Einschlag entfernt ist (Hoehe zaehlt nicht)
        const ok2 = !ac.onGround && n.safe;
        const msg = ac.onGround ? 'Blast radius ' + km(n.radius) + ' – be farther away at detonation'
          : ok2 ? 'Safe: ' + km(n.dist) + ' away at detonation (radius ' + km(n.radius) + ')'
          : 'Too close: only ' + km(n.dist) + ' away at detonation (radius ' + km(n.radius) + ')';
        nukeLine = { msg, col: ac.onGround ? AMBER : ok2 ? GREEN : RED }; // wird ueber dem Zustandsbalken gezeichnet
      }
      // Kanone: Vorhaltepunkt fuer das naechste Ziel vor der Nase (Zielbewegung und Geschossfall eingerechnet)
      if (!TF.Render.follow && !ac.onGround && p.gun > 0) {
        const fwd = M.rot(ac.q, { x: 0, y: 0, z: -1 }), now = world.time;
        H.tracks = H.tracks || {};
        let best = null, bestAng = 0.45;
        for (const t of world.targets) {
          if (!t.alive || W.TYPES[t.type].civil) continue;
          const c = { x: t.x, y: t.y + W.TYPES[t.type].h + (W.TYPES[t.type].air ? 0 : 1.5), z: t.z };
          const prev = H.tracks[t.id]; let vel = { x: 0, y: 0, z: 0 };
          if (prev && now > prev.t) vel = M.mul(M.sub(c, prev.c), 1 / (now - prev.t));
          if (!prev || now - prev.t > 0.08) H.tracks[t.id] = { c, t: now, vel }; else vel = prev.vel || vel;
          const d = M.sub(c, ac.pos), dist = M.len(d);
          if (dist > Math.min(W.aimRange(W.gunOf(p)), W.gunReach(W.gunOf(p))) || dist < 60) continue;
          const ang = Math.acos(M.clamp(M.dot(d, fwd) / dist, -1, 1));
          if (ang < bestAng) { bestAng = ang; best = { c, vel, dist, d }; }
        }
        if (best) {
          const closing = W.gunOf(p).speed + M.dot(ac.vel, M.mul(best.d, 1 / best.dist)), tof = best.dist / Math.max(300, closing);
          const lead = { x: best.c.x + best.vel.x * tof, y: best.c.y + best.vel.y * tof + (W.gunOf(p).beam ? 0 : 0.5 * 9.81 * tof * tof), z: best.c.z + best.vel.z * tof };
          const sp = TF.Render.project(lead), st = TF.Render.project(best.c);
          if (sp.front && st.front) {
            g.setLineDash([3, 4]); g.beginPath(); g.moveTo(st.x, st.y); g.lineTo(sp.x, sp.y); stroke('rgba(255,207,90,.7)', 1); g.setLineDash([]);
            g.beginPath(); g.arc(sp.x, sp.y, 9, 0, 7); stroke(AMBER, 2);
            g.beginPath(); g.moveTo(sp.x - 14, sp.y); g.lineTo(sp.x - 5, sp.y); g.moveTo(sp.x + 5, sp.y); g.lineTo(sp.x + 14, sp.y); g.moveTo(sp.x, sp.y + 5); g.lineTo(sp.x, sp.y + 14); stroke(AMBER, 2);
            text(Math.round(best.dist) + ' m', sp.x + 17, sp.y - 8, AMBER, 11);
          }
        }
      }
      // Lenkwaffe: erfasstes Ziel einrahmen
      if (!TF.Render.follow && p.misW === 'rockets' && W.count(p, 'rockets') > 0) { // Raketen: Ziele bis 600 m, je Ziel eine Rakete
        const list = W.rocketTargets(world, p);
        for (const c of list) {
          const s = TF.Render.project({ x: c.t.x, y: c.t.y + W.TYPES[c.t.type].h, z: c.t.z });
          if (!s.front) continue;
          const r = 14, col = c.claimed ? AMBER : RED;
          g.beginPath(); g.moveTo(s.x, s.y - r); g.lineTo(s.x + r, s.y); g.lineTo(s.x, s.y + r); g.lineTo(s.x - r, s.y); g.closePath(); stroke(col, 2);
          if (c.claimed) { g.beginPath(); g.moveTo(s.x - r * 0.6, s.y); g.lineTo(s.x + r * 0.6, s.y); stroke(col, 2); }
        }
        if (p.weapon === 'rockets' || list.length) text(list.length ? 'ROCKETS: ' + list.filter((c) => !c.claimed).length + ' targets locked (up to 600 m)' : 'Rockets lock targets up to 600 m', w / 2, h * (small ? 0.62 : 0.66), list.length ? RED : AMBER, small ? 11 : 13, 'center');
      }
      if (!TF.Render.follow && W.MISSILES[p.misW] && W.count(p, p.misW) > 0) {
        const MS = W.MISSILES[p.misW], cand = W.findLock(world, p, p.misW, null, MS.range * 3); // auch Ziele ausserhalb der Reichweite zeigen
        if (cand) {
          const s = TF.Render.project({ x: cand.x, y: cand.y + W.TYPES[cand.type].h, z: cand.z });
          const dist = M.len(M.sub({ x: cand.x, y: cand.y + W.TYPES[cand.type].h, z: cand.z }, ac.pos)), inR = dist <= MS.range;
          if (s.front) {
            const r = 20 + (inR ? 3 * Math.sin(performance.now() / 90) : 0), col = inR ? RED : AMBER;
            g.beginPath(); g.rect(s.x - r, s.y - r, r * 2, r * 2); stroke(col, 2);
            if (!inR) g.setLineDash && (g.setLineDash([5, 4]), g.beginPath(), g.rect(s.x - r - 5, s.y - r - 5, r * 2 + 10, r * 2 + 10), stroke(col, 1), g.setLineDash([]));
            const hi = s.y - r - 24 < top0 + 66 && Math.abs(s.x - w / 2) < Math.min(360, w * 0.5) / 2 + 110; // oben am Kursband: beide Zeilen unter den Rahmen
            text(inR ? 'LOCKED' : 'TOO FAR', s.x, hi ? s.y + r + 16 : s.y - r - 8, col, 12, 'center'); // Name, Entfernung und Reichweiten stehen unter dem Zielkreis
          }
        } else if (p.weapon === p.misW && !TF.Render.follow && !ac.onGround && W.count(p, p.misW) > 0) H.noTgt = true;
      }
      // Zielmarken; das Ziel, das dem Zielkreuz am naechsten liegt, bekommt Namen und Entfernung
      let nearest = null, named = null; const ch = TF.Render.project(M.add(ac.pos, M.mul(fa, 1200)));
      for (const t of world.targets) {
        if (!t.alive) continue;
        const T = W.TYPES[t.type], d = Math.hypot(t.x - ac.pos.x, t.y - ac.pos.y, t.z - ac.pos.z);
        if (T.civil) continue; // zivile Gebaeude sind keine Ziele
        if (W.isPrimary(world, t) && (!nearest || d < nearest.d)) nearest = { t, d };
        if (d > W.radarRange(p) || TF.Render.follow) continue; // Zielmarken nur im Radar (nicht in der Action cam)
        const s = TF.Render.project({ x: t.x, y: t.y + T.h, z: t.z });
        if (!s.front) continue;
        const r = Math.max(6, Math.min(26, (T.r * 900) / d));
        if (ch.front) { const pd = Math.hypot(s.x - ch.x, s.y - ch.y); if (pd < Math.max(70, r * 2.5) && (!named || pd < named.pd)) named = { pd, s, r, T, d, prim: W.isPrimary(world, t) }; }
        if (T.air) { // Luftziele: Viereck, rot in Reichweite der Sidewinder (4 km), sonst gelb
          const inR = d <= W.MISSILES.aam.range, q = Math.max(r, 8);
          g.beginPath(); g.rect(s.x - q, s.y - q, q * 2, q * 2); stroke(inR ? RED : AMBER, inR ? 2 : 1.2);
        } else { // Bodenziele: Raute, rot Einheiten (Fahrzeuge), gelb Gebaeude
          g.beginPath(); g.moveTo(s.x, s.y - r); g.lineTo(s.x + r, s.y); g.lineTo(s.x, s.y + r); g.lineTo(s.x - r, s.y); g.closePath();
          stroke(T.building ? AMBER : RED, W.isPrimary(world, t) ? 1.8 : 1.2);
        }
      }
      if (TF.Render.follow) { named = null; // Action cam: keine Zielinfo, dafuer ein Countdown bis zum Einschlag rechts der Mitte
        const fo = TF.Render.follow, sh = world.shots.find((q) => q.id === fo.id);
        if (sh) {
          const v = Math.hypot(sh.vel.x, sh.vel.y, sh.vel.z), tg = sh.target && world.targets.find((q) => q.id === sh.target && q.alive);
          let dist = null, eta = null;
          if (tg) { const c = { x: tg.x, y: tg.y + W.TYPES[tg.type].h * 0.5, z: tg.z }; dist = Math.hypot(c.x - sh.pos.x, c.y - sh.pos.y, c.z - sh.pos.z); eta = dist / Math.max(v, 1); }
          else { for (let k = 1; k <= 400; k++) { const t = k * 0.05, x = sh.pos.x + sh.vel.x * t, z = sh.pos.z + sh.vel.z * t, y = sh.pos.y + sh.vel.y * t - (sh.kind === 'missile' ? 0 : 4.9 * t * t);
            if (y <= TF.Terrain.surfaceAt(x, z)) { eta = t; dist = v * t; break; } } }
          H.eta = tg ? eta : null; H.etaKind = sh.kind; // fuer den Suchkopfton: nur mit erfasstem Ziel
          // Countdown unten mittig, so schmal wie sein Text
          const big = small ? 26 : 40, hot = eta !== null && eta < 1.5, pulse = hot && Math.floor(performance.now() / 160) % 2;
          const l1 = tg ? 'IMPACT IN · ' + W.TYPES[tg.type].name : 'IMPACT IN', l2 = eta === null ? '--.-- s' : eta.toFixed(2) + ' s';
          const l3 = dist === null ? '' : (dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(2) + ' km') + ' · ' + Math.round(v * 3.6) + ' km/h';
          const f1 = small ? 11 : 14, f3 = small ? 11 : 13, mw = (t, px) => { g.font = '700 ' + px + 'px ' + FONT; return g.measureText(t).width; };
          const gapY = small ? 7 : 10, bw2 = Math.max(mw(l1, f1), mw('00.00 s', big), mw(l3, f3)) + 36, bh = gapY * 4 + f1 + big * 0.78 + f3, bx = w / 2, by = h - (small ? 10 : 18) - bh; // drei Zeilen mit Luft dazwischen
          g.fillStyle = 'rgba(8,12,16,.68)'; g.beginPath(); g.roundRect(bx - bw2 / 2, by, bw2, bh, 8); g.fill();
          const y1 = by + gapY + f1 * 0.85, y2 = y1 + gapY + big * 0.78, y3 = y2 + gapY + f3;
          text(l1, bx, y1, AMBER, f1, 'center');
          text(l2, bx, y2, pulse ? '#ffffff' : hot ? RED : AMBER, big, 'center');
          if (l3) text(l3, bx, y3, 'rgba(230,236,232,.9)', f3, 'center');
        }
      }
      // Zielname und Reichweiten: rechts neben dem gruenen Kreis (Ziel und eigenes Fahrzeug bleiben frei); auf schmalen Bildschirmen darunter
      const side = !!(H.ring && ch.front) && w >= 560, al = side ? 'left' : 'center';
      const lx = side ? H.ring.x + H.ring.rad + 12 : H.ring && ch.front ? H.ring.x : named && named.s.x, ly = side ? H.ring.cy - 34 : H.ring && ch.front ? H.ring.y + 4 : named && named.s.y + named.r;
      const tcol = () => { // Touch: statt der Reichweitenzeilen nur die Farbe: gruen = Hauptwaffe oder gewaehlte Waffe trifft von hier, grau = zu weit weg
        const d = named.d, wt = p.weapon, MS = W.MISSILES[wt], T = named.T, full = p.gun > 0 || p.infinite;
        const ok = (full && d <= W.gunReach(W.gunOf(p))) || (wt && (W.count(p, wt) > 0 || p.infinite) && (MS ? d <= MS.range && (MS.seek === 'air' ? T.air : MS.seek === 'radar' ? T.radar : !T.air) : wt === 'rockets' && d <= W.ROCKET.seek.range));
        return ok ? GREEN : 'rgba(205,212,208,.85)'; };
      if (named) text(named.T.name + (named.prim ? ' ★' : '') + ' · ' + (named.d < 1000 ? Math.round(named.d / 10) * 10 + ' m' : (named.d / 1000).toFixed(1) + ' km'), lx, ly + 16, touch ? tcol() : named.prim ? RED : AMBER, small ? 11 : 13, al, true);
      if (named && !touch) { // darunter: ab welcher Entfernung Hauptwaffe und gewaehlte Waffe das Ziel erreichen
        const km = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km'), rows = [], T = named.T, d = named.d;
        const add = (name, range, wrong) => rows.push(wrong ? { s: name + ': ' + wrong, c: 'rgba(220,228,224,.75)' } : d <= range ? { s: name + ': in range (' + km(range) + ')', c: GREEN } : { s: name + ': ' + km(d - range) + ' closer (range ' + km(range) + ')', c: AMBER });
        if (p.gun > 0 || p.infinite) add(W.gunOf(p).short, W.gunReach(W.gunOf(p)));
        const wt = p.weapon, MS = W.MISSILES[wt];
        if (wt && (W.count(p, wt) > 0 || p.infinite)) {
          if (MS) add(W.STORES[wt].short, MS.range, MS.seek === 'air' ? (!T.air && 'air targets only') : MS.seek === 'radar' ? (!T.radar && 'radar targets only') : (T.air && 'ground targets only'));
          else if (wt === 'rockets') add('Rockets', W.ROCKET.seek.range);
          else rows.push({ s: (wt === 'carpet' ? 'Carpet' : W.STORES[wt].short) + ': use the bomb circle', c: 'rgba(220,228,224,.75)' });
        }
        rows.forEach((r, k) => text(r.s, lx, ly + 16 + (k + 1) * (small ? 13 : 15), r.c, small ? 10 : 12, al, true));
      }
      if (H.noTgt && !named && touch) { if (H.ring) text('No target', side ? lx : H.ring.x, ly + 16, 'rgba(205,212,208,.85)', small ? 11 : 13, al, true); } // Touch: kurz, am Platz des Zielnamens (der Bombenkreis bleibt frei)
      else if (H.noTgt && !named) text('NO TARGET ahead – seeker searches by itself after launch', w / 2, h * (small ? 0.62 : 0.66), AMBER, small ? 11 : 13, 'center'); // nur wenn gar kein Ziel benannt ist
      H.noTgt = false;
      // Kursband mit Zielpeilung
      const bw = touch ? Math.max(150, Math.min(360, w * 0.5, portrait ? w - 2 * (pad + ms + 12) : w - 2 * (280 + Math.max(IN.l, IN.r)))) : Math.min(360, w * 0.5), bx = w / 2, by = top0 + 6; // Touch: zwischen Karte und Kontoanzeige
      g.save(); g.beginPath(); g.rect(bx - bw / 2, by - 22, bw, 58); g.clip();
      for (let d = Math.floor((heading - 50) / 10) * 10; d <= heading + 50; d += 10) {
        const x = bx + ((d - heading) / 50) * (bw / 2), dd = (d + 360) % 360;
        g.beginPath(); g.moveTo(x, by + 12); g.lineTo(x, by + (dd % 30 ? 17 : 22)); stroke(GREEN, 1.2);
        if (dd % 30 === 0) text({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[dd] || String(dd / 10).padStart(2, '0'), x, by + 8, GREEN, 12, 'center');
      }
      if (nearest || world.mission.state !== 'fly') {
        const A = Te.AIRFIELD, tx = nearest ? nearest.t.x : A.x, tz = nearest ? nearest.t.z : A.z;
        let rel = (Math.atan2(tx - ac.pos.x, -(tz - ac.pos.z)) * 180) / Math.PI - heading;
        rel = ((rel + 540) % 360) - 180;
        const x = bx + (M.clamp(rel, -50, 50) / 50) * (bw / 2 - 6);
        g.beginPath(); g.moveTo(x, by + 24); g.lineTo(x - 6, by + 34); g.lineTo(x + 6, by + 34); g.closePath(); g.fillStyle = nearest ? RED : AMBER; g.fill();
        g.restore();
        const dist = Math.hypot(tx - ac.pos.x, tz - ac.pos.z) / 1000;
        text((nearest ? 'TARGET ' : 'AIRFIELD ') + dist.toFixed(1) + ' km', bx, by + 52, nearest ? RED : AMBER, small ? 12 : 13, 'center', true);
      } else g.restore();
      g.beginPath(); g.moveTo(bx, by + 12); g.lineTo(bx - 5, by + 4); g.lineTo(bx + 5, by + 4); g.closePath(); g.fillStyle = GREEN; g.fill();

      // Fahrt und Hoehe
      const midY = h * (small ? 0.36 : 0.42);
      // Fahrt, Hoehe und Steigen zeigen die Rundinstrumente unten; hier nur noch die Last
      // Last (g) steht unter dem Radar

      // Warnungen
      let warn = '';
      const wn = (k) => HU.warn.includes(k);
      if (wn('stall') && !ac.onGround && ac.alpha > TF.Flight.Pof(ac).stall * 0.92) warn = 'STALL';
      else if (wn('pullup') && !ac.onGround && agl < 90 && ac.vel.y < -12) warn = 'PULL UP';
      else if (wn('toofast') && !ac.onGround && agl < 120 && ac.vel.y < -15) warn = 'SINK RATE';
      else if (wn('toofast') && TF.Flight.Pof(ac).landMax && !ac.onGround && agl < 70 && ac.vel.y < -1 && ac.speed > TF.Flight.Pof(ac).landMax) warn = 'TOO FAST';
      else if (wn('gear') && !ac.onGround && !ac.gear && agl < 150 && ac.speed < 95 && ac.vel.y < 0) warn = 'GEAR';
      if (warn && Math.floor(performance.now() / 250) % 2) text(warn, w / 2, h * 0.3, RED, fs + 6, 'center');
    }

    // Ausserhalb des Kampfgebiets (der Karte): blinkende Warnung mit dem Abstand bis zur Explosion
    if (p.outside > 0 && !ac.crashed) {
      const left = W.BOUNDS.kill - p.outside, big = small ? 15 : 22, y0 = touch && h > w ? h * 0.5 : h * 0.2; // Handy hoch: oben stehen die Instrumente
      g.fillStyle = 'rgba(120,10,8,.72)'; g.beginPath(); g.roundRect(w / 2 - (small ? 170 : 250), y0 - big - 8, small ? 340 : 500, big * 2 + 22, 8); g.fill();
      if (Math.floor(performance.now() / 300) % 2) text('RETURN TO THE COMBAT AREA', w / 2, y0, '#fff', big, 'center');
      text(ac.invulnerable ? 'outside the map · invulnerable' : 'turn back – destroyed in ' + Math.max(0, Math.round(left)) + ' m', w / 2, y0 + big + 6, '#ffd2c8', small ? 12 : 15, 'center');
    }
    // Action cam: die ganze Leiste unten (Instrumente, Waffenfelder, Radar am Desktop) wird ausserhalb des Bildes gezeichnet und nimmt keine Klicks an
    const camOff = !!TF.Render.follow, hits0 = H.hits.length; if (camOff) { g.save(); g.translate(0, 99999); }
    // ---------- Cockpitleiste: Schubhebel, Fahrt, Zustand, Treibstoff, Hoehe, Steigen, Waffe ----------
    // Desktop und Handy quer: unten mittig. Handy hoch: oben unter der Knopfleiste.
    const fuelPct = p.fuel / (p.fuelMax || TF.Flight.Pof(ac).fuelMax);
    // Waffenlisten (nur Desktop): unter dem Raketenbild die Raketen, unter dem Bombenbild die Bomben
    const wl = { mis: [], bomb: [], lh: small ? 13 : 15, ws: Math.round(M.clamp(R * 0.25, 8, 11)) }; // Schrift passt sich der Feldbreite an
    if (!touch && !ac.crashed) {
      const has = (t) => p.stations.includes(t) || (t === 'carpet' && p.full && p.full.bay > 0);
      const line = (t, sel) => ({ s: (t === sel ? '▶ ' : '  ') + (t === 'carpet' ? 'Carpet' : W.STORES[t].short), n: p.infinite ? '∞' : String(W.count(p, t)), c: t === sel ? AMBER : W.count(p, t) ? GREEN : 'rgba(125,255,154,.45)' });
      if (HU.missiles) wl.mis = W.MIS_ORDER.filter(has).map((t) => line(t, p.misW)); if (HU.bombs) wl.bomb = W.BOMB_ORDER.filter(has).map((t) => line(t, p.bombW));
    }
    wl.gun = []; // mehrere Hauptwaffen (Bordwaffe und Geschuetztuerme): je Waffenart eine Zeile mit dem gemeinsamen Vorrat
    if (!touch && !ac.crashed && (p.pool || p.gunType2)) { const am = W.ammoByGun(p); wl.gun = Object.keys(am).map((k) => ({ s: (k === p.gunType ? '▶ ' : '  ') + W.GUNS[k].short, n: p.infinite ? '∞' : String(Math.ceil(am[k])), c: am[k] > 0 || p.infinite ? (k === p.gunType ? AMBER : GREEN) : RED })); }
    const listH = wl.gun.length * wl.lh + (wl.gun.length ? 4 : 0); // nur noch die Zeilen unter der Hauptwaffe (Schlachtkreuzer) brauchen Platz unter der Leiste
    const gy = portrait ? pgy : h - IN.b - pad - R - (small ? 26 : 32) - listH; // beide Bilder auf gleicher Hoehe
    H.barTop = portrait ? null : gy - R - 34; // Oberkante der Leiste samt Waffenlaschen (fuer den Hangar-Knopf)
    const items = []; // Breiten in Pixeln, von links nach rechts
    const GW = { lever: 0.6, fuel: 1.2 }; // Breite in R; alle anderen Instrumente 2 R
    if (!touch) items.push({ k: 'gun', w: 2.5 * R }); // Touch: die Waffenfelder stehen rechts unten uebereinander (siehe unten)
    for (const k of HU.gauges) if (k !== 'lever' || !touch) { if (k === 'vario' && !touch) items.push({ k: 'radar', w: 3.7 * R }); items.push({ k, w: (GW[k] || 2) * R }); } // welche Instrumente: W.HUD je Steuerklasse; Radar zwischen Hoehenmesser und Steiganzeige
    if (!touch && !items.some((it) => it.k === 'radar')) items.push({ k: 'radar', w: 3.7 * R }); // Bodenfahrzeuge: Radar am Ende der Instrumente
    // Raketen, daneben Bomben; am Desktop steht rechts neben jeder Liste das Bild des gewaehlten Typs
    if (HU.missiles && !touch) items.push({ k: 'weapon', w: 2.5 * R }); // je ein Bild fuer Raketen und Bomben: das Mausrad schaltet den Typ durch, die Stueckzahl steht im Bild
    if (HU.bombs && !touch) items.push({ k: 'weapon2', w: 2.5 * R });
    const total = items.reduce((n, it) => n + it.w, 0) + gp * (items.length - 1);
    let cx = w / 2 - total / 2;
    if (portrait) cx = Math.max(pad + 112, w - pad - total); // rechts neben Karte und Knoepfen
    // Touch: links Knueppel und Schubregler, rechts die Waffenfelder (unten die Hauptwaffe, darueber Raketen und Bomben)
    const cap = 4, tbw = 2.5 * R, txB = w - IN.r - 12 - tbw / 2, txA = txB - tbw - gp, gyG = h - IN.b - 10 - cap - R, gyW = gyG - 2 * R - cap - 5, gyW2 = gyW - 2 * R - cap - 5; // eine Spalte: oben Raketen, darunter Bomben, unten die Hauptwaffe
    const thrEl = touch && document.getElementById('thr'), leftRes = thrEl ? thrEl.getBoundingClientRect().right + 10 : 190;
    if (touch && !portrait) cx = M.clamp(cx, leftRes, Math.max(leftRes, txA - tbw / 2 - 10 - total)); // Instrumente zwischen Schubregler und Waffenfeldern
    const cockpit = {};
    for (const it of items) { cockpit[it.k] = cx + it.w / 2; cx += it.w + gp; }
    if (!touch && cockpit.radar !== undefined) { // Desktop: Radar genau in der Bildmitte; links davon Zustand, Fahrt, Tank, Schubhebel, Hauptwaffe; rechts Hoehe, Steigen, Raketen, Bomben
      const wd = {}; for (const it of items) wd[it.k] = it.w;
      const place = (keys, dir) => { let x = w / 2 + dir * (wd.radar / 2 + gp); for (const k of keys) if (wd[k] !== undefined) { cockpit[k] = x + dir * wd[k] / 2; x += dir * (wd[k] + gp); } };
      cockpit.radar = w / 2; place(['hp', 'speed', 'fuel', 'lever', 'gun'], -1); place(['alt', 'vario', 'weapon', 'weapon2'], 1);
    }
    if (touch && !portrait) { // Handy quer: Zustand genau in der Mitte (unter dem Hangar-Knopf), links davon die Fahrt, rechts Hoehe und Steigen; der Tank steht rechts neben dem Schubregler
      const c0 = w / 2, st = 2 * R + gp;
      if (cockpit.hp !== undefined) cockpit.hp = c0; if (cockpit.speed !== undefined) cockpit.speed = c0 - st;
      if (cockpit.alt !== undefined) cockpit.alt = c0 + st; if (cockpit.vario !== undefined) cockpit.vario = c0 + 2 * st;
      if (cockpit.fuel !== undefined) cockpit.fuel = Math.min(leftRes + 0.6 * R, c0 - st - R - gp - 0.6 * R);
    }
    if (touch) { cockpit.gun = txB; if (HU.bombs) cockpit.weapon2 = txB; if (HU.missiles) cockpit.weapon = txB; }
    const ggy = touch ? gyG : gy, wyB = touch ? gyW : gy, wyM = touch ? (HU.bombs ? gyW2 : gyW) : gy; // Hoehe der Hauptwaffe und der Raketen-/Bombenfelder
    if (cockpit.radar !== undefined) { radarInBar = true; rw = 3.7 * R; rh = rw * 0.42; rcx = cockpit.radar; rcy = gy + R * 0.25; }
    if (nukeLine) text(nukeLine.msg, w / 2, portrait ? h * 0.56 : gy - R - 12, nukeLine.col, small ? 12 : 15, 'center', true);
    if (!ac.crashed) {
      const agl = ac.pos.y - Te.surfaceAt(ac.pos.x, ac.pos.z);
      gaugeGun(cockpit.gun, ggy, R, p, small);
      const hits0 = [['fire', cockpit.gun, ggy], ['launch', cockpit.weapon, wyM], ['release', cockpit.weapon2, wyB]].filter((q) => q[1] !== undefined).map(([a, x, y]) => ({ a, x0: x - 1.25 * R, x1: x + 1.25 * R, y0: y - 1.1 * R, y1: y + 1.1 * R })); H.hits = hits0;
      if (touch) { // Touch: Hauptwaffe bis in die Bildschirmecke tippbar; links neben Raketen und Bomben zwei Pfeile, die den Typ durchschalten
        H.hits[0] = { a: 'fire', x0: txB - tbw / 2 - 3, x1: w, y0: gyG - R - 2, y1: h };
        for (const q of H.hits) if (q.a !== 'fire') { q.x1 = w; q.y0 = q.y0 + 0.1 * R - 2; q.y1 = q.y1 - 0.1 * R + cap; }
        for (const [x, y, grp] of [[cockpit.weapon, wyM, 'mis'], [cockpit.weapon2, wyB, 'bomb']]) { if (x === undefined) continue; // Punkte links am Feld: geladene Typen, der gewaehlte hell (hoch oder runter wischen wechselt)
          const L = (grp === 'mis' ? W.MIS_ORDER : W.BOMB_ORDER).filter((t) => p.stations.includes(t) || (t === 'carpet' && p.full && p.full.bay > 0)), cur = grp === 'mis' ? p.misW : p.bombW; if (L.length < 2) continue;
          L.forEach((t, i) => { g.fillStyle = t === cur ? AMBER : 'rgba(232,236,245,.55)'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.beginPath(); g.arc(x - tbw / 2 - 9, y + (i - (L.length - 1) / 2) * 9, t === cur ? 3.4 : 2.4, 0, 7); g.fill(); g.stroke(); }); }
      } // Tipp aufs Waffenfeld feuert
      if (touch && small) strip(portrait ? (padL + ms + w - IN.r) / 2 : w / 2, portrait ? top0 + 70 : h - IN.b - pad - 30, ac.speed * 3.6, HU.gauges.includes('alt') ? Math.max(0, ac.pos.y) : null, p.hp, TF.World.energyOf(p.craft) * ((p.sk && p.sk.armor) || 1), fuelPct, !!p.infinite);
      else {
      if (cockpit.lever) gaugeLever(cockpit.lever, gy, R, ac.throttle, small);
      gaugeSpeed(cockpit.speed, gy, R, ac.speed * 3.6, small, HU.speed);
      gaugePlane(cockpit.hp, gy, R, p.hp, small, p.craft, Math.round(TF.World.energyOf(p.craft) * ((p.sk && p.sk.armor) || 1)));
      gaugeFuel(cockpit.fuel, gy, R, fuelPct, p.infinite ? Infinity : p.fuel, (p.fuelMax || 0) > TF.Flight.Pof(ac).fuelMax ? TF.Flight.Pof(ac).fuelMax / p.fuelMax : 0, small);
      if (cockpit.alt) gaugeAlt(cockpit.alt, gy, R, Math.max(0, ac.pos.y), agl, ac.onGround, small);
      if (cockpit.vario) gaugeVario(cockpit.vario, gy, R, ac.vel.y, small);
      }
      { const bw = 2.5 * R, ph = 2 * R + (small ? 24 : 30); // Raketen- und Bombenfeld: Bild des gewaehlten Typs; am Desktop ein dicker Rahmen um das aktive (rechte Maustaste)
        const field = (cx, ty, grp, has) => { if (cx === undefined) return; const wy = grp === 'mis' ? wyM : wyB, top = wy - R; gaugeWeapon(cx, wy, R, ty || null, grp, p, small, !touch);
          const act = W.groupOf(p.weapon) === grp && has;
          if (!touch && act) { g.strokeStyle = AMBER; g.lineWidth = 2.5; g.beginPath(); g.roundRect(cx - bw / 2 - 3, top - 3, bw + 6, 2 * R + 6, 10); g.stroke(); } // Rahmen nur ums Bild, die Beschriftung darunter bleibt frei
          // Lasche ueber dem Feld: ausloesen und mit der Kamera hinterherfliegen (Tipp/Klick; Taste K fuer das aktive Feld)
          if (touch && grp === 'bomb') return; // Touch: keine Action-cam-Lasche ueber den Bomben
          const th = Math.round(R * (touch ? 1.3 : 1)), ty0 = top - th - 5, on = !!has;
          g.fillStyle = on ? 'rgba(10,14,16,.78)' : 'rgba(10,14,16,.4)'; g.strokeStyle = act ? AMBER : 'rgba(160,170,165,.85)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(cx - bw / 2, ty0, bw, th, 7); g.fill(); g.stroke();
          const ex = cx - (touch ? 0 : bw * 0.26), ey = ty0 + th / 2, ew = th * 0.42, col = on ? (act ? AMBER : '#e8ecf5') : 'rgba(232,236,245,.35)';
          g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ex - ew, ey); g.quadraticCurveTo(ex, ey - ew * 0.95, ex + ew, ey); g.quadraticCurveTo(ex, ey + ew * 0.95, ex - ew, ey); g.stroke();
          g.beginPath(); g.arc(ex, ey, ew * 0.3, 0, Math.PI * 2); g.fill();
          if (!touch) { text(act ? 'K' : 'fire +', cx + bw * 0.2, ey - 1, col, act ? (small ? 12 : 14) : (small ? 9 : 10), 'center'); text('action cam', cx + bw * 0.2, ey + (small ? 9 : 11), col, small ? 8 : 9, 'center'); }
          if (on) H.hits.push({ a: grp === 'mis' ? 'camM' : 'camB', x0: cx - bw / 2, x1: cx + bw / 2, y0: ty0 - 3, y1: ty0 + th + 2 }); };
        const left = (t) => !!t && (p.infinite || W.count(p, t) > 0); field(cockpit.weapon, p.misW, 'mis', left(p.misW)); field(cockpit.weapon2, p.bombW, 'bomb', left(p.bombW)); }
      if (p.boostMax > 0) { // Ladebalken der Schubduesen ueber dem Kanonenfeld
        const bw = 2.5 * R, bcx = touch ? txA : cockpit.gun, bx = bcx - bw / 2, bh = small ? 7 : 9, byy = touch ? gyG + R * 0.3 : gy - R - bh - (small ? 6 : 8); // Touch: links neben der Hauptwaffe
        const k = p.infinite ? 1 : p.boost / p.boostMax, on = ac.boost > 0;
        g.fillStyle = 'rgba(10,14,16,.72)'; g.fillRect(bx, byy, bw, bh);
        g.fillStyle = on ? (Math.floor(performance.now() / 90) % 2 ? '#bfe4ff' : '#4aa8ff') : k > 0.25 ? '#4aa8ff' : RED; g.fillRect(bx + 1, byy + 1, (bw - 2) * k, bh - 2);
        g.strokeStyle = 'rgba(160,170,165,.85)'; g.lineWidth = 1; g.strokeRect(bx, byy, bw, bh);
        text((on ? 'BOOST ' : 'Booster ') + (p.infinite ? '∞' : Math.round(k * 100) + ' %'), bcx, byy - 3, on ? '#bfe4ff' : '#7fc4ff', small ? 10 : 11, 'center');
      }
    }
    if (p.service) text('SERVICE IN PROGRESS', w / 2, h * 0.5, AMBER, small ? 14 : 18, 'center');
    if (!ac.crashed && fuelPct < 0.15 && Math.floor(performance.now() / 400) % 2) text(fuelPct > 0 ? 'FUEL LOW' : 'FUEL EMPTY', w / 2, h * 0.36, RED, small ? 13 : 16, 'center');
    const nf = TF.Render.nukeFlash ? (performance.now() - TF.Render.nukeFlash) / 1000 : 99; // Lichtblitz der Kernexplosion
    if (nf < 3.5) { g.fillStyle = 'rgba(' + (TF.Render.nukeTint || '255,252,235') + ',' + Math.max(0, 1 - nf / 3.5).toFixed(2) + ')'; g.fillRect(0, 0, w, h); }
    if (H.hitAt && performance.now() - H.hitAt < 220) { // Treffer: roter Rand
      const a = 1 - (performance.now() - H.hitAt) / 220, gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      gr.addColorStop(0, 'rgba(255,40,20,0)'); gr.addColorStop(1, 'rgba(255,40,20,' + (0.55 * a).toFixed(2) + ')');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }

    // Status unten links: Schub, Fahrwerk, Klappen
    const by2 = h - pad - (touch ? (small ? 150 : 170) : 0);
    if (!touch) {
      const stt = (k) => HU.status.includes(k);
      if (stt('gear') && !ac.crashed) text('Gear ' + (ac.gear ? 'DOWN' : 'UP'), pad, by2 - 6, ac.gear ? AMBER : GREEN, 12);
      if (stt('turrets') && TF.Render.aim && p.turretsOnAim !== undefined) text(p.turretsOnAim ? p.turretsOnAim + ' turrets follow your view' : 'No turret bears on your view', pad, by2 - 6, p.turretsOnAim ? AMBER : GREEN, 12);
      if (stt('rotor') && (ac.rotor === undefined ? 1 : ac.rotor) < 0.97) text('ROTOR ' + Math.round((ac.rotor || 0) * 100) + ' %' + (ac.throttle < TF.Flight.H.rotorIdle ? ' – spinning down, add throttle!' : ' – spinning up'), pad, by2 - 6, ac.rotor < 0.6 ? RED : AMBER, 13);
    } else {
      if (HU.status.includes('gear')) text(ac.gear ? 'GEAR' : '', radarInBar ? padL + ms + 10 : rcx + rw / 2 + 8, radarInBar ? top0 + 14 : rcy + (portrait ? -10 : 4), AMBER, 12, 'left');
    }
    // Waffenlisten unter den beiden Waffenfeldern, linksbuendig an deren Kante
    if (wl.gun.length) {
      const ly0 = gy + R + (small ? 26 : 32) + wl.lh;
      const col = (list, cx) => list.forEach((l, i) => { // Name links, Stueckzahl rechts in der Breite des Waffenfelds
        text(l.s, cx - 1.25 * R, ly0 + i * wl.lh, l.c, wl.ws, 'left');
        text(l.n, cx + 1.25 * R, ly0 + i * wl.lh, l.c, wl.ws, 'right');
      });
      col(wl.gun, cockpit.gun);
    }
    { // nicht nur beim Schlachtkreuzer: Fahrtstreifen und Fernglas-Hinweis gelten fuer alle Fahrzeuge
      { const rush = TF.Render.rush || 0; // Fahrtstreifen am Bildrand ab etwa zwei Dritteln der Hoechstfahrt
        if (rush > 0.55 && !ac.crashed) { g.save(); g.strokeStyle = '#fff'; g.lineCap = 'round'; const n = Math.round((rush - 0.55) * 60), R0 = Math.hypot(w, h) / 2;
          for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r0 = R0 * (0.62 + Math.random() * 0.3), len = R0 * (0.05 + Math.random() * 0.12) * rush;
            g.globalAlpha = 0.12 + Math.random() * 0.22; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0); g.lineTo(w / 2 + Math.cos(a) * (r0 + len), h / 2 + Math.sin(a) * (r0 + len)); g.stroke(); }
          g.restore(); } }
      if ((TF.Render.zoom || 1) > 1) text('BINOCULARS ×' + TF.Render.zoom, w / 2, h * 0.62, AMBER, small ? 11 : 13, 'center', true);
    }

    if (camOff) { g.restore(); H.hits.length = hits0; }
    // Mehrspieler: Name und Entfernung ueber den Fahrzeugen der Mitspieler
    if (!TF.Render.follow) for (const k in world.players) { const o = world.players[k]; if (k === id || !o.remote || !o.net) continue;
      const d = M.len(M.sub(o.ac.pos, p.ac.pos)), q = TF.Render.project(o.ac.pos), col = W.playerColor(o); // farbiger Kasten um das Fahrzeug, Name darueber
      if (!q.front || q.x < -40 || q.x > w + 40 || q.y < -40 || q.y > h + 40) continue;
      const cd = W.craftDef(o.craft), len = Math.max(8, 2 * Math.max(...cd.x.map(Math.abs)), 2 * (cd.hitR || 0)), half = M.clamp(len * 0.6 * h / Math.max(1, d), 9, 90), c = half * 0.45;
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4; corners(q.x, q.y, half, c); g.strokeStyle = col; g.lineWidth = 2; corners(q.x, q.y, half, c);
      text((o.num ? o.num + ' ' : '') + (o.name || 'Player') + (o.ac.crashed || o.hp <= 0 ? ' ✕' : '') + ' · ' + (o.kills || 0) + ' kills · ' + (d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'), q.x, q.y - half - 8, col, small ? 11 : 13, 'center', true); }
    // Karte oben links
    if (!map || mapSeed !== Te.key) buildMap();
    const mx = padL, my = top0, toMap = (x, z) => [mx + (x / Te.SIZE + 0.5) * ms, my + (z / Te.SIZE + 0.5) * ms];
    g.fillStyle = 'rgba(8,16,24,.55)'; g.fillRect(mx, my, ms, ms); g.drawImage(map, mx, my, ms, ms);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.strokeRect(mx, my, ms, ms);
    if (touch) { // Touch: roter Menue-Knopf rechts neben der Karte (fragt nach und fuehrt ins Hauptmenue)
      const bw2 = 40, bh2 = small ? 36 : 40, bx2 = mx, by2 = my + ms + 6; // Touch: kleiner Menue-Knopf (drei Striche) links unter der Karte
      g.fillStyle = 'rgba(150,40,34,.88)'; g.strokeStyle = '#ff8a7a'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(bx2, by2, bw2, bh2, 7); g.fill(); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); for (const d of [-6, 0, 6]) { g.moveTo(bx2 + 11, by2 + bh2 / 2 + d); g.lineTo(bx2 + bw2 - 11, by2 + bh2 / 2 + d); } g.stroke();
      H.hits.push({ a: 'menu', x0: 0, x1: bx2 + bw2 + 8, y0: by2 - 4, y1: by2 + bh2 + 6 });
    }
    const A = Te.AIRFIELD, [ax, az] = toMap(A.x, A.z - A.halfLen), [bx2, bz2] = toMap(A.x, A.z + A.halfLen);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, az); g.lineTo(bx2, bz2); g.stroke();
    g.fillStyle = '#f2c230'; { const [hx, hz] = toMap(A.x - 200, A.z + 150); g.fillRect(hx - 2, hz - 2, 4, 4); } // Wartungsflaeche
    for (const t of world.targets) if (t.alive) { const [x, z] = toMap(t.x, t.z), T = W.TYPES[t.type]; g.fillStyle = T.civil ? 'rgba(235,240,255,.75)' : W.isPrimary(world, t) ? RED : AMBER; if (T.civil) g.fillRect(x - 0.7, z - 0.7, 1.4, 1.4); else g.fillRect(x - 1.5, z - 1.5, 3, 3); }
    for (const k in world.players) {
      const o = world.players[k].ac, [x, z] = toMap(o.pos.x, o.pos.z), yaw = M.toEuler(o.q).yaw;
      g.save(); g.translate(x, z); g.rotate(-yaw); g.fillStyle = k === id ? '#fff' : W.playerColor(world.players[k]); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 5); g.lineTo(0, 2.5); g.lineTo(-4, 5); g.closePath(); g.fill(); if (k !== id) g.stroke(); g.restore();
    }
    if (camOff && !touch) { g.save(); g.translate(0, 99999); }
    // Radar: Scheibe in Schraegsicht, Kurs nach oben. Jeder Kontakt sitzt an einem Stiel ueber oder unter der Ebene:
    // nach oben = hoeher als ich, nach unten = tiefer. Rot Bodenziele, gelb Luftziele, blau Mitspieler.
    if (!ac.crashed) {
      const range = W.radarRange(p); // Radarreichweite (Skill); links unter der Karte, damit die Bildmitte frei bleibt
      const yawR = M.toEuler(ac.q).yaw, cs = Math.cos(yawR), sn = Math.sin(yawR);
      g.save();
      g.fillStyle = 'rgba(8,20,14,.62)'; g.strokeStyle = 'rgba(120,230,150,.75)'; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(rcx, rcy, rw / 2, rh / 2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(120,230,150,.3)';
      for (const f of [1 / 3, 2 / 3]) { g.beginPath(); g.ellipse(rcx, rcy, rw / 2 * f, rh / 2 * f, 0, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(rcx - rw / 2, rcy); g.lineTo(rcx + rw / 2, rcy); g.moveTo(rcx, rcy - rh / 2); g.lineTo(rcx, rcy + rh / 2); g.stroke();
      g.beginPath(); g.moveTo(rcx, rcy); g.lineTo(rcx - rw * 0.33, rcy - rh * 0.47); g.moveTo(rcx, rcy); g.lineTo(rcx + rw * 0.33, rcy - rh * 0.47); g.stroke(); // Blickfeld
      const blips = [];
      for (const t of world.targets) { const T = W.TYPES[t.type]; if (t.alive && !T.civil) blips.push({ x: t.x, y: t.y + (T.h || 0), z: t.z, c: T.air ? '#ffd84a' : RED, air: T.air }); }
      for (const k in world.players) if (k !== id && !world.players[k].ac.crashed) { const o = world.players[k].ac.pos; blips.push({ x: o.x, y: o.y, z: o.z, c: W.playerColor(world.players[k]), air: false, mate: true }); } // Mitspieler: farbiger Punkt
      for (const b of blips) {
        const dx = b.x - ac.pos.x, dz = b.z - ac.pos.z;
        let right = dx * cs - dz * sn, fwd = -dx * sn - dz * cs; // in Flugrichtung gedreht
        const d = Math.hypot(right, fwd); if (d > range) continue; // ausserhalb des Radars unsichtbar (die Karte zeigt weiter alles)
        const px = rcx + (right / range) * rw / 2, py = rcy - (fwd / range) * rh / 2;
        const dh = M.clamp((b.y - ac.pos.y) / 1500, -1, 1) * rh * 0.9, by = py - dh;
        g.globalAlpha = d > range ? 0.45 : 1; g.strokeStyle = b.c; g.fillStyle = b.c; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px, by); g.stroke();
        g.fillRect(px - 1.5, py - 0.5, 3, 1); // Fusspunkt auf der Ebene
        if (b.air) { g.beginPath(); g.moveTo(px, by - 3.5); g.lineTo(px + 3.2, by + 2.5); g.lineTo(px - 3.2, by + 2.5); g.closePath(); g.fill(); }
        else { g.beginPath(); g.arc(px, by, b.mate ? 3.6 : 2.4, 0, Math.PI * 2); g.fill(); if (b.mate) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); } }
      }
      g.globalAlpha = 1; g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(rcx, rcy - 5); g.lineTo(rcx + 3.5, rcy + 3); g.lineTo(rcx - 3.5, rcy + 3); g.closePath(); g.fill();
      if (!touch) text('RADAR ' + (range / 1000).toFixed(1).replace('.0', '') + ' km', rcx - rw / 2, rcy + rh / 2 + 14, 'rgba(150,240,170,.9)', small ? 9 : 10, 'left');
      if (!touch && HU.marks.includes('gload')) text(ac.gload.toFixed(1) + ' g', rcx + rw / 2, rcy + rh / 2 + 14, Math.abs(ac.gload) > 5 ? AMBER : GREEN, small ? 11 : 12, 'right');
      g.restore();
    }
    if (camOff && !touch) g.restore();
    // Auftrag und Meldungen
    const m = world.mission;
    const line = touch ? (m.civil ? m.civil + ' civilian · ' : '') + (m.state === 'fly' ? m.left + ' left' : m.state === 'rtb' ? 'Land at the airfield' : m.state === 'won' ? 'Mission over' : '') + ' · ' + (p.kills || 0) + ' kills' : (p.infinite ? 'Free play · ' : '') + (m.civil ? 'Civilian buildings destroyed: ' + m.civil + ' · ' : '') + (m.state === 'fly' ? 'Main targets left: ' + m.left : m.state === 'rtb' ? 'Return to the airfield and land' : m.state === 'won' ? 'Mission over' : '') + ' · Kills: ' + (p.kills || 0);
    { const sz = small ? 12 : 15; g.font = `700 ${sz}px ${FONT}`; const fits = mx + ms + 14 + g.measureText(line).width < w / 2 - Math.min(360, w * 0.5) / 2 - 12; // passt die Zeile links neben das Kursband?
      if (fits && !touch) text(line, mx + ms + 14, my + sz + 3, m.state === 'fly' ? GREEN : AMBER, sz, 'left', true);
      else if (portrait && small) text(line, (padL + ms + w - IN.r) / 2, top0 + 118, m.state === 'fly' ? GREEN : AMBER, sz, 'center', true); // Handy hoch: unter den beiden Balken
      else text(line, portrait ? rcx + rw / 2 + 10 : touch ? mx + 52 : mx + 7, portrait ? rcy + 12 : touch ? top0 + ms + 6 + (small ? 23 : 26) : top0 + ms + (small ? 20 : 24), m.state === 'fly' ? GREEN : AMBER, sz, 'left', true); } // sonst direkt unter der Karte (Touch: immer; das Radar steht darunter)
    { const now = performance.now(); pops = pops.filter((q) => now - q.t0 < 2200);
      for (const q of pops) { const k = (now - q.t0) / 2200, sp = TF.Render.project(q.pos); if (!sp.front) continue;
        g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; text(q.text, sp.x, sp.y - 26 - k * 46, q.color, small ? 13 : 16, 'center'); g.globalAlpha = 1; }
      if (!ac.crashed && now - H.hitMark < 160) { const a2 = TF.Render.project(M.add(ac.pos, M.mul(fa, 1200))); // Treffer: vier Striche ums Zielkreuz
        if (a2.front) { g.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(a2.x + sx * 9, a2.y + sy * 9); g.lineTo(a2.x + sx * 17, a2.y + sy * 17); } stroke('#fff', 2.5); } } }
    if (message && performance.now() < message.until) { if (message.top) text(message.text, w / 2, top0 + 6 + 52 + (small ? 20 : 24), AMBER, small ? 11 : 13, 'center', true); else text(message.text, w / 2, h * (small ? 0.42 : 0.22), AMBER, small ? 14 : 19, 'center', true); }
  };
})();
