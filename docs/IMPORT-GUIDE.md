# Spreadsheet Import Guide

## Supported formats

- Excel `.xlsx`.
- Excel `.xls`.
- CSV `.csv`.

## Design principle

CGT Desk does not assume every broker/exchange uses the same headings. Every transaction import goes through heading mapping and user confirmation.

## Mandatory fields

The following fields must be mapped:

- Transaction Date.
- Action.
- Share / Asset Code.
- Quantity.

Additional fields become mandatory depending on transaction type. For example, a crypto swap requires the received asset and received quantity.

## Common mapping fields

- Settlement Date.
- Asset Category.
- Description.
- Price per Unit.
- Fees / Commission / Gas.
- Currency.
- Domestic / International.
- Received Asset Code.
- Received Quantity.
- Fair Market Value.
- Wallet.
- Broker / Exchange.
- Asset Account.
- Destination Account.
- Statement Reference.
- Transaction ID / Reference.
- Notes.

## Import stages

### Stage 1: Select source

Choose asset category and spreadsheet file.

### Stage 2: Match headings

CGT Desk suggests likely matches using aliases, but the user must review every mapping and confirm it.

### Stage 3: Normalize and validate

Raw values are converted into standard transaction fields.

Examples:

```text
"Staking Reward" → STAKING
"Convert"        → SWAP
"Withdrawal"     → TRANSFER
```

Dates and numeric fields are normalized before validation.

### Stage 4: Duplicate review

The importer compares incoming rows with existing transactions and other rows in the same batch using date, action, asset code, quantity, price, fees, and transaction reference.

### Stage 5: Import

A **before-import** backup is created before new transactions are appended.

## Source audit trail

Imported transactions retain:

- Original filename.
- Original spreadsheet row.
- Transaction reference.
- Account link where matched.
- Statement reference where matched.

These values are used by report drill-down and audit reports.

## Crypto import considerations

Crypto spreadsheets may include:

- Buy.
- Sell.
- Swap.
- Staking reward.
- Mining reward.
- Airdrop.
- Fork.
- Fee.
- Transfer.

For a swap, the importer needs enough information to identify both sides:

```text
Asset given
Quantity given
Asset received
Quantity received
Fair market value
Fees / gas
```

## Opening holdings

Use `OPENING_BALANCE` when the entity owned an asset before starting CGT Desk.

The original acquisition date and remaining basis should be preserved so future disposals can use the correct holding period and cost basis.

## Live heading-mapping preview (v0.10)

While matching headings, CGT Desk displays the first 10 normalized transactions directly below the mapping controls.

The preview updates immediately when any mapping changes. It also displays the current source heading under each CGT Desk preview heading, for example `Asset Code ← Symbol`.

A mapping change clears the confirmation checkbox. Reconfirm only after the live preview shows the intended values.

You do not need to reload the spreadsheet to test a different mapping.
