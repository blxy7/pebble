// Small helpers shared by the settings page and the popup.

const OPTIONS = {
  mode:    [["Light", "light"], ["Auto", "auto"], ["Dark", "dark"]],
  layout:  [["Standard", 0], ["One row", 1], ["Tabs below", 2], ["Auto-hide", 3]],
  tabs:    [["Pill", 0], ["Underline", 1], ["Flat", 2], ["Boxed", 3]],
  corners: [["None", 1], ["Small", 2], ["Medium", 0], ["Large", 3], ["Round", 4]],
  density: [["Compact", 1], ["Normal", 0], ["Roomy", 2]],
  gap:     [["None", 1], ["Small", 2], ["Normal", 0], ["Large", 3]],
  shadows: [["None", 1], ["Soft", 0], ["Strong", 2]],
  buttons: [["macOS", 0], ["GNOME", 1], ["System", 2]]
};

const FLAG_LABELS = {
  buttonsLeft: "Window buttons on the left",
  centerTabs: "Centre tab titles",
  fillTabs: "Stretch tabs to fill the bar",
  hideOneTab: "Hide the tab bar when there's one tab",
  hideClose: "Hide close buttons on tabs",
  hideNewTab: "Hide the new tab button",
  centerUrl: "Centre the address",
  showStar: "Always show the bookmark star",
  hideDisabledNav: "Hide back and forward when greyed out",
  hideNav: "Hide back, forward and reload",
  hideExtensions: "Hide the extensions button",
  hideAccount: "Hide the account button",
  hideSidebar: "Hide the sidebar button",
  hideTabsList: "Hide the tab list button"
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
  const row = el("div", { className: "row", onclick: () => onToggle(!on) },
    [el("span", { className: "label", textContent: label }), sw]);
  return row;
}

function themeChip(name, light, dark, selected, onPick) {
  const half = p => el("span", { style: { background: p.bg } },
    el("i", { style: { background: p.accent } }));
  return el("button", { type: "button", role: "radio", className: "theme",
    "aria-checked": String(selected), title: name, onclick: onPick },
    [el("span", { className: "chip" }, [half(light), half(dark)]), el("span", { textContent: name })]);
}

function renderThemes(box, s, onPick) {
  box.setAttribute("role", "radiogroup");
  const chips = Object.entries(THEMES).map(([key, t]) =>
    themeChip(t.name, t.light, t.dark, s.theme === key, () => onPick(key)));
  chips.push(themeChip("Custom", s.custom.light, s.custom.dark, s.theme === "custom", () => onPick("custom")));
  box.replaceChildren(...chips);
}

function renderAccents(box, s, onPick) {
  box.setAttribute("role", "radiogroup");
  box.replaceChildren(...ACCENTS.map(([name, hex]) => el("button", {
    type: "button", role: "radio", title: hex ? name : "Use the theme's colour",
    "aria-label": name, className: hex ? "dot" : "dot theme-dot",
    style: { background: hex || "", color: hex || "var(--dim)" },
    "aria-checked": String(s.accent === hex),
    onclick: () => onPick(hex)
  })));
}

// The page's own accent follows whatever the browser is using.
function pageAccent(s) {
  const dark = s.mode === "dark" || (s.mode === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.style.setProperty("--accent", paletteFor(s, dark).accent);
}

// Is the matching userChrome.css installed? userContent.css marks this page if so.
function themeInstalled() {
  const probe = el("div", { id: "pebble-theme-check", hidden: true });
  document.body.append(probe);
  const v = parseInt(getComputedStyle(probe).getPropertyValue("--pebble-theme"), 10) || 0;
  probe.remove();
  return v >= THEME_NEEDED;
}

function themeWarning(short) {
  if (themeInstalled()) return null;
  const copy = el("button", { type: "button", className: "link", textContent: "Copy",
    onclick: () => navigator.clipboard.writeText(UPDATE_COMMAND).then(() => (copy.textContent = "Copied")) });
  return el("div", { className: "warning" }, short
    ? [el("p", { textContent: "The Pebble theme on this computer is missing or out of date, so layout settings won't do anything yet." })]
    : [el("p", { textContent: "The Pebble theme on this computer is missing or out of date, so these settings won't do anything yet. Quit Firefox, paste this into Terminal, then open Firefox again:" }),
       el("div", { className: "cmd" }, [el("code", { textContent: UPDATE_COMMAND }), copy])]);
}
