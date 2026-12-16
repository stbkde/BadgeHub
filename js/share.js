/* BadgeHub – Gemeinsamer Datenordner (z. B. auf einem Netzlaufwerk)
 *
 * Alle Daten liegen als einzelne JSON-Dateien in einem Ordner, auf den mehrere PCs zugreifen:
 *   Daten/mitarbeiter/<id>.json      Mitarbeiter und Dienstleister (inkl. Foto)
 *   Daten/abteilungen/<id>.json
 *   Daten/vorlagen/<id>.json
 *   Daten/druckprotokoll/<id>.json
 *   Daten/einstellungen.json         gemeinsame Einstellungen (Kategorien, Standardvorlagen …)
 *   Daten/aenderungen/<pc>.json      Signal "hier hat sich etwas geändert" für die anderen PCs
 *   Daten/sicherungen/*.badgehub    tägliche Komplettsicherung (die letzten 14; ältere BadgeFlow_*.badgeflow werden mitgelesen)
 *
 * Die Browser-Datenbank (IndexedDB) bleibt als schneller Zwischenspeicher bestehen. Jede Änderung
 * wird sofort zusätzlich in den Ordner geschrieben; Änderungen anderer PCs werden regelmäßig
 * eingelesen. Ein Datensatz pro Datei: Zwei Personen, die verschiedene Mitarbeiter bearbeiten,
 * kommen sich nie in die Quere.
 * Zugriff über die File System Access API (Chromium-Browser, funktioniert auch bei file://).
 */
