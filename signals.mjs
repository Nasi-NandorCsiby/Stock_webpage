// Turns raw daily closes into the numbers the page needs. No network code here.
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };

// Months are counted in trading days: 21 per month. The latest month is skipped,
// because very recent winners tend to dip back a little.
export function metrics(c) {
  const n = c.length - 1;
  if (n < 273 || c.slice(-274).some(x => x == null)) return null;
  const ret = [];
  for (let i = n - 251; i <= n; i++) ret.push(Math.log(c[i] / c[i - 1]));
  return {
    m6: c[n - 21] / c[n - 147] - 1,
    m12: c[n - 21] / c[n - 273] - 1,
    vol: std(ret) * Math.sqrt(252),
    ma200: mean(c.slice(-200)),
  };
}

// raw: { SYMBOL: [{date, close}, ...oldest first] }, including the core ETF and "USD/HUF"
export function buildData(raw, universe) {
  const core = universe.core.sym;
  if (!raw[core] || !raw["USD/HUF"]) throw new Error("World ETF or USD/HUF prices are missing, so nothing can be calculated");
  const dates = raw[core].map(r => r.date);

  // Line every series up with the ETF's trading days; carry the last price over short gaps.
  const align = rows => {
    let i = 0, last = null, lastDate = null;
    const out = dates.map(d => {
      while (i < rows.length && rows[i].date <= d) { last = rows[i].close; lastDate = rows[i].date; i++; }
      return last;
    });
    return { out, lastDate };
  };
  const asOf = dates.at(-1);
  const tooOld = d => !d || (Date.parse(asOf) - Date.parse(d)) / 864e5 > 5;

  const fx = align(raw["USD/HUF"]);
  if (tooOld(fx.lastDate)) throw new Error("USD/HUF rate is out of date");

  const syms = {};
  const coreC = align(raw[core]).out;
  const coreM = metrics(coreC);
  if (!coreM) throw new Error("Not enough world ETF history");
  syms[core] = { n: universe.core.name, s: "World", c: coreC, ...coreM };

  const missing = [], ranked = [];
  for (const [sym, n, s] of universe.stocks) {
    if (!raw[sym]?.length) { missing.push(sym); continue; }
    const a = align(raw[sym]);
    const m = tooOld(a.lastDate) ? null : metrics(a.out);
    if (!m) { missing.push(sym); continue; }
    syms[sym] = { n, s, c: a.out, ...m };
    ranked.push(syms[sym]);
  }
  if (ranked.length < universe.stocks.length * 0.8) throw new Error(`Only ${ranked.length} stocks had usable data; keeping yesterday's page`);

  // Score = average of the 6- and 12-month return, each divided by volatility and put on a common scale.
  const z = key => {
    const v = ranked.map(r => r[key] / r.vol), m = mean(v), sd = std(v) || 1;
    return v.map(x => Math.max(-3, Math.min(3, (x - m) / sd)));
  };
  const z6 = z("m6"), z12 = z("m12");
  ranked.forEach((r, i) => { r.score = (z6[i] + z12[i]) / 2; });
  [...ranked].sort((a, b) => b.score - a.score).forEach((r, i) => { r.rank = i + 1; });

  return { asOf, dates, fx: fx.out, core, buyAs: universe.core.buyAs, count: ranked.length, missing, syms };
}
