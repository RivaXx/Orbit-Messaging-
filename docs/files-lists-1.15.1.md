# Orbit 1.15.1 · file delivery and Notes lists

Document and spreadsheet uploads could be encrypted successfully but then display
“Encrypted message could not be verified.” The picker supplied `document`/`xlsx`
message kinds, while the decrypted-content validator accepted only `file`.
Those old kinds also skipped redundant outer attachment references when sealing.

The picker and encryption boundary now normalize these kinds to `file`. Valid
older signed document/spreadsheet envelopes can recover their attachment metadata
from the authenticated decrypted content when their outer reference list is empty.
The sender signature, recipient encryption and ciphertext digest remain mandatory.
This compatibility path does not repair genuinely altered messages or lost keys. Older recipient downloads can still require the sender to resend when the original message omitted server-visible storage references; storage authorization is not weakened.

The document picker accepts all extensions. The existing 50 MB file limit remains.
Unknown file formats travel as encrypted files with their original name and bytes.
PDF, spreadsheets and text keep their existing previews. Added local DOCX/PPTX text
previews and ZIP entry listings use the bundled ZIP reader, with input, expanded
text and entry-count limits. HTML/code is displayed as inert text, not executed.
Text previews stop at 1 MB. DOCX/PPTX previews show text rather than full Office
layout; older Office formats, RAR/7z and arbitrary binary formats show an
information panel and a download option, not an invented full document renderer.
Attachment contents are not uploaded to an external preview service.

The Android APK adds a generic file export using the Android document chooser.
It transfers decrypted bytes in bounded chunks, preserves the selected filename
and extension, removes path separators/control characters, and checks completion
and size before allowing a save. The user chooses where the file is written.
This native save path requires the new APK; older APKs can still receive the web
encryption/preview fixes but cannot gain this Android method through web OTA alone.

Notes also addresses the follow-up list request: Enter continues `1. item` numbering,
bullets and checklists; Enter on an empty item exits the list. Checklist mode opens
editable checkbox rows. Each row has its own completion control, Enter adds the
next row, and Add list item appends another. Edits and completion use the existing
autosave and sync path. Undo/redo retain the underlying text representation.

Validation includes cryptographic round trips for documents, spreadsheets,
arbitrary binary files and Saved messages, recovery of affected older signed
envelopes, the existing tampering/authorization suite, local preview browser tests
for DOCX/PPTX/ZIP/HTML and unknown files, and Notes browser tests for numbering,
bullets, empty-list exit, editable checklist rows and completion/autosave.
