// Pebble Studio page: themes, colour editor, and the about:config option builder.

const COLOUR_FIELDS = [
  ["bg", "Window", "Tab bar, toolbar and sidebar"],
  ["raised", "Selected tab", "Also the focused address bar"],
  ["fg", "Text and icons", ""],
  ["field", "Address bar", "When you're not typing"],
  ["menu", "Menus and popups", ""],
  ["accent", "Accent", "Focus ring, highlights, tab line"]
];

// Mirrors the options in userChrome.css. First value is the default.
const LAYOUT_OPTIONS = [
  ["pebble.layout", "Layout", "Where tabs and the address bar go", ["normal", "oneline", "tabsbelow", "autohide"]],
  ["pebble.tabs", "Tab style", "How the current tab is shown", ["pill", "underline", "boxed", "flat"]],
  ["pebble.radius", "Corners", "How round everything is", ["medium", "none", "small", "large", "pill"]],
  ["pebble.density", "Density", "Spacing and tab height", ["normal", "compact", "roomy"]],
  ["pebble.gap", "Page gap", "Space around the web page", ["normal", "none", "small", "large"]],
  ["pebble.shadows", "Shadows", "", ["soft", "none", "strong"]],
  ["pebble.tabWidth", "Tab width", "", ["normal", "equal", "narrow"]],
  ["pebble.urlbar", "Address bar width", "", ["full", "centered", "short"]],
  ["pebble.windowButtons", "Window buttons", "traffic = macOS, dots = GNOME", ["traffic", "dots", "native"]],
  ["pebble.font", "Font", "Only if the font is installed", ["system", "inter", "rounded", "mono"]],
  ["pebble.accent", "Accent (no Studio)", "Used when Studio colours are off", ["blue", "purple", "green", "orange", "pink", "red", "teal", "yellow", "slate", "system"]],
  ["pebble.palette", "Palette (no Studio)", "Used when Studio colours are off", ["neutral", "warm", "cool", "rose", "oled"]],
  ["pebble.buttonsLeft", "Window buttons on left", "", [false, true]],
  ["pebble.centerTabs", "Centre tab titles", "", [false, true]],
  ["pebble.centerUrl", "Centre the address", "When you're not typing", [false, true]],
  ["pebble.showStar", "Always show bookmark star", "", [false, true]],
  ["pebble.hideTabsIfOne", "Hide tabs when only one", "", [false, true]],
  ["pebble.hide.navButtons", "Hide back / forward / reload", "Use Alt+arrows instead", [false, true]],
  ["pebble.hide.disabledNav", "Hide greyed-out back / forward", "", [false, true]],
  ["pebble.hide.closeButtons", "Hide tab close buttons", "Middle-click or Ctrl+W", [false, true]],
  ["pebble.hide.newTab", "Hide new tab button", "Ctrl+T still works", [false, true]],
  ["pebble.hide.extensions", "Hide extensions button", "", [false, true]],
  ["pebble.hide.account", "Hide account button", "", [false, true]],
  ["pebble.hide.sidebarButton", "Hide sidebar button", "", [false, true]],
  ["pebble.hide.tabsList", "Hide tab list button", "", [false, true]]
];

let state;
let side = "light";
let saveTimer;

const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const isHex = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

function working() { return state.draft || pebbleGetPreset(state, state.current); }

function status(msg) { $("status").textContent = msg; setTimeout(() => { if ($("status").textContent === msg) $("status").textContent = ""; }, 3000); }

// Small helper to build elements without innerHTML.
function el(tag, cls, style = {}, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  Object.assign(e.style, style);
  if (text) e.textContent = text;
  return e;
}

function drawMock(box, p) {
  box.style.background = p.bg;
  box.style.color = p.fg;
  box.style.setProperty("--a", p.accent);
  const tabs = el("div", "tabs");
  const t1 = el("div", "tab", { background: p.raised, boxShadow: "0 1px 2px rgba(0,0,0,.15)", fontWeight: "600" });
  t1.append(el("i", "", { background: "#c0784a" }), "Shoot notes");
  const t2 = el("div", "tab");
  t2.append(el("i", "", { background: "#3a7bd5" }), "Rugby 7s picks");
  const lights = el("div", "lights");
  for (const c of ["#ff5f57", "#febc2e", "#28c840"]) lights.append(el("i", "", { background: c }));
  tabs.append(t1, t2, lights);
  const bar = el("div", "bar");
  for (let i = 0; i < 3; i++) bar.append(el("span", "btn", { background: p.fg }));
  bar.append(el("div", "url focus", { background: p.raised }, "horse photography tips"));
  const page = el("div", "page", { background: "#f6f5f2", color: "#222" });
  page.append(el("h4", "", {}, "Saturday shoot notes"),
    el("span", "", { background: "#ddd" }), el("span", "", { background: "#b8c4a8" }), el("span", "", { background: p.accent }));
  box.replaceChildren(tabs, bar, page);
}

