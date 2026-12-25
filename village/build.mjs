// Draws the last year of GitHub contributions as a village street, one house a
// week, with a traveller running over the roofs. Also puts up the banner for
// the season. GitHub runs this every day: see .github/workflows/village.yml.
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";

const login = "paarangat";
const here = new URL(".", import.meta.url);
const assets = new URL("../assets/", here);

const W = 400;
const H = 152;
const GROUND = 138;
const STEP = 28; // one week
const FLOOR = 10;
const TALLEST = 9;
const START = 3; // empty steps around the gate, where the year begins again
const RUNNER = 128; // where the traveller stays on screen
const SECONDS = 0.62; // per week
const REPEAT = Math.ceil(W / STEP) + 1;

const seasonNames = ["winter", "spring", "summer", "autumn"];
// Same rule and same colours as paarangat.com, in Delhi time.
const seasonOf = (date) => seasonNames[Math.floor(((new Date(+date + 198e5).getUTCMonth() + 1) % 12) / 3)];
const spring = { shade: "#d56e90", leaves: "#f798aa", tips: "#ffc7ce", hill: "#7ba69c", pine: "#4c8377", lawn: "#8db36e", grass: "#b6ce74", path: "#ebcb94" };
const seasons = {
  spring,
  summer: { ...spring, shade: "#408061", leaves: "#71ae52", tips: "#b9dd65" },
  autumn: { ...spring, shade: "#b94e3d", leaves: "#e97b3c", tips: "#ffd061", lawn: "#b08455", grass: "#dcae62" },
  winter: { shade: "#8c9eba", leaves: "#c1d8f2", tips: "#ffffff", hill: "#a9c6d3", pine: "#54837f", lawn: "#d2e0ee", grass: "#eef4fc", path: "#c3d5e8" },
};
const weather = {
  winter: { colours: ["#ffffff", "#ffffff", "#e6f0ff"], up: false },
  spring: { colours: ["#ffd2e1", "#ff9fbd", "#fff0f4"], up: false },
  summer: { colours: ["#fffbe0", "#fff3ac"], up: true },
  autumn: { colours: ["#e0702f", "#c2453a", "#ffcf60"], up: false },
};

const traveller = [
  "......lll.......",
  ".....lhhhl......",
  "...lhhhhhhhl....",
  ".lhhhhhhhhhhhhl.",
  "....kkkfffff....",
  "....kkkfefef....",
  "....kkkfffff....",
  "s..sssssssss....",
  "sssbbbttttt.....",
  ".ssbbbtttttt....",
  "..bbbbttttff....",
  "..bbbbttttt.....",
  "....tttttt......",
];
const legs = {
  a: ["...ddd.ddd......", "..ddd...ddd.....", "..d.......d....."],
  b: ["....ddddd.......", ".....ddd........", ".....dd........."],
  air: ["...ddddddd......", "..ddd...ddd.....", "................"],
};
const cloth = { h: "#c98a3c", l: "#eebb62", k: "#3a2a30", f: "#efbf98", e: "#2c2833", s: "#d8453e", t: "#2f6f86", b: "#8a5a35", d: "#2c2833" };

const n = (value) => String(Math.round(value * 100) / 100);

// One path per colour.
function pixels(rows, y0 = 0) {
  const paths = {};
  rows.forEach((row, y) => {
    for (const { 0: run, index: x } of row.matchAll(/([a-z])\1*/g)) (paths[run[0]] ??= []).push(`M${x} ${y + y0}h${run.length}v1h-${run.length}z`);
  });
  return Object.entries(paths).map(([key, d]) => `<path fill="${cloth[key]}" d="${d.join("")}"/>`).join("");
}

export const floorsFor = (count) => (count ? Math.min(TALLEST, Math.max(1, Math.round(Math.sqrt(count) / 4.6))) : 0);
const roofOf = (floors) => (floors ? floors * FLOOR + 6 : 0);

// The traveller's height along the street. Every change of roof is a jump that
// clears the taller side.
export function jumps(roofs) {
  const moves = [];
  for (let i = 1; i < roofs.length; i++) {
    const [from, to] = [roofs[i - 1], roofs[i]];
    if (from === to) continue;
    const reach = Math.min(13, 8 + Math.abs(to - from) * 0.1);
    const lift = 9 + 0.45 * Math.abs(to - from);
    const points = Array.from({ length: 9 }, (_, k) => {
      const s = k / 8;
      return [i * STEP - reach + 2 * reach * s, (1 - s) * from + s * to + 4 * lift * s * (1 - s)];
    });
    moves.push(points);
  }
  return moves;
}

