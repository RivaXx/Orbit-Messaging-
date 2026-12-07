# Orbit Messenger 1.22.1 (262)

Adds a protected storage console in Settings for the verified primary admin, rivaldo.a.rodrigues@gmail.com. The backend checks the existing account ID and verified email; ordinary users cannot invoke cleanup.

Review shows bucket usage and eligible chat files before any deletion. Clearing requires a current server snapshot, an acknowledgement and typing **DELETE ALL CHATS**. Cleanup removes eligible current and legacy chat records and deletes their physical files through the Storage API. It verifies removal and reports file/byte progress, with retry and resume for interrupted work.

**All Notes and users' profile photos remain protected.** This includes shared notes, attachments, historical references, code, debts, expenses, reminders and collaboration. Notes storage is excluded; referenced profile and Notes files in chat buckets are retained. Deployment itself has not purged customer content.

Protected files, accounts, system/database overhead and delayed usage metrics mean total Supabase usage will not become zero. New messages and uploads after the reviewed cutoff are retained.

## Validation

- 296 unit/logic tests passed.
- Isolated PostgreSQL-compatible integration verified protected Notes records remain byte-identical, legacy attachments, review authorization, idempotent resume and removal verification.
- Browser tests verified confirmation, cancellation, retry/resume and unchanged local Notes data.
- Production schema and cleanup function deployed; read-only inventory succeeded. Native-origin CORS verified; anonymous inventory requests rejected.
- Signed APK package, version, assets, certificate compatibility and native alignment verified.

APK SHA-256: `6a73e1efb7db7a60139ac54de558f444b51a6b321ba480b410abd0845b390a26`.
