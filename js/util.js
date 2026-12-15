/* BadgeHub – Hilfsfunktionen (klassisches Skript, keine Module) */
var BF = window.BF || {};
window.BF = BF;

BF.CARD = { w: 85.6, h: 54 };            // CR80 in mm
BF.DPI = 300;
BF.PX_PER_MM_PRINT = BF.DPI / 25.4;      // 11.811 px/mm
BF.PT_TO_MM = 25.4 / 72;                 // 1 pt = 0.3528 mm

BF.uid = function (prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
};

BF.clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };

BF.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};

BF.$ = function (sel, root) { return (root || document).querySelector(sel); };
BF.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

BF.h = function (tag, attrs, children) {
  var el = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
  }
  (children || []).forEach(function (c) {
    if (c == null || c === false) return;
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  });
  return el;
};

/* ---------- Datum ---------- */
BF.pad = function (n) { return (n < 10 ? '0' : '') + n; };
BF.todayISO = function () {
  var d = new Date();
  return d.getFullYear() + '-' + BF.pad(d.getMonth() + 1) + '-' + BF.pad(d.getDate());
};
/* ISO (JJJJ-MM-TT) -> Anzeigeformat */
BF.formatDate = function (iso, fmt) {
  if (!iso) return '';
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return String(iso);
  fmt = fmt || 'TT.MM.JJJJ';
  return fmt.replace('JJJJ', m[1]).replace('JJ', m[1].slice(2)).replace('MM', m[2]).replace('TT', m[3]);
};
/* beliebige Eingabe (TT.MM.JJJJ, JJJJ-MM-TT, TT.MM.JJ) -> ISO oder '' */
BF.parseDate = function (s) {
  if (!s) return '';
  s = String(s).trim();
  // nur echte Kalenderdaten (31.02. oder 13. Monat ergeben '')
  function ok(y, mo, d) { var t = new Date(+y, mo - 1, d); return y.length === 4 && t.getFullYear() === +y && t.getMonth() === mo - 1 && t.getDate() === d ? y + '-' + BF.pad(mo) + '-' + BF.pad(d) : ''; }
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return ok(m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[.\/](\d{1,2})[.\/](\d{2}|\d{4})$/.exec(s);
  if (m) {
    var y = m[3].length === 2 ? (+m[3] > 50 ? '19' : '20') + m[3] : m[3];
    return ok(y, +m[2], +m[1]);
  }
  return '';
};
BF.formatDateTime = function (ts) {
  if (!ts) return '';
  var d = new Date(ts);
  return BF.pad(d.getDate()) + '.' + BF.pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' +
    BF.pad(d.getHours()) + ':' + BF.pad(d.getMinutes());
};
BF.fileStamp = function () {
  var d = new Date();
  return d.getFullYear() + '-' + BF.pad(d.getMonth() + 1) + '-' + BF.pad(d.getDate()) + '_' + BF.pad(d.getHours()) + BF.pad(d.getMinutes());
};

/* ---------- Dateien ---------- */
BF.download = function (filename, content, mime) {
  var blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
  var url = URL.createObjectURL(blob);
  var a = BF.h('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
};
BF.safeFileName = function (s) {
  return String(s || 'datei').replace(/[\\\/:*?"<>|]+/g, '_').replace(/\s+/g, ' ').trim() || 'datei';
};
BF.readFileText = function (file) {
  return new Promise(function (res, rej) {
    var r = new FileReader();
    r.onload = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
    r.readAsText(file, 'utf-8');
  });
};
BF.readFileDataURL = function (file) {
  return new Promise(function (res, rej) {
    var r = new FileReader();
    r.onload = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
    r.readAsDataURL(file);
  });
};
BF.pickFile = function (accept, multiple) {
  return new Promise(function (res) {
    var inp = BF.h('input', { type: 'file', accept: accept || '', style: 'display:none' });
    if (multiple) inp.multiple = true;
    inp.addEventListener('cancel', function () { res([]); inp.remove(); });
    inp.addEventListener('change', function () {
      res(Array.prototype.slice.call(inp.files || []));
      inp.remove();
    });
    document.body.appendChild(inp);
    inp.click();
  });
};
BF.loadImage = function (src) {
  return new Promise(function (res, rej) {
    var img = new Image();
    img.onload = function () { res(img); };
    img.onerror = function () { rej(new Error('Bild konnte nicht geladen werden')); };
    img.src = src;
  });
};
/* Bild auf max. Kantenlänge verkleinern */
BF.downscaleDataURL = function (src, maxSize, mime, quality) {
  return BF.loadImage(src).then(function (img) {
    var s = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
    var c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    var ctx = c.getContext('2d');
    if (mime === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(mime || 'image/png', quality || 0.9);
  });
};

/* ---------- Toasts ---------- */
BF.toast = function (msg, type) {
  var box = BF.$('#toasts');
  var t = BF.h('div', { class: 'toast ' + (type || '') }, [msg]);
  box.appendChild(t);
  setTimeout(function () { t.classList.add('out'); }, 3200);
  setTimeout(function () { t.remove(); }, 3700);
};

/* ---------- Dialoge ---------- */
/* BF.dialog({title, body(Element|string), buttons:[{label, value, primary, danger}], wide}) -> Promise(value) */
BF.dialog = function (opts) {
  return new Promise(function (resolve) {
    var back = BF.h('div', { class: 'modal-back' });
    var box = BF.h('div', { class: 'modal' + (opts.wide ? ' wide' : '') + (opts.xwide ? ' xwide' : '') });
    var head = BF.h('div', { class: 'modal-head' }, [BF.h('h3', { text: opts.title || '' })]);
    var x = BF.h('button', { class: 'icon-btn', title: 'Schließen', text: '✕' });
    head.appendChild(x);
    var body = BF.h('div', { class: 'modal-body' });
    if (typeof opts.body === 'string') body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);
    var foot = BF.h('div', { class: 'modal-foot' });
    var done = false;
    function close(v) {
      if (done) return;
      if (opts.validate && v !== undefined && v !== null && v !== false) {
        var err = opts.validate(v);
        if (err) { BF.toast(err, 'err'); return; }
      }
      done = true;
      back.remove();
      document.removeEventListener('keydown', onKey, true);
      if (opts.onClose) opts.onClose(v);
      resolve(v);
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        var all = document.querySelectorAll('.modal-back');
        if (all[all.length - 1] !== back) return;
        e.stopImmediatePropagation(); close(null);
      }
    }
    x.onclick = function () { close(null); };
    (opts.buttons || [{ label: 'OK', value: true, primary: true }]).forEach(function (b) {
      var btn = BF.h('button', { class: 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), text: b.label });
      btn.onclick = function () { close(typeof b.value === 'function' ? b.value() : b.value); };
      foot.appendChild(btn);
    });
    box.appendChild(head); box.appendChild(body); box.appendChild(foot);
    back.appendChild(box);
    document.body.appendChild(back);
    document.addEventListener('keydown', onKey, true);
    var f = body.querySelector('input:not([type=checkbox]):not([type=color]),textarea,select');
    if (f && !opts.noFocus) setTimeout(function () { f.focus(); if (f.select) f.select(); }, 30);
    if (opts.onOpen) opts.onOpen(body, close);
  });
};
BF.confirm = function (title, text, okLabel, danger) {
  return BF.dialog({
    title: title, body: BF.h('p', { text: text }),
    buttons: [{ label: 'Abbrechen', value: false }, { label: okLabel || 'OK', value: true, primary: !danger, danger: !!danger }]
  }).then(function (v) { return !!v; });
};
BF.alert = function (title, text) {
  return BF.dialog({ title: title, body: typeof text === 'string' ? BF.h('p', { text: text }) : text });
};
BF.prompt = function (title, label, value) {
  var inp = BF.h('input', { type: 'text', value: value || '' });
  var body = BF.h('label', { class: 'field' }, [BF.h('span', { text: label }), inp]);
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var m = inp.closest('.modal'); if (m) m.querySelector('.btn.primary').click(); } });
  return BF.dialog({
    title: title, body: body,
    buttons: [{ label: 'Abbrechen', value: null }, { label: 'OK', primary: true, value: function () { return inp.value.trim(); } }]
  });
};

