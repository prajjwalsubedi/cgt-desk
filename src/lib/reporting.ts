/**
 * Report catalog, report-context builder, row generators, PDF HTML, and Excel
 * workbook export helpers.  Report totals should always be derived from the
 * same portfolio/matching functions used by the on-screen preview.
 */

import * as XLSX from 'xlsx';
import type {
  AppFile,
  AssetCategory,
  Country,
  LotMatch,
  Transaction,
  Valuation
} from '../types';
import {
  accountsFromTransactions,
  availableYears,
  buildIssues,
  calculateHoldings,
  calculateMatchesSafe,
  calculateAssetLocations,
  filterTransactions,
  historicalTransactionsThroughYear,
  periodTransactions,
  soldRelatedTransactions,
  sumMatches,
  taxYear,
  taxYearRange,
  type CalculationIssue,
  type Holding
} from './portfolio';

export type ReportId =
  | 'taxSummary'
  | 'portfolio'
  | 'realized'
  | 'holding'
  | 'holdings'
  | 'category'
  | 'foreign'
  | 'crypto'
  | 'income'
  | 'valuations'
  | 'reconciliation'
  | 'exceptions'
  | 'audit'
  | 'comparison'
  | 'assetLocation';

export type ReportLevel = 'SUMMARY' | 'DETAIL';
export type ReportScope = 'SOLD_RELATED' | 'EVERYTHING';
export type LocationFilter = 'ALL' | 'DOMESTIC' | 'INTERNATIONAL';
export type GroupBy = 'NONE' | 'CATEGORY' | 'ASSET' | 'ACTION' | 'ACCOUNT' | 'LOCATION';
export type RowType = 'detail' | 'subtotal' | 'total' | 'heading';

export type ReportRow = Record<string, string | number> & {
  __rowType?: RowType;
};

export interface ReportOptions {
  reportId: ReportId;
  year: string;
  level: ReportLevel;
  scope: ReportScope;
  categories: AssetCategory[];
  location: LocationFilter;
  account: string;
  assetCode: string;
  groupBy: GroupBy;
  includeZeroRows: boolean;
  includeCover: boolean;
  includeParameters: boolean;
  includeTransactions: boolean;
  includeLots: boolean;
  includeExceptions: boolean;
  includeSourceReferences: boolean;
  includeNotes: boolean;
  orientation: 'portrait' | 'landscape';
}

export interface ReportDefinition {
  id: ReportId;
  name: string;
  category: 'Tax return workpapers' | 'Portfolio and holdings' | 'Crypto and income' | 'Review and audit';
  description: string;
  purpose: string;
  marketValueRequired?: boolean;
}

export interface ReportContext {
  options: ReportOptions;
  range: { label: string; start: string; end: string };
  periodTransactions: Transaction[];
  outputTransactions: Transaction[];
  calculationTransactions: Transaction[];
  matches: LotMatch[];
  periodMatches: LotMatch[];
  holdings: Holding[];
  valuations: Valuation[];
  issues: CalculationIssue[];
  calculationError: string;
  accounts: string[];
}

export interface ReadinessItem {
  label: string;
  status: 'Ready' | 'Warning' | 'Blocked';
  detail: string;
}

export const reportCatalog: ReportDefinition[] = [
  {
    id: 'taxSummary',
    name: 'Tax Return Workpaper Summary',
    category: 'Tax return workpapers',
    description: 'Country-specific capital-gain totals, income amounts, balances, and review warnings.',
    purpose: 'Use as the first-page workpaper for the selected tax or financial year.'
  },
  {
    id: 'realized',
    name: 'Realized Gain and Loss Detail',
    category: 'Tax return workpapers',
    description: 'Every disposal matched to its acquisition cost with proceeds, basis, and gain or loss.',
    purpose: 'Supports the capital-disposal amounts reported on the tax return.'
  },
  {
    id: 'holding',
    name: 'Holding Period and Matching Method',
    category: 'Tax return workpapers',
    description: 'U.S. short/long term, Australian 12-month eligibility, or UK matching-method analysis.',
    purpose: 'Explains how disposal lots were classified under the selected country.'
  },
  {
    id: 'portfolio',
    name: 'Financial Year Portfolio Report',
    category: 'Portfolio and holdings',
    description: 'Closing cost, market value, realized gain, and unrealized gain by asset category.',
    purpose: 'Provides the consolidated financial-year asset summary.',
    marketValueRequired: true
  },
  {
    id: 'holdings',
    name: 'Closing Holdings and Cost Balance',
    category: 'Portfolio and holdings',
    description: 'Closing units, historical cost, year-end valuation, and unrealized result by asset code.',
    purpose: 'Supports the balance as of the selected financial-year end.',
    marketValueRequired: true
  },
  {
    id: 'category',
    name: 'Asset Category and Location Analysis',
    category: 'Portfolio and holdings',
    description: 'Domestic and international balances separated across shares, crypto, real estate, and other assets.',
    purpose: 'Explains portfolio composition and international exposure.',
    marketValueRequired: true
  },
  {
    id: 'foreign',
    name: 'International Asset Workpaper',
    category: 'Portfolio and holdings',
    description: 'International transactions, holdings, proceeds, costs, and gains requiring foreign-asset review.',
    purpose: 'Supports international asset disclosures and tax-preparer review.',
    marketValueRequired: true
  },
  {
    id: 'crypto',
    name: 'Crypto Swaps, Rewards and Tax Events',
    category: 'Crypto and income',
    description: 'Swaps, rewards, staking, mining, airdrops, forks, fees, and crypto disposal calculations.',
    purpose: 'Separates crypto capital events from crypto income events.'
  },
  {
    id: 'income',
    name: 'Investment Income Summary',
    category: 'Crypto and income',
    description: 'Dividends, rewards, staking, mining, airdrops, forks, and other income linked to assets.',
    purpose: 'Provides amounts that may belong outside the capital-gains section of the return.'
  },
  {
    id: 'valuations',
    name: 'Year-End Valuation Register',
    category: 'Portfolio and holdings',
    description: 'Valuation date, source, unit price, total value, and related asset balance.',
    purpose: 'Documents the values used for unrealized gains and year-end balances.',
    marketValueRequired: true
  },
  {
    id: 'assetLocation',
    name: 'Asset Location by Account and Statement',
    category: 'Portfolio and holdings',
    description: 'Shows where each asset is held, the linked account, latest statement, tracked quantity, and statement reconciliation status.',
    purpose: 'Supports statement-by-statement proof of where investments are held at year end.',
    marketValueRequired: true
  },
  {
    id: 'reconciliation',
    name: 'Broker, Wallet and Property Reconciliation',
    category: 'Review and audit',
    description: 'Calculated holdings compared with external statement quantities and values.',
    purpose: 'Documents unresolved differences before tax workpapers are finalized.'
  },
  {
    id: 'exceptions',
    name: 'Data Review and Exceptions',
    category: 'Review and audit',
    description: 'Critical errors, missing valuations, unresolved reconciliations, and other review warnings.',
    purpose: 'Shows what must be corrected or documented before filing.'
  },
  {
    id: 'audit',
    name: 'Transaction Source Audit Trail',
    category: 'Review and audit',
    description: 'Original import file, spreadsheet row, reference, account, and transaction values.',
    purpose: 'Traces report figures back to imported or manually entered records.'
  },
  {
    id: 'comparison',
    name: 'Financial Year Comparison',
    category: 'Portfolio and holdings',
    description: 'Cost, market value, realized gain, and unrealized gain across available financial years.',
    purpose: 'Provides a multi-year trend and opening-to-closing reasonableness review.',
    marketValueRequired: true
  }
];

