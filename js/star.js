/* =========================================================
   star.js – Das Stern-Power-up.
   Erscheint ab und zu auf einer zufälligen Plattform und
   verschwindet nach einiger Zeit wieder. Wer ihn einsammelt,
   ist ein paar Sekunden unverwundbar (siehe CONFIG.stern).
   Der Stern ist ein einfaches Daten-Objekt (siehe player.js).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const F = Spiel.physik = Spiel.physik || {};

  /** Erzeugt einen Stern an einer zufälligen, erreichbaren Stelle. */
  F.sternNeu = function (level) {
    // Nicht auf der Zielplattform und nicht auf der Ebene von Graf Gewitter
    const erlaubt = [];
    level.traeger.forEach(function (t, i) {
      if (i !== level.ziel.traeger && i !== level.boss.traeger) erlaubt.push(i);
    });
    const nr = erlaubt[Math.floor(Math.random() * erlaubt.length)];
    const t = level.traeger[nr];
    const links = Math.min(t.x1, t.x2) + 30, rechts = Math.max(t.x1, t.x2) - 30;
    const x = Spiel.zufall(links, rechts);
    return { traeger: nr, x: x, y: Spiel.traegerY(t, x) - 14, r: C.stern.radius, alter: 0 };
  };

  /** Gibt false zurück, wenn der Stern verschwunden ist. */
  F.sternSchritt = function (s, dt) {
    s.alter += dt;
    return s.alter < C.stern.lebensdauer;
  };

  /** In den letzten 2 Sekunden blinkt der Stern, bevor er verschwindet. */
  F.sternBlinkt = function (s) { return C.stern.lebensdauer - s.alter < 2; };

  F.sternTrefferkreis = function (s) { return { x: s.x, y: s.y, r: s.r }; };
})();
