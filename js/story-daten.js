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

  Spiel.STORY = {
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
