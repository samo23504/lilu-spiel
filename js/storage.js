/* =========================================================
   storage.js – Speichert Spielstände, Highscores und Einstellungen
   im Browser (localStorage). Mittel und Schwer haben jeweils
   einen eigenen Spielstand und einen eigenen Highscore –
   ebenso der Koop-Modus "Zu zweit" (koop).

   WICHTIG: Speichern darf das Spiel nie abstürzen lassen.
   Jeder Zugriff steckt deshalb in try/catch. Klappt etwas nicht
   (z. B. privater Modus, Speicher voll, kaputte Daten), läuft das
   Spiel einfach mit Standardwerten weiter.
   ========================================================= */

(function () {
  'use strict';

  const SCHLUESSEL = 'lilu-sternenlicht-v1';

  function proModus(wert) {
    const o = {};
    Spiel.SPEICHER_MODI.forEach(function (m) { o[m] = wert; });
    return o;
  }

  function standard() {
    return {
      // Laufendes Spiel pro Modus zum Weiterspielen, oder null (kein Spiel / nach Game Over)
      //   stufe  = Stufe, an deren Anfang es weitergeht (0 = Stufe 1)
      //   leben  = aktuelle Leben (Koop: Liste [Lilu, Blubb] – jeder hat eigene Herzen)
      //   punkte = Punkte zu Beginn dieser Stufe
      //   zeit   = wann zuletzt gespeichert (für "zuletzt gespielt")
      spielstaende: proModus(null),
      highscores: proModus(0),
      // Endlos-Modus: bester Punktestand und größte Höhe (Meter), allein und zu zweit
      endlos: { einzel: { punkte: 0, hoehe: 0 }, koop: { punkte: 0, hoehe: 0 } },
      einstellungen: {
        musikLautstaerke: 0.6, // 0..1
        effektLautstaerke: 0.8,
        musikAn: true,
        hinweise: true,        // Hinweise im Spiel (hüpfender Pfeil "Hol das Eis!" usw., siehe erklaerung.js)
      },
      // Welche Hinweise schon "gelernt" sind (z. B. { eis: true }) – die kommen nicht wieder
      hinweiseGesehen: {},
      // Eigene Koop-Tastenbelegung (siehe tastenbelegung.js) oder null = Standard aus config.js
      tasten: null,
      // Farben der Axolotl (siehe farbwahl.js): Einzelspiel und die zwei Koop-Figuren
      farben: { einzel: Spiel.farbwahl.EINZEL_STANDARD, koop: Spiel.farbwahl.koopStandard() },
      // Accessoires (siehe config.js): welche freigeschaltet sind und wer welches trägt (null = keins)
      accessoires: { frei: [], einzel: null, koop: [null, null] },
      // Story-Modus "Die Sternenlicht-Splitter" (siehe story-spiel.js) oder null = noch nicht begonnen
      story: null,
    };
  }

  function accessoireGibtEs(id) {
    return Spiel.CONFIG.accessoires.some(function (a) { return a.id === id; });
  }

  /** Grobe Form-Prüfung der Tastenbelegung (die genaue Prüfung macht tastenbelegung.js). */
  function bereinigeTasten(t) {
    if (!Array.isArray(t)) return null;
    const ok = t.every(function (b) {
      return b && typeof b === 'object' && Object.keys(b).every(function (a) {
        const x = b[a];
        return x && typeof x.code === 'string' && typeof x.zeichen === 'string' && typeof x.taste === 'string' &&
               x.code.length < 40 && x.zeichen.length < 20 && x.taste.length < 5;
      });
    });
    return ok ? t : null;
  }

  // Prüft eine Zahl; bei Unsinn wird der Standardwert genommen
  function zahl(wert, min, max, std) {
    return (typeof wert === 'number' && isFinite(wert)) ? Math.max(min, Math.min(max, wert)) : std;
  }

  /** Prüft einen gespeicherten Spielstand; ungültig -> null (dann kein "Weiterspielen"). */
  function bereinigeSpielstand(st, modus) {
    if (!st || typeof st !== 'object') return null;
    const maxStufe = Spiel.modusDaten(modus).stufen.length - 1;
    let leben;
    if (modus === 'koop') {
      // Koop: jeder Spieler hat eigene Herzen [Lilu, Blubb].
      // Alte Spielstände hatten EINE gemeinsame Zahl -> jeder bekommt so viele.
      const max = Spiel.CONFIG.koop.leben;
      const roh = Array.isArray(st.leben) ? st.leben : [st.leben, st.leben];
      leben = [0, 1].map(function (i) { return Math.floor(zahl(roh[i], 0, max, 0)); });
      if (leben[0] + leben[1] < 1) return null;   // beide ohne Herzen: nichts weiterzuspielen
    } else {
      leben = Math.floor(zahl(st.leben, 0, Spiel.CONFIG.spieler.startLeben, 0));
      if (leben < 1) return null;           // ohne Leben gibt es nichts weiterzuspielen
    }
    return {
      stufe: Math.floor(zahl(st.stufe, 0, maxStufe, 0)),
      leben: leben,
      punkte: Math.floor(zahl(st.punkte, 0, 1e9, 0)),
      zeit: zahl(st.zeit, 0, 1e15, 0),     // wann zuletzt gespeichert (Millisekunden seit 1970; 0 = unbekannt)
    };
  }

  /** Macht aus beliebigen (evtl. kaputten) Daten einen gültigen Speicherinhalt. */
  function bereinige(roh) {
    const s = standard();
    if (!roh || typeof roh !== 'object') return s;
    const staende = (roh.spielstaende && typeof roh.spielstaende === 'object') ? roh.spielstaende : {};
    const scores = (roh.highscores && typeof roh.highscores === 'object') ? roh.highscores : {};
    Spiel.SPEICHER_MODI.forEach(function (m) {
      s.spielstaende[m] = bereinigeSpielstand(staende[m], m);
      s.highscores[m] = Math.floor(zahl(scores[m], 0, 1e9, 0));
    });
    // Alte Speicherdaten (vor den zwei Modi) gehören zu "Mittel"
    if (roh.spielstand !== undefined && !s.spielstaende.mittel) s.spielstaende.mittel = bereinigeSpielstand(roh.spielstand, 'mittel');
    if (roh.highscore !== undefined) s.highscores.mittel = Math.max(s.highscores.mittel, Math.floor(zahl(roh.highscore, 0, 1e9, 0)));

    const e = roh.einstellungen;
    if (e && typeof e === 'object') {
      s.einstellungen.musikLautstaerke = zahl(e.musikLautstaerke, 0, 1, s.einstellungen.musikLautstaerke);
      s.einstellungen.effektLautstaerke = zahl(e.effektLautstaerke, 0, 1, s.einstellungen.effektLautstaerke);
      if (typeof e.musikAn === 'boolean') s.einstellungen.musikAn = e.musikAn;
      if (typeof e.hinweise === 'boolean') s.einstellungen.hinweise = e.hinweise;
    }
    const hg = (roh.hinweiseGesehen && typeof roh.hinweiseGesehen === 'object') ? roh.hinweiseGesehen : {};
    Object.keys(hg).forEach(function (id) { if (/^[a-z]{1,20}$/.test(id) && hg[id] === true) s.hinweiseGesehen[id] = true; });
    const en = (roh.endlos && typeof roh.endlos === 'object') ? roh.endlos : {};
    ['einzel', 'koop'].forEach(function (art) {
      const r = (en[art] && typeof en[art] === 'object') ? en[art] : {};
      s.endlos[art] = { punkte: Math.floor(zahl(r.punkte, 0, 1e9, 0)), hoehe: Math.floor(zahl(r.hoehe, 0, 1e7, 0)) };
    });
    s.tasten = bereinigeTasten(roh.tasten);
    const f = (roh.farben && typeof roh.farben === 'object') ? roh.farben : {};
    if (Spiel.farbwahl.gueltig(f.einzel)) s.farben.einzel = f.einzel;
    s.farben.koop = Spiel.farbwahl.bereinige(f.koop, Spiel.CONFIG.koop.spieler.length);  // nie zweimal dieselbe Farbe
    // Accessoires: nur bekannte; getragen werden darf nur, was freigeschaltet ist
    const a = (roh.accessoires && typeof roh.accessoires === 'object') ? roh.accessoires : {};
    if (Array.isArray(a.frei)) {
      a.frei.forEach(function (id) { if (accessoireGibtEs(id) && s.accessoires.frei.indexOf(id) < 0) s.accessoires.frei.push(id); });
    }
    const erlaubt = function (id) { return s.accessoires.frei.indexOf(id) >= 0 ? id : null; };
    s.accessoires.einzel = erlaubt(a.einzel);
    const k = Array.isArray(a.koop) ? a.koop : [];
    s.accessoires.koop = [erlaubt(k[0]), erlaubt(k[1])];
    s.story = bereinigeStory(roh.story);
    return s;
  }

  /** Story-Spielstand prüfen: nur bekannte Felder mit sinnvollen Werten (sonst null).
        splitter  Sternsplitter in der Kasse (gemeinsam)
        freiBis   so viele Welten sind offen (1..5)
        levels    { '1-1': { sterne: [geschafft, ohneTreffer, schnell], splitter: [a, b, c], bestzeit } }
        huetten   { '1': so viele Sternsplitter gab es dort schon }
        gesehen   Liste der schon gezeigten Szenen
        pos       wo die beiden auf der Karte stehen
        zeit      wann zuletzt gespielt */
  function bereinigeStory(st) {
    if (!st || typeof st !== 'object') return null;
    const K = Spiel.CONFIG.story.karte;
    const r = {
      splitter: Math.floor(zahl(st.splitter, 0, 9999, 0)),
      freiBis: Math.floor(zahl(st.freiBis, 1, 5, 1)),
      levels: {}, huetten: {}, gesehen: [],
      pos: null,
      zeit: zahl(st.zeit, 0, 1e15, 0),
    };
    const bools = function (l) { return [0, 1, 2].map(function (i) { return Array.isArray(l) && l[i] === true; }); };
    if (st.levels && typeof st.levels === 'object') {
      Object.keys(st.levels).forEach(function (k) {
        if (!/^[1-5]-[1-5]$/.test(k)) return;
        const l = st.levels[k] || {};
        r.levels[k] = { sterne: bools(l.sterne), splitter: bools(l.splitter), bestzeit: zahl(l.bestzeit, 0, 99999, 0) };
      });
    }
    if (st.huetten && typeof st.huetten === 'object') {
      Object.keys(st.huetten).forEach(function (k) { if (/^[1-5]$/.test(k)) r.huetten[k] = Math.floor(zahl(st.huetten[k], 0, 999, 0)); });
    }
    if (Array.isArray(st.gesehen)) r.gesehen = st.gesehen.filter(function (x) { return typeof x === 'string' && x.length < 30; }).slice(0, 50);
    if (st.pos && typeof st.pos === 'object') {
      r.pos = { x: zahl(st.pos.x, 0, K.breite, K.start.x), y: zahl(st.pos.y, 0, K.hoehe, K.start.y) };
    }
    return r;
  }

  function laden() {
    try {
      const text = window.localStorage.getItem(SCHLUESSEL);
      return bereinige(text ? JSON.parse(text) : null);
    } catch (fehler) {
      return standard();
    }
  }

  let daten = laden();

  /* Den Browser bitten, unsere Daten dauerhaft zu behalten (nicht automatisch
     aufräumen, wenn der Speicher knapp wird). Manche Browser fragen dabei nach –
     deshalb erst bei der ersten Berührung/Taste, nicht schon beim Laden.
     Klappt es nicht (alter Browser, Datei-Adresse ...), ist das nicht schlimm. */
  function bitteUmDauerhaftenSpeicher() {
    window.removeEventListener('pointerdown', bitteUmDauerhaftenSpeicher);
    window.removeEventListener('keydown', bitteUmDauerhaftenSpeicher);
    try {
      const st = navigator.storage;
      if (!st || !st.persist || !st.persisted) return;
      st.persisted().then(function (schon) { return schon || st.persist(); }).catch(function () {});
    } catch (fehler) { /* egal */ }
  }
  window.addEventListener('pointerdown', bitteUmDauerhaftenSpeicher);
  window.addEventListener('keydown', bitteUmDauerhaftenSpeicher);

  function speichern() {
    try {
      window.localStorage.setItem(SCHLUESSEL, JSON.stringify(daten));
      return true;
    } catch (fehler) {
      return false;   // nicht schlimm – das Spiel läuft weiter
    }
  }

  function gueltig(modus) { return Spiel.SPEICHER_MODI.indexOf(modus) >= 0; }

  Spiel.speicher = {
    /** Aktuelle Daten (nur lesen; ändern über die Funktionen unten). */
    get daten() { return daten; },

    /** Gespeicherter Spielstand eines Modus ({stufe, leben, punkte}) oder null. */
    spielstand: function (modus) { return gueltig(modus) ? daten.spielstaende[modus] : null; },

    /** Highscore eines Modus. */
    highscore: function (modus) { return gueltig(modus) ? daten.highscores[modus] : 0; },

    /** Speichert das laufende Spiel eines Modus. */
    setzeSpielstand: function (modus, stand) {
      if (!gueltig(modus)) return;
      daten.spielstaende[modus] = bereinigeSpielstand(Object.assign({}, stand, { zeit: Date.now() }), modus);
      speichern();
    },

    /** Löscht das laufende Spiel eines Modus (nach Game Over oder Gewinn). */
    loescheSpielstand: function (modus) {
      if (!gueltig(modus)) return;
      daten.spielstaende[modus] = null;
      speichern();
    },

    /** Neue Punktzahl melden. Gibt true zurück, wenn es ein neuer Rekord ist. */
    merkePunkte: function (modus, punkte) {
      if (!gueltig(modus)) return false;
      if (punkte > daten.highscores[modus]) { daten.highscores[modus] = punkte; speichern(); return true; }
      return false;
    },

    /** Endlos-Rekord {punkte, hoehe} für 'einzel' oder 'koop'. */
    endlosRekord: function (art) { return Object.assign({}, daten.endlos[art === 'koop' ? 'koop' : 'einzel']); },

    /** Endlos-Ergebnis melden. Gibt {punkte: neuer Punkte-Rekord?, hoehe: neuer Höhen-Rekord?} zurück. */
    merkeEndlos: function (art, punkte, hoehe) {
      const r = daten.endlos[art === 'koop' ? 'koop' : 'einzel'];
      const neu = { punkte: punkte > r.punkte, hoehe: hoehe > r.hoehe };
      if (neu.punkte) r.punkte = Math.floor(punkte);
      if (neu.hoehe) r.hoehe = Math.floor(hoehe);
      if (neu.punkte || neu.hoehe) speichern();
      return neu;
    },

    /** Eigene Koop-Tastenbelegung oder null (= Standard). */
    tasten: function () { return daten.tasten; },

    /** Tastenbelegung speichern (null = zurück zum Standard). */
    setzeTasten: function (belegung) {
      daten.tasten = belegung ? JSON.parse(JSON.stringify(belegung)) : null;
      speichern();
    },

    /** Farbe im Einzelspiel (z. B. 'rosa'). */
    farbe: function () { return daten.farben.einzel; },
    setzeFarbe: function (id) {
      if (!Spiel.farbwahl.gueltig(id)) return;
      daten.farben.einzel = id;
      speichern();
    },

    /** Farben der Koop-Figuren als Liste, z. B. ['rosa', 'blau'] (Kopie). */
    koopFarben: function () { return daten.farben.koop.slice(); },
    setzeKoopFarben: function (liste) {
      daten.farben.koop = Spiel.farbwahl.bereinige(liste, Spiel.CONFIG.koop.spieler.length);
      speichern();
    },

    /* ---------- Accessoires ---------- */
    /** Ist dieses Accessoire freigeschaltet? */
    istFrei: function (id) { return daten.accessoires.frei.indexOf(id) >= 0; },
    /** Accessoire freischalten. Gibt true zurück, wenn es NEU ist. */
    schalteFrei: function (id) {
      if (!accessoireGibtEs(id) || this.istFrei(id)) return false;
      daten.accessoires.frei.push(id);
      speichern();
      return true;
    },
    /** Accessoire im Einzelspiel (id oder null). */
    accessoire: function () { return daten.accessoires.einzel; },
    setzeAccessoire: function (id) {
      daten.accessoires.einzel = id && this.istFrei(id) ? id : null;
      speichern();
    },
    /** Accessoires der zwei Koop-Figuren, z. B. ['krone', null] (Kopie). */
    koopAccessoires: function () { return daten.accessoires.koop.slice(); },
    setzeKoopAccessoire: function (nr, id) {
      if (nr !== 0 && nr !== 1) return;
      daten.accessoires.koop[nr] = id && this.istFrei(id) ? id : null;
      speichern();
    },

    /* ---------- Story-Modus ---------- */
    /** Story-Spielstand (Kopie) oder null. */
    story: function () { return daten.story ? JSON.parse(JSON.stringify(daten.story)) : null; },
    /** Story-Spielstand speichern (wird geprüft und mit Uhrzeit versehen). */
    setzeStory: function (st) {
      daten.story = bereinigeStory(Object.assign({}, st, { zeit: Date.now() }));
      speichern();
    },
    loescheStory: function () { daten.story = null; speichern(); },

    /** Hinweis id ist gelernt (kommt nicht wieder). */
    merkeHinweis: function (id) {
      if (daten.hinweiseGesehen[id]) return;
      daten.hinweiseGesehen[id] = true;
      speichern();
    },

    /** Einstellung ändern und sofort speichern. */
    setzeEinstellung: function (name, wert) {
      daten.einstellungen[name] = wert;
      daten = bereinige(daten);
      speichern();
    },
  };
})();
