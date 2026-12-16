# Releasing a new Pebble

- **Theme change** (`chrome/`, `user.js`, `tools/`): bump `VERSION`. Macs with auto-update pick
  it up within an hour, next time Firefox is closed.
- **Add-on change** (`addon/`): bump `"version"` in `addon/manifest.json`. The "Release Pebble
  Studio" Action signs it with Mozilla, makes a release and updates `updates.json`. Firefox installs
  it by itself within a day (or about:addons > gear > Check for Updates).
- Mozilla never accepts the same add-on version twice, so always bump before pushing add-on changes.
- Repo secrets needed: `AMO_JWT_ISSUER`, `AMO_JWT_SECRET`.

## How the add-on controls the layout

Add-ons can't change browser CSS, but they can set theme colours, and `userChrome.css` can read
them. The add-on packs its non-colour settings into two theme colours Firefox doesn't draw
(`tab_background_separator` and `sidebar_border`). `userChrome.css` unpacks each value with
relative colour syntax into a registered `@property`, then matches it with
`@container style(...)`. The packing is written down at the top of both `addon/shared.js`
(`settingsColours`) and `chrome/userChrome.css`. Change both together.

Test with: `web-ext lint --self-hosted --source-dir addon`

## Theme check

`chrome/userContent.css` sets `--pebble-theme` on the add-on's own pages. If it's lower than
`THEME_NEEDED` in `addon/shared.js`, the settings page and popup say the theme needs updating.
When an add-on change needs a newer `userChrome.css`, bump both numbers.
