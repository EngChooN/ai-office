# 임시(wincheck): 설치 파일 변형판마다 설치하며 "누른 뒤 첫 창까지" 시간을 잰다. 결과는 RESULT 줄로 로그에 찍는다.
$ErrorActionPreference = 'Continue'
$tmp = $env:RUNNER_TEMP; if (-not $tmp) { $tmp = $env:TEMP }
$work = Join-Path $tmp 'wt'; New-Item -ItemType Directory $work -Force | Out-Null
$base = Join-Path $work 'orig.exe'
Invoke-WebRequest 'https://github.com/EngChooN/ai-office/releases/download/v1.10.1/AI-Office-win-x64-Setup.exe' -OutFile $base
Push-Location $work; npm pack electron-winstaller@5.4.4 | Out-Null; tar xzf (Get-ChildItem electron-winstaller-*.tgz).Name; Pop-Location
$writer = Join-Path $work 'package\vendor\WriteZipToSetup.exe'
$vdir = Join-Path $work 'v'
$sw0 = [Diagnostics.Stopwatch]::StartNew()
python -I (Join-Path $PSScriptRoot 'wintiming_prep.py') $base $writer $vdir
"prep {0:N0}s" -f $sw0.Elapsed.TotalSeconds | Write-Host
Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, OnAccessProtectionEnabled | Format-List | Out-String | Write-Host
Get-CimInstance Win32_Processor | Select-Object Name, NumberOfLogicalProcessors | Format-List | Out-String | Write-Host

$root = Join-Path $env:LOCALAPPDATA 'AI_Office'
$stemp = Join-Path $env:LOCALAPPDATA 'SquirrelTemp'
function Clean {
  Get-Process -Name 'claude-office', 'claude', 'codex*' -ErrorAction SilentlyContinue | Stop-Process -Force
  for ($i = 0; $i -lt 60 -and (Get-Process -Name 'Update', 'AI-Office-win-x64-Setup', '*-Setup' -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 500 }
  $u = Join-Path $root 'Update.exe'
  if (Test-Path $u) { Start-Process -FilePath $u -ArgumentList '--uninstall', '-s' -Wait; Start-Sleep -Seconds 3 }
  Get-Process -Name 'claude-office', 'Update' -ErrorAction SilentlyContinue | Stop-Process -Force
  foreach ($d in @($root, $stemp, (Join-Path $env:APPDATA 'AI Office'))) {
    for ($i = 0; $i -lt 10 -and (Test-Path $d); $i++) { Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 500 }
  }
}

function Time-Install($name, $run, $av) {
  Clean
  $exe = Join-Path $vdir "$name.exe"
  # 실제 사용자처럼 파일 이름은 같게
  $setup = Join-Path $work 'AI-Office-win-x64-Setup.exe'
  Copy-Item $exe $setup -Force
  Start-Sleep -Seconds 2
  $t0 = Get-Date
  $sp = Start-Process -FilePath $setup -PassThru
  $tRet = ((Get-Date) - $t0).TotalSeconds
  $r = [ordered]@{ variant = $name; run = $run; av = $av; size = (Get-Item $exe).Length; startProcRet = [math]::Round($tRet, 2) }
  $gif = $null; $gifEnd = $null; $upd = $null; $appProc = $null; $appWin = $null
  while (((Get-Date) - $t0).TotalSeconds -lt 120) {
    $now = ((Get-Date) - $t0).TotalSeconds
    $u = Get-Process -Name 'Update' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($u -and -not $upd) { $upd = ($u.StartTime - $t0).TotalSeconds }
    if ($u -and $u.MainWindowHandle -ne 0 -and -not $gif) { $gif = $now }
    if ($gif -and -not $gifEnd -and -not ($u -and $u.MainWindowHandle -ne 0)) { $gifEnd = $now }
    $a = Get-Process -Name 'claude-office' -ErrorAction SilentlyContinue
    if ($a -and -not $appProc) { $appProc = $now }
    if ($a | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle }) { $appWin = $now; break }
    Start-Sleep -Milliseconds 100
  }
  $r.setupStart = [math]::Round(($sp.StartTime - $t0).TotalSeconds, 2)
  $r.updateStart = if ($upd) { [math]::Round($upd, 2) } else { $null }
  $r.gifShown = if ($gif) { [math]::Round($gif, 2) } else { $null }
  $r.gifClosed = if ($gifEnd) { [math]::Round($gifEnd, 2) } else { $null }
  $r.appProc = if ($appProc) { [math]::Round($appProc, 2) } else { $null }
  $r.appWindow = if ($appWin) { [math]::Round($appWin, 2) } else { $null }
  Write-Host ("RESULT " + ($r | ConvertTo-Json -Compress))
}

$variants = 'base', 'ctrl', 'nodelay', 'store', 'slim', 'best'
# 가상 PC는 백신 실시간 검사가 꺼져 있다 — 꺼진 채로 한 번, 켜고 한 번(실제 PC에 가까움)
for ($run = 1; $run -le 2; $run++) { foreach ($v in $variants) { Time-Install $v $run 'off' } }
try { Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction Stop } catch { Write-Host "AV on fail: $_" }
Start-Sleep -Seconds 5
Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled, OnAccessProtectionEnabled | Format-List | Out-String | Write-Host
for ($run = 1; $run -le 2; $run++) { foreach ($v in $variants) { Time-Install $v $run 'on' } }
Clean
