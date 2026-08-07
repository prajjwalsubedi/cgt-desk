/**
 * Portfolio, holdings, financial-year, reconciliation, and readiness helpers.
 *
 * These functions are intentionally UI-independent so reports and dashboards
 * derive from one calculation path.
 */

import type {
  AppFile,
  AssetAccount,
  AssetCategory,
  Country,
  EntityProfile,
  LotMatch,
  Reconciliation,
  Transaction,
  Valuation
} from '../types';
import { calculateMatches, expandTaxEvents } from './fifo';
import { defaultFinancialYearEndMonth, financialYearForDate } from './rules';
import { validateTransaction } from './validation';

export interface Holding {
  code: string;
  category: AssetCategory;
  domestic: boolean;
  account: string;
  quantity: number;
  costBasis: number;
  marketValue: number;
  valuationDate: string;
  valuationSource: string;
}

export interface CalculationIssue {
  severity: 'Critical' | 'Warning' | 'Information';
  date: string;
  code: string;
  message: string;
  source: string;
}

export interface CalculationResult {
  matches: LotMatch[];
  error: string;
}

export interface DateRange {
  label: string;
  start: string;
  end: string;
}

/** Wrap the matching engine so UI/report screens receive a reviewable error instead of crashing. */
export function calculateMatchesSafe(transactions: Transaction[], country: Country): CalculationResult {
  try {
    return { matches: calculateMatches(transactions, country), error: '' };
  } catch (error) {
    return { matches: [], error: error instanceof Error ? error.message : String(error) };
  }
}

/** Rebuild holdings and cost basis as of an optional historical date, then apply the latest eligible valuation. */
export function calculateHoldings(
  transactions: Transaction[],
  matches: LotMatch[],
  valuations: Valuation[],
  asOfDate?: string,
  accounts: AssetAccount[] = []
): Holding[] {
  const holdings = new Map<string, Holding>();
  const filteredTransactions = transactions
    .filter((transaction) => !asOfDate || transaction.date <= asOfDate)
    .sort((left, right) => left.date.localeCompare(right.date) || left.id.localeCompare(right.id));

  for (const transaction of expandTaxEvents(filteredTransactions).filter((row) => row.shareCode)) {
    const code = transaction.shareCode.trim().toUpperCase();
    const account = transactionAccountLabel(transaction, accounts);
    const holding = holdings.get(code) ?? {
      code,
      category: transaction.category,
      domestic: transaction.domestic,
      account,
      quantity: 0,
      costBasis: 0,
      marketValue: 0,
      valuationDate: '',
      valuationSource: ''
    };

    if (transaction.action === 'BUY' || transaction.action === 'OPENING_BALANCE') {
      holding.quantity += transaction.quantity;
      holding.costBasis += transaction.quantity * transaction.price + transaction.fees;
    } else if (transaction.action === 'SELL') {
      holding.quantity -= transaction.quantity;
      holding.costBasis -= matches
        .filter(
          (match) =>
            match.assetCode === code
            && match.disposalTransactionId === transaction.originTransactionId
        )
        .reduce((total, match) => total + match.costBasis, 0);
    } else if (transaction.action === 'RETURN_OF_CAPITAL') {
      const reduction = transaction.fairMarketValue ?? transaction.quantity * transaction.price;
      holding.costBasis = Math.max(0, holding.costBasis - Math.max(0, reduction));
    } else if (transaction.action === 'SPLIT') {
      const ratio = transaction.relatedQuantity ?? 0;
      if (ratio > 0) holding.quantity *= ratio;
    }

    holding.category = transaction.category;
    holding.domestic = transaction.domestic;
    holding.account = account;
    holdings.set(code, holding);
  }

  for (const holding of holdings.values()) {
    const valuation = valuations
      .filter(
        (candidate) =>
          candidate.shareCode.trim().toUpperCase() === holding.code
          && (!asOfDate || candidate.date <= asOfDate)
      )
      .sort((left, right) => right.date.localeCompare(left.date))[0];

    holding.marketValue = valuation
      ? valuation.totalValue ?? holding.quantity * valuation.price
      : holding.costBasis;
    holding.valuationDate = valuation?.date ?? '';
    holding.valuationSource = valuation?.source ?? '';
  }

  return [...holdings.values()]
    .filter((holding) => Math.abs(holding.quantity) > 0.00000001 || Math.abs(holding.costBasis) > 0.01)
    .sort((left, right) => left.code.localeCompare(right.code));
}


