# Story-Plan und Notizen

## Fehler: „Das Licht geht aus!“ kam im Endlos-Modus nie (Dezember 2026)

**Was passiert ist:** Nach dem Update „erstes Dunkel garantiert zwischen 300 und 400 m“
kam das Dunkel-Ereignis beim Spielen nie, auch nicht bei 600 m.

**Ursache:** Der Browser hat die **alten Spieldateien** aus seinem Zwischenspeicher (Cache) benutzt.
In `index.html` werden alle Skripte mit einer Versionsnummer geladen, z. B. `js/endlos-logik.js?v=10`.
Diese Nummer wurde bei den letzten Updates **nicht erhöht**. Darum hielt der Browser die Dateien
für unverändert und lud sie nicht neu. Das passiert besonders am Handy und auf GitHub Pages.
In der alten Datei kam das Dunkel erst ab 500 m, und dann nur zufällig und selten.

**Der Spiel-Code selbst war richtig:** Getestet wurde wie beim echten Spielen: Menü → „Endlos“ → „Los geht's!“
ab 0 m, mit einem Kletter-Roboter (läuft zur Leiter, klettert, springt über Lücken).
Ergebnis aus 5 Läufen:

| Lauf | Graf Gewitter (soll 150–250 m) | Licht geht aus (soll 300–400 m) |
|---|---|---|
| 1 | 180 m | 389 m |
| 2 | 246 m | 311 m |
| 3 | 234 m | 344 m |
| 4 | 191 m | 380 m |
| 5 | 240 m | 330 m |

**Behebung:**
- Alle `?v=10` in `index.html` wurden auf `?v=11` erhöht.
- In `js/config.js` steht jetzt `Spiel.VERSION = 11`. Diese Zahl wird klein unten im Hauptmenü angezeigt
  („Version 11“). So kannst du sehen, ob dein Browser die neue Version hat.

**Regel für jedes Update:** `Spiel.VERSION` in `js/config.js` **und** alle `?v=...` in `index.html`
um 1 erhöhen. Steht im Menü noch die alte Nummer, die Seite neu laden (am PC: Strg+F5).

---

# Story-Modus „Die Sternenlicht-Splitter“ – Gesamtplan

## Die Geschichte
Graf Gewitter ist nach dem Bosskampf geflohen und hat das Sternenlicht in **5 Splitter** zerbrochen.
Er hat sie in 5 Welten versteckt. **Lilu und Blubb** holen sie zurück.
Kurze Bild-Szenen mit Sprechblasen gibt es am Anfang, zwischen den Welten und am Ende.
Man kann sie überspringen.

## Wie gespielt wird
- Immer **zu zweit**. Zuerst lokal an einem Gerät: Lilu mit Touch oder Tasten, Blubb mit Tasten, wie im Koop.
- **Online kommt später.** Darum ist der Code wie beim Koop gebaut:
  - Die Logik ist ein reiner Daten-Zustand (JSON).
  - Sie bekommt pro Schritt nur die Eingaben beider Spieler: `schritt(z, [ein0, ein1], dt)`.
  - Ein Online-Host kann `z` später genauso an den Gast schicken.
- Jeder Spieler hat **eigene 3 Herzen**. Bei 0 Herzen wird er zur Geister-Blase, der andere rettet ihn durch Berühren (wie im Koop).
  Sind beide Geister, beginnt das Level neu. Auf der Weltkarte sind beide wieder voll.

## Aufbau
1. **Weltkarte** „Sterneninsel“: eine kleine Insel von oben gesehen, über die beide zusammen laufen. Die Kamera folgt beiden.
   - 5 Welt-Eingänge: Wolkenwiesen, Flüsterwald, Kristallhöhle, Feuerberg, Gewitterschloss.
     Nur Welt 1 ist offen. Die anderen sind von dunklen Wolken versperrt und öffnen sich nacheinander.
   - Neben jeder Welt eine **Minispiel-Hütte**. Sie ist freiwillig und öffnet sich mit der Welt.
   - Ein **Accessoire-Laden**.
   - Ein **Regenbogen-Eingang** zum Endlos-Modus (zu zweit).
