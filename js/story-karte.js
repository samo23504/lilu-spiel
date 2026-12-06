/* =========================================================
   story-karte.js – Logik der Weltkarte (Sterneninsel, von oben gesehen).

   Wie im Koop ist der Zustand z ein reines Daten-Objekt (JSON) und
   schritt() bekommt nur die Eingaben beider Spieler. So kann ein
   Online-Host z später einfach an den Gast schicken.

   z = {
     art: 'karte',
     spieler: [{ x, y, vx, vy, blick, laufZeit }, ...]   (x, y = Füße)
     frei: so viele Welten sind offen
     kameraY: Oberkante des sichtbaren Fensters (480 hoch)
     nah: id des Ortes, an dem beide stehen (oder null)
     hinweis: { text, zeit } – kurzer Text über den Figuren
     ereignisse: [{ typ: 'betreten', ort: id }, ...]
     animZeit
   }
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const K = C.story.karte;
  const H = C.hoehe;

  function kameraZiel(z) {
    const mitte = (z.spieler[0].y + z.spieler[1].y) / 2;
    return Spiel.begrenze(mitte - H / 2, 0, K.hoehe - H);
  }

  /** Ort mit dieser id (aus story-daten.js). */
  function ort(id) {
    for (const o of Spiel.STORY.orte) if (o.id === id) return o;
    return null;
  }

  Spiel.StoryKarte = {
    ort: ort,

    /** Ist der Ort offen? (Welt n und ihre Hütte öffnen sich, wenn Welt n frei ist) */
    istOffen: function (o, frei) { return o.welt <= frei; },

    /** Neue Karte. pos = wo die beiden stehen (gespeichert) oder null = am Strand. */
    neu: function (frei, pos) {
      const p = pos && Spiel.STORY.aufInsel(pos.x, pos.y) ? pos : K.start;
      const figur = function (dx) {
        let x = Spiel.begrenze(p.x + dx, 12, K.breite - 12);
        if (!Spiel.STORY.aufInsel(x, p.y)) x = p.x;
        return { x: x, y: p.y, vx: 0, vy: 0, blick: dx < 0 ? 1 : -1, laufZeit: 0 };
      };
      const z = {
        art: 'karte',
        spieler: [figur(-14), figur(14)],
        frei: frei,
        kameraY: 0,
        nah: null,
        hinweis: null,
        ereignisse: [],
        animZeit: 0,
      };
      z.kameraY = kameraZiel(z);
      return z;
    },

    /** Ein Schritt. eingaben = [Lilu, Blubb] mit {links, rechts, hoch, runter, springen, aktion}. */
    schritt: function (z, eingaben, dt) {
      z.animZeit += dt;
      z.spieler.forEach(function (sp, nr) {
        const ein = eingaben[nr] || {};
        let dx = (ein.rechts ? 1 : 0) - (ein.links ? 1 : 0);
        let dy = (ein.runter ? 1 : 0) - (ein.hoch ? 1 : 0);
        if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }   // schräg nicht schneller
        sp.vx = dx * K.laufTempo;
        sp.vy = dy * K.laufTempo;
        if (dx) sp.blick = dx > 0 ? 1 : -1;
        if (dx || dy) sp.laufZeit += dt; else sp.laufZeit = 0;
        const anderer = z.spieler[1 - nr];
        // Getrennt nach x und y bewegen -> an der Küste entlangrutschen statt hängen bleiben
        const nx = sp.x + sp.vx * dt;
        if (Spiel.STORY.aufInsel(nx, sp.y) && Math.hypot(nx - anderer.x, sp.y - anderer.y) <= K.maxAbstand) sp.x = nx;
        const ny = sp.y + sp.vy * dt;
        if (Spiel.STORY.aufInsel(sp.x, ny) && Math.hypot(sp.x - anderer.x, ny - anderer.y) <= K.maxAbstand) sp.y = ny;
      });

      // Kamera folgt weich der Mitte der beiden
      z.kameraY += (kameraZiel(z) - z.kameraY) * (1 - Math.exp(-dt * K.kameraTempo));

      // Steht jemand an einem Ort? (der nächste zählt)
      let bester = null, besterAbstand = Infinity;
      Spiel.STORY.orte.forEach(function (o) {
        const a = Math.min(Math.hypot(z.spieler[0].x - o.x, z.spieler[0].y - o.y), Math.hypot(z.spieler[1].x - o.x, z.spieler[1].y - o.y));
        if (a < K.eingangNah && a < besterAbstand) { bester = o; besterAbstand = a; }
      });
      const beide = bester && z.spieler.every(function (sp) { return Math.hypot(sp.x - bester.x, sp.y - bester.y) < K.eingangNah; });
      z.nah = bester ? bester.id : null;
      z.beideNah = !!beide;

      if (z.hinweis) { z.hinweis.zeit -= dt; if (z.hinweis.zeit <= 0) z.hinweis = null; }

      // Springen oder Aktion an einem Ort: betreten (wenn offen und beide da sind)
      const gedrueckt = eingaben.some(function (e) { return e && (e.springen || e.aktion); });
      if (gedrueckt && bester) {
        if (!Spiel.StoryKarte.istOffen(bester, z.frei)) {
          z.hinweis = { text: 'Noch von dunklen Wolken versperrt!', zeit: 2 };
          z.ereignisse.push({ typ: 'gesperrt' });
        } else if (!beide) {
          const fehlt = z.spieler.findIndex(function (sp) { return Math.hypot(sp.x - bester.x, sp.y - bester.y) >= K.eingangNah; });
          z.hinweis = { text: 'Wartet auf ' + C.koop.spieler[fehlt].name + '!', zeit: 2 };
          z.ereignisse.push({ typ: 'gesperrt' });
        } else {
          z.ereignisse.push({ typ: 'betreten', ort: bester.id });
        }
      }
    },
  };
})();
