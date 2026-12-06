/* =========================================================
   koop-eingabe.js – Tasten -> abstrakte Aktionen PRO SPIELER.

   Für jeden Spieler gibt es ein einfaches Objekt:
     { links, rechts, hoch, runter,   // werden gehalten
       springen, aktion,              // wurde seit dem letzten Abholen gedrückt (einmal)
       aktionHalten }                 // Aktionstaste wird gerade gehalten (z. B. zum Rühren)
   Die Spiellogik (koop-logik.js) bekommt NUR diese Objekte.
   Beim Online-Spiel schickt das zweite Gerät später genau so ein
   Objekt übers Netz – an der Logik muss dann nichts geändert werden.

   Tasten stehen in CONFIG.koop.spieler[n].tasten.
   Spieler 1 (Lilu) kann zusätzlich die Handy-Steuerung benutzen:
   Joystick, Sprung-Knopf und Aktions-Knopf (siehe touch.js/input.js).
   ========================================================= */

(function () {
  'use strict';

  const K = Spiel.CONFIG.koop;
  const RICHTUNGEN = ['links', 'rechts', 'hoch', 'runter'];

  // Taste (e.code) -> { spieler, aktion }
  const zuordnung = {};
  K.spieler.forEach(function (sp, nr) {
    Object.keys(sp.tasten).forEach(function (aktion) {
      sp.tasten[aktion].forEach(function (code) { zuordnung[code] = { spieler: nr, aktion: aktion }; });
    });
  });

  function leererZustand() {
    return { links: false, rechts: false, hoch: false, runter: false, springen: false, aktion: false, aktionHalten: false };
  }
  const gehalten = K.spieler.map(function () { return {}; });   // pro Spieler: Aktion -> true
  const gedrueckt = K.spieler.map(function () { return { springen: false, aktion: false }; });

  window.addEventListener('keydown', function (e) {
    const z = zuordnung[e.code];
    if (!z || !Spiel.koopEingabe.aktiv) return;
    e.preventDefault();
    if (!e.repeat && (z.aktion === 'springen' || z.aktion === 'aktion')) gedrueckt[z.spieler][z.aktion] = true;
    gehalten[z.spieler][z.aktion] = true;
  });

  window.addEventListener('keyup', function (e) {
    const z = zuordnung[e.code];
    if (z) gehalten[z.spieler][z.aktion] = false;
  });

  window.addEventListener('blur', function () {
    gehalten.forEach(function (g) { Object.keys(g).forEach(function (a) { g[a] = false; }); });
  });

  Spiel.koopEingabe = {
    aktiv: false,    // nur während eines Koop-Spiels werden die Koop-Tasten abgefangen

    /** Holt die Eingabe von Spieler nr (0 = Lilu, 1 = Blubb) ab. */
    hole: function (nr) {
      const e = leererZustand(), h = gehalten[nr], d = gedrueckt[nr];
      RICHTUNGEN.forEach(function (r) { e[r] = !!h[r]; });
      e.springen = d.springen;
      e.aktion = d.aktion;
      e.aktionHalten = !!h.aktion;
      d.springen = d.aktion = false;
      // Spieler 1 darf auch per Touch spielen (Joystick + Knöpfe)
      if (nr === 0) {
        const t = Spiel.eingabe;
        RICHTUNGEN.forEach(function (r) { e[r] = e[r] || t.joy[r]; });
        if (t.nimmSprung()) e.springen = true;
        if (t.nimmAktion()) e.aktion = true;
        if (t.aktionGehalten()) e.aktionHalten = true;
      }
      return e;
    },

    /** Vergisst alle "gedrückt"-Ereignisse (z. B. wenn ein Menü geschlossen wird). */
    leeren: function () {
      gedrueckt.forEach(function (d) { d.springen = d.aktion = false; });
      Spiel.eingabe.leeren();
    },
  };
})();
