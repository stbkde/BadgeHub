/* BadgeHub – Start, Navigation, Daten & Einstellungen */
(function () {
  var App = {};
  BF.App = App;
  var current = null;
  App.current = function () { return current; };

  /* ---------- Als App installieren (nur online, https) ----------
     Im App-Fenster (--app) gibt der Browser der Taskleiste nur das 16-px-Favicon, das wirkt unscharf.
     Als App installiert bekommt BadgeHub die großen Symbole aus manifest.webmanifest. Lokal (file://) geht das nicht. */
  App.installPrompt = null;
  App.onInstallChange = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    App.installPrompt = e;
    if (App.onInstallChange) App.onInstallChange();
  });
  window.addEventListener('appinstalled', function () {
    App.installPrompt = null;
    App.justInstalled = true;
    if (BF.toast) BF.toast('BadgeHub ist als App installiert', 'ok');
    if (App.onInstallChange) App.onInstallChange();
  });

  var VIEWS = {
    editor: function () { if (!BF.Editor.currentId()) BF.Editor.open(BF.state.settings.defaultTemplateId); else BF.Editor.draw(); },
    print: function () { BF.Print.render(); },
    employees: function () { BF.Employees.render(); },
    contractors: function () { BF.Contractors.render(); },
    departments: function () { BF.Departments.render(); },
    library: function () { BF.Library.render(); },
    data: function () { App.renderData(); }
  };

  App.show = function (name) {
    var stTip = document.getElementById('st-tip'); if (stTip) stTip.classList.remove('on');
    if (!VIEWS[name]) name = 'print';
    // Editor mit ungespeicherten Änderungen verlassen? Erst nachfragen.
    if (current === 'editor' && name !== 'editor' && BF.Editor.isDirty()) {
      return BF.Editor.confirmLeave().then(function (ok) { if (ok) showNow(name); });
    }
    showNow(name);
    return Promise.resolve();
  };
  /* Drucken › Ausweisübersicht (Kacheln); im Editor vorher die gewohnte Nachfrage */
  App.toOverview = function () {
    var leave = current === 'editor' && BF.Editor.isDirty() ? BF.Editor.confirmLeave() : Promise.resolve(true);
    return leave.then(function (ok) { if (!ok) return; BF.Print.overview(); showNow('print'); });
  };
  function showNow(name) {
    current = name;
    BF.$$('#nav button').forEach(function (b) { b.classList.toggle('active', b.dataset.view === name); });
    placeNavInd(false);
    BF.$('#btn-settings').classList.toggle('active', name === 'data');
    BF.$$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
    try { localStorage.setItem('bf-view', name); } catch (e) {}
    VIEWS[name]();
  }

  /* Weiße Pille unter dem aktiven Reiter: gleitet beim Wechsel, kurzer Glanz.
     Beim ersten Platzieren und nach Größenänderung ohne Animation. */
  var navIndShown = false;
  function placeNavInd(instant) {
    var ind = BF.$('#nav-ind'), btn = BF.$('#nav button.active'); if (!ind) return;
    if (!btn || !btn.offsetWidth) { ind.classList.add('off'); return; }
    var first = instant || !navIndShown || ind.classList.contains('off');
    if (first) ind.style.transition = 'none';
    ind.classList.remove('off');
    ind.style.left = btn.offsetLeft + 'px'; ind.style.width = btn.offsetWidth + 'px';
    if (first) { void ind.offsetWidth; ind.style.transition = ''; }
    else { ind.classList.remove('flash'); void ind.offsetWidth; ind.classList.add('flash'); }
    navIndShown = true;
  }
  window.addEventListener('resize', function () { placeNavInd(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeNavInd(true); });

  /* ---------- Hell / Dunkel ---------- */
  /* Wahl gilt pro PC (localStorage). Ohne eigene Wahl folgt BadgeHub der Windows-Einstellung. */
  var themeTimer = null;
  App.theme = function () { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; };
  App.setTheme = function (t, save) {
    var html = document.documentElement;
    if (save) { try { localStorage.setItem('bf-theme', t); } catch (e) {} }
    if (t === App.theme()) { syncThemeBtn(); return; }
    html.classList.add('theme-anim');           // weicher Farbwechsel nur beim Umschalten
    html.setAttribute('data-theme', t);
    clearTimeout(themeTimer);
    themeTimer = setTimeout(function () { html.classList.remove('theme-anim'); }, 500);
    syncThemeBtn();
    BF.bus.emit('theme', t);
  };
  function syncThemeBtn() {
    var b = BF.$('#btn-theme'); if (!b) return;
    var dark = App.theme() === 'dark';
    b.classList.toggle('is-dark', dark);
    b.title = dark ? 'Helles Design einschalten' : 'Dunkles Design einschalten';
    b.setAttribute('aria-pressed', dark ? 'true' : 'false');
  }
  function bindTheme() {
    var b = BF.$('#btn-theme'); if (!b) return;
    syncThemeBtn();
    b.onclick = function () {
      b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin');
      App.setTheme(App.theme() === 'dark' ? 'light' : 'dark', true);
    };
    var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) mq.addEventListener('change', function (e) {
      var saved = null; try { saved = localStorage.getItem('bf-theme'); } catch (x) {}
      if (saved !== 'dark' && saved !== 'light') App.setTheme(e.matches ? 'dark' : 'light', false);
    });
  }

  /* ---------- Beispieldaten ---------- */
  /* legt die mitgelieferten Vorlagen an; sind schon welche da (z. B. abgebrochener Start), bleibt es dabei */
  function seedTemplates(tpls) {
    if (BF.state.templates.length) return Promise.resolve(BF.state.templates.slice());
    tpls = tpls || BF.Defaults.all();
    return BF.DB.putMany('templates', tpls).then(function () {
      BF.state.templates = tpls.slice();
      BF.state.settings.defaultTemplateId = tpls[0].id;
      BF.state.settings.contractorTemplateId = tpls[1].id;
      BF.state.settings.dlAddressTpl = true;
      BF.state.settings.visitorTpl = true;
      BF.state.settings.loginTpl = true;
      return tpls;
    });
  }
  function seedDemo(tpls) {
    var D = [
      ['Verwaltung', 'VW', '#1f6fb2'], ['Lager', 'LG', '#f2a516'], ['Vertrieb', 'VT', '#1e8449'], ['IT', 'IT', '#8e44ad'], ['Werkstatt', 'WS', '#c0392b']
    ].map(function (d) { return { id: BF.uid('abt'), name: d[0], short: d[1], color: d[2], templateId: '', created: Date.now(), modified: Date.now() }; });
    var dl = tpls.find(function (t) { return t.category === 'Dienstleister'; });
    BF.state.settings.contractorTemplateId = dl ? dl.id : '';
    function dep(n) { return D.find(function (d) { return d.name === n; }).id; }
    var E = [
      ['LG1021', 'Anna', 'Schneider', 'Lager', '2019-03-01', '', 'Lagerlogistik'],
      ['VT2045', 'Jonas', 'Becker', 'Vertrieb', '2021-08-16', '', 'Vertriebsinnendienst'],
      ['VW3310', 'Laura', 'Hoffmann', 'Verwaltung', '2017-01-02', '', 'Personalwesen'],
      ['WS1187', 'Mehmet', 'Yilmaz', 'Werkstatt', '2015-05-11', '', 'Kfz-Mechatroniker'],
      ['IT0042', 'Sophie', 'Wagner', 'IT', '2023-10-01', '', 'Systemadministration']
    ].map(function (r) {
      return { id: BF.uid('ma'), type: 'mitarbeiter', number: r[0], firstName: r[1], lastName: r[2], deptId: dep(r[3]), entryDate: r[4], validUntil: r[5], status: 'aktiv', company: '', role: r[6], photo: '', templateId: '', note: 'Beispieldatensatz', created: Date.now(), modified: Date.now() };
    });
    [
      ['DL-0001', 'Peter', 'Klein', 'Muster Gebäudeservice GmbH', 'L. Hoffmann', 'Gebäudereinigung', '2026-01-15', '2027-01-14', 'Am Beispielhof 12', '12345 Musterstadt', '01234 123450'],
      ['DL-0002', 'Sandra', 'Lorenz', 'Beispiel Elektrotechnik KG', 'M. Yilmaz', 'Wartung Ladetore', '2026-11-01', '2026-12-31', 'Industriestraße 7', '12347 Beispielstadt', '01234 98765-0']
    ].forEach(function (r) {
      E.push({ id: BF.uid('dl'), type: 'dienstleister', number: r[0], firstName: r[1], lastName: r[2], company: r[3], contact: r[4], area: r[5], validFrom: r[6], validUntil: r[7], companyStreet: r[8], companyCity: r[9], companyPhone: r[10], status: 'aktiv', deptId: '', photo: '', templateId: '', note: 'Beispieldatensatz', created: Date.now(), modified: Date.now() });
    });
    return Promise.all([BF.DB.putMany('departments', D), BF.DB.putMany('employees', E)]).then(function () {
      BF.state.departments = D; BF.state.employees = E;
    });
  }

  /* ---------- Willkommensdialog beim ersten Start ---------- */
  var WL_IC = {
    pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3z"/><path d="M9 6v12" stroke-dasharray="2 2"/>',
    net: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M11 6.5h6M11 17.5h6"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    upload: '<path d="M12 15V4M7 9l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>'
  };
  function wlIc(k) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + WL_IC[k] + '</svg>'; }
  var WL_FEATURES = [
    ['pen', 'Ausweise gestalten', 'Editor mit Platzhaltern, Foto, Logo, Barcode und QR-Code'],
    ['print', 'Ausweise drucken', 'Randlos im Scheckkartenformat, ein- oder beidseitig, auch als Stapel'],
    ['users', 'Personen verwalten', 'Mitarbeiter, Dienstleister und Abteilungen mit Gültigkeit und Status'],
    ['ticket', 'Besucherausweise', 'Mit fortlaufender Nummer, ohne Person anzulegen'],
    ['net', 'Gemeinsam arbeiten', 'Datenordner auf dem Netzlaufwerk, tägliche Sicherung'],
    ['chart', 'Protokoll und Statistik', 'Wer hat wann was gedruckt, Karten- und Farbbandverbrauch']
  ];
  var WL_OPTIONS = [
    { key: 'demo', icon: 'spark', title: 'Mit Beispieldaten ausprobieren', badge: 'Zum Kennenlernen', go: 'Beispieldaten anlegen',
      short: 'Erfundene Mitarbeiter, Dienstleister und Abteilungen zum Üben.',
      points: ['Legt 5 Mitarbeiter, 2 Dienstleister und 5 Abteilungen der erfundenen „Musterwerk GmbH“ an', 'Alle Ansichten sind sofort gefüllt: drucken, suchen, Statistik ansehen', 'Später unter Zahnrad → Wartung mit einem Klick wieder löschen'] },
    { key: 'share', icon: 'net', title: 'Gemeinsamen Datenordner verbinden', badge: 'Für Teams empfohlen', ok: true, go: 'Datenordner auswählen…',
      short: 'Alle PCs arbeiten mit denselben Daten auf dem Netzlaufwerk.',
      points: ['Du wählst den BadgeHub-Ordner auf dem Netzlaufwerk aus', 'Mitarbeiter, Fotos, Vorlagen und Druckprotokoll liegen dort für alle PCs', 'BadgeHub legt dort jeden Tag automatisch eine Sicherung an'] },
    { key: 'restore', icon: 'upload', title: 'Sicherung oder Export laden', badge: '', go: 'Datei auswählen…',
      short: 'Daten aus einer .badgehub-Datei übernehmen, z. B. von einem anderen PC.',
      points: ['Du wählst eine Komplettsicherung oder einen Export (.badgehub, früher .badgeflow)', 'Vor dem Übernehmen siehst du eine Vorschau mit allen Mitarbeitern und Vorlagen'] },
    { key: 'empty', icon: 'file', title: 'Leer starten', badge: '', go: 'Leer starten',
      short: 'Nur die mitgelieferten Ausweisvorlagen, sonst nichts.',
      points: ['Mitarbeiter von Hand anlegen oder per CSV aus Excel importieren', 'Die Daten bleiben in diesem Browser auf diesem PC', 'Ein Datenordner lässt sich jederzeit später über das Zahnrad verbinden'] }
  ];

  /* wartet, bis die Startanimation weg ist, damit man die Einflug-Animation auch sieht */
  function afterSplash() {
    return new Promise(function (res) {
      (function check() { if (!document.getElementById('splash')) setTimeout(res, 80); else setTimeout(check, 80); })();
    });
  }

  /* Ausweisbilder für den Dialog: Mitarbeiter- und Dienstleister-Vorlage mit Beispieldaten */
  function welcomeCards(tpls) {
    var ma = tpls.find(function (t) { return t.category !== 'Dienstleister' && t.personalized !== false; }) || tpls[0];
    var dl = tpls.find(function (t) { return t.category === 'Dienstleister'; }) || tpls[1] || ma;
    return Promise.all([dl, ma].map(function (t) {
      return t ? BF.Render.sideDataURL(t, 'front', null, { scale: 5, editor: false, missingPhoto: 'placeholder' }).catch(function () { return ''; }) : '';
    }));
  }

  /* -> Promise('demo' | 'share' | 'restore' | 'empty') */
  App.welcome = function (tpls, preselect) {
    return Promise.all([welcomeCards(tpls || BF.state.templates), afterSplash()]).then(function (r) {
      var cards = r[0];
      return new Promise(function (resolve) {
        var sel = preselect || 'demo';
        var esc = BF.esc || function (x) { return String(x); };
        var back = document.createElement('div');
        back.className = 'wl-back';
        back.innerHTML =
          '<div class="wl" role="dialog" aria-modal="true" aria-labelledby="wl-title">' +
          '<div class="wl-left">' +
            '<div class="wl-glow"></div><div class="wl-ring r1"></div><div class="wl-ring r2"></div>' +
            '<div class="wl-stack" aria-hidden="true">' + (cards[0] ? '<img class="s1" alt="" src="' + cards[0] + '">' : '') + (cards[1] ? '<img class="s2" alt="" src="' + cards[1] + '">' : '') + '</div>' +
            '<div class="wl-logo up"></div>' +
            '<h1 class="up" id="wl-title" style="animation-delay:.08s">Willkommen bei<br>Badge<em>Hub</em></h1>' +
            '<p class="up" style="animation-delay:.14s">Hier gestaltest und druckst du Ausweise für Mitarbeiter, Dienstleister und Besucher. Alles läuft lokal, ohne Installation und ohne Internet.</p>' +
            '<ul class="wl-fl">' + WL_FEATURES.map(function (f, i) {
              return '<li style="animation-delay:' + (250 + i * 80) + 'ms"><div class="ico">' + wlIc(f[0]) + '</div><div><b>' + f[1] + '</b><span>' + f[2] + '</span></div></li>';
            }).join('') + '</ul>' +
          '</div>' +
          '<div class="wl-right">' +
            '<h2 class="up" style="animation-delay:.1s">Wie möchtest du starten?</h2>' +
            '<p class="sub up" style="animation-delay:.14s">Wähle eine Option. Darunter steht genau, was passiert.</p>' +
            '<div class="wl-acc" role="radiogroup" aria-label="Startoption">' + WL_OPTIONS.map(function (o, i) {
              return '<button type="button" class="wl-o" role="radio" data-k="' + o.key + '" style="animation-delay:' + (180 + i * 90) + 'ms">' +
                '<div class="wl-oh"><div class="ico">' + wlIc(o.icon) + '</div><div class="tx"><b>' + o.title + '</b>' +
                (o.badge ? '<span class="wl-badge' + (o.ok ? ' ok' : '') + '">' + o.badge + '</span>' : '') +
                '<p>' + o.short + '</p></div><span class="wl-radio"></span></div>' +
                '<div class="wl-od"><div><ul>' + o.points.map(function (p) { return '<li>' + wlIc('check') + '<span>' + esc(p) + '</span></li>'; }).join('') + '</ul></div></div>' +
                '</button>';
            }).join('') + '</div>' +
            '<div class="wl-foot"><small>Die mitgelieferten Ausweisvorlagen sind bei jeder Option dabei.</small><button type="button" class="btn primary" id="wl-go"></button></div>' +
          '</div></div>';
        document.body.appendChild(back);
        var go = back.querySelector('#wl-go');
        var opts = Array.prototype.slice.call(back.querySelectorAll('.wl-o'));
        function pick(k) {
          sel = k;
          opts.forEach(function (b) { var on = b.dataset.k === k; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
          go.textContent = WL_OPTIONS.find(function (o) { return o.key === k; }).go;
        }
        opts.forEach(function (b) {
          b.onclick = function () { pick(b.dataset.k); };
          b.ondblclick = function () { pick(b.dataset.k); finish(); };
        });
        pick(sel);
        // Karten erst nach dem Laden einfliegen lassen
        var stack = back.querySelector('.wl-stack'), imgs = stack.querySelectorAll('img'), left = imgs.length;
        if (!left) stack.classList.add('go');
        Array.prototype.forEach.call(imgs, function (im) {
          function one() { if (--left <= 0) stack.classList.add('go'); }
          if (im.complete) one(); else { im.onload = one; im.onerror = one; }
        });
        var done = false;
        function finish() {
          if (done) return; done = true;
          document.removeEventListener('keydown', onKey, true);
          back.classList.add('out');
          setTimeout(function () { back.remove(); resolve(sel); }, 280);
        }
        function onKey(e) {
          // Der Dialog verlangt eine Wahl: Escape schließt ihn nicht, Enter startet die gewählte Option
          if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); }
          else if (e.key === 'Enter' && document.activeElement !== go) { e.preventDefault(); e.stopImmediatePropagation(); finish(); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            var i = opts.findIndex(function (b) { return b.dataset.k === sel; }), d = e.key === 'ArrowDown' ? 1 : -1;
            var n = opts[(i + d + opts.length) % opts.length]; pick(n.dataset.k);
            if (back.contains(document.activeElement) && document.activeElement.classList.contains('wl-o')) n.focus();
          }
        }
        go.onclick = finish;
        document.addEventListener('keydown', onKey, true);
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      });
    });
  };

  /* Erster Start: Der Dialog kommt so lange wieder (auch nach Neuladen), bis eine Option gewählt
     und ausgeführt wurde. Erst dann werden Vorlagen angelegt und der Start als erledigt gespeichert. */
  function firstStart() {
    var preview = BF.state.templates.length ? BF.state.templates : BF.Defaults.all(); // nur für die Kartenbilder
    function done() { BF.state.settings.firstStart = Date.now(); return BF.saveSettings(); }
    function ask(pre) {
      return App.welcome(preview, pre).then(function (v) {
        if (v === 'share') {
          // Vorlagen vorher anlegen, damit ein leerer Datenordner sie mitbekommt
          return seedTemplates().then(function () { return BF.Share.choose(); })
            .then(function (ok) { return ok ? done() : ask('share'); }); // abgebrochen: Dialog wieder zeigen
        }
        if (v === 'restore') {
          // Sicherung/Export einlesen (mit Vorschau); abgebrochen oder fehlgeschlagen: Dialog wieder zeigen.
          // Enthält die Datei keine Vorlagen, kommen danach die mitgelieferten dazu.
          return BF.pickFile('.badgehub,.badgeflow,.json').then(function (f) {
            return f && f.length ? BF.Exchange.importFile(f[0]) : null;
          }).then(function (res) {
            if (!res) return ask('restore');
            return seedTemplates().then(done);
          });
        }
        return seedTemplates().then(function (tpls) {
          return v === 'demo' ? seedDemo(tpls) : null;
        }).then(done);
      });
    }
    return ask();
  }

  /* ---------- Online-Version (GitHub Pages) ----------
     BadgeHub läuft auch direkt von der Webseite. Ohne Unterschied zur lokalen Version; nur die Verknüpfung
     zeigt dann auf die Internetadresse (siehe shortcutCard). */
  App.WEBSITE = 'https://stbkde.github.io/BadgeHub/';
  App.ONLINE = App.WEBSITE + 'app/';
  App.DOWNLOAD = 'https://github.com/stbkde/BadgeHub/releases/latest';
  App.ONLINE_SCRIPT = App.WEBSITE + 'BadgeHub-Online-Verknuepfung.cmd';
  App.PRIVACY = App.WEBSITE + 'datenschutz.html';

  /* ---------- Hilfe: Anleitung öffnen (Fragezeichen oben rechts, F1) ---------- */
  App.help = function (anchor) {
    window.open('Anleitung.html' + (anchor ? '#' + anchor : ''), 'badgehub-anleitung');
  };

  /* „Fehler melden“: neue GitHub-Meldung, Version/Browser/Art des Starts schon ausgefüllt (keine persönlichen Daten) */
  App.bugUrl = function () {
    var ua = navigator.userAgent, m = /(Edg|Chrome|Firefox)\/(\d+)/.exec(ua);
    var browser = m ? ({ Edg: 'Edge', Chrome: 'Chrome', Firefox: 'Firefox' }[m[1]] + ' ' + m[2]) : 'unbekannt';
    var body = '**Was ist passiert?**\n\n\n**Was hätte passieren sollen?**\n\n\n**Schritte zum Nachstellen**\n1. \n2. \n3. \n\n' +
      '---\nBadgeHub ' + BF.VERSION + ' · ' + (location.protocol === 'file:' ? 'lokal' : 'online') + ' · ' + browser +
      ' · ' + (/Windows NT 10/.test(ua) ? 'Windows 10/11' : (navigator.platform || '')) + '\n\n' +
      '_Bitte keine echten Namen, Fotos oder Personaldaten anhängen. Screenshots am besten mit Beispieldaten._';
    return 'https://github.com/stbkde/BadgeHub/issues/new?body=' + encodeURIComponent(body);
  };

  /* Menü am ?-Knopf: Anleitung (lokal), Anleitung online, Webseite, neue Version */
  App.helpMenu = function (anchor) {
    var old = document.getElementById('help-menu');
    if (old) { old.remove(); return; }
    var ic = {
      book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6"/>',
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
      web: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
      down: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 19h16"/>',
      bug: '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M9.5 7a2.5 2.5 0 0 1 5 0M4 13h3M17 13h3M5 8l2.3 1.5M19 8l-2.3 1.5M5 19l2.3-1.6M19 19l-2.3-1.6M12 11v8"/>',
      gh: '<path d="M9 19c-4 1.3-4-2-6-2.5M15 22v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V22"/>'
    };
    var items = [
      ['book', 'Anleitung', 'Im Programmordner, auch ohne Internet · F1', function () { App.help(); }],
      ['globe', 'Anleitung online', 'Immer die neueste Fassung', App.WEBSITE + 'app/Anleitung.html'],
      ['web', 'Webseite', 'stbkde.github.io/BadgeHub', App.WEBSITE],
      ['down', 'Neue Version herunterladen', 'Aktuelle Version auf GitHub', App.DOWNLOAD],
      ['bug', 'Fehler melden', 'Auf GitHub, Version wird mitgeschickt', App.bugUrl()],
      ['gh', 'GitHub', 'Quellcode, Wünsche, alle Meldungen', 'https://github.com/stbkde/BadgeHub']
    ];
    var m = BF.h('div', { id: 'help-menu', class: 'help-menu', role: 'menu' });
    items.forEach(function (it, i) {
      var isFn = typeof it[3] === 'function';
      var el = BF.h(isFn ? 'button' : 'a', isFn ? { type: 'button', role: 'menuitem' } : { href: it[3], target: '_blank', rel: 'noopener noreferrer', role: 'menuitem' });
      el.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + ic[it[0]] + '</svg><span><b></b><small></small></span>';
      el.querySelector('b').textContent = it[1]; el.querySelector('small').textContent = it[2];
      el.addEventListener('click', function () { if (isFn) it[3](); close(); });
      m.appendChild(el);
      if (i === 0) m.appendChild(BF.h('div', { class: 'help-sep' }));
    });
    m.appendChild(BF.h('div', { class: 'help-foot' }, ['Online-Links brauchen Internet. BadgeHub selbst läuft weiter ohne. ',
      BF.h('a', { href: App.PRIVACY, target: '_blank', rel: 'noopener noreferrer', text: 'Datenschutz' })]));
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    m.style.top = (r.bottom + 8) + 'px';
    m.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    function close() { m.remove(); document.removeEventListener('click', outside, true); document.removeEventListener('keydown', esc, true); }
    function outside(e) { if (!m.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) close(); }
    function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); anchor.focus(); } }
    setTimeout(function () { document.addEventListener('click', outside, true); document.addEventListener('keydown', esc, true); }, 0);
    var first = m.querySelector('button, a'); if (first) first.focus();
  };

  /* ---------- Export-Erinnerung ---------- */
  App.checkReminder = function () {
    var s = BF.state.settings, b = BF.$('#banner');
    if (BF.Share.configured()) { b.classList.add('hidden'); return; } // gemeinsamer Ordner sichert täglich selbst
    var days = s.exportReminderDays == null || s.exportReminderDays === '' ? 7 : +s.exportReminderDays;
    var since = s.lastExport || s.firstStart || Date.now();
    var hasData = BF.state.employees.length > 0;
    var overdue = hasData && days > 0 && (Date.now() - since) > days * 864e5;
    b.innerHTML = '';
    if (!overdue) { b.classList.add('hidden'); return; }
    var d = Math.floor((Date.now() - since) / 864e5);
    b.appendChild(BF.h('span', { text: '⚠ ' + (s.lastExport ? 'Der letzte Export/die letzte Sicherung ist ' + d + ' Tage her.' : 'Es wurde noch nie exportiert oder gesichert.') + ' Die Daten liegen nur in diesem Browser auf diesem PC.' }));
    b.appendChild(BF.h('button', { class: 'btn small primary', text: 'Jetzt sichern', title: 'Komplettsicherung herunterladen', onclick: function () { BF.Exchange.fullBackup(); } }));
    b.appendChild(BF.h('button', { class: 'btn small', text: 'Exportieren…', onclick: function () { BF.Exchange.exportDialog(); } }));
    b.appendChild(BF.h('span', { class: 'spacer' }));
    b.appendChild(BF.h('button', { class: 'icon-btn', text: '✕', title: 'Für heute ausblenden', onclick: function () { b.classList.add('hidden'); } }));
    b.classList.remove('hidden');
  };

  /* ---------- Ansicht: Daten & Einstellungen ---------- */
  var dataTab = 'store';
  var DATA_TABS = [
    ['store', '📁 Datenspeicher'], ['firms', '🏢 Firmen'], ['backup', '💾 Sicherung'], ['io', '🔄 Import & Export'],
    ['general', '⚙ Allgemein'], ['shortcut', '🖥 Verknüpfung'], ['maint', '🧹 Wartung']
  ];
  App.renderData = function (tab) {
    if (tab) dataTab = tab;
    var root = BF.$('#view-data');
    root.innerHTML = '';
    var page = BF.h('div', { class: 'page' });
    page.appendChild(BF.h('div', { class: 'page-head' }, [BF.h('h2', { text: 'Daten & Einstellungen' })]));
    var tabs = BF.h('div', { class: 'tabs settings-tabs' });
    DATA_TABS.forEach(function (t) {
      tabs.appendChild(BF.h('button', { class: dataTab === t[0] ? 'active' : '', 'data-tab': t[0], text: t[1], onclick: function () { App.renderData(t[0]); } }));
    });
    page.appendChild(tabs);
    var body = BF.h('div', { class: 'settings-body' });
    ({ store: tabStore, firms: tabFirms, backup: tabBackup, io: tabIO, general: tabGeneral, shortcut: tabShortcut, maint: tabMaint }[dataTab] || tabStore)(body);
    page.appendChild(body);
    root.appendChild(page);
  };

  function panel(title, children, extra) {
    return BF.h('div', Object.assign({ class: 'card-panel' }, extra || {}), [BF.h('h3', { text: title })].concat(children));
  }

  /* --- Firmen (Stephan 16.12.) --- */
  function tabFirms(body) { BF.Companies.renderTab(body, panel, function () { App.renderData('firms'); }); }

  /* --- Datenspeicher --- */
  function tabStore(body) {
    var st = BF.state, nEmp = BF.employeesOnly().length, nDl = BF.contractors().length;
    var storageInfo = BF.h('b', { text: '…' });
    body.appendChild(BF.h('div', { class: 'settings-grid g-2-1' }, [
      shareCard(),
      BF.h('div', { class: 'settings-col' }, [
        panel('📊 Bestand', [BF.h('div', { class: 'stat-list' }, [
          BF.h('div', {}, [BF.h('span', { text: 'Mitarbeiter' }), BF.h('b', { text: String(nEmp) })]),
          BF.h('div', {}, [BF.h('span', { text: 'Dienstleister' }), BF.h('b', { text: String(nDl) })]),
          BF.h('div', {}, [BF.h('span', { text: 'Abteilungen' }), BF.h('b', { text: String(st.departments.length) })]),
          BF.h('div', {}, [BF.h('span', { text: 'Vorlagen' }), BF.h('b', { text: String(st.templates.length) })])
        ])]),
        panel('💻 Arbeitskopie in diesem Browser', [
          BF.h('p', { class: 'muted', text: BF.Share.configured()
            ? 'Maßgeblich sind die Daten im gemeinsamen Datenordner. Der Browser hält zusätzlich eine Kopie, damit BadgeHub schnell startet und weiterläuft, wenn das Netzlaufwerk kurz weg ist.'
            : 'Ohne Datenordner liegen die Daten nur hier im Browser dieses Windows-Benutzers. Wird der Browserverlauf mit „Cookies und Websitedaten“ gelöscht, sind sie weg – deshalb regelmäßig sichern oder einen Datenordner verbinden.' }),
          BF.h('p', {}, ['Belegt: ', storageInfo])
        ])
      ])
    ]));
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (e) { storageInfo.textContent = (e.usage / 1048576).toFixed(1).replace('.', ',') + ' MB'; });
  }

  /* --- Sicherung --- */
  function backupRow(main, sub, buttons) {
    return BF.h('div', { class: 'list-row' }, [BF.h('div', { style: 'flex:1;min-width:0' }, [BF.h('b', { text: main }), sub ? BF.h('small', { class: 'muted', style: 'display:block', text: sub }) : null])].concat(buttons));
  }
  function tabBackup(body) {
    var daily = BF.h('div', { class: 'muted', text: 'wird geladen…' });
    var auto = BF.h('div', { class: 'muted', text: 'wird geladen…' });
    body.appendChild(BF.h('div', { class: 'settings-grid g-3' }, [
      panel('Sicherung als Datei', [
        BF.h('p', { class: 'muted', text: 'Exportiert alles in eine .badgehub-Datei: Mitarbeiter, Dienstleister, Fotos, Abteilungen, Vorlagen, Druckprotokoll und Einstellungen.' }),
        BF.h('button', { class: 'btn primary', text: '⬇ Exportieren…', onclick: BF.Exchange.exportDialog }),
        BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:10px', text: 'Wiederherstellen: Reiter „Import & Export“ → „Importieren…“ → Datei wählen → „Ersetzen“.' })
      ]),
      panel('Tägliche Sicherungen im Datenordner', [daily]),
      panel('Automatische Sicherungen (vor Import)', [BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Werden vor jedem Import und jeder Wiederherstellung auf diesem PC angelegt (die letzten 5).' }), auto])
    ]));
    // tägliche Sicherungen
    if (!BF.Share.configured()) {
      daily.textContent = 'Nur mit gemeinsamem Datenordner: Dann legt BadgeHub jeden Tag eine Komplettsicherung im Ordner ab (14 Tage).';
    } else if (!BF.Share.active()) {
      daily.textContent = 'Der Datenordner ist gerade nicht verbunden.';
    } else {
      BF.Share.listBackups().then(function (list) {
        daily.innerHTML = ''; daily.className = '';
        if (!list.length) { daily.appendChild(BF.h('p', { class: 'muted', text: 'Noch keine tägliche Sicherung vorhanden.' })); return; }
        list.forEach(function (f) {
          daily.appendChild(backupRow(f.label, f.size < 1048576 ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : (f.size / 1048576).toFixed(1).replace('.', ',') + ' MB', [
            BF.h('button', { class: 'btn small', text: '⬇', title: 'Als Datei speichern', onclick: function () { BF.Share.backupFile(f.name).then(function (file) { BF.download(f.name, file); }); } }),
            BF.h('button', { class: 'btn small', text: 'Wiederherstellen', onclick: function () { BF.Share.backupFile(f.name).then(function (file) { BF.Exchange.importFile(file); }); } })
          ]));
        });
      }, function (e) { daily.textContent = 'Sicherungen konnten nicht gelesen werden: ' + e.message; });
    }
    BF.DB.getAll('backups').then(function (all) {
      auto.innerHTML = ''; auto.className = '';
      all.sort(function (a, b) { return b.time - a.time; });
      if (!all.length) { auto.appendChild(BF.h('p', { class: 'muted', text: 'Noch keine automatischen Sicherungen.' })); return; }
      all.forEach(function (b) {
        auto.appendChild(backupRow(BF.formatDateTime(b.time), b.reason + ' · ' + b.counts.employees + ' Pers., ' + b.counts.departments + ' Abt., ' + b.counts.templates + ' Vorl.', [
          BF.h('button', { class: 'btn small', text: '⬇', title: 'Als Datei speichern', onclick: function () { BF.download('BadgeHub_AutoSicherung_' + BF.fileStamp() + '.badgehub', JSON.stringify(Object.assign({ fullBackup: true }, b.data)), 'application/json'); } }),
          BF.h('button', { class: 'btn small', text: 'Wiederherstellen', onclick: function () { BF.Exchange.restoreBackup(b); } })
        ]));
      });
    });
  }

  /* --- Import & Export --- */
  function tabIO(body) {
    var s = BF.state.settings;
    body.appendChild(BF.h('div', { class: 'settings-grid g-2' }, [
      panel('🔄 Exportieren & Importieren (.badgehub)', [
        BF.h('p', { class: 'muted', text: 'Exportieren speichert standardmäßig alles als Komplettsicherung. Wer nur einen Teil braucht, z. B. für einen PC ohne Zugriff auf ' + (BF.Share.configured() ? 'den Datenordner' : 'diesen Bestand') + ', nimmt im Dialog den Haken „Alles“ heraus. Beim Importieren zeigt BadgeHub vorher, was neu, geändert oder im Konflikt ist, und schlägt Ersetzen oder Zusammenführen vor.' }),
        BF.h('div', { class: 'row', style: 'flex-wrap:wrap' }, [
          BF.h('button', { class: 'btn primary', text: '⬇ Exportieren…', onclick: BF.Exchange.exportDialog }),
          BF.h('button', { class: 'btn', text: '⬆ Importieren…', onclick: BF.Exchange.pickImport })
        ]),
        BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:8px', text: 'Letzter Export: ' + (s.lastExport ? BF.formatDateTime(s.lastExport) : 'noch nie') + ' · Tipp: .badgehub-Dateien lassen sich auch ins Fenster ziehen.' })
      ]),
      panel('📄 CSV (Excel)', [
        BF.h('p', { class: 'muted', text: 'Mitarbeiterlisten aus Excel übernehmen oder ausgeben. Spalten: Mitarbeiternummer; Vorname; Nachname; Abteilung; Eintrittsdatum; GueltigBis; Status; Firma; Funktion. Unbekannte Abteilungen werden automatisch angelegt.' }),
        BF.h('div', { class: 'row', style: 'flex-wrap:wrap' }, [
          BF.h('button', { class: 'btn', text: 'CSV importieren…', onclick: function () { BF.Exchange.importCSV(); } }),
          BF.h('button', { class: 'btn', text: 'CSV exportieren', onclick: function () { BF.Exchange.exportCSV(); } }),
          BF.h('button', { class: 'btn', text: 'Leere CSV-Vorlage', onclick: BF.Exchange.csvTemplate })
        ]),
        BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:8px', text: 'Dienstleister haben eine eigene CSV mit Firmenanschrift: Ansicht „Dienstleister“ → CSV importieren/exportieren.' })
      ])
    ]));
  }

  /* --- Allgemein --- */
  function tabGeneral(body) {
    var s = BF.state.settings;
    var safe = BF.h('input', { type: 'number', min: '0', step: '0.5', value: s.safeMargin || 0 });
    safe.oninput = function () { s.safeMargin = Math.max(0, parseFloat(safe.value) || 0); BF.saveSettings(); };
    var remind = BF.h('input', { type: 'number', min: '0', step: '1', value: s.exportReminderDays == null ? 7 : s.exportReminderDays });
    remind.oninput = function () { s.exportReminderDays = Math.max(0, parseInt(remind.value, 10) || 0); BF.saveSettings(); App.checkReminder(); };
    var shared = BF.Share.configured();
    // Zugangsdaten: Standard-Passwort + was der Scanner tippt
    var R = BF.Render, lc = R.loginCodeCfg();
    var defPw = BF.h('input', { type: 'text', value: s.defaultPassword || '', autocomplete: 'off', spellcheck: false, placeholder: 'z. B. Willkommen1' });
    var cont = BF.select([{ value: 'both', label: 'Login und Passwort' }, { value: 'pass', label: 'Nur Passwort' }, { value: 'login', label: 'Nur Login' }], lc.content);
    var sep = BF.select([{ value: 'tab', label: 'Tab' }, { value: 'enter', label: 'Enter' }, { value: 'none', label: 'nichts' }], lc.sep);
    var end = BF.select([{ value: 'enter', label: 'Enter' }, { value: 'tab', label: 'Tab' }, { value: 'none', label: 'nichts' }], lc.end);
    var sepField = BF.field('Zwischen Login und Passwort', sep);
    var prev = BF.h('div', { class: 'lc-preview' });
    function lcUpdate(save) {
      var cfg = { content: cont.value, sep: sep.value, end: end.value };
      sepField.style.display = cfg.content === 'both' ? '' : 'none';
      var ex = R.loginCode({ type: 'mitarbeiter', login: 'max.mustermann', password: defPw.value || 'Passwort' }, cfg);
      prev.textContent = 'Scanner tippt: ' + R.visibleKeys(ex);
      if (save) { s.loginCode = cfg; s.defaultPassword = defPw.value; BF.saveSettings(); }
    }
    cont.onchange = sep.onchange = end.onchange = function () { lcUpdate(true); };
    defPw.oninput = function () { lcUpdate(true); };
    lcUpdate(false);
    body.appendChild(BF.h('div', { class: 'settings-grid g-3' }, [
      panel('✏ Editor', [
        BF.field('Sicherheitsrand (mm)', safe, 'Rot gestrichelter Rand im Editor als Hilfslinie. 0 = aus, der Drucker druckt randlos bis zur Kante.')
      ]),
      panel('🔔 Erinnerung & Drucker', [
        shared ? BF.h('p', { class: 'muted', text: 'Export-Erinnerung: nicht nötig, der gemeinsame Datenordner wird täglich gesichert.' }) : BF.field('Export-Erinnerung nach (Tagen)', remind, '0 = keine Erinnerung'),
        BF.h('p', { class: 'muted', style: 'font-size:12px', html: 'Drucker-Versatz und Kalibrierung gelten pro PC: Ansicht <b>Drucken → Drucker &amp; Kalibrierung</b>.' })
      ]),
      panel('🔑 Zugangsdaten (Barcode/QR-Code)', [
        BF.field('Standard-Passwort', defPw, 'Gilt für jeden Mitarbeiter ohne eigenes Passwort.'),
        BF.field('Inhalt', cont),
        sepField,
        BF.field('Am Ende', end),
        prev,
        BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:6px', text: 'Im Vorlagen-Editor einen Barcode oder QR-Code mit {Zugangsdaten} einfügen. Ob Tab und Enter ankommen, hängt von der Einstellung des Scanners ab.' })
      ])
    ]));
    body.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:10px', text: shared ? 'Der Sicherheitsrand gilt nur für diesen PC. Standard-Passwort und Scanner-Format gelten für alle PCs am Datenordner.' : 'Alle Einstellungen gelten für diesen PC.' }));
  }

  /* --- Verknüpfung --- */
  function tabShortcut(body) {
    var first = App.appLocation().file ? null : installCard();
    if (first) { first.style.marginTop = '0'; body.appendChild(first); }
    var c = shortcutCard(); if (!first) c.style.marginTop = '0';
    body.appendChild(c);
  }

  /* Online: als App installieren, damit die Taskleiste ein scharfes Symbol zeigt */
  function installCard() {
    var card = BF.h('div', { class: 'card-panel', style: 'margin-top:16px' });
    function fill() {
      card.innerHTML = '';
      card.appendChild(BF.h('h3', { text: '⭐ Als App installieren (scharfes Symbol in der Taskleiste)' }));
      if (App.justInstalled) {
        card.appendChild(BF.h('div', { class: 'notice', html: '<b>✓ Installiert.</b> BadgeHub hat jetzt ein eigenes Fenster mit scharfem Symbol und einen Eintrag im Startmenü. Damit auch die Desktop-Verknüpfung die App öffnet und den Windows-Anmeldenamen übergibt: das Skript <b>BadgeHub-Online-Verknuepfung.cmd</b> (unten) noch einmal ausführen. Dieses Browserfenster kannst du danach schließen.' }));
        return;
      }
      card.appendChild(BF.h('p', { class: 'muted', text: 'Im normalen App-Fenster gibt der Browser der Taskleiste nur ein kleines 16-Pixel-Bild, Windows vergrößert es unscharf. Als installierte App bekommt BadgeHub ein großes, scharfes Symbol. Daten und Einstellungen bleiben dieselben.' }));
      if (App.installPrompt) {
        card.appendChild(BF.h('div', { class: 'row', style: 'margin:4px 0 6px' }, [
          BF.h('button', { class: 'btn primary', text: '⬇ BadgeHub als App installieren', onclick: function () {
            var p = App.installPrompt; if (!p) return;
            p.prompt();
            (p.userChoice || Promise.resolve({})).then(function (r) { if (r && r.outcome === 'accepted') { App.installPrompt = null; App.justInstalled = true; fill(); } });
          } })
        ]));
        card.appendChild(BF.h('p', { style: 'margin-top:0', html: 'Danach das Skript <b>BadgeHub-Online-Verknuepfung.cmd</b> (unten) noch einmal ausführen. Es erkennt die installierte App, und die Verknüpfung öffnet ab dann die App mit scharfem Symbol.' }));
        return;
      }
      // Im App-Fenster bietet der Browser das Installieren meist nicht an: dafür kurz ein normales Browserfenster öffnen
      var url = App.appLocation().url + '#installieren';
      card.appendChild(BF.h('div', { class: 'row', style: 'margin:4px 0 6px' }, [
        BF.h('a', { class: 'btn primary', style: 'text-decoration:none', href: url, target: '_blank', rel: 'noopener', text: '↗ Im Browserfenster öffnen und dort installieren' })
      ]));
      card.appendChild(BF.h('ol', { style: 'margin:6px 0 8px 18px;padding:0;line-height:1.6' }, [
        BF.h('li', { html: 'Auf den Knopf oben klicken. BadgeHub öffnet sich in einem normalen Browserfenster, direkt hier auf dieser Seite.' }),
        BF.h('li', { html: 'Dort auf <b>BadgeHub als App installieren</b> klicken. Erscheint der Knopf nicht: rechts in der Adressleiste auf das Symbol <b>App installieren</b> klicken, oder im Browsermenü <b>⋯ → Apps</b> bzw. <b>Streamen, speichern und teilen</b> → <b>BadgeHub installieren</b>.' }),
        BF.h('li', { html: 'Danach das Skript <b>BadgeHub-Online-Verknuepfung.cmd</b> (unten) noch einmal ausführen, damit die Desktop-Verknüpfung die App öffnet.' })
      ]));
      card.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Ist BadgeHub schon installiert, zeigt der Browser hier keinen Knopf an. Das Installieren kann in manchen Firmen von der IT gesperrt sein.' }));
    }
    fill();
    App.onInstallChange = function () { if (card.isConnected) fill(); };
    return card;
  }

  /* --- Wartung --- */
  function tabMaint(body) {
    var demo = BF.state.employees.filter(function (e) { return e.note === 'Beispieldatensatz'; });
    body.appendChild(BF.h('div', { class: 'settings-grid g-3' }, [
      panel('📦 Mitgelieferte Vorlagen', [
        BF.h('p', { class: 'muted', text: 'Fügt die mitgelieferten Vorlagen (Mitarbeiter-Ausweis, Dienstleister mit und ohne Firmenanschrift, Unterfirma, Besucherausweis, Mitarbeiter-Ausweis mit Zugang) erneut hinzu. Vorhandene Vorlagen bleiben unverändert; gleichnamige bekommen den Zusatz „(Original)“.' }),
        BF.h('button', { class: 'btn', text: 'Vorlagen erneut hinzufügen', onclick: function () {
          var tpls = BF.Defaults.all();
          tpls.forEach(function (t) { if (BF.tplByName(t.name)) t.name += ' (Original)'; });
          Promise.all(tpls.map(function (t) { return BF.saveTpl(t); })).then(function () { BF.toast('Vorlagen hinzugefügt', 'ok'); });
        } })
      ]),
      panel('🧪 Beispieldaten', [
        BF.h('p', { class: 'muted', text: demo.length ? demo.length + ' erfundene Beispiel-Personen sind vorhanden. Abteilungen bleiben beim Löschen erhalten.' : 'Keine Beispieldaten vorhanden.' }),
        BF.h('button', { class: 'btn', text: 'Beispieldaten löschen', disabled: !demo.length, onclick: function () {
          BF.confirm('Beispieldaten löschen', demo.length + ' Beispiel-Personen löschen? (Abteilungen bleiben erhalten.)', 'Löschen', true).then(function (ok) {
            if (ok) Promise.all(demo.map(function (e) { return BF.deleteEmp(e.id); })).then(function () { BF.toast('Beispieldaten gelöscht', 'ok'); App.renderData(); });
          });
        } })
      ]),
      panel('⚠ Zurücksetzen', [
        BF.h('p', { class: 'muted', text: BF.Share.configured() ? 'Trennt diesen PC vom Datenordner und löscht seine lokale Kopie. Die Daten im gemeinsamen Ordner bleiben unverändert.' : 'Löscht alle Daten und Einstellungen auf diesem PC. Vorher wird eine Komplettsicherung heruntergeladen.' }),
        BF.h('button', { class: 'btn danger', text: 'Alles zurücksetzen…', onclick: resetAll })
      ], { class: 'card-panel danger-zone' })
    ]));
  }


  /* Karte „Gemeinsamer Datenordner“ */
  function shareCard() {
    var Sh = BF.Share, st = Sh.status();
    var card = BF.h('div', { class: 'card-panel' }, [BF.h('h3', { text: '📁 Gemeinsamer Datenordner' })]);
    if (!Sh.configured()) {
      card.appendChild(BF.h('p', { text: 'Legen Sie den BadgeHub-Ordner auf ein Netzlaufwerk, auf das die zuständigen Kolleginnen und Kollegen Zugriff haben, und verbinden Sie ihn hier. Dann liegen Mitarbeiter, Dienstleister, Fotos, Abteilungen, Vorlagen und das Druckprotokoll im Unterordner „Daten“, und alle PCs arbeiten mit demselben Stand. Hin- und Herkopieren entfällt.' }));
      card.appendChild(BF.h('div', { class: 'share-state' }, [BF.h('span', { text: '○ Nicht verbunden – die Daten liegen nur in diesem Browser auf diesem PC.' })]));
      card.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap' }, [
        BF.h('button', { class: 'btn primary', text: '📁 Datenordner verbinden oder einrichten…', onclick: function () { Sh.choose().then(function (ok) { if (ok) App.renderData(); }); } })
      ]));
      card.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:8px', text: 'Im Auswahlfenster den BadgeHub-Ordner wählen (der mit index.html). BadgeHub legt darin den Unterordner „Daten“ an. Jeder PC muss das einmal machen; danach fragt der Browser beim Start nur noch, ob er zugreifen darf.' }));
      return card;
    }
    var text = {
      connected: '✓ Verbunden mit „' + Sh.folderName() + '“ · zuletzt abgeglichen ' + (Sh.lastSync() ? BF.formatDateTime(Sh.lastSync()) : '–'),
      permission: '⚠ Ordner „' + Sh.folderName() + '“ eingerichtet, aber der Browser hat den Zugriff noch nicht erlaubt.',
      error: '✕ Ordner „' + Sh.folderName() + '“ nicht erreichbar (' + Sh.lastError() + '). BadgeHub arbeitet mit der lokalen Kopie weiter und trägt Änderungen nach.'
    }[st] || '';
    var cls = st === 'connected' ? 'ok' : st === 'permission' ? 'warn' : 'err';
    card.appendChild(BF.h('div', { class: 'share-state ' + cls }, [BF.h('span', { text: text })]));
    if (Sh.pendingCount()) card.appendChild(BF.h('p', { class: 'muted', text: Sh.pendingCount() + ' Änderung(en) dieses PCs warten darauf, in den Ordner geschrieben zu werden.' }));
    card.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Änderungen anderer PCs erscheinen nach spätestens etwa 10 Sekunden. Im Ordner „Daten/sicherungen“ liegt jeden Tag eine Komplettsicherung (14 Tage).' }));
    card.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap' }, [
      st === 'connected'
        ? BF.h('button', { class: 'btn primary', text: '🔄 Jetzt abgleichen', onclick: function () { Sh.sync().then(function (r) { if (r) BF.toast('Abgeglichen', 'ok'); App.renderData(); }); } })
        : BF.h('button', { class: 'btn primary', text: st === 'permission' ? 'Zugriff erlauben' : 'Erneut versuchen', onclick: function () { Sh.reconnect().then(function () { App.renderData(); }); } }),
      BF.h('button', { class: 'btn', text: 'Anderen Ordner wählen…', onclick: function () { Sh.choose().then(function (ok) { if (ok) App.renderData(); }); } }),
      BF.h('button', { class: 'btn', text: 'Verbindung trennen', onclick: function () {
        BF.confirm('Verbindung trennen', 'Dieser PC arbeitet danach nur noch mit seiner lokalen Kopie. Die Daten im Ordner bleiben unverändert, die anderen PCs merken davon nichts.', 'Trennen', true).then(function (ok) {
          if (ok) Sh.disconnect().then(function () { App.renderData(); App.checkReminder(); });
        });
      } })
    ]));
    return card;
  }

  /* ---------- Windows-Benutzer und PC-Name vom Starter ----------
     Der Browser darf beides nicht selbst auslesen. Die Starter (.cmd, .vbs, Verknüpfung) hängen sie an die Adresse:
     index.html#user=<Windows-Benutzer>&pc=<Computername>. "Gedruckt von" = immer der Windows-Anmeldename (schreibgeschützt).
     Der PC-Name wird nur gefüllt, solange er leer ist oder noch den zuletzt übernommenen Wert hat. */
  App.launchInfo = function () {
    var h = (location.hash || '').replace(/^#/, ''), out = {};
    if (!/(^|&)(user|pc)=/.test(h)) return null;
    h.split('&').forEach(function (kv) {
      var i = kv.indexOf('='); if (i < 0) return;
      var k = kv.slice(0, i), v = kv.slice(i + 1);
      try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { /* roh lassen */ }
      v = v.trim();
      if (!v || /^%[A-Z_]+%$/i.test(v) || v.length > 80) return; // nicht ersetzte Variable wie %USERNAME%
      if (k === 'user' || k === 'pc') out[k] = v;
    });
    return out;
  };
  function applyLaunchInfo() {
    var info = App.launchInfo() || {};
    if (info.user || info.pc) { try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) { /* egal */ } }
    var s = BF.state.settings, changed = false;
    // "Gedruckt von" ist immer der Windows-Anmeldename und lässt sich nicht von Hand ändern (Stephan 15.12.).
    // Ohne Starter gilt der zuletzt übergebene Name (Browserprofil liegt je Windows-Benutzer).
    App.launchedWithUser = !!info.user;
    if (info.user && s.osUser !== info.user) { s.osUser = info.user; changed = true; }
    var op = s.osUser || '';
    if (s.operator !== op) { s.operator = op; changed = true; }
    if (info.pc) {
      if (!s.pcName || s.pcName === s.osPc) { if (s.pcName !== info.pc) { s.pcName = info.pc; changed = true; } }
      if (s.osPc !== info.pc) { s.osPc = info.pc; changed = true; }
    }
    return changed ? BF.saveSettings() : Promise.resolve();
  }

  /* ---------- Desktop-Verknüpfung ohne Skripte ---------- */
  var EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  /* Wo liegt BadgeHub gerade? (aus der Adresse dieser Seite) */
  App.appLocation = function () {
    var href = location.href.split('#')[0].split('?')[0];
    var u = new URL(href);
    var path = decodeURIComponent(u.pathname);
    var unc = !!u.host, win;
    if (unc) win = '\\\\' + u.host + path.replace(/\//g, '\\');
    else win = path.replace(/^\/(?=[A-Za-z]:)/, '').replace(/\//g, '\\');
    var dir = win.replace(/\\[^\\]*$/, '');
    return { url: href, win: win, dir: dir, unc: unc, drive: !unc && /^[A-Za-z]:/.test(win) ? win.charAt(0).toUpperCase() : '', file: u.protocol === 'file:' };
  };
  App.shortcutArgs = function (direct) {
    // Windows setzt %USERNAME% und %COMPUTERNAME% in der Verknüpfung ein; wenn nicht, ignoriert BadgeHub den Platzhalter
    return '--app="' + App.appLocation().url + '#user=%USERNAME%&pc=%COMPUTERNAME%" --profile-directory=BadgeFlow' + (direct ? ' --kiosk-printing' : '');
  };
  App.shortcutTarget = function (direct) { return '"' + EDGE + '" ' + App.shortcutArgs(direct); };
  /* fertige Windows-Verknüpfung (.lnk) mit dem aktuellen Speicherort erzeugen und herunterladen */
  App.downloadShortcut = function (direct) {
    var loc = App.appLocation();
    var data = BF.makeLnk({
      target: EDGE, args: App.shortcutArgs(direct), workDir: loc.dir, icon: loc.dir + '\\img\\icon.ico',
      description: 'BadgeHub - Ausweise gestalten und drucken' + (direct ? ' (Direktdruck)' : '')
    });
    BF.download(direct ? 'BadgeHub (Direktdruck).lnk' : 'BadgeHub.lnk', data, 'application/x-ms-shortcut');
  };
  function copyText(text) {
    var done = function () { BF.toast('In die Zwischenablage kopiert', 'ok'); };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(done, fallback);
    fallback();
    function fallback() {
      var t = BF.h('textarea', { style: 'position:fixed;left:-9999px' }); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { BF.toast('Kopieren nicht möglich – bitte markieren und Strg+C drücken', 'warn'); }
      t.remove();
    }
  }
  function copyField(value) {
    var inp = BF.h('input', { type: 'text', readonly: true, value: value, style: 'flex:1;font-family:Consolas,monospace;font-size:12.5px' });
    inp.onfocus = function () { inp.select(); };
    return { input: inp, row: BF.h('div', { class: 'row', style: 'gap:6px' }, [inp, BF.h('button', { class: 'btn small', text: '📋 Kopieren', onclick: function () { copyText(inp.value); } })]) };
  }
  function shortcutCard() {
    var loc = App.appLocation();
    var card = BF.h('div', { class: 'card-panel', style: 'margin-top:16px' }, [BF.h('h3', { text: '🖥 Desktop-Verknüpfung (ohne Skripte)' })]);
    card.appendChild(BF.h('p', { class: 'muted', text: 'BadgeHub startet über die Verknüpfung im eigenen Fenster mit Herz-Symbol, ganz ohne Skripte. Sie zeigt auf den Ort, von dem BadgeHub gerade geöffnet ist.' }));
    if (!loc.file) return onlineShortcut(card, loc);
    if (loc.drive) card.appendChild(BF.h('div', { class: 'notice warn', text: 'BadgeHub ist gerade über das Laufwerk ' + loc.drive + ': geöffnet. Liegt BadgeHub auf einem Netzlaufwerk, das an anderen PCs einen anderen Buchstaben hat, BadgeHub einmal über den Netzwerkpfad öffnen (z. B. \\\\server\\freigabe\\BadgeHub\\index.html). Dann steht hier der Netzwerkpfad, der überall funktioniert.' }));
    var mode = BF.select([{ value: '', label: 'Normal (mit Druckdialog)' }, { value: 'k', label: 'Direktdruck (ohne Druckdialog)' }], '');
    var target = copyField(App.shortcutTarget(false));
    var icon = copyField(loc.dir + '\\img\\icon.ico');
    mode.onchange = function () { target.input.value = App.shortcutTarget(!!mode.value); };
    card.appendChild(BF.h('div', { class: 'row', style: 'gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:6px' }, [
      BF.field('Variante', mode),
      BF.h('button', { class: 'btn primary', style: 'margin-bottom:12px', text: '⬇ Verknüpfung herunterladen', onclick: function () { App.downloadShortcut(!!mode.value); } })
    ]));
    card.appendChild(BF.h('p', { style: 'margin-top:0', html: 'Die heruntergeladene Datei <b>BadgeHub</b> aus dem Download-Ordner auf den Desktop ziehen, fertig. Fragt der Browser beim Herunterladen nach, ob die Datei behalten werden soll: <b>Behalten</b> wählen.' }));
    var manual = BF.h('details', { class: 'about-lic' }, [BF.h('summary', { text: 'Falls das Herunterladen blockiert wird: Verknüpfung von Hand anlegen' })]);
    manual.appendChild(BF.field('Ziel der Verknüpfung', target.row));
    manual.appendChild(BF.field('Symbol (Icon)', icon.row));
    card.appendChild(manual);
    manual.appendChild(BF.h('ol', { style: 'margin:6px 0 8px 18px;padding:0;line-height:1.6' }, [
      BF.h('li', { html: 'Oben bei <b>Ziel</b> auf <b>Kopieren</b> klicken.' }),
      BF.h('li', { html: 'Rechtsklick auf den Desktop → <b>Neu → Verknüpfung</b> → mit Strg+V einfügen → <b>Weiter</b>.' }),
      BF.h('li', { html: 'Name <b>BadgeHub</b> eingeben → <b>Fertig stellen</b>.' }),
      BF.h('li', { html: 'Rechtsklick auf die neue Verknüpfung → <b>Eigenschaften → Anderes Symbol…</b> → den Symbol-Pfad von oben einfügen → <b>OK</b> → <b>OK</b>.' })
    ]));
    card.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', html: '<b>Für alle Kolleginnen und Kollegen:</b> Die Verknüpfung zeigt auf den Pfad, unter dem BadgeHub auf diesem PC geöffnet ist. Ist der Ordner bei allen unter demselben Pfad eingehängt, die fertige Verknüpfung einfach in den BadgeHub-Ordner legen, dann zieht jeder sie nur noch auf den eigenen Desktop. Sind die Pfade verschieden, öffnet jede Person BadgeHub einmal über index.html und lädt sich hier ihre eigene Verknüpfung herunter. Für viele PCs kann die IT sie mit demselben Ziel und Symbol per Gruppenrichtlinie verteilen. Ist der Browser an einem anderen Ort installiert (selten), den Pfad am Anfang des Ziels anpassen. Für Google Chrome: <code>C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe</code>.' }));
    return card;
  }

  /* Online-Version: Verknüpfung auf die Internetadresse (eigenes App-Fenster, Windows-Name wird übergeben).
     Ein Symbol-Pfad geht hier nicht (kein Programmordner), deshalb zusätzlich das Skript mit Herz-Symbol. */
  function onlineShortcut(card, loc) {
    card.querySelector('p').textContent = 'BadgeHub läuft gerade online von ' + loc.url.replace(/^https?:\/\//, '') + '. Mit einer Verknüpfung öffnet es sich wie ein eigenes Programm: eigenes Fenster ohne Adressleiste, und „Gedruckt von“ wird automatisch mit dem Windows-Anmeldenamen gefüllt.';
    card.querySelector('h3').textContent = '🖥 Verknüpfung zur Online-Version';
    card.appendChild(BF.h('div', { class: 'row', style: 'margin:4px 0 6px' }, [
      BF.h('a', { class: 'btn primary', style: 'text-decoration:none', href: App.ONLINE_SCRIPT, download: 'BadgeHub-Online-Verknuepfung.cmd', text: '⬇ Skript herunterladen (empfohlen, mit Herz-Symbol)' })
    ]));
    var mode = BF.select([{ value: '', label: 'Normal (mit Druckdialog)' }, { value: 'k', label: 'Direktdruck (ohne Druckdialog)' }], '');
    card.appendChild(BF.h('div', { class: 'row', style: 'gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:6px' }, [
      BF.field('Ohne Skript: Variante', mode),
      BF.h('button', { class: 'btn', style: 'margin-bottom:12px', text: 'Nur Verknüpfung (.lnk)', title: 'Ohne Skript; zeigt das Browser-Symbol', onclick: function () {
        var direct = !!mode.value;
        BF.download(direct ? 'BadgeHub Online (Direktdruck).lnk' : 'BadgeHub Online.lnk', BF.makeLnk({
          target: EDGE, args: App.shortcutArgs(direct), description: 'BadgeHub - Ausweise gestalten und drucken (Online-Version)' + (direct ? ' (Direktdruck)' : '')
        }), 'application/x-ms-shortcut');
      } })
    ]));
    card.appendChild(BF.h('p', { style: 'margin-top:0', html: '<b>Skript:</b> Die Datei <b>BadgeHub-Online-Verknuepfung.cmd</b> doppelklicken. Es legt „BadgeHub“ mit Herz-Symbol auf dem Desktop und im Startmenü an und fragt, ob mit oder ohne Druckdialog gedruckt werden soll. Zeigt Windows „Der Computer wurde durch Windows geschützt“: <b>Weitere Informationen → Trotzdem ausführen</b>.<br><b>Nur Verknüpfung:</b> Die Datei aus dem Download-Ordner auf den Desktop ziehen. Das Symbol ist dann das des Browsers.' }));
    var target = copyField(App.shortcutTarget(false));
    mode.onchange = function () { target.input.value = App.shortcutTarget(!!mode.value); };
    var manual = BF.h('details', { class: 'about-lic' }, [BF.h('summary', { text: 'Verknüpfung von Hand anlegen' })]);
    manual.appendChild(BF.field('Ziel der Verknüpfung', target.row));
    manual.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Rechtsklick auf den Desktop → Neu → Verknüpfung → Ziel einfügen → Weiter → Name „BadgeHub“ → Fertig stellen.' }));
    card.appendChild(manual);
    card.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Die Online-Version braucht zum Starten Internet und ist immer auf dem neuesten Stand. Daten bleiben im Browser dieses PCs oder im gemeinsamen Datenordner, sie werden nicht hochgeladen. Online und lokal sind getrennte Datenbestände, außer beide nutzen denselben Datenordner.' }));
    return card;
  }

  /* Anzeige oben rechts */
  function updatePill() {
    var pill = BF.$('#share-pill'); if (!pill) return;
    var st = BF.Share.status();
    pill.classList.toggle('hidden', !BF.Share.configured());
    pill.className = 'share-pill' + (BF.Share.configured() ? '' : ' hidden') + (st === 'connected' ? ' ok' : st === 'permission' ? ' warn' : st === 'error' ? ' err' : '');
    pill.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
    pill.appendChild(BF.h('span', { class: 'dot' }));
    pill.appendChild(document.createTextNode(st === 'connected' ? 'Datenordner' : st === 'permission' ? 'Datenordner: Zugriff erlauben' : 'Datenordner offline'));
    updateOfflineBar(st);
    pill.title = st === 'connected' ? 'Gemeinsamer Datenordner „' + BF.Share.folderName() + '“ – zuletzt abgeglichen ' + (BF.Share.lastSync() ? BF.formatDateTime(BF.Share.lastSync()) : '–') : 'Klicken, um den Datenordner wieder zu verbinden';
  }
  /* Balken unter der Kopfzeile, solange der Datenordner fehlt (Stephan 15.12.: Benutzer muss es deutlich sehen) */
  function updateOfflineBar(st) {
    var bar = BF.$('#offline-bar'); if (!bar) return;
    var down = BF.Share.configured() && (st === 'error' || st === 'permission');
    document.body.classList.toggle('share-offline', down);
    bar.classList.toggle('hidden', !down);
    if (!down) { bar.innerHTML = ''; return; }
    var n = BF.Share.pendingCount(), ok = BF.Share.lastOk();
    var txt = (st === 'permission' ? 'Kein Zugriff auf den Datenordner „' + BF.Share.folderName() + '“.' : 'Datenordner „' + BF.Share.folderName() + '“ nicht erreichbar.') +
      ' Du arbeitest mit dem Stand ' + (ok ? 'vom ' + BF.formatDateTime(ok) : 'dieses PCs') + '; Änderungen anderer PCs fehlen.' +
      (n ? ' ' + n + (n === 1 ? ' Änderung wartet' : ' Änderungen warten') + ' auf Übertragung.' : '');
    bar.innerHTML = '';
    bar.appendChild(BF.h('span', { class: 'ob-icon', html: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M4 4l16 16"/></svg>' }));
    bar.appendChild(BF.h('span', { class: 'ob-text', text: txt }));
    bar.appendChild(BF.h('button', { class: 'btn small', text: st === 'permission' ? 'Zugriff erlauben' : 'Erneut versuchen', onclick: function () {
      BF.Share.reconnect().then(function (r) { if (!r) BF.toast('Datenordner weiterhin nicht erreichbar.', 'warn'); else if (st === 'permission') BF.toast('Datenordner verbunden', 'ok'); });
    } }));
  }
  /* beim Start: Datenordner fehlt (z. B. Netzlaufwerk nicht verbunden) */
  function offlineDialog(again) {
    var ok = BF.Share.lastOk();
    return afterSplash().then(function () {
      return BF.dialog({
        title: 'Datenordner nicht erreichbar',
        body: BF.h('div', {}, [
          BF.h('div', { class: 'notice warn', text: (again ? 'Der Datenordner ist weiterhin nicht erreichbar. ' : '') + 'BadgeHub kann den gemeinsamen Datenordner „' + BF.Share.folderName() + '“ gerade nicht öffnen.' }),
          BF.h('p', { text: 'Meist ist das Netzlaufwerk nicht verbunden oder der Server nicht erreichbar. Prüfe im Explorer, ob du den Ordner öffnen kannst, und versuche es dann erneut.' }),
          BF.h('p', { class: 'muted', text: 'Du kannst auch ohne Datenordner weiterarbeiten. Dann gilt der Stand ' + (ok ? 'vom ' + BF.formatDateTime(ok) : 'dieses PCs') + '; Änderungen anderer PCs fehlen. Was du jetzt änderst oder druckst, trägt BadgeHub automatisch nach, sobald der Ordner wieder erreichbar ist.' })
        ]),
        buttons: [{ label: 'Ohne Datenordner weiterarbeiten', value: null }, { label: 'Erneut versuchen', value: 'retry', primary: true }]
      });
    }).then(function (v) {
      if (v !== 'retry') return;
      return BF.Share.reconnect().then(function (r) { if (r) BF.toast('Datenordner verbunden', 'ok'); else return offlineDialog(true); });
    });
  }
  /* Konflikt beim Nachtragen: beide Versionen nebeneinander, Unterschiede markiert (Stephan 15.12.) */
  var CONFLICT_FIELDS = {
    employees: [['number', 'Nummer'], ['firstName', 'Vorname'], ['lastName', 'Nachname'], ['deptId', 'Abteilung'], ['type', 'Typ'], ['status', 'Status'], ['entryDate', 'Eintritt'], ['validFrom', 'Gültig ab'], ['validUntil', 'Gültig bis'], ['company', 'Firma'], ['role', 'Funktion'], ['contact', 'Ansprechpartner'], ['area', 'Einsatzbereich'], ['companyStreet', 'Straße Firma'], ['companyCity', 'PLZ/Ort Firma'], ['companyPhone', 'Telefon Firma'], ['login', 'Login'], ['password', 'Passwort'], ['photo', 'Foto'], ['modified', 'Geändert am']],
    departments: [['name', 'Name'], ['short', 'Kürzel'], ['color', 'Farbe'], ['modified', 'Geändert am']],
    templates: [['name', 'Name'], ['category', 'Kategorie'], ['version', 'Version'], ['modified', 'Geändert am']]
  };
  var KIND_NAME = { employees: 'Person', departments: 'Abteilung', templates: 'Vorlage' };
  function conflictValue(store, key, rec) {
    if (!rec) return '';
    var v = rec[key];
    if (key === 'deptId') { var d = BF.deptById(v); return d ? d.name : (v || ''); }
    if (key === 'photo') return v ? 'vorhanden' : 'kein Foto';
    if (key === 'modified' || key === 'created') return v ? BF.formatDateTime(v) : '';
    if (key === 'type') return v === 'dienstleister' ? 'Dienstleister' : 'Mitarbeiter';
    return v == null ? '' : String(v);
  }
  function conflictTitle(c) {
    var r = c.mine || c.theirs || {};
    return c.store === 'employees' ? ((r.firstName || '') + ' ' + (r.lastName || '')).trim() + (r.number ? ' (' + r.number + ')' : '') : (r.name || c.id);
  }
  BF.Share.onConflict = function (c) {
    var fields = CONFLICT_FIELDS[c.store] || [['modified', 'Geändert am']];
    var tbl = BF.h('table', { class: 'conflict-table' });
    tbl.appendChild(BF.h('tr', {}, [BF.h('th', { text: '' }), BF.h('th', { text: 'Meine Version (dieser PC)' }), BF.h('th', { text: 'Version im Datenordner' })]));
    if (!c.mine || !c.theirs) {
      tbl.appendChild(BF.h('tr', { class: 'diff' }, [BF.h('td', { text: 'Zustand' }), BF.h('td', { text: c.mine ? 'geändert' : 'gelöscht' }), BF.h('td', { text: c.theirs ? 'geändert' : 'gelöscht' })]));
    }
    fields.forEach(function (f) {
      var a = conflictValue(c.store, f[0], c.mine), b = conflictValue(c.store, f[0], c.theirs);
      var photoDiff = f[0] === 'photo' && c.mine && c.theirs && (c.mine.photo || '') !== (c.theirs.photo || '');
      if (!a && !b) return;
      if (photoDiff) { a = a + ' (anders)'; b = b + ' (anders)'; }
      tbl.appendChild(BF.h('tr', { class: a !== b || photoDiff ? 'diff' : '' }, [BF.h('td', { text: f[1] }), BF.h('td', { text: c.mine ? a || '–' : '' }), BF.h('td', { text: c.theirs ? b || '–' : '' })]));
    });
    return afterSplash().then(function () {
      return BF.dialog({
        title: 'Konflikt: ' + (KIND_NAME[c.store] || 'Eintrag') + ' „' + conflictTitle(c) + '“',
        wide: true,
        body: BF.h('div', {}, [
          BF.h('p', { text: 'Während der Datenordner nicht erreichbar war, wurde dieser Eintrag hier und auf einem anderen PC geändert. Welche Version soll gelten?' }),
          tbl,
          BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Unterschiede sind markiert. Die andere Version wird im Datenordner unter sicherungen\\konflikte aufbewahrt.' })
        ]),
        buttons: [{ label: 'Ordner-Version behalten', value: 'theirs' }, { label: 'Meine Version behalten', value: 'mine', primary: true }]
      });
    }).then(function (v) { return v === 'theirs' ? 'theirs' : 'mine'; });
  };
  function bindShareUi() {
    BF.$('#share-pill').onclick = function () {
      var st = BF.Share.status();
      if (st === 'connected') App.show('data');
      else BF.Share.reconnect().then(function (ok) { if (ok) BF.toast('Datenordner verbunden', 'ok'); });
    };
    var lastSt = BF.Share.status();
    BF.bus.on('share', function () {
      updatePill();
      var st = BF.Share.status();
      if (current === 'data' && st !== lastSt) App.renderData();
      lastSt = st;
    });
    updatePill();
  }

  /* beim Start: Browser muss den Zugriff auf den Ordner erlauben (braucht einen Klick) */
  function askPermission() {
    return BF.dialog({
      title: 'Gemeinsamer Datenordner',
      body: BF.h('div', {}, [
        BF.h('p', { text: 'BadgeHub arbeitet mit dem gemeinsamen Datenordner „' + BF.Share.folderName() + '“.' }),
        BF.h('p', { class: 'muted', text: 'Der Browser fragt aus Sicherheitsgründen nach dem Start, ob BadgeHub darauf zugreifen darf. Klicken Sie auf „Zugriff erlauben“ und bestätigen Sie die Frage des Browsers. Tipp: Bietet der Browser „Bei jedem Besuch zulassen“ an, entfällt die Frage künftig.' })
      ]),
      buttons: [{ label: 'Ohne Ordner weiterarbeiten', value: null }, { label: 'Zugriff erlauben', value: 'ok', primary: true }]
    }).then(function (v) {
      if (!v) { BF.toast('Sie arbeiten mit der lokalen Kopie. Änderungen werden in den Ordner geschrieben, sobald der Zugriff erlaubt ist (oben rechts).', 'warn'); return; }
      return BF.Share.requestPermission().then(function (ok) { if (!ok) BF.toast('Kein Zugriff auf den Datenordner – es wird mit der lokalen Kopie gearbeitet.', 'warn'); });
    });
  }

  function resetAll() {
    var inp = BF.h('input', { type: 'text', placeholder: 'LÖSCHEN' });
    BF.dialog({
      title: 'Alles zurücksetzen', body: BF.h('div', {}, [
        BF.h('div', { class: 'notice err', text: BF.Share.configured()
          ? 'Die Verbindung zum gemeinsamen Datenordner wird getrennt und die lokale Kopie auf diesem PC gelöscht. Die Daten im gemeinsamen Ordner bleiben unverändert. Vorher wird eine Komplettsicherung heruntergeladen.'
          : 'Alle Mitarbeiter, Fotos, Abteilungen, Vorlagen, das Druckprotokoll und die Einstellungen auf diesem PC werden gelöscht. Vorher wird eine Komplettsicherung heruntergeladen.' }),
        BF.field('Zur Bestätigung LÖSCHEN eingeben', inp)
      ]),
      buttons: [{ label: 'Abbrechen', value: null }, { label: 'Alles löschen', value: true, danger: true }],
      validate: function () { return inp.value.trim().toUpperCase() === 'LÖSCHEN' ? null : 'Bitte LÖSCHEN eingeben.'; }
    }).then(function (ok) {
      if (!ok) return;
      BF.Exchange.fullBackup().then(function () {
        return BF.Share.configured() ? BF.Share.disconnect() : null;
      }).then(function () {
        return Promise.all(['employees', 'departments', 'templates', 'printlog', 'settings', 'backups'].map(function (s) { return BF.DB.clear(s); }));
      }).then(function () { location.reload(); });
    });
  }

  /* ---------- Drag & Drop von Dateien ins Fenster ---------- */
  function bindDrop() {
    var hint = BF.h('div', { class: 'drop-hint', text: 'Datei hier ablegen (.ausweis, .badgehub, .csv)' });
    document.body.appendChild(hint);
    var depth = 0;
    function isFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
    window.addEventListener('dragenter', function (e) { if (!isFiles(e) || current === 'editor') return; depth++; hint.classList.add('on'); });
    window.addEventListener('dragleave', function () { depth = Math.max(0, depth - 1); if (!depth) hint.classList.remove('on'); });
    window.addEventListener('dragover', function (e) { if (isFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', function (e) {
      depth = 0; hint.classList.remove('on');
      if (!isFiles(e)) return;
      if (e.defaultPrevented) return;
      e.preventDefault();
      var files = Array.prototype.slice.call(e.dataTransfer.files || []);
      var tpl = files.filter(function (f) { return /\.(ausweis|ausweispaket)$/i.test(f.name); });
      var data = files.filter(function (f) { return /\.badge(hub|flow)$/i.test(f.name); });
      var csv = files.filter(function (f) { return /\.(csv|txt)$/i.test(f.name); });
      if (tpl.length) BF.Library.loadFiles(tpl);
      if (data.length) BF.Exchange.importFile(data[0]);
      if (csv.length) BF.Exchange.importCSV(csv[0]);
      if (!tpl.length && !data.length && !csv.length) BF.toast('Dateityp nicht erkannt. Erlaubt: .ausweis, .ausweispaket, .badgehub, .csv', 'warn');
    });
  }

  /* Einmalig: bisherige Dienstleister (Abteilung mit „Dienstleist…“) in den eigenen Bereich übernehmen */
  function migrateContractors() {
    var s = BF.state.settings;
    if (s.contractorsMigrated) return Promise.resolve();
    var depts = BF.state.departments.filter(function (d) { return /dienstleist/i.test(d.name); });
    var ids = depts.map(function (d) { return d.id; });
    var moved = BF.state.employees.filter(function (e) { return !e.type && ids.indexOf(e.deptId) >= 0; });
    moved.forEach(function (e) { e.type = 'dienstleister'; e.deptId = ''; });
    if (!s.contractorTemplateId) {
      var withTpl = depts.find(function (d) { return d.templateId && BF.tplById(d.templateId); });
      var dl = withTpl ? BF.tplById(withTpl.templateId) : BF.sortedTemplates().find(function (t) { return t.category === 'Dienstleister'; });
      s.contractorTemplateId = dl ? dl.id : '';
    }
    s.contractorsMigrated = true;
    var ops = [BF.saveSettings(), BF.DB.putMany('employees', moved)];
    // leere Dienstleister-Abteilungen entfernen
    depts.forEach(function (d) {
      if (!BF.state.employees.some(function (e) { return e.deptId === d.id; })) {
        BF.state.departments = BF.state.departments.filter(function (x) { return x.id !== d.id; });
        ops.push(BF.DB.del('departments', d.id));
      }
    });
    return Promise.all(ops);
  }

  /* Einmalig: Vorlage „Dienstleister-Ausweis (Firmenadresse)“ ergänzen und – wenn noch die
     unveränderte mitgelieferte Dienstleister-Vorlage Standard ist – als Standard für Dienstleister setzen */
  function addDlAddressTemplate() {
    var s = BF.state.settings;
    if (s.dlAddressTpl) return Promise.resolve();
    s.dlAddressTpl = true;
    var ops = [];
    var t = BF.tplByName(BF.Defaults.DL_ADDR_NAME);
    if (!t) { t = BF.Defaults.dienstleisterAdresse(); ops.push(BF.saveTpl(t)); }
    var cur = BF.tplById(s.contractorTemplateId);
    if (!cur || (cur.name === 'Dienstleister-Ausweis' && (cur.version || 1) <= 1)) s.contractorTemplateId = t.id;
    ops.push(BF.saveSettings());
    return Promise.all(ops);
  }

  /* einmalig: Beispielvorlage Besucherausweis ergänzen */
  function addVisitorTemplate() {
    var s = BF.state.settings;
    if (s.visitorTpl) return Promise.resolve();
    s.visitorTpl = true;
    var ops = [BF.saveSettings()];
    if (!BF.tplByName(BF.Defaults.VISITOR_NAME)) ops.push(BF.saveTpl(BF.Defaults.besucherAusweis()));
    return Promise.all(ops);
  }

  /* einmalig: Beispielvorlage „Mitarbeiter-Ausweis mit Zugang“ ergänzen */
  function addLoginTemplate() {
    var s = BF.state.settings;
    if (s.loginTpl) return Promise.resolve();
    s.loginTpl = true;
    var ops = [BF.saveSettings()];
    if (!BF.tplByName(BF.Defaults.LOGIN_NAME)) ops.push(BF.saveTpl(BF.Defaults.mitarbeiterZugang()));
    return Promise.all(ops);
  }

  /* ---------- Start ---------- */
  function start() {
    BF.DB.open().then(BF.loadState).then(function () {
      return BF.Share.init().catch(function (e) { console.warn(e); return 'error'; });
    }).then(function (shareState) {
      if (shareState === 'permission') return askPermission();
      if (shareState === 'error' && BF.Share.configured()) return offlineDialog();
    }).then(function () {
      if (!BF.state.settings.firstStart) return firstStart();
    }).then(function () {
      // Stephan 15.12.: Sicherheitsrand standardmäßig 0 mm (Drucker druckt bis zum Rand); alten Standard 2 einmalig umstellen
      var s = BF.state.settings; if (s.safeMarginV0) return;
      s.safeMarginV0 = true; if (s.safeMargin === 2) s.safeMargin = 0;
      return BF.saveSettings();
    }).then(applyLaunchInfo).then(migrateContractors).then(addDlAddressTemplate).then(addVisitorTemplate).then(addLoginTemplate).then(function () {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      BF.Editor.init(); BF.Employees.init(); BF.Contractors.init(); BF.Departments.init(); BF.Library.init(); BF.Print.init();
      BF.$$('#nav button').forEach(function (b) { b.onclick = function () { App.show(b.dataset.view); }; });
      BF.$('#btn-settings').onclick = function () { App.show('data'); };
      // Logo/Schriftzug: zurück zur Kachelübersicht aller Ausweise (aus jeder Ansicht)
      var brand = BF.$('.brand');
      if (brand) {
        brand.onclick = App.toOverview;
        brand.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); App.toOverview(); } };
      }
      bindTheme();
      bindDrop();
      var hb = BF.$('#btn-help'); if (hb) hb.onclick = function (e) { e.stopPropagation(); App.helpMenu(hb); };
      document.addEventListener('keydown', function (e) {
        if (e.key === 'F1') { e.preventDefault(); App.help(); }
      });
      // Strg+P: nicht die Browserseite drucken, sondern zum Ausweisdruck
      document.addEventListener('keydown', function (e) {
        if (!(e.ctrlKey || e.metaKey) || e.altKey || (e.key || '').toLowerCase() !== 'p') return;
        e.preventDefault(); e.stopPropagation();
        if (document.querySelector('.modal-back')) return;
        // In Mitarbeiter/Dienstleister: den rechts gezeigten Ausweis direkt drucken
        if (current === 'employees') { BF.Employees.printSelected(); return; }
        if (current === 'contractors') { BF.Contractors.printSelected(); return; }
        if (current !== 'print') { App.show('print'); return; }
        var b = BF.$('#view-print [data-print-main]');
        if (b) b.click();
      }, true);
      bindShareUi();
      if (/(^#|&)installieren\b/.test(location.hash)) { App.renderData('shortcut'); App.show('data'); } // aus „Im Browserfenster öffnen“
      else App.show('print');  // BadgeHub startet immer im Druck
      App.checkReminder();
      BF.Update.init();
      window.addEventListener('beforeunload', function (e) {
        if (BF.Editor.isDirty()) { e.preventDefault(); e.returnValue = ''; }
      });
      window.BF_READY = true;
    }).catch(function (e) {
      console.error(e);
      document.body.innerHTML = '<div style="padding:30px;font:15px Arial"><h2>BadgeHub konnte nicht starten</h2><p>' + BF.esc(e.message) + '</p><p>Bitte die Datei <b>index.html</b> in einem aktuellen Browser wie Google Chrome oder Chromium öffnen. Im InPrivate-/Inkognito-Modus ist keine dauerhafte Speicherung möglich.</p></div>';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