2. **Welten**: je 5 Level, die immer schwerer werden.
   - Level 5 ist ein Boss, ein Helfer von Graf Gewitter. In Welt 5 kommt am Ende Graf Gewitter selbst.
   - Jede Welt hat eine eigene **Koop-Mechanik**. Allein ist kein Level lösbar.
     - Welt 1 Wolkenwiesen: **Wippe und Katapult**.
     - Welt 2 Flüsterwald: **Seil** zwischen beiden Spielern.
     - Welt 3 Kristallhöhle: Lichtstrahl umlenken (einer hält den Kristall, der andere läuft).
     - Welt 4 Feuerberg: einer trägt Wasser, der andere öffnet Ventile.
     - Welt 5 Gewitterschloss: alles gemischt.
3. In jedem Level **3 versteckte Sternsplitter**, teils an kniffligen Stellen. Sie sind die Währung für den Laden.
4. **Sterne-Bewertung** pro Level, 3 Sterne:
   - ★ geschafft
   - ★ ohne Treffer (keiner von beiden getroffen)
   - ★ unter Zeit X (steht pro Level in der Konfiguration)
5. **Eigener Story-Spielstand**: über „Spiel laden“ erreichbar. Im Hauptmenü unter „Zu zweit“ gibt es den Punkt „Story“.

## Technik (Dateien)
| Datei | Inhalt |
|---|---|
| `js/config.js` → `Spiel.CONFIG.story` | alle Stellschrauben: Tempo, Wippe, Boss, Preise, Zeiten |
| `js/story-daten.js` | Weltkarte, Welten, Level-Aufbau (Plattformen, Leitern, Wippen, Splitter) |
| `js/story-karte.js` | Logik der Weltkarte (Laufen von oben, Eingänge) |
| `js/story-logik.js` | Logik eines Levels (Plattform-Physik wie im Spiel, Wippe, Splitter, Herzen, Boss) |
| `js/story-volley.js` | Minispiel Wolken-Volleyball |
| `js/story-szenen.js` | Bild-Szenen mit Sprechblasen |
| `js/story-draw.js` | Zeichnen von Karte, Level und Minispiel |
| `js/story-spiel.js` | Verbindungsstück, gleiche Schnittstelle wie `Spiel.koop` / `Spiel.endlos`. Wechselt zwischen Szene, Karte, Level, Laden und Minispiel |
| `js/storage.js` | `daten.story` (Spielstand) |

## Reihenfolge der Schritte
1. Weltkarte zum Herumlaufen mit allen Eingängen (gesperrte sichtbar), Story-Spielstand, Menüpunkt, Anfangs-Szene.
2. Sternsplitter-Währung und Accessoire-Laden mit 4 neuen Accessoires: Blumenkranz, Piratenhut, Kopfhörer, Zauberhut.
3. Welt 1 „Wolkenwiesen“, Level 1–4 mit Wippe und Katapult, mit Sternsplittern.
4. Welt 1, Level 5: Boss „Wolkenschaf Wolle“.
5. Minispiel-Hütte Welt 1: „Wolken-Volleyball“.
6. Falls noch Zeit ist: Welt 2 „Flüsterwald“ mit Seil.

## Entscheidungen (selbst getroffen, weil niemand gefragt werden konnte)
- **Karte von oben**: Auf der Insel laufen die Figuren in alle 4 Richtungen, ohne Springen.
  Die Insel ist so breit wie das Spielfeld (360) und höher als der Bildschirm. Die Kamera fährt hoch und runter und folgt der Mitte beider Figuren.
  So passt sie zur vorhandenen Kamera (wie im Endlos-Modus), und am Handy klappt alles ohne seitliches Scrollen.
- **Betreten** eines Eingangs: Beide müssen nah am Eingang stehen, dann drückt einer Springen oder Aktion.
  Steht nur einer dort, erscheint „Wartet auf Blubb!“. So bleibt man zusammen.
