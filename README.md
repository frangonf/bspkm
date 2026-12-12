# bsnotes

A native, keyboard-first Markdown notebook. `bspkm` is the project name.
The first desktop build opens an in-memory scratchpad. Toggle Vim with
the toolbar. Copy your draft before closing the window.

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
Mise enables Mr. Boxington for Cargo. Tauri build scripts rerun to keep
capability manifests current. Public CI uses standard GitHub-hosted runners
and read-only repository permissions. Dependabot checks npm, Cargo and
GitHub Actions weekly. Update Tauri minor versions together.

See [product decisions](specs/PRD.md) and [contributor notes](AGENTS.md).
The source is licensed under [AGPL-3.0-only](LICENSE). The npm package
is private to prevent accidental registry publication.
