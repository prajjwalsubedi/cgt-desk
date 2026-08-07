# CGT Desk Report Generation Plan

Version: 0.9 draft

## 1. Purpose

The Report Center converts transaction, lot, valuation, reconciliation, and source-reference data into reviewable workpapers. Report generation follows a controlled four-step process so the user can see exactly what will be included before a PDF or Excel file is created.

The process is:

1. Select a named report.
2. Select the financial year, transaction scope, detail level, asset filters, and grouping.
3. Select the supporting schedules that form the exported package.
4. Review readiness checks, preview the report, trace amounts, and export.

The on-screen preview and exports are generated from the same report rows. This is intended to reduce differences between the app, PDF, and Excel.

## 2. Report catalog

### Tax return workpapers

#### Tax Return Workpaper Summary

Shows:

- Gross disposal proceeds
- Matched cost basis
- Gross capital gains
- Capital losses
- Net realized gain or loss
- Country-specific holding or matching information
- Investment income associated with the assets
- Closing historical cost
- Closing market value
- Unrealized gain or loss
- Review issue count

Country-specific sections:

- United States: one year or less and more than one year
- Australia: held less than 12 months and held at least 12 months
- United Kingdom: same-day, following 30-day, and Section 104 matching

#### Realized Gain and Loss Detail

Summary mode groups disposals by asset code. Detail mode shows each matched disposal lot, including:

- Asset code
- Asset category
- Acquisition date or Section 104 pool
- Disposal date
- Matching method
- Quantity
- Net proceeds
- Cost basis
- Gain or loss
- Days held
- Holding classification

#### Holding Period and Matching Method

- United States: one year or less versus more than one year
- Australia: less than 12 months versus at least 12 months
- United Kingdom: same-day, following 30-day, and Section 104 pool

### Portfolio and holdings

#### Financial Year Portfolio Report

Shows each category and a bold consolidated total:

- Transaction count
- Closing cost
- Market value
- Realized gain or loss
- Unrealized gain or loss

Categories:

- Shares and securities
- Cryptocurrency
- Real estate
- Other assets

#### Closing Holdings and Cost Balance

Shows each open asset:

- Asset code
- Category
- Domestic or international location
- Account, broker, exchange, or wallet
- Closing quantity
- Cost basis
- Market value
- Unrealized result
- Valuation date
- Valuation source

#### Asset Category and Location Analysis

Separates each category into domestic and international balances.

#### International Asset Workpaper

Shows foreign transactions and balances requiring additional tax-preparer review.

#### Year-End Valuation Register

Shows the values used in the selected financial year and whether an open holding is missing a valuation.

#### Financial Year Comparison

Shows available years side-by-side by row, including:

- Transaction count
- Disposal match count
- Closing cost
- Market value
- Realized result
- Unrealized result
- Review issue count

### Crypto and income

#### Crypto Swaps, Rewards and Tax Events

Separates:

- Swaps
- Rewards
- Staking
- Mining
- Airdrops
- Forks
- Crypto fees

Detail mode includes wallet, exchange, transaction reference, source file, and source row.

#### Investment Income Summary

Separates capital calculations from:

- Dividends
- Other income
- Rewards
- Staking
- Mining
- Airdrops
- Forks

### Review and audit

#### Broker, Wallet and Property Reconciliation

Shows calculated balances, external statement balances, differences, status, and explanation.

#### Data Review and Exceptions

Shows:

- Invalid or incomplete transactions
- Calculation-engine failures
- Missing valuations
- Unresolved reconciliations
- Source of each issue

#### Transaction Source Audit Trail

Shows the original transaction values and their source:

- Import filename
- Spreadsheet row
- Transaction reference
- Broker, wallet, exchange, or account
- Notes

## 3. Financial-year behavior

Every entity file stores a **Financial Year Ending Month**. The New File wizard asks for it before the file is created and **Administration > Preferences** can change it later.

Country defaults are:

- United States: December.
- United Kingdom: April.
- Australia: June.

When the UK file retains April, CGT Desk uses the UK individual tax-year boundary of 6 April through 5 April. Other custom months use a normal month-end period.

The configured FY ending month controls:

- Report Center year labels.
- Report start/end dates.
- Year-End Market Value date.
- Financial Year Comparison.
- Current-year transaction grouping.
- Historical holdings as of the selected FY end.

Changing the preference does not rewrite source transaction dates, spreadsheet row references, account links, statement links, or original acquisition/disposal records.

Historical acquisitions are retained when calculating current-year disposals. A report limited to the current financial year must not discard older acquisition lots needed for cost basis.

For United Kingdom matching, the engine also considers acquisitions in the 30 days after a disposal, including when those days fall after the selected tax-year end. Closing holdings are still calculated as of the selected year-end date.

## 4. Report scope

### Sold assets and supporting transactions

Includes:

