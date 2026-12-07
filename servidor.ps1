# Servidor local para usar la app en la computadora (no necesita instalar nada).
# Lo más fácil: doble clic en "Abrir Mis Finanzas.bat".
# Si ya está corriendo, solo abre el navegador.
#
# Nota: el navegador guarda tus datos por dirección (http://localhost:5173).
# Por eso siempre intenta usar el puerto 5173: si usas otro puerto verás la app vacía.
param([int]$Port = 5173, [switch]$NoBrowser)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = "http://localhost:$Port/"

function Open-App($address) {
  if (-not $NoBrowser) { Start-Process $address }
}

# ¿Ya hay algo en ese puerto?
try {
  $probe = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
  if ($probe.Content -match 'Mis Finanzas') {
    Write-Host "Mis Finanzas ya estaba abierta en $url"
    Open-App $url
    exit 0
  }
  Write-Host "El puerto $Port lo está usando otro programa. Cierra ese programa o usa: servidor.ps1 -Port 5174" -ForegroundColor Yellow
  Write-Host "(Ojo: con otro puerto la app empieza vacía, porque el navegador guarda los datos por dirección.)" -ForegroundColor Yellow
  exit 1
} catch {
  # No respondió nadie: el puerto está libre, seguimos.
}

$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json'; '.svg' = 'image/svg+xml'
  '.png' = 'image/png'; '.ico' = 'image/x-icon'; '.md' = 'text/plain; charset=utf-8'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try {
  $listener.Start()
} catch {
  Write-Host "No se pudo abrir el puerto $Port`: $($_.Exception.InnerException.Message)" -ForegroundColor Red
  Write-Host "Prueba con otro puerto:  servidor.ps1 -Port 5174" -ForegroundColor Yellow
  exit 1
}

Write-Host "Mis Finanzas corriendo en $url"
Write-Host "Deja esta ventana abierta mientras usas la app. Ciérrala (o Ctrl+C) para detenerla."
Open-App $url

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($rel -eq '') { $rel = 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if ($file.StartsWith($root) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $ext = [IO.Path]::GetExtension($file).ToLower()
      if ($mime.ContainsKey($ext)) { $res.ContentType = $mime[$ext] } else { $res.ContentType = 'application/octet-stream' }
      $res.Headers.Add('Cache-Control', 'no-cache')
    } else {
      $res.StatusCode = 404
      $bytes = [Text.Encoding]::UTF8.GetBytes('No encontrado')
    }
    $res.ContentLength64 = $bytes.Length
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  } catch {
    $res.StatusCode = 500
  } finally {
    $res.OutputStream.Close()
  }
}
