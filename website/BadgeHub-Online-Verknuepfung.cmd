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

rem Browser suchen
set "B=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%B%" set "B=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%B%" set "B=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" (echo Kein passender Browser gefunden. Bitte Google Chrome installieren. & pause & exit /b 1)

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

rem Ist BadgeHub als App installiert (in BadgeHub: Zahnrad > Verknuepfung > Als App installieren)?
rem Dann startet die Verknuepfung die installierte App: eigenes, scharfes Symbol in der Taskleiste.
rem APPID = Kennung, die der Browser aus der App-Adresse bildet (id im manifest.webmanifest)
set "APPID=lpfibcdhgfjgipcbclbmenflakmnifdo"
set "UD=%LOCALAPPDATA%\Microsoft\Edge\User Data"
if not "%B:chrome.exe=%"=="%B%" set "UD=%LOCALAPPDATA%\Google\Chrome\User Data"
set "INST="
if exist "%UD%\BadgeFlow\Web Applications\Manifest Resources\%APPID%\" set "INST=1"

rem %%USERNAME%% und %%COMPUTERNAME%% bleiben als Platzhalter stehen; Windows setzt sie bei jedem Start ein
if defined INST (
  set "ARGS=--profile-directory=BadgeFlow --app-id=%APPID% --app-launch-url-for-shortcuts-menu-item="%URL%#user=%%USERNAME%%^&pc=%%COMPUTERNAME%%" --no-first-run --no-default-browser-check%EXTRA%"
) else (
  set "ARGS=--app="%URL%#user=%%USERNAME%%^&pc=%%COMPUTERNAME%%" --profile-directory=BadgeFlow --no-first-run --no-default-browser-check%EXTRA%"
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$s = New-Object -ComObject WScript.Shell; $n = 0; foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) { if ($d) { $l = $s.CreateShortcut((Join-Path $d ($env:NAME + '.lnk'))); $l.TargetPath = $env:B; $l.Arguments = $env:ARGS; $l.WorkingDirectory = $env:DIR; if (Test-Path $env:ICO) { $l.IconLocation = $env:ICO + ',0' }; $l.Description = 'BadgeHub - Ausweise gestalten und drucken (Online-Version)'; $l.Save(); $n++ } }; if ($n -eq 0) { exit 1 }"
if errorlevel 1 (echo. & echo  Die Verknuepfung konnte nicht angelegt werden. & pause & exit /b 1)

echo.
echo  Fertig: "%NAME%" liegt auf dem Desktop und im Startmenue.
echo  Tipp: Im Startmenue per Rechtsklick "An Taskleiste anheften".
if defined INST (
  echo  Die Verknuepfung oeffnet die installierte BadgeHub-App ^(scharfes Symbol^).
) else (
  echo.
  echo  Fuer ein scharfes Symbol in der Taskleiste: BadgeHub als App installieren
  echo  ^(in BadgeHub: Zahnrad ^> Verknuepfung ^> Als App installieren^) und
  echo  dieses Skript danach noch einmal ausfuehren.
)
echo.
choice /c JN /n /m " BadgeHub jetzt starten? (J/N): "
if errorlevel 2 exit /b 0
if defined INST (
  start "" "%B%" --profile-directory=BadgeFlow --app-id=%APPID% --app-launch-url-for-shortcuts-menu-item="%URL%#user=%USERNAME%&pc=%COMPUTERNAME%" --no-first-run --no-default-browser-check%EXTRA%
) else (
  start "" "%B%" --app="%URL%#user=%USERNAME%&pc=%COMPUTERNAME%" --profile-directory=BadgeFlow --no-first-run --no-default-browser-check%EXTRA%
)
exit /b 0
