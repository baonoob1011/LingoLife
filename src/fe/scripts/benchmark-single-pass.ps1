param([string]$OutputDirectory = "world-profile-v8-single-pass")

$ErrorActionPreference = "Stop"
$frontendRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$outputRoot = Join-Path $frontendRoot $OutputDirectory
New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null
$nodePath = (Get-Command node).Source
$sequence = @("A", "B", "B", "A", "A", "B", "B", "A", "A", "B")
$records = @()

for ($index = 0; $index -lt $sequence.Length; $index++) {
  $variant = $sequence[$index]
  $run = $index + 1
  $env:PROFILE_PRODUCTION = "1"
  $env:PROFILE_HEADLESS = "1"
  $env:PROFILE_INSTRUMENT = "0"
  $env:PROFILE_KOI_SINGLE_PASS = if ($variant -eq "B") { "1" } else { "0" }
  $env:PROFILE_SCENARIO = "idle"
  $env:PROFILE_START_X = "23.8"
  $env:PROFILE_START_Z = "28.6"
  $env:PROFILE_START_YAW = "-1.5707963267948966"
  $env:PROFILE_SAMPLE_START_MS = "20000"
  $env:QUALITIES = "1"
  $name = "run-$run-$variant.json"
  $env:PROFILE_OUTPUT = Join-Path $outputRoot $name
  $env:PROFILE_SHOT = Join-Path $outputRoot "run-$run-$variant.png"
  $stdoutPath = Join-Path $outputRoot "run-$run-stdout.txt"
  $stderrPath = Join-Path $outputRoot "run-$run-stderr.txt"
  $pre = Get-Counter '\Processor(_Total)\% Processor Time', '\Memory\Available MBytes', '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -MaxSamples 1
  $process = Start-Process -FilePath $nodePath -ArgumentList "scripts/profile-world.mjs" -WorkingDirectory $frontendRoot -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
  $process.WaitForExit()
  $records += [pscustomobject]@{
    run = $run
    variant = $variant
    exitCode = $process.ExitCode
    profile = $name
    before = @($pre.CounterSamples | Where-Object { $_.Status -eq 0 -and $_.CookedValue -gt 0 } | ForEach-Object {
      [pscustomobject]@{ path = $_.Path; value = [math]::Round($_.CookedValue, 2) }
    })
  }
  $records | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $outputRoot "environment.json") -Encoding utf8
  Write-Output "Completed $run/$($sequence.Length): $variant, exit $($process.ExitCode)"
  if ($process.ExitCode -ne 0) { throw "Run $run failed; see $stderrPath" }
}
