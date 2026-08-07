/**
 * Country and financial-year configuration helpers.
 *
 * This module is deliberately kept free of React/Electron dependencies so that
 * the same date logic can be reused by the setup wizard, Preferences, reports,
 * valuations, and automated tests.  The important design rule is that an
 * entity's configured financial-year ending month is data, not a UI-only
 * preference.
 */

import type { Country, EntityProfile } from '../types';

/** Human-readable month names used by Setup and Preferences. */
export const monthOptions = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' }
] as const;

/** Return the conventional financial/tax year ending month for each country. */
export function defaultFinancialYearEndMonth(country: Country): number {
  if (country === 'UK') return 4;
  if (country === 'AU') return 6;
  return 12;
}

/** Return the normal reporting currency for a newly-created country file. */
export function defaultCurrency(country: Country): string {
  if (country === 'UK') return 'GBP';
  if (country === 'AU') return 'AUD';
  return 'USD';
}

/** Convert a 1-12 month number into a readable label. */
export function monthName(month: number): string {
  return monthOptions.find((option) => option.value === month)?.label ?? `Month ${month}`;
}

/**
 * Calculate the financial-year range containing a specific date.
 *
 * UK files that retain the country-default April ending month use the UK
 * individual tax-year boundary (6 April to 5 April).  A custom month uses a
 * normal month-end accounting period.  This keeps UK tax reporting correct by
 * default while still allowing company/accounting files to choose another FY.
 */
export function financialYearForDate(
  country: Country,
  financialYearEndMonth: number,
  date: Date = new Date()
): { label: string; start: string; end: string } {
  const safeMonth = normalizeMonth(financialYearEndMonth, defaultFinancialYearEndMonth(country));
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  // The statutory UK individual tax year is the one exception to month-end.
  if (country === 'UK' && safeMonth === 4) {
    const startYear = month > 4 || (month === 4 && day >= 6) ? year : year - 1;
    return {
      label: `${startYear}/${String(startYear + 1).slice(-2)}`,
      start: `${startYear}-04-06`,
      end: `${startYear + 1}-04-05`
    };
  }

  const endYear = month <= safeMonth ? year : year + 1;
  const endDay = daysInMonth(endYear, safeMonth);
  const end = isoDate(endYear, safeMonth, endDay);

  // If FY ends in December, the start is 1 January of the same year.
  if (safeMonth === 12) {
    return { label: String(endYear), start: `${endYear}-01-01`, end };
  }

  const startYear = endYear - 1;
  const startMonth = safeMonth + 1;
  return {
    label: `${startYear}/${String(endYear).slice(-2)}`,
    start: isoDate(startYear, startMonth, 1),
    end
  };
}

/**
 * Build the current/default FY shown when a file is created.
 * The optional year parameter is retained for compatibility with older code.
 */
export function defaultTaxYear(
  country: Country,
  year = new Date().getFullYear(),
  financialYearEndMonth = defaultFinancialYearEndMonth(country)
) {
  const now = new Date();
  const reference = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate()));
  return {
    ...financialYearForDate(country, financialYearEndMonth, reference),
    currency: defaultCurrency(country)
  };
}

/**
 * Recalculate the configured FY metadata after a Preferences change.
 * Transaction dates are not changed.  Only the entity's FY grouping metadata
 * and future report/valuation periods are updated.
 */
export function entityWithFinancialYearEndMonth(entity: EntityProfile, month: number): EntityProfile {
  const safeMonth = normalizeMonth(month, defaultFinancialYearEndMonth(entity.country));
  const year = financialYearForDate(entity.country, safeMonth, new Date());
  return {
    ...entity,
    financialYearEndMonth: safeMonth,
    taxYearLabel: year.label,
    taxYearStart: year.start,
    taxYearEnd: year.end
  };
}

/** Country-specific entity choices shown during New File setup. */
export const entityTypes: Record<Country, string[]> = {
  US: ['Individual', 'Joint taxpayers', 'Corporation', 'Partnership', 'Trust', 'Estate', 'Other'],
  UK: ['Individual', 'Company', 'Partnership', 'Trust', 'Estate', 'Non-resident', 'Other'],
  AU: ['Individual', 'Company', 'Partnership', 'Trust', 'Superannuation fund', 'Foreign resident', 'Other']
};

/** Explain the matching engine that applies to the selected jurisdiction. */
export function methodLabel(country: Country) {
  if (country === 'UK') return 'Same-day → 30-day → Section 104 pool';
  if (country === 'AU') return 'Parcel identification; FIFO draft option';
  return 'FIFO default; specific identification where documented';
}

/** Clamp invalid/legacy month values to a safe country default. */
function normalizeMonth(value: number, fallback: number): number {
  return Number.isInteger(value) && value >= 1 && value <= 12 ? value : fallback;
}

/** Return the actual last day for a calendar month, including leap years. */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Format a UTC date as YYYY-MM-DD without timezone drift. */
function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
