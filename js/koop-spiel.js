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
    // Summe der Herzen beider (z. B. für das Aufblinken der Anzeige); einzeln: herzReihen()
    get leben() { return z ? z.leben[0] + z.leben[1] : K.leben * 2; },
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
      z = Spiel.Koop.neu(stufe, punkte, leben, Spiel.speicher.koopFarben(), Spiel.accessoires.koopWahl());
      verarbeiteEreignisse();
    },

    starteStufe: function (index) {
      if (!z) return;
      z = Spiel.Koop.neu(index, z.punkte, z.leben, z.farben, z.accessoires);
      verarbeiteEreignisse();
    },

    stufeNeuStarten: function () {
      if (!z) return;
      const erklaert = z.erklaert;
      z = Spiel.Koop.neu(z.stufeIndex, z.punkteBeiStufenstart, z.leben, z.farben, z.accessoires);
      if (erklaert === z.stufeIndex) { z.einblendung = null; z.erklaert = erklaert; }   // schon erklärt
      verarbeiteEreignisse();
    },

    update: function (dt) {
      const ein = Spiel.koopEingabe;
      // Tippen aufs Spielfeld zählt nur in der Erklärung (wie Springen der eigenen Figur)
      const tippen = Spiel.eingabe._bestaetigen && !!(z && z.einblendung);
      Spiel.eingabe._bestaetigen = false;
      // Online-Gast: rechnet nicht selbst, schickt nur seine Eingabe an den Host
      if (this.netzRolle === 'gast') {
        const e = ein.lokal();
        if (tippen) e.springen = true;
        Spiel.online.gastEingabe(e);
        return;
      }
      if (!z) return;
      // Online-Host: eigene Figur vom eigenen Gerät, Blubb kommt übers Netz
      const eingaben = this.netzRolle === 'host' ? [ein.lokal(), Spiel.online.nimmGastEingabe()]
                                                 : [ein.hole(0), ein.hole(1)];
      if (tippen) eingaben[0].springen = true;
      Spiel.Koop.schritt(z, eingaben, dt);
      verarbeiteEreignisse();
      this.rechenZeit = performance.now();   // wann zuletzt gerechnet wurde (bekommt der Gast mit dem Zustand)
    },
    rechenZeit: 0,

    zeichne: function (ctx) {
      if (!z) return;
      Spiel.koopZeichne(ctx, this.netzRolle === 'gast' ? geglaettet() : z);
    },

    /* ---------- Online ----------
       netzRolle: null = beide an diesem Gerät, 'host' = dieses Gerät rechnet,
       'gast' = dieses Gerät zeigt nur an, was der Host schickt. */
    netzRolle: null,

    /** Host: Ereignisse (für Sounds beim Gast) seit dem letzten Abholen. */
    nimmGastEreignisse: function () { const l = fuerGast; fuerGast = []; return l; },

    /** Gast: Das Spiel beginnt – der Zustand kommt gleich vom Host. */
    beginneGast: function (test) {
      Spiel.setzeAktivesSpiel(koop);
      this.aktiv = true;
      this.geschummelt = !!test;
      this.rekordVorher = Spiel.speicher.highscore('koop');
      z = null;
      puffer = [];
      versatz = null;
    },

    /** Gast: Ein neuer Zustand vom Host ist da (+ was seitdem passiert ist). */
    empfange: function (neu, ereignisse, hostZeit) {
      z = neu;
      const jetzt = performance.now();
      const t = typeof hostZeit === 'number' ? hostZeit : jetzt;
      // Versatz zwischen Host-Uhr und unserer Uhr: der kleinste gemessene Wert (= schnellstes Paket),
      // wandert langsam mit, falls die Verbindung dauerhaft langsamer wird
      const letzter = puffer[puffer.length - 1];
      if (letzter && t <= letzter.t) {
        // Host hat seitdem nicht gerechnet (z. B. Menü offen): nur den Inhalt auffrischen
        letzter.z = neu;
      } else {
        const ab = jetzt - t;
        if (versatz === null || ab < versatz) versatz = ab;
        else versatz += (ab - versatz) * 0.02;
        puffer.push({ t: t, z: neu });
      }
      if (puffer.length > 6) puffer.shift();
      verarbeite(ereignisse);
    },

    /** Herzen oben: jeder Spieler hat seine eigene Reihe in seiner Farbe. */
    herzReihen: function () {
      const leben = z ? z.leben : [K.leben, K.leben];
      const farben = z ? z.farben : Spiel.speicher.koopFarben();
      return [0, 1].map(function (nr) {
        return { leben: leben[nr], max: K.leben, farbe: Spiel.farbwahl.palette(farben[nr]).ui, name: K.spieler[nr].name };
      });
    },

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
      const aktiv = z.spieler.filter(function (sp) { return sp.getroffen <= 0 && !sp.geist; });
      const liste = aktiv.length ? aktiv : z.spieler;
      return liste.reduce(function (s, sp) { return s + sp.y; }, 0) / liste.length;
    },
  };

  /* ---------- Speichern (wie im Einzelspiel) ----------
     Gespeichert wird die Stufe, die Herzen beider ([Lilu, Blubb]) und die Punkte zu
     Beginn der Stufe. Nicht bei Debug-Sprüngen (geschummelt). */
  function darfSpeichern() { return koop.aktiv && !koop.geschummelt; }
  function speichere(stufe, punkte) {
    if (darfSpeichern()) Spiel.speicher.setzeSpielstand('koop', { stufe: stufe, leben: z.leben.slice(), punkte: punkte });
  }
  function loesche() { if (darfSpeichern()) Spiel.speicher.loescheSpielstand('koop'); }

  /* ---------- Online-Gast: Bewegungen glätten ----------
     Der Host schickt etwa 20 Zustände pro Sekunde. Würden wir immer nur den
     neuesten zeigen, würden die Figuren ruckeln. Deshalb zeigen wir das Bild
     etwas verzögert (VERZOEGERUNG) und rechnen zwischen den zwei passenden
     Zuständen weich hin und her (überblenden). */
  const VERZOEGERUNG = 100;   // ms
  let puffer = [];            // die letzten Zustände: { t: Uhrzeit beim Host, z }
  let versatz = null;         // ms: so viel geht unsere Uhr gegenüber der Host-Uhr vor (inkl. Übertragungszeit)
  let fuerGast = [];          // Host: Ereignisse, die noch zum Gast müssen

  function geglaettet() {
    if (puffer.length < 2) return z;
    const t = performance.now() - versatz - VERZOEGERUNG;   // diesen Moment (Host-Uhr) zeigen wir
    let i = puffer.length - 2;
    while (i > 0 && puffer[i].t > t) i--;
    const a = puffer[i], b = puffer[i + 1];
    if (t <= a.t) return a.z;
    const anteil = Math.min(1, (t - a.t) / Math.max(1, b.t - a.t));
    return mische(a.z, b.z, anteil);
  }

  function mische(a, b, f) {
    // Neue Stufe oder neu gestartet: nicht überblenden
    if (a.layout !== b.layout || a.stufeIndex !== b.stufeIndex || b.animZeit < a.animZeit) return b;
    const L = function (x, y) { return x + (y - x) * f; };
    // Nur kleine Bewegungen überblenden (große Sprünge = z. B. Neustart unten -> direkt hinsetzen)
    const pos = function (alt, neu) {
      if (!alt || !neu || Math.abs(alt.x - neu.x) > 40 || Math.abs(alt.y - neu.y) > 40) return neu;
      return Object.assign({}, neu, { x: L(alt.x, neu.x), y: L(alt.y, neu.y) });
    };
    const nachId = function (alt, neu) {
      if (!alt || !neu) return neu;
      const karte = {};
      alt.forEach(function (o) { karte[o.id] = o; });
      return neu.map(function (o) { return pos(karte[o.id], o); });
    };
    const nachNummer = function (alt, neu) {
      if (!alt || !neu || alt.length !== neu.length) return neu;
      return neu.map(function (o, i) { return pos(alt[i], o); });
    };
    const r = Object.assign({}, b);
    r.animZeit = L(a.animZeit, b.animZeit);
    r.spieler = nachNummer(a.spieler, b.spieler);
    r.wolken = nachId(a.wolken, b.wolken);
    r.gegenstaende = nachId(a.gegenstaende, b.gegenstaende);
    r.blasen = nachNummer(a.blasen, b.blasen);
    r.wuerfe = nachNummer(a.wuerfe, b.wuerfe);
    if (a.boss && b.boss && typeof b.boss.x === 'number') r.boss = pos(a.boss, b.boss);
    return r;
  }

  /* ---------- Was die Logik gemeldet hat: Sound + Speichern ---------- */
  function verarbeiteEreignisse() {
    const liste = z.ereignisse;
    z.ereignisse = [];
    if (koop.netzRolle === 'host') {
      fuerGast = fuerGast.concat(liste);
      if (fuerGast.length > 200) fuerGast = fuerGast.slice(-200);
    }
    verarbeite(liste);
  }

  function verarbeite(liste) {
    const s = Spiel.sound;
    liste.forEach(function (e) {
      switch (e.typ) {
        case 'stufeBeginnt': speichere(z.stufeIndex, z.punkteBeiStufenstart); break;
        case 'lebenVerloren':
          if (z.leben[0] + z.leben[1] > 0) speichere(z.stufeIndex, z.punkteBeiStufenstart); else loesche();
          break;
        case 'geist': s.blase(); break;
        case 'gerettet': s.uebergabe(); speichere(z.stufeIndex, z.punkteBeiStufenstart); break;
        case 'geschafft': speichere(z.stufeIndex + 1, z.punkte); s.geschafft(); break;
        case 'gewonnen': loesche(); s.gewonnen(); break;
        case 'gameover': loesche(); s.gameOver(); break;
        case 'sprung': s.sprung(); break;
        case 'wolkeUebersprungen': s.wolkeUebersprungen(); break;
        case 'eis': s.eis(); if (Spiel.hinweise) Spiel.hinweise.merke('koopEis'); break;
        case 'eisErscheint': s.eisErscheint(); break;
        case 'zielFrei': s.zielFrei(); if (Spiel.hinweise && z && z.ziel === 'eis') Spiel.hinweise.merke('koopSchloss'); break;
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
        case 'hebelEingerastet': s.hebelEingerastet(); if (Spiel.hinweise && z && z.hebelFertig) Spiel.hinweise.merke('hebel'); break;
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
