# bsnotes

A native, keyboard-first Markdown notebook. `bspkm` is the project name.
The app starts with a small sample notebook in memory. In the desktop app,
use **Open folder** to choose a disposable Markdown vault. Browser preview
edits and sample edits disappear on reload. Try the sample first.

For the 14–20 December 2026 review, follow the [desktop test plan](specs/review.md).
This candidate covers local editing and links. Terminal integration, sync,
Android and pen input remain on the [roadmap](specs/PRD.md).

## Editing

| Shortcut (Cmd on macOS, Ctrl on Linux) | Action                                       |
| -------------------------------------- | -------------------------------------------- |
| Cmd/Ctrl + O                           | Open a local folder on desktop               |
| Cmd/Ctrl + P                           | Find notes by title or path, Enter to open   |
| Cmd/Ctrl + B                           | Toggle the sidebar                           |
| Cmd/Ctrl + N                           | Create a Markdown file in an existing folder |
| Cmd/Ctrl + S                           | Save explicitly, or use `:w` in Vim mode     |
| Cmd/Ctrl + Shift + S                   | Save a copy under a new name                 |
| Cmd/Ctrl + Shift + E                   | Toggle Vim motions                           |

Open **Note links** with Cmd/Ctrl + Shift + L. Follow a `[[Title]]`
or `[[Folder/Note#Heading|alias]]` to its note. A bare name prefers the
current folder. Ambiguous names offer choices. Heading jumps and embedded
attachments are outside this first version. Backlinks scan saved notes
on demand and skip ambiguous references. Escape stops the scan.

The refresh button rescans the folder and reloads the active file. If
another editor changed the file, save a copy before reloading. See the
[file contract](specs/vault.md) for limitations. Use synthetic folders
until recovery and compatibility testing is complete.

## Development

Install [mise](https://mise.jdx.dev/), review `mise.toml`, then run these
commands. Debian and Ubuntu developers should also run `mise run setup:linux`
once. On macOS install Xcode command line tools.

```sh
mise trust
mise install --locked
mise run install
mise run hooks:install
mise run dev
```

Use `mise run dev:web` for the editor preview. Use `mise run verify` for
actionlint, strict zizmor, formatting, lint, type checks, tests and native
compilation. CI also runs `pnpm audit -r` with the locked frontend dependencies.

## Targets

| Task                                    | Result                                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| `mise run build`                        | Native release binary for this host                                                       |
| `mise run build:desktop -- --list`      | Supported target names                                                                    |
| `mise run build:desktop -- linux-arm64` | ARM64 Linux build on ARM64 Linux                                                          |
| **Actions → Desktop build**             | Choose Linux or macOS on x64 or ARM64. Download the unsigned test archive within one day. |

The manual workflow uses matching native runners. Cross-compiling WebKit
is outside this scaffold. Linux CI builds both architectures. macOS is
available on demand. No release, signing or store publishing is configured.

The project uses React, TypeScript, CodeMirror 6, Tauri 2 and Rust.
Mise enables Mr. Boxington for Cargo on Linux and Apple Silicon.
Intel macOS uses the same pinned Rust toolchain with plain Cargo. On Intel
Macs install hk separately before running `mise run hooks:install` as the
pinned release has no prebuilt binary for that platform. Tauri build scripts rerun to keep
capability manifests current. Public CI uses standard GitHub-hosted runners
and read-only repository permissions. Dependabot checks npm, Cargo and
GitHub Actions weekly. Update Tauri minor versions together.

See [product decisions](specs/PRD.md) and [contributor notes](AGENTS.md).
The source is licensed under [AGPL-3.0-only](LICENSE). The npm package
is private to prevent accidental registry publication.
