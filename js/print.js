/* BadgeHub – Drucken (Einzel, Stapel, Protokoll, Kalibrierung) */
(function () {
  var P = {};
  BF.Print = P;
  var R = BF.Render;
  var root;
  var printGen = 0;
  var st = { tab: 'print', type: '', q: '', dept: '', company: '', showInactive: false, today: false, sel: null, checked: {}, logQ: '', tplId: null, tplQ: '', vCount: 1, vFields: {}, vNumber: true };
  try { st.tplId = localStorage.getItem('bf-print-tpl') || null; } catch (e) {}

  P.init = function () {
    root = BF.$('#view-print');
    BF.bus.on('data', BF.coalesce(function () { if (root.classList.contains('active') && st.tab === 'print') renderList(); }));
    BF.bus.on('templates', function () { if (root.classList.contains('active') && st.tab === 'print') P.render(); });
  };

  function curTpl() { return st.tplId ? BF.tplById(st.tplId) : null; }
  function isPersonal(t) { return !!t && t.personalized !== false; }
  P.currentTemplate = curTpl;
  var stepAnim = false;
  P.setTemplate = function (id) {
    var changed = st.tplId !== id;
    stepAnim = true;
    st.tplId = id || null; st.tab = 'print';
    try { if (id) localStorage.setItem('bf-print-tpl', id); } catch (e) {}
    if (changed) { st.vFields = {}; st.vCount = 1; }
    var t = curTpl();
    if (t && changed && isPersonal(t) && !Object.keys(st.checked).length && !st.sel) {
      var c = BF.normalize((t.category || '') + ' ' + t.name);
      st.type = /dienstleist/.test(c) ? 'dienstleister' : (/mitarbeiter/.test(c) ? 'mitarbeiter' : '');
      st.dept = ''; st.company = '';
    }
    P.render();
  };
  /* Zurück zur Kachelübersicht aller Ausweise (Logo-Klick, „Ausweis wechseln“). Gewählte Personen bleiben. */
  P.overview = function () {
    st.tab = 'print'; st.tplId = null; st.tplQ = ''; pickerAnimated = false;
    try { localStorage.removeItem('bf-print-tpl'); } catch (e) {}
  };
  P.select = function (id) {
    if (!isPersonal(curTpl())) st.tplId = null;
    st.tab = 'print'; st.sel = id; st.q = '';
    var e = BF.empById(id);
    if (e && st.type && st.type !== (BF.isContractor(e) ? 'dienstleister' : 'mitarbeiter')) st.type = '';
    P.render();
  };
  P.batch = function (ids, type) {
    if (!isPersonal(curTpl())) st.tplId = null;
    st.tab = 'print'; st.checked = {};
    if (type) { st.type = type; st.dept = ''; st.company = ''; }
    ids.forEach(function (id) { st.checked[id] = true; });
    if (ids.length) st.sel = ids[0];
    P.render();
  };

  function S() { return BF.state.settings; }

  P.render = function () {
    var stTip = document.getElementById('st-tip'); if (stTip) stTip.classList.remove('on');
    root.innerHTML = '';
    var wrap = BF.h('div', { style: 'padding:0 20px' });
    var tabs = BF.h('div', { class: 'tabs', style: 'margin-top:10px' });
    [['print', 'Ausweis drucken'], ['log', 'Druckprotokoll'], ['stats', 'Statistik'], ['setup', 'Drucker & Kalibrierung']].forEach(function (t) {
      tabs.appendChild(BF.h('button', { class: st.tab === t[0] ? 'active' : '', text: t[1], onclick: function () { st.tab = t[0]; P.render(); } }));
    });
    wrap.appendChild(tabs);
    root.appendChild(wrap);
    if (st.tab === 'print') renderPrintTab();
    else if (st.tab === 'log') renderLog();
    else if (st.tab === 'stats') BF.Stats.render(root);
    else renderSetup();
  };

  /* ---------- Tab: Drucken ---------- */
  function renderPrintTab() {
    var t = curTpl();
    if (!t) return renderTplPicker();
    var anim = stepAnim; stepAnim = false;
    var n0 = root.children.length;
    root.appendChild(tplBar(t));
    // Datenordner fehlt: Hinweis direkt beim Drucken (Sichtbarkeit über body.share-offline, also immer aktuell)
    root.appendChild(BF.h('div', { class: 'notice warn offline-note', style: 'margin:8px 20px 0', text: 'Datenordner nicht erreichbar: Die Daten sind eventuell nicht aktuell. Prüfe Name, Gültigkeit und Foto vor dem Druck.' }));
    if (isPersonal(t)) renderPersonTab(); else renderVisitor(t);
    if (anim) Array.prototype.slice.call(root.children, n0).forEach(function (el, k) { el.classList.add('step-in'); el.style.animationDelay = (k * 90) + 'ms'; });
  }

  /* Schritt 1: Ausweis (Vorlage) wählen */
  var thumbCache = {};
  function tplThumb(t, img) {
    var key = t.id + ':' + (t.modified || 0);
    if (thumbCache[key]) { img.src = thumbCache[key]; return; }
    BF.Library.thumb(t, 'front').then(function (d) { thumbCache[key] = d; img.src = d; }, function () {});
  }
  /* Kategorie-Spalten: eingeklappt/angeheftet pro PC merken */
  var catPrefs = { collapsed: {}, pinned: [] };
  try { var cp = JSON.parse(localStorage.getItem('bf-print-cats') || 'null'); if (cp) { catPrefs.collapsed = cp.collapsed || {}; catPrefs.pinned = cp.pinned || []; } } catch (e) {}
  function saveCatPrefs() { try { localStorage.setItem('bf-print-cats', JSON.stringify(catPrefs)); } catch (e) {} }
  var CAT_COLORS = ['#c8323c', '#1f6fb2', '#1e8449', '#8e44ad', '#d4880f', '#16808a', '#b03a78', '#4b5d73', '#2c7a4b', '#a5521b'];
  function catColor(name) {
    var n = BF.normalize(name);
    if (/besuch/.test(n)) return '#c8323c';
    if (/dienstleist/.test(n)) return '#1f6fb2';
    if (/mitarbeiter/.test(n)) return '#1e8449';
    var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
    return CAT_COLORS[h % CAT_COLORS.length];
  }
  var pickerAnimated = false;

  function renderTplPicker() {
    var wrap = BF.h('div', { class: 'tpl-picker' });
    var animate = !pickerAnimated; pickerAnimated = true;
    var pre = Object.keys(st.checked).filter(function (id) { return BF.empById(id); });
    var preEmp = st.sel ? BF.empById(st.sel) : null;
    var search = BF.h('input', { type: 'search', placeholder: 'Ausweis suchen (Name oder Kategorie)…', value: st.tplQ, id: 'tpl-search' });
    wrap.appendChild(BF.h('div', { class: 'tpl-picker-head' }, [
      BF.h('div', {}, [BF.h('h2', { text: 'Welchen Ausweis möchten Sie drucken?' }),
        BF.h('p', { class: 'muted', text: pre.length > 1 ? pre.length + ' Personen sind ausgewählt. Wählen Sie jetzt den Ausweis.' : (preEmp ? 'Ausgewählt: ' + BF.empName(preEmp) + '. Wählen Sie jetzt den Ausweis.' : 'Erst den Ausweis wählen, danach die Person.') })]),
      search
    ]));
    var recent = BF.h('div', { class: 'tpl-recent hidden' });
    wrap.appendChild(recent);
    var cols = BF.h('div', { class: 'tpl-columns' + (animate ? ' anim' : '') });
    wrap.appendChild(cols);

    // häufig gedruckte Ausweise (letzte 90 Tage)
    BF.DB.getAll('printlog').then(function (all) {
      var since = Date.now() - 90 * 864e5, cnt = {}, last = {};
      all.forEach(function (l) {
        if (l.kind === 'Testdruck' || !l.templateId || l.time < since || !BF.tplById(l.templateId)) return;
        cnt[l.templateId] = (cnt[l.templateId] || 0) + 1; last[l.templateId] = Math.max(last[l.templateId] || 0, l.time);
      });
      var ids = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || last[b] - last[a]; }).slice(0, 5);
      if (!ids.length) return;
      recent.innerHTML = '';
      recent.appendChild(BF.h('span', { class: 'tpl-recent-label', text: 'Häufig gedruckt' }));
      ids.forEach(function (id, k) {
        var t = BF.tplById(id), img = BF.h('img', { alt: '' }); tplThumb(t, img);
        var b = BF.h('button', { class: 'tpl-recent-item', title: cnt[id] + '× gedruckt, zuletzt ' + BF.formatDateTime(last[id]), style: { animationDelay: (animate ? 120 + k * 60 : 0) + 'ms' } }, [img, BF.h('span', { text: t.name })]);
        b.onclick = function () { P.setTemplate(id); };
        recent.appendChild(b);
      });
      recent.classList.remove('hidden');
    }, function () {});

    function draw(anim) {
      cols.innerHTML = '';
      var q = BF.normalize(st.tplQ).trim();
      var groups = {}, order = [];
      BF.sortedTemplates().forEach(function (t) {
        var cat = t.category || 'Ohne Kategorie';
        if (q) {
          var hay = BF.normalize(cat + ' ' + t.name + ' ' + (t.description || ''));
          if (!q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; })) return;
        }
        if (!groups[cat]) { groups[cat] = []; order.push(cat); }
        groups[cat].push(t);
      });
      var pins = catPrefs.pinned.filter(function (c) { return groups[c]; });
      order = pins.concat(order.filter(function (c) { return pins.indexOf(c) < 0; }));
      order.forEach(function (cat, ci) {
        var list = groups[cat];
        var pinned = pins.indexOf(cat) >= 0;
        var collapsed = !q && !!catPrefs.collapsed[cat];
        var col = BF.h('section', { class: 'tpl-col' + (collapsed ? ' collapsed' : '') + (pinned ? ' pinned' : ''), 'data-cat': cat, style: { animationDelay: (anim ? ci * 70 : 0) + 'ms' } });
        col.style.setProperty('--cat', catColor(cat));
        var pinBtn = BF.h('button', { class: 'col-btn pin' + (pinned ? ' on' : ''), title: pinned ? 'Nicht mehr anheften' : 'Anheften (immer vorne anzeigen)', html: '<svg viewBox="0 0 24 24" width="15" height="15"><path fill="currentColor" d="M16 3l5 5-2 1-3 3 1 5-2 2-4-4-5 5-1-1 5-5-4-4 2-2 5 1 3-3z"/></svg>' });
        pinBtn.onclick = function (ev) {
          ev.stopPropagation();
          var k = catPrefs.pinned.indexOf(cat);
          if (k >= 0) catPrefs.pinned.splice(k, 1); else catPrefs.pinned.push(cat);
          saveCatPrefs(); draw(false);
        };
        var head = BF.h('header', { class: 'tpl-col-head', title: collapsed ? 'Aufklappen' : 'Einklappen' }, [
          BF.h('span', { class: 'chev', text: '▾' }),
          BF.h('b', { text: cat }),
          BF.h('span', { class: 'count', text: String(list.length) }),
          pinBtn
        ]);
        head.onclick = function () {
          if (q) return;
          if (catPrefs.collapsed[cat]) delete catPrefs.collapsed[cat]; else catPrefs.collapsed[cat] = true;
          saveCatPrefs(); col.classList.toggle('collapsed');
          head.title = col.classList.contains('collapsed') ? 'Aufklappen' : 'Einklappen';
        };
        col.appendChild(head);
        var body = BF.h('div', { class: 'tpl-col-body' });
        list.forEach(function (t, k) {
          var img = BF.h('img', { alt: '' }); tplThumb(t, img);
          var b = BF.h('button', { class: 'tpl-choice big' + (t.id === st.tplId ? ' current' : ''), 'data-tpl': t.id, style: { animationDelay: (anim ? ci * 70 + 90 + k * 55 : 0) + 'ms' } }, [
            BF.h('div', { class: 'imgs' }, [img]),
            BF.h('div', { class: 'meta' }, [BF.h('b', { text: t.name }),
              BF.h('small', { class: 'muted', text: (t.orientation === 'portrait' ? 'Hochformat' : 'Querformat') + (t.back && t.back.enabled ? ' · beidseitig' : ' · einseitig') }),
              !isPersonal(t) ? BF.h('span', { class: 'pill', text: 'ohne Person, mit Anzahl', style: 'margin-top:4px' }) : null])
          ]);
          b.onclick = function () { P.setTemplate(t.id); };
          body.appendChild(b);
        });
        col.appendChild(body);
        cols.appendChild(col);
      });
      cols.classList.toggle('anim', !!anim);
      if (!order.length) cols.appendChild(BF.h('p', { class: 'muted', text: BF.state.templates.length ? 'Kein Ausweis gefunden.' : 'Noch keine Vorlagen vorhanden. Unter „Vorlagen“ eine anlegen oder laden.' }));
    }
    search.oninput = function () { st.tplQ = search.value; draw(false); };
    search.onkeydown = function (e) { if (e.key === 'Enter') { var f = cols.querySelector('.tpl-choice'); if (f) f.click(); } };
    draw(animate);
    root.appendChild(wrap);
    setTimeout(function () { search.focus(); }, 30);
  }
  function tplBar(t) {
    var img = BF.h('img', { alt: '' }); tplThumb(t, img);
    return BF.h('div', { class: 'tpl-bar' }, [
      img,
      BF.h('div', { style: 'flex:1;min-width:0' }, [
        BF.h('small', { class: 'muted', text: 'Ausweis' }),
        BF.h('b', { id: 'print-tpl-name', text: t.name }),
        BF.h('small', { class: 'muted', text: (t.category || 'Ohne Kategorie') + (isPersonal(t) ? '' : ' · ohne Person, mit Anzahl') })
      ]),
      (function () {
        var b = BF.h('button', { class: 'btn btn-switch', id: 'btn-change-tpl', title: 'Zurück zur Auswahl aller Ausweise', onclick: function () { P.overview(); P.render(); } }); // nach Neuladen wieder die Kachelübersicht
        b.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14M14 4l4 4-4 4"/><path d="M20 16H6M10 12l-4 4 4 4"/></svg><span>Anderen Ausweis wählen</span>';
        return b;
      })(),
      BF.h('button', { class: 'btn', text: '✎ Vorlage bearbeiten', title: 'Öffnet die Vorlage im Vorlagen-Editor', onclick: function () { BF.App.show('editor').then(function () { BF.Editor.open(t.id); }); } })
    ]);
  }

  /* Schritt 2 (personalisiert): Person(en) wählen */
  function renderPersonTab() {
    var lay = BF.h('div', { class: 'print-layout', style: 'padding-top:0' });
    var pick = BF.h('div', { class: 'emp-pick' });
    var search = BF.h('input', { type: 'search', placeholder: 'Name, Nummer oder Firma…', value: st.q, id: 'print-search' });
    search.oninput = function () { st.q = search.value; renderList(); };
    search.onkeydown = function (e) {
      if (e.key === 'Enter') { var first = BF.$('.emp-item', BF.$('#print-items')); if (first) first.click(); }
    };
    var typeTabs = BF.h('div', { class: 'side-tabs', style: 'width:100%;display:flex' });
    [['', 'Alle'], ['mitarbeiter', 'Mitarbeiter'], ['dienstleister', 'Dienstleister']].forEach(function (t) {
      typeTabs.appendChild(BF.h('button', { class: st.type === t[0] ? 'active' : '', style: 'flex:1', text: t[1], onclick: function () { st.type = t[0]; st.dept = ''; st.company = ''; P.render(); } }));
    });
    var dept;
    if (st.type === 'dienstleister') {
      dept = BF.select([{ value: '', label: 'Alle Firmen' }].concat(BF.contractorCompanies().map(function (c) { return { value: c, label: c }; })), st.company);
      dept.onchange = function () { st.company = dept.value; renderList(); };
    } else {
      dept = BF.select([{ value: '', label: 'Alle Abteilungen' }].concat(BF.sortedDepts().map(function (d) { return { value: d.id, label: d.name }; })), st.dept);
      dept.onchange = function () { st.dept = dept.value; renderList(); };
      if (st.type === '') dept.title = 'Abteilungsfilter (gilt für Mitarbeiter)';
    }
    var inact = BF.h('input', { type: 'checkbox' }); inact.checked = st.showInactive;
    inact.onchange = function () { st.showInactive = inact.checked; renderList(); };
    // „Heute angelegt“: nur Personen, die heute neu angelegt wurden (z. B. um alle neuen Ausweise auf einmal zu drucken)
    var todayN = BF.state.employees.filter(function (e) { return createdToday(e) && typeOk(e); }).length;
    var today = BF.h('input', { type: 'checkbox' }); today.checked = st.today;
    today.onchange = function () { st.today = today.checked; renderList(); };
    pick.appendChild(BF.h('div', { class: 'head' }, [
      typeTabs,
      BF.h('div', { style: 'margin-top:6px' }, [search]),
      BF.h('div', { class: 'row', style: 'margin-top:6px' }, [dept]),
      BF.h('div', { class: 'row', style: 'margin-top:6px;gap:14px' }, [
        BF.h('label', { class: 'chk', style: 'white-space:nowrap' }, [inact, 'Inaktive zeigen']),
        BF.h('label', { class: 'chk', style: 'white-space:nowrap', title: 'Nur Personen zeigen, die heute angelegt wurden' }, [today, 'Heute angelegt' + (todayN ? ' (' + todayN + ')' : '')])
      ]),
      BF.h('div', { class: 'row', style: 'margin-top:6px;justify-content:flex-end' }, [
        BF.h('button', { class: 'btn small', text: 'Alle sichtbaren wählen', onclick: function () { visible().forEach(function (e) { st.checked[e.id] = true; }); renderList(); renderBatch(); } })
      ])
    ]));
    pick.appendChild(BF.h('div', { class: 'items', id: 'print-items' }));
    lay.appendChild(pick);
    var right = BF.h('div');
    right.appendChild(BF.h('div', { id: 'batch-box' }));
    right.appendChild(BF.h('div', { id: 'preview-box' }));
    lay.appendChild(right);
    root.appendChild(lay);
    renderList(); renderBatch(); renderPreview();
    setTimeout(function () { search.focus(); }, 30);
  }

  function createdToday(e) { return !!e.created && BF.isoOf(new Date(e.created)) === BF.todayISO(); }
  function typeOk(e) { var isC = BF.isContractor(e); return !(st.type === 'dienstleister' && !isC) && !(st.type === 'mitarbeiter' && isC); }
  function visible() {
    var q = BF.normalize(st.q).trim();
    return BF.state.employees.filter(function (e) {
      if (!st.showInactive && (e.status || 'aktiv') !== 'aktiv') return false;
      var isC = BF.isContractor(e);
      if (!typeOk(e)) return false;
      if (st.today && !createdToday(e)) return false;
      if (st.dept && e.deptId !== st.dept) return false;
      if (st.company && (e.company || '').trim() !== st.company) return false;
      if (q) {
        var hay = BF.normalize([e.firstName, e.lastName, e.number, (BF.deptById(e.deptId) || {}).name, isC ? e.company : ''].join(' '));
        if (q.split(/\s+/).some(function (t) { return hay.indexOf(t) < 0; })) return false;
      }
      return true;
    }).sort(function (a, b) { return BF.collator.compare(a.lastName, b.lastName) || BF.collator.compare(a.firstName, b.firstName); });
  }

  function renderList() {
    var box = BF.$('#print-items'); if (!box) return;
    box.innerHTML = '';
    var list = visible();
    list.slice(0, 300).forEach(function (e) {
      var d = BF.deptById(e.deptId);
      var cb = BF.h('input', { type: 'checkbox', title: 'Für Stapeldruck auswählen' }); cb.checked = !!st.checked[e.id];
      cb.onclick = function (ev) { ev.stopPropagation(); };
      cb.onchange = function () { if (cb.checked) st.checked[e.id] = true; else delete st.checked[e.id]; renderBatch(); };
      var v = BF.Employees.validity(e);
      var item = BF.h('div', { class: 'emp-item' + (st.sel === e.id ? ' active' : '') }, [
        cb,
        e.photo ? BF.h('img', { class: 'thumb', src: e.photo }) : BF.h('div', { class: 'thumb none', text: '?' }),
        BF.h('div', { class: 'info' }, [
          BF.h('b', { text: e.lastName + ', ' + e.firstName }),
          BF.h('small', { text: e.number + (BF.isContractor(e) ? ' · ' + (e.company || 'Dienstleister') : (d ? ' · ' + d.name : '')) })
        ]),
        v.cls !== 'ok' ? BF.h('span', { class: 'pill ' + v.cls, text: v.text }) : null
      ]);
      item.onclick = function () { st.sel = e.id; BF.$$('.emp-item', box).forEach(function (x) { x.classList.remove('active'); }); item.classList.add('active'); renderPreview(); };
      box.appendChild(item);
    });
    if (!list.length) box.appendChild(BF.h('p', { class: 'muted', style: 'padding:10px', text: !BF.state.employees.length ? 'Noch keine Mitarbeiter vorhanden.' : st.today ? 'Heute wurde niemand angelegt, der zu den Filtern passt.' : 'Keine Treffer.' }));
    if (list.length > 300) box.appendChild(BF.h('p', { class: 'muted', style: 'padding:10px', text: (list.length - 300) + ' weitere – bitte Suche verfeinern.' }));
  }

  function checkedIds() { return Object.keys(st.checked).filter(function (id) { return BF.empById(id); }); }

  function renderBatch() {
    var box = BF.$('#batch-box'); if (!box) return;
    box.innerHTML = '';
    var ids = checkedIds();
    if (!ids.length) return;
    var emps = ids.map(BF.empById);
    var noPhoto = emps.filter(function (e) { return !e.photo; }).length;
    box.appendChild(BF.h('div', { class: 'card-panel', style: 'margin-bottom:14px' }, [
      BF.h('div', { class: 'row' }, [
        BF.h('h3', { text: '🗂 Stapeldruck: ' + ids.length + ' Ausweis' + (ids.length > 1 ? 'e' : ''), style: 'flex:1' }),
        BF.h('button', { class: 'btn', text: 'Auswahl leeren', onclick: function () { st.checked = {}; renderList(); renderBatch(); } }),
        BF.h('button', { class: 'btn primary', 'data-print-main': '1', text: '🖨 Stapel drucken', onclick: function () {
          P.printJobs(emps.map(function (e) { return { tpl: templateFor(e), emp: e }; }), { batch: true });
        } })
      ]),
      BF.h('p', { class: 'muted', style: 'margin:8px 0 0', text: 'Alle mit „' + (curTpl() ? curTpl().name : '—') + '“' + (noPhoto ? ' · ' + noPhoto + ' ohne Foto' : '') })
    ]));
  }

  function templateFor() { return curTpl(); }

  function renderPreview() {
    var box = BF.$('#preview-box'); if (!box) return;
    box.innerHTML = '';
    var e = st.sel ? BF.empById(st.sel) : null;
    if (!e) {
      var recent = BF.h('div');
      box.appendChild(BF.h('div', { class: 'card-panel' }, [
        BF.h('h3', { text: 'Wen möchten Sie drucken?' }),
        BF.h('p', { class: 'muted', text: 'Links Name, Nummer oder Firma eingeben und die Person anklicken. Mit den Kästchen mehrere Personen für den Stapeldruck auswählen.' }),
        recent
      ]));
      BF.DB.getAll('printlog').then(function (all) {
        all.sort(function (a, b) { return b.time - a.time; });
        var seen = {}, rows = [];
        all.forEach(function (l) {
          if (rows.length >= 6 || l.kind === 'Testdruck' || !l.employeeId || seen[l.employeeId]) return;
          var x = BF.empById(l.employeeId); seen[l.employeeId] = 1;
          if (x) rows.push([x, l]);
        });
        if (!rows.length) return;
        recent.appendChild(BF.h('h4', { text: 'Zuletzt gedruckt', style: 'margin:14px 0 6px' }));
        rows.forEach(function (r) {
          recent.appendChild(BF.h('button', { class: 'recent-item', onclick: function () { P.select(r[0].id); } }, [
            BF.h('b', { text: BF.empName(r[0]) }), BF.h('span', { class: 'muted', text: ' · ' + r[0].number + ' · ' + BF.formatDateTime(r[1].time) })
          ]));
        });
      }, function () {});
      return;
    }
    var tpl = templateFor(e);
    var d = BF.deptById(e.deptId);
    var panel = BF.h('div', { class: 'card-panel' });
    panel.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap;margin-bottom:12px' }, [
      BF.h('div', { style: 'flex:1;min-width:200px' }, [
        BF.h('h3', { text: BF.empName(e) }),
        BF.h('small', { class: 'muted', text: (BF.isContractor(e) ? 'Dienstleister · ' + (e.company || '') + ' · Nr. ' + e.number + (e.validUnlimited ? ' · unbegrenzt gültig' : e.validUntil ? ' · gültig bis ' + BF.formatDate(e.validUntil) : '') : 'Nr. ' + e.number + (d ? ' · ' + d.name : '')) + (e.lastPrinted ? ' · zuletzt gedruckt ' + BF.formatDateTime(e.lastPrinted) : ' · noch nie gedruckt') })
      ]),
    ]));
    var warn = BF.h('div');
    panel.appendChild(warn);
    var cards = BF.h('div', { class: 'preview-cards' });
    panel.appendChild(cards);
    var actions = BF.h('div', { class: 'row', style: 'margin-top:16px;flex-wrap:wrap' }, [
      BF.h('button', { class: 'btn primary', 'data-print-main': Object.keys(st.checked).length ? null : '1', text: '🖨 Ausweis drucken', onclick: function () { P.printJobs([{ tpl: tpl, emp: e }], {}); } }),
      BF.h('button', { class: 'btn', text: BF.isContractor(e) ? '✎ Dienstleister bearbeiten' : '✎ Mitarbeiter bearbeiten', onclick: function () { (BF.isContractor(e) ? BF.Contractors.edit(e.id) : BF.Employees.edit(e.id)).then(function () { renderList(); renderPreview(); }); } }),
      BF.h('span', { class: 'spacer' }),
      BF.h('span', { class: 'muted', style: 'font-size:12px', text: 'Versatz X ' + fmtMM(S().offsetX) + ' / Y ' + fmtMM(S().offsetY) + (S().bleed ? ' · Überfüllung ' + fmtMM(S().bleed) : '') })
    ]);
    panel.appendChild(actions);
    box.appendChild(panel);
    if (!tpl) { cards.appendChild(BF.h('div', { class: 'notice err', text: 'Keine Vorlage vorhanden. Bitte zuerst eine Vorlage anlegen.' })); return; }

    // Hinweise
    var notes = [];
    if (R.usesPhoto(tpl) && !e.photo) notes.push(['warn', (BF.isContractor(e) ? 'Für diesen Dienstleister' : 'Für diesen Mitarbeiter') + ' ist kein Foto hinterlegt. ', BF.h('button', { class: 'btn small', text: 'Foto hochladen', onclick: function () { BF.Photo.upload().then(function (p) { if (p) { e.photo = p; BF.saveEmp(e).then(renderPreview); } }); } }), BF.h('button', { class: 'btn small', text: 'Webcam', onclick: function () { BF.Photo.webcam().then(function (p) { if (p) { e.photo = p; BF.saveEmp(e).then(renderPreview); } }); } })]);
    if ((e.status || 'aktiv') === 'ausgeschieden') notes.push(['err', BF.isContractor(e) ? 'Der Einsatz dieses Dienstleisters ist als beendet markiert.' : 'Dieser Mitarbeiter ist als ausgeschieden markiert.']);
    if (e.validUntil && e.validUntil < BF.todayISO()) notes.push(['warn', 'Die Gültigkeit ist am ' + BF.formatDate(e.validUntil) + ' abgelaufen.']);
    if (e.validFrom && e.validFrom > BF.todayISO()) notes.push(['warn', 'Der Ausweis ist erst ab ' + BF.formatDate(e.validFrom) + ' gültig.']);
    if (BF.isContractor(e) && !e.validUntil && !e.validUnlimited) notes.push(['warn', 'Für diesen Dienstleister ist kein „Gültig bis“ eingetragen.']);
    ['front', 'back'].forEach(function (s) {
      if (s === 'back' && !tpl.back.enabled) return;
      (tpl[s].elements || []).forEach(function (el) {
        if (el.type === 'barcode' && !el.hidden) {
          var v = R.fill(el.value || '{Mitarbeiternummer}', e, el, { tpl: tpl });
          if (!R.barcodeValid(v, el.format)) notes.push(['err', 'Barcode „' + el.name + '“ kann den Wert „' + v + '“ im Format ' + el.format + ' nicht darstellen.']);
        }
        if (el.type === 'image' && !el.hidden && !R.imageSrc(el, tpl, e)) notes.push(['', el.logo === 'company'
          ? 'Für die Firma „' + ((BF.Companies.resolve(tpl, e) || {}).name || '–') + '“ ist kein Logo hinterlegt. Das Bildfeld „' + el.name + '“ bleibt beim Druck frei (Einstellungen → Firmen).'
          : 'Bildfeld „' + el.name + '“ ist noch leer (z. B. Logo) und bleibt beim Druck frei. Im Editor ein Bild einsetzen.']);
      });
    });
    notes.forEach(function (n) {
      var div = BF.h('div', { class: 'notice ' + n[0] + ' row', style: 'flex-wrap:wrap' }, [BF.h('span', { text: n[1] })].concat(n.slice(2)));
      warn.appendChild(div);
    });

    var scale = BF.PX_PER_MM_PRINT;
    var opts = { scale: scale, missingPhoto: 'placeholder' };
    var size = R.cardSize(tpl);
    var dispW = size.w * 5; // ca. 5 px/mm Anzeige
    R.preload(tpl, e).then(function () {
      ['front', 'back'].forEach(function (s) {
        if (s === 'back' && !tpl.back.enabled) return;
        var c = R.sideCanvas(tpl, s, e, opts);
        var img = BF.h('img', { src: c.toDataURL('image/png'), style: { width: dispW + 'px' } });
        cards.appendChild(BF.h('figure', {}, [BF.h('figcaption', { text: s === 'front' ? 'Vorderseite' : 'Rückseite' }), img]));
      });
    });
  }

  /* Schritt 2 (nicht personalisiert, z. B. Besucher): Anzahl, Nummer, Freitext */
  var FREE_FIELDS = [
    ['Vorname', 'firstName', 'Vorname'], ['Nachname', 'lastName', 'Nachname'], ['Name', 'firstName', 'Name'],
    ['Firma', 'company', 'Firma'], ['FirmaAdresse', 'company', 'Firma'], ['Funktion', 'role', 'Funktion'],
    ['Einsatzbereich', 'area', 'Einsatzbereich / Anlass'], ['Ansprechpartner', 'contact', 'Ansprechpartner'],
    ['GueltigBis', 'validUntil', 'Gültig bis', 'date'], ['GueltigAb', 'validFrom', 'Gültig ab', 'date']
  ];
  function usedKeys(t) {
    var keys = {};
    ['front', 'back'].forEach(function (sd) {
      if (sd === 'back' && !(t.back && t.back.enabled)) return;
      ((t[sd] && t[sd].elements) || []).forEach(function (el) {
        if (el.hidden) return;
        String((el.text || '') + ' ' + (el.value || (el.type === 'barcode' || el.type === 'qr' ? '{Mitarbeiternummer}' : ''))).replace(/\{([A-Za-zÄÖÜäöüß]+)\}/g, function (m, k) { keys[k] = 1; });
      });
    });
    return keys;
  }
  function counter(t) {
    var all = S().visitorCounters || {};
    var c = all[t.id] || {};
    return { prefix: c.prefix != null ? c.prefix : 'B-', digits: c.digits || 3, next: c.next || 1 };
  }
  function saveCounter(t, c) {
    var all = Object.assign({}, S().visitorCounters || {});
    all[t.id] = c; S().visitorCounters = all;
    return BF.saveSettings();
  }
  function fmtNo(c, n) { var x = String(n); while (x.length < c.digits) x = '0' + x; return c.prefix + x; }
  P.visitorNumber = fmtNo;

  function renderVisitor(t) {
    var keys = usedKeys(t);
    var hasNo = !!keys.Besuchernummer;
    var c = counter(t);
    var lay = BF.h('div', { class: 'visitor-layout' });
    var form = BF.h('div', { class: 'card-panel' });
    var count = BF.h('input', { type: 'number', min: '1', max: '500', step: '1', value: st.vCount, id: 'v-count' });
    var useNo = BF.h('input', { type: 'checkbox', id: 'v-number' }); useNo.checked = hasNo && st.vNumber !== false; useNo.disabled = !hasNo;
    var prefix = BF.h('input', { type: 'text', value: c.prefix, maxlength: '12', id: 'v-prefix' });
    var digits = BF.h('input', { type: 'number', min: '1', max: '8', value: c.digits, id: 'v-digits' });
    var next = BF.h('input', { type: 'number', min: '1', step: '1', value: c.next, id: 'v-next' });
    var shownNext = c.next; // Stand beim Öffnen: hat inzwischen ein anderer PC gedruckt, gilt dessen höherer Zähler
    var range = BF.h('p', { class: 'v-range', id: 'v-range' });
    var printBtn = BF.h('button', { class: 'btn primary big', 'data-print-main': '1', id: 'v-print' });
    form.appendChild(BF.h('h3', { text: 'Wie viele Ausweise?' }));
    form.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('Anzahl', count)]));
    var noBox = BF.h('div', { class: 'v-number' + (hasNo ? '' : ' off') }, [
      BF.h('label', { class: 'chk', style: 'display:flex;font-weight:600' }, [useNo, 'Fortlaufende Besuchernummer']),
      hasNo ? BF.h('div', { class: 'grid3', style: 'margin-top:8px' }, [BF.field('Präfix', prefix), BF.field('Stellen', digits), BF.field('Nächste Nummer', next)])
        : BF.h('p', { class: 'muted', style: 'font-size:12px;margin:4px 0 0', text: 'Diese Vorlage enthält den Platzhalter {Besuchernummer} nicht. Im Vorlagen-Editor ein Textfeld, einen Barcode oder QR-Code mit {Besuchernummer} einfügen, dann wird jede Karte nummeriert.' })
    ]);
    form.appendChild(noBox);
    form.appendChild(range);
    var fields = FREE_FIELDS.filter(function (f) { return keys[f[0]]; });
    var seen = {};
    fields = fields.filter(function (f) { if (seen[f[1]]) return false; seen[f[1]] = 1; return true; });
    var inputs = [];
    if (fields.length) {
      form.appendChild(BF.h('h4', { text: 'Angaben auf der Karte (optional)', style: 'margin:16px 0 4px' }));
      form.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px;margin:0 0 8px', text: 'Gilt für alle Karten dieses Drucks und wird nicht gespeichert. Leer lassen, um es von Hand einzutragen.' }));
      var grid = BF.h('div', { class: 'grid2' });
      fields.forEach(function (f) {
        var inp = BF.h('input', { type: f[3] || 'text', value: st.vFields[f[1]] || '', 'data-field': f[1] });
        inp.oninput = function () { st.vFields[f[1]] = inp.value; updateSoon(); };
        inputs.push(inp);
        grid.appendChild(BF.field(f[2], inp));
      });
      form.appendChild(grid);
    }
    form.appendChild(BF.h('div', { class: 'row', style: 'margin-top:14px' }, [printBtn]));
    lay.appendChild(form);
    var prev = BF.h('div', { class: 'card-panel' }, [BF.h('h3', { text: 'Vorschau (erste Karte)' })]);
    var cards = BF.h('div', { class: 'preview-cards', id: 'v-preview' });
    prev.appendChild(cards);
    lay.appendChild(prev);
    root.appendChild(lay);

    function cur() {
      var n = Math.max(1, Math.min(500, parseInt(count.value, 10) || 1));
      var cc = { prefix: prefix.value, digits: Math.max(1, Math.min(8, parseInt(digits.value, 10) || 3)), next: Math.max(1, parseInt(next.value, 10) || 1) };
      return { n: n, c: cc, numbered: hasNo && useNo.checked };
    }
    function empFor(i, v) {
      var e = { id: '', _visitor: true, type: 'besucher', firstName: '', lastName: '', number: '', status: 'aktiv' };
      Object.keys(st.vFields).forEach(function (k) { e[k] = st.vFields[k]; });
      if (v.numbered) { e._visitorNo = fmtNo(v.c, v.c.next + i); e.number = e._visitorNo; }
      return e;
    }
    var gen = 0;
    function update() {
      var v = cur();
      st.vCount = v.n; st.vNumber = useNo.checked;
      range.textContent = v.numbered ? (v.n === 1 ? 'Gedruckt wird Nr. ' + fmtNo(v.c, v.c.next) + '.' : 'Gedruckt werden Nr. ' + fmtNo(v.c, v.c.next) + ' bis ' + fmtNo(v.c, v.c.next + v.n - 1) + '.') : (v.n === 1 ? '1 Karte ohne Nummer.' : v.n + ' Karten ohne Nummer.');
      printBtn.textContent = '🖨 ' + v.n + ' ' + (v.n === 1 ? 'Ausweis' : 'Ausweise') + ' drucken';
      var e = empFor(0, v), g = ++gen;
      R.preload(t, e).then(function () {
        if (g !== gen) return;
        cards.innerHTML = '';
        var size = R.cardSize(t);
        ['front', 'back'].forEach(function (sd) {
          if (sd === 'back' && !t.back.enabled) return;
          var cv = R.sideCanvas(t, sd, e, { scale: BF.PX_PER_MM_PRINT, missingPhoto: 'empty' });
          cards.appendChild(BF.h('figure', {}, [BF.h('figcaption', { text: sd === 'front' ? 'Vorderseite' : 'Rückseite' }), BF.h('img', { src: cv.toDataURL('image/png'), style: { width: size.w * 5 + 'px' } })]));
        });
      });
    }
    var updateSoon = BF.debounce(update, 150);
    function saveCfg() { var v = cur(); var old = counter(t); shownNext = v.c.next; if (v.c.prefix !== old.prefix || v.c.digits !== old.digits || v.c.next !== old.next) saveCounter(t, v.c); }
    [count, prefix, digits, next].forEach(function (i) { i.oninput = updateSoon; });
    [prefix, digits, next].forEach(function (i) { i.onchange = saveCfg; });
    useNo.onchange = update;
    printBtn.onclick = function () {
      var v = cur(), latest = counter(t).next;
      // Nummer nicht von Hand geändert, aber der gemeinsame Zähler ist weiter (anderer PC hat gedruckt): keine Nummer doppelt vergeben
      if (v.numbered && v.c.next === shownNext && latest > v.c.next) {
        v.c.next = latest; next.value = latest; shownNext = latest; update();
        BF.toast('Besuchernummer an einem anderen PC weitergezählt – es geht mit ' + fmtNo(v.c, latest) + ' weiter.', 'warn');
      }
      var go = v.n > 50 ? BF.confirm('Viele Karten', v.n + ' Ausweise drucken?', 'Drucken') : Promise.resolve(true);
      go.then(function (ok) {
        if (!ok) return;
        var jobs = [];
        for (var i = 0; i < v.n; i++) jobs.push({ tpl: t, emp: empFor(i, v), missing: 'empty' });
        return P.printJobs(jobs, { batch: v.n > 1, visitor: true }).then(function (done) {
          if (!done || !v.numbered) return;
          v.c.next += v.n;
          return saveCounter(t, v.c).then(function () { next.value = v.c.next; shownNext = v.c.next; update(); });
        });
      });
    };
    update();
    setTimeout(function () { count.focus(); count.select(); }, 30);
  }

  function fmtMM(v) { return (Math.round((v || 0) * 100) / 100).toString().replace('.', ',') + ' mm'; }

  /* ---------- Druckauftrag ---------- */
  function askMissingPhoto(e, many) {
    var all = BF.h('input', { type: 'checkbox' });
    var body = BF.h('div', {}, [
      BF.h('p', {}, [document.createTextNode('Für '), BF.h('b', { text: BF.empName(e) + ' (' + e.number + ')' }), document.createTextNode(' ist kein Foto hinterlegt. Wie soll weiter verfahren werden?')]),
      many ? BF.h('label', { class: 'chk' }, [all, 'Für alle weiteren Mitarbeiter ohne Foto übernehmen']) : null
    ]);
    return BF.dialog({
      title: 'Foto fehlt', body: body, wide: true, noFocus: true,
      buttons: [{ label: 'Abbrechen', value: null }, { label: '📁 Foto hochladen', value: 'upload' }, { label: '📷 Webcam', value: 'webcam' },
        { label: 'Platzhalter drucken', value: 'placeholder' }, { label: 'Feld leer lassen', value: 'empty', primary: true }]
    }).then(function (v) {
      if (v === 'upload' || v === 'webcam') {
        return (v === 'upload' ? BF.Photo.upload() : BF.Photo.webcam()).then(function (p) {
          if (!p) return askMissingPhoto(e, many);
          e.photo = p;
          return BF.saveEmp(e).then(function () { return { mode: 'photo' }; });
        });
      }
      return v ? { mode: v, all: all.checked } : null;
    });
  }

  /* jobs: [{tpl, emp}]  opts: {batch, test, calibration} */
  var busy = false;
  P.printJobs = function (jobs, opts) {
    opts = opts || {};
    if (busy) { BF.toast('Ein Druckauftrag wird gerade vorbereitet …', 'warn'); return Promise.resolve(); }
    busy = true;
    return printJobsInner(jobs, opts).then(function (r) { busy = false; return r === true; }, function (e) { busy = false; console.error(e); BF.alert('Druck fehlgeschlagen', e.message); return false; });
  };
  function printJobsInner(jobs, opts) {
    jobs = jobs.filter(function (j) { return j.tpl; });
    if (!jobs.length) { BF.toast('Keine Vorlage zum Drucken', 'err'); return Promise.resolve(); }
    var flagged = jobs.filter(function (j) { return j.emp && !j.emp._sample && ((j.emp.status || 'aktiv') === 'ausgeschieden' || (j.emp.validUntil && j.emp.validUntil < BF.todayISO())); });
    var pre = flagged.length && !opts.test ? BF.confirm('Hinweis', flagged.map(function (j) { return BF.empName(j.emp) + ((j.emp.status === 'ausgeschieden') ? ' (ausgeschieden)' : ' (Gültigkeit abgelaufen)'); }).join(', ') + ' – trotzdem drucken?', 'Trotzdem drucken') : Promise.resolve(true);
    return pre.then(function (ok) {
      if (!ok || opts.test) return ok;
      // Zugangsdaten (Login/Passwort) fehlen bei Vorlagen, die sie als Barcode/QR-Code oder Text drucken
      var noCred = jobs.filter(function (j) { return j.emp && !j.emp._sample && !j.emp._visitor && credMissing(j.tpl, j.emp); });
      if (!noCred.length) return true;
      var names = noCred.slice(0, 8).map(function (j) { return BF.empName(j.emp); }).join(', ') + (noCred.length > 8 ? ' und ' + (noCred.length - 8) + ' weitere' : '');
      return BF.confirm('Zugangsdaten fehlen', (noCred.length === 1 ? 'Bei ' + names + ' fehlt' : 'Bei ' + noCred.length + ' Mitarbeitern fehlt') + ' der Login' + (S().defaultPassword ? '' : ' oder das Passwort (kein Standard-Passwort festgelegt)') + '. Der Barcode bzw. QR-Code bleibt dann leer.' + (noCred.length > 1 ? ' (' + names + ')' : '') + ' Trotzdem drucken?', 'Trotzdem drucken');
    }).then(function (ok) {
      if (!ok) return;
      // fehlende Fotos klären
      var globalMode = null;
      var chain = Promise.resolve(true);
      jobs.forEach(function (j) {
        chain = chain.then(function (cont) {
          if (!cont) return false;
          j.missing = 'placeholder';
          if (j.emp && j.emp._visitor) { j.missing = 'empty'; return true; }
          if (!j.emp || j.emp._sample || j.emp.photo || !R.usesPhoto(j.tpl) || opts.test) return true;
          if (globalMode) { j.missing = globalMode; return true; }
          return askMissingPhoto(j.emp, jobs.length > 1).then(function (r) {
            if (!r) return false;
            if (r.mode !== 'photo') { j.missing = r.mode; if (r.all) globalMode = r.mode; }
            return true;
          });
        });
      });
      return chain.then(function (cont) {
        if (!cont) { BF.toast('Druck abgebrochen'); return; }
        return doPrint(jobs, opts).then(function () { return true; });
      });
    });
  }

  /* Zugangsdaten: welche Platzhalter nutzt die Vorlage, und fehlt dafür etwas? */
  function credKeys(t) { var k = usedKeys(t); return { all: !!k.Zugangsdaten, login: !!k.Login, pass: !!k.Passwort }; }
  function credMissing(t, e) {
    var k = credKeys(t);
    if (!k.all && !k.login && !k.pass) return false;
    var c = R.credentials(e);
    return (k.all && !R.loginCode(e)) || (k.login && !c.login) || (k.pass && !c.password);
  }
  P.credMissing = credMissing;

  function canvasToURL(c) {
    return new Promise(function (res) { c.toBlob(function (b) { res(URL.createObjectURL(b)); }, 'image/png'); });
  }

  function doPrint(jobs, opts) {
    var area = BF.$('#print-area');
    var gen = ++printGen;
    area.innerHTML = '';
    var urls = [];
    var s = S();
    var pages = [];
    var chain = Promise.resolve();
    BF.toast('Druck wird vorbereitet …');
    jobs.forEach(function (j, ji) {
      chain = chain.then(function () { return R.preload(j.tpl, j.emp); }).then(function () {
        var sides = ['front'].concat(j.tpl.back && j.tpl.back.enabled ? ['back'] : []);
        return Promise.all(sides.map(function (sd) {
          var vec = s.vectorText !== false ? [] : null;
          var c = R.sideCanvas(j.tpl, sd, j.emp, { scale: BF.PX_PER_MM_PRINT, missingPhoto: j.missing || 'placeholder', textOut: vec });
          if (s.crispBlack !== false) R.crispBlack(c, j.tpl, sd, { scale: BF.PX_PER_MM_PRINT });
          var svg = vec && vec.length ? R.textSVG(j.tpl, vec, { scale: BF.PX_PER_MM_PRINT, pureBlack: s.crispBlack !== false }) : '';
          return canvasToURL(c).then(function (u) { urls.push(u); pages.push({ url: u, svg: svg, tpl: j.tpl, side: sd, job: ji }); });
        }));
      });
    });
    function cleanup() {
      setTimeout(function () { urls.forEach(function (u) { URL.revokeObjectURL(u); }); if (gen === printGen) area.innerHTML = ''; }, 5000);
    }
    return chain.then(function () {
      // feste Reihenfolge: je Karte Vorderseite, dann Rückseite (toBlob kann in beliebiger Reihenfolge fertig werden)
      pages.sort(function (a, b) { return a.job - b.job || (a.side === 'back' ? 1 : 0) - (b.side === 'back' ? 1 : 0); });
      var backs = pages.filter(function (p) { return p.side === 'back'; });
      // Einseitiger Drucker (ohne Wendemodul): erst alle Vorderseiten, Karten wenden lassen, dann die Rückseiten
      if (s.manualDuplex && backs.length && !opts.noManualDuplex) {
        var fronts = pages.filter(function (p) { return p.side === 'front'; });
        return sendPages(fronts, s).then(function () {
          return askTurn(jobs, backs, fronts.length);
        }).then(function (r) {
          if (!r) { BF.toast('Rückseiten nicht gedruckt', 'warn'); return; }
          var list = backs.slice(); if (r.reverse) list.reverse();
          area.innerHTML = '';
          return sendPages(list, s);
        });
      }
      return sendPages(pages, s);
    }).then(function () {
      // Protokoll
      if (opts.calibration) return;
      var now = Date.now();
      var ops = jobs.map(function (j) {
        var real = j.emp && !j.emp._sample && BF.empById(j.emp.id);
        if (real && !opts.test) { real.lastPrinted = now; BF.saveEmp(real, true); }
        return BF.logPrint({
          operator: s.operator || '', pc: s.pcName || '',
          employeeId: real ? real.id : '', number: j.emp ? j.emp.number || '' : '', name: j.emp ? (BF.empName(j.emp) || (j.emp._visitor ? '(Besucher)' : '')) : '',
          type: j.emp && j.emp._visitor ? 'Besucher' : (BF.isContractor(j.emp) ? 'Dienstleister' : 'Mitarbeiter'),
          dept: j.emp && (j.emp._visitor || BF.isContractor(j.emp)) ? (j.emp.company || '') : (j.emp && BF.deptById(j.emp.deptId) ? BF.deptById(j.emp.deptId).name : ''),
          templateId: j.tpl.id, templateName: j.tpl.name, templateVersion: j.tpl.version || 1,
          sides: j.tpl.back && j.tpl.back.enabled ? 2 : 1,
          kind: opts.test ? 'Testdruck' : (opts.visitor ? 'Besucher' : (opts.batch ? 'Stapel' : 'Einzel')),
          photo: j.emp && j.emp.photo ? 'ja' : (j.missing === 'empty' ? 'leer' : 'Platzhalter'),
          // nur ja/nein, nie Login oder Passwort
          credentials: (function () { var k = credKeys(j.tpl); return k.all || k.login || k.pass ? (j.emp && !credMissing(j.tpl, j.emp) ? 'ja' : 'nein') : ''; })()
        });
      });
      return Promise.all(ops).then(function () {
        BF.toast(jobs.length + ' Ausweis' + (jobs.length > 1 ? 'e' : '') + ' an den Drucker übergeben', 'ok');
        if (st.tab === 'print' && root.classList.contains('active')) { renderList(); renderPreview(); }
      });
    }).then(cleanup, function (e) { cleanup(); throw e; });
  }

  /* Seiten in #print-area legen und den Druck auslösen */
  function sendPages(pages, s) {
    var area = BF.$('#print-area');
    area.innerHTML = '';
    var anyPortrait = false, anyLandscape = false;
    var imgs = [];
    pages.forEach(function (p) {
      var size = R.cardSize(p.tpl);
      var portrait = p.tpl.orientation === 'portrait';
      if (portrait) anyPortrait = true; else anyLandscape = true;
      var back = p.side === 'back';
      var ox = back ? (s.offsetXBack != null && s.useBackOffset ? s.offsetXBack : s.offsetX) : s.offsetX;
      var oy = back ? (s.offsetYBack != null && s.useBackOffset ? s.offsetYBack : s.offsetY) : s.offsetY;
      var sc = (s.scale || 100) / 100, b = s.bleed || 0;
      var w = size.w * sc + 2 * b, h = size.h * sc + 2 * b;
      var img = BF.h('img', { src: p.url });
      img.style.width = w + 'mm'; img.style.height = h + 'mm';
      img.style.left = ((size.w - w) / 2 + (ox || 0)) + 'mm';
      img.style.top = ((size.h - h) / 2 + (oy || 0)) + 'mm';
      if (s.rotate180 || (back && s.rotateBack180)) img.style.transform = 'rotate(180deg)';
      // Text als echte Schrift exakt über dem Bild (gleiche Größe, Lage und Drehung)
      var txt = null;
      if (p.svg) {
        txt = BF.h('div', { class: 'print-text', html: p.svg });
        ['width', 'height', 'left', 'top', 'transform'].forEach(function (k) { txt.style[k] = img.style[k]; });
      }
      var page = BF.h('div', { class: 'print-page ' + (portrait ? 'hoch' : 'quer') }, [img, txt]);
      page.style.width = size.w + 'mm'; page.style.height = size.h + 'mm';
      area.appendChild(page);
      imgs.push(img);
    });
    var first = pages[0] && pages[0].tpl.orientation === 'portrait' ? '54mm 85.6mm' : '85.6mm 54mm';
    var css = '@page { size: ' + first + '; margin: 0; }\n' +
      '@page quer { size: 85.6mm 54mm; margin: 0; }\n@page hoch { size: 54mm 85.6mm; margin: 0; }\n' +
      '@media print { .print-page.quer { page: quer; } .print-page.hoch { page: hoch; } }';
    BF.$('#page-style').textContent = css;
    if (anyPortrait && anyLandscape) BF.toast('Achtung: Hoch- und Querformat gemischt – bitte im Druckertreiber prüfen.', 'warn');
    return Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; })).then(function () {
      return new Promise(function (res) { setTimeout(function () { window.print(); res(); }, 60); });
    });
  }

  /* Wendedruck: Karten wenden und wieder einlegen, dann Rückseiten drucken */
  function askTurn(jobs, backs, frontCount) {
    var s = S();
    var n = backs.length;
    var names = backs.map(function (p, i) { var e = jobs[p.job].emp; return (i + 1) + '. ' + (e ? (BF.empName(e) || (e._visitorNo || 'Besucher')) : p.tpl.name); });
    var rev = BF.h('input', { type: 'checkbox' }); rev.checked = !!s.manualDuplexReverse;
    var body = BF.h('div', { class: 'turn-box' }, [
      BF.h('div', { class: 'turn-ico', html: '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h12l-3-3M20 17H8l3 3"/></svg>' }),
      BF.h('div', {}, [
        BF.h('p', { html: 'Die Vorderseite' + (frontCount > 1 ? 'n sind' : ' ist') + ' gedruckt. Jetzt für ' + (n > 1 ? '<b>' + n + ' Karten</b>' : '<b>die Karte</b>') + ' die Rückseite drucken:' }),
        BF.h('ol', { class: 'turn-steps' }, [
          BF.h('li', { text: (n > 1 ? 'Karten' : 'Karte') + ' aus der Ausgabe nehmen' + (frontCount > n ? ' (nur die mit Rückseite, Liste unten)' : '') + '.' }),
          BF.h('li', { html: 'Über die <b>lange Kante</b> wenden: bedruckte Seite nach unten, die obere Kante bleibt oben.' }),
          BF.h('li', { text: 'Wieder in den Kartenschacht legen' + (n > 1 ? ', in derselben Reihenfolge' : '') + ', dann „Rückseite' + (n > 1 ? 'n' : '') + ' drucken“.' })
        ]),
        n > 1 ? BF.h('details', { class: 'turn-list' }, [BF.h('summary', { text: 'Reihenfolge der Rückseiten (' + n + ')' }), BF.h('div', { class: 'muted', text: names.join(' · ') })]) : null,
        n > 1 ? BF.h('label', { class: 'chk', style: 'display:flex;margin-top:8px' }, [rev, 'Rückseiten in umgekehrter Reihenfolge drucken (wenn der Stapel in der Ausgabe verkehrt herum liegt)']) : null,
        BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:8px', text: 'Steht die Rückseite auf dem Kopf: unter Drucken → Drucker & Kalibrierung „Nur die Rückseite um 180° drehen“ anhaken.' })
      ])
    ]);
    return BF.dialog({ title: 'Karte' + (n > 1 ? 'n' : '') + ' wenden', body: body, wide: true,
      buttons: [{ label: 'Rückseite nicht drucken', value: null }, { label: 'Rückseite' + (n > 1 ? 'n' : '') + ' drucken', value: 'go', primary: true }]
    }).then(function (v) {
      if (!v) return null;
      if (n > 1 && !!s.manualDuplexReverse !== rev.checked) { s.manualDuplexReverse = rev.checked; BF.saveSettings(); }
      return { reverse: n > 1 && rev.checked };
    });
  }
  P._askTurn = askTurn;

  P.printCalibration = function () {
    if (busy) return Promise.resolve();
    busy = true;
    return doPrint([{ tpl: BF.Defaults.calibrationCard(), emp: null, missing: 'empty' }], { calibration: true }).then(function () { busy = false; }, function () { busy = false; });
  };

  /* ---------- Tab: Protokoll ---------- */
  function renderLog() {
    var page = BF.h('div', { class: 'page', style: 'padding-top:0' });
    var search = BF.h('input', { type: 'search', placeholder: 'Protokoll durchsuchen…', value: st.logQ, style: 'width:260px' });
    var box = BF.h('div');
    page.appendChild(BF.h('div', { class: 'page-head' }, [
      BF.h('h2', { text: 'Druckprotokoll' }), search, BF.h('span', { class: 'spacer' }),
      BF.h('button', { class: 'btn', text: 'Als CSV exportieren', onclick: function () { exportLog(); } }),
      BF.h('button', { class: 'btn danger', text: 'Protokoll leeren', onclick: function () {
        BF.confirm('Protokoll leeren', BF.Share.configured() ? 'Alle Einträge des Druckprotokolls löschen? Das gilt für alle PCs, die mit dem gemeinsamen Datenordner arbeiten.' : 'Alle Einträge des Druckprotokolls auf diesem PC löschen?', 'Leeren', true).then(function (ok) { if (ok) BF.DB.clear('printlog').then(P.render); });
      } })
    ]));
    page.appendChild(box);
    root.appendChild(page);
    BF.DB.getAll('printlog').then(function (all) {
      all.sort(function (a, b) { return b.time - a.time; });
      function draw() {
        var q = BF.normalize(st.logQ);
        var list = all.filter(function (l) { return !q || BF.normalize([l.name, l.number, l.templateName, l.operator, l.dept, l.kind].join(' ')).indexOf(q) >= 0; });
        box.innerHTML = '';
        var t = BF.h('table', { class: 'list' });
        t.appendChild(BF.h('tr', {}, ['Zeitpunkt', 'Person', 'Typ', 'Nr.', 'Abteilung / Firma', 'Vorlage', 'Seiten', 'Art', 'Foto', 'Gedruckt von'].map(function (h) { return BF.h('th', { class: 'nosort', text: h }); })));
        list.slice(0, 1000).forEach(function (l) {
          t.appendChild(BF.h('tr', {}, [
            BF.h('td', { text: BF.formatDateTime(l.time) }), BF.h('td', { text: l.name }), BF.h('td', { text: l.type || 'Mitarbeiter' }), BF.h('td', { text: l.number }), BF.h('td', { text: l.dept || '' }),
            BF.h('td', { text: l.templateName + ' (V' + l.templateVersion + ')' }), BF.h('td', { text: String(l.sides) }),
            BF.h('td', { text: l.kind }), BF.h('td', { text: l.photo || '' }), BF.h('td', { text: (l.operator || '—') + (l.pc ? ' @ ' + l.pc : '') })
          ]));
        });
        if (!list.length) box.appendChild(BF.h('div', { class: 'card-panel', text: 'Noch keine Druckaufträge protokolliert.' }));
        else box.appendChild(t);
        box.appendChild(BF.h('p', { class: 'muted', text: list.length + ' Einträge' + (list.length > 1000 ? ' (die neuesten 1000 angezeigt)' : '') }));
      }
      search.oninput = function () { st.logQ = search.value; draw(); };
      draw();
    });
  }
  function exportLog() {
    BF.DB.getAll('printlog').then(function (all) {
      all.sort(function (a, b) { return a.time - b.time; });
      var rows = [['Zeitpunkt', 'Person', 'Typ', 'Nummer', 'Abteilung/Firma', 'Vorlage', 'Vorlagenversion', 'Seiten', 'Art', 'Foto', 'Gedruckt von', 'PC'].join(';')];
      all.forEach(function (l) {
        rows.push([BF.formatDateTime(l.time), l.name, l.type || 'Mitarbeiter', l.number, l.dept, l.templateName, l.templateVersion, l.sides, l.kind, l.photo, l.operator, l.pc].map(function (v) {
          v = v == null ? '' : String(v); return /[";\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        }).join(';'));
      });
      BF.download('Druckprotokoll_' + BF.fileStamp() + '.csv', '\ufeff' + rows.join('\r\n'), 'text/csv;charset=utf-8');
    });
  }

  /* ---------- Tab: Drucker & Kalibrierung ---------- */
  function renderSetup() {
    var s = S();
    var page = BF.h('div', { class: 'page', style: 'padding-top:0' });
    function numIn(key, step) {
      var i = BF.h('input', { type: 'number', step: step || '0.1', value: s[key] == null ? 0 : s[key] });
      i.oninput = function () { var v = parseFloat(i.value); if (!isNaN(v)) { s[key] = v; BF.saveSettings(); } };
      return i;
    }
    function chkIn(key, label) {
      var i = BF.h('input', { type: 'checkbox' }); i.checked = !!s[key];
      i.onchange = function () { s[key] = i.checked; BF.saveSettings(); if (key === 'useBackOffset') P.render(); };
      return BF.h('label', { class: 'chk', style: 'display:flex;margin-bottom:8px' }, [i, label]);
    }
    function crispIn() {
      var i = BF.h('input', { type: 'checkbox' }); i.checked = s.crispBlack !== false;
      i.onchange = function () { s.crispBlack = i.checked; BF.saveSettings(); };
      return BF.h('label', { class: 'chk', style: 'display:flex;margin-bottom:8px' }, [i, 'Schwarz gestochen scharf drucken (empfohlen)']);
    }
    function vecIn() {
      var i = BF.h('input', { type: 'checkbox' }); i.checked = s.vectorText !== false;
      i.onchange = function () { s.vectorText = i.checked; BF.saveSettings(); };
      return BF.h('label', { class: 'chk', style: 'display:flex;margin-bottom:8px' }, [i, 'Text, Barcodes und QR-Codes als Vektor an den Drucker senden (empfohlen)']);
    }
    var op = BF.h('input', { type: 'text', value: s.operator || '', readonly: 'readonly', tabindex: '-1', class: 'ro-input', title: 'Windows-Anmeldename, nicht änderbar',
      placeholder: 'unbekannt: BadgeHub über Verknüpfung oder Starter öffnen' });
    var pc = BF.h('input', { type: 'text', value: s.pcName || '', placeholder: 'z. B. Empfang, Personalbüro' });
    pc.oninput = function () { s.pcName = pc.value; BF.saveSettings(); };
    var osHint = s.osUser ? BF.h('p', { class: 'muted', style: 'font-size:12px;margin:-4px 0 10px', text: '„Gedruckt von“ ist der Windows-Anmeldename und kann nicht geändert werden.' + (s.osPc ? ' PC-Name von Windows: „' + s.osPc + '“, hier änderbar.' : '') })
      : BF.h('p', { class: 'muted warn-text', style: 'font-size:12px;margin:-4px 0 10px', text: 'Windows-Anmeldename noch unbekannt. Öffne BadgeHub über die Desktop-Verknüpfung (Zahnrad → Verknüpfung), BadgeHub.vbs oder BadgeHub (ohne VBScript).cmd; dann wird „Gedruckt von“ automatisch eingetragen.' });

    var setupGrid = BF.h('div', { class: 'setup-grid' });
    page.appendChild(setupGrid);
    [
      BF.h('div', { class: 'card-panel' }, [
        BF.h('h3', { text: 'Druckposition (Versatz)' }),
        BF.h('p', { class: 'muted', text: 'Positive Werte verschieben den Druck nach rechts bzw. unten. Mit der Kalibrierkarte ermitteln.' }),
        BF.h('div', { class: 'grid2' }, [BF.field('Versatz X (mm)', numIn('offsetX')), BF.field('Versatz Y (mm)', numIn('offsetY'))]),
        chkIn('useBackOffset', 'Eigener Versatz für die Rückseite'),
        s.useBackOffset ? BF.h('div', { class: 'grid2' }, [BF.field('Rückseite X (mm)', numIn('offsetXBack')), BF.field('Rückseite Y (mm)', numIn('offsetYBack'))]) : null,
        BF.h('div', { class: 'grid2' }, [BF.field('Skalierung (%)', numIn('scale', '0.1'), 'Normal 100 %'), BF.field('Überfüllung / Beschnitt (mm)', numIn('bleed', '0.1'), 'Randlos: z. B. 0,3–0,5 mm gegen weiße Kanten')]),
        chkIn('rotate180', 'Druck um 180° drehen (Vorder- und Rückseite)'),
        chkIn('rotateBack180', 'Nur die Rückseite um 180° drehen'),
        BF.h('h3', { text: 'Druckqualität', style: 'margin-top:14px' }),
        crispIn(),
        vecIn(),
        BF.h('p', { class: 'muted', style: 'font-size:12px;margin:-4px 0 8px', text: 'Schrift, Barcode-Striche und QR-Module zeichnet der Treiber selbst in voller Auflösung, wie bei professioneller Ausweissoftware; Striche und Module liegen auf ganzen Druckpunkten. Schwarzer Text, Linien und Codes gehen in reinem Schwarz an das Schwarz-Panel (K) statt aus Farbe gemischt. Fotos und Bilder bleiben unverändert.' }),
        BF.h('h3', { text: 'Beidseitige Ausweise', style: 'margin-top:14px' }),
        chkIn('manualDuplex', 'Drucker druckt nur einseitig (Karte von Hand wenden)'),
        BF.h('p', { class: 'muted', style: 'font-size:12px;margin:-4px 0 8px', text: 'Für Drucker ohne Wendemodul: BadgeHub druckt erst alle Vorderseiten, fordert dann zum Wenden auf und druckt danach die Rückseiten. Bei Druckern mit Wendemodul aus lassen und im Druckertreiber den beidseitigen Druck einschalten.' }),
        BF.h('div', { class: 'row', style: 'margin-top:8px' }, [
          BF.h('button', { class: 'btn primary', text: '🖨 Kalibrierkarte drucken', onclick: P.printCalibration })
        ])
      ]),
      BF.h('div', { class: 'card-panel' }, [
        BF.h('h3', { text: 'Arbeitsplatz' }),
        BF.h('p', { class: 'muted', text: 'Wird im Druckprotokoll und in Exportdateien vermerkt.' }),
        BF.field('Gedruckt von (Windows-Anmeldename)', op),
        BF.field('Name dieses PCs / Standorts', pc),
        osHint,
        BF.h('h3', { text: 'Fehlendes Foto', style: 'margin-top:14px' }),
        BF.h('p', { class: 'muted', text: 'Beim Drucken ohne Foto fragt BadgeHub jedes Mal nach: Foto hochladen, Webcam, Platzhalter oder Feld leer lassen.' })
      ])
    ].forEach(function (x) { setupGrid.appendChild(x); });

    setupGrid.appendChild(BF.h('div', { class: 'card-panel setup-guide', html:
      '<h3>Kartendrucker einrichten (einmalig pro PC)</h3>' +
      '<ol>' +
      '<li>Den Windows-Treiber deines Kartendruckers von der Webseite des Herstellers installieren.</li>' +
      '<li>In Windows unter <i>Drucker &amp; Scanner → (dein Drucker) → Druckeinstellungen</i>: Kartenformat <b>CR80</b>, Ausrichtung passend zur Vorlage (meist <b>Querformat</b>), Farbband (z. B. YMCKO) wählen. Bei beidseitigen Vorlagen und einem Drucker mit Wendemodul den beidseitigen Druck einschalten. Drucker ohne Wendemodul: links „Drucker druckt nur einseitig“ anhaken. Bietet der Treiber eine Schwarz-Extraktion für das K-Panel, diese einschalten.</li>' +
      '<li>Im Browser-Druckdialog beim ersten Mal: deinen Kartendrucker wählen, unter „Weitere Einstellungen“ <b>Ränder: Keine</b>, <b>Skalierung: Standard / 100 %</b>, <b>Kopf- und Fußzeilen aus</b>. Der Browser merkt sich diese Einstellungen.</li>' +
      '<li>Kalibrierkarte drucken. Sind die Rahmen ungleichmäßig, den Versatz unter „Druckposition“ eintragen und erneut prüfen.</li>' +
      '</ol>' +
      '<h3>Drucken ohne Druckdialog (optional)</h3>' +
      '<p>Der Browser kann direkt auf den <b>Standarddrucker</b> drucken, wenn sie mit dem Parameter <code>--kiosk-printing</code> gestartet werden. Dafür unter Zahnrad ⚙ → Reiter <b>Verknüpfung</b> die Variante <b>Direktdruck</b> wählen und damit eine Verknüpfung anlegen. Voraussetzungen: Der Kartendrucker ist in Windows als Standarddrucker gesetzt, und der Browser war vorher komplett geschlossen (auch im Infobereich; ggf. „Startup-Boost“ in den Browser-Einstellungen ausschalten).</p>'
    }));
    root.appendChild(page);
  }
})();
