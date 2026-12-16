/* BadgeHub – Vorlagengalerie (Stephan 16.12.)
   Fertige Vorlagen, die mit der App mitgeliefert werden. Sie stehen nur hier im Code, werden nie in der
   Datenbank gespeichert und sind damit unveränderlich. „Übernehmen“ legt eine Kopie in „Meine Vorlagen“ an;
   erst diese Kopie ist bearbeitbar. Herkunft steht in t.gallery = { id, version }. */
(function () {
  var G = {};
  BF.Galerie = G;
  /* Logo-Bildfelder zeigen das Logo der zuständigen Firma (Einstellungen → Firmen) */
  var E = function (type, props) {
    var el = BF.Defaults.element(type, props);
    if (type === 'image' && el.name === 'Logo') { el.logo = 'company'; el.label = 'Firmenlogo'; }
    return el;
  };
  var ADDR1 = '{Firmenzeile}';
  var ADDR = '{Firmenblock}';

  function base(id, name, cat, desc, portrait) {
    var t = BF.Defaults.newTemplate(name, cat);
    t.id = 'gal-' + id; t.description = desc; t.created = t.modified = 0; t.version = 1;
    if (portrait) t.orientation = 'portrait';
    return t;
  }

  /* ---------- Bausteine (Layout-Familien) ---------- */
  function klassisch(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.front.elements = [
      E('text', { name: 'Firmenadresse', text: o.addrText || ADDR, x: 3, y: 2.2, w: 42, h: 11.4, size: 7.5, lineHeight: 1.03, color: '#222222', fit: 'shrink' }),
      E('image', { name: 'Logo', label: 'Logo', x: 45, y: 1.8, w: 37.5, h: 10, fit: 'contain' }),
      E('text', { name: 'Titel', text: o.title, x: 30, y: 11.6, w: 52.5, h: 5.2, size: 12.5, bold: true, align: 'right', color: o.color, fit: 'shrink' }),
      E('rect', { name: 'Trennlinie', x: 3, y: 17.2, w: 79.5, h: 0.6, fill: o.color }),
      E('photo', { name: 'Mitarbeiterfoto', x: 3.5, y: 19.8, w: 24, h: 30.7 }),
      E('text', { name: 'Nr.', text: 'Nr. {Mitarbeiternummer}', x: 30.3, y: 20.8, w: 25, h: 3.4, size: 8 }),
      E('text', { name: 'Datum', text: o.dateText || 'vom {Eintrittsdatum}', x: 55, y: 20.8, w: 27.5, h: 3.4, size: 8, align: 'right' }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 30.3, y: 26.4, w: 52, h: 4.8, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 30.3, y: 31.3, w: 52, h: 4.8, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Zeile', text: o.line || '{Abteilung}', x: 30.6, y: 43.9, w: 52, h: 3.6, size: 8, fit: 'shrink' })
    ];
    return t;
  }
  function band(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.front.elements = [
      E('rect', { name: 'Farbband', x: 0, y: 0, w: 85.6, h: 10, fill: o.color }),
      E('text', { name: 'Titel', text: o.title, x: 3, y: 1.6, w: 52, h: 6.8, size: o.titleSize || 13, bold: true, color: '#ffffff', valign: 'middle', fit: 'shrink' }),
      E('image', { name: 'Logo', label: 'Logo', x: 58, y: 1.2, w: 25, h: 7.6, fit: 'contain' }),
      E('photo', { name: 'Mitarbeiterfoto', x: 3.5, y: 13, w: 22, h: 28.5, shape: 'rounded', radius: 1.5 }),
      E('text', { name: 'Name', text: '{Vorname} {Nachname}', x: 29, y: 13.5, w: 53, h: 5, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Zeile 1', text: o.l1 || '{Funktion}', x: 29, y: 19, w: 53, h: 4, size: 8.5, fit: 'shrink' }),
      E('text', { name: 'Zeile 2', text: o.l2 || '{Abteilung}', x: 29, y: 23.5, w: 36, h: 3.4, size: 7, color: '#444444', fit: 'shrink' }),
      E('text', { name: 'Nummer', text: 'Nr. {Mitarbeiternummer}', x: 29, y: 29, w: 36, h: 3.4, size: 7 }),
      E('text', { name: 'Gültigkeit', text: o.l3 || 'Gültig bis {GueltigBis}', x: 29, y: 33, w: 36, h: 3.4, size: 7, bold: true }),
      E('qr', { name: 'QR-Code', x: 67, y: 25, w: 15, h: 15 }),
      E('rect', { name: 'Fußlinie', x: 3, y: 45, w: 79.6, h: 0.3, fill: o.color }),
      E('text', { name: 'Adresse', text: ADDR1, x: 3, y: 47, w: 79.6, h: 3, size: 5.5, color: '#444444', fit: 'shrink' })
    ];
    return t;
  }
  function streifen(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.front.elements = [
      E('rect', { name: 'Seitenstreifen', x: 0, y: 0, w: 13, h: 54, fill: o.color }),
      E('text', { name: 'Titel (senkrecht)', text: o.title, x: -14, y: 23.5, w: 41, h: 7, rot: -90, size: 12, bold: true, color: '#ffffff', align: 'center', valign: 'middle', fit: 'shrink' }),
      E('image', { name: 'Logo', label: 'Logo', x: 52, y: 3, w: 30.5, h: 9, fit: 'contain' }),
      E('photo', { name: 'Mitarbeiterfoto', x: 17, y: 4, w: 23, h: 30, shape: 'rounded', radius: 1.2 }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 44, y: 16, w: 38.5, h: 5, size: 11, fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 44, y: 21, w: 38.5, h: 5.5, size: 12.5, bold: true, fit: 'shrink' }),
      E('text', { name: 'Zeile', text: o.line || '{Funktion}', x: 44, y: 27.5, w: 38.5, h: 3.6, size: 7.5, color: o.color, bold: true, fit: 'shrink' }),
      E('rect', { name: 'Linie', x: 17, y: 38, w: 65.5, h: 0.3, fill: '#bbbbbb' }),
      E('text', { name: 'Nummer', text: 'Nr. {Mitarbeiternummer}', x: 17, y: 40, w: 30, h: 3.4, size: 7 }),
      E('text', { name: 'Gültigkeit', text: o.l2 || 'Gültig bis {GueltigBis}', x: 47, y: 40, w: 35.5, h: 3.4, size: 7, align: 'right' }),
      E('barcode', { name: 'Barcode', x: 17, y: 44.5, w: 65.5, h: 7, showText: false })
    ];
    return t;
  }
  function minimal(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.front.elements = [
      E('image', { name: 'Logo', label: 'Logo', x: 4, y: 4, w: 30, h: 9, fit: 'contain' }),
      E('photo', { name: 'Mitarbeiterfoto', x: 60, y: 4, w: 22, h: 22, shape: 'round', borderColor: o.color, borderWidth: 0.6 }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 4, y: 24, w: 54, h: 6, size: 13, color: '#333333', fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 4, y: 30, w: 78, h: 7.5, size: 18, bold: true, fit: 'shrink' }),
      E('text', { name: 'Funktion', text: o.line || '{Funktion} · {Abteilung}', x: 4, y: 38.5, w: 78, h: 3.6, size: 7.5, color: '#555555', fit: 'shrink' }),
      E('rect', { name: 'Akzent', x: 4, y: 46, w: 16, h: 1.2, fill: o.color }),
      E('text', { name: 'Nummer', text: '{Mitarbeiternummer}', x: 50, y: 45.3, w: 32, h: 3.4, size: 7, align: 'right', color: '#555555' })
    ];
    return t;
  }
  function hochZentriert(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc, true);
    t.front.elements = [
      E('image', { name: 'Logo', label: 'Logo', x: 7, y: 3.5, w: 40, h: 10, fit: 'contain' }),
      E('text', { name: 'Titel', text: o.title, x: 3, y: 14.5, w: 48, h: 4, size: 8, bold: true, align: 'center', color: o.color, fit: 'shrink' }),
      E('photo', { name: 'Mitarbeiterfoto', x: 13, y: 20.5, w: 28, h: 35, borderColor: o.color, borderWidth: 0.6 }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 3, y: 58, w: 48, h: 5, size: 11, bold: true, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 3, y: 63, w: 48, h: 5, size: 11, bold: true, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Zeile', text: o.line || '{Abteilung}', x: 3, y: 69, w: 48, h: 3.6, size: 7.5, align: 'center', fit: 'shrink' }),
      E('rect', { name: 'Fußband', x: 0, y: 77.6, w: 54, h: 8, fill: o.color }),
      E('text', { name: 'Nummer', text: o.foot || 'Nr. {Mitarbeiternummer}', x: 3, y: 79.5, w: 48, h: 4, size: 8, bold: true, color: '#ffffff', align: 'center', fit: 'shrink' })
    ];
    return t;
  }
  function hochKopf(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc, true);
    t.front.elements = [
      E('rect', { name: 'Kopfband', x: 0, y: 0, w: 54, h: 22, fill: o.color }),
      E('text', { name: 'Titel', text: o.title, x: 3, y: 3, w: 48, h: 7, size: o.titleSize || 14, bold: true, color: '#ffffff', align: 'center', valign: 'middle', fit: 'shrink' }),
      E('text', { name: 'Untertitel', text: o.sub || '{Firmenname}', x: 3, y: 10, w: 48, h: 3.4, size: 6.5, color: '#ffffff', align: 'center', fit: 'shrink' }),
      E('photo', { name: 'Mitarbeiterfoto', x: 13, y: 15, w: 28, h: 28, shape: 'round', borderColor: '#ffffff', borderWidth: 1 }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 3, y: 46, w: 48, h: 5, size: 11, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 3, y: 51, w: 48, h: 6, size: 13, bold: true, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Zeile', text: o.line || '{Funktion}', x: 3, y: 58, w: 48, h: 3.6, size: 7.5, align: 'center', color: o.color, bold: true, fit: 'shrink' }),
      E('barcode', { name: 'Barcode', x: 7, y: 65, w: 40, h: 10, fontSize: 5.5 }),
      E('image', { name: 'Logo', label: 'Logo', x: 14, y: 77.5, w: 26, h: 6, fit: 'contain' })
    ];
    return t;
  }
  function grossText(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.personalized = false;
    t.front.elements = [
      E('rect', { name: 'Hintergrund', x: 0, y: 0, w: 85.6, h: 30, fill: o.color }),
      E('text', { name: 'Großer Titel', text: o.title, x: 3, y: 4, w: 79.6, h: 16, size: o.titleSize || 32, bold: true, color: '#ffffff', align: 'center', valign: 'middle', fit: 'shrink' }),
      E('text', { name: 'Untertitel', text: o.sub || '', x: 3, y: 21, w: 79.6, h: 4, size: 8, color: '#ffffff', align: 'center', fit: 'shrink' }),
      E('text', { name: 'Nr.', text: 'Nr. {Besuchernummer}', x: 3, y: 33, w: 50, h: 7, size: 16, bold: true }),
      E('qr', { name: 'QR-Code', value: '{Besuchernummer}', x: 68, y: 32.5, w: 14.5, h: 14.5 }),
      E('text', { name: 'Datum', text: 'Ausgegeben am {Ausstellungsdatum}', x: 3, y: 41, w: 60, h: 3, size: 6.5, color: '#555555' }),
      E('text', { name: 'Hinweis', text: o.note || 'Bitte gut sichtbar tragen und beim Verlassen abgeben.', x: 3, y: 49, w: 79.6, h: 3, size: 5.5, italic: true, color: '#444444', fit: 'shrink' })
    ];
    return t;
  }
  function hochGross(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc, true);
    t.personalized = !!o.personal;
    t.front.elements = [
      E('image', { name: 'Logo', label: 'Logo', x: 7, y: 4, w: 40, h: 10, fit: 'contain' }),
      E('text', { name: 'Veranstaltung', text: o.sub || '{Firmenname} · Hausmesse', x: 3, y: 16, w: 48, h: 4, size: 7.5, align: 'center', color: '#555555', fit: 'shrink' }),
      E('text', { name: 'Vorname', text: o.personal ? '{Vorname}' : '', x: 3, y: 27, w: 48, h: 7, size: 15, bold: true, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Nachname', text: o.personal ? '{Nachname}' : '', x: 3, y: 34, w: 48, h: 6, size: 12, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Firma', text: o.personal ? '{Firma}' : '', x: 3, y: 41, w: 48, h: 4, size: 8, align: 'center', color: '#555555', fit: 'shrink' }),
      o.personal ? null : E('line', { name: 'Schreiblinie', x: 6, y: 40, w: 42, h: 0.25, strokeWidth: 0.25, color: '#999999' }),
      o.personal ? null : E('text', { name: 'Beschriftung', text: 'Name', x: 6, y: 40.8, w: 42, h: 3, size: 5.5, color: '#888888', align: 'center' }),
      E('qr', { name: 'QR-Code', value: o.personal ? '{Mitarbeiternummer}' : '{Besuchernummer}', x: 18.5, y: 50, w: 17, h: 17 }),
      E('rect', { name: 'Fußband', x: 0, y: 70.6, w: 54, h: 15, fill: o.color }),
      E('text', { name: 'Rolle', text: o.title, x: 2, y: 72.5, w: 50, h: 11, size: o.titleSize || 16, bold: true, color: '#ffffff', align: 'center', valign: 'middle', fit: 'shrink' })
    ].filter(Boolean);
    return t;
  }
  /* Funktionsausweis (Ersthelfer usw.): kräftige Farbe, weißes Symbol */
  function funktion(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.front.bg = o.color;
    var sym = [];
    if (o.symbol === 'cross') {
      sym = [E('rect', { name: 'Symbol', x: 4, y: 4, w: 20, h: 20, fill: '#ffffff', radius: 2 }),
        E('rect', { name: 'Kreuz senkrecht', x: 11.5, y: 7, w: 5, h: 14, fill: o.color }),
        E('rect', { name: 'Kreuz waagerecht', x: 7, y: 11.5, w: 14, h: 5, fill: o.color })];
    } else {
      sym = [E('ellipse', { name: 'Symbol', x: 4, y: 4, w: 20, h: 20, fill: '#ffffff' }),
        E('text', { name: 'Symbolbuchstabe', text: o.symbol, x: 4, y: 4, w: 20, h: 20, size: 34, bold: true, color: o.color, align: 'center', valign: 'middle' })];
    }
    t.front.elements = sym.concat([
      E('text', { name: 'Titel', text: o.title, x: 27, y: 5, w: 56, h: 9, size: 15, bold: true, color: '#ffffff', valign: 'middle', fit: 'shrink' }),
      E('text', { name: 'Untertitel', text: o.sub, x: 27, y: 14.5, w: 56, h: 4, size: 7.5, color: '#ffffff', fit: 'shrink' }),
      E('rect', { name: 'Feld', x: 4, y: 28, w: 77.6, h: 22, fill: '#ffffff', radius: 1.5 }),
      E('photo', { name: 'Mitarbeiterfoto', x: 6, y: 29.5, w: 14.5, h: 19 }),
      E('text', { name: 'Name', text: '{Vorname} {Nachname}', x: 23, y: 30.5, w: 56, h: 5, size: 10.5, bold: true, fit: 'shrink' }),
      E('text', { name: 'Abteilung', text: '{Abteilung}', x: 23, y: 36, w: 56, h: 3.4, size: 7, fit: 'shrink' }),
      E('text', { name: 'Gültigkeit', text: o.l2 || 'Ausgebildet bis {GueltigBis}', x: 23, y: 41, w: 56, h: 3.4, size: 7, bold: true, color: o.color }),
      E('text', { name: 'Nummer', text: 'Nr. {Mitarbeiternummer}', x: 23, y: 45, w: 56, h: 3, size: 6, color: '#555555' })
    ]);
    return t;
  }
  function zutritt(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.front.elements = [
      E('image', { name: 'Logo', label: 'Logo', x: 4, y: 3.5, w: 30, h: 9, fit: 'contain' }),
      E('text', { name: 'Titel', text: o.title, x: 36, y: 4, w: 46, h: 7, size: 12, bold: true, align: 'right', color: o.color, fit: 'shrink' }),
      E('rect', { name: 'Feld', x: 4, y: 15, w: 77.6, h: 22, fill: o.color, radius: 2 }),
      E('text', { name: 'Nummer groß', text: '{Mitarbeiternummer}', x: 6, y: 17, w: 73.6, h: 11, size: 26, bold: true, color: '#ffffff', align: 'center', valign: 'middle', fit: 'shrink' }),
      E('text', { name: 'Name', text: '{Vorname} {Nachname}', x: 6, y: 29, w: 73.6, h: 5, size: 9, color: '#ffffff', align: 'center', fit: 'shrink' }),
      E('barcode', { name: 'Barcode', x: 4, y: 40, w: 50, h: 10, fontSize: 5.5 }),
      E('text', { name: 'Gültigkeit', text: 'Gültig bis\n{GueltigBis}', x: 57, y: 40.5, w: 24.6, h: 8, size: 7.5, align: 'right', bold: true })
    ];
    return t;
  }
  function park(id, name, cat, desc, o) {
    var t = base(id, name, cat, desc);
    t.front.elements = [
      E('rect', { name: 'P-Feld', x: 0, y: 0, w: 30, h: 54, fill: o.color }),
      E('text', { name: 'P', text: 'P', x: 0, y: 6, w: 30, h: 30, size: 72, bold: true, color: '#ffffff', align: 'center', valign: 'middle' }),
      E('text', { name: 'Titel unter P', text: o.sub, x: 1, y: 38, w: 28, h: 8, size: 7.5, bold: true, color: '#ffffff', align: 'center', wrap: true, fit: 'shrink' }),
      E('image', { name: 'Logo', label: 'Logo', x: 50, y: 3, w: 32.5, h: 8, fit: 'contain' }),
      E('text', { name: 'Titel', text: o.title, x: 34, y: 13, w: 48.5, h: 6, size: 12, bold: true, fit: 'shrink' }),
      E('text', { name: 'Name', text: '{Vorname} {Nachname}', x: 34, y: 21, w: 48.5, h: 4.5, size: 9.5, bold: true, fit: 'shrink' }),
      E('text', { name: 'Kennzeichen-Beschriftung', text: 'Kennzeichen', x: 34, y: 28, w: 48.5, h: 3, size: 6, color: '#666666' }),
      E('rect', { name: 'Kennzeichenfeld', x: 34, y: 31, w: 48.5, h: 8, fill: 'none', stroke: '#222222', strokeWidth: 0.35, radius: 1 }),
      E('text', { name: 'Nummer', text: 'Nr. {Mitarbeiternummer}', x: 34, y: 43, w: 30, h: 3.4, size: 7 }),
      E('text', { name: 'Gültigkeit', text: 'bis {GueltigBis}', x: 60, y: 43, w: 22.5, h: 3.4, size: 7, bold: true, align: 'right' }),
      E('text', { name: 'Hinweis', text: 'Gut sichtbar hinter die Windschutzscheibe legen.', x: 34, y: 48.5, w: 48.5, h: 3, size: 5, italic: true, color: '#555555', fit: 'shrink' })
    ];
    return t;
  }
  function rueckseite(t, color) {
    t.back.enabled = true;
    if (t.orientation === 'portrait') {
      t.back.elements = [
        E('rect', { name: 'Band', x: 0, y: 0, w: 54, h: 4, fill: color }),
        E('text', { name: 'Hinweis', text: 'Dieser Ausweis ist nicht übertragbar und bleibt Eigentum der {Firmenname}. Bei Verlust bitte sofort melden.', x: 4, y: 9, w: 46, h: 14, size: 6.5, align: 'center', wrap: true }),
        E('text', { name: 'Adresse', text: '{Firmenname}\n{Firmenanschrift}', x: 4, y: 25, w: 46, h: 10, size: 6.5, bold: true, align: 'center' }),
        E('barcode', { name: 'Barcode', x: 7, y: 42, w: 40, h: 12, fontSize: 6.5 }),
        E('text', { name: 'Gültigkeit', text: 'Gültig bis {GueltigBis}', x: 4, y: 58, w: 46, h: 3.4, size: 7, align: 'center' }),
        E('line', { name: 'Unterschriftslinie', x: 8, y: 75, w: 38, h: 0.2, strokeWidth: 0.2, color: '#555555' }),
        E('text', { name: 'Unterschrift', text: 'Unterschrift Inhaber/in', x: 8, y: 75.6, w: 38, h: 2.6, size: 5.5, align: 'center', color: '#555555' })
      ];
      return t;
    }
    t.back.elements = [
      E('rect', { name: 'Band', x: 0, y: 0, w: t.orientation === 'portrait' ? 54 : 85.6, h: 4, fill: color }),
      E('text', { name: 'Hinweis', text: 'Dieser Ausweis ist nicht übertragbar und bleibt Eigentum der\n{Firmenname}. Bei Verlust bitte sofort melden.', x: 5, y: 8, w: 75.6, h: 7, size: 6.5, align: 'center' }),
      E('text', { name: 'Adresse', text: ADDR1, x: 5, y: 16, w: 75.6, h: 3, size: 6.5, bold: true, align: 'center', fit: 'shrink' }),
      E('barcode', { name: 'Barcode', x: 22.8, y: 23, w: 40, h: 12, fontSize: 6.5 }),
      E('text', { name: 'Unterschrift', text: 'Unterschrift Inhaber/in', x: 47, y: 48.5, w: 34, h: 2.6, size: 5.5, align: 'center', color: '#555555' }),
      E('line', { name: 'Unterschriftslinie', x: 47, y: 48, w: 34, h: 0.2, strokeWidth: 0.2, color: '#555555' })
    ];
    return t;
  }

  /* ---------- Katalog: 30 Vorlagen ---------- */
  var C = {
    blau: '#1f5fa8', petrol: '#0f7c80', gruen: '#2e8b4a', grau: '#3d4652', rot: '#c8323c', orange: '#e07a10',
    lila: '#6a3fa0', gelb: '#d9a100', schwarz: '#1d1d1f', bordeaux: '#8c1c3a', tuerkis: '#1495b8', marine: '#1b2d55'
  };
  G.CATS = ['Mitarbeiter', 'Dienstleister', 'Besucher', 'Ausbildung', 'Veranstaltung', 'Sicherheit & Erste Hilfe', 'Zutritt & Parken', 'Verein & Schule'];
  G.build = function () {
    return [
      klassisch('ma-klassisch-blau', 'Klassisch Blau', 'Mitarbeiter', 'Bewährtes Querformat: Anschrift oben links, Logo rechts, Foto links, Name fett.', { title: 'Mitarbeiter-Ausweis', color: C.blau }),
      band('ma-band-petrol', 'Farbband Petrol', 'Mitarbeiter', 'Farbiges Kopfband mit Titel, Foto mit runden Ecken, QR-Code mit der Mitarbeiternummer.', { title: 'MITARBEITER', color: C.petrol }),
      streifen('ma-streifen-gruen', 'Seitenstreifen Grün', 'Mitarbeiter', 'Senkrechter Farbstreifen links mit Titel, Barcode unten über die ganze Breite.', { title: 'MITARBEITER', color: C.gruen }),
      minimal('ma-minimal', 'Minimal', 'Mitarbeiter', 'Viel Weißraum, runder Fotoausschnitt, großer Nachname. Wirkt modern und ruhig.', { color: C.blau }),
      rueckseite(hochZentriert('ma-hoch-klassisch', 'Hochformat Klassisch', 'Mitarbeiter', 'Hochformat zum Umhängen, Foto mittig, Fußband in Farbe. Mit Rückseite (Barcode, Hinweis).', { title: 'MITARBEITER-AUSWEIS', color: C.marine }), C.marine),
      hochKopf('ma-hoch-kopfband', 'Hochformat Kopfband', 'Mitarbeiter', 'Großes Kopfband, rundes Foto ragt hinein, Barcode unten. Gut für Lanyards.', { title: 'MITARBEITER', color: C.tuerkis }),

      band('dl-band-orange', 'Dienstleister Orange', 'Dienstleister', 'Orange auffällig, mit Firma, Einsatzbereich und Gültigkeit.', { title: 'DIENSTLEISTER', color: C.orange, l1: '{Firma}', l2: '{Einsatzbereich}' }),
      streifen('dl-streifen', 'Fremdfirma Seitenstreifen', 'Dienstleister', 'Seitenstreifen „FREMDFIRMA“, Firmenname in Farbe, Gültig ab/bis.', { title: 'FREMDFIRMA', color: C.gelb, line: '{Firma}', l2: '{GueltigAb} – {GueltigBis}' }),
      hochKopf('dl-hoch', 'Dienstleister Hochformat', 'Dienstleister', 'Hochformat mit Firma als Untertitel und Ansprechpartner.', { title: 'DIENSTLEISTER', sub: '{Firma}', color: C.orange, line: 'Ansprechpartner: {Ansprechpartner}' }),
      klassisch('dl-klassisch', 'Fremdfirma mit Anschrift', 'Dienstleister', 'Im Stil des klassischen Ausweises, oben links steht die Anschrift der Fremdfirma.', { title: 'Dienstleister-Ausweis', color: C.orange, addrText: '{FirmaAdresse}', dateText: 'bis {GueltigBis}', line: '{Einsatzbereich}' }),

      grossText('bs-rot', 'Besucher Rot', 'Besucher', 'Großes „BESUCHER“, fortlaufende Nummer mit QR-Code. Nicht personalisiert.', { title: 'BESUCHER', color: C.rot, sub: '{Firmenname}' }),
      grossText('bs-gast', 'Gast Grün', 'Besucher', 'Freundlich in Grün für Gäste. Fortlaufende Nummer, nicht personalisiert.', { title: 'GAST', color: C.gruen, titleSize: 40, sub: 'Herzlich willkommen!' }),
      hochGross('bs-hoch', 'Besucher Hochformat', 'Besucher', 'Hochformat mit Schreibfeld für den Namen und fortlaufender Nummer.', { title: 'BESUCHER', color: C.rot, sub: '{Firmenname}' }),
      grossText('bs-lieferant', 'Lieferant', 'Besucher', 'Für Fahrer und Lieferanten. Hinweis auf den Lieferbereich.', { title: 'LIEFERANT', color: C.grau, sub: 'Nur Wareneingang und Laderampe', note: 'Zutritt nur zum Lieferbereich. Bitte an der Pforte abgeben.' }),

      band('az-azubi', 'Auszubildende', 'Ausbildung', 'Für Azubis: Ausbildungsberuf und Ausbildungsjahr in der Zeile darunter.', { title: 'AUSZUBILDENDE/R', color: C.lila, titleSize: 12, l1: '{Funktion}', l3: 'Ausbildung bis {GueltigBis}' }),
      minimal('az-praktikum', 'Praktikum', 'Ausbildung', 'Schlicht, mit Zeitraum des Praktikums.', { color: C.lila, line: 'Praktikum {GueltigAb} – {GueltigBis}' }),
      streifen('az-werkstudent', 'Werkstudent', 'Ausbildung', 'Seitenstreifen „STUDENT“, Abteilung in Farbe.', { title: 'WERKSTUDENT', color: C.tuerkis, line: '{Abteilung}' }),

      hochGross('va-teilnehmer', 'Teilnehmer', 'Veranstaltung', 'Namensschild für Messen und Seminare: Vorname groß, Firma darunter.', { title: 'TEILNEHMER', color: C.blau, personal: true }),
      hochGross('va-referent', 'Referent', 'Veranstaltung', 'Wie „Teilnehmer“, Fußband in Bordeaux.', { title: 'REFERENT', color: C.bordeaux, personal: true }),
      hochGross('va-presse', 'Presse', 'Veranstaltung', 'Für Presse und Fotografen, nicht personalisiert mit Schreibfeld.', { title: 'PRESSE', color: C.schwarz }),
      hochGross('va-crew', 'Crew', 'Veranstaltung', 'Für das Orga-Team einer Veranstaltung.', { title: 'CREW', color: C.orange, personal: true, titleSize: 20 }),

      funktion('si-ersthelfer', 'Ersthelfer', 'Sicherheit & Erste Hilfe', 'Grün mit weißem Kreuz, Ausbildung gültig bis.', { title: 'ERSTHELFER', sub: 'Im Notfall bin ich für dich da.', color: '#1f8f4e', symbol: 'cross' }),
      funktion('si-brandschutz', 'Brandschutzhelfer', 'Sicherheit & Erste Hilfe', 'Rot, für ausgebildete Brandschutzhelfer.', { title: 'BRANDSCHUTZHELFER', sub: 'Brand melden: Notruf 112', color: '#c62828', symbol: 'B' }),
      funktion('si-evakuierung', 'Evakuierungshelfer', 'Sicherheit & Erste Hilfe', 'Grün, für Räumungs- und Evakuierungshelfer.', { title: 'EVAKUIERUNGSHELFER', sub: 'Bei Alarm: Ruhe bewahren, Sammelplatz aufsuchen.', color: '#2e7d32', symbol: 'E' }),
      funktion('si-sicherheit', 'Sicherheitsdienst', 'Sicherheit & Erste Hilfe', 'Schwarz für Werkschutz und Sicherheitsdienst.', { title: 'SICHERHEITSDIENST', sub: '{Firmenname}', color: C.schwarz, symbol: 'S', l2: 'Gültig bis {GueltigBis}' }),

      zutritt('zp-zutritt', 'Zutrittskarte', 'Zutritt & Parken', 'Ohne Foto: große Nummer und Barcode, z. B. für Türen und Zeiterfassung.', { title: 'ZUTRITTSKARTE', color: C.grau }),
      park('zp-park', 'Parkausweis', 'Zutritt & Parken', 'Großes „P“, Feld für das Kennzeichen zum Beschriften.', { title: 'PARKAUSWEIS', sub: 'Mitarbeiter-parkplatz', color: C.blau }),
      grossText('zp-ersatz', 'Ersatzausweis', 'Zutritt & Parken', 'Tagesausweis, wenn jemand den eigenen vergessen hat. Fortlaufende Nummer.', { title: 'ERSATZAUSWEIS', titleSize: 24, color: C.gelb, sub: 'Nur heute gültig', note: 'Bitte am Ende des Tages an der Pforte abgeben.' }),

      band('vs-mitglied', 'Mitgliedsausweis', 'Verein & Schule', 'Für Vereine: Mitglied seit, Mitgliedsnummer, QR-Code.', { title: 'MITGLIEDSAUSWEIS', color: C.bordeaux, titleSize: 12, l1: 'Mitglied seit {Eintrittsdatum}', l2: '{Funktion}', l3: 'Gültig bis {GueltigBis}' }),
      hochKopf('vs-schule', 'Schülerausweis', 'Verein & Schule', 'Hochformat mit Klasse (Abteilung) und Schuljahr.', { title: 'SCHÜLERAUSWEIS', titleSize: 12, sub: '{Firmenname}', color: C.petrol, line: 'Klasse {Abteilung}' })
    ];
  };
  var cache = null;
  G.all = function () { if (!cache) cache = G.build(); return cache; };
  G.byId = function (id) { return G.all().find(function (t) { return t.id === id; }) || null; };
  /* Welche eigenen Vorlagen stammen aus dieser Galerie-Vorlage? */
  G.copiesOf = function (gid) { return BF.state.templates.filter(function (t) { return t.gallery && t.gallery.id === gid; }); };

  /* Übernehmen: tiefe Kopie mit neuer ID, eindeutigem Namen, Herkunftsvermerk */
  G.adopt = function (gt) {
    var n = BF.clone(gt);
    ['front', 'back'].forEach(function (s) { (n[s].elements || []).forEach(function (e) { e.id = BF.uid('el'); }); });
    n.id = BF.uid('tpl'); n.created = n.modified = Date.now(); n.version = 1;
    n.gallery = { id: gt.id, version: gt.version || 1 };
    var name = gt.name, i = 2;
    while (BF.tplByName(name)) name = gt.name + ' ' + i++;
    n.name = name;
    if (n.category && BF.state.settings.categories.indexOf(n.category) < 0) { BF.state.settings.categories.push(n.category); BF.saveSettings(); }
    return BF.saveTpl(n).then(function () { return n; });
  };

  /* ---------- Ansicht ---------- */
  var st = { cat: '', q: '', fmt: '' };
  var thumbs = {};
  function thumb(t, side) {
    var co = BF.Companies.standard();
    var k = t.id + side + '|' + (co ? JSON.stringify(co).length + co.name : '');
    if (thumbs[k]) return Promise.resolve(thumbs[k]);
    return BF.Render.thumb(t, side).then(function (d) { thumbs[k] = d; return d; });
  }

  /* Galerie als großes Fenster über der Vorlagenübersicht */
  var openRoot = null;
  G.open = function () {
    var box = BF.h('div', { class: 'gal-root' });
    openRoot = box;
    G.render(box);
    var p = BF.dialog({ title: '✨ Vorlagengalerie', body: box, xwide: true, buttons: [{ label: 'Schließen', value: null }] });
    var all = document.querySelectorAll('.modal'); all[all.length - 1].classList.add('gal-modal');
    return p.then(function () { openRoot = null; });
  };
  G.render = function (root) {
    root.innerHTML = '';
    var all = G.all();
    var q = BF.normalize(st.q);
    var list = all.filter(function (t) {
      if (st.cat && t.category !== st.cat) return false;
      if (st.fmt && (t.orientation === 'portrait' ? 'hoch' : 'quer') !== st.fmt) return false;
      if (q && BF.normalize(t.name + ' ' + t.category + ' ' + t.description).indexOf(q) < 0) return false;
      return true;
    });
    var lay = BF.h('div', { class: 'lib-layout gal-layout' });
    var side = BF.h('div');
    side.appendChild(BF.h('h4', { text: 'Kategorien', style: 'margin-top:4px' }));
    var ul = BF.h('ul', { class: 'cat-list' });
    function li(label, val, n) {
      var x = BF.h('li', { class: st.cat === val ? 'active' : '' }, [BF.h('span', { text: label }), BF.h('span', { class: 'muted', text: String(n) })]);
      x.onclick = function () { st.cat = val; G.render(root); };
      return x;
    }
    ul.appendChild(li('Alle', '', all.length));
    G.CATS.forEach(function (c) { ul.appendChild(li(c, c, all.filter(function (t) { return t.category === c; }).length)); });
    side.appendChild(ul);
    side.appendChild(BF.h('h4', { text: 'Format', style: 'margin-top:16px' }));
    var fm = BF.h('div', { class: 'gal-seg' });
    [['', 'Alle'], ['quer', 'Quer'], ['hoch', 'Hoch']].forEach(function (f) {
      var b = BF.h('button', { class: st.fmt === f[0] ? 'active' : '', text: f[1] });
      b.onclick = function () { st.fmt = f[0]; G.render(root); };
      fm.appendChild(b);
    });
    side.appendChild(fm);
    side.appendChild(BF.h('div', { class: 'gal-info' }, [
      BF.h('b', { text: '🔒 Originale bleiben unverändert' }),
      BF.h('span', { text: 'Übernimm eine Vorlage, dann erscheint eine Kopie in deiner Vorlagenübersicht. Nur die Kopie kannst du bearbeiten.' })
    ]));
    var std = BF.Companies.standard();
    side.appendChild(BF.h('div', { class: 'gal-info' }, [
      BF.h('b', { text: '🏢 ' + (std ? std.name : 'Noch keine Firma angelegt') }),
      BF.h('span', { text: std ? 'Firmenname, Anschrift und Logo kommen aus Einstellungen → Firmen.' : 'Die Vorschau zeigt eine Beispielfirma. Leg deine Firma an, dann erscheinen hier gleich dein Name, deine Anschrift und dein Logo.' }),
      std ? null : BF.h('button', { class: 'btn small', style: 'margin-top:6px;align-self:flex-start', text: 'Firma anlegen…', onclick: function () { BF.Companies.edit(null).then(function (c) { if (c) { thumbs = {}; G.render(root); } }); } })
    ]));
    lay.appendChild(side);

    var main = BF.h('div');
    var search = BF.h('input', { type: 'search', placeholder: 'In der Galerie suchen…', value: st.q, style: 'width:240px' });
    search.oninput = BF.debounce(function () { var p = search.selectionStart; st.q = search.value; G.render(root); var s2 = root.querySelector('input[type=search]'); s2.focus(); try { s2.setSelectionRange(p, p); } catch (e) {} }, 250);
    main.appendChild(BF.h('div', { class: 'page-head' }, [BF.h('h2', { text: st.cat || 'Alle Galerie-Vorlagen' }), search, BF.h('span', { class: 'spacer' }),
      BF.h('span', { class: 'muted', text: list.length + ' von ' + all.length + ' Vorlagen' })]));
    var tiles = BF.h('div', { class: 'tiles' });
    list.forEach(function (t) {
      var copies = G.copiesOf(t.id);
      var imgs = BF.h('div', { class: 'imgs', title: 'Vorschau ansehen' });
      imgs.onclick = function () { G.detail(t, root); };
      var f = BF.h('img', { alt: '' }); imgs.appendChild(f); thumb(t, 'front').then(function (d) { f.src = d; });
      if (t.back.enabled) { var b = BF.h('img', { class: 'back', alt: '' }); imgs.appendChild(b); thumb(t, 'back').then(function (d) { b.src = d; }); }
      if (copies.length) imgs.appendChild(BF.h('span', { class: 'gal-badge', text: '✓ Übernommen' }));
      var tile = BF.h('div', { class: 'tile gal-tile' + (copies.length ? ' taken' : '') }, [
        imgs,
        BF.h('div', { class: 'meta' }, [
          BF.h('b', { text: t.name }),
          BF.h('small', { text: t.category + ' · ' + (t.orientation === 'portrait' ? 'Hochformat' : 'Querformat') + (t.back.enabled ? ' · beidseitig' : '') + (t.personalized === false ? ' · nummeriert' : '') }),
          BF.h('p', { class: 'gal-desc', text: t.description })
        ]),
        BF.h('div', { class: 'acts' }, [
          BF.h('button', { class: 'btn small', text: 'Vorschau', onclick: function () { G.detail(t, root); } }),
          BF.h('span', { class: 'spacer' }),
          copies.length
            ? BF.h('button', { class: 'btn small', text: 'Bearbeiten', title: 'Deine übernommene Kopie im Editor öffnen', onclick: function () { closeGallery(); BF.App.show('editor'); BF.Editor.open(copies[0].id); } })
            : BF.h('button', { class: 'btn small primary', text: '＋ Übernehmen', onclick: function () { take(t, root); } })
        ])
      ]);
      tiles.appendChild(tile);
    });
    main.appendChild(tiles);
    lay.appendChild(main);
    root.appendChild(lay);
  };

  function take(t, root) {
    return G.adopt(t).then(function (n) {
      BF.Library.render();
      if (openRoot) G.render(openRoot);
      return BF.dialog({
        title: 'Vorlage übernommen',
        body: BF.h('div', {}, [
          BF.h('p', {}, [document.createTextNode('„'), BF.h('b', { text: n.name }), document.createTextNode('“ ist jetzt in deinen Vorlagen. Setz dort dein Logo ein und pass Farben und Texte an.')]),
          BF.h('p', { class: 'muted', text: 'Das Original in der Galerie bleibt unverändert. Du kannst es jederzeit noch einmal übernehmen.' }),
          BF.Companies.all().length ? null : BF.h('div', { class: 'notice warn', text: 'Tipp: Leg unter Einstellungen → Firmen deine Firma mit Anschrift und Logo an. Bis dahin bleiben Firmenname, Anschrift und Logo auf dem Ausweis leer.' })
        ]),
        buttons: [{ label: 'Weiter stöbern', value: null }, { label: 'Jetzt bearbeiten', value: 'edit', primary: true }]
      }).then(function (v) { if (v === 'edit') { closeGallery(); BF.App.show('editor'); BF.Editor.open(n.id); } });
    });
  }
  G.take = take;
  function closeGallery() {
    var m = document.querySelector('.gal-modal'); if (!m) return;
    var x = m.querySelector('.modal-head .icon-btn'); if (x) x.click();
  }

  G.detail = function (t, root) {
    var copies = G.copiesOf(t.id);
    var imgs = BF.h('div', { class: 'gal-detail-imgs' });
    var f = BF.h('img'); imgs.appendChild(f); BF.Render.thumb(t, 'front').then(function (d) { f.src = d; });
    if (t.back.enabled) { var b = BF.h('img'); imgs.appendChild(b); BF.Render.thumb(t, 'back').then(function (d) { b.src = d; }); }
    var used = {};
    ['front', 'back'].forEach(function (s) { if (s === 'back' && !t.back.enabled) return; t[s].elements.forEach(function (e) { String(e.text || e.value || '').replace(/\{(\w+)\}/g, function (m, k) { used[k] = 1; }); }); });
    var body = BF.h('div', {}, [
      imgs,
      BF.h('p', {}, [BF.h('b', { text: t.name }), document.createTextNode(' · ' + t.category + ' · ' + (t.orientation === 'portrait' ? 'Hochformat' : 'Querformat') + (t.back.enabled ? ' · beidseitig' : ' · einseitig'))]),
      BF.h('p', { text: t.description }),
      BF.h('p', { class: 'muted', text: 'Verwendete Felder: ' + Object.keys(used).join(', ') }),
      BF.h('div', { class: 'notice', text: '🔒 Galerie-Vorlagen sind schreibgeschützt. „Übernehmen“ legt eine bearbeitbare Kopie in deiner Vorlagenübersicht an.' }),
      copies.length ? BF.h('div', { class: 'notice warn', text: 'Schon übernommen als: ' + copies.map(function (c) { return '„' + c.name + '“'; }).join(', ') + '. Nochmal übernehmen legt eine weitere Kopie an.' }) : null
    ]);
    BF.dialog({ title: 'Vorschau', body: body, wide: true, buttons: [{ label: 'Schließen', value: null }, { label: copies.length ? 'Nochmal übernehmen' : '＋ Übernehmen', value: 'take', primary: true }] })
      .then(function (v) { if (v === 'take') take(t, root); });
  };
})();
