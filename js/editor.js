/* BadgeHub – Vorlagen-Editor */
(function () {
  var Ed = {};
  BF.Editor = Ed;
  var R = BF.Render;
  var PAD = 28;          // Rand um die Karte (px) für Griffe
  var HANDLE = 8;        // Griffgröße (px)

  var st = {
    tpl: null, origId: null, side: 'front', sel: null, ids: [], anchor: null, zoom: 8, history: [], hIndex: -1, dirty: false,
    previewEmp: '', clipboard: null, drag: null, hover: null
  };
  Ed.state = st;
  var els = {};  // DOM-Referenzen

  function S() { return BF.state.settings; }
  function side() { return st.tpl[st.side]; }
  function elements() { return side().elements; }
  function selEl() { if (!st.sel) return null; return elements().find(function (e) { return e.id === st.sel; }) || null; }
  /* Mehrfachauswahl: st.ids ist die Auswahl, st.sel nur bei genau einem Element gesetzt */
  function setSel(ids) {
    var have = {}; elements().forEach(function (e) { have[e.id] = 1; });
    st.ids = (ids || []).filter(function (id, i, a) { return have[id] && a.indexOf(id) === i; });
    st.sel = st.ids.length === 1 ? st.ids[0] : null;
  }
  function selList() { return elements().filter(function (e) { return st.ids.indexOf(e.id) >= 0; }); }
  function isSel(id) { return st.ids.indexOf(id) >= 0; }
  function multi() { return st.ids.length > 1; }
  /* achsenparallele Hülle eines (ggf. gedrehten) Elements in mm */
  function aabb(el) {
    var a = (el.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s2 = Math.abs(Math.sin(a));
    var w = el.w * c + el.h * s2, h = el.w * s2 + el.h * c;
    var cx = el.x + el.w / 2, cy = el.y + el.h / 2;
    return { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
  }
  function groupBox(list) {
    if (!list.length) return null;
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    list.forEach(function (el) { var b = aabb(el); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); });
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function previewEmp() {
    if (st.previewEmp === 'raw') return null;
    if (st.previewEmp) return BF.empById(st.previewEmp) || null;
    return null;
  }
  function renderOpts() { return { scale: st.zoom * dpr(), editor: true, raw: st.previewEmp === 'raw' }; }
  function dpr() { return window.devicePixelRatio || 1; }

  /* ---------- Aufbau ---------- */
  Ed.init = function () {
    var v = BF.$('#view-editor');
    v.innerHTML = '';
    var tb = BF.h('div', { class: 'ed-toolbar' });
    els.tplSel = BF.h('select', { title: 'Vorlage wählen' });
    els.tplSel.onchange = function () { Ed.open(els.tplSel.value); };
    els.dirty = BF.h('span', { class: 'pill warn hidden', text: 'ungespeichert' });
    var sideTabs = BF.h('div', { class: 'side-tabs' });
    els.btnFront = BF.h('button', { text: 'Vorderseite', onclick: function () { setSide('front'); } });
    els.btnBack = BF.h('button', { text: 'Rückseite', onclick: function () { setSide('back'); } });
    sideTabs.appendChild(els.btnFront); sideTabs.appendChild(els.btnBack);
    els.undo = BF.h('button', { class: 'btn small', title: 'Rückgängig (Strg+Z)', text: '↶', onclick: undo });
    els.redo = BF.h('button', { class: 'btn small', title: 'Wiederholen (Strg+Y)', text: '↷', onclick: redo });
    els.zoomLbl = BF.h('span', { class: 'zoom-label' });
    els.grid = BF.h('button', { class: 'btn small', text: 'Raster', title: 'Raster anzeigen', onclick: function () { S().showGrid = !S().showGrid; BF.saveSettings(); syncToolbar(); draw(); } });
    els.snap = BF.h('button', { class: 'btn small', text: 'Einrasten', title: 'Am Raster einrasten', onclick: function () { S().snap = !S().snap; BF.saveSettings(); syncToolbar(); } });
    els.gridSize = BF.select([{ value: 0.5, label: '0,5 mm' }, { value: 1, label: '1 mm' }, { value: 2, label: '2 mm' }, { value: 5, label: '5 mm' }], S().grid);
    els.gridSize.title = 'Rasterweite'; els.gridSize.style.width = 'auto';
    els.gridSize.onchange = function () { S().grid = +els.gridSize.value; BF.saveSettings(); draw(); };
    els.safe = BF.h('button', { class: 'btn small', text: 'Sicherheitsrand', title: 'Hilfslinie für den Sicherheitsrand anzeigen', onclick: function () { S().showSafe = !S().showSafe; BF.saveSettings(); syncToolbar(); draw(); } });
    els.prevSel = BF.h('select', { title: 'Platzhalter mit diesen Daten anzeigen', style: 'width:auto;max-width:210px' });
    els.prevSel.onchange = function () { st.previewEmp = els.prevSel.value; R.preload(st.tpl, previewEmp()).then(draw); draw(); };

    [
      BF.h('span', { class: 'muted', text: 'Vorlage:' }), els.tplSel,
      BF.h('button', { class: 'btn small', text: '＋ Neu', title: 'Neue leere Vorlage', onclick: newTemplate }),
      BF.h('button', { class: 'btn small primary', text: 'Speichern', title: 'Speichern (Strg+S)', onclick: function () { Ed.save(); } }),
      BF.h('button', { class: 'btn small', text: 'Als Kopie speichern', onclick: saveAsCopy }),
      els.dirty,
      BF.h('span', { class: 'sep' }), sideTabs,
      BF.h('span', { class: 'sep' }), els.undo, els.redo,
      BF.h('span', { class: 'sep' }),
      BF.h('button', { class: 'btn small', text: '−', title: 'Verkleinern', onclick: function () { setZoom(st.zoom / 1.2); } }),
      els.zoomLbl,
      BF.h('button', { class: 'btn small', text: '+', title: 'Vergrößern', onclick: function () { setZoom(st.zoom * 1.2); } }),
      BF.h('button', { class: 'btn small', text: 'Einpassen', onclick: fitZoom }),
      BF.h('span', { class: 'sep' }), els.grid, els.gridSize, els.snap, els.safe,
      BF.h('span', { class: 'spacer' }),
      BF.h('span', { class: 'muted', text: 'Vorschau mit:' }), els.prevSel,
      BF.h('button', { class: 'btn small', text: '🖨 Testdruck', title: 'Diese Vorlage mit den Vorschaudaten drucken', onclick: testPrint })
    ].forEach(function (n) { tb.appendChild(n); });

    var body = BF.h('div', { class: 'ed-body' });
    els.left = BF.h('div', { class: 'ed-left' });
    els.stage = BF.h('div', { class: 'ed-stage' });
    els.canvas = BF.h('canvas', { tabindex: '0' });
    els.stage.appendChild(els.canvas);
    els.right = BF.h('div', { class: 'ed-right' });
    body.appendChild(els.left); body.appendChild(els.stage); body.appendChild(els.right);
    v.appendChild(tb); v.appendChild(body);

    buildLeft();
    bindCanvas();
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', BF.debounce(function () { if (isActive()) fitZoom(); }, 200));
    R.onImageLoad = function () { if (isActive()) draw(); };
    BF.bus.on('templates', function () { if (st.tpl) fillTplSelect(); });
    BF.bus.on('data', BF.coalesce(function () { if (st.tpl) fillPreviewSelect(); }));
    BF.bus.on('theme', function () { if (st.tpl) draw(); });

    // Stage drop: Bilddatei direkt auf die Karte ziehen
    els.stage.addEventListener('dragover', function (e) { e.preventDefault(); });
    els.stage.addEventListener('drop', function (e) {
      e.preventDefault();
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && /^image\//.test(f.type)) addImageFromFile(f);
    });
  };

  function isActive() { return BF.$('#view-editor').classList.contains('active'); }

  function buildLeft() {
    var L = els.left;
    L.innerHTML = '';
    L.appendChild(BF.h('h4', { text: 'Element hinzufügen', style: 'margin-top:0' }));
    var g = BF.h('div', { class: 'add-grid' });
    [
      ['text', 'T  Text'], ['placeholder', '{ } Platzhalter'], ['photo', '👤 Mitarbeiterfoto'], ['image', '🖼 Bild / Logo'],
      ['rect', '▭ Rechteck'], ['ellipse', '◯ Kreis'], ['line', '― Linie'], ['barcode', '▥ Barcode'], ['qr', '▦ QR-Code']
    ].forEach(function (a) {
      g.appendChild(BF.h('button', { class: 'btn', text: a[1], onclick: function () { addElement(a[0]); } }));
    });
    L.appendChild(g);
    L.appendChild(BF.h('h4', { text: 'Ebenen (oben = vorne)' }));
    els.layers = BF.h('ul', { class: 'layers' });
    L.appendChild(els.layers);
    L.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:14px', html:
      '<b>Tastatur:</b> Pfeile verschieben (Umschalt = 5 mm), Entf löscht, Strg+D dupliziert, Strg+C/V kopiert, Strg+Z/Y rückgängig/wiederholen. Umschalt beim Skalieren hält das Seitenverhältnis, beim Drehen 15°-Schritte.<br><b>Mehrfachauswahl:</b> Strg- oder Umschalt-Klick (Karte und Ebenen), Rahmen auf freier Fläche aufziehen, Strg+A = alle. Ausgewählte gemeinsam ziehen, ausrichten oder über die Eckgriffe skalieren.' }));
  }

  /* ---------- Öffnen / Speichern ---------- */
  Ed.open = function (id, force) {
    if (!force && st.dirty && st.tpl && st.tpl.id !== id) {
      return BF.dialog({
        title: 'Ungespeicherte Änderungen', body: BF.h('p', { text: 'Die Vorlage „' + st.tpl.name + '“ hat ungespeicherte Änderungen.' }),
        buttons: [{ label: 'Abbrechen', value: null }, { label: 'Verwerfen', value: 'discard', danger: true }, { label: 'Speichern', value: 'save', primary: true }]
      }).then(function (v) {
        if (!v) { els.tplSel.value = st.tpl.id; return; }
        return (v === 'save' ? Ed.save() : Promise.resolve(true)).then(function (ok) { if (ok === false) { els.tplSel.value = st.tpl.id; return; } st.dirty = false; return Ed.open(id, true); });
      });
    }
    var t = BF.tplById(id) || BF.sortedTemplates()[0];
    if (!t) { t = BF.Defaults.newTemplate('Neue Vorlage'); BF.saveTpl(t); }
    st.tpl = BF.clone(t);
    st.baseModified = t.modified || 0; st.remote = false;
    if (!st.tpl.back) { st.tpl.back = BF.Defaults.emptySide(); st.tpl.back.enabled = false; }
    st.side = 'front'; st.sel = null; st.ids = []; st.history = []; st.hIndex = -1; st.dirty = false;
    commit(true);
    fillTplSelect(); fillPreviewSelect(); syncToolbar();
    fitZoom();
    R.preload(st.tpl, previewEmp()).then(draw);
    buildProps(); buildLayers();
    return Promise.resolve();
  };
  /* Name/Kategorie wurden in der Bibliothek geändert: in die offene Arbeitskopie übernehmen */
  Ed.syncMeta = function (t) {
    if (!st.tpl || st.tpl.id !== t.id) return;
    st.tpl.name = t.name; st.tpl.category = t.category;
    // die Umbenennung hier am PC ist keine fremde Änderung: sonst meldet Speichern fälschlich einen Konflikt
    if (!st.remote && (t.modified || 0) > st.baseModified) st.baseModified = t.modified;
    if (els.tplSel) fillTplSelect();
    if (!st.sel) buildProps();
  };
  /* Beim Verlassen des Editors: speichern, verwerfen oder im Editor bleiben -> Promise(true = weiter) */
  Ed.confirmLeave = function () {
    if (!st.dirty) return Promise.resolve(true);
    return BF.dialog({
      title: 'Vorlage nicht gespeichert',
      body: BF.h('div', {}, [
        BF.h('p', { text: 'Die Vorlage „' + st.tpl.name + '“ hat ungespeicherte Änderungen.' }),
        BF.h('p', { class: 'muted', text: 'Gedruckt wird immer die gespeicherte Version. Sollen die Änderungen jetzt gespeichert werden?' })
      ]),
      buttons: [{ label: 'Im Editor bleiben', value: null }, { label: 'Änderungen verwerfen', value: 'discard', danger: true }, { label: 'Speichern', value: 'save', primary: true }]
    }).then(function (v) {
      if (!v) return false;
      if (v === 'save') return Ed.save().then(function (ok) { return ok !== false; });
      var id = st.tpl.id;
      st.dirty = false;
      return Ed.open(BF.tplById(id) ? id : null, true).then(function () { return true; });
    });
  };
  Ed.currentId = function () { return st.tpl ? st.tpl.id : null; };
  Ed.isDirty = function () { return st.dirty; };

  /* Speichern -> Promise(false, wenn abgebrochen). Im gemeinsamen Datenordner wird vorher geprüft,
     ob jemand anderes die Vorlage inzwischen geändert hat. */
  Ed.save = function () {
    var id = st.tpl.id;
    var check = BF.Share && BF.Share.active() ? BF.Share.fetch('templates', id).catch(function () { return BF.tplById(id); }) : Promise.resolve(BF.tplById(id));
    return check.then(function (latest) {
      if (latest && st.baseModified && (latest.modified || 0) > st.baseModified) {
        return BF.dialog({
          title: 'Vorlage wurde inzwischen geändert',
          body: BF.h('div', {}, [
            BF.h('p', { text: 'Die Vorlage „' + st.tpl.name + '“ wurde am ' + BF.formatDateTime(latest.modified) + ' an einem anderen PC gespeichert (Version ' + (latest.version || 1) + '), nachdem Sie sie hier geöffnet haben.' }),
            BF.h('p', { class: 'muted', text: 'Überschreiben ersetzt die andere Fassung durch Ihre. Als Kopie speichern behält beide.' })
          ]),
          buttons: [{ label: 'Abbrechen', value: null }, { label: 'Überschreiben', value: 'over', danger: true }, { label: 'Als Kopie speichern', value: 'copy', primary: true }]
        }).then(function (v) {
          if (!v) return false;
          if (v === 'copy') return saveAsCopy(true);
          return doSave(latest);
        });
      }
      return doSave(latest);
    });
  };
  function doSave(stored) {
    stored = stored || BF.tplById(st.tpl.id);
    st.tpl.version = (stored ? (stored.version || 1) : (st.tpl.version || 0)) + (stored ? 1 : 0);
    if (!st.tpl.created) st.tpl.created = Date.now();
    var copy = BF.clone(st.tpl);
    return BF.saveTpl(copy).then(function () {
      st.dirty = false; st.baseModified = copy.modified; st.remote = false; syncToolbar();
      BF.toast('Vorlage „' + copy.name + '“ gespeichert (Version ' + copy.version + ')', 'ok');
      return true;
    });
  }
  /* Vorlagen wurden an einem anderen PC geändert (ids = geänderte Vorlagen, null = alle) */
  Ed.remoteChanged = function (ids) {
    if (!st.tpl || !els.canvas) return;
    if (ids && ids.indexOf(st.tpl.id) < 0) return;
    var t = BF.tplById(st.tpl.id);
    if (t && (t.modified || 0) <= st.baseModified) return;
    if (!st.dirty) {
      Ed.open(t ? t.id : null, true);
      if (BF.App && BF.App.current() === 'editor') BF.toast(t ? 'Vorlage „' + t.name + '“ wurde an einem anderen PC geändert und neu geladen.' : 'Die geöffnete Vorlage wurde an einem anderen PC gelöscht.', 'warn');
    } else if (!st.remote) {
      st.remote = true;
      BF.toast('Achtung: Die geöffnete Vorlage wurde gerade an einem anderen PC geändert. Beim Speichern können Sie wählen, ob Sie überschreiben oder eine Kopie anlegen.', 'warn');
    }
  };

  function saveAsCopy() {
    var p = BF.prompt('Als Kopie speichern', 'Name der neuen Vorlage', st.tpl.name + ' (Kopie)').then(function (name) {
      if (!name) return false;
      var t = BF.clone(st.tpl);
      t.id = BF.uid('tpl'); t.name = name; t.version = 1; t.created = Date.now();
      return BF.saveTpl(t).then(function () { st.dirty = false; return Ed.open(t.id, true); }).then(function () { BF.toast('Kopie gespeichert', 'ok'); return true; });
    });
    return p;
  }

  function newTemplate() {
    BF.prompt('Neue Vorlage', 'Name der Vorlage', 'Neue Vorlage').then(function (name) {
      if (!name) return;
      var t = BF.Defaults.newTemplate(name, 'Mitarbeiter');
      return BF.saveTpl(t).then(function () { return Ed.open(t.id); });
    });
  }

  function fillTplSelect() {
    var s = els.tplSel; s.innerHTML = '';
    var groups = {};
    BF.sortedTemplates().forEach(function (t) {
      var c = t.category || 'Ohne Kategorie';
      if (!groups[c]) { groups[c] = BF.h('optgroup', { label: c }); s.appendChild(groups[c]); }
      groups[c].appendChild(BF.h('option', { value: t.id, text: t.name }));
    });
    if (st.tpl && !BF.tplById(st.tpl.id)) s.appendChild(BF.h('option', { value: st.tpl.id, text: st.tpl.name + ' (neu)' }));
    if (st.tpl) s.value = st.tpl.id;
  }
  function fillPreviewSelect() {
    var s = els.prevSel, cur = st.previewEmp;
    s.innerHTML = '';
    s.appendChild(BF.h('option', { value: '', text: 'Beispieldaten' }));
    s.appendChild(BF.h('option', { value: 'raw', text: 'Platzhalter roh {…}' }));
    BF.state.employees.slice().sort(function (a, b) { return BF.collator.compare(a.lastName, b.lastName); }).forEach(function (e) {
      s.appendChild(BF.h('option', { value: e.id, text: e.lastName + ', ' + e.firstName + ' (' + e.number + ')' }));
    });
    s.value = cur || '';
    if (s.value !== (cur || '')) { st.previewEmp = ''; s.value = ''; }
  }

  function syncToolbar() {
    els.btnFront.classList.toggle('active', st.side === 'front');
    els.btnBack.classList.toggle('active', st.side === 'back');
    els.btnBack.textContent = 'Rückseite' + (st.tpl && st.tpl.back.enabled ? '' : ' (aus)');
    els.grid.classList.toggle('active', !!S().showGrid);
    els.snap.classList.toggle('active', !!S().snap);
    els.safe.classList.toggle('active', !!S().showSafe);
    els.undo.disabled = st.hIndex <= 0;
    els.redo.disabled = st.hIndex >= st.history.length - 1;
    els.dirty.classList.toggle('hidden', !st.dirty);
    els.zoomLbl.textContent = Math.round(st.zoom / 3.78 * 100) + '%';
  }

  function setSide(s) {
    st.side = s; setSel([]);
    if (s === 'back' && !st.tpl.back.enabled) BF.toast('Die Rückseite ist für diese Vorlage noch ausgeschaltet. Aktivieren rechts unter „Karte“.', 'warn');
    syncToolbar(); buildProps(); buildLayers(); draw();
  }

  /* ---------- Verlauf ---------- */
  function commit(initial) {
    var snap = JSON.stringify({ tpl: st.tpl, side: st.side });
    if (st.history[st.hIndex] === snap) return;
    st.history = st.history.slice(0, st.hIndex + 1);
    st.history.push(snap);
    if (st.history.length > 150) st.history.shift();
    st.hIndex = st.history.length - 1;
    if (!initial) st.dirty = true;
    syncToolbar();
  }
  var commitSoon = BF.debounce(function () { commit(); buildLayers(); }, 400);
  function restore(i) {
    var o = JSON.parse(st.history[i]);
    st.tpl = o.tpl; st.side = o.side; st.hIndex = i; st.dirty = true;
    setSel(st.ids);
    syncToolbar(); buildProps(); buildLayers(); draw();
  }
  function undo() { if (st.hIndex > 0) restore(st.hIndex - 1); }
  function redo() { if (st.hIndex < st.history.length - 1) restore(st.hIndex + 1); }

  /* ---------- Zoom ---------- */
  function setZoom(z) { st.zoom = Math.max(2, Math.min(30, z)); syncToolbar(); draw(); }
  function fitZoom() {
    if (!st.tpl) return;
    var size = R.cardSize(st.tpl);
    var r = els.stage.getBoundingClientRect();
    var zw = (r.width - PAD * 2 - 40) / size.w, zh = (r.height - PAD * 2 - 40) / size.h;
    var z = Math.min(zw, zh);
    if (!isFinite(z) || z <= 0) z = 8;
    setZoom(Math.min(z, 16));
  }

  /* ---------- Zeichnen ---------- */
  function draw() {
    if (!st.tpl || !els.canvas) return;
    var size = R.cardSize(st.tpl), z = st.zoom, d = dpr();
    var cw = size.w * z + PAD * 2, ch = size.h * z + PAD * 2;
    var c = els.canvas;
    if (c.width !== Math.round(cw * d) || c.height !== Math.round(ch * d)) {
      c.width = Math.round(cw * d); c.height = Math.round(ch * d);
      c.style.width = cw + 'px'; c.style.height = ch + 'px';
    }
    var ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--stage').trim() || '#e3e7ec'; ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate(PAD, PAD);
    ctx.scale(1 / d, 1 / d);
    R.drawSide(ctx, st.tpl, st.side, previewEmp(), renderOpts());
    ctx.restore();
    ctx.save();
    ctx.translate(PAD, PAD);
    var W = size.w * z, H = size.h * z;
    // Raster
    if (S().showGrid) {
      var g = S().grid || 1;
      var step = g;
      while (step * z < 6) step *= 2;
      ctx.lineWidth = 1;
      for (var x = 0; x <= size.w + 0.001; x += step) {
        var major = Math.abs(x / 10 - Math.round(x / 10)) < 0.001;
        ctx.strokeStyle = major ? 'rgba(31,111,178,0.22)' : 'rgba(31,111,178,0.08)';
        ctx.beginPath(); ctx.moveTo(Math.round(x * z) + 0.5, 0); ctx.lineTo(Math.round(x * z) + 0.5, H); ctx.stroke();
      }
      for (var y = 0; y <= size.h + 0.001; y += step) {
        var major2 = Math.abs(y / 10 - Math.round(y / 10)) < 0.001;
        ctx.strokeStyle = major2 ? 'rgba(31,111,178,0.22)' : 'rgba(31,111,178,0.08)';
        ctx.beginPath(); ctx.moveTo(0, Math.round(y * z) + 0.5); ctx.lineTo(W, Math.round(y * z) + 0.5); ctx.stroke();
      }
    }
    // Sicherheitsrand
    if (S().showSafe && S().safeMargin > 0) {
      var m = S().safeMargin * z;
      ctx.strokeStyle = 'rgba(220,40,40,0.75)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1;
      ctx.strokeRect(m + 0.5, m + 0.5, W - 2 * m, H - 2 * m);
      ctx.setLineDash([]);
    }
    // Kartenumriss mit abgerundeten Ecken (3,18 mm Radius bei CR80)
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    R.roundRectPath(ctx, 0.5, 0.5, W - 1, H - 1, 3.18 * z); ctx.stroke();
    // Hover
    if (st.hover && !isSel(st.hover) && !st.drag) {
      var he = elements().find(function (e) { return e.id === st.hover; });
      if (he) outline(ctx, he, 'rgba(31,111,178,0.5)', false);
    }
    var se = selEl();
    if (se) outline(ctx, se, se.locked ? '#c0392b' : '#1f6fb2', !se.locked);
    if (multi()) {
      var sl = selList();
      sl.forEach(function (el) { outline(ctx, el, el.locked ? '#c0392b' : '#1f6fb2', false); });
      var gb = groupBox(sl);
      ctx.save();
      ctx.strokeStyle = '#1f6fb2'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1;
      ctx.strokeRect(gb.x * z, gb.y * z, gb.w * z, gb.h * z);
      ctx.setLineDash([]); ctx.fillStyle = '#fff';
      groupHandles(gb).forEach(function (hd) {
        ctx.fillRect(hd.px * z - HANDLE / 2, hd.py * z - HANDLE / 2, HANDLE, HANDLE);
        ctx.strokeRect(hd.px * z - HANDLE / 2, hd.py * z - HANDLE / 2, HANDLE, HANDLE);
      });
      ctx.restore();
    }
    if (st.drag && st.drag.mode === 'marquee' && st.drag.cur) {
      var r0 = rectOf(st.drag.start, st.drag.cur);
      ctx.save();
      ctx.fillStyle = 'rgba(31,111,178,0.08)'; ctx.strokeStyle = 'rgba(31,111,178,0.9)'; ctx.setLineDash([4, 3]);
      ctx.fillRect(r0.x * z, r0.y * z, r0.w * z, r0.h * z); ctx.strokeRect(r0.x * z, r0.y * z, r0.w * z, r0.h * z);
      ctx.restore();
    }
    ctx.restore();
  }
  Ed.draw = draw;

  function outline(ctx, el, color, handles) {
    var z = st.zoom;
    ctx.save();
    ctx.translate((el.x + el.w / 2) * z, (el.y + el.h / 2) * z);
    ctx.rotate((el.rot || 0) * Math.PI / 180);
    var w = el.w * z, h = Math.max(el.h * z, 2);
    ctx.strokeStyle = color; ctx.lineWidth = 1.2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    if (handles) {
      ctx.fillStyle = '#fff';
      handleList(el).forEach(function (hd) {
        var hx = hd.x * w / 2, hy = hd.y * h / 2;
        ctx.fillRect(hx - HANDLE / 2, hy - HANDLE / 2, HANDLE, HANDLE);
        ctx.strokeRect(hx - HANDLE / 2, hy - HANDLE / 2, HANDLE, HANDLE);
      });
      // Drehgriff
      ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(0, -h / 2 - 18); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -h / 2 - 22, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  function rectOf(a, b) { return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
  function groupHandles(gb) {
    return [{ x: -1, y: -1, c: 'nwse-resize' }, { x: 1, y: -1, c: 'nesw-resize' }, { x: 1, y: 1, c: 'nwse-resize' }, { x: -1, y: 1, c: 'nesw-resize' }].map(function (h) {
      h.px = gb.x + (h.x + 1) / 2 * gb.w; h.py = gb.y + (h.y + 1) / 2 * gb.h; return h;
    });
  }
  function hitGroupHandle(p) {
    if (!multi()) return null;
    var gb = groupBox(selList()), tol = (HANDLE / 2 + 3) / st.zoom;
    var hs = groupHandles(gb);
    for (var i = 0; i < hs.length; i++) if (Math.abs(p.x - hs[i].px) <= tol && Math.abs(p.y - hs[i].py) <= tol) return hs[i];
    return null;
  }
  function handleList(el) {
    if (el.type === 'line') return [{ x: -1, y: 0, c: 'ew-resize' }, { x: 1, y: 0, c: 'ew-resize' }];
    return [
      { x: -1, y: -1, c: 'nwse-resize' }, { x: 0, y: -1, c: 'ns-resize' }, { x: 1, y: -1, c: 'nesw-resize' },
      { x: 1, y: 0, c: 'ew-resize' }, { x: 1, y: 1, c: 'nwse-resize' }, { x: 0, y: 1, c: 'ns-resize' },
      { x: -1, y: 1, c: 'nesw-resize' }, { x: -1, y: 0, c: 'ew-resize' }
    ];
  }

  /* ---------- Maus ---------- */
  function toMM(e) {
    var r = els.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left - PAD) / st.zoom, y: (e.clientY - r.top - PAD) / st.zoom };
  }
  function local(el, p) {
    var cx = el.x + el.w / 2, cy = el.y + el.h / 2, a = -(el.rot || 0) * Math.PI / 180;
    var dx = p.x - cx, dy = p.y - cy;
    return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
  }
  function hitEl(p) {
    var list = elements();
    for (var i = list.length - 1; i >= 0; i--) {
      var el = list[i];
      if (el.hidden) continue;
      var l = local(el, p), tol = 4 / st.zoom;
      var hh = Math.max(el.h, el.type === 'line' ? 8 / st.zoom : 0);
      if (Math.abs(l.x) <= el.w / 2 + tol && Math.abs(l.y) <= hh / 2 + tol) return el;
    }
    return null;
  }
  function hitHandle(el, p) {
    if (!el || el.locked) return null;
    var l = local(el, p), z = st.zoom, tol = (HANDLE / 2 + 3) / z;
    var h = Math.max(el.h, 2 / z);
    if (Math.abs(l.x) <= tol && Math.abs(l.y - (-h / 2 - 22 / z)) <= 8 / z) return { rotate: true, c: 'grab' };
    var hs = handleList(el);
    for (var i = 0; i < hs.length; i++) {
      if (Math.abs(l.x - hs[i].x * el.w / 2) <= tol && Math.abs(l.y - hs[i].y * h / 2) <= tol) return hs[i];
    }
    return null;
  }
  function snapV(v) {
    if (!S().snap) return Math.round(v * 100) / 100;
    var g = S().grid || 1;
    return Math.round(v / g) * g;
  }
  function cursorFor(hd, rot) {
    if (!hd) return 'default';
    if (hd.rotate) return 'grab';
    if (!rot) return hd.c;
    return 'move';
  }

  function bindCanvas() {
    var c = els.canvas;
    c.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      c.focus();
      var p = toMM(e);
      var se = selEl();
      var hd = hitHandle(se, p);
      var ghd = hitGroupHandle(p);
      var addKey = e.shiftKey || e.ctrlKey || e.metaKey;
      if (hd) {
        st.drag = { mode: hd.rotate ? 'rotate' : 'resize', hd: hd, start: p, orig: BF.clone(se) };
      } else if (ghd && !addKey) {
        var gl = selList();
        st.drag = { mode: 'gresize', hd: ghd, start: p, box: groupBox(gl), origs: gl.map(function (x) { return BF.clone(x); }) };
      } else {
        var el = hitEl(p);
        if (addKey) {
          if (el) { setSel(isSel(el.id) ? st.ids.filter(function (x) { return x !== el.id; }) : st.ids.concat([el.id])); st.anchor = el.id; }
          else st.drag = { mode: 'marquee', start: p, base: st.ids.slice() };
        } else if (el && !el.locked) {
          if (!isSel(el.id)) setSel([el.id]);
          st.anchor = el.id;
          st.drag = { mode: 'move', start: p, lead: BF.clone(el), origs: selList().filter(function (x) { return !x.locked; }).map(function (x) { return BF.clone(x); }) };
        } else {
          // leere Fläche oder gesperrtes Element (z. B. Hintergrund): Auswahlrahmen aufziehen
          setSel(el ? [el.id] : []);
          st.drag = { mode: 'marquee', start: p, base: [], clickId: el ? el.id : null };
        }
        buildProps(); buildLayers();
      }
      if (st.drag) c.setPointerCapture(e.pointerId);
      draw();
    });
    c.addEventListener('pointermove', function (e) {
      var p = toMM(e);
      if (!st.drag) {
        var se = selEl(), hd = hitHandle(se, p);
        var hov = hitEl(p);
        c.style.cursor = hd ? cursorFor(hd, se.rot) : (hov ? (hov.locked ? 'not-allowed' : 'move') : 'default');
        var hid = hov ? hov.id : null;
        if (hid !== st.hover) { st.hover = hid; draw(); }
        return;
      }
      var d0 = st.drag, ddx = p.x - d0.start.x, ddy = p.y - d0.start.y;
      if (d0.mode === 'marquee') {
        d0.cur = p;
        if (Math.abs(ddx) > 0.5 || Math.abs(ddy) > 0.5) {
          var r0 = rectOf(d0.start, p);
          var inside = elements().filter(function (x) {
            if (x.hidden || x.locked) return false;
            var b = aabb(x);
            return b.x >= r0.x && b.y >= r0.y && b.x + b.w <= r0.x + r0.w && b.y + b.h <= r0.y + r0.h;
          }).map(function (x) { return x.id; });
          setSel(d0.base.concat(inside));
          d0.selChanged = true;
        }
        draw(); return;
      }
      if (d0.mode === 'move') {
        // Verschiebung am angeklickten Element einrasten, alle Ausgewählten folgen
        var lx = d0.lead.x + ddx, ly = d0.lead.y + ddy;
        if (S().snap && !e.altKey) { lx = snapV(lx); ly = snapV(ly); }
        var mdx = lx - d0.lead.x, mdy = ly - d0.lead.y;
        d0.origs.forEach(function (o2) {
          var t = elements().find(function (x) { return x.id === o2.id; });
          if (t) { t.x = round2(o2.x + mdx); t.y = round2(o2.y + mdy); }
        });
        d0.changed = true; draw(); updateGeomFields(); return;
      }
      if (d0.mode === 'gresize') { groupResize(d0, p, e.shiftKey); d0.changed = true; draw(); updateGeomFields(); return; }
      var el = selEl(); if (!el) return;
      var o = st.drag.orig, dx = p.x - st.drag.start.x, dy = p.y - st.drag.start.y;
      if (st.drag.mode === 'rotate') {
        var cx = o.x + o.w / 2, cy = o.y + o.h / 2;
        var ang = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90;
        ang = e.shiftKey ? Math.round(ang / 15) * 15 : Math.round(ang);
        ang = ((ang % 360) + 360) % 360; if (ang > 180) ang -= 360;
        el.rot = ang;
      } else {
        resize(el, o, st.drag.hd, dx, dy, e.shiftKey, e.altKey);
      }
      st.drag.changed = true;
      draw(); updateGeomFields();
    });
    function end() {
      var d0 = st.drag;
      if (d0 && d0.changed) commit();
      st.drag = null;
      if (d0 && d0.mode === 'marquee') { buildProps(); buildLayers(); }
      draw();
    }
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('dblclick', function () {
      var se = selEl();
      if (se && se.type === 'text') { var ta = BF.$('#prop-text'); if (ta) { ta.focus(); ta.select(); } }
      if (se && se.type === 'image') pickImageFor(se);
    });
    c.addEventListener('wheel', function (e) {
      if (!e.ctrlKey) return;
      e.preventDefault(); setZoom(st.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: false });
  }
  function round2(v) { return Math.round(v * 100) / 100; }

  /* Gruppe skalieren (Eckgriffe der Auswahl). Standard: proportional, Umschalt: frei */
  function groupResize(d0, p, free) {
    var gb = d0.box, hd = d0.hd;
    var ax = hd.x < 0 ? gb.x + gb.w : gb.x, ay = hd.y < 0 ? gb.y + gb.h : gb.y;
    var sx = Math.max(0.05, Math.abs(p.x - ax) / Math.max(gb.w, 0.01));
    var sy = Math.max(0.05, Math.abs(p.y - ay) / Math.max(gb.h, 0.01));
    if (!free) { var s0 = Math.max(sx, sy); sx = sy = s0; }
    var ts = Math.sqrt(sx * sy);
    d0.origs.forEach(function (o) {
      var t = elements().find(function (x) { return x.id === o.id; });
      if (!t || o.locked) return;
      var cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      var ncx = ax + (cx - ax) * sx, ncy = ay + (cy - ay) * sy;
      t.w = round2(Math.max(0.3, o.w * sx));
      t.h = t.type === 'line' ? o.h : round2(Math.max(0.3, o.h * sy));
      t.x = round2(ncx - t.w / 2); t.y = round2(ncy - t.h / 2);
      if (t.type === 'text') t.size = Math.max(2, Math.round(o.size * ts * 10) / 10);
      if (t.type === 'barcode' && o.fontSize) t.fontSize = Math.max(3, Math.round(o.fontSize * ts * 10) / 10);
    });
  }

  function resize(el, o, hd, dx, dy, keepAspect, noSnap) {
    var a = (o.rot || 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    var ldx = dx * cos + dy * sin, ldy = -dx * sin + dy * cos;
    var w = o.w, h = o.h;
    if (hd.x) w = o.w + hd.x * ldx;
    if (hd.y) h = o.h + hd.y * ldy;
    if (keepAspect && hd.x && hd.y) {
      var ratio = o.w / o.h;
      if (Math.abs(w / o.w) > Math.abs(h / o.h)) h = w / ratio; else w = h * ratio;
    }
    if (S().snap && !noSnap && !o.rot) { if (hd.x) w = snapV(w); if (hd.y) h = snapV(h); }
    w = Math.max(0.5, w); h = Math.max(el.type === 'line' ? o.h : 0.5, h);
    if (el.type === 'line') h = o.h;
    // gegenüberliegenden Punkt festhalten
    var cx0 = o.x + o.w / 2, cy0 = o.y + o.h / 2;
    var axL = -hd.x * o.w / 2, ayL = -hd.y * o.h / 2;
    var ax = cx0 + axL * cos - ayL * sin, ay = cy0 + axL * sin + ayL * cos;
    var nxL = hd.x * w / 2, nyL = hd.y * h / 2;
    var ncx = ax + nxL * cos - nyL * sin, ncy = ay + nxL * sin + nyL * cos;
    el.w = round2(w); el.h = round2(h);
    el.x = round2(ncx - w / 2); el.y = round2(ncy - h / 2);
  }

  /* ---------- Tastatur ---------- */
  function onKey(e) {
    if (!isActive() || document.querySelector('.modal-back') || !e.key) return;
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    var ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); Ed.save(); return; }
    if (typing) return;
    var el = selEl();
    if (ctrl && e.key.toLowerCase() === 'a') { e.preventDefault(); setSel(elements().filter(function (x) { return !x.hidden; }).map(function (x) { return x.id; })); buildProps(); buildLayers(); draw(); return; }
    if (ctrl && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (ctrl && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
    if (ctrl && e.key.toLowerCase() === 'c' && st.ids.length) { st.clipboard = BF.clone(selList()); BF.toast(st.ids.length > 1 ? st.ids.length + ' Elemente kopiert' : 'Element kopiert'); return; }
    if (ctrl && e.key.toLowerCase() === 'v' && st.clipboard) { e.preventDefault(); paste(st.clipboard); return; }
    if (ctrl && e.key.toLowerCase() === 'd' && st.ids.length) { e.preventDefault(); duplicate(); return; }
    if (!st.ids.length) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); return; }
    if (e.key === 'Escape') { setSel([]); buildProps(); buildLayers(); draw(); return; }
    var step = e.shiftKey ? 5 : (S().snap ? (S().grid || 1) : 0.1);
    if (e.altKey) step = 0.1;
    var moved = true;
    if (e.key === 'ArrowLeft') moveSelBy(-step, 0);
    else if (e.key === 'ArrowRight') moveSelBy(step, 0);
    else if (e.key === 'ArrowUp') moveSelBy(0, -step);
    else if (e.key === 'ArrowDown') moveSelBy(0, step);
    else moved = false;
    if (moved) { e.preventDefault(); draw(); updateGeomFields(); commitSoon(); }
  }

  /* ---------- Elemente ---------- */
  function addElement(type) {
    var size = R.cardSize(st.tpl);
    var el;
    if (type === 'placeholder') {
      el = BF.Defaults.element('text', { name: 'Platzhalter', text: '{Vorname} {Nachname}', fit: 'shrink', w: 40, h: 5, size: 10, bold: true });
    } else el = BF.Defaults.element(type);
    if (type === 'text') { el.w = 30; el.h = 4.5; }
    el.x = round2((size.w - el.w) / 2); el.y = round2((size.h - el.h) / 2);
    el.name = uniqueName(el.name);
    elements().push(el);
    setSel([el.id]);
    commit(); buildProps(); buildLayers(); draw();
    if (type === 'image') pickImageFor(el);
    if (type === 'text' || type === 'placeholder') setTimeout(function () { var ta = BF.$('#prop-text'); if (ta) { ta.focus(); ta.select(); } }, 50);
  }
  function uniqueName(n) {
    var names = elements().map(function (e) { return e.name; });
    if (names.indexOf(n) < 0) return n;
    var i = 2; while (names.indexOf(n + ' ' + i) >= 0) i++;
    return n + ' ' + i;
  }
  function addImageFromFile(f) {
    BF.readFileDataURL(f).then(function (d) { return BF.downscaleDataURL(d, 1600, /png|gif|svg/.test(f.type) ? 'image/png' : 'image/jpeg', 0.92); }).then(function (src) {
      return BF.loadImage(src).then(function (img) {
        var el = BF.Defaults.element('image', { name: uniqueName(f.name.replace(/\.[^.]+$/, '') || 'Bild'), src: src });
        var ratio = img.naturalWidth / img.naturalHeight;
        el.w = 30; el.h = round2(30 / ratio);
        elements().push(el); setSel([el.id]);
        commit(); buildProps(); buildLayers(); draw();
      });
    });
  }
  function pickImageFor(el) {
    BF.pickFile('image/*').then(function (files) {
      if (!files.length) return;
      var f = files[0];
      return BF.readFileDataURL(f).then(function (d) {
        if (/svg/.test(f.type)) return d;
        return BF.downscaleDataURL(d, 1600, /png|gif/.test(f.type) ? 'image/png' : 'image/jpeg', 0.92);
      }).then(function (src) {
        el.src = src; el.logo = '';
        R.getImg(src);
        commit(); buildProps(); draw();
      });
    });
  }
  function paste(src) {
    var arr = Array.isArray(src) ? src : [src];
    var ids = arr.map(function (s0) {
      var el = BF.clone(s0); el.id = BF.uid('el'); el.x = round2(el.x + 2); el.y = round2(el.y + 2); el.name = uniqueName(el.name);
      elements().push(el); return el.id;
    });
    setSel(ids); commit(); buildProps(); buildLayers(); draw();
  }
  function duplicate() { var l = selList(); if (l.length) paste(l); }
  function removeSel() {
    if (!st.ids.length) return;
    var ids = st.ids.slice();
    side().elements = elements().filter(function (e) { return ids.indexOf(e.id) < 0; });
    setSel([]); commit(); buildProps(); buildLayers(); draw();
  }
  function moveSelBy(dx, dy) {
    selList().forEach(function (el) { if (!el.locked) { el.x = round2(el.x + dx); el.y = round2(el.y + dy); } });
  }
  function moveLayer(el, dir) {
    var list = elements(), i = list.indexOf(el);
    var j = dir === 'top' ? list.length - 1 : dir === 'bottom' ? 0 : i + dir;
    if (j < 0 || j >= list.length || j === i) return;
    list.splice(i, 1); list.splice(j, 0, el);
    commit(); buildLayers(); draw();
  }

  /* ---------- Ebenenliste ---------- */
  var TYPE_ICON = { text: 'T', image: '🖼', rect: '▭', ellipse: '◯', line: '―', photo: '👤', barcode: '▥', qr: '▦' };
  function buildLayers() {
    if (!els.layers) return;
    var ul = els.layers; ul.innerHTML = '';
    var list = elements().slice().reverse();
    if (!list.length) ul.appendChild(BF.h('li', { class: 'muted', text: 'Noch keine Elemente' }));
    list.forEach(function (el) {
      var li = BF.h('li', { class: (isSel(el.id) ? 'sel ' : '') + (el.hidden ? 'hid' : '') });
      li.appendChild(BF.h('span', { text: TYPE_ICON[el.type] || '?', style: 'width:18px;text-align:center' }));
      li.appendChild(BF.h('span', { class: 'nm', text: el.name || el.type, title: el.type === 'text' ? el.text : '' }));
      li.appendChild(BF.h('button', { class: 'icon-btn', title: el.hidden ? 'Einblenden' : 'Ausblenden', text: el.hidden ? '◌' : '👁', onclick: function (e) { e.stopPropagation(); el.hidden = !el.hidden; commit(); buildLayers(); draw(); } }));
      li.appendChild(BF.h('button', { class: 'icon-btn', title: el.locked ? 'Entsperren' : 'Sperren', text: el.locked ? '🔒' : '🔓', onclick: function (e) { e.stopPropagation(); el.locked = !el.locked; commit(); buildLayers(); buildProps(); draw(); } }));
      li.appendChild(BF.h('button', { class: 'icon-btn', title: 'Nach vorne', text: '▲', onclick: function (e) { e.stopPropagation(); moveLayer(el, 1); } }));
      li.appendChild(BF.h('button', { class: 'icon-btn', title: 'Nach hinten', text: '▼', onclick: function (e) { e.stopPropagation(); moveLayer(el, -1); } }));
      li.onclick = function (ev) {
        if (ev.ctrlKey || ev.metaKey) {
          setSel(isSel(el.id) ? st.ids.filter(function (x) { return x !== el.id; }) : st.ids.concat([el.id]));
          st.anchor = el.id;
        } else if (ev.shiftKey && st.anchor) {
          var ids = list.map(function (x) { return x.id; }), a = ids.indexOf(st.anchor), b = ids.indexOf(el.id);
          if (a < 0) a = b;
          setSel(ids.slice(Math.min(a, b), Math.max(a, b) + 1));
        } else { setSel([el.id]); st.anchor = el.id; }
        buildProps(); buildLayers(); draw();
      };
      ul.appendChild(li);
    });
  }

  /* ---------- Eigenschaften ---------- */
  function num(val, onChange, step, min) {
    var i = BF.h('input', { type: 'number', step: step || '0.1', value: val == null ? '' : val });
    if (min != null) i.min = min;
    i.addEventListener('input', function () { if (i.value === '') return; var v = parseFloat(String(i.value).replace(',', '.')); if (!isNaN(v)) onChange(v); });
    return i;
  }
  function colorField(value, onChange, opts) {
    opts = opts || {};
    var mode = value === 'dept' ? 'dept' : value === 'none' || !value ? (opts.allowNone ? 'none' : 'custom') : 'custom';
    var sel = BF.select([{ value: 'custom', label: 'Eigene Farbe' }, { value: 'dept', label: 'Abteilungsfarbe' }].concat(opts.allowNone ? [{ value: 'none', label: 'Keine' }] : []), mode);
    var col = BF.h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : (opts.def || '#000000') });
    function upd() { col.style.visibility = sel.value === 'custom' ? 'visible' : 'hidden'; }
    sel.onchange = function () { upd(); onChange(sel.value === 'custom' ? col.value : sel.value); };
    col.oninput = function () { onChange(col.value); };
    upd();
    return BF.h('div', { class: 'color-field' }, [col, sel]);
  }
  function chk(label, val, onChange) {
    var i = BF.h('input', { type: 'checkbox' }); i.checked = !!val;
    i.onchange = function () { onChange(i.checked); };
    return BF.h('label', { class: 'chk', style: 'margin:0 10px 8px 0' }, [i, label]);
  }
  function setProp(el, key, v, rebuild) {
    el[key] = v; draw(); commitSoon();
    if (rebuild) buildProps();
  }

  var geomInputs = null;
  function updateGeomFields() {
    if (multi() && geomInputs && geomInputs.group) { var gb = groupBox(selList()); geomInputs.gx.value = round2(gb.x); geomInputs.gy.value = round2(gb.y); return; }
    var el = selEl(); if (!el || !geomInputs || geomInputs.group) return;
    ['x', 'y', 'w', 'h', 'rot'].forEach(function (k) {
      if (geomInputs[k] && document.activeElement !== geomInputs[k]) geomInputs[k].value = round2(el[k] || 0);
    });
  }

  function buildProps() {
    var P = els.right; P.innerHTML = ''; geomInputs = null;
    if (!st.tpl) return;
    var el = selEl();
    if (multi()) { buildMultiProps(P); return; }
    if (!el) { buildCardProps(P); return; }

    var title = BF.h('div', { class: 'props-title' }, [
      BF.h('h3', { text: (TYPE_ICON[el.type] || '') + ' ' + typeLabel(el.type) }),
      BF.h('button', { class: 'icon-btn', title: 'Duplizieren (Strg+D)', text: '⧉', onclick: duplicate }),
      BF.h('button', { class: 'icon-btn', title: 'Löschen (Entf)', text: '🗑', onclick: removeSel })
    ]);
    P.appendChild(title);
    var nameI = BF.h('input', { type: 'text', value: el.name || '' });
    nameI.oninput = function () { el.name = nameI.value; commitSoon(); };
    P.appendChild(BF.field('Bezeichnung (nur intern)', nameI));

    if (el.type === 'text') textProps(P, el);
    if (el.type === 'image') imageProps(P, el);
    if (el.type === 'photo') photoProps(P, el);
    if (el.type === 'rect' || el.type === 'ellipse') shapeProps(P, el);
    if (el.type === 'line') lineProps(P, el);
    if (el.type === 'barcode') barcodeProps(P, el);
    if (el.type === 'qr') qrProps(P, el);

    P.appendChild(BF.h('h4', { text: 'Position & Größe (mm)' }));
    geomInputs = {
      x: num(el.x, function (v) { setProp(el, 'x', v); }),
      y: num(el.y, function (v) { setProp(el, 'y', v); }),
      w: num(el.w, function (v) { setProp(el, 'w', Math.max(0.3, v)); }, '0.1', '0.3'),
      h: num(el.h, function (v) { setProp(el, 'h', Math.max(0.1, v)); }, '0.1', '0.1'),
      rot: num(el.rot || 0, function (v) { setProp(el, 'rot', v); }, '1')
    };
    if (el.type === 'line') geomInputs.h.disabled = true;
    P.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('X', geomInputs.x), BF.field('Y', geomInputs.y), BF.field('Breite', geomInputs.w), BF.field('Höhe', geomInputs.h)]));
    var op = BF.h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: el.opacity == null ? 1 : el.opacity });
    op.oninput = function () { setProp(el, 'opacity', +op.value); };
    P.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('Drehung (°)', geomInputs.rot), BF.field('Deckkraft', op)]));
    P.appendChild(BF.h('div', { class: 'field' }, [BF.h('span', { text: 'Auf der Karte ausrichten' }), alignButtons(el)]));
    P.appendChild(BF.h('div', {}, [
      chk('Gesperrt', el.locked, function (v) { el.locked = v; commit(); buildLayers(); draw(); }),
      chk('Ausgeblendet', el.hidden, function (v) { el.hidden = v; commit(); buildLayers(); draw(); })
    ]));
    P.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap;margin-top:6px' }, [
      BF.h('button', { class: 'btn small', text: 'Ganz nach vorne', onclick: function () { moveLayer(el, 'top'); } }),
      BF.h('button', { class: 'btn small', text: 'Ganz nach hinten', onclick: function () { moveLayer(el, 'bottom'); } })
    ]));
  }

  function alignButtons(el) {
    var size = R.cardSize(st.tpl);
    function a(label, title, fn) { return BF.h('button', { class: 'btn small', title: title, text: label, onclick: function () { fn(); el.x = round2(el.x); el.y = round2(el.y); draw(); updateGeomFields(); commit(); } }); }
    return BF.h('div', { class: 'row', style: 'flex-wrap:wrap;gap:4px' }, [
      a('⇤', 'Links', function () { el.x = 0; }),
      a('↔', 'Horizontal zentrieren', function () { el.x = (size.w - el.w) / 2; }),
      a('⇥', 'Rechts', function () { el.x = size.w - el.w; }),
      a('⤒', 'Oben', function () { el.y = 0; }),
      a('↕', 'Vertikal zentrieren', function () { el.y = (size.h - el.h) / 2; }),
      a('⤓', 'Unten', function () { el.y = size.h - el.h; }),
      a('⛶', 'Ganze Karte füllen', function () { el.x = 0; el.y = 0; el.w = size.w; el.h = el.type === 'line' ? el.h : size.h; el.rot = 0; })
    ]);
  }

  function typeLabel(t) {
    return { text: 'Text', image: 'Bild', rect: 'Rechteck', ellipse: 'Kreis/Ellipse', line: 'Linie', photo: 'Mitarbeiterfoto', barcode: 'Barcode', qr: 'QR-Code' }[t] || t;
  }

  function insertAtCursor(ta, txt) {
    // Position 0 ist gültig (vorher landete der Platzhalter dann am Ende)
    var s = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length;
    var e = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : s;
    ta.value = ta.value.slice(0, s) + txt + ta.value.slice(e);
    ta.selectionStart = ta.selectionEnd = s + txt.length;
    ta.dispatchEvent(new Event('input'));
    ta.focus();
  }

  function textProps(P, el) {
    var ta = BF.h('textarea', { id: 'prop-text', rows: '3' });
    ta.value = el.text || '';
    ta.oninput = function () {
      var hadDate = /\{Datum\}/.test(el.text || '');
      el.text = ta.value; draw(); commitSoon();
      if (hadDate !== /\{Datum\}/.test(el.text)) { dateBox.classList.toggle('hidden', !/\{Datum\}/.test(el.text)); }
    };
    P.appendChild(BF.field('Text (Platzhalter in geschweiften Klammern)', ta));
    var ph = BF.h('div', { class: 'ph-list' });
    R.PLACEHOLDERS.forEach(function (p) {
      ph.appendChild(BF.h('button', { text: '{' + p.key + '}', title: p.label, onclick: function () { insertAtCursor(ta, '{' + p.key + '}'); } }));
    });
    P.appendChild(BF.h('details', {}, [BF.h('summary', { text: 'Platzhalter einfügen', style: 'cursor:pointer;font-size:13px;color:var(--accent);margin-bottom:4px' }), ph]));

    var dateSrc = BF.select([{ value: 'entry', label: 'Eintrittsdatum' }, { value: 'issue', label: 'Ausstellungsdatum (Druckdatum)' }, { value: 'valid', label: 'Gültig bis' }], el.dateSource || 'entry');
    dateSrc.onchange = function () { setProp(el, 'dateSource', dateSrc.value); };
    var dateBox = BF.h('div', { class: (/\{Datum\}/.test(el.text || '') ? '' : 'hidden') }, [BF.field('{Datum} zeigt', dateSrc)]);
    P.appendChild(dateBox);
    {
      var df = BF.select([{ value: 'TT.MM.JJJJ', label: 'TT.MM.JJJJ (01.02.2024)' }, { value: 'TT.MM.JJ', label: 'TT.MM.JJ (01.02.24)' }, { value: 'MM/JJJJ', label: 'MM/JJJJ (02/2024)' }, { value: 'MM.JJJJ', label: 'MM.JJJJ (02.2024)' }, { value: 'JJJJ', label: 'JJJJ (2024)' }], el.dateFormat || 'TT.MM.JJJJ');
      df.onchange = function () { setProp(el, 'dateFormat', df.value); };
      P.appendChild(BF.field('Datumsformat', df));
    }

    P.appendChild(BF.h('h4', { text: 'Schrift' }));
    var fonts = BF.Defaults.FONTS.slice();
    if (fonts.indexOf(el.font) < 0 && el.font) fonts.unshift(el.font);
    var fs = BF.select(fonts.map(function (f) { return { value: f, label: f }; }), el.font || 'Arial');
    fs.onchange = function () { setProp(el, 'font', fs.value); };
    var size = num(el.size, function (v) { setProp(el, 'size', Math.max(2, v)); }, '0.5', '2');
    P.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('Schriftart', fs), BF.field('Größe (pt)', size)]));
    P.appendChild(BF.field('Farbe', colorField(el.color, function (v) { setProp(el, 'color', v); })));
    function tog(label, key, title) {
      var b = BF.h('button', { class: 'btn small' + (el[key] ? ' active' : ''), html: label, title: title });
      b.onclick = function () { el[key] = !el[key]; b.classList.toggle('active', el[key]); draw(); commit(); };
      return b;
    }
    function alignBtn(label, val, key, title) {
      var b = BF.h('button', { class: 'btn small' + ((el[key] || (key === 'align' ? 'left' : 'top')) === val ? ' active' : ''), html: label, title: title });
      b.onclick = function () { el[key] = val; draw(); commit(); buildProps(); };
      return b;
    }
    P.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap;gap:6px;margin-bottom:10px' }, [
      BF.h('div', { class: 'btn-group' }, [tog('<b>F</b>', 'bold', 'Fett'), tog('<i>K</i>', 'italic', 'Kursiv'), tog('<u>U</u>', 'underline', 'Unterstrichen')]),
      BF.h('div', { class: 'btn-group' }, [alignBtn('⯇≡', 'left', 'align', 'Linksbündig'), alignBtn('≡', 'center', 'align', 'Zentriert'), alignBtn('≡⯈', 'right', 'align', 'Rechtsbündig')]),
      BF.h('div', { class: 'btn-group' }, [alignBtn('⤒', 'top', 'valign', 'Oben'), alignBtn('↕', 'middle', 'valign', 'Mitte'), alignBtn('⤓', 'bottom', 'valign', 'Unten')])
    ]));
    var lh = num(el.lineHeight || 1.15, function (v) { setProp(el, 'lineHeight', Math.max(0.6, v)); }, '0.05', '0.6');
    var fit = BF.select([{ value: 'none', label: 'Nein' }, { value: 'shrink', label: 'Ja, verkleinern bis passt' }], el.fit || 'none');
    fit.onchange = function () { setProp(el, 'fit', fit.value); };
    P.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('Zeilenabstand', lh), BF.field('Lange Texte anpassen', fit)]));
    P.appendChild(BF.h('div', {}, [
      chk('Automatischer Zeilenumbruch', el.wrap, function (v) { setProp(el, 'wrap', v); }),
      chk('GROSSBUCHSTABEN', el.upper, function (v) { setProp(el, 'upper', v); })
    ]));
  }

  function imageProps(P, el) {
    var logoOn = el.logo === 'company';
    P.appendChild(chk('Firmenlogo verwenden', logoOn, function (v) { el.logo = v ? 'company' : ''; draw(); commit(); buildProps(); }));
    if (logoOn) {
      var co = BF.Companies.resolve(st.tpl, previewEmp());
      P.appendChild(BF.h('div', { class: 'notice', text: 'Hier erscheint beim Drucken das Logo der zuständigen Firma (Vorlage → Person → Abteilung → Standard). Logos hinterlegst du unter Einstellungen → Firmen.' + (co && co.id !== '_sample' && !co.logo ? ' Für „' + co.name + '“ ist noch kein Logo hinterlegt.' : '') }));
      if (!BF.Companies.all().length) P.appendChild(BF.h('button', { class: 'btn small', style: 'margin-bottom:10px', text: 'Firma anlegen…', onclick: function () { BF.Companies.edit(null).then(function () { draw(); buildProps(); }); } }));
      var fit0 = BF.select([{ value: 'contain', label: 'Einpassen (ganzes Bild)' }, { value: 'cover', label: 'Füllen (beschneiden)' }, { value: 'stretch', label: 'Strecken' }], el.fit || 'contain');
      fit0.onchange = function () { setProp(el, 'fit', fit0.value); };
      P.appendChild(BF.field('Darstellung', fit0));
      return;
    }
    if (el.src) P.appendChild(BF.h('img', { src: el.src, style: 'max-width:100%;max-height:90px;display:block;margin:0 auto 8px;background:var(--panel-2);border-radius:4px' }));
    else P.appendChild(BF.h('div', { class: 'notice warn', text: 'Noch kein Bild. Dieses Feld ist ein Platzhalter – es wird nicht gedruckt, solange es leer ist.' }));
    P.appendChild(BF.h('div', { class: 'row', style: 'margin-bottom:10px' }, [
      BF.h('button', { class: 'btn small primary', text: el.src ? 'Bild ersetzen…' : 'Bild wählen…', onclick: function () { pickImageFor(el); } }),
      el.src ? BF.h('button', { class: 'btn small', text: 'Originalgröße-Verhältnis', title: 'Höhe an das Seitenverhältnis des Bildes anpassen', onclick: function () {
        var img = R.getImg(el.src); if (!img) return;
        el.h = round2(el.w * img.naturalHeight / img.naturalWidth); draw(); updateGeomFields(); commit();
      } }) : null,
      el.src ? BF.h('button', { class: 'btn small danger', text: 'Entfernen', onclick: function () { el.src = ''; commit(); buildProps(); draw(); } }) : null
    ]));
    var fit = BF.select([{ value: 'contain', label: 'Einpassen (ganzes Bild)' }, { value: 'cover', label: 'Füllen (beschneiden)' }, { value: 'stretch', label: 'Strecken' }], el.fit || 'contain');
    fit.onchange = function () { setProp(el, 'fit', fit.value); };
    var lbl = BF.h('input', { type: 'text', value: el.label || '' });
    lbl.oninput = function () { setProp(el, 'label', lbl.value); };
    P.appendChild(BF.field('Darstellung', fit));
    P.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('Eckenradius (mm)', num(el.radius || 0, function (v) { setProp(el, 'radius', Math.max(0, v)); }, '0.5', '0')), BF.field('Platzhalter-Beschriftung', lbl)]));
  }

  function photoProps(P, el) {
    P.appendChild(BF.h('div', { class: 'notice', text: 'Beim Drucken wird hier automatisch das Foto des Mitarbeiters eingesetzt.' }));
    var shape = BF.select([{ value: 'rect', label: 'Eckig' }, { value: 'rounded', label: 'Abgerundet' }, { value: 'round', label: 'Rund / Oval' }], el.shape || 'rect');
    shape.onchange = function () { setProp(el, 'shape', shape.value, true); };
    P.appendChild(BF.field('Form', shape));
    if (el.shape === 'rounded') P.appendChild(BF.field('Eckenradius (mm)', num(el.radius || 2, function (v) { setProp(el, 'radius', Math.max(0, v)); }, '0.5', '0')));
    P.appendChild(BF.h('h4', { text: 'Rahmen' }));
    P.appendChild(BF.h('div', { class: 'grid2' }, [
      BF.field('Farbe', colorField(el.borderColor, function (v) { setProp(el, 'borderColor', v); }, { allowNone: true })),
      BF.field('Stärke (mm)', num(el.borderWidth || 0, function (v) { setProp(el, 'borderWidth', Math.max(0, v)); }, '0.1', '0'))
    ]));
    P.appendChild(BF.h('button', { class: 'btn small', text: 'Seitenverhältnis 3:4 herstellen', onclick: function () { el.h = round2(el.w * 4 / 3); draw(); updateGeomFields(); commit(); } }));
  }

  function shapeProps(P, el) {
    P.appendChild(BF.field('Füllung', colorField(el.fill, function (v) { setProp(el, 'fill', v); }, { allowNone: true, def: '#1f6fb2' })));
    P.appendChild(BF.h('div', { class: 'grid2' }, [
      BF.field('Rahmenfarbe', colorField(el.stroke, function (v) { setProp(el, 'stroke', v); }, { allowNone: true })),
      BF.field('Rahmenstärke (mm)', num(el.strokeWidth || 0, function (v) { setProp(el, 'strokeWidth', Math.max(0, v)); }, '0.1', '0'))
    ]));
    if (el.type === 'rect') P.appendChild(BF.field('Eckenradius (mm)', num(el.radius || 0, function (v) { setProp(el, 'radius', Math.max(0, v)); }, '0.5', '0')));
  }

  function lineProps(P, el) {
    P.appendChild(BF.field('Farbe', colorField(el.color, function (v) { setProp(el, 'color', v); })));
    P.appendChild(BF.field('Stärke (mm)', num(el.strokeWidth || 0.3, function (v) {
      v = Math.max(0.05, v); var cy = el.y + el.h / 2; el.strokeWidth = v; el.h = v; el.y = round2(cy - v / 2); draw(); updateGeomFields(); commitSoon();
    }, '0.05', '0.05')));
    P.appendChild(chk('Gestrichelt', el.dash, function (v) { setProp(el, 'dash', v); }));
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Für senkrechte oder schräge Linien die Drehung verwenden (z. B. 90°).' }));
  }

  function valueField(P, el) {
    var v = BF.h('input', { type: 'text' });
    v.value = el.value || ''; // per Eigenschaft gesetzt: Schreibmarke steht am Ende (für „Platzhalter einfügen“)
    v.oninput = function () { setProp(el, 'value', v.value); };
    P.appendChild(BF.field('Inhalt (Platzhalter erlaubt)', v, 'Standard: {Mitarbeiternummer}'));
    var ph = BF.h('div', { class: 'ph-list' });
    ['Mitarbeiternummer', 'Name', 'Abteilung', 'GueltigBis', 'Zugangsdaten', 'Login', 'Passwort'].forEach(function (k) {
      ph.appendChild(BF.h('button', { text: '{' + k + '}', onclick: function () { insertAtCursor(v, '{' + k + '}'); } }));
    });
    P.appendChild(ph);
  }

  function barcodeProps(P, el) {
    valueField(P, el);
    var f = BF.select([
      { value: 'CODE128', label: 'Code 128 (empfohlen, alphanumerisch)' }, { value: 'CODE39', label: 'Code 39 (Großbuchstaben/Ziffern)' },
      { value: 'EAN13', label: 'EAN-13 (12–13 Ziffern)' }, { value: 'ITF', label: 'ITF (gerade Anzahl Ziffern)' }, { value: 'codabar', label: 'Codabar' }
    ], el.format || 'CODE128');
    f.onchange = function () { setProp(el, 'format', f.value); };
    P.appendChild(BF.field('Format', f));
    P.appendChild(chk('Klartext unter dem Barcode', el.showText, function (v) { setProp(el, 'showText', v); }));
    P.appendChild(BF.h('div', { class: 'grid2' }, [
      BF.field('Schriftgröße (pt)', num(el.fontSize || 6, function (v) { setProp(el, 'fontSize', Math.max(3, v)); }, '0.5', '3')),
      BF.field('Farbe', colorField(el.color, function (v) { setProp(el, 'color', v); }))
    ]));
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Tipp: Für zuverlässiges Scannen mindestens 30 mm breit und 8 mm hoch, dunkel auf hellem Grund.' }));
  }

  function qrProps(P, el) {
    valueField(P, el);
    var e = BF.select([{ value: 'L', label: 'L (7 %)' }, { value: 'M', label: 'M (15 %)' }, { value: 'Q', label: 'Q (25 %)' }, { value: 'H', label: 'H (30 %)' }], el.ecl || 'M');
    e.onchange = function () { setProp(el, 'ecl', e.value); };
    P.appendChild(BF.field('Fehlerkorrektur', e));
    P.appendChild(BF.h('div', { class: 'grid2' }, [
      BF.field('Farbe', colorField(el.color, function (v) { setProp(el, 'color', v); })),
      BF.field('Hintergrund', colorField(el.bg, function (v) { setProp(el, 'bg', v); }, { allowNone: true, def: '#ffffff' }))
    ]));
  }

  function buildMultiProps(P) {
    var list = selList();
    var size = R.cardSize(st.tpl);
    P.appendChild(BF.h('div', { class: 'props-title' }, [
      BF.h('h3', { text: '▣ ' + list.length + ' Elemente ausgewählt' }),
      BF.h('button', { class: 'icon-btn', title: 'Duplizieren (Strg+D)', text: '⧉', onclick: duplicate }),
      BF.h('button', { class: 'icon-btn', title: 'Löschen (Entf)', text: '🗑', onclick: removeSel })
    ]));
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Gemeinsam verschieben: ein ausgewähltes Element ziehen oder Pfeiltasten. Gemeinsam skalieren: Eckgriffe des gestrichelten Rahmens (Umschalt = frei). Strg/Umschalt-Klick fügt Elemente hinzu oder entfernt sie.' }));
    function applyAll(fn) { list.forEach(function (el) { if (!el.locked) fn(el); }); draw(); updateGeomFields(); commit(); }
    function btn(label, title, fn) { return BF.h('button', { class: 'btn small', title: title, text: label, onclick: fn }); }
    function alignTo(box, mode) {
      applyAll(function (el) {
        var b = aabb(el);
        if (mode === 'l') el.x = round2(el.x + box.x - b.x);
        if (mode === 'r') el.x = round2(el.x + (box.x + box.w) - (b.x + b.w));
        if (mode === 'hc') el.x = round2(el.x + (box.x + box.w / 2) - (b.x + b.w / 2));
        if (mode === 't') el.y = round2(el.y + box.y - b.y);
        if (mode === 'b') el.y = round2(el.y + (box.y + box.h) - (b.y + b.h));
        if (mode === 'vc') el.y = round2(el.y + (box.y + box.h / 2) - (b.y + b.h / 2));
      });
    }
    P.appendChild(BF.h('h4', { text: 'Aneinander ausrichten' }));
    P.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap;gap:4px' }, [
      btn('⇤', 'Linke Kanten bündig', function () { alignTo(groupBox(list), 'l'); }),
      btn('↔', 'Horizontal mittig zueinander', function () { alignTo(groupBox(list), 'hc'); }),
      btn('⇥', 'Rechte Kanten bündig', function () { alignTo(groupBox(list), 'r'); }),
      btn('⤒', 'Oberkanten bündig', function () { alignTo(groupBox(list), 't'); }),
      btn('↕', 'Vertikal mittig zueinander', function () { alignTo(groupBox(list), 'vc'); }),
      btn('⤓', 'Unterkanten bündig', function () { alignTo(groupBox(list), 'b'); })
    ]));
    function distribute(axis) {
      var movable = list.filter(function (el) { return !el.locked; });
      if (movable.length < 3) { BF.toast('Zum Verteilen mindestens 3 Elemente auswählen', 'warn'); return; }
      var k = axis === 'x' ? 'x' : 'y', dim = axis === 'x' ? 'w' : 'h';
      var items = movable.map(function (el) { return { el: el, b: aabb(el) }; }).sort(function (a, b) { return a.b[k] - b.b[k]; });
      var first = items[0].b, last = items[items.length - 1].b;
      var total = items.reduce(function (s0, it) { return s0 + it.b[dim]; }, 0);
      var gap = ((last[k] + last[dim]) - first[k] - total) / (items.length - 1);
      var pos = first[k];
      items.forEach(function (it) { it.el[k] = round2(it.el[k] + pos - it.b[k]); pos += it.b[dim] + gap; });
      draw(); updateGeomFields(); commit();
    }
    P.appendChild(BF.h('h4', { text: 'Verteilen & auf Karte' }));
    P.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap;gap:4px' }, [
      btn('⟷ gleichmäßig', 'Horizontal gleichmäßig verteilen (ab 3 Elementen)', function () { distribute('x'); }),
      btn('↕ gleichmäßig', 'Vertikal gleichmäßig verteilen (ab 3 Elementen)', function () { distribute('y'); }),
      btn('Auf Karte zentrieren ↔', 'Auswahl als Ganzes horizontal auf der Karte zentrieren', function () { var gb = groupBox(list); moveSelBy((size.w - gb.w) / 2 - gb.x, 0); draw(); updateGeomFields(); commit(); }),
      btn('Auf Karte zentrieren ↕', 'Auswahl als Ganzes vertikal auf der Karte zentrieren', function () { var gb = groupBox(list); moveSelBy(0, (size.h - gb.h) / 2 - gb.y); draw(); updateGeomFields(); commit(); })
    ]));
    P.appendChild(BF.h('h4', { text: 'Position der Auswahl (mm)' }));
    var gb0 = groupBox(list);
    var gx = num(round2(gb0.x), function (v) { var gb = groupBox(selList()); moveSelBy(v - gb.x, 0); draw(); commitSoon(); });
    var gy = num(round2(gb0.y), function (v) { var gb = groupBox(selList()); moveSelBy(0, v - gb.y); draw(); commitSoon(); });
    geomInputs = { group: true, gx: gx, gy: gy };
    P.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('X (links)', gx), BF.field('Y (oben)', gy)]));
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:-4px', text: 'Größe der Auswahl: ' + round2(gb0.w) + ' × ' + round2(gb0.h) + ' mm' }));

    var texts = list.filter(function (el) { return el.type === 'text'; });
    if (texts.length) {
      P.appendChild(BF.h('h4', { text: 'Text gemeinsam (' + texts.length + ' Textfeld' + (texts.length > 1 ? 'er' : '') + ')' }));
      var fonts = BF.Defaults.FONTS.slice();
      var fs = BF.select([{ value: '', label: '— unverändert —' }].concat(fonts.map(function (f) { return { value: f, label: f }; })), '');
      fs.onchange = function () { if (fs.value) { texts.forEach(function (t) { t.font = fs.value; }); draw(); commit(); } };
      var same = texts.every(function (t) { return t.size === texts[0].size; });
      var sz = num(same ? texts[0].size : '', function (v) { texts.forEach(function (t) { t.size = Math.max(2, v); }); draw(); commitSoon(); }, '0.5', '2');
      if (!same) sz.placeholder = 'gemischt';
      P.appendChild(BF.h('div', { class: 'grid2' }, [BF.field('Schriftart', fs), BF.field('Größe (pt)', sz)]));
      P.appendChild(BF.field('Farbe', colorField(texts[0].color, function (v) { texts.forEach(function (t) { t.color = v; }); draw(); commitSoon(); })));
      P.appendChild(BF.h('div', { class: 'row', style: 'gap:4px;margin-bottom:8px' }, [
        btn('Fett an', '', function () { texts.forEach(function (t) { t.bold = true; }); draw(); commit(); }),
        btn('Fett aus', '', function () { texts.forEach(function (t) { t.bold = false; }); draw(); commit(); }),
        btn('⯇≡', 'Linksbündig', function () { texts.forEach(function (t) { t.align = 'left'; }); draw(); commit(); }),
        btn('≡', 'Zentriert', function () { texts.forEach(function (t) { t.align = 'center'; }); draw(); commit(); }),
        btn('≡⯈', 'Rechtsbündig', function () { texts.forEach(function (t) { t.align = 'right'; }); draw(); commit(); })
      ]));
    }
    P.appendChild(BF.h('h4', { text: 'Alle ausgewählten' }));
    P.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap;gap:4px' }, [
      btn('🔒 Sperren', '', function () { list.forEach(function (el) { el.locked = true; }); commit(); buildLayers(); draw(); }),
      btn('🔓 Entsperren', '', function () { list.forEach(function (el) { el.locked = false; }); commit(); buildLayers(); draw(); }),
      btn('Ausblenden', '', function () { list.forEach(function (el) { el.hidden = true; }); commit(); buildLayers(); draw(); }),
      btn('Einblenden', '', function () { list.forEach(function (el) { el.hidden = false; }); commit(); buildLayers(); draw(); }),
      btn('Nach vorne', 'Ganz nach vorne', function () { var l = elements(); var rest = l.filter(function (x) { return !isSel(x.id); }); side().elements = rest.concat(l.filter(function (x) { return isSel(x.id); })); commit(); buildLayers(); draw(); }),
      btn('Nach hinten', 'Ganz nach hinten', function () { var l = elements(); side().elements = l.filter(function (x) { return isSel(x.id); }).concat(l.filter(function (x) { return !isSel(x.id); })); commit(); buildLayers(); draw(); })
    ]));
  }

  function buildCardProps(P) {
    var t = st.tpl;
    function companyField() {
      var sel = BF.Companies.select(t.companyId, 'Automatisch');
      sel.onchange = function () { t.companyId = sel.value; draw(); commit(); };
      var hint = BF.Companies.all().length ? 'Automatisch = Firma der Person, sonst der Abteilung, sonst die Standardfirma. Gilt für {Firmenname}, {Firmenanschrift} usw. und das Firmenlogo.' : 'Noch keine Firma angelegt (Einstellungen → Firmen). Bis dahin zeigt die Vorschau eine Beispielfirma.';
      return BF.field('Firma auf dem Ausweis', sel, hint);
    }
    P.appendChild(BF.h('div', { class: 'props-title' }, [BF.h('h3', { text: '🪪 Karte / Vorlage' })]));
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Kein Element ausgewählt. Klicken Sie auf ein Element, um es zu bearbeiten.' }));
    var name = BF.h('input', { type: 'text', value: t.name });
    name.oninput = function () { t.name = name.value; commitSoon(); };
    P.appendChild(BF.field('Name der Vorlage', name));
    var catList = BF.h('datalist', { id: 'cat-dl' });
    BF.allCategories().forEach(function (c) { catList.appendChild(BF.h('option', { value: c })); });
    var cat = BF.h('input', { type: 'text', value: t.category || '', list: 'cat-dl' });
    cat.oninput = function () { t.category = cat.value; commitSoon(); };
    P.appendChild(BF.field('Kategorie', cat)); P.appendChild(catList);
    var desc = BF.h('textarea', { rows: '2' }); desc.value = t.description || '';
    desc.oninput = function () { t.description = desc.value; commitSoon(); };
    P.appendChild(BF.field('Beschreibung', desc));
    var ori = BF.select([{ value: 'landscape', label: 'Querformat (85,6 × 54 mm)' }, { value: 'portrait', label: 'Hochformat (54 × 85,6 mm)' }], t.orientation || 'landscape');
    ori.onchange = function () { t.orientation = ori.value; commit(); fitZoom(); };
    P.appendChild(BF.field('Format', ori));
    P.appendChild(companyField());
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:-4px', text: 'Version ' + (t.version || 1) + ' · geändert ' + BF.formatDateTime(t.modified) }));

    P.appendChild(BF.h('h4', { text: 'Verwendung' }));
    P.appendChild(chk('Personalisiert (Ausweis für eine bestimmte Person)', t.personalized !== false, function (v) { t.personalized = v; commit(); buildProps(); }));
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:-4px', text: t.personalized !== false
      ? 'Beim Drucken wird ein Mitarbeiter oder Dienstleister ausgewählt.'
      : 'Nicht personalisiert, z. B. Besucherausweis: Beim Drucken gibt man eine Anzahl an, ohne Personenauswahl. Mit dem Platzhalter {Besuchernummer} bekommt jede Karte eine fortlaufende Nummer (auch als Barcode/QR-Code nutzbar).' }));

    P.appendChild(BF.h('h4', { text: 'Rückseite' }));
    P.appendChild(chk('Rückseite verwenden (beidseitiger Druck)', t.back.enabled, function (v) { t.back.enabled = v; commit(); syncToolbar(); }));

    var sd = side();
    P.appendChild(BF.h('h4', { text: 'Hintergrund ' + (st.side === 'front' ? 'Vorderseite' : 'Rückseite') }));
    P.appendChild(BF.field('Farbe', colorField(sd.bg || '#ffffff', function (v) { sd.bg = v; draw(); commitSoon(); }, { def: '#ffffff' })));
    P.appendChild(BF.h('div', { class: 'row', style: 'flex-wrap:wrap' }, [
      BF.h('button', { class: 'btn small', text: sd.bgImage ? 'Hintergrundbild ersetzen…' : 'Hintergrundbild wählen…', onclick: function () {
        BF.pickFile('image/*').then(function (f) {
          if (!f.length) return;
          return BF.readFileDataURL(f[0]).then(function (d) { return BF.downscaleDataURL(d, 1100, 'image/jpeg', 0.92); }).then(function (src) { sd.bgImage = src; R.getImg(src); commit(); buildProps(); draw(); });
        });
      } }),
      sd.bgImage ? BF.h('button', { class: 'btn small danger', text: 'Entfernen', onclick: function () { sd.bgImage = ''; commit(); buildProps(); draw(); } }) : null
    ]));
    P.appendChild(BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Hintergrundbilder füllen die ganze Karte (randlos). Ideal: 1011 × 638 Pixel (300 dpi).' }));

    P.appendChild(BF.h('h4', { text: 'Seite kopieren' }));
    P.appendChild(BF.h('button', { class: 'btn small', text: st.side === 'front' ? 'Vorderseite auf Rückseite kopieren' : 'Rückseite durch Vorderseite ersetzen', onclick: function () {
      BF.confirm('Seite kopieren', 'Die Rückseite wird durch eine Kopie der Vorderseite ersetzt.', 'Kopieren').then(function (ok) {
        if (!ok) return;
        var c = BF.clone(t.front); c.elements.forEach(function (e) { e.id = BF.uid('el'); });
        c.enabled = true; t.back = c; commit(); syncToolbar(); draw();
      });
    } }));
  }

  /* ---------- Testdruck ---------- */
  function testPrint() {
    var emp = previewEmp();
    BF.Print.printJobs([{ tpl: BF.clone(st.tpl), emp: emp || BF.clone(R.SAMPLE) }], { test: true });
  }
})();
