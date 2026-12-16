// Draws a little two-half (light | dark) preview tile for a preset.
function pebbleSwatch(preset, pressed, onClick) {
  const b = document.createElement("button");
  b.className = "preset";
  b.setAttribute("aria-pressed", pressed ? "true" : "false");
  const sw = document.createElement("span");
  sw.className = "sw";
  for (const p of [preset.light, preset.dark]) {
    const half = document.createElement("span");
    half.style.background = p.bg;
    const bar = document.createElement("b");
    bar.style.background = p.raised;
    const dot = document.createElement("i");
    dot.style.background = p.accent;
    half.append(bar, dot);
    sw.append(half);
  }
  const nm = document.createElement("span");
  nm.className = "nm";
  nm.textContent = preset.name;
  b.append(sw, nm);
  b.title = preset.name;
  b.addEventListener("click", onClick);
  return b;
}
