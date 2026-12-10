# Tiefflug – Spezifikation

## Spielidee
Der Spieler rüstet ein Erdkampfflugzeug aus, startet von einem Flugplatz auf einer erfundenen Insel,
bekämpft Bodenziele mit Bordkanone, Bomben und Raketen und landet wieder. Name, Insel, Mission und
alle Modelle sind eigene Entwürfe; es werden keine Inhalte eines anderen Spiels verwendet.

## Ablauf
1. **Bewaffnungsbildschirm:** Auftrag lesen, zehn Stationen per Klick durchschalten
   (leer → Bombe → Streubombe → Raketenbehälter → Maverick → HARM → Sidewinder), Kanonenmunition voll oder halb, dann „Start“.
   Oben zeigt eine Frontansicht des Flugzeugs die gewählten Lasten an den Stationen (auch dort
   anklickbar), darunter hat jede Station ein Bild ihrer Last, die Kanone ein Bild mit Munitionsgurt
   (voll: 15 Patronen, halb: 8). Jede der sieben Lastarten hat ein eigenes Bild. Alle Bilder sind eigene SVG-Zeichnungen aus `js/art.js` mit
   gemeinsamen Verläufen (`TF.Art.DEFS`). Im Handy-Querformat entfällt die Frontansicht aus Platzgründen.
2. **Einsatz:** Das Flugzeug steht am Südende der Bahn mit Blick nach Norden.
3. **Ende:** „Abgestürzt“ (2 s nach dem Aufschlag) oder „Einsatz erfolgreich“; von dort zurück zur Bewaffnung.

## Steuerung
| Aktion | Tastatur | Touch |
|---|---|---|
| Ziehen / Drücken | Pfeil runter / hoch | Knüppel nach unten / oben |
| Rollen | Pfeil links / rechts | Knüppel seitlich |
| Seitenruder | A / D (auch Q / E) | – (Knüppel lenkt am Boden mit) |
| Schub | W / S | Schieberegler rechts |
| Kanone | Leertaste (halten) | „Kanone“ |
| Bombe / Rakete | Enter oder B (halten = Reihe) | „Abwurf“ |
| Waffe wechseln (nur vorhandene) | V | „Waffe“ |
| Fahrwerk, Klappen | G, F | „Fahrw.“, „Klappen“ |
| Rad- und Luftbremse | X (halten) | „Bremse“ |
| Sicht (Verfolger / Cockpit) | C | „Sicht“ |
| Pause, Neustart | P oder Esc, R | „Pause“ |

Tasten sind digital, deshalb läuft der Knüppel weich zum Ziel und federt zurück. Ohne Seitenruder
gilt `yaw = roll × 0,5`, damit man am Boden mit den Pfeiltasten lenken kann. Touch wird bei
`pointer: coarse` eingeschaltet (`?touch=1` erzwingt, `?touch=0` verhindert es).

## Koordinaten und Zeit
Meter; y nach oben, x nach Osten, −z nach Norden. Flugzeug: vorn −Z, oben +Y, rechts +X.
Euler-Reihenfolge YXZ: yaw (+ = Nase nach links), pitch (+ = Nase hoch), roll (+ = linke Schräglage).
Die Simulation läuft mit festen 60 Schritten pro Sekunde, unabhängig von der Bildrate.

## Flugmodell (`js/flight.js`)
Einfach, aber aus Kräften gerechnet. Werte in `TF.Flight.P`.

| Größe | Wert |
|---|---|
| Leermasse mit Treibstoff | 11 500 kg |
| Flügelfläche | 47 m² |
| Schub | 82 kN, nimmt mit der Luftdichte ab |
| Auftrieb | CL = 0,30 + 5,0 · α; Klappen +0,35; Abriss ab 15,5° (weich auf 35 % abfallend) |
| Widerstand | CD = 0,070 + 0,055 · CL² + Lasten + Fahrwerk 0,020 + Klappen 0,035 + Luftbremse 0,09 |
| Drehraten | Nicken 1,35, Rollen 1,9, Gieren 0,45 rad/s; Wirkung wächst mit (V/75)² bis 1 |
| Lastgrenze | +6,5 g / −2,5 g |

- Der Knüppel gibt einen Anstellwinkel vor (`pitch · 1,35 / 6`, höchstens etwa 13°), der Regler
  begrenzt ihn auf die Lastgrenze. Die Zelle richtet sich wie eine Windfahne in den Fahrtwind aus
  (Nicken und Gieren), dadurch folgen Kurven aus der Querlage von selbst.
- Ohne Eingabe fliegt das Flugzeug stabil mit etwa 430 km/h. Abheben mit Standardbeladung nach rund
  350 m bei etwa 230 km/h; Höchstfahrt in Bodennähe rund 730 km/h.
- **Boden:** Schwerpunkt 2,2 m über Grund. Reifen verhindern seitliches Rutschen, Rollwiderstand
  0,025 g, Bremse 0,45 g, Bugradlenkung über das Seitenruder, Nase 0° bis 13°.
