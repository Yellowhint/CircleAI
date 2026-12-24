$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 4173)
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml' }
$listener.Start()
while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII, $false, 1024, $true)
    $requestLine = $reader.ReadLine()
    while ($reader.ReadLine() -ne '') { }
    $parts = $requestLine -split ' ', 3
    $method = $parts[0]
    $path = [Uri]::UnescapeDataString(([Uri]('http://localhost' + $parts[1])).AbsolutePath)
    if ($method -notin @('GET','HEAD')) { $status='405 Method Not Allowed'; $body=[Text.Encoding]::UTF8.GetBytes('Method not allowed'); $contentType='text/plain; charset=utf-8' }
    else {
      if ($path -eq '/') { $path='/index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
      if (-not $file.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)) {
        $status='404 Not Found'; $body=[Text.Encoding]::UTF8.GetBytes('Not found'); $contentType='text/plain; charset=utf-8'
      } else {
        $status='200 OK'; $body=[IO.File]::ReadAllBytes($file); $extension=[IO.Path]::GetExtension($file).ToLowerInvariant(); $contentType=$types[$extension]; if (-not $contentType) { $contentType='application/octet-stream' }
      }
    }
    $head = "HTTP/1.1 $status`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nConnection: close`r`n`r`n"
    $headerBytes=[Text.Encoding]::ASCII.GetBytes($head); $stream.Write($headerBytes,0,$headerBytes.Length)
    if ($method -ne 'HEAD' -and $body.Length -gt 0) { $stream.Write($body,0,$body.Length) }
    $stream.Flush()
  } catch { }
  finally { if ($client) { $client.Close() } }
}
