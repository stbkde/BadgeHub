' BadgeHub: Verknüpfungen auf dem Desktop und im Startmenü anlegen (mit Herz-Symbol)
' Einmal pro Windows-Benutzer doppelklicken. Die Verknüpfungen zeigen auf diesen BadgeHub-Ordner.
' (c) 2026 Stephan Beier (stbkde) - MIT-Lizenz
Option Explicit
Dim sh, fso, ordner, ziel, symbol, antwort, mitDruck, orte, ort, anzahl, lnk
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
ordner = fso.GetParentFolderName(WScript.ScriptFullName)
symbol = fso.BuildPath(ordner, "img\icon.ico")

antwort = MsgBox("Verknüpfung „BadgeHub“ auf dem Desktop und im Startmenü anlegen?" & vbCrLf & vbCrLf & _
  "Ja = normaler Start (mit Druckdialog)" & vbCrLf & _
  "Nein = Start mit Direktdruck (ohne Druckdialog)" & vbCrLf & _
  "Abbrechen = nichts anlegen", vbYesNoCancel + vbQuestion, "BadgeHub")
If antwort = vbCancel Then WScript.Quit 0
mitDruck = (antwort = vbNo)
If mitDruck Then
  ziel = fso.BuildPath(ordner, "BadgeHub (Direktdruck).vbs")
Else
  ziel = fso.BuildPath(ordner, "BadgeHub.vbs")
End If

orte = Array(sh.SpecialFolders("Desktop"), sh.SpecialFolders("Programs"))
anzahl = 0
For Each ort In orte
  If ort <> "" Then
    Set lnk = sh.CreateShortcut(fso.BuildPath(ort, "BadgeHub.lnk"))
    lnk.TargetPath = sh.ExpandEnvironmentStrings("%WINDIR%\System32\wscript.exe")
    lnk.Arguments = Chr(34) & ziel & Chr(34)
    lnk.WorkingDirectory = ordner
    lnk.IconLocation = symbol & ",0"
    lnk.Description = "BadgeHub - Ausweise gestalten und drucken"
    lnk.Save
    anzahl = anzahl + 1
  End If
Next

MsgBox "Fertig: Die Verknüpfung „BadgeHub“ liegt auf dem Desktop und im Startmenü." & vbCrLf & vbCrLf & _
  "Tipp: Im Startmenü per Rechtsklick „An Taskleiste anheften“.", vbInformation, "BadgeHub"
