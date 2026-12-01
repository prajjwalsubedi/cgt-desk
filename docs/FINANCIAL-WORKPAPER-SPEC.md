# Financial workpaper release specification

## Record identity (mandatory)
One standalone file contains one calculation, a stable ID, client/entity metadata, record name, inputs, notes and saved report snapshots. Open file -> edit that record -> calculate -> preview/export its report. Report header and filename must derive from that same record. No unrelated record selector in standalone mode. Save As duplicates the file without altering its original. Legacy multi-record files remain readable. Consolidation is a deliberate separate operation.

## Worksheet requirements
Universal dated event grid: loan/deposit, payment/withdrawal, additional advance, rate change, principal-only payment, fee, skip, balloon, opening balance. Columns: event, start date, amount or U, count, frequency, end date, reference, notes. Expand recurring events deterministically; explicit same-date ordering; edit, paste, insert, delete, undo/redo, validation. Solve one independent unknown (including proportional unknowns), reject underdetermined and unbracketed cases. Support contractual day counts, independent compounding, irregular dates and final payment rounding. Benchmark against independent examples and licensed TValue reference outputs.

## Modules and report deliverables
- Loans/mortgages: amortization, extra payments, variable rates, draws, interest-only, current/noncurrent, actual versus contractual reconciliation.
- Fixed assets: individual book and tax schedules, register, opening balances, additions, disposals, improvements, depreciation elections and tax-year versioning.
- Rental properties: land allocation, conversion basis, improvements, property-level and asset-level schedules.
- Leases: ASC 842 operating/finance, payment escalation, ROU/liability, maturity, reassessment and modification validation.
- Home office: direct/indirect expenses, area/time allocation, actual/simplified comparison, carryovers and accountable plan reimbursement; tax eligibility review.
- Leave/PTO: employee accrual, usage, carryforward, cap, pay-rate history and liability.
- Prepaid/deferred/accrued expenses, bond amortization, TVM, IRR/XIRR, installment sales, basis and mixed-use allocations.
- Preserve existing capital gains functionality and old files.
- Optional voice dictation: explicit review before committing entries; no required cloud service.

## Report contract
Every report identifies record name, client, reference, account, currency, date scope, calculation method, opening/closing balances, detailed rows and totals, assumptions and warnings. Preview and export share the same HTML. PDF (Letter/A4), Excel, CSV, print, saved snapshots. Bold headings, right aligned money, parenthesized negatives, single subtotal and double final rule, repeat headers and pagination. Test record A versus B, Save As, reopen, period filters, no cross-record data leakage.

## Delivery gate
Run unit tests and TypeScript production build; package Windows x64 NSIS, Mac Intel and Apple Silicon DMG using GitHub Actions. Verify installation, open/save/save-as, backup recovery, PDF preview/export and Excel on both OS families. No production tag until financial accuracy, migration and desktop smoke tests pass. Unsigned builds are test artifacts, not notarized production installers.

## Current increment limitations
Dated exception grid is not yet the full recurring-series worksheet or arbitrary unknown solver. Existing tax and accounting calculations are estimates with warnings; advanced eligibility, modifications, PTO and other planned modules are not represented as finished. No production release implied.
