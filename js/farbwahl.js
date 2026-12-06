/* =========================================================
   farbwahl.js – Welche Farbe hat welcher Axolotl?
   Die Farben selbst stehen in config.js (Spiel.CONFIG.farben).

   Hier steckt nur die REGEL, ganz ohne Bildschirm und Speicher:
   "Zwei Spieler dürfen nicht dieselbe Farbe haben."
   Eine Farbwahl ist einfach eine Liste von Farb-Namen,
   z. B. ['rosa', 'blau'] = Spieler 1 rosa, Spieler 2 blau.

   Später im Online-Modus (Lobby) läuft es genauso: Jedes Gerät
   schickt "Spieler 2 möchte 'rot'", der Gastgeber ruft
   Spiel.farbwahl.waehle(...) auf und schickt die neue Liste an alle.
   ========================================================= */

(function () {
  'use strict';

  const FARBEN = Spiel.CONFIG.farben;
  const IDS = FARBEN.map(function (f) { return f.id; });

  function gueltig(id) { return IDS.indexOf(id) >= 0; }

  /** Farbpalette zu einem Farb-Namen (unbekannt -> Rosa). */
  function palette(id) {
    return FARBEN[Math.max(0, IDS.indexOf(id))];
  }

  /** Standard im Koop: Spieler 1 Rosa, Spieler 2 Blau (aus config.js). */
  function koopStandard() {
    return Spiel.CONFIG.koop.spieler.map(function (sp) { return sp.farbe; });
  }

  /** Hat ein ANDERER Spieler als nr diese Farbe schon? (dann ist sie für nr ausgegraut) */
  function belegt(wahlen, nr, id) {
    return wahlen.some(function (w, i) { return i !== nr && w === id; });
  }

  /**
   * Spieler nr möchte Farbe id. Gibt {ok, wahlen, grund} zurück.
   * Die alte Liste wird nicht verändert (wichtig für Online: nichts geht "aus Versehen" kaputt).
   */
  function waehle(wahlen, nr, id) {
    if (!gueltig(id)) return { ok: false, wahlen: wahlen, grund: 'Diese Farbe gibt es nicht.' };
    if (nr < 0 || nr >= wahlen.length) return { ok: false, wahlen: wahlen, grund: 'Diesen Spieler gibt es nicht.' };
    if (belegt(wahlen, nr, id)) return { ok: false, wahlen: wahlen, grund: palette(id).name + ' ist schon vergeben.' };
    const neu = wahlen.slice();
    neu[nr] = id;
    return { ok: true, wahlen: neu, grund: '' };
  }

  /** Nächste freie Farbe in einer Richtung (+1 / -1) – zum Durchschalten mit Tasten. */
  function naechste(wahlen, nr, richtung) {
    let i = IDS.indexOf(wahlen[nr]);
    for (let n = 0; n < IDS.length; n++) {
      i = (i + richtung + IDS.length) % IDS.length;
      if (!belegt(wahlen, nr, IDS[i])) return IDS[i];
    }
    return wahlen[nr];
  }

  /**
   * Macht aus beliebigen (evtl. kaputten) Daten eine gültige Wahl für "anzahl" Spieler:
   * unbekannte oder doppelte Farben werden durch die erste freie ersetzt.
   */
  function bereinige(wahlen, anzahl) {
    const std = koopStandard();
    const roh = Array.isArray(wahlen) ? wahlen : [];
    const ergebnis = [];
    for (let nr = 0; nr < anzahl; nr++) {
      let id = roh[nr];
      if (!gueltig(id) || ergebnis.indexOf(id) >= 0) id = std[nr];
      if (!gueltig(id) || ergebnis.indexOf(id) >= 0) {
        id = IDS.find(function (x) { return ergebnis.indexOf(x) < 0; });
      }
      ergebnis.push(id);
    }
    return ergebnis;
  }

  Spiel.farbwahl = {
    IDS: IDS,
    EINZEL_STANDARD: 'rosa',
    gueltig: gueltig,
    palette: palette,
    koopStandard: koopStandard,
    belegt: belegt,
    waehle: waehle,
    naechste: naechste,
    bereinige: bereinige,
  };
})();
