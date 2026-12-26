# R1 CAN-Lab workflow

Use a new disposable absolute path. Node 24 and Git run the protocol. Native
submission requires .NET SDK 10 on Windows x64. The test project uses only a
local bare remote. No account credentials or business repositories are needed.
The latest results and run identifiers are in [the verification report](../../project/verification/R1_WORKFLOW_LAB.md).

## Commands

Use Node 24, Git, and for real verification Windows x64 with .NET SDK 10.

```text
node core/workflow/pais-lab.mjs init --root <new-absolute-path>
node core/workflow/pais-lab.mjs status --root <lab>
node core/workflow/pais-lab.mjs begin --root <lab> --work lab-decode-1
# Edit and commit normally in <lab>/work. Initial Program.cs is incomplete.
node core/workflow/pais-lab.mjs submit --root <lab> --candidate <actual-full-SHA>
node core/workflow/pais-lab.mjs accept --root <lab> --work lab-decode-1 --candidate <actual-full-SHA>
node core/workflow/pais-lab.mjs authorize --root <lab> --work lab-invalid-2
node core/workflow/pais-lab.mjs begin --root <lab> --work lab-invalid-2
```

Only the simulated experiment owner acts on LAB tasks. They cannot accept
Project-AI-Sys R1. `status`, `recover` and `stop --run <ID>` are explicit
optional actions. A request to stop is not successful termination evidence.
The CLI never installs packages, services, hooks or a new account, never
changes real GitHub settings, and never launches arbitrary AI/IDE processes.

Use `recover` to check a pending operation. For an unchanged remote with a
known unapplied intent, `recover --retry <intent-id>` permits one explicit
retry after rechecking the original event and candidate. Do not remove
a writer lock to force a restart. A timeout or unknown result requires review.

## Verification

Build the existing R0 CLI in Release before running the development test.
The independent workflow selects .NET SDK 10 on a Windows x64 runner.

```text
dotnet build core/control/Pais.Control.csproj -c Release
node --test --test-concurrency=1 core/workflow/tests/*.test.mjs
```

The Windows Actions workflow records the before/after checkout fingerprints,
raw test results, evidence for individual runs, and the actual lab Git bundle.
The development test starts with an incomplete project. It makes real commits,
builds, verifies, and replays the two simulated owner decisions. A dedicated
test-only process exits during receipt persistence after a real push.
Windows tests skipped on other platforms supply no Windows evidence.

The Job covers the verifier's own processes. External applications, ordinary
Git pushes, and same-user state modifications remain possible. Use only
reviewed lab code. The disposable directory provides no OS security sandbox.
