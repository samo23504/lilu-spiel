/* =========================================================
   online.js – Das Online-Spiel "Zu zweit" an zwei Geräten.

   Rollen:
     Host (wer das Spiel erstellt) = Lilu (Spieler 1). Sein Gerät RECHNET das Spiel.
     Gast (wer beitritt)           = Blubb (Spieler 2). Schickt nur seine Eingaben
                                     und zeigt den Zustand an, den der Host schickt.

   Ablauf:  Raum erstellen/beitreten -> Lobby (Farben, Bereit, Spielart) -> Spiel
   Gespielt wird die Geschichte (Spiel.koop, 4 Stufen), der Endlos-Modus
   zu zweit (Spiel.endlos) oder die Story (Spiel.story). Alle haben dieselbe Netz-Schnittstelle
   (netzRolle, daten, beginneGast, empfange, nimmGastEreignisse, rechenZeit).
   Der Host entscheidet in der Lobby alles: Der Gast schickt nur Wünsche
   ("ich möchte Rot", "ich bin bereit"), der Host prüft sie mit
   Spiel.farbwahl und schickt die neue Lobby an beide.

   Nachrichten (alle als Objekt mit "typ"):
     Gast -> Host:  farbe, bereit, eingabe, pause, weiter, ende,
                    accessoire (auch im Story-Laden), ladenZu (Story: Gast hat den Laden verlassen)
     Host -> Gast:  lobby, start, zustand (ca. 20× pro Sekunde), pause, weiter, ende
   Die Verbindung selbst macht netz.js, die Menüs macht ui.js.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const K = C.koop;
  const netz = Spiel.netz;
  const SENDE_ALLE = 50;        // ms: so oft schickt der Host den Spielzustand (20× pro Sekunde)
  const RICHTUNGEN = ['links', 'rechts', 'hoch', 'runter'];

  function ui() { return Spiel.ui; }
  // Welches Spiel läuft gerade übers Netz? 'koop' (Geschichte), 'endlos' oder 'story'
  let netzModus = 'koop';
  function netzSpiel() { return netzModus === 'endlos' ? Spiel.endlos : netzModus === 'story' ? Spiel.story : Spiel.koop; }
  /** Hat dieser Modus einen Spielstand, der beim Verlassen erhalten bleibt? */
  function mitSpielstand() { return netzModus === 'koop' || netzModus === 'story'; }
  function name(nr) { return K.spieler[nr].name; }

  const online = Spiel.online = {
    rolle: null,          // null, 'host' oder 'gast'
    meineNr: 0,           // Host = 0 (Lilu), Gast = 1 (Blubb)
    phase: null,          // 'raum' (warten/verbinden), 'lobby', 'spiel'
    code: '',
    fehler: '',           // Fehlermeldung für das Menü (z. B. "Diesen Raum gibt es nicht")
    meldung: '',          // kleiner Hinweis in der Lobby (z. B. "Rot hat schon Lilu.")
    lobby: null,          // { farben, bereit: [ja/nein, ja/nein], auswahl, stand }
    pausiertVon: -1,      // wer hat pausiert? (-1 = niemand, -2 = Verbindung war weg)
    gastImLaden: false,   // Story, Host: ist Blubb noch im Accessoire-Laden?
    test: /[?&]test\b/.test(location.search),

    get aktiv() { return this.rolle !== null; },
    get imSpiel() { return this.phase === 'spiel'; },
    get andererName() { return name(1 - this.meineNr); },

    erstellen: erstellen,
    beitreten: beitreten,
    verlassen: verlassen,
    farbeWaehlen: farbeWaehlen,
    accessoireWaehlen: accessoireWaehlen,
    bereitUmschalten: bereitUmschalten,
    auswahlSetzen: auswahlSetzen,
    starten: starten,
    pause: pause,
    weiter: weiter,
    nimmGastEingabe: nimmGastEingabe,
    gastEingabe: gastEingabe,
    sofortSenden: function () { letzteSendung = 0; },
    get modus() { return netzModus; },

    /** Story: Host hat ein Menü geschlossen – alte "einmal gedrückt" vom Gast vergessen. */
    leereGastEingabe: function () { gastHalt = leer(); gastEinmal = { springen: false, aktion: false }; },
    /** Story-Laden: eigene Figur zieht ein Accessoire an (id oder null). */
    accessoireImSpiel: function (id) {
      id = Spiel.speicher.istFrei(id) ? id : null;
      Spiel.speicher.setzeAccessoire(id);
      const w = (Spiel.accessoires.netzWahl || [null, null]).slice();
      w[online.meineNr] = id;
      Spiel.accessoires.netzWahl = w;
      if (online.rolle === 'host') Spiel.story.ladenZu();
      else netz.senden({ typ: 'accessoire', id: id });
    },
    /** Story, Gast: Laden verlassen. */
    gastLadenZu: function () { if (online.rolle === 'gast') netz.senden({ typ: 'ladenZu' }); },
  };

  /* ---------- Raum erstellen / beitreten / verlassen ---------- */
  function zuruecksetzen() {
    online.rolle = null; online.phase = null; online.code = ''; online.lobby = null;
    online.meldung = ''; online.pausiertVon = -1;
    Spiel.koop.netzRolle = null;
    Spiel.endlos.netzRolle = null;
    Spiel.story.netzRolle = null;
    Spiel.accessoires.netzWahl = null;
    online.gastImLaden = false;
    netzModus = 'koop';
  }

  function erstellen() {
    zuruecksetzen();
    online.fehler = '';
    online.rolle = 'host'; online.meineNr = 0; online.phase = 'raum';
    netz.erstellen();
  }

  function beitreten(code) {
    zuruecksetzen();
    online.fehler = '';
    online.rolle = 'gast'; online.meineNr = 1; online.phase = 'raum';
    online.code = netz.normalisiere(code) || '';
    netz.beitreten(code);
  }

  /** Selbst gehen (Zurück, Zum Hauptmenü): dem anderen Bescheid sagen und alles trennen. */
  function verlassen() {
    if (netz.verbunden) netz.senden({ typ: 'ende' });
    netz.beenden();
    zuruecksetzen();
  }

  /* ---------- Was netz.js meldet ---------- */
  netz.melde = {
    code: function (c) { online.code = c; ui().onlineAktualisieren(); },

    verbunden: function () {
      online.fehler = '';
      if (online.rolle === 'host') {
        const stand = Spiel.speicher.spielstand('koop');
        online.lobby = {
          farben: Spiel.farbwahl.bereinige(Spiel.speicher.koopFarben(), K.spieler.length),
          accessoires: [Spiel.speicher.accessoire(), null],   // jeder trägt, was auf SEINEM Gerät frei ist
          bereit: [false, false],
          auswahl: stand ? 'stand' : 'neu',
          stand: stand ? { stufe: stand.stufe, leben: stand.leben, punkte: stand.punkte } : null,
          storyStand: storyInfo(Spiel.speicher.story()),
        };
        online.phase = 'lobby';
        sendeLobby();
        ui().zeigeOnline('lobby');
      } else {
        ui().onlineAktualisieren();     // "Verbunden – warte auf Lilu …" bis die Lobby kommt
      }
    },

    nachricht: function (m) {
      if (online.rolle === 'host') nachrichtBeimHost(m);
      else if (online.rolle === 'gast') nachrichtBeimGast(m);
    },

    fehler: function (text) {
      const warInLobby = online.phase === 'lobby';
      online.fehler = text;
      zuruecksetzen();
      if (warInLobby) ui().onlineHinweis(text);
      else ui().onlineAktualisieren();
    },

    getrennt: function () {
      if (online.phase === 'raum') return;
      ui().zeigeOnline('verbindung');
    },

    wieder: function () {
      if (online.rolle === 'host') {
        if (online.phase === 'lobby') sendeLobby();
        else if (online.phase === 'spiel') { letzteSendung = 0; sendeZustand(true); }
      }
      if (online.phase === 'lobby') ui().zeigeOnline('lobby');
      else if (online.phase === 'spiel') { online.pausiertVon = -2; ui().zeigeOnline('pause'); }
    },

    aufgegeben: function () {
      const imSpiel = online.phase === 'spiel' && mitSpielstand();
      if (online.phase === 'spiel' && netzModus === 'story' && Spiel.story.aktiv) Spiel.story.verlassen();   // Stand sichern
      zuruecksetzen();
      ui().onlineHinweis(imSpiel ? 'Verbindung verloren. Euer Spielstand ist gespeichert – ihr könnt später weiterspielen.'
                                 : 'Verbindung verloren.');
    },
  };

  /** Kurz-Info zum Story-Spielstand für die Lobby (Welt, Level, Splitter) oder null. */
  function storyInfo(st) {
    if (!st) return null;
    let level = 0;
    Object.keys(st.levels).forEach(function (k) { if (st.levels[k].sterne[0]) level++; });
    return { welt: Math.min(5, st.freiBis), level: level, splitter: st.splitter };
  }

  /* ---------- Lobby ---------- */
  function sendeLobby() {
    netz.senden({ typ: 'lobby', lobby: online.lobby });
  }

  /** Host: Spieler nr möchte Farbe id. Wer seine Farbe ändert, ist erst mal nicht mehr "bereit". */
  function farbeSetzen(nr, id) {
    const L = online.lobby;
    const r = Spiel.farbwahl.waehle(L.farben, nr, id);
    if (r.ok) {
      if (L.farben[nr] !== id) L.bereit[nr] = false;
      L.farben = r.wahlen;
      return '';
    }
    const anderer = L.farben.indexOf(id);
    return anderer >= 0 ? Spiel.farbwahl.palette(id).name + ' hat schon ' + name(anderer) + '.' : r.grund;
  }

  function farbeWaehlen(id) {
    if (!online.lobby) return;
    if (online.rolle === 'host') {
      online.meldung = farbeSetzen(0, id);
      sendeLobby();
      ui().onlineAktualisieren();
    } else {
      // Gleich anzeigen, falls frei – der Host hat aber das letzte Wort
      if (Spiel.farbwahl.belegt(online.lobby.farben, 1, id)) {
        online.meldung = Spiel.farbwahl.palette(id).name + ' hat schon ' + name(0) + '.';
      } else {
        online.meldung = '';
        if (online.lobby.farben[1] !== id) online.lobby.bereit[1] = false;
        online.lobby.farben = online.lobby.farben.slice();
        online.lobby.farben[1] = id;
        netz.senden({ typ: 'farbe', id: id });
      }
      ui().onlineAktualisieren();
    }
  }

  /** Accessoire für die eigene Figur (id oder null). Jeder wählt nur aus dem, was er selbst freigeschaltet hat. */
  function accessoireWaehlen(id) {
    const L = online.lobby;
    if (!L) return;
    id = Spiel.speicher.istFrei(id) ? id : null;
    Spiel.speicher.setzeAccessoire(id);
    L.accessoires = (L.accessoires || [null, null]).slice();
    L.accessoires[online.meineNr] = id;
    if (online.rolle === 'host') sendeLobby();
    else netz.senden({ typ: 'accessoire', id: id });
    ui().onlineAktualisieren();
  }

  function bereitUmschalten() {
    const L = online.lobby;
    if (!L) return;
    const nr = online.meineNr;
    L.bereit[nr] = !L.bereit[nr];
    if (online.rolle === 'host') sendeLobby();
    else netz.senden({ typ: 'bereit', wert: L.bereit[nr] });
    ui().onlineAktualisieren();
  }

  /** Host: 'neu', 'stand' oder (Test-Modus) 'test-0' … 'test-4'. */
  function auswahlSetzen(wert) {
    if (online.rolle !== 'host' || !online.lobby) return;
    online.lobby.auswahl = wert;
    sendeLobby();
    ui().onlineAktualisieren();
  }

  /* ---------- Spiel starten (nur Host) ---------- */
  function starten() {
    const L = online.lobby;
    if (online.rolle !== 'host' || !L || !L.bereit[0] || !L.bereit[1] || !netz.verbunden) return;
    Spiel.speicher.setzeKoopFarben(L.farben);     // Koop- und Endlos-Spiel nehmen die Farben von hier
    Spiel.accessoires.netzWahl = (L.accessoires || [null, null]).slice();   // ... und die Accessoires
    Spiel.koop.netzRolle = null;
    Spiel.endlos.netzRolle = null;
    Spiel.story.netzRolle = null;
    netzModus = L.auswahl === 'endlos' ? 'endlos' : /^story/.test(L.auswahl) ? 'story' : 'koop';
    netzSpiel().netzRolle = 'host';
    online.gastImLaden = false;
    online.phase = 'spiel';
    online.pausiertVon = -1;
    gastHalt = leer(); gastEinmal = { springen: false, aktion: false };
    const koop = Spiel.koop;
    const stand = Spiel.speicher.spielstand('koop');
    let test = false;
    if (netzModus === 'endlos') Spiel.endlos.beginne(2, false);
    else if (netzModus === 'story') Spiel.story.starte(false, L.auswahl === 'storyNeu' || !Spiel.speicher.story());
    else if (L.auswahl === 'stand' && stand) koop.fortsetzen('koop', stand);
    else if (/^test-\d$/.test(L.auswahl) && online.test) {
      test = true;
      koop.beginneSpiel(Math.min(K.stufen.length - 1, Number(L.auswahl.slice(5))), K.leben, 0, true);
    } else koop.neuesSpiel();
    netz.senden({ typ: 'start', test: test, modus: netzModus });
    letzteSendung = 0;
    sendeZustand(true);
    ui().onlineSpielBeginnt();
  }

  /* ---------- Nachrichten ---------- */
  function nachrichtBeimHost(m) {
    switch (m.typ) {
      case 'farbe': {
        if (online.phase !== 'lobby') return;
        online.meldung = '';
        const grund = farbeSetzen(1, String(m.id));
        if (grund) netz.senden({ typ: 'meldung', text: grund });
        sendeLobby();
        ui().onlineAktualisieren();
        break;
      }
      case 'accessoire':
        if (online.phase === 'spiel' && netzModus === 'story') {
          const w = (Spiel.accessoires.netzWahl || [null, null]).slice();
          w[1] = Spiel.accessoires.gueltig(m.id) ? m.id : null;
          Spiel.accessoires.netzWahl = w;
          Spiel.story.ladenZu();
          return;
        }
        if (online.phase !== 'lobby') return;
        online.lobby.accessoires = (online.lobby.accessoires || [null, null]).slice();
        online.lobby.accessoires[1] = Spiel.accessoires.gueltig(m.id) ? m.id : null;
        sendeLobby();
        ui().onlineAktualisieren();
        break;
      case 'bereit':
        if (online.phase !== 'lobby') return;
        online.lobby.bereit[1] = !!m.wert;
        sendeLobby();
        ui().onlineAktualisieren();
        break;
      case 'eingabe': if (online.phase === 'spiel') merkeGastEingabe(m.e || {}); break;
      case 'ladenZu':
        online.gastImLaden = false;
        if (online.phase === 'spiel') ui().storyGastLadenZu();
        break;
      case 'pause': if (online.phase === 'spiel') { online.pausiertVon = 1; ui().zeigeOnline('pause'); } break;
      case 'weiter': if (online.phase === 'spiel') ui().onlineWeiter(); break;
      case 'ende': andererGeht(); break;
    }
  }

  function nachrichtBeimGast(m) {
    switch (m.typ) {
      case 'lobby': {
        const neu = !online.lobby;
        online.lobby = m.lobby;
        if (online.phase !== 'spiel') online.phase = 'lobby';
        // Neu in der Lobby: dem Host sagen, welches Accessoire ich trage
        if (neu && Spiel.speicher.accessoire()) netz.senden({ typ: 'accessoire', id: Spiel.speicher.accessoire() });
        if (neu) ui().zeigeOnline('lobby'); else ui().onlineAktualisieren();
        break;
      }
      case 'meldung': online.meldung = String(m.text || ''); ui().onlineAktualisieren(); break;
      case 'start':
        online.phase = 'spiel';
        online.pausiertVon = -1;
        Spiel.koop.netzRolle = null;
        Spiel.endlos.netzRolle = null;
        Spiel.story.netzRolle = null;
        netzModus = m.modus === 'endlos' || m.modus === 'story' ? m.modus : 'koop';
        Spiel.accessoires.netzWahl = ((online.lobby && online.lobby.accessoires) || [null, null]).slice();
        netzSpiel().netzRolle = 'gast';
        netzSpiel().beginneGast(!!m.test);
        letzteEingabe = '';
        ui().onlineSpielBeginnt();
        break;
      case 'zustand': if (online.phase === 'spiel' && m.z) netzSpiel().empfange(m.z, m.ev || [], m.zeit); break;
      case 'pause': if (online.phase === 'spiel') { online.pausiertVon = 0; ui().zeigeOnline('pause'); } break;
      case 'weiter': if (online.phase === 'spiel') ui().onlineWeiter(); break;
      case 'ende': andererGeht(); break;
    }
  }

  /** Der andere hat das Spiel verlassen (oder die Lobby). */
  function andererGeht() {
    const wer = online.andererName;
    const imSpiel = online.phase === 'spiel';
    if (imSpiel && netzModus === 'story' && Spiel.story.aktiv) Spiel.story.verlassen();   // Stand sichern
    netz.beenden();
    zuruecksetzen();
    const gespeichert = imSpiel && mitSpielstand();   // Endlos hat keinen Spielstand
    ui().onlineHinweis(wer + ' hat das Spiel verlassen.' + (gespeichert ? ' Euer Spielstand ist gespeichert.' : ''));
  }

  /* ---------- Pause (gilt für beide) ---------- */
  function pause() {
    if (!online.imSpiel) return;
    online.pausiertVon = online.meineNr;
    netz.senden({ typ: 'pause' });
  }
  function weiter() {
    if (!online.imSpiel) return;
    online.pausiertVon = -1;
    gastEinmal = { springen: false, aktion: false };
    netz.senden({ typ: 'weiter' });
    letzteSendung = 0;
  }

  /* ---------- Eingaben ----------
     Gast: schickt seine Eingabe, wenn sich etwas ändert (und Springen/Aktion
     sofort als "einmal gedrückt"). Host: merkt sich die letzte Eingabe und
     gibt "einmal gedrückt" genau EINMAL an die Spiellogik weiter. */
  function leer() { return { links: false, rechts: false, hoch: false, runter: false, aktionHalten: false }; }
  let gastHalt = leer();
  let gastEinmal = { springen: false, aktion: false };

  function merkeGastEingabe(e) {
    const h = leer();
    RICHTUNGEN.forEach(function (r) { h[r] = !!e[r]; });
    h.aktionHalten = !!e.aktionHalten;
    gastHalt = h;
    if (e.springen) gastEinmal.springen = true;
    if (e.aktion) gastEinmal.aktion = true;
  }

  function nimmGastEingabe() {
    if (!netz.verbunden) return Object.assign(leer(), { springen: false, aktion: false });
    const e = Object.assign({}, gastHalt, gastEinmal);
    gastEinmal = { springen: false, aktion: false };
    return e;
  }

  let letzteEingabe = '', letzteEingabeZeit = 0;
  function gastEingabe(e) {
    const schluessel = RICHTUNGEN.map(function (r) { return e[r] ? 1 : 0; }).join('') + (e.aktionHalten ? 1 : 0);
    const jetzt = performance.now();
    if (e.springen || e.aktion || schluessel !== letzteEingabe || jetzt - letzteEingabeZeit > 500) {
      netz.senden({ typ: 'eingabe', e: e });
      letzteEingabe = schluessel;
      letzteEingabeZeit = jetzt;
    }
  }

  /* ---------- Host: Zustand regelmäßig schicken ----------
     Zahlen werden auf 2 Nachkommastellen gerundet – das spart viel Platz. */
  function runden(schluessel, wert) {
    return typeof wert === 'number' && !Number.isInteger(wert) ? Math.round(wert * 100) / 100 : wert;
  }
  let letzteSendung = 0;
  function sendeZustand(immer) {
    const spiel = netzSpiel();
    const z = spiel.netzDaten ? spiel.netzDaten() : spiel.daten;
    if (!z || !netz.verbunden) return;
    const jetzt = performance.now();
    // Steht das Spiel (Menü offen), reicht ab und zu ein Update
    if (!immer && Spiel.ui.offen() && jetzt - letzteSendung < 400) return;
    letzteSendung = jetzt;
    const kopie = JSON.parse(JSON.stringify(z, runden));
    kopie.ereignisse = [];
    // "zeit" = Uhr des Hosts: Damit kann der Gast gleichmäßig überblenden, auch wenn Pakete unregelmäßig ankommen
    netz.senden({ typ: 'zustand', z: kopie, ev: spiel.nimmGastEreignisse(),
                 zeit: Math.round((spiel.rechenZeit || jetzt) * 10) / 10 });
  }
  setInterval(function () {
    if (online.rolle === 'host' && online.phase === 'spiel') sendeZustand(false);
  }, SENDE_ALLE);
})();
