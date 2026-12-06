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

    // ---- Welt ----
    for (const b of z.bruecken) if (!b.aktiv) zeichneBrueckenLuecke(ctx, z, b, zeit);
    for (const L of z.level.leitern) zeichneLeiter(ctx, z.level, L, zeit);
    for (const t of z.level.traeger) zeichnePlattform(ctx, t, zeit);
    for (const b of z.bruecken) zeichneSchalter(ctx, z, b, zeit);
    for (const g of z.gegenstaende) zeichneGegenstand(ctx, g, zeit);
    for (const w of z.wolken) M.wolke(ctx, w, zeit, false);
    M.effekte(ctx, z.effekte);
    if (z.team) zeichneTeamBand(ctx, z, zeit);
    z.spieler.forEach(function (sp, nr) { zeichneFigur(ctx, z, sp, nr, zeit); });
    M.texte(ctx, z.texte);

    // ---- Vorne, wieder an der Kamera: Warnungen oben, Gefahr unten ----
    ctx.save();
    ctx.translate(0, z.kameraY);
    for (const w of z.warnungen) zeichneWarnung(ctx, w, zeit);
    zeichneUntenRand(ctx, deko);
    ctx.restore();

    if (Spiel.ui.offen()) return;
    if (z.einblendung) M.banner(ctx, z.einblendung.text, z.einblendung.t * 1.6 / E.einblendDauer);
    else if (z.zeit >= 0 && z.zeit < 1.6 && z.zustand === 'spielen') M.banner(ctx, 'Klettere hoch!', z.zeit);
  };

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
    ctx.strokeStyle = 'rgba(50, 25, 70, 0.22)'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(x1, y1 + 7); ctx.lineTo(x2, y2 + 7); ctx.stroke();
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
