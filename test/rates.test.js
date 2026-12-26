import test from "node:test";
import assert from "node:assert/strict";
import { readPage, readPost, summarise } from "../lib/rates.js";

test("reads each city, and keeps the central bank's rate apart", () => {
  const post = "*100$=168,250 بغداد احمر*\n*100$=168,300 البصره احمر*\n100$=168,350 النجف احمر\n100$=168,450 هەولێر سوور\n100$=168,500 سلێمانی سوور\n100$=168,400 دهۆک سوور\nنرخی فەرمی بانکی مەرکەزی السعر الرسمي من البنك المركزي 100$=152,000 دینار";
  assert.deepEqual(readPost(post).map((q) => [q.city, q.rate]), [
    ["baghdad", 168250], ["basra", 168300], ["najaf", 168350], ["erbil", 168450],
    ["sulaymaniyah", 168500], ["duhok", 168400], ["official", 152000],
  ]);
});

test("ignores gold posts and impossible numbers", () => {
  assert.deepEqual(readPost("نرخی دۆلار لەسەر 168,750 حساب کراوە\nیەک ئۆنسی زێڕ=4125$\nعەیار 22=1,034,000"), []);
  assert.deepEqual(readPost("100$=16,825 هەولێر سوور\n1100$=168,250 هەولێر سوور"), []);
});

test("takes text and time out of the channel's HTML", () => {
  const html = '<div data-post="iraqborsa/7"><div class="tgme_widget_message_text js-message_text" dir="auto">100&#036;=168,250 <b>هەولێر</b> سوور<br/>x</div><time datetime="2026-12-24T09:59:20+00:00" class="time">';
  assert.deepEqual(readPage(html), [{ id: 7, time: Date.parse("2026-12-24T09:59:20Z"), text: "100$=168,250 هەولێر سوور\nx" }]);
});

test("current rate survives duplicates, disorder and a typo", () => {
  const post = (id, hour, rate) => ({ id, time: hour * 3_600_000, text: `100$=${rate} هەولێر سوور` });
  const { cities } = summarise([post(3, 30, "168,300"), post(1, 0, "168,000"), post(2, 10, "168,000"), post(3, 30, "168,300"), post(4, 31, "186,300")]);
  assert.equal(cities[0].rate, 168300);
  assert.equal(cities[0].change, 300);
  assert.equal(cities[0].history.length, 2);
});

test("5,000-note prices: real while fresh, otherwise only the gap is known", () => {
  const both = (id, day, five, usual) => ({ id, time: day * 86_400_000, text: `100$=${five} هەولێر پێنجی\n100$=${usual} هەولێر سوور` });
  const fresh = summarise([both(1, 1, "168,150", "168,000")]);
  assert.equal(fresh.cities[0].rate, 168000);
  assert.equal(fresh.cities[0].five.rate, 168150);
  const old = summarise([both(1, 1, "168,150", "168,000"), { id: 2, time: 80 * 86_400_000, text: "100$=169,000 هەولێر سوور" }]);
  assert.equal(old.cities[0].five, null);
  assert.deepEqual(old.fives, { gap: 150, last: 86_400_000 });
});
