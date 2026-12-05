/* =========================================================
   main.js – Startet das Spiel, passt das Layout an die
   Bildschirmgröße an und betreibt die Spielschleife.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const leinwand = document.getElementById('leinwand');
  const ctx = leinwand.getContext('2d');
  let skalierung = 1;

  /* ---------- Layout ----------
     Hochformat: Anzeige oben, Spielfeld, Touch-Knöpfe unten.
     Querformat: Anzeige/Knöpfe links und rechts neben dem Spielfeld. */
  const el = function (id) { return document.getElementById(id); };

  function layout() {
    const vb = window.innerWidth, vh = window.innerHeight;
    const touch = Spiel.eingabe.istTouch;
    const hoch = vh >= vb;
    const body = document.body;
    body.classList.toggle('hoch', hoch);
    body.classList.toggle('quer', !hoch);
    body.classList.toggle('touch', touch);

    // Bausteine an die richtige Stelle verschieben
    if (hoch) {
      el('hud-oben').appendChild(el('hud'));
      el('steuerung').appendChild(el('pad-links'));
      el('steuerung').appendChild(el('pad-rechts'));
    } else {
      el('links').appendChild(el('hud'));
      el('links').appendChild(el('pad-links'));
      el('rechts').appendChild(el('pad-rechts'));
    }

    const verhaeltnis = C.breite / C.hoehe;   // 3:4
    let breite, knopf;
    if (hoch) {
      const hudHoehe = el('hud-oben').offsetHeight;
      const steuerHoehe = touch ? Spiel.begrenze(vh * 0.25, 150, 230) : 0;
      breite = Math.min(vb, (vh - hudHoehe - steuerHoehe - 4) * verhaeltnis);
      // Knopfgröße: passt in die Höhe des Knopfbereichs und in die Bildschirmbreite
      knopf = Spiel.begrenze(Math.min((vh - hudHoehe - breite / verhaeltnis - 20) / 3.3, vb / 7), 44, 70);
    } else {
      const seiteMin = touch ? 150 : 170;
      breite = Math.min((vh - 16) * verhaeltnis, vb - 2 * seiteMin);
      if (breite < 200) breite = Math.min((vh - 16) * verhaeltnis, vb);
      const seite = (vb - breite) / 2;
      // Das Steuerkreuz (3 Knöpfe hoch) muss unter die Anzeige passen
      const platzUnterHud = vh - el('hud').offsetHeight - 40;
      knopf = Spiel.begrenze(Math.min(seite / 3.4, platzUnterHud / 3.2), 36, 70);
    }
    breite = Math.floor(breite);
    const hoehe = Math.floor(breite / verhaeltnis);
    document.querySelectorAll('.pad').forEach(function (p) { p.style.setProperty('--k', knopf + 'px'); });

    // Canvas: sichtbare Größe (CSS) und echte Pixel (für scharfe Darstellung)
    const dpr = window.devicePixelRatio || 1;
    leinwand.style.width = breite + 'px';
    leinwand.style.height = hoehe + 'px';
    leinwand.width = Math.round(breite * dpr);
    leinwand.height = Math.round(hoehe * dpr);
    skalierung = leinwand.width / C.breite;
    el('rahmen').style.setProperty('--s', (breite / C.breite).toFixed(3));  // für die Menü-Schriftgröße
  }

  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', layout);
  Spiel.eingabe.beiTouchErkannt = layout;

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
    if (Spiel.ui.offen()) {
      rest = 0;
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

    ctx.setTransform(skalierung, 0, 0, skalierung, 0, 0);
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
