/* =========================================================
   config.js – ALLE Stellschrauben des Spiels an einem Ort.
   Hier kannst du Tempo, Abstände, Punkte usw. anpassen,
   ohne den restlichen Code anfassen zu müssen.
   Einheiten: Strecken in Spielfeld-Pixeln, Zeiten in Sekunden,
   Geschwindigkeiten in Pixel pro Sekunde.
   ========================================================= */

window.Spiel = window.Spiel || {};

// Versions-Nummer: bei JEDEM Update hier UND in index.html (alle ?v=...) um 1 erhöhen,
// sonst nimmt der Browser alte Dateien aus seinem Zwischenspeicher (siehe STORY-PLAN.md).
Spiel.VERSION = 20;

Spiel.CONFIG = {
  // Logische Größe des Spielfelds (wird auf jeden Bildschirm skaliert)
  breite: 360,
  hoehe: 480,

  // Physik wird in festen kleinen Schritten gerechnet -> gleich schnell auf jedem Bildschirm
  physikSchritt: 1 / 120,

  // Countdown pro Stufe in Sekunden – gilt für ALLE Modi (Mittel, Schwer und später Koop)
  zeitLimit: 120,

  // Anzeige (Leben, Zeit, ...): ab so viel Platz (Bildschirm-Pixel) neben dem Spielfeld
  // steht sie als Spalte links daneben, sonst als Zeile oben im Bild
  hudSeiteMin: 120,

  /* Handy/Tablet: Spielfeld im Vollbild, Steuerung liegt darüber.
     Größen in Bildschirm-Pixeln (CSS-Pixel), Winkel in Grad. */
  touch: {
    joystickGroesse: 124,    // Durchmesser des Joysticks
    toteZone: 0.25,          // so weit (Anteil vom Radius) darf der Daumen wandern, ohne dass Lilu läuft
    kletterWinkel: 40,       // Daumen höchstens so weit schräg von "genau hoch/runter" -> klettern, sonst laufen
    mitziehen: 1.25,         // zieht der Daumen weiter als Radius × das, wandert der Joystick mit
    randAbstand: 26,         // Abstand von Joystick-Ruheplatz und Sprung-Knopf zum Bildschirmrand
    sprungGroesse: 88,       // Durchmesser des Sprung-Knopfs
    daumenZone: 150,         // Hochformat: so viel Platz bleibt unten für Joystick und Sprung-Knopf
                             // (passt das Spielfeld dann nicht ganz, folgt die Kamera Lilu)
    querBreite: 0.62,        // Querformat: Spielfeld höchstens so breit (Anteil der Bildschirmbreite) ...
    querSichtbar: 0.6,       // ... und mindestens so viel der Spielfeld-Höhe gleichzeitig sichtbar
    kameraLilu: 0.62,        // Kamera hält Lilus Füße auf dieser Höhe des Bildes (0 = oben, 1 = unten)
    kameraTempo: 5,          // wie schnell die Kamera folgt (größer = schneller)
  },

  spieler: {
    laufTempo: 85,
    sprungKraft: 235,        // Startgeschwindigkeit nach oben (ergibt ca. 42 px Sprunghöhe)
    schwerkraft: 650,        // weniger = längere Zeit in der Luft
    kletterTempo: 62,
    coyoteZeit: 0.09,        // so lange darf man nach Verlassen einer Kante noch springen
    sprungPuffer: 0.12,      // so lange "merkt" sich das Spiel einen zu früh gedrückten Sprung
    leiterFang: 12,          // so nah (seitlich) muss man an der Leiter sein, um sie zu greifen
    leiterRutschTempo: 260,  // so schnell rutscht Lilu beim Greifen mittig auf die Leiter
    leiterSprungFaktor: 0.8, // Sprung seitlich von der Leiter: 80 % der normalen Sprungkraft
    leiterHopserFaktor: 0.55,// Sprung ohne Richtung: kleiner Hopser
    leiterSperre: 0.25,      // Sekunden nach dem Absprung, bevor wieder eine Leiter gegriffen wird
    leiterAbsteigen: 8,      // so nah an einer Plattform kann man seitlich von der Leiter gehen
    breite: 18, hoehe: 22,   // Grafikgröße
    trefferBreite: 10,       // Trefferzone (kleiner als die Grafik = faires Spielgefühl)
    trefferHoehe: 14,
    startLeben: 3,           // gelten für das ganze Spiel, nicht pro Stufe
    schutzNachTreffer: 2.0,  // Sekunden unverwundbar nach dem Neustart (Lilu blinkt)
  },

  treffer: {
    animDauer: 1.3,          // so lange läuft die Treffer-Animation (Spiel steht still)
    bossPause: 2.5,          // so lange wirft Graf Gewitter nach dem Neustart nicht
  },

  wolke: {
    radius: 9,
    trefferFaktor: 0.6,      // Trefferkreis = 60 % der Grafik (Überspringen im Stand klappt so fair)
    fallSchwerkraft: 700,
    leiterTempoFaktor: 0.75, // auf Leitern etwas langsamer als beim Rollen
    sturmHuepfHoehe: 26,     // Sturmwolken hüpfen so hoch (oben kann man drunter durch)
    sturmHuepfDauer: 0.55,   // Dauer eines Hüpfers
  },

  eis: {
    radius: 7,               // Einsammel-Bereich einer Eiswaffel
    anzahl: 3,               // so viele pro Stufe (immer nur EINE gleichzeitig sichtbar)
    mindestEbenen: 2,        // erscheint mindestens so viele Plattformen von Lilu entfernt
    abstandBoss: 70,         // so weit weg von Graf Gewitter (seitlich)
    abstandWolke: 45,        // nicht so nah an einer Wolke auf derselben Plattform
    randAbstand: 20,         // nicht ganz am Ende einer Plattform
    popDauer: 0.5,           // Dauer der Aufplopp-Animation
  },

  // Kleiner Pfeil, der um Lilu kreist und zur Eiswaffel zeigt
  eisPfeil: {
    radius: 24,              // Abstand von Lilus Mitte (Lilu bleibt frei)
    alphaMin: 0.35,          // Durchsichtigkeit beim Pulsieren (0 = unsichtbar, 1 = voll)
    alphaMax: 0.7,
    nahAbstand: 70,          // näher als das (oder gleiche Plattform) -> ausblenden
  },

  stern: {
    dauer: 6,                // Sekunden unverwundbar nach dem Einsammeln
    warnZeit: 1,             // in der letzten Sekunde blinkt Lilu als Warnung
    lebensdauer: 9,          // so lange liegt ein Stern herum, bevor er verschwindet
    radius: 8,
  },

  boss: {
    ausholZeit: 0.6,         // so lange grollt er, bevor die Wolke fliegt
    doppelAbstand: 0.45,     // Abstand der zweiten Wolke bei einem Doppelwurf
  },

  punkte: {
    wolkeUebersprungen: 100,
    sternGesammelt: 200,
    wolkeMitStern: 300,      // Wolke mit Stern-Kraft aufgelöst
    stufeGeschafft: 1000,
    restSekunde: 100,        // Bonus pro übriger Sekunde des Countdowns beim Erreichen des Sternenlichts
    eisWaffel: 150,          // pro eingesammelter Eiswaffel
    eisBonusStart: 1500,     // Eis-Zeitbonus, wenn alle 3 Eiswaffeln gesammelt sind ...
    eisBonusProSekunde: 30,  // ... wird pro Sekunde seit Stufenbeginn kleiner (nach 50 s = 0)
  },

  /* Die beiden Schwierigkeitsstufen ("Modi"), jeder mit 5 eigenen Stufen.
     Pro Modus:
       name       wird im Menü angezeigt
       look       'abend' = Pastell-Abendhimmel, 'lava' = dunkelroter Himmel mit Lava
       musik      grundTempo  Schläge pro Minute in Stufe 1
                  proStufe    so viel schneller wird die Musik mit jeder Stufe
                  eilFaktor   in den letzten 10 Sekunden zusätzlich so viel schneller (1.15 = +15 %)
                  duester     true = Moll, harter Bass, treibender Takt
     Werte pro Stufe:
       layout       welcher Level-Aufbau (siehe levels.js)
       wolkenTempo  Rollgeschwindigkeit der Wolken
       ersterWurf   Sekunden bis Graf Gewitter zum ersten Mal ausholt (Wolke fliegt 0,6 s später)
       wurfAbstand  [min, max] Sekunden zwischen zwei Würfen (plus 0,6 s Ausholen)
       doppelWurf   Wahrscheinlichkeit (0..1), dass direkt eine zweite Wolke hinterherkommt
       maxWolken    höchstens so viele Wolken gleichzeitig (damit es fair bleibt)
       leiterChance Wahrscheinlichkeit (0..1), dass eine Wolke eine Leiter nimmt
       sturmAnteil  Anteil hüpfender Sturmwolken (0..1)
       sternAlle    [min, max] Sekunden bis ein Stern erscheint (größer = seltener) */
  modi: {
    mittel: {
      name: 'Mittel',
      look: 'abend',
      musik: { grundTempo: 138, proStufe: 4, eilFaktor: 1.15, duester: false },
      stufen: [
        { name: 'Stufe 1', layout: 'A', wolkenTempo: 55, ersterWurf: 1.8, wurfAbstand: [1.6, 2.6], doppelWurf: 0,    maxWolken: 7,  leiterChance: 0.25, sturmAnteil: 0,    sternAlle: [10, 14] },
        { name: 'Stufe 2', layout: 'A', wolkenTempo: 64, ersterWurf: 1.8, wurfAbstand: [1.4, 2.3], doppelWurf: 0.15, maxWolken: 8,  leiterChance: 0.35, sturmAnteil: 0,    sternAlle: [12, 17] },
        { name: 'Stufe 3', layout: 'B', wolkenTempo: 72, ersterWurf: 1.8, wurfAbstand: [1.2, 2.0], doppelWurf: 0.25, maxWolken: 9,  leiterChance: 0.45, sturmAnteil: 0,    sternAlle: [15, 21] },
        { name: 'Stufe 4', layout: 'B', wolkenTempo: 80, ersterWurf: 1.8, wurfAbstand: [1.0, 1.8], doppelWurf: 0.30, maxWolken: 10, leiterChance: 0.50, sturmAnteil: 0.30, sternAlle: [18, 25] },
        { name: 'Stufe 5', layout: 'C', wolkenTempo: 90, ersterWurf: 1.8, wurfAbstand: [0.8, 1.5], doppelWurf: 0.40, maxWolken: 11, leiterChance: 0.55, sturmAnteil: 0.40, sternAlle: [25, 34] },
      ],
    },
    schwer: {
      name: 'Schwer',
      look: 'lava',
      musik: { grundTempo: 150, proStufe: 5, eilFaktor: 1.15, duester: true },
      // Stufe 1 ist so schwer wie Mittel-Stufe 5 (mit mehr Sturmwolken), dann immer schwerer.
      // Graf Gewitter wirft sofort nach dem Start.
      stufen: [
        { name: 'Stufe 1', layout: 'A', wolkenTempo: 90,  ersterWurf: 0.3, wurfAbstand: [0.80, 1.50], doppelWurf: 0.40, maxWolken: 11, leiterChance: 0.55, sturmAnteil: 0.50, sternAlle: [25, 34] },
        { name: 'Stufe 2', layout: 'B', wolkenTempo: 96,  ersterWurf: 0.3, wurfAbstand: [0.75, 1.35], doppelWurf: 0.45, maxWolken: 12, leiterChance: 0.58, sturmAnteil: 0.55, sternAlle: [26, 35] },
        { name: 'Stufe 3', layout: 'C', wolkenTempo: 102, ersterWurf: 0.3, wurfAbstand: [0.70, 1.25], doppelWurf: 0.50, maxWolken: 12, leiterChance: 0.60, sturmAnteil: 0.60, sternAlle: [27, 36] },
        { name: 'Stufe 4', layout: 'B', wolkenTempo: 108, ersterWurf: 0.3, wurfAbstand: [0.65, 1.15], doppelWurf: 0.55, maxWolken: 13, leiterChance: 0.62, sturmAnteil: 0.65, sternAlle: [28, 37] },
        { name: 'Stufe 5', layout: 'C', wolkenTempo: 115, ersterWurf: 0.3, wurfAbstand: [0.60, 1.05], doppelWurf: 0.60, maxWolken: 14, leiterChance: 0.65, sturmAnteil: 0.70, sternAlle: [30, 40] },
      ],
    },
  },
};

