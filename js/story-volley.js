/* =========================================================
   story-volley.js – Minispiel "Wolken-Volleyball" (Hütte in Welt 1).

   Lilu (links) gegen Blubb (rechts). Ein Wolkenball schwebt herunter,
   wer ihn mit dem Körper berührt, schlägt ihn zurück (im Sprung = Schmetterball).
   Fällt der Ball auf eine Seite, bekommt der andere einen Punkt.
   Wer zuerst CONFIG.story.volley.gewinnPunkte hat, gewinnt.

   Wie story-logik.js: z ist ein reines Daten-Objekt (JSON),
   schritt(z, [ein0, ein1], dt) bekommt nur die Eingaben, Sounds stehen in z.ereignisse.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const V = C.story.volley;
  const F = Spiel.physik;

  function melde(z, typ, extra) { z.ereignisse.push(Object.assign({ typ: typ }, extra || {})); }

  function T(x1, y1, x2, y2) { return { x1: x1, y1: y1, x2: x2, y2: y2 }; }

  /** Spielfeld: zwei Wolkenböden links und rechts vom Netz. */
  function baueFeld() {
    const n = V.netzX, b = V.netzBreite / 2, y = V.bodenY;
    return {
      traeger: [T(0, y, n - b, y), T(n + b, y, C.breite, y)],
      leitern: [],
      start: [{ x: 90, traeger: 0 }, { x: C.breite - 90, traeger: 1 }],
    };
  }

  /** Grenzen einer Seite (die Figur bleibt auf ihrer Hälfte). */
  function seite(nr) {
    const rand = 9, n = V.netzX, b = V.netzBreite / 2 + 8;
    return nr === 0 ? { von: rand, bis: n - b } : { von: n + b, bis: C.breite - rand };
  }

  /** Ball zum Aufschlag über die Seite von nr legen. */
  function aufschlag(z, nr) {
    const s = seite(nr);
    z.ball = { x: (s.von + s.bis) / 2, y: V.aufschlagHoehe, vx: 0, vy: 0, dreh: 0 };
    z.aufschlag = nr;
  }

  Spiel.StoryVolley = {
    neu: function () {
      const feld = baueFeld();
      const z = {
        art: 'volley',
        level: feld,
        spieler: [0, 1].map(function (nr) { const sp = F.spielerNeu(feld, feld.start[nr]); sp.blick = nr ? -1 : 1; sp.sperre = 0; return sp; }),
        punkte: [0, 0],
        ball: null,
        aufschlag: 0,
        zustand: 'spielen',        // 'spielen' | 'punkt' (kurze Pause) | 'ende'
        warten: 0,
        sieger: -1,
        zeit: 0,
        animZeit: 0,
        texte: [],
        ereignisse: [],
      };
      aufschlag(z, Math.random() < 0.5 ? 0 : 1);
      return z;
    },

    schritt: function (z, eingaben, dt) {
      z.animZeit += dt;
      z.texte = z.texte.filter(function (t) { t.t += dt; t.y -= 18 * dt; return t.t < 1.2; });
      // Figuren dürfen sich immer bewegen (auch in der Pause)
      z.spieler.forEach(function (sp, nr) {
        const ein = eingaben[nr] || {};
        sp.sperre = Math.max(0, sp.sperre - dt);
        if (ein.springen) F.sprungWunsch(sp);
        // nur links/rechts/springen – keine Leitern
        if (F.spielerSchritt(sp, { links: ein.links, rechts: ein.rechts }, z.level, dt)) melde(z, 'sprung');
        const s = seite(nr);
        sp.x = Spiel.begrenze(sp.x, s.von, s.bis);
      });
      if (z.zustand === 'ende') { z.warten += dt; return; }
      if (z.zustand === 'punkt') {
        z.warten += dt;
        if (z.warten >= V.pause) { z.zustand = 'spielen'; aufschlag(z, z.aufschlag); }
        return;
      }
      z.zeit += dt;
      bewegeBall(z, dt);
    },
  };

  function bewegeBall(z, dt) {
    const b = z.ball, r = V.ballRadius;
    b.vy += V.schwerkraft * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.dreh += b.vx * dt * 0.05;

    // Wände und Decke
    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * 0.8; melde(z, 'wand'); }
    if (b.x > C.breite - r) { b.x = C.breite - r; b.vx = -Math.abs(b.vx) * 0.8; melde(z, 'wand'); }
    if (b.y < r + 30) { b.y = r + 30; b.vy = Math.abs(b.vy) * 0.6; }

    // Netz: oben drauf -> abprallen nach oben, seitlich -> zurück
    const nb = V.netzBreite / 2;
    if (Math.abs(b.x - V.netzX) < nb + r && b.y + r > V.netzOben) {
      if (b.y < V.netzOben && b.vy > 0) { b.y = V.netzOben - r; b.vy = -Math.abs(b.vy) * 0.7; b.vx += b.x < V.netzX ? -20 : 20; }
      else if (b.y >= V.netzOben) {
        const links = b.x < V.netzX;
        b.x = links ? V.netzX - nb - r : V.netzX + nb + r;
        b.vx = (links ? -1 : 1) * Math.max(30, Math.abs(b.vx) * 0.5);
      }
      melde(z, 'netz');
    }

    // Figuren schlagen den Ball
    z.spieler.forEach(function (sp, nr) {
      if (sp.sperre > 0) return;
      const kx = sp.x, ky = sp.y - 11;
      const dx = b.x - kx, dy = b.y - ky, d = Math.sqrt(dx * dx + dy * dy);
      if (d > V.koerperRadius + r) return;
      const luft = sp.zustand === 'luft';
      const tempo = luft ? V.schmetter : V.schlag;
      let nx = d > 0.01 ? dx / d : 0, ny = d > 0.01 ? dy / d : -1;
      if (ny > -0.4) ny = -0.4;                       // immer eher nach oben
      const l = Math.sqrt(nx * nx + ny * ny); nx /= l; ny /= l;
      b.vx = nx * tempo + (nr === 0 ? 1 : -1) * V.zumGegner;
      b.vy = Math.min(ny * tempo, -V.minHoch);
      if (luft && b.y < sp.y - 14) b.vy = Math.min(b.vy, -V.minHoch * 0.8);
      sp.sperre = V.schlagSperre;
      melde(z, luft ? 'schmettern' : 'schlag', { spieler: nr });
    });

    // Boden: Punkt für die andere Seite
    if (b.y + r >= V.bodenY) {
      b.y = V.bodenY - r;
      const verlierer = b.x < V.netzX ? 0 : 1, gewinner = 1 - verlierer;
      z.punkte[gewinner]++;
      z.texte.push({ text: '+1 ' + C.koop.spieler[gewinner].name, x: Spiel.begrenze(b.x, 40, C.breite - 40), y: b.y - 20, t: 0 });
      melde(z, 'punkt', { spieler: gewinner });
      if (z.punkte[gewinner] >= V.gewinnPunkte) {
        z.zustand = 'ende'; z.sieger = gewinner; z.warten = 0;
        melde(z, 'sieg', { spieler: gewinner });
      } else {
        z.zustand = 'punkt'; z.warten = 0;
        z.aufschlag = verlierer;                        // wer den Punkt verloren hat, schlägt auf
      }
    }
  }
})();
