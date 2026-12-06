/* =========================================================
   levels.js – Aufbau der Level: schräge Plattformen ("Träger")
   und Leitern. Eigener Zickzack-Aufbau.

   Ein Träger ist eine schräge Linie von (x1,y1) nach (x2,y2).
   Die Oberkante ist die Linie; darauf laufen Lilu und die Wolken.
   y wird nach UNTEN größer. Wolken rollen immer "bergab", also
   zu dem Ende mit dem größeren y.

   Eine Leiter steht bei x und verbindet Träger "unten" mit "oben"
   (Nummern = Position in der Träger-Liste).

   Die Träger sind von unten (0) nach oben nummeriert, der letzte ist
   die Zielplattform. Die Eiswaffeln werden zufällig platziert (game.js).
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

    // Layout B: 6 Ebenen, engere Abstände. Graf Gewitter sitzt diesmal oben RECHTS.
    B: {
      traeger: [
        T(0,   452, 360, 460),  // 0 Boden: rollt nach rechts hinaus
        T(60,  390, 340, 382),  // 1 rollt nach links
        T(20,  316, 300, 324),  // 2 rollt nach rechts
        T(60,  254, 340, 246),  // 3 rollt nach links
        T(20,  180, 300, 188),  // 4 rollt nach rechts
        T(60,  120, 340, 112),  // 5 Ebene von Graf Gewitter, rollt nach links
        T(110,  56, 200,  56),  // 6 Zielplattform
      ],
      leitern: [
        { x: 300, unten: 0, oben: 1 },
        { x: 120, unten: 0, oben: 1 },
        { x: 80,  unten: 1, oben: 2 },
        { x: 250, unten: 1, oben: 2 },
        { x: 280, unten: 2, oben: 3 },
        { x: 160, unten: 2, oben: 3 },
        { x: 90,  unten: 3, oben: 4 },
        { x: 220, unten: 3, oben: 4 },
        { x: 150, unten: 4, oben: 5 },
        { x: 240, unten: 4, oben: 5 },
        { x: 185, unten: 5, oben: 6 },
      ],
      start: { x: 30, traeger: 0 },
      boss:  { x: 314, traeger: 5 },
      wurfX: 272,
      ziel:  { x: 130, traeger: 6 },
    },

    // Layout C: 6 steilere Ebenen, weniger Leitern, Start unten RECHTS.
    C: {
      traeger: [
        T(0,   464, 360, 452),  // 0 Boden: rollt nach links hinaus
        T(20,  381, 310, 393),  // 1 rollt nach rechts
        T(50,  323, 340, 309),  // 2 rollt nach links
        T(20,  240, 310, 252),  // 3 rollt nach rechts
        T(50,  182, 340, 168),  // 4 rollt nach links
        T(20,   98, 300, 110),  // 5 Ebene von Graf Gewitter, rollt nach rechts
        T(200,  46, 290,  46),  // 6 Zielplattform
      ],
      leitern: [
        { x: 60,  unten: 0, oben: 1 },
        { x: 250, unten: 0, oben: 1 },
        { x: 290, unten: 1, oben: 2 },
        { x: 110, unten: 1, oben: 2 },
        { x: 70,  unten: 2, oben: 3 },
        { x: 200, unten: 2, oben: 3 },
        { x: 280, unten: 3, oben: 4 },
        { x: 140, unten: 3, oben: 4 },
        { x: 180, unten: 4, oben: 5 },
        { x: 250, unten: 4, oben: 5 },
        { x: 270, unten: 5, oben: 6 },
      ],
      start: { x: 330, traeger: 0 },
      boss:  { x: 46, traeger: 5 },
      wurfX: 88,
      ziel:  { x: 215, traeger: 6 },
    },
  };

  /* Layout H: Koop-Stufe 1 "Die zwei Hebel". Zickzack: Jede Plattform
     stößt auf einer Seite an den Bildschirmrand, nach unten fallen kann
     man also nur am anderen Ende. Die Leitern wechseln die Seite.
     So schafft es niemand allein in 5 Sekunden von einem Hebel zum
     anderen – man braucht sich gegenseitig. */
  LAYOUTS.H = {
    traeger: [
      T(0,   452, 360, 460),  // 0 Boden: rollt nach rechts hinaus (Hebel unten rechts)
      T(30,  390, 360, 382),  // 1 rollt nach links, stößt rechts an den Rand
      T(0,   316, 330, 324),  // 2 rollt nach rechts, stößt links an den Rand
      T(30,  254, 360, 246),  // 3 rollt nach links
      T(0,   180, 330, 188),  // 4 rollt nach rechts (Hebel oben links)
      T(30,  120, 360, 112),  // 5 Ebene von Graf Gewitter (rechts), rollt nach links
      T(110,  56, 200,  56),  // 6 Zielplattform
    ],
    leitern: [
      { x: 60,  unten: 0, oben: 1 },
      { x: 150, unten: 0, oben: 1 },
      { x: 230, unten: 1, oben: 2 },
      { x: 290, unten: 1, oben: 2 },
      { x: 70,  unten: 2, oben: 3 },
      { x: 140, unten: 2, oben: 3 },
      { x: 240, unten: 3, oben: 4 },
      { x: 300, unten: 3, oben: 4 },
      { x: 120, unten: 4, oben: 5 },
      { x: 250, unten: 4, oben: 5 },
      { x: 185, unten: 5, oben: 6 },
    ],
    start: { x: 30, traeger: 0 },
    boss:  { x: 318, traeger: 5 },
    wurfX: 276,
    ziel:  { x: 130, traeger: 6 },
  };

  /* Layout X: Arena für den Koop-Bosskampf. Wenige Plattformen,
     Graf Gewitter schwebt darüber (keine eigene Plattform, kein Sternenlicht).
     Seine Wolken fallen von oben herab und rollen dann bergab. */
  LAYOUTS.X = {
    traeger: [
      T(0,   456, 360, 462),  // 0 Boden: rollt nach rechts hinaus
      T(30,  384, 170, 378),  // 1 links, rollt nach links
      T(190, 378, 330, 384),  // 2 rechts, rollt nach rechts
      T(80,  300, 280, 306),  // 3 Mitte, rollt nach rechts
      T(10,  226, 140, 232),  // 4 oben links, rollt nach rechts
      T(220, 232, 350, 226),  // 5 oben rechts, rollt nach links
    ],
    leitern: [
      { x: 60,  unten: 0, oben: 1 },
      { x: 300, unten: 0, oben: 2 },
      { x: 150, unten: 1, oben: 3 },
      { x: 210, unten: 2, oben: 3 },
      { x: 100, unten: 3, oben: 4 },
      { x: 260, unten: 3, oben: 5 },
    ],
    start: { x: 40, traeger: 0 },
    boss:  { x: 180, traeger: 5 },   // wird in der Arena nicht benutzt (Graf schwebt)
    wurfX: 180,
    ziel:  { x: 180, traeger: 5 },   // wird in der Arena nicht gezeichnet
  };

  /* ---------- Hilfsfunktionen rund um Träger ---------- */

  // Höhe (y) der Trägeroberkante an Stelle x
  Spiel.traegerY = function (t, x) {
    return t.y1 + (t.y2 - t.y1) * (x - t.x1) / (t.x2 - t.x1);
  };

  // Liegt x innerhalb des Trägers?
  // (Endlos-Modus: eine abgebrochene Plattform (t.weg) trägt nichts, und in einer Lücke (t.luecke) fällt man durch)
  Spiel.aufTraeger = function (t, x) {
    if (t.weg) return false;
    if (t.luecke && x > t.luecke.von && x < t.luecke.bis) return false;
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

  // Für Tests: alle Layouts nachschlagen
  Spiel.LAYOUTS = LAYOUTS;

  // Erstellt eine frische Kopie eines Layouts (damit nichts versehentlich verändert wird)
  Spiel.baueLevel = function (name) {
    const vorlage = LAYOUTS[name] || LAYOUTS.A;
    return JSON.parse(JSON.stringify(vorlage));
  };
})();
