# Recibe UN texto por HTTP y lo guarda en un archivo del proyecto (solo desarrollo, sin Node).
#
# Sirve para guardar lo que genera una pagina del banco de pruebas, por ejemplo
# docs/dificultad.md (herramientas/dificultad.js). Escucha una sola peticion POST en
# http://localhost:5174/ y termina.
#
# Uso (desde la raiz del proyecto):
#   powershell -NoProfile -ExecutionPolicy Bypass -File herramientas/recibir.ps1 -Destino docs/dificultad.md
# y, en la consola del navegador con la app abierta:
#   const { generar } = await import('/herramientas/dificultad.js');
#   await fetch('http://localhost:5174/', { method: 'POST', mode: 'no-cors', body: await generar() });

param(
  [Parameter(Mandatory = $true)][string]$Destino,
  [int]$Puerto = 5174,
  [int]$EsperaSegundos = 120
)

$ErrorActionPreference = 'Stop'
$raiz = (Get-Location).Path
$completo = [IO.Path]::GetFullPath((Join-Path $raiz $Destino))
if (-not $completo.StartsWith($raiz, [StringComparison]::OrdinalIgnoreCase)) { throw 'El destino debe estar dentro del proyecto.' }

$oyente = New-Object System.Net.HttpListener
$oyente.Prefixes.Add("http://localhost:$Puerto/")
$oyente.Start()
try {
  $limite = (Get-Date).AddSeconds($EsperaSegundos)
  $guardado = $false
  # Una sola espera pendiente a la vez: si se pidiera otra en cada vuelta, la peticion podria
  # caer en una espera abandonada y quedarse sin respuesta.
  $pendiente = $oyente.BeginGetContext($null, $null)
  while (-not $guardado -and (Get-Date) -lt $limite) {
    if (-not $pendiente.AsyncWaitHandle.WaitOne(1000)) { continue }
    $ctx = $oyente.EndGetContext($pendiente)
    $pendiente = $oyente.BeginGetContext($null, $null)
    $res = $ctx.Response
    try {
      if ($ctx.Request.HttpMethod -eq 'POST') {
        $lector = New-Object System.IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
        $texto = $lector.ReadToEnd()
        $lector.Dispose()
        $carpeta = Split-Path -Parent $completo
        if (-not (Test-Path -LiteralPath $carpeta)) { New-Item -ItemType Directory -Force -Path $carpeta | Out-Null }
        [IO.File]::WriteAllText($completo, $texto, (New-Object System.Text.UTF8Encoding($false)))
        $guardado = $true
        Write-Output ("Guardado {0} ({1} caracteres)" -f $Destino, $texto.Length)
      }
      $res.StatusCode = 204
    }
    finally { $res.Close() }
  }
  if (-not $guardado) { Write-Output 'No ha llegado nada.' }
}
finally { $oyente.Stop() }