/** Build the initial Report Center configuration for an entity file. */
export function defaultReportOptions(file: AppFile): ReportOptions {
  return {
    reportId: 'taxSummary',
    year: availableYears(file.transactions, file.entity)[0] ?? file.entity.taxYearLabel,
    level: 'SUMMARY',
    scope: 'SOLD_RELATED',
    categories: ['SHARES', 'CRYPTO', 'REAL_ESTATE', 'OTHER'],
    location: 'ALL',
    account: '',
    assetCode: '',
    groupBy: 'NONE',
    includeZeroRows: false,
    includeCover: true,
    includeParameters: true,
    includeTransactions: true,
    includeLots: true,
    includeExceptions: true,
    includeSourceReferences: true,
    includeNotes: true,
    orientation: 'landscape'
  };
}

/** Assemble one immutable calculation context shared by report preview, PDF, and Excel export. */
export function buildReportContext(file: AppFile, options: ReportOptions): ReportContext {
  const range = taxYearRange(options.year, file.entity);
  const baseFiltered = filterTransactions(file.transactions, options, file.accounts ?? []);
  const matchingEnd = file.entity.country === 'UK' ? addDays(range.end, 30) : range.end;
  const calculationTransactions = baseFiltered.filter((transaction) => transaction.date <= matchingEnd);
  const holdingsTransactions = historicalTransactionsThroughYear(baseFiltered, file.entity, options.year);
  const period = periodTransactions(baseFiltered, file.entity, options.year);
  const calculation = calculateMatchesSafe(calculationTransactions, file.entity.country);
  const periodMatches = calculation.matches.filter(
    (match) => match.sellDate >= range.start && match.sellDate <= range.end
  );
  const holdingsMatches = calculation.matches.filter((match) => match.sellDate <= range.end);
  const holdings = calculateHoldings(holdingsTransactions, holdingsMatches, file.valuations, range.end, file.accounts ?? []);
  const outputTransactions = options.scope === 'EVERYTHING'
    ? period
    : soldRelatedTransactions(calculationTransactions, file.entity, options.year);
  const reconciliations = file.reconciliations.filter((row) => row.date <= range.end);
  const issues = buildIssues(outputTransactions, holdings, reconciliations, calculation.error);

  return {
    options,
    range,
    periodTransactions: period,
    outputTransactions,
    calculationTransactions,
    matches: calculation.matches,
    periodMatches,
    holdings,
    valuations: file.valuations.filter((valuation) => valuation.date <= range.end),
    issues,
    calculationError: calculation.error,
    accounts: accountsFromTransactions(file.transactions, file.accounts ?? [])
  };
}

/** Dispatch to the selected report row generator and apply presentation grouping/totals. */
export function buildReportRows(file: AppFile, context: ReportContext): ReportRow[] {
  let rows: ReportRow[];
  switch (context.options.reportId) {
    case 'taxSummary':
      rows = taxSummaryRows(file.entity.country, context);
      break;
    case 'portfolio':
      rows = portfolioRows(context);
      break;
    case 'realized':
      rows = realizedRows(context);
      break;
    case 'holding':
      rows = holdingRows(file.entity.country, context);
      break;
    case 'holdings':
      rows = holdingsRows(context);
      break;
    case 'category':
      rows = categoryRows(context);
      break;
    case 'foreign':
      rows = foreignRows(context);
      break;
    case 'crypto':
      rows = cryptoRows(context);
      break;
    case 'income':
      rows = incomeRows(context);
      break;
    case 'valuations':
      rows = valuationRows(file, context);
      break;
    case 'assetLocation':
      rows = assetLocationRows(file, context);
      break;
    case 'reconciliation':
      rows = reconciliationRows(file, context);
      break;
    case 'exceptions':
      rows = exceptionRows(context);
      break;
    case 'audit':
      rows = auditRows(context);
      break;
    case 'comparison':
      rows = comparisonRows(file, context.options);
      break;
    default:
      rows = [];
  }

  return applyPresentation(rows, context.options);
}

/** Determine whether report export is ready, warning-only, or blocked by data/calculation issues. */
export function reportReadiness(file: AppFile, context: ReportContext): ReadinessItem[] {
  const definition = reportDefinition(context.options.reportId);
  const missingValuations = context.holdings.filter((holding) => !holding.valuationDate).length;
  const criticalIssues = context.issues.filter((issue) => issue.severity === 'Critical').length;
  const unresolved = file.reconciliations.filter((row) => !row.resolved).length;

  return [
    {
      label: 'At least one asset category is selected',
      status: context.options.categories.length > 0 ? 'Ready' : 'Blocked',
      detail: context.options.categories.length > 0 ? context.options.categories.map(pretty).join(', ') : 'Select one or more asset categories'
    },
    {
      label: 'Report has data for the selected options',
      status: context.periodTransactions.length > 0 || context.holdings.length > 0 ? 'Ready' : 'Warning',
      detail: `${context.periodTransactions.length} current-year transaction(s), ${context.holdings.length} closing holding(s)`
    },
    {
      label: 'Calculation engine completed',
      status: context.calculationError ? 'Blocked' : 'Ready',
      detail: context.calculationError || `${context.periodMatches.length} disposal match(es) calculated`
    },
    {
      label: 'Critical validation issues resolved',
      status: criticalIssues > 0 ? 'Blocked' : 'Ready',
      detail: `${criticalIssues} critical issue(s)`
    },
    {
      label: 'Required year-end valuations are available',
      status: definition.marketValueRequired && missingValuations > 0 ? 'Warning' : 'Ready',
      detail: definition.marketValueRequired
        ? `${missingValuations} open holding(s) without a valuation`
        : 'This report does not depend on market values'
    },
    {
      label: 'Reconciliation differences reviewed',
      status: unresolved > 0 ? 'Warning' : 'Ready',
      detail: `${unresolved} unresolved reconciliation difference(s)`
    },
    {
      label: 'Asset accounts are available',
      status: context.options.reportId === 'assetLocation' && file.accounts.length === 0 ? 'Warning' : 'Ready',
      detail: `${file.accounts.length} tracked account(s)`
    },
    {
      label: 'Statements are available for account proof',
      status: context.options.reportId === 'assetLocation' && file.statements.length === 0 ? 'Warning' : 'Ready',
      detail: `${file.statements.length} statement record(s)`
    },
    {
      label: 'Supporting documents indexed',
      status: file.documents.length > 0 ? 'Ready' : 'Warning',
      detail: `${file.documents.length} document reference(s)`
    }
  ];
}

