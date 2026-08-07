# CGT Desk v0.7 Draft Changelog

## Report Center

- Added a four-step report builder: Report, Scope, Package, Preview.
- Added a searchable report catalog grouped by purpose.
- Added financial-year, detail, scope, category, location, account, asset-code, grouping, and zero-row options.
- Added a live on-screen report preview.
- Added bold totals and subtotals in the app and PDF output.
- Added report readiness checks that distinguish Ready, Warning, and Blocked items.
- Added configurable PDF and Excel report packages.
- Added a report generation plan to exported packages.
- Added source-reference and exception schedules.
- Added more named reports, including international assets, income, valuations, reconciliation, and multi-year comparison.

## Calculation and traceability

- Added a country-aware matching entry point.
- Added draft UK same-day, following-30-day, and Section 104 pool matching.
- Retained FIFO for current U.S. and Australian draft calculations.
- Added match-method labels to disposal workpapers.
- Added stock split ratio handling.
- Added return-of-capital basis reduction.
- Added improved U.S. more-than-one-year and Australian 12-month flags.
- Added visible calculation errors instead of silently returning empty results.
- Added improved source tracing with acquisition source, disposal source, spreadsheet row, and transaction reference.
- Corrected historical reporting so older acquisition lots support current-year disposals.
- Corrected valuation selection to use the latest value on or before the reporting date.

## Import workflow

- Rebuilt import into three guided steps.
- Added mandatory heading confirmation for every import.
- Expanded common heading aliases.
- Added normalized transaction preview.
- Added row validation counts.
- Added possible-duplicate detection against existing data and within the incoming file.
- Blocked import until required mappings, validation, and duplicates pass.

## User interface

- Rebuilt navigation into Workspace, Review, and Tax and Reporting groups.
- Added clearer top-bar saving and calculation status.
- Added quick actions on the dashboard.
- Added search and filters to the transaction register.
- Added asset search and improved asset detail layout.
- Added transaction copy and delete controls.
- Added clearer form sections, help text, and field labels.
- Added responsive layouts for smaller windows.

## File safety

- Added atomic file writes.
- Added backup on open.
- Added backup before close when saving.
- Added backup retention limits by folder.
- Added safer hidden PDF generation using a temporary local HTML file.
