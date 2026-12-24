using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Pais.Control;

internal interface IGitHubIdentityClient
{
    Task<ApiResult<ApiUser>> GetUserAsync(string token, CancellationToken cancellationToken = default);
    Task<ApiResult<ApiRepository>> GetRepositoryAsync(string token, string owner, string repository, CancellationToken cancellationToken = default);
    Task<ApiResult<ApiReference>> GetReferenceAsync(string token, string owner, string repository, string fullRef, CancellationToken cancellationToken = default);
}

internal sealed class GitHubIdentityClient : IGitHubIdentityClient, IDisposable
{
    private const int MaxResponseBytes = 1_048_576;
    private readonly HttpClient _client;
    private readonly TimeSpan _requestTimeout;

    public GitHubIdentityClient(HttpMessageHandler? handler = null, TimeSpan? requestTimeout = null)
    {
        _requestTimeout = requestTimeout ?? TimeSpan.FromSeconds(10);
        if (_requestTimeout <= TimeSpan.Zero || _requestTimeout > TimeSpan.FromSeconds(10))
            throw new ArgumentOutOfRangeException(nameof(requestTimeout));
        handler ??= new HttpClientHandler { AllowAutoRedirect = false };
        if (handler is HttpClientHandler defaultHandler) defaultHandler.AllowAutoRedirect = false;
        _client = new HttpClient(handler, disposeHandler: true) { Timeout = Timeout.InfiniteTimeSpan };
    }

    public Task<ApiResult<ApiUser>> GetUserAsync(string token, CancellationToken cancellationToken = default) =>
        GetAsync("user", token, ReadUser, cancellationToken);

    public Task<ApiResult<ApiRepository>> GetRepositoryAsync(string token, string owner, string repository, CancellationToken cancellationToken = default)
    {
        if (!SafeSegment(owner) || !SafeSegment(repository)) return Task.FromResult(new ApiResult<ApiRepository>(false, null, "repository-path-invalid"));
        return GetAsync("repos/" + Uri.EscapeDataString(owner) + "/" + Uri.EscapeDataString(repository), token, ReadRepository, cancellationToken);
    }

    public Task<ApiResult<ApiReference>> GetReferenceAsync(string token, string owner, string repository, string fullRef, CancellationToken cancellationToken = default)
    {
        if (!SafeSegment(owner) || !SafeSegment(repository) || !GitRefValidator.IsBranchRef(fullRef))
            return Task.FromResult(new ApiResult<ApiReference>(false, null, "ref-invalid"));
        var branch = fullRef["refs/heads/".Length..];
        var path = "repos/" + Uri.EscapeDataString(owner) + "/" + Uri.EscapeDataString(repository) + "/git/ref/heads/" + Uri.EscapeDataString(branch);
        return GetAsync(path, token, ReadReference, cancellationToken);
    }

    public void Dispose() => _client.Dispose();