/** Create the multi-sheet Excel workpaper package and return it as base64 for Electron file export. */
export function createReportWorkbookBase64(
  file: AppFile,
  context: ReportContext,
  rows: ReportRow[]
): string {
  const workbook = XLSX.utils.book_new();
  const definition = reportDefinition(context.options.reportId);

  if (context.options.includeCover) {
    const cover = XLSX.utils.aoa_to_sheet([
      ['CGT Desk Report Package'],
      ['Report', definition.name],
      ['Entity', file.entity.name],
      ['Entity Type', file.entity.entityType],
      ['Country', countryName(file.entity.country)],
      ['Tax / Financial Year', context.options.year],
      ['Period', `${context.range.start} to ${context.range.end}`],
      ['Reporting Currency', file.entity.currency],
      ['Detail Level', context.options.level === 'SUMMARY' ? 'Summary' : 'Transaction detail'],
      ['Transaction Scope', scopeLabel(context.options.scope)],
      ['Generated', new Date().toLocaleString()],
      [],
      ['Purpose'],
      [definition.purpose]
    ]);
    setColumnWidths(cover, [24, 70]);
    boldCells(cover, ['A1', 'A13']);
    XLSX.utils.book_append_sheet(workbook, cover, 'Cover');
  }

  if (context.options.includeParameters) {
    const parameters = XLSX.utils.aoa_to_sheet(reportPlanRows(file, context));
    setColumnWidths(parameters, [28, 70]);
    boldCells(parameters, ['A1']);
    XLSX.utils.book_append_sheet(workbook, parameters, 'Report Plan');
  }

  appendJsonSheet(workbook, 'Report', cleanRows(rows), true);

  if (context.options.includeTransactions) {
    appendJsonSheet(workbook, 'Transactions', maybeWithoutNotes(transactionExportRows(context.outputTransactions), context.options.includeNotes), true);
  }
  if (context.options.includeLots) {
    appendJsonSheet(workbook, 'Matched Lots', matchExportRows(context.periodMatches), true);
  }
  if (context.options.includeExceptions) {
    appendJsonSheet(workbook, 'Exceptions', exceptionRows(context), true);
  }
  if (context.options.includeSourceReferences) {
    appendJsonSheet(workbook, 'Source Index', maybeWithoutNotes(sourceIndexRows(context.outputTransactions), context.options.includeNotes), true);
  }

  return XLSX.write(workbook, { bookType: 'xlsx', type: 'base64', cellStyles: true });
}

/** Create print-ready HTML used by Electron to generate the PDF workpaper package. */
export function createReportHtml(file: AppFile, context: ReportContext, rows: ReportRow[]): string {
  const definition = reportDefinition(context.options.reportId);
  const sections: string[] = [];

  if (context.options.includeCover) {
    sections.push(`
      <section class="cover page-break">
        <div class="cover-mark">CG</div>
        <p class="eyebrow">CGT DESK REPORT PACKAGE</p>
        <h1>${escapeHtml(definition.name)}</h1>
        <h2>${escapeHtml(file.entity.name)}</h2>
        <div class="cover-grid">
          <div><span>Country</span><strong>${escapeHtml(countryName(file.entity.country))}</strong></div>
          <div><span>Entity type</span><strong>${escapeHtml(file.entity.entityType)}</strong></div>
          <div><span>Tax / financial year</span><strong>${escapeHtml(context.options.year)}</strong></div>
          <div><span>Reporting currency</span><strong>${escapeHtml(file.entity.currency)}</strong></div>
          <div><span>Period</span><strong>${escapeHtml(context.range.start)} to ${escapeHtml(context.range.end)}</strong></div>
          <div><span>Generated</span><strong>${escapeHtml(new Date().toLocaleString())}</strong></div>
        </div>
        <div class="purpose"><strong>Purpose</strong><p>${escapeHtml(definition.purpose)}</p></div>
      </section>
    `);
  }

  if (context.options.includeParameters) {
    sections.push(`
      <section class="page-break">
        <h1>Report Generation Plan</h1>
        ${htmlKeyValueTable(reportPlanRows(file, context).slice(1))}
      </section>
    `);
  }

  sections.push(`
    <section class="page-break">
      <div class="report-header">
        <div>
          <p class="eyebrow">${escapeHtml(countryName(file.entity.country))} · ${escapeHtml(context.options.year)}</p>
          <h1>${escapeHtml(definition.name)}</h1>
          <p>${escapeHtml(definition.description)}</p>
        </div>
        <div class="entity-box"><strong>${escapeHtml(file.entity.name)}</strong><span>${escapeHtml(file.entity.entityType)}</span></div>
      </div>
      ${htmlReportTable(rows, file.entity.currency)}
    </section>
  `);

  if (context.options.includeTransactions) {
    sections.push(`
      <section class="page-break">
        <h1>Supporting Transactions</h1>
        <p>${escapeHtml(scopeLabel(context.options.scope))}</p>
        ${htmlReportTable(maybeWithoutNotes(transactionExportRows(context.outputTransactions), context.options.includeNotes), file.entity.currency)}
      </section>
    `);
  }

  if (context.options.includeLots) {
    sections.push(`
      <section class="page-break">
        <h1>Matched Disposal Lots</h1>
        ${htmlReportTable(matchExportRows(context.periodMatches), file.entity.currency)}
      </section>
    `);
  }

  if (context.options.includeExceptions) {
    sections.push(`
      <section class="page-break">
        <h1>Review and Exceptions</h1>
        ${htmlReportTable(exceptionRows(context), file.entity.currency)}
      </section>
    `);
  }

  if (context.options.includeSourceReferences) {
    sections.push(`
      <section class="page-break">
        <h1>Source Reference Index</h1>
        ${htmlReportTable(maybeWithoutNotes(sourceIndexRows(context.outputTransactions), context.options.includeNotes), file.entity.currency)}
      </section>
    `);
  }

  const orientation = context.options.orientation === 'landscape' ? 'A4 landscape' : 'A4 portrait';
  return `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @page { size: ${orientation}; margin: 12mm; }
        * { box-sizing: border-box; }
        body { margin: 0; color: #172033; font-family: Arial, Helvetica, sans-serif; font-size: 10px; }
        h1 { margin: 0 0 8px; font-size: 22px; color: #111827; }
        h2 { margin: 4px 0 20px; font-size: 16px; color: #334155; }
        p { margin: 4px 0 12px; line-height: 1.45; }
        .page-break { break-before: page; }
        .page-break:first-child { break-before: auto; }
        .cover { min-height: 175mm; padding: 18mm 12mm; border: 2px solid #1d4ed8; }
        .cover-mark { width: 54px; height: 54px; border-radius: 12px; background: #1d4ed8; color: #fff; display: grid; place-items: center; font-size: 20px; font-weight: 800; }
        .eyebrow { margin-top: 18px; color: #1d4ed8; font-size: 9px; font-weight: 700; letter-spacing: 1.2px; }
        .cover-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; margin: 26px 0; }
        .cover-grid div { border-top: 1px solid #cbd5e1; padding-top: 8px; }
        .cover-grid span, .entity-box span { display: block; color: #64748b; font-size: 9px; margin-bottom: 3px; }
        .cover-grid strong, .entity-box strong { font-size: 11px; }
        .purpose { margin-top: 28px; padding: 14px; background: #eff6ff; border-left: 4px solid #1d4ed8; }
        .report-header { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; border-bottom: 2px solid #1d4ed8; padding-bottom: 10px; margin-bottom: 14px; }
        .entity-box { min-width: 180px; text-align: right; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th { background: #e8eef8; color: #172033; font-weight: 700; text-align: left; border: 1px solid #b9c5d6; padding: 6px; }
        td { border: 1px solid #d4dbe5; padding: 5px 6px; vertical-align: top; }
        td.number { text-align: right; font-variant-numeric: tabular-nums; }
        tr.subtotal td { background: #f8fafc; font-weight: 700; border-top: 1.5px solid #94a3b8; }
        tr.total td { background: #eaf2ff; font-weight: 800; border-top: 2px solid #1d4ed8; border-bottom: 2px solid #1d4ed8; }
        tr.heading td { background: #172033; color: #fff; font-weight: 800; }
        .kv td:first-child { width: 34%; font-weight: 700; background: #f8fafc; }
      </style>
    </head>
    <body>${sections.join('')}</body>
  </html>`;
}

