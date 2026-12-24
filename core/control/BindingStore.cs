using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace Pais.Control;

internal sealed class BindingStore
{
    private static readonly JsonSerializerOptions Options = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow
    };

    private readonly string _baseDirectory;
    public string FilePath { get; }

    public BindingStore(string? localAppData = null)
    {
        _baseDirectory = Path.GetFullPath(localAppData ?? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData));
        FilePath = Path.GetFullPath(Path.Combine(_baseDirectory, "Project-AI-Sys", "core", "bindings.v1.json"));
        if (!IsChildOf(FilePath, _baseDirectory)) throw new BindingException("storage-path-invalid", "Binding storage path is outside the user data root.");
    }

    public BindingRead Read()
    {
        EnsureNoReparse(Path.GetDirectoryName(FilePath)!);
        var attributes = GetAttributesOrNull(FilePath);
        if (attributes is null) return new BindingRead(new BindingDocument(), null, false);
        if ((attributes.Value & FileAttributes.Directory) != 0) throw new BindingException("storage-invalid", "The binding file path is a directory.");
        EnsureNoReparse(FilePath);
        byte[] bytes;
        try { bytes = File.ReadAllBytes(FilePath); }
        catch (UnauthorizedAccessException) { throw new BindingException("storage-access-denied", "Binding storage cannot be read."); }
        catch (IOException) { throw new BindingException("storage-read-failed", "Binding storage could not be read."); }
        if (bytes.Length > 1_048_576) throw new BindingException("storage-invalid", "Binding storage exceeds the supported size.");
        BindingDocument document;
        try { document = JsonSerializer.Deserialize<BindingDocument>(bytes, Options) ?? throw new JsonException(); }
        catch (JsonException) { throw new BindingException("storage-invalid", "Binding storage is malformed or contains unknown fields."); }
        Validate(document);
        return new BindingRead(document, Convert.ToHexString(SHA256.HashData(bytes)), true);
    }

    public string? Write(BindingDocument document, string? expectedFingerprint)
    {
        try { return WriteCore(document, expectedFingerprint); }
        catch (BindingException) { throw; }
        catch (UnauthorizedAccessException) { throw new BindingException("storage-access-denied", "Binding storage cannot be updated."); }
        catch (IOException) { throw new BindingException("storage-write-failed", "Binding storage could not be updated atomically."); }
    }

    private string? WriteCore(BindingDocument document, string? expectedFingerprint)
    {
        Validate(document);
        var bytes = JsonSerializer.SerializeToUtf8Bytes(document, Options);
        if (bytes.Length > 1_048_576) throw new BindingException("storage-invalid", "Binding storage exceeds the supported size.");
        var directory = Path.GetDirectoryName(FilePath)!;
        EnsureNoReparse(directory);
        Directory.CreateDirectory(directory);
        EnsureNoReparse(directory);
        var lockPath = FilePath + ".lock";
        EnsureNoReparse(lockPath);
        using var writeLock = AcquireWriteLock(lockPath);
        EnsureNoReparse(FilePath);
        var fileAttributes = GetAttributesOrNull(FilePath);
        if (fileAttributes is not null && (fileAttributes.Value & FileAttributes.Directory) != 0)
            throw new BindingException("storage-invalid", "The binding file path is a directory.");
        var exists = fileAttributes is not null;
        if (exists != (expectedFingerprint is not null)) throw new BindingException("storage-conflict", "Binding storage changed since it was read.");
        if (exists)
        {
            var current = SHA256.HashData(File.ReadAllBytes(FilePath));
            if (!CryptographicOperations.FixedTimeEquals(current, Convert.FromHexString(expectedFingerprint!)))
                throw new BindingException("storage-conflict", "Binding storage changed since it was read.");
        }
        var backup = exists ? FilePath + ".bak." + DateTimeOffset.UtcNow.ToString("yyyyMMddTHHmmssfffZ") + "." + Guid.NewGuid().ToString("N") : null;
        var temporary = FilePath + ".tmp." + Guid.NewGuid().ToString("N");
        try
        {
            if (exists) File.Copy(FilePath, backup!, overwrite: false);
            using (var stream = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                stream.Write(bytes);
                stream.Flush(flushToDisk: true);
            }
            EnsureNoReparse(temporary);
            if (exists) File.Replace(temporary, FilePath, null, ignoreMetadataErrors: false);
            else File.Move(temporary, FilePath, overwrite: false);
            _ = Read();
            return backup;
        }
        finally
        {
            if (File.Exists(temporary)) File.Delete(temporary);
        }
    }

    private static FileStream AcquireWriteLock(string path)
    {
        try { return new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
        catch (UnauthorizedAccessException) { throw new BindingException("storage-access-denied", "Binding storage cannot be locked for update."); }
        catch (IOException) { throw new BindingException("storage-conflict", "Another process is updating binding storage."); }
    }

    internal static void Validate(BindingDocument document)
    {
        if (document.Schema != "pais/github-binding/1" || document.Accounts is null || document.Workspaces is null || document.Defaults is null)
            throw new BindingException("storage-invalid", "Binding storage schema is unsupported.");
        if (document.Accounts.Count > 512 || document.Workspaces.Count > 10000 || document.Defaults.Count > 1)
            throw new BindingException("storage-invalid", "Binding storage exceeds collection limits.");
        var accounts = new HashSet<string>(StringComparer.Ordinal);
        foreach (var account in document.Accounts)
        {
            if (account is null || account.Host != "github.com" || account.Provider != "gh" ||
                !PositiveDecimal(account.AccountId) || !Regex.IsMatch(account.Login ?? "", "^[A-Za-z0-9-]{1,39}$") ||
                account.VerifiedAt == default || !accounts.Add(account.AccountId))
                throw new BindingException("storage-invalid", "Account metadata is invalid or duplicated.");
        }
        if (document.Defaults.Any(x => x.Key != "github.com" || !accounts.Contains(x.Value)))
            throw new BindingException("storage-invalid", "Default account reference is invalid.");
        var workspaceIds = new HashSet<string>(StringComparer.Ordinal);
        var workspacePaths = new HashSet<string>(OperatingSystem.IsWindows() ? StringComparer.OrdinalIgnoreCase : StringComparer.Ordinal);
        foreach (var workspace in document.Workspaces)
        {
            if (workspace is null || string.IsNullOrWhiteSpace(workspace.WorkspaceId) || !workspaceIds.Add(workspace.WorkspaceId) ||
                !Path.IsPathFullyQualified(workspace.CanonicalRoot) || !Path.IsPathFullyQualified(workspace.GitCommonDir) ||
                !Regex.IsMatch(workspace.RemoteName ?? "", "^[A-Za-z0-9._-]{1,64}$") || workspace.Host != "github.com" ||
                !PositiveDecimal(workspace.RepoId) || !PositiveDecimal(workspace.OwnerId) ||
                !Regex.IsMatch(workspace.FullName ?? "", "^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$") ||
                !GitRefValidator.IsBranchRef(workspace.SelectedRef) ||
                !accounts.Contains(workspace.AccountId) || workspace.BoundAt == default)
                throw new BindingException("storage-invalid", "Workspace binding metadata is invalid or references a missing account.");
            var workspacePath = Path.GetFullPath(workspace.CanonicalRoot).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + "\n" +
                Path.GetFullPath(workspace.GitCommonDir).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            if (!workspacePaths.Add(workspacePath)) throw new BindingException("storage-invalid", "Workspace binding identity is duplicated.");
        }
    }

    internal static bool PositiveDecimal(string? value) => value is not null && Regex.IsMatch(value, "^[1-9][0-9]{0,19}$");

    private static bool IsChildOf(string path, string root)
    {
        var relative = Path.GetRelativePath(root, path);
        return relative != "." && relative != ".." && !relative.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal) && !Path.IsPathRooted(relative);
    }

    private static void EnsureNoReparse(string path)
    {
        var full = Path.GetFullPath(path);
        var root = Path.GetPathRoot(full) ?? throw new BindingException("storage-path-invalid", "Binding storage path is invalid.");
        var rest = full[root.Length..];
        var current = root;
        foreach (var part in rest.Split([Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar], StringSplitOptions.RemoveEmptyEntries))
        {
            current = Path.Combine(current, part);
            var attributes = GetAttributesOrNull(current);
            if (attributes is not null && (attributes.Value & FileAttributes.ReparsePoint) != 0)
                throw new BindingException("storage-reparse-point", "Binding storage path contains a reparse point.");
        }
    }

    private static FileAttributes? GetAttributesOrNull(string path)
    {
        try { return File.GetAttributes(path); }
        catch (FileNotFoundException) { return null; }
        catch (DirectoryNotFoundException) { return null; }
        catch (UnauthorizedAccessException) { throw new BindingException("storage-access-denied", "Binding storage path cannot be inspected."); }
        catch (IOException) { throw new BindingException("storage-read-failed", "Binding storage path could not be inspected."); }
    }
}
