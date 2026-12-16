/* BadgeHub – Firmen (Stephan 16.12.): mehrere Firmenprofile für Ausweise (Hauptfirma, Unterfirmen, Partnerfirmen).
   Gespeichert in den gemeinsamen Einstellungen (settings.companies, settings.defaultCompanyId).
   Welche Firma auf einem Ausweis steht: Vorlage → Person → Abteilung → Standardfirma (erste, die eine nennt, gewinnt). */
(function () {
  var C = {};
  BF.Companies = C;
  C.KINDS = ['Hauptfirma', 'Unterfirma', 'Partnerfirma', 'Sonstige'];

  /* Beispielfirma nur für Vorschauen, solange keine Firma angelegt ist */
  C.SAMPLE = { id: '_sample', name: 'Musterwerk GmbH & Co. KG', kind: 'Hauptfirma', street: 'Beispielweg 12', city: '12345 Musterstadt', phone: '01234 5678-0', extra: 'RB-Nr.: DE/XX/00000-00', logo: '' };

  C.all = function () { return (BF.state.settings.companies || []).slice(); };
  C.byId = function (id) { if (!id) return null; return C.all().find(function (c) { return c.id === id; }) || null; };
  C.standard = function () { var l = C.all(); return C.byId(BF.state.settings.defaultCompanyId) || l[0] || null; };

  /* Welche Firma gilt für diese Vorlage und Person? */
  C.resolve = function (tpl, emp) {
    var c = tpl && C.byId(tpl.companyId);
    if (!c && emp && !emp._sample) c = C.byId(emp.companyId);
    if (!c && emp && emp.deptId) { var d = BF.deptById(emp.deptId); if (d) c = C.byId(d.companyId); }
    if (!c) c = C.standard();
    if (!c && (!emp || emp._sample)) c = C.SAMPLE;
    return c;
  };

  C.address = function (c) { return c ? [c.street, c.city].filter(Boolean).join('\n') : ''; };
  C.line = function (c) { return c ? [c.name, c.street, c.city, c.phone ? 'Telefon ' + c.phone : ''].filter(Boolean).join(' · ') : ''; };
  C.block = function (c) { return c ? [c.name, c.street, c.city, c.phone ? 'Telefon ' + c.phone : ''].filter(Boolean).join('\n') : ''; };

  /* Wo wird eine Firma verwendet? */
  C.usage = function (id) {
    var t = BF.state.templates.filter(function (x) { return x.companyId === id; }).length;
    var p = BF.state.employees.filter(function (x) { return x.companyId === id; }).length;
    var d = BF.state.departments.filter(function (x) { return x.companyId === id; }).length;
    return { t: t, p: p, d: d, total: t + p + d };
  };
  function usageText(u, isStd) {
    var parts = [];
    if (u.t) parts.push(u.t + (u.t === 1 ? ' Vorlage' : ' Vorlagen'));
    if (u.d) parts.push(u.d + (u.d === 1 ? ' Abteilung' : ' Abteilungen'));
    if (u.p) parts.push(u.p + (u.p === 1 ? ' Person' : ' Personen'));
    if (!parts.length) return isStd ? 'für alle ohne eigene Zuordnung' : 'noch nicht zugeordnet';
    return parts.join(' · ') + (isStd ? ' · sonst für alle' : '');
  }

  function save() { BF.saveSettings(); BF.bus.emit('companies'); }

  /* Auswahlfeld für Vorlage, Person, Abteilung. '' = automatisch / nicht festgelegt */
  /* Anzeigename; bei gleichnamigen Firmen mit Ort, damit man sie unterscheiden kann */
  C.label = function (c) {
    var same = C.all().filter(function (x) { return BF.normalize(x.name).trim() === BF.normalize(c.name).trim(); }).length > 1;
    return c.name + (same ? ', ' + ([c.street, c.city].filter(Boolean).join(', ') || 'ohne Anschrift') : '');
  };
  C.select = function (value, emptyLabel) {
    var opts = [{ value: '', label: emptyLabel }].concat(C.all().map(function (c) { return { value: c.id, label: C.label(c) + (c.kind ? ' (' + c.kind + ')' : '') }; }));
    if (value && !C.byId(value)) value = '';
    return BF.select(opts, value || '');
  };

  /* Feld im Personen-Dialog (nur bei mehr als einer Firma sinnvoll) */
  C.personField = function (e, contractor) {
    if (C.all().length < 2) return null;
    var sel = C.select(e.companyId, contractor ? 'Standardfirma' : 'Wie Abteilung bzw. Standardfirma');
    sel.onchange = function () { e.companyId = sel.value; };
    return contractor
      ? BF.field('Ausweis ausgestellt von (optional)', sel, 'Eure Firma, deren Logo und Anschrift auf dem Ausweis steht ({Firmenname}). Nicht die Firma des Dienstleisters.')
      : BF.field('Firma auf dem Ausweis', sel, 'Steht als {Firmenname}/{Firmenanschrift} und mit Logo auf dem Ausweis.');
  };

  /* ---------- Bearbeiten ---------- */
  C.edit = function (id) {
    var orig = C.byId(id);
    var c = orig ? BF.clone(orig) : { id: BF.uid('firma'), name: '', kind: C.all().length ? 'Unterfirma' : 'Hauptfirma', street: '', city: '', phone: '', extra: '', logo: '' };
    function inp(k, ph) { var i = BF.h('input', { type: 'text', value: c[k] || '', placeholder: ph || '' }); i.oninput = function () { c[k] = i.value; }; return i; }
    var kind = BF.select(C.KINDS.map(function (k) { return { value: k, label: k }; }), c.kind || 'Hauptfirma');
    kind.onchange = function () { c.kind = kind.value; };
    var logoBox = BF.h('div', { class: 'firm-logo-edit' });
    function drawLogo() {
      logoBox.innerHTML = '';
      logoBox.appendChild(c.logo ? BF.h('img', { src: c.logo, alt: 'Logo' }) : BF.h('span', { class: 'muted', text: 'Noch kein Logo' }));
      logoBox.appendChild(BF.h('div', { class: 'row', style: 'gap:6px;margin-top:8px;justify-content:center' }, [
        BF.h('button', { class: 'btn small primary', text: c.logo ? 'Logo ersetzen…' : 'Logo wählen…', onclick: function () {
          BF.pickFile('image/*').then(function (f) {
            if (!f.length) return;
            return BF.readFileDataURL(f[0]).then(function (d) { return /^data:image\/svg/.test(d) ? d : BF.downscaleDataURL(d, 900, 'image/png'); }).then(function (src) { c.logo = BF.safeImg(src); drawLogo(); });
          });
        } }),
        c.logo ? BF.h('button', { class: 'btn small danger', text: 'Entfernen', onclick: function () { c.logo = ''; drawLogo(); } }) : null
      ]));
    }
    drawLogo();
    var body = BF.h('div', { class: 'row', style: 'align-items:flex-start;gap:18px' }, [
      BF.h('div', { style: 'width:190px;flex:none' }, [BF.h('div', { class: 'field' }, [BF.h('span', { text: 'Logo' }), logoBox]),
        BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Erscheint in Bildfeldern, bei denen „Firmenlogo verwenden“ eingeschaltet ist. Am besten PNG mit transparentem Hintergrund.' })]),
      BF.h('div', { style: 'flex:1' }, [
        BF.h('div', { class: 'grid2' }, [BF.field('Name der Firma *', inp('name', 'z. B. Musterwerk GmbH & Co. KG')), BF.field('Art', kind)]),
        BF.h('div', { class: 'grid2' }, [BF.field('Straße und Hausnr.', inp('street')), BF.field('PLZ und Ort', inp('city'))]),
        BF.h('div', { class: 'grid2' }, [BF.field('Telefon', inp('phone')), BF.field('Zusatzzeile', inp('extra', 'z. B. RB-Nr. oder „Im Auftrag der …“'))]),
        BF.h('p', { class: 'muted', style: 'font-size:12px', text: 'Platzhalter: {Firmenname}, {Firmenanschrift}, {Firmentelefon}, {Firmenzusatz}, {Firmenblock} (alles untereinander) und {Firmenzeile} (alles in einer Zeile).' })
      ])
    ]);
    return BF.dialog({
      title: orig ? 'Firma bearbeiten' : 'Neue Firma', body: body, wide: true,
      buttons: [{ label: 'Abbrechen', value: null }, { label: 'Speichern', value: true, primary: true }],
      validate: function () {
        c.name = (c.name || '').trim();
        if (!c.name) return 'Bitte den Namen der Firma eingeben.';
        // gleicher Name ist erlaubt (z. B. Standorte), nur nicht mit derselben Anschrift (Stephan 16.12.)
        var n = function (v) { return BF.normalize(v || '').trim(); };
        var dup = C.all().find(function (x) { return x.id !== c.id && n(x.name) === n(c.name) && n(x.street) === n(c.street) && n(x.city) === n(c.city); });
        if (dup) return 'Diese Firma gibt es bereits mit derselben Anschrift. Für einen weiteren Standort bitte eine andere Anschrift eintragen.';
        return null;
      }
    }).then(function (ok) {
      if (!ok) return null;
      ['street', 'city', 'phone', 'extra'].forEach(function (k) { c[k] = (c[k] || '').trim(); });
      var s = BF.state.settings, list = C.all(), i = list.findIndex(function (x) { return x.id === c.id; });
      if (i >= 0) list[i] = c; else list.push(c);
      s.companies = list;
      if (!s.defaultCompanyId || !C.byId(s.defaultCompanyId)) s.defaultCompanyId = c.id;
      save();
      BF.toast('Firma gespeichert', 'ok');
      return c;
    });
  };

  C.makeStandard = function (id) { BF.state.settings.defaultCompanyId = id; save(); };

  C.remove = function (id) {
    var c = C.byId(id); if (!c) return Promise.resolve();
    var u = C.usage(id);
    var msg = 'Firma „' + C.label(c) + '“ löschen?' + (u.total ? ' Sie ist ' + usageText(u) + ' zugeordnet. Dort gilt danach die Standardfirma.' : '');
    return BF.confirm('Firma löschen', msg, 'Löschen', true).then(function (ok) {
      if (!ok) return;
      var ops = [];
      BF.state.templates.forEach(function (t) { if (t.companyId === id) { t.companyId = ''; ops.push(BF.saveTpl(t, true)); } });
      BF.state.employees.forEach(function (e) { if (e.companyId === id) { e.companyId = ''; ops.push(BF.saveEmp(e)); } });
      BF.state.departments.forEach(function (d) { if (d.companyId === id) { d.companyId = ''; ops.push(BF.saveDept(d)); } });
      var s = BF.state.settings;
      s.companies = C.all().filter(function (x) { return x.id !== id; });
      if (s.defaultCompanyId === id) s.defaultCompanyId = s.companies.length ? s.companies[0].id : '';
      return Promise.all(ops).then(function () { save(); BF.toast('Firma gelöscht', 'ok'); });
    });
  };

  /* ---------- Einstellungen → Firmen ---------- */
  C.renderTab = function (body, panel, rerender) {
    body.appendChild(BF.h('p', { class: 'muted', style: 'max-width:900px;margin-top:0', text: 'Hinterlege hier die Firmen, die auf deinen Ausweisen stehen: deine Hauptfirma, Unterfirmen und Partnerfirmen. Vorlagen aus der Vorlagengalerie füllen Name, Anschrift und Logo dann automatisch aus.' }));
    var grid = BF.h('div', { class: 'firm-grid' });
    var std = C.standard();
    C.all().forEach(function (f) {
      var isStd = std && std.id === f.id;
      var initials = f.name.replace(/[^A-Za-zÄÖÜäöü0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
      grid.appendChild(BF.h('div', { class: 'card-panel firm-card' }, [
        BF.h('div', { class: 'firm-top' }, [
          f.logo ? BF.h('div', { class: 'firm-logo has-img' }, [BF.h('img', { src: f.logo, alt: '' })]) : BF.h('div', { class: 'firm-logo', text: initials || '?' }),
          BF.h('div', { style: 'flex:1;min-width:0' }, [BF.h('b', { text: f.name, title: f.name }), BF.h('div', {}, [BF.h('span', { class: 'pill', text: f.kind || 'Firma' }), isStd ? BF.h('span', { class: 'pill ok', text: '★ Standard', style: 'margin-left:6px' }) : null])])
        ]),
        BF.h('div', { class: 'firm-addr', text: [f.street, f.city, f.phone ? 'Telefon ' + f.phone : '', f.extra].filter(Boolean).join('\n') || '–' }),
        BF.h('small', { class: 'muted', text: 'Verwendet: ' + usageText(C.usage(f.id), isStd) }),
        BF.h('div', { class: 'row', style: 'gap:6px;margin-top:10px' }, [
          BF.h('button', { class: 'btn small', text: 'Bearbeiten', onclick: function () { C.edit(f.id).then(rerender); } }),
          isStd ? null : BF.h('button', { class: 'btn small', text: 'Als Standard', title: 'Gilt für alle Ausweise ohne eigene Zuordnung', onclick: function () { C.makeStandard(f.id); rerender(); } }),
          BF.h('span', { class: 'spacer' }),
          BF.h('button', { class: 'icon-btn', text: '🗑', title: 'Löschen', onclick: function () { C.remove(f.id).then(rerender); } })
        ])
      ]));
    });
    grid.appendChild(BF.h('button', { class: 'firm-add', text: C.all().length ? '＋ Firma hinzufügen' : '＋ Deine Firma anlegen', onclick: function () { C.edit(null).then(rerender); } }));
    body.appendChild(grid);
    body.appendChild(BF.h('div', { class: 'settings-grid g-2', style: 'margin-top:16px' }, [
      panel('Welche Firma steht auf dem Ausweis?', [
        BF.h('ol', { class: 'firm-rule' }, [
          BF.h('li', {}, [BF.h('b', { text: 'Vorlage' }), document.createTextNode(' – im Editor fest eingestellte Firma (z. B. Partnerfirma-Ausweis)')]),
          BF.h('li', {}, [BF.h('b', { text: 'Person' }), document.createTextNode(' – Firma beim Mitarbeiter oder Dienstleister gewählt')]),
          BF.h('li', {}, [BF.h('b', { text: 'Abteilung' }), document.createTextNode(' – Firma der Abteilung (z. B. Lager → Logistik GmbH)')]),
          BF.h('li', {}, [BF.h('b', { text: 'Standard' }), document.createTextNode(' – sonst die mit ★ markierte Firma')])
        ]),
        BF.h('p', { class: 'muted', text: 'Die erste Stufe, die eine Firma nennt, gewinnt. So druckt dieselbe Vorlage für jede Unterfirma die richtige Anschrift und das richtige Logo.' })
      ]),
      panel('Platzhalter für Vorlagen', [
        BF.h('table', { class: 'firm-ph' }, [
          ['{Firmenname}', 'Name der Firma'], ['{Firmenanschrift}', 'Straße, PLZ und Ort (zweizeilig)'], ['{Firmentelefon}', 'Telefonnummer'], ['{Firmenzusatz}', 'Zusatzzeile, z. B. RB-Nr.'],
          ['{Firmenblock}', 'Name, Anschrift und Telefon untereinander'], ['{Firmenzeile}', 'Name · Straße · Ort · Telefon in einer Zeile'], ['Bildfeld „Firmenlogo verwenden“', 'Logo der Firma']
        ].map(function (r) { return BF.h('tr', {}, [BF.h('td', {}, [BF.h('code', { text: r[0] })]), BF.h('td', { text: r[1] })]); })),
        BF.h('p', { class: 'muted', style: 'margin-top:8px', text: 'Die Dienstleister-Felder {Firma} und {FirmaAdresse} bleiben unverändert: Sie zeigen die Firma des Dienstleisters selbst.' })
      ])
    ]));
  };
})();