function renderPresets() {
  const box = $("presets");
  box.replaceChildren();
  const all = [
    ...Object.entries(PEBBLE_PRESETS),
    ...Object.entries(state.custom).map(([n, p]) => ["custom:" + n, p])
  ];
  for (const [key, p] of all) {
    box.append(pebbleSwatch(p, !state.draft && state.current === key, async () => {
      await browser.storage.local.set({ current: key, draft: null, enabled: true });
    }));
  }
}

function renderEditor() {
  const p = working()[side];
  const box = $("colours");
  box.replaceChildren();
  for (const [key, label, hint] of COLOUR_FIELDS) {
    const l = document.createElement("label");
    const input = document.createElement("input");
    input.type = "color"; input.value = p[key];
    input.addEventListener("input", () => editColour(key, input.value));
    const txt = el("span");
    txt.append(el("span", "", {}, label), el("small", "", {}, hint ? `${p[key]} · ${hint}` : p[key]));
    l.append(input, txt);
    box.append(l);
  }
  for (const b of document.querySelectorAll("#side button")) b.setAttribute("aria-pressed", String(b.dataset.side === side));
  const cur = working();
  $("saveName").placeholder = state.draft ? "Name your theme" : `Editing "${cur.name}" (save as a new name)`;
  $("discard").disabled = !state.draft;
  $("del").hidden = !(state.current.startsWith("custom:") && !state.draft);
}

function render() {
  $("enabled").setAttribute("aria-checked", String(state.enabled));
  for (const b of document.querySelectorAll("#mode button")) b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode));
  const w = working();
  document.documentElement.style.setProperty("--accent", w.light.accent);
  drawMock($("mockLight"), w.light);
  drawMock($("mockDark"), w.dark);
  renderPresets();
  renderEditor();
}

function storeDraft(draft) {
  state.draft = draft;
  render();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => browser.storage.local.set({ draft, enabled: true }), 60);
}

function editColour(key, value) {
  const d = clone(working());
  if (!state.draft) d.name = d.name + " (edited)";
  d[side][key] = value;
  storeDraft(d);
}

// Build the other mode from this one: keep the hue of the window colour and the accent.
function deriveOther() {
  const d = clone(working());
  const src = d[side];
  const toDark = side === "light";
  const base = toDark ? "#000000" : "#ffffff";
  const textBase = toDark ? "#f0f0f2" : "#202024";
  const out = {
    bg: pebbleMix(src.bg, base, toDark ? .86 : .82),
    raised: pebbleMix(src.bg, base, toDark ? .74 : .95),
    field: pebbleMix(src.bg, base, toDark ? .80 : .40),
    menu: pebbleMix(src.bg, base, toDark ? .77 : .95),
    fg: pebbleMix(src.fg, textBase, .85),
    accent: pebbleMix(src.accent, toDark ? "#ffffff" : "#000000", .22)
  };
  d[toDark ? "dark" : "light"] = out;
  if (!state.draft) d.name = d.name + " (edited)";
  storeDraft(d);
  status(`Made a ${toDark ? "dark" : "light"} version`);
}

async function saveTheme() {
  const name = $("saveName").value.trim();
  if (!name) { status("Give it a name first"); $("saveName").focus(); return; }
  const d = clone(working());
  d.name = name;
  state.custom[name] = d;
  await browser.storage.local.set({ custom: state.custom, current: "custom:" + name, draft: null });
  $("saveName").value = "";
  status("Saved");
}

async function deleteTheme() {
  if (!state.current.startsWith("custom:")) return;
  delete state.custom[state.current.slice(7)];
  await browser.storage.local.set({ custom: state.custom, current: "pebble", draft: null });
  status("Deleted");
}

