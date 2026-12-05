/* =========================================================
   star.js – Das Stern-Power-up.
   Erscheint ab und zu auf einer zufälligen Plattform und
   verschwindet nach einiger Zeit wieder. Wer ihn einsammelt,
   ist ein paar Sekunden unverwundbar (siehe CONFIG.stern).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;

  /** Erzeugt einen Stern an einer zufälligen, erreichbaren Stelle. */
  Spiel.Stern = function (level) {
    // Nicht auf der Zielplattform und nicht auf der Ebene von Graf Gewitter
    const erlaubt = [];
    level.traeger.forEach(function (t, i) {
      if (i !== level.ziel.traeger && i !== level.boss.traeger) erlaubt.push(i);
    });
    const nr = erlaubt[Math.floor(Math.random() * erlaubt.length)];
    const t = level.traeger[nr];
    const links = Math.min(t.x1, t.x2) + 30, rechts = Math.max(t.x1, t.x2) - 30;

    this.traeger = nr;
    this.x = Spiel.zufall(links, rechts);
    this.y = Spiel.traegerY(t, this.x) - 14;   // schwebt etwas über dem Träger
    this.r = C.stern.radius;
    this.alter = 0;
  };

  const S = Spiel.Stern.prototype;

  /** Gibt false zurück, wenn der Stern verschwunden ist. */
  S.update = function (dt) {
    this.alter += dt;
    return this.alter < C.stern.lebensdauer;
  };

  /** In den letzten 2 Sekunden blinkt der Stern, bevor er verschwindet. */
  S.blinktGleichWeg = function () {
    return C.stern.lebensdauer - this.alter < 2;
  };

  S.trefferkreis = function () {
    return { x: this.x, y: this.y, r: this.r };
  };
})();
