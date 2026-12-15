/* BadgeHub – gemeinsame Personen-Ansicht für Mitarbeiter und Dienstleister:
   (Seitenleiste) | Liste | Detailspalte mit Ausweisvorschau und Direktdruck */
(function () {
  var PV = {};
  BF.PeopleView = PV;
  var R = BF.Render;

  var ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    up: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    down: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    bld: '<path d="M4 21V5l8-3v19M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M2 21h20"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    clip: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/>',
    flip: '<path d="M4 9a8 8 0 0 1 14-3l2 2M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M20 4v4h-4M4 20v-4h4"/>',
    cards: '<rect x="2.5" y="7" width="15" height="11" rx="2"/><path d="M6.5 4h13a2 2 0 0 1 2 2v9"/><circle cx="7" cy="12" r="1.8"/><path d="M11 11h4M11 14h3"/>'
  };
  function ic(k) {
    var t = document.createElement('template');
    t.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + '</svg>';
    return t.content.firstChild;
  }
  PV.icon = ic;
  function btn(cls, icon, label, onclick, title) {
    return BF.h('button', { class: cls, title: title || null, onclick: onclick }, [icon ? ic(icon) : null, label ? BF.h('span', { text: label }) : null]);
  }
  PV.btn = btn;

  /* Kleine Helfer für Zellen */
  PV.relTime = function (ts) {
    if (!ts) return 'noch nie';
    // Kalendertage in lokaler Zeit (toISOString wäre UTC: Druck um 0:30 Uhr hieße sonst „gestern“)
    var d = Math.round((BF.localDate(BF.todayISO()) - BF.localDate(BF.isoOf(new Date(ts)))) / 864e5);
    if (d <= 0) return 'heute';
    if (d === 1) return 'gestern';
    if (d < 31) return 'vor ' + d + ' Tagen';
    if (d < 365) { var m = Math.round(d / 30.4); return 'vor ' + m + (m === 1 ? ' Monat' : ' Monaten'); }
    var y = Math.round(d / 365); return 'vor ' + y + (y === 1 ? ' Jahr' : ' Jahren');
  };
  PV.statusPill = function (e) {
    var v = BF.Employees.validity(e);
    var cls = v.text === 'ausgeschieden' || v.text === 'beendet' ? 'off' : v.text.indexOf('ab ') === 0 ? 'wait' : v.cls;
    return BF.h('span', { class: 'st ' + cls, text: v.text });
  };
  PV.deptChip = function (d) {
    if (!d) return BF.h('span', { class: 'muted', text: '—' });
    return BF.h('span', { class: 'chip-d', title: d.name }, [BF.h('i', { style: { background: d.color || '#9aa6b4' } }), BF.h('span', { text: d.name })]);
  };
  PV.avatar = function (e, size, color) {
    size = size || 36;
    var st = { width: size + 'px', height: size + 'px' };
    if (e.photo) return BF.h('img', { class: 'pv-av', src: e.photo, alt: '', style: st });
    var el = BF.h('div', { class: 'pv-av none', title: 'Kein Foto', style: st }, [ic('cam')]);
    if (color) el.style.borderColor = color;
    return el;
  };

  /* ---------- Ansicht anlegen ---------- */
  PV.create = function (cfg) {
    var V = {};
    var st = V.state = { q: '', side: '', onlyActive: true, today: false, sort: 'lastName', dir: 1, sel: null, checked: {}, limit: 300, back: false, justPrinted: null };
    try { st.tplId = localStorage.getItem('bf-pv-tpl-' + cfg.kind) || ''; } catch (e) { st.tplId = ''; }
    var root = cfg.root, els = {}, prevCache = {}, lastSideTop = null;

    function isActive(e) { return (e.status || 'aktiv') !== 'ausgeschieden'; }
    /* Zusatzfilter (z. B. aus der Abteilungsansicht „Handlungsbedarf“) */
    var EXTRA = {
      nophoto: ['ohne Foto', function (e) { return !e.photo; }],
      never: ['noch nie gedruckt', function (e) { return !e.lastPrinted; }],
      expiring: ['Ausweis läuft ab', function (e) { var t = BF.Employees.validity(e).text; return t === 'läuft ab' || t === 'abgelaufen'; }],
      out: [cfg.kind === 'dienstleister' ? 'beendet' : 'ausgeschieden', function (e) { return !isActive(e); }]
    };
    PV.EXTRA = EXTRA;
    function createdToday(e) { return !!e.created && BF.isoOf(new Date(e.created)) === BF.todayISO(); }
    function base() { return cfg.items().filter(function (e) { return !st.onlyActive || isActive(e); }); }
    function filtered() {
      var q = BF.normalize(st.q).trim();
      var list = base().filter(function (e) {
        if (st.side && !cfg.matchSide(e, st.side)) return false;
        if (st.extra && EXTRA[st.extra] && !EXTRA[st.extra][1](e)) return false;
        if (st.today && !createdToday(e)) return false;
        if (q) { var hay = BF.normalize(cfg.hay(e)); if (q.split(/\s+/).some(function (t) { return hay.indexOf(t) < 0; })) return false; }
        return true;
      });
      var col = cfg.columns.filter(function (c) { return c.k === st.sort; })[0];
      var key = col && col.sortVal ? col.sortVal : function (e) { return e[st.sort] == null ? '' : String(e[st.sort]); };
      list.sort(function (a, b) { return st.dir * (BF.collator.compare(key(a), key(b)) || BF.collator.compare(a.lastName || '', b.lastName || '') || BF.collator.compare(a.firstName || '', b.firstName || '')); });
      return list;
    }
    V.filtered = filtered;
    V.setSide = function (key, extra) {
      st.side = key || ''; st.q = ''; st.sel = null; st.extra = extra || '';
      // aus der Abteilungsansicht (extra angegeben, auch ''): „ausgeschieden“ zeigt nur Inaktive, alle anderen Zähler nur Aktive
      if (arguments.length > 1) st.onlyActive = extra !== 'out';
    };

    /* Vorlagen für diese Personengruppe */
    function personalTemplates() { return BF.sortedTemplates().filter(function (t) { return t.personalized !== false; }); }
    function curTpl() {
      var list = personalTemplates();
      var t = list.filter(function (x) { return x.id === st.tplId; })[0];
      if (t) return t;
      t = list.filter(function (x) { return BF.normalize(x.category || '').indexOf(cfg.tplHint) >= 0; })[0] ||
        list.filter(function (x) { return x.id === cfg.defaultTplId(); })[0] || list[0];
      return t || null;
    }
    function setTpl(id) { st.tplId = id; try { localStorage.setItem('bf-pv-tpl-' + cfg.kind, id); } catch (e) {} }

    /* ---------- Gerüst ---------- */
    V.render = function () {
      root.innerHTML = '';
      root.classList.add('pv-view');
      els.wrap = BF.h('div', { class: 'pv' + (cfg.side ? ' has-side' : '') });
      if (cfg.side) {
        els.side = BF.h('aside', { class: 'pv-side' });
        els.wrap.appendChild(els.side);
      }
      var main = BF.h('div', { class: 'pv-main' });
      els.count = BF.h('span', { class: 'count' });
      var search = BF.h('input', { type: 'search', placeholder: cfg.searchPh, value: st.q });
      search.oninput = BF.debounce(function () { st.q = search.value; st.limit = 300; renderTable(true); renderDetail(true); }, 120);
      search.onkeydown = function (ev) { if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); move(ev.key === 'ArrowDown' ? 1 : -1); } };
      els.search = search;
      var sw = BF.h('label', { class: 'switch', title: cfg.kind === 'dienstleister' ? 'Beendete Dienstleister ausblenden' : 'Ausgeschiedene Mitarbeiter ausblenden' }, [
        BF.h('input', { type: 'checkbox', id: 'only-active-' + cfg.kind }), BF.h('span', { class: 'trk' }, [BF.h('span', { class: 'knob' })]), 'Nur aktive'
      ]);
      var swIn = sw.querySelector('input'); swIn.checked = st.onlyActive;
      els.swIn = swIn;
      swIn.onchange = function () { st.onlyActive = swIn.checked; if (st.extra === 'out' && st.onlyActive) st.extra = ''; setTimeout(function () { renderSide(); renderTable(true); renderDetail(true); }, 180); };
      // „Heute angelegt“: nur heute neu angelegte Personen (Stephans Wunsch, wie in der Druckauswahl)
      var swT = BF.h('label', { class: 'switch', title: 'Nur Personen zeigen, die heute angelegt wurden' }, [
        BF.h('input', { type: 'checkbox', id: 'today-' + cfg.kind }), BF.h('span', { class: 'trk' }, [BF.h('span', { class: 'knob' })]), els.todayLbl = BF.h('span', { text: 'Heute angelegt' })
      ]);
      var swTIn = swT.querySelector('input'); swTIn.checked = st.today;
      swTIn.onchange = function () { st.today = swTIn.checked; st.limit = 300; setTimeout(function () { renderTable(true); renderDetail(true); }, 180); };
      main.appendChild(BF.h('div', { class: 'pv-tools' }, [
        BF.h('div', { class: 'title-row' }, [BF.h('h2', { text: cfg.title }), els.count]),
        BF.h('div', { class: 'search' }, [ic('search'), search]),
        sw, swT,
        els.extra = BF.h('span', { class: 'pv-extra' }),
        BF.h('span', { class: 'spacer' }),
        cfg.side ? null : btn('btn', 'up', 'CSV importieren', cfg.csvImport),
        cfg.side ? null : btn('btn', 'down', 'CSV exportieren', function () { cfg.csvExport(filtered()); }),
        btn('btn primary', 'plus', cfg.newLabel, function () { cfg.onEdit(null).then(function (e) { if (e) { st.sel = e.id; V.refresh(); } }); })
      ]));
      if (cfg.chips) { els.chips = BF.h('div', { class: 'pv-chips' }); main.appendChild(els.chips); }
      els.table = BF.h('div', { class: 'pv-table' });
      main.appendChild(els.table);
      els.foot = BF.h('div', { class: 'pv-foot muted' });
      main.appendChild(els.foot);
      els.batch = BF.h('div', { class: 'pv-batch-wrap' });
      main.appendChild(els.batch);
      els.wrap.appendChild(main);
      els.detail = BF.h('aside', { class: 'pv-detail' });
      els.wrap.appendChild(els.detail);
      root.appendChild(els.wrap);
      lastSideTop = null;
      renderSide(); renderTable(true); renderDetail(true);
    };
    /* Neu zeichnen nach Datenänderung: ohne Einflug, Eingaben bleiben erhalten */
    V.refresh = function () {
      if (!els.wrap || !root.contains(els.wrap)) return V.render();
      renderSide(); renderTable(false); renderDetail(false);
    };

    /* ---------- Seitenleiste bzw. Filterchips ---------- */
    function renderSide() {
      var all = base();
      var items = (cfg.side || cfg.chips)(all);
      if (st.side && !items.some(function (x) { return x.key === st.side; })) st.side = '';
      if (cfg.side) {
        var box = els.side; box.innerHTML = '';
        box.appendChild(BF.h('h4', { text: cfg.sideTitle }));
        var list = BF.h('div', { class: 'slist' }, [BF.h('div', { class: 'sind' })]);
        [{ key: '', label: cfg.allLabel, count: all.length }].concat(items).forEach(function (it) {
          var el = BF.h('div', { class: 'sitem' + (st.side === it.key ? ' on' : ''), title: it.label, onclick: function () { st.side = it.key; st.sel = null; renderSide(); renderTable(true); renderDetail(true); } }, [
            it.color ? BF.h('i', { style: { background: it.color } }) : ic(it.icon || 'users'), BF.h('span', { text: it.label }), BF.h('b', { text: String(it.count) })
          ]);
          list.appendChild(el);
        });
        box.appendChild(list);
        box.appendChild(BF.h('div', { class: 'sbtns' }, [btn('btn', 'up', 'CSV importieren', cfg.csvImport), btn('btn', 'down', 'CSV exportieren', function () { cfg.csvExport(filtered()); })]));
        placeSide();
      } else {
        var c = els.chips; c.innerHTML = '';
        [{ key: '', label: 'Alle', count: all.length }].concat(items).forEach(function (it) {
          c.appendChild(BF.h('button', { class: 'fchip' + (st.side === it.key ? ' on' : ''), title: it.title || it.label, onclick: function () { st.side = it.key; st.sel = null; renderSide(); renderTable(true); renderDetail(true); } }, [
            it.key ? ic(it.icon || 'bld') : null, BF.h('span', { text: it.label }), BF.h('b', { text: String(it.count) })
          ]));
        });
        if (st.side && cfg.sideAction) { c.appendChild(BF.h('span', { class: 'spacer' })); c.appendChild(cfg.sideAction(st.side, filtered())); }
      }
    }
    function placeSide() {
      var ind = els.side && BF.$('.sind', els.side), on = els.side && BF.$('.sitem.on', els.side);
      if (!ind || !on) { if (ind) ind.style.opacity = 0; return; }
      requestAnimationFrame(function () {
        if (lastSideTop !== null) { ind.style.transition = 'none'; ind.style.top = lastSideTop + 'px'; void ind.offsetWidth; ind.style.transition = ''; }
        else ind.style.transition = 'none';
        ind.style.opacity = 1; ind.style.top = on.offsetTop + 'px'; ind.style.height = on.offsetHeight + 'px';
        if (lastSideTop === null) { void ind.offsetWidth; ind.style.transition = ''; }
        lastSideTop = on.offsetTop;
      });
    }

    /* ---------- Tabelle ---------- */
    var shownList = [];
    function renderTable(anim) {
      var list = filtered(), shown = list.slice(0, st.limit);
      shownList = shown;
      if (!st.sel || !shown.some(function (e) { return e.id === st.sel; })) st.sel = shown.length ? shown[0].id : null;
      els.count.textContent = list.length;
      if (els.todayLbl) { var nT = base().filter(createdToday).length; els.todayLbl.textContent = 'Heute angelegt' + (nT ? ' (' + nT + ')' : ''); }
      els.extra.innerHTML = '';
      if (st.extra && EXTRA[st.extra]) els.extra.appendChild(BF.h('button', { class: 'fchip on', title: 'Filter entfernen', onclick: function () { st.extra = ''; renderSide(); renderTable(true); renderDetail(true); } }, [BF.h('span', { text: 'Nur: ' + EXTRA[st.extra][0] }), ic('x')]));
      if (els.swIn) els.swIn.checked = st.onlyActive;
      var scroll = els.table.querySelector('.tbl') ? els.table.querySelector('.tbl').scrollTop : 0;
      var t = BF.h('table');
      var thr = BF.h('tr');
      var all = BF.h('input', { type: 'checkbox', title: 'Alle sichtbaren auswählen' });
      all.checked = shown.length > 0 && shown.every(function (e) { return st.checked[e.id]; });
      all.onchange = function () { shown.forEach(function (e) { if (all.checked) st.checked[e.id] = true; else delete st.checked[e.id]; }); renderTable(false); };
      thr.appendChild(BF.h('th', { class: 'cb' }, [all]));
      cfg.columns.forEach(function (c) {
        var th = BF.h('th', { class: (c.cls || '') + (c.nosort ? ' nosort' : ''), text: c.l });
        if (c.clip) th.style.width = c.clip + '%';
        if (st.sort === c.k) th.appendChild(BF.h('span', { class: 'sort-ind', text: st.dir > 0 ? ' ▲' : ' ▼' }));
        if (!c.nosort) th.onclick = function () { if (st.sort === c.k) st.dir = -st.dir; else { st.sort = c.k; st.dir = 1; } renderTable(false); };
        thr.appendChild(th);
      });
      t.appendChild(BF.h('thead', {}, [thr]));
      var tb = BF.h('tbody', { class: anim ? 'anim-in' : '' });
      shown.forEach(function (e, i) {
        var cb = BF.h('input', { type: 'checkbox' }); cb.checked = !!st.checked[e.id];
        cb.onclick = function (ev) { ev.stopPropagation(); };
        cb.onchange = function () { if (cb.checked) st.checked[e.id] = true; else delete st.checked[e.id]; tr.classList.toggle('is-chk', cb.checked); renderBatch(); };
        var tr = BF.h('tr', { 'data-id': e.id, class: (e.id === st.sel ? 'sel ' : '') + (st.checked[e.id] ? 'is-chk ' : '') + (isActive(e) ? '' : 'out') }, [BF.h('td', { class: 'cb' }, [cb])].concat(cfg.columns.map(function (c) {
          var v = c.cell(e);
          if (c.clip && typeof v === 'string') v = BF.h('span', { class: 'ell', text: v });
          var td = BF.h('td', { class: (c.cls || '') + (c.clip ? ' clip' : '') || null }, [typeof v === 'string' ? document.createTextNode(v) : v]);
          if (c.clip) { var parts = td.querySelector('.who') ? Array.prototype.map.call(td.querySelectorAll('.who b, .who small'), function (x) { return x.textContent; }) : [td.textContent]; var full = parts.filter(Boolean).join(' · '); if (full && full !== '—') td.title = full; }
          return td;
        })));
        var col = cfg.rowColor && cfg.rowColor(e); if (col) tr.style.setProperty('--dc', col);
        if (anim) tr.style.animationDelay = Math.min(i * 22, 500) + 'ms';
        tr.onclick = function () { select(e.id); };
        tr.ondblclick = function () { cfg.onEdit(e.id); };
        tb.appendChild(tr);
      });
      t.appendChild(tb);
      els.table.innerHTML = '';
      var wrap = BF.h('div', { class: 'tbl' }, [t]);
      if (!cfg.items().length) wrap = BF.h('div', { class: 'tbl empty' }, [BF.h('p', { text: cfg.emptyText })]);
      else if (!shown.length) wrap.appendChild(BF.h('p', { class: 'muted pv-none', text: (st.today ? 'Heute wurde niemand angelegt, der zu den Filtern passt.' : 'Keine Treffer.') + (st.onlyActive && !st.today ? ' Tipp: „Nur aktive“ ausschalten, um auch ' + (cfg.kind === 'dienstleister' ? 'beendete' : 'ausgeschiedene') + ' zu sehen.' : '') }));
      els.table.appendChild(wrap);
      if (!anim) wrap.scrollTop = scroll;
      els.foot.innerHTML = '';
      els.foot.appendChild(document.createTextNode(list.length + ' von ' + cfg.items().length + ' ' + cfg.plural + (list.length > shown.length ? ' – ' + shown.length + ' angezeigt' : '') + ' · Pfeiltasten ↑ ↓ blättern, Doppelklick bearbeitet'));
      if (list.length > shown.length) els.foot.appendChild(BF.h('button', { class: 'btn small', text: 'Weitere anzeigen', onclick: function () { st.limit += 500; renderTable(false); } }));
      renderBatch();
    }
    function select(id) {
      if (st.sel === id) return;
      st.sel = id; st.back = false;
      BF.$$('tbody tr', els.table).forEach(function (x) { x.classList.toggle('sel', x.getAttribute('data-id') === id); });
      renderDetail(true);
    }
    function move(d) {
      var i = shownList.findIndex(function (e) { return e.id === st.sel; });
      var n = shownList[Math.max(0, Math.min(shownList.length - 1, i + d))]; if (!n) return;
      select(n.id);
      var tr = els.table.querySelector('tr[data-id="' + n.id + '"]'); if (tr) tr.scrollIntoView({ block: 'nearest' });
    }
    V.move = move;

    /* ---------- Mehrfachauswahl ---------- */
    function checkedIds() { return Object.keys(st.checked).filter(function (id) { var e = BF.empById(id); return e && cfg.items().indexOf(e) >= 0; }); }
    function renderBatch() {
      var ids = checkedIds();
      els.batch.innerHTML = '';
      if (!ids.length) return;
      var bar = BF.h('div', { class: 'pv-batch' }, [BF.h('b', { text: ids.length + ' ausgewählt' }),
        btn('btn primary small', 'print', 'Stapeldruck', function () { BF.App.show('print'); BF.Print.batch(ids, cfg.kind); })]);
      cfg.bulk(ids, bar, function () { st.checked = {}; });
      bar.appendChild(btn('btn small', 'x', null, function () { st.checked = {}; renderTable(false); }, 'Auswahl aufheben'));
      els.batch.appendChild(bar);
    }

    /* ---------- Detailspalte ---------- */
    function renderDetail(anim) {
      var box = els.detail; if (!box) return;
      var e = st.sel ? BF.empById(st.sel) : null;
      box.innerHTML = '';
      if (!e) { box.appendChild(BF.h('div', { class: 'pv-d-empty muted' }, [ic(cfg.kind === 'dienstleister' ? 'bld' : 'users'), BF.h('p', { text: 'Links eine Person anklicken, um Ausweis und Details zu sehen.' })])); return; }
      var inner = BF.h('div', { class: 'inner' + (anim ? ' anim' : '') });
      inner.appendChild(BF.h('div', { class: 'pv-d-head' }, [PV.avatar(e, 58, cfg.rowColor && cfg.rowColor(e)),
        BF.h('div', {}, [BF.h('h3', { text: BF.empName(e) || '(ohne Namen)' }), BF.h('div', { class: 'muted', text: cfg.subtitle(e) }), BF.h('div', { style: 'margin-top:6px' }, [PV.statusPill(e)])])]));

      // Ausweis wählen
      var tpls = personalTemplates(), tpl = curTpl();
      if (!tpl) {
        inner.appendChild(BF.h('div', { class: 'notice err', text: 'Keine personalisierte Vorlage vorhanden. Bitte zuerst unter „Vorlagen“ eine anlegen.' }));
      } else {
        var sel = BF.h('select', { class: 'pv-tplsel', title: 'Welcher Ausweis gedruckt wird' });
        var groups = {};
        tpls.forEach(function (t) { var c = t.category || 'Ohne Kategorie'; (groups[c] = groups[c] || []).push(t); });
        Object.keys(groups).forEach(function (c) {
          var og = BF.h('optgroup', { label: c });
          groups[c].forEach(function (t) { var o = BF.h('option', { value: t.id, text: t.name }); if (t.id === tpl.id) o.selected = true; og.appendChild(o); });
          sel.appendChild(og);
        });
        sel.onchange = function () { setTpl(sel.value); st.back = false; drawPreview(true); };
        inner.appendChild(BF.h('label', { class: 'pv-tplrow' }, [BF.h('span', { class: 'muted', text: 'Ausweis' }), ic('cards'), sel]));
      }
      var prev = BF.h('div', { class: 'pv-prev' });
      inner.appendChild(prev);

      // Hinweise
      var v = BF.Employees.validity(e);
      if (!isActive(e)) inner.appendChild(note('', 'alert', (cfg.kind === 'dienstleister' ? 'Einsatz beendet.' : 'Ausgeschieden.') + ' Drucken ist trotzdem möglich.'));
      else if (v.text === 'abgelaufen') inner.appendChild(note('warn', 'alert', 'Die Gültigkeit ist am ' + BF.formatDate(e.validUntil) + ' abgelaufen.'));
      if (tpl && R.usesPhoto(tpl) && !e.photo) inner.appendChild(note('warn', 'cam', 'Kein Foto hinterlegt. Beim Drucken fragt BadgeHub nach.'));

      // Knöpfe
      var just = st.justPrinted && st.justPrinted.id === e.id && Date.now() - st.justPrinted.t < 2500;
      var pb = btn('btn primary pv-print' + (just ? ' done' : ''), just ? 'check' : 'print', just ? 'Gedruckt' : 'Ausweis drucken', function () { doPrint(e, pb, prev); });
      pb.disabled = !tpl;
      var photoBtn = btn('btn', 'cam', null, function () { photoMenu(e, photoBtn); }, 'Foto aufnehmen oder ändern');
      inner.appendChild(BF.h('div', { class: 'pv-acts' }, [pb,
        btn('btn', 'pen', 'Bearbeiten', function () { cfg.onEdit(e.id); }), photoBtn,
        btn('ib del', 'trash', null, function () { cfg.onRemove(e.id); }, 'Löschen')]));

      // Fakten
      var facts = BF.h('div', { class: 'pv-facts' });
      cfg.facts(e).forEach(function (f) { facts.appendChild(BF.h('div', { class: 'fact' + (f[2] ? ' wide' : '') }, [BF.h('small', { text: f[0] }), typeof f[1] === 'string' ? BF.h('span', { text: f[1] }) : f[1]])); });
      inner.appendChild(facts);

      // Druckverlauf
      var hist = BF.h('div', { class: 'pv-hist' }, [BF.h('h4', { text: 'Druckverlauf' })]);
      var hl = BF.h('div'); hist.appendChild(hl);
      inner.appendChild(hist);
      box.appendChild(inner);
      BF.DB.getAll('printlog').then(function (all) {
        var mine = all.filter(function (l) { return l.employeeId === e.id && l.kind !== 'Testdruck'; }).sort(function (a, b) { return b.time - a.time; });
        if (!mine.length) { hl.appendChild(BF.h('div', { class: 'muted', text: 'Noch nie gedruckt' })); return; }
        mine.slice(0, 5).forEach(function (l, k) {
          hl.appendChild(BF.h('div', { class: just && k === 0 ? 'newrow' : '' }, [BF.h('span', { text: BF.formatDateTime(l.time) }), BF.h('span', { class: 'muted', text: l.templateName || '' })]));
        });
        if (mine.length > 5) hl.appendChild(BF.h('div', { class: 'muted', text: '… insgesamt ' + mine.length + '× gedruckt' }));
      }, function () {});

      function drawPreview(animate) {
        prev.innerHTML = '';
        if (!tpl) return;
        tpl = curTpl();
        var side = st.back && tpl.back && tpl.back.enabled ? 'back' : 'front';
        var size = R.cardSize(tpl);
        // Abteilung (Name, Kürzel, Farbe) steht auch auf dem Ausweis: Änderungen dort müssen die Vorschau erneuern
        var dep = BF.deptById(e.deptId);
        var key = [tpl.id, tpl.version || 0, tpl.modified || 0, side, e.id, e.modified || 0, e.photo ? e.photo.length : 0,
          dep ? dep.modified || 0 : '', dep ? dep.name + '/' + (dep.short || '') + '/' + (dep.color || '') : '', BF.todayISO()].join('|');
        var img = BF.h('img', { class: 'pv-card ' + (size.w < size.h ? 'hoch' : 'quer') + (animate ? ' anim' : ''), alt: 'Ausweisvorschau' });
        var wrap = BF.h('div', { class: 'pv-card-wrap', title: tpl.back && tpl.back.enabled ? 'Klicken: Vorder-/Rückseite' : '' }, [img]);
        if (tpl.back && tpl.back.enabled) {
          wrap.classList.add('flippable');
          wrap.onclick = function () { st.back = !st.back; drawPreview(true); };
          wrap.appendChild(BF.h('span', { class: 'pv-side-tag' }, [ic('flip'), side === 'front' ? 'Vorderseite' : 'Rückseite']));
        }
        prev.appendChild(wrap);
        if (prevCache[key]) { img.src = prevCache[key]; return; }
        R.preload(tpl, e).then(function () {
          var c = R.sideCanvas(tpl, side, e, { scale: 8, missingPhoto: 'placeholder' });
          // Zwischenspeicher begrenzen (Blättern durch Hunderte Personen)
          var keys = Object.keys(prevCache); if (keys.length > 60) keys.slice(0, 20).forEach(function (k) { delete prevCache[k]; });
          prevCache[key] = c.toDataURL('image/png');
          img.src = prevCache[key];
        }, function () {});
      }
      drawPreview(anim);
    }
    function note(cls, icon, text) { return BF.h('div', { class: 'pv-note ' + cls }, [ic(icon), BF.h('span', { text: text })]); }

    function doPrint(e, pb, prev) {
      var tpl = curTpl(); if (!tpl || pb.classList.contains('busy')) return;
      setTpl(tpl.id);
      pb.classList.add('busy');
      var card = BF.$('.pv-card', prev); if (card) { card.classList.remove('anim', 'back-in'); void card.offsetWidth; card.classList.add('feed'); }
      setTimeout(function () {
        BF.Print.printJobs([{ tpl: tpl, emp: e }], {}).then(function (ok) {
          pb.classList.remove('busy');
          if (card) card.classList.remove('feed');
          if (ok) { st.justPrinted = { id: e.id, t: Date.now() }; renderTable(false); renderDetail(false); var c2 = BF.$('.pv-card', els.detail); if (c2) c2.classList.add('back-in'); setTimeout(function () { if (st.sel === e.id && els.detail) renderDetail(false); }, 2600); }
          else renderDetail(false);
        });
      }, 380);
    }
    V.printSelected = function () { var b = els.detail && BF.$('.pv-print', els.detail); if (b && !b.disabled) b.click(); };

    function photoMenu(e, anchor) {
      var old = BF.$('.pv-menu'); if (old) { old.remove(); return; }
      function set(p) { return p.then(function (d) { if (d) { e.photo = d; return BF.saveEmp(e).then(function () { BF.toast('Foto gespeichert', 'ok'); }); } }); }
      var m = BF.h('div', { class: 'pv-menu' }, [
        btn('', 'file', 'Foto hochladen', function () { m.remove(); set(BF.Photo.upload()); }),
        btn('', 'cam', 'Webcam', function () { m.remove(); set(BF.Photo.webcam()); }),
        btn('', 'clip', 'Aus Zwischenablage', function () { m.remove(); set(BF.Photo.fromClipboard()); }),
        e.photo ? btn('', 'pen', 'Neu zuschneiden', function () { m.remove(); set(BF.Photo.crop(e.photo)); }) : null,
        e.photo ? btn('danger', 'trash', 'Foto entfernen', function () {
          m.remove();
          BF.confirm('Foto entfernen', 'Das Foto von ' + BF.empName(e) + ' löschen?', 'Entfernen', true).then(function (ok) {
            if (ok) { e.photo = ''; BF.saveEmp(e).then(function () { BF.toast('Foto entfernt', 'ok'); }); }
          });
        }) : null
      ]);
      anchor.parentNode.appendChild(m);
      setTimeout(function () { document.addEventListener('click', function off(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('click', off); } }); }, 0);
    }

    /* Pfeiltasten ohne Fokus in einem Eingabefeld */
    document.addEventListener('keydown', function (ev) {
      if (!root.classList.contains('active') || document.querySelector('.modal-back')) return;
      var tag = (ev.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); move(ev.key === 'ArrowDown' ? 1 : -1); }
    });
    return V;
  };
})();
