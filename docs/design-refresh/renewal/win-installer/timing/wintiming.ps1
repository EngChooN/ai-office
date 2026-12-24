# 임시(wincheck): 설치 파일 변형판마다 설치하며 "누른 뒤 첫 창까지" 시간을 잰다. 결과는 RESULT 줄로 로그에 찍는다.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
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
  # 실패한 설치는 오류 창을 띄운 채 남아 다음 설치 파일 복사를 막는다
  Start-Sleep -Seconds 3
  Get-Process -Name '*-Setup', 'Update', 'WerFault' -ErrorAction SilentlyContinue | Stop-Process -Force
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
  $sdir = Join-Path $work "r$run-$name"; New-Item -ItemType Directory $sdir -Force | Out-Null
  $setup = Join-Path $sdir 'AI-Office-win-x64-Setup.exe'
  Copy-Item $exe $setup -Force -ErrorAction Stop
  # 측정 쪽 명령을 미리 한 번 돌려 둔다(첫 설치 때 측정 반복 첫 바퀴가 몇 초씩 멈추는 것 방지)
  New-Item -ItemType Directory $stemp, $root -Force | Out-Null
  for ($w = 0; $w -lt 3; $w++) { $null = (Get-Date); $null = Test-Path $stemp; $null = Get-ChildItem $stemp -Recurse -Filter '*.nupkg' -ErrorAction SilentlyContinue; $null = Get-ChildItem $root -Directory -Filter 'app-*' -ErrorAction SilentlyContinue; $null = Get-Process -Name 'Update', 'claude-office' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } }
  Remove-Item $stemp, $root -Recurse -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  $t0 = Get-Date
  $sp = Start-Process -FilePath $setup -PassThru
  $tRet = ((Get-Date) - $t0).TotalSeconds
  $r = [ordered]@{ variant = $name; run = $run; av = $av; size = (Get-Item $exe).Length; startProcRet = [math]::Round($tRet, 2) }
  $pkgSize = $pkgSizes.$name
  $gif = $null; $gifEnd = $null; $upd = $null; $appProc = $null; $appWin = $null; $tDir = $null; $tUpd = $null; $tPkg = $null; $tAppDir = $null
  while (((Get-Date) - $t0).TotalSeconds -lt 120) {
    $now = ((Get-Date) - $t0).TotalSeconds
    if (-not $tDir -and (Test-Path $stemp)) { $tDir = ((Get-Date) - $t0).TotalSeconds }
    if (-not $tUpd -and (Get-ChildItem $stemp -Recurse -Filter 'Update.exe' -ErrorAction SilentlyContinue)) { $tUpd = ((Get-Date) - $t0).TotalSeconds }
    if (-not $tPkg) { $pk = Get-ChildItem $stemp -Recurse -Filter '*.nupkg' -ErrorAction SilentlyContinue | Select-Object -First 1; if ($pk -and $pk.Length -ge $pkgSize) { $tPkg = ((Get-Date) - $t0).TotalSeconds } }
    if (-not $tAppDir -and (Get-ChildItem $root -Directory -Filter 'app-*' -ErrorAction SilentlyContinue)) { $tAppDir = ((Get-Date) - $t0).TotalSeconds }
    $u = Get-Process -Name 'Update' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($u -and -not $upd) { $upd = ($u.StartTime - $t0).TotalSeconds }
    if ($u -and $u.MainWindowHandle -ne 0 -and -not $gif) { $gif = ((Get-Date) - $t0).TotalSeconds }
    if ($gif -and -not $gifEnd -and -not ($u -and $u.MainWindowHandle -ne 0)) { $gifEnd = ((Get-Date) - $t0).TotalSeconds }
    $a = Get-Process -Name 'claude-office' -ErrorAction SilentlyContinue
    if ($a -and -not $appProc) { $appProc = ((Get-Date) - $t0).TotalSeconds }
    if ($a | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle }) { $appWin = ((Get-Date) - $t0).TotalSeconds; break }
    if ($gifEnd -and -not $appProc -and -not $u -and ($now - $gifEnd) -gt 8) { break }
    Start-Sleep -Milliseconds 100
  }
  $r.tempDir = $tDir; $r.tempUpdateExe = $tUpd; $r.tempNupkgFull = $tPkg; $r.appDir = $tAppDir
  $r.setupStart = [math]::Round(($sp.StartTime - $t0).TotalSeconds, 2)
  $r.updateStart = if ($upd) { [math]::Round($upd, 2) } else { $null }
  $r.gifShown = if ($gif) { [math]::Round($gif, 2) } else { $null }
  $r.gifClosed = if ($gifEnd) { [math]::Round($gifEnd, 2) } else { $null }
  $r.appProc = if ($appProc) { [math]::Round($appProc, 2) } else { $null }
  $r.appWindow = if ($appWin) { [math]::Round($appWin, 2) } else { $null }
  if (-not $appWin) {
    foreach ($lg in @(Get-ChildItem $stemp, $root, $env:TEMP -Recurse -Filter '*.log' -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -gt $t0 })) { Write-Host "LOG $($lg.FullName)"; Get-Content $lg.FullName -Tail 15 | Write-Host }
  }
  Write-Host ("RESULT " + ($r | ConvertTo-Json -Compress))
}

$pkgSizes = Get-Content (Join-Path $vdir 'pkgsize.json') | ConvertFrom-Json
$variants = 'base', 'ctrl', 'nodelay', 'store', 'best', 'slim', 'slimbest'
# 가상 PC는 백신 실시간 검사가 꺼져 있다. 20분 제한 안에 끝내려고 실행마다 하나만: wintiming.mode 가 off 면 끈 채, on 이면 켜고 잰다
$cfg = (Get-Content (Join-Path $PSScriptRoot 'wintiming.mode')).Trim() -split ' '
$mode = $cfg[0]; $first = if ($cfg.Count -gt 1) { $cfg[1] } else { 'ctrl' }
if ($mode -eq 'on') {
  try { Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction Stop } catch { Write-Host "AV on fail: $_" }
  Start-Sleep -Seconds 5
  Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled, OnAccessProtectionEnabled | Format-List | Out-String | Write-Host
}
# 첫 설치는 가상 PC가 막 켜진 상태라 따로 기록(warm)하고, 순서 영향을 줄이려 회차마다 순서를 돌린다
Time-Install $first 0 $mode
if ($cfg -contains 'only') { Clean; exit 0 }
for ($run = 1; $run -le 3; $run++) { for ($k = 0; $k -lt $variants.Count; $k++) { Time-Install $variants[($k + $run) % $variants.Count] $run $mode } }
Clean
