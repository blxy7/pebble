# Pebble for Firefox

A customisable, rounded Firefox setup (GNOME meets macOS) plus RAM-saving settings.
It runs on normal Firefox, so you still get Mozilla's security updates.
Tested on Firefox 162. Needs a 2025 or newer Firefox.

## The three parts

| Part | What you can change | Where you change it |
| --- | --- | --- |
| **Pebble Studio** add-on | Any colour you want, 10 built-in themes, your own saved themes, light/dark/follow system, export and share themes | Click its toolbar button, or the Studio page |
| **userChrome.css** | Layout, tab style, corners, spacing, shadows, font, window buttons, hiding buttons | `about:config`, search `pebble` (changes apply instantly) |
| **user.js** | RAM saving, less clutter, turns the CSS on | The file itself. These are re-applied every start, so change them there, not in about:config |

The Studio page also has a **Layout and shapes** section. You pick options there and it tells you
exactly what to change in about:config, or gives you lines for `my-settings.js`. It can't flip those
for you because Firefox doesn't let any add-on change the browser's layout. That's a Firefox
security rule, not something I can work around.

You don't need the add-on. Without it you still get 10 accents and 5 palettes from about:config.

## Hands-off install (Mac, recommended)

Paste this into Terminal once:

```
curl -fsSL https://raw.githubusercontent.com/blxy7/pebble/main/tools/autoupdate/install-mac.sh | bash
```

It installs Pebble, then checks GitHub every hour. When there's a new version it installs it
quietly while Firefox is closed (you get a notification). Pebble Studio updates itself through
Firefox, like any other add-on. Your look lives in
`~/Library/Application Support/Pebble/my-settings.js`. Log: `~/Library/Logs/pebble.log`.
To turn auto-update off: `bash ~/Library/Application\ Support/Pebble/current/tools/autoupdate/install-mac.sh --uninstall`

## Install and update by hand (one double-click)

1. Unzip Pebble somewhere you'll keep it, like `Documents\Pebble`.
2. Double-click **Update Pebble (Windows).bat** (Mac: **Update Pebble (Mac).command**,
   Linux: run `tools/update-pebble.sh`).

That's it, and it's the same double-click every time there's a new version: unzip the new
Pebble over the old folder and run it again. Your `my-settings.js` and signed add-on stay put.

The updater:
- finds your Firefox profile (the one you used last) and shows it so you can check
- closes Firefox if it's open (asks first, your tabs come back)
- backs up your old chrome folder, user.js and prefs.js into `pebble-backups` in the profile (keeps the last 5)
- copies in the theme and user.js. If you already had your own user.js it keeps it and adds Pebble's part below
- adds any new `pebble.*` options to about:config without touching ones you changed
- applies `my-settings.js` (your saved look, see below)
- signs and offers Pebble Studio if there's a new version, then starts Firefox. Click **Add** or **Update** when Firefox asks.

First run warnings: Windows may say "Windows protected your PC". Click **More info** then
**Run anyway** (or right-click the zip > Properties > Unblock before unzipping). On a Mac,
right-click the .command file > Open the first time.

### One-time setup for the add-on
Firefox only keeps add-ons that Mozilla has signed. The updater signs Pebble Studio for you,
but it needs two things once:
1. **Node.js** (LTS) from https://nodejs.org. On Windows you can also run `winget install OpenJS.NodeJS.LTS`.
2. **A free Mozilla API key.** Make an account at addons.mozilla.org, then go to
   https://addons.mozilla.org/developers/addon/api/key/ and click **Generate new credentials**.
   The updater asks for the two values the first time and saves them. On Windows the secret is
   encrypted to your Windows account. Don't share or post them, they let someone upload add-ons as you.

If Mozilla rejects the key ("401" or "Error decoding signature"), the updater says so and offers
to take a fresh key and try again. That error almost always means the secret got cut off or
pasted into the wrong box.

Signing is "unlisted", so Pebble Studio stays private and isn't in the store. After that, add-on
updates are automatic inside the updater. You can redo the key any time with
`tools\pebble-update.ps1 -SetupSigning` (Mac/Linux: `--setup-signing`).

Skip the add-on completely with `-NoAddon` (Mac/Linux: `--no-addon`). The theme works without it.

### my-settings.js: keep your look between updates
Options you change in about:config stay changed. They're saved in Firefox and the updater never
resets them. `my-settings.js` is for keeping your look if you reinstall or use a new profile. Put
`user_pref("pebble.layout", "oneline");` style lines in it (Pebble Studio's **Copy for
my-settings.js** button writes them for you) and the updater applies them every run.

### Doing it by hand instead
Open `about:support` > Profile Folder > Open Folder, copy in `chrome` and `user.js`, and restart.
For the add-on, upload `pebble-studio.zip` at addons.mozilla.org/developers ("On your own"), then
drag the signed .xpi into Firefox. To just try it, use `about:debugging` > This Firefox >
Load Temporary Add-on (it goes away when Firefox restarts).

