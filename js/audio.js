/* =========================================================
   audio.js – Musik und Soundeffekte mit der Web Audio API
   (keine Sounddateien: jeder Ton wird im Browser erzeugt).

   - Musik: eigene fröhliche Chiptune-Melodie (Rechteck-Welle),
     Bass (Dreieck-Welle) und leises Schlagzeug (Rauschen).
     Die Noten werden immer ein kleines Stück im Voraus geplant,
     damit der Takt exakt bleibt.
   - Effekte: Sprung, Eis, Stern, Treffer, Wolke aufgelöst,
     Stufe geschafft, Sieg, Game Over ...
   - Lautstärken und Musik an/aus kommen aus den Einstellungen.

   Wichtig: Browser erlauben Ton erst nach der ersten Eingabe
   (Taste oder Tippen). Deshalb startet der Ton erst dann.
   Ton ist nett, aber nie wichtig: jeder Fehler wird abgefangen.
   ========================================================= */

(function () {
  'use strict';

  let ctx = null;          // Audio-Kontext
  let musikBus = null;     // Lautstärkeregler für die ganze Musik
  let rauschen = null;     // vorbereitetes Rauschen (für Schlagzeug, Treffer, Puff)

  function einstellungen() {
    return Spiel.speicher ? Spiel.speicher.daten.einstellungen
                          : { musikLautstaerke: 0.6, effektLautstaerke: 0.8, musikAn: true };
  }

  function audioStarten() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        musikBus = ctx.createGain();
        musikBus.gain.value = 0;
        musikBus.connect(ctx.destination);
        // 0,3 Sekunden weißes Rauschen
        rauschen = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
        const d = rauschen.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        setInterval(planeMusik, 25);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) {
      ctx = null;
    }
  }
  window.addEventListener('keydown', audioStarten);
  window.addEventListener('pointerdown', audioStarten);

  // Tab im Hintergrund / Handy gesperrt -> Ton anhalten
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    try { if (document.hidden) ctx.suspend(); else ctx.resume(); } catch (e) { /* egal */ }
  });

  function laeuft() { return ctx && ctx.state === 'running'; }

  /* ================= Bausteine für Töne ================= */

  /** Ein Ton mit Hüllkurve. ziel = musikBus oder null (= Effekt). */
  function ton(frequenz, start, dauer, typ, laut, ziel, frequenzEnde) {
    if (!laeuft()) return;
    if (!ziel) laut = (laut || 0.12) * einstellungen().effektLautstaerke;
    if (laut < 0.001) return;   // Regler auf 0 % -> stumm
    try {
      const t0 = Math.max(ctx.currentTime, start === undefined ? 0 : (ziel ? start : ctx.currentTime + start));
      const osz = ctx.createOscillator();
      const huelle = ctx.createGain();
      osz.type = typ || 'square';
      osz.frequency.setValueAtTime(frequenz, t0);
      if (frequenzEnde) osz.frequency.exponentialRampToValueAtTime(frequenzEnde, t0 + dauer);
      // Kurzer Anschlag, dann sanft ausklingen (kein Knacken)
      huelle.gain.setValueAtTime(0, t0);
      huelle.gain.linearRampToValueAtTime(laut, t0 + 0.008);
      huelle.gain.exponentialRampToValueAtTime(0.001, t0 + dauer);
      osz.connect(huelle).connect(ziel || ctx.destination);
      osz.start(t0);
      osz.stop(t0 + dauer + 0.02);
    } catch (e) { /* ignorieren */ }
  }

  /** Gefiltertes Rauschen: für Schlagzeug, "Puff" und Treffer. */
  function geraeusch(start, dauer, filterTyp, filterFrequenz, laut, ziel) {
    if (!laeuft() || !rauschen) return;
    if (!ziel) laut = laut * einstellungen().effektLautstaerke;
    if (laut < 0.001) return;
    try {
      const t0 = Math.max(ctx.currentTime, ziel ? start : ctx.currentTime + start);
      const quelle = ctx.createBufferSource();
      quelle.buffer = rauschen;
      const filter = ctx.createBiquadFilter();
      filter.type = filterTyp;
      filter.frequency.value = filterFrequenz;
      const huelle = ctx.createGain();
      huelle.gain.setValueAtTime(laut, t0);
      huelle.gain.exponentialRampToValueAtTime(0.001, t0 + dauer);
      quelle.connect(filter).connect(huelle).connect(ziel || ctx.destination);
      quelle.start(t0);
      quelle.stop(t0 + dauer + 0.02);
    } catch (e) { /* ignorieren */ }
  }

  // Notenname -> Frequenz, z. B. 'A4' = 440 Hz, 'C5' ≈ 523 Hz
  const HALBTOENE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  function hz(name) {
    const oktave = Number(name[name.length - 1]);
    let halb = HALBTOENE[name[0]] + (oktave - 4) * 12;
    if (name[1] === '#') halb += 1;
    return 440 * Math.pow(2, halb / 12);
  }

  /* ================= Musik ================= */

  /* Eigene Melodie in C-Dur, 8 Takte zu je 8 Achteln, läuft in Schleife.
     Jeder Eintrag: [Note, Länge in Achteln]. */
  const MELODIE = [
    // Teil A
    ['C5', 2], ['E5', 1], ['G5', 1], ['A5', 2], ['G5', 2],
    ['F5', 1], ['E5', 1], ['D5', 2], ['E5', 2], ['C5', 2],
    ['D5', 2], ['F5', 1], ['A5', 1], ['G5', 2], ['E5', 1], ['D5', 1],
    ['C5', 2], ['D5', 1], ['E5', 1], ['G4', 4],
    // Teil B
    ['A4', 1], ['C5', 1], ['F5', 2], ['E5', 1], ['D5', 1], ['C5', 2],
    ['B4', 1], ['D5', 1], ['G5', 2], ['F5', 1], ['E5', 1], ['D5', 2],
    ['E5', 1], ['G5', 1], ['C6', 2], ['B5', 1], ['A5', 1], ['G5', 1], ['E5', 1],
    ['F5', 2], ['D5', 2], ['C5', 4],
  ];
  // Bass: Grundton pro halbem Takt (gespielt: Grundton, dann Quinte)
  const BASS = ['C3', 'C3', 'G2', 'G2', 'D3', 'D3', 'G2', 'G2', 'F2', 'F2', 'G2', 'G2', 'C3', 'C3', 'G2', 'C3'];
  // Düstere Fassung für "Schwer": gleiche Melodie in c-Moll (E->Es, A->As, B->B), dunklerer Bass
  const MOLL = { E: 'D#', A: 'G#', B: 'A#' };
  const BASS_MOLL = ['C3', 'C3', 'G2', 'G2', 'G#2', 'G#2', 'G2', 'G2', 'F2', 'F2', 'G2', 'G2', 'C3', 'C3', 'G2', 'C3'];
  const SCHRITTE = 64;

  // Melodie in eine Liste "was beginnt bei welchem Achtel" umrechnen (Dur und Moll)
  function schrittListe(moll) {
    const liste = new Array(SCHRITTE).fill(null);
    let s = 0;
    for (const n of MELODIE) {
      const name = moll && MOLL[n[0][0]] ? MOLL[n[0][0]] + n[0].slice(1) : n[0];
      liste[s] = { f: hz(name), laenge: n[1] };
      s += n[1];
    }
    return liste;
  }
  const MELODIE_DUR = schrittListe(false);
  const MELODIE_MOLL = schrittListe(true);

  let schritt = 0;           // aktuelles Achtel (0..63)
  let naechsteZeit = 0;      // wann (Audio-Uhr) das nächste Achtel beginnt
  let musikPauseBis = 0;     // während einer Fanfare schweigt die Musik

  /* Wie soll die Musik gerade klingen?
     - Tempo: Grundtempo des Modus + etwas mehr pro Stufe
     - letzte 10 Sekunden des Countdowns: zusätzlich schneller und "eilig"
     - Schwer: düster (Moll, harter Bass)
     Alle Werte stehen in config.js unter modi.*.musik. */
  function stimmung() {
    const g = Spiel.spiel;
    const m = g.modusDaten().musik;
    const eilig = g.aktiv && (g.zustand === 'spielen' || g.zustand === 'getroffen') && g.zeitRest <= 10;
    let bpm = m.grundTempo + g.stufeIndex * m.proStufe;
    if (eilig) bpm *= m.eilFaktor;
    return { bpm: bpm, eilig: eilig, duester: m.duester };
  }
  Spiel.musikStimmung = stimmung;   // nur zum Testen in der Konsole

  function spieleSchritt(s, t, st) {
    const achtel = 60 / st.bpm / 2;
    const m = (st.duester ? MELODIE_MOLL : MELODIE_DUR)[s];
    if (m) {
      ton(m.f, t, m.laenge * achtel * 0.9, 'square', 0.06, musikBus);
      // Glitzer obendrauf (Dur) bzw. tiefe, raue Verdopplung (düster)
      if (st.duester) ton(m.f / 2, t, m.laenge * achtel * 0.8, 'sawtooth', 0.025, musikBus);
      else ton(m.f * 2, t, Math.min(0.12, m.laenge * achtel * 0.5), 'triangle', 0.025, musikBus);
    }
    // Bass: normal auf jedem Viertel (Grundton, dann Quinte); eilig auf jedem Achtel (pochend)
    if (s % 2 === 0 || st.eilig) {
      const grund = hz((st.duester ? BASS_MOLL : BASS)[Math.floor(s / 4)]);
      const f = s % 4 === 0 ? grund : (s % 2 === 0 ? grund * 1.5 : grund);
      if (st.duester) ton(f, t, achtel * (st.eilig ? 0.9 : 1.6), 'sawtooth', 0.09, musikBus);
      else ton(f, t, achtel * (st.eilig ? 0.9 : 1.7), 'triangle', 0.17, musikBus);
    }
    // Schlagzeug: "Bumm" auf 1 und 3 (düster: auf jedem Schlag), Zischen, "Tschak" auf 2 und 4
    if (s % 4 === 0 || (st.duester && s % 2 === 0)) ton(st.duester ? 120 : 140, t, 0.12, 'sine', 0.24, musikBus, 45);
    geraeusch(t, s % 2 === 1 ? 0.03 : 0.02, 'highpass', 7000, s % 2 === 1 ? 0.05 : 0.025, musikBus);
    if (st.eilig) geraeusch(t + achtel / 2, 0.02, 'highpass', 8000, 0.04, musikBus);   // doppelt so schnelles Zischen
    if (s % 8 === 4) geraeusch(t, 0.1, 'bandpass', st.duester ? 1300 : 1800, 0.08, musikBus);
    // Eilig: kurzer, hoher Warnton am Anfang jedes Takts
    if (st.eilig && s % 8 === 0) ton(hz('C7'), t, 0.06, 'square', 0.02, musikBus);
  }
  /** Wird alle 25 ms aufgerufen und plant die Noten der nächsten ~0,12 s. */
  function planeMusik() {
    if (!laeuft()) return;
    const e = einstellungen();
    // Lautstärke: aus den Einstellungen, im Pausenmenü etwas leiser
    const pause = Spiel.ui && Spiel.ui.aktuell() === 'pause';
    const ziel = e.musikAn ? e.musikLautstaerke * 0.7 * (pause ? 0.45 : 1) : 0;
    musikBus.gain.setTargetAtTime(ziel, ctx.currentTime, 0.08);

    const jetzt = ctx.currentTime;
    if (!e.musikAn || jetzt < musikPauseBis) {
      // Musik aus oder Fanfare läuft: später wieder am Anfang einsetzen
      schritt = 0;
      naechsteZeit = Math.max(jetzt, musikPauseBis) + 0.05;
      return;
    }
    if (naechsteZeit < jetzt - 0.2) naechsteZeit = jetzt + 0.05;   // z. B. nach Tab-Wechsel
    const st = stimmung();
    while (naechsteZeit < jetzt + 0.12) {
      spieleSchritt(schritt, naechsteZeit, st);
      naechsteZeit += 60 / st.bpm / 2;
      schritt = (schritt + 1) % SCHRITTE;
    }
  }

  /** Musik für eine Fanfare kurz anhalten (danach beginnt sie von vorn). */
  function musikPause(sekunden) {
    if (!laeuft()) return;
    musikPauseBis = ctx.currentTime + sekunden;
    musikBus.gain.cancelScheduledValues(ctx.currentTime);
    musikBus.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  }

  /** Spielt eine Tonfolge: [[Note, Start, Dauer], ...] */
  function folge(noten, typ, laut) {
    for (const n of noten) ton(hz(n[0]), n[1], n[2], typ, laut);
  }

  /* ================= Soundeffekte ================= */

  Spiel.sound = {
    // Sprung: kurzer Ton, der schnell nach oben gleitet
    sprung: function () { ton(330, 0, 0.13, 'square', 0.06, null, 700); },

    // Über eine Wolke gesprungen: kleines "Pling"
    wolkeUebersprungen: function () {
      ton(988, 0, 0.06, 'square', 0.05);
      ton(1319, 0.05, 0.09, 'square', 0.05);
    },

    // Eiswaffel gesammelt: zwei kurze, helle Töne
    eis: function () {
      ton(880, 0, 0.08, 'square', 0.08);
      ton(1320, 0.07, 0.12, 'square', 0.08);
    },

    // Neue Eiswaffel erscheint: kurzes "Plopp" nach oben
    eisErscheint: function () {
      ton(600, 0, 0.06, 'triangle', 0.12);
      ton(1200, 0.04, 0.1, 'sine', 0.08);
    },

    // Sternenlicht frei: kleine aufsteigende Tonfolge mit Glitzer
    zielFrei: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { ton(f, i * 0.09, 0.25, 'triangle', 0.16); });
      ton(2093, 0.36, 0.4, 'sine', 0.07);
    },

    // Stern-Kraft: schnelles Glitzer-Arpeggio
    stern: function () {
      ['G5', 'B5', 'D6', 'G6', 'D6', 'G6', 'B6'].forEach(function (n, i) {
        ton(hz(n), i * 0.05, 0.12, 'square', 0.06);
      });
      ton(hz('G6'), 0.35, 0.4, 'sine', 0.06);
    },

    // Wolke mit Stern-Kraft aufgelöst: "Puff" + heller Glitzerton
    wolkeAufgeloest: function () {
      geraeusch(0, 0.18, 'bandpass', 1400, 0.25);
      ton(1568, 0.03, 0.12, 'sine', 0.08);
    },

    // Treffer: absteigendes Brummen mit Rauschen
    treffer: function () {
      ton(520, 0, 0.45, 'sawtooth', 0.09, null, 80);
      geraeusch(0, 0.25, 'lowpass', 900, 0.25);
    },

    // Stufe geschafft: kurze fröhliche Fanfare
    geschafft: function () {
      musikPause(1.8);
      folge([['C5', 0, 0.12], ['E5', 0.12, 0.12], ['G5', 0.24, 0.12], ['C6', 0.36, 0.5]], 'square', 0.08);
      folge([['C4', 0, 0.3], ['G3', 0.36, 0.5]], 'triangle', 0.18);
    },

    // Endlos: wieder 100 m geschafft – kurzer Jubel, die Musik läuft weiter
    meilenstein: function () {
      folge([['E5', 0, 0.1], ['G5', 0.1, 0.1], ['C6', 0.2, 0.1], ['E6', 0.3, 0.35]], 'square', 0.06);
      ton(hz('C7'), 0.32, 0.4, 'sine', 0.05);
    },

    // Neues Accessoire freigeschaltet: funkelnde Fanfare
    freigeschaltet: function () {
      musikPause(2.4);
      folge([['C5', 0, 0.1], ['E5', 0.1, 0.1], ['G5', 0.2, 0.1], ['C6', 0.3, 0.2],
             ['G5', 0.55, 0.1], ['C6', 0.65, 0.6]], 'square', 0.07);
      folge([['C4', 0, 0.3], ['G3', 0.3, 0.25], ['C4', 0.65, 0.6]], 'triangle', 0.18);
      ['C7', 'E7', 'G7', 'C8'].forEach(function (n, i) { ton(hz(n), 0.7 + i * 0.08, 0.25, 'sine', 0.035); });
    },

    // Gewonnen: längere Sieges-Fanfare
    gewonnen: function () {
      musikPause(3.6);
      folge([['G4', 0, 0.14], ['C5', 0.15, 0.14], ['E5', 0.3, 0.14], ['G5', 0.45, 0.3],
             ['E5', 0.78, 0.14], ['G5', 0.93, 0.14], ['C6', 1.08, 0.9]], 'square', 0.08);
      folge([['C4', 0, 0.4], ['E4', 0.45, 0.3], ['C4', 0.78, 0.3], ['C3', 1.08, 0.9]], 'triangle', 0.2);
      ton(hz('C7'), 1.1, 0.8, 'sine', 0.04);
    },

    // Game Over: langsam absteigende, traurige Töne
    gameOver: function () {
      musikPause(3);
      folge([['G4', 0, 0.3], ['F#4', 0.32, 0.3], ['F4', 0.64, 0.3], ['E4', 0.96, 0.8]], 'triangle', 0.18);
      folge([['C3', 0.96, 0.8]], 'triangle', 0.15);
    },

    // Koop: Gegenstand aufheben – kurzes "Hopp" nach oben
    aufheben: function () {
      ton(520, 0, 0.06, 'triangle', 0.14);
      ton(780, 0.05, 0.08, 'triangle', 0.12);
    },

    // Koop: Gegenstand ablegen / fällt zu Boden – dumpfes "Plock"
    ablegen: function () {
      ton(300, 0, 0.1, 'triangle', 0.16, null, 160);
    },

    // Koop: Gegenstand übergeben – drei freundliche Töne
    uebergabe: function () {
      [660, 880, 1100].forEach(function (f, i) { ton(f, i * 0.05, 0.08, 'triangle', 0.12); });
    },

    // Koop Stufe 1: Hebel umgelegt – metallisches "Klack-Klack"
    hebel: function () {
      geraeusch(0, 0.04, 'bandpass', 2500, 0.3);
      ton(220, 0, 0.08, 'square', 0.08, null, 140);
      geraeusch(0.07, 0.05, 'bandpass', 1800, 0.25);
    },

    // Uhr am Hebel: leises Ticken jede Sekunde
    hebelTick: function () { ton(1760, 0, 0.03, 'square', 0.04); },

    // Zu langsam: Hebel schnappen zurück – "Boing" nach unten
    hebelZurueck: function () {
      ton(600, 0, 0.3, 'triangle', 0.16, null, 150);
      geraeusch(0, 0.06, 'bandpass', 2000, 0.2);
    },

    // Beide Hebel rasten ein: schweres "Klonk", dann geht das Sternenlicht auf (zielFrei)
    hebelEingerastet: function () {
      ton(110, 0, 0.25, 'square', 0.1, null, 70);
      geraeusch(0, 0.1, 'lowpass', 600, 0.3);
    },

    // Koop Stufe 3: Nudel in den Topf – "Platsch"
    platsch: function () {
      geraeusch(0, 0.18, 'lowpass', 900, 0.3);
      ton(400, 0, 0.12, 'sine', 0.12, null, 180);
    },

    // Rühren: tiefes Blubbern (zufällige Tonhöhe, klingt lebendiger)
    blubbern: function () {
      const f = 140 + Math.random() * 80;
      ton(f, 0, 0.09, 'sine', 0.16, null, f * 1.8);
      ton(f * 1.3, 0.1, 0.07, 'sine', 0.1, null, f * 2.2);
    },

    // Seifenblase geschossen – kleines "Plopp" nach oben
    blase: function () { ton(700, 0, 0.07, 'sine', 0.1, null, 1300); },

    // Blase lässt Wolke zerplatzen – helles "Pling" mit Puff
    blasePlatzt: function () {
      ton(1500, 0, 0.08, 'triangle', 0.1, null, 2200);
      geraeusch(0, 0.12, 'bandpass', 2400, 0.18);
    },

    // Rührender getroffen – "Bonk" und Fortschritt fällt zurück
    ruehrerGetroffen: function () {
      ton(320, 0, 0.25, 'square', 0.08, null, 120);
      geraeusch(0, 0.15, 'lowpass', 700, 0.25);
    },

    // Sternensuppe fertig – magisches Glitzern nach oben
    suppeFertig: function () {
      ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'].forEach(function (n, i) { ton(hz(n), i * 0.06, 0.2, 'triangle', 0.1); });
    },

    // Koop Bosskampf: Eiswaffel nach oben geworfen – "Wusch" aufwärts
    eisWurf: function () {
      ton(300, 0, 0.18, 'triangle', 0.12, null, 1200);
      geraeusch(0, 0.12, 'highpass', 3000, 0.1);
    },

    // Graf Gewitter getroffen – "Bonk" mit Glitzer
    bossTreffer: function () {
      ton(240, 0, 0.2, 'square', 0.1, null, 110);
      geraeusch(0, 0.15, 'bandpass', 1200, 0.25);
      ton(1320, 0.06, 0.12, 'triangle', 0.08);
    },

    // Graf Gewitter wird wütend – tiefes Grollen
    bossWuetend: function () {
      ton(110, 0, 0.7, 'sawtooth', 0.1, null, 55);
      geraeusch(0, 0.6, 'lowpass', 400, 0.3);
    },

    // Graf Gewitter zerplatzt – großer "Puff", dann Glitzer nach oben
    bossZerplatzt: function () {
      musikPause(2.4);
      geraeusch(0, 0.6, 'lowpass', 1200, 0.45);
      ton(180, 0, 0.5, 'square', 0.1, null, 60);
      ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach(function (n, i) { ton(hz(n), 0.35 + i * 0.07, 0.25, 'triangle', 0.09); });
    },

    // Stufe 2: leises Grummeln, wenn im Dunkeln eine Wolke nah ist
    grummeln: function () {
      geraeusch(0, 0.7, 'lowpass', 220, 0.16);
      ton(62, 0, 0.6, 'triangle', 0.07, null, 48);
      ton(70, 0.18, 0.45, 'triangle', 0.05, null, 52);
    },

    // Blitz-Warnung: knisterndes Summen
    blitzWarnung: function () {
      ton(900, 0, 0.35, 'sawtooth', 0.035, null, 1400);
      geraeusch(0, 0.3, 'highpass', 5000, 0.08);
    },

    // Blitz schlägt ein: Krachen
    blitz: function () {
      geraeusch(0, 0.45, 'lowpass', 2500, 0.45);
      ton(70, 0, 0.4, 'square', 0.12, null, 40);
    },

    // Die Musik-Einstellungen haben sich geändert -> sofort übernehmen
    einstellungen: function () { if (laeuft()) planeMusik(); },
  };

  // Verbindung zur Spiellogik (game.js, player.js und ui.js rufen diese Haken auf)
  Spiel.beiSprung = Spiel.sound.sprung;
  Spiel.beiWolkeUebersprungen = Spiel.sound.wolkeUebersprungen;
  Spiel.beiEis = Spiel.sound.eis;
  Spiel.beiEisErscheint = Spiel.sound.eisErscheint;
  Spiel.beiZielFrei = Spiel.sound.zielFrei;
  Spiel.beiStern = Spiel.sound.stern;
  Spiel.beiWolkeAufgeloest = Spiel.sound.wolkeAufgeloest;
  Spiel.beiTreffer = Spiel.sound.treffer;
  Spiel.beiGameOver = Spiel.sound.gameOver;
  Spiel.beiZiel = function (zustand) {
    if (zustand === 'gewonnen') Spiel.sound.gewonnen(); else Spiel.sound.geschafft();
  };
  Spiel.beiEinstellungen = Spiel.sound.einstellungen;

  // Nur zum Testen in der Konsole
  Spiel.audioInfo = function () {
    return { zustand: ctx ? ctx.state : 'aus', schritt: schritt, musikLautstaerke: musikBus ? musikBus.gain.value : 0 };
  };
})();