/* =========================================================
   Koop-Modus "Zu zweit": Lilu (rosa) und Blubb (blau) spielen zusammen.
   Alle Koop-Werte stehen hier. Das Zeitlimit ist das gemeinsame
   zeitLimit oben (gilt für alle Modi).
   ========================================================= */
Spiel.CONFIG.koop = {
  name: 'Zu zweit',
  look: 'abend',
  musik: { grundTempo: 140, proStufe: 4, eilFaktor: 1.15, duester: false },

  leben: 3,                  // Herzen PRO Spieler (jeder hat seine eigenen, Anzeige in seiner Farbe)
  // Hat ein Spieler 0 Herzen, wird er zur Geister-Blase, die dem anderen langsam hinterherschwebt.
  // Berührt der andere sie, ist er mit rettLeben Herzen zurück. Game Over erst, wenn beide 0 Herzen haben.
  // Gilt für die Koop-Stufen UND für Endlos zu zweit (lokal und online).
  geist: {
    tempo: 30,               // so schnell schwebt die Blase hinterher (Pixel pro Sekunde)
    steuerTempo: 55,         // so schnell kann man die eigene Blase mit Joystick/Tasten selbst steuern
    abstand: 42,             // so nah kommt sie von selbst – den Rest muss der andere gehen
    rettAbstand: 18,         // so nah muss der andere an die Blase kommen
    rettLeben: 1,            // mit so vielen Herzen kommt der Gerettete zurück
    sperre: 1.0,             // so viele Sekunden nach dem Entstehen kann die Blase noch nicht gerettet werden
  },
  schutzNachTreffer: 2.0,    // Sekunden unverwundbar nach dem Neustart (Figur blinkt)
  trefferAnim: 1.2,          // so lange dreht sich die getroffene Figur, bevor sie unten neu startet
  zeitUmAnim: 1.3,           // Zeit abgelaufen: so lange läuft die Animation, dann Stufe von vorn
  einblendDauer: 3.5,        // Einblendtext am Stufenanfang (Spiel steht still, Springen überspringt)
  einblendSperre: 0.5,       // so lange nach dem Einblenden zählt Springen noch nicht als "Überspringen"
  startAbstand: 30,          // Blubb startet so weit neben Lilu

  // Die zwei Figuren: Name, Standardfarbe und STANDARD-Tasten (e.code = Position auf der Tastatur).
  // Eine Taste pro Aktion; keine darf doppelt vorkommen (wird beim Start geprüft, siehe tastenbelegung.js).
  // Im Spiel kann man die Tasten unter Einstellungen -> Tastenbelegung selbst ändern.
  spieler: [
    { name: 'Lilu',  farbe: 'rosa',   // Standardfarbe (änderbar vor dem Start, siehe farbwahl.js)
      tasten: { hoch: 'KeyW', links: 'KeyA', runter: 'KeyS', rechts: 'KeyD', springen: 'Space', aktion: 'KeyE' } },
    { name: 'Blubb', farbe: 'blau',
      // Für kleine Tastaturen ohne Pfeiltasten: P L Ö Ä wie W A S D, nur rechts.
      // Springen = # (kleiner Finger, direkt rechts neben Ä), Aktion = O (über L, wie E bei Lilu).
      // Die Namen sind POSITIONEN auf der Tastatur (wie bei einer US-Tastatur benannt):
      //   Semicolon = Ö, Quote = Ä, Backslash = # (deutsche Tastatur)
      tasten: { hoch: 'KeyP', links: 'KeyL', runter: 'Semicolon', rechts: 'Quote', springen: 'Backslash', aktion: 'KeyO' } },
  ],

  // Tragen: jeder kann EINEN Gegenstand tragen. Aktionstaste:
  // neben dem anderen mit freien Händen -> übergeben, sonst ablegen; mit leeren Händen -> aufheben
  tragen: {
    aufhebAbstand: 16,       // so nah muss man an einem liegenden Gegenstand sein
    uebergabeAbstand: 24,    // so nah müssen beide beieinander stehen zum Übergeben
    fallSchwerkraft: 650,    // fallen gelassene Gegenstände fallen bis zur nächsten Plattform
  },
  // Was passiert mit einem getragenen Gegenstand, wenn sein Träger getroffen wird?
  //   'fallen' = fällt an der Stelle zu Boden und kann wieder aufgehoben werden
  //   'weg'    = ist verloren (verschwindet)
  gegenstaende: {
    laterne:   { beiTreffer: 'fallen' },
    nudel:     { beiTreffer: 'fallen' },
    ruehrstab: { beiTreffer: 'fallen' },
    eiswaffel: { beiTreffer: 'weg' },     // Bosskampf: getroffen -> Eiswaffel verloren
  },

  // Stufe 1 "Die zwei Hebel"
  hebel: {
    fenster: 5,              // so viele Sekunden bleiben nach dem ersten Hebel für den zweiten
    abstand: 14,             // so nah (seitlich) muss man am Hebel stehen, um ihn mit Aktion umzulegen
    bonusStart: 1500,        // Bonus, wenn beide einrasten ...
    bonusProSekunde: 15,     // ... wird pro Sekunde seit Stufenbeginn kleiner
  },

  // Stufe 2 "Die Laterne": dunkles Level (nur Darstellung, die Spielregeln bleiben gleich)
  dunkel: {
    dunkelheit: 1,           // so dunkel ist es ohne Licht (0 = hell, 1 = komplett schwarz)
    farbe: '0, 0, 0',        // Farbe der Nacht (Rot, Grün, Blau)
    laterneRadius: 105,      // großer Lichtkreis der Laterne (getragen oder liegend) – NUR hier sieht man die Welt
    flackern: 0.04,          // die Laterne flackert ein wenig (Anteil vom Radius)
    // Wer keine Laterne hat, sieht nur sich selbst: die eigene Figur schwach, mit Schimmer in seiner Farbe
    figurHell: 0.55,         // wie hell die Figur im Dunkeln ist (0 = unsichtbar, 1 = ganz normal)
    schimmer: 16,            // Größe des Schimmers um die Figur
    schimmerStaerke: 0.35,
    // Ziele leuchten ganz leicht durchs Dunkel
    eisLeuchten: 0.4,        // Eiswaffel
    zielLeuchten: 0.3,       // Sternenlicht, solange es verschlossen ist
    zielFreiLeuchten: 0.7,   // ... und wenn es offen ist
    // Wolken sieht man nur im Laternenlicht. Kleine Hilfe: leises Grummeln, wenn eine nah ist
    grummelAbstand: 70,      // so nah muss eine Wolke einer Figur kommen
    grummelPause: 1.2,       // höchstens so oft (Sekunden)
    // Getroffen im Dunkeln: KEIN Neustart unten (sonst stünde man allein im Dunkeln),
    // sondern 1 Herz weg und an Ort und Stelle betäubt (Sternchen um den Kopf) ...
    betaeubt: 1.5,           // Sekunden betäubt (kann sich nicht bewegen)
    schutzDanach: 2.0,       // ... danach so lange unverwundbar (Figur blinkt)
  },

  // Stufe 3 "Der Zaubertopf"
  topf: {
    nudeln: 3,               // so viele Sternennudeln müssen in den Topf
    reichweite: 22,          // so nah (seitlich) muss man am Topf stehen
    ruehrDauer: 8,           // Sekunden Rühren (Aktionstaste gedrückt halten) bis die Suppe fertig ist
    rueckfall: 0.2,          // Rührender getroffen: Fortschritt fällt um diesen Anteil zurück (kein Leben weg)
    benommen: 1.0,           // ... und er ist so lange benommen (kann nicht rühren)
    blubberAbstand: 0.45,    // alle so viele Sekunden ein Blubber-Geräusch beim Rühren
    // Graf Gewitter wirft während des Rührens in hohem Bogen auf den Topf
    bogenZeit: 1.5,          // so lange fliegt eine Wolke bis zum Topf
    bogenSchwerkraft: 420,
    wurfAbstand: [1.6, 2.4], // Sekunden zwischen zwei Bogenwürfen
    // Seifenblasen-Blaster (bekommt, wer gerade nicht rührt, sobald gerührt wird)
    blase: {
      tempo: 130,            // seitlich (Aktion), ...
      hochTempo: 150,        // ... oder nach oben (Aktion + hoch)
      steigen: 30,           // Blasen steigen langsam
      radius: 6,
      lebensdauer: 2.2,
      pause: 0.28,           // so oft kann man schießen
    },
    punkteBlase: 150,        // Wolke mit einer Blase zerplatzt
    bonusStart: 1500,        // Bonus, wenn die Suppe fertig ist ...
    bonusProSekunde: 10,     // ... wird pro Sekunde seit Stufenbeginn kleiner
  },

  // Stufe 4 "Bosskampf": Graf Gewitter schwebt oben hin und her.
  // Werte als [Phase 1, Phase 2] – ab der Hälfte der Treffer wird er wütend (Phase 2).
  boss: {
    treffer: 8,              // so viele Eiswaffel-Treffer braucht es
    phase2Ab: 4,             // ab so vielen Treffern: Phase 2 (rot, wütend, schneller)
    hoehe: 112,              // Unterkante von Graf Gewitter (y)
    grenzen: [50, 310],      // so weit schwebt er nach links und rechts
    tempo: [40, 72],         // Schwebe-Tempo
    wurfAbstand: [[1.8, 2.8], [1.1, 1.8]], // Sekunden zwischen zwei Wolken
    wolkenTempo: [70, 88],
    sturmAnteil: [0.1, 0.4], // Anteil hüpfender Sturmwolken
    leiterChance: 0.3,
    maxWolken: 7,
    // Blitz-Linien: erst blinkt die Spalte (Vorwarnung), dann schlägt der Blitz ein
    blitz: {
      ersterNach: 6,                    // Sekunden bis zum ersten Blitz
      abstand: [[5.5, 7.5], [3.2, 4.5]],
      warnZeit: [1.2, 0.85],            // so lange blinkt die Warnung
      dauer: 0.3,                       // so lange ist der Blitz gefährlich
      breite: 22,                       // Breite der gefährlichen Spalte
    },
    // Eiswaffeln erscheinen regelmäßig auf den Plattformen
    eis: { ersteNach: 1.0, abstand: [2.5, 4], max: 2 },
    wurfTempo: 340,          // Eiswaffel fliegt so schnell nach oben
    trefferRadius: 24,       // so groß ist Graf Gewitter für Eiswaffeln
    blinken: 0.4,            // getroffen: so lange blinkt er
    platzDauer: 2.2,         // Sieg: so lange dauert das Zerplatzen
    punkteTreffer: 300,
    siegBonus: 3000,
    musik: { grundTempo: 152, proStufe: 0, eilFaktor: 1.15, duester: true },  // düstere Boss-Musik
  },

  /* Die 4 Koop-Stufen. In jeder reicht es, wenn EINER von beiden das
     offene Sternenlicht erreicht.
       titel/text     Einblendtext am Stufenanfang
       ziel           was das Sternenlicht öffnet:
                        'hebel' = beide Hebel innerhalb von hebel.fenster Sekunden umlegen
                        'eis'   = 3 Eiswaffeln sammeln (wie im Einzelspiel)
                        'topf'  = Nudeln + Rührstab in den Topf, dann fertig rühren (siehe topf)
                        'boss'  = Bosskampf: Graf Gewitter mit Eiswaffeln besiegen (siehe boss)
       topf           Position des Zaubertopfs {x, traeger}
       hebel          Positionen der Hebel: [{x, traeger}]
       gegenstaende   liegen am Anfang auf dem Feld: [{art, x, traeger}]
       Rest wie bei den Einzelspieler-Stufen (siehe oben).
       dunkel         true = dunkles Level, Licht nur von Laterne und Figuren (siehe dunkel)
     Die Boss-Stufe hat keine Wolken-Werte: die stehen in boss. */
  stufen: [
    { name: 'Stufe 1', titel: 'Die zwei Hebel', ziel: 'hebel',
      text: 'Ein Hebel oben links, einer unten rechts. Legt beide mit der Aktionstaste innerhalb von 5 Sekunden um – dann öffnet sich das Sternenlicht!',
      // Schritt für Schritt (erklaerung.js); bilder: siehe Spiel.erklaerBild
      schritte: [
        { bilder: ['hebel', 'hebel'], text: 'Hier gibt es zwei Hebel: einen oben links und einen unten rechts.' },
        { bilder: ['aktion'], text: 'Stellt euch an einen Hebel und drückt die Aktionstaste (✋).' },
        { bilder: ['hebel'], text: 'Legt BEIDE Hebel innerhalb von 5 Sekunden um – also teilt euch auf!' },
        { bilder: ['licht'], text: 'Dann öffnet sich das Sternenlicht. Einer muss hinlaufen.' },
      ],
      hebel: [{ x: 45, traeger: 4 }, { x: 330, traeger: 0 }],
      layout: 'H', wolkenTempo: 55, ersterWurf: 2.5, wurfAbstand: [1.8, 2.8], doppelWurf: 0, maxWolken: 7, leiterChance: 0.25, sturmAnteil: 0,
      gegenstaende: [] },
    { name: 'Stufe 2', titel: 'Die Laterne', ziel: 'eis', dunkel: true,
      text: 'Stockdunkel! Wer die Laterne trägt, leuchtet den Weg – mit der Aktionstaste aufheben, ablegen oder weitergeben. Sammelt 3 Eiswaffeln, dann zum Sternenlicht!',
      schritte: [
        { bilder: ['laterne'], text: 'Stockdunkel! Unten liegt eine Laterne – wer sie trägt, leuchtet den Weg.' },
        { bilder: ['aktion', 'laterne'], text: 'Aktionstaste (✋): Laterne aufheben, ablegen oder dem anderen geben.' },
        { bilder: ['eis', 'eis'], text: 'Sammelt 3 Eiswaffeln. Es ist immer nur eine zu sehen.' },
        { bilder: ['schloss', 'licht'], text: 'Erst mit 3 Eis geht das Schloss am Sternenlicht auf. Dann hinlaufen!' },
      ],
      layout: 'B', wolkenTempo: 58, ersterWurf: 3, wurfAbstand: [1.8, 2.8], doppelWurf: 0.1, maxWolken: 8, leiterChance: 0.35, sturmAnteil: 0,
      gegenstaende: [{ art: 'laterne', x: 95, traeger: 0 }] },
    { name: 'Stufe 3', titel: 'Der Zaubertopf', ziel: 'topf',
      text: 'Holt die 3 Sternennudeln und den Rührstab von oben und bringt sie zum Topf. Dann Aktion gedrückt halten zum Rühren – der andere schießt mit Seifenblasen die Wolken weg (mit hoch nach oben)!',
      schritte: [
        { bilder: ['topf'], text: 'Unten steht ein Zaubertopf. Oben liegen 3 Sternennudeln und ein Rührstab.' },
        { bilder: ['aktion'], text: 'Hebt sie mit der Aktionstaste (✋) auf und bringt sie zum Topf.' },
        { bilder: ['topf', 'aktion'], text: 'Dann hält einer die Aktionstaste gedrückt und rührt.' },
        { bilder: ['blase', 'wolke'], text: 'Der andere schießt mit Seifenblasen die Wolken weg (Aktion, mit hoch nach oben)!' },
      ],
      topf: { x: 200, traeger: 0 },
      layout: 'B', wolkenTempo: 64, ersterWurf: 2.5, wurfAbstand: [1.6, 2.5], doppelWurf: 0.15, maxWolken: 9, leiterChance: 0.4, sturmAnteil: 0.1,
      gegenstaende: [{ art: 'nudel', x: 150, traeger: 5 }, { art: 'nudel', x: 60, traeger: 4 }, { art: 'nudel', x: 300, traeger: 3 },
                     { art: 'ruehrstab', x: 240, traeger: 4 }] },
    { name: 'Stufe 4', titel: 'Bosskampf', ziel: 'boss',
      text: 'Graf Gewitter greift an! Hebt Eiswaffeln mit der Aktionstaste auf und werft sie mit Aktion nach oben auf ihn – 8 Treffer! Wo es blinkt, schlägt gleich ein Blitz ein.',
      schritte: [
        { bilder: ['wolke', 'blitz'], text: 'Graf Gewitter greift an!' },
        { bilder: ['eis', 'aktion'], text: 'Hebt Eiswaffeln mit der Aktionstaste (✋) auf.' },
        { bilder: ['eis', 'hoch'], text: 'Werft sie mit Aktion nach oben auf ihn – 8 Treffer!' },
        { bilder: ['blitz'], text: 'Wo es blinkt, schlägt gleich ein Blitz ein. Schnell weg da!' },
      ],
      layout: 'X', ersterWurf: 2.5,
      gegenstaende: [] },
  ],
};

