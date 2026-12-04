# Orbit Messenger 1.18.1 · build 255

Android background delivery no longer discards a valid FCM event merely because the WebView recently sent a foreground heartbeat. Native and page notifications continue to share event deduplication, account/binding validation, expiry, mute and sign-out guards. Temporary registration failures retry with bounded backoff while the same account is visible and online.

Settings → Check notification delivery reports Android permission, message channel, Firebase registration, battery/background restrictions, last received push and the native receiver result. It includes a local test alert and separate links to message notification settings and app battery/autostart settings. A local test is not a remote Firebase delivery test.

Full-screen access is used for calls and alarms, independently of message alerts. Opening full-screen call settings when access is already granted no longer sends the user back to the permission page. The package ID and existing signing certificate are retained. Android and the phone vendor control this permission; Orbit cannot silently grant it or guarantee retention if an installer or OS revokes it. On Xiaomi/MIUI/HyperOS, background autostart and battery restrictions may still require the owner's action. Android Force stop prevents delivery until the app is reopened. Fully terminated-app message previews remain private/generic.

Startup preloads shared chat module dependencies and skips rendering inactive Android screens. It prepares the bundled WebView earlier, skips unnecessary biometric capability checks when the PIN gate is off, defers keystore initialization until cryptographic use, and loads the code highlighter when Notes needs it. No login, encryption or PIN checks were bypassed. A 1 ms cold start is not an achievable guarantee. In the constrained two-core/1 GB Android emulator comparison, first contentful paint improved from about 10.8 s to 5.6 s and document readiness from 12.0 s to 7.4 s. These are fixture measurements, not a guarantee of real-device or authenticated network timing.

## Notes code workspace

Code opens in an expanded workspace with virtualized line numbers, larger monospace text, current line/column, a language selector, indentation controls and Go to line. Collapse restores note controls. Existing autosave and source-preserving storage remain in place, including the five-million-character limit and the tested 20,000-line saving path.

- Python runs explicitly on the device using bundled Pyodide 0.27.7 and its Python standard library. It supports stdout, stderr, multiline stdin and syntax/runtime error line navigation. The APK contains all runtime files; the web app downloads verified public runtime files on first Run and caches them for later and offline use. Downloads show progress and stop on cancel. Initialization has a 45-second deadline in the APK and a three-minute first-use deadline on the web; execution has a 10-second deadline and a Stop button. Closing, backgrounding or locking the editor releases the frame/worker. Heavy programs can still exceed device memory limits.
- The worker runs inside an opaque-origin frame without Orbit's account storage or native bridge. Runtime files are fetched and verified by the owning app before they are transferred into the isolated frame. The runtime frame receives only the source, stdin and public runtime buffers; its network policy permits only the public bundled runtime path. An internal nonce distinguishes trusted runtime messages from user-code messages, so a program cannot spoof completion to cancel the execution deadline. The worker is terminated when execution finishes. The source is not sent to a remote execution service.
- HTML renders in an isolated preview with scripts and network access disabled. HTMLHint reports supported markup issues with line/column and jump-to-line navigation. This is an HTML preview and validator, not JavaScript execution, a full browser developer console, Android terminal or complete VS Code implementation. External Python packages and Android APIs are not provided.

## Invite friends

[Get Orbit](https://orbit-messaging.vercel.app/download.html) is a permanent public download page. It reads the latest release manifest, validates the official GitHub APK URL and displays the version/checksum. Friends can download, install and create an account, or use the web app. The in-app invite shares this page. Future versions retain the same URL.

## First-use download repair

Large Python binaries and the optional emoji font are no longer eagerly downloaded during web service-worker installation. Python starts only when Run is used; its files are integrity checked and cached separately from account data. An isolated frame runs from a verified template with transferred public buffers, avoiding repeated downloads from opaque-origin frames. The APK continues to use its bundled offline files.

## Verification

Regression coverage includes transient registration recovery, stale-account retry cancellation and safe download links. Browser checks exercise Notes autosave and the 20,000-line editor, Python output/input/error lines, denied access to account storage, infinite-loop Stop with worker cleanup and HTML preview/validation without script execution. Android checks cover the bundled runtime and native notification receiver. Package/source hashes, signing continuity, release assets and production deployment are verified before publication.

Third-party runtime resources include Pyodide 0.27.7 (MPL-2.0), CPython (included license), and HTMLHint 1.7.1 (MIT). Their licenses accompany the bundled files.
