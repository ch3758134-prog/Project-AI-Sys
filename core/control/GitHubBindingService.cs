using System.Text.RegularExpressions;

namespace Pais.Control;

internal sealed record BindingCommandResult(int ExitCode, string Status, string? ErrorCode, object? Data);

internal sealed class GitHubBindingService(BindingStore store, IGitHubAccountProvider provider, IGitHubIdentityClient identity, GitTargetReader targetReader) : IDisposable
{
    private const int OperationTimeoutSeconds = 45;

    public async Task<BindingCommandResult> ListAccountsAsync(CancellationToken cancellationToken = default)
    {
        using var deadline = CreateDeadline(cancellationToken);
        cancellationToken = deadline.Token;
        try
        {
            var read = store.Read();
            var discovered = await provider.DiscoverAsync(cancellationToken).ConfigureAwait(false);
            return discovered.Success
                ? new BindingCommandResult(0, "available", null, new AccountListResult("available", discovered.Value ?? [], read.Document.Accounts, null))
                : new BindingCommandResult(4, discovered.ErrorCode ?? "gh-unavailable", discovered.ErrorCode ?? "gh-unavailable",
                    new AccountListResult("auth-unavailable", [], read.Document.Accounts, discovered.ErrorCode));
        }
        catch (BindingException ex) { return Failure(ex); }
    }

    public async Task<BindingCommandResult> BindAccountAsync(string login, bool makeDefault, CancellationToken cancellationToken = default)
    {
        if (!ValidLogin(login)) return Input("login-invalid");
        using var deadline = CreateDeadline(cancellationToken);
        cancellationToken = deadline.Token;
        try
        {
            var read = store.Read();
            var tokenResult = await provider.GetTokenAsync(login, cancellationToken).ConfigureAwait(false);
            if (!tokenResult.Success || tokenResult.Value is null) return ToolFailure(tokenResult.ErrorCode ?? "gh-token-unavailable");
            var token = tokenResult.Value;
            ApiResult<ApiUser> user;
            try { user = await identity.GetUserAsync(token, cancellationToken).ConfigureAwait(false); }
            finally { token = ""; }
            if (cancellationToken.IsCancellationRequested) return ToolFailure("operation-timeout");
            if (!user.Success || user.Value is null) return VerificationFailure(user.ErrorCode ?? "api-user-invalid");
            if (!string.Equals(user.Value.Type, "User", StringComparison.Ordinal)) return VerificationFailure("account-type-unsupported");
            if (!string.Equals(user.Value.Login, login, StringComparison.OrdinalIgnoreCase)) return VerificationFailure("account-login-mismatch");
            var now = DateTimeOffset.UtcNow;
            var existing = read.Document.Accounts.SingleOrDefault(x => x.Host == "github.com" && x.AccountId == user.Value.Id);
            if (existing is null)
                read.Document.Accounts.Add(new AccountBinding { Host = "github.com", AccountId = user.Value.Id, Login = user.Value.Login, Provider = "gh", VerifiedAt = now });
            else
            {
                existing.Login = user.Value.Login;
                existing.VerifiedAt = now;
            }
            if (makeDefault) read.Document.Defaults["github.com"] = user.Value.Id;
            var backup = store.Write(read.Document, read.Fingerprint);
            return new BindingCommandResult(0, "account-bound", null, new { account = new { host = "github.com", id = user.Value.Id, login = user.Value.Login, provider = "gh" }, isDefault = makeDefault, backup });
        }
        catch (BindingException ex) { return Failure(ex); }
    }

    public BindingObservation ObserveLocal(string? canonicalRoot, string? gitCommonDir, bool hasRemote)
    {
        try
        {
            var read = store.Read();
            var defaultId = read.Document.Defaults.GetValueOrDefault("github.com");
            if (canonicalRoot is null) return Empty(hasRemote ? "unbound" : "local-only", null, defaultAccountId: defaultId);
            var binding = read.Document.Workspaces.SingleOrDefault(x => SamePath(x.CanonicalRoot, canonicalRoot) && gitCommonDir is not null && SamePath(x.GitCommonDir, gitCommonDir));
            if (binding is null) return Empty(hasRemote ? "unbound" : "local-only", null, defaultAccountId: defaultId);
            var account = read.Document.Accounts.SingleOrDefault(x => x.AccountId == binding.AccountId && x.Host == binding.Host);
            if (account is null) return Empty("storage-invalid", null, "account-reference-invalid", defaultAccountId: defaultId);
            return new BindingObservation("bound-unverified", account.AccountId, account.Login, binding.RepoId, binding.OwnerId, binding.FullName,
                binding.SelectedRef, "unknown", "unknown", "unknown", false, null, null, defaultId, binding.RemoteName);
        }
        catch (BindingException ex) { return Empty("storage-invalid", null, ex.Code); }
    }

