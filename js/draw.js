/* =========================================================
   draw.js – Zeichnet alles auf das Canvas (keine Bilddateien:
   jede Figur besteht aus Kreisen, Linien und Farbverläufen).
   Alle Koordinaten sind logische Spielfeld-Pixel (360×480).

   Reihenfolge (hinten nach vorne):
     Himmel → Sterne/Wolken im Hintergrund → Leitern + Plattformen
     → Ziel, Eis, Graf Gewitter, Stern, Wolken → Effekte → Lilu → Texte

   Damit es schnell bleibt, werden Himmel und Plattformen nur EINMAL
   in ein unsichtbares Zwischen-Bild gemalt und danach jedes Bild
   nur noch hineinkopiert.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const PI2 = Math.PI * 2;

  // Standard-Farben (rosa Axolotl) – alle Farben stehen in config.js (Spiel.CONFIG.farben)
  const LILU = Spiel.farbwahl.palette('rosa');
  // Wird gerade der Lava-Look gemalt? (setzt zeichneHintergrund; dann bekommen alle Figuren einen hellen Schein)
  let lavaLook = false;

  /** Palette der Figur im Einzelspiel (gewählte Farbe aus "Aussehen"). */
  function einzelFarben() { return Spiel.farbwahl.palette(Spiel.speicher.farbe()); }

  Spiel.zeichne = function (ctx, g) {
    // Koop-Spiel? Das zeichnet koop-draw.js (mit denselben Mal-Helfern, siehe Spiel.mal unten)
    if (g.zeichne) { g.zeichne(ctx); return; }
    // Deko (funkelnde Sterne, ziehende Wolken) läuft auch im Menü weiter -> echte Uhrzeit
    const deko = performance.now() / 1000;
    const lava = g.modusDaten().look === 'lava';   // Schwer-Modus: bedrohlicher Look
    // Kulisse hinter den Menüs (Spiel läuft nicht): nur ruhiger, dunkler Himmel – kein Level
    if (!g.aktiv) { zeichneMenueHintergrund(ctx, g.level, deko); return; }
    zeichneHintergrund(ctx, g.level, lava, deko, g.modus);   // 'mittel' / 'schwer' -> 3D-Bilder

    zeichneZiel(ctx, g, deko);
    zeichneEis(ctx, g);
    zeichneBoss(ctx, g.boss, lava);
    if (g.stern) zeichneStern(ctx, g.stern, g.animZeit);
    for (const w of g.wolken) zeichneWolke(ctx, w, g.animZeit, lava);
    zeichneEffekte(ctx, g.effekte);
    if (g.zustand === 'getroffen') zeichneTreffer(ctx, g);
    else zeichneSpieler(ctx, g.spieler, g.animZeit, einzelFarben(), Spiel.speicher.accessoire());
    zeichneTexte(ctx, g.texte);
    zeichneEisPfeil(ctx, g);
    zeichneHinweise(ctx, g);
    if (Spiel.DEBUG) zeichneTrefferzonen(ctx, g);
    // "Stufe N" am Anfang – nicht, solange ein Menü darüber liegt
    if (g.zustand === 'spielen' && g.zeit < 1.6 && !Spiel.ui.offen()) zeichneBanner(ctx, g.stufe.name, g.zeit);
  };

  /** Himmel, Deko, (Lava) und Plattformen mit Leitern – füllt das ganze Fenster.
      stimmung (optional): 'mittel', 'schwer' oder 'koop-boss' -> 3D-Bilder aus
      hintergruende.js; sind sie (noch) nicht geladen, kommt der gemalte Himmel. */
  function zeichneHintergrund(ctx, level, lava, deko, stimmung) {
    lavaLook = lava;
    const B = kulisse();                              // ganzes Fenster, auch neben dem Spielfeld
    const kamY = (Spiel.ansicht && Spiel.ansicht.kameraY) || 0;
    const bilder = stimmung && Spiel.hintergruende && Spiel.hintergruende.bildschirm(ctx, stimmung, B, kamY);
    if (!bilder) {
      kopiereZwischenbild(ctx, himmelBild(ctx, lava, B), B);
      zeichneMond(ctx, level, lava);
      zeichneHimmelsDeko(ctx, deko, lava, B);
    }
    if (lava) zeichneLava(ctx, deko, B);
    kopiereZwischenbild(ctx, levelBild(ctx, level), SPIELFELD);
    if (lava) zeichneFunken(ctx, deko, B);
  }

  /** Hinter den Menüs: weichgezeichneter, dunkler Mittel-Himmel (hintergruende.js).
      Fehlen die Bilder: der alte gemalte Himmel, abgedunkelt. */
  function zeichneMenueHintergrund(ctx, level, deko) {
    lavaLook = false;
    const B = kulisse();
    if (Spiel.hintergruende && Spiel.hintergruende.menue(ctx, B)) return;
    kopiereZwischenbild(ctx, himmelBild(ctx, false, B), B);
    ctx.fillStyle = 'rgba(12, 10, 30, 0.45)';
    ctx.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);
  }

  /* ================= Zwischenbilder (Cache) ================= */

  // Bereich (Spielfeld-Koordinaten), den der Hintergrund füllen muss: das ganze
  // Fenster, auch links/rechts/oben/unten neben dem Spielfeld (siehe main.js)
  const SPIELFELD = { x0: 0, y0: 0, x1: C.breite, y1: C.hoehe };
  function kulisse() { return (Spiel.ansicht && Spiel.ansicht.kulisse) || SPIELFELD; }

  // Legt ein unsichtbares Canvas für den Bereich B an (in echten Bildpunkten
  // bei der aktuellen Vergrößerung), in das wir mit Spielfeld-Koordinaten malen können.
  function neuesZwischenbild(ctx, B) {
    const f = ctx.getTransform().a;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((B.x1 - B.x0) * f));
    c.height = Math.max(1, Math.round((B.y1 - B.y0) * f));
    const k = c.getContext('2d');
    k.setTransform(c.width / (B.x1 - B.x0), 0, 0, c.height / (B.y1 - B.y0),
                   -B.x0 * c.width / (B.x1 - B.x0), -B.y0 * c.height / (B.y1 - B.y0));
    return { canvas: c, k: k };
  }

  // Zeichnet ein Zwischenbild an seinen Platz (Rand und Kamera stecken in der Transformation)
  function kopiereZwischenbild(ctx, bild, B) {
    ctx.drawImage(bild, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);
  }

  // Merkt sich, für welche Größe/welchen Bereich ein Zwischenbild gemalt wurde
  function schluessel(ctx, B, extra) {
    return [ctx.getTransform().a.toFixed(4), B.x0.toFixed(1), B.y0.toFixed(1), B.x1.toFixed(1), B.y1.toFixed(1), extra].join('|');
  }

  const himmelCache = { bild: null, schluessel: '' };
  function himmelBild(ctx, lava, B) {
    const sch = schluessel(ctx, B, lava);
    if (himmelCache.bild && himmelCache.schluessel === sch) return himmelCache.bild;
    const z = neuesZwischenbild(ctx, B);
    if (lava) maleLavaHimmel(z.k, B); else maleHimmel(z.k, B);
    himmelCache.bild = z.canvas; himmelCache.schluessel = sch;
    return z.canvas;
  }

  const levelCache = { bild: null, level: null, schluessel: '' };
  function levelBild(ctx, level) {
    const sch = schluessel(ctx, SPIELFELD, '');
    if (levelCache.bild && levelCache.level === level && levelCache.schluessel === sch) return levelCache.bild;
    const z = neuesZwischenbild(ctx, SPIELFELD);
    for (const L of level.leitern) maleLeiter(z.k, level, L);
    for (const t of level.traeger) maleTraeger(z.k, t);
    levelCache.bild = z.canvas; levelCache.level = level; levelCache.schluessel = sch;
    return z.canvas;
  }

  /* ================= Himmel ================= */

  // Pastell-Abendhimmel: oben dunkles Violett, unten warmes Abendrot.
  // Füllt den ganzen Bereich B; der Farbverlauf gehört zur Spielfeld-Höhe
  // (darüber/darunter geht er mit der obersten/untersten Farbe weiter).
  function maleHimmel(k, B) {
    const verlauf = k.createLinearGradient(0, 0, 0, C.hoehe);
    verlauf.addColorStop(0, '#2b2760');
    verlauf.addColorStop(0.35, '#5a4590');
    verlauf.addColorStop(0.65, '#b072a8');
    verlauf.addColorStop(0.86, '#eea1a6');
    verlauf.addColorStop(1, '#f8c9a0');
    k.fillStyle = verlauf;
    k.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);

    // Warmes Leuchten der untergegangenen Sonne
    const sonne = k.createRadialGradient(C.breite / 2, C.hoehe + 30, 10, C.breite / 2, C.hoehe + 30, 240);
    sonne.addColorStop(0, 'rgba(255, 228, 170, 0.6)');
    sonne.addColorStop(1, 'rgba(255, 228, 170, 0)');
    k.fillStyle = sonne;
    k.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);

    // Ferne Hügel (zwei Schichten, die hintere heller)
    maleHuegel(k, B, 412, 16, 0.021, 'rgba(150, 100, 160, 0.45)');
    maleHuegel(k, B, 438, 12, 0.033, 'rgba(110, 70, 135, 0.5)');
    // Unter dem Spielfeld (z. B. am Handy hochkant, wo die Daumen liegen): dunkler Boden
    maleBoden(k, B, 'rgba(70, 42, 100, 0)', 'rgba(70, 42, 100, 0.9)');
  }

  // Schwer-Modus: dunkelroter bis violetter Himmel, glühender Horizont, dunkle Hügel
  function maleLavaHimmel(k, B) {
    const verlauf = k.createLinearGradient(0, 0, 0, C.hoehe);
    verlauf.addColorStop(0, '#16081f');
    verlauf.addColorStop(0.35, '#3a1035');
    verlauf.addColorStop(0.7, '#7a1a30');
    verlauf.addColorStop(1, '#c2402a');
    k.fillStyle = verlauf;
    k.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);
    const glut = k.createRadialGradient(C.breite / 2, C.hoehe + 20, 10, C.breite / 2, C.hoehe + 20, 260);
    glut.addColorStop(0, 'rgba(255, 120, 40, 0.55)');
    glut.addColorStop(1, 'rgba(255, 120, 40, 0)');
    k.fillStyle = glut;
    k.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0);
    maleHuegel(k, B, 405, 18, 0.025, 'rgba(60, 15, 40, 0.6)');
    maleHuegel(k, B, 432, 13, 0.037, 'rgba(35, 8, 25, 0.75)');
  }

  // Hügelkette quer über den ganzen Bereich, nach unten bis zum Rand gefüllt
  function maleHuegel(k, B, hoehe, welle, dichte, farbe) {
    const unten = Math.max(C.hoehe, B.y1);
    k.fillStyle = farbe;
    k.beginPath();
    const start = Math.floor(B.x0 / 6) * 6;
    k.moveTo(start, unten);
    for (let x = start; x <= B.x1 + 6; x += 6) {
      k.lineTo(x, hoehe - Math.sin(x * dichte) * welle - Math.sin(x * dichte * 2.7 + 1) * welle * 0.4);
    }
    k.lineTo(B.x1 + 6, unten);
    k.closePath();
    k.fill();
  }

  // Sanfter Übergang zu dunklem Boden unterhalb des Spielfelds
  function maleBoden(k, B, oben, unten) {
    if (B.y1 <= C.hoehe) return;
    const verlauf = k.createLinearGradient(0, C.hoehe - 6, 0, C.hoehe + 50);
    verlauf.addColorStop(0, oben);
    verlauf.addColorStop(1, unten);
    k.fillStyle = verlauf;
    k.fillRect(B.x0, C.hoehe - 6, B.x1 - B.x0, B.y1 - C.hoehe + 6);
  }

  // Wiederholt etwas in Abständen von einer Spielfeld-Breite, damit es den
  // ganzen Bereich B füllt (z. B. Sterne links und rechts neben dem Spielfeld)
  function kacheln(B, male) {
    const von = Math.floor(B.x0 / C.breite), bis = Math.floor(B.x1 / C.breite);
    for (let n = von; n <= bis; n++) male(n * C.breite, n);
  }

  // Feste "Zufalls"-Werte für die Hintergrund-Sterne (jedes Mal gleich)
  const HIMMELSSTERNE = [];
  (function () {
    let s = 7;
    const zz = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = 0; i < 48; i++) {
      HIMMELSSTERNE.push({ x: zz() * C.breite, y: zz() * 250, g: 0.8 + zz() * 1.3, phase: zz() * PI2, tempo: 1 + zz() * 2 });
    }
  })();

  const HIMMELSWOLKEN = [
    { x: 30, y: 150, tempo: 5, s: 1.0 },
    { x: 230, y: 230, tempo: 3.5, s: 1.4 },
    { x: 140, y: 320, tempo: 6, s: 0.9 },
    { x: 320, y: 90, tempo: 4, s: 0.8 },
  ];

  // Mond mit sanftem Schein – immer auf der Seite gegenüber von Graf Gewitter
  // (im Schwer-Modus ein unheimlicher roter Mond)
  function zeichneMond(ctx, level, lava) {
    const mx = level.boss.x < C.breite / 2 ? 326 : 36, my = 30;
    const schein = ctx.createRadialGradient(mx, my, 8, mx, my, 34);
    schein.addColorStop(0, lava ? 'rgba(255, 80, 60, 0.4)' : 'rgba(255, 240, 210, 0.35)');
    schein.addColorStop(1, lava ? 'rgba(255, 80, 60, 0)' : 'rgba(255, 240, 210, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, PI2); ctx.fill();
    ctx.fillStyle = lava ? '#ff8a6a' : '#fbefd6';
    ctx.beginPath(); ctx.arc(mx, my, 12, 0, PI2); ctx.fill();
    ctx.fillStyle = 'rgba(220, 200, 180, 0.5)';
    ctx.beginPath(); ctx.arc(mx - 4, my - 3, 2.5, 0, PI2); ctx.arc(mx + 4, my + 4, 1.8, 0, PI2); ctx.fill();
  }

  function zeichneHimmelsDeko(ctx, t, lava, B) {
    // Funkelnde Sterne (im Schwer-Modus nur wenige, rötlich) – nebeneinander wiederholt,
    // jede Wiederholung etwas versetzt, damit kein Muster auffällt
    kacheln(B, function (dx, n) {
      const dy = ((n * 37) % 50 + 50) % 50 - 25;
      for (let i = 0; i < HIMMELSSTERNE.length; i += lava ? 3 : 1) {
        const s = HIMMELSSTERNE[i];
        const a = 0.35 + 0.45 * Math.sin(t * s.tempo + s.phase + n);
        ctx.fillStyle = (lava ? 'rgba(255, 190, 170, ' : 'rgba(255, 250, 235, ') + a.toFixed(2) + ')';
        ctx.fillRect(s.x + dx, s.y + (n === 0 ? 0 : dy), s.g, s.g);
      }
    });
    // Langsam ziehende, zarte Wölkchen (Schwer: dunkle Rauchschwaden) über die ganze Breite
    ctx.fillStyle = lava ? 'rgba(20, 5, 15, 0.35)' : 'rgba(255, 215, 235, 0.16)';
    const breite = B.x1 - B.x0 + 140;
    kacheln(B, function (dx) {
      for (const w of HIMMELSWOLKEN) {
        const x = B.x0 - 70 + (((w.x + dx - B.x0 + t * w.tempo) % breite) + breite) % breite;
        ctx.beginPath();
        ctx.ellipse(x, w.y, 26 * w.s, 8 * w.s, 0, 0, PI2);
        ctx.ellipse(x - 14 * w.s, w.y + 2, 14 * w.s, 6 * w.s, 0, 0, PI2);
        ctx.ellipse(x + 10 * w.s, w.y - 5 * w.s, 15 * w.s, 8 * w.s, 0, 0, PI2);
        ctx.fill();
      }
    });
  }

  /* ================= Lava und Funken (nur Schwer, nur Deko) ================= */

  const LAVA_OBEN = 454;   // Höhe der Lava-Oberfläche (liegt hinter der untersten Plattform)

  function lavaHoehe(x, t) {
    return LAVA_OBEN + Math.sin(x * 0.05 + t * 1.5) * 2 + Math.sin(x * 0.13 - t * 2.3) * 1.2;
  }

  // Glühende Lava mit welliger Oberfläche und blubbernden Blasen – über die ganze Breite
  function zeichneLava(ctx, t, B) {
    const unten = Math.max(C.hoehe, B.y1);
    // Rotes Glühen über der Lava
    const glut = ctx.createLinearGradient(0, LAVA_OBEN - 40, 0, LAVA_OBEN);
    glut.addColorStop(0, 'rgba(255, 90, 40, 0)');
    glut.addColorStop(1, 'rgba(255, 90, 40, 0.35)');
    ctx.fillStyle = glut;
    ctx.fillRect(B.x0, LAVA_OBEN - 40, B.x1 - B.x0, 40);

    const fuellung = ctx.createLinearGradient(0, LAVA_OBEN - 3, 0, C.hoehe + 40);
    fuellung.addColorStop(0, '#ffc04a');
    fuellung.addColorStop(0.3, '#ff6a1f');
    fuellung.addColorStop(1, '#a81c18');
    ctx.fillStyle = fuellung;
    ctx.beginPath();
    const start = Math.floor(B.x0 / 6) * 6;
    ctx.moveTo(start, unten);
    for (let x = start; x <= B.x1 + 6; x += 6) ctx.lineTo(x, lavaHoehe(x, t));
    ctx.lineTo(B.x1 + 6, unten);
    ctx.closePath();
    ctx.fill();

    // Blasen steigen auf, werden größer und platzen
    kacheln(B, function (dx) {
      for (let i = 0; i < 7; i++) {
        const dauer = 1.6 + (i % 3) * 0.5;
        const p = ((t + i * 0.73) / dauer) % 1;
        const x = (i * 53 + 20) % C.breite + dx;
        const y = lavaHoehe(x, t) + 4 - p * 6;
        ctx.strokeStyle = 'rgba(255, 230, 150, ' + (1 - p).toFixed(2) + ')';
        ctx.fillStyle = 'rgba(255, 140, 50, ' + (0.8 * (1 - p)).toFixed(2) + ')';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(x, y, 1 + p * 2.5, 0, PI2); ctx.fill(); ctx.stroke();
      }
    });
  }

  // Aufsteigende Glut-Funken: feste Anzahl, Position nur aus der Zeit berechnet
  function zeichneFunken(ctx, t, B) {
    kacheln(B, function (dx) {
      for (let i = 0; i < 26; i++) {
        const tempo = 16 + (i * 7) % 22;
        const weg = (t * tempo + i * 97) % 300;          // so weit ist der Funke schon gestiegen
        const x = (i * 41 + 13) % C.breite + Math.sin(t * 1.3 + i) * 8 + dx;
        const y = LAVA_OBEN + 6 - weg;
        const a = (1 - weg / 300) * 0.9;
        ctx.fillStyle = 'hsla(' + (18 + (i % 4) * 8) + ', 100%, 62%, ' + a.toFixed(2) + ')';
        ctx.fillRect(x, y, 1.6, 1.6);
      }
    });
  }

  /* ================= Plattformen und Leitern ================= */

  // Rosa Träger mit Fachwerk-Muster, heller Oberkante und Schatten
  function maleTraeger(k, t) {
    const d = 7;   // Dicke
    const viereck = function (dy) {
      k.beginPath();
      k.moveTo(t.x1, t.y1 + dy); k.lineTo(t.x2, t.y2 + dy);
      k.lineTo(t.x2, t.y2 + d + dy); k.lineTo(t.x1, t.y1 + d + dy);
      k.closePath();
    };
    k.fillStyle = 'rgba(15, 8, 30, 0.45)';
    viereck(3.5); k.fill();                                // Schatten (kräftiger, damit der Träger sich abhebt)
    k.strokeStyle = 'rgba(40, 16, 50, 0.7)'; k.lineWidth = 2.2; k.lineJoin = 'round';
    viereck(0); k.stroke();                                // dunkler Rand
    k.fillStyle = '#f4a9c6';
    viereck(0); k.fill();                                  // Träger

    // Fachwerk: Zickzack zwischen Ober- und Unterkante
    const laenge = Math.hypot(t.x2 - t.x1, t.y2 - t.y1);
    k.strokeStyle = '#dc82a9';
    k.lineWidth = 1.1;
    k.beginPath();
    for (let s = 0, i = 0; s <= laenge; s += 7, i++) {
      const x = t.x1 + (t.x2 - t.x1) * s / laenge;
      const y = t.y1 + (t.y2 - t.y1) * s / laenge + (i % 2 === 0 ? 1.5 : d - 1.5);
      if (i === 0) k.moveTo(x, y); else k.lineTo(x, y);
    }
    k.stroke();

    k.lineCap = 'round';
    k.strokeStyle = '#ffe3ee'; k.lineWidth = 1.8;          // helle Oberkante
    k.beginPath(); k.moveTo(t.x1, t.y1 + 0.6); k.lineTo(t.x2, t.y2 + 0.6); k.stroke();
    k.strokeStyle = '#c46c95'; k.lineWidth = 1;             // dunkle Unterkante
    k.beginPath(); k.moveTo(t.x1, t.y1 + d); k.lineTo(t.x2, t.y2 + d); k.stroke();
  }

  /** Dunkler Rand und kleiner Schatten unter einer Leiter (auch für endlos-draw.js),
      damit sie sich vom Himmel abhebt. Wird VOR der Leiter gemalt. */
  function leiterRand(k, x, oben, unten) {
    k.save();
    k.lineCap = 'round';
    k.strokeStyle = 'rgba(15, 8, 30, 0.35)'; k.lineWidth = 3.4;     // Schatten, leicht versetzt
    k.beginPath();
    k.moveTo(x - 5.5, oben + 2); k.lineTo(x - 5.5, unten);
    k.moveTo(x + 8.5, oben + 2); k.lineTo(x + 8.5, unten);
    k.stroke();
    k.strokeStyle = 'rgba(30, 20, 60, 0.6)';                        // Rand um Holme und Sprossen
    k.lineWidth = 4.2;
    k.beginPath();
    k.moveTo(x - 7, oben); k.lineTo(x - 7, unten);
    k.moveTo(x + 7, oben); k.lineTo(x + 7, unten);
    k.stroke();
    k.lineWidth = 3.6;
    k.beginPath();
    for (let y = oben + 6; y < unten - 2; y += 8) { k.moveTo(x - 6, y); k.lineTo(x + 6, y); }
    k.stroke();
    k.restore();
  }

  // Hellblaue Leiter mit runden Sprossen
  function maleLeiter(k, level, L) {
    const oben = Spiel.traegerY(level.traeger[L.oben], L.x);
    const unten = Spiel.traegerY(level.traeger[L.unten], L.x);
    k.lineCap = 'round';
    leiterRand(k, L.x, oben, unten);
    k.strokeStyle = '#e7f7ff'; k.lineWidth = 2;
    k.beginPath();
    for (let y = oben + 6; y < unten - 2; y += 8) { k.moveTo(L.x - 6, y); k.lineTo(L.x + 6, y); }
    k.stroke();
    k.strokeStyle = '#9fd3ee'; k.lineWidth = 2.4;
    k.beginPath();
    k.moveTo(L.x - 7, oben); k.lineTo(L.x - 7, unten);
    k.moveTo(L.x + 7, oben); k.lineTo(L.x + 7, unten);
    k.stroke();
    k.strokeStyle = 'rgba(255, 255, 255, 0.6)'; k.lineWidth = 0.8;   // Glanzlinie
    k.beginPath();
    k.moveTo(L.x - 7.6, oben); k.lineTo(L.x - 7.6, unten);
    k.moveTo(L.x + 6.4, oben); k.lineTo(L.x + 6.4, unten);
    k.stroke();
  }

  /* ================= Sternenlicht (Ziel) ================= */

  function sternPfad(ctx, aussen, innen, zacken) {
    ctx.beginPath();
    for (let i = 0; i < zacken * 2; i++) {
      const r = i % 2 === 0 ? aussen : innen;
      const w = i * Math.PI / zacken - Math.PI / 2;
      ctx.lineTo(Math.cos(w) * r, Math.sin(w) * r);
    }
    ctx.closePath();
  }

  function zeichneZiel(ctx, g, t) {
    const z = g.level.ziel;
    const y = Spiel.traegerY(g.level.traeger[z.traeger], z.x) - 14;
    ctx.save();
    ctx.translate(z.x, y);

    // Kleines Wolkenkissen, auf dem das Sternenlicht ruht
    ctx.fillStyle = '#fbe9f6';
    ctx.beginPath();
    ctx.ellipse(-6, 10, 7, 4, 0, 0, PI2); ctx.ellipse(6, 10, 7, 4, 0, 0, PI2); ctx.ellipse(0, 8, 7, 5, 0, 0, PI2);
    ctx.fill();

    if (!g.zielFrei) {
      // Gesperrt: matte Glaskugel, darin ein blasser Stern, davor ein Schloss
      const glas = ctx.createRadialGradient(-3, -3, 1, 0, 0, 10);
      glas.addColorStop(0, '#d8d4e6'); glas.addColorStop(1, '#8c87a3');
      ctx.fillStyle = glas;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, PI2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      sternPfad(ctx, 6, 2.6, 5); ctx.fill();
      ctx.strokeStyle = '#4a4560'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 2, 2.8, Math.PI, 0); ctx.stroke();      // Bügel
      ctx.fillStyle = '#ffd35a';
      ctx.fillRect(-4, 2, 8, 6);                                         // Schloss
      ctx.fillStyle = '#4a4560';
      ctx.fillRect(-0.6, 4, 1.2, 2.4);                                   // Schlüsselloch
      ctx.restore();
      return;
    }

    // Frei: warmes Leuchten, drehende Strahlen, pulsierender Stern
    const puls = 1 + Math.sin(t * 4) * 0.12;
    const schein = ctx.createRadialGradient(0, 0, 2, 0, 0, 30 * puls);
    schein.addColorStop(0, 'rgba(255, 245, 180, 0.8)');
    schein.addColorStop(1, 'rgba(255, 245, 180, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(0, 0, 30 * puls, 0, PI2); ctx.fill();

    ctx.save();
    ctx.rotate(t * 0.6);
    ctx.fillStyle = 'rgba(255, 240, 170, 0.35)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(0, -26 * puls); ctx.lineTo(2, 0); ctx.fill();
    }
    ctx.restore();

    const kern = ctx.createRadialGradient(0, -1, 1, 0, 0, 11);
    kern.addColorStop(0, '#ffffff'); kern.addColorStop(0.5, '#fff3a8'); kern.addColorStop(1, '#ffc94a');
    ctx.fillStyle = kern;
    ctx.save(); ctx.scale(puls, puls); sternPfad(ctx, 11, 5, 5); ctx.fill(); ctx.restore();

    // Kreisende Funken
    for (let i = 0; i < 3; i++) {
      const w = t * 2 + i * PI2 / 3;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(Math.cos(w) * 15 - 1, Math.sin(w) * 9 - 1, 2, 2);
    }
    ctx.restore();
  }

  /* ================= Eiswaffel ================= */

  // Waffel mit Gittermuster, rosa Kugel mit Streuseln und Kirsche.
  // Beim Erscheinen ploppt sie auf (wird kurz größer als normal, dann normal).
  function zeichneEis(ctx, g) {
    const e = g.eis;
    if (!e) return;
    const p = Math.min(1, e.alter / C.eis.popDauer);
    const groesse = p < 1 ? Math.sin(p * Math.PI * 0.75) * 1.35 + (p > 0.6 ? (p - 0.6) * 0.3 : 0) : 1;
    const y = e.y + Math.sin(g.animZeit * 3) * 1.5;

    ctx.save();
    ctx.translate(e.x, y);
    ctx.scale(groesse, groesse);
    ctx.rotate(Math.sin(g.animZeit * 2) * 0.08);

    // Waffel
    ctx.beginPath();
    ctx.moveTo(-5, -1); ctx.lineTo(5, -1); ctx.lineTo(0, 10); ctx.closePath();
    ctx.fillStyle = '#eab46c'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = '#c88a45'; ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = -8; i <= 8; i += 3) { ctx.moveTo(i, -1); ctx.lineTo(i + 8, 10); ctx.moveTo(i, -1); ctx.lineTo(i - 8, 10); }
    ctx.stroke();
    ctx.restore();

    // Eiskugel mit "tropfender" Unterkante
    ctx.fillStyle = '#ffb3d1';
    ctx.beginPath(); ctx.arc(0, -4, 5.5, 0, PI2); ctx.fill();
    ctx.beginPath();
    ctx.arc(-3.5, -0.8, 1.9, 0, PI2); ctx.arc(0, -0.2, 2.1, 0, PI2); ctx.arc(3.5, -0.8, 1.9, 0, PI2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath(); ctx.arc(-2, -6, 1.6, 0, PI2); ctx.fill();
    // Streusel
    const streusel = [[-2.5, -3, '#8fd6ff'], [1.5, -5.5, '#fff27a'], [2.8, -2.5, '#b8f0a0']];
    for (const s of streusel) { ctx.fillStyle = s[2]; ctx.fillRect(s[0], s[1], 1.4, 1.4); }
    // Kirsche
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(0.5, -10, 1.9, 0, PI2); ctx.fill();
    ctx.restore();
  }

  /* ================= Graf Gewitter ================= */

  // lava = Schwer-Modus: dunkler, rote Augen, blitzt auch zwischendurch
  function zeichneBoss(ctx, b, lava) {
    const wuetend = b.ausholen > 0;
    const zittern = wuetend ? Math.sin(b.zeit * 60) * 1.8 : 0;
    const schweben = wuetend ? 0 : Math.sin(b.zeit * 2) * 1.5;
    const blick = Math.sign(b.wurfX - b.x) || 1;   // schaut dorthin, wo er wirft
    const zwischendurch = lava && (b.zeit % 2.3) < 0.18;  // gelegentliche Blitze

    ctx.save();
    ctx.translate(b.x + zittern, b.y - 19 + schweben);

    // Blitze beim Ausholen (Schwer: auch zwischendurch, rot-orange)
    if ((wuetend || zwischendurch) && Math.floor(b.zeit * 18) % 2 === 0) {
      ctx.strokeStyle = lava ? '#ff7a4a' : '#fff27a'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 20, 4); ctx.lineTo(s * 25, 11); ctx.lineTo(s * 21, 12); ctx.lineTo(s * 27, 21);
        ctx.stroke();
      }
    }

    // Wolkenkörper aus mehreren Kreisen: Schatten, Körper, Glanz
    const kreise = [[-14, 4, 11], [0, -3, 15], [14, 3, 12], [-6, 9, 10], [8, 9, 10]];
    const male = function (farbe, dy, f) {
      ctx.fillStyle = farbe;
      ctx.beginPath();
      for (const k of kreise) { ctx.moveTo(k[0] + k[2] * f, k[1] + dy); ctx.arc(k[0], k[1] + dy, k[2] * f, 0, PI2); }
      ctx.fill();
    };
    if (lava) {
      // Rotes Glühen hinter ihm
      const glut = ctx.createRadialGradient(0, 2, 8, 0, 2, 34);
      glut.addColorStop(0, 'rgba(255, 70, 50, 0.4)'); glut.addColorStop(1, 'rgba(255, 70, 50, 0)');
      ctx.fillStyle = glut;
      ctx.beginPath(); ctx.arc(0, 2, 34, 0, PI2); ctx.fill();
    }
    male(lava ? '#24152c' : '#3b355e', 2, 1);
    male(lava ? (wuetend ? '#3a2240' : '#4a2e4e') : (wuetend ? '#4c4574' : '#5d5788'), 0, 1);
    ctx.fillStyle = lava ? 'rgba(220, 110, 130, 0.35)' : 'rgba(160, 150, 210, 0.45)';
    ctx.beginPath(); ctx.arc(-5, -10, 6, 0, PI2); ctx.arc(-15, -1, 4, 0, PI2); ctx.fill();

    // Gesicht (gespiegelt je nach Blickrichtung)
    ctx.save();
    ctx.scale(blick, 1);
    // Augen (Schwer: glühend rot)
    ctx.fillStyle = lava ? '#ffd0c0' : (wuetend ? '#fff6b0' : '#ffffff');
    ctx.beginPath(); ctx.ellipse(-5, 0, 3.2, 3.8, 0, 0, PI2); ctx.ellipse(6, 0, 3.2, 3.8, 0, 0, PI2); ctx.fill();
    ctx.fillStyle = lava ? '#e0142d' : '#231c3a';
    ctx.beginPath(); ctx.arc(-4, 0.8, 1.6, 0, PI2); ctx.arc(7, 0.8, 1.6, 0, PI2); ctx.fill();
    // Grimmige Augenbrauen
    ctx.strokeStyle = '#231c3a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -5); ctx.lineTo(-2, wuetend ? -2 : -3);
    ctx.moveTo(11, -5); ctx.lineTo(3, wuetend ? -2 : -3);
    ctx.stroke();
    // Gezwirbelter Schnurrbart (er ist schließlich ein Graf)
    ctx.strokeStyle = '#e8e4f4'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0.5, 7); ctx.quadraticCurveTo(-5, 4, -8, 7); ctx.quadraticCurveTo(-9, 9, -7, 9);
    ctx.moveTo(0.5, 7); ctx.quadraticCurveTo(6, 4, 9, 7); ctx.quadraticCurveTo(10, 9, 8, 9);
    ctx.stroke();
    // Mund: grummelnd oder (beim Ausholen) weit offen
    ctx.fillStyle = '#231c3a';
    ctx.beginPath();
    if (wuetend) ctx.ellipse(0.5, 11.5, 3, 2.6, 0, 0, PI2);
    else ctx.ellipse(0.5, 11, 2.6, 1, 0, 0, PI2);
    ctx.fill();
    ctx.restore();

    // Goldene Krone, leicht schief
    ctx.save();
    ctx.translate(-2, -17);
    ctx.rotate(-0.12);
    ctx.fillStyle = '#ffd35a'; ctx.strokeStyle = '#c8952a'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9, 0); ctx.lineTo(-9, -8); ctx.lineTo(-4.5, -3); ctx.lineTo(0, -10);
    ctx.lineTo(4.5, -3); ctx.lineTo(9, -8); ctx.lineTo(9, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6b9a'; ctx.beginPath(); ctx.arc(0, -2.5, 1.6, 0, PI2); ctx.fill();
    ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.arc(-5.5, -2, 1.2, 0, PI2); ctx.arc(5.5, -2, 1.2, 0, PI2); ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  /* ================= Geworfene Wolken ================= */

  // Graue Kugelwolke: die Beulen drehen sich beim Rollen, das grummelige
  // Gesicht bleibt aufrecht. Sturmwolken sind lila und knistern gelb.
  // lava = Schwer-Modus: Rotstich, rotes Glühen, rote Blitze
  function zeichneWolke(ctx, w, zeit, lava) {
    const r = w.r;
    ctx.save();
    ctx.translate(w.x, w.y);
    if (lava) {
      const glut = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.7);
      glut.addColorStop(0, 'rgba(255, 70, 50, 0.45)'); glut.addColorStop(1, 'rgba(255, 70, 50, 0)');
      ctx.fillStyle = glut;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, PI2); ctx.fill();
      ctx.fillStyle = w.sturm ? '#8a2f62' : '#7a4558';
    } else ctx.fillStyle = w.sturm ? '#6e4c98' : '#625e83';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, PI2);
    for (let i = 0; i < 6; i++) {
      const a = w.drehung + i * Math.PI / 3;
      const x = Math.cos(a) * r * 0.5, y = Math.sin(a) * r * 0.5;
      ctx.moveTo(x + r * 0.5, y);
      ctx.arc(x, y, r * 0.5, 0, PI2);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath(); ctx.arc(-2.5, -3.5, 3, 0, PI2); ctx.fill();

    if (w.sturm && Math.floor(zeit * 10) % 2 === 0) {
      ctx.strokeStyle = lava ? '#ff3b2f' : '#ffe36b'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(1, r - 1); ctx.lineTo(-1, r + 3); ctx.lineTo(1.5, r + 3); ctx.lineTo(-0.5, r + 7); ctx.stroke();
    }

    // Grummel-Gesicht
    const s = w.richtung || 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-2.6 + s, -0.5, 1.7, 0, PI2); ctx.arc(2.6 + s, -0.5, 1.7, 0, PI2); ctx.fill();
    ctx.fillStyle = '#1f1a33';
    ctx.beginPath(); ctx.arc(-2.6 + s * 1.6, -0.2, 0.9, 0, PI2); ctx.arc(2.6 + s * 1.6, -0.2, 0.9, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#1f1a33'; ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4.5 + s, -3.2); ctx.lineTo(-1.2 + s, -2.2);
    ctx.moveTo(4.5 + s, -3.2); ctx.lineTo(1.2 + s, -2.2);
    ctx.moveTo(-1 + s, 3); ctx.lineTo(1 + s, 3);
    ctx.stroke();
    ctx.restore();
  }

  /* ================= Stern-Power-up ================= */

  // Goldener Stern mit freundlichem Gesicht; wippt und leuchtet.
  // Kurz bevor er verschwindet, blinkt er.
  function zeichneStern(ctx, s, zeit) {
    if (Spiel.physik.sternBlinkt(s) &&Math.floor(zeit * 8) % 2 === 0) return;
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(zeit * 3) * 2);
    const schein = ctx.createRadialGradient(0, 0, 2, 0, 0, 16);
    schein.addColorStop(0, 'rgba(255, 240, 150, 0.6)'); schein.addColorStop(1, 'rgba(255, 240, 150, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, PI2); ctx.fill();

    ctx.rotate(Math.sin(zeit * 2.5) * 0.25);
    const fuellung = ctx.createRadialGradient(-2, -3, 1, 0, 0, s.r + 3);
    fuellung.addColorStop(0, '#fffbe0'); fuellung.addColorStop(1, '#ffc93a');
    ctx.fillStyle = fuellung;
    ctx.strokeStyle = '#e09a1c'; ctx.lineWidth = 1; ctx.lineJoin = 'round';
    sternPfad(ctx, s.r + 3, (s.r + 3) * 0.48, 5);
    ctx.fill(); ctx.stroke();
    // Gesicht
    ctx.fillStyle = '#5a3a10';
    ctx.beginPath(); ctx.arc(-2, -0.5, 0.9, 0, PI2); ctx.arc(2, -0.5, 0.9, 0, PI2); ctx.fill();
    ctx.strokeStyle = '#5a3a10'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, 1, 1.6, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
  }

  /* ================= Effekte ================= */

  function zeichneEffekte(ctx, effekte) {
    for (const e of effekte) {
      if (e.glitzer) {
        // Eiswaffel erscheint: bunte Glitzerfunken fliegen nach außen
        const p = e.t / 0.9;
        for (let i = 0; i < 8; i++) {
          const w = i * Math.PI / 4 + p;
          const r = 6 + p * 22;
          ctx.save();
          ctx.translate(e.x + Math.cos(w) * r, e.y + Math.sin(w) * r);
          ctx.rotate(p * 4);
          ctx.fillStyle = 'hsla(' + (i * 45) + ', 100%, 85%, ' + (1 - p) + ')';
          sternPfad(ctx, 3, 1.2, 4); ctx.fill();
          ctx.restore();
        }
      } else if (e.gross) {
        // Sternenlicht wird frei: goldener Ring und Strahlen
        const p = e.t / 0.9;
        ctx.strokeStyle = 'rgba(255, 230, 120, ' + (1 - p) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, 6 + p * 40, 0, PI2); ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const w = i * PI2 / 12;
          ctx.moveTo(e.x + Math.cos(w) * (10 + p * 30), e.y + Math.sin(w) * (10 + p * 30));
          ctx.lineTo(e.x + Math.cos(w) * (16 + p * 44), e.y + Math.sin(w) * (16 + p * 44));
        }
        ctx.stroke();
      } else {
        // Wolke löst sich auf: kleine Wölkchen puffen auseinander
        const p = e.t / 0.5;
        ctx.fillStyle = 'rgba(225, 215, 255, ' + (0.8 * (1 - p)) + ')';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const w = i * PI2 / 6 + 0.3;
          const x = e.x + Math.cos(w) * (4 + p * 16), y = e.y + Math.sin(w) * (4 + p * 16);
          const r = 4 * (1 - p * 0.6);
          ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, PI2);
        }
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 250, 200, ' + (1 - p) + ')';
        for (let i = 0; i < 4; i++) {
          const w = i * Math.PI / 2 + p * 2;
          ctx.fillRect(e.x + Math.cos(w) * p * 22 - 1, e.y + Math.sin(w) * p * 22 - 1, 2, 2);
        }
      }
    }
  }

  /* ================= Lilu ================= */

  /* Malt Lilu mit dem Ursprung zwischen ihren Füßen.
     o.pose: 'stehen' | 'laufen' | 'luft' | 'leiter'
     o.phase: Lauf-/Kletter-Fortschritt, o.zeit: für Kiemen und Blinzeln
     o.haut/o.bauch: Farben (für Regenbogen und Treffer-Flackern) */
  function maleLilu(ctx, o) {
    if (o.pose === 'leiter') { maleLiluRuecken(ctx, o); return; }
    const P = o.farben || LILU;   // Farbpalette (Lilu rosa, Blubb blau)
    const t = o.zeit;
    const lauf = o.pose === 'laufen';
    const luft = o.pose === 'luft';
    const wippen = lauf ? Math.abs(Math.sin(o.phase)) * 1.2 : Math.sin(t * 3) * 0.4;
    const schwanz = Math.sin(t * (lauf ? 10 : 3)) * (lauf ? 2 : 1.2);

    ctx.save();
    ctx.scale(o.blick, 1);
    if (luft) {
      // Im Sprung: Nase nach oben (steigen) oder unten (fallen), etwas gestreckt
      ctx.translate(0, -8);
      ctx.rotate(Spiel.begrenze(o.vy / 900, -0.25, 0.25));
      ctx.scale(o.vy < 0 ? 0.95 : 1.03, o.vy < 0 ? 1.06 : 0.97);
      ctx.translate(0, 8);
    }
    ctx.translate(0, -wippen);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    maleAccessoire(ctx, o, 'hinten', false);   // z. B. Umhang hinter allem

    // Schwanz mit heller Flosse
    ctx.fillStyle = o.haut; ctx.strokeStyle = P.rand; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-5, -10);
    ctx.quadraticCurveTo(-11, -13 + schwanz, -15, -9 + schwanz);
    ctx.quadraticCurveTo(-11, -4 + schwanz * 0.5, -5, -3.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = o.bauch;
    ctx.beginPath();
    ctx.moveTo(-9, -10.5); ctx.quadraticCurveTo(-13, -13 + schwanz, -15, -9 + schwanz); ctx.quadraticCurveTo(-12, -11 + schwanz, -9, -10.5);
    ctx.fill();

    // Beinchen (hinten etwas dunkler); beim Laufen abwechselnd, im Sprung angezogen
    const bein = function (x, phase, dunkel) {
      const hub = lauf ? Math.max(0, Math.sin(o.phase + phase)) * 2 : 0;
      const vor = lauf ? Math.cos(o.phase + phase) * 1.5 : 0;
      ctx.fillStyle = dunkel ? P.rand : o.haut;
      ctx.beginPath();
      if (luft) ctx.ellipse(x - 1.5, -2.5, 2.4, 1.5, 0.6, 0, PI2);
      else ctx.ellipse(x + vor, -1.4 - hub, 1.8, 1.6, 0, 0, PI2);
      ctx.fill();
    };
    bein(-4, Math.PI, true);
    bein(3, 0, true);

    // Körper und Bauch
    ctx.fillStyle = o.haut; ctx.strokeStyle = P.rand; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(-0.5, -6.5, 7, 5, 0, 0, PI2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = o.bauch;
    ctx.beginPath(); ctx.ellipse(0.5, -4.8, 4.5, 2.6, 0, 0, PI2); ctx.fill();
    bein(-2, 0, false);
    bein(5, Math.PI, false);
    maleAccessoire(ctx, o, 'hals', false);     // z. B. Schal (unter dem Kopf)

    // Kiemen-Büschel: drei hinten, drei vorne, wackeln sanft
    maleKiemen(ctx, 2.5, -14.5, [-3.0, -2.55, -2.1], 11, t, P);
    maleKiemen(ctx, 3, -14.5, [-1.05, -0.62, -0.2], 11.5, t + 1, P);

    // Großer runder Kopf
    ctx.fillStyle = o.haut; ctx.strokeStyle = P.rand; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(3, -14, 7.5, 6, 0, 0, PI2); ctx.fill(); ctx.stroke();

    // Augen (blinzeln alle paar Sekunden), Bäckchen, Lächeln
    const blinzeln = (t % 3.7) < 0.13;
    ctx.fillStyle = P.auge; ctx.strokeStyle = P.auge; ctx.lineWidth = 1;
    for (const ax of [0.8, 6.6]) {
      if (blinzeln) { ctx.beginPath(); ctx.moveTo(ax - 1.5, -15); ctx.lineTo(ax + 1.5, -15); ctx.stroke(); }
      else {
        ctx.beginPath(); ctx.arc(ax, -15, 1.7, 0, PI2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ax + 0.6, -15.7, 0.65, 0, PI2); ctx.fill();
        ctx.fillStyle = P.auge;
      }
    }
    ctx.fillStyle = P.wange || LILU.wange;   // Bäckchen
    ctx.beginPath(); ctx.ellipse(8.6, -12.4, 1.8, 1.1, 0, 0, PI2); ctx.ellipse(-1.8, -12.4, 1.5, 1, 0, 0, PI2); ctx.fill();
    ctx.strokeStyle = P.auge; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(3.8, -12.6, 1.6, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    maleAccessoire(ctx, o, 'vorne', false);    // z. B. Hut, Brille
    ctx.restore();
  }

  /* Accessoire der Figur (o.accessoire = id oder leer) auf einer Ebene malen.
     Die Zeichnungen stehen in accessoires.js. */
  function maleAccessoire(ctx, o, ebene, ruecken) {
    if (o.accessoire && Spiel.accessoires) Spiel.accessoires.male(ctx, o.accessoire, ebene, o, ruecken);
  }

  Spiel.maleLilu = maleLilu;   // auch von außen nutzbar (z. B. zum Testen)
  Spiel.LILU = LILU;

  /* Malt die Figur mit hellem Umriss, wenn nötig: Rot immer (sonst geht es vor
     Lava und roten Wolken unter), alle anderen nur im Lava-Look und etwas schwächer.
     Trick: Die Figur wird viermal leicht versetzt ganz in der hellen Farbe gestempelt,
     darüber kommt die echte Figur -> rundherum bleibt ein feiner, heller Rand. */
  function maleMitSchein(ctx, o) {
    const P = o.farben || LILU;
    const L = P.leuchten;
    if (L && (P.stark || lavaLook)) {
      const stempel = { haut: L, bauch: L, rand: L, kiemen: L, kiemenSpitze: L, auge: L, wange: L };
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * (P.stark ? 0.9 : 0.6);
      const d = P.stark ? 1 : 0.8;
      for (const v of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
        ctx.save();
        ctx.translate(v[0], v[1]);
        maleLilu(ctx, Object.assign({}, o, { farben: stempel, haut: L, bauch: L, accessoire: null }));
        ctx.restore();
      }
      ctx.globalAlpha = alpha;
    }
    maleLilu(ctx, o);
  }
  Spiel.maleMitSchein = maleMitSchein;

  // Ein Satz Kiemen: dicke rosa Äste mit hellen Spitzen
  function maleKiemen(ctx, mx, my, winkel, laenge, t, P) {
    ctx.lineCap = 'round';
    for (let i = 0; i < winkel.length; i++) {
      const w = winkel[i] + Math.sin(t * 5 + i) * 0.08;
      const x1 = mx + Math.cos(w) * 5, y1 = my + Math.sin(w) * 4.5;
      const x2 = mx + Math.cos(w) * laenge, y2 = my + Math.sin(w) * laenge * 0.9;
      ctx.strokeStyle = P.kiemen; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      // zwei kleine Seitenfransen -> sieht fedrig aus
      for (const f of [0.55, 0.8]) {
        const fx = x1 + (x2 - x1) * f, fy = y1 + (y2 - y1) * f;
        ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(w - 0.9) * 2.2, fy + Math.sin(w - 0.9) * 2.2);
        ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(w + 0.9) * 2.2, fy + Math.sin(w + 0.9) * 2.2);
      }
      ctx.stroke();
      ctx.fillStyle = P.kiemenSpitze;
      ctx.beginPath(); ctx.arc(x2, y2, 1.3, 0, PI2); ctx.fill();
    }
  }

  // Lilu von hinten (beim Klettern): Arme und Beine greifen abwechselnd
  function maleLiluRuecken(ctx, o) {
    const k = Math.sin(o.phase) * 2;   // Kletter-Bewegung hängt von der Höhe ab
    const t = o.zeit;
    const P = o.farben || LILU;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    maleAccessoire(ctx, o, 'hinten', true);

    // Schwanz hängt nach unten
    ctx.strokeStyle = o.haut; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(Math.sin(t * 3) * 3, 0, Math.sin(t * 3 + 1) * 2, 4); ctx.stroke();

    // Arme und Beine
    ctx.strokeStyle = P.rand; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, -10); ctx.lineTo(-7, -15 + k);
    ctx.moveTo(4, -10); ctx.lineTo(7, -15 - k);
    ctx.moveTo(-3, -4); ctx.lineTo(-6, -1 - k);
    ctx.moveTo(3, -4); ctx.lineTo(6, -1 + k);
    ctx.stroke();

    // Körper
    ctx.fillStyle = o.haut; ctx.strokeStyle = P.rand; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(0, -7, 5.5, 6, 0, 0, PI2); ctx.fill(); ctx.stroke();
    maleAccessoire(ctx, o, 'hals', true);

    // Kiemen auf beiden Seiten, dann Hinterkopf
    maleKiemen(ctx, 0, -15, [-2.9, -2.5, -2.1], 10, t, P);
    maleKiemen(ctx, 0, -15, [-0.24, -0.64, -1.04], 10, t + 1, P);
    ctx.fillStyle = o.haut; ctx.strokeStyle = P.rand;
    ctx.beginPath(); ctx.ellipse(0, -15, 7, 5.8, 0, 0, PI2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath(); ctx.ellipse(-2, -17, 3, 1.8, -0.3, 0, PI2); ctx.fill();
    maleAccessoire(ctx, o, 'vorne', true);
    ctx.restore();
  }

  /** Zeichnet eine Spielfigur. farben = Palette (Standard: Lilu). */
  function zeichneSpieler(ctx, sp, zeit, farben, accessoire) {
    const c = C.spieler;
    const P = farben || LILU;
    // Stern-Kraft: Regenbogen-Farbe; in der letzten Sekunde schnelles Warnblinken
    let regenbogen = sp.sternZeit > 0;
    if (regenbogen && sp.sternZeit < C.stern.warnZeit && Math.floor(zeit * 12) % 2 === 0) regenbogen = false;
    const farbton = Math.floor(zeit * 360) % 360;

    let pose = 'stehen';
    if (sp.zustand === 'leiter') pose = 'leiter';
    else if (sp.zustand === 'luft') pose = 'luft';
    else if (sp.vx !== 0) pose = 'laufen';

    ctx.save();
    // Nach einem Treffer blinkt Lilu (halb durchsichtig)
    if (sp.schutz > 0 && Math.floor(zeit * 10) % 2 === 0) ctx.globalAlpha = 0.3;

    if (regenbogen) {
      const aura = ctx.createRadialGradient(sp.x, sp.y - 11, 2, sp.x, sp.y - 11, 20);
      aura.addColorStop(0, 'hsla(' + farbton + ', 100%, 80%, 0.55)');
      aura.addColorStop(1, 'hsla(' + farbton + ', 100%, 80%, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 11, 20, 0, PI2); ctx.fill();
    }

    ctx.translate(sp.x, sp.y);
    maleMitSchein(ctx, {
      pose: pose,
      blick: sp.blick,
      vy: sp.vy,
      phase: pose === 'leiter' ? sp.y * 0.35 : sp.laufZeit * 14,
      zeit: zeit,
      farben: P,
      haut: regenbogen ? 'hsl(' + farbton + ', 90%, 78%)' : P.haut,
      bauch: regenbogen ? 'hsl(' + ((farbton + 60) % 360) + ', 90%, 88%)' : P.bauch,
      accessoire: accessoire,
    });
    ctx.restore();

    if (regenbogen) {
      // Glitzerpunkte rund um Lilu
      for (let i = 0; i < 4; i++) {
        const w = zeit * 5 + i * Math.PI / 2;
        ctx.save();
        ctx.translate(sp.x + Math.cos(w) * 14, sp.y - c.hoehe / 2 + Math.sin(w) * 14);
        ctx.fillStyle = 'hsl(' + (i * 90 + Math.floor(zeit * 300)) % 360 + ', 100%, 85%)';
        sternPfad(ctx, 2.6, 1, 4); ctx.fill();
        ctx.restore();
      }
    }
  }

  /* Treffer-Animation: Lilu hüpft hoch, dreht sich, flackert weiß,
     und kleine Sternchen kreisen um sie herum. */
  function zeichneTreffer(ctx, g) {
    const p = 1 - g.trefferTimer / C.treffer.animDauer;   // Fortschritt 0 → 1
    zeichneTrefferFigur(ctx, g.spieler, p, g.animZeit, g.trefferGrund === 'zeit' ? 'Zeit um!' : 'Autsch!', einzelFarben(), Spiel.speicher.accessoire());
  }

  /** Treffer-Animation einer Figur. p = Fortschritt 0 → 1, farben = Palette. */
  function zeichneTrefferFigur(ctx, sp, p, zeit, text, farben, accessoire) {
    const c = C.spieler, P = farben || LILU;
    const hops = Math.sin(Math.min(p * 2, 1) * Math.PI) * 16;
    const mx = sp.x, my = sp.y - c.hoehe / 2 - hops;
    const weiss = Math.floor(p * 20) % 2 === 0;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(p * Math.PI * 4);
    ctx.translate(0, c.hoehe / 2);
    maleMitSchein(ctx, {
      pose: 'luft', blick: sp.blick, vy: 0, phase: 0, zeit: zeit, farben: P,
      haut: weiss ? '#ffffff' : P.haut, bauch: weiss ? '#ffffff' : P.bauch,
      accessoire: accessoire,
    });
    ctx.restore();

    // Kreisende Sternchen
    ctx.fillStyle = '#fff3a0';
    for (let i = 0; i < 5; i++) {
      const w = p * Math.PI * 3 + i * Math.PI * 2 / 5;
      ctx.save();
      ctx.translate(mx + Math.cos(w) * 18, my + Math.sin(w) * 8 - 14);
      sternPfad(ctx, 3, 1.3, 5); ctx.fill();
      ctx.restore();
    }
    umrandeterText(ctx, text, Spiel.begrenze(mx, 35, C.breite - 35), my - 30, 'bold 14px sans-serif', 1);
  }

  /* ================= Texte ================= */

  // Weißer (oder farbiger) Text mit dunklem Rand -> auf jedem Hintergrund lesbar
  function umrandeterText(ctx, text, x, y, schrift, alpha, farbe) {
    ctx.font = schrift;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(60, 30, 85, ' + (alpha * 0.8) + ')';
    ctx.strokeText(text, x, y);
    const vorher = ctx.globalAlpha;
    ctx.globalAlpha = vorher * alpha;
    ctx.fillStyle = farbe || '#ffffff';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = vorher;
  }

  /** Aufsteigende Texte (+100 usw.). farbeVon(t) kann eine Farbe liefern (z. B. die des Spielers). */
  function zeichneTexte(ctx, texte, farbeVon) {
    for (const t of texte) {
      umrandeterText(ctx, t.text, t.x, t.y, 'bold 11px sans-serif', 1 - t.t / 1.2, farbeVon ? farbeVon(t) : null);
    }
  }

  // "Stufe 3" groß einblenden, wenn eine Stufe beginnt (wächst kurz auf)
  function zeichneBanner(ctx, text, zeit) {
    const alpha = Math.min(1, (1.6 - zeit) * 2);
    const s = 0.8 + Math.min(1, zeit * 5) * 0.2;
    ctx.save();
    // Mitte des sichtbaren Bereichs (am Handy kann die Kamera nur einen Teil zeigen)
    const a = Spiel.ansicht;
    ctx.translate(C.breite / 2, a ? a.kameraY + a.sichtH / 2 : C.hoehe / 2);
    ctx.scale(s, s);
    ctx.lineWidth = 5;
    umrandeterText(ctx, text, 0, 0, 'bold 30px sans-serif', alpha);
    ctx.restore();
  }

  /* ================= Figur in einer Seifenblase ================= */
  /* Zu zweit: eine Figur schwebt in einer schillernden Blase.
       (x, y)   Mitte der Blase
       opt.rest Anteil 0..1 -> Ring zeigt die Restzeit (Endlos: unten herausgefallen)
       opt.geist true -> Geister-Blase (0 Herzen): Figur blass und durchsichtig,
                 Blase leuchtet in der Spielerfarbe
       opt.text Text über der Blase (z. B. "Hilf mir!") */
  function zeichneBlasenFigur(ctx, x, y, zeit, P, accessoire, opt) {
    opt = opt || {};
    const r = 14;
    ctx.save();
    ctx.translate(x, y);
    if (opt.geist) {
      const schein = ctx.createRadialGradient(0, 0, 4, 0, 0, r + 10);
      schein.addColorStop(0, 'rgba(255, 255, 255, 0)');
      schein.addColorStop(0.6, P.ui + '55');
      schein.addColorStop(1, P.ui + '00');
      ctx.fillStyle = schein;
      ctx.beginPath(); ctx.arc(0, 0, r + 10, 0, PI2); ctx.fill();
    }
    ctx.save();
    ctx.scale(0.75, 0.75);
    ctx.translate(0, 11 + (opt.geist ? Math.sin(zeit * 2) * 1.5 : 0));
    if (opt.geist) ctx.globalAlpha = 0.55;
    maleMitSchein(ctx, { pose: 'luft', blick: opt.blick || 1, vy: 0, phase: 0, zeit: zeit, farben: P,
      haut: opt.geist ? P.bauch : P.haut, bauch: opt.geist ? '#ffffff' : P.bauch, accessoire: accessoire });
    ctx.restore();
    const hue = (zeit * 90) % 360;
    const glanz = ctx.createRadialGradient(-4, -5, 1, 0, 0, r);
    glanz.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
    glanz.addColorStop(0.7, 'hsla(' + hue + ', 90%, 85%, 0.15)');
    glanz.addColorStop(1, 'hsla(' + ((hue + 120) % 360) + ', 90%, 80%, 0.45)');
    ctx.fillStyle = glanz;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, PI2); ctx.fill();
    ctx.strokeStyle = opt.geist ? P.ui : 'rgba(255, 255, 255, 0.8)'; ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath(); ctx.ellipse(-5, -6, 3, 1.6, -0.6, 0, PI2); ctx.fill();
    if (typeof opt.rest === 'number') {
      ctx.strokeStyle = opt.rest < 0.35 && Math.floor(zeit * 8) % 2 === 0 ? '#ff5c7a' : P.ui;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r + 3, -Math.PI / 2, -Math.PI / 2 + opt.rest * PI2); ctx.stroke();
    }
    ctx.restore();
    if (opt.text) {
      const puls = opt.geist ? 0.65 + 0.35 * Math.sin(zeit * 4) : 0.9;
      umrandeterText(ctx, opt.text, Spiel.begrenze(x, 24, C.breite - 24), y - r - 8, 'bold 9px sans-serif', puls, P.ui);
    }
  }

  /* ================= Mal-Helfer für andere Dateien (z. B. koop-draw.js) ================= */
  Spiel.mal = {
    blasenFigur: zeichneBlasenFigur,   // (ctx, x, y, zeit, farben, accessoire, {rest, geist, text, blick})
    hintergrund: zeichneHintergrund,   // (ctx, level, lava, deko, stimmung)
    leiterRand: leiterRand,            // (ctx, x, oben, unten) dunkler Rand + Schatten unter einer Leiter
    ziel: zeichneZiel,                 // (ctx, {level, zielFrei}, deko)
    eis: zeichneEis,                   // (ctx, {eis, animZeit})
    boss: zeichneBoss,                 // (ctx, boss, lava)
    wolke: zeichneWolke,               // (ctx, wolke, zeit, lava)
    stern: zeichneStern,               // (ctx, stern, zeit)
    effekte: zeichneEffekte,           // (ctx, effekte)
    figur: zeichneSpieler,             // (ctx, spieler, zeit, farben, accessoire)
    trefferFigur: zeichneTrefferFigur, // (ctx, spieler, fortschritt, zeit, text, farben, accessoire)
    texte: zeichneTexte,               // (ctx, texte, farbeVon)
    text: umrandeterText,              // (ctx, text, x, y, schrift, alpha, farbe)
    figurMitSchein: maleMitSchein,     // (ctx, {pose, blick, zeit, farben, haut, bauch, ...}) – z. B. für Vorschauen
    banner: zeichneBanner,             // (ctx, text, zeit)
    sternPfad: sternPfad,              // (ctx, aussen, innen, zacken)
    trefferzonen: function (ctx, g) { if (Spiel.DEBUG) zeichneTrefferzonen(ctx, g); },
  };

  /* ================= Hinweise beim ersten Mal (erklaerung.js) =================
     Hüpfender Pfeil mit Text, bis man es einmal geschafft hat
     (Eis gesammelt, Schloss offen, Stern geholt). Abschaltbar in den Einstellungen. */
  function zeichneHinweise(ctx, g) {
    const H = Spiel.hinweise;
    if (!H || g.zustand !== 'spielen' || Spiel.ui.offen()) return;
    const pfeil = Spiel.zeichneHinweisPfeil, t = g.animZeit;
    if (g.eis && H.zeigen('eis')) pfeil(ctx, g.eis.x, g.eis.y - 12, 'Hol das Eis!', t);
    if (g.stern && H.zeigen('stern')) pfeil(ctx, g.stern.x, g.stern.y - 12, 'Stern = kurz unbesiegbar!', t);
    if (!g.zielFrei && H.zeigen('schloss')) {
      const z = g.level.ziel, zy = Spiel.traegerY(g.level.traeger[z.traeger], z.x) - 34, sp = g.spieler;
      if (Math.abs(sp.x - z.x) < 90 && Math.abs(sp.y - zy) < 80) pfeil(ctx, z.x, zy, 'Gesperrt – erst 3 Eis!', t, '#ffb3c8');
    }
  }

  /* ================= Eis-Pfeil ================= */

  /* Kleiner, halb durchsichtiger Pfeil, der in kurzem Abstand um Lilu kreist
     und immer zur aktuellen Eiswaffel zeigt. Ist die Eiswaffel nah (gleiche
     Plattform oder kurze Strecke), blendet er sich sanft aus.
     Drehung und Ein-/Ausblenden werden weich nachgeführt (kein Zappeln). */
  const pfeil = { winkel: 0, sichtbar: 0, letzteZeit: 0, aktiv: false };
  Spiel.eisPfeil = pfeil;   // nur zum Testen in der Konsole

  function zeichneEisPfeil(ctx, g) {
    const e = g.eis, sp = g.spieler, P = C.eisPfeil;
    const dt = Math.max(0, Math.min(0.1, g.animZeit - pfeil.letzteZeit));
    pfeil.letzteZeit = g.animZeit;
    if (!e || g.zustand !== 'spielen' || Spiel.ui.offen()) { pfeil.sichtbar = 0; pfeil.aktiv = false; return; }

    const mx = sp.x, my = sp.y - C.spieler.hoehe / 2;          // Mitte von Lilu
    const dx = e.x - mx, dy = e.y - my;
    const nah = e.traeger === g.ebeneVonLilu() || Math.hypot(dx, dy) < P.nahAbstand;
    const ziel = Math.atan2(dy, dx);

    // Winkel weich nachführen (über den kürzesten Weg); beim ersten Mal direkt setzen
    if (!pfeil.aktiv) { pfeil.winkel = ziel; pfeil.aktiv = true; }
    let diff = ziel - pfeil.winkel;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    pfeil.winkel += diff * Math.min(1, dt * 10);
    pfeil.sichtbar += ((nah ? 0 : 1) - pfeil.sichtbar) * Math.min(1, dt * 6);
    if (pfeil.sichtbar < 0.02) return;

    const puls = 0.5 + 0.5 * Math.sin(g.animZeit * 4);
    const alpha = (P.alphaMin + (P.alphaMax - P.alphaMin) * puls) * pfeil.sichtbar;
    const r = P.radius + puls * 1.5;

    ctx.save();
    ctx.translate(mx + Math.cos(pfeil.winkel) * r, my + Math.sin(pfeil.winkel) * r);
    ctx.rotate(pfeil.winkel);
    ctx.globalAlpha = alpha;
    const F = einzelFarben();
    ctx.fillStyle = F.bauch;         // hell in der Farbe der Figur
    ctx.strokeStyle = F.rand;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(5, 0); ctx.lineTo(-3, -4.5); ctx.lineTo(-1.5, 0); ctx.lineTo(-3, 4.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ================= Debug ================= */

  function zeichneTrefferzonen(ctx, g) {
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 1;
    const F = Spiel.physik;
    (g.spielerListe || [g.spieler]).forEach(function (sp) {
      const z = F.spielerTrefferzone(sp);
      ctx.strokeRect(z.x, z.y, z.b, z.h);
    });
    const bz = F.bossTrefferzone(g.boss);
    ctx.strokeRect(bz.x, bz.y, bz.b, bz.h);
    if (g.stern) { const s = F.sternTrefferkreis(g.stern);ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, PI2); ctx.stroke(); }
    for (const w of g.wolken) {
      const k = F.wolkeTrefferkreis(w);
      ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, PI2); ctx.stroke();
    }
  }
})();
