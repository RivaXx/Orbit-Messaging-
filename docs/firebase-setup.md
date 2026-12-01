# Orbit Firebase setup

Configured on 1 December 2026 under rivaldo.a.rodrigues@gmail.com.

## Account configuration

- Firebase project: `orbit-messenger-ce20c` (Orbit Messenger).
- Project number / FCM sender ID: `516556759382`.
- Android package: `com.orbit.messenger`.
- Firebase Android app ID: `1:516556759382:android:0d557c63dcfe81a6b576f7`.
- Plan: Spark. No billing activation or upgrade was performed.
- Cloud Messaging HTTP v1: enabled.
- Optional Analytics and Gemini assistance were disabled during project creation.
- Android client configuration: `apk/android/app/google-services.json`.
  This file contains client identifiers, not the server private key. It was
  assembled from the registered app identifiers and the existing Firebase-created
  Android API key shown in Google Cloud, because the console download did not
  complete through the browser automation.

## Backend identity

Dedicated service account:
`orbit-android-push@orbit-messenger-ce20c.iam.gserviceaccount.com`.

Its only project role is **Firebase Cloud Messaging API Admin**
(`roles/firebasecloudmessaging.admin`). It has no Owner, Editor, Firebase Admin,
database or storage role.

A locally generated RSA-2048 key was registered by uploading only its public
X.509 certificate. The private key was not uploaded to Google Cloud or placed in
this repository. A protected local backup is under
`%LOCALAPPDATA%/Orbit/credentials/firebase/` with inherited filesystem access
removed and access granted to the current Windows account and SYSTEM.

The credential expires on **1 December 2027 at 12:30 UTC**. Rotate it before that
date and update the backend secret; an expired credential stops push sending.

Supabase project `dhtbiggamuwoqurguhib` now has these Edge Function secrets:

- `ORBIT_FCM_SERVICE_ACCOUNT_BASE64`: base64-encoded service account JSON,
  including the private key. Base64 is an encoding; protect it as a credential.
- `ORBIT_FCM_PROJECT_ID`: `orbit-messenger-ce20c`.

These secrets must only be consumed by server code. Never copy them into web
JavaScript, Android resources, build arguments, APK assets, logs or releases.

## Verification and remaining integration

Google OAuth accepted an RS256 assertion signed with the registered key.
An FCM HTTP v1 `validate_only` request with a deliberately invalid, synthetic
device token returned `400 INVALID_ARGUMENT`, not an authentication error.
No real device token was used and no notification was sent.

The account setup is integrated in **Orbit 1.14.0 (build 240)**. Its native
Firebase service, authenticated installation registration/revocation, backend
HTTP v1 transport, routing, deduplication and privacy guards are implemented.
Real Firebase delivery to a killed app process was verified on a disposable
Google APIs emulator. Users must install the new APK, allow Android notifications
and connect background alerts while signed in. Existing browser push is preserved.
See `firebase-push-1.14.0.md` for validation and platform limitations.

The live Supabase dashboard showed an existing "EXCEEDING USAGE LIMITS" warning
and said service can stop when the free quota is exhausted. No Supabase plan
change was performed. FCM itself is free; backend execution and database use
remain subject to Supabase's own quotas.

Official pricing: https://firebase.google.com/pricing
Key registration: https://docs.cloud.google.com/iam/docs/keys-upload
