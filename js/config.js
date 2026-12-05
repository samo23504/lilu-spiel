/* =========================================================
   config.js – ALLE Stellschrauben des Spiels an einem Ort.
   Hier kannst du Tempo, Abstände, Punkte usw. anpassen,
   ohne den restlichen Code anfassen zu müssen.
   Einheiten: Strecken in Spielfeld-Pixeln, Zeiten in Sekunden,
   Geschwindigkeiten in Pixel pro Sekunde.
   ========================================================= */

window.Spiel = window.Spiel || {};

Spiel.CONFIG = {
  // Logische Größe des Spielfelds (wird auf jeden Bildschirm skaliert)
  breite: 360,
  hoehe: 480,

  // Physik wird in festen kleinen Schritten gerechnet -> gleich schnell auf jedem Bildschirm
  physikSchritt: 1 / 120,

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
    ersterWurf: 1.8,         // Sekunden bis zum ersten Wurf
    ausholZeit: 0.6,         // so lange grollt er, bevor die Wolke fliegt
    doppelAbstand: 0.45,     // Abstand der zweiten Wolke bei einem Doppelwurf
  },

  punkte: {
    wolkeUebersprungen: 100,
    sternGesammelt: 200,
    wolkeMitStern: 300,      // Wolke mit Stern-Kraft aufgelöst
    stufeGeschafft: 1000,
    zeitBonusStart: 3000,    // Zeitbonus beim Start der Stufe ...
    zeitBonusProSekunde: 50, // ... der pro Sekunde kleiner wird
    eisWaffel: 150,          // pro eingesammelter Eiswaffel
    eisBonusStart: 1500,     // Eis-Zeitbonus, wenn alle 3 Eiswaffeln gesammelt sind ...
    eisBonusProSekunde: 30,  // ... wird pro Sekunde seit Stufenbeginn kleiner (nach 50 s = 0)
  },

  /* Die 5 Stufen. Werte pro Stufe:
     layout       welcher Level-Aufbau (siehe levels.js)
     wolkenTempo  Rollgeschwindigkeit der Wolken
     wurfAbstand  [min, max] Sekunden zwischen zwei Würfen (plus 0,6 s Ausholen)
     doppelWurf   Wahrscheinlichkeit (0..1), dass direkt eine zweite Wolke hinterherkommt
     maxWolken    höchstens so viele Wolken gleichzeitig (damit es fair bleibt)
     leiterChance Wahrscheinlichkeit (0..1), dass eine Wolke eine Leiter nimmt
     sturmAnteil  Anteil hüpfender Sturmwolken (0..1)
     sternAlle    [min, max] Sekunden bis ein Stern erscheint (größer = seltener) */
  stufen: [
    { name: 'Stufe 1', layout: 'A', wolkenTempo: 55, wurfAbstand: [1.6, 2.6], doppelWurf: 0,    maxWolken: 7,  leiterChance: 0.25, sturmAnteil: 0,    sternAlle: [10, 14] },
    { name: 'Stufe 2', layout: 'A', wolkenTempo: 64, wurfAbstand: [1.4, 2.3], doppelWurf: 0.15, maxWolken: 8,  leiterChance: 0.35, sturmAnteil: 0,    sternAlle: [12, 17] },
    { name: 'Stufe 3', layout: 'B', wolkenTempo: 72, wurfAbstand: [1.2, 2.0], doppelWurf: 0.25, maxWolken: 9,  leiterChance: 0.45, sturmAnteil: 0,    sternAlle: [15, 21] },
    { name: 'Stufe 4', layout: 'B', wolkenTempo: 80, wurfAbstand: [1.0, 1.8], doppelWurf: 0.30, maxWolken: 10, leiterChance: 0.50, sturmAnteil: 0.30, sternAlle: [18, 25] },
    { name: 'Stufe 5', layout: 'C', wolkenTempo: 90, wurfAbstand: [0.8, 1.5], doppelWurf: 0.40, maxWolken: 11, leiterChance: 0.55, sturmAnteil: 0.40, sternAlle: [25, 34] },
  ],
};

// Mit "?debug" hinter der Adresse werden Trefferzonen angezeigt
Spiel.DEBUG = /[?&]debug/.test(location.search);

// Kleine Helfer, die überall gebraucht werden
Spiel.zufall = function (min, max) { return min + Math.random() * (max - min); };
Spiel.begrenze = function (wert, min, max) { return Math.max(min, Math.min(max, wert)); };
