/* =========================================================
   touch.js – Schwebender Joystick für Handy und Tablet.

   Wo der Daumen die LINKE Bildschirmhälfte berührt, erscheint der
   Joystick. Schieben = Richtung, ohne Absetzen frei wechselbar.
   - kleine tote Zone in der Mitte (kein versehentliches Laufen)
   - fast genau hoch/runter = klettern, sonst = laufen
   - zieht der Daumen weit weg, wandert der Joystick mit
   Die Richtung landet in Spiel.eingabe.joy und wird dort mit
   Tastatur und Knöpfen zusammengerechnet (siehe input.js).
   Der Sprung-Knopf rechts ist ein normaler data-taste-Knopf.
   Alle Werte: CONFIG.touch.
   ========================================================= */

(function () {
  'use strict';

  const T = Spiel.CONFIG.touch;
  const ein = Spiel.eingabe;
  const ebene = document.getElementById('spiel-ebene');
  const basis = document.getElementById('joystick');
  const knauf = document.getElementById('joystick-knauf');

  let finger = null;       // pointerId des Daumens, der gerade den Joystick hält
  let mx = 0, my = 0;      // Mitte des Joysticks (Bildschirm-Pixel)

  const radius = function () { return T.joystickGroesse / 2; };

  // Abstand zum Bildschirmrand, inklusive Notch/abgerundeter Ecken (aus CSS gemessen)
  function sicher(seite) {
    return parseFloat(getComputedStyle(ebene).getPropertyValue('--sicher-' + seite)) || 0;
  }

  /** Setzt die Joystick-Mitte, so dass er ganz auf dem Bildschirm bleibt. */
  function setzeMitte(x, y) {
    const r = radius() + 4;
    mx = Spiel.begrenze(x, r, window.innerWidth - r);
    my = Spiel.begrenze(y, r, window.innerHeight - r);
    basis.style.left = mx + 'px';
    basis.style.top = my + 'px';
  }

  /** Ruheplatz unten links: dort steht der Joystick halb durchsichtig als Hinweis. */
  function ruhePlatz() {
    const r = radius();
    setzeMitte(sicher('links') + T.randAbstand + r, window.innerHeight - sicher('unten') - T.randAbstand - r);
  }

  /** Daumen-Versatz -> Richtung. Nur EINE Achse gleichzeitig (laufen ODER klettern). */
  function setzeRichtung(dx, dy) {
    const j = ein.joy;
    const laenge = Math.hypot(dx, dy);
    j.links = j.rechts = j.hoch = j.runter = false;
    if (laenge >= radius() * T.toteZone) {
      const seitlich = Math.abs(dx) / laenge;                 // 0 = genau hoch/runter, 1 = genau seitlich
      if (seitlich <= Math.sin(T.kletterWinkel * Math.PI / 180)) {
        if (dy < 0) j.hoch = true; else j.runter = true;
      } else if (dx > 0) j.rechts = true;
      else j.links = true;
    }
    ein.aktualisiere();
  }

  function bewege(x, y) {
    let dx = x - mx, dy = y - my;
    const laenge = Math.hypot(dx, dy), weit = radius() * T.mitziehen;
    if (laenge > weit) {
      // Joystick wandert hinter dem Daumen her
      setzeMitte(x - dx / laenge * weit, y - dy / laenge * weit);
      dx = x - mx; dy = y - my;
    }
    // Knauf sitzt unter dem Daumen, aber höchstens am Rand des Joysticks
    const l = Math.hypot(dx, dy), f = l > radius() ? radius() / l : 1;
    knauf.style.transform = 'translate(' + (dx * f) + 'px, ' + (dy * f) + 'px)';
    setzeRichtung(dx, dy);
  }

  function loslassen() {
    if (finger === null) return;
    finger = null;
    basis.classList.remove('aktiv');
    knauf.style.transform = '';
    setzeRichtung(0, 0);
    ruhePlatz();
  }

  ebene.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;           // Knöpfe regeln das selbst
    ein._bestaetigen = true;                           // wie Tippen aufs Spielfeld
    if (finger !== null || e.clientX > window.innerWidth / 2) return;
    e.preventDefault();
    finger = e.pointerId;
    try { ebene.setPointerCapture(e.pointerId); } catch (f) { /* egal */ }
    setzeMitte(e.clientX, e.clientY);
    basis.classList.add('aktiv');
    // Einmal benutzt -> der Hinweis-Joystick unten links wird nicht mehr gebraucht
    // (so verdeckt er auf kleinen Handys nichts vom Spielfeld)
    document.body.classList.add('joystick-bekannt');
    bewege(e.clientX, e.clientY);
  });

  ebene.addEventListener('pointermove', function (e) {
    if (e.pointerId === finger) bewege(e.clientX, e.clientY);
  });

  function ende(e) { if (e.pointerId === finger) loslassen(); }
  ebene.addEventListener('pointerup', ende);
  ebene.addEventListener('pointercancel', ende);
  window.addEventListener('blur', loslassen);

  /* Vollbild beim Antippen von "Spielen" (geht nicht überall, z. B. nicht im
     iPhone-Safari – dort hilft "Zum Home-Bildschirm"). */
  Spiel.vollbild = function () {
    if (!ein.istTouch || document.fullscreenElement || document.webkitFullscreenElement) return;
    const el = document.documentElement;
    const f = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!f) return;
    try {
      const p = f.call(el, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(function () { /* abgelehnt – nicht schlimm */ });
    } catch (fehler) { /* nicht schlimm */ }
  };

  Spiel.touch = {
    loslassen: loslassen,
    ruhePlatz: ruhePlatz,
    aktiv: function () { return finger !== null; },
  };
})();
