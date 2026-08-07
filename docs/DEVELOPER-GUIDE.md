# Developer Guide

## Code-commenting policy

The v0.9 source includes module-level comments and function-level comments around business-critical code.

Comments should explain:

- Why a rule exists.
- Which data must remain unchanged.
- Which jurisdiction behavior is intentional.
- Why a safety step is required.
- How a value flows into reports.

Comments should not merely repeat obvious syntax.

Example:

```ts
/**
 * Rebuild holdings and cost basis as of an optional historical date, then
 * apply the latest eligible valuation.
 */
```

## Important modules

### `src/lib/rules.ts`

Country defaults and financial-year configuration.

### `src/lib/fifo.ts`

Disposal matching and crypto tax-event expansion.

### `src/lib/portfolio.ts`

Holdings, asset locations, FY grouping, reconciliation issues, and readiness.

### `src/lib/reporting.ts`

Report contexts, report rows, PDF HTML, Excel workbook generation.

### `src/lib/validation.ts`

Manual/import transaction validation.

### `electron/main.ts`

Native file dialogs, atomic writes, backup retention, exports.

## Adding a new transaction action

1. Add the action to `Action` in `src/types/index.ts`.
2. Add it to the action list in `App.tsx`.
3. Add validation in `validation.ts`.
4. Decide how it affects tax events in `fifo.ts`.
5. Decide how it affects holdings in `portfolio.ts`.
6. Add import aliases if necessary.
7. Add reporting treatment.
8. Add automated tests.

## Adding a new report

1. Add the ID to `ReportId`.
2. Add a catalog entry.
3. Add a row generator.
4. Add the switch case in `buildReportRows()`.
5. Verify visible columns and amount formatting.
6. Verify source tracing.
7. Verify PDF output.
8. Verify Excel output.
9. Add tests for totals.

## Adding a new file-format field

1. Update the type.
2. Increment `AppFile.version` if the persisted model changes materially.
3. Add an open-file migration fallback.
4. Keep old source transactions intact.
5. Document the migration.
6. Test opening an older sample file.

## Build commands

```powershell
npm install
npm run test
npm run build
npm start
```

Windows package:

```powershell
npm run package:win
```

macOS package:

```powershell
npm run package:mac
```
