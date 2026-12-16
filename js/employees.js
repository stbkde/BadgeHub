/* BadgeHub – Mitarbeiterverwaltung */
(function () {
  var M = {};
  BF.Employees = M;
  var root;

  M.init = function () {
    root = BF.$('#view-employees');
    var later = BF.coalesce(function () { if (root.classList.contains('active')) M.refresh(); });
    BF.bus.on('data', later);
    BF.bus.on('templates', later);
  };

  M.filterDept = function (deptId, extra) { getView().setSide(deptId, extra); };


  var KEY_SVG = '<svg class="i" viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg>';
  function keyIco(e) { return BF.h('span', { class: 'key-ico', title: 'Zugangsdaten hinterlegt: ' + e.login, html: KEY_SVG }); }

  M.validity = function (e) {
    if ((e.status || 'aktiv') === 'ausgeschieden') return { cls: 'err', text: BF.isContractor(e) ? 'beendet' : 'ausgeschieden' };
    if (e.validFrom && e.validFrom > BF.todayISO()) return { cls: 'warn', text: 'ab ' + BF.formatDate(e.validFrom) };
    if (e.validUntil && e.validUntil < BF.todayISO()) return { cls: 'warn', text: 'abgelaufen' };
    if (e.validUntil) {
      var days = (new Date(e.validUntil) - new Date(BF.todayISO())) / 864e5;
      if (days <= 30) return { cls: 'warn', text: 'läuft ab' };
    }
    return { cls: 'ok', text: 'aktiv' };
  };

  /* Fotobereich für Bearbeiten-Dialoge (Upload, Webcam, Zwischenablage, Strg+V, Drag & Drop) */
  M.photoBox = function (e) {
    var photoBox = BF.h('div', { style: 'width:170px;flex:none;text-align:center' });
    function renderPhoto() {
      photoBox.innerHTML = '';
      photoBox.appendChild(e.photo ? BF.h('img', { src: e.photo, style: 'width:150px;height:200px;object-fit:cover;border-radius:6px;background:var(--panel-2);display:block;margin:0 auto 8px' })
        : BF.h('div', { style: 'width:150px;height:200px;border-radius:6px;background:var(--panel-2);display:grid;place-items:center;text-align:center;margin:0 auto 8px;color:var(--muted)', html: '<span>Kein Foto<br><small style="font-size:11px">Strg+V fügt ein Bild<br>aus der Zwischenablage ein</small></span>'}));
      photoBox.appendChild(BF.h('div', { style: 'display:flex;flex-direction:column;gap:5px' }, [
        BF.h('button', { class: 'btn small', text: '📁 Foto hochladen', onclick: function () { BF.Photo.upload().then(function (d) { if (d) { e.photo = d; renderPhoto(); } }); } }),
        BF.h('button', { class: 'btn small', text: '📷 Webcam', onclick: function () { BF.Photo.webcam().then(function (d) { if (d) { e.photo = d; renderPhoto(); } }); } }),
        BF.h('button', { class: 'btn small', text: '📋 Aus Zwischenablage', title: 'Bild aus der Zwischenablage einfügen (oder einfach Strg+V drücken)', onclick: function () { BF.Photo.fromClipboard().then(function (d) { if (d) { e.photo = d; renderPhoto(); } }); } }),
        e.photo ? BF.h('button', { class: 'btn small', text: '✂ Neu zuschneiden', onclick: function () { BF.Photo.crop(e.photo).then(function (d) { if (d) { e.photo = d; renderPhoto(); } }); } }) : null,
        e.photo ? BF.h('button', { class: 'btn small danger', text: 'Foto entfernen', onclick: function () { e.photo = ''; renderPhoto(); } }) : null
      ]));
    }
    renderPhoto();
    photoBox.addEventListener('dragover', function (ev) { ev.preventDefault(); });
    // Strg+V mit einem Bild in der Zwischenablage setzt das Foto (Text-Einfügen bleibt normal)
    var onPaste = function (ev) {
      var mods = document.querySelectorAll('.modal-back');
      if (mods.length && !mods[mods.length - 1].contains(photoBox)) return;
      var f = BF.Photo.imageFromPaste(ev);
      if (!f) return;
      ev.preventDefault();
      BF.Photo.upload(f).then(function (d) { if (d) { e.photo = d; renderPhoto(); } });
    };
    photoBox.addEventListener('drop', function (ev) {
      ev.preventDefault(); var f = ev.dataTransfer.files[0];
      if (f && /^image\//.test(f.type)) BF.Photo.upload(f).then(function (d) { if (d) { e.photo = d; renderPhoto(); } });
    });

    return {
      el: photoBox,
      attach: function () { document.addEventListener('paste', onPaste); },
      detach: function () { document.removeEventListener('paste', onPaste); }
    };
  };

  /* Ansicht: Abteilungen links, Liste, Detailspalte mit Ausweisvorschau und Direktdruck */
  var view = null;
  function getView() {
    if (view) return view;
    var PV = BF.PeopleView;
    view = PV.create({
      kind: 'mitarbeiter', root: root, title: 'Mitarbeiter', plural: 'Mitarbeitern', tplHint: 'mitarbeit',
      defaultTplId: function () { return BF.state.settings.defaultTemplateId; },
      items: function () { return BF.employeesOnly(); },
      sideTitle: 'Abteilungen', allLabel: 'Alle Mitarbeiter',
      side: function (all) {
        var cnt = {}, none = 0;
        all.forEach(function (e) { if (e.deptId && BF.deptById(e.deptId)) cnt[e.deptId] = (cnt[e.deptId] || 0) + 1; else none++; });
        var items = BF.sortedDepts().map(function (d) { return { key: d.id, label: d.name, count: cnt[d.id] || 0, color: d.color || '#9aa6b4' }; });
        if (none) items.push({ key: '_none', label: 'Ohne Abteilung', count: none, color: '#c3ccd6' });
        return items;
      },
      matchSide: function (e, key) { return key === '_none' ? !(e.deptId && BF.deptById(e.deptId)) : e.deptId === key; },
      hay: function (e) { var d = BF.deptById(e.deptId); return [e.firstName, e.lastName, e.number, d ? d.name : '', d ? d.short : '', e.company, e.role, e.login].join(' '); },
      searchPh: 'Suchen: Name, Nummer, Funktion …',
      newLabel: 'Neuer Mitarbeiter',
      rowColor: function (e) { var d = BF.deptById(e.deptId); return d && d.color; },
      columns: [
        { k: 'lastName', l: 'Name', clip: 45, cell: function (e) { return BF.h('div', { class: 'who' }, [PV.avatar(e, 36), BF.h('div', {}, [BF.h('b', { text: (e.lastName || '') + (e.firstName ? ', ' + e.firstName : '') }, e.login ? [keyIco(e)] : null), BF.h('small', { class: 'muted', text: e.role || e.company || '' })])]); } },
        { k: 'number', l: 'Nr.', cls: 'mono', cell: function (e) { return e.number || ''; } },
        { k: 'dept', l: 'Abteilung', sortVal: function (e) { return (BF.deptById(e.deptId) || {}).name || ''; }, cell: function (e) { return PV.deptChip(BF.deptById(e.deptId)); } },
        { k: 'entryDate', l: 'Eintritt', cls: 'opt', cell: function (e) { return BF.formatDate(e.entryDate) || '—'; } },
        { k: 'validUntil', l: 'Gültig bis', cls: 'opt', cell: function (e) { return BF.formatDate(e.validUntil) || '—'; } },
        { k: 'status', l: 'Status', sortVal: function (e) { return M.validity(e).text; }, cell: function (e) { return PV.statusPill(e); } },
        { k: 'lastPrinted', l: 'Zuletzt gedruckt', cls: 'muted', sortVal: function (e) { return String(e.lastPrinted || 0).padStart(15, '0'); }, cell: function (e) { return BF.h('span', { title: e.lastPrinted ? BF.formatDateTime(e.lastPrinted) : '', text: PV.relTime(e.lastPrinted) }); } }
      ],
      subtitle: function (e) { var d = BF.deptById(e.deptId); return [e.role, d ? d.name : '', e.company].filter(Boolean).join(' · '); },
      facts: function (e) {
        return [['Nummer', BF.h('span', { class: 'mono', text: e.number || '—' })], ['Eintritt', BF.formatDate(e.entryDate) || '—'],
          ['Gültig bis', e.validUntil ? BF.formatDate(e.validUntil) : 'unbegrenzt'], ['Login', e.login || '—'], ['Zuletzt gedruckt', e.lastPrinted ? BF.formatDateTime(e.lastPrinted) : 'noch nie']]
          .concat(e.note ? [['Notiz', e.note, true]] : []);
      },
      onEdit: function (id) { return M.edit(id); },
      onRemove: function (id) { M.remove(id); },
      csvImport: function () { BF.Exchange.importCSV(); },
      csvExport: function (list) { BF.Exchange.exportCSV(list); },
      emptyText: 'Noch keine Mitarbeiter angelegt. Legen Sie einen neuen Mitarbeiter an, importieren Sie eine CSV-Datei oder laden Sie eine .badgehub-Datei unter „Daten & Einstellungen“ (Zahnrad oben rechts).',
      bulk: function (ids, bar, clear) {
        var deptSel = BF.select([{ value: '', label: 'Abteilung ändern …' }].concat(BF.sortedDepts().map(function (d) { return { value: d.id, label: d.name }; })), '');
        deptSel.onchange = function () {
          if (!deptSel.value) return;
          Promise.all(ids.map(BF.empById).filter(Boolean).map(function (e) { e.deptId = deptSel.value; return BF.saveEmp(e); })).then(function () { BF.toast('Abteilung geändert', 'ok'); });
        };
        bar.appendChild(deptSel);
        bar.appendChild(PV.btn('btn small', null, 'Als ausgeschieden markieren', function () {
          clear(); // verschwinden bei „Nur aktive“ aus der Liste, sollen aber nicht unsichtbar ausgewählt bleiben
          Promise.all(ids.map(BF.empById).filter(Boolean).map(function (e) { e.status = 'ausgeschieden'; return BF.saveEmp(e); })).then(function () { BF.toast('Status geändert', 'ok'); });
        }));
        bar.appendChild(PV.btn('btn small danger', 'trash', 'Löschen', function () {
          BF.confirm('Mitarbeiter löschen', ids.length + ' Mitarbeiter endgültig löschen?', 'Löschen', true).then(function (ok) {
            if (!ok) return;
            clear();
            Promise.all(ids.map(function (id) { return BF.deleteEmp(id); })).then(function () { BF.toast('Gelöscht', 'ok'); });
          });
        }));
      }
    });
    return view;
  }
  M.render = function () { getView().render(); };
  M.refresh = function () { getView().refresh(); };
  M.filtered = function () { return getView().filtered(); };
  M.printSelected = function () { getView().printSelected(); };

  M.remove = function (id) {
    var e = BF.empById(id); if (!e) return;
    BF.confirm('Mitarbeiter löschen', BF.empName(e) + (e.number ? ' (' + e.number + ')' : '') + ' endgültig löschen? Tipp: Statt löschen kann der Status auf „ausgeschieden“ gesetzt werden.', 'Löschen', true).then(function (ok) {
      if (ok) BF.deleteEmp(id).then(function () { BF.toast('Mitarbeiter gelöscht', 'ok'); });
    });
  };

  /* ---------- Bearbeiten-Dialog ---------- */
  M.edit = function (id) {
    var orig = id ? BF.empById(id) : null;
    var e = orig ? BF.clone(orig) : { id: BF.uid('ma'), type: 'mitarbeiter', firstName: '', lastName: '', number: '', deptId: (view && view.state.side && view.state.side !== '_none') ? view.state.side : '', entryDate: '', validUntil: '', status: 'aktiv', company: '', role: '', photo: '', templateId: '', note: '', created: Date.now() };
    function inp(key, type) {
      var i = BF.h('input', { type: type || 'text', value: e[key] || '' });
      i.oninput = function () { e[key] = type === 'date' ? i.value : i.value; };
      return i;
    }
    var fn = inp('firstName'), ln = inp('lastName'), no = inp('number');
    no.addEventListener('input', function () { no.value = no.value.toUpperCase(); e.number = no.value.trim(); });
    no.placeholder = 'z. B. FD0001';
    var deptSel = BF.select([{ value: '', label: '— keine —' }].concat(BF.sortedDepts().map(function (d) { return { value: d.id, label: d.name + (d.short ? ' (' + d.short + ')' : '') }; })), e.deptId);
    deptSel.onchange = function () { e.deptId = deptSel.value; };
    var newDept = BF.h('button', { class: 'btn small', text: '＋', title: 'Neue Abteilung anlegen', onclick: function () {
      BF.prompt('Neue Abteilung', 'Name der Abteilung', '').then(function (n) {
        if (!n) return;
        BF.ensureDept(n).then(function (d) { deptSel.appendChild(BF.h('option', { value: d.id, text: d.name })); deptSel.value = d.id; e.deptId = d.id; });
      });
    } });
    var stat = BF.select([{ value: 'aktiv', label: 'Aktiv' }, { value: 'ausgeschieden', label: 'Ausgeschieden' }], e.status || 'aktiv');
    stat.onchange = function () { e.status = stat.value; };
    var note = BF.h('textarea', { rows: '2' }); note.value = e.note || ''; note.oninput = function () { e.note = note.value; };

    var login = inp('login'); login.autocomplete = 'off'; login.spellcheck = false; login.placeholder = 'z. B. max.mustermann';
    var pass = inp('password'); pass.autocomplete = 'off'; pass.spellcheck = false;
    var defPw = BF.state.settings.defaultPassword || '';
    pass.placeholder = defPw ? 'leer = Standard-Passwort (' + defPw + ')' : 'leer = Standard-Passwort (noch keins festgelegt)';
    var credBox = BF.h('fieldset', { class: 'cred-box' }, [
      BF.h('legend', { html: '<svg class="i" viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg> Zugangsdaten für Barcode/QR-Code' }),
      BF.h('div', { class: 'grid2' }, [BF.field('Login', login), BF.field('Passwort', pass)]),
      BF.h('p', { class: 'muted', style: 'font-size:12px;margin:2px 0 0', text: 'Wird nur gedruckt, wenn die Vorlage den Platzhalter {Zugangsdaten}, {Login} oder {Passwort} enthält.' })
    ]);

    var photo = M.photoBox(e);
    var photoBox = photo.el;

    var form = BF.h('div', { style: 'flex:1' }, [
      BF.h('div', { class: 'grid2' }, [BF.field('Vorname *', fn), BF.field('Nachname *', ln)]),
      BF.h('div', { class: 'grid2' }, [BF.field('Mitarbeiternummer *', no, 'Buchstaben und Ziffern, eindeutig'), BF.h('div', { class: 'field' }, [BF.h('span', { text: 'Abteilung' }), BF.h('div', { class: 'row' }, [deptSel, newDept])])]),
      BF.h('div', { class: 'grid3' }, [BF.field('Eintrittsdatum', inp('entryDate', 'date')), BF.field('Gültig bis', inp('validUntil', 'date')), BF.field('Status', stat)]),
      BF.h('div', { class: 'grid2' }, [BF.field(BF.Companies.all().length > 1 ? 'Firma als Text (Platzhalter {Firma})' : 'Firma (z. B. Unterfirma)', inp('company')), BF.field('Funktion / Position', inp('role'))]),
      BF.Companies.personField(e),
      credBox,
      BF.field('Notiz (wird nicht gedruckt)', note),
      orig ? BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Zuletzt geändert: ' + BF.formatDateTime(orig.modified) + (orig.lastPrinted ? ' · zuletzt gedruckt: ' + BF.formatDateTime(orig.lastPrinted) : '') }) : null
    ]);
    var body = BF.h('div', { class: 'row', style: 'align-items:flex-start;gap:18px' }, [photoBox, form]);
    return BF.dialog({
      title: orig ? 'Mitarbeiter bearbeiten' : 'Neuer Mitarbeiter', body: body, wide: true,
      onOpen: photo.attach, onClose: photo.detach,
      buttons: [{ label: 'Abbrechen', value: null }].concat(orig ? [] : [{ label: 'Speichern & neu', value: 'new' }]).concat([{ label: 'Speichern & drucken', value: 'print' }, { label: 'Speichern', value: 'save', primary: true }]),
      validate: function () {
        e.firstName = (e.firstName || '').trim(); e.lastName = (e.lastName || '').trim(); e.number = (e.number || '').trim().toUpperCase();
        if (!e.firstName || !e.lastName) return 'Bitte Vor- und Nachname eingeben.';
        if (!e.number) return 'Bitte eine Mitarbeiternummer eingeben.';
        if (!/^[A-Z0-9][A-Z0-9\-_.\/]*$/i.test(e.number)) return 'Die Mitarbeiternummer darf nur Buchstaben, Ziffern und - _ . / enthalten.';
        var dup = BF.empByNumber(e.number);
        if (dup && dup.id !== e.id) return 'Die Nummer ' + e.number + ' ist bereits an ' + BF.empName(dup) + ' vergeben.';
        if (e.validUntil && e.entryDate && e.validUntil < e.entryDate) return '„Gültig bis“ liegt vor dem Eintrittsdatum.';
        e.login = (e.login || '').trim();
        if (/[\t\r\n]/.test(e.login + (e.password || ''))) return 'Login und Passwort dürfen keine Tabulatoren oder Zeilenumbrüche enthalten.';
        return null;
      }
    }).then(function (v) {
      if (!v) return null;
      return BF.saveEmp(e).then(function () {
        BF.toast('Gespeichert: ' + BF.empName(e), 'ok');
        if (v === 'new') M.edit(null);
        if (v === 'print') {
          if (root.classList.contains('active')) { var vs = getView().state; vs.sel = e.id; vs.q = ''; vs.extra = ''; vs.side = ''; if ((e.status || 'aktiv') === 'ausgeschieden') vs.onlyActive = false; M.render(); setTimeout(M.printSelected, 60); }
          else { BF.App.show('print'); BF.Print.select(e.id); }
        }
        return e;
      });
    });
  };
})();
