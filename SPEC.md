# Tiefflug – Spezifikation

## Spielidee
Der Spieler rüstet ein Erdkampfflugzeug aus, startet von einem Flugplatz auf einer erfundenen Insel,
bekämpft Bodenziele mit Bordkanone, Bomben und Raketen und landet wieder. Name, Insel, Mission und
alle Modelle sind eigene Entwürfe; es werden keine Inhalte eines anderen Spiels verwendet.

## Ablauf
1. **Bewaffnungsbildschirm:** Auftrag lesen, sechs Stationen per Klick durchschalten
   (leer → Bombe → Raketenbehälter), Kanonenmunition voll oder halb, dann „Start“.
   Oben zeigt eine Frontansicht des Flugzeugs die gewählten Lasten an den Stationen (auch dort
   anklickbar), darunter hat jede Station ein Bild ihrer Last, die Kanone ein Bild mit Munitionsgurt
   (voll: 15 Patronen, halb: 8). Alle Bilder sind eigene SVG-Zeichnungen aus `js/art.js` mit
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
| Waffe wechseln | V | „Waffe“ |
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
| Waffe | Daten |
|---|---|
| Kanone | 1100 Schuss (halb: 550), 30 Geschosse/s zu je 2 Schuss, 1000 m/s, Schaden 7, Streuung ±0,004 rad |
| Bombe 250 kg | frei fallend, Sprengradius 45 m, Schaden 400 im Zentrum, linear abnehmend |
| Rakete | 7 je Behälter, 1,2 s Brenndauer mit 420 m/s², Sprengradius 14 m, Schaden 170 |

Sechs Stationen, je leer, Bombe oder Raketenbehälter. Masse und Zusatzwiderstand der Lasten gehen in
das Flugmodell ein und sinken beim Abwurf. Abwurf nur in der Luft. Standard: Raketen außen, vier Bomben.

## Ziele
| Typ | Trefferpunkte | Trefferkugel | Hauptziel |
|---|---|---|---|
| Panzer (4, fahren) | 100 | 5 m | ja |
| Lastwagen (4) | 40 | 4,5 m | nein |
| Depothalle (3) | 220 | 13 m | ja |
| Treibstofftank (2) | 80 | 7 m | ja |
| Baracke (6) | 120 | 9 m | nein |
| Radarturm (1) | 90 | 6 m | nein |

Die Kolonne fährt mit 6 m/s zum Depot und hält dort; ein Wrack blockiert die Nachfolger.
Zerstörte Ziele sacken zusammen, werden schwarz und rauchen 90 s.

## Mission
`fly` → alle 9 Hauptziele zerstört → `rtb` → auf dem Flugplatz stehen (unter 3 m/s) → `won`.

## Anzeigen (`js/hud.js`)
Fahrt, Lastvielfaches, Höhe über Meer und Grund, Steigrate, Kursband mit Peilung zum nächsten
Hauptziel (nach Auftragserfüllung zum Platz), Zielkreuz der Kanone (Punkt 1200 m voraus),
Flugrichtungsmarke, Bombenzielpunkt (vorausberechneter Einschlag), Zielmarken (rot = Hauptziel,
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
- Fertig: Plan-Schritte 1 bis 9 in einer ersten Fassung; 22 Simulationstests grün.
- Geprüft per Screenshot: Desktop 1280 × 720, Handy quer 740 × 360, Handy hoch 360 × 726.
- Nicht geprüft: echtes Fliegen von Hand über längere Zeit, echtes Touch-Gerät, Bildrate auf schwachen Handys.
- Offen: Ton, Flugabwehr, Schäden am eigenen Flugzeug, Treibstoff, weitere Missionen, Mehrspieler.
