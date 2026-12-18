# BadgeHub: scharfes Symbol in der Taskleiste
# (c) 2026 Stephan Beier (stbkde) - MIT-Lizenz
#
# Warum: Im App-Modus gibt der Browser dem Fenster nur das 16-Pixel-Favicon der Seite.
# Windows rechnet es fuer die Taskleiste auf 24-48 Pixel hoch, daher wirkt es unscharf.
# Dieses Skript wartet auf das BadgeHub-Fenster und setzt dort das passende Bild aus
# img\icon.ico (16, 24, 32, 48, 64, 128, 256 px). Setzt der Browser sein Bild neu
# (z. B. nach dem Neuladen), wird es gleich wieder ersetzt. Endet von selbst, sobald
# BadgeHub geschlossen ist. Aendert nichts an Windows oder am Browser.
#
# Wird von BadgeHub.vbs, "BadgeHub (Direktdruck).vbs" und "BadgeHub (ohne VBScript).cmd"
# unsichtbar mitgestartet. Zum Ausprobieren bei offenem BadgeHub auch per Rechtsklick
# -> "Mit PowerShell ausfuehren".
#
# Protokoll fuer die Fehlersuche: %TEMP%\BadgeHub-Taskleiste.log

param(
  [string]$Ico = (Join-Path $PSScriptRoot 'icon.ico'),
  [int]$Warten = 120
)

$log = Join-Path $env:TEMP 'BadgeHub-Taskleiste.log'
function Log([string]$text) {
  try { Add-Content -LiteralPath $log -Value ((Get-Date -Format 'HH:mm:ss.fff') + '  ' + $text) } catch { }
}
try { Set-Content -LiteralPath $log -Value ('BadgeHub Taskleisten-Symbol, Start ' + (Get-Date)) } catch { }
Log ('PowerShell ' + $PSVersionTable.PSVersion + ', Sprachmodus ' + $ExecutionContext.SessionState.LanguageMode + ', ICO ' + $Ico)

if (-not (Test-Path -LiteralPath $Ico)) { Log 'FEHLER: icon.ico nicht gefunden'; exit 1 }
$Ico = (Resolve-Path -LiteralPath $Ico).ProviderPath

# Nur ein Waechter pro Windows-Sitzung
$mutex = New-Object System.Threading.Mutex($false, 'Local\BadgeHub-Taskleistensymbol')
try { if (-not $mutex.WaitOne(0)) { Log 'Laeuft schon, beende mich'; exit 0 } } catch [System.Threading.AbandonedMutexException] { }

