import { open } from "./crypto.js";
import { advise, book, sellReasons, refreshPrices, planValue, trendUp, todayIso, feeHuf, PLANS, DEFAULTS } from "./engine.js";

const $ = s => document.querySelector(s);
const app = $("#app"), nav = $("#nav"), dlg = $("#dlg");

// h("p", {class:"muted"}, "text") builds an element; text is never treated as HTML.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}

// ---- Storage: everything personal stays in this browser ----
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
let state = store.get("stocks") ?? { settings: { ...DEFAULTS }, log: [] };
let data, tab = "This month", message = "";
const save = () => { if (!store.set("stocks", state)) alert("Your browser refused to save this. Private mode may be on."); };

const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const ft = x => `${nf.format(x)} Ft`;
const sft = x => `${x >= 0 ? "+" : "−"}${nf.format(Math.abs(x))} Ft`;
const pc = x => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(1)}%`;
const day = d => new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const cls = x => x >= 0 ? "up" : "down";
const nameOf = s => data.syms[s] ? `${data.syms[s].n}${s === data.core ? "" : ` (${s})`}` : s;
const row = (a, small, b, small2, c) => h("div", { class: "row" }, h("div", {}, a, small && h("small", {}, small)), h("div", { class: `num ${c ?? ""}` }, b, small2 && h("small", {}, small2)));

// ---- Pages ----
function actionCard(a, waiting) {
  const usd = a.amount / data.fx.at(-1);
  const title = a.type === "buy" ? `Buy ${ft(a.amount)} of ${nameOf(a.sym)}` : `Sell all of ${nameOf(a.sym)}`;
  return h("section", { class: "card act" },
    h("h3", {}, waiting ? `Wait, then sell ${nameOf(a.sym)}` : title),
    h("ul", {}, a.why.map(w => h("li", {}, w))),
    h("p", { class: "muted" },
      waiting ? `Your next free order is on ${day(waiting)}. Selling today would cost about ${ft(a.fee)}.`
        : [`About $${usd.toFixed(0)}. `, a.fee ? `Order fee about ${ft(a.fee)}. ` : "Uses a free order. ", a.newMoney > 0 ? `Includes ${ft(a.newMoney)} of new money.` : ""].join("")),
    a.sym === data.core && a.type === "buy" && h("p", { class: "muted" }, `In Revolut, look for ${data.buyAs}.`),
    h("div", { class: "btns" },
      h("button", { class: waiting ? "" : "main", onclick: () => tradeForm(a) }, a.type === "buy" ? "I bought it" : "I sold it"),
      a.type === "buy" && a.sym !== data.core && h("button", { onclick: () => { state.settings.skipped = [...(state.settings.skipped ?? []), a.sym]; save(); render(); } }, "Suggest another")));
}

const pages = {
  "This month"() {
    const r = advise(data, state, todayIso()), b = r.book, n = r.actions.length;
    const wd = new Date().getDay();
    return [
      h("h1", {}, n ? (n === 1 ? "One thing to do" : `${n} things to do`) : r.waiting.length ? "Nothing to do yet" : "Nothing to do"),
      h("p", { class: "muted" }, `Prices from ${day(data.asOf)}. Free orders left: ${r.freeLeft}, reset on ${day(r.period.next)}.`),
      (wd === 0 || wd === 6) && n > 0 && h("div", { class: "card warn" }, "It's the weekend. Markets are closed and Revolut can charge extra for changing currency, so do this on a weekday."),
      r.actions.map(a => actionCard(a)),
      r.waiting.map(a => actionCard(a, r.period.next)),
      r.notes.map(t => h("div", { class: "card" }, t)),
      h("h2", {}, "Your money"),
      h("section", { class: "card" },
        h("div", { class: "big num" }, ft(b.total)),
        b.added > 0 && h("p", { class: `num ${cls(b.profit)}` }, `${sft(b.profit)} (${pc(b.profit / b.added)}) after fees, before tax`),
        row("Put in so far", `Limit ${ft(r.settings.cap)}`, ft(b.added)),
        b.takenOut > 0 && row("Taken out", null, ft(b.takenOut)),
        row("Cash waiting", null, ft(b.cash)),
        b.added > 0 && row("Same money in the world ETF only", "Without fees, for comparison", sft(b.benchProfit), null, cls(b.benchProfit)),
        h("div", { class: "btns" }, h("button", { onclick: () => moneyForm() }, "Add or take out money"))),
      h("h2", {}, "What you own"),
      h("section", { class: "card" }, b.holdings.length ? b.holdings.map(x => {
        const s = sellReasons(data, x, r.settings);
        return row(nameOf(x.sym), s.sell ? "Suggested to sell" : s.watch ? `Keep an eye on it: ${s.watch}` : "Looks fine", ft(x.value), pc(x.gain), null);
      }) : h("p", { class: "muted" }, "Nothing yet. When you buy something in Revolut, tap “I bought it” so the app can follow it.")),
      h("div", { class: "btns" }, h("button", { onclick: () => tradeForm({ type: "buy" }) }, "Record another trade")),
      h("p", { class: "muted", style: null }, h("br"), "These are signals from fixed rules, not financial advice. They can lose money."),
    ];
  },

  Ranking() {
    const skipped = state.settings.skipped ?? [];
    const all = Object.entries(data.syms).filter(([, v]) => v.rank).sort((a, b) => a[1].rank - b[1].rank);
    return [
      h("h1", {}, "Ranking"),
      h("p", { class: "muted" }, `${data.count} large US companies, ordered by how steadily they rose over 6 and 12 months. The app only buys from the top 10.`),
      h("section", { class: "card" }, all.map(([s, v]) =>
        row(`${v.rank}. ${v.n}`, `${s}, ${v.s}. ${trendUp(v) ? "Trend up" : "Trend down"}${skipped.includes(s) ? ". Skipped" : ""}`, pc(v.m12), "12 months", null))),
      data.missing.length > 0 && h("p", { class: "muted" }, `No usable data today: ${data.missing.join(", ")}.`),
    ];
  },

  History() {
    const b = book(data, state), profit = Object.fromEntries(b.realised.map(r => [r.id, r.profit]));
    const word = { in: "Added money", out: "Took out money", buy: "Bought", sell: "Sold" };
    const log = [...state.log].sort((x, y) => x.date < y.date ? 1 : -1);
    return [
      h("h1", {}, "History"),
      h("section", { class: "card" }, log.length ? log.map(e =>
        h("div", { class: "row" },
          h("div", {}, `${word[e.type]}${e.sym ? " " + nameOf(e.sym) : ""}`, h("small", {}, `${day(e.date)}${e.fee ? `, fee ${ft(e.fee)}` : ""}${e.id in profit ? `, result ${sft(profit[e.id])}` : ""}`)),
          h("div", { class: "num" }, ft(e.huf), h("br"), h("button", { class: "del", "aria-label": `Delete ${word[e.type]} from ${day(e.date)}`, onclick: () => {
            if (confirm("Delete this entry?")) { state.log = state.log.filter(x => x.id !== e.id); save(); render(); } } }, "Delete"))))
        : h("p", { class: "muted" }, "Nothing recorded yet.")),
      h("div", { class: "btns" }, h("button", { onclick: exportCsv }, "Download for tax (CSV)")),
      h("p", { class: "muted" }, h("br"), "The CSV is a helper. Use Revolut's own statement for the exact figures in your tax return."),
    ];
  },

  Settings() {
    const s = { ...DEFAULTS, ...state.settings };
    const set = (k, v) => { state.settings[k] = v; save(); render(); };
    const num = (k, min, max, label, hint) => h("label", {}, label, h("small", {}, hint),
      h("input", { type: "number", inputmode: "numeric", min, max, value: s[k], onchange: e => { const v = Number(e.target.value); if (e.target.value !== "" && v >= min && v <= max) set(k, v); else { e.target.value = s[k]; } } }));
    const pv = Object.keys(PLANS).filter(p => p !== "Standard").map(p => [p, planValue(data, p)]);
    return [
      h("h1", {}, "Settings"),
      message && h("div", { class: "card warn", role: "status" }, message),
      h("section", { class: "card" },
        h("label", {}, "Revolut plan", h("small", {}, "Sets how many free orders you get each month."),
          h("select", { onchange: e => set("plan", e.target.value) }, Object.entries(PLANS).map(([p, v]) => h("option", { value: p, selected: p === s.plan }, `${p}, ${v.free} free`)))),
        num("renewDay", 1, 28, "Day your plan month starts", "Free orders reset on this day. Revolut shows it under your plan."),
        num("topUp", 0, 1000000, "New money per month (Ft)", "The app adds this until you reach the limit."),
        num("cap", 0, 100000000, "Most you want to put in (Ft)", "Gains above this stay invested."),
        num("slots", 1, 10, "Number of holdings", "Fewer means bigger orders and lower fees."),
        num("dropPct", 5, 60, "Warn after a drop of (%)", "Suggests selling a stock if it falls this much and its trend has also broken."),
        num("maxFeePct", 0, 10, "Highest order fee you accept (%)", "Paid orders above this are never suggested."),
        h("label", { class: "check" }, h("input", { type: "checkbox", checked: s.useCore, onchange: e => set("useCore", e.target.checked) }), h("span", {}, "Keep one holding in a world ETF", h("small", {}, "Turn off to pick only single stocks. That is riskier."))),
        s.skipped.length > 0 && h("div", {}, h("p", { class: "muted" }, `Skipped stocks: ${s.skipped.join(", ")}`), h("button", { onclick: () => set("skipped", []) }, "Stop skipping them"))),
      h("h2", {}, "Is a paid plan worth it?"),
      h("section", { class: "card" }, h("p", { class: "muted" }, "The most each plan can save you on small orders per month, compared with its price. This counts trading only."),
        pv.map(([p, v]) => row(p, `Costs ${ft(v.price)}`, `Saves up to ${ft(v.saves)}`))),
      h("h2", {}, "Backup"),
      h("section", { class: "card" }, h("p", {}, "Your records exist only in this browser. Save a backup now and then."),
        h("div", { class: "btns" }, h("button", { onclick: exportJson }, "Save backup"),
          h("label", { class: "file" }, "Load backup", h("input", { type: "file", accept: ".json,application/json", onchange: importJson }))),
        h("div", { class: "btns" }, h("button", { onclick: () => { localStorage.removeItem("pw"); location.reload(); } }, "Lock this page"))),
    ];
  },
};

function render() {
  refreshPrices(data, state); save();
  app.replaceChildren(...pages[tab]().flat().filter(Boolean));
  nav.hidden = false;
  nav.replaceChildren(...Object.keys(pages).map(t => h("button", { "aria-current": t === tab ? "page" : null, onclick: () => { tab = t; message = ""; render(); scrollTo(0, 0); } }, t === "This month" ? "Home" : t)));
}

// ---- Forms ----
const field = (label, hint, input) => h("label", {}, label, hint && h("small", {}, hint), input);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function showForm(title, fields, check) {
  const err = h("p", { class: "err", role: "alert" });
  const form = h("form", { novalidate: true, onsubmit: e => {
    e.preventDefault();
    const problem = check();
    if (problem) { err.textContent = problem; return; }
    save(); dlg.close(); render();
  } }, h("h2", { style: null }, title), fields, err, h("div", { class: "btns" }, h("button", { class: "main" }, "Save"), h("button", { type: "button", onclick: () => dlg.close() }, "Cancel")));
  dlg.replaceChildren(form); dlg.showModal();
}
const badDate = d => !d || d > todayIso() ? "Choose a date that isn't in the future." : d < data.dates[0] ? `The app only has prices back to ${day(data.dates[0])}.` : null;

// Refuses changes that would leave negative cash or put in more than the limit.
function tryEntries(entries) {
  const trial = { ...state, log: [...state.log, ...entries] };
  refreshPrices(data, trial);
  const b = book(data, trial), cap = state.settings.cap ?? DEFAULTS.cap;
  if (entries.some(e => e.type === "in") && b.added > cap) return `That would bring your total to ${ft(b.added)}, above your ${ft(cap)} limit.`;
  if (b.cash < -1) return `You'd be ${ft(-b.cash)} short. Add new money or lower the amount.`;
  state.log = trial.log;
  return null;
}

