/**
 * CGT Desk main React application.
 *
 * This file contains the desktop UI workflows for file creation, Preferences,
 * transactions, imports, year-end valuations, accounts/statements,
 * reconciliation, reports, and document references.  Business calculations
 * live in src/lib so UI code does not become the source of tax logic.
 */

import Financial, {type FinancePage} from './Financial';
import {newWorkpaper, type Workpaper} from './lib/financial';
import {createDocument,documentLabels,documentName,filename,attach,validateDocument,type DocumentKind,type Attachment} from './lib/workpaperFile';
import { useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import * as XLSX from 'xlsx';
import type {
  AppFile,
  AssetAccount,
  AssetCategory,
  Country,
  DocumentRef,
  EntityProfile,
  LotMatch,
  Reconciliation,
  StatementRecord,
  Transaction,
  Valuation,
  InvestmentAsset
} from './types';
import {
  defaultFinancialYearEndMonth,
  defaultTaxYear,
  entityTypes,
  entityWithFinancialYearEndMonth,
  methodLabel,
  monthName,
  monthOptions
} from './lib/rules';
import { validateTransaction } from './lib/validation';
import {
  appReadiness,
  availableYears,
  buildIssues,
  calculateHoldings,
  calculateMatchesSafe,
  calculateAssetLocations,
  taxYearRange,
  type CalculationIssue,
  type Holding
} from './lib/portfolio';
import {
  buildReportContext,
  buildReportRows,
  countryName,
  createReportHtml,
  createReportWorkbookBase64,
  defaultReportOptions,
  isAmountColumn,
  reportCatalog,
  reportDefinition,
  reportReadiness,
  scopeLabel,
  visibleReportColumns,
  type ReportContext,
  type ReportId,
  type ReportOptions,
  type ReportRow,
  type RowType
} from './lib/reporting';

type Tab = FinancePage | 'savedReports' | 'dashboard' | 'assets' | 'transactions' | 'import' | 'yearEndValues' | 'valuations' | 'accounts' | 'reconcile' | 'reports' | 'documents' | 'preferences';
type ImportRow = Record<string, string | number | boolean | Date | null | undefined>;
type FieldKey =
  | 'date'
  | 'settlementDate'
  | 'action'
  | 'category'
  | 'shareCode'
  | 'description'
  | 'quantity'
  | 'price'
  | 'fees'
  | 'currency'
  | 'domestic'
  | 'relatedAssetCode'
  | 'relatedQuantity'
  | 'fairMarketValue'
  | 'wallet'
  | 'exchange'
  | 'accountName'
  | 'toAccountName'
  | 'statementReference'
  | 'transactionReference'
  | 'notes';
type ImportMap = Record<FieldKey, string>;
type MessageTone = 'info' | 'success' | 'warning' | 'error';

type Trace = {
  title: string;
  formula: string;
  rows: Record<string, unknown>[];
};

type AppMessage = {
  text: string;
  tone: MessageTone;
};

/**
 * User-selectable columns in the Transactions register.
 *
 * This is a UI-only preference. It does not change or remove transaction data.
 * The compact seven-column default keeps the register readable while users can
 * temporarily expose audit/source fields when they need them.
 */
type TransactionColumnKey =
  | 'date'
  | 'action'
  | 'category'
  | 'shareCode'
  | 'description'
  | 'quantity'
  | 'price'
  | 'fees'
  | 'currency'
  | 'domestic'
  | 'location'
  | 'received'
  | 'statement'
  | 'reference'
  | 'source'
  | 'notes';

const defaultTransactionColumns: TransactionColumnKey[] = [
  'date',
  'action',
  'category',
  'shareCode',
  'quantity',
  'price',
  'fees',
  'location',
  'statement'
];

const transactionColumnOptions: { key: TransactionColumnKey; label: string; detail: string }[] = [
  { key: 'date', label: 'Date', detail: 'Transaction date' },
  { key: 'action', label: 'Action', detail: 'Buy, Sell, Swap, Reward, etc.' },
  { key: 'category', label: 'Category', detail: 'Shares, Crypto, Real Estate, Other' },
  { key: 'shareCode', label: 'Asset Code', detail: 'Mandatory Share / Asset Code' },
  { key: 'description', label: 'Description', detail: 'Company, token, property, or note' },
  { key: 'quantity', label: 'Quantity', detail: 'Units in the transaction' },
  { key: 'price', label: 'Price', detail: 'Price per unit or event fair market value' },
  { key: 'fees', label: 'Fees', detail: 'Commission, gas, and transaction fees' },
  { key: 'currency', label: 'Currency', detail: 'Transaction currency' },
  { key: 'domestic', label: 'Domestic / International', detail: 'Asset location classification' },
  { key: 'location', label: 'Account / Location', detail: 'Broker, exchange, wallet, or property account' },
  { key: 'received', label: 'Received Asset', detail: 'Asset and quantity received in swaps' },
  { key: 'statement', label: 'Statement', detail: 'Linked statement reference' },
  { key: 'reference', label: 'Transaction Reference', detail: 'Trade, transaction, or external reference' },
  { key: 'source', label: 'Import Source', detail: 'Original Excel/CSV file and source row' },
  { key: 'notes', label: 'Notes', detail: 'Transaction notes' }
];

const actions: Transaction['action'][] = [
  'BUY',
  'SELL',
  'OPENING_BALANCE',
  'TRANSFER',
  'SWAP',
  'REWARD',
  'STAKING',
  'MINING',
  'AIRDROP',
  'FORK',
  'INCOME',
  'DIVIDEND',
  'RETURN_OF_CAPITAL',
  'FEE',
  'ADJUSTMENT',
  'SPLIT'
];

const categories: AssetCategory[] = ['SHARES', 'CRYPTO', 'REAL_ESTATE', 'OTHER'];

const blankMap: ImportMap = {
  date: '',
  settlementDate: '',
  action: '',
  category: '',
  shareCode: '',
  description: '',
  quantity: '',
  price: '',
  fees: '',
  currency: '',
  domestic: '',
  relatedAssetCode: '',
  relatedQuantity: '',
  fairMarketValue: '',
  wallet: '',
  exchange: '',
  accountName: '',
  toAccountName: '',
  statementReference: '',
  transactionReference: '',
  notes: ''
};

const importLabels: Record<FieldKey, string> = {
  date: 'Transaction Date *',
  settlementDate: 'Settlement Date',
  action: 'Action *',
  category: 'Asset Category',
  shareCode: 'Share / Asset Code *',
  description: 'Description',
  quantity: 'Quantity *',
  price: 'Price per Unit / Cost',
  fees: 'Fees / Commission / Gas',
  currency: 'Currency',
  domestic: 'Domestic or International',
  relatedAssetCode: 'Received Asset Code / Related Code',
  relatedQuantity: 'Received Quantity / Split Ratio',
  fairMarketValue: 'Fair Market Value / Taxable Value',
  wallet: 'Wallet (legacy / optional)',
  exchange: 'Broker / Exchange (legacy / optional)',
  accountName: 'Asset Account / Custodian',
  toAccountName: 'Destination Account (Transfers)',
  statementReference: 'Statement Reference',
  transactionReference: 'Transaction ID / Reference',
  notes: 'Notes'
};

const importAliases: Record<FieldKey, string[]> = {
  date: ['date', 'trade date', 'transaction date', 'timestamp'],
  settlementDate: ['settlement date', 'settled date'],
  action: ['action', 'type', 'transaction type', 'activity', 'side'],
  category: ['category', 'asset category', 'asset type'],
  shareCode: ['share code', 'asset code', 'symbol', 'ticker', 'security code', 'coin', 'token'],
  description: ['description', 'name', 'asset name', 'security name'],
  quantity: ['quantity', 'units', 'shares', 'amount', 'asset amount'],
  price: ['price', 'unit price', 'trade price', 'cost per unit'],
  fees: ['fees', 'fee', 'commission', 'brokerage', 'gas', 'network fee'],
  currency: ['currency', 'ccy', 'fiat currency'],
  domestic: ['domestic', 'international', 'country type', 'location'],
  relatedAssetCode: ['received asset', 'to asset', 'received coin', 'to symbol', 'counter asset'],
  relatedQuantity: ['received quantity', 'to quantity', 'amount received', 'split ratio'],
  fairMarketValue: ['fair market value', 'fmv', 'taxable value', 'fiat value', 'total value'],
  wallet: ['wallet', 'wallet name'],
  exchange: ['exchange', 'broker', 'platform'],
  accountName: ['account', 'account name', 'custodian', 'portfolio account', 'investment account'],
  toAccountName: ['to account', 'destination account', 'receiving account'],
  statementReference: ['statement', 'statement reference', 'statement id', 'statement number'],
  transactionReference: ['transaction id', 'txid', 'reference', 'order id', 'hash'],
  notes: ['notes', 'memo', 'comment']
};

const navigationGroups: { title: string; tabs: { id: Tab; label: string; short: string }[] }[] = [
  {
    title: 'Workspace',
    tabs: [
      { id: 'dashboard', label: 'Dashboard', short: 'DB' },
      { id: 'assets', label: 'Asset Ledger', short: 'AL' },
      { id: 'transactions', label: 'Transactions', short: 'TX' },
      { id: 'import', label: 'Excel / CSV Import', short: 'IM' },
      { id: 'accounts', label: 'Accounts & Statements', short: 'AS' }
    ]
  },
  {
    title: 'Financial calculators',
    tabs: [
      {id:'loans',label:'Loan Schedules',short:'LN'},
      {id:'leases',label:'Lease Schedules',short:'LS'},
      {id:'fixedAssets',label:'Fixed Asset Register',short:'FA'},
      {id:'financialReports',label:'Financial Reports',short:'FR'},
      {id:'financial',label:'Other Calculators',short:'FW'}
    ]
  },
  {
    title: 'Tax and Reporting',
    tabs: [{ id: 'reports', label: 'Report Center', short: 'RP' }]
  },
  {
    title: 'Administration',
    tabs: [{ id: 'preferences', label: 'Preferences', short: 'PF' }]
  }
];

const emptyTransaction = (currency = 'USD'): Transaction => ({
  id: crypto.randomUUID(),
  date: new Date().toISOString().slice(0, 10),
  action: 'BUY',
  category: 'SHARES',
  shareCode: '',
  description: '',
  quantity: 0,
  price: 0,
  fees: 0,
  currency,
  domestic: true
});

export default function App() {
  const [file, setFile] = useState<AppFile | null>(null);
  const [filePath, setFilePath] = useState('');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [documentSession,setDocumentSession]=useState(0);
  const [financialTarget,setFinancialTarget]=useState<{id:string;mode:'edit'|'report'}|undefined>(undefined);
  const [message, setMessage] = useState<AppMessage>({ text: 'Ready', tone: 'info' });
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState<Transaction>(emptyTransaction());
  const [trace, setTrace] = useState<Trace | null>(null);
  const loaded = useRef(false);
  const financialPage=(kind:DocumentKind):FinancePage=>kind==='loan'||kind==='mortgage'?'loans':kind==='lease'?'leases':kind==='depreciation'||kind==='rental'?'fixedAssets':'financial';
  const standalone=!!file?.documentKind&&file.documentKind!=='capitalGains';

  const calculation = useMemo(
    () => calculateMatchesSafe(file?.transactions ?? [], file?.entity.country ?? 'US'),
    [file]
  );
  const holdings = useMemo(
    () => calculateHoldings(file?.transactions ?? [], calculation.matches, file?.valuations ?? [], undefined, file?.accounts ?? []),
    [file, calculation.matches]
  );
  const issues = useMemo(
    () => buildIssues(file?.transactions ?? [], holdings, file?.reconciliations ?? [], calculation.error),
    [file, holdings, calculation.error]
  );

  useEffect(()=>{void window.cgtDesk?.setDirty(dirty)},[dirty]);
  const change = (update: (current: AppFile) => AppFile) => {
    setFile((current) => current ? { ...update(current), updatedAt: new Date().toISOString() } : current);
    setDirty(true);
  };

  async function canReplace():Promise<boolean>{
    if(!dirty)return true;
    if(window.confirm('Save current workpaper before switching?'))return await saveNow();
    return window.confirm('Discard unsaved changes and switch workpaper?');
  }
  async function create(kind:DocumentKind,country:Country) {
    if(!await canReplace())return;
    const doc=createDocument(kind,country,crypto.randomUUID());
    setDocumentSession(v=>v+1);loaded.current=true;setFile(doc);setFilePath('');setDirty(true);setTrace(null);
    setDraft(emptyTransaction(doc.entity.currency));
    setFinancialTarget(kind==='capitalGains'?undefined:{id:doc.financialWorkpapers![0].id,mode:'edit'});
    setTab(kind==='capitalGains'?'assets':financialPage(kind));
    setMessage({text:'New unsaved workpaper. Save it when ready.',tone:'info'});
  }
  async function open() {
    try {
      const result = await window.cgtDesk?.openFile();
      if (!result) return;
      const raw = result.data as Partial<AppFile>;
      if (!raw.entity) throw new Error('The selected file does not contain an entity profile.');
      // Upgrade older files in memory without changing transaction data.
      // v0.8 and earlier did not persist financialYearEndMonth, so the safe
      // country default is applied during open and saved on the next write.
      const migratedEntity: EntityProfile = {
        ...raw.entity,
        financialYearEndMonth: raw.entity.financialYearEndMonth
          ?? defaultFinancialYearEndMonth(raw.entity.country)
      };
      const opened: AppFile = {
        version: 6,
        documentKind:raw.documentKind,
        attachments:raw.attachments??[],
        entity: migratedEntity,
        transactions: raw.transactions ?? [],
        valuations: raw.valuations ?? [],
        accounts: raw.accounts ?? [],
        statements: raw.statements ?? [],
        documents: raw.documents ?? [],
        reconciliations: raw.reconciliations ?? [],
        financialWorkpapers: raw.financialWorkpapers ?? [],
        investmentAssets: raw.investmentAssets ?? [],
        createdAt: raw.createdAt ?? new Date().toISOString(),
        updatedAt: raw.updatedAt ?? new Date().toISOString()
      };
      validateDocument(opened);
      if(!await canReplace())return;
      setDocumentSession(v=>v+1);
      loaded.current = true;
      setFile(opened);
      setTrace(null);
      setFilePath(result.filePath);
      setDraft(emptyTransaction(opened.entity.currency));
      setDirty(false);
      const kind=opened.documentKind;
      setFinancialTarget(kind&&kind!=='capitalGains'?{id:opened.financialWorkpapers![0].id,mode:'edit'}:undefined);
      setTab(kind&&kind!=='capitalGains'?financialPage(kind):'assets');
      setMessage({ text: 'File opened successfully.', tone: 'success' });
    } catch (error) {
      setMessage({ text: `Unable to open file: ${errorText(error)}`, tone: 'error' });
    }
  }

  async function saveNow(_reason='manual',forceAs=false):Promise<boolean>{
    if(!file)return false;
    try{
      const api=window.cgtDesk;if(!api)throw Error('Desktop file access unavailable.');
      validateDocument(file);
      const payload={...file,entity:{...file.entity,name:documentName(file)}};
      const result=filePath&&!forceAs?await api.saveExisting(filePath,payload):await api.saveAs(payload,filename(payload));
      if(!result)return false;
      setFilePath(result.filePath);setDirty(false);setMessage({text:'Workpaper saved.',tone:'success'});return true;
    }catch(error){setMessage({text:'Save failed: '+errorText(error),tone:'error'});return false;}
  }
  async function saveAs(){await saveNow('manual',true)}
  async function closeFile(){
    if(dirty){if(window.confirm('Save changes before closing?')){if(!await saveNow())return;}else if(!window.confirm('Discard unsaved changes?'))return;}
    loaded.current=false;setFile(null);setFilePath('');setDirty(false);setTrace(null);setFinancialTarget(undefined);setMessage({text:'Workpaper closed.',tone:'info'});
  }
  function saveAttachment(a:Attachment){change(current=>attach(current,a));}
  function addTransaction() {
    const errors = validateTransaction(draft);
    if(draft.statementId&&!file?.statements.some(s=>s.id===draft.statementId&&s.accountId===draft.accountId))errors.push('The selected statement must belong to the selected account.');
    if(draft.accountId&&!file?.accounts.some(a=>a.id===draft.accountId))errors.push('The selected asset account no longer exists.');
    if (errors.length > 0) {
      setMessage({ text: errors.join(' '), tone: 'error' });
      return;
    }

    const normalized: Transaction = {
      ...draft,
      id: crypto.randomUUID(),
      shareCode: draft.shareCode.trim().toUpperCase(),
      relatedAssetCode: draft.relatedAssetCode?.trim().toUpperCase(),
      source: 'Manual'
    };
    change((current) => ({ ...current, transactions: [...current.transactions, normalized] }));
    setDraft(emptyTransaction(file?.entity.currency));
    setMessage({ text: 'Transaction added. Save the workpaper to keep your changes.', tone: 'success' });
  }

  function deleteTransaction(id: string) {
    const transaction = file?.transactions.find((row) => row.id === id);
    if (!transaction) return;
    if (!window.confirm(`Delete ${transaction.action} for ${transaction.shareCode} dated ${transaction.date}?`)) return;
    change((current) => ({ ...current, transactions: current.transactions.filter((row) => row.id !== id) }));
    setMessage({ text: 'Transaction deleted. Audit-grade deletion history is planned for the production database.', tone: 'warning' });
  }

  function duplicateTransaction(transaction: Transaction) {
    setDraft({ ...transaction, id: crypto.randomUUID(), source: 'Manual', sourceRow: undefined });
    setTab('transactions');
    setMessage({ text: 'Transaction copied into the entry form. Review it before adding.', tone: 'info' });
  }

  async function importRows(rows: Transaction[]) {
    const validationErrors = rows.flatMap((row, index) =>
      validateTransaction(row).map((messageText) => `Row ${index + 2}: ${messageText}`)
    );
    const duplicates = findDuplicateTransactions(file?.transactions ?? [], rows);

    if (validationErrors.length > 0 || duplicates.length > 0) {
      const parts = [
        ...validationErrors.slice(0, 6),
        ...duplicates.slice(0, 4).map((duplicate) => `Possible duplicate: ${duplicate}`)
      ];
      setMessage({ text: `Import blocked. ${parts.join(' ')}`, tone: 'error' });
      return;
    }

    change((current) => ({ ...current, transactions: [...current.transactions, ...rows] }));
    setMessage({ text: `Imported ${rows.length} transaction(s). Original file and row references were retained.`, tone: 'success' });
    setTab('transactions');
  }

  if (!file) {
    return <Setup onCreate={create} onOpen={open} message={message} />;
  }

  const displayName=documentName(file);
  const displayFile={...file,entity:{...file.entity,name:displayName}};
  const groups=standalone?[{title:'Workpaper',tabs:[{id:financialPage(file.documentKind!),label:documentLabels[file.documentKind!],short:'WP'},{id:'savedReports' as Tab,label:'Saved Reports',short:'RP'},{id:'preferences' as Tab,label:'Preferences',short:'PF'}]}]:navigationGroups.map(g=>({...g,tabs:g.tabs.filter(t=>!file.documentKind||!['loans','leases','fixedAssets','financialReports','financial'].includes(t.id))})).filter(g=>g.tabs.length).concat([{title:'Reports',tabs:[{id:'savedReports',label:'Saved Reports',short:'SR'}]}]);
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-mark" src="/logo.png" alt="" />
          <div>
            <h1>CGT Desk</h1>
            <p>Financial workpapers</p>
          </div>
        </div>

        <div className="entity-card">
          <span className="entity-country">{countryName(file.entity.country)}</span>
          <strong>{displayName}</strong>
          {file.documentKind==='capitalGains'&&<input aria-label="Workpaper name" className="workpaper-name" placeholder="Workpaper name" value={file.entity.name} onChange={e=>change(current=>({...current,entity:{...current.entity,name:e.target.value}}))}/>}
          <small>{file.documentKind?documentLabels[file.documentKind]:'Legacy workpaper'} · {file.entity.taxYearLabel} · FY ends {monthName(file.entity.financialYearEndMonth)} · {file.entity.currency}</small>
          <span className="file-path" title={filePath}>{filePath}</span>
        </div>

        <nav>
          <WorkpaperMenu onCreate={kind=>void create(kind,file.entity.country)} onOpen={()=>void open()}/>
          {groups.map((group) => (
            <div className="nav-group" key={group.title}>
              <p>{group.title}</p>
              {group.tabs.map((item) => (
                <button
                  type="button"
                  className={tab === item.id ? 'nav-button active' : 'nav-button'}
                  onClick={() => {setFinancialTarget(standalone?{id:file.financialWorkpapers![0].id,mode:'edit'}:undefined);setTab(item.id)}}
                  key={item.id}
                >
                  <span className="nav-icon">{item.short}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-actions">
          <button type="button" onClick={() => void saveNow('manual')}><b>Save</b></button>
          <button type="button" onClick={() => void saveAs()}>Save As</button>
          <button type="button" onClick={() => void closeFile()}>Close Workpaper</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="method-badge">{standalone?documentLabels[file.documentKind!]:methodLabel(file.entity.country)}</span>
            {calculation.error && <span className="error-badge">Calculation review required</span>}
          </div>
          <div className={`app-message ${message.tone}`}>
            <span className={dirty ? 'save-dot dirty' : 'save-dot'} />
            <span>{dirty ? 'Unsaved changes' : 'Saved'}</span>
            <span className="message-divider">·</span>
            <span>{message.text}</span>
          </div>
        </header>

        {tab === 'dashboard' && (
          <Dashboard
            file={file}
            matches={calculation.matches}
            holdings={holdings}
            issues={issues}
            onTrace={setTrace}
            onNavigate={setTab}
          />
        )}
        {tab === 'assets' && (
          <Assets
            holdings={holdings}
            investmentAssets={file.investmentAssets??[]}
            allowFixed={!file.documentKind}
            fixedAssets={(file.financialWorkpapers??[]).filter(p=>p.kind==='depreciation'||p.kind==='rental')}
            onAddInvestment={(asset)=>change(current=>({...current,investmentAssets:[...(current.investmentAssets??[]),asset]}))}
            onAddFixed={(kind)=>{if(file.documentKind==='capitalGains'){setMessage({text:'Create a separate fixed asset workpaper after closing this file.',tone:'info'});return;}const p=newWorkpaper(kind,crypto.randomUUID());p.name='';change(current=>({...current,financialWorkpapers:[...(current.financialWorkpapers??[]),p]}));setFinancialTarget({id:p.id,mode:'edit'});setTab('fixedAssets')}}
            onOpenFixed={(id,mode)=>{setFinancialTarget({id,mode});setTab('fixedAssets')}}
            onAssetTransaction={(code,category,description)=>{setDraft({...emptyTransaction(file.entity.currency),shareCode:code,category,description});setTab('transactions')}}
            transactions={file.transactions}
            matches={calculation.matches}
            currency={file.entity.currency}
            accounts={file.accounts}
            statements={file.statements}
            reconciliations={file.reconciliations}
            onTrace={setTrace}
          />
        )}
        {tab === 'transactions' && (
          <Transactions
            rows={file.transactions}
            draft={draft}
            setDraft={setDraft}
            add={addTransaction}
            onDelete={deleteTransaction}
            onDuplicate={duplicateTransaction}
            accounts={file.accounts}
            statements={file.statements}
            investmentAssets={file.investmentAssets??[]}
            onAddAccount={(account)=>change(current=>({...current,accounts:[...current.accounts,account]}))}
            onAddStatement={(statement)=>change(current=>({...current,statements:[...current.statements,statement]}))}
            entity={file.entity}
          />
        )}
        {tab === 'import' && (
          <Importer entity={file.entity} existing={file.transactions} accounts={file.accounts} statements={file.statements} onImport={(rows) => void importRows(rows)} />
        )}
        {tab === 'yearEndValues' && (
          <YearEndValues
            file={file}
            onSave={(valuations) => change((current) => {
              const keys = new Set(valuations.map((valuation) => `${valuation.date}::${valuation.shareCode}`));
              return { ...current, valuations: [...current.valuations.filter((valuation) => !keys.has(`${valuation.date}::${valuation.shareCode}`)), ...valuations] };
            })}
          />
        )}
        {tab === 'valuations' && (
          <Valuations
            rows={file.valuations}
            holdings={holdings}
            currency={file.entity.currency}
            accounts={file.accounts}
            statements={file.statements}
            onAdd={(valuation) => change((current) => ({ ...current, valuations: [...current.valuations, valuation] }))}
          />
        )}
        {tab === 'accounts' && (
          <AccountsStatements
            file={file}
            onAddAccount={(account) => change((current) => ({ ...current, accounts: [...current.accounts, account] }))}
            onAddStatement={(statement) => change((current) => ({ ...current, statements: [...current.statements, statement] }))}
            onAssignTransaction={(transactionId, accountId, statementId) => change((current) => ({
              ...current,
              transactions: current.transactions.map((transaction) => transaction.id === transactionId ? {
                ...transaction,
                accountId: accountId || undefined,
                statementId: statementId || undefined,
                exchange: accountId ? (current.accounts.find((account) => account.id === accountId)?.name ?? transaction.exchange) : transaction.exchange,
                statementReference: statementId ? (current.statements.find((statement) => statement.id === statementId)?.reference ?? transaction.statementReference) : transaction.statementReference
              } : transaction)
            }))}
          />
        )}
        {tab === 'reconcile' && (
          <Reconcile
            holdings={holdings}
            rows={file.reconciliations}
            currency={file.entity.currency}
            accounts={file.accounts}
            statements={file.statements}
            transactions={file.transactions}
            onAdd={(reconciliation) => change((current) => ({ ...current, reconciliations: [...current.reconciliations, reconciliation] }))}
          />
        )}
        {tab === 'reports' && <Reports file={displayFile} onTrace={setTrace} documentPath={filePath} onAttachment={saveAttachment} />}
        {tab==='savedReports'&&<SavedReports attachments={file.attachments??[]} documentPath={filePath} onRemove={a=>change(current=>({...current,attachments:(current.attachments??[]).filter(x=>x!==a)}))}/>}
        {(tab === 'financial' || tab === 'loans' || tab === 'leases' || tab === 'fixedAssets' || tab === 'depreciation' || tab === 'financialReports') && <Financial key={documentSession + tab + (financialTarget?.id||'')} initialTarget={financialTarget} standalone={standalone} documentPath={filePath} onAttachment={saveAttachment} page={tab} file={displayFile} onChange={financialWorkpapers => change(current => ({...current, financialWorkpapers}))} />}
        {tab === 'preferences' && (
          <Preferences
            entity={file.entity}
            onSave={(entity) => {
              change((current) => ({ ...current, entity }));
              setMessage({ text: `Preferences updated. FY now ends in ${monthName(entity.financialYearEndMonth)}. Reports and year-end valuations will use the new FY grouping.`, tone: 'success' });
            }}
          />
        )}
        {tab === 'documents' && (
          <Documents
            rows={file.documents}
            onAdd={async () => {
              const paths = await window.cgtDesk?.chooseDocuments() ?? [];
              if (paths.length === 0) return;
              change((current) => ({
                ...current,
                documents: [
                  ...current.documents,
                  ...paths.map((documentPath) => ({
                    id: crypto.randomUUID(),
                    name: documentPath.split(/[\\/]/).pop() || documentPath,
                    path: documentPath,
                    date: new Date().toISOString().slice(0, 10)
                  } satisfies DocumentRef))
                ]
              }));
            }}
          />
        )}
      </main>

      {trace && <TracePanel trace={trace} onClose={() => setTrace(null)} />}
    </div>
  );
}

/** New-file wizard: jurisdiction, entity identity, FY ending month, period preview, and save-location workflow. */
const workpaperGroups:{title:string;items:[DocumentKind,string][]}[]=[
 {title:'Financing',items:[['loan','Loan amortization'],['mortgage','Mortgage'],['lease','Lease schedule'],['bond','Bond amortization']]},
 {title:'Assets & tax',items:[['depreciation','Fixed asset depreciation'],['rental','Rental property depreciation'],['homeOffice','Home office allocation'],['capitalGains','Capital gains'],['installment','Installment sales']]},
 {title:'Other schedules',items:[['prepaid','Prepaid expenses'],['deferred','Deferred revenue'],['tvm','Time value of money']]}
];
function WorkpaperMenu({onCreate,onOpen}:{onCreate:(kind:DocumentKind)=>void;onOpen:()=>void}){
 return <div className="nav-group"><p>File</p><button type="button" className="nav-button" onClick={onOpen}><span className="nav-icon">OP</span><span>Open workpaper</span></button>{workpaperGroups.map(group=><label key={group.title} style={{display:'block',margin:'8px 0',fontSize:12}}>{group.title}<select aria-label={'New '+group.title+' workpaper'} style={{display:'block',width:'100%',marginTop:4,minWidth:0}} value="" onChange={e=>{const kind=e.target.value as DocumentKind;if(kind)onCreate(kind)}}><option value="">New calculation…</option>{group.items.map(([kind,label])=><option key={kind} value={kind}>{label}</option>)}</select></label>)}</div>;
}
function Setup({onCreate,onOpen,message}:{onCreate:(kind:DocumentKind,country:Country)=>void;onOpen:()=>void;message:AppMessage}){
 const [country,setCountry]=useState<Country>('US');
 return <div className="app-shell"><aside className="sidebar"><div className="brand"><img className="brand-mark" src="/logo.png" alt=""/><div><h1>CGT Desk</h1><p>Financial workpapers</p></div></div><label style={{display:'block',margin:'8px 0'}}>Jurisdiction<select style={{display:'block',width:'100%'}} value={country} onChange={e=>setCountry(e.target.value as Country)}><option value="US">United States</option><option value="UK">United Kingdom</option><option value="AU">Australia</option></select></label><nav><WorkpaperMenu onCreate={kind=>onCreate(kind,country)} onOpen={onOpen}/></nav></aside><main className="main-area"><header className="topbar"><span>CGT Desk</span><span>{message.text}</span></header><div style={{padding:24}}><h2>No workpaper open</h2><p>Choose a calculation from the menu or open an existing workpaper.</p></div></main></div>;
}
function SavedReports({attachments,documentPath,onRemove}:{attachments:Attachment[];documentPath:string;onRemove:(a:Attachment)=>void}){
 const [message,setMessage]=useState('');
 return <Page><PageTitle title="Saved Reports" subtitle="PDF and Excel snapshots embedded in this workpaper. They reflect the calculation at the time of export; regenerate after changes."/><div className="panel">{attachments.length===0?<p>No saved reports. Export a PDF or Excel report first, then save the workpaper.</p>:<div className="table-wrap"><table><thead><tr><th>Report</th><th>Format</th><th>Created</th><th>Actions</th></tr></thead><tbody>{attachments.map(a=><tr key={a.format+a.name}><td>{a.name}</td><td>{a.format.toUpperCase()}</td><td>{a.createdAt.slice(0,10)}</td><td><button className="button secondary" onClick={async()=>{try{const p=await window.cgtDesk?.exportAttachment(a.base64,a.name,a.format,documentPath);if(p)setMessage('Saved: '+p)}catch(e){setMessage(errorText(e))}}}>Save Copy</button> <button className="button secondary" onClick={()=>{if(window.confirm('Remove embedded report?'))onRemove(a)}}>Remove</button></td></tr>)}</tbody></table></div>}{message&&<p role="status">{message}</p>}</div></Page>
}

/**
 * File-level preferences.  Financial-year ending month is deliberately stored
 * on the entity profile so every report, valuation screen, and historical
 * comparison uses the same period definition.
 */
function Preferences({ entity, onSave }: { entity: EntityProfile; onSave: (entity: EntityProfile) => void }) {
  const [fyEndMonth, setFyEndMonth] = useState(entity.financialYearEndMonth || defaultFinancialYearEndMonth(entity.country));
  const preview = useMemo(
    () => defaultTaxYear(entity.country, new Date().getFullYear(), fyEndMonth),
    [entity.country, fyEndMonth]
  );
  const changed = fyEndMonth !== entity.financialYearEndMonth;

  useEffect(() => {
    setFyEndMonth(entity.financialYearEndMonth || defaultFinancialYearEndMonth(entity.country));
  }, [entity.country, entity.financialYearEndMonth]);

  return (
    <Page>
      <PageTitle
        title="Preferences"
        subtitle="Control file-level reporting settings. Changes apply to future calculations and report grouping without rewriting source transactions."
      />

      <div className="panel preference-panel">
        <PanelHeading title="Entity and jurisdiction" subtitle="Country is locked after file creation because jurisdiction changes can alter tax treatment and matching rules." />
        <div className="field-grid">
          <Field label="Country"><input value={countryName(entity.country)} readOnly /></Field>
          <Field label="Entity Type"><input value={entity.entityType} readOnly /></Field>
          <Field label="Reporting Currency"><input value={entity.currency} readOnly /></Field>
          <Field label="Calculation Method" wide><input value={methodLabel(entity.country)} readOnly /></Field>
        </div>
      </div>

      <div className="panel preference-panel">
        <PanelHeading title="Financial year" subtitle="This setting controls FY labels, report periods, year-end valuation dates, comparative reports, and transaction grouping." />
        <div className="field-grid">
          <Field label="FY Ending Month *">
            <select value={fyEndMonth} onChange={(event) => setFyEndMonth(Number(event.target.value))}>
              {monthOptions.map((month) => <option key={month.value} value={month.value}>{month.label}</option>)}
            </select>
          </Field>
          <Field label="Current FY Label"><input value={preview.label} readOnly /></Field>
          <Field label="Current FY Start"><input value={preview.start} readOnly /></Field>
          <Field label="Current FY End"><input value={preview.end} readOnly /></Field>
        </div>

        <div className="preference-impact">
          <strong>What changes when FY Ending Month changes?</strong>
          <ul>
            <li>Transactions are regrouped into the newly configured financial years.</li>
            <li>Year-End Market Values use the new FY-end date.</li>
            <li>Report Center year selections and comparison periods are rebuilt.</li>
            <li>Historical transaction dates, original imports, FIFO/UK matching source records, and statement links are not changed.</li>
          </ul>
        </div>

        {entity.country === 'UK' && fyEndMonth === 4 && (
          <Alert tone="info" title="UK April year end" text="With April selected, CGT Desk keeps the UK individual tax-year boundary of 6 April to 5 April. Selecting another month changes the file to a normal month-end financial-year period for reporting." />
        )}

        {changed && <Alert tone="warning" title="Financial-year grouping will change" text="Review Year-End Values and Report Center after saving. Existing transactions are preserved, but they may appear under different FY labels." />}

        <div className="form-actions">
          <button
            type="button"
            className="button primary"
            disabled={!changed}
            onClick={() => onSave(entityWithFinancialYearEndMonth(entity, fyEndMonth))}
          >
            Save Financial Year Preference
          </button>
          <button type="button" className="button secondary" disabled={!changed} onClick={() => setFyEndMonth(entity.financialYearEndMonth)}>Reset
          </button>
        </div>
      </div>
    </Page>
  );
}


/** High-level workpaper readiness and portfolio metrics with source drill-down. */
function Dashboard({
  file,
  matches,
  holdings,
  issues,
  onTrace,
  onNavigate
}: {
  file: AppFile;
  matches: LotMatch[];
  holdings: Holding[];
  issues: CalculationIssue[];
  onTrace: (trace: Trace) => void;
  onNavigate: (tab: Tab) => void;
}) {
  const currency = file.entity.currency;
  const realized = matches.reduce((total, match) => total + match.gainLoss, 0);
  const cost = holdings.reduce((total, holding) => total + holding.costBasis, 0);
  const marketValue = holdings.reduce((total, holding) => total + holding.marketValue, 0);
  const readiness = appReadiness(file, holdings, issues);

  return (
    <Page>
      <PageTitle
        title="Dashboard"
        subtitle="Portfolio balances, tax-workpaper status, and the quickest next actions."
        action={<button className="button primary" onClick={() => onNavigate('transactions')}>Add Transaction</button>}
      />

      <div className="metric-grid">
        <Metric title="Closing Cost Balance" value={money(cost, currency)} hint="Historical basis remaining" onClick={() => onTrace(traceHoldings('Closing cost balance', holdings))} />
        <Metric title="Market Value" value={money(marketValue, currency)} hint="Latest valuation on file" onClick={() => onTrace(traceHoldings('Closing market value', holdings))} />
        <Metric title="Realized Gain / Loss" value={money(realized, currency)} hint="Matched disposal lots" onClick={() => onTrace(traceMatches('Realized gain or loss', matches, file.transactions))} />
        <Metric title="Unrealized Gain / Loss" value={money(marketValue - cost, currency)} hint="Market value less cost" onClick={() => onTrace(traceHoldings('Unrealized gain or loss', holdings))} />
        <Metric title="Transactions" value={String(file.transactions.length)} hint="Manual and imported" />
        <Metric title="Review Issues" value={String(issues.length)} hint="Critical and warning items" tone={issues.some((issue) => issue.severity === 'Critical') ? 'danger' : issues.length > 0 ? 'warning' : 'normal'} />
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <PanelHeading title="Tax-year readiness" subtitle="Complete these items before relying on the final workpaper package." />
          <div className="readiness-list">
            {readiness.map((item) => (
              <ReadinessRow key={item.label} ok={item.ok} label={item.label} detail={item.detail} />
            ))}
          </div>
        </div>

        <div className="panel">
          <PanelHeading title="Quick actions" subtitle="Continue with the most common workflow steps." />
          <div className="quick-actions">
            <QuickAction title="Import transactions" text="Match every Excel or CSV heading before importing." code="01" onClick={() => onNavigate('import')} />
            <QuickAction title="Fixed asset register" text="Add assets and generate depreciation schedules." code="02" onClick={() => onNavigate('fixedAssets')} />
            <QuickAction title="Accounts & statements" text="Create accounts and link source statements." code="03" onClick={() => onNavigate('accounts')} />
            <QuickAction title="Generate reports" text="Build, preview, trace, and export a report package." code="04" onClick={() => onNavigate('reports')} />
          </div>
        </div>
      </div>
    </Page>
  );
}

/** Asset Ledger showing holdings, source transactions, lots, locations, and statements by mandatory asset code. */
function Assets({
  holdings,
  investmentAssets,
  allowFixed,
  fixedAssets,
  onAddInvestment,
  onAddFixed,
  onOpenFixed,
  onAssetTransaction,
  transactions,
  matches,
  currency,
  accounts,
  statements,
  reconciliations,
  onTrace
}: {
  holdings: Holding[];
  investmentAssets:InvestmentAsset[];
  allowFixed:boolean;
  fixedAssets:Workpaper[];
  onAddInvestment:(asset:InvestmentAsset)=>void;
  onAddFixed:(kind:'depreciation'|'rental')=>void;
  onOpenFixed:(id:string,mode:'edit'|'report')=>void;
  onAssetTransaction:(code:string,category:AssetCategory,description:string)=>void;
  transactions: Transaction[];
  matches: LotMatch[];
  currency: string;
  accounts: AssetAccount[];
  statements: StatementRecord[];
  reconciliations: Reconciliation[];
  onTrace: (trace: Trace) => void;
}) {
  const [selectedCode, setSelectedCode] = useState('');
  const [adding,setAdding]=useState(false);
  const [assetKind,setAssetKind]=useState<'investment'|'depreciation'|'rental'>('investment');
  const [newCode,setNewCode]=useState('');const [newName,setNewName]=useState('');const [newCategory,setNewCategory]=useState<AssetCategory>('SHARES');
  const [assetError,setAssetError]=useState('');
  const [search, setSearch] = useState('');
  const registered=investmentAssets.filter(a=>!holdings.some(h=>h.code===a.code)&&(`${a.code} ${a.name}`).toLowerCase().includes(search.toLowerCase()));
  const activeRegistered=registered.find(a=>a.code===selectedCode);
  const filtered = holdings.filter((holding) => holding.code.toLowerCase().includes(search.toLowerCase()));
  const selected = activeRegistered?undefined:holdings.find((holding) => holding.code === selectedCode) ?? filtered[0];
  const locations = useMemo(() => calculateAssetLocations(transactions, accounts), [transactions, accounts]);
  const selectedLocations = selected ? locations.filter((location) => location.code === selected.code) : [];

  return (
    <Page>
      <PageTitle title="Asset Ledger" subtitle="Register investments and fixed assets, then review their transactions or depreciation." action={<button className="button primary" onClick={()=>{setAdding(v=>!v);setAssetError('')}}>Add Asset</button>} />
      {adding&&<div className="panel form-panel"><PanelHeading title="Add asset" subtitle="Investment assets use the transaction ledger. Fixed assets use the shared depreciation register."/><div className="field-grid four"><Field label="Asset type"><select value={assetKind} onChange={e=>setAssetKind(e.target.value as typeof assetKind)}><option value="investment">Investment / capital gains asset</option>{allowFixed&&<><option value="depreciation">Fixed asset</option><option value="rental">Rental property</option></>}</select></Field>{assetKind==='investment'&&<><Field label="Asset code *"><input value={newCode} onChange={e=>setNewCode(e.target.value.toUpperCase())}/></Field><Field label="Asset name *"><input value={newName} onChange={e=>setNewName(e.target.value)}/></Field><Field label="Category"><select value={newCategory} onChange={e=>setNewCategory(e.target.value as AssetCategory)}>{categories.map(c=><option key={c} value={c}>{pretty(c)}</option>)}</select></Field></>}</div>{assetError&&<p role="alert">{assetError}</p>}<div className="form-actions"><button className="button primary" onClick={()=>{if(assetKind!=='investment'){onAddFixed(assetKind);return}const code=newCode.trim().toUpperCase();if(!code||!newName.trim()){setAssetError('Enter an asset code and name.');return}if(investmentAssets.some(a=>a.code===code)||holdings.some(h=>h.code===code)||transactions.some(t=>t.shareCode===code)){setAssetError('This asset code already exists.');return}onAddInvestment({code,name:newName.trim(),category:newCategory});setSelectedCode(code);setAdding(false);setNewCode('');setNewName('');setSearch('');setAssetError('')}}>{assetKind==='investment'?'Save Asset':'Continue to Fixed Asset Register'}</button><button className="button secondary" onClick={()=>setAdding(false)}>Cancel</button></div></div>}
      {allowFixed&&<div className="panel"><PanelHeading title="Fixed assets" subtitle="Same records as the Fixed Asset Register. Open an asset or its depreciation report directly."/><div className="finance-toolbar"><button className="button secondary" onClick={()=>onAddFixed('depreciation')}>Add Fixed Asset</button></div>{fixedAssets.length?<div className="table-wrap"><table><thead><tr><th>Asset</th><th>Reference</th><th>Cost</th><th>Actions</th></tr></thead><tbody>{fixedAssets.map(p=><tr key={p.id}><td>{p.name||'Untitled'}</td><td>{p.reference||''}</td><td className="number">{money(Number(p.inputs.cost)||0,currency)}</td><td><button className="button secondary small" onClick={()=>onOpenFixed(p.id,'edit')}>Open</button> <button className="button primary small" onClick={()=>onOpenFixed(p.id,'report')}>Depreciation Report</button></td></tr>)}</tbody></table></div>:<p>No fixed assets registered.</p>}</div>}
      <div className="workspace-split">
        <div className="panel asset-list-panel">
          <Field label="Find asset">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code" />
          </Field>
          <div className="record-list">
            {filtered.map((holding) => (
              <button
                type="button"
                className={selected?.code === holding.code ? 'record-card selected' : 'record-card'}
                onClick={() => setSelectedCode(holding.code)}
                key={holding.code}
              >
                <div><strong>{holding.code}</strong><span>{pretty(holding.category)}</span></div>
                <b>{num(holding.quantity)}</b>
              </button>
            ))}
            {registered.map(a=><button key={a.code} className={activeRegistered?.code===a.code?'record-card selected':'record-card'} onClick={()=>setSelectedCode(a.code)}><div><strong>{a.code}</strong><span>{a.name} · {pretty(a.category)}</span></div><b>0</b></button>)}
            {filtered.length === 0 && registered.length===0 && <EmptyState title="No matching assets" text="Change the search or add a transaction with a mandatory asset code." />}
          </div>
        </div>

        <div className="content-stack">
          {activeRegistered?<div className="panel"><h2>{activeRegistered.name}</h2><p>{activeRegistered.code} · {pretty(activeRegistered.category)}</p><p>No transactions yet.</p><button className="button primary" onClick={()=>onAssetTransaction(activeRegistered.code,activeRegistered.category,activeRegistered.name)}>Add Transaction</button></div>:selected ? (
            <>
              <div className="panel asset-header-panel">
                <div className="asset-heading">
                  <div>
                    <p className="eyebrow">{pretty(selected.category)} · {selected.domestic ? 'DOMESTIC' : 'INTERNATIONAL'}</p>
                    <h2>{selected.code}</h2>
                    <span>{selectedLocations.length ? selectedLocations.map((location) => `${location.accountName} (${num(location.quantity)})`).join(' · ') : selected.account}</span>
                  </div>
                  <StatusPill status={selected.valuationDate ? 'Valued' : 'Missing valuation'} good={Boolean(selected.valuationDate)} />
                </div>
                <div className="metric-grid compact">
                  <Metric title="Units" value={num(selected.quantity)} hint="Closing quantity" />
                  <Metric title="Cost Basis" value={money(selected.costBasis, currency)} hint="Click for source" onClick={() => onTrace(traceHoldings(`${selected.code} cost basis`, [selected]))} />
                  <Metric title="Market Value" value={money(selected.marketValue, currency)} hint={selected.valuationDate || 'Cost used'} />
                  <Metric title="Unrealized" value={money(selected.marketValue - selected.costBasis, currency)} hint="Value less cost" />
                </div>
              </div>

              <div className="panel">
                <PanelHeading title="Asset location and statements" subtitle="Where this asset is currently held, plus the latest statement and reconciliation status for each account." />
                <SimpleTable rows={selectedLocations.map((location) => {
                  const latestStatement = statements.filter((statement) => statement.accountId === location.accountId).sort((a,b) => b.statementDate.localeCompare(a.statementDate))[0];
                  const reconciliation = reconciliations.filter((row) => row.accountId === location.accountId && row.shareCode === selected.code).sort((a,b) => b.date.localeCompare(a.date))[0];
                  return { Account: location.accountName, Quantity: location.quantity, LastActivity: location.lastTransactionDate, LatestStatement: latestStatement?.statementDate ?? 'None', StatementReference: latestStatement?.reference ?? '', Reconciliation: reconciliation ? (reconciliation.resolved ? 'Reconciled' : 'Difference') : 'Not reconciled' };
                })} />
              </div>

              <div className="panel">
                <PanelHeading title="Transaction history" subtitle="All manual and imported activity linked to this asset code." />
                <TransactionTable rows={transactions.filter((transaction) => transaction.shareCode === selected.code || transaction.relatedAssetCode === selected.code)} visibleColumns={['date', 'action', 'category', 'shareCode', 'description', 'quantity', 'price', 'fees', 'location', 'statement', 'source']} accounts={accounts} statements={statements} />
              </div>

              <div className="panel">
                <PanelHeading title="Disposal matching" subtitle="The acquisition cost used for every disposal of this asset." />
                <MatchTable rows={matches.filter((match) => match.assetCode === selected.code)} currency={currency} />
              </div>
            </>
          ) : (
            <div className="panel"><EmptyState title="No assets yet" text="Add an opening balance, purchase, reward, or imported transaction to create an asset ledger." /></div>
          )}
        </div>
      </div>
    </Page>
  );
}

/** Manual transaction entry and searchable transaction register. */
function Transactions({
  rows,
  draft,
  setDraft,
  add,
  onDelete,
  onDuplicate,
  accounts,
  statements,
  investmentAssets,
  entity,
  onAddAccount,
  onAddStatement
}: {
  rows: Transaction[];
  draft: Transaction;
  setDraft: (transaction: Transaction) => void;
  add: () => void;
  onDelete: (id: string) => void;
  onDuplicate: (transaction: Transaction) => void;
  accounts: AssetAccount[];
  statements: StatementRecord[];
  investmentAssets:InvestmentAsset[];
  entity:EntityProfile;
  onAddAccount:(account:AssetAccount)=>void;
  onAddStatement:(statement:StatementRecord)=>void;
}) {
  const [search, setSearch] = useState('');
  const [newAccount,setNewAccount]=useState(false);const [newStatement,setNewStatement]=useState(false);
  const [accountName,setAccountName]=useState('');const [accountType,setAccountType]=useState<AssetAccount['type']>('BROKERAGE');const [institution,setInstitution]=useState('');
  const [statementName,setStatementName]=useState('');const [statementDate,setStatementDate]=useState(new Date().toISOString().slice(0,10));
  const [actionFilter, setActionFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<TransactionColumnKey[]>(()=>{const saved=loadTransactionRegisterColumns();return Array.from(new Set([...saved,'location','statement'] as TransactionColumnKey[]))});

  // Persist only the register layout in browser storage. Transaction records
  // remain untouched inside the .cgtdesk entity file.
  useEffect(() => {
    try {
      window.localStorage.setItem('cgtDesk.transactionRegister.columns', JSON.stringify(visibleColumns));
    } catch {
      // A blocked localStorage implementation should never prevent accounting
      // data from being entered, so the view simply falls back to this session.
    }
  }, [visibleColumns]);

  const toggleColumn = (column: TransactionColumnKey) => {
    setVisibleColumns((current) => {
      if (current.includes(column)) {
        // Keep at least one data column visible so the register cannot become
        // an empty table by accident.
        if (current.length === 1) return current;
        return current.filter((candidate) => candidate !== column);
      }
      const enabled = new Set([...current, column]);
      return transactionColumnOptions.map((option) => option.key).filter((key) => enabled.has(key));
    });
  };
  const swap = draft.action === 'SWAP';
  const income = ['REWARD', 'STAKING', 'MINING', 'AIRDROP', 'FORK'].includes(draft.action);
  const split = draft.action === 'SPLIT';
  const returnOfCapital = draft.action === 'RETURN_OF_CAPITAL';

  const filteredRows = rows.filter((transaction) => {
    const text = `${transaction.shareCode} ${transaction.description} ${transaction.transactionReference ?? ''} ${transaction.source ?? ''} ${accounts.find(a=>a.id===transaction.accountId)?.name??''} ${statements.find(s=>s.id===transaction.statementId)?.reference??''}`.toLowerCase();
    if (search && !text.includes(search.toLowerCase())) return false;
    if (actionFilter !== 'ALL' && transaction.action !== actionFilter) return false;
    if (categoryFilter !== 'ALL' && transaction.category !== categoryFilter) return false;
    return true;
  });

  return (
    <Page>
      <PageTitle title="Transactions" subtitle="Enter complete investment activity. The Share / Asset Code is mandatory for every record." />

      <div className="panel form-panel compact-form-panel">
        <PanelHeading title="New transaction" subtitle="Fields change based on the selected action. Required values are marked with an asterisk." />
        <div className="form-section compact-section">
          <h3>Transaction identity</h3>
          <div className="field-grid dense-six">
            <Field label="Transaction Date *"><input type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} /></Field>
            <Field label="Settlement Date"><input type="date" value={draft.settlementDate ?? ''} onChange={(event) => setDraft({ ...draft, settlementDate: event.target.value })} /></Field>
            <Field label="Action *"><select value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value as Transaction['action'] })}>{actions.map((action) => <option key={action} value={action}>{pretty(action)}</option>)}</select></Field>
            <Field label="Asset Category *"><select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as AssetCategory })}>{categories.map((category) => <option key={category} value={category}>{pretty(category)}</option>)}</select></Field>
            <Field label="Share / Asset Code *"><input list="registered-asset-codes" value={draft.shareCode} onChange={(event) => {const code=event.target.value.toUpperCase();const asset=investmentAssets.find(a=>a.code===code);setDraft({...draft,shareCode:code,...(asset?{category:asset.category,description:asset.name}:{})})}} placeholder="AAPL, BTC, PROPERTY-001" /><datalist id="registered-asset-codes">{investmentAssets.map(a=><option key={a.code} value={a.code}>{a.name}</option>)}</datalist></Field>
            <Field label="Description" wide><input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Company, token, property, or transaction description" /></Field>
            <Field label="Domestic / International"><select value={draft.domestic ? 'DOMESTIC' : 'INTERNATIONAL'} onChange={(event) => setDraft({ ...draft, domestic: event.target.value === 'DOMESTIC' })}><option value="DOMESTIC">Domestic</option><option value="INTERNATIONAL">International</option></select></Field>
          </div>
        </div>

        <div className="form-section compact-section">
          <h3>Quantity and value</h3>
          <div className="field-grid dense-six">
            {!split && <Field label="Quantity *"><input type="number" step="any" value={draft.quantity} onChange={(event) => setDraft({ ...draft, quantity: numberInput(event.target.value) })} /></Field>}
            {!split && !returnOfCapital && <Field label="Price / Cost per Unit"><input type="number" step="any" value={draft.price} onChange={(event) => setDraft({ ...draft, price: numberInput(event.target.value) })} /></Field>}
            {!split && <Field label="Fees / Commission / Gas"><input type="number" step="any" value={draft.fees} onChange={(event) => setDraft({ ...draft, fees: numberInput(event.target.value) })} /></Field>}
            <Field label="Currency"><input value={draft.currency} onChange={(event) => setDraft({ ...draft, currency: event.target.value.toUpperCase() })} /></Field>
            {(swap || income || returnOfCapital) && <Field label={returnOfCapital ? 'Return of Capital Amount *' : 'Fair Market Value *'}><input type="number" step="any" value={draft.fairMarketValue ?? 0} onChange={(event) => setDraft({ ...draft, fairMarketValue: numberInput(event.target.value) })} /></Field>}
            {swap && <><Field label="Received Asset Code *"><input value={draft.relatedAssetCode ?? ''} onChange={(event) => setDraft({ ...draft, relatedAssetCode: event.target.value.toUpperCase() })} /></Field><Field label="Received Quantity *"><input type="number" step="any" value={draft.relatedQuantity ?? 0} onChange={(event) => setDraft({ ...draft, relatedQuantity: numberInput(event.target.value) })} /></Field></>}
            {split && <Field label="Split Ratio *"><input type="number" step="any" value={draft.relatedQuantity ?? 0} onChange={(event) => setDraft({ ...draft, relatedQuantity: numberInput(event.target.value) })} placeholder="Example: 2 for a 2-for-1 split" /></Field>}
          </div>
          {split && <InlineHelp><b>Split ratio:</b> enter the number of new units received for each old unit. A 2-for-1 split is entered as <b>2</b>; a 1-for-10 reverse split is entered as <b>0.1</b>.</InlineHelp>}
        </div>

        <div className="form-section compact-section">
          <h3>Asset Account and Statement</h3>
          <div className="form-actions"><button className="button secondary" onClick={()=>{setNewAccount(v=>!v);setNewStatement(false)}}>Add Asset Account</button><button className="button secondary" disabled={!draft.accountId} onClick={()=>{setNewStatement(v=>!v);setNewAccount(false)}}>Add Statement</button></div>
          {newAccount&&<div className="field-grid four"><Field label="Account name *"><input value={accountName} onChange={e=>setAccountName(e.target.value)}/></Field><Field label="Account type"><select value={accountType} onChange={e=>setAccountType(e.target.value as AssetAccount['type'])}>{(['BROKERAGE','CRYPTO_EXCHANGE','WALLET','PROPERTY','CUSTODIAN','BANK','OTHER'] as const).map(t=><option key={t} value={t}>{pretty(t)}</option>)}</select></Field><Field label="Institution"><input value={institution} onChange={e=>setInstitution(e.target.value)}/></Field><button className="button primary" disabled={!accountName.trim()} onClick={()=>{const account:AssetAccount={id:crypto.randomUUID(),name:accountName.trim(),type:accountType,institution,country:countryName(entity.country),currency:entity.currency,active:true};onAddAccount(account);setDraft({...draft,accountId:account.id,exchange:account.name,statementId:undefined,statementReference:'',toAccountId:undefined});setNewAccount(false);setAccountName('');setInstitution('')}}>Save Account</button></div>}
          {newStatement&&draft.accountId&&<div className="field-grid four"><Field label="Statement reference *"><input value={statementName} onChange={e=>setStatementName(e.target.value)}/></Field><Field label="Statement date *"><input type="date" value={statementDate} onChange={e=>setStatementDate(e.target.value)}/></Field><button className="button primary" disabled={!statementName.trim()||!statementDate} onClick={()=>{const statement:StatementRecord={id:crypto.randomUUID(),accountId:draft.accountId!,statementDate,reference:statementName.trim()};onAddStatement(statement);setDraft({...draft,statementId:statement.id,statementReference:statement.reference});setNewStatement(false);setStatementName('')}}>Save Statement</button></div>}
          <div className="field-grid dense-six">
            <Field label="Asset Account / Custodian"><select value={draft.accountId ?? ''} onChange={(event) => { const account = accounts.find((candidate) => candidate.id === event.target.value); setDraft({ ...draft, accountId: event.target.value || undefined, exchange: account?.name ?? '', statementId:undefined,statementReference:'',toAccountId:draft.toAccountId===event.target.value?undefined:draft.toAccountId });setNewStatement(false); }}><option value="">Unassigned / legacy</option>{accounts.filter((account) => account.active).map((account) => <option key={account.id} value={account.id}>{account.name} · {account.institution || pretty(account.type)}</option>)}</select></Field>
            {draft.action === 'TRANSFER' && <Field label="Destination Account *"><select value={draft.toAccountId ?? ''} onChange={(event) => setDraft({ ...draft, toAccountId: event.target.value || undefined })}><option value="">Choose destination</option>{accounts.filter((account) => account.active && account.id !== draft.accountId).map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></Field>}
            <Field label="Linked Statement"><select disabled={!draft.accountId} value={draft.statementId ?? ''} onChange={(event) => { const statement = statements.find((candidate) => candidate.id === event.target.value); setDraft({ ...draft, statementId: event.target.value || undefined, statementReference: statement?.reference ?? '' }); }}><option value="">No statement link</option>{statements.filter((statement) => statement.accountId === draft.accountId).sort((a,b) => b.statementDate.localeCompare(a.statementDate)).map((statement) => <option key={statement.id} value={statement.id}>{statement.statementDate} · {statement.reference}</option>)}</select></Field>
            <Field label="Transaction Reference"><input value={draft.transactionReference ?? ''} onChange={(event) => setDraft({ ...draft, transactionReference: event.target.value })} /></Field>
            <Field label="Broker / Exchange (optional)"><input value={draft.exchange ?? ''} onChange={(event) => setDraft({ ...draft, exchange: event.target.value })} /></Field>
            <Field label="Wallet (optional)"><input value={draft.wallet ?? ''} onChange={(event) => setDraft({ ...draft, wallet: event.target.value })} /></Field>
            <Field label="Statement Reference"><input value={draft.statementReference ?? ''} onChange={(event) => setDraft({ ...draft, statementReference: event.target.value })} /></Field>
            <Field label="Notes"><input value={draft.notes ?? ''} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></Field>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="button primary" onClick={add}>Add Transaction</button>
          <button type="button" className="button secondary" onClick={() => setDraft(emptyTransaction(draft.currency))}>Clear Form</button>
        </div>
      </div>

      <div className="panel">
        <div className="table-toolbar">
          <div>
            <h2>Transaction register</h2>
            <p>{filteredRows.length} of {rows.length} transaction(s) shown</p>
          </div>
          <div className="filter-row">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code, description, source..." />
            <select value={actionFilter} onChange={(event) => setActionFilter(event.target.value)}><option value="ALL">All actions</option>{actions.map((action) => <option value={action} key={action}>{pretty(action)}</option>)}</select>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="ALL">All categories</option>{categories.map((category) => <option value={category} key={category}>{pretty(category)}</option>)}</select>
            <button type="button" className={showColumnSettings ? 'button secondary small active-view-button' : 'button secondary small'} onClick={() => setShowColumnSettings((current) => !current)}>Columns · {visibleColumns.length}</button>
          </div>
        </div>

        {showColumnSettings && (
          <div className="column-settings-panel">
            <div className="column-settings-heading">
              <div>
                <strong>Transaction register columns</strong>
                <span>Choose what appears in the table. This only changes the view; no transaction data is removed.</span>
              </div>
              <div className="column-settings-actions">
                <button type="button" className="button secondary small" onClick={() => setVisibleColumns([...defaultTransactionColumns])}>Default</button>
                <button type="button" className="button secondary small" onClick={() => setVisibleColumns(transactionColumnOptions.map((option) => option.key))}>Show All</button>
              </div>
            </div>
            <div className="column-checkbox-grid">
              {transactionColumnOptions.map((option) => (
                <label className="column-checkbox" key={option.key}>
                  <input type="checkbox" checked={visibleColumns.includes(option.key)} onChange={() => toggleColumn(option.key)} />
                  <span><b>{option.label}</b><small>{option.detail}</small></span>
                </label>
              ))}
            </div>
            <div className="column-default-note"><b>Default:</b> Date | Action | Category | Asset Code | Quantity | Price | Fees | Account | Statement</div>
          </div>
        )}

        <TransactionTable rows={filteredRows} visibleColumns={visibleColumns} onDelete={onDelete} onDuplicate={onDuplicate} accounts={accounts} statements={statements} />
      </div>
    </Page>
  );
}

/** Spreadsheet import wizard with mandatory heading mapping, normalization, validation, and duplicate checks. */
function Importer({
  entity,
  existing,
  accounts,
  statements,
  onImport
}: {
  entity: EntityProfile;
  existing: Transaction[];
  accounts: AssetAccount[];
  statements: StatementRecord[];
  onImport: (rows: Transaction[]) => void;
}) {
  const [rawRows, setRawRows] = useState<ImportRow[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ImportMap>(blankMap);
  const [confirmed, setConfirmed] = useState(false);
  const [category, setCategory] = useState<AssetCategory>('SHARES');
  const [fileName, setFileName] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [readError, setReadError] = useState('');

  const normalizedRows = useMemo(
    () => normalizeImportRows(rawRows, mapping, category, entity.currency, fileName, accounts, statements),
    [rawRows, mapping, category, entity.currency, fileName, accounts, statements]
  );
  const rowErrors = useMemo(
    () => normalizedRows.map((transaction) => validateTransaction(transaction)),
    [normalizedRows]
  );
  const duplicateRows = useMemo(
    () => new Set(findDuplicateTransactions(existing, normalizedRows)),
    [existing, normalizedRows]
  );
  const validRows = normalizedRows.filter((_, index) => rowErrors[index].length === 0);
  const errorCount = rowErrors.reduce((total, errors) => total + (errors.length > 0 ? 1 : 0), 0);
  const requiredMapped = Boolean(mapping.date && mapping.action && mapping.shareCode && mapping.quantity);

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    setReadError('');
    try {
      const data = await selected.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array', cellDates: true });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) throw new Error('The workbook does not contain a worksheet.');
      const worksheet = workbook.Sheets[firstSheetName];
      const parsed = XLSX.utils.sheet_to_json<ImportRow>(worksheet, { defval: '' });
      if (parsed.length === 0) throw new Error('The selected worksheet does not contain transaction rows.');
      const foundHeaders = Object.keys(parsed[0]);
      setFileName(selected.name);
      setRawRows(parsed);
      setHeaders(foundHeaders);
      setMapping(autoMap(foundHeaders));
      setConfirmed(false);
      setStep(2);
    } catch (error) {
      setReadError(errorText(error));
      setRawRows([]);
      setHeaders([]);
    }
  }

  function importValidatedRows() {
    if (!confirmed || !requiredMapped || errorCount > 0 || duplicateRows.size > 0) return;
    onImport(validRows);
  }

  return (
    <Page>
      <PageTitle title="Excel / CSV Import" subtitle="Every import follows three steps: choose the file, match headings, and review normalized transactions." />

      <div className="import-steps">
        <StepButton number="1" title="Choose file" active={step === 1} complete={rawRows.length > 0} onClick={() => setStep(1)} />
        <StepButton number="2" title="Match headings" active={step === 2} complete={confirmed && requiredMapped} onClick={() => rawRows.length > 0 && setStep(2)} />
        <StepButton number="3" title="Validate and import" active={step === 3} complete={false} onClick={() => rawRows.length > 0 && setStep(3)} />
      </div>

      {step === 1 && (
        <div className="panel import-panel">
          <PanelHeading title="Choose transaction file" subtitle="CGT Desk reads the first worksheet in XLSX or XLS files and supports standard CSV files." />
          <div className="field-grid two">
            <Field label="Default asset category">
              <select value={category} onChange={(event) => setCategory(event.target.value as AssetCategory)}>
                {categories.map((item) => <option key={item} value={item}>{pretty(item)}</option>)}
              </select>
            </Field>
            <Field label="Excel or CSV file *">
              <input type="file" accept=".xlsx,.xls,.csv" onChange={(event) => void chooseFile(event)} />
            </Field>
          </div>
          <InlineHelp><b>Share / Asset Code is mandatory.</b> The spreadsheet must contain a column that can be mapped to a ticker, symbol, coin, token, property code, or other unique asset code.</InlineHelp>
          {readError && <Alert tone="error" title="Unable to read file" text={readError} />}
          {rawRows.length > 0 && <button className="button primary" onClick={() => setStep(2)}>Continue to Heading Matching</button>}
        </div>
      )}

      {step === 2 && (
        <div className="panel import-panel">
          <PanelHeading title="Match spreadsheet headings" subtitle="Automatic matches are suggestions only. Review every field and confirm the mapping before continuing." />
          <div className="import-file-summary"><strong>{fileName}</strong><span>{rawRows.length} row(s) · {headers.length} heading(s)</span></div>
          <div className="mapping-grid">
            {(Object.keys(mapping) as FieldKey[]).map((field) => (
              <label key={field} className={['date', 'action', 'shareCode', 'quantity'].includes(field) && !mapping[field] ? 'mapping-field missing' : 'mapping-field'}>
                <span>{importLabels[field]}</span>
                <select value={mapping[field]} onChange={(event) => { setMapping({ ...mapping, [field]: event.target.value }); setConfirmed(false); }}>
                  <option value="">Not mapped</option>
                  {headers.map((header) => <option key={header} value={header}>{header}</option>)}
                </select>
              </label>
            ))}
          </div>

          <div className="live-mapping-preview">
            <div className="live-mapping-preview-heading">
              <div>
                <strong>Live mapped preview</strong>
                <span>Changes instantly when any heading above is changed. Review the first {Math.min(10, normalizedRows.length)} row(s) before confirming the mapping.</span>
              </div>
              <span className="live-preview-badge">LIVE</span>
            </div>
            <ImportMappingPreview rows={normalizedRows.slice(0, 10)} errors={rowErrors.slice(0, 10)} mapping={mapping} />
          </div>

          <label className="confirmation-box">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            <span><b>I reviewed every heading.</b> I confirm that dates, actions, mandatory asset codes, quantities, values, fees, and crypto swap fields are mapped correctly.</span>
          </label>
          <div className="form-actions">
            <button className="button secondary" onClick={() => setStep(1)}>Back</button>
            <button className="button primary" disabled={!confirmed || !requiredMapped} onClick={() => setStep(3)}>Review Normalized Transactions</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="content-stack">
          <div className="panel">
            <PanelHeading title="Import validation summary" subtitle="The import remains blocked until required mappings, row validation, and duplicate review all pass." />
            <div className="metric-grid compact">
              <Metric title="Spreadsheet Rows" value={String(rawRows.length)} hint={fileName} />
              <Metric title="Valid Rows" value={String(validRows.length)} hint="Ready to import" />
              <Metric title="Rows with Errors" value={String(errorCount)} hint="Must be corrected" tone={errorCount > 0 ? 'danger' : 'normal'} />
              <Metric title="Possible Duplicates" value={String(duplicateRows.size)} hint="Existing file comparison" tone={duplicateRows.size > 0 ? 'warning' : 'normal'} />
            </div>
            {errorCount > 0 && <Alert tone="error" title="Validation errors found" text="Review the normalized preview below. Use Back to Mapping to correct a heading; the live preview refreshes immediately without reloading the spreadsheet." />}
            {duplicateRows.size > 0 && <Alert tone="warning" title="Possible duplicate transactions" text={[...duplicateRows].slice(0, 5).join(' · ')} />}
          </div>

          <div className="panel">
            <PanelHeading title="Normalized transaction preview" subtitle={`Showing the first ${Math.min(25, normalizedRows.length)} normalized row(s), including validation results.`} />
            <ImportReviewTable rows={normalizedRows.slice(0, 25)} errors={rowErrors.slice(0, 25)} />
          </div>

          <div className="sticky-action-bar">
            <div><strong>{validRows.length} transaction(s) ready</strong><span>A pre-import backup will be created before the file changes.</span></div>
            <div className="form-actions"><button className="button secondary" onClick={() => setStep(2)}>Back to Mapping</button><button className="button primary" disabled={!confirmed || !requiredMapped || errorCount > 0 || duplicateRows.size > 0} onClick={importValidatedRows}>Import Validated Transactions</button></div>
          </div>
        </div>
      )}
    </Page>
  );
}

/** Bulk FY-end valuation editor for every open asset code on one screen. */
function YearEndValues({ file, onSave }: { file: AppFile; onSave: (valuations: Valuation[]) => void }) {
  const years = useMemo(() => availableYears(file.transactions, file.entity), [file.transactions, file.entity]);
  const [year, setYear] = useState(years[0] ?? file.entity.taxYearLabel);
  const [defaultSource, setDefaultSource] = useState('Year-end broker / exchange statement');
  const [savedMessage, setSavedMessage] = useState('');
  const range = useMemo(() => taxYearRange(year, file.entity), [year, file.entity]);
  const calculation = useMemo(() => {
    const matchingEnd = file.entity.country === 'UK' ? addDaysLocal(range.end, 30) : range.end;
    return calculateMatchesSafe(file.transactions.filter((transaction) => transaction.date <= matchingEnd), file.entity.country);
  }, [file.transactions, file.entity.country, range.end]);
  const closingTransactions = useMemo(() => file.transactions.filter((transaction) => transaction.date <= range.end), [file.transactions, range.end]);
  const closingMatches = useMemo(() => calculation.matches.filter((match) => match.sellDate <= range.end), [calculation.matches, range.end]);
  const closingHoldings = useMemo(() => calculateHoldings(closingTransactions, closingMatches, file.valuations, range.end, file.accounts), [closingTransactions, closingMatches, file.valuations, range.end, file.accounts]);
  const locations = useMemo(() => calculateAssetLocations(closingTransactions, file.accounts, range.end), [closingTransactions, file.accounts, range.end]);
  const [drafts, setDrafts] = useState<Record<string, { price: number; totalValue: number; source: string; notes: string; accountId: string; statementId: string }>>({});

  useEffect(() => {
    const next: Record<string, { price: number; totalValue: number; source: string; notes: string; accountId: string; statementId: string }> = {};
    for (const holding of closingHoldings) {
      const exact = file.valuations.find((valuation) => valuation.date === range.end && valuation.shareCode.toUpperCase() === holding.code);
      const position = locations.find((location) => location.code === holding.code);
      const accountId = exact?.accountId || position?.accountId || '';
      const statement = file.statements
        .filter((candidate) => candidate.accountId === accountId && candidate.statementDate <= range.end)
        .sort((a, b) => b.statementDate.localeCompare(a.statementDate))[0];
      next[holding.code] = {
        price: exact?.price ?? 0,
        totalValue: exact?.totalValue ?? (exact?.price ? holding.quantity * exact.price : 0),
        source: exact?.source ?? defaultSource,
        notes: exact?.notes ?? '',
        accountId,
        statementId: exact?.statementId || statement?.id || ''
      };
    }
    setDrafts(next);
    setSavedMessage('');
  }, [year, range.end, file.valuations, file.accounts, file.statements, closingHoldings.length]);

  const valued = closingHoldings.filter((holding) => {
    const row = drafts[holding.code];
    return Boolean(row && (row.totalValue > 0 || row.price > 0));
  }).length;

  function updateRow(code: string, patch: Partial<{ price: number; totalValue: number; source: string; notes: string; accountId: string; statementId: string }>) {
    setDrafts((current) => ({ ...current, [code]: { ...(current[code] ?? { price: 0, totalValue: 0, source: defaultSource, notes: '', accountId: '', statementId: '' }), ...patch } }));
  }

  function saveAll() {
    const valuations: Valuation[] = [];
    for (const holding of closingHoldings) {
      const row = drafts[holding.code];
      if (!row || (row.price <= 0 && row.totalValue <= 0)) continue;
      const total = row.totalValue > 0 ? row.totalValue : holding.quantity * row.price;
      const price = row.price > 0 ? row.price : (holding.quantity ? total / holding.quantity : 0);
      valuations.push({
        id: crypto.randomUUID(),
        date: range.end,
        shareCode: holding.code,
        category: holding.category,
        price,
        totalValue: total,
        currency: file.entity.currency,
        source: row.source.trim() || defaultSource,
        accountId: row.accountId || undefined,
        statementId: row.statementId || undefined,
        notes: row.notes.trim() || undefined
      });
    }
    onSave(valuations);
    setSavedMessage(`${valuations.length} year-end value(s) saved for ${range.end}.`);
  }

  return <Page>
    <PageTitle title="Year-End Market Values" subtitle="Enter the year-end value for every Share / Asset Code on one screen. The selected financial year controls the exact valuation date used by reports." />
    <div className="panel bulk-valuation-header">
      <div className="field-grid four">
        <Field label="Tax / Financial Year"><select value={year} onChange={(event) => setYear(event.target.value)}>{years.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Year-End Date"><input value={range.end} readOnly /></Field>
        <Field label="Default Source"><input value={defaultSource} onChange={(event) => setDefaultSource(event.target.value)} /></Field>
        <Field label="Progress"><input value={`${valued} of ${closingHoldings.length} valued`} readOnly /></Field>
      </div>
      <div className="form-actions">
        <button type="button" className="button secondary" onClick={() => setDrafts((current) => Object.fromEntries(Object.entries(current).map(([code, row]) => [code, { ...row, source: defaultSource }]))) }>Apply Source to All</button>
        <button type="button" className="button primary" disabled={closingHoldings.length === 0 || valued === 0} onClick={saveAll}>Save All Year-End Values</button>
      </div>
      {savedMessage && <InlineHelp><b>{savedMessage}</b> Reports will use these values for the selected year end.</InlineHelp>}
    </div>

    <div className="panel">
      <PanelHeading title="Bulk year-end valuation grid" subtitle="Enter unit price, total market value, or both. If only total value is entered, CGT Desk derives a unit price for the valuation record." />
      {closingHoldings.length === 0 ? <EmptyState title="No open holdings" text="There are no open assets at this financial-year end." /> : <div className="table-wrap bulk-edit-table"><table>
        <thead><tr><th>Status</th><th>Asset Code</th><th>Category</th><th>Where Held</th><th className="number">Quantity</th><th className="number">Cost Basis</th><th className="number">Unit Price</th><th className="number">Total Market Value</th><th className="number">Unrealized Gain/(Loss)</th><th>Account</th><th>Statement</th><th>Source / Notes</th></tr></thead>
        <tbody>{closingHoldings.map((holding) => {
          const row = drafts[holding.code] ?? { price: 0, totalValue: 0, source: defaultSource, notes: '', accountId: '', statementId: '' };
          const positions = locations.filter((location) => location.code === holding.code);
          const locationText = positions.length ? positions.map((position) => `${position.accountName}: ${num(position.quantity)}`).join(' · ') : 'Unassigned';
          const total = row.totalValue > 0 ? row.totalValue : holding.quantity * row.price;
          const statements = file.statements.filter((statement) => !row.accountId || statement.accountId === row.accountId).sort((a,b) => b.statementDate.localeCompare(a.statementDate));
          return <tr key={holding.code} className={total > 0 ? '' : 'valuation-missing-row'}>
            <td><StatusPill status={total > 0 ? 'Ready' : 'Missing'} good={total > 0} /></td>
            <td><b>{holding.code}</b></td><td>{pretty(holding.category)}</td><td className="location-cell">{locationText}</td><td className="number">{num(holding.quantity)}</td><td className="number">{money(holding.costBasis, file.entity.currency)}</td>
            <td className="number input-cell"><input aria-label={`${holding.code} unit price`} type="number" step="any" value={row.price || ''} onChange={(event) => { const price = numberInput(event.target.value); updateRow(holding.code, { price, totalValue: price > 0 ? holding.quantity * price : row.totalValue }); }} /></td>
            <td className="number input-cell"><input aria-label={`${holding.code} total market value`} type="number" step="any" value={row.totalValue || ''} onChange={(event) => { const totalValue = numberInput(event.target.value); updateRow(holding.code, { totalValue, price: totalValue > 0 && holding.quantity ? totalValue / holding.quantity : row.price }); }} /></td>
            <td className="number"><b>{money(total - holding.costBasis, file.entity.currency)}</b></td>
            <td className="input-cell"><select value={row.accountId} onChange={(event) => updateRow(holding.code, { accountId: event.target.value, statementId: '' })}><option value="">Unassigned</option>{file.accounts.filter((account) => account.active).map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></td>
            <td className="input-cell"><select value={row.statementId} onChange={(event) => updateRow(holding.code, { statementId: event.target.value })}><option value="">No statement</option>{statements.map((statement) => <option key={statement.id} value={statement.id}>{statement.statementDate} · {statement.reference}</option>)}</select></td>
            <td className="stacked-inputs"><input value={row.source} onChange={(event) => updateRow(holding.code, { source: event.target.value })} placeholder="Valuation source" /><input value={row.notes} onChange={(event) => updateRow(holding.code, { notes: event.target.value })} placeholder="Notes" /></td>
          </tr>;
        })}</tbody>
      </table></div>}
    </div>
  </Page>;
}

/** Account/statement register used to prove where assets are held and support reconciliations. */
function AccountsStatements({
  file,
  onAddAccount,
  onAddStatement,
  onAssignTransaction
}: {
  file: AppFile;
  onAddAccount: (account: AssetAccount) => void;
  onAddStatement: (statement: StatementRecord) => void;
  onAssignTransaction: (transactionId: string, accountId: string, statementId: string) => void;
}) {
  const [account, setAccount] = useState<AssetAccount>({ id: crypto.randomUUID(), name: '', type: 'BROKERAGE', institution: '', country: countryName(file.entity.country), currency: file.entity.currency, active: true, accountNumberMasked: '', notes: '' });
  const [statement, setStatement] = useState<StatementRecord>({ id: crypto.randomUUID(), accountId: '', statementDate: new Date().toISOString().slice(0, 10), periodStart: '', periodEnd: '', reference: '', notes: '' });
  const locations = useMemo(() => calculateAssetLocations(file.transactions, file.accounts), [file.transactions, file.accounts]);
  const unassigned = file.transactions.filter((transaction) => !transaction.accountId);
  const accountSummary = file.accounts.map((item) => {
    const accountLocations = locations.filter((location) => location.accountId === item.id || (!location.accountId && location.accountName === item.name));
    const latestStatement = file.statements.filter((record) => record.accountId === item.id).sort((a,b) => b.statementDate.localeCompare(a.statementDate))[0];
    return { Account: item.name, Type: pretty(item.type), Institution: item.institution, AccountNumber: item.accountNumberMasked || '', Currency: item.currency, Assets: accountLocations.length, LatestStatement: latestStatement?.statementDate ?? 'None', StatementReference: latestStatement?.reference ?? '', Status: item.active ? 'Active' : 'Inactive' };
  });

  return <Page>
    <PageTitle title="Accounts & Statements" subtitle="Track exactly where each asset is held and link transactions, year-end values, reconciliations, and source statements to the correct account." />
    <div className="two-column-layout account-layout">
      <div className="content-stack">
        <div className="panel form-panel">
          <PanelHeading title="Add asset account" subtitle="Create brokerage, crypto exchange, wallet, property, custodian, bank, or other investment locations." />
          <div className="field-grid four">
            <Field label="Account Name *"><input value={account.name} onChange={(event) => setAccount({ ...account, name: event.target.value })} placeholder="Fidelity Brokerage 1234" /></Field>
            <Field label="Account Type"><select value={account.type} onChange={(event) => setAccount({ ...account, type: event.target.value as AssetAccount['type'] })}>{(['BROKERAGE','CRYPTO_EXCHANGE','WALLET','PROPERTY','CUSTODIAN','BANK','OTHER'] as const).map((type) => <option key={type} value={type}>{pretty(type)}</option>)}</select></Field>
            <Field label="Institution"><input value={account.institution} onChange={(event) => setAccount({ ...account, institution: event.target.value })} placeholder="Fidelity, Coinbase, Ledger..." /></Field>
            <Field label="Account Number / Last 4"><input value={account.accountNumberMasked ?? ''} onChange={(event) => setAccount({ ...account, accountNumberMasked: event.target.value })} placeholder="••••1234" /></Field>
            <Field label="Country"><input value={account.country} onChange={(event) => setAccount({ ...account, country: event.target.value })} /></Field>
            <Field label="Currency"><input value={account.currency} onChange={(event) => setAccount({ ...account, currency: event.target.value.toUpperCase() })} /></Field>
            <Field label="Notes" wide><input value={account.notes ?? ''} onChange={(event) => setAccount({ ...account, notes: event.target.value })} /></Field>
          </div>
          <button className="button primary" disabled={!account.name.trim()} onClick={() => { onAddAccount({ ...account, id: crypto.randomUUID(), name: account.name.trim() }); setAccount({ ...account, id: crypto.randomUUID(), name: '', institution: '', accountNumberMasked: '', notes: '' }); }}>Add Account</button>
        </div>
        <div className="panel">
          <PanelHeading title="Account register" subtitle={`${file.accounts.length} account(s). These account records drive the asset-location and statement reports.`} />
          <SimpleTable rows={accountSummary} />
        </div>
      </div>

      <div className="content-stack">
        <div className="panel form-panel">
          <PanelHeading title="Add statement" subtitle="Create a statement record so transactions and reconciliations can be traced to a specific monthly, quarterly, or year-end statement." />
          <div className="field-grid two">
            <Field label="Account *"><select value={statement.accountId} onChange={(event) => setStatement({ ...statement, accountId: event.target.value })}><option value="">Choose account</option>{file.accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
            <Field label="Statement Date *"><input type="date" value={statement.statementDate} onChange={(event) => setStatement({ ...statement, statementDate: event.target.value })} /></Field>
            <Field label="Period Start"><input type="date" value={statement.periodStart ?? ''} onChange={(event) => setStatement({ ...statement, periodStart: event.target.value })} /></Field>
            <Field label="Period End"><input type="date" value={statement.periodEnd ?? ''} onChange={(event) => setStatement({ ...statement, periodEnd: event.target.value })} /></Field>
            <Field label="Statement Reference *" wide><input value={statement.reference} onChange={(event) => setStatement({ ...statement, reference: event.target.value })} placeholder="2026-12 Fidelity Year-End Statement" /></Field>
            <Field label="Notes" wide><input value={statement.notes ?? ''} onChange={(event) => setStatement({ ...statement, notes: event.target.value })} /></Field>
          </div>
          <button className="button primary" disabled={!statement.accountId || !statement.reference.trim()} onClick={() => { onAddStatement({ ...statement, id: crypto.randomUUID(), reference: statement.reference.trim() }); setStatement({ ...statement, id: crypto.randomUUID(), reference: '', notes: '' }); }}>Add Statement</button>
        </div>
        <div className="panel">
          <PanelHeading title="Statement register" subtitle={`${file.statements.length} statement(s) available for transaction, valuation, and reconciliation linking.`} />
          <SimpleTable rows={file.statements.slice().sort((a,b) => b.statementDate.localeCompare(a.statementDate)).map((row) => ({ Date: row.statementDate, Account: file.accounts.find((account) => account.id === row.accountId)?.name ?? 'Unknown', Period: row.periodStart || row.periodEnd ? `${row.periodStart || '—'} to ${row.periodEnd || '—'}` : '', Reference: row.reference, Notes: row.notes ?? '' }))} />
        </div>
      </div>
    </div>

    <div className="panel">
      <PanelHeading title="Where are my assets?" subtitle="Current tracked quantity by Share / Asset Code and account. Link a statement and reconcile it to prove the balance shown by the custodian." />
      <SimpleTable rows={locations.map((position) => {
        const latestStatement = file.statements.filter((row) => row.accountId === position.accountId).sort((a,b) => b.statementDate.localeCompare(a.statementDate))[0];
        const reconciliation = file.reconciliations.filter((row) => row.accountId === position.accountId && row.shareCode === position.code).sort((a,b) => b.date.localeCompare(a.date))[0];
        return { Account: position.accountName, Asset: position.code, Category: pretty(position.category), Quantity: position.quantity, LastActivity: position.lastTransactionDate, LatestStatement: latestStatement?.statementDate ?? 'None', StatementReference: latestStatement?.reference ?? '', Reconciliation: reconciliation ? (reconciliation.resolved ? 'Reconciled' : 'Difference') : 'Not reconciled', Transactions: position.transactionCount };
      })} />
    </div>

    {unassigned.length > 0 && <div className="panel">
      <PanelHeading title="Link unassigned transactions" subtitle={`${unassigned.length} transaction(s) are not linked to an account. Assign them here so asset-location reports can trace the balances to statements.`} />
      <div className="assignment-list">{unassigned.slice(0, 100).map((transaction) => <TransactionAccountAssignment key={transaction.id} transaction={transaction} accounts={file.accounts} statements={file.statements} onAssign={onAssignTransaction} />)}</div>
      {unassigned.length > 100 && <InlineHelp>Showing the first 100 unassigned transactions. Link these first, then the next set will appear.</InlineHelp>}
    </div>}
  </Page>;
}

function TransactionAccountAssignment({ transaction, accounts, statements, onAssign }: { transaction: Transaction; accounts: AssetAccount[]; statements: StatementRecord[]; onAssign: (transactionId: string, accountId: string, statementId: string) => void }) {
  const [accountId, setAccountId] = useState('');
  const [statementId, setStatementId] = useState('');
  const availableStatements = statements.filter((statement) => !accountId || statement.accountId === accountId).sort((a,b) => b.statementDate.localeCompare(a.statementDate));
  return <div className="assignment-row">
    <div><b>{transaction.shareCode}</b><span>{transaction.date} · {pretty(transaction.action)} · {transaction.exchange || transaction.wallet || transaction.source || 'Unassigned'}</span></div>
    <select value={accountId} onChange={(event) => { setAccountId(event.target.value); setStatementId(''); }}><option value="">Choose account</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select>
    <select value={statementId} onChange={(event) => setStatementId(event.target.value)}><option value="">No statement</option>{availableStatements.map((statement) => <option key={statement.id} value={statement.id}>{statement.statementDate} · {statement.reference}</option>)}</select>
    <button className="button secondary small" disabled={!accountId} onClick={() => onAssign(transaction.id, accountId, statementId)}>Link</button>
  </div>;
}

/** Historical valuation register for individual asset values outside the bulk year-end workflow. */
function Valuations({
  rows,
  holdings,
  currency,
  accounts,
  statements,
  onAdd
}: {
  rows: Valuation[];
  holdings: Holding[];
  currency: string;
  accounts: AssetAccount[];
  statements: StatementRecord[];
  onAdd: (valuation: Valuation) => void;
}) {
  const [valuation, setValuation] = useState<Valuation>({
    id: crypto.randomUUID(),
    date: new Date().toISOString().slice(0, 10),
    shareCode: '',
    category: 'SHARES',
    price: 0,
    currency,
    source: 'Year-end market price'
  });

  return (
    <Page>
      <PageTitle title="Market Values" subtitle="Preserve historical share prices, crypto values, and property valuations by date and source." />
      <div className="panel form-panel">
        <PanelHeading title="Add valuation" subtitle="Use unit price for shares and crypto. Use total value for a property or another non-unit asset." />
        <div className="field-grid four">
          <Field label="Valuation Date *"><input type="date" value={valuation.date} onChange={(event) => setValuation({ ...valuation, date: event.target.value })} /></Field>
          <Field label="Asset Code *"><input list="holding-codes" value={valuation.shareCode} onChange={(event) => setValuation({ ...valuation, shareCode: event.target.value.toUpperCase() })} /><datalist id="holding-codes">{holdings.map((holding) => <option key={holding.code}>{holding.code}</option>)}</datalist></Field>
          <Field label="Category"><select value={valuation.category} onChange={(event) => setValuation({ ...valuation, category: event.target.value as AssetCategory })}>{categories.map((category) => <option key={category} value={category}>{pretty(category)}</option>)}</select></Field>
          <Field label="Currency"><input value={valuation.currency} onChange={(event) => setValuation({ ...valuation, currency: event.target.value.toUpperCase() })} /></Field>
          <Field label="Unit Price"><input type="number" step="any" value={valuation.price} onChange={(event) => setValuation({ ...valuation, price: numberInput(event.target.value) })} /></Field>
          <Field label="Total Value"><input type="number" step="any" value={valuation.totalValue ?? 0} onChange={(event) => setValuation({ ...valuation, totalValue: numberInput(event.target.value) })} /></Field>
          <Field label="Account"><select value={valuation.accountId ?? ''} onChange={(event) => setValuation({ ...valuation, accountId: event.target.value || undefined, statementId: undefined })}><option value="">Unassigned</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></Field>
          <Field label="Statement"><select value={valuation.statementId ?? ''} onChange={(event) => setValuation({ ...valuation, statementId: event.target.value || undefined })}><option value="">No statement</option>{statements.filter((statement) => !valuation.accountId || statement.accountId === valuation.accountId).sort((a,b) => b.statementDate.localeCompare(a.statementDate)).map((statement) => <option key={statement.id} value={statement.id}>{statement.statementDate} · {statement.reference}</option>)}</select></Field>
          <Field label="Valuation Source *" wide><input value={valuation.source} onChange={(event) => setValuation({ ...valuation, source: event.target.value })} placeholder="Broker statement, exchange statement, appraisal..." /></Field>
          <Field label="Notes" wide><input value={valuation.notes ?? ''} onChange={(event) => setValuation({ ...valuation, notes: event.target.value })} /></Field>
        </div>
        <button className="button primary" disabled={!valuation.shareCode.trim() || !valuation.source.trim() || (!valuation.price && !valuation.totalValue)} onClick={() => {
          onAdd({ ...valuation, id: crypto.randomUUID(), shareCode: valuation.shareCode.trim().toUpperCase() });
          setValuation({ ...valuation, id: crypto.randomUUID(), shareCode: '', price: 0, totalValue: 0, notes: '' });
        }}>Add Valuation</button>
      </div>
      <div className="panel">
        <PanelHeading title="Valuation register" subtitle={`${rows.length} historical valuation record(s). Reports use the latest value on or before the selected year end.`} />
        <SimpleTable rows={rows.map((row) => ({ Date: row.date, Asset: row.shareCode, Category: pretty(row.category), UnitPrice: money(row.price, row.currency), TotalValue: row.totalValue ? money(row.totalValue, row.currency) : '', Currency: row.currency, Account: accounts.find((account) => account.id === row.accountId)?.name ?? '', Statement: statements.find((statement) => statement.id === row.statementId)?.reference ?? '', Source: row.source, Notes: row.notes ?? '' }))} />
      </div>
    </Page>
  );
}

/** Compare calculated holdings to account statements and record unresolved differences. */
function Reconcile({
  holdings,
  rows,
  onAdd,
  currency,
  accounts,
  statements,
  transactions
}: {
  holdings: Holding[];
  rows: Reconciliation[];
  onAdd: (reconciliation: Reconciliation) => void;
  currency: string;
  accounts: AssetAccount[];
  statements: StatementRecord[];
  transactions: Transaction[];
}) {
  const [code, setCode] = useState('');
  const [quantity, setQuantity] = useState(0);
  const [value, setValue] = useState(0);
  const [accountId, setAccountId] = useState('');
  const [statementId, setStatementId] = useState('');
  const [explanation, setExplanation] = useState('');
  const holding = holdings.find((candidate) => candidate.code === code);
  const location = calculateAssetLocations(transactions, accounts).find((position) => position.code === code && (!accountId || position.accountId === accountId));
  const selectedAccount = accounts.find((candidate) => candidate.id === accountId);
  const selectedStatement = statements.find((candidate) => candidate.id === statementId);

  return (
    <Page>
      <PageTitle title="Reconciliation Center" subtitle="Compare CGT Desk quantities and values with broker, wallet, exchange, or property statements." />
      <div className="panel form-panel">
        <PanelHeading title="Add reconciliation" subtitle="Differences remain open until the calculated and statement balances agree or an explanation is documented." />
        <div className="field-grid four">
          <Field label="Account *"><select value={accountId} onChange={(event) => { setAccountId(event.target.value); setStatementId(''); }}><option value="">Choose account</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></Field>
          <Field label="Statement"><select value={statementId} onChange={(event) => setStatementId(event.target.value)}><option value="">No statement link</option>{statements.filter((statement) => !accountId || statement.accountId === accountId).sort((a,b) => b.statementDate.localeCompare(a.statementDate)).map((statement) => <option key={statement.id} value={statement.id}>{statement.statementDate} · {statement.reference}</option>)}</select></Field>
          <Field label="Asset Code *"><select value={code} onChange={(event) => setCode(event.target.value)}><option value="">Choose asset</option>{holdings.map((item) => <option key={item.code}>{item.code}</option>)}</select></Field>
          <Field label="Statement Quantity"><input type="number" step="any" value={quantity} onChange={(event) => setQuantity(numberInput(event.target.value))} /></Field>
          <Field label="Statement Value"><input type="number" step="any" value={value} onChange={(event) => setValue(numberInput(event.target.value))} /></Field>
          <Field label="Explanation / Review Note" wide><input value={explanation} onChange={(event) => setExplanation(event.target.value)} /></Field>
        </div>
        {holding && <InlineHelp><b>CGT Desk balance:</b> {location ? `${num(location.quantity)} units in ${location.accountName}` : `${num(holding.quantity)} total units`} with total calculated value of <b>{money(holding.marketValue, currency)}</b>. {selectedStatement ? `Statement: ${selectedStatement.reference}.` : ''}</InlineHelp>}
        <button className="button primary" disabled={!holding || !accountId} onClick={() => holding && onAdd({
          id: crypto.randomUUID(),
          date: new Date().toISOString().slice(0, 10),
          account: selectedAccount?.name ?? 'Unassigned',
          accountId,
          statementId: statementId || undefined,
          shareCode: holding.code,
          calculatedQuantity: location?.quantity ?? holding.quantity,
          statementQuantity: quantity,
          calculatedValue: holding.marketValue,
          statementValue: value,
          explanation,
          resolved: Math.abs((location?.quantity ?? holding.quantity) - quantity) < 0.00000001 && Math.abs(holding.marketValue - value) < 0.01
        })}>Save Reconciliation</button>
      </div>
      <div className="panel">
        <PanelHeading title="Reconciliation history" subtitle={`${rows.filter((row) => !row.resolved).length} unresolved difference(s).`} />
        <SimpleTable rows={rows.map((row) => ({ Date: row.date, Account: row.account, Statement: statements.find((statement) => statement.id === row.statementId)?.reference ?? '', Asset: row.shareCode, CalculatedQuantity: row.calculatedQuantity, StatementQuantity: row.statementQuantity, QuantityDifference: row.statementQuantity - row.calculatedQuantity, CalculatedValue: row.calculatedValue, StatementValue: row.statementValue, ValueDifference: row.statementValue - row.calculatedValue, Status: row.resolved ? 'Reconciled' : 'Difference', Explanation: row.explanation }))} />
      </div>
    </Page>
  );
}

/** Guided Report Center: choose report, set scope, preview, trace, then export PDF/Excel. */
function Reports({ file, onTrace,documentPath,onAttachment }: { file: AppFile; onTrace: (trace: Trace) => void;documentPath:string;onAttachment:(a:Attachment)=>void }) {
  const [options, setOptions] = useState<ReportOptions>(() => defaultReportOptions(file));
  const [builderStep, setBuilderStep] = useState<1 | 2 | 3 | 4>(1);
  const [reportSearch, setReportSearch] = useState('');
  const [exportMessage, setExportMessage] = useState('');

  const context = useMemo(() => buildReportContext(file, options), [file, options]);
  const rows = useMemo(() => buildReportRows(file, context), [file, context]);
  const readiness = useMemo(() => reportReadiness(file, context), [file, context]);
  const definition = reportDefinition(options.reportId);
  const years = useMemo(() => availableYears(file.transactions, file.entity), [file]);
  const accounts = useMemo(() => [...new Set([...file.accounts.map((account) => account.name), ...file.transactions.map((transaction) => file.accounts.find((account) => account.id === transaction.accountId)?.name || transaction.exchange || transaction.wallet || 'Unassigned')])].sort(), [file.transactions, file.accounts]);
  const filteredCatalog = reportCatalog.filter((report) => `${report.name} ${report.description} ${report.category}`.toLowerCase().includes(reportSearch.toLowerCase()));
  const blocked = readiness.some((item) => item.status === 'Blocked');

  function update(patch: Partial<ReportOptions>) {
    setOptions((current) => ({ ...current, ...patch }));
  }

  async function exportExcel() {
    try {
      const base64 = createReportWorkbookBase64(file, context, rows);
      const name=`${safeFileName(file.entity.name)}-${safeFileName(options.year)}-${safeFileName(definition.name)}.xlsx`;
      const path=await window.cgtDesk?.exportExcel(base64,name,documentPath);
      if(path){onAttachment({name,format:'xlsx',base64,createdAt:new Date().toISOString()});setExportMessage('Excel exported and attached. Save workpaper to retain it: '+path);}
    } catch (error) {
      setExportMessage(`Excel export failed: ${errorText(error)}`);
    }
  }

  async function exportPdf() {
    try {
      const html = createReportHtml(file, context, rows);
      const name=`${safeFileName(file.entity.name)}-${safeFileName(options.year)}-${safeFileName(definition.name)}.pdf`;
      const out=await window.cgtDesk?.exportPdfSnapshot(html,name,documentPath);
      if(out){onAttachment({name,format:'pdf',base64:out.base64,createdAt:new Date().toISOString()});setExportMessage('PDF exported and attached. Save workpaper to retain it: '+out.filePath);}
    } catch (error) {
      setExportMessage(`PDF export failed: ${errorText(error)}`);
    }
  }

  return (
    <Page wide>
      <PageTitle
        title="Report Center"
        subtitle="Build a report plan, review the exact data included, preview every amount, trace source records, and export PDF or Excel workpapers."
        action={<div className="header-actions"><button className="button secondary" disabled={blocked} onClick={() => void window.cgtDesk?.previewPdf(createReportHtml(file, context, rows)).catch(error => setExportMessage(`PDF preview failed: ${errorText(error)}`))}>PDF Preview</button><button className="button secondary" disabled={blocked} onClick={() => void exportPdf()}>Export PDF</button><button className="button primary" disabled={blocked} onClick={() => void exportExcel()}>Export Excel</button></div>}
      />

      <div className="report-builder">
        <aside className="report-control-panel">
          <div className="builder-steps">
            <BuilderStep number={1} label="Report" active={builderStep === 1} complete={Boolean(options.reportId)} onClick={() => setBuilderStep(1)} />
            <BuilderStep number={2} label="Scope" active={builderStep === 2} complete={Boolean(options.year)} onClick={() => setBuilderStep(2)} />
            <BuilderStep number={3} label="Package" active={builderStep === 3} complete onClick={() => setBuilderStep(3)} />
            <BuilderStep number={4} label="Preview" active={builderStep === 4} complete={!blocked} onClick={() => setBuilderStep(4)} />
          </div>

          {builderStep === 1 && (
            <div className="builder-content">
              <h2>Choose report</h2>
              <p>Select a named workpaper. The preview updates immediately.</p>
              <input className="report-search" value={reportSearch} onChange={(event) => setReportSearch(event.target.value)} placeholder="Search reports" />
              <div className="report-catalog">
                {(['Tax return workpapers', 'Portfolio and holdings', 'Crypto and income', 'Review and audit'] as const).map((group) => {
                  const reports = filteredCatalog.filter((report) => report.category === group);
                  if (reports.length === 0) return null;
                  return <div key={group}><h3>{group}</h3>{reports.map((report) => <button type="button" className={options.reportId === report.id ? 'report-choice selected' : 'report-choice'} key={report.id} onClick={() => update({ reportId: report.id })}><strong>{report.name}</strong><span>{report.description}</span></button>)}</div>;
                })}
              </div>
              <BuilderNavigation next={() => setBuilderStep(2)} />
            </div>
          )}

          {builderStep === 2 && (
            <div className="builder-content">
              <h2>Period and scope</h2>
              <p>Choose the year, detail level, included transactions, and data filters.</p>
              <Field label="Tax / Financial Year"><select value={options.year} onChange={(event) => update({ year: event.target.value })}>{years.map((year) => <option key={year}>{year}</option>)}</select></Field>
              <Field label="Report Level"><select value={options.level} onChange={(event) => update({ level: event.target.value as ReportOptions['level'] })}><option value="SUMMARY">Summary</option><option value="DETAIL">Transaction Details</option></select></Field>
              <Field label="Transaction Scope"><select value={options.scope} onChange={(event) => update({ scope: event.target.value as ReportOptions['scope'] })}><option value="SOLD_RELATED">Sold assets and supporting transactions</option><option value="EVERYTHING">Everything in selected year</option></select></Field>
              <Field label="Domestic / International"><select value={options.location} onChange={(event) => update({ location: event.target.value as ReportOptions['location'] })}><option value="ALL">All locations</option><option value="DOMESTIC">Domestic only</option><option value="INTERNATIONAL">International only</option></select></Field>
              <Field label="Broker / Exchange / Wallet"><select value={options.account} onChange={(event) => update({ account: event.target.value })}><option value="">All accounts</option>{accounts.map((account) => <option key={account}>{account}</option>)}</select></Field>
              <Field label="Asset Code"><input value={options.assetCode} onChange={(event) => update({ assetCode: event.target.value.toUpperCase() })} placeholder="All asset codes" /></Field>
              <Field label="Group / Sort By"><select value={options.groupBy} onChange={(event) => update({ groupBy: event.target.value as ReportOptions['groupBy'] })}><option value="NONE">Report default</option><option value="CATEGORY">Category</option><option value="ASSET">Asset</option><option value="ACTION">Action</option><option value="ACCOUNT">Account</option><option value="LOCATION">Location</option></select></Field>
              <div className="option-block"><span>Asset categories</span>{categories.map((category) => <label className="check-option" key={category}><input type="checkbox" checked={options.categories.includes(category)} onChange={(event) => update({ categories: event.target.checked ? [...options.categories, category] : options.categories.filter((item) => item !== category) })} /><span>{pretty(category)}</span></label>)}</div>
              <label className="check-option standalone"><input type="checkbox" checked={options.includeZeroRows} onChange={(event) => update({ includeZeroRows: event.target.checked })} /><span>Show zero-value rows</span></label>
              <BuilderNavigation back={() => setBuilderStep(1)} next={() => setBuilderStep(3)} />
            </div>
          )}

          {builderStep === 3 && (
            <div className="builder-content">
              <h2>Report package</h2>
              <p>Choose the supporting schedules included with the main report.</p>
              <div className="option-block package-options">
                <ReportOption checked={options.includeCover} label="Cover page" detail="Entity, country, year, currency, period, and report purpose" onChange={(value) => update({ includeCover: value })} />
                <ReportOption checked={options.includeParameters} label="Report generation plan" detail="All filters, scope, options, and data counts" onChange={(value) => update({ includeParameters: value })} />
                <ReportOption checked={options.includeTransactions} label="Supporting transactions" detail="Records included under the chosen transaction scope" onChange={(value) => update({ includeTransactions: value })} />
                <ReportOption checked={options.includeLots} label="Matched disposal lots" detail="Acquisition dates, matching method, basis, proceeds, and gains" onChange={(value) => update({ includeLots: value })} />
                <ReportOption checked={options.includeExceptions} label="Review and exceptions" detail="Critical errors, missing valuations, and reconciliation warnings" onChange={(value) => update({ includeExceptions: value })} />
                <ReportOption checked={options.includeSourceReferences} label="Source reference index" detail="Import filename, spreadsheet row, reference, and account" onChange={(value) => update({ includeSourceReferences: value })} />
                <ReportOption checked={options.includeNotes} label="Notes columns" detail="Include entered transaction and valuation notes" onChange={(value) => update({ includeNotes: value })} />
              </div>
              <Field label="PDF Page Orientation"><select value={options.orientation} onChange={(event) => update({ orientation: event.target.value as ReportOptions['orientation'] })}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></Field>
              <BuilderNavigation back={() => setBuilderStep(2)} next={() => setBuilderStep(4)} />
            </div>
          )}

          {builderStep === 4 && (
            <div className="builder-content">
              <h2>Review and generate</h2>
              <p>Blocked items must be corrected. Warnings remain visible in the exported exception schedule.</p>
              <div className="readiness-list compact-list">
                {readiness.map((item) => <ReportReadiness key={item.label} item={item} />)}
              </div>
              <div className="report-plan-card">
                <h3>Generation plan</h3>
                <PlanLine label="Report" value={definition.name} bold />
                <PlanLine label="Year" value={`${options.year} · ${context.range.start} to ${context.range.end}`} />
                <PlanLine label="Level" value={options.level === 'SUMMARY' ? 'Summary' : 'Transaction detail'} />
                <PlanLine label="Scope" value={scopeLabel(options.scope)} />
                <PlanLine label="Categories" value={options.categories.map(pretty).join(', ')} />
                <PlanLine label="Main report rows" value={String(rows.length)} />
                <PlanLine label="Supporting transactions" value={String(context.outputTransactions.length)} />
                <PlanLine label="Disposal matches" value={String(context.periodMatches.length)} />
              </div>
              <div className="export-buttons"><button className="button secondary" disabled={blocked} onClick={() => void exportPdf()}><b>Generate PDF</b><span>Formatted workpaper package</span></button><button className="button primary" disabled={blocked} onClick={() => void exportExcel()}><b>Generate Excel</b><span>Report plus supporting worksheets</span></button></div>
              {exportMessage && <Alert tone={exportMessage.includes('failed') ? 'error' : 'success'} title="Report export" text={exportMessage} />}
              <BuilderNavigation back={() => setBuilderStep(3)} />
            </div>
          )}
        </aside>

        <div className="report-preview-panel">
          <div className="preview-toolbar">
            <div><span className="preview-label">LIVE PREVIEW</span><strong>{rows.length} row(s)</strong></div>
            <div><button className="button small secondary" onClick={() => setBuilderStep(2)}>Change Filters</button><button className="button small primary" onClick={() => setBuilderStep(4)}>Generate</button></div>
          </div>
          <div className="paper-preview">
            <div className="report-preview-header">
              <div>
                <p className="eyebrow">{countryName(file.entity.country)} · {options.year}</p>
                <h1>{definition.name}</h1>
                <p>{definition.description}</p>
              </div>
              <div className="preview-entity"><strong>{file.entity.name}</strong><span>{file.entity.entityType}</span><span>{file.entity.currency}</span></div>
            </div>
            <div className="preview-parameters"><span><b>Period:</b> {context.range.start} to {context.range.end}</span><span><b>Level:</b> {options.level === 'SUMMARY' ? 'Summary' : 'Transaction Detail'}</span><span><b>Scope:</b> {options.scope === 'SOLD_RELATED' ? 'Sold and Related' : 'Everything'}</span></div>
            <ReportTable rows={rows} currency={file.entity.currency} onTrace={(column, value, row) => onTrace(buildReportTrace(column, value, row, context, file.transactions, file.entity.currency))} />
            {rows.length === 0 && <EmptyState title="No report data" text="Change the year, scope, category, location, account, or asset-code filters." />}
          </div>
        </div>
      </div>
    </Page>
  );
}

/** Index local supporting-document references without embedding file bytes in the draft file format. */
function Documents({ rows, onAdd }: { rows: DocumentRef[]; onAdd: () => void }) {
  return (
    <Page>
      <PageTitle title="Supporting Documents" subtitle="Index statements, confirmations, property documents, invoices, appraisals, prior returns, and tax certificates." action={<button className="button primary" onClick={onAdd}>Attach Documents</button>} />
      <div className="panel">
        <PanelHeading title="Document index" subtitle="This draft stores file paths. Managed portable document storage is a later production step." />
        <SimpleTable rows={rows.map((row) => ({ Date: row.date, Document: row.name, Path: row.path, RelatedAsset: row.relatedCode ?? '', Notes: row.notes ?? '' }))} />
      </div>
    </Page>
  );
}

function Page({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return <section className={wide ? 'page wide-page' : 'page'}>{children}</section>;
}

function PageTitle({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return <div className="page-title"><div><h1>{title}</h1><p>{subtitle}</p></div>{action && <div>{action}</div>}</div>;
}

function PanelHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return <div className="panel-heading"><div><h2>{title}</h2><p>{subtitle}</p></div></div>;
}

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={wide ? 'field wide' : 'field'}><span>{label}</span>{children}</label>;
}

function InlineHelp({ children }: { children: React.ReactNode }) {
  return <div className="inline-help">{children}</div>;
}

function Metric({
  title,
  value,
  hint,
  onClick,
  tone = 'normal'
}: {
  title: string;
  value: string;
  hint: string;
  onClick?: () => void;
  tone?: 'normal' | 'warning' | 'danger';
}) {
  return <button type="button" className={`metric-card ${onClick ? 'clickable' : ''} ${tone}`} onClick={onClick}><span>{title}</span><strong>{value}</strong><small>{onClick ? `${hint} · Click to trace` : hint}</small></button>;
}

function QuickAction({ title, text, code, onClick }: { title: string; text: string; code: string; onClick: () => void }) {
  return <button type="button" className="quick-action" onClick={onClick}><span>{code}</span><div><strong>{title}</strong><p>{text}</p></div></button>;
}

function ReadinessRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return <div className="readiness-row"><span className={ok ? 'readiness-icon ok' : 'readiness-icon warning'}>{ok ? '✓' : '!'}</span><div><strong>{label}</strong><p>{detail}</p></div></div>;
}

function StatusPill({ status, good }: { status: string; good: boolean }) {
  return <span className={good ? 'status-pill good' : 'status-pill warning'}>{status}</span>;
}

function MessageBanner({ message }: { message: AppMessage }) {
  return <div className={`message-banner ${message.tone}`}>{message.text}</div>;
}

function Alert({ tone, title, text }: { tone: 'success' | 'warning' | 'error' | 'info'; title: string; text: string }) {
  return <div className={`alert ${tone}`}><strong>{title}</strong><span>{text}</span></div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div>∅</div><strong>{title}</strong><p>{text}</p></div>;
}

/**
 * Recover the user's transaction-register column choice from renderer storage.
 * Invalid or obsolete values are ignored and the documented seven-column
 * compact default is restored.
 */
function loadTransactionRegisterColumns(): TransactionColumnKey[] {
  try {
    const raw = window.localStorage.getItem('cgtDesk.transactionRegister.columns');
    if (!raw) return [...defaultTransactionColumns];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...defaultTransactionColumns];
    const allowed = new Set(transactionColumnOptions.map((option) => option.key));
    const valid = parsed.filter((key): key is TransactionColumnKey => typeof key === 'string' && allowed.has(key as TransactionColumnKey));
    return valid.length > 0 ? valid : [...defaultTransactionColumns];
  } catch {
    return [...defaultTransactionColumns];
  }
}

function TransactionTable({
  rows,
  visibleColumns = defaultTransactionColumns,
  onDelete,
  onDuplicate,
  accounts,
  statements
}: {
  rows: Transaction[];
  visibleColumns?: TransactionColumnKey[];
  onDelete?: (id: string) => void;
  onDuplicate?: (transaction: Transaction) => void;
  accounts?: AssetAccount[];
  statements?: StatementRecord[];
}) {
  if (rows.length === 0) return <EmptyState title="No transactions" text="Add a transaction or import a spreadsheet." />;
  const show = (column: TransactionColumnKey) => visibleColumns.includes(column);

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {show('date') && <th>Date</th>}
            {show('action') && <th>Action</th>}
            {show('category') && <th>Category</th>}
            {show('shareCode') && <th>Asset Code</th>}
            {show('description') && <th>Description</th>}
            {show('quantity') && <th className="number">Quantity</th>}
            {show('price') && <th className="number">Price</th>}
            {show('fees') && <th className="number">Fees</th>}
            {show('currency') && <th>Currency</th>}
            {show('domestic') && <th>Domestic / Intl.</th>}
            {show('location') && <th>Account / Location</th>}
            {show('received') && <th>Received Asset</th>}
            {show('statement') && <th>Statement</th>}
            {show('reference') && <th>Transaction Ref.</th>}
            {show('source') && <th>Import Source</th>}
            {show('notes') && <th>Notes</th>}
            {(onDelete || onDuplicate) && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((transaction) => {
            const accountName = accounts?.find((account) => account.id === transaction.accountId)?.name || transaction.exchange || transaction.wallet || '—';
            const destinationName = transaction.toAccountId ? accounts?.find((account) => account.id === transaction.toAccountId)?.name || 'Destination' : '';
            const statementReference = transaction.statementId
              ? statements?.find((statement) => statement.id === transaction.statementId)?.reference || transaction.statementReference || 'Statement'
              : transaction.statementReference || '—';

            return (
              <tr key={transaction.id}>
                {show('date') && <td>{transaction.date}</td>}
                {show('action') && <td><span className="table-pill">{pretty(transaction.action)}</span></td>}
                {show('category') && <td>{pretty(transaction.category)}</td>}
                {show('shareCode') && <td><b>{transaction.shareCode}</b>{transaction.relatedAssetCode && <span className="related-code"> → {transaction.relatedAssetCode}</span>}</td>}
                {show('description') && <td>{transaction.description || '—'}</td>}
                {show('quantity') && <td className="number">{num(transaction.quantity)}</td>}
                {show('price') && <td className="number">{num(transaction.fairMarketValue ?? transaction.price)}</td>}
                {show('fees') && <td className="number">{num(transaction.fees)}</td>}
                {show('currency') && <td>{transaction.currency || '—'}</td>}
                {show('domestic') && <td>{transaction.domestic ? 'Domestic' : 'International'}</td>}
                {show('location') && <td>{accountName}{destinationName ? <small> → {destinationName}</small> : null}</td>}
                {show('received') && <td>{transaction.relatedAssetCode ? <><b>{transaction.relatedAssetCode}</b><small> · {num(transaction.relatedQuantity ?? 0)}</small></> : '—'}</td>}
                {show('statement') && <td>{statementReference}</td>}
                {show('reference') && <td>{transaction.transactionReference || '—'}</td>}
                {show('source') && <td>{transaction.source || 'Manual'}{transaction.sourceRow ? <small> row {transaction.sourceRow}</small> : null}</td>}
                {show('notes') && <td>{transaction.notes || '—'}</td>}
                {(onDelete || onDuplicate) && <td><div className="table-actions">{onDuplicate && <button type="button" onClick={() => onDuplicate(transaction)}>Copy</button>}{onDelete && <button type="button" className="danger-link" onClick={() => onDelete(transaction.id)}>Delete</button>}</div></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MatchTable({ rows, currency }: { rows: LotMatch[]; currency: string }) {
  return <SimpleTable rows={rows.map((match) => ({ Asset: match.assetCode, Acquired: match.buyDate, Sold: match.sellDate, Method: matchMethodText(match), Quantity: num(match.quantity), Proceeds: money(match.proceeds, currency), CostBasis: money(match.costBasis, currency), GainLoss: money(match.gainLoss, currency), DaysHeld: match.daysHeld, Classification: match.holdingClass === 'NOT_APPLICABLE' ? 'Not applicable' : pretty(match.holdingClass) }))} />;
}

function SimpleTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) return <EmptyState title="No records" text="There are no rows to display for this section." />;
  const headers = Object.keys(rows[0]);
  return <div className="table-wrap"><table><thead><tr>{headers.map((header) => <th key={header} className={isNumericColumn(rows, header) ? 'number' : ''}>{pretty(header)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{headers.map((header) => <td key={header} className={typeof row[header] === 'number' ? 'number' : ''}>{String(row[header] ?? '')}</td>)}</tr>)}</tbody></table></div>;
}

/**
 * Live heading-mapping preview shown while the user is still on import step 2.
 *
 * The preview consumes the already-normalized rows, so changing any mapping
 * select immediately changes the values below.  Each header also displays the
 * source spreadsheet heading that currently feeds that CGT Desk field.  This
 * makes mapping mistakes visible before the user can confirm the import.
 */
function ImportMappingPreview({ rows, errors, mapping }: { rows: Transaction[]; errors: string[][]; mapping: ImportMap }) {
  if (rows.length === 0) return <EmptyState title="No preview rows" text="Choose a spreadsheet with transaction rows to see the live mapping preview." />;

  const source = (field: FieldKey) => mapping[field] || 'Not mapped';

  return (
    <div className="table-wrap mapping-preview-table-wrap">
      <table className="mapping-preview-table">
        <thead>
          <tr>
            <th>Status</th>
            <th><span>Date</span><small>← {source('date')}</small></th>
            <th><span>Action</span><small>← {source('action')}</small></th>
            <th><span>Category</span><small>← {source('category')}</small></th>
            <th><span>Asset Code</span><small>← {source('shareCode')}</small></th>
            <th className="number"><span>Quantity</span><small>← {source('quantity')}</small></th>
            <th className="number"><span>Price / FMV</span><small>← {mapping.fairMarketValue || mapping.price || 'Not mapped'}</small></th>
            <th className="number"><span>Fees</span><small>← {source('fees')}</small></th>
            <th><span>Received</span><small>← {mapping.relatedAssetCode || mapping.relatedQuantity || 'Not mapped'}</small></th>
            <th><span>Account</span><small>← {source('accountName')}</small></th>
            <th><span>Statement</span><small>← {source('statementReference')}</small></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((transaction, index) => (
            <tr key={transaction.id} className={errors[index]?.length ? 'invalid-row' : ''}>
              <td>{errors[index]?.length ? <span className="validation-error" title={errors[index].join(' ')}>Check</span> : <span className="validation-ok">Ready</span>}</td>
              <td>{transaction.date || '—'}</td>
              <td>{pretty(transaction.action)}</td>
              <td>{pretty(transaction.category)}</td>
              <td><b>{transaction.shareCode || 'MISSING'}</b></td>
              <td className="number">{num(transaction.quantity)}</td>
              <td className="number">{num(transaction.fairMarketValue || transaction.price)}</td>
              <td className="number">{num(transaction.fees)}</td>
              <td>{transaction.relatedAssetCode ? `${transaction.relatedAssetCode} · ${num(transaction.relatedQuantity ?? 0)}` : '—'}</td>
              <td>{transaction.exchange || transaction.wallet || '—'}</td>
              <td>{transaction.statementReference || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ImportReviewTable({ rows, errors }: { rows: Transaction[]; errors: string[][] }) {
  if (rows.length === 0) return <EmptyState title="No normalized rows" text="Return to the file-selection step." />;
  return <div className="table-wrap"><table><thead><tr><th>Status</th><th>Date</th><th>Action</th><th>Category</th><th>Asset Code</th><th className="number">Quantity</th><th className="number">Price</th><th className="number">FMV</th><th className="number">Fees</th><th>Currency</th><th>Account</th><th>Source Row</th></tr></thead><tbody>{rows.map((transaction, index) => <tr key={transaction.id} className={errors[index].length > 0 ? 'invalid-row' : ''}><td>{errors[index].length > 0 ? <span className="validation-error" title={errors[index].join(' ')}>Error</span> : <span className="validation-ok">Ready</span>}</td><td>{transaction.date}</td><td>{pretty(transaction.action)}</td><td>{pretty(transaction.category)}</td><td><b>{transaction.shareCode || 'MISSING'}</b></td><td className="number">{num(transaction.quantity)}</td><td className="number">{num(transaction.price)}</td><td className="number">{num(transaction.fairMarketValue ?? 0)}</td><td className="number">{num(transaction.fees)}</td><td>{transaction.currency}</td><td>{transaction.exchange || transaction.wallet || ''}</td><td>{transaction.sourceRow}</td></tr>)}</tbody></table></div>;
}

function ReportTable({
  rows,
  currency,
  onTrace
}: {
  rows: ReportRow[];
  currency: string;
  onTrace: (column: string, value: number, row: ReportRow) => void;
}) {
  if (rows.length === 0) return null;
  const columns = visibleReportColumns(rows);
  return <div className="table-wrap report-table-wrap"><table className="report-table"><thead><tr>{columns.map((column) => <th key={column} className={isAmountColumn(column) ? 'number' : ''}>{pretty(column)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex} className={`report-row ${row.__rowType ?? 'detail'}`}>{columns.map((column) => { const value = row[column]; const amount = typeof value === 'number' && isAmountColumn(column); return <td key={column} className={typeof value === 'number' ? 'number' : ''}>{amount ? <button type="button" className="trace-amount" onClick={() => onTrace(column, value, row)}>{money(value, currency)}</button> : typeof value === 'number' ? num(value) : String(value ?? '')}</td>; })}</tr>)}</tbody></table></div>;
}

function TracePanel({ trace, onClose }: { trace: Trace; onClose: () => void }) {
  return <div className="drawer-backdrop" onMouseDown={onClose}><aside className="trace-drawer" onMouseDown={(event) => event.stopPropagation()}><div className="drawer-header"><div><p className="eyebrow">SOURCE TRACE</p><h2>{trace.title}</h2><p>{trace.formula}</p></div><button className="button secondary" onClick={onClose}>Close</button></div><SimpleTable rows={trace.rows} /></aside></div>;
}

function StepButton({ number, title, active, complete, onClick }: { number: string; title: string; active: boolean; complete: boolean; onClick: () => void }) {
  return <button type="button" className={active ? 'import-step active' : complete ? 'import-step complete' : 'import-step'} onClick={onClick}><span>{complete && !active ? '✓' : number}</span><strong>{title}</strong></button>;
}

function BuilderStep({ number, label, active, complete, onClick }: { number: number; label: string; active: boolean; complete: boolean; onClick: () => void }) {
  return <button type="button" className={active ? 'builder-step active' : complete ? 'builder-step complete' : 'builder-step'} onClick={onClick}><span>{complete && !active ? '✓' : number}</span><b>{label}</b></button>;
}

function BuilderNavigation({ back, next }: { back?: () => void; next?: () => void }) {
  return <div className="builder-navigation">{back ? <button className="button secondary" onClick={back}>Back</button> : <span />}{next && <button className="button primary" onClick={next}>Continue</button>}</div>;
}

function ReportOption({ checked, label, detail, onChange }: { checked: boolean; label: string; detail: string; onChange: (value: boolean) => void }) {
  return <label className="package-option"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span><strong>{label}</strong><small>{detail}</small></span></label>;
}

function ReportReadiness({ item }: { item: ReturnType<typeof reportReadiness>[number] }) {
  return <div className="report-readiness"><span className={`readiness-icon ${item.status.toLowerCase()}`}>{item.status === 'Ready' ? '✓' : item.status === 'Blocked' ? '×' : '!'}</span><div><strong>{item.label}</strong><p>{item.detail}</p></div></div>;
}

function PlanLine({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return <div className={bold ? 'plan-line bold' : 'plan-line'}><span>{label}</span><strong>{value}</strong></div>;
}

/** Build the drill-down payload behind clickable report amounts. */
function buildReportTrace(
  column: string,
  value: number,
  row: ReportRow,
  context: ReportContext,
  allTransactions: Transaction[],
  currency: string
): Trace {
  const asset = String(row.Asset ?? '');
  const category = String(row.Category ?? '');
  const description = String(row.Description ?? '');
  const filteredMatches = context.periodMatches.filter((match) => {
    if (asset && match.assetCode !== asset) return false;
    if (category && pretty(match.category) !== category && match.category !== category) return false;
    if (row.HoldingPeriod && !holdingMatchesLabel(match, String(row.HoldingPeriod))) return false;
    if (row.MatchingMethod && matchMethodText(match) !== row.MatchingMethod) return false;
    return true;
  });
  const filteredHoldings = context.holdings.filter((holding) => {
    if (asset && holding.code !== asset) return false;
    if (category && pretty(holding.category) !== category && holding.category !== category) return false;
    if (row.Location && (holding.domestic ? 'Domestic' : 'International') !== row.Location) return false;
    return true;
  });

  if (/proceeds|basis|realized|gain|loss/i.test(column) && !/unrealized|market|closing/i.test(column)) {
    return traceMatches(`${pretty(column)}: ${money(value, currency)}`, filteredMatches.length > 0 ? filteredMatches : context.periodMatches, allTransactions);
  }
  if (/market|unrealized|closing cost|cost balance/i.test(`${column} ${description}`)) {
    return traceHoldings(`${pretty(column)}: ${money(value, currency)}`, filteredHoldings.length > 0 ? filteredHoldings : context.holdings);
  }
  if (/income|fair market value/i.test(`${column} ${description}`)) {
    const incomeRows = context.outputTransactions.filter((transaction) => ['DIVIDEND', 'INCOME', 'REWARD', 'STAKING', 'MINING', 'AIRDROP', 'FORK'].includes(transaction.action));
    return {
      title: `${pretty(column)}: ${money(value, currency)}`,
      formula: 'Income amount equals entered fair market value or quantity multiplied by price at receipt.',
      rows: incomeRows.map(transactionTraceRow)
    };
  }
  if (/issues|review/i.test(`${column} ${description}`)) {
    return { title: `${pretty(column)}: ${num(value)}`, formula: 'This count comes from validation, calculation, valuation, and reconciliation checks.', rows: context.issues.map((issue) => ({ Severity: issue.severity, Date: issue.date, Asset: issue.code, Issue: issue.message, Source: issue.source })) };
  }
  return {
    title: `${pretty(column)}: ${num(value)}`,
    formula: 'This amount or count is aggregated from the transactions shown below.',
    rows: context.outputTransactions.map(transactionTraceRow)
  };
}

function traceMatches(title: string, matches: LotMatch[], transactions: Transaction[]): Trace {
  const byId = new Map(transactions.map((transaction) => [transaction.id, transaction]));
  return {
    title,
    formula: 'Net disposal proceeds minus matched acquisition cost basis equals realized gain or loss.',
    rows: matches.map((match) => {
      const acquisition = match.acquisitionTransactionId ? byId.get(match.acquisitionTransactionId) : undefined;
      const disposal = match.disposalTransactionId ? byId.get(match.disposalTransactionId) : undefined;
      return {
        Asset: match.assetCode,
        Acquired: match.buyDate,
        Sold: match.sellDate,
        Method: matchMethodText(match),
        Quantity: match.quantity,
        Proceeds: match.proceeds,
        CostBasis: match.costBasis,
        GainLoss: match.gainLoss,
        DaysHeld: match.daysHeld,
        AcquisitionSource: acquisition?.source ?? (match.matchMethod === 'UK_SECTION_104' ? 'Section 104 pool' : ''),
        AcquisitionRow: acquisition?.sourceRow ?? '',
        DisposalSource: disposal?.source ?? 'Manual',
        DisposalRow: disposal?.sourceRow ?? '',
        DisposalReference: disposal?.transactionReference ?? ''
      };
    })
  };
}

function traceHoldings(title: string, holdings: Holding[]): Trace {
  return {
    title,
    formula: 'Closing historical cost and the latest valuation on or before the reporting date support these balances.',
    rows: holdings.map((holding) => ({ Asset: holding.code, Category: pretty(holding.category), Location: holding.domestic ? 'Domestic' : 'International', Account: holding.account, Quantity: holding.quantity, CostBasis: holding.costBasis, MarketValue: holding.marketValue, UnrealizedGainLoss: holding.marketValue - holding.costBasis, ValuationDate: holding.valuationDate || 'Missing', ValuationSource: holding.valuationSource || 'Cost used as value' }))
  };
}

/** Convert arbitrary spreadsheet rows into canonical CGT Desk transactions using the confirmed heading map. */
function normalizeImportRows(
  rows: ImportRow[],
  mapping: ImportMap,
  defaultCategory: AssetCategory,
  defaultCurrency: string,
  fileName: string,
  accounts: AssetAccount[] = [],
  statements: StatementRecord[] = []
): Transaction[] {
  return rows.map((row, index) => ({
    id: crypto.randomUUID(),
    date: dateText(row[mapping.date]),
    settlementDate: mapping.settlementDate ? dateText(row[mapping.settlementDate]) : '',
    action: normalizeAction(row[mapping.action]),
    category: mapping.category ? normalizeCategory(row[mapping.category], defaultCategory) : defaultCategory,
    shareCode: String(row[mapping.shareCode] ?? '').trim().toUpperCase(),
    description: String(row[mapping.description] ?? ''),
    quantity: numericValue(row[mapping.quantity]),
    price: numericValue(row[mapping.price]),
    fees: numericValue(row[mapping.fees]),
    currency: String(row[mapping.currency] ?? defaultCurrency).trim().toUpperCase() || defaultCurrency,
    domestic: mapping.domestic ? booleanValue(row[mapping.domestic]) : true,
    relatedAssetCode: String(row[mapping.relatedAssetCode] ?? '').trim().toUpperCase(),
    relatedQuantity: numericValue(row[mapping.relatedQuantity]),
    fairMarketValue: numericValue(row[mapping.fairMarketValue]),
    wallet: String(row[mapping.wallet] ?? ''),
    exchange: String(row[mapping.accountName] ?? row[mapping.exchange] ?? ''),
    accountId: mapping.accountName ? accounts.find((account) => account.name.trim().toLowerCase() === String(row[mapping.accountName] ?? '').trim().toLowerCase())?.id : undefined,
    toAccountId: mapping.toAccountName ? accounts.find((account) => account.name.trim().toLowerCase() === String(row[mapping.toAccountName] ?? '').trim().toLowerCase())?.id : undefined,
    statementReference: String(row[mapping.statementReference] ?? ''),
    statementId: mapping.statementReference ? statements.find((statement) => statement.reference.trim().toLowerCase() === String(row[mapping.statementReference] ?? '').trim().toLowerCase())?.id : undefined,
    transactionReference: String(row[mapping.transactionReference] ?? ''),
    notes: String(row[mapping.notes] ?? ''),
    source: fileName,
    sourceRow: index + 2
  }));
}

/** Suggest spreadsheet heading mappings; the user must still review and confirm them before import. */
function autoMap(headers: string[]): ImportMap {
  const result = { ...blankMap };
  for (const field of Object.keys(result) as FieldKey[]) {
    const header = headers.find((candidate) => importAliases[field].includes(candidate.trim().toLowerCase()));
    if (header) result[field] = header;
  }
  return result;
}

function normalizeAction(value: unknown): Transaction['action'] {
  const normalized = String(value ?? 'BUY').trim().toUpperCase().replace(/[ -]+/g, '_');
  const aliases: Record<string, Transaction['action']> = {
    PURCHASE: 'BUY',
    BOUGHT: 'BUY',
    ACQUISITION: 'BUY',
    SALE: 'SELL',
    SOLD: 'SELL',
    DISPOSAL: 'SELL',
    CONVERT: 'SWAP',
    CONVERSION: 'SWAP',
    STAKING_REWARD: 'STAKING',
    MINING_REWARD: 'MINING',
    DEPOSIT: 'TRANSFER',
    WITHDRAWAL: 'TRANSFER',
    NETWORK_FEE: 'FEE',
    GAS_FEE: 'FEE',
    OPENING: 'OPENING_BALANCE',
    OPENING_HOLDING: 'OPENING_BALANCE',
    ROC: 'RETURN_OF_CAPITAL',
    STOCK_SPLIT: 'SPLIT'
  };
  if (aliases[normalized]) return aliases[normalized];
  return actions.includes(normalized as Transaction['action']) ? normalized as Transaction['action'] : 'ADJUSTMENT';
}

function normalizeCategory(value: unknown, fallback: AssetCategory): AssetCategory {
  const normalized = String(value ?? '').toUpperCase();
  if (/CRYPTO|COIN|TOKEN/.test(normalized)) return 'CRYPTO';
  if (/SHARE|STOCK|ETF|FUND|SECUR/.test(normalized)) return 'SHARES';
  if (/PROPERTY|REAL|LAND/.test(normalized)) return 'REAL_ESTATE';
  return normalized === 'OTHER' ? 'OTHER' : fallback;
}

/** Detect duplicate candidates against existing records and within the incoming batch. */
function findDuplicateTransactions(existing: Transaction[], incoming: Transaction[]): string[] {
  const signatures = new Set(existing.map(transactionSignature));
  const seenIncoming = new Set<string>();
  const duplicates: string[] = [];
  for (const transaction of incoming) {
    const signature = transactionSignature(transaction);
    if (signatures.has(signature) || seenIncoming.has(signature)) {
      duplicates.push(`${transaction.date} ${transaction.action} ${transaction.shareCode} ${num(transaction.quantity)}`);
    }
    seenIncoming.add(signature);
  }
  return duplicates;
}

function transactionSignature(transaction: Transaction): string {
  return [transaction.date, transaction.action, transaction.shareCode.trim().toUpperCase(), roundSignature(transaction.quantity), roundSignature(transaction.price), roundSignature(transaction.fees), transaction.transactionReference?.trim().toUpperCase() ?? ''].join('|');
}

function roundSignature(value: number): string {
  return value.toFixed(8);
}

function transactionTraceRow(transaction: Transaction): Record<string, unknown> {
  return { Date: transaction.date, Action: pretty(transaction.action), Category: pretty(transaction.category), Asset: transaction.shareCode, RelatedAsset: transaction.relatedAssetCode ?? '', Quantity: transaction.quantity, Price: transaction.price, FairMarketValue: transaction.fairMarketValue ?? 0, Fees: transaction.fees, Account: transaction.exchange || transaction.wallet || '', Source: transaction.source || 'Manual', SourceRow: transaction.sourceRow ?? '', Reference: transaction.transactionReference ?? '', Notes: transaction.notes ?? '' };
}

function holdingMatchesLabel(match: LotMatch, label: string): boolean {
  if (label === 'One year or less') return match.holdingClass === 'ONE_YEAR_OR_LESS';
  if (label === 'More than one year') return match.holdingClass === 'MORE_THAN_ONE_YEAR';
  if (label === 'Held less than 12 months') return !match.heldAtLeast12Months;
  if (label === 'Held at least 12 months') return match.heldAtLeast12Months;
  return true;
}

function matchMethodText(match: LotMatch): string {
  if (match.matchMethod === 'UK_SAME_DAY') return 'UK same-day matching';
  if (match.matchMethod === 'UK_30_DAY') return 'UK following 30-day matching';
  if (match.matchMethod === 'UK_SECTION_104') return 'UK Section 104 pool';
  return 'FIFO';
}

function addDaysLocal(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function dateText(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) return '';
    return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
  }
  const text = String(value ?? '').trim();
  if (!text) return '';
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? text : date.toISOString().slice(0, 10);
}

function numericValue(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const cleaned = String(value ?? '').replace(/[,$£€¥A-Z\s()]/gi, (character) => character === '(' || character === ')' ? character : '').trim();
  const negative = cleaned.startsWith('(') && cleaned.endsWith(')');
  const number = Number(cleaned.replace(/[()]/g, ''));
  return Number.isFinite(number) ? (negative ? -number : number) : 0;
}

function booleanValue(value: unknown): boolean {
  return !['false', 'no', 'n', '0', 'international', 'foreign'].includes(String(value ?? '').trim().toLowerCase());
}

function numberInput(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isNumericColumn(rows: Record<string, unknown>[], header: string): boolean {
  return rows.some((row) => typeof row[header] === 'number');
}

function money(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
}

function num(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 8 }).format(value);
}

function pretty(value: string): string {
  return value.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function safeFileName(value: string): string {
  return value.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'CGT-Desk';
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
