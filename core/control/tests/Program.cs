using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Pais.Control.Tests;

var failures = new List<string>();
var passed = new List<string>();
var temp = Path.Combine(Path.GetTempPath(), $"pais-control-r0 {Guid.NewGuid():N}");
Directory.CreateDirectory(temp);
var cli = Environment.GetEnvironmentVariable("PAIS_CONTROL_DLL") ?? Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../bin/Release/net10.0/Pais.Control.dll"));
if (!File.Exists(cli)) throw new FileNotFoundException("Build Pais.Control.csproj before running this harness.", cli);

try
{
    await Case("clean repository and confirmed missing M2", async () =>
    {
        var repo = InitRepo("clean");
        Commit(repo, "README.md", "baseline\n", "initial");
        var result = await Observe(repo);
        Equal("available", Text(result, "git", "state"));
        Equal("branch", Text(result, "git", "referenceKind"));
        Equal(40, Text(result, "git", "head")?.Length ?? 0);
        Equal("confirmed-absent", Text(result, "management", "state"));
        Equal("none-configured", Text(result, "git", "remoteFreshness"));
        AssertNoChanges(result);
    });

    await Case("dirty, staged, unstaged, untracked and ignored sample", async () =>
    {
        var repo = InitRepo("mixed status");
        Commit(repo, ".gitignore", "ignored.dat\n", "initial");
        File.AppendAllText(Path.Combine(repo, ".gitignore"), "changed\n");
        File.WriteAllText(Path.Combine(repo, "staged.txt"), "first\n");
        Git(repo, "add", "staged.txt");
        File.AppendAllText(Path.Combine(repo, "staged.txt"), "second\n");
        File.WriteAllText(Path.Combine(repo, "untracked.txt"), "local\n");
        File.WriteAllText(Path.Combine(repo, "ignored.dat"), "keep\n");
        var result = await Observe(repo);
        var changes = result.GetProperty("git").GetProperty("changes");
        Assert(changes.GetProperty("tracked").GetInt32() >= 2, "tracked changes missing");
        Assert(changes.GetProperty("staged").GetInt32() >= 1, "staged change missing");
        Assert(changes.GetProperty("worktree").GetInt32() >= 2, "worktree changes missing");
        Assert(changes.GetProperty("untracked").GetInt32() >= 1, "untracked file missing");
        Assert(changes.GetProperty("ignored").GetInt32() >= 1, "ignored file missing");
    });

    await Case("unborn branch", async () =>
    {
        var repo = Path.Combine(temp, "unborn");
        Directory.CreateDirectory(repo);
        Git(repo, "init", "-b", "main");
        var result = await Observe(repo);
        Equal("unborn", Text(result, "git", "referenceKind"));
        Equal(null, Text(result, "git", "head"));
    });

    await Case("divergent local and cached remote-tracking refs", async () =>
    {
        var seed = InitRepo("remote seed");
        Commit(seed, "base.txt", "base\n", "base");
        var bare = Path.Combine(temp, "remote.git");
        Git(temp, "clone", "--bare", seed, bare);
        var local = Path.Combine(temp, "divergent local");
        var peer = Path.Combine(temp, "divergent peer");
        Git(temp, "clone", bare, local);
        Git(temp, "clone", bare, peer);
        Commit(local, "local.txt", "local\n", "local side");
        Commit(peer, "remote.txt", "remote\n", "remote side");
        Git(peer, "push", "origin", "main");
        Git(local, "fetch", "origin");
        var result = await Observe(local);
        Equal("origin/main", Text(result, "git", "upstream"));
        Equal(1, Number(result, "git", "ahead"));
        Equal(1, Number(result, "git", "behind"));
        Equal("local-tracking-observation-only", Text(result, "git", "remoteFreshness"));
    });

    await Case("linked worktree identity", async () =>
    {
        var repo = InitRepo("worktree base");
        Commit(repo, "README.md", "base\n", "base");
        var linked = Path.Combine(temp, "linked worktree");
        Git(repo, "worktree", "add", "--detach", linked, "HEAD");
        var result = await Observe(linked);
        Equal("detached", Text(result, "git", "referenceKind"));
        Equal(Path.GetFullPath(linked), Path.GetFullPath(Text(result, "git", "root")!));
        Equal(Path.GetFullPath(Path.Combine(repo, ".git")), Path.GetFullPath(Text(result, "git", "commonDirectory")!));
    });

    await Case("existing management journal required-field observation", async () =>
    {
        var repo = InitRepo("valid M2 sample");
        WriteManagement(repo, """{"schema":"project-ai-sys/management/1","projectId":"sample","name":"Sample","source":{"repo":"owner/sample","ref":"main"},"entries":[{"id":"definition","at":"2026-01-01T00:00:00Z","actor":{"name":"test","role":"manager"},"command":{"kind":"decision"}}]}""");
        var result = await Observe(repo);
        Equal("available", Text(result, "management", "state"));
        Equal("required-field-shape-only", Text(result, "management", "validation"));
        Equal(1, Number(result, "management", "eventCount"));
    });

    await Case("invalid management event shape is surfaced", async () =>
    {
        var repo = InitRepo("invalid M2 event sample");
        WriteManagement(repo, """{"schema":"project-ai-sys/management/1","projectId":"sample","name":"Sample","source":{"repo":"owner/sample","ref":"main"},"entries":[{"id":"definition","at":"2026-01-01T00:00:00Z","actor":{"name":"test","role":"root"},"command":{"kind":"decision"}}]}""");
        var result = await Observe(repo);
        Equal("invalid", Text(result, "management", "state"));
        Equal("invalid-event-shape", Text(result, "management", "validation"));
    });

    await Case("corrupt management data", async () =>
    {
        var repo = InitRepo("corrupt M2 sample");
        WriteManagement(repo, "{ this is not json");
        var result = await Observe(repo);
        Equal("invalid", Text(result, "management", "state"));
        Equal("malformed-json", Text(result, "management", "validation"));
    });

    await Case("read failure and access denial remain distinct", async () =>
    {
        var badRead = InitRepo("read failure sample");
        Directory.CreateDirectory(Path.Combine(badRead, "project", "PROJECT_MANAGEMENT.json"));
        var readFailure = await Observe(badRead);
        Equal("read-failed", Text(readFailure, "management", "state"));

        if (!OperatingSystem.IsWindows()) throw new InvalidOperationException("Windows ACL case requires Windows.");
        var deniedRepo = InitRepo("access denied sample");
        WriteManagement(deniedRepo, "{}\n");
        var data = Path.Combine(deniedRepo, "project", "PROJECT_MANAGEMENT.json");
        var beforeFingerprint = Fingerprint(deniedRepo);
        var beforeAcl = RunTool("icacls", data).Stdout;
        var who = RunTool("whoami", "/user", "/fo", "csv", "/nh").Stdout.Trim();
        var sidMatch = System.Text.RegularExpressions.Regex.Match(who, "S-1-[0-9-]+");
        Assert(sidMatch.Success, "current Windows SID could not be read for isolated ACL test");
        var sid = sidMatch.Value;
        RunTool("icacls", data, "/deny", $"*{sid}:(R)");
        try
        {
            var denied = await InvokeCli(deniedRepo);
            Equal("access-denied", Text(denied, "management", "state"));
        }
        finally
        {
            RunTool("icacls", data, "/remove:d", $"*{sid}");
        }
        Equal(beforeFingerprint, Fingerprint(deniedRepo), "ACL test changed sample content or Git metadata");
        Equal(beforeAcl.Trim(), RunTool("icacls", data).Stdout.Trim(), "ACL test did not restore original access entries");
    });

    await Case("plain directory without Git is identified without a marker", async () =>
    {
        var directory = Path.Combine(temp, "plain project");
        Directory.CreateDirectory(directory);
        File.WriteAllText(Path.Combine(directory, "README.md"), "existing content\n");
        var result = await Observe(directory, "attach");
        Equal("no-git-repository", Text(result, "git", "state"));
        Assert(Text(result, "attachPreview")?.Contains("No project binding", StringComparison.Ordinal) == true, "attach did not state preview-only behavior");
    });

    await Case("missing path and file path are distinct", async () =>
    {
        var missing = await Observe(Path.Combine(temp, "absent"));
        Equal("missing-path", Text(missing, "pathState"));
        var file = Path.Combine(temp, "not a directory.txt");
        File.WriteAllText(file, "x");
        var notDirectory = await Observe(file);
        Equal("not-directory", Text(notDirectory, "pathState"));
    });

    await Case("explicit profile preview selects only the matching registered project", async () =>
    {
        var repo = InitRepo("profile-linked project");
        Commit(repo, "README.md", "baseline\n", "initial");
        Commit(repo, "project/INDEX.md", "# Index\n", "index");
        Git(repo, "remote", "add", "origin", "https://github.com/owner/sample.git");
        WriteManagement(repo, """{"schema":"project-ai-sys/management/1","projectId":"sample","name":"Sample","source":{"repo":"owner/sample","ref":"main"},"entries":[]}""");
        var profile = Path.Combine(temp, "isolated profile");
        var workspace = Path.Combine(profile, "workspace");
        Directory.CreateDirectory(workspace);
        var id = "sample-project-id";
        var registry = """[{"id":"sample-project-id","name":"Sample","repo":"owner/sample","managementRef":"main","index":"project/INDEX.md","engines":[],"remoteEngines":[],"receipts":[]},{"id":"other-project-id","name":"PRIVATE OTHER PROJECT","repo":"private/other","managementRef":"main","index":"INDEX.md","engines":[],"remoteEngines":[],"receipts":[]}]""";
        File.WriteAllText(Path.Combine(workspace, "projects.json"), registry);
        File.WriteAllText(Path.Combine(workspace, id + ".workspace.json"), """{"schema":1,"projectId":"sample-project-id","description":"private content","archived":false,"items":[{"id":"n1","kind":"note","title":"private title","body":"private body","status":"open","links":[]}],"plan":null}""");
        File.WriteAllText(Path.Combine(workspace, id + ".snapshot.json"), """{"managementSha":"abc","files":[{},{}],"issues":[{}],"errors":[]}""");
        Directory.CreateDirectory(Path.Combine(profile, "management"));
        File.WriteAllText(Path.Combine(profile, "management", id + ".management.json"), """{"state":"missing"}""");
        var result = await Observe(repo, profileRoot: profile);
        Equal("matched", Text(result, "profile", "state"));
        Equal(id, Text(result, "profile", "projectId"));
        Equal("available", Text(result, "profile", "indexState"));
        Equal("available", Text(result, "profile", "workspace", "state"));
        Equal(1, Number(result, "profile", "workspace", "itemCount"));
        Equal(2, Number(result, "profile", "snapshot", "fileCount"));
        Equal("missing", Text(result, "profile", "managementCache", "cacheState"));
        var serialized = result.GetRawText();
        Assert(!serialized.Contains("other-project-id", StringComparison.Ordinal) && !serialized.Contains("PRIVATE OTHER PROJECT", StringComparison.Ordinal) && !serialized.Contains("private body", StringComparison.Ordinal), "profile preview exposed unrelated project or item text");
    });

    await Case("legacy profile-root registry and retained files are read without migration", async () =>
    {
        var repo = InitRepo("legacy profile-linked project");
        Commit(repo, "README.md", "baseline\n", "initial");
        Commit(repo, "project/INDEX.md", "# Index\n", "index");
        Git(repo, "remote", "add", "origin", "https://github.com/owner/legacy-sample.git");
        WriteManagement(repo, """{"schema":"project-ai-sys/management/1","projectId":"sample","name":"Legacy Sample","source":{"repo":"owner/legacy-sample","ref":"main"},"entries":[]}""");
        var profile = Path.Combine(temp, "legacy profile root");
        Directory.CreateDirectory(profile);
        var id = "legacy-project-id";
        File.WriteAllText(Path.Combine(profile, "projects.json"), """[{"id":"legacy-project-id","name":"Legacy Sample","repo":"owner/legacy-sample","managementRef":"main","index":"project/INDEX.md","engines":[],"remoteEngines":[],"receipts":[]}]""");
        File.WriteAllText(Path.Combine(profile, id + ".workspace.json"), """{"schema":1,"projectId":"legacy-project-id","description":"private","archived":false,"items":[],"plan":null}""");
        File.WriteAllText(Path.Combine(profile, id + ".snapshot.json"), """{"managementSha":"abc","files":[{}],"issues":[],"errors":[]}""");
        var result = await Observe(repo, profileRoot: profile);
        Equal("matched", Text(result, "profile", "state"));
        Equal("profile-root", Text(result, "profile", "registryLocation"));
        Equal("available", Text(result, "profile", "workspace", "state"));
        Equal(0, Number(result, "profile", "workspace", "itemCount"));
        Equal("available", Text(result, "profile", "snapshot", "state"));
        Equal("confirmed-absent", Text(result, "profile", "managementCache", "state"));
    });

    if (await BindingTests.RunAsync().ConfigureAwait(false) != 0)
        failures.Add("R0-A binding tests failed");
    Console.WriteLine($"R0 Windows CLI sample checks: {passed.Count} passed, {failures.Count} failed");
    foreach (var name in passed) Console.WriteLine($"PASS {name}");
    foreach (var failure in failures) Console.WriteLine($"FAIL {failure}");
    return failures.Count == 0 ? 0 : 1;
}
finally
{
    try
    {
        foreach (var entry in Directory.EnumerateFileSystemEntries(temp, "*", SearchOption.AllDirectories))
            if (File.Exists(entry)) File.SetAttributes(entry, File.GetAttributes(entry) & ~FileAttributes.ReadOnly);
        Directory.Delete(temp, recursive: true);
    }
    catch (Exception ex) { Console.Error.WriteLine($"Temporary sample cleanup failed at the unique test directory ({ex.GetType().Name})."); }
}