/** Find a report catalog definition or fail fast for an unknown ID. */
export function reportDefinition(id: ReportId): ReportDefinition {
  const definition = reportCatalog.find((candidate) => candidate.id === id);
  if (!definition) throw new Error(`Unknown report: ${id}`);
  return definition;
}

/** Determine visible data columns after excluding internal row metadata fields. */
export function visibleReportColumns(rows: ReportRow[]): string[] {
  const row = rows[0];
  return row ? Object.keys(row).filter((key) => !key.startsWith('__')) : [];
}

/** Identify columns that should use currency formatting and amount drill-down behavior. */
export function isAmountColumn(column: string): boolean {
  return /amount|cost|value|gain|loss|proceeds|basis|fees|income|adjustment/i.test(column);
}

/** Convert a jurisdiction code into the user-facing country name. */
export function countryName(country: Country): string {
  if (country === 'US') return 'United States';
  if (country === 'UK') return 'United Kingdom';
  return 'Australia';
}

/** Convert the report transaction-scope enum into readable text. */
export function scopeLabel(scope: ReportScope): string {
  return scope === 'SOLD_RELATED'
    ? 'Only assets sold in the selected year and the transactions supporting those disposals'
    : 'All transactions occurring in the selected tax or financial year';
}

function taxSummaryRows(country: Country, context: ReportContext): ReportRow[] {
  if (context.options.level === 'DETAIL') return realizedRows(context);

  const gains = context.periodMatches.filter((match) => match.gainLoss > 0);
  const losses = context.periodMatches.filter((match) => match.gainLoss < 0);
  const grossProceeds = sumMatches(context.periodMatches, 'proceeds');
  const costBasis = sumMatches(context.periodMatches, 'costBasis');
  const realized = sumMatches(context.periodMatches, 'gainLoss');
  const income = investmentIncomeAmount(context.periodTransactions);
  const cost = context.holdings.reduce((total, holding) => total + holding.costBasis, 0);
  const market = context.holdings.reduce((total, holding) => total + holding.marketValue, 0);

  const common: ReportRow[] = [
    { Section: 'Capital disposals', Description: 'Gross disposal proceeds', Amount: grossProceeds, SourceCount: context.periodMatches.length },
    { Section: 'Capital disposals', Description: 'Matched cost basis', Amount: costBasis, SourceCount: context.periodMatches.length },
    { Section: 'Capital disposals', Description: 'Gross gains', Amount: sumMatches(gains, 'gainLoss'), SourceCount: gains.length },
    { Section: 'Capital disposals', Description: 'Capital losses', Amount: sumMatches(losses, 'gainLoss'), SourceCount: losses.length },
    { __rowType: 'total', Section: 'Capital disposals', Description: 'Net realized gain / (loss)', Amount: realized, SourceCount: context.periodMatches.length }
  ];

  if (country === 'US') {
    const shortTerm = context.periodMatches.filter((match) => match.holdingClass === 'ONE_YEAR_OR_LESS');
    const longTerm = context.periodMatches.filter((match) => match.holdingClass === 'MORE_THAN_ONE_YEAR');
    common.push(
      { Section: 'U.S. holding period', Description: 'One year or less, net', Amount: sumMatches(shortTerm, 'gainLoss'), SourceCount: shortTerm.length },
      { Section: 'U.S. holding period', Description: 'More than one year, net', Amount: sumMatches(longTerm, 'gainLoss'), SourceCount: longTerm.length }
    );
  } else if (country === 'AU') {
    const discountEligible = context.periodMatches.filter((match) => match.heldAtLeast12Months && match.gainLoss > 0);
    const other = context.periodMatches.filter((match) => !match.heldAtLeast12Months && match.gainLoss > 0);
    common.push(
      { Section: 'Australian CGT review', Description: 'Gains on assets held at least 12 months', Amount: sumMatches(discountEligible, 'gainLoss'), SourceCount: discountEligible.length },
      { Section: 'Australian CGT review', Description: 'Other current-year gains', Amount: sumMatches(other, 'gainLoss'), SourceCount: other.length }
    );
  } else {
    for (const method of ['UK_SAME_DAY', 'UK_30_DAY', 'UK_SECTION_104'] as const) {
      const matches = context.periodMatches.filter((match) => match.matchMethod === method);
      common.push({
        Section: 'UK matching review',
        Description: matchMethodLabel(method),
        Amount: sumMatches(matches, 'gainLoss'),
        SourceCount: matches.length
      });
    }
  }

  common.push(
    { Section: 'Investment income', Description: 'Dividends, rewards and other linked income', Amount: income, SourceCount: incomeTransactions(context.periodTransactions).length },
    { Section: 'Closing balances', Description: 'Closing historical cost balance', Amount: cost, SourceCount: context.holdings.length },
    { Section: 'Closing balances', Description: 'Closing market value', Amount: market, SourceCount: context.holdings.length },
    { __rowType: 'total', Section: 'Closing balances', Description: 'Unrealized gain / (loss)', Amount: market - cost, SourceCount: context.holdings.length },
    { Section: 'Review', Description: 'Critical and warning items', Amount: '', SourceCount: context.issues.length }
  );

  return common;
}

