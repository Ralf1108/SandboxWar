// Tiefflug – Anzeigen auf einem 2D-Canvas ueber dem 3D-Bild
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
  H.say = function (text, secs) { message = { text, until: performance.now() + (secs || 5) * 1000 }; };

  function buildMap() { // Inselkarte einmal vorzeichnen
    map = document.createElement('canvas'); map.width = map.height = 128;
    const c = map.getContext('2d'), img = c.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const h = Te.heightAt((i / 127 - 0.5) * Te.SIZE, (j / 127 - 0.5) * Te.SIZE), k = (j * 128 + i) * 4;
      const land = h > 0.3, v = Math.min(1, Math.max(0, h) / 350);
      img.data[k] = land ? 70 + v * 90 : 20; img.data[k + 1] = land ? 100 + v * 60 : 50; img.data[k + 2] = land ? 50 + v * 70 : 80; img.data[k + 3] = land ? 215 : 150;
    }
    c.putImageData(img, 0, 0);
  }

  function text(s, x, y, color, size, align) {
    g.font = `600 ${size || 14}px ui-monospace, Consolas, monospace`; g.textAlign = align || 'left';
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(s, x, y);
    g.fillStyle = color || GREEN; g.fillText(s, x, y);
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
  function caption(x, y, R, big, small2, col, small) {
    text(big, x, y + R + (small ? 13 : 17), col || GREEN, small ? 11 : 13, 'center');
    if (small2) text(small2, x, y + R + (small ? 25 : 32), GREEN, small ? 9 : 11, 'center');
  }
  // Fahrtmesser: 0 bis 900 km/h ueber 300 Grad, gruener Bereich 250-700, rote Marke 800
  function gaugeSpeed(x, y, R, kmh, small) {
    dial(x, y, R);
    const a0 = Math.PI * 0.667, span = Math.PI * 1.667, ang = (v) => a0 + span * M.clamp(v / 900, 0, 1);
    arcBand(x, y, R, ang(250), ang(700), 'rgba(90,200,110,.85)'); arcBand(x, y, R, ang(700), ang(800), 'rgba(240,200,60,.85)'); arcBand(x, y, R, ang(800), ang(900), 'rgba(230,70,60,.9)');
    ticks(x, y, R, a0, a0 + span, 18, 2, (k) => (R > 30 || k % 2 === 0 ? String(k) : null), small);
    needle(x, y, R * 0.86, ang(kmh), Math.max(1.6, R * 0.05), '#fff');
    g.beginPath(); g.arc(x, y, R * 0.08, 0, 7); g.fillStyle = '#888'; g.fill();
    text('×100', x, y + R * 0.38, 'rgba(232,236,232,.7)', Math.max(7, R * 0.18), 'center');
    caption(x, y, R, kmh.toFixed(0) + ' km/h', 'Fahrt', kmh < 230 ? AMBER : GREEN, small);
  }
  // Hoehenmesser: langer Zeiger 1000 m je Umdrehung, kurzer 10 000 m; Ziffern = Hunderter
  function gaugeAlt(x, y, R, alt, agl, onGround, small) {
    dial(x, y, R);
    ticks(x, y, R, -Math.PI / 2, Math.PI * 1.5, 50, 5, (k) => (k < 10 ? String(k) : null), small);
    needle(x, y, R * 0.55, -Math.PI / 2 + (alt / 10000) * Math.PI * 2, Math.max(2.2, R * 0.08), '#cfd6d2');
    needle(x, y, R * 0.88, -Math.PI / 2 + ((alt % 1000) / 1000) * Math.PI * 2, Math.max(1.4, R * 0.045), '#fff');
    g.beginPath(); g.arc(x, y, R * 0.08, 0, 7); g.fillStyle = '#888'; g.fill();
    caption(x, y, R, alt.toFixed(0) + ' m', 'Grund ' + Math.max(0, agl).toFixed(0) + ' m', agl < 60 && !onGround ? AMBER : GREEN, small);
  }
  // Variometer: Steigen und Sinken bis 30 m/s; null links, Steigen nach oben, Sinken nach unten
  function gaugeVario(x, y, R, vs, small) {
    dial(x, y, R);
    const ang = (v) => Math.PI + (M.clamp(v, -30, 30) / 30) * Math.PI * 0.94; // Canvas: Winkel im Uhrzeigersinn, Steigen also nach oben
    ticks(x, y, R, ang(-30), ang(30), 12, 2, (k) => { const v = -30 + k * 10; return v === 0 ? '0' : String(Math.abs(v)); }, small);
    text('▲', x + R * 0.28, y - R * 0.3, 'rgba(232,236,232,.6)', Math.max(7, R * 0.18), 'center'); text('▼', x + R * 0.28, y + R * 0.42, 'rgba(232,236,232,.6)', Math.max(7, R * 0.18), 'center');
    needle(x, y, R * 0.86, ang(vs), Math.max(1.6, R * 0.05), vs < -15 ? '#ffb04a' : '#fff');
    g.beginPath(); g.arc(x, y, R * 0.08, 0, 7); g.fillStyle = '#888'; g.fill();
    caption(x, y, R, (vs >= 0 ? '+' : '') + vs.toFixed(0) + ' m/s', 'Steigen', vs < -15 ? AMBER : GREEN, small);
  }

  H.draw = function (world, id, camMode) {
    let nukeLine = null; // Abwurfhinweis fuer Kernwaffen
    const w = window.innerWidth, h = window.innerHeight, p = world.players[id];
    g.clearRect(0, 0, w, h);
    if (!p) return;
    const ac = p.ac, e = M.toEuler(ac.q), small = Math.min(w, h) < 480, fs = small ? 12 : 15, pad = small ? 8 : 16;
    const f = M.rot(ac.q, { x: 0, y: 0, z: -1 });
    const agl = ac.pos.y - TF.Flight.P.gearHeight - Te.surfaceAt(ac.pos.x, ac.pos.z);
    const heading = ((-e.yaw * 180) / Math.PI + 360) % 360;

    if (!ac.crashed) {
      // Zielkreuz der Kanone: Punkt 1200 m voraus
      const aim = TF.Render.project(M.add(ac.pos, M.mul(f, 1200)));
      if (aim.front) {
        g.beginPath(); g.arc(aim.x, aim.y, 11, 0, 7); g.moveTo(aim.x - 20, aim.y); g.lineTo(aim.x - 6, aim.y); g.moveTo(aim.x + 6, aim.y); g.lineTo(aim.x + 20, aim.y);
        g.moveTo(aim.x, aim.y - 20); g.lineTo(aim.x, aim.y - 6); g.moveTo(aim.x, aim.y + 6); g.lineTo(aim.x, aim.y + 20); stroke(GREEN);
        g.beginPath(); g.arc(aim.x, aim.y, 1.2, 0, 7); stroke(GREEN);
      }
      // Flugrichtung
      if (ac.speed > 30) {
        const fp = TF.Render.project(M.add(ac.pos, M.mul(ac.vel, 10)));
        if (fp.front) { g.beginPath(); g.arc(fp.x, fp.y, 5, 0, 7); g.moveTo(fp.x - 14, fp.y); g.lineTo(fp.x - 5, fp.y); g.moveTo(fp.x + 5, fp.y); g.lineTo(fp.x + 14, fp.y); g.moveTo(fp.x, fp.y - 5); g.lineTo(fp.x, fp.y - 10); stroke(GREEN, 1.2); }
      }
      // Bomben-Zielpunkt
      if ((p.weapon === 'bomb' || p.weapon === 'cluster' || W.NUKES[p.weapon]) && W.count(p, p.weapon) > 0 && !ac.onGround) {
        const hit = W.predictBomb(ac, p.weapon);
        if (hit) {
          const s = TF.Render.project(hit);
          if (s.front) { g.beginPath(); g.arc(s.x, s.y, 14, 0, 7); g.moveTo(s.x - 4, s.y); g.lineTo(s.x + 4, s.y); g.moveTo(s.x, s.y - 4); g.lineTo(s.x, s.y + 4); stroke(AMBER, 2);
            text(W.NUKES[p.weapon] ? W.STORES[p.weapon].short.toUpperCase() + ' · ' + hit.time.toFixed(0) + ' s' : 'BOMBE', s.x, s.y + 30, AMBER, 11, 'center'); }
        }
      }
      // Kernwaffe gewaehlt: Abwurfrechnung zum Ueberleben
      if (W.NUKES[p.weapon] && W.count(p, p.weapon) > 0) {
        const n = W.nukeEscape(ac, p.weapon), need = n.minAgl === null ? null : Math.ceil((n.minAgl - n.agl) / 10) * 10;
        const ok2 = !ac.onGround && n.safe && need !== null && need <= 0;
        const msg = ac.onGround ? 'Sicherer Abwurf ab ' + (n.minAgl === null ? '–' : n.minAgl) + ' m über Grund'
          : ok2 ? 'Abwurf sicher – danach geradeaus weg'
          : need === null ? 'Zu langsam für sicheren Abwurf'
          : need > 0 ? 'Noch ' + need + ' m steigen für sicheren Abwurf' : 'Zu nah am Einschlag – schneller fliegen';
        nukeLine = { msg, col: ac.onGround ? AMBER : ok2 ? GREEN : RED }; // wird ueber dem Zustandsbalken gezeichnet
      }
      if (W.MISSILES[p.weapon] && W.count(p, p.weapon) > 0 && !ac.onGround && !W.findLock(world, p, p.weapon)) text('KEIN ZIEL – Suchkopf sucht nach dem Start selbst', w / 2, h * (small ? 0.66 : 0.7), AMBER, small ? 11 : 13, 'center');
      // Lenkwaffe: erfasstes Ziel einrahmen
      if (W.MISSILES[p.weapon] && W.count(p, p.weapon) > 0) {
        const lock = W.findLock(world, p, p.weapon);
        if (lock) {
          const s = TF.Render.project({ x: lock.x, y: lock.y + W.TYPES[lock.type].h, z: lock.z });
          if (s.front) { const r = 20 + 3 * Math.sin(performance.now() / 90); g.beginPath(); g.rect(s.x - r, s.y - r, r * 2, r * 2); stroke(RED, 2);
            text('ERFASST · ' + W.TYPES[lock.type].name, s.x, s.y - r - 8, RED, 12, 'center'); }
        } else text('KEIN ZIEL · ' + W.STORES[p.weapon].short, w / 2, h * 0.62, AMBER, 12, 'center');
      }
      // Horizontlinie in der Cockpitsicht
      if (camMode === 'cockpit') {
        g.save(); g.translate(w / 2, h / 2); g.rotate(e.roll);
        const ppd = h / 62; // Pixel pro Grad (Bildwinkel 62 Grad)
        for (let d = -30; d <= 30; d += 10) {
          const y = (e.pitch * 180 / Math.PI - d) * ppd; if (Math.abs(y) > h * 0.4) continue;
          g.beginPath(); const half = d === 0 ? w * 0.3 : 46; g.moveTo(-half, y); g.lineTo(-22, y); g.moveTo(22, y); g.lineTo(half, y); stroke(GREEN, 1.2);
          if (d) text(String(d), half + 6, y + 4, GREEN, 11);
        }
        g.restore();
      }
      // Zielmarken
      let nearest = null;
      for (const t of world.targets) {
        if (!t.alive) continue;
        const T = W.TYPES[t.type], d = Math.hypot(t.x - ac.pos.x, t.y - ac.pos.y, t.z - ac.pos.z);
        if (T.civil) continue; // zivile Gebaeude sind keine Ziele
        if (T.primary && (!nearest || d < nearest.d)) nearest = { t, d };
        if (d > 9000) continue;
        const s = TF.Render.project({ x: t.x, y: t.y + T.h, z: t.z });
        if (!s.front) continue;
        const r = Math.max(6, Math.min(26, (T.r * 900) / d));
        g.beginPath(); g.moveTo(s.x, s.y - r); g.lineTo(s.x + r, s.y); g.lineTo(s.x, s.y + r); g.lineTo(s.x - r, s.y); g.closePath();
        stroke(T.primary ? RED : AMBER, 1.2);
      }
      // Kursband mit Zielpeilung
      const bw = Math.min(360, w * 0.5), bx = w / 2, by = pad + 6;
      g.save(); g.beginPath(); g.rect(bx - bw / 2, 0, bw, 50); g.clip();
      for (let d = Math.floor((heading - 50) / 10) * 10; d <= heading + 50; d += 10) {
        const x = bx + ((d - heading) / 50) * (bw / 2), dd = (d + 360) % 360;
        g.beginPath(); g.moveTo(x, by + 12); g.lineTo(x, by + (dd % 30 ? 17 : 22)); stroke(GREEN, 1.2);
        if (dd % 30 === 0) text({ 0: 'N', 90: 'O', 180: 'S', 270: 'W' }[dd] || String(dd / 10).padStart(2, '0'), x, by + 8, GREEN, 12, 'center');
      }
      if (nearest || world.mission.state !== 'fly') {
        const A = Te.AIRFIELD, tx = nearest ? nearest.t.x : A.x, tz = nearest ? nearest.t.z : A.z;
        let rel = (Math.atan2(tx - ac.pos.x, -(tz - ac.pos.z)) * 180) / Math.PI - heading;
        rel = ((rel + 540) % 360) - 180;
        const x = bx + (M.clamp(rel, -50, 50) / 50) * (bw / 2 - 6);
        g.beginPath(); g.moveTo(x, by + 24); g.lineTo(x - 6, by + 34); g.lineTo(x + 6, by + 34); g.closePath(); g.fillStyle = nearest ? RED : AMBER; g.fill();
        g.restore();
        const dist = Math.hypot(tx - ac.pos.x, tz - ac.pos.z) / 1000;
        text((nearest ? 'ZIEL ' : 'PLATZ ') + dist.toFixed(1) + ' km', bx, by + 50, nearest ? RED : AMBER, 12, 'center');
      } else g.restore();
      g.beginPath(); g.moveTo(bx, by + 12); g.lineTo(bx - 5, by + 4); g.lineTo(bx + 5, by + 4); g.closePath(); g.fillStyle = GREEN; g.fill();

      // Fahrt und Hoehe
      const midY = h * (small ? 0.36 : 0.42);
      // Fahrt, Hoehe und Steigen zeigen die Rundinstrumente unten; hier nur noch die Last
      text((ac.gload).toFixed(1) + ' g', pad + 64, midY + 20, Math.abs(ac.gload) > 5 ? AMBER : GREEN, 12, 'right');

      // Warnungen
      let warn = '';
      if (!ac.onGround && ac.alpha > 0.21) warn = 'ÜBERZIEHEN';
      else if (!ac.onGround && agl < 90 && ac.vel.y < -12) warn = 'HOCHZIEHEN';
      else if (!ac.onGround && !ac.gear && agl < 150 && ac.speed < 95 && ac.vel.y < 0) warn = 'FAHRWERK';
      if (warn && Math.floor(performance.now() / 250) % 2) text(warn, w / 2, h * 0.3, RED, fs + 6, 'center');
    }

    const touch = TF.Input && TF.Input.touch;
    // Zustand und Treibstoff (Balken unten mittig, bei Touch oben mittig unter dem Kursband)
    const fuelPct = p.fuel / TF.Flight.P.fuelMax, bw2 = small ? 84 : 130, gap = 10;
    const portrait = touch && h > w * 1.2; // Hochformat: Knopfleiste oben rechts reicht bis ~120 px
    const barY = portrait ? 136 : touch ? pad + (small ? 100 : 108) : h - pad - 12, barX = w / 2 - bw2 - gap / 2;
    const bar = (x, label, v, low) => {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, barY, bw2, 9);
      g.fillStyle = v < low ? RED : v < low * 2 ? AMBER : GREEN; g.fillRect(x, barY, bw2 * M.clamp(v, 0, 1), 9);
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.strokeRect(x + 0.5, barY + 0.5, bw2 - 1, 8);
      text(label + ' ' + Math.ceil(v * 100) + ' %', x + bw2 / 2, barY - 4, v < low ? RED : GREEN, small ? 10 : 12, 'center');
    };
    if (nukeLine) text(nukeLine.msg, w / 2, barY - (small ? 17 : 22), nukeLine.col, small ? 12 : 15, 'center');
    bar(barX, 'Zustand', p.hp / 100, 0.25); bar(barX + bw2 + gap, 'Treibstoff', fuelPct, 0.15);
    // Rundinstrumente: links neben den Balken die Fahrt, rechts Hoehe und Steigen (bei Touch unten mittig)
    if (!ac.crashed) {
      const R = Math.round(M.clamp(Math.min(w * 0.034, h * 0.065), 24, 46)), gp = small ? 8 : 14;
      const gy = portrait ? barY + 22 + R : h - pad - R - (small ? 16 : 22); // Hochformat: unter den Balken, frei von Knueppel und Knoepfen
      const agl = ac.pos.y - Te.surfaceAt(ac.pos.x, ac.pos.z);
      let xs, xa, xv;
      if (touch) { xa = w / 2; xs = xa - 2 * R - gp; xv = xa + 2 * R + gp; }
      else { xs = barX - gp - R; xa = barX + 2 * bw2 + gap + gp + R; xv = xa + 2 * R + gp; }
      gaugeSpeed(xs, gy, R, ac.speed * 3.6, small);
      gaugeAlt(xa, gy, R, Math.max(0, ac.pos.y), agl, ac.onGround, small);
      gaugeVario(xv, gy, R, ac.vel.y, small);
    }
    if (p.service) text('WARTUNG LÄUFT', w / 2, h * 0.5, AMBER, small ? 14 : 18, 'center');
    if (!ac.crashed && fuelPct < 0.15 && Math.floor(performance.now() / 400) % 2) text(fuelPct > 0 ? 'TREIBSTOFF KNAPP' : 'TANK LEER', w / 2, h * 0.36, RED, small ? 13 : 16, 'center');
    const nf = TF.Render.nukeFlash ? (performance.now() - TF.Render.nukeFlash) / 1000 : 99; // Lichtblitz der Kernexplosion
    if (nf < 3.5) { g.fillStyle = 'rgba(255,252,235,' + Math.max(0, 1 - nf / 3.5).toFixed(2) + ')'; g.fillRect(0, 0, w, h); }
    if (H.hitAt && performance.now() - H.hitAt < 220) { // Treffer: roter Rand
      const a = 1 - (performance.now() - H.hitAt) / 220, gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      gr.addColorStop(0, 'rgba(255,40,20,0)'); gr.addColorStop(1, 'rgba(255,40,20,' + (0.55 * a).toFixed(2) + ')');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }

    // Status unten links: Schub, Fahrwerk, Klappen
    const by2 = h - pad - (touch ? (small ? 150 : 170) : 0);
    if (!touch) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(pad, by2 - 104, 12, 100);
      g.fillStyle = GREEN; g.fillRect(pad, by2 - 4 - ac.throttle * 100, 12, ac.throttle * 100);
      text('Schub ' + (ac.throttle * 100).toFixed(0) + ' %', pad + 20, by2 - 6, GREEN, 12);
      text('Fahrwerk ' + (ac.gear ? 'AUS' : 'EIN'), pad + 20, by2 - 24, ac.gear ? AMBER : GREEN, 12);
      text('Klappen ' + (ac.flaps ? 'AUS' : 'EIN'), pad + 20, by2 - 42, ac.flaps ? AMBER : GREEN, 12);
    } else {
      text((ac.gear ? 'FW ' : '') + (ac.flaps ? 'KL' : ''), pad + 64, h * (small ? 0.36 : 0.42) + 38, AMBER, 12, 'right');
    }
    // Waffen unten rechts (bei Touch oben neben der Karte, damit die Daumen nichts verdecken)
    const ws = small ? 11 : 13, mapSize = small ? 64 : 104;
    const wx = touch ? pad + mapSize + 10 : w - pad, wy = touch ? pad + 30 : h - pad - 42, al = touch ? 'left' : 'right';
    const lh = small ? 14 : 18;
    const types = W.ORDER.filter((t) => p.stations.includes(t) && (!touch || t === p.weapon || W.count(p, t) > 0)).filter((t) => !touch || t === p.weapon);
    const lines = types.map((t) => ({ s: (t === p.weapon ? '▶ ' : '') + W.STORES[t].short + ' ' + (p.infinite ? '∞' : W.count(p, t)), c: t === p.weapon ? AMBER : W.count(p, t) ? GREEN : 'rgba(125,255,154,.45)' }));
    lines.push({ s: 'Kanone ' + (p.infinite ? '∞' : p.gun), c: p.gun ? GREEN : RED });
    // Bild der gewaehlten Waffe links neben der Liste (bei Touch links vor der Zeile)
    const img = TF.Art && W.STORES[p.weapon] && p.weapon !== 'none' ? TF.Art.storeImage(p.weapon) : null, iw = small ? 56 : 92, ih = iw / 2;
    let tx = wx;
    if (img && img.complete && img.naturalWidth) {
      g.font = `600 ${ws}px ui-monospace, Consolas, monospace`;
      const widest = Math.max(...lines.map((l) => g.measureText(l.s).width));
      const sel = types.indexOf(p.weapon), ly = touch ? wy : wy + 36 - (lines.length - 1 - Math.max(0, sel)) * lh;
      const ix = touch ? wx : wx - widest - iw - 8, iy = ly - ws * 0.4 - ih / 2;
      g.globalAlpha = W.count(p, p.weapon) || p.infinite ? 1 : 0.4;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(ix - 3, iy - 2, iw + 6, ih + 4);
      g.drawImage(img, ix, iy, iw, ih); g.globalAlpha = 1;
      if (touch) tx = wx + iw + 8;
    }
    lines.forEach((l, i) => text(l.s, tx, touch ? wy + i * lh : wy + 36 - (lines.length - 1 - i) * lh, l.c, ws, al));

    // Karte oben links
    if (!map) buildMap();
    const ms = small ? 64 : 104, mx = pad, my = pad, toMap = (x, z) => [mx + (x / Te.SIZE + 0.5) * ms, my + (z / Te.SIZE + 0.5) * ms];
    g.globalAlpha = 0.85; g.drawImage(map, mx, my, ms, ms); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.strokeRect(mx, my, ms, ms);
    const A = Te.AIRFIELD, [ax, az] = toMap(A.x, A.z - A.halfLen), [bx2, bz2] = toMap(A.x, A.z + A.halfLen);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, az); g.lineTo(bx2, bz2); g.stroke();
    g.fillStyle = '#f2c230'; { const [hx, hz] = toMap(A.x - 200, A.z + 150); g.fillRect(hx - 2, hz - 2, 4, 4); } // Wartungsflaeche
    for (const t of world.targets) if (t.alive) { const [x, z] = toMap(t.x, t.z), T = W.TYPES[t.type]; g.fillStyle = T.civil ? 'rgba(235,240,255,.75)' : T.primary ? RED : AMBER; if (T.civil) g.fillRect(x - 0.7, z - 0.7, 1.4, 1.4); else g.fillRect(x - 1.5, z - 1.5, 3, 3); }
    for (const k in world.players) {
      const o = world.players[k].ac, [x, z] = toMap(o.pos.x, o.pos.z), yaw = M.toEuler(o.q).yaw;
      g.save(); g.translate(x, z); g.rotate(-yaw); g.fillStyle = k === id ? '#fff' : '#7fd0ff';
      g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 5); g.lineTo(0, 2.5); g.lineTo(-4, 5); g.closePath(); g.fill(); g.restore();
    }
    // Auftrag und Meldungen
    const m = world.mission;
    const line = (p.infinite ? 'Freies Spiel · ' : '') + (p.money === null ? '' : 'Konto ' + W.fmt(p.money) + ' · ') + (m.civil ? 'Zivile Gebäude zerstört: ' + m.civil + ' · ' : '') + (m.state === 'fly' ? 'Hauptziele übrig: ' + m.left : m.state === 'rtb' ? 'Zurück zum Platz und landen' : m.state === 'won' ? 'Einsatz beendet' : '');
    text(line, mx + ms + 10, my + 12, m.state === 'fly' ? GREEN : AMBER, small ? 11 : 13);
    if (message && performance.now() < message.until) text(message.text, w / 2, h * (small ? 0.4 : 0.2), AMBER, small ? 14 : 18, 'center');
  };
})();
