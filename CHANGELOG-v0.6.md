# CGT Desk v0.6 changes

## File safety
- Save-location prompt for every new entity file.
- Initial, automatic, manual, before-import, and Save As backups stored in categorized subfolders under `backup`.
- Older v0.5 files are upgraded in memory with valuations, documents, and reconciliation collections.

## Transactions
- Mandatory asset code for all transactions.
- Dynamic fields for swaps and crypto income.
- Opening-balance, dividend, return-of-capital, and split actions.
- Source filename and source row retained for imports.

## Import workspace
- XLSX, XLS, and CSV support.
- Heading matching shown for every field and every import.
- Auto-detection is only a suggestion.
- Explicit mapping confirmation is mandatory.
- First ten rows shown before import.
- Required mapping: date, action, asset code, and quantity.

## Asset ledger
- One ledger per mandatory asset code.
- Closing units, historical cost, market value, and unrealized gain.
- Complete transaction history and matched disposal lots.

## Valuation register
- Historical year-end unit prices or total property values.
- Date, currency, valuation source, and notes.
- Historical valuations are not overwritten.

## Reconciliation center
- Compare calculated quantity/value to broker, wallet, or property statements.
- Quantity and value differences displayed with reconciliation status.

## Reports
- Tax Return Workpaper Summary.
- Financial Year Portfolio Report.
- Realized Gain and Loss Detail.
- Holding Period Tax Report.
- Closing Holdings and Cost Balance.
- Crypto Swaps, Rewards and Tax Events.
- Data Review and Exceptions.
- Transaction Source Audit Trail.
- Financial-year selector.
- Summary or detailed workpaper.
- Sold assets plus related basis transactions, or all FY transactions.
- On-screen preview, PDF export, and multi-sheet Excel export.
- Clickable amounts open supporting FIFO lots, holdings, transactions, original filenames, and source rows.

## Supporting documents
- Attach file references for statements, confirmations, settlement statements, invoices, appraisals, and prior returns.

## Remaining production work
- UK same-day, 30-day, and Section 104 pooling engine.
- U.S. wash-sale and full Form 8949/Schedule D schema.
- Australia discount, indexation, concessions, and return-label schema.
- Encryption, authentication, signed rule updates, and production database migrations.
