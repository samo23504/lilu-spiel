/* =========================================================
   main.js – Startet das Spiel, passt das Layout an die
   Bildschirmgröße an und betreibt die Spielschleife.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const leinwand = document.getElementById('leinwand');
  const ctx = leinwand.getContext('2d');

  /* Wie das Spielfeld (360×480) auf dem Bildschirm liegt:
       k        echte Bildpunkte pro Spielfeld-Pixel
       s        Bildschirm-Pixel (CSS) pro Spielfeld-Pixel
       offX/Y   wo die linke obere Ecke des Spielfelds liegt (CSS-Pixel)
       sichtH   so viel Spielfeld-Höhe ist gleichzeitig sichtbar
       kamera   true = Spielfeld ist höher als der Bildschirm, die Kamera folgt Lilu
       kameraY  oberster sichtbarer Spielfeld-Punkt */
  const ansicht = Spiel.ansicht = { k: 1, s: 1, offX: 0, offY: 0, sichtH: C.hoehe, kamera: false, kameraY: 0 };

  /* ---------- Layout ----------
     PC (keine Touch-Bedienung):
       Hochformat: Anzeige oben, darunter das Spielfeld.
       Querformat: Anzeige links und Tasten-Hilfe rechts neben dem Spielfeld.
     Handy/Tablet: Spielfeld im Vollbild, Anzeige und Steuerung liegen darüber.
       Hochformat: Spielfeld so breit wie der Bildschirm, unten bleibt Platz für die Daumen
                   (bei kurzen Handys liegt dort der Rest des Spielfelds, die Kamera scrollt).
       Querformat: Spielfeld in der Mitte so groß wie möglich, links/rechts Platz für die Daumen.
       Passt die Höhe nicht, folgt die Kamera Lilu nach oben und unten. */
  const el = function (id) { return document.getElementById(id); };

  function layout() {
    const vb = window.innerWidth, vh = window.innerHeight;
    const touch = Spiel.eingabe.istTouch;
    const hoch = vh >= vb;
    const body = document.body;
    body.classList.toggle('hoch', hoch);
    body.classList.toggle('quer', !hoch);
    body.classList.toggle('touch', touch);
    if (touch) layoutTouch(vb, vh, hoch);
    else layoutPC(vb, vh, hoch);
    if (Spiel.touch) Spiel.touch.ruhePlatz();
  }

  function layoutPC(vb, vh, hoch) {
    el(hoch ? 'hud-oben' : 'links').appendChild(el('hud'));
    const verhaeltnis = C.breite / C.hoehe;   // 3:4
    let breite;
    if (hoch) {
      breite = Math.min(vb, (vh - el('hud-oben').offsetHeight - 4) * verhaeltnis);
    } else {
      breite = Math.min((vh - 16) * verhaeltnis, vb - 2 * 170);
      if (breite < 200) breite = Math.min((vh - 16) * verhaeltnis, vb);
    }
    breite = Math.floor(breite);
    const hoehe = Math.floor(breite / verhaeltnis);
    setzeLeinwand(breite, hoehe);
    ansicht.k = leinwand.width / C.breite;
    ansicht.s = breite / C.breite;
    ansicht.offX = 0; ansicht.offY = 0;
    ansicht.sichtH = C.hoehe;
    ansicht.kamera = false;
    el('rahmen').style.setProperty('--s', ansicht.s.toFixed(3));  // für die Menü-Schriftgröße
  }

  function layoutTouch(vb, vh, hoch) {
    const T = C.touch;
    el('touch-hud').appendChild(el('hud'));
    setzeLeinwand(vb, vh);
    let s, oben, platz;
    if (hoch) {
      s = vb / C.breite;
      oben = el('touch-hud').offsetHeight;   // Anzeige-Leiste oben (mit Platz für die Notch)
      platz = vh - oben - T.daumenZone;      // darunter bleibt Platz für die Daumen
    } else {
      s = Math.min(vb * T.querBreite / C.breite, vh / (C.hoehe * T.querSichtbar));
      oben = 0;
      platz = vh;
    }
    const weltHoehe = C.hoehe * s;
    ansicht.s = s;
    ansicht.k = s * (window.devicePixelRatio || 1);
    ansicht.offX = (vb - C.breite * s) / 2;
    ansicht.kamera = weltHoehe > platz + 0.5;
    ansicht.sichtH = Math.min(C.hoehe, platz / s);
    // Passt alles: hochkant oben anlegen (unten bleibt Platz für die Daumen), quer mittig
    ansicht.offY = ansicht.kamera || hoch ? oben : oben + (platz - weltHoehe) / 2;
    if (!ansicht.kamera) ansicht.kameraY = 0;
    else ansicht.kameraY = Spiel.begrenze(ansicht.kameraY, 0, C.hoehe - ansicht.sichtH);
    // Für das CSS: Breite der freien Seitenstreifen (dort sitzen im Querformat Anzeige und Knöpfe)
    el('touch-ebene').style.setProperty('--seite', Math.max(0, ansicht.offX) + 'px');
    el('touch-ebene').style.setProperty('--joy', T.joystickGroesse + 'px');
    el('touch-ebene').style.setProperty('--sprung', T.sprungGroesse + 'px');
    el('touch-ebene').style.setProperty('--rand', T.randAbstand + 'px');
    el('rahmen').style.setProperty('--s', Math.min(vb / C.breite, vh / 440).toFixed(3));
  }

  // Canvas: sichtbare Größe (CSS) und echte Pixel (für scharfe Darstellung)
  function setzeLeinwand(breite, hoehe) {
    const dpr = window.devicePixelRatio || 1;
    leinwand.style.width = breite + 'px';
    leinwand.style.height = hoehe + 'px';
    leinwand.width = Math.round(breite * dpr);
    leinwand.height = Math.round(hoehe * dpr);
  }

  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', layout);
  document.addEventListener('fullscreenchange', layout);
  Spiel.eingabe.beiTouchErkannt = layout;

  /* ---------- Kamera: folgt Lilu sanft nach oben und unten ----------
     Bei einer neuen Stufe springt sie sofort an die richtige Stelle. */
  let kameraLevel = null;
  function aktualisiereKamera(dt) {
    if (!ansicht.kamera) { ansicht.kameraY = 0; return; }
    const g = Spiel.game, sp = g.spieler;
    const ziel = Spiel.begrenze(sp.y - ansicht.sichtH * C.touch.kameraLilu, 0, C.hoehe - ansicht.sichtH);
    if (g.level !== kameraLevel) { ansicht.kameraY = ziel; kameraLevel = g.level; }
    else ansicht.kameraY += (ziel - ansicht.kameraY) * (1 - Math.exp(-dt * C.touch.kameraTempo));
  }

  /* ---------- Anzeige (HUD): nur ändern, wenn sich etwas ändert ---------- */
  const hudWerte = {};
  function setzeHud(id, wert) {
    if (hudWerte[id] === wert) return;
    hudWerte[id] = wert;
    el(id).textContent = wert;
  }
  function aktualisiereHud() {
    const g = Spiel.game;
    // Countdown: ab 10 Sekunden rot und pulsierend
    setzeHud('hud-zeit', String(Math.ceil(g.zeitRest)));
    el('hud-zeit').classList.toggle('knapp', g.zeitRest <= 10);
    setzeHud('hud-stufe', String(g.stufeIndex + 1));
    setzeHud('hud-punkte', String(g.punkte));
    setzeHud('hud-eis', g.eisGesammelt() + '/' + C.eis.anzahl);
    el('hud-eis').classList.toggle('komplett', g.zielFrei);
    // Volle Herzen = übrige Leben, leere Herzen = verlorene Leben
    const voll = '♥'.repeat(g.leben);
    const leer = '♡'.repeat(Math.max(0, C.spieler.startLeben - g.leben));
    const vorher = hudWerte['hud-leben'];
    setzeHud('hud-leben', voll + leer);
    // Leben verloren -> Anzeige blinkt kurz rot auf
    if (vorher !== undefined && vorher !== hudWerte['hud-leben'] && g.zustand === 'getroffen') {
      const anzeige = el('hud-leben');
      anzeige.classList.remove('verloren');
      void anzeige.offsetWidth;            // Trick: startet die CSS-Animation neu
      anzeige.classList.add('verloren');
    }
  }

  /* ---------- Spielschleife ----------
     requestAnimationFrame zeichnet so oft der Bildschirm kann.
     Die Physik läuft in festen 1/120-Sekunden-Schritten, damit das
     Spiel auf jedem Bildschirm gleich schnell ist. */
  let letzteZeit = performance.now();
  let rest = 0;
  Spiel.fps = 60;

  function bild(jetzt) {
    let dt = (jetzt - letzteZeit) / 1000;
    letzteZeit = jetzt;
    if (dt > 0) Spiel.fps = Spiel.fps * 0.95 + (1 / dt) * 0.05;
    if (dt > 0.1) dt = 0.1;            // nach Tab-Wechsel nicht "vorspulen"

    // Ist ein Menü offen (Start, Pause, ...), steht das Spiel still
    const menueOffen = Spiel.ui.offen();
    document.body.classList.toggle('menue-offen', menueOffen);   // versteckt die Touch-Steuerung
    if (menueOffen) {
      rest = 0;
      if (Spiel.touch.aktiv()) Spiel.touch.loslassen();
    } else {
      rest += dt;
      while (rest >= C.physikSchritt) {
        Spiel.game.update(C.physikSchritt);
        rest -= C.physikSchritt;
      }
    }
    Spiel.ui.pruefeSpielzustand();
    // Schwer-Modus: auch der Seitenhintergrund wird rot (siehe style.css)
    document.body.classList.toggle('schwer', Spiel.game.modusDaten().look === 'lava');

    aktualisiereKamera(dt);
    // Alles löschen (am Handy liegt neben/unter dem Spielfeld der Seiten-Hintergrund),
    // dann in Spielfeld-Koordinaten zeichnen – verschoben um Rand und Kamera.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, leinwand.width, leinwand.height);
    const dpr = ansicht.k / ansicht.s;
    ctx.setTransform(ansicht.k, 0, 0, ansicht.k, Math.round(ansicht.offX * dpr),
                     Math.round((ansicht.offY - ansicht.kameraY * ansicht.s) * dpr));
    Spiel.zeichne(ctx, Spiel.game);
    aktualisiereHud();
    requestAnimationFrame(bild);
  }

  /* ---------- Debug-Hilfe: Taste 1–5 startet die Stufe direkt ---------- */
  if (Spiel.DEBUG) {
    window.addEventListener('keydown', function (e) {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= Spiel.game.modusDaten().stufen.length && !Spiel.ui.offen()) {
        Spiel.game.geschummelt = true;   // übersprungene Stufen -> dieses Spiel wird nicht gespeichert
        Spiel.game.starteStufe(n - 1);
      }
    });
  }

  layout();
  Spiel.ui.zeigeStart();   // das Spiel beginnt mit dem Startbildschirm
  requestAnimationFrame(bild);
})();