function tradeForm(a) {
  const b = book(data, state), blank = !a.sym;
  const type = h("select", {}, h("option", { value: "buy", selected: a.type === "buy" }, "Bought"), h("option", { value: "sell", selected: a.type === "sell" }, "Sold"));
  const sym = h("select", {}, Object.keys(data.syms).sort((x, y) => (x === data.core ? -1 : y === data.core ? 1 : nameOf(x).localeCompare(nameOf(y)))).map(s => h("option", { value: s, selected: s === a.sym }, nameOf(s))));
  const n = v => h("input", { type: "number", inputmode: "numeric", min: 0, value: v });
  const date = h("input", { type: "date", value: todayIso(), max: todayIso() }), huf = n(a.amount ? Math.round(a.amount) : ""), fee = n(a.fee ?? 0), pct = n(100), fresh = n(Math.max(0, a.newMoney ?? 0));
  const pctF = field("How much of it did you sell? (%)", null, pct), freshF = field("How much of this was new money? (Ft)", "Money you just added, not cash left from a sale.", fresh);
  const sync = () => { pctF.hidden = type.value !== "sell"; freshF.hidden = type.value !== "buy"; };
  type.addEventListener("change", sync); sync();
  showForm(blank ? "Record a trade" : a.type === "buy" ? `Bought ${nameOf(a.sym)}` : `Sold ${nameOf(a.sym)}`,
    [blank && field("What did you do?", null, type), blank && field("Which one?", null, sym), field("Date", null, date), field("Amount (Ft)", "Without the fee, as Revolut shows it.", huf), field("Order fee (Ft)", `0 if it was a free order. Otherwise about ${ft(feeHuf(data, a.amount || 10000))}.`, fee), pctF, freshF].filter(Boolean),
    () => {
      const bad = badDate(date.value); if (bad) return bad;
      const amount = Number(huf.value), f = Number(fee.value), share = Number(pct.value), nm = Number(fresh.value);
      if (!(amount > 0)) return "Enter the amount.";
      if (!(f >= 0) || !(nm >= 0)) return "Fees and new money can't be negative.";
      const base = { id: newId(), type: type.value, sym: sym.value, date: date.value, huf: amount, fee: f };
      if (type.value === "sell") {
        if (!(share > 0 && share <= 100)) return "Enter a percentage from 1 to 100.";
        if (!b.holdings.some(x => x.sym === sym.value)) return "The app doesn't show you owning that one.";
        return tryEntries([{ ...base, pct: share }]);
      }
      return tryEntries([...(nm > 0 ? [{ id: newId(), type: "in", date: date.value, huf: nm }] : []), base]);
    });
}

