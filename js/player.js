/* =========================================================
   player.js – Spielfigur: Laufen, Springen, Klettern.
   Gilt für Lilu im Einzelspiel und für Lilu UND Blubb im Koop.

   Die Figur ist ein einfaches Daten-Objekt (nur Zahlen, Texte,
   Arrays) – so kann man es später mit JSON.stringify übers
   Netz schicken. Die Funktionen hier verändern dieses Objekt.

   Position (x, y) = Mitte der FÜSSE. Zustände:
     'boden'  steht/läuft auf einem Träger
     'luft'   springt oder fällt
     'leiter' klettert (sp.leiter = Nummer der Leiter im Level)
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const F = Spiel.physik = Spiel.physik || {};

  /** Neue Figur am Start des Levels (oder an einem eigenen Startpunkt {x, traeger}). */
  F.spielerNeu = function (level, start) {
    start = start || level.start;
    return {
      x: start.x,
      traeger: start.traeger,
      y: Spiel.traegerY(level.traeger[start.traeger], start.x),
      vx: 0,
      vy: 0,
      zustand: 'boden',
      leiter: -1,            // Nummer der Leiter, auf der die Figur klettert (-1 = keine)
      blick: 1,              // 1 = schaut nach rechts, -1 = nach links
      coyote: 0,             // Restzeit, in der ein Sprung noch erlaubt ist
      puffer: 0,             // gemerkter Sprungwunsch
      schutz: 0,             // Restzeit der Unverwundbarkeit nach Treffer
      sternZeit: 0,          // Restzeit der Stern-Kraft
      leiterSperre: 0,       // kurz nach einem Absprung keine Leiter greifen
      sprungPunkte: [],      // Nummern (id) der Wolken, für die es in diesem Sprung schon Punkte gab
      laufZeit: 0,           // für Animationen
    };
  };

  /** Springen wurde gedrückt: kurz merken (Sprung-Puffer). */
  F.sprungWunsch = function (sp) { sp.puffer = C.spieler.sprungPuffer; };

  /** Sucht eine Leiter in Reichweite, deren Träger "seite" ('unten'/'oben') der aktuelle Träger ist. */
  function findeLeiter(sp, level, seite) {
    let beste = -1, besterAbstand = C.spieler.leiterFang;
    level.leitern.forEach(function (L, i) {
      const abstand = Math.abs(L.x - sp.x);
      if (L[seite] === sp.traeger && abstand <= besterAbstand) { beste = i; besterAbstand = abstand; }
    });
    return beste;
  }

  /** Sucht im Sprung eine Leiter, die die Figur gerade berührt (seitlich nah und auf passender Höhe). */
  function findeLeiterInDerLuft(sp, level) {
    let beste = -1, besterAbstand = C.spieler.leiterFang;
    level.leitern.forEach(function (L, i) {
      const abstand = Math.abs(L.x - sp.x);
      if (abstand > besterAbstand) return;
      const oben = Spiel.traegerY(level.traeger[L.oben], L.x);
      const unten = Spiel.traegerY(level.traeger[L.unten], L.x);
      if (sp.y >= oben + 2 && sp.y <= unten + 2) { beste = i; besterAbstand = abstand; }
    });
    return beste;
  }

  function betreteLeiter(sp, i) {
    sp.zustand = 'leiter';
    sp.leiter = i;               // x rutscht beim Klettern weich zur Leitermitte
    sp.vx = 0;
    sp.vy = 0;
  }

  /** Absprung von der Leiter. seite: -1 links, 1 rechts, 0 = kleiner Hopser nach oben. */
  function springeVonLeiter(sp, seite) {
    const c = C.spieler;
    sp.zustand = 'luft';
    sp.leiter = -1;
    sp.vy = -c.sprungKraft * (seite !== 0 ? c.leiterSprungFaktor : c.leiterHopserFaktor);
    if (seite !== 0) sp.blick = seite;
    sp.puffer = 0;
    sp.coyote = 0;
    sp.leiterSperre = c.leiterSperre;   // nicht sofort wieder an derselben Leiter festhalten
    sp.sprungPunkte = [];
  }

  function steigeAb(sp, traeger, y) {
    sp.zustand = 'boden';
    sp.traeger = traeger;
    sp.y = y;
    sp.leiter = -1;
  }

  /** Ein Physik-Schritt. ein = {links, rechts, hoch, runter}.
      Gibt true zurück, wenn die Figur in diesem Schritt abgesprungen ist (für den Sound). */
  F.spielerSchritt = function (sp, ein, level, dt) {
    const c = C.spieler;
    let gesprungen = false;
    sp.schutz = Math.max(0, sp.schutz - dt);
    sp.sternZeit = Math.max(0, sp.sternZeit - dt);
    sp.puffer = Math.max(0, sp.puffer - dt);

    /* ---------- Auf eine Leiter steigen ----------
       Vom Boden: "hoch" an einer Leiter nach oben, "runter" an einer Leiter nach unten.
       Im Sprung: "hoch" greift eine Leiter, die die Figur gerade berührt.
       Danach wird im selben Schritt schon geklettert -> fühlt sich direkt an. */
    if (sp.zustand === 'boden') {
      if (ein.hoch && !ein.runter) {
        const i = findeLeiter(sp, level, 'unten');
        if (i >= 0) betreteLeiter(sp, i);
      } else if (ein.runter && !ein.hoch) {
        const i = findeLeiter(sp, level, 'oben');
        if (i >= 0) betreteLeiter(sp, i);
      }
    } else if (sp.zustand === 'luft' && ein.hoch && !ein.runter && sp.leiterSperre <= 0) {
      const i = findeLeiterInDerLuft(sp, level);
      if (i >= 0) betreteLeiter(sp, i);
    }
    sp.leiterSperre = Math.max(0, sp.leiterSperre - dt);

    /* ---------- Klettern ---------- */
    if (sp.zustand === 'leiter') {
      const L = level.leitern[sp.leiter];
      const oben = Spiel.traegerY(level.traeger[L.oben], L.x);
      const unten = Spiel.traegerY(level.traeger[L.unten], L.x);
      const seite = (ein.rechts ? 1 : 0) - (ein.links ? 1 : 0);

      if (sp.puffer > 0) {
        // Sprung von der Leiter: mit Richtung seitlich weg, ohne Richtung kleiner Hopser
        springeVonLeiter(sp, seite);
        gesprungen = true;
      } else if (seite !== 0 && Math.abs(sp.y - oben) <= c.leiterAbsteigen) {
        steigeAb(sp, L.oben, oben);           // auf Plattformhöhe: einfach seitlich weglaufen
      } else if (seite !== 0 && Math.abs(sp.y - unten) <= c.leiterAbsteigen) {
        steigeAb(sp, L.unten, unten);
      } else {
        // Normales Klettern; dabei weich in die Mitte der Leiter rutschen
        const dx = L.x - sp.x, schritt = c.leiterRutschTempo * dt;
        sp.x = Math.abs(dx) <= schritt ? L.x : sp.x + Math.sign(dx) * schritt;
        const richtung = (ein.runter ? 1 : 0) - (ein.hoch ? 1 : 0);
        sp.y += richtung * c.kletterTempo * dt;
        if (richtung !== 0) sp.laufZeit += dt;
        if (sp.y <= oben) steigeAb(sp, L.oben, oben);
        else if (sp.y >= unten) steigeAb(sp, L.unten, unten);
        return false;
      }
      // Abgesprungen oder abgestiegen: im selben Schritt normal weiter (laufen/fliegen) -> keine Verzögerung
    }

    /* ---------- Laufen ---------- */
    const richtung = (ein.rechts ? 1 : 0) - (ein.links ? 1 : 0);
    sp.vx = richtung * c.laufTempo;
    if (richtung !== 0) sp.blick = richtung;

    /* ---------- Springen (mit Puffer und Coyote-Zeit) ---------- */
    if (sp.puffer > 0 && (sp.zustand === 'boden' || sp.coyote > 0)) {
      sp.vy = -c.sprungKraft;
      sp.zustand = 'luft';
      sp.coyote = 0;
      sp.puffer = 0;
      sp.sprungPunkte = [];
      gesprungen = true;
    }

    sp.x = Spiel.begrenze(sp.x + sp.vx * dt, 9, C.breite - 9);

    if (sp.zustand === 'boden') {
      const t = level.traeger[sp.traeger];
      if (Spiel.aufTraeger(t, sp.x)) {
        sp.y = Spiel.traegerY(t, sp.x);   // schräger Träger: Höhe folgt der Linie
        sp.coyote = c.coyoteZeit;
        if (richtung !== 0) sp.laufZeit += dt; else sp.laufZeit = 0;
      } else {
        sp.zustand = 'luft';              // über die Kante gelaufen
        sp.vy = 0;
      }
    } else {
      // In der Luft: Schwerkraft, dann prüfen, ob wir auf einem Träger landen
      sp.coyote = Math.max(0, sp.coyote - dt);
      sp.vy += c.schwerkraft * dt;
      const altY = sp.y;
      sp.y += sp.vy * dt;
      if (sp.vy >= 0) {
        const i = Spiel.findeLandung(level, sp.x, altY, sp.y);
        if (i >= 0) {
          sp.traeger = i;
          sp.y = Spiel.traegerY(level.traeger[i], sp.x);
          sp.zustand = 'boden';
          sp.vy = 0;
        }
      }
      // Sicherheitsnetz: nie unter den Bildschirm fallen
      // (nicht im Endlos-Modus: dort ist Rausfallen erlaubt, siehe endlos-logik.js)
      if (!level.endlos && sp.y > C.hoehe) { sp.y = C.hoehe; sp.vy = 0; }
    }
    return gesprungen;
  };

  /** Rechteck der Trefferzone (kleiner als die Grafik). */
  F.spielerTrefferzone = function (sp) {
    const c = C.spieler;
    // beginnt 4 px über den Füßen, damit Sprünge über Wolken nicht an den Zehen scheitern
    return { x: sp.x - c.trefferBreite / 2, y: sp.y - c.trefferHoehe - 4, b: c.trefferBreite, h: c.trefferHoehe };
  };

  /** Auf welcher Ebene (Trägernummer) ist die Figur gerade? Auch im Sprung oder auf einer Leiter. */
  F.ebeneVon = function (sp, level) {
    if (sp.zustand === 'boden') return sp.traeger;
    let beste = 0, besterAbstand = Infinity;
    level.traeger.forEach(function (t, i) {
      const x = Spiel.begrenze(sp.x, Math.min(t.x1, t.x2), Math.max(t.x1, t.x2));
      const abstand = Math.abs(Spiel.traegerY(t, x) - sp.y);
      if (abstand < besterAbstand) { beste = i; besterAbstand = abstand; }
    });
    return beste;
  };
})();
