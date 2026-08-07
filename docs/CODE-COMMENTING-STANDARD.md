# Code Commenting Standard

## Goal

Comments should make the source understandable to another accountant/developer without requiring knowledge of why an earlier implementation decision was made.

## Required comment areas

Business-critical code should explain:

- Jurisdiction-specific behavior.
- Financial-year calculations.
- Cost-basis matching.
- Crypto event expansion.
- Data migration.
- Import normalization.
- Duplicate detection.
- Backup/atomic-write behavior.
- Report-context construction.
- Export behavior.

## Module headers

Every main TypeScript/TSX module should begin with a short description of its responsibility.

## Function comments

Public calculation/export functions should have a concise JSDoc comment describing what the function guarantees.

## Avoid useless comments

Do not write comments such as:

```ts
// Add one to x
x += 1;
```

Prefer comments that explain a non-obvious rule:

```ts
// UK April files keep the statutory 6 April to 5 April boundary instead of
// treating April as a normal calendar month-end.
```

## Migration comments

Every file-format migration must state:

- Which prior version is affected.
- Which default is applied.
- Which source records are intentionally left unchanged.
