# Lilu und das Sternenlicht

Ein kleines Browser-Spiel aus reinem HTML, CSS und JavaScript.
Zum Starten einfach `index.html` doppelt anklicken. Es läuft am PC und am Handy (Touch).

## Spielmodi
- **Neues Spiel** (Mittel oder Schwer): 5 Stufen, am Ende wartet Graf Gewitter.
- **Endlos „Regenbogenhimmel“**: immer höher klettern, Wolken ausweichen, Herzen, Sterne und Eiswaffeln sammeln. Alle 100 m wechselt der Himmel. Mit der Höhe kommen Lücken, wackelnde und bewegliche Plattformen – und zufällige Ereignisse: „Graf Gewitter kommt!“ (Blitze, das erste zwischen 150 und 250 m) und „Das Licht geht aus!“ (Taschenlampe, das erste zwischen 300 und 400 m).
- **Zu zweit**: am selben Gerät oder online (Raum-Code), Geschichte oder Endlos. Jeder hat eigene Herzen; ohne Herzen wird man zur Geister-Blase, bis der andere sie berührt.
- **Story „Die Sternenlicht-Splitter“** (unter „Zu zweit“, am selben Gerät oder online in der Lobby: „Story: Neues Spiel“ / „Story weiterspielen“): Lilu und Blubb laufen über die Sterneninsel und holen das Licht zurück, das Graf Gewitter zerbrochen hat. Jede Welt hat 5 Level, die man nur zu zweit schafft, versteckte Sternsplitter zum Bezahlen im Accessoire-Laden und eine Minispiel-Hütte. Fertig ist Welt 1 „Wolkenwiesen“ mit Wippe, Boss „Wolkenschaf Wolle“ und dem Minispiel „Wolken-Volleyball“. Weiterspielen über „Spiel laden“. Online speichert jedes Gerät Sterne, Sternsplitter und Freischaltungen selbst; im Laden kauft jeder mit seiner eigenen Kasse.

## Accessoires
| Accessoire | Freischalten durch |
|---|---|
| Partyhut | Mittel geschafft |
| Königskrone | Schwer geschafft |
| Blitz-Umhang | Zu zweit Graf Gewitter besiegt |
| Regenbogen-Schal | Endlos 500 m |
| Sternenbrille | Endlos 1000 m |
| Blumenkranz, Piratenhut, Kopfhörer, Zauberhut | Story: im Accessoire-Laden mit Sternsplittern kaufen (8 / 12 / 16 / 24 ✦) |

Auswählen unter „Aussehen“, in der Farbwahl für zwei Spieler und in der Online-Lobby.

## Für Entwickler
- Alle Spielwerte stehen in `js/config.js` (z. B. `Spiel.CONFIG.endlos`, `Spiel.CONFIG.accessoires`).
- **Bei jedem Update** `Spiel.VERSION` in `js/config.js` und alle `?v=...` in `index.html` um 1 erhöhen, sonst lädt der Browser alte Dateien (siehe `STORY-PLAN.md`). Die Version steht unten im Hauptmenü.
- Neues Accessoire: Eintrag in `js/config.js` + Zeichenfunktion in `js/accessoires.js` (`ZEICHNER`).
- Bilder: `bilder/` (3D-Bilder von Lilu aus Blender, als WebP verkleinert, je ca. 20–30 KB). `lilu-titel` im Hauptmenü, `lilu-jubel` bei Gewonnen/Stufe geschafft/Belohnung, `lilu-blubb` im Zu-zweit-Menü, Online-Menü und in der Lobby. Neue Bilder vorher auf ca. 600 px verkleinern und als WebP speichern.
- Hintergründe: `bilder/hintergruende/` (3D-Hintergründe aus Blender, je 3 Ebenen hinten/mitte/vorne, 810×1440 WebP, zusammen ca. 300 KB) für Mittel, Schwer, Endlos (5 Abschnitte, je 100 m) und den Koop-Bosskampf. Code: `js/hintergruende.js`, Einstellungen (Parallax-Tempo) in `config.js` unter `hintergruende`. Lädt ein Bild nicht, kommt der alte gemalte Himmel. Story nutzt sie nicht.
- Test-Adressen: `?test=endlos`, `?test=endlos-koop`, `?test=endlos-500`, `?test=endlos-graf`, `?test=endlos-dunkel` (Ereignis sofort; auch `?test=endlos-500-graf`, `?test=endlos-koop-dunkel`), `?test=koop-2`, `?test=story` (Test-Spiele speichern nichts).
- Story-Level bauen: `js/story-daten.js` (Erklärung oben in der Datei). Jedes Level muss so gebaut sein, dass man es nur zu zweit schafft. Plan und Entscheidungen: `STORY-PLAN.md`.

## Erklärungen und Hinweise
- Vor jedem Spiel erklärt Lilu (zu zweit auch Blubb) Schritt für Schritt in einer Sprechblase mit kleinen Bildern. Weiter geht es nur mit „Verstanden!“, zu zweit müssen beide drücken.
- Am Anfang jeder Koop-Stufe steht die Erklärung im Spielbild, bis beide sie mit Springen bestätigt haben (auch online). Nach einem Neustart derselben Stufe kommt sie nicht noch einmal.
- Hinweise im Spiel: Ein hüpfender Pfeil zeigt beim ersten Mal, was zu tun ist („Hol das Eis!“, „Gesperrt – erst 3 Eis!“, Stern, Hebel). Hat man es einmal geschafft, kommt er nicht wieder. Ausschalten: Einstellungen → „Hinweise im Spiel“.
- Texte, Bilder und Hinweise: `js/erklaerung.js`; die Schritte der Koop-Stufen stehen in `js/config.js` (`schritte`).
