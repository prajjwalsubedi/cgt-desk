# Testing and QA

## Required calculation tests

- FIFO full lot disposal.
- FIFO partial lot disposal.
- Multiple acquisition lots.
- Crypto swap disposal and received basis.
- Rewards/staking/mining acquisition basis.
- UK same-day matching.
- UK following-30-day matching.
- UK Section 104 pooling.
- Australian 12-month eligibility.
- Stock split quantity/basis preservation.
- Return of capital basis reduction.
- Account-to-account transfer quantity preservation.

## Financial-year tests

- U.S. December default.
- UK April 6 to April 5 default.
- Australia June default.
- Custom September year end.
- Transaction regrouping after FY setting changes.
- Year-end valuation date follows configured FY.
- Financial Year Comparison uses configured FY.

## Import tests

- Mandatory heading missing.
- Asset code missing.
- Duplicate row.
- Duplicate against existing file.
- Invalid date.
- Invalid quantity.
- Crypto swap missing received asset.
- Account name mapping.
- Statement reference mapping.

## Report tests

For each report:

- Preview total equals calculation context.
- Excel total equals preview.
- PDF uses same row source.
- Bold total rows render correctly.
- Detail report includes source IDs.
- Sold-and-related scope includes historical cost-basis transactions.

## File safety tests

- New file asks for save location.
- Initial backup exists.
- Auto-save backup exists.
- Before-import backup exists.
- Backup retention deletes only old backups.
- Atomic write does not leave working file replaced by a partial temp file.
- Older file version opens with migration defaults.

## Manual UI QA

- Keyboard focus is visible.
- Forms fit at 1100px minimum window width.
- Long asset names do not break tables.
- Empty screens explain the next step.
- Error messages identify the field/action needed.
- Preferences clearly shows FY impact.