function portfolioRows(context: ReportContext): ReportRow[] {
  const rows = (['SHARES', 'CRYPTO', 'REAL_ESTATE', 'OTHER'] as AssetCategory[]).map((category) => {
    const holdings = context.holdings.filter((holding) => holding.category === category);
    const matches = context.periodMatches.filter((match) => match.category === category);
    return {
      Category: pretty(category),
      Transactions: context.periodTransactions.filter((transaction) => transaction.category === category).length,
      ClosingCost: holdings.reduce((total, holding) => total + holding.costBasis, 0),
      MarketValue: holdings.reduce((total, holding) => total + holding.marketValue, 0),
      RealizedGainLoss: sumMatches(matches, 'gainLoss'),
      UnrealizedGainLoss: holdings.reduce((total, holding) => total + holding.marketValue - holding.costBasis, 0)
    } satisfies ReportRow;
  });
  return [...rows, totalRow(rows, 'Category', 'TOTAL')];
}

function realizedRows(context: ReportContext): ReportRow[] {
  if (context.options.level === 'DETAIL') {
    return context.periodMatches.map((match) => ({
      Asset: match.assetCode,
      Category: pretty(match.category),
      Acquired: match.buyDate,
      Sold: match.sellDate,
      MatchMethod: matchMethodLabel(match.matchMethod),
      Quantity: match.quantity,
      Proceeds: match.proceeds,
      CostBasis: match.costBasis,
      GainLoss: match.gainLoss,
      DaysHeld: match.daysHeld,
      HoldingClassification: holdingLabel(match)
    }));
  }

  const codes = [...new Set(context.periodMatches.map((match) => match.assetCode))].sort();
  const rows = codes.map((assetCode) => {
    const matches = context.periodMatches.filter((match) => match.assetCode === assetCode);
    return {
      Asset: assetCode,
      DisposalLots: matches.length,
      QuantityDisposed: matches.reduce((total, match) => total + match.quantity, 0),
      Proceeds: sumMatches(matches, 'proceeds'),
      CostBasis: sumMatches(matches, 'costBasis'),
      GainLoss: sumMatches(matches, 'gainLoss')
    } satisfies ReportRow;
  });
  return [...rows, totalRow(rows, 'Asset', 'TOTAL', ['QuantityDisposed'])];
}

function holdingRows(country: Country, context: ReportContext): ReportRow[] {
  if (context.options.level === 'DETAIL') return realizedRows(context);

  if (country === 'UK') {
    const rows = (['UK_SAME_DAY', 'UK_30_DAY', 'UK_SECTION_104'] as const).map((method) => {
      const matches = context.periodMatches.filter((match) => match.matchMethod === method);
      return {
        MatchingMethod: matchMethodLabel(method),
        DisposalLots: matches.length,
        Proceeds: sumMatches(matches, 'proceeds'),
        CostBasis: sumMatches(matches, 'costBasis'),
        GainLoss: sumMatches(matches, 'gainLoss')
      } satisfies ReportRow;
    });
    return [...rows, totalRow(rows, 'MatchingMethod', 'TOTAL')];
  }

  const classifications = country === 'AU'
    ? [
        { label: 'Held less than 12 months', predicate: (match: LotMatch) => !match.heldAtLeast12Months },
        { label: 'Held at least 12 months', predicate: (match: LotMatch) => match.heldAtLeast12Months }
      ]
    : [
        { label: 'One year or less', predicate: (match: LotMatch) => match.holdingClass === 'ONE_YEAR_OR_LESS' },
        { label: 'More than one year', predicate: (match: LotMatch) => match.holdingClass === 'MORE_THAN_ONE_YEAR' }
      ];

  const rows = classifications.map((classification) => {
    const matches = context.periodMatches.filter(classification.predicate);
    return {
      HoldingPeriod: classification.label,
      DisposalLots: matches.length,
      Proceeds: sumMatches(matches, 'proceeds'),
      CostBasis: sumMatches(matches, 'costBasis'),
      GainLoss: sumMatches(matches, 'gainLoss')
    } satisfies ReportRow;
  });
  return [...rows, totalRow(rows, 'HoldingPeriod', 'TOTAL')];
}

function holdingsRows(context: ReportContext): ReportRow[] {
  const rows = context.holdings.map((holding) => ({
    Asset: holding.code,
    Category: pretty(holding.category),
    Location: holding.domestic ? 'Domestic' : 'International',
    Account: holding.account,
    Quantity: holding.quantity,
    CostBasis: holding.costBasis,
    MarketValue: holding.marketValue,
    UnrealizedGainLoss: holding.marketValue - holding.costBasis,
    ValuationDate: holding.valuationDate || 'Missing',
    ValuationSource: holding.valuationSource || 'Cost used as value'
  } satisfies ReportRow));
  return [...rows, totalRow(rows, 'Asset', 'TOTAL', ['Quantity'])];
}

function categoryRows(context: ReportContext): ReportRow[] {
  const rows: ReportRow[] = [];
  for (const category of ['SHARES', 'CRYPTO', 'REAL_ESTATE', 'OTHER'] as AssetCategory[]) {
    for (const domestic of [true, false]) {
      const holdings = context.holdings.filter(
        (holding) => holding.category === category && holding.domestic === domestic
      );
      const codes = new Set(holdings.map((holding) => holding.code));
      const matches = context.periodMatches.filter((match) => codes.has(match.assetCode));
      rows.push({
        Category: pretty(category),
        Location: domestic ? 'Domestic' : 'International',
        Assets: holdings.length,
        ClosingCost: holdings.reduce((total, holding) => total + holding.costBasis, 0),
        MarketValue: holdings.reduce((total, holding) => total + holding.marketValue, 0),
        RealizedGainLoss: sumMatches(matches, 'gainLoss'),
        UnrealizedGainLoss: holdings.reduce((total, holding) => total + holding.marketValue - holding.costBasis, 0)
      });
    }
  }
  return [...rows, totalRow(rows, 'Category', 'TOTAL')];
}