    public async Task<BindingObservation> VerifyAsync(string canonicalRoot, string gitCommonDir, CancellationToken cancellationToken = default)
    {
        using var deadline = CreateDeadline(cancellationToken);
        cancellationToken = deadline.Token;
        var local = ObserveLocal(canonicalRoot, gitCommonDir, hasRemote: true);
        if (local.Status == "storage-invalid") return local;
        if (local.Status != "bound-unverified" || local.AccountId is null || local.Login is null || local.RemoteName is null || local.Ref is null)
            return Empty(local.Status, null, "workspace-unbound", defaultAccountId: local.DefaultAccountId);
        try
        {
            var read = store.Read();
            var binding = read.Document.Workspaces.SingleOrDefault(x => SamePath(x.CanonicalRoot, canonicalRoot) && SamePath(x.GitCommonDir, gitCommonDir));
            var account = binding is null ? null : read.Document.Accounts.SingleOrDefault(x => x.AccountId == binding.AccountId);
            if (binding is null || account is null) return Empty("storage-invalid", null, "binding-reference-invalid", defaultAccountId: local.DefaultAccountId);
            var target = await targetReader.ReadAsync(canonicalRoot, binding.RemoteName, binding.SelectedRef, cancellationToken).ConfigureAwait(false);
            if (cancellationToken.IsCancellationRequested) return Empty("auth-unavailable", account.AccountId, "operation-timeout", binding.RemoteName, local.DefaultAccountId);
            if (!target.Success || target.Value is null) return Empty("remote-mismatch", account.AccountId, target.ErrorCode);
            if (!TargetMatches(binding, target.Value)) return Empty("remote-mismatch", account.AccountId, "bound-target-mismatch");
            var verified = await VerifyIdentityAsync(account, target.Value, cancellationToken).ConfigureAwait(false);
            if (cancellationToken.IsCancellationRequested) return Empty("auth-unavailable", account.AccountId, "operation-timeout", binding.RemoteName, local.DefaultAccountId);
            if (verified.Success && verified.Value is not null)
            {
                if (verified.Value.Repository.Id != binding.RepoId || verified.Value.Repository.OwnerId != binding.OwnerId)
                    return Empty("remote-mismatch", account.AccountId, "repository-identity-changed", binding.RemoteName);
                return ToObservation("verified-read", account, target.Value, verified.Value);
            }
            return Empty(verified.ErrorCode == "account-id-mismatch" ? "account-mismatch" : IsUnavailable(verified.ErrorCode) ? "auth-unavailable" : "access-unknown",
                account.AccountId, verified.ErrorCode, binding.RemoteName, local.DefaultAccountId);
        }
        catch (BindingException ex) { return Empty("storage-invalid", local.DefaultAccountId, ex.Code); }
    }

