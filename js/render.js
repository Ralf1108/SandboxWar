// Sandbox War – Darstellung mit Three.js. Liest den Weltzustand nur, veraendert ihn nie.
(function () {
  'use strict';
  const TF = window.TF, M = TF.M, Te = TF.Terrain;
  const R = (TF.Render = {});
  const col = (hex) => new THREE.Color(hex);
  const lambert = (hex, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: hex }, extra));
  let renderer, scene, camera, sun;
  let fx, shotPools, planes = {}, targetViews = {}, shadow, camPos = null, emitters = [], nukes = [], scars = [], wrecks = {}, orbit = 0;
  // Zerstoerbare Kulisse: Gelaende, Strassen, Baeume, Flugplatzbauten
  let terrainGeo = null, baseColors = null, strips = [], statics = [], trees = null, craterViews = 0, scorched = false, burnViews = 0, felledFor = null;

  const SUN_DIR = new THREE.Vector3(0.45, 0.8, 0.35).normalize();
  const cast = (o) => { o.traverse((m) => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); return o; }; // Modell wirft Schatten
  function rng(seed) { let s = seed | 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296; }

  // ---------- Texturen aus dem Code ----------
  function noiseTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), img = g.createImageData(256, 256), r = rng(5);
    for (let i = 0; i < 256 * 256; i++) {
      const v = 205 + r() * 50 - (r() < 0.04 ? 40 : 0);
      img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v * 0.97; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function runwayTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 4096; // doppelte Aufloesung, gezeichnet wird in 128 x 2048
    const g = c.getContext('2d'), r = rng(3); g.scale(2, 2);
    g.fillStyle = '#3b3d3f'; g.fillRect(0, 0, 128, 2048);
    for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.05)'; g.fillRect(r() * 128, r() * 2048, 2 + r() * 3, 3 + r() * 14); }
    g.fillStyle = 'rgba(20,20,20,.35)'; g.fillRect(40, 60, 48, 380); g.fillRect(40, 1608, 48, 380); // Gummiabrieb
    g.fillStyle = '#e8e8e2';
    g.fillRect(4, 0, 2, 2048); g.fillRect(122, 0, 2, 2048);                     // Randlinien
    for (let y = 130; y < 1920; y += 60) g.fillRect(63, y, 2, 30);              // Mittellinie
    for (const y0 of [12, 1996]) for (let x = 12; x < 116; x += 12) g.fillRect(x, y0, 6, 40); // Schwellen
    g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
    g.fillText('36', 64, 1960); g.save(); g.translate(64, 90); g.rotate(Math.PI); g.fillText('18', 0, 0); g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function softDot() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  // ---------- Gelaende, Meer, Himmel ----------
  function buildTerrain() {
    const N = Te.N, half = Te.SIZE / 2, pos = new Float32Array(N * N * 3), colr = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2);
    const sand = col(0xd8c794), g1 = col(0x46682a), g2 = col(0x7c9440), dry = col(0xa99a5a), rock = col(0x857d70), field = col(0x74863f), meadow = col(0x9bb04e), wood = col(0x355424), tmp = new THREE.Color();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = i * Te.CELL - half, z = j * Te.CELL - half, h = Te.heights[k];
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      uv[k * 2] = x / 60; uv[k * 2 + 1] = z / 60;
      const slope = Math.hypot(Te.heightAt(x + 25, z) - Te.heightAt(x - 25, z), Te.heightAt(x, z + 25) - Te.heightAt(x, z - 25)) / 50;
      const n = Te.noise(x / 420 + 3, z / 420 + 8), n2 = Te.noise(x / 1300 + 20, z / 1300);
      tmp.copy(g1).lerp(g2, Te.smooth(0.25, 0.75, n)).lerp(dry, Te.smooth(0.5, 0.75, n2) * 0.7);
      tmp.lerp(meadow, Te.smooth(0.58, 0.8, Te.noise(x / 230 + 40, z / 230 + 7)) * 0.5).lerp(wood, Te.smooth(0.6, 0.85, Te.noise(x / 310 + 90, z / 310 + 51)) * 0.55); // helle Wiesen, dunkle Waldflecken
      if (Te.onAirfield(x, z)) tmp.lerp(field, 0.7);
      tmp.lerp(rock, Te.smooth(0.28, 0.5, slope)).lerp(rock, Te.smooth(240, 380, h) * 0.6);
      tmp.lerp(sand, 1 - Te.smooth(1.5, 5, h));
      colr[k * 3] = tmp.r; colr[k * 3 + 1] = tmp.g; colr[k * 3 + 2] = tmp.b;
    }
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    let q = 0;
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
      const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    terrainGeo = geo; baseColors = colr.slice();
    { const tm = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: noiseTexture() })); tm.receiveShadow = true; scene.add(tm); }

    // Meer in zwei Schichten: dunkler Grund in 7 m Tiefe, darueber die durchscheinende Oberflaeche mit wandernden Wellen.
    // Wo der Meeresboden flacher liegt, scheint der Sand durch: helles Wasser am Strand.
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000), new THREE.MeshBasicMaterial({ color: 0x123a5c }));
    deep.rotation.x = -Math.PI / 2; deep.position.y = Te.SEA - 7; scene.add(deep);
    const wc = document.createElement('canvas'); wc.width = wc.height = 128; { const wg = wc.getContext('2d'), wr = rng(21); wg.fillStyle = '#808080'; wg.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 260; i++) { const x = wr() * 128, y = wr() * 128, l = 8 + wr() * 22, v = wr() < 0.5 ? 255 : 0; wg.strokeStyle = `rgba(${v},${v},${v},.22)`; wg.lineWidth = 1.5 + wr() * 2.5;
        for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { wg.beginPath(); wg.moveTo(x + ox, y + oy); wg.quadraticCurveTo(x + ox + l / 2, y + oy + 4 * (wr() - 0.5), x + ox + l, y + oy); wg.stroke(); } } }
    const wt = new THREE.CanvasTexture(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(600, 600); wt.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); R.seaTex = wt; // grosse, ruhige Wellen (150 m je Kachel); die Filterung nimmt das Flimmern aus der Hoehe
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000), new THREE.MeshPhongMaterial({ color: 0x2f8fb4, transparent: true, opacity: 0.8, shininess: 34, specular: 0x5f8494, bumpMap: wt, bumpScale: 1.1, depthWrite: false }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = Te.SEA; sea.renderOrder = -1; scene.add(sea);

    // Himmelskuppel: Dunst am Horizont, Blau im Zenit
    const sky = new THREE.SphereGeometry(40000, 24, 12), sc = new Float32Array(sky.attributes.position.count * 3);
    const hor = col(0xc4d9ea), zen = col(0x3f7fc4);
    for (let i = 0; i < sky.attributes.position.count; i++) {
      const t = Math.pow(Math.max(0, sky.attributes.position.getY(i) / 40000), 0.55);
      tmp.copy(hor).lerp(zen, t); sc[i * 3] = tmp.r; sc[i * 3 + 1] = tmp.g; sc[i * 3 + 2] = tmp.b;
    }
    sky.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    R.sky = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    scene.add(R.sky);
    { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xfff1c4, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })); // Sonne
      sp.position.copy(SUN_DIR).multiplyScalar(36000); sp.scale.setScalar(9000); R.sky.add(sp); }

    // Wolken: flache helle Ballen
    const r = rng(11), cm = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.86, emissive: 0x666666 });
    const cg = new THREE.SphereGeometry(1, 8, 6), clouds = new THREE.InstancedMesh(cg, cm, 26 * 4), cloudM = new THREE.Matrix4(); // alle Wolkenballen in einem Zeichenaufruf
    for (let i = 0; i < 26; i++) {
      const cx = (r() - 0.5) * 26000, cz = (r() - 0.5) * 26000, cy = 1500 + r() * 900;
      for (let k = 0; k < 4; k++) {
        const s = 260 + r() * 320;
        cloudM.compose(new THREE.Vector3(cx + (r() - 0.5) * 700, cy + (r() - 0.5) * 60, cz + (r() - 0.5) * 500), new THREE.Quaternion(), new THREE.Vector3(s * 1.5, s * 0.32, s));
        clouds.setMatrixAt(i * 4 + k, cloudM);
      }
    }
    clouds.instanceMatrix.needsUpdate = true; clouds.computeBoundingSphere(); scene.add(clouds);
  }

  // Band, das dem Gelaende folgt (Strasse)
  function strip(points, width, y0, mat, rebuild) {
    const pos = [], idx = [];
    const fine = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 20);
      for (let k = 0; k < n; k++) fine.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    }
    fine.push(points[points.length - 1]);
    fine.forEach((p, i) => {
      const q = fine[Math.min(i + 1, fine.length - 1)], o = fine[Math.max(i - 1, 0)];
      const dx = q.x - o.x, dz = q.z - o.z, L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * width / 2, nz = (dx / L) * width / 2;
      const hy = (x, z) => Math.max(Te.heightAt(x, z), Te.heightAt(p.x, p.z)) + y0;
      pos.push(p.x - nx, hy(p.x - nx, p.z - nz), p.z - nz, p.x + nx, hy(p.x + nx, p.z + nz), p.z + nz);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.material.side = THREE.DoubleSide; m.receiveShadow = true; scene.add(m);
    if (!rebuild) strips.push({ points, width, y0, mat, mesh: m });
    return m;
  }

  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = !mat.transparent; m.position.set(x, y, z); (parent || scene).add(m); return m;
  }
  // Satteldach als Prisma
  function roof(w, h, d, mat, y, parent) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), mat);
    m.position.set(0, y, -d / 2); parent.add(m); return m;
  }

  function buildAirfield() {
    const A = Te.AIRFIELD, y = A.elev;
    const flat = (w, l, mat, x, z, dy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat); m.receiveShadow = true; m.rotation.x = -Math.PI / 2; m.position.set(A.x + x, y + dy, A.z + z); scene.add(m); statics.push({ obj: m, x: A.x + x, z: A.z + z, flat: true, r: Math.max(w, l) / 2 }); return m; };
    const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    flat(A.halfWid * 2, A.halfLen * 2, new THREE.MeshLambertMaterial(Object.assign({ map: runwayTexture() }, off)), 0, 0, 0.12);
    if (A.carrier) { // Flugzeugtraeger: Rumpf um das Deck (das Deck selbst ist Gelaende), Insel mit Bruecke, Wartungsstreifen
      const hull = lambert(0x5b626a), dk = lambert(0x3d4146, off), W2 = A.flatX + 56, L2 = A.flatZ + 56, g = new THREE.Group(); g.position.set(A.x, 0, A.z); scene.add(g);
      box(W2 * 2, y + 8, L2 * 2, hull, 0, (y - 8) / 2 - 0.4, 0, g); box(W2 * 2 - 40, 6, L2 * 2 + 60, lambert(0x7a2c26), 0, -3, 0, g);
      const bow = new THREE.Mesh(new THREE.CylinderGeometry(W2, W2 * 0.8, y + 6, 3, 1), hull); bow.rotation.y = Math.PI; bow.scale.z = 1.6; bow.position.set(0, (y - 8) / 2 - 0.4, -L2 - W2 * 0.75); g.add(bow);
      flat(W2 * 2, L2 * 2, dk, 0, 0, 0.04);
      const edge = lambert(0xf2c230, off); for (const sx of [-1, 1]) flat(1.2, A.flatZ * 2, edge, sx * (A.flatX - 2), 0, 0.1); // gelbe Linie: bis hierher traegt das Deck
      const v = A.svc, sv = lambert(0x56585a, off); flat(v[1] - v[0], v[3] - v[2], sv, (v[0] + v[1]) / 2, (v[2] + v[3]) / 2, 0.08);
      for (const sx of [v[0], v[1]]) flat(1, v[3] - v[2], edge, sx, (v[2] + v[3]) / 2, 0.1);
      const isl = new THREE.Group(); isl.position.set(A.x + A.flatX + 26, y, A.z - 120); scene.add(isl);
      box(22, 26, 70, lambert(0x8e959b), 0, 13, 0, isl); box(26, 6, 40, new THREE.MeshLambertMaterial({ color: 0x24445a, emissive: 0x0a1c26 }), 0, 29, 0, isl); box(1.2, 26, 1.2, hull, 0, 45, 8, isl); box(14, 1, 5, hull, 0, 52, 8, isl);
      statics.push({ obj: g, x: A.x, z: A.z, r: L2 + 200 }); statics.push({ obj: isl, x: isl.position.x, z: isl.position.z, r: 40 });
    } else {
    const tar = lambert(0x4a4c4d, off);
    flat(16, 1900, tar, -110, 0, 0.1);                           // Rollweg
    for (const z of [-930, 0, 930]) flat(110, 16, tar, -62, z, 0.1); // Verbindungen
    const ap = document.createElement('canvas'); ap.width = 300; ap.height = 840; // Vorfeld = Wartungsflaeche, gelb umrandet
    const ag = ap.getContext('2d'); ag.fillStyle = '#56585a'; ag.fillRect(0, 0, 300, 840);
    ag.strokeStyle = '#f2c230'; ag.lineWidth = 8; ag.setLineDash([36, 22]); ag.strokeRect(10, 10, 280, 820);
    ag.fillStyle = '#f2c230'; ag.font = 'bold 44px sans-serif'; ag.textAlign = 'center';
    for (const y of [170, 470, 770]) { ag.font = 'bold 44px sans-serif'; ag.fillText('SERVICE', 150, y); ag.font = 'bold 20px sans-serif'; ag.fillText('REPAIR · FUEL · AMMO', 150, y + 30); }
    const at = new THREE.CanvasTexture(ap); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 8;
    flat(150, 420, new THREE.MeshLambertMaterial(Object.assign({ map: at }, off)), -200, 150, 0.08);
    const wall = lambert(0x9aa0a3), dark = lambert(0x5d646b), red = lambert(0x9b4a3c);
    for (let i = 0; i < 3; i++) {                                 // Hallen mit Tonnendach
      const g = new THREE.Group(); g.position.set(A.x - 265, y, A.z + 20 + i * 95); scene.add(g);
      box(46, 9, 60, wall, 0, 4.5, 0, g);
      const rf = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 60, 14, 1, false, 0, Math.PI), dark);
      rf.rotation.set(Math.PI / 2, 0, Math.PI / 2); rf.scale.set(1, 1, 0.3); rf.position.y = 9; g.add(rf);
      box(0.6, 8, 40, dark, 23.2, 4, 0, g);
      statics.push({ obj: g, x: g.position.x, z: g.position.z, r: 30 });
    }
    const tw = new THREE.Group(); tw.position.set(A.x - 215, y, A.z - 130); scene.add(tw); // Kontrollturm
    box(9, 22, 9, wall, 0, 11, 0, tw); box(13, 4.5, 13, new THREE.MeshLambertMaterial({ color: 0x24445a, emissive: 0x0a1c26 }), 0, 24.2, 0, tw);
    box(14, 0.8, 14, dark, 0, 26.9, 0, tw); box(26, 6, 14, wall, 16, 3, 0, tw); box(27, 0.6, 15, red, 16, 6.3, 0, tw);
    statics.push({ obj: tw, x: tw.position.x, z: tw.position.z, r: 15 });
    for (let i = 0; i < 4; i++) {                                 // Tanklager am Platz
      const c = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 8, 14), lambert(0xd9d9d2)); c.position.set(A.x - 290 + (i % 2) * 20, y + 4, A.z - 260 - Math.floor(i / 2) * 20); scene.add(c);
      statics.push({ obj: c, x: c.position.x, z: c.position.z, r: 7 });
    }
    }
    strip(Te.ROAD, 9, 0.5, lambert(0x6d675c, off));
    { const ring = Te.RAIL.concat([Te.RAIL[0]]); // Bahnstrecke: Schotterbett und Gleis
      strip(ring, 6.5, 0.55, lambert(0x6b6257, off)); strip(ring, 2.2, 0.75, lambert(0x3b3a3a, off));
      const b = Te.SITES.find((q) => q.name === 'basis'); // Militaerbasis: Startbahn und Vorfeld
      strip([{ x: b.x - 300, z: b.z + 20 }, { x: b.x + 300, z: b.z + 20 }], 26, 0.5, lambert(0x3f4347, off)); strip([{ x: b.x - 170, z: b.z - 30 }, { x: b.x + 170, z: b.z - 30 }], 50, 0.45, lambert(0x595d5f, off)); }
    for (const town of Te.TOWNS) { // Strassenraster zwischen den Haeuserreihen
      const s = Te.SITES[town.site], w = (town.cols * town.gap) / 2, d = (town.rows * town.gap) / 2, mat = lambert(0x5a5a58, off);
      for (let c = 0; c <= town.cols; c++) { const x = s.x - w + c * town.gap; strip([{ x, z: s.z - d }, { x, z: s.z + d }], 7, 0.45, mat); }
      for (let r = 0; r <= town.rows; r++) { const z = s.z - d + r * town.gap; strip([{ x: s.x - w, z }, { x: s.x + w, z }], 7, 0.45, mat); }
    }
  }

  function buildTrees() {
    const list = Te.trees().list;
    // Tanne aus drei Stufen (ein Netz, damit es bei einem Zeichenaufruf bleibt)
    const tiers = [new THREE.ConeGeometry(5.3, 6.2, 7).translate(0, -3.4, 0), new THREE.ConeGeometry(4.1, 5.6, 7).translate(0, 0.4, 0), new THREE.ConeGeometry(2.8, 5.4, 7).translate(0, 4.0, 0)].map((q) => q.toNonIndexed());
    const fir = new THREE.BufferGeometry(); { let n = 0; for (const q of tiers) n += q.attributes.position.count; const pp = new Float32Array(n * 3), nn = new Float32Array(n * 3); let o = 0;
      for (const q of tiers) { pp.set(q.attributes.position.array, o * 3); nn.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; }
      fir.setAttribute('position', new THREE.BufferAttribute(pp, 3)); fir.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); }
    const crown = new THREE.InstancedMesh(fir, lambert(0xffffff), list.length); crown.castShadow = true;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.9, 4, 5), lambert(0x4a3a28), list.length);
    const d = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => {
      trunk.setColorAt(i, c.setHex(0xffffff)); t.crownCol = [0x2f5a26, 0x3d6a2c, 0x4a7430, 0x5b7f33, 0x35622a][i % 5];
      d.scale.setScalar(t.s); d.rotation.y = i;
      d.position.set(t.x, t.y + 9.5 * t.s, t.z); d.updateMatrix(); crown.setMatrixAt(i, d.matrix);
      crown.setColorAt(i, c.setHex(t.crownCol).offsetHSL(0, 0, (t.s - 1.1) * 0.1));
      d.position.set(t.x, t.y + 2 * t.s, t.z); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
    });
    scene.add(crown, trunk);
    trees = { list, crown, trunk, hurt: false };
  }
  // Baum i neu setzen: state 0 = gesund, 1 = versengt, 2 = umgeknickt und verkohlt, 3 = weg, 4 = vom Panzer umgefahren (liegt, bleibt gruen)
  function setTree(i, state, cx, cz) {
    const t = trees.list[i], d = new THREE.Object3D(), c = new THREE.Color();
    t.state = state;
    const y = Te.heightAt(t.x, t.z);
    if (state === 3) { d.scale.setScalar(0.0001); d.updateMatrix(); trees.crown.setMatrixAt(i, d.matrix); trees.trunk.setMatrixAt(i, d.matrix); return; }
    if (state === 5) { // vom Panzer zersplittert: nur ein Stumpf bleibt
      d.scale.setScalar(0.0001); d.updateMatrix(); trees.crown.setMatrixAt(i, d.matrix);
      d.scale.set(t.s * 1.1, t.s * 0.14, t.s * 1.1); d.position.set(t.x, y + 0.3 * t.s, t.z); d.updateMatrix(); trees.trunk.setMatrixAt(i, d.matrix); trees.trunk.setColorAt(i, c.setHex(0xc9a979)); return; }
    // umgeknickt: vom Explosionszentrum weg kippen
    const down = state === 2 || state === 4, away = down ? Math.atan2(t.x - cx, t.z - cz) : 0, tilt = state === 4 ? 1.48 : down ? 1.35 : 0;
    d.rotation.set(0, 0, 0); d.rotateY(away); d.rotateX(tilt); d.rotateY(i - away);
    d.scale.setScalar(t.s);
    const up = new THREE.Vector3(0, 1, 0).applyEuler(d.rotation);
    d.position.set(t.x + up.x * 9.5 * t.s, y + up.y * 9.5 * t.s, t.z + up.z * 9.5 * t.s);
    if (state === 2) d.scale.set(t.s * 0.45, t.s * 0.8, t.s * 0.45); // Krone verbrannt
    d.updateMatrix(); trees.crown.setMatrixAt(i, d.matrix);
    trees.crown.setColorAt(i, c.setHex(state === 0 || state === 4 ? t.crownCol : state === 1 ? 0x4a3a22 : 0x15120f));
    d.scale.setScalar(t.s); d.position.set(t.x + up.x * 2 * t.s, y + up.y * 2 * t.s, t.z + up.z * 2 * t.s); d.updateMatrix();
    trees.trunk.setMatrixAt(i, d.matrix); trees.trunk.setColorAt(i, c.setHex(state === 0 || state === 4 ? 0xffffff : 0x333333));
  }
  const treesDirty = () => { trees.crown.instanceMatrix.needsUpdate = trees.trunk.instanceMatrix.needsUpdate = true; trees.crown.instanceColor.needsUpdate = trees.trunk.instanceColor.needsUpdate = true; };
  function distSeg(x, z, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, t = M.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
  }

  // ---------- Modelle (eigene Entwuerfe aus Grundkoerpern) ----------
  let winTex = null;
  function windowTexture() { // Fensterraster fuer Hochhaeuser (jede Instanz eigene Wiederholung)
    if (!winTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      x.fillStyle = '#b9bfc4'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#2c4254';
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.fillRect(6 + i * 32, 8 + j * 32, 20, 16);
      winTex = new THREE.CanvasTexture(c); winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping; winTex.colorSpace = THREE.SRGBColorSpace;
    }
    return winTex.clone();
  }
  // Truemmerhaufen fuer zerstoerte Gebaeude: Groesse aus dem Zieltyp
  function rubbleModel(type, seed) {
    if (type === 'bruecke') { const g = new THREE.Group(), con = lambert(0x6f706c); // eingestuerztes Feld: Pfeilerstuempfe und ein abgeknicktes Fahrbahnstueck
      for (const sz of [-26, 26]) { const b = new THREE.Mesh(new THREE.BoxGeometry(8, 13, 5), con); b.position.set(0, -17, sz); g.add(b); }
      const d = new THREE.Mesh(new THREE.BoxGeometry(11, 1.6, 30), lambert(0x2b2a28)); d.position.set(1, -10, -30); d.rotation.x = 0.5; g.add(d); return g; }
    const g = new THREE.Group(), T = TF.World.TYPES[type], r = T.r, tall = type === 'hochhaus' ? 2.2 : type === 'kirche' ? 1.5 : 1;
    let s = seed * 7919 + 17; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const mats = [lambert(0x26231f), lambert(0x3b3631), lambert(0x57504a), lambert(0x1a1715)];
    const heap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * 0.45 * tall, 7), mats[1]); heap.position.y = r * 0.2 * tall; heap.scale.z = 0.8; g.add(heap);
    for (let i = 0; i < 14; i++) {
      const w = r * (0.15 + rnd() * 0.35), b = new THREE.Mesh(new THREE.BoxGeometry(w, w * (0.2 + rnd() * 0.5), w * (0.4 + rnd())), mats[i % 4]);
      const a = rnd() * 6.28, d = rnd() * r * 1.1; b.position.set(Math.cos(a) * d, w * 0.15 + rnd() * r * 0.25 * tall, Math.sin(a) * d);
      b.rotation.set(rnd() * 0.8, rnd() * 3, rnd() * 0.8); g.add(b);
    }
    for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) { // stehengebliebene Mauerreste
      const h = r * (0.4 + rnd() * 0.7) * tall, wall = new THREE.Mesh(new THREE.BoxGeometry(r * (0.5 + rnd() * 0.6), h, 0.6), mats[2]);
      const a = rnd() * 6.28; wall.position.set(Math.cos(a) * r * 0.7, h / 2, Math.sin(a) * r * 0.7); wall.rotation.y = a + 1.57; wall.rotation.z = (rnd() - 0.5) * 0.25; g.add(wall);
    }
    return g;
  }
  // ---------- Gegnerfahrzeuge: Fahrwerk, Wanne, Turm, Details ----------
  const cyl = (rt, rb, h, seg, mat, x, y, z, parent, rx, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; parent.add(m); return m; };
  const camo = (seed) => [0x56603a, 0x5e5a3c, 0x4f5a3e, 0x60603f][seed % 4];
  function tracks(g, len, wid, dk, wheel) { // Kettenlaufwerk links und rechts mit Laufrollen
    for (const sx of [-1, 1]) {
      box(0.7, 1.0, len, dk, sx * (wid / 2 - 0.35), 0.55, 0, g);
      const n = Math.round(len / 1.15);
      for (let i = 0; i < n; i++) cyl(0.42, 0.42, 0.25, 10, wheel, sx * (wid / 2 + 0.02), 0.5, -len / 2 + 0.6 + i * ((len - 1.2) / (n - 1)), g, 0, Math.PI / 2);
      box(0.12, 0.5, len * 0.92, lambert(0x3d4430), sx * (wid / 2 + 0.16), 1.15, 0, g); // Kettenschuerze
    }
  }
  function unitModel(type, seed, g) {
    const base = lambert(camo(seed)), dark = lambert(0x2a2e24), steel = lambert(0x3c3f3a), wheel = lambert(0x1c1d1a), glass = new THREE.MeshLambertMaterial({ color: 0x23323c, emissive: 0x0b1419 });
    const spot = lambert(0x3e4630);
    if (type === 'panzer') {
      tracks(g, 7.2, 3.8, dark, wheel);
      box(3.1, 0.9, 6.8, base, 0, 1.4, 0, g);
      const glacis = box(3.1, 0.2, 1.6, base, 0, 1.6, -3.6, g); glacis.rotation.x = 0.45;
      box(1.6, 0.25, 1.2, steel, 0, 1.92, 2.6, g); // Motorgitter
      for (const sx of [-0.7, 0.7]) cyl(0.12, 0.12, 0.5, 6, steel, sx, 1.7, 3.5, g, Math.PI / 2); // Auspuff
      const tur = new THREE.Group(); tur.position.set(0, 2.3, 0.2); g.add(tur);
      const tb = cyl(1.35, 1.6, 0.9, 7, base, 0, 0, 0, tur); tb.scale.z = 1.25;
      box(1.0, 0.6, 0.6, base, 0, 0.05, -1.95, tur); // Blende
      cyl(0.13, 0.15, 4.6, 8, dark, 0, 0.05, -4.3, tur, Math.PI / 2);
      cyl(0.2, 0.2, 0.5, 8, dark, 0, 0.05, -6.5, tur, Math.PI / 2); // Muendungsbremse
      cyl(0.32, 0.32, 0.25, 8, steel, 0.5, 0.55, 0.5, tur); // Kommandantenluke
      cyl(0.04, 0.04, 0.9, 5, dark, 0.5, 0.85, 0.1, tur, Math.PI / 2); // MG
      box(0.8, 0.35, 0.5, spot, -0.8, 0.5, 1.3, tur); // Staukasten
      const ant = cyl(0.015, 0.015, 2.2, 3, dark, -0.7, 1.5, 1.2, tur); ant.rotation.x = 0.15;
      box(1.9, 0.7, 1.1, base, 0, 0.0, 1.75, tur); box(2.0, 0.5, 0.5, spot, 0, 0.0, 2.45, tur); // Turmheck mit Staukorb
      for (const sx of [-1, 1]) { for (let k = 0; k < 3; k++) { const sm = cyl(0.09, 0.09, 0.4, 6, steel, sx * (1.25 + k * 0.05), 0.2 - k * 0.02, -0.9 + k * 0.28, tur, Math.PI / 2 - 0.5); sm.rotation.z = -sx * 0.5; } // Nebelwerfer
        box(0.14, 0.55, 6.9, spot, sx * 1.95, 1.15, 0, g); // Kettenschuerze
        for (let k = 0; k < 5; k++) box(0.16, 0.5, 0.04, dark, sx * 1.95, 1.15, -2.8 + k * 1.4, g); // Fugen der Schuerze
        box(0.3, 0.18, 0.06, lambert(0xfff1b0, { emissive: 0x6a5a20 }), sx * 1.1, 1.7, -3.9, g); // Scheinwerfer
        box(0.5, 0.3, 1.5, spot, sx * 1.3, 2.0, 1.2, g); } // Werkzeugkaesten auf den Kettenblechen
      cyl(0.19, 0.19, 0.7, 8, steel, 0, 0.05, -3.2, tur, Math.PI / 2); // Rauchabsauger am Rohr
      box(0.9, 0.04, 0.3, lambert(0xb8372a), 0, 0.46, -0.5, tur); // Erkennungsstreifen
    } else if (type === 'flak' || type === 'radarcar') {
      tracks(g, 6.6, 3.6, dark, wheel);
      box(2.9, 0.9, 6.2, base, 0, 1.4, 0, g);
      const glacis = box(2.9, 0.2, 1.4, base, 0, 1.6, -3.25, g); glacis.rotation.x = 0.45;
      if (type === 'flak') {
        const tur = new THREE.Group(); tur.position.set(0, 2.35, 0.3); g.add(tur);
        box(2.3, 1.1, 2.6, base, 0, 0, 0, tur);
        for (const sx of [-1.35, 1.35]) { // Zwillingskanonen seitlich am Turm, steil nach oben
          box(0.5, 0.6, 1.2, dark, sx, 0.1, -0.4, tur);
          cyl(0.09, 0.1, 3.4, 6, dark, sx, 1.05, -1.85, tur, Math.PI / 2 - 0.55);
        }
        const d = new THREE.Group(); d.name = 'dish'; d.position.set(0, 0.9, 1.0); tur.add(d); // Suchradar dreht sich
        cyl(0.08, 0.08, 0.6, 6, steel, 0, 0.3, 0, d);
        const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 6, 0, Math.PI * 2, 0, 0.9), lambert(0xc9cdc8, { side: THREE.DoubleSide })); dish.rotation.x = Math.PI / 2 - 0.3; dish.position.y = 0.8; d.add(dish);
        box(0.6, 0.6, 0.5, lambert(0xcfd3d0), 0, 0.15, -1.4, tur); // Feuerleitradar vorn
      } else { // Radarfahrzeug: Kabine, Generator und grosse drehende Antenne auf Mast
        box(2.6, 1.5, 2.6, base, 0, 2.6, 0.9, g); box(2.4, 1.1, 1.6, base, 0, 2.4, -2.0, g);
        box(1.8, 0.5, 0.05, glass, 0, 2.6, -2.81, g);
        box(1.0, 0.8, 1.2, steel, 0, 2.2, 2.7, g); // Generator
        cyl(0.18, 0.25, 2.2, 8, steel, 0, 4.4, 0.9, g); // Mast
        const d = new THREE.Group(); d.name = 'dish'; d.position.set(0, 5.5, 0.9); g.add(d);
        const panel = box(4.6, 1.6, 0.25, lambert(0xc9cdc8), 0, 0.4, 0, d); panel.rotation.x = -0.25;
        for (let i = -2; i <= 2; i++) box(0.08, 1.5, 0.05, lambert(0x8d918c), i * 0.9, 0.4, -0.17, d);
        box(0.5, 0.5, 0.8, steel, 0, -0.2, 0.35, d);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); lamp.position.set(0, 1.35, 0.1); d.add(lamp);
      }
    } else if (type === 'lkw') {
      box(2.3, 0.4, 7, dark, 0, 1.0, 0, g);
      for (const z of [-2.4, 1.0, 2.4]) for (const sx of [-1.15, 1.15]) cyl(0.55, 0.55, 0.45, 12, wheel, sx, 0.55, z, g, 0, Math.PI / 2);
      box(2.4, 1.7, 1.9, base, 0, 2.05, -2.45, g); box(2.2, 0.55, 0.05, glass, 0, 2.5, -3.41, g); // Fahrerhaus mit Scheibe
      box(2.3, 0.5, 0.8, base, 0, 1.45, -3.5, g); // Motorhaube
      for (const sx of [-0.85, 0.85]) box(0.35, 0.2, 0.05, lambert(0xfff1b0, { emissive: 0x6a5a20 }), sx, 1.45, -3.92, g); // Scheinwerfer
      const plane = lambert([0x6a6a4c, 0x5d6443, 0x6e6551][seed % 3]);
      box(2.5, 1.9, 4.4, plane, 0, 2.3, 1.2, g); // Plane
      for (let i = 0; i < 4; i++) box(2.55, 0.08, 0.08, dark, 0, 3.27, -0.8 + i * 1.35, g); // Spriegel
    } else if (type === 'heli') {
      const hb = lambert(0x4a5340), hd = lambert(0x343b2d);
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), hb); body.scale.set(1, 1, 2.1); g.add(body);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8), glass); gl.scale.set(0.85, 0.75, 1.15); gl.position.set(0, 0.35, -2.3); g.add(gl);
      const tail = cyl(0.3, 0.55, 6.5, 8, hb, 0, 0.55, 5.6, g, Math.PI / 2); tail.rotation.x = Math.PI / 2 - 0.06;
      box(0.15, 1.9, 1.1, hd, 0, 1.35, 8.6, g); box(2.4, 0.1, 0.8, hd, 0, 0.6, 7.8, g); // Seitenflosse, Hoehenleitwerk
      const tr = new THREE.Group(); tr.name = 'tailrotor'; tr.position.set(0.25, 1.4, 8.7); g.add(tr);
      box(0.05, 2.2, 0.22, dark, 0, 0, 0, tr); box(0.05, 0.22, 2.2, dark, 0, 0, 0, tr);
      cyl(0.35, 0.45, 0.9, 10, hd, 0, 1.9, 0, g); box(1.6, 0.5, 2.2, hb, 0, 1.55, 0.6, g); // Rotorkopf, Triebwerk
      const rot = new THREE.Group(); rot.position.y = 2.5; rot.name = 'rotor'; g.add(rot);
      for (let i = 0; i < 4; i++) { const bl = box(6.6, 0.06, 0.45, dark, 3.3, 0, 0, new THREE.Group()); const arm = new THREE.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(bl); rot.add(arm); }
      for (const sx of [-1, 1]) { // Stummelfluegel mit Raketenbehaeltern
        box(1.6, 0.12, 0.8, hd, sx * 2.1, -0.2, 0.2, g);
        cyl(0.28, 0.28, 1.4, 8, steel, sx * 2.6, -0.55, 0.1, g, Math.PI / 2);
      }
      box(0.1, 0.1, 3.6, dark, 1.3, -1.8, 0, g); box(0.1, 0.1, 3.6, dark, -1.3, -1.8, 0, g); // Kufen
      for (const z of [-1, 1]) for (const sx of [-1, 1]) { const s = box(0.08, 0.9, 0.08, dark, sx * 1.05, -1.35, z, g); s.rotation.z = sx * 0.4; }
      for (const sx of [-1, 1]) { cyl(0.2, 0.26, 0.9, 8, dark, sx * 0.75, 1.55, 1.9, g, Math.PI / 2 - 0.25); // Abgasrohre
        box(0.5, 0.4, 0.1, dark, sx * 0.45, 1.55, -0.52, g); // Lufteinlaeufe
        cyl(0.285, 0.285, 0.08, 8, lambert(0xb8372a), sx * 2.6, -0.55, -0.45, g, Math.PI / 2); // roter Ring am Raketenbehaelter
        box(0.04, 0.9, 0.04, hd, sx * 0.55, 0.65, -3.0, g).rotation.x = -0.75; } // Kanzelrahmen
      box(0.04, 0.05, 1.9, hd, 0, 1.2, -2.5, g).rotation.x = 0.35;
      cyl(0.16, 0.2, 0.9, 6, dark, 0, -1.25, -2.7, g, Math.PI / 2); cyl(0.05, 0.05, 1.3, 5, dark, 0, -1.25, -3.6, g, Math.PI / 2); // Kinnkanone
      box(0.16, 0.5, 0.9, lambert(0xb8372a), 0, 2.0, 8.6, g); // rote Leitwerksspitze
      cyl(0.5, 0.5, 0.06, 10, lambert(0xb8372a), 0, 0.55, 3.2, g, Math.PI / 2); // Rumpfring
    } else if (type === 'jet') { // Jagdflugzeug: schlanker Rumpf, Lufteinlaeufe, Deltafluegel, Doppelleitwerk, Nachbrenner
      const gy = lambert(0x7b8794), dg = lambert(0x4d5660);
      cyl(0.85, 0.7, 10.5, 10, gy, 0, 0, 0.3, g, Math.PI / 2);
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.6, 10), dg); n.rotation.x = -Math.PI / 2; n.position.z = -6.8; g.add(n);
      for (const sx of [-1, 1]) {
        box(0.8, 0.9, 3.6, gy, sx * 1.1, -0.15, -1.6, g); // Lufteinlauf
        box(0.7, 0.8, 0.1, dark, sx * 1.1, -0.15, -3.42, g);
        const wing = new THREE.Shape(); wing.moveTo(0, -1.8); wing.lineTo(4.6, 2.2); wing.lineTo(4.6, 3.0); wing.lineTo(0, 3.4); wing.closePath();
        const wm = new THREE.Mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.12, bevelEnabled: false }).rotateX(Math.PI / 2), gy); wm.scale.x = sx; wm.position.set(sx * 0.7, 0.05, 0.4); g.add(wm);
        const fin = box(0.12, 2.3, 1.7, dg, sx * 0.85, 1.3, 4.3, g); fin.rotation.z = sx * -0.25; fin.rotation.x = 0.3;
        box(2.0, 0.1, 1.3, gy, sx * 1.6, 0, 5.0, g); // Hoehenleitwerk
        cyl(0.45, 0.4, 0.8, 10, dark, sx * 0.5, 0, 5.6, g, Math.PI / 2); // Duese
        const ab = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), new THREE.MeshBasicMaterial({ color: 0xff8a3a })); ab.position.set(sx * 0.5, 0, 6.02); g.add(ab);
      }
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), glass); c.scale.set(0.75, 0.75, 2.2); c.position.set(0, 0.62, -3.3); g.add(c);
      const red = lambert(0xb8372a), wht = lambert(0xe8eae6);
      box(0.06, 0.06, 2.6, dg, 0, 1.12, -3.2, g); box(1.0, 0.5, 0.06, dg, 0, 0.75, -2.5, g); // Kanzelrahmen
      box(0.9, 0.5, 3.4, gy, 0, 0.6, 0.2, g); // Rumpfruecken
      cyl(0.05, 0.03, 1.6, 5, dark, 0, 0, -9.3, g, Math.PI / 2); // Staurohr
      for (const sx of [-1, 1]) {
        const tip = sx * 5.3; cyl(0.1, 0.1, 2.6, 6, wht, tip, 0.0, 3.1, g, Math.PI / 2); // Lenkwaffe an der Fluegelspitze
        const tn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 6), dark); tn.rotation.x = -Math.PI / 2; tn.position.set(tip, 0, 1.6); g.add(tn);
        box(0.5, 0.03, 0.4, wht, tip, 0, 4.2, g); box(0.03, 0.5, 0.4, wht, tip, 0, 4.2, g);
        cyl(0.22, 0.22, 2.2, 8, dg, sx * 2.6, -0.4, 1.6, g, Math.PI / 2); // Aussenlast unter dem Fluegel
        box(0.1, 0.3, 0.9, dg, sx * 2.6, -0.15, 1.6, g);
        const st = box(0.14, 0.5, 1.72, red, sx * 1.1, 2.2, 4.62, g); st.rotation.z = sx * -0.25; st.rotation.x = 0.3; // rote Leitwerksspitzen
        box(1.4, 0.03, 0.5, red, sx * 3.4, 0.12, 2.7, g).rotation.y = sx * -0.72; // Fluegelband
      }
    } else return false;
    return true;
  }
  // Zugteile (vorn -Z): Fahrgestell mit Raedern, darauf der Aufbau
  function railBase(g, len) {
    const dk = lambert(0x24262a), wh = lambert(0x15161a);
    box(2.9, 0.5, len, dk, 0, 1.15, 0, g);
    for (const z of [-len / 2 + 2.2, len / 2 - 2.2]) { box(2.3, 0.7, 3.2, dk, 0, 0.75, z, g); for (const sx of [-1, 1]) for (const dz of [-0.9, 0.9]) cyl(0.5, 0.5, 0.25, 10, wh, sx * 1.15, 0.5, z + dz, g, 0, Math.PI / 2); }
    box(0.5, 0.4, 0.9, dk, 0, 1.1, -len / 2 - 0.4, g); box(0.5, 0.4, 0.9, dk, 0, 1.1, len / 2 + 0.4, g); // Kupplungen
  }
  const RAILCARS = {
    lok: (g) => { const gr = lambert(0x2f4a3a), yl = lambert(0xd8b23a), dk = lambert(0x24262a);
      railBase(g, 13.5); box(2.7, 2.2, 8.2, gr, 0, 2.5, -2.3, g); box(2.9, 3.0, 3.6, gr, 0, 2.9, 3.6, g); box(3.0, 0.25, 3.8, dk, 0, 4.5, 3.6, g);
      box(2.75, 0.5, 0.3, yl, 0, 2.0, -6.5, g); box(2.75, 0.3, 8.3, yl, 0, 1.55, -2.3, g);
      box(2.4, 0.9, 0.1, new THREE.MeshLambertMaterial({ color: 0x23323c, emissive: 0x0b1419 }), 0, 3.6, 1.75, g);
      for (const z of [-4.6, -2.3, 0]) cyl(0.35, 0.45, 0.7, 8, dk, 0, 3.9, z, g); box(1.2, 0.4, 1.2, dk, 0, 3.7, -5.6, g); },
    waggon: (g, seed) => { railBase(g, 12.5);
      if (seed % 3 === 0) { const cr = lambert(0x7a6a4a); box(2.8, 0.25, 12, lambert(0x5a4a36), 0, 1.5, 0, g); for (const z of [-4, -1, 2.5]) box(2.2, 1.7, 2.4, cr, (z % 2) * 0.2, 2.5, z, g); box(2.4, 1.2, 2.2, lambert(0x4f5a3e), 0, 2.2, 4.8, g); } // Flachwagen mit Kisten
      else { const c = lambert([0x6e4332, 0x4d5560, 0x5b5a3a][seed % 3]); box(2.9, 2.7, 12, c, 0, 2.75, 0, g); box(3.0, 0.2, 12.2, lambert(0x2e3033), 0, 4.2, 0, g); box(0.1, 2.2, 2.6, lambert(0x2e3033), 1.47, 2.6, 0, g); box(0.1, 2.2, 2.6, lambert(0x2e3033), -1.47, 2.6, 0, g); } },
    flakwagen: (g) => { const ol = lambert(0x55603a), dk = lambert(0x24262a), sand = lambert(0x9a8c68);
      railBase(g, 12.5); box(2.9, 0.25, 12, lambert(0x4a4a40), 0, 1.5, 0, g);
      for (const z of [-5.2, 5.2]) box(2.8, 1.0, 1.0, sand, 0, 2.1, z, g); for (const sx of [-1, 1]) box(0.5, 1.0, 9.4, sand, sx * 1.2, 2.1, 0, g);
      const t = new THREE.Group(); t.name = 'dish'; t.position.set(0, 2.4, 0); g.add(t); box(1.8, 1.2, 2.0, ol, 0, 0.4, 0, t);
      for (const sx of [-0.45, 0.45]) { const b = cyl(0.09, 0.09, 3.4, 6, dk, sx, 1.7, -1.1, t, Math.PI / 2 - 0.9); b.name = 'barrel'; } },
    kanonenwagen: (g) => { const ol = lambert(0x4b5536), dk = lambert(0x24262a);
      railBase(g, 14); box(2.9, 0.9, 13.5, ol, 0, 1.9, 0, g); box(2.8, 1.9, 5, ol, 0, 3.3, 1.5, g); box(2.4, 0.5, 4.4, lambert(0x3d4430), 0, 4.5, 1.5, g);
      cyl(0.36, 0.42, 11.5, 10, dk, 0, 5.2, -5.2, g, Math.PI / 2 - 0.32); cyl(0.55, 0.55, 1.2, 10, dk, 0, 6.85, -10.3, g, Math.PI / 2 - 0.32);
      for (const sx of [-1, 1]) box(0.3, 1.4, 3, dk, sx * 1.5, 1.6, -4.5, g); },
  };
  function targetModel(type, seed) {
    seed = typeof seed === 'number' ? seed : parseInt(String(seed).replace(/\D/g, ''), 10) || 0; // eigene Flak heisst 'ally0': ohne Zahl waere die Tarnfarbe undefiniert (weiss)
    const g = new THREE.Group(), olive = lambert(0x55603a), dk = lambert(0x2e3326), grey = lambert(0x8d8f86), rf = lambert(0x5f4f43);
    if (RAILCARS[type]) RAILCARS[type](g, seed || 0);
    else if (unitModel(type === 'jagdpanzer' ? 'panzer' : type, (seed || 0) + (type === 'jagdpanzer' ? 1 : 0), g)) { /* Fahrzeuge und Luftfahrzeuge: eigene Modelle oben */ }
    else if (type === 'bruecke') { // Brueckenfeld: Fahrbahn, Gelaender, zwei Pfeiler bis unter die Wasserlinie (Laenge kommt als Massstab in z)
      const con = lambert(0x9a9c98), dk2 = lambert(0x3f4347);
      box(11, 1.6, 80, con, 0, -0.8, 0, g); box(8, 0.2, 80, dk2, 0, 0.1, 0, g);
      for (const sx of [-5.2, 5.2]) box(0.4, 1.3, 80, con, sx, 0.7, 0, g);
      for (const sz of [-26, 26]) box(8, 22, 5, con, 0, -12.5, sz, g);
    } else if (type === 'bahnhof') { // Bahnhof: Empfangsgebaeude mit Uhrturm, Bahnsteig mit Dach zum Gleis hin
      const st = lambert(0xc9b79a);
      box(10, 6, 26, st, 4, 3, 0, g); roof(11, 3, 27, lambert(0x7a3d33), 6, g).position.x = 4; box(4.5, 12, 4.5, st, 4, 6, -9, g); box(5.2, 0.6, 5.2, dk, 4, 12.3, -9, g);
      box(5, 0.9, 44, grey, -6, 0.45, 0, g); box(5.4, 0.3, 30, lambert(0x4f5559), -6, 4.4, 0, g); for (const z of [-13, 0, 13]) box(0.3, 4, 0.3, dk, -6, 2.4, z, g);
    } else if (type === 'hangar') { // Flugzeughalle: Tonnendach, grosses Tor nach Sueden
      box(30, 8, 34, lambert(0x7e8576), 0, 4, 0, g);
      const rf2 = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 34, 14, 1, false, 0, Math.PI), lambert(0x4c5446)); rf2.rotation.set(Math.PI / 2, 0, Math.PI / 2); rf2.scale.set(1, 1, 0.45); rf2.position.y = 8; g.add(rf2);
      box(22, 7, 0.5, dk, 0, 3.5, 17.2, g); box(30.6, 0.8, 0.6, lambert(0xd8b23a), 0, 7.4, 17.2, g);
    }
    else if (type === 'panzer') {
      box(3.6, 1.0, 7, dk, 0, 0.6, 0, g); box(3.2, 0.9, 6.4, olive, 0, 1.4, 0, g); box(2.4, 0.9, 2.8, olive, 0, 2.3, 0.3, g);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.6, 6), dk); b.rotation.x = Math.PI / 2; b.position.set(0, 2.35, -3.2); g.add(b);
    } else if (type === 'lkw') {
      box(2.5, 0.5, 7, dk, 0, 0.9, 0, g); box(2.4, 1.8, 2, olive, 0, 2, -2.4, g); box(2.5, 2.1, 4.4, lambert(0x6a6a4c), 0, 2.2, 1.2, g);
    } else if (type === 'flak') {
      box(3.4, 1.0, 6.4, dk, 0, 0.6, 0, g); box(3.0, 0.9, 5.8, olive, 0, 1.4, 0, g); box(2.2, 1.1, 2.4, olive, 0, 2.4, 0.2, g);
      for (const sx of [-0.5, 0.5]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 5), dk); b.rotation.x = Math.PI / 2 - 0.5; b.position.set(sx, 3.4, -1.4); g.add(b); }
      const d = box(1.8, 1.1, 0.25, lambert(0xcfd3d0), 0, 3.9, 1.2, g); d.name = 'dish';
    } else if (type === 'heli') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), lambert(0x4a5340)); body.scale.set(1, 1, 2.2); g.add(body);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), new THREE.MeshLambertMaterial({ color: 0x1d2f3a, emissive: 0x0b151b })); gl.scale.set(0.9, 0.8, 1.2); gl.position.set(0, 0.3, -2.2); g.add(gl);
      box(0.5, 0.5, 6.5, lambert(0x4a5340), 0, 0.5, 5.6, g); box(0.15, 1.8, 1.0, lambert(0x3a4232), 0, 1.3, 8.6, g);
      box(0.3, 1.0, 0.3, dk, 0, 2.0, 0, g);
      const rot = new THREE.Group(); rot.position.y = 2.55; rot.name = 'rotor'; g.add(rot);
      box(13, 0.06, 0.5, dk, 0, 0, 0, rot); box(0.5, 0.06, 13, dk, 0, 0, 0, rot);
      box(2.6, 0.12, 0.25, dk, 0, -1.9, -0.5, g); box(0.12, 0.12, 4, dk, 1.3, -1.9, 0, g); box(0.12, 0.12, 4, dk, -1.3, -1.9, 0, g);
    } else if (type === 'jet') { // einfaches Jagdflugzeug mit gepfeilten Fluegeln
      const gy = lambert(0x7b8794), dg = lambert(0x4d5660);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.5, 11, 8), gy); b.rotation.x = Math.PI / 2; g.add(b);
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3, 8), dg); n.rotation.x = -Math.PI / 2; n.position.z = -7; g.add(n);
      for (const sx of [-1, 1]) { const w = box(5, 0.15, 2.6, gy, sx * 2.8, 0, 1, g); w.rotation.y = sx * -0.5; const t = box(2.2, 0.12, 1.4, gy, sx * 1.4, 0.1, 5, g); t.rotation.y = sx * -0.4; }
      box(0.15, 2.2, 1.8, dg, 0, 1.2, 4.8, g);
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshLambertMaterial({ color: 0x1d2f3a, emissive: 0x0b151b })); c.scale.set(0.8, 0.8, 2); c.position.set(0, 0.6, -3); g.add(c);
    } else if (type === 'wohnhaus') {
      const walls = [0xd9cdb4, 0xc9b79a, 0xe3dccb, 0xbfa98a, 0xd2c1a8][seed % 5], roofs = [0x9b4a3c, 0x7a3d33, 0x5f4f43][seed % 3];
      box(9, 5, 11, lambert(walls), 0, 2.5, 0, g); roof(10, 3.2, 12, lambert(roofs), 5, g);
      box(1.4, 2.2, 0.2, dk, 0, 1.1, -5.6, g);
    } else if (type === 'hochhaus') {
      const h = 24 + (seed % 4) * 6, m = new THREE.MeshLambertMaterial({ map: windowTexture(), color: [0xffffff, 0xdfe6ea, 0xe9e2d2][seed % 3] });
      m.map.repeat.set(3, h / 6);
      box(14, h, 14, m, 0, h / 2, 0, g); box(15, 0.8, 15, dk, 0, h + 0.4, 0, g); box(4, 3, 4, grey, 2, h + 2, -2, g);
    } else if (type === 'kirche') {
      const st = lambert(0xcfc8b8);
      box(9, 8, 20, st, 0, 4, 2, g); roof(10, 4.5, 21, lambert(0x5f4f43), 8, g).position.z = -8.5;
      box(6, 20, 6, st, 0, 10, -10, g);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(4.4, 11, 4), lambert(0x3f5a52)); sp.position.set(0, 25.5, -10); sp.rotation.y = Math.PI / 4; g.add(sp);
    } else if (type === 'halle') {
      box(18, 8, 30, grey, 0, 4, 0, g); const r = roof(19, 3.5, 31, rf, 8, g); r.material = lambert(0x4f5559); box(7, 6, 0.4, dk, 0, 3, -15.1, g);
    } else if (type === 'tanklager') {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 8, 16), lambert(0xd6d4c8)); c.position.y = 4; g.add(c);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 0.8, 16), lambert(0xa63c2e)); t.position.y = 6.2; g.add(t);
    } else if (type === 'baracke') {
      box(8, 3.4, 18, lambert(0xb4a98c), 0, 1.7, 0, g); roof(9, 2.2, 19, rf, 3.4, g);
    } else if (type === 'radar') {
      box(4, 3, 4, grey, 0, 1.5, 0, g); box(0.8, 9, 0.8, dk, 0, 7.5, 0, g);
      const d = box(7, 3.4, 0.4, lambert(0xcfd3d0), 0, 12.5, 0, g); d.name = 'dish';
    }
    return g;
  }

  const WING_BEND = (x) => Math.max(0, Math.abs(x) - 1.3) ** 2 * 0.0055; // Fluegel steigt nach aussen sanft an (geschwungen)
  // Fiktives Erdkampfflugzeug: gerader Fluegel, zwei Triebwerke am Heck, doppeltes Seitenleitwerk
  // Wrack nach dem Absturz: Rumpf zerbrochen, Fluegel und Leitwerk abgerissen, Truemmer entlang der
  // Flugrichtung verstreut, verbrannter Boden. Im Wasser nur treibende Teile und ein Oelfleck.
  function wreckModel(ac, seed) {
    const g = new THREE.Group(), Te2 = TF.Terrain, water = Te2.isWater(ac.pos.x, ac.pos.z);
    let s = seed * 9301 + 49297; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const burnt = lambert(0x2b2a27), grey = lambert(0x58625c), metal = lambert(0x8d9590), soot = lambert(0x161513);
    const f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), yaw = Math.atan2(-f.x, -f.z);
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    // along = Meter in Flugrichtung, side = Meter quer dazu; Hoehe folgt dem Gelaende
    const put = (mesh, along, side, lift, rx, ry, rz) => {
      const x = ac.pos.x - sa * along + ca * side, z = ac.pos.z - ca * along - sa * side;
      const y = water ? Te2.SEA + lift * 0.3 : Te2.heightAt(x, z) + lift;
      mesh.position.set(x, y, z); mesh.rotation.set(rx || 0, yaw + (ry || 0), rz || 0, 'YXZ'); g.add(mesh); return mesh;
    };
    const cyl = (r1, r2, len, mat) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 10).rotateX(Math.PI / 2), mat);
    const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const fins = () => { const t = new THREE.Group(); const st = box(5.6, 0.18, 1.7, grey); t.add(st);
      for (const x of [-2.7, 2.7]) { const v = box(0.18, 3, 1.9, x < 0 ? burnt : grey); v.position.set(x, 1.3, 0.1); t.add(v); } return t; };
    if (water) {
      put(box(3.5, 0.3, 1.6, grey), 0, 1, 0.2, 0, 0.6, 0.08);
      put(fins(), 14, -4, 0.4, 0.3, 1.2, 0.6);
      for (let i = 0; i < 10; i++) put(box(0.4 + r() * 1.2, 0.15, 0.3 + r(), r() > 0.5 ? grey : metal), r() * 40, (r() - 0.5) * 20, 0.1, 0, r() * 6, 0);
      const slick = new THREE.Mesh(new THREE.CircleGeometry(26, 28), new THREE.MeshBasicMaterial({ color: 0x1a1d1c, transparent: true, opacity: 0.55, depthWrite: false }));
      slick.rotation.x = -Math.PI / 2; slick.position.set(ac.pos.x, Te2.SEA + 0.15, ac.pos.z); slick.scale.set(1, 1.8, 1); g.add(slick);
      return g;
    }
    // Brandflaeche und Schleifspur
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0x14120f, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    scorch.rotation.x = -Math.PI / 2; scorch.scale.set(13, 24, 1); put(scorch, 10, 0, 0.25, -Math.PI / 2, 0, 0);
    // Rumpf in zwei Teilen, Nase abgerissen
    put(cyl(0.95, 0.85, 6.5, burnt), 6, 0.4, 0.7, 0.06, 0.25, 0.5);
    put(cyl(0.85, 0.7, 4.5, grey), 1, -0.6, 0.65, -0.05, -0.35, -0.3);
    put(cyl(0.25, 0.9, 3, soot), 17, 2.5, 0.55, 0.2, 1.1, 0.9);
    // Triebwerk, losgerissen
    put(cyl(0.65, 0.65, 2.8, soot), 4, 4.5, 0.6, 0.1, 0.9, 0);
    put(cyl(0.65, 0.55, 2.6, burnt), -3, -5, 0.6, 0, -0.5, 0.4);
    // Fluegel: links noch am Mittelteil, rechts abgebrochen und verdreht
    put(box(6.5, 0.28, 2.3, burnt), 5, -4, 0.35, 0.05, 0.08, -0.12);
    const wr = put(box(5, 0.28, 2.1, grey), 12, 8, 0.6, 0.4, 0.7, 0.35);
    const edge = box(0.5, 0.2, 2, soot); edge.position.set(2.4, 0.1, 0); wr.add(edge); // verkohlte Bruchkante
    // Leitwerk liegt hinten, schief
    put(fins(), -4, 1.5, 0.3, 0.12, 0.3, 0.35);
    // Fahrwerksrad, Trümmer, Blechteile
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 12).rotateZ(Math.PI / 2), soot);
    put(wheel, 22, -3, 0.5, 0, 0.5, 0.3);
    for (let i = 0; i < 22; i++) {
      const sz = 0.3 + r() * 1.3;
      put(box(sz, 0.12 + r() * 0.3, sz * (0.4 + r()), r() < 0.45 ? burnt : r() < 0.7 ? grey : metal), r() * 36 - 6, (r() - 0.5) * (8 + r() * 14), 0.12, r() * 0.6, r() * 6, r() * 0.6);
    }
    return g;
  }

  // Tarnanstrich mit Blechstoessen und Nieten als Textur (einmal erzeugt, je Bauteil mit eigener Wiederholung)
  let skinTex = null;
  function skinTexture(rx, ry) {
    if (!skinTex) {
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
      x.fillStyle = '#6d7973'; x.fillRect(0, 0, 512, 512);
      let sd = 5; const r = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
      for (let i = 0; i < 26; i++) { // weiche Tarnflecken in zwei Grautoenen
        x.fillStyle = i % 2 ? 'rgba(84,96,90,.55)' : 'rgba(128,140,132,.45)';
        x.beginPath(); x.ellipse(r() * 512, r() * 512, 30 + r() * 70, 20 + r() * 50, r() * 3, 0, 6.3); x.fill();
      }
      x.strokeStyle = 'rgba(30,36,34,.35)'; x.lineWidth = 1.2; // Blechstoesse
      for (let p = 0; p <= 512; p += 64) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 512); x.stroke(); }
      for (let p = 0; p <= 512; p += 96) { x.beginPath(); x.moveTo(0, p); x.lineTo(512, p); x.stroke(); }
      x.fillStyle = 'rgba(25,30,28,.35)'; // Nietreihen
      for (let p = 0; p < 512; p += 64) for (let q = 4; q < 512; q += 8) { x.fillRect(p + 3, q, 1.2, 1.2); x.fillRect(q, (Math.floor(q / 96) * 96 + 4) % 512, 1.2, 1.2); }
      const img = x.getImageData(0, 0, 512, 512), d = img.data; // feines Rauschen
      for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 12; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      x.putImageData(img, 0, 0);
      skinTex = new THREE.CanvasTexture(c); skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping; skinTex.colorSpace = THREE.SRGBColorSpace; skinTex.anisotropy = 4;
    }
    const t = skinTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t;
  }
  // Seitenleitwerk mit Kennung (erfunden) auf eigener Textur
  function finTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
    x.drawImage(skinTexture(1, 1).image, 0, 0, 256, 256);
    x.fillStyle = '#20262a'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.fillText('TF 07', 128, 150);
    x.fillStyle = '#e0b040'; x.fillRect(40, 62, 176, 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // Kampfhubschrauber, eigener Entwurf: schlanker Rumpf mit Tandemkanzel, Stummelfluegel, Rotor mit fuenf Blaettern
  function heliBody(g, phong, add, lathe) {
    const hull = phong({ color: 0xa9b884, shininess: 28, map: skinTexture(2, 1) }), belly = phong({ color: 0xb9c2b4, shininess: 20 });
    const dark = phong({ color: 0x2b3236, shininess: 30 }), mark = phong({ color: 0xe8862a, shininess: 20 }), tip = phong({ color: 0xf2c230, shininess: 20 }), metal = phong({ color: 0x8d969a, shininess: 70, specular: 0x777777 });
    const glass = new THREE.MeshPhongMaterial({ color: 0x2c6488, specular: 0xd8f0ff, shininess: 140, transparent: true, opacity: 0.82 });
    const fus = add(lathe([[0.001, -6.2], [0.3, -6.0], [0.62, -5.3], [0.82, -4.0], [0.9, -2.0], [0.9, 0.8], [0.7, 2.6], [0.38, 4.2], [0.26, 8.6], [0.001, 8.9]], 22), hull);
    fus.scale.set(0.82, 1.15, 1);
    const keel = add(new THREE.BoxGeometry(1.2, 0.4, 7.4), belly, 0, -0.95, -0.9); keel.scale.set(1, 1, 1);
    const can = add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.62, -3.6); can.scale.set(0.62, 0.7, 2.1); // Tandemkanzel
    add(new THREE.BoxGeometry(0.05, 0.62, 0.08), dark, 0, 1.0, -3.4);
    for (const z of [-4.6, -3.4, -2.3]) { const fr = add(new THREE.TorusGeometry(0.6, 0.035, 5, 14, Math.PI), dark, 0, 0.62, z); fr.scale.set(1.04, 1.18, 1); } // Kanzelrahmen
    add(new THREE.SphereGeometry(0.3, 12, 8), metal, 0, -0.25, -6.05);                                  // Sensorkugel in der Nase
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.03, 0.42, 1.7), mark, sx * 0.745, 0.15, 1.3); add(new THREE.BoxGeometry(0.03, 0.42, 0.45), belly, sx * 0.745, 0.15, 2.5); } // Seitenstreifen
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 14).rotateX(Math.PI / 2), mark, 0, 0.1, 7.2);         // Heckring
    add(new THREE.BoxGeometry(1.5, 0.8, 3.2), hull, 0, 1.25, 0.6);                                     // Triebwerksbuckel
    for (const sx of [-1, 1]) { add(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14).rotateX(Math.PI / 2), dark, sx * 0.62, 1.25, -1.05);  // Einlaeufe
      add(new THREE.CylinderGeometry(0.22, 0.3, 0.6, 12).rotateZ(sx * 1.2), dark, sx * 0.95, 1.4, 2.2); }   // Auspuff seitlich nach oben
    const wing = add(new THREE.BoxGeometry(7.6, 0.16, 1.5), hull, 0, -0.42, -0.6); wing.rotation.z = 0; // Stummelfluegel
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.5, 1.3), dark, sx * 3.3, -0.3, -0.6);
    // Kanone im Drehturm unter der Nase
    add(new THREE.SphereGeometry(0.34, 12, 8), dark, 0, -1.05, -4.6); add(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 8).rotateX(Math.PI / 2), metal, 0, -1.08, -5.4);
    // Heck: Leitwerk mit Hoehenflosse, Heckrotor links
    add(new THREE.BoxGeometry(0.1, 1.5, 0.9), hull, 0, 0.85, 8.35).rotation.x = -0.3; // Seitenflosse
    add(new THREE.BoxGeometry(2.4, 0.08, 0.7), hull, 0, 0.15, 7.7);
    const tr = new THREE.Group(); tr.position.set(-0.22, 1.25, 8.5); g.add(tr); g.userData.tailRotor = tr;
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.18), dark); b.rotation.x = (k * Math.PI) / 4; tr.add(b); }
    // Hauptrotor: Mast, Kopf, fuenf Blaetter (dreht sich), dazu eine schwache Rotorscheibe fuer schnellen Lauf
    add(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 10), metal, 0, 2.05, 0);
    const rot = new THREE.Group(); rot.position.set(0, 2.55, 0); g.add(rot); g.userData.rotor = rot;
    rot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), dark));
    for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 6.9).translate(0, 0, -3.55), dark); b.rotation.y = (k * 2 * Math.PI) / 5; rot.add(b);
      const tp = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.7).translate(0, 0, -6.7), tip); tp.rotation.y = b.rotation.y; rot.add(tp); } // gelbe Blattspitzen
    const disc = new THREE.Mesh(new THREE.CircleGeometry(7.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1e20, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    disc.position.y = 2.56; g.add(disc); g.userData.disc = disc;
    // Kufen
    for (const sx of [-1, 1]) { add(new THREE.CylinderGeometry(0.07, 0.07, 5.4, 8).rotateX(Math.PI / 2), dark, sx * 1.15, -1.75, -0.8);
      for (const z of [-2.2, 0.6]) { const st = add(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), dark, sx * 0.95, -1.35, z); st.rotation.z = sx * 0.45; } }
    // Kennung: weisser Streifen am Heck (eigene Markierung)
    add(new THREE.BoxGeometry(0.62, 0.62, 0.3), belly, 0, 0.12, 5.6);
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group() });
  }

  // Sternenjaeger, eigener Entwurf: Nadelrumpf, vorwaerts gepfeilte Flaechen mit zwei grossen Triebwerksgondeln,
  // Rueckenflosse, Laserrohre an den Fluegelspitzen; dunkles Blaugrau mit tuerkisen Linien
  function starBody(g, phong, add, lathe) {
    const hull = phong({ color: 0x4a5563, shininess: 60, specular: 0x556677 }), dark = phong({ color: 0x1b2026, shininess: 40 });
    const wingSide = phong({ color: 0x55606e, shininess: 60, specular: 0x556677, side: THREE.DoubleSide });
    const trim = new THREE.MeshBasicMaterial({ color: 0x38e0d0 }), metal = phong({ color: 0xa8b2bc, shininess: 90, specular: 0x888888 });
    const glass = new THREE.MeshPhongMaterial({ color: 0x102030, specular: 0xd0f0ff, shininess: 130, transparent: true, opacity: 0.9 });
    const fus = add(lathe([[0.001, -9.5], [0.18, -9.0], [0.45, -7.2], [0.72, -4.5], [0.9, -1.5], [0.95, 1.5], [0.8, 4.0], [0.55, 5.6], [0.001, 5.9]], 20), hull);
    fus.scale.set(1.1, 0.8, 1);
    const can = add(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.45, -3.6); can.scale.set(0.55, 0.6, 1.8);
    for (const sx of [-1, 1]) {
      // vorwaerts gepfeilte Flaeche (Wurzel hinten, Spitze vorn)
      const w = new THREE.Shape(); w.moveTo(0, 2.6); w.lineTo(0, -0.4); w.lineTo(sx * 6.4, -2.4); w.lineTo(sx * 6.6, -1.2); w.closePath();
      const wg = new THREE.ExtrudeGeometry(w, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.08, bevelSegments: 2 }).rotateX(Math.PI / 2);
      add(wg, wingSide, 0, 0.12, 0);
      add(new THREE.BoxGeometry(5.6, 0.03, 0.08), trim, sx * 3.4, 0.12, 0.3).rotation.y = sx * 0.33; // Leuchtlinie
      // Triebwerksgondel mit blauer Duese
      const nac = add(lathe([[0.001, -2.6], [0.5, -2.3], [0.62, -1.2], [0.62, 1.8], [0.5, 2.4]], 16), hull, sx * 2.7, -0.05, 0.9);
      add(new THREE.CircleGeometry(0.45, 16).translate(0, 0, 0).rotateY(0), new THREE.MeshBasicMaterial({ color: 0x66ccff }), sx * 2.7, -0.05, 3.32);
      add(new THREE.RingGeometry(0.45, 0.52, 16), dark, sx * 2.7, -0.05, 3.31);
      nac.userData = {};
      // Laserrohr an der Fluegelspitze
      add(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 8).rotateX(Math.PI / 2), metal, sx * 6.5, 0.05, -3.4);
      add(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 8).rotateX(Math.PI / 2), dark, sx * 6.5, 0.05, -1.6);
    }
    const fin = new THREE.Shape(); fin.moveTo(-1.6, 0); fin.lineTo(1.2, 0); fin.lineTo(1.5, 2.0); fin.lineTo(0.4, 2.0); fin.closePath();
    add(new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.05, 0.5, 3.6), hull);
    add(new THREE.BoxGeometry(0.06, 0.04, 2.4), trim, 0, 0.82, -1.2);
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group() });
  }

  // Kampfpanzer des Spielers: flache, kantige Wanne, breiter Turm mit schraegen Seiten, langes Rohr; Sandfarbe
  // Sternenfrachter, eigener Entwurf (18 m): flacher, achteckiger Tragrumpf mit Kanzel vorn in der Mitte, zwei
  // Frachtgondeln an den Seiten, Geschuetzkuppel oben, drei Duesen am Heck, Zwillingskanonen unter dem Bug.
  function freighterBody(g, phong, add, lathe) {
    const hull = phong({ color: 0xb9bcb4, shininess: 35, map: skinTexture(0.12, 0.12) }), plate = phong({ color: 0x8d9189, shininess: 30 }), dark = phong({ color: 0x24282b, shininess: 30 });
    const rust = phong({ color: 0xb5532a, shininess: 30 }), metal = phong({ color: 0x9aa2a8, shininess: 80, specular: 0x888888 });
    const glass = new THREE.MeshPhongMaterial({ color: 0x102634, specular: 0xd0f0ff, shininess: 130, transparent: true, opacity: 0.9 });
    const s = new THREE.Shape(); [[-2, -9.5], [2, -9.5], [5, -5], [6.2, 1.5], [4.8, 8], [-4.8, 8], [-6.2, 1.5], [-5, -5]].forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.5, bevelSegments: 2 }).rotateX(Math.PI / 2), hull, 0, 0.55, 0); // Tragrumpf
    const top = new THREE.Shape(); [[-1.6, -7.5], [1.6, -7.5], [3.2, -3], [3.6, 5], [-3.6, 5], [-3.2, -3]].forEach(([x, z], i) => (i ? top.lineTo(x, z) : top.moveTo(x, z))); top.closePath();
    add(new THREE.ExtrudeGeometry(top, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.3, bevelSegments: 1 }).rotateX(Math.PI / 2), plate, 0, 1.4, 0); // Aufbau
    const can = add(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 1.15, -6.4); can.scale.set(1.1, 0.8, 1.9);    // Kanzel
    for (const sx of [-1, 1]) {
      add(lathe([[0.001, -4.6], [0.7, -4.0], [0.95, -2.5], [0.95, 3.2], [0.7, 4.2], [0.001, 4.4]], 14), plate, sx * 6.7, -0.1, 1.2);              // Frachtgondel
      add(new THREE.BoxGeometry(1.2, 0.3, 2.2), dark, sx * 5.9, 0.0, 1.2);
      add(new THREE.BoxGeometry(0.5, 0.06, 6.5), rust, sx * 4.4, 0.93, -1.0).rotation.y = sx * -0.22;                                               // Streifen
      add(new THREE.CylinderGeometry(0.11, 0.11, 3.4, 8).rotateX(Math.PI / 2), metal, sx * 1.0, -0.6, -8.4); add(new THREE.BoxGeometry(0.5, 0.4, 1.6), dark, sx * 1.0, -0.55, -7.0); // Zwillingskanonen
      add(new THREE.BoxGeometry(0.25, 1.5, 0.25), dark, sx * 3.4, -1.55, 4.5); add(new THREE.BoxGeometry(0.6, 0.14, 2.4), dark, sx * 3.4, -2.3, 4.5);  // Landekufen hinten
      add(new THREE.BoxGeometry(0.14, 0.9, 2.6), plate, sx * 3.0, 1.9, 6.2).rotation.z = sx * -0.35;                                                // Heckflossen
    }
    add(new THREE.BoxGeometry(0.25, 1.5, 0.25), dark, 0, -1.55, -5.5); add(new THREE.BoxGeometry(0.6, 0.14, 2.0), dark, 0, -2.3, -5.5);            // Bugkufe
    add(new THREE.SphereGeometry(0.9, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plate, 0, 1.9, 1.0);                                                  // Geschuetzkuppel
    for (const x of [-0.25, 0.25]) add(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8).rotateX(Math.PI / 2), metal, x, 2.4, -0.2);
    for (const x of [-2.6, 0, 2.6]) { add(new THREE.CylinderGeometry(0.75, 0.9, 1.2, 16).rotateX(Math.PI / 2), dark, x, 0.1, 8.5);                 // Duesen
      add(new THREE.CircleGeometry(0.68, 16), new THREE.MeshBasicMaterial({ color: 0xffb060 }), x, 0.1, 9.12); }
    add(new THREE.BoxGeometry(0.08, 1.8, 0.08), metal, 2.2, 2.6, 3.4); add(new THREE.BoxGeometry(2.4, 0.06, 1.6), dark, 0, 1.93, 3.6);              // Mast, Wartungsluke
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group() });
  }

  // Raketenbus, eigener Entwurf: kantiger Reisebus (11 m) in Creme mit tuerkisem Band, Fensterreihe, Stummelfluegel mit
  // Endscheiben, drei Raketenduesen am Heck, Dachtraeger mit Gepaeck und Antennenschuessel. Ursprung 1,9 m ueber Grund.
  function busBody(g, phong) {
    const cream = phong({ color: 0xe6dcc0, shininess: 30 }), teal = phong({ color: 0x2f8f8a, shininess: 40 }), dark = phong({ color: 0x1d2124, shininess: 20 });
    const metal = phong({ color: 0x9aa2a8, shininess: 70, specular: 0x777777 }), glass = phong({ color: 0x16303f, shininess: 120, specular: 0xbfe6ff });
    const B = (w, h, d, m, x, y, z, rx) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g.add(o); return o; };
    const C = (r0, r1, len, m, x, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 14).rotateX(Math.PI / 2), m); o.position.set(x, y, z); g.add(o); return o; };
    B(2.6, 2.5, 10.2, cream, 0, 0.25, 0.2); B(2.4, 0.3, 9.6, cream, 0, 1.6, 0.3);                // Aufbau und gewoelbtes Dach
    B(2.64, 0.5, 10.24, teal, 0, -0.35, 0.2); B(2.64, 0.12, 10.24, teal, 0, 0.2, 0.2);            // Zierbaender
    B(2.5, 1.5, 1.0, cream, 0, -0.25, -5.3, -0.25); B(2.3, 1.0, 0.1, glass, 0, 0.75, -5.05, -0.3); // Bug mit schraeger Frontscheibe
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 6; k++) B(0.06, 0.75, 1.15, glass, sx * 1.3, 0.85, -3.4 + k * 1.45);   // Fensterreihe
      B(0.06, 1.7, 0.85, teal, sx * 1.3, -0.1, -4.1);                                             // Tuer
      B(4.0, 0.22, 2.4, cream, sx * 3.2, -0.5, 0.6); B(4.0, 0.06, 0.5, teal, sx * 3.2, -0.38, -0.35); // Stummelfluegel
      B(0.12, 1.1, 2.0, teal, sx * 5.2, -0.2, 0.8);                                               // Endscheibe
      B(0.14, 1.3, 1.6, teal, sx * 1.0, 2.3, 4.3, -0.35);                                         // Leitwerk auf dem Dach
      for (const z of [-3.6, 3.3]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16).rotateZ(Math.PI / 2), dark); w.position.set(sx * 1.15, -1.4, z); g.add(w);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 10).rotateZ(Math.PI / 2), metal); hub.position.copy(w.position); g.add(hub); }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); lamp.position.set(sx * 0.95, -0.55, -5.82); g.add(lamp);
      B(0.3, 0.16, 0.06, new THREE.MeshBasicMaterial({ color: 0xff3020 }), sx * 1.0, -0.2, 5.31);  // Ruecklicht
    }
    B(1.7, 0.2, 0.3, metal, 0, -0.95, -5.75); C(0.07, 0.07, 1.6, metal, 0, -0.6, -6.3); B(0.3, 0.3, 0.6, dark, 0, -0.6, -5.7); // Stossstange, Bordwaffe
    for (const x of [-0.85, 0, 0.85]) { C(0.36, 0.3, 0.9, metal, x, x ? 0.0 : 0.75, 5.6); C(0.4, 0.44, 0.5, dark, x, x ? 0.0 : 0.75, 6.1); // Raketenduesen
      const gl = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14), new THREE.MeshBasicMaterial({ color: 0x8fd8ff })); gl.position.set(x, x ? 0.0 : 0.75, 6.2); g.add(gl); }
    B(1.5, 0.08, 3.2, metal, 0, 1.82, -0.9); B(0.9, 0.4, 1.1, teal, 0.1, 2.06, -1.6); B(0.7, 0.3, 0.8, dark, -0.2, 2.01, -0.4); // Dachtraeger mit Gepaeck
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), metal); dish.rotation.x = Math.PI - 0.5; dish.position.set(0, 2.45, 1.6); g.add(dish);
    B(0.06, 0.6, 0.06, metal, 0, 2.05, 1.6);
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group() });
  }

  // Motorrad, eigener Entwurf: bullige Maschine mit Verkleidung, Hauptwaffe unter dem Scheinwerfer, Traeger links, rechts
  // und hinten, Fahrer in Orange. Ursprung 0,62 m ueber Grund, Bug nach -z.
  function bikeBody(g, phong) {
    const paint = phong({ color: 0x5d6b52, shininess: 40 }), dark = phong({ color: 0x1b1e21, shininess: 20 }), metal = phong({ color: 0x8b9398, shininess: 70, specular: 0x777777 });
    const orange = phong({ color: 0xd8662a, shininess: 50 }), suit = phong({ color: 0x2d3338, shininess: 12 }), glass = phong({ color: 0x4f8fb5, shininess: 90, transparent: true, opacity: 0.7 });
    const B = (w, h, d, m, x, y, z, rx, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; (p || g).add(o); return o; };
    const C = (r, len, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10).rotateX(Math.PI / 2), m); o.position.set(x, y, z); (p || g).add(o); return o; };
    const wheels = [-1.05, 0.95].map((z, i) => {
      const w = new THREE.Group(); w.position.set(0, -0.22, z); g.add(w);
      w.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, i ? 0.12 : 0.1, 8, 20).rotateY(Math.PI / 2), dark));
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14).rotateZ(Math.PI / 2), metal));
      for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.05), dark); sp.rotation.x = (k * Math.PI) / 3; w.add(sp); } // Speichen: man sieht das Rad drehen
      return w;
    });
    B(0.36, 0.42, 0.72, dark, 0, -0.12, 0.02); B(0.42, 0.2, 0.36, metal, 0, -0.2, -0.1);        // Motorblock mit Zylindern
    B(0.4, 0.26, 0.74, paint, 0, 0.24, -0.22, 0.08); B(0.08, 0.27, 0.6, orange, 0, 0.25, -0.22, 0.08); // Tank mit Streifen
    B(0.5, 0.42, 0.5, paint, 0, 0.2, -0.82, -0.35); B(0.52, 0.06, 0.3, orange, 0, 0.02, -0.92, -0.35); // Bugverkleidung
    B(0.4, 0.34, 0.04, glass, 0, 0.52, -0.86, -0.75);                                              // Scheibe
    B(0.84, 0.045, 0.045, dark, 0, 0.44, -0.68); B(0.1, 0.07, 0.07, dark, -0.4, 0.44, -0.68); B(0.1, 0.07, 0.07, dark, 0.4, 0.44, -0.68); // Lenker
    for (const sx of [-0.15, 0.15]) { B(0.05, 0.7, 0.06, metal, sx, 0.08, -0.93, 0.42); B(0.05, 0.05, 0.9, metal, sx, -0.2, 0.55); C(0.055, 0.9, metal, sx * 1.5, -0.1, 0.62); } // Gabel, Schwinge, Auspuff
    B(0.2, 0.05, 0.5, orange, 0, 0.2, -1.05, -0.2);                                                // Schutzblech
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); lamp.position.set(0, 0.26, -1.09); g.add(lamp);
    B(0.16, 0.14, 0.5, dark, 0, 0.06, -1.0); C(0.045, 0.95, metal, 0, 0.06, -1.5);                // Hauptwaffe unter dem Scheinwerfer
    B(0.3, 0.1, 0.72, dark, 0, 0.32, 0.38); B(0.28, 0.18, 0.5, paint, 0, 0.36, 0.86, 0.15); B(0.3, 0.04, 0.5, metal, 0, 0.5, 1.02); // Sitz, Heck, Heckträger
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); tail.position.set(0, 0.36, 1.13); g.add(tail);
    for (const sx of [-1, 1]) { B(0.42, 0.04, 0.4, metal, sx * 0.42, 0.14, 0.5); B(0.04, 0.2, 0.04, metal, sx * 0.62, 0.05, 0.5); } // Seitentraeger
    // Fahrer: geduckt, Haende am Lenker
    B(0.38, 0.58, 0.26, suit, 0, 0.72, 0.14, -0.6); B(0.4, 0.14, 0.28, orange, 0, 0.9, 0.0, -0.6);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), orange); helm.position.set(0, 1.06, -0.22); g.add(helm);
    B(0.26, 0.09, 0.1, dark, 0, 1.06, -0.36);                                                      // Visier
    for (const sx of [-1, 1]) { B(0.1, 0.1, 0.58, suit, sx * 0.3, 0.68, -0.4, 0.55); B(0.13, 0.13, 0.5, suit, sx * 0.21, 0.3, 0.14, -0.25); B(0.11, 0.45, 0.11, suit, sx * 0.23, 0.02, 0.3, 0.3); B(0.12, 0.08, 0.26, dark, sx * 0.23, -0.22, 0.32); }
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group(), wheels, wheelR: 0.4, pivot: 0.62 });
  }

  function tubBody(g, phong) { // Kampfbadewanne (eigener Entwurf): Emaillewanne auf vier Raedern, Fahrer mit Badekappe, Quietscheente vorn
    const enamel = phong({ color: 0xf2f0ea, shininess: 90, specular: 0x999999 }), inner = phong({ color: 0xe3e6e4, shininess: 60, side: THREE.BackSide });
    const chrome = phong({ color: 0xc9d1d6, shininess: 120, specular: 0xbbbbbb }), gold = phong({ color: 0xc9a043, shininess: 80, specular: 0x886622 });
    const dark = phong({ color: 0x1b1e21, shininess: 20 }), skin = phong({ color: 0xe2a882, shininess: 20 }), cap = phong({ color: 0xf06fa0, shininess: 50 });
    const water = phong({ color: 0x5fb6d9, shininess: 110, transparent: true, opacity: 0.85 }), foam = phong({ color: 0xffffff, shininess: 30 });
    const duck = phong({ color: 0xffd23a, shininess: 60 }), beak = phong({ color: 0xff8a1e, shininess: 40 });
    const B = (w, h, d, m, x, y, z, rx, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; (p || g).add(o); return o; };
    const S = (r, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); g.add(o); return o; };
    // Wanne: ovaler Mantel (unten schmaler), Boden, gerollter Rand
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.86, 0.56, 32, 1, true), enamel); wall.scale.set(0.5, 1, 1.02); wall.position.y = 0.02; g.add(wall);
    const inWall = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.8, 0.5, 32, 1, true), inner); inWall.scale.set(0.5, 1, 1.02); inWall.position.y = 0.05; g.add(inWall);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.86, 32).rotateX(-Math.PI / 2), enamel); floor.scale.set(0.5, 1, 1.02); floor.position.y = -0.26; floor.rotation.y = 0; g.add(floor);
    const under = floor.clone(); under.rotation.x = Math.PI; under.position.y = -0.255; g.add(under);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.965, 0.045, 8, 40).rotateX(Math.PI / 2), enamel); rim.scale.set(0.5, 1, 1.02); rim.position.y = 0.3; g.add(rim);
    const surf = new THREE.Mesh(new THREE.CircleGeometry(0.92, 32).rotateX(-Math.PI / 2), water); surf.scale.set(0.5, 1, 1.02); surf.position.y = 0.16; g.add(surf); // Badewasser
    for (const [x, z, r] of [[-0.25, -0.55, 0.09], [0.2, -0.62, 0.07], [0.28, 0.3, 0.08], [-0.3, 0.42, 0.1], [0.05, 0.62, 0.07], [-0.12, -0.75, 0.06]]) S(r, foam, x, 0.17, z, 1, 0.45, 1); // Schaum
    // Klauenfuesse als Radtraeger, darunter vier Raeder
    const wheels = [];
    for (const [x, z] of [[-0.36, -0.68], [0.36, -0.68], [-0.36, 0.68], [0.36, 0.68]]) {
      B(0.1, 0.22, 0.12, gold, x, -0.32, z); S(0.07, gold, x, -0.42, z, 1.2, 0.7, 1.5);
      const w = new THREE.Group(); w.position.set(x * 1.18, -0.33, z); g.add(w);
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16).rotateZ(Math.PI / 2), dark));
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.13, 12).rotateZ(Math.PI / 2), chrome));
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.3, 0.05), gold); w.add(sp); // Speiche: man sieht das Rad drehen
      wheels.push(w);
    }
    // Armatur hinten: Wasserhahn, Griffe und eine Brausestange
    B(0.08, 0.2, 0.08, chrome, 0, 0.4, 0.95); const spout = B(0.06, 0.06, 0.2, chrome, 0, 0.48, 0.87); spout.rotation.x = 0.2;
    for (const sx of [-1, 1]) { B(0.04, 0.1, 0.04, chrome, sx * 0.13, 0.39, 0.95); S(0.04, sx < 0 ? phong({ color: 0xd84a3a }) : phong({ color: 0x3a7ad8 }), sx * 0.13, 0.45, 0.95); }
    B(0.035, 0.75, 0.035, chrome, 0.32, 0.62, 0.92); B(0.035, 0.035, 0.22, chrome, 0.32, 0.99, 0.83);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.05, 14), chrome); head.position.set(0.32, 0.96, 0.73); g.add(head);
    // Fahrer: sitzt im Wasser, Badekappe, Taucherbrille, Haende am Rand
    S(0.2, skin, 0, 0.3, 0.25, 1.15, 1, 0.8); S(0.15, skin, 0, 0.62, 0.18);
    S(0.155, cap, 0, 0.68, 0.18, 1, 0.75, 1); for (const [x, y, z] of [[-0.09, 0.76, 0.12], [0.1, 0.74, 0.24], [0, 0.79, 0.24]]) S(0.03, foam, x, y, z);
    B(0.24, 0.06, 0.05, dark, 0, 0.63, 0.04); for (const sx of [-1, 1]) S(0.045, phong({ color: 0x6fd0ff, shininess: 100 }), sx * 0.06, 0.63, 0.02, 1, 1, 0.5);
    for (const sx of [-1, 1]) { const arm = B(0.08, 0.08, 0.4, skin, sx * 0.24, 0.3, -0.02); arm.rotation.y = sx * 0.35; S(0.055, skin, sx * 0.4, 0.33, -0.2); }
    // Quietscheente auf dem vorderen Rand, Hauptwaffe darunter, seitliche Traeger
    S(0.11, duck, 0, 0.4, -0.9, 1, 0.85, 1.2); S(0.075, duck, 0, 0.53, -0.97); B(0.06, 0.03, 0.08, beak, 0, 0.52, -1.06);
    for (const sx of [-1, 1]) S(0.014, dark, sx * 0.035, 0.56, -1.03);
    B(0.16, 0.14, 0.36, dark, 0, -0.05, -0.95); const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 10).rotateX(Math.PI / 2), chrome); barrel.position.set(0, -0.05, -1.3); g.add(barrel);
    for (const sx of [-1, 1]) { B(0.3, 0.04, 0.36, chrome, sx * 0.6, 0.2, 0.2); B(0.04, 0.14, 0.04, chrome, sx * 0.74, 0.14, 0.2); } // Seitentraeger
    B(0.36, 0.04, 0.3, chrome, 0, 0.34, 1.12); // Hecktraeger fuer den Booster
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group(), wheels, wheelR: 0.22, pivot: 0.55 });
  }

  function roadsterBody(g, phong) { // Klapperkiste (eigener Entwurf): kanariengelbes Cabrio der 1930er, Fahrer: grimmiger Opa mit Fliegerbrille
    const paint = phong({ color: 0xf2c230, shininess: 70, specular: 0x666644 }), mint = phong({ color: 0x5cc7a4, shininess: 50 }), dark = phong({ color: 0x1b1e21, shininess: 20 });
    const chrome = phong({ color: 0xc9d1d6, shininess: 120, specular: 0xbbbbbb }), leather = phong({ color: 0x7a3e22, shininess: 25 }), cream = phong({ color: 0xf3ead2, shininess: 30 });
    const skin = phong({ color: 0xe0b08f, shininess: 15 }), coat = phong({ color: 0x5a5f4a, shininess: 10 }), scarf = phong({ color: 0xc23b6a, shininess: 20 }), white = phong({ color: 0xf2f2f2, shininess: 20 });
    const B = (w, h, d, m, x, y, z, rx, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; (p || g).add(o); return o; };
    const S = (r, m, x, y, z, sx, sy, sz, p) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); (p || g).add(o); return o; };
    const C = (r1, r2, len, m, x, y, z, rot, p) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 14), m); o.position.set(x, y, z); if (rot) o.rotation.set(rot[0], rot[1], rot[2]); (p || g).add(o); return o; };
    const body = new THREE.Group(); g.add(body); // springt beim Fahren (userData.bounce)
    // Raeder mit Speichen; runde Kotfluegel darueber, Trittbretter dazwischen
    const wheels = [];
    for (const [x, z] of [[-0.7, -1.05], [0.7, -1.05], [-0.7, 1.05], [0.7, 1.05]]) {
      const w = new THREE.Group(); w.position.set(x, -0.24, z); g.add(w);
      w.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 8, 22).rotateY(Math.PI / 2), dark));
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10).rotateZ(Math.PI / 2), mint));
      for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.03), cream); sp.rotation.x = (k * Math.PI) / 4; w.add(sp); }
      wheels.push(w);
      const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.26, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), paint); fender.material.side = THREE.DoubleSide;
      fender.position.set(x, -0.2, z); fender.rotation.x = z < 0 ? -0.2 : 0.2; body.add(fender);
    }
    for (const sx of [-1, 1]) B(0.26, 0.04, 1.3, dark, sx * 0.72, -0.34, 0, 0, body); // Trittbretter
    // Wanne, Motorhaube mit Kuehler, Rundung hinten
    B(1.1, 0.5, 2.4, paint, 0, 0.0, 0.25, 0, body);
    B(0.84, 0.44, 1.15, paint, 0, 0.06, -1.3, 0, body); B(0.14, 0.04, 1.1, mint, 0, 0.29, -1.3, 0, body); // Haube mit Mittelstreifen
    for (let k = 0; k < 4; k++) B(0.02, 0.2, 0.5, dark, -0.43, 0.06, -1.55 + k * 0.17 + 0.3, 0, body), B(0.02, 0.2, 0.5, dark, 0.43, 0.06, -1.55 + k * 0.17 + 0.3, 0, body);
    B(0.7, 0.56, 0.08, chrome, 0, 0.05, -1.9, 0, body); for (let k = -3; k <= 3; k++) B(0.03, 0.48, 0.03, dark, k * 0.085, 0.05, -1.95, 0, body); // Kuehlergrill
    S(0.07, chrome, 0, 0.42, -1.86, 1, 1, 1, body); // Kuehlerfigur: eine kleine Kugel
    S(0.55, paint, 0, 0.0, 1.38, 1.0, 0.48, 0.5, body); // runder Heckbuckel
    for (const sx of [-1, 1]) { S(0.12, chrome, sx * 0.55, 0.26, -1.78, 1, 1, 0.8, body); S(0.08, phong({ color: 0xfff0b0, shininess: 100, emissive: 0x554420 }), sx * 0.55, 0.26, -1.86, 1, 1, 0.4, body); } // Scheinwerfer
    B(1.12, 0.08, 0.1, chrome, 0, -0.18, -1.98, 0, body); B(1.12, 0.08, 0.1, chrome, 0, -0.18, 1.88, 0, body); // Stossstangen
    B(0.9, 0.34, 0.04, phong({ color: 0x9fd0e8, shininess: 100, transparent: true, opacity: 0.55 }), 0, 0.46, -0.6, -0.25, body); B(0.94, 0.04, 0.06, chrome, 0, 0.64, -0.64, 0, body); // Windschutzscheibe
    // Sitzbank, Lenkrad, Hupe mit Gummiball, Ersatzrad hinten
    B(0.92, 0.18, 0.5, leather, 0, 0.28, 0.35, 0, body); B(0.92, 0.42, 0.14, leather, 0, 0.48, 0.62, -0.15, body);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 18), dark); wheel.position.set(-0.22, 0.54, -0.28); wheel.rotation.x = -0.5; body.add(wheel);
    C(0.02, 0.02, 0.4, dark, -0.22, 0.42, -0.4, [0.9, 0, 0], body);
    C(0.02, 0.07, 0.3, chrome, 0.47, 0.42, -0.55, [0, 0, -1.3], body); S(0.06, phong({ color: 0xd03030, shininess: 40 }), 0.33, 0.45, -0.55, 1, 1, 1, body); // Hupe
    const spare = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.07, 8, 20), dark); spare.position.set(0, 0.25, 1.92); body.add(spare);
    B(0.5, 0.04, 0.32, chrome, 0, 0.56, 1.55, 0, body); // Gepaecktraeger fuer den Booster
    C(0.05, 0.05, 0.4, chrome, 0.4, -0.25, 1.95, [Math.PI / 2, 0, 0], body); // Auspuff
    // Fahrer: grimmiger Opa, Mantel, Fliegerbrille auf der Kappe, Schnurrbart, langer Schal
    B(0.5, 0.42, 0.34, coat, -0.22, 0.62, 0.3, 0, body); S(0.15, skin, -0.22, 0.96, 0.22, 1, 1.05, 1, body);
    S(0.155, leather, -0.22, 1.03, 0.24, 1, 0.7, 1.05, body); B(0.3, 0.03, 0.16, leather, -0.22, 0.98, 0.08, 0, body);
    for (const sx of [-1, 1]) S(0.05, phong({ color: 0x7fd8ff, shininess: 110 }), -0.22 + sx * 0.065, 1.08, 0.1, 1, 1, 0.5, body);
    B(0.2, 0.025, 0.02, dark, -0.22, 1.08, 0.1, 0, body);
    B(0.16, 0.04, 0.04, white, -0.22, 0.91, 0.08, 0, body); S(0.035, skin, -0.22, 0.95, 0.06, 1, 1, 1, body); // Schnurrbart, Nase
    B(0.06, 0.03, 0.02, dark, -0.27, 1.0, 0.08, 0.4, body); B(0.06, 0.03, 0.02, dark, -0.17, 1.0, 0.08, -0.4, body); // grimmige Brauen
    B(0.36, 0.1, 0.2, scarf, -0.22, 0.83, 0.25, 0, body);
    const tail = B(0.1, 0.04, 0.6, scarf, -0.2, 0.86, 0.6, 0, body); g.userData.scarf = tail; // flattert im Fahrtwind
    for (const sx of [-1, 1]) B(0.08, 0.08, 0.4, coat, -0.22 + sx * 0.17, 0.6, -0.08, 0.6, body);
    // Hauptwaffe im Kuehlergrill, Traeger auf den Trittbrettern
    B(0.14, 0.12, 0.3, dark, 0, -0.1, -1.95, 0, body); C(0.04, 0.04, 0.5, chrome, 0, -0.1, -2.2, [Math.PI / 2, 0, 0], body);
    for (const sx of [-1, 1]) B(0.04, 0.16, 0.04, chrome, sx * 0.8, -0.24, 0.2, 0, body);
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group(), wheels, wheelR: 0.38, pivot: 0.62, bounce: body });
  }

  function boothBody(g, phong) { // Fliegende Telefonzelle (eigener Entwurf im klassischen englischen Stil): rote Zelle mit Sprossenfenstern und gewoelbtem Dach auf vier Duesen, drinnen ein Buerofahrer am Hoerer
    const red = phong({ color: 0xc8191e, shininess: 70, specular: 0x553333 }), steel = phong({ color: 0x4a4f55, shininess: 60, specular: 0x555555 }), dark = phong({ color: 0x1b1e21, shininess: 20 });
    const glass = phong({ color: 0xd8ecf2, shininess: 120, transparent: true, opacity: 0.3, depthWrite: false }), chrome = phong({ color: 0xc9d1d6, shininess: 120, specular: 0xbbbbbb });
    const skin = phong({ color: 0xd9a27e, shininess: 15 }), shirt = phong({ color: 0xf4f4ee, shininess: 15 }), tie = phong({ color: 0x2a6ad0, shininess: 30 }), suit = phong({ color: 0x3a3f46, shininess: 15 });
    const B = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
    const S = (r, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); g.add(o); return o; };
    // Sockel mit vier Duesen, darunter das Duesenleuchten
    B(1.24, 0.2, 1.24, steel, 0, -0.18, 0);
    const glow = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85 });
    const nozzles = [];
    for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.18, 14), dark); n.position.set(x, -0.36, z); g.add(n);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 12).rotateX(Math.PI).translate(0, -0.25, 0), glow); f.position.set(x, -0.45, z); g.add(f); nozzles.push(f);
    }
    // Rote Zelle: Bodenplatte, vier kraeftige Eckpfosten, Fenster mit vielen kleinen Scheiben (drei breit, acht hoch), Rueckwand geschlossen
    B(1.22, 0.14, 1.22, red, 0, 0.0, 0);
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) B(0.14, 2.3, 0.14, red, x, 1.15, z);
    const pane = (w, d, x, z, vert) => { // eine Seite: Rahmen unten und oben, Glas, Sprossen
      B(w, 0.28, d, red, x, 0.2, z); B(w, 0.16, d, red, x, 1.98, z); B(vert ? 0.02 : w * 0.92, 1.62, vert ? d * 0.92 : 0.02, glass, x, 1.15, z);
      for (let k = 1; k < 3; k++) { const o = -0.46 + k * 0.307; B(vert ? 0.05 : 0.035, 1.62, vert ? 0.035 : 0.05, red, x + (vert ? 0 : o), 1.15, z + (vert ? o : 0)); }
      for (let k = 1; k < 8; k++) B(vert ? 0.05 : w, 0.03, vert ? d : 0.05, red, x, 0.34 + k * 0.2, z);
    };
    pane(0.96, 0.05, 0, -0.55, false); pane(0.05, 0.96, -0.55, 0, true); pane(0.05, 0.96, 0.55, 0, true);
    B(0.96, 2.0, 0.06, red, 0, 1.1, 0.55);
    // Kopf: Schildkasten mit TELEPHONE auf allen vier Seiten, darueber ein gestuftes, gewoelbtes Dach
    const sign = document.createElement('canvas'); sign.width = 256; sign.height = 48; { const c = sign.getContext('2d'); c.fillStyle = '#16181b'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#f6f2e4'; c.font = 'bold 30px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TELEPHONE', 128, 26); }
    const signMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sign) });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.2, 1.06), [red, red, red, red, signMat, signMat]); box.position.set(0, 2.18, 0); g.add(box);
    { const bs = box.clone(); bs.rotation.y = Math.PI / 2; bs.scale.set(0.999, 0.999, 0.999); g.add(bs); } // Schild von allen vier Seiten lesbar
    B(1.3, 0.08, 1.3, red, 0, 2.32, 0); B(1.18, 0.06, 1.18, red, 0, 2.39, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), red); dome.scale.set(0.76, 0.22, 0.76); dome.position.y = 2.41; g.add(dome);
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) S(0.07, red, x, 2.36, z, 1, 0.8, 1); // Eckknaeufe
    // Telefon an der Rueckwand, Hoerer mit Kabel beim Fahrer
    B(0.32, 0.46, 0.12, steel, 0, 1.25, 0.47); B(0.2, 0.12, 0.02, phong({ color: 0x9fe08a, emissive: 0x204010 }), 0, 1.38, 0.405); B(0.2, 0.18, 0.02, dark, 0, 1.15, 0.405);
    // Fahrer: Bueroangestellter mit Krawatte und Brille, telefoniert, die andere Hand am Steuerknopf
    B(0.42, 0.62, 0.28, suit, 0, 0.98, 0.05); B(0.16, 0.5, 0.02, shirt, 0, 1.06, -0.09); B(0.06, 0.4, 0.02, tie, 0, 1.0, -0.1);
    for (const sx of [-1, 1]) B(0.15, 0.7, 0.18, suit, sx * 0.11, 0.36, 0.05);
    S(0.15, skin, 0, 1.46, 0.02, 1, 1.1, 1); S(0.155, dark, 0, 1.53, 0.05, 1, 0.6, 1);
    for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 14), dark); l.position.set(sx * 0.055, 1.47, -0.13); g.add(l); }
    B(0.24, 0.07, 0.07, suit, 0.2, 1.3, 0.0).rotation.z = 0.9; B(0.06, 0.2, 0.06, dark, 0.16, 1.44, -0.02); // Arm, Hoerer am Ohr
    B(0.24, 0.07, 0.07, suit, -0.2, 1.0, -0.12); S(0.05, phong({ color: 0xd03030, shininess: 50 }), -0.28, 0.98, -0.25); // Hand am roten Knopf
    // Hauptwaffe unter dem Sockel vorn, Seitentraeger, Dachtraeger fuer den Booster
    B(0.18, 0.14, 0.3, dark, 0, -0.32, -0.55); const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 10).rotateX(Math.PI / 2), chrome); barrel.position.set(0, -0.32, -0.9); g.add(barrel);
    for (const sx of [-1, 1]) B(0.2, 0.05, 0.3, steel, sx * 0.72, 0.78, 0);
    B(0.5, 0.04, 0.32, steel, 0, 2.6, 0.1);
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group(), jets: nozzles });
  }

  function trikeBody(g, phong) { // Kampfdreirad (eigener Entwurf): uebergrosses Kinderdreirad, grosses Vorderrad mit Pedalen, zwei kleine Hinterraeder, erwachsener Fahrer mit Helm
    const blue = phong({ color: 0x2f7fd8, shininess: 70, specular: 0x555577 }), white = phong({ color: 0xf2f2ee, shininess: 40 }), dark = phong({ color: 0x1b1e21, shininess: 20 });
    const chrome = phong({ color: 0xc9d1d6, shininess: 120, specular: 0xbbbbbb }), red = phong({ color: 0xd8382e, shininess: 50 }), yellow = phong({ color: 0xffc62e, shininess: 60 });
    const skin = phong({ color: 0xe0ac88, shininess: 15 }), shirt = phong({ color: 0x45a35a, shininess: 15 }), jeans = phong({ color: 0x3b4f78, shininess: 10 });
    const B = (w, h, d, m, x, y, z, rx, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; (p || g).add(o); return o; };
    const S = (r, m, x, y, z, sx, sy, sz, p) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); (p || g).add(o); return o; };
    const wheel = (r, x, y, z) => { const w = new THREE.Group(); w.position.set(x, y, z); g.add(w);
      w.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 22).rotateY(Math.PI / 2), white));
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.25, 0.08, 12).rotateZ(Math.PI / 2), red));
      for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, r * 1.8, 0.03), chrome); sp.rotation.x = (k * Math.PI) / 3; w.add(sp); }
      return w; };
    const front = wheel(0.42, 0, -0.08, -0.75), wheels = [front, wheel(0.24, -0.42, -0.26, 0.55), wheel(0.24, 0.42, -0.26, 0.55)];
    // Rahmen: Gabel zum Vorderrad, Rohr zum Sitz, Hinterachse mit Trittbrett
    for (const sx of [-1, 1]) B(0.04, 0.7, 0.05, blue, sx * 0.09, 0.22, -0.7, 0.2);
    B(0.08, 0.08, 1.2, blue, 0, 0.12, -0.1, -0.25); B(0.95, 0.06, 0.08, blue, 0, -0.26, 0.55); B(0.5, 0.04, 0.32, white, 0, -0.12, 0.62); // Hinterachse, Trittbrett
    for (const sx of [-1, 1]) { const ped = B(0.14, 0.04, 0.08, dark, sx * 0.2, -0.08, -0.75); ped.rotation.z = 0; B(0.06, 0.04, 0.04, chrome, sx * 0.12, -0.08, -0.75); } // Pedale
    B(0.34, 0.08, 0.36, red, 0, 0.32, 0.2); // Sattel
    B(0.06, 0.45, 0.06, blue, 0, 0.6, -0.62, 0.15); B(0.7, 0.05, 0.05, chrome, 0, 0.82, -0.56); // Lenkerstange, Lenker
    for (const sx of [-1, 1]) { B(0.1, 0.07, 0.07, white, sx * 0.36, 0.82, -0.56); for (let k = 0; k < 3; k++) { const st = B(0.02, 0.18, 0.01, [red, yellow, blue][k], sx * (0.4 + k * 0.012), 0.73, -0.56 + (k - 1) * 0.02); st.rotation.x = 0.3; } } // Griffe mit Baendern
    S(0.05, yellow, 0.2, 0.86, -0.56); // Klingel
    // Fahrer: Erwachsener mit gelbem Helm und Knieschonern, Knie hoch, Haende am Lenker
    B(0.38, 0.5, 0.26, shirt, 0, 0.62, 0.14, -0.25); S(0.14, skin, 0, 1.02, 0.02);
    S(0.15, yellow, 0, 1.08, 0.03, 1, 0.75, 1.1); B(0.22, 0.05, 0.03, dark, 0, 1.02, -0.1);
    for (const sx of [-1, 1]) {
      B(0.13, 0.13, 0.42, jeans, sx * 0.13, 0.42, -0.05, -0.55); B(0.12, 0.38, 0.12, jeans, sx * 0.17, 0.16, -0.36, 0.45); // Oberschenkel hoch, Unterschenkel zum Pedal
      S(0.08, red, sx * 0.15, 0.55, -0.24); B(0.12, 0.08, 0.2, dark, sx * 0.19, -0.04, -0.52); // Knieschoner, Schuhe
      B(0.08, 0.08, 0.5, shirt, sx * 0.25, 0.78, -0.25, 0.35); S(0.05, skin, sx * 0.33, 0.82, -0.53); // Arme, Haende
    }
    // Hauptwaffe am Lenker, Booster hinten auf dem Trittbrett
    B(0.12, 0.12, 0.3, dark, 0, 0.66, -0.75); const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 10).rotateX(Math.PI / 2), chrome); bar.position.set(0, 0.66, -1.08); g.add(bar);
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group(), wheels, wheelR: 0.3, pivot: 0.5 });
  }

  function tankBody(g, phong) {
    const sand = phong({ color: 0xa89a72, shininess: 12, map: skinTexture(1.4, 1) }), dark = phong({ color: 0x2a2a24, shininess: 8 });
    const metal = phong({ color: 0x6d6a5e, shininess: 40 });
    const B = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (p || g).add(o); return o; };
    // Wanne liegt 1,5 m ueber Grund (ac.pos); Ketten mit Laufrollen und Schuerzen
    for (const sx of [-1, 1]) {
      B(0.75, 1.0, 7.6, dark, sx * 1.55, -0.95, 0);
      for (let k = 0; k < 7; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.4, 12).rotateZ(Math.PI / 2), metal); w.position.set(sx * 1.55, -1.08, -2.9 + k * 0.97); g.add(w); }
      B(0.12, 0.8, 7.0, sand, sx * 1.95, -0.55, -0.2);
    }
    B(3.3, 0.85, 7.4, sand, 0, -0.2, 0);                                      // Wanne
    const glacis = B(3.3, 0.12, 1.9, sand, 0, 0.0, -4.1); glacis.rotation.x = -0.32; // schraege Bugplatte
    B(3.0, 0.5, 1.6, sand, 0, 0.05, 3.3);                                     // Motorraum
    for (let k = 0; k < 4; k++) B(2.6, 0.04, 0.12, dark, 0, 0.32, 2.7 + k * 0.35);
    const tur = new THREE.Group(); tur.position.set(0, 0.62, 0.4); g.add(tur); g.userData.turret = tur;
    const ts = new THREE.Shape(); ts.moveTo(-1.6, 1.6); ts.lineTo(1.6, 1.6); ts.lineTo(1.75, -0.6); ts.lineTo(1.0, -2.4); ts.lineTo(-1.0, -2.4); ts.lineTo(-1.75, -0.6); ts.closePath();
    const tg = new THREE.ExtrudeGeometry(ts, { depth: 0.85, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, 0.85, 0);
    tur.add(new THREE.Mesh(tg, sand));
    B(2.9, 0.5, 1.1, sand, 0, 0.42, 2.1, tur);                                // Turmstaukorb hinten
    B(0.55, 0.35, 0.55, dark, 0.7, 1.0, 0.2, tur); B(0.55, 0.3, 0.6, dark, -0.8, 1.0, -0.3, tur); // Luken, Visier
    const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6).rotateX(Math.PI / 2), metal); mg.position.set(0.7, 1.3, -0.3); tur.add(mg);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.2, 4), dark); ant.position.set(-1.2, 1.9, 1.8); tur.add(ant);
    const gun = new THREE.Group(); gun.position.set(0, 0.45, -2.3); tur.add(gun); g.userData.gun = gun;  // Rohr hebt und senkt sich
    B(0.8, 0.6, 0.6, sand, 0, 0, -0.1, gun);                                   // Blende
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.6, 12).rotateX(Math.PI / 2), metal); bar.position.z = -3.1; gun.add(bar);
    const ev = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 12).rotateX(Math.PI / 2), metal); ev.position.z = -2.4; gun.add(ev); // Rauchabsauger
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group() });
  }

  // Schwerer Doppelrohr-Panzer, eigener Entwurf: breite flache Wanne mit je einer breiten Kette und Schuerzen, flacher
  // sechseckiger Turm mit zwei Rohren nebeneinander, Schiefergrau mit orangen Warnstreifen; Raketenwerfer an Auslegern links und rechts
  function heavyBody(g, phong) {
    const slate = phong({ color: 0x8a959c, shininess: 14, map: skinTexture(1.6, 1) }), dark = phong({ color: 0x24282b, shininess: 8 });
    const metal = phong({ color: 0x777c80, shininess: 45 }), orange = phong({ color: 0xe0862a, shininess: 25 });
    const B = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (p || g).add(o); return o; };
    for (const sx of [-1, 1]) {
      B(1.15, 1.2, 9.2, dark, sx * 2.05, -1.05, 0);                                  // breite Kette
      for (let k = 0; k < 8; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.5, 12).rotateZ(Math.PI / 2), metal); w.position.set(sx * 2.05, -1.2, -3.6 + k * 1.03); g.add(w); }
      for (const z of [-4.6, 4.6]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 14).rotateZ(Math.PI / 2), dark); w.position.set(sx * 2.05, -0.95, z); g.add(w); } // Leit- und Treibrad
      B(0.14, 0.95, 8.4, slate, sx * 2.68, -0.6, -0.1);                              // Schuerze
      for (let k = 0; k < 5; k++) B(0.15, 0.2, 0.6, orange, sx * 2.69, -0.3, -3.4 + k * 1.7); // Warnstreifen
    }
    B(3.9, 1.0, 8.8, slate, 0, -0.15, 0);                                            // Wanne
    const glacis = B(3.9, 0.14, 2.2, slate, 0, 0.12, -4.75); glacis.rotation.x = -0.38;
    B(3.4, 0.6, 2.0, slate, 0, 0.55, 3.4); for (let k = 0; k < 5; k++) B(3.0, 0.05, 0.14, dark, 0, 0.87, 2.6 + k * 0.38); // Motordeck mit Gittern
    for (const sx of [-1, 1]) { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 10), dark); ex.position.set(sx * 1.3, 1.05, 4.1); g.add(ex); } // Auspuffe
    B(3.9, 0.12, 0.3, orange, 0, 0.36, -3.6);                                        // Bugstreifen
    // Turm: flaches Sechseck, Kommandantenkuppel, zwei Rohre in einer gemeinsamen Blende
    const tur = new THREE.Group(); tur.position.set(0, 0.85, 0.2); g.add(tur); g.userData.turret = tur;
    const ts = new THREE.Shape(); ts.moveTo(-1.7, 2.0); ts.lineTo(1.7, 2.0); ts.lineTo(2.1, 0.2); ts.lineTo(1.4, -2.1); ts.lineTo(-1.4, -2.1); ts.lineTo(-2.1, 0.2); ts.closePath();
    const tg = new THREE.ExtrudeGeometry(ts, { depth: 0.95, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, 0.95, 0);
    tur.add(new THREE.Mesh(tg, slate));
    B(3.2, 0.12, 0.2, orange, 0, 0.98, -1.9, tur);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.38, 14), slate); cup.position.set(0.85, 1.15, 0.8); tur.add(cup);
    B(0.5, 0.12, 0.3, phong({ color: 0x6fc0e0, shininess: 100 }), 0.85, 1.22, 0.38, tur);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.4, 4), dark); ant.position.set(-1.3, 2.0, 1.6); tur.add(ant);
    for (const sx of [-1, 1]) { B(0.9, 0.12, 0.18, metal, sx * 1.95, 0.5, 0.2, tur); } // Ausleger fuer die Raketenwerfer
    const gun = new THREE.Group(); gun.position.set(0, 0.5, -2.1); tur.add(gun); g.userData.gun = gun; // beide Rohre heben und senken sich gemeinsam
    B(1.6, 0.7, 0.7, slate, 0, 0, -0.1, gun);
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 6.2, 12).rotateX(Math.PI / 2), metal); bar.position.set(sx * 0.42, 0, -3.3); gun.add(bar);
      const ev = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.7, 12).rotateX(Math.PI / 2), metal); ev.position.set(sx * 0.42, 0, -2.6); gun.add(ev);
      const mb = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 12).rotateX(Math.PI / 2), dark); mb.position.set(sx * 0.42, 0, -6.4); gun.add(mb); // Muendungsbremse
    }
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group() });
  }

  // Schlachtkreuzer, eigener Entwurf (280 m): langer, runder Spindelrumpf, zwei seitliche Rumpfgondeln, Mittelaufbau mit
  // Masten, Triebwerksblock mit vier blau leuchtenden Duesen am Heck, Geschuetzkuppeln oben, unten und an den Seiten
  function shipBody(g, phong, add, lathe) {
    const hull = phong({ color: 0xc9d2de, shininess: 34, map: skinTexture(18, 4) }), dark = phong({ color: 0x2b3036, shininess: 20 }), stripe = phong({ color: 0xe8862a, shininess: 20 }), cyan = new THREE.MeshBasicMaterial({ color: 0x38e0d0 });
    const deck = phong({ color: 0x5d656e, shininess: 25 }), glow = new THREE.MeshBasicMaterial({ color: 0x6fc8ff });
    const lamp = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    const L = (prof, m, x, y, z, sx, sy) => { const o = add(lathe(prof, 28), m, x, y, z); o.scale.set(sx || 1, sy || 1, 1); return o; };
    L([[0.001, -140], [4, -132], [11, -110], [17, -70], [19, -20], [19, 50], [17, 100], [14, 125], [12, 132], [0.001, 133]], hull, 0, 0, 0, 1.15, 0.4); // Hauptrumpf, flach
    for (const sx of [-1, 1]) {
      L([[0.001, -70], [3, -64], [6.5, -40], [7, 30], [6, 70], [0.001, 74]], hull, sx * 25, -1, 20, 1, 0.45);           // Rumpfgondel
      add(new THREE.BoxGeometry(8, 1.6, 50), deck, sx * 16, -1, 20);                                                   // Verbindung
      for (let k = 0; k < 14; k++) add(new THREE.BoxGeometry(0.3, 0.6, 1.6), lamp, sx * 21.6, 0.8, -80 + k * 12);   // Fensterreihe
    }
    add(new THREE.BoxGeometry(12, 3, 80), deck, 0, 8, 15);                          // Deckaufbau, flach
    L([[0.001, -140], [4, -132], [11, -110], [17, -70], [19, -20], [19, 50], [17, 100], [14, 125], [12, 132], [0.001, 133]], dark, 0, 0, 0, 1.17, 0.09); // dunkler Guertel rund um den Rumpf
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.5, 0.7, 64), cyan, sx * 22.3, 0, 15);             // Leuchtband am Guertel
      add(new THREE.BoxGeometry(0.4, 0.5, 40), cyan, sx * 29.6, -1, 20);            // Leuchtband an der Gondel
      const fin = add(new THREE.BoxGeometry(1.4, 24, 26), hull, sx * 14, 15, 116); fin.rotation.z = -sx * 0.3; fin.rotation.x = 0.18; // Heckflossen, nach aussen geneigt
      const fs = add(new THREE.BoxGeometry(1.6, 3, 26.2), stripe, sx * 16.6, 23.5, 117.5); fs.rotation.z = -sx * 0.3; fs.rotation.x = 0.18;
      add(new THREE.CylinderGeometry(0.7, 0.7, 20, 10).rotateX(Math.PI / 2), dark, sx * 1.6, -1.2, -146); // Buggeschuetz, zwei Rohre
      add(new THREE.BoxGeometry(7, 2.2, 30), deck, sx * 4.5, 7.6, -62);            // vordere Aufbauten
    }
    add(new THREE.BoxGeometry(7, 4, 14), deck, 0, 9.6, -60);
    add(new THREE.BoxGeometry(7.2, 0.9, 3), lamp, 0, 10.4, -67.1);                 // vordere Bruecke
    add(new THREE.BoxGeometry(6, 3.5, 12), deck, 0, 18, 37); add(new THREE.BoxGeometry(6.2, 0.8, 3), lamp, 0, 18.6, 31.1); // oberes Brueckendeck
    add(new THREE.SphereGeometry(2.6, 16, 10), phong({ color: 0xe8ecf0, shininess: 60 }), 0, 13.2, 52);                    // Radarkuppel
    for (let k = 0; k < 7; k++) add(new THREE.BoxGeometry(0.6, 0.12, 5), lamp, 0, 9.56, -22 + k * 9);                   // Mittellinie auf dem Deck
    add(new THREE.BoxGeometry(2.2, 9, 70), dark, 0, -9, 45);                       // Kielflosse
    add(new THREE.BoxGeometry(12, 0.3, 26), cyan, 0, -7.5, -30);                   // Hangarlicht unten
    add(new THREE.BoxGeometry(9, 7, 22), deck, 0, 13, 35);                          // Kommandoturm
    add(new THREE.BoxGeometry(9.2, 1.1, 4), lamp, 0, 15, 24.1);                     // Bruecke (Fensterband)
    for (const [x, h, z] of [[-2.5, 12, 38], [2.5, 9, 42], [0, 16, 30]]) add(new THREE.CylinderGeometry(0.35, 0.5, h, 6), dark, x, 16.5 + h / 2, z); // Masten
    add(new THREE.BoxGeometry(34, 11, 18), dark, 0, 0, 128);                        // Triebwerksblock, flach
    for (const [x, y] of [[-12, 0], [-4, 0], [4, 0], [12, 0]]) {
      add(new THREE.CylinderGeometry(3.4, 3.8, 6, 20).rotateX(Math.PI / 2), hull, x, y, 138);
      add(new THREE.CircleGeometry(2.9, 20), glow, x, y, 141.1);
      { const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0x6fc8ff, blending: THREE.AdditiveBlending, depthWrite: false })); hs.position.set(x, y, 143); hs.scale.setScalar(20); g.add(hs); } // Triebwerksschein
    }
    for (const tu of TF.World.SHIP_TURRETS) { // Geschuetzkuppel mit Zwillingsrohr, schaut nach aussen
      const t = new THREE.Group(); t.position.set(tu.x, tu.y, tu.z); g.add(t);
      t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(tu.n.x, tu.n.y, tu.n.z));
      t.add(new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark));
      for (const bx of [-0.8, 0.8]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 7, 8).rotateX(Math.PI / 2), hull); b.position.set(bx, 1.3, -3.5); t.add(b); }
    }
    Object.assign(g.userData, { legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear: new THREE.Group(), stores: [] });
  }

  function planeModel(craft) {
    const g = new THREE.Group(), heli = craft === 'heli', star = craft === 'star', tank = craft === 'tank', ship = craft === 'ship';
    const phong = (o) => new THREE.MeshPhongMaterial(Object.assign({ shininess: 22, specular: 0x2a2f2c }, o));
    const body = phong({ map: skinTexture(3, 2) }), wingMat = phong({ map: skinTexture(0.22, 0.3) }) /* Extrude-UVs sind in Metern */, dark = phong({ color: 0x3a423f, shininess: 30 });
    const metal = phong({ color: 0x9aa2a0, shininess: 60, specular: 0x666666 }), black = phong({ color: 0x15181a, shininess: 10 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
    const lathe = (prof, seg) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg || 24).rotateX(Math.PI / 2); // Achse nach z
    // 3D-Modelle je Fahrzeug; ein neues Fahrzeug bekommt hier seinen Eintrag (sonst: Flugzeugzelle des Jets)
    const BODIES = { tank: tankBody, heavy: heavyBody, ship: shipBody, heli: heliBody, star: starBody, bike: bikeBody, tub: tubBody, roadster: roadsterBody, trike: trikeBody, booth: boothBody, bus: busBody, freighter: freighterBody };
    if (BODIES[craft]) BODIES[craft](g, phong, add, lathe); else {
    // (Flugzeugzelle)
    // Rumpf: gerundete Nase, schlanker Heckkonus, leicht hochoval
    const fus = add(lathe([[0.001, -8.7], [0.22, -8.55], [0.5, -8.0], [0.78, -7.0], [0.93, -5.6], [1.0, -3.5], [1.0, -0.5], [0.95, 1.8], [0.82, 3.8], [0.6, 5.6], [0.34, 6.9], [0.001, 7.1]], 28), body);
    fus.scale.set(0.92, 1.06, 1);
    // Kanzel: Glas als Halbkugel, Rahmen
    const glass = new THREE.MeshPhongMaterial({ color: 0x18303e, specular: 0xb8d8ea, shininess: 110, transparent: true, opacity: 0.9 });
    const can = add(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.62, -4.5); can.scale.set(0.62, 0.62, 1.55);
    const bow = add(new THREE.TorusGeometry(0.6, 0.04, 6, 20, Math.PI), dark, 0, 0.64, -4.15); bow.scale.set(1.02, 1.02, 1);
    add(new THREE.BoxGeometry(0.05, 0.05, 2.9), dark, 0, 1.25, -4.5); // Mittelstrebe
    // Kanone: sieben Laeufe unter der Nase
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; add(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 6).rotateX(Math.PI / 2), black, Math.cos(a) * 0.11, -0.42 + Math.sin(a) * 0.11, -8.9); }
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 12).rotateX(Math.PI / 2), dark, 0, -0.42, -8.35);
    // Tragflaeche: Grundriss mit gerundeten Spitzen, abgerundete Kanten durch Fase
    const wing = new THREE.Shape(), half = 8.75;
    wing.moveTo(-half + 0.7, -1.45);
    wing.quadraticCurveTo(-4.6, -2.2, 0, -2.12); wing.quadraticCurveTo(4.6, -2.2, half - 0.7, -1.45);       // geschwungene Vorderkante
    wing.quadraticCurveTo(half + 0.2, -1.05, half, -0.35); wing.quadraticCurveTo(half - 0.15, 0.3, half - 0.9, 0.32); // elliptische Spitze
    wing.quadraticCurveTo(4.4, 0.42, 1.2, 0.95); wing.lineTo(-1.2, 0.95); wing.quadraticCurveTo(-4.4, 0.42, -half + 0.9, 0.32); // Hinterkante
    wing.quadraticCurveTo(-half + 0.15, 0.3, -half, -0.35); wing.quadraticCurveTo(-half - 0.2, -1.05, -half + 0.7, -1.45);
    const wg = new THREE.ExtrudeGeometry(wing, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.08, bevelSegments: 3, curveSegments: 14 }).rotateX(Math.PI / 2);
    { const pa = wg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setY(i, pa.getY(i) + WING_BEND(x)); } wg.computeVertexNormals(); }
    add(wg, wingMat, 0, -0.27, -0.75);
    for (const sx of [-1, 1]) { const tip = add(new THREE.BoxGeometry(0.12, 0.42, 1.7), wingMat, sx * 8.74, -0.5 + WING_BEND(8.74), -1.0); tip.rotation.z = sx * 0.35; } // abgesenkte Fluegelenden
    // Fahrwerksgondeln, stromlinienfoermig
    for (const sx of [-1, 1]) { const pod = add(lathe([[0.001, -1.9], [0.38, -1.4], [0.55, -0.6], [0.55, 0.9], [0.3, 1.9], [0.001, 2.1]], 14), dark, sx * 5.2, -0.62, -0.4); pod.scale.set(1, 0.85, 1); }
    // Triebwerke: Gondel mit Einlauflippe, Fan, Schubduese, Pylon zum Rumpf
    const nozzles = (g.userData.nozzles = []); // Gluehen in der Duese und Flamme bei Vollschub
    for (const sx of [-1, 1]) {
      const x = sx * 1.55, y = 1.15, z = 3.2;
      add(lathe([[0.7, -1.75], [0.8, -1.62], [0.84, -1.2], [0.82, 0.6], [0.72, 1.4], [0.5, 1.8], [0.47, 1.85]], 24), body, x, y, z);
      add(new THREE.TorusGeometry(0.72, 0.07, 8, 24), metal, x, y, z - 1.72);
      add(new THREE.CircleGeometry(0.68, 20).rotateY(Math.PI), black, x, y, z - 1.55);
      add(new THREE.ConeGeometry(0.22, 0.45, 12).rotateX(-Math.PI / 2), metal, x, y, z - 1.5); // Spinner
      add(new THREE.CylinderGeometry(0.46, 0.38, 0.3, 16).rotateX(Math.PI / 2), black, x, y, z + 1.95);
      const add2 = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
      const glow = add(new THREE.CircleGeometry(0.36, 20), new THREE.MeshBasicMaterial(add2({ color: 0x000000 })), x, y, z + 2.13);
      const halo = add(new THREE.CircleGeometry(0.62, 20), new THREE.MeshBasicMaterial(add2({ color: 0xff7a2a, opacity: 0 })), x, y, z + 2.15);
      const flame = new THREE.Group(); flame.position.set(x, y, z + 2.16); g.add(flame);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1, 14, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(add2({ color: 0xff6a20, opacity: 0.55, side: THREE.DoubleSide })));
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 12, 1, true).translate(0, -0.35, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(add2({ color: 0xfff0b0, opacity: 0.8, side: THREE.DoubleSide })));
      flame.add(outer, inner); flame.visible = false;
      nozzles.push({ glow, halo, flame });
      const py = add(new THREE.BoxGeometry(0.55, 0.5, 1.8), body, sx * 0.95, 0.72, 3.4); py.rotation.z = sx * -0.5;
    }
    // Hoehenleitwerk und zwei Seitenleitwerke (Trapez, oben gerundet)
    const st = new THREE.Shape(); st.moveTo(-2.95, -0.75); st.lineTo(2.95, -0.75); st.lineTo(3.05, 0.55); st.lineTo(-3.05, 0.55); st.closePath();
    add(new THREE.ExtrudeGeometry(st, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 }).rotateX(Math.PI / 2), wingMat, 0, 0.15, 6.25);
    const fin = new THREE.Shape(); fin.moveTo(-1.0, 0); fin.lineTo(0.95, 0); fin.lineTo(0.85, 2.55); fin.quadraticCurveTo(0.8, 2.85, 0.45, 2.85); fin.lineTo(-0.15, 2.85); fin.quadraticCurveTo(-0.5, 2.8, -0.55, 2.5); fin.closePath();
    const finMat = phong({ map: finTexture() });
    for (const sx of [-1, 1]) {
      const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 2 });
      fg.computeBoundingBox(); const uv = fg.attributes.uv; // Kennung passend auf die Flaeche legen
      for (let i = 0; i < uv.count; i++) { const u = (uv.getX(i) + 1.0) / 2.0; const nz = fg.attributes.normal.getZ(i), inner = sx > 0 ? nz > 0.5 : nz < -0.5; uv.setXY(i, (sx > 0) !== inner ? 1 - u : u, uv.getY(i) / 2.9); } // Kennung aussen und innen lesbar (Innenseite gespiegelt belegen)
      fg.rotateY(-Math.PI / 2);
      add(fg, finMat, sx * 2.9 - 0.05, 0.1, 6.2);
    }
    add(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 5).rotateX(Math.PI / 2), metal, 0.75, -0.1, -8.9); // Staurohr
    add(new THREE.BoxGeometry(0.04, 0.5, 0.25), dark, 0, 1.2, -1.2); // Antenne
    const gear = new THREE.Group(); g.add(gear); g.userData.gear = gear;
    // Fahrwerk: drei Beine, jedes um seinen Drehpunkt oben schwenkbar; eingefahren klappen sie nach vorn in Gondel bzw. Rumpf
    const legs = (g.userData.legs = []);
    const leg = (x, z, top, len) => {
      const L = new THREE.Group(); L.position.set(x, top, z); gear.add(L); legs.push(L);
      box(0.14, len, 0.14, metal, 0, -len / 2, 0, L);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16), black); w.rotation.z = Math.PI / 2; w.position.set(0, -len, 0); L.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 10), metal); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); L.add(hub);
    };
    leg(0, -5.5, -0.85, 0.9); leg(5.2, -0.4, -0.85, 0.9); leg(-5.2, -0.4, -0.85, 0.9);
    // Bombenschacht: zwei Klappen unter dem Rumpf, schwenken nach unten auf
    const bayDoors = (g.userData.bayDoors = []);
    for (const sx of [-1, 1]) {
      const D = new THREE.Group(); D.position.set(sx * 0.62, -0.98, -1.4); g.add(D); bayDoors.push(D);
      box(0.6, 0.06, 3.4, dark, -sx * 0.3, 0, 0, D);
    }
    // Landeklappen: innere Hinterkante, um die Vorderkante der Klappe nach unten schwenkbar
    const flaps = (g.userData.flaps = []);
    for (const sx of [-1, 1]) {
      const x0 = 1.35, x1 = 5.0, te = (x) => 0.15 - ((x - 1.2) / 7.15) * 0.45; // Hinterkante (z) entlang der Spannweite
      const F = new THREE.Group(); F.position.set(sx * (x0 + x1) / 2, -0.35, te((x0 + x1) / 2) - 0.85); g.add(F); flaps.push(F);
      box(x1 - x0, 0.1, 0.92, wingMat, 0, 0, 0.46, F); box(x1 - x0, 0.03, 0.9, dark, 0, -0.065, 0.46, F); // Unterseite dunkler, damit die ausgefahrene Klappe auffaellt
      box(x1 - x0, 0.02, 0.05, dark, 0, -0.06, 0.02, F); // Spalt an der Drehachse
    }

    // Ruder: Querruder aussen an der Hinterkante, Hoehenruder am Hoehenleitwerk, Seitenruder an beiden Seitenleitwerken
    const ailerons = (g.userData.ailerons = []), elevators = (g.userData.elevators = []), rudders = (g.userData.rudders = []);
    for (const sx of [-1, 1]) {
      const x0 = 5.25, x1 = 7.9, xm = (x0 + x1) / 2;
      const A = new THREE.Group(); A.position.set(sx * xm, -0.33 + WING_BEND(xm), 0.12 - ((xm - 1.2) / 7.15) * 0.62 - 0.75 + 0.18); g.add(A); ailerons.push(A);
      box(x1 - x0, 0.09, 0.62, wingMat, 0, 0, 0.31, A); box(x1 - x0, 0.02, 0.04, dark, 0, -0.05, 0.02, A);
      const E = new THREE.Group(); E.position.set(sx * 1.6, 0.15, 6.8); g.add(E); elevators.push(E);
      box(2.6, 0.08, 0.55, wingMat, 0, 0, 0.27, E); box(2.6, 0.02, 0.04, dark, 0, -0.045, 0.02, E);
      const Rd = new THREE.Group(); Rd.position.set(sx * 2.9 - 0.05, 0.1 + 1.35, 7.12); g.add(Rd); rudders.push(Rd);
      box(0.09, 2.3, 0.5, wingMat, 0, 0, 0.25, Rd); box(0.02, 2.3, 0.04, dark, 0.05, 0, 0.02, Rd);
    }
    } // Ende Flugzeugzelle
    const stores = (g.userData.stores = []);               // Aussenlasten an den Stationen
    const armedCore = new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false }), armedGlow = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const pyl = phong({ color: 0x2c3236, shininess: 30 });
    // Aufhaengung der Lasten je Fahrzeug: wb = Hoehe der Station, parent = woran sie haengt (sonst die Zelle), x = Lage quer,
    // pylon / bracket = Traeger zeichnen, scale = Groesse. Ein neues Fahrzeug bekommt hier seinen Eintrag.
    const WS = TF.World, MOUNTS = {
      jet: (x) => ({ wb: WING_BEND(x), pylon: true }),                                    // Fluegel ist aussen etwas angehoben
      heli: (x, si) => ({ wb: -0.05, pylon: WS.HELI_ST.includes(si) }),                  // Stummelfluegel
      star: (x, si) => ({ wb: WS.STAR_TOP.includes(si) ? 1.75 : 0.15, pylon: WS.HELI_ST.includes(si) }), // oben: Lasten stehen auf dem Fluegel
      heavy: (x, si) => { if (si === 1) { const h = new THREE.Group(); h.position.set(0, 1.05, 3.9); g.add(h); return { wb: 1.4, parent: h, x: 0 }; } // Booster auf dem Motordeck
        return { wb: 2.1, parent: g.userData.turret, bracket: true }; }, // Raketenwerfer an den Turmauslegern, drehen mit
      tank: (x, si) => { const onTurret = si === 3 || si === 4; return { wb: onTurret ? 2.2 : 1.45, parent: onTurret ? g.userData.turret : g, bracket: si >= 2 && si <= 5 }; }, // Turmdach dreht mit
      ship: () => ({ wb: -6, scale: 3 }),
      freighter: () => ({ wb: -0.45, pylon: true }), // unter dem Tragrumpf
      bus: (x, si) => (si === 1 || si === 6 ? { wb: 3.25 } : { wb: -0.05, pylon: true }), // Dach: Lasten stehen oben; sonst unter den Stummelfluegeln
      booth: (x, si) => { const h = new THREE.Group(), roof = si === 1; h.position.set(x, roof ? 2.78 : 0.62, roof ? 0.1 : 0); h.scale.setScalar(roof ? 0.42 : 0.34); g.add(h); return { wb: 1.05, parent: h, x: 0 }; }, // Seiten, Dach
      trike: (x, si) => { const h = new THREE.Group(); h.position.set(0, -0.02, 0.7); h.scale.setScalar(0.34); g.add(h); return { wb: 1.05, parent: h, x: 0 }; }, // Booster auf dem Trittbrett
      roadster: (x, si) => { const h = new THREE.Group(), rear = si === 1; h.position.set(x, rear ? 0.72 : -0.24, rear ? 1.55 : 0.2); h.scale.setScalar(rear ? 0.42 : 0.38); g.add(h); return { wb: 1.05, parent: h, x: 0 }; }, // Trittbretter, Gepaecktraeger
      tub: (x, si) => { const h = new THREE.Group(), rear = si === 1; h.position.set(x, rear ? 0.5 : 0.16, rear ? 1.22 : 0.2); h.scale.setScalar(rear ? 0.4 : 0.36); g.add(h); return { wb: 1.05, parent: h, x: 0 }; }, // an den Traegern
      bike: (x, si) => { const h = new THREE.Group(), rear = si === 1; h.position.set(x, rear ? 0.66 : 0.02, rear ? 1.3 : 0.75); h.scale.setScalar(rear ? 0.4 : 0.42); g.add(h); return { wb: 1.05, parent: h, x: 0 }; }, // verkleinert an den Traegern
    };
    WS.craftDef(craft).x.forEach((x0, si) => {
      const mt = (MOUNTS[craft] || MOUNTS.jet)(x0, si), x = mt.x === undefined ? x0 : mt.x, parent = mt.parent || g, wb = mt.wb;
      if (mt.pylon) box(0.14, 0.35, 1.2, pyl, x, -0.55 + wb, -0.6, g); // Pylon
      if (mt.bracket) box(0.5, 0.12, 1.6, pyl, x * 0.92, -1.25 + wb, -0.6, parent); // Halterung am Panzer
      const pod = new THREE.Group(); pod.add(new THREE.Mesh(podGeo(), ordMat)); // Behaelter und 11 Rohroeffnungen in einem Netz (ein Zeichenaufruf)
      // Scharf-Licht: roter Punkt hinten an der gewaehlten Last (Bombe, Raketenbehaelter, Lenkwaffe)
      const armed = (grp, z) => { const a = new THREE.Group(); a.name = 'armed'; a.position.z = z; a.visible = false;
        a.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), armedCore)); a.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), armedGlow)); grp.add(a); };
      armed(pod, 1.2);
      // Bomben und Lenkwaffen: dasselbe Modell wie im Flug, je Typ bei Bedarf angelegt (so viele, wie die Station traegt)
      const ord = {}, ordGet = (t) => ord[t] || (ord[t] = Array.from({ length: Math.max(1, WS.STORES[t].n) }, () => { const o = new THREE.Group(), me = new THREE.Mesh(ordGeo(t), ordMat);
        me.rotation.y = Math.PI; me.castShadow = true; o.add(me); armed(o, ORD_LEN[t] / 2 + 0.05); o.position.set(x, -1.05 + wb, -0.6); o.visible = false; parent.add(o); return o; }));
      const tank = new THREE.Mesh(new THREE.LatheGeometry([[0.001, -2.6], [0.25, -2.3], [0.42, -1.4], [0.46, 0], [0.42, 1.4], [0.22, 2.4], [0.001, 2.7]].map(([r, y]) => new THREE.Vector2(r, y)), 16).rotateX(Math.PI / 2), lambert(0x8c948e));
      box(0.03, 0.5, 0.5, lambert(0x6c746e), 0, 0.15, 2.1, tank); // Leitflosse
      // Schubduese: Rohr mit Einlauf und Duese, blaue Flamme waehrend Boost
      const boost = new THREE.Group();
      boost.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 2.6, 16).rotateX(Math.PI / 2), lambert(0x5b6268)));
      boost.add(new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.7, 16).rotateX(-Math.PI / 2).translate(0, 0, -1.65), lambert(0x8a9298)));
      boost.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.45, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.5), lambert(0x2a2d30)));
      const bglow = new THREE.Mesh(new THREE.CircleGeometry(0.27, 16).translate(0, 0, 1.72), new THREE.MeshBasicMaterial({ color: 0x223040, fog: false }));
      const bflame = new THREE.Group(); bflame.position.z = 1.75; bflame.visible = false;
      const fm = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
      bflame.add(new THREE.Mesh(new THREE.ConeGeometry(0.36, 1, 14, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), fm(0x3a8cff, 0.6)));
      bflame.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 12, 1, true).translate(0, -0.3, 0).rotateX(-Math.PI / 2), fm(0xe8f4ff, 0.9)));
      for (let k = 1; k <= 3; k++) { const d = new THREE.Mesh(new THREE.TorusGeometry(0.2 - k * 0.03, 0.05, 6, 16), fm(0xbfe0ff, 0.5)); d.position.z = k * 0.55; bflame.add(d); } // Stossknoten
      boost.add(bglow, bflame); boost.userData = { glow: bglow, flame: bflame };
      for (const o of [pod, tank, boost]) { o.position.set(x, -1.05 + wb, -0.6); o.visible = false; parent.add(o); if (mt.scale) o.scale.setScalar(mt.scale); }
      tank.position.y = -1.15 + wb;
      boost.position.y = -1.12 + wb;
      stores.push({ pod, ord, ordGet, tank, boost, x, y: -1.05 + wb });
    });
    return g;
  }

  // ---------- Effekte: Teilchen aus einem festen Vorrat ----------
  // Effekt-Teilchen (Rauch, Feuer, Funken, Leuchten): alle in zwei instanzierten Flaechen, die im Shader zur Kamera zeigen.
  // Eine Flaeche fuer normalen Rauch (mit Nebel), eine fuer Leuchten (additiv): zwei Zeichenaufrufe fuer bis zu FX_MAX Teilchen.
  // Vorher war jedes Teilchen ein eigenes Sprite mit eigenem Material, also ein Zeichenaufruf je Teilchen.
  const FX_MAX = 1600; const puffT = new WeakMap(); // Geschoss -> Zeit seit dem letzten Rauchwoelkchen
  const FX_VS = `attribute vec3 iPos; attribute vec4 iCol; attribute float iSize; varying vec2 vUv; varying vec4 vCol;
    #include <fog_pars_vertex>
    void main() { vUv = uv; vCol = iCol; vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.0); mvPosition.xy += position.xy * iSize; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`;
  const FX_FS = `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
    #include <fog_pars_fragment>
    void main() { vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    }`;
  function makeFx() {
    const tex = softDot(), pool = [], col = new THREE.Color();
    for (let i = 0; i < FX_MAX; i++) pool.push({ life: 0, x: 0, y: 0, z: 0, vel: null, max: 1, s0: 1, s1: 1, alpha: 1, r: 1, g: 1, b: 1, glow: false });
    const layer = (glow) => {
      const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
      const P = new THREE.InstancedBufferAttribute(new Float32Array(FX_MAX * 3), 3), C = new THREE.InstancedBufferAttribute(new Float32Array(FX_MAX * 4), 4), S = new THREE.InstancedBufferAttribute(new Float32Array(FX_MAX), 1);
      for (const a of [P, C, S]) a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iPos', P); geo.setAttribute('iCol', C); geo.setAttribute('iSize', S); geo.instanceCount = 0;
      const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]), vertexShader: FX_VS, fragmentShader: FX_FS,
        transparent: true, depthWrite: false, fog: !glow, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending });
      mat.uniforms.map.value = tex;
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = glow ? 3 : 2; scene.add(m);
      return { m, geo, P, C, S };
    };
    const L = [layer(false), layer(true)];
    let next = 0;
    const emit = (pos, vel, life, s0, s1, hex, alpha, glow) => {
      const p = pool[next]; next = (next + 1) % FX_MAX;
      p.x = pos.x; p.y = pos.y; p.z = pos.z; p.vel = { x: vel.x, y: vel.y, z: vel.z }; p.life = p.max = life; p.s0 = s0; p.s1 = s1; p.alpha = alpha; p.glow = !!glow;
      col.setHex(hex); p.r = col.r; p.g = col.g; p.b = col.b;
    };
    const update = (dt) => {
      const n = [0, 0];
      for (const p of pool) {
        if (p.life <= 0) continue;
        p.life -= dt; if (p.life <= 0) continue;
        const t = 1 - p.life / p.max, sc = p.s0 + (p.s1 - p.s0) * Math.sqrt(t);
        p.x += p.vel.x * dt; p.y += p.vel.y * dt; p.z += p.vel.z * dt;
        p.vel.x *= 1 - 1.5 * dt; p.vel.z *= 1 - 1.5 * dt;
        const k = p.glow ? 1 : 0, l = L[k], i = n[k]++;
        l.P.array[i * 3] = p.x; l.P.array[i * 3 + 1] = p.y; l.P.array[i * 3 + 2] = p.z; l.S.array[i] = sc;
        l.C.array[i * 4] = p.r; l.C.array[i * 4 + 1] = p.g; l.C.array[i * 4 + 2] = p.b; l.C.array[i * 4 + 3] = p.alpha * (1 - t * t);
      }
      for (let k = 0; k < 2; k++) { const l = L[k]; l.geo.instanceCount = n[k]; l.m.visible = n[k] > 0;
        if (n[k]) { for (const a of [l.P, l.C, l.S]) { a.needsUpdate = true; a.clearUpdateRanges ? a.clearUpdateRanges() : 0; } } }
    };
    const clear = () => { for (const p of pool) p.life = 0; for (const l of L) { l.geo.instanceCount = 0; l.m.visible = false; } };
    const count = () => L[0].geo.instanceCount + L[1].geo.instanceCount;
    L[0].m.userData.fxCount = count; // Messhilfe
    return { emit, update, clear };
  }
  const rr = Math.random;
  // Truemmer: kleine dunkle Brocken fliegen im Bogen weg, ziehen Rauch und bleiben kurz liegen
  let debris = null; const debrisList = [], dM = new THREE.Matrix4(), dQ = new THREE.Quaternion(), dE = new THREE.Euler(), dP = new THREE.Vector3(), dS = new THREE.Vector3();
  const shockRings = [];
  function spawnDebris(pos, size, dir) { // dir: Flugrichtung der Rakete – die Truemmer werden mitgerissen
    if (!debris) {
      debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), 400);
      debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage); debris.count = 0; debris.frustumCulled = false; scene.add(debris);
      const c = new THREE.Color(); for (let i = 0; i < 400; i++) { c.setHex([0x2a2520, 0x4a3e30, 0x6b5a45, 0x1c1a18, 0x7a6a55][i % 5]); debris.setColorAt(i, c); }
    }
    const k = size / 45, n = Math.round(M.clamp(size / 1.5, 8, 36));
    for (let i = 0; i < n && debrisList.length < 400; i++) {
      const a = rr() * Math.PI * 2, out = (8 + rr() * 22) * k + 4, upv = (14 + rr() * 30) * Math.sqrt(k) + 6;
      const push = dir ? 45 + rr() * 70 : 0, air = pos.y - Te.surfaceAt(pos.x, pos.z) > 20; // Mitreissen; in der Luft kein Hochwurf
      debrisList.push({ p: { x: pos.x, y: pos.y + 1, z: pos.z }, v: { x: Math.cos(a) * out * (dir ? 0.6 : 1) + (dir ? dir.x * push : 0), y: (air ? upv * 0.3 : upv) * (dir ? 0.7 : 1) + (dir ? dir.y * push : 0), z: Math.sin(a) * out * (dir ? 0.6 : 1) + (dir ? dir.z * push : 0) }, r: { x: rr() * 6, y: rr() * 6, z: rr() * 6 },
        w: { x: (rr() - 0.5) * 14, y: (rr() - 0.5) * 14, z: (rr() - 0.5) * 14 }, s: (0.5 + rr() * 1.4) * Math.min(2.4, 0.6 + k), life: 4 + rr() * 2, t: 0, smoke: rr() < 0.45, burn: rr() < 0.3 });
    }
  }
  // Holzsplitter (Panzer faehrt einen Baum um): helle, laengliche Spaene, ohne Feuer und Rauch
  let splinters = null; const splinterList = [];
  function spawnSplinters(pos, s) {
    if (!splinters) {
      splinters = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 1.6), new THREE.MeshLambertMaterial({ color: 0xffffff }), 300);
      splinters.instanceMatrix.setUsage(THREE.DynamicDrawUsage); splinters.count = 0; splinters.frustumCulled = false; scene.add(splinters);
      const c = new THREE.Color(); for (let i = 0; i < 300; i++) { c.setHex([0xd8b57e, 0xc29a62, 0xe6cc98, 0x8a6a42, 0x3f6b33][i % 5]); splinters.setColorAt(i, c); }
    }
    for (let i = 0; i < 26 && splinterList.length < 300; i++) {
      const a = rr() * Math.PI * 2, out = 4 + rr() * 10, h = (1 + rr() * 9) * s;
      splinterList.push({ p: { x: pos.x + Math.cos(a) * 0.6, y: pos.y + h, z: pos.z + Math.sin(a) * 0.6 }, v: { x: Math.cos(a) * out, y: 3 + rr() * 9, z: Math.sin(a) * out },
        r: { x: rr() * 6, y: rr() * 6, z: rr() * 6 }, w: { x: (rr() - 0.5) * 18, y: (rr() - 0.5) * 18, z: (rr() - 0.5) * 18 }, s: (0.3 + rr() * 0.5) * Math.min(1.4, s), life: 3 + rr() * 2, t: 0 });
    }
  }
  function stepSplinters(dt) {
    if (!splinters) return;
    for (let i = splinterList.length - 1; i >= 0; i--) {
      const d = splinterList[i]; d.t += dt;
      if (d.t > d.life) { splinterList.splice(i, 1); continue; }
      const g = Te.surfaceAt(d.p.x, d.p.z);
      if (d.p.y > g + 0.15) { d.v.y -= 9.81 * dt; d.p.x += d.v.x * dt; d.p.y += d.v.y * dt; d.p.z += d.v.z * dt; d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt; }
      else { d.p.y = g + 0.15; d.v.x = d.v.y = d.v.z = 0; d.r.x = Math.PI / 2; } // liegt flach am Boden
    }
    splinters.count = splinterList.length;
    splinterList.forEach((d, i) => { const sc = d.t > d.life - 0.8 ? d.s * (d.life - d.t) / 0.8 : d.s; dM.compose(dP.set(d.p.x, d.p.y, d.p.z), dQ.setFromEuler(dE.set(d.r.x, d.r.y, d.r.z)), dS.set(sc, sc, sc)); splinters.setMatrixAt(i, dM); });
    splinters.instanceMatrix.needsUpdate = true;
  }
  function stepDebris(dt) {
    stepSplinters(dt);
    if (!debris) return;
    for (let i = debrisList.length - 1; i >= 0; i--) {
      const d = debrisList[i]; d.t += dt;
      if (d.t > d.life) { debrisList.splice(i, 1); continue; }
      const g = Te.surfaceAt(d.p.x, d.p.z);
      if (d.p.y > g + d.s * 0.4) {
        const dr = Math.exp(-0.5 * dt); d.v.x *= dr; d.v.z *= dr; // Luftwiderstand: mitgerissene Truemmer werden langsamer
        d.v.y -= 9.81 * dt; d.p.x += d.v.x * dt; d.p.y += d.v.y * dt; d.p.z += d.v.z * dt;
        d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt;
        if (d.smoke && rr() < dt * 22) fx.emit(d.p, { x: 0, y: 1.5, z: 0 }, 0.9 + rr() * 0.6, d.s * 1.5, d.s * 5, d.burn && d.t < 1.2 ? 0xff9a3a : 0x3a3530, d.burn && d.t < 1.2 ? 0.9 : 0.55, d.burn && d.t < 1.2);
      } else { d.p.y = g + d.s * 0.4; d.v.x = d.v.y = d.v.z = 0; }
    }
    debris.count = debrisList.length;
    debrisList.forEach((d, i) => { const sc = d.t > d.life - 1 ? d.s * (d.life - d.t) : d.s; dM.compose(dP.set(d.p.x, d.p.y, d.p.z), dQ.setFromEuler(dE.set(d.r.x, d.r.y, d.r.z)), dS.set(sc, sc * 0.6, sc * 0.8)); debris.setMatrixAt(i, dM); });
    debris.instanceMatrix.needsUpdate = true;
    for (let i = shockRings.length - 1; i >= 0; i--) { // flache Druckwelle am Boden
      const r = shockRings[i]; r.t += dt; const q = r.t / 0.55;
      if (q >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); shockRings.splice(i, 1); continue; }
      r.m.scale.setScalar(1 + q * r.R); r.m.material.opacity = 0.55 * (1 - q) * (1 - q);
    }
  }
  function explosionFx(pos, size, dir) {
    const k = size / 45;
    spawnDebris(pos, size, dir);
    if (size >= 8) { // heller Blitzring, der sich am Boden ausbreitet
      const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      m.position.set(pos.x, Math.max(pos.y, Te.surfaceAt(pos.x, pos.z)) + 0.6, pos.z); scene.add(m); shockRings.push({ m, t: 0, R: size * 2.2 });
    }
    for (let i = 0; i < 14; i++) { const a = rr() * Math.PI * 2, e = 0.3 + rr() * 1.1; // Funken in alle Richtungen
      fx.emit(pos, { x: Math.cos(a) * Math.cos(e) * 60 * k, y: Math.sin(e) * 60 * k, z: Math.sin(a) * Math.cos(e) * 60 * k }, 0.35 + rr() * 0.3, size * 0.06 + 0.3, size * 0.02 + 0.1, 0xffd27a, 1, true); }
    fx.emit(pos, { x: 0, y: 6, z: 0 }, 0.25, size * 1.2, size * 3, 0xfff2b0, 1, true);
    for (let i = 0; i < 9; i++) fx.emit({ x: pos.x + (rr() - 0.5) * size * 0.4, y: pos.y + rr() * size * 0.2, z: pos.z + (rr() - 0.5) * size * 0.4 },
      { x: (rr() - 0.5) * 30 * k, y: 10 + rr() * 26 * k, z: (rr() - 0.5) * 30 * k }, 0.5 + rr() * 0.5, size * 0.3, size * 1.1, 0xff8a2a, 0.95, true);
    for (let i = 0; i < 12; i++) fx.emit({ x: pos.x + (rr() - 0.5) * size * 0.5, y: pos.y + rr() * size * 0.3, z: pos.z + (rr() - 0.5) * size * 0.5 },
      { x: (rr() - 0.5) * 22 * k, y: 8 + rr() * 22 * k, z: (rr() - 0.5) * 22 * k }, 2.5 + rr() * 2.5, size * 0.4, size * 1.9, i % 3 ? 0x2b2824 : 0x6b5a45, 0.8, false);
  }

  // ---------- Zerstoerung der Kulisse durch Kernwaffen ----------
  // Verbrannte Erde (Farben des Gelaendes), Baeume versengt / umgeknickt, Flugplatzbauten als Truemmer
  function scorch(pos, R) {
    scorched = true;
    const N = Te.N, half = Te.SIZE / 2, col = terrainGeo.attributes.color, a = col.array, black = col3(0x17130f), brown = col3(0x4d3f2a);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const d = Math.hypot(i * Te.CELL - half - pos.x, j * Te.CELL - half - pos.z);
      if (d > R) continue;
      const k = (j * N + i) * 3, t = d / R, burn = t < 0.55 ? 0.92 : 0.92 * (1 - (t - 0.55) / 0.45);
      const tgt = t < 0.55 ? black : brown;
      for (let c = 0; c < 3; c++) a[k + c] += (tgt[c] - a[k + c]) * burn;
    }
    col.needsUpdate = true;
    if (trees) {
      trees.list.forEach((t, i) => {
        const d = Math.hypot(t.x - pos.x, t.z - pos.z);
        if (d < R * 0.75) setTree(i, 2, pos.x, pos.z); else if (d < R && (t.state || 0) < 1) setTree(i, 1, pos.x, pos.z);
      });
      trees.hurt = true; treesDirty();
    }
    for (const s of statics) if (!s.flat && !s.ruined && Math.hypot(s.x - pos.x, s.z - pos.z) < R * 0.9) { s.ruined = true; ruin(s.obj); }
  }
  const col3 = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  // Gebaeude zur Ruine: verkohlt, eingesackt, schief
  function ruin(g) {
    g.userData.orig = g.userData.orig || { sy: g.scale.y, rz: g.rotation.z, mats: [] };
    g.traverse((o) => { if (o.material) { g.userData.orig.mats.push([o, o.material]); o.material = lambert(0x1e1b18); } });
    g.scale.y *= 0.3; g.rotation.z += 0.06;
  }
  // Krater ins Gelaendebild uebernehmen: Hoehen aus dem Raster, Schuessel dunkel, Kulisse darin entfernen
  function showCrater(c) {
    const N = Te.N, half = Te.SIZE / 2, pos = terrainGeo.attributes.position, col = terrainGeo.attributes.color, reach = c.r * 1.5;
    const pit = col3(0x2b231b), rim = col3(0x5a4a36);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * Te.CELL - half, z = j * Te.CELL - half, q = Math.hypot(x - c.x, z - c.z) / c.r;
      if (q > 1.5) continue;
      const k = j * N + i; pos.setY(k, Te.heights[k]);
      const tgt = q < 1 ? pit : rim, f = q < 1 ? 0.85 : 0.7 * (1 - (q - 1) / 0.5);
      for (let cc = 0; cc < 3; cc++) col.array[k * 3 + cc] += (tgt[cc] - col.array[k * 3 + cc]) * f;
    }
    pos.needsUpdate = col.needsUpdate = true; terrainGeo.computeVertexNormals();
    // Strassen in Reichweite neu ans Gelaende legen
    for (const s of strips) if (s.points.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < reach + 800)) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh = strip(s.points, s.width, s.y0, s.mat, true); }
    for (const s of statics) if (Math.hypot(s.x - c.x, s.z - c.z) < c.r * 1.25 + (s.r || 0) * 0.5) s.obj.visible = false;
    if (trees) { trees.list.forEach((t, i) => { const q = Math.hypot(t.x - c.x, t.z - c.z) / c.r; if (q < 1.25) setTree(i, 3); else if (q < 1.6 && t.state) setTree(i, t.state, c.x, c.z); }); trees.hurt = true; treesDirty(); }
  }
  // Neue Welt: Gelaende, Strassen, Baeume und Bauten wieder heil
  function healScenery() {
    if (!terrainGeo || (!scorched && !craterViews && !(trees && trees.hurt))) return;
    const pos = terrainGeo.attributes.position, col = terrainGeo.attributes.color;
    for (let k = 0; k < Te.N * Te.N; k++) pos.setY(k, Te.heights[k]);
    col.array.set(baseColors); pos.needsUpdate = col.needsUpdate = true; terrainGeo.computeVertexNormals();
    if (craterViews) for (const s of strips) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh = strip(s.points, s.width, s.y0, s.mat, true); }
    for (const s of statics) {
      s.obj.visible = true;
      if (s.ruined) { const o = s.obj.userData.orig; for (const [m, mat] of o.mats) m.material = mat; s.obj.scale.y = o.sy; s.obj.rotation.z = o.rz; o.mats = []; s.ruined = false; }
    }
    if (trees && trees.hurt) { trees.list.forEach((t, i) => { if (t.state) setTree(i, 0); }); trees.hurt = false; treesDirty(); }
    scorched = false; craterViews = 0;
  }

  // Kernexplosion: Feuerball, Druckwelle am Boden, Pilzwolke, verbrannte Flaeche
  // Railgun: dicker Kernstrahl mit spiralfoermig angeordneten Ringen, bleibt 1,6 s stehen und verblasst
  const rails = [];
  function railTrail(from, dir, toTarget) {
    const max = toTarget || TF.World.GUNS.railgun.range; let len = max; // bis zum Ziel (Zielhilfe) bzw. 4 km
    for (let d = 15; d < max; d += 15) { const q = { x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d }; if (q.y < Te.surfaceAt(q.x, q.z)) { len = d; break; } }
    const g = new THREE.Group(), mid = new THREE.Vector3(from.x + dir.x * len / 2, from.y + dir.y * len / 2, from.z + dir.z * len / 2);
    const add = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, len, 8, 1, true), new THREE.MeshBasicMaterial(add({ color: 0xffffff, opacity: 1 })));
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, len, 10, 1, true), new THREE.MeshBasicMaterial(add({ color: 0x3fa8ff, opacity: 0.55 })));
    for (const m of [core, glow]) { m.position.copy(mid); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir.x, dir.y, dir.z)); g.add(m); }
    const n = Math.min(400, Math.floor(len / 4)); // Ringe alle 4 m, alle genau auf der Strahlachse (gleicher Mittelpunkt)
    const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1.5, 0.16, 5, 14), new THREE.MeshBasicMaterial(add({ color: 0x6fd0ff, opacity: 0.85 })), n);
    const q0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dir.x, dir.y, dir.z));
    const mtx = new THREE.Matrix4(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const d = i * 4;
      pos.set(from.x + dir.x * d, from.y + dir.y * d, from.z + dir.z * d);
      mtx.compose(pos, q0, one); rings.setMatrixAt(i, mtx);
    }
    g.add(rings); scene.add(g);
    rails.push({ g, t: 0, mats: [core.material, glow.material, rings.material], base: [1, 0.55, 0.85], rings, n });
    fx.emit({ x: from.x + dir.x * len, y: from.y + dir.y * len, z: from.z + dir.z * len }, { x: 0, y: 4, z: 0 }, 0.4, 4, 14, 0x9fe0ff, 1, true);
  }
  function stepRails(dt) {
    for (let i = rails.length - 1; i >= 0; i--) {
      const r = rails[i]; r.t += dt;
      const k = Math.max(0, 1 - r.t / 1.6);
      r.mats.forEach((m, j) => { m.opacity = r.base[j] * k * k; });
      if (r.t > 1.6) { scene.remove(r.g); r.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); rails.splice(i, 1); }
    }
  }
  // Strahllaser: ein gestreckter roter Strahl je Flugzeug, solange gefeuert wird
  const beams = {};
  function beamFx(id, from, to, hit) {
    let b = beams[id];
    if (!b) {
      b = beams[id] = new THREE.Group();
      const add = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
      b.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 6, 1, true), new THREE.MeshBasicMaterial(add({ color: 0xffe0d0, opacity: 1 }))));
      b.add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1, 8, 1, true), new THREE.MeshBasicMaterial(add({ color: 0xff2010, opacity: 0.6 }))));
      scene.add(b);
    }
    if (!from) { b.visible = false; return; }
    const d = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z), len = d.length();
    b.visible = true; b.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); b.scale.set(1 + Math.random() * 0.25, len, 1 + Math.random() * 0.25);
    if (hit && rr() < 0.6) fx.emit(to, { x: 0, y: 3, z: 0 }, 0.25, 2.5, 7, 0xffa060, 1, true);
  }
  // ---------- Kernexplosionen: je Waffe eigener Stil ----------
  // Atombombe: klassisch gelb-orange, braune Pilzwolke. Wasserstoffbombe: weissglühend, violetter Ionisationsschein,
  // Kondensringe am Stiel, roter Glutkern unter dem Hut. Fusionsbombe: blaues Plasma, Energieringe, Blitze.
  const NUKE_STYLE = {
    abomb: { fireRing: 0xff7a20, fire: 0xffc860, fire2: 0xff6a18, smoke: 0x4a3f38, glow: 0xff8a30, halo: 0xff8a30, haloA: 0.25, light: 0xffb060, tint: '255,246,220', cool: 14 },
    hbomb: { fireRing: 0xff4a50, fire: 0xfff4e0, fire2: 0xff5a30, smoke: 0x4c4340, glow: 0xff6a24, halo: 0xb860ff, haloA: 0.3, light: 0xffd8f0, tint: '255,236,250', cool: 22, collars: true },
    fbomb: { fireRing: 0x5fd8ff, fire: 0xe8f8ff, fire2: 0x3aa8ff, smoke: 0x3a4460, glow: 0x40c8ff, halo: 0x50e0ff, haloA: 0.22, light: 0x9ad8ff, tint: '200,230,255', cool: 30, energy: true, cap: 0.6 },
  };
  let nukeTex = null, nukeLight = null;
  const cA = new THREE.Color(), cB = new THREE.Color();
  function nukeFx(pos, R, sub) {
    const K = NUKE_STYLE[sub] || NUKE_STYLE.abomb, parts = [];
    nukeTex = nukeTex || softDot();
    const addMat = (hex, op, side) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: side || THREE.FrontSide });
    const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.position.set(pos.x, pos.y, pos.z); scene.add(m); parts.push(m); return m; };
    const sph = new THREE.SphereGeometry(1, 28, 18);
    const core = mk(sph, addMat(0xffffff, 1));
    const ball = mk(sph, new THREE.MeshBasicMaterial({ color: K.fire, transparent: true, fog: false }));
    const halo = mk(sph, addMat(K.halo, K.haloA, THREE.BackSide));
    const wilson = mk(sph, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    const ring = mk(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ color: sub === 'fbomb' ? 0xaee8ff : 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y += 8;
    // Feuerring: glühendes Band, das der Druckwelle langsamer nach aussen folgt (Fusionsbombe: Blitzring)
    const fireRing = mk(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true), addMat(K.fireRing, 0, THREE.DoubleSide));
    const collars = K.collars ? [0.42, 0.68].map(() => mk(new THREE.TorusGeometry(1, 0.18, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))) : [];
    collars.forEach((c) => { c.rotation.x = Math.PI / 2; });
    const energy = K.energy ? [0, 1, 2].map(() => mk(new THREE.TorusGeometry(1, 0.004, 4, 128), addMat(0x8ff0ff, 0.9))) : [];
    let bolts = null;
    if (K.energy) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 9 * 2 * 3), 3));
      bolts = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      bolts.frustumCulled = false; scene.add(bolts); parts.push(bolts);
    }
    // Wolke aus weichen Ballen: Hut (wulstiger Ring), Stiel, Bodenwalze
    const puffs = [], R0 = rr;
    const puff = (kind, a, rad, hh, sz) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: nukeTex, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); puffs.push({ s, kind, a, rad, hh, sz, spin: (R0() - 0.5) * 0.06 }); };
    for (let i = 0; i < 46; i++) puff('cap', R0() * Math.PI * 2, 0.3 + 0.7 * Math.sqrt(R0()), R0() * 2 - 1, 0.5 + R0() * 0.5);
    for (let i = 0; i < 16; i++) puff('stem', R0() * Math.PI * 2, R0() * 0.7, i / 16, 0.7 + R0() * 0.5);
    for (let i = 0; i < 26; i++) puff('base', (i / 26) * Math.PI * 2 + R0() * 0.2, 0.75 + R0() * 0.3, R0(), 0.6 + R0() * 0.5);
    nukes.push({ pos, R, K, sub, t: 0, parts, puffs, core, ball, halo, wilson, ring, fireRing, collars, energy, bolts }); // verbrannte Erde: aus world.burns (siehe Zeichnen)
    TF.Render.nukeFlash = performance.now(); TF.Render.nukeTint = K.tint;
  }
  function stepNukes(dt) {
    let lightI = 0, lightN = null;
    for (const n of nukes) {
      n.t += dt;
      const t = n.t, R = n.R, K = n.K, P = n.pos, grow = 1 - Math.exp(-t * 1.8);
      const cs = K.cap || 1, up = 1 - Math.exp(-t / 9), top = P.y + R * 0.95 * up * (0.6 + 0.4 * cs), capR = R * 0.42 * cs * (0.4 + 0.6 * up), capH = R * 0.2 * cs * (0.4 + 0.6 * up); // cap: Hutgroesse je Waffe
      const heat = Math.max(0, 1 - t / K.cool), fade = Math.min(1, t / 1.5) * (1 - Math.max(0, t - 70) / 40);
      // Kern und Feuerball: gleissend hell, dann steigt der Ball auf und wird zum Hut
      const br = R * 0.3 * grow, by = n.sub === 'fbomb' ? (n.gy !== undefined ? n.gy : (n.gy = Math.min(P.y, TF.Terrain.surfaceAt(P.x, P.z)))) // Fusionsbombe: Plasmakugel bleibt mit ihrem Zentrum auf dem Boden
        : P.y + br * 0.6 + Math.max(0, t - 1.5) * (top - P.y - br * 0.6) / Math.max(1, t);
      const coreK = t < 0.25 ? t / 0.25 : Math.exp(-(t - 0.25) * 1.3);
      n.core.scale.setScalar(Math.max(1, br * 0.75)); n.core.position.y = by; n.core.material.opacity = coreK;
      n.ball.scale.setScalar(Math.max(1, br)); n.ball.position.y = by;
      n.ball.material.color.copy(cA.setHex(K.fire)).lerp(cB.setHex(K.fire2), Math.min(1, t / 5)); n.ball.material.opacity = Math.max(0, 1 - t / 7);
      n.halo.scale.setScalar(Math.max(1, br * 1.2)); n.halo.position.y = by; n.halo.material.opacity = K.haloA * Math.exp(-t / (n.sub === 'fbomb' ? 9 : 4));
      // Kondensationswolke (Wilson-Wolke): kurz aufblitzende helle Glocke
      const wk = t < 3.5 ? Math.sin(Math.PI * t / 3.5) : 0;
      n.wilson.scale.set(R * (0.25 + 0.5 * t / 3.5), R * (0.15 + 0.3 * t / 3.5), R * (0.25 + 0.5 * t / 3.5)); n.wilson.material.opacity = 0.28 * wk;
      // Druckwelle am Boden
      n.ring.scale.setScalar(Math.max(1, R * Math.min(1, t / 2.5))); n.ring.material.opacity = 0.75 * Math.max(0, 1 - t / 3); // Druckwelle: schnell
      { const ft = Math.max(0, t - 0.8), fr = R * 0.9 * (1 - Math.exp(-ft / 4)), fh = R * (0.035 + 0.02 * Math.exp(-ft / 3));
        n.fireRing.scale.set(Math.max(1, fr), fh, Math.max(1, fr)); n.fireRing.position.y = P.y + fh / 2;
        n.fireRing.material.opacity = ft > 0 ? Math.min(1, ft * 2) * Math.max(0, 1 - ft / 14) * (n.sub === 'fbomb' ? 0.6 + 0.4 * Math.sin(t * 23) : 0.85) : 0; }
      // Wasserstoffbombe: zwei Kondensringe um den Stiel
      n.collars.forEach((c, i) => { const hf = [0.42, 0.68][i], k = Math.max(0, Math.min(1, (t - 4 - i * 2) / 4)) * Math.max(0, 1 - (t - 14 - i * 3) / 14);
        c.position.y = P.y + (top - P.y) * hf; c.scale.set(R * (0.15 + 0.06 * i) * up, R * (0.15 + 0.06 * i) * up, R * 0.12); c.material.opacity = 0.75 * Math.max(0, k); });
      // Fusionsbombe: Energieringe drehen sich um den Plasmaball, Blitze zucken heraus
      n.energy.forEach((e, i) => { e.position.set(P.x, by, P.z); e.scale.setScalar(Math.max(1, br * (1.25 + i * 0.22) + Math.min(t, 12) * R * 0.006));
        e.rotation.set(t * (0.6 + i * 0.35) + i, t * (0.4 - i * 0.2), i * 1.1); e.material.opacity = 0.9 * Math.exp(-t / 16) * (0.75 + 0.25 * Math.sin(t * 9 + i)); });
      if (n.bolts) {
        const arr = n.bolts.geometry.attributes.position.array, live = t < 16;
        let k = 0;
        for (let b = 0; b < 14; b++) {
          let x = P.x, y = by, z = P.z;
          const th = rr() * Math.PI * 2, ph = (rr() - 0.35) * Math.PI, L = br * (0.9 + rr() * 1.4);
          const dx = Math.cos(ph) * Math.cos(th), dy = Math.sin(ph), dz = Math.cos(ph) * Math.sin(th);
          for (let s = 0; s < 9; s++) {
            const st = L / 9, j = st * 0.55;
            const nx = x + dx * st + (rr() - 0.5) * j, ny = y + dy * st + (rr() - 0.5) * j, nz = z + dz * st + (rr() - 0.5) * j;
            arr[k++] = x; arr[k++] = y; arr[k++] = z; arr[k++] = nx; arr[k++] = ny; arr[k++] = nz; x = nx; y = ny; z = nz;
          }
        }
        n.bolts.geometry.attributes.position.needsUpdate = true;
        n.bolts.visible = live && rr() < 0.85; n.bolts.material.opacity = live ? 0.6 + rr() * 0.4 : 0;
      }
      // Wolkenballen: anfangs gluehend, dann Rauch; die Unterseite des Huts gluet am laengsten
      for (const q of n.puffs) {
        let x, y, z, size, hot = heat;
        if (q.kind === 'cap') {
          const a = q.a + t * q.spin;
          x = P.x + Math.cos(a) * q.rad * capR; z = P.z + Math.sin(a) * q.rad * capR;
          y = top + q.hh * capH * 0.5 - q.rad * q.rad * capH * 0.3; size = capR * 1.0 * q.sz;
          hot = heat * (q.hh < 0 ? 1 : 0.55);
        } else if (q.kind === 'stem') {
          const sr = R * 0.06 * (1 + (1 - q.hh) * 0.6) * up;
          x = P.x + Math.cos(q.a) * q.rad * sr; z = P.z + Math.sin(q.a) * q.rad * sr; y = P.y + q.hh * (top - P.y - capH * 0.3);
          size = R * 0.26 * q.sz * (0.5 + 0.5 * up); hot = heat * 0.7;
        } else {
          const br2 = R * (0.12 + 0.62 * (1 - Math.exp(-t / 10)));
          x = P.x + Math.cos(q.a) * q.rad * br2; z = P.z + Math.sin(q.a) * q.rad * br2; y = P.y + R * 0.025 + q.hh * R * 0.04;
          size = R * 0.28 * q.sz * (0.4 + 0.6 * up); hot = 0;
        }
        q.s.position.set(x, y, z); q.s.scale.setScalar(Math.max(1, size));
        q.s.material.color.copy(cA.setHex(K.smoke)).lerp(cB.setHex(hot > 0.5 ? K.fire2 : K.glow), Math.min(1, hot * 1.3));
        q.s.material.opacity = Math.max(0, fade) * (q.kind === 'base' ? 0.55 * Math.max(0, 1 - t / 60) : q.kind === 'stem' ? 0.8 : 0.92) * Math.min(1, t / (q.kind === 'cap' ? 2.5 : 1.2));
      }
      const li = 7 * Math.exp(-t / 2.5) + 0.8 * Math.exp(-t / 25);
      if (li > lightI) { lightI = li; lightN = n; }
      if (t > 110) { for (const m of n.parts) drop(m); for (const q of n.puffs) drop(q.s); }
    }
    nukes = nukes.filter((n) => n.t <= 110);
    if (nukeLight) {
      nukeLight.intensity = lightI;
      if (lightN) { nukeLight.color.setHex(lightN.K.light); nukeLight.position.set(lightN.pos.x, lightN.pos.y + lightN.R * 0.4, lightN.pos.z); nukeLight.distance = lightN.R * 6; }
    }
  }


  // ---------- Abwurf- und Lenkwaffen: ein Modell je Typ, als eine Geometrie mit Eckenfarben (ein Zeichenaufruf je Stueck) ----------
  // Spitze zeigt nach +Z (lookAt). Dieselben Modelle haengen, um 180 Grad gedreht, an den Stationen der Fahrzeuge.
  const ordMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 26, specular: 0x2a2a2a, side: THREE.DoubleSide });
  const ordGeos = {}, ORD_LEN = { aam: 2.6, agm: 2.7, arm: 3.9, rocket: 1.5, bomb: 2.6, cluster: 2.5, bomblet: 0.5, small: 1.05, abomb: 3.4, hbomb: 4.0, fbomb: 4.6 };
  let podGeoC = null;
  function podGeo() { // Raketenbehaelter: Rohr mit 11 dunklen Oeffnungen an der Stirnseite
    if (podGeoC) return podGeoC;
    const parts = [[new THREE.CylinderGeometry(0.33, 0.33, 2.3, 14).rotateX(Math.PI / 2), 0xa9aca4]];
    for (let k = 0; k < 11; k++) { const a = (k * Math.PI) / 5, r = k === 10 ? 0 : 0.21; parts.push([new THREE.CircleGeometry(0.055, 8).rotateY(Math.PI).translate(Math.cos(a) * r, Math.sin(a) * r, -1.152), 0x0a0d0f]); }
    return (podGeoC = ordMerge(parts));
  }
  function ordMerge(parts) {
    const pos = [], nor = [], col = [], c = new THREE.Color();
    for (const [g0, hex] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, N = g.attributes.normal; c.setHex(hex);
      for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); } }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  }
  function ordGeo(type) {
    if (ordGeos[type]) return ordGeos[type];
    const zc = (rF, rB, len, z, open) => new THREE.CylinderGeometry(rF, rB, len, 12, 1, !!open).rotateX(Math.PI / 2).translate(0, 0, z);   // Rohrstueck: rF vorn, rB hinten
    const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0005), z)), 14).rotateX(Math.PI / 2); // Drehkoerper aus [Radius, z]
    const dome = (r, z, kz) => new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, kz || 1).translate(0, 0, z); // Halbkugel nach vorn
    const fins = (n, pts, th, a0, hex) => { const sh = new THREE.Shape(pts.map(([z, r]) => new THREE.Vector2(z, r))), out = []; // Flossen: Umriss aus [z, Radius]
      for (let k = 0; k < n; k++) out.push([new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }).translate(0, 0, -th / 2).rotateY(-Math.PI / 2).rotateZ((a0 || 0) + k * 2 * Math.PI / n), hex]); return out; };
    const L = ORD_LEN[type], h = L / 2, Q = Math.PI / 4; let parts;
    if (type === 'aam') { const r = 0.105; parts = [ // Sidewinder: schlank, Glaskuppel, Delta-Ruder vorn, grosse Heckflossen
      [zc(r, r, L - 0.2, -0.1), 0xf1f2ed], [zc(r * 0.82, r, 0.2, h - 0.1), 0x9aa1a8], [dome(r * 0.82, h, 1.1), 0x1b2228],
      [zc(r * 1.05, r * 1.05, 0.11, h - 0.62), 0xe6b61c], [zc(r * 1.05, r * 1.05, 0.11, -0.05), 0x8a5a2c], [zc(r * 0.78, r * 0.95, 0.12, -h - 0.04), 0x24272a],
      ...fins(4, [[h - 0.34, r * 0.5], [h - 0.74, r * 0.5], [h - 0.72, r + 0.24]], 0.022, Q, 0xd9dcd6),
      ...fins(4, [[-h + 0.62, r * 0.5], [-h + 0.02, r * 0.5], [-h + 0.02, r + 0.36], [-h + 0.26, r + 0.36]], 0.026, Q, 0xe4e6e0),
      ...fins(4, [[-h + 0.12, r + 0.3], [-h + 0.02, r + 0.3], [-h + 0.02, r + 0.38], [-h + 0.12, r + 0.38]], 0.05, Q, 0x3a3f44)]; }
    else if (type === 'agm') { const r = 0.19; parts = [ // Maverick: dick, klarer Suchkopf, lange Delta-Fluegel, Ruder am Heck
      [zc(r, r, L - 0.3, -0.15), 0xe3e6df], [zc(r, r, 0.08, h - 0.3), 0x5f666c], [dome(r * 0.98, h - 0.26, 0.85), 0x16242c], [dome(r * 0.45, h - 0.22, 1.1), 0x6f98a8],
      [zc(r * 1.03, r * 1.03, 0.12, h - 0.75), 0x6f7d3a], [zc(r * 1.03, r * 1.03, 0.07, -0.2), 0xe6b61c], [zc(r * 0.7, r * 0.92, 0.14, -h - 0.05), 0x24272a],
      ...fins(4, [[h - 0.95, r * 0.5], [-h + 0.42, r * 0.5], [-h + 0.42, r + 0.3], [-h + 0.62, r + 0.3]], 0.03, Q, 0xcfd3cc),
      ...fins(4, [[-h + 0.36, r * 0.5], [-h + 0.04, r * 0.5], [-h + 0.04, r + 0.3], [-h + 0.24, r + 0.3]], 0.03, Q, 0xb9beb6)]; }
    else if (type === 'arm') { const r = 0.125; parts = [ // HARM: lang, Spitzbogen-Nase, Doppeldelta in der Mitte, kleine Heckflossen
      [zc(r, r, L - 0.95, -0.475), 0xf3f3ef], [lathe([[r, h - 0.95], [r * 0.9, h - 0.6], [r * 0.66, h - 0.3], [r * 0.34, h - 0.09], [0, h]]), 0xe4dccb],
      [zc(r * 1.05, r * 1.05, 0.12, h - 1.2), 0xcf3a27], [zc(r * 1.05, r * 1.05, 0.05, h - 1.36), 0x23272b], [zc(r * 1.05, r * 1.05, 0.08, -h + 0.75), 0xe6b61c], [zc(r * 0.75, r * 0.95, 0.14, -h - 0.05), 0x24272a],
      ...fins(4, [[0.72, r * 0.5], [-0.38, r * 0.5], [-0.38, r + 0.4], [-0.16, r + 0.4], [0.26, r + 0.15]], 0.028, Q, 0xdcdfd8),
      ...fins(4, [[-h + 0.5, r * 0.5], [-h + 0.03, r * 0.5], [-h + 0.03, r + 0.27], [-h + 0.24, r + 0.27]], 0.026, Q, 0xcfd3cc)]; }
    else if (type === 'rocket') { const r = 0.075; parts = [ // ungelenkte Rakete: Rohr, dunkler Gefechtskopf, vier Klappflossen
      [zc(r, r, L - 0.4, -0.2), 0x9aa193], [lathe([[r, h - 0.4], [r * 0.85, h - 0.2], [r * 0.4, h - 0.05], [0, h]]), 0x39402d], [zc(r * 1.06, r * 1.06, 0.05, h - 0.45), 0xe6b61c], [zc(r * 0.7, r * 0.9, 0.08, -h - 0.02), 0x24272a],
      ...fins(4, [[-h + 0.3, r * 0.5], [-h, r * 0.5], [-h - 0.06, r + 0.17], [-h + 0.08, r + 0.17]], 0.018, Q, 0x6e756a)]; }
    else if (type === 'bomb') parts = [ // Sprengbombe: tropfenfoermig, gelber Ring, Leitwerk mit Ring
      [lathe([[0, -h + 0.08], [0.09, -h + 0.12], [0.16, -0.75], [0.26, -0.2], [0.28, 0.25], [0.25, 0.7], [0.16, 1.08], [0, h]]), 0x55613d],
      [zc(0.268, 0.287, 0.1, 0.5), 0xe2c22e], [zc(0.2, 0.235, 0.05, 0.92), 0x3c452b], [zc(0.3, 0.3, 0.26, -h + 0.16, true), 0x444d33],
      ...fins(4, [[-0.6, 0.1], [-h + 0.03, 0.05], [-h + 0.03, 0.3], [-0.95, 0.3]], 0.025, Q, 0x4a5436)];
    else if (type === 'cluster') parts = [ // Streubombe: heller Behaelter mit stumpfer Nase, roter Ring, Naehte, Kastenleitwerk
      [zc(0.3, 0.3, 1.5, 0.05), 0xb7bcb1], [dome(0.3, 0.8, 0.75), 0x8b9187], [lathe([[0.1, -h + 0.05], [0.3, -0.7]]), 0x9ea399],
      [zc(0.31, 0.31, 0.12, 0.5), 0xc8402c], [zc(0.308, 0.308, 0.03, 0.1), 0x4a4f48], [zc(0.308, 0.308, 0.03, -0.35), 0x4a4f48], [zc(0.305, 0.305, 1.5, 0.05).scale(0.06, 1.012, 1), 0x4a4f48],
      ...fins(4, [[-0.7, 0.1], [-h + 0.03, 0.1], [-h + 0.03, 0.34], [-0.82, 0.34]], 0.03, Q, 0x7d8378)];
    else if (type === 'bomblet') parts = [ // Tochterbombe: Kugel mit gelbem Ring und Stabilisator
      [new THREE.SphereGeometry(0.15, 10, 8).translate(0, 0, 0.08), 0x4d5638], [zc(0.155, 0.155, 0.05, 0.08), 0xe2c22e], [zc(0.05, 0.03, 0.26, -0.15), 0x777d70], [zc(0.13, 0.13, 0.06, -0.26, true), 0xb9beb4]];
    else if (type === 'small') parts = [ // Kleinbombe aus dem Schacht
      [lathe([[0, -h + 0.02], [0.05, -h + 0.06], [0.12, -0.12], [0.14, 0.14], [0.11, 0.36], [0, h]]), 0x4b5632], [zc(0.132, 0.144, 0.06, 0.2), 0xe2c22e], [zc(0.15, 0.15, 0.14, -h + 0.08, true), 0x3d4629],
      ...fins(4, [[-0.2, 0.05], [-h + 0.02, 0.03], [-h + 0.02, 0.15], [-0.34, 0.15]], 0.018, Q, 0x424b2c)];
    else { // Atom-, Wasserstoff- und Fusionsbombe: dicker Koerper, Warnringe, Kastenleitwerk
      const K = { abomb: [0.44, 0x3b4147, 0xe8c020, 0x2a2e33], hbomb: [0.54, 0xd6d9d2, 0xd03a28, 0x8d938b], fbomb: [0.64, 0x24272c, 0xa050e0, 0x40d8c8] }[type] || [0.44, 0x3b4147, 0xe8c020, 0x2a2e33], r = K[0];
      parts = [[lathe([[0, -h + 0.05], [r * 0.4, -h + 0.1], [r * 0.62, -L * 0.28], [r, -L * 0.08], [r, L * 0.2], [r * 0.84, L * 0.36], [r * 0.45, L * 0.46], [0, h]]), K[1]],
        [zc(r * 1.04, r * 1.04, L * 0.07, L * 0.12), K[2]], [zc(r * 1.04, r * 1.04, L * 0.025, L * 0.02), K[3]], [zc(r * 1.04, r * 1.04, L * 0.025, -L * 0.04), K[2]],
        [zc(r * 0.98, r * 0.98, L * 0.14, -h + L * 0.08, true), K[3]],
        ...fins(4, [[-L * 0.2, r * 0.5], [-h + 0.03, r * 0.3], [-h + 0.03, r * 0.98], [-L * 0.34, r * 0.98]], 0.05, Q, K[3])]; }
    return (ordGeos[type] = ordMerge(parts));
  }
  // Triebwerksflamme fuer Lenkwaffen und Raketen im Flug (gluehender Kern und Flammenkegel am Heck)
  const flameCore = new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false }), flameCone = new THREE.MeshBasicMaterial({ color: 0xff9a30, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  function ordFlame(m, type, k) {
    const f = new THREE.Group(); f.position.z = -ORD_LEN[type] / 2 - 0.1;
    f.add(new THREE.Mesh(new THREE.SphereGeometry(0.16 * k, 8, 6).scale(1, 1, 1.8), flameCore));
    f.add(new THREE.Mesh(new THREE.ConeGeometry(0.2 * k, 1.5 * k, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.75 * k), flameCone));
    m.add(f); m.userData.flame = f;
  }
  // Bremsschirm der Kernwaffen: Kappe mit Bahnen und Fangleinen hinter dem Heck
  let chuteGeo = null;
  function ordChute(m, type) {
    if (!chuteGeo) { const parts = []; for (let k = 0; k < 8; k++) parts.push([new THREE.SphereGeometry(2.4, 2, 6, k * Math.PI / 4, Math.PI / 4, 0, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0, -6.2), k % 2 ? 0xf2f0e8 : 0xe8672a]);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; parts.push([new THREE.CylinderGeometry(0.015, 0.015, 6.6, 3).rotateX(Math.PI / 2).translate(0, 0, -3.1).rotateX(Math.atan2(2.4 * Math.sin(a), 6.2) * 0.98).rotateY(-Math.atan2(2.4 * Math.cos(a), 6.2) * 0.98), 0xd8d4c8]); }
      chuteGeo = ordMerge(parts); }
    const c = new THREE.Mesh(chuteGeo, ordMat); c.position.z = -ORD_LEN[type] / 2; m.add(c);
  }
  function makeShotPools() {
    const mk = (geo, mat, n) => { const a = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m); a.push(m); } return a; };
    const tr = new THREE.BoxGeometry(0.35, 0.35, 16);
    const ord = (type, n, scale, extra) => Array.from({ length: n }, () => { const m = new THREE.Mesh(ordGeo(type), ordMat); m.scale.setScalar(scale); m.visible = false; if (extra) extra(m); scene.add(m); return m; });
    return { round: mk(tr, new THREE.MeshBasicMaterial({ color: 0xffe08a, fog: false }), 90),
      bomb: ord('bomb', 300, 1.15), cluster: ord('cluster', 60, 1.15), bomblet: ord('bomblet', 300, 1.7), small: ord('small', 400, 1.25),
      rocket: ord('rocket', 300, 1.3, (m) => ordFlame(m, 'rocket', 0.6)),
      aam: ord('aam', 24, 1.3, (m) => ordFlame(m, 'aam', 1)), agm: ord('agm', 24, 1.3, (m) => ordFlame(m, 'agm', 1.2)), arm: ord('arm', 24, 1.3, (m) => ordFlame(m, 'arm', 1.1)),
      abomb: ord('abomb', 40, 1.5, (m) => ordChute(m, 'abomb')), hbomb: ord('hbomb', 40, 1.5, (m) => ordChute(m, 'hbomb')), fbomb: ord('fbomb', 40, 1.5, (m) => ordChute(m, 'fbomb')), // viele gleichzeitig: haengen lange am Schirm
      eround: mk(tr, new THREE.MeshBasicMaterial({ color: 0xff5a3a, fog: false }), 120),
      laser: mk(new THREE.BoxGeometry(0.7, 0.7, 30), new THREE.MeshBasicMaterial({ color: 0xff3020, fog: false }), 60),   // Laserbolzen
      rail: mk(new THREE.BoxGeometry(0.5, 0.5, 90), new THREE.MeshBasicMaterial({ color: 0x8ff0ff, fog: false }), 6) };   // Railgun-Geschoss mit langer Spur
  }

  // ---------- oeffentliche Schnittstelle ----------
  // Gelaende, Flugplatz, Strassen und Baeume gehoeren zu einer Insel (Startwert). Wechselt sie, wird alles neu gebaut.
  let worldObjs = [];
  function buildWorld() {
    for (const o of worldObjs) { scene.remove(o); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }
    const before = new Set(scene.children); strips = []; statics = []; craterViews = 0; scorched = false;
    buildTerrain(); buildAirfield(); buildTrees();
    worldObjs = scene.children.filter((o) => !before.has(o)); R.builtSeed = Te.key;
  }
  R.init = function (canvas) {
    // Grafikstufen (gespeichert in sandboxwar.lowgfx, gewaehlt mit ?gfx=high|low|safe): 0 volle Grafik, 1 einfach (keine
    // Schattenkarte, ein Bildpunkt je Pixel), 2 sicher (dazu WebGL 1, keine Kantenglaettung). Verliert der Browser den
    // WebGL-Kontext oder scheitert ein Shader, geht es eine Stufe herunter; kommt der Kontext nicht zurueck, laedt die Seite
    // einmal je Stufe neu (R.gl, R.glInfo melden, was los ist).
    let lvl = 0; try { lvl = +localStorage.getItem('sandboxwar.lowgfx') || 0; } catch (e) { /* kein Speicher */ }
    const store = (v) => { try { if (v) localStorage.setItem('sandboxwar.lowgfx', String(v)); else localStorage.removeItem('sandboxwar.lowgfx'); } catch (e) { /* egal */ } };
    { const m = /[?&]gfx=(high|low|safe)/.exec(location.search); if (m) { lvl = { high: 0, low: 1, safe: 2 }[m[1]]; store(lvl); } }
    const low = lvl > 0, safe = lvl > 1 && !!THREE.WebGL1Renderer;
    renderer = safe ? new THREE.WebGL1Renderer({ canvas, antialias: false }) : new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.gl = { lost: 0, restored: 0, errors: [], low, level: lvl, gpu: '', note: 0, reload: false, store };
    try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); R.gl.gpu = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''); R.gl.v = gl.getParameter(gl.VERSION); R.gl.tex = gl.getParameter(gl.MAX_TEXTURE_SIZE); } catch (e) { /* egal */ }
    canvas.addEventListener('webglcontextlost', () => { R.gl.lost++; R.gl.note++; R.lowGfx();
      if (R.gl.level < 2) store(R.gl.level + 1); // naechster Versuch eine Stufe tiefer
      let n = 0; try { n = +sessionStorage.getItem('sandboxwar.gfxReload') || 0; } catch (e) { n = 9; }
      if (n < 2) { R.gl.reload = true; setTimeout(() => { if (R.gl.restored >= R.gl.lost) { R.gl.reload = false; return; } try { sessionStorage.setItem('sandboxwar.gfxReload', String(n + 1)); } catch (e) { return; } location.reload(); }, 2500); } });
    canvas.addEventListener('webglcontextrestored', () => { R.gl.restored++; R.gl.note++; });
    renderer.debug.onShaderError = (gl, program, vs, fs) => { if (gl.isContextLost()) return; let log = ''; try { log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join(' | '); } catch (e) { /* egal */ }
      if (R.gl.errors.length < 5) R.gl.errors.push(log.replace(/\s+/g, ' ').slice(0, 240)); R.gl.note++; R.lowGfx(); };
    renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc4d9ea, 1500, 15000);
    camera = new THREE.PerspectiveCamera(62, 1, 1.5, 60000);
    scene.add(new THREE.HemisphereLight(0xcfe3f5, 0x6b6a4f, 2.2));
    sun = new THREE.DirectionalLight(0xfff3dc, 2.6); sun.position.copy(SUN_DIR); scene.add(sun);
    // Echte Schatten am Desktop: die Schattenkarte folgt dem eigenen Fahrzeug (840 m Kantenlaenge). Handy: nur der weiche Fleck.
    R.shadowsOK = !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) && !/[?&](shadows=0|touch=1)/.test(location.search); // Handy: nie
    R.shadows = !low && R.shadowsOK;
    if (R.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      const sc = sun.shadow.camera; sc.left = sc.bottom = -420; sc.right = sc.top = 420; sc.near = 10; sc.far = 3000; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.7; scene.add(sun.target); }
    nukeLight = new THREE.PointLight(0xffffff, 0, 1, 0); scene.add(nukeLight); // Licht der Kernexplosion (von Anfang an da: kein Ruckeln beim ersten Einsatz)
    buildWorld();
    fx = makeFx(); shotPools = makeShotPools();
    shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    R.resize(); R.applyGfx(); // gespeicherte Grafikstufe (Einstellungen)
  };
  // Grafikstufe im Spiel (Einstellungen: Auto, High, Low; gespeichert in sandboxwar.gfx). Auto beginnt voll und schaltet herunter,
  // wenn die Bildrate laenger als 3 s unter 50 Bildern/s bleibt (darunter ruckelt es auf jedem Bildschirm sichtbar): 1 Schatten aus,
  // 2 ein Bildpunkt je Pixel, 3 Aufloesung 80 %. Die Stufe gilt bis zum Neuladen.
  R.gfx = { mode: 'auto', step: 0, slow: 0, msg: '', test: /[?&]debug=/.test(location.search) }; // Testseiten (debug=): kein Herunterschalten, Bilder bleiben vergleichbar
  try { const m = localStorage.getItem('sandboxwar.gfx'); if (m === 'high' || m === 'low') R.gfx.mode = m; } catch (e) { /* egal */ }
  R.applyGfx = function () {
    if (!renderer) return;
    const g = R.gfx, low = g.mode === 'low' || R.gl.low, sh = R.shadowsOK && !low && !(g.mode === 'auto' && g.step >= 1);
    const ratio = low || (g.mode === 'auto' && g.step >= 2) ? (g.mode === 'auto' && g.step >= 3 ? 0.8 : 1) : Math.min(window.devicePixelRatio || 1, 2);
    if (sh !== R.shadows) { R.shadows = sh; renderer.shadowMap.enabled = sh; sun.castShadow = sh; scene.traverse((o) => { const m = o.material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; }); }
    if (renderer.getPixelRatio() !== ratio) { renderer.setPixelRatio(ratio); R.resize(); }
  };
  R.setGfx = function (mode) { R.gfx.mode = mode; R.gfx.step = 0; R.gfx.slow = 0; try { localStorage.setItem('sandboxwar.gfx', mode); } catch (e) { /* egal */ } R.applyGfx(); };
  function autoGfx(gap) { // alle halbe Sekunde mit der neuen Bildrate
    const g = R.gfx; if (g.mode !== 'auto' || g.test || R.gl.low || g.step >= 3 || gap > 1500 || document.hidden) { g.slow = 0; return; }
    g.slow = R.fps < 50 ? g.slow + 1 : 0;
    if (g.slow < 6) return;
    g.slow = 0; g.step++; if (g.step === 2 && renderer.getPixelRatio() <= 1) g.step = 3; // schon ein Bildpunkt je Pixel: gleich weiter
    if (g.step === 1 && !R.shadows) g.step = renderer.getPixelRatio() > 1 ? 2 : 3;
    R.applyGfx(); g.msg = g.step === 1 ? 'Graphics: shadows off for a smoother picture' : g.step === 2 ? 'Graphics: one pixel per screen pixel for a smoother picture' : 'Graphics: lower resolution for a smoother picture';
  }
  R.lowGfx = function () { // einfache Grafik: ohne Schattenkarte, ein Bildpunkt je Pixel; bleibt gespeichert (zurueck mit ?gfx=high)
    if (R.gl.low) return; R.gl.low = true; if (!R.gl.level) { R.gl.level = 1; R.gl.store(1); }
    R.shadows = false; renderer.shadowMap.enabled = false; sun.castShadow = false; renderer.setPixelRatio(1);
    scene.traverse((o) => { const m = o.material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; });
    R.resize();
  };
  R.glInfo = function () { // eine Zeile fuer die Anzeige (?gl=1 oder bei einem Problem)
    const g = R.gl, i = renderer.info.render;
    const P = R.perf || {}, q = R.gfx, px = renderer.getPixelRatio();
    return Math.round(R.fps) + ' fps · game ' + (P.sim || 0).toFixed(1) + ' ms, drawing ' + (P.draw || 0).toFixed(1) + ' ms per frame · graphics ' + q.mode + (q.mode === 'auto' && q.step ? ' (step ' + q.step + ')' : '') + ', shadows ' + (R.shadows ? 'on' : 'off') + ', pixel ratio ' + +px.toFixed(2) + ' · ' + (g.gpu || 'unknown GPU') + ' · ' + (g.v || '') + ' · ' + i.calls + ' draw calls, ' + i.triangles + ' triangles' + (g.level > 1 ? ' · safe graphics' : g.low ? ' · simple graphics' : '') + (g.lost ? ' · context lost ' + g.lost + '×, restored ' + g.restored + '×' : '') + (g.errors.length ? ' · shader error: ' + g.errors[0] : '');
  };
  R.resize = function () {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  // Modell aus der Szene nehmen und seinen Speicher auf der Grafikkarte freigeben. Gemeinsam genutzte Geometrien und Materialien
  // duerfen dabei sein: Three.js laedt sie beim naechsten Zeichnen von selbst neu. Texturen bleiben (Zwischenspeicher).
  function drop(o) {
    scene.remove(o);
    o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) for (const x of [].concat(m.material)) x.dispose(); });
  }
  // Neue Welt: alte Zielmodelle und Flugzeuge verwerfen
  R.reset = function () {
    if (R.builtSeed !== Te.key) buildWorld();
    debrisList.length = 0; splinterList.length = 0; if (debris) debris.count = 0; if (splinters) splinters.count = 0; // nichts vom letzten Spiel bleibt liegen
    if (fx) fx.clear(); for (const r of shockRings) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); } shockRings.length = 0;
    for (const k in targetViews) drop(targetViews[k].g);
    for (const k in planes) drop(planes[k]);
    for (const k in wrecks) drop(wrecks[k]);
    for (const n of nukes) { for (const m of n.parts) drop(m); for (const q of n.puffs) drop(q.s); }
    for (const s of scars) drop(s);
    healScenery();
    for (const r of rails) drop(r.g); rails.length = 0; for (const k in beams) { drop(beams[k]); delete beams[k]; }
    targetViews = {}; planes = {}; wrecks = {}; orbit = 0; emitters = []; nukes = []; scars = []; camPos = null; burnViews = 0; felledFor = null;
  };

  // Weltpunkt -> Bildschirm (fuer das HUD)
  const pv = new THREE.Vector3();
  R.project = function (p) {
    pv.set(p.x, p.y, p.z).project(camera);
    return { x: (pv.x * 0.5 + 0.5) * window.innerWidth, y: (-pv.y * 0.5 + 0.5) * window.innerHeight, front: pv.z < 1 && pv.z > -1 };
  };

  const vd = new THREE.Vector3();
  R.viewDir = () => { camera.getWorldDirection(vd); return { x: vd.x, y: vd.y, z: vd.z }; }; // wohin die Kamera schaut
  R.projectDir = (d) => R.project({ x: camera.position.x + d.x * 1000, y: camera.position.y + d.y * 1000, z: camera.position.z + d.z * 1000 }); // Richtung statt Ort (Horizont)

  R.handleEvents = function (events) {
    for (const e of events) {
      if (e.type === 'explosion') explosionFx(e.pos, e.size);
      else if (e.type === 'gun' && e.gun === 'railgun' && e.from) railTrail(e.from, e.dir, e.len);
      else if (e.type === 'treefall') { if (trees && trees.list[e.i]) { const t = trees.list[e.i], y0 = Te.heightAt(t.x, t.z); setTree(e.i, 5); trees.hurt = true; treesDirty(); // Panzer: der Baum zerspringt in Splitter
        spawnSplinters({ x: t.x, y: y0, z: t.z }, t.s); // Holzsplitter fliegen weg
        for (let k = 0; k < 10; k++) { const a = rr() * Math.PI * 2, r = rr() * 4 * t.s; // Nadeln und Zweige
          fx.emit({ x: t.x + Math.cos(a) * r, y: y0 + (4 + rr() * 12) * t.s, z: t.z + Math.sin(a) * r }, { x: Math.cos(a) * 6, y: 2 + rr() * 4, z: Math.sin(a) * 6 }, 1.4, 2.5, 5, [0x2f5a2a, 0x3d6b30, 0x24481f][k % 3], 0.85, false); }
        fx.emit({ x: t.x, y: y0 + 2, z: t.z }, { x: 0, y: 3, z: 0 }, 1.2, 4, 9, 0x8a7350, 0.5, false); } }
      else if (e.type === 'flakburst') { const k = e.big ? 2.2 : 1; fx.emit(e.pos, { x: 0, y: 0, z: 0 }, 0.25 * k, 3, 30 * k, 0xffb040, 0.18, false); fx.emit(e.pos, { x: 0, y: 2, z: 0 }, 0.9 * k, 7, 9 * k, 0x2b2b2b, 1.6, false); } // Flak: kurzer Blitz, dunkle Sprengwolke
      else if (e.type === 'burst') fx.emit(e.pos, { x: 0, y: 0, z: 0 }, 0.5, 6, 26, 0xd8d8d8, 0.6, false);
      else if (e.type === 'hit') fx.emit({ x: e.pos.x + (rr() - 0.5) * 4, y: e.pos.y + rr() * 2, z: e.pos.z + (rr() - 0.5) * 4 }, { x: 0, y: 3, z: 0 }, 0.25, 2, 6, 0xffd070, 1, true);
      else if (e.type === 'nuke') nukeFx(e.pos, e.radius, e.sub);
      else if (e.type === 'puff') fx.emit(e.pos, { x: 0, y: 5, z: 0 }, 0.7, 2, 9, e.water ? 0xdfeef5 : 0x9a8a68, 0.7, false);
      else if (e.type === 'spark') fx.emit({ x: e.pos.x + (rr() - 0.5) * 3, y: e.pos.y + rr() * 2, z: e.pos.z + (rr() - 0.5) * 3 }, { x: 0, y: 4, z: 0 }, 0.2, 2, 5, 0xffe9a0, 1, true);
      else if (e.type === 'destroyed') { explosionFx(e.pos, e.big ? 34 : 20, e.dir); if (e.pos.y - Te.surfaceAt(e.pos.x, e.pos.z) < 20) emitters.push({ pos: e.pos, until: 40, fireEnd: 28, t: 0, size: e.big ? 16 : 9 }); } // in der Luft abgeschossen: nur die Explosion, kein stehendes Feuer und kein Rauch // Rauch 40 s, letzte 15 s duenner
      else if (e.type === 'crash') { // Feuerball, dann brennt das Wrack lange und raucht
        explosionFx(e.pos, 30);
        if (!Te.isWater(e.pos.x, e.pos.z)) emitters.push({ pos: { x: e.pos.x, y: Te.heightAt(e.pos.x, e.pos.z), z: e.pos.z }, until: 90, fireEnd: 50, t: 0, size: 10 });
      }
    }
  };

  const W_AIR = (t) => TF.World.TYPES[t.type].air;
  const q3 = new THREE.Quaternion(), v3 = new THREE.Vector3(), look = new THREE.Vector3();
  function lightAt(pos, dt) { // Schattenkarte mitfuehren, Wellen wandern lassen
    if (R.shadows) { const k = 840 / 2048 * 8; sun.target.position.set(Math.round(pos.x / k) * k, Math.round(pos.y / k) * k, Math.round(pos.z / k) * k); sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 1500); }
    if (R.seaTex) { R.seaTex.offset.x += dt * 0.0012; R.seaTex.offset.y += dt * 0.0007; }
  }
  // Fernstufe der Ziele: Modelle aus vielen Einzelteilen (Panzer, Flak, Waggons ...) zeigen ab LOD_FAR nur noch einen
  // Quader in Groesse und Hauptfarbe des Modells. Alle Quader zusammen sind ein InstancedMesh: ein Zeichenaufruf statt hunderter.
  const LOD_FAR = 1800, LOD_MIN_PARTS = 2, lodTypes = {};
  let lodMesh = null, lodN = 0; const lQ = new THREE.Quaternion(), lE = new THREE.Euler(), lP = new THREE.Vector3(), lS = new THREE.Vector3(), lC = new THREE.Color(), lM = new THREE.Matrix4();
  function lodOf(type, g) {
    if (type in lodTypes) return lodTypes[type];
    let parts = 0, best = null, bestV = 0; g.updateMatrixWorld(true);
    g.traverse((o) => { if (!o.isMesh || !o.geometry) return; parts++; const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), vol = sz.x * sz.y * sz.z; if (vol > bestV && o.material && o.material.color) { bestV = vol; best = o.material.color.getHex(); } });
    if (parts < LOD_MIN_PARTS) return (lodTypes[type] = null);
    const box = new THREE.Box3().setFromObject(g); // Modell steht beim Bau noch im Ursprung, ungedreht
    return (lodTypes[type] = { size: box.getSize(new THREE.Vector3()).multiplyScalar(0.85), center: box.getCenter(new THREE.Vector3()), color: best === null ? 0x555a50 : best });
  }
  const LOD_MAX = 1000; // mehr als W.SPAWN.maxAlive + Wracks
  function lodAdd(v, alive) {
    if (!lodMesh) { lodMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), LOD_MAX); lodMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lodMesh.frustumCulled = false; lodMesh.count = 0; scene.add(lodMesh); }
    if (lodN >= LOD_MAX) return;
    const L = v.lod, g = v.g; lE.set(g.rotation.x, g.rotation.y, g.rotation.z, g.rotation.order); lQ.setFromEuler(lE);
    lP.copy(L.center).applyQuaternion(lQ).add(g.position); lS.copy(L.size);
    lodMesh.setMatrixAt(lodN, lM.compose(lP, lQ, lS)); lodMesh.setColorAt(lodN, lC.setHex(alive ? L.color : 0x1c1a18)); lodN++;
  }
  function lodFlush() { if (!lodMesh) return; lodMesh.count = lodN; lodMesh.instanceMatrix.needsUpdate = true; if (lodMesh.instanceColor) lodMesh.instanceColor.needsUpdate = true; lodN = 0; }
  let tidied = null, fpsT = 0, fpsN = 0; R.fps = 0; // Bilder pro Sekunde, jede halbe Sekunde neu gemittelt (Diagnosezeile)
  R.debug = () => ({ scene, renderer, camera }); // Testhilfe: Messung der Zeichenaufrufe
  R.frame = function (world, localId, dt, camMode) {
    { const now = performance.now(); if (!fpsT) fpsT = now; fpsN++; if (now - fpsT >= 500) { const gap = now - fpsT; R.fps = fpsN * 1000 / gap; fpsT = now; fpsN = 0; autoGfx(gap); } }
    { // Tempoeffekt: der Bildwinkel weitet sich mit der Fahrt (Bodenfahrzeuge stark, Flugzeuge leicht, Booster extra); Fernglas (Skill) verengt ihn
      const me = world.players && world.players[localId], a = me && me.ac; let rush = 0, wide = 0;
      if (a && !a.crashed) { const D = TF.World.craftDef(a.kind), P = TF.Flight.of(a.kind), ground = D.cls === 'ground', v = Math.hypot(a.vel.x, a.vel.y, a.vel.z);
        rush = Math.min(1, Math.max(0, v / (ground ? P.speedMax || 60 : 250) - 0.25) / 0.75); wide = rush * (ground ? 20 : 9) + (a.boost > 0 ? 6 : 0); }
      const k = Math.min(1, (dt || 0.016) * 3); R.rush = (R.rush || 0) + (rush - (R.rush || 0)) * k; R.wide = (R.wide || 0) + (wide - (R.wide || 0)) * k;
      const fov = (62 + R.wide) / (R.zoom || 1); R.fov = fov; if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } }
    while (world.craters && craterViews < world.craters.length) showCrater(world.craters[craterViews++]);
    while (world.burns && burnViews < world.burns.length && terrainGeo) { const b = world.burns[burnViews++]; scorch({ x: b.x, y: 0, z: b.z }, b.r); } // verbrannte Erde, auch die einer uebernommenen Welt
    if (felledFor !== world && trees) { felledFor = world; let n = 0; for (const i in world.felled || {}) if (trees.list[i] && trees.list[i].state !== 5) { setTree(+i, 5); n++; } if (n) { trees.hurt = true; treesDirty(); } } // umgefahrene Baeume einer uebernommenen Welt
    // Ziele
    for (const t of (world.allies || []).concat(world.targets)) { // eigene Flak (world.allies) wie die Ziele zeichnen
      let v = targetViews[t.id];
      if (!v) { v = targetViews[t.id] = { g: cast(targetModel(t.type, t.id)), alive: true }; v.g.name = 'T:' + t.type; v.lod = lodOf(t.type, v.g); scene.add(v.g); }
      v.g.position.set(t.x, t.y, t.z); v.g.rotation.y = t.heading;
      if ((t.type === 'radar' || t.type === 'flak' || t.type === 'flakwagen' || t.type === 'radarcar') && t.alive) { const d = v.g.getObjectByName('dish'); if (d) d.rotation.y = world.time * (t.type === 'flak' ? 4 : t.type === 'radarcar' ? 2.2 : 1.5); }
      if (t.type === 'heli') { const r = v.g.getObjectByName('rotor'), tr = v.g.getObjectByName('tailrotor'); if (tr && t.alive) tr.rotation.x = world.time * 40; if (r && t.alive) r.rotation.y = world.time * 25; if (t.alive) v.g.rotation.z = 0.12; }
      if (t.type === 'jet' && t.alive) v.g.rotation.z = 0.35;
      if (v.alive && !t.alive) { // Wrack: Fahrzeuge verkohlt und schief, Gebaeude als Truemmerhaufen
        v.alive = false;
        if (W_AIR(t)) { v.g.rotation.z = 0.7; v.g.traverse((o) => { if (o.material) o.material = lambert(0x1c1a18); }); if (t.y - Te.surfaceAt(t.x, t.z) > 20) v.airGone = true; } // in der Luft zerplatzt: kein Wrack, das schwebt
        else if (['panzer', 'lkw', 'flak', 'radarcar', 'jagdpanzer', 'lok', 'waggon', 'flakwagen', 'kanonenwagen'].includes(t.type)) { v.g.rotation.z = 0.12; v.g.rotation.x = -0.06; v.g.traverse((o) => { if (o.material) o.material = lambert(0x1c1a18); }); const tur = v.g.getObjectByName('dish'); if (tur) tur.rotation.z = 0.5; }
        else { drop(v.g); v.g = cast(rubbleModel(t.type, t.id)); scene.add(v.g); v.g.position.set(t.x, t.y, t.z); v.g.rotation.y = t.heading; }
      }
      const shown = t.alive || (W_AIR(t) ? !v.airGone : !Te.inCrater(t.x, t.z, 0.9)); // Wrack im Krater oder in der Luft zerplatzt: weg
      const far = !!v.lod && shown && (t.x - camera.position.x) ** 2 + (t.y - camera.position.y) ** 2 + (t.z - camera.position.z) ** 2 > (LOD_FAR * (R.zoom || 1)) ** 2;
      v.g.visible = shown && !far; if (far) lodAdd(v, t.alive); // Fernstufe: weit weg ein einfacher Koerper statt des Modells aus vielen Teilen
    }
    lodFlush();
    if (world.targets !== tidied) { tidied = world.targets; const ids = new Set(world.targets.concat(world.allies || []).map((t) => String(t.id))); for (const k in targetViews) if (!ids.has(k)) { drop(targetViews[k].g); delete targetViews[k]; } } // weggeraeumte Wracks (W.tidy)
    // Flugzeuge
    for (const k in planes) if (!world.players[k]) { drop(planes[k]); delete planes[k]; } // Mitspieler gegangen
    for (const k in wrecks) if (!world.players[k] || !world.players[k].ac.crashed) { drop(wrecks[k]); delete wrecks[k]; } // wieder im Hangar: beim naechsten Absturz entsteht ein neues Wrack
    for (const id in world.players) {
      const p = world.players[id], ac = p.ac;
      let m = planes[id];
      if (m && m.userData.craft !== (p.craft || 'jet')) { drop(m); m = null; } // Fluggeraet gewechselt
      if (!m) { m = planes[id] = cast(planeModel(p.craft)); m.userData.craft = p.craft || 'jet'; scene.add(m); }
      m.position.set(ac.pos.x, ac.pos.y, ac.pos.z);
      if (ac.hull) { // Panzer (beide): Wanne nach Gelaende, Turm und Rohr nach der Zielrichtung
        m.quaternion.set(ac.hull.x, ac.hull.y, ac.hull.z, ac.hull.w);
        if (m.userData.turret) { m.userData.turret.rotation.y = ac.turret || 0; m.userData.gun.rotation.x = (ac.elev || 0) - M.toEuler(ac.hull).pitch; }
      } else m.quaternion.set(ac.q.x, ac.q.y, ac.q.z, ac.q.w);
      if (m.userData.wheels) { // Zweirad: kippt um die Aufstandslinie, Raeder drehen mit der Fahrt
        const h = m.userData.pivot, up = M.rot(ac.q, { x: 0, y: 1, z: 0 });
        m.position.set(ac.pos.x + up.x * h, ac.pos.y - h + up.y * h, ac.pos.z + up.z * h);
        for (const w of m.userData.wheels) w.rotation.x -= ((ac.spd || 0) * dt) / m.userData.wheelR;
        if (m.userData.bounce) { const u = m.userData, v = Math.min(1, Math.abs(ac.spd || 0) / 12); u.bt = (u.bt || 0) + dt * (8 + 10 * v); // Klapperkiste: hopst beim Fahren, der Schal flattert
          u.bounce.position.y = 0.012 + v * 0.035 * Math.abs(Math.sin(u.bt)); u.bounce.rotation.x = v * 0.025 * Math.sin(u.bt * 0.7);
          if (u.scarf) { u.scarf.rotation.y = Math.sin(u.bt * 2.3) * (0.1 + 0.3 * v); u.scarf.rotation.x = -0.15 * v; } }
      }
      { // Fahrwerk und Klappen fahren sichtbar ein und aus
        const u = m.userData, step = (k, want, rate) => (k === undefined || R.snapAnim ? want : k + M.clamp(want - k, -rate * dt, rate * dt));
        u.gearK = step(u.gearK, ac.gear ? 1 : 0, 1 / 2.2);
        const e = u.gearK * u.gearK * (3 - 2 * u.gearK); // weich anfahren und abbremsen
        u.legs.forEach((L, i) => { L.rotation.x = (1 - e) * (i === 0 ? 1.5 : 1.42); });
        { // Duesen: gluehen mit dem Schub, bei Vollschub schaut eine Flamme heraus
          const thr = ac.crashed ? 0 : ac.throttle, fl = 0.85 + 0.15 * Math.sin(performance.now() / 37 + (id.length || 0));
          u.thrK = u.thrK === undefined || R.snapAnim ? thr : u.thrK + (thr - u.thrK) * Math.min(1, 3 * dt);
          const k = u.thrK, c1 = new THREE.Color(0x3a0a00), c2 = new THREE.Color(0xff6a1a), c3 = new THREE.Color(0xffe6a8);
          const col = k < 0.6 ? c1.lerp(c2, k / 0.6) : c2.lerp(c3, (k - 0.6) / 0.4);
          u.nozzles.forEach((n) => {
            n.glow.material.color.copy(col).multiplyScalar(0.25 + 0.75 * k);
            n.halo.material.opacity = Math.max(0, k - 0.35) * 0.5 * fl;
            const f = Math.max(0, (k - 0.78) / 0.22); n.flame.visible = f > 0.02;
            if (n.flame.visible) n.flame.scale.set(0.8 + 0.2 * f, 0.8 + 0.2 * f, (0.4 + 1.1 * f) * fl);
          });
        }
        // Ruder folgen den Steuereingaben (weich nachgefuehrt)
        const li = p.lastInput || {}, sm = (k, v) => (k === undefined || R.snapAnim ? v : k + (v - k) * Math.min(1, 10 * dt));
        u.pitchK = sm(u.pitchK, ac.crashed ? 0 : M.clamp(li.pitch || 0, -1, 1)); u.rollK = sm(u.rollK, ac.crashed ? 0 : M.clamp(li.roll || 0, -1, 1)); u.yawK = sm(u.yawK, ac.crashed ? 0 : M.clamp(li.yaw || 0, -1, 1));
        u.elevators.forEach((E) => { E.rotation.x = -u.pitchK * 0.45; });           // ziehen: Hinterkante hoch
        u.ailerons.forEach((A, i) => { A.rotation.x = (i ? -1 : 1) * u.rollK * 0.4; }); // rechts rollen: rechtes Ruder hoch, linkes runter
        u.rudders.forEach((Rd) => { Rd.rotation.y = u.yawK * 0.45; });                 // rechts treten: Hinterkante nach rechts
        u.bayK = step(u.bayK, p.bayOpen > 0 ? 1 : 0, 1 / 0.45); // Schachtklappen
        u.bayDoors.forEach((D, i) => { D.rotation.z = (i ? 1 : -1) * u.bayK * 1.45; });
        if (u.jets) { const pw = ac.crashed ? 0 : (ac.rotor === undefined ? 1 : ac.rotor) * (0.45 + 0.9 * (ac.throttle || 0)); // Telefonzelle: Duesenflammen mit dem Schub, leicht flackernd
          for (const f of u.jets) { const k = pw * (0.85 + 0.15 * Math.random()); f.visible = k > 0.05; f.scale.set(0.8 + 0.3 * k, k, 0.8 + 0.3 * k); } }
        if (u.rotor) { u.rotorW = ac.crashed ? Math.max(0, (u.rotorW || 0) - dt) : ac.rotor === undefined ? 1 : ac.rotor; // Rotor dreht mit seiner Drehzahl // Rotor laeuft mit dem Schub hoch
          u.rotor.rotation.y -= u.rotorW * 28 * dt; u.tailRotor.rotation.x += u.rotorW * 60 * dt; u.disc.material.opacity = 0.14 * u.rotorW; }
      }
      m.userData.stores.forEach((s, i) => {
        const t = p.stations[i], has = p.left[i] > 0;
        const nk = TF.World.STORES[t].nuke;
        const n = Math.min(p.left[i], TF.World.STORES[t].n), multi = n >= 2; // Bomben bis 4 (2 x 2), Lenkwaffen bis 3 (Dreieck)
        const isMis = t === 'agm' || t === 'arm' || t === 'aam', isOrd = isMis || t === 'bomb' || t === 'cluster' || !!nk;
        for (const k2 in s.ord) if (k2 !== t || !has) for (const o of s.ord[k2]) o.visible = false;
        if (has && isOrd) { // Bomben bis 4 (2 x 2), Lenkwaffen bis 4 nebeneinander und darunter
          const pos = isMis ? (n >= 4 ? [[-0.3, 0], [0.3, 0], [-0.3, -0.4], [0.3, -0.4]] : n >= 3 ? [[-0.32, 0], [0.32, 0], [0, -0.42]] : multi ? [[-0.3, 0], [0.3, 0]] : [[0, 0]])
            : (n >= 3 ? [[-0.3, -1.0], [0.3, -1.0], [-0.3, 1.05], [0.3, 1.05]] : multi ? [[-0.36, 0], [0.36, 0]] : [[0, 0]]);
          s.ordGet(t).forEach((o, k) => { o.visible = k < n; o.scale.setScalar(isMis || !multi ? 1 : 0.72); const q = pos[k] || [0, 0];
            o.position.x = s.x + q[0]; if (isMis) o.position.y = s.y + q[1]; else o.position.z = -0.6 + q[1]; }); }
        s.pod.visible = has && t === 'rockets';
        s.tank.visible = has && t === 'tank';
        s.boost.visible = t === 'boost';
        if (t === 'boost') { const on = ac.boost > 0 && !ac.crashed, b = s.boost.userData, fl = 0.85 + 0.15 * Math.sin(performance.now() / 29 + i);
          b.flame.visible = on; if (on) b.flame.scale.set(1, 1, (1.6 + 0.9 * fl)); b.glow.material.color.setHex(on ? 0xcfe8ff : p.boost > 0 ? 0x2a4a70 : 0x202428); }
        const on = has && (t === p.bombW || t === p.misW) && !ac.crashed, pulse = 0.8 + 0.35 * Math.sin(performance.now() / 140); // gewaehlte Waffe: rotes Licht hinten
        for (const o of [s.pod, ...(has && isOrd ? s.ord[t] : [])]) { const a = o.getObjectByName('armed'); if (a) { a.visible = on; if (on) a.children[1].scale.setScalar(pulse); } }
      });
      m.visible = !ac.crashed && !(id === localId && (camMode === 'cockpit' || camMode === 'down'));
      if (p.beamTo && !ac.crashed) beamFx(id, M.add(ac.pos, M.rot(ac.q, { x: 0, y: -0.6, z: -9 })), p.beamTo, p.beamHit); else if (beams[id]) beamFx(id, null);
      if (ac.crashed && !wrecks[id]) { wrecks[id] = cast(wreckModel(ac, Object.keys(wrecks).length + 7)); scene.add(wrecks[id]); }
      if (dt && !ac.crashed && p.hp < 45 && rr() < 0.5) { // beschaedigt: Rauchfahne, bei schwerem Schaden mit Feuer
        const b = M.add(ac.pos, M.rot(ac.q, { x: 1.5, y: 1.1, z: 5 }));
        fx.emit(b, { x: 0, y: 2, z: 0 }, 2.2, 2, 10, 0x1f1d1b, 0.55, false);
        if (p.hp < 20) fx.emit(b, { x: 0, y: 0, z: 0 }, 0.15, 2, 3, 0xff7a20, 0.9, true);
      }
      if (dt && !ac.crashed && ac.throttle > 0.6 && rr() < 0.25) { // Abgasschleier
        const b = M.add(ac.pos, M.rot(ac.q, { x: 0, y: 1.1, z: 6 }));
        fx.emit(b, { x: 0, y: 0, z: 0 }, 0.5, 1.5, 4, 0x555555, 0.12, false);
      }
    }
    // Geschosse
    const used = {}; for (const k in shotPools) used[k] = 0;
    for (const s of world.shots) {
      const pk = s.kind === 'round' && s.vis && s.vis !== 'round' ? s.vis : s.kind === 'missile' ? (shotPools[s.sub] ? s.sub : 'aam') : s.kind === 'nuke' ? (shotPools[s.sub] ? s.sub : 'abomb') : s.kind, m = shotPools[pk] && shotPools[pk][used[pk]];
      if (!m) continue;
      used[pk]++;
      m.visible = true; m.position.set(s.pos.x, s.pos.y, s.pos.z);
      const falling = s.kind === 'missile' && s.drop > 0; // Action cam: Triebwerk noch aus, Nase bleibt nach vorn
      const lv = falling ? TF.World.shotNose(s) : s.vel; look.set(s.pos.x + lv.x, s.pos.y + lv.y, s.pos.z + lv.z); m.lookAt(look);
      if (s.kind === 'nuke') m.rotation.set(Math.PI / 2, 0, 0); // haengt senkrecht am Bremsschirm (Modell mit Kappe und Leinen)
      else if (s.kind === 'bomb' || s.kind === 'cluster' || s.kind === 'small' || s.kind === 'bomblet') m.rotateZ((s.pos.x + s.pos.z) * 0.05); // jede Bombe liegt etwas anders gerollt
      if (m.userData.flame) { m.userData.flame.visible = !falling && (s.kind !== 'rocket' || s.burn > 0); m.userData.flame.scale.z = 0.8 + 0.4 * rr(); }
      if (dt && !falling && (s.kind === 'missile' || (s.kind === 'rocket' && s.burn > 0))) { // in der Pause (dt 0) keine neuen Teilchen // Rauchspur und Gluehen am Heck (nicht in der Mitte, sonst verdeckt das Gluehen das Modell)
        const sp = Math.hypot(s.vel.x, s.vel.y, s.vel.z) || 1, back = (ORD_LEN[pk] || 2) * 0.5 * m.scale.x + 0.9, tail = { x: s.pos.x - s.vel.x / sp * back, y: s.pos.y - s.vel.y / sp * back, z: s.pos.z - s.vel.z / sp * back }, big = s.kind === 'missile';
        const pt = (puffT.get(s) || 0) + (dt || 0.016); // Rauch hoechstens 45-mal je Sekunde, egal wie schnell der Bildschirm ist
        if (pt >= 1 / 45 || !puffT.has(s)) { puffT.set(s, Math.min(pt - 1 / 45, 1 / 45) > 0 ? pt - 1 / 45 : 0); fx.emit(tail, { x: 0, y: big ? 1.5 : 1, z: 0 }, big ? 2.2 : 1.1, big ? 1.6 : 1.2, big ? 8 : 5, big ? 0xe4e4e4 : 0xd8d8d8, big ? 0.55 : 0.5, false); }
        else puffT.set(s, pt);
        fx.emit(tail, { x: 0, y: 0, z: 0 }, 0.08, big ? 2.2 : 1.5, big ? 2.2 : 1.5, 0xffc060, 1, true);
      }
    }
    for (const k in used) for (let i = used[k]; i < shotPools[k].length; i++) shotPools[k][i].visible = false;
    // Rauchsaeulen
    for (let i = emitters.length - 1; i >= 0; i--) {
      const e = emitters[i];
      e.until -= dt; e.t -= dt;
      if (e.until <= 0) { emitters.splice(i, 1); continue; } // ausgebrannt: Rauch hoert auf
      if (e.t <= 0) {
        const fade = Math.min(1, e.until / 15); // zum Ende hin duenner und seltener
        e.t = 0.22 / Math.max(0.3, fade);
        fx.emit({ x: e.pos.x + (rr() - 0.5) * 4, y: e.pos.y + 2, z: e.pos.z + (rr() - 0.5) * 4 }, { x: 4 + rr() * 3, y: 11 + rr() * 5, z: rr() * 3 }, 5.5, e.size * 0.6 * (0.5 + 0.5 * fade), e.size * 3.2 * (0.5 + 0.5 * fade), 0x1f1d1b, 0.6 * fade, false);
        if (e.until > (e.fireEnd || 60)) fx.emit({ x: e.pos.x, y: e.pos.y + 1.5, z: e.pos.z }, { x: 0, y: 5, z: 0 }, 0.5, e.size * 0.5, e.size, 0xff7a20, 0.9, true);
      }
    }
    fx.update(dt); stepNukes(dt); stepRails(dt); stepDebris(dt);

    // Kamera
    const me = world.players[localId];
    if (me) {
      const ac = me.ac, f = M.rot(ac.q, { x: 0, y: 0, z: -1 }), u = M.rot(ac.q, { x: 0, y: 1, z: 0 });
      if (!R.follow || R.show !== undefined) R.timeScale = 1;
      if (R.follow && R.show === undefined) { // Geschoss-Kamera (K): hinter Bombe oder Rakete her, nach dem Einschlag stehen bleiben
        const fo = R.follow, v = M.len(fo.vel) || 1, d = fo.drop || M.mul(fo.vel, 1 / v);
        fo.t = (fo.t || 0) + dt; // echte Zeit (die Simulation laeuft waehrend des Vorbeiflugs in Zeitlupe)
        // Actionkamera fuer Raketen: erst 50 m vor dem Fahrzeug schraeg zurueckschauen, die Rakete zischt vorbei,
        // dann jagt die Kamera hinterher und setzt sich knapp ueber und hinter die Rakete
        if (fo.intro === undefined) {
          const side = M.norm({ x: -f.z, y: 0, z: f.x });
          fo.intro = fo.kind === 'bomb' || fo.kind === 'cluster' || fo.kind === 'small' || fo.kind === 'nuke' ? null
            : { x: fo.pos.x + d.x * 45 + side.x * 12, y: fo.pos.y + d.y * 45 + 5, z: fo.pos.z + d.z * 45 + side.z * 12 }; // vor der Rakete, schraeg zur Seite
          if (fo.intro) { fo.intro.y = Math.max(fo.intro.y, Te.surfaceAt(fo.intro.x, fo.intro.z) + 3); fo.cam = Object.assign({}, fo.intro); fo.origin = { x: fo.pos.x, y: fo.pos.y, z: fo.pos.z }; }
        }
        if (fo.drop && fo.intro) { const o = fo.origin; for (const k of ['x', 'y', 'z']) { fo.intro[k] += fo.pos[k] - o[k]; o[k] = fo.pos[k]; } fo.lit = fo.t; } // faellt noch: Kamera bleibt vor der Rakete, der Vorbeiflug zaehlt erst ab der Zuendung
        const passed = fo.intro ? (fo.pos.x - fo.intro.x) * d.x + (fo.pos.y - fo.intro.y) * d.y + (fo.pos.z - fo.intro.z) * d.z : 1;
        if (fo.intro && !fo.swoop && (passed > 30 || fo.t - (fo.lit || 0) > 2.2)) fo.swoop = fo.t; // vorbei: hinterher
        // Einschlag von aussen: kurz vor dem Ziel springt die Kamera neben das Ziel und kreist langsam darum (auch nach dem Einschlag)
        if (fo.tgt && fo.swoop && !fo.hold && !fo.orbit && M.len(M.sub(fo.tgt, fo.pos)) / v < 1.8) { // frueh genug, damit man die Rakete anfliegen sieht
          const app = M.norm({ x: fo.tgt.x - fo.pos.x, y: 0, z: fo.tgt.z - fo.pos.z }), R0 = 70 + (fo.tgt.r || 6) * 3; // weit weg: Rakete und Ziel zugleich im Bild
          const c = { x: fo.tgt.x + app.z * R0 * 0.75 + app.x * R0 * 0.65, z: fo.tgt.z - app.x * R0 * 0.75 + app.z * R0 * 0.65 }; // jenseits des Ziels und seitlich: die Rakete fliegt auf die Kamera zu
          fo.orbit = { c: { x: fo.tgt.x, y: fo.tgt.y, z: fo.tgt.z }, a: Math.atan2(c.z - fo.tgt.z, c.x - fo.tgt.x), r: Math.hypot(c.x - fo.tgt.x, c.z - fo.tgt.z), h: 16 + (fo.tgt.r || 6), t0: fo.t, outro: true };
        }
        if (fo.hold && !fo.orbit) fo.orbit = { c: { x: fo.pos.x, y: fo.pos.y, z: fo.pos.z }, a: Math.atan2((fo.cam ? fo.cam.z : fo.pos.z + 1) - fo.pos.z, (fo.cam ? fo.cam.x : fo.pos.x) - fo.pos.x), r: 42, h: 14, t0: fo.t }; // ohne Ziel: um die Einschlagstelle kreisen
        R.timeScale = fo.drop ? 1 : !(fo.orbit && fo.orbit.outro) && fo.intro && !fo.hold ? (!fo.swoop ? 0.2 : Math.min(1, 0.2 + (fo.t - fo.swoop) / 0.6)) : 1; // Zeitlupe beim Abschuss (20 %), Einschlag in voller Fahrt // Zeitlupe beim Vorbeizischen und kurz vor dem Einschlag
        if (fo.orbit && fo.orbit.outro && fo.tgt && !fo.hold) fo.orbit.c = { x: fo.tgt.x, y: fo.tgt.y, z: fo.tgt.z }; // das Ziel faehrt weiter: Kamera kreist mit
        if (fo.orbit) { const o = fo.orbit, a = o.a + (fo.t - o.t0) * 0.35, x = o.c.x + Math.cos(a) * o.r, z = o.c.z + Math.sin(a) * o.r;
          fo.cam = { x, y: Math.max(o.c.y + o.h, Te.surfaceAt(x, z) + 3), z }; camera.position.set(fo.cam.x, fo.cam.y, fo.cam.z); camera.up.set(0, 1, 0);
          if (o.outro && !fo.hold) camera.lookAt(o.c.x + (fo.pos.x - o.c.x) * 0.3, o.c.y + (fo.pos.y - o.c.y) * 0.3, o.c.z + (fo.pos.z - o.c.z) * 0.3); else camera.lookAt(o.c.x, o.c.y, o.c.z); camPos = null; } // vor dem Einschlag: Blick zwischen Ziel und anfliegender Rakete
        else if (fo.intro && !fo.swoop && !fo.hold) { // Start: die Kamera kreist langsam um die abschiessende Einheit, die Rakete zischt vorbei
          const a = fo.t * 0.35, dx = fo.intro.x - fo.origin.x, dz = fo.intro.z - fo.origin.z, ca = Math.cos(a), sa = Math.sin(a), c0 = ac.pos; // um die aktuelle Position der Einheit (sie faehrt/fliegt weiter)
          const x = c0.x + dx * ca - dz * sa, z = c0.z + dx * sa + dz * ca;
          camera.position.set(x, Math.max(c0.y + (fo.intro.y - fo.origin.y), Te.surfaceAt(x, z) + 3), z); camera.up.set(0, 1, 0); camera.lookAt(fo.pos.x, fo.pos.y, fo.pos.z); fo.cam = { x, y: camera.position.y, z }; camPos = null; }
        else if (!fo.hold || !fo.cam) {
          const want = { x: fo.pos.x - d.x * 16, y: fo.pos.y - d.y * 16 + 4.5, z: fo.pos.z - d.z * 16 };
          const k = !fo.cam ? 1 : fo.swoop ? Math.min(1, Math.pow((fo.t - fo.swoop) / 0.7, 2)) : Math.min(1, 6 * dt); // hinterherjagen, nach 0,7 s fest hinter der Rakete
          fo.cam = fo.cam ? { x: fo.cam.x + (want.x - fo.cam.x) * k, y: fo.cam.y + (want.y - fo.cam.y) * k, z: fo.cam.z + (want.z - fo.cam.z) * k } : want;
          fo.cam.y = Math.max(fo.cam.y, Te.surfaceAt(fo.cam.x, fo.cam.z) + 3);
        }
        if (!fo.orbit && !(fo.intro && !fo.swoop && !fo.hold)) {
          camera.position.set(fo.cam.x, fo.cam.y, fo.cam.z); camera.up.set(0, 1, 0);
          if (fo.hold) camera.lookAt(fo.pos.x, fo.pos.y, fo.pos.z); else camera.lookAt(fo.pos.x + d.x * 40, fo.pos.y + d.y * 40 - 2, fo.pos.z + d.z * 40); // Rakete unten im Bild, das Ziel davor
          camPos = null; }
      } else if (R.lookBack && !ac.crashed && R.show === undefined) { // Rueckblick: Kamera vor dem Flugzeug, Blick nach hinten
        const p = M.add(ac.pos, M.add(M.mul(f, 34), { x: 0, y: 9, z: 0 }));
        camera.position.set(p.x, Math.max(p.y, Te.surfaceAt(p.x, p.z) + 2.5), p.z); camera.up.set(0, 1, 0);
        camera.lookAt(ac.pos.x - f.x * 120, ac.pos.y - f.y * 120 - 12, ac.pos.z - f.z * 120); camPos = null;
      } else if (camMode === 'down' && !ac.crashed) { // Blick senkrecht nach unten aus dem Rumpf (Bombenvisier); Bildoberkante = Flugrichtung
        // Mit gewaehlter Bombe schwenkt der Blick zum vorhergesagten Einschlag (hoechstens 60 Grad nach vorn), sonst senkrecht nach unten
        const hf = M.norm({ x: f.x, y: 0, z: f.z }), p = M.add(ac.pos, { x: 0, y: -2.2, z: 0 }), pl = world.players[localId];
        let tilt = 0;
        if (pl && pl.bombW && TF.World.count(pl, pl.bombW) > 0) { const hit = TF.World.predictBomb(ac, pl.bombW);
          if (hit) { const ahead = (hit.x - p.x) * hf.x + (hit.z - p.z) * hf.z; tilt = M.clamp(Math.atan2(ahead, Math.max(1, p.y - hit.y)), 0, 1.05); } }
        R.downTilt = R.downTilt === undefined || R.snapAnim ? tilt : R.downTilt + (tilt - R.downTilt) * Math.min(1, 3 * dt);
        const look = { x: hf.x * Math.sin(R.downTilt), y: -Math.cos(R.downTilt), z: hf.z * Math.sin(R.downTilt) };
        camera.position.set(p.x, p.y, p.z); camera.up.set(hf.x, 0, hf.z); camera.lookAt(p.x + look.x * 100, p.y + look.y * 100, p.z + look.z * 100); camPos = null;
      } else if (camMode === 'cockpit' && !ac.crashed) {
        const eye = TF.World.craftDef(ac.kind).view.eye, p = M.add(ac.pos, M.add(M.mul(u, eye[0]), M.mul(f, eye[1]))); // Schiff: Blick von der Bruecke
        camera.position.set(p.x, p.y, p.z); camPos = null;
        if (R.aim) { camera.up.set(u.x, u.y, u.z); camera.lookAt(p.x + R.aim.x * 100, p.y + R.aim.y * 100, p.z + R.aim.z * 100); } // Blick der Maus, Horizont rollt mit
        else camera.quaternion.set(ac.q.x, ac.q.y, ac.q.z, ac.q.w);
      } else {
        if (ac.crashed) orbit += dt * 0.18; else orbit = Math.atan2(-f.x, -f.z); // Startwinkel = hinter dem Flugzeug
        if (R.show !== undefined && !ac.crashed) { // Testansicht: Flugzeug von schraeg aussen
          const a = R.show, d = R.showDist || 19;
          camera.position.set(ac.pos.x + Math.sin(a) * d, ac.pos.y + (R.showUp || 3.5), ac.pos.z + Math.cos(a) * d); camera.up.set(0, 1, 0); camera.lookAt(ac.pos.x, ac.pos.y, ac.pos.z);
          R.sky.position.copy(camera.position); lightAt(ac.pos, dt); renderer.render(scene, camera); return;
        }
        let fl = ac.crashed ? { x: -Math.sin(orbit), y: 0, z: -Math.cos(orbit) } : f;
        if (R.aim && !ac.crashed) fl = R.aim; // am PC: die Kamera schaut dorthin, wohin die Maus zeigt (R.aim, von main.js gesetzt)
        const V = TF.World.craftDef(ac.kind).view, low = TF.World.craftDef(ac.kind).cls === 'ground' && !ac.crashed ? (R.rush || 0) : 0, far = ac.crashed ? V.farCrash : V.far * (1 - 0.18 * low); // Bodenfahrzeuge: bei Tempo rueckt die Kamera naeher und tiefer // Verfolgersicht weiter hinten und hoeher: mehr Boden und Lasten im Bild
        const want = { x: ac.pos.x - fl.x * far, y: ac.pos.y - fl.y * far + (ac.crashed ? 16 : V.up * (1 - 0.35 * low)), z: ac.pos.z - fl.z * far };
        const k = camPos ? Math.min(1, 7 * dt) : 1;
        camPos = camPos || want;
        camPos = { x: camPos.x + (want.x - camPos.x) * k, y: camPos.y + (want.y - camPos.y) * k, z: camPos.z + (want.z - camPos.z) * k };
        camPos.y = Math.max(camPos.y, Te.surfaceAt(camPos.x, camPos.z) + (low > 0 ? 1.4 : 2.5));
        camera.position.set(camPos.x, camPos.y, camPos.z);
        camera.up.set(0, 1, 0);
        if (ac.crashed) camera.lookAt(ac.pos.x + fl.x * 8, Te.heightAt(ac.pos.x, ac.pos.z) + 1, ac.pos.z + fl.z * 8);
        else if ((R.zoom || 1) > 1) camera.lookAt(ac.pos.x + fl.x * 1200, ac.pos.y + fl.y * 1200, ac.pos.z + fl.z * 1200); // Fernglas: genau auf den Zielpunkt der Waffe (sonst wandert das Zielkreuz mit der Vergroesserung aus dem Bild)
        else camera.lookAt(ac.pos.x + fl.x * 50, ac.pos.y + fl.y * 50 - 5, ac.pos.z + fl.z * 50);
      }
      R.sky.position.copy(camera.position);
      const gy = Te.surfaceAt(ac.pos.x, ac.pos.z), agl = ac.pos.y - gy;
      lightAt(ac.pos, dt);
      shadow.visible = !R.shadows && !ac.crashed && agl < 400;
      shadow.position.set(ac.pos.x, gy + 0.3, ac.pos.z); shadow.scale.setScalar(6 + agl * 0.02); shadow.material.opacity = 0.38 * (1 - agl / 400);
    }
    renderer.render(scene, camera);
  };
})();