function exportTheme() {
  const d = clone(working());
  const blob = new Blob([JSON.stringify({ pebbleTheme: 1, ...d }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (d.name || "pebble-theme").replace(/[^\w\- ]+/g, "").trim() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importTheme(file) {
  try {
    const data = JSON.parse(await file.text());
    const ok = ["light", "dark"].every(s => data[s] && COLOUR_FIELDS.every(([k]) => isHex(data[s][k])));
    if (!ok) throw new Error("bad");
    const name = String(data.name || file.name.replace(/\.json$/i, "")).slice(0, 30);
    const clean = { name, light: {}, dark: {} };
    for (const s of ["light", "dark"]) for (const [k] of COLOUR_FIELDS) clean[s][k] = data[s][k].toLowerCase();
    state.custom[name] = clean;
    await browser.storage.local.set({ custom: state.custom, current: "custom:" + name, draft: null });
    status(`Imported "${name}"`);
  } catch {
    status("That file isn't a Pebble theme");
  }
}

// ---------- about:config option builder ----------
let layout = null;
async function renderOptions() {
  if (!layout) layout = (await browser.storage.local.get("layout")).layout || {};
  const box = $("opts");
  box.replaceChildren();
  for (const [pref, title, desc, values] of LAYOUT_OPTIONS) {
    const wrap = document.createElement("label");
    wrap.className = "opt";
    const sel = document.createElement("select");
    for (const v of values) {
      const o = document.createElement("option");
      o.value = String(v);
      o.textContent = typeof v === "boolean" ? (v ? "On" : "Off") : v + (v === values[0] ? " (default)" : "");
      sel.append(o);
    }
    sel.value = String(pref in layout ? layout[pref] : values[0]);
    wrap.classList.toggle("changed", sel.value !== String(values[0]));
    sel.addEventListener("change", () => {
      const raw = typeof values[0] === "boolean" ? sel.value === "true" : sel.value;
      if (String(raw) === String(values[0])) delete layout[pref]; else layout[pref] = raw;
      browser.storage.local.set({ layout });
      renderOptions();
    });
    const t = document.createElement("span"); t.className = "t"; t.textContent = title;
    const d = document.createElement("span"); d.className = "d"; d.textContent = desc || pref;
    wrap.append(t, d, sel);
    box.append(wrap);
  }
  const ul = $("changes");
  ul.replaceChildren();
  const entries = Object.entries(layout);
  if (!entries.length) {
    const li = document.createElement("li");
    li.textContent = "Nothing changed yet, everything is on its default.";
    ul.append(li);
  }
  for (const [pref, v] of entries) {
    const li = document.createElement("li");
    const code = document.createElement("span");
    code.textContent = `${pref} = ${v}`;
    const btn = document.createElement("button");
    btn.textContent = "Copy name";
    btn.addEventListener("click", () => { navigator.clipboard.writeText(pref); btn.textContent = "Copied"; });
    li.append(code, btn);
    ul.append(li);
  }
}

async function copyUserJs() {
  const lines = Object.entries(layout).map(([k, v]) =>
    `user_pref("${k}", ${typeof v === "boolean" ? v : JSON.stringify(v)});`);
  await navigator.clipboard.writeText(lines.join("\n") || "// no changes");
  $("copyJs").textContent = "Copied";
  setTimeout(() => ($("copyJs").textContent = "Copy for my-settings.js"), 1500);
}

// ---------- wiring ----------
$("enabled").addEventListener("click", () => browser.storage.local.set({ enabled: !state.enabled }));
for (const b of document.querySelectorAll("#mode button"))
  b.addEventListener("click", () => browser.storage.local.set({ mode: b.dataset.mode }));
for (const b of document.querySelectorAll("#side button"))
  b.addEventListener("click", () => { side = b.dataset.side; renderEditor(); });
$("derive").addEventListener("click", deriveOther);
$("swapAccent").addEventListener("click", () => {
  const d = clone(working());
  d[side === "light" ? "dark" : "light"].accent = d[side].accent;
  if (!state.draft) d.name = d.name + " (edited)";
  storeDraft(d);
});
$("save").addEventListener("click", saveTheme);
$("saveName").addEventListener("keydown", e => { if (e.key === "Enter") saveTheme(); });
$("discard").addEventListener("click", () => browser.storage.local.set({ draft: null }));
$("del").addEventListener("click", deleteTheme);
$("export").addEventListener("click", exportTheme);
$("import").addEventListener("change", e => { if (e.target.files[0]) importTheme(e.target.files[0]); e.target.value = ""; });
$("copyJs").addEventListener("click", copyUserJs);

browser.storage.onChanged.addListener(async (changes) => {
  if (Object.keys(changes).every(k => k === "layout")) return;
  if (changes.draft && saveTimer && Object.keys(changes).length <= 2) {
    // our own live edit, already rendered
    state = await pebbleLoad();
    return;
  }
  state = await pebbleLoad();
  render();
});

(async () => { state = await pebbleLoad(); render(); renderOptions(); })();
