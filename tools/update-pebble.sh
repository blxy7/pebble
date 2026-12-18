#!/usr/bin/env bash
# Installs or updates the Pebble theme in your Firefox profile (macOS and Linux).
# The auto-updater runs this for you. By hand: bash tools/update-pebble.sh
#
# Options: --profile <folder>   use this profile instead of the one used last
#          --yes                don't ask anything
#          --no-launch          don't start Firefox afterwards
#          --only-if-closed     if Firefox is open, do nothing and exit with code 3
#          --allow-open         install even if Firefox is open (it shows on the next restart)
#          --no-addon           don't offer to install the Pebble add-on
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADDON_ID="pebble-studio@brax.local"
ADDON_URL="https://github.com/kstrlx/pebble/releases/latest/download/pebble-studio.xpi"
PROFILE_ARG=""; YES=0; NO_LAUNCH=0; ONLY_IF_CLOSED=0; NO_ADDON=0; ALLOW_OPEN=0; OPEN_NOW=0
while [ $# -gt 0 ]; do
  case "$1" in
    --profile) PROFILE_ARG="$2"; shift ;;
    --yes|-y) YES=1 ;;
    --no-launch) NO_LAUNCH=1 ;;
    --only-if-closed) ONLY_IF_CLOSED=1 ;;
    --no-addon) NO_ADDON=1 ;;
    --allow-open) ALLOW_OPEN=1 ;;
  esac; shift
done

say() { printf '%s\n' "$1"; }
ask() { # ask "question" -> yes unless they type n
  [ $YES = 1 ] && return 0
  read -r -p "$1 [Y/n] " a || true
  case "${a:-y}" in [Nn]*) return 1 ;; *) return 0 ;; esac
}
mtime() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null || echo 0; }
running() { pgrep -x firefox >/dev/null 2>&1 || pgrep -x firefox-bin >/dev/null 2>&1 ||
            pgrep -f "Firefox.app/Contents/MacOS/firefox" >/dev/null 2>&1; }

[ -f "$ROOT/chrome/userChrome.css" ] && [ -f "$ROOT/user.js" ] || { say "Run this from inside the Pebble folder."; exit 1; }

