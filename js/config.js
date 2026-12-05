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
    leiterFang: 8,           // so nah (seitlich) muss man an der Leiter stehen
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

  stern: {
    dauer: 6,                // Sekunden unverwundbar nach dem Einsammeln
    warnZeit: 1,             // in der letzten Sekunde blinkt Lilu als Warnung
    lebensdauer: 9,          // so lange liegt ein Stern herum, bevor er verschwindet
    radius: 8,
  },

  boss: {
    ersterWurf: 1.8,         // Sekunden bis zum ersten Wurf
    ausholZeit: 0.6,         // so lange grollt er, bevor die Wolke fliegt
  },

  punkte: {
    wolkeUebersprungen: 100,
    sternGesammelt: 200,
    wolkeMitStern: 300,      // Wolke mit Stern-Kraft aufgelöst
    stufeGeschafft: 1000,
    zeitBonusStart: 3000,    // Zeitbonus beim Start der Stufe ...
    zeitBonusProSekunde: 50, // ... der pro Sekunde kleiner wird
  },

  /* Die 5 Stufen. Werte pro Stufe:
     layout       welcher Level-Aufbau (siehe levels.js)
     wolkenTempo  Rollgeschwindigkeit der Wolken
     wurfAbstand  [min, max] Sekunden zwischen zwei Würfen
     leiterChance Wahrscheinlichkeit (0..1), dass eine Wolke eine Leiter nimmt
     sturmAnteil  Anteil hüpfender Sturmwolken (0..1)
     sternAlle    [min, max] Sekunden bis ein Stern erscheint (größer = seltener) */
  stufen: [
    { name: 'Stufe 1', layout: 'A', wolkenTempo: 45, wurfAbstand: [3.5, 5.0], leiterChance: 0.15, sturmAnteil: 0,    sternAlle: [12, 16] },
    { name: 'Stufe 2', layout: 'A', wolkenTempo: 60, wurfAbstand: [3.0, 4.2], leiterChance: 0.35, sturmAnteil: 0,    sternAlle: [15, 20] },
    { name: 'Stufe 3', layout: 'B', wolkenTempo: 65, wurfAbstand: [2.2, 3.2], leiterChance: 0.35, sturmAnteil: 0,    sternAlle: [18, 24] },
    { name: 'Stufe 4', layout: 'B', wolkenTempo: 72, wurfAbstand: [2.0, 3.0], leiterChance: 0.40, sturmAnteil: 0.30, sternAlle: [20, 28] },
    { name: 'Stufe 5', layout: 'C', wolkenTempo: 85, wurfAbstand: [1.5, 2.4], leiterChance: 0.45, sturmAnteil: 0.40, sternAlle: [28, 38] },
  ],
};

// Mit "?debug" hinter der Adresse werden Trefferzonen angezeigt
Spiel.DEBUG = /[?&]debug/.test(location.search);

// Kleine Helfer, die überall gebraucht werden
Spiel.zufall = function (min, max) { return min + Math.random() * (max - min); };
Spiel.begrenze = function (wert, min, max) { return Math.max(min, Math.min(max, wert)); };
