// Nightly job: download daily prices, calculate signals, write one encrypted file for the page.
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { buildData } from "./signals.mjs";
import { seal } from "./site/crypto.js";

const { TWELVE_DATA_KEY, PAGE_PASSWORD } = process.env;
if (!TWELVE_DATA_KEY) throw new Error("Secret TWELVE_DATA_KEY is missing");
if (!PAGE_PASSWORD || PAGE_PASSWORD.length < 12) throw new Error("Secret PAGE_PASSWORD is missing or shorter than 12 characters");

const universe = JSON.parse(await readFile("universe.json", "utf8"));
const symbols = [universe.core.sym, "USD/HUF", ...universe.stocks.map(s => s[0])];
const PER_MINUTE = 8;           // free plan limit
const sleep = s => new Promise(r => setTimeout(r, s * 1000));

async function getBatch(batch) {
  const url = new URL("https://api.twelvedata.com/time_series");
  url.search = new URLSearchParams({ symbol: batch.join(","), interval: "1day", outputsize: "600" });
  for (let attempt = 1; ; attempt++) {
    let problem;
    try {
      const res = await fetch(url, { headers: { Authorization: `apikey ${TWELVE_DATA_KEY}` }, signal: AbortSignal.timeout(60000) });
      const json = await res.json();
      if (json.code === 401) throw Object.assign(new Error("Twelve Data rejected the API key"), { fatal: true });
      const parts = batch.length === 1 ? { [batch[0]]: json } : json;
      if (json.code !== 429 && !batch.some(s => parts[s]?.code === 429) && res.status < 500) return parts;
      problem = json.message ?? `HTTP ${res.status}`;
    } catch (e) { if (e.fatal) throw e; problem = e.message; }
    if (attempt === 4) throw new Error(`Twelve Data kept failing: ${problem}`);
    console.log(`Retrying in 65 s (${problem})`);
    await sleep(65);
  }
}

const raw = {};
for (let i = 0; i < symbols.length; i += PER_MINUTE) {
  if (i) await sleep(62);
  const batch = symbols.slice(i, i + PER_MINUTE);
  const parts = await getBatch(batch);
  for (const s of batch) {
    const values = parts[s]?.values;
    if (!values) { console.log(`No data for ${s}: ${parts[s]?.message ?? "unknown reason"}`); continue; }
    raw[s] = values.map(v => ({ date: v.datetime.slice(0, 10), close: Number(v.close) }))
      .filter(v => v.close > 0).sort((a, b) => a.date < b.date ? -1 : 1);
  }
  console.log(`${Math.min(i + PER_MINUTE, symbols.length)}/${symbols.length} downloaded`);
}

const data = buildData(raw, universe);
await writeFile("site/data.enc", await seal(data, PAGE_PASSWORD));

// Once a month, keep the ranking so you can look back at how past picks did.
const month = `history/${data.asOf.slice(0, 7)}.txt`;
if (!existsSync(month)) {
  const list = Object.entries(data.syms).filter(([, v]) => v.rank).sort((a, b) => a[1].rank - b[1].rank);
  await writeFile(month, `Ranking on ${data.asOf}\n` + list.map(([s, v]) => `${v.rank}. ${s}  score ${v.score.toFixed(2)}`).join("\n") + "\n");
}
console.log(`Done: ${data.count} stocks, prices from ${data.asOf}. Missing: ${data.missing.join(", ") || "none"}`);
