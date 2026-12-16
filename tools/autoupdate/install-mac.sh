#!/bin/bash
# One-time setup for hands-off Pebble updates on a Mac.
#   curl -fsSL https://raw.githubusercontent.com/blxy7/pebble/main/tools/autoupdate/install-mac.sh | bash
# Installs Pebble now, then checks for updates every hour in the background.
# To remove: bash "$HOME/Library/Application Support/Pebble/current/tools/autoupdate/install-mac.sh" --uninstall
set -euo pipefail
REPO="blxy7/pebble"
HOME_DIR="$HOME/Library/Application Support/Pebble"
AGENT="$HOME/Library/LaunchAgents/com.blxy7.pebble.plist"

if [ "${1:-}" = "--uninstall" ]; then
  launchctl bootout "gui/$(id -u)" "$AGENT" 2>/dev/null || true
  rm -f "$AGENT"; echo "Auto-update removed. Your theme stays installed. Delete $HOME_DIR if you want."
  exit 0
fi

echo; echo "  Pebble auto-update setup"; echo "  ------------------------"
mkdir -p "$HOME_DIR"
tmp="$(mktemp -d)"
echo "Downloading Pebble..."
curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/main" | tar xz -C "$tmp"
new="$(ls -d "$tmp"/*/ | head -1)"
rm -rf "$HOME_DIR/current"; mv "$new" "$HOME_DIR/current"; rm -rf "$tmp"

# keep an old my-settings.js from the Downloads copy if there is one
for old in "$HOME/Downloads/Pebble/my-settings.js" "$HOME/Documents/Pebble/my-settings.js"; do
  [ -f "$old" ] && [ ! -f "$HOME_DIR/my-settings.js" ] && cp "$old" "$HOME_DIR/my-settings.js" && echo "Kept your my-settings.js"
done

# install the theme now (this one asks before closing Firefox)
PEBBLE_MY_SETTINGS="$HOME_DIR/my-settings.js" bash "$HOME_DIR/current/tools/update-pebble.sh" --no-addon --no-launch < /dev/tty

# remember which profile it used, so the background job never has to guess
prof="$(ls -td "$HOME/Library/Application Support/Firefox/Profiles"/*/pebble-backups 2>/dev/null | head -1 | xargs -I{} dirname "{}" || true)"
[ -n "$prof" ] && echo "profile=$prof" > "$HOME_DIR/config"

cp "$HOME_DIR/current/tools/autoupdate/pebble-auto.sh" "$HOME_DIR/pebble-auto.sh"; chmod +x "$HOME_DIR/pebble-auto.sh"
mkdir -p "$(dirname "$AGENT")"
cat > "$AGENT" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.blxy7.pebble</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$HOME_DIR/pebble-auto.sh</string></array>
  <key>StartInterval</key><integer>3600</integer>
  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>LowPriorityIO</key><true/>
</dict></plist>
PLIST
launchctl bootout "gui/$(id -u)" "$AGENT" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$AGENT"
echo "Background updates are on (checks every hour, only installs while Firefox is closed)."

echo "Opening Firefox to add Pebble Studio. Click Continue to Installation, then Add."
open -a Firefox "https://github.com/$REPO/releases/latest/download/pebble-studio.xpi"
echo; echo "All done. From now on Pebble updates itself."
