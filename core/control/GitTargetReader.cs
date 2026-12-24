using System.Text;
using System.Text.RegularExpressions;

namespace Pais.Control;

internal sealed class GitTargetReader(IProcessRunner runner)
{
    public async Task<ApiResult<GitTarget>> ReadAsync(string inputPath, string remoteName, string branchOrRef, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(remoteName) || remoteName.StartsWith("-", StringComparison.Ordinal) ||
            !Regex.IsMatch(remoteName, "^[A-Za-z0-9._-]{1,64}$"))
            return new ApiResult<GitTarget>(false, null, "remote-name-invalid");
        var fullRef = branchOrRef.StartsWith("refs/heads/", StringComparison.Ordinal) ? branchOrRef : "refs/heads/" + branchOrRef;
        if (!GitRefValidator.IsBranchRef(fullRef)) return new ApiResult<GitTarget>(false, null, "ref-invalid");
        string root;
        try { root = CanonicalDirectory(inputPath); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
        { return new ApiResult<GitTarget>(false, null, "workspace-path-invalid"); }

        var top = await RunGit(root, ["rev-parse", "--show-toplevel"], cancellationToken).ConfigureAwait(false);
        if (!top.Started || top.TimedOut) return new ApiResult<GitTarget>(false, null, "git-unavailable");
        if (top.ExitCode != 0) return new ApiResult<GitTarget>(false, null, "not-a-git-repository");
        root = CanonicalDirectory(top.Stdout.Trim());
        var common = await RunGit(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"], cancellationToken).ConfigureAwait(false);
        if (common.ExitCode != 0) return new ApiResult<GitTarget>(false, null, "git-common-dir-unavailable");
        var commonDir = CanonicalDirectory(Path.IsPathFullyQualified(common.Stdout.Trim()) ? common.Stdout.Trim() : Path.Combine(root, common.Stdout.Trim()));
        var fetch = await RunGit(root, ["remote", "get-url", "--all", remoteName], cancellationToken).ConfigureAwait(false);
        var push = await RunGit(root, ["remote", "get-url", "--push", "--all", remoteName], cancellationToken).ConfigureAwait(false);
        if (fetch.ExitCode != 0 || push.ExitCode != 0) return new ApiResult<GitTarget>(false, null, "remote-unavailable");
        var fetchUrls = Lines(fetch.Stdout);
        var pushUrls = Lines(push.Stdout);
        if (fetchUrls.Count != 1 || pushUrls.Count != 1) return new ApiResult<GitTarget>(false, null, "multiple-remote-targets");
        var read = ParseRemote(fetchUrls[0]);
        var write = ParseRemote(pushUrls[0]);
        if (read is null || write is null) return new ApiResult<GitTarget>(false, null, "remote-identity-unknown");
        if (!string.Equals(read.Value.FullName, write.Value.FullName, StringComparison.OrdinalIgnoreCase))
            return new ApiResult<GitTarget>(false, null, "fetch-push-remote-mismatch");
        var result = await RunGit(root, ["check-ref-format", fullRef], cancellationToken).ConfigureAwait(false);
        if (result.ExitCode != 0) return new ApiResult<GitTarget>(false, null, "ref-invalid");
        return new ApiResult<GitTarget>(true, new GitTarget(root, commonDir, remoteName, "github.com", read.Value.Owner, read.Value.Repository,
            read.Value.FullName, fullRef["refs/heads/".Length..], fullRef, fetchUrls[0], pushUrls[0]), null);
    }

    private async Task<ProcessResult> RunGit(string root, IReadOnlyList<string> arguments, CancellationToken cancellationToken)
    {
        var path = FindGit();
        if (path is null) return new ProcessResult(false, -1, "", "", false, "git-unavailable");
        var args = new List<string> { "-C", root, "-c", "core.fsmonitor=false", "-c", "maintenance.auto=false", "-c", "gc.auto=0" };
        args.AddRange(arguments);
        var environment = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (System.Collections.DictionaryEntry entry in Environment.GetEnvironmentVariables())
        {
            var name = entry.Key?.ToString();
            if (name is null || name.StartsWith("GIT_", StringComparison.OrdinalIgnoreCase)) continue;
            if (entry.Value is string value) environment[name] = value;
        }
        environment["GIT_OPTIONAL_LOCKS"] = "0";
        environment["GIT_TERMINAL_PROMPT"] = "0";
        return await runner.RunAsync(new ProcessInvocation(path, args, root, environment, TimeSpan.FromSeconds(10)), cancellationToken).ConfigureAwait(false);
    }

    private static string? FindGit()
    {
        var names = OperatingSystem.IsWindows() ? new[] { "git.exe" } : new[] { "git" };
        foreach (var directory in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
            foreach (var name in names)
            {
                var candidate = Path.Combine(directory, name);
                if (File.Exists(candidate)) return Path.GetFullPath(candidate);
            }
        return null;
    }

    private static List<string> Lines(string output) => output.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();

    private static (string Owner, string Repository, string FullName)? ParseRemote(string value)
    {
        string? path = null;
        try
        {
            if (value.StartsWith("git@github.com:", StringComparison.OrdinalIgnoreCase))
                path = value["git@github.com:".Length..];
            else if (Uri.TryCreate(value, UriKind.Absolute, out var uri))
            {
                if (uri.Query.Length != 0 || uri.Fragment.Length != 0 || uri.UserInfo.Length == 0 && value.Contains('@') ||
                    !string.Equals(uri.Host, "github.com", StringComparison.OrdinalIgnoreCase)) return null;
                if (uri.Scheme == Uri.UriSchemeHttps && uri.Port == 443 && string.IsNullOrEmpty(uri.UserInfo)) path = uri.AbsolutePath.TrimStart('/');
                else if (uri.Scheme == "ssh" && uri.UserInfo == "git" && (uri.IsDefaultPort || uri.Port == 22)) path = uri.AbsolutePath.TrimStart('/');
                else return null;
            }
        }
        catch (UriFormatException) { return null; }
        if (path is null || path.Contains('%') || path.Contains('\\') || path.EndsWith('/')) return null;
        var parts = path.Split('/');
        if (parts.Length != 2) return null;
        var owner = parts[0];
        var repository = parts[1].EndsWith(".git", StringComparison.OrdinalIgnoreCase) ? parts[1][..^4] : parts[1];
        if (!SafePart(owner) || !SafePart(repository)) return null;
        return (owner, repository, owner + "/" + repository);
    }

    private static bool SafePart(string value) =>
        value.Length is > 0 and <= 100 && value is not ("." or "..") && Regex.IsMatch(value, "^[A-Za-z0-9_.-]+$");

    private static string CanonicalDirectory(string path)
    {
        var full = Path.GetFullPath(path);
        if (!Directory.Exists(full)) throw new DirectoryNotFoundException();
        var target = new DirectoryInfo(full).ResolveLinkTarget(returnFinalTarget: true);
        return Path.GetFullPath(target?.FullName ?? full);
    }
}