- **Level** sind ein Bildschirm groß (360 × 480), wie die bisherigen Stufen. Ziel ist das Sternentor: **beide** müssen hinein.
- **Sternsplitter** gehören beiden zusammen (eine gemeinsame Kasse). Jeder Splitter zählt nur einmal, auch wenn man ein Level wiederholt.
- **Gekaufte Accessoires** werden ganz normal freigeschaltet. Man kann sie danach überall tragen (Aussehen, Farbwahl, Online-Lobby).
- **Minispiel-Belohnung**: 2 Sternsplitter pro Spiel, höchstens 10 pro Hütte. Sonst könnte man den Laden „leerspielen“.
- **Speichern** passiert automatisch: nach jedem Level, Kauf und Minispiel und beim Verlassen der Karte.

## Stand (Version 15)
Fertig und getestet: Schritte 1 bis 5. Schritt 6 (Welt 2) ist noch **nicht** begonnen. Die Zeit hat nicht gereicht, und eine halbe Welt wäre nicht „sauber fertig“.

Weitere Entscheidungen beim Bauen:
- **Bodenknopf + eingerollte Leiter**: Zusätzlich zur Wippe gibt es Knöpfe. Wer draufsteht, rollt eine Leiter für den Partner aus. So braucht man in den Leveln wirklich beide.
- **Wippe**: Landet einer auf einem Ende, fliegt der Partner auf dem anderen hoch. Springt man von weit oben auf die Wippe, gibt es den „starken Katapult“ (Level 1-3).
- **Boss Wolle (Level 1-5)**: Sie läuft oben auf ihrer Wolke, bläst sich auf und schießt 3 bis 6 Gewitterwoll-Knäuel. Danach ist sie erschöpft und sinkt tief über eine der beiden Wippen.
  Nur dann trifft man sie: Einer schleudert den anderen mit der Wippe hoch. 3 Treffer, dann erscheint das Sternentor. Danach kommt eine Szene, und Welt 2 öffnet sich.
- **Welten 2–5** sind auf der Karte schon zu sehen. Nach Wolle ist der Flüsterwald offen, die Level zeigen aber noch „kommt bald“. Die anderen Hütten zeigen „öffnet bald“.
- **Wolken-Volleyball**: Lilu links, Blubb rechts, das Netz ist zu hoch zum Drüberspringen. Den Ball schlägt man durch Berühren, im Sprung schneller. Bis 5 Punkte.
  Die Belohnung bekommen **beide** zusammen, egal wer gewinnt (gemeinsame Kasse, kein Streit). Danach steht man wieder vor der Hütte.
- **Regenbogen** auf der Karte startet „Endlos zu zweit“. Danach geht es über das Hauptmenü und „Spiel laden“ zurück auf die Insel (der Stand ist gespeichert).
- **Online** (Version 15): In der Online-Lobby gibt es „Story: Neues Spiel“ und „Story weiterspielen“ (Spielstand von Lilu = Host).
  - Wie Koop/Endlos: Der Host rechnet, der Gast schickt nur Eingaben. Der Host schickt `netzDaten()` (Ort, Zustand, Szene, Spielstand, Farben) 20× pro Sekunde, der Gast glättet alles mit x/y.
  - **Speichern auf beiden Geräten**: Der Host meldet `standLevel`, `standVolley`, `standFrei`, `standGesehen`. Der Gast trägt das in seinen EIGENEN Spielstand ein. Neue Splitter zählt jedes Gerät selbst.
  - **Szenen**: beide sehen sie gleichzeitig. ⇧ (Springen/Tippen) = nächstes Bild, ✋ (Aktion) = Szene überspringen – jeweils erst, wenn beide gedrückt haben. Oben steht, wer schon gedrückt hat.
  - **Laden**: Beide sind gleichzeitig drin, jeder kauft mit den Splittern auf seinem Gerät und zieht nur die eigene Figur an. Wer zuerst fertig ist, wartet („… ist noch im Laden“).
  - **Level-Auswahl**: Lilu wählt, Blubb sieht die Liste und wartet. Level neu starten / Zurück zur Insel kann im Pausenmenü nur Lilu.
  - **Regenbogen** (Endlos) geht online nicht von der Karte aus – Endlos startet man online in der Lobby.
  - „Story: Neues Spiel“ ersetzt den Story-Stand des Hosts (Hinweis steht am Knopf).
- **Handy**: Wie im Koop am selben Gerät steuert der Touch Lilu. Blubb braucht eine Tastatur – oder online ein eigenes Handy (dann steuert jeder per Touch seine Figur).
