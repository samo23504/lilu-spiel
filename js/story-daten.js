/* =========================================================
   story-daten.js – Aufbau des Story-Modus "Die Sternenlicht-Splitter":
   die Weltkarte (Sterneninsel) und die Welten mit ihren Leveln.
   Reine Daten (keine Logik), damit man leicht neue Level bauen kann.

   Koordinaten der Karte: x 0..360, y 0..900 (oben = Gewitterschloss,
   unten = Strand mit Start, Laden und Regenbogen).
   ========================================================= */

(function () {
  'use strict';

  // Die Insel besteht aus runden "Inselstücken" (Kreise), die zusammen die Landfläche bilden.
  // Laufen darf man nur auf Land.
  const INSEL = [
    { x: 180, y: 805, r: 120 }, { x: 70, y: 790, r: 60 }, { x: 295, y: 795, r: 60 },
    { x: 110, y: 690, r: 85 }, { x: 240, y: 700, r: 80 }, { x: 60, y: 620, r: 60 },
    { x: 160, y: 600, r: 80 }, { x: 265, y: 545, r: 85 }, { x: 320, y: 485, r: 45 },
    { x: 160, y: 500, r: 70 }, { x: 105, y: 425, r: 80 }, { x: 45, y: 370, r: 45 },
    { x: 200, y: 370, r: 70 }, { x: 265, y: 300, r: 85 }, { x: 320, y: 245, r: 45 },
    { x: 160, y: 270, r: 70 }, { x: 180, y: 160, r: 105 }, { x: 290, y: 125, r: 55 },
    { x: 80, y: 180, r: 55 },
  ];

  // Die 5 Welten: Name, Farbe auf der Karte, Eingang (x, y) und Minispiel-Hütte daneben
  const WELTEN = [
    { nr: 1, id: 'wolkenwiesen',   name: 'Wolkenwiesen',   farbe: '#bfe9ff', x: 105, y: 665, huette: { x: 40,  y: 610, name: 'Wolken-Volleyball' } },
    { nr: 2, id: 'fluesterwald',   name: 'Flüsterwald',    farbe: '#7fcf8f', x: 262, y: 540, huette: { x: 322, y: 485, name: 'Minispiel' } },
    { nr: 3, id: 'kristallhoehle', name: 'Kristallhöhle',  farbe: '#b9a4ff', x: 105, y: 420, huette: { x: 42,  y: 365, name: 'Minispiel' } },
    { nr: 4, id: 'feuerberg',      name: 'Feuerberg',      farbe: '#ff9a6b', x: 262, y: 300, huette: { x: 322, y: 245, name: 'Minispiel' } },
    { nr: 5, id: 'gewitterschloss', name: 'Gewitterschloss', farbe: '#8c7ab8', x: 180, y: 150, huette: { x: 292, y: 118, name: 'Minispiel' } },
  ];

  /* Alles, was man auf der Karte betreten kann.
     art: 'welt' | 'huette' | 'laden' | 'regenbogen'; welt = zu welcher Welt es gehört (öffnet sich mit ihr) */
  const ORTE = [];
  WELTEN.forEach(function (w) {
    ORTE.push({ id: 'welt' + w.nr, art: 'welt', welt: w.nr, name: w.name, x: w.x, y: w.y });
    ORTE.push({ id: 'huette' + w.nr, art: 'huette', welt: w.nr, name: w.huette.name, x: w.huette.x, y: w.huette.y });
  });
  ORTE.push({ id: 'laden', art: 'laden', welt: 1, name: 'Accessoire-Laden', x: 70, y: 800 });
  ORTE.push({ id: 'regenbogen', art: 'regenbogen', welt: 1, name: 'Regenbogenhimmel (Endlos)', x: 292, y: 800 });

  /* ---------- Level ----------
     Wie die Stufen im Spiel: Träger (schräge Linien) und Leitern, 360 × 480.
       traeger   T(x1, y1, x2, y2) – Nummer = Platz in der Liste
       leitern   { x, unten, oben } (Nummern der Träger)
       wippen    { x, y }: Drehpunkt; die zwei Seiten werden als eigene Träger angehängt
                 (links x-breite..x, rechts x..x+breite, siehe CONFIG.story.wippe)
       knoepfe   { x, traeger, leiter }: Bodenknopf; draufstellen rollt die Leiter aus
                 (leiter = Nummer in "zuLeitern" – eingerollte Leitern, erst nach dem Knopf benutzbar)
       gegner    Grummelwölkchen { traeger, von, bis, tempo }: laufen hin und her
       splitter  3 Sternsplitter { x, y } (Mitte)
       start     [Lilu, Blubb] je { x, traeger }
       ziel      Sternentor { x, traeger } – BEIDE müssen hinein
       zeitZiel  Sekunden für den dritten Stern
     WICHTIG: Jedes Level muss so gebaut sein, dass man das Ziel nur ZU ZWEIT erreicht. */
  function T(x1, y1, x2, y2) { return { x1: x1, y1: y1, x2: x2, y2: y2 }; }

  const LEVEL = {
    // Welt 1 Wolkenwiesen: Wippe und Katapult
    '1-1': {
      name: 'Erster Schwung',
      tipp: 'Einer stellt sich aufs Wippen-Ende, der andere springt aufs andere Ende!',
      traeger: [T(0, 460, 70, 460), T(130, 460, 360, 460), T(40, 320, 230, 320), T(265, 290, 335, 290)],
      leitern: [],
      zuLeitern: [{ x: 205, unten: 1, oben: 2 }],
      wippen: [{ x: 100, y: 460 }],
      knoepfe: [{ x: 60, traeger: 2, leiter: 0 }],
      gegner: [],
      splitter: [{ x: 330, y: 440 }, { x: 115, y: 345 }, { x: 308, y: 272 }],
      start: [{ x: 25, traeger: 0 }, { x: 48, traeger: 0 }],
      ziel: { x: 150, traeger: 2 },
      zeitZiel: 45,
    },
    '1-2': {
      name: 'Zwei Wippen',
      tipp: 'Oben wartet ein Knopf – er rollt eine Leiter für den anderen aus.',
      traeger: [T(0, 460, 250, 460), T(310, 460, 360, 460), T(20, 330, 100, 330), T(160, 330, 360, 330), T(20, 200, 200, 200)],
      leitern: [],
      zuLeitern: [{ x: 40, unten: 0, oben: 2 }, { x: 185, unten: 3, oben: 4 }],
      wippen: [{ x: 280, y: 460 }, { x: 130, y: 330 }],
      knoepfe: [{ x: 340, traeger: 3, leiter: 0 }, { x: 40, traeger: 4, leiter: 1 }],
      gegner: [{ traeger: 0, von: 30, bis: 165, tempo: 28 }, { traeger: 3, von: 200, bis: 320, tempo: 32 }],
      splitter: [{ x: 15, y: 440 }, { x: 145, y: 232 }, { x: 300, y: 282 }],
      start: [{ x: 330, traeger: 1 }, { x: 350, traeger: 1 }],
      ziel: { x: 110, traeger: 4 },
      zeitZiel: 60,
    },
    '1-3': {
      name: 'Der große Sprung',
      tipp: 'Springt von ganz oben auf die Wippe – dann fliegt der andere viel höher!',
      traeger: [T(0, 460, 140, 460), T(200, 460, 360, 460), T(0, 370, 110, 370), T(150, 250, 345, 250), T(60, 300, 110, 300)],
      leitern: [{ x: 35, unten: 0, oben: 2 }],
      zuLeitern: [{ x: 335, unten: 1, oben: 3 }],
      wippen: [{ x: 170, y: 460 }],
      knoepfe: [{ x: 305, traeger: 3, leiter: 0 }],
      gegner: [{ traeger: 1, von: 215, bis: 320, tempo: 38 }, { traeger: 3, von: 215, bis: 295, tempo: 30 }],
      splitter: [{ x: 12, y: 350 }, { x: 186, y: 270 }, { x: 85, y: 282 }],
      start: [{ x: 60, traeger: 0 }, { x: 85, traeger: 0 }],
      ziel: { x: 190, traeger: 3 },
      zeitZiel: 60,
    },
    '1-4': {
      name: 'Wolkenwirbel',
      tipp: 'Zwei Wippen hintereinander – und die Grummelwölkchen sind flink!',
      traeger: [T(0, 460, 60, 460), T(120, 460, 360, 460), T(0, 320, 230, 320), T(290, 320, 360, 320), T(195, 180, 360, 180), T(130, 240, 180, 240)],
      leitern: [],
      zuLeitern: [{ x: 340, unten: 1, oben: 3 }, { x: 305, unten: 3, oben: 4 }],
      wippen: [{ x: 90, y: 460 }, { x: 260, y: 320 }],
      knoepfe: [{ x: 18, traeger: 2, leiter: 0 }, { x: 345, traeger: 4, leiter: 1 }],
      gegner: [{ traeger: 1, von: 140, bis: 320, tempo: 45 }, { traeger: 2, von: 40, bis: 200, tempo: 45 }, { traeger: 4, von: 295, bis: 350, tempo: 30 }],
      splitter: [{ x: 350, y: 440 }, { x: 276, y: 205 }, { x: 150, y: 222 }],
      start: [{ x: 20, traeger: 0 }, { x: 42, traeger: 0 }],
      ziel: { x: 225, traeger: 4 },
      zeitZiel: 75,
    },
    '1-5': {
      name: 'Wolkenschaf Wolle',
      tipp: 'Weicht der Gewitterwolle aus! Ist Wolle erschöpft, schleudert euch mit der Wippe zu ihr hoch!',
      boss: 'wolle',
      traeger: [T(0, 460, 80, 460), T(140, 460, 220, 460), T(280, 460, 360, 460), T(0, 330, 45, 330), T(315, 330, 360, 330)],
      leitern: [],
      zuLeitern: [],
      wippen: [{ x: 110, y: 460 }, { x: 250, y: 460 }],
      knoepfe: [],
      gegner: [],
      splitter: [{ x: 22, y: 312 }, { x: 338, y: 312 }, { x: 180, y: 330 }],
      start: [{ x: 165, traeger: 1 }, { x: 195, traeger: 1 }],
      ziel: { x: 180, traeger: 1 },       // das Sternentor erscheint erst, wenn Wolle besiegt ist
      zeitZiel: 90,
    },
  };

  Spiel.STORY = {
    level: LEVEL,
    insel: INSEL,
    welten: WELTEN,
    orte: ORTE,
    /** Ist der Punkt (x, y) auf der Insel? */
    aufInsel: function (x, y) {
      for (const k of INSEL) {
        const dx = x - k.x, dy = y - k.y;
        if (dx * dx + dy * dy <= k.r * k.r) return true;
      }
      return false;
    },
  };
})();
