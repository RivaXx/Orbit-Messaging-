# Orbit Messenger 1.23.0 (265)

This release repairs chat startup, large Gallery selections, the keyboard Enter key, photo tools and view-once delivery in both the web client and Android APK.

- Cached chat decoding no longer waits for online reaction/poll queries. Previously pinned public sender keys can verify cached signed history offline; live queries still check the server directory and substituted keys fail closed. Private keys and plaintext chat content are not added to localStorage. First-time history still requires a connection and chat security must be unlocked.
- Select up to **250 attachments**, **49 MB per file** and **512 MB total**. The queue splits large selections into ordered albums of at most 50 attachments / 96 MB, preserving stable upload indices and monotonic message timestamps. Partial queue failures retain only the unsent selection for retry. Provider order is preserved; numbered previews also provide manual earlier/later controls. Android ClipData takes priority over a possibly out-of-order focused data URI. A Gallery app may still supply a different order from the order in which the user tapped; the preview makes that order explicit and editable.
- Uploads and thumbnail generation run serially. Only nearby thumbnails are decoded, persisted originals leave the RAM cache once durable encrypted storage owns them, and uploaded checkpoint blobs are released. Originals remain on-device for safe retries until message confirmation. Existing original-quality daily allowances still apply; Standard/HD selection does not use that allowance.
- Enter and Shift+Enter insert newlines. Ctrl/Command+Enter is the explicit send shortcut; the Send button remains available, including long-press scheduling. A compact composer replaces heavy button surfaces; formatting opens from Aa. Bundled SVG controls work without an external icon font.
- Cropper 1.5.13 JS/CSS is bundled locally, with its existing script SHA-384 verified. Crop/rotate, text, emoji, drawing/undo, HD, save, previous/next, add and remove operate on the selected photo. Drawing completes the stroke tail and can draw over existing layers.
- The deployed view-once function now permits the existing authenticated APK origin. A tested bucket migration adds application/octet-stream for encrypted uploads while retaining private visibility, owner policies and the 10 MB cap. The viewer decodes before showing the image and marking its local opened state, clears its object URL on close/backgrounding and blocks reopening. The server still enforces one-time consumption; an interrupted download after consumption cannot be guaranteed recoverable.

## Validation

- 301 unit/logic tests passed, including real signed offline-history decryption, substituted-key rejection, 120-file order, bounded chunks, partial failure/retry and Enter/IME behavior.
- Browser regression passes with outside network access blocked for 120-photo preview, numbering, reordering, navigation, add/remove, crop, rotate, text, emoji, drawing/undo, HD, save/send and newline/formatting controls. View-once uses synthetic authenticated responses to verify display and blocked reopening; customer photos are not consumed in tests.
- Isolated PostgreSQL test verifies the MIME migration is idempotent and preserves private visibility, size limit, Notes and avatar bucket settings.
- Live APK-origin preflight verified after Edge deployment; live SQL verified private bucket MIME settings and existing consume RPC.
- Android Gallery instrumentation covers 120 ClipData entries and focused-URI ordering and compiles against SDK 36. No emulator/device was attached for an instrumentation run. Physical Gallery-provider and two-device network validation remain device checks.

Notes, finance records, profile photos and chat data are retained. No production purge or paid-plan change is part of this release. Storage availability and server quotas continue to govern uploads; quota failures retain queued files and show a specific explanation.

Verified APK SHA-256: 0b2053f455ca8b3fb038f42b06746e7510de26131f1a9ffbda5ff4891e1a30e7. The bundled Cropper redistribution notice is assets/vendor/CROPPER-LICENSE.txt.
