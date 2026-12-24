using System.Diagnostics;
using System.Net;
using System.Text;
using System.Text.Json;
using Pais.Control;

namespace Pais.Control.Tests;

internal static class BindingTests
{
    internal static async Task<int> RunAsync()
    {
        var passed = new List<string>();
        var failed = new List<string>();
        var root = Path.Combine(Path.GetTempPath(), "pais-binding-r0a-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);
        await Case("B01 missing sidecar is read-only", () =>
        {
            var store = new BindingStore(Path.Combine(root, "missing"));
            var read = store.Read();
            Equal(false, read.Exists);
            Equal(false, Directory.Exists(Path.GetDirectoryName(store.FilePath)!));
            return Task.CompletedTask;
        });
        await Case("B03 gh command scrubs overrides and disables refresh", async () =>
        {
            var exe = Path.Combine(root, "gh.exe");
            File.WriteAllText(exe, "");
            var runner = new FakeRunner();
            runner.Respond = _ => new ProcessResult(true, 0, """{"hosts":{"github.com":[{"user":"alice","active":true,"state":"success"}]}}""", "", false);
            var keys = new[] { "GH_TOKEN", "GITHUB_TOKEN", "GH_HOST", "GH_REPO", "GH_CONFIG_DIR" };
            var old = keys.ToDictionary(x => x, x => Environment.GetEnvironmentVariable(x));
            try
            {
                foreach (var key in keys) Environment.SetEnvironmentVariable(key, "fixture-marker");
                var provider = new GitHubAccountProvider(runner, exe);
                var accounts = await provider.DiscoverAsync();
                Equal(true, accounts.Success);
                Equal("alice", accounts.Value!.Single().Login);
                Assert(runner.Calls[0].Arguments.Contains("--no-refresh"), "gh auth status did not disable refresh");
                var controlledGhVariables = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "GH_PROMPT_DISABLED", "GH_NO_UPDATE_NOTIFIER" };
                Assert(runner.Calls[0].Environment.Keys.All(x => controlledGhVariables.Contains(x) ||
                    !x.StartsWith("GH_", StringComparison.OrdinalIgnoreCase) && !x.StartsWith("GITHUB_", StringComparison.OrdinalIgnoreCase)),
                    "credential or target override reached gh");
                Equal("1", runner.Calls[0].Environment["GH_PROMPT_DISABLED"]);
                runner.Respond = _ => new ProcessResult(true, 0, "dummy-token-value", "", false);
                var token = await provider.GetTokenAsync("alice");
                Equal("dummy-token-value", token.Value);
                Assert(!runner.Calls[1].Arguments.Contains(token.Value!), "token was placed in process arguments");
                runner.Respond = _ => new ProcessResult(true, 1, "fixture-output", "fixture-error", false);
                Equal("gh-token-unavailable", (await provider.GetTokenAsync("alice")).ErrorCode);
                var missingRunner = new FakeRunner();
                var missingProvider = new GitHubAccountProvider(missingRunner, Path.Combine(root, "missing-gh.exe"));
                Equal("gh-unavailable", (await missingProvider.DiscoverAsync()).ErrorCode);
                Equal(0, missingRunner.Calls.Count);
            }
            finally { foreach (var pair in old) Environment.SetEnvironmentVariable(pair.Key, pair.Value); }
        });
        await Case("B05 API uses fixed HTTPS GET, rejects redirects and bounds bodies", async () =>
        {
            var handler = new FakeHttpHandler(req =>
            {
                var path = req.RequestUri!.AbsolutePath;
                if (path == "/user") return Json(HttpStatusCode.OK, """{"id":123,"login":"alice","type":"User"}""");
                if (path == "/repos/org/project") return Json(HttpStatusCode.OK, """{"id":456,"full_name":"org/project","owner":{"id":789},"permissions":{"push":true}}""");
                return Json(HttpStatusCode.OK, """{"ref":"refs/heads/main","object":{"sha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}}""");
            });
            using var client = new GitHubIdentityClient(handler);
            Equal(true, (await client.GetUserAsync("dummy-token")).Success);
            Equal(true, (await client.GetRepositoryAsync("dummy-token", "org", "project")).Success);
            Equal(true, (await client.GetReferenceAsync("dummy-token", "org", "project", "refs/heads/main")).Success);
            Equal(3, handler.Requests.Count);
            Equal(true, handler.Requests.All(x => x.Uri.Scheme == "https" && x.Uri.Host == "api.github.com" && x.Method == HttpMethod.Get));
            Equal(true, handler.Requests.All(x => x.Authorization == "Bearer dummy-token"));
            var redirectHandler = new FakeHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.Redirect) { Headers = { Location = new Uri("https://attacker.invalid/capture") } });
            using var redirectClient = new GitHubIdentityClient(redirectHandler);
            Equal("redirect-rejected", (await redirectClient.GetUserAsync("dummy-token")).ErrorCode);
            Equal(1, redirectHandler.Requests.Count);
            var largeHandler = new FakeHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(new byte[1_048_577]) });
            using var largeClient = new GitHubIdentityClient(largeHandler);
            Equal("response-too-large", (await largeClient.GetUserAsync("dummy-token")).ErrorCode);
            using var forbiddenResponse = new HttpResponseMessage(HttpStatusCode.Forbidden);
            forbiddenResponse.Headers.TryAddWithoutValidation("X-RateLimit-Remaining", "0");
            using var rateLimitClient = new GitHubIdentityClient(new FakeHttpHandler(_ => forbiddenResponse));
            Equal("api-rate-limited", (await rateLimitClient.GetUserAsync("dummy-token")).ErrorCode);
            using var notFoundClient = new GitHubIdentityClient(new FakeHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.NotFound)));
            Equal("api-not-found-or-no-access", (await notFoundClient.GetUserAsync("dummy-token")).ErrorCode);
            using var malformedClient = new GitHubIdentityClient(new FakeHttpHandler(_ => Json(HttpStatusCode.OK, "{broken")));
            Equal("response-json-invalid", (await malformedClient.GetUserAsync("dummy-token")).ErrorCode);
            using var timeoutClient = new GitHubIdentityClient(new DelayedHttpHandler(), TimeSpan.FromMilliseconds(25));
            Equal("request-timeout", (await timeoutClient.GetUserAsync("dummy-token")).ErrorCode);
        });
        await Case("B04 Git target validates fetch and push remotes without writes", async () =>
        {
            var repo = CreateRepo(root, "target");
            Git(repo, "remote", "add", "origin", "https://github.com/org/project.git");
            var reader = new GitTargetReader(new SafeProcessRunner());
            var before = GitFingerprint(repo);
            var valid = await reader.ReadAsync(repo, "origin", "main");
            Equal(true, valid.Success);
            Equal("org/project", valid.Value!.FullName);
            Equal(before, GitFingerprint(repo));
            Git(repo, "remote", "set-url", "--push", "origin", "git@github.com:other/project.git");
            Equal("fetch-push-remote-mismatch", (await reader.ReadAsync(repo, "origin", "main")).ErrorCode);
            Git(repo, "remote", "set-url", "--push", "origin", "https://user:marker@github.com/org/project.git");
            var credential = await reader.ReadAsync(repo, "origin", "main");
            Equal("remote-identity-unknown", credential.ErrorCode);
            Equal(false, credential.ErrorCode!.Contains("marker", StringComparison.Ordinal));
            Git(repo, "remote", "set-url", "--push", "origin", "https://github.com/org/project.git");
            Git(repo, "remote", "set-url", "--push", "origin", "ssh://git@github.com/org/project.git");
            Equal(true, (await reader.ReadAsync(repo, "origin", "main")).Success);
            Git(repo, "remote", "set-url", "origin", "git@github.com:org/project.git");
            Git(repo, "remote", "set-url", "--push", "origin", "git@github.com:org/project.git");
            Equal(true, (await reader.ReadAsync(repo, "origin", "main")).Success);
            Equal("ref-invalid", (await reader.ReadAsync(repo, "origin", "bad..ref")).ErrorCode);
            var multiple = CreateRepo(root, "multiple-targets");
            Git(multiple, "remote", "add", "origin", "https://github.com/org/project.git");
            Git(multiple, "remote", "set-url", "--add", "origin", "https://github.com/org/other.git");
            Equal("multiple-remote-targets", (await reader.ReadAsync(multiple, "origin", "main")).ErrorCode);
        });
        await Case("B06 sidecar backup, stale-write conflict, concurrency and reparse rejection", async () =>
        {
            var store = new BindingStore(Path.Combine(root, "storage"));
            var missing = store.Read();
            var doc = new BindingDocument();
            doc.Accounts.Add(Account("123", "alice"));
            Equal(null, store.Write(doc, missing.Fingerprint));
            var first = store.Read();
            var old = File.ReadAllBytes(store.FilePath);
            first.Document.Accounts[0].Login = "alice-renamed";
            var backup = store.Write(first.Document, first.Fingerprint);
            Assert(backup is not null && File.ReadAllBytes(backup).SequenceEqual(old), "backup mismatch");
            Equal("alice-renamed", store.Read().Document.Accounts.Single().Login);
            try { store.Write(new BindingDocument(), first.Fingerprint); throw new InvalidOperationException("stale write succeeded"); }
            catch (BindingException ex) { Equal("storage-conflict", ex.Code); }
            var bad = new BindingStore(Path.Combine(root, "corrupt"));
            Directory.CreateDirectory(Path.GetDirectoryName(bad.FilePath)!);
            File.WriteAllText(bad.FilePath, """{"schema":"pais/github-binding/1","accounts":[],"defaults":{},"workspaces":[],"token":"fixture-marker"}""");
            try { bad.Read(); throw new InvalidOperationException("unknown field accepted"); }
            catch (BindingException ex) { Equal("storage-invalid", ex.Code); }
            Assert(File.ReadAllText(bad.FilePath).Contains("fixture-marker", StringComparison.Ordinal), "invalid data overwritten");
            var parallelStore = new BindingStore(Path.Combine(root, "parallel"));
            var parallelRead = parallelStore.Read();
            var writes = await Task.WhenAll(
                Task.Run(() => TryWrite(parallelStore, AccountDocument("123", "alice"), parallelRead.Fingerprint)),
                Task.Run(() => TryWrite(parallelStore, AccountDocument("456", "bob"), parallelRead.Fingerprint)));
            Equal(1, writes.Count(x => x == "written"));
            Equal(1, writes.Count(x => x == "conflict"));
            if (OperatingSystem.IsWindows())
            {
                var target = Path.Combine(root, "reparse-target");
                var aliasRoot = Path.Combine(root, "reparse-alias-root");
                var alias = Path.Combine(aliasRoot, "Project-AI-Sys");
                Directory.CreateDirectory(target);
                Directory.CreateDirectory(aliasRoot);
                StartJunction(alias, target);
                Equal(true, (File.GetAttributes(alias) & FileAttributes.ReparsePoint) != 0);
                var reparseStore = new BindingStore(aliasRoot);
                try { reparseStore.Read(); throw new InvalidOperationException("reparse storage accepted"); }
                catch (BindingException ex) { Equal("storage-reparse-point", ex.Code); }
                Equal(false, Directory.Exists(Path.Combine(target, "core")));
            }
        });
        await Case("B02 B06 B07 account binding and Git write boundary", async () =>
        {
            var repo = CreateRepo(root, "bound");
            Git(repo, "remote", "add", "origin", "https://github.com/org/project.git");
            var store = new BindingStore(Path.Combine(root, "service"));
            var provider = new FakeProvider();
            provider.Tokens["alice"] = "t1";
            provider.Tokens["bob"] = "t2";
            provider.Tokens["alice-new"] = "t1";
            var identity = new FakeIdentity();
            identity.Users["t1"] = new ApiUser("111", "Alice", "User");
            identity.Users["t2"] = new ApiUser("222", "bob", "User");
            identity.Users["t3"] = new ApiUser("333", "Alice", "User");
            var service = new GitHubBindingService(store, provider, identity, new GitTargetReader(new SafeProcessRunner()));
            Equal(0, (await service.BindAccountAsync("alice", false)).ExitCode);
            Equal(0, (await service.BindAccountAsync("bob", true)).ExitCode);
            Equal("222", store.Read().Document.Defaults["github.com"]);
            provider.Tokens["alice"] = "t3";
            Equal(0, (await service.BindAccountAsync("alice", false)).ExitCode);
            Equal(2, store.Read().Document.Accounts.Count(x => string.Equals(x.Login, "Alice", StringComparison.OrdinalIgnoreCase)));
            Equal("222", store.Read().Document.Defaults["github.com"]);
            provider.Tokens["alice-new"] = "t1";
            identity.Users["t1"] = new ApiUser("111", "alice-new", "User");
            Equal(0, (await service.BindAccountAsync("alice-new", false)).ExitCode);
            Equal("alice-new", store.Read().Document.Accounts.Single(x => x.AccountId == "111").Login);
            var before = GitFingerprint(repo);
            Equal(0, (await service.BindWorkspaceAsync(repo, "111", "origin", "main", false)).ExitCode);
            var location = GitLocation(repo);
            var unverified = service.ObserveLocal(location.Root, location.Common, true);
            Equal("bound-unverified", unverified.Status);
            Equal("222", unverified.DefaultAccountId);
            Equal("unknown", unverified.GitWriteIdentity);
            Equal(false, unverified.FormalSyncAuthorized);
            var verified = await service.VerifyAsync(location.Root, location.Common);
            Equal("verified-read", verified.Status);
            Equal("true", verified.ReportedPushHint);
            Equal("unknown", verified.GitWriteIdentity);
            Equal(false, verified.FormalSyncAuthorized);
            Equal(before, GitFingerprint(repo));
            Equal("already-bound", (await service.BindWorkspaceAsync(repo, "111", "origin", "main", false)).Status);
            Equal("account-in-use", service.UnbindAccount("111").ErrorCode);
            identity.Repository = new ApiRepository("999", "789", "org/project", "true");
            Equal("remote-mismatch", (await service.VerifyAsync(location.Root, location.Common)).Status);
            identity.Repository = new ApiRepository("456", "789", "org/project", "true");
            Equal("unbound", service.UnbindWorkspace(repo).Status);
            Equal("account-unbound", service.UnbindAccount("111").Status);
            Equal("222", store.Read().Document.Defaults["github.com"]);
            Equal(before, GitFingerprint(repo));
            Assert(Directory.GetFiles(Path.GetDirectoryName(store.FilePath)!, "*.bak.*").Length > 0, "metadata backup missing");
        });
        await Case("B01 B09 repeated local observation leaves old projects untouched", () =>
        {
            var plain = Path.Combine(root, "plain");
            Directory.CreateDirectory(plain);
            File.WriteAllText(Path.Combine(plain, "README.md"), "local\n");
            var store = new BindingStore(Path.Combine(root, "readonly"));
            var service = new GitHubBindingService(store, new FakeProvider(), new FakeIdentity(), new GitTargetReader(new SafeProcessRunner()));
            var before = File.ReadAllText(Path.Combine(plain, "README.md"));
            var first = service.ObserveLocal(null, null, false);
            var second = service.ObserveLocal(null, null, false);
            Equal("local-only", first.Status);
            Equal(first, second);
            Equal(false, File.Exists(store.FilePath));
            Equal(before, File.ReadAllText(Path.Combine(plain, "README.md")));
            return Task.CompletedTask;
        });
        foreach (var item in passed) Console.WriteLine("PASS " + item);
        foreach (var item in failed) Console.WriteLine("FAIL " + item);
        Console.WriteLine("R0-A offline binding checks: " + passed.Count + " passed, " + failed.Count + " failed");
        return failed.Count == 0 ? 0 : 1;

        async Task Case(string name, Func<Task> test)
        {
            try { await test(); passed.Add(name); }
            catch (Exception ex) { failed.Add(name + ": " + ex.GetType().Name + " " + ex.Message); }
        }
    }

    private static AccountBinding Account(string id, string login) => new()
    {
        Host = "github.com", AccountId = id, Login = login, Provider = "gh", VerifiedAt = DateTimeOffset.UtcNow
    };

    private static HttpResponseMessage Json(HttpStatusCode status, string body) =>
        new(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };

    private static BindingDocument AccountDocument(string id, string login)
    {
        var document = new BindingDocument();
        document.Accounts.Add(Account(id, login));
        return document;
    }

    private static string TryWrite(BindingStore store, BindingDocument document, string? fingerprint)
    {
        try { _ = store.Write(document, fingerprint); return "written"; }
        catch (BindingException ex) when (ex.Code == "storage-conflict") { return "conflict"; }
    }

    private static void StartJunction(string link, string target)
    {
        var command = new ProcessStartInfo(Environment.GetEnvironmentVariable("ComSpec") ?? "cmd.exe")
        {
            Arguments = "/d /c mklink /J \"" + link + "\" \"" + target + "\"",
            UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true
        };
        using var process = Process.Start(command) ?? throw new InvalidOperationException("junction fixture process did not start");
        var output = process.StandardOutput.ReadToEnd();
        var error = process.StandardError.ReadToEnd();
        process.WaitForExit();
        if (process.ExitCode != 0) throw new InvalidOperationException("junction fixture creation failed: " + error + output);
    }

    private static string CreateRepo(string root, string name)
    {
        var path = Path.Combine(root, name);
        Directory.CreateDirectory(path);
        Git(path, "init", "-b", "main");
        Git(path, "config", "user.name", "Untrusted Git Author");
        Git(path, "config", "user.email", "untrusted@example.invalid");
        File.WriteAllText(Path.Combine(path, "README.md"), "baseline\n");
        Git(path, "add", "README.md");
        Git(path, "commit", "-m", "baseline");
        return path;
    }

    private static (string Root, string Common) GitLocation(string path) =>
        (RunGit(path, "rev-parse", "--show-toplevel").Trim(), RunGit(path, "rev-parse", "--path-format=absolute", "--git-common-dir").Trim());

    private static string GitFingerprint(string path) => string.Join("\n",
        RunGit(path, "rev-parse", "HEAD"),
        RunGit(path, "status", "--porcelain=v2", "--branch"),
        RunGit(path, "config", "--local", "--list"),
        RunGit(path, "show-ref"));

    private static string RunGit(string path, params string[] args)
    {
        var start = new ProcessStartInfo("git") { WorkingDirectory = path, UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true };
        start.ArgumentList.Add("-C");
        start.ArgumentList.Add(path);
        foreach (var arg in args) start.ArgumentList.Add(arg);
        using var process = Process.Start(start) ?? throw new InvalidOperationException("git did not start");
        var output = process.StandardOutput.ReadToEnd();
        var error = process.StandardError.ReadToEnd();
        process.WaitForExit();
        if (process.ExitCode != 0 && args[0] != "show-ref") throw new InvalidOperationException("git failed: " + args[0] + " " + error);
        return output;
    }

    private static void Git(string path, params string[] args) { _ = RunGit(path, args); }
    private static void Equal<T>(T expected, T actual)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual)) throw new InvalidOperationException("Expected " + expected + ", got " + actual);
    }
    private static void Assert(bool condition, string message) { if (!condition) throw new InvalidOperationException(message); }
    private sealed class FakeRunner : IProcessRunner
    {
        internal List<ProcessInvocation> Calls { get; } = [];
        internal Func<ProcessInvocation, ProcessResult> Respond { get; set; } = _ => new ProcessResult(true, 0, "", "", false);
        public Task<ProcessResult> RunAsync(ProcessInvocation invocation, CancellationToken cancellationToken = default)
        {
            Calls.Add(invocation);
            return Task.FromResult(Respond(invocation));
        }
    }

    private sealed class FakeProvider : IGitHubAccountProvider
    {
        internal Dictionary<string, string> Tokens { get; } = new(StringComparer.OrdinalIgnoreCase);
        public Task<ApiResult<IReadOnlyList<GhAccount>>> DiscoverAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult(new ApiResult<IReadOnlyList<GhAccount>>(true, Tokens.Keys.Select(x => new GhAccount("github.com", x, true, "success")).ToArray(), null));
        public Task<ApiResult<string>> GetTokenAsync(string login, CancellationToken cancellationToken = default) =>
            Task.FromResult(Tokens.TryGetValue(login, out var token) ? new ApiResult<string>(true, token, null) : new ApiResult<string>(false, null, "gh-token-unavailable"));
    }

    private sealed class FakeIdentity : IGitHubIdentityClient
    {
        internal Dictionary<string, ApiUser> Users { get; } = new(StringComparer.Ordinal);
        internal ApiRepository Repository { get; set; } = new("456", "789", "org/project", "true");
        public Task<ApiResult<ApiUser>> GetUserAsync(string token, CancellationToken cancellationToken = default) =>
            Task.FromResult(Users.TryGetValue(token, out var user) ? new ApiResult<ApiUser>(true, user, null) : new ApiResult<ApiUser>(false, null, "api-user-invalid"));
        public Task<ApiResult<ApiRepository>> GetRepositoryAsync(string token, string owner, string repository, CancellationToken cancellationToken = default) =>
            Task.FromResult(new ApiResult<ApiRepository>(true, Repository, null));
        public Task<ApiResult<ApiReference>> GetReferenceAsync(string token, string owner, string repository, string reference, CancellationToken cancellationToken = default) =>
            Task.FromResult(new ApiResult<ApiReference>(true, new ApiReference(reference, new string('a', 40)), null));
    }

    private sealed class FakeHttpHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        internal List<(Uri Uri, HttpMethod Method, string? Authorization)> Requests { get; } = [];
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests.Add((request.RequestUri!, request.Method, request.Headers.Authorization?.ToString()));
            return Task.FromResult(respond(request));
        }
    }

    private sealed class DelayedHttpHandler : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            await Task.Delay(TimeSpan.FromSeconds(2), cancellationToken);
            return Json(HttpStatusCode.OK, "{\"id\":123,\"login\":\"alice\",\"type\":\"User\"}");
        }
    }
}


