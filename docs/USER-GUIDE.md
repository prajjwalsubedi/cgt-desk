# CGT Desk User Guide

## 1. Create an entity file

Launch CGT Desk and select the country:

- United States.
- United Kingdom.
- Australia.

Then enter the entity name, entity type, and FY Ending Month. The current financial-year period is displayed before creation.

Click **Choose Location and Create File**. CGT Desk always asks where the `.cgtdesk` file should be saved.

A backup folder is created beside the working file automatically.

## 2. Create accounts before importing when possible

Open **Accounts & Statements** and create the places where assets are held.

Examples:

- Fidelity Brokerage.
- Schwab IRA.
- Coinbase.
- Kraken.
- Ledger Cold Wallet.
- MetaMask.
- Rental Property 1.

For each account, record institution, account type, masked account number, country, and currency.

## 3. Register statements

Under the account, enter statement records such as:

```text
Statement date: 2026-12-31
Period: 2026-12-01 to 2026-12-31
Reference: Fidelity December 2026 Statement
```

Statements can later be linked to transactions, reconciliations, and year-end valuations.

## 4. Import transactions

Open **Excel / CSV Import**.

Every import requires heading review. Automatic matching is only a suggestion.

The mandatory mappings are:

- Transaction Date.
- Action.
- Share / Asset Code.
- Quantity.

The Share / Asset Code is mandatory for every transaction so the asset can be tracked through holdings, sales, reports, accounts, statements, and year-end values.

The importer supports `.xlsx`, `.xls`, and `.csv`.

## 5. Review normalized rows

Before import, CGT Desk shows:

- Spreadsheet row count.
- Valid rows.
- Rows with errors.
- Possible duplicates.
- Normalized transaction preview.

Import remains blocked while required mappings, validation errors, or duplicate issues remain unresolved.

## 6. Enter manual transactions

The transaction form supports:

- Buy.
- Sell.
- Opening balance.
- Transfer.
- Crypto swap.
- Reward.
- Staking.
- Mining.
- Airdrop.
- Fork.
- Income.
- Dividend.
- Return of capital.
- Fee.
- Adjustment.
- Split.

Fields change according to transaction type.

## 7. Track where assets are held

Use **Accounts & Statements** and the Asset Ledger to see where each asset is located.

Example:

```text
AAPL total: 100 shares
Fidelity:    60
Schwab:      40
```

A transfer between owned accounts moves the location but does not change the total quantity owned.

## 8. Enter Year-End Market Values in bulk

Open **Year-End Values**.

Choose the financial year. Every open Share / Asset Code appears on one screen.

For each asset, enter:

- Unit price or total market value.
- Account.
- Statement.
- Valuation source.
- Notes.

Click **Save All Year-End Values**.

The screen calculates unrealized gain/loss as:

```text
Year-End Market Value
- Remaining Cost Basis
= Unrealized Gain / Loss
```

## 9. Reconcile to statements

Use **Reconciliation** to compare CGT Desk to an external statement:

- Calculated quantity.
- Statement quantity.
- Quantity difference.
- Calculated value.
- Statement value.
- Value difference.

Unresolved differences appear in readiness checks and review reports.

## 10. Generate reports

Open **Report Center**.

Choose:

- Report name.
- Financial year.
- Summary or transaction detail.
- Sold and related transactions or everything.
- Asset categories.
- Domestic/international filter.
- Account.
- Asset code.
- Grouping.
- Supporting schedules.

Preview the report inside the app before export.

Clickable amounts show where the figure came from.

## 11. Export PDF or Excel

PDF packages can include:

- Cover page.
- Report plan.
- Main report.
- Supporting transactions.
- Matched lots.
- Exceptions.
- Source references.

Excel packages include separate worksheets for report and supporting schedules.

## 12. Change the FY Ending Month

Open **Administration > Preferences**.

Select the new month and review the period preview.

After saving, review:

- Year-End Values.
- Report Center years.
- Reconciliation dates.
- Historical comparison reports.

Source transactions remain unchanged.
