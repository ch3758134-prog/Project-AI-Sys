# R1 CAN-Lab workflow — implementation checkpoint

This is a lab-only prototype of the frozen R1 contract, not the production
synchronization/authorization entry point. The company Windows workspace did
not provide a synchronized implementation at the time of remote continuation.
The Git/M2 protocol has been exercised against actual isolated Git repositories
on Node 24/Linux. Windows runner source and its native test are present but have
not been compiled or executed here. R1 is not accepted.

## Commands (explicit disposable lab path only)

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

Run the portable protocol tests:

```text
node --test core/workflow/tests/protocol.test.mjs
```

Native test (requires real Windows, do not count a skipped test as verification):

```text
node --test core/workflow/tests/windows-job.test.mjs
```

The exact-candidate test pipeline requires a real successful .NET build and
all independent fixed vectors. It rejects unavailable Windows verification
rather than manufacturing an acceptance. The full LAB-1/LAB-2 development,
native runner compilation/testing, full E01–E12, and low-burden measurement
still require execution. A not-applied durable intent remains visible and
blocked; an explicit same-intent retry path is not yet implemented. Unknown
process/lock state remains blocked rather than guessed. This is an ordinary
user lab protocol; same-user tampering and direct Git pushes remain possible.
