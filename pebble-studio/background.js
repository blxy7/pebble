// Applies the chosen Pebble theme and keeps it in sync with light/dark mode.

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

async function applyTheme() {
  const state = await pebbleLoad();
  if (!state.enabled) {
    await browser.theme.reset();
    return;
  }
  const preset = state.draft || pebbleGetPreset(state, state.current);
  const useDark = state.mode === "dark" || (state.mode === "auto" && darkQuery.matches);
  const theme = pebbleToTheme(useDark ? preset.dark : preset.light);
  if (state.mode !== "auto") {
    theme.properties.color_scheme = useDark ? "dark" : "light";
    theme.properties.content_color_scheme = "system";
  }
  await browser.theme.update(theme);
}

darkQuery.addEventListener("change", applyTheme);
browser.storage.onChanged.addListener(applyTheme);
browser.runtime.onStartup.addListener(applyTheme);
browser.runtime.onInstalled.addListener(applyTheme);
applyTheme();
