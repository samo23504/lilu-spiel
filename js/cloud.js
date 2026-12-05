/* =========================================================
   cloud.js – Die dunklen Wolken von Graf Gewitter.
   Position (x, y) = Mittelpunkt der Wolke. Zustände:
     'rollen' rollt einen Träger bergab
     'fallen' fällt vom Trägerende eine Etage tiefer
     'leiter' gleitet eine Leiter hinunter
     'weg'    ist verschwunden und wird gelöscht
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;

  Spiel.Wolke = function (level, traeger, x, tempo, leiterChance, sturm) {
    this.r = C.wolke.radius;
    this.sturm = !!sturm;          // Sturmwolke: hüpft beim Rollen
    this.huepfPhase = 0;           // 0..1 innerhalb eines Hüpfers
    this.huepf = 0;                // aktuelle Hüpfhöhe über dem Träger
    this.traeger = traeger;
    this.x = x;
    this.y = Spiel.traegerY(level.traeger[traeger], x) - this.r;
    this.tempo = tempo;
    this.leiterChance = leiterChance;
    this.zustand = 'rollen';
    this.richtung = Spiel.gefaelle(level.traeger[traeger]) || 1;
    this.vx = 0;
    this.vy = 0;
    this.leiter = null;
    this.drehung = 0;              // für die Roll-Animation
    this.gepruefteLeitern = [];    // an diesen Leitern wurde schon "gewürfelt"
  };

  const W = Spiel.Wolke.prototype;

  W.update = function (dt, level) {
    if (this.zustand === 'rollen') this.rolle(dt, level);
    else if (this.zustand === 'fallen') this.falle(dt, level);
    else if (this.zustand === 'leiter') this.gleite(dt, level);
  };

  W.rolle = function (dt, level) {
    const t = level.traeger[this.traeger];
    this.richtung = Spiel.gefaelle(t) || this.richtung;
    const altX = this.x;
    this.x += this.richtung * this.tempo * dt;
    this.drehung += this.richtung * this.tempo * dt / this.r;

    // Kommt die Wolke an einer Leiter nach unten vorbei? Dann zufällig hinunter.
    for (const L of level.leitern) {
      if (L.oben !== this.traeger || this.gepruefteLeitern.indexOf(L) >= 0) continue;
      const ueberquert = (altX - L.x) * (this.x - L.x) <= 0;
      if (!ueberquert) continue;
      this.gepruefteLeitern.push(L);
      if (Math.random() < this.leiterChance) {
        this.zustand = 'leiter';
        this.leiter = L;
        this.x = L.x;
        this.huepf = 0;
        this.huepfPhase = 0;
        this.y = Spiel.traegerY(t, L.x) - this.r;
        return;
      }
    }

    if (Spiel.aufTraeger(t, this.x)) {
      if (this.sturm) {
        // Hüpfen in Bögen: Höhe folgt einer Sinus-Kurve
        this.huepfPhase = (this.huepfPhase + dt / C.wolke.sturmHuepfDauer) % 1;
        this.huepf = Math.sin(this.huepfPhase * Math.PI) * C.wolke.sturmHuepfHoehe;
      }
      this.y = Spiel.traegerY(t, this.x) - this.r - this.huepf;
    } else {
      // Ende des Trägers erreicht -> hinunterfallen
      this.zustand = 'fallen';
      this.vx = this.richtung * this.tempo * 0.6;
      this.vy = 0;
      this.huepf = 0;
      this.huepfPhase = 0;
    }
  };

  W.falle = function (dt, level) {
    this.vy += C.wolke.fallSchwerkraft * dt;
    this.x += this.vx * dt;
    this.drehung += this.vx * dt / this.r;
    const altY = this.y;
    this.y += this.vy * dt;
    const i = Spiel.findeLandung(level, this.x, altY + this.r, this.y + this.r);
    if (i >= 0) this.lande(level, i);
    // aus dem Bild gerollt -> weg
    if (this.y > C.hoehe + 40 || this.x < -40 || this.x > C.breite + 40) this.zustand = 'weg';
  };

  W.gleite = function (dt, level) {
    const L = this.leiter;
    this.y += this.tempo * C.wolke.leiterTempoFaktor * dt;
    const boden = Spiel.traegerY(level.traeger[L.unten], L.x);
    if (this.y + this.r >= boden) this.lande(level, L.unten);
  };

  W.lande = function (level, i) {
    this.traeger = i;
    this.zustand = 'rollen';
    this.y = Spiel.traegerY(level.traeger[i], this.x) - this.r;
    this.leiter = null;
    this.gepruefteLeitern = [];
    this.vy = 0;
  };

  /** Mittelpunkt und Radius des (kleineren) Trefferkreises. */
  W.trefferkreis = function () {
    return { x: this.x, y: this.y, r: this.r * C.wolke.trefferFaktor };
  };
})();
