# Sandbox War – Implementierung

Technische Details zu allen Teilen des Spiels. Überblick, Starten und Arbeitsregeln: [CLAUDE.md](CLAUDE.md).

## Spielidee
Der Spieler rüstet ein Erdkampfflugzeug aus, startet von einem Flugplatz auf einer erfundenen Insel,
bekämpft Bodenziele mit Bordkanone, Bomben und Raketen und landet wieder. Name, Insel, Mission und
alle Modelle sind eigene Entwürfe; es werden keine Inhalte eines anderen Spiels verwendet.

## Ablauf
1. **Startmenü** (beim Laden der Seite, später über „Einstellungen“): Spielmodus, Schwierigkeit, Ton an/aus,
   dann „Weiter zur Bewaffnung“. Alles bleibt in `localStorage` gespeichert (`tiefflug.mode`, `tiefflug.diff`,
   `tiefflug.sound`).
   **Bewaffnungsbildschirm** – alles auf einer Seite, ohne Scrollen (Desktop, Handy quer und hochkant):
   oben Kopf mit Modus, Schwierigkeit und Knopf „Einstellungen“, ein Satz zum Auftrag; links Frontansicht,
   acht Stationen, Kanone, Treibstoff; rechts die Waffenpalette der gewählten Station mit Masse (und Preis
   im Söldner-Modus), darunter die Beschreibung der gewählten Last; unten Konto (Söldner), Startmasse, Start.
   Nach Absturz oder erfülltem Auftrag kommt man automatisch hierher zurück; ein farbiger Streifen oben
   zeigt das Ergebnis (zerstörte Ziele, Prämien, Konto). Die Bewaffnung bleibt erhalten, „Start“ fliegt sofort.
   Die Steuerung steht nicht mehr hier, sondern wird zu Beginn jedes Flugs 12 s eingeblendet (H schaltet).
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
| Bombe abwerfen (gewählte Bombe, auch Bombenteppich) | B oder Enter (halten = Reihe) | „Bombe“ (unten rechts) |
| Bombe wechseln (nur vorhandene) | N | „Bombe“ (oben) |
| Rakete feuern (Sidewinder, Maverick, HARM, Raketenbehälter) | M (halten = Reihe) | „Rakete“ (unten rechts) |
| Rakete wechseln | , (Komma) | „Rakete“ (oben) |
| Ton an / aus | T | „Ton“ |
| Aufrichten (freies Spiel, Unverwundbar) | U | „Aufrichten“ |
| Klappen (Fahrwerk schaltet automatisch) | F | „Klappen“ |
| Rad- und Luftbremse | X (halten) | „Bremse“ |
| Sicht (Verfolger / Cockpit) | C | Sicht: außen → Cockpit → nach unten → nach hinten. Nach unten: Blick aus dem Rumpf, Bildoberkante = Flugrichtung; mit gewählter Bombe schwenkt er zum vorhergesagten Einschlag (bis 60° nach vorn). Rückblick: Lenkwaffen erfassen Ziele hinter dir |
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
| Leermasse | 8700 kg, dazu bis 2800 kg Treibstoff |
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
- **Stadt** bei (−2400, 400): Raster 8 × 6 mit Wohnhäusern, sechs Hochhäusern in der Mitte, Kirche, Straßen.
- **Hafenort** bei (2500, 1700): Raster 5 × 4 mit Wohnhäusern und Kirche. Zusammen 62 zivile Gebäude
  (`Terrain.TOWNS`).
- **Straße** von (3300, −3900) über die Stellung zum Depot; darauf fährt die Kolonne.
- Darstellung: Geländefarben nach Höhe, Hangneigung und Rauschen (Sand, Gras, trockene Flächen, Fels),
  Körnungstextur für das Geschwindigkeitsgefühl, 5200 Bäume, Meer, Himmelskuppel mit Dunst, Wolken.

## Bewaffnung (`js/world.js`)
Die Waffen sind echte Typen, wie sie ein Erdkampfflugzeug trägt; Werte sind spielgerecht vereinfacht.
Die Liste ist nicht aus einem anderen Spiel übernommen.

| Waffe | Stück je Station | Masse | Daten |
|---|---|---|---|
| Kanone 30 mm | – | 0,7 kg je Schuss | 1500 Schuss (halb: 750), 30 Geschosse/s zu je 2 Schuss, 1000 m/s, Schaden 7, Streuung ±0,004 rad |
| Bomben 250 kg (4er-Träger) | 4 | 30 kg + 250 kg je Bombe | frei fallend, Sprengradius 45 m, Schaden 400 im Zentrum, linear abnehmend |
| Streubombe | 1 | 240 kg | öffnet sich 140 m über Grund in 24 Kleinbomben (Radius 18 m, Schaden 130), Streukreis rund 40 m |
| Raketenbehälter (11 Rohre: 1 Mitte, 10 im Ring) | 11 | 100 kg + 20 kg je Rakete | ungelenkt, 1,2 s Brenndauer mit 420 m/s², Sprengradius 14 m, Schaden 170 |
| Maverick (Luft-Boden) | 3 | 45 kg + 220 kg je Stück | erfasst Bodenziele, 8 km, Erfassungskegel 20°, 320 m/s, Schaden 330 |
| HARM (Anti-Radar) | 1 | 360 kg | erfasst nur Radarziele (Radarturm, Flakpanzer), 9 km, Kegel 26°, 600 m/s, Schaden 260 |
| Sidewinder (Luft-Luft) | 3 | 30 kg + 85 kg je Stück | erfasst nur Luftziele (Hubschrauber, Jagdflugzeuge), 4 km, Kegel 23°, 750 m/s, wendig (2,6 rad/s), 9 s Flugzeit, Annäherungszünder 18 m, Schaden 140 |
| Zusatztank | 1 | 140 kg + Treibstoff | +1100 kg Treibstoff je Tank, keine Waffe; Füllstand gilt für den Gesamttank |

### Kernwaffen (zum Spaß)
| Waffe | Masse | Wirkradius | Sinken am Bremsschirm |
|---|---|---|---|
| Atombombe (Kernspaltung) | 500 kg | 700 m | 32 m/s |
| Wasserstoffbombe (Kernfusion) | 1000 kg | 2000 m | 26 m/s |
| Fusionsbombe (Riese) | 1800 kg | 4800 m | 22 m/s |

- Wasserstoffbombe und Fusionsbombe sind physikalisch dasselbe Prinzip; im Spiel ist die „Fusionsbombe“
  die größte Stufe. Die Radien sind auf die 12,8 km große Insel zugeschnitten, nicht maßstäblich.
- An jeder Station unter dem Flügel, je Station 1 Stück (nicht an den Flügelspitzen, `World.HEAVY`). Sie fallen am Bremsschirm (waagerecht schnell
  abgebremst, Sinken begrenzt), damit das Flugzeug wegkommt. Der Zielpunkt zeigt die Fallzeit an.
- Schaden an Zielen im Zentrum 4000, linear bis zum Rand abnehmend. Die Druckwelle trifft auch das
  eigene Flugzeug (im Zentrum 260 / 320 / 400 % Zustand, linear abnehmend). Aus 1500 m Höhe abgeworfen
  entkommt man; ein Tiefabwurf der Wasserstoffbombe aus 200 m kostet im Test über 80 % Zustand.
