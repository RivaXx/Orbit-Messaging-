# Orbit Messenger 1.22.2 (263)

Debt, expense and monthly budget records no longer appear as individual cards in the default Notes or Pinned views. My Debts and Expenses have their own prominent shortcuts below the Notes collections. Finance calculations, repayments, budgets, exports and offline/sync storage retain their existing data and behavior; this update does not migrate or delete records.

Archive and Trash retain finance records for recovery. To inspect an underlying record or conflict copy, explicitly select its Debts or Expenses folder in Notes filters. Normal notes remain visible even when they have an Expenses label.

Notes search, collections, wallpaper, view switching, selection, card menus and creation now use consistent bundled SVG icons. Finance screens add matching navigation, category, debt, editing, notification, close and file-format icons. Frequent secondary actions use compact icon controls with accessible names and tooltips; financial amounts, input labels and confirmation text remain readable. Mobile layouts keep the active collection caption, with every collection named for assistive technology. Light/dark themes and reduced-motion behavior are preserved.

## Validation

- All 296 unit/logic tests passed on the project's Node 24 runtime.
- Browser regression verifies default/search/pinned finance isolation, ordinary labelled notes, archive recovery, explicit-folder access and unchanged note/finance payloads.
- Mobile/tablet layout checked at 360, 390 and 768 pixels; icons work without external font loading.
- Notes control regression covers search, filters, grid/list, selection/archive/undo, templates, trash/restore and label rename.
- Finance browser regression covers Python totals, expense edits, budgets, calendar/insights, durable reload and Excel/CSV/PDF exports.

No backend schema or cleanup changes are required. All Notes, profile photos and chat data remain intact.

Signed APK version, bundled assets and certificate compatibility verified. SHA-256: 79e83da287bd3a20b7cbfd293a622404cf5baf59ef89af698251fef0603ecac7.
