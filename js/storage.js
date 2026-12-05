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
      // Laufendes Spiel zum Weiterspielen, oder null (kein Spiel / nach Game Over)
      //   stufe  = Stufe, an deren Anfang es weitergeht (0 = Stufe 1)
      //   leben  = aktuelle Leben
      //   punkte = Punkte zu Beginn dieser Stufe
      spielstand: null,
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

  /** Prüft einen gespeicherten Spielstand; ungültig -> null (dann kein "Weiterspielen"). */
  function bereinigeSpielstand(st) {
    if (!st || typeof st !== 'object') return null;
    const maxStufe = Spiel.CONFIG.stufen.length - 1;
    const leben = zahl(st.leben, 0, Spiel.CONFIG.spieler.startLeben, 0);
    if (leben < 1) return null;           // ohne Leben gibt es nichts weiterzuspielen
    return {
      stufe: Math.floor(zahl(st.stufe, 0, maxStufe, 0)),
      leben: Math.floor(leben),
      punkte: Math.floor(zahl(st.punkte, 0, 1e9, 0)),
    };
  }

  /** Macht aus beliebigen (evtl. kaputten) Daten einen gültigen Speicherinhalt. */
  function bereinige(roh) {
    const s = standard();
    if (!roh || typeof roh !== 'object') return s;
    s.spielstand = bereinigeSpielstand(roh.spielstand);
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

    /** Gibt es ein laufendes Spiel zum Weiterspielen? */
    hatSpielstand: function () { return daten.spielstand !== null; },

    /** Speichert das laufende Spiel ({stufe, leben, punkte}). */
    setzeSpielstand: function (stand) {
      daten.spielstand = bereinigeSpielstand(stand);
      speichern();
    },

    /** Löscht das laufende Spiel (nach Game Over oder Gewinn). */
    loescheSpielstand: function () {
      daten.spielstand = null;
      speichern();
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
