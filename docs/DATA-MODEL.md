# Data Model

## AppFile

The root `.cgtdesk` document is represented by `AppFile`.

Version in v0.9: **6**.

```text
AppFile
├── entity
├── transactions[]
├── valuations[]
├── accounts[]
├── statements[]
├── documents[]
├── reconciliations[]
├── createdAt
└── updatedAt
```

## EntityProfile

Stores file-level configuration:

- Name.
- Country.
- Entity type.
- Reporting currency.
- Current FY label.
- Current FY start.
- Current FY end.
- **Financial Year Ending Month**.

Country is intentionally not a normal Preferences dropdown because jurisdiction changes can alter tax calculations.

## Transaction

Important fields include:

- Internal ID.
- Transaction date.
- Settlement date.
- Action.
- Asset category.
- Mandatory Share / Asset Code.
- Description.
- Quantity.
- Price.
- Fees.
- Currency.
- Domestic/international flag.
- Related asset/quantity for swaps or splits.
- Fair market value.
- Account and destination account.
- Statement.
- Transaction reference.
- Original source filename.
- Original source row.
- Notes.

## Valuation

Stores historical market values independently from current prices.

Fields:

- Date.
- Asset code.
- Category.
- Unit price.
- Optional total value.
- Currency.
- Source.
- Account.
- Statement.
- Notes.

## AssetAccount

Tracks where an asset is held:

- Brokerage.
- Crypto exchange.
- Wallet.
- Property.
- Custodian.
- Bank.
- Other.

## StatementRecord

Provides external evidence for holdings and values:

- Account ID.
- Statement date.
- Period start/end.
- Reference.
- Optional linked document.
- Notes.

## Reconciliation

Compares CGT Desk to a statement:

- Calculated quantity.
- Statement quantity.
- Calculated value.
- Statement value.
- Explanation.
- Resolved status.

## LotMatch

Represents one portion of a disposal matched to acquisition basis.

Includes:

- Asset code.
- Buy date.
- Sell date.
- Quantity.
- Proceeds.
- Cost basis.
- Gain/loss.
- Days held.
- Holding class.
- Australian 12-month flag.
- Matching method.
- Acquisition transaction ID.
- Disposal transaction ID.