- **Abwurfhinweis in der Anzeige** (`World.nukeEscape`): Ist eine Kernwaffe gewählt, steht eine Zeile
  direkt über dem Zustandsbalken: rot „Noch x m steigen für sicheren Abwurf“ (auf 10 m gerundet, für die aktuelle
  Fahrt) oder grün „Abwurf sicher – danach geradeaus weg“. Am Boden nennt sie die nötige Höhe.
  Debug: `?debug=nukehud&w=hbomb&h=1200`.
- Darstellung: Lichtblitz über den ganzen Bildschirm, wachsender Feuerball, Druckwellenring am Boden,
  Pilzwolke (steigt etwa 25 s, verblasst nach 110 s).
- **Krater:** Ausser im Meer reisst jede Kernwaffe einen Krater ins Höhenraster (`Terrain.applyCrater`,
  Schüssel mit Wall): Atombombe 150 m Radius / 35 m tief, Wasserstoffbombe 350 / 70, Fusionsbombe 700 / 120.
  Er gilt für Physik und Bild, gehört zum Weltzustand (`world.craters`, auch im Snapshot) und verschwindet
  mit einer neuen Welt. Bodenziele im Bereich sinken mit ein, Wracks im Krater verschwinden.
- **Zerstörte Kulisse:** Im Wirkradius wird die Erde schwarz (innen) bis braun (aussen). Bäume knicken bis
  75 % des Radius verkohlt vom Zentrum weg um, weiter aussen sind sie versengt, im Krater verschwinden sie.
  Hallen, Turm und Tanks des Flugplatzes werden zu Ruinen, Straßen folgen dem Krater.
- **Trümmer:** Zerstörte Gebäude (auch durch normale Waffen) werden zu Trümmerhaufen mit Mauerresten,
  Fahrzeuge zu verkohlten, schiefen Wracks.

- **Acht Stationen** (`World.STATION_X`): sechs unter dem Flügel bei ±2,2 / ±4,0 / ±6,6 m und zwei an den
  Flügelspitzen bei ±8,75 m. Die Spitzen (`World.TIPS`) nehmen nur „leer“ oder Sidewinder
  (`World.allowed(i)`). Spannweite 17,5 m wie beim echten Vorbild.
  Vorrat je Station in `player.left`; verbraucht wird abwechselnd links und rechts.
- Masse und Zusatzwiderstand der Lasten gehen in das Flugmodell ein und sinken beim Abwurf.
  Abwurf nur in der Luft. Ist eine Waffenart leer, schaltet die Auswahl zur nächsten vorhandenen.
- **Lenkwaffen** erfassen beim Auslösen das Ziel mit dem kleinsten Winkel zur Flugzeugnase
  (`World.findLock`); die Anzeige rahmt es rot ein. Ohne Erfassung starten sie trotzdem: Ihr Suchkopf
  sucht im Flug selbst vor sich (Kegel 1,25 × Erfassungskegel, volle Reichweite ab der Rakete) und schaltet
  auf das erste passende Ziel auf (Ereignis `seekerlock`). Ist das Ziel zerstört, sucht er weiter. Im Flug
  drehen sie mit begrenzter Drehrate auf das Ziel und verfolgen es, auch wenn es sich bewegt; Bodenziele
  werden von oben angeflogen, damit kein Hügel im Weg ist. Die Anzeige meldet „KEIN ZIEL – Suchkopf sucht
  nach dem Start selbst“, solange nichts erfasst ist.
- Standard: Sidewinder an beiden Spitzen; innen Maverick, Raketen, 2 Bomben, Raketen, HARM.

## Ziele
| Typ | Trefferpunkte | Trefferkugel | Besonderheit |
|---|---|---|---|
| Panzer (4, fahren) | 100 | 5 m | Hauptziel |
| Lastwagen (4) | 40 | 4,5 m | |
| Flakpanzer (2) | 70 | 5 m | Radarziel; stärkste Flugabwehr |
| Depothalle (3) | 220 | 13 m | Hauptziel |
| Treibstofftank (2) | 80 | 7 m | Hauptziel |
| Baracke (6) | 120 | 9 m | |
| Radarturm (1) | 90 | 6 m | Radarziel |
| Wohnhaus | 60 | 7 m | zivil, kein Ziel |
| Hochhaus (6) | 200 | 10 m | zivil, kein Ziel |
| Kirche (2) | 120 | 9 m | zivil, kein Ziel |
| Hubschrauber (2) | 45 | 7 m | Luftziel; kreist mit 38 m/s über Depot und Stellung, stürzt nach Abschuss ab |
| Jagdflugzeug (2) | 60 | 8 m | Luftziel; patrouilliert mit 110 m/s in 750 und 900 m Höhe im Kreis über der Inselmitte, verfolgt fliegende Spieler im Umkreis von 4,5 km |

Die Kolonne fährt mit 6 m/s zum Depot und hält dort; ein Wrack blockiert die Nachfolger.
Zerstörte Ziele sacken zusammen, werden schwarz und rauchen 40 s (die ersten 12 s mit Feuer); in den letzten 15 s wird der Rauch dünner und hört dann ganz auf.

## Gegnerfeuer und Schwierigkeit
Gegner schießen in Feuerstößen (1,2 s Feuer, 2,4 s Pause) auf den nächsten Spieler in Reichweite.
Sie halten vor (Flugzeit des Geschosses mal Geschwindigkeit des Flugzeugs); Kurven und Höhenwechsel
lassen die Garben deshalb vorbeigehen. Ein Geschoss trifft im Umkreis von 6 m um das Flugzeug.

| Gegner | Reichweite | Schuss/s | Schaden | Streuung |
|---|---|---|---|---|
| Flakpanzer | 1700 m | 8 | 4 | 0,018 rad |
| Hubschrauber | 1200 m | 6 | 3 | 0,022 rad |
| Jagdflugzeug | 900 m, nur 14° vor der Nase | 10 | 4 | 0,015 rad |
| Panzer | 900 m | 4 | 2 | 0,030 rad |

**Radarturm:** Er führt alle Gegner. Solange er steht, gelten die Reichweiten oben und die Jäger sehen 4,5 km weit. Ist er
zerstört, halbieren sich Sicht und Reichweite aller Einheiten, am Boden und in der Luft (Flak 850 m, Jäger sehen 2,25 km);
die Anzeige meldet es. Die HARM erfasst nur den Radarturm. Prämie im Söldnermodus: 10.000.

Das eigene Flugzeug hält doppelt so viel aus: Schaden durch Gegnerfeuer wird halbiert (`W.ARMOR = 0.5`), zusätzlich zur
Schwierigkeit.

| Schwierigkeit | Streuung | Schaden | Feuerrate |
|---|---|---|---|
| Leicht | × 1,9 | × 0,6 | × 0,7 |
| Mittel | × 1 | × 1 | × 1 |
| Schwer | × 0,6 | × 1,4 | × 1,3 |
| Unverwundbar | Gegner schießen wie auf Mittel, aber kein Schaden: weder Treffer noch eigene Druckwelle. Statt Absturz prallt das Flugzeug waagerecht vom Boden (oder Wasser) ab | | |

Richtwert aus dem Test (30 s Geradeausflug in 350 m Höhe über einen Flakpanzer): leicht etwa 89 %
Zustand übrig, schwer abgeschossen.

