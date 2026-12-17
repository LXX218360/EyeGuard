param([int]$StartPort = 8765)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $root

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.htm'  = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.wasm' = 'application/wasm'
  '.task' = 'application/octet-stream'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
  '.woff2'= 'font/woff2'
  '.txt'  = 'text/plain; charset=utf-8'
  '.md'   = 'text/plain; charset=utf-8'
}

# 从 8765 往后找第一个能绑定的端口，绑全部网卡方便手机访问
$listener = $null
$port = 0
for ($p = $StartPort; $p -lt ($StartPort + 20); $p++) {
  try {
    $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $p)
    $l.Start()
    $listener = $l
    $port = $p
    break
  } catch { }
}
if (-not $listener) { Write-Host '没有可用端口，请关闭占用 8765-8784 的程序后重试'; Read-Host; exit 1 }

$url = "http://localhost:$port/index.html"
$lanIp = $null
try {
  $h = [System.Net.Dns]::GetHostEntry([System.Net.Dns]::GetHostName())
  $lanIp = ($h.AddressList | Where-Object { $_.AddressFamily -eq 'InterNetwork' -and $_.IPAddressToString -notlike '169.254*' } | Select-Object -First 1).IPAddressToString
} catch { }
Write-Host ''
Write-Host '  用眼健康监测已启动' -ForegroundColor Green
Write-Host "  电脑访问：$url" -ForegroundColor Cyan
if ($lanIp) { Write-Host ("  手机访问：http://" + $lanIp + ":" + $port + "/index.html  手机与电脑连同一个WiFi") -ForegroundColor Cyan }
Write-Host '  关闭本窗口即停止服务' -ForegroundColor DarkGray
Write-Host ''
Start-Process $url

function Send-Bytes($stream, [byte[]]$bytes, [string]$type, [int]$code = 200) {
  $head = "HTTP/1.1 $code OK`r`nContent-Type: $type`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $hb = [System.Text.Encoding]::ASCII.GetBytes($head)
  $stream.Write($hb, 0, $hb.Length)
  if ($bytes.Length -gt 0) { $stream.Write($bytes, 0, $bytes.Length) }
  $stream.Flush()
}

while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $client.ReceiveTimeout = 5000
    $stream = $client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 8192, $true)
    $requestLine = $reader.ReadLine()
    if (-not $requestLine) { $client.Close(); continue }
    while ($true) {
      $line = $reader.ReadLine()
      if ($null -eq $line -or $line -eq '') { break }
    }

    $parts = $requestLine.Split(' ')
    $path = if ($parts.Length -ge 2) { $parts[1] } else { '/' }
    $path = $path.Split('?')[0]
    $path = [System.Uri]::UnescapeDataString($path)
    if ($path -eq '/' -or $path -eq '') { $path = '/index.html' }

    $full = [System.IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
    if (-not $full.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
      Send-Bytes $stream ([byte[]]@()) 'text/plain; charset=utf-8' 403
    } elseif (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
      Send-Bytes $stream ([System.Text.Encoding]::UTF8.GetBytes('404 Not Found')) 'text/plain; charset=utf-8' 404
    } else {
      $ext = [System.IO.Path]::GetExtension($full).ToLower()
      if ($mime.ContainsKey($ext)) { $type = $mime[$ext] } else { $type = 'application/octet-stream' }
      $bytes = [System.IO.File]::ReadAllBytes($full)
      Send-Bytes $stream $bytes $type
    }
  } catch {
    try { $client.Close() } catch { }
  } finally {
    try { $client.Close() } catch { }
  }
}
