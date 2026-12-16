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
  renderThemes(document.getElementById("themes"), S, pickTheme);
  renderAccents(document.getElementById("accents"), S, hex => set("accent", hex));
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
if (navigator.platform.startsWith("Mac")) document.getElementById("windowBox").remove();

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
    resetBtn.textContent = "Reset all";
    S = structuredClone(DEFAULTS);
    save(true);
    render();
    status("Back to defaults");
    return;
  }
  resetBtn.dataset.armed = "1";
  resetBtn.textContent = "Click again to reset";
  setTimeout(() => { delete resetBtn.dataset.armed; resetBtn.textContent = "Reset all"; }, 3000);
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
{ const w = themeWarning(false); if (w) document.querySelector("h1").after(w); }
