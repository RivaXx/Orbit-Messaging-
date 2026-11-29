# Android Gallery regression

Install the current release APK on a disposable emulator, then run `./tests/android-gallery/run.ps1`. Requires Android SDK 36, build-tools 36.0.0, a JDK, and the same local debug signing key used by Orbit's APK build. Pass `-Serial emulator-5554` to select another emulator.

This test reproduces the default WebView parser losing a ClipData-only Gallery result. It checks single and multiple URI parsing, cancellation and deduplication, then intercepts the real Android chooser and returns a MediaStore photo. It verifies that the actual bundled chat opens preview with readable bytes and a decoded image. It also checks the Chats photo picker followed by selecting Note to Self, Android Share followed by selecting Note to Self, and cancellation leaving preview closed.

The test sets the emulator app's PIN to `4836`, unlocks through its UI and sets a synthetic account in memory. Use an emulator without a real Orbit account. It never sends or uploads a message and deletes its photo fixture when finished. This does not exercise a physical Xiaomi Gallery or cloud photo download.