/* =========================================================
   Endlos-Modus "Regenbogenhimmel": endlos nach oben klettern.
   Allein (Rekord 'einzel') oder zu zweit (Rekord 'koop', auch online).
   Höhen in Metern: 1 m = proMeter Spielfeld-Pixel.
   Werte mit "ab" sind Listen von Stufen: [{ab: Meter, ...}, ...] –
   es gilt immer der letzte Eintrag, dessen "ab" schon erreicht ist.
   ========================================================= */
Spiel.CONFIG.endlos = {
  name: 'Endlos',
  proMeter: 10,              // so viele Pixel sind 1 Meter
  musik: { grundTempo: 132, proStufe: 3, maxStufen: 8, eilFaktor: 1, duester: false },
  // musik.proStufe: alle 100 m so viel schneller, höchstens maxStufen-mal

  // Plattformen (zufällig, aber immer erreichbar: jede hat mind. eine Leiter zur nächsten)
  plattform: {
    abstand: [58, 72],       // senkrechter Abstand zwischen zwei Plattformen
    laenge: [170, 290],      // Länge
    neigung: [4, 12],        // Höhenunterschied der Enden (schräg, Wolken rollen bergab)
    randAbstand: 8,          // Plattformen beginnen so weit vom Rand entfernt (oder stoßen an)
    leiterRand: 18,          // Leitern nicht näher als das an einem Plattformende
    leiterAbstand: 50,       // zwei Leitern mindestens so weit auseinander
    endeBereich: 0.2,        // "am Ende" heißt: im äußeren Fünftel des Bereichs, in dem Leitern gehen
    vorrat: 140,             // so weit (px) über dem oberen Bildrand liegen schon fertige Plattformen
    // Wo die Leitern stehen – zufällig über die ganze Breite, mit der Höhe immer gemeiner:
    //   zwei      Wahrscheinlichkeit für eine zweite Leiter (sonst nur eine)
    //   ende      Wahrscheinlichkeit, dass eine Leiter an einem Ende steht
    //   versatz   so weit (px) mindestens von der Leiter weg, über die man ankommt
    //             -> man muss auf der Plattform entlanglaufen
    leiterArt: [
      { ab: 0,   zwei: 0.55, ende: 0.4,  versatz: 50 },
      { ab: 150, zwei: 0.4,  ende: 0.5,  versatz: 80 },
      { ab: 300, zwei: 0.3,  ende: 0.55, versatz: 100 },
      { ab: 600, zwei: 0.2,  ende: 0.6,  versatz: 120 },
    ],
  },

  // Besondere Plattformen: Anteil (0..1) pro neuer Plattform, je nach Höhe.
  // Nie zwei Besonderheiten auf einer Plattform.
  vielfalt: [
    { ab: 0,   luecke: 0,    wackel: 0,    beweglich: 0 },
    { ab: 60,  luecke: 0.15, wackel: 0,    beweglich: 0 },
    { ab: 150, luecke: 0.18, wackel: 0.1,  beweglich: 0.08 },
    { ab: 300, luecke: 0.2,  wackel: 0.15, beweglich: 0.15 },
    { ab: 600, luecke: 0.22, wackel: 0.2,  beweglich: 0.2 },
  ],
  luecke: { breite: [22, 32] },        // kurze Lücke in der Plattform – drüberspringen (Sprungweite ca. 60 px)
  wackel: {
    zeit: 1.5,               // so lange wackelt sie, nachdem jemand draufsteht – dann bricht sie ab
    nachwachsen: 3,          // nach so vielen Sekunden ist sie wieder da
    leiterNah: 60,           // die Leiter weiter nach oben steht höchstens so weit (px) von der Ankunfts-Leiter weg
  },
  beweglich: {
    weite: [26, 46],         // so weit gleitet sie seitlich hin und her
    tempo: [0.7, 1.2],       // wie schnell (größer = schneller)
  },

  // Die Kamera schiebt sich automatisch nach oben
  kamera: {
    startVerzoegerung: 2.0,  // Sekunden Ruhe am Anfang
    tempo: 10,               // Pixel pro Sekunde am Anfang ...
    proMeter: 0.042,         // ... plus so viel pro erreichtem Meter ...
    maxTempo: 31,            // ... aber höchstens so schnell (ca. ab 500 m)
    obenRand: 0.38,          // ist die Figur höher als dieser Anteil des Bildes, zieht die Kamera nach
    nachziehTempo: 3,        // wie schnell sie dann nachzieht
    rausfallen: 16,          // so weit unter dem unteren Bildrand = rausgefallen
    brueckeFaktor: 0.6,      // zu zweit an einer Brücken-Lücke: Kamera läuft langsamer weiter (hält NICHT an)
  },

  // Wolken fallen von oben herab (rollen dann bergab weiter)
  //   alle = [min, max] Sekunden bis zur nächsten Wolke (kleiner = mehr Wolken)
  wolken: [
    { ab: 0,    alle: [2.1, 3.0],  tempo: 52,  leiterChance: 0.25, sturm: 0 },
    { ab: 100,  alle: [1.7, 2.4],  tempo: 58,  leiterChance: 0.3,  sturm: 0.1 },
    { ab: 200,  alle: [1.35, 1.9], tempo: 65,  leiterChance: 0.35, sturm: 0.15 },
    { ab: 300,  alle: [1.1, 1.55], tempo: 72,  leiterChance: 0.4,  sturm: 0.25 },
    { ab: 500,  alle: [0.9, 1.25], tempo: 80,  leiterChance: 0.45, sturm: 0.35 },
    { ab: 700,  alle: [0.72, 1.0], tempo: 88,  leiterChance: 0.5,  sturm: 0.4 },
    { ab: 1000, alle: [0.58, 0.85], tempo: 96, leiterChance: 0.55, sturm: 0.45 },
  ],
  maxWolken: 16,
  ersteWolke: 2.0,           // Sekunden bis zur ersten Wolke

  /* Ereignisse – immer mit kurzer Ankündigung, nie zwei gleichzeitig.
     Die ersten beiden kommen garantiert (erstesGewitter, erstesDunkel), danach
     zufällig und mit der Höhe häufiger (abstand).
     Zum Testen sofort auslösen: ?test=endlos-graf, ?test=endlos-dunkel
     (auch mit Höhe, z. B. ?test=endlos-500-graf, oder zu zweit: ?test=endlos-koop-dunkel) */
  ereignisse: {
    erstesGewitter: [150, 250],  // zwischen diesen Höhen (Meter) kommt garantiert das erste "Graf Gewitter kommt!"
    erstesDunkel: [300, 400],    // ... und das erste "Das Licht geht aus!"
    erstesNach: [70, 110],   // nur beim Test-Start in der Höhe (?test=endlos-500): Meter bis zum ersten Ereignis
    abstand: [               // nach den beiden ersten: so viele Meter liegen zwischen dem Ende eines Ereignisses und dem nächsten
      { ab: 0,   meter: [150, 220] },
      { ab: 300, meter: [110, 160] },
      { ab: 600, meter: [80, 120] },
      { ab: 900, meter: [60, 90] },
    ],
    ankuendigung: 2.5,       // Sekunden: so lange steht die Ankündigung da, bevor es losgeht
    // "Graf Gewitter kommt!": schwebt oben am Bild hin und her und schickt Blitz-Linien nach unten
    gewitter: {
      dauer: 20,             // Sekunden
      hoehe: 62,             // Unterkante von Graf Gewitter (Pixel vom oberen Bildrand)
      tempo: 45,             // Schwebe-Tempo
      blitzAbstand: [        // Sekunden zwischen zwei Blitzen
        { ab: 0,   sek: [3.0, 4.2] },
        { ab: 500, sek: [2.2, 3.2] },
        { ab: 900, sek: [1.6, 2.4] },
      ],
      warnZeit: 1.2,         // so lange blinkt die Spalte vorher (Vorwarnung wie im Koop-Bosskampf)
      blitzDauer: 0.3,       // so lange ist der Blitz gefährlich
      breite: 22,            // Breite der gefährlichen Spalte
    },
    // "Das Licht geht aus!": dunkel, man sieht nur im Lichtkegel der Taschenlampe
    dunkel: {
      ab: 300,               // zufällig erst ab dieser Höhe (Meter); das erste kommt garantiert, siehe erstesDunkel
      laenge: [100, 150],    // so viele Meter lang bleibt es dunkel
      einblenden: 1.0,       // Sekunden für das Dunkelwerden / Hellwerden
      kegelLaenge: 150,      // so weit reicht der Lichtkegel
      kegelWinkel: 0.5,      // halbe Öffnung des Kegels (Bogenmaß; 0.5 ≈ 29°)
      eigenLicht: 24,        // kleiner Lichtkreis um die Figur selbst
      weltHell: 0,           // Plattformen und Leitern außerhalb des Lichtkegels (0 = unsichtbar, nur im Kegel zu sehen)
      wolkenLeuchten: 0.55,  // Wolken, Sturmwolken und Blitz-Warnungen leuchten im Dunkeln (0 = gar nicht, 1 = stark)
      wolkenSeltener: 1.5,   // im Dunkeln kommen Wolken seltener (Abstand mal diese Zahl)
      kameraFaktor: 0.8,     // im Dunkeln schiebt die Kamera langsamer (0.8 = 80 % vom Tempo)
      leuchten: 0.6,         // so hell leuchten Eiswaffeln, Herzen und Sterne
    },
  },

  // Herzen
  herzen: 3,                // Start (zu zweit: jeder seine eigenen; 0 Herzen = Geister-Blase, siehe koop.geist)
  maxHerzen: 5,              // mehr gehen nicht; ein Herz-Item gibt dann Bonuspunkte
  schutzNachTreffer: 2.0,    // Sekunden unverwundbar (blinken)
  herzAlle: [                // Herz-Items werden mit der Höhe seltener (Abstand in Metern)
    { ab: 0, meter: 150 },
    { ab: 500, meter: 300 },
    { ab: 1000, meter: 500 },
  ],

  // Gegenstände, die zufällig auf Plattformen auftauchen
  sternAlle: [14, 22],       // Sekunden bis ein Stern erscheint (wie im Einzelspiel: Unverwundbarkeit)
  eisAlle: [5, 9],           // Sekunden bis eine Eiswaffel erscheint
  eisLebensdauer: 12,        // so lange liegt sie herum

  // Punkte
  punkte: {
    proMeter: 10,            // pro neu erreichtem Meter
    eis: 150,
    stern: 200,
    wolkeUebersprungen: 100,
    wolkeMitStern: 300,
    herzVoll: 500,           // Herz-Item, obwohl die Herzen schon voll sind
  },

  // Alle 100 m: Einblendung, neue Himmelsstimmung, Musik schneller
  meilenstein: 100,
  einblendDauer: 2.2,
  // Himmel: Farben (oben, Mitte, unten) – zwischen zwei Stimmungen wird weich überblendet
  himmel: [
    { ab: 0,    name: 'Pastell',   farben: ['#5a4fa0', '#b48ad8', '#ffd1e3'] },
    { ab: 100,  name: 'Abendrot',  farben: ['#3d2f7a', '#c86a9a', '#ffb27a'] },
    { ab: 200,  name: 'Nacht',     farben: ['#0e1236', '#24286a', '#4a3f8a'] },
    { ab: 300,  name: 'Polarlicht', farben: ['#071a2e', '#0f4a5a', '#2a3a7a'], polarlicht: true },
    { ab: 400,  name: 'Weltraum',  farben: ['#02020a', '#0b0b24', '#1a1238'], weltraum: true },
  ],

  /* Zu zweit */
  koop: {
    nahAbstand: 120,         // so weit (Pixel) darf der untere Spieler unter dem oberen sein,
                             // ohne dass die Kamera den unteren aus dem Bild schiebt
    blaseDauer: 5,           // so lange schwebt eine Blase am unteren Rand (Rettung möglich)
    blaseRettAbstand: 18,    // so nah muss der andere an die Blase kommen
    blaseTempo: 40,          // so schnell schwebt die Blase seitlich unter den anderen
    teamAbstand: 60,         // näher als das = Team-Bonus (Glitzerband, doppelte Höhenpunkte)
    teamFaktor: 2,
    bruecke: {
      ab: 60,                // erste Brücken-Lücke frühestens ab dieser Höhe (Meter)
      alle: [90, 150],       // danach alle so viele Meter (zufällig)
      schalterAbstand: 10,   // so nah (seitlich) muss man am Schalter stehen
      punkte: 300,           // Bonus, wenn die Brücke erscheint
    },
  },
};

