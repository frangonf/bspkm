# Local file contract

The native folder picker grants access to one folder. The Rust process owns
the directory handle. Each request carries an opaque folder ID and a relative
path. Selecting a different folder invalidates old requests. The browser
adapter holds synthetic notes in memory.

- List UTF-8 paths, skipping dot entries and symlinks. The first implementation
  supports up to 10,000 notes and 24 levels of visible subdirectories.
  Skip unreadable entries below the root and report how many were skipped.
- Read regular UTF-8 Markdown files up to 2 MiB. Refuse mixed or legacy
  line endings. Preserve a leading BOM, LF or CRLF and file permissions on edit.
- Save explicitly. A missing revision means create only. The existing parent
  directory must support hard links. New files use the default permissions.
  Refuse a new name that differs from a listed note only by case. Updates
  require a matching digest of the original bytes. Stage and sync a sibling
  file, check again, then rename.
- Treat a failed save as recoverable. Keep the text and offer a copy under
  another name. A changed or deleted note must never trigger a blind retry.

Use disposable local folders. Replacing a file changes its inode, can separate
hard links and may drop extended attributes or ACLs. A concurrent writer
can race the last check and rename. This is neither a cross-editor lock
nor a crash recovery journal. A crash can leave a hidden staging file.
Symlink checks assume a trusted local folder. Backup and restore tests
are required before adopting an existing vault.
