# Orbit Messenger 1.22.3 (264)

Notes adds dedicated Personal and Work sections with matching icons and active states. New notes opened from either section are automatically filed there. Existing Personal/Work labels are recognised without rewriting data; an explicit category takes priority. The editor's Category action lets you choose Personal, Work, Unfiled or a custom folder. Reassigning a category clears conflicting built-in category labels while keeping other labels.

The note and template palette expands from 5 to 12 coordinated colours: Neutral, Sky, Sage, Rose, Honey, Lavender, Teal, Peach, Sand, Slate, Mint and Coral. A visual radio-button swatch picker replaces the plain colour dropdown. Template cards gain a matching accent edge, and notes created from templates retain their colour and category. Colour filters and backup import understand the new values.

All existing notes, templates, finance records, chat content and profile photos are retained. Debt, expense and budget entries remain separate from the default Notes, Personal and Work sections. Archive, Trash and explicit finance-folder recovery remain available. No backend migration is required.

## Validation

- 296 unit/logic tests passed on Node 24.
- Browser checks passed for automatic filing, legacy labels, reassignment, finance isolation, all 12 swatches, template inheritance and durable reload.
- Layout checked at 360, 390 and 768 pixels, including light/dark screenshots.
- Existing Notes controls and finance-isolation regressions passed.

Release includes matching web assets and a signed Android APK with package, version, asset and certificate verification.

Verified APK SHA-256: 2a19f8115935b15b29c63d2b88e52d9093bfe854053025d99ae15284b401dc3c.