- **Absturz:** Wasser; Aufsetzen mit mehr als 5,5 m/s Sinken; ohne Fahrwerk; Querlage über 17°,
  Nase unter −7° oder über 23°; außerhalb des Flugplatzes mit mehr als 40 m/s aufsetzen oder mit
  mehr als 55 m/s rollen.

## Welt (`js/terrain.js`)
- Karte 12,8 × 12,8 km, Raster 50 m (257 × 257 Höhen), berechnet aus Wertrauschen mit Startwert 7.
  Gleicher Startwert ergibt überall dieselbe Insel. Höhen bis etwa 240 m, Meer bei 0 m.
- **Flugplatz** bei (0, 2600), 12 m hoch: Bahn 2000 × 46 m in Nord-Süd-Richtung, Rollweg, Vorfeld,
  drei Hallen, Kontrollturm, Tanklager. Das Gelände ist im Umkreis eingeebnet und nach Norden flach.
- **Depot** bei (−900, −2700): drei Hallen, zwei Treibstofftanks, zwei Lastwagen.
- **Stellung** bei (1500, −1300): sechs Baracken und ein Radarturm (Nebenziele).
- **Straße** von (3300, −3900) über die Stellung zum Depot; darauf fährt die Kolonne.
- Darstellung: Geländefarben nach Höhe, Hangneigung und Rauschen (Sand, Gras, trockene Flächen, Fels),
  Körnungstextur für das Geschwindigkeitsgefühl, 5200 Bäume, Meer, Himmelskuppel mit Dunst, Wolken.

## Bewaffnung (`js/world.js`)
Die Waffen sind echte Typen, wie sie ein Erdkampfflugzeug trägt; Werte sind spielgerecht vereinfacht.
Die Liste ist nicht aus einem anderen Spiel übernommen.

| Waffe | Stück je Station | Masse | Daten |
|---|---|---|---|
| Kanone 30 mm | – | 0,7 kg je Schuss | 1100 Schuss (halb: 550), 30 Geschosse/s zu je 2 Schuss, 1000 m/s, Schaden 7, Streuung ±0,004 rad |
| Bombe 250 kg | 1 | 250 kg | frei fallend, Sprengradius 45 m, Schaden 400 im Zentrum, linear abnehmend |
| Streubombe | 1 | 240 kg | öffnet sich 140 m über Grund in 24 Kleinbomben (Radius 18 m, Schaden 130), Streukreis rund 40 m |
| Raketenbehälter | 7 | 80 kg + 20 kg je Rakete | ungelenkt, 1,2 s Brenndauer mit 420 m/s², Sprengradius 14 m, Schaden 170 |
| Maverick (Luft-Boden) | 1 | 220 kg | erfasst Bodenziele, 8 km, Erfassungskegel 20°, 320 m/s, Schaden 330 |
| HARM (Anti-Radar) | 1 | 360 kg | erfasst nur Radarziele (Radarturm, Flakpanzer), 9 km, Kegel 26°, 600 m/s, Schaden 260 |
| Sidewinder (Luft-Luft) | 1 | 85 kg | erfasst nur Luftziele (Hubschrauber, Jagdflugzeuge), 7 km, Kegel 23°, 700 m/s, Schaden 140 |

- **Zehn Stationen** (`World.STATION_X`): acht unter dem Flügel bei ±2,4 / ±3,9 / ±6,6 / ±8,3 m und zwei
  an den Flügelspitzen bei ±10,25 m. Die Spitzen (`World.TIPS`) nehmen nur „leer“ oder Sidewinder
  (`World.allowed(i)`). Spannweite des Modells 20,5 m (auf Wunsch größer als beim echten Vorbild mit 17,5 m).
  Vorrat je Station in `player.left`; verbraucht wird abwechselnd links und rechts.
- Masse und Zusatzwiderstand der Lasten gehen in das Flugmodell ein und sinken beim Abwurf.
  Abwurf nur in der Luft. Ist eine Waffenart leer, schaltet die Auswahl zur nächsten vorhandenen.
- **Lenkwaffen** erfassen beim Auslösen das Ziel mit dem kleinsten Winkel zur Flugzeugnase
  (`World.findLock`). Ohne Erfassung bleibt die Waffe am Flugzeug („Kein Ziel erfasst“). Die Anzeige
  rahmt das erfasste Ziel rot ein. Im Flug drehen sie mit begrenzter Drehrate auf das Ziel; Bodenziele
  werden von oben angeflogen, damit kein Hügel im Weg ist. Ist das Ziel schon zerstört, fliegen sie geradeaus weiter.
- Standard: Sidewinder an beiden Spitzen; innen Maverick, Streubombe, Raketen, 2 Bomben, Raketen, Maverick, HARM.

