import { open } from "./crypto.js";
import { t, setLang, getLang, locale } from "./i18n.js";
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
let data, tab = "home", message = "";
const useLang = l => { setLang(l); document.documentElement.lang = getLang(); document.title = t("title"); };
useLang(state.settings.lang);
const langSelect = then => h("select", { onchange: e => { state.settings.lang = e.target.value; useLang(e.target.value); save(); then(); } },
  h("option", { value: "hu", selected: getLang() === "hu" }, "Magyar"), h("option", { value: "en", selected: getLang() === "en" }, "English"));
const save = () => { if (!store.set("stocks", state)) alert(t("noSave")); };

const numf = (x, d = 0) => new Intl.NumberFormat(getLang() === "hu" ? "hu-HU" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }).format(x);
const ft = x => `${numf(x)}\u00a0Ft`;
const sft = x => `${x >= 0 ? "+" : "−"}${numf(Math.abs(x))}\u00a0Ft`;
const pc = x => `${x >= 0 ? "+" : "−"}${numf(Math.abs(x * 100), 1)}%`;
const day = d => new Date(d + "T12:00").toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
const cls = x => x >= 0 ? "up" : "down";
const nameOf = s => data.syms[s] ? s === data.core ? t("World ETF") : `${data.syms[s].n} (${s})` : s;
const row = (a, small, b, small2, c) => h("div", { class: "row" }, h("div", {}, a, small && h("small", {}, small)), h("div", { class: `num ${c ?? ""}` }, b, small2 && h("small", {}, small2)));

// ---- Pages ----
function actionCard(a, waiting) {
  const usd = a.amount / data.fx.at(-1);
  const title = a.type === "buy" ? t("buyTitle", ft(a.amount), nameOf(a.sym)) : t("sellTitle", nameOf(a.sym));
  return h("section", { class: "card act" },
    h("h3", {}, waiting ? t("waitTitle", nameOf(a.sym)) : title),
    h("ul", {}, a.why.map(w => h("li", {}, w))),
    h("p", { class: "muted" },
      waiting ? t("waitInfo", day(waiting), ft(a.fee))
        : [t("about", numf(usd)), a.fee ? t("fee", ft(a.fee)) : t("usesFree"), a.newMoney > 0 ? t("fresh", ft(a.newMoney)) : ""].join(" ")),
    a.sym === data.core && a.type === "buy" && h("p", { class: "muted" }, t("lookFor", data.buyAs.replace(" or ", ` ${t("or")} `))),
    h("div", { class: "btns" },
      h("button", { class: waiting ? "" : "main", onclick: () => tradeForm(a) }, a.type === "buy" ? t("bought") : t("sold")),
      a.type === "buy" && a.sym !== data.core && h("button", { onclick: () => { state.settings.skipped = [...(state.settings.skipped ?? []), a.sym]; save(); render(); } }, t("another"))),
    a.alts?.length > 0 && h("div", { class: "alts" }, h("h4", {}, t("altsTitle")), h("p", { class: "muted" }, t("altsHint")),
      a.alts.map(s => { const v = data.syms[s]; return h("div", { class: "row" }, h("div", {}, nameOf(s), h("small", {}, t("altInfo", v.rank, t(v.s), pc(v.m12)))),
        h("button", { "aria-label": `${t("boughtThis")}: ${nameOf(s)}`, onclick: () => tradeForm({ ...a, sym: s }) }, t("boughtThis"))); })));
}

