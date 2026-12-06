/* =========================================================
   netz.js – Die Verbindung zwischen zwei Geräten (Online-Spiel).

   Benutzt PeerJS (js/lib/peerjs.min.js): Die Geräte finden sich über
   den kostenlosen PeerJS-Vermittlungsserver und reden danach DIREKT
   miteinander (WebRTC). Hier steckt nur die Verbindung – was
   verschickt wird, entscheidet online.js.

     Spiel.netz.erstellen()      Raum aufmachen (Gastgeber/Host)
     Spiel.netz.beitreten(code)  einem Raum beitreten (Gast)
     Spiel.netz.senden(objekt)   eine Nachricht schicken
     Spiel.netz.beenden()        alles trennen

   Was passiert, meldet netz.js an Spiel.netz.melde (setzt online.js):
     code(code)        Raum ist offen, das ist der Code
     verbunden()       der andere ist da
     nachricht(obj)    eine Nachricht kam an
     getrennt()        Verbindung weg -> wir versuchen 30 s lang, sie wiederzubekommen
     wieder()          Verbindung ist wieder da
     aufgegeben()      30 s ohne Erfolg
     fehler(text)      etwas klappt nicht (verständlicher Text)
   ========================================================= */

(function () {
  'use strict';

  const PRAEFIX = 'lilu-sternenlicht-';      // damit unsere Räume nicht mit fremden PeerJS-Nutzern kollidieren
  // Gut lesbar: keine Zeichen, die man verwechseln kann (kein I, L, O, 0, 1)
  const BUCHSTABEN = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const ZIFFERN = '23456789';
  const PING_ALLE = 1000;          // ms: "Ich bin noch da"
  const STILLE_MAX = 4500;         // ms ohne jede Nachricht -> Verbindung gilt als weg
  const VERBINDEN_MAX = 15000;     // ms für den ersten Verbindungsaufbau
  const WIEDER_SEKUNDEN = 30;      // so lange versuchen wir es nach einem Abbruch
  const WIEDER_ALLE = 3000;        // ms zwischen zwei Versuchen (Gast)

  const TEXT_NETZ = 'Die Verbindung klappt nicht. Vielleicht blockiert das WLAN so etwas (z. B. in Firmen oder Schulen). ' +
                    'Probiert es im mobilen Netz oder in einem anderen WLAN.';
  const TEXT_OFFLINE = 'Keine Verbindung zum Internet? Prüfe WLAN oder mobile Daten.';

  let peer = null;          // unser PeerJS-Anschluss
  let verbindung = null;    // die Leitung zum anderen Gerät
  let rolle = null;         // 'host' oder 'gast'
  let code = '';            // z. B. 'KAMU-4827'
  let gastId = '';          // Gast: wer bin ich? (damit der Host nach einem Abbruch nur MICH wieder reinlässt)
  let erlaubterGast = '';   // Host: dieser Gast darf zurückkommen
  let zuletztGehoert = 0;   // wann kam die letzte Nachricht?
  let pingUhr = null, verbindenUhr = null, wiederUhr = null, wiederVersuchUhr = null;
  let wiederBis = 0;        // > 0: wir versuchen gerade, die Verbindung wiederzubekommen (bis zu diesem Zeitpunkt)
  let warVerbunden = false; // gab es schon einmal eine Verbindung? (dann heißt ein Abbruch: neu verbinden)

  const netz = Spiel.netz = {
    melde: {},              // Rückrufe (online.js)
    get rolle() { return rolle; },
    get code() { return code; },
    get verbunden() { return !!(verbindung && verbindung.open) && wiederBis === 0; },
    get wiederverbinden() { return wiederBis > 0; },
    get leitung() { return verbindung; },   // nur zum Testen (z. B. Spiel.netz.leitung.close() = Abbruch simulieren)
    /** Wie viele Sekunden bleiben für die Wiederverbindung? */
    restSekunden: function () { return Math.max(0, Math.ceil((wiederBis - Date.now()) / 1000)); },
    vorhanden: function () { return typeof window.Peer === 'function'; },
    neuerCode: neuerCode,
    normalisiere: normalisiere,
    erstellen: erstellen,
    beitreten: beitreten,
    senden: senden,
    beenden: beenden,
  };

  function melde(name) {
    const f = netz.melde[name];
    if (f) f.apply(null, Array.prototype.slice.call(arguments, 1));
  }

  /* ---------- Raum-Code ---------- */
  function zufall(zeichen) { return zeichen[Math.floor(Math.random() * zeichen.length)]; }
  function neuerCode() {
    let c = '';
    for (let i = 0; i < 4; i++) c += zufall(BUCHSTABEN);
    c += '-';
    for (let i = 0; i < 4; i++) c += zufall(ZIFFERN);
    return c;
  }
  /** Macht aus einer Eingabe wie " kamu 4827" den Code "KAMU-4827" (oder null, wenn es keiner sein kann). */
  function normalisiere(text) {
    const roh = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');   // Leerzeichen, Bindestrich usw. weg
    const m = /^([A-Z]{4})([0-9]{4})$/.exec(roh);
    return m ? m[1] + '-' + m[2] : null;
  }
  function peerId(c) { return PRAEFIX + c.replace('-', '').toLowerCase(); }

  /* ---------- Aufräumen ---------- */
  function uhrenStoppen() {
    clearInterval(pingUhr); clearTimeout(verbindenUhr); clearInterval(wiederUhr); clearInterval(wiederVersuchUhr);
    pingUhr = verbindenUhr = wiederUhr = wiederVersuchUhr = null;
  }

  function beenden() {
    uhrenStoppen();
    if (verbindung) {
      try { if (verbindung.open) verbindung.send({ typ: 'tschuess' }); } catch (e) { /* egal */ }
      const v = verbindung;
      verbindung = null;
      setTimeout(function () { try { v.close(); } catch (e) { /* egal */ } }, 150);   // "tschüss" erst noch losschicken
    }
    if (peer) {
      const p = peer;
      peer = null;
      setTimeout(function () { try { p.destroy(); } catch (e) { /* egal */ } }, 200);
    }
    rolle = null; code = ''; erlaubterGast = ''; wiederBis = 0; warVerbunden = false;
  }

  function neuerPeer(id) {
    // PeerJS bringt eigene STUN/TURN-Server mit (die helfen bei schwierigen Netzen)
    return id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 });
  }

  /* ---------- Host: Raum aufmachen ---------- */
  function erstellen() {
    beenden();
    if (!netz.vorhanden()) { melde('fehler', 'Das Online-Spiel konnte nicht geladen werden.'); return; }
    rolle = 'host';
    versucheRaum(0);
  }

  function versucheRaum(versuch) {
    code = neuerCode();
    const p = peer = neuerPeer(peerId(code));
    p.on('open', function () {
      if (p !== peer) return;
      clearTimeout(verbindenUhr);
      melde('code', code);
    });
    p.on('connection', function (v) { if (p === peer) neueVerbindungBeimHost(v); });
    p.on('disconnected', function () {
      // nur die Leitung zum Vermittlungsserver ist weg – die Spiel-Verbindung kann weiterlaufen
      if (p === peer && !p.destroyed) setTimeout(function () { if (p === peer && p.disconnected && !p.destroyed) p.reconnect(); }, 1000);
    });
    p.on('error', function (err) {
      if (p !== peer) return;
      if (err.type === 'unavailable-id' && versuch < 5) {   // Code zufällig schon vergeben -> neuen würfeln
        p.destroy();
        versucheRaum(versuch + 1);
        return;
      }
      if (warVerbunden) return;   // während des Spiels: darum kümmert sich die Wiederverbindung
      melde('fehler', fehlerText(err));
    });
    clearTimeout(verbindenUhr);
    verbindenUhr = setTimeout(function () {
      if (p === peer && !p.open) melde('fehler', navigator.onLine === false ? TEXT_OFFLINE : TEXT_NETZ);
    }, VERBINDEN_MAX);
  }

  function neueVerbindungBeimHost(v) {
    const wer = v.metadata && v.metadata.gastId;
    const besetzt = erlaubterGast && (wer !== erlaubterGast || (verbindung && verbindung.open && wiederBis === 0));
    if (besetzt) {
      // Raum voll: freundlich absagen und auflegen
      v.on('open', function () {
        try { v.send({ typ: 'voll' }); } catch (e) { /* egal */ }
        setTimeout(function () { try { v.close(); } catch (e) { /* egal */ } }, 500);
      });
      return;
    }
    v.on('open', function () {
      if (verbindung && verbindung !== v) { try { verbindung.close(); } catch (e) { /* alte Leitung weg */ } }
      erlaubterGast = wer || 'gast';
      verbindungAnschliessen(v);
      senden({ typ: 'willkommen' });
      angekommen();
    });
  }

  /* ---------- Gast: beitreten ---------- */
  function beitreten(eingabe) {
    const c = normalisiere(eingabe);
    if (!c) { melde('fehler', 'Der Code hat 4 Buchstaben und 4 Zahlen, z. B. KAMU-4827.'); return; }
    beenden();
    if (!netz.vorhanden()) { melde('fehler', 'Das Online-Spiel konnte nicht geladen werden.'); return; }
    rolle = 'gast';
    code = c;
    gastId = gastId || Math.random().toString(36).slice(2, 10);
    gastPeerStarten();
    clearTimeout(verbindenUhr);
    verbindenUhr = setTimeout(function () {
      if (!warVerbunden && rolle === 'gast') {
        beenden();
        melde('fehler', navigator.onLine === false ? TEXT_OFFLINE : TEXT_NETZ);
      }
    }, VERBINDEN_MAX);
  }

  function gastPeerStarten() {
    const p = peer = neuerPeer();
    p.on('open', function () { if (p === peer) gastVerbinden(); });
    p.on('disconnected', function () {
      if (p === peer && !p.destroyed && wiederBis > 0) setTimeout(function () { if (p === peer && p.disconnected && !p.destroyed) p.reconnect(); }, 500);
    });
    p.on('error', function (err) {
      if (p !== peer) return;
      if (wiederBis > 0) return;            // beim Wiederverbinden einfach weiter probieren
      if (warVerbunden) return;
      clearTimeout(verbindenUhr);
      const text = fehlerText(err);
      beenden();
      melde('fehler', text);
    });
  }

  function gastVerbinden() {
    if (!peer || !peer.open) return;
    const v = peer.connect(peerId(code), { reliable: true, serialization: 'json', metadata: { gastId: gastId } });
    v.on('open', function () {
      if (verbindung && verbindung !== v) { try { verbindung.close(); } catch (e) { /* egal */ } }
      verbindungAnschliessen(v);
      // "verbunden" melden wir erst, wenn der Host "willkommen" sagt (er könnte ja "voll" sagen)
    });
  }

  /* ---------- Gemeinsam: eine offene Leitung betreuen ---------- */
  function verbindungAnschliessen(v) {
    verbindung = v;
    zuletztGehoert = Date.now();
    v.on('data', function (d) {
      if (v !== verbindung) return;
      zuletztGehoert = Date.now();
      if (!d || typeof d !== 'object') return;
      if (d.typ === 'ping') return;
      if (d.typ === 'voll') { const r = rolle; beenden(); if (r) melde('fehler', 'Der Raum ist schon voll – dort spielen schon zwei.'); return; }
      if (d.typ === 'willkommen' && rolle === 'gast') { angekommen(); return; }
      if (d.typ === 'tschuess') { const r = rolle; beenden(); if (r) melde('nachricht', { typ: 'ende' }); return; }
      melde('nachricht', d);
    });
    v.on('close', function () { if (v === verbindung) verloren(); });
    v.on('error', function () { if (v === verbindung) verloren(); });
    clearInterval(pingUhr);
    pingUhr = setInterval(function () {
      if (!verbindung || !verbindung.open) return;
      senden({ typ: 'ping' });
      if (Date.now() - zuletztGehoert > STILLE_MAX && wiederBis === 0) verloren();
    }, PING_ALLE);
  }

  /** Verbindung steht (zum ersten Mal oder wieder). */
  function angekommen() {
    clearTimeout(verbindenUhr);
    const wiederDa = wiederBis > 0;
    wiederBis = 0;
    clearInterval(wiederUhr); clearInterval(wiederVersuchUhr);
    wiederUhr = wiederVersuchUhr = null;
    if (wiederDa) melde('wieder');
    else if (!warVerbunden) { warVerbunden = true; melde('verbunden'); }
  }

  /** Leitung ist weg: 30 Sekunden lang versuchen, sie wiederzubekommen. */
  function verloren() {
    if (wiederBis > 0 || !rolle) return;
    if (!warVerbunden) return;      // beim allerersten Aufbau gibt es keine Wiederverbindung
    const alt = verbindung;
    verbindung = null;
    if (alt) { try { alt.close(); } catch (e) { /* egal */ } }
    wiederBis = Date.now() + WIEDER_SEKUNDEN * 1000;
    melde('getrennt');
    wiederUhr = setInterval(function () {
      if (wiederBis > 0 && Date.now() >= wiederBis) {
        const r = rolle;
        beenden();
        if (r) melde('aufgegeben');
      }
    }, 500);
    if (rolle === 'gast') {
      const versuch = function () {
        if (wiederBis === 0) return;
        if (!peer || peer.destroyed) gastPeerStarten();            // ganz neu anmelden
        else if (peer.disconnected) peer.reconnect();               // Vermittlungsserver neu verbinden
        else gastVerbinden();                                       // Leitung zum Host neu aufbauen
      };
      versuch();
      wiederVersuchUhr = setInterval(versuch, WIEDER_ALLE);
    } else if (peer && peer.disconnected && !peer.destroyed) {
      peer.reconnect();       // Host: beim Vermittlungsserver erreichbar bleiben und auf den Gast warten
    }
  }

  function senden(obj) {
    if (!verbindung || !verbindung.open) return false;
    try { verbindung.send(obj); return true; } catch (e) { return false; }
  }

  /** PeerJS-Fehler -> Text für Menschen. */
  function fehlerText(err) {
    switch (err && err.type) {
      case 'peer-unavailable': return 'Diesen Raum gibt es nicht (mehr). Stimmt der Code?';
      case 'browser-incompatible': return 'Dieser Browser kann leider kein Online-Spiel. Probiere Chrome, Safari oder Firefox.';
      case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
        return navigator.onLine === false ? TEXT_OFFLINE : 'Der Vermittlungsserver ist gerade nicht erreichbar. ' + TEXT_NETZ;
      case 'webrtc': return TEXT_NETZ;
      default: return 'Verbindung fehlgeschlagen. ' + TEXT_NETZ;
    }
  }
})();
