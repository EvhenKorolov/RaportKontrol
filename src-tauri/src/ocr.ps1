# Распознавание текста встроенным OCR Windows (Windows.Media.Ocr).
# Аргументы: путь к файлу (картинка или PDF), путь для результата (UTF-8), максимум страниц PDF.
param([string]$In, [string]$Out, [int]$MaxPages = 10)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]

$methods = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asTaskOp = $methods | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asTaskAct = $methods | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Op($op, [type]$t) { $task = $asTaskOp.MakeGenericMethod($t).Invoke($null, @($op)); $null = $task.Wait(-1); $task.Result }
function Wait-Act($a) { $task = $asTaskAct.Invoke($null, @($a)); $null = $task.Wait(-1) }

# язык: украинский, если установлен, иначе русский, иначе языки профиля
$engine = $null
foreach ($tag in 'uk', 'uk-UA', 'ru', 'ru-RU') {
  $lang = New-Object Windows.Globalization.Language $tag
  if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($lang)) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang); break }
}
if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
if (-not $engine) { exit 3 }

function Read-Bitmap($stream) {
  $dec = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bmp = Wait-Op ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $res = Wait-Op ($engine.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
  ($res.Lines | ForEach-Object { $_.Text }) -join "`n"
}

$file = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($In)) ([Windows.Storage.StorageFile])
$parts = @()
if ($In -match '\.pdf$') {
  $doc = Wait-Op ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
  $n = [Math]::Min([int]$doc.PageCount, $MaxPages)
  for ($i = 0; $i -lt $n; $i++) {
    $page = $doc.GetPage($i)
    $opt = New-Object Windows.Data.Pdf.PdfPageRenderOptions
    # ширина ~ 200 dpi для A4: OCR лучше читает мелкий шрифт
    $w = [Math]::Min(2400, [Math]::Max(1600, [int]($page.Size.Width * 2.8)))
    $opt.DestinationWidth = $w
    $opt.DestinationHeight = [int]($page.Size.Height * $w / $page.Size.Width)
    $ms = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    Wait-Act ($page.RenderToStreamAsync($ms, $opt))
    $parts += Read-Bitmap $ms
    $page.Dispose()
  }
} else {
  $stream = Wait-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $parts += Read-Bitmap $stream
}
[System.IO.File]::WriteAllText($Out, ($parts -join "`n`n"), (New-Object System.Text.UTF8Encoding $false))
