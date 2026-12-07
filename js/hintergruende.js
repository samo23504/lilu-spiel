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

  /* ---------- Beruhigen: jedes Bild wird nach dem Laden EINMAL bearbeitet ----------
     (dunkler, weniger Farbe, weichgezeichnet – Werte in config.js) und als
     unsichtbares Canvas gespeichert. Beim Spielen wird nur noch kopiert. */

  // Kann dieser Browser Canvas-Filter? (ältere Safari nicht -> nur abdunkeln, kein Weichzeichnen)
  const FILTER_OK = (function () {
    const k = document.createElement('canvas').getContext('2d');
    if (!k || !('filter' in k)) return false;
    k.filter = 'blur(1px)';
    return k.filter === 'blur(1px)';
  })();

  function leinwand(b, h) {
    const c = document.createElement('canvas');
    c.width = b; c.height = h;
    return c;
  }

  // Zeichnet bild mit Filter auf k. Beim Weichzeichnen wird das Bild etwas größer
  // gemalt, damit am Rand kein durchsichtiger/dunkler Saum entsteht.
  function maleGefiltert(k, bild, filter, b, h) {
    const m = /blur\(([\d.]+)px\)/.exec(filter || '');
    const rand = m ? Math.ceil(parseFloat(m[1]) * 3) : 0;
    if (FILTER_OK) {
      k.filter = filter || 'none';
      k.drawImage(bild, -rand, -rand, b + 2 * rand, h + 2 * rand);
      k.filter = 'none';
    } else {
      k.drawImage(bild, 0, 0, b, h);
      // Ersatz ohne Filter: nur so viel abdunkeln, wie "brightness" verlangt
      const hell = /brightness\(([\d.]+)\)/.exec(filter || '');
      if (hell) {
        k.globalCompositeOperation = 'source-atop';
        k.fillStyle = 'rgba(0, 0, 0, ' + (1 - parseFloat(hell[1])).toFixed(2) + ')';
        k.fillRect(0, 0, b, h);
        k.globalCompositeOperation = 'source-over';
      }
    }
  }

  function beruhige(bild, E) {
    const b = bild.naturalWidth || bild.width, h = bild.naturalHeight || bild.height;
    const c = leinwand(b, h), k = c.getContext('2d');
    maleGefiltert(k, bild, E.filter, b, h);
    if (E.toenung) {                       // Farbe darüber (nur wo schon etwas ist)
      k.globalCompositeOperation = 'source-atop';
      k.fillStyle = E.toenung;
      k.fillRect(0, 0, b, h);
      k.globalCompositeOperation = 'source-over';
    }
    if (E.leuchten) {
      // Unterer Teil (Lava, Vulkane) heller aus dem Original, nach oben weich ausgeblendet
      const t = leinwand(b, h), tk = t.getContext('2d');
      maleGefiltert(tk, bild, E.leuchtFilter, b, h);
      const v = tk.createLinearGradient(0, h * (E.leuchten - 0.08), 0, h * (E.leuchten + 0.1));
      v.addColorStop(0, 'rgba(0, 0, 0, 0)');
      v.addColorStop(1, 'rgba(0, 0, 0, 1)');
      tk.globalCompositeOperation = 'destination-in';
      tk.fillStyle = v;
      tk.fillRect(0, 0, b, h);
      k.drawImage(t, 0, 0);
    }
    return c;
  }

  // Gemalter Himmel statt hinterem Bild (Mittel: kühler Abendhimmel ohne Inseln)
  function maleHimmel(farben) {
    const b = 270, h = Math.round(b * HG.seitenVerhaeltnis);
    const c = leinwand(b, h), k = c.getContext('2d');
    const v = k.createLinearGradient(0, 0, 0, h);
    farben.forEach(function (f) { v.addColorStop(f[0], f[1]); });
    k.fillStyle = v;
    k.fillRect(0, 0, b, h);
    // Sanftes Pfirsich-Leuchten nur am Horizont
    const s = k.createRadialGradient(b * 0.3, h * 1.02, 4, b * 0.3, h * 1.02, h * 0.28);
    s.addColorStop(0, 'rgba(255, 205, 170, 0.45)');
    s.addColorStop(1, 'rgba(255, 205, 170, 0)');
    k.fillStyle = s;
    k.fillRect(0, 0, b, h);
    return c;
  }

  // Geladene Bilder: name -> { bild (fertig bearbeitet), alpha, fertig, fehler }
  const bilder = {};

  function lade(name, E) {
    if (bilder[name]) return bilder[name];
    const e = { bild: null, alpha: (E && E.alpha) || 1, fertig: false, fehler: false };
    bilder[name] = e;
    const img = new Image();
    img.onload = function () {
      // decode(): schon jetzt entpacken, dann einmal beruhigen
      const weiter = function () {
        try { e.bild = E ? beruhige(img, E) : img; } catch (f) { e.bild = img; }
        e.fertig = true;
      };
      if (img.decode) img.decode().then(weiter, weiter); else weiter();
    };
    img.onerror = function () { e.fehler = true; };
    img.src = HG.ordner + name + '.webp?v=' + Spiel.VERSION;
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
      EBENEN.forEach(function (eb) {
        if (eb === 'hinten' && S.himmel) a[eb] = { bild: maleHimmel(S.himmel), alpha: 1, fertig: true };
        else a[eb] = lade(vor + eb, S[eb]);
      });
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
  function kachelReihe(ctx, e, x0, x1, y, w, h, spiegelY) {
    const bild = e.bild;
    const alt = ctx.globalAlpha;
    ctx.globalAlpha = alt * e.alpha;
    kacheln(ctx, bild, x0, x1, y, w, h, spiegelY);
    ctx.globalAlpha = alt;
  }

  /* Die Kachelkanten werden auf ganze Bildschirm-Pixel gerundet: so stoßen zwei
     Kacheln genau aneinander – keine haarfeine Lücke und keine Überlappung
     (die wäre bei halbdurchsichtigen Wolken als dunkle Linie zu sehen). */
  function kacheln(ctx, bild, x0, x1, y, w, h, spiegelY) {
    const start = C.breite / 2 - w / 2;
    const von = Math.floor((x0 - start) / w), bis = Math.floor((x1 - start) / w);
    const T = ctx.getTransform();
    const px = function (x) { return Math.round(T.a * x + T.e); };
    const oben = Math.round(T.d * y + T.f), unten = Math.round(T.d * (y + h) + T.f);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let k = von; k <= bis; k++) {
      const l = px(start + k * w), r = px(start + (k + 1) * w);
      const spiegelX = (k % 2 + 2) % 2 === 1;
      if (!spiegelX && !spiegelY) { ctx.drawImage(bild, l, oben, r - l, unten - oben); continue; }
      ctx.save();
      ctx.translate(spiegelX ? r : l, spiegelY ? unten : oben);
      ctx.scale(spiegelX ? -1 : 1, spiegelY ? -1 : 1);
      ctx.drawImage(bild, 0, 0, r - l, unten - oben);
      ctx.restore();
    }
    ctx.restore();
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
      kachelReihe(ctx, e, B.x0, B.x1, unten - h, w, h, false);
      if (eb === 'hinten' && B.y1 > unten) kachelReihe(ctx, e, B.x0, B.x1, unten, w, h, true);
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
        if (e.fertig) kachelReihe(ctx, e, B.x0, B.x1, fuss - (n + 1) * h, w, h, false);
      }
    });
    return true;
  }

  /* ---------- Menü: nur der Mittel-Himmel, stark weichgezeichnet und dunkel ----------
     Wird einmal zu einem kleinen Bild zusammengesetzt, sobald Mittel geladen ist. */
  let menueBild = null;
  function baueMenueBild() {
    const liste = holeSatz('mittel');
    for (const eb of EBENEN) if (!liste[0][eb].fertig && !liste[0][eb].fehler) return null;
    const b = 270, h = Math.round(b * HG.seitenVerhaeltnis);
    const roh = leinwand(b, h), rk = roh.getContext('2d');
    EBENEN.forEach(function (eb) {
      const e = liste[0][eb];
      if (!e.fertig) return;
      rk.globalAlpha = e.alpha;
      rk.drawImage(e.bild, 0, 0, b, h);
    });
    const c = leinwand(b, h), k = c.getContext('2d');
    maleGefiltert(k, roh, HG.menue.filter, b, h);
    k.fillStyle = HG.menue.abdunkeln;
    k.fillRect(0, 0, b, h);
    return c;
  }

  /** Hintergrund hinter den Menüs (füllt B ganz, ohne Verzerrung). false = noch nicht da. */
  function zeichneMenue(ctx, B) {
    if (!menueBild) menueBild = baueMenueBild();
    if (!menueBild) return false;
    const h = Math.max(B.y1 - B.y0, HG.mindestBreite * HG.seitenVerhaeltnis);
    kacheln(ctx, menueBild, B.x0, B.x1, B.y1 - h, h / HG.seitenVerhaeltnis, h, false);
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
    menue: zeichneMenue,             // (ctx, B) -> true, wenn gemalt
  };
})();