## Zustand, Treibstoff, Wartung
- **Zustand** 100 %. Unter 45 % zieht das Flugzeug eine Rauchfahne, unter 20 % brennt es. Bei 0 % ist
  es steuerlos und stürzt ab („Abgeschossen“).
- **Treibstoff** 2800 kg, Verbrauch 0,25 kg/s im Leerlauf bis 4 kg/s bei Vollschub (rund 12 Minuten
  Vollschub). Die Treibstoffmasse zählt zum Fluggewicht. Leerer Tank: Triebwerke aus.
- **Wartung:** Steht das Flugzeug auf dem gelb markierten Vorfeld vor den Hallen (`World.inService`,
  langsamer als 1 m/s), wird repariert (15 %/s), getankt (150 kg/s), die Kanone nachgeladen (60 Schuss/s)
  und alle 1,5 s eine Außenlast wieder aufgehängt, bis der Stand der Bewaffnungswahl erreicht ist.
  Die Karte zeigt die Wartungsfläche als gelben Punkt.

## Flugzeugmodell (Darstellung)
Eigenes, fiktives Modell aus dem Code (`planeModel` in `js/render.js`), Maße wie im Flugmodell (17,5 m Spannweite):
Rumpf als Drehkörper mit gerundeter Nase und Heckkonus, Glaskanzel mit Rahmen, siebenläufige Kanone,
Tragfläche als Grundriss mit gerundeten Spitzen und abgerundeten Kanten, abgesenkte Flügelenden,
stromlinienförmige Fahrwerksgondeln, zwei Triebwerke mit Einlauflippe, Fan, Spinner und Düse, Pylone,
Höhenleitwerk und zwei Seitenleitwerke mit erfundener Kennung „TF 07“. Haut: Tarnanstrich mit Blechstößen,
Nietreihen und feinem Rauschen als Canvas-Textur, Glanz über Phong-Material.
Testansicht: `?debug=fly&cam=show&yaw=0.7&dist=15&up=4`.
Bewegliche Teile: Das Fahrwerk (drei Beine) schwenkt in 2,2 s nach vorn in Gondeln und Rumpf, die Räder
bleiben eingefahren halb sichtbar. Die Landeklappen an der inneren Hinterkante senken sich in 1,2 s um 43°.
Testhilfe: `&flaps=1&gear=0` setzt beide sofort.
Verfolgersicht: 44 m hinter und 13 m über dem Flugzeug, Blick leicht nach unten, damit Boden und Lasten
im Bild sind.

## Absturz und Wrack
Beim Absturz bleibt ein Wrack liegen (`wreckModel` in `js/render.js`, reine Darstellung): Rumpf in zwei
Teilen, abgerissene Nase, losgerissene Triebwerke, ein Flügel am Mittelteil, der andere abgebrochen,
schiefes Leitwerk, ein Rad und rund 20 Trümmerteile entlang der Flugrichtung, dazu eine verbrannte Fläche.
Es brennt 50 s und raucht 90 s, zum Ende hin dünner. Im Wasser treiben nur einige Teile in einem Ölfleck. Die Kamera
kreist langsam um die Absturzstelle, bis der Endbildschirm kommt. Debug: `?debug=crash&t=4`.

## Steuerung (Ergänzungen)
- **Wendigkeit:** Nick- und Rollrate 1,6-mal so hoch wie anfangs (2,16 / 3,04 rad/s), Lastgrenze 7,2 g.
- **Seitenruder (A/D, Q/E):** dreht die Nase und erzeugt Seitenkraft; ohne Querruder legt es das Flugzeug sanft auf
  etwa 28° Schräglage, damit die Kurve sauber wird (rund 35° Kursänderung in 6 s).
- **Schräglage halten:** Das Flugzeug bleibt in der Kurve, solange irgendeine Steuertaste gedrückt ist (Knüppel oder
  Seitenruder). Erst nach 3 s ganz ohne Eingabe richtet es sich sehr sanft auf (langsam ansteigend bis höchstens
  rund 5° je Sekunde). Die Hilfe „Seitenruder legt auf 28°“ wirkt nur beim echten Seitenruder (A/D), nicht beim
  Mitlenken über den Knüppel.
- **Leerlauf bremst:** ohne Schub zusätzlicher Widerstand der Triebwerke (`idleDrag`), Luftbremse (X) stärker.
  In 6 s ohne Schub von 504 auf rund 380 km/h.
- **Hauptwaffe** liegt immer auf der Leertaste (Touch: „Kanone“) und hat links in der Cockpitleiste ein eigenes Feld
  mit Bild und Vorrat. **N** wechselt die Außenlasten und den Bombenschacht (Bomben, Raketen, Lenkwaffen, Bombenteppich).
- **Waffen am Boden:** Bomben, Raketen, Lenkwaffen und der Bombenschacht lassen sich auch im Stand oder beim Rollen
  auslösen (eine Bombe am Boden explodiert direkt unter dem Flugzeug).
- **Lenkwaffe zu weit:** Liegt ein passendes Ziel im Suchkegel, aber außerhalb der Reichweite („ZU WEIT“), startet die
  Lenkwaffe beim Drücken nicht; die Anzeige meldet „Ziel zu weit – max x km“. Ohne Ziel im Kegel startet sie wie bisher
  und sucht selbst.
- **Fahrwerk nur automatisch:** Es gibt keine Taste und keinen Knopf dafür. Unter 60 m über Grund fährt es aus,
  über 120 m ein; am Boden ist es immer ausgefahren.
- **Pause (Esc / P):** unten links „Hauptmenü“ (Spielmodus und Schwierigkeit), Mitte „Weiter“, rechts „Abbrechen“
  (zurück zur Bewaffnung).
- **Lenkwaffen nach hinten:** Solange V (Rückblick) gehalten wird, erfassen Sidewinder, Maverick und HARM Ziele
  hinter dem Flugzeug (Suchkegel zeigt nach hinten). Die Rakete startet nach vorn, kehrt waagerecht im Bogen um und
  fliegt das Ziel von vorn an. Die Lenkung dreht dafür echt um eine Achse (vorher lineares Mischen, das bei Zielen
  genau hinten kaum drehte). Raketenbehälter bleiben ungelenkt.
- **Scharf-Licht:** Die Lasten der gewählten Waffe (Bomben, Raketenbehälter, Lenkwaffen) leuchten hinten mit einem
  pulsierenden roten Punkt.
- **Modell:** geschwungene Vorder- und Hinterkante, elliptische Flügelspitzen, Flügel steigt nach außen sanft an.
  Querruder (außen), Höhenruder und beide Seitenruder bewegen sich sichtbar mit Knüppel und Seitenruder.
- **Rückblick:** **V** halten (Knopf „Zurück“) zeigt die Sicht von vorn nach hinten: Einschläge und Verfolger.
- **Zusammenstoß** mit Bäumen und Gebäuden (Bäume stehen jetzt in der Simulation, `Terrain.trees()`): normal Absturz,
  ein getroffenes Gebäude wird zerstört. Im freien Spiel und bei Unverwundbar wird das Flugzeug herumgeworfen
  (Fahrt −45 %, Drehung) und stürzt nicht ab; **U** (Knopf „Aufrichten“) richtet es waagerecht aus, mindestens
  150 m über Grund und 430 km/h. Im freien Spiel prallt es auch vom Boden ab.

