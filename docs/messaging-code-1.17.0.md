# Orbit Messenger 1.17.0

The web app and Android package share these changes:

- The home header now uses separate brand and account rows, the original Orbit logo, a slow logo glint and a full profile name. Reduced motion disables the decorative animation.
- Keyboard GIFs and stickers send directly from their preview without opening the crop editor. The send path retains the original file bytes and dimensions, and the buttons have clearer contrast and touch targets.
- The emoji catalog contains 3,963 entries including skin-tone variants and flags. A bundled Noto color emoji font reduces dependence on the phone's installed glyph set. Both picker implementations can reveal additional entries without building every tile at once.
- Chat formatting toggles bold, italic, strike and monospace without inserting placeholder words. Fenced code preserves literal HTML. Quote and bullet controls are available in the chat toolbar. Scheduling retains the existing encrypted server dispatch; tests cover local-time presets and suppression of the send click after a long press.
- Android Settings offers Turn off app PIN lock. The user must confirm the current PIN in a native dialog. Re-enabling the PIN through Change app PIN restores the gate. Device/account encryption keys remain in their existing Keystore storage. With the app PIN lock off, startup skips the PIN gate.
- A generic FCM notification can be upgraded once to a decrypted sender/message preview when the connected, unlocked app receives that message and previews are enabled. This update is silent, duplicates are suppressed and a dismissed notification is not recreated by the upgrade. If Android has fully terminated Orbit, the headless receiver still cannot decrypt chat content and continues to show a generic private alert. This is not a claim of full closed-app message preview support.

## Notes code editing

Notes accepts up to five million content characters. A 20,000-line HTML note is checked for exact local saving, and a 20,000-line source file is checked through the PostgreSQL mutation API. Large code avoids duplicating its block document in synchronization payloads. Concurrent revisions retain existing conflict handling and account permissions.

Code detection covers supported language grammars, including VBA/Visual Basic, HTML/XML, JavaScript, Python, SQL and JSON. A language selector lets the user override detection. Unsupported languages can remain plain text. Code uses a monospace font, highlighted visible lines, indentation controls and a bounded undo history. Code is displayed as text and never executed. Pasting preserves the source exactly.

Formatting is optional. JSON formatting preserves numeric tokens, duplicate keys and string contents. It does not repair arbitrary program syntax. Syntax highlighting is not a compiler or a guarantee that code is valid.

The Notes content and encrypted-envelope capacity migration was applied and its active function definitions were verified in Supabase. Ownership, sharing authorization and revision checks were retained.

## Validation

Browser checks cover exact-byte GIF/sticker sends without the editor, mobile header sizing, Notes photo/checklist flows, 20,000-line local code saving, language selection and multiline indentation without text loss. PostgreSQL tests cover the increased limit, over-limit rejection, repeat-safe migration and existing authorization/conflict cases. Android compilation, installed-app checks and package/signature checks are completed before publication; release verification must not be inferred from this document alone.

Third-party resources: Highlight.js 11.12.0 and Emojibase Data 18.0.0 use their included licenses. The [Noto Emoji font](https://github.com/googlefonts/noto-emoji) uses the included SIL Open Font License. Existing Microsoft emoji artwork keeps its original license.
