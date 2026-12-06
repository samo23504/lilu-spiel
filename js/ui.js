/* =========================================================
   ui.js – Alle Menüs als HTML-Ebene über dem Spielfeld:
     start        Startbildschirm
     pause        Pausenmenü (Escape oder Pause-Knopf)
     einstellungen Musik-/Effekt-Lautstärke, Musik an/aus
     tasten       Tastenbelegung für "Zu zweit" (Taste anklicken, neue Taste drücken)
     laden        Spiel laden: eine Karte pro Spielstand, mit Löschen (und Sicherheitsabfrage)
     aussehen     Farbe des Axolotls im Einzelspiel (mit Vorschau)
     koopFarben   Vor "Zu zweit": jeder wählt seine Farbe, doppelte Farben sind gesperrt
     geschafft    Stufe geschafft
     gameover     Game Over mit Punkten und Highscore
     gewonnen     Gewinn-Bildschirm nach Stufe 5
   Solange ein Menü offen ist, steht das Spiel still (siehe main.js).
   Bedienung: Maus/Touch oder Tastatur (↑ ↓, Enter/Leertaste, ← → bei Reglern, Escape).
   ========================================================= */

(function () {
  'use strict';

  const C = Spiel.CONFIG;
  const ebene = document.getElementById('menue');
  let aktuell = null;          // Name des offenen Bildschirms oder null
  let vorEinstellungen = null; // wohin "Zurück" aus den Einstellungen führt
  let letzterZustand = null;   // um Wechsel im Spielzustand zu bemerken
  let neuerRekord = false;
  let introModus = null;       // Intro vor einem neuen Spiel: gewählter Modus; null = Anleitung aus dem Hauptmenü
  let introBereitAb = 0;       // kurze Sperre, damit der Auswahl-Klick das Intro nicht gleich überspringt
  let erkl = null;             // Erklärung vor dem Spiel: { art, schritte, sichtbar, ok: [Lilu, Blubb], zwei }
  let warteAufTaste = null;    // Tastenbelegung: {nr, aktion} – der nächste Tastendruck wird die neue Taste
  let tastenMeldung = { text: '', fehler: false };
  let loeschFrage = null;      // Spiel laden: bei diesem Modus steht gerade "Wirklich löschen?"
  let koopWahl = null;         // Koop-Farbwahl: Liste der Farben, z. B. ['rosa', 'blau']
  let farbMeldung = '';        // Hinweis unter der Koop-Farbwahl (z. B. "Blau hat schon Blubb")
  let accMeldung = null;       // Hinweis zu einem gesperrten Accessoire: { nr, text }
  let belohnung = null;        // gerade gezeigtes neues Accessoire (id)
  let nachBelohnung = null;    // dieser Bildschirm kommt nach den Belohnungen (z. B. 'gewonnen')
  // Welche Spieler an DIESEM Gerät wählen dürfen. An einer Tastatur beide.
  // Online (später) nur der eigene – die Spalte des anderen zeigt dann nur seine Wahl an.
  let lokaleSpieler = [0, 1];
  let codeEingabe = '';        // Online: was im Feld "Raum-Code" steht
  let teilenMeldung = '';      // Online: "Code kopiert!" o. Ä.
  let hinweisText = '';        // Online: warum das Spiel zu Ende ist ("Verbindung verloren …")
  let koopZiel = 'geschichte'; // "Zu zweit" auf diesem Gerät: 'geschichte' (4 Stufen) oder 'endlos'
  let endlosNeu = { punkte: false, hoehe: false };   // Endlos: neuer Rekord in diesem Spiel?
  let storyWeltNr = 1;         // Story: Level-Auswahl dieser Welt
  let ladenMeldung = '';       // Story-Laden: "Gekauft!" / "Zu wenig Sternsplitter"
  let storyHostMenue = null;   // Story online, Gast: welches Story-Menü der Host gerade offen hat

  // Online-Gast: Weiter/Nochmal entscheidet der Host (Lilu)
  function istGast() { return Spiel.online.imSpiel && Spiel.online.rolle === 'gast'; }
  function warteAufHost() { return '<p class="online-status warte">Warte auf ' + C.koop.spieler[0].name + ' …</p>'; }

  // Test-Modus: "?test" hinter der Adresse -> im Hauptmenü "Stufe wählen (Test)".
  // "?test=koop-2" startet sofort Koop Stufe 2 (auch mittel-3, schwer-5 usw.).
  // Test-Spiele werden NICHT gespeichert und zählen nicht für den Rekord.
  const TEST = /[?&]test\b/.test(location.search);
  const TEST_DIREKT = /[?&]test=(mittel|schwer|koop)-(\d+)/.exec(location.search);
  // "?test=endlos", "?test=endlos-koop", "?test=endlos-500" (startet bei 500 m), "?test=endlos-koop-500"
  // z. B. ?test=endlos, ?test=endlos-koop, ?test=endlos-500, ?test=endlos-graf, ?test=endlos-koop-300-dunkel
  const TEST_STORY = /[?&]test=story\b/.test(location.search);   // Story starten (wird nicht gespeichert)
  const TEST_ENDLOS = /[?&]test=endlos(-koop)?(?:-(\d+))?(?:-(gewitter|graf|dunkel))?/.exec(location.search);

  const game = function () { return Spiel.spiel; };   // das aktive Spiel (Einzel oder Koop)
  // Am Handy beim Losspielen in den Vollbildmodus wechseln (siehe touch.js)
  const vollbild = function () { if (Spiel.vollbild) Spiel.vollbild(); };

  /* ---------- Bildschirm-Vorlagen ---------- */
  function knopf(aktion, text, modus) {
    return '<button class="menue-knopf" data-aktion="' + aktion + '"' +
      (modus ? ' data-modus="' + modus + '"' : '') + '>' + text + '</button>';
  }

  /* Hauptmenü: kleine runde Symbol-Knöpfe oben rechts (Aussehen, Einstellungen, Anleitung).
     data-tipp = kleiner Text, der beim Drüberfahren bzw. Antippen erscheint. */
  const SYMBOLE = {
    // Zahnrad: 8 Zähne um einen Ring
    zahnrad: '<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="#cdb8ff" stroke="#fff" stroke-width="1.6" stroke-linejoin="round">' +
      '<path d="M13.6 3h4.8l.7 3.6 2.6 1.1 3-2.1 3.4 3.4-2.1 3 1.1 2.6 3.6.7v4.8l-3.6.7-1.1 2.6 2.1 3-3.4 3.4-3-2.1-2.6 1.1-.7 3.6h-4.8l-.7-3.6-2.6-1.1-3 2.1-3.4-3.4 2.1-3-1.1-2.6L3 18.4v-4.8l3.6-.7 1.1-2.6-2.1-3 3.4-3.4 3 2.1 2.6-1.1z"/></g>' +
      '<circle cx="16" cy="16" r="4.6" fill="#ffd6e8" stroke="#fff" stroke-width="1.6"/></svg>',
    // Aufgeschlagenes Buch mit Lesezeichen
    buch: '<svg viewBox="0 0 32 32" aria-hidden="true"><g stroke="#fff" stroke-width="1.6" stroke-linejoin="round">' +
      '<path d="M16 8.5C12.5 6 8 5.6 4 6.6v18c4-1 8.5-.6 12 1.9z" fill="#bfe9ff"/>' +
      '<path d="M16 8.5c3.5-2.5 8-2.9 12-1.9v18c-4-1-8.5-.6-12 1.9z" fill="#ffd6e8"/></g>' +
      '<path d="M7.5 11.5c2.2-.4 4.3 0 6 .9M7.5 15.5c2.2-.4 4.3 0 6 .9M18.5 12.4c1.7-.9 3.8-1.3 6-.9M18.5 16.4c1.7-.9 3.8-1.3 6-.9" stroke="#8a7ab8" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
      '<path d="M22 5.4v6l1.8-1.4 1.8 1.4V5.6" fill="#ffe766" stroke="#fff" stroke-width="1"/></svg>',
  };
  function symbolKnopf(aktion, tipp, inhalt) {
    return '<button class="symbol-knopf" data-aktion="' + aktion + '" data-tipp="' + tipp + '" aria-label="' + tipp + '">' + inhalt + '</button>';
  }
  function symbolLeiste() {
    const id = Spiel.speicher.farbe(), acc = Spiel.speicher.accessoire();
    return '<div class="symbol-leiste">' +
      symbolKnopf('aussehen', 'Aussehen ändern',
        '<canvas class="kopf-bild" data-kopf="' + id + '" data-accessoire="' + (acc || '') + '" style="' + farbStil(id) + '" aria-hidden="true"></canvas>') +
      symbolKnopf('einstellungen', 'Einstellungen', SYMBOLE.zahnrad) +
      symbolKnopf('anleitung', 'Anleitung', SYMBOLE.buch) +
      '</div>';
  }

  function rekordZeile() {
    return '<p class="rekord">' + (neuerRekord ? '★ Neuer Rekord! ★' : 'Rekord (' + game().modusDaten().name + '): ' + Spiel.speicher.highscore(game().modus)) + '</p>';
  }

  const VORLAGEN = {
    start: function () {
      const sp = Spiel.speicher;
      return '<h1>Lilu und das<br>Sternenlicht</h1>' +
        '<p class="untertitel">Hol das Sternenlicht von Graf Gewitter zurück!</p>' +
        // "Spiel laden" nur, wenn es mindestens einen Spielstand gibt (Auswahl im eigenen Bildschirm)
        (spielstaende().length ? knopf('spielLaden', 'Spiel laden') : '') +
        knopf('neuesSpiel', 'Neues Spiel') +
        knopf('zuZweit', 'Zu zweit') +
        knopf('endlos', 'Endlos <span class="knopf-zusatz">' + endlosRekordText('einzel') + '</span>') +
        symbolLeiste() +
        (TEST ? knopf('testStufen', '🧪 Stufe wählen (Test)') : '') +
        '<p class="rekord">Rekord ' + Spiel.SPEICHER_MODI.map(function (m) { return Spiel.modusDaten(m).name + ': ' + sp.highscore(m); }).join(' · ') + '</p>' +
        '<p class="version">Version ' + Spiel.VERSION + '</p>';
    },
    // Test-Modus: jede Stufe jedes Modus direkt starten (wird nicht gespeichert)
    testStufen: function () {
      const gruppe = function (modus) {
        const d = Spiel.modusDaten(modus);
        return '<h3>' + d.name + '</h3><div class="test-stufen">' + d.stufen.map(function (s, i) {
          return '<button class="menue-knopf" data-aktion="testStart" data-modus="' + modus + '" data-wert="' + i + '"' +
            (s.titel ? ' title="' + html(s.titel) + '"' : '') + '>' + (i + 1) + (s.titel ? ' · ' + html(s.titel) : '') + '</button>';
        }).join('') + '</div>';
      };
      return '<h2>Stufe wählen (Test)</h2>' +
        '<p class="klein">Wird nicht gespeichert und zählt nicht für den Rekord.</p>' +
        gruppe('koop') + gruppe('mittel') + gruppe('schwer') +
        knopf('zurueckStart', 'Zurück');
    },
    // Spiel laden: eine Karte pro Spielstand (antippen = weiterspielen, Mülleimer = löschen mit Abfrage)
    laden: function () {
      const liste = spielstaende();
      return '<h2>Spiel laden</h2>' +
        (liste.length ? '<div class="spielstaende">' + liste.map(spielstandKarte).join('') + '</div>'
                      : '<p>Keine Spielstände mehr.</p>') +
        knopf('zurueckStart', 'Zurück');
    },
    koop: function () {
      return '<h2>Zu zweit</h2>' +
        '<p class="untertitel">Lilu und Blubb spielen zusammen!</p>' +
        knopf('koopStory', 'Story: Die Sternenlicht-Splitter <span class="knopf-zusatz">Neu!</span>') +
        '<p class="klein">Holt zusammen die 5 Splitter zurück – Weltkarte, Level, Laden und Minispiele.</p>' +
        knopf('koopStarten', 'Auf diesem Gerät') +
        '<p class="klein">' + (Spiel.eingabe.istTouch
          ? 'Braucht eine Tastatur für Blubb (Lilu kann auch per Touch spielen).'
          : 'Beide an einer Tastatur. Tasten ändern: Einstellungen → Tastenbelegung.') + '</p>' +
        knopf('koopEndlos', 'Endlos auf diesem Gerät <span class="knopf-zusatz">' + endlosRekordText('koop') + '</span>') +
        '<p class="klein">Klettert zusammen immer höher in den Regenbogenhimmel!</p>' +
        knopf('online', 'Online') +
        '<p class="klein">Jeder an seinem eigenen Handy oder PC – übers Internet.</p>' +
        knopf('zurueckStart', 'Zurück');
    },

    /* ---------- Online (siehe online.js) ---------- */
    online: function () {
      return '<h2>Online spielen</h2>' +
        '<p class="untertitel">Einer erstellt das Spiel, der andere tritt mit dem Code bei.</p>' +
        knopf('onlineErstellen', 'Spiel erstellen') +
        '<p class="klein">Du spielst Lilu und bekommst einen Code zum Teilen.</p>' +
        knopf('onlineBeitreten', 'Beitreten') +
        '<p class="klein">Du spielst Blubb und gibst den Code ein.</p>' +
        knopf('zuZweit', 'Zurück');
    },
    onlineErstellen: function () {
      const o = Spiel.online;
      let inhalt;
      if (o.fehler) {
        inhalt = '<p class="online-fehler" role="alert">' + html(o.fehler) + '</p>' + knopf('onlineErstellen', 'Nochmal versuchen');
      } else if (!o.code) {
        inhalt = '<p class="online-status">Raum wird erstellt …</p>';
      } else {
        inhalt = '<p class="klein">Euer Raum-Code:</p>' +
          '<p class="raum-code" aria-label="Raum-Code ' + html(o.code.split('').join(' ')) + '">' + html(o.code) + '</p>' +
          knopf('codeTeilen', 'Code teilen') +
          '<p class="online-status" role="status">' + html(teilenMeldung || 'Warte auf Mitspieler …') + '</p>';
      }
      return '<h2>Spiel erstellen</h2>' + inhalt + knopf('onlineVerlassen', 'Zurück');
    },
    onlineBeitreten: function () {
      const o = Spiel.online;
      const verbindet = o.rolle === 'gast' && o.phase === 'raum';
      const status = o.fehler ? '<p class="online-fehler" role="alert">' + html(o.fehler) + '</p>'
        : verbindet ? '<p class="online-status" role="status">' + (Spiel.netz.verbunden ? 'Verbunden! Warte auf Lilu …' : 'Verbinde …') + '</p>'
        : '<p class="online-status"></p>';
      return '<h2>Beitreten</h2>' +
        '<label class="code-feld">Raum-Code<input type="text" id="code-eingabe" maxlength="12" value="' + html(codeEingabe) + '"' +
          ' placeholder="ABCD-2345" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go"' +
          (verbindet ? ' disabled' : '') + '></label>' +
        knopf('beitretenLos', 'Beitreten') + status +
        knopf('onlineVerlassen', 'Zurück');
    },
    lobby: function () {
      const o = Spiel.online, L = o.lobby, ich = o.meineNr;
      const spalte = function (nr) {
        const zusatz = '<p class="bereit-anzeige' + (L.bereit[nr] ? ' an' : '') + '">' + (L.bereit[nr] ? '✓ Bereit' : 'wählt noch …') + '</p>';
        const acc = (L.accessoires || [null, null])[nr];
        return farbSpalte(nr, L.farben, nr === ich, 'lobbyFarbe', nr === ich ? ' (du)' : '', zusatz, acc, 'lobbyAccessoire');
      };
      const standText = function (st) {
        return 'Weiterspielen: Stufe ' + (st.stufe + 1) + ' · ' + herzenHtml(st.leben, L.farben) + ' · ' + st.punkte.toLocaleString('de-DE') + ' Punkte';
      };
      let wahl;
      if (o.rolle === 'host') {
        const opt = function (wert, text) {
          return '<button class="menue-knopf auswahl-knopf' + (L.auswahl === wert ? ' gewaehlt' : '') + '" data-aktion="lobbyAuswahl" data-wert="' + wert + '"' +
            ' aria-pressed="' + (L.auswahl === wert) + '">' + text + '</button>';
        };
        wahl = '<div class="lobby-auswahl">' + opt('neu', 'Neues Spiel') + (L.stand ? opt('stand', standText(L.stand)) : '') +
          opt('endlos', '🌈 Endlos <span class="knopf-zusatz">' + endlosRekordText('koop') + '</span>') +
          opt('storyNeu', '✦ Story: Neues Spiel' + (L.storyStand ? ' <span class="knopf-zusatz">ersetzt deinen Story-Stand</span>' : '')) +
          (L.storyStand ? opt('story', storyStandText(L.storyStand)) : '') +
          (o.test ? '<div class="test-stufen">' + C.koop.stufen.map(function (s, i) { return opt('test-' + i, '🧪 ' + (i + 1) + ' · ' + html(s.titel)); }).join('') + '</div>' : '') +
          '</div>';
      } else {
        const was = L.auswahl === 'stand' && L.stand ? standText(L.stand) : L.auswahl === 'endlos' ? '🌈 Endlos' :
          L.auswahl === 'storyNeu' ? '✦ Story: Neues Spiel' : L.auswahl === 'story' && L.storyStand ? storyStandText(L.storyStand) : /^test-/.test(L.auswahl) ? 'Test: Stufe ' + (Number(L.auswahl.slice(5)) + 1) : 'Neues Spiel';
        wahl = '<p class="klein lobby-wahl">Lilu wählt: <b>' + html(was) + '</b></p>';
      }
      const beide = L.bereit[0] && L.bereit[1];
      const start = o.rolle === 'host'
        ? '<button class="menue-knopf start-knopf" data-aktion="onlineStarten"' + (beide ? '' : ' disabled') + '>' + (beide ? 'Los geht\'s!' : 'Starten, wenn beide bereit sind') + '</button>'
        : '<p class="klein">Lilu startet, wenn ihr beide bereit seid.</p>';
      return '<h2>Lobby <span class="raum-code-klein">' + html(o.code) + '</span></h2>' +
        '<div class="farbwahl-zwei">' + spalte(0) + spalte(1) + '</div>' +
        '<p class="farb-meldung" role="status">' + html(o.meldung) + '</p>' +
        wahl +
        '<div class="knopf-reihe">' + knopf('onlineVerlassen', 'Verlassen') +
          '<button class="menue-knopf bereit-knopf' + (L.bereit[ich] ? ' an' : '') + '" data-aktion="onlineBereit">' + (L.bereit[ich] ? 'Doch nicht' : 'Bereit!') + '</button></div>' +
        start +
        '<p class="klein nur-touch-text">Steuerung: Joystick links, ⇧ springen, ✋ Aktion</p>' +
        '<p class="klein nur-pc-text">Steuerung: WASD laufen, Leertaste springen, E Aktion (oder die Tasten von Blubb)</p>';
    },
    verbindung: function () {
      return '<h2>Verbindung verloren</h2>' +
        '<p class="online-status">Versuche neu zu verbinden … <b class="countdown">' + Spiel.netz.restSekunden() + '</b> s</p>' +
        '<p class="klein">Das Spiel ist so lange angehalten. Bleibt im WLAN oder mobilen Netz.</p>' +
        knopf('onlineAufgeben', 'Aufgeben');
    },
    onlineHinweis: function () {
      return '<h2>Online-Spiel beendet</h2>' +
        '<p>' + html(hinweisText) + '</p>' +
        knopf('zurueckStart', 'OK');
    },
    // Aussehen im Einzelspiel: Vorschau + 5 Farben. Antippen speichert sofort.
    aussehen: function () {
      const id = Spiel.speicher.farbe(), acc = Spiel.speicher.accessoire();
      return '<h2>Aussehen</h2>' +
        '<canvas class="vorschau" data-vorschau="' + id + '" data-accessoire="' + (acc || '') + '" style="' + farbStil(id) + '" aria-hidden="true"></canvas>' +
        '<p class="farb-name" style="' + farbStil(id) + '">' + Spiel.farbwahl.palette(id).name + '</p>' +
        farbKnoepfe('farbeWaehlen', -1, id, function () { return false; }, true) +
        accKnoepfe('accessoireWaehlen', -1, acc, true) +
        knopf('zurueckStart', 'Fertig');
    },
    // Zu zweit: jeder wählt seine Farbe, beide Figuren nebeneinander
    koopFarben: function () {
      const spalte = function (nr) {
        const T = Spiel.tasten;
        return farbSpalte(nr, koopWahl, lokaleSpieler.indexOf(nr) >= 0, 'koopFarbe', '',
          '<p class="klein nur-pc-text">' + html(T.text(nr, 'links')) + ' / ' + html(T.text(nr, 'rechts')) + ' wechseln</p>',
          Spiel.speicher.koopAccessoires()[nr], 'koopAccessoire');
      };
      return '<h2>Wer hat welche Farbe?</h2>' +
        '<div class="farbwahl-zwei">' + spalte(0) + spalte(1) + '</div>' +
        '<p class="farb-meldung" role="status">' + html(farbMeldung) + '</p>' +
        '<div class="knopf-reihe">' + knopf('zuZweit', 'Zurück') + knopf('koopFarbenWeiter', 'Weiter') + '</div>';
    },
    // Story: Level-Auswahl einer Welt (5 Level mit Sternen; gesperrte mit Schloss)
    storyWelt: function () {
      const w = Spiel.STORY.welten[storyWeltNr - 1];
      const level = Spiel.story.weltLevel(storyWeltNr).map(function (l) {
        const sterne = l.stand.sterne.map(function (s) { return s ? '★' : '☆'; }).join('');
        const splitter = l.stand.splitter.map(function (s) { return s ? '✦' : '·'; }).join('');
        const text = l.offen ? '<b>' + l.nr + ' · ' + html(l.name) + '</b><span class="level-info">' + sterne + '  ' + splitter + '</span>'
          : '<b>🔒 ' + l.nr + ' · ' + (l.gibt ? html(l.name) : (l.nr === 5 ? 'Boss' : 'kommt bald')) + '</b>';
        return '<button class="menue-knopf level-knopf"' + (l.offen && !istGast() ? '' : ' disabled') + ' data-aktion="storyLevel" data-wert="' + l.id + '">' + text + '</button>';
      }).join('');
      if (istGast()) {
        return '<h2>' + w.nr + ' · ' + html(w.name) + '</h2>' +
          '<div class="level-liste">' + level + '</div>' + warteAufHost().replace(' …', ' – sie wählt das Level …');
      }
      return '<h2>' + w.nr + ' · ' + html(w.name) + '</h2>' +
        '<p class="klein">★ geschafft · ★ ohne Treffer · ★ schnell genug — ✦ Sternsplitter</p>' +
        '<div class="level-liste">' + level + '</div>' +
        knopf('weltZurueck', 'Zurück zur Insel');
    },
    // Story: Accessoire-Laden – mit Sternsplittern kaufen, dann Lilu oder Blubb anziehen
    storyLaden: function () {
      const st = Spiel.story.kasse;
      const netz = Spiel.online.imSpiel, ich = Spiel.online.meineNr;
      const getragen = netz ? (Spiel.accessoires.netzWahl || [null, null]) : Spiel.speicher.koopAccessoires();
      const farben = Spiel.story.farbIds;
      const waren = Spiel.accessoires.liste.filter(function (a) { return a.frei.laden; }).map(function (a) {
        const frei = Spiel.speicher.istFrei(a.id), preis = a.frei.laden;
        const knoepfe = frei
          ? (netz ? [ich] : [0, 1]).map(function (nr) {
              const an = getragen[nr] === a.id;
              return '<button class="menue-knopf klein-knopf' + (an ? ' an' : '') + '" data-aktion="ladenAnziehen" data-acc="' + a.id + '" data-nr="' + nr + '"' +
                ' style="' + farbStil(farben[nr]) + '" aria-pressed="' + an + '">' + (an ? '✓ ' : '') + C.koop.spieler[nr].name + '</button>';
            }).join('')
          : '<button class="menue-knopf klein-knopf' + (st.splitter >= preis ? '' : ' zu-teuer') + '" data-aktion="ladenKaufen" data-acc="' + a.id + '">Kaufen · ✦ ' + preis + '</button>';
        return '<div class="laden-ware' + (frei ? ' gekauft' : '') + '">' +
          '<canvas class="acc-bild" data-acc-bild="' + a.id + '"' + (frei ? '' : ' data-gesperrt="1"') + ' aria-hidden="true"></canvas>' +
          '<b>' + html(a.name) + '</b>' +
          '<div class="laden-knoepfe">' + knoepfe + '</div>' +
          '</div>';
      }).join('');
      return '<h2>Accessoire-Laden</h2>' +
        '<p class="laden-kasse">' + (netz ? 'Deine Kasse' : 'Eure Kasse') + ': <b>✦ ' + st.splitter + '</b> Sternsplitter</p>' +
        (netz ? '<p class="klein">Jeder kauft mit den Sternsplittern auf seinem eigenen Gerät.</p>' : '') +
        '<div class="farbwahl-zwei">' + [0, 1].map(function (nr) {
          return '<canvas class="vorschau klein" data-vorschau="' + farben[nr] + '" data-accessoire="' + (getragen[nr] || '') + '" aria-hidden="true"></canvas>';
        }).join('') + '</div>' +
        '<div class="laden-waren">' + waren + '</div>' +
        '<p class="farb-meldung" role="status">' + html(ladenMeldung) + '</p>' +
        knopf('ladenZurueck', 'Zurück zur Insel');
    },
    // Story online: einer ist schon aus dem Laden, der andere noch drin
    storyWarten: function () {
      const anderer = C.koop.spieler[1 - Spiel.online.meineNr].name;
      return '<h2>Kurz warten</h2>' +
        '<p class="online-status warte">' + anderer + ' ist noch im Accessoire-Laden …</p>' +
        '<p class="klein">Es geht weiter, sobald ' + anderer + ' zurück auf der Insel ist.</p>';
    },
    modus: function () {
      return '<h2>Wie schwer?</h2>' +
        knopf('waehleModus', 'Mittel', 'mittel') +
        '<p class="klein">Gemütlicher Einstieg, 5 Stufen</p>' +
        knopf('waehleModus', 'Schwer', 'schwer') +
        '<p class="klein">Schneller, mehr Sturmwolken – und es wird heiß!</p>' +
        knopf('zurueckStart', 'Zurück');
    },
    // Erklärung vor dem Spiel: Lilu (bzw. Blubb) erklärt Schritt für Schritt in einer Sprechblase.
    // Sie verschwindet nie von selbst – weiter erst mit "Verstanden!" (zu zweit: beide).
    intro: function () { return erklaerHtml();
    },
    pause: function () {
      const o = Spiel.online;
      if (o.imSpiel) {
        const wer = o.pausiertVon === -2 ? 'Verbindung wieder da!'
          : o.pausiertVon === o.meineNr ? 'Du hast pausiert.'
          : o.pausiertVon >= 0 ? C.koop.spieler[o.pausiertVon].name + ' hat pausiert.' : '';
        return '<h2>Pause</h2>' +
          (wer ? '<p class="pause-wer">' + wer + '</p>' : '') +
          knopf('fortsetzen', 'Weiterspielen') +
          knopf('einstellungen', 'Einstellungen') +
          (o.rolle === 'host' && game().modus !== 'story' ? knopf('stufeNeu', game().modus === 'endlos' ? 'Neu starten' : 'Stufe neu starten') : '') +
          (o.rolle === 'host' && game().modus === 'story' && game().imLevel ? knopf('stufeNeu', 'Level neu starten') + knopf('levelVerlassenOnline', 'Zurück zur Insel') : '') +
          (game().modus === 'story' && game().inSzene ? '<p class="klein">Szene überspringen: beide drücken ✋ (Aktion).</p>' : '') +
          knopf('hauptmenue', 'Spiel verlassen') +
          '<p class="klein">Weiterspielen geht weiter für euch beide.</p>';
      }
      if (game().modus === 'story') {
        return '<h2>Pause</h2>' +
          knopf('fortsetzen', 'Weiterspielen') +
          (game().inSzene ? knopf('szeneUeberspringen', 'Szene überspringen') : '') +
          (game().imLevel ? knopf('stufeNeu', 'Level neu starten') + knopf('levelVerlassen', 'Zurück zur Insel') : '') +
          knopf('einstellungen', 'Einstellungen') +
          knopf('hauptmenue', 'Speichern und zum Hauptmenü');
      }
      return '<h2>Pause</h2>' +
        knopf('fortsetzen', 'Weiterspielen') +
        knopf('einstellungen', 'Einstellungen') +
        knopf('stufeNeu', game().modus === 'endlos' ? 'Neu starten' : 'Stufe neu starten') +
        knopf('hauptmenue', 'Zum Hauptmenü');
    },
    einstellungen: function () {
      const e = Spiel.speicher.daten.einstellungen;
      return '<h2>Einstellungen</h2>' +
        regler('musikLautstaerke', 'Musik-Lautstärke', e.musikLautstaerke) +
        regler('effektLautstaerke', 'Effekt-Lautstärke', e.effektLautstaerke) +
        knopf('musikUmschalten', 'Musik: ' + (e.musikAn ? 'An' : 'Aus')) +
        knopf('hinweiseUmschalten', 'Hinweise im Spiel: ' + (e.hinweise !== false ? 'An' : 'Aus')) +
        '<p class="klein">Hüpfende Pfeile wie „Hol das Eis!“, wenn man etwas zum ersten Mal sieht.</p>' +
        knopf('tastenbelegung', 'Tastenbelegung') +
        knopf('zurueck', 'Zurück');
    },
    // Tasten für "Zu zweit" selbst festlegen: Knopf anklicken, dann neue Taste drücken
    tasten: function () {
      const T = Spiel.tasten;
      let tabelle = '<div class="tasten-tabelle"><span></span>' +
        C.koop.spieler.map(function (sp, nr) { return '<b style="color:' + Spiel.farbwahl.palette(Spiel.speicher.koopFarben()[nr]).ui + '">' + sp.name + '</b>'; }).join('');
      T.AKTIONEN.forEach(function (a) {
        tabelle += '<span class="tasten-aktion">' + T.AKTION_NAMEN[a] + '</span>';
        C.koop.spieler.forEach(function (sp, nr) {
          tabelle += '<button class="menue-knopf taste-knopf" data-aktion="tasteAendern" data-wert="' + nr + ':' + a + '">' +
            html(T.text(nr, a)) + '</button>';
        });
      });
      tabelle += '</div>';
      return '<h2>Tastenbelegung</h2>' +
        '<p class="klein">Für „Zu zweit“: Taste anklicken, dann die neue Taste drücken.</p>' +
        tabelle +
        '<p class="tasten-meldung' + (tastenMeldung.fehler ? ' fehler' : '') + '">' + html(tastenMeldung.text) + '</p>' +
        knopf('tastenStandard', 'Standard wiederherstellen') +
        knopf('zurueckEinstellungen', 'Zurück');
    },
    geschafft: function () {
      const g = game();
      const naechste = g.modusDaten().stufen[g.stufeIndex + 1];   // im Koop mit Titel
      return '<h2>' + (g.stufeIndex + 1) + '. Stufe geschafft!</h2>' +
        '<p>Restzeit-Bonus: ' + g.letzterBonus + ' (' + g.letzteRestzeit + ' s übrig)</p>' +
        '<p>Punkte: ' + g.punkte + '</p>' +
        (istGast() ? warteAufHost() : knopf('weiter', 'Weiter zu Stufe ' + (g.stufeIndex + 2))) +
        (naechste && naechste.titel ? '<p class="klein">Als Nächstes: <b>' + naechste.titel + '</b></p>' : '');
    },
    gameover: function () {
      return '<h1>Game Over</h1>' +
        '<p class="gross">Punkte: ' + game().punkte + '</p>' + rekordZeile() +
        (istGast() ? warteAufHost() : knopf('nochmal', 'Nochmal')) + knopf('hauptmenue', 'Zum Hauptmenü');
    },
    // Endlos: Game Over mit Höhe, Punkten und Rekord
    endlosEnde: function () {
      const g = game(), r = Spiel.speicher.endlosRekord(g.art);
      const rekord = endlosNeu.punkte || endlosNeu.hoehe
        ? '<p class="rekord">★ Neuer Rekord' + (endlosNeu.punkte && endlosNeu.hoehe ? '' : endlosNeu.hoehe ? ' (Höhe)' : ' (Punkte)') + '! ★</p>'
        : '<p class="rekord">Rekord: ' + r.hoehe.toLocaleString('de-DE') + ' m · ' + r.punkte.toLocaleString('de-DE') + ' Punkte</p>';
      return '<h1>Game Over</h1>' +
        '<p class="endlos-hoehe">' + g.hoehe.toLocaleString('de-DE') + ' m</p>' +
        '<p class="gross">Punkte: ' + g.punkte.toLocaleString('de-DE') + '</p>' + rekord +
        (g.geschummelt ? '<p class="klein">Test-Spiel – zählt nicht für den Rekord.</p>' : '') +
        (istGast() ? warteAufHost() : knopf('nochmal', 'Nochmal')) + knopf('hauptmenue', 'Zum Hauptmenü');
    },
    // Neues Accessoire freigeschaltet: die eigene Figur trägt es schon, rundherum Glitzer
    belohnung: function () {
      const a = Spiel.accessoires.info(belohnung);
      const farbe = Spiel.speicher.farbe();
      let glitzer = '';
      for (let i = 0; i < 14; i++) {
        glitzer += '<span class="glitzer" style="--x:' + ((i * 37) % 100) + '%;--y:' + ((i * 53 + 11) % 90) + '%;--v:' + (i % 7) * 0.23 + 's"></span>';
      }
      return '<div class="belohnung">' + glitzer +
        '<p class="untertitel">Neues Accessoire!</p>' +
        '<h1>' + html(a.name) + '</h1>' +
        '<canvas class="vorschau belohnung-vorschau" data-vorschau="' + farbe + '" data-accessoire="' + a.id + '" style="' + farbStil(farbe) + '" aria-hidden="true"></canvas>' +
        '<p class="klein">' + html(a.hinweis.replace(/.$/, '')) + ' – geschafft! Du findest es unter „Aussehen“.</p>' +
        knopf('belohnungAnziehen', 'Gleich anziehen') +
        knopf('belohnungWeiter', 'Weiter') +
        '</div>';
    },
    gewonnen: function () {
      const satz = game().modus === 'koop' ? 'Graf Gewitter ist zerplatzt – das Sternenlicht leuchtet wieder!' : 'Das Sternenlicht leuchtet wieder!';
      return '<p class="untertitel">' + satz + '</p>' +
        '<h1>Gewonnen!</h1>' +
        '<p class="gross">Punkte: ' + game().punkte + '</p>' + rekordZeile() +
        (istGast() ? warteAufHost() : knopf('nochmal', 'Nochmal')) + knopf('hauptmenue', 'Zum Hauptmenü');
    },
  };

  /** Intro vor einem Koop-Spiel: Geschichte, Regeln und die Tasten beider Spieler. */
  /** Kurzer Text für den Rekord im Endlos-Modus ("Rekord 230 m"). */
  function endlosRekordText(art) {
    const r = Spiel.speicher.endlosRekord(art);
    return r.hoehe > 0 ? 'Rekord ' + r.hoehe.toLocaleString('de-DE') + ' m' : 'Neu!';
  }

  /* ---------- Spiel laden ---------- */
  // Symbol und Farbe pro Modus (Farbe über die CSS-Klasse modus-...)
  const MODUS_SYMBOL = { mittel: '⭐', schwer: '🔥', koop: '🤝' };

  /** Alle vorhandenen Spielstände, der zuletzt gespielte zuerst. */
  function spielstaende() {
    return Spiel.SPEICHER_MODI
      .map(function (m) { return { modus: m, stand: Spiel.speicher.spielstand(m) }; })
      .concat([{ modus: 'story', stand: Spiel.speicher.story() }])
      .filter(function (s) { return s.stand; })
      .sort(function (a, b) { return (b.stand.zeit || 0) - (a.stand.zeit || 0); });
  }

  /** "heute, 14:20" / "gestern, 9:05" / "3. Dez., 18:40" (mit Jahr, wenn nicht dieses Jahr). */
  function wannGespielt(zeit) {
    if (!zeit) return '';
    const d = new Date(zeit), jetzt = new Date();
    const uhr = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    const tag = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    const tage = Math.round((tag(jetzt) - tag(d)) / 86400000);
    if (tage === 0) return 'heute, ' + uhr;
    if (tage === 1) return 'gestern, ' + uhr;
    const MONATE = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
    return d.getDate() + '. ' + MONATE[d.getMonth()] + (d.getFullYear() !== jetzt.getFullYear() ? ' ' + d.getFullYear() : '') + ', ' + uhr;
  }

  function spielstandKarte(s) {
    const m = s.modus, st = s.stand;
    const name = m === 'story' ? 'Story' : Spiel.modusDaten(m).name;
    if (loeschFrage === m) {
      return '<div class="spielstand-karte modus-' + m + ' frage">' +
        '<p>Spielstand <b>' + name + '</b> wirklich löschen?</p>' +
        '<div class="frage-knoepfe">' +
          '<button class="menue-knopf" data-aktion="loeschenNein">Nein</button>' +
          '<button class="menue-knopf loeschen-ja" data-aktion="loeschenJa" data-modus="' + m + '">Ja, löschen</button>' +
        '</div></div>';
    }
    if (m === 'story') return storyKarte(st);
    const gesamt = Spiel.modusDaten(m).stufen.length;
    const anteil = Math.round((st.stufe + 1) / gesamt * 100);
    const wann = wannGespielt(st.zeit);
    return '<div class="spielstand-karte modus-' + m + '">' +
      '<button class="spielstand-laden" data-aktion="weiterspielen" data-modus="' + m + '" aria-label="Weiterspielen: ' +
        name + ', Stufe ' + (st.stufe + 1) + ' von ' + gesamt + ', ' + herzenText(st.leben) + ', ' + st.punkte + ' Punkte">' +
        '<span class="spielstand-symbol" aria-hidden="true">' + MODUS_SYMBOL[m] + '</span>' +
        '<span class="spielstand-info">' +
          '<span class="spielstand-kopf"><b>' + name + '</b><span>Stufe ' + (st.stufe + 1) + ' von ' + gesamt + '</span></span>' +
          '<span class="spielstand-balken"><span style="width:' + anteil + '%"></span></span>' +
          '<span class="spielstand-details"><span class="herzen">' + herzenHtml(st.leben) + '</span> · ' +
            st.punkte.toLocaleString('de-DE') + ' Punkte' + (wann ? ' · ' + wann : '') + '</span>' +
        '</span>' +
      '</button>' +
      '<button class="spielstand-loeschen" data-aktion="loeschFrage" data-modus="' + m + '" aria-label="Spielstand ' + name + ' löschen" title="Löschen">🗑</button>' +
      '</div>';
  }

  /** Online-Lobby: Text für "Story weiterspielen". */
  function storyStandText(info) {
    const w = Spiel.STORY.welten[info.welt - 1];
    return '✦ Story weiterspielen: Welt ' + w.nr + ' · ' + info.level + ' Level · ✦ ' + info.splitter;
  }

  /** Spielstand-Karte der Story: Welt, Level, Sternsplitter. */
  function storyKarte(st) {
    let level = 0, sterne = 0;
    Object.keys(st.levels).forEach(function (k) {
      if (st.levels[k].sterne[0]) level++;
      sterne += st.levels[k].sterne.filter(Boolean).length;
    });
    const welt = Spiel.STORY.welten[Math.min(5, st.freiBis) - 1];
    const wann = wannGespielt(st.zeit);
    return '<div class="spielstand-karte modus-story">' +
      '<button class="spielstand-laden" data-aktion="weiterspielen" data-modus="story" aria-label="Weiterspielen: Story, Welt ' +
        welt.nr + ' ' + html(welt.name) + ', ' + st.splitter + ' Sternsplitter">' +
        '<span class="spielstand-symbol" aria-hidden="true">✦</span>' +
        '<span class="spielstand-info">' +
          '<span class="spielstand-kopf"><b>Story</b><span>Welt ' + welt.nr + ': ' + html(welt.name) + '</span></span>' +
          '<span class="spielstand-balken"><span style="width:' + Math.round(level / 25 * 100) + '%"></span></span>' +
          '<span class="spielstand-details">' + level + ' von 25 Leveln · ★ ' + sterne + ' · ✦ ' + st.splitter + (wann ? ' · ' + wann : '') + '</span>' +
        '</span>' +
      '</button>' +
      '<button class="spielstand-loeschen" data-aktion="loeschFrage" data-modus="story" aria-label="Spielstand Story löschen" title="Löschen">🗑</button>' +
      '</div>';
  }

  // Text sicher ins HTML einsetzen (eine Taste kann z. B. "<" heißen)
  /** Herzen eines Spielstands als HTML. Koop: eine Reihe pro Spieler in seiner Farbe. */
  function herzenHtml(leben, farben) {
    const reihe = function (n) { return '♥'.repeat(Math.max(0, Math.min(10, Math.floor(Number(n) || 0)))); };
    if (!Array.isArray(leben)) return reihe(leben);
    const f = farben || Spiel.speicher.koopFarben();
    return leben.slice(0, 2).map(function (n, nr) {
      return '<span style="color:' + Spiel.farbwahl.palette(f[nr]).ui + '">' + (reihe(n) || '👻') + '</span>';
    }).join(' ');
  }
  /** Herzen als Text für Vorlesen (aria-label). */
  function herzenText(leben) {
    if (!Array.isArray(leben)) return leben + ' Leben';
    return C.koop.spieler.map(function (s, nr) { return s.name + ' ' + (leben[nr] || 0); }).join(', ') + ' Herzen';
  }

  function html(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- Farbwahl ---------- */
  // CSS-Variablen einer Farbe: --f = kräftige Farbe, --h = Haut, --b = Bauch
  function farbStil(id) {
    const P = Spiel.farbwahl.palette(id);
    return '--f:' + P.ui + ';--h:' + P.haut + ';--b:' + P.bauch;
  }

  /**
   * Fünf runde Farbknöpfe. nr = Spieler (-1 = Einzelspiel), gewaehlt = aktuelle Farbe,
   * istBelegt(f) = hat der ANDERE Spieler diese Farbe? (dann ausgegraut mit Schloss)
   */
  function farbKnoepfe(aktion, nr, gewaehlt, istBelegt, bedienbar) {
    return '<div class="farb-knoepfe">' + C.farben.map(function (P) {
      const belegt = istBelegt(P.id);
      const an = P.id === gewaehlt;
      const titel = P.name + (belegt ? ' (schon vergeben)' : '');
      return '<button class="farb-knopf' + (an ? ' gewaehlt' : '') + (belegt ? ' belegt' : '') + '"' +
        ' data-aktion="' + aktion + '" data-farbe="' + P.id + '" data-nr="' + nr + '"' +
        ' style="' + farbStil(P.id) + '" title="' + titel + '" aria-label="' + titel + '"' +
        ' aria-pressed="' + an + '"' + (belegt ? ' aria-disabled="true"' : '') +
        (bedienbar ? '' : ' disabled') + '></button>';
    }).join('') + '</div>';
  }

  /**
   * Eine Spalte der Koop-Farbwahl: Name, Vorschau, Farbname, 5 Farbknöpfe.
   * wahl = Farben beider Spieler, bedienbar = darf an diesem Gerät gewählt werden.
   */
  function farbSpalte(nr, wahl, bedienbar, aktion, nameZusatz, zusatz, acc, accAktion) {
    const id = wahl[nr];
    return '<div class="farbwahl-spieler" style="' + farbStil(id) + '">' +
      '<h3>' + C.koop.spieler[nr].name + nameZusatz + '</h3>' +
      '<canvas class="vorschau" data-vorschau="' + id + '" data-accessoire="' + (acc || '') + '" style="' + farbStil(id) + '" aria-hidden="true"></canvas>' +
      '<p class="farb-name">' + Spiel.farbwahl.palette(id).name + '</p>' +
      farbKnoepfe(aktion, nr, id, function (f) { return Spiel.farbwahl.belegt(wahl, nr, f); }, bedienbar) +
      // Accessoire: wer hier wählt, sieht die Knöpfe; online sieht man beim anderen nur den Namen
      (bedienbar ? accKnoepfe(accAktion, nr, acc, true)
                 : '<p class="acc-name klein">' + (acc ? html(Spiel.accessoires.info(acc).name) : 'Ohne Accessoire') + '</p>') +
      zusatz +
      '</div>';
  }

  /**
   * Accessoire-Knöpfe: "Ohne" + eins pro Accessoire. Gesperrte sind eine dunkle
   * Silhouette mit Schloss; antippen zeigt, wie man sie bekommt.
   * nr = Spieler (-1 = Einzelspiel), gewaehlt = id oder null.
   */
  function accKnoepfe(aktion, nr, gewaehlt) {
    const ids = [null].concat(Spiel.accessoires.liste.map(function (a) { return a.id; }));
    const knoepfe = ids.map(function (id) {
      const info = id && Spiel.accessoires.info(id);
      const frei = !id || Spiel.speicher.istFrei(id);
      const an = (gewaehlt || null) === id;
      const titel = !id ? 'Ohne Accessoire' : frei ? info.name : info.name + ' – gesperrt: ' + info.hinweis;
      return '<button class="acc-knopf' + (an ? ' gewaehlt' : '') + (frei ? '' : ' gesperrt') + '"' +
        ' data-aktion="' + aktion + '" data-acc="' + (id || '') + '" data-nr="' + nr + '"' +
        ' title="' + html(titel) + '" aria-label="' + html(titel) + '" aria-pressed="' + an + '"' + (frei ? '' : ' aria-disabled="true"') + '>' +
        (id ? '<canvas class="acc-bild" data-acc-bild="' + id + '"' + (frei ? '' : ' data-gesperrt="1"') + ' aria-hidden="true"></canvas>'
            : '<span class="acc-ohne" aria-hidden="true">✕</span>') +
        '</button>';
    });
    const m = accMeldung && accMeldung.nr === nr ? accMeldung.text : '';
    const name = gewaehlt ? Spiel.accessoires.info(gewaehlt).name : 'Ohne Accessoire';
    return '<div class="acc-knoepfe">' + knoepfe.join('') + '</div>' +
      '<p class="acc-name' + (m ? ' acc-hinweis' : '') + '" role="status">' + html(m || name) + '</p>';
  }

  /** Accessoire-Knopf gedrückt: gesperrt -> Hinweis zeigen, sonst wählen (setze(id)). */
  function accessoireGedrueckt(k, setze, bildschirm) {
    const nr = Number(k.dataset.nr), id = k.dataset.acc || null;
    if (id && !Spiel.speicher.istFrei(id)) {
      const info = Spiel.accessoires.info(id);
      accMeldung = { nr: nr, text: '🔒 ' + info.name + ': ' + info.hinweis };
    } else {
      accMeldung = null;
      setze(nr, id);
    }
    if (bildschirm) zeige(bildschirm);
    fokussiere('.acc-knopf[data-nr="' + nr + '"][data-acc="' + (id || '') + '"]');
  }

  /** Nach einer Änderung neu aufbauen und den Fokus auf denselben Farbknopf legen. */
  function zeigeFarbwahl(name, nr, id) {
    zeige(name);
    fokussiere('.farb-knopf[data-nr="' + nr + '"][data-farbe="' + id + '"]');
  }

  /** Koop: Spieler nr möchte Farbe id (dieselbe Regel gilt später in der Online-Lobby). */
  function koopFarbeSetzen(nr, id) {
    const r = Spiel.farbwahl.waehle(koopWahl, nr, id);
    if (r.ok) {
      koopWahl = r.wahlen;
      Spiel.speicher.setzeKoopFarben(koopWahl);
      farbMeldung = '';
    } else {
      const anderer = koopWahl.indexOf(id);
      farbMeldung = anderer >= 0 ? Spiel.farbwahl.palette(id).name + ' hat schon ' + C.koop.spieler[anderer].name + '.' : r.grund;
    }
    return r.ok;
  }

  /* Vorschau: Die Figur steht auf einem kleinen Bild, blinzelt, wackelt mit
     den Kiemen und schaut ab und zu in die andere Richtung. Läuft nur,
     solange ein Bildschirm mit Vorschau offen ist. */
  let vorschauLaeuft = false;
  function starteVorschau() {
    if (vorschauLaeuft) return;
    vorschauLaeuft = true;
    requestAnimationFrame(vorschauBild);
  }
  function vorschauBild(jetzt) {
    const flaechen = ebene.querySelectorAll('canvas[data-vorschau]');
    if (!flaechen.length && !ebene.querySelector('canvas[data-kopf], canvas[data-bild]')) { vorschauLaeuft = false; return; }
    ebene.querySelectorAll('canvas[data-bild]').forEach(function (c) { maleErklBild(c, jetzt / 1000); });
    flaechen.forEach(function (c, i) { maleVorschau(c, c.dataset.vorschau, jetzt / 1000 + i * 1.3, c.dataset.accessoire || null); });
    ebene.querySelectorAll('canvas[data-acc-bild]').forEach(function (c) { maleAccBild(c, jetzt / 1000); });
    ebene.querySelectorAll('canvas[data-kopf]').forEach(function (c) { maleKopf(c, jetzt / 1000); });
    requestAnimationFrame(vorschauBild);
  }
  function maleVorschau(c, id, t, acc) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const b = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!b || !h) return;
    if (c.width !== b || c.height !== h) { c.width = b; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, b, h);
    const s = h / 35;                                   // die Figur ist etwa 26 Einheiten hoch (+ Platz für einen Hut)
    const blick = Math.floor(t / 2.6) % 2 === 0 ? 1 : -1;
    ctx.setTransform(s, 0, 0, s, b / 2 + 2 * s * blick, h - 3 * s);
    // Schatten am Boden
    ctx.fillStyle = 'rgba(10, 5, 30, 0.35)';
    ctx.beginPath(); ctx.ellipse(-2 * blick, 0.6, 11, 2, 0, 0, Math.PI * 2); ctx.fill();
    const P = Spiel.farbwahl.palette(id);
    Spiel.mal.figurMitSchein(ctx, { pose: 'stehen', blick: blick, vy: 0, phase: 0, zeit: t, farben: P, haut: P.haut, bauch: P.bauch, accessoire: acc });
  }
  // Hauptmenü-Knopf "Aussehen": nur der Kopf der Figur (mit Accessoire), groß im runden Knopf
  /** Kleines Bild in der Erklärung (Eiswaffel, Schloss, ...; siehe erklaerung.js). */
  function maleErklBild(c, t) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const b = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!b || !h) return;
    if (c.width !== b || c.height !== h) { c.width = b; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, b, h);
    Spiel.erklaerBild(ctx, c.dataset.bild, b / 2, h / 2, Math.min(b, h) * 0.9, t);
  }

  function maleKopf(c, t) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const b = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!b || !h) return;
    if (c.width !== b || c.height !== h) { c.width = b; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, b, h);
    const s = h / 24;
    ctx.setTransform(s, 0, 0, s, b / 2 - 2.5 * s, h * 0.5 + 15 * s);
    const P = Spiel.farbwahl.palette(c.dataset.kopf);
    Spiel.mal.figurMitSchein(ctx, { pose: 'stehen', blick: 1, vy: 0, phase: 0, zeit: t, farben: P, haut: P.haut, bauch: P.bauch, accessoire: c.dataset.accessoire || null });
  }
  // Kleines Bild in einem Accessoire-Knopf (gesperrt = dunkle Silhouette)
  function maleAccBild(c, t) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const b = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!b || !h) return;
    if (c.width !== b || c.height !== h) { c.width = b; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, b, h);
    Spiel.accessoires.maleSymbol(ctx, c.dataset.accBild, b, h, t, !!c.dataset.gesperrt);
  }

  function regler(name, text, wert) {
    return '<label class="regler">' + text + ' <span>' + Math.round(wert * 100) + ' %</span>' +
      '<input type="range" min="0" max="100" step="5" value="' + Math.round(wert * 100) + '" data-einstellung="' + name + '">' +
      '</label>';
  }

  /* ---------- Was die Knöpfe tun ---------- */
  const AKTIONEN = {
    neuesSpiel: function () { vollbild(); zeige('modus'); },
    // Modus gewählt -> erst das Intro (Kulisse schon im Look des Modus), dann Stufe 1
    waehleModus: function (k) {
      vollbild();
      introModus = k.dataset.modus;
      Spiel.setzeAktivesSpiel(Spiel.game);
      game().zeigeKulisse(introModus);
      zeigeIntro();
    },
    zuZweit: function () { vollbild(); zeige('koop'); },
    endlos: function () { vollbild(); introModus = 'endlos'; zeigeIntro(); },
    koopEndlos: function () { koopZiel = 'endlos'; zeigeKoopFarben(); },
    // "Auf diesem Gerät" -> erst die Farbwahl, dann das Intro
    koopStarten: function () { koopZiel = 'geschichte'; zeigeKoopFarben(); },
    koopStory: function () { koopZiel = 'story'; zeigeKoopFarben(); },
    szeneUeberspringen: function () { Spiel.story.szeneUeberspringen(); schliessen(); },
    ladenKaufen: function (k) {
      const r = Spiel.story.kaufe(k.dataset.acc);
      ladenMeldung = r.ok ? '✨ ' + Spiel.accessoires.info(k.dataset.acc).name + ' gekauft! ' + (Spiel.online.imSpiel ? 'Zieh es gleich an!' : 'Wer soll es tragen?') : r.grund;
      zeige('storyLaden');
      fokussiere('[data-aktion="ladenAnziehen"][data-acc="' + k.dataset.acc + '"]') ;
    },
    ladenAnziehen: function (k) {
      const nr = Number(k.dataset.nr), id = k.dataset.acc;
      if (Spiel.online.imSpiel) {
        if (nr !== Spiel.online.meineNr) return;
        const w = Spiel.accessoires.netzWahl || [null, null];
        Spiel.online.accessoireImSpiel(w[nr] === id ? null : id);
        ladenMeldung = '';
        zeige('storyLaden');
        fokussiere('[data-aktion="ladenAnziehen"][data-acc="' + id + '"][data-nr="' + nr + '"]');
        return;
      }
      // nochmal tippen = wieder ausziehen
      Spiel.speicher.setzeKoopAccessoire(nr, Spiel.speicher.koopAccessoires()[nr] === id ? null : id);
      ladenMeldung = '';
      zeige('storyLaden');
      fokussiere('[data-aktion="ladenAnziehen"][data-acc="' + id + '"][data-nr="' + nr + '"]');
    },
    storyLevel: function (k) { Spiel.story.starteLevel(k.dataset.wert); schliessen(); Spiel.online.leereGastEingabe(); },
    weltZurueck: function () { if (istGast()) return; schliessen(); Spiel.online.leereGastEingabe(); },
    levelVerlassenOnline: function () { Spiel.story.levelVerlassen(); Spiel.online.weiter(); schliessen(); },
    levelVerlassen: function () { Spiel.story.levelVerlassen(); schliessen(); },
    ladenZurueck: function () {
      ladenMeldung = '';
      Spiel.story.ladenZu();
      const o = Spiel.online;
      if (o.imSpiel && o.rolle === 'gast') {
        o.gastLadenZu();
        if (storyHostMenue === 'storyLaden') { zeige('storyWarten'); return; }   // Lilu ist noch im Laden
      }
      if (o.imSpiel && o.rolle === 'host' && o.gastImLaden) { zeige('storyWarten'); return; }   // Blubb ist noch im Laden
      schliessen();
      o.leereGastEingabe();
    },
    koopFarbe: function (k) {
      const nr = Number(k.dataset.nr), id = k.dataset.farbe;
      koopFarbeSetzen(nr, id);
      zeigeFarbwahl('koopFarben', nr, id);
    },
    koopFarbenWeiter: function () {
      Spiel.speicher.setzeKoopFarben(koopWahl);
      if (koopZiel === 'story') { Spiel.story.starte(); schliessen(); return; }   // die Anfangs-Szene ist das Intro
      introModus = koopZiel === 'endlos' ? 'endlosKoop' : 'koop';
      zeigeIntro();
    },
    aussehen: function () { accMeldung = null; zeige('aussehen'); fokussiere('.farb-knopf.gewaehlt'); },
    belohnungAnziehen: function () {
      Spiel.speicher.setzeAccessoire(belohnung);   // eigene Figur (auch online)
      // zu zweit am selben Gerät: Lilu bekommt es (ändern geht in der Farbwahl)
      if (game().zuZweit && !Spiel.online.lobby) Spiel.speicher.setzeKoopAccessoire(0, belohnung);
      zeigeNaechsteBelohnung();
    },
    belohnungWeiter: function () { zeigeNaechsteBelohnung(); },
    accessoireWaehlen: function (k) { accessoireGedrueckt(k, function (nr, id) { Spiel.speicher.setzeAccessoire(id); }, 'aussehen'); },
    koopAccessoire: function (k) { accessoireGedrueckt(k, function (nr, id) { Spiel.speicher.setzeKoopAccessoire(nr, id); }, 'koopFarben'); },
    lobbyAccessoire: function (k) {
      if (Number(k.dataset.nr) !== Spiel.online.meineNr) return;
      // Wählen schickt es an den anderen und baut die Lobby neu auf; gesperrt -> nur Hinweis zeigen
      const gesperrt = k.dataset.acc && !Spiel.speicher.istFrei(k.dataset.acc);
      accessoireGedrueckt(k, function (nr, id) { Spiel.online.accessoireWaehlen(id); }, gesperrt ? 'lobby' : null);
    },
    farbeWaehlen: function (k) {
      Spiel.speicher.setzeFarbe(k.dataset.farbe);
      zeigeFarbwahl('aussehen', -1, k.dataset.farbe);
    },
    anleitung: function () { introModus = null; zeigeIntro(); },
    introWeiter: function () { weiterNachIntro(); },
    zurueckStart: function () { loeschFrage = null; zeige('start'); },
    spielLaden: function () { loeschFrage = null; zeige('laden'); },
    loeschFrage: function (k) { loeschFrage = k.dataset.modus; zeige('laden', 'loeschenNein'); },
    loeschenNein: function () {
      const m = loeschFrage;
      loeschFrage = null;
      zeige('laden');
      fokussiere('[data-aktion="loeschFrage"][data-modus="' + m + '"]');
    },
    loeschenJa: function (k) {
      if (k.dataset.modus === 'story') Spiel.speicher.loescheStory();
      else Spiel.speicher.loescheSpielstand(k.dataset.modus);
      loeschFrage = null;
      // Keine Spielstände mehr -> zurück ins Hauptmenü (dort gibt es dann auch kein "Spiel laden" mehr)
      if (spielstaende().length) zeige('laden'); else zeige('start');
    },
    weiterspielen: function (k) {
      // Am Anfang der gespeicherten Stufe, mit genau den gespeicherten Leben und Punkten
      const modus = k.dataset.modus;
      if (modus === 'story') { vollbild(); Spiel.story.starte(); schliessen(); return; }
      const stand = Spiel.speicher.spielstand(modus);
      if (!stand) { zeigeStart(); return; }
      vollbild();
      if (modus === 'koop') Spiel.koop.fortsetzen(modus, stand);   // schaltet selbst auf das Koop-Spiel um
      else { Spiel.setzeAktivesSpiel(Spiel.game); Spiel.game.fortsetzen(modus, stand); }
      schliessen();
    },
    einstellungen: function () { vorEinstellungen = aktuell; zeige('einstellungen'); },
    zurueck: function () { zeige(vorEinstellungen || 'start'); },
    erklWeiter: function () { erklDruck(-1); },
    erklOk: function (k) { erklDruck(Number(k.dataset.nr) || 0); },
    hinweiseUmschalten: function () {
      Spiel.speicher.setzeEinstellung('hinweise', !Spiel.hinweise.an());
      zeige('einstellungen', 'hinweiseUmschalten');
    },
    musikUmschalten: function () {
      const e = Spiel.speicher.daten.einstellungen;
      Spiel.speicher.setzeEinstellung('musikAn', !e.musikAn);
      if (Spiel.beiEinstellungen) Spiel.beiEinstellungen();
      zeige('einstellungen', 'musikUmschalten');
    },
    tastenbelegung: function () { warteAufTaste = null; tastenMeldung = { text: '', fehler: false }; zeige('tasten'); },
    zurueckEinstellungen: function () { warteAufTaste = null; zeige('einstellungen', 'tastenbelegung'); },
    tasteAendern: function (k) {
      const teile = k.dataset.wert.split(':');
      warteAufTaste = { nr: Number(teile[0]), aktion: teile[1] };
      ebene.querySelectorAll('.taste-knopf.wartet').forEach(function (x) {
        x.classList.remove('wartet');
        const t = x.dataset.wert.split(':');
        x.textContent = Spiel.tasten.text(Number(t[0]), t[1]);
      });
      k.classList.add('wartet');
      k.textContent = '…';
      const m = ebene.querySelector('.tasten-meldung');
      m.classList.remove('fehler');
      m.textContent = 'Jetzt die neue Taste für ' + C.koop.spieler[warteAufTaste.nr].name + ' – ' +
        Spiel.tasten.AKTION_NAMEN[warteAufTaste.aktion] + ' drücken (Esc = abbrechen)';
    },
    tastenStandard: function () {
      warteAufTaste = null;
      Spiel.tasten.zuruecksetzen();
      tastenMeldung = { text: 'Standard-Tasten wiederhergestellt.', fehler: false };
      zeige('tasten', 'tastenStandard');
    },
    fortsetzen: function () { Spiel.online.weiter(); schliessen(); },
    stufeNeu: function () { game().stufeNeuStarten(); Spiel.online.weiter(); schliessen(); },
    hauptmenue: function () { merkeRekord(); if (game().modus === 'story') Spiel.story.verlassen(); zeigeStart(); },   // zeigeStart beendet auch ein Online-Spiel

    /* ---------- Online ---------- */
    online: function () { vollbild(); Spiel.online.verlassen(); zeige('online'); },
    onlineErstellen: function () { teilenMeldung = ''; Spiel.online.erstellen(); zeige('onlineErstellen'); },
    onlineBeitreten: function () {
      Spiel.online.verlassen();
      Spiel.online.fehler = '';
      zeige('onlineBeitreten');
      fokussiere('#code-eingabe');
    },
    beitretenLos: function () {
      const feld = ebene.querySelector('#code-eingabe');
      if (feld) codeEingabe = feld.value;
      if (!Spiel.netz.normalisiere(codeEingabe)) {
        Spiel.online.fehler = codeEingabe.trim() ? 'Der Code hat 4 Buchstaben und 4 Zahlen, z. B. KAMU-4827.' : 'Bitte gib den Code ein, den du bekommen hast.';
        zeige('onlineBeitreten');
        fokussiere('#code-eingabe');
        return;
      }
      codeEingabe = Spiel.netz.normalisiere(codeEingabe);
      Spiel.online.beitreten(codeEingabe);
      zeige('onlineBeitreten');
    },
    onlineVerlassen: function () { Spiel.online.verlassen(); Spiel.online.fehler = ''; zeige('online'); },
    onlineAufgeben: function () { Spiel.online.verlassen(); zeigeStart(); },
    codeTeilen: function () { teileCode(); },
    lobbyFarbe: function (k) {
      Spiel.online.farbeWaehlen(k.dataset.farbe);
      fokussiere('.farb-knopf[data-nr="' + k.dataset.nr + '"][data-farbe="' + k.dataset.farbe + '"]');
    },
    onlineBereit: function () { Spiel.online.bereitUmschalten(); fokussiere('[data-aktion="onlineBereit"]'); },
    lobbyAuswahl: function (k) { Spiel.online.auswahlSetzen(k.dataset.wert); fokussiere('[data-aktion="lobbyAuswahl"][data-wert="' + k.dataset.wert + '"]'); },
    onlineStarten: function () { vollbild(); Spiel.online.starten(); },
    testStufen: function () { zeige('testStufen'); },
    testStart: function (k) { testStarte(k.dataset.modus, Number(k.dataset.wert)); },
    weiter: function () { game().starteStufe(game().stufeIndex + 1); schliessen(); },
    nochmal: function () { endlosNeu = { punkte: false, hoehe: false }; game().neuesSpiel(game().modus); schliessen(); },
  };

  function zeigeKoopFarben() {
    vollbild();
    koopWahl = Spiel.speicher.koopFarben();
    lokaleSpieler = [0, 1];
    farbMeldung = '';
    accMeldung = null;
    zeige('koopFarben');
    fokussiere('.farb-knopf[data-nr="0"].gewaehlt');
  }

  /* ---------- Öffnen / Schließen ---------- */
  /* Symbol-Knopf: Am PC erscheint der Text beim Drüberfahren (CSS :hover).
     Am Handy gibt es kein Drüberfahren – dort zeigt kurzes Antippen erst den Text
     und öffnet den Bildschirm einen Augenblick später. */
  function symbolKnopfVerbinden(k) {
    let finger = false;
    k.addEventListener('pointerdown', function (e) { finger = e.pointerType !== 'mouse'; });
    k.addEventListener('click', function () {
      if (!finger) { AKTIONEN[k.dataset.aktion](k); return; }
      if (k.classList.contains('tipp-an')) return;
      k.classList.add('tipp-an');
      setTimeout(function () { if (k.isConnected) AKTIONEN[k.dataset.aktion](k); }, 450);
    });
  }

  function zeige(name, fokusAktion) {
    aktuell = name;
    ebene.innerHTML = '<div class="karte">' + VORLAGEN[name]() + '</div>';
    ebene.hidden = false;
    ebene.className = 'menue-' + name;

    ebene.querySelectorAll('[data-aktion]').forEach(function (k) {
      if (k.classList.contains('symbol-knopf')) { symbolKnopfVerbinden(k); return; }
      k.addEventListener('click', function () { AKTIONEN[k.dataset.aktion](k); });
    });
    ebene.querySelectorAll('[data-einstellung]').forEach(function (r) {
      r.addEventListener('input', function () {
        const wert = Number(r.value) / 100;
        Spiel.speicher.setzeEinstellung(r.dataset.einstellung, wert);
        r.previousElementSibling.textContent = Math.round(wert * 100) + ' %';
        if (Spiel.beiEinstellungen) Spiel.beiEinstellungen();
        if (r.dataset.einstellung === 'effektLautstaerke' && Spiel.sound) Spiel.sound.eis(); // Hörprobe
      });
    });

    if (ebene.querySelector('canvas[data-vorschau], canvas[data-kopf], canvas[data-bild]')) starteVorschau();

    // Online: Raum-Code-Feld (Großbuchstaben, Enter = Beitreten)
    const codeFeld = ebene.querySelector('#code-eingabe');
    if (codeFeld) {
      codeFeld.addEventListener('input', function () {
        const pos = codeFeld.selectionStart;
        codeFeld.value = codeFeld.value.toUpperCase();
        codeFeld.setSelectionRange(pos, pos);
        codeEingabe = codeFeld.value;
      });
      codeFeld.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); AKTIONEN.beitretenLos(); }
      });
    }

    // Fokus auf den ersten (oder gewünschten) Eintrag -> Tastatur-Bedienung
    const ziel = (fokusAktion && ebene.querySelector('[data-aktion="' + fokusAktion + '"]')) || fokusierbare()[0];
    if (ziel) ziel.focus({ preventScroll: true });
  }

  function fokussiere(auswahl) {
    const el = ebene.querySelector(auswahl);
    if (el) el.focus({ preventScroll: true });
  }

  function schliessen() {
    aktuell = null;
    ebene.hidden = true;
    ebene.innerHTML = '';
    Spiel.eingabe.leeren();       // gedrückte Tasten aus dem Menü nicht ins Spiel mitnehmen
    Spiel.koopEingabe.leeren();
    letzterZustand = game().zustand;
  }

  /* ---------- Accessoires freischalten ----------
     Erst alle neuen Accessoires zeigen (je ein Belohnungs-Bildschirm), dann
     den eigentlichen Bildschirm (gewonnen, Game Over ...). */
  function zeigeMitBelohnung(name) {
    nachBelohnung = name;
    zeigeNaechsteBelohnung();
  }
  function zeigeNaechsteBelohnung() {
    belohnung = Spiel.accessoires.nimmNeues();
    if (belohnung) {
      zeige('belohnung', 'belohnungWeiter');
      if (Spiel.sound) Spiel.sound.freigeschaltet();
    } else if (nachBelohnung) {
      const name = nachBelohnung;
      nachBelohnung = null;
      zeige(name);
    } else schliessen();
  }

  // Kleiner Hinweis oben im Spiel (z. B. "Neues Accessoire!"), verschwindet von selbst
  function kurzHinweis(text) {
    const el = document.createElement('div');
    el.className = 'kurz-hinweis';
    el.setAttribute('role', 'status');
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 3600);
  }

  // Endlos-Modus: alle 100 m prüfen, ob ein Accessoire frei wird (Schal 500 m, Brille 1000 m)
  Spiel.beiEndlosEreignis = function (e, endlos) {
    if (e.typ !== 'meilenstein' || !endlos.aktiv || endlos.geschummelt || !endlos.daten) return;
    const meter = endlos.daten.meilenstein * C.endlos.meilenstein;
    Spiel.accessoires.beiHoehe(meter).forEach(function (id) {
      kurzHinweis('✨ Neues Accessoire: ' + Spiel.accessoires.info(id).name + '!');
      if (Spiel.sound) Spiel.sound.freigeschaltet();
    });
  };

  /** Highscore merken – aber nicht, wenn mit Debug-Tasten geschummelt wurde. */
  function merkeRekord() {
    const g = game();
    if (!g.aktiv || g.geschummelt) return;
    if (g.modus === 'endlos') {
      const neu = Spiel.speicher.merkeEndlos(g.art, g.punkte, g.hoehe);
      endlosNeu.punkte = endlosNeu.punkte || neu.punkte;
      endlosNeu.hoehe = endlosNeu.hoehe || neu.hoehe;
    } else Spiel.speicher.merkePunkte(g.modus, g.punkte);
  }

  function zeigeIntro() {
    introBereitAb = performance.now() + 300;
    const art = introModus === 'koop' ? 'koop' : introModus === 'endlos' ? 'endlos' : introModus === 'endlosKoop' ? 'endlosKoop' : 'einzel';
    erkl = { art: art, schritte: Spiel.ERKLAERUNGEN[art], sichtbar: 1, ok: [false, false], zwei: art === 'koop' || art === 'endlosKoop' };
    zeige('intro');
    fokussiere('[data-aktion="erklWeiter"]');
  }

  /** Erklärung: Spieler nr drückt (-1 = Knopf "Weiter"). Erst nächster Schritt, am Ende "Verstanden!". */
  function erklDruck(nr) {
    if (aktuell !== 'intro' || !erkl || performance.now() < introBereitAb) return;
    introBereitAb = performance.now() + 150;   // ein Druck = ein Schritt
    if (erkl.sichtbar < erkl.schritte.length) {
      erkl.sichtbar++;
      if (Spiel.sound) Spiel.sound.hebelTick();
      zeige('intro');
      fokussiere(erkl.sichtbar < erkl.schritte.length ? '[data-aktion="erklWeiter"]' : '[data-aktion="erklOk"]');
      const blase = ebene.querySelector('.erkl-blase');   // der neue Schritt soll zu sehen sein
      if (blase) blase.scrollTop = blase.scrollHeight;
      return;
    }
    if (nr < 0) nr = 0;
    erkl.ok[nr] = true;
    if (!erkl.zwei || (erkl.ok[0] && erkl.ok[1])) { introBereitAb = 0; weiterNachIntro(); return; }
    if (Spiel.sound) Spiel.sound.hebelEingerastet();
    zeige('intro');
    fokussiere('[data-aktion="erklOk"][data-nr="' + (1 - nr) + '"]');
  }

  /** Steuerung für die Erklärung (letzter Schritt). */
  function steuerungHtml(art) {
    const T = Spiel.tasten;
    if (art === 'koop' || art === 'endlosKoop') {
      return 'So steuert ihr:<div class="intro-steuerung">' + [0, 1].map(function (nr) {
        return '<div><h3 style="color:' + Spiel.farbwahl.palette(Spiel.speicher.koopFarben()[nr]).ui + '">' + C.koop.spieler[nr].name + '</h3><p><b>' +
          html(T.laufenText(nr)) + '</b> laufen &amp; klettern<br><b>' + html(T.text(nr, 'springen')) + '</b> springen' +
          (art === 'koop' ? '<br><b>' + html(T.text(nr, 'aktion')) + '</b> Aktion' : '') + '</p></div>';
      }).join('') + '</div><span class="nur-touch-text klein">Lilu geht auch per Touch: Joystick links, ⇧ springen' + (art === 'koop' ? ', ✋ Aktion' : '') + '.</span>';
    }
    return 'So steuerst du:<div class="intro-steuerung">' +
      '<div class="nur-pc"><h3>Tastatur</h3><p><b>← →</b> laufen<br><b>↑ ↓</b> klettern<br><b>Leertaste</b> springen<br><b>Esc</b> Pause</p></div>' +
      '<div class="nur-touch"><h3>Touch</h3><p><b>Linke Hälfte</b> Daumen auflegen und schieben: laufen &amp; klettern<br><b>⇧</b> springen<br><b>II</b> Pause</p></div>' +
      '</div>';
  }

  /** Erklär-Bildschirm: Figur + Sprechblase mit den Schritten bis jetzt. */
  function erklaerHtml() {
    const e = erkl;
    const farbe = function (nr) { return e.zwei ? Spiel.speicher.koopFarben()[nr] : Spiel.speicher.farbe(); };
    const acc = function (nr) { return (e.zwei ? Spiel.speicher.koopAccessoires()[nr] : Spiel.speicher.accessoire()) || ''; };
    const name = function (nr) { return C.koop.spieler[nr].name; };
    const wer = e.schritte[e.sichtbar - 1].wer;
    const titel = { einzel: 'So geht\'s!', koop: 'Zu zweit – so geht\'s!', endlos: 'Endlos – so geht\'s!', endlosKoop: 'Endlos zu zweit – so geht\'s!' }[e.art];
    let liste = '';
    for (let i = 0; i < e.sichtbar; i++) {
      const s = e.schritte[i];
      const bilder = (s.bilder || []).map(function (b) { return '<canvas class="erkl-bild" data-bild="' + b + '" aria-hidden="true"></canvas>'; }).join('');
      const sprecher = e.zwei ? '<b class="erkl-wer" style="color:' + Spiel.farbwahl.palette(farbe(s.wer)).ui + '">' + name(s.wer) + ':</b> ' : '';
      liste += '<li class="erkl-schritt' + (i === e.sichtbar - 1 ? ' neu' : '') + '">' +
        '<span class="erkl-bilder">' + bilder + '</span>' +
        '<span class="erkl-text">' + sprecher + (s.text === 'steuerung' ? steuerungHtml(e.art) : s.text) + '</span></li>';
    }
    const fertig = e.sichtbar >= e.schritte.length;
    let knoepfe;
    if (!fertig) knoepfe = knopf('erklWeiter', 'Weiter ▶');
    else if (!e.zwei) knoepfe = '<button class="menue-knopf start-knopf" data-aktion="erklOk" data-nr="0">Verstanden!</button>';
    else {
      knoepfe = '<div class="knopf-reihe">' + [0, 1].map(function (nr) {
        return '<button class="menue-knopf' + (e.ok[nr] ? ' an' : '') + '" data-aktion="erklOk" data-nr="' + nr + '" style="' + farbStil(farbe(nr)) + '">' +
          (e.ok[nr] ? '✓ ' + name(nr) + ' hat verstanden' : name(nr) + ': Verstanden!') + '</button>';
      }).join('') + '</div>';
    }
    const tasten = e.zwei ? 'Jeder drückt seine Springen-Taste: weiter bzw. verstanden.' : 'Leertaste oder Enter = weiter';
    return '<div class="erklaerung">' +
      '<h2>' + titel + '</h2>' +
      '<div class="erkl-reihe">' +
        '<canvas class="vorschau erkl-figur" data-vorschau="' + farbe(wer) + '" data-accessoire="' + acc(wer) + '" aria-hidden="true"></canvas>' +
        '<div class="erkl-blase"><p class="erkl-sprecher" style="color:' + Spiel.farbwahl.palette(farbe(wer)).ui + '">' + name(wer) + ' erklärt:</p>' +
          '<ol class="erkl-liste">' + liste + '</ol>' +
          '<p class="erkl-zaehler">' + e.sichtbar + ' / ' + e.schritte.length + '</p></div>' +
      '</div>' +
      knoepfe +
      '<p class="klein nur-pc-text">' + tasten + '</p>' +
      '</div>';
  }

  /** Intro überspringen: neues Spiel starten bzw. zurück ins Hauptmenü. */
  function weiterNachIntro() {
    if (aktuell !== 'intro' || performance.now() < introBereitAb) return;
    if (introModus === 'koop') { Spiel.koop.neuesSpiel(); schliessen(); }
    else if (introModus === 'endlos' || introModus === 'endlosKoop') {
      endlosNeu = { punkte: false, hoehe: false };
      Spiel.endlos.beginne(introModus === 'endlosKoop' ? 2 : 1);
      schliessen();
    }
    else if (introModus) { game().neuesSpiel(introModus); schliessen(); }
    else zeigeStart();
  }

  /** Test: Stufe index eines Modus sofort starten – ohne Intro, ohne Speichern. */
  function testStarte(modus, index) {
    const d = Spiel.modusDaten(modus);
    const i = Math.max(0, Math.min(d.stufen.length - 1, index));
    if (modus === 'koop') Spiel.koop.beginneSpiel(i, C.koop.leben, 0, true);
    else {
      Spiel.setzeAktivesSpiel(Spiel.game);
      Spiel.game.beginneSpiel(modus, i, C.spieler.startLeben, 0, true);
    }
    schliessen();
  }

  function zeigeStart() {
    if (Spiel.online.aktiv) Spiel.online.verlassen();   // ein Online-Spiel endet hier für beide
    zeigeKulisse();
    zeige('start');
  }

  // Hinter dem Startmenü steht Stufe 1 (Einzelspiel) als Kulisse (wird nicht gespeichert)
  function zeigeKulisse() {
    Spiel.setzeAktivesSpiel(Spiel.game);
    game().zeigeKulisse();
    letzterZustand = game().zustand;
  }

  function pausiere() {
    const z = game().zustand;
    if (aktuell === null && (z === 'spielen' || z === 'getroffen')) {
      Spiel.online.pause();          // online: pausiert auch beim anderen
      zeige('pause');
    }
  }

  /* ---------- Online: Code teilen ----------
     Am Handy öffnet sich das Teilen-Menü (WhatsApp usw.). Geht das nicht,
     kommt der Code in die Zwischenablage. */
  function teileCode() {
    const code = Spiel.online.code;
    const text = 'Spiel mit mir „Lilu und das Sternenlicht“! Öffne das Spiel, tippe auf Zu zweit → Online → Beitreten und gib diesen Code ein: ' + code;
    const adresse = /^https?:/.test(location.protocol) ? location.origin + location.pathname : '';
    const fertig = function (meldung) {
      teilenMeldung = meldung;
      if (aktuell === 'onlineErstellen') { zeige('onlineErstellen', 'codeTeilen'); }
    };
    if (navigator.share) {
      navigator.share(adresse ? { title: 'Lilu und das Sternenlicht', text: text, url: adresse } : { title: 'Lilu und das Sternenlicht', text: text })
        .then(function () { fertig('Geteilt! Warte auf Mitspieler …'); })
        .catch(function () { /* Teilen abgebrochen – nichts tun */ });
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text + (adresse ? '\n' + adresse : ''))
        .then(function () { fertig('Code kopiert! Jetzt z. B. in WhatsApp einfügen.'); })
        .catch(function () { fertig('Kopieren ging nicht – sag den Code einfach weiter: ' + code); });
    } else {
      fertig('Sag den Code einfach weiter: ' + code);
    }
  }

  /** Bildschirm neu aufbauen und den Fokus behalten (z. B. wenn der andere seine Farbe ändert). */
  function neuAufbauen() {
    if (!aktuell) return;
    const f = document.activeElement;
    let auswahl = null;
    if (f && ebene.contains(f)) {
      if (f.id) auswahl = '#' + f.id;
      else if (f.dataset && f.dataset.aktion) {
        auswahl = '[data-aktion="' + f.dataset.aktion + '"]' +
          (f.dataset.farbe ? '[data-farbe="' + f.dataset.farbe + '"][data-nr="' + f.dataset.nr + '"]' : '') +
          (f.dataset.wert ? '[data-wert="' + f.dataset.wert + '"]' : '');
      }
    }
    zeige(aktuell);
    if (auswahl) fokussiere(auswahl);
  }

  // "Verbindung verloren": Countdown jede Viertelsekunde aktualisieren
  setInterval(function () {
    if (aktuell !== 'verbindung') return;
    const el = ebene.querySelector('.countdown');
    if (el) el.textContent = Spiel.netz.restSekunden();
  }, 250);

  function fokusierbare() {
    return Array.prototype.slice.call(ebene.querySelectorAll('button:not([disabled]), input'));
  }

  /* ---------- Tastenbelegung: die nächste Taste abfangen ----------
     "true" = dieser Teil läuft VOR allen anderen Tasten-Behandlungen,
     damit die Taste nicht gleichzeitig das Menü bedient oder eine Figur bewegt. */
  window.addEventListener('keydown', function (e) {
    if (!warteAufTaste || aktuell !== 'tasten') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const w = warteAufTaste;
    warteAufTaste = null;
    const name = C.koop.spieler[w.nr].name + ' – ' + Spiel.tasten.AKTION_NAMEN[w.aktion];
    if (e.code === 'Escape') {
      tastenMeldung = { text: 'Abgebrochen.', fehler: false };
    } else {
      const t = Spiel.tasten.ausEreignis(e);
      const ergebnis = Spiel.tasten.setze(w.nr, w.aktion, t);
      tastenMeldung = ergebnis.ok ? { text: '✓ ' + name + ': ' + t.zeichen, fehler: false }
                                  : { text: '✗ ' + ergebnis.grund, fehler: true };
    }
    zeige('tasten');
    const k = ebene.querySelector('[data-wert="' + w.nr + ':' + w.aktion + '"]');
    if (k) k.focus({ preventScroll: true });
  }, true);

  /* ---------- Tastatur im Menü ---------- */
  window.addEventListener('keydown', function (e) {
    // Intro: jede Taste geht weiter
    if (aktuell === 'intro' && erkl && e.code !== 'Escape') {
      if (e.repeat) return;
      // Zu zweit: jeder mit SEINER Springen- oder Aktionstaste
      const t = erkl.zwei ? Spiel.tasten.finde(e) : null;
      if (t && (t.aktion === 'springen' || t.aktion === 'aktion')) { e.preventDefault(); erklDruck(t.spieler); return; }
      if (!erkl.zwei && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); erklDruck(0); return; }
    }
    // Im Textfeld (Raum-Code) wird getippt – nur Escape und ↑ ↓ bedienen dann das Menü
    const imTextfeld = e.target && e.target.tagName === 'INPUT' && e.target.type === 'text';
    if (imTextfeld && e.code !== 'Escape' && e.code !== 'ArrowUp' && e.code !== 'ArrowDown') return;
    if (e.code === 'Escape') {
      e.preventDefault();
      if (aktuell === null) pausiere();
      else if (aktuell === 'pause') AKTIONEN.fortsetzen();
      else if (aktuell === 'online') AKTIONEN.zuZweit();
      else if (aktuell === 'onlineErstellen' || aktuell === 'onlineBeitreten' || aktuell === 'lobby') AKTIONEN.onlineVerlassen();
      else if (aktuell === 'onlineHinweis') AKTIONEN.zurueckStart();
      else if (aktuell === 'intro') AKTIONEN.zurueckStart();
      else if (aktuell === 'einstellungen') AKTIONEN.zurueck();
      else if (aktuell === 'tasten') AKTIONEN.zurueckEinstellungen();
      else if (aktuell === 'laden') { if (loeschFrage) AKTIONEN.loeschenNein(); else AKTIONEN.zurueckStart(); }
      else if (aktuell === 'modus' || aktuell === 'koop' || aktuell === 'aussehen' || aktuell === 'testStufen') AKTIONEN.zurueckStart();
      else if (aktuell === 'koopFarben') AKTIONEN.zuZweit();
      else if (aktuell === 'storyLaden') AKTIONEN.ladenZurueck();
      else if (aktuell === 'storyWelt') AKTIONEN.weltZurueck();
      return;
    }
    if (aktuell === null) return;

    // Koop-Farbwahl: jeder schaltet mit SEINEN Links/Rechts-Tasten durch die freien Farben
    // (Lilu z. B. A/D, Blubb L/Ä). Belegte Farben werden übersprungen.
    if (aktuell === 'koopFarben' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const t = Spiel.tasten.finde(e);
      if (t && (t.aktion === 'links' || t.aktion === 'rechts') && lokaleSpieler.indexOf(t.spieler) >= 0) {
        e.preventDefault();
        const id = Spiel.farbwahl.naechste(koopWahl, t.spieler, t.aktion === 'rechts' ? 1 : -1);
        koopFarbeSetzen(t.spieler, id);
        zeigeFarbwahl('koopFarben', t.spieler, id);
        return;
      }
    }

    const liste = fokusierbare();
    const i = liste.indexOf(document.activeElement);
    const runter = e.code === 'ArrowDown' || e.code === 'KeyS';
    const hoch = e.code === 'ArrowUp' || e.code === 'KeyW';
    if (runter || hoch) {
      e.preventDefault();
      const neu = i < 0 ? 0 : (i + (runter ? 1 : -1) + liste.length) % liste.length;
      liste[neu].focus({ preventScroll: true });
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && document.activeElement && document.activeElement.tagName === 'BUTTON') {
        document.activeElement.click();
      }
    } else if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') &&
               document.activeElement && document.activeElement.type === 'range') {
      e.preventDefault();
      const r = document.activeElement;
      const plus = e.code === 'ArrowRight' || e.code === 'KeyD';
      r.value = Math.max(0, Math.min(100, Number(r.value) + (plus ? 5 : -5)));
      r.dispatchEvent(new Event('input'));
    }
  });

  /* Intro: Tippen oder Klicken irgendwo geht weiter – beim LOSLASSEN.
     Wichtig: Handys (vor allem das iPhone) schicken beim Tippen auf eine
     Fläche ohne Knopf oft KEIN "click". "pointerup" kommt dagegen immer.
     Der Klick, den der Browser danach evtl. noch schickt, wird kurz
     abgefangen – sonst würde derselbe Finger einen Knopf im nächsten
     Menü auslösen (z. B. nach der Anleitung im Hauptmenü). */
  let klickSperreBis = 0;
  function tippenImIntro() {
    return;   // Erklärungen gehen nur noch mit "Weiter" / "Verstanden!" weiter (nicht mehr durch Tippen irgendwo)
    weiterNachIntro();
    if (aktuell !== 'intro') klickSperreBis = performance.now() + 500;
  }
  window.addEventListener('pointerup', tippenImIntro);
  window.addEventListener('touchend', tippenImIntro);   // zusätzlich für ältere Handy-Browser
  window.addEventListener('click', function (e) {
    if (performance.now() < klickSperreBis) { e.stopPropagation(); e.preventDefault(); }
  }, true);   // true = vor allen anderen Klick-Behandlungen

  // Pause-Knopf (Touch)
  document.querySelectorAll('[data-ui="pause"]').forEach(function (k) {
    k.addEventListener('pointerdown', function (e) { e.preventDefault(); pausiere(); });
  });

  // Tab gewechselt oder Handy gesperrt -> automatisch Pause
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pausiere();
  });

  Spiel.ui = {
    /** Ist gerade ein Menü offen? Dann steht das Spiel still. */
    offen: function () { return aktuell !== null; },
    aktuell: function () { return aktuell; },
    zeigeStart: zeigeStart,
    /** Story: Accessoire-Laden öffnen (das Spiel steht still, solange er offen ist). */
    zeigeLaden: function () { ladenMeldung = ''; zeige('storyLaden'); },
    /** Story: Level-Auswahl der Welt nr öffnen. */
    zeigeWelt: function (nr) { storyWeltNr = nr; zeige('storyWelt'); },
    storyWeltNr: function () { return storyWeltNr; },
    /** Story online, Gast: der Host hat ein Story-Menü offen (oder nicht mehr). */
    storyHostMenue: function (m, vorher, welt) {
      storyHostMenue = m;
      if (m === 'storyWelt' && aktuell === null) { storyWeltNr = welt; zeige('storyWelt'); }
      else if (m !== 'storyWelt' && aktuell === 'storyWelt') schliessen();
      else if (aktuell === 'storyWarten' && m !== 'storyLaden') schliessen();
    },
    /** Story online, Host: Blubb hat den Laden verlassen. */
    storyGastLadenZu: function () {
      if (aktuell === 'storyWarten') { schliessen(); Spiel.online.leereGastEingabe(); }
    },
    /** "?test=koop-2" in der Adresse: diese Stufe gleich beim Laden starten (nur zum Testen). */
    testDirekt: function () {
      if (TEST_DIREKT) testStarte(TEST_DIREKT[1], Number(TEST_DIREKT[2]) - 1);
      else if (TEST_STORY) { Spiel.story.starte(true); schliessen(); }
      else if (TEST_ENDLOS) {
        const ereignis = TEST_ENDLOS[3] === 'graf' ? 'gewitter' : TEST_ENDLOS[3];
        Spiel.endlos.beginne(TEST_ENDLOS[1] ? 2 : 1, true, Number(TEST_ENDLOS[2] || 0), ereignis);
        schliessen();
      }
    },
    pausiere: pausiere,

    /* ---------- Für online.js ---------- */
    /** Den aktuellen Online-Bildschirm neu aufbauen (Lobby geändert, Code da, Fehler, ...). */
    onlineAktualisieren: function () {
      if (['onlineErstellen', 'onlineBeitreten', 'lobby', 'pause'].indexOf(aktuell) >= 0) neuAufbauen();
    },
    /** Zu einem Online-Bildschirm wechseln: 'lobby', 'verbindung' oder 'pause'. */
    zeigeOnline: function (name) {
      if (name === 'pause') {
        // Steht gerade "Geschafft"/"Game Over" o. Ä. an, bleibt das (sonst fehlt danach der Knopf "Weiter")
        const z = game().zustand;
        if (z === 'geschafft' || z === 'gameover' || z === 'gewonnen') {
          const name = z === 'gameover' && game().modus === 'endlos' ? 'endlosEnde' : z;
          if (aktuell === 'verbindung' || aktuell === null) { letzterZustand = z; zeige(name); }
          return;
        }
        if (aktuell === 'einstellungen' || aktuell === 'tasten') return;   // nicht mitten in den Einstellungen stören
        if (aktuell === 'storyLaden' || aktuell === 'storyWelt' || aktuell === 'storyWarten') return;   // Story: Laden/Level-Auswahl bleiben offen
        zeige('pause');
        return;
      }
      if (name === 'lobby') { vollbild(); teilenMeldung = ''; }
      zeige(name);
    },
    /** Der andere hat "Weiterspielen" gedrückt. */
    onlineWeiter: function () {
      if (['pause', 'einstellungen', 'tasten', 'verbindung'].indexOf(aktuell) >= 0) schliessen();
    },
    /** Das Online-Spiel beginnt (bei beiden). */
    onlineSpielBeginnt: function () { endlosNeu = { punkte: false, hoehe: false }; schliessen(); },
    /** Online-Spiel ist vorbei (der andere ist weg, Verbindung verloren …). */
    onlineHinweis: function (text) {
      hinweisText = text;
      zeigeKulisse();
      zeige('onlineHinweis');
    },

    /** Wird jedes Bild aufgerufen: öffnet passende Bildschirme, wenn sich der Spielzustand ändert. */
    pruefeSpielzustand: function () {
      const g = game();
      if (g.zustand === letzterZustand) return;
      letzterZustand = g.zustand;
      // Online-Gast: Lilu hat "Weiter"/"Nochmal" gedrückt -> es geht wieder los
      if (istGast() && g.zustand === 'spielen' && (aktuell === 'geschafft' || aktuell === 'gameover' || aktuell === 'gewonnen' || aktuell === 'endlosEnde' || aktuell === 'belohnung')) {
        nachBelohnung = null;
        schliessen();
        return;
      }
      // (Den Spielstand für "Weiterspielen" speichert/löscht game.js selbst.)
      if (g.modus === 'endlos') {
        if (g.zustand === 'gameover') { merkeRekord(); zeigeMitBelohnung('endlosEnde'); }
        return;
      }
      if (g.zustand === 'geschafft') {
        merkeRekord();
        zeige('geschafft');
      } else if (g.zustand === 'gameover' || g.zustand === 'gewonnen') {
        merkeRekord();
        // Neuer Rekord = besser als vor diesem Spiel UND mindestens so gut wie der gespeicherte
        neuerRekord = !g.geschummelt && g.punkte > g.rekordVorher && g.punkte >= Spiel.speicher.highscore(g.modus);
        // Alle Stufen geschafft -> Accessoire (Mittel: Partyhut, Schwer: Krone, zu zweit: Blitz-Umhang).
        // Online prüft das jedes Gerät für sich, so bekommen es beide.
        if (g.zustand === 'gewonnen' && g.aktiv && !g.geschummelt) Spiel.accessoires.beiSieg(g.modus);
        zeigeMitBelohnung(g.zustand);
      }
    },
  };
})();
