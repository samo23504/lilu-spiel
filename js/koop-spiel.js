/* =========================================================
   koop-spiel.js – Verbindungsstück für den Koop-Modus.
     - holt die Eingaben beider Spieler (koop-eingabe.js)
     - ruft die reine Logik auf (koop-logik.js)
     - spielt die gemeldeten Sounds, speichert Spielstand und Rekord
     - liefert Anzeige-Werte und zeichnet (koop-draw.js)
   Es hat dieselbe Schnittstelle wie Spiel.game (Einzelspiel), damit
   Hauptschleife, Menüs und Musik mit beiden Spielen umgehen können.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const K = C.koop;
  let z = null;            // der Koop-Zustand (reine Daten, siehe koop-logik.js)
  const BOSS_DATEN = Object.assign({}, K, { musik: K.boss.musik });

  const koop = Spiel.koop = {
    modus: 'koop',
    aktiv: false,
    geschummelt: false,
    rekordVorher: 0,
    maxLeben: K.leben,

    // Werte für Menüs, Anzeige und Musik (direkt aus dem Zustand)
    get zustand() { return z ? z.zustand : 'spielen'; },
    get punkte() { return z ? z.punkte : 0; },
    get leben() { return z ? z.leben : K.leben; },
    get stufeIndex() { return z ? z.stufeIndex : 0; },
    get zeitRest() { return z ? z.zeitRest : C.zeitLimit; },
    get zeit() { return z ? z.zeit : 0; },
    get letzterBonus() { return z ? z.letzterBonus : 0; },
    get letzteRestzeit() { return z ? z.letzteRestzeit : 0; },
    get level() { return z ? Spiel.Koop.level(z) : null; },
    get daten() { return z; },             // der rohe Zustand (zum Testen und später fürs Netz)

    // Im Bosskampf: dieselben Daten, aber mit düsterer Boss-Musik
    modusDaten: function () { return z && z.ziel === 'boss' ? BOSS_DATEN : K; },
    istLetzteStufe: function () { return z && z.stufeIndex === K.stufen.length - 1; },

    neuesSpiel: function () { this.beginneSpiel(0, K.leben, 0); },
    fortsetzen: function (modus, stand) { this.beginneSpiel(stand.stufe, stand.leben, stand.punkte); },

    // test = true: Sprung aus dem Test-Menü -> nichts speichern, kein Rekord
    beginneSpiel: function (stufe, leben, punkte, test) {
      Spiel.setzeAktivesSpiel(koop);
      this.aktiv = true;
      this.geschummelt = !!test;
      this.rekordVorher = Spiel.speicher.highscore('koop');
      z = Spiel.Koop.neu(stufe, punkte, leben, Spiel.speicher.koopFarben());
      verarbeiteEreignisse();
    },

    starteStufe: function (index) {
      if (!z) return;
      z = Spiel.Koop.neu(index, z.punkte, z.leben, z.farben);
      verarbeiteEreignisse();
    },

    stufeNeuStarten: function () {
      if (!z) return;
      z = Spiel.Koop.neu(z.stufeIndex, z.punkteBeiStufenstart, z.leben, z.farben);
      verarbeiteEreignisse();
    },

    update: function (dt) {
      if (!z) return;
      const ein = Spiel.koopEingabe;
      Spiel.eingabe._bestaetigen = false;   // Tippen aufs Spielfeld hat im Spiel keine Bedeutung
      Spiel.Koop.schritt(z, [ein.hole(0), ein.hole(1)], dt);
      verarbeiteEreignisse();
    },

    zeichne: function (ctx) { if (z) Spiel.koopZeichne(ctx, z); },

    /** Farbe der Herzen oben: EINE gemeinsame Farbe – es ist ja ein gemeinsamer Vorrat. */
    hudFarben: function () { return [K.herzFarbe]; },

    /** Anzeige-Feld für die Aufgabe der Stufe (Hebel oder Eiswaffeln). */
    hudAufgabe: function () {
      if (!z) return { name: 'Eis', wert: '–', komplett: false };
      if (z.ziel === 'hebel') {
        const um = z.hebel.filter(function (h) { return h.umgelegt; }).length;
        return { name: 'Hebel', wert: um + '/' + z.hebel.length, komplett: z.hebelFertig };
      }
      if (z.ziel === 'topf') {
        const t = z.topf, T = K.topf;
        if (t.fertig) return { name: 'Suppe', wert: 'fertig', komplett: true };
        if (t.nudeln < T.nudeln) return { name: 'Nudeln', wert: t.nudeln + '/' + T.nudeln, komplett: false };
        if (!t.stab) return { name: 'Rührstab', wert: 'holen', komplett: false };
        return { name: 'Suppe', wert: Math.floor(t.fortschritt * 100) + ' %', komplett: false };
      }
      if (z.ziel === 'boss') {
        return { name: 'Graf', wert: z.boss.treffer + '/' + K.boss.treffer, komplett: z.boss.treffer >= K.boss.treffer };
      }
      return { name: 'Eis', wert: z.eisZahl + '/' + C.eis.anzahl, komplett: z.zielFrei };
    },

    /** Die Kamera (Handy) folgt der Mitte zwischen beiden Figuren. */
    kameraZielY: function () {
      if (!z) return C.hoehe;
      const aktiv = z.spieler.filter(function (sp) { return sp.getroffen <= 0; });
      const liste = aktiv.length ? aktiv : z.spieler;
      return liste.reduce(function (s, sp) { return s + sp.y; }, 0) / liste.length;
    },
  };

  /* ---------- Speichern (wie im Einzelspiel) ----------
     Gespeichert wird die Stufe, die aktuellen Leben und die Punkte zu
     Beginn der Stufe. Nicht bei Debug-Sprüngen (geschummelt). */
  function darfSpeichern() { return koop.aktiv && !koop.geschummelt; }
  function speichere(stufe, punkte) {
    if (darfSpeichern()) Spiel.speicher.setzeSpielstand('koop', { stufe: stufe, leben: z.leben, punkte: punkte });
  }
  function loesche() { if (darfSpeichern()) Spiel.speicher.loescheSpielstand('koop'); }

  /* ---------- Was die Logik gemeldet hat: Sound + Speichern ---------- */
  function verarbeiteEreignisse() {
    const s = Spiel.sound;
    const liste = z.ereignisse;
    z.ereignisse = [];
    liste.forEach(function (e) {
      switch (e.typ) {
        case 'stufeBeginnt': speichere(z.stufeIndex, z.punkteBeiStufenstart); break;
        case 'lebenVerloren':
          if (z.leben > 0) speichere(z.stufeIndex, z.punkteBeiStufenstart); else loesche();
          break;
        case 'geschafft': speichere(z.stufeIndex + 1, z.punkte); s.geschafft(); break;
        case 'gewonnen': loesche(); s.gewonnen(); break;
        case 'gameover': loesche(); s.gameOver(); break;
        case 'sprung': s.sprung(); break;
        case 'wolkeUebersprungen': s.wolkeUebersprungen(); break;
        case 'eis': s.eis(); break;
        case 'eisErscheint': s.eisErscheint(); break;
        case 'zielFrei': s.zielFrei(); break;
        case 'treffer': s.treffer(); break;
        case 'grummeln': s.grummeln(); break;
        case 'aufheben': s.aufheben(); break;
        case 'ablegen': s.ablegen(); break;
        case 'uebergabe': s.uebergabe(); break;
        case 'gegenstandFaellt': s.ablegen(); break;
        case 'gegenstandVerloren': s.wolkeAufgeloest(); break;
        case 'hebel': s.hebel(); break;
        case 'hebelTick': s.hebelTick(); break;
        case 'hebelZurueck': s.hebelZurueck(); break;
        case 'hebelEingerastet': s.hebelEingerastet(); break;
        case 'platsch': s.platsch(); break;
        case 'stabEingesetzt': s.ablegen(); break;
        case 'ruehrenStart': case 'ruehren': s.blubbern(); break;
        case 'blase': s.blase(); break;
        case 'blasePlatzt': s.blasePlatzt(); break;
        case 'ruehrerGetroffen': s.ruehrerGetroffen(); break;
        case 'suppeFertig': s.suppeFertig(); break;
        case 'eisWurf': s.eisWurf(); break;
        case 'bossTreffer': s.bossTreffer(); break;
        case 'bossWuetend': s.bossWuetend(); break;
        case 'bossZerplatzt': s.bossZerplatzt(); break;
        case 'blitzWarnung': s.blitzWarnung(); break;
        case 'blitz': s.blitz(); break;
      }
    });
  }
})();
