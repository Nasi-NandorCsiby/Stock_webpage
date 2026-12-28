// Invented prices, used only for tests.
export function fakeRaw(universe, { end = "2026-12-25", days = 600, drift = {}, tail = {} } = {}) {
  const dates = []; const d = new Date(end + "T12:00Z");
  while (dates.length < days) { if (d.getUTCDay() % 6) dates.unshift(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() - 1); }
  const raw = {}; let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
  const make = (p, mu, vol, crash = 0) => dates.map((date, i) => ({ date, close: (p *= 1 + mu + vol * rnd() + (i >= days - 60 ? crash : 0)) }));
  raw[universe.core.sym] = make(120, 0.0005, 0.012, tail.VT);
  raw["USD/HUF"] = dates.map(date => ({ date, close: 330 }));
  universe.stocks.forEach(([s], i) => { raw[s] = make(100, drift[s] ?? (25 - i) * 0.00005, 0.02, tail[s]); });
  return raw;
}
