/**
 * Disposal matching engine.
 *
 * Handles FIFO for U.S./Australian draft calculations and the UK matching
 * sequence (same day, following 30 days, Section 104 pool). Crypto swaps and
 * rewards are expanded into tax events before matching.
 */

import type {
  Action,
  AssetCategory,
  Country,
  HoldingClass,
  LotMatch,
  MatchMethod,
  Transaction
} from '../types';

type TaxEvent = Transaction & {
  sourceAction: Action;
  originTransactionId: string;
};

type OpenLot = {
  originTransactionId: string;
  date: string;
  remaining: number;
  unitCost: number;
  category: AssetCategory;
  sourceAction: Action;
};

const acquisitionActions = new Set<Action>(['BUY', 'OPENING_BALANCE']);
const rewardActions = new Set<Action>(['REWARD', 'STAKING', 'MINING', 'AIRDROP', 'FORK', 'INCOME']);

/** Expand compound crypto/reward records into acquisition/disposal events used by the matching engine. */
export function expandTaxEvents(transactions: Transaction[]): TaxEvent[] {
  const events: TaxEvent[] = [];

  for (const tx of transactions) {
    const sourceAction = tx.action;
    const originTransactionId = tx.id;

    if (tx.category === 'CRYPTO' && tx.action === 'SWAP') {
      const totalValue = positiveValue(tx.fairMarketValue) ?? tx.quantity * tx.price;
      events.push({
        ...tx,
        action: 'SELL',
        price: tx.quantity > 0 ? totalValue / tx.quantity : 0,
        sourceAction,
        originTransactionId
      });

      if (tx.relatedAssetCode && (tx.relatedQuantity ?? 0) > 0) {
        const receivedQuantity = tx.relatedQuantity ?? 0;
        events.push({
          ...tx,
          id: `${tx.id}-received`,
          action: 'BUY',
          shareCode: tx.relatedAssetCode.trim().toUpperCase(),
          quantity: receivedQuantity,
          price: receivedQuantity > 0 ? (totalValue + tx.fees) / receivedQuantity : 0,
          fees: 0,
          description: `Received in swap for ${tx.shareCode}`,
          relatedAssetCode: tx.shareCode,
          sourceAction,
          originTransactionId
        });
      }
      continue;
    }

    if (tx.category === 'CRYPTO' && rewardActions.has(tx.action)) {
      const totalValue = positiveValue(tx.fairMarketValue) ?? tx.quantity * tx.price;
      events.push({
        ...tx,
        action: 'BUY',
        price: tx.quantity > 0 ? totalValue / tx.quantity : 0,
        fees: 0,
        sourceAction,
        originTransactionId
      });
      continue;
    }

    if (tx.category === 'CRYPTO' && tx.action === 'FEE' && tx.quantity > 0) {
      events.push({
        ...tx,
        action: 'SELL',
        price: 0,
        fees: 0,
        sourceAction,
        originTransactionId
      });
      continue;
    }

    events.push({ ...tx, sourceAction, originTransactionId });
  }

  return events;
}

/** Select the jurisdiction-appropriate matching engine for a transaction set. */
export function calculateMatches(transactions: Transaction[], country: Country): LotMatch[] {
  return country === 'UK' ? calculateUkMatches(transactions) : calculateFifo(transactions);
}

/** Match disposals to the oldest available open lots, preserving partial lots. */
export function calculateFifo(transactions: Transaction[]): LotMatch[] {
  const grouped = groupByAsset(expandTaxEvents(transactions));
  const matches: LotMatch[] = [];

  for (const [assetCode, rows] of grouped) {
    const lots: OpenLot[] = [];
    const ordered = [...rows].sort(compareEvents);

    for (const tx of ordered) {
      if (acquisitionActions.has(tx.action)) {
        addLot(lots, tx);
        continue;
      }

      if (tx.action === 'SPLIT') {
        applySplit(lots, tx, assetCode);
        continue;
      }

      if (tx.action === 'RETURN_OF_CAPITAL') {
        applyReturnOfCapital(lots, tx);
        continue;
      }

      if (tx.action !== 'SELL') continue;

      let remaining = tx.quantity;
      const netUnitProceeds = tx.quantity > 0 ? (tx.quantity * tx.price - tx.fees) / tx.quantity : 0;

      while (remaining > 0.00000001) {
        const lot = lots.find((candidate) => candidate.remaining > 0.00000001);
        if (!lot) {
          throw new Error(`Insufficient quantity for ${assetCode} disposal on ${tx.date}.`);
        }

        const used = Math.min(remaining, lot.remaining);
        matches.push(createMatch(assetCode, tx, lot, used, netUnitProceeds, 'FIFO'));
        lot.remaining -= used;
        remaining -= used;
      }
    }
  }

  return matches;
}

