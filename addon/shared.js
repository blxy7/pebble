// Pebble: settings model, themes, and turning settings into a Firefox theme.

const THEMES = {
  pebble:   { name: "Pebble",
    light: { bg: "#ebebed", raised: "#ffffff", fg: "#2e2e33", field: "#dcdce0", menu: "#ffffff", accent: "#3584e4" },
    dark:  { bg: "#1e1e21", raised: "#2e2e33", fg: "#e8e8ea", field: "#2a2a2e", menu: "#2a2a2e", accent: "#78aeed" } },
  graphite: { name: "Graphite",
    light: { bg: "#e2e2e2", raised: "#f7f7f7", fg: "#1f1f1f", field: "#d3d3d3", menu: "#f7f7f7", accent: "#5e5e5e" },
    dark:  { bg: "#161616", raised: "#262626", fg: "#ededed", field: "#222222", menu: "#1f1f1f", accent: "#a8a8a8" } },
  sand:     { name: "Sand",
    light: { bg: "#eee8df", raised: "#fbf8f3", fg: "#3b3128", field: "#e2d9cc", menu: "#fbf8f3", accent: "#c26a2e" },
    dark:  { bg: "#221e19", raised: "#332c25", fg: "#efe5d8", field: "#2c2620", menu: "#2a241e", accent: "#e09a5f" } },
  sage:     { name: "Sage",
    light: { bg: "#e4ebe4", raised: "#f6faf6", fg: "#22332a", field: "#d5dfd6", menu: "#f6faf6", accent: "#3a8a4f" },
    dark:  { bg: "#151d18", raised: "#223028", fg: "#dce9e0", field: "#1d2821", menu: "#1b251f", accent: "#6cc488" } },
  ocean:    { name: "Ocean",
    light: { bg: "#e3ebf3", raised: "#f7fafd", fg: "#1f2f40", field: "#d2dde9", menu: "#f7fafd", accent: "#1c71d8" },
    dark:  { bg: "#111a24", raised: "#1d2a38", fg: "#dbe6f2", field: "#18232f", menu: "#16212c", accent: "#62a0ea" } },
  rose:     { name: "Rose",
    light: { bg: "#f1e6ea", raised: "#fdf7f9", fg: "#3d2a31", field: "#e6d6dc", menu: "#fdf7f9", accent: "#c64f7f" },
    dark:  { bg: "#221a1d", raised: "#33272c", fg: "#f2e2e8", field: "#2b2125", menu: "#2a2024", accent: "#ee8fb5" } },
  lavender: { name: "Lavender",
    light: { bg: "#eae7f3", raised: "#faf9fe", fg: "#2f2a40", field: "#dcd8ea", menu: "#faf9fe", accent: "#7a5cc8" },
    dark:  { bg: "#1b1924", raised: "#2a2737", fg: "#e7e3f5", field: "#23202e", menu: "#221f2d", accent: "#b39cf2" } },
  midnight: { name: "Midnight",
    light: { bg: "#e4e4e4", raised: "#ffffff", fg: "#111111", field: "#d6d6d6", menu: "#ffffff", accent: "#2563eb" },
    dark:  { bg: "#000000", raised: "#151515", fg: "#f2f2f2", field: "#111111", menu: "#0d0d0d", accent: "#5b8cff" } }
};

const ACCENTS = [
  ["Theme", null], ["Blue", "#3584e4"], ["Teal", "#2190a4"], ["Green", "#3a944a"], ["Yellow", "#c88800"],
  ["Orange", "#e66100"], ["Red", "#e01b24"], ["Pink", "#d56199"], ["Purple", "#9141ac"], ["Slate", "#6f8396"]
];

// Switches, in the bit order userChrome.css reads them (f0, f1, ...). Don't reorder.
const FLAGS = ["buttonsLeft", "centerTabs", "centerUrl", "fillTabs", "hideOneTab", "showStar",
  "hideDisabledNav", "hideNav", "hideClose", "hideNewTab", "hideExtensions", "hideAccount",
  "hideSidebar", "hideTabsList"];

// The userChrome.css generation this add-on needs. chrome/userContent.css reports
// the installed one on the add-on's pages.
const THEME_NEEDED = 2;
const UPDATE_COMMAND = "bash ~/Library/Application\\ Support/Pebble/pebble-auto.sh";

const DEFAULTS = {
  mode: "auto", theme: "pebble", accent: null,
  custom: { light: { ...THEMES.pebble.light }, dark: { ...THEMES.pebble.dark } },
  layout: 0, tabs: 0, corners: 0, density: 0, gap: 0, shadows: 0, buttons: 0, font: 0,
  flags: {}, customEdited: false
};

