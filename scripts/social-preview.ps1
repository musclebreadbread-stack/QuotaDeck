# Builds docs/social-preview.png (1280x640) for GitHub's social preview from the medium screenshot.
# Usage: powershell -File scripts/social-preview.ps1
param([string]$Shot = "docs/screenshots/m.png", [string]$Out = "docs/social-preview.png")
Add-Type -AssemblyName System.Drawing
$W = 1280; $H = 640
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'; $g.InterpolationMode = 'HighQualityBicubic'
$g.Clear([System.Drawing.ColorTranslator]::FromHtml('#131b26'))

# screenshot on the right, with a thin frame
$img = [System.Drawing.Image]::FromFile((Resolve-Path $Shot))
$sw = 700; $sh = [int]($img.Height * $sw / $img.Width)
$sx = $W - $sw - 40; $sy = [int](($H - $sh) / 2)
$g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#2a3646'))), $sx - 2, $sy - 2, $sw + 4, $sh + 4)
$g.DrawImage($img, $sx, $sy, $sw, $sh)
$img.Dispose()

# text on the left
$ink = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#e8edf3'))
$muted = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#9aa8b8'))
$calm = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#4fc1a6'))
$fTitle = New-Object System.Drawing.Font 'Segoe UI Semibold', 50, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$fBody = New-Object System.Drawing.Font 'Segoe UI', 25, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
$fSmall = New-Object System.Drawing.Font 'Segoe UI', 19, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
$x = 48
# segmented gauge mark (the app's own motif)
for ($i = 0; $i -lt 10; $i++) {
  $b = if ($i -lt 7) { $calm } else { New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#2a3646')) }
  $g.FillRectangle($b, $x + $i * 30, 168, 24, 14)
}
$g.DrawString('QuotaDeck', $fTitle, $ink, $x - 4, 196)
$box = New-Object System.Drawing.RectangleF $x, 270, 440, 140
$g.DrawString('All your AI plans in one window: limits, balances and what the month will cost.', $fBody, $ink, $box)
$g.DrawString('Claude, ChatGPT/Codex, Gemini, OpenRouter, DeepSeek, Ollama', $fSmall, $muted, (New-Object System.Drawing.RectangleF $x, 420, 440, 60))
$g.DrawString('Open source, for Windows, macOS and Linux', $fSmall, $muted, $x, 480)
$g.Dispose()
$bmp.Save((Join-Path (Get-Location) $Out), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
"saved $Out"