## Kernexplosionen (Darstellung)
Jede Kernwaffe hat einen eigenen Stil (`NUKE_STYLE` in render.js); gemeinsam: gleißender Kern, aufsteigender Feuerball,
kurz aufblitzende Kondensationsglocke, schneller Druckwellenring (2,5 s bis zum Wirkradius), dahinter ein glühender
Feuerring (Fusionsbombe: flackernder Blitzring), Pilzwolke aus weichen Wolkenballen (Hut, Stiel, Bodenwalze),
deren Unterseite am längsten glüht, ein Punktlicht, das das Gelände anleuchtet, und ein gefärbter Bildschirmblitz.
- **Atombombe:** gelb-orange, braune Pilzwolke.
- **Wasserstoffbombe:** weißglühend, violetter Ionisationsschein, zwei Kondensringe am Stiel, roter Glutkern unter dem Hut.
- **Fusionsbombe:** blaue Plasmakugel, deren Zentrum auf dem Boden bleibt (sichtbar als Halbkugel), drei kreisende Energieringe, zuckende Blitze in den ersten 16 s, bläuliche Wolke, blauer Blitz.

Im Zielmodus zeigt ein gestrichelter roter Kreis am Boden den Wirkradius der gewählten Kernwaffe. Sicher ist ein Abwurf,
wenn das Flugzeug bei der Zündung waagerecht weiter als der Wirkradius vom Einschlag entfernt ist; die Höhe zählt nicht
(auch nicht beim Schaden durch die Druckwelle). Die Anzeige sagt z. B. „Sicher: bei Zündung 5,0 km weg (Radius 2,0 km)“.

## Bombenkreis
Liegt irgendein Ziel im Wirkradius am Boden (Gegner, Gebäude, auch zivile), wird der Kreis rot gefüllt, der Zielpunkt rot und
statt „BOMBE“ / „TEPPICH“ steht „ABWERFEN“. Sonst bleibt er gelb.

## Radar
Unten in der Mitte über der Instrumentenreihe (Handy hoch: unten mittig über Knüppel und Feuerknöpfen) liegt ein Radar in Schrägsicht, Kurs nach oben,
Reichweite 6 km mit Ringen bei 2 und 4 km und dem Blickfeld nach vorn. Jeder Kontakt steht auf einem Stiel über
seinem Fußpunkt in der Ebene: Stiel nach oben = höher als ich, nach unten = tiefer (volle Länge bei 1,5 km Unterschied).
Rot (Punkt) Bodenziele, gelb (Dreieck) Luftziele, blau Mitspieler; zivile Gebäude erscheinen nicht. Kontakte außerhalb
der Reichweite sitzen blass am Rand. Links daneben steht „RADAR 6 km“, rechts die Last in g.

## Automatische Pause
Verlässt man den Tab oder das Browserfenster, geht das Spiel in die Pause wie mit Esc (Pausenbildschirm mit
Hauptmenü, Weiter, Abbrechen). Weiter geht es erst mit „Weiter“ oder Esc.

## Zielhilfe der Hauptwaffe
Das Zielkreuz hat einen größeren Kreis (Kegel 0,1 rad ≈ 6° um die Nase, `World.AUTOAIM`). Liegt ein Gegner (nicht zivil)
bis 1,8 km darin, wird der Kreis rot, das Ziel bekommt einen roten Ring und darunter steht „AUTO x m“. Beim Feuern
zielt die Waffe dann selbst auf ihn: Kanone, Doppellaser und Railgun mit Vorhalt für Zielbewegung, eigene Fahrt und
Geschossfall, der Beam-Laser direkt auf das Ziel. Die Streuung der Kanone bleibt. Ohne Gegner im Kreis schießt die
Waffe wie bisher geradeaus.

## Waffengruppen
Außenlasten bilden zwei Gruppen mit je eigener Auswahl: **Raketen** (Sidewinder, Maverick, HARM, Raketenbehälter; M feuert,
Komma schaltet) und **Bomben** (Bombe, Streubombe, Atom-, H- und Fusionsbombe, Bombenteppich; B wirft, N schaltet). In der Cockpitleiste stehen zwei Waffenfelder nebeneinander: links die gewählte Rakete (M · ,), rechts die gewählte
Bombe (B · N), je mit Bild und Stückzahl; die zuletzt benutzte Gruppe ist gelb umrandet. Passt die Leiste nicht in die
Breite, werden alle Anzeigen kleiner. Unter jedem
Waffenfeld steht seine Auswahlliste (Desktop): unter dem Raketenbild Sidewinder, Maverick, HARM, Raketen, unter dem
Bombenbild die Bomben nach Stärke und der Teppich, je Name links und Stückzahl rechts, die gewählte mit ▶. Die ganze
Instrumentenleiste rückt so weit hoch, wie die längere Liste braucht, damit beide Bilder auf gleicher Höhe bleiben.

## Raketen mit Zielsuche auf kurze Entfernung
Ungelenkte Raketen (Raketenbehälter, 11 Schuss) suchen sich bis 600 m vor der Nase (Kegel ±0,6 rad) selbst ein Ziel:
jede Rakete nimmt das Ziel, das der Nase am nächsten liegt und noch von keiner eigenen Rakete angeflogen wird, und dreht
mit bis zu 3,5 rad/s darauf zu. Sind alle Ziele vergeben oder keins in Reichweite, fliegt die Rakete ungelenkt geradeaus.
Zivile Gebäude werden nicht erfasst. Anzeige bei gewählten Raketen: rote Raute = frei, gelbe Raute mit Strich = schon
eine Rakete unterwegs; dazu „RAKETEN: n Ziele erfasst (bis 600 m)“.

## Packs und letzte Bewaffnung
- **Packs je Station:** Bomben 4, Sidewinder 4, Maverick 3, HARM 2, Raketenbehälter 11 Schuss, Kernwaffen 1.
  Das 3D-Modell zeigt bis zu 4 Bomben (2 × 2) und bis zu 4 Lenkwaffen (2 × 2) je Station.
- **Letzte Bewaffnung:** Beim Start (und beim Neubewaffnen am Boden) wird die Bewaffnung gespeichert
  (`tiefflug.lastLoadout`: Stationen, Bordwaffe, Munition, Schacht, Tankfüllung). Nach dem Neuladen der Seite oder bei
  einem neuen Spiel steht sie wieder im Bewaffnungsbildschirm. Ungültige Einträge werden verworfen; dann gilt die
  Standardbeladung.

## Triebwerke und Schubdüse (Booster)
- **Düsen glühen:** Die Triebwerksdüsen glühen mit dem Schub von dunkelrot über orange bis hellgelb, ab etwa 80 % Schub
  schaut eine kurze Flamme heraus.
- **Booster:** Außenlast für jede Station unter dem Flügel (260 kg, 4.000 Credits). Umschalt halten (Handy: Knopf
  „Boost“) gibt je Düse 200 kN Zusatzschub (die beiden Triebwerke: 82 kN), auch am Boden beim Startlauf. Alle Düsen
  brennen gleichzeitig, zusammen 10 s; die Ladung steht in Prozent als blauer Balken über dem Kanonenfeld.

  | Düsen | Zusatzschub | Startlauf bei Vollschub (Standardlast) |
  |---|---|---|
  | 0 | – | 11,8 s, 385 m |
  | 1 | 200 kN | 4,6 s, 159 m |
  | 2 | 400 kN | 2,7 s, 96 m |
  | 4 | 800 kN | 1,4 s, 52 m |

  Im Flug mit zwei Düsen: 10 s ab 396 km/h ergeben 845 statt 520 km/h. Beim Brennen: blaue Flamme mit Stoßknoten am
  Pod, Röhren im Ton. Auf dem Vorfeld laden die Düsen nach, beim Neubewaffnen sind sie voll; im freien Spiel unendlich.