try {
Add-Type -ErrorAction Stop -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

public static class BadgeHubSymbol {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadImage(IntPtr inst, string name, uint type, int cx, int cy, uint load);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern int GetSystemMetricsForDpi(int i, uint dpi);
  [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

  const uint WM_GETICON = 0x7F, WM_SETICON = 0x80, SMTO_ABORTIFHUNG = 0x2;
  const int ICON_SMALL = 0, ICON_BIG = 1, SM_CXICON = 11, SM_CXSMICON = 49;
  static readonly Dictionary<int, IntPtr> cache = new Dictionary<int, IntPtr>();
  static readonly string[] browser = { "msedge", "chrome", "chromium", "brave" };

  // Echte Pixelgroessen statt der von Windows hochgerechneten 96-dpi-Werte
  public static void DpiBewusst() {
    try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; } catch (Exception) { }
    try { SetProcessDPIAware(); } catch (Exception) { }
  }

  static IntPtr Bild(string ico, int px) {
    IntPtr h;
    if (cache.TryGetValue(px, out h)) return h;
    h = LoadImage(IntPtr.Zero, ico, 1 /* IMAGE_ICON */, px, px, 0x10 /* LR_LOADFROMFILE */);
    if (h != IntPtr.Zero) cache[px] = h;
    return h;
  }

  static int Groesse(int metrik, IntPtr fenster) {
    try {
      uint dpi = GetDpiForWindow(fenster);
      if (dpi > 0) return GetSystemMetricsForDpi(metrik, dpi);
    } catch (Exception) { }
    return GetSystemMetrics(metrik);
  }

  static bool IstBadgeHub(IntPtr h) {
    if (!IsWindowVisible(h)) return false;
    StringBuilder s = new StringBuilder(64);
    GetClassName(h, s, s.Capacity);
    if (s.ToString() != "Chrome_WidgetWin_1") return false;
    s = new StringBuilder(512);
    GetWindowText(h, s, s.Capacity);
    string titel = s.ToString();
    // App-Fenster tragen genau den Seitentitel; normale Browserfenster haengen den Browsernamen an
    if (!titel.StartsWith("BadgeHub")) return false;
    if (titel.Contains("Microsoft") || titel.Contains("Google Chrome") || titel.Contains("Chromium") || titel.Contains("Brave")) return false;
    uint pid;
    GetWindowThreadProcessId(h, out pid);
    try {
      string name = Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant();
      return Array.IndexOf(browser, name) >= 0;
    } catch (Exception) { return false; }
  }

  // Setzt das Symbol in allen offenen BadgeHub-Fenstern; Rueckgabe = Anzahl Fenster
  public static string Bericht = "";

  public static int Anwenden(string ico) {
    StringBuilder b = new StringBuilder();
    List<IntPtr> fenster = new List<IntPtr>();
    EnumWindows(delegate (IntPtr h, IntPtr l) { if (IstBadgeHub(h)) fenster.Add(h); return true; }, IntPtr.Zero);
    foreach (IntPtr h in fenster) {
      IntPtr gross = Bild(ico, Groesse(SM_CXICON, h));
      IntPtr klein = Bild(ico, Groesse(SM_CXSMICON, h));
      if (gross == IntPtr.Zero) { b.AppendLine("FEHLER: icon.ico nicht ladbar (" + Marshal.GetLastWin32Error() + ")"); continue; }
      IntPtr aktuell;
      SendMessageTimeout(h, WM_GETICON, new IntPtr(ICON_BIG), IntPtr.Zero, SMTO_ABORTIFHUNG, 500, out aktuell);
      if (aktuell == gross) continue;
      IntPtr r;
      SendMessageTimeout(h, WM_SETICON, new IntPtr(ICON_BIG), gross, SMTO_ABORTIFHUNG, 500, out r);
      if (klein != IntPtr.Zero)
        SendMessageTimeout(h, WM_SETICON, new IntPtr(ICON_SMALL), klein, SMTO_ABORTIFHUNG, 500, out r);
      IntPtr danach;
      SendMessageTimeout(h, WM_GETICON, new IntPtr(ICON_BIG), IntPtr.Zero, SMTO_ABORTIFHUNG, 500, out danach);
      b.AppendLine("Fenster " + h.ToString("X") + ": Symbol gesetzt, gross " + Groesse(SM_CXICON, h) + " px, klein " + Groesse(SM_CXSMICON, h) + " px, " + (danach == gross ? "uebernommen" : "NICHT uebernommen"));
    }
    Bericht = b.ToString();
    return fenster.Count;
  }
}
'@

} catch {
  Log ('FEHLER beim Vorbereiten: ' + $_.Exception.Message)
  exit 1
}

[BadgeHubSymbol]::DpiBewusst()
Log 'Warte auf das BadgeHub-Fenster ...'

$start = Get-Date
$gefunden = $false
$ohneFenster = 0
while ($true) {
  $n = 0
  try { $n = [BadgeHubSymbol]::Anwenden($Ico) } catch { Log ('FEHLER: ' + $_.Exception.Message) }
  if ([BadgeHubSymbol]::Bericht) { Log ([BadgeHubSymbol]::Bericht.TrimEnd()) }
  if ($n -gt 0) {
    if (-not $gefunden) { Log ('Gefunden: ' + $n + ' BadgeHub-Fenster') }
    $gefunden = $true
    $ohneFenster = 0
  } elseif ($gefunden) {
    # BadgeHub geschlossen: noch kurz warten (Neustart, Fensterwechsel), dann beenden
    $ohneFenster++
    if ($ohneFenster -ge 30) { Log 'BadgeHub geschlossen, Ende'; break }
  } elseif (((Get-Date) - $start).TotalSeconds -gt $Warten) {
    Log ('Kein BadgeHub-Fenster gefunden nach ' + $Warten + ' s, Ende')
    break
  }
  Start-Sleep -Milliseconds 500
}
