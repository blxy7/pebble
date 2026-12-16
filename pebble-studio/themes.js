// Shared by the background script, popup and studio page.
// A "palette" is 6 colours. Each preset has a light and a dark palette.

const PEBBLE_PRESETS = {
  pebble:   { name: "Pebble",
    light: { bg: "#ebebed", raised: "#ffffff", fg: "#2e2e33", field: "#dcdce0", menu: "#ffffff", accent: "#3584e4" },
    dark:  { bg: "#1e1e21", raised: "#2e2e33", fg: "#e8e8ea", field: "#2a2a2e", menu: "#2a2a2e", accent: "#78aeed" } },
  graphite: { name: "Graphite",
    light: { bg: "#e2e2e2", raised: "#f7f7f7", fg: "#1f1f1f", field: "#d3d3d3", menu: "#f7f7f7", accent: "#5e5e5e" },
    dark:  { bg: "#161616", raised: "#262626", fg: "#ededed", field: "#222222", menu: "#1f1f1f", accent: "#a8a8a8" } },
  sand:     { name: "Sand",
    light: { bg: "#eee8df", raised: "#fbf8f3", fg: "#3b3128", field: "#e2d9cc", menu: "#fbf8f3", accent: "#c26a2e" },
    dark:  { bg: "#221e19", raised: "#332c25", fg: "#efe5d8", field: "#2c2620", menu: "#2a241e", accent: "#e09a5f" } },
  forest:   { name: "Forest",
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
  midnight: { name: "Midnight (OLED)",
    light: { bg: "#e4e4e4", raised: "#ffffff", fg: "#111111", field: "#d6d6d6", menu: "#ffffff", accent: "#2563eb" },
    dark:  { bg: "#000000", raised: "#151515", fg: "#f2f2f2", field: "#111111", menu: "#0d0d0d", accent: "#5b8cff" } },
  mint:     { name: "Mint",
    light: { bg: "#e2f0ec", raised: "#f6fcfa", fg: "#1d3530", field: "#d0e4de", menu: "#f6fcfa", accent: "#16a085" },
    dark:  { bg: "#121e1b", raised: "#1e2f2b", fg: "#d8efe8", field: "#192724", menu: "#172521", accent: "#4fd1b0" } },
  sunset:   { name: "Sunset",
    light: { bg: "#f4e9e1", raised: "#fffaf6", fg: "#3e2a22", field: "#ead9cd", menu: "#fffaf6", accent: "#e8553a" },
    dark:  { bg: "#1f1613", raised: "#30221d", fg: "#f4e1d8", field: "#291d19", menu: "#271c18", accent: "#ff8a65" } }
};

const PEBBLE_DEFAULTS = {
  enabled: true,
  mode: "auto",          // auto | light | dark
  current: "pebble",     // preset key or "custom:<name>"
  custom: {},            // name -> { name, light, dark }
  draft: null            // unsaved edits from the studio
};

function pebbleMix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const ch = (x, s) => (x >> s) & 255;
  const m = s => Math.round(ch(a, s) * (1 - t) + ch(b, s) * t);
  return "#" + ((1 << 24) + (m(16) << 16) + (m(8) << 8) + m(0)).toString(16).slice(1);
}

function pebbleIsDark(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

// Turn a 6-colour palette into a Firefox theme object.
function pebbleToTheme(p) {
  const dark = pebbleIsDark(p.bg);
  const hover = pebbleMix(p.bg, p.fg, 0.08);
  const active = pebbleMix(p.bg, p.fg, 0.14);
  return {
    colors: {
      frame: p.bg,
      frame_inactive: pebbleMix(p.bg, dark ? "#000000" : "#ffffff", 0.25),
      tab_background_text: p.fg,
      tab_selected: p.raised,
      tab_text: p.fg,
      tab_line: p.accent,
      tab_loading: p.accent,
      toolbar: p.bg,
      toolbar_text: p.fg,
      toolbar_top_separator: p.bg,
      toolbar_bottom_separator: p.bg,
      toolbar_vertical_separator: hover,
      toolbar_field: p.field,
      toolbar_field_text: p.fg,
      toolbar_field_border: p.field,
      toolbar_field_focus: p.raised,
      toolbar_field_text_focus: p.fg,
      toolbar_field_border_focus: p.accent,
      toolbar_field_highlight: p.accent,
      toolbar_field_highlight_text: "#ffffff",
      button_background_hover: hover,
      button_background_active: active,
      icons: p.fg,
      icons_attention: p.accent,
      popup: p.menu,
      popup_text: p.fg,
      popup_border: pebbleMix(p.menu, p.fg, 0.12),
      popup_highlight: p.accent,
      popup_highlight_text: "#ffffff",
      sidebar: p.bg,
      sidebar_text: p.fg,
      sidebar_border: p.bg,
      sidebar_highlight: p.accent,
      sidebar_highlight_text: "#ffffff",
      ntp_background: p.raised,
      ntp_card_background: p.menu,
      ntp_text: p.fg
    },
    properties: {
      color_scheme: "system",
      content_color_scheme: "system"
    }
  };
}

function pebbleGetPreset(state, key) {
  if (key && key.startsWith("custom:")) return state.custom[key.slice(7)] || PEBBLE_PRESETS.pebble;
  return PEBBLE_PRESETS[key] || PEBBLE_PRESETS.pebble;
}

async function pebbleLoad() {
  const s = await browser.storage.local.get(PEBBLE_DEFAULTS);
  return { ...PEBBLE_DEFAULTS, ...s };
}
