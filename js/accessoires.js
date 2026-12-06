/* =========================================================
   accessoires.js – Hüte, Krone, Umhang, Schal und Brille für die
   Axolotl: zeichnen und freischalten.

   Die Liste (Name, Hinweis, Bedingung) steht in config.js unter
   Spiel.CONFIG.accessoires. Hier steht nur, wie jedes aussieht.

   Gezeichnet wird in den Koordinaten der Figur (siehe maleLilu in
   draw.js): Ursprung zwischen den Füßen, +x = Blickrichtung,
   Kopf-Mitte bei (3, -14), Augen bei (0.8, -15) und (6.6, -15).
   Beim Klettern sieht man die Figur von hinten: Kopf-Mitte (0, -15).

   Jedes Accessoire kann auf drei Ebenen malen:
     hinten  ganz hinten (hinter Schwanz und Körper)
     hals    über dem Körper, aber unter dem Kopf  – z. B. Schal, Umhang
     vorne   ganz vorne (über dem Kopf)            – z. B. Hut, Brille
   Weil alles relativ zum Kopf gemalt wird, sitzt es bei jeder Farbe
   und jeder Bewegung (Laufen, Springen, Klettern) richtig.

   NEUES ACCESSOIRE: Eintrag in config.js + hier in ZEICHNER eine
   Funktion mit derselben id (seite + ruecken, je mit den Ebenen, die
   es braucht) + symbol (wohin das Bild im Auswahlknopf rückt).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const PI2 = Math.PI * 2;

  /* ---------- Kleine Mal-Helfer ---------- */
  function stern(ctx, x, y, aussen, innen, zacken) {
    ctx.beginPath();
    for (let i = 0; i < zacken * 2; i++) {
      const r = i % 2 === 0 ? aussen : innen;
      const w = i * Math.PI / zacken - Math.PI / 2;
      ctx.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
    }
    ctx.closePath();
  }

  // Wie stark weht etwas Lockeres (Umhang, Schalenden)? Beim Laufen und Springen mehr.
  function wehen(o) {
    const t = o.zeit || 0;
    const extra = o.pose === 'luft' ? 2.2 : o.pose === 'laufen' ? 1.4 : 0;
    return Math.sin(t * 5) * 0.8 + extra;
  }

  /* ---------- Partyhut: spitzer Hut mit bunten Streifen und Bommel ---------- */
  function partyhut(ctx, o) {
    ctx.beginPath();
    ctx.moveTo(-4.3, 0); ctx.lineTo(0, -10.5); ctx.lineTo(4.3, 0); ctx.closePath();
    ctx.fillStyle = '#ff8fc0'; ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.lineWidth = 1.4;
    [['#fff27a', -6], ['#8fd6ff', -2], ['#fff27a', 2], ['#8fd6ff', 6]].forEach(function (s) {
      ctx.strokeStyle = s[0];
      ctx.beginPath(); ctx.moveTo(s[1] - 4, 0); ctx.lineTo(s[1] + 4, -10); ctx.stroke();
    });
    ctx.restore();
    ctx.strokeStyle = '#c2307a'; ctx.lineWidth = 0.7; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-4.3, 0); ctx.lineTo(0, -10.5); ctx.lineTo(4.3, 0); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#ffd6a5';
    ctx.beginPath(); ctx.ellipse(0, 0, 4.7, 1.2, 0, 0, PI2); ctx.fill();
    // Bommel wackelt ein bisschen
    const w = Math.sin((o.zeit || 0) * 6) * 0.5;
    ctx.fillStyle = '#fff3a0'; ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.arc(w, -11.2, 1.9, 0, PI2); ctx.fill(); ctx.stroke();
  }

  /* ---------- Königskrone: goldene Zacken mit Edelsteinen ---------- */
  function krone(ctx) {
    const gold = ctx.createLinearGradient(0, -6.5, 0, 0);
    gold.addColorStop(0, '#fff2a8'); gold.addColorStop(1, '#f2b82e');
    ctx.beginPath();
    ctx.moveTo(-5, 0); ctx.lineTo(-5.6, -5.2); ctx.lineTo(-2.7, -2.6); ctx.lineTo(0, -6.8);
    ctx.lineTo(2.7, -2.6); ctx.lineTo(5.6, -5.2); ctx.lineTo(5, 0); ctx.closePath();
    ctx.fillStyle = gold; ctx.fill();
    ctx.strokeStyle = '#b07a10'; ctx.lineWidth = 0.7; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#fff6c8';
    [[-5.6, -5.2], [0, -6.8], [5.6, -5.2]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 0.9, 0, PI2); ctx.fill(); });
    [['#ff4d6d', 0, 1.1], ['#6fc3ff', -3, 0.8], ['#6fe09a', 3, 0.8]].forEach(function (g) {
      ctx.fillStyle = g[0]; ctx.beginPath(); ctx.arc(g[1], -1.5, g[2], 0, PI2); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(-4.2, -0.6); ctx.lineTo(4.2, -0.6); ctx.stroke();
  }

  /* ---------- Blitz-Umhang: dunkelblau mit gelben Blitzen ---------- */
  function blitz(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 1.6 * s, y + 2.8 * s); ctx.lineTo(x - 0.2 * s, y + 2.8 * s);
    ctx.lineTo(x - 1.8 * s, y + 5.6 * s); ctx.lineTo(x + 1.4 * s, y + 2 * s); ctx.lineTo(x, y + 2 * s);
    ctx.lineTo(x + 1.2 * s, y); ctx.closePath();
    ctx.fillStyle = '#ffe14d'; ctx.fill();
  }
  const UMHANG = '#3c3f96', UMHANG_RAND = '#23265f';

  // liegt über dem Rücken (über Körper und Schwanzansatz) und weht nach hinten
  function umhangSeite(ctx, o) {
    const w = wehen(o);
    ctx.beginPath();
    ctx.moveTo(2, -11.2);
    ctx.quadraticCurveTo(-4, -13, -8, -10);
    ctx.quadraticCurveTo(-11 - w, -6, -13 - w * 1.5, -1.8);
    ctx.quadraticCurveTo(-10.5 - w, -3, -9 - w * 0.7, -1.4);
    ctx.quadraticCurveTo(-7, -3.2, -5, -2.2);
    ctx.quadraticCurveTo(-1.5, -5.5, 1.2, -8.8);
    ctx.closePath();
    ctx.fillStyle = UMHANG; ctx.fill();
    ctx.strokeStyle = UMHANG_RAND; ctx.lineWidth = 0.7; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.save(); ctx.clip();
    blitz(ctx, -4 - w * 0.3, -10.4, 1);
    blitz(ctx, -9.4 - w, -6, 0.65);
    ctx.restore();
  }
  function umhangSpange(ctx) {
    ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#b08a10'; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.arc(1.6, -10.4, 1.1, 0, PI2); ctx.fill(); ctx.stroke();
  }
  function umhangRuecken(ctx, o) {
    const w = wehen(o) * 0.5;
    ctx.beginPath();
    ctx.moveTo(-4.6, -11.8); ctx.lineTo(4.6, -11.8);
    ctx.lineTo(7.2 + w, -0.6);
    ctx.quadraticCurveTo(3.5, -2.2, 0, -0.4);
    ctx.quadraticCurveTo(-3.5, -2.2, -7.2 - w, -0.6);
    ctx.closePath();
    ctx.fillStyle = UMHANG; ctx.fill();
    ctx.strokeStyle = UMHANG_RAND; ctx.lineWidth = 0.7; ctx.lineJoin = 'round'; ctx.stroke();
    blitz(ctx, 0.6, -9.5, 1.15);
  }

  /* ---------- Regenbogen-Schal: gestreift, ein Ende weht nach hinten ---------- */
  const SCHAL = ['#ff9fbf', '#ffd27f', '#fff29a', '#a8eea0', '#9fd0ff', '#c6a8ff'];
  function schalBand(ctx, x, y, rx, ry) {
    const h = ry * 2 / SCHAL.length;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, PI2); ctx.clip();
    SCHAL.forEach(function (f, i) { ctx.fillStyle = f; ctx.fillRect(x - rx, y - ry + i * h, rx * 2, h + 0.1); });
    ctx.restore();
    ctx.strokeStyle = 'rgba(120, 70, 140, 0.6)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, PI2); ctx.stroke();
  }
  function schalEnde(ctx, x0, y0, x1, y1) {
    // breites, gestreiftes Ende mit Fransen
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
    for (let i = 0; i < 3; i++) {
      const v = (i - 1) * 0.9;
      ctx.strokeStyle = SCHAL[i * 2]; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0 + nx * v, y0 + ny * v); ctx.lineTo(x1 + nx * v, y1 + ny * v); ctx.stroke();
    }
    ctx.strokeStyle = '#fff29a'; ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) { ctx.moveTo(x1 + nx * i, y1 + ny * i); ctx.lineTo(x1 + nx * i + dx / l * 1.4, y1 + ny * i + dy / l * 1.4); }
    ctx.stroke();
  }
  function schalSeite(ctx, o) {
    const w = wehen(o);
    schalEnde(ctx, -3.5, -8.3, -9.5 - w * 1.3, -4.6 + w * 0.3);
    schalBand(ctx, 1, -8.1, 6.2, 2);
  }
  function schalRuecken(ctx, o) {
    const w = wehen(o) * 0.6;
    schalBand(ctx, 0, -10.4, 6, 1.8);
    schalEnde(ctx, -2, -10, -3.2 - w, -4.4);
  }

  /* ---------- Sternenbrille: zwei Sterne als Gläser ---------- */
  function brilleSeite(ctx) {
    ctx.lineJoin = 'round';
    // Bügel nach hinten
    ctx.strokeStyle = '#d99a1a'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(-1.6, -15.4); ctx.lineTo(-4.6, -14.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2.9, -15.6); ctx.quadraticCurveTo(3.7, -16.6, 4.5, -15.6); ctx.stroke();
    [0.8, 6.6].forEach(function (x) {
      stern(ctx, x, -15.1, 2.9, 1.45, 5);
      ctx.fillStyle = 'rgba(255, 150, 205, 0.55)'; ctx.fill();
      ctx.strokeStyle = '#ffcc33'; ctx.lineWidth = 0.75; ctx.stroke();
    });
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath(); ctx.arc(6, -16.2, 0.45, 0, PI2); ctx.arc(0.2, -16.2, 0.45, 0, PI2); ctx.fill();
  }
  function brilleRuecken(ctx) {
    ctx.strokeStyle = '#ffcc33'; ctx.lineWidth = 0.8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.2, -15.4); ctx.quadraticCurveTo(0, -12.6, 7.2, -15.4);   // Band um den Hinterkopf
    ctx.stroke();
    stern(ctx, -7.4, -15.4, 1.6, 0.8, 5); ctx.fillStyle = '#ffcc33'; ctx.fill();
    stern(ctx, 7.4, -15.4, 1.6, 0.8, 5); ctx.fill();
  }

  /* ---------- Blumenkranz: bunte Blüten mit Blättchen (Story-Laden) ---------- */
  function bluete(ctx, x, y, farbe, r) {
    ctx.fillStyle = farbe;
    for (let i = 0; i < 5; i++) {
      const w = i * PI2 / 5;
      ctx.beginPath(); ctx.arc(x + Math.cos(w) * r, y + Math.sin(w) * r, r * 0.85, 0, PI2); ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, PI2); ctx.fill();
  }
  function blumenkranz(ctx) {
    ctx.strokeStyle = '#5fae4f'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.2, 1.6, 0, 0, PI2); ctx.stroke();
    ctx.fillStyle = '#7fcf6a';
    [[-4.5, 0.6, -0.6], [4.8, 0.4, 0.6], [0.6, 1.3, 0]].forEach(function (b) {
      ctx.beginPath(); ctx.ellipse(b[0], b[1], 1.6, 0.8, b[2], 0, PI2); ctx.fill();
    });
    [[-5.4, -0.4, '#ff8fb8'], [-2.2, -1.2, '#ffffff'], [1.2, -1.4, '#c6a0ff'], [4.4, -0.8, '#ff9f7a'], [6.2, 0.6, '#ffffff']].forEach(function (b) {
      bluete(ctx, b[0], b[1], b[2], 0.95);
    });
  }

  /* ---------- Piratenhut: schwarzer Dreispitz mit Totenkopf und goldenem Rand ---------- */
  function piratenhut(ctx) {
    ctx.beginPath();
    ctx.moveTo(-7.5, 0.6);
    ctx.quadraticCurveTo(-6, -2, -4.6, -3.2);
    ctx.quadraticCurveTo(-3, -8.4, 0, -8.2);
    ctx.quadraticCurveTo(3, -8.4, 4.6, -3.2);
    ctx.quadraticCurveTo(6, -2, 7.5, 0.6);
    ctx.quadraticCurveTo(0, -2.4, -7.5, 0.6);
    ctx.closePath();
    ctx.fillStyle = '#2a2433'; ctx.fill();
    ctx.strokeStyle = '#e8b830'; ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.stroke();
    // Totenkopf (freundlich)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -4.8, 1.7, 0, PI2); ctx.fill();
    ctx.fillRect(-1, -3.6, 2, 1);
    ctx.fillStyle = '#2a2433';
    ctx.beginPath(); ctx.arc(-0.6, -5, 0.45, 0, PI2); ctx.arc(0.6, -5, 0.45, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-2.4, -1.6); ctx.lineTo(2.4, -3.6); ctx.moveTo(2.4, -1.6); ctx.lineTo(-2.4, -3.6); ctx.stroke();
  }

  /* ---------- Kopfhörer: Bügel über dem Kopf, runde Muscheln an den Ohren ---------- */
  function kopfhoererSeite(ctx) {
    ctx.strokeStyle = '#5b5f74'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(3, -14, 7.6, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();   // Bügel
    ctx.fillStyle = '#ff6f91'; ctx.strokeStyle = '#c23a62'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.ellipse(-3.2, -13.2, 2.2, 3, 0.15, 0, PI2); ctx.fill(); ctx.stroke();   // Muschel
    ctx.fillStyle = '#ffd1dc';
    ctx.beginPath(); ctx.ellipse(-3.4, -13.2, 0.9, 1.5, 0.15, 0, PI2); ctx.fill();
  }
  function kopfhoererRuecken(ctx) {
    ctx.strokeStyle = '#5b5f74'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -14.5, 7.6, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = '#ff6f91'; ctx.strokeStyle = '#c23a62'; ctx.lineWidth = 0.6;
    [-7.4, 7.4].forEach(function (x) { ctx.beginPath(); ctx.ellipse(x, -13.5, 1.8, 2.8, 0, 0, PI2); ctx.fill(); ctx.stroke(); });
  }

  /* ---------- Zauberhut: hoher blauer Hut mit Sternen und Mond, Spitze knickt ab ---------- */
  function zauberhut(ctx, o) {
    const w = Math.sin((o.zeit || 0) * 3) * 0.4;
    ctx.beginPath();
    ctx.moveTo(-4.6, 0);
    ctx.quadraticCurveTo(-2.5, -7, -0.8, -11.5);
    ctx.quadraticCurveTo(1.5 + w, -14, 4.5 + w, -12.6);
    ctx.quadraticCurveTo(1.6, -11.4, 1.6, -9.5);
    ctx.quadraticCurveTo(3, -4, 4.6, 0);
    ctx.closePath();
    ctx.fillStyle = '#4b4fc9'; ctx.fill();
    ctx.strokeStyle = '#2b2d7a'; ctx.lineWidth = 0.6; ctx.lineJoin = 'round'; ctx.stroke();
    stern(ctx, -1, -4.5, 1.5, 0.7, 5); ctx.fillStyle = '#ffe14d'; ctx.fill();
    stern(ctx, 1.6, -7.6, 0.9, 0.45, 5); ctx.fill();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.arc(4.6 + w, -12.6, 0.9, 0, PI2); ctx.fill();          // Bommel an der Spitze
    ctx.fillStyle = '#6f73e8';                                                   // breite Krempe
    ctx.beginPath(); ctx.ellipse(0, 0, 7.6, 1.6, 0, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#2b2d7a'; ctx.stroke();
  }

  /* ---------- Welche Funktion auf welcher Ebene? ----------
     seite / ruecken: { hinten, hals, vorne } (nur, was gebraucht wird)
     symbol: Mitte und Größe des Bildes im Auswahlknopf (Figur-Koordinaten) */
  const aufKopf = function (male, x, y, winkel) {
    return function (ctx, o) { ctx.save(); ctx.translate(x, y); if (winkel) ctx.rotate(winkel); male(ctx, o); ctx.restore(); };
  };
  const ZEICHNER = {
    partyhut: {
      seite: { vorne: aufKopf(partyhut, 2.6, -19.3, -0.22) },
      ruecken: { vorne: aufKopf(partyhut, 0, -20.3) },
      symbol: { x: 1.5, y: -25, groesse: 15 },
    },
    krone: {
      seite: { vorne: aufKopf(krone, 3, -19.4, -0.08) },
      ruecken: { vorne: aufKopf(krone, 0, -20.2) },
      symbol: { x: 3, y: -22.6, groesse: 13 },
    },
    umhang: {
      seite: { hals: function (ctx, o) { umhangSeite(ctx, o); umhangSpange(ctx); } },
      ruecken: { hals: umhangRuecken },
      symbol: { x: -5, y: -6.5, groesse: 17 },
    },
    schal: {
      seite: { hals: schalSeite },
      ruecken: { hals: schalRuecken },
      symbol: { x: -2, y: -7, groesse: 14 },
    },
    brille: {
      seite: { vorne: brilleSeite },
      ruecken: { vorne: brilleRuecken },
      symbol: { x: 2.4, y: -15.3, groesse: 16 },
    },
    blumenkranz: {
      seite: { vorne: aufKopf(blumenkranz, 2.8, -19.6, -0.1) },
      ruecken: { vorne: aufKopf(blumenkranz, 0, -20.2) },
      symbol: { x: 2.8, y: -20, groesse: 15 },
    },
    piratenhut: {
      seite: { vorne: aufKopf(piratenhut, 2.8, -19.3, -0.08) },
      ruecken: { vorne: aufKopf(piratenhut, 0, -20.1) },
      symbol: { x: 2.8, y: -23, groesse: 17 },
    },
    kopfhoerer: {
      seite: { vorne: kopfhoererSeite },
      ruecken: { vorne: kopfhoererRuecken },
      symbol: { x: 1.5, y: -16.5, groesse: 18 },
    },
    zauberhut: {
      seite: { vorne: aufKopf(zauberhut, 2.6, -19.3, -0.15) },
      ruecken: { vorne: aufKopf(zauberhut, 0, -20.3) },
      symbol: { x: 2.5, y: -25.5, groesse: 17 },
    },
  };

  /* =========================================================
     Freischalten
     ========================================================= */
  // Neu freigeschaltete Accessoires, für die noch der Belohnungs-Bildschirm kommt
  const warteschlange = [];

  function schalteFrei(liste) {
    const neu = liste.filter(function (a) { return Spiel.speicher.schalteFrei(a.id); });
    neu.forEach(function (a) { warteschlange.push(a.id); });
    return neu.map(function (a) { return a.id; });
  }

  Spiel.accessoires = {
    get liste() { return C.accessoires; },

    /** Eintrag aus config.js (oder null). */
    info: function (id) {
      for (const a of C.accessoires) if (a.id === id) return a;
      return null;
    },
    gueltig: function (id) { return !!(this.info(id) && ZEICHNER[id]); },

    /**
     * Malt Accessoire id auf einer Ebene ('hinten', 'hals', 'vorne').
     * ruecken = true: Figur klettert und ist von hinten zu sehen.
     * o = die Daten der Figur (zeit, pose ...) – wie bei maleLilu.
     */
    male: function (ctx, id, ebene, o, ruecken) {
      const z = ZEICHNER[id];
      const f = z && z[ruecken ? 'ruecken' : 'seite'][ebene];
      if (!f) return;
      ctx.save();
      f(ctx, o);
      ctx.restore();
    },

    /**
     * Bild für einen Auswahlknopf: das Accessoire allein, mittig in einem
     * Feld der Größe b × h. gesperrt = als dunkle Silhouette.
     */
    maleSymbol: function (ctx, id, b, h, zeit, gesperrt) {
      const z = ZEICHNER[id];
      if (!z) return;
      const s = Math.min(b, h) / z.symbol.groesse;
      ctx.save();
      ctx.translate(b / 2, h / 2);
      ctx.scale(s, s);
      ctx.translate(-z.symbol.x, -z.symbol.y);
      const o = { zeit: zeit, pose: 'stehen' };
      ['hinten', 'hals', 'vorne'].forEach(function (e) { if (z.seite[e]) { ctx.save(); z.seite[e](ctx, o); ctx.restore(); } });
      ctx.restore();
      if (gesperrt) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(215, 205, 245, 0.5)';   // blasse Silhouette (Menü ist dunkel)
        ctx.fillRect(0, 0, b, h);
        ctx.restore();
      }
    },

    /** Alle Stufen eines Modus geschafft ('mittel', 'schwer', 'koop'). Gibt neue ids zurück. */
    beiSieg: function (modus) {
      return schalteFrei(C.accessoires.filter(function (a) { return a.frei.gewonnen === modus; }));
    },

    /** Endlos-Modus: so hoch gekommen (Meter). Gibt neue ids zurück. */
    beiHoehe: function (meter) {
      return schalteFrei(C.accessoires.filter(function (a) { return a.frei.hoehe && meter >= a.frei.hoehe; }));
    },

    /* Wahl für zwei Figuren (Koop, Endlos zu zweit). Online setzt die Lobby
       netzWahl, denn dort darf jeder tragen, was auf SEINEM Gerät frei ist. */
    netzWahl: null,
    koopWahl: function () {
      const w = this.netzWahl || Spiel.speicher.koopAccessoires();
      return [0, 1].map(function (i) { return Spiel.accessoires.gueltig(w[i]) ? w[i] : null; });
    },

    /** Nächstes Accessoire, für das der Belohnungs-Bildschirm noch fehlt (oder null). */
    nimmNeues: function () { return warteschlange.length ? warteschlange.shift() : null; },
    hatNeues: function () { return warteschlange.length > 0; },
  };
})();
