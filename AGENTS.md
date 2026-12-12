# Contributing to bspkm

Read `specs/PRD.md`. Keep the initial layout small. Use mise tasks, pnpm
and the committed lockfiles. Run `mise run verify` before proposing changes.
Use the project hooks. Avoid disabling hooks or rewriting unrelated changes.
Keep tool versions in manifests. Use native runners for each architecture.

Use fresh synthetic vault fixtures for tests. Never open a personal vault,
read shell startup files, change another app's configuration, or put secrets
or private paths in fixtures or CI. Keep Markdown portable. Keep third-party
terminal and hardware adapters optional. The base app must build from this
repository alone. Report the exact platforms checked.
