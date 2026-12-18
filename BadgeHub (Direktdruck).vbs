' BadgeHub starten – im eigenen Fenster, MIT DIREKTDRUCK (ohne Druckdialog)
' Jeder Druck geht sofort an den Windows-Standarddrucker (den Kartendrucker als Standarddrucker festlegen).
' Wichtig: Vorher den Browser komplett schließen (alle Fenster), sonst gilt die Einstellung nicht.
' (c) 2026 Stephan Beier (stbkde) - MIT-Lizenz
Option Explicit
Const DIREKTDRUCK = True

Dim sh, fso, ordner, app, url, browser, profil, args
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Ordner dieses Skripts (funktioniert auch auf Netzlaufwerken und UNC-Pfaden \\server\freigabe\...)
ordner = fso.GetParentFolderName(WScript.ScriptFullName)
app = fso.BuildPath(ordner, "index.html")
If Not fso.FileExists(app) Then
  MsgBox "Die Datei index.html wurde nicht gefunden:" & vbCrLf & app & vbCrLf & vbCrLf & _
         "Dieses Startskript muss im BadgeHub-Ordner liegen.", vbExclamation, "BadgeHub"
  WScript.Quit 1
End If

browser = FindeBrowser()
If browser = "" Then
  MsgBox "Kein passender Browser gefunden. Bitte Google Chrome installieren.", vbExclamation, "BadgeHub"
  WScript.Quit 1
End If

' Eigenes Browserprofil „BadgeFlow“ (wie bei der Desktop-Verknüpfung): eigenes Fenster,
' eigene Taskleisten-Schaltfläche, Daten getrennt vom normalen Surfen.
url = DateiUrl(app)
' Windows-Benutzer und PC-Namen mitgeben (füllt „Gedruckt von“ und „Name dieses PCs“ in BadgeHub)
url = url & "#user=" & Replace(sh.ExpandEnvironmentStrings("%USERNAME%"), " ", "%20") & _
      "&pc=" & Replace(sh.ExpandEnvironmentStrings("%COMPUTERNAME%"), " ", "%20")
args = " --app=""" & url & """" & _
       " --profile-directory=BadgeFlow --no-first-run --no-default-browser-check --window-size=1440,900"
If DIREKTDRUCK Then args = args & " --kiosk-printing"

sh.Run """" & browser & """" & args, 1, False

' Scharfes Symbol in der Taskleiste: der Browser liefert dem Fenster nur ein 16-px-Bild,
' img\taskleiste.ps1 setzt unsichtbar die passende Größe aus img\icon.ico (endet mit BadgeHub)
Dim symbolSkript
symbolSkript = fso.BuildPath(ordner, "img\taskleiste.ps1")
If fso.FileExists(symbolSkript) Then
  On Error Resume Next
  sh.Run "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & symbolSkript & """", 0, False
  On Error GoTo 0
End If

' ---------------------------------------------------------------------------

' Windows-Pfad -> file://-Adresse (C:\A B\index.html -> file:///C:/A%20B/index.html,
' \\server\x\index.html -> file://server/x/index.html)
Function DateiUrl(pfad)
  Dim p
  p = Replace(pfad, "%", "%25")
  p = Replace(p, " ", "%20")
  p = Replace(p, "#", "%23")
  p = Replace(p, "?", "%3F")
  p = Replace(p, "\", "/")
  If Left(p, 2) = "//" Then
    DateiUrl = "file:" & p
  Else
    DateiUrl = "file:///" & p
  End If
End Function

Function FindeBrowser()
  Dim kandidaten, k, pfad
  kandidaten = Array( _
    RegPfad("msedge.exe"), _
    "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe", _
    "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe", _
    "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe", _
    RegPfad("chrome.exe"), _
    "%ProgramFiles%\Google\Chrome\Application\chrome.exe", _
    "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe", _
    "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe")
  FindeBrowser = ""
  For Each k In kandidaten
    If k <> "" Then
      pfad = sh.ExpandEnvironmentStrings(k)
      If fso.FileExists(pfad) Then
        FindeBrowser = pfad
        Exit Function
      End If
    End If
  Next
End Function

' Installationspfad aus der Registrierung (App Paths)
Function RegPfad(exe)
  Dim wurzeln, w, wert
  RegPfad = ""
  wurzeln = Array("HKLM", "HKCU")
  For Each w In wurzeln
    wert = ""
    On Error Resume Next
    wert = sh.RegRead(w & "\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" & exe & "\")
    On Error GoTo 0
    If wert <> "" Then
      RegPfad = Replace(wert, """", "")
      Exit Function
    End If
  Next
End Function

Sub OrdnerAnlegen(pfad)
  If pfad = "" Then Exit Sub
  If fso.FolderExists(pfad) Then Exit Sub
  OrdnerAnlegen fso.GetParentFolderName(pfad)
  On Error Resume Next
  fso.CreateFolder pfad
  On Error GoTo 0
End Sub
