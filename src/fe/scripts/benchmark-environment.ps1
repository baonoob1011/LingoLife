param(
  [string]$OutputDirectory = "world-profile-v8-ab",
  [string[]]$Sequence = @("headless", "headed", "headed", "headless", "headless", "headed", "headed", "headless", "headless", "headed"),
  [switch]$Minimal
)

$ErrorActionPreference = "Stop"
$frontendRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$outputRoot = Join-Path $frontendRoot $OutputDirectory
New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null
$nodePath = (Get-Command node).Source
$runRecords = @()

function Get-HostSnapshot {
  $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 Name, LoadPercentage, CurrentClockSpeed, MaxClockSpeed
  $battery = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1 BatteryStatus, EstimatedChargeRemaining
  $counters = Get-Counter '\Processor Information(_Total)\Actual Frequency', '\Processor(_Total)\% Processor Time', '\Memory\Available MBytes', '\GPU Engine(*)\Utilization Percentage', '\GPU Adapter Memory(*)\Shared Usage' -SampleInterval 1 -MaxSamples 1
  $counterValues = @($counters.CounterSamples | Where-Object { $_.Status -eq 0 -and $_.CookedValue -gt 0 } | ForEach-Object {
    [pscustomobject]@{ path = $_.Path; value = [math]::Round($_.CookedValue, 2) }
  })
  $topProcesses = @(Get-CimInstance Win32_PerfFormattedData_PerfProc_Process |
    Where-Object { $_.Name -notmatch '^(Idle|_Total)$' } |
    Sort-Object PercentProcessorTime -Descending |
    Select-Object -First 8 Name, IDProcess, PercentProcessorTime, WorkingSet)
  return [pscustomobject]@{
    capturedAt = (Get-Date).ToString('o')
    cpu = $cpu
    battery = $battery
    counters = $counterValues
    topProcesses = $topProcesses
  }
}

for ($index = 0; $index -lt $Sequence.Length; $index++) {
  $mode = $Sequence[$index]
  if ($mode -notin @("headless", "headed")) { throw "Unknown benchmark mode: $mode" }
  $runNumber = $index + 1
  $profileName = "run-$runNumber-$mode.json"
  $env:PROFILE_PRODUCTION = "1"
  $env:PROFILE_HEADLESS = if ($mode -eq "headless") { "1" } else { "0" }
  $env:PROFILE_SCENARIO = "idle"
  $env:PROFILE_START_X = "23.8"
  $env:PROFILE_START_Z = "28.6"
  $env:PROFILE_START_YAW = "-1.5707963267948966"
  $env:PROFILE_SAMPLE_START_MS = "20000"
  $env:QUALITIES = "1"
  $env:PROFILE_INSTRUMENT = if ($Minimal) { "0" } else { "1" }
  $env:PROFILE_OUTPUT = (Join-Path $outputRoot $profileName)
  $pre = Get-HostSnapshot
  $stdoutPath = Join-Path $outputRoot "run-$runNumber-stdout.txt"
  $stderrPath = Join-Path $outputRoot "run-$runNumber-stderr.txt"
  $process = Start-Process -FilePath $nodePath -ArgumentList "scripts/profile-world.mjs" -WorkingDirectory $frontendRoot -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
  $process.WaitForExit()
  $post = Get-HostSnapshot
  $record = [pscustomobject]@{
    run = $runNumber
    mode = $mode
    exitCode = $process.ExitCode
    profile = $profileName
    before = $pre
    after = $post
  }
  $runRecords += $record
  $runRecords | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $outputRoot "environment.json") -Encoding utf8
  Write-Output "Completed run $runNumber/$($Sequence.Length): $mode, exit $($process.ExitCode)"
  if ($process.ExitCode -ne 0) { throw "Benchmark run $runNumber failed; see $stderrPath" }
}
