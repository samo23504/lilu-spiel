/* =========================================================
   input.js – Tastatur und Touch-Knöpfe werden hier zu einer
   einheitlichen Eingabe zusammengefasst. Der Rest des Spiels
   fragt nur noch Spiel.eingabe.links / .rechts / ... ab.
   ========================================================= */

(function () {
  'use strict';

  // Welche Taste löst welche Aktion aus (e.code = Position auf der Tastatur)
  const TASTEN = {
    ArrowLeft: 'links',  KeyA: 'links',
    ArrowRight: 'rechts', KeyD: 'rechts',
    ArrowUp: 'hoch',     KeyW: 'hoch',
    ArrowDown: 'runter', KeyS: 'runter',
    Space: 'sprung',
    Enter: 'bestaetigen',
  };

  const gedrueckt = new Set();      // gerade gehaltene Tastatur-Aktionen
  const touchHalter = {};           // Aktion -> Menge der Finger (pointerId), die den Knopf halten

  const eingabe = Spiel.eingabe = {
    links: false, rechts: false, hoch: false, runter: false,
    istTouch: window.matchMedia && window.matchMedia('(pointer: coarse)').matches,
    beiTouchErkannt: null,          // main.js hängt sich hier ein, um das Layout anzupassen
    joy: { links: false, rechts: false, hoch: false, runter: false }, // Richtung des Joysticks (js/touch.js)

    // "Einmal-Ereignisse": werden gesetzt und vom Spiel abgeholt
    _sprung: false,
    _aktion: false,                 // Aktions-Knopf (nur im Koop-Modus sichtbar)
    _bestaetigen: false,

    /** Gibt true zurück, wenn seit dem letzten Abholen Springen gedrückt wurde. */
    nimmSprung: function () { const s = this._sprung; this._sprung = false; return s; },

    /** Wie nimmSprung, für den Aktions-Knopf. */
    nimmAktion: function () { const a = this._aktion; this._aktion = false; return a; },

    /** Wird der Aktions-Knopf gerade gehalten? */
    aktionGehalten: function () { return !!(touchHalter.aktion && touchHalter.aktion.size > 0); },

    /** Vergisst alle Einmal-Ereignisse (z. B. wenn ein Menü geschlossen wird). */
    leeren: function () { this._sprung = false; this._aktion = false; this._bestaetigen = false; },

    /** Springen, Enter oder Tippen zählt als Bestätigung. */
    nimmBestaetigung: function () {
      const b = this._bestaetigen || this._sprung;
      this._bestaetigen = false; this._sprung = false;
      return b;
    },
  };

  // Rechnet den Zustand aus Tastatur + Touch-Knöpfen + Joystick zusammen
  function aktualisiere() {
    ['links', 'rechts', 'hoch', 'runter'].forEach(function (a) {
      const touch = touchHalter[a] && touchHalter[a].size > 0;
      eingabe[a] = gedrueckt.has(a) || touch || eingabe.joy[a];
    });
  }
  eingabe.aktualisiere = aktualisiere;

  /* ---------- Tastatur ---------- */
  window.addEventListener('keydown', function (e) {
    // Im Koop-Modus gehören die Tasten koop-eingabe.js (eigene Belegung pro Spieler).
    // Sonst könnte z. B. eine Taste von Blubb auch Lilu springen lassen.
    if (Spiel.koopEingabe && Spiel.koopEingabe.aktiv) return;
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') return;   // Tippen in ein Textfeld (Raum-Code)
    const aktion = TASTEN[e.code];
    if (!aktion) return;
    e.preventDefault();                     // verhindert Scrollen der Seite
    if (!e.repeat) {
      if (aktion === 'sprung') eingabe._sprung = true;
      if (aktion === 'bestaetigen') eingabe._bestaetigen = true;
    }
    gedrueckt.add(aktion);
    aktualisiere();
  });

  window.addEventListener('keyup', function (e) {
    const aktion = TASTEN[e.code];
    if (!aktion) return;
    gedrueckt.delete(aktion);
    aktualisiere();
  });

  // Fenster verliert den Fokus -> alle Tasten loslassen (sonst läuft Lilu weiter)
  window.addEventListener('blur', function () {
    gedrueckt.clear();
    Object.keys(touchHalter).forEach(function (a) { touchHalter[a].clear(); });
    aktualisiere();
  });

  /* ---------- Touch ---------- */
  function touchErkannt() {
    if (!eingabe.istTouch) {
      eingabe.istTouch = true;
      if (eingabe.beiTouchErkannt) eingabe.beiTouchErkannt();
    }
  }
  window.addEventListener('touchstart', touchErkannt, { passive: true });

  // Jeder Knopf mit data-taste="..." wird zur Taste
  document.querySelectorAll('[data-taste]').forEach(function (knopf) {
    const aktion = knopf.dataset.taste;
    touchHalter[aktion] = new Set();

    function loslassen(e) {
      touchHalter[aktion].delete(e.pointerId);
      if (touchHalter[aktion].size === 0) knopf.classList.remove('aktiv');
      aktualisiere();
    }

    knopf.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (e.pointerType === 'touch') touchErkannt();
      touchHalter[aktion].add(e.pointerId);
      knopf.classList.add('aktiv');
      if (aktion === 'sprung') eingabe._sprung = true;
      if (aktion === 'aktion') eingabe._aktion = true;
      aktualisiere();
    });
    knopf.addEventListener('pointerup', loslassen);
    knopf.addEventListener('pointercancel', loslassen);
    knopf.addEventListener('pointerleave', loslassen);
  });

  // Tippen aufs Spielfeld = Bestätigen (z. B. nach "Game Over")
  document.getElementById('leinwand').addEventListener('pointerdown', function () {
    eingabe._bestaetigen = true;
  });

  // Langes Drücken soll kein Menü öffnen
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
})();
