# Sandbox War

Eine Insel, fünf Fahrzeuge, viel zu viele Waffen. **Sandbox War** ist ein kleines 3D-Actionspiel für den Browser:
Fahrzeug wählen, ausrüsten, vom Flugplatz starten und Sachen kaputt machen. Läuft direkt aus der Datei, ohne Build,
ohne Server, ohne Installation.

![Im Einsatz: Anflug auf das Depot mit Bombenkreis, Radar und Cockpitleiste](docs/ingame.png)

## Spielen
**Online:** https://ralf1108.github.io/SandboxWar/

Oder lokal: `index.html` im Browser öffnen (Chrome, Edge oder Firefox). Fertig.

## Was drin ist
- **Fahrzeuge:** Erdkampfflugzeug, Kampfhubschrauber, Sternenjäger, Kampfpanzer und ein 280 m langer
  Schlachtkreuzer mit 12 selbst feuernden Waffentürmen.
- **Waffen:** Bordkanone, Beam-Laser, Doppellaser, Railgun, 120-mm-Panzerkanone, Sidewinder, Maverick, HARM,
  Raketenbehälter, Bomben, Streubomben, Bombenteppich, Atom-, Wasserstoff- und Fusionsbombe, dazu Zusatztanks
  und Booster.
- **Spielmodi:** Karriere (Auftrag erfüllen), Söldner (alles kostet, alles Zerstörte bringt Geld) und Freies Spiel
  (unendlich Munition und Treibstoff). Vier Schwierigkeitsgrade bis „Unverwundbar“.
- **Welt:** Insel mit Flugplatz, Stadt, Hafen, Depot, Panzerkolonne, Flak, Hubschraubern, Jagdflugzeugen und einem
  Radarturm, der die Gegner weiter sehen lässt.
- **Steuerung:** Tastatur, Maus (mit Mauslock) und Touch. Alles Grafische und jeder Ton entsteht im Code.

![Ausrüstung: Fahrzeug, Hauptwaffe, Raketen und Bomben je Station](docs/loadout.png)

![Kampfpanzer mit Lenkwaffen auf dem Turm und Booster an der Seite](docs/tank.png)

## Steuerung (Auszug)
| Taste | Wirkung |
|---|---|
| W / S | Schub (Panzer: fahren) |
| Pfeiltasten | ziehen, drücken, rollen (Panzer: fahren, lenken) |
| A / D | Seitenruder (Panzer: Wanne drehen) |
| Leertaste / linke Maustaste | Hauptwaffe |
| M / rechte Maustaste | Rakete |
| B / mittlere Maustaste | Bombe |
| N / Komma | Bombe / Rakete wechseln |
| C, V, K | Sicht wechseln, nach hinten schauen, Geschoss-Kamera |
| O | Maussteuerung an / aus |
| Esc | Pause (gibt auch die Maus frei) |

Die vollständige Belegung zeigt das Spiel mit **H**.

## Entwicklung
- Test: `node test/sim.test.js` (Simulation von Flug, Fahrzeugen, Waffen und Mission, ohne Browser).
- Aufbau und Arbeitsweise: [CLAUDE.md](CLAUDE.md), technische Details: [IMPLEMENTATION.md](IMPLEMENTATION.md).
- Grafik: [Three.js](https://threejs.org) r159 (MIT-Lizenz) liegt in `vendor/`.

Alle Fahrzeuge, die Insel und die Aufträge sind eigene Entwürfe. Lizenz: MIT, siehe [LICENSE](LICENSE).
