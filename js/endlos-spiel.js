/* =========================================================
   endlos-spiel.js – Verbindungsstück für den Endlos-Modus.
     - holt die Eingaben (allein: Spiel.eingabe, zu zweit: koop-eingabe.js)
     - ruft die reine Logik auf (endlos-logik.js)
     - spielt die gemeldeten Sounds
     - liefert Anzeige-Werte und zeichnet (endlos-draw.js)
   Gleiche Schnittstelle wie Spiel.game und Spiel.koop, damit
   Hauptschleife, Menüs und Musik damit umgehen können.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const E = C.endlos;
  let z = null;               // der Zustand (siehe endlos-logik.js)
  let anzahl = 1;             // 1 = allein, 2 = zu zweit
  let startMeter = 0;         // nur zum Testen ("?test=endlos-500")
  let testEreignis = null;    // nur zum Testen ("?test=endlos-500-gewitter")

  const endlos = Spiel.endlos = {
    modus: 'endlos',
    aktiv: false,
    geschummelt: false,
    rekordVorher: { punkte: 0, hoehe: 0 },
    maxLeben: E.herzen,

    get zuZweit() { return anzahl === 2; },
    /** Für die Rekorde: 'einzel' oder 'koop' (zu zweit, auch online). */
    get art() { return anzahl === 2 ? 'koop' : 'einzel'; },
    get zustand() { return z ? z.zustand : 'spielen'; },
    get punkte() { return z ? z.punkte : 0; },
    // Summe der Herzen aller Spieler (fürs Aufblinken der Anzeige); einzeln: herzReihen()
    get leben() { return z ? z.leben.reduce(function (a, b) { return a + b; }, 0) : E.herzen * anzahl; },
    get hoehe() { return z ? z.hoehe : 0; },
    // Musik: alle 100 m eine "Stufe" schneller, aber nur bis maxStufen (siehe audio.js)
    get stufeIndex() { return z ? Math.min(z.meilenstein, E.musik.maxStufen) : 0; },
    get zeitRest() { return 999; },          // kein Countdown im Endlos-Modus
    get zeit() { return z ? z.zeit : 0; },
    get letzterBonus() { return 0; },
    get letzteRestzeit() { return 0; },
    get level() { return z ? z.level : null; },
    get daten() { return z; },
    get animZeit() { return z ? z.animZeit : 0; },

    modusDaten: function () { return E; },
    istLetzteStufe: function () { return false; },

    /** Neues Endlos-Spiel. zahl = 1 (allein) oder 2 (zu zweit), test = nichts speichern.
        Nur zum Testen: meter = Starthöhe, ereignis = 'gewitter' / 'dunkel' kommt sofort. */
    beginne: function (zahl, test, meter, ereignis) {
      anzahl = zahl === 2 ? 2 : 1;
      startMeter = meter || 0;
      testEreignis = ereignis || null;
      Spiel.setzeAktivesSpiel(endlos);
      this.aktiv = true;
      this.geschummelt = !!test || startMeter > 0;
      this.rekordVorher = Spiel.speicher.endlosRekord(this.art);
      const farben = anzahl === 2 ? Spiel.speicher.koopFarben() : [Spiel.speicher.farbe()];
      const acc = anzahl === 2 ? Spiel.accessoires.koopWahl() : [Spiel.speicher.accessoire()];
      z = Spiel.Endlos.neu(anzahl, farben, startMeter, acc, testEreignis);
      verarbeiteEreignisse();
    },

    neuesSpiel: function () { this.beginne(anzahl, this.geschummelt, startMeter, testEreignis); },
    starteStufe: function () { this.neuesSpiel(); },
    stufeNeuStarten: function () { this.neuesSpiel(); },

    update: function (dt) {
      Spiel.eingabe._bestaetigen = false;   // Tippen aufs Spielfeld hat im Spiel keine Bedeutung
      // Online-Gast: rechnet nicht selbst, schickt nur seine Eingabe an den Host
      if (this.netzRolle === 'gast') { Spiel.online.gastEingabe(Spiel.koopEingabe.lokal()); return; }
      if (!z) return;
      let eingaben;
      if (anzahl === 1) {
        const ein = Spiel.eingabe;
        eingaben = [{ links: ein.links, rechts: ein.rechts, hoch: ein.hoch, runter: ein.runter, springen: ein.nimmSprung() }];
      } else if (this.netzRolle === 'host') {
        eingaben = [Spiel.koopEingabe.lokal(), Spiel.online.nimmGastEingabe()];
      } else {
        eingaben = [Spiel.koopEingabe.hole(0), Spiel.koopEingabe.hole(1)];
      }
      Spiel.Endlos.schritt(z, eingaben, dt);
      verarbeiteEreignisse();
      this.rechenZeit = performance.now();
    },
    rechenZeit: 0,

    /** Was gerade gezeichnet wird (beim Online-Gast: geglättet). */
    anzeige: function () { return this.netzRolle === 'gast' ? geglaettet() : z; },

    zeichne: function (ctx) {
      const d = this.anzeige();
      if (d) Spiel.endlosZeichne(ctx, d);
    },

    /** Oberkante des Bildes in der Welt (für die Kamera in main.js). */
    kameraBasis: function () { const d = this.anzeige(); return d ? d.kameraY : 0; },

    /** Kamera am Handy (wenn nicht das ganze Bild auf den Schirm passt): Mitte der Figuren. */
    kameraZielY: function () {
      const d = this.anzeige();
      if (!d) return C.hoehe;
      const liste = d.spieler.filter(function (sp) { return !sp.blase && !sp.geist; });
      const l = liste.length ? liste : d.spieler;
      return l.reduce(function (s, sp) { return s + sp.y; }, 0) / l.length;
    },

    /** Herzen oben: eine Reihe pro Spieler in seiner Farbe. */
    herzReihen: function () {
      const farben = z ? z.farben : (anzahl === 2 ? Spiel.speicher.koopFarben() : [Spiel.speicher.farbe()]);
      const reihen = [];
      for (let nr = 0; nr < anzahl; nr++) {
        reihen.push({
          leben: z && typeof z.leben[nr] === 'number' ? z.leben[nr] : E.herzen,
          max: E.herzen,
          farbe: Spiel.farbwahl.palette(farben[nr]).ui,
          name: anzahl === 2 ? C.koop.spieler[nr].name : '',
        });
      }
      return reihen;
    },
    hudAufgabe: function () {
      return { name: 'Höhe', wert: (z ? z.hoehe : 0) + ' m', komplett: false };
    },

    /* ---------- Online (wie im Koop, siehe koop-spiel.js) ---------- */
    netzRolle: null,
    nimmGastEreignisse: function () { const l = fuerGast; fuerGast = []; return l; },
    beginneGast: function (test) {
      anzahl = 2;
      startMeter = 0;
      Spiel.setzeAktivesSpiel(endlos);
      this.aktiv = true;
      this.geschummelt = !!test;
      this.rekordVorher = Spiel.speicher.endlosRekord('koop');
      z = null;
      puffer = [];
      versatz = null;
    },
    empfange: function (neu, ereignisse, hostZeit) {
      z = neu;
      const jetzt = performance.now();
      const t = typeof hostZeit === 'number' ? hostZeit : jetzt;
      const letzter = puffer[puffer.length - 1];
      if (letzter && t <= letzter.t) letzter.z = neu;
      else {
        const ab = jetzt - t;
        if (versatz === null || ab < versatz) versatz = ab;
        else versatz += (ab - versatz) * 0.02;
        puffer.push({ t: t, z: neu });
      }
      if (puffer.length > 6) puffer.shift();
      verarbeite(ereignisse);
    },
  };

  /* ---------- Online-Gast: Bewegungen glätten (wie in koop-spiel.js) ---------- */
  const VERZOEGERUNG = 100;
  let puffer = [];
  let versatz = null;
  let fuerGast = [];

  function geglaettet() {
    if (puffer.length < 2) return z;
    const t = performance.now() - versatz - VERZOEGERUNG;
    let i = puffer.length - 2;
    while (i > 0 && puffer[i].t > t) i--;
    const a = puffer[i], b = puffer[i + 1];
    if (t <= a.t) return a.z;
    return mische(a.z, b.z, Math.min(1, (t - a.t) / Math.max(1, b.t - a.t)));
  }

  function mische(a, b, f) {
    if (b.animZeit < a.animZeit) return b;       // neu gestartet
    const L = function (x, y) { return x + (y - x) * f; };
    const pos = function (alt, neu) {
      if (!alt || !neu || Math.abs(alt.x - neu.x) > 40 || Math.abs(alt.y - neu.y) > 40) return neu;
      return Object.assign({}, neu, { x: L(alt.x, neu.x), y: L(alt.y, neu.y) });
    };
    const r = Object.assign({}, b);
    r.animZeit = L(a.animZeit, b.animZeit);
    r.kameraY = L(a.kameraY, b.kameraY);
    r.spieler = b.spieler.map(function (sp, i) { return pos(a.spieler[i], sp); });
    const karte = {};
    a.wolken.forEach(function (w) { karte[w.id] = w; });
    r.wolken = b.wolken.map(function (w) { return pos(karte[w.id], w); });
    return r;
  }

  /* ---------- Was die Logik gemeldet hat: Sounds ---------- */
  function verarbeiteEreignisse() {
    const liste = z.ereignisse;
    z.ereignisse = [];
    if (endlos.netzRolle === 'host') {
      fuerGast = fuerGast.concat(liste);
      if (fuerGast.length > 200) fuerGast = fuerGast.slice(-200);
    }
    verarbeite(liste);
  }

  function verarbeite(liste) {
    const s = Spiel.sound;
    liste.forEach(function (e) {
      switch (e.typ) {
        case 'sprung': s.sprung(); break;
        case 'treffer': s.treffer(); break;
        case 'wolkeUebersprungen': s.wolkeUebersprungen(); break;
        case 'wolkeAufgeloest': s.wolkeAufgeloest(); break;
        case 'eis': s.eis(); break;
        case 'eisErscheint': s.eisErscheint(); break;
        case 'stern': s.stern(); break;
        case 'herz': s.zielFrei(); break;
        case 'meilenstein': s.meilenstein(); break;
        case 'blase': s.blase(); break;
        case 'gerettet': s.uebergabe(); break;
        case 'geist': s.blase(); break;
        case 'gewitterKommt': s.bossWuetend(); break;
        case 'lichtGehtAus': s.grummeln(); break;
        case 'lichtAus': s.hebelZurueck(); break;
        case 'lichtAn': s.zielFrei(); break;
        case 'gewitterWeg': s.bossZerplatzt(); break;
        case 'blitzWarnung': s.blitzWarnung(); break;
        case 'blitz': s.blitz(); break;
        case 'wackeln': s.hebelTick(); break;
        case 'abgebrochen': s.hebelZurueck(); break;
        case 'bruecke': s.hebelEingerastet(); break;
        case 'gameover': s.gameOver(); break;
      }
      if (Spiel.beiEndlosEreignis) Spiel.beiEndlosEreignis(e, endlos);
    });
  }
})();
