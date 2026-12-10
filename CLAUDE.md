# Sandbox War

Eigenständiger 3D-Kampfsimulator für den Browser (Three.js, ohne Build, ohne Server). Eigener Name, erfundene Insel,
eigene Mission, alle Modelle und Bilder sind eigene Entwürfe im Code. **Kein Nachbau eines bestehenden Spiels und keine
geschützten Designs** (der Ordnername `A10-Cuba` ist nur der Projektordner; Wünsche nach Fahrzeugen aus Filmen oder
Serien werden als eigene Entwürfe umgesetzt).

Alle technischen Details (Werte, Formeln, Funktionsnamen, Testhilfen): **[IMPLEMENTATION.md](IMPLEMENTATION.md)**.
Für Besucher: [README.md](README.md) mit Screenshots in `docs/`. GitHub: https://github.com/Ralf1108/SandboxWar,
online spielbar über GitHub Pages: https://ralf1108.github.io/SandboxWar/ (Workflow `.github/workflows/pages.yml`: bei jedem
Push auf `main` erst `node test/sim.test.js`, dann werden `index.html`, `css`, `js`, `vendor` veröffentlicht).

## Starten und Testen
- Spielen: `index.html` im Browser öffnen (geht direkt von der Festplatte, kein Server nötig).
- Test: `node test/sim.test.js` (113 Simulationstests: Flug, Fahrzeuge, Waffen, Mission, Geld; ohne Browser).
- Screenshots: Edge headless mit kleinen Fenstern und kurzen Läufen (Software-Grafik ist langsam):
  `msedge --headless --use-angle=swiftshader --enable-unsafe-swiftshader --window-size=900,500 --virtual-time-budget=5000 --screenshot=out.png "file:///.../index.html?debug=..."`.
  Handy-Größen über eine Hilfsseite mit `<iframe>`. Debug-Parameter: siehe IMPLEMENTATION.md, Abschnitt „Testhilfen“.

## Das Spiel in Kürze
- **Ablauf:** Startmenü (Spielmodus, Schwierigkeit, Ton) → Bewaffnung → Einsatz vom Flugplatz → nach Absturz oder
  Sieg zurück zur Bewaffnung. Esc: Pause mit Hauptmenü (mit Rückfrage), Abbrechen und am Boden „Bewaffnung ändern“
  samt Reparieren und Tanken. Verlassen von Tab oder Fenster pausiert.
- **Spielmodi:** Karriere (Auftrag, begrenzte Vorräte), Söldner (alles kostet, alles Zerstörte bringt Geld),
  Freies Spiel (unendlich Munition und Treibstoff). Schwierigkeit: Leicht, Mittel, Schwer, Unverwundbar.
- **Auftrag:** Panzerkolonne, Depothallen und Tanks im Norden zerstören, dann landen. Radarturm: steht er, sehen und
  schießen die Gegner doppelt so weit. Stadt und Hafenort sind zivil.
- **Fahrzeuge** (Energie in Punkten): Erdkampfflugzeug (200), Kampfhubschrauber (160), Sternenjäger (200),
  Kampfpanzer (500), Schlachtkreuzer (1667, 280 m, schwebt, 12 selbst feuernde wählbare Waffentürme).
- **Bewaffnung:** 1 · Fahrzeug, 2 · Hauptwaffe (Kanone, Beam-Laser, Doppellaser, Railgun; Panzer: 120 mm),
  3 · Raketen und Bomben an den Stationen (Sidewinder, Maverick, HARM, Raketenbehälter, Bomben, Streubomben,
  Atom-, Wasserstoff- und Fusionsbombe, Zusatztank, Booster), dazu Bombenschacht (Bombenteppich) und Treibstoff.
  Favoriten speicherbar, letzte Bewaffnung wird gemerkt.
- **Steuerung:** Tastatur (Pfeile, W/S Schub, A/D Seitenruder, Leertaste Hauptwaffe, M Rakete, B Bombe, N/Komma
  wechseln, C Sicht, V Rückblick, K Geschoss-Kamera), Maus (Zeiger steuert, links/rechts/Mitte feuern, O schaltet),
  Touch (Knüppel, Schubregler, Knöpfe, Tipp aufs Waffenfeld). Hilfe im Spiel mit H.
- **Anzeigen:** Zielkreuz mit Zielhilfe, Bombenkreis (rot = Ziel drin), Zielmarken, Radar, Karte, analoge
  Instrumente, Waffenfelder mit Listen, Abwurfhinweis für Kernwaffen. Ton komplett im Browser erzeugt.

## Aufbau
Alle Skripte hängen sich an `globalThis.TF` (klassische Skripte statt Module, damit `file://` funktioniert).

| Datei | Inhalt | läuft in Node |
|---|---|---|
| `vendor/three.min.js` | Three.js r159 (MIT, letzte Version mit klassischem Skript-Build) | – |
| `js/terrain.js` | Höhenkarte der Insel, Flugplatz, Straße, Orte, Bäume | ja |
| `js/flight.js` | Fahrzeugmodelle: Flugzeug, Sternenjäger, Hubschrauber, Panzer, Schlachtkreuzer | ja |
| `js/world.js` | Weltzustand: Spieler, Ziele, Waffen, Geschosse, Mission, Geld, Ereignisse, Snapshot | ja |
| `js/render.js` | Three.js-Szene: Gelände, Himmel, Modelle, Effekte, Kameras | – |
| `js/hud.js` | Anzeigen auf 2D-Canvas, Trefferflächen der Waffenfelder | – |
| `js/input.js` | Tastatur, Maus, Touch | – |
| `js/art.js` | SVG-Bilder für Bewaffnung und Anzeige | – |
| `js/sound.js` | Ton (Web Audio, keine Tondateien) | – |
| `js/main.js` | Menüs, Bewaffnungsbildschirm, Maussteuerung, Spielschleife | – |
| `IMPLEMENTATION.md` | technische Details zu allem | – |

## Arbeitsregeln
- Nach jedem thematischen Schritt committen; CLAUDE.md (Überblick) und IMPLEMENTATION.md (Details) aktuell halten.
- Simulation (`terrain`, `flight`, `world`) bleibt frei von Three.js und DOM (Tests, späterer Mehrspielermodus).
- Neue Funktionen bekommen einen Simulationstest; Werte per Node-Skript messen, nicht raten.
- Jede Layout-Änderung auch im Handy-Querformat (740 × 360) und Hochformat prüfen.
- Koordinaten: Meter, y oben, x Osten, −z Norden. Fahrzeug: vorn −Z, oben +Y, rechts +X.

## Stand
- Spielbar mit fünf Fahrzeugen, allen Waffen, drei Modi, Geld, Ton, Maus- und Touch-Steuerung; 113 Tests grün.
- Geprüft per Screenshot (Desktop, Handy quer/hoch) und per Simulation; Maussteuerung per Browser-Testhilfe.
- Nicht geprüft: längeres Fliegen von Hand, echtes Touch-Gerät, Bildrate auf schwachen Handys.
- Offen: Lasten am Panzer- und Schiffsmodell sind nicht sichtbar; Schadensfolgen am Flugverhalten; gegnerische
  Lenkwaffen; weitere Missionen; Mehrspieler (vorbereitet, siehe IMPLEMENTATION.md).
