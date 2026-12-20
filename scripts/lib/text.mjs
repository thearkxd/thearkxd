// Text-to-path helpers. GitHub shows README images in a sandbox that will not load
// web fonts, so every piece of text in the generated SVGs is drawn as a path.
import fs from "node:fs";
import opentype from "opentype.js";

export function loadFont(file) {
  const buf = fs.readFileSync(file);
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

// Lay out a string: returns glyph positions and total width. `tracking` is in em.
export function measure(font, text, size, tracking = 0) {
  const glyphs = font.stringToGlyphs(text);
  const scale = size / font.unitsPerEm;
  const items = [];
  let x = 0;
  glyphs.forEach((g, i) => {
    items.push({ g, x });
    x += g.advanceWidth * scale;
    if (i < glyphs.length - 1) x += font.getKerningValue(g, glyphs[i + 1]) * scale + tracking * size;
  });
  return { items, width: x };
}

// Path data for `text` with its baseline at y. anchor: start | middle | end.
export function textPath(font, text, x, y, size, { tracking = 0, anchor = "start" } = {}) {
  const { items, width } = measure(font, text, size, tracking);
  const ox = anchor === "end" ? x - width : anchor === "middle" ? x - width / 2 : x;
  let d = "";
  for (const it of items) d += it.g.getPath(ox + it.x, y, size).toPathData(2);
  return { d, width, x: ox };
}

// Small letter-spaced mono label, set like the `.label` class on ealperzkn.dev
// (mixed case: Turkish has no safe `text-transform: uppercase`).
export function label(font, text, x, y, size, opts = {}) {
  return textPath(font, text, x, y, size, { tracking: 0.08, ...opts });
}

// Greedy word wrap; returns the lines.
export function wrap(font, text, size, maxWidth, tracking = 0) {
  const lines = [];
  let cur = "";
  for (const word of text.split(/\s+/)) {
    const next = cur ? cur + " " + word : word;
    if (cur && measure(font, next, size, tracking).width > maxWidth) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

// A north-east arrow drawn as strokes (the font subsets have no ↗ glyph).
export function arrowNE(x, y, s, color, w = 1.6) {
  return `<path d="M${x} ${y + s}L${x + s} ${y}M${x + s * 0.3} ${y}H${x + s}V${y + s * 0.7}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="square"/>`;
}
