using System.Text.Json;
using System.Text.RegularExpressions;

namespace Pais.Control;

internal interface IGitHubAccountProvider
{
    Task<ApiResult<IReadOnlyList<GhAccount>>> DiscoverAsync(CancellationToken cancellationToken = default);
    Task<ApiResult<string>> GetTokenAsync(string login, CancellationToken cancellationToken = default);
}

internal sealed class GitHubAccountProvider : IGitHubAccountProvider
{
    private static readonly TimeSpan CommandTimeout = TimeSpan.FromSeconds(10);
    private readonly IProcessRunner _runner;
    private readonly string? _executable;

    public GitHubAccountProvider(IProcessRunner runner, string? executablePath = null)
    {
        _runner = runner;
        _executable = ResolveExecutable(executablePath);
    }

    public async Task<ApiResult<IReadOnlyList<GhAccount>>> DiscoverAsync(CancellationToken cancellationToken = default)
    {
        if (_executable is null) return new ApiResult<IReadOnlyList<GhAccount>>(false, null, "gh-unavailable");
        var result = await _runner.RunAsync(CreateInvocation(["auth", "status", "--hostname", "github.com", "--json", "hosts", "--no-refresh"]), cancellationToken).ConfigureAwait(false);
        if (!result.Started || result.TimedOut) return new ApiResult<IReadOnlyList<GhAccount>>(false, null, result.ErrorCode ?? "gh-unavailable");
        if (result.ExitCode != 0) return new ApiResult<IReadOnlyList<GhAccount>>(false, null, "gh-auth-status-failed");
        try
        {
            using var json = JsonDocument.Parse(result.Stdout, new JsonDocumentOptions { MaxDepth = 16 });
            if (!json.RootElement.TryGetProperty("hosts", out var hosts) || hosts.ValueKind != JsonValueKind.Object)
                return new ApiResult<IReadOnlyList<GhAccount>>(false, null, "gh-output-invalid");
            if (!hosts.TryGetProperty("github.com", out var accounts) || accounts.ValueKind != JsonValueKind.Array)
                return new ApiResult<IReadOnlyList<GhAccount>>(true, Array.Empty<GhAccount>(), null);
            var discovered = new List<GhAccount>();
            foreach (var item in accounts.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.Object) return new ApiResult<IReadOnlyList<GhAccount>>(false, null, "gh-output-invalid");
                var login = JsonString(item, "user") ?? JsonString(item, "login");
                if (string.IsNullOrWhiteSpace(login) || !Regex.IsMatch(login, "^[A-Za-z0-9-]{1,39}$"))
                    return new ApiResult<IReadOnlyList<GhAccount>>(false, null, "gh-output-invalid");
                var active = item.TryGetProperty("active", out var activeValue) && activeValue.ValueKind == JsonValueKind.True;
                var state = JsonString(item, "state") ?? "unknown";
                discovered.Add(new GhAccount("github.com", login!, active, state));
            }
            return new ApiResult<IReadOnlyList<GhAccount>>(true, discovered, null);
        }
        catch (JsonException)
        {
            return new ApiResult<IReadOnlyList<GhAccount>>(false, null, "gh-output-invalid");
        }
    }

    public async Task<ApiResult<string>> GetTokenAsync(string login, CancellationToken cancellationToken = default)
    {
        if (_executable is null) return new ApiResult<string>(false, null, "gh-unavailable");
        if (!Regex.IsMatch(login ?? "", "^[A-Za-z0-9-]{1,39}$")) return new ApiResult<string>(false, null, "login-invalid");
        var result = await _runner.RunAsync(CreateInvocation(["auth", "token", "--hostname", "github.com", "--user", login!, "--no-refresh"]), cancellationToken).ConfigureAwait(false);
        if (!result.Started || result.TimedOut) return new ApiResult<string>(false, null, result.ErrorCode ?? "gh-unavailable");
        if (result.ExitCode != 0) return new ApiResult<string>(false, null, "gh-token-unavailable");
        var token = result.Stdout.Trim();
        if (token.Length is < 8 or > 4096 || token.Any(char.IsWhiteSpace))
        {
            token = "";
            return new ApiResult<string>(false, null, "gh-token-output-invalid");
        }
        return new ApiResult<string>(true, token, null);
    }

    private ProcessInvocation CreateInvocation(IReadOnlyList<string> arguments)
    {
        var environment = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (System.Collections.DictionaryEntry entry in Environment.GetEnvironmentVariables())
        {
            var name = entry.Key?.ToString();
            if (name is null || name.StartsWith("GH_", StringComparison.OrdinalIgnoreCase) ||
                name.StartsWith("GITHUB_", StringComparison.OrdinalIgnoreCase)) continue;
            if (entry.Value is string value) environment[name] = value;
        }
        environment["GH_PROMPT_DISABLED"] = "1";
        environment["GH_NO_UPDATE_NOTIFIER"] = "1";
        return new ProcessInvocation(_executable!, arguments, Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), environment, CommandTimeout);
    }

    private static string? ResolveExecutable(string? configured)
    {
        if (!string.IsNullOrWhiteSpace(configured))
            return Path.IsPathFullyQualified(configured) && File.Exists(configured) ? Path.GetFullPath(configured) : null;
        var names = OperatingSystem.IsWindows() ? new[] { "gh.exe" } : new[] { "gh" };
        foreach (var directory in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
            foreach (var name in names)
            {
                var candidate = Path.Combine(directory, name);
                if (File.Exists(candidate)) return Path.GetFullPath(candidate);
            }
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var common = new[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "GitHub CLI", "gh.exe"),
            Path.Combine(local, "Programs", "GitHub CLI", "gh.exe"),
            Path.Combine(local, "Microsoft", "WinGet", "Links", "gh.exe"),
            Path.Combine(local, "Programs", "scoop", "shims", "gh.exe")
        };
        return common.FirstOrDefault(File.Exists);
    }

    private static string? JsonString(JsonElement value, string name) =>
        value.TryGetProperty(name, out var property) && property.ValueKind == JsonValueKind.String ? property.GetString() : null;
}