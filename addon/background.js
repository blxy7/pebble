const darkQuery = matchMedia("(prefers-color-scheme: dark)");

async function apply() {
  const s = await loadSettings();
  const dark = s.mode === "dark" || (s.mode === "auto" && darkQuery.matches);
  await browser.theme.update(buildTheme(s, dark));
}

// Settings from Pebble Studio 1.x lived in storage.local. Bring the theme choice across once.
async function migrate() {
  const old = await browser.storage.local.get(["current", "mode"]);
  if (!old.current) return;
  const s = await loadSettings();
  const map = { forest: "sage", "midnight": "midnight" };
  const key = map[old.current] || old.current;
  if (THEMES[key]) s.theme = key;
  if (old.mode) s.mode = old.mode;
  await saveSettings(s);
  await browser.storage.local.clear();
}

darkQuery.addEventListener("change", apply);
browser.storage.onChanged.addListener(apply);
browser.runtime.onStartup.addListener(apply);
browser.runtime.onInstalled.addListener(() => migrate().then(apply));
apply();