function moneyForm() {
  const type = h("select", {}, h("option", { value: "in" }, "Add money"), h("option", { value: "out" }, "Take out money"));
  const date = h("input", { type: "date", value: todayIso(), max: todayIso() }), huf = h("input", { type: "number", inputmode: "numeric", min: 0 });
  showForm("Add or take out money", [field("What did you do?", null, type), field("Date", null, date), field("Amount (Ft)", null, huf)], () => {
    const bad = badDate(date.value); if (bad) return bad;
    if (!(Number(huf.value) > 0)) return "Enter the amount.";
    return tryEntries([{ id: newId(), type: type.value, date: date.value, huf: Number(huf.value) }]);
  });
}

// ---- Files ----
function download(name, text, type) {
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const exportJson = () => download(`stock-watcher-backup-${todayIso()}.json`, JSON.stringify(state, null, 1), "application/json");
function exportCsv() {
  const profit = Object.fromEntries(book(data, state).realised.map(r => [r.id, Math.round(r.profit)]));
  const lines = [...state.log].filter(e => e.sym).sort((a, b) => a.date < b.date ? -1 : 1).map(e => [e.date, e.type, e.sym, e.huf, e.fee, profit[e.id] ?? ""].join(";"));
  download(`trades-${todayIso()}.csv`, ["date;type;symbol;amount_huf;fee_huf;result_huf", ...lines].join("\r\n"), "text/csv");
}
async function importJson(e) {
  try {
    const s = JSON.parse(await e.target.files[0].text());
    const good = x => ["in", "out", "buy", "sell"].includes(x.type) && /^\d{4}-\d\d-\d\d$/.test(x.date) && x.huf > 0 && x.px > 0 && (!("sym" in x) || typeof x.sym === "string");
    if (!Array.isArray(s.log) || !s.log.every(good) || !(s.settings?.plan in PLANS)) throw 0;
    if (state.log.length && !confirm("Replace the records on this device with the backup?")) return;
    state = { settings: { ...DEFAULTS, ...s.settings }, log: s.log }; message = "Backup loaded.";
  } catch { message = "That file isn't a backup from this app."; }
  render();
}

// ---- Start ----
function login(text = "") {
  nav.hidden = true;
  const pw = h("input", { type: "password", autocomplete: "current-password", id: "pw" });
  const err = h("p", { class: "err", role: "alert" }, text);
  const btn = h("button", { class: "main" }, "Open");
  app.replaceChildren(h("h1", {}, "Stock watcher"), h("form", { class: "card", onsubmit: async e => { e.preventDefault(); btn.disabled = true; btn.textContent = "Opening…"; await start(pw.value); } },
    field("Password", "The one you saved on GitHub. This phone will remember it.", pw), err, btn));
}
async function start(password) {
  let bytes;
  try {
    const res = await fetch("data.enc", { cache: "no-cache" });
    if (!res.ok) throw 0;
    bytes = new Uint8Array(await res.arrayBuffer());
  } catch { nav.hidden = true; app.replaceChildren(h("h1", {}, "Couldn't load the prices"), h("p", {}, "Check your connection. If this is a new setup, run the nightly job once on GitHub."), h("button", { onclick: () => location.reload() }, "Try again")); return; }
  try { data = await open(bytes, password); } catch { localStorage.removeItem("pw"); return login("That password doesn't open the data."); }
  store.set("pw", password);
  navigator.storage?.persist?.();
  render();
}
const saved = store.get("pw");
saved ? start(saved) : login();
