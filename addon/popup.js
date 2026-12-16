let S;

function set(key, value) {
  S[key] = value;
  if (key === "theme" && value === "custom") S.customEdited = true;
  saveSettings(S);
  render();
}

function render() {
  segment(document.querySelector(".seg"), OPTIONS.mode, S.mode, v => set("mode", v));
  renderThemes(document.getElementById("themes"), S, k => set("theme", k));
  renderAccents(document.getElementById("accents"), S, hex => set("accent", hex));
  pageAccent(S);
}

document.getElementById("more").addEventListener("click", () => {
  browser.runtime.openOptionsPage();
  window.close();
});

loadSettings().then(s => { S = s; render(); });
{ const w = themeWarning(true); if (w) { w.style.marginBottom = "12px"; document.body.prepend(w); } }