// Farben der Axolotl (Auswahl unter "Aussehen" bzw. vor dem Koop-Spiel, siehe farbwahl.js)
//   haut/bauch/rand: Körper, kiemen/kiemenSpitze: Kiemen-Büschel, auge: Augen und Mund,
//   wange: Bäckchen, ui: kräftige Farbe für Herzen, Namen, Pfeil und Auswahlknöpfe.
//   leuchten: heller Schein um die Figur, damit sie auch auf rotem Lava-Hintergrund
//   gut zu sehen ist (stark = immer, sonst nur im Lava-Look).
Spiel.CONFIG.farben = [
  { id: 'rosa', name: 'Rosa', haut: '#ffb3cd', bauch: '#ffdce8', rand: '#e2729f', kiemen: '#ff6f9f', kiemenSpitze: '#ffc0d6',
    auge: '#2b2040', wange: 'rgba(255, 105, 150, 0.45)', ui: '#ff6fa3', leuchten: 'rgba(255, 235, 245, 0.85)' },
  { id: 'blau', name: 'Blau', haut: '#a6d8ff', bauch: '#ddf1ff', rand: '#5b95d6', kiemen: '#4f8fe8', kiemenSpitze: '#c4e4ff',
    auge: '#1d2a4a', wange: 'rgba(90, 140, 240, 0.45)', ui: '#5fb0ff', leuchten: 'rgba(225, 240, 255, 0.85)' },
  { id: 'lila', name: 'Lila', haut: '#d6bcff', bauch: '#f0e6ff', rand: '#9a6fd8', kiemen: '#a671f2', kiemenSpitze: '#e2d0ff',
    auge: '#2a1f48', wange: 'rgba(185, 100, 230, 0.45)', ui: '#bb8cff', leuchten: 'rgba(240, 230, 255, 0.85)' },
  // Rot: etwas ins Korallenrote, damit es sich von Lava und roten Wolken abhebt – und immer mit hellem Schein
  { id: 'rot', name: 'Rot', haut: '#ff9488', bauch: '#ffd9d2', rand: '#cc4a3e', kiemen: '#ee3b30', kiemenSpitze: '#ffc6bd',
    auge: '#3a1616', wange: 'rgba(225, 45, 45, 0.45)', ui: '#ff5b4d', leuchten: 'rgba(255, 245, 225, 0.95)', stark: true },
  { id: 'gruen', name: 'Grün', haut: '#b0ebab', bauch: '#e2f8de', rand: '#57a865', kiemen: '#3fbf63', kiemenSpitze: '#cdf4c8',
    auge: '#1d3324', wange: 'rgba(60, 170, 80, 0.4)', ui: '#4fd46e', leuchten: 'rgba(235, 255, 235, 0.85)' },
];

