#!/bin/bash
# Pebble auto-update (macOS). Run every hour by launchd.
# Checks GitHub for a newer Pebble. If there is one and Firefox is closed,
# it installs it quietly. If Firefox is open it waits for the next run.
# The Pebble Studio add-on is updated by Firefox itself, not by this script.
set -uo pipefail
REPO="blxy7/pebble"
HOME_DIR="$HOME/Library/Application Support/Pebble"
LOG="$HOME/Library/Logs/pebble.log"
CONF="$HOME_DIR/config"
log() { echo "$(date '+%Y-%m-%d %H:%M') $*" >> "$LOG"; }

mkdir -p "$HOME_DIR" "$(dirname "$LOG")"
# keep the log small
[ -f "$LOG" ] && [ "$(wc -l < "$LOG")" -gt 500 ] && tail -200 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"

PROFILE=""; [ -f "$CONF" ] && PROFILE="$(sed -n 's/^profile=//p' "$CONF")"
installed="$(cat "$HOME_DIR/current/VERSION" 2>/dev/null || echo none)"
latest="$(curl -fsSL --max-time 20 "https://raw.githubusercontent.com/$REPO/main/VERSION" 2>/dev/null | tr -d '[:space:]')"
[ -z "$latest" ] && { log "offline or GitHub unreachable, will try later"; exit 0; }
[ "$latest" = "$installed" ] && exit 0

if pgrep -x firefox >/dev/null 2>&1 || pgrep -x firefox-bin >/dev/null 2>&1 || pgrep -f "Firefox.app/Contents/MacOS/firefox" >/dev/null 2>&1; then
  [ -f "$HOME_DIR/.waiting-$latest" ] || { log "Pebble $latest is out, waiting for Firefox to be closed"; touch "$HOME_DIR/.waiting-$latest"; }
  exit 0
fi

tmp="$(mktemp -d)"
if ! curl -fsSL --max-time 120 "https://codeload.github.com/$REPO/tar.gz/refs/heads/main" | tar xz -C "$tmp"; then
  log "download failed, will try later"; rm -rf "$tmp"; exit 0
fi
new="$(ls -d "$tmp"/*/ | head -1)"
args=(--yes --no-addon --no-launch --only-if-closed)
[ -n "$PROFILE" ] && args+=(--profile "$PROFILE")
PEBBLE_MY_SETTINGS="$HOME_DIR/my-settings.js" bash "$new/tools/update-pebble.sh" "${args[@]}" >> "$LOG" 2>&1
rc=$?
if [ $rc = 3 ]; then log "Firefox was opened, will try later"; rm -rf "$tmp"; exit 0; fi
if [ $rc = 0 ]; then
  rm -rf "$HOME_DIR/current.old"; [ -d "$HOME_DIR/current" ] && mv "$HOME_DIR/current" "$HOME_DIR/current.old"
  mv "$new" "$HOME_DIR/current"; rm -rf "$HOME_DIR/current.old" "$HOME_DIR"/.waiting-*
  # update this script too, for next time
  cp "$HOME_DIR/current/tools/autoupdate/pebble-auto.sh" "$HOME_DIR/pebble-auto.sh" && chmod +x "$HOME_DIR/pebble-auto.sh"
  log "updated Pebble $installed -> $latest"
  osascript -e "display notification \"Updated to $latest. You'll see it next time you open Firefox.\" with title \"Pebble\"" >/dev/null 2>&1 || true
else
  log "update to $latest didn't finish (see above), will try later"
fi
rm -rf "$tmp"
