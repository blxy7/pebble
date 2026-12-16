#!/usr/bin/env bash
# Pebble updater for macOS and Linux.
# Mac: double-click "Update Pebble (Mac).command". Linux: run ./tools/update-pebble.sh
# Same steps as the Windows one: find profile, close Firefox, back up, copy the
# theme + user.js, add new pebble.* options, apply my-settings.js, sign and
# offer the add-on if it changed, start Firefox.
#
# Options: --profile <folder>  --no-addon  --setup-signing  --yes
#          --no-launch (don't start Firefox)  --only-if-closed (quit quietly if Firefox is open)
set -euo pipefail

ADDON_ID="pebble-studio@brax.local"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
KEY_FILE="${PEBBLE_KEY_FILE:-$HOME/.config/pebble/amo-keys}"
PROFILE_ARG=""; NO_ADDON=0; SETUP=0; YES=0; NO_LAUNCH=0; ONLY_IF_CLOSED=0
MY_SETTINGS="${PEBBLE_MY_SETTINGS:-$ROOT/my-settings.js}"
while [ $# -gt 0 ]; do
  case "$1" in
    --profile) PROFILE_ARG="$2"; shift ;;
    --no-addon) NO_ADDON=1 ;;
    --setup-signing) SETUP=1 ;;
    --yes|-y) YES=1 ;;
    --no-launch) NO_LAUNCH=1 ;;
    --only-if-closed) ONLY_IF_CLOSED=1 ;;
  esac; shift
done

c() { printf '\033[%sm%s\033[0m\n' "$1" "$2"; }
say() { c 0 "$1"; }; ok() { c 32 "$1"; }; warn() { c 33 "$1"; }; err() { c 31 "$1"; }; dim() { c 90 "$1"; }
step() { echo; c 36 "> $1"; }
ask() { # ask "question" default(y/n)
  if [ $YES = 1 ]; then [ "$2" = y ]; return; fi
  local hint="[y/N]"; [ "$2" = y ] && hint="[Y/n]"
  read -r -p "$1 $hint " a || true; a="${a:-$2}"
  case "$a" in [Yy]*) return 0 ;; *) return 1 ;; esac
}
finish() { if [ $YES = 0 ] && [ -t 0 ]; then echo; read -r -p "Press Enter to close " _ || true; fi; exit "$1"; }
mtime() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null || echo 0; }
newer() { # is version $1 newer than $2?
  [ -z "${2:-}" ] && return 0; [ -z "${1:-}" ] && return 1
  awk -v a="$1" -v b="$2" 'BEGIN{n=split(a,x,".");m=split(b,y,".");k=n>m?n:m;
    for(i=1;i<=k;i++){if((x[i]+0)>(y[i]+0))exit 0;if((x[i]+0)<(y[i]+0))exit 1}exit 1}'
}
pref_name() { sed -n 's/^[[:space:]]*user_pref([[:space:]]*"\([^"]*\)".*/\1/p' <<<"$1"; }
pref_lines() { [ -f "$1" ] && grep -E '^[[:space:]]*user_pref\(' "$1" | sed 's#[[:space:]]*//.*$##' || true; }
json_version() { perl -MJSON::PP -0777 -ne 'my $d=decode_json($_); print $d->{version}//""' 2>/dev/null || true; }

trim() { printf '%s' "$1" | tr -d '[:space:]'; }

load_key() {
  ISSUER="$(trim "$(sed -n 1p "$KEY_FILE" 2>/dev/null)")"
  SECRET="$(trim "$(sed -n 2p "$KEY_FILE" 2>/dev/null)")"
  [ -n "$ISSUER" ] && [ -n "$SECRET" ]
}

