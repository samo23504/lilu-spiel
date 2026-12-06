/* =========================================================
   cloud.js – Die dunklen Wolken von Graf Gewitter.
   Eine Wolke ist ein einfaches Daten-Objekt (siehe player.js).
   Position (x, y) = Mittelpunkt der Wolke. Zustände:
     'rollen' rollt einen Träger bergab
     'fallen' fällt vom Trägerende eine Etage tiefer
     'leiter' gleitet eine Leiter hinunter (w.leiter = Nummer der Leiter)
     'bogen'  wurde im hohen Bogen geworfen (Koop: auf den Zaubertopf)
     'weg'    ist verschwunden und wird gelöscht
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const F = Spiel.physik = Spiel.physik || {};

  /** Neue Wolke. id = eindeutige Nummer (für Sprung-Punkte). */
  F.wolkeNeu = function (level, traeger, x, tempo, leiterChance, sturm, id) {
    const r = C.wolke.radius;
    return {
      id: id,
      r: r,
      sturm: !!sturm,          // Sturmwolke: hüpft beim Rollen
      huepfPhase: 0,           // 0..1 innerhalb eines Hüpfers
      huepf: 0,                // aktuelle Hüpfhöhe über dem Träger
      traeger: traeger,
      x: x,
      y: Spiel.traegerY(level.traeger[traeger], x) - r,
      tempo: tempo,
      leiterChance: leiterChance,
      zustand: 'rollen',
      richtung: Spiel.gefaelle(level.traeger[traeger]) || 1,
      vx: 0,
      vy: 0,
      leiter: -1,
      drehung: 0,              // für die Roll-Animation
      gepruefteLeitern: [],    // an diesen Leitern (Nummern) wurde schon "gewürfelt"
    };
  };

  F.wolkeSchritt = function (w, level, dt) {
    if (w.zustand === 'rollen') rolle(w, dt, level);
    else if (w.zustand === 'fallen') falle(w, dt, level);
    else if (w.zustand === 'leiter') gleite(w, dt, level);
    else if (w.zustand === 'bogen') fliege(w, dt, level);
  };

  /** Wolke im hohen Bogen auf ein Ziel werfen (Koop Stufe 3: auf den Topf).
      Sie fliegt durch alle Plattformen und landet erst auf "zielTraeger". */
  F.wolkeImBogen = function (w, zielX, zielY, zielTraeger, flugZeit, schwerkraft) {
    w.zustand = 'bogen';
    w.zielTraeger = zielTraeger;
    w.bogenSchwerkraft = schwerkraft;
    w.vx = (zielX - w.x) / flugZeit;
    w.vy = (zielY - w.y) / flugZeit - 0.5 * schwerkraft * flugZeit;
  };

  function fliege(w, dt, level) {
    w.vy += w.bogenSchwerkraft * dt;
    w.x += w.vx * dt;
    w.drehung += w.vx * dt / w.r;
    const altY = w.y;
    w.y += w.vy * dt;
    const t = level.traeger[w.zielTraeger];
    if (w.vy > 0 && Spiel.aufTraeger(t, w.x)) {
      const ty = Spiel.traegerY(t, w.x);
      if (altY + w.r <= ty + 0.5 && w.y + w.r >= ty) lande(w, level, w.zielTraeger);
    }
    if (w.y > untenGrenze(level) || w.x < -40 || w.x > C.breite + 40) w.zustand = 'weg';
  }

  // Unterhalb davon ist eine Wolke aus dem Bild. Endlos-Modus: wandert mit der Kamera (level.untenY)
  function untenGrenze(level) { return level.endlos ? level.untenY : C.hoehe + 40; }

  function rolle(w, dt, level) {
    const t = level.traeger[w.traeger];
    w.richtung = Spiel.gefaelle(t) || w.richtung;
    const altX = w.x;
    w.x += w.richtung * w.tempo * dt;
    w.drehung += w.richtung * w.tempo * dt / w.r;

    // Kommt die Wolke an einer Leiter nach unten vorbei? Dann zufällig hinunter.
    for (let i = 0; i < level.leitern.length; i++) {
      const L = level.leitern[i];
      if (L.oben !== w.traeger || w.gepruefteLeitern.indexOf(i) >= 0) continue;
      const ueberquert = (altX - L.x) * (w.x - L.x) <= 0;
      if (!ueberquert) continue;
      w.gepruefteLeitern.push(i);
      if (Math.random() < w.leiterChance) {
        w.zustand = 'leiter';
        w.leiter = i;
        w.x = L.x;
        w.huepf = 0;
        w.huepfPhase = 0;
        w.y = Spiel.traegerY(t, L.x) - w.r;
        return;
      }
    }

    if (Spiel.aufTraeger(t, w.x)) {
      if (w.sturm) {
        // Hüpfen in Bögen: Höhe folgt einer Sinus-Kurve
        w.huepfPhase = (w.huepfPhase + dt / C.wolke.sturmHuepfDauer) % 1;
        w.huepf = Math.sin(w.huepfPhase * Math.PI) * C.wolke.sturmHuepfHoehe;
      }
      w.y = Spiel.traegerY(t, w.x) - w.r - w.huepf;
    } else {
      // Ende des Trägers erreicht -> hinunterfallen
      w.zustand = 'fallen';
      w.vx = w.richtung * w.tempo * 0.6;
      w.vy = 0;
      w.huepf = 0;
      w.huepfPhase = 0;
    }
  }

  function falle(w, dt, level) {
    w.vy += C.wolke.fallSchwerkraft * dt;
    w.x += w.vx * dt;
    w.drehung += w.vx * dt / w.r;
    const altY = w.y;
    w.y += w.vy * dt;
    const i = Spiel.findeLandung(level, w.x, altY + w.r, w.y + w.r);
    if (i >= 0) lande(w, level, i);
    // aus dem Bild gerollt -> weg
    if (w.y > untenGrenze(level) || w.x < -40 || w.x > C.breite + 40) w.zustand = 'weg';
  }

  function gleite(w, dt, level) {
    const L = level.leitern[w.leiter];
    w.y += w.tempo * C.wolke.leiterTempoFaktor * dt;
    const boden = Spiel.traegerY(level.traeger[L.unten], L.x);
    if (w.y + w.r >= boden) lande(w, level, L.unten);
  }

  function lande(w, level, i) {
    w.traeger = i;
    w.zustand = 'rollen';
    w.y = Spiel.traegerY(level.traeger[i], w.x) - w.r;
    w.leiter = -1;
    w.gepruefteLeitern = [];
    w.vy = 0;
  }

  /** Mittelpunkt und Radius des (kleineren) Trefferkreises. */
  F.wolkeTrefferkreis = function (w) {
    return { x: w.x, y: w.y, r: w.r * C.wolke.trefferFaktor };
  };
})();
