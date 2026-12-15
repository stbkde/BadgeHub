/* BadgeHub – Datenaustausch zwischen PCs (.badgehub), CSV, Sicherungen */
(function () {
  var X = {};
  BF.Exchange = X;

  /* ---------- Export ---------- */
  X.exportDialog = function () {
    var all = BF.h('input', { type: 'checkbox', id: 'exp-all' }); all.checked = true;
    var withPhotos = BF.h('input', { type: 'checkbox' }); withPhotos.checked = true;
    var withTpl = BF.h('input', { type: 'checkbox' }); withTpl.checked = true;
    var onlyActive = BF.h('input', { type: 'checkbox' });
    var nEmp = BF.employeesOnly().length, nDl = BF.contractors().length;
    var allHint = BF.h('p', { class: 'muted', style: 'margin:4px 0 0 26px;font-size:13px', text: 'Mitarbeiter, Dienstleister, Fotos, Abteilungen, Vorlagen, Druckprotokoll und Einstellungen. Zum Sichern und Wiederherstellen: Beim Einlesen ersetzt die Datei normalerweise den ganzen Bestand.' });
    var partHint = BF.h('p', { class: 'muted', style: 'margin:0 0 8px;font-size:13px', text: 'Nur ausgewählte Daten, z. B. für einen PC ohne Zugriff auf den Datenordner. Beim Einlesen wird zusammengeführt: Neues kommt hinzu, der neuere Stand gewinnt.' });
    var part = BF.h('div', { class: 'exp-part' }, [
      partHint,
      BF.h('label', { class: 'chk', style: 'display:flex;margin-bottom:6px' }, [withPhotos, 'Fotos mitexportieren']),
      BF.h('label', { class: 'chk', style: 'display:flex;margin-bottom:6px' }, [withTpl, 'Vorlagen mitexportieren']),
      BF.h('label', { class: 'chk', style: 'display:flex;margin-bottom:6px' }, [onlyActive, 'Nur aktive Personen'])
    ]);
    function sync() { part.classList.toggle('hidden', all.checked); allHint.classList.toggle('hidden', !all.checked); }
    all.onchange = sync; sync();
    var body = BF.h('div', {}, [
      BF.h('div', { class: 'stat-row' }, [
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(nEmp) }), 'Mitarbeiter']),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(nDl) }), 'Dienstleister']),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(BF.state.departments.length) }), 'Abteilungen']),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(BF.state.templates.length) }), 'Vorlagen'])
      ]),
      BF.h('label', { class: 'chk', style: 'display:flex;font-weight:600' }, [all, 'Alles (Komplettsicherung)']),
      allHint,
      BF.h('div', { style: 'margin-top:12px' }, [part]),
      BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:10px', text: 'Einlesen unter Zahnrad ⚙ → „Import & Export“ → „Importieren…“ oder die Datei einfach ins BadgeHub-Fenster ziehen.' })
    ]);
    return BF.dialog({ title: 'Exportieren', body: body, noFocus: true, wide: true, buttons: [{ label: 'Abbrechen', value: null }, { label: '⬇ Exportieren', value: true, primary: true }] }).then(function (ok) {
      if (!ok) return;
      if (all.checked) return X.fullBackup();
      return X.exportData({ photos: withPhotos.checked, templates: withTpl.checked, onlyActive: onlyActive.checked });
    });
  };

  X.exportData = function (o) {
    o = o || {};
    var emps = BF.clone(BF.state.employees).filter(function (e) { return !o.onlyActive || (e.status || 'aktiv') === 'aktiv'; });
    if (!o.photos) emps.forEach(function (e) { delete e.photo; e._noPhoto = true; });
    var data = {
      format: 'badgeflow-daten', formatVersion: 1, app: 'BadgeHub',
      exported: Date.now(), source: BF.state.settings.pcName || '',
      departments: BF.clone(BF.state.departments), employees: emps,
      templates: o.templates ? BF.clone(BF.state.templates) : undefined
    };
    var name = 'BadgeHub_Daten_' + (BF.state.settings.pcName ? BF.safeFileName(BF.state.settings.pcName) + '_' : '') + BF.fileStamp() + '.badgehub';
    BF.download(name, JSON.stringify(data), 'application/json');
    BF.state.settings.lastExport = Date.now();
    BF.saveSettings();
    BF.App.checkReminder();
    BF.toast('Export erstellt: ' + name, 'ok');
  };

  /* Komplettsicherung inkl. Vorlagen, Druckprotokoll und Einstellungen */
  X.fullBackup = function () {
    return BF.snapshot(true).then(function (snap) {
      snap.app = 'BadgeHub'; snap.formatVersion = 1; snap.fullBackup = true;
      var name = 'BadgeHub_Sicherung_' + (BF.state.settings.pcName ? BF.safeFileName(BF.state.settings.pcName) + '_' : '') + BF.fileStamp() + '.badgehub';
      BF.download(name, JSON.stringify(snap), 'application/json');
      BF.state.settings.lastExport = Date.now();
      BF.saveSettings();
      BF.App.checkReminder();
      BF.toast('Komplettsicherung gespeichert: ' + name, 'ok');
    });
  };

  /* ---------- Import ---------- */
  X.pickImport = function () {
    return BF.pickFile('.badgehub,.badgeflow,.json').then(function (f) { if (f.length) return X.importFile(f[0]); });
  };

  X.importFile = function (file) {
    return BF.readFileText(file).then(function (txt) {
      var data;
      try { data = JSON.parse(txt); } catch (e) { throw new Error('Die Datei ist keine gültige BadgeHub-Datei.'); }
      if (data.format !== 'badgeflow-daten') throw new Error('Die Datei ist keine BadgeHub-Datendatei (.badgehub bzw. früher .badgeflow).');
      data.employees = (data.employees || []).filter(function (e) { return e && e.id; }).map(BF.cleanEmployee);
      data.departments = (data.departments || []).filter(function (d) { return d && d.id && d.name; });
      if (data.templates) data.templates = data.templates.filter(function (t) { return t && t.id && t.front && t.front.elements; }).map(function (t) {
        if (!t.back) t.back = { bg: '#ffffff', bgImage: '', elements: [], enabled: false };
        t.back.elements = t.back.elements || [];
        return BF.cleanTemplate(t);
      });
      return X.importData(data, file.name);
    }).catch(function (e) { BF.toast(e.message, 'err'); });
  };

  var FIELDS = [['firstName', 'Vorname'], ['lastName', 'Nachname'], ['_dept', 'Abteilung'], ['entryDate', 'Eintritt'], ['validUntil', 'Gültig bis'], ['status', 'Status'], ['company', 'Firma'], ['role', 'Funktion'], ['type', 'Typ'], ['contact', 'Ansprechpartner'], ['area', 'Einsatzbereich'], ['validFrom', 'Gültig ab'], ['companyStreet', 'Straße Firma'], ['companyCity', 'PLZ/Ort Firma'], ['companyPhone', 'Telefon Firma'], ['login', 'Login'], ['password', 'Passwort'], ['photo', 'Foto']];

  function analyse(data) {
    var inDepts = data.departments || [];
    var inDeptById = {};
    inDepts.forEach(function (d) { inDeptById[d.id] = d; });
    function inDeptName(e) { var d = inDeptById[e.deptId]; return d ? d.name : ''; }
    function localDeptName(e) { var d = BF.deptById(e.deptId); return d ? d.name : ''; }
    var rows = [];
    var seen = {};
    (data.employees || []).forEach(function (inc) {
      var no = String(inc.number || '').trim().toUpperCase();
      if (!no || seen[no]) return;
      seen[no] = 1;
      var loc = BF.empByNumber(no);
      var row = { inc: inc, loc: loc, no: no, diffs: [] };
      if (!loc) { row.kind = 'new'; }
      else {
        FIELDS.forEach(function (f) {
          if (f[0] === 'photo' && inc._noPhoto) return;
          var a = f[0] === '_dept' ? localDeptName(loc) : f[0] === 'type' ? (loc.type || 'mitarbeiter') : (loc[f[0]] || '');
          var b = f[0] === '_dept' ? inDeptName(inc) : f[0] === 'type' ? (inc.type || 'mitarbeiter') : (inc[f[0]] || '');
          if (String(a) !== String(b)) row.diffs.push(f[1]);
        });
        if (!row.diffs.length) row.kind = 'same';
        else if ((inc.modified || 0) > (loc.modified || 0)) row.kind = 'newer';
        else row.kind = 'conflict';
      }
      row.apply = row.kind === 'new' || row.kind === 'newer';
      rows.push(row);
    });
    var localOnly = BF.state.employees.filter(function (e) { return !seen[String(e.number || '').trim().toUpperCase()]; });
    var tplRows = (data.templates || []).map(function (t) {
      var loc = BF.tplById(t.id) || BF.tplByName(t.name);
      var kind = !loc ? 'new' : ((t.modified || 0) > (loc.modified || 0) ? 'newer' : ((t.modified || 0) === (loc.modified || 0) ? 'same' : 'older'));
      return { inc: t, loc: loc, kind: kind };
    });
    return { rows: rows, localOnly: localOnly, tplRows: tplRows, inDeptById: inDeptById, inDeptName: inDeptName };
  }

  X.importData = function (data, fileName) {
    var a = analyse(data);
    var cnt = function (k) { return a.rows.filter(function (r) { return r.kind === k; }).length; };
    var mode = BF.h('select', { style: 'width:auto' });
    mode.appendChild(BF.h('option', { value: 'merge', text: 'Zusammenführen (über Mitarbeiternummer, neuerer Stand gewinnt)' }));
    mode.appendChild(BF.h('option', { value: 'replace', text: 'Ersetzen (lokalen Bestand komplett durch die Datei ersetzen)' }));
    if (data.fullBackup) mode.value = 'replace';
    var withTpl = BF.h('input', { type: 'checkbox' }); withTpl.checked = a.tplRows.length > 0;
    var tableBox = BF.h('div', { class: 'imp-table' });
    var filterSel = BF.select([{ value: 'changes', label: 'Nur Neue, Geänderte und Konflikte' }, { value: 'all', label: 'Alle' }], 'changes');
    filterSel.style.width = 'auto';
    var KIND = { 'new': ['Neu', 'ok'], newer: ['Aktualisierung', 'ok'], conflict: ['Konflikt: lokal neuer', 'warn'], same: ['Unverändert', ''] };
    function renderTable() {
      tableBox.innerHTML = '';
      var t = BF.h('table');
      t.appendChild(BF.h('tr', {}, ['Übernehmen', 'Art', 'Nr.', 'Name', 'Abteilung / Firma', 'Unterschiede', 'Stand Datei', 'Stand lokal'].map(function (h) { return BF.h('th', { text: h }); })));
      var list = a.rows.filter(function (r) { return filterSel.value === 'all' || r.kind !== 'same'; });
      list.forEach(function (r) {
        var cb = BF.h('input', { type: 'checkbox' }); cb.checked = r.apply; cb.disabled = r.kind === 'same' || mode.value === 'replace';
        cb.onchange = function () { r.apply = cb.checked; };
        t.appendChild(BF.h('tr', {}, [
          BF.h('td', {}, [cb]),
          BF.h('td', {}, [BF.h('span', { class: 'pill ' + KIND[r.kind][1], text: KIND[r.kind][0] })]),
          BF.h('td', { text: r.no }),
          BF.h('td', { text: BF.empName(r.inc) }),
          BF.h('td', { text: r.inc.type === 'dienstleister' ? 'Dienstleister · ' + (r.inc.company || '') : a.inDeptName(r.inc) }),
          BF.h('td', { text: r.diffs.join(', ') }),
          BF.h('td', { text: BF.formatDateTime(r.inc.modified) }),
          BF.h('td', { text: r.loc ? BF.formatDateTime(r.loc.modified) : '—' })
        ]));
      });
      if (!list.length) t.appendChild(BF.h('tr', {}, [BF.h('td', { colspan: '8', class: 'muted', text: 'Keine Unterschiede – alles bereits auf diesem Stand.' })]));
      tableBox.appendChild(t);
    }
    mode.onchange = renderTable; filterSel.onchange = renderTable;
    renderTable();
    var tplNew = a.tplRows.filter(function (r) { return r.kind === 'new' || r.kind === 'newer'; }).length;
    var body = BF.h('div', {}, [
      BF.h('p', { text: 'Datei: ' + fileName + ' · erstellt ' + BF.formatDateTime(data.exported) + (data.source ? ' auf „' + data.source + '“' : '') }),
      BF.h('div', { class: 'stat-row' }, [
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(cnt('new')) }), 'neu']),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(cnt('newer')) }), 'aktualisiert']),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(cnt('conflict')) }), 'Konflikte']),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(cnt('same')) }), 'unverändert']),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(a.localOnly.length) }), 'nur auf diesem PC'])
      ]),
      BF.field('Vorgehen', mode),
      cnt('conflict') ? BF.h('div', { class: 'notice warn', text: 'Konflikte: Der Eintrag auf diesem PC wurde später geändert als der in der Datei. Standardmäßig bleibt der lokale Stand erhalten – zum Überschreiben anhaken.' }) : null,
      BF.h('div', { class: 'row', style: 'margin-bottom:6px' }, [BF.h('span', { class: 'muted', text: 'Anzeigen:' }), filterSel]),
      tableBox,
      a.tplRows.length ? BF.h('label', { class: 'chk', style: 'display:flex;margin-top:10px' }, [withTpl, 'Vorlagen übernehmen (' + a.tplRows.length + ' in der Datei, davon ' + tplNew + ' neu oder neuer)']) : null,
      BF.h('div', { class: 'notice', text: 'Vor dem Import wird automatisch eine Sicherung des aktuellen Stands angelegt (wiederherstellbar unter Zahnrad ⚙ oben rechts → „Sicherung“).' })
    ]);
    return BF.dialog({ title: 'Daten importieren – Vorschau', body: body, xwide: true, buttons: [{ label: 'Abbrechen', value: null }, { label: 'Import ausführen', value: true, primary: true }] }).then(function (ok) {
      if (!ok) return;
      if (mode.value === 'replace') {
        var shared = BF.Share.configured();
        return BF.confirm('Bestand ersetzen', 'Alle Mitarbeiter und Abteilungen ' + (shared ? 'im gemeinsamen Datenordner' : 'auf diesem PC') + (withTpl.checked ? ' sowie die Vorlagen' : '') + ' werden durch den Inhalt der Datei ersetzt.' + (shared ? ' Das betrifft alle PCs, die mit diesem Ordner arbeiten.' : '') + ' Fortfahren?', 'Ersetzen', true).then(function (ok2) {
          if (ok2) return apply(data, a, 'replace', withTpl.checked, fileName);
        });
      }
      return apply(data, a, 'merge', withTpl.checked, fileName);
    });
  };

  /* Einstellungen aus einer Komplettsicherung übernehmen (nur die gemeinsamen, nicht den Druckerversatz dieses PCs).
     Besucherzähler gehen nie zurück, damit keine Besuchernummer doppelt vergeben wird. */
  function restoreSettings(src, withTpl) {
    if (!src) return Promise.resolve();
    var s = BF.state.settings;
    var keys = (BF.Share.SHARED_KEYS || []).filter(function (k) { return withTpl || !/TemplateId$|^visitorCounters$/.test(k); });
    keys.forEach(function (k) {
      if (src[k] === undefined) return;
      if (k === 'visitorCounters') {
        var cur = s.visitorCounters || {}, out = BF.clone(src.visitorCounters || {});
        Object.keys(cur).forEach(function (id) {
          if (!out[id]) out[id] = cur[id];
          else out[id].next = Math.max(out[id].next || 1, cur[id].next || 1);
        });
        s.visitorCounters = out;
      } else s[k] = BF.clone(src[k]);
    });
    if (src.exportReminderDays !== undefined) s.exportReminderDays = src.exportReminderDays;
    return BF.saveSettings();
  }
  X._restoreSettings = restoreSettings;

  function apply(data, a, mode, withTpl, fileName) {
    return BF.createAutoBackup('Vor Import von ' + fileName).then(function () {
      var DB = BF.DB;
      if (mode === 'replace') {
        var depts = (data.departments || []).map(function (d) { return d; });
        var emps = (data.employees || []).map(function (e) {
          if (e._noPhoto) { var l = BF.empByNumber(e.number); if (l && l.photo) e.photo = l.photo; }
          delete e._noPhoto; return e;
        });
        var p = [DB.clear('employees'), DB.clear('departments')];
        if (withTpl && data.templates) p.push(DB.clear('templates'));
        return Promise.all(p).then(function () {
          var q = [DB.putMany('departments', depts), DB.putMany('employees', emps)];
          if (withTpl && data.templates) q.push(DB.putMany('templates', data.templates));
          if (data.printlog && data.printlog.length) q.push(DB.putMany('printlog', data.printlog));
          return Promise.all(q);
        }).then(function () {
          return data.fullBackup ? restoreSettings(data.settings, withTpl && !!data.templates) : null;
        }).then(function () { return { emp: emps.length }; });
      }
      // Zusammenführen: Vorlagen-IDs der Datei auf lokale IDs abbilden
      var tplMap = {};
      var tplOps = [];
      a.tplRows.forEach(function (r) {
        if (r.loc) { tplMap[r.inc.id] = r.loc.id; if (withTpl && r.kind === 'newer') { var t = BF.clone(r.inc); t.id = r.loc.id; tplOps.push(t); } }
        else if (withTpl) { var t2 = BF.clone(r.inc); if (BF.tplById(t2.id)) t2.id = BF.uid('tpl'); tplMap[r.inc.id] = t2.id; tplOps.push(t2); }
      });
      function mapTpl(id) { return id ? (tplMap[id] || (BF.tplById(id) ? id : '')) : ''; }
      // Abteilungen zuordnen
      var deptMap = {};
      var deptOps = [];
      (data.departments || []).forEach(function (d) {
        var loc = BF.deptById(d.id) || BF.deptByName(d.name);
        if (!loc) {
          var nd = BF.clone(d);
          nd.templateId = mapTpl(nd.templateId);
          BF.state.departments.push(nd); deptOps.push(nd); deptMap[d.id] = nd.id;
        } else {
          deptMap[d.id] = loc.id;
          if ((d.modified || 0) > (loc.modified || 0)) {
            var clash = BF.deptByName(d.name);
            if (!clash || clash.id === loc.id) loc.name = d.name;
            loc.short = d.short; loc.color = d.color; loc.modified = d.modified;
            if (mapTpl(d.templateId)) loc.templateId = mapTpl(d.templateId);
            deptOps.push(loc);
          }
        }
      });
      var empOps = [];
      a.rows.forEach(function (r) {
        if (!r.apply || r.kind === 'same') return;
        var n = BF.clone(r.inc);
        var noPhoto = n._noPhoto; delete n._noPhoto;
        n.deptId = deptMap[n.deptId] || (BF.deptById(n.deptId) ? n.deptId : '');
        n.templateId = mapTpl(n.templateId);
        if (r.loc) {
          n.id = r.loc.id;
          if (noPhoto) n.photo = r.loc.photo;
          if (!n.lastPrinted || (r.loc.lastPrinted || 0) > n.lastPrinted) n.lastPrinted = r.loc.lastPrinted;
          var i = BF.state.employees.indexOf(r.loc); BF.state.employees[i] = n;
        } else {
          if (BF.empById(n.id)) n.id = BF.uid(n.type === 'dienstleister' ? 'dl' : 'ma');
          BF.state.employees.push(n);
        }
        empOps.push(n);
      });
      return Promise.all([DB.putMany('departments', deptOps), DB.putMany('employees', empOps), DB.putMany('templates', tplOps)]).then(function () {
        return { emp: empOps.length, dept: deptOps.length, tpl: tplOps.length };
      });
    }).then(function (res) {
      return BF.loadState().then(function () {
        BF.bus.emit('data'); BF.bus.emit('templates');
        BF.toast('Import abgeschlossen: ' + res.emp + ' Mitarbeiter übernommen', 'ok');
        if (BF.App.current() === 'data') BF.App.renderData();
        return res;
      });
    }).catch(function (e) { console.error(e); return BF.alert('Import fehlgeschlagen', e.message).then(function () { return null; }); });
  }

  /* Wiederherstellen einer automatischen Sicherung */
  X.restoreBackup = function (b) {
    return BF.confirm('Sicherung wiederherstellen', 'Den Stand vom ' + BF.formatDateTime(b.time) + ' (' + b.counts.employees + ' Mitarbeiter, ' + b.counts.departments + ' Abteilungen, ' + b.counts.templates + ' Vorlagen) wiederherstellen?' + (BF.Share.configured() ? ' Das ersetzt die Daten im gemeinsamen Datenordner für alle PCs.' : '') + ' Der aktuelle Stand wird vorher ebenfalls gesichert.', 'Wiederherstellen', true).then(function (ok) {
      if (!ok) return;
      var d = b.data;
      return BF.createAutoBackup('Vor Wiederherstellung').then(function () {
        return Promise.all([BF.DB.clear('employees'), BF.DB.clear('departments'), BF.DB.clear('templates')]);
      }).then(function () {
        return Promise.all([BF.DB.putMany('employees', d.employees || []), BF.DB.putMany('departments', d.departments || []), BF.DB.putMany('templates', d.templates || [])]);
      }).then(BF.loadState).then(function () { return restoreSettings(d.settings, true); }).then(function () {
        BF.bus.emit('data'); BF.bus.emit('templates');
        BF.toast('Sicherung wiederhergestellt', 'ok');
        BF.App.renderData();
      });
    });
  };

  /* ---------- CSV ---------- */
  var CSV_COLS = [
    ['number', 'Mitarbeiternummer', ['mitarbeiternummer', 'personalnummer', 'nummer', 'nr', 'pnr', 'ausweisnummer', 'id']],
    ['firstName', 'Vorname', ['vorname', 'firstname']],
    ['lastName', 'Nachname', ['nachname', 'name', 'familienname', 'lastname']],
    ['_dept', 'Abteilung', ['abteilung', 'bereich', 'kostenstelle', 'department']],
    ['entryDate', 'Eintrittsdatum', ['eintrittsdatum', 'eintritt', 'eintrittam', 'beginn']],
    ['validUntil', 'GueltigBis', ['gueltigbis', 'gültigbis', 'gultigbis', 'gueltig', 'ablaufdatum', 'befristetbis']],
    ['status', 'Status', ['status']],
    ['company', 'Firma', ['firma', 'unternehmen', 'company']],
    ['role', 'Funktion', ['funktion', 'position', 'taetigkeit', 'tätigkeit']],
    ['login', 'Login', ['login', 'benutzername', 'benutzer', 'anmeldename', 'anmeldung', 'username', 'user', 'kennung']],
    ['password', 'Passwort', ['passwort', 'kennwort', 'password', 'pw']]
  ];

  var CSV_COLS_DL = [
    ['number', 'Ausweisnummer', ['ausweisnummer', 'nummer', 'nr', 'mitarbeiternummer', 'id']],
    ['firstName', 'Vorname', ['vorname', 'firstname']],
    ['lastName', 'Nachname', ['nachname', 'name', 'familienname', 'lastname']],
    ['company', 'Firma', ['firma', 'unternehmen', 'company', 'dienstleister']],
    ['contact', 'Ansprechpartner', ['ansprechpartner', 'kontakt', 'betreuer']],
    ['area', 'Einsatzbereich', ['einsatzbereich', 'taetigkeit', 'tätigkeit', 'bereich', 'einsatz']],
    ['companyStreet', 'FirmaStrasse', ['firmastrasse', 'firmastrae', 'strasse', 'strae', 'anschrift', 'adresse']],
    ['companyCity', 'FirmaPLZOrt', ['firmaplzort', 'firmaort', 'plzort', 'ort', 'plz ort']],
    ['companyPhone', 'FirmaTelefon', ['firmatelefon', 'telefon', 'tel', 'telefonnummer']],
    ['validFrom', 'GueltigAb', ['gueltigab', 'gültigab', 'gultigab', 'ab', 'von', 'beginn']],
    ['validUntil', 'GueltigBis', ['gueltigbis', 'gültigbis', 'gultigbis', 'bis', 'ablaufdatum', 'befristetbis']],
    ['status', 'Status', ['status']]
  ];
  function colsFor(type) { return type === 'dienstleister' ? CSV_COLS_DL : CSV_COLS; }
  var DATE_KEYS = ['entryDate', 'validUntil', 'validFrom'];

  function csvEsc(v) {
    v = v == null ? '' : String(v);
    return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  X.exportCSV = function (list, type) {
    var cols = colsFor(type);
    list = list || (type === 'dienstleister' ? BF.contractors() : BF.employeesOnly());
    var lines = [cols.map(function (c) { return c[1]; }).join(';')];
    list.forEach(function (e) {
      var d = BF.deptById(e.deptId);
      lines.push(cols.map(function (c) {
        if (c[0] === '_dept') return csvEsc(d ? d.name : '');
        if (c[0] === 'validUntil' && e.validUnlimited && !e.validUntil) return 'unbegrenzt';
        if (DATE_KEYS.indexOf(c[0]) >= 0) return csvEsc(BF.formatDate(e[c[0]]));
        if (c[0] === 'status') return csvEsc(e.status === 'ausgeschieden' ? (type === 'dienstleister' ? 'beendet' : 'ausgeschieden') : 'aktiv');
        return csvEsc(e[c[0]] || '');
      }).join(';'));
    });
    BF.download((type === 'dienstleister' ? 'Dienstleister_' : 'Mitarbeiter_') + BF.fileStamp() + '.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  };

  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    var first = text.split(/\r?\n/)[0] || '';
    var delim = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
    if ((first.match(/\t/g) || []).length > (first.match(new RegExp(delim, 'g')) || []).length) delim = '\t';
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row);
        row = [];
      } else cur += c;
    }
    row.push(cur);
    if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row);
    return rows;
  }

  X.importCSV = function (file, type) {
    type = type === 'dienstleister' ? 'dienstleister' : 'mitarbeiter';
    var CSV_COLS = colsFor(type);
    var p = file ? Promise.resolve([file]) : BF.pickFile('.csv,.txt');
    return p.then(function (files) {
      if (!files.length) return;
      return readCsvText(files[0]).then(function (txt) {
        var rows = parseCSV(txt);
        if (rows.length < 2) throw new Error('Die CSV-Datei enthält keine Datenzeilen.');
        var head = rows[0].map(function (h) { return BF.normalize(h).replace(/[^a-z0-9]/g, ''); });
        var map = {};
        CSV_COLS.forEach(function (c) {
          for (var i = 0; i < head.length; i++) if (c[2].indexOf(head[i]) >= 0 && !(i in map)) { map[i] = c[0]; break; }
        });
        var found = Object.keys(map).map(function (k) { return map[k]; });
        if ((type === 'mitarbeiter' && found.indexOf('number') < 0) || found.indexOf('lastName') < 0) throw new Error((type === 'mitarbeiter' ? 'Spalten „Mitarbeiternummer“ und „Nachname“' : 'Spalte „Nachname“') + ' nicht gefunden. Erwartete Kopfzeile: ' + CSV_COLS.map(function (c) { return c[1]; }).join(';'));
        var items = [];
        rows.slice(1).forEach(function (r) {
          var o = {};
          Object.keys(map).forEach(function (i) { o[map[i]] = (r[i] || '').trim(); });
          if (type === 'mitarbeiter' && !o.number) return;
          if (type === 'dienstleister' && !o.number && !o.lastName) return;
          o.number = (o.number || '').toUpperCase();
          // „unbegrenzt“ (auch unbefristet, dauerhaft, ohne) im Feld Gültig bis
          if (o.validUntil !== undefined && /^(unbegr|unbefrist|dauerh|ohne|unendl|-$)/i.test(o.validUntil)) { o.validUntil = ''; o._unlimited = true; }
          DATE_KEYS.forEach(function (k) { if (o[k] !== undefined) o[k] = BF.parseDate(o[k]); });
          if (o.status) o.status = /aus|inaktiv|ehemal|beend/i.test(o.status) ? 'ausgeschieden' : 'aktiv';
          items.push(o);
        });
        return csvPreview(items, files[0].name, type);
      });
    }).catch(function (e) { BF.alert('CSV-Import', e.message); });
  };

  function readCsvText(file) {
    // UTF-8 versuchen, bei Ersatzzeichen Windows-1252 (Excel-Standard) verwenden
    return file.arrayBuffer().then(function (buf) {
      var t = new TextDecoder('utf-8').decode(buf);
      if (t.indexOf('�') >= 0) t = new TextDecoder('windows-1252').decode(buf);
      return t;
    });
  }

  /* Nummer gehört zur jeweils anderen Gruppe (Mitarbeiter-CSV trifft Dienstleister oder umgekehrt)? */
  function otherType(e, type) { return !!e && BF.isContractor(e) !== (type === 'dienstleister'); }

  function csvPreview(items, fileName, type) {
    var nNew = 0, nUpd = 0, newDepts = {}, skipped = [], seenNo = {};
    var who = type === 'dienstleister' ? 'Dienstleister' : 'Mitarbeiter';
    // gleiche Nummer mehrfach in der Datei: die Zeilen werden zu einem Eintrag zusammengefasst (spätere Zellen gewinnen)
    items = items.filter(function (o) {
      if (!o.number) return true;
      if (seenNo[o.number]) { Object.keys(o).forEach(function (k) { if (o[k] !== '' && o[k] != null) seenNo[o.number][k] = o[k]; }); return false; }
      seenNo[o.number] = o; return true;
    });
    items = items.filter(function (o) {
      var e = o.number ? BF.empByNumber(o.number) : null;
      if (otherType(e, type)) { skipped.push(o.number); return false; }
      return true;
    });
    items.forEach(function (o) {
      if (o.number && BF.empByNumber(o.number)) nUpd++; else nNew++;
      if (o._dept && !BF.deptByName(o._dept)) newDepts[o._dept] = 1;
    });
    var nd = Object.keys(newDepts);
    var body = BF.h('div', {}, [
      BF.h('p', { text: 'Datei: ' + fileName }),
      BF.h('div', { class: 'stat-row' }, [
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(nNew) }), 'neue ' + who]),
        BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(nUpd) }), 'werden aktualisiert']),
        type === 'mitarbeiter' ? BF.h('div', { class: 'stat' }, [BF.h('b', { text: String(nd.length) }), 'neue Abteilungen']) : null
      ]),
      type === 'dienstleister' ? BF.h('p', { class: 'muted', text: 'Zeilen ohne Ausweisnummer bekommen automatisch die nächste freie Nummer (DL-…).' }) : null,
      nd.length ? BF.h('p', { text: 'Neu angelegt werden: ' + nd.join(', ') }) : null,
      skipped.length ? BF.h('div', { class: 'notice warn', text: skipped.length + ' Zeile(n) werden übersprungen, weil die Nummer schon ' + (type === 'dienstleister' ? 'einem Mitarbeiter' : 'einem Dienstleister') + ' gehört: ' + skipped.slice(0, 8).join(', ') + (skipped.length > 8 ? ' …' : '') }) : null,
      BF.h('p', { class: 'muted', text: 'Vorhandene Einträge (gleiche Nummer) werden mit den Werten aus der CSV aktualisiert; Fotos bleiben erhalten. Leere Zellen überschreiben nichts.' }),
      BF.h('div', { class: 'notice', text: 'Vorher wird automatisch eine Sicherung angelegt.' })
    ]);
    if (!items.length) return BF.alert('CSV importieren', 'Keine Zeile kann übernommen werden.' + (skipped.length ? ' Alle Nummern gehören ' + (type === 'dienstleister' ? 'Mitarbeitern.' : 'Dienstleistern.') : ''));
    return BF.dialog({ title: 'CSV importieren', body: body, buttons: [{ label: 'Abbrechen', value: null }, { label: 'Importieren', value: true, primary: true }] }).then(function (ok) {
      if (!ok) return;
      return BF.createAutoBackup('Vor CSV-Import ' + fileName).then(function () {
        var chain = Promise.resolve();
        nd.forEach(function (n) { chain = chain.then(function () { return BF.ensureDept(n); }); });
        return chain;
      }).then(function () {
        // Nummern aus der Datei vorab reservieren: eine automatisch vergebene DL-Nummer darf keine spätere Zeile treffen
        var taken = items.map(function (o) { return o.number; }).filter(Boolean);
        var byNo = {};
        var ops = items.map(function (o) {
          var e = o.number ? BF.empByNumber(o.number) : null;
          if (!o.number) { o.number = BF.nextContractorNumber(taken); taken.push(o.number); }
          if (!e && byNo[o.number]) e = byNo[o.number];
          if (!e) e = { id: BF.uid(type === 'dienstleister' ? 'dl' : 'ma'), type: type, number: o.number, firstName: '', lastName: '', deptId: '', entryDate: '', validUntil: '', status: 'aktiv', company: '', role: '', photo: '', templateId: '', created: Date.now() };
          Object.keys(o).forEach(function (k) {
            if (k === '_unlimited') { e.validUntil = ''; if (type === 'dienstleister') e.validUnlimited = true; }
            else if (k === 'validUntil' && o[k]) { e.validUntil = o[k]; e.validUnlimited = false; }
            else if (k === '_dept') { if (o._dept) { var d = BF.deptByName(o._dept); if (d) e.deptId = d.id; } }
            else if (o[k] !== '' && o[k] != null) e[k] = o[k];
          });
          byNo[e.number] = e;
          return e;
        });
        var now = Date.now();
        ops.forEach(function (e) {
          e.modified = now;
          var i = BF.state.employees.findIndex(function (x) { return x.id === e.id; });
          if (i >= 0) BF.state.employees[i] = e; else BF.state.employees.push(e);
        });
        return BF.DB.putMany('employees', ops).then(function () {
          BF.bus.emit('data');
          BF.toast(ops.length + ' ' + who + ' importiert', 'ok');
        });
      });
    });
  }

  X.csvTemplate = function () {
    var lines = [CSV_COLS.map(function (c) { return c[1]; }).join(';'), 'AB1001;Erika;Musterfrau;Verwaltung;01.04.2023;;aktiv;;Sachbearbeiterin;erika.musterfrau;'];
    BF.download('Mitarbeiter_Vorlage.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  };
})();
