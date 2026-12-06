/* =========================================================
   story-logik.js – Logik eines Story-Levels (zu zweit).

   Wie koop-logik.js: Der Zustand z ist ein reines Daten-Objekt
   (JSON), schritt(z, [ein0, ein1], dt) bekommt nur die Eingaben.
   Gemeldetes (Sounds) steht in z.ereignisse. So kann später ein
   Online-Host z an den Gast schicken, ohne hier etwas zu ändern.

   Bausteine (Daten in story-daten.js, Werte in CONFIG.story):
     Plattformen + Leitern  dieselbe Physik wie im Spiel (player.js)
     Wippe                  landet einer auf einem Ende, fliegt der Partner
                            auf dem anderen Ende hoch (Katapult)
     Bodenknopf             draufstellen rollt eine Leiter aus (für den Partner)
     Grummelwölkchen        laufen hin und her, Berühren kostet ein Herz
     Sternsplitter          3 pro Level, gehören beiden
     Sternentor             BEIDE müssen hinein
     Herzen / Geister-Blase wie im Koop: jeder 3 Herzen, bei 0 Geist, der
                            andere rettet durch Berühren; beide Geist -> Neustart
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const S = C.story;
  const F = Spiel.physik;

  function melde(z, typ, extra) { z.ereignisse.push(Object.assign({ typ: typ }, extra || {})); }

  /** Baut die Spielfeld-Daten eines Levels: Kopie + Wippen-Seiten als eigene Träger. */
  function baueLevel(vorlage) {
    const L = JSON.parse(JSON.stringify(vorlage));
    const B = S.wippe.breite;
    L.wippen.forEach(function (w) {
      w.links = L.traeger.length;
      L.traeger.push({ x1: w.x - B, y1: w.y, x2: w.x, y2: w.y, wippe: true });
      w.rechts = L.traeger.length;
      L.traeger.push({ x1: w.x, y1: w.y, x2: w.x + B, y2: w.y, wippe: true });
      w.neigung = 0;          // -1 = links unten, 1 = rechts unten (nur fürs Bild)
      w.ziel = 0;
    });
    L.knoepfe.forEach(function (k) { k.gedrueckt = false; });
    L.zuLeitern.forEach(function (l) { l.offen = false; });
    return L;
  }

  function neueFigur(level, nr) {
    const sp = F.spielerNeu(level, level.start[nr]);
    sp.geist = false;
    sp.geistZeit = 0;
    sp.imZiel = false;
    return sp;
  }

  Spiel.StoryLevel = {
    /** Neues Level. id z. B. '1-2', schonGehabt = [true, false, ...] (bereits gesammelte Splitter). */
    neu: function (id, schonGehabt) {
      const vorlage = Spiel.STORY.level[id];
      const level = baueLevel(vorlage);
      return {
        art: 'level',
        id: id,
        level: level,
        spieler: [neueFigur(level, 0), neueFigur(level, 1)],
        leben: [S.herzen, S.herzen],
        gegner: level.gegner.map(function (g, i) {
          const t = level.traeger[g.traeger];
          return { id: i, x: g.von, y: Spiel.traegerY(t, g.von), richtung: 1, zeit: i * 1.7 };
        }),
        splitter: [false, false, false],              // in DIESEM Versuch gesammelt
        schonGehabt: (schonGehabt || [false, false, false]).slice(),
        getroffen: false,                              // wurde jemand getroffen? (zweiter Stern)
        zustand: 'spielen',                            // 'spielen' | 'geschafft' | 'verloren'
        warten: 0,
        zeit: 0,
        animZeit: 0,
        texte: [],
        effekte: [],
        ereignisse: [],
      };
    },

    schritt: function (z, eingaben, dt) {
      z.animZeit += dt;
      z.texte = z.texte.filter(function (t) { t.t += dt; t.y -= 18 * dt; return t.t < 1.2; });
      if (z.zustand !== 'spielen') { z.warten += dt; return; }
      z.zeit += dt;
      const level = z.level;

      bewegeGegner(z, dt);
      z.spieler.forEach(function (sp, nr) {
        const ein = eingaben[nr] || {};
        if (sp.geist) { schwebeGeist(z, sp, nr, dt); return; }
        if (ein.springen) F.sprungWunsch(sp);
        const warLuft = sp.zustand === 'luft', vyVorher = sp.vy;
        if (F.spielerSchritt(sp, ein, level, dt)) melde(z, 'sprung');
        if (warLuft && sp.zustand === 'boden') gelandet(z, sp, nr, vyVorher);
      });
      aktualisiereWippen(z, dt);
      pruefeKnoepfe(z);
      pruefeSplitter(z);
      pruefeGegner(z);
      pruefeZiel(z);
    },
  };

  /* ---------- Wippe ---------- */
  function wippeVon(level, traeger) {
    for (const w of level.wippen) {
      if (w.links === traeger) return { w: w, seite: -1 };
      if (w.rechts === traeger) return { w: w, seite: 1 };
    }
    return null;
  }

  function gelandet(z, sp, nr, vy) {
    const W = S.wippe;
    const auf = wippeVon(z.level, sp.traeger);
    if (!auf) return;
    auf.w.ziel = auf.seite;              // kippt zur Seite, auf der gelandet wurde
    if (vy < W.minFall) return;
    melde(z, 'wippe');
    // Steht der Partner auf dem ANDEREN Ende? Dann fliegt er hoch.
    const anderer = z.spieler[1 - nr];
    const andereSeite = auf.seite < 0 ? auf.w.rechts : auf.w.links;
    if (anderer.geist || anderer.zustand !== 'boden' || anderer.traeger !== andereSeite) return;
    const stark = vy >= W.starkAb;
    anderer.zustand = 'luft';
    anderer.vy = -(stark ? W.katapultStark : W.katapult);
    anderer.coyote = 0;
    anderer.puffer = 0;
    auf.w.ziel = auf.seite;
    melde(z, stark ? 'katapultStark' : 'katapult', { spieler: 1 - nr });
    zeigeText(z, stark ? 'Super-Schwung!' : 'Hui!', anderer.x, anderer.y - 30);
  }

  function aktualisiereWippen(z, dt) {
    const W = S.wippe;
    z.level.wippen.forEach(function (w) {
      // Wer gerade draufsteht, drückt sein Ende nach unten
      let last = 0;
      z.spieler.forEach(function (sp) {
        if (sp.geist || sp.zustand !== 'boden') return;
        if (sp.traeger === w.links) last -= 1;
        if (sp.traeger === w.rechts) last += 1;
      });
      if (last !== 0) w.ziel = Math.sign(last);
      w.neigung += (w.ziel - w.neigung) * (1 - Math.exp(-dt * W.kippTempo));
    });
  }

  /* ---------- Bodenknöpfe: rollen eine Leiter aus ---------- */
  function pruefeKnoepfe(z) {
    const level = z.level;
    level.knoepfe.forEach(function (k) {
      if (k.gedrueckt) return;
      const drauf = z.spieler.some(function (sp) {
        return !sp.geist && sp.zustand === 'boden' && sp.traeger === k.traeger && Math.abs(sp.x - k.x) <= S.level.knopfNah;
      });
      if (!drauf) return;
      k.gedrueckt = true;
      const l = level.zuLeitern[k.leiter];
      if (!l.offen) {
        l.offen = true;
        // Ans Ende der Liste: so ändern sich die Nummern der anderen Leitern nicht
        level.leitern.push({ x: l.x, unten: l.unten, oben: l.oben });
      }
      melde(z, 'knopf');
      zeigeText(z, 'Leiter!', l.x, Spiel.traegerY(level.traeger[l.oben], l.x) + 30);
    });
  }

  /* ---------- Sternsplitter ---------- */
  function pruefeSplitter(z) {
    z.level.splitter.forEach(function (s, i) {
      if (z.splitter[i]) return;
      const nah = z.spieler.some(function (sp) {
        return !sp.geist && Math.hypot(sp.x - s.x, sp.y - 11 - s.y) <= S.level.splitterNah;
      });
      if (!nah) return;
      z.splitter[i] = true;
      melde(z, 'splitter', { neu: !z.schonGehabt[i] });
      zeigeText(z, z.schonGehabt[i] ? '✦' : '+1 ✦', s.x, s.y - 12);
    });
  }

  /* ---------- Grummelwölkchen ---------- */
  function bewegeGegner(z, dt) {
    z.level.gegner.forEach(function (g, i) {
      const e = z.gegner[i];
      e.zeit += dt;
      e.x += e.richtung * g.tempo * dt;
      if (e.x >= g.bis) { e.x = g.bis; e.richtung = -1; }
      if (e.x <= g.von) { e.x = g.von; e.richtung = 1; }
      e.y = Spiel.traegerY(z.level.traeger[g.traeger], e.x);
    });
  }

  function pruefeGegner(z) {
    const r = S.gegner.groesse * S.gegner.trefferFaktor;
    z.spieler.forEach(function (sp, nr) {
      if (sp.geist || sp.schutz > 0) return;
      const zone = F.spielerTrefferzone(sp);
      for (const e of z.gegner) {
        const cx = e.x, cy = e.y - S.gegner.groesse;
        const nx = Spiel.begrenze(cx, zone.x, zone.x + zone.b), ny = Spiel.begrenze(cy, zone.y, zone.y + zone.h);
        if (Math.hypot(cx - nx, cy - ny) < r) { treffer(z, sp, nr); return; }
      }
    });
  }

  function treffer(z, sp, nr) {
    z.getroffen = true;
    z.leben[nr] = Math.max(0, z.leben[nr] - 1);
    melde(z, 'treffer', { spieler: nr });
    if (z.leben[nr] <= 0) {
      werdeGeist(sp);
      melde(z, 'geist', { spieler: nr });
      if (z.spieler.every(function (s) { return s.geist; })) { z.zustand = 'verloren'; z.warten = 0; melde(z, 'verloren'); }
      return;
    }
    sp.schutz = S.level.schutz;
    if (sp.zustand !== 'leiter') { sp.zustand = 'luft'; sp.vy = -S.level.rueckstoss; }
    zeigeText(z, 'Autsch!', sp.x, sp.y - 28);
  }

  /* ---------- Geister-Blase (wie im Koop) ---------- */
  function werdeGeist(sp) {
    sp.geist = true;
    sp.geistZeit = 0;
    sp.zustand = 'luft';
    sp.leiter = -1;
    sp.vx = 0; sp.vy = 0;
    sp.imZiel = false;
  }

  function schwebeGeist(z, sp, nr, dt) {
    const G = S.geist;
    const anderer = z.spieler[1 - nr];
    sp.geistZeit += dt;
    const dx = anderer.x - sp.x, dy = (anderer.y - 14) - sp.y, d = Math.hypot(dx, dy);
    if (d > G.abstand) {
      const s = Math.min(d - G.abstand, G.tempo * dt) / d;
      sp.x += dx * s; sp.y += dy * s;
      if (dx) sp.blick = dx > 0 ? 1 : -1;
    }
    // Retten: der andere berührt die Blase (nach einer kurzen Sperre)
    if (!anderer.geist && sp.geistZeit >= G.sperre && Math.hypot(anderer.x - sp.x, anderer.y - 11 - (sp.y - 11)) <= G.rettAbstand) {
      rette(z, sp, anderer, nr);
    }
  }

  function rette(z, sp, retter, nr) {
    sp.geist = false;
    sp.x = retter.x; sp.y = retter.y;
    sp.zustand = retter.zustand === 'boden' ? 'boden' : 'luft';
    sp.traeger = retter.traeger;
    sp.vy = 0;
    sp.schutz = S.level.schutz;
    z.leben[nr] = S.geist.rettLeben;
    melde(z, 'gerettet', { spieler: nr });
    zeigeText(z, 'Gerettet!', sp.x, sp.y - 30);
  }

  /* ---------- Sternentor: beide müssen hinein ---------- */
  function pruefeZiel(z) {
    const ziel = z.level.ziel;
    const zielY = Spiel.traegerY(z.level.traeger[ziel.traeger], ziel.x);
    let drin = 0;
    z.spieler.forEach(function (sp, nr) {
      const da = !sp.geist && sp.zustand === 'boden' && sp.traeger === ziel.traeger && Math.abs(sp.x - ziel.x) <= S.level.zielNah;
      if (da && !sp.imZiel) melde(z, 'imZiel', { spieler: nr });
      sp.imZiel = da;
      if (da) drin++;
    });
    if (drin === 2) {
      z.zustand = 'geschafft';
      z.warten = 0;
      melde(z, 'geschafft');
      zeigeText(z, 'Geschafft!', ziel.x, zielY - 40);
    }
  }

  function zeigeText(z, text, x, y) {
    z.texte.push({ text: text, x: Spiel.begrenze(x, 40, C.breite - 40), y: y, t: 0 });
  }

  /** Bewertung nach "geschafft": [geschafft, ohne Treffer, unter der Zeit]. */
  Spiel.StoryLevel.sterne = function (z) {
    return [true, !z.getroffen, z.zeit <= Spiel.STORY.level[z.id].zeitZiel];
  };
})();