async Task Case(string name, Func<Task> action)
{
    try
    {
        await action();
        passed.Add(name);
    }
    catch (Exception ex)
    {
        failures.Add($"{name}: {ex.Message}");
    }
}

string InitRepo(string name)
{
    var path = Path.Combine(temp, name);
    Directory.CreateDirectory(path);
    Git(path, "init", "-b", "main");
    Git(path, "config", "user.name", "R0 Test");
    Git(path, "config", "user.email", "r0-test@example.invalid");
    return path;
}

void Commit(string repo, string file, string content, string message)
{
    var target = Path.Combine(repo, file.Replace('/', Path.DirectorySeparatorChar));
    Directory.CreateDirectory(Path.GetDirectoryName(target)!);
    File.WriteAllText(target, content);
    Git(repo, "add", "--", file);
    Git(repo, "-c", "core.hooksPath=NUL", "commit", "-m", message);
}

void WriteManagement(string repo, string text)
{
    var directory = Path.Combine(repo, "project");
    Directory.CreateDirectory(directory);
    File.WriteAllText(Path.Combine(directory, "PROJECT_MANAGEMENT.json"), text, new UTF8Encoding(false));
}

async Task<JsonElement> Observe(string path, string operation = "status", string? profileRoot = null)
{
    var before = Fingerprint(path) + (profileRoot is null ? "" : Fingerprint(profileRoot));
    var result = await InvokeCli(path, operation, profileRoot);
    var after = Fingerprint(path) + (profileRoot is null ? "" : Fingerprint(profileRoot));
    Equal(before, after, "observation changed test sample fingerprint");
    return result;
}

