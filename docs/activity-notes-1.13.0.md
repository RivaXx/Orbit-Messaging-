# Orbit 1.13.0 · build 230

The Notifications bell now opens a full-screen activity inbox with unread counts, All/Unread/Messages/Reactions/Friends/Alerts filters, a person filter, pagination and mark-as-read controls. Message and reaction items open their authorized conversation. Incoming requests have Accept and Decline actions. Activity is stored on the server per recipient and catches up on reconnection; existing pending friend requests are imported without replaying old system sounds. Other activity history starts with this update.

Friend-request fixes:

- The email/username form previously read an input ID that did not exist in the page, causing silent no-ops. It now resolves an exact email or @username and submits a checked server operation.
- Accept/Decline previously ignored returned Supabase errors and could announce success after a rejected write. The client now checks errors, and the server validates the recipient and current request state.
- Duplicate and reciprocal requests are handled explicitly. Request creation is serialized and blocked pairs are rejected. Both the RPC and legacy insert path enforce the request limit of 30 per hour.
- Friends have a Remove friend control with confirmation. Both accounts receive an activity record identifying the other party. Connected devices can alert; browser push uses the existing push infrastructure. Removing a friendship does not delete chat history. Empty friend caches are cleared so removed people do not reappear from a stale list.

Send alert lets a signed-in user search another account by name or @username and send a personal alert of 1–240 characters. Blocked pairs are excluded, self-alerts are rejected, retries are idempotent, and limits allow 10 alerts per hour with at least 30 seconds between alerts to the same person. These alerts are separate from encrypted chat messages; the composer says so. Sending from the editor is disabled while a request is in flight.

Activity permissions use RLS and authenticated server functions. Clients can read only their own rows and cannot insert arbitrary events or change another account’s read state. Message/reaction events store generic labels and conversation/message identifiers, not decrypted chat text. Account switches and sign-out close the inbox and clear its displayed data. Native activity notifications use Orbit branding and a social category; tapping them returns to the authenticated inbox. Locked or disabled previews hide private alert text. Already-read or resolved requests are skipped by browser push.

Encrypted reaction events record only actor/parent metadata and say “updated a reaction”; the encrypted event may represent an addition, change or removal, so the server does not invent an emoji or expose ciphertext.

Live activity alert suppression checks actual foreground focus. Leaving the inbox open and then switching away from Orbit still allows a system alert; the browser regression exercises that background-inbox case and duplicate prevention.

Notes has refreshed typography, tinted cards, contextual menus, collection counts, a quick grid/list switch, larger touch targets, lighter surfaces and reduced-motion support. The existing offline store, sync, encryption and attachments remain in use. Control fixes include immediate filter reset, appropriate shared-note filter availability, template creation opening the new personal note, contextual New template, and clearing active searches/filters before creating a note so it does not disappear from its collection. Search, colour filters, reset, grid/list, selection, archive/undo, templates, trash/restore and label rename are exercised in a full-app mobile browser test. Existing shared-note tests remain included.

Deployment: migrations `202612010001_activity_center.sql`, `202612010002_encrypted_reaction_activity.sql` and the updated `orbit-message-push` Edge Function were deployed to `dhtbiggamuwoqurguhib` on 1 December 2026. The existing deployed handler was compared against the previous source before applying the activity-only change. Existing call, message, note and subscription validation paths remain covered by regression tests.

## Unfinished dependency

Reliable instant Android alerts after the OS terminates Orbit are **not solved in this release**. The user confirmed there is still no Firebase project. No native closed-process push transport is configured. Permission alone cannot supply that transport. Native notifications can display while Orbit remains connected; durable missed activity appears on reopening. Settings and the inbox describe this limitation. FCM (or an equivalent configured Android push transport) and a physical-device closed/background delivery test are still required. This release does not claim end-to-end delivery on physical phones or guaranteed frame rates on low-end hardware.

## Verification

All 268 automated regression/PostgreSQL checks passed. The automated suite covers friendship lifecycle/recipient checks, duplicates, unfriend events, blocking, alert retry/rate limits, private activity reads, message/reaction history, push preview masking, resolved/read suppression, and notification routing. Mobile browser checks cover inbox filters, friend acceptance, username alerts, marking read, duplicate-alert prevention, account cleanup and the Notes control flows. Android emulator instrumentation checks the installed version, Notes/shared editing navigation/autosave, real native activity notification creation, Orbit branding, notification-tap routing and locked preview privacy. APK assets, version and the existing signing certificate are verified before release; production assets and the OTA digest are verified after publication.