function foreignRows(context: ReportContext): ReportRow[] {
  const foreignTransactions = context.outputTransactions.filter((transaction) => !transaction.domestic);
  if (context.options.level === 'DETAIL') return transactionExportRows(foreignTransactions);

  const codes = [...new Set(foreignTransactions.map((transaction) => transaction.shareCode))].sort();
  const rows = codes.map((code) => {
    const holding = context.holdings.find((candidate) => candidate.code === code);
    const matches = context.periodMatches.filter((match) => match.assetCode === code);
    return {
      Asset: code,
      Category: pretty(foreignTransactions.find((transaction) => transaction.shareCode === code)?.category ?? 'OTHER'),
      Transactions: foreignTransactions.filter((transaction) => transaction.shareCode === code).length,
      ClosingCost: holding?.costBasis ?? 0,
      MarketValue: holding?.marketValue ?? 0,
      RealizedGainLoss: sumMatches(matches, 'gainLoss'),
      UnrealizedGainLoss: holding ? holding.marketValue - holding.costBasis : 0
    } satisfies ReportRow;
  });
  return [...rows, totalRow(rows, 'Asset', 'TOTAL')];
}

function cryptoRows(context: ReportContext): ReportRow[] {
  const crypto = context.outputTransactions.filter((transaction) => transaction.category === 'CRYPTO');
  if (context.options.level === 'DETAIL') {
    return crypto.map((transaction) => ({
      Date: transaction.date,
      Action: pretty(transaction.action),
      Asset: transaction.shareCode,
      ReceivedAsset: transaction.relatedAssetCode ?? '',
      Quantity: transaction.quantity,
      ReceivedQuantity: transaction.relatedQuantity ?? 0,
      FairMarketValue: transaction.fairMarketValue ?? transaction.quantity * transaction.price,
      Fees: transaction.fees,
      Wallet: transaction.wallet ?? '',
      Exchange: transaction.exchange ?? '',
      Reference: transaction.transactionReference ?? '',
      Source: transaction.source ?? 'Manual',
      SourceRow: transaction.sourceRow ?? 0
    }));
  }

  const actions = ['SWAP', 'REWARD', 'STAKING', 'MINING', 'AIRDROP', 'FORK', 'FEE'] as const;
  const rows = actions.map((action) => {
    const transactions = crypto.filter((transaction) => transaction.action === action);
    return {
      EventType: pretty(action),
      Events: transactions.length,
      FairMarketValue: transactions.reduce(
        (total, transaction) => total + (transaction.fairMarketValue ?? transaction.quantity * transaction.price),
        0
      ),
      Fees: transactions.reduce((total, transaction) => total + transaction.fees, 0)
    } satisfies ReportRow;
  });
  return [...rows, totalRow(rows, 'EventType', 'TOTAL')];
}

function incomeRows(context: ReportContext): ReportRow[] {
  const transactions = incomeTransactions(context.periodTransactions);
  if (context.options.level === 'DETAIL') {
    return transactions.map((transaction) => ({
      Date: transaction.date,
      IncomeType: pretty(transaction.action),
      Asset: transaction.shareCode,
      Quantity: transaction.quantity,
      Amount: incomeTransactionAmount(transaction),
      Currency: transaction.currency,
      Account: transaction.exchange || transaction.wallet || '',
      Reference: transaction.transactionReference || '',
      Source: transaction.source || 'Manual',
      SourceRow: transaction.sourceRow ?? 0
    }));
  }

  const actionTypes = [...new Set(transactions.map((transaction) => transaction.action))].sort();
  const rows = actionTypes.map((action) => {
    const filtered = transactions.filter((transaction) => transaction.action === action);
    return {
      IncomeType: pretty(action),
      Transactions: filtered.length,
      Amount: filtered.reduce((total, transaction) => total + incomeTransactionAmount(transaction), 0)
    } satisfies ReportRow;
  });
  return [...rows, totalRow(rows, 'IncomeType', 'TOTAL')];
}

function valuationRows(file: AppFile, context: ReportContext): ReportRow[] {
  const rangeValuations = context.valuations.filter((valuation) => valuation.date <= context.range.end);
  if (context.options.level === 'DETAIL') {
    return rangeValuations.map((valuation) => ({
      Date: valuation.date,
      Asset: valuation.shareCode,
      Category: pretty(valuation.category),
      UnitPrice: valuation.price,
      TotalValue: valuation.totalValue ?? 0,
      Currency: valuation.currency,
      Account: file.accounts.find((account) => account.id === valuation.accountId)?.name ?? '',
      Statement: file.statements.find((statement) => statement.id === valuation.statementId)?.reference ?? '',
      Source: valuation.source,
      Notes: valuation.notes ?? ''
    }));
  }

  return context.holdings.map((holding) => ({
    Asset: holding.code,
    Quantity: holding.quantity,
    CostBasis: holding.costBasis,
    ValuationDate: holding.valuationDate || 'Missing',
    ValuationSource: holding.valuationSource || 'Cost used as value',
    MarketValue: holding.marketValue,
    UnrealizedGainLoss: holding.marketValue - holding.costBasis
  }));
}


function assetLocationRows(file: AppFile, context: ReportContext): ReportRow[] {
  const positions = calculateAssetLocations(context.calculationTransactions, file.accounts ?? [], context.range.end);
  const statements = file.statements ?? [];
  const reconciliations = file.reconciliations ?? [];
  const valuationByCode = new Map(context.holdings.map((holding) => [holding.code, holding]));
  const rows: ReportRow[] = positions.map((position) => {
    const account = (file.accounts ?? []).find((candidate) => candidate.id === position.accountId);
    const latestStatement = statements
      .filter((statement) => statement.accountId === position.accountId && statement.statementDate <= context.range.end)
      .sort((left, right) => right.statementDate.localeCompare(left.statementDate))[0];
    const reconciliation = reconciliations
      .filter((row) => row.accountId === position.accountId && row.shareCode === position.code && (!latestStatement || row.statementId === latestStatement.id))
      .sort((left, right) => right.date.localeCompare(left.date))[0];
    const holding = valuationByCode.get(position.code);
    const value = holding && holding.quantity ? holding.marketValue * (position.quantity / holding.quantity) : 0;
    return {
      Account: position.accountName,
      Institution: account?.institution ?? '',
      AccountType: account ? pretty(account.type) : 'Imported / Unlinked',
      Asset: position.code,
      Category: pretty(position.category),
      Quantity: position.quantity,
      EstimatedMarketValue: value,
      LatestStatement: latestStatement?.statementDate ?? 'No statement',
      StatementReference: latestStatement?.reference ?? '',
      ReconciliationStatus: reconciliation ? (reconciliation.resolved ? 'Reconciled' : 'Difference') : 'Not reconciled',
      LastActivity: position.lastTransactionDate
    };
  });
  const totalValue = rows.reduce((total, row) => total + Number(row.EstimatedMarketValue || 0), 0);
  rows.push({ __rowType: 'total', Account: 'TOTAL', Institution: '', AccountType: '', Asset: '', Category: '', Quantity: '', EstimatedMarketValue: totalValue, LatestStatement: '', StatementReference: '', ReconciliationStatus: '', LastActivity: '' });
  return rows;
}

