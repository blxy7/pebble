let S;
let lastSaved = "";
let saveTimer;

function save(now) {
  clearTimeout(saveTimer);
  const go = () => { lastSaved = JSON.stringify(S); saveSettings(S); };
  if (now) go(); else saveTimer = setTimeout(go, 120);
}

function set(key, value) {
  S[key] = value;
  save(true);
  render();
}

const COLOUR_FIELDS = [["Window", "bg"], ["Selected tab", "raised"], ["Text", "fg"],
  ["Address bar", "field"], ["Menus", "menu"], ["Accent", "accent"]];
let customSide = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

function renderCustom() {
  const box = document.getElementById("customBox");
  box.classList.toggle("hidden", S.theme !== "custom");
  if (S.theme !== "custom") return;
  segment(document.getElementById("side"), [["Light", "light"], ["Dark", "dark"]], customSide,
    v => { customSide = v; renderCustom(); });
  const group = document.getElementById("custom");
  group.querySelectorAll(".colour").forEach(n => n.remove());
  for (const [label, key] of COLOUR_FIELDS) {
    const input = el("input", { type: "color", value: S.custom[customSide][key], "aria-label": label,
      oninput: e => {
        S.custom[customSide][key] = e.target.value;
        save();
        renderThemes(document.getElementById("themes"), S, pickTheme);
        renderModes(document.getElementById("modes"), S, v => set("mode", v));
        pageAccent(S);
      } });
    group.append(el("label", { className: "row colour" },
      [el("span", { className: "label", textContent: label }), input]));
  }
}

function pickTheme(key) {
  // First time someone picks Custom, start them from the theme they had.
  if (key === "custom" && !S.customEdited && THEMES[S.theme]) {
    S.custom = structuredClone({ light: THEMES[S.theme].light, dark: THEMES[S.theme].dark });
  }
  if (key === "custom") S.customEdited = true;
  set("theme", key);
}

function render() {
  document.querySelectorAll(".seg[data-key]").forEach(box =>
    segment(box, OPTIONS[box.dataset.key], S[box.dataset.key], v => set(box.dataset.key, v)));
  renderModes(document.getElementById("modes"), S, v => set("mode", v));
  renderThemes(document.getElementById("themes"), S, pickTheme);
  renderAccents(document.getElementById("accents"), S, hex => set("accent", hex));
  pictureChoice(document.getElementById("tabStyles"),
    OPTIONS.tabs.map(([l, v]) => [l, v, tabPicture(v)]), S.tabs, v => set("tabs", v));
  pictureChoice(document.getElementById("layouts"),
    OPTIONS.layout.map(([l, v]) => [l, v, layoutPicture(v)]), S.layout, v => set("layout", v));
  document.querySelectorAll("[data-flags]").forEach(box => {
    box.replaceChildren(...box.dataset.flags.split(" ").map(f =>
      switchRow(FLAG_LABELS[f], S.flags[f], on => { S.flags[f] = on; save(true); render(); })));
  });
  renderCustom();
  pageAccent(S);
}

function status(text) {
  const n = document.getElementById("status");
  n.textContent = text;
  clearTimeout(status.t);
  status.t = setTimeout(() => (n.textContent = ""), 3000);
}

// macOS draws its own window buttons, so that option only matters elsewhere.
if (navigator.platform.startsWith("Mac")) document.getElementById("buttonsBox").remove();

// ---- sidebar ----
const ICONS = {
  appearance: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="#fff"/>',
  tabs: '<rect x="1.5" y="3" width="5" height="4" rx="1" fill="#fff"/><rect x="7.5" y="3" width="7" height="4" rx="1" fill="#fff" opacity=".6"/><rect x="1.5" y="8.5" width="13" height="5" rx="1" fill="#fff"/>',
  toolbar: '<rect x="1.5" y="5.5" width="13" height="5" rx="2.5" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="4.5" cy="8" r="1" fill="#fff"/>',
  window: '<rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M2 6h12" stroke="#fff" stroke-width="1.5"/>',
  backup: '<path d="M8 2v8M4.8 7 8 10.2 11.2 7" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 11v2.5h11V11" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
};
// static icon markup only, nothing from settings or storage
document.querySelectorAll(".ico").forEach(i => { i.innerHTML = `<svg viewBox="0 0 16 16">${ICONS[i.dataset.icon]}</svg>`; });
{
  const theme = themeVersionName();
  document.getElementById("version").textContent = "Add-on " + browser.runtime.getManifest().version +
    (theme && theme !== "dev" ? " · Theme " + theme : "");
}

function showPane() {
  const name = document.querySelector(`section[data-pane="${location.hash.slice(1)}"]`) ? location.hash.slice(1) : "appearance";
  document.querySelectorAll("section[data-pane]").forEach(s => s.classList.toggle("on", s.dataset.pane === name));
  document.querySelectorAll(".sidebar a").forEach(a =>
    a.dataset.pane === name ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  document.getElementById("title").textContent = document.querySelector(`.sidebar a[data-pane="${name}"]`).textContent;
  document.querySelector(".content").scrollTop = 0;
}
window.addEventListener("hashchange", showPane);
showPane();
const content = document.querySelector(".content");
content.addEventListener("scroll", () => document.querySelector("header").classList.toggle("scrolled", content.scrollTop > 0));

document.getElementById("export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: "pebble-settings.json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

document.getElementById("import").addEventListener("change", async e => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    S = cleanSettings(JSON.parse(await file.text()));
    save(true);
    render();
    status("Settings imported");
  } catch {
    status("That file isn't a Pebble settings file");
  }
});

const resetBtn = document.getElementById("reset");
resetBtn.addEventListener("click", () => {
  if (resetBtn.dataset.armed) {
    delete resetBtn.dataset.armed;
    resetBtn.textContent = "Reset…";
    S = structuredClone(DEFAULTS);
    save(true);
    render();
    status("Back to defaults");
    return;
  }
  resetBtn.dataset.armed = "1";
  resetBtn.textContent = "Click again";
  setTimeout(() => { delete resetBtn.dataset.armed; resetBtn.textContent = "Reset…"; }, 3000);
});

// Stay in step with the popup.
browser.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "sync" || !changes.pebble) return;
  if (JSON.stringify(changes.pebble.newValue) === lastSaved) return;
  S = await loadSettings();
  render();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => pageAccent(S));

loadSettings().then(s => { S = s; render(); });
{ const w = themeWarning(false); if (w) document.getElementById("warn").append(w); }
