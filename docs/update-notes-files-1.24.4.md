## Orbit Messenger 1.24.4

- Updates show animated progress through downloading and verification. Choose Later to keep a verified download and get an Android install reminder.
- Orbit can reconstruct a verified signed APK from a smaller patch for the exact installed build. It falls back to the full APK when no compatible patch is available. Install this version once to enable patch downloads on future releases.
- In Notes, tap Mind map in a note to view the root and branches, edit branch text, or add a child. Indented lines carry the hierarchy through Notes sync.
- In Android Files, share a document to Orbit, choose a chat, and review the attachment before sending.

### Building a release patch

Run `python scripts/orbit_apk_patch.py BASE.apk TARGET.apk OUTPUT.odp BASE_CODE` with the previously published APK and the final signed APK. Upload the patch as `Orbit-vNEW-from-BASE_CODE.odp` alongside the signed APK. Include the emitted metadata and the patch URL in `orbit-update.json` under `delta`. Keep the regular APK URL and SHA-256 as the fallback.
