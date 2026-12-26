import test from "node:test";
import assert from "node:assert/strict";
import { neck } from "../lib/droplets.js";

const card = (x, y = 0) => ({ x, y, w: 100, h: 110 });
const shapes = (path) => path.split("M").length - 1;

test("cards are two shapes when far apart and one when close", () => {
  assert.equal(shapes(neck(card(0), card(190), 100)), 2);
  assert.equal(shapes(neck(card(0), card(120), 100)), 1);
  assert.equal(shapes(neck(card(0), card(110, 120), 100)), 1); // corner to corner
  assert.equal(shapes(neck(card(0), card(40, 30), 100)), 1); // overlapping
});

test("no reach, no joining", () => {
  assert.equal(shapes(neck(card(0), card(110), 0)), 2);
});

test("the neck gets thinner as the cards part", () => {
  const thickness = (gap) => {
    const x = 100 + gap / 2;
    const ys = neck(card(0), card(100 + gap), 100).match(/-?[\d.]+ -?[\d.]+/g).map((p) => p.split(" ").map(Number)).filter((p) => Math.abs(p[0] - x) < 4).map((p) => p[1]);
    return Math.max(...ys) - Math.min(...ys);
  };
  assert.ok(thickness(15) > thickness(30) && thickness(30) > thickness(42));
});
