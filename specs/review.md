# bsnotes desktop manual checks

Run the affected checks after changing storage, the editor or links. Use the
[setup commands](../README.md#development) and record the full commit from
`git rev-parse HEAD`.

Use an empty disposable folder. Make subdirectories `A` and `B`, each with
a different `Topic.md`. In `A/Start.md` write `[[Topic]]` and
`[[B/Topic#Title|Other]]`. In a root `Index.md` write `[[Topic]]`.
Keep a separate copy of the fixture. Never point this build at a real vault.

| Test             | Expected result                                                                                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser sample   | Edit and reload. The sample resets. Browser preview cannot prove native disk safety.                                                                                                                                                                          |
| Desktop keyboard | Open the folder, search for Start, toggle Vim, edit, save with `:w` and reopen. Check text with a second editor. Cancel a dirty navigation and confirm the draft survives.                                                                                    |
| Links            | The local link resolves to A, the explicit path opens B, and Index offers both choices. Scan saved backlinks. Ambiguous references must not produce a guessed backlink. Cancel a scan.                                                                        |
| Stale save       | Edit Start in bsnotes without saving. Save a different edit from another editor first. The stale save must fail and leave the draft available. Save a copy, then verify both files independently. Repeat after external deletion.                             |
| File boundaries  | Check LF, CRLF and a BOM survive an edit. Confirm hidden directories and symlinks are skipped. Add an unreadable subfolder and confirm the other notes open with a warning. Try an existing copy destination and verify it survives unchanged.                |
| Native builds    | Run `mise run verify` and `mise exec -- pnpm audit -r` on Linux. Record native architecture, startup, focus and memory separately. Use the manual Desktop build workflow for Mac checks. An archive alone does not establish keyboard or filesystem behavior. |

Stop on lost edits, unexpected writes or a silent overwrite. Keep only the
synthetic reproducer. The [file contract](vault.md) documents a race between
the final check and rename. Sequential stale-write checks cannot guarantee
safe simultaneous writes or recovery from a crash.

Record one row per platform and scenario. Use pass, fail, blocked or untested.
A failed case needs a minimal reproduction and a retest on the fix commit.

| Commit | OS and architecture | Scenario | Expected and observed | Result   | Evidence or issue |
| ------ | ------------------- | -------- | --------------------- | -------- | ----------------- |
|        |                     |          |                       | Untested |                   |

Keep to disposable folders until recovery and compatibility testing is
complete. See the [product decisions](PRD.md) for the release boundary.
