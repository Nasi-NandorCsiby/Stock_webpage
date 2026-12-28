// All visible text. Each entry is [Hungarian, English]; {0}, {1}… are filled in by t().
let lang = "hu";
export const setLang = l => { lang = l === "en" ? "en" : "hu"; };
export const getLang = () => lang;
export const locale = () => lang === "hu" ? "hu-HU" : "en-GB";
export function t(key, ...args) {
  const e = TEXT[key];
  if (!e) return key;
  return e[lang === "hu" ? 0 : 1].replace(/\{(\d)\}/g, (_, i) => args[i]).replace(/\.\.$|\.\.(?=\s)/g, "."); // Hungarian dates already end in a full stop
}
export const TEXT = {
  // Sectors and names (keys come from universe.json)
  "World ETF": ["Világ-ETF", "World ETF"], World: ["Világ", "World"], Technology: ["technológia", "Technology"], Communication: ["kommunikáció", "Communication"],
  Consumer: ["fogyasztási cikkek", "Consumer"], "Everyday goods": ["mindennapi termékek", "Everyday goods"], Healthcare: ["egészségügy", "Healthcare"],
  Finance: ["pénzügy", "Finance"], Industry: ["ipar", "Industry"], Energy: ["energia", "Energy"], Materials: ["alapanyagok", "Materials"], Utilities: ["közművek", "Utilities"],
  or: ["vagy", "or"],

  // Decisions
  trendBroken: ["Az ára a 200 napos átlaga alá esett, vagyis megtört az emelkedő trend.", "Its price fell below its 200-day average, so the upward trend has broken."],
  rankLow: ["Visszaesett a rangsor {0}. helyére ({1} részvényből).", "It dropped to number {0} of {1} in the ranking."],
  sinceBuy: ["Változás a vásárlásod óta: {0}.", "It is {0} since you bought it."],
  stale: ["Az árak {0} naposak, ezért most nincs javaslat. Nézd meg a GitHubon, hogy fut-e még az éjszakai frissítés.", "Prices are {0} days old, so there are no suggestions. Check that the nightly job on GitHub is still running."],
  unlisted: ["{0}: már nincs a figyelt részvények között, ezért nem kap javaslatot.", "{0} is no longer in the scanned list, so it gets no suggestions."],
  core1: ["Több ezer cég között osztja szét a pénzed, így egy rosszul teljesítő részvény kevésbé fáj.", "It spreads your money over thousands of companies, so one bad stock hurts less."],
  core2: ["Az app mindig fenntart neki egy helyet, és átmeneti esés miatt sosem javasolja az eladását.", "The app keeps one slot for it and never suggests selling it because of a dip."],
  why1: ["{0}. hely {1} részvényből az egyenletes növekedés alapján: 12 hónap alatt {2}, 6 hónap alatt {3} (az utolsó hónap nélkül).", "Number {0} of {1} for steady growth: {2} over 12 months, {3} over 6 (latest month left out)."],
  why2: ["Az ára a 200 napos átlaga felett van, tehát a trend még emelkedő.", "Its price is above its 200-day average, so the trend is still up."],
  why3: ["Ebből az ágazatból nincs másik részvényed: {0}.", "You hold nothing else in this sector: {0}."],
  noneNew: ["Most egyetlen új részvény sem felel meg minden feltételnek.", "No new stock passes all the checks right now."],
  marketDown: ["A világpiac a 200 napos átlaga alatt van, ezért az app most nem javasol új részvényt.", "The world market is below its 200-day average, so the app isn't adding new stocks."],
  slotsFull: ["Minden helyed betelt, ezért ez a legkisebb, még jól teljesítő befektetésedet növeli.", "All your slots are full, so this evens out your smallest healthy position."],
  noFree: ["Elfogyott az ingyenes megbízásod. Ekkora összegnél a fizetős túl drága lenne, ezért várj eddig: {0}.", "Your free orders are used up. A paid order would cost too much at this size, so wait until {0}."],
  allFine: ["A befektetéseid rendben vannak, és a pénzed be van fektetve.", "Your holdings look fine and your money is invested."],
  noCash: ["Ebben a hónapban nincs elég pénz egy értelmes méretű megbízáshoz.", "There isn't enough cash for a sensible order this month."],
  holdCash: ["Most semmi sem felel meg minden feltételnek, ezért jobb kivárni.", "Nothing passes all the checks, so holding cash is the plan for now."],

  // Home
  home: ["Kezdőlap", "Home"], ranking: ["Rangsor", "Ranking"], history: ["Előzmények", "History"], settings: ["Beállítások", "Settings"],
  todo1: ["Egy teendőd van", "One thing to do"], todoN: ["{0} teendőd van", "{0} things to do"], todoWait: ["Most még nincs teendőd", "Nothing to do yet"], todo0: ["Nincs teendőd", "Nothing to do"],
  status: ["Árak dátuma: {0}. Ingyenes megbízásból maradt: {1}, megújul: {2}.", "Prices from {0}. Free orders left: {1}, reset on {2}."],
  weekend: ["Hétvége van. A tőzsdék zárva vannak, és a Revolut felárat számíthat fel a devizaváltásra, ezért inkább hétköznap intézd.", "It's the weekend. Markets are closed and Revolut can charge extra for changing currency, so do this on a weekday."],
  buyTitle: ["Vegyél {0} értékben: {1}", "Buy {0} of {1}"], sellTitle: ["Add el az egészet: {0}", "Sell all of {0}"], waitTitle: ["Várj, aztán add el: {0}", "Wait, then sell {0}"],
  waitInfo: ["A következő ingyenes megbízásod: {0}. Ha ma adod el, az körülbelül {1} díjba kerül.", "Your next free order is on {0}. Selling today would cost about {1}."],
  about: ["Körülbelül {0} dollár.", "About ${0}."], fee: ["A megbízás díja körülbelül {0}.", "Order fee about {0}."], usesFree: ["Ingyenes megbízást használ.", "Uses a free order."], fresh: ["Ebből új befizetés: {0}.", "Includes {0} of new money."],
  lookFor: ["A Revolutban ezt keresd: {0}.", "In Revolut, look for {0}."],
  bought: ["Megvettem", "I bought it"], sold: ["Eladtam", "I sold it"], another: ["Mutass mást", "Suggest another"],
  altsTitle: ["Vagy válaszd ezek egyikét helyette", "Or pick one of these instead"], altsHint: ["Ugyanazt az egy megbízást használják, tehát csak egyet vegyél meg.", "They use the same single order, so buy only one."],
  altInfo: ["{0}. hely, {1}, 12 hónap: {2}", "Number {0}, {1}, 12 months: {2}"], boughtThis: ["Ezt vettem", "I bought this"],
  money: ["A pénzed", "Your money"], afterFees: ["{0} ({1}) díjak után, adózás előtt", "{0} ({1}) after fees, before tax"],
  putIn: ["Eddig befizetve", "Put in so far"], limit: ["Felső határ: {0}", "Limit {0}"], takenOut: ["Kivéve", "Taken out"], cash: ["Szabad készpénz", "Cash waiting"],
  bench: ["Ugyanez a pénz csak világ-ETF-ben", "Same money in the world ETF only"], benchHint: ["Díjak nélkül, összehasonlításként", "Without fees, for comparison"],
  moneyBtn: ["Pénz befizetése vagy kivétele", "Add or take out money"], own: ["Befektetéseid", "What you own"],
  suggSell: ["Eladásra javasolt", "Suggested to sell"], watch: ["Érdemes figyelni: {0}", "Keep an eye on it: {0}"], fine: ["Rendben van", "Looks fine"],
  ownNone: ["Még nincs semmi. Ha vettél valamit a Revolutban, nyomd meg a „Megvettem” gombot, hogy az app követni tudja.", "Nothing yet. When you buy something in Revolut, tap “I bought it” so the app can follow it."],
  recordBtn: ["Másik ügylet rögzítése", "Record another trade"],
  disclaimer: ["Ezek rögzített szabályok jelzései, nem pénzügyi tanácsok. Veszíthetsz is velük.", "These are signals from fixed rules, not financial advice. They can lose money."],

  // Ranking
  rankIntro: ["{0} nagy amerikai cég, aszerint rendezve, hogy milyen egyenletesen emelkedtek 6 és 12 hónap alatt. Az app csak az első 10-ből javasol vásárlást.", "{0} large US companies, ordered by how steadily they rose over 6 and 12 months. The app only buys from the top 10."],
  up: ["Emelkedő trend", "Trend up"], down: ["Csökkenő trend", "Trend down"], skipped: ["Kihagyva", "Skipped"], m12: ["12 hónap", "12 months"], missing: ["Ma nincs használható adat: {0}.", "No usable data today: {0}."],

  // History
  in: ["Befizetés", "Added money"], out: ["Kivét", "Took out money"], buy: ["Vétel", "Bought"], sell: ["Eladás", "Sold"],
  histFee: ["díj: {0}", "fee {0}"], histResult: ["eredmény: {0}", "result {0}"], del: ["Törlés", "Delete"], delLabel: ["Törlés: {0}, {1}", "Delete {0}, {1}"], delAsk: ["Törlöd ezt a bejegyzést?", "Delete this entry?"],
  histNone: ["Még nincs bejegyzés.", "Nothing recorded yet."], csvBtn: ["Letöltés az adózáshoz (CSV)", "Download for tax (CSV)"],
  csvHint: ["A CSV csak segítség. Az adóbevalláshoz a Revolut saját kimutatásának pontos adatait használd.", "The CSV is a helper. Use Revolut's own statement for the exact figures in your tax return."],
  csvHead: ["datum;tipus;jel;osszeg_huf;dij_huf;eredmeny_huf", "date;type;symbol;amount_huf;fee_huf;result_huf"],

  // Settings
  language: ["Nyelv", "Language"], plan: ["Revolut-csomag", "Revolut plan"], planHint: ["Ettől függ, hány ingyenes megbízásod van havonta.", "Sets how many free orders you get each month."], planOpt: ["{0}, {1} ingyenes", "{0}, {1} free"],
  renewDay: ["A csomagod havi fordulónapja", "Day your plan month starts"], renewHint: ["Ezen a napon újulnak meg az ingyenes megbízások. A Revolutban a csomagodnál látod.", "Free orders reset on this day. Revolut shows it under your plan."],
  topUp: ["Új befizetés havonta (Ft)", "New money per month (Ft)"], topUpHint: ["Az app ennyivel számol, amíg el nem éred a felső határt.", "The app adds this until you reach the limit."],
  cap: ["Legfeljebb ennyit fizetsz be (Ft)", "Most you want to put in (Ft)"], capHint: ["Az e feletti nyereség befektetve marad.", "Gains above this stay invested."],
  slots: ["Befektetések száma", "Number of holdings"], slotsHint: ["Kevesebb befektetés nagyobb megbízásokat és arányaiban kisebb díjat jelent.", "Fewer means bigger orders and lower fees."],
  drop: ["Figyelmeztetés ekkora esésnél (%)", "Warn after a drop of (%)"], dropHint: ["Eladást javasol, ha egy részvény ennyit esett, és a trendje is megtört.", "Suggests selling a stock if it falls this much and its trend has also broken."],
  maxFee: ["Legnagyobb elfogadott díj (%)", "Highest order fee you accept (%)"], maxFeeHint: ["Ennél drágább fizetős megbízást sosem javasol.", "Paid orders above this are never suggested."],
  useCore: ["Az egyik befektetés legyen világ-ETF", "Keep one holding in a world ETF"], useCoreHint: ["Ha kikapcsolod, csak egyedi részvényeket javasol. Ez kockázatosabb.", "Turn off to pick only single stocks. That is riskier."],
  skipList: ["Kihagyott részvények: {0}", "Skipped stocks: {0}"], skipClear: ["Ne hagyja ki őket", "Stop skipping them"],
  worth: ["Megéri a fizetős csomag?", "Is a paid plan worth it?"], worthHint: ["Ennyit spórolhatsz havonta legfeljebb a kis megbízások díján, a csomag árához képest. Csak a kereskedést számolja.", "The most each plan can save you on small orders per month, compared with its price. This counts trading only."],
  costs: ["Ára: {0}", "Costs {0}"], saves: ["Legfeljebb {0} spórolás", "Saves up to {0}"],
  backup: ["Biztonsági mentés", "Backup"], backupHint: ["Az adataid csak ebben a böngészőben vannak meg. Időnként készíts mentést.", "Your records exist only in this browser. Save a backup now and then."],
  saveBackup: ["Mentés készítése", "Save backup"], loadBackup: ["Mentés betöltése", "Load backup"], lock: ["Oldal zárolása", "Lock this page"],
  loaded: ["A mentés betöltve.", "Backup loaded."], notBackup: ["Ez a fájl nem ennek az appnak a mentése.", "That file isn't a backup from this app."], replaceAsk: ["Lecseréled az eszközön lévő adatokat a mentésre?", "Replace the records on this device with the backup?"],
  noSave: ["A böngésző nem engedte a mentést. Lehet, hogy privát módban vagy.", "Your browser refused to save this. Private mode may be on."],

  // Forms
  save: ["Mentés", "Save"], cancel: ["Mégse", "Cancel"], fWhat: ["Mit csináltál?", "What did you do?"], fWhich: ["Melyiket?", "Which one?"], fDate: ["Dátum", "Date"],
  fAmount: ["Összeg (Ft)", "Amount (Ft)"], fAmountHint: ["Díj nélkül, ahogy a Revolut mutatja.", "Without the fee, as Revolut shows it."], fFee: ["Megbízás díja (Ft)", "Order fee (Ft)"], fFeeHint: ["Ingyenes megbízásnál 0, egyébként körülbelül {0}.", "0 if it was a free order. Otherwise about {0}."],
  fPct: ["Hány százalékát adtad el?", "How much of it did you sell? (%)"], fFresh: ["Mennyi volt ebből új befizetés? (Ft)", "How much of this was new money? (Ft)"], fFreshHint: ["Most befizetett pénz, nem egy korábbi eladásból maradt.", "Money you just added, not cash left from a sale."],
  recordTitle: ["Ügylet rögzítése", "Record a trade"], boughtTitle: ["Vétel: {0}", "Bought {0}"], soldTitle: ["Eladás: {0}", "Sold {0}"], optIn: ["Pénzt fizettem be", "Added money"], optOut: ["Pénzt vettem ki", "Took out money"], optBuy: ["Vettem", "Bought"], optSell: ["Eladtam", "Sold"],
  eDate: ["Olyan dátumot válassz, amely nem jövőbeli.", "Choose a date that isn't in the future."], eOld: ["Az appban csak eddig visszamenőleg vannak árak: {0}.", "The app only has prices back to {0}."],
  eCap: ["Ezzel összesen {0} lenne befizetve, ami több a {1} felső határnál.", "That would bring your total to {0}, above your {1} limit."], eShort: ["Hiányzik {0}. Adj meg új befizetést, vagy csökkentsd az összeget.", "You'd be {0} short. Add new money or lower the amount."],
  eAmount: ["Add meg az összeget.", "Enter the amount."], eNeg: ["A díj és az új befizetés nem lehet negatív.", "Fees and new money can't be negative."], ePct: ["1 és 100 közötti százalékot adj meg.", "Enter a percentage from 1 to 100."], eNotOwned: ["Az app szerint ebből nincs neked.", "The app doesn't show you owning that one."],

  // Start
  title: ["Részvényfigyelő", "Stock watcher"], open: ["Megnyitás", "Open"], opening: ["Megnyitás…", "Opening…"], password: ["Jelszó", "Password"], passwordHint: ["Amit a GitHubon megadtál. Ez az eszköz megjegyzi.", "The one you saved on GitHub. This device will remember it."],
  badPw: ["Ezzel a jelszóval nem nyitható meg.", "That password doesn't open the data."], noLoad: ["Nem sikerült betölteni az árakat", "Couldn't load the prices"], noLoadHint: ["Ellenőrizd az internetkapcsolatot. Ha most állítottad be az oldalt, futtasd le egyszer a frissítést a GitHubon.", "Check your connection. If this is a new setup, run the nightly job once on GitHub."], retry: ["Újra", "Try again"],
};
