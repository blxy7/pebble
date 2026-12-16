let S;

function set(key, value) {
  S[key] = value;
  if (key === "theme" && value === "custom") S.customEdited = true;
  saveSettings(S);
  render();
}

function render() {
  renderModes(document.getElementById("modes"), S, v => set("mode", v));
  renderThemes(document.getElementById("themes"), S, k => set("theme", k));
  renderAccents(document.getElementById("accents"), S, hex => set("accent", hex));
  pageAccent(S);
}

document.getElementById("more").addEventListener("click", () => {
  browser.runtime.openOptionsPage();
  window.close();
});

loadSettings().then(s => { S = s; render(); });
{ const w = themeWarning(true); if (w) document.body.prepend(w); }
