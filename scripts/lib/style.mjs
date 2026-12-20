// Shared look for the profile cards: the fonts and dark palette of ealperzkn.dev.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadFont } from "./text.mjs";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "fonts");

// Static instances of the site's variable fonts (see fonts/OFL-*.txt):
//   display  Anybody 850, wdth 116  — hero "hard" line
//   soft     Anybody 300, wdth 100  — hero "soft" line
//   name     Anybody 800, wdth 115  — project names
//   mono     Martian Mono 400       — body and labels
//   thin     Martian Mono 250       — big numbers and the clock
export function loadFonts() {
  const f = (n) => loadFont(path.join(dir, n));
  return {
    display: f("anybody-850-116.ttf"),
    soft: f("anybody-300-100.ttf"),
    name: f("anybody-800-115.ttf"),
    mono: f("martian-400.ttf"),
    thin: f("martian-250.ttf"),
  };
}

// ealperzkn.dev dark theme tokens (app/globals.css)
export const C = {
  bg: "#0b0b0b",
  line: "#2c2c2a",
  ink: "#f1efe8",
  soft: "#b1afaa", // ink at 72% on bg, like .hero-title .soft
  dim: "#b4b2a9",
  muted: "#888780",
  faint: "#6d6b67",
  acc: "#9d8cf0",
  signal: "#1d9e75",
};

// Card shell: rounded frame, optional faint grid, optional corner ticks.
export function frame(W, H, { grid = false, ticks = false, r = 24 } = {}) {
  const tick = (x, y, dx, dy) => `<path d="M${x} ${y + 18 * dy}V${y}H${x + 18 * dx}" fill="none" stroke="#3a3a38" stroke-width="2"/>`;
  return {
    open: `<defs><clipPath id="card"><rect width="${W}" height="${H}" rx="${r}"/></clipPath>${
      grid ? `<pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#ffffff" stroke-opacity=".03" stroke-width="2"/></pattern>` : ""
    }</defs>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${C.bg}"/>${grid ? `<rect width="${W}" height="${H}" fill="url(#grid)"/>` : ""}`,
    close: `</g>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="${r - 1}" fill="none" stroke="${C.line}" stroke-width="2"/>${
      ticks ? tick(40, 40, 1, 1) + tick(W - 40, 40, -1, 1) + tick(40, H - 40, 1, -1) + tick(W - 40, H - 40, -1, -1) : ""
    }`,
  };
}

// Entrance animations. End states are the defaults (fill-mode `both`), so viewers
// that skip animation still show everything; reduced motion turns them off.
export const MOTION = `
  .up{animation:up .9s cubic-bezier(.2,.7,.2,1) both}
  .fade{animation:fade .8s ease both}
  .pop{transform-box:fill-box;transform-origin:center;animation:pop .45s cubic-bezier(.3,1.6,.5,1) both}
  .live{transform-box:fill-box;transform-origin:center;animation:live 1.8s ease-in-out infinite}
  .bar{transform-box:fill-box;transform-origin:50% 100%;animation:grow .7s cubic-bezier(.2,.7,.2,1) both}
  @keyframes up{from{opacity:0;transform:translateY(14px)}}
  @keyframes fade{from{opacity:0}}
  @keyframes pop{from{opacity:0;transform:scale(0)}}
  @keyframes grow{from{transform:scaleY(0)}}
  @keyframes live{0%,100%{opacity:1}50%{opacity:.25}}
  @media (prefers-reduced-motion:reduce){.up,.fade,.pop,.live,.bar{animation:none}}`;

// SMIL left-to-right wipe for a clip rect: starts hidden, opens after `delay`s.
// The rect's own width is the full width, so viewers without SMIL show the text.
export function wipe(id, x, y, w, h, delay, dur = 1.1) {
  const total = delay + dur;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"><animate attributeName="width" values="0;0;${w}" keyTimes="0;${(delay / total).toFixed(3)};1" dur="${total}s" fill="freeze" calcMode="spline" keySplines="0 0 1 1;0.65 0 0.35 1"/></rect></clipPath>`;
}

export const svgOpen = (W, H, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label.replace(/"/g, "&quot;")}">`;