export interface AssetLocationPosition {
  accountId: string;
  accountName: string;
  code: string;
  category: AssetCategory;
  quantity: number;
  lastTransactionDate: string;
  transactionCount: number;
}

/** Resolve a transaction to its tracked account name, falling back to legacy broker/wallet fields. */
export function transactionAccountLabel(transaction: Transaction, accounts: AssetAccount[] = []): string {
  const linked = transaction.accountId ? accounts.find((account) => account.id === transaction.accountId) : undefined;
  return linked?.name || transaction.exchange || transaction.wallet || 'Unassigned';
}

/** Reconstruct asset quantities by brokerage, exchange, wallet, property, or other tracked account. */
export function calculateAssetLocations(
  transactions: Transaction[],
  accounts: AssetAccount[] = [],
  asOfDate?: string
): AssetLocationPosition[] {
  const positions = new Map<string, AssetLocationPosition>();
  const accountName = (id?: string, fallback?: string) => {
    if (id) return accounts.find((account) => account.id === id)?.name || fallback || 'Unassigned';
    return fallback || 'Unassigned';
  };
  const adjust = (accountId: string, name: string, code: string, category: AssetCategory, quantity: number, date: string) => {
    if (!code || !Number.isFinite(quantity) || Math.abs(quantity) < 0.0000000001) return;
    const key = `${accountId || name}::${code.toUpperCase()}`;
    const current = positions.get(key) ?? {
      accountId,
      accountName: name,
      code: code.toUpperCase(),
      category,
      quantity: 0,
      lastTransactionDate: date,
      transactionCount: 0
    };
    current.quantity += quantity;
    current.category = category;
    current.lastTransactionDate = current.lastTransactionDate > date ? current.lastTransactionDate : date;
    current.transactionCount += 1;
    positions.set(key, current);
  };

  const sorted = transactions
    .filter((transaction) => !asOfDate || transaction.date <= asOfDate)
    .slice()
    .sort((left, right) => left.date.localeCompare(right.date) || left.id.localeCompare(right.id));

  for (const transaction of sorted) {
    const fallback = transaction.exchange || transaction.wallet || 'Unassigned';
    const fromId = transaction.accountId || '';
    const fromName = accountName(fromId, fallback);
    const toId = transaction.toAccountId || transaction.accountId || '';
    const toName = accountName(toId, transaction.toAccountId ? undefined : fallback);

    if (transaction.action === 'BUY' || transaction.action === 'OPENING_BALANCE' || transaction.action === 'REWARD' || transaction.action === 'STAKING' || transaction.action === 'MINING' || transaction.action === 'AIRDROP' || transaction.action === 'FORK') {
      adjust(fromId, fromName, transaction.shareCode, transaction.category, transaction.quantity, transaction.date);
    } else if (transaction.action === 'SELL') {
      adjust(fromId, fromName, transaction.shareCode, transaction.category, -transaction.quantity, transaction.date);
    } else if (transaction.action === 'SWAP') {
      adjust(fromId, fromName, transaction.shareCode, transaction.category, -transaction.quantity, transaction.date);
      if (transaction.relatedAssetCode && transaction.relatedQuantity) {
        adjust(toId, toName, transaction.relatedAssetCode, transaction.category, transaction.relatedQuantity, transaction.date);
      }
    } else if (transaction.action === 'TRANSFER' && transaction.toAccountId) {
      adjust(fromId, fromName, transaction.shareCode, transaction.category, -transaction.quantity, transaction.date);
      adjust(transaction.toAccountId, accountName(transaction.toAccountId), transaction.shareCode, transaction.category, transaction.quantity, transaction.date);
    } else if (transaction.action === 'SPLIT') {
      const ratio = transaction.relatedQuantity ?? 0;
      if (ratio > 0) {
        const applicable = [...positions.values()].filter((position) => position.code === transaction.shareCode && (!transaction.accountId || position.accountId === transaction.accountId));
        for (const position of applicable) {
          const delta = position.quantity * ratio - position.quantity;
          adjust(position.accountId, position.accountName, position.code, position.category, delta, transaction.date);
        }
      }
    }
  }

  return [...positions.values()]
    .filter((position) => Math.abs(position.quantity) > 0.00000001)
    .sort((left, right) => left.accountName.localeCompare(right.accountName) || left.code.localeCompare(right.code));
}

