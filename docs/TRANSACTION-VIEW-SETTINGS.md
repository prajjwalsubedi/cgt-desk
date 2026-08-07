# Transaction Register View Settings

## Purpose

The transaction register can contain more supporting information than is useful during ordinary review. CGT Desk therefore separates **stored transaction data** from the **columns currently visible on screen**.

Changing the visible columns is only a display preference.

## Default view

The default transaction register contains:

| Column | Purpose |
|---|---|
| Date | Transaction date |
| Action | Buy, Sell, Swap, Reward, etc. |
| Category | Shares, Crypto, Real Estate, Other |
| Asset Code | Mandatory Share / Asset Code |
| Quantity | Units involved |
| Price | Price per unit or event fair market value |
| Fees | Commission, gas, brokerage, and transaction fees |

This is intentionally compact so more rows can be viewed at the same time.

## Opening the column selector

At the top-right of the Transaction register toolbar, select **Columns**.

The panel displays every available data column with a checkbox and short explanation.

## Optional fields

Optional fields include Description, Currency, Domestic / International, Account / Location, Received Asset, Statement, Transaction Reference, Import Source, and Notes.

These are useful during reconciliation, audit tracing, spreadsheet import review, or tax-preparer review, but do not need to consume space during ordinary transaction review.

## Default and Show All

**Default** returns the register to:

`Date | Action | Category | Asset Code | Quantity | Price | Fees`

**Show All** displays every available transaction field.

## Persistence

The selected view is saved as a local application UI preference. It is deliberately not written into the entity's accounting/tax data because changing a table layout should not create an accounting file change or backup event.

If browser/Electron UI storage is unavailable or contains invalid values, CGT Desk falls back to the standard seven-column view.

## Data safety

Hiding a column:

- does not delete the field,
- does not clear the value,
- does not change calculations,
- does not change reports,
- does not alter imports,
- does not affect backups.

At least one transaction data column is always kept visible.
