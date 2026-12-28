import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildData, metrics } from "../signals.mjs";
import { seal, open } from "../site/crypto.js";
import { advise, book, period, refreshPrices, DEFAULTS, planValue } from "../site/engine.js";
import { TEXT } from "../site/i18n.js";
import { fakeRaw } from "./fake.mjs";

const U = JSON.parse(readFileSync(new URL("../universe.json", import.meta.url)));
const make = o => buildData(fakeRaw(U, o), U);
const D = make();
const T = "2026-12-28";
const st = (log = [], settings = {}) => ({ settings: { ...DEFAULTS, ...settings }, log });
const go = (data, s, today = T) => { refreshPrices(data, s); return advise(data, s, today); };
const inn = (huf, date) => ({ id: "i" + date, type: "in", huf, date });
const buy = (sym, huf, date, fee = 0) => ({ id: "b" + sym + date, type: "buy", sym, huf, date, fee });

test("metrics leave out the latest month", () => {
  const c = Array.from({ length: 300 }, () => 100); c[299 - 21] = 150;
  const m = metrics(c);
  assert.ok(Math.abs(m.m12 - 0.5) < 1e-9 && Math.abs(m.m6 - 0.5) < 1e-9);
  assert.equal(metrics(c.slice(0, 200)), null);
});
test("ranking puts the steady riser first", () => {
  const d = make({ drift: { KO: 0.004 } });
  assert.equal(d.syms.KO.rank, 1); assert.equal(d.count, 50);
});
test("too many missing stocks stops the job", () => {
  const raw = fakeRaw(U); U.stocks.slice(0, 15).forEach(([s]) => delete raw[s]);
  assert.throws(() => buildData(raw, U));
});
test("encryption round trip and wrong password", async () => {
  const x = await seal({ a: 1 }, "correct horse battery");
  assert.deepEqual(await open(x, "correct horse battery"), { a: 1 });
  await assert.rejects(open(x, "wrong password 123"));
});
test("plan month", () => {
  assert.deepEqual(period("2026-12-28", 1), { start: "2026-12-01", next: "2027-01-01" });
  assert.deepEqual(period("2026-01-05", 15), { start: "2025-12-15", next: "2026-01-15" });
});
test("first month: one free 10,000 Ft ETF order", () => {
  const r = go(D, st());
  assert.equal(r.actions.length, 1);
  const a = r.actions[0];
  assert.deepEqual([a.type, a.sym, a.amount, a.fee, a.newMoney], ["buy", "VT", 10000, 0, 10000]);
});
test("after the free order there is nothing to do", () => {
  const r = go(D, st([inn(10000, "2026-12-10"), buy("VT", 10000, "2026-12-10")]));
  assert.equal(r.actions.length, 0); assert.equal(r.freeLeft, 0); assert.equal(r.notes.length, 1);
});
test("second month buys a top-10 stock, never the same sector twice", () => {
  const log = [inn(10000, "2026-11-10"), buy("VT", 10000, "2026-11-10")];
  const a = go(D, st(log)).actions[0], v = D.syms[a.sym];
  assert.ok(v.rank <= 10 && a.amount === 10000);
  const next = go(D, st([inn(20000, "2026-10-10"), buy("VT", 10000, "2026-10-10"), buy(a.sym, 10000, "2026-11-10")])).actions[0];
  assert.notEqual(D.syms[next.sym].s, v.s);
  assert.notEqual(go(D, st(log, { skipped: [a.sym] })).actions[0].sym, a.sym);
});
test("never suggests going over the limit", () => {
  const log = ["2026-08-03", "2026-09-03", "2026-10-05", "2026-11-03"].flatMap(d => [inn(10000, d), buy("VT", 10000, d)]);
  const r = go(D, st(log));
  assert.equal(r.actions.length, 0); assert.equal(r.book.added, 40000);
});
test("simulated year: added ≤ cap, cash ≥ 0, ≤ 1 order a month on Standard", () => {
  const s = st();
  for (let m = 0; m < 12; m++) {
    const today = `2026-${String(m + 1).padStart(2, "0")}-15`;
    const view = { ...D, asOf: today };
    const r = go(view, s, today);
    assert.ok(r.actions.length <= 1);
    for (const a of r.actions) {
      if (a.newMoney) s.log.push(inn(a.newMoney, today));
      s.log.push(a.type === "buy" ? buy(a.sym, a.amount, today, a.fee) : { id: "s" + m, type: "sell", sym: a.sym, huf: a.amount, fee: a.fee, pct: 100, date: today });
    }
    refreshPrices(view, s); const b = book(view, s);
    assert.ok(b.added <= 40000 && b.cash >= -1);
  }
});
test("broken trend: sells, but a plain dip or the ETF doesn't", () => {
  const d = make({ drift: { KO: 0.001 }, tail: { KO: -0.02, VT: -0.01 } });
  const r = go(d, st([inn(20000, "2026-08-03"), buy("VT", 10000, "2026-08-03"), buy("KO", 10000, "2026-08-03")]));
  assert.deepEqual(r.actions.map(a => [a.type, a.sym]), [["sell", "KO"]]);
});
test("sale waits when the free order is gone and the fee is too big", () => {
  const d = make({ tail: { KO: -0.02 } });
  const r = go(d, st([inn(20000, "2026-08-03"), buy("KO", 10000, "2026-08-03"), buy("VT", 10000, "2026-12-02")]));
  assert.equal(r.actions.length, 0); assert.equal(r.waiting[0].sym, "KO");
  assert.equal(go(d, st([inn(20000, "2026-08-03"), buy("KO", 10000, "2026-08-03"), buy("VT", 10000, "2026-12-02")], { plan: "Plus" })).actions[0].sym, "KO");
});
test("falling market: no new stocks", () => {
  const d = make({ tail: { VT: -0.01 } });
  const r = go(d, st([inn(10000, "2026-11-10"), buy("VT", 10000, "2026-11-10")]));
  assert.equal(r.actions[0].sym, "VT");
});
test("old prices give no suggestions", () => assert.equal(go(D, st(), "2027-01-20").actions.length, 0));
test("profit and partial sale arithmetic", () => {
  const s = st([inn(10000, "2026-06-01"), buy("VT", 9000, "2026-06-01", 300), { id: "x", type: "sell", sym: "VT", huf: 5000, fee: 0, pct: 50, date: "2026-12-01" }]);
  refreshPrices(D, s); const b = book(D, s);
  assert.equal(b.cash, 5700); assert.equal(b.realised[0].profit, 350); assert.equal(b.holdings[0].cost, 4650);
});
test("a split doesn't change the value", () => {
  const raw = fakeRaw(U), s = st([inn(10000, "2026-06-01"), buy("NVDA", 10000, "2026-06-01")]);
  const d1 = buildData(raw, U); refreshPrices(d1, s); const v1 = book(d1, s).total;
  raw.NVDA = raw.NVDA.map(r => ({ ...r, close: r.close / 10 }));
  const d2 = buildData(raw, U); refreshPrices(d2, s);
  assert.ok(Math.abs(book(d2, s).total - v1) < 0.01);
});
test("paid plan value", () => assert.deepEqual(planValue(D, "Plus"), { price: 1600, saves: 660 }));
test("alternatives: up to two, own sectors, all passing", () => {
  const a = go(D, st()).actions[0], v = a.alts.map(k => D.syms[k]);
  assert.ok(a.alts.length <= 2 && a.alts.length > 0 && !a.alts.includes(a.sym) && v.every(x => x.rank <= 10));
  assert.equal(new Set(v.map(x => x.s)).size, v.length);
});
test("every text used exists, in both languages with the same blanks", () => {
  for (const [k, e] of Object.entries(TEXT)) {
    assert.ok(e.length === 2 && e[0] && e[1], k);
    assert.deepEqual([...e[0].matchAll(/\{\d\}/g)].map(String).sort(), [...e[1].matchAll(/\{\d\}/g)].map(String).sort(), k);
  }
  for (const f of ["app.js", "engine.js"]) for (const [, k] of readFileSync(new URL("../site/" + f, import.meta.url), "utf8").matchAll(/\bt\("([^"]+)"/g)) assert.ok(TEXT[k], k);
  for (const [, , s] of U.stocks) assert.ok(TEXT[s], s);
});