/* Accessoires zum Freischalten (Auswahl unter "Aussehen", in der Koop-Farbwahl
   und in der Online-Lobby). Gezeichnet werden sie in js/accessoires.js.
     id        eindeutiger Name (auch für die Zeichenfunktion in accessoires.js)
     name      wird im Spiel angezeigt
     hinweis   so bekommt man es (steht beim gesperrten Accessoire)
     frei      Bedingung:
                 { gewonnen: 'mittel' | 'schwer' | 'koop' }  alle Stufen dieses Modus geschafft
                 { hoehe: 500 }                              im Endlos-Modus so viele Meter erreicht
   NEUES ACCESSOIRE: hier einen Eintrag ergänzen und in js/accessoires.js
   unter ZEICHNER eine Zeichenfunktion mit derselben id hinzufügen. */
Spiel.CONFIG.accessoires = [
  { id: 'partyhut', name: 'Partyhut',         hinweis: 'Schaffe alle 5 Stufen in Mittel.',           frei: { gewonnen: 'mittel' } },
  { id: 'krone',    name: 'Königskrone',      hinweis: 'Schaffe alle 5 Stufen in Schwer.',           frei: { gewonnen: 'schwer' } },
  { id: 'umhang',   name: 'Blitz-Umhang',     hinweis: 'Besiegt zu zweit Graf Gewitter.',            frei: { gewonnen: 'koop' } },
  { id: 'schal',    name: 'Regenbogen-Schal', hinweis: 'Erreiche 500 m im Endlos-Modus.',            frei: { hoehe: 500 } },
  { id: 'brille',   name: 'Sternenbrille',    hinweis: 'Erreiche 1000 m im Endlos-Modus.',           frei: { hoehe: 1000 } },
  // Im Story-Laden mit Sternsplittern kaufen (laden = Preis)
  { id: 'blumenkranz', name: 'Blumenkranz',   hinweis: 'Im Story-Laden für 8 Sternsplitter.',        frei: { laden: 8 } },
  { id: 'piratenhut',  name: 'Piratenhut',    hinweis: 'Im Story-Laden für 12 Sternsplitter.',       frei: { laden: 12 } },
  { id: 'kopfhoerer',  name: 'Kopfhörer',     hinweis: 'Im Story-Laden für 16 Sternsplitter.',       frei: { laden: 16 } },
  { id: 'zauberhut',   name: 'Zauberhut',     hinweis: 'Im Story-Laden für 24 Sternsplitter.',       frei: { laden: 24 } },
];

