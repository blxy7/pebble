async function render() {
  const state = await pebbleLoad();
  document.getElementById("enabled").setAttribute("aria-checked", String(state.enabled));
  for (const b of document.querySelectorAll("#mode button"))
    b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode));
  const box = document.getElementById("presets");
  box.replaceChildren();
  const all = [
    ...Object.entries(PEBBLE_PRESETS).map(([k, p]) => [k, p]),
    ...Object.entries(state.custom).map(([n, p]) => ["custom:" + n, p])
  ];
  for (const [key, p] of all) {
    box.append(pebbleSwatch(p, !state.draft && state.current === key, async () => {
      await browser.storage.local.set({ current: key, draft: null, enabled: true });
      render();
    }));
  }
  document.getElementById("note").textContent = state.draft ? "Unsaved edits active" : "";
  const p = state.draft || pebbleGetPreset(state, state.current);
  document.documentElement.style.setProperty("--accent", p.light.accent);
}
document.getElementById("enabled").addEventListener("click", async () => {
  const s = await pebbleLoad();
  await browser.storage.local.set({ enabled: !s.enabled });
  render();
});
for (const b of document.querySelectorAll("#mode button"))
  b.addEventListener("click", async () => { await browser.storage.local.set({ mode: b.dataset.mode }); render(); });
document.getElementById("open").addEventListener("click", () => { browser.runtime.openOptionsPage(); window.close(); });
render();
