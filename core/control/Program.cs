using System.Diagnostics;
using System.ComponentModel;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace Pais.Control;

internal static class Program
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public static async Task<int> Main(string[] args)
    {
        if (args.Length > 0 && (args[0] is "account" or "bind" or "unbind")) return await BindingCli.RunAsync(args).ConfigureAwait(false);
        if (args.Length < 2 || args[0] is not ("status" or "attach"))
        {
            Console.Error.WriteLine("Usage: pais status <path> [--profile-root <directory>] [--verify] [--json] | pais attach <path> [--profile-root <directory>] [--json] | pais account list | account bind --login <login> [--default] | bind <path> --account-id <id> --remote <name> --ref <branch> [--replace] | unbind <path>");
            return 2;
        }

        var json = false;
        var verify = false;
        string? profileRoot = null;
        var profileRootSeen = false;
        for (var i = 2; i < args.Length; i++)
        {
            if (args[i] == "--json") json = true;
            else if (args[i] == "--verify") verify = true;
            else if (args[i] == "--profile-root" && i + 1 < args.Length)
            {
                if (profileRootSeen) return UsageError();
                profileRootSeen = true;
                profileRoot = args[++i];
            }
            else if (args[i].StartsWith("--profile-root=", StringComparison.Ordinal) && args[i].Length > "--profile-root=".Length)
            {
                if (profileRootSeen) return UsageError();
                profileRootSeen = true;
                profileRoot = args[i]["--profile-root=".Length..];
            }
            else
                return UsageError();
        }
        if (profileRoot is not null && !Path.IsPathFullyQualified(profileRoot))
        {
            Console.Error.WriteLine("--profile-root must be an absolute path.");
            return 2;
        }

        if (verify && args[0] != "status") return UsageError();
        var result = Observe(args[0], args[1], profileRoot);
        if (verify && result.Git?.Root is not null && result.Git.CommonDirectory is not null)
        {
            using var service = BindingCli.CreateService();
            result.Binding = await service.VerifyAsync(result.Git.Root, result.Git.CommonDirectory).ConfigureAwait(false);
            result.CapabilityBoundary = ["explicit GitHub API GET only", "no formal Git write identity verification", "formalSyncAuthorized=false", "no Git/profile writes"];
        }
        if (json)
            Console.WriteLine(JsonSerializer.Serialize(result, JsonOptions));
        else
            PrintHuman(result);
        if (verify)
            return result.Binding?.Status == "verified-read" ? 0 : result.Binding?.Status == "storage-invalid" ? 4 : result.Binding?.Status == "auth-unavailable" ? 4 : 3;
        return result.PathState == "ready" ? 0 : 2;
    }

    private static int UsageError()
    {
        Console.Error.WriteLine("Usage: pais status <path> [--profile-root <directory>] [--verify] [--json] | pais attach <path> [--profile-root <directory>] [--json] | pais account list | account bind --login <login> [--default] | bind <path> --account-id <id> --remote <name> --ref <branch> [--replace] | unbind <path>");
        return 2;
    }

    private static Observation Observe(string operation, string input, string? profileRoot)
    {
        var result = new Observation { Operation = operation };
        string root;
        try
        {
            FileAttributes attributes;
            try { attributes = File.GetAttributes(input); }
            catch (FileNotFoundException)
            {
                result.PathState = "missing-path";
                result.Error = "The supplied path does not exist.";
                return result;
            }
            catch (DirectoryNotFoundException)
            {
                result.PathState = "missing-path";
                result.Error = "The supplied path does not exist.";
                return result;
            }
            if ((attributes & FileAttributes.Directory) == 0)
            {
                result.PathState = "not-directory";
                result.Error = "The supplied path is a file.";
                return result;
            }
            root = CanonicalDirectory(input);
            result.CanonicalRoot = root;
            result.PathState = "ready";
        }
        catch (UnauthorizedAccessException)
        {
            result.PathState = "access-denied";
            result.Error = "The directory cannot be read with the current identity.";
            return result;
        }
        catch (Exception ex) when (ex is IOException or ArgumentException or NotSupportedException or Win32Exception)
        {
            result.PathState = "read-failed";
            result.Error = ex.GetType().Name;
            return result;
        }

        result.Git = ObserveGit(root);
        result.Management = ObserveManagement(result.Git.IsRepository ? result.Git.Root! : root);
        using (var bindingService = BindingCli.CreateService())
            result.Binding = bindingService.ObserveLocal(result.Git.Root, result.Git.CommonDirectory, result.Git.Remotes.Count > 0);
        var remotePath = result.Git.Remotes.FirstOrDefault(r => r.Name == "origin")?.Repository;
        if (remotePath is null)
            remotePath = result.Git.Remotes.FirstOrDefault(r => r.Repository is not null)?.Repository;
        if (!string.IsNullOrWhiteSpace(remotePath) && !string.IsNullOrWhiteSpace(result.Management.SourceRepository) &&
            !string.Equals(NormalizeRepository(remotePath), NormalizeRepository(result.Management.SourceRepository), StringComparison.OrdinalIgnoreCase))
            result.IdentityConflicts.Add("configured-remote-differs-from-management-source");
        if (profileRoot is not null)
        {
            result.Profile = ObserveProfile(profileRoot, result.Git, result.Management);
            if (result.Profile.IndexState == "confirmed-absent") result.IdentityConflicts.Add("registered-index-path-missing-in-local-checkout");
        }
        result.CapabilityBoundary = ["read-only discovery", "no network access or fetch", "no Git/profile writes", "remote tracking data is cached locally and may be stale", "external processes and untracked capabilities are not controlled"];
        if (operation == "attach")
            result.AttachPreview = "Discovery only. No project binding or local registration was written.";
        return result;
    }

    private static ProfileObservation ObserveProfile(string requested, GitObservation git, ManagementObservation management)
    {
        var observation = new ProfileObservation();
        string root;
        try
        {
            var attributes = File.GetAttributes(requested);
            if ((attributes & FileAttributes.Directory) == 0)
                return observation with { State = "not-directory" };
            root = CanonicalDirectory(requested);
        }
        catch (FileNotFoundException) { return observation with { State = "missing-path" }; }
        catch (DirectoryNotFoundException) { return observation with { State = "missing-path" }; }
        catch (UnauthorizedAccessException) { return observation with { State = "access-denied" }; }
        catch (Exception ex) when (ex is IOException or ArgumentException or NotSupportedException or Win32Exception)
        { return observation with { State = "read-failed", Error = ex.GetType().Name }; }

        var workspaceRoot = Path.Combine(root, "workspace");
        var registryOptions = new[]
        {
            (Path: Path.Combine(workspaceRoot, "projects.json"), Location: "workspace"),
            (Path: Path.Combine(root, "projects.json"), Location: "profile-root")
        };
        (string Path, string Location)? registry = null;
        foreach (var option in registryOptions)
        {
            try
            {
                var attributes = File.GetAttributes(option.Path);
                if ((attributes & FileAttributes.Directory) != 0)
                    return observation with { State = "read-failed", Error = "registry-path-is-directory" };
                registry = option;
                break;
            }
            catch (FileNotFoundException) { }
            catch (DirectoryNotFoundException) { }
            catch (UnauthorizedAccessException) { return observation with { State = "access-denied" }; }
            catch (IOException ex) { return observation with { State = "read-failed", Error = ex.GetType().Name }; }
        }
        if (registry is null) return observation with { State = "registry-absent" };

        try
        {
            using var stream = new FileStream(registry.Value.Path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            if (stream.Length > 16 * 1024 * 1024) return observation with { State = "invalid-registry", Error = "too-large" };
            using var document = JsonDocument.Parse(stream, new JsonDocumentOptions { MaxDepth = 64 });
            if (document.RootElement.ValueKind != JsonValueKind.Array) return observation with { State = "invalid-registry", Error = "root-not-array" };
            var repository = git.Remotes.FirstOrDefault(r => r.Name == "origin")?.Repository ?? management.SourceRepository;
            if (repository is null) return observation with { State = "identity-unknown", RegistryLocation = registry.Value.Location };
            var sameRepository = document.RootElement.EnumerateArray()
                .Where(row => row.ValueKind == JsonValueKind.Object && GetString(row, "repo") is { } repo &&
                    string.Equals(NormalizeRepository(repo), NormalizeRepository(repository), StringComparison.OrdinalIgnoreCase))
                .ToArray();
            if (sameRepository.Length == 0) return observation with { State = "no-matching-project", RegistryLocation = registry.Value.Location };
            var expectedRef = management.SourceReference ?? (git.ReferenceKind == "branch" ? git.Reference : null);
            var sameRef = expectedRef is null ? sameRepository : sameRepository.Where(row =>
                string.Equals(GetString(row, "managementRef"), expectedRef, StringComparison.Ordinal)).ToArray();
            if (sameRef.Length != 1)
                return observation with { State = sameRef.Length == 0 ? "identity-conflict" : "ambiguous", RegistryLocation = registry.Value.Location, SameRepositoryEntries = sameRepository.Length };

            var selected = sameRef[0];
            var id = GetString(selected, "id");
            if (id is null || !System.Text.RegularExpressions.Regex.IsMatch(id, "^[A-Za-z0-9_-]{1,120}$"))
                return observation with { State = "invalid-registry", Error = "matching-project-id-invalid", RegistryLocation = registry.Value.Location };
            var result = observation with
            {
                State = "matched", RegistryLocation = registry.Value.Location, ProjectId = id,
                ManagementReference = GetString(selected, "managementRef"), Index = GetString(selected, "index"),
                IndexState = ObserveIndex(git.Root, GetString(selected, "index"))
            };
            return result with
            {
                Workspace = ReadProfileJsonWithLegacyFallback(workspaceRoot, root, id + ".workspace.json", id, "workspace"),
                Snapshot = ReadProfileJsonWithLegacyFallback(workspaceRoot, root, id + ".snapshot.json", id, "snapshot"),
                LegacyManagementCache = ReadProfileJsonWithLegacyFallback(workspaceRoot, root, id + ".management.json", id, "management-cache"),
                ManagementCache = ReadProfileJson(Path.Combine(root, "management", id + ".management.json"), id, "management-cache")
            };
        }
        catch (UnauthorizedAccessException) { return observation with { State = "access-denied", RegistryLocation = registry.Value.Location }; }
        catch (JsonException) { return observation with { State = "invalid-registry", RegistryLocation = registry.Value.Location }; }
        catch (FileNotFoundException) { return observation with { State = "read-failed", Error = "registry-disappeared-during-read", RegistryLocation = registry.Value.Location }; }
        catch (IOException ex) { return observation with { State = "read-failed", Error = ex.GetType().Name, RegistryLocation = registry.Value.Location }; }
    }

    private static ProfileFileObservation ReadProfileJsonWithLegacyFallback(string workspaceRoot, string profileRoot, string fileName, string projectId, string kind)
    {
        var current = ReadProfileJson(Path.Combine(workspaceRoot, fileName), projectId, kind);
        return current.State == "confirmed-absent" ? ReadProfileJson(Path.Combine(profileRoot, fileName), projectId, kind) : current;
    }

    private static ProfileFileObservation ReadProfileJson(string path, string projectId, string kind)
    {
        try
        {
            var attributes = File.GetAttributes(path);
            if ((attributes & FileAttributes.Directory) != 0) return new ProfileFileObservation { State = "read-failed", Validation = "expected-file-found-directory" };
            using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            if (stream.Length > 32 * 1024 * 1024) return new ProfileFileObservation { State = "invalid", Validation = "too-large" };
            using var document = JsonDocument.Parse(stream, new JsonDocumentOptions { MaxDepth = 128 });
            var value = document.RootElement;
            if (kind == "workspace")
            {
                if (value.ValueKind != JsonValueKind.Object || !value.TryGetProperty("schema", out var schema) || schema.ValueKind != JsonValueKind.Number || schema.GetInt32() != 1 ||
                    GetString(value, "projectId") != projectId || !value.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array ||
                    !value.TryGetProperty("archived", out var archived) || archived.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                    return new ProfileFileObservation { State = "invalid", Validation = "workspace-shape-invalid" };
                return new ProfileFileObservation { State = "available", Validation = "workspace-shape-only", Schema = "1", ItemCount = items.GetArrayLength(), Archived = archived.GetBoolean() };
            }
            if (kind == "snapshot")
            {
                if (value.ValueKind != JsonValueKind.Object) return new ProfileFileObservation { State = "invalid", Validation = "snapshot-root-invalid" };
                return new ProfileFileObservation
                {
                    State = "available", Validation = "snapshot-field-presence-only",
                    FileCount = ArrayLength(value, "files"), IssueCount = ArrayLength(value, "issues"),
                    ErrorCount = ArrayLength(value, "errors"), HasManagementRevision = GetString(value, "managementSha") is not null
                };
            }
            if (kind == "management-cache")
            {
                var state = value.ValueKind == JsonValueKind.Object ? GetString(value, "state") : null;
                var journal = value.ValueKind == JsonValueKind.Object && value.TryGetProperty("journal", out var journalValue) ? journalValue : default;
                var hasJournal = journal.ValueKind == JsonValueKind.Object;
                var journalProject = hasJournal ? GetString(journal, "projectId") : null;
                var journalSchema = hasJournal ? GetString(journal, "schema") : null;
                var journalEvents = hasJournal && journal.TryGetProperty("entries", out var entries) && entries.ValueKind == JsonValueKind.Array ? entries.GetArrayLength() : (int?)null;
                var validState = state is "available" or "missing" or "failed";
                if (!validState || state == "available" && !hasJournal || hasJournal && (journalProject != projectId || journalSchema != "project-ai-sys/management/1"))
                    return new ProfileFileObservation { State = "invalid", Validation = "management-cache-shape-invalid" };
                return new ProfileFileObservation { State = "available", Validation = "cache-state-and-identity-only", CacheState = state, EventCount = journalEvents };
            }
            return new ProfileFileObservation { State = "unknown" };
        }
        catch (FileNotFoundException) { return new ProfileFileObservation { State = "confirmed-absent" }; }
        catch (DirectoryNotFoundException) { return new ProfileFileObservation { State = "confirmed-absent" }; }
        catch (UnauthorizedAccessException) { return new ProfileFileObservation { State = "access-denied" }; }
        catch (JsonException) { return new ProfileFileObservation { State = "invalid", Validation = "malformed-json" }; }
        catch (IOException ex) { return new ProfileFileObservation { State = "read-failed", Validation = ex.GetType().Name }; }
    }

    private static int? ArrayLength(JsonElement value, string property) =>
        value.TryGetProperty(property, out var array) && array.ValueKind == JsonValueKind.Array ? array.GetArrayLength() : null;

    private static string ObserveIndex(string? repositoryRoot, string? index)
    {
        if (repositoryRoot is null || string.IsNullOrWhiteSpace(index)) return "unknown";
        try
        {
            var root = Path.GetFullPath(repositoryRoot).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            var candidate = Path.GetFullPath(Path.Combine(root, index.Replace('/', Path.DirectorySeparatorChar).Replace('\\', Path.DirectorySeparatorChar)));
            if (!candidate.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) return "invalid-path";
            var attributes = File.GetAttributes(candidate);
            return (attributes & FileAttributes.Directory) == 0 ? "available" : "path-is-directory";
        }
        catch (FileNotFoundException) { return "confirmed-absent"; }
        catch (DirectoryNotFoundException) { return "confirmed-absent"; }
        catch (UnauthorizedAccessException) { return "access-denied"; }
        catch (Exception ex) when (ex is IOException or ArgumentException or NotSupportedException or Win32Exception) { return "read-failed"; }
    }

    private static string CanonicalDirectory(string path)
    {
        var full = Path.GetFullPath(path);
        return CanonicalExistingPath(full) ?? full;
    }

    private static GitObservation ObserveGit(string path)
    {
        var observation = new GitObservation();
        var top = Git(path, "rev-parse", "--show-toplevel");
        if (top.ExitCode != 0)
        {
            if (top.ExitCode < 0)
            {
                observation.State = "git-unavailable";
                return observation;
            }
            var bare = Git(path, "rev-parse", "--is-bare-repository");
            observation.IsRepository = bare.ExitCode == 0 && bare.Stdout.Trim() == "true";
            observation.State = observation.IsRepository ? "bare-repository" : "no-git-repository";
            return observation;
        }

        observation.IsRepository = true;
        observation.State = "available";
        observation.Root = CanonicalDirectory(top.Stdout.Trim());
        var gitDir = Git(path, "rev-parse", "--path-format=absolute", "--git-dir");
        var commonDir = Git(path, "rev-parse", "--path-format=absolute", "--git-common-dir");
        observation.GitDirectory = gitDir.ExitCode == 0 ? CanonicalExistingPath(gitDir.Stdout.Trim()) : null;
        observation.CommonDirectory = commonDir.ExitCode == 0 ? CanonicalExistingPath(commonDir.Stdout.Trim()) : null;

        var head = Git(path, "rev-parse", "--verify", "HEAD");
        observation.Head = head.ExitCode == 0 ? head.Stdout.Trim() : null;
        var symbolic = Git(path, "symbolic-ref", "--short", "-q", "HEAD");
        observation.ReferenceKind = observation.Head is null ? "unborn" : symbolic.ExitCode == 0 ? "branch" : "detached";
        observation.Reference = symbolic.ExitCode == 0 ? symbolic.Stdout.Trim() : null;

        var status = Git(path, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all", "--ignored=matching");
        if (status.ExitCode == 0)
            ParseStatus(status.Stdout, observation);
        else
        {
            observation.StatusRead = "failed";
            observation.StatusError = "git-status-failed";
        }

        var remoteNames = Git(path, "remote");
        if (remoteNames.ExitCode == 0)
        {
            foreach (var name in remoteNames.Stdout.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var urls = Git(path, "remote", "get-url", "--all", name);
                var sanitized = urls.ExitCode == 0
                    ? urls.Stdout.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Select(SanitizeRemote).Where(x => x is not null).Cast<RemoteIdentity>().Distinct().ToList()
                    : [];
                observation.Remotes.Add(new RemoteObservation { Name = name, Repository = sanitized.FirstOrDefault()?.Repository, Host = sanitized.FirstOrDefault()?.Host, UrlCount = sanitized.Count });
            }
        }
        observation.RemoteFreshness = observation.Remotes.Count == 0 ? "none-configured" : "local-tracking-observation-only";
        return observation;
    }

    private static void ParseStatus(string output, GitObservation observation)
    {
        observation.StatusRead = "available";
        foreach (var row in output.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            if (row.StartsWith("# branch.head ", StringComparison.Ordinal))
                observation.StatusBranch = row[14..];
            else if (row.StartsWith("# branch.upstream ", StringComparison.Ordinal))
                observation.Upstream = row[18..];
            else if (row.StartsWith("# branch.ab ", StringComparison.Ordinal))
            {
                var fields = row[12..].Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (fields.Length == 2 && fields[0].StartsWith('+') && fields[1].StartsWith('-') &&
                    int.TryParse(fields[0][1..], out var ahead) && int.TryParse(fields[1][1..], out var behind))
                {
                    observation.Ahead = ahead;
                    observation.Behind = behind;
                }
            }
            else if (row.StartsWith("? ", StringComparison.Ordinal)) observation.Changes.Untracked++;
            else if (row.StartsWith("! ", StringComparison.Ordinal)) observation.Changes.Ignored++;
            else if (row.StartsWith("u ", StringComparison.Ordinal))
            {
                observation.Changes.Conflicted++;
                observation.Changes.Tracked++;
            }
            else if (row.StartsWith("1 ", StringComparison.Ordinal) || row.StartsWith("2 ", StringComparison.Ordinal))
            {
                var fields = row.Split(' ', 4, StringSplitOptions.RemoveEmptyEntries);
                if (fields.Length >= 2)
                {
                    observation.Changes.Tracked++;
                    if (fields[1].Length >= 2)
                    {
                        if (fields[1][0] != '.') observation.Changes.Staged++;
                        if (fields[1][1] != '.') observation.Changes.Worktree++;
                    }
                }
            }
        }
    }

    private static ManagementObservation ObserveManagement(string root)
    {
        var path = Path.Combine(root, "project", "PROJECT_MANAGEMENT.json");
        try
        {
            var attributes = File.GetAttributes(path);
            if ((attributes & FileAttributes.Directory) != 0)
                return new ManagementObservation { State = "read-failed", Validation = "expected-file-found-directory" };
            using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            if (stream.Length > 32 * 1024 * 1024)
                return new ManagementObservation { State = "invalid", Validation = "too-large" };
            using var document = JsonDocument.Parse(stream, new JsonDocumentOptions { MaxDepth = 128 });
            var rootElement = document.RootElement;
            if (rootElement.ValueKind != JsonValueKind.Object)
                return new ManagementObservation { State = "invalid", Validation = "root-not-object" };
            var schema = GetString(rootElement, "schema");
            var projectId = GetString(rootElement, "projectId");
            var name = GetString(rootElement, "name");
            string? sourceRepo = null;
            string? sourceRef = null;
            if (rootElement.TryGetProperty("source", out var source) && source.ValueKind == JsonValueKind.Object)
            {
                sourceRepo = GetString(source, "repo");
                sourceRef = GetString(source, "ref");
            }
            var sourceValid = !rootElement.TryGetProperty("source", out var declaredSource) ||
                declaredSource.ValueKind == JsonValueKind.Object && !string.IsNullOrWhiteSpace(sourceRepo) && !string.IsNullOrWhiteSpace(sourceRef);
            if (schema != "project-ai-sys/management/1" || string.IsNullOrWhiteSpace(projectId) || string.IsNullOrWhiteSpace(name) || !sourceValid ||
                !rootElement.TryGetProperty("entries", out var entries) || entries.ValueKind != JsonValueKind.Array)
                return new ManagementObservation { State = "invalid", Validation = "required-fields-invalid" };
            var validRows = entries.EnumerateArray().All(entry => entry.ValueKind == JsonValueKind.Object &&
                GetString(entry, "id") is not null && GetString(entry, "at") is not null &&
                entry.TryGetProperty("actor", out var actor) && actor.ValueKind == JsonValueKind.Object && GetString(actor, "name") is not null &&
                (GetString(actor, "role") is "owner" or "manager" or "worker") &&
                entry.TryGetProperty("command", out var command) && command.ValueKind == JsonValueKind.Object && GetString(command, "kind") is not null);
            return new ManagementObservation
            {
                State = validRows ? "available" : "invalid", Validation = validRows ? "required-field-shape-only" : "invalid-event-shape",
                Schema = schema, ProjectId = projectId, Name = name, SourceRepository = sourceRepo,
                SourceReference = sourceRef, EventCount = entries.GetArrayLength()
            };
        }
        catch (UnauthorizedAccessException)
        {
            return new ManagementObservation { State = "access-denied", Validation = "not-read" };
        }
        catch (JsonException)
        {
            return new ManagementObservation { State = "invalid", Validation = "malformed-json" };
        }
        catch (FileNotFoundException)
        {
            return new ManagementObservation { State = "confirmed-absent", Validation = "not-applicable" };
        }
        catch (DirectoryNotFoundException)
        {
            return new ManagementObservation { State = "confirmed-absent", Validation = "not-applicable" };
        }
        catch (IOException ex)
        {
            return new ManagementObservation { State = "read-failed", Validation = ex.GetType().Name };
        }
    }

    private static string? GetString(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static string NormalizeRepository(string value)
    {
        var path = value.Trim().Replace('\\', '/').TrimEnd('/');
        if (path.EndsWith(".git", StringComparison.OrdinalIgnoreCase)) path = path[..^4];
        return path.Trim('/');
    }

    private static RemoteIdentity? SanitizeRemote(string value)
    {
        try
        {
            string host;
            string path;
            if (Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme is "https" or "http" or "ssh" or "git")
            {
                host = uri.Host;
                path = uri.AbsolutePath;
            }
            else
            {
                var colon = value.IndexOf(':');
                if (colon <= 0 || value.Contains(" ", StringComparison.Ordinal)) return null;
                host = value[..colon].Split('@').Last();
                path = value[(colon + 1)..];
            }
            path = NormalizeRepository(path);
            if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(path)) return null;
            return new RemoteIdentity(host.ToLowerInvariant(), path);
        }
        catch (UriFormatException) { return null; }
    }

    private static string? CanonicalExistingPath(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return null;
        var full = Path.GetFullPath(path);
        if (OperatingSystem.IsWindows())
        {
            using var handle = CreateFile(full, 0, 0x00000001 | 0x00000002 | 0x00000004, IntPtr.Zero, 3, 0x02000000, IntPtr.Zero);
            if (handle.IsInvalid) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot resolve canonical filesystem path.");
            var buffer = new StringBuilder(512);
            var length = GetFinalPathNameByHandle(handle, buffer, (uint)buffer.Capacity, 0);
            if (length == 0) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot resolve canonical filesystem path.");
            if (length >= buffer.Capacity)
            {
                buffer = new StringBuilder(checked((int)length + 1));
                length = GetFinalPathNameByHandle(handle, buffer, (uint)buffer.Capacity, 0);
                if (length == 0 || length >= buffer.Capacity) throw new Win32Exception(Marshal.GetLastWin32Error(), "Canonical path result was incomplete.");
            }
            var final = buffer.ToString(0, (int)length);
            if (final.StartsWith("\\\\?\\UNC\\", StringComparison.OrdinalIgnoreCase)) return "\\\\" + final[8..];
            if (final.StartsWith("\\\\?\\", StringComparison.Ordinal)) return final[4..];
            return final;
        }
        FileSystemInfo info = Directory.Exists(full) ? new DirectoryInfo(full) : new FileInfo(full);
        return Path.GetFullPath(info.ResolveLinkTarget(returnFinalTarget: true)?.FullName ?? info.FullName);
    }

    [DllImport("kernel32.dll", EntryPoint = "CreateFileW", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFile(string fileName, uint desiredAccess, uint shareMode, IntPtr securityAttributes, uint creationDisposition, uint flagsAndAttributes, IntPtr templateFile);

    [DllImport("kernel32.dll", EntryPoint = "GetFinalPathNameByHandleW", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern uint GetFinalPathNameByHandle(SafeFileHandle file, StringBuilder path, uint pathLength, uint flags);

    private static GitResult Git(string directory, params string[] arguments)
    {
        try
        {
            var start = new ProcessStartInfo("git") { WorkingDirectory = directory, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 };
            start.ArgumentList.Add("-C");
            start.ArgumentList.Add(directory);
            start.ArgumentList.Add("-c"); start.ArgumentList.Add("core.fsmonitor=false");
            start.ArgumentList.Add("-c"); start.ArgumentList.Add("maintenance.auto=false");
            start.ArgumentList.Add("-c"); start.ArgumentList.Add("gc.auto=0");
            foreach (var argument in arguments) start.ArgumentList.Add(argument);
            start.Environment["GIT_OPTIONAL_LOCKS"] = "0";
            start.Environment["GIT_TERMINAL_PROMPT"] = "0";
            foreach (var key in start.Environment.Keys.Where(x => x.StartsWith("GIT_", StringComparison.OrdinalIgnoreCase) && x is not ("GIT_OPTIONAL_LOCKS" or "GIT_TERMINAL_PROMPT")).ToArray()) start.Environment.Remove(key);
            using var process = Process.Start(start);
            if (process is null) return new GitResult(-1, "", "process-not-created");
            var stdoutTask = process.StandardOutput.ReadToEndAsync();
            var stderrTask = process.StandardError.ReadToEndAsync();
            process.WaitForExit();
            return new GitResult(process.ExitCode, stdoutTask.GetAwaiter().GetResult(), stderrTask.GetAwaiter().GetResult());
        }
        catch (Exception ex) when (ex is Win32Exception or InvalidOperationException or IOException)
        {
            return new GitResult(-1, "", ex.GetType().Name);
        }
    }

    private static void PrintHuman(Observation value)
    {
        Console.WriteLine($"Operation: {value.Operation}");
        Console.WriteLine($"Path state: {value.PathState}");
        if (value.CanonicalRoot is not null) Console.WriteLine($"Canonical root: {value.CanonicalRoot}");
        if (value.Error is not null) Console.WriteLine($"Error: {value.Error}");
        if (value.Git is not null)
        {
            Console.WriteLine($"Git: {value.Git.State}");
            Console.WriteLine($"Git root: {value.Git.Root ?? "unknown"}");
            Console.WriteLine($"Git common dir: {value.Git.CommonDirectory ?? "unknown"}");
            Console.WriteLine($"Reference: {value.Git.ReferenceKind} {value.Git.Reference ?? ""} {value.Git.Head ?? "(no HEAD)"}");
            Console.WriteLine($"Changes tracked/staged/worktree/untracked/ignored/conflicted: {value.Git.Changes.Tracked}/{value.Git.Changes.Staged}/{value.Git.Changes.Worktree}/{value.Git.Changes.Untracked}/{value.Git.Changes.Ignored}/{value.Git.Changes.Conflicted}");
            Console.WriteLine($"Configured remotes: {value.Git.Remotes.Count} ({value.Git.RemoteFreshness})");
            if (value.Git.Upstream is not null) Console.WriteLine($"Local tracking: {value.Git.Upstream}, ahead {value.Git.Ahead ?? 0}, behind {value.Git.Behind ?? 0}");
        }
        if (value.Management is not null) Console.WriteLine($"M2: {value.Management.State}, validation {value.Management.Validation}, events {value.Management.EventCount?.ToString() ?? "unknown"}");
        if (value.Binding is not null) Console.WriteLine($"GitHub binding: {value.Binding.Status}, account {value.Binding.AccountId ?? "unknown"}, repo {value.Binding.FullName ?? "unknown"}, ref {value.Binding.Ref ?? "unknown"}, gitWriteIdentity={value.Binding.GitWriteIdentity}, formalSyncAuthorized={value.Binding.FormalSyncAuthorized}");
        if (value.IdentityConflicts.Count > 0) Console.WriteLine($"Identity conflicts: {string.Join(", ", value.IdentityConflicts)}");
        if (value.Profile is not null)
        {
            Console.WriteLine($"Explicit profile preview: {value.Profile.State}, project {value.Profile.ProjectId ?? "unknown"}, registry {value.Profile.RegistryLocation ?? "unknown"}");
            if (value.Profile.Workspace is not null) Console.WriteLine($"Retained workspace: {value.Profile.Workspace.State}, schema {value.Profile.Workspace.Schema ?? "unknown"}, items {value.Profile.Workspace.ItemCount?.ToString() ?? "unknown"}");
            Console.WriteLine($"Registered index: {value.Profile.Index ?? "unknown"} ({value.Profile.IndexState})");
            if (value.Profile.Snapshot is not null) Console.WriteLine($"Retained snapshot: {value.Profile.Snapshot.State}, files {value.Profile.Snapshot.FileCount?.ToString() ?? "unknown"}, issues {value.Profile.Snapshot.IssueCount?.ToString() ?? "unknown"}");
            if (value.Profile.ManagementCache is not null) Console.WriteLine($"Local management cache: {value.Profile.ManagementCache.State} ({value.Profile.ManagementCache.CacheState ?? "unknown"})");
        }
        if (value.AttachPreview is not null) Console.WriteLine(value.AttachPreview);
        if (value.CapabilityBoundary is not null) Console.WriteLine("Boundary: " + string.Join("; ", value.CapabilityBoundary));
    }

    private sealed record GitResult(int ExitCode, string Stdout, string Stderr);
    private sealed record RemoteIdentity(string Host, string Repository);

    private sealed class Observation
    {
        public string Operation { get; init; } = "";
        public string PathState { get; set; } = "";
        public string? CanonicalRoot { get; set; }
        public string? Error { get; set; }
        public GitObservation? Git { get; set; }
        public ManagementObservation? Management { get; set; }
        public BindingObservation? Binding { get; set; }
        public ProfileObservation? Profile { get; set; }
        public List<string> IdentityConflicts { get; } = [];
        public List<string>? CapabilityBoundary { get; set; }
        public string? AttachPreview { get; set; }
    }

    private sealed class GitObservation
    {
        public bool IsRepository { get; set; }
        public string State { get; set; } = "unknown";
        public string? Root { get; set; }
        public string? GitDirectory { get; set; }
        public string? CommonDirectory { get; set; }
        public string? Head { get; set; }
        public string ReferenceKind { get; set; } = "unknown";
        public string? Reference { get; set; }
        public string? StatusBranch { get; set; }
        public string StatusRead { get; set; } = "unknown";
        public string? StatusError { get; set; }
        public string RemoteFreshness { get; set; } = "unknown";
        public string? Upstream { get; set; }
        public int? Ahead { get; set; }
        public int? Behind { get; set; }
        public ChangeCounts Changes { get; } = new();
        public List<RemoteObservation> Remotes { get; } = [];
    }

    private sealed class ChangeCounts
    {
        public int Tracked { get; set; }
        public int Staged { get; set; }
        public int Worktree { get; set; }
        public int Untracked { get; set; }
        public int Ignored { get; set; }
        public int Conflicted { get; set; }
    }

    private sealed class RemoteObservation
    {
        public string Name { get; init; } = "";
        public string? Host { get; init; }
        public string? Repository { get; init; }
        public int UrlCount { get; init; }
    }

    private sealed class ManagementObservation
    {
        public string State { get; init; } = "unknown";
        public string Validation { get; init; } = "unknown";
        public string? Schema { get; init; }
        public string? ProjectId { get; init; }
        public string? Name { get; init; }
        public string? SourceRepository { get; init; }
        public string? SourceReference { get; init; }
        public int? EventCount { get; init; }
    }

    private sealed record ProfileObservation
    {
        public string State { get; init; } = "unknown";
        public string? Error { get; init; }
        public string? RegistryLocation { get; init; }
        public string? ProjectId { get; init; }
        public string? ManagementReference { get; init; }
        public string? Index { get; init; }
        public string IndexState { get; init; } = "unknown";
        public int? SameRepositoryEntries { get; init; }
        public ProfileFileObservation? Workspace { get; init; }
        public ProfileFileObservation? Snapshot { get; init; }
        public ProfileFileObservation? LegacyManagementCache { get; init; }
        public ProfileFileObservation? ManagementCache { get; init; }
    }

    private sealed record ProfileFileObservation
    {
        public string State { get; init; } = "unknown";
        public string? Validation { get; init; }
        public string? Schema { get; init; }
        public int? ItemCount { get; init; }
        public bool? Archived { get; init; }
        public int? FileCount { get; init; }
        public int? IssueCount { get; init; }
        public int? ErrorCount { get; init; }
        public bool? HasManagementRevision { get; init; }
        public string? CacheState { get; init; }
        public int? EventCount { get; init; }
    }
}
