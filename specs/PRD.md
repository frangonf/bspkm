# bsnotes product decisions

## Purpose

Write plain Markdown on a desktop or e-ink tablet and open the same folder
in another editor without exporting anything. Users can return to the
terminal without giving up their place in a note. The app should earn daily
use alongside an existing editor before expanding the feature set.

## First desktop milestone

- Use one Tauri app and one React UI. Keep Rust filesystem operations
  behind a small typed bridge. The browser preview uses sample data.
- Support keyboard navigation, CodeMirror Vim motions, wiki links,
  backlinks and deliberate control of editor versus terminal focus.
- Preserve external edits and keep Markdown readable after uninstall.
  Indexes are disposable. Hidden directories and attachments stay untouched.
- Consume Potty through a supported package boundary. Treat ShittyUI as
  optional presentation. No public checkout should require a private
  repository, service account, personal notes or shell credentials.
- Measure startup, sustained terminal output, editor responsiveness,
  memory and keyboard behavior before claiming support on a device.

## Follow-on experiments

1. Reconcile concurrent external edits against the last materialized
   Markdown and recorded Automerge heads. Exercise renames, deletions,
   interrupted writes, conflicting edits and recovery on synthetic files.
   Keep history separate from notes. Evaluate client-side Automerge with
   immutable changes and snapshot objects in S3-compatible storage, polling
   without an application sync service. Verify each provider independently.
2. Test Android directory grants and storage semantics on hardware. Keep
   BOOX pen input and display refresh in a native plugin. Prove latency,
   palm rejection, stroke persistence and export before choosing a canvas.
3. Prefer remote sessions on Android. Validate the session transport and
   explicit observer to controller handoff. Keep terminal streams separate
   from command results. Insert a selected result as plain Markdown only
   on explicit user action.
4. Evaluate optional web capture, RSS imports and handwriting recognition
   independently. Imported content must never trigger execution.

## Release boundary

Use disposable vaults until interoperability and recovery are verified.
No account, cloud service, third-party terminal package or device SDK is
required for the base editor. Check branding, package names, dependency
licenses and store availability separately before public distribution.
