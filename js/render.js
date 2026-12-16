/* BadgeHub – Kartendarstellung (ein Renderer für Editor, Vorschau, Kacheln und Druck) */
(function () {
  var R = {};
  BF.Render = R;

  R.cardSize = function (tpl) {
    return tpl && tpl.orientation === 'portrait' ? { w: BF.CARD.h, h: BF.CARD.w } : { w: BF.CARD.w, h: BF.CARD.h };
  };

  /* ---------- Platzhalter ---------- */
  R.PLACEHOLDERS = [
    { key: 'Vorname', label: 'Vorname' },
    { key: 'Nachname', label: 'Nachname' },
    { key: 'Name', label: 'Vor- und Nachname' },
    { key: 'Mitarbeiternummer', label: 'Mitarbeiternummer' },
    { key: 'Abteilung', label: 'Abteilung' },
    { key: 'AbteilungKuerzel', label: 'Abteilungskürzel' },
    { key: 'Eintrittsdatum', label: 'Eintrittsdatum' },
    { key: 'Ausstellungsdatum', label: 'Ausstellungsdatum (Druckdatum)' },
    { key: 'GueltigBis', label: 'Gültig bis' },
    { key: 'Datum', label: 'Datum (wählbar: Eintritt/Ausstellung/Gültig bis)' },
    { key: 'Firma', label: 'Firma (z. B. Unterfirma/Dienstleister)' },
    { key: 'Funktion', label: 'Funktion / Position' },
    { key: 'Einsatzbereich', label: 'Einsatzbereich (Dienstleister)' },
    { key: 'Ansprechpartner', label: 'Ansprechpartner (Dienstleister)' },
    { key: 'FirmaAdresse', label: 'Firma + Anschrift, mehrzeilig (Dienstleister)' },
    { key: 'FirmaAnschrift', label: 'Anschrift der Firma ohne Namen, mehrzeilig' },
    { key: 'FirmaStrasse', label: 'Straße der Firma' },
    { key: 'FirmaOrt', label: 'PLZ und Ort der Firma' },
    { key: 'FirmaTelefon', label: 'Telefon der Firma' },
    { key: 'GueltigAb', label: 'Gültig ab' },
    { key: 'Firmenname', label: 'Firmenname (Einstellungen → Firmen)' },
    { key: 'Firmenanschrift', label: 'Anschrift der Firma, zweizeilig (Einstellungen → Firmen)' },
    { key: 'Firmentelefon', label: 'Telefon der Firma (Einstellungen → Firmen)' },
    { key: 'Firmenzusatz', label: 'Zusatzzeile der Firma, z. B. RB-Nr. (Einstellungen → Firmen)' },
    { key: 'Firmenblock', label: 'Firma komplett: Name, Anschrift, Telefon untereinander (Einstellungen → Firmen)' },
    { key: 'Firmenzeile', label: 'Firma in einer Zeile: Name · Straße · Ort · Telefon (Einstellungen → Firmen)' },
    { key: 'Status', label: 'Status' },
    { key: 'Besuchernummer', label: 'Besuchernummer (fortlaufend, nicht personalisierte Ausweise)' },
    { key: 'Zugangsdaten', label: 'Login und Passwort für Barcode/QR-Code (Format unter Einstellungen → Allgemein)' },
    { key: 'Login', label: 'Login (Mitarbeiter)' },
    { key: 'Passwort', label: 'Passwort (Mitarbeiter, sonst Standard-Passwort)' }
  ];

  R.SAMPLE = {
    firstName: 'Max', lastName: 'Mustermann', number: 'AB1234', entryDate: '2024-02-01',
    validUntil: '2027-12-31', status: 'aktiv', company: 'Musterfirma GmbH', role: 'Sachbearbeiter', deptId: null, login: 'max.mustermann', _sample: true
  };

  /* Zugangsdaten (nur Mitarbeiter): Login + Passwort, Passwort leer = Standard-Passwort aus den Einstellungen */
  R.LOGIN_CODE_DEFAULT = { content: 'both', sep: 'tab', end: 'enter' };
  var KEYS = { tab: '\t', enter: '\r', none: '' };
  R.loginCodeCfg = function () {
    var c = (BF.state && BF.state.settings && BF.state.settings.loginCode) || {};
    var d = R.LOGIN_CODE_DEFAULT;
    return { content: c.content || d.content, sep: c.sep || d.sep, end: c.end || d.end };
  };
  R.credentials = function (emp) {
    emp = emp || R.SAMPLE;
    if (emp.type === 'dienstleister' || emp._visitor) return { login: '', password: '' };
    var def = (BF.state && BF.state.settings && BF.state.settings.defaultPassword) || '';
    return { login: (emp.login || '').trim(), password: emp.password || def || (emp._sample ? 'Willkommen1' : '') };
  };
  /* Was der Scanner tippen soll; leer, wenn ein benötigter Teil fehlt */
  R.loginCode = function (emp, cfg) {
    var c = R.credentials(emp); cfg = cfg || R.loginCodeCfg();
    var end = KEYS[cfg.end] || '';
    if (cfg.content === 'pass') return c.password ? c.password + end : '';
    if (cfg.content === 'login') return c.login ? c.login + end : '';
    if (!c.login || !c.password) return '';
    return c.login + (KEYS[cfg.sep] || '') + c.password + end;
  };
  /* lesbare Form für Vorschau und Klartextzeile */
  R.visibleKeys = function (s) { return String(s || '').replace(/\t/g, ' ⇥ ').replace(/\r/g, ' ⏎').replace(/\n/g, ' ⏎'); };

  /* Vorlage, die gerade gezeichnet wird (für die Firmenwahl Vorlage → Person → Abteilung → Standard) */
  var curTpl = null;
  /* Bildfeld mit „Firmenlogo verwenden“: Logo der zuständigen Firma */
  R.imageSrc = function (el, tpl, emp) {
    if (el.logo !== 'company') return el.src || '';
    var c = BF.Companies.resolve(tpl || curTpl, emp);
    return (c && c.logo) || '';
  };

  R.placeholderValues = function (emp, el, opts) {
    emp = emp || R.SAMPLE;
    opts = opts || {};
    var d = emp.deptId ? BF.deptById(emp.deptId) : null;
    var fmt = (el && el.dateFormat) || 'TT.MM.JJJJ';
    var issue = opts.issueDate || BF.todayISO();
    var src = (el && el.dateSource) || 'entry';
    var dateVal = src === 'issue' ? issue : (src === 'valid' ? emp.validUntil : emp.entryDate);
    var unlimited = !!emp.validUnlimited && !emp.validUntil;
    var cStreet = emp.companyStreet || (emp._sample ? 'Musterstraße 1' : '');
    var cCity = emp.companyCity || (emp._sample ? '12345 Musterstadt' : '');
    var cPhone = emp.companyPhone || (emp._sample ? '01234 56789-0' : '');
    var anschrift = [cStreet, cCity, cPhone ? 'Telefon ' + cPhone : ''].filter(Boolean).join('\n');
    var co = BF.Companies.resolve(opts.tpl || curTpl, emp) || {};
    return {
      Firmenname: co.name || '', Firmenanschrift: BF.Companies.address(co), Firmentelefon: co.phone || '', Firmenzusatz: co.extra || '',
      Firmenblock: co.name ? BF.Companies.block(co) : '',
      Firmenzeile: co.name ? BF.Companies.line(co) : '',
      Vorname: emp.firstName || '',
      Nachname: emp.lastName || '',
      Name: ((emp.firstName || '') + ' ' + (emp.lastName || '')).trim(),
      Mitarbeiternummer: emp.number || '',
      Nr: emp.number || '',
      Abteilung: d ? d.name : (emp._sample ? 'Musterabteilung' : ''),
      AbteilungKuerzel: d ? (d.short || '') : (emp._sample ? 'MA' : ''),
      Eintrittsdatum: BF.formatDate(emp.entryDate, fmt),
      Ausstellungsdatum: BF.formatDate(issue, fmt),
      GueltigBis: unlimited ? 'unbegrenzt' : BF.formatDate(emp.validUntil, fmt),
      Datum: src === 'valid' && unlimited ? 'unbegrenzt' : BF.formatDate(dateVal, fmt),
      Firma: emp.company || '',
      Funktion: emp.role || '',
      Einsatzbereich: emp.area || (emp._sample ? 'Gebäudereinigung' : ''),
      Ansprechpartner: emp.contact || (emp._sample ? 'M. Muster' : ''),
      FirmaStrasse: cStreet, FirmaOrt: cCity, FirmaTelefon: cPhone,
      FirmaAnschrift: anschrift,
      FirmaAdresse: [emp.company || '', anschrift].filter(Boolean).join('\n'),
      GueltigAb: BF.formatDate(emp.validFrom, fmt),
      Besuchernummer: emp._visitorNo || (emp._sample ? 'B-001' : ''),
      Login: R.credentials(emp).login,
      Passwort: R.credentials(emp).password,
      Zugangsdaten: R.loginCode(emp),
      Status: emp.status === 'ausgeschieden' ? (emp.type === 'dienstleister' ? 'beendet' : 'ausgeschieden') : 'aktiv'
    };
  };

  R.fill = function (text, emp, el, opts) {
    if (!text) return '';
    if (opts && opts.raw) return text;
    var v = R.placeholderValues(emp, el, opts);
    // unbegrenzt gültig: „Gültig bis {GueltigBis}“ liest sich dann als „unbegrenzt gültig“
    if (v.GueltigBis === 'unbegrenzt') text = String(text).replace(/g(ü|ue)ltig bis:?\s*\{GueltigBis\}/gi, function (m) { return (m[0] === 'G' ? 'Unbegrenzt' : 'unbegrenzt') + ' gültig'; });
    return String(text).replace(/\{([A-Za-zÄÖÜäöüß]+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(v, k) ? v[k] : m;
    });
  };

  R.color = function (c, emp, fallback) {
    if (!c) return fallback || '#000000';
    if (c === 'none') return null;
    if (c === 'dept') {
      var d = emp && emp.deptId ? BF.deptById(emp.deptId) : null;
      return d && d.color ? d.color : '#1f6fb2';
    }
    return c;
  };

  /* ---------- Bilder-Cache ---------- */
  var cache = {}, cacheOrder = [], CACHE_MAX = 200;
  R.onImageLoad = null;
  R.getImg = function (src) {
    if (!src) return null;
    var c = cache[src];
    if (c) {
      // zuletzt benutzt ans Ende, damit Logo/Hintergrund beim Stapeldruck nie verdrängt werden
      var at = cacheOrder.indexOf(src);
      if (at >= 0 && at < cacheOrder.length - 1) { cacheOrder.splice(at, 1); cacheOrder.push(src); }
      return c.ok ? c.img : null;
    }
    // begrenzen: jedes Mitarbeiterfoto ist ein eigener Eintrag (beim Blättern durch viele Personen)
    if (cacheOrder.length >= CACHE_MAX) cacheOrder.splice(0, 50).forEach(function (k) { delete cache[k]; });
    cacheOrder.push(src);
    var img = new Image();
    c = cache[src] = { img: img, ok: false, p: null };
    c.p = new Promise(function (res) {
      img.onload = function () { c.ok = true; res(); if (R.onImageLoad) R.onImageLoad(); };
      img.onerror = function () { res(); };
    });
    img.src = src;
    return null;
  };
  R.preload = function (tpl, emp) {
    var srcs = [];
    ['front', 'back'].forEach(function (s) {
      var side = tpl[s];
      if (!side) return;
      if (side.bgImage) srcs.push(side.bgImage);
      (side.elements || []).forEach(function (el) { var src = el.type === 'image' && R.imageSrc(el, tpl, emp); if (src) srcs.push(src); });
    });
    if (emp && emp.photo) srcs.push(emp.photo);
    return Promise.all(srcs.map(function (s) { R.getImg(s); return cache[s].p; }));
  };

  /* ---------- Barcode / QR ---------- */
  /* Zwischenspeicher für Barcodes/QR-Codes, begrenzt (jede Person hat eigene Codes; Stapeldruck mit Hunderten Karten) */
  var bcCache = {}, bcCount = 0;
  function bcRoom() { if (++bcCount > 400) { bcCache = {}; bcCount = 1; } }
  function barcodeCanvas(value, format) {
    var key = format + '|' + value;
    if (bcCache[key] !== undefined) return bcCache[key];
    bcRoom();
    var c = document.createElement('canvas');
    try {
      var ok = true;
      JsBarcode(c, value, { format: format || 'CODE128', displayValue: false, margin: 0, width: 4, height: 100, background: 'rgba(0,0,0,0)', valid: function (v) { ok = v; } });
      bcCache[key] = ok ? c : null;
    } catch (e) { bcCache[key] = null; }
    return bcCache[key];
  }
  // Balkenmuster (true = Strich) je Modul aus der JsBarcode-Leinwand (4 px je Modul)
  function barModules(c) {
    if (c._mods) return c._mods;
    var n = Math.round(c.width / 4), d = c.getContext('2d').getImageData(0, Math.floor(c.height / 2), c.width, 1).data, m = [];
    for (var i = 0; i < n; i++) m.push(d[(i * 4 + 2) * 4 + 3] > 127);
    return (c._mods = m);
  }
  function qrMatrix(value, ecl) {
    var key = 'qr|' + (ecl || 'M') + '|' + value;
    if (bcCache[key] !== undefined) return bcCache[key];
    bcRoom();
    try {
      var q = qrcode(0, ecl || 'M');
      q.addData(value);
      q.make();
      var n = q.getModuleCount(), m = [];
      for (var r = 0; r < n; r++) { m.push([]); for (var c = 0; c < n; c++) m[r].push(q.isDark(r, c)); }
      bcCache[key] = m;
    } catch (e) { bcCache[key] = null; }
    return bcCache[key];
  }
  R.barcodeValid = function (value, format) { return !!barcodeCanvas(value, format); };

  /* ---------- Zeichnen ---------- */
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  R.roundRectPath = roundRectPath;

  function drawImageFit(ctx, img, x, y, w, h, fit) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    if (fit === 'stretch') { ctx.drawImage(img, x, y, w, h); return; }
    var s = fit === 'cover' ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
    var dw = iw * s, dh = ih * s;
    if (fit === 'cover') {
      // Ausschnitt aus der Bildmitte (oben bevorzugt bei Fotos)
      var sw = w / s, sh = h / s;
      var sx = (iw - sw) / 2, sy = (ih - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    } else {
      ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }
  }

  function placeholderBox(ctx, w, h, label, k) {
    ctx.save();
    ctx.fillStyle = 'rgba(31,111,178,0.06)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(31,111,178,0.7)';
    ctx.lineWidth = Math.max(1, 0.25 * k);
    ctx.setLineDash([1.2 * k, 0.8 * k]);
    ctx.strokeRect(0, 0, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(31,111,178,0.9)';
    var fs = Math.min(h * 0.35, 2.6 * k);
    ctx.font = fs + 'px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2, w * 0.9);
    ctx.restore();
  }

  function silhouette(ctx, w, h) {
    ctx.save();
    ctx.fillStyle = '#d9dee4';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9aa4b0';
    var cx = w / 2, r = Math.min(w, h) * 0.2;
    ctx.beginPath(); ctx.arc(cx, h * 0.38, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.98, w * 0.42, h * 0.36, 0, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }
  R.silhouetteDataURL = function () {
    var c = document.createElement('canvas'); c.width = 450; c.height = 600;
    silhouette(c.getContext('2d'), 450, 600);
    return c.toDataURL('image/png');
  };

  function wrapLines(ctx, text, maxW, wrap) {
    var paras = String(text).split('\n');
    if (!wrap) return paras;
    var out = [];
    paras.forEach(function (p) {
      var words = p.split(' '), line = '';
      words.forEach(function (w) {
        var t = line ? line + ' ' + w : w;
        if (line && ctx.measureText(t).width > maxW) { out.push(line); line = w; } else line = t;
      });
      out.push(line);
    });
    return out;
  }

  function fontStr(el, px) {
    return (el.italic ? 'italic ' : '') + (el.bold ? 'bold ' : '') + px.toFixed(3) + 'px "' + (el.font || 'Arial') + '", Arial, Helvetica, sans-serif';
  }

  function drawText(ctx, el, w, h, k, emp, opts) {
    var txt = R.fill(el.text || '', emp, el, opts).replace(/\t/g, ' ').replace(/\r/g, '');
    if (el.upper) txt = txt.toUpperCase();
    var px = (el.size || 8) * BF.PT_TO_MM * k;
    var lh = el.lineHeight || 1.15;
    ctx.font = fontStr(el, px);
    var lines = wrapLines(ctx, txt, w, el.wrap);
    if (el.fit === 'shrink') {
      var guard = 0;
      while (guard++ < 60 && px > 2) {
        var maxW = 0;
        lines.forEach(function (l) { maxW = Math.max(maxW, ctx.measureText(l).width); });
        if (maxW <= w + 0.5 && lines.length * px * lh <= h + 0.5) break;
        px *= 0.95;
        ctx.font = fontStr(el, px);
        lines = wrapLines(ctx, txt, w, el.wrap);
      }
    }
    var lineH = px * lh;
    var m = ctx.measureText('ÄHgjy');
    var asc = m.fontBoundingBoxAscent || px * 0.905;
    var desc = m.fontBoundingBoxDescent || px * 0.212;
    var total = lines.length * lineH;
    var y0 = 0;
    if (el.valign === 'middle') y0 = (h - total) / 2; else if (el.valign === 'bottom') y0 = h - total;
    ctx.fillStyle = R.color(el.color, emp, '#000000') || '#000';
    ctx.textBaseline = 'alphabetic';
    var align = el.align || 'left';
    ctx.textAlign = align;
    var x = align === 'center' ? w / 2 : align === 'right' ? w : 0;
    // Druck mit echter Schrift: nur Lage merken, gezeichnet wird als SVG-Text über dem Bild
    if (opts.textOut && opts._vecText) {
      opts.textOut.push({ el: el, k: k, px: px, font: fontStr(el, px), color: ctx.fillStyle, align: align, x: x,
        lines: lines.map(function (l, i) { return { t: l, y: y0 + i * lineH + (lineH - (asc + desc)) / 2 + asc, w: el.underline && l ? ctx.measureText(l).width : 0 }; }) });
      return;
    }
    lines.forEach(function (l, i) {
      var by = y0 + i * lineH + (lineH - (asc + desc)) / 2 + asc;
      ctx.fillText(l, x, by);
      if (el.underline && l) {
        var lw = ctx.measureText(l).width;
        var lx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
        ctx.fillRect(lx, by + px * 0.12, lw, Math.max(1, px * 0.07));
      }
    });
  }

  function drawElement(ctx, el, k, emp, opts) {
    var w = el.w * k, h = el.h * k;
    switch (el.type) {
      case 'text':
        drawText(ctx, el, w, h, k, emp, opts);
        break;
      case 'image': {
        var isrc = R.imageSrc(el, null, emp);
        var img = isrc ? R.getImg(isrc) : null;
        if (img) {
          if (el.radius) { ctx.save(); roundRectPath(ctx, 0, 0, w, h, el.radius * k); ctx.clip(); drawImageFit(ctx, img, 0, 0, w, h, el.fit || 'contain'); ctx.restore(); }
          else drawImageFit(ctx, img, 0, 0, w, h, el.fit || 'contain');
        } else if (opts.editor) placeholderBox(ctx, w, h, isrc ? 'Bild wird geladen…' : el.logo === 'company' ? 'Firmenlogo – unter Einstellungen → Firmen hinterlegen' : (el.label || 'Bild') + ' – Bild einfügen', k);
        break;
      }
      case 'rect': {
        var fill = R.color(el.fill, emp, null), stroke = R.color(el.stroke, emp, null);
        roundRectPath(ctx, 0, 0, w, h, (el.radius || 0) * k);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke && el.strokeWidth > 0) {
          var sw = el.strokeWidth * k;
          roundRectPath(ctx, sw / 2, sw / 2, w - sw, h - sw, Math.max(0, (el.radius || 0) * k - sw / 2));
          ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.stroke();
        }
        break;
      }
      case 'ellipse': {
        var f2 = R.color(el.fill, emp, null), s2 = R.color(el.stroke, emp, null);
        var sw2 = (el.strokeWidth || 0) * k;
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, Math.max(0.1, w / 2 - sw2 / 2), Math.max(0.1, h / 2 - sw2 / 2), 0, 0, Math.PI * 2);
        if (f2) { ctx.fillStyle = f2; ctx.fill(); }
        if (s2 && sw2 > 0) { ctx.lineWidth = sw2; ctx.strokeStyle = s2; ctx.stroke(); }
        break;
      }
      case 'line': {
        var lw = Math.max(0.05, el.strokeWidth || 0.3) * k;
        ctx.strokeStyle = R.color(el.color, emp, '#000') || '#000';
        ctx.lineWidth = lw;
        ctx.lineCap = el.dash ? 'butt' : 'butt';
        if (el.dash) ctx.setLineDash([lw * 3, lw * 2]);
        ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      case 'photo': {
        var r = el.shape === 'round' ? Math.min(w, h) / 2 : el.shape === 'rounded' ? (el.radius || 2) * k : 0;
        var photo = emp && emp.photo ? R.getImg(emp.photo) : null;
        var showPlaceholder = !photo && (opts.editor || opts.missingPhoto === 'placeholder' || !emp || emp._sample);
        ctx.save();
        if (el.shape === 'round') { ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); }
        else roundRectPath(ctx, 0, 0, w, h, r);
        ctx.clip();
        if (photo) drawImageFit(ctx, photo, 0, 0, w, h, el.fit || 'cover');
        else if (showPlaceholder) silhouette(ctx, w, h);
        ctx.restore();
        var bw = (el.borderWidth || 0) * k;
        var bc = R.color(el.borderColor, emp, null);
        if (bw > 0 && bc && (photo || showPlaceholder)) {
          ctx.lineWidth = bw; ctx.strokeStyle = bc;
          if (el.shape === 'round') { ctx.beginPath(); ctx.ellipse(w / 2, h / 2, Math.max(0.1, w / 2 - bw / 2), Math.max(0.1, h / 2 - bw / 2), 0, 0, Math.PI * 2); }
          else roundRectPath(ctx, bw / 2, bw / 2, w - bw, h - bw, Math.max(0, r - bw / 2));
          ctx.stroke();
        }
        if (opts.editor && !photo) {
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.font = Math.min(h * 0.12, 2.2 * k) + 'px Arial, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillText('Mitarbeiterfoto', w / 2, h - 0.6 * k, w * 0.95);
        }
        break;
      }
      case 'barcode': {
        var val = R.fill(el.value || '{Mitarbeiternummer}', emp, el, opts);
        var bc2 = val ? barcodeCanvas(val, el.format || 'CODE128') : null;
        var textH = el.showText ? (el.fontSize || 6) * BF.PT_TO_MM * k * 1.25 : 0;
        if (bc2) {
          var col = R.color(el.color, emp, '#000') || '#000';
          // Druck als Vektor: Balken als schwarze Rechtecke auf ganzen Druckpunkten, Klartext als Schrift
          if (opts.textOut && opts._vecText) {
            var mods0 = barModules(bc2), nm = mods0.length, mw = w / nm, bx0 = 0;
            if (k >= 10) { var d0 = Math.max(1, Math.floor(w / nm + 0.5)); if (d0 * nm > w + 0.5 && d0 > 1) d0--; mw = d0; bx0 = Math.round((w - d0 * nm) / 2); }
            var rects = [], st = -1;
            for (var mi = 0; mi <= nm; mi++) {
              if (mi < nm && mods0[mi]) { if (st < 0) st = mi; }
              else if (st >= 0) { rects.push([bx0 + st * mw, 0, (mi - st) * mw, Math.max(1, h - textH)]); st = -1; }
            }
            opts.textOut.push({ kind: 'rects', el: el, color: col, rects: rects });
            if (el.showText) {
              var fpx = (el.fontSize || 6) * BF.PT_TO_MM * k;
              opts.textOut.push({ el: el, k: k, px: fpx, font: fpx.toFixed(2) + 'px Arial, sans-serif', color: col, align: 'center', x: w / 2,
                lines: [{ t: String(val).replace(/[\t\r\n]+/g, ' ').replace(/[\x00-\x1f]/g, '').trim(), y: h - fpx * 0.212, w: 0 }] });
            }
            break;
          }
          // Balken einfärben über temporäre Leinwand
          var tmp = document.createElement('canvas'); tmp.width = bc2.width; tmp.height = bc2.height;
          var tc = tmp.getContext('2d'); tc.drawImage(bc2, 0, 0);
          tc.globalCompositeOperation = 'source-in'; tc.fillStyle = col; tc.fillRect(0, 0, tmp.width, tmp.height);
          ctx.imageSmoothingEnabled = false;
          // Druckauflösung: Strichbreite auf ganze Druckpunkte runden, sonst werden Striche ungleich breit
          // und lange Codes (z. B. Zugangsdaten) lassen sich schlecht scannen. Der Code wird dann mittig gesetzt.
          var bw = w, bx = 0, mods = bc2.width / 4;
          if (k >= 10 && mods > 0) {
            var dots = Math.round(w / mods);
            if (dots * mods > w + 0.5) dots = Math.floor(w / mods);
            if (dots >= 1) { bw = dots * mods; bx = Math.round((w - bw) / 2); }
          }
          ctx.drawImage(tmp, bx, 0, bw, Math.max(1, h - textH));
          ctx.imageSmoothingEnabled = true;
          if (el.showText) {
            ctx.fillStyle = col;
            ctx.font = ((el.fontSize || 6) * BF.PT_TO_MM * k).toFixed(2) + 'px Arial, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
            ctx.fillText(String(val).replace(/[\t\r\n]+/g, ' ').trim(), w / 2, h, w);
          }
        } else if (opts.editor) placeholderBox(ctx, w, h, val ? 'Barcode ungültig für ' + (el.format || 'CODE128') : 'Barcode (kein Wert)', k);
        break;
      }
      case 'qr': {
        var qv = R.fill(el.value || '{Mitarbeiternummer}', emp, el, opts);
        var mtx = qv ? qrMatrix(qv, el.ecl) : null;
        if (mtx) {
          var n = mtx.length, size = Math.min(w, h), cell = size / n;
          // Druckauflösung: Modul auf ganze Druckpunkte, Code mittig im Rahmen
          if (k >= 10 && Math.floor(size / n) >= 1) { cell = Math.floor(size / n); size = cell * n; }
          var ox = Math.round((w - size) / 2), oy = Math.round((h - size) / 2);
          if (opts.textOut && opts._vecText) {
            var qrects = [];
            for (var qr = 0; qr < n; qr++) { var qs = -1; for (var qc = 0; qc <= n; qc++) {
              if (qc < n && mtx[qr][qc]) { if (qs < 0) qs = qc; }
              else if (qs >= 0) { qrects.push([ox + qs * cell, oy + qr * cell, (qc - qs) * cell, cell]); qs = -1; }
            } }
            opts.textOut.push({ kind: 'rects', el: el, color: R.color(el.color, emp, '#000') || '#000',
              bg: el.bg && el.bg !== 'none' ? [ox, oy, size, size, R.color(el.bg, emp, '#fff')] : null, rects: qrects });
            break;
          }
          if (el.bg && el.bg !== 'none') { ctx.fillStyle = R.color(el.bg, emp, '#fff'); ctx.fillRect(ox, oy, size, size); }
          ctx.fillStyle = R.color(el.color, emp, '#000') || '#000';
          for (var rr = 0; rr < n; rr++) for (var cc = 0; cc < n; cc++) {
            if (mtx[rr][cc]) ctx.fillRect(ox + cc * cell, oy + rr * cell, cell + 0.35, cell + 0.35);
          }
        } else if (opts.editor) placeholderBox(ctx, w, h, 'QR (kein Wert)', k);
        break;
      }
    }
  }

  /* Zeichnet eine Seite. ctx ist auf die linke obere Kartenecke ausgerichtet.
     opts: { scale (px pro mm), editor, missingPhoto: 'placeholder'|'empty', raw, issueDate } */
  R.drawSide = function (ctx, tpl, sideName, emp, opts) {
    opts = opts || {};
    var k = opts.scale || 4;
    var size = R.cardSize(tpl);
    var side = tpl[sideName] || { elements: [] };
    var W = size.w * k, H = size.h * k;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    ctx.fillStyle = R.color(side.bg || '#ffffff', emp, '#ffffff') || '#ffffff';
    ctx.fillRect(0, 0, W, H);
    if (side.bgImage) {
      var bi = R.getImg(side.bgImage);
      if (bi) drawImageFit(ctx, bi, 0, 0, W, H, side.bgFit || 'cover');
    }
    var els = side.elements || [];
    var prevTpl = curTpl; curTpl = tpl;
    els.forEach(function (el, idx) {
      if (el.hidden) return;
      // Text als Schrift nur, wenn kein späteres (darüberliegendes) Element ihn verdecken kann
      if (opts.textOut) opts._vecText = (el.type === 'text' || el.type === 'barcode' || el.type === 'qr') && !els.slice(idx + 1).some(function (o) { return !o.hidden && o.type !== 'text' && o.type !== 'line' && bboxHit(el, o); });
      ctx.save();
      ctx.globalAlpha = el.opacity == null ? 1 : el.opacity;
      var cx = (el.x + el.w / 2) * k, cy = (el.y + el.h / 2) * k;
      ctx.translate(cx, cy);
      if (el.rot) ctx.rotate(el.rot * Math.PI / 180);
      ctx.translate(-el.w * k / 2, -el.h * k / 2);
      try { drawElement(ctx, el, k, emp, opts); } catch (e) { console.error('Element', el, e); }
      ctx.restore();
    });
    curTpl = prevTpl;
    ctx.restore();
  };

  function bbox(el) {
    var cx = el.x + el.w / 2, cy = el.y + el.h / 2, a = (el.rot || 0) * Math.PI / 180;
    var hw = (Math.abs(Math.cos(a)) * el.w + Math.abs(Math.sin(a)) * el.h) / 2, hh = (Math.abs(Math.sin(a)) * el.w + Math.abs(Math.cos(a)) * el.h) / 2;
    return [cx - hw, cy - hh, cx + hw, cy + hh];
  }
  function bboxHit(a, b) { var p = bbox(a), q = bbox(b); return p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]; }

  /* SVG mit den Textelementen (für den Druck mit echter Schrift). Fast schwarzer neutraler Text wird
     reines Schwarz, damit der Kartendrucker ihn mit dem K-Panel druckt. */
  R.textSVG = function (tpl, textOut, opts) {
    opts = opts || {};
    var size = R.cardSize(tpl), k = opts.scale || 4, W = size.w * k, H = size.h * k;
    function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function pure(c) {
      var m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m || !opts.pureBlack) return c;
      var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      return Math.max(r, g, b) - Math.min(r, g, b) <= 40 && (0.299 * r + 0.587 * g + 0.114 * b) < 170 ? '#000000' : c;
    }
    var out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">'];
    textOut.forEach(function (t) {
      var el = t.el, cx = (el.x + el.w / 2) * k, cy = (el.y + el.h / 2) * k;
      var anchor = t.align === 'center' ? 'middle' : t.align === 'right' ? 'end' : 'start';
      var col = pure(t.color);
      out.push('<g transform="translate(' + cx + ' ' + cy + ')' + (el.rot ? ' rotate(' + el.rot + ')' : '') + ' translate(' + (-el.w * k / 2) + ' ' + (-el.h * k / 2) + ')"' +
        (el.opacity != null && el.opacity < 1 ? ' opacity="' + el.opacity + '"' : '') + '>');
      if (t.kind === 'rects') {
        if (t.bg) out.push('<rect x="' + t.bg[0] + '" y="' + t.bg[1] + '" width="' + t.bg[2] + '" height="' + t.bg[3] + '" fill="' + pure(t.bg[4]) + '"/>');
        out.push('<path shape-rendering="crispEdges" fill="' + col + '" d="' + t.rects.map(function (r) { return 'M' + r[0] + ' ' + r[1] + 'h' + r[2] + 'v' + r[3] + 'h' + (-r[2]) + 'z'; }).join('') + '"/>');
        out.push('</g>'); return;
      }
      t.lines.forEach(function (l) {
        if (!l.t) return;
        out.push('<text x="' + t.x + '" y="' + l.y + '" text-anchor="' + anchor + '" fill="' + col + '" style="font:' + esc(t.font) + ';white-space:pre">' + esc(l.t) + '</text>');
        if (l.w) { var lx = anchor === 'middle' ? t.x - l.w / 2 : anchor === 'end' ? t.x - l.w : t.x; out.push('<rect x="' + lx + '" y="' + (l.y + t.px * 0.12) + '" width="' + l.w + '" height="' + Math.max(1, t.px * 0.07) + '" fill="' + col + '"/>'); }
      });
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('');
  };

  /* Seite als Canvas */
  R.sideCanvas = function (tpl, sideName, emp, opts) {
    opts = opts || {};
    var k = opts.scale || 4;
    var size = R.cardSize(tpl);
    var c = document.createElement('canvas');
    c.width = Math.round(size.w * k); c.height = Math.round(size.h * k);
    var ctx = c.getContext('2d');
    R.drawSide(ctx, tpl, sideName, emp, opts);
    return c;
  };

  /* Druck: Schwarz „rein“ machen. Viele Kartendrucker drucken nur reines Schwarz mit dem K-Panel
     (scharf). Graue Kantenpixel aus der Kantenglättung setzt der Treiber aus Gelb/Magenta/Cyan zusammen,
     die leicht versetzt aufliegen: Text wirkt doppelt/unscharf. Deshalb außerhalb von Fotos/Bildern:
     neutrale dunkle Pixel -> #000, helle neutrale Kantenpixel zwischen Schwarz und Weiß -> #fff.
     Fotos, Bilder, Hintergrundbilder und farbige Flächen bleiben unverändert. */
  R.crispBlack = function (canvas, tpl, sideName, opts) {
    opts = opts || {};
    var side = tpl[sideName] || {};
    if (side.bgImage) return canvas; // Text liegt auf einem Bild: nicht anfassen
    var k = opts.scale || 4, W = canvas.width, H = canvas.height;
    // Maske der Bild- und Fotoflächen (mit Drehung)
    var m = document.createElement('canvas'); m.width = W; m.height = H;
    var mc = m.getContext('2d'); mc.fillStyle = '#000';
    (side.elements || []).forEach(function (el) {
      if (el.hidden || (el.type !== 'image' && el.type !== 'photo')) return;
      mc.save();
      mc.translate((el.x + el.w / 2) * k, (el.y + el.h / 2) * k);
      if (el.rot) mc.rotate(el.rot * Math.PI / 180);
      mc.fillRect(-el.w * k / 2 - 2, -el.h * k / 2 - 2, el.w * k + 4, el.h * k + 4);
      mc.restore();
    });
    var mask = mc.getImageData(0, 0, W, H).data;
    var ctx = canvas.getContext('2d');
    var img = ctx.getImageData(0, 0, W, H), d = img.data, n = W * H;
    var cls = new Uint8Array(n); // 0 = sonst, 1 = schwarz, 2 = hell-neutral
    var i, o, r, g, b, mx, mn, lum;
    for (i = 0; i < n; i++) {
      o = i * 4;
      if (mask[o + 3] || d[o + 3] < 250) continue;
      r = d[o]; g = d[o + 1]; b = d[o + 2];
      mx = Math.max(r, g, b); mn = Math.min(r, g, b);
      if (mx - mn > 40) continue; // farbig
      lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < (opts.threshold || 170)) { d[o] = d[o + 1] = d[o + 2] = 0; cls[i] = 1; }
      else if (lum < 250) cls[i] = 2;
    }
    // helle Graupixel direkt an schwarzen Kanten (neben Weiß) werden weiß
    function white(j) { var q = j * 4; return !mask[q + 3] && d[q] >= 245 && d[q + 1] >= 245 && d[q + 2] >= 245; }
    for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
      i = y * W + x;
      if (cls[i] !== 2) continue;
      var nb = [i - 1, i + 1, i - W, i + W], hasBlack = false, hasWhite = false;
      for (var t = 0; t < 4; t++) { if (cls[nb[t]] === 1) hasBlack = true; else if (cls[nb[t]] !== 2 && white(nb[t])) hasWhite = true; }
      if (hasBlack && (hasWhite || cls[i - 1] === 2 || cls[i + 1] === 2 || cls[i - W] === 2 || cls[i + W] === 2)) { o = i * 4; d[o] = d[o + 1] = d[o + 2] = 255; }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  };

  /* asynchron mit vorgeladenen Bildern */
  R.sideDataURL = function (tpl, sideName, emp, opts) {
    return R.preload(tpl, emp).then(function () {
      return R.sideCanvas(tpl, sideName, emp, opts).toDataURL('image/png');
    });
  };

  /* Vorschaubild für Kacheln (mit Beispieldaten) */
  R.thumb = function (tpl, sideName) {
    return R.sideDataURL(tpl, sideName || 'front', null, { scale: 7, editor: false, missingPhoto: 'placeholder' });
  };

  /* Elemente, die Text/Platzhalter enthalten (für Prüfungen) */
  R.usesPhoto = function (tpl, sides) {
    return (sides || ['front', 'back']).some(function (s) {
      return tpl[s] && (s === 'front' || tpl.back.enabled) && (tpl[s].elements || []).some(function (e) { return e.type === 'photo' && !e.hidden; });
    });
  };
})();
