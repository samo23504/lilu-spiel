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
    zeichneEis(ctx, g);
    zeichneBoss(ctx, g.boss);
    if (g.stern) zeichneStern(ctx, g.stern, g.animZeit);
    for (const w of g.wolken) zeichneWolke(ctx, w);
    zeichneEffekte(ctx, g.effekte);
    if (g.zustand === 'getroffen') zeichneTreffer(ctx, g);
    else zeichneSpieler(ctx, g.spieler, g.animZeit);
    zeichneTexte(ctx, g.texte);
    zeichneEisPfeil(ctx, g);
    if (Spiel.DEBUG) zeichneTrefferzonen(ctx, g);
    if (g.zustand === 'spielen' && g.zeit < 1.6) zeichneBanner(ctx, g);
    if (g.zustand === 'geschafft') zeichneMeldung(ctx, (g.stufeIndex + 1) + '. Stufe geschafft!', 'Zeitbonus: ' + g.letzterBonus, g);
    if (g.zustand === 'gewonnen') zeichneMeldung(ctx, 'Gewonnen!', 'Punkte: ' + g.punkte, g, 'Das Sternenlicht leuchtet wieder!');
    if (g.zustand === 'gameover') zeichneMeldung(ctx, 'Game Over', 'Punkte: ' + g.punkte, g);
  };

  // "Stufe 3" groß einblenden, wenn eine Stufe beginnt
  function zeichneBanner(ctx, g) {
    const alpha = Math.min(1, (1.6 - g.zeit) * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha + ')';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.stufe.name, C.breite / 2, C.hoehe / 2);
  }

  // Platzhalter-Stern: fünfzackig, dreht sich, blinkt kurz bevor er verschwindet
  function zeichneStern(ctx, s, zeit) {
    if (s.blinktGleichWeg() && Math.floor(zeit * 8) % 2 === 0) return;
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(zeit * 3) * 2);
    ctx.rotate(zeit * 1.5);
    ctx.fillStyle = '#ffe766';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s.r + 2 : s.r * 0.45;
      const w = i * Math.PI / 5 - Math.PI / 2;
      ctx.lineTo(Math.cos(w) * r, Math.sin(w) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Wolke löst sich auf: wachsender, verblassender Ring
  function zeichneEffekte(ctx, effekte) {
    for (const e of effekte) {
      if (e.glitzer) {
        // Eiswaffel erscheint: 8 Glitzerfunken fliegen nach außen
        const p = e.t / 0.9;
        for (let i = 0; i < 8; i++) {
          const w = i * Math.PI / 4 + p;
          const r = 6 + p * 22;
          ctx.fillStyle = 'hsla(' + (i * 45) + ', 100%, 85%, ' + (1 - p) + ')';
          ctx.fillRect(e.x + Math.cos(w) * r - 1.5, e.y + Math.sin(w) * r - 1.5, 3, 3);
        }
        continue;
      }
      // "gross" = Sternenlicht wird freigeschaltet: größerer, goldener Ring
      const p = e.t / (e.gross ? 0.9 : 0.5);
      ctx.strokeStyle = e.gross ? 'rgba(255, 230, 120, ' + (1 - p) + ')' : 'rgba(255, 255, 255, ' + (1 - p) + ')';
      ctx.lineWidth = e.gross ? 3 : 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, 6 + p * (e.gross ? 40 : 16), 0, Math.PI * 2); ctx.stroke();
    }
  }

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

    if (!g.zielFrei) {
      // Gesperrt: graue Kugel mit kleinem Schloss
      ctx.fillStyle = '#9a96a8';
      ctx.beginPath(); ctx.arc(z.x, y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a4560';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(z.x, y - 1, 3, Math.PI, 0); ctx.stroke();   // Bügel
      ctx.fillStyle = '#4a4560';
      ctx.fillRect(z.x - 4, y - 1, 8, 6);                                  // Schlosskörper
      return;
    }

    const puls = 1 + Math.sin(g.animZeit * 4) * 0.12;
    ctx.fillStyle = 'rgba(255, 240, 150, 0.35)';
    ctx.beginPath(); ctx.arc(z.x, y, 16 * puls, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(z.x, y, 9, 0, Math.PI * 2); ctx.fill();
  }

  /* Platzhalter-Eiswaffel: Waffel-Dreieck mit rosa Kugel, wippt leicht.
     Beim Erscheinen ploppt sie auf (wird kurz größer als normal, dann normal). */
  function zeichneEis(ctx, g) {
    const e = g.eis;
    if (!e) return;
    const p = Math.min(1, e.alter / C.eis.popDauer);
    // "Überschwingen": 0 → 1,35 → 1
    const groesse = p < 1 ? Math.sin(p * Math.PI * 0.75) * 1.35 + (p > 0.6 ? (p - 0.6) * 0.3 : 0) : 1;
    const y = e.y + Math.sin(g.animZeit * 3) * 1.5;

    ctx.save();
    ctx.translate(e.x, y);
    ctx.scale(groesse, groesse);
    ctx.fillStyle = '#e2a65c';
    ctx.beginPath();
    ctx.moveTo(-5, -1); ctx.lineTo(5, -1); ctx.lineTo(0, 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd1e6';
    ctx.beginPath(); ctx.arc(0, -3, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* Kleiner Pfeil am Spielfeldrand auf Lilus Höhe: zeigt, ob die Eiswaffel
     über (▲) oder unter (▼) Lilu liegt – oder auf gleicher Höhe (◀ / ▶). */
  function zeichneEisPfeil(ctx, g) {
    const e = g.eis, sp = g.spieler;
    if (!e || g.zustand !== 'spielen') return;
    const dy = e.y - (sp.y - 10);
    const rechts = e.x > C.breite / 2;
    const x = rechts ? C.breite - 13 : 13;
    const y = Spiel.begrenze(sp.y - 12, 24, C.hoehe - 16);
    const wippen = Math.sin(g.animZeit * 6) * 2;

    ctx.save();
    ctx.translate(x, y);
    // Hintergrund-Kreis
    ctx.fillStyle = 'rgba(40, 25, 70, 0.55)';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd1e6';
    ctx.beginPath();
    if (Math.abs(dy) < 30) {
      // gleiche Ebene: Pfeil zur Seite
      const r = rechts ? 1 : -1;
      ctx.moveTo(r * (6 + wippen), 0); ctx.lineTo(-r * 3, -5); ctx.lineTo(-r * 3, 5);
    } else if (dy < 0) {
      ctx.moveTo(0, -6 - wippen); ctx.lineTo(-5, 3); ctx.lineTo(5, 3);     // ▲ darüber
    } else {
      ctx.moveTo(0, 6 + wippen); ctx.lineTo(-5, -3); ctx.lineTo(5, -3);    // ▼ darunter
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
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
    // Sturmwolken sind lila mit gelbem Rand
    ctx.fillStyle = w.sturm ? '#5a3f7d' : '#3d3a55';
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
    if (w.sturm) { ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = 1.5; ctx.stroke(); }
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
    // Stern-Kraft: Regenbogen-Farbe; in der letzten Sekunde schnelles Warnblinken
    let regenbogen = sp.sternZeit > 0;
    if (regenbogen && sp.sternZeit < C.stern.warnZeit && Math.floor(zeit * 12) % 2 === 0) regenbogen = false;
    ctx.fillStyle = regenbogen ? 'hsl(' + Math.floor(zeit * 360) % 360 + ', 90%, 70%)' : '#ff8fb8';
    ctx.fillRect(sp.x - c.breite / 2, sp.y - c.hoehe, c.breite, c.hoehe);
    if (regenbogen) {
      // Glitzerpunkte rund um Lilu
      for (let i = 0; i < 4; i++) {
        const w = zeit * 5 + i * Math.PI / 2;
        ctx.fillStyle = 'hsl(' + (i * 90 + Math.floor(zeit * 300)) % 360 + ', 100%, 80%)';
        ctx.fillRect(sp.x + Math.cos(w) * 14 - 1.5, sp.y - c.hoehe / 2 + Math.sin(w) * 14 - 1.5, 3, 3);
      }
    }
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

  function zeichneMeldung(ctx, titel, zeile, g, oberzeile) {
    ctx.fillStyle = 'rgba(30, 20, 60, 0.6)';
    ctx.fillRect(0, 0, C.breite, C.hoehe);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    if (oberzeile) {
      ctx.font = '15px sans-serif';
      ctx.fillText(oberzeile, C.breite / 2, C.hoehe / 2 - 62);
    }
    ctx.font = 'bold 30px sans-serif';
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
    if (g.stern) { const s = g.stern.trefferkreis(); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke(); }
    for (const w of g.wolken) {
      const k = w.trefferkreis();
      ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2); ctx.stroke();
    }
  }
})();