- **Knopfleiste:** „Boost“ erscheint nur mit geladenen Schubdüsen; dafür fällt „Neu“ weg (Neustart über Pause → Abbrechen
  oder Taste R).
- Testbild: `?debug=fly&cam=show&yaw=0.35&dist=13&thr=1&boost=1&booster=1`.

## Kampfhubschrauber
Im Bewaffnungsbildschirm unter „Fluggerät“ wählbar (wird mit der Bewaffnung gemerkt). Eigener Entwurf: schlanker
Rumpf mit Tandemkanzel, Triebwerksbuckel, Stummelflügel, Kanonenturm unter der Nase, Rotor mit fünf Blättern, Heckrotor,
Kufen.
- **Lasten:** vier Stationen an den Stummelflügeln (2–5): alles außer Kernwaffen; kein Bombenschacht. Bordwaffen wie beim
  Flugzeug. Leermasse 5,2 t, Treibstoff 1300 kg.
- **Flugmodell** (`F.stepHeli` in `js/flight.js`): Der Schubhebel stellt die Steig-/Sinkrate ein: 50 % hält die Höhe,
  darüber steigt er (100 %: 18 m/s), darunter sinkt er (0 %: 18 m/s). Der Rotor regelt den nötigen Schub selbst, höchstens
  170 kN. Knüppel vor gibt die Fahrt vor (ganz vor: Höchstfahrt), losgelassen bremst er selbst bis zum Schweben
  (aus 180 km/h in rund 10 s), zurück fliegt er rückwärts (bis 54 km/h); die Nase neigt sich dafür selbst (bis 24°); links/rechts legt ihn schräg
  (seitwärts, im Vorwärtsflug Kurve). Seitenruder dreht auf der Stelle. Ohne Eingabe richtet er sich gerade. Höchstfahrt
  rund 230 km/h; Booster schieben nach vorn. Raketen starten immer entlang der Nase.
- **Rotor:** Unter 12 % Schub läuft er in rund 4,5 s aus, der Hubschrauber fällt dann frei (im Test 34 m/s nach 5 s).
  Mit Schub dreht er in 2,5 s wieder hoch. Die Anzeige meldet „ROTOR x % – läuft aus, Schub geben!“. Am Boden steht er
  zu Beginn still und dreht mit dem ersten Schub hoch.
- **Landen:** überall auf festem Boden, nicht zu hart (unter 7 m/s), nicht zu schief, nicht zu schnell; Wasser ist Absturz.
  Kein Fahrwerk und keine Klappen.
- Testhilfe: `?debug=fly&craft=heli`.

**Zielhilfe sichtbar:** Mit Zielhilfe fliegen Schüsse und die Railgun-Spur sichtbar aufs Ziel; die Spur endet dort.

**Reichweite der Bordwaffen:** Kanone 2,2 km, Beam-Laser 2,5 km, Doppellaser 2,9 km, Railgun 4 km. Die Zielhilfe
greift bis 1,8 km, bei der Railgun bis 4 km.

## Sternenjäger
Eigener Entwurf (kein Nachbau): Nadelrumpf, vorwärts gepfeilte Flächen mit zwei Triebwerksgondeln und blauen Düsen,
Rückenflosse, Laserrohre an den Flügelspitzen, dunkles Blaugrau mit türkisen Leuchtlinien.
- **Flugmodell:** das des Flugzeugs mit eigenen Werten (`F.S`): 190 kN Schub, 6,5 t leer, wenig Widerstand, Abriss erst
  bei rund 29°. Abheben nach gut 100 m, nach 30 s über 700 km/h.
- **Lasten:** sechs Stationen (`W.STAR_X`, `W.STAR_ST`): 2 und 5 oben auf den Flügeln (`W.STAR_TOP`, nur Raketen und
  Lenkwaffen), 1, 3, 4 und 6 darunter (alles einschließlich Kernwaffen). Bombenschacht wie beim Flugzeug.
  Bordwaffe feuert aus den Flügelspitzen (Mündungen ±6,5 m). Treibstoff 2200 kg.
- Testhilfe: `?debug=fly&craft=star`.

## Schlachtkreuzer
Eigener Entwurf (kein Nachbau): rund 280 m langer, flacher Spindelrumpf (Höhe 0,4 der Breite) mit zwei flachen
Seitengondeln, flachem Deckaufbau mit Kommandoturm und Masten, Triebwerksblock mit vier blauen Düsen in einer Reihe.
Schwebt wie ein Luftschiff (`F.C`, `F.stepShip`).
- **Steuerung:** Knüppel vor/zurück = Fahrt (bis 340 km/h, zurück 72 km/h; los: hält an), links/rechts oder A/D drehen
  (0,22 rad/s), Schub 50 % hält die Höhe (mehr steigt bis 20 m/s, weniger sinkt). Bleibt mindestens 22 m über dem
  Boden (Bug und Heck mitgeprüft). Maus: Zeiger dreht nur die Kamera um das Schiff.
- **12 Waffentürme** (`W.SHIP_TURRETS`): je 6 oben und unten (vorn, Mitte, hinten; links und rechts). Jeder Turm trägt
  eine wählbare Bordwaffe (`loadout.shipGuns`: Kanone, Beam-Laser, Doppellaser, Railgun oder leer; Standard
  `W.SHIP_DEFAULT`) und feuert selbst mit Vorhalt auf militärische Ziele in seinem Halbraum. Werte aus der Waffe
  (`W.turretOf`): Reichweite wie die Bordwaffe, höchstens 8 Schuss/s, Schaden je Sekunde wie die Waffe; Railgun mit Spur.
  Unbegrenzte Munition. Bewaffnungsbildschirm: Raster „oben/unten“ × 6, Klick wechselt die Waffe, Zeile „alle“.
- **Bordwaffe am Bug** (Leertaste), Mündung 140 m vor der Mitte. **Zwei Stationen** unter dem Rumpf (3 und 4, `W.SHIP_X`,
  alles einschließlich Kernwaffen), Bombenschacht möglich. Lasten starten 9 m unter der Mitte.
- **Panzerung:** `armor 0.12` (1667 Energiepunkte); großes Trefferziel (60 m).
- Testhilfe: `?debug=ground&craft=ship`.

## Kampfpanzer
Allgemeiner moderner Kampfpanzer (flache Wanne, breiter kantiger Turm, langes Rohr mit Rauchabsauger, Ketten mit sieben
Laufrollen). `F.T`, `F.stepTank`: `ac.hull` ist die Lage der Wanne (folgt dem Gelände), `ac.q` die Richtung von Turm
und Rohr.
- **Steuerung:** W/S oder Pfeil hoch/runter fahren (bis 70 km/h vor, 29 km/h zurück; Gas 9 m/s², Bremsen 16 m/s²),
  A/D oder Pfeil links/rechts Wanne drehen, Q/E Turm drehen, Bild auf/ab Rohr heben/senken (-6° bis +20°). X bremst.
  Maus: Turm dreht zum Zeiger, Zeiger oben/unten hebt/senkt das Rohr. Kamera, Zielkreuz und Waffen folgen Turm und Rohr.
  Lasten sind am Modell sichtbar: Seiten an der Wanne, Turmdach dreht mit dem Turm.