- Disposals in the selected year
- Swaps treated as disposals
- Historical acquisitions supporting those disposals
- Opening lots supporting those disposals
- Related rewards and income lots
- Related fees and adjustments
- UK following-30-day acquisitions where applicable

### Everything in the selected year

Includes all transactions dated inside the selected financial year. Historical transactions are still used internally when needed to calculate cost basis and closing balances.

## 5. Detail level

### Summary

Designed for tax-return preparation and management review. It groups amounts by asset, category, holding classification, or tax matching method.

### Transaction details

Designed for workpaper support. It shows individual transactions or matched disposal lots.

## 6. Filters

The user can select:

- Financial year
- Summary or transaction detail
- Sold-related or all-current-year scope
- Domestic, international, or all
- Broker, exchange, wallet, or account
- Asset code
- Asset categories
- Grouping or sorting
- Whether to show zero-value rows

The preview must update immediately when a filter changes.

## 7. Export package options

The exported PDF or Excel package can include:

- Cover page
- Report generation plan
- Main selected report
- Supporting transactions
- Matched disposal lots
- Review and exception schedule
- Source reference index
- Notes columns

### PDF

PDF output includes:

- A4 portrait or landscape selection
- Cover page
- Bold report title
- Bold column headings
- Bold subtotal and total rows
- Consistent entity, year, and currency information
- Page breaks between schedules

### Excel

Excel output includes separate worksheets:

- Cover
- Report Plan
- Report
- Transactions
- Matched Lots
- Exceptions
- Source Index

The workbook adds column widths, filters, bold headers, and bold subtotal or total rows when supported by the installed SheetJS version.

## 8. Source tracing

Clickable report amounts follow this path:

Report amount
→ report category or asset
→ disposal match
→ acquisition transaction or pool
→ disposal transaction
→ import filename and spreadsheet row
→ transaction reference and notes

Amounts shown as cost, proceeds, realized gain, market value, unrealized gain, or income open the appropriate trace drawer.

## 9. Readiness checks

Before export, the Report Center checks:

- At least one asset category is selected
- Report data exists for the selected options
- The calculation engine completed
- Critical validation errors are resolved
- Required valuations are present
- Reconciliation differences are reviewed
- Supporting documents are indexed

Blocked items disable export. Warnings remain visible and may be included in the exception schedule.

## 10. Formatting rules

- Report titles are bold.
- Entity name is bold.
- Column headings are bold.
- Subtotal rows are bold with a top border.
- Total rows are bold with top and bottom borders.
- Negative amounts use the locale currency format.
- Amount columns are right-aligned.
- Quantity and count columns are shown as numbers, not currency.
- Mixed-asset quantities are not added into a consolidated total.
- Zero rows can be suppressed.

## 11. Calculation safeguards added in v0.7

- Calculation errors are no longer silently hidden.
- United Kingdom disposals use same-day, following-30-day, and Section 104 matching in the draft engine.
- U.S. and Australian lot calculations use FIFO in the current draft.
- Crypto swaps create a disposal and a received acquisition lot.
- Crypto rewards and similar income create acquisition basis using entered fair market value.
- Stock splits can use a ratio without changing total cost.
- Return of capital reduces remaining basis without allowing basis below zero.
- Historical valuations are selected on or before the report date.
- Historical acquisition transactions remain available to current-year disposal calculations.

## 12. Production work still required

The application remains a development draft. Before it is used as tax-filing software, production work should include:

- Formal verification of every country rule against the applicable tax year
- U.S. wash-sale calculations and Form 8949 category mapping
- Australian discount ordering, loss application, indexation, and entity eligibility
- UK corporate-action and reorganization adjustments to Section 104 pools
- Foreign-exchange rate tables and jurisdiction-specific conversion policies
- Real-estate depreciation and exemption modules
- Encrypted database storage and user access controls
- Immutable audit history for edits and deletions
- Managed portable document storage
- Signed tax-rule updates
- Expanded automated tests and accountant-reviewed test cases

## v0.8 Account and Statement Support

The report center also includes **Asset Location by Account and Statement**. This schedule is intended to answer the practical workpaper question: **where is each asset held and which statement supports the balance?**

For each asset location, the schedule can show:

- Account name
- Institution / custodian
- Account type
- Share / Asset Code
- Asset category
- Quantity held in that account
- Estimated market value
- Latest statement date
- Statement reference
- Reconciliation status
- Last tracked activity date

Year-end valuation records can be linked directly to the account and statement used as the valuation source. This creates a trace from financial-year report value to asset code, account, statement, and underlying transaction history.


## v0.9 Financial-Year Preference Support

The report engine now receives the full entity profile when resolving financial-year labels and ranges. This prevents a custom FY ending month from being used on one screen while reports silently fall back to country defaults.

Older files that do not contain the preference are assigned the country default when opened.