/** Build the shared validation/reconciliation issue list used by dashboard and reports. */
export function buildIssues(
  transactions: Transaction[],
  holdings: Holding[] = [],
  reconciliations: Reconciliation[] = [],
  calculationError = ''
): CalculationIssue[] {
  const issues: CalculationIssue[] = transactions.flatMap((transaction) =>
    validateTransaction(transaction).map((message) => ({
      severity: 'Critical' as const,
      date: transaction.date,
      code: transaction.shareCode,
      message,
      source: transaction.source || 'Manual'
    }))
  );

  if (calculationError) {
    issues.unshift({
      severity: 'Critical',
      date: '',
      code: '',
      message: calculationError,
      source: 'Calculation engine'
    });
  }

  for (const holding of holdings) {
    if (!holding.valuationDate && Math.abs(holding.quantity) > 0.00000001) {
      issues.push({
        severity: 'Warning',
        date: '',
        code: holding.code,
        message: 'No valuation has been entered for this open holding. Market value currently equals cost basis.',
        source: 'Valuation review'
      });
    }
  }

  for (const reconciliation of reconciliations.filter((row) => !row.resolved)) {
    issues.push({
      severity: 'Warning',
      date: reconciliation.date,
      code: reconciliation.shareCode,
      message: `Unresolved reconciliation difference for ${reconciliation.account}.`,
      source: 'Reconciliation center'
    });
  }

  return issues;
}

/**
 * Return every financial year represented by transactions, plus the entity's
 * currently configured year.  The entity FY ending month controls grouping.
 */
export function availableYears(transactions: Transaction[], entity: EntityProfile): string[] {
  const years = [...new Set(transactions.map((transaction) => taxYear(transaction.date, entity)).filter(Boolean))]
    .sort()
    .reverse();
  if (!years.includes(entity.taxYearLabel)) years.unshift(entity.taxYearLabel);
  return years;
}

/**
 * Map one transaction date to its configured financial-year label.
 * Legacy callers may pass a Country; in that case the country default month is
 * used.  New code should pass the full EntityProfile.
 */
export function taxYear(date: string, entityOrCountry: EntityProfile | Country): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return '';
  const country = typeof entityOrCountry === 'string' ? entityOrCountry : entityOrCountry.country;
  const month = typeof entityOrCountry === 'string'
    ? defaultFinancialYearEndMonth(country)
    : entityOrCountry.financialYearEndMonth || defaultFinancialYearEndMonth(country);
  return financialYearForDate(country, month, parsed).label;
}

/**
 * Convert a stored FY label back into exact start/end dates.
 *
 * - UK + April default uses 6 April to 5 April.
 * - December-ending files use a calendar year label such as 2026.
 * - Other month-end files use labels such as 2025/26.
 */
