/* =========================================================
   koop-eingabe.js – Tasten -> abstrakte Aktionen PRO SPIELER.

   Für jeden Spieler gibt es ein einfaches Objekt:
     { links, rechts, hoch, runter,   // werden gehalten
       springen, aktion,              // wurde seit dem letzten Abholen gedrückt (einmal)
       aktionHalten }                 // Aktionstaste wird gerade gehalten (z. B. zum Rühren)
   Die Spiellogik (koop-logik.js) bekommt NUR diese Objekte.
   Beim Online-Spiel schickt das zweite Gerät später genau so ein
   Objekt übers Netz – an der Logik muss dann nichts geändert werden.

   Welche Taste was macht, steht in tastenbelegung.js (Standard: CONFIG.koop.spieler[n].tasten).
   Spieler 1 (Lilu) kann zusätzlich die Handy-Steuerung benutzen:
   Joystick, Sprung-Knopf und Aktions-Knopf (siehe touch.js/input.js).
   ========================================================= */

(function () {
  'use strict';

  const K = Spiel.CONFIG.koop;
  const RICHTUNGEN = ['links', 'rechts', 'hoch', 'runter'];

  // Welche Taste zu welchem Spieler und welcher Aktion gehört, weiß tastenbelegung.js
  // (Standard aus config.js oder eigene Belegung aus dem Menü).
  // Beim Drücken merken wir uns die Zuordnung pro Tastenposition – so wird beim
  // Loslassen sicher dieselbe Taste wieder freigegeben (auch wenn Shift sich geändert hat).
  const gedrueckteTasten = {};   // e.code bzw. Zeichen -> { spieler, aktion }
  function schluessel(e) { return e.code && e.code !== 'Unidentified' ? e.code : 'zeichen:' + String(e.key).toLowerCase(); }

  function leererZustand() {
    return { links: false, rechts: false, hoch: false, runter: false, springen: false, aktion: false, aktionHalten: false };
  }
  const gehalten = K.spieler.map(function () { return {}; });   // pro Spieler: Aktion -> true
  const gedrueckt = K.spieler.map(function () { return { springen: false, aktion: false }; });

  window.addEventListener('keydown', function (e) {
    if (!Spiel.koopEingabe.aktiv || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') return;
    const z = Spiel.tasten.finde(e);
    if (!z) return;
    e.preventDefault();
    gedrueckteTasten[schluessel(e)] = z;
    if (!e.repeat && (z.aktion === 'springen' || z.aktion === 'aktion')) gedrueckt[z.spieler][z.aktion] = true;
    gehalten[z.spieler][z.aktion] = true;
  });

  window.addEventListener('keyup', function (e) {
    const k = schluessel(e);
    const z = gedrueckteTasten[k] || Spiel.tasten.finde(e);
    delete gedrueckteTasten[k];
    if (z) gehalten[z.spieler][z.aktion] = false;
  });

  function allesLoslassen() {
    gehalten.forEach(function (g) { Object.keys(g).forEach(function (a) { g[a] = false; }); });
    Object.keys(gedrueckteTasten).forEach(function (k) { delete gedrueckteTasten[k]; });
  }
  window.addEventListener('blur', allesLoslassen);

  Spiel.koopEingabe = {
    aktiv: false,    // nur während eines Koop-Spiels werden die Koop-Tasten abgefangen

    /** Holt die Eingabe von Spieler nr (0 = Lilu, 1 = Blubb) ab. */
    hole: function (nr) {
      const e = leererZustand(), h = gehalten[nr], d = gedrueckt[nr];
      RICHTUNGEN.forEach(function (r) { e[r] = !!h[r]; });
      e.springen = d.springen;
      e.aktion = d.aktion;
      e.aktionHalten = !!h.aktion;
      d.springen = d.aktion = false;
      // Spieler 1 darf auch per Touch spielen (Joystick + Knöpfe)
      if (nr === 0) {
        const t = Spiel.eingabe;
        RICHTUNGEN.forEach(function (r) { e[r] = e[r] || t.joy[r]; });
        if (t.nimmSprung()) e.springen = true;
        if (t.nimmAktion()) e.aktion = true;
        if (t.aktionGehalten()) e.aktionHalten = true;
      }
      return e;
    },

    /**
     * Online: Alles, was an DIESEM Gerät gedrückt wird, steuert die eigene Figur –
     * die Tasten von Lilu UND Blubb, Pfeiltasten/Leertaste und die Handy-Steuerung.
     */
    lokal: function () {
      const a = this.hole(0), b = this.hole(1), t = Spiel.eingabe;
      const e = leererZustand();
      RICHTUNGEN.forEach(function (r) { e[r] = a[r] || b[r] || !!t[r]; });
      e.springen = a.springen || b.springen || t.nimmSprung();
      e.aktion = a.aktion || b.aktion;
      e.aktionHalten = a.aktionHalten || b.aktionHalten;
      return e;
    },

    /** Vergisst alle "gedrückt"-Ereignisse (z. B. wenn ein Menü geschlossen wird). */
    leeren: function () {
      gedrueckt.forEach(function (d) { d.springen = d.aktion = false; });
      allesLoslassen();     // auch gehaltene Tasten vergessen (sonst kann eine Taste "hängen bleiben")
      Spiel.eingabe.leeren();
    },
  };
})();