## Using Pebble Studio

- **Themes**: click one. Each has a light and a dark version.
- **Light or dark**: Follow system, Always light or Always dark. Follow system switches live.
- **Edit colours**: 6 colour pickers (window, selected tab, text, address bar, menus, accent),
  separately for light and dark. Firefox updates as you drag.
- **Make the other mode for me** builds a dark version from your light one (or the other way).
- **Save** with a name, **Export** to a .json file to share, **Import** someone else's.
- Turning **Pebble colours** off hands colours back to the about:config palette.
- Any theme from addons.mozilla.org also works: Pebble keeps its shapes and uses that theme's colours.

## All about:config options

| Option | Values |
| --- | --- |
| `pebble.layout` | normal, oneline (URL bar and tabs on one row), tabsbelow (toolbar on top), autohide (URL bar hides until you hover the top) |
| `pebble.tabs` | pill, underline, boxed, flat |
| `pebble.tabWidth` | normal, equal (fill the bar like Safari), narrow |
| `pebble.centerTabs` | true / false |
| `pebble.radius` | none, small, medium, large, pill |
| `pebble.density` | compact, normal, roomy |
| `pebble.gap` | none, small, normal, large (space around the page) |
| `pebble.shadows` | soft, none, strong |
| `pebble.font` | system, inter, rounded, mono (font must be installed) |
| `pebble.urlbar` | full, centered, short |
| `pebble.centerUrl` | true / false |
| `pebble.showStar` | true / false |
| `pebble.hideTabsIfOne` | true / false |
| `pebble.windowButtons` | traffic (macOS colours), dots (GNOME circles), native |
| `pebble.buttonsLeft` | true / false |
| `pebble.accent` | blue, purple, green, orange, pink, red, teal, yellow, slate, system (only when Studio colours are off) |
| `pebble.palette` | neutral, warm, cool, rose, oled (only when Studio colours are off) |
| `pebble.hide.*` | navButtons, disabledNav, closeButtons, newTab, extensions, account, sidebarButton, tabsList |

Firefox's own options still work with Pebble: vertical tabs (Settings > General > Browser layout),
Customise toolbar (right-click the toolbar) and Density > Compact.

### How it works and its limits
Browser CSS can read an about:config value with `@media -moz-pref("name")` (true/false) or
`@media -moz-pref("name", "value")` (text). That replaced the old `-moz-bool-pref`. CSS can
only match values it knows about ahead of time, so the about:config options are lists. Free colour
choice comes from the add-on instead, through Firefox's theme API. userChrome.css then reads
the theme's colours.

Firefox changes its internals now and then, so a future update could break a small piece
(usually one selector). Everything here was checked against Firefox 162.

## RAM settings (in user.js)

| Setting | What it does | Tradeoff |
| --- | --- | --- |
| `browser.tabs.unloadOnLowMemory` = true | Puts background tabs to sleep when RAM runs low | A sleeping tab reloads when you click it |
| `browser.low_commit_space_threshold_mb` = 1024 | Starts unloading when free memory drops below ~1 GB | More tabs reload when you come back |
| `browser.tabs.min_inactive_duration_before_unload` = 5 min | A tab must sit unused 5 min before it can be unloaded (default 10) | Same |
| `browser.sessionhistory.max_total_viewers` = 2 | Keeps 2 old pages in RAM for instant Back, instead of up to 8 | Back is slower past 2 pages |
| `dom.ipc.processPrelaunch.enabled` = false | No spare background process sitting ready | New tabs open a tiny bit slower |
| Sponsored stuff, stories and weather off on new tab | Less to load each new tab | None really |

Left alone on purpose: `dom.ipc.processCount` and Fission (site isolation). Turning those
down saves RAM but weakens the wall between websites, which is a real security feature.

Right-click a tab > **Unload Tab** to sleep it by hand. `about:unloads` and `about:processes`
show what's using memory.

### Add-ons worth having
- [Auto Tab Discard](https://addons.mozilla.org/firefox/addon/auto-tab-discard): sleeps tabs on a
  timer even before RAM is low. Set pinned and audio tabs to never discard.
- [uBlock Origin](https://addons.mozilla.org/firefox/addon/ublock-origin/): blocks ads and trackers,
  probably the biggest RAM saver of the lot.

## Ideas for later
- Auto-collapsing vertical tab sidebar that expands on hover
- Your own new tab page (clock, school links, search)
- Privacy-hardening user.js based on Betterfox or arkenfox
- A matching Chrome theme for school Chrome, alongside TabNap
- Wallpaper or gradient behind the toolbar from the Studio (theme API supports images)