    public async Task<BindingCommandResult> BindWorkspaceAsync(string path, string accountId, string remoteName, string branch, bool replace, CancellationToken cancellationToken = default)
    {
        if (!BindingStore.PositiveDecimal(accountId) || string.IsNullOrWhiteSpace(remoteName) || string.IsNullOrWhiteSpace(branch))
            return Input("binding-input-invalid");
        using var deadline = CreateDeadline(cancellationToken);
        cancellationToken = deadline.Token;
        try
        {
            var read = store.Read();
            var account = read.Document.Accounts.SingleOrDefault(x => x.Host == "github.com" && x.AccountId == accountId);
            if (account is null) return VerificationFailure("registered-account-required");
            var target = await targetReader.ReadAsync(path, remoteName, branch, cancellationToken).ConfigureAwait(false);
            if (cancellationToken.IsCancellationRequested) return ToolFailure("operation-timeout");
            if (!target.Success || target.Value is null) return VerificationFailure(target.ErrorCode ?? "remote-identity-unknown");
            var existing = read.Document.Workspaces.SingleOrDefault(x => SamePath(x.CanonicalRoot, target.Value.CanonicalRoot) && SamePath(x.GitCommonDir, target.Value.GitCommonDir));
            var same = existing is not null && TargetMatches(existing, target.Value) && existing.AccountId == accountId;
            if (existing is not null && !same && !replace) return VerificationFailure("explicit-replace-required");
            var verified = await VerifyIdentityAsync(account, target.Value, cancellationToken).ConfigureAwait(false);
            if (cancellationToken.IsCancellationRequested) return ToolFailure("operation-timeout");
            if (!verified.Success || verified.Value is null) return VerificationFailure(verified.ErrorCode ?? "verification-failed");
            var repositoryIdentityChanged = existing is not null && same &&
                (existing.RepoId != verified.Value.Repository.Id || existing.OwnerId != verified.Value.Repository.OwnerId);
            if (repositoryIdentityChanged && !replace) return VerificationFailure("explicit-replace-required");
            if (same && !repositoryIdentityChanged) return new BindingCommandResult(0, "already-bound", null, ToObservation("verified-read", account, target.Value, verified.Value));
            if (existing is not null) read.Document.Workspaces.Remove(existing);
            read.Document.Workspaces.Add(new WorkspaceBinding
            {
                WorkspaceId = existing?.WorkspaceId ?? Guid.NewGuid().ToString("N"),
                CanonicalRoot = target.Value.CanonicalRoot,
                GitCommonDir = target.Value.GitCommonDir,
                RemoteName = target.Value.RemoteName,
                Host = target.Value.Host,
                RepoId = verified.Value.Repository.Id,
                OwnerId = verified.Value.Repository.OwnerId,
                FullName = verified.Value.Repository.FullName,
                SelectedRef = verified.Value.Reference.FullRef,
                AccountId = account.AccountId,
                BoundAt = DateTimeOffset.UtcNow
            });
            var backup = store.Write(read.Document, read.Fingerprint);
            return new BindingCommandResult(0, "bound", null, new { observation = ToObservation("verified-read", account, target.Value, verified.Value), backup });
        }
        catch (BindingException ex) { return Failure(ex); }
    }

