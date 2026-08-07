# Tax Engine Notes

## Purpose

CGT Desk is designed as a tax-workpaper and capital-gains calculation application, but country tax rules must remain versioned and independently validated before production tax filing use.

## United States

Draft engine currently emphasizes:

- FIFO default.
- Specific identification architecture to be expanded.
- One year or less vs more than one year holding classification.
- Realized disposal workpapers.
- Crypto property-event calculations.

Production work still requires complete validation and implementation for items such as wash sales, covered/noncovered reporting, Form 8949 categories, Schedule D mapping, state adjustments, and special property rules.

## United Kingdom

Draft matching engine supports:

1. Same-day matching.
2. Following 30-day matching.
3. Section 104 pooled cost.

When FY ending month remains April, financial-year grouping follows 6 April to 5 April.

Production validation is still required for corporate actions, complex reorganizations, company-specific chargeable gains, and form-level mappings.

## Australia

Draft architecture supports FIFO parcel calculation and a held-at-least-12-month flag.

Production work still requires full validation of CGT discount ordering, entity eligibility, indexation cases, losses, main-residence rules, small-business concessions, trust/company schedules, and other specific adjustments.

## Financial year vs statutory return period

The configurable FY Ending Month is intended to make entity workpapers and reporting periods clear and consistent.

Users remain responsible for ensuring the selected period is suitable for the legal entity and tax return being prepared. Country-specific tax return modules should eventually separate statutory return periods from management/accounting financial years where the law requires it.
