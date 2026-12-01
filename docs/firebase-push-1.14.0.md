# Orbit 1.14.0 · build 240

Orbit now receives native Android notifications through Firebase Cloud Messaging,
including after Android has closed the app process. This requires installing the
new APK; refreshing the web assets alone cannot add an Android service.

## What changed

- Added Firebase Messaging and a non-exported native receiver using the registered
  `com.orbit.messenger` Firebase app. No server credential is bundled in the APK.
- Added authenticated device registration, per-installation proofs, fresh account
  binding nonces and monotonically increasing revisions. An old registration
  cannot overwrite a newer account switch. Device tokens cannot be read by clients.
- Sign-out and disabling notifications invalidate the native binding before any
  network request. Offline revocation therefore hides subsequent old-account
  pushes too. Token refresh is saved natively and enrolled on the next authenticated
  resume or foreground retry. Silent and muted-conversation preferences are synced.
- Added server-side FCM HTTP v1 delivery alongside the existing browser transport,
  with cached OAuth, delivery receipts, retryable failures and pruning only of
  explicitly unregistered tokens. Browser delivery does not depend on Firebase;
  Android delivery does not depend on VAPID keys.
- Background native alerts use Orbit branding and Android MessagingStyle. Reply
  opens the composer after unlocking; Mark as read and Mute run after authentication
  and conversation-membership validation. Activity alerts open the notification
  inbox. Incoming-call alerts open the conversation, without automatically answering.
- Native live and Firebase alerts share bounded delivery identities, preventing
  a duplicate alert when both transports receive the same event. Each new message
  is still eligible for its own notification sound.
- Headless payloads contain routing identifiers, a binding nonce and an expiry,
  never decrypted chat content, sender photographs or personal alert text. Locked
  notifications say that a new message/activity is available. Rich live previews
  remain governed by the existing preview preference and app unlock state.
- Android note reminders keep using the existing local reboot-safe alarm system,
  avoiding a second Firebase notification for the same reminder.
- Updated notification settings with Firebase connection/retry status. Older APKs
  receive a clear instruction to install the new native version.

## Validation

- 276 regression/database tests passed, including native registration permissions,
  proof validation, monotonic account rebinding, offline sign-out, enrollment races,
  private payloads, per-device receipts, mute rules and transient server failures.
- Four full-app browser suites passed for the activity inbox, Notes controls,
  shared-note viewer/editor and owner sharing permissions.
- Release APK build succeeded. Packaged web assets match source. Package/version
  and signing certificate are verified against the existing Orbit release.
- A disposable Google APIs Android 15 emulator passed native receiver checks for
  wrong accounts, stale bindings, expired pushes, mute, logout, duplicate alerts
  and account-switch races.
- Real FCM delivery passed using the exact HTTP v1 sender helper from the backend:
  Orbit's process was confirmed absent before sending; Firebase restarted it and
  posted a private MessagingStyle notification with Orbit branding and three
  guarded actions. No real user's device, account or conversation was used.
- Live migration `202612010003_android_push.sql` and the updated
  `orbit-message-push` function were deployed to `dhtbiggamuwoqurguhib`.
  Database verification confirmed private tokens, registration permission,
  a configured webhook, an active retry job and zero pending/failed dispatches
  at the time of the check.

## Installation and practical limits

Install 1.14.0 over the current app, open it, unlock and sign in, then allow Android
notifications. In Settings, connect background alerts and check for the Firebase
connected status. Existing notification preferences are preserved; users who
turned notifications off must enable them themselves.

Google Play services and connectivity are required. Android's explicit Force stop
blocks delivery until the user opens Orbit again. Manufacturer battery restrictions,
notification-channel settings and offline devices can delay or silence alerts.
The update does not bypass Android controls or keep a permanent foreground service.

Firebase Cloud Messaging remains free; billing was not enabled. Supabase's existing
free-quota warning remains relevant to backend availability. The signing credential
must be rotated before 1 December 2027; see `firebase-setup.md` for its protected
location and server-secret configuration.