save_key() {
  echo
  say "Mozilla API key setup (lets this script sign Pebble Studio for you)."
  say "  1. Sign in at https://addons.mozilla.org/developers/addon/api/key/"
  say "  2. Click \"Generate new credentials\". If you already made some, regenerate them,"
  say "     because Mozilla only shows the secret once."
  say "  3. Copy the JWT issuer first, then the JWT secret."
  local issuer secret
  read -r -p "JWT issuer (looks like user:12345:67): " issuer
  read -r -s -p "JWT secret (long string of letters and numbers, hidden while you paste): " secret; echo
  issuer="$(trim "$issuer")"; secret="$(trim "$secret")"
  # pasted the wrong way round? fix it
  if [[ "$secret" =~ ^user:[0-9]+:[0-9]+$ ]] && ! [[ "$issuer" =~ ^user: ]]; then
    local t="$issuer"; issuer="$secret"; secret="$t"; warn "Those were the wrong way round, swapped them for you."
  fi
  if [ -z "$issuer" ] || [ -z "$secret" ]; then warn "Nothing entered, skipping."; return 1; fi
  if ! [[ "$issuer" =~ ^user:[0-9]+:[0-9]+$ ]]; then
    err "The issuer should look like user:12345:67, got \"$issuer\". Try again."; return 1
  fi
  if ! [[ "$secret" =~ ^[0-9a-f]{64}$ ]]; then
    warn "The secret is usually 64 letters/numbers (0-9, a-f). Yours is ${#secret} characters, so it may be cut off. Saving anyway."
  fi
  mkdir -p "$(dirname "$KEY_FILE")"; ( umask 077; printf '%s\n%s\n' "$issuer" "$secret" > "$KEY_FILE" )
  ok "Saved."
}

sign_addon() {
  if ! load_key; then
    [ $YES = 1 ] && { warn "No Mozilla key saved yet. Run with --setup-signing first."; return 1; }
    ask "Pebble Studio needs signing. Set up automatic signing now?" y || return 1
    save_key && load_key || return 1
  fi
  if ! command -v npx >/dev/null; then
    warn "Signing needs Node.js. Install the LTS version from https://nodejs.org (Mac: brew install node), then run this again."
    return 1
  fi
  local attempt out log xpi
  for attempt in 1 2; do
    out="$(mktemp -d)"; log="$out/sign.log"
    say "Uploading to Mozilla for signing. This usually takes 1 to 5 minutes..."
    WEB_EXT_API_KEY="$ISSUER" WEB_EXT_API_SECRET="$SECRET" \
      npx --yes web-ext@latest sign --channel=unlisted --source-dir "$ROOT/pebble-studio" \
      --artifacts-dir "$out" --approval-timeout 900000 2>&1 | tee "$log" | sed 's/^/   /' || true
    xpi="$(ls "$out"/*.xpi 2>/dev/null | head -1 || true)"
    if [ -n "$xpi" ]; then cp "$xpi" "$ROOT/pebble-studio.xpi"; rm -rf "$out"; ok "Signed."; return 0; fi
    if grep -qiE 'decoding signature|401|403|incorrect authentication|invalid.*(key|issuer)' "$log"; then
      err "Mozilla didn't accept your API key."
      say "  That usually means the secret was pasted wrong (cut off, or the issuer and secret mixed up)."
      say "  Mozilla only shows the secret once, so the easy fix is to make a fresh key."
      rm -rf "$out"
      if [ $attempt = 1 ] && [ $YES = 0 ] && ask "Enter a new key now and try again?" y; then
        save_key && load_key && continue
      fi
      say "  You can redo it later with: bash \"$ROOT/tools/update-pebble.sh\" --setup-signing"
      return 1
    elif grep -qiE 'version.*(already|exists)|already been uploaded|Duplicate' "$log"; then
      err "Mozilla already has this version number. Bump \"version\" in pebble-studio/manifest.json and run again."
    elif grep -qiE 'iat|expired|clock|in the future' "$log"; then
      err "Your computer's clock looks off. Turn on automatic date and time, then run again."
    else
      err "Signing failed (see above)."
    fi
    rm -rf "$out"; return 1
  done
  return 1
}

# ==================================================================
echo; say "  Pebble updater"; dim "  --------------"
[ $SETUP = 1 ] && { save_key || true; finish 0; }
for f in chrome/userChrome.css user.js tools/pebble-defaults.js; do
  [ -f "$ROOT/$f" ] || { err "Missing $f. Run this from inside the Pebble folder."; finish 1; }
done

# ---------- find profile ----------
step "Finding your Firefox profile"
PROF=""
if [ -n "$PROFILE_ARG" ]; then
  PROF="$PROFILE_ARG"
