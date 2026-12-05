/* =========================================================
   levels.js – Aufbau der Level: schräge Plattformen ("Träger")
   und Leitern. Eigener Zickzack-Aufbau.

   Ein Träger ist eine schräge Linie von (x1,y1) nach (x2,y2).
   Die Oberkante ist die Linie; darauf laufen Lilu und die Wolken.
   y wird nach UNTEN größer. Wolken rollen immer "bergab", also
   zu dem Ende mit dem größeren y.

   Eine Leiter steht bei x und verbindet Träger "unten" mit "oben"
   (Nummern = Position in der Träger-Liste).
   ========================================================= */

(function () {
  'use strict';

  // Kurzschreibweise für einen Träger
  function T(x1, y1, x2, y2) { return { x1: x1, y1: y1, x2: x2, y2: y2 }; }

  const LAYOUTS = {
    // Layout A: 5 Ebenen + Zielplattform – zum Lernen
    A: {
      traeger: [
        T(0,   452, 360, 460),  // 0 Boden: Wolken rollen nach rechts hinaus
        T(60,  372, 340, 364),  // 1 rollt nach links
        T(20,  286, 300, 294),  // 2 rollt nach rechts
        T(60,  206, 340, 198),  // 3 rollt nach links
        T(20,  122, 300, 130),  // 4 Ebene von Graf Gewitter, rollt nach rechts
        T(150,  62, 240,  62),  // 5 Zielplattform mit dem Sternenlicht
      ],
      leitern: [
        { x: 310, unten: 0, oben: 1 },
        { x: 150, unten: 0, oben: 1 },
        { x: 90,  unten: 1, oben: 2 },
        { x: 235, unten: 1, oben: 2 },
        { x: 270, unten: 2, oben: 3 },
        { x: 150, unten: 2, oben: 3 },
        { x: 130, unten: 3, oben: 4 },
        { x: 240, unten: 3, oben: 4 },
        { x: 225, unten: 4, oben: 5 },
      ],
      start: { x: 30, traeger: 0 },
      boss:  { x: 46, traeger: 4 },
      wurfX: 88,                     // hier setzt Graf Gewitter die Wolke ab
      ziel:  { x: 172, traeger: 5 }, // Position des Sternenlichts
    },
  };

  /* ---------- Hilfsfunktionen rund um Träger ---------- */

  // Höhe (y) der Trägeroberkante an Stelle x
  Spiel.traegerY = function (t, x) {
    return t.y1 + (t.y2 - t.y1) * (x - t.x1) / (t.x2 - t.x1);
  };

  // Liegt x innerhalb des Trägers?
  Spiel.aufTraeger = function (t, x) {
    return x >= Math.min(t.x1, t.x2) && x <= Math.max(t.x1, t.x2);
  };

  // Richtung bergab: +1 = nach rechts, -1 = nach links, 0 = flach
  Spiel.gefaelle = function (t) {
    return t.y2 > t.y1 ? 1 : (t.y2 < t.y1 ? -1 : 0);
  };

  /* Sucht den Träger, auf dem etwas landet, das sich in diesem Schritt
     von altY nach neuY (nach unten) bewegt hat. Gibt die Nummer oder -1 zurück. */
  Spiel.findeLandung = function (level, x, altY, neuY) {
    let beste = -1, besteY = Infinity;
    level.traeger.forEach(function (t, i) {
      if (!Spiel.aufTraeger(t, x)) return;
      const ty = Spiel.traegerY(t, x);
      if (altY <= ty + 0.5 && neuY >= ty && ty < besteY) { beste = i; besteY = ty; }
    });
    return beste;
  };

  // Erstellt eine frische Kopie eines Layouts (damit nichts versehentlich verändert wird)
  Spiel.baueLevel = function (name) {
    const vorlage = LAYOUTS[name] || LAYOUTS.A;
    return JSON.parse(JSON.stringify(vorlage));
  };
})();
