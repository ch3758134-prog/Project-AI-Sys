# R0 read-only control evidence

## Scope and baseline

This record covers `r0-baseline-observation-20261224` only. The reviewed software baseline is `727386e5227a05b0b86d78c1bb2e86f724fea918`, with successful CI run [51503050881](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881). R0 initially started from remote `bf3e7c8ac3b2ba808ff3cbdc7036ce87c1002e01`. Remote `main` later advanced to `a8f9ece58a935bb4e3a1e6058aeab3d6694d3351` during verification. The new governance, architecture and M2 prefix were inspected. R0 sources and evidence were carried into a fresh detached worktree at `a8f9ece` and the R0 checks were repeated there. The original worktree had seven pre-existing tracked modifications and remained unchanged. Both R0 worktrees are detached linked worktrees whose Git common directory is shared with the protected original repository. The CLI reports this relationship.

The implementation adds a small .NET 10 command under `core/control/`. It provides `status` and a read-only `attach` preview in human or JSON form. An optional explicit `--profile-root` reads only the matching repository/ref registry entry and its retained workspace/snapshot summaries. Item titles, bodies, unrelated project records, and remote URL credentials are not emitted. The CLI performs no fetch, Git writes, profile writes, data migration, service installation, or process control.

## Build and verification

Windows environment

- .NET SDK `10.0.400`
- Git `2.55.0.windows.2`
- Node `24.14.1`

Commands executed

```powershell
dotnet build core/control/Pais.Control.csproj -c Release
dotnet run --project core/control/tests/Pais.Control.Tests.csproj -c Release
dotnet publish core/control/Pais.Control.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true
node --experimental-strip-types core/control/tests/compare-management.mjs core/control/bin/Release/net10.0/Pais.Control.dll <repository>
node --experimental-strip-types core/control/tests/compare-profile.mjs core/control/bin/Release/net10.0/Pais.Control.dll <repository> <existing-profile>
node --experimental-strip-types --test tests/management.test.ts tests/continuity.test.ts tests/profile.test.ts tests/workspace.test.ts tests/profile-usage.test.ts
```

Results

- Release build succeeded with zero warnings and zero errors.
- Self-contained Windows x64 publish succeeded. The local executable is `core/control/bin/Release/net10.0/win-x64/publish/Pais.Control.exe`.
- CLI isolation harness passed `13/13`. It covered clean and dirty files, staged and unstaged changes, untracked and ignored files, unborn branch, divergent local and cached remote refs, linked worktree, no Git, missing and file paths, absent and malformed M2, invalid event shape, read failure, access denial, explicit workspace-profile selection, and the older profile-root layout. Each repository/profile sample was fingerprinted before and after observation, including Git metadata and retained test content. The access-denial case restored its temporary ACL and compared it to the original.
- Existing TypeScript regression suites passed `79/79`. They cover the relevant journal, continuity, profile, workspace, and profile-usage paths. The full Desktop test suite and Electron UI were not run for this R0 slice.
- The existing TypeScript `parseJournal` and `replay` accepted the actual current M2 journal and the historical journal at the fixed baseline. At final R0 verification, current M2 contained 128 events and the fixed-baseline journal contained 106. The common identity/source/event-count fields matched the CLI. A mutated invalid actor role was rejected by the existing parser. The actual retained local workspace was accepted by the existing TypeScript `Workspaces.load` reader, and its item count matched the CLI without returning item text.
- Windows execution of both CLI commands against the Project-AI-Sys worktree and the explicitly supplied existing profile returned exit code 0. Before/after fingerprints of the worktree HEAD, index, common Git config and refs, M2 file, matched profile registry, retained workspace, snapshot and cache paths were equal.

## Observed project and retained profile

The CLI observed the Project-AI-Sys Git repository, detached HEAD, common Git directory, local changes, configured remote identity and M2 journal. At final R0 verification on `a8f9ece`, the current repository journal contained 128 entries. The fixed software baseline journal contained 106 entries. The matching profile registry entry used management ref `main`. Its retained local workspace used schema `1` with one item, and its old snapshot was present. The per-project local M2 cache was confirmed absent. The profile and snapshot were left byte-identical.

The stored profile index is `docs/INDEX.md`. That path is absent from the checked-out candidate, while `project/INDEX.md` is present. The CLI reports `registered-index-path-missing-in-local-checkout`. No profile setting was changed. The owner should review this existing association before relying on it for future project continuation.

## A1 and initial A2 result

A1 read-only checks passed for all temporary Windows samples and for the actual observed repository/profile fields listed above. The initial A2 checks passed for the actual retained workspace, the current and historical M2 journals, and invalid journal data. Missing data, access denial, read failure, corrupt data, and confirmed absence remained distinct. No test data was written to a business repository or the real profile.

M2 event `r0-submit-20261224-c7be250` was replayed from active to submitted at `2026-12-24T09:59:14Z`. Its fixed candidate version is `c7be250c10683b1016a3c2b647d347608a379fe3`, which contains this evidence file. The M2 event and report are included in the following fast-forward commit.

This evidence does not establish live remote freshness, Windows service isolation, enforced process stopping, controlled GitHub writes, candidate attestation, or product/UI acceptance. The profile index conflict remains an observed issue. R0 is submitted for owner review. R0-A is a separate conditional work item and is not covered by this evidence. R1–R4 remain unauthorized and unstarted.