export function taxYearRange(label: string, entityOrCountry: EntityProfile | Country): DateRange {
  const country = typeof entityOrCountry === 'string' ? entityOrCountry : entityOrCountry.country;
  const endMonth = typeof entityOrCountry === 'string'
    ? defaultFinancialYearEndMonth(country)
    : entityOrCountry.financialYearEndMonth || defaultFinancialYearEndMonth(country);
  const firstYear = Number(label.slice(0, 4));
  if (!Number.isFinite(firstYear)) throw new Error(`Invalid tax year label: ${label}`);

  if (country === 'UK' && endMonth === 4) {
    return { label, start: `${firstYear}-04-06`, end: `${firstYear + 1}-04-05` };
  }

  if (endMonth === 12 && !label.includes('/')) {
    return { label, start: `${firstYear}-01-01`, end: `${firstYear}-12-31` };
  }

  const startYear = firstYear;
  const endYear = startYear + 1;
  const startMonth = endMonth === 12 ? 1 : endMonth + 1;
  const start = `${startYear}-${String(startMonth).padStart(2, '0')}-01`;
  const endDay = new Date(Date.UTC(endYear, endMonth, 0)).getUTCDate();
  const end = `${endYear}-${String(endMonth).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
  return { label, start, end };
}

/** Sum one numeric field across matched disposal lots. */
export function sumMatches(matches: LotMatch[], key: 'proceeds' | 'costBasis' | 'gainLoss'): number {
  return matches.reduce((total, match) => total + match[key], 0);
}

/** Apply report asset/category/location/account filters without mutating source transactions. */
export function filterTransactions(
  transactions: Transaction[],
  options: {
    categories: AssetCategory[];
    location: 'ALL' | 'DOMESTIC' | 'INTERNATIONAL';
    account: string;
    assetCode: string;
  },
  accounts: AssetAccount[] = []
): Transaction[] {
  const assetCode = options.assetCode.trim().toUpperCase();
  return transactions.filter((transaction) => {
    if (!options.categories.includes(transaction.category)) return false;
    if (options.location === 'DOMESTIC' && !transaction.domestic) return false;
    if (options.location === 'INTERNATIONAL' && transaction.domestic) return false;
    if (options.account) {
      const account = transactionAccountLabel(transaction, accounts);
      if (account !== options.account) return false;
    }
    if (assetCode && transaction.shareCode !== assetCode && transaction.relatedAssetCode !== assetCode) return false;
    return true;
  });
}

/** Return the distinct account labels represented in the current transaction set. */
export function accountsFromTransactions(transactions: Transaction[], accounts: AssetAccount[] = []): string[] {
  return [...new Set(transactions.map((transaction) => transactionAccountLabel(transaction, accounts)))]
    .sort((left, right) => left.localeCompare(right));
}

/** Return all transactions needed to reconstruct closing holdings through the selected FY end. */
export function historicalTransactionsThroughYear(
  transactions: Transaction[],
  entity: EntityProfile,
  year: string
): Transaction[] {
  const range = taxYearRange(year, entity);
  return transactions.filter((transaction) => transaction.date <= range.end);
}

/** Return only transactions occurring inside the selected configured financial year. */
export function periodTransactions(
  transactions: Transaction[],
  entity: EntityProfile,
  year: string
): Transaction[] {
  const range = taxYearRange(year, entity);
  return transactions.filter((transaction) => transaction.date >= range.start && transaction.date <= range.end);
}

/** Return sold/swapped assets plus the historical records needed to explain those disposals. */
export function soldRelatedTransactions(
  allFilteredTransactions: Transaction[],
  entity: EntityProfile,
  year: string
): Transaction[] {
  const currentYear = periodTransactions(allFilteredTransactions, entity, year);
  const soldCodes = new Set(
    currentYear
      .filter((transaction) => transaction.action === 'SELL' || transaction.action === 'SWAP')
      .flatMap((transaction) => [transaction.shareCode, transaction.relatedAssetCode ?? ''])
      .filter(Boolean)
  );

  return allFilteredTransactions.filter(
    (transaction) =>
      soldCodes.has(transaction.shareCode)
      || Boolean(transaction.relatedAssetCode && soldCodes.has(transaction.relatedAssetCode))
  );
}

/** Generate high-level completion checks for a file before final workpaper generation. */
export function appReadiness(file: AppFile, holdings: Holding[], issues: CalculationIssue[]) {
  return [
    {
      label: 'Transactions entered or imported',
      ok: file.transactions.length > 0,
      detail: `${file.transactions.length} transaction${file.transactions.length === 1 ? '' : 's'}`
    },
    {
      label: 'No critical validation or calculation errors',
      ok: !issues.some((issue) => issue.severity === 'Critical'),
      detail: `${issues.filter((issue) => issue.severity === 'Critical').length} critical issue(s)`
    },
    {
      label: 'Open holdings have valuations',
      ok: holdings.every((holding) => Boolean(holding.valuationDate)),
      detail: `${holdings.filter((holding) => !holding.valuationDate).length} missing valuation(s)`
    },
    {
      label: 'Reconciliations are resolved',
      ok: file.reconciliations.length > 0 && file.reconciliations.every((row) => row.resolved),
      detail: `${file.reconciliations.filter((row) => !row.resolved).length} unresolved difference(s)`
    },
    {
      label: 'Assets are linked to tracked accounts',
      ok: file.transactions.length === 0 || file.transactions.filter((transaction) => ['BUY','SELL','OPENING_BALANCE','TRANSFER','SWAP','REWARD','STAKING','MINING','AIRDROP','FORK'].includes(transaction.action)).every((transaction) => Boolean(transaction.accountId) || Boolean(transaction.exchange) || Boolean(transaction.wallet)),
      detail: `${file.transactions.filter((transaction) => ['BUY','SELL','OPENING_BALANCE','TRANSFER','SWAP','REWARD','STAKING','MINING','AIRDROP','FORK'].includes(transaction.action) && !transaction.accountId && !transaction.exchange && !transaction.wallet).length} asset transaction(s) without an account location`
    },
    {
      label: 'Account statements are registered',
      ok: file.accounts.length === 0 || file.accounts.every((account) => file.statements.some((statement) => statement.accountId === account.id)),
      detail: `${file.accounts.filter((account) => !file.statements.some((statement) => statement.accountId === account.id)).length} account(s) without a statement`
    },
    {
      label: 'Supporting documents are attached',
      ok: file.documents.length > 0,
      detail: `${file.documents.length} document reference(s)`
    }
  ];
}
