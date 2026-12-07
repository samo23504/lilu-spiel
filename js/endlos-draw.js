/* =========================================================
   endlos-draw.js – Zeichnet den Endlos-Modus "Regenbogenhimmel".
     - Himmel hängt an der Kamera und wechselt mit der Höhe die Stimmung
       (Pastell → Abendrot → Nacht → Polarlicht → Weltraum, siehe config.js)
     - Plattformen und Leitern in weichen Regenbogen-Pastellfarben
     - Herzen, Eiswaffeln, Sterne, Wolken, Blase, Brücke, Glitzerband
   Für Figuren, Wolken usw. werden die Mal-Helfer aus draw.js
   (Spiel.mal) benutzt.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const E = C.endlos;
  const H = C.hoehe;
  const PI2 = Math.PI * 2;
  const M = Spiel.mal;

  // Pastell-Regenbogen (von oben nach unten auf jeder Plattform)
  const REGENBOGEN = ['#ffb3c7', '#ffd6a5', '#fdf3a7', '#c4f5c0', '#a9d6ff', '#cdb9ff'];

  Spiel.endlosZeichne = function (ctx, z) {
    const zeit = z.animZeit;
    const deko = performance.now() / 1000;

    // ---- Himmel: hängt an der Kamera (Fenster-Koordinaten 0..480) ----
    ctx.save();
    ctx.translate(0, z.kameraY);
    zeichneHimmel(ctx, z, deko);
    ctx.restore();

    const s = z.sonder;
    const gewitter = s && s.art === 'gewitter' && s.phase !== 'ankuendigung';

    // ---- Welt ----
    if (gewitter) zeichneBlitze(ctx, z, s, true);        // Vorwarnung hinter allem
    zeichneWelt(ctx, z, zeit, 1);
    for (const w of z.wolken) M.wolke(ctx, w, zeit, false);
    M.effekte(ctx, z.effekte);
    if (z.team) zeichneTeamBand(ctx, z, zeit);
    z.spieler.forEach(function (sp, nr) { zeichneFigur(ctx, z, sp, nr, zeit); });
    if (gewitter) {
      zeichneBlitze(ctx, z, s, false);
      Spiel.mal.boss(ctx, Object.assign({}, s.graf, { y: z.kameraY + s.graf.yFenster }), false);
    }

    // "Das Licht geht aus!": alles dunkel bis auf die Lichtkegel
    const dunkel = dunkelStaerke(z);
    if (dunkel > 0) {
      zeichneDunkel(ctx, z, zeit, dunkel);
      // Gefahren sieht man IMMER: Wolken leuchten, Blitze und Graf kommen obendrauf
      zeichneLeuchtendeWolken(ctx, z, zeit, dunkel);
      if (gewitter) {
        zeichneBlitze(ctx, z, s, true);
        zeichneBlitze(ctx, z, s, false);
        Spiel.mal.boss(ctx, Object.assign({}, s.graf, { y: z.kameraY + s.graf.yFenster }), false);
      }
    }
    M.texte(ctx, z.texte);

    // ---- Vorne, wieder an der Kamera: Warnungen oben, Gefahr unten ----
    ctx.save();
    ctx.translate(0, z.kameraY);
    for (const w of z.warnungen) zeichneWarnung(ctx, w, zeit);
    zeichneUntenRand(ctx, deko);
    ctx.restore();

    if (Spiel.ui.offen()) return;
    // Ankündigung eines Ereignisses (hat Vorrang vor "200 m!")
    if (s && s.phase === 'ankuendigung') zeichneAnkuendigung(ctx, s, zeit);
    else if (z.einblendung) M.banner(ctx, z.einblendung.text, z.einblendung.t * 1.6 / E.einblendDauer);
    else if (z.zeit >= 0 && z.zeit < 1.6 && z.zustand === 'spielen') M.banner(ctx, 'Klettere hoch!', z.zeit);
  };

  /** Plattformen, Leitern, Brücken und Gegenstände (alpha < 1: schwach, z. B. im Dunkeln). */
  function zeichneWelt(ctx, z, zeit, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const b of z.bruecken) if (!b.aktiv) zeichneBrueckenLuecke(ctx, z, b, zeit);
    for (const L of z.level.leitern) zeichneLeiter(ctx, z.level, L, zeit);
    for (const t of z.level.traeger) zeichnePlattform(ctx, t, zeit);
    for (const b of z.bruecken) zeichneSchalter(ctx, z, b, zeit);
    if (alpha >= 1) for (const g of z.gegenstaende) zeichneGegenstand(ctx, g, zeit);
    ctx.restore();
  }

  /* ================= Ereignisse ================= */

  // Ankündigung: großer Text mit Warnschild-Rahmen, pulsiert
  function zeichneAnkuendigung(ctx, s, zeit) {
    const A = E.ereignisse.ankuendigung;
    const a = Spiel.ansicht;
    const p = s.zeit / A;
    const alpha = Math.min(1, s.zeit * 4, (A - s.zeit) * 3);
    const y = a.kameraY + a.sichtH * 0.32;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const puls = 1 + Math.sin(zeit * 10) * 0.04;
    ctx.translate(C.breite / 2, y);
    ctx.scale(puls, puls);
    ctx.fillStyle = s.art === 'gewitter' ? 'rgba(40, 20, 70, 0.85)' : 'rgba(5, 5, 15, 0.9)';
    ctx.strokeStyle = s.art === 'gewitter' ? '#ffe766' : '#9fb4ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-150, -26, 300, 46, 12); else ctx.rect(-150, -26, 300, 46);
    ctx.fill(); ctx.stroke();
    M.text(ctx, (s.art === 'gewitter' ? '⚡ ' : '🔦 ') + s.text, 0, 6, 'bold 20px sans-serif', 1, s.art === 'gewitter' ? '#ffe766' : '#ffffff');
    // kleiner Balken: so bald geht es los
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(-120, 12, 240 * (1 - p), 3);
    ctx.restore();
  }

  // Blitze von Graf Gewitter: warnung = true -> blinkende Spalte, sonst der Einschlag
  function zeichneBlitze(ctx, z, s, warnung) {
    const G = E.ereignisse.gewitter;
    const oben = z.kameraY + s.graf.yFenster - 6, unten = z.kameraY + H + 10;
    s.blitze.forEach(function (bl) {
      if (warnung) {
        if (bl.warn <= 0) return;
        const an = Math.floor(z.animZeit * (bl.warn < 0.4 ? 16 : 8)) % 2 === 0;
        ctx.fillStyle = 'rgba(255, 240, 120, ' + (an ? 0.3 : 0.1) + ')';
        ctx.fillRect(bl.x - G.breite / 2, oben, G.breite, unten - oben);
        ctx.save();
        ctx.translate(bl.x, oben + 16);
        ctx.fillStyle = an ? '#ffe766' : 'rgba(255, 231, 102, 0.5)';
        ctx.strokeStyle = 'rgba(60, 30, 80, 0.8)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(2, -9); ctx.lineTo(-5, 1); ctx.lineTo(0, 1); ctx.lineTo(-2, 9); ctx.lineTo(5, -1); ctx.lineTo(0, -1); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
        return;
      }
      if (bl.warn > 0) return;
      ctx.fillStyle = 'rgba(255, 255, 220, 0.3)';
      ctx.fillRect(bl.x - G.breite / 2, oben, G.breite, unten - oben);
      ctx.beginPath();
      ctx.moveTo(bl.x, oben);
      for (let y = oben + 20, i = 0; y < unten; y += 20, i++) ctx.lineTo(bl.x + Math.sin(i * 7.3 + z.animZeit * 40) * 7, y);
      ctx.lineTo(bl.x, unten);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 250, 180, 0.55)'; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    });
  }

  /** Wie dunkel es gerade ist (0 = hell, 1 = ganz dunkel). Kurz vorher flackert das Licht. */
  function dunkelStaerke(z) {
    const s = z.sonder, D = E.ereignisse.dunkel;
    if (!s || s.art !== 'dunkel') return 0;
    if (s.phase === 'ankuendigung') {
      const rest = E.ereignisse.ankuendigung - s.zeit;
      return rest < 1 && Math.floor(z.animZeit * 9) % 3 === 0 ? 0.7 : 0;   // Flackern
    }
    if (s.phase === 'laeuft') return Math.min(1, s.zeit / D.einblenden);
    return Math.max(0, 1 - s.zeit / D.einblenden);
  }

  /* Dunkelheit: Auf ein Zweitbild ("Maske") wird die Nacht gemalt und an jeder
     Taschenlampe ein Lichtkegel (in Blickrichtung, auf der Leiter nach oben)
     herausradiert. Dann kommt die Maske über das Spielbild. Wolken sieht man
     Plattformen und Leitern so nur im Lichtkegel. Danach wird darübergemalt, was
     man auch im Dunkeln sieht: leuchtende Gegenstände, die Figuren und
     (in endlosZeichne) die leuchtenden Wolken, Blitze und Graf Gewitter. */
  let maske = null;
  function zeichneDunkel(ctx, z, zeit, staerke) {
    const D = E.ereignisse.dunkel;
    const bild = ctx.canvas;
    if (!maske) maske = document.createElement('canvas');
    if (maske.width !== bild.width || maske.height !== bild.height) { maske.width = bild.width; maske.height = bild.height; }
    const m = maske.getContext('2d');
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, maske.width, maske.height);
    m.fillStyle = 'rgba(2, 2, 12, ' + staerke + ')';
    m.fillRect(0, 0, maske.width, maske.height);

    m.setTransform(ctx.getTransform());
    m.globalCompositeOperation = 'destination-out';
    z.spieler.forEach(function (sp) {
      const x = sp.x, y = sp.y - 12;
      // kleiner Lichtkreis um die Figur
      const k = m.createRadialGradient(x, y, 0, x, y, D.eigenLicht);
      k.addColorStop(0, 'rgba(0, 0, 0, 0.9)'); k.addColorStop(1, 'rgba(0, 0, 0, 0)');
      m.fillStyle = k;
      m.beginPath(); m.arc(x, y, D.eigenLicht, 0, PI2); m.fill();
      if (sp.blase || sp.geist) return;               // Blasen haben keine Taschenlampe
      // Lichtkegel
      const w = lampenWinkel(sp);
      const g = m.createRadialGradient(x, y, 4, x, y, D.kegelLaenge);
      g.addColorStop(0, 'rgba(0, 0, 0, 1)');
      g.addColorStop(0.6, 'rgba(0, 0, 0, 0.85)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      m.fillStyle = g;
      m.beginPath();
      m.moveTo(x, y);
      m.arc(x, y, D.kegelLaenge, w - D.kegelWinkel, w + D.kegelWinkel);
      m.closePath();
      m.fill();
    });
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(maske, 0, 0);
    ctx.restore();

    // Was man auch im Dunkeln sieht
    if (D.weltHell > 0) zeichneWelt(ctx, z, zeit, D.weltHell * staerke);
    z.gegenstaende.forEach(function (g) {
      const farbe = g.art === 'herz' ? '255, 120, 170' : g.art === 'stern' ? '255, 235, 130' : '255, 210, 230';
      const schein = ctx.createRadialGradient(g.x, g.y, 1, g.x, g.y, 16);
      schein.addColorStop(0, 'rgba(' + farbe + ', ' + (0.5 * D.leuchten) + ')');
      schein.addColorStop(1, 'rgba(' + farbe + ', 0)');
      ctx.fillStyle = schein;
      ctx.beginPath(); ctx.arc(g.x, g.y, 16, 0, PI2); ctx.fill();
      ctx.save(); ctx.globalAlpha = Math.max(D.leuchten, 1 - staerke); zeichneGegenstand(ctx, g, zeit); ctx.restore();
    });
    z.spieler.forEach(function (sp, nr) { zeichneFigur(ctx, z, sp, nr, zeit); });
  }

  /** Im Dunkeln: jede Wolke bekommt einen leichten Schein und wird über die Nacht gemalt. */
  function zeichneLeuchtendeWolken(ctx, z, zeit, staerke) {
    const L = E.ereignisse.dunkel.wolkenLeuchten * staerke;
    if (L <= 0) return;
    for (const w of z.wolken) {
      const y = w.y - (w.huepf || 0), r = w.r * 2;
      const farbe = w.sturm ? '200, 150, 255' : '190, 200, 255';
      const schein = ctx.createRadialGradient(w.x, y, w.r * 0.4, w.x, y, r);
      schein.addColorStop(0, 'rgba(' + farbe + ', ' + (0.6 * L) + ')');
      schein.addColorStop(1, 'rgba(' + farbe + ', 0)');
      ctx.fillStyle = schein;
      ctx.beginPath(); ctx.arc(w.x, y, r, 0, PI2); ctx.fill();
      M.wolke(ctx, w, zeit, false);
    }
  }

  /** Richtung der Taschenlampe: auf der Leiter nach oben, sonst in Blickrichtung (leicht nach unten). */
  function lampenWinkel(sp) {
    if (sp.zustand === 'leiter') return -Math.PI / 2;
    return sp.blick < 0 ? Math.PI - 0.12 : 0.12;
  }

  /* ================= Himmel ================= */

  // Farbe als [r, g, b] aus '#rrggbb'
  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mischeFarbe(a, b, f) {
    const x = rgb(a), y = rgb(b);
    return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * f); }).join(',') + ')';
  }

  /** Aktuelle Himmels-Stimmung: Farben und wie stark welche Deko zu sehen ist. */
  function stimmung(hoehe) {
    const liste = E.himmel;
    let i = 0;
    for (let k = 0; k < liste.length; k++) if (hoehe >= liste[k].ab) i = k;
    const jetzt = liste[i], vorher = liste[Math.max(0, i - 1)];
    const f = i === 0 ? 1 : Spiel.begrenze((hoehe - jetzt.ab) / 15, 0, 1);   // 15 m weicher Übergang
    const anteil = function (name) { return (vorher[name] ? 1 - f : 0) + (jetzt[name] ? f : 0); };
    const dunkel = function (s) { return s.ab >= 200 ? 1 : 0; };
    return {
      farben: [0, 1, 2].map(function (k) { return mischeFarbe(vorher.farben[k], jetzt.farben[k], f); }),
      sterne: Math.max(0.25, dunkel(vorher) * (1 - f) + dunkel(jetzt) * f),
      wolken: (vorher.ab < 200 ? 1 - f : 0) + (jetzt.ab < 200 ? f : 0),
      polarlicht: anteil('polarlicht'),
      weltraum: anteil('weltraum'),
    };
  }

  // Feste "Zufalls"-Sterne (jedes Mal gleich)
  const STERNE = [];
  (function () {
    let s = 11;
    const zz = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = 0; i < 90; i++) STERNE.push({ x: zz(), y: zz(), g: 0.7 + zz() * 1.4, p: zz() * PI2, v: 1 + zz() * 2 });
  })();

  function zeichneHimmel(ctx, z, t) {
    const B = Spiel.ansicht.kulisse;
    // 3D-Bilder (hintergruende.js) – nur wenn sie nicht geladen sind, der gemalte Himmel
    const gestiegen = (z.startMeter || 0) * E.proMeter - z.kameraY;   // Pixel seit 0 m
    if (Spiel.hintergruende && Spiel.hintergruende.endlos(ctx, B, gestiegen)) return;
    const st = stimmung(z.hoehe);
    const v = ctx.createLinearGradient(0, B.y0, 0, B.y1);
    v.addColorStop(0, st.farben[0]);
    v.addColorStop(0.55, st.farben[1]);
    v.addColorStop(1, st.farben[2]);
    ctx.fillStyle = v;
    ctx.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);

    const hoch = B.y1 - B.y0, breit = B.x1 - B.x0;
    const versatz = -z.kameraY * 0.12;     // Sterne wandern langsam mit (Tiefe)

    // Sterne (tagsüber nur wenige, nachts viele)
    const anzahl = Math.round(STERNE.length * Spiel.begrenze(st.sterne + st.weltraum * 0.5, 0, 1));
    for (let i = 0; i < anzahl; i++) {
      const s = STERNE[i];
      const y = B.y0 + ((s.y * hoch + versatz) % hoch + hoch) % hoch;
      const a = (0.35 + 0.45 * Math.sin(t * s.v + s.p)) * Math.min(1, st.sterne + 0.2);
      ctx.fillStyle = 'rgba(255, 250, 235, ' + a.toFixed(2) + ')';
      ctx.fillRect(B.x0 + s.x * breit, y, s.g, s.g);
    }

    // Polarlicht: grüne und lila Schleier, die sich wellen
    if (st.polarlicht > 0.01) {
      ctx.save();
      ctx.globalAlpha = st.polarlicht * 0.55;
      for (let k = 0; k < 3; k++) {
        const y0 = 70 + k * 55;
        const farbe = ['rgba(120, 255, 190,', 'rgba(140, 200, 255,', 'rgba(210, 140, 255,'][k];
        const g = ctx.createLinearGradient(0, y0 - 40, 0, y0 + 30);
        g.addColorStop(0, farbe + '0)'); g.addColorStop(0.6, farbe + '0.55)'); g.addColorStop(1, farbe + '0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(B.x0, y0 + 30);
        for (let x = B.x0; x <= B.x1 + 10; x += 10) {
          ctx.lineTo(x, y0 - 30 + Math.sin(x * 0.02 + t * (0.4 + k * 0.15) + k) * 14 + Math.sin(x * 0.05 - t * 0.7) * 5);
        }
        ctx.lineTo(B.x1 + 10, y0 + 30);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Weltraum: Planeten mit Ring und ein ferner Nebel
    if (st.weltraum > 0.01) {
      ctx.save();
      ctx.globalAlpha = st.weltraum;
      const py = ((120 + versatz * 0.5) % (hoch + 120) + hoch + 120) % (hoch + 120) + B.y0 - 60;
      const nebel = ctx.createRadialGradient(80, 200, 5, 80, 200, 140);
      nebel.addColorStop(0, 'rgba(200, 120, 255, 0.25)'); nebel.addColorStop(1, 'rgba(200, 120, 255, 0)');
      ctx.fillStyle = nebel;
      ctx.fillRect(B.x0, B.y0, breit, hoch);
      ctx.fillStyle = '#ffc4e1';
      ctx.beginPath(); ctx.arc(290, py, 20, 0, PI2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath(); ctx.arc(284, py - 6, 8, 0, PI2); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 230, 160, 0.8)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(290, py, 33, 7, -0.3, 0, PI2); ctx.stroke();
      ctx.fillStyle = '#a9e4ff';
      ctx.beginPath(); ctx.arc(60, py + 190, 9, 0, PI2); ctx.fill();
      ctx.restore();
    }

    // Weiche Pastell-Wölkchen (verschwinden, wenn es dunkel wird)
    if (st.wolken > 0.01) {
      ctx.fillStyle = 'rgba(255, 240, 250, ' + (0.28 * st.wolken).toFixed(2) + ')';
      for (let i = 0; i < 5; i++) {
        const tempo = 4 + i * 1.3;
        const x = B.x0 - 60 + (((i * 97 + t * tempo) % (breit + 120)) + breit + 120) % (breit + 120);
        const y = B.y0 + (((i * 131 + versatz * 2) % hoch) + hoch) % hoch;
        const s = 0.8 + (i % 3) * 0.3;
        ctx.beginPath();
        ctx.ellipse(x, y, 26 * s, 8 * s, 0, 0, PI2);
        ctx.ellipse(x - 14 * s, y + 2, 14 * s, 6 * s, 0, 0, PI2);
        ctx.ellipse(x + 10 * s, y - 5 * s, 15 * s, 8 * s, 0, 0, PI2);
        ctx.fill();
      }
    }
  }

  // Unten: rosa Schimmer – wer hier hinunterfällt, ist raus
  function zeichneUntenRand(ctx, t) {
    const B = Spiel.ansicht.kulisse;
    const puls = 0.25 + Math.sin(t * 3) * 0.06;
    const g = ctx.createLinearGradient(0, H - 26, 0, H + 6);
    g.addColorStop(0, 'rgba(255, 120, 170, 0)');
    g.addColorStop(1, 'rgba(255, 120, 170, ' + puls.toFixed(2) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(B.x0, H - 26, B.x1 - B.x0, Math.max(32, B.y1 - H + 26));
  }

  // Gleich fällt hier oben eine Wolke herunter: kleiner pulsierender Pfeil am oberen Rand
  function zeichneWarnung(ctx, w, zeit) {
    const a = 0.5 + 0.5 * Math.sin(zeit * 14);
    ctx.save();
    ctx.translate(w.x, 8);
    ctx.globalAlpha = 0.5 + a * 0.5;
    ctx.fillStyle = w.sturm ? '#ffe36b' : '#ffffff';
    ctx.strokeStyle = 'rgba(60, 30, 85, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(0, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ================= Plattformen und Leitern ================= */

  // Regenbogen-Band: sechs weiche Streifen, helle Oberkante, zarter Schatten.
  // Besondere Plattformen (siehe endlos-logik.js): Lücke, wackelnd/abgebrochen, beweglich
  function zeichnePlattform(ctx, t, zeit) {
    if (t.wackel) { zeichneWackelPlattform(ctx, t, zeit); return; }
    if (t.luecke) {
      // Zwei Stücke mit einer Lücke dazwischen
      const a = Math.min(t.x1, t.x2), b = Math.max(t.x1, t.x2);
      band(ctx, a, Spiel.traegerY(t, a), t.luecke.von, Spiel.traegerY(t, t.luecke.von), REGENBOGEN);
      band(ctx, t.luecke.bis, Spiel.traegerY(t, t.luecke.bis), b, Spiel.traegerY(t, b), REGENBOGEN);
      return;
    }
    band(ctx, t.x1, t.y1, t.x2, t.y2, REGENBOGEN);
    if (t.bewegung) {
      // Kleine Pfeile ◄ ► unter der Plattform: "ich bewege mich"
      const mx = (t.x1 + t.x2) / 2, my = (t.y1 + t.y2) / 2 + 14;
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(zeit * 4);
      ctx.fillStyle = '#ffffff';
      [-1, 1].forEach(function (s) {
        ctx.beginPath();
        ctx.moveTo(mx + s * 18, my); ctx.lineTo(mx + s * 11, my - 4); ctx.lineTo(mx + s * 11, my + 4);
        ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    }
  }

  function band(ctx, x1, y1, x2, y2, farben) {
    const d = 1.4;   // Breite eines Streifens
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(15, 8, 30, 0.38)'; ctx.lineWidth = 8;              // Schatten
    ctx.beginPath(); ctx.moveTo(x1, y1 + 8); ctx.lineTo(x2, y2 + 8); ctx.stroke();
    ctx.strokeStyle = 'rgba(35, 18, 55, 0.6)'; ctx.lineWidth = farben.length * d + 3;   // dunkler Rand
    const mitte = 0.7 + farben.length * d / 2 - d / 2;
    ctx.beginPath(); ctx.moveTo(x1, y1 + mitte); ctx.lineTo(x2, y2 + mitte); ctx.stroke();
    for (let i = 0; i < farben.length; i++) {
      const dy = 0.7 + i * d;
      ctx.strokeStyle = farben[i]; ctx.lineWidth = d + 0.5;
      ctx.beginPath(); ctx.moveTo(x1, y1 + dy); ctx.lineTo(x2, y2 + dy); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x1, y1 + 0.4); ctx.lineTo(x2, y2 + 0.4); ctx.stroke();
  }

  // Wackelnde Plattform: blasser, mit Rissen; zittert, sobald jemand draufsteht;
  // abgebrochen: Bruchstücke fallen, kurz vor dem Nachwachsen schimmert ein Umriss
  const BLASS = ['#e9c6d3', '#ecdcc6', '#eee9c6', '#d6ead3', '#cbdcec', '#d9d0ee'];
  function zeichneWackelPlattform(ctx, t, zeit) {
    const w = t.wackel, W = E.wackel;
    if (t.weg) {
      const seit = W.nachwachsen - w.rest;          // Sekunden seit dem Abbrechen
      if (seit < 0.8) {
        // Bruchstücke fallen und drehen sich
        const n = 5;
        ctx.save();
        ctx.globalAlpha = 1 - seit / 0.8;
        for (let i = 0; i < n; i++) {
          const a = t.x1 + (t.x2 - t.x1) * (i + 0.5) / n;
          const y = Spiel.traegerY(t, a) + 160 * seit * seit + 30 * seit * (i % 2);
          ctx.save();
          ctx.translate(a, y);
          ctx.rotate((i % 2 ? 1 : -1) * seit * 3);
          band(ctx, -(t.x2 - t.x1) / n / 2 + 2, 0, (t.x2 - t.x1) / n / 2 - 2, 0, BLASS);
          ctx.restore();
        }
        ctx.restore();
      } else if (w.rest < 1) {
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.2 * Math.sin(zeit * 12);
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
        ctx.restore();
      }
      return;
    }
    const wackelt = w.uhr >= 0;
    const staerke = wackelt ? 1 + 2 * (1 - w.uhr / W.zeit) : 0;    // wird zum Schluss stärker
    const dx = wackelt ? Math.sin(zeit * 55) * staerke * 0.6 : 0;
    const dy = wackelt ? Math.cos(zeit * 47) * staerke * 0.5 : 0;
    ctx.save();
    ctx.translate(dx, dy);
    band(ctx, t.x1, t.y1, t.x2, t.y2, BLASS);
    // Risse
    ctx.strokeStyle = 'rgba(90, 60, 110, 0.55)'; ctx.lineWidth = 0.9;
    for (let i = 1; i < 4; i++) {
      const a = t.x1 + (t.x2 - t.x1) * i / 4;
      const y = Spiel.traegerY(t, a);
      ctx.beginPath(); ctx.moveTo(a - 2, y); ctx.lineTo(a + 1, y + 3); ctx.lineTo(a - 1, y + 5); ctx.lineTo(a + 2, y + 8); ctx.stroke();
    }
    ctx.restore();
  }

  // Leiter mit hellen Holmen und bunten Sprossen; die Brücke leuchtet und schimmert
  function zeichneLeiter(ctx, level, L, zeit) {
    const T = level.traeger;
    if (!T[L.oben] || !T[L.unten]) return;
    const oben = Spiel.traegerY(T[L.oben], L.x);
    const unten = Spiel.traegerY(T[L.unten], L.x);
    ctx.lineCap = 'round';
    if (L.bruecke) {
      const schein = ctx.createLinearGradient(L.x - 16, 0, L.x + 16, 0);
      schein.addColorStop(0, 'rgba(255, 255, 255, 0)');
      schein.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
      schein.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = schein;
      ctx.fillRect(L.x - 16, oben, 32, unten - oben);
    }
    if (!L.bruecke) M.leiterRand(ctx, L.x, oben, unten);   // dunkler Rand + Schatten
    let n = 0;
    for (let y = oben + 6; y < unten - 2; y += 8, n++) {
      const farbton = L.bruecke ? (n * 50 + zeit * 120) % 360 : (n * 55) % 360;
      ctx.strokeStyle = 'hsl(' + farbton + ', 85%, 85%)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L.x - 6, y); ctx.lineTo(L.x + 6, y); ctx.stroke();
    }
    ctx.strokeStyle = L.bruecke ? 'hsl(' + ((zeit * 120) % 360) + ', 90%, 82%)' : '#e9dcff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(L.x - 7, oben); ctx.lineTo(L.x - 7, unten);
    ctx.moveTo(L.x + 7, oben); ctx.lineTo(L.x + 7, unten);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(L.x - 7.6, oben); ctx.lineTo(L.x - 7.6, unten);
    ctx.moveTo(L.x + 6.4, oben); ctx.lineTo(L.x + 6.4, unten);
    ctx.stroke();
  }

  /* ================= Zu zweit: Brücke und Schalter ================= */

  // Noch geschlossene Brücke: gestrichelter, schimmernder Umriss + Hinweis
  function zeichneBrueckenLuecke(ctx, z, b, zeit) {
    const T = z.level.traeger;
    if (!T[b.unten] || !T[b.unten + 1]) return;
    const oben = Spiel.traegerY(T[b.unten + 1], b.x);
    const unten = Spiel.traegerY(T[b.unten], b.x);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(zeit * 4);
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.x - 7, oben); ctx.lineTo(b.x - 7, unten);
    ctx.moveTo(b.x + 7, oben); ctx.lineTo(b.x + 7, unten);
    ctx.stroke();
    ctx.restore();
    const ty = (oben + unten) / 2;
    M.text(ctx, 'Beide auf die Schalter!', Spiel.begrenze(b.x, 75, C.breite - 75), ty + 3, 'bold 9px sans-serif', 0.75 + 0.25 * Math.sin(zeit * 4));
  }

  // Runder Schalter mit Stern; leuchtet, wenn jemand draufsteht
  function zeichneSchalter(ctx, z, b, zeit) {
    const t = z.level.traeger[b.unten];
    if (!t) return;
    b.schalter.forEach(function (sx, i) {
      const sy = Spiel.traegerY(t, sx);
      const an = b.aktiv || b.gedrueckt[i];
      ctx.save();
      ctx.translate(sx, sy);
      if (an) {
        const schein = ctx.createRadialGradient(0, -2, 1, 0, -2, 16);
        schein.addColorStop(0, 'rgba(255, 245, 170, 0.8)'); schein.addColorStop(1, 'rgba(255, 245, 170, 0)');
        ctx.fillStyle = schein;
        ctx.beginPath(); ctx.arc(0, -2, 16, 0, PI2); ctx.fill();
      }
      ctx.fillStyle = an ? '#fff3a0' : 'hsl(' + ((i * 180 + zeit * 60) % 360) + ', 80%, 82%)';
      ctx.strokeStyle = 'rgba(60, 30, 85, 0.7)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(0, an ? -0.8 : -2, 7, an ? 1.5 : 2.6, 0, 0, PI2); ctx.fill(); ctx.stroke();
      ctx.translate(0, an ? -5 : -8);
      ctx.fillStyle = an ? '#ffffff' : 'rgba(255, 255, 255, 0.85)';
      M.sternPfad(ctx, 3, 1.3, 5); ctx.fill();
      ctx.restore();
    });
  }

  // Glitzerband zwischen beiden Figuren (Team-Bonus: doppelte Punkte)
  function zeichneTeamBand(ctx, z, zeit) {
    const a = z.spieler[0], b = z.spieler[1];
    const ax = a.x, ay = a.y - 11, bx = b.x, by = b.y - 11;
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      ctx.strokeStyle = 'hsla(' + ((zeit * 200 + k * 120) % 360) + ', 100%, 85%, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const f = i / 16;
        const welle = Math.sin(f * Math.PI * 3 + zeit * 6 + k * Math.PI) * 3 * Math.sin(f * Math.PI);
        const x = ax + (bx - ax) * f, y = ay + (by - ay) * f + welle;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const f = ((zeit * 0.8 + i / 4) % 1);
      ctx.save();
      ctx.translate(ax + (bx - ax) * f, ay + (by - ay) * f);
      ctx.rotate(zeit * 3 + i);
      ctx.fillStyle = 'hsl(' + ((i * 90 + zeit * 300) % 360) + ', 100%, 88%)';
      M.sternPfad(ctx, 2.4, 1, 4); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    M.text(ctx, '×2', (ax + bx) / 2, Math.min(ay, by) - 32, 'bold 9px sans-serif', 0.9, '#fff3a0');
  }

  /* ================= Gegenstände ================= */

  function zeichneGegenstand(ctx, g, zeit) {
    if (g.art === 'eis') M.eis(ctx, { eis: g, animZeit: zeit });
    else if (g.art === 'stern') M.stern(ctx, g, zeit);
    else if (g.art === 'herz') zeichneHerz(ctx, g, zeit);
  }

  function herzPfad(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.9);
    ctx.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.7, -s * 1.1, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 0.7, -s * 1.1, s * 1.4, -s * 0.1, 0, s * 0.9);
    ctx.closePath();
  }

  function zeichneHerz(ctx, g, zeit) {
    const puls = 1 + Math.sin(zeit * 5) * 0.08;
    ctx.save();
    ctx.translate(g.x, g.y + Math.sin(zeit * 3) * 1.5);
    const schein = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
    schein.addColorStop(0, 'rgba(255, 150, 190, 0.6)'); schein.addColorStop(1, 'rgba(255, 150, 190, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, PI2); ctx.fill();
    ctx.scale(puls, puls);
    ctx.fillStyle = '#ff5c8a'; ctx.strokeStyle = '#c2305e'; ctx.lineWidth = 0.9;
    herzPfad(ctx, 6.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath(); ctx.ellipse(-2.5, -2.2, 1.6, 1.1, -0.5, 0, PI2); ctx.fill();
    ctx.restore();
  }
  Spiel.mal.herzPfad = herzPfad;

  /* ================= Figuren ================= */

  function zeichneFigur(ctx, z, sp, nr, zeit) {
    const P = Spiel.farbwahl.palette(z.farben[nr]);
    const acc = z.accessoires ? z.accessoires[nr] : null;
    if (sp.geist) {
      // 0 Herzen: Geister-Blase, schwebt dem anderen hinterher
      M.blasenFigur(ctx, sp.x, sp.y - 11 + Math.sin(zeit * 3 + nr) * 2, zeit, P, acc, { geist: true, text: 'Hilf mir!', blick: sp.blick });
      return;
    }
    if (sp.blase) {
      // Unten herausgefallen: Blase mit Restzeit-Ring
      M.blasenFigur(ctx, sp.x, sp.y - 11 + Math.sin(zeit * 3 + nr) * 2, zeit, P, acc,
        { rest: Spiel.begrenze(sp.blase.zeit / E.koop.blaseDauer, 0, 1), text: 'Hilfe!', blick: sp.blick });
      return;
    }
    M.figur(ctx, sp, zeit, P, acc);
    if (z.anzahl === 2) {
      const name = C.koop.spieler[nr].name;
      M.text(ctx, name, Spiel.begrenze(sp.x, 20, C.breite - 20), sp.y - 30, 'bold 8px sans-serif', 0.9, P.ui);
    }
  }

})();
