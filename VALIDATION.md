# Validation Performed for v0.8 Draft

## TypeScript source checks

- React application source passed TypeScript structural checks using local declaration stubs because external npm registry access was unavailable in the build environment.
- Calculation, portfolio, validation, and reporting source compiled without structural TypeScript errors under the local check configuration.

## v0.8 smoke tests

Passed:

- Account-specific asset location calculation.
- Transfer of part of a holding between two owned accounts.
- Preservation of total holding while moving quantities between accounts.
- Year-end market value selection by exact valuation date.
- Bulk valuation records remain compatible with the existing holdings engine.
- Existing v0.7 portfolio calculation code remains compatible with the version 5 file structure.

## Existing calculation coverage retained

- FIFO matching.
- Partial disposal basis allocation.
- UK same-day matching.
- UK following-30-day matching.
- UK Section 104 pool calculation.
- Crypto swap disposal calculation.
- Australian 12-month eligibility flag.

## Build-environment limitation

A normal `npm install` / Vite / Electron production build could not be completed in this environment because direct access to the public npm registry timed out. Run the following on a normal Windows development computer after extracting the project:

```powershell
npm install
npm run test
npm run build
npm start
```

The project should not be used as a final tax-filing engine until jurisdiction-specific tax rules are formally validated against current tax authority requirements and a full packaged build passes automated and manual QA.


## v0.11 transaction-view checks

- Transaction register defaults to Date, Action, Category, Asset Code, Quantity, Price, and Fees.
- Column selector can enable all optional fields.
- Default button restores the seven-column view.
- At least one data column remains visible.
- Saved column preferences are validated before reuse.
- Invalid saved preferences fall back to the compact default.
- Hiding columns is UI-only and does not modify the persisted transaction model.
- App.tsx was parsed with the TypeScript compiler API with zero TSX syntax diagnostics.
- CSS opening/closing brace counts match after the view-settings styles were added.
