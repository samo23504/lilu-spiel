/* =========================================================
   koop-logik.js – Die REINE Spiellogik für "Zu zweit".

   Kein Zeichnen, kein Sound, keine Tasten, kein Speichern:
     Spiel.Koop.neu(stufe, punkte, leben, farben, accessoires) -> neuer Zustand
     Spiel.Koop.schritt(zustand, [eingabe1, eingabe2], dt)
   Der Zustand besteht nur aus Zahlen, Texten, true/false und
   Arrays/Objekten davon. Man kann ihn also jederzeit mit
   JSON.stringify verschicken und auf einem anderen Gerät mit
   JSON.parse weiterrechnen oder zeichnen (später: Online-Spiel).

   Was passiert ist (Sprung, Treffer, Eis, ...), meldet die Logik
   in zustand.ereignisse – koop-spiel.js spielt dazu die Sounds
   und speichert den Spielstand.

   Zustände (zustand.zustand):
     'spielen'   normales Spiel (am Anfang mit Einblendtext)
     'getroffen' Zeit abgelaufen: Animation, danach Stufe von vorn
     'geschafft' einer hat das Sternenlicht erreicht
     'gewonnen'  letzte Stufe geschafft
     'gameover'  beide haben keine Herzen mehr

   Herzen: JEDER Spieler hat eigene (z.leben = [Lilu, Blubb]).
   Bei 0 Herzen wird er zur Geister-Blase (sp.geist), die dem anderen
   hinterherschwebt – berührt der andere sie, ist er wieder da.
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const K = C.koop;
  const F = Spiel.physik;

  /* ---------- Level: kommt aus dem Layout-Namen (steht nicht im Zustand) ---------- */
  const levelSpeicher = {};
  function levelVon(z) {
    if (!z || !z.layout) return null;    // noch kein Zustand (z. B. online, bevor der erste ankommt)
    if (!levelSpeicher[z.layout]) levelSpeicher[z.layout] = Spiel.baueLevel(z.layout);
    return levelSpeicher[z.layout];
  }

  /* ---------- Figuren ---------- */

  /** Startplatz von Spieler nr: Lilu am Levelstart, Blubb ein Stück daneben (zur Mitte hin). */
  function startPlatz(level, nr) {
    const s = level.start;
    if (nr === 0) return s;
    const richtung = s.x < C.breite / 2 ? 1 : -1;
    return { x: s.x + richtung * K.startAbstand * nr, traeger: s.traeger };
  }

  function neueFigur(level, nr) {
    const sp = F.spielerNeu(level, startPlatz(level, nr));
    sp.nr = nr;
    sp.traegt = -1;        // id des getragenen Gegenstands (-1 = Hände frei)
    sp.getroffen = 0;      // > 0: Treffer-Animation läuft (Figur ist kurz aus dem Spiel)
    sp.benommen = 0;       // > 0: Stufe 3 – beim Rühren getroffen, kann sich kurz nicht rühren
    sp.blaster = false;    // Stufe 3 – hat gerade den Seifenblasen-Blaster
    sp.blasterPause = 0;   // Zeit bis zum nächsten Schuss
    return sp;
  }

  function istAktiv(sp) { return sp.getroffen <= 0 && !sp.geist; }

  /** Herzen als Liste [Lilu, Blubb]. Alte Spielstände hatten EINE Zahl -> jeder bekommt so viele. */
  function lebenListe(leben) {
    const liste = Array.isArray(leben) ? leben : [leben, leben];
    return [0, 1].map(function (i) { return Math.max(0, Math.floor(Number(liste[i]) || 0)); });
  }
  function alleTot(z) { return z.leben.every(function (l) { return l <= 0; }); }

  /** Macht aus Figur sp eine Geister-Blase (0 Herzen) an ihrer jetzigen Stelle. */
  function werdeGeist(sp) {
    sp.geist = true;
    sp.geistZeit = 0;      // wie lange schon Geister-Blase (erst nach geist.sperre rettbar)
    sp.getroffen = 0;
    sp.benommen = 0;
    sp.zustand = 'luft';
    sp.vx = 0; sp.vy = 0;
    sp.leiter = -1;
    sp.schutz = 0;
    sp.sternZeit = 0;
    sp.blaster = false;
  }

  /* ---------- Neuer Zustand ---------- */

  Spiel.Koop = {};

  // farben = Farb-Namen der Figuren, z. B. ['rosa', 'blau'] (fehlt -> Standard)
  Spiel.Koop.neu = function (stufeIndex, punkte, leben, farben, accessoires) {
    const stufe = K.stufen[stufeIndex];
    const z = {
      stufeIndex: stufeIndex,
      layout: stufe.layout,
      zustand: 'spielen',
      punkte: punkte,
      punkteBeiStufenstart: punkte,
      leben: lebenListe(leben),    // Herzen PRO Spieler: [Lilu, Blubb]
      zeit: 0,                     // Spielzeit in dieser Stufe (ohne Einblendtext)
      zeitRest: C.zeitLimit,       // Countdown
      animZeit: 0,                 // läuft immer (Blinken, Wackeln)
      // Erklärung der Stufe (erklaerung.js): verschwindet nie von selbst, beide müssen "Verstanden!" drücken
      einblendung: Spiel.koopErklaerung.neu(stufe.name + ': ' + stufe.titel, stufe.schritte, stufe.text),
      erklaert: -1,                // diese Stufe wurde schon erklärt (bei einem Neustart der Stufe nicht nochmal)
      ziel: stufe.ziel,            // was das Sternenlicht öffnet: 'hebel' oder 'eis'
      dunkel: !!stufe.dunkel,      // Stufe 2: dunkel, Licht nur von der Laterne (nur fürs Zeichnen)
      grummelPause: 0,             // Stufe 2: Wartezeit bis zum nächsten Grummeln
      hebel: [],                   // Stufe 1: {x, y, traeger, umgelegt}
      hebelUhr: 0,                 // > 0: so viele Sekunden bleiben für den zweiten Hebel
      hebelFertig: false,          // beide eingerastet
      topf: null,                  // Stufe 3: {x, y, traeger, nudeln, stab, fortschritt, ruehrer, begonnen, fertig, blubbern}
      blasen: [],                  // Stufe 3: Seifenblasen {x, y, vx, vy, alter}
      spieler: [],
      farben: Spiel.farbwahl.bereinige(farben, K.spieler.length),   // gehört zum Zustand -> online später für alle gleich
      accessoires: [0, 1].map(function (i) { return (accessoires && accessoires[i]) || null; }),   // z. B. ['krone', null]
      wolken: [],
      naechsteId: 1,               // eindeutige Nummern für Wolken und Gegenstände
      boss: null,
      eis: null,                   // die EINE sichtbare Eiswaffel {x, y, traeger, alter} oder null
      eisZahl: 0,
      zielFrei: false,
      hinweisZeit: 0,
      gegenstaende: [],            // {id, art, x, y, vy, liegt, halter}
      blitze: [],                  // Stufe 4: {x, warn, aktiv} – erst Vorwarnung, dann Einschlag
      wuerfe: [],                  // Stufe 4: fliegende Eiswaffeln {x, y, vy, alter}
      eisUhr: 0,                   // Stufe 4: Zeit bis zur nächsten Eiswaffel
      texte: [],                   // schwebende Texte ("+100")
      effekte: [],                 // kleine Ringe und Glitzer
      zeitUmTimer: 0,
      letzterBonus: 0,
      letzteRestzeit: 0,
      ereignisse: [{ typ: 'stufeBeginnt' }],
    };
    const level = levelVon(z);
    for (let nr = 0; nr < K.spieler.length; nr++) {
      const sp = neueFigur(level, nr);
      if (z.leben[nr] <= 0) { werdeGeist(sp); sp.y -= 14; }   // ohne Herzen: startet als Geister-Blase
      z.spieler.push(sp);
    }
    if (stufe.ziel === 'boss') {
      z.boss = grafNeu(stufe);
      z.eisUhr = K.boss.eis.ersteNach;
    } else z.boss = F.bossNeu(level, stufe);
    (stufe.gegenstaende || []).forEach(function (g) {
      const t = level.traeger[g.traeger];
      z.gegenstaende.push({ id: z.naechsteId++, art: g.art, x: g.x, y: Spiel.traegerY(t, g.x), vy: 0, liegt: true, halter: -1 });
    });
    (stufe.hebel || []).forEach(function (h) {
      z.hebel.push({ x: h.x, y: Spiel.traegerY(level.traeger[h.traeger], h.x), traeger: h.traeger, umgelegt: false });
    });
    if (stufe.topf) {
      const t = stufe.topf;
      z.topf = { x: t.x, y: Spiel.traegerY(level.traeger[t.traeger], t.x), traeger: t.traeger,
                 nudeln: 0, stab: false, fortschritt: 0, ruehrer: -1, begonnen: false, fertig: false, blubbern: 0 };
    }
    z.eis = z.ziel === 'eis' ? neueEiswaffel(z, level) : null;
    return z;
  };

  Spiel.Koop.level = levelVon;

  /* ---------- Ein Schritt ---------- */

  Spiel.Koop.schritt = function (z, eingaben, dt) {
    const level = levelVon(z);
    const stufe = K.stufen[z.stufeIndex];
    z.animZeit += dt;
    aktualisiereTexte(z, dt);

    // Erklärung: Spiel steht still. Springen/Aktion = nächster Schritt, am Ende bestätigen BEIDE
    if (z.einblendung) {
      const e = z.einblendung;
      e.alter += dt;
      let fertig = false;
      eingaben.forEach(function (ein, nr) {
        if (ein && (ein.springen || ein.aktion) && Spiel.koopErklaerung.druecke(e, nr)) fertig = true;
      });
      if (fertig) { z.einblendung = null; z.erklaert = z.stufeIndex; }
      return;
    }

    if (z.zustand === 'getroffen') {
      // Zeit abgelaufen: Animation, dann Stufe von vorn (oder Game Over)
      z.zeitUmTimer -= dt;
      if (z.zeitUmTimer <= 0) {
        if (alleTot(z)) gameOver(z);
        else {
          const erklaert = z.erklaert;
          Object.assign(z, Spiel.Koop.neu(z.stufeIndex, z.punkteBeiStufenstart, z.leben, z.farben, z.accessoires));
          if (erklaert === z.stufeIndex) { z.einblendung = null; z.erklaert = erklaert; }   // schon erklärt
        }
      }
      return;
    }
    if (z.zustand !== 'spielen') return;

    z.zeit += dt;
    z.hinweisZeit = Math.max(0, z.hinweisZeit - dt);

    // Figuren bewegen
    z.spieler.forEach(function (sp, nr) {
      const ein = eingaben[nr];
      if (sp.geist) { schwebeGeist(z, sp, nr, dt, ein); return; }
      if (!istAktiv(sp)) {
        sp.getroffen -= dt;
        if (sp.getroffen <= 0) neustartNachTreffer(z, level, nr);
        return;
      }
      sp.blasterPause = Math.max(0, sp.blasterPause - dt);
      // Benommen oder am Rühren: steht still (nur die Schutzzeit läuft weiter)
      if (sp.benommen > 0) {
        // fällt weiter (z. B. im Sprung getroffen), kann sich aber nicht bewegen
        sp.benommen = Math.max(0, sp.benommen - dt);
        sp.puffer = 0;
        F.spielerSchritt(sp, {}, level, dt);
        return;
      }
      if (z.topf && z.topf.ruehrer === nr) {
        sp.schutz = Math.max(0, sp.schutz - dt);
        sp.vx = 0;
        ruehre(z, level, sp, ein, dt);
        return;
      }
      if (ein.springen) F.sprungWunsch(sp);
      if (F.spielerSchritt(sp, ein, level, dt)) melde(z, 'sprung', nr);
      if (ein.aktion) aktion(z, level, sp, ein);
    });

    // Graf Gewitter und seine Wolken (Stufe 4: eigener Bosskampf)
    const neu = z.ziel === 'boss' ? bossKampf(z, level, dt)
      : F.bossSchritt(z.boss, stufe, level, dt, z.wolken.length, z.naechsteId);
    if (neu && z.ziel !== 'boss') {
      z.wolken.push(neu); z.naechsteId += 1;
      // Stufe 3: Während gerührt wird, zielt er im hohen Bogen auf den Topf
      const topf = z.topf;
      if (topf && topf.begonnen && !topf.fertig) {
        const T = K.topf;
        const ruehrer = topf.ruehrer >= 0 ? z.spieler[topf.ruehrer] : null;
        F.wolkeImBogen(neu, ruehrer ? ruehrer.x : topf.x, topf.y - neu.r - 2, topf.traeger, T.bogenZeit, T.bogenSchwerkraft);
        z.boss.timer = Spiel.zufall(T.wurfAbstand[0], T.wurfAbstand[1]);
        z.boss.doppelFolgt = false;
      }
    }
    aktualisiereBlasen(z, dt);
    if (z.topf) z.spieler.forEach(function (sp) {
      sp.blaster = z.topf.begonnen && !z.topf.fertig && z.topf.ruehrer !== sp.nr && istAktiv(sp);
    });
    z.wolken.forEach(function (w) { F.wolkeSchritt(w, level, dt); });
    z.wolken = z.wolken.filter(function (w) { return w.zustand !== 'weg'; });

    aktualisiereGegenstaende(z, level, dt);
    aktualisiereHebelUhr(z, dt);
    pruefeEis(z, level, dt);
    pruefeSprungPunkte(z);
    pruefeTreffer(z, level);
    if (z.dunkel) pruefeGrummeln(z, dt);
    if (z.zustand === 'spielen') pruefeZiel(z, level);

    // Countdown (steht still, während Graf Gewitter zerplatzt)
    if (z.zustand === 'spielen' && !(z.boss.platzt > 0)) {
      z.zeitRest = Math.max(0, z.zeitRest - dt);
      if (z.zeitRest <= 0) zeitUm(z);
    }
  };

  function melde(z, typ, spieler) { z.ereignisse.push(spieler === undefined ? { typ: typ } : { typ: typ, spieler: spieler }); }

  /* ---------- Stufe 2: Grummeln ----------
     Im Dunkeln sieht man Wolken nur im Laternenlicht. Kleine Hilfe:
     Kommt eine Wolke einer Figur nahe, wird EINMAL "grummeln" gemeldet
     (erst wieder, wenn sie sich entfernt hat), höchstens alle grummelPause Sekunden. */
  function pruefeGrummeln(z, dt) {
    const D = K.dunkel;
    z.grummelPause = Math.max(0, z.grummelPause - dt);
    z.wolken.forEach(function (w) {
      let naechster = Infinity, wer = -1;
      z.spieler.forEach(function (sp) {
        if (!istAktiv(sp)) return;
        const d = Math.hypot(w.x - sp.x, w.y - (sp.y - 10));
        if (d < naechster) { naechster = d; wer = sp.nr; }
      });
      if (naechster > D.grummelAbstand * 1.4) w.grummelte = false;   // weit weg: darf später wieder grummeln
      else if (naechster < D.grummelAbstand && !w.grummelte && z.grummelPause <= 0) {
        w.grummelte = true;
        z.grummelPause = D.grummelPause;
        melde(z, 'grummeln', wer);
      }
    });
  }

  /* ---------- Stufe 1: Die zwei Hebel ----------
     Der erste umgelegte Hebel startet eine Uhr (CONFIG.koop.hebel.fenster).
     Wird der zweite rechtzeitig umgelegt, rasten beide ein und das
     Sternenlicht öffnet sich. Sonst springen beide zurück. */
  function hebelInReichweite(z, sp) {
    if (sp.zustand !== 'boden' || z.hebelFertig) return null;
    for (const h of z.hebel) {
      if (!h.umgelegt && h.traeger === sp.traeger && Math.abs(h.x - sp.x) <= K.hebel.abstand) return h;
    }
    return null;
  }

  function legeHebelUm(z, level, sp, h) {
    h.umgelegt = true;
    melde(z, 'hebel', sp.nr);
    if (z.hebel.every(function (x) { return x.umgelegt; })) {
      z.hebelFertig = true;
      z.hebelUhr = 0;
      z.hebel.forEach(function (x) { z.effekte.push({ x: x.x, y: x.y - 10, t: 0, gross: true }); });
      melde(z, 'hebelEingerastet');
      schalteZielFrei(z, level, K.hebel.bonusStart, K.hebel.bonusProSekunde, 'Hebel-Bonus');
    } else if (z.hebelUhr <= 0) {
      z.hebelUhr = K.hebel.fenster;
      zeigeText(z, 'Schnell, der andere Hebel!', h.x, h.y - 34);
    }
  }

  function aktualisiereHebelUhr(z, dt) {
    if (z.hebelUhr <= 0 || z.hebelFertig) return;
    const vorher = Math.ceil(z.hebelUhr);
    z.hebelUhr = Math.max(0, z.hebelUhr - dt);
    if (Math.ceil(z.hebelUhr) < vorher && z.hebelUhr > 0) melde(z, 'hebelTick');
    if (z.hebelUhr <= 0) {
      // Zu langsam: alle Hebel schnappen zurück
      z.hebel.forEach(function (h) {
        if (h.umgelegt) zeigeText(z, 'Zu langsam!', h.x, h.y - 34);
        h.umgelegt = false;
      });
      melde(z, 'hebelZurueck');
    }
  }

  /* ---------- Stufe 3: Der Zaubertopf ----------
     1) Sternennudeln und Rührstab zum Topf bringen (Aktion neben dem Topf)
     2) Aktion neben dem Topf drücken und GEDRÜCKT HALTEN = rühren
        (steht still, Fortschrittsbalken bis CONFIG.koop.topf.ruehrDauer)
     3) Sobald gerührt wird: wer nicht rührt, hat den Seifenblasen-Blaster,
        und Graf Gewitter wirft im Bogen auf den Topf
     4) Rührender getroffen: KEIN Leben weg, aber Fortschritt zurück + kurz benommen
     5) Fertig: Sternensuppe leuchtet, Sternenlicht öffnet sich */
  function amTopf(z, sp) {
    const t = z.topf;
    return t && sp.zustand === 'boden' && sp.traeger === t.traeger && Math.abs(sp.x - t.x) <= K.topf.reichweite;
  }

  function topfBereit(t) { return t.nudeln >= K.topf.nudeln && t.stab; }

  /** Aktion am Topf. Gibt true zurück, wenn die Aktion "verbraucht" wurde. */
  function topfAktion(z, level, sp) {
    const t = z.topf;
    if (!t || t.fertig || !amTopf(z, sp)) return false;
    if (sp.traegt >= 0) {
      const g = gegenstand(z, sp.traegt);
      if ((g.art === 'nudel' && t.nudeln < K.topf.nudeln) || (g.art === 'ruehrstab' && !t.stab)) {
        z.gegenstaende = z.gegenstaende.filter(function (x) { return x !== g; });
        sp.traegt = -1;
        if (g.art === 'nudel') { t.nudeln += 1; melde(z, 'platsch', sp.nr); }
        else { t.stab = true; melde(z, 'stabEingesetzt', sp.nr); }
        z.effekte.push({ x: t.x, y: t.y - 22, t: 0, glitzer: true });
        if (topfBereit(t)) zeigeText(z, 'Jetzt rühren!', t.x, t.y - 44);
        return true;
      }
      return false;
    }
    if (!topfBereit(t)) {
      if (z.hinweisZeit <= 0) {
        const fehlt = K.topf.nudeln - t.nudeln;
        zeigeText(z, fehlt > 0 ? 'Noch ' + fehlt + (fehlt === 1 ? ' Nudel' : ' Nudeln') + ' holen!' : 'Der Rührstab fehlt!', t.x, t.y - 44);
        z.hinweisZeit = 1.5;
      }
      return false;
    }
    if (t.ruehrer >= 0) return false;
    t.ruehrer = sp.nr;
    t.begonnen = true;
    sp.blick = Math.sign(t.x - sp.x) || 1;
    sp.vx = 0;
    melde(z, 'ruehrenStart', sp.nr);
    return true;
  }

  /** Ein Schritt Rühren – nur solange die Aktionstaste gehalten wird. */
  function ruehre(z, level, sp, ein, dt) {
    const t = z.topf, T = K.topf;
    if (!ein.aktionHalten) { t.ruehrer = -1; return; }
    t.fortschritt = Math.min(1, t.fortschritt + dt / T.ruehrDauer);
    sp.laufZeit += dt;
    t.blubbern -= dt;
    if (t.blubbern <= 0) { t.blubbern = T.blubberAbstand; melde(z, 'ruehren', sp.nr); }
    if (t.fortschritt >= 1) {
      t.fertig = true;
      t.ruehrer = -1;
      z.blasen = [];
      z.effekte.push({ x: t.x, y: t.y - 20, t: 0, gross: true });
      melde(z, 'suppeFertig');
      zeigeText(z, 'Sternensuppe!', t.x, t.y - 50);
      schalteZielFrei(z, level, T.bonusStart, T.bonusProSekunde, 'Suppen-Bonus');
    }
  }

  /** Rührender wurde getroffen: kein Leben weg, aber Fortschritt zurück und kurz benommen. */
  function ruehrerGetroffen(z, sp, wolke) {
    const t = z.topf, T = K.topf;
    t.fortschritt = Math.max(0, t.fortschritt - T.rueckfall);
    t.ruehrer = -1;
    sp.benommen = T.benommen;
    sp.schutz = T.benommen + 0.6;            // nicht gleich noch einmal getroffen werden
    if (wolke) { wolke.zustand = 'weg'; z.effekte.push({ x: wolke.x, y: wolke.y, t: 0 }); }
    zeigeText(z, '-' + Math.round(T.rueckfall * 100) + ' %', sp.x, sp.y - 34, sp.nr);
    melde(z, 'ruehrerGetroffen', sp.nr);
  }

  /** Seifenblase abschießen: seitlich in Blickrichtung, mit "hoch" nach oben. */
  function schiesse(z, sp, ein) {
    if (sp.blasterPause > 0) return;
    const B = K.topf.blase;
    const hoch = ein && ein.hoch;
    z.blasen.push({
      x: sp.x + sp.blick * 9, y: sp.y - 11,
      vx: hoch ? sp.blick * 25 : sp.blick * B.tempo,
      vy: hoch ? -B.hochTempo : -B.steigen,
      alter: 0,
      nr: sp.nr,                 // wer geschossen hat (für die Farbe der Punkte)
    });
    sp.blasterPause = B.pause;
    melde(z, 'blase', sp.nr);
  }

  function aktualisiereBlasen(z, dt) {
    if (!z.blasen.length) return;
    const B = K.topf.blase;
    z.blasen.forEach(function (b) {
      b.alter += dt;
      b.vx *= Math.pow(0.6, dt);                         // werden seitlich langsamer ...
      b.vy += (-B.steigen - b.vy) * Math.min(1, dt * 1.2); // ... und steigen sanft
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Trifft die Blase eine Wolke, zerplatzen beide
      for (const w of z.wolken) {
        if (w.zustand === 'weg') continue;
        if (Math.hypot(w.x - b.x, w.y - b.y) < w.r + B.radius) {
          w.zustand = 'weg';
          b.alter = 99;
          z.effekte.push({ x: w.x, y: w.y, t: 0 });
          gibPunkte(z, K.topf.punkteBlase, w.x, w.y - 12, null, b.nr);
          melde(z, 'blasePlatzt');
          break;
        }
      }
    });
    z.wolken = z.wolken.filter(function (w) { return w.zustand !== 'weg'; });
    z.blasen = z.blasen.filter(function (b) {
      return b.alter < B.lebensdauer && b.y > -20 && b.x > -20 && b.x < C.breite + 20;
    });
  }

  /* ---------- Stufe 4: Bosskampf ----------
     Graf Gewitter schwebt oben hin und her und lässt Wolken fallen.
     Ab und zu ein Blitz: erst blinkt die Spalte (Vorwarnung), dann schlägt er ein.
     Auf den Plattformen erscheinen Eiswaffeln: aufheben, dann Aktion = nach oben werfen.
     Nach K.boss.phase2Ab Treffern wird er wütend (Phase 2: rot, schneller).
     Nach K.boss.treffer Treffern zerplatzt er – gewonnen! */
  function grafNeu(stufe) {
    const B = K.boss;
    return {
      x: C.breite / 2, y: B.hoehe, wurfX: C.breite / 2 + 1,   // wurfX = dorthin schaut er
      breite: 50, hoehe: 40,
      zeit: 0, timer: stufe.ersterWurf, ausholen: 0, doppelFolgt: false,
      richtung: 1,           // schwebt nach rechts (1) oder links (-1)
      treffer: 0,
      phase: 1,              // 2 = wütend
      blinken: 0,            // > 0: gerade getroffen
      platzt: 0,             // > 0: zerplatzt gerade (Sieg)
      blitzUhr: B.blitz.ersterNach,
    };
  }

  // Werte wie [Phase 1, Phase 2] aus der Konfiguration
  function phaseWert(b, liste) { return liste[b.phase - 1]; }
  function zufallAus(paar) { return Spiel.zufall(paar[0], paar[1]); }

  function bossKampf(z, level, dt) {
    const B = K.boss, b = z.boss;
    b.zeit += dt;
    b.blinken = Math.max(0, b.blinken - dt);
    aktualisiereWuerfe(z, dt);
    if (b.platzt > 0) {
      b.platzt -= dt;
      if (b.platzt <= 0) bossBesiegt(z);
      return null;
    }

    // Schweben (beim Ausholen bleibt er stehen und grollt)
    if (b.ausholen <= 0) {
      b.x += b.richtung * phaseWert(b, B.tempo) * dt;
      if (b.x < B.grenzen[0]) { b.x = B.grenzen[0]; b.richtung = 1; }
      if (b.x > B.grenzen[1]) { b.x = B.grenzen[1]; b.richtung = -1; }
    }
    // Er schaut zur nächsten Figur
    const aktive = z.spieler.filter(istAktiv);
    if (aktive.length) {
      const naechste = aktive.reduce(function (a, sp) { return Math.abs(sp.x - b.x) < Math.abs(a.x - b.x) ? sp : a; });
      b.wurfX = Math.abs(naechste.x - b.x) < 1 ? b.x + b.richtung : naechste.x;
    }

    // Wolken: ausholen, dann fällt die Wolke direkt unter ihm herab
    if (b.ausholen > 0) {
      b.ausholen -= dt;
      if (b.ausholen <= 0) {
        const w = F.wolkeNeu(level, 0, b.x, phaseWert(b, B.wolkenTempo), B.leiterChance,
                             Math.random() < phaseWert(b, B.sturmAnteil), z.naechsteId++);
        w.y = b.y + 4;
        w.zustand = 'fallen';
        w.vx = 0;
        w.vy = 30;
        z.wolken.push(w);
        b.timer = zufallAus(phaseWert(b, B.wurfAbstand));
      }
    } else {
      b.timer -= dt;
      if (b.timer <= 0) {
        if (z.wolken.length >= B.maxWolken) b.timer = 0.3;
        else b.ausholen = C.boss.ausholZeit;
      }
    }

    aktualisiereBlitze(z, dt);
    aktualisiereBossEis(z, level, dt);
    return null;
  }

  /** Blitze: zielen auf eine Figur (wütend: auf beide), erst Warnung, dann Einschlag. */
  function aktualisiereBlitze(z, dt) {
    const BL = K.boss.blitz, b = z.boss;
    b.blitzUhr -= dt;
    if (b.blitzUhr <= 0) {
      b.blitzUhr = zufallAus(phaseWert(b, BL.abstand));
      let ziele = z.spieler.filter(istAktiv);
      if (b.phase === 1 && ziele.length > 1) ziele = [ziele[Math.floor(Math.random() * ziele.length)]];
      ziele.forEach(function (sp) {
        const x = Spiel.begrenze(sp.x, BL.breite / 2, C.breite - BL.breite / 2);
        if (z.blitze.some(function (bl) { return Math.abs(bl.x - x) < BL.breite; })) return;
        z.blitze.push({ x: x, warn: phaseWert(b, BL.warnZeit), aktiv: 0 });
      });
      if (ziele.length) melde(z, 'blitzWarnung');
    }
    z.blitze.forEach(function (bl) {
      if (bl.warn > 0) {
        bl.warn -= dt;
        if (bl.warn <= 0) { bl.aktiv = BL.dauer; melde(z, 'blitz'); }
        return;
      }
      bl.aktiv -= dt;
      z.spieler.forEach(function (sp) {
        if (istAktiv(sp) && sp.schutz <= 0 && Math.abs(sp.x - bl.x) < BL.breite / 2) treffer(z, sp);
      });
    });
    z.blitze = z.blitze.filter(function (bl) { return bl.warn > 0 || bl.aktiv > 0; });
  }

  /** Regelmäßig eine neue Eiswaffel auf einer Plattform (höchstens K.boss.eis.max gleichzeitig). */
  function aktualisiereBossEis(z, level, dt) {
    const E = K.boss.eis;
    z.eisUhr -= dt;
    if (z.eisUhr > 0) return;
    z.eisUhr = zufallAus(E.abstand);
    const anzahl = z.gegenstaende.filter(function (g) { return g.art === 'eiswaffel'; }).length + z.wuerfe.length;
    if (anzahl >= E.max) return;
    for (let versuch = 0; versuch < 30; versuch++) {
      const nr = Math.floor(Math.random() * level.traeger.length);
      const t = level.traeger[nr];
      const x = Spiel.zufall(Math.min(t.x1, t.x2) + 14, Math.max(t.x1, t.x2) - 14);
      // nicht direkt neben einer Figur (sonst wäre es zu leicht) – außer es geht nicht anders
      const zuNah = z.spieler.some(function (sp) { return sp.traeger === nr && Math.abs(sp.x - x) < 30; });
      if (zuNah && versuch < 25) continue;
      const y = Spiel.traegerY(t, x);
      z.gegenstaende.push({ id: z.naechsteId++, art: 'eiswaffel', x: x, y: y, vy: 0, liegt: true, halter: -1 });
      z.effekte.push({ x: x, y: y - 9, t: 0, glitzer: true });
      melde(z, 'eisErscheint');
      return;
    }
  }

  /** Eiswaffel in der Hand + Aktion = nach oben werfen. */
  function wirfEiswaffel(z, sp) {
    if (z.ziel !== 'boss' || sp.traegt < 0) return false;
    const g = gegenstand(z, sp.traegt);
    if (!g || g.art !== 'eiswaffel') return false;
    z.gegenstaende = z.gegenstaende.filter(function (x) { return x !== g; });
    sp.traegt = -1;
    z.wuerfe.push({ x: sp.x + sp.blick * 4, y: sp.y - 22, vy: -K.boss.wurfTempo, alter: 0, nr: sp.nr });
    melde(z, 'eisWurf', sp.nr);
    return true;
  }

  function aktualisiereWuerfe(z, dt) {
    const B = K.boss, b = z.boss;
    z.wuerfe.forEach(function (w) {
      w.alter += dt;
      w.y += w.vy * dt;
      if (b.platzt > 0 || w.alter > 9) return;
      if (Math.hypot(w.x - b.x, w.y - (b.y - 19)) < B.trefferRadius) {
        w.alter = 99;
        bossGetroffen(z, w);
      }
    });
    z.wuerfe = z.wuerfe.filter(function (w) { return w.alter < 9 && w.y > -30; });
  }

  function bossGetroffen(z, w) {
    const B = K.boss, b = z.boss;
    b.treffer += 1;
    b.blinken = B.blinken;
    b.ausholen = 0;
    b.timer = Math.max(b.timer, 0.8);            // kurz aus dem Takt gebracht
    z.effekte.push({ x: w.x, y: w.y, t: 0, gross: true });
    gibPunkte(z, B.punkteTreffer, b.x, b.y - 50, null, w.nr);
    melde(z, 'bossTreffer');
    if (b.treffer >= B.treffer) {
      // Sieg: er zerplatzt, alle Wolken und Blitze verschwinden
      b.platzt = B.platzDauer;
      z.wolken.forEach(function (x) { z.effekte.push({ x: x.x, y: x.y, t: 0 }); });
      z.wolken = [];
      z.blitze = [];
      melde(z, 'bossZerplatzt');
      zeigeText(z, 'Graf Gewitter zerplatzt!', b.x, b.y + 34);
    } else if (b.treffer === B.phase2Ab) {
      b.phase = 2;
      b.blitzUhr = Math.min(b.blitzUhr, 2.5);
      melde(z, 'bossWuetend');
      zeigeText(z, 'Jetzt wird er wütend!', b.x, b.y + 34);
    }
  }

  /** Nach dem Zerplatzen: Punkte wie beim Erreichen des Sternenlichts + Sieg-Bonus. */
  function bossBesiegt(z) {
    const p = C.punkte;
    z.letzteRestzeit = Math.floor(z.zeitRest);
    z.letzterBonus = z.letzteRestzeit * p.restSekunde;
    gibPunkte(z, p.stufeGeschafft + z.letzterBonus + K.boss.siegBonus, C.breite / 2, 200);
    z.zielFrei = true;
    z.zustand = z.stufeIndex === K.stufen.length - 1 ? 'gewonnen' : 'geschafft';
    melde(z, z.zustand);
  }

  /* ---------- Tragen: aufheben, ablegen, übergeben ----------
     Aktionstaste: zuerst "benutzen" (Hebel), dann ...
     Aktionstaste mit Gegenstand in der Hand:
       der andere steht daneben und hat freie Hände -> übergeben
       sonst -> ablegen (fällt bis zur Plattform)
     Aktionstaste mit leeren Händen: nächsten liegenden Gegenstand aufheben.
     (Später kommt davor noch "benutzen": Hebel, Topf, werfen ...) */
  function gegenstand(z, id) {
    for (const g of z.gegenstaende) if (g.id === id) return g;
    return null;
  }

  function handPosition(sp) { return { x: sp.x + sp.blick * 8, y: sp.y - 6 }; }

  function aktion(z, level, sp, ein) {
    const T = K.tragen;
    const h = hebelInReichweite(z, sp);
    if (h) { legeHebelUm(z, level, sp, h); return; }
    if (topfAktion(z, level, sp)) return;
    if (wirfEiswaffel(z, sp)) return;
    if (sp.blaster && sp.traegt < 0) { schiesse(z, sp, ein); return; }
    if (sp.traegt >= 0) {
      const g = gegenstand(z, sp.traegt);
      const anderer = z.spieler[1 - sp.nr];
      if (anderer && istAktiv(anderer) && anderer.traegt < 0 &&
          Math.hypot(anderer.x - sp.x, anderer.y - sp.y) <= T.uebergabeAbstand) {
        g.halter = anderer.nr;
        anderer.traegt = g.id;
        sp.traegt = -1;
        melde(z, 'uebergabe', sp.nr);
      } else {
        lasseFallen(sp, g);
        melde(z, 'ablegen', sp.nr);
      }
      return;
    }
    let bester = null, besterAbstand = T.aufhebAbstand;
    for (const g of z.gegenstaende) {
      if (g.halter >= 0) continue;
      const abstand = Math.hypot(g.x - sp.x, (g.y - sp.y) * 0.7);
      if (abstand <= besterAbstand) { bester = g; besterAbstand = abstand; }
    }
    if (bester) {
      bester.halter = sp.nr;
      bester.liegt = false;
      bester.vy = 0;
      sp.traegt = bester.id;
      melde(z, 'aufheben', sp.nr);
    }
  }

  /** Gegenstand loslassen: fällt an Ort und Stelle bis zur nächsten Plattform. */
  function lasseFallen(sp, g) {
    sp.traegt = -1;
    g.halter = -1;
    g.liegt = false;
    g.vy = 0;
    g.x = Spiel.begrenze(sp.x, 8, C.breite - 8);
    g.y = sp.y - 1;                     // knapp über den Füßen -> landet auf der Plattform darunter
  }

  function aktualisiereGegenstaende(z, level, dt) {
    for (const g of z.gegenstaende) {
      if (g.halter >= 0) {
        // getragen: klebt an der Hand
        const h = handPosition(z.spieler[g.halter]);
        g.x = h.x; g.y = h.y;
        continue;
      }
      if (g.liegt) continue;
      // fällt
      g.vy += K.tragen.fallSchwerkraft * dt;
      const altY = g.y;
      g.y += g.vy * dt;
      const i = Spiel.findeLandung(level, g.x, altY, g.y);
      if (i >= 0) {
        g.y = Spiel.traegerY(level.traeger[i], g.x);
        g.vy = 0;
        g.liegt = true;
      } else if (g.y > C.hoehe) { g.y = C.hoehe - 20; g.vy = 0; g.liegt = true; }
    }
  }

  /* ---------- Eiswaffeln (wie im Einzelspiel: immer nur eine sichtbar) ---------- */

  function neueEiswaffel(z, level) {
    const e = C.eis;
    // mindestens 2 Ebenen von BEIDEN Figuren entfernt (wenn möglich)
    const ebenen = z.spieler.filter(istAktiv).map(function (sp) { return F.ebeneVon(sp, level); });
    let kandidaten = [];
    for (let abstand = e.mindestEbenen; abstand >= 0 && kandidaten.length === 0; abstand--) {
      kandidaten = [];
      level.traeger.forEach(function (t, i) {
        if (i === level.ziel.traeger) return;
        if (ebenen.every(function (eb) { return Math.abs(i - eb) >= abstand; })) kandidaten.push(i);
      });
    }
    if (kandidaten.length === 0) return null;

    let bester = null;
    for (let versuch = 0; versuch < 40; versuch++) {
      const nr = kandidaten[Math.floor(Math.random() * kandidaten.length)];
      const t = level.traeger[nr];
      const x = Spiel.zufall(Math.min(t.x1, t.x2) + e.randAbstand, Math.max(t.x1, t.x2) - e.randAbstand);
      const platz = { x: x, y: Spiel.traegerY(t, x) - 9, traeger: nr, alter: 0 };
      bester = bester || platz;
      if (nr === level.boss.traeger && Math.abs(x - z.boss.x) < e.abstandBoss) continue;
      if (z.wolken.some(function (w) { return w.traeger === nr && Math.abs(w.x - x) < e.abstandWolke; })) continue;
      bester = platz;
      break;
    }
    z.effekte.push({ x: bester.x, y: bester.y, t: 0, glitzer: true });
    melde(z, 'eisErscheint');
    return bester;
  }

  function pruefeEis(z, level, dt) {
    const e = z.eis;
    if (!e) return;
    e.alter += dt;
    const wer = z.spieler.find(function (sp) {
      return istAktiv(sp) && Spiel.kreisTrifftRechteck({ x: e.x, y: e.y, r: C.eis.radius }, F.spielerTrefferzone(sp));
    });
    if (!wer) return;
    z.eisZahl += 1;
    gibPunkte(z, C.punkte.eisWaffel, e.x, e.y - 12, null, wer.nr);
    melde(z, 'eis', wer.nr);
    if (z.eisZahl >= C.eis.anzahl) {
      z.eis = null;
      schalteZielFrei(z, level, C.punkte.eisBonusStart, C.punkte.eisBonusProSekunde, 'Eis-Bonus');
    } else z.eis = neueEiswaffel(z, level);
  }

  /** Sternenlicht öffnen; Bonus = start - Sekunden seit Stufenbeginn × proSekunde. */
  function schalteZielFrei(z, level, start, proSekunde, name) {
    z.zielFrei = true;
    const ziel = level.ziel;
    const zy = Spiel.traegerY(level.traeger[ziel.traeger], ziel.x) - 14;
    const bonus = Math.max(0, start - Math.floor(z.zeit) * proSekunde);
    if (bonus > 0) gibPunkte(z, bonus, ziel.x, zy - 22, name + ' +' + bonus);
    else zeigeText(z, 'Sternenlicht frei!', ziel.x, zy - 22);
    z.effekte.push({ x: ziel.x, y: zy, t: 0, gross: true });
    melde(z, 'zielFrei');
  }

  /* ---------- Punkte fürs Überspringen (pro Figur und Wolke einmal pro Sprung) ---------- */
  function pruefeSprungPunkte(z) {
    z.spieler.forEach(function (sp) {
      if (!istAktiv(sp) || sp.zustand !== 'luft') return;
      for (const w of z.wolken) {
        if (sp.sprungPunkte.indexOf(w.id) >= 0) continue;
        const darunter = w.y - w.r >= sp.y - 6 && w.y - sp.y < 45;
        if (darunter && Math.abs(w.x - sp.x) < 8) {
          sp.sprungPunkte.push(w.id);
          gibPunkte(z, C.punkte.wolkeUebersprungen, sp.x, sp.y - 26, null, sp.nr);
          melde(z, 'wolkeUebersprungen', sp.nr);
        }
      }
    });
  }

  /* ---------- Treffer ----------
     Nur die getroffene Figur dreht sich kurz und startet dann unten neu
     (mit Schutzzeit). Die andere spielt einfach weiter.
     Eigene Herzen: die getroffene Figur verliert 1; bei 0 wird sie zur
     Geister-Blase. Game Over erst, wenn beide 0 Herzen haben. */
  function pruefeTreffer(z, level) {
    if (z.boss.platzt > 0) return;      // Graf zerplatzt gerade: nichts kann mehr treffen
    z.spieler.forEach(function (sp) {
      if (!istAktiv(sp) || sp.schutz > 0) return;
      const zone = F.spielerTrefferzone(sp);
      const wolke = z.wolken.find(function (w) { return Spiel.kreisTrifftRechteck(F.wolkeTrefferkreis(w), zone); });
      // Stufe 3: Wer gerade rührt, verliert kein Leben – nur Fortschritt
      if (wolke && z.topf && z.topf.ruehrer === sp.nr) { ruehrerGetroffen(z, sp, wolke); return; }
      if (wolke || Spiel.rechteckTrifftRechteck(F.bossTrefferzone(z.boss), zone)) treffer(z, sp);
    });
  }

  function treffer(z, sp) {
    // Jeder hat eigene Herzen: nur die getroffene Figur verliert eins
    z.leben[sp.nr] = Math.max(0, z.leben[sp.nr] - 1);
    zeigeText(z, '-1 ♥', sp.x, sp.y - 44, sp.nr);
    // Laternen-Level: nicht unten neu starten, sondern an Ort und Stelle betäubt
    // (mit 0 Herzen wird man wie sonst nach der Treffer-Animation zur Geister-Blase)
    const betaeubt = z.dunkel && z.leben[sp.nr] > 0;
    if (betaeubt) {
      sp.benommen = K.dunkel.betaeubt;
      sp.schutz = K.dunkel.betaeubt + K.dunkel.schutzDanach;
      sp.vx = 0;                          // bleibt stehen (auf einer Leiter: hängt dort fest)
    } else sp.getroffen = K.trefferAnim;
    // Getragener Gegenstand: fällt an der Stelle zu Boden – oder ist weg (siehe CONFIG.koop.gegenstaende)
    if (sp.traegt >= 0) {
      const g = gegenstand(z, sp.traegt);
      const regel = (K.gegenstaende[g.art] || {}).beiTreffer || 'fallen';
      if (regel === 'weg') {
        sp.traegt = -1;
        z.gegenstaende = z.gegenstaende.filter(function (x) { return x !== g; });
        z.effekte.push({ x: g.x, y: g.y, t: 0 });
        melde(z, 'gegenstandVerloren', sp.nr);
      } else {
        lasseFallen(sp, g);
        melde(z, 'gegenstandFaellt', sp.nr);
      }
    }
    melde(z, 'treffer', sp.nr);
    melde(z, 'lebenVerloren', sp.nr);
  }

  /** Nach der Treffer-Animation: unten neu starten – oder ohne Herzen zur Geister-Blase werden. */
  function neustartNachTreffer(z, level, nr) {
    const alt = z.spieler[nr];
    if (z.leben[nr] <= 0) {
      if (alleTot(z)) { gameOver(z); return; }
      werdeGeist(alt);
      alt.y -= 6;
      melde(z, 'geist', nr);
      zeigeText(z, 'Hilf mir!', alt.x, alt.y - 34, nr);
      return;
    }
    const sp = neueFigur(level, nr);
    sp.schutz = K.schutzNachTreffer;
    z.spieler[nr] = sp;
  }

  /* ---------- Geister-Blase ----------
     Schwebt langsam hinter dem anderen her (bis auf geist.abstand heran).
     Berührt der andere sie, ist die Figur mit geist.rettLeben Herzen zurück. */
  function schwebeGeist(z, sp, nr, dt, ein) {
    const G = K.geist;
    sp.geistZeit = (sp.geistZeit || 0) + dt;
    const selbst = Spiel.steuereGeist(sp, ein, G.steuerTempo, dt);   // mit Joystick/Tasten selbst schweben
    const retter = z.spieler[1 - nr];
    if (!retter || !istAktiv(retter)) return;
    const dx = retter.x - sp.x, dy = (retter.y - 4) - sp.y;
    const d = Math.hypot(dx, dy);
    if (d > G.abstand && !selbst) {
      const schritt = Math.min(d - G.abstand, G.tempo * dt);
      sp.x += dx / d * schritt;
      sp.y += dy / d * schritt;
    }
    if (dx !== 0) sp.blick = Math.sign(dx);
    if (sp.geistZeit >= G.sperre && Math.hypot(retter.x - sp.x, retter.y - sp.y) < G.rettAbstand + 10) rette(z, sp, retter, nr);
  }

  function rette(z, sp, retter, nr) {
    z.leben[nr] = Math.max(z.leben[nr], K.geist.rettLeben);
    sp.geist = false;
    sp.x = retter.x; sp.y = retter.y; sp.vx = 0; sp.vy = 0;
    sp.traeger = retter.traeger;
    sp.zustand = retter.zustand === 'boden' ? 'boden' : 'luft';
    sp.leiter = -1;
    sp.schutz = K.schutzNachTreffer;
    z.effekte.push({ x: sp.x, y: sp.y - 11, t: 0, glitzer: true });
    zeigeText(z, 'Gerettet! +' + K.geist.rettLeben + ' ♥', sp.x, sp.y - 34, nr);
    melde(z, 'gerettet', nr);
  }

  /** Zeit abgelaufen: jeder, der noch mitspielt, verliert ein Herz – dann Stufe von vorn. */
  function zeitUm(z) {
    z.spieler.forEach(function (sp) { if (!sp.geist) z.leben[sp.nr] = Math.max(0, z.leben[sp.nr] - 1); });
    z.zustand = 'getroffen';
    z.zeitUmTimer = K.zeitUmAnim;
    melde(z, 'treffer');
    melde(z, 'lebenVerloren');
  }

  function gameOver(z) {
    if (z.zustand === 'gameover') return;
    z.zustand = 'gameover';
    melde(z, 'gameover');
  }

  /* ---------- Ziel: es reicht, wenn EINER das offene Sternenlicht erreicht ---------- */
  function pruefeZiel(z, level) {
    if (alleTot(z)) return;             // alle Herzen weg: gleich kommt Game Over
    if (z.ziel === 'boss') return;      // im Bosskampf gibt es kein Sternenlicht zum Hinlaufen
    const ziel = level.ziel;
    const wer = z.spieler.find(function (sp) {
      return istAktiv(sp) && sp.zustand === 'boden' && sp.traeger === ziel.traeger && Math.abs(sp.x - ziel.x) < 14;
    });
    if (!wer) return;
    if (!z.zielFrei) {
      if (z.hinweisZeit <= 0) {
        const hinweis = z.ziel === 'hebel' ? 'Erst beide Hebel umlegen!'
          : z.ziel === 'topf' ? 'Erst die Sternensuppe kochen!'
          : 'Noch ' + (C.eis.anzahl - z.eisZahl) + ' Eis sammeln!';
        zeigeText(z, hinweis, ziel.x, wer.y - 34, wer.nr);
        z.hinweisZeit = 2;
      }
      return;
    }
    const p = C.punkte;
    z.letzteRestzeit = Math.floor(z.zeitRest);
    z.letzterBonus = z.letzteRestzeit * p.restSekunde;
    gibPunkte(z, p.stufeGeschafft + z.letzterBonus, wer.x, wer.y - 30, null, wer.nr);
    z.zustand = z.stufeIndex === K.stufen.length - 1 ? 'gewonnen' : 'geschafft';
    melde(z, z.zustand, wer.nr);
  }

  /* ---------- Texte und Effekte ---------- */
  // nr (wahlweise) = Spieler, zu dem der Text gehört -> wird in seiner Farbe gezeichnet
  function gibPunkte(z, anzahl, x, y, text, nr) {
    z.punkte += anzahl;
    zeigeText(z, text || '+' + anzahl, x, y, nr);
  }

  function zeigeText(z, text, x, y, nr) {
    z.texte.push({ text: text, x: Spiel.begrenze(x, 60, C.breite - 60), y: y, t: 0, nr: typeof nr === 'number' ? nr : -1 });
  }

  function aktualisiereTexte(z, dt) {
    for (const t of z.texte) { t.t += dt; t.y -= 22 * dt; }
    z.texte = z.texte.filter(function (t) { return t.t < 1.2; });
    for (const e of z.effekte) e.t += dt;
    z.effekte = z.effekte.filter(function (e) { return e.t < (e.gross || e.glitzer ? 0.9 : 0.5); });
  }
})();
