# Architecture

## Desktop structure

CGT Desk is an Electron application with a React renderer.

```text
Electron main process
├── Native windows
├── File dialogs
├── Atomic entity-file writes
├── Backup management
├── PDF export
└── Excel file export

Preload bridge
└── Narrow IPC API exposed through contextBridge

React renderer
├── Setup
├── Dashboard
├── Asset Ledger
├── Transactions
├── Import
├── Year-End Values
├── Accounts & Statements
├── Reconciliation
├── Report Center
└── Preferences

Calculation libraries
├── rules.ts
├── fifo.ts
├── validation.ts
├── portfolio.ts
└── reporting.ts
```

## Security boundary

The renderer has:

- `nodeIntegration: false`.
- `contextIsolation: true`.

Filesystem operations remain in Electron main process. The renderer only uses functions exposed through `preload.ts`.

## File persistence

`.cgtdesk` files are currently JSON-formatted application files in the draft architecture.

Writes are atomic:

1. Serialize.
2. Parse once to verify serialization.
3. Write a temporary file.
4. Rename into place.
5. Write a backup from the same payload.

A production version should add encryption and stronger database-backed migration controls.

## Business logic separation

React components should not independently calculate tax results.

Calculations belong in library modules so:

- Dashboard.
- Report preview.
- PDF.
- Excel.

all use the same logic.

## Financial-year architecture

`financialYearEndMonth` lives on `EntityProfile`.

It is passed through:

```text
rules.ts
→ portfolio.ts
→ reporting.ts / Year-End Values
```

This avoids the common error where one screen uses a custom year end while another silently uses a country hard-coded period.
