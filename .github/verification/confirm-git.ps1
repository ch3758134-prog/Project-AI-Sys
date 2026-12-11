param([int]$ElectronPid,[string]$EncodedButton)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
$button=[System.Text.Encoding]::Unicode.GetString([Convert]::FromBase64String($EncodedButton))
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class IsolatedWindows {
 public delegate bool EnumProc(IntPtr hwnd, IntPtr param);
 [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr param);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
 public static IntPtr[] ForProcess(uint pid) {
   var result=new List<IntPtr>();
   EnumWindows((hwnd,p)=>{uint owner; GetWindowThreadProcessId(hwnd,out owner); if(owner==pid)result.Add(hwnd);return true;},IntPtr.Zero);
   return result.ToArray();
 }
}
"@
$AE=[System.Windows.Automation.AutomationElement]
$tree=[System.Windows.Automation.TreeScope]
$bc=New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty,[System.Windows.Automation.ControlType]::Button)
$observed=New-Object 'System.Collections.Generic.HashSet[string]'
$end=(Get-Date).AddSeconds(25)
while((Get-Date) -lt $end){
  foreach($handle in [IsolatedWindows]::ForProcess([uint32]$ElectronPid)){
    try{
      $w=$AE::FromHandle($handle)
      if($null -eq $w){continue}
      $null=$observed.Add("Window: "+$w.Current.ClassName+" / "+$w.Current.Name)
      if($w.Current.ClassName -notmatch '#32770|TaskDialog'){continue}
      foreach($b in $w.FindAll($tree::Descendants,$bc)){
        $name=$b.Current.Name
        $null=$observed.Add("Button: "+$name)
        $normalized=($name -replace '&','' -replace '\s*\([A-Za-z]\)$','').Trim()
        if($normalized -eq $button -and $b.Current.IsEnabled){
          $pattern=$null
          if($b.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)){
            $pattern.Invoke()
            Write-Output "Confirmed native dialog: $button"
            exit 0
          }
        }
      }
    }catch{ $null=$observed.Add("UIA: "+$_.Exception.Message) }
  }
  Start-Sleep -Milliseconds 250
}
$observed | Write-Output
throw "Expected isolated Electron native dialog button not found: $button"
