/* =========================================================
   endlos-logik.js – Die reine Logik des Endlos-Modus
   "Regenbogenhimmel" (allein oder zu zweit).

   Wie koop-logik.js: kein Zeichnen, kein Sound, kein Speichern.
   Der ganze Zustand z besteht nur aus Zahlen, Texten und Listen
   (JSON-fähig) – so kann ihn der Online-Host an den Gast schicken.
   Auch die Plattformen und Leitern stecken in z.level.

   Koordinaten wie überall: y wird nach UNTEN größer. Nach oben
   klettern heißt also: y wird kleiner (bald negativ).
   z.kameraY = Oberkante des 480 Pixel hohen Bildes in der Welt.

   Was passiert, meldet die Logik in z.ereignisse ({typ, spieler}),
   endlos-spiel.js spielt dazu die Sounds.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const E = C.endlos;
  const F = Spiel.physik;
  const H = C.hoehe;            // Höhe des Bildes (Spielfeld-Pixel)
  const BODEN_Y = 460;          // Höhe des Bodens am Anfang (= 0 m)

  /* ---------- Kleine Helfer ---------- */
  function zufall(paar) { return Spiel.zufall(paar[0], paar[1]); }

  /** Aus einer Liste [{ab: Meter, ...}] den Eintrag, der bei dieser Höhe gilt. */
  function nachHoehe(liste, meter) {
    let wert = liste[0];
    for (const e of liste) if (meter >= e.ab) wert = e;
    return wert;
  }

  function melde(z, typ, nr) { z.ereignisse.push(nr === undefined ? { typ: typ } : { typ: typ, spieler: nr }); }

  /** Höhe in Metern an der Stelle y. */
  function meterVon(z, y) { return z.startMeter + (BODEN_Y - y) / E.proMeter; }

  function mitteY(t) { return (t.y1 + t.y2) / 2; }
  function links(t) { return Math.min(t.x1, t.x2); }
  function rechts(t) { return Math.max(t.x1, t.x2); }

  /** Figuren, die gerade mitspielen (nicht als Blase am Rand schweben). */
  function aktive(z) { return z.spieler.filter(function (sp) { return !sp.blase; }); }

  /* =========================================================
     Neues Spiel
       anzahl     1 = allein, 2 = zu zweit
       farben     Farb-IDs der Figuren (z. B. ['rosa', 'blau'])
       startMeter nur zum Testen: so tut das Spiel, als wäre man schon so hoch
     ========================================================= */
  function neu(anzahl, farben, startMeter) {
    const start = Math.max(0, Math.floor(startMeter || 0));
    const z = {
      anzahl: anzahl === 2 ? 2 : 1,
      zustand: 'spielen',            // 'spielen' | 'gameover'
      punkte: 0,
      leben: E.herzen,
      zeit: 0,
      animZeit: 0,
      startMeter: start,
      hoehe: start,                  // größte erreichte Höhe (Meter, ganze Zahl)
      meilenstein: Math.floor(start / E.meilenstein),
      kameraY: 0,
      kameraHalt: false,             // zu zweit: Kamera wartet an einer Brücken-Lücke
      level: { endlos: true, traeger: [], leitern: [], untenY: H + 40 },
      gen: {
        seite: Math.random() < 0.5 ? -1 : 1,    // an welchem Rand die nächste Plattform hängt
        naechstesHerz: start + nachHoehe(E.herzAlle, start).meter,
        naechsteBruecke: Math.max(start, E.koop.bruecke.ab) + (start > 0 ? zufall(E.koop.bruecke.alle) * 0.3 : 0),
      },
      spieler: [],
      farben: (farben || []).slice(0, 2),
      wolken: [],
      naechsteId: 1,
      wolkenUhr: E.ersteWolke,
      warnungen: [],                 // Wolke kommt gleich: kleines Zeichen am oberen Rand
      gegenstaende: [],              // Herzen, Eiswaffeln, Sterne: {art, x, y, traeger, alter, id}
      sternUhr: zufall(E.sternAlle),
      eisUhr: zufall(E.eisAlle),
      bruecken: [],                  // zu zweit: {unten, x, schalter: [xa, xb], gedrueckt: [a, b], aktiv}
      team: false,                   // zu zweit: nah beieinander -> doppelte Höhenpunkte
      texte: [],
      effekte: [],
      einblendung: null,             // {text, t} – z. B. "200 m!"
      ereignisse: [],
    };
    // Der Boden: geht über die ganze Breite
    z.level.traeger.push({ x1: 0, y1: BODEN_Y, x2: C.breite, y2: BODEN_Y });
    erzeugePlattformen(z);

    // Figuren nebeneinander auf dem Boden
    for (let nr = 0; nr < z.anzahl; nr++) {
      const x = z.anzahl === 2 ? (nr === 0 ? 150 : 210) : 180;
      const sp = F.spielerNeu(z.level, { x: x, traeger: 0 });
      sp.nr = nr;
      sp.blase = null;               // zu zweit: {zeit} = schwebt als Blase am unteren Rand
      sp.blick = nr === 0 ? 1 : -1;
      z.spieler.push(sp);
    }
    return z;
  }

  /* =========================================================
     Plattformen erzeugen
     Zickzack: Jede Plattform hängt abwechselnd am linken oder rechten
     Rand. Das Ende am Rand liegt etwas höher, das freie Ende tiefer –
     Wolken rollen also zum freien Ende und fallen dort hinunter.
     Zwischen zwei Plattformen gibt es IMMER mindestens eine Leiter
     (Sprunghöhe ca. 42 px < Abstand) – außer an einer Brücken-Lücke
     zu zweit, die nur gemeinsam zu öffnen ist.
     ========================================================= */
  function erzeugePlattformen(z) {
    const T = z.level.traeger;
    while (mitteY(T[T.length - 1]) > z.kameraY - E.plattform.vorrat) neuePlattform(z);
  }

  function neuePlattform(z) {
    const P = E.plattform, T = z.level.traeger;
    const unten = T.length - 1, alt = T[unten];
    const seite = z.gen.seite;
    z.gen.seite = -seite;

    const y = mitteY(alt) - zufall(P.abstand);
    const laenge = zufall(P.laenge);
    const neigung = zufall(P.neigung);
    const rand = Math.random() < 0.5 ? 0 : P.randAbstand;   // stößt an den Rand oder fast
    let t;
    if (seite < 0) {
      // hängt links, freies Ende rechts (tiefer) -> rollt nach rechts
      const x1 = rand, x2 = rand + laenge;
      t = { x1: x1, y1: y - neigung / 2, x2: x2, y2: y + neigung / 2 };
    } else {
      // hängt rechts, freies Ende links (tiefer) -> rollt nach links
      const x2 = C.breite - rand, x1 = x2 - laenge;
      t = { x1: x1, y1: y + neigung / 2, x2: x2, y2: y - neigung / 2 };
    }
    T.push(t);
    const oben = T.length - 1;
    const meter = meterVon(z, y);

    // Leitern zwischen alter und neuer Plattform (nur dort, wo beide übereinander liegen)
    const von = Math.max(links(alt), links(t)) + P.leiterRand;
    const bis = Math.min(rechts(alt), rechts(t)) - P.leiterRand;
    const xs = [];
    const anzahl = Math.round(zufall([P.leitern[0], P.leitern[1] + 0.49]));
    for (let versuch = 0; versuch < 20 && xs.length < anzahl; versuch++) {
      const x = bis > von ? Spiel.zufall(von, bis) : (von + bis) / 2;
      if (xs.every(function (a) { return Math.abs(a - x) >= P.leiterAbstand; })) xs.push(x);
    }

    // Zu zweit: ab und zu eine Lücke mit Regenbogen-Brücke statt Leitern
    const B = E.koop.bruecke;
    if (z.anzahl === 2 && unten > 0 && meter >= z.gen.naechsteBruecke && rechts(alt) - links(alt) >= 150) {
      z.gen.naechsteBruecke = meter + zufall(B.alle);
      z.bruecken.push({
        unten: unten,
        x: xs[0],
        schalter: [links(alt) + 14, rechts(alt) - 14],   // weit auseinander: allein geht es nicht
        gedrueckt: [false, false],
        aktiv: false,
      });
    } else {
      xs.forEach(function (x) { z.level.leitern.push({ x: Math.round(x), unten: unten, oben: oben }); });
    }

    // Herz-Item: an einer riskanten Stelle (am freien Ende, wo die Wolken hinunterfallen)
    if (meter >= z.gen.naechstesHerz) {
      z.gen.naechstesHerz = meter + nachHoehe(E.herzAlle, meter).meter * Spiel.zufall(0.85, 1.15);
      const x = seite < 0 ? t.x2 - 12 : t.x1 + 12;
      legeGegenstand(z, 'herz', oben, x);
    }
  }

  /** Legt einen Gegenstand (herz, eis, stern) auf Plattform nr an Stelle x. */
  function legeGegenstand(z, art, nr, x) {
    const t = z.level.traeger[nr];
    const g = { id: z.naechsteId++, art: art, traeger: nr, x: x, y: Spiel.traegerY(t, x) - 10, alter: 0 };
    z.gegenstaende.push(g);
    return g;
  }

  /* =========================================================
     Unten aus dem Bild verschwundene Plattformen entfernen.
     Weil Figuren, Wolken, Leitern usw. sich Plattformen und Leitern
     über ihre NUMMER (Platz in der Liste) merken, müssen danach alle
     Nummern um die Anzahl der entfernten verschoben werden.
     ========================================================= */
  function raeumeAuf(z) {
    const T = z.level.traeger;
    const grenze = z.kameraY + H + 60;
    let k = 0;
    while (k < T.length - 3 && Math.min(T[k].y1, T[k].y2) > grenze) k++;
    if (k === 0) return;

    T.splice(0, k);
    const neueNummer = [];
    const leitern = [];
    z.level.leitern.forEach(function (L, i) {
      if (L.unten < k) { neueNummer[i] = -1; return; }
      neueNummer[i] = leitern.length;
      L.unten -= k; L.oben -= k;
      leitern.push(L);
    });
    z.level.leitern = leitern;

    z.spieler.forEach(function (sp) {
      if (sp.traeger >= k) sp.traeger -= k;
      else { sp.traeger = 0; if (sp.zustand === 'boden') { sp.zustand = 'luft'; sp.vy = 0; } }
      if (sp.leiter >= 0) {
        sp.leiter = neueNummer[sp.leiter];
        if (sp.leiter < 0 && sp.zustand === 'leiter') { sp.zustand = 'luft'; sp.vy = 0; }
      }
    });
    z.wolken = z.wolken.filter(function (w) {
      if (w.traeger < k && w.zustand !== 'fallen') return false;
      w.traeger = Math.max(0, w.traeger - k);
      if (w.leiter >= 0) {
        w.leiter = neueNummer[w.leiter];
        if (w.leiter < 0) return false;
      }
      w.gepruefteLeitern = w.gepruefteLeitern.map(function (i) { return neueNummer[i]; }).filter(function (i) { return i >= 0; });
      return true;
    });
    z.gegenstaende = z.gegenstaende.filter(function (g) { g.traeger -= k; return g.traeger >= 0; });
    z.bruecken = z.bruecken.filter(function (b) { b.unten -= k; return b.unten >= 0; });
  }

  /* =========================================================
     Ein Rechenschritt.
     eingaben[nr] = {links, rechts, hoch, runter, springen}
     ========================================================= */
  function schritt(z, eingaben, dt) {
    z.animZeit += dt;
    aktualisiereTexte(z, dt);
    if (z.einblendung) {
      z.einblendung.t += dt;
      if (z.einblendung.t > E.einblendDauer) z.einblendung = null;
    }
    if (z.zustand !== 'spielen') return;
    z.zeit += dt;

    // Figuren bewegen
    z.spieler.forEach(function (sp, nr) {
      if (sp.blase) return;
      const ein = eingaben[nr] || {};
      if (ein.springen) F.sprungWunsch(sp);
      if (F.spielerSchritt(sp, ein, z.level, dt)) melde(z, 'sprung', nr);
    });

    bewegeKamera(z, dt);
    erzeugePlattformen(z);
    pruefeBruecken(z);
    pruefeHoehe(z);
    pruefeRausfallen(z, dt);
    raeumeAuf(z);
  }

  /* ---------- Kamera ----------
     Schiebt sich nach einer kurzen Ruhepause von selbst nach oben,
     immer schneller (bis maxTempo). Klettert eine Figur weit nach oben,
     zieht die Kamera schneller nach. Zu zweit zählt der Obere – aber
     ist der Untere in der Nähe, bleibt er im Bild. */
  function bewegeKamera(z, dt) {
    const K = E.kamera;
    const liste = aktive(z);
    if (!liste.length) return;

    // Brücken-Lücke noch zu und schon in der unteren Bildhälfte? Dann wartet die Kamera.
    const T = z.level.traeger;
    z.kameraHalt = z.bruecken.some(function (b) {
      return !b.aktiv && T[b.unten] && mitteY(T[b.unten]) > z.kameraY + H * 0.5;
    });
    if (z.zeit > K.startVerzoegerung && !z.kameraHalt) {
      z.kameraY -= Math.min(K.maxTempo, K.tempo + K.proMeter * (z.hoehe - z.startMeter * 0.5)) * dt;
    }

    const ys = liste.map(function (sp) { return sp.y; });
    const oben = Math.min.apply(null, ys), unten = Math.max.apply(null, ys);
    let ziel = oben - H * K.obenRand;
    if (liste.length === 2 && unten - oben < E.koop.nahAbstand) ziel = Math.max(ziel, unten - H + 40);
    if (ziel < z.kameraY) z.kameraY += (ziel - z.kameraY) * (1 - Math.exp(-dt * K.nachziehTempo));

    z.level.untenY = z.kameraY + H + 40;     // Wolken darunter verschwinden (cloud.js)
  }

  /* ---------- Höhe, Punkte, alle 100 m eine Einblendung ---------- */
  function pruefeHoehe(z) {
    const liste = aktive(z);
    // Team-Bonus: beide spielen und sind nah beieinander
    z.team = liste.length === 2 &&
      Math.hypot(liste[0].x - liste[1].x, liste[0].y - liste[1].y) < E.koop.teamAbstand;

    let hoechste = z.hoehe;
    liste.forEach(function (sp) {
      if (sp.zustand === 'luft') return;          // im Sprung zählt es noch nicht
      hoechste = Math.max(hoechste, Math.floor(meterVon(z, sp.y)));
    });
    if (hoechste > z.hoehe) {
      z.punkte += (hoechste - z.hoehe) * E.punkte.proMeter * (z.team ? E.koop.teamFaktor : 1);
      z.hoehe = hoechste;
    }
    const m = Math.floor(z.hoehe / E.meilenstein);
    if (m > z.meilenstein) {
      z.meilenstein = m;
      z.einblendung = { text: (m * E.meilenstein) + ' m!', t: 0 };
      melde(z, 'meilenstein');
    }
  }

  /* ---------- Unten rausgefallen ----------
     Allein: sofort Game Over. Zu zweit: Blase am unteren Rand – der
     andere kann sie in 5 Sekunden berühren und retten. */
  function pruefeRausfallen(z, dt) {
    const unten = z.kameraY + H + E.kamera.rausfallen;
    z.spieler.forEach(function (sp, nr) {
      if (sp.blase) {
        sp.blase.zeit -= dt;
        sp.y = z.kameraY + H - 30;
        const retter = z.spieler[1 - nr];
        if (retter && !retter.blase &&
            Math.hypot(retter.x - sp.x, (retter.y - 11) - (sp.y - 11)) < E.koop.blaseRettAbstand + 12) {
          rette(z, sp, retter, nr);
        } else if (sp.blase.zeit <= 0) {
          gameOver(z);
        }
        return;
      }
      if (sp.y <= unten) return;
      const anderer = z.spieler[1 - nr];
      if (z.anzahl === 2 && anderer && !anderer.blase) {
        sp.blase = { zeit: E.koop.blaseDauer };
        sp.zustand = 'luft'; sp.vx = 0; sp.vy = 0; sp.leiter = -1;
        sp.x = Spiel.begrenze(sp.x, 24, C.breite - 24);
        sp.y = z.kameraY + H - 30;
        melde(z, 'blase', nr);
      } else {
        gameOver(z);
      }
    });
  }

  function rette(z, sp, retter, nr) {
    sp.blase = null;
    sp.x = retter.x; sp.y = retter.y; sp.vx = 0; sp.vy = 0;
    sp.traeger = retter.traeger;
    sp.zustand = retter.zustand === 'boden' ? 'boden' : 'luft';
    sp.leiter = -1;
    sp.schutz = E.schutzNachTreffer;
    z.effekte.push({ x: sp.x, y: sp.y - 11, t: 0, glitzer: true });
    melde(z, 'gerettet', nr);
  }

  function gameOver(z) {
    if (z.zustand === 'gameover') return;
    z.zustand = 'gameover';
    melde(z, 'gameover');
  }

  /* ---------- Zu zweit: Regenbogen-Brücke ----------
     Stehen BEIDE gleichzeitig auf je einem Schalter, erscheint die
     Brücke (eine Regenbogen-Leiter) und bleibt dann stehen. */
  function pruefeBruecken(z) {
    const S = E.koop.bruecke;
    z.bruecken.forEach(function (b) {
      if (b.aktiv) return;
      b.gedrueckt = b.schalter.map(function (sx) {
        return z.spieler.some(function (sp) {
          return !sp.blase && sp.zustand === 'boden' && sp.traeger === b.unten && Math.abs(sp.x - sx) <= S.schalterAbstand;
        });
      });
      if (b.gedrueckt[0] && b.gedrueckt[1]) {
        b.aktiv = true;
        z.level.leitern.push({ x: Math.round(b.x), unten: b.unten, oben: b.unten + 1, bruecke: true });
        const t = z.level.traeger[b.unten];
        const y = Spiel.traegerY(t, b.x) - 30;
        z.punkte += S.punkte;
        zeigeText(z, 'Brücke! +' + S.punkte, b.x, y);
        z.effekte.push({ x: b.x, y: y, t: 0, gross: true });
        melde(z, 'bruecke');
      }
    });
  }

  /* ---------- Schwebende Texte ("+100") ---------- */
  function zeigeText(z, text, x, y) {
    z.texte.push({ text: text, x: Spiel.begrenze(x, 60, C.breite - 60), y: y, t: 0 });
  }
  function aktualisiereTexte(z, dt) {
    for (const t of z.texte) { t.t += dt; t.y -= 22 * dt; }
    z.texte = z.texte.filter(function (t) { return t.t < 1.2; });
    for (const e of z.effekte) e.t += dt;
    z.effekte = z.effekte.filter(function (e) { return e.t < (e.gross || e.glitzer ? 0.9 : 0.5); });
  }

  Spiel.Endlos = {
    neu: neu,
    schritt: schritt,
    meterVon: meterVon,
    nachHoehe: nachHoehe,
    aktive: aktive,
    BODEN_Y: BODEN_Y,
  };
})();
