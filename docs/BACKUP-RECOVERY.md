# Backup and Recovery

## Save location

Creating a file always opens a native Save As dialog. The user chooses the working `.cgtdesk` location.

## Backup folder

Backups are stored beside the working file:

```text
Entity.cgtdesk
backup/
├── initial/
├── opened/
├── automatic/
├── manual/
├── before-import/
├── before-close/
└── save-as/
```

## Backup triggers

- Initial file creation.
- File open snapshot.
- Automatic save.
- Manual Save & Backup.
- Before import.
- Before close when saved.
- Save As.

## Retention

The draft keeps a limited number of backups per reason so the folder does not grow forever.

- Automatic: 25.
- Manual: 15.
- Other reasons: 10.

## Atomic writes

The app writes a temporary file and renames it into place. This reduces the chance of a partially written working file if a write is interrupted.

## Manual recovery

If a working file cannot be opened:

1. Close CGT Desk.
2. Open the `backup` folder.
3. Choose the most recent known-good backup.
4. Copy it to a safe location.
5. Rename the copy if desired.
6. Open the copied `.cgtdesk` file from CGT Desk.

Do not overwrite the only backup during recovery.
