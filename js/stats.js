/* BadgeHub – Druckstatistik (Reiter im Druck-Tab)
   Liest das Druckprotokoll (lokal bzw. gemeinsamer Datenordner). Jeder Protokolleintrag = eine gedruckte Karte. */
(function () {
  var S = BF.Stats = {};
  var st = { range: '12m', type: '', test: false, anim: true };
  var TYPES = [
    { key: 'Mitarbeiter', label: 'Mitarbeiter', cls: 's1' },
    { key: 'Dienstleister', label: 'Dienstleister', cls: 's2' },
    { key: 'Besucher', label: 'Besucher', cls: 's3' }
  ];
  var RANGES = [
    ['30d', '30 Tage'], ['3m', '3 Monate'], ['12m', '12 Monate'], ['year', 'Dieses Jahr'], ['lastyear', 'Letztes Jahr'], ['all', 'Gesamt']
  ];
  var MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  var ICONS = {
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8" cy="11" r="2.2"/><path d="M5 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14 10h4M14 13.5h3"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    roll: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5v5"/>',
    down: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'
  };
  function ic(k) {
    var t = document.createElement('template');
    t.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + '</svg>';
    return t.content.firstChild;
  }
  function fmt(n, d) { return (Math.round(n * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toLocaleString('de-DE'); }
  function monthKey(d) { return d.getFullYear() + '-' + BF.pad(d.getMonth() + 1); }
  function dayKey(d) { return monthKey(d) + '-' + BF.pad(d.getDate()); }

  /* Zeitraum -> {from, to, buckets[{key,label,long}], byDay, months} */
  function period(all) {
    var now = new Date(), from, to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (st.range === '30d') from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    else if (st.range === '3m') from = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    else if (st.range === '12m') from = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    else if (st.range === 'year') from = new Date(now.getFullYear(), 0, 1);
    else if (st.range === 'lastyear') { from = new Date(now.getFullYear() - 1, 0, 1); to = new Date(now.getFullYear(), 0, 1); }
    else {
      var first = all.reduce(function (m, l) { return Math.min(m, l.time); }, Date.now());
      var f = new Date(first); from = new Date(f.getFullYear(), f.getMonth(), 1);
    }
    var buckets = [], byDay = st.range === '30d';
    if (byDay) {
      for (var d = new Date(from); d < to; d.setDate(d.getDate() + 1)) {
        buckets.push({ key: dayKey(d), label: String(d.getDate()), long: BF.pad(d.getDate()) + '.' + BF.pad(d.getMonth() + 1) + '.' + d.getFullYear() });
      }
    } else {
      var end = st.range === 'lastyear' ? new Date(to.getFullYear() - 1, 11, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
      for (var m = new Date(from); m <= end; m.setMonth(m.getMonth() + 1)) {
        buckets.push({ key: monthKey(m), label: MONTHS[m.getMonth()] + (m.getMonth() === 0 || buckets.length === 0 ? ' ' + String(m.getFullYear()).slice(2) : ''), long: MONTHS[m.getMonth()] + ' ' + m.getFullYear() });
      }
    }
    // Monate für den Durchschnitt: angefangene Monate zählen anteilig
    var months;
    if (byDay) months = 30 / 30.44;
    else {
      var ms = Math.min(to, now) - from;
      months = Math.max(1, ms / (30.44 * 864e5));
      if (st.range === 'lastyear') months = 12;
    }
    return { from: from.getTime(), to: to.getTime(), buckets: buckets, byDay: byDay, months: months };
  }

  function rankList(title, icon, rows, total, empty) {
    var box = BF.h('div', { class: 'card-panel st-rank' });
    box.appendChild(BF.h('h3', {}, [ic(icon), title]));
    if (!rows.length) { box.appendChild(BF.h('p', { class: 'muted', text: empty || 'Keine Daten' })); return box; }
    var max = rows.reduce(function (m, r) { return Math.max(m, r[1]); }, 1);
    var top = rows.slice(0, 8), rest = rows.slice(8);
    if (rest.length) top.push(['Übrige (' + rest.length + ')', rest.reduce(function (s, r) { return s + r[1]; }, 0), true]);
    top.forEach(function (r, i) {
      var pct = total ? r[1] / total * 100 : 0;
      var row = BF.h('div', { class: 'st-rrow' + (r[2] ? ' rest' : ''), title: r[0] + ': ' + fmt(r[1]) + ' Karten (' + fmt(pct, 1) + ' %)' }, [
        BF.h('span', { class: 'lbl', text: r[0] || '(ohne Angabe)' }),
        BF.h('span', { class: 'trk' }, [BF.h('i', { style: 'width:' + Math.max(1.5, r[1] / max * 100) + '%;animation-delay:' + (i * 40) + 'ms' })]),
        BF.h('b', { text: fmt(r[1]) }),
        BF.h('small', { text: fmt(pct, 0) + ' %' })
      ]);
      box.appendChild(row);
    });
    return box;
  }

  function count(list, fn) {
    var m = {};
    list.forEach(function (l) { var k = fn(l); m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'de'); });
  }

  /* Skala mit 4 ganzzahligen Schritten */
  function niceStep(v) {
    var raw = Math.max(1, v / 4);
    if (raw <= 10) return Math.ceil(raw);
    var p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }

  function barChart(per, data, types) {
    var wrap = BF.h('div', { class: 'card-panel st-chart-box' });
    var head = BF.h('div', { class: 'st-chart-head' }, [BF.h('h3', {}, [ic('chart'), per.byDay ? 'Karten pro Tag' : 'Karten pro Monat'])]);
    var legend = BF.h('div', { class: 'st-legend' });
    types.forEach(function (t) { legend.appendChild(BF.h('span', {}, [BF.h('i', { class: t.cls }), t.label])); });
    if (types.length > 1) head.appendChild(legend);
    wrap.appendChild(head);
    var max = 0;
    per.buckets.forEach(function (b) { var s = 0; types.forEach(function (t) { s += (data[b.key] && data[b.key][t.key]) || 0; }); b.sum = s; max = Math.max(max, s); });
    var top = niceStep(max || 1) * 4;
    var plot = BF.h('div', { class: 'st-plot' + (st.anim ? ' anim' : '') });
    [0, .25, .5, .75, 1].forEach(function (f) {
      plot.appendChild(BF.h('div', { class: 'st-grid' + (f === 0 ? ' base' : ''), style: 'bottom:' + (f * 100) + '%' }, [BF.h('span', { text: fmt(top * f) })]));
    });
    var bars = BF.h('div', { class: 'st-bars' });
    var every = per.buckets.length > 24 ? Math.ceil(per.buckets.length / 16) : 1;
    var tip = BF.$('#st-tip') || document.body.appendChild(BF.h('div', { id: 'st-tip', class: 'st-tip' }));
    per.buckets.forEach(function (b, i) {
      var col = BF.h('div', { class: 'st-col' });
      var stack = BF.h('div', { class: 'st-stack', style: 'height:' + (b.sum / top * 100) + '%;animation-delay:' + Math.min(i * 18, 400) + 'ms' });
      types.forEach(function (t) {
        var v = (data[b.key] && data[b.key][t.key]) || 0;
        if (v) stack.appendChild(BF.h('span', { class: t.cls, style: 'flex-grow:' + v }));
      });
      col.appendChild(stack);
      col.appendChild(BF.h('em', { text: i % every === 0 ? b.label : '' }));
      col.onmouseenter = function () {
        var lines = '<b>' + b.long + '</b>';
        types.forEach(function (t) { var v = (data[b.key] && data[b.key][t.key]) || 0; lines += '<div><i class="' + t.cls + '"></i>' + t.label + '<span>' + fmt(v) + '</span></div>'; });
        if (types.length > 1) lines += '<div class="sum">Summe<span>' + fmt(b.sum) + '</span></div>';
        tip.innerHTML = lines; tip.classList.add('on');
      };
      col.onmousemove = function (e) {
        var x = e.clientX + 16, y = e.clientY + 14, w = tip.offsetWidth, h = tip.offsetHeight;
        if (x + w > innerWidth - 8) x = e.clientX - w - 16;
        if (y + h > innerHeight - 8) y = e.clientY - h - 14;
        tip.style.left = x + 'px'; tip.style.top = y + 'px';
      };
      col.onmouseleave = function () { tip.classList.remove('on'); };
      bars.appendChild(col);
    });
    plot.appendChild(bars);
    wrap.appendChild(plot);
    if (!max) wrap.appendChild(BF.h('div', { class: 'st-empty-over', text: 'Keine Drucke in diesem Zeitraum' }));
    // Zahlen auch als Tabelle (barrierefrei, ohne Farbe)
    var det = BF.h('details', { class: 'st-table' }, [BF.h('summary', { text: 'Zahlen als Tabelle anzeigen' })]);
    var tb = BF.h('table', { class: 'list' });
    tb.appendChild(BF.h('tr', {}, [per.byDay ? 'Tag' : 'Monat'].concat(types.map(function (t) { return t.label; })).concat(types.length > 1 ? ['Summe'] : []).map(function (x, i) { return BF.h('th', { class: 'nosort', text: x, style: i ? 'text-align:right' : '' }); })));
    per.buckets.slice().reverse().forEach(function (b) {
      tb.appendChild(BF.h('tr', {}, [BF.h('td', { text: b.long })].concat(types.map(function (t) { return BF.h('td', { style: 'text-align:right', text: fmt((data[b.key] && data[b.key][t.key]) || 0) }); })).concat(types.length > 1 ? [BF.h('td', { style: 'text-align:right;font-weight:600', text: fmt(b.sum) })] : [])));
    });
    det.appendChild(tb);
    wrap.appendChild(det);
    return wrap;
  }

  function kpi(icon, label, value, sub, cls) {
    return BF.h('div', { class: 'st-kpi ' + (cls || '') }, [
      BF.h('span', { class: 'ico' }, [ic(icon)]),
      BF.h('div', {}, [BF.h('small', { text: label }), BF.h('b', { text: value }), sub ? BF.h('em', { text: sub }) : null])
    ]);
  }

  function exportCsv(per, list) {
    var rows = [['Zeitraum', 'Karten', 'davon beidseitig', 'Bedruckte Seiten', 'Mitarbeiter', 'Dienstleister', 'Besucher', 'Testdrucke'].join(';')];
    var map = {};
    list.forEach(function (l) {
      var d = new Date(l.time), k = per.byDay ? dayKey(d) : monthKey(d);
      var r = map[k] || (map[k] = { n: 0, dup: 0, sides: 0, Mitarbeiter: 0, Dienstleister: 0, Besucher: 0, test: 0 });
      r.n++; r.sides += l.sides || 1; if ((l.sides || 1) > 1) r.dup++;
      if (l.kind === 'Testdruck') r.test++; else r[l.type || 'Mitarbeiter'] = (r[l.type || 'Mitarbeiter'] || 0) + 1;
    });
    per.buckets.forEach(function (b) {
      var r = map[b.key] || { n: 0, dup: 0, sides: 0, Mitarbeiter: 0, Dienstleister: 0, Besucher: 0, test: 0 };
      rows.push([b.long, r.n, r.dup, r.sides, r.Mitarbeiter, r.Dienstleister, r.Besucher, r.test].join(';'));
    });
    BF.download('Druckstatistik_' + BF.fileStamp() + '.csv', '﻿' + rows.join('\r\n'), 'text/csv;charset=utf-8');
  }

  S.render = function (root) {
    st.anim = true;
    var page = BF.h('div', { class: 'page st-page', style: 'padding-top:0' });
    root.appendChild(page);
    BF.DB.getAll('printlog').then(function (all) {
      all = all.filter(function (l) { return l && l.time; });
      draw();
      function draw() {
        var anim = st.anim; st.anim = false;
        var oldTip = BF.$('#st-tip'); if (oldTip) oldTip.classList.remove('on');
        page.innerHTML = '';
        var per = period(all);
        var inRange = all.filter(function (l) { return l.time >= per.from && l.time < per.to; });
        var tests = inRange.filter(function (l) { return l.kind === 'Testdruck'; }).length;
        var list = inRange.filter(function (l) { return (st.test || l.kind !== 'Testdruck') && (!st.type || (l.type || 'Mitarbeiter') === st.type); });

        // Kopf + Filter in einer Zeile
        var chips = BF.h('div', { class: 'st-seg' });
        RANGES.forEach(function (r) {
          chips.appendChild(BF.h('button', { class: st.range === r[0] ? 'on' : '', text: r[1], onclick: function () { st.range = r[0]; st.anim = true; draw(); } }));
        });
        var tsel = BF.select([{ value: '', label: 'Alle Arten' }].concat(TYPES.map(function (t) { return { value: t.key, label: t.label }; })), st.type);
        tsel.onchange = function () { st.type = tsel.value; st.anim = true; draw(); };
        var tchk = BF.h('label', { class: 'st-check', title: 'Testdrucke aus dem Editor mitzählen' }, [BF.h('input', { type: 'checkbox', checked: st.test, onchange: function (e) { st.test = e.target.checked; st.anim = true; draw(); } }), 'Testdrucke' + (tests ? ' (' + tests + ')' : '')]);
        page.appendChild(BF.h('div', { class: 'page-head st-head' }, [
          BF.h('h2', { text: 'Druckstatistik' }), chips, tsel, tchk, BF.h('span', { class: 'spacer' }),
          BF.h('button', { class: 'btn', onclick: function () { exportCsv(per, list); } }, [ic('down'), ' Als CSV exportieren'])
        ]));

        if (!all.length) {
          page.appendChild(BF.h('div', { class: 'card-panel st-none' }, [ic('chart'), BF.h('b', { text: 'Noch keine Drucke protokolliert' }), BF.h('span', { class: 'muted', text: 'Sobald Ausweise gedruckt werden, erscheinen hier Karten pro Monat, Abteilung, Vorlage und der Verbrauch.' })]));
          return;
        }

        // Kennzahlen
        var sides = list.reduce(function (s, l) { return s + (l.sides || 1); }, 0);
        var dup = list.filter(function (l) { return (l.sides || 1) > 1; }).length;
        var perMonth = list.length / per.months;
        var sidesMonth = sides / per.months;
        var ribbon = +BF.state.settings.ribbonImages || 0;
        var k = BF.h('div', { class: 'st-kpis' + (anim ? ' anim' : '') });
        k.appendChild(kpi('card', 'Gedruckte Karten', fmt(list.length), per.byDay ? 'in den letzten 30 Tagen' : RANGES.filter(function (r) { return r[0] === st.range; })[0][1].replace('Gesamt', 'seit ' + per.buckets[0].long), 'k1'));
        k.appendChild(kpi('layers', 'Bedruckte Seiten', fmt(sides), dup ? fmt(dup) + ' Karten beidseitig' : 'alle einseitig', 'k2'));
        k.appendChild(kpi('cal', 'Ø Karten pro Monat', fmt(perMonth, perMonth < 10 ? 1 : 0), 'Hochrechnung 12 Monate: ' + fmt(perMonth * 12), 'k3'));
        var rib;
        if (ribbon) {
          var used = sides / ribbon, months = sidesMonth ? ribbon / sidesMonth : 0;
          rib = kpi('roll', 'Farbband', '≈ ' + fmt(used, 1) + ' Rollen', months ? 'eine Rolle reicht ca. ' + fmt(months, months < 10 ? 1 : 0) + ' Monate' : 'Bilder pro Rolle: ' + ribbon, 'k4');
        } else rib = kpi('roll', 'Farbband', '—', 'Bilder pro Rolle eintragen', 'k4');
        var rIn = BF.h('input', { type: 'number', min: '0', step: '50', value: ribbon || '', placeholder: 'z. B. 300' });
        rIn.onchange = function () {
          var v = Math.max(0, Math.round(+rIn.value || 0));
          BF.state.settings.ribbonImages = v; // 0 = nicht eingetragen (undefined würde im Datenordner nicht überschrieben)
          BF.saveSettings();
          draw();
        };
        rib.lastChild.appendChild(BF.h('label', { class: 'st-rlabel', title: 'Jede bedruckte Kartenseite verbraucht ein Bild auf dem Farbband. Wie viele Bilder eine Rolle schafft, steht auf der Verpackung. Gilt für alle PCs.' }, ['Bilder pro Rolle', rIn]));
        k.appendChild(rib);
        page.appendChild(k);

        // Verlauf
        var types = st.type ? TYPES.filter(function (t) { return t.key === st.type; }) : TYPES.slice();
        if (st.test) types.push({ key: '_test', label: 'Testdrucke', cls: 's0' });
        var data = {};
        list.forEach(function (l) {
          var d = new Date(l.time), key = per.byDay ? dayKey(d) : monthKey(d);
          var t = l.kind === 'Testdruck' ? '_test' : (l.type || 'Mitarbeiter');
          (data[key] || (data[key] = {}))[t] = ((data[key] || {})[t] || 0) + 1;
        });
        st.anim = anim;
        page.appendChild(barChart(per, data, types));
        st.anim = false;

        // Ranglisten
        var g = BF.h('div', { class: 'st-grid4' + (anim ? ' anim' : '') });
        var nonTest = list.filter(function (l) { return l.kind !== 'Testdruck'; });
        g.appendChild(rankList(st.type === 'Mitarbeiter' ? 'Nach Abteilung' : st.type ? 'Nach Firma' : 'Nach Abteilung / Firma', 'card', count(nonTest, function (l) { return l.type === 'Besucher' ? 'Besucher' + (l.dept ? ': ' + l.dept : '') : (l.dept || ''); }), nonTest.length));
        g.appendChild(rankList('Nach Vorlage', 'layers', count(list, function (l) { return l.templateName || ''; }), list.length));
        g.appendChild(rankList('Nach Art des Drucks', 'chart', count(list, function (l) { return { Einzel: 'Einzeldruck', Stapel: 'Stapeldruck', Besucher: 'Besucherausweis', Testdruck: 'Testdruck' }[l.kind] || l.kind || ''; }), list.length));
        g.appendChild(rankList('Nach Arbeitsplatz', 'cal', count(list, function (l) { return [l.operator, l.pc].filter(Boolean).join(' @ ') || 'ohne Angabe'; }), list.length, 'Arbeitsplatz unter „Drucker & Kalibrierung“ eintragen'));
        page.appendChild(g);

      }
      S._redraw = draw;
    });
  };
})();
