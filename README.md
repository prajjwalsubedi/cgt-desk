# CGT Desk v0.11 Draft

CGT Desk is an offline-first Electron desktop draft for capital-gains tracking, investment workpapers, year-end holdings, tax reports, and source tracing for the United States, United Kingdom, and Australia.

## v0.11 highlights

- Mandatory Share / Asset Code tracking.
- Country-first entity setup with configurable financial-year ending month.
- CSV / Excel transaction import with mandatory heading review and live normalized preview.
- FIFO and country-aware matching framework.
- Crypto swaps, rewards, staking, mining, airdrops, and forks.
- Separate entity files with automatic backup folders.
- Named report center with in-app preview, PDF export, Excel export, summary/detail options, and amount drill-down.
- Bulk Year-End Values screen showing every open Share / Asset Code at once.
- Accounts & Statements workspace for broker, wallet, exchange, property, and custodian tracking.
- Compact data-entry forms designed to leave more room for registers and report previews.
- **Transaction register Columns control** with a compact default of **Date | Action | Category | Asset Code | Quantity | Price | Fees**.
- Optional transaction columns for description, currency, account/location, statement, source, references, swap receipts, and notes.
- Column choices persist as a UI-only preference and never alter transaction data.

See `CHANGELOG-v0.11.md` and `docs/TRANSACTION-VIEW-SETTINGS.md` for the new register view behavior.

## Run on Windows

```powershell
npm install
npm run test
npm run build
npm start
```

## Package Windows installer

```powershell
npm run package:win
```

The installer output is configured for the `release` folder.

## Important

This remains a development draft. Tax calculations must be validated before actual filing, especially U.S. wash sales and form mapping, UK complex pooling and corporate actions, Australian CGT discount / loss ordering, foreign currency tax rules, and real-estate exemptions.

See `CHANGELOG-v0.8.md`, `REPORT-GENERATION-PLAN.md`, and `VALIDATION.md` for more detail.


## GitHub Actions installers

Every push to `main` runs tests and produces downloadable workflow artifacts:

- Windows x64 NSIS `.exe`
- macOS Intel `.dmg`
- macOS Apple Silicon `.dmg`

Pushing a version tag such as `v0.11.0` also creates a GitHub Release and attaches the generated installers. The CI builds are unsigned development builds until Windows code-signing and Apple Developer signing/notarization credentials are configured.
