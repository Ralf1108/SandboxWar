// Sandbox War – Bilder fuer die Waffenauswahl: eigene Vektorzeichnungen, im Code erzeugt (keine Bilddateien)
(function () {
  'use strict';
  const TF = window.TF;
  const A = (TF.Art = {});

  // Gemeinsame Verlaeufe und Filter; einmal unsichtbar ins Dokument gelegt
  A.DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="gOlive" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3b070"/><stop offset=".35" stop-color="#6f7c45"/><stop offset="1" stop-color="#2c331b"/></linearGradient>
    <linearGradient id="gSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f4f5"/><stop offset=".3" stop-color="#aab3b8"/><stop offset=".75" stop-color="#5d666c"/><stop offset="1" stop-color="#30363a"/></linearGradient>
    <linearGradient id="gDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c858a"/><stop offset=".4" stop-color="#3d4549"/><stop offset="1" stop-color="#15191b"/></linearGradient>
    <linearGradient id="gBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a6"/><stop offset=".45" stop-color="#d0a03a"/><stop offset="1" stop-color="#6e4d12"/></linearGradient>
    <linearGradient id="gHull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aab6ae"/><stop offset=".5" stop-color="#6c7a72"/><stop offset="1" stop-color="#39433e"/></linearGradient>
    <linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset=".4" stop-color="#2b5f80"/><stop offset="1" stop-color="#0c2233"/></linearGradient>
    <radialGradient id="gFlame" cx=".25" cy=".5" r=".8"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffc341"/><stop offset=".8" stop-color="#ff5a1f" stop-opacity=".7"/><stop offset="1" stop-color="#ff3a00" stop-opacity="0"/></radialGradient>
    <linearGradient id="gWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#d5dadc"/><stop offset="1" stop-color="#6f787d"/></linearGradient>
    <linearGradient id="gSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9cfa4"/><stop offset=".4" stop-color="#a39766"/><stop offset="1" stop-color="#4a4328"/></linearGradient>
    <radialGradient id="gSeeker" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d9f2ff"/><stop offset=".5" stop-color="#3f6f8f"/><stop offset="1" stop-color="#0b1c28"/></radialGradient>
    <radialGradient id="gBall" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#b7c486"/><stop offset=".5" stop-color="#6f7c45"/><stop offset="1" stop-color="#262c17"/></radialGradient>
    <radialGradient id="gPodFront" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#eef1f2"/><stop offset=".55" stop-color="#8f989d"/><stop offset="1" stop-color="#3a4145"/></radialGradient>
    <radialGradient id="gIntake" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#05070a"/><stop offset=".75" stop-color="#1b2126"/><stop offset="1" stop-color="#59636a"/></radialGradient>
    <filter id="fSoft" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="fGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5"/></filter>
  </defs></svg>`;

  const svg = (w, h, body) => `<svg class="art" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  const pylon = `<path d="M44 4h54l-6 13H50z" fill="url(#gDark)" stroke="#0e1113" stroke-width="1"/><rect x="40" y="0" width="62" height="5" rx="1.5" fill="#566067"/>`;
  const shadow = (cx, w) => `<ellipse cx="${cx}" cy="64" rx="${w}" ry="3.5" fill="#000" opacity=".45" filter="url(#fSoft)"/>`;

  // Bild einer Last fuer das Canvas der Anzeige: eigenstaendiges SVG mit den Verlaeufen, als Image zwischengespeichert
  const imgs = {};
  A.gunImage = function (type) { // Bild der Hauptwaffe fuer die Cockpitleiste
    const key = 'gun:' + type; if (imgs[key]) return imgs[key];
    const defs = A.DEFS.slice(A.DEFS.indexOf('<defs>'), A.DEFS.indexOf('</defs>') + 7);
    const src = A.gun(true, type).replace(/<svg class="art"([^>]*) viewBox="0 0 (\d+) (\d+)"/, '<svg$1 width="$2" height="$3" viewBox="0 0 $2 $3"').replace(' aria-hidden="true">', '>' + defs);
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    return (imgs[key] = im);
  };
  // Zielart einer Lenkwaffe (W.MISSILES[type].seek): Symbol, Kurztext, Farbe; fuer Waffenfelder im Flug und die Slots im Hangar
  A.SEEK = {
    air:    { label: 'AIR',    color: '#5fbfff', tip: 'vs air' },
    ground: { label: 'GROUND', color: '#d6a94e', tip: 'vs ground' },
    radar:  { label: 'RADAR',  color: '#d08cff', tip: 'vs radar' },
  };
  const SEEK_PATH = {
    air: '<path fill="#fff" d="M12 1.5l1.6 7.6 8.9 4.3v2.1l-8.9-2.6-.5 6.2 3.1 2.1v1.3L12 21.4l-4.2 1.1v-1.3l3.1-2.1-.5-6.2-8.9 2.6v-2.1l8.9-4.3z"/>',
    ground: '<rect x="7.5" y="8" width="8" height="4.6" rx="1.2" fill="#fff"/><rect x="14.5" y="9.2" width="8.5" height="1.8" rx=".6" fill="#fff"/><rect x="2" y="12" width="19" height="4.4" rx="1.4" fill="#fff"/><rect x="1.5" y="16.6" width="20" height="4.4" rx="2.2" fill="none" stroke="#fff" stroke-width="1.6"/>',
    radar: '<path fill="#fff" d="M3.2 7.4a10 10 0 0 0 13.4 13.4z"/><path d="M9 14l4.5-4.5M7 21.5h8M11 15.5l1 6" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M15.5 5.2a4.6 4.6 0 0 1 3.3 3.3M16 1.8a8 8 0 0 1 6.2 6.2" stroke="#fff" stroke-width="1.7" fill="none" stroke-linecap="round"/>',
  };
  A.seekIcon = (kind) => SEEK_PATH[kind] ? `<svg class="seekico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${SEEK_PATH[kind]}</svg>` : '';
  A.seekImage = function (kind) {
    const key = 'seek:' + kind; if (imgs[key]) return imgs[key];
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(A.seekIcon(kind).replace(' class="seekico"', ' xmlns="http://www.w3.org/2000/svg"'));
    return (imgs[key] = im);
  };
  A.storeImage = function (type) {
    if (imgs[type]) return imgs[type];
    const defs = A.DEFS.slice(A.DEFS.indexOf('<defs>'), A.DEFS.indexOf('</defs>') + 7);
    const src = A.store(type).replace(/<svg class="art" viewBox="0 0 (\d+) (\d+)"/, '<svg width="$1" height="$2" viewBox="0 0 $1 $2"').replace(' aria-hidden="true">', '>' + defs);
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    return (imgs[type] = im);
  };

  // Seitenansichten der Aussenlasten (Flugrichtung nach links)
  A.store = function (type) {
    if (type === 'bomb') return svg(140, 70,
      shadow(70, 52) + pylon +
      `<path d="M112 26l20-11v38l-20-11z" fill="url(#gDark)" stroke="#0e1113"/>` +                       // Leitwerk
      `<path d="M112 33h22v4h-22z" fill="#596168"/>` +
      `<path d="M14 35c8-13 24-17 44-17h40c10 0 16 6 20 17-4 11-10 17-20 17H58c-20 0-36-4-44-17z" fill="url(#gOlive)" stroke="#161a0d" stroke-width="1.2"/>` +
      `<path d="M20 31c8-8 22-10 38-10h42" fill="none" stroke="#e4eec0" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>` + // Glanz
      `<rect x="40" y="18.5" width="7" height="33" fill="#f2c230" opacity=".95"/>` +                     // gelber Ring
      `<path d="M14 35c2-3.5 4-6 7-8.5v17c-3-2.5-5-5-7-8.5z" fill="url(#gSteel)" stroke="#161a0d"/>` +   // Zuender
      `<rect x="62" y="17" width="5" height="4" fill="#20251a"/><rect x="88" y="17" width="5" height="4" fill="#20251a"/>` +
      `<text x="74" y="39" font-size="8" font-family="monospace" font-weight="700" fill="#e9efcf" opacity=".85">250</text>`);
    if (type === 'rockets') return svg(140, 70,
      shadow(72, 50) + pylon +
      `<ellipse cx="-2" cy="27" rx="20" ry="7" fill="url(#gFlame)" transform="translate(150 0) scale(-1 1) translate(10 0)" opacity="0"/>` +
      // startende Rakete mit Feuerschweif
      `<ellipse cx="36" cy="28" rx="16" ry="6" fill="#ffb030" opacity=".55" filter="url(#fGlow)"/>` +
      `<ellipse cx="34" cy="28" rx="13" ry="4.2" fill="url(#gFlame)"/>` +
      `<path d="M2 28c3-2.6 6-3.4 9-3.4h14v6.8H11c-3 0-6-.8-9-3.4z" fill="url(#gSteel)" stroke="#1a1e20" stroke-width=".8"/>` +
      `<path d="M2 28c2-1.7 4-2.6 6-3v6c-2-.4-4-1.3-6-3z" fill="#c23a2a"/>` +
      // Behaelter
      `<path d="M40 22c5-4 10-5 16-5h62c5 0 8 2 8 5v26c0 3-3 5-8 5H56c-6 0-11-1-16-5z" fill="url(#gSteel)" stroke="#1a1e20" stroke-width="1.2"/>` +
      `<path d="M40 22c-3 3-4 8-4 13s1 10 4 13c3-3 4-8 4-13s-1-10-4-13z" fill="#14181a" stroke="#1a1e20"/>` +
      Array.from({ length: 11 }, (_, k) => { const a = (k * Math.PI) / 5, r = k === 10 ? 0 : 9.5; return `<ellipse cx="${40 + Math.cos(a) * r * 0.32}" cy="${35 + Math.sin(a) * r}" rx="1.1" ry="1.8" fill="${k === 0 ? '#ffcf6a' : '#05070a'}"/>`; }).join('') +
      `<path d="M50 21h70" stroke="#fff" stroke-width="1.6" opacity=".6" stroke-linecap="round"/>` +
      `<rect x="60" y="17" width="4" height="36" fill="#2c3337" opacity=".7"/><rect x="104" y="17" width="4" height="36" fill="#2c3337" opacity=".7"/>` +
      `<rect x="70" y="30" width="28" height="10" rx="1.5" fill="#f2c230"/>`);
    // Lenkwaffen: gemeinsamer Aufbau (Laenge, Dicke, Nasenform, Fluegel)
    const missile = (o) => {
      const y = 36, t = o.t, x0 = o.x0, x1 = 128;
      const nose = o.nose === 'dome'
        ? `<path d="M${x0 + 9} ${y - t}c-7 0-9 ${t * 0.5}-9 ${t}s2 ${t} 9 ${t}z" fill="url(#gSeeker)" stroke="#0b1c28" stroke-width=".8"/>`
        : `<path d="M${x0 + 20} ${y - t}L${x0} ${y}l20 ${t}z" fill="url(#${o.noseFill || 'gDark'})" stroke="#15191b" stroke-width=".8"/>`;
      const bx = o.nose === 'dome' ? x0 + 9 : x0 + 20;
      return svg(140, 70, shadow(72, 54) + pylon + `<rect x="46" y="17" width="50" height="4" fill="#2d3438"/>` +
        o.wings.map((w) => `<path d="M${w.x} ${y - t}l${w.sweep} -${w.h}h${w.w}l${-w.sweep * 0.2} ${w.h}z M${w.x} ${y + t}l${w.sweep} ${w.h}h${w.w}l${-w.sweep * 0.2} -${w.h}z" fill="url(#${w.fill || 'gSteel'})" stroke="#15191b" stroke-width=".8"/>`).join('') +
        `<rect x="${bx}" y="${y - t}" width="${x1 - bx}" height="${t * 2}" rx="1.5" fill="url(#${o.body})" stroke="#15191b" stroke-width="1"/>` +
        `<path d="M${bx + 4} ${y - t + 2}h${x1 - bx - 10}" stroke="#fff" stroke-width="1.4" opacity=".7" stroke-linecap="round"/>` + nose +
        (o.bands || []).map((b) => `<rect x="${b.x}" y="${y - t}" width="${b.w}" height="${t * 2}" fill="${b.c}"/>`).join('') +
        `<rect x="${x1 - 3}" y="${y - t + 1}" width="5" height="${t * 2 - 2}" fill="#15191b"/>` +
        `<text x="${o.lx || 80}" y="${y + 3}" text-anchor="middle" font-size="7" font-family="monospace" font-weight="700" fill="${o.lc || '#3a4145'}">${o.label}</text>`);
    };
    if (type === 'agm') return missile({ x0: 18, t: 8.5, nose: 'dome', body: 'gWhite', label: 'AGM', lx: 62,
      wings: [{ x: 70, sweep: 22, h: 10, w: 30 }, { x: 116, sweep: 4, h: 9, w: 9 }], bands: [{ x: 40, w: 3, c: '#f2c230' }] });
    if (type === 'arm') return missile({ x0: 6, t: 6.5, nose: 'cone', noseFill: 'gWhite', body: 'gWhite', label: 'ARM', lx: 50,
      wings: [{ x: 58, sweep: 14, h: 12, w: 16 }, { x: 112, sweep: 8, h: 10, w: 12 }], bands: [{ x: 32, w: 3, c: '#c23a2a' }, { x: 96, w: 3, c: '#8d6a2a' }] });
    if (type === 'aam') return missile({ x0: 20, t: 4.2, nose: 'dome', body: 'gWhite', label: '', 
      wings: [{ x: 34, sweep: 6, h: 8, w: 8, fill: 'gDark' }, { x: 104, sweep: 12, h: 13, w: 14 }], bands: [{ x: 46, w: 3, c: '#f2c230' }, { x: 56, w: 2.5, c: '#8d6a2a' }] });
    if (type === 'cluster') return svg(140, 70,
      shadow(70, 52) + pylon +
      `<path d="M110 24l22-9v40l-22-9z" fill="url(#gDark)" stroke="#0e1113"/><path d="M110 33h24v4h-24z" fill="#596168"/>` +
      `<path d="M16 35c6-12 18-17 34-17h52c8 0 12 5 14 17-2 12-6 17-14 17H50c-16 0-28-5-34-17z" fill="url(#gSand)" stroke="#1f1c10" stroke-width="1.2"/>` +
      `<path d="M24 30c7-7 16-9 28-9h48" fill="none" stroke="#fff6cf" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>` +
      `<path d="M22 35h94" stroke="#2a2615" stroke-width="1.2"/>` + // Trennfuge der beiden Schalen
      [44, 60, 76, 92].map((x) => `<circle cx="${x}" cy="27" r="3.2" fill="url(#gBall)" stroke="#161a0d" stroke-width=".6"/><circle cx="${x + 8}" cy="44" r="3.2" fill="url(#gBall)" stroke="#161a0d" stroke-width=".6"/>`).join('') +
      `<rect x="30" y="18.5" width="4" height="33" fill="#c23a2a" opacity=".9"/>`);
    // Kernwaffen: dicke Bomben mit Strahlenwarnzeichen
    const trefoil = (cx, cy, r, c) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f2c230" stroke="#15191b" stroke-width=".8"/>` +
      [0, 120, 240].map((a) => `<path d="M${cx} ${cy}L${cx + Math.cos((a - 30) * 0.01745) * r * 0.82} ${cy + Math.sin((a - 30) * 0.01745) * r * 0.82}A${r * 0.82} ${r * 0.82} 0 0 1 ${cx + Math.cos((a + 30) * 0.01745) * r * 0.82} ${cy + Math.sin((a + 30) * 0.01745) * r * 0.82}z" fill="${c}"/>`).join('') +
      `<circle cx="${cx}" cy="${cy}" r="${r * 0.3}" fill="#f2c230"/><circle cx="${cx}" cy="${cy}" r="${r * 0.16}" fill="${c}"/>`;
    const nukeArt = (o) => svg(140, 70,
      `<ellipse cx="70" cy="36" rx="60" ry="26" fill="${o.glow}" opacity=".28" filter="url(#fGlow)"/>` + shadow(70, 56) + pylon +
      `<path d="M${o.tail} ${36 - o.h}h${132 - o.tail}v${o.h * 2}h-${132 - o.tail}z" fill="url(#gDark)" stroke="#0e1113"/>` +
      `<path d="M${o.tail} 36h${132 - o.tail}" stroke="#596168" stroke-width="3"/>` +
      `<path d="M${o.x0} 36c3-${o.h} 16-${o.h} 28-${o.h}h${o.len}c9 0 14 ${o.h * 0.45} 16 ${o.h}-2 ${o.h * 0.55}-7 ${o.h}-16 ${o.h}h-${o.len}c-12 0-25 0-28-${o.h}z" fill="url(#${o.body})" stroke="#15191b" stroke-width="1.2"/>` +
      `<path d="M${o.x0 + 12} ${36 - o.h + 4}c8-2 16-2 24-2h${o.len - 8}" fill="none" stroke="#fff" stroke-width="1.8" opacity=".5" stroke-linecap="round"/>` +
      (o.bands || []).map((b) => `<rect x="${b.x}" y="${36 - o.h + 0.6}" width="${b.w}" height="${o.h * 2 - 1.2}" fill="${b.c}" opacity=".95"/>`).join('') +
      trefoil(o.sx, 36, o.h * 0.62, '#15191b'));
    if (type === 'abomb') return nukeArt({ x0: 14, len: 46, h: 15, tail: 100, body: 'gDark', glow: '#ffe14a', sx: 62, bands: [{ x: 30, w: 4, c: '#f2c230' }] });
    if (type === 'hbomb') return nukeArt({ x0: 8, len: 62, h: 13, tail: 108, body: 'gSteel', glow: '#ff8a2a', sx: 70, bands: [{ x: 22, w: 5, c: '#c23a2a' }, { x: 96, w: 4, c: '#c23a2a' }] });
    if (type === 'fbomb') return nukeArt({ x0: 4, len: 68, h: 17, tail: 108, body: 'gDark', glow: '#ff3a1a', sx: 68, bands: [{ x: 18, w: 5, c: '#ff6a1a' }, { x: 27, w: 3, c: '#ff6a1a' }, { x: 100, w: 5, c: '#ff6a1a' }] });
    return svg(140, 70, // leere Station
      pylon + `<path d="M22 35c8-11 22-15 38-15h44c9 0 14 5 18 15-4 10-9 15-18 15H60c-16 0-30-4-38-15z" fill="none" stroke="#8fa0ad" stroke-width="1.3" stroke-dasharray="5 4" opacity=".55"/>` +
      `<text x="70" y="39" text-anchor="middle" font-size="10" font-family="system-ui,sans-serif" fill="#8fa0ad" opacity=".8">empty</text>`);
  };

  const storeBase = A.store;
  A.store = function (type) {
    if (type === 'carpet') { // offener Schacht mit vielen Kleinbomben, darunter fallende
      let b = '';
      for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) b += `<ellipse cx="${30 + i * 13}" cy="${17 + r * 8}" rx="5.5" ry="3" fill="url(#gOlive)" stroke="#161a0d" stroke-width=".6"/>`;
      for (let i = 0; i < 6; i++) b += `<g transform="translate(${34 + i * 14} ${38 + (i % 3) * 8}) rotate(${70 + i * 4})"><ellipse rx="6" ry="2.6" fill="url(#gOlive)" stroke="#161a0d" stroke-width=".6"/><path d="M5 0l4 -3v6z" fill="#3a4226"/></g>`;
      return svg(140, 70, shadow(70, 58) + `<path d="M14 6h112l-6 22H20z" fill="#0f1416" stroke="#566067" stroke-width="1.5"/>` +
        `<path d="M14 6l-10 18M126 6l10 18" stroke="url(#gDark)" stroke-width="4" stroke-linecap="round"/>` + b +
        `<rect x="98" y="52" width="38" height="14" rx="3" fill="#ffcf5a"/><text x="117" y="62.5" text-anchor="middle" font-size="9" font-family="system-ui,sans-serif" font-weight="800" fill="#1a1e20">12/s</text>`);
    }
    if (type === 'boost') return svg(140, 70, // Schubduese mit blauer Flamme
      shadow(70, 56) + pylon +
      `<path d="M96 30h40l-6 5 6 5H96z" fill="#3a8cff" opacity=".55"/><path d="M96 32h26l-4 3 4 3H96z" fill="#e8f4ff" opacity=".9"/>` +
      `<path d="M14 35c4-9 12-12 22-12h54l8 4v16l-8 4H36c-10 0-18-3-22-12z" fill="url(#gSteel)" stroke="#1a1e20" stroke-width="1.2"/>` +
      `<rect x="92" y="26" width="8" height="18" rx="2" fill="#2a2d30" stroke="#1a1e20"/><circle cx="99" cy="35" r="5" fill="#bfe4ff"/>` +
      `<path d="M40 29h44" stroke="#fff" stroke-width="1.5" opacity=".45" stroke-linecap="round"/>` +
      `<rect x="46" y="36" width="34" height="10" rx="2" fill="#1f2a30" opacity=".85"/><text x="63" y="43.8" text-anchor="middle" font-size="7.5" font-family="monospace" font-weight="700" fill="#7fc4ff">BOOST</text>`);
    if (type === 'tank') return svg(140, 70,
      shadow(70, 54) + pylon +
      `<path d="M8 36c10-13 30-18 56-18h20c22 0 34 6 44 18-10 12-22 18-44 18H64c-26 0-46-5-56-18z" fill="url(#gSteel)" stroke="#1a1e20" stroke-width="1.2"/>` +
      `<path d="M16 31c12-7 28-9 48-9h22" fill="none" stroke="#fff" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>` +
      `<path d="M112 30l16-12v8l-8 10z" fill="url(#gDark)" stroke="#1a1e20"/>` +
      `<rect x="56" y="30" width="34" height="11" rx="2" fill="#1f2a30" opacity=".85"/><text x="73" y="38.5" text-anchor="middle" font-size="7.5" font-family="monospace" font-weight="700" fill="#ffcf5a">+1100 kg</text>`);
    return storeBase(type); // immer das einzelne Stueck; die Stueckzahl steht daneben (Hangar: Ecke der Kachel, Spiel: Zahl im Feld)
  };

  // Bordkanone: siebenlaeufige Drehkanone mit Muendungsfeuer und Munitionsgurt
  // Bordwaffen: Laser, Doppellaser, Railgun (eigene Entwuerfe); sonst die Drehkanone
  const gunBase = (full) => A.gunCannon(full);
  A.gun = function (full, type) {
    if (!type || type === 'minigun') return gunBase(full);
    const bolt = (y) => `<rect x="4" y="${y - 2}" width="70" height="4" rx="2" fill="#ff3020" filter="url(#fGlow)"/><rect x="10" y="${y - 1}" width="60" height="2" rx="1" fill="#ffd0c0"/>`;
    const emitter = (y) => `<rect x="78" y="${y - 5}" width="110" height="10" rx="3" fill="url(#gSteel)" stroke="#15191b"/><rect x="80" y="${y - 7}" width="14" height="14" rx="2" fill="url(#gDark)" stroke="#15191b"/>` +
      [110, 130, 150, 170].map((x) => `<rect x="${x}" y="${y - 7}" width="4" height="14" fill="#2c3337"/>`).join('');
    const cell = (x) => `<rect x="${x}" y="16" width="70" height="40" rx="6" fill="url(#gDark)" stroke="#0e1113"/>` +
      Array.from({ length: full ? 5 : 3 }, (_, i) => `<rect x="${x + 8 + i * 12}" y="24" width="8" height="24" rx="2" fill="${full ? '#ff5a3a' : '#ffb04a'}" opacity=".9"/>`).join('');
    if (type === 'laser') return svg(330, 72, bolt(36) + emitter(36) + `<rect x="188" y="26" width="30" height="20" fill="url(#gSteel)" stroke="#15191b"/>` + cell(222) + `<text x="296" y="66" text-anchor="end" font-size="11" font-family="monospace" font-weight="700" fill="#ffcf5a">BEAM-LASER</text>`);
    if (type === 'dlaser') return svg(330, 72, bolt(20) + bolt(52) + emitter(20) + emitter(52) + `<rect x="188" y="16" width="30" height="40" fill="url(#gSteel)" stroke="#15191b"/>` + cell(222) + `<text x="296" y="68" text-anchor="end" font-size="11" font-family="monospace" font-weight="700" fill="#ffcf5a">2× LASER</text>`);
    // Railgun: zwei Schienen mit Spulen, blauer Schuss
    return svg(330, 72, `<rect x="2" y="33" width="60" height="6" rx="3" fill="#8ff0ff" filter="url(#fGlow)"/><rect x="2" y="35" width="60" height="2" fill="#fff"/>` +
      `<rect x="60" y="20" width="170" height="6" fill="url(#gSteel)" stroke="#15191b"/><rect x="60" y="46" width="170" height="6" fill="url(#gSteel)" stroke="#15191b"/>` +
      [80, 105, 130, 155, 180, 205].map((x) => `<rect x="${x}" y="16" width="12" height="40" rx="3" fill="#b87333" stroke="#4d2a10"/>`).join('') +
      `<rect x="230" y="14" width="80" height="44" rx="6" fill="url(#gDark)" stroke="#0e1113"/>` +
      Array.from({ length: full ? 6 : 3 }, (_, i) => `<rect x="${238 + i * 11}" y="22" width="7" height="28" rx="2" fill="#8ff0ff" opacity=".85"/>`).join('') +
      `<text x="310" y="68" text-anchor="end" font-size="11" font-family="monospace" font-weight="700" fill="#ffcf5a">RAILGUN</text>`);
  };
  A.gunCannon = function (full) {
    let barrels = '';
    for (let i = 0; i < 4; i++) barrels += `<rect x="34" y="${17 + i * 6.2}" width="118" height="4.4" rx="1.6" fill="url(#gSteel)" stroke="#15191b" stroke-width=".6"/>`;
    let belt = '';
    const n = full ? 15 : 8;
    for (let i = 0; i < n; i++) {
      const x = 176 + i * 9.4, y = 52 + Math.sin(i * 0.55) * 3.5;
      belt += `<g transform="translate(${x} ${y}) rotate(${Math.cos(i * 0.55) * 8})"><rect x="-3" y="-11" width="6" height="15" rx="1.2" fill="url(#gBrass)" stroke="#4d3608" stroke-width=".5"/><path d="M-2.6-11c0-5 1.3-8 2.6-9 1.3 1 2.6 4 2.6 9z" fill="#b5532a" stroke="#4d3608" stroke-width=".5"/></g>`;
    }
    return svg(330, 72,
      `<ellipse cx="170" cy="67" rx="130" ry="3.5" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      `<ellipse cx="20" cy="28" rx="24" ry="13" fill="#ffb030" opacity=".5" filter="url(#fGlow)"/>` +
      `<path d="M36 28L2 14l12 11L0 28l14 3L2 42z" fill="url(#gFlame)"/>` +
      barrels +
      `<rect x="58" y="13" width="7" height="30" rx="2" fill="url(#gDark)" stroke="#0e1113"/><rect x="106" y="13" width="7" height="30" rx="2" fill="url(#gDark)" stroke="#0e1113"/>` +
      `<rect x="150" y="9" width="62" height="38" rx="6" fill="url(#gDark)" stroke="#0e1113" stroke-width="1.2"/>` +
      `<rect x="158" y="14" width="46" height="5" rx="2" fill="#aeb8bd" opacity=".5"/>` +
      `<circle cx="181" cy="30" r="9" fill="url(#gSteel)" stroke="#0e1113"/><circle cx="181" cy="30" r="3" fill="#15191b"/>` +
      `<path d="M212 16h34c10 0 16 6 16 14s-6 14-16 14h-34z" fill="url(#gSteel)" stroke="#15191b" stroke-width="1.2"/>` +
      `<path d="M218 21h28" stroke="#fff" stroke-width="1.5" opacity=".6" stroke-linecap="round"/>` +
      belt +
      `<text x="276" y="26" font-size="11" font-family="monospace" font-weight="700" fill="#ffcf5a">30 mm</text>`);
  };

  // Frontansicht des Flugzeugs mit den gewaehlten Lasten an den sechs Stationen
  // Titelbild fuers Startmenue: Abendhimmel, Insel, Jet im Anflug (eigene Zeichnung)
  A.hero = function () {
    let stars = '', waves = '';
    for (let i = 0; i < 26; i++) stars += `<circle cx="${(i * 97) % 520}" cy="${(i * 37) % 52}" r="${i % 3 ? 0.7 : 1.1}" fill="#fff" opacity="${0.25 + (i % 4) * 0.15}"/>`;
    for (let i = 0; i < 7; i++) waves += `<rect x="${372 - i * 5}" y="${104 + i * 6}" width="${36 + i * 10}" height="1.6" rx=".8" fill="#ffd9a0" opacity="${0.55 - i * 0.06}"/>`;
    return `<svg class="art" viewBox="0 0 520 150" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
      <linearGradient id="hSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141d3c"/><stop offset=".45" stop-color="#6b3b6a"/><stop offset=".8" stop-color="#e8703a"/><stop offset="1" stop-color="#ffc56b"/></linearGradient>
      <linearGradient id="hSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8553c"/><stop offset=".25" stop-color="#3a3c5e"/><stop offset="1" stop-color="#0d1626"/></linearGradient>
      <radialGradient id="hSun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d0"/><stop offset=".5" stop-color="#ffd27a"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>
      <radialGradient id="hBoom" cx=".5" cy=".6" r=".5"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffb030"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient></defs>
      <rect width="520" height="100" fill="url(#hSky)"/>${stars}
      <circle cx="390" cy="96" r="46" fill="url(#hSun)"/><circle cx="390" cy="96" r="17" fill="#fff3c4"/>
      <rect y="98" width="520" height="52" fill="url(#hSea)"/>${waves}
      <path d="M-10 102C30 84 62 60 104 66c22 3 30 18 52 20 26 3 38-14 62-10 30 5 46 22 82 26z" fill="#141b26"/>
      <path d="M40 86c18-12 36-20 58-19" fill="none" stroke="#ff9a4a" stroke-width="1.2" opacity=".5"/>
      <path d="M150 88c-3-16 6-22 1-36 8 6 5 16 12 22 4-10 12-12 10-26 10 12 2 26 6 40z" fill="#2a2430" opacity=".85"/>
      <ellipse cx="164" cy="86" rx="30" ry="15" fill="url(#hBoom)"/>
      <path d="M258 52L176 82M262 56L190 86" stroke="#ff5a3a" stroke-width="1.6" stroke-dasharray="9 7" stroke-linecap="round"/>
      <g transform="translate(300 38) rotate(14)">
        <path d="M118 6C90 2 40 1 4 9c-8 2-8 6 0 8 36 6 86 6 114 2 8-1 12-4 12-7s-4-5-12-6z" fill="#0c1118"/>
        <path d="M44 12l34 26h16L70 13z" fill="#0c1118"/><path d="M96 8l16-22h10l-8 23z" fill="#0c1118"/>
        <ellipse cx="92" cy="2" rx="15" ry="5.5" fill="#0c1118"/><path d="M22 9c8-6 20-7 28-3z" fill="#3a5a78"/>
        <path d="M10 10h100" stroke="#ff9a4a" stroke-width="1" opacity=".55"/>
      </g>
      <path d="M430 50c30 6 60 16 96 30" stroke="#fff" stroke-width="2" opacity=".18" fill="none" stroke-linecap="round"/>
    </svg>`;
  };

  // Wo die Stationen im Bild des Fahrzeugs sitzen: (i) => [x, y] oder nichts, wenn es die Station nicht gibt.
  // Neues Fahrzeug: Eintrag hier und sein Bild von vorn in A.plane (Zweig "if (craft === ...)").
  const SLOTS = {
    jet: (i) => { const x = 350 + TF.World.STATION_X[i] * 36; return [x, 104 - Math.abs(x - 350) * 0.03]; },
    heli: (i) => TF.World.HELI_ST.includes(i) && [350 + TF.World.HELI_X[i] * 50, 104], // nur die Stummelfluegel
    star: (i) => TF.World.STAR_ST.includes(i) && [350 + TF.World.STAR_X[i] * 42, TF.World.STAR_TOP.includes(i) ? 36 : i === 1 || i === 6 ? 80 : 96], // aeussere Stationen oben
    heavy: (i) => (i === 1 ? [600, 44] : i === 3 ? [208, 30] : i === 4 ? [492, 30] : null), // Booster hinten auf dem Deck, Werfer an den Turmauslegern
    tank: (i) => i >= 2 && i <= 5 && [[0, 0, 150, 268, 432, 550][i], i === 2 || i === 5 ? 96 : 34],
    ship: (i) => (i === 3 || i === 4) && [350 + (i === 3 ? -90 : 90), 128],
    freighter: (i) => i >= 1 && i <= 6 && [350 + TF.World.CRAFT.freighter.x[i] * 38, 104],
    bus: (i) => (i === 1 || i === 6 ? [350 + (i === 1 ? -30 : 30), 0] : i >= 2 && i <= 5 ? [350 + TF.World.CRAFT.bus.x[i] * 40, 106] : null), // Dach und Stummelfluegel
    booth: (i) => (i === 1 ? [350, 0] : i === 3 ? [250, 106] : i === 4 ? [450, 106] : null), // Booster auf dem Dach, Raketen links und rechts
    trike: (i) => (i === 1 ? [440, 14] : null), // nur der Booster hinten (rechts oben, frei vom Fahrer)
    roadster: (i) => (i === 1 ? [350, 4] : i === 3 ? [196, 110] : i === 4 ? [504, 110] : null), // Booster auf dem Gepaecktraeger, Raketen auf den Trittbrettern
    tub: (i) => (i === 1 ? [350, 2] : i === 3 ? [218, 92] : i === 4 ? [482, 92] : null), // Booster hinten (oben im Bild), Raketen links und rechts
    bike: (i) => (i === 1 ? [350, 4] : i === 3 ? [258, 88] : i === 4 ? [442, 88] : null), // Booster hinten (oben im Bild), Raketen links und rechts
  };
  // ---------- Portraets fuer die Spielerprofile: sechs Figuren, drei Berufe (eigene Entwuerfe, absichtlich albern) ----------
  A.PORTRAITS = [
    { role: 'Pilot', name: 'Rusty' }, { role: 'Pilot', name: 'Amelia' }, { role: 'Captain', name: 'Barnacle' },
    { role: 'Captain', name: 'Scarlet' }, { role: 'Racing driver', name: 'Turbo' }, { role: 'Racing driver', name: 'Dizzy' },
  ];
  A.portrait = function (i) {
    const O = 'stroke="#1b1b1b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"', L = (w, c) => `fill="none" stroke="${c || '#1b1b1b'}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
    const bg = (c, c2) => `<rect width="100" height="100" fill="${c}"/><circle cx="50" cy="46" r="42" fill="${c2}"/>`;
    const body = (c) => `<path d="M12 101 Q14 78 38 74 L62 74 Q86 78 88 101Z" fill="${c}" ${O}/>`;
    const head = (skin) => `<rect x="43" y="62" width="14" height="16" fill="${skin}" ${O}/><circle cx="28.500" cy="48" r="5" fill="${skin}" ${O}/><circle cx="71.500" cy="48" r="5" fill="${skin}" ${O}/><ellipse cx="50" cy="46" rx="21" ry="25" fill="${skin}" ${O}/>`;
    const eyes = (dx) => `<circle cx="42" cy="44" r="6" fill="#fff" ${O}/><circle cx="58" cy="44" r="6" fill="#fff" ${O}/><circle cx="${42 + dx}" cy="45" r="2.600" fill="#1b1b1b"/><circle cx="${58 - dx}" cy="45" r="2.600" fill="#1b1b1b"/>`;
    const nose = (big) => (big ? `<ellipse cx="50" cy="52" rx="5" ry="4" fill="#e58f7a" ${O}/>` : `<path d="M50 46 q5 8 -1 9" ${L(2)}/>`);
    const grin = (y, lip, gap) => `<path d="M39 ${y} Q50 ${y + 13} 61 ${y} Z" fill="#fff" stroke="${lip || '#1b1b1b'}" stroke-width="${lip ? 3 : 2}" stroke-linejoin="round"/>${gap ? `<rect x="48.500" y="${y}" width="3" height="5" fill="#1b1b1b"/>` : `<path d="M45 ${y + 0.5} v4 M50 ${y + 0.5} v6 M55 ${y + 0.5} v4" ${L(1)}/>`}`;
    const cap = (c) => `<path d="M27 46 Q24 15 50 15 Q76 15 73 46 Q62 33 50 33 Q38 33 27 46Z" fill="${c}" ${O}/><rect x="24" y="40" width="8" height="24" rx="4" fill="${c}" ${O}/><rect x="68" y="40" width="8" height="24" rx="4" fill="${c}" ${O}/>`;
    const goggles = (y, r, op) => `<path d="M27 ${y} H73" ${L(4, '#3a2a1a')}/><circle cx="41" cy="${y}" r="${r}" fill="#bfe6ff" fill-opacity="${op}" stroke="#3a2a1a" stroke-width="3"/><circle cx="59" cy="${y}" r="${r}" fill="#bfe6ff" fill-opacity="${op}" stroke="#3a2a1a" stroke-width="3"/><path d="M${41 - r * 0.5} ${y - r * 0.4} l${r * 0.5} -${r * 0.4} M${59 - r * 0.5} ${y - r * 0.4} l${r * 0.5} -${r * 0.4}" ${L(1.5, '#fff')}/>`;
    const peaked = (top, band) => `<path d="M25 31 Q50 4 75 31 L72 37 L28 37Z" fill="${top}" ${O}/><rect x="28" y="33" width="44" height="7" fill="${band}" ${O}/><path d="M28 40 Q50 45 72 40 L74 44 Q50 53 26 44Z" fill="#15181f" ${O}/><circle cx="50" cy="25" r="5" fill="#ffcf3a" ${O}/><path d="M50 22 v6 M47.500 26.500 q2.500 2.500 5 0" ${L(1.2)}/>`;
    const helmet = (c, deco) => `<path d="M24 56 Q19 12 50 12 Q81 12 76 56 L70 56 Q72 31 50 31 Q28 31 30 56Z" fill="${c}" ${O}/>${deco}<path d="M29 29 Q50 19 71 29" ${L(5, '#8fd3ff')}/><path d="M29 29 Q50 19 71 29" ${L(1, '#1b1b1b')}/><path d="M30 56 Q50 80 70 56" ${L(2.5, '#333')}/>`;
    const F = [
      () => bg('#6fb6e0', '#a5d8f3') + body('#7a4a25') + `<path d="M34 74 Q50 86 66 74 L70 82 Q50 96 30 82Z" fill="#f0e2c0" ${O}/><path d="M62 77 L90 64 L93 73 L66 85Z" fill="#fff" ${O}/>` + head('#f1c59b') + eyes(1.5) + nose(true)
        + grin(61) + `<path d="M50 57 Q40 50 31 58 Q27 62 23 55 M50 57 Q60 50 69 58 Q73 62 77 55" ${L(5, '#5a3310')}/>` + cap('#6b3f1d') + goggles(27, 7, 0.9),
      () => bg('#f2a65a', '#ffd29a') + [58, 65, 72, 79].map((y, k) => `<circle cx="${22 - (k % 2)}" cy="${y}" r="5" fill="#e0702a" ${O}/><circle cx="${78 + (k % 2)}" cy="${y}" r="5" fill="#e0702a" ${O}/>`).join('') + body('#5d6b3a') + `<path d="M40 74 L50 86 L60 74" ${L(2)}/>`
        + head('#f6d2b0') + eyes(-1) + nose(false) + grin(58, '#d8243a') + [[37, 54], [40, 56], [60, 56], [63, 54], [35, 57], [65, 57]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.900" fill="#b5713d"/>`).join('') + cap('#4d5a2e') + goggles(44, 9.5, 0.3),
      () => bg('#2f6f8f', '#5fa3c2') + body('#1d2c4d') + `<rect x="16" y="80" width="14" height="5" fill="#ffcf3a" ${O}/><rect x="70" y="80" width="14" height="5" fill="#ffcf3a" ${O}/><circle cx="50" cy="94" r="2.500" fill="#ffcf3a"/>` + head('#e9b58c') + eyes(0)
        + `<path d="M35 36 l11 3 M65 36 l-11 3" ${L(4.5, '#f4f4f4')}/>` + nose(true) + `<path d="M29 50 Q26 86 50 90 Q74 86 71 50 Q64 60 50 59 Q36 60 29 50Z" fill="#f4f4f4" ${O}/><ellipse cx="50" cy="66" rx="5" ry="3" fill="#5b2a2a"/><path d="M54 66 L74 72" ${L(3, '#6b3f1d')}/><rect x="72" y="65" width="9" height="9" rx="2" fill="#6b3f1d" ${O}/><circle cx="79" cy="58" r="2.500" fill="#fff" opacity=".8"/><circle cx="84" cy="51" r="3.500" fill="#fff" opacity=".6"/>` + peaked('#ffffff', '#1d2c4d'),
      () => bg('#7c4a8a', '#b684c4') + `<path d="M24 46 Q20 12 50 12 Q80 12 76 46 L82 86 Q66 80 66 60 L34 60 Q34 80 18 86Z" fill="#c8402a" ${O}/>` + body('#f4f4f4') + `<rect x="16" y="80" width="14" height="5" fill="#ffcf3a" ${O}/><rect x="70" y="80" width="14" height="5" fill="#ffcf3a" ${O}/><path d="M42 74 L50 84 L58 74" ${L(2)}/>` + head('#f3cfae')
        + `<circle cx="42" cy="44" r="6" fill="#fff" ${O}/><circle cx="43.500" cy="44" r="2.600" fill="#1b1b1b"/><path d="M36 39 l-3 -2 M39 37 l-1 -3" ${L(1.5)}/><path d="M29 34 L71 50" ${L(2)}/><ellipse cx="58" cy="45" rx="7.500" ry="6.500" fill="#15181f" ${O}/>` + nose(false) + `<path d="M41 60 Q53 67 63 55" ${L(3, '#d8243a')}/><circle cx="38" cy="57" r="1.200" fill="#1b1b1b"/><circle cx="28.500" cy="55" r="3" fill="#ffcf3a" ${O}/>` + peaked('#1d2c4d', '#ffcf3a'),
      () => bg('#d94a3a', '#f08a70') + body('#f4f4f4') + `<path d="M12 101 Q14 82 30 77 L34 101Z M88 101 Q86 82 70 77 L66 101Z" fill="#e02b2b" ${O}/>` + head('#d9a074') + eyes(2) + nose(true) + grin(58, null, true)
        + [[36, 62], [39, 66], [44, 69], [56, 69], [61, 66], [64, 62], [50, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.800" fill="#5a3a22"/>`).join('') + helmet('#e02b2b', `<path d="M46 12.500 h8 v18.500 h-8z" fill="#fff" ${O}/>`),
      () => bg('#3aa57a', '#84d9b4') + `<path d="M72 30 Q98 24 92 62 Q86 46 74 48Z" fill="#f4d35e" ${O}/>` + body('#2b5fc4') + `<path d="M42 74 L50 84 L58 74" ${L(2)}/>` + head('#f6d2b0') + eyes(-1.500) + `<path d="M35 39 l-3 -2 M38 37 l-1 -3 M65 39 l3 -2 M62 37 l1 -3" ${L(1.5)}/>` + nose(false)
        + `<circle cx="51" cy="64" r="9.500" fill="#ff8ac2" ${O}/><path d="M46 60 q2 -4 6 -4" ${L(1.5, '#fff')}/>` + helmet('#ffcf3a', `<path d="M50 14 l2 5 h5 l-4 3 1.500 5 -4.500 -3 -4.500 3 1.500 -5 -4 -3 h5z" fill="#fff" ${O}/>`),
    ];
    return `<svg class="portrait" viewBox="0 0 100 100" aria-hidden="true">${(F[i] || F[0])()}</svg>`;
  };

  // Kleine farbige Symbole fuer Skills und Menueknoepfe (48 x 48)
  const IC = {
    speed: '<path d="M8 32a16 16 0 0 1 32 0" fill="none" stroke="#e8ecf5" stroke-width="4" stroke-linecap="round"/><path d="M32 16a16 16 0 0 1 8 16" fill="none" stroke="#ff5a4a" stroke-width="4" stroke-linecap="round"/><path d="M24 32l9-12" stroke="#ffcf5a" stroke-width="3.5" stroke-linecap="round"/><circle cx="24" cy="32" r="3.5" fill="#ffcf5a"/>',
    armor: '<path d="M24 6l14 5v12c0 9-6 15-14 19C16 38 10 32 10 23V11z" fill="#5f7f96" stroke="#e8ecf5" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 12v24" stroke="#e8ecf5" stroke-width="2" opacity=".6"/><path d="M15 21h18" stroke="#e8ecf5" stroke-width="2" opacity=".6"/>',
    ammo: '<g stroke="#5a4310" stroke-width="1.5"><path d="M9 40V20c0-6 2-10 4-12 2 2 4 6 4 12v20z" fill="#ffcf5a"/><path d="M20 40V20c0-6 2-10 4-12 2 2 4 6 4 12v20z" fill="#ffcf5a"/><path d="M31 40V20c0-6 2-10 4-12 2 2 4 6 4 12v20z" fill="#ffcf5a"/></g><path d="M9 33h8M20 33h8M31 33h8" stroke="#b5772a" stroke-width="3"/>',
    fuel: '<rect x="10" y="12" width="20" height="30" rx="3" fill="#c9452f" stroke="#e8ecf5" stroke-width="2"/><rect x="14" y="16" width="12" height="9" rx="1.5" fill="#1b252e"/><path d="M30 20l6 4v14a3 3 0 0 0 6 0V22l-5-6" fill="none" stroke="#e8ecf5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 30c-3 4-4 5-4 7a4 4 0 0 0 8 0c0-2-1-3-4-7z" fill="#ffcf5a"/>',
    regen: '<path d="M34 8a9 9 0 0 0-11 11L8 34l6 6 15-15a9 9 0 0 0 11-11l-6 6-5-1-1-5z" fill="#9aa8b2" stroke="#e8ecf5" stroke-width="2" stroke-linejoin="round"/><path d="M36 30v12M30 36h12" stroke="#62d07a" stroke-width="4" stroke-linecap="round"/>',
    firerate: '<rect x="4" y="19" width="24" height="10" rx="2" fill="#7d8a93" stroke="#e8ecf5" stroke-width="2"/><rect x="4" y="29" width="8" height="9" rx="2" fill="#5a656d"/><path d="M32 24h5M33 15l5-3M33 33l5 3M41 24h4M40 12l3-2M40 36l3 2" stroke="#ffcf5a" stroke-width="3" stroke-linecap="round"/>',
    booster: '<path d="M30 6c8 2 12 8 12 14l-14 12-8-8z" fill="#e8ecf5" stroke="#5f7f96" stroke-width="2" stroke-linejoin="round"/><circle cx="31" cy="17" r="3.5" fill="#3aa0d8"/><path d="M20 24l-8 1 6-8zM28 32l-1 8 8-6z" fill="#c9452f"/><path d="M17 27c-6 2-9 7-10 14 7-1 12-4 14-10z" fill="#ffb040"/><path d="M16 31c-3 1-4 4-5 6 3-1 5-2 6-5z" fill="#fff3b0"/>',
    bounty: '<circle cx="24" cy="24" r="16" fill="#ffcf5a" stroke="#b5772a" stroke-width="3"/><circle cx="24" cy="24" r="11" fill="none" stroke="#b5772a" stroke-width="1.5"/><path d="M28 18c-1-2-3-3-5-3-3 0-5 2-5 4 0 6 11 3 11 9 0 3-3 5-6 5-2 0-5-1-6-4M23 12v24" fill="none" stroke="#7a4d12" stroke-width="2.5" stroke-linecap="round"/>',
    radar: '<path d="M10 30a16 16 0 0 1 28-10z" fill="#9aa7b4" stroke="#e8ecf5" stroke-width="2"/><path d="M24 25l8-10" stroke="#e8ecf5" stroke-width="2.5" stroke-linecap="round"/><circle cx="33" cy="14" r="2.5" fill="#ff5a4a"/><path d="M22 30v9M14 42h16" stroke="#9aa7b4" stroke-width="3" stroke-linecap="round"/><path d="M37 6a11 11 0 0 1 6 8M40 2a16 16 0 0 1 7 11" fill="none" stroke="#6fe08a" stroke-width="2" stroke-linecap="round"/>',
    range: '<circle cx="31" cy="17" r="12" fill="none" stroke="#e8ecf5" stroke-width="2.5"/><circle cx="31" cy="17" r="6.5" fill="none" stroke="#ff5a4a" stroke-width="2.5"/><circle cx="31" cy="17" r="2" fill="#ff5a4a"/><path d="M5 43l22-22" stroke="#ffcf5a" stroke-width="3.5" stroke-linecap="round"/><path d="M5 43l3-9M5 43l9-3" stroke="#ffcf5a" stroke-width="3" stroke-linecap="round"/><path d="M27 21l1-7 6 6z" fill="#ffcf5a"/>',
    autoaim: '<circle cx="24" cy="24" r="14" fill="none" stroke="#62d07a" stroke-width="3"/><path d="M24 4v12M24 32v12M4 24h12M32 24h12" stroke="#62d07a" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="24" r="3.5" fill="#ff5a4a"/>',
    autofire: '<circle cx="20" cy="26" r="12" fill="none" stroke="#62d07a" stroke-width="3"/><path d="M20 9v9M20 34v9M3 26h9M28 26h6" stroke="#62d07a" stroke-width="3" stroke-linecap="round"/><path d="M38 4l-9 15h7l-5 13 13-18h-7z" fill="#ffcf5a" stroke="#7a4d12" stroke-width="1.5" stroke-linejoin="round"/>',
    sniper: '<rect x="5" y="14" width="16" height="24" rx="6" fill="#3d4a54" stroke="#e8ecf5" stroke-width="2"/><rect x="27" y="14" width="16" height="24" rx="6" fill="#3d4a54" stroke="#e8ecf5" stroke-width="2"/><rect x="20" y="20" width="8" height="8" fill="#5a656d" stroke="#e8ecf5" stroke-width="1.5"/><circle cx="13" cy="31" r="5" fill="#3aa0d8"/><circle cx="35" cy="31" r="5" fill="#3aa0d8"/><path d="M10 29l3-2M32 29l3-2" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>',
    rescue: '<path d="M6 20a18 13 0 0 1 36 0c-3-3-6-3-9 0-3-3-6-3-9 0-3-3-6-3-9 0-3-3-6-3-9 0z" fill="#ff5a4a" stroke="#e8ecf5" stroke-width="2" stroke-linejoin="round"/><path d="M6 20l15 14M42 20L27 34M24 20v12" stroke="#e8ecf5" stroke-width="1.5"/><rect x="18" y="32" width="12" height="12" rx="2" fill="#e8ecf5"/><path d="M24 34.5v7M20.5 38h7" stroke="#c9452f" stroke-width="3"/>',
    skills: '<path d="M24 5l5.5 12 13 1.5-9.7 8.8 2.8 12.7L24 33.5 12.4 40l2.8-12.7-9.7-8.8 13-1.5z" fill="#ffcf5a" stroke="#b5772a" stroke-width="2" stroke-linejoin="round"/>',
    vehicle: '<path d="M24 4c2 0 3 4 3 9v7l17 9v4l-17-4v8l5 4v3l-8-2-8 2v-3l5-4v-8L4 33v-4l17-9v-7c0-5 1-9 3-9z" fill="#b9c4cc" stroke="#e8ecf5" stroke-width="1.5" stroke-linejoin="round"/><path d="M24 9c1 0 1.5 2 1.5 5h-3c0-3 .5-5 1.5-5z" fill="#3aa0d8"/>',
    weapons: '<path d="M6 42l4-10 22-22c3-3 8-5 11-5 0 3-2 8-5 11L16 38z" fill="#e8ecf5" stroke="#5f7f96" stroke-width="2" stroke-linejoin="round"/><path d="M32 10l6 6" stroke="#c9452f" stroke-width="4"/><path d="M12 30l-7-1 5-6zM18 36l1 7 6-5z" fill="#c9452f"/><path d="M6 42l4-10 6 6z" fill="#ffb040"/>',
    warn: '<path d="M24 5L45 42H3z" fill="#d9483a" stroke="#ffd2c8" stroke-width="2" stroke-linejoin="round"/><rect x="22" y="17" width="4" height="14" rx="2" fill="#fff"/><circle cx="24" cy="36" r="2.6" fill="#fff"/>',
    ground: '<rect x="5" y="30" width="38" height="10" rx="5" fill="#3a4248" stroke="#e8ecf5" stroke-width="1.5"/><circle cx="11" cy="35" r="3" fill="#b9c4cc"/><circle cx="19" cy="35" r="3" fill="#b9c4cc"/><circle cx="27" cy="35" r="3" fill="#b9c4cc"/><circle cx="35" cy="35" r="3" fill="#b9c4cc"/><path d="M8 30l4-8h24l4 8z" fill="#b9c4cc" stroke="#e8ecf5" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 22l3-6h12l3 6z" fill="#9aa6ae" stroke="#e8ecf5" stroke-width="1.5" stroke-linejoin="round"/><path d="M30 18h15" stroke="#e8ecf5" stroke-width="3" stroke-linecap="round"/>',
    takeoff: '<path d="M4 34l8-2 20-9c5-2 10-2 12 0-1 3-5 5-10 7l-22 8-7-1z" fill="#e8ecf5" stroke="#5f7f96" stroke-width="2" stroke-linejoin="round"/><path d="M20 28l-6-9 4-1 9 7z" fill="#b9c4cc" stroke="#5f7f96" stroke-width="1.5"/><path d="M4 43h40" stroke="#e8ecf5" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 5"/>',
  };
  A.icon = (id) => `<svg class="icon" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${IC[id] || IC.skills}</svg>`;

  A.plane = function (stations, sel, craft) {
    const heli = craft === 'heli', star = craft === 'star', tank = craft === 'tank', ship = craft === 'ship', X = heli ? TF.World.HELI_X.map((m) => 350 + m * 50) : star ? TF.World.STAR_X.map((m) => 350 + m * 42) : TF.World.STATION_X.map((m) => 350 + m * 36);
    let stores = '';
    stations.forEach((s, i) => {
      const at = (SLOTS[craft] || SLOTS.jet)(i); if (!at) return; // dieses Fahrzeug hat die Station nicht
      const x = at[0], y = at[1];
      stores += `<g class="hot" data-i="${i}"><rect x="${x - 20}" y="${y - 12}" width="40" height="64" rx="5" fill="${i === sel ? 'rgba(255,207,90,.16)' : 'transparent'}" stroke="${i === sel ? '#ffcf5a' : 'none'}" stroke-width="1.5"/>` +
        `<rect x="${x - 2.5}" y="${y - 4}" width="5" height="9" fill="#2d3438"/>`;
      const mark = stores.length;
      const fins = (r, c) => `<path d="M${x - r} ${y + 16 - r}l${2 * r} ${2 * r}M${x + r} ${y + 16 - r}l${-2 * r} ${2 * r}" stroke="${c}" stroke-width="2.2"/>`;
      if (s === 'bomb') stores += fins(13, '#3a4226') + `<circle cx="${x}" cy="${y + 16}" r="10.5" fill="url(#gBall)" stroke="#161a0d"/><circle cx="${x}" cy="${y + 16}" r="3" fill="url(#gSteel)"/>`;
      else if (s === 'cluster') stores += fins(13, '#4a4328') + `<circle cx="${x}" cy="${y + 16}" r="10.5" fill="url(#gSand)" stroke="#1f1c10"/><path d="M${x - 10.5} ${y + 16}h21" stroke="#2a2615" stroke-width="1.2"/>`;
      else if (s === 'rockets') {
        stores += `<circle cx="${x}" cy="${y + 17}" r="12.5" fill="url(#gPodFront)" stroke="#1a1e20"/>`;
        for (let k = 0; k < 11; k++) { const a = (k * Math.PI) / 5, r = k === 10 ? 0 : 8; stores += `<circle cx="${x + Math.cos(a) * r}" cy="${y + 17 + Math.sin(a) * r}" r="1.9" fill="#0a0d0f"/>`; } // 11 Rohre
      } else if (s === 'agm' || s === 'arm' || s === 'aam') {
        const r = s === 'agm' ? 7.5 : s === 'arm' ? 6 : 4;
        stores += fins(r + 7, '#aeb7bc') + `<circle cx="${x}" cy="${y + 16}" r="${r}" fill="url(#gWhite)" stroke="#15191b"/><circle cx="${x}" cy="${y + 16}" r="${r * 0.55}" fill="url(#${s === 'arm' ? 'gSteel' : 'gSeeker'})"/>`;
      } else if (TF.World.STORES[s].nuke) {
        const r = s === 'fbomb' ? 15 : s === 'hbomb' ? 13 : 12;
        stores += fins(r + 3, '#2d3438') + `<circle cx="${x}" cy="${y + 18}" r="${r}" fill="url(#${s === 'hbomb' ? 'gSteel' : 'gDark'})" stroke="#0e1113"/><circle cx="${x}" cy="${y + 18}" r="${r * 0.5}" fill="#f2c230" stroke="#15191b"/><circle cx="${x}" cy="${y + 18}" r="${r * 0.18}" fill="#15191b"/>`;
      } else if (s === 'boost') stores += `<circle cx="${x}" cy="${y + 18}" r="10.5" fill="url(#gSteel)" stroke="#1a1e20"/><circle cx="${x}" cy="${y + 18}" r="6" fill="#2a2d30"/><circle cx="${x}" cy="${y + 18}" r="3.2" fill="#7fc4ff"/>`;
      else if (s === 'tank') stores += `<path d="M${x - 3} ${y + 30}l-8 8M${x + 3} ${y + 30}l8 8" stroke="#6c746e" stroke-width="2"/><circle cx="${x}" cy="${y + 18}" r="12" fill="url(#gSteel)" stroke="#1a1e20"/><circle cx="${x - 3}" cy="${y + 14}" r="3" fill="#fff" opacity=".4"/>`;
      else stores += `<circle cx="${x}" cy="${y + 16}" r="9" fill="none" stroke="#8fa0ad" stroke-dasharray="3 3" opacity=".5"/>`;
      { const n = TF.World.STORES[s].n, part = stores.slice(mark), tr = (dx, dy, k) => `<g transform="translate(${x + dx} ${y + 16 + dy}) scale(${k}) translate(${-x} ${-(y + 16)})">${part}</g>`; // Mehrfachtraeger sichtbar
        if (n === 2) stores = stores.slice(0, mark) + tr(-8, 0, 0.72) + tr(8, 0, 0.72);
        else if (n === 3) stores = stores.slice(0, mark) + tr(-8, -3, 0.6) + tr(8, -3, 0.6) + tr(0, 10, 0.6);
        else if (n === 4) stores = stores.slice(0, mark) + tr(-8, -4, 0.56) + tr(8, -4, 0.56) + tr(-8, 11, 0.56) + tr(8, 11, 0.56); }
      stores += `<text x="${x}" y="${y + 46}" text-anchor="middle" font-size="11" font-family="monospace" fill="#b9c7d2">${TF.World.TIPS.includes(i) ? 'S' : i}</text></g>`;
    });
    if (ship) return svg(700, 176, // Schlachtkreuzer von vorn (eigener Entwurf), flach
      `<ellipse cx="350" cy="168" rx="260" ry="6" fill="#000" opacity=".35" filter="url(#fSoft)"/>` +
      [170, 530].map((x) => `<ellipse cx="${x}" cy="102" rx="34" ry="15" fill="#7c8590" stroke="#2b3036" stroke-width="1.2"/><rect x="${x - (x < 350 ? -30 : 50)}" y="98" width="20" height="7" fill="#5d656e"/>`).join('') +
      `<ellipse cx="350" cy="100" rx="122" ry="30" fill="#7c8590" stroke="#2b3036" stroke-width="1.4"/>` +
      `<rect x="318" y="60" width="64" height="12" fill="#5d656e" stroke="#2b3036"/><rect x="330" y="38" width="40" height="24" fill="#5d656e" stroke="#2b3036"/><rect x="332" y="44" width="36" height="4" fill="#ffd27a"/>` +
      `<path d="M336 38v-22M364 38v-16M350 38v-28" stroke="#2b3036" stroke-width="2"/>` +
      [[290, 76, 0], [410, 76, 0], [290, 124, 180], [410, 124, 180]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})"><path d="M${x - 10} ${y}a10 10 0 0 1 20 0z" fill="#2b3036"/><rect x="${x - 5}" y="${y - 16}" width="3" height="10" fill="#8d979c"/><rect x="${x + 2}" y="${y - 16}" width="3" height="10" fill="#8d979c"/></g>`).join('') +
      [[250, 100], [450, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#ffd27a" opacity=".8"/>`).join('') + stores);
    if (craft === 'freighter') return svg(700, 176, // Sternenfrachter von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="168" rx="270" ry="6" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      [86, 614].map((x) => `<circle cx="${x}" cy="96" r="19" fill="#8d9189" stroke="#24282b" stroke-width="1.3"/><circle cx="${x}" cy="96" r="9" fill="#24282b"/>`).join('') + // Frachtgondeln
      `<path d="M104 96l56-18h380l56 18-56 14H160z" fill="#b9bcb4" stroke="#24282b" stroke-width="1.3"/>` +   // Tragrumpf
      `<path d="M226 78l20-14h208l20 14z" fill="#8d9189" stroke="#24282b" stroke-width="1.2"/>` +                // Aufbau
      `<path d="M318 64c0-26 64-26 64 0z" fill="url(#gGlass)" stroke="#0c2233" stroke-width="1.2"/><path d="M350 44v20M334 48l-4 16M366 48l4 16" stroke="#0c2233" stroke-width="1.2"/>` + // Kanzel
      `<path d="M262 64l10-26 8 26zM430 64l-2-26 12 26z" fill="#8d9189" stroke="#24282b"/>` +                    // Heckflossen
      `<path d="M176 84h70M454 84h70" stroke="#b5532a" stroke-width="5"/>` +
      [312, 388].map((x) => `<rect x="${x - 7}" y="96" width="14" height="11" rx="2" fill="#24282b"/><circle cx="${x}" cy="101.500" r="3.2" fill="#0a0d0f" stroke="#9aa2a8"/>`).join('') + // Zwillingskanonen
      `<path d="M350 110v44M216 110v44M484 110v44" stroke="#3a4247" stroke-width="4"/><path d="M336 156h28M200 156h32M468 156h32" stroke="#24282b" stroke-width="6" stroke-linecap="round"/>` + stores);
    if (craft === 'bus') return svg(700, 176, // Raketenbus von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="168" rx="230" ry="6" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      `<rect x="150" y="104" width="400" height="9" rx="3" fill="#e6dcc0" stroke="#3b3628" stroke-width="1.2"/><rect x="150" y="104" width="400" height="3" fill="#2f8f8a"/>` + // Stummelfluegel
      `<rect x="140" y="90" width="8" height="36" rx="3" fill="#2f8f8a" stroke="#123"/><rect x="552" y="90" width="8" height="36" rx="3" fill="#2f8f8a" stroke="#123"/>` +   // Endscheiben
      `<rect x="306" y="148" width="22" height="18" rx="5" fill="#15181a"/><rect x="372" y="148" width="22" height="18" rx="5" fill="#15181a"/>` +                          // Raeder
      `<rect x="318" y="50" width="64" height="6" rx="2" fill="#8d979c"/>` +                                                                                               // Dachtraeger
      `<rect x="298" y="56" width="104" height="96" rx="10" fill="#e6dcc0" stroke="#3b3628" stroke-width="1.4"/>` +                                                        // Aufbau
      `<rect x="298" y="112" width="104" height="16" fill="#2f8f8a"/>` +
      `<rect x="307" y="66" width="86" height="36" rx="5" fill="url(#gGlass)" stroke="#0c2233" stroke-width="1.2"/><path d="M350 66v36" stroke="#0c2233" stroke-width="1.5"/>` + // Frontscheibe
      `<circle cx="314" cy="138" r="6" fill="#ffe9b0" stroke="#3b3628"/><circle cx="386" cy="138" r="6" fill="#ffe9b0" stroke="#3b3628"/>` +                                // Scheinwerfer
      `<rect x="343" y="132" width="14" height="10" rx="2" fill="#3a4247"/><circle cx="350" cy="137" r="3" fill="#0a0d0f"/>` +                                              // Bordwaffe
      `<rect x="304" y="146" width="92" height="6" rx="2" fill="#8d979c"/>` + stores);
    if (craft === 'booth') return svg(700, 176, // Fliegende Telefonzelle von vorn (eigener Entwurf, klassische rote Zelle); um 10 nach unten, damit der Booster oben frei haengt
      `<g transform="translate(0 10)">` + `<ellipse cx="350" cy="170" rx="90" ry="5" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      `<path d="M318 150l-6 14h18l-4-14zM382 150l-6 14h18l-4-14z" fill="#ffa040" opacity=".85"/>` +                           // Duesenflammen
      `<rect x="304" y="142" width="92" height="12" rx="2" fill="#4a4f55"/><rect x="312" y="152" width="14" height="6" fill="#1b1e21"/><rect x="374" y="152" width="14" height="6" fill="#1b1e21"/>` + // Sockel, Duesen
      `<path d="M300 100h-50M400 100h50" stroke="#4a4f55" stroke-width="5" stroke-linecap="round"/>` +                       // Seitentraeger
      `<path d="M300 30q50-20 100 0z" fill="#c8191e" stroke="#7a0c10"/><rect x="298" y="28" width="104" height="6" fill="#c8191e" stroke="#7a0c10"/>` + // gewoelbtes Dach
      `<rect x="304" y="34" width="92" height="110" fill="#c8191e" stroke="#7a0c10"/>` +                                       // Zelle
      `<rect x="318" y="36" width="64" height="11" fill="#16181b"/><text x="350" y="44.5" font-size="8.5" font-weight="700" fill="#f6f2e4" text-anchor="middle" font-family="serif">TELEPHONE</text>` + // Schild
      `<rect x="316" y="54" width="68" height="76" fill="#d8ecf2" opacity=".45"/>` +                                           // Glas
      `<rect x="337" y="88" width="26" height="40" rx="3" fill="#3a3f46"/><rect x="346" y="88" width="8" height="26" fill="#f4f4ee"/><rect x="348.5" y="90" width="3" height="22" fill="#2a6ad0"/>` + // Fahrer
      `<circle cx="350" cy="76" r="11" fill="#d9a27e"/><path d="M339 74q11-14 22 0z" fill="#1b1e21"/><circle cx="345.5" cy="77" r="3.2" fill="none" stroke="#1b1e21" stroke-width="1.4"/><circle cx="354.5" cy="77" r="3.2" fill="none" stroke="#1b1e21" stroke-width="1.4"/><rect x="360" y="68" width="5" height="14" rx="2" fill="#1b1e21"/>` +
      `<path d="M338.7 54v76M361.3 54v76" stroke="#c8191e" stroke-width="3"/>` +                                                // senkrechte Sprossen
      `<path d="M316 63.5h68M316 73h68M316 82.5h68M316 92h68M316 101.5h68M316 111h68M316 120.5h68" stroke="#c8191e" stroke-width="2"/>` + // waagerechte Sprossen
      `<rect x="341" y="154" width="18" height="10" rx="2" fill="#2a3034"/><circle cx="350" cy="159" r="3.5" fill="#0a0d0f" stroke="#c9d1d6" stroke-width="1.5"/></g>` + stores);
    if (craft === 'trike') return svg(700, 176, // Kampfdreirad von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="168" rx="80" ry="5" fill="#000" opacity=".45" filter="url(#fSoft)"/>` +
      `<rect x="286" y="138" width="14" height="30" rx="6" fill="#f2f2ee" stroke="#9aa3a8"/><rect x="400" y="138" width="14" height="30" rx="6" fill="#f2f2ee" stroke="#9aa3a8"/>` + // Hinterraeder
      `<path d="M300 150h100" stroke="#2f7fd8" stroke-width="5"/>` +                                                          // Hinterachse
      `<rect x="341" y="102" width="18" height="66" rx="8" fill="#f2f2ee" stroke="#9aa3a8"/><circle cx="350" cy="134" r="6" fill="#d8382e"/>` + // grosses Vorderrad
      `<path d="M338 134h-14M362 134h14" stroke="#1b1e21" stroke-width="5"/>` +                                              // Pedale
      `<path d="M346 100l-2 34M354 100l2 34" stroke="#2f7fd8" stroke-width="4"/>` +                                          // Gabel
      `<path d="M314 66h72" stroke="#c9d1d6" stroke-width="5" stroke-linecap="round"/><rect x="306" y="62" width="14" height="9" rx="4" fill="#f2f2ee"/><rect x="380" y="62" width="14" height="9" rx="4" fill="#f2f2ee"/>` + // Lenker
      `<path d="M309 71l-3 14M313 71l1 14M387 71l-1 14M391 71l3 14" stroke="#d8382e" stroke-width="2"/><path d="M311 71l-1 14M389 71l1 14" stroke="#ffc62e" stroke-width="2"/>` + // Lenkerbaender
      `<rect x="326" y="58" width="48" height="44" rx="10" fill="#45a35a"/>` +                                                // Fahrer: Shirt
      `<circle cx="330" cy="104" r="8" fill="#d8382e"/><circle cx="370" cy="104" r="8" fill="#d8382e"/>` +                     // Knieschoner
      `<circle cx="350" cy="40" r="15" fill="#e0ac88"/><path d="M334 38q16-24 32 0z" fill="#ffc62e" stroke="#a07a10"/><rect x="340" y="38" width="20" height="5" rx="2" fill="#1b1e21"/>` + // Kopf, Helm, Brille
      `<circle cx="370" cy="62" r="4" fill="#ffc62e"/>` +                                                                      // Klingel
      `<rect x="342" y="70" width="16" height="12" rx="2" fill="#2a3034"/><circle cx="350" cy="76" r="4" fill="#0a0d0f" stroke="#c9d1d6" stroke-width="1.5"/>` + stores);
    if (craft === 'roadster') return svg(700, 176, // Klapperkiste von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="168" rx="170" ry="6" fill="#000" opacity=".45" filter="url(#fSoft)"/>` +
      `<path d="M350 40v-10" stroke="#9aa3a8" stroke-width="5"/><rect x="326" y="28" width="48" height="5" rx="2" fill="#9aa3a8"/>` + // Gepaecktraeger
      `<rect x="200" y="122" width="300" height="8" rx="3" fill="#1b1e21"/>` +                                            // Trittbretter
      `<rect x="214" y="112" width="34" height="56" rx="12" fill="#15181a"/><rect x="452" y="112" width="34" height="56" rx="12" fill="#15181a"/>` + // Raeder
      `<path d="M200 128q0-38 32-40h18q14 2 16 40z" fill="#f2c230" stroke="#7a5a10" stroke-width="1.5"/><path d="M500 128q0-38-32-40h-18q-14 2-16 40z" fill="#f2c230" stroke="#7a5a10" stroke-width="1.5"/>` + // Kotfluegel
      `<path d="M262 72h176l10 58H252z" fill="#f2c230" stroke="#7a5a10" stroke-width="1.5"/>` +                           // Karosserie
      `<rect x="300" y="78" width="100" height="56" rx="8" fill="#c9d1d6" stroke="#6b7378"/>` +                                // Kuehler
      `<path d="M312 84v44M324 84v44M336 84v44M348 84v44M360 84v44M372 84v44M384 84v44" stroke="#2a3034" stroke-width="3"/>` +
      `<rect x="250" y="134" width="200" height="8" rx="4" fill="#c9d1d6" stroke="#6b7378"/>` +                                // Stossstange
      `<circle cx="276" cy="92" r="15" fill="#c9d1d6" stroke="#6b7378"/><circle cx="276" cy="92" r="10" fill="#fff0b0"/><circle cx="424" cy="92" r="15" fill="#c9d1d6" stroke="#6b7378"/><circle cx="424" cy="92" r="10" fill="#fff0b0"/>` + // Scheinwerfer
      `<rect x="282" y="46" width="136" height="26" rx="3" fill="#9fd0e8" opacity=".6" stroke="#c9d1d6" stroke-width="3"/>` +   // Windschutzscheibe
      `<circle cx="318" cy="40" r="17" fill="#e0b08f" stroke="#7a5030"/><path d="M300 38q18-26 36 0z" fill="#7a3e22"/><rect x="304" y="34" width="28" height="7" rx="3" fill="#1b1e21"/><circle cx="311" cy="37" r="3.5" fill="#7fd8ff"/><circle cx="325" cy="37" r="3.5" fill="#7fd8ff"/>` + // Opa mit Fliegerbrille
      `<path d="M308 48h20" stroke="#f2f2f2" stroke-width="4" stroke-linecap="round"/><path d="M304 58h28l-4 10h-20z" fill="#c23b6a"/>` + // Schnurrbart, Schal
      `<circle cx="350" cy="72" r="5" fill="#c9d1d6"/>` +                                                                       // Kuehlerfigur
      `<rect x="343" y="128" width="14" height="10" rx="2" fill="#2a3034"/><circle cx="350" cy="133" r="3.5" fill="#0a0d0f" stroke="#c9d1d6" stroke-width="1.5"/>` + stores);
    if (craft === 'tub') return svg(700, 176, // Kampfbadewanne von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="168" rx="150" ry="6" fill="#000" opacity=".45" filter="url(#fSoft)"/>` +
      `<path d="M350 46v-12" stroke="#9aa3a8" stroke-width="5"/><rect x="330" y="32" width="40" height="5" rx="2" fill="#9aa3a8"/>` + // Hecktraeger fuer den Booster
      `<path d="M240 112h-22M460 112h22" stroke="#9aa3a8" stroke-width="5" stroke-linecap="round"/>` +                     // seitliche Traeger
      `<rect x="232" y="128" width="30" height="40" rx="9" fill="#15181a"/><rect x="438" y="128" width="30" height="40" rx="9" fill="#15181a"/>` + // Raeder
      `<path d="M262 132l14-10M438 132l-14-10" stroke="#c9a043" stroke-width="9" stroke-linecap="round"/>` +               // Klauenfuesse
      `<path d="M240 84h220l-14 50q-96 14-192 0z" fill="#f2f0ea" stroke="#8b8f93" stroke-width="1.5"/>` +                   // Wanne
      `<path d="M250 92h200" stroke="#ffffff" stroke-width="4" opacity=".8"/><path d="M262 128q88 10 176 0" stroke="#c8ccd0" stroke-width="2" fill="none"/>` +
      `<rect x="234" y="78" width="232" height="10" rx="5" fill="#ffffff" stroke="#8b8f93" stroke-width="1.5"/>` +            // Rand
      `<circle cx="350" cy="48" r="20" fill="#e2a882" stroke="#7a4a30"/><path d="M329 46q21-30 42 0z" fill="#f06fa0" stroke="#8a2a50"/>` + // Kopf mit Badekappe
      `<circle cx="338" cy="30" r="3" fill="#fff"/><circle cx="360" cy="34" r="2.5" fill="#fff"/>` +
      `<rect x="334" y="47" width="32" height="8" rx="4" fill="#1b1e21"/><circle cx="342" cy="51" r="3" fill="#6fd0ff"/><circle cx="358" cy="51" r="3" fill="#6fd0ff"/>` + // Taucherbrille
      `<path d="M320 78q4-12 14-10M380 78q-4-12-14-10" stroke="#e2a882" stroke-width="7" stroke-linecap="round" fill="none"/>` + // Haende am Rand
      `<ellipse cx="300" cy="70" rx="13" ry="9" fill="#ffd23a" stroke="#a07a10"/><circle cx="302" cy="58" r="7" fill="#ffd23a" stroke="#a07a10"/><path d="M294 59l-7 2 7 2z" fill="#ff8a1e"/><circle cx="300" cy="56" r="1.4" fill="#111"/>` + // Quietscheente
      `<rect x="340" y="106" width="20" height="12" rx="3" fill="#2a3034"/><circle cx="350" cy="112" r="4" fill="#0a0d0f" stroke="#c9d1d6" stroke-width="1.5"/>` + // Hauptwaffe
      `<circle cx="276" cy="100" r="4" fill="#fff" opacity=".8"/><circle cx="424" cy="104" r="3" fill="#fff" opacity=".8"/>` + stores);
    if (craft === 'bike') return svg(700, 176, // Motorrad von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="168" rx="120" ry="6" fill="#000" opacity=".45" filter="url(#fSoft)"/>` +
      `<path d="M350 52v-10" stroke="#3a4247" stroke-width="5"/><rect x="330" y="40" width="40" height="5" rx="2" fill="#3a4247"/>` +  // Traeger fuer den Booster hinten
      `<path d="M318 110h-44M382 110h44" stroke="#3a4247" stroke-width="5" stroke-linecap="round"/><path d="M324 118l-50 -6M376 118l50 -6" stroke="#2a3034" stroke-width="2.5"/>` + // seitliche Traeger
      `<rect x="312" y="104" width="76" height="34" rx="6" fill="#262b2f" stroke="#11161a"/>` +                 // Motorblock
      `<rect x="334" y="106" width="32" height="60" rx="14" fill="#15181a" stroke="#000"/><rect x="342" y="112" width="16" height="48" rx="7" fill="#2a2f33"/>` + // Vorderrad
      `<rect x="319" y="92" width="7" height="52" rx="3" fill="url(#gSteel)"/><rect x="374" y="92" width="7" height="52" rx="3" fill="url(#gSteel)"/>` + // Gabel
      `<path d="M330 104q20-10 40 0l-3 10h-34z" fill="#c8632a" stroke="#3a1c0a"/>` +                           // Schutzblech
      `<path d="M304 96q46-52 92 0l-10 12q-36-10-72 0z" fill="url(#gHull)" stroke="#11161a" stroke-width="1.2"/>` + // Verkleidung
      `<path d="M324 70q26-26 52 0l4 10q-30-8-60 0z" fill="url(#gGlass)" stroke="#0c2233" stroke-width="1.2"/>` +  // Scheibe
      `<path d="M270 74h160" stroke="#2a3034" stroke-width="5" stroke-linecap="round"/><rect x="262" y="69" width="22" height="10" rx="4" fill="#15181a"/><rect x="416" y="69" width="22" height="10" rx="4" fill="#15181a"/>` + // Lenker
      `<circle cx="350" cy="90" r="10" fill="#ffe9b0" stroke="#11161a" stroke-width="1.5"/><circle cx="350" cy="90" r="5" fill="#fff"/>` + // Scheinwerfer
      `<rect x="343" y="101" width="14" height="9" rx="2" fill="#3a4247"/><circle cx="350" cy="105.5" r="3" fill="#0a0d0f"/>` + // Hauptwaffe unter dem Scheinwerfer
      `<path d="M312 100l-8 4M388 100l8 4" stroke="#c8632a" stroke-width="3"/>` + stores);
    if (craft === 'heavy') return svg(700, 176, // Schwerer Doppelrohr-Panzer von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="166" rx="220" ry="7" fill="#000" opacity=".45" filter="url(#fSoft)"/>` +
      `<rect x="138" y="104" width="78" height="58" rx="8" fill="#24282b"/><rect x="484" y="104" width="78" height="58" rx="8" fill="#24282b"/>` + // Ketten
      `<path d="M130 98h440l-10 24H140z" fill="#8a959c" stroke="#3a4045" stroke-width="1.2"/>` +                             // Wanne mit Schuerzen
      `<path d="M150 106h20M200 106h20M480 106h20M530 106h20" stroke="#e0862a" stroke-width="6"/>` +                         // Warnstreifen
      `<path d="M176 122h348v18H176z" fill="#7a848b" stroke="#3a4045"/><rect x="176" y="126" width="348" height="5" fill="#e0862a"/>` +
      `<path d="M226 96l30-38h188l30 38z" fill="#8a959c" stroke="#3a4045" stroke-width="1.2"/>` +                           // flacher Turm
      `<path d="M208 64h44M448 64h44" stroke="#777c80" stroke-width="6" stroke-linecap="round"/>` +                          // Ausleger fuer die Werfer
      `<rect x="400" y="46" width="34" height="14" rx="6" fill="#8a959c" stroke="#3a4045"/><rect x="406" y="48" width="22" height="5" fill="#6fc0e0"/>` + // Kuppel
      `<rect x="300" y="68" width="100" height="26" rx="4" fill="#7a848b" stroke="#3a4045"/>` +                               // gemeinsame Blende
      `<circle cx="329" cy="81" r="10" fill="#777c80" stroke="#24282b" stroke-width="2"/><circle cx="329" cy="81" r="5" fill="#0d0d0b"/>` + // linkes Rohr
      `<circle cx="371" cy="81" r="10" fill="#777c80" stroke="#24282b" stroke-width="2"/><circle cx="371" cy="81" r="5" fill="#0d0d0b"/>` + // rechtes Rohr
      `<path d="M290 40v-26" stroke="#24282b" stroke-width="1.5"/>` + stores);
    if (tank) return svg(700, 176, // Kampfpanzer von vorn
      `<ellipse cx="350" cy="164" rx="190" ry="7" fill="#000" opacity=".45" filter="url(#fSoft)"/>` +
      `<rect x="180" y="112" width="60" height="48" rx="6" fill="#2a2a24"/><rect x="460" y="112" width="60" height="48" rx="6" fill="#2a2a24"/>` +
      `<path d="M172 104h356l-10 18H182z" fill="#a89a72" stroke="#3b3628" stroke-width="1.2"/>` +               // Wanne mit Schuerzen
      `<path d="M200 122h300v16H200z" fill="#968a64" stroke="#3b3628"/>` +
      `<path d="M232 100l24-38h188l24 38z" fill="#a89a72" stroke="#3b3628" stroke-width="1.2"/>` +           // Turm, schraege Seiten
      `<rect x="290" y="52" width="28" height="12" rx="3" fill="#2a2a24"/><rect x="390" y="54" width="24" height="10" rx="2" fill="#2a2a24"/>` +
      `<rect x="330" y="72" width="40" height="26" rx="4" fill="#968a64" stroke="#3b3628"/>` +                // Blende
      `<circle cx="350" cy="84" r="9" fill="#6d6a5e" stroke="#2a2a24" stroke-width="2"/><circle cx="350" cy="84" r="4.5" fill="#0d0d0b"/>` + // Rohrmuendung
      `<path d="M372 46v-30" stroke="#2a2a24" stroke-width="1.5"/>` + stores);
    if (star) return svg(700, 176, // Sternenjaeger von vorn (eigener Entwurf)
      `<ellipse cx="350" cy="166" rx="300" ry="6" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      `<path d="M70 82l280-6 280 6-8 8-272-4-272 4z" fill="#4a5563" stroke="#141a20" stroke-width="1.2"/><path d="M90 84l260-5 260 5" stroke="#38e0d0" stroke-width="1.5" fill="none"/>` +
      [237, 463].map((x) => `<circle cx="${x}" cy="84" r="27" fill="#4a5563" stroke="#141a20" stroke-width="1.2"/><circle cx="${x}" cy="84" r="19" fill="#1b2026"/><circle cx="${x}" cy="84" r="12" fill="#66ccff" opacity=".85"/>`).join('') +
      [77, 623].map((x) => `<circle cx="${x}" cy="84" r="7" fill="#1b2026" stroke="#a8b2bc" stroke-width="2"/><circle cx="${x}" cy="84" r="2.5" fill="#38e0d0"/>`).join('') +
      `<path d="M350 22l7 44h-14z" fill="#4a5563" stroke="#141a20"/>` +
      `<ellipse cx="350" cy="84" rx="32" ry="24" fill="#4a5563" stroke="#141a20" stroke-width="1.2"/><path d="M332 76c0-16 36-16 36 0 0 5-8 8-18 8s-18-3-18-8z" fill="url(#gGlass)" stroke="#0c2233"/>` +
      `<rect x="300" y="106" width="4" height="40" fill="#8d979c"/><rect x="396" y="106" width="4" height="40" fill="#8d979c"/><rect x="348" y="106" width="4" height="40" fill="#8d979c"/>` +
      [302, 398, 350].map((x) => `<rect x="${x - 6}" y="142" width="12" height="16" rx="4" fill="#15181a"/>`).join('') +
      stores);
    if (heli) return svg(700, 176, // eigener Entwurf: schlanker Kampfhubschrauber von vorn
      `<ellipse cx="350" cy="166" rx="150" ry="6" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      `<path d="M40 22q310-9 620 0" fill="none" stroke="#2a3034" stroke-width="5" stroke-linecap="round"/><path d="M40 22q310-9 620 0" fill="none" stroke="#8d979c" stroke-width="1.2" opacity=".6"/>` + // Rotorblaetter
      `<rect x="343" y="16" width="14" height="10" rx="3" fill="url(#gSteel)"/><rect x="341" y="24" width="18" height="16" rx="4" fill="#20262a"/>` + // Rotorkopf und Mast
      `<path d="M322 40q28-10 56 0l8 22-8 4h-56l-8-4z" fill="url(#gHull)" stroke="#11161a" stroke-width="1.2"/>` +  // Triebwerksbuckel
      [318, 382].map((x) => `<circle cx="${x}" cy="56" r="9" fill="url(#gIntake)" stroke="#11161a"/>`).join('') +    // Lufteinlaeufe
      `<rect x="184" y="98" width="332" height="9" rx="4" fill="url(#gHull)" stroke="#11161a" stroke-width="1.2"/>` + // Stummelfluegel, reicht bis zu den aeusseren Stationen
      `<path d="M318 60q32-6 64 0l10 46q-2 22-42 30q-40-8-42-30z" fill="url(#gHull)" stroke="#11161a" stroke-width="1.2"/>` + // Rumpf, schmal
      `<path d="M330 70q20-5 40 0l5 24q-25 6-50 0z" fill="url(#gGlass)" stroke="#0c2233" stroke-width="1.2"/><path d="M336 74q10-3 18-2" stroke="#fff" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>` +
      `<path d="M330 94l40 0" stroke="#11161a" stroke-width="1.5"/>` +
      `<circle cx="350" cy="134" r="8" fill="#20262a" stroke="#59636a" stroke-width="1.5"/><rect x="347" y="138" width="6" height="12" fill="#59636a"/>` + // Kanonenturm unter der Nase
      `<path d="M318 136l-26 26M382 136l26 26" stroke="#3a4247" stroke-width="4"/><path d="M262 162h76M362 162h76" stroke="#2a3034" stroke-width="5" stroke-linecap="round"/>` + // Kufen
      stores);
    const GX = [350 - 5.2 * 36, 350 + 5.2 * 36];
    return svg(700, 176,
      `<ellipse cx="350" cy="162" rx="320" ry="7" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      `<rect x="250" y="60" width="200" height="6" rx="3" fill="#4b5750"/>` +                                   // Hoehenleitwerk
      `<rect x="246" y="14" width="8" height="54" rx="3" fill="url(#gHull)" stroke="#1c2320"/><rect x="446" y="14" width="8" height="54" rx="3" fill="url(#gHull)" stroke="#1c2320"/>` +
      `<path d="M32 86q318-6 636 0l6 12h-9l-5-3q-310 9-620 0l-5 3h-9z" fill="url(#gHull)" stroke="#1c2320" stroke-width="1.2"/>` + // Tragflaeche mit abgesenkten Enden
      `<path d="M46 88q304-5 608 0" fill="none" stroke="#dfe8e2" stroke-width="1.2" opacity=".5"/>` +
      [302, 398].map((x) => `<circle cx="${x}" cy="50" r="25" fill="url(#gHull)" stroke="#1c2320" stroke-width="1.2"/><circle cx="${x}" cy="50" r="19" fill="url(#gIntake)"/>` +
        Array.from({ length: 12 }, (_, k) => `<path d="M${x} 50l${Math.cos(k * 0.5236) * 18} ${Math.sin(k * 0.5236) * 18}" stroke="#39434a" stroke-width="1.5"/>`).join('') +
        `<circle cx="${x}" cy="50" r="4.5" fill="url(#gSteel)"/>`).join('') +
      `<ellipse cx="350" cy="92" rx="30" ry="37" fill="url(#gHull)" stroke="#1c2320" stroke-width="1.2"/>` +    // Rumpf
      `<path d="M331 72c0-24 38-24 38 0 0 8-7 12-19 12s-19-4-19-12z" fill="url(#gGlass)" stroke="#0c2233" stroke-width="1.2"/>` +
      `<path d="M337 66c3-8 9-11 15-11" fill="none" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>` +
      `<circle cx="344" cy="116" r="6" fill="#0a0d0f" stroke="#59636a" stroke-width="2"/>` +                     // Kanonenmuendung
      GX.map((x) => `<rect x="${x - 9}" y="90" width="18" height="16" rx="5" fill="#4b5750" stroke="#1c2320"/><rect x="${x - 2}" y="104" width="4" height="38" fill="#8d979c"/><rect x="${x - 7}" y="136" width="14" height="24" rx="5" fill="#15181a" stroke="#000"/>`).join('') +
      `<rect x="348" y="126" width="4" height="22" fill="#8d979c"/><rect x="344" y="142" width="12" height="18" rx="4" fill="#15181a" stroke="#000"/>` +
      stores);
  };
})();
