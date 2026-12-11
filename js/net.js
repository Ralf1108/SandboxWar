// Netz fuer den Mehrspielermodus: Client fuer das Relay BlindSwitch (https://github.com/Ralf1108/Blindswitch).
// Das Relay reicht Nachrichten zwischen den Mitgliedern eines Raums weiter und kennt weder Spiel noch Passwort:
// der Raum ist eine Kennung, die aus Raumname und Passwort gerechnet wird. Ohne DOM (laeuft auch in Node).
(function (g) {
  'use strict';
  const TF = g.TF = g.TF || {}, N = TF.Net = {};

  // ---------- SHA-256 (fuer Raumkennung und die Rechenaufgabe des Relays) ----------
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const W = new Uint32Array(64);
  N.sha256 = function (msg) { // Uint8Array -> Uint8Array(32)
    const l = msg.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n); b.set(msg); b[l] = 0x80;
    const dv = new DataView(b.buffer); dv.setUint32(n - 8, Math.floor(l / 0x20000000)); dv.setUint32(n - 4, (l << 3) >>> 0);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) { const a = W[i - 15], c = W[i - 2];
        W[i] = (W[i - 16] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ (a >>> 3)) + W[i - 7] + ((c >>> 17 | c << 15) ^ (c >>> 19 | c << 13) ^ (c >>> 10))) | 0; }
      let a = h0, b2 = h1, c = h2, d = h3, e = h4, f = h5, g2 = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g2)) + K[i] + W[i]) | 0;
        const t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
        h = g2; g2 = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b2) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g2) | 0; h7 = (h7 + h) | 0;
    }
    const out = new Uint8Array(32), ov = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, i) => ov.setUint32(i * 4, v >>> 0));
    return out;
  };
  const utf8 = (s) => { const e = unescape(encodeURIComponent(s)), b = new Uint8Array(e.length); for (let i = 0; i < e.length; i++) b[i] = e.charCodeAt(i); return b; };
  N.hex = (b) => Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');
  // Raumkennung: 32 Hexziffern aus Raumname und Passwort (ein anderes Passwort ist einfach ein anderer Raum)
  N.roomId = (name, password) => N.hex(N.sha256(utf8(name + '\n' + password))).slice(0, 32);

  // Rechenaufgabe fuer einen neuen Raum: n suchen, sodass SHA-256(challenge ‖ n als 8 Bytes) mit `bits` Nullbits beginnt.
  // In Haeppchen, damit die Seite dabei nicht stehen bleibt. alive(): false bricht ab.
  const zeroBits = (h, bits) => { let i = 0; for (; bits >= 8; bits -= 8) if (h[i++]) return false; return !bits || (h[i] >> (8 - bits)) === 0; };
  N.checkProof = function (challenge, bits, n) {
    const buf = new Uint8Array(24), dv = new DataView(buf.buffer);
    for (let i = 0; i < 16; i++) buf[i] = parseInt(challenge.substr(i * 2, 2), 16);
    dv.setUint32(16, Math.floor(n / 4294967296)); dv.setUint32(20, n >>> 0);
    return zeroBits(N.sha256(buf), bits);
  };
  N.solve = function (challenge, bits, done, alive) {
    const buf = new Uint8Array(24), dv = new DataView(buf.buffer);
    for (let i = 0; i < 16; i++) buf[i] = parseInt(challenge.substr(i * 2, 2), 16);
    let n = 0;
    const run = () => {
      if (alive && !alive()) return;
      for (let k = 0; k < 20000; k++, n++) { dv.setUint32(16, Math.floor(n / 4294967296)); dv.setUint32(20, n >>> 0); if (zeroBits(N.sha256(buf), bits)) return done(n); }
      setTimeout(run, 0);
    };
    run();
  };

  // ---------- Verbindung ----------
  // o: { url, room, name, status(text), joined(c), members(list, host), msg(from, data), bin(from, Uint8Array), closed({ code, message }) }
  // Ergebnis c: { peer, host, num, members, send(data, to), sendBin(bytes, to), close() }; to 0 oder weggelassen: an alle anderen.
  const CHUNK = 5000; // lange Nachrichten in Stuecken: das Relay nimmt hoechstens 16 KB je Nachricht
  N.connect = function (o) {
    let ws, closed = false, entered = false, seq = 0;
    const parts = {}, c = { peer: 0, host: 0, num: 0, members: [], sent: 0, received: 0 };
    const end = (why) => { if (closed) return; closed = true; try { ws.close(); } catch (e) { /* schon zu */ } if (o.closed) o.closed(why); };
    try { ws = new g.WebSocket(o.url.replace(/\/+$/, '') + '/v1'); }
    catch (e) { setTimeout(() => end({ code: 'connect', message: 'Could not reach the multiplayer server' }), 0); return Object.assign(c, { send() {}, sendBin() {}, close() { closed = true; } }); }
    ws.binaryType = 'arraybuffer';
    const raw = (obj) => { const s = JSON.stringify(obj); c.sent += s.length; ws.send(s); };
    const enter = (pow) => raw(Object.assign({ type: 'enter', room: o.room, name: o.name }, pow === undefined ? {} : { pow }));
    ws.onmessage = (ev) => {
      if (closed) return;
      if (typeof ev.data !== 'string') { // Binaerpaket: 4 Bytes Absender, dann die Nutzdaten
        const b = new Uint8Array(ev.data); if (b.length < 5) return;
        c.received += b.length; if (o.bin) o.bin(new DataView(b.buffer).getUint32(0), b.subarray(4)); return;
      }
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      c.received += ev.data.length;
      if (m.type === 'welcome') { if (o.status) o.status('Entering the room …'); enter(); }
      else if (m.type === 'proof') { if (o.status) o.status('Opening a new room …'); N.solve(m.challenge, m.bits, (n) => { if (!closed) enter(n); }, () => !closed); }
      else if (m.type === 'joined') { c.peer = m.peer; c.host = m.host; c.num = m.num; entered = true; if (o.joined) o.joined(c); }
      else if (m.type === 'members') { c.host = m.host; c.members = m.members || []; if (o.members) o.members(c.members, m.host); }
      else if (m.type === 'msg') {
        const d = m.data;
        if (d && d.z) { // Stueck einer langen Nachricht
          const [id, i, n, s] = d.z, key = m.from + ':' + id, a = parts[key] || (parts[key] = { n, got: 0, s: [] });
          if (a.s[i] === undefined) { a.s[i] = s; a.got++; }
          if (a.got === a.n) { delete parts[key]; let full; try { full = JSON.parse(a.s.join('')); } catch (e) { return; } if (o.msg) o.msg(m.from, full); }
          const keys = Object.keys(parts); if (keys.length > 16) delete parts[keys[0]];
        } else if (o.msg) o.msg(m.from, d);
      }
      else if (m.type === 'error' || m.type === 'bye') end({ code: m.code, message: m.message });
    };
    ws.onerror = () => {};
    ws.onclose = () => end({ code: entered ? 'lost' : 'connect', message: entered ? 'Connection to the multiplayer server lost' : 'Could not reach the multiplayer server' });
    c.send = function (data, to) {
      if (closed || ws.readyState !== 1) return;
      const s = JSON.stringify(data);
      if (s.length <= CHUNK) return raw({ type: 'msg', to: to || 0, data });
      const n = Math.ceil(s.length / CHUNK), id = ++seq;
      for (let i = 0; i < n; i++) raw({ type: 'msg', to: to || 0, data: { z: [id, i, n, s.substr(i * CHUNK, CHUNK)] } });
    };
    c.sendBin = function (bytes, to) {
      if (closed || ws.readyState !== 1) return;
      const b = new Uint8Array(4 + bytes.length); new DataView(b.buffer).setUint32(0, to || 0); b.set(bytes, 4);
      c.sent += b.length; ws.send(b);
    };
    c.close = function () { if (closed) return; closed = true; try { if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'leave' })); ws.close(); } catch (e) { /* schon zu */ } };
    return c;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