- **Waffe:** Panzerkanone 120 mm (40 Schuss, alle 3 s, 380 Schaden, reicht 4,3 km; Sprenggranate `W.SHELL`: Explosion
  mit 12 m Radius); wahlweise Beam-Laser, Doppellaser, Railgun. Kein Schacht.
- **Vier Slots** (`W.TANK_X`, `W.TANK_NAMES`): Seite links (2), Turm links (3), Turm rechts (4), Seite rechts (5). Erlaubt:
  Sidewinder, Maverick, HARM, Raketenbehälter, Booster; keine Bomben. Lasten starten 2,2 m über der Mitte.
  Booster am Panzer: Höchstfahrt und Beschleunigung × (1 + 0,6 je Düse).
- **Gelände:** Wasser, zu steile Hänge, Bäume und Gebäude halten ihn auf. Panzerung `armor 0.4` (500 Energiepunkte).
- Testhilfe: `?debug=ground&craft=tank`.

## Energie und Panzerung
Jedes Fahrzeug hat 100 % Zustand; ankommender Gegnerschaden = Schaden × `W.ARMOR` (0,5) × `W.CRAFT[c].armor`.
`W.energyOf(c)` rechnet das in Energiepunkte um und steht im Bewaffnungsbildschirm über dem Bild und auf den
Fahrzeugknöpfen: Flugzeug 200, Hubschrauber 160, Sternenjäger 200, Panzer 500, Schlachtkreuzer 1667.

## Maussteuerung (`js/input.js`, `mouseSteer` in `js/main.js`)
- **Tasten:** links = Hauptwaffe, rechts = Rakete, Mitte = Bombe (Kontextmenü und Mittelklick-Scrollen sind im Flug aus).
- **Waffenfelder:** Klick oder Tipp auf Kanonen-, Raketen- oder Bombenfeld der Cockpitleiste feuert diese Waffe, solange
  gedrückt (`TF.Hud.hits`, `TF.Hud.hitTest`); geht auch auf dem Handy.
- **Zeiger:** Abstand von der Bildmitte (−1..1 bei 35 % der Fensterbreite/-höhe, Totzone 6 %):
  Flugzeug und Sternenjäger legen sich auf Schräglage `nx × 66°` und ziehen/drücken mit `−ny × 1,4` (am Boden lenkt das
  Bugrad); Hubschrauber dreht mit `nx`; Panzer dreht den Turm mit `nx` und das Rohr mit `ny`; Schlachtkreuzer: nur Kamera.
- **Mauslock:** Der erste Klick ins Spiel fängt den Zeiger (Pointer Lock); dann zählt nur die Bewegung als virtueller
  Zeiger (Ring in der Anzeige). Esc gibt die Maus frei und pausiert; „Weiter“ fängt sie wieder.
- Tasten haben nur auf der Achse Vorrang, die die Maus steuert (Flugzeug: Knüppel/Seitenruder; Hubschrauber: Seitenruder;
  Panzer: Q/E und Bild auf/ab). Gas geben (W/S) stört die Maus nie. Nur aktiv, solange der Zeiger im Fenster ist und
  bewegt wurde. **O** schaltet die Maussteuerung (gespeichert in `tiefflug.mouse`); auf Touch-Geräten aus.
- Testhilfe: `?debug=fly&run=1&mx=850&my=200&rc=350` setzt den Zeiger, klickt nach `rc` ms rechts und schreibt
  Lage und Sidewinder-Zahl in `#dbgout` (`--dump-dom`).

## Landen und Bremsen
- **Nase runter:** In der Luft wirkt das Höhenruder mindestens halb; Drücken senkt die Nase immer mit mindestens 70 %
  der Nickrate (aus 63° Steigflug bei 160 km/h in 0,9 s waagerecht).
- **Tolerante Landung:** Aufsetzen geht gut bis 9 m/s Sinken, rund 40° Querlage, Nase -20° bis +35°; im Gelände bis
  270 km/h. Beim Aufsetzen springt das Flugzeug nicht hoch. Hubschrauber: bis 9 m/s Sinken, 40° Lage, 126 km/h.
- **Luftbremse (X):** Widerstand 0,5 (vorher 0,22): in 5 s von 504 auf rund 300 km/h statt 410.
- **Radbremse (X am Boden):** knapp 1 g; aus 200 km/h Stillstand in rund 3 s.

## Pause
„Hauptmenü“ fragt nach: „Aktuelles Spiel beenden und zum Hauptmenü?“ mit „Nein, weiterspielen“ und „Ja, Spiel beenden“.

## Gegnermodelle
Panzer: Kettenlaufwerk mit Laufrollen und Schürzen, schräge Bugplatte, Turm mit Blende, Rohr mit Mündungsbremse,
Luke, MG, Antenne. Flakpanzer: Turm mit Zwillingskanonen und drehendem Suchradar. Lastwagen: sechs Räder, Fahrerhaus mit Scheibe und Scheinwerfern, Plane
mit Spriegeln. Hubschrauber: Glaskanzel, vierblättriger Rotor, drehender Heckrotor, Stummelflügel mit Raketen, Kufen.
Jagdflugzeug: Lufteinläufe, Deltaflügel, schräges Doppelleitwerk, zwei glühende Düsen. Tarnfarben je Fahrzeug leicht
verschieden. Testbild: `?debug=units&cam=cockpit&nohud=1` (Boden) bzw. `&air=1` (Luft).

## Explosionen
Normale Explosionen (Bomben, Raketen, zerstörte Ziele): Feuerball und Rauch wie bisher, dazu ein Funkenregen in alle
Richtungen, ein heller Blitzring, der sich in 0,55 s flach über den Boden ausbreitet (ab Größe 8), und 8–36 Trümmerbrocken,
die im Bogen wegfliegen, sich drehen, teils brennend Rauch ziehen und einige Sekunden liegen bleiben (höchstens 400
gleichzeitig). Fusionsbombe: Hut der Pilzwolke 40 % kleiner, Lichthof schwächer. Testbild: `?debug=boom&t=0.3&size=45`.

## Neu bewaffnen am Boden
Steht das Flugzeug auf dem Flugplatz (unter 3 m/s), hat die Pause den Knopf „Bewaffnung ändern · Reparieren“. Er öffnet
den Bewaffnungsbildschirm im selben Flug: „Reparieren“ setzt den Zustand auf 100 % (Söldner: 150 je Prozent),
„Tanken“ füllt den Tank (Söldner: 1 je kg), „Weiterfliegen“ lädt die gewählte Bewaffnung voll und setzt den Flug fort
(Söldner: Kosten der Bewaffnung ohne Treibstoff). Der Treibstoff bleibt dabei, wie er ist, bis man tankt.

## Geschoss-Kamera (K)
K löst die aktive Waffe aus (die zuletzt mit B oder M benutzte Gruppe) und die Kamera fliegt hinter dem Geschoss her bis
zum Einschlag. Danach bleibt sie 3 s auf die Einschlagstelle gerichtet stehen und springt dann zur normalen Sicht
zurück; ein zweites K, C (Sicht) oder V (Rückblick) springt sofort zurück. Knopf „Kamera“ in der Knopfleiste. Ist keine Außenlast gewählt oder leer,
meldet die Anzeige „Nichts ausgelöst“. Die Simulation läuft dabei normal weiter; solange man nicht steuert, hält ein Autopilot Höhe und Flügel waagerecht.
Mit gehaltenem V (Rückblick) und K folgt die Kamera trotzdem der Rakete; erst ein neuer Druck auf V beendet sie.

