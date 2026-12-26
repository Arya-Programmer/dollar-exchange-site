// The whole page. `view` and `chart` run on the server for the first paint and, copied
// into the page as text, in the browser when the city or the data changes. So they may
// only use their arguments, each other, and browser-safe globals.

function view(data, id) {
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
  <p>dinars for $100</p>
  ${change}
  <p class="time">Last price ${when(city.time)}</p>
</section>
<nav aria-label="City">${data.cities
    .map((c) => `<button data-city="${c.id}" aria-pressed="${c === city}"><span>${c.name}</span><b>${n(c.rate)}</b></button>`)
    .join("")}</nav>
<section class="card">
  <h2>Recent prices in ${city.name}</h2>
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
  const W = 600, H = 180, L = 84, R = 10, T = 12, B = 26;
  const t0 = points[0][0], t1 = points.at(-1)[0];
  const rates = points.map((p) => p[1]);
  const lo = Math.min(...rates), hi = Math.max(...rates), pad = (hi - lo) * 0.1 || 100;
  const x = (t) => +(L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R)).toFixed(1);
  const y = (r) => +(T + ((hi + pad - r) / (hi - lo + 2 * pad)) * (H - T - B)).toFixed(1);
  const path = points.map(([t, r], i) => (i ? `H${x(t)}V${y(r)}` : `M${x(t)} ${y(r)}`)).join("");
  const day = (t) => new Date(t).toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad", day: "numeric", month: "short" });
  const line = (r) => `<line x1="${L}" x2="${W - R}" y1="${y(r)}" y2="${y(r)}"/><text x="${L - 8}" y="${y(r) + 4}" text-anchor="end">${r.toLocaleString("en-US")}</text>`;
  const dots = points.map(([t, r]) => `${x(t)},${y(r)}`).join(" ");
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Price from ${day(t0)} to ${day(t1)}, between ${lo.toLocaleString("en-US")} and ${hi.toLocaleString("en-US")}" data-dots="${dots}">
${line(lo)}${hi > lo ? line(hi) : ""}
<text x="${L}" y="${H - 6}">${day(t0)}</text>${day(t0) === day(t1) ? "" : `<text x="${W - R}" y="${H - 6}" text-anchor="end">${day(t1)}</text>`}
<path d="${path}"/><circle r="4" cx="${x(t1)}" cy="${y(rates.at(-1))}"/></svg><output hidden></output></div>`;
}

function client() {
  const $ = (s) => document.querySelector(s);
  let data = JSON.parse($("#data").textContent);
  let id = null;
  try { id = localStorage.city; } catch {}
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

  const draw = () => {
    const open = $("details")?.open;
    $("#view").innerHTML = view(data, id);
    $("details").open = open;
    convert();
  };
  const app = $("#view");
  app.onclick = (e) => {
    const button = e.target.closest("[data-city]");
    if (!button) return;
    id = button.dataset.city;
    try { localStorage.city = id; } catch {}
    draw();
    $(`[data-city="${id}"]`).focus();
  };

  // Chart readout: the price in force at the pointer.
  app.onpointermove = app.onpointerdown = (e) => {
    const svg = e.target.closest?.("svg"), out = $(".chart output");
    if (!out) return;
    if (!svg) return void (out.hidden = true);
    const box = svg.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * 600;
    const dots = svg.dataset.dots.split(" ").map((d) => d.split(",").map(Number));
    const i = Math.max(0, dots.findLastIndex((d) => d[0] <= at));
    const [t, r] = city().history[i];
    svg.querySelector("circle").setAttribute("cx", dots[i][0]);
    svg.querySelector("circle").setAttribute("cy", dots[i][1]);
    out.textContent = `${r.toLocaleString("en-US")} · ${new Date(t).toLocaleString("en-GB", { timeZone: "Asia/Baghdad", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
    out.hidden = false;
  };
  app.onpointerleave = () => { const out = $(".chart output"); if (out) out.hidden = true; };

  // The edge may hand over an older copy while it fetches a new one, so ask again.
  const refresh = async () => {
    if (document.hidden || Date.now() - data.checked < 60000) return;
    try {
      const text = await (await fetch("/")).text();
      const fresh = JSON.parse(new DOMParser().parseFromString(text, "text/html").querySelector("#data").textContent);
      if (fresh.checked > data.checked) { data = fresh; draw(); }
    } catch {}
  };
  setTimeout(refresh, 4000);
  setInterval(refresh, 60000);
  document.addEventListener("visibilitychange", refresh);

  if (id && id !== data.cities[0].id) draw(); else convert();
}

const css = `
:root{color-scheme:light dark;--bg:#f6f4f2;--card:#fff;--ink:#241c1e;--dim:#6b5f62;--line:#e4dedb;--red:#c93a54}
@media(prefers-color-scheme:dark){:root{--bg:#141112;--card:#201b1d;--ink:#f3eeec;--dim:#b3a7a9;--line:#3a3235;--red:#e7728c}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:640px;margin:auto;padding:16px;display:grid;gap:16px}
#view{display:grid;gap:16px}
.note{color:#fff;border-radius:20px;padding:24px;background:linear-gradient(100deg,#a82b42 35%,#a82b42cc),url(/note.webp) center/cover #a82b42}
h1{font-size:20px}h1 span{font-weight:400;margin-inline-start:6px}
.rate{font-size:clamp(52px,17vw,84px);font-weight:800;line-height:1.1;letter-spacing:-.03em}
.change{margin-top:12px;font-weight:700}.change span{font-weight:400}.time{font-size:14px}
nav{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
button{font:inherit;color:inherit;text-align:start;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}
button span{display:block;font-size:13px;color:var(--dim)}
button[aria-pressed=true]{border-color:var(--red);box-shadow:inset 0 0 0 1px var(--red)}
:focus-visible{outline:2px solid var(--red);outline-offset:2px}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px}
h2{font-size:16px;margin-bottom:12px}
.convert{display:grid;grid-template-columns:1fr 1fr;gap:12px}
label{font-size:14px;color:var(--dim);min-width:0}
input{display:block;width:100%;margin-top:4px;font:600 20px system-ui;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px}
.chart{position:relative}svg{display:block;width:100%;touch-action:pan-y}
svg text{font-size:13px;fill:var(--dim)}svg line{stroke:var(--line)}
svg path{fill:none;stroke:var(--red);stroke-width:2;stroke-linejoin:round}svg circle{fill:var(--red);stroke:var(--card);stroke-width:2}
output{position:absolute;top:-34px;right:0;background:var(--ink);color:var(--card);font-size:13px;padding:4px 8px;border-radius:8px;pointer-events:none}
details{margin-top:12px;font-size:14px}summary{cursor:pointer;color:var(--dim)}
table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:start;padding:6px 0;border-bottom:1px solid var(--line)}th:last-child,td:last-child{text-align:end}
.official,footer{color:var(--dim);font-size:14px;text-align:center}.official b{color:var(--ink)}a{color:inherit}
@media(max-width:420px){svg text{font-size:19px}}`;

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
<div id="view">${view(data, null)}</div>
<section class="card">
  <h2>Convert</h2>
  <div class="convert">
    <label>US dollars<input id="usd" inputmode="decimal" autocomplete="off" value="100"></label>
    <label>Iraqi dinars<input id="iqd" inputmode="numeric" autocomplete="off" value="${lead.rate.toLocaleString("en-US")}"></label>
  </div>
</section>
<footer>Market selling prices from <a href="https://t.me/iraqborsa">@iraqborsa</a> on Telegram. Times are Baghdad time.</footer>
</main>
<script type="application/json" id="data">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>
<script>${view}${chart}(${client})()</script>
</html>`;
}
