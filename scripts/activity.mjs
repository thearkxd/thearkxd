// Draws the "activity" card for the profile README from live GitHub data.
// Runs once a day in .github/workflows/profile.yml.
//   node scripts/activity.mjs dist/activity.svg
// Env: GITHUB_TOKEN (required), PROFILE_LOGIN (defaults to the repo owner),
//      MOCK_DATA=path/to/user.json to render from a saved response instead of the API.
import fs from "node:fs";
import path from "node:path";
import { textPath, label, measure } from "./lib/text.mjs";
import { loadFonts, C, frame, MOTION, svgOpen } from "./lib/style.mjs";

const out = process.argv[2] || "dist/activity.svg";
const login = process.env.PROFILE_LOGIN || "thearkxd";
const TZ = "Europe/Istanbul";
const F = loadFonts();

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
const mon = (iso) => new Date(iso + "T12:00:00Z").toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase();
const day = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "2-digit", timeZone: TZ }).toLowerCase();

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

  const W = 1200, H = 600, X0 = 48, X1 = W - 48;
  const s = [];
  const P = (t, fill, cls = "", delay) =>
    s.push(`<path${cls ? ` class="${cls}"` : ""}${delay != null ? ` style="animation-delay:${delay}s"` : ""} d="${t.d}" fill="${fill}"/>`);

  // header
  P(label(F.mono, "activity", X0, 64, 19), C.muted);
  const updated = new Date().toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ }).toLowerCase();
  P(label(F.mono, `updated ${updated} · daily`, X1, 64, 19, { anchor: "end" }), C.faint);
  s.push(`<path d="M0 100H${W}M600 100V440M0 440H${W}" stroke="${C.line}" stroke-width="2"/>`);

  // left: totals, set like the clock on ealperzkn.dev (Martian Mono 250)
  P(textPath(F.thin, fmt(cal.totalContributions), X0 - 6, 238, 120, { tracking: -0.04 }), C.ink, "up", 0.1);
  P(label(F.mono, "contributions in the last year", X0, 284, 18), C.muted, "up", 0.15);
  [["this month", thisMonth], ["best day", best], ["active days", active]].forEach(([k, v], i) => {
    const x = X0 + i * 178;
    P(textPath(F.thin, fmt(v), x, 364, 46, { tracking: -0.04 }), C.ink, "up", 0.3);
    P(label(F.mono, k, x, 400, 16), C.muted, "up", 0.3);
  });

  // right: recently updated public repos, names set like the project rows on the site
  const RX = 648;
  P(label(F.mono, "recently updated · open source", RX, 152, 17), C.muted);
  repos.forEach((r, i) => {
    const y = 210 + i * 82;
    const date = label(F.mono, day(r.pushedAt), X1, y - 4, 16, { anchor: "end" });
    P(date, C.faint, "up", 0.3);
    const room = date.x - 24 - RX;
    let size = 28, name = textPath(F.name, r.name, RX, y, size, { tracking: -0.01 });
    if (name.width > room) {
      size = Math.max(14, (size * room) / name.width);
      name = textPath(F.name, r.name, RX, y, size, { tracking: -0.01 });
    }
    P(name, C.ink, "up", 0.3);
    let x = RX;
    const my = y + 32;
    if (r.primaryLanguage) {
      s.push(`<circle class="up" style="animation-delay:.3s" cx="${x + 5}" cy="${my - 5}" r="5" fill="${r.primaryLanguage.color || C.faint}"/>`);
      const l = label(F.mono, r.primaryLanguage.name, x + 18, my, 16);
      P(l, C.muted, "up", 0.3);
      x = l.x + measure(F.mono, r.primaryLanguage.name, 16, 0.08).width + 28;
    }
    if (r.stargazerCount > 0) {
      s.push(`<g class="up" style="animation-delay:.3s">${star(x + 7, my - 5, 7, C.muted)}</g>`);
      P(label(F.mono, String(r.stargazerCount), x + 20, my, 16), C.muted, "up", 0.3);
    }
    if (i < repos.length - 1) s.push(`<path d="M${RX} ${y + 54}H${X1}" stroke="${C.line}" stroke-width="2"/>`);
  });
  if (!repos.length) P(textPath(F.mono, "Nothing public yet.", RX, 210, 18), C.muted);

  // bottom: contributions per week
  const base = 540, maxH = 66, step = (X1 - X0) / weeks.length, bw = Math.max(4, step - 7);
  const peak = Math.max(1, ...weeks.map((w) => w.n));
  let lastLabel = -99, prevMonth = "";
  weeks.forEach((w, i) => {
    const x = X0 + i * step;
    const t = Math.sqrt(w.n / peak);
    const h = w.n ? Math.max(6, t * maxH) : 3;
    const fill = w.n ? mix("#2a2540", C.acc, t) : "#1c1c1b";
    s.push(`<rect class="bar" style="animation-delay:${(0.35 + i * 0.012).toFixed(3)}s" x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${fill}"/>`);
    const m = w.start.slice(0, 7);
    if (m !== prevMonth && x - lastLabel > 70) {
      P(label(F.mono, mon(w.start), x, base + 34, 15), C.faint);
      lastLabel = x;
    }
    prevMonth = m;
  });

  const f = frame(W, H);
  return `${svgOpen(W, H, `${fmt(cal.totalContributions)} GitHub contributions in the last year. Updated ${updated}.`)}
<style>${MOTION}</style>
${f.open}
${s.join("\n")}
${f.close}
</svg>`;
}

const svg = render(await getData());
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, svg);
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(1)} KB)`);