## Bombenschacht und Bordwaffen
- **Bombenschacht** im Rumpf (`World.BAY`): wählbar leer, 150 oder 300 Kleinbomben (je 8 kg, 40 Cr).
  Als Waffe „Bombenteppich“ (mit N wie jede andere Bombe wählbar): sobald gewählt, stehen die Klappen offen; Abwurf (B)
  gedrückt halten, dann fallen 12 Bomben je Sekunde abwechselnd aus zwei Reihen mit leichter Streuung.
  Kleinbombe: Sprengradius 14 m, Schaden 120. Die Anzeige zeigt den Einschlagpunkt mit Ring („TEPPICH“).
  Die Klappen schließen nach einem Waffenwechsel. Der Schacht ist ab Werk mit 150 Bomben gefüllt. Die Wartung füllt den Schacht wieder auf.
- **Bordwaffe** (`World.GUNS`, Beladung `gunType`), jeweils volle oder halbe Füllung:

| Waffe | Vorrat | Feuerrate | Geschoss | Schaden | Besonderheit |
|---|---|---|---|---|---|
| Kanone | 1500 Schuss | 30/s (2 Schuss je Takt) | 1000 m/s, fällt | 7 | Standard, 0,7 kg je Schuss |
| Beam-Laser (Dauerstrahl) | 1000 Energie (80 je Sekunde, reicht 12,5 s) | Dauerstrahl | sofort, bis 2,5 km | 110 je Sekunde | roter Dauerstrahl solange gedrückt, trifft das erste Ziel oder den Boden; Panzer in etwa 1 s |
| Doppellaser | 1000 (2 je Schuss) | 6/s | 2200 m/s, gerade | 24 je Strahl | feuert aus beiden Flügelspitzen, Strahlen treffen sich in 600 m |
| Railgun | 150 | 0,7/s | 7000 m/s, gerade | 450 | ein Treffer zerstört einen Panzer, 2 kg je Geschoss, 40 Credits je Schuss; dicke blaue Spur, Ringe alle 4 m genau mittig auf der Strahlachse, bleibt 1,6 s stehen |

Im Bewaffnungsbildschirm steht beim Bordwaffen-Knopf der Vorrat als Zahl mit ×, z. B. „Bordkanone: 1500×“; ein Klick
schaltet auf halben Vorrat (750×).

  Der Vorhaltepunkt rechnet mit der Geschossgeschwindigkeit der gewählten Waffe (ohne Fall bei Laser und Railgun).

## Favoriten
Knopf „★ Favoriten“ oben rechts im Flugzeugbild (Handy quer: im Kopf). Er öffnet eine Liste: Klick lädt,
„×“ löscht, „+ Neu“ zeigt ein Namensfeld, „Speichern“ (oder Enter) legt die aktuelle Bewaffnung an. Der Startknopf
steht unten in der Mitte. Gespeichert wird die Bewaffnung (Stationen, Bordwaffe, Munition,
Schacht, Treibstoff) unter einem Namen im Browser (`localStorage` `tiefflug.favs`, höchstens 8). Ein Klick auf
einen Favoriten lädt ihn, „×“ löscht ihn.

## Cockpitleiste
Eine Reihe gleich hoher Instrumente (`js/hud.js`), jeweils mit Wert und Beschriftung darunter. Desktop und
Handy quer: unten mittig (quer zwischen Knüppel und Feuerknöpfen); Handy hoch: oben unter der Knopfleiste.
Von links:
- **Schubhebel** (nur Desktop, auf dem Handy gibt es den Schubregler): Griff fährt mit dem Schub nach oben.
- **Fahrtmesser:** 0–900 km/h über 300°, Ziffern ×100, Bögen grün 250–700, gelb 700–800, rot ab 800.
- **Zustand:** eigenes Flugzeug von oben, Farbe von grün über gelb nach rot, unter 25 % blinkend rot.
- **Treibstoff:** senkrechter Füllstand (V oben, L unten); mit Zusatztanks markiert ein gelber Strich den Haupttank.
- **Höhenmesser:** langer Zeiger 1000 m je Umdrehung, kurzer 10 000 m; darunter Höhe über Grund.
- **Variometer:** ±30 m/s, Null links, Steigen nach oben.
- **Waffenfeld:** Bild der gewählten Waffe, Stückzahl, darunter Name und Kanonenmunition. Leer: rot hinterlegt mit „LEER“.
  Am Desktop steht rechts daneben die Liste aller Waffen.

## Zielhilfen
- **Lenkwaffen:** Der Kasten zeigt das Ziel vor der Nase, auch bis zur dreifachen Reichweite. Darunter
  stehen Entfernung und „IN REICHWEITE“ (roter, pulsierender Kasten) oder „ZU WEIT (max x km)“ (gelb, gestrichelt).
  Gefeuert werden kann trotzdem; der Suchkopf schaltet auf, sobald das Ziel in seiner Reichweite liegt.
  Im Flug rechnen Lenkwaffen den Vorhalt aus der Zielbewegung und treffen Luftziele per Annäherungszünder.
- **Bomben – Einschlagpunkt:** Gelber Kreis am vorausberechneten Einschlag (`World.predictBomb`). Bei Bombe und
  Streubombe zusätzlich der Wirkradius als Ring am Boden (Bombe 45 m, Streubombe 40 m = Streuung plus
  Sprengradius); Ziele im Ring bekommen ein rotes Dreieck, zivile Gebäude ein weißes. Kernwaffen: nur der Punkt
  mit Fallzeit (der Wirkradius wäre größer als das Bild).
- **Kanone – Vorhaltepunkt:** Für das nächste Ziel bis 1800 m im Kegel von 26° vor der Nase zeigt ein gelber
  Kreis mit Kreuz, wohin man zielen muss: Zielbewegung über die Geschossflugzeit und Geschossfall eingerechnet,
  gestrichelte Linie vom Ziel zum Punkt, Entfernung daneben.

## Hilfe zur Steuerung
Zu Beginn jedes Flugs blendet das Spiel die Steuerung 12 s lang oben ein, ohne anzuhalten. **H**, **F1**
oder der Knopf „Hilfe“ blenden sie jederzeit ein und aus. Der Pausenbildschirm (**P**, **Esc**, Knopf
„Pause“) zeigt sie ebenfalls. Der Text steht an einer Stelle (`controlsHtml` in `js/main.js`).

**Knopfleiste oben rechts** (Desktop und Handy gleich): Waffe, Klappen, Bremse (halten), Sicht,
Ton, Hilfe, Pause, Neu. Am Desktop steht die Taste klein dahinter, die Knöpfe sind mit der Maus bedienbar.
Auf Start-, Pausen- und Endbildschirm ist die Leiste ausgeblendet.

## Ton
Alle Töne erzeugt `js/sound.js` zur Laufzeit mit Web Audio (Oszillatoren und gefiltertes Rauschen); es gibt
keine Tondateien. Der Ton startet mit dem Klick auf „Start“ (Browser verlangen eine Eingabe).

