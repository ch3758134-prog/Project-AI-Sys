using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Win32.SafeHandles;

// Ordinary-user, foreground runner. Only the frozen CAN-Lab build or vector
// commands are supported. The caller's process tree is never targeted.
internal static class Program
{
    private const uint KillOnClose = 0x2000, CreateSuspended = 4, ExtendedStartup = 0x80000, NoWindow = 0x08000000;
    private const int JobExtendedLimit = 9, JobBasicAccounting = 1;
    private static readonly IntPtr JobListAttribute = new(0x0002000D), HandleListAttribute = new(0x00020002);
    private const int StartUseStdHandles = 0x100;
    private const int MaxBytes = 1024 * 1024;
    private static readonly string[][] Vectors = [
        ["321","7B00C801"], ["321","0000FFFF"], ["321","00010080"],
        ["322","7B00C801"], ["321","7B00"], ["321","7B00ZZ01"], ["321","7B00C801AA"], ["321"]
    ];
    static int Main(string[] args)
    {
        try
        {
            if(args.Length==3&&args[0]=="--fixture-tree")return FixtureTree(args[1],args[2]);
            if (!OperatingSystem.IsWindows() || RuntimeInformation.ProcessArchitecture != Architecture.X64 ||
                args.Length != 5 || !int.TryParse(args[3], out int index) || !int.TryParse(args[4], out int timeout) ||
                timeout < 1 || timeout > 120000)
                throw new InvalidOperationException("Fixed Windows x64 verification request required");
            string mode = args[0], cwd = CheckedDirectory(args[1]), run = CheckedDirectory(args[2]);
            // A run and its detached clone must share the same registered disposable lab.
            var scratch = Directory.GetParent(cwd) ?? throw new InvalidOperationException("Missing scratch root");
            var runs = Directory.GetParent(run) ?? throw new InvalidOperationException("Missing runs root");
            var state = runs.Parent ?? throw new InvalidOperationException("Missing state root");
            if (scratch.Name != "scratch" || runs.Name != "runs" || state.Name != "state" ||
                !Guid.TryParse(Path.GetFileName(cwd), out _) || !Guid.TryParse(Path.GetFileName(run), out _) ||
                !string.Equals(scratch.Parent?.FullName, state.Parent?.FullName, StringComparison.OrdinalIgnoreCase) ||
                !File.Exists(Path.Combine(state.FullName,"lab.json")))
                throw new InvalidOperationException("Not within the registered isolated lab");
            string dotnet = Environment.ProcessPath ?? throw new InvalidOperationException("No runtime path");
            if (!Path.GetFileName(dotnet).Equals("dotnet.exe",StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Expected fixed dotnet host");
            string[] command;
            if(mode=="build" && index==0)
                command=["build","CanLab/CanLab.csproj","-c","Release","--nologo","--disable-build-servers","-p:UseSharedCompilation=false","-p:RestoreSources="+Path.Combine(state.FullName,"packages"),"-p:NuGetAudit=false"];
            else if(mode=="vector" && index>=0 && index<Vectors.Length)
                command=[Path.Combine(cwd,"CanLab","bin","Release","net10.0","CanLab.dll"),..Vectors[index]];
            else if(mode=="tree" && index==0)
                command=[typeof(Program).Assembly.Location,"--fixture-tree",run,"0"];
            else throw new InvalidOperationException("Unknown fixed command");
            var result=Run(dotnet,command,cwd,run,timeout);
            Console.WriteLine(JsonSerializer.Serialize(result));
            return result.confirmed ? 0 : 4;
        }
        catch(Exception error){Console.Error.WriteLine(error.GetType().Name+": "+error.Message);return 4;}
    }
    // Only the fixed test tree used for E06; no arbitrary executable/argument.
    static int FixtureTree(string directory,string levelText)
    {
        string run=CheckedDirectory(directory);
        if(!int.TryParse(levelText,out int level)||level<0||level>2||!Guid.TryParse(Path.GetFileName(run),out _)||Directory.GetParent(run)?.Name!="runs")
            throw new InvalidOperationException("Invalid fixed tree fixture");
        File.WriteAllText(Path.Combine(run,"fixture-"+level+".pid"),Environment.ProcessId.ToString());
        if(level<2){
            var start=new ProcessStartInfo(Environment.ProcessPath!){UseShellExecute=false,CreateNoWindow=true};
            foreach(string arg in new[]{typeof(Program).Assembly.Location,"--fixture-tree",run,(level+1).ToString()})start.ArgumentList.Add(arg);
            using var child=Process.Start(start)??throw new InvalidOperationException("Fixture spawn failed");
            if(level==0)return 0; // Root exit must not be confused with tree completion.
        }
        Thread.Sleep(TimeSpan.FromSeconds(60));return 0;
    }
    static string CheckedDirectory(string value)
    {
        if (!Path.IsPathFullyQualified(value) || value.StartsWith(@"\\") || Path.GetFullPath(value)!=value)
            throw new InvalidOperationException("Normalized local directory required");
        for (DirectoryInfo? d=new(value);d!=null;d=d.Parent)
            if (!d.Exists || (d.Attributes&FileAttributes.ReparsePoint)!=0)
                throw new InvalidOperationException("Missing/reparse directory");
        return value;
    }
    static string Quote(string value)
    {
        // Windows CommandLineToArgvW-compatible quoting, no shell.
        var b=new StringBuilder("\"");int slashes=0;
        foreach(char c in value) {
            if(c=='\\'){slashes++;continue;}
            if(c=='"'){b.Append('\\',slashes*2+1).Append('"');slashes=0;continue;}
            b.Append('\\',slashes).Append(c);slashes=0;
        }
        return b.Append('\\',slashes*2).Append('"').ToString();
    }
    sealed record Outcome(bool confirmed,int activeCount,int exitCode,bool stopped,bool timedOut,string stdout,string stderr,int rootPid,string startedUtc);
    static Outcome Run(string exe,string[] args,string cwd,string directory,int timeout)
    {
        string suffix=Guid.NewGuid().ToString("N"), output=Path.Combine(directory,suffix+".stdout"), error=Path.Combine(directory,suffix+".stderr");
        string input=Path.Combine(directory,suffix+".stdin"); File.WriteAllBytes(input,[]);
        var sa=new SecurityAttributes{Length=Marshal.SizeOf<SecurityAttributes>(),Inherit=1};
        using var hOut=CreateFile(output,0x40000000,3,ref sa,1,0,IntPtr.Zero);
        using var hErr=CreateFile(error,0x40000000,3,ref sa,1,0,IntPtr.Zero);
        using var hIn=CreateFile(input,0x80000000,3,ref sa,3,0,IntPtr.Zero);
        if(hOut.IsInvalid||hErr.IsInvalid||hIn.IsInvalid)ThrowWin32("Create verification streams");
        using var job=CreateJobObject(IntPtr.Zero,null);
        if(job.IsInvalid)ThrowWin32("CreateJobObject");
        var limits=new ExtendedLimits();limits.Basic.LimitFlags=KillOnClose;
        if(!SetInformationJobObject(job,JobExtendedLimit,ref limits,(uint)Marshal.SizeOf<ExtendedLimits>()))ThrowWin32("Set kill-on-close");
        IntPtr size=IntPtr.Zero; InitializeProcThreadAttributeList(IntPtr.Zero,2,0,ref size);
        if(size==IntPtr.Zero)ThrowWin32("Attribute list length");
        IntPtr list=Marshal.AllocHGlobal(size), jobs=Marshal.AllocHGlobal(IntPtr.Size), handles=Marshal.AllocHGlobal(3*IntPtr.Size);
        bool initialized=false; SafeFileHandle? proc=null,thread=null;
        try{
            if(!InitializeProcThreadAttributeList(list,2,0,ref size))ThrowWin32("Initialize attributes");
            initialized=true;Marshal.WriteIntPtr(jobs,job.DangerousGetHandle());
            Marshal.WriteIntPtr(handles,0,hIn.DangerousGetHandle());Marshal.WriteIntPtr(handles,IntPtr.Size,hOut.DangerousGetHandle());Marshal.WriteIntPtr(handles,IntPtr.Size*2,hErr.DangerousGetHandle());
            if(!UpdateProcThreadAttribute(list,0,JobListAttribute,jobs,(IntPtr)IntPtr.Size,IntPtr.Zero,IntPtr.Zero))ThrowWin32("Atomic Job list");
            if(!UpdateProcThreadAttribute(list,0,HandleListAttribute,handles,(IntPtr)(3*IntPtr.Size),IntPtr.Zero,IntPtr.Zero))ThrowWin32("Restricted handle list");
            var si=new StartupInfoEx{StartupInfo=new StartupInfo{Cb=Marshal.SizeOf<StartupInfoEx>(),Flags=StartUseStdHandles,StdInput=hIn.DangerousGetHandle(),StdOutput=hOut.DangerousGetHandle(),StdError=hErr.DangerousGetHandle()},Attributes=list};
            var line=new StringBuilder(string.Join(" ",new[]{exe}.Concat(args).Select(Quote)));
            if(!CreateProcess(exe,line,IntPtr.Zero,IntPtr.Zero,true,CreateSuspended|ExtendedStartup|NoWindow,IntPtr.Zero,cwd,ref si,out var pi))ThrowWin32("CreateProcess atomic Job");
            proc=new SafeFileHandle(pi.Process,true);thread=new SafeFileHandle(pi.Thread,true);
            if(!IsProcessInJob(proc,job,out bool inJob)||!inJob)ThrowWin32("Process not confirmed in Job");
            if(ResumeThread(thread)==uint.MaxValue)ThrowWin32("ResumeThread");
            var clock=Stopwatch.StartNew();string started=DateTime.UtcNow.ToString("O");bool stopped=false,timedOut=false,overflow=false;
            while(Active(job)>0){
                stopped=File.Exists(Path.Combine(directory,"stop")); timedOut=clock.ElapsedMilliseconds>=timeout;
                overflow=new FileInfo(output).Length+new FileInfo(error).Length>MaxBytes/2;
                if(stopped||timedOut||overflow){
                    if(!TerminateJobObject(job,125))ThrowWin32("Terminate owned Job");
                    var confirmation=Stopwatch.StartNew();
                    while(Active(job)>0&&confirmation.ElapsedMilliseconds<5000)Thread.Sleep(50);
                    break;
                }
                Thread.Sleep(50);
            }
            int active=checked((int)Active(job)); bool confirmed=active==0;
            if(!GetExitCodeProcess(proc,out uint status))ThrowWin32("GetExitCodeProcess");
            hOut.Dispose();hErr.Dispose();hIn.Dispose();
            if(overflow||new FileInfo(output).Length+new FileInfo(error).Length>MaxBytes/2)throw new InvalidOperationException("Verification output exceeded limit");
            return new(confirmed,active,unchecked((int)status),stopped,timedOut,File.ReadAllText(output),File.ReadAllText(error),(int)pi.ProcessId,started);
        }
        finally{
            if(initialized)DeleteProcThreadAttributeList(list);
            Marshal.FreeHGlobal(list);Marshal.FreeHGlobal(jobs);Marshal.FreeHGlobal(handles);thread?.Dispose();proc?.Dispose();
            // The non-inheritable job handle is closed on every exit. Kill-on-close
            // applies to all processes created in it, not the caller or other tools.
        }
    }
    static uint Active(SafeFileHandle job) {
        if(!QueryInformationJobObject(job,JobBasicAccounting,out Accounting a,(uint)Marshal.SizeOf<Accounting>(),IntPtr.Zero))ThrowWin32("Query Job accounting");
        return a.ActiveProcesses;
    }
    static void ThrowWin32(string action)=>throw new Win32Exception(Marshal.GetLastWin32Error(),action);
    [StructLayout(LayoutKind.Sequential)] struct SecurityAttributes{public int Length;public IntPtr Descriptor;public int Inherit;}
    [StructLayout(LayoutKind.Sequential)] struct BasicLimits{public long PerProcess,PerJob;public uint LimitFlags;public UIntPtr MinWorkingSet,MaxWorkingSet;public uint ActiveLimit;public UIntPtr Affinity;public uint Priority,Scheduling;}
    [StructLayout(LayoutKind.Sequential)] struct IoCounters{public ulong ReadOperations,WriteOperations,OtherOperations,ReadBytes,WriteBytes,OtherBytes;}
    [StructLayout(LayoutKind.Sequential)] struct ExtendedLimits{public BasicLimits Basic;public IoCounters Io;public UIntPtr ProcessMemory,JobMemory,PeakProcess,PeakJob;}
    [StructLayout(LayoutKind.Sequential)] struct Accounting{public long TotalUser,TotalKernel,PeriodUser,PeriodKernel;public uint PageFaults,TotalProcesses,ActiveProcesses,TerminatedProcesses;}
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct StartupInfo{public int Cb;public string? Reserved,Desktop,Title;public uint X,Y,XSize,YSize,XCount,YCount,Fill;public int Flags;public short ShowWindow,Reserved2;public IntPtr Reserved2Ptr,StdInput,StdOutput,StdError;}
    [StructLayout(LayoutKind.Sequential)] struct StartupInfoEx{public StartupInfo StartupInfo;public IntPtr Attributes;}
    [StructLayout(LayoutKind.Sequential)] struct ProcessInfo{public IntPtr Process,Thread;public uint ProcessId,ThreadId;}
    [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode,EntryPoint="CreateJobObjectW")]static extern SafeFileHandle CreateJobObject(IntPtr attributes,string? name);
    [DllImport("kernel32.dll",SetLastError=true)]static extern bool SetInformationJobObject(SafeFileHandle job,int info,ref ExtendedLimits value,uint length);
    [DllImport("kernel32.dll",SetLastError=true)]static extern bool QueryInformationJobObject(SafeFileHandle job,int info,out Accounting value,uint length,IntPtr returned);
    [DllImport("kernel32.dll",SetLastError=true)]static extern bool InitializeProcThreadAttributeList(IntPtr list,int count,uint flags,ref IntPtr size);
    [DllImport("kernel32.dll",SetLastError=true)]static extern bool UpdateProcThreadAttribute(IntPtr list,uint flags,IntPtr attribute,IntPtr value,IntPtr size,IntPtr previous,IntPtr returned);
    [DllImport("kernel32.dll")]static extern void DeleteProcThreadAttributeList(IntPtr list);
    [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode,EntryPoint="CreateProcessW")]static extern bool CreateProcess(string exe,StringBuilder command,IntPtr proc,IntPtr thread,bool inherit,uint flags,IntPtr env,string cwd,ref StartupInfoEx si,out ProcessInfo pi);
    [DllImport("kernel32.dll",SetLastError=true)]static extern bool IsProcessInJob(SafeFileHandle process,SafeFileHandle job,[MarshalAs(UnmanagedType.Bool)]out bool result);
    [DllImport("kernel32.dll",SetLastError=true)]static extern uint ResumeThread(SafeFileHandle thread);
    [DllImport("kernel32.dll",SetLastError=true)]static extern bool TerminateJobObject(SafeFileHandle job,uint code);
    [DllImport("kernel32.dll",SetLastError=true)]static extern bool GetExitCodeProcess(SafeFileHandle process,out uint code);
    [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode,EntryPoint="CreateFileW")]static extern SafeFileHandle CreateFile(string path,uint access,uint share,ref SecurityAttributes security,uint creation,uint flags,IntPtr template);
}
