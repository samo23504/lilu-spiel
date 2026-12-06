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
       kameraY  oberster sichtbarer Spielfeld-Punkt
       kulisse  Bereich (in Spielfeld-Koordinaten), den der Hintergrund füllen muss,
                damit das ganze Fenster ohne Rand bemalt ist (auch links/rechts/unten
                neben dem eigentlichen Spielfeld) */
  const ansicht = Spiel.ansicht = {
    k: 1, s: 1, offX: 0, offY: 0, sichtH: C.hoehe, kamera: false, kameraY: 0,
    kulisse: { x0: 0, y0: 0, x1: C.breite, y1: C.hoehe },
  };

  /* ---------- Layout ----------
     Das Spielbild füllt IMMER das ganze Fenster; Himmel, Hügel und Lava
     laufen bis an alle Ränder weiter. Darin liegt das Spielfeld:
       PC:              ganz sichtbar und so groß wie möglich, in der Mitte.
       Handy hochkant:  so breit wie der Bildschirm, unten bleibt Platz für die Daumen
                        (bei kurzen Handys liegt dort der Rest des Spielfelds, die Kamera scrollt).
       Handy quer:      in der Mitte so groß wie möglich, links/rechts Platz für die Daumen.
     Passt die Höhe nicht, folgt die Kamera Lilu nach oben und unten.
     Die Anzeige (Leben, Zeit, ...) liegt direkt im Bild: an der Seite neben dem
     Spielfeld, wenn dort Platz ist – sonst als Zeile oben. */
  const el = function (id) { return document.getElementById(id); };

  function layout() {
    const vb = window.innerWidth, vh = window.innerHeight;
    const touch = Spiel.eingabe.istTouch;
    const hoch = vh >= vb;
    const T = C.touch;
    const body = document.body;
    body.classList.toggle('hoch', hoch);
    body.classList.toggle('quer', !hoch);
    body.classList.toggle('touch', touch);
    setzeLeinwand(vb, vh);

    // 1) Vergrößerung, wenn die Anzeige an der Seite sitzen kann
    let unten = touch && hoch ? T.daumenZone : 0;   // freier Platz unten für die Daumen
    let s = groesse(vb, vh, 0, unten, touch, hoch);
    let offX = (vb - C.breite * s) / 2;

    // 2) Zu wenig Platz an der Seite? Dann Anzeige als Zeile oben, Spielfeld darunter
    const seitlich = offX >= C.hudSeiteMin;
    body.classList.toggle('hud-seite', seitlich);
    body.classList.toggle('hud-oben', !seitlich);
    let oben = 0;
    if (!seitlich) {
      const hud = el('hud');
      oben = hud.offsetTop + hud.offsetHeight + 4;
      s = groesse(vb, vh, oben, unten, touch, hoch);
      offX = (vb - C.breite * s) / 2;
    }
    el('spiel-ebene').style.setProperty('--hud-breite', Math.max(0, offX - 20) + 'px');

    const platz = vh - oben - unten;
    const weltHoehe = C.hoehe * s;
    ansicht.s = s;
    ansicht.k = s * (window.devicePixelRatio || 1);
    ansicht.offX = offX;
    ansicht.kamera = weltHoehe > platz + 0.5;
    ansicht.sichtH = Math.min(C.hoehe, platz / s);
    // Passt alles: am Handy hochkant oben anlegen (unten bleibt Platz für die Daumen), sonst mittig
    ansicht.offY = ansicht.kamera || (touch && hoch) ? oben : oben + (platz - weltHoehe) / 2;
    if (!ansicht.kamera) ansicht.relY = 0;
    else ansicht.relY = Spiel.begrenze(ansicht.relY || 0, 0, C.hoehe - ansicht.sichtH);
    const g = Spiel.spiel;
    ansicht.kameraY = (g && g.kameraBasis ? g.kameraBasis() : 0) + ansicht.relY;

    // Bereich, den der Hintergrund bemalen muss (für jede mögliche Kamera-Stellung)
    const k = ansicht.kulisse;
    k.x0 = -offX / s;
    k.x1 = (vb - offX) / s;
    k.y0 = -ansicht.offY / s;
    k.y1 = (ansicht.kamera ? C.hoehe - ansicht.sichtH : 0) + (vh - ansicht.offY) / s;

    el('spiel-ebene').style.setProperty('--joy', T.joystickGroesse + 'px');
    el('spiel-ebene').style.setProperty('--sprung', T.sprungGroesse + 'px');
    el('spiel-ebene').style.setProperty('--rand', T.randAbstand + 'px');
    el('rahmen').style.setProperty('--s', Math.min(vb / C.breite, vh / 440).toFixed(3));  // Menü-Schriftgröße
    if (Spiel.touch) Spiel.touch.ruhePlatz();
  }

  /** Vergrößerung des Spielfelds, wenn oben/unten so viel Platz frei bleiben muss. */
  function groesse(vb, vh, oben, unten, touch, hoch) {
    const T = C.touch, platz = vh - oben - unten;
    if (touch && hoch) return vb / C.breite;                                   // so breit wie der Bildschirm
    if (touch) return Math.min(vb * T.querBreite / C.breite, platz / (C.hoehe * T.querSichtbar));
    return Math.min(vb / C.breite, platz / C.hoehe);                          // PC: alles sichtbar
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
  /* Endlos-Modus: Das Spiel gibt mit kameraBasis() vor, wo die Oberkante seines
     480 Pixel hohen "Fensters" in der Welt liegt (wandert nach oben, also ins Negative).
     Innerhalb dieses Fensters folgt die Kamera am Handy der Figur wie sonst auch.
     ansicht.relY = Kamera relativ zu dieser Basis. */
  let kameraLevel = null;
  ansicht.relY = 0;
  function aktualisiereKamera(dt) {
    const g = Spiel.spiel;
    const basis = g.kameraBasis ? g.kameraBasis() : 0;
    if (!ansicht.kamera) { ansicht.relY = 0; ansicht.kameraY = basis; return; }
    const y = (g.kameraZielY ? g.kameraZielY() : g.spieler.y) - basis;   // Koop: Mitte zwischen beiden Figuren
    const ziel = Spiel.begrenze(y - ansicht.sichtH * C.touch.kameraLilu, 0, C.hoehe - ansicht.sichtH);
    if (g.level !== kameraLevel) { ansicht.relY = ziel; kameraLevel = g.level; }
    else ansicht.relY += (ziel - ansicht.relY) * (1 - Math.exp(-dt * C.touch.kameraTempo));
    ansicht.kameraY = basis + ansicht.relY;
  }

  /* ---------- Anzeige (HUD): nur ändern, wenn sich etwas ändert ---------- */
  const hudWerte = {};
  function setzeHud(id, wert) {
    if (hudWerte[id] === wert) return;
    hudWerte[id] = wert;
    el(id).textContent = wert;
  }
  function aktualisiereHud() {
    const g = Spiel.spiel;
    // Countdown: ab 10 Sekunden rot und pulsierend
    setzeHud('hud-zeit', String(Math.ceil(g.zeitRest)));
    el('hud-zeit').classList.toggle('knapp', g.zeitRest <= 10);
    setzeHud('hud-stufe', String(g.stufeIndex + 1));
    setzeHud('hud-punkte', String(g.punkte));
    // Aufgaben-Feld: im Einzelspiel die Eiswaffeln, im Koop die Aufgabe der Stufe
    const aufgabe = g.hudAufgabe ? g.hudAufgabe()
      : { name: 'Eis', wert: g.eisGesammelt() + '/' + C.eis.anzahl, komplett: g.zielFrei };
    setzeHud('hud-eis-name', aufgabe.name);
    setzeHud('hud-eis', aufgabe.wert);
    el('hud-eis').classList.toggle('komplett', aufgabe.komplett);
    // Volle Herzen = übrige Leben, leere Herzen = verlorene Leben.
    // Eine Reihe pro Spieler in seiner Farbe (zu zweit also zwei Reihen, siehe herzReihen()).
    const reihen = g.herzReihen ? g.herzReihen()
      : [{ leben: g.leben, max: g.maxLeben || C.spieler.startLeben, farbe: Spiel.farbwahl.palette(Spiel.speicher.farbe()).ui }];
    const vorher = hudWerte.lebenZahl;
    hudWerte.lebenZahl = g.leben;
    const schluessel = reihen.map(function (r) { return r.leben + '/' + r.max + '/' + r.farbe; }).join('|');
    if (hudWerte['hud-leben'] !== schluessel) {
      hudWerte['hud-leben'] = schluessel;
      const anzeige = el('hud-leben');
      anzeige.textContent = '';
      anzeige.classList.toggle('zwei-reihen', reihen.length > 1);
      reihen.forEach(function (r) {
        const reihe = document.createElement('span');
        reihe.className = 'herz-reihe' + (r.leben <= 0 ? ' geist' : '');
        reihe.style.color = r.farbe;
        if (r.name) reihe.title = r.name;
        const max = Math.max(r.leben, r.max);
        for (let i = 0; i < max; i++) {
          const herz = document.createElement('span');
          herz.textContent = i < r.leben ? '♥' : '♡';
          reihe.appendChild(herz);
        }
        anzeige.appendChild(reihe);
      });
    }
    // Leben verloren (weniger als im letzten Bild) -> Anzeige blinkt kurz rot auf
    if (vorher !== undefined && g.leben < vorher && g.aktiv) {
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
        Spiel.spiel.update(C.physikSchritt);
        rest -= C.physikSchritt;
      }
    }
    Spiel.ui.pruefeSpielzustand();
    // Schwer-Modus: auch der Seitenhintergrund wird rot (siehe style.css)
    document.body.classList.toggle('schwer', Spiel.spiel.modusDaten().look === 'lava');

    aktualisiereKamera(dt);
    // Alles löschen (am Handy liegt neben/unter dem Spielfeld der Seiten-Hintergrund),
    // dann in Spielfeld-Koordinaten zeichnen – verschoben um Rand und Kamera.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, leinwand.width, leinwand.height);
    const dpr = ansicht.k / ansicht.s;
    ctx.setTransform(ansicht.k, 0, 0, ansicht.k, Math.round(ansicht.offX * dpr),
                     Math.round((ansicht.offY - ansicht.kameraY * ansicht.s) * dpr));
    Spiel.zeichne(ctx, Spiel.spiel);
    aktualisiereHud();
    requestAnimationFrame(bild);
  }

  /* ---------- Debug-Hilfe: Taste 1–5 startet die Stufe direkt ---------- */
  if (Spiel.DEBUG) {
    window.addEventListener('keydown', function (e) {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= Spiel.spiel.modusDaten().stufen.length && !Spiel.ui.offen()) {
        Spiel.spiel.geschummelt = true;   // übersprungene Stufen -> dieses Spiel wird nicht gespeichert
        Spiel.spiel.starteStufe(n - 1);
      }
    });
  }

  layout();
  Spiel.ui.zeigeStart();   // das Spiel beginnt mit dem Startbildschirm
  Spiel.ui.testDirekt();   // nur mit "?test=koop-2" o. Ä. in der Adresse: gleich in diese Stufe
  requestAnimationFrame(bild);
})();