function reconciliationRows(file: AppFile, context: ReportContext): ReportRow[] {
  const rows = file.reconciliations
    .filter((reconciliation) => reconciliation.date <= context.range.end)
    .map((reconciliation) => ({
      Date: reconciliation.date,
      Account: reconciliation.account,
      Statement: file.statements.find((statement) => statement.id === reconciliation.statementId)?.reference ?? '',
      Asset: reconciliation.shareCode,
      CalculatedQuantity: reconciliation.calculatedQuantity,
      StatementQuantity: reconciliation.statementQuantity,
      QuantityDifference: reconciliation.statementQuantity - reconciliation.calculatedQuantity,
      CalculatedValue: reconciliation.calculatedValue,
      StatementValue: reconciliation.statementValue,
      ValueDifference: reconciliation.statementValue - reconciliation.calculatedValue,
      Status: reconciliation.resolved ? 'Reconciled' : 'Difference',
      Explanation: reconciliation.explanation
    } satisfies ReportRow));
  return rows;
}

function exceptionRows(context: ReportContext): ReportRow[] {
  return context.issues.map((issue) => ({
    Severity: issue.severity,
    Date: issue.date,
    Asset: issue.code,
    Issue: issue.message,
    Source: issue.source
  }));
}

function auditRows(context: ReportContext): ReportRow[] {
  return transactionExportRows(context.outputTransactions);
}

function comparisonRows(file: AppFile, options: ReportOptions): ReportRow[] {
  const years = availableYears(file.transactions, file.entity);
  return years.map((year) => {
    const yearOptions: ReportOptions = { ...options, year, reportId: 'portfolio' };
    const context = buildReportContext(file, yearOptions);
    const cost = context.holdings.reduce((total, holding) => total + holding.costBasis, 0);
    const market = context.holdings.reduce((total, holding) => total + holding.marketValue, 0);
    return {
      FinancialYear: year,
      Transactions: context.periodTransactions.length,
      DisposalLots: context.periodMatches.length,
      ClosingCost: cost,
      MarketValue: market,
      RealizedGainLoss: sumMatches(context.periodMatches, 'gainLoss'),
      UnrealizedGainLoss: market - cost,
      ReviewIssues: context.issues.length
    } satisfies ReportRow;
  });
}

function applyPresentation(rows: ReportRow[], options: ReportOptions): ReportRow[] {
  let result = options.includeZeroRows ? rows : rows.filter((row) => {
    if (row.__rowType === 'total' || row.__rowType === 'subtotal' || row.__rowType === 'heading') return true;
    const numericValues = Object.entries(row)
      .filter(([key, value]) => !key.startsWith('__') && typeof value === 'number')
      .map(([, value]) => value as number);
    return numericValues.length === 0 || numericValues.some((value) => Math.abs(value) > 0.00000001);
  });

  const groupKey = groupByColumn(options.groupBy);
  if (groupKey && result.some((row) => groupKey in row)) {
    result = [...result].sort((left, right) => String(left[groupKey] ?? '').localeCompare(String(right[groupKey] ?? '')));
  }
  if (!options.includeNotes) {
    result = result.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'Notes')) as ReportRow);
  }
  return result;
}

function totalRow(rows: ReportRow[], labelColumn: string, label: string, excludeColumns: string[] = []): ReportRow {
  const total: ReportRow = { __rowType: 'total', [labelColumn]: label };
  const columns = new Set(rows.flatMap((row) => Object.keys(row)));
  for (const column of columns) {
    if (column.startsWith('__') || column === labelColumn || excludeColumns.includes(column)) continue;
    const values = rows.map((row) => row[column]).filter((value): value is number => typeof value === 'number');
    if (values.length > 0) total[column] = values.reduce((sum, value) => sum + value, 0);
  }
  return total;
}

function groupByColumn(groupBy: GroupBy): string {
  switch (groupBy) {
    case 'CATEGORY': return 'Category';
    case 'ASSET': return 'Asset';
    case 'ACTION': return 'Action';
    case 'ACCOUNT': return 'Account';
    case 'LOCATION': return 'Location';
    default: return '';
  }
}

function reportPlanRows(file: AppFile, context: ReportContext): (string | number)[][] {
  const definition = reportDefinition(context.options.reportId);
  return [
    ['Report Generation Plan', ''],
    ['Report', definition.name],
    ['Purpose', definition.purpose],
    ['Entity', file.entity.name],
    ['Country', countryName(file.entity.country)],
    ['Tax / Financial Year', context.options.year],
    ['Period', `${context.range.start} to ${context.range.end}`],
    ['Detail Level', context.options.level === 'SUMMARY' ? 'Summary' : 'Transaction detail'],
    ['Transaction Scope', scopeLabel(context.options.scope)],
    ['Asset Categories', context.options.categories.map(pretty).join(', ')],
    ['Location Filter', pretty(context.options.location)],
    ['Account Filter', context.options.account || 'All accounts'],
    ['Asset Code Filter', context.options.assetCode || 'All asset codes'],
    ['Grouping', pretty(context.options.groupBy)],
    ['Include Cover Page', yesNo(context.options.includeCover)],
    ['Include Transactions', yesNo(context.options.includeTransactions)],
    ['Include Matched Lots', yesNo(context.options.includeLots)],
    ['Include Exceptions', yesNo(context.options.includeExceptions)],
    ['Include Source References', yesNo(context.options.includeSourceReferences)],
    ['Page Orientation', pretty(context.options.orientation)],
    ['Current-Year Transactions', context.periodTransactions.length],
    ['Disposal Matches', context.periodMatches.length],
    ['Closing Holdings', context.holdings.length],
    ['Review Issues', context.issues.length]
  ];
}

function transactionExportRows(transactions: Transaction[]): ReportRow[] {
  return transactions.map((transaction) => ({
    Date: transaction.date,
    SettlementDate: transaction.settlementDate ?? '',
    Action: pretty(transaction.action),
    Category: pretty(transaction.category),
    Asset: transaction.shareCode,
    RelatedAsset: transaction.relatedAssetCode ?? '',
    Description: transaction.description,
    Quantity: transaction.quantity,
    RelatedQuantity: transaction.relatedQuantity ?? 0,
    Price: transaction.price,
    FairMarketValue: transaction.fairMarketValue ?? 0,
    Fees: transaction.fees,
    Currency: transaction.currency,
    Location: transaction.domestic ? 'Domestic' : 'International',
    Account: transaction.exchange || transaction.wallet || '',
    Reference: transaction.transactionReference ?? '',
    Source: transaction.source ?? 'Manual',
    SourceRow: transaction.sourceRow ?? 0,
    Notes: transaction.notes ?? ''
  }));
}

