# Pebble for Firefox

A rounded, minimal Firefox (GNOME meets macOS) with RAM-saving settings. It runs on normal
Firefox, so you keep Mozilla's security updates. Needs Firefox 140 or newer.

![Pebble](screenshots/browser.png)

## Install (Mac)

Paste this into Terminal once:

```
curl -fsSL https://raw.githubusercontent.com/kstrlx/pebble/main/tools/autoupdate/install-mac.sh | bash
```

It installs the theme, adds the Pebble add-on to Firefox, and checks for updates every hour.
New versions go in quietly while Firefox is closed. The add-on updates through Firefox.

Linux: run `bash tools/update-pebble.sh` from a copy of this repo.

## Changing how it looks

Click the Pebble button in the toolbar for light/dark, theme and accent colour. **All settings**
opens the full page: layout, tab style, corners, spacing and a few switches. Everything changes
straight away. To add or remove toolbar buttons, use Firefox's own Customise Toolbar.

![Tab styles](screenshots/tab-styles.png)

![Settings](screenshots/settings.png)

Settings sync with your Firefox account if you use one. **Export settings** saves them to a file.

## What else it changes

`user.js` turns the theme on and sets a few RAM and clutter options: background tabs sleep
sooner when memory is low, a smaller back/forward cache, no sponsored stuff on the new tab page,
no usage data or Mozilla studies. Site isolation is left alone on purpose, because it's a
security feature. Read the file to see each one.

## Undo

Each install keeps a backup in your profile's `pebble-backups` folder. To remove Pebble, delete
`chrome/userChrome.css` and the Pebble part of `user.js` in your profile, remove the add-on in
`about:addons`, and turn off auto-update with:

```
bash ~/Library/Application\ Support/Pebble/current/tools/autoupdate/install-mac.sh --uninstall
```

Log: `~/Library/Logs/pebble.log`
