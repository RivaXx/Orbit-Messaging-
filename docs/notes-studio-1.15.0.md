# Orbit 1.15.0 — Notes studio

This update addresses the six Notes requests on the web and in the Android APK.

1. **Formatting controls:** preserve selection on touch, toggle bold/italic/code/highlight wrappers off as well as on, toggle line prefixes, and keep formatting controls available in Preview. Undo and redo retain text and selection. Notes continue to store portable Markdown; Preview displays the formatted result.
2. **Checklists and dated reminders:** Preview has real checkboxes that update the saved note, alongside the existing card checkboxes. The Reminder sheet saves a date/time, repeat and snooze rules through Orbit's existing reminder system and Android alarm scheduler. Add to Google Calendar saves the Orbit reminder first, then opens a prefilled Google event draft for the user to review and save. This is a one-off Calendar handoff, not automatic or bidirectional account synchronization; Google reminder settings are managed in Calendar. The date/time applies to the note or checklist as a whole, not separate deadlines for each line.
3. **Modern layout:** a two-column mobile grid, larger editor typography, rounded paper surfaces, clearer search/actions, softer cards, keyboard focus outlines and reduced-motion support.
4. **Wallpapers:** seven paper styles (plain, linen, sage, sunrise, lavender, ocean and midnight) plus custom photo upload for the Notes home and individual note editor. Photos are resized before saving. Appearance is account-scoped and saved on this device; it does not sync to collaborators. Storage failure keeps the previous wallpaper.
5. **Opening images:** attached photos and drawings now open in a large viewer by click, touch or keyboard. The viewer owns a separate object URL, so clearing the thumbnail does not break an open image. Closing releases that URL.
6. **Attachment presentation:** responsive image cards, rounded previews, separated attachment actions, accessible open labels and a contained full-size image view. Existing voice, drawing, OCR and attachment storage paths remain in use.

Validation: 270 regression/database tests passed. Full-app browser checks cover Notes filters, views, selection, archive/undo, templates, trash, labels and sharing. The added Notes studio browser flow directly exercises formatting, undo/redo, checklist completion with autosave, home and note papers, a dated reminder, Calendar draft routing with correct dates, photo attachment and image opening. Calendar navigation uses a test route, so no real event was created during testing.

Android uses the existing reminder permission and precise-alarm settings. Exact timing depends on Android granting alarm permission; Google Calendar notifications require saving the event there. Existing Firebase messaging is preserved.
