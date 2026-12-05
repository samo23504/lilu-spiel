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
    this.timer = stufe.ersterWurf;   // Zeit bis zum nächsten Ausholen (siehe config.js)
    this.ausholen = 0;               // > 0: grollt gerade
    this.doppelFolgt = false;        // true: gleich kommt die zweite Wolke eines Doppelwurfs
    this.zeit = 0;
  };

  const B = Spiel.Boss.prototype;

  /** Gibt eine neue Wolke zurück, wenn gerade geworfen wurde, sonst null.
      anzahlWolken = wie viele Wolken schon auf dem Feld sind. */
  B.update = function (dt, anzahlWolken) {
    this.zeit += dt;
    if (this.ausholen > 0) {
      this.ausholen -= dt;
      if (this.ausholen <= 0) return this.wirf();
      return null;
    }
    this.timer -= dt;
    if (this.timer > 0) return null;

    // Feld zu voll? Dann kurz warten.
    if (anzahlWolken >= this.stufe.maxWolken) { this.timer = 0.3; this.doppelFolgt = false; return null; }

    // Zweite Wolke eines Doppelwurfs kommt ohne erneutes Ausholen
    if (this.doppelFolgt) { this.doppelFolgt = false; return this.wirf(true); }
    this.ausholen = C.boss.ausholZeit;
    return null;
  };

  /** Erzeugt die Wolke und plant den nächsten Wurf. */
  B.wirf = function (istZweite) {
    if (!istZweite && Math.random() < this.stufe.doppelWurf) {
      this.doppelFolgt = true;
      this.timer = C.boss.doppelAbstand;
    } else {
      this.timer = Spiel.zufall(this.stufe.wurfAbstand[0], this.stufe.wurfAbstand[1]);
    }
    const sturm = Math.random() < this.stufe.sturmAnteil;  // ab Stufe 4 manchmal Sturmwolken
    return new Spiel.Wolke(this.level, this.level.boss.traeger, this.level.wurfX,
                           this.stufe.wolkenTempo, this.stufe.leiterChance, sturm);
  };

  /** Lässt Graf Gewitter eine Weile nicht werfen (z. B. nach einem Treffer). */
  B.pausiere = function (sekunden) {
    this.timer = sekunden;
    this.ausholen = 0;
    this.doppelFolgt = false;
  };

  /** Wer Graf Gewitter berührt, verliert ebenfalls ein Leben. */
  B.trefferzone = function () {
    return { x: this.x - 18, y: this.y - 32, b: 36, h: 30 };
  };
})();
