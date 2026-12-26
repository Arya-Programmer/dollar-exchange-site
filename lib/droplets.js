// City cards that behave like water droplets (the "gooey" or "metaball" effect). Drag one
// near another and they bulge, join, and pinch apart again. Both functions are copied into
// the page as text, so they may only use their arguments and each other.

/**
 * SVG path around two cards, joined by a liquid neck when they are close.
 * Cards are {x, y, w, h}; `reach` is how far apart they start to pull on each other.
 */
export function neck(a, b, reach) {
  const CORNER = 22, CELL = 5, SPREAD = 48;
  const between = (p, size, q, other) => (Math.max(p, q) + Math.min(p + size, q + other)) / 2;
  const cx = between(a.x, a.w, b.x, b.w), cy = between(a.y, a.h, b.y, b.h);

  // Distance from a point to a rounded card: negative inside, positive outside.
  const distance = (c, x, y) => {
    const dx = Math.abs(x - c.x - c.w / 2) - c.w / 2 + CORNER, dy = Math.abs(y - c.y - c.h / 2) - c.h / 2 + CORNER;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - CORNER;
  };
  // The two distances melt together, most of all where the cards face each other. That is
  // what makes the neck thin out in the middle instead of vanishing all at once.
  const field = (x, y) => {
    const da = distance(a, x, y), db = distance(b, x, y);
    const pull = reach * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * SPREAD ** 2));
    const melt = Math.max(pull - Math.abs(da - db), 0);
    return Math.min(da, db) - (melt ? (melt * melt) / (4 * pull) : 0);
  };

  // Marching squares: sample a grid, then follow the line where the field crosses zero.
  const left = Math.min(a.x, b.x) - 2 * CELL, top = Math.min(a.y, b.y) - 2 * CELL;
  const cols = Math.ceil((Math.max(a.x + a.w, b.x + b.w) - left) / CELL) + 3;
  const rows = Math.ceil((Math.max(a.y + a.h, b.y + b.h) - top) / CELL) + 3;
  const grid = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) grid[j * cols + i] = field(left + i * CELL, top + j * CELL);

  const next = new Map(), at = new Map();
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const o = j * cols + i, corners = [o, o + 1, o + cols + 1, o + cols];
      const crossings = [];
      for (let s = 0; s < 4; s++) {
        const p = corners[s], q = corners[(s + 1) % 4];
        if (grid[p] < 0 === grid[q] < 0) continue;
        const low = Math.min(p, q), high = Math.max(p, q), key = low * 2 + (high - low === 1 ? 0 : 1);
        if (!at.has(key)) {
          const t = grid[low] / (grid[low] - grid[high]);
          at.set(key, [left + ((low % cols) + (key % 2 ? 0 : t)) * CELL, top + (Math.floor(low / cols) + (key % 2 ? t : 0)) * CELL]);
        }
        crossings.push({ key, leaving: grid[p] < 0 });
      }
      crossings.forEach((c, n) => c.leaving && next.set(c.key, crossings[(n + 1) % crossings.length].key));
    }
  }

  let path = "";
  while (next.size) {
    const loop = [];
    for (let key = next.keys().next().value; next.has(key); ) {
      loop.push(at.get(key));
      const following = next.get(key);
      next.delete(key);
      key = following;
    }
    const middle = (p, q) => `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
    path += `M${middle(loop.at(-1), loop[0])}`;
    loop.forEach((p, n) => (path += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${middle(p, loop[(n + 1) % loop.length])}`));
    path += "Z";
  }
  return path;
}