function draw(weeks, season, night) {
  const palette = seasons[season];
  const tint = [24, 32, 95];
  const c = (hex) => {
    if (!night) return hex;
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return "#" + rgb.map((v, i) => Math.round(v * 0.46 + tint[i] * 0.54).toString(16).padStart(2, "0")).join("");
  };
  const sky = night ? ["#131a42", "#4a4585", "#c98a9c"] : ["#7f8fd6", "#f4b0a8", "#ffe2a6"];
  const lit = night ? "#ffd76a" : "#fff0b0";
  const snowy = season === "winter";

  const counts = weeks.map((week) => week.contributionDays.reduce((sum, day) => sum + day.contributionCount, 0));
  const steps = weeks.length + START;
  const roofs = [...Array(START).fill(0), ...counts.map((count) => roofOf(floorsFor(count)))];
  const street = steps * STEP;
  const duration = steps * SECONDS;
  const percent = (x) => n((((x % street) + street) % street) / street * 100);

  const roofColours = [["#5b5a78", "#77769a"], ["#8f3f45", "#b0565a"], ["#3f6a74", "#5a8a92"]];
  const walls = ["#f6cf98", "#f3dcc0", "#e8b98a"];
  const defs = roofColours.map(([dark, light], i) =>
    `<g id="r${i}"><path fill="${c("#4b4147")}" d="M0 6h28v2H0zM2 5h24v1H2z"/><path fill="${c(dark)}" d="M3 3h22v3H3zM6 0h16v3H6z"/><path fill="${c(light)}" d="M8 1h12v1H8zM5 4h18v1H5z"/>${snowy ? `<path fill="${c("#ffffff")}" d="M6-1h16v2H6zM3 3h4v1H3zM19 3h6v1h-6zM0 5h5v1H0zM22 5h6v1h-6z"/>` : ""}</g>` +
    `<g id="e${i}"><path fill="${c("#4b4147")}" d="M1 1h26v2H1z"/><path fill="${c(dark)}" d="M3 0h22v1H3z"/>${snowy ? `<path fill="${c("#ffffff")}" d="M1 0h6v1H1zM18 0h9v1h-9z"/>` : ""}</g>`).join("") +
    `<g id="tree"><path fill="${c("#634653")}" d="M-2-12h4V0h-4zM-4-1h8v1h-8z"/><path fill="${c(palette.shade)}" d="M-11-20h22v7h-3v2H-8v-2h-3z"/><path fill="${c(palette.leaves)}" d="M-11-24h3v-4h5v-2h7v2h5v4h2v6h-5v2H-2v-2h-6v-2h-3z"/><path fill="${c(palette.tips)}" d="M-8-26h5v-2h6v2h-3v2h-8zM4-23h4v2H4z"/></g>` +
    `<g id="lamp"><path fill="${c("#7f8290")}" d="M-3-1h6v1h-6zM-1-6h2v5h-2zM-3-11h6v5h-6z"/><path fill="${lit}" d="M-2-10h4v3h-4z"/><path fill="${c("#5d6070")}" d="M-4-13h8v2h-8z"/>${snowy ? `<path fill="${c("#ffffff")}" d="M-4-14h8v1h-8z"/>` : ""}</g>`;

  const house = (index, x) => {
    const count = counts[index];
    const floors = floorsFor(count);
    const active = weeks[index].contributionDays.filter((day) => day.contributionCount).length;
    if (!floors) return `<use href="#tree" x="${x + 14}" y="${GROUND}"/>`;
    const look = (index * 7) % 3;
    let glass = "";
    let light = "";
    for (let window = 0; window < floors * 3; window++) {
      const at = `M${x + 7 + (window % 3) * 5.5 | 0} ${GROUND - FLOOR * Math.floor(window / 3) - 6}h3v4h-3z`;
      // A week with seven busy days has every window lit.
      if (((window * 5 + index) % 7) < active) light += at;
      else glass += at;
    }
    const top = GROUND - floors * FLOOR;
    const eaves = Array.from({ length: floors - 1 }, (_, floor) => `<use href="#e${look}" x="${x}" y="${GROUND - (floor + 1) * FLOOR}"/>`).join("");
    return `<path fill="${c(walls[(index * 5) % 3])}" d="M${x + 4} ${top}h20v${GROUND - top}h-20z"/><path fill="${c("#8a4a42")}" d="M${x + 4} ${top}h1v${GROUND - top}h-1zM${x + 23} ${top}h1v${GROUND - top}h-1z"/>` +
      (glass && `<path fill="${c("#8c7f86")}" d="${glass}"/>`) + (light && `<path fill="${lit}" d="${light}"/>`) + eaves + `<use href="#r${look}" x="${x}" y="${top - 6}"/>` +
      (index === best ? `<path fill="${c("#3b2f3a")}" d="M${x + 24} ${top - 18}h1v16h-1z"/><path fill="#e2483d" d="M${x + 14} ${top - 18}h10v6h-10v-2h2v-2h-2z"/>` : "");
  };

  const best = counts.indexOf(Math.max(...counts));
  const block = (from, to, offset) => {
    let out = "";
    for (let step = from; step < to; step++) {
      if ((step * 5) % 7 < 2) out += `<use href="#tree" x="${step * STEP + offset}" y="${GROUND}"/>`;
    }
    for (let step = from; step < to; step++) {
      const x = step * STEP + offset;
      if (step >= START) out += house(step - START, x);
      if (step % 3 === 1) out += `<use href="#lamp" x="${x}" y="${GROUND}"/>`;
    }
    return out;
  };
  const gate = (x) => `<g transform="translate(${x} ${GROUND})"><path fill="${c("#d0433b")}" d="M-16-36h5V0h-5zm27 0h5V0h-5zM-20-30h40v4h-40zM-23-39h46v4h-46z"/><path fill="${c("#a9302f")}" d="M-12-35h1V0h-1zm27 0h1V0h-1zM-20-27h40v1h-40zM-23-36h46v1h-46z"/><path fill="${c("#3b2f3a")}" d="M-17-3h7v3h-7zm27 0h7v3h-7zM-26-42h52v3h-52zM-28-44h5v3h-5zm51 0h5v3h-5z"/><path fill="${c("#e2b04d")}" d="M-3-37h6v8h-6z"/>${snowy ? `<path fill="${c("#ffffff")}" d="M-26-44h52v2h-52zM-28-46h5v2h-5zm51 0h5v2h-5z"/>` : ""}</g>`;
  // The view starts left of the traveller, so the end of the year shows there first.
  const lead = Math.ceil(RUNNER / STEP) + 1;
  const world = block(steps - lead, steps, -street) + block(0, steps, 0) + block(0, REPEAT, street) + gate(STEP * 1.5) + gate(STEP * 1.5 + street);

  // Sampled heights become keyframes.
  const loop = [...roofs, roofs[0]];
  const moves = jumps(loop);
  const heights = moves.flat().map(([x, y]) => [Number(percent(x)), y]).sort((a, b) => a[0] - b[0]);
  const run = heights.map(([at, y]) => `${at}%{transform:translateY(${n(-y)}px)}`).join("");
  const air = moves.map((points) => `${percent(points[0][0])}%{opacity:1}${percent(points[8][0])}%{opacity:0}`).join("");
  const ground = air.replace(/opacity:(\d)/g, (_, on) => `opacity:${1 - on}`);

  // The counter climbs one week at a time.
  let sum = 0;
  const totals = counts.map((count) => (sum += count));
  const months = weeks.map((week) => new Date(week.contributionDays[0].date).toLocaleString("en", { month: "short", year: "numeric", timeZone: "UTC" }).toLowerCase());
  const ROW = 16;
  const rows = weeks.map((_, i) => `<text x="12" y="${i * ROW}">${months[i]}</text><text x="${W - 12}" y="${i * ROW}" text-anchor="end">${totals[i].toLocaleString("en")} contributions</text>`).join("");
  const last = weeks.length - 1;
  const count = weeks.map((_, i) => `${percent((i + START) * STEP)}%{transform:translateY(${-i * ROW}px)}`).join("");

  const { colours, up } = weather[season];
  const flakes = Array.from({ length: 26 }, (_, i) => {
    const time = 9 + ((i * 7) % 8);
    const size = i % 3 ? 2 : 1;
    return `<g class="p" style="animation-duration:${time}s;animation-delay:-${n(((i * 53) % 100) / 100 * time)}s"><path fill="${colours[i % colours.length]}" d="M${(i * 97 + 31) % (W + 60)}-6h${size}v${snowy ? size : 1}h-${size}z"/></g>`;
  }).join("");

  // Two rolls of hill, so the forest repeats without a seam.
  const pine = Array.from({ length: W / 8 }, (_, i) => `M${i * 8} ${Math.round(GROUND - 38 - 5 * Math.sin((i * 32 * Math.PI) / W) - ((i * 7) % 5))}h3v5h2v5h2v50h-11v-50h2v-5h2z`).join("");
  const stars = night ? Array.from({ length: 60 }, (_, i) => `<path class="t" style="animation-delay:-${n((i % 9) * 0.7)}s" fill="${i % 5 ? "#fff4d6" : "#bcd0ff"}" d="M${(i * 97) % W} ${4 + ((i * 61) % 84)}h1v1h-1z"/>`).join("") : "";
  const font = readFileSync(new URL("pixel.woff2", here)).toString("base64");
  const still = -(street - RUNNER - STEP / 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" role="img" aria-label="${sum.toLocaleString("en")} GitHub contributions in the last year, drawn as a village street with one house a week">
<style>
@font-face{font-family:P;src:url(data:font/woff2;base64,${font})}
text{font:10px P,monospace}
.world{transform:translateX(${n(still)}px)}
.count{transform:translateY(${-last * ROW}px)}
.hero{transform:translateY(${-roofs.at(-1)}px)}
.air,.b,.p{opacity:0}
@media (prefers-reduced-motion:no-preference){
.p{opacity:1;animation:fall linear infinite${up ? " reverse" : ""}}
.world{animation:street ${n(duration)}s linear infinite}
.pines{animation:pines ${n(duration * 0.9)}s linear infinite}
.count{animation:count ${n(duration)}s step-end infinite}
.hero{animation:run ${n(duration)}s linear infinite}
.air{animation:air ${n(duration)}s step-end infinite}
.feet{animation:feet ${n(duration)}s step-end infinite}
.a{animation:stride .26s step-end infinite}
.b{animation:stride .26s -.13s step-end infinite}
.t{animation:twinkle 4.8s ease-in-out infinite}
}
@keyframes street{from{transform:translateX(${RUNNER}px)}to{transform:translateX(${RUNNER - street}px)}}
@keyframes pines{to{transform:translateX(-${W}px)}}
@keyframes fall{to{transform:translate(-60px,${H + 12}px)}}
@keyframes stride{0%{opacity:1}50%{opacity:0}}
@keyframes twinkle{50%{opacity:.25}}
@keyframes count{0%{transform:translateY(${-last * ROW}px)}${count}}
@keyframes air{0%{opacity:0}${air}}
@keyframes feet{0%{opacity:1}${ground}}
@keyframes run{0%,100%{transform:translateY(0)}${run}}
</style>
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".5" stop-color="${sky[1]}"/><stop offset=".86" stop-color="${sky[2]}"/></linearGradient><clipPath id="card"><rect width="${W}" height="${H}" rx="7"/></clipPath><clipPath id="row"><rect y="6" width="${W}" height="14"/></clipPath>${defs}</defs>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="url(#sky)"/>
<g shape-rendering="crispEdges">${stars}
<path fill="${night ? "#ffedbf" : "#fff0a8"}" transform="translate(278 30) scale(2)" d="M8 0h8v2h4v2h2v4h2v8h-2v4h-2v2h-4v2H8v-2H4v-2H2v-4H0V8h2V4h2V2h4z"/>
<path fill="${c("#93b1cb")}" transform="translate(6 -12)" d="M40 146v-22h12v-8h12v-8h10v-8h9v-8h8v-8h7v-8h6v-7h24v7h6v8h7v8h8v8h9v8h10v8h12v8h12v22z"/><path fill="${c("#fffaf2")}" transform="translate(6 -12)" d="M91 92v-8h7v-8h6v-7h24v7h6v8h7v8h-7v-4h-6v8h-7v-6h-6v10h-7v-8h-6v5h-5v-5z"/>
<g class="pines"><path fill="${c(palette.pine)}" d="${pine}"/><path fill="${c(palette.pine)}" transform="translate(${W})" d="${pine}"/></g>
<path fill="${c(palette.lawn)}" d="M0 ${GROUND - 6}h${W}v20H0z"/>
<g class="world">${world}</g>
<path fill="${c(palette.path)}" d="M0 ${GROUND}h${W}v8H0z"/><path fill="${c(palette.grass)}" d="M0 ${GROUND + 8}h${W}v8H0z"/>
<g transform="translate(${RUNNER - 8} ${GROUND - 16})"><g class="hero">${pixels(traveller)}<g class="feet"><g class="a">${pixels(legs.a, 13)}</g><g class="b">${pixels(legs.b, 13)}</g></g><g class="air">${pixels(legs.air, 13)}</g></g></g>
${flakes}</g>
<g clip-path="url(#row)" fill="${night ? "#ffffff" : "#1d2447"}"><g transform="translate(0 16)"><g class="count">${rows}</g></g></g>
</g>
</svg>
`;
}

async function lastYear() {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ query: `{user(login:"${login}"){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}` }),
  });
  const body = await response.json();
  const weeks = body.data?.user?.contributionsCollection.contributionCalendar.weeks;
  if (!weeks?.length) throw new Error(`GitHub sent no contributions (${response.status}): ${JSON.stringify(body.errors ?? body.message)}`);
  return weeks;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const season = process.env.SEASON || seasonOf(new Date());
  const weeks = await lastYear();
  for (const time of ["day", "night"]) {
    writeFileSync(new URL(`year-${time}.svg`, assets), draw(weeks, season, time === "night"));
    copyFileSync(new URL(`seasons/${season}-${time}.svg`, assets), new URL(`village-${time}.svg`, assets));
  }
  console.log(`${season}, ${weeks.length} weeks`);
}
