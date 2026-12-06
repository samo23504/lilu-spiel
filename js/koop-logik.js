/* =========================================================
   koop-logik.js – Die REINE Spiellogik für "Zu zweit".

   Kein Zeichnen, kein Sound, keine Tasten, kein Speichern:
     Spiel.Koop.neu(stufe, punkte, leben)   -> neuer Zustand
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
     'gameover'  keine gemeinsamen Leben mehr
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const K = C.koop;
  const F = Spiel.physik;

  /* ---------- Level: kommt aus dem Layout-Namen (steht nicht im Zustand) ---------- */
  const levelSpeicher = {};
  function levelVon(z) {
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
    return sp;
  }

  function istAktiv(sp) { return sp.getroffen <= 0; }

  /* ---------- Neuer Zustand ---------- */

  Spiel.Koop = {};

  Spiel.Koop.neu = function (stufeIndex, punkte, leben) {
    const stufe = K.stufen[stufeIndex];
    const z = {
      stufeIndex: stufeIndex,
      layout: stufe.layout,
      zustand: 'spielen',
      punkte: punkte,
      punkteBeiStufenstart: punkte,
      leben: leben,
      zeit: 0,                     // Spielzeit in dieser Stufe (ohne Einblendtext)
      zeitRest: C.zeitLimit,       // Countdown
      animZeit: 0,                 // läuft immer (Blinken, Wackeln)
      einblendung: { titel: stufe.name + ': ' + stufe.titel, text: stufe.text, rest: K.einblendDauer, alter: 0 },
      ziel: stufe.ziel,            // was das Sternenlicht öffnet: 'hebel' oder 'eis'
      dunkel: !!stufe.dunkel,      // Stufe 2: dunkel, Licht nur von Laterne und Figuren (nur fürs Zeichnen)
      hebel: [],                   // Stufe 1: {x, y, traeger, umgelegt}
      hebelUhr: 0,                 // > 0: so viele Sekunden bleiben für den zweiten Hebel
      hebelFertig: false,          // beide eingerastet
      spieler: [],
      wolken: [],
      naechsteId: 1,               // eindeutige Nummern für Wolken und Gegenstände
      boss: null,
      eis: null,                   // die EINE sichtbare Eiswaffel {x, y, traeger, alter} oder null
      eisZahl: 0,
      zielFrei: false,
      hinweisZeit: 0,
      gegenstaende: [],            // {id, art, x, y, vy, liegt, halter}
      texte: [],                   // schwebende Texte ("+100")
      effekte: [],                 // kleine Ringe und Glitzer
      zeitUmTimer: 0,
      letzterBonus: 0,
      letzteRestzeit: 0,
      ereignisse: [{ typ: 'stufeBeginnt' }],
    };
    const level = levelVon(z);
    for (let nr = 0; nr < K.spieler.length; nr++) z.spieler.push(neueFigur(level, nr));
    z.boss = F.bossNeu(level, stufe);
    (stufe.gegenstaende || []).forEach(function (g) {
      const t = level.traeger[g.traeger];
      z.gegenstaende.push({ id: z.naechsteId++, art: g.art, x: g.x, y: Spiel.traegerY(t, g.x), vy: 0, liegt: true, halter: -1 });
    });
    (stufe.hebel || []).forEach(function (h) {
      z.hebel.push({ x: h.x, y: Spiel.traegerY(level.traeger[h.traeger], h.x), traeger: h.traeger, umgelegt: false });
    });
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

    // Einblendtext: Spiel steht still, Springen (einer von beiden) überspringt
    if (z.einblendung) {
      const e = z.einblendung;
      e.alter += dt;
      e.rest -= dt;
      if (e.alter > K.einblendSperre && eingaben.some(function (ein) { return ein.springen; })) e.rest = 0;
      if (e.rest <= 0) z.einblendung = null;
      return;
    }

    if (z.zustand === 'getroffen') {
      // Zeit abgelaufen: Animation, dann Stufe von vorn (oder Game Over)
      z.zeitUmTimer -= dt;
      if (z.zeitUmTimer <= 0) {
        if (z.leben <= 0) gameOver(z);
        else Object.assign(z, Spiel.Koop.neu(z.stufeIndex, z.punkteBeiStufenstart, z.leben));
      }
      return;
    }
    if (z.zustand !== 'spielen') return;

    z.zeit += dt;
    z.hinweisZeit = Math.max(0, z.hinweisZeit - dt);

    // Figuren bewegen
    z.spieler.forEach(function (sp, nr) {
      const ein = eingaben[nr];
      if (!istAktiv(sp)) {
        sp.getroffen -= dt;
        if (sp.getroffen <= 0) neustartNachTreffer(z, level, nr);
        return;
      }
      if (ein.springen) F.sprungWunsch(sp);
      if (F.spielerSchritt(sp, ein, level, dt)) melde(z, 'sprung', nr);
      if (ein.aktion) aktion(z, level, sp);
    });

    // Graf Gewitter und seine Wolken
    const neu = F.bossSchritt(z.boss, stufe, level, dt, z.wolken.length, z.naechsteId);
    if (neu) { z.wolken.push(neu); z.naechsteId += 1; }
    z.wolken.forEach(function (w) { F.wolkeSchritt(w, level, dt); });
    z.wolken = z.wolken.filter(function (w) { return w.zustand !== 'weg'; });

    aktualisiereGegenstaende(z, level, dt);
    aktualisiereHebelUhr(z, dt);
    pruefeEis(z, level, dt);
    pruefeSprungPunkte(z);
    pruefeTreffer(z, level);
    if (z.zustand === 'spielen') pruefeZiel(z, level);

    // Countdown
    if (z.zustand === 'spielen') {
      z.zeitRest = Math.max(0, z.zeitRest - dt);
      if (z.zeitRest <= 0) zeitUm(z);
    }
  };

  function melde(z, typ, spieler) { z.ereignisse.push(spieler === undefined ? { typ: typ } : { typ: typ, spieler: spieler }); }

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

  function aktion(z, level, sp) {
    const T = K.tragen;
    const h = hebelInReichweite(z, sp);
    if (h) { legeHebelUm(z, level, sp, h); return; }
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
    gibPunkte(z, C.punkte.eisWaffel, e.x, e.y - 12);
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
          gibPunkte(z, C.punkte.wolkeUebersprungen, sp.x, sp.y - 26);
          melde(z, 'wolkeUebersprungen', sp.nr);
        }
      }
    });
  }

  /* ---------- Treffer ----------
     Nur die getroffene Figur dreht sich kurz und startet dann unten neu
     (mit Schutzzeit). Die andere spielt einfach weiter.
     Gemeinsame Leben: 1 weg pro Treffer, bei 0 -> Game Over. */
  function pruefeTreffer(z, level) {
    z.spieler.forEach(function (sp) {
      if (!istAktiv(sp) || sp.schutz > 0) return;
      const zone = F.spielerTrefferzone(sp);
      const wolke = z.wolken.some(function (w) { return Spiel.kreisTrifftRechteck(F.wolkeTrefferkreis(w), zone); });
      if (wolke || Spiel.rechteckTrifftRechteck(F.bossTrefferzone(z.boss), zone)) treffer(z, sp);
    });
  }

  function treffer(z, sp) {
    z.leben = Math.max(0, z.leben - 1);
    sp.getroffen = K.trefferAnim;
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
    melde(z, 'lebenVerloren');
  }

  function neustartNachTreffer(z, level, nr) {
    if (z.leben <= 0) { gameOver(z); return; }
    const sp = neueFigur(level, nr);
    sp.schutz = K.schutzNachTreffer;
    z.spieler[nr] = sp;
  }

  function zeitUm(z) {
    z.leben = Math.max(0, z.leben - 1);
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
    if (z.leben <= 0) return;           // letztes Leben weg: gleich kommt Game Over
    const ziel = level.ziel;
    const wer = z.spieler.find(function (sp) {
      return istAktiv(sp) && sp.zustand === 'boden' && sp.traeger === ziel.traeger && Math.abs(sp.x - ziel.x) < 14;
    });
    if (!wer) return;
    if (!z.zielFrei) {
      if (z.hinweisZeit <= 0) {
        zeigeText(z, z.ziel === 'hebel' ? 'Erst beide Hebel umlegen!' : 'Noch ' + (C.eis.anzahl - z.eisZahl) + ' Eis sammeln!', ziel.x, wer.y - 34);
        z.hinweisZeit = 2;
      }
      return;
    }
    const p = C.punkte;
    z.letzteRestzeit = Math.floor(z.zeitRest);
    z.letzterBonus = z.letzteRestzeit * p.restSekunde;
    gibPunkte(z, p.stufeGeschafft + z.letzterBonus, wer.x, wer.y - 30);
    z.zustand = z.stufeIndex === K.stufen.length - 1 ? 'gewonnen' : 'geschafft';
    melde(z, z.zustand, wer.nr);
  }

  /* ---------- Texte und Effekte ---------- */
  function gibPunkte(z, anzahl, x, y, text) {
    z.punkte += anzahl;
    zeigeText(z, text || '+' + anzahl, x, y);
  }

  function zeigeText(z, text, x, y) {
    z.texte.push({ text: text, x: Spiel.begrenze(x, 60, C.breite - 60), y: y, t: 0 });
  }

  function aktualisiereTexte(z, dt) {
    for (const t of z.texte) { t.t += dt; t.y -= 22 * dt; }
    z.texte = z.texte.filter(function (t) { return t.t < 1.2; });
    for (const e of z.effekte) e.t += dt;
    z.effekte = z.effekte.filter(function (e) { return e.t < (e.gross || e.glitzer ? 0.9 : 0.5); });
  }
})();
