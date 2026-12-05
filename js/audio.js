/* =========================================================
   audio.js – Töne mit der Web Audio API (keine Sounddateien).
   Bisher: kurze Effekte für Eiswaffel und freigeschaltetes
   Sternenlicht. In Etappe 4 kommen Musik und weitere Sounds dazu.
   Die Effekt-Lautstärke kommt aus den Einstellungen (storage.js).

   Wichtig: Browser erlauben Ton erst nach der ersten Eingabe
   (Taste oder Tippen). Deshalb wird der Audio-Kontext erst dann erzeugt.
   ========================================================= */

(function () {
  'use strict';

  let ctx = null;

  function audioStarten() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) {
      ctx = null;   // Ton ist nett, aber nie wichtig genug, um das Spiel zu stören
    }
  }
  window.addEventListener('keydown', audioStarten);
  window.addEventListener('pointerdown', audioStarten);

  /** Effekt-Lautstärke aus den Einstellungen (0..1). */
  function effektLautstaerke() {
    return Spiel.speicher ? Spiel.speicher.daten.einstellungen.effektLautstaerke : 1;
  }

  /** Spielt einen einzelnen Ton: Frequenz (Hz), Start (s ab jetzt), Dauer (s). */
  function ton(frequenz, start, dauer, typ, lautstaerke) {
    if (!ctx || ctx.state !== 'running') return;
    lautstaerke = (lautstaerke || 0.12) * effektLautstaerke();
    if (lautstaerke < 0.001) return;   // Regler auf 0 % -> stumm
    try {
      const t0 = ctx.currentTime + start;
      const osz = ctx.createOscillator();
      const huelle = ctx.createGain();
      osz.type = typ || 'square';
      osz.frequency.value = frequenz;
      // Kurzer Anschlag, dann sanft ausklingen (kein Knacken)
      huelle.gain.setValueAtTime(0, t0);
      huelle.gain.linearRampToValueAtTime(lautstaerke, t0 + 0.01);
      huelle.gain.exponentialRampToValueAtTime(0.001, t0 + dauer);
      osz.connect(huelle).connect(ctx.destination);
      osz.start(t0);
      osz.stop(t0 + dauer + 0.02);
    } catch (e) { /* ignorieren */ }
  }

  Spiel.sound = {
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
  };

  // Verbindung zur Spiellogik (game.js ruft diese Haken auf)
  Spiel.beiEis = Spiel.sound.eis;
  Spiel.beiEisErscheint = Spiel.sound.eisErscheint;
  Spiel.beiZielFrei = Spiel.sound.zielFrei;
})();
