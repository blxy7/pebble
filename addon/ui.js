// Small helpers shared by the settings page and the popup.

const OPTIONS = {
  mode:    [["Light", "light"], ["Dark", "dark"], ["Auto", "auto"]],
  layout:  [["Standard", 0], ["Tabs below", 2], ["One row", 1], ["Auto-hide", 3]],
  tabs:    [["Pill", 0], ["Underline", 1], ["Connected", 2], ["Segmented", 3]],
  corners: [["Square", 1], ["Small", 2], ["Medium", 0], ["Large", 3]],
  density: [["Compact", 1], ["Normal", 0], ["Roomy", 2]],
  buttons: [["macOS", 0], ["GNOME", 1], ["System", 2]]
};

const FLAG_LABELS = {
  closeOnHover: "Show close buttons only on hover",
  centerTabs: "Centre tab titles",
  fillTabs: "Stretch tabs to fill the bar",
  centerUrl: "Centre the address",
  hideDisabledNav: "Hide back and forward when there's nowhere to go",
  flushPage: "Page fills the window edge to edge",
  containerTint: "Colour whole tabs by container"
};

function el(tag, props = {}, kids = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "style") Object.assign(n.style, v);
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k in n && k !== "role") n[k] = v;
    else n.setAttribute(k, v);
  }
  for (const k of [].concat(kids)) if (k != null) n.append(k);
  return n;
}

const systemDark = () => matchMedia("(prefers-color-scheme: dark)").matches;
const effectiveDark = s => s.mode === "dark" || (s.mode === "auto" && systemDark());

function segment(box, options, value, onPick) {
  box.setAttribute("role", "radiogroup");
  box.replaceChildren(...options.map(([label, v]) => el("button", {
    type: "button", role: "radio", textContent: label,
    "aria-checked": String(v === value),
    onclick: () => onPick(v)
  })));
}

function switchRow(label, on, onToggle) {
  const sw = el("button", { type: "button", role: "switch", className: "switch",
    "aria-checked": String(!!on), "aria-label": label });
  return el("div", { className: "row", onclick: () => onToggle(!on) },
    [el("span", { className: "label", textContent: label }), sw]);
}

// A tiny picture of a browser window in a palette.
function miniWindow(p) {
  const d = (cls, bg) => el("i", { className: cls, style: { background: bg } });
  return el("span", { className: "mini", style: { background: p.bg } }, [
    el("i", { className: "mini-tabs" }, [d("mini-tab", p.raised), d("mini-tab off", mix(p.bg, p.fg, .1))]),
    d("mini-url", p.field),
    el("i", { className: "mini-page", style: { background: p.raised } }, d("mini-acc", p.accent))
  ]);
}

// A row of picture choices with a label under each (like macOS Appearance).
function pictureChoice(box, items, value, onPick) {
  box.setAttribute("role", "radiogroup");
  box.replaceChildren(...items.map(([label, v, picture]) => el("button", {
    type: "button", role: "radio", className: "pick", "aria-checked": String(v === value),
    onclick: () => onPick(v)
  }, [el("span", { className: "frame" }, picture), el("span", { className: "name", textContent: label })])));
}

function paletteOf(s, key, dark) {
  const base = key === "custom" ? s.custom : THEMES[key];
  return { ...base[dark ? "dark" : "light"] };
}

function renderModes(box, s, onPick) {
  const light = miniWindow(paletteFor({ ...s, mode: "light" }, false));
  const dark = miniWindow(paletteFor({ ...s, mode: "dark" }, true));
  const auto = el("span", { className: "split" }, [
    miniWindow(paletteFor(s, false)), miniWindow(paletteFor(s, true))]);
  pictureChoice(box, [["Light", "light", light], ["Dark", "dark", dark], ["Auto", "auto", auto]], s.mode, onPick);
}

