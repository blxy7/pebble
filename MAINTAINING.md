# Releasing a new Pebble

- **Theme change** (chrome/, user.js, tools/): bump `VERSION`. Macs with auto-update pick it up
  within an hour, next time Firefox is closed.
- **Pebble Studio change** (pebble-studio/): bump `"version"` in `pebble-studio/manifest.json`.
  The "Release Pebble Studio" Action signs it with Mozilla, makes a release and updates
  `updates.json`. Firefox installs it by itself within a day (or about:addons > gear > Check for Updates).
- Mozilla never accepts the same add-on version twice, so always bump before pushing add-on changes.
- Repo secrets needed: `AMO_JWT_ISSUER`, `AMO_JWT_SECRET`.
