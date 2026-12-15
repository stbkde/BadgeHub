/* BadgeHub – Foto: Hochladen, Webcam, Zuschneiden */
(function () {
  var P = {};
  BF.Photo = P;
  var OUT_W = 450, OUT_H = 600; // 3:4, längste Kante 600 px

  /* Webcam-Aufnahme -> dataURL oder null */
  P.webcam = function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return BF.alert('Webcam', 'Dieser Browser erlaubt hier keinen Kamerazugriff.').then(function () { return null; });
    }
    var video = BF.h('video', { class: 'cam', autoplay: true, playsinline: true });
    video.muted = true;
    var camSel = BF.h('select', { style: 'width:auto' });
    var body = BF.h('div', {}, [video, BF.h('div', { class: 'row', style: 'margin-top:8px' }, [BF.h('span', { class: 'muted', text: 'Kamera:' }), camSel])]);
    var stream = null, closed = false;
    function stop() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    function start(deviceId) {
      stop();
      return navigator.mediaDevices.getUserMedia({ video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 960 } } : { width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
        .then(function (s) {
          // Dialog schon geschlossen (z. B. während der Kamera-Freigabe)? Dann Kamera sofort wieder aus
          if (closed) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stop(); stream = s; video.srcObject = s;
        })
        .catch(function (e) { BF.toast('Kamera nicht verfügbar: ' + e.message, 'err'); });
    }
    camSel.onchange = function () { start(camSel.value); };
    return BF.dialog({
      title: 'Foto mit Webcam aufnehmen', body: body, wide: true,
      buttons: [{ label: 'Abbrechen', value: null }, {
        label: '📸 Aufnehmen', primary: true, value: function () {
          if (!video.videoWidth) return null;
          var c = document.createElement('canvas');
          c.width = video.videoWidth; c.height = video.videoHeight;
          c.getContext('2d').drawImage(video, 0, 0);
          return c.toDataURL('image/jpeg', 0.92);
        }
      }],
      onOpen: function () {
        start().then(function () {
          return navigator.mediaDevices.enumerateDevices();
        }).then(function (devs) {
          (devs || []).filter(function (d) { return d.kind === 'videoinput'; }).forEach(function (d, i) {
            camSel.appendChild(BF.h('option', { value: d.deviceId, text: d.label || ('Kamera ' + (i + 1)) }));
          });
        }).catch(function () {});
      },
      onClose: function () { closed = true; stop(); }
    }).then(function (data) {
      stop();
      return data ? P.crop(data) : null;
    });
  };

  /* Zuschneiden im Format 3:4 -> dataURL (JPEG, 450×600) oder null */
  P.crop = function (src) {
    return BF.loadImage(src).then(function (img) {
      var CW = 300, CH = 400;
      var cv = BF.h('canvas', { class: 'crop-canvas', width: CW, height: CH });
      var ctx = cv.getContext('2d');
      var rot = 0, zoom = 1, ox = 0, oy = 0;
      function dims() { return rot % 180 === 0 ? { w: img.naturalWidth, h: img.naturalHeight } : { w: img.naturalHeight, h: img.naturalWidth }; }
      function base() { var d = dims(); return Math.max(CW / d.w, CH / d.h); }
      function clamp() {
        var d = dims(), s = base() * zoom;
        var maxX = Math.max(0, (d.w * s - CW) / 2), maxY = Math.max(0, (d.h * s - CH) / 2);
        ox = Math.max(-maxX, Math.min(maxX, ox)); oy = Math.max(-maxY, Math.min(maxY, oy));
      }
      function draw(target, tw, th) {
        var c2 = target.getContext('2d');
        var f = tw / CW;
        c2.fillStyle = '#fff'; c2.fillRect(0, 0, tw, th);
        c2.save();
        c2.translate(tw / 2 + ox * f, th / 2 + oy * f);
        c2.rotate(rot * Math.PI / 180);
        var s = base() * zoom * f;
        c2.imageSmoothingQuality = 'high';
        c2.drawImage(img, -img.naturalWidth * s / 2, -img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s);
        c2.restore();
      }
      function redraw() {
        clamp();
        draw(cv, CW, CH);
        // Hilfslinien: Kopfposition
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(CW / 2, CH * 0.42, CW * 0.27, CH * 0.27, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      var drag = null;
      cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, ox: ox, oy: oy }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', function (e) { if (!drag) return; ox = drag.ox + e.clientX - drag.x; oy = drag.oy + e.clientY - drag.y; redraw(); });
      cv.addEventListener('pointerup', function () { drag = null; });
      var zr = BF.h('input', { type: 'range', min: '1', max: '4', step: '0.01', value: '1' });
      zr.oninput = function () { zoom = +zr.value; redraw(); };
      cv.addEventListener('wheel', function (e) { e.preventDefault(); zoom = Math.max(1, Math.min(4, zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06))); zr.value = zoom; redraw(); });
      var rotBtn = BF.h('button', { class: 'btn small', text: '↻ 90° drehen', onclick: function () { rot = (rot + 90) % 360; redraw(); } });
      var side = BF.h('div', { style: 'flex:1;min-width:200px' }, [
        BF.h('p', { text: 'Bild mit der Maus verschieben, mit Mausrad oder Regler zoomen. Der Kopf sollte etwa im gestrichelten Oval liegen.' }),
        BF.field('Zoom', zr), rotBtn,
        BF.h('p', { class: 'muted', style: 'margin-top:12px', text: 'Das Foto wird im Format 3:4 mit 450 × 600 Pixel gespeichert. Auf der Karte füllt es das Fotofeld automatisch aus.' })
      ]);
      var body = BF.h('div', { class: 'crop-wrap' }, [cv, side]);
      redraw();
      return BF.dialog({
        title: 'Foto zuschneiden', body: body, wide: true, noFocus: true,
        buttons: [{ label: 'Abbrechen', value: null }, {
          label: 'Übernehmen', primary: true, value: function () {
            var out = document.createElement('canvas'); out.width = OUT_W; out.height = OUT_H;
            draw(out, OUT_W, OUT_H);
            return out.toDataURL('image/jpeg', 0.88);
          }
        }]
      });
    }).catch(function (e) { BF.toast(e.message, 'err'); return null; });
  };

  /* Bild aus der Zwischenablage (Knopf) -> zuschneiden */
  P.fromClipboard = function () {
    if (!navigator.clipboard || !navigator.clipboard.read) {
      BF.toast('Bitte das Bild mit Strg+V einfügen.', 'warn');
      return Promise.resolve(null);
    }
    return navigator.clipboard.read().then(function (items) {
      for (var i = 0; i < items.length; i++) {
        var type = items[i].types.find(function (t) { return /^image\//.test(t); });
        if (type) return items[i].getType(type);
      }
      return null;
    }).then(function (blob) {
      if (!blob) { BF.toast('In der Zwischenablage ist kein Bild.', 'warn'); return null; }
      return BF.readFileDataURL(blob).then(P.crop);
    }).catch(function () {
      BF.toast('Kein Zugriff auf die Zwischenablage – bitte das Bild mit Strg+V einfügen.', 'warn');
      return null;
    });
  };

  /* Bild aus einem Einfüge-Ereignis (Strg+V) holen, sonst null */
  P.imageFromPaste = function (ev) {
    var items = (ev.clipboardData && ev.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file' && /^image\//.test(items[i].type)) return items[i].getAsFile();
    }
    return null;
  };

  /* Datei wählen und zuschneiden */
  P.upload = function (file) {
    var p = file ? Promise.resolve([file]) : BF.pickFile('image/*');
    return p.then(function (files) {
      if (!files.length) return null;
      return BF.readFileDataURL(files[0]).then(P.crop);
    });
  };
})();
