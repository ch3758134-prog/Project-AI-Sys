using System.Text.Json;

namespace Pais.Control;

internal static class BindingCli
{
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true, PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase };

    internal static GitHubBindingService CreateService()
    {
        var runner = new SafeProcessRunner();
        var provider = new GitHubAccountProvider(runner);
        var identity = new GitHubIdentityClient();
        return new GitHubBindingService(new BindingStore(), provider, identity, new GitTargetReader(runner));
    }

    internal static async Task<int> RunAsync(string[] args)
    {
        using var service = CreateService();
        BindingCommandResult result;
        var json = args.Contains("--json", StringComparer.Ordinal);
        if (args.Length >= 2 && args[0] == "account" && args[1] == "list" && args.Skip(2).All(x => x == "--json"))
            result = await service.ListAccountsAsync().ConfigureAwait(false);
        else if (args.Length >= 2 && args[0] == "account" && args[1] == "bind")
        {
            var options = ParseOptions(args, 2, ["--login"], ["--default", "--json"]);
            result = options.Error is not null ? new BindingCommandResult(2, "invalid-input", options.Error, null)
                : await service.BindAccountAsync(options.Values.GetValueOrDefault("--login") ?? "", options.Flags.Contains("--default")).ConfigureAwait(false);
        }
        else if (args.Length >= 2 && args[0] == "account" && args[1] == "unbind")
        {
            var options = ParseOptions(args, 2, ["--id"], ["--json"]);
            result = options.Error is not null ? new BindingCommandResult(2, "invalid-input", options.Error, null)
                : service.UnbindAccount(options.Values.GetValueOrDefault("--id") ?? "");
        }
        else if (args.Length >= 1 && args[0] == "bind")
        {
            if (args.Length < 2) result = new BindingCommandResult(2, "invalid-input", "path-required", null);
            else
            {
                var options = ParseOptions(args, 2, ["--account-id", "--remote", "--ref"], ["--replace", "--json"]);
                result = options.Error is not null ? new BindingCommandResult(2, "invalid-input", options.Error, null)
                    : await service.BindWorkspaceAsync(args[1], options.Values.GetValueOrDefault("--account-id") ?? "",
                        options.Values.GetValueOrDefault("--remote") ?? "", options.Values.GetValueOrDefault("--ref") ?? "",
                        options.Flags.Contains("--replace")).ConfigureAwait(false);
            }
        }
        else if (args.Length >= 1 && args[0] == "unbind")
        {
            if (args.Length >= 2 && args[1] != "--json" && args.Skip(2).All(x => x == "--json")) result = service.UnbindWorkspace(args[1]);
            else result = new BindingCommandResult(2, "invalid-input", "path-required", null);
        }
        else result = new BindingCommandResult(2, "invalid-input", "usage", null);
        Print(result, json);
        return result.ExitCode;
    }

    internal static void Print(BindingCommandResult result, bool json)
    {
        if (json) Console.WriteLine(JsonSerializer.Serialize(result, JsonOptions));
        else
        {
            Console.WriteLine("Status: " + result.Status);
            if (result.ErrorCode is not null) Console.WriteLine("Error: " + result.ErrorCode);
            if (result.Data is not null) Console.WriteLine(JsonSerializer.Serialize(result.Data, JsonOptions));
        }
    }

    private static ParsedOptions ParseOptions(string[] args, int start, string[] valued, string[] flags)
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var allowedFlags = new HashSet<string>(flags, StringComparer.Ordinal);
        var allowedValues = new HashSet<string>(valued, StringComparer.Ordinal);
        for (var i = start; i < args.Length; i++)
        {
            var arg = args[i];
            if (!seen.Add(arg)) return new ParsedOptions(values, seen, "duplicate-option");
            if (allowedFlags.Contains(arg)) continue;
            if (allowedValues.Contains(arg) && i + 1 < args.Length && !args[i + 1].StartsWith("--", StringComparison.Ordinal))
            {
                values[arg] = args[++i];
                continue;
            }
            return new ParsedOptions(values, seen, "unknown-or-incomplete-option");
        }
        foreach (var option in valued)
            if (!values.ContainsKey(option)) return new ParsedOptions(values, seen, "required-option-missing");
        return new ParsedOptions(values, seen, null);
    }

    private sealed record ParsedOptions(Dictionary<string, string> Values, HashSet<string> Flags, string? Error);
}
