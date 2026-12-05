/* =========================================================
   storage.js – Speichert Spielstand, Highscore und Einstellungen
   im Browser (localStorage).

   WICHTIG: Speichern darf das Spiel nie abstürzen lassen.
   Jeder Zugriff steckt deshalb in try/catch. Klappt etwas nicht
   (z. B. privater Modus, Speicher voll, kaputte Daten), läuft das
   Spiel einfach mit Standardwerten weiter.
   ========================================================= */

(function () {
  'use strict';

  const SCHLUESSEL = 'lilu-sternenlicht-v1';

  function standard() {
    return {
      hoechsteStufe: 0,        // Index der höchsten erreichten Stufe (0 = Stufe 1)
      highscore: 0,
      einstellungen: {
        musikLautstaerke: 0.6, // 0..1
        effektLautstaerke: 0.8,
        musikAn: true,
      },
    };
  }

  // Prüft eine Zahl; bei Unsinn wird der Standardwert genommen
  function zahl(wert, min, max, std) {
    return (typeof wert === 'number' && isFinite(wert)) ? Math.max(min, Math.min(max, wert)) : std;
  }

  /** Macht aus beliebigen (evtl. kaputten) Daten einen gültigen Spielstand. */
  function bereinige(roh) {
    const s = standard();
    if (!roh || typeof roh !== 'object') return s;
    const maxStufe = Spiel.CONFIG.stufen.length - 1;
    s.hoechsteStufe = Math.floor(zahl(roh.hoechsteStufe, 0, maxStufe, 0));
    s.highscore = Math.floor(zahl(roh.highscore, 0, 1e9, 0));
    const e = roh.einstellungen;
    if (e && typeof e === 'object') {
      s.einstellungen.musikLautstaerke = zahl(e.musikLautstaerke, 0, 1, s.einstellungen.musikLautstaerke);
      s.einstellungen.effektLautstaerke = zahl(e.effektLautstaerke, 0, 1, s.einstellungen.effektLautstaerke);
      if (typeof e.musikAn === 'boolean') s.einstellungen.musikAn = e.musikAn;
    }
    return s;
  }

  function laden() {
    try {
      const text = window.localStorage.getItem(SCHLUESSEL);
      return bereinige(text ? JSON.parse(text) : null);
    } catch (fehler) {
      return standard();
    }
  }

  let daten = laden();

  function speichern() {
    try {
      window.localStorage.setItem(SCHLUESSEL, JSON.stringify(daten));
      return true;
    } catch (fehler) {
      return false;   // nicht schlimm – das Spiel läuft weiter
    }
  }

  Spiel.speicher = {
    /** Aktuelle Daten (nur lesen; ändern über die Funktionen unten). */
    get daten() { return daten; },

    /** Gibt es einen Spielstand, bei dem sich "Weiterspielen" lohnt? (ab Stufe 2) */
    hatSpielstand: function () { return daten.hoechsteStufe >= 1; },

    /** Merkt sich die erreichte Stufe (nur wenn sie höher ist als bisher). */
    merkeStufe: function (index) {
      if (index > daten.hoechsteStufe) { daten.hoechsteStufe = index; speichern(); }
    },

    /** Neue Punktzahl melden. Gibt true zurück, wenn es ein neuer Rekord ist. */
    merkePunkte: function (punkte) {
      if (punkte > daten.highscore) { daten.highscore = punkte; speichern(); return true; }
      return false;
    },

    /** Einstellung ändern und sofort speichern. */
    setzeEinstellung: function (name, wert) {
      daten.einstellungen[name] = wert;
      daten = bereinige(daten);
      speichern();
    },
  };
})();
