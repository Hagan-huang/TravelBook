param([string]$Pdf, [string]$Out)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$ops = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 }
$asOp = ($ops | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$asAct = ($ops | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
function Wait-Op($op, $type) { $t = $asOp.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$file = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($Pdf)) ([Windows.Storage.StorageFile])
$doc = Wait-Op ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$size = ""
for ($i = 0; $i -lt $doc.PageCount; $i++) {
  $p = $doc.GetPage($i); if ($i -eq 0) { $size = "$([math]::Round($p.Size.Width)),$([math]::Round($p.Size.Height))" }
  $o = New-Object Windows.Data.Pdf.PdfPageRenderOptions; $o.DestinationWidth = 420
  $s = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  $t = $asAct.Invoke($null, @($p.RenderToStreamAsync($s, $o))); $t.Wait()
  $r = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($s.GetInputStreamAt(0)); $f = [System.IO.File]::Create("$Out-$($i + 1).png"); $r.CopyTo($f); $f.Close(); $p.Dispose()
}
Write-Output "$($doc.PageCount) $size"