    private async Task<ApiResult<T>> GetAsync<T>(string path, string token, Func<JsonElement, T?> parse, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Any(char.IsWhiteSpace)) return new ApiResult<T>(false, default, "credential-unavailable");
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.github.com/" + path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        request.Headers.UserAgent.ParseAdd("Project-AI-Sys-Control/1.0");
        request.Headers.TryAddWithoutValidation("X-GitHub-Api-Version", "2022-11-28");
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(_requestTimeout);
        try
        {
            using var response = await _client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token).ConfigureAwait(false);
            if ((int)response.StatusCode is >= 300 and < 400) return new ApiResult<T>(false, default, "redirect-rejected");
            if (!response.IsSuccessStatusCode) return new ApiResult<T>(false, default, StatusCode(response.StatusCode, response.Headers));
            if (response.Content.Headers.ContentLength is > MaxResponseBytes) return new ApiResult<T>(false, default, "response-too-large");
            await using var stream = await response.Content.ReadAsStreamAsync(timeout.Token).ConfigureAwait(false);
            using var memory = new MemoryStream();
            var buffer = new byte[8192];
            while (true)
            {
                var read = await stream.ReadAsync(buffer, timeout.Token).ConfigureAwait(false);
                if (read == 0) break;
                if (memory.Length + read > MaxResponseBytes) return new ApiResult<T>(false, default, "response-too-large");
                memory.Write(buffer, 0, read);
            }
            using var json = JsonDocument.Parse(memory.ToArray(), new JsonDocumentOptions { MaxDepth = 32 });
            var value = parse(json.RootElement);
            return value is null ? new ApiResult<T>(false, default, "response-shape-invalid") : new ApiResult<T>(true, value, null);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return new ApiResult<T>(false, default, "request-timeout");
        }
        catch (OperationCanceledException)
        {
            return new ApiResult<T>(false, default, "operation-cancelled");
        }
        catch (HttpRequestException)
        {
            return new ApiResult<T>(false, default, "network-unavailable");
        }
        catch (JsonException)
        {
            return new ApiResult<T>(false, default, "response-json-invalid");
        }
        catch (IOException)
        {
            return new ApiResult<T>(false, default, "response-read-failed");
        }
    }

    private static ApiUser? ReadUser(JsonElement root)
    {
        var id = JsonId(root, "id");
        var login = JsonString(root, "login");
        var type = JsonString(root, "type");
        return BindingStore.PositiveDecimal(id) && login is not null && Regex.IsMatch(login, "^[A-Za-z0-9-]{1,39}$") && type is not null
            ? new ApiUser(id!, login, type)
            : null;
    }

    private static ApiRepository? ReadRepository(JsonElement root)
    {
        var id = JsonId(root, "id");
        var fullName = JsonString(root, "full_name");
        var owner = root.TryGetProperty("owner", out var ownerValue) && ownerValue.ValueKind == JsonValueKind.Object ? ownerValue : default;
        var ownerId = owner.ValueKind == JsonValueKind.Object ? JsonId(owner, "id") : null;
        var push = root.TryGetProperty("permissions", out var permissions) && permissions.ValueKind == JsonValueKind.Object &&
            permissions.TryGetProperty("push", out var pushValue)
                ? pushValue.ValueKind switch { JsonValueKind.True => "true", JsonValueKind.False => "false", _ => "unknown" }
                : "unknown";
        return BindingStore.PositiveDecimal(id) && BindingStore.PositiveDecimal(ownerId) && fullName is not null &&
            Regex.IsMatch(fullName, "^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$")
            ? new ApiRepository(id!, ownerId!, fullName, push)
            : null;
    }

    private static ApiReference? ReadReference(JsonElement root)
    {
        var fullRef = JsonString(root, "ref");
        var obj = root.TryGetProperty("object", out var objectValue) && objectValue.ValueKind == JsonValueKind.Object ? objectValue : default;
        var sha = obj.ValueKind == JsonValueKind.Object ? JsonString(obj, "sha") : null;
        return fullRef is not null && GitRefValidator.IsBranchRef(fullRef) && sha is not null && Regex.IsMatch(sha, "^[0-9a-fA-F]{40,64}$")
            ? new ApiReference(fullRef, sha)
            : null;
    }

    private static string StatusCode(HttpStatusCode status, HttpResponseHeaders headers)
    {
        if (status == HttpStatusCode.Unauthorized) return "api-unauthorized";
        if (status == HttpStatusCode.Forbidden)
            return headers.TryGetValues("X-RateLimit-Remaining", out var remaining) && remaining.FirstOrDefault() == "0" ? "api-rate-limited" : "api-forbidden";
        if ((int)status == 429) return "api-rate-limited";
        if (status == HttpStatusCode.NotFound) return "api-not-found-or-no-access";
        return (int)status >= 500 ? "api-unavailable" : "api-request-failed";
    }

    private static bool SafeSegment(string value) => !string.IsNullOrWhiteSpace(value) &&
        Regex.IsMatch(value, "^[A-Za-z0-9_.-]{1,100}$") && value is not ("." or "..");

    private static string? JsonString(JsonElement value, string name) =>
        value.ValueKind == JsonValueKind.Object && value.TryGetProperty(name, out var property) && property.ValueKind == JsonValueKind.String ? property.GetString() : null;

    private static string? JsonId(JsonElement value, string name)
    {
        if (value.ValueKind != JsonValueKind.Object || !value.TryGetProperty(name, out var property)) return null;
        var result = property.ValueKind switch
        {
            JsonValueKind.String => property.GetString(),
            JsonValueKind.Number when property.TryGetInt64(out var number) && number > 0 => number.ToString(System.Globalization.CultureInfo.InvariantCulture),
            _ => null
        };
        return BindingStore.PositiveDecimal(result) ? result : null;
    }
}

internal static class GitRefValidator
{
    public static bool IsBranchRef(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || !value.StartsWith("refs/heads/", StringComparison.Ordinal)) return false;
        var branch = value["refs/heads/".Length..];
        if (branch.Length == 0 || branch.EndsWith('/') || branch.EndsWith('.') || branch.Contains("..", StringComparison.Ordinal) ||
            branch.Contains("@{", StringComparison.Ordinal) || branch.Contains("//", StringComparison.Ordinal)) return false;
        if (branch.Any(c => c <= 0x20 || c == 0x7f || c is '~' or '^' or ':' or '?' or '*' or '[' or '\\')) return false;
        return branch.Split('/').All(part => part.Length > 0 && !part.StartsWith('.') && !part.EndsWith(".lock", StringComparison.OrdinalIgnoreCase));
    }
}