const ENUM_MAX = { layout: 3, tabs: 3, corners: 4, density: 2, gap: 3, shadows: 2, buttons: 2, font: 3 };
const HEX = /^#[0-9a-f]{6}$/i;

// Accepts anything (old storage, an imported file) and returns valid settings.
function cleanSettings(raw) {
  const s = structuredClone(DEFAULTS);
  if (!raw || typeof raw !== "object") return s;
  if (["light", "auto", "dark"].includes(raw.mode)) s.mode = raw.mode;
  if (THEMES[raw.theme] || raw.theme === "custom") s.theme = raw.theme;
  if (raw.accent === null || HEX.test(raw.accent)) s.accent = raw.accent;
  for (const [k, max] of Object.entries(ENUM_MAX)) {
    if (Number.isInteger(raw[k]) && raw[k] >= 0 && raw[k] <= max) s[k] = raw[k];
  }
  for (const f of FLAGS) if (raw.flags && raw.flags[f] === true) s.flags[f] = true;
  for (const side of ["light", "dark"]) {
    for (const key of Object.keys(s.custom[side])) {
      const v = raw.custom && raw.custom[side] && raw.custom[side][key];
      if (HEX.test(v)) s.custom[side][key] = v.toLowerCase();
    }
  }
  s.customEdited = raw.customEdited === true;
  return s;
}

async function loadSettings() {
  const { pebble } = await browser.storage.sync.get("pebble");
  return cleanSettings(pebble);
}

function saveSettings(s) {
  return browser.storage.sync.set({ pebble: s });
}

function mix(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const c = s => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return "#" + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1);
}

function isDark(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 128;
}

function paletteFor(s, dark) {
  const base = s.theme === "custom" ? s.custom : (THEMES[s.theme] || THEMES.pebble);
  const p = { ...base[dark ? "dark" : "light"] };
  if (s.accent) p.accent = dark ? mix(s.accent, "#ffffff", 0.18) : s.accent;
  return p;
}

// Settings that aren't colours ride along in two theme colours that Firefox
// never shows. userChrome.css unpacks them again (see the notes at its top).
function settingsColours(s) {
  let bits = 0;
  FLAGS.forEach((f, i) => { if (s.flags[f]) bits |= 1 << i; });
  const rgb = (r, g, b) => `rgb(${r}, ${g}, ${b})`;
  return {
    tab_background_separator: rgb(64 + s.layout + 4 * s.font, s.tabs + 4 * s.density,
      s.corners + 8 * s.gap + 32 * s.shadows),
    sidebar_border: rgb(s.buttons, bits & 255, (bits >> 8) & 255)
  };
}

function buildTheme(s, dark) {
  const p = paletteFor(s, dark);
  const hover = mix(p.bg, p.fg, 0.08), active = mix(p.bg, p.fg, 0.14);
  return {
    colors: {
      frame: p.bg, frame_inactive: mix(p.bg, isDark(p.bg) ? "#000000" : "#ffffff", 0.25),
      tab_background_text: p.fg, tab_selected: p.raised, tab_text: p.fg,
      tab_line: p.accent, tab_loading: p.accent,
      toolbar: p.bg, toolbar_text: p.fg,
      toolbar_top_separator: p.bg, toolbar_bottom_separator: p.bg, toolbar_vertical_separator: hover,
      toolbar_field: p.field, toolbar_field_text: p.fg, toolbar_field_border: p.field,
      toolbar_field_focus: p.raised, toolbar_field_text_focus: p.fg, toolbar_field_border_focus: p.accent,
      toolbar_field_highlight: p.accent, toolbar_field_highlight_text: "#ffffff",
      button_background_hover: hover, button_background_active: active,
      icons: p.fg, icons_attention: p.accent,
      popup: p.menu, popup_text: p.fg, popup_border: mix(p.menu, p.fg, 0.12),
      popup_highlight: p.accent, popup_highlight_text: "#ffffff",
      sidebar: p.bg, sidebar_text: p.fg, sidebar_highlight: p.accent, sidebar_highlight_text: "#ffffff",
      ntp_background: p.raised, ntp_card_background: p.menu, ntp_text: p.fg,
      ...settingsColours(s)
    },
    properties: {
      color_scheme: s.mode === "auto" ? "system" : s.mode,
      content_color_scheme: s.mode === "auto" ? "system" : s.mode
    }
  };
}