function renderThemes(box, s, onPick) {
  const dark = effectiveDark(s);
  const keys = [...Object.keys(THEMES), "custom"];
  pictureChoice(box, keys.map(k => [k === "custom" ? "Custom" : THEMES[k].name, k,
    miniWindow(paletteOf(s, k, dark))]), s.theme, onPick);
}

// Drawings of each tab style and toolbar layout, in the page's own colours.
function tabPicture(v) {
  const tabs = el("i", { className: "tb" }, [el("i"), el("i", { className: "on" }), el("i")]);
  return el("span", { className: "sketch tabs-" + v }, [tabs, el("i", { className: "nb" }, el("i")), el("i", { className: "pg" })]);
}
function layoutPicture(v) {
  const tabs = el("i", { className: "tb" }, [el("i"), el("i", { className: "on" }), el("i")]);
  return el("span", { className: "sketch layout-" + v }, [tabs, el("i", { className: "nb" }, el("i")), el("i", { className: "pg" })]);
}

function renderAccents(box, s, onPick) {
  box.setAttribute("role", "radiogroup");
  const dots = ACCENTS.map(([name, hex]) => el("button", {
    type: "button", role: "radio", title: name === "Theme" ? "Theme colour" : name,
    "aria-label": name, className: hex ? "dot" : "dot theme-dot",
    style: { background: hex || paletteFor({ ...s, accent: null }, effectiveDark(s)).accent },
    "aria-checked": String(s.accent === hex),
    onclick: () => onPick(hex)
  }));
  const current = ACCENTS.find(([, hex]) => hex === s.accent);
  box.replaceChildren(el("span", { className: "dots" }, dots),
    el("span", { className: "caption", textContent: current ? (current[0] === "Theme" ? "Theme colour" : current[0]) : "" }));
}

// The page's own accent follows whatever the browser is using.
function pageAccent(s) {
  document.documentElement.style.setProperty("--accent", paletteFor(s, effectiveDark(s)).accent);
}

// Which userChrome.css is installed? userContent.css marks the add-on's pages.
function themeVersionName() {
  const probe = el("div", { id: "pebble-theme-check", hidden: true });
  document.body.append(probe);
  const v = getComputedStyle(probe).getPropertyValue("--pebble-version").replace(/["\s]/g, "");
  probe.remove();
  return v;
}

function themeVersion() {
  const probe = el("div", { id: "pebble-theme-check", hidden: true });
  document.body.append(probe);
  const v = parseInt(getComputedStyle(probe).getPropertyValue("--pebble-theme"), 10) || 0;
  probe.remove();
  return v;
}

const WARN_ICON = '<svg viewBox="0 0 16 16" width="16" height="16"><path fill="#f5b400" d="M8 1.5 15 14H1z"/><path fill="#000" d="M7.3 6h1.4l-.2 4.3h-1zM8 11.2a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z"/></svg>';

function themeWarning(short) {
  const v = themeVersion();
  let text, cmd = false;
  if (v > THEME_NEEDED) text = "This add-on is older than your Pebble theme. Open about:addons, click the gear, then Check for Updates.";
  else if (v === THEME_NEEDED) return null;
  else if (short) text = "The Pebble theme on this Mac is missing or out of date, so layout settings won't do anything yet.";
  else { text = "The Pebble theme on this Mac is missing or out of date, so these settings won't do anything yet. Quit Firefox, run this in Terminal, then open Firefox again."; cmd = true; }
  const icon = el("span", { className: "warn-icon" }); icon.innerHTML = WARN_ICON; // static markup, no input
  const kids = [el("p", { textContent: text })];
  if (cmd) {
    const copy = el("button", { type: "button", className: "push", textContent: "Copy",
      onclick: () => navigator.clipboard.writeText(UPDATE_COMMAND).then(() => (copy.textContent = "Copied")) });
    kids.push(el("div", { className: "cmd" }, [el("code", { textContent: UPDATE_COMMAND }), copy]));
  }
  return el("div", { className: "warning" }, [icon, el("div", {}, kids)]);
}
