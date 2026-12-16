/* BadgeHub – Abteilungsverwaltung */
(function () {
  var A = {};
  BF.Departments = A;
  var root;
  var PALETTE = ['#1f6fb2', '#f2a516', '#1e8449', '#c0392b', '#8e44ad', '#16a085', '#d35400', '#2c3e50', '#7f8c8d', '#e84393'];

  A.init = function () {
    root = BF.$('#view-departments');
    BF.bus.on('data', BF.coalesce(function () { if (root.classList.contains('active')) A.refresh(); }));
  };

  function count(id) { return BF.state.employees.filter(function (e) { return e.deptId === id; }).length; }

  /* Ansicht: Liste mit Suche, rechts „Handlungsbedarf“ der gewählten Abteilung */
  var st = { q: '', sel: null }, els = {};
  function shade(hex, amt) {
    var n = parseInt(String(hex || '#1f6fb2').slice(1), 16); if (isNaN(n)) n = 0x1f6fb2;
    var f = function (v) { return Math.max(0, Math.min(255, v + amt)); };
    return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f((n >> 8) & 255) << 8) + f(n & 255)).toString(16).slice(1);
  }
  function members(id) { return BF.employeesOnly().filter(function (e) { return e.deptId === id; }); }
  function active(e) { return (e.status || 'aktiv') !== 'ausgeschieden'; }

  A.render = function () {
    var PV = BF.PeopleView, ic = PV.icon;
    root.innerHTML = '';
    root.classList.add('pv-view');
    var search = BF.h('input', { type: 'search', placeholder: 'Suchen: Name oder Kürzel …', value: st.q });
    search.oninput = BF.debounce(function () { st.q = search.value; renderTable(true); renderDetail(true); }, 120);
    search.onkeydown = function (ev) { if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); move(ev.key === 'ArrowDown' ? 1 : -1); } };
    els.count = BF.h('span', { class: 'count' });
    els.table = BF.h('div', { class: 'pv-table' });
    els.foot = BF.h('div', { class: 'pv-foot muted' });
    els.detail = BF.h('aside', { class: 'pv-detail' });
    els.wrap = BF.h('div', { class: 'pv' }, [
      BF.h('div', { class: 'pv-main' }, [
        BF.h('div', { class: 'pv-tools' }, [
          BF.h('div', { class: 'title-row' }, [BF.h('h2', { text: 'Abteilungen' }), els.count]),
          BF.h('div', { class: 'search' }, [ic('search'), search]),
          BF.h('span', { class: 'spacer' }),
          PV.btn('btn primary', 'plus', 'Neue Abteilung', function () { A.edit(null); })
        ]),
        els.table, els.foot
      ]),
      els.detail
    ]);
    root.appendChild(els.wrap);
    renderTable(true); renderDetail(true);
  };
  A.refresh = function () {
    if (!els.wrap || !root.contains(els.wrap)) return A.render();
    renderTable(false); renderDetail(false);
  };

  var shown = [];
  function renderTable(anim) {
    var PV = BF.PeopleView;
    var q = BF.normalize(st.q).trim();
    shown = BF.sortedDepts().filter(function (d) { var hay = BF.normalize(d.name + ' ' + (d.short || '')); return !q || q.split(/\s+/).every(function (t) { return hay.indexOf(t) >= 0; }); });
    if (!st.sel || !shown.some(function (d) { return d.id === st.sel; })) st.sel = shown.length ? shown[0].id : null;
    els.count.textContent = shown.length;
    var scroll = els.table.querySelector('.tbl') ? els.table.querySelector('.tbl').scrollTop : 0;
    var t = BF.h('table');
    t.appendChild(BF.h('thead', {}, [BF.h('tr', {}, ['Abteilung', 'Kürzel', 'Mitarbeiter', 'Zuletzt gedruckt'].map(function (l, i) { return BF.h('th', { class: 'nosort', text: l, style: i ? null : 'width:55%' }); }))]));
    var tb = BF.h('tbody', { class: anim ? 'anim-in' : '' });
    shown.forEach(function (d, i) {
      var m = members(d.id), act = m.filter(active);
      var last = act.reduce(function (x, e) { return Math.max(x, e.lastPrinted || 0); }, 0);
      var stack = BF.h('div', { class: 'stack' }, act.slice(0, 6).map(function (e) { return PV.avatar(e, 28, d.color); }));
      if (act.length > 6) stack.appendChild(BF.h('span', { class: 'pv-av more', text: '+' + (act.length - 6) }));
      var tr = BF.h('tr', { 'data-id': d.id, class: d.id === st.sel ? 'sel' : '' }, [
        BF.h('td', { class: 'clip', title: d.name }, [BF.h('div', { class: 'who' }, [BF.h('div', { class: 'dsw', style: { background: d.color || '#9aa6b4' }, text: (d.short || d.name.slice(0, 2)).slice(0, 4) }), BF.h('b', { text: d.name })])]),
        BF.h('td', { class: 'mono', text: d.short || '—' }),
        BF.h('td', {}, [BF.h('div', { class: 'row', style: 'gap:10px' }, [stack, BF.h('span', { class: 'muted', text: act.length + ' aktiv' + (m.length !== act.length ? ' · ' + (m.length - act.length) + ' ausgeschieden' : '') })])]),
        BF.h('td', { class: 'muted', text: PV.relTime(last) })
      ]);
      tr.style.setProperty('--dc', d.color || '#1f6fb2');
      if (anim) tr.style.animationDelay = Math.min(i * 30, 500) + 'ms';
      tr.onclick = function () { select(d.id); };
      tr.ondblclick = function () { A.edit(d.id); };
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    els.table.innerHTML = '';
    var wrap = BF.h('div', { class: 'tbl' }, [t]);
    if (!BF.state.departments.length) wrap = BF.h('div', { class: 'tbl empty' }, [BF.h('p', { text: 'Noch keine Abteilungen. Legen Sie die erste Abteilung an.' })]);
    else if (!shown.length) wrap.appendChild(BF.h('p', { class: 'muted pv-none', text: 'Keine Abteilung gefunden.' }));
    els.table.appendChild(wrap);
    if (!anim) wrap.scrollTop = scroll;
    var noDept = BF.employeesOnly().filter(function (e) { return active(e) && (!e.deptId || !BF.deptById(e.deptId)); }).length;
    els.foot.textContent = 'Name, Kürzel und Farbe können auf Ausweisen als Platzhalter verwendet werden.' + (noDept ? ' · ' + noDept + ' aktive Mitarbeiter ohne Abteilung.' : '') + ' Doppelklick bearbeitet.';
  }
  function select(id) {
    if (st.sel === id) return;
    st.sel = id;
    BF.$$('tbody tr', els.table).forEach(function (x) { x.classList.toggle('sel', x.getAttribute('data-id') === id); });
    renderDetail(true);
  }
  function move(dir) {
    var i = shown.findIndex(function (d) { return d.id === st.sel; });
    var n = shown[Math.max(0, Math.min(shown.length - 1, i + dir))]; if (n) select(n.id);
  }
  function openEmployees(deptId, extra) { BF.Employees.filterDept(deptId, extra); BF.App.show('employees'); }

  function renderDetail(anim) {
    var PV = BF.PeopleView, ic = PV.icon;
    var box = els.detail; box.innerHTML = '';
    var d = st.sel ? BF.deptById(st.sel) : null;
    if (!d) { box.appendChild(BF.h('div', { class: 'pv-d-empty muted' }, [ic('users'), BF.h('p', { text: 'Links eine Abteilung anklicken.' })])); return; }
    var c = d.color || '#1f6fb2', m = members(d.id), act = m.filter(active);
    var inner = BF.h('div', { class: 'inner' + (anim ? ' anim' : '') });
    inner.appendChild(BF.h('div', { class: 'dhead', style: { background: 'linear-gradient(135deg,' + c + ',' + shade(c, -40) + ')' } }, [
      BF.h('div', { class: 'k', text: d.short || '' }), BF.h('small', { text: 'Abteilung' }), BF.h('h3', { text: d.name }),
      BF.h('div', { class: 'sub', text: act.length + ' aktive Mitarbeiter' + (d.short ? ' · Kürzel ' + d.short : '') })
    ]));
    inner.appendChild(BF.h('h4', { text: 'Handlungsbedarf' }));
    var never = act.filter(function (e) { return !e.lastPrinted; }).length;
    var noph = act.filter(function (e) { return !e.photo; }).length;
    var exp = act.filter(function (e) { var t = BF.Employees.validity(e).text; return t === 'läuft ab' || t === 'abgelaufen'; }).length;
    var todo = BF.h('div', { class: 'todo' + (anim ? ' anim' : '') });
    [[act.length, 'aktive Mitarbeiter', 'users', '#1f6fb2', '', false], [m.length - act.length, 'ausgeschieden', 'x', '#6a7686', 'out', false],
      [noph, 'ohne Foto', 'cam', '#8e44ad', 'nophoto', true], [never, 'noch nie gedruckt', 'print', '#c0392b', 'never', true], [exp, 'Ausweis läuft ab', 'alert', '#b9770e', 'expiring', true]].forEach(function (t) {
      var row = BF.h('button', { class: 'td' + (t[5] && t[0] ? ' hot' : ''), title: 'In der Mitarbeiterliste anzeigen', onclick: function () { openEmployees(d.id, t[4]); } }, [
        BF.h('span', { class: 'ico', style: { background: t[3] + '1a', color: t[3] } }, [ic(t[2])]), BF.h('b', { text: String(t[0]) }), BF.h('span', { class: 'lbl', text: t[1] }), ic('chev')
      ]);
      todo.appendChild(row);
    });
    inner.appendChild(todo);
    inner.appendChild(BF.h('div', { class: 'muted', style: 'font-size:12px;margin:6px 0 4px', text: 'Ein Klick öffnet die Mitarbeiterliste mit genau diesem Filter.' }));
    inner.appendChild(BF.h('h4', { text: 'Drucke der letzten 12 Monate' }));
    var chart = BF.h('div', { class: 'chart' + (anim ? ' anim' : '') });
    inner.appendChild(chart);
    inner.appendChild(BF.h('div', { class: 'pv-acts' }, [
      PV.btn('btn primary', 'print', 'Stapeldruck (' + act.length + ')', function () { BF.App.show('print'); BF.Print.batch(act.map(function (e) { return e.id; }), 'mitarbeiter'); }),
      PV.btn('btn', 'pen', 'Bearbeiten', function () { A.edit(d.id); }),
      PV.btn('ib del', 'trash', null, function () { A.remove(d.id); }, 'Löschen')
    ]));
    if (!act.length) BF.$('.pv-acts .btn.primary', inner).disabled = true;
    box.appendChild(inner);

    // Drucke je Monat (aus dem Druckprotokoll)
    var now = new Date(), months = [];
    for (var i = 11; i >= 0; i--) { var dt = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ y: dt.getFullYear(), m: dt.getMonth(), n: 0 }); }
    var ids = {}; m.forEach(function (e) { ids[e.id] = 1; });
    BF.DB.getAll('printlog').then(function (all) {
      all.forEach(function (l) {
        if (l.kind === 'Testdruck' || l.type === 'Besucher' || l.type === 'Dienstleister') return;
        if (!(ids[l.employeeId] || (!l.employeeId && l.dept === d.name))) return;
        var t = new Date(l.time);
        months.forEach(function (x) { if (x.y === t.getFullYear() && x.m === t.getMonth()) x.n++; });
      });
      var mx = Math.max.apply(null, months.map(function (x) { return x.n; })) || 1;
      var ML = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
      months.forEach(function (x, k) {
        var bar = BF.h('span', { style: { height: (x.n / mx * 100) + '%', background: c, animationDelay: (k * 40) + 'ms' } });
        chart.appendChild(BF.h('div', { title: ML[x.m] + ' ' + x.y + ': ' + x.n + ' Druck' + (x.n === 1 ? '' : 'e') }, [x.n ? BF.h('b', { text: String(x.n) }) : null, bar, BF.h('em', { text: ML[x.m].slice(0, 1) })]));
      });
      var total = months.reduce(function (a, x) { return a + x.n; }, 0);
      chart.appendChild(BF.h('small', { class: 'muted total', text: total + ' Drucke in 12 Monaten' }));
      if (!total) chart.appendChild(BF.h('div', { class: 'chart-empty muted', text: 'Noch keine Drucke in den letzten 12 Monaten' }));
    }, function () {});
  }

  A.edit = function (id) {
    var orig = id ? BF.deptById(id) : null;
    var d = orig ? BF.clone(orig) : { id: BF.uid('abt'), name: '', short: '', color: PALETTE[BF.state.departments.length % PALETTE.length], templateId: '', created: Date.now() };
    var name = BF.h('input', { type: 'text', value: d.name });
    var short = BF.h('input', { type: 'text', value: d.short || '', maxlength: '10' });
    var color = BF.h('input', { type: 'color', value: d.color || '#1f6fb2' });
    var compSel = BF.Companies.select(d.companyId, 'Standardfirma');
    compSel.onchange = function () { d.companyId = compSel.value; };
    var pal = BF.h('div', { class: 'row', style: 'gap:4px;flex-wrap:wrap' }, PALETTE.map(function (c) {
      return BF.h('button', { class: 'swatch', style: { background: c, width: '22px', height: '22px', cursor: 'pointer', padding: 0 }, title: c, onclick: function () { color.value = c; } });
    }));
    var body = BF.h('div', {}, [
      BF.h('div', { class: 'grid2' }, [BF.field('Name *', name), BF.field('Kürzel', short, 'Platzhalter {AbteilungKuerzel}')]),
      BF.h('div', { class: 'field' }, [BF.h('span', { text: 'Farbe (für Ausweis-Elemente mit „Abteilungsfarbe“)' }), BF.h('div', { class: 'row' }, [color, pal])]),
      BF.Companies.all().length > 1 ? BF.field('Firma auf dem Ausweis', compSel, 'Für alle Mitarbeiter dieser Abteilung, sofern bei der Person nichts anderes eingestellt ist.') : null,
      orig && count(d.id) ? BF.h('div', { class: 'notice', text: 'Eine Umbenennung wirkt sofort für alle ' + count(d.id) + ' Mitarbeiter dieser Abteilung.' }) : null
    ]);
    return BF.dialog({
      title: orig ? 'Abteilung bearbeiten' : 'Neue Abteilung', body: body,
      buttons: [{ label: 'Abbrechen', value: null }, { label: 'Speichern', value: true, primary: true }],
      validate: function () {
        if (!name.value.trim()) return 'Bitte einen Namen eingeben.';
        var dup = BF.deptByName(name.value);
        if (dup && dup.id !== d.id) return 'Eine Abteilung mit diesem Namen gibt es bereits.';
        return null;
      }
    }).then(function (ok) {
      if (!ok) return;
      d.name = name.value.trim(); d.short = short.value.trim(); d.color = color.value;
      return BF.saveDept(d).then(function () { BF.toast('Abteilung gespeichert', 'ok'); });
    });
  };

  A.remove = function (id) {
    var d = BF.deptById(id); if (!d) return;
    var n = count(id);
    if (!n) {
      return BF.confirm('Abteilung löschen', 'Abteilung „' + d.name + '“ löschen?', 'Löschen', true).then(function (ok) {
        if (ok) BF.deleteDept(id).then(function () { BF.toast('Abteilung gelöscht', 'ok'); });
      });
    }
    var others = BF.sortedDepts().filter(function (x) { return x.id !== id; });
    var target = BF.select([{ value: '', label: '— ohne Abteilung —' }].concat(others.map(function (x) { return { value: x.id, label: x.name }; })), others[0] ? others[0].id : '');
    var body = BF.h('div', {}, [
      BF.h('div', { class: 'notice warn', text: 'Die Abteilung „' + d.name + '“ enthält noch ' + n + ' Mitarbeiter und kann nicht einfach gelöscht werden.' }),
      BF.field('Mitarbeiter verschieben nach', target)
    ]);
    return BF.dialog({
      title: 'Abteilung löschen', body: body,
      buttons: [{ label: 'Abbrechen', value: null }, { label: 'Verschieben & löschen', value: true, danger: true }]
    }).then(function (ok) {
      if (!ok) return;
      var moves = BF.state.employees.filter(function (e) { return e.deptId === id; }).map(function (e) { e.deptId = target.value; return BF.saveEmp(e); });
      return Promise.all(moves).then(function () { return BF.deleteDept(id); }).then(function () { BF.toast(n + ' Mitarbeiter verschoben, Abteilung gelöscht', 'ok'); });
    });
  };
})();
