/**
 * Financial-year configuration tests.
 *
 * These tests protect the file-level FY ending month because the same setting
 * drives setup, Preferences, year-end valuations, and report grouping.
 */

import { describe, expect, it } from 'vitest';
import type { EntityProfile } from '../types';
import {
  defaultFinancialYearEndMonth,
  entityWithFinancialYearEndMonth,
  financialYearForDate
} from './rules';
import { taxYear, taxYearRange } from './portfolio';

function entity(overrides: Partial<EntityProfile> = {}): EntityProfile {
  return {
    name: 'Example Entity',
    country: 'US',
    entityType: 'Individual',
    currency: 'USD',
    taxYearLabel: '2026',
    taxYearStart: '2026-01-01',
    taxYearEnd: '2026-12-31',
    financialYearEndMonth: 12,
    ...overrides
  };
}

describe('financial-year ending month', () => {
  it('uses country defaults for new files', () => {
    expect(defaultFinancialYearEndMonth('US')).toBe(12);
    expect(defaultFinancialYearEndMonth('UK')).toBe(4);
    expect(defaultFinancialYearEndMonth('AU')).toBe(6);
  });

  it('keeps the UK default 6 April to 5 April tax-year boundary', () => {
    const range = financialYearForDate('UK', 4, new Date('2026-08-07T00:00:00Z'));
    expect(range.label).toBe('2026/27');
    expect(range.start).toBe('2026-04-06');
    expect(range.end).toBe('2027-04-05');
  });

  it('supports a custom September year end', () => {
    const september = entityWithFinancialYearEndMonth(entity(), 9);
    const label = taxYear('2026-08-07', september);
    const range = taxYearRange(label, september);
    expect(label).toBe('2025/26');
    expect(range.start).toBe('2025-10-01');
    expect(range.end).toBe('2026-09-30');
  });

  it('re-groups a transaction after the FY ending month is changed', () => {
    const december = entity();
    const june = entityWithFinancialYearEndMonth(december, 6);
    expect(taxYear('2026-08-07', december)).toBe('2026');
    expect(taxYear('2026-08-07', june)).toBe('2026/27');
  });
});
