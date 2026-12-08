# Servidor estático mínimo para verificar Neura SIN Node (solo desarrollo).
#
# El flujo normal es `npm run dev` (Vite). Este servidor existe para poder abrir la app,
# comprobar tipos y ejecutar las pruebas en un navegador cuando aún no hay Node instalado:
# sirve los archivos tal cual y un service worker (herramientas/sw-dev.js) transpila el
# TypeScript al vuelo. No se usa en producción ni se incluye en ninguna compilación.
#
# Uso (desde la raíz del proyecto):
#   powershell -NoProfile -Command "Invoke-Expression (Get-Content -Raw -Encoding UTF8 'herramientas/servidor.ps1')"

$ErrorActionPreference = 'Stop'
$puerto = 5173
if ($env:NEURA_PUERTO) { $puerto = [int]$env:NEURA_PUERTO }
$raiz = (Get-Location).Path
if (-not (Test-Path -LiteralPath (Join-Path $raiz 'herramientas/servidor.ps1'))) {
  throw 'Ejecuta este servidor desde la raiz del proyecto.'
}

$tipos = @{
  '.html' = 'text/html; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'
  '.ts' = 'text/plain; charset=utf-8'
  '.tsx' = 'text/plain; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg' = 'image/svg+xml'
  '.png' = 'image/png'
  '.ico' = 'image/x-icon'
  '.woff2' = 'font/woff2'
  '.txt' = 'text/plain; charset=utf-8'
  '.md' = 'text/plain; charset=utf-8'
}

function Enviar($respuesta, [byte[]]$bytes, [string]$tipo, [int]$estado, [string]$real) {
  $respuesta.StatusCode = $estado
  $respuesta.ContentType = $tipo
  $respuesta.Headers['Cache-Control'] = 'no-store'
  $respuesta.Headers['Service-Worker-Allowed'] = '/'
  if ($real) { $respuesta.Headers['X-Ruta-Real'] = $real }
  $respuesta.ContentLength64 = $bytes.Length
  if ($bytes.Length -gt 0) { $respuesta.OutputStream.Write($bytes, 0, $bytes.Length) }
}

function Texto([string]$t) { return ,[Text.Encoding]::UTF8.GetBytes($t) }

# Busca el archivo pedido: tal cual, con extensión TypeScript, como índice de carpeta o en public/.
function Resolver([string]$ruta) {
  $rel = $ruta.TrimStart('/').Replace('/', '\')
  $candidatos = @($rel, "$rel.ts", "$rel.tsx", "$rel\index.ts", "$rel\index.tsx", "public\$rel")
  foreach ($c in $candidatos) {
    $completo = [IO.Path]::GetFullPath((Join-Path $raiz $c))
    if (-not $completo.StartsWith($raiz, [StringComparison]::OrdinalIgnoreCase)) { continue }
    if (Test-Path -LiteralPath $completo -PathType Leaf) { return $completo }
  }
  return $null
}

$oyente = New-Object System.Net.HttpListener
$oyente.Prefixes.Add("http://localhost:$puerto/")
$oyente.Start()
Write-Output "Neura (verificacion sin Node): http://localhost:$puerto/"

$seguir = $true
while ($seguir -and $oyente.IsListening) {
  $ctx = $oyente.GetContext()
  $pet = $ctx.Request
  $res = $ctx.Response
  try {
    $ruta = [Uri]::UnescapeDataString($pet.Url.AbsolutePath)
    if ($ruta -eq '/__parar') {
      Enviar $res (Texto 'adios') 'text/plain; charset=utf-8' 200 $null
      $seguir = $false
    }
    elseif ($ruta -eq '/__lista') {
      $lista = @()
      foreach ($carpeta in 'src', 'pruebas') {
        $base = Join-Path $raiz $carpeta
        if (Test-Path -LiteralPath $base) {
          $lista += Get-ChildItem -LiteralPath $base -Recurse -File | ForEach-Object { $_.FullName.Substring($raiz.Length).Replace('\', '/') }
        }
      }
      $json = '[' + (($lista | ForEach-Object { '"' + $_ + '"' }) -join ',') + ']'
      Enviar $res (Texto $json) 'application/json; charset=utf-8' 200 $null
    }
    else {
      if ($ruta -eq '/') { $ruta = '/index.html' }
      $archivo = Resolver $ruta
      if (-not $archivo) {
        Enviar $res (Texto "No existe: $ruta") 'text/plain; charset=utf-8' 404 $null
      }
      else {
        $ext = [IO.Path]::GetExtension($archivo).ToLowerInvariant()
        $tipo = $tipos[$ext]
        if (-not $tipo) { $tipo = 'application/octet-stream' }
        $real = '/' + $archivo.Substring($raiz.Length).TrimStart('\').Replace('\', '/')
        $bytes = [IO.File]::ReadAllBytes($archivo)
        if ($real -eq '/index.html') {
          # La app real carga /src/main.tsx como módulo; aquí lo hace el arranque de
          # desarrollo, que antes registra el service worker que transpila TypeScript.
          $html = [Text.Encoding]::UTF8.GetString($bytes)
          $html = [regex]::Replace($html, '<script type="module" src="[^"]*src/main\.tsx"></script>', '<script src="/herramientas/arranque.js" data-entrada="/src/main.tsx"></script>')
          $bytes = Texto $html
        }
        Enviar $res $bytes $tipo 200 $real
      }
    }
  }
  catch {
    try { Enviar $res (Texto $_.Exception.Message) 'text/plain; charset=utf-8' 500 $null } catch { }
  }
  finally {
    try { $res.Close() } catch { }
  }
}
$oyente.Stop()
