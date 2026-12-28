# Stock watcher

A private page that suggests at most a few Revolut trades a month. GitHub downloads prices on weekday nights; you open the page when you feel like it. It never trades for you.

## Setup (about 15 minutes, once)

1. **Get a price key.** Register for the free Basic plan at https://twelvedata.com/register and copy your API key.
2. **Create a public GitHub repository** (free GitHub Pages needs it to be public) and push this folder:
   ```
   git init -b main
   git add .
   git commit -m "Stock watcher"
   git remote add origin https://github.com/YOUR_NAME/YOUR_REPO.git
   git push -u origin main
   ```
3. **Add two secrets**: repository Settings > Secrets and variables > Actions > New repository secret.
   - `TWELVE_DATA_KEY`: the key from step 1
   - `PAGE_PASSWORD`: a long password you don't use anywhere else (12+ characters, ideally 4 or more random words)
4. **Turn on the page**: Settings > Pages > Source > **GitHub Actions**.
5. **Run it once**: Actions > Nightly scan > Run workflow. It takes about 8 minutes, because the free plan allows 8 prices a minute.
6. Open `https://YOUR_NAME.github.io/YOUR_REPO/` on your phone, enter the password, then choose "Add to Home screen" in the browser menu.

After that it runs on weekdays at 22:17 UTC.

## Each month

The page is in Hungarian; switch to English under Beállítások (Settings) or on the login screen. Open it on a weekday. If it suggests something, do it in Revolut, then tap "I bought it" or "I sold it". The alternatives under a purchase use the same order, so pick only one. If it says "Nothing to do", close it.

## The rules

**Orders.** Sales come first, then purchases. It uses your plan's free orders and suggests a paid order only if the fee is at most 1% of it.

**Buying.** Three holdings: one world ETF and two stocks from different sectors. A stock must be in the top 10 of 50, be up over 12 months, and be above its 200-day average price. If the world market is below its own 200-day average, no new stocks are bought.

**Ranking.** 6- and 12-month returns, skipping the latest month, divided by how much the price jumps around. This is a simplified version of how MSCI builds its momentum indexes.

**Selling.** A stock is sold when it is below its 200-day average **and** has either dropped to the bottom half of the ranking or fallen 15% since you bought it. The world ETF is never sold on a dip.

You can change most of this under Settings. The stock list is in `universe.json`, and the decisions are in `site/engine.js`.

## Good to know

- **Privacy.** The repository is public, but prices are encrypted with your password and your trades stay in your phone's browser. Use Settings > Save backup now and then. The public `history` folder holds one plain ranking per month, with nothing about you.
- **If prices get old:** GitHub can switch off scheduled jobs in public repositories after 60 days without activity. It emails you; click Enable on the Actions page. The page stops making suggestions if prices are more than 7 days old.
- **Price licence.** Twelve Data describes its free plan as being for evaluation and internal use. Keep the page to yourself and don't publish the decrypted prices.
- **Values are estimates.** The app uses closing prices, and follows the world ETF through a similar US fund (VT). Revolut shows the exact value. Dividends aren't counted.
- **Tax.** The CSV helps you check; use Revolut's own statement for the return.
- **Not financial advice.** These are fixed rules, and they can lose money.
