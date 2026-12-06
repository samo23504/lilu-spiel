/* =========================================================
   story-draw.js – Zeichnet den Story-Modus: die Weltkarte
   (Sterneninsel von oben). Level und Minispiele kommen dazu.
   Benutzt die Mal-Helfer aus draw.js (Spiel.mal).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const PI2 = Math.PI * 2;

  /** Figur auf der Karte: dieselbe Zeichnung wie im Spiel, mit kleinem Schatten. */
  function zeichneKartenFigur(ctx, sp, zeit, farben, acc) {
    ctx.fillStyle = 'rgba(20, 40, 30, 0.3)';
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 9, 3, 0, 0, PI2); ctx.fill();
    const laeuft = sp.vx !== 0 || sp.vy !== 0;
    Spiel.mal.figur(ctx, { x: sp.x, y: sp.y, vx: laeuft ? sp.blick : 0, vy: 0, blick: sp.blick, zustand: 'boden',
                           laufZeit: sp.laufZeit, schutz: 0, sternZeit: 0 }, zeit, farben, acc);
  }

  function zeichneMeer(ctx, z, zeit) {
    const B = Spiel.ansicht.kulisse;
    ctx.save();
    ctx.translate(0, z.kameraY);
    const v = ctx.createLinearGradient(0, B.y0, 0, B.y1);
    v.addColorStop(0, '#3a7fc4'); v.addColorStop(1, '#5fb4e6');
    ctx.fillStyle = v;
    ctx.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);
    ctx.restore();
    // Kleine Wellen (bewegen sich mit der Welt)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    const y0 = Math.floor((z.kameraY + B.y0) / 40) * 40;
    for (let y = y0; y < z.kameraY + B.y1; y += 40) {
      for (let x = Math.floor(B.x0 / 60) * 60 + ((y / 40) % 2) * 30; x < B.x1; x += 60) {
        const dx = Math.sin(zeit * 1.5 + y * 0.1) * 4;
        ctx.beginPath();
        ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + 6, y - 4, x + dx + 12, y);
        ctx.stroke();
      }
    }
  }

  function zeichneInsel(ctx) {
    const I = Spiel.STORY.insel;
    ctx.fillStyle = '#f3dfa2';                                    // Strand
    I.forEach(function (k) { ctx.beginPath(); ctx.arc(k.x, k.y, k.r + 8, 0, PI2); ctx.fill(); });
    ctx.fillStyle = '#7fcf7a';                                    // Wiese
    I.forEach(function (k) { ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, PI2); ctx.fill(); });
    ctx.fillStyle = '#8fdc88';                                    // hellere Flecken
    I.forEach(function (k, i) { ctx.beginPath(); ctx.arc(k.x - k.r * 0.25, k.y - k.r * 0.3, k.r * 0.45, 0, PI2); ctx.fill(); });
    // Grasbüschel
    ctx.strokeStyle = '#5daf5c'; ctx.lineWidth = 1.2;
    I.forEach(function (k, i) {
      for (let j = 0; j < 4; j++) {
        const x = k.x + Math.cos(i * 3 + j * 1.7) * k.r * 0.6, y = k.y + Math.sin(i * 5 + j * 2.3) * k.r * 0.6;
        ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x - 1, y - 5); ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 6); ctx.moveTo(x + 3, y); ctx.lineTo(x + 4, y - 4); ctx.stroke();
      }
    });
  }

  // Sandweg vom Strand über alle Welten bis zum Schloss
  function zeichneWeg(ctx) {
    const W = Spiel.STORY.welten;
    const punkte = [C.story.karte.start].concat(W.map(function (w) { return { x: w.x, y: w.y + 14 }; }));
    ctx.strokeStyle = '#e8cf8a'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    punkte.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.stroke();
    ctx.setLineDash([3, 7]); ctx.strokeStyle = '#d4b56a'; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Dunkle Gewitterwolke über einem gesperrten Ort
  function zeichneSperrWolke(ctx, x, y, zeit, gross) {
    const s = gross ? 1 : 0.7;
    ctx.save();
    ctx.translate(x, y - 10 * s + Math.sin(zeit * 1.3 + x) * 1.5);
    ctx.fillStyle = 'rgba(52, 40, 78, 0.92)';
    [[-14, 2, 11], [0, -5, 14], [14, 2, 11], [-6, 6, 10], [7, 6, 10]].forEach(function (k) {
      ctx.beginPath(); ctx.arc(k[0] * s, k[1] * s, k[2] * s, 0, PI2); ctx.fill();
    });
    // kleiner Blitz ab und zu
    if (Math.floor(zeit * 2 + x) % 5 === 0) {
      ctx.strokeStyle = '#ffe766'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(2 * s, 10 * s); ctx.lineTo(-2 * s, 17 * s); ctx.lineTo(2 * s, 17 * s); ctx.lineTo(-1 * s, 24 * s); ctx.stroke();
    }
    // Schloss
    ctx.fillStyle = '#ffd86b';
    ctx.fillRect(-4 * s, -3 * s, 8 * s, 6 * s);
    ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.arc(0, -3 * s, 2.8 * s, Math.PI, 0); ctx.stroke();
    ctx.restore();
  }

  function zeichneWeltTor(ctx, w, offen, zeit, splitterDa) {
    ctx.save();
    ctx.translate(w.x, w.y);
    // Steinkreis mit Portal in der Farbe der Welt
    ctx.fillStyle = '#a89cc0';
    ctx.beginPath(); ctx.ellipse(0, 4, 24, 9, 0, 0, PI2); ctx.fill();
    ctx.fillStyle = '#8b7fa8';
    ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(-16, -18); ctx.arc(0, -18, 16, Math.PI, 0); ctx.lineTo(16, 4); ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(0, -12, 2, 0, -10, 16);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, offen ? w.farbe : '#4a405e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-11, 3); ctx.lineTo(-11, -18); ctx.arc(0, -18, 11, Math.PI, 0); ctx.lineTo(11, 3); ctx.closePath(); ctx.fill();
    if (offen) {
      // Wirbel im Portal
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, -10, 5 + Math.sin(zeit * 3) * 1.5, zeit * 2, zeit * 2 + 4); ctx.stroke();
    }
    // Nummer
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(w.nr), 0, -28);
    ctx.restore();
    // Welt geschafft: der Splitter schwebt über dem Tor
    if (splitterDa) Spiel.storySzenen.zeichneSplitter(ctx, w.x + 20, w.y - 30, zeit, 0.8);
    if (!offen) zeichneSperrWolke(ctx, w.x, w.y - 14, zeit, true);
  }

  function zeichneHuette(ctx, o, offen, zeit) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.fillStyle = 'rgba(20, 40, 30, 0.25)';
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, PI2); ctx.fill();
    ctx.fillStyle = '#f6e7c8'; ctx.fillRect(-11, -14, 22, 16);              // Wände
    ctx.fillStyle = '#e07a8f';                                               // Dach
    ctx.beginPath(); ctx.moveTo(-15, -13); ctx.lineTo(0, -26); ctx.lineTo(15, -13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(-3.5, -8, 7, 10);                // Tür
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -19, 3, 0, PI2); ctx.fill();   // Ball am Giebel
    ctx.restore();
    if (!offen) zeichneSperrWolke(ctx, o.x, o.y - 12, zeit, false);
  }

  function zeichneLaden(ctx, o, zeit) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.fillStyle = 'rgba(20, 40, 30, 0.25)';
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 5, 0, 0, PI2); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(-16, -18, 32, 20);
    // gestreiftes Vordach
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#9b7be8';
      ctx.beginPath(); ctx.moveTo(-18 + i * 6, -18); ctx.lineTo(-12 + i * 6, -18); ctx.lineTo(-12 + i * 6, -12); ctx.arc(-15 + i * 6, -12, 3, 0, Math.PI); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#9b7be8'; ctx.fillRect(-18, -24, 36, 6);
    // Hut im Schaufenster
    ctx.fillStyle = '#5c3d8a';
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(0, -10); ctx.lineTo(6, -2); ctx.closePath(); ctx.fill();
    ctx.restore();
    Spiel.storySzenen.zeichneSplitter(ctx, o.x + 14, o.y - 28 + Math.sin(zeit * 2) * 2, zeit, 0.6);
  }

  function zeichneRegenbogen(ctx, o, zeit) {
    const F = ['#ff8fa8', '#ffc38a', '#fff08a', '#9fe59a', '#8fd0ff', '#c4a8ff'];
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.lineWidth = 3;
    F.forEach(function (f, i) {
      ctx.strokeStyle = f;
      ctx.beginPath(); ctx.arc(0, 2, 26 - i * 3, Math.PI, 0); ctx.stroke();
    });
    // Wölkchen an den Enden
    ctx.fillStyle = '#ffffff';
    [-24, 24].forEach(function (x) {
      ctx.beginPath(); ctx.arc(x - 4, 2, 5, 0, PI2); ctx.arc(x + 4, 2, 5, 0, PI2); ctx.arc(x, -1, 6, 0, PI2); ctx.fill();
    });
    ctx.restore();
  }

  // Schild mit dem Namen des Ortes (wenn jemand davor steht)
  function zeichneSchild(ctx, o, text, unterzeile) {
    ctx.font = 'bold 12px sans-serif';
    const b = Math.max(ctx.measureText(text).width, unterzeile ? ctx.measureText(unterzeile).width * 0.9 : 0) + 16;
    const h = unterzeile ? 32 : 20;
    const x = Spiel.begrenze(o.x, b / 2 + 4, C.breite - b / 2 - 4), y = o.y - 52 - h;
    ctx.fillStyle = 'rgba(45, 30, 75, 0.85)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - b / 2, y, b, h, 8); else ctx.rect(x - b / 2, y, b, h);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, y + 14);
    if (unterzeile) {
      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(unterzeile, x, y + 27);
    }
  }

  /**
   * Weltkarte zeichnen. z = Zustand aus story-karte.js,
   * info = { farben: [Palette, Palette], accessoires, levels(welt) -> Anzahl geschaffter Level, fertig(welt) -> bool }
   */
  Spiel.storyZeichneKarte = function (ctx, z, info) {
    const zeit = performance.now() / 1000;
    zeichneMeer(ctx, z, zeit);
    zeichneInsel(ctx);
    zeichneWeg(ctx);

    // Orte von hinten (oben) nach vorne (unten), dazwischen die Figuren
    const dinge = Spiel.STORY.orte.map(function (o) { return { y: o.y, ort: o }; });
    z.spieler.forEach(function (sp, nr) { dinge.push({ y: sp.y, figur: nr }); });
    dinge.sort(function (a, b) { return a.y - b.y; });
    dinge.forEach(function (d) {
      if (d.figur !== undefined) {
        const sp = z.spieler[d.figur];
        zeichneKartenFigur(ctx, sp, z.animZeit, info.farben[d.figur], info.accessoires[d.figur]);
        return;
      }
      const o = d.ort, offen = Spiel.StoryKarte.istOffen(o, z.frei);
      if (o.art === 'welt') zeichneWeltTor(ctx, Spiel.STORY.welten[o.welt - 1], offen, zeit, info.fertig(o.welt));
      else if (o.art === 'huette') zeichneHuette(ctx, o, offen, zeit);
      else if (o.art === 'laden') zeichneLaden(ctx, o, zeit);
      else if (o.art === 'regenbogen') zeichneRegenbogen(ctx, o, zeit);
    });

    // Schild am Ort, an dem jemand steht
    if (z.nah) {
      const o = Spiel.StoryKarte.ort(z.nah);
      const offen = Spiel.StoryKarte.istOffen(o, z.frei);
      let unter;
      if (!offen) unter = '🔒 noch versperrt';
      else if (o.art === 'welt') unter = info.levels(o.welt) + ' von 5 Leveln · ' + (z.beideNah ? 'Springen: los!' : 'beide herkommen!');
      else unter = z.beideNah ? 'Springen: hinein!' : 'beide herkommen!';
      zeichneSchild(ctx, o, o.name, unter);
    }
    // Hinweis über den Figuren ("Wartet auf Blubb!")
    if (z.hinweis) {
      const mx = (z.spieler[0].x + z.spieler[1].x) / 2, my = Math.min(z.spieler[0].y, z.spieler[1].y) - 34;
      Spiel.mal.text(ctx, z.hinweis.text, Spiel.begrenze(mx, 100, C.breite - 100), my, 'bold 14px sans-serif', Math.min(1, z.hinweis.zeit * 2));
    }
  };
})();
