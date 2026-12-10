# Tiefflug

Eigenständiger Erdkampf-Flugsimulator für den Browser (3D, Three.js). Eigener Name, eigenes fiktives
Flugzeug, erfundene Insel, eigene Mission. **Kein Nachbau eines bestehenden Spiels** (der Ordnername
`A10-Cuba` ist nur der Projektordner).

Details zu Flugmodell, Waffen, Welt, Mission und Mehrspieler-Vorbereitung: siehe [SPEC.md](SPEC.md).

## Starten und Testen
- Spielen: `index.html` im Browser öffnen (kein Build, kein Server, kein Internet nötig).
- Test: `node test/sim.test.js` (Flugphysik, Waffen, Mission; läuft ohne Browser).
- Screenshots (Edge headless) mit kleinen Fenstern und kurzen Läufen: Software-Grafik ist langsam, lange
  `t`-Werte belasten die CPU minutenlang. `?debug=nuke` spult deshalb in 30 grossen Schritten vor.
- Screenshots (Edge headless): `msedge --headless --screenshot=out.png --window-size=1280,720 file:///.../index.html?debug=...`
  Headless-Fenster sind mindestens ~500 px breit; Smartphone-Größen über eine Hilfsseite mit `<iframe>` prüfen.

## Aufbau
Alle Skripte hängen sich an `globalThis.TF` (klassische Skripte statt Module, damit `file://` funktioniert).

| Datei | Inhalt | läuft in Node |
|---|---|---|
| `vendor/three.min.js` | Three.js r159 (MIT, letzte Version mit klassischem Skript-Build) | – |
| `js/terrain.js` | Höhenkarte der Insel aus Startwert, Flugplatz, Straße, Ortslagen | ja |
| `js/flight.js` | Fahrzeugmodelle: Flugzeug, Sternenjäger (gleiches Modell, eigene Werte), Kampfhubschrauber, Kampfpanzer, Schlachtkreuzer | ja |
| `js/world.js` | Weltzustand: Spieler, Ziele, Geschosse, Mission, Ereignisse, Snapshot | ja |
| `js/render.js` | Three.js-Szene: Gelände, Meer, Himmel, Flugplatz, Modelle, Effekte | – |
| `js/hud.js` | Anzeigen auf 2D-Canvas | – |
| `js/input.js` | Tastatur und Touch | – |
| `js/art.js` | Bilder der Waffenauswahl als eigene SVG-Zeichnungen (keine Bilddateien) | – |
| `js/sound.js` | Ton: Triebwerk, Fahrtwind, Waffen, Explosionen, Warntöne – im Browser erzeugt (Web Audio), keine Tondateien |
| `js/main.js` | Startmenü, Bewaffnungsbildschirm, Steuerungshinweis, Spielschleife | – |

## Arbeitsregeln
- Nach jedem Schritt committen; CLAUDE.md und SPEC.md aktuell halten.
- Simulation (`terrain`, `flight`, `world`) bleibt frei von Three.js und DOM: Voraussetzung für Tests
  und für den späteren Mehrspielermodus.
- Jede Layout-Änderung auch im Handy-Querformat (z. B. 740 × 360) und Hochformat prüfen.
- Koordinaten: Meter, y nach oben, x nach Osten, −z nach Norden. Flugzeug: vorn = −Z, oben = +Y, rechts = +X.

## Stand
Siehe Abschnitt „Stand“ am Ende von SPEC.md.
