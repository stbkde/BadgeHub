/* BadgeHub – Windows-Verknüpfung (.lnk) direkt im Browser erzeugen
 *
 * Erzeugt eine Shell-Link-Datei nach [MS-SHLLINK]: Ziel ist ein lokaler Pfad (hier msedge.exe),
 * dazu Argumente, Arbeitsverzeichnis, Symbol und Beschreibung. Aufbau wie bei pylnk3 (for_file):
 * Kopf (76 Byte), LinkTargetIDList (Arbeitsplatz → Laufwerk → Ordner … → Datei),
 * Zeichenketten in UTF-16, kein LinkInfo-Block (ForceNoLinkInfo), Abschluss 0x00000000.
 */
(function () {
  var FLAGS = { HasLinkTargetIDList: 0x1, HasName: 0x4, HasWorkingDir: 0x10, HasArguments: 0x20, HasIconLocation: 0x40, IsUnicode: 0x80, ForceNoLinkInfo: 0x100 };
  // {20D04FE0-3AEA-1069-A2D8-08002B30309D} = Arbeitsplatz, in der Byte-Reihenfolge der Datei
  var MY_COMPUTER = [0xE0, 0x4F, 0xD0, 0x20, 0xEA, 0x3A, 0x69, 0x10, 0xA2, 0xD8, 0x08, 0x00, 0x2B, 0x30, 0x30, 0x9D];
  var LINK_CLSID = [0x01, 0x14, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46];

  function Buf() { this.a = []; }
  Buf.prototype.u8 = function (v) { this.a.push(v & 0xFF); return this; };
  Buf.prototype.u16 = function (v) { return this.u8(v).u8(v >>> 8); };
  Buf.prototype.u32 = function (v) { return this.u16(v & 0xFFFF).u16((v >>> 16) & 0xFFFF); };
  Buf.prototype.u64 = function (v) { var lo = v % 4294967296, hi = Math.floor(v / 4294967296); return this.u32(lo).u32(hi); };
  Buf.prototype.bytes = function (arr) { for (var i = 0; i < arr.length; i++) this.a.push(arr[i]); return this; };
  Buf.prototype.ansiz = function (s) { for (var i = 0; i < s.length; i++) this.a.push(s.charCodeAt(i) & 0xFF); return this.u8(0); };
  Buf.prototype.utf16 = function (s) { for (var i = 0; i < s.length; i++) this.u16(s.charCodeAt(i)); return this; };
  Buf.prototype.utf16z = function (s) { return this.utf16(s).u16(0); };
  Buf.prototype.sized = function (s) { return this.u16(s.length).utf16(s); };

  function fileTime(d) { return (d.getTime() + 11644473600000) * 10000; }
  function dosDate(d) { return ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(); }
  function dosTime(d) { return (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2); }
  function isAscii(s) { return /^[\x20-\x7e]*$/.test(s); }

  /* ein Ordner- oder Datei-Eintrag der IDList (mit BEEF0004-Erweiterung für den langen Namen) */
  function segment(name, isFolder, d) {
    var b = new Buf();
    var ascii = isAscii(name);
    b.u16(isFolder ? 0x31 : 0x32);         // Typ (Ordner / Datei)
    b.u32(0);                               // Dateigröße
    b.u16(dosDate(d)).u16(dosTime(d));      // geändert
    b.u16(isFolder ? 0x10 : 0x20);          // Attribute
    var shortLen;
    if (ascii) { b.ansiz(name); if (!(name.length % 2)) b.u8(0); shortLen = name.length + 1; shortLen += shortLen % 2; }
    else { b.a[0] |= 0x04; b.utf16z(name); shortLen = (name.length + 1) * 2; }
    b.u16(24 + 2 * name.length);            // Größe der Erweiterung
    b.u16(0x03);                            // Version
    b.u16(0x04).u16(0xBEEF);                // Signatur 0xBEEF0004
    b.u16(dosDate(d)).u16(dosTime(d));      // erstellt
    b.u16(dosDate(d)).u16(dosTime(d));      // zugegriffen
    b.u16(0x14);                            // Offset Unicode-Name
    b.u16(0);                               // Länge lokalisierter Name
    b.utf16z(name);                         // langer Name
    b.u16(0x0E + shortLen);                 // Offset dieser Erweiterung
    return b.a;
  }

  function idList(path, d) {
    var parts = path.split('\\').filter(Boolean);
    var drive = parts.shift();                          // "C:"
    var items = [];
    items.push([0x1F, 0x50].concat(MY_COMPUTER));       // Arbeitsplatz
    var dr = new Buf().u8(0x2F).ansiz(drive.toUpperCase() + '\\');
    while (dr.a.length < 23) dr.u8(0);                  // Laufwerk, aufgefüllt auf 23 Byte
    items.push(dr.a);
    parts.forEach(function (p, i) { items.push(segment(p, i < parts.length - 1, d)); });
    var b = new Buf();
    items.forEach(function (it) { b.u16(it.length + 2).bytes(it); });
    b.u16(0);
    return b.a;
  }

  /* opts: target (lokaler Pfad, z. B. C:\…\msedge.exe), args, workDir, icon, description, date */
  BF.makeLnk = function (opts) {
    var d = opts.date || new Date();
    var flags = FLAGS.HasLinkTargetIDList | FLAGS.IsUnicode | FLAGS.ForceNoLinkInfo;
    if (opts.description) flags |= FLAGS.HasName;
    if (opts.workDir) flags |= FLAGS.HasWorkingDir;
    if (opts.args) flags |= FLAGS.HasArguments;
    if (opts.icon) flags |= FLAGS.HasIconLocation;
    var b = new Buf();
    b.u32(0x4C).bytes(LINK_CLSID).u32(flags).u32(0);
    var ft = fileTime(d);
    b.u64(ft).u64(ft).u64(ft);
    b.u32(0);                 // Dateigröße
    b.u32(opts.iconIndex || 0);
    b.u32(1);                 // SW_SHOWNORMAL
    b.u16(0);                 // Tastenkürzel
    b.bytes([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    var ids = idList(opts.target, d);
    b.u16(ids.length).bytes(ids);
    if (opts.description) b.sized(opts.description);
    if (opts.workDir) b.sized(opts.workDir);
    if (opts.args) b.sized(opts.args);
    if (opts.icon) b.sized(opts.icon);
    b.u32(0);                 // Ende ExtraData
    return new Uint8Array(b.a);
  };
})();
