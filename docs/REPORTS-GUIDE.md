# Report Generation Guide

## Report Center workflow

CGT Desk uses four report-building stages:

1. Choose Report.
2. Set Scope.
3. Build Report Package.
4. Preview and Export.

The same report context is used for on-screen preview, PDF, and Excel to reduce the risk of inconsistent totals.

## Report selection

Current report families include:

### Tax workpapers

- Tax Return Workpaper Summary.
- Realized Gain and Loss Detail.
- Holding Period / Matching Method.

### Portfolio and holdings

- Financial Year Portfolio Report.
- Closing Holdings and Cost Balance.
- Asset Category and Location Analysis.
- International Asset Workpaper.
- Year-End Valuation Register.
- Asset Location by Account and Statement.
- Financial Year Comparison.

### Crypto and income

- Crypto Swaps, Rewards and Tax Events.
- Investment Income Summary.

### Review and audit

- Broker, Wallet and Property Reconciliation.
- Data Review and Exceptions.
- Transaction Source Audit Trail.

## Financial-year selection

The Report Center uses the entity's FY Ending Month.

This means the year list and period boundaries stay consistent with:

- Dashboard reporting.
- Year-End Values.
- Historical holdings.
- Financial Year Comparison.

## Detail level

### Summary

Designed for tax return workpaper totals and management review.

### Transaction Detail

Shows transaction and lot-level information supporting totals.

## Transaction scope

### Sold Assets and Related Transactions

Includes the sales/swaps and historical acquisition/basis transactions needed to explain the disposal.

### Everything

Includes all transactions inside the selected financial year.

## Drill-down

Clickable amounts expose the source chain.

Typical realized gain chain:

```text
Report total
→ Asset
→ Disposal
→ Matching method
→ Acquisition lot
→ Acquisition transaction
→ Disposal transaction
→ Original spreadsheet file / row
→ Statement/account reference
```

Typical market-value chain:

```text
Report market value
→ Asset code
→ Closing quantity
→ Year-end valuation
→ Account
→ Statement
→ Valuation source
```

## Report readiness

Exports may be blocked by critical issues such as calculation or transaction validation failures.

Warnings include:

- Missing market values.
- Unresolved reconciliations.
- Missing account statements.
- Missing supporting documents.

## PDF formatting

PDF workpapers include bold report titles, headings, subtotals, and totals. The report can be generated in portrait or landscape orientation.

## Excel formatting

The Excel package can contain:

- Cover.
- Report Plan.
- Report.
- Transactions.
- Matched Lots.
- Exceptions.
- Source Index.

The workbook uses the same row data as the preview.

## Financial reports
Use the sidebar Loan Schedules, Lease Schedules, Fixed Asset Register or Financial Reports. Add a named record in its register, then select its Schedule / report or Depreciation report button. The Asset Ledger and Fixed Asset Register use the same persisted fixed asset records. Add investments from Asset Ledger before entering their transactions. Add accounts and statements directly from Transactions. New financial records contain zero monetary inputs, blank dates and no sample transactions. Select entire term, fiscal year ending in a specified year (entity FY ending month), or custom dates. Choose one item or all records and summary or detailed format. PDF preview, PDF export and Excel export use the same selected rows. Book and tax settings can be edited separately for each asset. Calendar-year depreciation is currently estimated annually; non-calendar fiscal years and partial-year tax allocations require separate review. All calculations remain development workpapers pending validation.
