# Orbit 1.24.0 (266)

Scheduled messages now have a pinned countdown below the chat header, outside the scrolling feed. A dashed pending bubble shows the same job. The card shows the earliest pending/failed message, an editable suggested event name, local delivery time, hourglass sand tied to elapsed time, hours/minutes/seconds, a progress bar, collapse control and +N more. Edit time, Send now, Cancel and failed-send retry operate on the server record.

The existing encrypted scheduler remains authoritative with Orbit closed. PostgreSQL checks due jobs every five seconds, serializes dispatch/edit/cancel and prevents duplicate delivery by message UUID. Delivery can occur a few seconds after the displayed deadline; the UI shows Sending until server confirmation. Account or conversation membership changes fail closed. Titles and message text stay in the encrypted signed envelope. Server records survive restarts, with an account-scoped IndexedDB cache containing encrypted envelopes for local restoration. Only the visible chat runs the one-second UI tick; remaining time is recomputed from timestamps.

Use Sch, or hold Send, to schedule. Use the clock control in the Aa formatting toolbar to set disappearing-message duration for new outgoing messages in that chat. The signed duration is checked against the public server duration, starts at actual server insertion and cannot be changed after sending. Amber timer pills include a progress ring. Content is removed locally at the deadline and the server publishes the encrypted deletion tombstone to other clients. Previously sent screenshots, downloads and OS notifications cannot be recalled. Media bytes become eligible for reviewed orphan cleanup only when no protected reference remains.

Notes has a separate Countdowns collection; Orbit Calendar projects the same schedules without creating extra Note records. Editing or cancelling updates all three views. This does not configure the still-pending Google Calendar OAuth consent workflow. Chat and photo-send controls now use equal 44px dimensions and a circular border. Inter and JetBrains Mono are bundled with their OFL licenses and offline cache entries.

## Storage

The new admin-only **Reclaim abandoned uploads** review preserves all chat history and referenced media. It excludes every Notes table and Notes attachment bucket, cached historical Note references, account/group/profile pictures, unknown buckets, and objects created or modified within seven days. Each batch rechecks current references and object identity. Actual deletion uses the Storage API; bytes count as reclaimed only after the object disappears from Storage metadata. No SQL deletion of storage.objects is used. A ten-minute review and the exact confirmation phrase are required. Existing whole-chat cleanup remains a separate operation.

On 11 December 2026, the owner approved one 378-file snapshot. All 378 abandoned objects were verified removed: **62,341,298 bytes reclaimed**. Live listed storage decreased from **624,870,750 to 562,529,452 bytes**. Before/after checksums matched for secure Notes, Note versions, Note changes and user profiles; zero protected Note/profile files were removed. No paid-plan or bucket visibility change was made. Supabase's historical usage/billing counters can lag live object usage; upstream quota restrictions cannot be bypassed by the app. Upload failures retain the local queue and now explain this distinction.

## Validation

- 305 unit/logic tests, including service-role proof, primary-admin enforcement, exact snapshot paths and rejection of whole-chat deletion through the dashboard orphan path.
- 17 isolated PostgreSQL checks cover Notes sharing/offline storage, profile/Note preservation, orphan rechecks, ownership, past times, stale schedule revisions, cancellation, dispatch idempotency, failed-send recovery and immutable expiry.
- Browser checks cover the pinned card's actual position, ticking clock, circular controls, Edit/Send now/Cancel, full schedule list, Calendar projection, expiry, immediate cancellation inside Notes, preservation of the normal Notes collection and 320px layout. The existing Notes category/template flow and 120-photo editing/order/view-once flows also pass with outside network access blocked.
- Live Supabase migration, active five-second jobs, protected orphan endpoint and actual Storage removal verified. APK-origin CORS preflight returns the release-266 endpoint marker.
- Android release build succeeds. Bundled source/fonts/assets and the existing signing certificate are verified. No Android device or emulator was attached; physical two-device scheduling, sleep/resume and notification checks remain device validation.

APK SHA-256: `b72913c1b9dc996f0498ff4095ad6cd4833c09ca071708c03e5dd1996c109589`.
