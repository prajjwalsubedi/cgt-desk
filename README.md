# CGT Desk v0.12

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

## Package for Microsoft Store

The dedicated `.github/workflows/build-msix.yml` workflow builds an unsigned x64 MSIX artifact suitable for submission to Microsoft Partner Center. Before running it, set these repository variables to the exact values from the app identity page in Partner Center:

- `MS_STORE_IDENTITY_NAME`
- `MS_STORE_PUBLISHER`
- `MS_STORE_PUBLISHER_DISPLAY_NAME`

The workflow can be run manually or by pushing a version tag. For a local package using the fallback identity in `package.json`, run:

```powershell
npm run package:msix
```

The product homepage is `https://prajjwalsubedi.com.np/cgt-desk`. Microsoft Store applies its own trusted signature during certification; the CI artifact is intentionally unsigned.

## Important

This remains a development draft. Tax calculations must be validated before actual filing, especially U.S. wash sales and form mapping, UK complex pooling and corporate actions, Australian CGT discount / loss ordering, foreign currency tax rules, and real-estate exemptions.

See `CHANGELOG-v0.8.md`, `REPORT-GENERATION-PLAN.md`, and `VALIDATION.md` for more detail.


## GitHub Actions installers

Every push to `main` runs tests and produces the standard desktop installer artifacts:

- Windows x64 NSIS `.exe`
- macOS Intel `.dmg`
- macOS Apple Silicon `.dmg`

The separate Microsoft Store workflow runs manually or for version tags and produces the Windows x64 `.msix` artifact.

Pushing a version tag such as `v0.11.0` also creates a GitHub Release and attaches the generated installers. The CI builds are unsigned development builds until Windows code-signing and Apple Developer signing/notarization credentials are configured.

## Financial workpapers (development)
Open Financial Workpapers to create separate named loan, mortgage, lease, fixed-asset depreciation, rental, home office, prepaid expense, deferred revenue, time-value, bond and installment-sale schedules. Each is saved in the entity file and has PDF preview, PDF and Excel export. Existing capital gains features are retained. These calculation workpapers are not a substitute for verifying applicable loan terms, accounting standards and tax rules. No production validation is implied.

## Standalone workpaper mode
New files are individual editable calculations. Choose a workpaper type, enter details, and save manually to a .cgtdesk file anywhere. Open the file to return to its own calculation. There is no required company profile or automatic backup directory. Exported PDF/XLSX reports are stored as snapshots inside the workpaper after Save, and can also be exported beside the workpaper or elsewhere. They are not automatically refreshed when inputs change. Legacy multi-record files open in compatibility mode; existing backup folders are not removed. Capital gains files retain the transaction ledger and reports. Financial calculations remain development workpapers pending validation.
