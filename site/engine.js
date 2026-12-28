// All decisions are made here. Pure functions: data + your records in, suggestions out.
export const PLANS = {
  Standard: { free: 1, price: 0 }, Plus: { free: 3, price: 1600 }, Premium: { free: 5, price: 3000 },
  Metal: { free: 10, price: 4800 }, Ultra: { free: 10, price: 19500 },
};
export const DEFAULTS = {
  plan: "Standard", renewDay: 1, cap: 40000, topUp: 10000, slots: 3, useCore: true,
  dropPct: 15, maxFeePct: 1, skipped: [],
};
const MIN_ORDER = 5000, FULL_ORDER = 10000, TOP = 10, STALE_DAYS = 7;

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayIso = () => iso(new Date());

// The current Revolut plan month: free orders reset on renewDay.
export function period(today, renewDay) {
  const [y, m, d] = today.split("-").map(Number);
  const start = new Date(y, m - 1 - (d < renewDay ? 1 : 0), renewDay);
  return { start: iso(start), next: iso(new Date(start.getFullYear(), start.getMonth() + 1, renewDay)) };
}

// Last close on or before a date; -1 if the date is older than our price history.
function indexAt(dates, date) {
  let i = dates.length - 1;
  while (i >= 0 && dates[i] > date) i--;
  return i;
}
// Price in HUF, so currency moves are included.
export function hufPrice(data, sym, date) {
  const i = date ? indexAt(data.dates, date) : data.dates.length - 1;
  const c = data.syms[sym]?.c[i], fx = data.fx[i];
  return c && fx ? c * fx : null;
}
export const feeHuf = (data, amount) => Math.ceil(Math.max(data.fx.at(-1), amount * 0.0025));   // greater of $1 and 0.25%

// Remember the buy price while the date is still inside the price history (also absorbs stock splits).
export function refreshPrices(data, state) {
  for (const e of state.log) {
    const sym = e.type === "in" || e.type === "out" ? data.core : e.sym;
    const p = hufPrice(data, sym, e.date);
    if (p) e.px = p;
  }
}

// Replays your log into cash, holdings and profit.
export function book(data, state) {
  let cash = 0, added = 0, takenOut = 0, benchUnits = 0;
  const held = {}, realised = [];
  const order = { in: 0, sell: 1, buy: 2, out: 3 };
  const log = [...state.log].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : order[a.type] - order[b.type]);
  for (const e of log) {
    if (e.type === "in") { cash += e.huf; added += e.huf; benchUnits += e.huf / e.px; }
    if (e.type === "out") { cash -= e.huf; takenOut += e.huf; benchUnits -= e.huf / e.px; }
    if (e.type === "buy") {
      const h = held[e.sym] ??= { units: 0, cost: 0 };
      h.units += e.huf / e.px; h.cost += e.huf + e.fee; cash -= e.huf + e.fee;
    }
    if (e.type === "sell") {
      const h = held[e.sym]; if (!h) continue;
      const part = e.pct / 100, cost = h.cost * part;
      realised.push({ id: e.id, date: e.date, sym: e.sym, profit: e.huf - e.fee - cost });
      cash += e.huf - e.fee; h.units *= 1 - part; h.cost -= cost;
      if (e.pct >= 100) delete held[e.sym];
    }
  }
  const holdings = Object.entries(held).map(([sym, h]) => {
    const p = hufPrice(data, sym);
    const value = p ? h.units * p : h.cost;
    return { sym, cost: h.cost, value, priced: !!p, gain: value / h.cost - 1 };
  }).sort((a, b) => b.value - a.value);
  const total = cash + holdings.reduce((s, h) => s + h.value, 0);
  return { cash, added, takenOut, holdings, total, realised, profit: total + takenOut - added,
    benchProfit: benchUnits * (hufPrice(data, data.core) ?? 0) + takenOut - added };
}

