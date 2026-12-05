/* =========================================================
   boss.js – Graf Gewitter sitzt oben links und wirft in
   zufälligen Abständen Wolken. Vor jedem Wurf "grollt" er kurz.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;

  Spiel.Boss = function (level, stufe) {
    this.level = level;
    this.stufe = stufe;
    this.x = level.boss.x;
    this.y = Spiel.traegerY(level.traeger[level.boss.traeger], level.boss.x); // Unterkante
    this.breite = 50;
    this.hoehe = 40;
    this.timer = C.boss.ersterWurf;  // Zeit bis zum nächsten Ausholen
    this.ausholen = 0;               // > 0: grollt gerade
    this.zeit = 0;
  };

  const B = Spiel.Boss.prototype;

  /** Gibt eine neue Wolke zurück, wenn gerade geworfen wurde, sonst null. */
  B.update = function (dt) {
    this.zeit += dt;
    if (this.ausholen > 0) {
      this.ausholen -= dt;
      if (this.ausholen <= 0) {
        this.timer = Spiel.zufall(this.stufe.wurfAbstand[0], this.stufe.wurfAbstand[1]);
        const sturm = Math.random() < this.stufe.sturmAnteil;  // ab Stufe 4 manchmal Sturmwolken
        return new Spiel.Wolke(this.level, this.level.boss.traeger, this.level.wurfX,
                               this.stufe.wolkenTempo, this.stufe.leiterChance, sturm);
      }
      return null;
    }
    this.timer -= dt;
    if (this.timer <= 0) this.ausholen = C.boss.ausholZeit;
    return null;
  };

  /** Lässt Graf Gewitter eine Weile nicht werfen (z. B. nach einem Treffer). */
  B.pausiere = function (sekunden) {
    this.timer = sekunden;
    this.ausholen = 0;
  };

  /** Wer Graf Gewitter berührt, verliert ebenfalls ein Leben. */
  B.trefferzone = function () {
    return { x: this.x - 18, y: this.y - 32, b: 36, h: 30 };
  };
})();