async Task<JsonElement> InvokeCli(string path, string operation = "status", string? profileRoot = null)
{
    var start = new ProcessStartInfo("dotnet") { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
    start.ArgumentList.Add(cli);
    start.ArgumentList.Add(operation);
    start.ArgumentList.Add(path);
    if (profileRoot is not null) { start.ArgumentList.Add("--profile-root"); start.ArgumentList.Add(profileRoot); }
    start.ArgumentList.Add("--json");
    start.Environment["GIT_TERMINAL_PROMPT"] = "0";
    using var process = Process.Start(start) ?? throw new InvalidOperationException("CLI process did not start.");
    var stdoutTask = process.StandardOutput.ReadToEndAsync();
    var stderrTask = process.StandardError.ReadToEndAsync();
    await process.WaitForExitAsync();
    var stdout = await stdoutTask;
    var stderr = await stderrTask;
    if (process.ExitCode is not (0 or 2)) throw new InvalidOperationException($"CLI exit {process.ExitCode}. {stderr}");
    using var document = JsonDocument.Parse(stdout);
    return document.RootElement.Clone();
}

string Fingerprint(string path)
{
    var items = new List<string>();
    if (!Directory.Exists(path)) return "absent";
    AddTree(path, "root");
    var common = TryGit(path, "rev-parse", "--path-format=absolute", "--git-common-dir");
    if (common.ExitCode == 0 && Directory.Exists(common.Stdout.Trim()) && !Path.GetFullPath(common.Stdout.Trim()).Equals(Path.GetFullPath(path), StringComparison.OrdinalIgnoreCase))
        AddTree(common.Stdout.Trim(), "common");
    return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join('\n', items.Order(StringComparer.Ordinal)))));

    void AddTree(string root, string label)
    {
        var pending = new Stack<string>();
        pending.Push(root);
        while (pending.Count > 0)
        {
            var current = pending.Pop();
            foreach (var entry in Directory.EnumerateFileSystemEntries(current).Order(StringComparer.Ordinal))
            {
                var attributes = File.GetAttributes(entry);
                var relative = Path.GetRelativePath(root, entry).Replace('\\', '/');
                if ((attributes & FileAttributes.ReparsePoint) != 0)
                {
                    items.Add($"{label}/L/{relative}");
                }
                else if ((attributes & FileAttributes.Directory) != 0)
                {
                    items.Add($"{label}/D/{relative}");
                    pending.Push(entry);
                }
                else
                {
                    var hash = Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(entry)));
                    items.Add($"{label}/F/{relative}/{hash}");
                }
            }
        }
    }
}