else
  best=0
  for base in "${PEBBLE_FIREFOX_DIR:-}" "$HOME/Library/Application Support/Firefox" "$HOME/.mozilla/firefox" \
              "$HOME/.config/mozilla/firefox" "$HOME/snap/firefox/common/.mozilla/firefox" \
              "$HOME/.var/app/org.mozilla.firefox/.mozilla/firefox"; do
    [ -n "$base" ] && [ -f "$base/profiles.ini" ] || continue
    # default profiles: Install*/Default= and Profile*/Default=1
    while IFS='|' read -r path rel; do
      [ -z "$path" ] && continue
      if [ "$rel" = 0 ]; then d="$path"; else d="$base/$path"; fi
      [ -f "$d/prefs.js" ] || continue
      t=$(mtime "$d/prefs.js")
      if [ "$t" -gt "$best" ]; then best=$t; PROF="$d"; fi
    done < <(awk -F= '
      /^\[/ { if (p!="" && (def=="1")) print p "|" r; sec=$0; p=""; r="1"; def=""; next }
      sec ~ /^\[Install/ && $1=="Default" { print $2 "|1" }
      sec ~ /^\[Profile/ && $1=="Path" { p=$2 }
      sec ~ /^\[Profile/ && $1=="IsRelative" { r=$2 }
      sec ~ /^\[Profile/ && $1=="Default" { def=$2 }
      END { if (p!="" && def=="1") print p "|" r }' "$base/profiles.ini" | tr -d '\r')
  done
fi
[ -n "$PROF" ] && [ -d "$PROF" ] || { err "Couldn't find your Firefox profile. Run with --profile \"<folder from about:support>\"."; finish 1; }
say "Profile: $PROF"
if [ $YES = 0 ]; then ask "Update this profile?" y || { warn "Run again with --profile \"<folder from about:support>\"."; finish 1; }; fi

# ---------- close Firefox ----------
step "Checking Firefox is closed"
running() { pgrep -x firefox >/dev/null 2>&1 || pgrep -x firefox-bin >/dev/null 2>&1 || pgrep -f "Firefox.app/Contents/MacOS/firefox" >/dev/null 2>&1; }
if running && [ $ONLY_IF_CLOSED = 1 ]; then say "Firefox is open, leaving it for next time."; exit 3; fi
if running; then
  ask "Firefox is open. Close it now? Your tabs come back when it restarts." y || { warn "Close Firefox and run this again."; finish 1; }
  if [ "$(uname)" = Darwin ]; then osascript -e 'quit app "Firefox"' >/dev/null 2>&1 || true
  else pkill -TERM -x firefox 2>/dev/null || pkill -TERM -x firefox-bin 2>/dev/null || true; fi
  for _ in $(seq 20); do running || break; sleep 1; done
  running && { err "Firefox is still running. Close it and run this again."; finish 1; }
fi
ok "Firefox is closed."

# ---------- backup ----------
step "Backing up your current setup"
BK="$PROF/pebble-backups/$(date +%Y-%m-%d_%H%M%S)"; mkdir -p "$BK"
for item in chrome user.js prefs.js; do [ -e "$PROF/$item" ] && cp -R "$PROF/$item" "$BK/"; done
ls -1d "$PROF"/pebble-backups/*/ 2>/dev/null | sort -r | tail -n +6 | while read -r old; do rm -rf "$old"; done
ok "Backup saved in $BK"

# ---------- theme files ----------
step "Installing the theme files"
mkdir -p "$PROF/chrome"
for f in "$ROOT"/chrome/*; do cp "$f" "$PROF/chrome/"; dim "  $(basename "$f")"; done

keep=""
if [ -f "$PROF/user.js" ]; then
  if grep -q '>>> PEBBLE START' "$PROF/user.js"; then
    keep="$(awk '/>>> PEBBLE START/{s=1} !s{print} /<<< PEBBLE END/{s=0}' "$PROF/user.js")"
  elif ! grep -q 'Pebble user\.js' "$PROF/user.js"; then
    keep="$(cat "$PROF/user.js")"
  fi
fi
{ if [ -n "$(printf '%s' "$keep" | tr -d '[:space:]')" ]; then printf '%s\n\n' "$keep"; fi; cat "$ROOT/user.js"; } > "$PROF/user.js.new"
mv "$PROF/user.js.new" "$PROF/user.js"; dim "  user.js"

# ---------- prefs.js ----------
step "Updating Pebble options"
PREFS="$PROF/prefs.js"; touch "$PREFS"
added=0
while IFS= read -r line; do
  n="$(pref_name "$line")"; [ -z "$n" ] && continue
  if ! grep -qF "user_pref(\"$n\"," "$PREFS"; then printf '%s\n' "$line" >> "$PREFS"; added=$((added+1)); fi
done < <(pref_lines "$ROOT/tools/pebble-defaults.js")
dim "  $added new option(s) added to about:config"
if [ ! -f "$MY_SETTINGS" ] && [ -f "$ROOT/my-settings.example.js" ]; then
  cp "$ROOT/my-settings.example.js" "$MY_SETTINGS"; dim "  created $MY_SETTINGS (put your saved look in there)"
fi
mine="$(pref_lines "$MY_SETTINGS")"
if [ -n "$mine" ]; then
  count=0
  while IFS= read -r line; do
    n="$(pref_name "$line")"; [ -z "$n" ] && continue
    grep -vF "user_pref(\"$n\"," "$PREFS" > "$PREFS.tmp" || true; mv "$PREFS.tmp" "$PREFS"
    printf '%s\n' "$line" >> "$PREFS"; count=$((count+1))
  done <<<"$mine"
  dim "  applied $count setting(s) from my-settings.js"
fi
ok "Theme updated."

# ---------- add-on ----------
OPEN_XPI=""
if [ $NO_ADDON = 0 ] && [ -f "$ROOT/pebble-studio/manifest.json" ]; then
  step "Checking Pebble Studio"
  src="$(json_version < "$ROOT/pebble-studio/manifest.json")"
  inst=""
  [ -f "$PROF/extensions.json" ] && inst="$(perl -MJSON::PP -0777 -ne 'my $d=decode_json($_); for (@{$d->{addons}}) { if ($_->{id} eq "'"$ADDON_ID"'") { print $_->{version}; last } }' "$PROF/extensions.json" 2>/dev/null || true)"
  xpiv=""; XPI="$ROOT/pebble-studio.xpi"
  [ -f "$XPI" ] && xpiv="$(unzip -p "$XPI" manifest.json 2>/dev/null | json_version)"
  dim "  installed: ${inst:-none}   newest: $src   signed copy: ${xpiv:-none}"
  if [ -n "$inst" ] && ! newer "$src" "$inst"; then
    ok "Pebble Studio is up to date."
  else
    if [ -z "$xpiv" ] || newer "$src" "$xpiv"; then sign_addon || true; fi
    if [ -f "$XPI" ] && [ -n "$(unzip -p "$XPI" manifest.json 2>/dev/null | json_version)" ]; then OPEN_XPI="$XPI"
    else warn "Skipped Pebble Studio this time. Everything else is updated."; fi
  fi
fi

# ---------- start Firefox ----------
[ -f "$ROOT/VERSION" ] && cp "$ROOT/VERSION" "$PROF/chrome/pebble-version.txt"
if [ $NO_LAUNCH = 1 ]; then ok "All done."; exit 0; fi
step "Starting Firefox"
if [ -n "${PEBBLE_FIREFOX_EXE:-}" ]; then
  "$PEBBLE_FIREFOX_EXE" -profile "$PROF" ${OPEN_XPI:+"$OPEN_XPI"} >/dev/null 2>&1 &
elif [ "$(uname)" = Darwin ]; then
  open -a Firefox --args -profile "$PROF"
  [ -n "$OPEN_XPI" ] && { sleep 4; open -a Firefox "$OPEN_XPI"; }
elif command -v firefox >/dev/null; then
  nohup firefox -profile "$PROF" ${OPEN_XPI:+"$OPEN_XPI"} >/dev/null 2>&1 &
else
  say "Start Firefox yourself."
fi
[ -n "$OPEN_XPI" ] && warn "Firefox will ask to add or update Pebble Studio. Click Add / Update."
ok "All done."
finish 0
