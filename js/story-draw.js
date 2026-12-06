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

  /* =========================================================
     LEVEL (Wolkenwiesen)
     ========================================================= */

  function zeichneLevelHimmel(ctx, zeit) {
    const B = Spiel.ansicht.kulisse;
    const v = ctx.createLinearGradient(0, B.y0, 0, B.y1);
    v.addColorStop(0, '#8fd0ff'); v.addColorStop(0.65, '#cfeeff'); v.addColorStop(1, '#ffe3ef');
    ctx.fillStyle = v;
    ctx.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);
    // ziehende Schäfchenwolken im Hintergrund
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 97 + zeit * (6 + i * 2)) % (B.x1 - B.x0 + 120)) + B.x0 - 60, y = 40 + i * 70;
      ctx.beginPath(); ctx.arc(x, y, 14, 0, PI2); ctx.arc(x + 16, y - 6, 18, 0, PI2); ctx.arc(x + 34, y, 13, 0, PI2); ctx.fill();
    }
    // sanfte Hügel ganz unten
    ctx.fillStyle = '#b9ecb0';
    ctx.beginPath(); ctx.ellipse(80, C.hoehe + 30, 160, 60, 0, 0, PI2); ctx.ellipse(300, C.hoehe + 40, 170, 70, 0, 0, PI2); ctx.fill();
  }

  // Plattform als flauschiger Wolkenstreifen
  function zeichneWolkenPlattform(ctx, t) {
    const x1 = Math.min(t.x1, t.x2), x2 = Math.max(t.x1, t.x2);
    const y1 = Spiel.traegerY(t, x1), y2 = Spiel.traegerY(t, x2);
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 1); ctx.lineTo(x2, y2 + 1); ctx.lineTo(x2, y2 + 9); ctx.lineTo(x1, y1 + 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let x = x1 + 5; x <= x2 - 3; x += 9) {
      const y = Spiel.traegerY(t, x);
      ctx.beginPath(); ctx.arc(x, y + 3, 5.5, 0, PI2); ctx.fill();
    }
    ctx.fillRect(x1, Math.min(y1, y2) + 1, x2 - x1, 4);
  }

  function zeichneLeiterStory(ctx, level, L) {
    const oben = Spiel.traegerY(level.traeger[L.oben], L.x), unten = Spiel.traegerY(level.traeger[L.unten], L.x);
    ctx.strokeStyle = '#c99a63'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L.x - 6, oben); ctx.lineTo(L.x - 6, unten); ctx.moveTo(L.x + 6, oben); ctx.lineTo(L.x + 6, unten); ctx.stroke();
    ctx.strokeStyle = '#e6bf8a'; ctx.lineWidth = 1.6;
    for (let y = oben + 6; y < unten; y += 9) { ctx.beginPath(); ctx.moveTo(L.x - 6, y); ctx.lineTo(L.x + 6, y); ctx.stroke(); }
  }

  // Eingerollte Leiter oben an der Plattform + gestrichelt, wo sie hinkommt
  function zeichneZuLeiter(ctx, level, L, zeit) {
    const oben = Spiel.traegerY(level.traeger[L.oben], L.x), unten = Spiel.traegerY(level.traeger[L.unten], L.x);
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(150, 110, 70, 0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(L.x - 6, oben + 12); ctx.lineTo(L.x - 6, unten); ctx.moveTo(L.x + 6, oben + 12); ctx.lineTo(L.x + 6, unten); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#c99a63';
    ctx.beginPath(); ctx.ellipse(L.x, oben + 8, 9, 5, 0, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#8a6438'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(L.x, oben + 8, 5, 2.5, 0, 0, PI2); ctx.stroke();
  }

  function zeichneKnopf(ctx, level, k, zeit) {
    const y = Spiel.traegerY(level.traeger[k.traeger], k.x);
    ctx.fillStyle = '#8b7fa8';
    ctx.fillRect(k.x - 8, y - 2, 16, 3);
    ctx.fillStyle = k.gedrueckt ? '#6fd08a' : '#ff6f91';
    ctx.beginPath(); ctx.ellipse(k.x, y - (k.gedrueckt ? 2 : 4), 6, k.gedrueckt ? 1.5 : 3, 0, 0, PI2); ctx.fill();
    if (!k.gedrueckt && Math.floor(zeit * 2) % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 111, 145, 0.8)';
      ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('▼', k.x, y - 10);
    }
  }

  function zeichneWippe(ctx, w) {
    const B = C.story.wippe.breite;
    // Drehpunkt (Wolken-Sockel)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(w.x, w.y + 5, 7, 0, PI2); ctx.fill();
    ctx.fillStyle = '#b48ae8';
    ctx.beginPath(); ctx.moveTo(w.x - 6, w.y + 8); ctx.lineTo(w.x, w.y - 1); ctx.lineTo(w.x + 6, w.y + 8); ctx.closePath(); ctx.fill();
    // Brett (kippt nur im Bild – die Physik bleibt waagerecht)
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.neigung * 0.18);
    const g = ctx.createLinearGradient(-B, 0, B, 0);
    g.addColorStop(0, '#ffb3d1'); g.addColorStop(0.5, '#fff1a8'); g.addColorStop(1, '#a8dcff');
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-B, -1, 2 * B, 5, 2.5); else ctx.rect(-B, -1, 2 * B, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 80, 160, 0.6)'; ctx.lineWidth = 1; ctx.stroke();
    // Pfeile an den Enden: "hier springen"
    ctx.fillStyle = 'rgba(120, 80, 160, 0.5)';
    [-B + 6, B - 6].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x - 3, -6); ctx.lineTo(x + 3, -6); ctx.lineTo(x, -3); ctx.closePath(); ctx.fill(); });
    ctx.restore();
  }

  // Grummelwölkchen: kleine dunkle Wolke mit grimmigem Blick
  function zeichneGegner(ctx, e) {
    const r = C.story.gegner.groesse;
    const y = e.y - r - Math.abs(Math.sin(e.zeit * 6)) * 2;
    ctx.save();
    ctx.translate(e.x, y);
    ctx.fillStyle = '#6e6a8c';
    ctx.beginPath(); ctx.arc(-5, 2, r * 0.7, 0, PI2); ctx.arc(5, 2, r * 0.7, 0, PI2); ctx.arc(0, -2, r * 0.85, 0, PI2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    const b = e.richtung;
    ctx.beginPath(); ctx.arc(-2.5 + b * 1.5, -1, 2, 0, PI2); ctx.arc(2.5 + b * 1.5, -1, 2, 0, PI2); ctx.fill();
    ctx.fillStyle = '#2a2240';
    ctx.beginPath(); ctx.arc(-2.5 + b * 2.2, -0.6, 1, 0, PI2); ctx.arc(2.5 + b * 2.2, -0.6, 1, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#2a2240'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-5 + b, -4.5); ctx.lineTo(-1 + b, -3.2); ctx.moveTo(5 + b, -4.5); ctx.lineTo(1 + b, -3.2); ctx.stroke();
    // Regentröpfchen
    ctx.fillStyle = 'rgba(120, 170, 255, 0.8)';
    const t = (e.zeit * 2) % 1;
    ctx.beginPath(); ctx.arc(-3, 8 + t * 6, 1, 0, PI2); ctx.arc(3, 8 + ((t + 0.5) % 1) * 6, 1, 0, PI2); ctx.fill();
    ctx.restore();
  }

  /* ---------- Wolkenschaf Wolle (Boss Welt 1) ----------
     b = { x, y, phase, aufgeblasen (0..1), treffer, t, zeit }  (y = Mitte des Körpers) */
  function zeichneWolle(ctx, b, zeit) {
    const W = C.story.wolle;
    if (b.phase === 'besiegt') {
      // zerplatzt in Wollflocken
      const p = Math.min(1, b.t / W.besiegtZeit);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (1 - p) + ')';
      for (let i = 0; i < 10; i++) {
        const w = i * PI2 / 10;
        ctx.beginPath(); ctx.arc(b.x + Math.cos(w) * p * 60, b.y + Math.sin(w) * p * 60 + p * p * 30, 7 * (1 - p * 0.5), 0, PI2); ctx.fill();
      }
      return;
    }
    const r = W.groesse * (1 + b.aufgeblasen * 0.55);
    const muede = b.phase === 'erschoepft' || b.phase === 'sinken';
    const blink = b.phase === 'getroffen' && Math.floor(b.t * 12) % 2 === 0;
    ctx.save();
    ctx.translate(b.x, b.y + (muede ? Math.sin(zeit * 2) * 2 : 0));
    if (blink) ctx.globalAlpha = 0.5;
    // Beinchen
    ctx.fillStyle = '#4a3f66';
    [-0.45, -0.15, 0.15, 0.45].forEach(function (f) { ctx.fillRect(f * r - 1.5, r * 0.7, 3, r * 0.35); });
    // Wollkörper aus vielen Bällchen (beim Aufblasen dunkler: Gewitterwolle)
    const dunkel = b.aufgeblasen;
    const farbe = 'rgb(' + Math.round(240 - dunkel * 110) + ',' + Math.round(238 - dunkel * 115) + ',' + Math.round(250 - dunkel * 70) + ')';
    ctx.fillStyle = farbe;
    for (let i = 0; i < 9; i++) {
      const w = i * PI2 / 9 + Math.sin(zeit * 2 + i) * 0.05;
      ctx.beginPath(); ctx.arc(Math.cos(w) * r * 0.62, Math.sin(w) * r * 0.5, r * 0.48, 0, PI2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, PI2); ctx.fill();
    // kleine Blitze im Fell, wenn sie aufgeblasen ist
    if (dunkel > 0.4 && Math.floor(zeit * 10) % 3 === 0) {
      ctx.strokeStyle = '#ffe766'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.3); ctx.lineTo(-r * 0.35, -r * 0.05); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(-r * 0.3, r * 0.25); ctx.stroke();
    }
    // Gesicht
    const blick = b.richtung || 1;
    ctx.fillStyle = '#5a4a7a';
    ctx.beginPath(); ctx.ellipse(blick * r * 0.55, -r * 0.1, r * 0.36, r * 0.42, 0, 0, PI2); ctx.fill();
    // Ohren
    ctx.beginPath(); ctx.ellipse(blick * r * 0.2, -r * 0.35, r * 0.22, r * 0.1, -0.5 * blick, 0, PI2); ctx.fill();
    const ax = blick * r * 0.55, ay = -r * 0.18;
    if (muede) {
      // Spiral-Augen: erschöpft!
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1;
      [-1, 1].forEach(function (s) {
        ctx.beginPath();
        for (let a = 0; a < 9; a += 0.4) ctx.lineTo(ax + s * r * 0.14 + Math.cos(a + zeit * 4) * a * 0.35, ay + Math.sin(a + zeit * 4) * a * 0.35);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ax - r * 0.14, ay, r * 0.1, 0, PI2); ctx.arc(ax + r * 0.14, ay, r * 0.1, 0, PI2); ctx.fill();
      ctx.fillStyle = '#1e1530';
      ctx.beginPath(); ctx.arc(ax - r * 0.12 + blick, ay + 0.5, r * 0.05, 0, PI2); ctx.arc(ax + r * 0.16 + blick, ay + 0.5, r * 0.05, 0, PI2); ctx.fill();
      // böse Augenbrauen
      ctx.strokeStyle = '#1e1530'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(ax - r * 0.25, ay - r * 0.2); ctx.lineTo(ax - r * 0.05, ay - r * 0.12); ctx.moveTo(ax + r * 0.25, ay - r * 0.2); ctx.lineTo(ax + r * 0.05, ay - r * 0.12); ctx.stroke();
    }
    // Mund
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(ax, ay + r * 0.28, r * 0.08, muede ? Math.PI : 0, muede ? PI2 : Math.PI); ctx.stroke();
    ctx.restore();
    if (muede) {
      // kreisende Sternchen über dem Kopf
      for (let i = 0; i < 3; i++) {
        const w = zeit * 3 + i * PI2 / 3;
        ctx.save(); ctx.translate(b.x + Math.cos(w) * r * 0.7, b.y - r - 6 + Math.sin(w) * 3);
        Spiel.mal.sternPfad(ctx, 3, 1.4, 5); ctx.fillStyle = '#ffe766'; ctx.fill(); ctx.restore();
      }
    }
  }
  Spiel.storyZeichneWolle = zeichneWolle;

  function zeichneKnaeuel(ctx, k, zeit) {
    const r = C.story.wolle.knaeuel.radius;
    ctx.save();
    ctx.translate(k.x, k.y - r);
    ctx.rotate(k.zeit * 6);
    ctx.fillStyle = '#7d7398';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#a9a0c4'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 1, 5); ctx.stroke();
    if (Math.floor(zeit * 12 + k.id) % 4 === 0) {
      ctx.strokeStyle = '#ffe766';
      ctx.beginPath(); ctx.moveTo(r, -2); ctx.lineTo(r + 3, 0); ctx.lineTo(r + 1, 1); ctx.lineTo(r + 4, 3); ctx.stroke();
    }
    ctx.restore();
  }

  function zeichneSternentor(ctx, level, beide, zeit) {
    const z = level.ziel;
    const y = Spiel.traegerY(level.traeger[z.traeger], z.x);
    const puls = 1 + Math.sin(zeit * 3) * 0.06;
    const schein = ctx.createRadialGradient(z.x, y - 16, 2, z.x, y - 16, 30 * puls);
    schein.addColorStop(0, 'rgba(255, 245, 170, ' + (beide ? 0.9 : 0.55) + ')');
    schein.addColorStop(1, 'rgba(255, 245, 170, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(z.x, y - 16, 30 * puls, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(z.x - 12, y); ctx.lineTo(z.x - 12, y - 18); ctx.arc(z.x, y - 18, 12, Math.PI, 0); ctx.lineTo(z.x + 12, y); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 230, 0.5)';
    ctx.beginPath(); ctx.moveTo(z.x - 10, y); ctx.lineTo(z.x - 10, y - 18); ctx.arc(z.x, y - 18, 10, Math.PI, 0); ctx.lineTo(z.x + 10, y); ctx.closePath(); ctx.fill();
    Spiel.mal.sternPfad && (function () {
      ctx.save(); ctx.translate(z.x, y - 34); ctx.rotate(zeit);
      Spiel.mal.sternPfad(ctx, 5, 2.2, 5); ctx.fillStyle = '#ffe766'; ctx.fill(); ctx.restore();
    })();
  }

  // Text in Zeilen aufteilen, die höchstens "max" breit sind (Schrift vorher setzen)
  function umbrechen(ctx, text, max) {
    const zeilen = [];
    let zeile = '';
    text.split(' ').forEach(function (w) {
      const neu = zeile ? zeile + ' ' + w : w;
      if (ctx.measureText(neu).width > max && zeile) { zeilen.push(zeile); zeile = w; } else zeile = neu;
    });
    if (zeile) zeilen.push(zeile);
    return zeilen;
  }

  function zeichnePanel(ctx, x, y, b, h) {
    ctx.fillStyle = 'rgba(45, 30, 75, 0.88)';
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, b, h, 14); else ctx.rect(x, y, b, h);
    ctx.fill(); ctx.stroke();
  }

  /** Bewertung nach dem Level: 3 Sterne mit Erklärung. */
  function zeichneBewertung(ctx, z, info, zeit) {
    const a = Spiel.ansicht, mitte = a.kameraY + a.sichtH / 2;
    const sterne = Spiel.StoryLevel.sterne(z);
    const ziel = Spiel.STORY.level[z.id].zeitZiel;
    zeichnePanel(ctx, 30, mitte - 105, C.breite - 60, 210);
    Spiel.mal.text(ctx, 'Geschafft!', C.breite / 2, mitte - 74, 'bold 22px sans-serif', 1, '#ffe766');
    const texte = ['Geschafft', 'Ohne Treffer', 'Unter ' + ziel + ' s'];
    sterne.forEach(function (an, i) {
      const x = C.breite / 2 + (i - 1) * 80, y = mitte - 30;
      const erscheint = Math.min(1, Math.max(0, (z.warten - 0.9 - i * 0.35) * 4));
      ctx.save(); ctx.translate(x, y); ctx.scale(0.4 + erscheint * 0.6, 0.4 + erscheint * 0.6);
      Spiel.mal.sternPfad(ctx, 16, 7, 5);
      ctx.fillStyle = an && erscheint > 0 ? '#ffe766' : 'rgba(255, 255, 255, 0.15)'; ctx.fill();
      ctx.strokeStyle = an ? '#e0a73a' : 'rgba(255, 255, 255, 0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
      ctx.fillStyle = an ? '#ffffff' : 'rgba(255, 255, 255, 0.5)';
      ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(texte[i], x, y + 30);
    });
    const neu = z.splitter.filter(function (s, i) { return s && !z.schonGehabt[i]; }).length;
    const gesamt = z.splitter.filter(function (s, i) { return s || z.schonGehabt[i]; }).length;
    ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Sternsplitter: ' + gesamt + ' von 3' + (neu ? '  (+' + neu + ' ✦ neu)' : ''), C.breite / 2, mitte + 30);
    ctx.font = '12px sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('Zeit: ' + Math.ceil(z.zeit) + ' s', C.breite / 2, mitte + 50);
    if (z.warten > 2) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.6 + 0.4 * Math.sin(zeit * 5)) + ')';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('Weiter: Springen oder Tippen', C.breite / 2, mitte + 84);
    }
  }

  /**
   * Level zeichnen. z = Zustand aus story-logik.js, info = { farben, accessoires }
   */
  Spiel.storyZeichneLevel = function (ctx, z, info) {
    const M = Spiel.mal;
    const zeit = performance.now() / 1000;
    const level = z.level;
    zeichneLevelHimmel(ctx, zeit);
    level.zuLeitern.forEach(function (L) { if (!L.offen) zeichneZuLeiter(ctx, level, L, zeit); });
    level.leitern.forEach(function (L) { zeichneLeiterStory(ctx, level, L); });
    level.traeger.forEach(function (t) { if (!t.wippe) zeichneWolkenPlattform(ctx, t); });
    level.wippen.forEach(function (w) { zeichneWippe(ctx, w); });
    level.knoepfe.forEach(function (k) { zeichneKnopf(ctx, level, k, zeit); });
    if (z.boss) {
      // Wolles Wolke oben
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (let x = 90; x <= 270; x += 16) { ctx.beginPath(); ctx.arc(x, C.story.wolle.obenY + 26 + Math.sin(x) * 2, 11, 0, PI2); ctx.fill(); }
    }
    if (z.zielOffen) zeichneSternentor(ctx, level, z.spieler.some(function (sp) { return sp.imZiel; }), zeit);
    level.splitter.forEach(function (s, i) {
      if (z.splitter[i]) return;
      ctx.save();
      if (z.schonGehabt[i]) ctx.globalAlpha = 0.35;          // schon einmal gesammelt: nur noch blass
      Spiel.storySzenen.zeichneSplitter(ctx, s.x, s.y + Math.sin(zeit * 2 + i) * 2, zeit, 0.9);
      ctx.restore();
    });
    z.gegner.forEach(function (e) { zeichneGegner(ctx, e); });
    if (z.boss) {
      zeichneWolle(ctx, z.boss, zeit);
      z.knaeuel.forEach(function (k) { zeichneKnaeuel(ctx, k, zeit); });
    }
    z.spieler.forEach(function (sp, nr) {
      if (sp.geist) {
        M.blasenFigur(ctx, sp.x, sp.y - 11 + Math.sin(z.animZeit * 3 + nr) * 2, z.animZeit, info.farben[nr], info.accessoires[nr],
          { geist: true, text: 'Hilf mir!', blick: sp.blick });
      } else M.figur(ctx, sp, z.animZeit, info.farben[nr], info.accessoires[nr]);
      // Im Tor: kleiner Hinweis, dass der Partner noch fehlt
      if (sp.imZiel && z.zustand === 'spielen') {
        M.text(ctx, 'Warte auf ' + C.koop.spieler[1 - nr].name + '!', Spiel.begrenze(sp.x, 70, C.breite - 70), sp.y - 34, 'bold 10px sans-serif', 0.9);
      }
    });
    M.texte(ctx, z.texte);

    const a = Spiel.ansicht;
    // Oben: Name, Uhr, gesammelte Splitter
    ctx.textAlign = 'left'; ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = 'rgba(60, 40, 100, 0.85)';
    ctx.fillText(z.id + ' · ' + Spiel.STORY.level[z.id].name, 8, a.kameraY + 16);
    ctx.textAlign = 'right';
    ctx.fillText('⏱ ' + Math.floor(z.zeit) + ' s   ✦ ' + z.splitter.map(function (s, i) { return s || z.schonGehabt[i] ? '●' : '○'; }).join(''), C.breite - 8, a.kameraY + 16);
    // Boss: Treffer-Anzeige oben in der Mitte
    if (z.boss && z.boss.phase !== 'besiegt') {
      const W = C.story.wolle;
      for (let i = 0; i < W.treffer; i++) {
        const x = C.breite / 2 + (i - (W.treffer - 1) / 2) * 16, y = a.kameraY + 30;
        ctx.fillStyle = i < W.treffer - z.boss.treffer ? '#ff8fb8' : 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath(); ctx.arc(x - 3, y, 4, 0, PI2); ctx.arc(x + 3, y, 4, 0, PI2); ctx.arc(x, y - 3, 4.5, 0, PI2); ctx.fill();
      }
    }
    // Tipp am Anfang
    if (z.zeit < 5 && z.zustand === 'spielen' && !Spiel.ui.offen()) {
      const alpha = Math.min(1, (5 - z.zeit) * 2);
      ctx.font = '12px sans-serif';
      const zeilen = umbrechen(ctx, Spiel.STORY.level[z.id].tipp, C.breite - 60);
      ctx.save(); ctx.globalAlpha = alpha;
      zeichnePanel(ctx, 16, a.kameraY + 26, C.breite - 32, 16 + zeilen.length * 16);
      ctx.restore();
      zeilen.forEach(function (zeile, i) { M.text(ctx, zeile, C.breite / 2, a.kameraY + 45 + i * 16, '12px sans-serif', alpha); });
    }
    if (z.zustand === 'geschafft' && z.warten > C.story.level.geschafftWarten) zeichneBewertung(ctx, z, info, zeit);
    if (z.zustand === 'verloren') {
      const mitte = a.kameraY + a.sichtH / 2;
      zeichnePanel(ctx, 40, mitte - 40, C.breite - 80, 80);
      M.text(ctx, 'Oh nein – beide sind Geister!', C.breite / 2, mitte - 8, 'bold 15px sans-serif', 1, '#ffe9a8');
      M.text(ctx, 'Gleich geht es nochmal los …', C.breite / 2, mitte + 16, '12px sans-serif', 1);
    }
  };

  /**
   * Minispiel Wolken-Volleyball zeichnen. z = Zustand aus story-volley.js,
   * info = { farben, accessoires, belohnung (so viele ✦ gibt es am Ende), hinweis }
   */
  Spiel.storyZeichneVolley = function (ctx, z, info) {
    const M = Spiel.mal, V = C.story.volley;
    const zeit = performance.now() / 1000;
    const a = Spiel.ansicht;
    zeichneLevelHimmel(ctx, zeit);
    z.level.traeger.forEach(function (t) { zeichneWolkenPlattform(ctx, t); });
    // Netz: zwei Pfosten mit Maschen
    const nx = V.netzX, oben = V.netzOben, unten = V.bodenY;
    ctx.fillStyle = '#b48a64';
    ctx.fillRect(nx - 2, oben - 4, 4, unten - oben + 4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 1;
    for (let y = oben + 6; y < unten; y += 8) { ctx.beginPath(); ctx.moveTo(nx - 3, y); ctx.lineTo(nx + 3, y); ctx.stroke(); }
    ctx.fillStyle = '#ff8fb8';
    ctx.beginPath(); ctx.arc(nx, oben - 5, 4, 0, PI2); ctx.fill();

    const b = z.ball;
    if (b && z.zustand !== 'ende') {
      // Schatten auf dem Boden zeigt, wo der Ball landet
      const hoehe = Math.max(0, V.bodenY - b.y);
      ctx.fillStyle = 'rgba(60, 60, 120, ' + Math.max(0.08, 0.3 - hoehe / 1200) + ')';
      ctx.beginPath(); ctx.ellipse(b.x, V.bodenY + 2, Math.max(4, 11 - hoehe / 40), 3, 0, 0, PI2); ctx.fill();
      // Wolkenball (blinkt beim Aufschlag-Warten)
      const blink = z.zustand === 'punkt' ? 0.35 + 0.3 * Math.sin(zeit * 12) : 1;
      if (z.zustand !== 'punkt' || z.warten > V.pause * 0.4) {
        ctx.save(); ctx.globalAlpha = blink; ctx.translate(b.x, b.y); ctx.rotate(b.dreh);
        const r = V.ballRadius;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, PI2); ctx.fill();
        ctx.fillStyle = '#e4ecff';
        ctx.beginPath(); ctx.arc(-3, 3, r * 0.55, 0, PI2); ctx.fill();
        ctx.strokeStyle = '#9fb8ee'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, r - 0.8, 0, PI2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0.4, 3.6); ctx.stroke();
        ctx.restore();
      }
    }
    z.spieler.forEach(function (sp, nr) { M.figur(ctx, sp, z.animZeit, info.farben[nr], info.accessoires[nr]); });
    M.texte(ctx, z.texte);

    // Punktestand oben
    const namen = C.koop.spieler;
    zeichnePanel(ctx, C.breite / 2 - 90, a.kameraY + 8, 180, 38);
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = info.farben[0].ui || '#ff8fb8'; ctx.fillText(String(z.punkte[0]), C.breite / 2 - 50, a.kameraY + 35);
    ctx.fillStyle = info.farben[1].ui || '#8fd0ff'; ctx.fillText(String(z.punkte[1]), C.breite / 2 + 50, a.kameraY + 35);
    ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Wolken-Volleyball', C.breite / 2, a.kameraY + 22);
    ctx.font = '10px sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('bis ' + V.gewinnPunkte, C.breite / 2, a.kameraY + 37);
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(namen[0].name, C.breite / 2 - 50, a.kameraY + 56);
    ctx.fillText(namen[1].name, C.breite / 2 + 50, a.kameraY + 56);

    // Erklärung am Anfang
    if (z.zeit < 4 && z.zustand !== 'ende' && !Spiel.ui.offen()) {
      const alpha = Math.min(1, (4 - z.zeit) * 2);
      ctx.save(); ctx.globalAlpha = alpha;
      zeichnePanel(ctx, 20, a.kameraY + 70, C.breite - 40, 50);
      ctx.restore();
      M.text(ctx, 'Schlagt den Wolkenball über das Netz!', C.breite / 2, a.kameraY + 90, '12px sans-serif', alpha);
      M.text(ctx, 'Im Sprung wird es ein Schmetterball.', C.breite / 2, a.kameraY + 108, '12px sans-serif', alpha);
    }

    if (z.zustand === 'ende' && z.warten > 0.6) {
      const mitte = a.kameraY + a.sichtH / 2;
      zeichnePanel(ctx, 30, mitte - 80, C.breite - 60, 160);
      M.text(ctx, namen[z.sieger].name + ' gewinnt!', C.breite / 2, mitte - 48, 'bold 22px sans-serif', 1, '#ffe766');
      M.text(ctx, z.punkte[0] + ' : ' + z.punkte[1], C.breite / 2, mitte - 18, 'bold 16px sans-serif', 1);
      M.text(ctx, info.belohnung > 0 ? 'Belohnung für euch beide: +' + info.belohnung + ' ✦' : 'Die Hütte hat keine Sternsplitter mehr –',
        C.breite / 2, mitte + 10, 'bold 13px sans-serif', 1, '#ffe9a8');
      if (!(info.belohnung > 0)) M.text(ctx, 'aber Spaß macht es trotzdem!', C.breite / 2, mitte + 28, '12px sans-serif', 1);
      if (z.warten > 2) {
        M.text(ctx, 'Weiter: Springen oder Tippen', C.breite / 2, mitte + 56, 'bold 11px sans-serif', 0.6 + 0.4 * Math.sin(zeit * 5));
      }
    }
  };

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
