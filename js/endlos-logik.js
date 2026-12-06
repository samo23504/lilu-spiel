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

  /** Figuren, die gerade mitspielen (nicht als Blase am Rand oder als Geister-Blase schweben). */
  function aktive(z) { return z.spieler.filter(function (sp) { return !sp.blase && !sp.geist; }); }

  /* =========================================================
     Neues Spiel
       anzahl     1 = allein, 2 = zu zweit
       farben     Farb-IDs der Figuren (z. B. ['rosa', 'blau'])
       startMeter nur zum Testen: so tut das Spiel, als wäre man schon so hoch
     ========================================================= */
  // testEreignis (nur zum Testen): 'gewitter' oder 'dunkel' -> kommt sofort
  function neu(anzahl, farben, startMeter, accessoires, testEreignis) {
    const start = Math.max(0, Math.floor(startMeter || 0));
    const z = {
      anzahl: anzahl === 2 ? 2 : 1,
      zustand: 'spielen',            // 'spielen' | 'gameover'
      punkte: 0,
      leben: [],                     // Herzen PRO Spieler (zu zweit hat jeder eigene)
      zeit: 0,
      animZeit: 0,
      startMeter: start,
      hoehe: start,                  // größte erreichte Höhe (Meter, ganze Zahl)
      meilenstein: Math.floor(start / E.meilenstein),
      kameraY: 0,
      kameraHalt: false,             // zu zweit: Brücken-Lücke im Bild -> Kamera etwas langsamer (hält aber nicht an)
      level: { endlos: true, traeger: [], leitern: [], untenY: H + 40 },
      gen: {
        seite: Math.random() < 0.5 ? -1 : 1,    // an welchem Rand die nächste Plattform hängt
        naechstesHerz: start + nachHoehe(E.herzAlle, start).meter,
        naechsteBruecke: Math.max(start, E.koop.bruecke.ab) + (start > 0 ? zufall(E.koop.bruecke.alle) * 0.3 : 0),
        // Die ersten Ereignisse kommen garantiert (fester Plan), danach zufällig ab naechstesEreignis
        plan: planeErsteEreignisse(start),
        naechstesEreignis: start + zufall(E.ereignisse.erstesNach),
        testEreignis: testEreignis || null,
      },
      sonder: null,                  // laufendes Ereignis (Gewitter / Dunkel), siehe aktualisiereSonder
      spieler: [],
      farben: (farben || []).slice(0, 2),
      accessoires: [0, 1].map(function (i) { return (accessoires && accessoires[i]) || null; }),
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
      sp.geist = false;              // zu zweit: 0 Herzen -> Geister-Blase, schwebt dem anderen hinterher
      sp.blick = nr === 0 ? 1 : -1;
      z.spieler.push(sp);
      z.leben.push(E.herzen);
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
    const meter = meterVon(z, y);
    if (unten > 1) macheBesonders(t, meter, seite);
    // Beide Plattformen müssen sicher übereinander liegen, sonst führt die Leiter ins Leere
    const noetig = 2 * P.leiterRand + 10;
    const ueberlapp = function () { return Math.min(festRechts(alt), festRechts(t)) - Math.max(festLinks(alt), festLinks(t)); };
    if (ueberlapp() < noetig && t.bewegung) delete t.bewegung;
    const fehlt = noetig - ueberlapp();
    if (fehlt > 0) {
      if (seite < 0) t.x2 = Math.min(C.breite, t.x2 + fehlt);   // freies Ende verlängern
      else t.x1 = Math.max(0, t.x1 - fehlt);
      if (t.luecke && (t.luecke.von < links(t) + 30 || t.luecke.bis > rechts(t) - 30)) delete t.luecke;
    }
    T.push(t);
    const oben = T.length - 1;

    // Leitern zwischen alter und neuer Plattform
    const xs = waehleLeitern(z, alt, t, unten, meter);

    // Zu zweit: ab und zu eine Lücke mit Regenbogen-Brücke statt Leitern
    // (nicht auf wackelnden oder beweglichen Plattformen – dort kann man nicht in Ruhe warten)
    const B = E.koop.bruecke;
    if (z.anzahl === 2 && unten > 0 && meter >= z.gen.naechsteBruecke && rechts(alt) - links(alt) >= 150 &&
        !alt.wackel && !alt.bewegung) {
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

  /* ---------- Besondere Plattformen (siehe CONFIG.endlos.vielfalt) ----------
       t.luecke   {von, bis}  kurze Lücke – drüberspringen
       t.wackel   {uhr, rest} wackelt, sobald jemand draufsteht (uhr läuft ab), bricht dann ab (t.weg)
                              und wächst nach rest Sekunden wieder nach
       t.bewegung {x1, x2, weite, richtung, tempo, phase}  gleitet seitlich hin und her
                              (x1/x2 = Ruhelage; sie gleitet nur zur Mitte hin und zurück) */
  function macheBesonders(t, meter, seite) {
    const V = nachHoehe(E.vielfalt, meter);
    const wurf = Math.random();
    if (wurf < V.luecke) {
      const breite = zufall(E.luecke.breite);
      const mitte = Spiel.zufall(links(t) + 45 + breite / 2, rechts(t) - 45 - breite / 2);
      t.luecke = { von: Math.round(mitte - breite / 2), bis: Math.round(mitte + breite / 2) };
    } else if (wurf < V.luecke + V.wackel) {
      t.wackel = { uhr: -1, rest: 0 };
    } else if (wurf < V.luecke + V.wackel + V.beweglich) {
      t.bewegung = {
        x1: t.x1, x2: t.x2,
        weite: Math.round(zufall(E.beweglich.weite)),
        richtung: seite < 0 ? 1 : -1,          // vom Rand weg zur Mitte hin
        tempo: zufall(E.beweglich.tempo),
        phase: 0,
      };
    }
  }

  /** Bereich, den eine Plattform IMMER abdeckt (bei beweglichen: auch ganz ausgelenkt). */
  function festLinks(t) {
    if (!t.bewegung) return links(t);
    const b = t.bewegung;
    return Math.min(b.x1, b.x2) + Math.max(0, b.richtung * b.weite);
  }
  function festRechts(t) {
    if (!t.bewegung) return rechts(t);
    const b = t.bewegung;
    return Math.max(b.x1, b.x2) + Math.min(0, b.richtung * b.weite);
  }
  function inLuecke(t, x, rand) {
    return !!t.luecke && x > t.luecke.von - rand && x < t.luecke.bis + rand;
  }

  /* Leitern von Plattform alt (Nummer unten) zur neuen Plattform t:
     zufällig über den ganzen Bereich, in dem beide übereinander liegen,
     oft an den Enden – und möglichst weit weg von der Leiter, über die man
     auf alt ankommt (dann muss man die Plattform entlanglaufen). */
  function waehleLeitern(z, alt, t, unten, meter) {
    const P = E.plattform;
    const art = nachHoehe(P.leiterArt, meter);
    const von = Math.max(festLinks(alt), festLinks(t)) + P.leiterRand;
    const bis = Math.min(festRechts(alt), festRechts(t)) - P.leiterRand;
    const anzahl = Math.random() < art.zwei ? 2 : 1;
    // Auf einer wackelnden Plattform muss es schnell gehen -> dort kein Mindestabstand
    const versatz = alt.wackel ? 0 : art.versatz;
    const ankunft = z.level.leitern.filter(function (L) { return L.oben === unten; }).map(function (L) { return L.x; });
    const xs = [];
    for (let versuch = 0; versuch < 40 && xs.length < anzahl; versuch++) {
      let x;
      if (bis <= von) x = (von + bis) / 2;
      else if (Math.random() < art.ende) {
        const rand = (bis - von) * P.endeBereich;
        x = Math.random() < 0.5 ? von + Math.random() * rand : bis - Math.random() * rand;
      } else x = Spiel.zufall(von, bis);
      if (versuch < 35 && (inLuecke(alt, x, 14) || inLuecke(t, x, 14))) continue;
      if (xs.some(function (a) { return Math.abs(a - x) < P.leiterAbstand; })) continue;
      // die ersten Versuche: weit weg von der Ankunfts-Leiter; klappt das nicht, egal
      if (versuch < 25 && ankunft.some(function (a) { return Math.abs(a - x) < versatz; })) continue;
      // wackelnde Plattform: nah an einer Ankunfts-Leiter, sonst bricht sie unter einem weg
      if (alt.wackel && ankunft.length && versuch < 35 &&
          !ankunft.some(function (a) { return Math.abs(a - x) <= E.wackel.leiterNah; })) continue;
      xs.push(x);
    }
    if (!xs.length) xs.push((von + bis) / 2);
    // Steht eine Leiter doch an einer Lücke (es war kein anderer Platz): Lücke weglassen
    xs.forEach(function (x) {
      if (inLuecke(alt, x, 14)) delete alt.luecke;
      if (inLuecke(t, x, 14)) delete t.luecke;
    });
    return xs;
  }

  /* ---------- Plattformen bewegen, wackeln, abbrechen, nachwachsen ---------- */
  function aktualisierePlattformen(z, dt) {
    const T = z.level.traeger;
    const W = E.wackel;
    T.forEach(function (t, i) {
      if (t.bewegung) {
        const b = t.bewegung;
        b.phase += b.tempo * dt;
        const versatz = b.richtung * b.weite * (0.5 - 0.5 * Math.cos(b.phase));
        const dx = (b.x1 + versatz) - t.x1;
        t.x1 = b.x1 + versatz; t.x2 = b.x2 + versatz;
        // Wer draufsteht, fährt mit (Figuren, Wolken, Gegenstände)
        z.spieler.forEach(function (sp) {
          if (sp.zustand === 'boden' && sp.traeger === i && !sp.blase && !sp.geist) sp.x = Spiel.begrenze(sp.x + dx, 9, C.breite - 9);
        });
        z.wolken.forEach(function (w) { if (w.zustand === 'rollen' && w.traeger === i) w.x += dx; });
        z.gegenstaende.forEach(function (g) { if (g.traeger === i) g.x += dx; });
      }
      if (t.wackel) {
        const w = t.wackel;
        if (t.weg) {
          w.rest -= dt;
          if (w.rest <= 0) {
            t.weg = false;
            z.effekte.push({ x: (t.x1 + t.x2) / 2, y: mitteY(t) - 4, t: 0, glitzer: true });
          }
          return;
        }
        if (w.uhr < 0) {
          const drauf = aktive(z).some(function (sp) { return sp.zustand === 'boden' && sp.traeger === i; });
          if (drauf) { w.uhr = W.zeit; melde(z, 'wackeln'); }
        } else {
          w.uhr -= dt;
          if (w.uhr <= 0) {
            // Abgebrochen! Wer draufsteht, fällt
            w.uhr = -1;
            w.rest = W.nachwachsen;
            t.weg = true;
            z.spieler.forEach(function (sp) {
              if (sp.zustand === 'boden' && sp.traeger === i) { sp.zustand = 'luft'; sp.vy = 0; }
            });
            z.gegenstaende = z.gegenstaende.filter(function (g) { return g.traeger !== i; });
            melde(z, 'abgebrochen');
          }
        }
      }
    });
  }

  /** Legt einen Gegenstand (herz, eis, stern) auf Plattform nr an Stelle x. */
  function legeGegenstand(z, art, nr, x) {
    const t = z.level.traeger[nr];
    if (inLuecke(t, x, 8)) x = t.luecke.von - 10;          // nicht über der Lücke schweben lassen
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
    aktualisierePlattformen(z, dt);

    // Figuren bewegen
    z.spieler.forEach(function (sp, nr) {
      if (sp.geist) { schwebeGeist(z, sp, nr, dt, eingaben[nr]); return; }
      if (sp.blase) return;
      const ein = eingaben[nr] || {};
      if (ein.springen) F.sprungWunsch(sp);
      if (F.spielerSchritt(sp, ein, z.level, dt)) melde(z, 'sprung', nr);
    });

    bewegeKamera(z, dt);
    erzeugePlattformen(z);
    bewegeWolken(z, dt);
    aktualisiereSonder(z, dt);
    if (z.zustand !== 'spielen') return;
    aktualisiereGegenstaende(z, dt);
    pruefeSprungPunkte(z);
    pruefeTreffer(z);
    if (z.zustand !== 'spielen') return;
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

    // Brücken-Lücke noch zu und schon in der unteren Bildhälfte? Dann läuft die Kamera langsamer – aber weiter, damit Druck bleibt.
    const T = z.level.traeger;
    z.kameraHalt = z.bruecken.some(function (b) {
      return !b.aktiv && T[b.unten] && mitteY(T[b.unten]) > z.kameraY + H * 0.5;
    });
    if (z.zeit > K.startVerzoegerung) {
      const langsamer = (istDunkel(z) ? E.ereignisse.dunkel.kameraFaktor : 1) *   // im Dunkeln etwas gemütlicher
        (z.kameraHalt ? K.brueckeFaktor : 1);
      z.kameraY -= Math.min(K.maxTempo, K.tempo + K.proMeter * (z.hoehe - z.startMeter * 0.5)) * langsamer * dt;
    }

    const ys = liste.map(function (sp) { return sp.y; });
    const oben = Math.min.apply(null, ys), unten = Math.max.apply(null, ys);
    let ziel = oben - H * K.obenRand;
    if (liste.length === 2 && unten - oben < E.koop.nahAbstand) ziel = Math.max(ziel, unten - H + 40);
    if (ziel < z.kameraY) z.kameraY += (ziel - z.kameraY) * (1 - Math.exp(-dt * K.nachziehTempo));

    z.level.untenY = z.kameraY + H + 40;     // Wolken darunter verschwinden (cloud.js)
  }

  /* ---------- Wolken ----------
     Fallen von oben herab (vorher blinkt oben kurz ein Pfeil), landen auf
     einer Plattform und rollen bergab. Mit der Höhe kommen sie öfter,
     schneller und als hüpfende Sturmwolken (Werte: E.wolken). */
  /** Läuft gerade "Das Licht geht aus!" (nach der Ankündigung)? */
  function istDunkel(z) { return !!z.sonder && z.sonder.art === 'dunkel' && z.sonder.phase !== 'ankuendigung'; }

  function bewegeWolken(z, dt) {
    const W = nachHoehe(E.wolken, z.hoehe);
    z.wolkenUhr -= dt;
    if (z.wolkenUhr <= 0) {
      z.wolkenUhr = zufall(W.alle) * (istDunkel(z) ? E.ereignisse.dunkel.wolkenSeltener : 1);
      if (z.wolken.length + z.warnungen.length < E.maxWolken) {
        z.warnungen.push({ x: Math.round(Spiel.zufall(20, C.breite - 20)), t: 0.8,
                           sturm: Math.random() < W.sturm, tempo: W.tempo, leiterChance: W.leiterChance });
      }
    }
    z.warnungen = z.warnungen.filter(function (w) {
      w.t -= dt;
      if (w.t > 0) return true;
      const wolke = F.wolkeNeu(z.level, z.level.traeger.length - 1, w.x, w.tempo, w.leiterChance, w.sturm, z.naechsteId++);
      wolke.y = z.kameraY - 14;
      wolke.zustand = 'fallen'; wolke.vx = 0; wolke.vy = 20;
      z.wolken.push(wolke);
      return false;
    });
    for (const w of z.wolken) F.wolkeSchritt(w, z.level, dt);
    z.wolken = z.wolken.filter(function (w) { return w.zustand !== 'weg'; });
  }

  /* ---------- Gegenstände ----------
     Herzen liegen schon beim Erzeugen der Plattformen bereit (siehe oben).
     Sterne und Eiswaffeln tauchen nach Zufallszeit oben im Bild auf
     und verschwinden nach einer Weile wieder. */
  const RADIUS = { herz: 7, eis: C.eis.radius, stern: C.stern.radius };

  function aktualisiereGegenstaende(z, dt) {
    z.gegenstaende.forEach(function (g) { g.alter += dt; });
    z.gegenstaende = z.gegenstaende.filter(function (g) {
      if (g.art === 'eis') return g.alter < E.eisLebensdauer;
      if (g.art === 'stern') return g.alter < C.stern.lebensdauer;
      return true;
    });

    z.sternUhr -= dt;
    if (z.sternUhr <= 0) {
      z.sternUhr = zufall(E.sternAlle);
      const g = legeObenHin(z, 'stern');
      if (g) { g.y -= 4; g.r = C.stern.radius; }
    }
    z.eisUhr -= dt;
    if (z.eisUhr <= 0) {
      z.eisUhr = zufall(E.eisAlle);
      const g = legeObenHin(z, 'eis');
      if (g) {
        g.y += 1;
        z.effekte.push({ x: g.x, y: g.y, t: 0, glitzer: true });
        melde(z, 'eisErscheint');
      }
    }

    // Einsammeln
    aktive(z).forEach(function (sp, i) {
      const zone = F.spielerTrefferzone(sp);
      z.gegenstaende = z.gegenstaende.filter(function (g) {
        if (!Spiel.kreisTrifftRechteck({ x: g.x, y: g.y, r: RADIUS[g.art] }, zone)) return true;
        const P = E.punkte;
        if (g.art === 'herz') {
          if (z.leben[sp.nr] < E.maxHerzen) { z.leben[sp.nr] += 1; zeigeText(z, '+1 ♥', g.x, g.y - 12); }
          else { z.punkte += P.herzVoll; zeigeText(z, 'Herzen voll! +' + P.herzVoll, g.x, g.y - 12); }
          z.effekte.push({ x: g.x, y: g.y, t: 0, glitzer: true });
          melde(z, 'herz', sp.nr);
        } else if (g.art === 'eis') {
          z.punkte += P.eis;
          zeigeText(z, '+' + P.eis, g.x, g.y - 12);
          melde(z, 'eis', sp.nr);
        } else if (g.art === 'stern') {
          sp.sternZeit = C.stern.dauer;
          z.punkte += P.stern;
          zeigeText(z, '+' + P.stern, g.x, g.y - 12);
          melde(z, 'stern', sp.nr);
        }
        return false;
      });
    });
  }

  /** Legt einen Gegenstand auf eine zufällige Plattform im oberen Teil des Bildes. */
  function legeObenHin(z, art) {
    const T = z.level.traeger, kandidaten = [];
    T.forEach(function (t, i) {
      const y = mitteY(t);
      if (y > z.kameraY + 40 && y < z.kameraY + H * 0.55) kandidaten.push(i);
    });
    if (!kandidaten.length) return null;
    const nr = kandidaten[Math.floor(Math.random() * kandidaten.length)];
    const t = T[nr];
    return legeGegenstand(z, art, nr, Spiel.zufall(links(t) + 20, rechts(t) - 20));
  }

  /* ---------- Über eine Wolke gesprungen? (pro Wolke und Sprung nur einmal) ---------- */
  function pruefeSprungPunkte(z) {
    aktive(z).forEach(function (sp) {
      if (sp.zustand !== 'luft') return;
      for (const w of z.wolken) {
        if (sp.sprungPunkte.indexOf(w.id) >= 0) continue;
        const darunter = w.y - w.r >= sp.y - 6 && w.y - sp.y < 45;
        if (darunter && Math.abs(w.x - sp.x) < 8 && w.zustand === 'rollen') {
          sp.sprungPunkte.push(w.id);
          z.punkte += E.punkte.wolkeUebersprungen;
          zeigeText(z, '+' + E.punkte.wolkeUebersprungen, sp.x, sp.y - 26);
          melde(z, 'wolkeUebersprungen', sp.nr);
        }
      }
    });
  }

  /* ---------- Treffer ----------
     Kein Neustart: 1 Herz weg, die Wolke zerplatzt, die Figur blinkt
     kurz (unverwundbar) und es geht sofort weiter. Mit Stern-Kraft
     lösen sich Wolken auf und geben Punkte. */
  function pruefeTreffer(z) {
    aktive(z).forEach(function (sp) {
      if (z.zustand !== 'spielen') return;
      const zone = F.spielerTrefferzone(sp);
      for (const w of z.wolken) {
        if (w.zustand === 'weg' || !Spiel.kreisTrifftRechteck(F.wolkeTrefferkreis(w), zone)) continue;
        if (sp.sternZeit > 0) {
          w.zustand = 'weg';
          z.effekte.push({ x: w.x, y: w.y, t: 0 });
          z.punkte += E.punkte.wolkeMitStern;
          zeigeText(z, '+' + E.punkte.wolkeMitStern, w.x, w.y - 12);
          melde(z, 'wolkeAufgeloest', sp.nr);
          continue;
        }
        if (sp.schutz > 0) continue;
        w.zustand = 'weg';
        z.effekte.push({ x: w.x, y: w.y, t: 0 });
        verletze(z, sp);
        break;
      }
    });
    z.wolken = z.wolken.filter(function (w) { return w.zustand !== 'weg'; });
  }

  /** Figur sp wurde getroffen (Wolke oder Blitz): 1 Herz weg, kurz unverwundbar. */
  function verletze(z, sp) {
    z.leben[sp.nr] = Math.max(0, z.leben[sp.nr] - 1);
    sp.schutz = E.schutzNachTreffer;
    zeigeText(z, 'Autsch!', sp.x, sp.y - 30);
    melde(z, 'treffer', sp.nr);
    if (z.leben[sp.nr] <= 0) keineHerzenMehr(z, sp);
  }

  /* =========================================================
     Zufällige Ereignisse (CONFIG.endlos.ereignisse)
     z.sonder = { art: 'gewitter' | 'dunkel', phase, zeit, ... }
       phase 'ankuendigung' -> Text "Graf Gewitter kommt!" / "Das Licht geht aus!"
             'laeuft'       -> das Ereignis läuft
             'ende'         -> kurzer Abgang (Graf schwebt weg / es wird wieder hell)
     Immer nur eins zur Zeit; das nächste kommt erst einige Meter
     nach dem Ende des vorigen (mit der Höhe immer früher).
     ========================================================= */
  const ABGANG = 1.2;   // Sekunden für den Abgang

  function aktualisiereSonder(z, dt) {
    const S = E.ereignisse;
    let s = z.sonder;
    if (!s) {
      const plan = z.gen.plan;
      if (z.gen.testEreignis) {
        starteSonder(z, z.gen.testEreignis);           // Test-Adresse: sofort
        z.gen.testEreignis = null;
      } else if (plan.length) {
        // Erst die garantierten ersten Ereignisse; ist gerade eins im Gange, kommt das nächste direkt danach
        if (z.hoehe >= plan[0].meter) starteSonder(z, plan.shift().art);
      } else if (z.hoehe >= z.gen.naechstesEreignis) starteSonder(z);
      return;
    }
    s.zeit += dt;
    if (s.phase === 'ankuendigung') {
      if (s.zeit < S.ankuendigung) return;
      s.phase = 'laeuft'; s.zeit = 0;
      if (s.art === 'dunkel') { s.bisMeter = z.hoehe + Math.round(zufall(S.dunkel.laenge)); melde(z, 'lichtAus'); }
      return;
    }
    if (s.phase === 'laeuft') {
      if (s.art === 'gewitter') {
        gewitterSchritt(z, s, dt);
        // Ist schon das nächste garantierte Ereignis dran, zieht der Graf früher ab
        const planDran = z.gen.plan.length && z.hoehe >= z.gen.plan[0].meter;
        if (s.zeit >= S.gewitter.dauer || planDran) { s.phase = 'ende'; s.zeit = 0; s.blitze = []; melde(z, 'gewitterWeg'); }
      } else if (z.hoehe >= s.bisMeter) { s.phase = 'ende'; s.zeit = 0; melde(z, 'lichtAn'); }
      return;
    }
    // Abgang
    if (s.art === 'gewitter') s.graf.yFenster -= 90 * dt;
    const dauer = s.art === 'dunkel' ? S.dunkel.einblenden : ABGANG;
    if (s.zeit >= dauer) {
      z.sonder = null;
      z.gen.naechstesEreignis = z.hoehe + zufall(nachHoehe(S.abstand, z.hoehe).meter);
    }
  }

  /** Die garantierten ersten Ereignisse: [{art, meter}], nach Höhe sortiert.
      Beim Test-Start in der Höhe fallen die weg, deren Bereich schon vorbei ist. */
  function planeErsteEreignisse(start) {
    const S = E.ereignisse;
    const plan = [];
    if (start < S.erstesGewitter[0]) plan.push({ art: 'gewitter', meter: Math.round(zufall(S.erstesGewitter)) });
    if (start < S.erstesDunkel[0]) plan.push({ art: 'dunkel', meter: Math.round(zufall(S.erstesDunkel)) });
    return plan.sort(function (a, b) { return a.meter - b.meter; });
  }

  /** Startet ein Ereignis (art fest vorgegeben oder zufällig passend zur Höhe). */
  function starteSonder(z, art) {
    const S = E.ereignisse;
    if (!art) {
      const arten = ['gewitter'];
      if (z.hoehe >= S.dunkel.ab) arten.push('dunkel');
      art = arten[Math.floor(Math.random() * arten.length)];
    }
    z.sonder = {
      art: art, phase: 'ankuendigung', zeit: 0,
      text: art === 'gewitter' ? 'Graf Gewitter kommt!' : 'Das Licht geht aus!',
    };
    if (art === 'gewitter') {
      const G = S.gewitter;
      z.sonder.graf = { x: C.breite / 2, yFenster: -40, richtung: Math.random() < 0.5 ? -1 : 1, zeit: 0, wurfX: C.breite / 2 + 1,
                        ausholen: 0, blitzUhr: G.warnZeit };
      z.sonder.blitze = [];             // {x, warn, aktiv}
    }
    melde(z, art === 'gewitter' ? 'gewitterKommt' : 'lichtGehtAus');
  }

  /** Graf Gewitter: schwebt oben im Bild hin und her, schickt Blitze auf eine Figur (mit Vorwarnung). */
  function gewitterSchritt(z, s, dt) {
    const G = E.ereignisse.gewitter, g = s.graf;
    g.zeit += dt;
    g.yFenster += (G.hoehe - g.yFenster) * Math.min(1, dt * 2);   // schwebt von oben herein
    g.x += g.richtung * G.tempo * dt;
    if (g.x < 50) { g.x = 50; g.richtung = 1; }
    if (g.x > C.breite - 50) { g.x = C.breite - 50; g.richtung = -1; }
    const liste = aktive(z);
    g.ausholen = Math.max(0, g.ausholen - dt);
    g.blitzUhr -= dt;
    if (g.blitzUhr <= 0 && liste.length) {
      g.blitzUhr = zufall(nachHoehe(G.blitzAbstand, z.hoehe).sek);
      const ziel = liste[Math.floor(Math.random() * liste.length)];
      const x = Spiel.begrenze(ziel.x, G.breite / 2, C.breite - G.breite / 2);
      s.blitze.push({ x: x, warn: G.warnZeit, aktiv: 0 });
      g.wurfX = x === g.x ? x + 1 : x;
      g.ausholen = 0.5;
      melde(z, 'blitzWarnung');
    }
    s.blitze.forEach(function (bl) {
      if (bl.warn > 0) {
        bl.warn -= dt;
        if (bl.warn <= 0) { bl.aktiv = G.blitzDauer; melde(z, 'blitz'); }
        return;
      }
      bl.aktiv -= dt;
      aktive(z).forEach(function (sp) {
        if (sp.schutz > 0 || sp.sternZeit > 0 || Math.abs(sp.x - bl.x) >= G.breite / 2) return;
        if (z.zustand === 'spielen') verletze(z, sp);
      });
    });
    s.blitze = s.blitze.filter(function (bl) { return bl.warn > 0 || bl.aktiv > 0; });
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

  /* ---------- Keine Herzen mehr ----------
     Allein: Game Over. Zu zweit: zur Geister-Blase werden, die dem anderen
     hinterherschwebt (Game Over erst, wenn keiner mehr mitspielt). */
  function keineHerzenMehr(z, sp) {
    const anderer = z.spieler[1 - sp.nr];
    if (z.anzahl !== 2 || !anderer || anderer.geist || anderer.blase) { gameOver(z); return; }
    sp.geist = true;
    sp.geistZeit = 0;              // erst nach koop.geist.sperre Sekunden rettbar
    sp.blase = null;
    sp.zustand = 'luft'; sp.vx = 0; sp.vy = 0; sp.leiter = -1;
    sp.schutz = 0; sp.sternZeit = 0;
    zeigeText(z, 'Hilf mir!', sp.x, sp.y - 40);
    melde(z, 'geist', sp.nr);
  }

  /* ---------- Geister-Blase (zu zweit, 0 Herzen) ----------
     Schwebt langsam hinter dem anderen her (bleibt dabei im Bild).
     Berührt der andere sie, kommt die Figur mit 1 Herz zurück. */
  function schwebeGeist(z, sp, nr, dt, ein) {
    const G = C.koop.geist;
    sp.geistZeit = (sp.geistZeit || 0) + dt;
    // selbst steuern (y in Welt-Koordinaten: kurz ins Bild umrechnen)
    sp.y -= z.kameraY;
    const selbst = Spiel.steuereGeist(sp, ein, G.steuerTempo, dt);
    sp.y += z.kameraY;
    const retter = z.spieler[1 - nr];
    if (retter && !retter.geist && !retter.blase) {
      const dx = retter.x - sp.x, dy = (retter.y - 4) - sp.y;
      const d = Math.hypot(dx, dy);
      if (d > G.abstand && !selbst) {
        const schritt = Math.min(d - G.abstand, G.tempo * dt);
        sp.x += dx / d * schritt;
        sp.y += dy / d * schritt;
      }
      if (dx !== 0) sp.blick = Math.sign(dx);
      if (sp.geistZeit >= G.sperre && Math.hypot(retter.x - sp.x, retter.y - sp.y) < G.rettAbstand + 10) {
        z.leben[nr] = Math.max(z.leben[nr], G.rettLeben);
        rette(z, sp, retter, nr);
        sp.geist = false;
        return;
      }
    }
    // Nie aus dem Bild verschwinden
    sp.y = Spiel.begrenze(sp.y, z.kameraY + 40, z.kameraY + H - 30);
  }

  /* ---------- Unten rausgefallen ----------
     Allein: sofort Game Over. Zu zweit: Blase am unteren Rand – der
     andere kann sie in 5 Sekunden berühren und retten. Schafft er es
     nicht, ist es wie "keine Herzen mehr": die Figur wird zur Geister-Blase. */
  function pruefeRausfallen(z, dt) {
    const unten = z.kameraY + H + E.kamera.rausfallen;
    z.spieler.forEach(function (sp, nr) {
      if (sp.geist) return;
      if (sp.blase) {
        sp.blase.zeit -= dt;
        sp.y = z.kameraY + H - 30;
        const retter = z.spieler[1 - nr];
        const kannRetten = retter && !retter.blase && !retter.geist;
        // Die Blase schwebt langsam unter den anderen – der muss nur noch hinunterspringen
        if (kannRetten) {
          const dx = retter.x - sp.x;
          sp.x += Math.sign(dx) * Math.min(Math.abs(dx), E.koop.blaseTempo * dt);
        }
        if (kannRetten &&
            Math.hypot(retter.x - sp.x, (retter.y - 11) - (sp.y - 11)) < E.koop.blaseRettAbstand + 12) {
          rette(z, sp, retter, nr);
        } else if (sp.blase.zeit <= 0) {
          // Nicht gerettet: alle Herzen weg -> Geister-Blase (oder Game Over, wenn keiner mehr da ist)
          z.leben[nr] = 0;
          sp.blase = null;
          melde(z, 'lebenVerloren', nr);
          keineHerzenMehr(z, sp);
        }
        return;
      }
      if (sp.y <= unten) return;
      const anderer = z.spieler[1 - nr];
      if (z.anzahl === 2 && anderer && !anderer.blase && !anderer.geist) {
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
          return !sp.blase && !sp.geist && sp.zustand === 'boden' && sp.traeger === b.unten && Math.abs(sp.x - sx) <= S.schalterAbstand;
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
    ABGANG: ABGANG,
    nachHoehe: nachHoehe,
    aktive: aktive,
    BODEN_Y: BODEN_Y,
  };
})();
