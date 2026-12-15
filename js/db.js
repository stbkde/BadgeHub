/* BadgeHub – Datenhaltung in IndexedDB (pro PC / Browserprofil) */
(function () {
  var DB_NAME = 'BadgeFlow';  // interner Name aus der Zeit vor der Umbenennung in BadgeHub – nicht ändern, sonst sind die Daten weg
  var DB_VERSION = 1;
  var STORES = ['employees', 'departments', 'templates', 'printlog', 'settings', 'backups'];
  var db = null;

  function open() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('IndexedDB wird von diesem Browser nicht unterstützt.')); return; }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var d = req.result;
        STORES.forEach(function (s) {
          if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
        });
      };
      req.onsuccess = function () { db = req.result; res(db); };
      req.onerror = function () { rej(req.error); };
    });
  }

  function tx(store, mode, fn) {
    return new Promise(function (res, rej) {
      var t = db.transaction(store, mode);
      var s = t.objectStore(store);
      var out = fn(s);
      t.oncomplete = function () { res(out instanceof IDBRequest ? out.result : out); };
      t.onerror = function () { rej(t.error); };
      t.onabort = function () { rej(t.error || new Error('Transaktion abgebrochen')); };
    });
  }

  var DB = {
    open: open,
    getAll: function (store) { return tx(store, 'readonly', function (s) { return s.getAll(); }); },
    get: function (store, id) { return tx(store, 'readonly', function (s) { return s.get(id); }); },
    put: function (store, obj) { return tx(store, 'readwrite', function (s) { s.put(obj); }); },
    putMany: function (store, arr) { return tx(store, 'readwrite', function (s) { arr.forEach(function (o) { s.put(o); }); }); },
    del: function (store, id) { return tx(store, 'readwrite', function (s) { s.delete(id); }); },
    clear: function (store) { return tx(store, 'readwrite', function (s) { s.clear(); }); }
  };
  BF.DB = DB;

  /* ---------- Arbeitsstand im Speicher ---------- */
  var DEFAULT_SETTINGS = {
    id: 'main',
    operator: '',
    pcName: '',
    offsetX: 0, offsetY: 0, scale: 100, bleed: 0,
    rotate180: false,
    defaultTemplateId: '',
    lastExport: 0,
    firstStart: 0,
    categories: ['Mitarbeiter', 'Unterfirmen', 'Dienstleister', 'Besucher'],
    grid: 1, snap: true, showGrid: true, showSafe: true, safeMargin: 0,
    missingPhoto: 'ask',
    exportReminderDays: 7
  };

  BF.state = { employees: [], departments: [], templates: [], settings: BF.clone(DEFAULT_SETTINGS) };

  BF.loadState = function () {
    return Promise.all([DB.getAll('employees'), DB.getAll('departments'), DB.getAll('templates'), DB.get('settings', 'main')])
      .then(function (r) {
        BF.state.employees = r[0] || [];
        BF.state.departments = r[1] || [];
        BF.state.templates = r[2] || [];
        BF.state.settings = Object.assign(BF.clone(DEFAULT_SETTINGS), r[3] || {});
      });
  };

  BF.saveSettings = function () { return DB.put('settings', BF.state.settings); };

  /* ---------- Abteilungen ---------- */
  BF.deptById = function (id) {
    for (var i = 0; i < BF.state.departments.length; i++) if (BF.state.departments[i].id === id) return BF.state.departments[i];
    return null;
  };
  BF.deptByName = function (name) {
    var n = BF.normalize(name).trim();
    for (var i = 0; i < BF.state.departments.length; i++) if (BF.normalize(BF.state.departments[i].name).trim() === n) return BF.state.departments[i];
    return null;
  };
  BF.saveDept = function (d) {
    d.modified = Date.now();
    var i = BF.state.departments.findIndex(function (x) { return x.id === d.id; });
    if (i >= 0) BF.state.departments[i] = d; else BF.state.departments.push(d);
    BF.bus.emit('data');
    return DB.put('departments', d);
  };
  BF.deleteDept = function (id) {
    BF.state.departments = BF.state.departments.filter(function (x) { return x.id !== id; });
    BF.bus.emit('data');
    return DB.del('departments', id);
  };
  BF.sortedDepts = function () {
    return BF.state.departments.slice().sort(function (a, b) { return BF.collator.compare(a.name, b.name); });
  };
  BF.ensureDept = function (name) {
    if (!name || !String(name).trim()) return Promise.resolve(null);
    var d = BF.deptByName(name);
    if (d) return Promise.resolve(d);
    d = { id: BF.uid('abt'), name: String(name).trim(), short: '', color: '#1f6fb2', templateId: '', created: Date.now() };
    return BF.saveDept(d).then(function () { return d; });
  };

  /* ---------- Mitarbeiter ---------- */
  BF.empById = function (id) {
    for (var i = 0; i < BF.state.employees.length; i++) if (BF.state.employees[i].id === id) return BF.state.employees[i];
    return null;
  };
  BF.empByNumber = function (no) {
    var n = String(no || '').trim().toUpperCase();
    if (!n) return null;
    for (var i = 0; i < BF.state.employees.length; i++) if (String(BF.state.employees[i].number || '').trim().toUpperCase() === n) return BF.state.employees[i];
    return null;
  };
  BF.saveEmp = function (e, keepTimestamp) {
    if (!keepTimestamp) e.modified = Date.now();
    var i = BF.state.employees.findIndex(function (x) { return x.id === e.id; });
    if (i >= 0) BF.state.employees[i] = e; else BF.state.employees.push(e);
    BF.bus.emit('data');
    return DB.put('employees', e);
  };
  BF.deleteEmp = function (id) {
    BF.state.employees = BF.state.employees.filter(function (x) { return x.id !== id; });
    BF.bus.emit('data');
    return DB.del('employees', id);
  };
  /* Dienstleister: gleicher Bestand, Kennzeichen type = 'dienstleister' */
  BF.isContractor = function (e) { return !!e && e.type === 'dienstleister'; };
  BF.employeesOnly = function () { return BF.state.employees.filter(function (e) { return !BF.isContractor(e); }); };
  BF.contractors = function () { return BF.state.employees.filter(BF.isContractor); };
  BF.contractorCompanies = function () {
    var set = {};
    BF.contractors().forEach(function (e) { if (e.company) set[e.company.trim()] = 1; });
    return Object.keys(set).sort(BF.collator.compare);
  };
  /* nächste freie Ausweisnummer DL-0001, DL-0002 … (taken: zusätzlich belegte Nummern) */
  BF.nextContractorNumber = function (taken) {
    var max = 0;
    BF.state.employees.map(function (e) { return e.number; }).concat(taken || []).forEach(function (n) {
      var m = /^DL-?(\d+)$/i.exec(String(n || '').trim());
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    var next = max + 1, s = String(next);
    while (s.length < 4) s = '0' + s;
    return 'DL-' + s;
  };
  BF.empName = function (e) { return e ? ((e.firstName || '') + ' ' + (e.lastName || '')).trim() : ''; };

  /* ---------- Vorlagen ---------- */
  BF.tplById = function (id) {
    for (var i = 0; i < BF.state.templates.length; i++) if (BF.state.templates[i].id === id) return BF.state.templates[i];
    return null;
  };
  BF.tplByName = function (name) {
    var n = BF.normalize(name).trim();
    for (var i = 0; i < BF.state.templates.length; i++) if (BF.normalize(BF.state.templates[i].name).trim() === n) return BF.state.templates[i];
    return null;
  };
  BF.saveTpl = function (t, keepMeta) {
    if (!keepMeta) t.modified = Date.now();
    var i = BF.state.templates.findIndex(function (x) { return x.id === t.id; });
    if (i >= 0) BF.state.templates[i] = t; else BF.state.templates.push(t);
    BF.bus.emit('templates');
    return DB.put('templates', t);
  };
  BF.deleteTpl = function (id) {
    BF.state.templates = BF.state.templates.filter(function (x) { return x.id !== id; });
    BF.bus.emit('templates');
    return DB.del('templates', id);
  };
  BF.sortedTemplates = function () {
    return BF.state.templates.slice().sort(function (a, b) {
      return BF.collator.compare(a.category || '', b.category || '') || BF.collator.compare(a.name, b.name);
    });
  };
  /* Welche Vorlage gilt für einen Mitarbeiter? Mitarbeiter > Abteilung > Standard > erste */
  BF.templateForEmp = function (e) {
    var t = null;
    if (e && e.templateId) t = BF.tplById(e.templateId);
    if (!t && BF.isContractor(e)) {
      t = BF.tplById(BF.state.settings.contractorTemplateId);
      if (!t) t = BF.sortedTemplates().find(function (x) { return x.category === 'Dienstleister'; }) || null;
    }
    if (!t && e) { var d = BF.deptById(e.deptId); if (d && d.templateId) t = BF.tplById(d.templateId); }
    if (!t) t = BF.tplById(BF.state.settings.defaultTemplateId);
    if (!t) t = BF.sortedTemplates()[0] || null;
    return t;
  };
  BF.allCategories = function () {
    var set = {};
    (BF.state.settings.categories || []).forEach(function (c) { set[c] = 1; });
    BF.state.templates.forEach(function (t) { if (t.category) set[t.category] = 1; });
    return Object.keys(set).sort(BF.collator.compare);
  };

  /* ---------- Druckprotokoll ---------- */
  BF.logPrint = function (entry) {
    entry.id = BF.uid('druck');
    entry.time = Date.now();
    return DB.put('printlog', entry);
  };

  /* ---------- Sicherungen (Schnappschuss vor Import) ---------- */
  BF.snapshot = function (withLog) {
    return (withLog ? DB.getAll('printlog') : Promise.resolve(null)).then(function (log) {
      return {
        format: 'badgeflow-daten', version: 1,
        exported: Date.now(),
        source: BF.state.settings.pcName || '',
        departments: BF.clone(BF.state.departments),
        employees: BF.clone(BF.state.employees),
        templates: BF.clone(BF.state.templates),
        settings: withLog ? BF.clone(BF.state.settings) : undefined,
        printlog: log || undefined
      };
    });
  };
  BF.createAutoBackup = function (reason) {
    return BF.snapshot(true).then(function (snap) {
      var b = { id: BF.uid('sich'), time: Date.now(), reason: reason || '', counts: { employees: snap.employees.length, departments: snap.departments.length, templates: snap.templates.length }, data: snap };
      return DB.put('backups', b).then(function () {
        return DB.getAll('backups').then(function (all) {
          all.sort(function (a, b) { return b.time - a.time; });
          var extra = all.slice(5);
          return Promise.all(extra.map(function (x) { return DB.del('backups', x.id); }));
        });
      }).then(function () { return b; });
    });
  };
})();
