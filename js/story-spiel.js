/* =========================================================
   story-spiel.js – Verbindungsstück für den Story-Modus
   "Die Sternenlicht-Splitter" (immer zu zweit).

   Wechselt zwischen den "Orten":
     szene   Bild-Szene mit Sprechblasen (story-szenen.js)
     karte   Weltkarte zum Herumlaufen (story-karte.js)
     level   ein Level einer Welt (story-logik.js)
     volley  Minispiel Wolken-Volleyball in der Hütte von Welt 1 (story-volley.js)
   Der Laden ist ein Menü (ui.js: storyLaden), die Level-Auswahl auch (storyWelt).

   Gleiche Schnittstelle wie Spiel.koop / Spiel.endlos, damit
   Hauptschleife, Menüs und Anzeige damit umgehen können.
   Der Spielstand (stand) wird in storage.js unter "story" gespeichert.

   Online (wie Koop/Endlos, siehe online.js):
     Host  rechnet alles mit SEINEM Spielstand und schickt netzDaten()
           (Ort, Zustand, Szene, Spielstand, Farben) ca. 20× pro Sekunde.
     Gast  schickt nur Eingaben, zeigt geglättet an und speichert seinen
           EIGENEN Spielstand (meinStand): Der Host meldet dafür Ereignisse
           wie "standLevel" (Sterne, Splitter), "standVolley", "standFrei".
     Szenen: Weiter / Überspringen nur, wenn BEIDE gedrückt haben.
     Laden:  jeder kauft mit den Sternsplittern auf seinem eigenen Gerät.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const S = C.story;

  let stand = null;       // Spielstand (siehe storage.js: bereinigeStory)
  let ort = 'karte';      // 'szene' | 'karte' | 'level' | 'volley'
  let z = null;           // Zustand des aktuellen Ortes (Karte, später Level ...)
  let szene = null;       // { name, nr, t, danach }
  let farben = null;      // Paletten [Lilu, Blubb]
  let accessoires = [null, null];
  let belohnung = 0;      // Volleyball: so viele Splitter gab es für das letzte Spiel
  let farbIds = ['', ''];  // Farb-Namen [Lilu, Blubb] (für Anzeige und Laden)
  // Online
  let meinStand = null;   // Gast: eigener Spielstand (stand ist beim Gast der vom Host)
  let fuerGast = [];      // Host: Ereignisse, die noch zum Gast müssen
  let hostMenue = null;   // Gast: welches Story-Menü hat der Host offen? (storyWelt, storyLaden …)
  let hostWelt = 1;
  function online() { return story.netzRolle !== null; }
  function istGast() { return story.netzRolle === 'gast'; }
  /** Wessen Sternsplitter-Kasse gilt an diesem Gerät? */
  function kasse() { return istGast() ? meinStand : stand; }
  /** Host: Ereignis auch an den Gast schicken (mit Ort, damit er den richtigen Sound spielt). */
  function anGast(e) {
    if (story.netzRolle !== 'host') return;
    fuerGast.push(Object.assign({ wo: ort }, e));
    if (fuerGast.length > 200) fuerGast = fuerGast.slice(-200);
  }

  function neuerStand() {
    return { splitter: 0, freiBis: 1, levels: {}, huetten: {}, gesehen: [], pos: null };
  }

  function speichere() {
    if (story.geschummelt) return;
    if (istGast()) { if (meinStand) Spiel.speicher.setzeStory(meinStand); return; }
    if (!stand) return;
    if (ort === 'karte' && z) stand.pos = { x: (z.spieler[0].x + z.spieler[1].x) / 2, y: (z.spieler[0].y + z.spieler[1].y) / 2 };
    Spiel.speicher.setzeStory(stand);
  }

  /** Wie viele Level einer Welt geschafft sind (für das Schild auf der Karte). */
  function geschafft(welt) {
    let n = 0;
    for (let l = 1; l <= 5; l++) if (stand.levels[welt + '-' + l] && stand.levels[welt + '-' + l].sterne[0]) n++;
    return n;
  }

  function zurKarte() {
    ort = 'karte';
    z = Spiel.StoryKarte.neu(stand.freiBis, stand.pos);
  }

  /** Nach einem Level: vor dem Tor der Welt wieder auf die Karte. */
  function zurKarteVorWelt(welt) {
    const w = Spiel.STORY.welten[welt - 1];
    stand.pos = { x: w.x, y: w.y + 22 };
    zurKarte();
  }

  /* ---------- Level ---------- */
  function levelStand(id, st) {
    st = st || stand;
    return st.levels[id] || { sterne: [false, false, false], splitter: [false, false, false], bestzeit: 0 };
  }

  /** Level-Ergebnis in einen Spielstand eintragen (Host: eigener, Gast: meinStand). Gibt neue Splitter zurück. */
  function trageLevelEin(st, id, sterne, splitterJetzt, zeit) {
    const alt = levelStand(id, st);
    let neu = 0;
    const splitter = alt.splitter.map(function (s, i) { if (splitterJetzt[i] && !s) neu++; return s || !!splitterJetzt[i]; });
    st.levels[id] = {
      sterne: alt.sterne.map(function (s, i) { return s || !!sterne[i]; }),
      splitter: splitter,
      bestzeit: alt.bestzeit ? Math.min(alt.bestzeit, zeit) : zeit,
    };
    st.splitter += neu;
    return neu;
  }

  /** Minispiel-Belohnung in einen Spielstand eintragen (höchstens maxBelohnung pro Hütte). */
  function trageVolleyEin(st, welt) {
    const V = S.volley, schon = st.huetten[welt] || 0;
    const b = Math.max(0, Math.min(V.belohnung, V.maxBelohnung - schon));
    st.huetten[welt] = schon + b;
    st.splitter += b;
    return b;
  }

  /** Darf Level id gespielt werden? (das erste jeder Welt immer, sonst muss das vorige geschafft sein) */
  function levelOffen(id) {
    const teile = id.split('-'), welt = Number(teile[0]), nr = Number(teile[1]);
    if (welt > stand.freiBis || !Spiel.STORY.level[id]) return false;
    return nr === 1 || levelStand(welt + '-' + (nr - 1)).sterne[0];
  }

  function starteLevel(id) {
    ort = 'level';
    z = Spiel.StoryLevel.neu(id, levelStand(id).splitter);
  }

  /** Level geschafft: Sterne, Splitter und Bestzeit merken, dann zurück zur Karte. */
  function beendeLevel() {
    const id = z.id;
    const sterne = Spiel.StoryLevel.sterne(z);
    trageLevelEin(stand, id, sterne, z.splitter, z.zeit);
    anGast({ typ: 'standLevel', id: id, sterne: sterne, splitter: z.splitter.slice(), zeit: z.zeit });
    const welt = Number(id.split('-')[0]);
    zurKarteVorWelt(welt);
    // Boss besiegt (Level 5): die nächste Welt öffnet sich, vorher kommt eine Szene
    if (id === welt + '-5' && welt === stand.freiBis) {
      stand.freiBis = Math.min(5, welt + 1);
      anGast({ typ: 'standFrei', freiBis: stand.freiBis });
      z = Spiel.StoryKarte.neu(stand.freiBis, stand.pos);
      const name = 'welt' + welt + 'Ende';
      if (Spiel.storySzenen.gibt(name)) zeigeSzene(name, zurKarte);
    }
    speichere();
  }

  /* ---------- Minispiel-Hütten ---------- */
  function starteVolley() {
    ort = 'volley';
    z = Spiel.StoryVolley.neu();
    belohnung = 0;
  }

  /** Nach dem Minispiel: vor der Hütte wieder auf die Karte. */
  function zurKarteVorHuette(welt) {
    const h = Spiel.STORY.welten[welt - 1].huette;
    stand.pos = { x: h.x, y: h.y + 20 };
    zurKarte();
  }

  /** Spiel fertig: Sternsplitter für beide (höchstens maxBelohnung pro Hütte). */
  function volleyBelohnung(welt) {
    belohnung = trageVolleyEin(stand, welt);
    anGast({ typ: 'standVolley', welt: welt });
    speichere();
  }

  function volleyEreignisse(liste, nurSound) {
    const s = Spiel.sound;
    liste.forEach(function (e) {
      if (e.typ === 'sieg' && !nurSound) volleyBelohnung(1);
      if (!s) return;
      switch (e.typ) {
        case 'sprung': s.sprung(); break;
        case 'schlag': s.wolkeUebersprungen(); break;
        case 'schmettern': s.meilenstein(); break;
        case 'netz': s.hebelZurueck(); break;
        case 'wand': s.hebelTick(); break;
        case 'punkt': s.stern(); break;
        case 'sieg': s.geschafft(); break;
      }
    });
  }

  function levelEreignisse(liste) {
    const s = Spiel.sound;
    if (!s) return;
    liste.forEach(function (e) {
      switch (e.typ) {
        case 'sprung': s.sprung(); break;
        case 'wippe': s.hebelTick(); break;
        case 'katapult': s.wolkeUebersprungen(); break;
        case 'katapultStark': s.meilenstein(); break;
        case 'knopf': s.hebelEingerastet(); break;
        case 'splitter': if (e.neu) s.stern(); else s.eis(); break;
        case 'treffer': s.treffer(); break;
        case 'geist': s.blase(); break;
        case 'gerettet': s.uebergabe(); break;
        case 'imZiel': s.zielFrei(); break;
        case 'geschafft': s.geschafft(); break;
        case 'verloren': s.gameOver(); break;
        case 'bossAufblasen': s.bossWuetend(); break;
        case 'knaeuel': s.eisWurf(); break;
        case 'bossMuede': s.grummeln(); break;
        case 'bossTreffer': s.bossTreffer(); break;
        case 'bossBesiegt': s.bossZerplatzt(); break;
        case 'torOffen': s.zielFrei(); break;
      }
    });
  }

  /** Szene zeigen, danach() wird am Ende (oder beim Überspringen) aufgerufen. */
  function zeigeSzene(name, danach) {
    ort = 'szene';
    szene = { name: name, nr: 0, t: 0, danach: danach, weiter: [false, false], weg: [false, false] };
  }

  /** Online: Spieler nr hat in der Szene gedrückt. Weiter/Überspringen erst, wenn BEIDE wollen. */
  function szeneStimme(nr, e) {
    if (e.aktion && !szene.weg[nr]) {
      szene.weg[nr] = true;
      if (Spiel.sound) Spiel.sound.hebelTick();
      if (szene.weg[0] && szene.weg[1]) { beendeSzene(); return; }
    }
    if (!e.springen) return;
    if (!Spiel.storySzenen.fertig(szene.name, szene.nr, szene.t)) { szene.t = 999; return; }
    if (szene.t < S.szene.sperre || szene.weiter[nr]) return;
    szene.weiter[nr] = true;
    if (szene.weiter[0] && szene.weiter[1]) {
      szene.weiter = [false, false];
      szeneWeiter();
    } else if (Spiel.sound) Spiel.sound.hebelTick();
  }

  function szeneWeiter() {
    if (!Spiel.storySzenen.fertig(szene.name, szene.nr, szene.t)) {
      szene.t = 999;                  // erst den ganzen Text zeigen
      return;
    }
    if (szene.t < S.szene.sperre) return;
    szene.nr++;
    szene.t = 0;
    if (Spiel.sound) Spiel.sound.hebelTick();
    if (szene.nr >= Spiel.storySzenen.laenge(szene.name)) beendeSzene();
  }

  function beendeSzene() {
    const s = szene;
    szene = null;
    if (stand.gesehen.indexOf(s.name) < 0) stand.gesehen.push(s.name);
    anGast({ typ: 'standGesehen', name: s.name });
    s.danach();
    speichere();
  }

  /** Was auf der Karte betreten wurde. */
  function betrete(id) {
    const o = Spiel.StoryKarte.ort(id);
    if (!o) return;
    if (o.art === 'regenbogen' && online()) {
      z.hinweis = { text: 'Endlos startet ihr online in der Lobby.', zeit: 2.5 };
      return;
    }
    if (o.art === 'regenbogen') {
      // Endlos zu zweit – danach geht es über das Hauptmenü weiter
      speichere();
      Spiel.endlos.beginne(2);
      return;
    }
    if (o.art === 'laden') {
      speichere();
      anGast({ typ: 'laden' });          // der Gast öffnet seinen eigenen Laden
      if (story.netzRolle === 'host') Spiel.online.gastImLaden = true;
      Spiel.ui.zeigeLaden();
      return;
    }
    if (o.art === 'welt') { speichere(); Spiel.ui.zeigeWelt(o.welt); return; }
    if (o.art === 'huette' && o.welt === 1) { speichere(); starteVolley(); return; }
    // die anderen Hütten kommen später
    z.hinweis = { text: o.name + ' öffnet bald!', zeit: 2 };
  }

  /** Sounds zu Ereignissen eines Ortes (auch beim Gast). */
  function sounds(o, liste) {
    if (o === 'level') levelEreignisse(liste);
    else if (o === 'volley') volleyEreignisse(liste, true);
    else if (o === 'karte' && Spiel.sound) {
      liste.forEach(function (e) {
        if (e.typ === 'betreten') Spiel.sound.zielFrei();
        else if (e.typ === 'gesperrt') Spiel.sound.hebelZurueck();
      });
    }
  }

  /** Alle Ereignisse eines Ortes abholen (Host: auch für den Gast merken). */
  function holeEreignisse() {
    const liste = z.ereignisse;
    z.ereignisse = [];
    liste.forEach(function (e) { anGast(e); });
    return liste;
  }

  const story = Spiel.story = {
    modus: 'story',
    aktiv: false,
    geschummelt: false,
    zuZweit: true,
    maxLeben: S.herzen,

    get zustand() { return 'spielen'; },
    get punkte() { return kasse() ? kasse().splitter : 0; },
    get leben() { return ort === 'level' && z ? z.leben[0] + z.leben[1] : S.herzen * 2; },
    get stufeIndex() { return 0; },
    get zeitRest() { return 999; },
    get zeit() { return z ? z.animZeit : 0; },
    get letzterBonus() { return 0; },
    get letzteRestzeit() { return 0; },
    get level() { return ort === 'szene' ? szene : z; },
    get daten() { return z; },
    get animZeit() { return z ? z.animZeit : 0; },
    get ort() { return ort; },
    get stand() { return stand; },
    /** Sternsplitter-Kasse an DIESEM Gerät (online: jeder hat seine eigene). */
    get kasse() { return kasse(); },
    get farbIds() { return farbIds; },
    get inSzene() { return ort === 'szene'; },
    get imLevel() { return ort === 'level' || ort === 'volley'; },

    /** Für die Level-Auswahl (ui.js): Liste der Level einer Welt mit Stand. */
    weltLevel: function (welt) {
      const liste = [];
      if (!stand) return liste;
      for (let nr = 1; nr <= 5; nr++) {
        const id = welt + '-' + nr, d = Spiel.STORY.level[id];
        liste.push({ id: id, nr: nr, name: d ? d.name : (nr === 5 ? 'Boss' : '???'), gibt: !!d, offen: !!d && levelOffen(id), stand: levelStand(id) });
      }
      return liste;
    },
    /** Level starten (aus der Level-Auswahl). */
    starteLevel: function (id) { if (!istGast() && levelOffen(id)) starteLevel(id); },
    /** Pausenmenü: Level verlassen, zurück zur Karte (nichts wird gewertet). */
    levelVerlassen: function () {
      if (istGast()) return;
      if (ort === 'volley') { zurKarteVorHuette(1); speichere(); return; }
      if (ort === 'level') { const welt = Number(z.id.split('-')[0]); zurKarteVorWelt(welt); speichere(); } },

    modusDaten: function () { return S; },
    istLetzteStufe: function () { return false; },

    /** Story starten: gespeicherten Stand laden (oder neu beginnen). test = nichts speichern.
        neu = true: mit leerem Spielstand anfangen (online "Neues Story-Spiel"). */
    starte: function (test, neu) {
      Spiel.setzeAktivesSpiel(story);
      this.aktiv = true;
      this.geschummelt = !!test;
      stand = (!neu && Spiel.speicher.story()) || neuerStand();
      meinStand = null;
      fuerGast = [];
      farbIds = Spiel.speicher.koopFarben().slice();
      farben = farbIds.map(function (id) { return Spiel.farbwahl.palette(id); });
      accessoires = Spiel.accessoires.koopWahl();
      if (stand.gesehen.indexOf('anfang') < 0) zeigeSzene('anfang', zurKarte);
      else zurKarte();
      speichere();
    },

    /** Laden: Accessoire id kaufen (mit der Kasse dieses Geräts). Gibt {ok, grund} zurück. */
    kaufe: function (id) {
      const st = kasse();
      const info = Spiel.accessoires.info(id);
      if (!st || !info || !info.frei.laden) return { ok: false, grund: 'Das gibt es hier nicht.' };
      if (Spiel.speicher.istFrei(id)) return { ok: false, grund: online() ? 'Hast du schon!' : 'Habt ihr schon!' };
      const preis = info.frei.laden;
      if (st.splitter < preis) return { ok: false, grund: 'Zu wenig Sternsplitter – es fehlen noch ✦ ' + (preis - st.splitter) + '.' };
      st.splitter -= preis;
      Spiel.speicher.schalteFrei(id);
      speichere();
      if (Spiel.sound) Spiel.sound.freigeschaltet();
      return { ok: true };
    },
    /** Laden geschlossen (oder online ein Accessoire gewechselt): neue Accessoires gleich auf der Karte zeigen. */
    ladenZu: function () { if (!istGast()) accessoires = Spiel.accessoires.koopWahl(); },

    /** Pausenmenü: Szene überspringen (nur am selben Gerät, online stimmen beide ab). */
    szeneUeberspringen: function () { if (szene && !online()) beendeSzene(); },

    /** Beim Verlassen (Hauptmenü): Stand speichern. */
    verlassen: function () { speichere(); this.aktiv = false; this.netzRolle = null; },

    neuesSpiel: function () { this.starte(this.geschummelt); },
    starteStufe: function () { },
    stufeNeuStarten: function () { if (istGast()) return; if (ort === 'level') starteLevel(z.id); else if (ort === 'volley') starteVolley(); },

    update: function (dt) {
      const ein = Spiel.koopEingabe;
      // Online-Gast: rechnet nicht selbst, schickt nur seine Eingabe an den Host
      if (istGast()) {
        const e = ein.lokal();
        if (Spiel.eingabe.nimmBestaetigung() && ort === 'szene') e.springen = true;   // Tippen aufs Bild = weiter
        Spiel.online.gastEingabe(e);
        return;
      }
      let e0, e1;
      if (this.netzRolle === 'host') { e0 = ein.lokal(); e1 = Spiel.online.nimmGastEingabe(); }
      else { e0 = ein.hole(0); e1 = ein.hole(1); }
      const tippen = Spiel.eingabe.nimmBestaetigung();
      this.rechenZeit = performance.now();
      if (ort === 'szene') {
        szene.t += dt;
        if (online()) {
          if (tippen) e0.springen = true;
          szeneStimme(0, e0);
          if (szene) szeneStimme(1, e1);
        } else if (tippen || e0.springen || e0.aktion || e1.springen || e1.aktion) szeneWeiter();
        return;
      }
      if (ort === 'level') {
        Spiel.StoryLevel.schritt(z, [e0, e1], dt);
        levelEreignisse(holeEreignisse());
        if (z.zustand === 'geschafft' && z.warten > 2 && (tippen || e0.springen || e1.springen || e0.aktion || e1.aktion)) beendeLevel();
        else if (z.zustand === 'verloren' && z.warten > S.level.neustartWarten) starteLevel(z.id);
        return;
      }
      if (ort === 'volley') {
        Spiel.StoryVolley.schritt(z, [e0, e1], dt);
        volleyEreignisse(holeEreignisse());
        if (z.zustand === 'ende' && z.warten > 2 && (tippen || e0.springen || e1.springen || e0.aktion || e1.aktion)) zurKarteVorHuette(1);
        return;
      }
      if (ort === 'karte') {
        Spiel.StoryKarte.schritt(z, [e0, e1], dt);
        const liste = holeEreignisse();
        sounds('karte', liste);
        liste.forEach(function (e) { if (e.typ === 'betreten') betrete(e.ort); });
      }
    },
    rechenZeit: 0,

    /** Was gezeichnet wird: { ort, z, szene } (beim Online-Gast geglättet). */
    anzeige: function () {
      if (istGast()) return geglaettet();
      return { ort: ort, z: z, szene: szene };
    },

    zeichne: function (ctx) {
      const d = this.anzeige();
      if (!d || !stand) return;
      const o = d.ort, dz = d.z;
      if (o === 'szene' && d.szene) {
        Spiel.storySzenen.zeichne(ctx, d.szene.name, d.szene.nr, d.szene.t, farben, accessoires);
        if (online()) zeichneAbstimmung(ctx, d.szene);
      } else if (o === 'level' && dz) Spiel.storyZeichneLevel(ctx, dz, { farben: farben, accessoires: accessoires });
      else if (o === 'volley' && dz) Spiel.storyZeichneVolley(ctx, dz, { farben: farben, accessoires: accessoires, belohnung: belohnung });
      else if (o === 'karte' && dz) {
        Spiel.storyZeichneKarte(ctx, dz, {
          farben: farben, accessoires: accessoires,
          levels: geschafft,
          fertig: function (welt) { return stand.freiBis > welt; },
        });
      }
    },

    kameraBasis: function () { const d = this.anzeige(); return d && d.ort === 'karte' && d.z ? d.z.kameraY : 0; },
    kameraZielY: function () {
      const d = this.anzeige();
      if (!d || !d.z) return C.hoehe / 2;
      if (d.ort === 'karte') return (d.z.spieler[0].y + d.z.spieler[1].y) / 2;
      if (d.ort === 'level') {
        const l = d.z.spieler.filter(function (sp) { return !sp.geist; });
        const liste = l.length ? l : d.z.spieler;
        return liste.reduce(function (s, sp) { return s + sp.y; }, 0) / liste.length;
      }
      return C.hoehe / 2;
    },

    /** Herzen oben: im Level die echten, auf der Karte sind beide immer voll. */
    herzReihen: function () {
      return [0, 1].map(function (nr) {
        return { leben: ort === 'level' && z ? z.leben[nr] : S.herzen, max: S.herzen, farbe: Spiel.farbwahl.palette(farbIds[nr]).ui, name: C.koop.spieler[nr].name };
      });
    },
    hudAufgabe: function () {
      return { name: 'Splitter', wert: '✦ ' + (kasse() ? kasse().splitter : 0), komplett: false };
    },

    /* ---------- Online (wie Spiel.koop / Spiel.endlos) ---------- */
    netzRolle: null,
    /** Host: Ereignisse (Sounds + Spielstand) seit dem letzten Abholen. */
    nimmGastEreignisse: function () { const l = fuerGast; fuerGast = []; return l; },
    /** Host: was der Gast braucht, um alles anzuzeigen. */
    netzDaten: function () {
      if (!stand) return null;
      const m = Spiel.ui.aktuell();
      return {
        ort: ort, z: ort === 'szene' ? null : z,
        szene: szene ? { name: szene.name, nr: szene.nr, t: szene.t, weiter: szene.weiter, weg: szene.weg } : null,
        stand: stand, farben: farbIds, acc: accessoires,
        menue: m === 'storyWelt' || m === 'storyLaden' || m === 'storyWarten' ? m : null,
        welt: Spiel.ui.storyWeltNr ? Spiel.ui.storyWeltNr() : 1,
        animZeit: z ? z.animZeit : 0,
      };
    },
    /** Gast: Das Spiel beginnt – der Zustand kommt gleich vom Host. */
    beginneGast: function (test) {
      Spiel.setzeAktivesSpiel(story);
      this.aktiv = true;
      this.geschummelt = !!test;
      meinStand = Spiel.speicher.story() || neuerStand();
      stand = null; z = null; szene = null; ort = 'karte';
      hostMenue = null;
      belohnung = 0;
      puffer = [];
      versatz = null;
    },
    /** Gast: Neuer Zustand vom Host (+ was seitdem passiert ist). */
    empfange: function (neu, ereignisse, hostZeit) {
      ort = neu.ort; z = neu.z; szene = neu.szene; stand = neu.stand;
      if (neu.farben && neu.farben.join() !== farbIds.join()) {
        farbIds = neu.farben.slice();
        farben = farbIds.map(function (id) { return Spiel.farbwahl.palette(id); });
      }
      accessoires = neu.acc || [null, null];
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
      (ereignisse || []).forEach(gastEreignis);
      // Menüs des Hosts mitzeigen (Level-Auswahl) bzw. wieder schließen
      const vorher = hostMenue;
      hostMenue = neu.menue;
      hostWelt = neu.welt || 1;
      Spiel.ui.storyHostMenue(hostMenue, vorher, hostWelt);
    },
  };

  /* ---------- Online-Gast: Ereignisse vom Host ---------- */
  function gastEreignis(e) {
    switch (e.typ) {
      case 'standLevel': {
        trageLevelEin(meinStand, e.id, e.sterne || [], e.splitter || [], Number(e.zeit) || 0);
        speichere();
        return;
      }
      case 'standVolley': belohnung = trageVolleyEin(meinStand, e.welt); speichere(); return;
      case 'standFrei': meinStand.freiBis = Math.max(meinStand.freiBis, Math.min(5, Number(e.freiBis) || 1)); speichere(); return;
      case 'standGesehen': if (meinStand.gesehen.indexOf(e.name) < 0) { meinStand.gesehen.push(e.name); speichere(); } return;
      case 'laden': Spiel.ui.zeigeLaden(); return;
    }
    sounds(e.wo, [e]);
  }

  /* ---------- Online-Gast: Bewegungen glätten (wie in koop-spiel.js) ----------
     Alles mit x/y wird zwischen den letzten zwei Zuständen überblendet. */
  const VERZOEGERUNG = 100;
  let puffer = [];
  let versatz = null;

  function geglaettet() {
    const jetzt = puffer[puffer.length - 1];
    if (!jetzt) return null;
    if (puffer.length < 2) return jetzt.z;
    const t = performance.now() - versatz - VERZOEGERUNG;
    let i = puffer.length - 2;
    while (i > 0 && puffer[i].t > t) i--;
    const a = puffer[i], b = puffer[i + 1];
    if (t <= a.t) return a.z;
    return mische(a.z, b.z, Math.min(1, (t - a.t) / Math.max(1, b.t - a.t)));
  }

  function mische(a, b, f) {
    if (a.ort !== b.ort) return b;
    const r = Object.assign({}, b);
    if (b.szene && a.szene && a.szene.nr === b.szene.nr && a.szene.name === b.szene.name) {
      r.szene = Object.assign({}, b.szene, { t: a.szene.t + (b.szene.t - a.szene.t) * f });
    }
    if (a.z && b.z && a.z.art === b.z.art && a.z.id === b.z.id && b.z.animZeit >= a.z.animZeit) r.z = mischeTief(a.z, b.z, f);
    return r;
  }

  const UEBERBLENDEN = { animZeit: true, kameraY: true, neigung: true };
  function mischeTief(a, b, f) {
    if (!a || !b || typeof b !== 'object' || typeof a !== 'object') return b;
    if (Array.isArray(b)) {
      if (!Array.isArray(a)) return b;
      if (b.length && b[0] && typeof b[0] === 'object' && b[0].id !== undefined) {
        const karte = {};
        a.forEach(function (o) { if (o) karte[o.id] = o; });
        return b.map(function (o) { return mischeTief(karte[o.id], o, f); });
      }
      if (a.length !== b.length) return b;
      return b.map(function (o, i) { return mischeTief(a[i], o, f); });
    }
    const r = {};
    const nah = typeof a.x === 'number' && typeof b.x === 'number' && typeof a.y === 'number' && typeof b.y === 'number' &&
      Math.abs(a.x - b.x) <= 40 && Math.abs(a.y - b.y) <= 40;
    Object.keys(b).forEach(function (k) {
      const v = b[k], w = a[k];
      if (typeof v === 'number' && typeof w === 'number') {
        r[k] = ((k === 'x' || k === 'y') && nah) || UEBERBLENDEN[k] ? w + (v - w) * f : v;
      } else if (v && typeof v === 'object') r[k] = mischeTief(w, v, f);
      else r[k] = v;
    });
    return r;
  }

  /* ---------- Online: Abstimmung in der Szene (oben im Bild) ---------- */
  function zeichneAbstimmung(ctx, sz) {
    const a = Spiel.ansicht || { kameraY: 0 };
    const y = a.kameraY + 8, rand = 14, breite = C.breite - 2 * rand;
    const name = function (nr) { return C.koop.spieler[nr].name; };
    const zeile = function (liste) {
      return [0, 1].map(function (nr) { return name(nr) + (liste && liste[nr] ? ' ✓' : ' …'); }).join('  ');
    };
    ctx.save();
    ctx.fillStyle = 'rgba(40, 28, 70, 0.72)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rand, y, breite, 44, 10); else ctx.rect(rand, y, breite, 44);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⇧ Weiter:', rand + 10, y + 18);
    ctx.fillText('✋ Überspringen:', rand + 10, y + 36);
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(zeile(sz.weiter), rand + breite - 10, y + 18);
    ctx.fillText(zeile(sz.weg), rand + breite - 10, y + 36);
    ctx.restore();
  }
})();
