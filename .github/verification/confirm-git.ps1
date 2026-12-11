param([int]$ElectronPid,[string]$Button)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root=[System.Windows.Automation.AutomationElement]::RootElement
$pc=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty,$ElectronPid)
$nc=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::NameProperty,$Button)
$bc=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Button)
$cond=New-Object System.Windows.Automation.AndCondition($nc,$bc)
$end=(Get-Date).AddSeconds(20)
while((Get-Date) -lt $end){
  foreach($w in $root.FindAll([System.Windows.Automation.TreeScope]::Children,$pc)){
    $b=$w.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$cond)
    if($null -ne $b -and $b.Current.IsEnabled){
      $pattern=$b.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
      $pattern.Invoke()
      Write-Output "Confirmed actual isolated native dialog: $Button"
      exit 0
    }
  }
  Start-Sleep -Milliseconds 250
}
throw "Expected isolated Electron native dialog button not found: $Button"
