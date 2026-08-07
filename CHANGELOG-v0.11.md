# CGT Desk v0.11 Changelog

## Transaction register column settings

A new **Columns** control is available at the top of the Transactions register. It allows the user to decide which fields are visible without changing any underlying transaction data.

### Default visible columns

The compact default is exactly:

**Date | Action | Category | Asset Code | Quantity | Price | Fees**

This keeps the register narrow enough to review many transactions without unnecessary horizontal scrolling.

### Optional columns

The user can additionally show or hide:

- Description
- Currency
- Domestic / International
- Account / Location
- Received Asset
- Statement
- Transaction Reference
- Import Source
- Notes

The Copy/Delete **Actions** control remains available when transaction editing controls are present. It is not treated as a financial-data column.

### Quick controls

- **Default** restores the seven-column compact view.
- **Show All** enables every available transaction field.
- The Columns button displays the number of currently visible data columns.

### Persistence

The selected register layout is saved as a local UI preference in the Electron renderer. It does not alter the `.cgtdesk` file or any tax/accounting data. If the saved preference becomes invalid, CGT Desk safely restores the documented seven-column default.

### Safety behavior

At least one data column must remain visible. Turning columns off never deletes, clears, or changes transaction values.
