/* =========================================================
   story-szenen.js – Kurze Bild-Szenen mit Sprechblasen
   (am Anfang, zwischen den Welten, am Ende).

   Eine Szene ist eine Liste von Bildern. Jedes Bild:
     bild      welcher Hintergrund ('nacht', 'insel', 'wiese')
     figuren   wer zu sehen ist: 'lilu', 'blubb', 'graf', 'splitter' (5 fliegende Splitter),
               'splitterEins' (ein Splitter in der Mitte), 'wolle' (Wolkenschaf)
     sprecher  wer redet ('lilu', 'blubb', 'graf', 'wolle') oder null = Erzähler
     text      was in der Sprechblase steht
   Weiter: Springen, Aktion oder Tippen. Überspringen: im Pausenmenü.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const PI2 = Math.PI * 2;

  const SZENEN = {
    anfang: [
      { bild: 'nacht', figuren: ['graf'], sprecher: 'graf',
        text: 'Ihr habt mich besiegt? Pah! Dann bekommt ihr euer Sternenlicht eben in Stücken!' },
      { bild: 'nacht', figuren: ['graf', 'splitter'], sprecher: null,
        text: 'Mit einem Donnerschlag zerbrach das Sternenlicht in fünf Splitter – verstreut in fünf Welten.' },
      { bild: 'insel', figuren: ['lilu', 'blubb'], sprecher: 'lilu',
        text: 'Oh nein! Ohne das Sternenlicht wird es nie wieder richtig hell.' },
      { bild: 'insel', figuren: ['lilu', 'blubb'], sprecher: 'blubb',
        text: 'Dann holen wir sie zurück! Zusammen schaffen wir das!' },
      { bild: 'insel', figuren: ['lilu', 'blubb'], sprecher: 'lilu',
        text: 'Auf geht\'s! Die Wolkenwiesen sind schon offen. Lauft zusammen hin!' },
    ],
    welt1Ende: [
      { bild: 'wiese', figuren: ['lilu', 'blubb', 'wolle'], sprecher: 'wolle',
        text: 'Mäh … danke! Graf Gewitter hatte mich mit seiner Gewitterwolle verzaubert.' },
      { bild: 'wiese', figuren: ['lilu', 'blubb', 'splitterEins'], sprecher: null,
        text: 'Aus Wolles Fell schwebt ein leuchtender Splitter – der erste von fünf!' },
      { bild: 'wiese', figuren: ['lilu', 'blubb', 'splitterEins'], sprecher: 'lilu',
        text: 'Juhu! Ein Stück Sternenlicht ist wieder da!' },
      { bild: 'wiese', figuren: ['lilu', 'blubb', 'wolle'], sprecher: 'wolle',
        text: 'Der Graf ist in den Flüsterwald geflogen. Dort kommt man nur weiter, wenn man fest zusammenhält!' },
      { bild: 'wiese', figuren: ['lilu', 'blubb'], sprecher: 'blubb',
        text: 'Dann nichts wie hin! Die dunklen Wolken über dem Flüsterwald sind schon weg!' },
    ],
  };

  /* ---------- Zeichnen ---------- */
  const NAMEN = { lilu: 0, blubb: 1 };

  function figurDaten(x, y, blick, zeit) {
    return { x: x, y: y, vx: 0, vy: 0, blick: blick, zustand: 'boden', laufZeit: 0, schutz: 0, sternZeit: 0 };
  }

  function zeichneHintergrund(ctx, bild, zeit, oben, hoehe) {
    const B = (Spiel.ansicht && Spiel.ansicht.kulisse) || { x0: 0, x1: C.breite, y0: 0, y1: C.hoehe };
    const v = ctx.createLinearGradient(0, B.y0, 0, B.y1);
    if (bild === 'nacht') { v.addColorStop(0, '#120c2e'); v.addColorStop(1, '#3b2a6e'); }
    else if (bild === 'wiese') { v.addColorStop(0, '#9fd8ff'); v.addColorStop(1, '#e8f7ff'); }
    else { v.addColorStop(0, '#2b2466'); v.addColorStop(0.7, '#6a5bb0'); v.addColorStop(1, '#f3b6d0'); }
    ctx.fillStyle = v;
    ctx.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);
    // Funkelnde Sterne
    if (bild !== 'wiese') {
      for (let i = 0; i < 40; i++) {
        const x = (i * 97) % C.breite, y = oben + ((i * 53) % Math.max(60, hoehe * 0.6));
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(zeit * 2 + i);
        ctx.fillStyle = '#fff6c8';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    // Boden: Insel-Wiese
    const bodenY = oben + hoehe * 0.62;
    if (bild !== 'nacht') {
      ctx.fillStyle = bild === 'wiese' ? '#a8e6a0' : '#6fbf73';
      ctx.beginPath();
      ctx.ellipse(C.breite / 2, bodenY + 60, C.breite * 0.75, 70, 0, 0, PI2);
      ctx.fill();
    }
    return bodenY;
  }

  // Ein Sternsplitter: kleiner leuchtender Kristall
  function zeichneSplitter(ctx, x, y, zeit, groesse) {
    const s = groesse || 1;
    const schein = ctx.createRadialGradient(x, y, 1, x, y, 14 * s);
    schein.addColorStop(0, 'rgba(255, 245, 170, 0.8)');
    schein.addColorStop(1, 'rgba(255, 245, 170, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(x, y, 14 * s, 0, PI2); ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(zeit * 2 + x) * 0.3);
    ctx.fillStyle = '#fff3a0';
    ctx.strokeStyle = '#e0a73a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -7 * s); ctx.lineTo(4 * s, -1 * s); ctx.lineTo(1.5 * s, 7 * s); ctx.lineTo(-3.5 * s, 2 * s); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath(); ctx.moveTo(0, -5 * s); ctx.lineTo(2 * s, -1 * s); ctx.lineTo(0, 1 * s); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Sprechblase unten im sichtbaren Bereich; Text erscheint Buchstabe für Buchstabe
  function zeichneSprechblase(ctx, panel, zeigeZeichen, farben, unten, weiterBereit, zeit) {
    const rand = 14, breite = C.breite - 2 * rand;
    ctx.font = '15px sans-serif';
    const zeilen = umbrechen(ctx, panel.text, breite - 24);
    const hoehe = 34 + zeilen.length * 19 + 16;
    const y = unten - hoehe - 10;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.strokeStyle = '#5c3d8a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rand, y, breite, hoehe, 14); else ctx.rect(rand, y, breite, hoehe);
    ctx.fill(); ctx.stroke();
    // Name des Sprechers in seiner Farbe
    const name = panel.sprecher === 'graf' ? 'Graf Gewitter'
      : panel.sprecher === 'wolle' ? 'Wolkenschaf Wolle'
      : panel.sprecher in NAMEN ? C.koop.spieler[NAMEN[panel.sprecher]].name : 'Erzähler';
    const farbe = panel.sprecher === 'graf' || panel.sprecher === 'wolle' ? '#5a3f9e'
      : panel.sprecher in NAMEN ? farben[NAMEN[panel.sprecher]].rand : '#7a6a96';
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = farbe;
    ctx.fillText(name, rand + 12, y + 20);
    ctx.font = (panel.sprecher ? '' : 'italic ') + '15px sans-serif';
    ctx.fillStyle = '#2d1f45';
    let rest = zeigeZeichen;
    zeilen.forEach(function (z, i) {
      if (rest <= 0) return;
      ctx.fillText(z.slice(0, rest), rand + 12, y + 42 + i * 19);
      rest -= z.length + 1;
    });
    if (weiterBereit) {
      ctx.textAlign = 'right';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = 'rgba(92, 61, 138, ' + (0.5 + 0.5 * Math.sin(zeit * 6)) + ')';
      ctx.fillText('weiter ▶', rand + breite - 12, y + hoehe - 8);
    }
    return y;
  }

  function umbrechen(ctx, text, max) {
    const woerter = text.split(' '), zeilen = [];
    let zeile = '';
    woerter.forEach(function (w) {
      const neu = zeile ? zeile + ' ' + w : w;
      if (ctx.measureText(neu).width > max && zeile) { zeilen.push(zeile); zeile = w; } else zeile = neu;
    });
    if (zeile) zeilen.push(zeile);
    return zeilen;
  }

  Spiel.storySzenen = {
    liste: SZENEN,
    gibt: function (name) { return !!SZENEN[name]; },
    laenge: function (name) { return SZENEN[name] ? SZENEN[name].length : 0; },
    zeichneSplitter: zeichneSplitter,

    /** Zeichnet Bild nr der Szene name. t = Sekunden seit diesem Bild. farben = Paletten [Lilu, Blubb]. */
    zeichne: function (ctx, name, nr, t, farben, accessoires) {
      const panel = SZENEN[name][nr];
      const M = Spiel.mal;
      const a = Spiel.ansicht || { kameraY: 0, sichtH: C.hoehe };
      const oben = a.kameraY, hoehe = a.sichtH;
      const zeit = performance.now() / 1000;
      const bodenY = zeichneHintergrund(ctx, panel.bild, zeit, oben, hoehe);
      const f = panel.figuren;
      const mitte = C.breite / 2;

      if (f.indexOf('graf') >= 0) {
        const fliegt = f.indexOf('splitter') >= 0;
        const gx = fliegt ? mitte + t * 40 : mitte, gy = oben + hoehe * 0.3 - (fliegt ? t * 12 : 0);
        ctx.save();
        ctx.translate(gx, gy); ctx.scale(1.6, 1.6); ctx.translate(-gx, -gy);
        M.boss(ctx, { x: gx, y: gy + 19, wurfX: gx - 10, zeit: zeit, ausholen: fliegt ? 0 : (Math.sin(zeit * 3) > 0.6 ? 1 : 0) }, false);
        ctx.restore();
      }
      if (f.indexOf('splitter') >= 0) {
        // Fünf Splitter fliegen auseinander
        for (let i = 0; i < 5; i++) {
          const w = -Math.PI / 2 + (i - 2) * 0.62;
          const d = Math.min(1, t / 1.2) * 120;
          zeichneSplitter(ctx, mitte + Math.cos(w) * d * 1.2, oben + hoehe * 0.38 + Math.sin(w) * d * -0.6 + d * 0.5, zeit, 1.2);
        }
      }
      if (f.indexOf('splitterEins') >= 0) zeichneSplitter(ctx, mitte, oben + hoehe * 0.3, zeit, 2);
      if (f.indexOf('wolle') >= 0 && Spiel.storyZeichneWolle) {
        const wy = oben + hoehe * 0.3;
        ctx.save(); ctx.translate(mitte, wy); ctx.scale(1.6, 1.6); ctx.translate(-mitte, -wy);
        Spiel.storyZeichneWolle(ctx, { x: mitte, y: wy, phase: 'laufen', aufgeblasen: 0, richtung: -1, t: 0, zeit: zeit }, zeit);
        ctx.restore();
      }
      // Lilu links, Blubb rechts (doppelt so groß), der Sprecher hüpft leicht
      ['lilu', 'blubb'].forEach(function (wer, nr) {
        if (f.indexOf(wer) < 0) return;
        const x = nr === 0 ? mitte - 55 : mitte + 55;
        const huepf = panel.sprecher === wer ? Math.abs(Math.sin(zeit * 5)) * 4 : 0;
        ctx.save();
        ctx.translate(x, bodenY - huepf); ctx.scale(2, 2); ctx.translate(-x, -bodenY);
        M.figur(ctx, figurDaten(x, bodenY, nr === 0 ? 1 : -1, zeit), zeit, farben[nr], accessoires ? accessoires[nr] : null);
        ctx.restore();
      });
      const s = C.story.szene;
      const zeichen = Math.floor(t * s.buchstabenProSekunde);
      zeichneSprechblase(ctx, panel, zeichen, farben, oben + hoehe, zeichen >= panel.text.length && t > s.sperre, zeit);
      // Fortschritt: kleine Punkte oben
      const n = SZENEN[name].length;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i === nr ? '#ffffff' : 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath(); ctx.arc(mitte + (i - (n - 1) / 2) * 12, oben + 14, 3, 0, PI2); ctx.fill();
      }
    },

    /** Ist der Text von Bild nr schon ganz zu sehen? */
    fertig: function (name, nr, t) {
      return t * C.story.szene.buchstabenProSekunde >= SZENEN[name][nr].text.length;
    },
  };
})();
