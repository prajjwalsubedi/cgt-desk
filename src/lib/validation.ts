/**
 * Transaction validation rules used by manual entry and spreadsheet imports.
 * Validation is deliberately centralized so imports cannot bypass rules that
 * apply to manually-entered transactions.
 */

import type { Transaction } from '../types';

/** Return all blocking validation messages for one manual or imported transaction. */
export function validateTransaction(transaction: Transaction): string[] {
  const errors: string[] = [];
  const assetCode = transaction.shareCode.trim();

  if (!transaction.date) errors.push('Transaction date is required.');
  if (!assetCode) errors.push('Share/asset code is mandatory for every transaction.');
  if (!transaction.currency.trim()) errors.push('Currency is required.');
  if (transaction.fees < 0) errors.push('Fees cannot be negative.');

  if (
    ['BUY', 'SELL', 'SWAP', 'REWARD', 'STAKING', 'MINING', 'AIRDROP', 'FORK', 'FEE', 'OPENING_BALANCE'].includes(transaction.action)
    && transaction.quantity <= 0
  ) {
    errors.push('Quantity must be greater than zero.');
  }

  if (['BUY', 'SELL', 'OPENING_BALANCE'].includes(transaction.action) && transaction.price < 0) {
    errors.push('Price cannot be negative.');
  }

  if (transaction.action === 'SWAP') {
    if (transaction.category !== 'CRYPTO') errors.push('Swap is only supported for crypto.');
    if (!transaction.relatedAssetCode?.trim()) errors.push('Received asset code is required for a swap.');
    if ((transaction.relatedQuantity ?? 0) <= 0) errors.push('Received quantity must be greater than zero.');
    if ((transaction.fairMarketValue ?? transaction.quantity * transaction.price) <= 0) {
      errors.push('Fair market value is required for a swap.');
    }
  }

  if (['REWARD', 'STAKING', 'MINING', 'AIRDROP', 'FORK'].includes(transaction.action)) {
    if ((transaction.fairMarketValue ?? transaction.quantity * transaction.price) <= 0) {
      errors.push('Fair market value at receipt is required.');
    }
  }

  if (transaction.action === 'SPLIT' && (transaction.relatedQuantity ?? 0) <= 0) {
    errors.push('A positive split ratio is required. Enter the new units received for each old unit.');
  }

  if (transaction.action === 'RETURN_OF_CAPITAL') {
    const amount = transaction.fairMarketValue ?? transaction.quantity * transaction.price;
    if (amount <= 0) errors.push('Return-of-capital amount is required.');
  }

  if (transaction.action === 'TRANSFER' && transaction.accountId) {
    if (!transaction.toAccountId) errors.push('Destination account is required when an owned source account is selected for a transfer.');
    if (transaction.toAccountId && transaction.toAccountId === transaction.accountId) errors.push('Transfer source and destination accounts must be different.');
  }

  return errors;
}