void AssertNoChanges(JsonElement result)
{
    var changes = result.GetProperty("git").GetProperty("changes");
    foreach (var property in new[] { "tracked", "staged", "worktree", "untracked", "ignored", "conflicted" })
        Equal(0, changes.GetProperty(property).GetInt32(), property);
}

void Git(string directory, params string[] arguments)
{
    var result = TryGit(directory, arguments);
    if (result.ExitCode != 0) throw new InvalidOperationException($"Git setup command failed ({result.ExitCode}): {string.Join(' ', arguments)} {result.Stderr}");
}

(int ExitCode, string Stdout, string Stderr) TryGit(string directory, params string[] arguments)
{
    var start = new ProcessStartInfo("git") { WorkingDirectory = directory, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
    start.ArgumentList.Add("-C"); start.ArgumentList.Add(directory);
    start.ArgumentList.Add("-c"); start.ArgumentList.Add("core.fsmonitor=false");
    start.ArgumentList.Add("-c"); start.ArgumentList.Add("maintenance.auto=false");
    start.ArgumentList.Add("-c"); start.ArgumentList.Add("gc.auto=0");
    foreach (var argument in arguments) start.ArgumentList.Add(argument);
    start.Environment["GIT_OPTIONAL_LOCKS"] = "0";
    start.Environment["GIT_TERMINAL_PROMPT"] = "0";
    using var process = Process.Start(start) ?? throw new InvalidOperationException("Git process did not start.");
    var stdoutTask = process.StandardOutput.ReadToEndAsync();
    var stderrTask = process.StandardError.ReadToEndAsync();
    process.WaitForExit();
    return (process.ExitCode, stdoutTask.GetAwaiter().GetResult(), stderrTask.GetAwaiter().GetResult());
}

(int ExitCode, string Stdout, string Stderr) RunTool(string command, params string[] arguments)
{
    var start = new ProcessStartInfo(command) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
    foreach (var argument in arguments) start.ArgumentList.Add(argument);
    using var process = Process.Start(start) ?? throw new InvalidOperationException($"{command} process did not start.");
    var stdoutTask = process.StandardOutput.ReadToEndAsync();
    var stderrTask = process.StandardError.ReadToEndAsync();
    process.WaitForExit();
    var result = (ExitCode: process.ExitCode, Stdout: stdoutTask.GetAwaiter().GetResult(), Stderr: stderrTask.GetAwaiter().GetResult());
    if (result.ExitCode != 0) throw new InvalidOperationException($"{command} failed ({result.ExitCode}). {result.Stderr} {result.Stdout}");
    return result;
}

static string? Text(JsonElement element, params string[] path)
{
    foreach (var part in path)
        if (element.ValueKind == JsonValueKind.Object && element.TryGetProperty(part, out var next)) element = next;
        else return null;
    return element.ValueKind == JsonValueKind.String ? element.GetString() : null;
}

static int? Number(JsonElement element, params string[] path)
{
    foreach (var part in path)
        if (element.ValueKind == JsonValueKind.Object && element.TryGetProperty(part, out var next)) element = next;
        else return null;
    return element.ValueKind == JsonValueKind.Number ? element.GetInt32() : null;
}

static void Assert(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}

static void Equal<T>(T expected, T actual, string? message = null)
{
    if (!EqualityComparer<T>.Default.Equals(expected, actual)) throw new InvalidOperationException(message ?? $"Expected '{expected}', got '{actual}'.");
}