function matchExportRows(matches: LotMatch[]): ReportRow[] {
  return matches.map((match) => ({
    Asset: match.assetCode,
    Category: pretty(match.category),
    Acquired: match.buyDate,
    Sold: match.sellDate,
    MatchMethod: matchMethodLabel(match.matchMethod),
    Quantity: match.quantity,
    Proceeds: match.proceeds,
    CostBasis: match.costBasis,
    GainLoss: match.gainLoss,
    DaysHeld: match.daysHeld,
    HoldingClassification: holdingLabel(match),
    AcquisitionTransactionId: match.acquisitionTransactionId ?? '',
    DisposalTransactionId: match.disposalTransactionId ?? ''
  }));
}

function sourceIndexRows(transactions: Transaction[]): ReportRow[] {
  return transactions.map((transaction) => ({
    TransactionId: transaction.id,
    Date: transaction.date,
    Asset: transaction.shareCode,
    Action: pretty(transaction.action),
    SourceFile: transaction.source ?? 'Manual entry',
    SourceRow: transaction.sourceRow ?? 0,
    Reference: transaction.transactionReference ?? '',
    Account: transaction.exchange || transaction.wallet || '',
    Notes: transaction.notes ?? ''
  }));
}

function maybeWithoutNotes(rows: ReportRow[], includeNotes: boolean): ReportRow[] {
  if (includeNotes) return rows;
  return rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'Notes')) as ReportRow);
}

function cleanRows(rows: ReportRow[]): ReportRow[] {
  return rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith('__'))) as ReportRow);
}

function appendJsonSheet(workbook: XLSX.WorkBook, name: string, rows: ReportRow[], format: boolean): void {
  const safeRows = cleanRows(rows);
  const worksheet = safeRows.length > 0 ? XLSX.utils.json_to_sheet(safeRows) : XLSX.utils.aoa_to_sheet([['No data']]);
  if (format && safeRows.length > 0) {
    const columns = Object.keys(safeRows[0]);
    worksheet['!autofilter'] = { ref: worksheet['!ref'] ?? `A1:${columnName(columns.length)}1` };
    setColumnWidths(
      worksheet,
      columns.map((column) => Math.min(45, Math.max(12, column.length + 3)))
    );
    for (let index = 0; index < columns.length; index += 1) {
      boldCells(worksheet, [`${columnName(index + 1)}1`]);
    }
    rows.forEach((row, rowIndex) => {
      if (row.__rowType !== 'total' && row.__rowType !== 'subtotal' && row.__rowType !== 'heading') return;
      const references = columns.map((_, columnIndex) => `${columnName(columnIndex + 1)}${rowIndex + 2}`);
      boldCells(worksheet, references);
    });
  }
  XLSX.utils.book_append_sheet(workbook, worksheet, uniqueSheetName(workbook, name));
}

function htmlReportTable(rows: ReportRow[], currency: string): string {
  if (rows.length === 0) return '<p><strong>No data is available for the selected report options.</strong></p>';
  const columns = visibleReportColumns(rows);
  const header = columns.map((column) => `<th>${escapeHtml(pretty(column))}</th>`).join('');
  const body = rows.map((row) => {
    const rowClass = row.__rowType ?? 'detail';
    const cells = columns.map((column) => {
      const value = row[column];
      const numeric = typeof value === 'number';
      const display = numeric && isAmountColumn(column)
        ? formatMoney(value, currency)
        : numeric
          ? formatNumber(value)
          : String(value ?? '');
      return `<td class="${numeric ? 'number' : ''}">${escapeHtml(display)}</td>`;
    }).join('');
    return `<tr class="${rowClass}">${cells}</tr>`;
  }).join('');
  return `<table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`;
}

function htmlKeyValueTable(rows: (string | number)[][]): string {
  return `<table class="kv"><tbody>${rows.map((row) => `<tr><td>${escapeHtml(String(row[0] ?? ''))}</td><td>${escapeHtml(String(row[1] ?? ''))}</td></tr>`).join('')}</tbody></table>`;
}

function setColumnWidths(worksheet: XLSX.WorkSheet, widths: number[]): void {
  worksheet['!cols'] = widths.map((width) => ({ wch: width }));
}

function boldCells(worksheet: XLSX.WorkSheet, references: string[]): void {
  for (const reference of references) {
    if (!worksheet[reference]) continue;
    worksheet[reference].s = {
      ...(worksheet[reference].s ?? {}),
      font: { ...(worksheet[reference].s?.font ?? {}), bold: true }
    };
  }
}

function uniqueSheetName(workbook: XLSX.WorkBook, requested: string): string {
  const base = requested.replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Sheet';
  if (!workbook.SheetNames.includes(base)) return base;
  let index = 2;
  while (workbook.SheetNames.includes(`${base.slice(0, 27)} ${index}`)) index += 1;
  return `${base.slice(0, 27)} ${index}`;
}

function columnName(index: number): string {
  let name = '';
  let value = index;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function incomeTransactions(transactions: Transaction[]): Transaction[] {
  return transactions.filter((transaction) =>
    ['DIVIDEND', 'INCOME', 'REWARD', 'STAKING', 'MINING', 'AIRDROP', 'FORK'].includes(transaction.action)
  );
}

function investmentIncomeAmount(transactions: Transaction[]): number {
  return incomeTransactions(transactions).reduce(
    (total, transaction) => total + incomeTransactionAmount(transaction),
    0
  );
}

function incomeTransactionAmount(transaction: Transaction): number {
  return transaction.fairMarketValue ?? transaction.quantity * transaction.price;
}

function holdingLabel(match: LotMatch): string {
  if (match.holdingClass === 'NOT_APPLICABLE') return 'Not used for UK tax matching';
  return match.holdingClass === 'MORE_THAN_ONE_YEAR' ? 'More than one year' : 'One year or less';
}

function matchMethodLabel(method: LotMatch['matchMethod']): string {
  switch (method) {
    case 'UK_SAME_DAY': return 'UK same-day matching';
    case 'UK_30_DAY': return 'UK following 30-day matching';
    case 'UK_SECTION_104': return 'UK Section 104 pool';
    default: return 'FIFO';
  }
}

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function pretty(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function yesNo(value: boolean): string {
  return value ? 'Yes' : 'No';
}

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 8 }).format(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
