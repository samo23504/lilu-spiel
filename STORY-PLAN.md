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