const pages = {
  home() {
    const r = advise(data, state, todayIso()), b = r.book, n = r.actions.length;
    const wd = new Date().getDay();
    return [
      h("h1", {}, n ? (n === 1 ? t("todo1") : t("todoN", n)) : r.waiting.length ? t("todoWait") : t("todo0")),
      h("p", { class: "muted" }, t("status", day(data.asOf), r.freeLeft, day(r.period.next))),
      (wd === 0 || wd === 6) && n > 0 && h("div", { class: "card warn" }, t("weekend")),
      r.actions.map(a => actionCard(a)),
      r.waiting.map(a => actionCard(a, r.period.next)),
      r.notes.map(x => h("div", { class: "card" }, x.until ? t("noFree", day(x.until)) : x)),
      h("h2", {}, t("money")),
      h("section", { class: "card" },
        h("div", { class: "big num" }, ft(b.total)),
        b.added > 0 && h("p", { class: `num ${cls(b.profit)}` }, t("afterFees", sft(b.profit), pc(b.profit / b.added))),
        row(t("putIn"), t("limit", ft(r.settings.cap)), ft(b.added)),
        b.takenOut > 0 && row(t("takenOut"), null, ft(b.takenOut)),
        row(t("cash"), null, ft(b.cash)),
        b.added > 0 && row(t("bench"), t("benchHint"), sft(b.benchProfit), null, cls(b.benchProfit)),
        h("div", { class: "btns" }, h("button", { onclick: () => moneyForm() }, t("moneyBtn")))),
      h("h2", {}, t("own")),
      h("section", { class: "card" }, b.holdings.length ? b.holdings.map(x => {
        const s = sellReasons(data, x, r.settings);
        return row(nameOf(x.sym), s.sell ? t("suggSell") : s.watch ? t("watch", s.watch) : t("fine"), ft(x.value), pc(x.gain), null);
      }) : h("p", { class: "muted" }, t("ownNone"))),
      h("div", { class: "btns" }, h("button", { onclick: () => tradeForm({ type: "buy" }) }, t("recordBtn"))),
      h("p", { class: "muted", style: null }, h("br"), t("disclaimer")),
    ];
  },

  ranking() {
    const skipped = state.settings.skipped ?? [];
    const all = Object.entries(data.syms).filter(([, v]) => v.rank).sort((a, b) => a[1].rank - b[1].rank);
    return [
      h("h1", {}, t("ranking")),
      h("p", { class: "muted" }, t("rankIntro", data.count)),
      h("section", { class: "card" }, all.map(([s, v]) =>
        row(`${v.rank}. ${v.n}`, `${s}, ${t(v.s)}. ${trendUp(v) ? t("up") : t("down")}${skipped.includes(s) ? `. ${t("skipped")}` : ""}`, pc(v.m12), t("m12"), null))),
      data.missing.length > 0 && h("p", { class: "muted" }, t("missing", data.missing.join(", "))),
    ];
  },

  history() {
    const b = book(data, state), profit = Object.fromEntries(b.realised.map(r => [r.id, r.profit]));
    const log = [...state.log].sort((x, y) => x.date < y.date ? 1 : -1);
    return [
      h("h1", {}, t("history")),
      h("section", { class: "card" }, log.length ? log.map(e =>
        h("div", { class: "row" },
          h("div", {}, `${t(e.type)}${e.sym ? ": " + nameOf(e.sym) : ""}`, h("small", {}, `${day(e.date)}${e.fee ? `, ${t("histFee", ft(e.fee))}` : ""}${e.id in profit ? `, ${t("histResult", sft(profit[e.id]))}` : ""}`)),
          h("div", { class: "num" }, ft(e.huf), h("br"), h("button", { class: "del", "aria-label": t("delLabel", t(e.type), day(e.date)), onclick: () => {
            if (confirm(t("delAsk"))) { state.log = state.log.filter(x => x.id !== e.id); save(); render(); } } }, t("del")))))
        : h("p", { class: "muted" }, t("histNone"))),
      h("div", { class: "btns" }, h("button", { onclick: exportCsv }, t("csvBtn"))),
      h("p", { class: "muted" }, h("br"), t("csvHint")),
    ];
  },

  settings() {
    const s = { ...DEFAULTS, ...state.settings };
    const set = (k, v) => { state.settings[k] = v; save(); render(); };
    const num = (k, min, max, label, hint) => h("label", {}, label, h("small", {}, hint),
      h("input", { type: "number", inputmode: "numeric", min, max, value: s[k], onchange: e => { const v = Number(e.target.value); if (e.target.value !== "" && v >= min && v <= max) set(k, v); else { e.target.value = s[k]; } } }));
    const pv = Object.keys(PLANS).filter(p => p !== "Standard").map(p => [p, planValue(data, p)]);
    return [
      h("h1", {}, t("settings")),
      message && h("div", { class: "card warn", role: "status" }, message),
      h("section", { class: "card" },
        h("label", {}, t("language"), langSelect(render)),
        h("label", {}, t("plan"), h("small", {}, t("planHint")),
          h("select", { onchange: e => set("plan", e.target.value) }, Object.entries(PLANS).map(([p, v]) => h("option", { value: p, selected: p === s.plan }, t("planOpt", p, v.free))))),
        num("renewDay", 1, 28, t("renewDay"), t("renewHint")),
        num("topUp", 0, 1000000, t("topUp"), t("topUpHint")),
        num("cap", 0, 100000000, t("cap"), t("capHint")),
        num("slots", 1, 10, t("slots"), t("slotsHint")),
        num("dropPct", 5, 60, t("drop"), t("dropHint")),
        num("maxFeePct", 0, 10, t("maxFee"), t("maxFeeHint")),
        h("label", { class: "check" }, h("input", { type: "checkbox", checked: s.useCore, onchange: e => set("useCore", e.target.checked) }), h("span", {}, t("useCore"), h("small", {}, t("useCoreHint")))),
        s.skipped.length > 0 && h("div", {}, h("p", { class: "muted" }, t("skipList", s.skipped.join(", "))), h("button", { onclick: () => set("skipped", []) }, t("skipClear")))),
      h("h2", {}, t("worth")),
      h("section", { class: "card" }, h("p", { class: "muted" }, t("worthHint")),
        pv.map(([p, v]) => row(p, t("costs", ft(v.price)), t("saves", ft(v.saves))))),
      h("h2", {}, t("backup")),
      h("section", { class: "card" }, h("p", {}, t("backupHint")),
        h("div", { class: "btns" }, h("button", { onclick: exportJson }, t("saveBackup")),
          h("label", { class: "file" }, t("loadBackup"), h("input", { type: "file", accept: ".json,application/json", onchange: importJson }))),
        h("div", { class: "btns" }, h("button", { onclick: () => { localStorage.removeItem("pw"); location.reload(); } }, t("lock")))),
    ];
  },
};

