/* =========================================================
   story-spiel.js – Verbindungsstück für den Story-Modus
   "Die Sternenlicht-Splitter" (immer zu zweit).

   Wechselt zwischen den "Orten":
     szene   Bild-Szene mit Sprechblasen (story-szenen.js)
     karte   Weltkarte zum Herumlaufen (story-karte.js)
   (Level, Laden und Minispiele kommen in den nächsten Schritten dazu.)

   Gleiche Schnittstelle wie Spiel.koop / Spiel.endlos, damit
   Hauptschleife, Menüs und Anzeige damit umgehen können.
   Der Spielstand (stand) wird in storage.js unter "story" gespeichert.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const S = C.story;

  let stand = null;       // Spielstand (siehe storage.js: bereinigeStory)
  let ort = 'karte';      // 'szene' | 'karte'
  let z = null;           // Zustand des aktuellen Ortes (Karte, später Level ...)
  let szene = null;       // { name, nr, t, danach }
  let farben = null;      // Paletten [Lilu, Blubb]
  let accessoires = [null, null];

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
    // Welten und Hütten kommen in den nächsten Schritten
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
    get leben() { return S.herzen * 2; },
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
    stufeNeuStarten: function () { },

    update: function (dt) {
      const e0 = Spiel.koopEingabe.hole(0), e1 = Spiel.koopEingabe.hole(1);
      const tippen = Spiel.eingabe.nimmBestaetigung();
      if (ort === 'szene') {
        szene.t += dt;
        if (tippen || e0.springen || e0.aktion || e1.springen || e1.aktion) szeneWeiter();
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
      return C.hoehe / 2;
    },

    /** Herzen oben: auf der Karte sind beide immer voll. */
    herzReihen: function () {
      const f = Spiel.speicher.koopFarben();
      return [0, 1].map(function (nr) {
        return { leben: S.herzen, max: S.herzen, farbe: Spiel.farbwahl.palette(f[nr]).ui, name: C.koop.spieler[nr].name };
      });
    },
    hudAufgabe: function () {
      return { name: 'Splitter', wert: '✦ ' + (stand ? stand.splitter : 0), komplett: false };
    },
  };
})();
