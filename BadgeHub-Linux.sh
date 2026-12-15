#!/usr/bin/env bash
# BadgeHub unter Linux starten: eigenes Fenster wie eine normale Anwendung
# (Chromium, Google Chrome oder Microsoft Edge im App-Modus).
#
#   ./BadgeHub-Linux.sh                  BadgeHub starten
#   ./BadgeHub-Linux.sh --direktdruck    ohne Druckdialog drucken (Standarddrucker)
#   ./BadgeHub-Linux.sh --online         die Online-Version starten
#   ./BadgeHub-Linux.sh --installieren   Eintrag im Anwendungsmenü (und auf dem Desktop) anlegen
#   ./BadgeHub-Linux.sh --entfernen      Eintrag wieder entfernen
#
# Liegt das Skript im BadgeHub-Ordner (neben index.html), startet es diese Kopie.
# Sonst (z. B. einzeln von der Webseite geladen) startet es die Online-Version.
# Die Optionen lassen sich kombinieren, z. B. --installieren --direktdruck.
#
# BadgeHub - Made with love in Fulda - (c) 2026 Stephan Beier - MIT-Lizenz

set -u

ONLINE_URL="https://stbkde.github.io/BadgeHub/app/"
ICON_URL="https://stbkde.github.io/BadgeHub/app/img/icon-256.png"
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
HOME_DIR="$DATA_HOME/badgehub"          # Browserprofil, Symbol, installierte Skript-Kopie
DESKTOP_FILE="$DATA_HOME/applications/badgehub.desktop"

SELF="$(readlink -f "$0" 2>/dev/null || echo "$0")"
DIR="$(cd "$(dirname "$SELF")" && pwd)"

ONLINE=0; DIREKT=0; AKTION=start; APPDIR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --online) ONLINE=1 ;;
    --direktdruck|--direct) DIREKT=1 ;;
    --installieren|--install) AKTION=install ;;
    --entfernen|--uninstall) AKTION=uninstall ;;
    --ordner=*) APPDIR="${1#--ordner=}" ;;
    -h|--hilfe|--help) sed -n '2,15p' "$SELF" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unbekannte Option: $1 (Hilfe: --hilfe)" >&2; exit 2 ;;
  esac
  shift
done

meldung() {
  # Fehler auch dann zeigen, wenn das Skript per Doppelklick ohne Terminal läuft
  echo "BadgeHub: $1" >&2
  if [ ! -t 2 ]; then
    if command -v zenity >/dev/null 2>&1; then zenity --error --title=BadgeHub --text="$1" 2>/dev/null
    elif command -v kdialog >/dev/null 2>&1; then kdialog --title BadgeHub --error "$1" 2>/dev/null
    elif command -v notify-send >/dev/null 2>&1; then notify-send BadgeHub "$1"
    fi
  fi
}

# Welcher BadgeHub-Ordner? (--ordner=… kommt vom Menüeintrag, sonst der Ordner des Skripts)
[ -n "$APPDIR" ] || APPDIR="$DIR"
[ -f "$APPDIR/index.html" ] || ONLINE=1

uri_pfad() {
  # Pfad für eine file://-Adresse kodieren (Leerzeichen, Umlaute, #, % …)
  if command -v python3 >/dev/null 2>&1; then
    python3 -c 'import sys,urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$1"
  else
    printf '%s' "$1" | sed -e 's/%/%25/g' -e 's/ /%20/g' -e 's/#/%23/g' -e 's/?/%3F/g'
  fi
}

finde_browser() {
  local b
  for b in chromium chromium-browser google-chrome google-chrome-stable microsoft-edge microsoft-edge-stable brave-browser; do
    if command -v "$b" >/dev/null 2>&1; then echo "$b"; return 0; fi
  done
  if command -v flatpak >/dev/null 2>&1; then
    for b in org.chromium.Chromium com.google.Chrome com.microsoft.Edge com.brave.Browser; do
      if flatpak info "$b" >/dev/null 2>&1; then echo "flatpak run $b"; return 0; fi
    done
  fi
  if command -v snap >/dev/null 2>&1 && [ -x /snap/bin/chromium ]; then echo /snap/bin/chromium; return 0; fi
  return 1
}

symbol_holen() {
  mkdir -p "$HOME_DIR"
  if [ "$ONLINE" = 0 ] && [ -f "$APPDIR/img/icon-256.png" ]; then
    cp -f "$APPDIR/img/icon-256.png" "$HOME_DIR/badgehub.png"
  elif command -v curl >/dev/null 2>&1; then
    curl -fsSL "$ICON_URL" -o "$HOME_DIR/badgehub.png" || true
  elif command -v wget >/dev/null 2>&1; then
    wget -q "$ICON_URL" -O "$HOME_DIR/badgehub.png" || true
  fi
  [ -s "$HOME_DIR/badgehub.png" ] && echo "$HOME_DIR/badgehub.png" || echo "applications-office"
}

