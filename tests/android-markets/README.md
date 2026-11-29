# Android Markets smoke test

Run `./tests/android-markets/run.ps1` after installing the current release APK on a disposable emulator. SDK/JDK and signing-key requirements match `../android-gallery/README.md`. Select another emulator with `-Serial emulator-5554`.

The test sets PIN `4836`, unlocks the actual Flutter gate, opens the bundled News market entry and company research, and checks BSE provider frame URLs, frame loading, Android's frame CSP, end-of-day labels, Back to search, Back to News, and frame cleanup. It never sends messages, places trades, or logs into a broker.

The browser regression separately verifies the actual provider quote, drawn historical chart data, financials and comparison content because the app's parent page cannot read a cross-origin chart frame. Run `tests/stocks-browser.cjs` with Playwright available on `NODE_PATH` and Chrome installed. Internet access is required for those real-data checks. These tests cannot establish performance on a physical low-end phone or guarantee ongoing third-party data availability.
