/**
 * Shared persisted-data and calculation types for CGT Desk.
 *
 * Keep this file dependency-free.  These interfaces are the contract between
 * the React UI, calculation engine, report builder, and .cgtdesk file format.
 */

export type Country = 'US' | 'UK' | 'AU';
export type AssetCategory = 'SHARES' | 'CRYPTO' | 'REAL_ESTATE' | 'OTHER';
/** Investment identity can exist before its first transaction. */
export interface InvestmentAsset {code:string;name:string;category:AssetCategory}
export type Action =
  | 'BUY'
  | 'SELL'
  | 'TRANSFER'
  | 'SWAP'
  | 'REWARD'
  | 'STAKING'
  | 'MINING'
  | 'AIRDROP'
  | 'FORK'
  | 'INCOME'
  | 'FEE'
  | 'ADJUSTMENT'
  | 'OPENING_BALANCE'
  | 'DIVIDEND'
  | 'RETURN_OF_CAPITAL'
  | 'SPLIT';

export type AccountType = 'BROKERAGE' | 'CRYPTO_EXCHANGE' | 'WALLET' | 'PROPERTY' | 'CUSTODIAN' | 'BANK' | 'OTHER';

/** Core entity settings persisted inside every .cgtdesk file. */
export interface EntityProfile {
  name: string;
  country: Country;
  entityType: string;
  currency: string;
  taxYearLabel: string;
  taxYearStart: string;
  taxYearEnd: string;
  /** Month number (1-12) used to group transactions into financial years. */
  financialYearEndMonth: number;
}

/** One brokerage, exchange, wallet, property, custodian, bank, or other asset location. */
export interface AssetAccount {
  id: string;
  name: string;
  type: AccountType;
  institution: string;
  accountNumberMasked?: string;
  country: string;
  currency: string;
  active: boolean;
  notes?: string;
}

/** Statement metadata used to support holdings, valuations, and reconciliations. */
export interface StatementRecord {
  id: string;
  accountId: string;
  statementDate: string;
  periodStart?: string;
  periodEnd?: string;
  reference: string;
  documentRefId?: string;
  notes?: string;
}

/** Canonical transaction model shared by manual entry and normalized spreadsheet imports. */
export interface Transaction {
  id: string;
  date: string;
  settlementDate?: string;
  action: Action;
  category: AssetCategory;
  shareCode: string;
  description: string;
  quantity: number;
  price: number;
  fees: number;
  currency: string;
  domestic: boolean;
  relatedAssetCode?: string;
  relatedQuantity?: number;
  fairMarketValue?: number;
  wallet?: string;
  exchange?: string;
  accountId?: string;
  toAccountId?: string;
  statementId?: string;
  statementReference?: string;
  transactionReference?: string;
  source?: string;
  sourceRow?: number;
  notes?: string;
  attachmentRefs?: string[];
}

/** Historical asset valuation used for year-end market value and unrealized gain reporting. */
export interface Valuation {
  id: string;
  date: string;
  shareCode: string;
  category: AssetCategory;
  price: number;
  totalValue?: number;
  currency: string;
  source: string;
  accountId?: string;
  statementId?: string;
  notes?: string;
}

/** Lightweight reference to a supporting document selected from the local computer. */
export interface DocumentRef {
  id: string;
  name: string;
  path: string;
  date: string;
  relatedCode?: string;
  notes?: string;
}

/** Statement-to-ledger comparison for quantity and market value. */
export interface Reconciliation {
  id: string;
  date: string;
  account: string;
  accountId?: string;
  statementId?: string;
  shareCode: string;
  calculatedQuantity: number;
  statementQuantity: number;
  calculatedValue: number;
  statementValue: number;
  explanation: string;
  resolved: boolean;
}

export type HoldingClass = 'ONE_YEAR_OR_LESS' | 'MORE_THAN_ONE_YEAR' | 'NOT_APPLICABLE';
export type MatchMethod = 'FIFO' | 'UK_SAME_DAY' | 'UK_30_DAY' | 'UK_SECTION_104';

/** One acquisition-basis portion matched to a disposal for realized gain/loss calculation. */
export interface LotMatch {
  assetCode: string;
  category: AssetCategory;
  buyDate: string;
  sellDate: string;
  quantity: number;
  proceeds: number;
  costBasis: number;
  gainLoss: number;
  daysHeld: number;
  holdingClass: HoldingClass;
  heldAtLeast12Months: boolean;
  matchMethod: MatchMethod;
  sourceAction?: Action;
  relatedAssetCode?: string;
  acquisitionTransactionId?: string;
  disposalTransactionId?: string;
}

/** Root persisted file model. Version 6 adds configurable FY ending month metadata. */
export interface AppFile {
  documentKind?:import('../lib/workpaperFile').DocumentKind;
  attachments?:import('../lib/workpaperFile').Attachment[];
  /** Optional for compatibility with older entity files. */
  financialWorkpapers?: import('../lib/financial').Workpaper[];
  investmentAssets?:InvestmentAsset[];
  version: 6;
  entity: EntityProfile;
  transactions: Transaction[];
  valuations: Valuation[];
  accounts: AssetAccount[];
  statements: StatementRecord[];
  documents: DocumentRef[];
  reconciliations: Reconciliation[];
  createdAt: string;
  updatedAt: string;
}