const last = v => v.c.at(-1);
export const trendUp = v => last(v) > v.ma200;
const pct = x => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(0)}%`;

export function sellReasons(data, h, s) {
  const v = data.syms[h.sym];
  if (!v || h.sym === data.core) return { sell: false, why: [], watch: null };
  const down = !trendUp(v), low = v.rank > data.count / 2, dropped = h.gain <= -s.dropPct / 100;
  const why = [];
  if (down) why.push("Its price fell below its 200-day average, so the upward trend has broken.");
  if (low) why.push(`It dropped to number ${v.rank} of ${data.count} in the ranking.`);
  if (dropped) why.push(`It is ${pct(h.gain)} since you bought it.`);
  const sell = down && (low || dropped);
  const watch = sell || !why.length ? null : why.join(" ");
  return { sell, why, watch };
}

export function advise(data, state, today) {
  const s = { ...DEFAULTS, ...state.settings }, b = book(data, state);
  const per = period(today, s.renewDay);
  const isOrder = e => e.type === "buy" || e.type === "sell";
  const used = state.log.filter(e => isOrder(e) && e.date >= per.start && e.date < per.next).length;
  let free = Math.max(0, PLANS[s.plan].free - used);
  const freeLeft = free, actions = [], waiting = [], notes = [];
  const result = () => ({ actions, waiting, notes, freeLeft, period: per, book: b, settings: s });

  const age = (Date.parse(today) - Date.parse(data.asOf)) / 864e5;
  if (age > STALE_DAYS) { notes.push(`Prices are ${Math.floor(age)} days old, so there are no suggestions. Check that the nightly job on GitHub is still running.`); return result(); }

  // A free order if one is left, otherwise a paid one if the fee is small enough. null = not worth it now.
  const orderFee = amount => {
    if (free > 0) { free--; return 0; }
    const f = feeHuf(data, amount);
    return f / amount * 100 <= s.maxFeePct ? f : null;
  };

  // 1. Sells come first.
  let cash = b.cash;
  const held = new Map(b.holdings.map(h => [h.sym, h.value]));
  for (const h of b.holdings) {
    if (!h.priced) { notes.push(`${h.sym} is no longer in the scanned list, so it gets no suggestions.`); continue; }
    const r = sellReasons(data, h, s);
    if (!r.sell) continue;
    const fee = orderFee(h.value);
    if (fee === null) { waiting.push({ type: "sell", sym: h.sym, amount: h.value, fee: feeHuf(data, h.value), why: r.why }); continue; }
    actions.push({ type: "sell", sym: h.sym, amount: h.value, fee, why: r.why });
    cash += h.value - fee; held.delete(h.sym);
  }
  // If a sale is waiting for a free order, don't spend anything on buying.
  if (waiting.length) return result();

  // 2. Buys, using cash plus this month's top-up.
  const addedNow = state.log.some(e => e.type === "in" && e.date >= per.start && e.date < per.next);
  let fresh = addedNow ? 0 : Math.max(0, Math.min(s.topUp, s.cap - b.added));
  const marketUp = trendUp(data.syms[data.core]);
  const skip = new Set(s.skipped);
  const coreV = data.syms[data.core];

  const pick = (room) => {
    if (room && s.useCore && !held.has(data.core))
      return { sym: data.core, why: ["It spreads your money over thousands of companies, so one bad stock hurts less.", "The app keeps one slot for it and never suggests selling it because of a dip."] };
    if (room && marketUp) {
      const sectors = new Set([...held.keys()].map(k => data.syms[k]?.s));
      const best = Object.entries(data.syms)
        .filter(([k, v]) => v.rank && v.rank <= TOP && v.m12 > 0 && trendUp(v) && !held.has(k) && !skip.has(k) && !sectors.has(v.s))
        .sort((x, y) => x[1].rank - y[1].rank)[0];
      if (best) {
        const [sym, v] = best;
        return { sym, why: [`Number ${v.rank} of ${data.count} for steady growth: ${pct(v.m12)} over 12 months, ${pct(v.m6)} over 6 (latest month left out).`,
          "Its price is above its 200-day average, so the trend is still up.", `You hold nothing else in ${v.s}.`] };
      }
    }
    if (room && !marketUp && !s.useCore) return null;
    const why = room ? (marketUp ? "No new stock passes all the checks right now." : "The world market is below its 200-day average, so the app isn't adding new stocks.") : "All your slots are full, so this evens out your smallest healthy position.";
    const ok = [...held].filter(([k]) => k === data.core || (!room && data.syms[k] && trendUp(data.syms[k]) && data.syms[k].rank <= data.count / 2))
      .sort((x, y) => x[1] - y[1])[0];
    return ok ? { sym: ok[0], why: [why] } : null;
  };

  while (true) {
    const available = cash + fresh;
    if (available < MIN_ORDER) break;
    const total = available + [...held.values()].reduce((x, y) => x + y, 0);
    let amount = Math.min(available, Math.max(total / s.slots, FULL_ORDER));
    if (available - amount < MIN_ORDER) amount = available;
    const p = pick(held.size < s.slots);
    if (!p) break;
    const fee = orderFee(amount);
    if (fee === null) break;
    amount = Math.floor(amount - fee);
    const newMoney = Math.max(0, Math.ceil(amount + fee - cash));
    actions.push({ type: "buy", ...p, amount, fee, newMoney });
    cash = Math.max(0, cash - amount - fee); fresh -= newMoney;
    held.set(p.sym, (held.get(p.sym) ?? 0) + amount);
    if (actions.length >= 10) break;
  }

  if (!actions.length) {
    if (freeLeft === 0 && cash + fresh >= MIN_ORDER) notes.push(`Your free orders are used up. A paid order would cost too much at this size, so wait until ${per.next}.`);
    else if (cash + fresh < MIN_ORDER) notes.push(b.added >= s.cap ? "Your holdings look fine and your money is invested." : "There isn't enough cash for a sensible order this month.");
    else notes.push("Nothing passes all the checks, so holding cash is the plan for now.");
  }
  return result();
}

// Is a paid plan worth it for trading alone?
export function planValue(data, plan) {
  const extra = PLANS[plan].free - PLANS.Standard.free;
  return { price: PLANS[plan].price, saves: Math.round(extra * data.fx.at(-1)) };
}
