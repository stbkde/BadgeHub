/* BadgeHub – mitgelieferte Vorlagen und Element-Vorgaben */
(function () {
  var D = {};
  BF.Defaults = D;

  /* Vorgaben für neue Elemente (Maße in mm, Schrift in pt) */
  D.element = function (type, props) {
    var base = { id: BF.uid('el'), type: type, name: '', x: 5, y: 5, w: 30, h: 6, rot: 0, opacity: 1, hidden: false, locked: false };
    var byType = {
      text: { name: 'Text', text: 'Text', font: 'Arial', size: 8, color: '#000000', bold: false, italic: false, underline: false, align: 'left', valign: 'top', lineHeight: 1.15, wrap: false, fit: 'none', dateSource: 'entry', dateFormat: 'TT.MM.JJJJ', upper: false },
      image: { name: 'Bild', src: '', fit: 'contain', label: 'Bild', w: 25, h: 12, radius: 0 },
      rect: { name: 'Rechteck', fill: '#1f6fb2', stroke: 'none', strokeWidth: 0, radius: 0, w: 20, h: 10 },
      ellipse: { name: 'Kreis/Ellipse', fill: '#1f6fb2', stroke: 'none', strokeWidth: 0, w: 12, h: 12 },
      line: { name: 'Linie', color: '#000000', strokeWidth: 0.3, dash: false, w: 40, h: 0.3 },
      photo: { name: 'Mitarbeiterfoto', shape: 'rect', radius: 2, borderColor: 'none', borderWidth: 0, fit: 'cover', w: 24, h: 31 },
      barcode: { name: 'Barcode', value: '{Mitarbeiternummer}', format: 'CODE128', showText: true, fontSize: 6, color: '#000000', w: 35, h: 10 },
      qr: { name: 'QR-Code', value: '{Mitarbeiternummer}', ecl: 'M', color: '#000000', bg: 'none', w: 14, h: 14 }
    };
    return Object.assign(base, byType[type] || {}, props || {});
  };
  var E = D.element;

  D.emptySide = function () { return { bg: '#ffffff', bgImage: '', bgFit: 'cover', elements: [] }; };

  D.newTemplate = function (name, category) {
    var b = D.emptySide(); b.enabled = false;
    return { id: BF.uid('tpl'), name: name || 'Neue Vorlage', category: category || 'Mitarbeiter', description: '', version: 1, created: Date.now(), modified: Date.now(), orientation: 'landscape', front: D.emptySide(), back: b };
  };

  var ADDRESS = 'Musterwerk GmbH & Co. KG\nBeispielweg 12\n12345 Musterstadt\nTelefon 01234 5678-0';

  /* Nachbau des aktuellen Mitarbeiter-Ausweises (Querformat) */
  D.mitarbeiterAusweis = function () {
    var t = D.newTemplate('Mitarbeiter-Ausweis', 'Mitarbeiter');
    t.description = 'Nachbau des bisherigen Mitarbeiter-Ausweises. Logo oben rechts per Klick auf das Bildfeld einsetzen.';
    t.front.elements = [
      E('text', { name: 'Firmenadresse', text: ADDRESS, x: 3, y: 2.2, w: 42, h: 11.4, size: 7.5, lineHeight: 1.03, color: '#222222' }),
      E('text', { name: 'RB-Nr.', text: 'RB-Nr.: DE/XX/00000-00', x: 3, y: 13.6, w: 36, h: 2.6, size: 5.5, color: '#333333' }),
      E('image', { name: 'Logo', label: 'Logo', x: 45, y: 1.8, w: 37.5, h: 10, fit: 'contain' }),
      E('text', { name: 'Titel', text: 'Mitarbeiter-Ausweis', x: 38, y: 11.6, w: 44.5, h: 5.2, size: 12.5, bold: true, align: 'right' }),
      E('line', { name: 'Trennlinie', x: 3, y: 17.3, w: 79.5, h: 0.3, strokeWidth: 0.3 }),
      E('photo', { name: 'Mitarbeiterfoto', x: 3.5, y: 19.2, w: 24.5, h: 31.3 }),
      E('text', { name: 'Nr.-Beschriftung', text: 'Nr.', x: 30.3, y: 20.8, w: 6, h: 3.4, size: 8 }),
      E('text', { name: 'Mitarbeiternummer', text: '{Mitarbeiternummer}', x: 36.3, y: 20.8, w: 18, h: 3.4, size: 8, fit: 'shrink' }),
      E('text', { name: 'vom-Beschriftung', text: 'vom', x: 55.6, y: 20.6, w: 7, h: 3.4, size: 8 }),
      E('text', { name: 'Datum', text: '{Datum}', x: 62.8, y: 20.6, w: 20, h: 3.4, size: 8, dateSource: 'entry' }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 30.3, y: 26.4, w: 52, h: 4.8, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 30.3, y: 31.3, w: 52, h: 4.8, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Abteilung', text: '{Abteilung}', x: 30.6, y: 43.9, w: 52, h: 3.6, size: 8, fit: 'shrink' })
    ];
    t.back.enabled = false;
    t.back.elements = [
      E('text', { name: 'Hinweis', text: 'Dieser Ausweis ist nicht übertragbar und bleibt Eigentum der\nMusterwerk GmbH & Co. KG. Bei Verlust bitte sofort melden.\nGefunden? Bitte zurücksenden an:', x: 5, y: 5, w: 75.6, h: 10, size: 6.5, align: 'center' }),
      E('text', { name: 'Adresse Rückseite', text: 'Musterwerk GmbH & Co. KG · Beispielweg 12 · 12345 Musterstadt', x: 5, y: 15.5, w: 75.6, h: 3, size: 6.5, bold: true, align: 'center' }),
      E('barcode', { name: 'Barcode', x: 22.8, y: 24, w: 40, h: 12, fontSize: 6.5 }),
      E('text', { name: 'Gültigkeit', text: 'Gültig bis: {GueltigBis}', x: 5, y: 41, w: 75.6, h: 3.4, size: 7, align: 'center' }),
      E('text', { name: 'Unterschrift', text: 'Unterschrift Inhaber/in', x: 47, y: 48.5, w: 34, h: 2.6, size: 5.5, align: 'center', color: '#555555' }),
      E('line', { name: 'Unterschriftslinie', x: 47, y: 48, w: 34, h: 0.2, strokeWidth: 0.2, color: '#555555' })
    ];
    return t;
  };

  /* wie der Mitarbeiter-Ausweis, Rückseite mit Zugangsdaten als Barcode (Login/Passwort) */
  D.LOGIN_NAME = 'Mitarbeiter-Ausweis mit Zugang';
  D.mitarbeiterZugang = function () {
    var t = D.mitarbeiterAusweis();
    t.name = D.LOGIN_NAME;
    t.description = 'Wie der Mitarbeiter-Ausweis, auf der Rückseite Login und Passwort als Barcode zum Anmelden per Scanner. Format unter Einstellungen → Allgemein.';
    t.back.enabled = true;
    t.back.elements = [
      E('text', { name: 'Hinweis', text: 'Dieser Ausweis ist nicht übertragbar und bleibt Eigentum der Musterwerk GmbH & Co. KG.\nBei Verlust bitte sofort melden. Gefunden? Bitte zurücksenden an:', x: 4, y: 3, w: 77.6, h: 6.4, size: 6, align: 'center' }),
      E('text', { name: 'Adresse Rückseite', text: 'Musterwerk GmbH & Co. KG · Beispielweg 12 · 12345 Musterstadt', x: 4, y: 9.6, w: 77.6, h: 3, size: 6, bold: true, align: 'center' }),
      E('text', { name: 'Beschriftung Anmeldung', text: 'Anmeldung am PC: Barcode scannen', x: 4, y: 17, w: 77.6, h: 3, size: 6.5, align: 'center', color: '#444444' }),
      E('barcode', { name: 'Zugangsdaten', value: '{Zugangsdaten}', x: 4, y: 20.5, w: 77.6, h: 13, showText: false }),
      E('text', { name: 'Login', text: 'Login: {Login}', x: 4, y: 34.5, w: 77.6, h: 3, size: 6.5, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Gültigkeit', text: 'Gültig bis: {GueltigBis}', x: 4, y: 41, w: 40, h: 3.4, size: 7 }),
      E('text', { name: 'Unterschrift', text: 'Unterschrift Inhaber/in', x: 47, y: 48.5, w: 34, h: 2.6, size: 5.5, align: 'center', color: '#555555' }),
      E('line', { name: 'Unterschriftslinie', x: 47, y: 48, w: 34, h: 0.2, strokeWidth: 0.2, color: '#555555' })
    ];
    return t;
  };

  D.dienstleisterAusweis = function () {
    var t = D.newTemplate('Dienstleister-Ausweis', 'Dienstleister');
    t.description = 'Für externe Dienstleister. Farbband in Abteilungsfarbe, Firma des Dienstleisters, QR-Code.';
    t.front.elements = [
      E('rect', { name: 'Farbband', x: 0, y: 0, w: 85.6, h: 9, fill: 'dept' }),
      E('text', { name: 'Titel', text: 'DIENSTLEISTER', x: 3, y: 1.6, w: 50, h: 6, size: 13, bold: true, color: '#ffffff', valign: 'middle' }),
      E('image', { name: 'Logo', label: 'Logo', x: 58, y: 1, w: 25, h: 7, fit: 'contain' }),
      E('photo', { name: 'Mitarbeiterfoto', x: 3.5, y: 12, w: 22, h: 28.5, shape: 'rounded', radius: 1.5 }),
      E('text', { name: 'Name', text: '{Vorname} {Nachname}', x: 29, y: 12.5, w: 53, h: 5, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Firma', text: '{Firma}', x: 29, y: 18, w: 53, h: 4, size: 8.5, fit: 'shrink' }),
      E('text', { name: 'Nummer', text: 'Ausweis-Nr. {Mitarbeiternummer}', x: 29, y: 23.5, w: 36, h: 3.4, size: 7 }),
      E('text', { name: 'Gültigkeit', text: 'Gültig bis {GueltigBis}', x: 29, y: 27.5, w: 36, h: 3.4, size: 7, bold: true }),
      E('text', { name: 'Einsatzbereich', text: '{Einsatzbereich}', x: 29, y: 31.5, w: 36, h: 3.4, size: 7, italic: true, fit: 'shrink' }),
      E('text', { name: 'Ansprechpartner', text: 'Ansprechpartner: {Ansprechpartner}', x: 29, y: 35.5, w: 36, h: 3, size: 6, color: '#444444', fit: 'shrink' }),
      E('qr', { name: 'QR-Code', x: 67, y: 24, w: 15, h: 15 }),
      E('line', { name: 'Linie', x: 3, y: 43, w: 79.6, h: 0.25, strokeWidth: 0.25, color: '#888888' }),
      E('text', { name: 'Adresse', text: 'Musterwerk GmbH & Co. KG · Beispielweg 12 · 12345 Musterstadt · Telefon 01234 5678-0', x: 3, y: 45, w: 79.6, h: 3, size: 5.5, color: '#444444', fit: 'shrink' }),
      E('text', { name: 'Hinweis', text: 'Nur in Verbindung mit gültigem Lichtbildausweis', x: 3, y: 48.5, w: 79.6, h: 3, size: 5.5, italic: true, color: '#444444' })
    ];
    return t;
  };

  D.unterfirmaAusweis = function () {
    var t = D.newTemplate('Unterfirma-Ausweis (Hochformat)', 'Unterfirmen');
    t.orientation = 'portrait';
    t.description = 'Hochformat-Beispiel für Unterfirmen. Firmenname kommt aus dem Feld „Firma“ des Mitarbeiters.';
    t.front.elements = [
      E('image', { name: 'Logo', label: 'Logo', x: 7, y: 3.5, w: 40, h: 11, fit: 'contain' }),
      E('text', { name: 'Firma', text: '{Firma}', x: 3, y: 15.5, w: 48, h: 4, size: 8, bold: true, align: 'center', fit: 'shrink' }),
      E('photo', { name: 'Mitarbeiterfoto', x: 13, y: 21.5, w: 28, h: 35, shape: 'rect', borderColor: 'dept', borderWidth: 0.6 }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 3, y: 59, w: 48, h: 5, size: 11, bold: true, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 3, y: 64, w: 48, h: 5, size: 11, bold: true, align: 'center', fit: 'shrink' }),
      E('text', { name: 'Abteilung', text: '{Abteilung}', x: 3, y: 70, w: 48, h: 3.6, size: 7.5, align: 'center', fit: 'shrink' }),
      E('rect', { name: 'Fußband', x: 0, y: 77.6, w: 54, h: 8, fill: 'dept' }),
      E('text', { name: 'Nummer', text: 'Nr. {Mitarbeiternummer}', x: 3, y: 79.5, w: 48, h: 4, size: 8, bold: true, color: '#ffffff', align: 'center' })
    ];
    return t;
  };

  /* Dienstleister im Stil des Mitarbeiter-Ausweises: oben links „Mitarbeiter der Firma:“ + Anschrift der Fremdfirma */
  D.DL_ADDR_NAME = 'Dienstleister-Ausweis (Firmenadresse)';
  D.dienstleisterAdresse = function () {
    var t = D.newTemplate(D.DL_ADDR_NAME, 'Dienstleister');
    t.description = 'Wie der Mitarbeiter-Ausweis, oben links steht „Mitarbeiter der Firma:“ mit Name, Anschrift und Telefon der Dienstleister-Firma.';
    t.front.elements = [
      E('text', { name: 'Mitarbeiter der Firma', text: 'Mitarbeiter der Firma:', x: 3, y: 1.6, w: 42, h: 2.8, size: 6, color: '#444444' }),
      E('text', { name: 'Firmenadresse', text: '{FirmaAdresse}', x: 3, y: 4.4, w: 42, h: 12.4, size: 7.5, lineHeight: 1.03, color: '#222222', fit: 'shrink' }),
      E('image', { name: 'Logo', label: 'Logo', x: 45, y: 1.8, w: 37.5, h: 10, fit: 'contain' }),
      E('text', { name: 'Titel', text: 'Dienstleister-Ausweis', x: 38, y: 11.6, w: 44.5, h: 5.2, size: 12.5, bold: true, align: 'right', fit: 'shrink' }),
      E('line', { name: 'Trennlinie', x: 3, y: 17.3, w: 79.5, h: 0.3, strokeWidth: 0.3 }),
      E('photo', { name: 'Mitarbeiterfoto', x: 3.5, y: 19.2, w: 24.5, h: 31.3 }),
      E('text', { name: 'Nr.-Beschriftung', text: 'Nr.', x: 30.3, y: 20.8, w: 6, h: 3.4, size: 8 }),
      E('text', { name: 'Ausweisnummer', text: '{Mitarbeiternummer}', x: 36.3, y: 20.8, w: 17, h: 3.4, size: 8, fit: 'shrink' }),
      E('text', { name: 'gültig-bis-Beschriftung', text: 'gültig bis', x: 53.6, y: 20.8, w: 13, h: 3.4, size: 8 }),
      E('text', { name: 'Gültig bis', text: '{GueltigBis}', x: 66.4, y: 20.8, w: 16.4, h: 3.4, size: 8, fit: 'shrink' }),
      E('text', { name: 'Vorname', text: '{Vorname}', x: 30.3, y: 26.4, w: 52, h: 4.8, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Nachname', text: '{Nachname}', x: 30.3, y: 31.3, w: 52, h: 4.8, size: 11, bold: true, fit: 'shrink' }),
      E('text', { name: 'Einsatzbereich', text: '{Einsatzbereich}', x: 30.6, y: 43.9, w: 52, h: 3.6, size: 8, fit: 'shrink' })
    ];
    t.back.enabled = false;
    return t;
  };

  D.VISITOR_NAME = 'Besucherausweis';
  D.besucherAusweis = function () {
    var t = D.newTemplate(D.VISITOR_NAME, 'Besucher');
    t.personalized = false;
    t.description = 'Nicht personalisiert: Beim Drucken nur die Anzahl angeben. Jede Karte bekommt eine fortlaufende Besuchernummer (auch als QR-Code). Name und Firma können vorab eingetragen oder von Hand ergänzt werden.';
    t.front.elements = [
      E('rect', { name: 'Farbband', x: 0, y: 0, w: 85.6, h: 11, fill: '#c8323c' }),
      E('text', { name: 'Titel', text: 'BESUCHER', x: 3, y: 1.8, w: 50, h: 7.4, size: 18, bold: true, color: '#ffffff', valign: 'middle' }),
      E('image', { name: 'Logo', label: 'Logo', x: 58, y: 1.5, w: 25, h: 8, fit: 'contain' }),
      E('text', { name: 'Nr.-Beschriftung', text: 'Nr.', x: 3, y: 15, w: 10, h: 4, size: 9, color: '#444444' }),
      E('text', { name: 'Besuchernummer', text: '{Besuchernummer}', x: 3, y: 19, w: 52, h: 10, size: 24, bold: true, fit: 'shrink' }),
      E('qr', { name: 'QR-Code', value: '{Besuchernummer}', x: 64, y: 14, w: 18.5, h: 18.5 }),
      E('text', { name: 'Name', text: '{Vorname} {Nachname}', x: 3, y: 31.5, w: 79.5, h: 4.4, size: 9.5, bold: true, fit: 'shrink' }),
      E('line', { name: 'Linie Name', x: 3, y: 36.2, w: 79.5, h: 0.2, strokeWidth: 0.2, color: '#999999' }),
      E('text', { name: 'Firma', text: '{Firma}', x: 3, y: 37, w: 79.5, h: 3.6, size: 7.5, fit: 'shrink' }),
      E('text', { name: 'Beschriftung Name', text: 'Name / Firma', x: 3, y: 40.6, w: 40, h: 2.6, size: 5.5, color: '#777777' }),
      E('text', { name: 'Datum', text: 'Ausgegeben am {Ausstellungsdatum}', x: 44, y: 40.6, w: 38.5, h: 2.6, size: 5.5, color: '#777777', align: 'right' }),
      E('text', { name: 'Adresse', text: 'Musterwerk GmbH & Co. KG · Beispielweg 12 · 12345 Musterstadt · Telefon 01234 5678-0', x: 3, y: 45.5, w: 79.6, h: 3, size: 5.5, color: '#444444', fit: 'shrink' }),
      E('text', { name: 'Hinweis', text: 'Nur in Begleitung gültig. Bitte beim Verlassen des Geländes abgeben.', x: 3, y: 49, w: 79.6, h: 3, size: 5.5, italic: true, color: '#444444' })
    ];
    return t;
  };

  D.all = function () { return [D.mitarbeiterAusweis(), D.dienstleisterAdresse(), D.dienstleisterAusweis(), D.unterfirmaAusweis(), D.besucherAusweis(), D.mitarbeiterZugang()]; };

  /* Kalibrierkarte: Rahmen in 1 mm / 2 mm Abstand, Lineale, Fadenkreuz */
  D.calibrationCard = function () {
    var t = D.newTemplate('Kalibrierkarte', 'System');
    var els = t.front.elements;
    var W = BF.CARD.w, H = BF.CARD.h;
    els.push(E('rect', { x: 1, y: 1, w: W - 2, h: H - 2, fill: 'none', stroke: '#000000', strokeWidth: 0.15 }));
    els.push(E('rect', { x: 2, y: 2, w: W - 4, h: H - 4, fill: 'none', stroke: '#d00000', strokeWidth: 0.15 }));
    for (var x = 0; x <= W; x += 1) {
      var len = x % 10 === 0 ? 4 : x % 5 === 0 ? 2.5 : 1.2;
      els.push(E('rect', { x: x - 0.05, y: 0, w: 0.1, h: len, fill: '#000000' }));
      els.push(E('rect', { x: x - 0.05, y: H - len, w: 0.1, h: len, fill: '#000000' }));
      if (x % 10 === 0 && x > 0 && x < W) els.push(E('text', { text: String(x), x: x - 3, y: 4.2, w: 6, h: 2.5, size: 5, align: 'center' }));
    }
    for (var y = 0; y <= H; y += 1) {
      var l2 = y % 10 === 0 ? 4 : y % 5 === 0 ? 2.5 : 1.2;
      els.push(E('rect', { x: 0, y: y - 0.05, w: l2, h: 0.1, fill: '#000000' }));
      els.push(E('rect', { x: W - l2, y: y - 0.05, w: l2, h: 0.1, fill: '#000000' }));
      if (y % 10 === 0 && y > 0 && y < H) els.push(E('text', { text: String(y), x: 4.5, y: y - 1.2, w: 5, h: 2.5, size: 5 }));
    }
    els.push(E('rect', { x: W / 2 - 0.05, y: H / 2 - 6, w: 0.1, h: 12, fill: '#000000' }));
    els.push(E('rect', { x: W / 2 - 6, y: H / 2 - 0.05, w: 12, h: 0.1, fill: '#000000' }));
    els.push(E('ellipse', { x: W / 2 - 3, y: H / 2 - 3, w: 6, h: 6, fill: 'none', stroke: '#000000', strokeWidth: 0.15 }));
    els.push(E('text', { text: 'KALIBRIERKARTE', x: 15, y: 12, w: W - 30, h: 5, size: 10, bold: true, align: 'center' }));
    els.push(E('text', { text: 'Schwarzer Rahmen = 1 mm, roter Rahmen = 2 mm vom Rand.\nLiegt der Rahmen links breiter als rechts: Versatz X negativ eintragen.\nOben breiter als unten: Versatz Y negativ eintragen.', x: 10, y: 35, w: W - 20, h: 10, size: 5.5, align: 'center' }));
    t.back.enabled = true;
    t.back.elements = BF.clone(els).map(function (e) { e.id = BF.uid('el'); return e; });
    t.back.elements.push(E('text', { text: 'RÜCKSEITE', x: 15, y: 19, w: W - 30, h: 4, size: 8, bold: true, align: 'center', color: '#d00000' }));
    t.front.elements.push(E('text', { text: 'VORDERSEITE', x: 15, y: 19, w: W - 30, h: 4, size: 8, bold: true, align: 'center', color: '#d00000' }));
    return t;
  };

  D.FONTS = ['Arial', 'Arial Narrow', 'Helvetica', 'Calibri', 'Segoe UI', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Franklin Gothic Medium', 'Century Gothic', 'Times New Roman', 'Georgia', 'Cambria', 'Courier New', 'Consolas', 'Impact'];
})();
