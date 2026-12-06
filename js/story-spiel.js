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

  function neuerStand() {
    return { splitter: 0, freiBis: 1, levels: {}, huetten: {}, gesehen: [], pos: null };
  }

  function speichere() {
    if (!stand || story.geschummelt) return;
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
  function levelStand(id) {
    return stand.levels[id] || { sterne: [false, false, false], splitter: [false, false, false], bestzeit: 0 };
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
    const id = z.id, alt = levelStand(id);
    const sterne = Spiel.StoryLevel.sterne(z);
    let neu = 0;
    const splitter = alt.splitter.map(function (s, i) { if (z.splitter[i] && !s) neu++; return s || z.splitter[i]; });
    stand.levels[id] = {
      sterne: alt.sterne.map(function (s, i) { return s || sterne[i]; }),
      splitter: splitter,
      bestzeit: alt.bestzeit ? Math.min(alt.bestzeit, z.zeit) : z.zeit,
    };
    stand.splitter += neu;
    const welt = Number(id.split('-')[0]);
    zurKarteVorWelt(welt);
    // Boss besiegt (Level 5): die nächste Welt öffnet sich, vorher kommt eine Szene
    if (id === welt + '-5' && welt === stand.freiBis) {
      stand.freiBis = Math.min(5, welt + 1);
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
    const V = S.volley, schon = stand.huetten[welt] || 0;
    belohnung = Math.max(0, Math.min(V.belohnung, V.maxBelohnung - schon));
    stand.huetten[welt] = schon + belohnung;
    stand.splitter += belohnung;
    speichere();
  }

  function volleyEreignisse(liste) {
    const s = Spiel.sound;
    liste.forEach(function (e) {
      if (e.typ === 'sieg') volleyBelohnung(1);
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
    szene = { name: name, nr: 0, t: 0, danach: danach };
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
    s.danach();
    speichere();
  }

  /** Was auf der Karte betreten wurde. */
  function betrete(id) {
    const o = Spiel.StoryKarte.ort(id);
    if (!o) return;
    if (o.art === 'regenbogen') {
      // Endlos zu zweit – danach geht es über das Hauptmenü weiter
      speichere();
      Spiel.endlos.beginne(2);
      return;
    }
    if (o.art === 'laden') { speichere(); Spiel.ui.zeigeLaden(); return; }
    if (o.art === 'welt') { speichere(); Spiel.ui.zeigeWelt(o.welt); return; }
    if (o.art === 'huette' && o.welt === 1) { speichere(); starteVolley(); return; }
    // die anderen Hütten kommen später
    z.hinweis = { text: o.name + ' öffnet bald!', zeit: 2 };
  }

  const story = Spiel.story = {
    modus: 'story',
    aktiv: false,
    geschummelt: false,
    zuZweit: true,
    maxLeben: S.herzen,

    get zustand() { return 'spielen'; },
    get punkte() { return stand ? stand.splitter : 0; },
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
    get inSzene() { return ort === 'szene'; },
    get imLevel() { return ort === 'level' || ort === 'volley'; },

    /** Für die Level-Auswahl (ui.js): Liste der Level einer Welt mit Stand. */
    weltLevel: function (welt) {
      const liste = [];
      for (let nr = 1; nr <= 5; nr++) {
        const id = welt + '-' + nr, d = Spiel.STORY.level[id];
        liste.push({ id: id, nr: nr, name: d ? d.name : (nr === 5 ? 'Boss' : '???'), gibt: !!d, offen: !!d && levelOffen(id), stand: levelStand(id) });
      }
      return liste;
    },
    /** Level starten (aus der Level-Auswahl). */
    starteLevel: function (id) { if (levelOffen(id)) starteLevel(id); },
    /** Pausenmenü: Level verlassen, zurück zur Karte (nichts wird gewertet). */
    levelVerlassen: function () {
      if (ort === 'volley') { zurKarteVorHuette(1); speichere(); return; }
      if (ort === 'level') { const welt = Number(z.id.split('-')[0]); zurKarteVorWelt(welt); speichere(); } },

    modusDaten: function () { return S; },
    istLetzteStufe: function () { return false; },

    /** Story starten: gespeicherten Stand laden (oder neu beginnen). test = nichts speichern. */
    starte: function (test) {
      Spiel.setzeAktivesSpiel(story);
      this.aktiv = true;
      this.geschummelt = !!test;
      stand = Spiel.speicher.story() || neuerStand();
      farben = Spiel.speicher.koopFarben().map(function (id) { return Spiel.farbwahl.palette(id); });
      accessoires = Spiel.accessoires.koopWahl();
      if (stand.gesehen.indexOf('anfang') < 0) zeigeSzene('anfang', zurKarte);
      else zurKarte();
      speichere();
    },

    /** Laden: Accessoire id kaufen. Gibt {ok, grund} zurück. */
    kaufe: function (id) {
      const info = Spiel.accessoires.info(id);
      if (!info || !info.frei.laden) return { ok: false, grund: 'Das gibt es hier nicht.' };
      if (Spiel.speicher.istFrei(id)) return { ok: false, grund: 'Habt ihr schon!' };
      const preis = info.frei.laden;
      if (stand.splitter < preis) return { ok: false, grund: 'Zu wenig Sternsplitter – es fehlen noch ✦ ' + (preis - stand.splitter) + '.' };
      stand.splitter -= preis;
      Spiel.speicher.schalteFrei(id);
      speichere();
      if (Spiel.sound) Spiel.sound.freigeschaltet();
      return { ok: true };
    },
    /** Laden geschlossen: neue Accessoires gleich auf der Karte zeigen. */
    ladenZu: function () { accessoires = Spiel.accessoires.koopWahl(); },

    /** Pausenmenü: Szene überspringen. */
    szeneUeberspringen: function () { if (szene) beendeSzene(); },

    /** Beim Verlassen (Hauptmenü): Stand speichern. */
    verlassen: function () { speichere(); this.aktiv = false; },

    neuesSpiel: function () { this.starte(this.geschummelt); },
    starteStufe: function () { },
    stufeNeuStarten: function () { if (ort === 'level') starteLevel(z.id); else if (ort === 'volley') starteVolley(); },

    update: function (dt) {
      const e0 = Spiel.koopEingabe.hole(0), e1 = Spiel.koopEingabe.hole(1);
      const tippen = Spiel.eingabe.nimmBestaetigung();
      if (ort === 'szene') {
        szene.t += dt;
        if (tippen || e0.springen || e0.aktion || e1.springen || e1.aktion) szeneWeiter();
        return;
      }
      if (ort === 'level') {
        Spiel.StoryLevel.schritt(z, [e0, e1], dt);
        const liste = z.ereignisse;
        z.ereignisse = [];
        levelEreignisse(liste);
        if (z.zustand === 'geschafft' && z.warten > 2 && (tippen || e0.springen || e1.springen || e0.aktion || e1.aktion)) beendeLevel();
        else if (z.zustand === 'verloren' && z.warten > S.level.neustartWarten) starteLevel(z.id);
        return;
      }
      if (ort === 'volley') {
        Spiel.StoryVolley.schritt(z, [e0, e1], dt);
        const liste = z.ereignisse;
        z.ereignisse = [];
        volleyEreignisse(liste);
        if (z.zustand === 'ende' && z.warten > 2 && (tippen || e0.springen || e1.springen || e0.aktion || e1.aktion)) zurKarteVorHuette(1);
        return;
      }
      if (ort === 'karte') {
        Spiel.StoryKarte.schritt(z, [e0, e1], dt);
        const liste = z.ereignisse;
        z.ereignisse = [];
        liste.forEach(function (e) {
          if (e.typ === 'betreten') { if (Spiel.sound) Spiel.sound.zielFrei(); betrete(e.ort); }
          else if (e.typ === 'gesperrt' && Spiel.sound) Spiel.sound.hebelZurueck();
        });
      }
    },

    zeichne: function (ctx) {
      if (ort === 'szene' && szene) Spiel.storySzenen.zeichne(ctx, szene.name, szene.nr, szene.t, farben, accessoires);
      else if (ort === 'level' && z) Spiel.storyZeichneLevel(ctx, z, { farben: farben, accessoires: accessoires });
      else if (ort === 'volley' && z) Spiel.storyZeichneVolley(ctx, z, { farben: farben, accessoires: accessoires, belohnung: belohnung });
      else if (ort === 'karte' && z) {
        Spiel.storyZeichneKarte(ctx, z, {
          farben: farben, accessoires: accessoires,
          levels: geschafft,
          fertig: function (welt) { return stand.freiBis > welt; },
        });
      }
    },

    kameraBasis: function () { return ort === 'karte' && z ? z.kameraY : 0; },
    kameraZielY: function () {
      if (ort === 'karte' && z) return (z.spieler[0].y + z.spieler[1].y) / 2;
      if (ort === 'level' && z) {
        const l = z.spieler.filter(function (sp) { return !sp.geist; });
        const liste = l.length ? l : z.spieler;
        return liste.reduce(function (s, sp) { return s + sp.y; }, 0) / liste.length;
      }
      return C.hoehe / 2;
    },

    /** Herzen oben: im Level die echten, auf der Karte sind beide immer voll. */
    herzReihen: function () {
      const f = Spiel.speicher.koopFarben();
      return [0, 1].map(function (nr) {
        return { leben: ort === 'level' && z ? z.leben[nr] : S.herzen, max: S.herzen, farbe: Spiel.farbwahl.palette(f[nr]).ui, name: C.koop.spieler[nr].name };
      });
    },
    hudAufgabe: function () {
      return { name: 'Splitter', wert: '✦ ' + (stand ? stand.splitter : 0), komplett: false };
    },
  };
})();
