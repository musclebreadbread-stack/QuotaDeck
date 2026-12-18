# Dev helper: resize the QuotaDeck window and save a PNG of it (used for README screenshots).
# Usage: powershell -File scripts/capture-window.ps1 -Width 720 -Height 420 -Out docs/screenshots/m.png
param([int]$Width = 720, [int]$Height = 420, [string]$Out = "shot.png", [string]$Process = "quotadeck")
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class QdWin {
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  public struct RECT { public int L, T, R, B; }
}
"@
[QdWin]::SetProcessDpiAwarenessContext([IntPtr]-4) | Out-Null   # per-monitor v2
$p = Get-Process $Process -ErrorAction Stop | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
$h = $p.MainWindowHandle
[QdWin]::ShowWindow($h, 5) | Out-Null
$scale = [QdWin]::GetDpiForWindow($h) / 96.0
[QdWin]::SetWindowPos($h, [IntPtr]::Zero, 80, 80, [int]($Width * $scale), [int]($Height * $scale), 0x0014) | Out-Null
Start-Sleep -Milliseconds 900
$r = New-Object QdWin+RECT
[QdWin]::GetWindowRect($h, [ref]$r) | Out-Null
$bmp = New-Object System.Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc()
[QdWin]::PrintWindow($h, $hdc, 2) | Out-Null   # PW_RENDERFULLCONTENT
$g.ReleaseHdc($hdc); $g.Dispose()
$dir = Split-Path -Parent $Out
if ($dir) { New-Item -ItemType Directory -Force $dir | Out-Null }
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
"saved $Out ($($r.R - $r.L)x$($r.B - $r.T), scale $scale)"
