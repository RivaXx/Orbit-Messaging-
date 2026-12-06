# Orbit Messenger 1.21.1 (260)

My Debts now offers **Pay off remaining balance**, or **Mark remaining balance received** for money owed to you. Review the exact remaining amount and confirm; Cancel leaves the record unchanged. Full and partial repayments may be recorded before the due date.

A payoff records a dated payment for precisely the remaining balance, retains previous repayments and the original amount, sets the outstanding balance to ₹0, strikes through the settled debt name, and removes its due reminder. Settled records remain searchable and available in history. Undo repayment restores the balance and reminder. Notes cards display Settled rather than an outstanding due date.

Duplicate submission is guarded during saving. Failed saves keep the debt open and display a readable message, including when a rejected value is an object instead of an Error. Existing offline Notes storage, account guards and conflict handling remain in use; no database migration is required.

Validation: exact-paise payoff tests for both debt directions, prior partial payments, a large balance, storage round-trip and undo; browser checks for confirmation/cancel, duplicate clicks, simulated object errors, reminder removal/restoration, settled styling, durable reload and existing debt/profile navigation. Signed Android assets and release checksum are verified before publication.

Install over your existing Orbit app and open it once. The matching web update is also published.

All 290 unit/logic tests pass. APK package com.orbit.messenger, version 1.21.1 (260), signing certificate matches previous Orbit releases; all checked bundled assets match source, and 16 KB alignment/signature checks pass. SHA-256: `4eb41ac1f61e27a87332b259c72c203c0ae83d08f2ad2c1590d5304763ffab9f`.