/* Formularfeld-Helfer */
BF.field = function (label, input, hint) {
  return BF.h('label', { class: 'field' }, [BF.h('span', { text: label }), input, hint ? BF.h('small', { text: hint }) : null]);
};
BF.select = function (options, value) {
  var s = BF.h('select');
  options.forEach(function (o) {
    var opt = BF.h('option', { value: o.value, text: o.label });
    if (String(o.value) === String(value)) opt.selected = true;
    s.appendChild(opt);
  });
  return s;
};

/* Nur eingebettete Bilder (data:image/...) zulassen – keine externen Adressen aus importierten Dateien */
BF.safeImg = function (src) { return typeof src === 'string' && /^data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml);/i.test(src) ? src : ''; };
BF.cleanTemplate = function (t) {
  ['front', 'back'].forEach(function (s) {
    if (!t[s]) return;
    if (t[s].bgImage) t[s].bgImage = BF.safeImg(t[s].bgImage);
    (t[s].elements || []).forEach(function (el) { if (el.type === 'image' && el.src) el.src = BF.safeImg(el.src); });
  });
  return t;
};
BF.cleanEmployee = function (e) { if (e.photo) e.photo = BF.safeImg(e.photo); return e; };

BF.debounce = function (fn, ms) {
  var t;
  return function () {
    var a = arguments, self = this;
    clearTimeout(t);
    t = setTimeout(function () { fn.apply(self, a); }, ms);
  };
};

/* mehrere Aufrufe im selben Durchlauf zu einem zusammenfassen (z. B. 50× „data“ beim Stapel-Speichern) */
BF.coalesce = function (fn) {
  var t = null;
  return function () {
    if (t) return;
    t = setTimeout(function () { t = null; fn(); }, 0);
  };
};

/* Datum JJJJ-MM-TT als lokales Datum (new Date('JJJJ-MM-TT') wäre UTC) */
BF.localDate = function (iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(NaN);
};
BF.isoOf = function (d) { return d.getFullYear() + '-' + BF.pad(d.getMonth() + 1) + '-' + BF.pad(d.getDate()); };

BF.normalize = function (s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
};

BF.collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

/* einfache Ereignisse zwischen Ansichten */
BF.bus = {
  _h: {},
  on: function (ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
  emit: function (ev, data) { (this._h[ev] || []).forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }
};
