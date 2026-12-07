/* =========================================================
   hintergruende.js – Die 3D-Hintergrundbilder aus Blender
   (Mittel, Schwer, Endlos, Koop-Bosskampf).

   Jede Stimmung hat 3 Ebenen: hinten (deckend), mitte und vorne
   (durchsichtige Wolken). Beim Scrollen bewegen sie sich verschieden
   schnell (Parallax): hinten langsam, vorne schneller.

   Bilder sind Hochformat. Damit sie im Querformat ohne Verzerrung den
   ganzen Bildschirm füllen, werden sie links und rechts gespiegelt
   wiederholt (gespiegelt = keine sichtbare Naht).

   Solange ein Bild noch lädt oder nicht laden konnte, gibt zeichne...()
   false zurück – dann malt draw.js / endlos-draw.js den alten Himmel.
   Einstellungen: Spiel.CONFIG.hintergruende (config.js).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const HG = C.hintergruende;
  const EBENEN = ['hinten', 'mitte', 'vorne'];

  // Geladene Bilder: name -> { bild, fertig, fehler }
  const bilder = {};

  function lade(name) {
    if (bilder[name]) return bilder[name];
    const e = { bild: new Image(), fertig: false, fehler: false };
    bilder[name] = e;
    e.bild.onload = function () {
      // decode(): Bild schon jetzt entpacken, damit es beim ersten Zeichnen nicht ruckelt
      const ok = function () { e.fertig = true; };
      if (e.bild.decode) e.bild.decode().then(ok, ok); else ok();
    };
    e.bild.onerror = function () { e.fehler = true; };
    e.bild.src = HG.ordner + name + '.webp?v=' + Spiel.VERSION;
    return e;
  }

  // Dateinamen einer Stimmung: [ {hinten, mitte, vorne}, ... ] (Endlos: 5 Abschnitte)
  function abschnitte(id) {
    const S = HG.stimmungen[id];
    const liste = [];
    const n = S.abschnitte || 1;
    for (let i = 1; i <= n; i++) {
      const vor = S.abschnitte ? id + '-' + i + '-' : id + '-';
      const a = {};
      EBENEN.forEach(function (eb) { a[eb] = lade(vor + eb); });
      liste.push(a);
    }
    return liste;
  }

  const satz = {};   // id -> Abschnitte (werden beim ersten Gebrauch geladen)
  function holeSatz(id) {
    if (!HG.stimmungen[id]) return null;
    return satz[id] || (satz[id] = abschnitte(id));
  }

  /** Sind alle hinteren Ebenen da? (Nur dann ersetzen die Bilder den alten Himmel.) */
  function bereit(liste) {
    for (const a of liste) if (!a.hinten.fertig) return false;
    return true;
  }

  /* Malt ein Bild mehrmals nebeneinander (jedes zweite gespiegelt), sodass der
     Bereich x0..x1 gefüllt ist. Die mittlere Kachel sitzt genau über dem Spielfeld.
     spiegelY = zusätzlich auf den Kopf gestellt (Spiegelung nach unten). */
  function kachelReihe(ctx, bild, x0, x1, y, w, h, spiegelY) {
    const start = C.breite / 2 - w / 2;
    const von = Math.floor((x0 - start) / w), bis = Math.floor((x1 - start) / w);
    const ue = 0.5;    // winzige Überlappung gegen haarfeine Spalten zwischen den Kacheln
    for (let k = von; k <= bis; k++) {
      const x = start + k * w;
      const spiegelX = (k % 2 + 2) % 2 === 1;
      if (!spiegelX && !spiegelY) { ctx.drawImage(bild, x - ue, y - ue, w + 2 * ue, h + 2 * ue); continue; }
      ctx.save();
      ctx.translate(spiegelX ? x + w : x, spiegelY ? y + h : y);
      ctx.scale(spiegelX ? -1 : 1, spiegelY ? -1 : 1);
      ctx.drawImage(bild, -ue, -ue, w + 2 * ue, h + 2 * ue);
      ctx.restore();
    }
  }

  /* ---------- Ein Bildschirm (Mittel, Schwer, Koop-Bosskampf) ----------
     B = Bereich, der gefüllt werden muss (Spielfeld-Koordinaten, siehe main.js),
     kamY = wie weit die Kamera gerade heruntergescrollt ist (nur am Handy > 0).
     Das Bild steht mit seiner Unterkante auf dem Spielfeld-Boden und ist so hoch,
     dass es bis zum oberen Bildschirmrand reicht (mindestens Spielfeld-breit).
     Unter dem Spielfeld: hintere Ebene gespiegelt und abgedunkelt. */
  function zeichneBildschirm(ctx, id, B, kamY) {
    const liste = holeSatz(id);
    if (!liste || !bereit(liste)) return false;
    const a = liste[0];
    const h = Math.max(C.hoehe - B.y0, HG.mindestBreite * HG.seitenVerhaeltnis);
    const w = h / HG.seitenVerhaeltnis;
    EBENEN.forEach(function (eb) {
      const e = a[eb];
      if (!e.fertig) return;
      // Ebene bewegt sich auf dem Bildschirm nur um den Anteil scroll[eb] der Kamera mit
      const unten = C.hoehe + kamY * (1 - HG.scroll[eb]);
      kachelReihe(ctx, e.bild, B.x0, B.x1, unten - h, w, h, false);
      if (eb === 'hinten' && B.y1 > unten) kachelReihe(ctx, e.bild, B.x0, B.x1, unten, w, h, true);
    });
    // Dunkler Boden unter dem Spielfeld (dort liegen am Handy die Daumen)
    if (B.y1 > C.hoehe) {
      const boden = HG.stimmungen[id].boden;
      const v = ctx.createLinearGradient(0, C.hoehe - 6, 0, C.hoehe + 50);
      v.addColorStop(0, boden.replace(/[\d.]+\)$/, '0)'));
      v.addColorStop(1, boden);
      ctx.fillStyle = v;
      ctx.fillRect(B.x0, C.hoehe - 6, B.x1 - B.x0, B.y1 - C.hoehe + 6);
    }
    return true;
  }

  /* ---------- Endlos: 5 Abschnitte übereinander ----------
     Wird in Fenster-Koordinaten gezeichnet (0 = oberer Rand des 480er-Bildes).
     B = Bereich des Fensters, gestiegen = so viele Spielfeld-Pixel ist die
     Kamera seit 0 m nach oben gefahren. Unten am Start sieht man den Anfang
     von Abschnitt 1. Die hintere Ebene braucht für einen Abschnitt genau
     endlosAbschnittMeter, die anderen sind schneller. Über Abschnitt 5 wird
     Abschnitt 5 immer wieder wiederholt. */
  function zeichneEndlos(ctx, B, gestiegen) {
    const liste = holeSatz('endlos');
    if (!liste || !bereit(liste)) return false;
    const w = HG.mindestBreite, h = w * HG.seitenVerhaeltnis;
    const scroll = {
      hinten: h / (HG.endlosAbschnittMeter * C.endlos.proMeter),
      mitte: HG.endlosScroll.mitte,
      vorne: HG.endlosScroll.vorne,
    };
    const letzter = liste.length - 1;
    EBENEN.forEach(function (eb) {
      const fuss = B.y1 + gestiegen * scroll[eb];    // hier liegt die Unterkante von Abschnitt 1
      const von = Math.max(0, Math.floor((fuss - B.y1) / h));
      const bis = Math.floor((fuss - B.y0) / h);
      for (let n = von; n <= bis; n++) {
        const e = liste[Math.min(n, letzter)][eb];
        if (e.fertig) kachelReihe(ctx, e.bild, B.x0, B.x1, fuss - (n + 1) * h, w, h, false);
      }
    });
    return true;
  }

  // Nach dem Start alle Bilder im Hintergrund laden (zusammen nur ca. 300 KB),
  // damit sie schon da sind, wenn ein Modus beginnt
  window.addEventListener('load', function () {
    setTimeout(function () { Object.keys(HG.stimmungen).forEach(holeSatz); }, 300);
  });

  Spiel.hintergruende = {
    bildschirm: zeichneBildschirm,   // (ctx, id, B, kamY) -> true, wenn gemalt
    endlos: zeichneEndlos,           // (ctx, B, gestiegen) -> true, wenn gemalt
  };
})();
