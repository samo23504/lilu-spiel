/* =========================================================
   tastenbelegung.js – Welche Taste macht was im Koop-Modus?

   Pro Spieler und Aktion (links, rechts, hoch, runter, springen,
   aktion) gibt es GENAU EINE Taste:
     { code, zeichen, taste }
       code    = Position auf der Tastatur (e.code), z. B. 'Semicolon'
                 – auf einer deutschen Tastatur ist das das Ö
       zeichen = was auf der Taste steht, zum Anzeigen ('Ö')
       taste   = das getippte Zeichen klein ('ö'), als Ersatz:
                 Manche Tastaturen/Browser melden bei Ä/Ö/Ü keinen
                 code. Dann wird die Taste über das Zeichen erkannt.

   Die Standard-Belegung steht in config.js (koop.spieler[n].tasten).
   Eigene Belegungen kommen aus dem Menü "Tastenbelegung" und werden
   gespeichert (storage.js).

   PRÜFUNG: Keine Taste darf doppelt belegt sein – weder bei einem
   Spieler noch zwischen Lilu und Blubb. Gesperrte Tasten (Esc = Pause,
   Shift, Strg, Alt, Tab, F-Tasten ...) gehen gar nicht.
   ========================================================= */

(function () {
  'use strict';

  const K = Spiel.CONFIG.koop;
  const AKTIONEN = ['hoch', 'links', 'runter', 'rechts', 'springen', 'aktion'];
  const AKTION_NAMEN = { hoch: 'Hoch / klettern', links: 'Links', runter: 'Runter', rechts: 'Rechts', springen: 'Springen', aktion: 'Aktion' };

  // Was auf einer DEUTSCHEN Tastatur (QWERTZ) an dieser Position steht
  const DEUTSCH = {
    Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', BracketRight: '+', Backslash: '#', IntlBackslash: '<',
    Minus: 'ß', Equal: '´', Backquote: '^', Comma: ',', Period: '.', Slash: '-',
    KeyY: 'Z', KeyZ: 'Y',
    Space: 'Leertaste', Enter: 'Enter', NumpadEnter: 'Enter', Backspace: '⌫',
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
    Insert: 'Einfg', Delete: 'Entf', Home: 'Pos1', End: 'Ende', PageUp: 'Bild↑', PageDown: 'Bild↓',
  };

  /** Anzeigename einer Tastenposition (deutsche Tastatur). */
  function nameVonCode(code) {
    if (DEUTSCH[code]) return DEUTSCH[code];
    let m = /^Key([A-Z])$/.exec(code);
    if (m) return m[1];
    m = /^Digit(\d)$/.exec(code);
    if (m) return m[1];
    m = /^Numpad(.+)$/.exec(code);
    if (m) return 'Num ' + m[1];
    return code;
  }

  /** Taste aus einem Code bauen (für die Standard-Belegung aus config.js). */
  function ausCode(code) {
    const zeichen = nameVonCode(code);
    return { code: code, zeichen: zeichen, taste: zeichen.length === 1 ? zeichen.toLowerCase() : '' };
  }

  /** Taste aus einem echten Tastendruck bauen (Menü "Tastenbelegung"). */
  function ausEreignis(e) {
    const code = e.code && e.code !== 'Unidentified' ? e.code : '';
    const einzeln = e.key && e.key.length === 1 && e.key !== ' ';
    const zeichen = einzeln ? e.key.toUpperCase() : (code ? nameVonCode(code) : String(e.key || '?'));
    return { code: code, zeichen: zeichen, taste: einzeln ? e.key.toLowerCase() : '' };
  }

  /** Warum darf diese Taste nicht belegt werden? '' = erlaubt. */
  function gesperrt(t) {
    const c = t.code;
    if (c === 'Escape') return 'Esc ist die Pause-Taste.';
    if (/^(Shift|Control|Alt|Meta|OS)/.test(c) || c === 'CapsLock' || c === 'Fn') {
      return 'Shift, Strg, Alt und die Windows-Taste gehen nicht (Strg+W schließt z. B. das Fenster).';
    }
    if (c === 'Tab' || c === 'ContextMenu' || /^F\d+$/.test(c) || c === 'PrintScreen' || c === 'ScrollLock' || c === 'Pause' || c === 'NumLock') {
      return 'Diese Taste braucht der Browser selbst.';
    }
    if (!c && !t.taste) return 'Diese Taste kann das Spiel nicht erkennen.';
    return '';
  }

  /** Sind zwei Tasten dieselbe? (gleiche Position oder – ohne Position – gleiches Zeichen) */
  function gleich(a, b) {
    if (a.code && b.code) return a.code === b.code;
    return !!a.taste && a.taste === b.taste;
  }

  function standard() {
    return K.spieler.map(function (sp) {
      const b = {};
      AKTIONEN.forEach(function (a) { b[a] = ausCode(sp.tasten[a]); });
      return b;
    });
  }

  /** Prüft eine ganze Belegung. Gibt eine Liste von Fehlern zurück (leer = alles gut). */
  function pruefe(belegung) {
    const fehler = [];
    if (!Array.isArray(belegung) || belegung.length !== K.spieler.length) return ['Falsche Anzahl Spieler'];
    const alle = [];
    belegung.forEach(function (b, nr) {
      AKTIONEN.forEach(function (a) {
        const t = b && b[a];
        const wer = K.spieler[nr].name + ' – ' + AKTION_NAMEN[a];
        if (!t || typeof t.code !== 'string' || typeof t.zeichen !== 'string' || typeof t.taste !== 'string') {
          fehler.push(wer + ': keine Taste'); return;
        }
        const grund = gesperrt(t);
        if (grund) fehler.push(wer + ': ' + grund);
        alle.forEach(function (x) {
          if (gleich(x.t, t)) fehler.push('Taste ' + t.zeichen + ' doppelt: ' + x.wer + ' und ' + wer);
        });
        alle.push({ t: t, wer: wer });
      });
    });
    return fehler;
  }

  // Schon die Standard-Belegung in config.js wird geprüft – ein Fehler dort fällt sofort auf
  const standardFehler = pruefe(standard());
  if (standardFehler.length) console.error('Tastenbelegung in config.js ist fehlerhaft:', standardFehler);

  // Gespeicherte Belegung laden – nur wenn sie die Prüfung besteht, sonst Standard
  function lade() {
    const gespeichert = Spiel.speicher.tasten();
    if (gespeichert && pruefe(gespeichert).length === 0) return JSON.parse(JSON.stringify(gespeichert));
    return standard();
  }
  let belegung = lade();

  Spiel.tasten = {
    AKTIONEN: AKTIONEN,
    AKTION_NAMEN: AKTION_NAMEN,
    get belegung() { return belegung; },
    pruefe: pruefe,
    ausEreignis: ausEreignis,
    ausCode: ausCode,

    /** Welcher Spieler / welche Aktion gehört zu diesem Tastendruck? null = keine. */
    finde: function (e) {
      const code = e.code && e.code !== 'Unidentified' ? e.code : '';
      const taste = e.key && e.key.length === 1 ? e.key.toLowerCase() : '';
      let ersatz = null;
      for (let nr = 0; nr < belegung.length; nr++) {
        for (const a of AKTIONEN) {
          const t = belegung[nr][a];
          if (code && t.code === code) return { spieler: nr, aktion: a };
          // Ersatz: gleiches Zeichen (für Tastaturen, die bei Ä/Ö keine Position melden)
          if (!ersatz && taste && t.taste === taste && (!code || !t.code)) ersatz = { spieler: nr, aktion: a };
        }
      }
      return ersatz;
    },

    /** Anzeigename der Taste, z. B. 'Ö'. */
    text: function (nr, aktion) { return belegung[nr][aktion].zeichen; },

    /** "W A S D" bzw. "P L Ö Ä": hoch, links, runter, rechts. */
    laufenText: function (nr) {
      return ['hoch', 'links', 'runter', 'rechts'].map(function (a) { return belegung[nr][a].zeichen; }).join(' ');
    },

    /** Neue Taste setzen. Gibt {ok: true} oder {ok: false, grund: '...'} zurück – doppelt geht nie. */
    setze: function (nr, aktion, t) {
      const grund = gesperrt(t);
      if (grund) return { ok: false, grund: grund };
      for (let n = 0; n < belegung.length; n++) {
        for (const a of AKTIONEN) {
          if (n === nr && a === aktion) continue;
          if (gleich(belegung[n][a], t)) {
            return { ok: false, grund: 'Die Taste ' + t.zeichen + ' hat schon ' + K.spieler[n].name + ' für „' + AKTION_NAMEN[a] + '“.' };
          }
        }
      }
      const neu = JSON.parse(JSON.stringify(belegung));
      neu[nr][aktion] = t;
      if (pruefe(neu).length) return { ok: false, grund: pruefe(neu)[0] };
      belegung = neu;
      Spiel.speicher.setzeTasten(belegung);
      return { ok: true };
    },

    /** Zurück zur Standard-Belegung aus config.js. */
    zuruecksetzen: function () {
      belegung = standard();
      Spiel.speicher.setzeTasten(null);
    },
  };
})();
