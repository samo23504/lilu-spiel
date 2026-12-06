/* =========================================================
   koop-draw.js – Zeichnet den Koop-Zustand.
   Liest NUR den Zustand (koop-logik.js) und benutzt die
   Mal-Helfer aus draw.js (Spiel.mal). Ändert nichts am Spiel.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const K = C.koop;
  const PI2 = Math.PI * 2;

  Spiel.koopZeichne = function (ctx, z) {
    const M = Spiel.mal;
    const level = Spiel.Koop.level(z);
    const deko = performance.now() / 1000;     // Deko läuft auch im Menü weiter
    const lava = K.look === 'lava';

    M.hintergrund(ctx, level, lava, deko);
    M.ziel(ctx, { level: level, zielFrei: z.zielFrei }, deko);
    M.eis(ctx, z);
    M.boss(ctx, z.boss, lava);
    z.hebel.forEach(function (h) { zeichneHebel(ctx, h, z); });

    // Liegende Gegenstände (hinter den Figuren)
    z.gegenstaende.forEach(function (g) { if (g.halter < 0) zeichneGegenstand(ctx, g, z.animZeit); });

    z.wolken.forEach(function (w) { M.wolke(ctx, w, z.animZeit, lava); });
    M.effekte(ctx, z.effekte);

    // Figuren: getroffene drehen sich, die anderen ganz normal
    z.spieler.forEach(function (sp, nr) {
      const farben = K.spieler[nr].farben;
      if (z.zustand === 'getroffen') {
        const p = 1 - z.zeitUmTimer / K.zeitUmAnim;
        M.trefferFigur(ctx, sp, p, z.animZeit, nr === 0 ? 'Zeit um!' : '', farben);
      } else if (sp.getroffen > 0) {
        M.trefferFigur(ctx, sp, 1 - sp.getroffen / K.trefferAnim, z.animZeit, 'Autsch!', farben);
      } else {
        M.figur(ctx, sp, z.animZeit, farben);
      }
    });

    // Getragene Gegenstände vor den Figuren (in der Hand)
    z.gegenstaende.forEach(function (g) { if (g.halter >= 0) zeichneGegenstand(ctx, g, z.animZeit); });

    // Stufe 2: Dunkelheit mit Lichtkreisen, darüber leuchtende Augen
    if (z.dunkel) {
      zeichneDunkelheit(ctx, z, level);
      zeichneLeuchtendes(ctx, z);
    }

    // In den ersten Sekunden: Namen über den Figuren, damit jeder sich findet
    if (!z.einblendung && z.zeit < 4) {
      const alpha = Math.min(1, (4 - z.zeit) * 1.5);
      z.spieler.forEach(function (sp, nr) {
        if (sp.getroffen > 0) return;
        M.text(ctx, K.spieler[nr].name, sp.x, sp.y - 30, 'bold 10px sans-serif', alpha);
      });
    }

    M.texte(ctx, z.texte);
    M.trefferzonen(ctx, { spielerListe: z.spieler, boss: z.boss, stern: null, wolken: z.wolken });
    if (z.einblendung) zeichneEinblendung(ctx, z.einblendung);
  };

  /* ---------- Stufe 2: Dunkelheit ----------
     Auf ein unsichtbares Zweitbild ("Maske") wird die Nacht gemalt.
     An jeder Lichtquelle wird ein weicher Kreis herausradiert
     (destination-out). Dann kommt die Maske über das Spielbild:
     wo radiert wurde, sieht man das Spiel, sonst nur Nacht. */
  let maske = null;

  function zeichneDunkelheit(ctx, z, level) {
    const D = K.dunkel;
    const bild = ctx.canvas;
    if (!maske) maske = document.createElement('canvas');
    if (maske.width !== bild.width || maske.height !== bild.height) { maske.width = bild.width; maske.height = bild.height; }
    const m = maske.getContext('2d');

    // 1) Überall Nacht (schwaches Mondlicht = nicht ganz schwarz)
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, maske.width, maske.height);
    m.fillStyle = 'rgba(' + D.farbe + ', ' + D.dunkelheit + ')';
    m.fillRect(0, 0, maske.width, maske.height);

    // 2) Lichtkreise herausradieren – in Spielfeld-Koordinaten wie das Spielbild
    m.setTransform(ctx.getTransform());
    m.globalCompositeOperation = 'destination-out';
    const licht = function (x, y, r, staerke) {
      const g = m.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0, 0, 0, ' + staerke + ')');
      g.addColorStop(0.5, 'rgba(0, 0, 0, ' + staerke * 0.85 + ')');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      m.fillStyle = g;
      m.beginPath(); m.arc(x, y, r, 0, PI2); m.fill();
    };
    const t = z.animZeit;
    const flackern = 1 + (Math.sin(t * 13) * 0.6 + Math.sin(t * 7.3) * 0.4) * D.flackern;
    // Großer Kreis an jeder Laterne (getragen, liegend oder fallend)
    z.gegenstaende.forEach(function (g) {
      if (g.art === 'laterne') licht(g.x, g.y - 7, D.laterneRadius * flackern, 1);
    });
    // Kleiner eigener Schein um jede Figur
    z.spieler.forEach(function (sp) { licht(sp.x, sp.y - 10, D.eigenerSchein, 0.85); });
    // Offenes Sternenlicht leuchtet selbst
    if (z.zielFrei) {
      const ziel = level.ziel;
      licht(ziel.x, Spiel.traegerY(level.traeger[ziel.traeger], ziel.x) - 14, D.zielSchein, 1);
    }

    // 3) Maske über das Spielbild legen
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(maske, 0, 0);
    ctx.restore();

    // 4) Warmer Schimmer im Laternenlicht
    z.gegenstaende.forEach(function (g) {
      if (g.art !== 'laterne') return;
      const r = D.laterneRadius * flackern;
      const w = ctx.createRadialGradient(g.x, g.y - 7, 0, g.x, g.y - 7, r);
      w.addColorStop(0, 'rgba(255, 190, 90, 0.16)');
      w.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = w;
      ctx.beginPath(); ctx.arc(g.x, g.y - 7, r, 0, PI2); ctx.fill();
    });
  }

  /* Was man auch im Dunkeln sieht: die leuchtenden Augen der Wolken
     und von Graf Gewitter – und ein schwaches Funkeln der Eiswaffel. */
  function zeichneLeuchtendes(ctx, z) {
    const t = z.animZeit;
    const auge = function (x, y, farbe, r) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
      g.addColorStop(0, 'rgba(' + farbe + ', 0.55)');
      g.addColorStop(1, 'rgba(' + farbe + ', 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, PI2); ctx.fill();
      ctx.fillStyle = 'rgb(' + farbe + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, PI2); ctx.fill();
    };
    // Wolken: zwei gelbe Augen (blinzeln ab und zu)
    z.wolken.forEach(function (w) {
      if ((t + w.id * 0.37) % 3.1 < 0.12) return;
      const s = w.richtung || 1;
      auge(w.x - 2.6 + s * 1.6, w.y - 0.4, '255, 232, 120', 1.1);
      auge(w.x + 2.6 + s * 1.6, w.y - 0.4, '255, 232, 120', 1.1);
    });
    // Graf Gewitter: größere, rötliche Augen
    const b = z.boss;
    const blick = Math.sign(b.wurfX - b.x) || 1;
    const schweben = b.ausholen > 0 ? 0 : Math.sin(b.zeit * 2) * 1.5;
    const farbe = b.ausholen > 0 ? '255, 110, 90' : '255, 200, 150';
    auge(b.x + blick * -4, b.y - 18.2 + schweben, farbe, 1.7);
    auge(b.x + blick * 7, b.y - 18.2 + schweben, farbe, 1.7);
    // Eiswaffel: ganz schwaches Funkeln
    const e = z.eis;
    if (e && K.dunkel.eisFunkeln > 0) {
      ctx.save();
      ctx.globalAlpha = K.dunkel.eisFunkeln * (0.4 + 0.6 * Math.abs(Math.sin(t * 2.2)));
      ctx.translate(e.x, e.y - 4);
      ctx.rotate(t);
      ctx.fillStyle = '#ffd1e3';
      Spiel.mal.sternPfad(ctx, 5, 1.3, 4); ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- Stufe 1: Hebel ----------
     Sockel auf der Plattform, Stange nach links (aus) oder rechts (umgelegt).
     Läuft die Uhr: über dem umgelegten Hebel eine Tortenuhr mit den
     restlichen Sekunden, über dem anderen ein hüpfender Pfeil. */
  function zeichneHebel(ctx, h, z) {
    const t = z.animZeit;
    const fertig = z.hebelFertig;
    ctx.save();
    ctx.translate(h.x, h.y);

    // Leuchten: golden, wenn eingerastet; sanft pulsierend, solange er wartet
    const puls = fertig ? 1 : 0.5 + 0.5 * Math.sin(t * 4);
    const schein = ctx.createRadialGradient(0, -6, 1, 0, -6, 16);
    schein.addColorStop(0, fertig ? 'rgba(255, 230, 120, 0.6)' : 'rgba(200, 230, 255, ' + (0.15 + puls * 0.2) + ')');
    schein.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(0, -6, 16, 0, PI2); ctx.fill();

    // Stange (dreht sich um den Sockel)
    ctx.save();
    ctx.translate(0, -4);
    ctx.rotate(h.umgelegt ? 0.6 : -0.6);
    ctx.strokeStyle = '#8b7aa3'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
    ctx.fillStyle = fertig ? '#ffd35a' : (h.umgelegt ? '#7be08a' : '#ff6b8a');
    ctx.strokeStyle = 'rgba(60, 30, 80, 0.6)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, -13, 3, 0, PI2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Sockel
    ctx.fillStyle = '#5e5080';
    ctx.beginPath();
    ctx.moveTo(-7, 0); ctx.lineTo(-5, -5); ctx.lineTo(5, -5); ctx.lineTo(7, 0); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9bde0';
    ctx.beginPath(); ctx.arc(0, -4, 1.6, 0, PI2); ctx.fill();
    ctx.restore();

    if (z.hebelUhr > 0 && !fertig) {
      if (h.umgelegt) zeichneUhr(ctx, Spiel.begrenze(h.x, 14, C.breite - 14), h.y - 48,z.hebelUhr / K.hebel.fenster, Math.ceil(z.hebelUhr));
      else zeichnePfeil(ctx, h.x, h.y - 26 - Math.abs(Math.sin(t * 6)) * 5);
    }
  }

  // Tortenuhr: Anteil = wie viel Zeit noch übrig ist (1 = voll); wird zum Schluss rot
  function zeichneUhr(ctx, x, y, anteil, sekunden) {
    const knapp = sekunden <= 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(25, 14, 52, 0.75)';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, PI2); ctx.fill();
    ctx.fillStyle = knapp ? '#ff5d6c' : '#ffe766';
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.arc(0, 0, 9, -Math.PI / 2, -Math.PI / 2 + anteil * PI2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, PI2); ctx.stroke();
    ctx.restore();
    Spiel.mal.text(ctx, String(sekunden), x, y + 4, 'bold 11px sans-serif', 1);
  }

  // Goldener Pfeil nach unten: "Hier ist der andere Hebel!"
  function zeichnePfeil(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffe766';
    ctx.strokeStyle = 'rgba(60, 30, 80, 0.8)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, -8); ctx.lineTo(3, -8); ctx.lineTo(3, -2); ctx.lineTo(7, -2);
    ctx.lineTo(0, 6); ctx.lineTo(-7, -2); ctx.lineTo(-3, -2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ---------- Gegenstände ---------- */
  function zeichneGegenstand(ctx, g, zeit) {
    if (g.art === 'laterne') zeichneLaterne(ctx, g.x, g.y, zeit, g.halter >= 0);
    else {
      // Platzhalter für spätere Gegenstände: kleiner leuchtender Punkt
      ctx.fillStyle = '#fff3a0';
      ctx.beginPath(); ctx.arc(g.x, g.y - 4, 4, 0, PI2); ctx.fill();
    }
  }

  /** Laterne: Henkel, Glas mit warmer Flamme, Leuchtschein. (x, y) = Unterkante. */
  function zeichneLaterne(ctx, x, y, zeit, getragen) {
    const flackern = 1 + Math.sin(zeit * 13) * 0.06 + Math.sin(zeit * 7.3) * 0.04;
    const schwingen = getragen ? Math.sin(zeit * 6) * 0.12 : 0;
    ctx.save();
    ctx.translate(x, y);

    // Warmer Schein
    const r = 22 * flackern;
    const schein = ctx.createRadialGradient(0, -7, 1, 0, -7, r);
    schein.addColorStop(0, 'rgba(255, 220, 130, 0.55)');
    schein.addColorStop(1, 'rgba(255, 220, 130, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(0, -7, r, 0, PI2); ctx.fill();

    ctx.rotate(schwingen);
    // Henkel
    ctx.strokeStyle = '#6d5a7a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, -13, 3, Math.PI, 0); ctx.stroke();
    // Deckel und Boden
    ctx.fillStyle = '#7c6690';
    ctx.fillRect(-4.5, -13, 9, 2);
    ctx.fillRect(-4.5, -2, 9, 2);
    // Glas
    ctx.fillStyle = 'rgba(255, 244, 200, 0.85)';
    ctx.fillRect(-3.5, -11, 7, 9);
    // Flamme
    const f = ctx.createRadialGradient(0, -6, 0.5, 0, -6, 3.5 * flackern);
    f.addColorStop(0, '#ffffff'); f.addColorStop(0.5, '#ffd35a'); f.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = f;
    ctx.beginPath(); ctx.ellipse(0, -6, 2.2 * flackern, 3.4 * flackern, 0, 0, PI2); ctx.fill();
    // Gitterstreben
    ctx.strokeStyle = '#6d5a7a'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(-1.2, -11); ctx.lineTo(-1.2, -2); ctx.moveTo(1.2, -11); ctx.lineTo(1.2, -2); ctx.stroke();
    ctx.restore();
  }

  /* ---------- Einblendtext am Stufenanfang ---------- */
  function zeichneEinblendung(ctx, e) {
    const M = Spiel.mal;
    const a = Spiel.ansicht;
    const k = a.kulisse;
    const mitte = a.kameraY + a.sichtH / 2;
    // Weich ein- und ausblenden
    const alpha = Math.min(1, e.alter * 4, e.rest * 3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    // Höhe des Kastens wächst mit der Zahl der Textzeilen
    const zeilen = umbrechen(ctx, e.text, 'bold 11px sans-serif', 300);
    const hoehe = 72 + zeilen.length * 15;
    const oben = mitte - hoehe / 2;
    ctx.fillStyle = 'rgba(25, 14, 52, 0.78)';
    ctx.fillRect(k.x0, oben, k.x1 - k.x0, hoehe);
    M.text(ctx, e.titel, C.breite / 2, oben + 30, 'bold 20px sans-serif', 1);
    zeilen.forEach(function (zeile, i) {
      M.text(ctx, zeile, C.breite / 2, oben + 54 + i * 15, 'bold 11px sans-serif', 1);
    });
    M.text(ctx, 'Springen = weiter', C.breite / 2, oben + hoehe - 10, '9px sans-serif', 0.7);
    ctx.restore();
  }

  /** Bricht einen Text in Zeilen um, die höchstens "breite" breit sind. */
  function umbrechen(ctx, text, schrift, breite) {
    ctx.font = schrift;
    const woerter = String(text).split(' ');
    const zeilen = [];
    let zeile = '';
    woerter.forEach(function (w) {
      const probe = zeile ? zeile + ' ' + w : w;
      if (ctx.measureText(probe).width > breite && zeile) { zeilen.push(zeile); zeile = w; }
      else zeile = probe;
    });
    if (zeile) zeilen.push(zeile);
    return zeilen;
  }
})();