- **Dauertöne:** Triebwerk (Grollen, Pfeifen und Strahlrauschen folgen dem Schub), Fahrtwind (folgt der
  Fahrt), Kanone (Schnarren, solange gefeuert wird).
- **Warntöne:** Überziehen (schnelles Piepen), Zielerfassung einer Lenkwaffe (hoher Ton), unter 15 %
  Treibstoff (langsames Piepen).
- **Ereignisse:** Abwurf, Raketen- und Lenkwaffenstart, Explosionen, Flak-Sprengwolken,
  Kanoneneinschläge, Treffer am eigenen Flugzeug, Absturz, Fahrwerk, Klappen, Waffenwechsel, Wartung,
  Prämie, Abzug, Auftrag erfüllt, Kernexplosion mit langem Grollen.
- **Fallende Bombe:** Nach dem Abwurf pfeift die Bombe bis zum Einschlag – hoch und leise beginnend, in der
  Tonhöhe fallend und lauter werdend, mit leichtem Flattern und Luftrauschen. Die Dauer kommt aus der
  vorhergesagten Fallzeit; bei langen Fällen (Kernwaffen am Bremsschirm) pfeifen nur die letzten 7 s,
  tiefer als bei der normalen Bombe.
- **Entfernung:** Explosionen sind mit dem Abstand leiser und dumpfer und kommen um die Schalllaufzeit
  verzögert an (höchstens 6 s).
- **Ein/Aus:** Taste **M** im Flug oder Knopf „Ton“ auf dem Startbildschirm; gespeichert in
  `localStorage` (`tiefflug.sound`). In der Pause und nach dem Absturz schweigen die Dauertöne.

## Spielmodi
Auf dem Startbildschirm wählbar (`World.MODES`, gespeichert in `localStorage` als `tiefflug.mode`):

| Modus | Auftrag | Vorräte | Geld |
|---|---|---|---|
| **Karriere** (Standard) | ja | begrenzt, Wartung frei | nein |
| **Söldner** | ja | begrenzt, alles kostet | ja |
| **Freies Spiel** | ja, aber nur zum Spaß | Munition und Treibstoff unendlich (`player.infinite`) | nein |

Im freien Spiel werden Außenlasten, Kanonenmunition und Treibstoff nicht verbraucht (Anzeige „∞“).
Der Zustand bleibt begrenzt. Bisher gibt es einen Auftrag; weitere Missionen für Karriere und Söldner sind offen.

## Geld
Gilt nur im Modus **Söldner**. Währung: Credits (Cr). Alle Werte stehen in `World.MONEY`;
`player.money === null` heißt ohne Geld.

| Kauf | Preis |
|---|---|
| Bomben (2 Stück) | 3.000 |
| Streubombe | 2.500 |
| Raketenbehälter (11 Raketen) | 3.000 |
| Maverick (2 Stück) | 12.000 |
| HARM | 8.000 |
| Sidewinder (2 Stück) | 8.000 |
| Zusatztank (Träger, Treibstoff extra) | 1.500 |
| Atombombe / Wasserstoffbombe / Fusionsbombe | 60.000 / 150.000 / 400.000 |
| Kanonenmunition | 2 je Schuss (voll 2.200) |
| Treibstoff | 1 je kg (voller Tank 2.800); wählbar 50, 75 oder 100 % |
| Reparatur | 150 je Prozent Zustand |

| Prämie | Betrag |
|---|---|
| Lastwagen 2.000 · Baracke 1.500 · Depothalle 5.000 · Treibstofftank 5.000 | |
| Panzer 6.000 · Radarturm 7.000 · Flakpanzer 8.000 · Hubschrauber 9.000 · Jagdflugzeug 15.000 | |
| Auftrag erfüllt und gelandet | 20.000 |
| Zerstörtes ziviles Gebäude (nur Söldner: alles Zerstörte bringt Geld) | Wohnhaus 1.000 · Kirche 2.000 · Hochhaus 3.000 |

- **Startkonto 70.000.** Die Standardbeladung kostet 59.800 (mit 150 Bomben im Schacht). Der Einkauf (`World.loadoutCost`) wird beim
  Start abgezogen; reicht das Konto nicht, ist „Start“ gesperrt. Gekauftes wird nicht erstattet,
  auch nicht nach Absturz oder Neustart.
- **Wartung auf dem Vorfeld** kostet dieselben Preise und kauft nur, was das Konto hergibt (Reihenfolge:
  Reparatur, Treibstoff, Munition, dann Außenlasten). Reicht es nicht, meldet das Spiel „Wartung gestoppt“.
- **Konto** steht oben in der Anzeige, Prämien und Abzüge erscheinen als Meldung, der Endbildschirm zeigt
  Ausgaben, Prämien, Abzüge und Kontostand. Das Konto wird laufend in `localStorage`
  (`tiefflug.money`) gesichert und gilt für den nächsten Einsatz.
  Unter 12.000 bietet der Startbildschirm „Neues Konto“ an. Debug-Aufrufe rechnen mit dem Startkonto
  und speichern nichts.

## Zivile Gebäude
Stadt und Hafenort sind keine Ziele: keine Zielmarken, Lenkwaffen erfassen sie nicht, auf der Karte
sind sie kleine helle Punkte. Sie können aber zerstört werden. `mission.civil` zählt sie; beim ersten
Treffer kommt eine Meldung, die Anzeige nennt die Zahl, und am Ende heißt es statt „Einsatz
erfolgreich“ dann „Auftrag erfüllt – mit zivilen Schäden“. Im Söldnermodus bringt jedes zerstörte zivile Gebäude Geld
(siehe Prämien); in der Karriere soll es später von der jeweiligen Mission abhängen.

## Mission
`fly` → alle 9 Hauptziele zerstört → `rtb` → auf dem Flugplatz stehen (unter 3 m/s) → `won`.

## Anzeigen (`js/hud.js`)
Fahrt, Lastvielfaches, Höhe über Meer und Grund, Steigrate, Kursband mit Peilung zum nächsten
Hauptziel (nach Auftragserfüllung zum Platz), Balken für Zustand und Treibstoff, roter Rand bei
Treffern, Hinweis „Wartung läuft“, Zielkreuz der Kanone (Punkt 1200 m voraus),
Flugrichtungsmarke, Bombenzielpunkt (vorausberechneter Einschlag, auch für die Streubombe),
Erfassungsrahmen der gewählten Lenkwaffe, Bild der gewählten Waffe links neben der Waffenliste, Zielmarken (rot = Hauptziel,
gelb = Nebenziel), Karte, Waffenvorrat, Warnungen ÜBERZIEHEN / HOCHZIEHEN / FAHRWERK / TREIBSTOFF KNAPP,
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
`?debug=ground` (sofort auf der Bahn), `?debug=service&run=1` (beschädigt auf dem Vorfeld),
`?debug=flak&t=11` (Überflug über einen Flakpanzer), `?debug=town` (Anflug auf die Stadt),
`?debug=nuke&w=hbomb&t=14` (Kernexplosion über dem Depot, 14 s danach), `?debug=fly` (im Anflug, pausiert), `?debug=strafe&t=2.6`
(Kanonenangriff vorgespult), `?debug=bomb&t=3` (Bombenwurf vorgespult), `&cam=cockpit`, `&run=1` (nicht pausieren).
