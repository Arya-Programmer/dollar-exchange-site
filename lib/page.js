import { droplets, neck } from "./droplets.js";
import { scene, sceneMotion } from "./scenes.js";

// The whole page. `view` and `chart` run on the server for the first paint and, copied
// into the page as text, in the browser when the city or the data changes. So they may
// only use their arguments, each other, and browser-safe globals.

// The same data priced in 5,000 or 25,000-dinar notes. When nobody has quoted the 5,000
// price lately it is the usual price plus the usual gap, and is marked as an estimate.
function inNotes(data, note) {
  if (note !== "5") return data;
  const { gap } = data.fives;
  const cities = data.cities.map((c) =>
    c.five ? { ...c, ...c.five } : { ...c, estimate: true, rate: c.rate + gap, history: c.history.map(([t, r]) => [t, r + gap]) });
  return { ...data, cities };
}

function view(data, id, note) {
  const n = (x) => x.toLocaleString("en-US");
  const when = (t) =>
    new Date(t).toLocaleString("en-GB", { timeZone: "Asia/Baghdad", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const city = data.cities.find((c) => c.id === id) || data.cities[0];
  const change =
    city.change === null ? "" : `<p class="change">${city.change > 0 ? "▲" : city.change < 0 ? "▼" : "＝"} ${n(Math.abs(city.change))} <span>vs a day earlier</span></p>`;

  return `
<section class="note">
  <h1>${city.name} <span lang="ckb">${city.local}</span></h1>
  <p class="rate">${n(city.rate)}</p>
  <p>dinars for $100, paid in</p>
  <div class="notes" role="group" aria-label="Which notes">${[["25", "25,000"], ["5", "5,000"]]
    .map(([value, label]) => `<button data-note="${value}" aria-pressed="${value === (note === "5" ? "5" : "25")}">${label}</button>`)
    .join("")}</div>
  ${city.estimate ? `<p class="estimate">Estimate: 5,000 notes usually cost ${data.fives.gap} more${data.fives.last ? `. Last quoted ${new Date(data.fives.last).toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad", day: "numeric", month: "long" })}` : ""}.</p>` : ""}
  ${change}
  <p class="time">Last price ${when(city.time)}</p>
</section>
<section class="card history">
  <h2>${city.estimate ? "Estimated" : "Recent"} prices in ${city.name}</h2>
  ${chart(city.history)}
  <details><summary>Show as a table</summary><table><tr><th>Time<th>Dinars for $100</tr>${city.history
    .toReversed()
    .map(([t, r]) => `<tr><td>${when(t)}<td>${n(r)}</tr>`)
    .join("")}</table></details>
</section>
${data.official ? `<p class="official">Central bank official rate: <b>${n(data.official)}</b> dinars for $100</p>` : ""}`;
}

function chart(points) {
  if (points.length < 2) return "<p>Not enough prices yet to draw a chart.</p>";
  const W = 1000, H = 200, SOFT = 9;
  const t0 = points[0][0], t1 = points.at(-1)[0];
  const rates = points.map((p) => p[1]);
  const lo = Math.min(...rates), hi = Math.max(...rates);
  const n = (r) => r.toLocaleString("en-US");
  const day = (t) => new Date(t).toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad", day: "numeric", month: "short" });
  const dots = points.map(([t, r]) => [((t - t0) / (t1 - t0 || 1)) * W, hi === lo ? H / 2 : ((hi - r) / (hi - lo)) * H]);

  // Still a step line, because a price holds until the next one, but with soft corners.
  let path = `M0 ${dots[0][1].toFixed(1)}`;
  for (let i = 1; i < dots.length; i++) {
    const [x, y] = dots[i], [x0, y0] = dots[i - 1], next = dots[i + 1]?.[0] ?? x;
    const down = Math.sign(y - y0), ry = Math.min(SOFT, Math.abs(y - y0) / 2);
    const before = Math.min(SOFT, (x - x0) / 2), after = Math.min(SOFT, (next - x) / 2);
    path += `H${(x - before).toFixed(1)}`;
    path += down ? `Q${x.toFixed(1)} ${y0.toFixed(1)} ${x.toFixed(1)} ${(y0 + down * ry).toFixed(1)}V${(y - down * ry).toFixed(1)}Q${x.toFixed(1)} ${y.toFixed(1)} ${(x + after).toFixed(1)} ${y.toFixed(1)}` : `H${x.toFixed(1)}`;
  }
  const [endX, endY] = dots.at(-1);
  return `<div class="chart">
<div class="plot" role="img" aria-label="Price from ${day(t0)} to ${day(t1)}, between ${n(lo)} and ${n(hi)}" data-dots="${dots.map((d) => d.map((v) => v.toFixed(1))).join(" ")}">
<span class="hi">${n(hi)}</span>${hi > lo ? `<span class="lo">${n(lo)}</span>` : ""}
<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--red)" stop-opacity=".28"/><stop offset="1" stop-color="var(--red)" stop-opacity="0"/></linearGradient></defs>
<path class="area" d="${path}V${H}H0Z"/><path class="line" d="${path}"/></svg>
<i style="left:${endX / 10}%;top:${endY / 2}%"></i><output hidden></output></div>
<p class="days"><span>${day(t0)}</span><span>${day(t1)}</span></p></div>`;
}

function client() {
  const $ = (s) => document.querySelector(s);
  let raw = JSON.parse($("#data").textContent);
  let id = null, note = "25";
  try { id = localStorage.city; note = localStorage.note === "5" ? "5" : "25"; } catch {}
  let data = inNotes(raw, note);
  const city = () => data.cities.find((c) => c.id === id) || data.cities[0];

  const usd = $("#usd"), iqd = $("#iqd");
  let edited = usd;
  const read = (el) =>
    parseFloat(el.value.replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) & 15).replace(/٫/g, ".").replace(/[^\d.]/g, ""));
  const convert = () => {
    const amount = read(edited), rate = city().rate / 100, toDinar = edited === usd;
    const result = toDinar ? amount * rate : amount / rate;
    (toDinar ? iqd : usd).value = isNaN(result) ? "" : result.toLocaleString("en-US", { maximumFractionDigits: toDinar ? 0 : 2 });
  };
  usd.oninput = iqd.oninput = (e) => { edited = e.target; convert(); };

  const showBack = () => {
    const img = $(".bill img[data-src]");
    if (!img) return;
    img.srcset = img.dataset.srcset;
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  };
  addEventListener("load", () => setTimeout(showBack, 1500));

  const draw = () => {
    const open = $("details")?.open;
    data = inNotes(raw, note);
    document.documentElement.dataset.note = note;
    if (note === "5") showBack();
    $("#view").innerHTML = view(data, id, note);
    $("details").open = open;
    // The cards stay in place, so their scenes keep moving instead of starting over.
    for (const c of data.cities) {
      const button = $(`[data-city="${c.id}"]`);
      if (!button) continue;
      button.setAttribute("aria-pressed", c === city());
      button.querySelector("b").textContent = c.rate.toLocaleString("en-US");
    }
    convert();
  };
  const app = $("#view");
  app.onclick = (e) => {
    const button = e.target.closest("[data-note]");
    if (!button || button.dataset.note === note) return;
    note = button.dataset.note;
    try { localStorage.note = note; } catch {}
    app.className = "move";
    draw();
    $(`[data-note="${note}"]`).focus({ preventScroll: true });
  };
  $("nav").onclick = (e) => {
    const button = e.target.closest("[data-city]");
    if (!button) return;
    id = button.dataset.city;
    try { localStorage.city = id; } catch {}
    app.className = $("nav").className = "move"; // glide only when a person switches city, not on refresh
    draw();
  };

  droplets($("nav"));

  // Chart readout: the price in force at the pointer.
  const show = (plot, i) => {
    const [x, y] = plot.dataset.dots.split(" ")[i].split(",");
    const dot = plot.querySelector("i"), out = plot.querySelector("output"), [t, r] = city().history[i];
    dot.style.left = `${x / 10}%`;
    dot.style.top = `${y / 2}%`;
    out.style.left = `clamp(76px, ${x / 10}%, 100% - 76px)`;
    out.textContent = `${r.toLocaleString("en-US")} · ${new Date(t).toLocaleString("en-GB", { timeZone: "Asia/Baghdad", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  };
  const rest = () => {
    const plot = $(".plot");
    if (!plot || plot.querySelector("output").hidden) return;
    show(plot, city().history.length - 1);
    plot.querySelector("output").hidden = true;
  };
  document.onpointermove = document.onpointerdown = (e) => {
    const plot = e.target.closest?.(".plot");
    if (!plot) return rest();
    const box = plot.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * 1000;
    show(plot, Math.max(0, plot.dataset.dots.split(" ").findLastIndex((d) => parseFloat(d) <= at)));
    plot.querySelector("output").hidden = false;
  };
  document.documentElement.onpointerleave = rest;

  // The edge may hand over an older copy while it fetches a new one, so ask again.
  const refresh = async () => {
    if (document.hidden || Date.now() - raw.checked < 60000) return;
    try {
      const text = await (await fetch("/")).text();
      const fresh = JSON.parse(new DOMParser().parseFromString(text, "text/html").querySelector("#data").textContent);
      if (fresh.checked > raw.checked) { raw = fresh; app.className = ""; draw(); }
    } catch {}
  };
  setTimeout(refresh, 4000);
  setInterval(refresh, 60000);
  document.addEventListener("visibilitychange", refresh);

  if (note === "5" || (id && id !== data.cities[0].id)) draw(); else convert();
}

// Three waves, each two identical halves wide, so sliding by one half loops without a seam.
const wave = (y, crest) => `M0 ${y}${`q150 ${-crest} 300 0t300 0`.repeat(2)}V121H0Z`;
const waves = [[52, 76], [66, -70], [86, 56]]
  .map(([y, crest]) => `<svg viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="${wave(y, crest)}"/></svg>`)
  .join("");

const css = `${sceneMotion}
:root{color-scheme:light dark;--bg:#f8f4f2;--card:#fff;--ink:#241c1e;--dim:#6b5f62;--line:#ebe3e0;--red:#c93a54;--deep:#a82b42;--tint:#ffd9df;--shadow:0 12px 32px -12px #5a1a2833;--ease:cubic-bezier(.22,1,.36,1);--gap:clamp(12px,2vw,20px);--side:minmax(clamp(16px,4vw,40px),1fr)}
@media(prefers-color-scheme:dark){:root{--bg:#141112;--card:#201b1d;--ink:#f3eeec;--dim:#b3a7a9;--line:#362e31;--red:#e7728c;--shadow:0 12px 32px -12px #000a}}
[data-note="5"]{--red:#4a64a8;--deep:#3a5290;--tint:#dbe4ff}
@media(prefers-color-scheme:dark){[data-note="5"]{--red:#93a9e4}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums;-webkit-tap-highlight-color:transparent;overflow-x:clip}

main{display:grid;grid-template-columns:var(--side) minmax(0,640px) var(--side);row-gap:var(--gap);padding-bottom:32px}
main>*,#view>*{grid-column:2}nav{margin-top:-14px}
#view{display:contents}
.sea{grid-column:1/-1;grid-row:1/3}
.note{grid-row:1}

.sea{position:relative;overflow:hidden;background:radial-gradient(120% 130% at 85% 10%,#ffffff38,transparent 60%),var(--deep);transition:background-color .9s}
.sea svg{position:absolute;left:0;bottom:-3px;width:200%;min-width:1500px;height:clamp(80px,11vw,140px);fill:var(--bg);animation:drift 26s linear infinite}
.sea svg:nth-child(1){opacity:.22;animation-duration:38s;animation-direction:reverse}
.sea svg:nth-child(2){opacity:.4;animation-duration:31s}
@keyframes drift{to{transform:translateX(-50%)}}

.note{position:relative;color:#fff;padding:clamp(28px,6vw,56px) 4px 0}
h1{font-size:clamp(20px,3vw,26px)}h1 span{font-weight:400;margin-inline-start:6px}
.rate{font-size:clamp(60px,18vw,116px);font-weight:800;line-height:1.05;letter-spacing:-.04em;margin-inline-start:-.04em}
.bill{grid-row:2;width:min(100%,380px);margin:8px 0 clamp(88px,12vw,120px);perspective:1100px;animation:float 7s ease-in-out infinite alternate}
.bill div{position:relative;transform-style:preserve-3d;transition:transform 1s var(--ease)}
.bill img{display:block;width:100%;height:auto;aspect-ratio:1060/474;border-radius:5px;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 16px 30px -10px #0008}
.bill img+img{position:absolute;inset:0;height:100%;transform:rotateY(180deg)}
[data-note="5"] .bill div{transform:rotateY(180deg)}
@keyframes float{from{transform:rotate(-2.2deg) translateY(3px)}to{transform:rotate(-1deg) translateY(-4px)}}
.notes{display:inline-grid;grid-template-columns:1fr 1fr;margin-top:8px;padding:4px;border-radius:99px;background:#0003}
.notes button{position:relative;font:600 15px system-ui;color:#fff;background:none;border:0;padding:8px 18px;border-radius:99px;cursor:pointer;z-index:0}
.notes [aria-pressed=true]{color:var(--deep)}
.notes [aria-pressed=true]::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:99px;background:#fff}
.notes :focus-visible{outline-color:#fff}
.move .notes [data-note="25"]::before{animation:from-right .5s var(--ease)}.move .notes [data-note="5"]::before{animation:from-left .5s var(--ease)}
@keyframes from-right{from{transform:translateX(100%)}}@keyframes from-left{from{transform:translateX(-100%)}}
.estimate{margin-top:10px;font-size:14px;max-width:34ch}
.change{margin-top:14px;font-weight:700}.change span{font-weight:400}.time{font-size:14px}

nav{position:relative;z-index:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:10px}
nav button{--face:var(--card);position:relative;overflow:hidden;font:inherit;color:inherit;text-align:start;background:var(--face);border:0;border-radius:22px;padding:12px 14px 66px;cursor:pointer;box-shadow:var(--shadow);transition:transform .5s var(--ease),background .3s}
nav button span{display:block;font-size:13px;color:var(--dim)}
nav button{touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.neck{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;filter:drop-shadow(0 8px 12px #5a1a2826)}
.wet{box-shadow:none;transform:none!important;transition:none;cursor:grabbing}
nav button svg{position:absolute;left:0;bottom:0;width:100%;height:62px;color:var(--red);transform-origin:bottom;transition:transform .7s var(--ease)}
nav button[aria-pressed=true]{--face:var(--deep);color:#fff}nav button[aria-pressed=true] svg{color:var(--tint)}nav button[aria-pressed=true] span{color:#fff}
nav button:active{transform:scale(.96)}
@media(hover:hover){nav button:hover{transform:translateY(-3px)}nav button:hover svg{transform:scale(1.08)}}
:focus-visible{outline:2px solid var(--red);outline-offset:3px}

.card{background:var(--card);border-radius:28px;padding:clamp(20px,3vw,28px);box-shadow:var(--shadow)}
h2{font-size:17px;margin-bottom:14px}
.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}
label{font-size:14px;color:var(--dim);min-width:0}
input{display:block;width:100%;margin-top:6px;font:600 22px system-ui;color:var(--ink);background:var(--bg);border:0;border-radius:18px;padding:13px 16px;transition:box-shadow .3s}
input:focus{outline:0;box-shadow:0 0 0 2px var(--red)}

.plot{position:relative;height:clamp(130px,22vw,220px);margin:34px 0 30px;touch-action:pan-y;cursor:crosshair}
.plot::after{content:"";position:absolute;inset:-30px 0}
.plot svg{display:block;width:100%;height:100%;overflow:visible}
.line{fill:none;stroke:var(--red);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.area{fill:url(#fade)}
.hi,.lo{position:absolute;left:0;font-size:13px;color:var(--dim)}.hi{bottom:calc(100% + 5px)}.lo{top:calc(100% + 5px)}
.plot i{position:absolute;width:12px;height:12px;margin:-6px;border-radius:50%;background:var(--red);border:2px solid var(--card);transition:left .25s var(--ease),top .25s var(--ease)}
output{position:absolute;bottom:calc(100% + 4px);transform:translateX(-50%);white-space:nowrap;background:var(--ink);color:var(--card);font-size:13px;padding:4px 10px;border-radius:99px;transition:left .25s var(--ease)}
.days{display:flex;justify-content:space-between;font-size:13px;color:var(--dim)}
details{margin-top:14px;font-size:14px}summary{cursor:pointer;color:var(--dim)}
table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:start;padding:8px 0;border-bottom:1px solid var(--line)}th:last-child,td:last-child{text-align:end}
.official,footer{color:var(--dim);font-size:14px;text-align:center}.official b{color:var(--ink)}a{color:inherit;text-underline-offset:3px}

.move .rate,.move h1{animation:rise .6s var(--ease)}
.move .change,.move .time{animation:rise .6s .06s var(--ease) backwards}
.move .plot svg{animation:pour .9s var(--ease)}
nav.move [aria-pressed=true]{animation:pick .5s var(--ease)}
@keyframes rise{from{opacity:0;transform:translateY(16px)}}
@keyframes pour{from{clip-path:inset(-10px 100% -10px 0)}to{clip-path:inset(-10px -10px -10px 0)}}
@keyframes pick{from{transform:scale(.94)}}

/* Phones and tablets: price, cities, converter, chart. */
nav{order:1}.convert{order:2}.history{order:3}.official{order:4}footer{order:5}

@media(min-width:560px){nav{grid-template-columns:repeat(3,1fr)}}

/* Computers: the converter floats beside the price, and the chart gets the full width. */
@media(min-width:960px){
main{grid-template-columns:var(--side) minmax(0,680px) minmax(0,380px) var(--side)}
main>*,#view>*{grid-column:2/4}
.sea{grid-column:1/-1}.note{grid-column:2;grid-row:1/3;align-self:center;padding:0 4px 110px}
.bill{grid-column:3;grid-row:1;width:100%;margin:44px 0 0}
.convert{grid-column:3;grid-row:2;position:relative;margin-bottom:84px;border-radius:32px}
.fields{grid-template-columns:1fr}
nav{grid-template-columns:repeat(6,1fr);gap:14px}
}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;

// Both sides of the banknote. The hidden one waits for the script, so it never slows the page.
const banknote = (note, later) => {
  const set = [520, 760, 1060].map((w) => `/notes/${note}-${w}.webp ${w}w`).join(",");
  const hold = later ? "data-" : "";
  return `<img alt="" width="1060" height="474" ${hold}srcset="${set}" sizes="(min-width:960px) 380px,(min-width:420px) 380px,calc(100vw - 40px)" ${hold}src="/notes/${note}-760.webp"${later ? "" : ' fetchpriority="high"'}>`;
};

export function page(data) {
  const lead = data.cities[0];
  const summary = `$100 is ${lead.rate.toLocaleString("en-US")} dinars in ${lead.name}. Market dollar prices for cities in Kurdistan and Iraq.`;
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dollar price in Kurdistan and Iraq today</title>
<meta name="description" content="${summary}">
<meta property="og:title" content="Dollar price in Kurdistan and Iraq today">
<meta property="og:description" content="${summary}">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-icon.png"><link rel="manifest" href="/manifest.json">
<style>${css}</style>
<main>
<div class="sea" aria-hidden="true">${waves}</div>
<div class="bill" aria-hidden="true"><div>${banknote("25000")}${banknote("5000", true)}</div></div>
<nav aria-label="City"><svg class="neck" aria-hidden="true"></svg>${data.cities
    .map((c, i) => `<button data-city="${c.id}" aria-pressed="${!i}"><span>${c.name}</span><b>${c.rate.toLocaleString("en-US")}</b>${scene(c.id)}</button>`)
    .join("")}</nav>
<div id="view">${view(data, null)}</div>
<section class="card convert">
  <h2>Convert</h2>
  <div class="fields">
    <label>US dollars<input id="usd" inputmode="decimal" autocomplete="off" value="100"></label>
    <label>Iraqi dinars<input id="iqd" inputmode="numeric" autocomplete="off" value="${lead.rate.toLocaleString("en-US")}"></label>
  </div>
</section>
<footer>Made by <a href="https://aryakurdo.site">Arya Kurdo</a></footer>
</main>
<script type="application/json" id="data">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>
<script>${inNotes}${view}${chart}${neck}${droplets}(${client})()</script>
</html>`;
}
