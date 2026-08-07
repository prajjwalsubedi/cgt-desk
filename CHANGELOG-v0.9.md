# CGT Desk v0.9 Changelog

## Financial Year Ending Month

Added `financialYearEndMonth` to the persisted Entity Profile.

New File setup now asks for FY Ending Month and previews the current period before file creation.

Country defaults:

- U.S.: December.
- UK: April.
- Australia: June.

## Preferences

Added **Administration > Preferences**.

Users can change FY Ending Month after file creation. The screen previews the new FY label, start date, and end date before saving.

Changing the month re-groups reports and year-end valuation dates but does not rewrite transaction source data.

## Financial-year calculation engine

Updated the shared FY functions so:

- Year-End Values.
- Report Center.
- Financial Year Comparison.
- Historical transaction grouping.

all use the entity's configured FY ending month.

UK April continues to use 6 April to 5 April.

## File format

File format updated to version 6.

Opening v0.8 or earlier files assigns the safe country-default FY ending month without changing transactions.

## Source comments

Added module comments and business-function comments across:

- Main React application.
- Data types.
- Matching engine.
- Portfolio/FY engine.
- Reporting engine.
- Validation.
- Electron main process.
- Preload bridge.

## Documentation

Added detailed documentation under `docs/`:

- User Guide.
- Financial Year Configuration.
- Import Guide.
- Reports Guide.
- Data Model.
- Architecture.
- Backup and Recovery.
- Developer Guide.
- Testing and QA.
- Tax Engine Notes.
- Code Commenting Standard.
