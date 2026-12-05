/* =========================================================
   draw.js – Zeichnet alles auf das Canvas.
   ETAPPE 1: einfache Platzhalter-Formen. In Etappe 4 kommen
   hier die richtigen Figuren und Animationen hinein.
   Alle Koordinaten sind logische Spielfeld-Pixel (360×480).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;

  Spiel.zeichne = function (ctx, g) {
    zeichneHimmel(ctx);
    for (const L of g.level.leitern) zeichneLeiter(ctx, g.level, L);
    for (const t of g.level.traeger) zeichneTraeger(ctx, t);
    zeichneZiel(ctx, g);
    zeichneBoss(ctx, g.boss);
    for (const w of g.wolken) zeichneWolke(ctx, w);
    if (g.zustand === 'getroffen') zeichneTreffer(ctx, g);
    else zeichneSpieler(ctx, g.spieler, g.animZeit);
    zeichneTexte(ctx, g.texte);
    if (Spiel.DEBUG) zeichneTrefferzonen(ctx, g);
    if (g.zustand === 'geschafft') zeichneMeldung(ctx, 'Geschafft!', 'Zeitbonus: ' + g.letzterBonus, g);
    if (g.zustand === 'gameover') zeichneMeldung(ctx, 'Game Over', 'Punkte: ' + g.punkte, g);
  };

  function zeichneHimmel(ctx) {
    const verlauf = ctx.createLinearGradient(0, 0, 0, C.hoehe);
    verlauf.addColorStop(0, '#3a3270');
    verlauf.addColorStop(0.55, '#8a6aa8');
    verlauf.addColorStop(1, '#f0b6a0');
    ctx.fillStyle = verlauf;
    ctx.fillRect(0, 0, C.breite, C.hoehe);
  }

  function zeichneTraeger(ctx, t) {
    ctx.fillStyle = '#f7b8cf';
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);
    ctx.lineTo(t.x2, t.y2 + 7);
    ctx.lineTo(t.x1, t.y1 + 7);
    ctx.closePath();
    ctx.fill();
  }

  function zeichneLeiter(ctx, level, L) {
    const oben = Spiel.traegerY(level.traeger[L.oben], L.x);
    const unten = Spiel.traegerY(level.traeger[L.unten], L.x);
    ctx.strokeStyle = '#d9f1ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(L.x - 7, oben); ctx.lineTo(L.x - 7, unten);
    ctx.moveTo(L.x + 7, oben); ctx.lineTo(L.x + 7, unten);
    for (let y = oben + 6; y < unten; y += 9) { ctx.moveTo(L.x - 7, y); ctx.lineTo(L.x + 7, y); }
    ctx.stroke();
  }

  function zeichneZiel(ctx, g) {
    const z = g.level.ziel;
    const y = Spiel.traegerY(g.level.traeger[z.traeger], z.x) - 14;
    const puls = 1 + Math.sin(g.animZeit * 4) * 0.12;
    ctx.fillStyle = 'rgba(255, 240, 150, 0.35)';
    ctx.beginPath(); ctx.arc(z.x, y, 16 * puls, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(z.x, y, 9, 0, Math.PI * 2); ctx.fill();
  }

  function zeichneBoss(ctx, b) {
    // Beim Ausholen zittert er ein wenig
    const zittern = b.ausholen > 0 ? Math.sin(b.zeit * 60) * 2 : 0;
    ctx.fillStyle = b.ausholen > 0 ? '#5a5470' : '#4a4560';
    ctx.fillRect(b.x - b.breite / 2 + zittern, b.y - b.hoehe, b.breite, b.hoehe);
    ctx.fillStyle = '#ffd86b';
    ctx.fillRect(b.x - 10 + zittern, b.y - b.hoehe - 7, 20, 7); // Krone
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GG', b.x + zittern, b.y - 16);
  }

  function zeichneWolke(ctx, w) {
    ctx.fillStyle = '#3d3a55';
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
    // Strich, damit man das Drehen sieht
    ctx.strokeStyle = '#8e88b0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x + Math.cos(w.drehung) * w.r, w.y + Math.sin(w.drehung) * w.r);
    ctx.stroke();
  }

  function zeichneSpieler(ctx, sp, zeit) {
    // Nach einem Treffer blinkt Lilu
    if (sp.schutz > 0 && Math.floor(zeit * 10) % 2 === 0) return;
    const c = C.spieler;
    ctx.fillStyle = '#ff8fb8';
    ctx.fillRect(sp.x - c.breite / 2, sp.y - c.hoehe, c.breite, c.hoehe);
    // Auge zeigt die Blickrichtung
    ctx.fillStyle = '#2b2040';
    ctx.fillRect(sp.x + sp.blick * 4 - 2, sp.y - c.hoehe + 6, 4, 4);
  }

  /* Treffer-Animation: Lilu hüpft hoch, dreht sich, flackert,
     und kleine Sternchen kreisen um sie herum. */
  function zeichneTreffer(ctx, g) {
    const sp = g.spieler, c = C.spieler;
    const p = 1 - g.trefferTimer / C.treffer.animDauer;   // Fortschritt 0 → 1
    const hops = Math.sin(Math.min(p * 2, 1) * Math.PI) * 16;
    const mx = sp.x, my = sp.y - c.hoehe / 2 - hops;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(p * Math.PI * 4);
    ctx.fillStyle = Math.floor(p * 20) % 2 === 0 ? '#ffffff' : '#ff8fb8';
    ctx.fillRect(-c.breite / 2, -c.hoehe / 2, c.breite, c.hoehe);
    ctx.restore();

    // Kreisende Sternchen
    ctx.fillStyle = '#fff3a0';
    for (let i = 0; i < 5; i++) {
      const w = p * Math.PI * 3 + i * Math.PI * 2 / 5;
      ctx.beginPath();
      ctx.arc(mx + Math.cos(w) * 18, my + Math.sin(w) * 8 - 14, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Autsch!', mx, my - 30);
  }

  function zeichneTexte(ctx, texte) {
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    for (const t of texte) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (1 - t.t / 1.2) + ')';
      ctx.fillText(t.text, t.x, t.y);
    }
  }

  function zeichneMeldung(ctx, titel, zeile, g) {
    ctx.fillStyle = 'rgba(30, 20, 60, 0.6)';
    ctx.fillRect(0, 0, C.breite, C.hoehe);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(titel, C.breite / 2, C.hoehe / 2 - 20);
    ctx.font = '16px sans-serif';
    ctx.fillText(zeile, C.breite / 2, C.hoehe / 2 + 12);
    if (Math.floor(g.animZeit * 2) % 2 === 0) {
      ctx.font = '13px sans-serif';
      ctx.fillText(Spiel.eingabe.istTouch ? 'Tippen zum Weitermachen' : 'Leertaste zum Weitermachen',
                   C.breite / 2, C.hoehe / 2 + 46);
    }
  }

  function zeichneTrefferzonen(ctx, g) {
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 1;
    const z = g.spieler.trefferzone();
    ctx.strokeRect(z.x, z.y, z.b, z.h);
    const bz = g.boss.trefferzone();
    ctx.strokeRect(bz.x, bz.y, bz.b, bz.h);
    for (const w of g.wolken) {
      const k = w.trefferkreis();
      ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2); ctx.stroke();
    }
  }
})();
