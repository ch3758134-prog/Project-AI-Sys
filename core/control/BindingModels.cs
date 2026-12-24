using System.Text.Json.Serialization;

namespace Pais.Control;

internal sealed class BindingDocument
{
    public string Schema { get; set; } = "pais/github-binding/1";
    public List<AccountBinding> Accounts { get; set; } = [];
    public Dictionary<string, string> Defaults { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    public List<WorkspaceBinding> Workspaces { get; set; } = [];
}

internal sealed class AccountBinding
{
    public string Host { get; set; } = "github.com";
    public string AccountId { get; set; } = "";
    public string Login { get; set; } = "";
    public string Provider { get; set; } = "gh";
    public DateTimeOffset VerifiedAt { get; set; }
}

internal sealed class WorkspaceBinding
{
    public string WorkspaceId { get; set; } = "";
    public string CanonicalRoot { get; set; } = "";
    public string GitCommonDir { get; set; } = "";
    public string RemoteName { get; set; } = "";
    public string Host { get; set; } = "github.com";
    public string RepoId { get; set; } = "";
    public string OwnerId { get; set; } = "";
    public string FullName { get; set; } = "";
    public string SelectedRef { get; set; } = "";
    public string AccountId { get; set; } = "";
    public DateTimeOffset BoundAt { get; set; }
}

internal sealed record BindingRead(BindingDocument Document, string? Fingerprint, bool Exists);
internal sealed record GhAccount(string Host, string Login, bool Active, string State);
internal sealed record ProcessInvocation(string ExecutablePath, IReadOnlyList<string> Arguments, string WorkingDirectory, IReadOnlyDictionary<string, string> Environment, TimeSpan Timeout);
internal sealed record ProcessResult(bool Started, int ExitCode, string Stdout, string Stderr, bool TimedOut, string? ErrorCode = null);
internal sealed record GitTarget(string CanonicalRoot, string GitCommonDir, string RemoteName, string Host, string Owner, string Repository, string FullName, string Branch, string FullRef, string? ReadUrl, string? PushUrl);
internal sealed record AccountListResult(string Status, IReadOnlyList<GhAccount> Discovered, IReadOnlyList<AccountBinding> Registered, string? ErrorCode);
internal sealed record BindingObservation(string Status, string? AccountId, string? Login, string? RepoId, string? OwnerId, string? FullName, string? Ref, string Access, string? ReportedPushHint, string GitWriteIdentity, bool FormalSyncAuthorized, DateTimeOffset? CheckedAt, string? ErrorCode, string? DefaultAccountId = null, string? RemoteName = null);
internal sealed record ApiUser(string Id, string Login, string Type);
internal sealed record ApiRepository(string Id, string OwnerId, string FullName, string? PushHint);
internal sealed record ApiReference(string FullRef, string Sha);
internal sealed record ApiResult<T>(bool Success, T? Value, string? ErrorCode);

internal sealed class BindingException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}