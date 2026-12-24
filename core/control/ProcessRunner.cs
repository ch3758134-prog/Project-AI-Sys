using System.Diagnostics;

namespace Pais.Control;

internal interface IProcessRunner
{
    Task<ProcessResult> RunAsync(ProcessInvocation invocation, CancellationToken cancellationToken = default);
}

internal sealed class SafeProcessRunner : IProcessRunner
{
    public async Task<ProcessResult> RunAsync(ProcessInvocation invocation, CancellationToken cancellationToken = default)
    {
        if (!Path.IsPathFullyQualified(invocation.ExecutablePath))
            return new ProcessResult(false, -1, "", "", false, "executable-path-invalid");
        var start = new ProcessStartInfo
        {
            FileName = invocation.ExecutablePath,
            WorkingDirectory = Directory.Exists(invocation.WorkingDirectory) ? invocation.WorkingDirectory : Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = System.Text.Encoding.UTF8,
            StandardErrorEncoding = System.Text.Encoding.UTF8,
            CreateNoWindow = true
        };
        foreach (var argument in invocation.Arguments) start.ArgumentList.Add(argument);
        start.Environment.Clear();
        foreach (var pair in invocation.Environment) start.Environment[pair.Key] = pair.Value;
        using var process = new Process { StartInfo = start };
        try
        {
            if (!process.Start()) return new ProcessResult(false, -1, "", "", false, "process-not-started");
        }
        catch (System.ComponentModel.Win32Exception)
        {
            return new ProcessResult(false, -1, "", "", false, "process-not-started");
        }
        catch (InvalidOperationException)
        {
            return new ProcessResult(false, -1, "", "", false, "process-not-started");
        }
        var stdout = process.StandardOutput.ReadToEndAsync();
        var stderr = process.StandardError.ReadToEndAsync();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(invocation.Timeout);
        try
        {
            await process.WaitForExitAsync(timeout.Token).ConfigureAwait(false);
        }
        catch (OperationCanceledException)
        {
            try { if (!process.HasExited) process.Kill(entireProcessTree: true); } catch (InvalidOperationException) { }
            try { await process.WaitForExitAsync(CancellationToken.None).ConfigureAwait(false); } catch (InvalidOperationException) { }
            try { await Task.WhenAll(stdout, stderr).ConfigureAwait(false); } catch (IOException) { }
            return new ProcessResult(true, -1, "", "", true, "process-timeout");
        }
        return new ProcessResult(true, process.ExitCode, await stdout.ConfigureAwait(false), await stderr.ConfigureAwait(false), false);
    }
}