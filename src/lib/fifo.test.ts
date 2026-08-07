import { describe, expect, it } from 'vitest';
import type { Transaction } from '../types';
import { calculateMatches } from './fifo';

function transaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: crypto.randomUUID(),
    date: '2025-01-01',
    action: 'BUY',
    category: 'SHARES',
    shareCode: 'TEST',
    description: '',
    quantity: 1,
    price: 100,
    fees: 0,
    currency: 'USD',
    domestic: true,
    ...overrides
  };
}

describe('country matching engine', () => {
  it('uses FIFO and preserves a partial remaining lot', () => {
    const transactions = [
      transaction({ id: 'buy-1', date: '2024-01-01', quantity: 10, price: 10 }),
      transaction({ id: 'buy-2', date: '2024-02-01', quantity: 10, price: 20 }),
      transaction({ id: 'sell-1', date: '2025-03-01', action: 'SELL', quantity: 15, price: 30 })
    ];
    const matches = calculateMatches(transactions, 'US');
    expect(matches).toHaveLength(2);
    expect(matches[0].quantity).toBe(10);
    expect(matches[0].costBasis).toBe(100);
    expect(matches[1].quantity).toBe(5);
    expect(matches[1].costBasis).toBe(100);
  });

  it('expands a crypto swap into a disposal and a new acquisition basis', () => {
    const transactions = [
      transaction({ id: 'btc-buy', category: 'CRYPTO', shareCode: 'BTC', quantity: 1, price: 20_000 }),
      transaction({ id: 'swap', date: '2025-06-01', category: 'CRYPTO', action: 'SWAP', shareCode: 'BTC', quantity: 0.25, price: 0, fairMarketValue: 10_000, relatedAssetCode: 'ETH', relatedQuantity: 2, fees: 20 })
    ];
    const matches = calculateMatches(transactions, 'US');
    expect(matches).toHaveLength(1);
    expect(matches[0].assetCode).toBe('BTC');
    expect(matches[0].proceeds).toBeCloseTo(9_980);
    expect(matches[0].costBasis).toBeCloseTo(5_000);
  });

  it('applies UK same-day matching before the Section 104 pool', () => {
    const transactions = [
      transaction({ id: 'pool-buy', date: '2024-01-01', quantity: 10, price: 10 }),
      transaction({ id: 'same-day-buy', date: '2025-03-01', quantity: 4, price: 20 }),
      transaction({ id: 'uk-sell', date: '2025-03-01', action: 'SELL', quantity: 6, price: 30 })
    ];
    const matches = calculateMatches(transactions, 'UK');
    expect(matches).toHaveLength(2);
    expect(matches[0].matchMethod).toBe('UK_SAME_DAY');
    expect(matches[0].quantity).toBeCloseTo(4);
    expect(matches[1].matchMethod).toBe('UK_SECTION_104');
    expect(matches[1].quantity).toBeCloseTo(2);
  });

  it('applies UK following 30-day matching', () => {
    const transactions = [
      transaction({ id: 'old-buy', date: '2024-01-01', quantity: 10, price: 10 }),
      transaction({ id: 'uk-sell', date: '2025-03-01', action: 'SELL', quantity: 3, price: 30 }),
      transaction({ id: 'future-buy', date: '2025-03-10', quantity: 3, price: 25 })
    ];
    const matches = calculateMatches(transactions, 'UK');
    expect(matches).toHaveLength(1);
    expect(matches[0].matchMethod).toBe('UK_30_DAY');
    expect(matches[0].costBasis).toBeCloseTo(75);
  });

  it('distinguishes Australian 12-month eligibility from U.S. more-than-one-year classification', () => {
    const transactions = [
      transaction({ id: 'buy', date: '2024-01-01', quantity: 1, price: 10 }),
      transaction({ id: 'sell', date: '2025-01-01', action: 'SELL', quantity: 1, price: 20 })
    ];
    const match = calculateMatches(transactions, 'AU')[0];
    expect(match.heldAtLeast12Months).toBe(true);
    expect(match.holdingClass).toBe('ONE_YEAR_OR_LESS');
  });
});
