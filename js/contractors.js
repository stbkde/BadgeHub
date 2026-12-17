/* BadgeHub – Dienstleisterverwaltung (eigene Ansicht, gemeinsamer Bestand mit type = 'dienstleister') */
(function () {
  var C = {};
  BF.Contractors = C;
  var root;

  C.init = function () {
    root = BF.$('#view-contractors');
    var later = BF.coalesce(function () { if (root.classList.contains('active')) C.refresh(); });
    BF.bus.on('data', later);
    BF.bus.on('templates', later);
  };
  C.filterCompany = function (c) { getView().setSide(c || ''); };

  function status(e) { return BF.Employees.validity(e); }

  /* Ansicht A: Firmen als Filterchips, Liste, Detailspalte mit Ausweisvorschau und Direktdruck */
  var view = null;
  function getView() {
    if (view) return view;
    var PV = BF.PeopleView;
    function tl(e) {
      if (e.validUnlimited) return BF.h('span', { text: (e.validFrom ? 'ab ' + BF.formatDate(e.validFrom) + ' · ' : '') + 'unbegrenzt gültig' });
      if (!e.validFrom || !e.validUntil) return BF.h('span', { text: (e.validFrom ? 'ab ' + BF.formatDate(e.validFrom) : '') + (e.validUntil ? ' bis ' + BF.formatDate(e.validUntil) : '') || '—' });
      var a = BF.localDate(e.validFrom), b = BF.localDate(e.validUntil), t = BF.localDate(BF.todayISO());
      var pct = Math.max(0, Math.min(100, (t - a) / Math.max(1, b - a) * 100)), left = Math.round((b - t) / 864e5);
      var v = BF.Employees.validity(e), colr = v.text === 'aktiv' ? '#2e9e5b' : v.text === 'läuft ab' ? '#e39b0b' : v.cls === 'err' || v.text === 'abgelaufen' ? '#c0392b' : '#9fb4c9';
      return BF.h('div', {}, [BF.h('div', { class: 'pv-timeline' }, [BF.h('span', { style: { width: pct + '%', background: colr } })]),
        BF.h('small', { class: 'muted', text: BF.formatDate(e.validFrom) + ' – ' + BF.formatDate(e.validUntil) + (left >= 0 && pct > 0 ? ' · noch ' + left + (left === 1 ? ' Tag' : ' Tage') : '') })]);
    }
    view = PV.create({
      kind: 'dienstleister', root: root, title: 'Dienstleister', plural: 'Dienstleistern', tplHint: 'dienstleist',
      defaultTplId: function () { return BF.state.settings.contractorTemplateId; },
      items: function () { return BF.contractors(); },
      chips: function (all) {
        var cnt = {}, none = 0;
        all.forEach(function (e) { var c = (e.company || '').trim(); if (c) cnt[c] = (cnt[c] || 0) + 1; else none++; });
        var items = Object.keys(cnt).sort(BF.collator.compare).map(function (c) { return { key: c, label: c, count: cnt[c] }; });
        if (none) items.push({ key: '_none', label: 'Ohne Firma', count: none });
        return items;
      },
      sideAction: function (key, list) {
        return PV.btn('btn small primary', 'print', 'Ganze Firma drucken (' + list.length + ')', function () { BF.App.show('print'); BF.Print.batch(list.map(function (e) { return e.id; }), 'dienstleister'); });
      },
      matchSide: function (e, key) { var c = (e.company || '').trim(); return key === '_none' ? !c : c === key; },
      hay: function (e) { return [e.firstName, e.lastName, e.number, e.company, e.area, e.contact].join(' '); },
      searchPh: 'Suchen: Name, Nummer, Firma, Einsatzbereich …',
      newLabel: 'Neuer Dienstleister',
      columns: [
        { k: 'lastName', l: 'Name', clip: 34, cell: function (e) { return BF.h('div', { class: 'who' }, [PV.avatar(e, 36), BF.h('div', {}, [BF.h('b', { text: (e.lastName || '') + (e.firstName ? ', ' + e.firstName : '') }), BF.h('small', { class: 'muted', text: e.contact ? 'Ansprechpartner ' + e.contact : '' })])]); } },
        { k: 'number', l: 'Ausweis-Nr.', cls: 'mono', cell: function (e) { return e.number || ''; } },
        { k: 'company', l: 'Firma', clip: 33, cell: function (e) { return e.company || '—'; } },
        { k: 'area', l: 'Einsatzbereich', cls: 'opt', clip: 33, cell: function (e) { return e.area || '—'; } },
        { k: 'validUntil', l: 'Gültig', cell: function (e) { return (e.validFrom ? BF.formatDate(e.validFrom) : '…') + ' – ' + (e.validUnlimited ? 'unbegrenzt' : e.validUntil ? BF.formatDate(e.validUntil) : '…'); } },
        { k: 'status', l: 'Status', sortVal: function (e) { return BF.Employees.validity(e).text; }, cell: function (e) { return PV.statusPill(e); } },
        { k: 'lastPrinted', l: 'Zuletzt gedruckt', cls: 'muted opt', sortVal: function (e) { return String(e.lastPrinted || 0).padStart(15, '0'); }, cell: function (e) { return BF.h('span', { title: e.lastPrinted ? BF.formatDateTime(e.lastPrinted) : '', text: PV.relTime(e.lastPrinted) }); } }
      ],
      subtitle: function (e) { return [e.company, e.area].filter(Boolean).join(' · '); },
      facts: function (e) {
        var addr = [e.companyStreet, e.companyCity, e.companyPhone].filter(Boolean).join(' · ');
        return [['Ausweis-Nr.', BF.h('span', { class: 'mono', text: e.number || '—' })], ['Einsatz', e.area || '—'],
          ['Ansprechpartner', e.contact || '—'], ['Zuletzt gedruckt', e.lastPrinted ? BF.formatDateTime(e.lastPrinted) : 'noch nie']]
          .concat(addr ? [['Firma', (e.company || '') + ' · ' + addr, true]] : [])
          .concat([['Gültigkeit', tl(e), true]])
          .concat(e.note ? [['Notiz', e.note, true]] : []);
      },
      onEdit: function (id) { return C.edit(id); },
      onRemove: function (id) { C.remove(id); },
      csvImport: function () { BF.Exchange.importCSV(null, 'dienstleister'); },
      csvExport: function (list) { BF.Exchange.exportCSV(list, 'dienstleister'); },
      emptyText: 'Noch keine Dienstleister angelegt. Mit „Neuer Dienstleister“ den ersten anlegen oder eine CSV-Liste importieren.',
      bulk: function (ids, bar, clear) {
        function each(fn, msg) { return Promise.all(ids.map(BF.empById).filter(Boolean).map(function (e) { fn(e); return BF.saveEmp(e); })).then(function () { BF.toast(msg, 'ok'); }); }
        var until = BF.h('input', { type: 'date', title: 'Gültig bis für alle ausgewählten' });
        bar.appendChild(BF.h('span', { text: 'Gültig bis:' }));
        bar.appendChild(until);
        bar.appendChild(PV.btn('btn small', null, 'Setzen', function () {
          if (!until.value) { BF.toast('Bitte ein Datum wählen', 'warn'); return; }
          each(function (e) { e.validUntil = until.value; e.validUnlimited = false; }, 'Gültigkeit geändert');
        }));
        bar.appendChild(PV.btn('btn small', null, 'Unbegrenzt', function () {
          each(function (e) { e.validUntil = ''; e.validUnlimited = true; }, 'Gültigkeit auf unbegrenzt gesetzt');
        }));
        bar.appendChild(PV.btn('btn small', null, 'Als beendet markieren', function () { clear(); each(function (e) { e.status = 'ausgeschieden'; }, 'Status geändert'); }));
        bar.appendChild(PV.btn('btn small danger', 'trash', 'Löschen', function () {
          BF.confirm('Dienstleister löschen', ids.length + ' Dienstleister endgültig löschen?', 'Löschen', true).then(function (ok) {
            if (ok) { clear(); Promise.all(ids.map(BF.deleteEmp)).then(function () { BF.toast('Gelöscht', 'ok'); }); }
          });
        }));
      }
    });
    return view;
  }
  C.render = function () { getView().render(); };
  C.refresh = function () { getView().refresh(); };
  C.printSelected = function () { getView().printSelected(); };

  C.remove = function (id) {
    var e = BF.empById(id); if (!e) return;
    BF.confirm('Dienstleister löschen', BF.empName(e) + ' (' + [e.number, e.company || 'ohne Firma'].filter(Boolean).join(', ') + ') endgültig löschen? Tipp: Statt löschen kann der Status auf „beendet“ gesetzt werden.', 'Löschen', true).then(function (ok) {
      if (ok) BF.deleteEmp(id).then(function () { BF.toast('Dienstleister gelöscht', 'ok'); });
    });
  };

  /* ---------- Firmenanschrift ---------- */
  var ADDR = ['companyStreet', 'companyCity', 'companyPhone'];
  function sameCompany(a, b) { return BF.normalize(a || '').trim() === BF.normalize(b || '').trim(); }
  /* Anschrift der Firma aus dem zuletzt geänderten anderen Dienstleister mit Anschrift */
  C.companyAddress = function (company, exceptId) {
    if (!company) return null;
    var list = BF.contractors().filter(function (x) { return x.id !== exceptId && sameCompany(x.company, company) && ADDR.some(function (k) { return x[k]; }); });
    if (!list.length) return null;
    list.sort(function (a, b) { return (b.modified || 0) - (a.modified || 0); });
    var o = {}; ADDR.forEach(function (k) { o[k] = list[0][k] || ''; });
    return o;
  };
  /* Anschrift geändert? Auf Wunsch bei allen anderen Dienstleistern derselben Firma übernehmen */
  C.syncCompanyAddress = function (e) {
    if (!e.company || !ADDR.some(function (k) { return e[k]; })) return Promise.resolve();
    var others = BF.contractors().filter(function (x) { return x.id !== e.id && sameCompany(x.company, e.company) && ADDR.some(function (k) { return (x[k] || '') !== (e[k] || ''); }); });
    if (!others.length) return Promise.resolve();
    return BF.confirm('Anschrift der Firma übernehmen?',
      'Bei ' + others.length + ' weiteren Dienstleister' + (others.length > 1 ? 'n' : '') + ' der Firma „' + e.company + '“ ist eine andere oder keine Anschrift eingetragen. Soll die Anschrift (' + [e.companyStreet, e.companyCity, e.companyPhone].filter(Boolean).join(', ') + ') dort ebenfalls eingetragen werden?',
      'Bei allen übernehmen').then(function (ok) {
      if (!ok) return;
      return Promise.all(others.map(function (x) { ADDR.forEach(function (k) { x[k] = e[k] || ''; }); return BF.saveEmp(x); })).then(function () {
        BF.toast('Anschrift bei ' + others.length + ' Dienstleister' + (others.length > 1 ? 'n' : '') + ' aktualisiert', 'ok');
      });
    });
  };

  /* ---------- Anlegen / Bearbeiten ---------- */
  C.edit = function (id, preset) {
    var orig = id ? BF.empById(id) : null;
    var e = orig ? BF.clone(orig) : Object.assign({
      id: BF.uid('dl'), type: 'dienstleister', firstName: '', lastName: '', number: BF.nextContractorNumber(), company: (view && view.state.side && view.state.side !== '_none') ? view.state.side : '', contact: '', area: '',
      companyStreet: '', companyCity: '', companyPhone: '',
      validFrom: BF.todayISO(), validUntil: '', status: 'aktiv', deptId: '', photo: '', templateId: '', note: '', created: Date.now()
    }, preset || {});
    function inp(key, type) {
      var i = BF.h('input', { type: type || 'text', value: e[key] || '' });
      i.oninput = function () { e[key] = i.value; };
      return i;
    }
    var no = inp('number');
    no.addEventListener('input', function () { no.value = no.value.toUpperCase(); e.number = no.value.trim(); });
    var dl = BF.h('datalist', { id: 'dl-companies' });
    // bekannte Dienstleister-Firmen und weitere Firmen aus Einstellungen → Firmen (außer der Standardfirma) zur Auswahl
    var dlNames = BF.contractorCompanies().slice(), stdFirm = BF.Companies.standard();
    BF.Companies.all().forEach(function (c) { if ((!stdFirm || c.id !== stdFirm.id) && dlNames.indexOf(c.name) < 0) dlNames.push(c.name); });
    dlNames.forEach(function (c) { dl.appendChild(BF.h('option', { value: c })); });
    var comp = inp('company'); comp.setAttribute('list', 'dl-companies');
    var street = inp('companyStreet'), city = inp('companyCity'), phone = inp('companyPhone');
    street.placeholder = 'z. B. Musterstraße 1'; city.placeholder = 'z. B. 12345 Musterstadt'; phone.placeholder = 'z. B. 01234 12345-0';
    // bekannte Firma gewählt: Anschrift von einem anderen Dienstleister dieser Firma übernehmen (nur leere Felder)
    function fillFromCompany() {
      var a = C.companyAddress(e.company, e.id);
      if (!a) {
 var profs = BF.Companies.all().filter(function (c) { return BF.normalize(c.name).trim() === BF.normalize(e.company || '').trim(); });
        var prof = profs.length === 1 ? profs[0] : null; // mehrere Standorte gleichen Namens: Anschrift nicht raten
        if (prof) a = { companyStreet: prof.street || '', companyCity: prof.city || '', companyPhone: prof.phone || '' };
      }
      if (!a) return;
      if (!e.companyStreet) { e.companyStreet = a.companyStreet; street.value = a.companyStreet; }
      if (!e.companyCity) { e.companyCity = a.companyCity; city.value = a.companyCity; }
      if (!e.companyPhone) { e.companyPhone = a.companyPhone; phone.value = a.companyPhone; }
    }
    comp.addEventListener('change', fillFromCompany);
    if (!orig && e.company) fillFromCompany();
    var stat = BF.select([{ value: 'aktiv', label: 'Aktiv' }, { value: 'ausgeschieden', label: 'Beendet' }], e.status || 'aktiv');
    stat.onchange = function () { e.status = stat.value; };
    var note = BF.h('textarea', { rows: '2' }); note.value = e.note || ''; note.oninput = function () { e.note = note.value; };
    var quick = BF.h('div', { class: 'row', style: 'gap:4px;margin-top:-6px;margin-bottom:10px;flex-wrap:wrap' }, [BF.h('span', { class: 'muted', style: 'font-size:12px', text: 'Gültig bis:' })].concat([['+1 Woche', 7], ['+1 Monat', 'm1'], ['+3 Monate', 'm3'], ['+1 Jahr', 'm12'], ['Jahresende', 'ye']].map(function (q) {
      return BF.h('button', { class: 'btn small', text: q[0], onclick: function () {
        var base = BF.localDate(e.validFrom && e.validFrom > BF.todayISO() ? e.validFrom : BF.todayISO());
        if (q[1] === 'ye') base = new Date(base.getFullYear(), 11, 31);
        else if (typeof q[1] === 'number') base.setDate(base.getDate() + q[1]);
        else {
          // z. B. ab 31.01. + 1 Monat = bis 28.02. (nicht über den kürzeren Monat hinauslaufen)
          var n = parseInt(q[1].slice(1), 10), d0 = base.getDate();
          var tgt = new Date(base.getFullYear(), base.getMonth() + n, 1);
          var last = new Date(tgt.getFullYear(), tgt.getMonth() + 1, 0).getDate();
          base = new Date(tgt.getFullYear(), tgt.getMonth(), Math.min(d0, last));
          if (d0 <= last) base.setDate(base.getDate() - 1);
        }
        e.validUntil = BF.isoOf(base);
        untilI.value = e.validUntil;
        setUnlimited(false);
      } });
    })));
    var untilI = inp('validUntil', 'date');
    // Gültigkeit kann auch unbegrenzt sein (Stephans Wunsch)
    var unl = BF.h('input', { type: 'checkbox' }); unl.checked = !!e.validUnlimited;
    function setUnlimited(on) {
      e.validUnlimited = on; unl.checked = on; untilI.disabled = on;
      if (on) { e.validUntil = ''; untilI.value = ''; }
    }
    unl.onchange = function () { setUnlimited(unl.checked); if (!unl.checked) untilI.focus(); };
    setUnlimited(!!e.validUnlimited);
    var untilBox = BF.h('div', {}, [BF.field('Gültig bis *', untilI), BF.h('label', { class: 'chk', style: 'display:flex;margin:-4px 0 8px;font-size:13px' }, [unl, 'unbegrenzt gültig'])]);

    var fnI = inp('firstName');
    var photo = BF.Employees.photoBox(e);
    var form = BF.h('div', { style: 'flex:1' }, [
      BF.h('div', { class: 'grid2' }, [BF.field('Firma des Dienstleisters *', comp, 'Für wen arbeitet die Person? Liste zum Auswählen oder neu eintippen.'), BF.field('Ausweisnummer *', no, 'Wird automatisch vergeben (DL-0001 …)')]), dl,
      BF.h('div', { class: 'grid2' }, [BF.field('Vorname *', fnI), BF.field('Nachname *', inp('lastName'))]),
      BF.h('div', { class: 'grid3' }, [BF.field('Straße und Hausnr. der Firma', street), BF.field('PLZ und Ort', city), BF.field('Telefon der Firma', phone)]),
      BF.h('p', { class: 'muted', style: 'font-size:12px;margin:-6px 0 10px', text: 'Steht auf dem Ausweis unter „Mitarbeiter der Firma:“. Bei einer bekannten Firma wird die Anschrift automatisch übernommen.' }),
      BF.h('div', { class: 'grid2' }, [BF.field('Einsatzbereich / Tätigkeit', inp('area')), BF.field('Ansprechpartner bei uns', inp('contact'))]),
      BF.Companies.personField(e, true),
      BF.h('div', { class: 'grid3' }, [BF.field('Gültig ab', inp('validFrom', 'date')), untilBox, BF.field('Status', stat)]),
      quick,
      BF.field('Notiz (wird nicht gedruckt)', note),
      orig ? BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Zuletzt geändert: ' + BF.formatDateTime(orig.modified) + (orig.lastPrinted ? ' · zuletzt gedruckt: ' + BF.formatDateTime(orig.lastPrinted) : '') }) : null
    ]);
    var body = BF.h('div', { class: 'row', style: 'align-items:flex-start;gap:18px' }, [photo.el, form]);
    return BF.dialog({
      title: orig ? 'Dienstleister bearbeiten' : 'Neuer Dienstleister', body: body, wide: true,
      onOpen: function (b, cl) { photo.attach(b, cl); setTimeout(function () { var f = e.company ? fnI : comp; f.focus(); if (f.select) f.select(); }, 60); }, onClose: photo.detach,
      buttons: [{ label: 'Abbrechen', value: null }].concat(orig ? [] : [{ label: 'Speichern & neu (gleiche Firma)', value: 'new' }]).concat([{ label: 'Speichern & drucken', value: 'print' }, { label: 'Speichern', value: 'save', primary: true }]),
      validate: function () {
        e.firstName = (e.firstName || '').trim(); e.lastName = (e.lastName || '').trim(); e.company = (e.company || '').trim(); e.number = (e.number || '').trim().toUpperCase();
        if (!e.firstName || !e.lastName) return 'Bitte Vor- und Nachname eingeben.';
        if (!e.company) return 'Bitte die Firma des Dienstleisters eingeben.';
        if (!e.number) return 'Bitte eine Ausweisnummer eingeben.';
        if (!/^[A-Z0-9][A-Z0-9\-_.\/]*$/i.test(e.number)) return 'Die Ausweisnummer darf nur Buchstaben, Ziffern und - _ . / enthalten.';
        var dup = BF.empByNumber(e.number);
        if (dup && dup.id !== e.id) return 'Die Nummer ' + e.number + ' ist bereits an ' + BF.empName(dup) + ' vergeben.';
        if (!e.validUntil && !e.validUnlimited) return 'Bitte „Gültig bis“ angeben oder „unbegrenzt gültig“ anhaken.';
        if (e.validUntil && e.validFrom && e.validUntil < e.validFrom) return '„Gültig bis“ liegt vor „Gültig ab“.';
        return null;
      }
    }).then(function (v) {
      if (!v) return null;
      e.type = 'dienstleister';
      ['companyStreet', 'companyCity', 'companyPhone'].forEach(function (k) { e[k] = (e[k] || '').trim(); });
      return BF.saveEmp(e).then(function () {
        BF.toast('Gespeichert: ' + BF.empName(e), 'ok');
        return C.syncCompanyAddress(e);
      }).then(function () {
        if (v === 'new') C.edit(null, { company: e.company, contact: e.contact, area: e.area, validFrom: e.validFrom, validUntil: e.validUntil, validUnlimited: !!e.validUnlimited, companyStreet: e.companyStreet, companyCity: e.companyCity, companyPhone: e.companyPhone });
        if (v === 'print') {
          if (root.classList.contains('active')) { var vs = getView().state; vs.sel = e.id; vs.q = ''; vs.extra = ''; vs.side = ''; if ((e.status || 'aktiv') === 'ausgeschieden') vs.onlyActive = false; C.render(); setTimeout(C.printSelected, 60); }
          else { BF.App.show('print'); BF.Print.select(e.id); }
        }
        return e;
      });
    });
  };
})();
