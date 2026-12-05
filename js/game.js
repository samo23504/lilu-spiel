/* =========================================================
   game.js – Der Spielzustand: Punkte, Leben, Stufe, Kollisionen.
   Zustände:
     'spielen'   normales Spiel
     'getroffen' Treffer-Animation läuft, alles steht still
     'geschafft' Sternenlicht erreicht -> weiter zur nächsten Stufe
     'gewonnen'  Stufe 5 geschafft -> Gewinn-Bildschirm
     'gameover'  keine Leben mehr
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;

  /* ---------- Kollisions-Helfer ---------- */

  // Berührt ein Kreis ein Rechteck?
  function kreisTrifftRechteck(k, r) {
    const nx = Spiel.begrenze(k.x, r.x, r.x + r.b);
    const ny = Spiel.begrenze(k.y, r.y, r.y + r.h);
    const dx = k.x - nx, dy = k.y - ny;
    return dx * dx + dy * dy < k.r * k.r;
  }

  function rechteckTrifftRechteck(a, b) {
    return a.x < b.x + b.b && a.x + a.b > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  const game = Spiel.game = {
    zustand: 'spielen',
    punkte: 0,
    leben: 0,
    stufeIndex: 0,
    stufe: null,
    level: null,
    spieler: null,
    boss: null,
    wolken: [],
    texte: [],        // schwebende Punkte-Anzeigen ("+100")
    zeit: 0,          // Zeit in der aktuellen Stufe
    animZeit: 0,      // läuft immer weiter (für Blinken usw.)
    letzterBonus: 0,
    trefferTimer: 0,  // Restzeit der Treffer-Animation
    stern: null,      // Stern auf dem Spielfeld (oder null)
    sternTimer: 0,    // Zeit, bis der nächste Stern erscheint
    effekte: [],      // kleine Wölkchen, wenn sich eine Wolke auflöst

    neuesSpiel: function () {
      this.punkte = 0;
      this.leben = C.spieler.startLeben;
      this.starteStufe(0);
    },

    starteStufe: function (index) {
      this.stufeIndex = index;
      this.stufe = C.stufen[index];
      this.level = Spiel.baueLevel(this.stufe.layout);
      this.spieler = new Spiel.Spieler(this.level);
      this.boss = new Spiel.Boss(this.level, this.stufe);
      this.wolken = [];
      this.texte = [];
      this.effekte = [];
      this.stern = null;
      this.sternTimer = this.neueSternZeit();
      this.zeit = 0;
      this.zustand = 'spielen';
    },

    istLetzteStufe: function () { return this.stufeIndex === C.stufen.length - 1; },

    neueSternZeit: function () { return Spiel.zufall(this.stufe.sternAlle[0], this.stufe.sternAlle[1]); },

    update: function (dt) {
      const ein = Spiel.eingabe;
      this.animZeit += dt;
      this.aktualisiereTexte(dt);
      this.aktualisiereEffekte(dt);

      if (this.zustand === 'getroffen') {
        // Während der Animation zählen keine Tasten
        ein.nimmBestaetigung();
        this.trefferTimer -= dt;
        if (this.trefferTimer <= 0) {
          if (this.leben <= 0) this.zustand = 'gameover';
          else this.neustartNachTreffer();
        }
        return;
      }

      if (this.zustand !== 'spielen') {
        // Warten auf Bestätigung (Leertaste, Enter, Tippen)
        if (ein.nimmBestaetigung()) {
          if (this.zustand === 'geschafft') this.starteStufe(this.stufeIndex + 1);
          else this.neuesSpiel();   // nach Game Over oder Gewinn von vorn
        }
        return;
      }
      ein._bestaetigen = false; // Tippen aufs Spielfeld hat während des Spiels keine Bedeutung

      this.zeit += dt;
      if (ein.nimmSprung()) this.spieler.sprungWunsch();
      this.spieler.update(dt, ein, this.level);

      const neu = this.boss.update(dt);
      if (neu) this.wolken.push(neu);

      for (const w of this.wolken) w.update(dt, this.level);
      this.wolken = this.wolken.filter(function (w) { return w.zustand !== 'weg'; });

      this.aktualisiereStern(dt);
      this.pruefeSprungPunkte();
      this.pruefeTreffer();
      this.pruefeZiel();
    },

    /* Über eine Wolke gesprungen? -> Punkte (pro Wolke und Sprung nur einmal) */
    pruefeSprungPunkte: function () {
      const sp = this.spieler;
      if (sp.zustand !== 'luft') return;
      for (const w of this.wolken) {
        if (sp.sprungPunkte.has(w)) continue;
        const darunter = w.y - w.r >= sp.y - 6 && w.y - sp.y < 45;
        if (darunter && Math.abs(w.x - sp.x) < 8) {
          sp.sprungPunkte.add(w);
          this.gibPunkte(C.punkte.wolkeUebersprungen, sp.x, sp.y - 26);
        }
      }
    },

    /* Stern: erscheint nach Zufallszeit, verschwindet nach einer Weile,
       beim Einsammeln bekommt Lilu die Stern-Kraft. */
    aktualisiereStern: function (dt) {
      const sp = this.spieler;
      if (this.stern) {
        if (!this.stern.update(dt)) {           // zu lange liegen geblieben
          this.stern = null;
          this.sternTimer = this.neueSternZeit();
        } else if (kreisTrifftRechteck(this.stern.trefferkreis(), sp.trefferzone())) {
          sp.sternZeit = C.stern.dauer;
          this.gibPunkte(C.punkte.sternGesammelt, this.stern.x, this.stern.y - 10);
          this.stern = null;
          this.sternTimer = this.neueSternZeit();
          if (Spiel.beiStern) Spiel.beiStern();
        }
        return;
      }
      this.sternTimer -= dt;
      if (this.sternTimer <= 0) this.stern = new Spiel.Stern(this.level);
    },

    pruefeTreffer: function () {
      const sp = this.spieler;
      const zone = sp.trefferzone();

      // Mit Stern-Kraft lösen sich berührte Wolken auf und geben Bonuspunkte
      if (sp.sternZeit > 0) {
        for (const w of this.wolken) {
          if (kreisTrifftRechteck(w.trefferkreis(), zone)) {
            w.zustand = 'weg';
            this.effekte.push({ x: w.x, y: w.y, t: 0 });
            this.gibPunkte(C.punkte.wolkeMitStern, w.x, w.y - 12);
            if (Spiel.beiWolkeAufgeloest) Spiel.beiWolkeAufgeloest();
          }
        }
        this.wolken = this.wolken.filter(function (w) { return w.zustand !== 'weg'; });
        return;   // auch Graf Gewitter kann Lilu jetzt nichts anhaben
      }

      if (sp.schutz > 0) return;
      for (const w of this.wolken) {
        if (kreisTrifftRechteck(w.trefferkreis(), zone)) { this.verliereLeben(); return; }
      }
      if (rechteckTrifftRechteck(this.boss.trefferzone(), zone)) this.verliereLeben();
    },

    /* Treffer: 1 Leben weg, Spiel friert für die Treffer-Animation ein.
       Danach geht es in update() mit Neustart oder Game Over weiter. */
    verliereLeben: function () {
      this.leben = Math.max(0, this.leben - 1);
      this.zustand = 'getroffen';
      this.trefferTimer = C.treffer.animDauer;
      if (Spiel.beiTreffer) Spiel.beiTreffer();
    },

    /* Lilu beginnt wieder unten am Anfang der aktuellen Stufe.
       Alle Wolken verschwinden, Graf Gewitter macht kurz Pause. */
    neustartNachTreffer: function () {
      this.spieler = new Spiel.Spieler(this.level);
      this.spieler.schutz = C.spieler.schutzNachTreffer;
      this.wolken = [];
      this.boss.pausiere(C.treffer.bossPause);
      this.zustand = 'spielen';
    },

    pruefeZiel: function () {
      const sp = this.spieler, ziel = this.level.ziel;
      if (sp.zustand === 'boden' && sp.traeger === ziel.traeger && Math.abs(sp.x - ziel.x) < 14) {
        const p = C.punkte;
        this.letzterBonus = Math.max(0, p.zeitBonusStart - Math.floor(this.zeit) * p.zeitBonusProSekunde);
        this.gibPunkte(p.stufeGeschafft + this.letzterBonus, sp.x, sp.y - 30);
        this.zustand = this.istLetzteStufe() ? 'gewonnen' : 'geschafft';
        if (Spiel.beiZiel) Spiel.beiZiel(this.zustand);
      }
    },

    gibPunkte: function (anzahl, x, y) {
      this.punkte += anzahl;
      this.texte.push({ text: '+' + anzahl, x: x, y: y, t: 0 });
    },

    aktualisiereTexte: function (dt) {
      for (const t of this.texte) { t.t += dt; t.y -= 22 * dt; }
      this.texte = this.texte.filter(function (t) { return t.t < 1.2; });
    },

    aktualisiereEffekte: function (dt) {
      for (const e of this.effekte) e.t += dt;
      this.effekte = this.effekte.filter(function (e) { return e.t < 0.5; });
    },
  };
})();
