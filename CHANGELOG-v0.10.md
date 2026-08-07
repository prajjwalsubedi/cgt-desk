# CGT Desk v0.10

## Compact forms

- Reduced form-control height and padding throughout the desktop application.
- Reduced panel, heading, action-bar, and helper-text spacing.
- Transaction entry now uses a responsive six-column desktop grid where space permits.
- Transaction forms automatically collapse to four, three, two, or one column on smaller windows.
- Setup and Preferences screens use the same compact desktop density.
- Spreadsheet heading mapping fits more mappings on screen at once.
- Report Center control column is narrower, giving the live report preview more space.
- Report builder cards, options, buttons, and spacing are more compact.

## Live spreadsheet mapping preview

- Added a live normalized preview directly to import step 2.
- Shows the first 10 transactions before mapping confirmation.
- Each preview header shows the source Excel/CSV heading currently mapped to that CGT Desk field.
- Preview recalculates immediately whenever any heading dropdown changes.
- Shows live validation status for each preview row.
- Mapping changes automatically clear the confirmation checkbox.
- Users can correct a mapping and see the result without reloading the spreadsheet.
- Step 3 validation guidance now directs users back to heading mapping rather than requiring a file reload.

## Import safety

- Mandatory mappings remain Transaction Date, Action, Share / Asset Code, and Quantity.
- Existing duplicate detection and transaction validation remain active.
- Import is still blocked until the mapping is reconfirmed after the most recent change.
