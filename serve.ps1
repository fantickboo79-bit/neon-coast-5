$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 8137
$prefix = "http://localhost:$port/"

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
try {
    $listener.Start()
} catch {
    Write-Host "Port $port is busy. Opening existing server."
    Start-Process $prefix
    exit 0
}

Write-Host "Serving $root"
Write-Host "Open: $prefix"
Start-Process $prefix

$mime = @{
    '.html' = 'text/html; charset=utf-8'
    '.js'   = 'text/javascript; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.svg'  = 'image/svg+xml'
    '.ico'  = 'image/x-icon'
    '.mp4'  = 'video/mp4'
    '.mp3'  = 'audio/mpeg'
    '.webm' = 'video/webm'
}

while ($listener.IsListening) {
    try {
        $ctx = $listener.GetContext()
    } catch {
        break
    }
    $req = $ctx.Request
    $res = $ctx.Response
    try {
        $path = $req.Url.LocalPath
        if ($path -eq '/' -or $path -eq '') { $path = '/index.html' }
        $rel = [System.Uri]::UnescapeDataString($path.TrimStart('/'))
        $file = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
        $isHead = $req.HttpMethod -eq 'HEAD'
        # never serve outside the game folder
        if ($file.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
            $ext = [System.IO.Path]::GetExtension($file).ToLower()
            $type = 'application/octet-stream'
            if ($mime.ContainsKey($ext)) { $type = $mime[$ext] }
            $bytes = [System.IO.File]::ReadAllBytes($file)
            $res.ContentType = $type
            $res.Headers.Add('Cache-Control', 'no-cache')
            $res.Headers.Add('Accept-Ranges', 'none')
            $res.ContentLength64 = $bytes.Length
            if (-not $isHead) { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
        } else {
            $res.StatusCode = 404
            if (-not $isHead) {
                $msg = [System.Text.Encoding]::UTF8.GetBytes('404')
                $res.OutputStream.Write($msg, 0, $msg.Length)
            }
        }
    } catch {
        # client aborted mid-transfer (video seek / closed tab) - keep serving
    } finally {
        try { $res.Close() } catch { }
    }
}
