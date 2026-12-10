// Tiefflug – Bilder fuer die Waffenauswahl: eigene Vektorzeichnungen, im Code erzeugt (keine Bilddateien)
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
    <radialGradient id="gBall" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#b7c486"/><stop offset=".5" stop-color="#6f7c45"/><stop offset="1" stop-color="#262c17"/></radialGradient>
    <radialGradient id="gPodFront" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#eef1f2"/><stop offset=".55" stop-color="#8f989d"/><stop offset="1" stop-color="#3a4145"/></radialGradient>
    <radialGradient id="gIntake" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#05070a"/><stop offset=".75" stop-color="#1b2126"/><stop offset="1" stop-color="#59636a"/></radialGradient>
    <filter id="fSoft" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="fGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5"/></filter>
  </defs></svg>`;

  const svg = (w, h, body) => `<svg class="art" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  const pylon = `<path d="M44 4h54l-6 13H50z" fill="url(#gDark)" stroke="#0e1113" stroke-width="1"/><rect x="40" y="0" width="62" height="5" rx="1.5" fill="#566067"/>`;
  const shadow = (cx, w) => `<ellipse cx="${cx}" cy="64" rx="${w}" ry="3.5" fill="#000" opacity=".45" filter="url(#fSoft)"/>`;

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
      `<circle cx="40" cy="28" r="2.6" fill="#ffcf6a"/><circle cx="40" cy="35" r="2.6" fill="#05070a"/><circle cx="40" cy="42" r="2.6" fill="#05070a"/>` +
      `<path d="M50 21h70" stroke="#fff" stroke-width="1.6" opacity=".6" stroke-linecap="round"/>` +
      `<rect x="60" y="17" width="4" height="36" fill="#2c3337" opacity=".7"/><rect x="104" y="17" width="4" height="36" fill="#2c3337" opacity=".7"/>` +
      `<rect x="70" y="30" width="28" height="10" rx="1.5" fill="#f2c230"/><text x="84" y="38" text-anchor="middle" font-size="8" font-family="monospace" font-weight="700" fill="#1a1e20">7×</text>`);
    return svg(140, 70, // leere Station
      pylon + `<path d="M22 35c8-11 22-15 38-15h44c9 0 14 5 18 15-4 10-9 15-18 15H60c-16 0-30-4-38-15z" fill="none" stroke="#8fa0ad" stroke-width="1.3" stroke-dasharray="5 4" opacity=".55"/>` +
      `<text x="70" y="39" text-anchor="middle" font-size="10" font-family="system-ui,sans-serif" fill="#8fa0ad" opacity=".8">frei</text>`);
  };

  // Bordkanone: siebenlaeufige Drehkanone mit Muendungsfeuer und Munitionsgurt
  A.gun = function (full) {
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
  A.plane = function (stations) {
    const X = [98, 206, 271, 429, 494, 602];
    let stores = '';
    stations.forEach((s, i) => {
      const x = X[i], y = 104 + Math.abs(x - 350) * -0.03;
      stores += `<g class="hot" data-i="${i}"><rect x="${x - 22}" y="${y - 12}" width="44" height="52" fill="transparent"/>` +
        `<rect x="${x - 2.5}" y="${y - 4}" width="5" height="9" fill="#2d3438"/>`;
      if (s === 'bomb') stores += `<path d="M${x - 15} ${y + 3}l30 26M${x + 15} ${y + 3}l-30 26" stroke="#3a4226" stroke-width="2.4"/><circle cx="${x}" cy="${y + 16}" r="10.5" fill="url(#gBall)" stroke="#161a0d"/><circle cx="${x}" cy="${y + 16}" r="3" fill="url(#gSteel)"/>`;
      else if (s === 'rockets') {
        stores += `<circle cx="${x}" cy="${y + 17}" r="12.5" fill="url(#gPodFront)" stroke="#1a1e20"/>`;
        for (let k = 0; k < 7; k++) { const a = (k * Math.PI) / 3, r = k === 6 ? 0 : 7; stores += `<circle cx="${x + Math.cos(a) * r}" cy="${y + 17 + Math.sin(a) * r}" r="2.4" fill="#0a0d0f"/>`; }
      } else stores += `<circle cx="${x}" cy="${y + 16}" r="9" fill="none" stroke="#8fa0ad" stroke-dasharray="3 3" opacity=".5"/>`;
      stores += `<text x="${x}" y="${y + 44}" text-anchor="middle" font-size="11" font-family="monospace" fill="#b9c7d2">${i + 1}</text></g>`;
    });
    return svg(700, 172,
      `<ellipse cx="350" cy="160" rx="300" ry="7" fill="#000" opacity=".4" filter="url(#fSoft)"/>` +
      `<rect x="243" y="60" width="214" height="6" rx="3" fill="#4b5750"/>` +                                   // Hoehenleitwerk
      `<rect x="239" y="12" width="9" height="56" rx="3" fill="url(#gHull)" stroke="#1c2320"/><rect x="452" y="12" width="9" height="56" rx="3" fill="url(#gHull)" stroke="#1c2320"/>` +
      `<path d="M30 90q320-9 640 0l-4 9q-316 10-632 0z" fill="url(#gHull)" stroke="#1c2320" stroke-width="1.2"/>` + // Tragflaeche
      `<path d="M44 91q306-7 612 0" fill="none" stroke="#dfe8e2" stroke-width="1.2" opacity=".5"/>` +
      [294, 406].map((x) => `<circle cx="${x}" cy="50" r="28" fill="url(#gHull)" stroke="#1c2320" stroke-width="1.2"/><circle cx="${x}" cy="50" r="21" fill="url(#gIntake)"/>` +
        Array.from({ length: 12 }, (_, k) => `<path d="M${x} 50l${Math.cos(k * 0.5236) * 20} ${Math.sin(k * 0.5236) * 20}" stroke="#39434a" stroke-width="1.6"/>`).join('') +
        `<circle cx="${x}" cy="50" r="5" fill="url(#gSteel)"/>`).join('') +
      `<ellipse cx="350" cy="92" rx="35" ry="40" fill="url(#gHull)" stroke="#1c2320" stroke-width="1.2"/>` +    // Rumpf
      `<path d="M328 72c0-26 44-26 44 0 0 8-8 13-22 13s-22-5-22-13z" fill="url(#gGlass)" stroke="#0c2233" stroke-width="1.2"/>` +
      `<path d="M335 66c3-9 10-12 17-12" fill="none" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>` +
      `<circle cx="343" cy="118" r="6.5" fill="#0a0d0f" stroke="#59636a" stroke-width="2"/>` +                   // Kanonenmuendung
      [163, 537].map((x) => `<rect x="${x - 9}" y="92" width="18" height="16" rx="5" fill="#4b5750" stroke="#1c2320"/><rect x="${x - 2}" y="106" width="4" height="36" fill="#8d979c"/><rect x="${x - 7}" y="134" width="14" height="24" rx="5" fill="#15181a" stroke="#000"/>`).join('') +
      `<rect x="348" y="128" width="4" height="18" fill="#8d979c"/><rect x="344" y="140" width="12" height="18" rx="4" fill="#15181a" stroke="#000"/>` +
      stores);
  };
})();
