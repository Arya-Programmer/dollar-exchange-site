// Reads market rates from the public web preview of the @iraqborsa Telegram channel.
// Every rate is in dinars per 100 US dollars, the way the market quotes it.

const CHANNEL = "https://t.me/s/iraqborsa";
const OLDER_PAGES = 6; // 20 posts each, about three days together
const DAY = 86_400_000;

export const CITIES = [
  { id: "sulaymaniyah", name: "Sulaymaniyah", local: "سلێمانی", spellings: ["سلێمانی", "السليمانية", "سليمانية"] },
  { id: "erbil", name: "Erbil", local: "هەولێر", spellings: ["هەولێر", "اربيل"] },
  { id: "duhok", name: "Duhok", local: "دهۆک", spellings: ["دهۆک", "دهوك"] },
  { id: "baghdad", name: "Baghdad", local: "بغداد", spellings: ["بغداد", "بەغدا", "بەغداد"] },
  { id: "basra", name: "Basra", local: "البصرة", spellings: ["البصرة", "بصرة", "بەسرە"] },
  { id: "najaf", name: "Najaf", local: "النجف", spellings: ["النجف", "نجف", "نەجەف"] },
];

// Kurdish and Arabic keyboards produce different letters for the same name.
const fold = (text) =>
  text
    .replace(/[يىێ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[هة]/g, "ە")
    .replace(/[أإآ]/g, "ا")
    .replace(/[ۆؤ]/g, "و")
    .replace(/[\u0640\u200b-\u200f\u064b-\u0652]/g, "");

const CITY_BY_WORD = new Map(CITIES.flatMap((c) => c.spellings.map((s) => [fold(s), c.id])));
const FIVES = /خمسات|پێنجی/; // 5,000-dinar notes trade at a different price

/** Quotes in one post. The channel also posts gold prices, so only `100$=` counts. */
export function readPost(text) {
  const quotes = [];
  for (const line of text.replaceAll("*", "").split("\n")) {
    const match = line.match(/(?<!\d)100\s*\$\s*=\s*([\d,]+)(.*)/);
    if (!match) continue;
    const rate = Number(match[1].replaceAll(",", ""));
    if (rate < 100_000 || rate > 300_000) continue; // a missing comma or an extra digit
    const words = fold(match[2]).split(/[^\p{L}]+/u);
    const city = words.map((w) => CITY_BY_WORD.get(w)).find(Boolean);
    if (city && !FIVES.test(line)) quotes.push({ city, rate });
    else if (words.includes(fold("دینار"))) quotes.push({ city: "official", rate });
  }
  return quotes;
}

/** Posts on one page of the channel preview. */
export function readPage(html) {
  return html.split('data-post="iraqborsa/').slice(1).flatMap((block) => {
    const id = parseInt(block, 10);
    const time = Date.parse(block.match(/<time datetime="([^"]+)"/)?.[1]);
    const body = block.match(/js-message_text"[^>]*>([\s\S]*?)<\/div>/)?.[1];
    if (!id || !time) return [];
    const text = (body ?? "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&#0?36;/g, "$");
    return [{ id, time, text }];
  });
}

/** Current rate and history per city, from posts in any order. */
export function summarise(posts) {
  const series = {};
  const ordered = [...new Map(posts.map((p) => [p.id, p])).values()].sort((a, b) => a.id - b.id);
  const newest = ordered.at(-1)?.time ?? 0;
  for (const post of ordered) {
    if (newest - post.time > 30 * DAY) continue;
    for (const { city, rate } of readPost(post.text)) (series[city] ??= []).push([post.time, rate]);
  }

  const cities = CITIES.flatMap(({ id, name, local }) => {
    const all = series[id];
    if (!all) return [];
    // A number far from the rest is a typing mistake, even when it looks like a rate.
    const middle = all.map((q) => q[1]).sort((a, b) => a - b)[all.length >> 1];
    const points = all.filter((q) => Math.abs(q[1] - middle) <= middle / 10);
    const [time, rate] = points.at(-1);
    const before = points.findLast((q) => q[0] <= time - DAY);
    // Only the changes are kept: the chart is a step line, so repeats add nothing.
    const history = points.filter((q, i) => i === 0 || i === points.length - 1 || q[1] !== points[i - 1][1]);
    return [{ id, name, local, rate, time, change: before ? rate - before[1] : null, history }];
  });
  return { cities, official: series.official?.at(-1)[1] ?? null };
}

async function fetchPosts(query = "") {
  const response = await fetch(CHANNEL + query, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Telegram answered ${response.status}`);
  return readPage(await response.text());
}

export async function loadRates() {
  const latest = await fetchPosts();
  if (!latest.length) throw new Error("The channel page had no posts");
  const first = Math.min(...latest.map((p) => p.id));
  // Older pages give the history. The searches find cities that are quoted less often.
  // Losing any of these makes the page thinner, not wrong.
  const more = await Promise.allSettled([
    ...Array.from({ length: OLDER_PAGES }, (_, i) => fetchPosts(`?before=${first - i * 20}`)),
    ...["سلێمانی", "بغداد"].map((city) => fetchPosts(`?q=${encodeURIComponent(city)}`)),
  ]);
  const data = summarise([...latest, ...more.flatMap((r) => r.value ?? [])]);
  if (!data.cities.length) throw new Error("No rates found in the channel");
  return { ...data, checked: Date.now() };
}
