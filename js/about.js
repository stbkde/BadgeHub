/* BadgeHub – Über-Dialog (Klick auf „Made with ♥ in Fulda“) */
(function () {
  BF.VERSION = '2.5';
  BF.VERSION_DATE = 'Dezember 2026';

  var MIT = 'MIT License\n\nCopyright (c) 2026 Stephan Beier (stbkde)\n\n' +
    'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\n' +
    'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\n' +
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';

  /* Verwendete Bibliotheken (alle lokal im Ordner lib/ enthalten, keine Online-Abhängigkeiten) */
  var LIBS = [
    { name: 'JsBarcode', version: '3.12.3', files: 'lib/JsBarcode.all.min.js', use: 'Erzeugt die Barcodes (z. B. CODE128, EAN) auf den Ausweisen.', author: 'Johan Lindell', license: 'MIT', url: 'https://github.com/lindell/JsBarcode', licFile: 'lib/JsBarcode-LICENSE.txt',
      text: 'MIT License\n\nCopyright (c) 2016 Johan Lindell (johan@lindell.me)' },
    { name: 'qrcode-generator', version: '2.0.4', files: 'lib/qrcode.js, lib/qrcode_UTF8.js', use: 'Erzeugt die QR-Codes; die UTF-8-Erweiterung sorgt für korrekte Umlaute.', author: 'Kazuhiko Arase', license: 'MIT', url: 'https://github.com/kazuhikoarase/qrcode-generator', licFile: 'lib/qrcode-generator-LICENSE.txt',
      text: 'MIT License\n\nCopyright (c) 2009 Kazuhiko Arase' }
  ];
  var MIT_BODY = MIT.slice(MIT.indexOf('Permission'));

  function libList() {
    var box = BF.h('div', { class: 'about-libs' });
    LIBS.forEach(function (l) {
      box.appendChild(BF.h('div', { class: 'about-lib' }, [
        BF.h('div', { class: 'about-lib-head' }, [
          BF.h('b', { text: l.name }), BF.h('span', { class: 'muted', text: ' ' + l.version }),
          BF.h('span', { class: 'badge-lic', text: l.license })
        ]),
        BF.h('div', { text: l.use }),
        BF.h('div', { class: 'muted', style: 'font-size:12px', text: '© ' + l.author + ' · ' + l.url + ' · Dateien: ' + l.files }),
        BF.h('details', { class: 'about-lic' }, [BF.h('summary', { text: 'Lizenztext' }), BF.h('pre', { text: l.text + '\n\n' + MIT_BODY })])
      ]));
    });
    return box;
  }

  function row(label, content) {
    return BF.h('tr', {}, [BF.h('td', { text: label }), BF.h('td', {}, Array.isArray(content) ? content : [typeof content === 'string' ? document.createTextNode(content) : content])]);
  }

  BF.about = function () {
    var left = BF.h('div', { class: 'about-col' }, [
      BF.h('div', { class: 'about-head' }, [
        BF.h('img', { src: 'img/icon.svg', alt: 'BadgeHub-Icon' }),
        BF.h('div', {}, [
          BF.h('h2', { text: 'BadgeHub' }),
          BF.h('p', { class: 'muted', text: 'Version ' + BF.VERSION + ' · ' + ((BF.Update && BF.Update.stamp()) || BF.VERSION_DATE) })
        ])
      ]),
      BF.h('p', { text: 'BadgeHub gestaltet und druckt Mitarbeiter- und Dienstleisterausweise im Scheckkartenformat (CR80) auf einem Kartendrucker. Vorlagen mit Platzhaltern, Fotos, Barcodes und QR-Codes, Verwaltung von Mitarbeitern, Dienstleistern und Abteilungen, Stapeldruck und Druckprotokoll.' }),
      BF.h('p', { class: 'muted', text: 'Läuft komplett lokal im Browser: ohne Installation, ohne Server, ohne Internet. Die Daten bleiben auf dem PC oder im gemeinsamen Datenordner.' }),
      BF.h('table', { class: 'about-table' }, [
        row('Copyright', ['© 2026 ', BF.h('a', { href: 'https://github.com/stbkde', target: '_blank', rel: 'noopener noreferrer', class: 'about-gh', title: 'GitHub-Profil von Stephan Beier öffnen', text: 'Stephan Beier (stbkde)' })]),
        row('Hilfe', [BF.h('a', { href: 'Anleitung.html', target: 'badgehub-anleitung', title: 'Anleitung öffnen (F1)', text: 'Anleitung' }), ' · ',
          BF.h('a', { href: 'https://stbkde.github.io/BadgeHub/', target: '_blank', rel: 'noopener noreferrer', title: 'Webseite, auch zum Starten im Browser', text: 'Webseite' }), ' · ',
          BF.h('a', { href: 'https://github.com/stbkde/BadgeHub', target: '_blank', rel: 'noopener noreferrer', title: 'Quellcode und neue Versionen auf GitHub', text: 'GitHub' }), ' · ',
          BF.h('a', { href: 'https://stbkde.github.io/BadgeHub/datenschutz.html', target: '_blank', rel: 'noopener noreferrer', title: 'Datenschutzerklärung auf der Webseite', text: 'Datenschutz' })]),
        row('Lizenz', 'MIT – Open Source. Freie Nutzung, Änderung und Weitergabe, auch kommerziell, solange der Copyright-Hinweis und der Lizenztext erhalten bleiben.'),
        row('Haftung', 'BadgeHub wird kostenlos und ohne Gewähr bereitgestellt. Die Nutzung erfolgt auf eigene Gefahr. Für Fehler der Software und deren Folgen, etwa Fehldrucke oder Datenverlust, wird keine Haftung übernommen, soweit das gesetzlich zulässig ist. Prüfe gedruckte Ausweise und sichere deine Daten regelmäßig.'),
        row('', [BF.h('span', {}, ['Made with ', BF.h('span', { style: 'color:#e25555', text: '♥' }), ' in Fulda'])])
      ]),
      BF.h('details', { class: 'about-lic' }, [
        BF.h('summary', { text: 'Lizenztext BadgeHub (MIT)' }),
        BF.h('pre', { text: MIT })
      ]),
      BF.h('p', { class: 'muted', style: 'font-size:12px;margin-top:10px', text: 'Der Lizenztext liegt auch als LICENSE.txt im Programmordner, die Lizenzen der Bibliotheken im Ordner lib.' })
    ]);
    var right = BF.h('div', { class: 'about-col' }, [
      BF.h('h4', { style: 'margin:4px 0 6px', text: 'Verwendete Bibliotheken' }),
      BF.h('p', { class: 'muted', style: 'font-size:12px;margin:0 0 6px', text: 'Alle Bibliotheken liegen unverändert im Ordner lib und werden lokal geladen. BadgeHub lädt nichts aus dem Internet und nutzt sonst nur Funktionen, die der Browser selbst mitbringt.' }),
      libList()
    ]);
    var body = BF.h('div', { class: 'about-grid' }, [left, right]);
    return BF.dialog({ title: 'Über BadgeHub', body: body, xwide: true, buttons: [{ label: 'Schließen', value: true, primary: true }] });
  };

  var mb = document.getElementById('made-by');
  if (mb) {
    mb.addEventListener('click', function () { BF.about(); });
    mb.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); BF.about(); } });
  }
})();