// Die Namen der Einzelspieler-Modi in fester Reihenfolge (für Menüs)
Spiel.MODI = ['mittel', 'schwer'];
/* ---------- Story-Modus "Die Sternenlicht-Splitter" (zu zweit) ----------
   Aufbau und Level stehen in story-daten.js, hier nur die Stellschrauben. */
Spiel.CONFIG.story = {
  name: 'Story',
  musik: { grundTempo: 126, proStufe: 0, eilFaktor: 1.15, duester: false },   // gemütlich auf der Karte
  stufen: [],               // (nur für die Debug-Tasten; die Level stehen in story-daten.js)
  herzen: 3,                 // jeder Spieler hat eigene Herzen (0 = Geister-Blase, wie im Koop)
  // Weltkarte "Sterneninsel" (von oben gesehen)
  karte: {
    breite: 360, hoehe: 900, // Größe der Insel-Welt (Spielfeld-Pixel); die Kamera fährt hoch und runter
    laufTempo: 80,           // so schnell laufen die Figuren auf der Karte
    maxAbstand: 330,         // weiter dürfen sich die beiden nicht voneinander entfernen
    eingangNah: 34,          // so nah müssen BEIDE an einem Eingang stehen, um ihn zu betreten
    kameraTempo: 4,          // wie schnell die Kamera der Mitte der beiden folgt
    start: { x: 180, y: 845 },
  },
  // Level (ein Bildschirm groß). Die Plattform-Physik ist dieselbe wie im Spiel (Spiel.CONFIG.spieler).
  level: {
    schutz: 2.0,             // Sekunden unverwundbar nach einem Treffer (Figur blinkt)
    rueckstoss: 170,         // so stark hüpft man nach einem Treffer hoch
    zielNah: 14,             // so nah müssen beide am Sternentor stehen
    splitterNah: 13,         // so nah muss man einem Sternsplitter kommen
    knopfNah: 9,             // so nah muss man auf einem Bodenknopf stehen
    geschafftWarten: 0.8,    // kurze Freude, bevor die Bewertung kommt
    neustartWarten: 1.6,     // beide Geister -> so lange, bis das Level neu beginnt
  },
  // Welt 1 Wolkenwiesen: Wolken-Wippe. Landet einer auf einem Ende, fliegt der auf dem anderen Ende hoch.
  wippe: {
    breite: 30,              // Länge einer Seite (vom Drehpunkt bis zum Ende)
    minFall: 180,            // so schnell muss man landen, damit es katapultiert (normaler Sprung landet mit ~235)
    katapult: 450,           // Abschuss-Tempo nach oben (ergibt ca. 155 px Höhe; normaler Sprung: 42 px)
    starkAb: 330,            // landet man schneller als das (aus großer Höhe), gibt es den starken Schuss ...
    katapultStark: 540,      // ... mit diesem Tempo (ca. 225 px Höhe)
    kippTempo: 8,            // wie schnell die Wippe sichtbar umkippt
  },
  gegner: {
    groesse: 9,              // Grummelwölkchen: Radius (Treffer etwas kleiner)
    trefferFaktor: 0.75,
  },
  geist: { tempo: 30, steuerTempo: 55, abstand: 42, rettAbstand: 18, rettLeben: 1, sperre: 1.0 },   // wie im Koop
  // Boss Welt 1: Wolkenschaf Wolle. Läuft oben (unerreichbar), bläst sich auf, verschießt Gewitterwolle,
  // ist dann erschöpft und sinkt über eine Wippe – nur wer hochgeschleudert wird, kann sie treffen.
  wolle: {
    treffer: 3,              // so oft muss man sie treffen
    obenY: 150,              // hier läuft sie herum (Mitte des Körpers)
    untenY: 285,             // so tief sinkt sie, wenn sie erschöpft ist (normaler Wippen-Schuss reicht hin)
    groesse: 20,             // Radius (aufgeblasen größer)
    laufTempo: 45,
    laufZeit: [2.5, 4],      // so lange läuft sie, bevor sie sich aufbläst (Sekunden)
    aufblasZeit: 1.4,
    schuesse: [3, 4, 6],     // Wollknäuel pro Angriff (nach 0, 1, 2 Treffern)
    schussAbstand: 0.4,
    erschoepftZeit: 4.0,     // so lange hängt sie erschöpft unten
    sinkTempo: 110,          // Pixel pro Sekunde beim Sinken und Steigen
    pendel: 18,              // so weit schwebt sie erschöpft hin und her
    getroffenZeit: 1.0,
    besiegtZeit: 1.6,
    // Gewitterwolle (Wollknäuel)
    knaeuel: { radius: 6, flugZeit: 1.1, hoch: 170, schwerkraft: 420, prallen: 0.5, leben: 5 },
  },
  szene: {
    buchstabenProSekunde: 45,// so schnell erscheint der Text in der Sprechblase
    sperre: 0.35,            // so lange nach einem Bild kann man nicht weiterdrücken (kein Versehen)
  },
  // Minispiel-Hütte Welt 1: Wolken-Volleyball (gegeneinander)
  volley: {
    bodenY: 440,             // Höhe des Wolkenbodens
    netzX: 180, netzOben: 372, netzBreite: 6,   // Netz in der Mitte (zu hoch zum Drüberspringen)
    ballRadius: 10,
    schwerkraft: 250,        // der Wolkenball fällt langsamer als die Figuren
    schlag: 245,             // so schnell fliegt der Ball nach einer Berührung
    schmetter: 300,          // ... und so schnell, wenn man dabei in der Luft ist
    minHoch: 170,            // nach einem Schlag fliegt der Ball mindestens so schnell nach oben
    zumGegner: 70,           // Schubs in Richtung der anderen Seite
    koerperRadius: 13,       // Trefferkreis der Figur (Mitte etwas über den Füßen)
    schlagSperre: 0.25,      // so lange kann dieselbe Figur nicht gleich nochmal schlagen
    aufschlagHoehe: 250,     // hier erscheint der Ball zum Aufschlag
    pause: 1.3,              // Pause nach einem Punkt
    gewinnPunkte: 5,         // wer zuerst so viele Punkte hat, gewinnt
    belohnung: 2,            // Sternsplitter pro fertigem Spiel ...
    maxBelohnung: 10,        // ... aber höchstens so viele pro Hütte insgesamt
  },
};