/** Makes the cards in `nav` draggable. `.neck` inside it is where the joins are drawn. */
export function droplets(nav) {
  const REACH = 100;
  const cards = [...nav.querySelectorAll("button")];
  const layer = nav.querySelector(".neck");
  const still = matchMedia("(prefers-reduced-motion:reduce)");
  const moving = new Map(); // card -> where it is, how fast it goes, where it is pulled to
  let press = null, held = null, last = 0, dragged = false;

  const place = (card) => {
    const m = moving.get(card);
    return { x: card.offsetLeft + (m?.x ?? 0), y: card.offsetTop + (m?.y ?? 0), w: card.offsetWidth, h: card.offsetHeight };
  };
  const colour = (card) => (card.getAttribute("aria-pressed") === "true" ? "var(--deep)" : "var(--card)");

  const paint = () => {
    const wet = new Set(), done = new Set();
    let art = "";
    for (const [card, m] of moving) {
      done.add(card);
      card.style.translate = `${m.x}px ${m.y}px`;
      const a = place(card);
      // No pull at home, so cards at rest stay apart and nothing jumps when a drag begins.
      const reach = REACH * Math.min(1, Math.hypot(m.x, m.y) / 40);
      for (const other of cards) {
        if (done.has(other)) continue;
        const b = place(other);
        const gapX = Math.max(a.x - b.x - b.w, b.x - a.x - a.w, 0), gapY = Math.max(a.y - b.y - b.h, b.y - a.y - a.h, 0);
        if (reach < 1 || Math.hypot(gapX, gapY) >= reach) continue;
        wet.add(card).add(other);
        const from = colour(card), to = colour(other);
        let fill = from;
        if (from !== to) {
          // Two colours run into each other across the neck.
          const id = `mix${wet.size}${cards.indexOf(other)}`;
          const ax = a.x + a.w / 2, ay = a.y + a.h / 2, dx = b.x + b.w / 2 - ax, dy = b.y + b.h / 2 - ay;
          art += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${ax + dx * 0.35}" y1="${ay + dy * 0.35}" x2="${ax + dx * 0.65}" y2="${ay + dy * 0.65}"><stop style="stop-color:${from}"/><stop offset="1" style="stop-color:${to}"/></linearGradient>`;
          fill = `url(#${id})`;
        }
        art += `<path style="fill:${fill}" d="${neck(a, b, reach)}"/>`;
      }
    }
    layer.innerHTML = art;
    for (const card of cards) card.classList.toggle("wet", wet.has(card) || moving.has(card));
  };

  const step = (now) => {
    const dt = Math.min((now - last) / 1000, 0.032) / 4;
    last = now;
    for (const [card, m] of moving) {
      const [stiff, drag] = card === held ? [700, 46] : [240, 15]; // firm in the hand, wobbly on the way home
      for (let i = 0; i < 4; i++) {
        m.vx += ((m.toX - m.x) * stiff - m.vx * drag) * dt;
        m.vy += ((m.toY - m.y) * stiff - m.vy * drag) * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      }
      const home = Math.hypot(m.x, m.y) < 0.3 && Math.hypot(m.vx, m.vy) < 4;
      if (card !== held && (home || still.matches)) {
        moving.delete(card);
        card.style.translate = card.style.zIndex = "";
      }
    }
    paint();
    if (moving.size) requestAnimationFrame(step);
  };

  const pick = () => {
    clearTimeout(press.timer);
    held = press.card;
    dragged = true;
    try { held.setPointerCapture(press.id); } catch {}
    if (!moving.size) {
      last = performance.now();
      requestAnimationFrame(step);
    }
    const m = moving.get(held) ?? { x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0 };
    moving.set(held, m);
    press.fromX = press.x - m.x;
    press.fromY = press.y - m.y;
    for (const card of cards) card.style.zIndex = card === held ? 2 : moving.has(card) ? 1 : "";
  };
  const drop = () => {
    if (!press) return;
    clearTimeout(press.timer);
    if (held) Object.assign(moving.get(held), { toX: 0, toY: 0 });
    press = held = null;
  };

  nav.addEventListener("pointerdown", (e) => {
    const card = e.target.closest("button");
    if (!card || press || e.button) return;
    dragged = false;
    press = { card, id: e.pointerId, x: e.clientX, y: e.clientY };
    // On a touch screen an up or down swipe still scrolls the page. Swipe sideways, or
    // hold for a moment, to pick a card up.
    if (e.pointerType !== "mouse") press.timer = setTimeout(pick, 220);
  });
  addEventListener("pointermove", (e) => {
    if (e.pointerId !== press?.id) return;
    const dx = Math.abs(e.clientX - press.x), dy = Math.abs(e.clientY - press.y);
    if (!held && (e.pointerType === "mouse" ? dx + dy > 5 : dx > 8 && dx > dy)) pick();
    if (held) Object.assign(moving.get(held), { toX: e.clientX - press.fromX, toY: e.clientY - press.fromY });
  });
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, (e) => e.pointerId === press?.id && drop());
  nav.addEventListener("touchmove", (e) => held && e.preventDefault(), { passive: false });
  nav.addEventListener("contextmenu", (e) => held && e.preventDefault());
  // Letting go of a dragged card is not a tap on it.
  nav.addEventListener("click", (e) => {
    if (dragged) e.stopPropagation(), e.preventDefault();
    dragged = false;
  }, true);
}
