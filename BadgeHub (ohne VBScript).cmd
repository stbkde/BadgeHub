@echo off
rem BadgeHub starten, falls VBScript auf diesem PC abgeschaltet ist (gleiches Fenster und Profil wie BadgeHub.vbs).
rem Mit Direktdruck (ohne Druckdialog): Verknuepfung anlegen und als Parameter /direktdruck anhaengen.
setlocal
set "APP=%~dp0index.html"
if not exist "%APP%" (echo index.html nicht gefunden: %APP% & pause & exit /b 1)
set "P=%APP:\=/%"
setlocal EnableDelayedExpansion
set "P=!P: =%%20!"
if "!P:~0,2!"=="//" (set "URL=file:!P!") else (set "URL=file:///!P!")
endlocal & set "URL=%URL%"
rem Windows-Benutzer und PC-Namen mitgeben (fuellt "Gedruckt von" und "Name dieses PCs" in BadgeHub)
set "U=%USERNAME%"
setlocal EnableDelayedExpansion
set "U=!U: =%%20!"
endlocal & set "U=%U%"
set "URL=%URL%#user=%U%&pc=%COMPUTERNAME%"
set "EXTRA="
if /i "%~1"=="/direktdruck" set "EXTRA=--kiosk-printing"
set "B=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%B%" set "B=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%B%" set "B=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not exist "%B%" (echo Kein passender Browser gefunden. Bitte Google Chrome installieren. & pause & exit /b 1)
start "" "%B%" --app="%URL%" --profile-directory=BadgeFlow --no-first-run --no-default-browser-check --window-size=1440,900 %EXTRA%
rem Scharfes Symbol in der Taskleiste (Browser liefert nur 16 px; endet mit BadgeHub)
if exist "%~dp0img\taskleiste.ps1" start "" /min powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0img\taskleiste.ps1"