// Alle Modi mit eigenem Spielstand und Highscore (Einzelspieler + Koop; die Story speichert extra)
Spiel.SPEICHER_MODI = ['mittel', 'schwer', 'koop'];
/** Einstellungen eines Modus (Name, Stufen, Musik, Look) – auch für 'koop'. */
Spiel.modusDaten = function (modus) { return modus === 'koop' ? Spiel.CONFIG.koop : Spiel.CONFIG.modi[modus]; };

// Mit "?debug" hinter der Adresse werden Trefferzonen angezeigt
Spiel.DEBUG = /[?&]debug/.test(location.search);

// Kleine Helfer, die überall gebraucht werden
Spiel.zufall = function (min, max) { return min + Math.random() * (max - min); };
Spiel.begrenze = function (wert, min, max) { return Math.max(min, Math.min(max, wert)); };

/** Geister-Blase selbst steuern (Koop, Endlos, Story): bewegt sp nach der Eingabe.
    Gibt true zurück, wenn gesteuert wurde (dann schwebt sie nicht von selbst hinterher). */
Spiel.steuereGeist = function (sp, ein, tempo, dt) {
  if (!ein) return false;
  const x = (ein.rechts ? 1 : 0) - (ein.links ? 1 : 0), y = (ein.runter ? 1 : 0) - (ein.hoch ? 1 : 0);
  if (!x && !y) return false;
  const d = Math.hypot(x, y);
  sp.x = Math.max(12, Math.min(Spiel.CONFIG.breite - 12, sp.x + x / d * tempo * dt));
  sp.y = Math.max(30, Math.min(Spiel.CONFIG.hoehe - 6, sp.y + y / d * tempo * dt));
  if (x) sp.blick = x;
  return true;
};

