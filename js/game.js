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
  const F = Spiel.physik;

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

  Spiel.kreisTrifftRechteck = kreisTrifftRechteck;      // auch für den Koop-Modus
  Spiel.rechteckTrifftRechteck = rechteckTrifftRechteck;

  const game = Spiel.game = {
    zustand: 'spielen',
    punkte: 0,
    leben: 0,
    modus: 'mittel',  // 'mittel' oder 'schwer' (siehe CONFIG.modi)
    stufeIndex: 0,
    stufe: null,
    level: null,
    spieler: null,
    boss: null,
    wolken: [],
    naechsteId: 1,    // Nummer für die nächste Wolke
    texte: [],       // schwebende Punkte-Anzeigen ("+100")
    zeit: 0,          // Zeit in der aktuellen Stufe
    animZeit: 0,      // läuft immer weiter (für Blinken usw.)
    letzterBonus: 0,
    punkteBeiStufenstart: 0, // für "Stufe neu starten" und den Spielstand
    aktiv: false,            // false = nur Kulisse hinter dem Startmenü
    geschummelt: false,      // true = Debug-Tasten benutzt -> nichts speichern
    rekordVorher: 0,         // Highscore vor diesem Spiel (für "Neuer Rekord!")
    trefferTimer: 0,  // Restzeit der Treffer-Animation
    stern: null,      // Stern auf dem Spielfeld (oder null)
    sternTimer: 0,    // Zeit, bis der nächste Stern erscheint
    effekte: [],      // kleine Ringe, z. B. wenn sich eine Wolke auflöst
    eis: null,        // die EINE gerade sichtbare Eiswaffel ({x, y, traeger, alter}) oder null
    eisZahl: 0,       // so viele Eiswaffeln sind in dieser Stufe schon gesammelt
    zielFrei: false,  // Sternenlicht freigeschaltet (alle Eiswaffeln gesammelt)?
    zeitRest: 0,      // Countdown: so viele Sekunden bleiben noch in dieser Stufe
    trefferGrund: null, // 'treffer' oder 'zeit' (Zeit abgelaufen)
    letzteRestzeit: 0,  // übrige Sekunden beim letzten Erreichen des Ziels
    hinweisZeit: 0,   // damit der Hinweis "Erst Eis sammeln" nicht dauernd erscheint

    /** Neues Spiel: das EINZIGE, was mit vollen 3 Leben und 0 Punkten beginnt. */
    neuesSpiel: function (modus) {
      this.beginneSpiel(modus, 0, C.spieler.startLeben, 0);
    },

    /** "Weiterspielen": genau mit gespeicherter Stufe, Leben und Punkten. */
    fortsetzen: function (modus, stand) {
      this.beginneSpiel(modus, stand.stufe, stand.leben, stand.punkte);
    },

    // test = true: Sprung aus dem Test-Menü -> nichts speichern, kein Rekord
    beginneSpiel: function (modus, stufe, leben, punkte, test) {
      this.modus = C.modi[modus] ? modus : 'mittel';
      this.aktiv = true;
      this.geschummelt = !!test;
      this.punkte = punkte;
      this.leben = leben;
      this.rekordVorher = Spiel.speicher ? Spiel.speicher.highscore(this.modus) : 0;
      this.starteStufe(stufe);
    },

    /** Nur Kulisse hinter dem Startmenü: wird NICHT gespeichert. */
    zeigeKulisse: function (modus) {
      this.aktiv = false;
      this.modus = C.modi[modus] ? modus : 'mittel';
      this.punkte = 0;
      this.leben = C.spieler.startLeben;
      this.starteStufe(0);
    },

    /** "Stufe neu starten" im Pausenmenü: Punkte wie beim Stufenbeginn, Leben bleiben wie sie sind. */
    stufeNeuStarten: function () {
      this.punkte = this.punkteBeiStufenstart;
      this.starteStufe(this.stufeIndex);
    },

    /* ---------- Spielstand speichern ----------
       Gespeichert werden Stufe, aktuelle Leben und die Punkte zu Beginn
       der Stufe (weitergespielt wird ja am Stufenanfang – so kann man
       Punkte nicht durch Neuladen mehrfach sammeln).
       Nicht gespeichert wird die Kulisse hinter dem Startmenü und ein
       Spiel, in dem mit den Debug-Tasten Stufen übersprungen wurden. */
    darfSpeichern: function () { return this.aktiv && !this.geschummelt && !!Spiel.speicher; },

    speichereSpielstand: function (stufe, punkte) {
      if (this.darfSpeichern()) Spiel.speicher.setzeSpielstand(this.modus, { stufe: stufe, leben: this.leben, punkte: punkte });
    },

    loescheSpielstand: function () {
      if (this.darfSpeichern()) Spiel.speicher.loescheSpielstand(this.modus);
    },

    starteStufe: function (index) {
      this.punkteBeiStufenstart = this.punkte;
      this.speichereSpielstand(index, this.punkte);
      this.stufeIndex = index;
      this.stufe = this.modusDaten().stufen[index];
      this.level = Spiel.baueLevel(this.stufe.layout);
      this.spieler = F.spielerNeu(this.level);
      this.boss = F.bossNeu(this.level, this.stufe);
      this.wolken = [];
      this.naechsteId = 1;
      this.texte = [];
      this.effekte = [];
      this.stern = null;
      this.sternTimer = this.neueSternZeit();
      this.eisZahl = 0;
      this.zielFrei = false;
      this.hinweisZeit = 0;
      this.zeit = 0;
      this.zeitRest = C.zeitLimit;
      this.trefferGrund = null;
      this.zustand = 'spielen';
      this.eis = this.neueEiswaffel();
    },

    /** Wie viele Eiswaffeln sind schon gesammelt? */
    eisGesammelt: function () { return this.eisZahl; },

    /** Auf welcher Ebene (Trägernummer) ist Lilu gerade? Auch im Sprung oder auf einer Leiter. */
    ebeneVonLilu: function () { return F.ebeneVon(this.spieler, this.level); },

    /* Sucht einen fairen, zufälligen Platz für die nächste Eiswaffel:
       - mindestens 2 Ebenen von Lilu entfernt (also wirklich hoch UND runter)
       - nicht auf der Zielplattform, nicht neben Graf Gewitter
       - nicht dort, wo gerade eine Wolke auf derselben Plattform ist
       - nicht ganz am Ende einer Plattform (dort fallen die Wolken herunter) */
    neueEiswaffel: function () {
      const e = C.eis, level = this.level, ebene = this.ebeneVonLilu();
      const kandidaten = [];
      level.traeger.forEach(function (t, i) {
        if (i !== level.ziel.traeger && Math.abs(i - ebene) >= e.mindestEbenen) kandidaten.push(i);
      });
      if (kandidaten.length === 0) return null;   // kommt bei unseren Aufbauten nie vor

      let bester = null;
      for (let versuch = 0; versuch < 40; versuch++) {
        const nr = kandidaten[Math.floor(Math.random() * kandidaten.length)];
        const t = level.traeger[nr];
        const x = Spiel.zufall(Math.min(t.x1, t.x2) + e.randAbstand, Math.max(t.x1, t.x2) - e.randAbstand);
        const platz = { x: x, y: Spiel.traegerY(t, x) - 9, traeger: nr, alter: 0 };
        bester = bester || platz;
        if (nr === level.boss.traeger && Math.abs(x - this.boss.x) < e.abstandBoss) continue;
        const wolkeNah = this.wolken.some(function (w) {
          return w.traeger === nr && Math.abs(w.x - x) < e.abstandWolke;
        });
        if (wolkeNah) continue;
        bester = platz;
        break;
      }
      this.effekte.push({ x: bester.x, y: bester.y, t: 0, glitzer: true });
      if (Spiel.beiEisErscheint) Spiel.beiEisErscheint();
      return bester;
    },

    /** Alle Einstellungen des aktuellen Modus (Stufen, Zeitlimit, Look, Musik). */
    modusDaten: function () { return C.modi[this.modus]; },

    istLetzteStufe: function () { return this.stufeIndex === this.modusDaten().stufen.length - 1; },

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
          if (this.leben <= 0) {
            this.zustand = 'gameover';
            if (Spiel.beiGameOver) Spiel.beiGameOver();
          } else if (this.trefferGrund === 'zeit') {
            // Zeit abgelaufen: ganze Stufe von vorn (Eiswaffeln wieder 0, Punkte wie zu Stufenbeginn)
            this.stufeNeuStarten();
          } else this.neustartNachTreffer();
        }
        return;
      }

      // 'geschafft', 'gewonnen', 'gameover': Das Spiel wartet; die Menüs (ui.js) übernehmen.
      if (this.zustand !== 'spielen') return;
      ein._bestaetigen = false; // Tippen aufs Spielfeld hat während des Spiels keine Bedeutung

      this.zeit += dt;
      if (ein.nimmSprung()) F.sprungWunsch(this.spieler);
      if (F.spielerSchritt(this.spieler, ein, this.level, dt) && Spiel.beiSprung) Spiel.beiSprung();

      this.hinweisZeit = Math.max(0, this.hinweisZeit - dt);
      const neu = F.bossSchritt(this.boss, this.stufe, this.level, dt, this.wolken.length, this.naechsteId);
      if (neu) { this.wolken.push(neu); this.naechsteId += 1; }

      for (const w of this.wolken) F.wolkeSchritt(w, this.level, dt);
      this.wolken = this.wolken.filter(function (w) { return w.zustand !== 'weg'; });

      this.aktualisiereStern(dt);
      this.pruefeEis(dt);
      this.pruefeSprungPunkte();
      this.pruefeTreffer();
      this.pruefeZiel();

      // Countdown (läuft nur im Spiel; Menüs halten ihn an)
      if (this.zustand === 'spielen') {
        this.zeitRest = Math.max(0, this.zeitRest - dt);
        if (this.zeitRest <= 0) this.verliereLeben('zeit');
      }
    },

    /* Über eine Wolke gesprungen? -> Punkte (pro Wolke und Sprung nur einmal) */
    pruefeSprungPunkte: function () {
      const sp = this.spieler;
      if (sp.zustand !== 'luft') return;
      for (const w of this.wolken) {
        if (sp.sprungPunkte.indexOf(w.id) >= 0) continue;
        const darunter = w.y - w.r >= sp.y - 6 && w.y - sp.y < 45;
        if (darunter && Math.abs(w.x - sp.x) < 8) {
          sp.sprungPunkte.push(w.id);
          this.gibPunkte(C.punkte.wolkeUebersprungen, sp.x, sp.y - 26);
          if (Spiel.beiWolkeUebersprungen) Spiel.beiWolkeUebersprungen();
        }
      }
    },

    /* Stern: erscheint nach Zufallszeit, verschwindet nach einer Weile,
       beim Einsammeln bekommt Lilu die Stern-Kraft. */
    aktualisiereStern: function (dt) {
      const sp = this.spieler;
      if (this.stern) {
        if (!F.sternSchritt(this.stern, dt)) {  // zu lange liegen geblieben
          this.stern = null;
          this.sternTimer = this.neueSternZeit();
        } else if (kreisTrifftRechteck(F.sternTrefferkreis(this.stern), F.spielerTrefferzone(sp))) {
          sp.sternZeit = C.stern.dauer;
          if (Spiel.hinweise) Spiel.hinweise.merke('stern');
          this.gibPunkte(C.punkte.sternGesammelt, this.stern.x, this.stern.y - 10);
          this.stern = null;
          this.sternTimer = this.neueSternZeit();
          if (Spiel.beiStern) Spiel.beiStern();
        }
        return;
      }
      this.sternTimer -= dt;
      if (this.sternTimer <= 0) this.stern = F.sternNeu(this.level);
    },

    /* Eiswaffel einsammeln -> die nächste erscheint woanders.
       Sind alle 3 da, wird das Sternenlicht frei und es gibt einen
       Zeit-Bonus (je schneller, desto mehr). */
    pruefeEis: function (dt) {
      const e = this.eis;
      if (!e) return;
      e.alter += dt;
      if (!kreisTrifftRechteck({ x: e.x, y: e.y, r: C.eis.radius }, F.spielerTrefferzone(this.spieler))) return;

      this.eisZahl += 1;
      if (Spiel.hinweise) Spiel.hinweise.merke('eis');   // Hinweis "Hol das Eis!" gelernt
      this.gibPunkte(C.punkte.eisWaffel, e.x, e.y - 12);
      if (Spiel.beiEis) Spiel.beiEis();
      if (this.eisZahl >= C.eis.anzahl) {
        this.eis = null;
        this.schalteZielFrei();
      } else {
        this.eis = this.neueEiswaffel();
      }
    },

    schalteZielFrei: function () {
      this.zielFrei = true;
      if (Spiel.hinweise) Spiel.hinweise.merke('schloss');
      const z = this.level.ziel;
      const zy = Spiel.traegerY(this.level.traeger[z.traeger], z.x) - 14;
      const p = C.punkte;
      const bonus = Math.max(0, p.eisBonusStart - Math.floor(this.zeit) * p.eisBonusProSekunde);
      if (bonus > 0) this.gibPunkte(bonus, z.x, zy - 22, 'Eis-Bonus +' + bonus);
      else this.zeigeText('Sternenlicht frei!', z.x, zy - 22);
      this.effekte.push({ x: z.x, y: zy, t: 0, gross: true });
      if (Spiel.beiZielFrei) Spiel.beiZielFrei();
    },

    pruefeTreffer: function () {
      const sp = this.spieler;
      const zone = F.spielerTrefferzone(sp);

      // Mit Stern-Kraft lösen sich berührte Wolken auf und geben Bonuspunkte
      if (sp.sternZeit > 0) {
        for (const w of this.wolken) {
          if (kreisTrifftRechteck(F.wolkeTrefferkreis(w), zone)) {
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
        if (kreisTrifftRechteck(F.wolkeTrefferkreis(w), zone)) { this.verliereLeben(); return; }
      }
      if (rechteckTrifftRechteck(F.bossTrefferzone(this.boss), zone)) this.verliereLeben();
    },

    /* Treffer: 1 Leben weg, Spiel friert für die Treffer-Animation ein.
       Danach geht es in update() mit Neustart oder Game Over weiter. */
    verliereLeben: function (grund) {
      this.trefferGrund = grund || 'treffer';
      this.leben = Math.max(0, this.leben - 1);
      // Sofort speichern, damit Hauptmenü/Neuladen die Leben nicht wieder auffüllt.
      // Letztes Leben weg -> Spielstand löschen (auch wenn das Menü vor "Game Over" geöffnet wird).
      if (this.leben > 0) this.speichereSpielstand(this.stufeIndex, this.punkteBeiStufenstart);
      else this.loescheSpielstand();
      this.zustand = 'getroffen';
      this.trefferTimer = C.treffer.animDauer;
      if (Spiel.beiTreffer) Spiel.beiTreffer();
    },

    /* Lilu beginnt wieder unten am Anfang der aktuellen Stufe.
       Alle Wolken verschwinden, Graf Gewitter macht kurz Pause. */
    neustartNachTreffer: function () {
      this.spieler = F.spielerNeu(this.level);
      this.spieler.schutz = C.spieler.schutzNachTreffer;
      this.wolken = [];
      F.bossPausiere(this.boss, C.treffer.bossPause);
      this.zustand = 'spielen';
    },

    pruefeZiel: function () {
      const sp = this.spieler, ziel = this.level.ziel;
      if (sp.zustand === 'boden' && sp.traeger === ziel.traeger && Math.abs(sp.x - ziel.x) < 14) {
        if (!this.zielFrei) {
          // Gesperrt: kurzer Hinweis, wie viele Eiswaffeln noch fehlen
          if (this.hinweisZeit <= 0) {
            const fehlen = C.eis.anzahl - this.eisZahl;
            this.zeigeText('Noch ' + fehlen + ' Eis sammeln!', ziel.x, sp.y - 34);
            this.hinweisZeit = 2;
          }
          return;
        }
        const p = C.punkte;
        // Bonus für jede übrige Sekunde des Countdowns
        this.letzteRestzeit = Math.floor(this.zeitRest);
        this.letzterBonus = this.letzteRestzeit * p.restSekunde;
        this.gibPunkte(p.stufeGeschafft + this.letzterBonus, sp.x, sp.y - 30);
        this.zustand = this.istLetzteStufe() ? 'gewonnen' : 'geschafft';
        // Geschafft: es geht an der nächsten Stufe weiter (mit allen Punkten bis jetzt).
        // Gewonnen: Spiel ist zu Ende, kein "Weiterspielen" mehr.
        if (this.zustand === 'geschafft') this.speichereSpielstand(this.stufeIndex + 1, this.punkte);
        else this.loescheSpielstand();
        if (Spiel.beiZiel) Spiel.beiZiel(this.zustand);
      }
    },

    gibPunkte: function (anzahl, x, y, text) {
      this.punkte += anzahl;
      this.zeigeText(text || '+' + anzahl, x, y);
    },

    zeigeText: function (text, x, y) {
      // Text nicht über den Rand hinausschieben
      this.texte.push({ text: text, x: Spiel.begrenze(x, 60, C.breite - 60), y: y, t: 0 });
    },

    aktualisiereTexte: function (dt) {
      for (const t of this.texte) { t.t += dt; t.y -= 22 * dt; }
      this.texte = this.texte.filter(function (t) { return t.t < 1.2; });
    },

    aktualisiereEffekte: function (dt) {
      for (const e of this.effekte) e.t += dt;
      this.effekte = this.effekte.filter(function (e) { return e.t < (e.gross || e.glitzer ? 0.9 : 0.5); });
    },
  };

  /* Das "aktive Spiel": Hauptschleife, Menüs, Anzeige und Musik fragen nur
     Spiel.spiel ab. Das ist dieses Einzelspiel oder das Koop-Spiel (koop-spiel.js). */
  Spiel.spiel = game;

  /** Wechselt das aktive Spiel (Spiel.game oder Spiel.koop). */
  Spiel.setzeAktivesSpiel = function (spiel) {
    Spiel.spiel = spiel;
    // Zwei Figuren (Koop oder Endlos zu zweit)? Dann gelten die Koop-Tasten (WASD + PLÖÄ ...)
    const koop = spiel !== game && spiel.zuZweit !== false;
    const endlos = spiel.modus === 'endlos';
    if (Spiel.koopEingabe) Spiel.koopEingabe.aktiv = koop;
    document.body.classList.toggle('koop', koop && !endlos);  // zeigt am Handy den Aktions-Knopf
    document.body.classList.toggle('endlos', endlos);         // Endlos: Anzeige ohne Zeit und Stufe
    document.body.classList.toggle('story', spiel.modus === 'story');   // Story: ohne Zeit, Stufe und Punkte
  };
})();
