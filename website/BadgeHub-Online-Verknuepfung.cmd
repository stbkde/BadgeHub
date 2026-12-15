@echo off
rem ======================================================================
rem  BadgeHub Online: Verknuepfung auf dem Desktop und im Startmenue anlegen
rem  Startet https://stbkde.github.io/BadgeHub/app/ wie ein eigenes Programm
rem  (eigenes Fenster ohne Adressleiste) und gibt den Windows-Anmeldenamen
rem  und den PC-Namen an BadgeHub weiter ("Gedruckt von", Arbeitsplatz).
rem  Einmal pro Windows-Benutzer doppelklicken. Keine Adminrechte noetig.
rem  (c) 2026 Stephan Beier (stbkde) - MIT-Lizenz
rem ======================================================================
setlocal
set "URL=https://stbkde.github.io/BadgeHub/app/"
set "DIR=%LOCALAPPDATA%\BadgeHub"
set "ICO=%DIR%\BadgeHub.ico"

rem Browser suchen: Edge, sonst Chrome
set "B=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%B%" set "B=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%B%" set "B=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" (echo Weder Microsoft Edge noch Google Chrome wurde gefunden. & pause & exit /b 1)

echo.
echo  BadgeHub Online - Verknuepfung anlegen
echo  ---------------------------------------
echo  N = normal drucken (mit Druckdialog)
echo  D = Direktdruck (ohne Druckdialog, an den Standarddrucker)
echo.
choice /c ND /n /m " Bitte N oder D druecken: "
if errorlevel 2 (
  set "NAME=BadgeHub (Direktdruck)"
  set "EXTRA= --kiosk-printing"
) else (
  set "NAME=BadgeHub"
  set "EXTRA="
)

rem Programmsymbol (Herz) einmal herunterladen; klappt das nicht, bleibt das Browser-Symbol
if not exist "%DIR%" mkdir "%DIR%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest -UseBasicParsing -Uri ($env:URL + 'img/icon.ico') -OutFile $env:ICO } catch { }"

rem %%USERNAME%% und %%COMPUTERNAME%% bleiben als Platzhalter stehen; Windows setzt sie bei jedem Start ein
set "ARGS=--app="%URL%#user=%%USERNAME%%^&pc=%%COMPUTERNAME%%" --profile-directory=BadgeFlow --no-first-run --no-default-browser-check%EXTRA%"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$s = New-Object -ComObject WScript.Shell; $n = 0; foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) { if ($d) { $l = $s.CreateShortcut((Join-Path $d ($env:NAME + '.lnk'))); $l.TargetPath = $env:B; $l.Arguments = $env:ARGS; $l.WorkingDirectory = $env:DIR; if (Test-Path $env:ICO) { $l.IconLocation = $env:ICO + ',0' }; $l.Description = 'BadgeHub - Ausweise gestalten und drucken (Online-Version)'; $l.Save(); $n++ } }; if ($n -eq 0) { exit 1 }"
if errorlevel 1 (echo. & echo  Die Verknuepfung konnte nicht angelegt werden. & pause & exit /b 1)

echo.
echo  Fertig: "%NAME%" liegt auf dem Desktop und im Startmenue.
echo  Tipp: Im Startmenue per Rechtsklick "An Taskleiste anheften".
echo.
choice /c JN /n /m " BadgeHub jetzt starten? (J/N): "
if errorlevel 2 exit /b 0
start "" "%B%" --app="%URL%#user=%USERNAME%&pc=%COMPUTERNAME%" --profile-directory=BadgeFlow --no-first-run --no-default-browser-check%EXTRA%
exit /b 0
