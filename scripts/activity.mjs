// Draws the "activity" card for the profile README from live GitHub data.
// Runs once a day in .github/workflows/profile.yml.
//   node scripts/activity.mjs dist/activity.svg
// Env: GITHUB_TOKEN (required), PROFILE_LOGIN (defaults to the repo owner),
//      MOCK_DATA=path/to/user.json to render from a saved response instead of the API.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadFont, textPath, label } from "./lib/text.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || "dist/activity.svg";
const login = process.env.PROFILE_LOGIN || "thearkxd";
const TZ = "Europe/Istanbul";

const font = (f) => loadFont(path.join(here, "fonts", f));
const sans = font("space-grotesk-latin-400-normal.woff");
const sansMed = font("space-grotesk-latin-500-normal.woff");
const mono = font("jetbrains-mono-latin-400-normal.woff");

const C = { bg: "#101012", line: "#232327", text: "#F4F4F5", soft: "#D4D4D8", muted: "#8B8B93", faint: "#5c5c64", acc: "#8A4CFC" };

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
    repositories(first: 20, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes { name pushedAt stargazerCount isArchived primaryLanguage { name color } }
    }
  }
}`;

async function getData() {
  if (process.env.MOCK_DATA) return JSON.parse(fs.readFileSync(process.env.MOCK_DATA, "utf8"));
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors || !json.data?.user) throw new Error(`GitHub API: ${JSON.stringify(json.errors ?? json)}`);
  return json.data.user;
}

const fmt = (n) => n.toLocaleString("en-US");
const mon = (iso) => new Date(iso + (iso.length === 10 ? "T12:00:00Z" : "")).toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
const day = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "2-digit", timeZone: TZ }).toUpperCase();

function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

function star(cx, cy, r, fill) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    d += (i ? "L" : "M") + (cx + rr * Math.cos(a)).toFixed(2) + " " + (cy + rr * Math.sin(a)).toFixed(2);
  }
  return `<path d="${d}Z" fill="${fill}"/>`;
}

function render(user) {
  const cal = user.contributionsCollection.contributionCalendar;
  const days = cal.weeks.flatMap((w) => w.contributionDays);
  const last = days[days.length - 1].date;
  const thisMonth = days.filter((d) => d.date.slice(0, 7) === last.slice(0, 7)).reduce((s, d) => s + d.contributionCount, 0);
  const best = Math.max(0, ...days.map((d) => d.contributionCount));
  const active = days.filter((d) => d.contributionCount > 0).length;
  const weeks = cal.weeks.map((w) => ({ start: w.contributionDays[0].date, n: w.contributionDays.reduce((s, d) => s + d.contributionCount, 0) }));
  const repos = (user.repositories?.nodes ?? [])
    .filter((r) => !r.isArchived && r.name.toLowerCase() !== login.toLowerCase())
    .slice(0, 3);

  const W = 1200, H = 572, X0 = 40, X1 = W - 40;
  const parts = [];
  const P = (t, fill, cls = "") => parts.push(`<path${cls ? ` class="${cls}"` : ""} d="${t.d}" fill="${fill}"/>`);

  // header
  P(label(mono, "activity", X0, 64, 17), C.muted);
  const updated = new Date().toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
  P(label(mono, `updated ${updated} · daily`, X1, 64, 17, { anchor: "end" }), C.faint);
  parts.push(`<path d="M0 96H${W}" stroke="${C.line}" stroke-width="2"/>`);

  // left: totals
  P(textPath(sansMed, fmt(cal.totalContributions), X0 - 6, 236, 128, { tracking: -0.05 }), C.text, "up");
  P(label(mono, "contributions in the last year", X0, 276, 16), C.muted, "up");
  [["this month", thisMonth], ["best day", best], ["active days", active]].forEach(([k, v], i) => {
    const x = X0 + i * 176;
    P(textPath(sans, fmt(v), x, 350, 38, { tracking: -0.02 }), C.soft, "up2");
    P(label(mono, k, x, 380, 14), C.muted, "up2");
  });

  // right: recently updated public repos
  const RX = 640;
  parts.push(`<path d="M${RX - 40} 96V420" stroke="${C.line}" stroke-width="2"/>`);
  P(label(mono, "recently updated · open source", RX, 150, 15), C.muted);
  repos.forEach((r, i) => {
    const y = 202 + i * 78;
    // date on the right of the name line; the name shrinks if it would run into it
    const date = label(mono, day(r.pushedAt), X1, y - 4, 14, { anchor: "end" });
    P(date, C.faint, "up2");
    const room = date.x - 28 - RX;
    let size = 30, name = textPath(sans, r.name, RX, y, size, { tracking: -0.015 });
    if (name.width > room) {
      size = Math.max(18, (size * room) / name.width);
      name = textPath(sans, r.name, RX, y, size, { tracking: -0.015 });
    }
    P(name, C.text, "up2");
    // language and stars under the name
    let x = RX;
    const my = y + 28;
    if (r.primaryLanguage) {
      parts.push(`<circle class="up2" cx="${x + 5}" cy="${my - 5}" r="5" fill="${r.primaryLanguage.color || C.faint}"/>`);
      const l = label(mono, r.primaryLanguage.name, x + 18, my, 14);
      P(l, C.muted, "up2");
      x = l.x + l.width + 26;
    }
    if (r.stargazerCount > 0) {
      parts.push(`<g class="up2">${star(x + 7, my - 5, 7, C.muted)}</g>`);
      P(label(mono, String(r.stargazerCount), x + 20, my, 14), C.muted, "up2");
    }
    if (i < repos.length - 1) parts.push(`<path d="M${RX} ${y + 50}H${X1}" stroke="${C.line}" stroke-width="2"/>`);
  });
  if (!repos.length) P(textPath(sans, "Nothing public yet.", RX, 214, 30), C.muted);

  // bottom: contributions per week
  parts.push(`<path d="M0 420H${W}" stroke="${C.line}" stroke-width="2"/>`);
  const base = 518, maxH = 64, step = (X1 - X0) / weeks.length, bw = Math.max(4, step - 7);
  const peak = Math.max(1, ...weeks.map((w) => w.n));
  let lastLabel = -99, prevMonth = "";
  weeks.forEach((w, i) => {
    const x = X0 + i * step;
    const t = Math.sqrt(w.n / peak);
    const h = w.n ? Math.max(6, t * maxH) : 3;
    const fill = w.n ? mix("#2b2240", C.acc, t) : "#1d1d21";
    parts.push(`<rect class="bar" style="animation-delay:${(0.35 + i * 0.012).toFixed(3)}s" x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${fill}"/>`);
    const m = w.start.slice(0, 7);
    if (m !== prevMonth && x - lastLabel > 60) {
      P(label(mono, mon(w.start), x, base + 30, 13), C.faint);
      lastLabel = x;
    }
    prevMonth = m;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${fmt(cal.totalContributions)} GitHub contributions in the last year. Updated ${updated}.">
<style>
  /* end states are the defaults, so viewers that skip animation still show everything */
  .up{animation:up .8s cubic-bezier(.2,.7,.2,1) .1s both}
  .up2{animation:up .8s cubic-bezier(.2,.7,.2,1) .3s both}
  .bar{transform-box:fill-box;transform-origin:50% 100%;animation:grow .7s cubic-bezier(.2,.7,.2,1) both}
  @keyframes up{from{opacity:0;transform:translateY(12px)}}
  @keyframes grow{from{transform:scaleY(0)}}
  @media (prefers-reduced-motion:reduce){.up,.up2,.bar{animation:none}}
</style>
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${C.bg}"/>
${parts.join("\n")}
</g>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="27" fill="none" stroke="${C.line}" stroke-width="2"/>
</svg>`;
}

const svg = render(await getData());
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, svg);
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(1)} KB)`);
