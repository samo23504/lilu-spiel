/* =========================================================
   erklaerung.js – Erklärungen und Hinweise.

   1. Kleine Bilder (Eiswaffel, Schloss, Sternenlicht, ...) für die
      Erklärungen: Spiel.erklaerBild(ctx, art, x, y, groesse, zeit)
   2. Erklär-Schritte vor dem Spiel (allein, zu zweit, Endlos):
      Spiel.ERKLAERUNGEN.einzel usw. – ui.js zeigt sie Schritt für
      Schritt in einer Sprechblase. Weiter geht es nur mit "Verstanden!"
      (zu zweit: beide).
   3. Erklärung am Anfang jeder Koop-Stufe (im Spiel, auch online):
      Spiel.koopErklaerung.neu / druecke / zeichne. Sie verschwindet
      NIE von selbst.
   4. Hinweise im Spiel, wenn man etwas zum ersten Mal sieht
      (hüpfender Pfeil mit Text): Spiel.hinweise.an(), gesehen(id),
      merke(id) und Spiel.zeichneHinweisPfeil(...). Abschaltbar in den
      Einstellungen ("Hinweise im Spiel").
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;

  /* ================= 1. Kleine Bilder ================= */

  function kreis(ctx, x, y, r, farbe) { ctx.fillStyle = farbe; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function stern(ctx, x, y, aussen, innen, zacken) {
    ctx.beginPath();
    for (let i = 0; i < zacken * 2; i++) {
      const r = i % 2 ? innen : aussen, w = -Math.PI / 2 + i * Math.PI / zacken;
      ctx.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
    }
    ctx.closePath();
  }

  /** Zeichnet ein kleines Bild "art" mit Mitte (x, y). g = Größe (ca. Breite in Pixeln). */
  function bild(ctx, art, x, y, g, t) {
    const s = g / 20;   // alle Bilder sind für 20 Pixel gebaut
    t = t || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    switch (art) {
      case 'eis':   // Eiswaffel: Waffel + zwei Kugeln
        ctx.fillStyle = '#e8a75a'; ctx.strokeStyle = '#a8692c'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(6, -1); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(2, 6); ctx.moveTo(3, 2); ctx.lineTo(-2, 6); ctx.stroke();
        kreis(ctx, -2.5, -4, 4.5, '#ff9ec6'); kreis(ctx, 2.5, -5, 4.5, '#fff3c4'); kreis(ctx, 0, -8, 3.5, '#9fe2ff');
        break;
      case 'schloss':
        ctx.strokeStyle = '#8a8fa8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, -3, 5, Math.PI, 0); ctx.lineTo(5, 1); ctx.moveTo(-5, -3); ctx.lineTo(-5, 1); ctx.stroke();
        ctx.fillStyle = '#ffcf4d'; ctx.strokeStyle = '#b88a14'; ctx.lineWidth = 1;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-8, 0, 16, 11, 2.5); else ctx.rect(-8, 0, 16, 11); ctx.fill(); ctx.stroke();
        kreis(ctx, 0, 4.5, 1.8, '#5a4210'); ctx.fillRect(-0.7, 5, 1.4, 3.5);
        break;
      case 'licht':   // Sternenlicht: leuchtender Stern
        ctx.fillStyle = 'rgba(255, 240, 150, 0.35)';
        ctx.beginPath(); ctx.arc(0, 0, 9.5 + Math.sin(t * 3), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff1a6'; ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 1;
        stern(ctx, 0, 0, 8, 3.5, 5); ctx.fill(); ctx.stroke();
        break;
      case 'stern':
        ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#c99400'; ctx.lineWidth = 1;
        stern(ctx, 0, 0, 8.5, 4, 5); ctx.fill(); ctx.stroke();
        kreis(ctx, -2, -2, 1.3, '#fff');
        break;
      case 'herz':
        ctx.fillStyle = '#ff5f8f';
        ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-11, 0, -7, -9, 0, -3); ctx.bezierCurveTo(7, -9, 11, 0, 0, 8); ctx.fill();
        kreis(ctx, -3.5, -3, 1.5, 'rgba(255,255,255,0.7)');
        break;
      case 'wolke':   // Gewitterwolke
        kreis(ctx, -5, 1, 5, '#7d7a9e'); kreis(ctx, 1, -2, 6.5, '#8e8bb0'); kreis(ctx, 6, 2, 4.5, '#7d7a9e');
        ctx.fillStyle = '#7d7a9e'; ctx.fillRect(-5, 1, 11, 5);
        kreis(ctx, -1.5, 0, 1, '#2d2547'); kreis(ctx, 3, 0, 1, '#2d2547');
        break;
      case 'blitz':
        ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(2, -10); ctx.lineTo(-5, 1); ctx.lineTo(0, 1); ctx.lineTo(-3, 10); ctx.lineTo(6, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      case 'hebel':
        ctx.fillStyle = '#9a7bd1'; ctx.fillRect(-8, 5, 16, 4);
        ctx.strokeStyle = '#6b5a8a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(5 * Math.sin(t * 2), -7); ctx.stroke();
        kreis(ctx, 5 * Math.sin(t * 2), -7, 3, '#ff7aa8');
        break;
      case 'laterne':
        ctx.strokeStyle = '#6b5a3a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, -8, 3, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 220, 120, 0.35)'; ctx.beginPath(); ctx.arc(0, 1, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff0a0'; ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.rect(-4.5, -6, 9, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8a6a2a'; ctx.fillRect(-5.5, -7, 11, 2); ctx.fillRect(-5.5, 6, 11, 2);
        break;
      case 'topf':
        kreis(ctx, -2, -6, 2, 'rgba(255,255,255,0.7)'); kreis(ctx, 3, -9, 1.5, 'rgba(255,255,255,0.6)');
        ctx.fillStyle = '#5c5a78'; ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(9, -3); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8be0a8'; ctx.fillRect(-8, -4, 16, 2.5);
        break;
      case 'blase':   // Geister-Blase
        ctx.fillStyle = 'rgba(190, 230, 255, 0.45)'; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(0, Math.sin(t * 2) * 1.5, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        kreis(ctx, -3.5, -4 + Math.sin(t * 2) * 1.5, 1.8, 'rgba(255,255,255,0.9)');
        break;
      case 'hoch':    // Pfeil nach oben (Höhe)
        ctx.fillStyle = '#7ee0a0'; ctx.strokeStyle = '#2f8a55'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, -1); ctx.lineTo(3, -1); ctx.lineTo(3, 9); ctx.lineTo(-3, 9); ctx.lineTo(-3, -1); ctx.lineTo(-8, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      case 'schalter':   // Druckplatte + Brücke
        ctx.fillStyle = '#ff9ec6'; ctx.fillRect(-9, 2, 7, 3); ctx.fillRect(2, 2, 7, 3);
        ctx.strokeStyle = '#b48ad8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 2, 9, Math.PI, 0); ctx.stroke();
        ctx.strokeStyle = '#7ee0f0'; ctx.beginPath(); ctx.arc(0, 2, 6, Math.PI, 0); ctx.stroke();
        break;
      case 'aktion':   // Hand (Aktionstaste)
        kreis(ctx, 0, 0, 9.5, '#9a7bd1');
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(-4, -5); ctx.lineTo(-2, -5); ctx.lineTo(-2, -1); ctx.lineTo(-2, -7); ctx.lineTo(0, -7); ctx.lineTo(0, -1);
        ctx.lineTo(0, -6); ctx.lineTo(2, -6); ctx.lineTo(2, 0); ctx.lineTo(2, -4); ctx.lineTo(4, -4); ctx.lineTo(4, 3); ctx.lineTo(1, 7); ctx.lineTo(-3, 7); ctx.lineTo(-6, 2); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
        break;
      case 'splitter':
        ctx.fillStyle = '#c4a8ff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
        stern(ctx, 0, 0, 9, 3, 4); ctx.fill(); ctx.stroke();
        break;
    }
    ctx.restore();
  }
  Spiel.erklaerBild = bild;

  /* ================= 2. Erklär-Schritte vor dem Spiel =================
     Jeder Schritt: { wer: 0 (Lilu) / 1 (Blubb), text (darf HTML enthalten), bilder: [...] }
     'steuerung' als text = an dieser Stelle steht die Steuerung (baut ui.js). */
  const E = C.endlos;
  Spiel.ERKLAERUNGEN = {
    einzel: [
      { wer: 0, bilder: ['wolke', 'licht'], text: '<b>Graf Gewitter</b> hat das Sternenlicht gestohlen! Hilfst du mir, es zurückzuholen?' },
      { wer: 0, bilder: ['eis', 'eis', 'eis'], text: 'In jeder Stufe sammelst du <b>3 Eiswaffeln</b>. Es ist immer nur eine zu sehen – ein kleiner Pfeil zeigt dir, wo sie ist.' },
      { wer: 0, bilder: ['schloss', 'licht'], text: 'Das Sternenlicht ist <b>verschlossen</b>. Erst mit 3 Eis geht das Schloss auf. Dann schnell hinlaufen – <b>bevor die Zeit abläuft!</b>' },
      { wer: 0, bilder: ['wolke', 'stern'], text: 'Weich den <b>Wolken</b> aus oder spring drüber. Ein <b>Stern</b> macht dich kurz unbesiegbar.' },
      { wer: 0, bilder: [], text: 'steuerung' },
    ],
    koop: [
      { wer: 0, bilder: ['licht'], text: 'Wir halten zusammen, Blubb! Jede Stufe hat eine <b>eigene Aufgabe</b> – ich erkläre sie euch am Anfang.' },
      { wer: 1, bilder: ['licht'], text: 'Es reicht, wenn <b>einer</b> von uns das Sternenlicht erreicht.' },
      { wer: 0, bilder: ['herz', 'blase'], text: 'Jeder hat <b>3 eigene Herzen</b>. Ohne Herzen wird man zur <b>Geister-Blase</b>: Schwebt damit zum anderen (Joystick oder Tasten) – berührt ihr euch, geht es weiter!' },
      { wer: 1, bilder: ['aktion', 'hebel', 'laterne'], text: 'Mit der <b>Aktionstaste</b> legt ihr Hebel um, hebt Sachen auf, gebt sie weiter oder werft sie.' },
      { wer: 0, bilder: [], text: 'steuerung' },
    ],
    endlos: [
      { wer: 0, bilder: ['hoch'], text: '<b>Regenbogenhimmel</b>: Klettere so hoch du kannst! Der Himmel schiebt sich immer schneller nach oben.' },
      { wer: 0, bilder: ['wolke', 'herz'], text: '<b>Fall nicht unten heraus!</b> Wolken kosten ein Herz – du hast ' + E.herzen + '.' },
      { wer: 0, bilder: ['herz', 'stern', 'eis'], text: '♥ gibt ein Herz zurück, ⭐ macht unbesiegbar, Eis gibt Bonuspunkte.' },
      { wer: 0, bilder: ['blitz', 'laterne'], text: 'Manchmal kommt <b>Graf Gewitter</b> mit Blitzen – oder <b>das Licht geht aus!</b> Dann leuchtet nur die Taschenlampe.' },
      { wer: 0, bilder: [], text: 'steuerung' },
    ],
    endlosKoop: [
      { wer: 0, bilder: ['hoch'], text: '<b>Regenbogenhimmel</b>: Klettert so hoch ihr könnt! Der Himmel schiebt sich immer schneller nach oben.' },
      { wer: 1, bilder: ['blase'], text: 'Wer unten herausfällt, wird zur <b>Blase</b> – der andere berührt sie in ' + E.koop.blaseDauer + ' Sekunden, dann ist er gerettet!' },
      { wer: 0, bilder: ['wolke', 'herz', 'blase'], text: 'Wolken kosten ein Herz (jeder hat ' + E.herzen + '). Ohne Herzen wird man zur <b>Geister-Blase</b> – schwebt zum anderen, dann geht es weiter.' },
      { wer: 1, bilder: ['schalter'], text: 'Bleibt nah beieinander: <b>doppelte Punkte!</b> Manchmal müsst ihr <b>beide auf Schalter</b>, damit eine Brücke erscheint – der Himmel wartet nicht!' },
      { wer: 0, bilder: ['blitz', 'laterne'], text: 'Achtung vor <b>Graf Gewitter</b> und wenn <b>das Licht ausgeht!</b>' },
      { wer: 0, bilder: [], text: 'steuerung' },
    ],
  };

  /* ================= 3. Erklärung am Anfang einer Koop-Stufe =================
     Reiner Zustand (JSON, geht online mit): { titel, schritte: [{text, bilder}], sichtbar, ok: [ja, ja], alter }
     Jeder Druck (Springen/Aktion) zeigt den nächsten Schritt; sind alle zu sehen,
     bestätigt jeder mit "Verstanden!". Erst wenn BEIDE bestätigt haben, geht es los. */
  /** Text in kurze Schritte teilen (an Satzende), falls keine eigenen Schritte da sind. */
  function teile(text) {
    return String(text).split(/(?<=[.!?])\s+/).filter(Boolean).map(function (t) { return { text: t, bilder: [] }; });
  }

  Spiel.koopErklaerung = {
    neu: function (titel, schritte, text) {
      const liste = schritte && schritte.length ? schritte : teile(text || '');
      return { titel: titel, schritte: liste, sichtbar: 1, ok: [false, false], alter: 0, druck: 0 };
    },
    /** Spieler nr hat gedrückt. Gibt true zurück, wenn die Erklärung fertig ist. */
    druecke: function (e, nr) {
      if (e.alter < C.koop.einblendSperre || e.alter - e.druck < 0.25) return false;
      e.druck = e.alter;
      if (e.sichtbar < e.schritte.length) { e.sichtbar++; return false; }
      e.ok[nr] = true;
      return e.ok[0] && e.ok[1];
    },
    zeichne: function (ctx, e, farben) {
      const M = Spiel.mal, a = Spiel.ansicht, k = a.kulisse;
      const rand = 10, breite = C.breite - 2 * rand;
      const t = performance.now() / 1000;
      ctx.save();
      ctx.globalAlpha = Math.min(1, e.alter * 4);
      // Text umbrechen (neben dem Bild ist Platz für 2 kleine Bilder)
      ctx.font = '12px sans-serif';
      const zeilen = [];
      for (let i = 0; i < e.sichtbar; i++) {
        const s = e.schritte[i];
        umbrechen(ctx, s.text, breite - 64).forEach(function (z, j) { zeilen.push({ text: z, schritt: i, erste: j === 0 }); });
      }
      const hoehe = 64 + zeilen.length * 16 + Math.max(0, e.sichtbar - 1) * 6 + 40;
      const oben = a.kameraY + a.sichtH / 2 - hoehe / 2;
      ctx.fillStyle = 'rgba(25, 14, 52, 0.55)';
      ctx.fillRect(k.x0, a.kameraY, k.x1 - k.x0, a.sichtH);
      // Sprechblase
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = '#5c3d8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rand, oben, breite, hoehe, 14); else ctx.rect(rand, oben, breite, hoehe);
      ctx.fill(); ctx.stroke();
      // Lilu erklärt (kleine Figur oben links an der Blase)
      if (M.figurMitSchein && farben[0]) {
        const P = farben[0];
        ctx.save();
        ctx.translate(rand + 24, oben + 34);
        ctx.scale(0.8, 0.8);
        M.figurMitSchein(ctx, { pose: 'luft', blick: 1, vy: 0, phase: 0, zeit: t, farben: P, haut: P.haut, bauch: P.bauch, accessoire: null });
        ctx.restore();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5c3d8a';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(e.titel, rand + 44, oben + 24);
      ctx.font = '11px sans-serif';
      ctx.fillStyle = farben[0].rand || '#7a6a96';
      ctx.fillText(C.koop.spieler[0].name + ' erklärt:', rand + 44, oben + 40);
      // Schritte: links kleine Bilder, rechts der Text
      let y = oben + 62, letzter = -1;
      zeilen.forEach(function (z) {
        if (z.schritt !== letzter && letzter >= 0) y += 6;
        if (z.erste) {
          const bilder = e.schritte[z.schritt].bilder || [];
          if (!bilder.length) kreis(ctx, rand + 30, y - 4, 3, '#b48ad8');
          bilder.slice(0, 2).forEach(function (b, i) { bild(ctx, b, rand + 20 + i * 20, y - 4, 17, t); });
        }
        ctx.font = (z.schritt === e.sichtbar - 1 ? 'bold ' : '') + '12px sans-serif';
        ctx.fillStyle = '#2d1f45';
        ctx.fillText(z.text, rand + 58, y);
        letzter = z.schritt;
        y += 16;
      });
      // unten: weiter bzw. Verstanden-Anzeige
      ctx.textAlign = 'center';
      const unten = oben + hoehe - 16;
      if (e.sichtbar < e.schritte.length) {
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = 'rgba(92, 61, 138, ' + (0.55 + 0.45 * Math.sin(t * 5)) + ')';
        ctx.fillText('weiter ▶  (Springen)', C.breite / 2, unten);
      } else {
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = '#5c3d8a';
        ctx.fillText('Verstanden?  Springen drücken!', C.breite / 2, unten - 14);
        [0, 1].forEach(function (nr) {
          ctx.fillStyle = e.ok[nr] ? (farben[nr].ui || '#3a9a5a') : '#9a8fb0';
          ctx.font = (e.ok[nr] ? 'bold ' : '') + '12px sans-serif';
          ctx.fillText(C.koop.spieler[nr].name + (e.ok[nr] ? ' ✓ verstanden' : ' …'), C.breite / 2 + (nr ? 70 : -70), unten + 2);
        });
      }
      ctx.restore();
    },
  };

  function umbrechen(ctx, text, max) {
    const woerter = String(text).split(' '), zeilen = [];
    let zeile = '';
    woerter.forEach(function (w) {
      const neu = zeile ? zeile + ' ' + w : w;
      if (ctx.measureText(neu).width > max && zeile) { zeilen.push(zeile); zeile = w; } else zeile = neu;
    });
    if (zeile) zeilen.push(zeile);
    return zeilen;
  }

  /* ================= 4. Hinweise im Spiel ================= */
  Spiel.hinweise = {
    /** Sind Hinweise eingeschaltet? (Einstellungen) */
    an: function () { return Spiel.speicher.daten.einstellungen.hinweise !== false; },
    /** Wurde Hinweis id schon "gelernt" (z. B. das erste Eis gesammelt)? */
    gesehen: function (id) { return !!Spiel.speicher.daten.hinweiseGesehen[id]; },
    /** Soll Hinweis id gerade gezeigt werden? */
    zeigen: function (id) { return this.an() && !this.gesehen(id); },
    merke: function (id) { Spiel.speicher.merkeHinweis(id); },
  };

  /** Hüpfender Pfeil mit Text über (x, y) (y = Oberkante des Dings).
      Ist oben kein Platz (Bildrand), steht der Hinweis darunter (unten = Höhe des Dings) und zeigt nach oben. */
  Spiel.zeichneHinweisPfeil = function (ctx, x, y, text, zeit, farbe, unten) {
    const hupf = Math.abs(Math.sin(zeit * 4)) * 6;
    const a = Spiel.ansicht || { kameraY: 0 };
    const kopf = y - 8 - 36 < a.kameraY + 30;     // oben kein Platz?
    const py = y - 8 - hupf;
    ctx.save();
    if (kopf) {   // an der Unterkante spiegeln: alles zeigt jetzt nach oben
      const mitte = y + (unten || 34) / 2;
      ctx.translate(0, mitte * 2);
      ctx.scale(1, -1);
    }
    ctx.fillStyle = farbe || '#ffde59';
    ctx.strokeStyle = '#5c3d8a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, py); ctx.lineTo(x - 7, py - 9); ctx.lineTo(x - 3, py - 9); ctx.lineTo(x - 3, py - 17);
    ctx.lineTo(x + 3, py - 17); ctx.lineTo(x + 3, py - 9); ctx.lineTo(x + 7, py - 9); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.font = 'bold 11px sans-serif';
    const b = ctx.measureText(text).width + 12;
    const tx = Math.max(6 + b / 2, Math.min(C.breite - 6 - b / 2, x));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(tx - b / 2, py - 36, b, 17, 8); else ctx.rect(tx - b / 2, py - 36, b, 17);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3d2a5c';
    ctx.textAlign = 'center';
    if (kopf) {   // Schrift nicht spiegeln
      ctx.save(); ctx.translate(0, (py - 28) * 2); ctx.scale(1, -1); ctx.fillText(text, tx, py - 24); ctx.restore();
    } else ctx.fillText(text, tx, py - 24);
    ctx.restore();
  };
})();