function calculateUkMatches(transactions: Transaction[]): LotMatch[] {
  const grouped = groupByAsset(expandTaxEvents(transactions));
  const matches: LotMatch[] = [];

  for (const [assetCode, rows] of grouped) {
    const acquisitions = rows
      .filter((row) => acquisitionActions.has(row.action))
      .map<OpenLot>((row) => ({
        originTransactionId: row.originTransactionId,
        date: row.date,
        remaining: row.quantity,
        unitCost: row.quantity > 0 ? (row.quantity * row.price + row.fees) / row.quantity : 0,
        category: row.category,
        sourceAction: row.sourceAction
      }));

    const disposals = rows.filter((row) => row.action === 'SELL').sort(compareEvents);

    for (const disposal of disposals) {
      let remaining = disposal.quantity;
      const netUnitProceeds = disposal.quantity > 0
        ? (disposal.quantity * disposal.price - disposal.fees) / disposal.quantity
        : 0;

      remaining -= matchUkLotGroup(
        matches,
        assetCode,
        disposal,
        acquisitions.filter((lot) => lot.date === disposal.date && lot.remaining > 0.00000001),
        remaining,
        netUnitProceeds,
        'UK_SAME_DAY'
      );

      if (remaining > 0.00000001) {
        const disposalDate = parseDate(disposal.date);
        for (let offset = 1; offset <= 30 && remaining > 0.00000001; offset += 1) {
          const candidateDate = new Date(disposalDate);
          candidateDate.setUTCDate(candidateDate.getUTCDate() + offset);
          const iso = candidateDate.toISOString().slice(0, 10);
          remaining -= matchUkLotGroup(
            matches,
            assetCode,
            disposal,
            acquisitions.filter((lot) => lot.date === iso && lot.remaining > 0.00000001),
            remaining,
            netUnitProceeds,
            'UK_30_DAY'
          );
        }
      }

      if (remaining > 0.00000001) {
        const pool = acquisitions.filter((lot) => lot.date < disposal.date && lot.remaining > 0.00000001);
        const poolQuantity = pool.reduce((total, lot) => total + lot.remaining, 0);
        const poolCost = pool.reduce((total, lot) => total + lot.remaining * lot.unitCost, 0);

        if (poolQuantity + 0.00000001 < remaining) {
          throw new Error(`Insufficient Section 104 pool quantity for ${assetCode} disposal on ${disposal.date}.`);
        }

        const averageCost = poolQuantity > 0 ? poolCost / poolQuantity : 0;
        const used = remaining;
        const proceeds = used * netUnitProceeds;
        const costBasis = used * averageCost;
        const representativeDate = pool.map((lot) => lot.date).sort()[0] ?? disposal.date;
        const holding = holdingInfo(representativeDate, disposal.date);

        matches.push({
          assetCode,
          category: disposal.category,
          buyDate: 'Section 104 pool',
          sellDate: disposal.date,
          quantity: used,
          proceeds,
          costBasis,
          gainLoss: proceeds - costBasis,
          daysHeld: holding.days,
          holdingClass: 'NOT_APPLICABLE',
          heldAtLeast12Months: holding.atLeast12Months,
          matchMethod: 'UK_SECTION_104',
          sourceAction: disposal.sourceAction,
          relatedAssetCode: disposal.relatedAssetCode,
          acquisitionTransactionId: undefined,
          disposalTransactionId: disposal.originTransactionId
        });

        const proportionUsed = poolQuantity > 0 ? used / poolQuantity : 0;
        for (const lot of pool) lot.remaining *= 1 - proportionUsed;
        remaining = 0;
      }
    }
  }

  return matches;
}

function matchUkLotGroup(
  matches: LotMatch[],
  assetCode: string,
  disposal: TaxEvent,
  candidates: OpenLot[],
  quantityNeeded: number,
  netUnitProceeds: number,
  method: MatchMethod
): number {
  if (quantityNeeded <= 0 || candidates.length === 0) return 0;

  const availableQuantity = candidates.reduce((total, lot) => total + lot.remaining, 0);
  const used = Math.min(quantityNeeded, availableQuantity);
  if (used <= 0) return 0;

  const availableCost = candidates.reduce((total, lot) => total + lot.remaining * lot.unitCost, 0);
  const averageCost = availableQuantity > 0 ? availableCost / availableQuantity : 0;
  const proceeds = used * netUnitProceeds;
  const costBasis = used * averageCost;
  const representativeDate = candidates.map((lot) => lot.date).sort()[0] ?? disposal.date;
  const holding = holdingInfo(representativeDate, disposal.date);

  matches.push({
    assetCode,
    category: disposal.category,
    buyDate: representativeDate,
    sellDate: disposal.date,
    quantity: used,
    proceeds,
    costBasis,
    gainLoss: proceeds - costBasis,
    daysHeld: holding.days,
    holdingClass: 'NOT_APPLICABLE',
    heldAtLeast12Months: holding.atLeast12Months,
    matchMethod: method,
    sourceAction: disposal.sourceAction,
    relatedAssetCode: disposal.relatedAssetCode,
    acquisitionTransactionId: candidates.length === 1 ? candidates[0].originTransactionId : undefined,
    disposalTransactionId: disposal.originTransactionId
  });

  const proportionUsed = availableQuantity > 0 ? used / availableQuantity : 0;
  for (const lot of candidates) lot.remaining *= 1 - proportionUsed;
  return used;
}