# ---- profile: the one Firefox used most recently ----
PROF="$PROFILE_ARG"
if [ -z "$PROF" ]; then
  best=0
  for base in "${PEBBLE_FIREFOX_DIR:-}" "$HOME/Library/Application Support/Firefox" "$HOME/.mozilla/firefox" \
              "$HOME/.config/mozilla/firefox" "$HOME/snap/firefox/common/.mozilla/firefox" \
              "$HOME/.var/app/org.mozilla.firefox/.mozilla/firefox"; do
    [ -n "$base" ] && [ -f "$base/profiles.ini" ] || continue
    while IFS='|' read -r path rel; do
      [ -z "$path" ] && continue
      if [ "$rel" = 0 ]; then d="$path"; else d="$base/$path"; fi
      [ -f "$d/prefs.js" ] || continue
      t=$(mtime "$d/prefs.js"); if [ "$t" -gt "$best" ]; then best=$t; PROF="$d"; fi
    done < <(awk -F= '
      /^\[/ { if (p!="" && def=="1") print p "|" r; sec=$0; p=""; r="1"; def=""; next }
      sec ~ /^\[Install/ && $1=="Default" { print $2 "|1" }
      sec ~ /^\[Profile/ && $1=="Path" { p=$2 }
      sec ~ /^\[Profile/ && $1=="IsRelative" { r=$2 }
      sec ~ /^\[Profile/ && $1=="Default" { def=$2 }
      END { if (p!="" && def=="1") print p "|" r }' "$base/profiles.ini" | tr -d '\r')
  done
fi
[ -n "$PROF" ] && [ -d "$PROF" ] || { say "Couldn't find your Firefox profile. Use --profile \"<Profile Folder from about:support>\"."; exit 1; }
say "Firefox profile: $PROF"

# ---- Firefox has to be closed ----
if running && [ $ALLOW_OPEN = 1 ]; then
  OPEN_NOW=1   # theme files are only read at startup, so copying them now is safe
elif running; then
  [ $ONLY_IF_CLOSED = 1 ] && { say "Firefox is open, leaving it for next time."; exit 3; }
  ask "Firefox needs to close for a moment (your tabs come back). Close it now?" || { say "Close Firefox and run this again."; exit 1; }
  if [ "$(uname)" = Darwin ]; then osascript -e 'quit app "Firefox"' >/dev/null 2>&1 || true
  else pkill -TERM -x firefox 2>/dev/null || pkill -TERM -x firefox-bin 2>/dev/null || true; fi
  for _ in $(seq 20); do running || break; sleep 1; done
  running && { say "Firefox is still open. Close it and run this again."; exit 1; }
fi

# ---- backup (keeps the last 5) ----
BK="$PROF/pebble-backups/$(date +%Y-%m-%d_%H%M%S)"; mkdir -p "$BK"
for item in chrome user.js prefs.js; do [ -e "$PROF/$item" ] && cp -R "$PROF/$item" "$BK/"; done
ls -1d "$PROF"/pebble-backups/*/ 2>/dev/null | sort -r | tail -n +6 | while read -r old; do rm -rf "$old"; done

# ---- theme ----
mkdir -p "$PROF/chrome"
cp "$ROOT/chrome/userChrome.css" "$PROF/chrome/userChrome.css"
# userContent.css only lets the add-on check the theme is installed. Replace
# Pebble's copy; if someone has their own file, keep it and add Pebble's block.
UC="$PROF/chrome/userContent.css"
VER="$(tr -d '[:space:]' < "$ROOT/VERSION" 2>/dev/null || echo dev)"
if [ ! -f "$UC" ] || grep -q "Pebble" "$UC"; then
  sed "s/--pebble-version: \"dev\"/--pebble-version: \"$VER\"/" "$ROOT/chrome/userContent.css" > "$UC"
else
  awk '/>>> PEBBLE START/{s=1} !s{print} /<<< PEBBLE END/{s=0}' "$UC" > "$UC.new"
  { printf '\n/* >>> PEBBLE START */\n'; sed "s/--pebble-version: \"dev\"/--pebble-version: \"$VER\"/" "$ROOT/chrome/userContent.css"; printf '/* <<< PEBBLE END */\n'; } >> "$UC.new"
  mv "$UC.new" "$UC"
fi
cp "$ROOT/VERSION" "$PROF/chrome/pebble-version.txt" 2>/dev/null || true

# ---- user.js: replace Pebble's part, keep anything else that's in there ----
keep=""
if [ -f "$PROF/user.js" ]; then
  if grep -q '>>> PEBBLE START' "$PROF/user.js"; then
    keep="$(awk '/>>> PEBBLE START/{s=1} !s{print} /<<< PEBBLE END/{s=0}' "$PROF/user.js")"
  elif ! grep -q 'Pebble user\.js' "$PROF/user.js"; then
    keep="$(cat "$PROF/user.js")"
  fi
fi
{ if [ -n "$(printf '%s' "$keep" | tr -d '[:space:]')" ]; then printf '%s\n\n' "$keep"; fi; cat "$ROOT/user.js"; } > "$PROF/user.js.new"
mv "$PROF/user.js.new" "$PROF/user.js"

# ---- Pebble 1 kept options in about:config (pebble.*). They do nothing now. ----
if [ $OPEN_NOW = 0 ] && [ -f "$PROF/prefs.js" ] && grep -q 'user_pref("pebble\.' "$PROF/prefs.js"; then
  grep -v 'user_pref("pebble\.' "$PROF/prefs.js" > "$PROF/prefs.js.new" || true
  mv "$PROF/prefs.js.new" "$PROF/prefs.js"
fi
say "Pebble $(cat "$ROOT/VERSION" 2>/dev/null) installed."
[ $OPEN_NOW = 1 ] && say "Firefox is open: restart it to see the update."

# ---- add-on: only needed once, Firefox keeps it updated after that ----
OPEN=""
if [ $NO_ADDON = 0 ] && ! grep -q "\"id\":\"$ADDON_ID\"" "$PROF/extensions.json" 2>/dev/null; then
  OPEN="$ADDON_URL"
  say "Firefox will offer to add the Pebble add-on. Click Continue, then Add."
fi

[ $NO_LAUNCH = 1 ] && exit 0
if [ "$(uname)" = Darwin ]; then
  open -a Firefox --args -profile "$PROF"
  [ -n "$OPEN" ] && { sleep 4; open -a Firefox "$OPEN"; }
elif command -v firefox >/dev/null; then
  nohup firefox -profile "$PROF" ${OPEN:+"$OPEN"} >/dev/null 2>&1 &
fi
exit 0
