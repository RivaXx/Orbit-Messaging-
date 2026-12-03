# Orbit Messenger 1.16.0

This release updates the web app and the bundled Android app together.

- Closing the all-activity notification panel acknowledges activity loaded into it. Later activity stays unread. A failed connection does not invent a server acknowledgement.
- Home hides the redundant connection pill, allows profile names to wrap, slows the Orbit title shimmer, and adds footer spacing.
- Emoji categories now follow their actual contents. The previous Animals category contained skin tones and shifted subsequent sections.
- Successfully sent keyboard stickers and GIFs can be retained in encrypted, account-scoped local picker storage. Android receives saved GIFs in its native GIF picker payload. Storage retains a bounded number of keyboard entries.
- Foreground incoming calls open the existing native full-screen presentation with larger Answer and Decline controls. Background presentation still follows Android notification and full-screen-intent permissions.
- Saved checklist notes open with editable checkbox rows. The Notes toolbar background is transparent and checkbox controls have a clearer completion state.
- Notes photos open in a larger viewer with zoom controls. Photo attachment editing adds rotate, square crop and reset before attaching, and an Edit photo action for existing attachments. The original attachment remains until an edited replacement is saved. Editing exports a PNG capped at 2048 pixels on its longest side.
- Trending shows ten headlines, with World, India and country selection. Other country feeds use Google News RSS. Coverage and availability depend on the publisher and region, and the list represents recent headlines rather than a measured popularity ranking.
- Weather startup also attempts geolocation when WebView cannot report permission state. It uses the existing high-accuracy device request, humidity display and refresh schedule. Coordinates are not made more accurate than the device or forecast grid can provide.
- The daily weather companion now has an orange clock face, arms and legs while keeping weather reactions and daily discoveries.
- Note collaboration can prepare an invitation in the selected friend's chat after granting view or edit access. The user reviews and sends the invitation. Opening its note link checks the recipient's current shared-note access on the server; the link itself grants no permission.

Google Calendar OAuth setup remains pending at the owner's request. No Google User Data Policy acceptance was submitted. The existing Add to Google Calendar draft handoff remains available; two-way Google Calendar synchronization is not included.

Validation: 279 existing regression/database tests passed before the last UI additions; focused Notes photo editing/zoom browser checks, sharing permission checks, rich-image checks and new country endpoint checks also passed. Android release compilation, packaged asset comparisons, version and signing checks are required before publication. Real-device background call delivery and Google OAuth sync are not represented as tested by these checks.
