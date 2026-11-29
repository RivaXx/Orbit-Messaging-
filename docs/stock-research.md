# Orbit Markets

The previous Stock markets category aggregated RSS headlines. Orbit Markets adds company discovery and full-screen research on Android and web while preserving the news feed.

## Free data release

The user selected free end-of-day data instead of a licensed real-time feed. BSE prices are labelled end-of-day throughout the UI. No quote is manufactured, interpolated, scraped from Finology or labelled live. Public instrument lookup uses Upstox's documented BSE instrument file; it contains identifiers and company names, not prices. TradingView's hosted widgets supply company quotes, interactive price charts, financials, technical indicators, profiles, news, comparisons and a screener where their free coverage permits.

Documentation reviewed 2026-11-29:

- https://upstox.com/developer/api-documentation/instruments/
- https://www.tradingview.com/widget-docs/markets/asia-pacific/
- https://www.tradingview.com/widget-docs/widgets/charts/advanced-chart/
- https://www.tradingview.com/widget-docs/widgets/symbol-details/fundamental-data/
- https://www.tradingview.com/widget-docs/faq/data/
- https://finology.in/support (Ticker prices are delayed 15 minutes)

## Boundaries

This is a company-research experience using Finology as a functional reference, not a complete copy. FinStar scores, premium tools, analyst-authored bundles, brand mappings, custom valuation models, promoter pledging, and Finology-specific financial tables are not reproduced. A labelled external link opens Finology research. The free provider controls symbol and financial-field coverage, so some panels may be unavailable. The comparison feature compares price performance, not independently calculated fundamental ratios. The screener is provider-hosted. No broker login, order placement or simulated investment recommendations are added.

Real-time NSE/BSE prices, a custom streamed price header, custom financial tables and proprietary research require a separately licensed data API and integration; no API account exists yet. A paid TradingView personal subscription does not grant real-time website widget data.

## Performance and isolation

No charts, stock search requests or market polling run on app startup. Search is debounced, aborts superseded requests and ignores stale results. The server reuses the instrument directory for 24 hours, coalesces concurrent downloads and limits compressed/decompressed response size. Search returns at most 24 records. A provider failure returns a useful error; existing saved companies remain available. Watchlists are scoped to the local Orbit account, bounded to 50 companies, and remain usable in memory if storage is full. They do not sync across devices.

There are at most two provider frames in the overview and one in other sections. Closing, switching sections, or backgrounding removes frames. The chart origin is explicitly allowed in Android and web frame CSPs. Remote code runs in a cross-origin sandboxed provider frame and never in Orbit's parent document. Provider message handling checks both origin and the active frame source. Reduced motion disables Orbit transitions; TradingView controls its own chart rendering. Network access is required for charts and fresh searches. Offline saved symbols do not include cached quote or financial data.

## Checks

Run `node --test tests/stocks.test.mjs` for symbol validation, directory normalization, search ordering, watchlist limits, comparison limits, and provider URL isolation. The browser regression checks actual BSE provider data, search, chart range switching, watchlist persistence, back/cancel, frame cleanup and light/dark layouts. Test the signed APK's bundled page and frame CSP before publishing the APK and matching OTA manifest.
