/* Hinweis „Neue Version verfügbar“ (Stephan 16.12.)
   Wer BadgeHub offen lässt, arbeitet sonst mit dem alten Stand weiter, obwohl im Programmordner (Netzlaufwerk)
   oder online schon eine neuere Version liegt. version.js trägt einen Stempel (Commit), den GitHub Actions beim
   Veröffentlichen setzt. BadgeHub lädt die Datei alle paar Minuten und beim Zurückkehren ins Fenster neu
   (als <script>, das geht auch über file:// ohne Server) und vergleicht mit dem Stand beim Start. */
(function () {
  var U = BF.Update = {};
  var START = window.BADGEHUB_BUILD || { build: 'dev' };
  var EVERY = 5 * 60 * 1000, MIN_GAP = 60 * 1000, SNOOZE = 60 * 60 * 1000;
  var lastCheck = 0, found = null, snoozedFor = null, snoozeUntil = 0, busy = false, timer = null;

  U.current = function () { return START; };
  /* Anzeige für Über-Dialog: „Stand 16.12.2026, 10:30“, ohne Stempel leer */
  U.stamp = function () {
    if (!START.date) return '';
    var d = new Date(START.date); return isNaN(d) ? '' : 'Stand ' + BF.formatDateTime(d.getTime());
  };

  /* version.js frisch laden, ohne den eigenen Stand zu überschreiben */
  function load() {
    return new Promise(function (resolve) {
      var keep = window.BADGEHUB_BUILD, s = document.createElement('script'), done = false;
      function fin(v) {
        if (done) return; done = true;
        window.BADGEHUB_BUILD = keep;
        if (s.parentNode) s.parentNode.removeChild(s);
        resolve(v);
      }
      window.BADGEHUB_BUILD = null;
      s.src = 'version.js?t=' + Date.now();
      s.onload = function () { fin(window.BADGEHUB_BUILD); };
      s.onerror = function () { fin(null); };  // z. B. Netzlaufwerk gerade weg: still ignorieren
      setTimeout(function () { fin(null); }, 15000);
      document.head.appendChild(s);
    });
  }

  U.check = function (force) {
    var now = Date.now();
    if (busy || (!force && now - lastCheck < MIN_GAP)) return Promise.resolve(found);
    busy = true; lastCheck = now;
    return load().then(function (nb) {
      busy = false;
      if (nb && nb.build && nb.build !== START.build) { found = nb; show(); }
      return found;
    });
  };

  function show() {
    var bar = BF.$('#update-bar'); if (!bar || !found) return;
    if (snoozedFor === found.build && Date.now() < snoozeUntil) return;
    var neu = found.version && found.version !== BF.VERSION;
    bar.innerHTML = '';
    bar.appendChild(BF.h('span', { class: 'ob-icon', html: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-4"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.9 4"/><path d="M20 20v-4h-4"/></svg>' }));
    bar.appendChild(BF.h('span', { class: 'ob-text' }, [
      BF.h('b', { text: neu ? 'BadgeHub ' + found.version + ' ist da.' : 'Eine neue Version von BadgeHub ist da.' }),
      ' Aktualisiere, um die neuen Funktionen zu nutzen. Deine Daten bleiben erhalten.'
    ]));
    bar.appendChild(BF.h('button', { class: 'btn small', text: 'Später', title: 'In einer Stunde wieder erinnern', onclick: function () {
      snoozedFor = found.build; snoozeUntil = Date.now() + SNOOZE; bar.classList.add('hidden');
    } }));
    bar.appendChild(BF.h('button', { class: 'btn small primary', text: 'Jetzt aktualisieren', onclick: U.reload }));
    bar.classList.remove('hidden');
  }

  /* Neu laden: offene Vorlage im Editor erst speichern/verwerfen, offenes Fenster (Formular) nachfragen */
  U.reload = function () {
    var leave = BF.Editor && BF.Editor.isDirty && BF.Editor.isDirty() ? BF.Editor.confirmLeave() : Promise.resolve(true);
    return leave.then(function (ok) {
      if (!ok) return;
      if (!document.querySelector('.modal-back')) return true;
      return BF.dialog({
        title: 'Jetzt aktualisieren?',
        body: BF.h('p', { text: 'Ein Fenster ist noch geöffnet. Was dort noch nicht gespeichert ist, geht beim Aktualisieren verloren.' }),
        buttons: [{ label: 'Abbrechen', value: false }, { label: 'Trotzdem aktualisieren', value: true, primary: true }]
      });
    }).then(function (go) {
      if (!go) return;
      try { sessionStorage.setItem('bf-updated', found ? (found.version || '') + '|' + found.build : '|'); } catch (e) {}
      location.reload();
    });
  };

  U.init = function () {
    // nach dem Aktualisieren kurz bestätigen
    var was = null; try { was = sessionStorage.getItem('bf-updated'); sessionStorage.removeItem('bf-updated'); } catch (e) {}
    if (was !== null) {
      var stale = was.split('|')[1] && was.split('|')[1] !== START.build;
      BF.toast(stale ? 'Neu geladen. Die neue Version ist noch nicht ganz angekommen, BadgeHub meldet sich gleich wieder.' : 'BadgeHub ist jetzt auf dem neuesten Stand' + (BF.VERSION ? ' (Version ' + BF.VERSION + ')' : '') + '.', stale ? 'warn' : 'ok');
    }
    timer = setInterval(function () { U.check(); }, EVERY);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { U.check(); show(); } });
    window.addEventListener('focus', function () { U.check(); });
    setTimeout(function () { U.check(true); }, 20000);
  };
})();