if [ "$AKTION" = uninstall ]; then
  rm -f "$DESKTOP_FILE" "$HOME_DIR/BadgeHub-Linux.sh" "$HOME_DIR/badgehub.png"
  for d in "$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")" "$HOME/Desktop" "$HOME/Schreibtisch"; do
    rm -f "$d/badgehub.desktop"
  done
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$DATA_HOME/applications" 2>/dev/null
  echo "BadgeHub-Eintrag entfernt. Das Browserprofil mit deinen Daten liegt weiter in $HOME_DIR/browser"
  echo "(nur löschen, wenn du die Daten darin nicht mehr brauchst)."
  exit 0
fi

if [ "$AKTION" = install ]; then
  if ! finde_browser >/dev/null; then
    meldung "Kein passender Browser gefunden. Bitte Chromium, Google Chrome oder Microsoft Edge installieren."
    exit 1
  fi
  mkdir -p "$HOME_DIR" "$DATA_HOME/applications"
  # Skript-Kopie, damit der Menüeintrag auch funktioniert, wenn der Download-Ordner aufgeräumt wird
  cp -f "$SELF" "$HOME_DIR/BadgeHub-Linux.sh"
  chmod +x "$HOME_DIR/BadgeHub-Linux.sh"
  ICON="$(symbol_holen)"
  OPTS=""
  if [ "$ONLINE" = 1 ]; then OPTS="$OPTS --online"; NAME="BadgeHub (online)"
  else OPTS="$OPTS \"--ordner=$APPDIR\""; NAME="BadgeHub"; fi
  [ "$DIREKT" = 1 ] && { OPTS="$OPTS --direktdruck"; NAME="$NAME (Direktdruck)"; }
  cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Type=Application
Version=1.0
Name=$NAME
GenericName=Ausweise gestalten und drucken
Comment=Mitarbeiter-, Dienstleister- und Besucherausweise auf dem Kartendrucker drucken
Exec="$HOME_DIR/BadgeHub-Linux.sh"$OPTS
Icon=$ICON
Terminal=false
Categories=Office;Graphics;
Keywords=Ausweis;Karte;Badge;Kartendrucker;Mitarbeiter;
StartupNotify=true
StartupWMClass=BadgeHub
EOF
  chmod +x "$DESKTOP_FILE"
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$DATA_HOME/applications" 2>/dev/null
  DESK="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"
  if [ -d "$DESK" ]; then
    cp -f "$DESKTOP_FILE" "$DESK/badgehub.desktop"
    chmod +x "$DESK/badgehub.desktop"
    # GNOME: Desktop-Symbol als vertrauenswürdig markieren (sonst "Start erlauben" per Rechtsklick)
    command -v gio >/dev/null 2>&1 && gio set "$DESK/badgehub.desktop" metadata::trusted true 2>/dev/null
    echo "Verknüpfung auf dem Desktop angelegt: $DESK/badgehub.desktop"
  fi
  echo "Fertig: \"$NAME\" steht jetzt im Anwendungsmenü."
  [ "$ONLINE" = 1 ] && echo "Startet die Online-Version ($ONLINE_URL)." || echo "Startet BadgeHub aus: $APPDIR"
  exit 0
fi

# --- Starten ---
BROWSER="$(finde_browser)" || {
  meldung "Kein passender Browser gefunden. Bitte Chromium, Google Chrome oder Microsoft Edge installieren."
  exit 1
}

if [ "$ONLINE" = 1 ]; then URL="$ONLINE_URL"
else URL="file://$(uri_pfad "$APPDIR/index.html")"; fi

# Anmeldename und Rechnername mitgeben (füllt "Gedruckt von" und "Name dieses PCs")
BENUTZER="${USER:-$(id -un)}"
RECHNER="$(hostname 2>/dev/null || cat /etc/hostname 2>/dev/null || echo linux)"
URL="$URL#user=$(uri_pfad "$BENUTZER")&pc=$(uri_pfad "$RECHNER")"

# shellcheck disable=SC2054  # Komma gehört zu --window-size
ARGS=(--app="$URL" --user-data-dir="$HOME_DIR/browser" --class=BadgeHub
      --no-first-run --no-default-browser-check --window-size=1440,900)
[ "$DIREKT" = 1 ] && ARGS+=(--kiosk-printing)

mkdir -p "$HOME_DIR/browser"
# shellcheck disable=SC2086  # "flatpak run …" soll in Wörter zerfallen
nohup $BROWSER "${ARGS[@]}" >/dev/null 2>&1 &
exit 0
