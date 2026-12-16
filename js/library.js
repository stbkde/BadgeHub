/* BadgeHub – Vorlagenbibliothek */
(function () {
  var L = {};
  BF.Library = L;
  var root, st = { cat: '', q: '', checked: {}, tab: 'mine' };
  var thumbs = {};

  L.init = function () {
    root = BF.$('#view-library');
    BF.bus.on('templates', function () { if (root.classList.contains('active')) L.render(); });
  };

  function thumb(t, side) {
    var key = t.id + '|' + side + '|' + t.modified + '|' + (t.version || 1);
    if (thumbs[key]) return Promise.resolve(thumbs[key]);
    return BF.Render.thumb(t, side).then(function (d) { thumbs[key] = d; return d; });
  }
  L.thumb = thumb;
  L.showTab = function (tab) { st.tab = tab; };

  L.render = function () {
    root.innerHTML = '';
    // Reiter: Meine Vorlagen | Vorlagengalerie
    var tabs = BF.h('div', { class: 'tabs lib-tabs' });
    [['mine', 'Meine Vorlagen', BF.state.templates.length], ['gallery', 'Vorlagengalerie', BF.Galerie.all().length]].forEach(function (x) {
      var b = BF.h('button', { class: st.tab === x[0] ? 'active' : '' }, [document.createTextNode(x[1] + ' '), BF.h('span', { class: 'pill', text: String(x[2]) })]);
      b.onclick = function () { st.tab = x[0]; L.render(); };
      tabs.appendChild(b);
    });
    root.appendChild(tabs);
    if (st.tab === 'gallery') { BF.Galerie.render(root); return; }
    var cats = BF.allCategories();
    var all = BF.sortedTemplates();
    var q = BF.normalize(st.q);
    var list = all.filter(function (t) {
      if (st.cat && (t.category || '') !== st.cat) return false;
      if (q && BF.normalize(t.name + ' ' + (t.category || '') + ' ' + (t.description || '')).indexOf(q) < 0) return false;
      return true;
    });
    var lay = BF.h('div', { class: 'lib-layout' });
    // Kategorien
    var side = BF.h('div');
    side.appendChild(BF.h('h4', { text: 'Kategorien', style: 'margin-top:4px' }));
    var ul = BF.h('ul', { class: 'cat-list' });
    function li(label, val, n) {
      var x = BF.h('li', { class: st.cat === val ? 'active' : '' }, [BF.h('span', { text: label }), BF.h('span', { class: 'muted', text: String(n) })]);
      x.onclick = function () { st.cat = val; L.render(); };
      return x;
    }
    ul.appendChild(li('Alle Vorlagen', '', all.length));
    cats.forEach(function (c) { ul.appendChild(li(c, c, all.filter(function (t) { return t.category === c; }).length)); });
    side.appendChild(ul);
    side.appendChild(BF.h('div', { style: 'margin-top:10px;display:flex;flex-direction:column;gap:6px' }, [
      BF.h('button', { class: 'btn small', text: '＋ Kategorie', onclick: addCategory }),
      st.cat ? BF.h('button', { class: 'btn small', text: 'Kategorie umbenennen', onclick: renameCategory }) : null,
      st.cat ? BF.h('button', { class: 'btn small danger', text: 'Kategorie löschen', onclick: deleteCategory }) : null
    ]));
    lay.appendChild(side);

    var main = BF.h('div');
    var search = BF.h('input', { type: 'search', placeholder: 'Vorlage suchen…', value: st.q, style: 'width:220px' });
    search.oninput = BF.debounce(function () {
      // Seite wird neu aufgebaut: Schreibmarke an derselben Stelle wieder setzen (sonst landet weiterer Text vorne)
      var pos = search.selectionStart;
      st.q = search.value; L.render();
      var s2 = BF.$('#view-library input[type=search]');
      s2.focus();
      try { s2.setSelectionRange(pos, pos); } catch (e) { /* egal */ }
    }, 250);
    var checkedIds = Object.keys(st.checked).filter(function (id) { return BF.tplById(id); });
    main.appendChild(BF.h('div', { class: 'page-head' }, [
      BF.h('h2', { text: st.cat || 'Alle Vorlagen' }), search,
      BF.h('span', { class: 'spacer' }),
      checkedIds.length ? BF.h('button', { class: 'btn', text: '📦 Paket exportieren (' + checkedIds.length + ')', onclick: function () { exportPackage(checkedIds); } }) : null,
      BF.h('button', { class: 'btn', text: '📦 Alle exportieren', title: 'Alle Vorlagen als ein Paket herunterladen', onclick: function () { exportPackage(list.map(function (t) { return t.id; })); } }),
      BF.h('button', { class: 'btn', text: '📂 Vorlage laden…', onclick: function () { BF.pickFile('.ausweis,.ausweispaket,.json', true).then(L.loadFiles); } }),
      BF.h('button', { class: 'btn', text: '✨ Aus der Galerie…', onclick: function () { st.tab = 'gallery'; L.render(); } }),
      BF.h('button', { class: 'btn primary', text: '＋ Neue Vorlage', onclick: newTpl })
    ]));
    main.appendChild(BF.h('p', { class: 'muted', style: 'margin-top:-6px', text: 'Vorlagendateien (.ausweis) per Drag & Drop hier ablegen, um sie zu laden. Jede Vorlage lässt sich als einzelne Datei (inkl. Bilder) herunterladen und verschicken.' }));
    var tiles = BF.h('div', { class: 'tiles' });
    list.forEach(function (t) {
      var imgs = BF.h('div', { class: 'imgs', title: 'Im Editor öffnen' });
      imgs.onclick = function () { BF.App.show('editor'); BF.Editor.open(t.id); };
      var front = BF.h('img', { alt: '' }); imgs.appendChild(front);
      thumb(t, 'front').then(function (d) { front.src = d; });
      if (t.back && t.back.enabled) { var bk = BF.h('img', { class: 'back', alt: '' }); imgs.appendChild(bk); thumb(t, 'back').then(function (d) { bk.src = d; }); }
      var cb = BF.h('input', { type: 'checkbox', title: 'Für Paket-Export auswählen' }); cb.checked = !!st.checked[t.id];
      cb.onchange = function () { if (cb.checked) st.checked[t.id] = true; else delete st.checked[t.id]; L.render(); };
      var tile = BF.h('div', { class: 'tile' + (st.checked[t.id] ? ' checked' : '') }, [
        imgs,
        BF.h('div', { class: 'meta' }, [
          BF.h('b', { text: t.name }),
          BF.h('small', { text: (t.category || 'Ohne Kategorie') + ' · ' + (t.orientation === 'portrait' ? 'Hochformat' : 'Querformat') + (t.back && t.back.enabled ? ' · beidseitig' : ' · einseitig') }),
          BF.h('small', { text: 'Version ' + (t.version || 1) + ' · geändert ' + BF.formatDateTime(t.modified) }),
          t.gallery ? BF.h('span', { class: 'pill gal-src', text: '✨ aus der Galerie', title: 'Kopie der Galerie-Vorlage „' + ((BF.Galerie.byId(t.gallery.id) || {}).name || '') + '“', style: 'margin-top:4px;margin-right:4px' }) : null,
          t.personalized === false ? BF.h('span', { class: 'pill', text: 'nicht personalisiert (z. B. Besucher)', style: 'margin-top:4px' }) : null
        ]),
        BF.h('div', { class: 'acts' }, [
          cb,
          BF.h('button', { class: 'btn small', text: 'Bearbeiten', onclick: function () { BF.App.show('editor'); BF.Editor.open(t.id); } }),
          BF.h('button', { class: 'icon-btn', text: '⬇', title: 'Als .ausweis-Datei herunterladen', onclick: function () { L.downloadOne(t); } }),
          BF.h('button', { class: 'icon-btn', text: '⧉', title: 'Duplizieren', onclick: function () { duplicate(t); } }),
          BF.h('button', { class: 'icon-btn', text: '✎', title: 'Umbenennen / Kategorie', onclick: function () { rename(t); } }),
          BF.h('span', { class: 'spacer' }),
          BF.h('button', { class: 'icon-btn', text: '🗑', title: 'Löschen', onclick: function () { remove(t); } })
        ])
      ]);
      tiles.appendChild(tile);
    });
    if (!list.length) main.appendChild(BF.h('div', { class: 'card-panel', text: 'Keine Vorlagen in dieser Ansicht.' }));
    main.appendChild(tiles);
    lay.appendChild(main);
    root.appendChild(lay);
  };

  function newTpl() {
    BF.prompt('Neue Vorlage', 'Name der Vorlage', 'Neue Vorlage').then(function (name) {
      if (!name) return;
      var t = BF.Defaults.newTemplate(name, st.cat || 'Mitarbeiter');
      BF.saveTpl(t).then(function () { BF.App.show('editor'); BF.Editor.open(t.id); });
    });
  }
  function duplicate(t) {
    var c = BF.clone(t); c.id = BF.uid('tpl'); c.name = uniqueName(t.name + ' (Kopie)'); c.version = 1; c.created = Date.now();
    BF.saveTpl(c).then(function () { BF.toast('Vorlage dupliziert', 'ok'); });
  }
  function uniqueName(n) {
    if (!BF.tplByName(n)) return n;
    var i = 2; while (BF.tplByName(n + ' ' + i)) i++;
    return n + ' ' + i;
  }
  function rename(t) {
    var name = BF.h('input', { type: 'text', value: t.name });
    var dl = BF.h('datalist', { id: 'cat-dl2' });
    BF.allCategories().forEach(function (c) { dl.appendChild(BF.h('option', { value: c })); });
    var cat = BF.h('input', { type: 'text', value: t.category || '', list: 'cat-dl2' });
    BF.dialog({
      title: 'Vorlage umbenennen', body: BF.h('div', {}, [BF.field('Name', name), BF.field('Kategorie', cat), dl]),
      buttons: [{ label: 'Abbrechen', value: null }, { label: 'Speichern', value: true, primary: true }],
      validate: function () { if (!name.value.trim()) return 'Bitte einen Namen eingeben.'; var d = BF.tplByName(name.value); if (d && d.id !== t.id) return 'Dieser Name ist bereits vergeben.'; return null; }
    }).then(function (ok) {
      if (!ok) return;
      t.name = name.value.trim(); t.category = cat.value.trim();
      BF.saveTpl(t);
      if (BF.Editor.currentId() === t.id) BF.Editor.syncMeta(t); // nach dem Speichern, damit der Editor den neuen Stand als Basis kennt
    });
  }
  function remove(t) {
    var msg = 'Vorlage „' + t.name + '“ löschen?';
    BF.confirm('Vorlage löschen', msg, 'Löschen', true).then(function (ok) {
      if (!ok) return;
      BF.deleteTpl(t.id).then(function () {
        BF.toast('Vorlage gelöscht', 'ok');
        if (BF.Editor.currentId() === t.id) BF.Editor.open(null, true);
      });
    });
  }

  function addCategory() {
    BF.prompt('Neue Kategorie', 'Name der Kategorie', '').then(function (n) {
      if (!n) return;
      var s = BF.state.settings;
      if (s.categories.indexOf(n) < 0) s.categories.push(n);
      BF.saveSettings(); st.cat = n; L.render();
    });
  }
  function renameCategory() {
    var old = st.cat;
    BF.prompt('Kategorie umbenennen', 'Neuer Name', old).then(function (n) {
      if (!n || n === old) return;
      var s = BF.state.settings;
      s.categories = s.categories.filter(function (c) { return c !== old; });
      if (s.categories.indexOf(n) < 0) s.categories.push(n);
      var p = BF.state.templates.filter(function (t) { return t.category === old; }).map(function (t) { t.category = n; return BF.saveTpl(t, true); });
      Promise.all(p).then(BF.saveSettings).then(function () { st.cat = n; L.render(); });
    });
  }
  function deleteCategory() {
    var c = st.cat;
    var n = BF.state.templates.filter(function (t) { return t.category === c; }).length;
    BF.confirm('Kategorie löschen', n ? 'Die ' + n + ' Vorlage(n) dieser Kategorie werden nicht gelöscht, sondern landen in „Ohne Kategorie“.' : 'Kategorie „' + c + '“ entfernen?', 'Löschen', true).then(function (ok) {
      if (!ok) return;
      var s = BF.state.settings;
      s.categories = s.categories.filter(function (x) { return x !== c; });
      var p = BF.state.templates.filter(function (t) { return t.category === c; }).map(function (t) { t.category = ''; return BF.saveTpl(t, true); });
      Promise.all(p).then(BF.saveSettings).then(function () { st.cat = ''; L.render(); });
    });
  }

  /* ---------- Dateien ---------- */
  L.downloadOne = function (t) {
    var data = { format: 'badgeflow-vorlage', formatVersion: 1, app: 'BadgeHub', exported: Date.now(), template: t };
    BF.download(BF.safeFileName(t.name) + '.ausweis', JSON.stringify(data), 'application/json');
  };
  function exportPackage(ids) {
    var tpls = ids.map(BF.tplById).filter(Boolean);
    if (!tpls.length) return;
    var data = { format: 'badgeflow-vorlagenpaket', formatVersion: 1, app: 'BadgeHub', exported: Date.now(), templates: tpls };
    BF.download('Vorlagen_' + BF.fileStamp() + '.ausweispaket', JSON.stringify(data), 'application/json');
    BF.toast(tpls.length + ' Vorlage(n) exportiert', 'ok');
  }
  L.exportPackage = exportPackage;

  function parseTemplates(text) {
    var o = JSON.parse(text);
    if (o.format === 'badgeflow-vorlage' && o.template) return [o.template];
    if (o.format === 'badgeflow-vorlagenpaket' && Array.isArray(o.templates)) return o.templates;
    if (o.front && o.name) return [o];
    throw new Error('Keine BadgeHub-Vorlage');
  }
  function sanitize(t) {
    if (!t.front || !Array.isArray(t.front.elements)) throw new Error('Vorlage beschädigt');
    if (!t.back) { t.back = BF.Defaults.emptySide(); t.back.enabled = false; }
    t.back.elements = t.back.elements || [];
    t.name = String(t.name || 'Importierte Vorlage');
    t.version = t.version || 1;
    return BF.cleanTemplate(t);
  }

  L.loadFiles = function (files) {
    files = (files || []).slice();
    var chain = Promise.resolve();
    var total = 0;
    files.forEach(function (f) {
      chain = chain.then(function () { return BF.readFileText(f); }).then(function (txt) {
        var tpls;
        try { tpls = parseTemplates(txt).map(sanitize); } catch (e) { BF.toast(f.name + ': ' + e.message, 'err'); return; }
        var c2 = Promise.resolve();
        tpls.forEach(function (t) { c2 = c2.then(function () { return previewImport(t, f.name).then(function (ok) { if (ok) total++; }); }); });
        return c2;
      });
    });
    return chain.then(function () { if (total) { BF.toast(total + ' Vorlage(n) geladen', 'ok'); if (!root.classList.contains('active')) BF.App.show('library'); } });
  };

  function previewImport(t, fileName) {
    var existing = BF.tplByName(t.name);
    var imgs = BF.h('div', { class: 'row', style: 'gap:12px;justify-content:center;background:var(--panel-2);padding:14px;border-radius:6px;margin-bottom:12px' });
    var fImg = BF.h('img', { style: 'max-width:300px;box-shadow:0 2px 8px rgba(0,0,0,.2);border-radius:4px' });
    imgs.appendChild(fImg);
    BF.Render.thumb(t, 'front').then(function (d) { fImg.src = d; });
    if (t.back && t.back.enabled) {
      var bImg = BF.h('img', { style: 'max-width:200px;box-shadow:0 2px 8px rgba(0,0,0,.2);border-radius:4px' });
      imgs.appendChild(bImg); BF.Render.thumb(t, 'back').then(function (d) { bImg.src = d; });
    }
    var body = BF.h('div', {}, [
      imgs,
      BF.h('p', {}, [BF.h('b', { text: t.name }), document.createTextNode(' · ' + (t.category || 'Ohne Kategorie') + ' · Version ' + t.version + (t.modified ? ' · geändert ' + BF.formatDateTime(t.modified) : ''))]),
      t.description ? BF.h('p', { class: 'muted', text: t.description }) : null,
      BF.h('p', { class: 'muted', text: 'Datei: ' + fileName }),
      existing ? BF.h('div', { class: 'notice warn', text: 'Es gibt bereits eine Vorlage „' + existing.name + '“ (Version ' + (existing.version || 1) + ', geändert ' + BF.formatDateTime(existing.modified) + '). Ersetzen oder als Kopie hinzufügen?' }) : null
    ]);
    var buttons = [{ label: 'Abbrechen', value: null }];
    if (existing) buttons.push({ label: 'Als Kopie hinzufügen', value: 'copy' }, { label: 'Ersetzen', value: 'replace', danger: true });
    else buttons.push({ label: 'Vorlage übernehmen', value: 'new', primary: true });
    return BF.dialog({ title: 'Vorlage laden', body: body, wide: true, buttons: buttons }).then(function (v) {
      if (!v) return false;
      var n = BF.clone(t);
      if (v === 'replace') {
        n.id = existing.id;
        n.version = Math.max((existing.version || 1) + 1, n.version || 1);
        n.created = existing.created || n.created;
      } else {
        if (!n.id || BF.tplById(n.id)) n.id = BF.uid('tpl');
        if (v === 'copy') n.name = uniqueName(n.name + ' (Kopie)');
      }
      n.modified = Date.now();
      if (n.category && BF.state.settings.categories.indexOf(n.category) < 0) { BF.state.settings.categories.push(n.category); BF.saveSettings(); }
      return BF.saveTpl(n, true).then(function () {
        if (BF.Editor.currentId() === n.id && !BF.Editor.isDirty()) BF.Editor.open(n.id, true);
        return true;
      });
    });
  }
})();
