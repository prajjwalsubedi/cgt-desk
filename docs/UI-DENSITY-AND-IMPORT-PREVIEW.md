# Compact UI and Live Import Preview

CGT Desk v0.10 reduces the amount of screen space used by forms while keeping all tax and audit fields available.

## Compact desktop forms

The desktop layout now uses smaller control heights, tighter section padding, smaller gaps, and additional columns at wider screen sizes.

The goal is to keep the transaction register, report preview, or reconciliation table visible while a data-entry form is open.

### Transaction entry

On a wide desktop the transaction form can display up to six fields per row. It automatically changes to four, three, two, or one column as the application window becomes narrower.

The three logical sections remain intact:

1. Transaction identity
2. Quantity and value
3. Account and source

No tax or audit fields were removed to obtain the smaller layout.

### Other screens

The same compact density is applied to:

- New-file setup
- Preferences
- Year-End Values controls
- Account and statement forms
- Reconciliation forms
- Spreadsheet heading mapping
- Report builder controls

The Report Center control column is narrower so the report preview receives more horizontal space.

## Live heading-mapping preview

The heading matching step now includes a live normalized preview directly below the mapping controls.

The first ten transactions are displayed while the user is still mapping spreadsheet headings.

For each preview column CGT Desk shows both:

- The CGT Desk destination field
- The source Excel/CSV heading currently feeding it

Example:

```text
Asset Code
← Symbol

Quantity
← Units

Fees
← Commission
```

## Automatic refresh

Changing any mapping dropdown immediately recalculates the normalized preview. The user does not need to reload the Excel or CSV file.

Examples:

- Changing `Asset Code` from `Ticker` to `Description` immediately changes the Asset Code values shown below.
- Changing `Quantity` from `Units` to `Amount` immediately changes the quantities.
- Changing `Price / FMV` changes the value preview immediately.
- Changing the Account or Statement mapping immediately changes the account/statement values displayed in the preview.

The mapping confirmation checkbox is cleared whenever a mapping changes, requiring the user to review and reconfirm the revised mapping.

## Preview fields

The live preview includes the most important import fields:

- Validation status
- Date
- Action
- Category
- Share / Asset Code
- Quantity
- Price / Fair Market Value
- Fees
- Received asset and quantity
- Account
- Statement

The full validation screen remains available in step 3 and shows additional normalized transaction details.

## Safety behavior

Import remains blocked when:

- A mandatory heading is not mapped
- A normalized transaction fails validation
- A required Share / Asset Code is missing
- A possible duplicate is detected
- The user has not reconfirmed the heading mapping after a change

This design allows the user to see the consequences of a heading selection before data is written to the CGT Desk file.