function render() {
  refreshPrices(data, state); save();
  app.replaceChildren(...pages[tab]().flat().filter(Boolean));
  nav.hidden = false;
  nav.replaceChildren(...Object.keys(pages).map(p => h("button", { "aria-current": p === tab ? "page" : null, onclick: () => { tab = p; message = ""; render(); scrollTo(0, 0); } }, t(p))));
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
  } }, h("h2", { style: null }, title), fields, err, h("div", { class: "btns" }, h("button", { class: "main" }, t("save")), h("button", { type: "button", onclick: () => dlg.close() }, t("cancel"))));
  dlg.replaceChildren(form); dlg.showModal();
}
const badDate = d => !d || d > todayIso() ? t("eDate") : d < data.dates[0] ? t("eOld", day(data.dates[0])) : null;

// Refuses changes that would leave negative cash or put in more than the limit.
function tryEntries(entries) {
  const trial = { ...state, log: [...state.log, ...entries] };
  refreshPrices(data, trial);
  const b = book(data, trial), cap = state.settings.cap ?? DEFAULTS.cap;
  if (entries.some(e => e.type === "in") && b.added > cap) return t("eCap", ft(b.added), ft(cap));
  if (b.cash < -1) return t("eShort", ft(-b.cash));
  state.log = trial.log;
  return null;
}

