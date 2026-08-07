# CGT Desk v0.8 Draft Changes

## Bulk Year-End Market Values

- Added a dedicated **Year-End Values** workspace.
- Select any available U.S., UK, or Australian tax / financial year.
- The screen calculates the exact year-end date for the selected jurisdiction.
- Every open Share / Asset Code appears on one editable grid.
- Enter a unit price, a total market value, or both.
- Total market value and unrealized gain / loss update immediately.
- Apply one valuation source to every asset at once.
- Link each year-end value to a tracked account and a specific statement.
- Save all entered year-end values in one action.
- Existing values for the same year-end date and asset code are replaced rather than duplicated.

## Accounts and Statements

- Added a dedicated **Accounts & Statements** workspace.
- Account types include brokerage, crypto exchange, wallet, property, custodian, bank, and other.
- Accounts store institution, masked account number / last four, country, currency, active status, and notes.
- Statements store account, statement date, period start / end, statement reference, and notes.
- Added a **Where are my assets?** table showing current quantity by account and asset code.
- Shows latest statement and reconciliation status for every located asset.
- Added a workflow to link older or imported unassigned transactions to accounts and statements.

## Transaction Location Tracking

- Transactions can now store Account ID, destination Account ID, Statement ID, and Statement Reference.
- Transfers can track movement from one owned account to another without changing total ownership.
- Imported spreadsheets can map Account, Destination Account, and Statement Reference headings.
- When imported account / statement names match records already in CGT Desk, the link is created automatically.

## Asset Ledger Improvements

- Asset Ledger now shows every account where the selected asset is held.
- Quantities are displayed separately by account.
- Latest statement reference and reconciliation status are shown for each location.

## Reconciliation Improvements

- Reconciliations can be linked directly to a tracked account and statement.
- Account-specific calculated quantities are used when available.
- Statement references appear in reconciliation history.

## Reporting Improvements

- Added **Asset Location by Account and Statement** report.
- Report shows account, institution, account type, asset code, quantity, estimated market value, latest statement, statement reference, and reconciliation status.
- Report readiness now warns if account or statement information is missing for the asset-location report.

## Data File Upgrade

- App file schema upgraded to version 5.
- Added `accounts` and `statements` collections.
- Older draft files open with empty account and statement collections so existing transactions and valuations are retained.
