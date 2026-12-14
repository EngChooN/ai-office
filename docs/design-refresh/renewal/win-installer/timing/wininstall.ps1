# 임시(wincheck): 설치 파일을 만들고, 전/후 판을 번갈아 설치하며 "누른 뒤 그림 창까지" 시간을 재고 설치 창을 찍는다.
# 결과는 RESULT 줄, 사진은 IMG 줄(base64)로 로그에 찍는다. 측정 방식은 docs/design-refresh/renewal/win-installer/timing/wintiming.ps1 과 같다.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$app = (Get-Location).Path
$tmp = $env:RUNNER_TEMP; if (-not $tmp) { $tmp = $env:TEMP }
$work = Join-Path $tmp 'wi'; New-Item -ItemType Directory $work -Force | Out-Null

$sw0 = [Diagnostics.Stopwatch]::StartNew()
node scripts/fetch-codex.mts win32-x64
$v = 'node_modules/electron-winstaller/vendor'
Copy-Item "$v/7z-x64.exe" "$v/7z.exe"; Copy-Item "$v/7z-x64.dll" "$v/7z.dll"
pnpm make:win 2>&1 | Select-Object -Last 15 | Write-Host
$setupAfter = (Get-ChildItem -Recurse out/make -Filter 'AI-Office-win-x64-Setup.exe' | Select-Object -First 1).FullName
if (-not $setupAfter) { throw '설치 파일 없음' }
"build {0:N0}s" -f $sw0.Elapsed.TotalSeconds | Write-Host
$vdir = Join-Path $work 'v'
python -I scripts/wininstall_prep.py $setupAfter (Join-Path $app 'node_modules/electron-winstaller') (Join-Path $app 'build/icon.ico') $vdir
Get-CimInstance Win32_Processor | Select-Object Name, NumberOfLogicalProcessors | Format-List | Out-String | Write-Host

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W32 {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[W32]::SetProcessDPIAware() | Out-Null
$screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
"screen $($screen.Width)x$($screen.Height)" | Write-Host
$shots = Join-Path $work 'shots'; New-Item -ItemType Directory $shots -Force | Out-Null
function Shot($name, $h) {
  $bmp = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($screen.Location, [System.Drawing.Point]::Empty, $screen.Size)
  $g.Dispose()
  # 화면 전체는 창이 뜬 뒤 두 번째 사진만(로그 크기 때문)
  if ($name -match '-01-') { $bmp.Save((Join-Path $shots "$name-full.png"), [System.Drawing.Imaging.ImageFormat]::Png) }
  $r = New-Object W32+R
  if ($h -and [W32]::GetWindowRect($h, [ref]$r)) {
    $m = 24
    $x = [math]::Max(0, $r.L - $m); $y = [math]::Max(0, $r.T - $m)
    $w = [math]::Min($screen.Width - $x, $r.Rt - $r.L + 2 * $m); $hh = [math]::Min($screen.Height - $y, $r.B - $r.T + 2 * $m)
    $crop = $bmp.Clone((New-Object System.Drawing.Rectangle $x, $y, $w, $hh), $bmp.PixelFormat)
    $crop.Save((Join-Path $shots "$name-win.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $crop.Dispose()
    Write-Host ("WINRECT $name {0},{1} {2}x{3}" -f $r.L, $r.T, ($r.Rt - $r.L), ($r.B - $r.T))
  }
  $bmp.Dispose()
}

$root = Join-Path $env:LOCALAPPDATA 'AI_Office'
$stemp = Join-Path $env:LOCALAPPDATA 'SquirrelTemp'
function Clean {
  Get-Process -Name 'claude-office', 'claude', 'codex*' -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Seconds 3
  Get-Process -Name '*-Setup', 'Update', 'WerFault' -ErrorAction SilentlyContinue | Stop-Process -Force
  for ($i = 0; $i -lt 60 -and (Get-Process -Name 'Update', '*-Setup' -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 500 }
  $u = Join-Path $root 'Update.exe'
  if (Test-Path $u) { Start-Process -FilePath $u -ArgumentList '--uninstall', '-s' -Wait; Start-Sleep -Seconds 3 }
  Get-Process -Name 'claude-office', 'Update' -ErrorAction SilentlyContinue | Stop-Process -Force
  foreach ($d in @($root, $stemp, (Join-Path $env:APPDATA 'AI Office'))) {
    for ($i = 0; $i -lt 10 -and (Test-Path $d); $i++) { Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 500 }
  }
}

function Time-Install($name, $run, $shoot) {
  Clean
  $sdir = Join-Path $work "r$run-$name"; New-Item -ItemType Directory $sdir -Force | Out-Null
  $setup = Join-Path $sdir 'AI-Office-win-x64-Setup.exe'
  Copy-Item (Join-Path $vdir "$name.exe") $setup -Force -ErrorAction Stop
  New-Item -ItemType Directory $stemp, $root -Force | Out-Null
  for ($w = 0; $w -lt 3; $w++) { $null = (Get-Date); $null = Test-Path $stemp; $null = Get-ChildItem $root -Directory -Filter 'app-*' -ErrorAction SilentlyContinue; $null = Get-Process -Name 'Update', 'claude-office' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } }
  Remove-Item $stemp, $root -Recurse -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  $t0 = Get-Date
  $sp = Start-Process -FilePath $setup -PassThru
  $r = [ordered]@{ variant = $name; run = $run; shoot = [bool]$shoot }
  $gif = $null; $gifEnd = $null; $upd = $null; $appWin = $null; $next = 0; $k = 0
  while (((Get-Date) - $t0).TotalSeconds -lt 120) {
    $now = ((Get-Date) - $t0).TotalSeconds
    $u = Get-Process -Name 'Update' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($u -and -not $upd) { $upd = ($u.StartTime - $t0).TotalSeconds }
    if ($u -and $u.MainWindowHandle -ne 0 -and -not $gif) { $gif = $now }
    if ($gif -and -not $gifEnd -and -not ($u -and $u.MainWindowHandle -ne 0)) { $gifEnd = $now }
    # 사진: 그림 창이 뜬 뒤 1.5초마다(시간 재는 회차에는 찍지 않는다)
    if ($shoot -and $gif -and -not $gifEnd -and $now -ge $next) { Shot ("{0}-{1:D2}-{2:N1}s" -f $name, $k, ($now - $gif)) $u.MainWindowHandle; $k++; $next = $now + 1.5 }
    $a = Get-Process -Name 'claude-office' -ErrorAction SilentlyContinue
    if ($a | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle }) { $appWin = $now; break }
    if ($gifEnd -and -not $u -and ($now - $gifEnd) -gt 8) { break }
    Start-Sleep -Milliseconds 100
  }
  $r.setupStart = [math]::Round(($sp.StartTime - $t0).TotalSeconds, 2)
  $r.updateStart = if ($upd) { [math]::Round($upd, 2) } else { $null }
  $r.gifShown = if ($gif) { [math]::Round($gif, 2) } else { $null }
  $r.gifClosed = if ($gifEnd) { [math]::Round($gifEnd, 2) } else { $null }
  $r.appWindow = if ($appWin) { [math]::Round($appWin, 2) } else { $null }
  Write-Host ("RESULT " + ($r | ConvertTo-Json -Compress))
}

try { Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction Stop } catch { Write-Host "AV on fail: $_" }
Start-Sleep -Seconds 5
Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled | Format-List | Out-String | Write-Host
# 처음 설치는 가상 PC마다 한 번뿐이라 wininstall.mode 의 판으로 한 번 잰다
$first = (Get-Content (Join-Path $PSScriptRoot 'wininstall.mode')).Trim()
Time-Install $first 0 $false
for ($run = 1; $run -le 3; $run++) { foreach ($n in $(if ($run % 2) { 'after', 'before' } else { 'before', 'after' })) { Time-Install $n $run $false } }
Time-Install 'after' 9 $true
Time-Install 'before' 9 $true
Clean
# 사진을 로그로 내보낸다(아티팩트 올리기가 없는 흐름이라)
foreach ($f in Get-ChildItem $shots -Filter '*.png' | Sort-Object Name) {
  $b = [Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName))
  for ($i = 0; $i -lt $b.Length; $i += 8000) { Write-Host ("IMG {0} {1}" -f $f.Name, $b.Substring($i, [math]::Min(8000, $b.Length - $i))) }
}
"total {0:N0}s" -f $sw0.Elapsed.TotalSeconds | Write-Host
