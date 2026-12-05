/* =========================================================
   player.js – Lilu: Laufen, Springen, Klettern.
   Position (x, y) = Mitte der FÜSSE. Zustände:
     'boden'  steht/läuft auf einem Träger
     'luft'   springt oder fällt
     'leiter' klettert
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;

  Spiel.Spieler = function (level) {
    const start = level.start;
    this.x = start.x;
    this.traeger = start.traeger;
    this.y = Spiel.traegerY(level.traeger[start.traeger], start.x);
    this.vx = 0;
    this.vy = 0;
    this.zustand = 'boden';
    this.leiter = null;
    this.blick = 1;            // 1 = schaut nach rechts, -1 = nach links
    this.coyote = 0;           // Restzeit, in der ein Sprung noch erlaubt ist
    this.puffer = 0;           // gemerkter Sprungwunsch
    this.schutz = 0;           // Restzeit der Unverwundbarkeit nach Treffer
    this.sternZeit = 0;        // Restzeit der Stern-Kraft
    this.leiterSperre = 0;     // kurz nach einem Absprung keine Leiter greifen
    this.sprungPunkte = new Set(); // Wolken, für die es in diesem Sprung schon Punkte gab
    this.laufZeit = 0;         // für Animationen
  };

  const P = Spiel.Spieler.prototype;

  /** Wird vom Spiel aufgerufen, wenn Springen gedrückt wurde. */
  P.sprungWunsch = function () { this.puffer = C.spieler.sprungPuffer; };

  /** Sucht eine Leiter in Reichweite, deren Träger "seite" ('unten'/'oben') der aktuelle Träger ist. */
  P.findeLeiter = function (level, seite) {
    let beste = null, besterAbstand = C.spieler.leiterFang;
    for (const L of level.leitern) {
      const abstand = Math.abs(L.x - this.x);
      if (L[seite] === this.traeger && abstand <= besterAbstand) { beste = L; besterAbstand = abstand; }
    }
    return beste;
  };

  /** Sucht im Sprung eine Leiter, die Lilu gerade berührt (seitlich nah und auf passender Höhe). */
  P.findeLeiterInDerLuft = function (level) {
    let beste = null, besterAbstand = C.spieler.leiterFang;
    for (const L of level.leitern) {
      const abstand = Math.abs(L.x - this.x);
      if (abstand > besterAbstand) continue;
      const oben = Spiel.traegerY(level.traeger[L.oben], L.x);
      const unten = Spiel.traegerY(level.traeger[L.unten], L.x);
      if (this.y >= oben + 2 && this.y <= unten + 2) { beste = L; besterAbstand = abstand; }
    }
    return beste;
  };

  P.update = function (dt, ein, level) {
    const c = C.spieler;
    this.schutz = Math.max(0, this.schutz - dt);
    this.sternZeit = Math.max(0, this.sternZeit - dt);
    this.puffer = Math.max(0, this.puffer - dt);

    /* ---------- Auf eine Leiter steigen ----------
       Vom Boden: "hoch" an einer Leiter nach oben, "runter" an einer Leiter nach unten.
       Im Sprung: "hoch" greift eine Leiter, die Lilu gerade berührt.
       Danach wird im selben Schritt schon geklettert -> fühlt sich direkt an. */
    if (this.zustand === 'boden') {
      if (ein.hoch && !ein.runter) {
        const L = this.findeLeiter(level, 'unten');
        if (L) this.betreteLeiter(L);
      } else if (ein.runter && !ein.hoch) {
        const L = this.findeLeiter(level, 'oben');
        if (L) this.betreteLeiter(L);
      }
    } else if (this.zustand === 'luft' && ein.hoch && !ein.runter && this.leiterSperre <= 0) {
      const L = this.findeLeiterInDerLuft(level);
      if (L) this.betreteLeiter(L);
    }
    this.leiterSperre = Math.max(0, this.leiterSperre - dt);

    /* ---------- Klettern ---------- */
    if (this.zustand === 'leiter') {
      const L = this.leiter;
      const oben = Spiel.traegerY(level.traeger[L.oben], L.x);
      const unten = Spiel.traegerY(level.traeger[L.unten], L.x);
      const seite = (ein.rechts ? 1 : 0) - (ein.links ? 1 : 0);

      if (this.puffer > 0) {
        // Sprung von der Leiter: mit Richtung seitlich weg, ohne Richtung kleiner Hopser
        this.springeVonLeiter(seite);
      } else if (seite !== 0 && Math.abs(this.y - oben) <= c.leiterAbsteigen) {
        this.steigeAb(L.oben, oben);           // auf Plattformhöhe: einfach seitlich weglaufen
      } else if (seite !== 0 && Math.abs(this.y - unten) <= c.leiterAbsteigen) {
        this.steigeAb(L.unten, unten);
      } else {
        // Normales Klettern; dabei weich in die Mitte der Leiter rutschen
        const dx = L.x - this.x, schritt = c.leiterRutschTempo * dt;
        this.x = Math.abs(dx) <= schritt ? L.x : this.x + Math.sign(dx) * schritt;
        const richtung = (ein.runter ? 1 : 0) - (ein.hoch ? 1 : 0);
        this.y += richtung * c.kletterTempo * dt;
        if (richtung !== 0) this.laufZeit += dt;
        if (this.y <= oben) this.steigeAb(L.oben, oben);
        else if (this.y >= unten) this.steigeAb(L.unten, unten);
        return;
      }
      // Abgesprungen oder abgestiegen: im selben Schritt normal weiter (laufen/fliegen) -> keine Verzögerung
    }

    /* ---------- Laufen ---------- */
    const richtung = (ein.rechts ? 1 : 0) - (ein.links ? 1 : 0);
    this.vx = richtung * c.laufTempo;
    if (richtung !== 0) this.blick = richtung;

    /* ---------- Springen (mit Puffer und Coyote-Zeit) ---------- */
    if (this.puffer > 0 && (this.zustand === 'boden' || this.coyote > 0)) {
      this.vy = -c.sprungKraft;
      this.zustand = 'luft';
      this.coyote = 0;
      this.puffer = 0;
      this.sprungPunkte.clear();
      if (Spiel.beiSprung) Spiel.beiSprung();
    }

    this.x = Spiel.begrenze(this.x + this.vx * dt, 9, C.breite - 9);

    if (this.zustand === 'boden') {
      const t = level.traeger[this.traeger];
      if (Spiel.aufTraeger(t, this.x)) {
        this.y = Spiel.traegerY(t, this.x);   // schräger Träger: Höhe folgt der Linie
        this.coyote = c.coyoteZeit;
        if (richtung !== 0) this.laufZeit += dt; else this.laufZeit = 0;
      } else {
        this.zustand = 'luft';                // über die Kante gelaufen
        this.vy = 0;
      }
    } else {
      // In der Luft: Schwerkraft, dann prüfen, ob wir auf einem Träger landen
      this.coyote = Math.max(0, this.coyote - dt);
      this.vy += c.schwerkraft * dt;
      const altY = this.y;
      this.y += this.vy * dt;
      if (this.vy >= 0) {
        const i = Spiel.findeLandung(level, this.x, altY, this.y);
        if (i >= 0) {
          this.traeger = i;
          this.y = Spiel.traegerY(level.traeger[i], this.x);
          this.zustand = 'boden';
          this.vy = 0;
        }
      }
      // Sicherheitsnetz: nie unter den Bildschirm fallen
      if (this.y > C.hoehe) { this.y = C.hoehe; this.vy = 0; }
    }
  };

  P.betreteLeiter = function (L) {
    this.zustand = 'leiter';
    this.leiter = L;            // x rutscht beim Klettern weich zur Leitermitte
    this.vx = 0;
    this.vy = 0;
  };

  /** Absprung von der Leiter. seite: -1 links, 1 rechts, 0 = kleiner Hopser nach oben. */
  P.springeVonLeiter = function (seite) {
    const c = C.spieler;
    this.zustand = 'luft';
    this.leiter = null;
    this.vy = -c.sprungKraft * (seite !== 0 ? c.leiterSprungFaktor : c.leiterHopserFaktor);
    if (seite !== 0) this.blick = seite;
    this.puffer = 0;
    this.coyote = 0;
    this.leiterSperre = c.leiterSperre;   // nicht sofort wieder an derselben Leiter festhalten
    this.sprungPunkte.clear();
    if (Spiel.beiSprung) Spiel.beiSprung();
  };

  P.steigeAb = function (traeger, y) {
    this.zustand = 'boden';
    this.traeger = traeger;
    this.y = y;
    this.leiter = null;
  };

  /** Rechteck der Trefferzone (kleiner als die Grafik). */
  P.trefferzone = function () {
    const c = C.spieler;
    // beginnt 4 px über den Füßen, damit Sprünge über Wolken nicht an den Zehen scheitern
    return { x: this.x - c.trefferBreite / 2, y: this.y - c.trefferHoehe - 4, b: c.trefferBreite, h: c.trefferHoehe };
  };
})();