function createMatch(
  assetCode: string,
  disposal: TaxEvent,
  lot: OpenLot,
  quantity: number,
  netUnitProceeds: number,
  matchMethod: MatchMethod
): LotMatch {
  const proceeds = quantity * netUnitProceeds;
  const costBasis = quantity * lot.unitCost;
  const holding = holdingInfo(lot.date, disposal.date);

  return {
    assetCode,
    category: disposal.category,
    buyDate: lot.date,
    sellDate: disposal.date,
    quantity,
    proceeds,
    costBasis,
    gainLoss: proceeds - costBasis,
    daysHeld: holding.days,
    holdingClass: holding.moreThanOneYear ? 'MORE_THAN_ONE_YEAR' : 'ONE_YEAR_OR_LESS',
    heldAtLeast12Months: holding.atLeast12Months,
    matchMethod,
    sourceAction: disposal.sourceAction,
    relatedAssetCode: disposal.relatedAssetCode,
    acquisitionTransactionId: lot.originTransactionId,
    disposalTransactionId: disposal.originTransactionId
  };
}

function addLot(lots: OpenLot[], tx: TaxEvent): void {
  if (tx.quantity <= 0) return;
  lots.push({
    originTransactionId: tx.originTransactionId,
    date: tx.date,
    remaining: tx.quantity,
    unitCost: (tx.quantity * tx.price + tx.fees) / tx.quantity,
    category: tx.category,
    sourceAction: tx.sourceAction
  });
}

function applySplit(lots: OpenLot[], tx: TaxEvent, assetCode: string): void {
  const ratio = tx.relatedQuantity ?? 0;
  if (ratio <= 0) throw new Error(`A positive split ratio is required for ${assetCode} on ${tx.date}.`);
  for (const lot of lots) {
    lot.remaining *= ratio;
    lot.unitCost /= ratio;
  }
}

function applyReturnOfCapital(lots: OpenLot[], tx: TaxEvent): void {
  const reduction = positiveValue(tx.fairMarketValue) ?? Math.max(0, tx.quantity * tx.price);
  const totalCost = lots.reduce((total, lot) => total + lot.remaining * lot.unitCost, 0);
  if (reduction <= 0 || totalCost <= 0) return;
  const remainingCost = Math.max(0, totalCost - reduction);
  const factor = remainingCost / totalCost;
  for (const lot of lots) lot.unitCost *= factor;
}

function groupByAsset(events: TaxEvent[]): Map<string, TaxEvent[]> {
  const grouped = new Map<string, TaxEvent[]>();
  for (const event of events) {
    const code = event.shareCode.trim().toUpperCase();
    if (!code) continue;
    grouped.set(code, [...(grouped.get(code) ?? []), event]);
  }
  return grouped;
}

function compareEvents(a: TaxEvent, b: TaxEvent): number {
  return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
}

function holdingInfo(buyDate: string, sellDate: string): {
  days: number;
  moreThanOneYear: boolean;
  atLeast12Months: boolean;
} {
  const acquired = parseDate(buyDate);
  const disposed = parseDate(sellDate);
  const days = Math.max(0, Math.floor((disposed.getTime() - acquired.getTime()) / 86_400_000));
  const anniversary = new Date(acquired);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  return {
    days,
    moreThanOneYear: disposed.getTime() > anniversary.getTime(),
    atLeast12Months: disposed.getTime() >= anniversary.getTime()
  };
}

function parseDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid transaction date: ${value}`);
  return date;
}

function positiveValue(value: number | undefined): number | undefined {
  return value !== undefined && value > 0 ? value : undefined;
}

/** Summarize crypto income-style events separately from capital-disposal gains. */
export function calculateCryptoIncome(transactions: Transaction[]) {
  return transactions
    .filter((transaction) => transaction.category === 'CRYPTO' && rewardActions.has(transaction.action))
    .map((transaction) => ({
      date: transaction.date,
      action: transaction.action,
      assetCode: transaction.shareCode,
      quantity: transaction.quantity,
      fairMarketValue: positiveValue(transaction.fairMarketValue) ?? transaction.quantity * transaction.price,
      currency: transaction.currency,
      wallet: transaction.wallet ?? '',
      exchange: transaction.exchange ?? '',
      source: transaction.source ?? 'Manual'
    }));
}
