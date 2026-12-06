/* =========================================================
   boss.js – Graf Gewitter sitzt oben und wirft in zufälligen
   Abständen Wolken. Vor jedem Wurf "grollt" er kurz.
   Graf Gewitter ist ein einfaches Daten-Objekt (siehe player.js).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const F = Spiel.physik = Spiel.physik || {};

  F.bossNeu = function (level, stufe) {
    return {
      x: level.boss.x,
      y: Spiel.traegerY(level.traeger[level.boss.traeger], level.boss.x), // Unterkante
      wurfX: level.wurfX,             // hier setzt er die Wolke ab (dorthin schaut er)
      breite: 50,
      hoehe: 40,
      timer: stufe.ersterWurf,        // Zeit bis zum nächsten Ausholen (siehe config.js)
      ausholen: 0,                    // > 0: grollt gerade
      doppelFolgt: false,             // true: gleich kommt die zweite Wolke eines Doppelwurfs
      zeit: 0,
    };
  };

  /** Gibt eine neue Wolke zurück, wenn gerade geworfen wurde, sonst null.
      anzahlWolken = wie viele Wolken schon auf dem Feld sind, id = Nummer für die neue Wolke. */
  F.bossSchritt = function (b, stufe, level, dt, anzahlWolken, id) {
    b.zeit += dt;
    if (b.ausholen > 0) {
      b.ausholen -= dt;
      if (b.ausholen <= 0) return wirf(b, stufe, level, false, id);
      return null;
    }
    b.timer -= dt;
    if (b.timer > 0) return null;

    // Feld zu voll? Dann kurz warten.
    if (anzahlWolken >= stufe.maxWolken) { b.timer = 0.3; b.doppelFolgt = false; return null; }

    // Zweite Wolke eines Doppelwurfs kommt ohne erneutes Ausholen
    if (b.doppelFolgt) { b.doppelFolgt = false; return wirf(b, stufe, level, true, id); }
    b.ausholen = C.boss.ausholZeit;
    return null;
  };

  /** Erzeugt die Wolke und plant den nächsten Wurf. */
  function wirf(b, stufe, level, istZweite, id) {
    if (!istZweite && Math.random() < stufe.doppelWurf) {
      b.doppelFolgt = true;
      b.timer = C.boss.doppelAbstand;
    } else {
      b.timer = Spiel.zufall(stufe.wurfAbstand[0], stufe.wurfAbstand[1]);
    }
    const sturm = Math.random() < stufe.sturmAnteil;  // ab Stufe 4 manchmal Sturmwolken
    return F.wolkeNeu(level, level.boss.traeger, level.wurfX, stufe.wolkenTempo, stufe.leiterChance, sturm, id);
  }

  /** Lässt Graf Gewitter eine Weile nicht werfen (z. B. nach einem Treffer). */
  F.bossPausiere = function (b, sekunden) {
    b.timer = sekunden;
    b.ausholen = 0;
    b.doppelFolgt = false;
  };

  /** Wer Graf Gewitter berührt, verliert ebenfalls ein Leben. */
  F.bossTrefferzone = function (b) {
    return { x: b.x - 18, y: b.y - 32, b: 36, h: 30 };
  };
})();