function tradeForm(a) {
  const b = book(data, state), blank = !a.sym;
  const type = h("select", {}, h("option", { value: "buy", selected: a.type === "buy" }, t("optBuy")), h("option", { value: "sell", selected: a.type === "sell" }, t("optSell")));
  const sym = h("select", {}, Object.keys(data.syms).sort((x, y) => (x === data.core ? -1 : y === data.core ? 1 : nameOf(x).localeCompare(nameOf(y)))).map(s => h("option", { value: s, selected: s === a.sym }, nameOf(s))));
  const n = v => h("input", { type: "number", inputmode: "numeric", min: 0, value: v });
  const date = h("input", { type: "date", value: todayIso(), max: todayIso() }), huf = n(a.amount ? Math.round(a.amount) : ""), fee = n(a.fee ?? 0), pct = n(100), fresh = n(Math.max(0, a.newMoney ?? 0));
  const pctF = field(t("fPct"), null, pct), freshF = field(t("fFresh"), t("fFreshHint"), fresh);
  const sync = () => { pctF.hidden = type.value !== "sell"; freshF.hidden = type.value !== "buy"; };
  type.addEventListener("change", sync); sync();
  showForm(blank ? t("recordTitle") : a.type === "buy" ? t("boughtTitle", nameOf(a.sym)) : t("soldTitle", nameOf(a.sym)),
    [blank && field(t("fWhat"), null, type), blank && field(t("fWhich"), null, sym), field(t("fDate"), null, date), field(t("fAmount"), t("fAmountHint"), huf), field(t("fFee"), t("fFeeHint", ft(feeHuf(data, a.amount || 10000))), fee), pctF, freshF].filter(Boolean),
    () => {
      const bad = badDate(date.value); if (bad) return bad;
      const amount = Number(huf.value), f = Number(fee.value), share = Number(pct.value), nm = Number(fresh.value);
      if (!(amount > 0)) return t("eAmount");
      if (!(f >= 0) || !(nm >= 0)) return t("eNeg");
      const base = { id: newId(), type: type.value, sym: sym.value, date: date.value, huf: amount, fee: f };
      if (type.value === "sell") {
        if (!(share > 0 && share <= 100)) return t("ePct");
        if (!b.holdings.some(x => x.sym === sym.value)) return t("eNotOwned");
        return tryEntries([{ ...base, pct: share }]);
      }
      return tryEntries([...(nm > 0 ? [{ id: newId(), type: "in", date: date.value, huf: nm }] : []), base]);
    });
}

function moneyForm() {
  const type = h("select", {}, h("option", { value: "in" }, t("optIn")), h("option", { value: "out" }, t("optOut")));
  const date = h("input", { type: "date", value: todayIso(), max: todayIso() }), huf = h("input", { type: "number", inputmode: "numeric", min: 0 });
  showForm(t("moneyBtn"), [field(t("fWhat"), null, type), field(t("fDate"), null, date), field(t("fAmount"), null, huf)], () => {
    const bad = badDate(date.value); if (bad) return bad;
    if (!(Number(huf.value) > 0)) return t("eAmount");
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
  download(`trades-${todayIso()}.csv`, [t("csvHead"), ...lines].join("\r\n"), "text/csv");
}
async function importJson(e) {
  try {
    const s = JSON.parse(await e.target.files[0].text());
    const good = x => ["in", "out", "buy", "sell"].includes(x.type) && /^\d{4}-\d\d-\d\d$/.test(x.date) && x.huf > 0 && x.px > 0 && (!("sym" in x) || typeof x.sym === "string");
    if (!Array.isArray(s.log) || !s.log.every(good) || !(s.settings?.plan in PLANS)) throw 0;
    if (state.log.length && !confirm(t("replaceAsk"))) return;
    state = { settings: { ...DEFAULTS, ...s.settings }, log: s.log }; useLang(state.settings.lang); message = t("loaded");
  } catch { message = t("notBackup"); }
  render();
}

// ---- Start ----
function login(text = "") {
  nav.hidden = true;
  const pw = h("input", { type: "password", autocomplete: "current-password", id: "pw" });
  const err = h("p", { class: "err", role: "alert" }, text);
  const btn = h("button", { class: "main" }, t("open"));
  app.replaceChildren(h("h1", {}, t("title")), h("form", { class: "card", onsubmit: async e => { e.preventDefault(); btn.disabled = true; btn.textContent = t("opening"); await start(pw.value); } },
    field(t("password"), t("passwordHint"), pw), err, btn), h("label", { class: "lang" }, "Nyelv / Language", langSelect(() => login())));
}
async function start(password) {
  let bytes;
  try {
    const res = await fetch("data.enc", { cache: "no-cache" });
    if (!res.ok) throw 0;
    bytes = new Uint8Array(await res.arrayBuffer());
  } catch { nav.hidden = true; app.replaceChildren(h("h1", {}, t("noLoad")), h("p", {}, t("noLoadHint")), h("button", { onclick: () => location.reload() }, t("retry"))); return; }
  try { data = await open(bytes, password); } catch { localStorage.removeItem("pw"); return login(t("badPw")); }
  store.set("pw", password);
  navigator.storage?.persist?.();
  render();
}
const saved = store.get("pw");
saved ? start(saved) : login();