/* =========================================================
   3D-Hintergründe (in Blender gerendert, Ordner bilder/hintergruende/).
   Pro Stimmung 3 Ebenen: hinten (deckend), mitte und vorne (durchsichtig).
   Parallax: Beim Scrollen bewegt sich jede Ebene nur um diesen Anteil der
   Kamera mit (0 = steht still, 1 = genau wie Plattformen und Figuren).
   Lädt ein Bild nicht, wird der alte, gemalte Himmel benutzt.
   Story verwendet diese Bilder NICHT.
   ========================================================= */
Spiel.CONFIG.hintergruende = {
  ordner: 'bilder/hintergruende/',
  seitenVerhaeltnis: 1440 / 810,   // Höhe : Breite der Bilder (alle gleich groß)
  mindestBreite: 360,              // ein Bild ist mindestens so breit wie das Spielfeld
  // Mittel, Schwer, Koop-Bosskampf: ein Bildschirm, scrollt nur am Handy ein Stück
  scroll: { hinten: 0.2, mitte: 0.5, vorne: 0.8 },
  // Endlos: 5 Abschnitte übereinander (Abschnitt 5 wiederholt sich nach oben).
  // Ein Abschnitt dauert so viele Meter – die hintere Ebene scrollt dafür passend langsam.
  endlosAbschnittMeter: 100,
  endlosScroll: { mitte: 0.78, vorne: 0.92 },
  /* Damit der Vordergrund (Plattformen, Figuren) klar hervorsticht, werden die Bilder
     beim Laden EINMAL beruhigt (kostet beim Spielen nichts):
       filter  CSS-Filter: brightness = Helligkeit (1 = unverändert), saturate = Farbstärke,
               blur = Weichzeichnen in Bild-Pixeln (wie Tiefenunschärfe)
       toenung Farbe, die darübergelegt wird (färbt in Richtung Nacht/Abend)
       alpha   Deckkraft der Ebene (nur mitte/vorne)
       leuchten (nur hinten) unterer Bildteil ab diesem Anteil der Höhe bleibt hell
               (Schwer: Lava und Vulkane dürfen leuchten), leuchtFilter dafür
     himmel (statt hinterem Bild): Farbverlauf von oben nach unten, gemalt statt Bild
     boden  Farbe des dunklen Bodens unter dem Spielfeld (Handy hochkant, Daumen) */
  stimmungen: {
    mittel: {
      boden: 'rgba(28, 26, 62, 0.92)',
      // Kühler Abendhimmel statt rosa Bild (das hintere Bild mit den Inseln wird nicht benutzt)
      himmel: [[0, '#151a3e'], [0.35, '#28306a'], [0.62, '#46478a'], [0.82, '#6d5f98'], [0.93, '#b98d9a'], [1, '#e8b598']],
      mitte: { filter: 'brightness(0.72) saturate(0.35) blur(3px)', toenung: 'rgba(90, 100, 170, 0.35)', alpha: 0.55 },
      vorne: { filter: 'brightness(0.78) saturate(0.35) blur(2.5px)', toenung: 'rgba(90, 100, 170, 0.3)', alpha: 0.65 },
    },
    schwer: {
      boden: 'rgba(16, 10, 22, 0.94)',
      hinten: { filter: 'brightness(0.42) saturate(0.35) blur(2px)', toenung: 'rgba(28, 22, 48, 0.45)',
                leuchten: 0.7, leuchtFilter: 'brightness(0.85) saturate(0.95) blur(1.5px)' },
      mitte: { filter: 'brightness(0.32) saturate(0.15) blur(3px)', toenung: 'rgba(30, 26, 45, 0.5)', alpha: 0.45 },
      vorne: { filter: 'brightness(0.3) saturate(0.15) blur(2.5px)', toenung: 'rgba(30, 26, 45, 0.5)', alpha: 0.55 },
    },
    'koop-boss': {
      boden: 'rgba(30, 26, 60, 0.92)',
      hinten: { filter: 'brightness(0.66) saturate(0.6) blur(2px)', toenung: 'rgba(25, 22, 60, 0.25)' },
      mitte: { filter: 'brightness(0.6) saturate(0.5) blur(3px)', alpha: 0.6 },
      vorne: { filter: 'brightness(0.55) saturate(0.5) blur(2.5px)', alpha: 0.7 },
    },
    endlos: {
      abschnitte: 5,
      hinten: { filter: 'brightness(0.8) saturate(0.7) blur(2px)', toenung: 'rgba(30, 30, 70, 0.15)' },
      mitte: { filter: 'brightness(0.85) saturate(0.6) blur(3px)', alpha: 0.6 },
      vorne: { filter: 'brightness(0.85) saturate(0.6) blur(2.5px)', alpha: 0.7 },
    },
  },
  // Hauptmenü und andere Menüs: nur der Mittel-Himmel, stark weich und dunkel, kein Level
  menue: { filter: 'blur(14px) brightness(0.6) saturate(0.8)', abdunkeln: 'rgba(12, 10, 30, 0.35)' },
};
