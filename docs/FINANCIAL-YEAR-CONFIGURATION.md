# Financial Year Configuration

## Purpose

Every CGT Desk entity file stores a **Financial Year Ending Month**. This setting is not cosmetic. It controls how transactions are grouped into financial years and which date is used by year-end reports and market-value schedules.

The setting is stored in `EntityProfile.financialYearEndMonth` as a number from 1 through 12.

## Country defaults

| Country | Default FY ending month | Default period behavior |
| --- | ---: | --- |
| United States | December | 1 January to 31 December |
| United Kingdom | April | 6 April to 5 April when April remains selected |
| Australia | June | 1 July to 30 June |

The New File wizard preselects the country default, but the user can choose another month before the file is created.

## New File workflow

The setup wizard asks for:

1. Country.
2. Entity/taxpayer name.
3. Entity type.
4. **FY Ending Month**.
5. Current financial-year label.
6. Current FY start and end dates.
7. Reporting currency.
8. Jurisdiction calculation method.

Before the user clicks **Choose Location and Create File**, the exact current period is visible.

## Preferences workflow

Open **Administration > Preferences** to change FY Ending Month later.

The Preferences screen previews:

- New FY label.
- New FY start date.
- New FY end date.
- Impact of the change.

Changing FY Ending Month:

- Re-groups transactions into the newly configured periods.
- Changes the FY-end date used by Year-End Market Values.
- Rebuilds Report Center year options.
- Changes financial-year comparisons.
- Does **not** change transaction dates.
- Does **not** rewrite original spreadsheet imports.
- Does **not** remove source row references.
- Does **not** alter statement/account links.
- Does **not** change acquisition/disposal source records.

## UK April behavior

When a UK file uses April as the FY ending month, CGT Desk retains the UK individual tax-year convention:

- Start: 6 April.
- End: 5 April.

Example:

```text
2026/27
Start: 2026-04-06
End:   2027-04-05
```

If a UK file is changed to another month, CGT Desk uses a normal month-end period for financial reporting.

Example, UK September year end:

```text
2025/26
Start: 2025-10-01
End:   2026-09-30
```

This is useful for company/accounting workpapers, but users must still make sure statutory tax-return periods and filing requirements are appropriate for the entity.

## Custom month examples

### U.S. September year end

A transaction dated 7 August 2026 belongs to:

```text
FY label: 2025/26
Start:    2025-10-01
End:      2026-09-30
```

### Australia June year end

A transaction dated 7 August 2026 belongs to:

```text
FY label: 2026/27
Start:    2026-07-01
End:      2027-06-30
```

## Year-End Market Values

The **Year-End Values** screen uses the selected FY range and sets the valuation date to the exact FY end.

Examples:

- U.S. December FY: 31 December.
- Australia June FY: 30 June.
- U.S. September FY: 30 September.
- UK April default: 5 April.

A historical valuation remains stored even if the FY preference later changes. This prevents destruction of evidence. The user should review whether existing valuations align with the newly configured period.

## Implementation map

The setting flows through these components:

```text
New File Setup / Preferences
        ↓
EntityProfile.financialYearEndMonth
        ↓
rules.ts financialYearForDate()
        ↓
portfolio.ts taxYear() / taxYearRange()
        ↓
Year-End Values
Report Center
Financial Year Comparison
Historical Holdings
```

## Migration from v0.8 and earlier

Older `.cgtdesk` files did not store `financialYearEndMonth`.

When opening an older file, v0.9 assigns the safe country default:

- U.S. = December.
- UK = April.
- Australia = June.

No transaction data is rewritten during this migration.
