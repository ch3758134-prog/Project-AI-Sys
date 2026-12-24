# pais read-only control CLI (R0)

This .NET 10 tool observes an existing directory without creating project records or changing Git/profile data.

```powershell
dotnet publish .\Pais.Control.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true
```

The executable is written under `bin/Release/net10.0/win-x64/publish/Pais.Control.exe`.

```powershell
.\bin\Release\net10.0\win-x64\publish\Pais.Control.exe status <directory>
.\bin\Release\net10.0\win-x64\publish\Pais.Control.exe attach <directory> --json
.\bin\Release\net10.0\win-x64\publish\Pais.Control.exe status <repository> --profile-root <existing-profile> --json
```

`attach` is a discovery preview only. It does not bind or register a project. Remote URLs are reduced to host and repository path so URL credentials are not displayed. Ahead/behind values and remote information come from local Git configuration and cached refs. They are not live network observations. Management JSON reporting checks required field shape only. Full historical validation remains the responsibility of the existing TypeScript parser/replay.

`--profile-root` is optional and explicit. The CLI reads the existing project registry, selects only an entry whose repository and management ref match the observed project, then reports schema/count/status fields for that project's retained workspace and snapshot. It does not emit item titles or body text, inspect unrelated project workspace files, migrate records, or write profile data. A missing M2 cache remains distinguishable from a readable M2 journal in the repository.

The registered knowledge index is checked as a relative path inside the observed checkout. Missing or invalid paths are surfaced as identity/configuration conflicts and are never repaired automatically.

The CLI does not install a service, perform network requests, modify Git config, update refs/index, write profiles, or claim to control external processes.

Run the isolated Windows regression harness with `dotnet run --project .\tests\Pais.Control.Tests.csproj -c Release` after a local build. It creates and removes repositories only below its temporary directory.