(function () {
  var Share = {};
  BF.Share = Share;

  var DIRS = { employees: 'mitarbeiter', departments: 'abteilungen', templates: 'vorlagen', printlog: 'druckprotokoll' };
  var STORES = Object.keys(DIRS);
  var SHARED_KEYS = ['categories', 'defaultTemplateId', 'contractorTemplateId', 'contractorsMigrated', 'dlAddressTpl', 'visitorTpl', 'loginTpl', 'visitorCounters', 'missingPhoto', 'ribbonImages', 'defaultPassword', 'loginCode', 'companies', 'defaultCompanyId'];
  Share.SHARED_KEYS = SHARED_KEYS;
  var POLL_MS = 10000, FULL_SCAN_MS = 300000, KEEP_BACKUPS = 14;

  var DB = BF.DB;
  var raw = { put: DB.put, putMany: DB.putMany, del: DB.del, clear: DB.clear, get: DB.get, getAll: DB.getAll };

  var cfg = null;          // { id:'share', handle, name, pcId, since }
  var dir = null;          // Daten-Ordner (FileSystemDirectoryHandle), nur wenn verbunden
  var status = 'off';      // off | permission | connected | error
  var lastError = '';
  var lastSync = 0, lastFull = 0, lastOk = 0, quiet = false; // lastOk: letzter erfolgreicher Abgleich (bleibt über Neustarts erhalten)
  var known = {};          // store -> fname -> { lm, size, id }
  var pending = {};        // 'store|id' -> 'put' | 'del'
  var pendingClear = {};   // store -> true
  var sigSeen = {};        // Signaldatei -> lastModified
  var sharedJson = '';     // zuletzt geschriebene/gelesene gemeinsame Einstellungen
  var syncing = null, timer = null, errToastShown = false;

  Share.status = function () { return status; };
  Share.active = function () { return status === 'connected'; };
  Share.configured = function () { return !!(cfg && cfg.handle); };
  Share.folderName = function () { return cfg ? cfg.name : ''; };
  Share.lastSync = function () { return lastSync; };
  Share.lastOk = function () { return lastOk; };
  Share.lastError = function () { return lastError; };
  Share.pendingCount = function () { return Object.keys(pending).length + Object.keys(pendingClear).length; };

  function setStatus(s, err) {
    status = s; lastError = err || '';
    if (s === 'connected') errToastShown = false;
    BF.bus.emit('share');
  }
  function fname(id) { return String(id).replace(/[^\w.-]/g, '_') + '.json'; }
  function stamp(rec) { return (rec && (rec.modified || rec.time || rec.created)) || 0; }
  function isNotFound(e) { return e && (e.name === 'NotFoundError' || /not.?found/i.test(e.message || '')); }

  /* ---------- Dateizugriff ---------- */
  function sub(name) { return dir.getDirectoryHandle(name, { create: true }); }
  async function writeText(d, name, text) {
    var fh = await d.getFileHandle(name, { create: true });
    var w = await fh.createWritable();
    await w.write(text);
    await w.close();
    return fh.getFile();
  }
  async function readText(d, name) {
    var fh = await d.getFileHandle(name);
    var f = await fh.getFile();
    return { text: await f.text(), lm: f.lastModified, size: f.size };
  }
  async function listFiles(d) {
    var out = [];
    for await (var entry of d.entries()) { if (entry[1].kind === 'file') out.push(entry); }
    return out;
  }
  async function removeFile(d, name) {
    try { await d.removeEntry(name); } catch (e) { if (!isNotFound(e)) throw e; }
  }

  /* ---------- Merker (lokal, pro PC) ---------- */
  var saveMeta = BF.debounce(function () {
    raw.put('settings', { id: 'shareMeta', known: known, pending: pending, pendingClear: pendingClear, sigSeen: sigSeen, sharedJson: sharedJson, lastOk: lastOk }).catch(function () {});
  }, 500);
  function saveCfg() { return raw.put('settings', cfg); }

  /* ---------- Schreiben (jede lokale Änderung wird gespiegelt) ---------- */
  async function writeRecord(store, rec) {
    var d = await sub(DIRS[store]);
    var f = await writeText(d, fname(rec.id), JSON.stringify(rec));
    (known[store] = known[store] || {})[fname(rec.id)] = { lm: f.lastModified, size: f.size, id: rec.id };
  }
  async function deleteRecord(store, id) {
    var d = await sub(DIRS[store]);
    await removeFile(d, fname(id));
    if (known[store]) delete known[store][fname(id)];
  }
  async function clearStore(store) {
    var d = await sub(DIRS[store]);
    var files = await listFiles(d);
    for (var i = 0; i < files.length; i++) if (/\.json$/i.test(files[i][0])) await removeFile(d, files[i][0]);
    known[store] = {};
  }
  function sharedSettings(s) {
    var o = {};
    SHARED_KEYS.forEach(function (k) { if (s[k] !== undefined) o[k] = s[k]; });
    return JSON.stringify(o);
  }
  /* Vor dem Schreiben mit dem Stand im Ordner zusammenführen: Was dieser PC seit dem letzten Abgleich nicht
     geändert hat, kommt vom Ordner (sonst überschreibt z. B. eine neue Kategorie hier den Besucherzähler eines
     anderen PCs). Besucherzähler: je Vorlage gilt die höhere nächste Nummer, damit keine Nummer doppelt vergeben wird. */
  async function mergeSettings(s) {
    var cur;
    try { cur = await readText(dir, 'einstellungen.json'); } catch (e) { if (isNotFound(e)) return false; throw e; }
    if (cur.text === sharedJson) return false;
    var base = {}, theirs;
    try { base = sharedJson ? JSON.parse(sharedJson) : {}; } catch (e) { base = {}; }
    try { theirs = JSON.parse(cur.text); } catch (e) { return false; }
    var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); }, changed = false;
    SHARED_KEYS.forEach(function (k) {
      if (theirs[k] === undefined || same(theirs[k], s[k])) return;
      if (k === 'visitorCounters') {
        var out = BF.clone(s[k] || {});
        Object.keys(theirs[k] || {}).forEach(function (id) {
          var t = theirs[k][id] || {}, m = out[id];
          if (!m) out[id] = t;
          else if ((t.next || 1) > (m.next || 1) && (!base[k] || !base[k][id] || (m.next || 1) >= (base[k][id].next || 1))) m.next = t.next;
        });
        if (!same(out, s[k])) { s[k] = out; changed = true; }
      } else if (same(s[k], base[k])) { s[k] = BF.clone(theirs[k]); changed = true; }
    });
    if (changed) { await raw.put('settings', s); BF.bus.emit('data'); }
    return changed;
  }
  async function writeSettings(s) {
    var json = sharedSettings(s);
    if (json === sharedJson) return;
    if (await mergeSettings(s)) json = sharedSettings(s);
    var f = await writeText(dir, 'einstellungen.json', json);
    sharedJson = json;
    (known._settings = known._settings || {})['einstellungen.json'] = { lm: f.lastModified, size: f.size };
  }
  var signal = BF.debounce(function () {
    if (!Share.active()) return;
    sub('aenderungen').then(function (d) {
      return writeText(d, cfg.pcId + '.json', JSON.stringify({ pc: BF.state.settings.pcName || '', time: Date.now() }));
    }).then(function (f) { sigSeen[cfg.pcId + '.json'] = f.lastModified; saveMeta(); }).catch(function () {});
  }, 400);

  function failed(e) {
    console.warn('Datenordner:', e);
    setStatus('error', (e && e.message) || String(e));
    if (!errToastShown && !quiet) { errToastShown = true; BF.toast('Gemeinsamer Datenordner nicht erreichbar – Änderungen werden nachgetragen, sobald er wieder erreichbar ist.', 'warn'); }
    restartTimer();
  }
  function markPending(store, id, op) { pending[store + '|' + id] = op; saveMeta(); }

  /* nur bei eingerichtetem Ordner spiegeln */
  function mirror(store, op, arg) {
    if (!cfg || !cfg.handle) return Promise.resolve();
    if (store === 'settings') {
      if (!arg || arg.id !== 'main') return Promise.resolve();
      if (!Share.active()) { pending['settings|main'] = 'put'; saveMeta(); return Promise.resolve(); }
      return writeSettings(arg).then(signal, function (e) { pending['settings|main'] = 'put'; saveMeta(); failed(e); });
    }
    if (!DIRS[store]) return Promise.resolve();
    if (op === 'clear') {
      if (!Share.active()) { pendingClear[store] = true; Object.keys(pending).forEach(function (k) { if (k.indexOf(store + '|') === 0) delete pending[k]; }); saveMeta(); return Promise.resolve(); }
      return clearStore(store).then(function () { saveMeta(); signal(); }, function (e) { pendingClear[store] = true; saveMeta(); failed(e); });
    }
    var list = op === 'del' ? [arg] : arg;
    if (!Share.active()) { list.forEach(function (x) { markPending(store, op === 'del' ? x : x.id, op); }); return Promise.resolve(); }
    // höchstens 4 Dateien gleichzeitig (Netzlaufwerk)
    var i = 0, failedAny = null;
    function worker() {
      if (i >= list.length) return Promise.resolve();
      var x = list[i++];
      var p = op === 'del' ? deleteRecord(store, x) : writeRecord(store, x);
      return p.catch(function (e) { failedAny = e; markPending(store, op === 'del' ? x : x.id, op); }).then(worker);
    }
    var workers = [];
    for (var w = 0; w < Math.min(4, list.length); w++) workers.push(worker());
    return Promise.all(workers).then(function () { saveMeta(); if (failedAny) failed(failedAny); else signal(); });
  }

  /* Lokale Schreibvorgänge merken, damit ein gleichzeitig laufender Abgleich sie nicht mit dem Ordnerstand überschreibt */
  var busy = {}, touchedAt = {};
  function track(store, ids, p) {
    if (!DIRS[store]) return p;
    var keys = ids.map(function (id) { return store + '|' + id; }), now = Date.now();
    keys.forEach(function (k) { busy[k] = (busy[k] || 0) + 1; touchedAt[k] = now; });
    function done() { keys.forEach(function (k) { if (--busy[k] <= 0) delete busy[k]; }); }
    return p.then(function (r) { done(); return r; }, function (e) { done(); throw e; });
  }
  function localBusy(store, id, since) { var k = store + '|' + id; return !!busy[k] || (touchedAt[k] || 0) >= since; }
  DB.put = function (store, obj) { return track(store, [obj && obj.id], raw.put(store, obj).then(function (r) { return mirror(store, 'put', store === 'settings' ? obj : [obj]).then(function () { return r; }); })); };
  DB.putMany = function (store, arr) { return track(store, (arr || []).map(function (o) { return o.id; }), raw.putMany(store, arr).then(function (r) { return (arr && arr.length ? mirror(store, 'put', arr) : Promise.resolve()).then(function () { return r; }); })); };
  DB.del = function (store, id) { return track(store, [id], raw.del(store, id).then(function (r) { return mirror(store, 'del', id).then(function () { return r; }); })); };
  DB.clear = function (store) { return raw.clear(store).then(function (r) { return mirror(store, 'clear').then(function () { return r; }); }); };

  /* ---------- Einlesen ---------- */
  var STATE_KEY = { employees: 'employees', departments: 'departments', templates: 'templates' };

  /* liest geänderte Dateien eines Bereichs. Ergebnis: { recs: [neu/geändert], removed: [ids], all: {id:true} } */
  async function scanStore(store) {
    var d = await sub(DIRS[store]);
    var k = known[store] = known[store] || {};
    var files = await listFiles(d), seen = {}, recs = [], removed = [], all = {};
    for (var i = 0; i < files.length; i++) {
      var name = files[i][0];
      if (!/\.json$/i.test(name)) continue;
      seen[name] = true;
      var f = await files[i][1].getFile();
      var prev = k[name];
      if (prev && prev.lm === f.lastModified && prev.size === f.size) { all[prev.id] = true; continue; }
      var rec;
      try { rec = JSON.parse(await f.text()); } catch (e) { continue; } // gerade im Schreiben – beim nächsten Mal
      if (!rec || !rec.id) continue;
      if (store === 'employees') rec = BF.cleanEmployee ? BF.cleanEmployee(rec) : rec;
      if (store === 'templates') rec = BF.cleanTemplate ? BF.cleanTemplate(rec) : rec;
      k[name] = { lm: f.lastModified, size: f.size, id: rec.id };
      all[rec.id] = true;
      recs.push(rec);
    }
    Object.keys(k).forEach(function (name) { if (!seen[name]) { removed.push(k[name].id); delete k[name]; } });
    return { recs: recs, removed: removed, all: all, names: seen };
  }

  function applyToState(store, recs, removedIds) {
    var key = STATE_KEY[store]; if (!key) return;
    var arr = BF.state[key];
    removedIds.forEach(function (id) { var i = arr.findIndex(function (x) { return x.id === id; }); if (i >= 0) arr.splice(i, 1); });
    recs.forEach(function (r) { var i = arr.findIndex(function (x) { return x.id === r.id; }); if (i >= 0) arr[i] = r; else arr.push(r); });
  }

  async function readSettings() {
    var r;
    try { r = await readText(dir, 'einstellungen.json'); } catch (e) { if (isNotFound(e)) return false; throw e; }
    var prev = known._settings && known._settings['einstellungen.json'];
    if (prev && prev.lm === r.lm && prev.size === r.size) return false;
    (known._settings = known._settings || {})['einstellungen.json'] = { lm: r.lm, size: r.size };
    var o; try { o = JSON.parse(r.text); } catch (e) { return false; }
    if (pending['settings|main']) return false; // eigene Änderung steht noch aus: wird beim Schreiben zusammengeführt
    sharedJson = r.text;
    var s = BF.state.settings, changed = false;
    SHARED_KEYS.forEach(function (key) { if (o[key] !== undefined && JSON.stringify(s[key]) !== JSON.stringify(o[key])) { s[key] = o[key]; changed = true; } });
    if (changed) await raw.put('settings', s);
    return changed;
  }

  /* Konflikt beim Nachtragen (Stephan 15.12.): Hat ein anderer PC denselben Datensatz geändert oder gelöscht, während
     dieser PC offline war, entscheidet der Benutzer (Share.onConflict). Die nicht gewählte Version landet in
     Daten/sicherungen/konflikte. Rückgabe true = Ordner-Version behalten (lokale Änderung nicht schreiben). */
  async function conflictKeepsFolder(store, id, op) {
    var d = await sub(DIRS[store]), name = fname(id), prev = known[store] && known[store][name], cur = null, theirs = null;
    try { cur = await readText(d, name); } catch (e) { if (!isNotFound(e)) throw e; }
    if (prev ? (cur && cur.lm === prev.lm && cur.size === prev.size) : !cur) return false; // im Ordner unverändert: Normalfall
    if (cur) { try { theirs = JSON.parse(cur.text); } catch (e) { return false; } }
    // nur echte fremde Änderungen nach dem letzten erfolgreichen Abgleich zählen (z. B. nicht ein bloßes Neuschreiben)
    if (theirs && stamp(theirs) && lastOk && stamp(theirs) <= lastOk) return false;
    var mine = op === 'del' ? null : await raw.get(store, id);
    if (!mine && !theirs) return false;
    if (mine && theirs && JSON.stringify(mine) === JSON.stringify(theirs)) return false;
    var choice = Share.onConflict ? await Share.onConflict({ store: store, id: id, mine: mine, theirs: theirs }) : 'mine';
    var keepFolder = choice === 'theirs', loser = keepFolder ? mine : theirs;
    if (loser) {
      try {
        var kd = await (await sub('sicherungen')).getDirectoryHandle('konflikte', { create: true });
        await writeText(kd, DIRS[store] + '_' + name.replace(/\.json$/, '') + '_' + BF.fileStamp() + (keepFolder ? '_verworfen-' + (BF.state.settings.pcName ? BF.safeFileName(BF.state.settings.pcName) : 'dieser-PC') : '_verworfen-Ordner') + '.json', JSON.stringify(loser, null, 1));
      } catch (e) { console.warn('Konflikt-Sicherung fehlgeschlagen', e); }
    }
    if (keepFolder && known[store]) delete known[store][name]; // erzwingt Neueinlesen der Ordner-Version
    if (keepFolder && !theirs) { await raw.del(store, id); applyToState(store, [], [id]); }
    return keepFolder;
  }

  /* ausstehende lokale Änderungen (z. B. während der Ordner nicht erreichbar war) nachtragen */
  async function flushPending() {
    var stores = Object.keys(pendingClear);
    for (var i = 0; i < stores.length; i++) { await clearStore(stores[i]); delete pendingClear[stores[i]]; }
    var keys = Object.keys(pending);
    for (var j = 0; j < keys.length; j++) {
      var parts = keys[j].split('|'), store = parts[0], id = parts.slice(1).join('|');
      if (store === 'settings') await writeSettings(BF.state.settings);
      else if (store !== 'printlog' && await conflictKeepsFolder(store, id, pending[keys[j]])) { /* Ordner-Version gewählt: nichts schreiben, der Abgleich lädt sie */ }
      else if (pending[keys[j]] === 'del') await deleteRecord(store, id);
      else { var rec = await raw.get(store, id); if (rec) await writeRecord(store, rec); else await deleteRecord(store, id); }
      delete pending[keys[j]];
    }
    if (keys.length || stores.length) signal();
  }

  /* Abgleich: lokale ausstehende Änderungen schreiben, dann Änderungen der anderen einlesen */
  async function doSync(opts) {
    opts = opts || {};
    var syncStart = Date.now();
    await flushPending();
    var changedData = false, changedTpl = false, tplChanges = [];
    for (var i = 0; i < STORES.length; i++) {
      var store = STORES[i];
      var firstTime = opts.adopt || !known[store] || !Object.keys(known[store]).length;
      var res = await scanStore(store);
      // eigene, noch ausstehende Änderungen nicht überschreiben
      var recs = res.recs.filter(function (r) { return !pending[store + '|' + r.id]; });
      var removed = res.removed.filter(function (id) { return !pending[store + '|' + id]; });
      if (firstTime && opts.adopt) {
        // Ordner ist maßgeblich: lokale Datensätze, die es im Ordner nicht gibt, entfernen
        var local = await raw.getAll(store);
        // Datei vorhanden, aber gerade nicht lesbar (z. B. im Schreiben): nicht als gelöscht werten
        local.forEach(function (l) { if (!res.all[l.id] && !res.names[fname(l.id)] && !pending[store + '|' + l.id]) removed.push(l.id); });
      }
      // erneut prüfen: Was hier am PC gerade gespeichert wird oder seit Beginn des Abgleichs gespeichert wurde, gewinnt
      recs = recs.filter(function (x) { return !localBusy(store, x.id, syncStart); });
      removed = removed.filter(function (id) { return !localBusy(store, id, syncStart); });
      if (recs.length) await raw.putMany(store, recs);
      for (var r = 0; r < removed.length; r++) await raw.del(store, removed[r]);
      recs = recs.filter(function (x) { return !localBusy(store, x.id, syncStart); });
      if (recs.length || removed.length) {
        applyToState(store, recs, removed);
        if (store === 'templates') { changedTpl = true; tplChanges = recs.map(function (x) { return x.id; }).concat(removed); }
        else if (store !== 'printlog') changedData = true;
      }
    }
    var setChanged = await readSettings();
    Object.keys(touchedAt).forEach(function (k) { if (touchedAt[k] < syncStart && !busy[k]) delete touchedAt[k]; });
    lastSync = Date.now(); lastFull = lastSync; lastOk = lastSync;
    saveMeta();
    return { data: changedData || setChanged, templates: changedTpl, tplIds: tplChanges };
  }

  /* schneller Test: hat ein anderer PC seit dem letzten Mal etwas geschrieben? */
  async function othersChanged() {
    var d = await sub('aenderungen'), files = await listFiles(d), any = false;
    for (var i = 0; i < files.length; i++) {
      var name = files[i][0];
      if (cfg && name === cfg.pcId + '.json') continue;
      var f = await files[i][1].getFile();
      if (sigSeen[name] !== f.lastModified) { sigSeen[name] = f.lastModified; any = true; }
    }
    return any;
  }

  Share.sync = function (opts) {
    if (!dir) return Promise.resolve(null);
    if (syncing) return syncing;
    var wasDown = status === 'error' && !quiet, waiting = Share.pendingCount();
    syncing = doSync(opts).then(function (r) {
      if (status !== 'connected') setStatus('connected'); else BF.bus.emit('share');
      // wieder erreichbar: Benutzer informieren, was nachgetragen wurde
      if (wasDown) {
        var sent = waiting - Share.pendingCount();
        BF.toast('Datenordner wieder verbunden' + (sent > 0 ? ', ' + sent + (sent === 1 ? ' Änderung' : ' Änderungen') + ' abgeglichen.' : '.'), 'ok');
      }
      if (r.data) BF.bus.emit('data');
      if (r.templates) { BF.bus.emit('templates'); if (BF.Editor && BF.Editor.remoteChanged) BF.Editor.remoteChanged(r.tplIds); }
      return r;
    }, function (e) { failed(e); return null; }).then(function (r) { syncing = null; return r; });
    return syncing;
  };

  function tick() {
    if (!dir || syncing) return;
    if (document.visibilityState === 'hidden') return;
    if (status === 'error' || Share.pendingCount() || Date.now() - lastFull > FULL_SCAN_MS) { Share.sync(); return; }
    othersChanged().then(function (any) { if (any) Share.sync(); else { lastSync = lastOk = Date.now(); saveMeta(); BF.bus.emit('share'); } }, failed);
  }
  function restartTimer() {
    if (timer) clearInterval(timer);
    timer = dir ? setInterval(tick, POLL_MS) : null;
  }
  window.addEventListener('focus', function () { if (dir && Date.now() - lastSync > 3000) tick(); });

  /* aktuelle Fassung eines Datensatzes direkt aus dem Ordner (z. B. vor dem Speichern einer Vorlage) */
  Share.fetch = function (store, id) {
    if (!Share.active()) return Promise.resolve(BF.state[STATE_KEY[store]] ? (BF.state[STATE_KEY[store]].find(function (x) { return x.id === id; }) || null) : null);
    return sub(DIRS[store]).then(function (d) { return readText(d, fname(id)); }).then(function (r) {
      try { return JSON.parse(r.text); } catch (e) { return null; }
    }, function (e) { if (isNotFound(e)) return null; throw e; });
  };

  /* ---------- Tägliche Sicherung im Ordner ---------- */
  async function dailyBackup() {
    var d = await sub('sicherungen');
    var today = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    var name = 'BadgeHub_' + today.getFullYear() + '-' + p(today.getMonth() + 1) + '-' + p(today.getDate()) + '.badgehub';
    var BK = /^Badge(?:Hub|Flow)_(\d{4}-\d\d-\d\d)\.badge(?:hub|flow)$/;
    var files = (await listFiles(d)).map(function (x) { return x[0]; }).filter(function (n) { return BK.test(n); });
    var day = function (n) { return BK.exec(n)[1]; };
    if (!files.some(function (n) { return day(n) === day(name); })) {
      if (!BF.state.employees.length && !BF.state.templates.length) return;
      var snap = await BF.snapshot(true);
      await writeText(d, name, JSON.stringify(Object.assign({ fullBackup: true, autoDaily: true }, snap)));
      files.push(name);
    }
    files.sort(function (a, b) { return day(a) < day(b) ? 1 : day(a) > day(b) ? -1 : 0; }).slice(KEEP_BACKUPS).forEach(function (n) { removeFile(d, n).catch(function () {}); });
  }

  /* Liste der täglichen Sicherungen (neueste zuerst) */
  Share.listBackups = async function () {
    if (!dir) return [];
    var d = await sub('sicherungen'), out = [];
    var files = await listFiles(d);
    for (var i = 0; i < files.length; i++) {
      var m = /^Badge(?:Hub|Flow)_(\d{4})-(\d\d)-(\d\d)\.badge(?:hub|flow)$/.exec(files[i][0]);
      if (!m) continue;
      var f = await files[i][1].getFile();
      out.push({ name: files[i][0], key: m[1] + m[2] + m[3], label: m[3] + '.' + m[2] + '.' + m[1], size: f.size });
    }
    return out.sort(function (a, b) { return a.key < b.key ? 1 : -1; });
  };
  /* eine Sicherungsdatei als File (für Import-Vorschau oder Download) */
  Share.backupFile = async function (name) {
    var d = await sub('sicherungen');
    var f = await (await d.getFileHandle(name)).getFile();
    return new File([await f.text()], name, { type: 'application/json' });
  };

  /* ---------- Verbinden ---------- */
  async function hasData(d) {
    try { await d.getFileHandle('einstellungen.json'); return true; } catch (e) { /* weiter */ }
    for (var i = 0; i < STORES.length; i++) {
      try {
        var s = await d.getDirectoryHandle(DIRS[STORES[i]]);
        var files = await listFiles(s);
        if (files.some(function (f) { return /\.json$/i.test(f[0]); })) return true;
      } catch (e) { /* Ordner fehlt */ }
    }
    return false;
  }
  async function countFolder(d) {
    var out = {};
    for (var i = 0; i < STORES.length; i++) {
      try { out[STORES[i]] = (await listFiles(await d.getDirectoryHandle(DIRS[STORES[i]]))).filter(function (f) { return /\.json$/i.test(f[0]); }).length; }
      catch (e) { out[STORES[i]] = 0; }
    }
    return out;
  }
  async function writeReadme(d) {
    try { await d.getFileHandle('LIESMICH.txt'); return; } catch (e) { /* anlegen */ }
    await writeText(d, 'LIESMICH.txt',
      'BadgeHub – gemeinsamer Datenordner\r\n\r\n' +
      'Hier liegen alle Daten von BadgeHub: Mitarbeiter und Dienstleister (mit Fotos), Abteilungen, Vorlagen und das Druckprotokoll.\r\n' +
      'Jeder Datensatz ist eine eigene Datei. Bitte nichts von Hand ändern oder löschen.\r\n' +
      'Im Unterordner "sicherungen" legt BadgeHub jeden Tag eine Komplettsicherung ab (die letzten ' + KEEP_BACKUPS + ' Tage).\r\n' +
      'Wiederherstellen: BadgeHub > Zahnrad oben rechts > Reiter Sicherung > bei der gewünschten Sicherung Wiederherstellen > Ersetzen.\r\n');
  }

  function startConnected(d) {
    dir = d;
    lastFull = 0;
    restartTimer();
  }

  /* beim Programmstart: gespeicherten Ordner laden und – falls erlaubt – sofort abgleichen */
  Share.init = async function () {
    var r = await raw.get('settings', 'share');
    var meta = await raw.get('settings', 'shareMeta');
    if (meta) { known = meta.known || {}; pending = meta.pending || {}; pendingClear = meta.pendingClear || {}; sigSeen = meta.sigSeen || {}; sharedJson = meta.sharedJson || ''; lastOk = meta.lastOk || 0; }
    if (Share._testHandle && r) r.handle = Share._testHandle; // nur für automatische Tests
    if (!r || !r.handle) { cfg = null; setStatus('off'); return 'off'; }
    cfg = r;
    var perm = 'granted';
    try { if (cfg.handle.queryPermission) perm = await cfg.handle.queryPermission({ mode: 'readwrite' }); } catch (e) { perm = 'prompt'; }
    if (perm !== 'granted') { setStatus('permission'); return 'permission'; }
    return connectExisting();
  };
  async function connectExisting() {
    startConnected(cfg.handle);
    quiet = true; // beim Start meldet ein Dialog den Ausfall, keine zusätzliche Kurzmeldung
    var res; try { res = await Share.sync(); } finally { quiet = false; }
    if (!res) { errToastShown = true; return 'error'; }
    dailyBackup().catch(function (e) { console.warn('Tägliche Sicherung fehlgeschlagen', e); });
    return 'connected';
  }

  /* Zugriff erneut erlauben (braucht einen Klick des Benutzers) */
  Share.requestPermission = async function () {
    if (!cfg || !cfg.handle) return false;
    var perm = 'granted';
    try { if (cfg.handle.requestPermission) perm = await cfg.handle.requestPermission({ mode: 'readwrite' }); } catch (e) { perm = 'denied'; }
    if (perm !== 'granted') { setStatus('permission', 'Zugriff nicht erlaubt'); return false; }
    var r = await connectExisting();
    return r === 'connected';
  };

  /* nach einer Verbindung zur Laufzeit: alles neu anzeigen */
  function refreshAll() {
    return BF.loadState().then(function () {
      BF.bus.emit('data'); BF.bus.emit('templates');
      if (BF.Editor && BF.Editor.remoteChanged) BF.Editor.remoteChanged(null);
      if (BF.App && BF.App.current()) BF.App.show(BF.App.current());
    });
  }
  Share.reconnect = function () {
    if (status === 'permission') return Share.requestPermission().then(function (ok) { if (ok) return refreshAll().then(function () { return true; }); return false; });
    return Share.sync().then(function (r) { return !!r; });
  };

  /* Ordner auswählen und einrichten (oder mit vorhandenem Ordner verbinden) */
  Share.choose = async function (handleForTest) {
    var picked = handleForTest;
    if (!picked) {
      if (!window.showDirectoryPicker) { BF.toast('Dieser Browser kann keine Ordner freigeben. Bitte einen aktuellen Browser wie Google Chrome oder Chromium verwenden.', 'err'); return false; }
      try { picked = await window.showDirectoryPicker({ id: 'badgeflow-daten', mode: 'readwrite' }); }
      catch (e) { if (e && e.name === 'AbortError') return false; BF.toast('Ordner konnte nicht geöffnet werden: ' + e.message, 'err'); return false; }
    }
    // Wurde der Programmordner (mit index.html) gewählt? Dann den Unterordner „Daten“ verwenden.
    var d = picked, isApp = false;
    try { await picked.getFileHandle('index.html'); isApp = true; } catch (e) { /* kein Programmordner */ }
    if (isApp) d = await picked.getDirectoryHandle('Daten', { create: true });

    var folderHas = await hasData(d);
    // eigene Vorlagen (nicht nur die unveränderten mitgelieferten) und Druckprotokoll zählen auch als Daten dieses PCs
    var defNames = BF.Defaults.all().map(function (t) { return t.name; });
    var ownTpls = BF.state.templates.filter(function (t) { return defNames.indexOf(t.name) < 0 || (t.modified || 0) - (t.created || 0) > 5000 || (t.version || 1) > 1; }).length;
    var localLog = (await raw.getAll('printlog')).length;
    var localHas = BF.state.employees.length > 0 || BF.state.departments.length > 0 || ownTpls > 0 || localLog > 0;
    var mode = 'adopt';
    if (!folderHas) {
      var ok = await BF.confirm('Datenordner einrichten',
        'Der Ordner „' + d.name + '“ ist noch leer. Die Daten dieses PCs (' + BF.state.employees.length + ' Personen, ' + BF.state.departments.length + ' Abteilungen, ' + BF.state.templates.length + ' Vorlagen) werden hineinkopiert. Andere PCs verbinden sich danach mit demselben Ordner.',
        'Einrichten');
      if (!ok) return false;
      mode = 'init';
    } else if (localHas) {
      var c = await countFolder(d);
      var v = await BF.dialog({
        title: 'Datenordner enthält bereits Daten',
        body: BF.h('div', {}, [
          BF.h('p', { text: 'Im Ordner „' + d.name + '“ liegen ' + c.employees + ' Personen, ' + c.departments + ' Abteilungen und ' + c.templates + ' Vorlagen.' }),
          BF.h('p', { text: 'Auf diesem PC sind ebenfalls Daten vorhanden (' + BF.state.employees.length + ' Personen, ' + BF.state.departments.length + ' Abteilungen, ' + ownTpls + ' eigene oder geänderte Vorlagen, ' + localLog + ' Druckprotokoll-Einträge). Was soll damit passieren?' }),
          BF.h('ul', {}, [
            BF.h('li', {}, [BF.h('b', { text: 'Ordnerdaten verwenden: ' }), document.createTextNode('Dieser PC arbeitet ab jetzt mit den Daten aus dem Ordner. Die bisherigen Daten dieses PCs werden vorher als automatische Sicherung aufbewahrt.')]),
            BF.h('li', {}, [BF.h('b', { text: 'Zusammenführen: ' }), document.createTextNode('Datensätze dieses PCs kommen in den Ordner dazu. Gibt es einen Datensatz an beiden Stellen, gewinnt die neuere Fassung.')])
          ])
        ]),
        buttons: [{ label: 'Abbrechen', value: null }, { label: 'Zusammenführen', value: 'merge' }, { label: 'Ordnerdaten verwenden', value: 'adopt', primary: true }]
      });
      if (!v) return false;
      mode = v;
    }

    if ((localHas || BF.state.templates.length) && mode !== 'init') await BF.createAutoBackup('Vor Verbindung mit Datenordner „' + d.name + '“');
    cfg = { id: 'share', handle: d, name: d.name, pcId: (cfg && cfg.pcId) || BF.uid('pc'), since: Date.now() };
    known = {}; pending = {}; pendingClear = {}; sigSeen = {}; sharedJson = '';
    await saveCfg().catch(function (e) { console.warn('Ordner-Zugriff kann nicht gespeichert werden', e); });
    dir = d;
    try {
      await writeReadme(d);
      if (mode === 'init' || mode === 'merge') await pushLocal(d, mode === 'merge');
      startConnected(d);
      var res = await Share.sync({ adopt: true });
      if (!res) return false;
      if (mode === 'init' || mode === 'merge') { sharedJson = ''; await writeSettings(BF.state.settings); }
    } catch (e) { failed(e); return false; }
    await refreshAll();
    dailyBackup().catch(function () {});
    signal();
    BF.toast('Gemeinsamer Datenordner „' + d.name + '“ verbunden', 'ok');
    return true;
  };

  /* lokale Daten in den Ordner schreiben; bei merge nur, wenn lokal neuer oder im Ordner fehlend */
  async function pushLocal(d, merge) {
    for (var i = 0; i < STORES.length; i++) {
      var store = STORES[i], local = await raw.getAll(store), sd = await d.getDirectoryHandle(DIRS[store], { create: true });
      for (var j = 0; j < local.length; j++) {
        var rec = local[j];
        if (merge) {
          var other = null;
          try { other = JSON.parse((await readText(sd, fname(rec.id))).text); } catch (e) { other = null; }
          if (other && stamp(other) >= stamp(rec)) continue;
        }
        await writeText(sd, fname(rec.id), JSON.stringify(rec));
      }
    }
  }

  /* Verbindung trennen: Daten bleiben im Ordner, dieser PC arbeitet wieder nur lokal */
  Share.disconnect = async function () {
    if (timer) clearInterval(timer);
    timer = null; dir = null; cfg = null;
    known = {}; pending = {}; pendingClear = {}; sigSeen = {}; sharedJson = '';
    await raw.del('settings', 'share').catch(function () {});
    await raw.del('settings', 'shareMeta').catch(function () {});
    setStatus('off');
  };
})();