## Ziele
| Typ | Trefferpunkte | Trefferkugel | Besonderheit |
|---|---|---|---|
| Panzer (4, fahren) | 100 | 5 m | Hauptziel |
| Lastwagen (4) | 40 | 4,5 m | |
| Flakpanzer (2) | 70 | 5 m | Radarziel; schießt noch nicht |
| Depothalle (3) | 220 | 13 m | Hauptziel |
| Treibstofftank (2) | 80 | 7 m | Hauptziel |
| Baracke (6) | 120 | 9 m | |
| Radarturm (1) | 90 | 6 m | Radarziel |
| Hubschrauber (2) | 45 | 7 m | Luftziel; kreist mit 38 m/s über Depot und Stellung, stürzt nach Abschuss ab |
| Jagdflugzeug (2) | 60 | 8 m | Luftziel; patrouilliert mit 110 m/s in 750 und 900 m Höhe im Kreis über der Inselmitte; schießt noch nicht |

Die Kolonne fährt mit 6 m/s zum Depot und hält dort; ein Wrack blockiert die Nachfolger.
Zerstörte Ziele sacken zusammen, werden schwarz und rauchen 90 s.

## Mission
`fly` → alle 9 Hauptziele zerstört → `rtb` → auf dem Flugplatz stehen (unter 3 m/s) → `won`.

## Anzeigen (`js/hud.js`)
Fahrt, Lastvielfaches, Höhe über Meer und Grund, Steigrate, Kursband mit Peilung zum nächsten
Hauptziel (nach Auftragserfüllung zum Platz), Zielkreuz der Kanone (Punkt 1200 m voraus),
Flugrichtungsmarke, Bombenzielpunkt (vorausberechneter Einschlag, auch für die Streubombe),
Erfassungsrahmen der gewählten Lenkwaffe, Zielmarken (rot = Hauptziel,
gelb = Nebenziel), Karte, Waffenvorrat, Warnungen ÜBERZIEHEN / HOCHZIEHEN / FAHRWERK,
Horizontleiter in der Cockpitsicht.

## Mehrspieler (vorbereitet, noch nicht gebaut)
**Ziel:** Peer-to-Peer über WebRTC-Datenkanäle, Beitritt jederzeit, solange noch jemand in der Welt ist.

**Was schon dafür angelegt ist**
- Die Simulation (`terrain`, `flight`, `world`) kennt weder Grafik noch DOM.
- Der Weltzustand ist reines JSON: `World.snapshot()` / `World.restore()` (per Test geprüft).
- Spieler liegen in `world.players` unter einer Kennung; `World.addPlayer()` stellt weitere
  Flugzeuge versetzt auf die Bahn. Die Darstellung zeichnet bereits alle Spieler.
- Eingaben sind ein kleines Objekt je Spieler und Schritt; einmalige Befehle laufen über `World.command()`.
- Ziele und Geschosse haben Kennungen; Wirkungen laufen als Ereignisse (`world.events`).
- Zufall (Kanonenstreuung) kommt aus `world.rng` im Zustand, die Insel aus dem Startwert.

**Geplanter Aufbau**
- Vermittlung: WebRTC braucht zum Verbindungsaufbau einen Vermittlungsdienst (nur Adressaustausch,
  keine Spieldaten), z. B. einen öffentlichen PeerJS-Dienst. Ganz ohne geht es im Browser nicht.
- Raum = fester Name. Der erste Spieler meldet sich unter dem Raumnamen an und nimmt Beitritte an.
  Jeder Neue bekommt von ihm den Snapshot und die Liste der anderen und verbindet sich mit allen (Netz).
- Jeder simuliert sein eigenes Flugzeug und sendet etwa 20-mal pro Sekunde Lage und Geschwindigkeit;
  Schüsse, Abwürfe und Zerstörungen gehen als Ereignisse an alle. Ziele verwaltet der Raumhalter.
- Verlässt der Raumhalter das Spiel, übernimmt der Spieler mit der kleinsten Kennung den Raumnamen
  und die Ziele. So bleibt die Welt bestehen, solange einer da ist.
- Offen: Verhalten hinter strengen Firmen-Firewalls (bräuchte einen Relay-Dienst).

## Testhilfen
`?debug=ground` (sofort auf der Bahn), `?debug=fly` (im Anflug, pausiert), `?debug=strafe&t=2.6`
(Kanonenangriff vorgespult), `?debug=bomb&t=3` (Bombenwurf vorgespult), `&cam=cockpit`, `&run=1` (nicht pausieren).

## Stand
- Fertig: Plan-Schritte 1 bis 9 in einer ersten Fassung, dazu Lenkwaffen, Streubombe, Hubschrauber,
  Jagdflugzeuge und Flakpanzer; 31 Simulationstests grün.
- Geprüft per Screenshot: Desktop 1280 × 720, Handy quer 740 × 360, Handy hoch 360 × 726.
- Nicht geprüft: echtes Fliegen von Hand über längere Zeit, echtes Touch-Gerät, Bildrate auf schwachen Handys.
- Offen: Ton, schießende Gegner (Flakpanzer und Jagdflugzeuge sind bisher nur Ziele), Schäden am eigenen Flugzeug, Treibstoff, weitere Missionen, Mehrspieler.