    public BindingCommandResult UnbindWorkspace(string path)
    {
        try
        {
            var read = store.Read();
            var canonical = CanonicalDirectory(path);
            var existing = read.Document.Workspaces.SingleOrDefault(x => SamePath(x.CanonicalRoot, canonical));
            if (existing is null) return new BindingCommandResult(0, "not-bound", null, null);
            read.Document.Workspaces.Remove(existing);
            var backup = store.Write(read.Document, read.Fingerprint);
            return new BindingCommandResult(0, "unbound", null, new { workspaceId = existing.WorkspaceId, backup });
        }
        catch (BindingException ex) { return Failure(ex); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
        { return new BindingCommandResult(2, "workspace-invalid", "workspace-path-invalid", null); }
    }

    public BindingCommandResult UnbindAccount(string accountId)
    {
        if (!BindingStore.PositiveDecimal(accountId)) return Input("account-id-invalid");
        try
        {
            var read = store.Read();
            if (read.Document.Workspaces.Any(x => x.AccountId == accountId)) return VerificationFailure("account-in-use");
            var account = read.Document.Accounts.SingleOrDefault(x => x.AccountId == accountId);
            if (account is null) return new BindingCommandResult(0, "not-registered", null, null);
            read.Document.Accounts.Remove(account);
            if (read.Document.Defaults.TryGetValue("github.com", out var defaultId) && defaultId == accountId)
                read.Document.Defaults.Remove("github.com");
            var backup = store.Write(read.Document, read.Fingerprint);
            return new BindingCommandResult(0, "account-unbound", null, new { accountId, backup });
        }
        catch (BindingException ex) { return Failure(ex); }
    }

    public void Dispose()
    {
        if (identity is IDisposable disposable) disposable.Dispose();
    }

    private async Task<ApiResult<VerifiedIdentity>> VerifyIdentityAsync(AccountBinding account, GitTarget target, CancellationToken cancellationToken)
    {
        var tokenResult = await provider.GetTokenAsync(account.Login, cancellationToken).ConfigureAwait(false);
        if (!tokenResult.Success || tokenResult.Value is null) return new ApiResult<VerifiedIdentity>(false, null, tokenResult.ErrorCode ?? "gh-token-unavailable");
        var token = tokenResult.Value;
        try
        {
            var user = await identity.GetUserAsync(token, cancellationToken).ConfigureAwait(false);
            if (!user.Success || user.Value is null) return new ApiResult<VerifiedIdentity>(false, null, user.ErrorCode ?? "api-user-invalid");
            if (!string.Equals(user.Value.Type, "User", StringComparison.Ordinal)) return new ApiResult<VerifiedIdentity>(false, null, "account-type-unsupported");
            if (!string.Equals(user.Value.Id, account.AccountId, StringComparison.Ordinal)) return new ApiResult<VerifiedIdentity>(false, null, "account-id-mismatch");
            if (!string.Equals(user.Value.Login, account.Login, StringComparison.OrdinalIgnoreCase)) return new ApiResult<VerifiedIdentity>(false, null, "account-login-changed");
            var repo = await identity.GetRepositoryAsync(token, target.Owner, target.Repository, cancellationToken).ConfigureAwait(false);
            if (!repo.Success || repo.Value is null) return new ApiResult<VerifiedIdentity>(false, null, repo.ErrorCode ?? "repo-unavailable");
            if (repo.Value.FullName is null || !string.Equals(repo.Value.FullName, target.FullName, StringComparison.OrdinalIgnoreCase))
                return new ApiResult<VerifiedIdentity>(false, null, "repo-path-mismatch");
            var reference = await identity.GetReferenceAsync(token, target.Owner, target.Repository, target.FullRef, cancellationToken).ConfigureAwait(false);
            if (!reference.Success || reference.Value is null) return new ApiResult<VerifiedIdentity>(false, null, reference.ErrorCode ?? "ref-unavailable");
            if (!string.Equals(reference.Value.FullRef, target.FullRef, StringComparison.Ordinal)) return new ApiResult<VerifiedIdentity>(false, null, "ref-mismatch");
            return new ApiResult<VerifiedIdentity>(true, new VerifiedIdentity(user.Value, repo.Value, reference.Value), null);
        }
        finally
        {
            token = "";
        }
    }

    private static bool TargetMatches(WorkspaceBinding binding, GitTarget target) =>
        binding.Host == target.Host && binding.RemoteName == target.RemoteName &&
        string.Equals(binding.FullName, target.FullName, StringComparison.OrdinalIgnoreCase) &&
        binding.SelectedRef == target.FullRef;

    private static BindingObservation ToObservation(string status, AccountBinding account, GitTarget target, VerifiedIdentity identity) =>
        new(status, account.AccountId, identity.User.Login, identity.Repository.Id, identity.Repository.OwnerId, identity.Repository.FullName,
            identity.Reference.FullRef, "ref-readable", identity.Repository.PushHint ?? "unknown", "unknown", false, DateTimeOffset.UtcNow, null);

    private static BindingObservation Empty(string status, string? accountId, string? error = null, string? remoteName = null, string? defaultAccountId = null) =>
        new(status, accountId, null, null, null, null, null, "unknown", "unknown", "unknown", false, null, error, defaultAccountId, remoteName);

    private static BindingCommandResult Failure(BindingException ex) =>
        new(ex.Code.StartsWith("storage", StringComparison.Ordinal) ? 4 : 3, ex.Code, ex.Code, null);

    private static BindingCommandResult Input(string code) => new(2, "invalid-input", code, null);
    private static BindingCommandResult VerificationFailure(string code) => new(3, code, code, null);
    private static BindingCommandResult ToolFailure(string code) => new(4, code, code, null);

    private static CancellationTokenSource CreateDeadline(CancellationToken cancellationToken)
    {
        var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        deadline.CancelAfter(TimeSpan.FromSeconds(OperationTimeoutSeconds));
        return deadline;
    }

    private static bool IsUnavailable(string? code) => code is "gh-unavailable" or "gh-token-unavailable" or "network-unavailable" or
        "request-timeout" or "operation-cancelled" or "operation-timeout" or "process-timeout";

    private static bool ValidLogin(string? login) => login is not null && Regex.IsMatch(login, "^[A-Za-z0-9-]{1,39}$");
    private static bool SamePath(string left, string right) => string.Equals(Path.GetFullPath(left).TrimEnd('\\', '/'), Path.GetFullPath(right).TrimEnd('\\', '/'), OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal);
    private static string CanonicalDirectory(string path)
    {
        var full = Path.GetFullPath(path);
        if (!Directory.Exists(full)) throw new DirectoryNotFoundException();
        var target = new DirectoryInfo(full).ResolveLinkTarget(returnFinalTarget: true);
        return Path.GetFullPath(target?.FullName ?? full);
    }

    private sealed record VerifiedIdentity(ApiUser User, ApiRepository Repository, ApiReference Reference);
}
