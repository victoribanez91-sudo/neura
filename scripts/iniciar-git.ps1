# Crea el repositorio de Git de Neura: un commit por bloque de trabajo y una etiqueta por fase.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/iniciar-git.ps1            (lo hace)
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/iniciar-git.ps1 -Simular   (solo lo cuenta)
#
# Con -Nombre y -Correo se firma con esa identidad solo en este repositorio; sin ellos se usa
# la que Git tenga configurada (y si no tiene ninguna, se explica como ponerla).
#
# El reparto de archivos por commit esta en scripts/historial-git.txt (ahi se explica el formato).
# Este guion va en ASCII a proposito: PowerShell 5.1 lee mal las tildes de un .ps1 sin BOM. Los
# mensajes de los commits, que si llevan tildes, se leen del plan como UTF-8.
param([switch]$Simular, [string]$Nombre = '', [string]$Correo = '')

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$utf8 = New-Object System.Text.UTF8Encoding $false
$firma = 'Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>'

# --- Lectura del plan ---------------------------------------------------------------------
$bloques = New-Object System.Collections.ArrayList
$actual = $null
foreach ($linea in [System.IO.File]::ReadAllLines((Join-Path $PSScriptRoot 'historial-git.txt'), [System.Text.Encoding]::UTF8)) {
  $l = $linea.Trim()
  if ($l -eq '' -or $l.StartsWith('#')) { continue }
  if ($l.StartsWith('==')) {
    $actual = @{ Mensaje = $l.Substring(2).Trim(); Rutas = @(); Fuera = @(); Todo = $false; Etiquetas = @() }
    [void]$bloques.Add($actual)
    continue
  }
  if ($null -eq $actual) { throw "El plan tiene una linea antes del primer commit: $l" }
  if ($l.StartsWith('@')) { $actual.Etiquetas += $l.Substring(1).Trim() }
  elseif ($l -eq '*') { $actual.Todo = $true }
  elseif ($l.StartsWith('- ')) { $actual.Fuera += $l.Substring(2).Trim() }
  else { $actual.Rutas += $l }
}

function Test-Dentro([string]$archivo, [string]$ruta) {
  return ($archivo -eq $ruta) -or $archivo.StartsWith($ruta + '/')
}

# --- Simulacion: que archivo iria a cada commit (no necesita Git) ---------------------------
if ($Simular) {
  # Lo mismo que deja fuera .gitignore. No se entra en esas carpetas (node_modules tiene rutas
  # mas largas de lo que PowerShell 5.1 sabe recorrer).
  $ignorar = @('.git', 'node_modules', 'dist', 'dist-pwa', 'dev-dist', 'NeuraData', 'src-tauri/target', 'src-tauri/gen')
  function Get-Archivos([string]$carpeta, [string]$relativa) {
    foreach ($e in Get-ChildItem -LiteralPath $carpeta -Force -ErrorAction SilentlyContinue) {
      $rel = if ($relativa) { "$relativa/$($e.Name)" } else { $e.Name }
      if ($ignorar -contains $rel) { continue }
      if ($e.PSIsContainer) { Get-Archivos $e.FullName $rel } else { $rel }
    }
  }
  $archivos = @(Get-Archivos $raiz '') | Where-Object { $_ -notmatch '^entregables/.*\.(exe|msi)$' }
  $pendientes = New-Object System.Collections.ArrayList
  [void]$pendientes.AddRange(@($archivos))
  $n = 0
  foreach ($b in $bloques) {
    $n++
    foreach ($r in ($b.Rutas + $b.Fuera)) { if (-not (Test-Path -LiteralPath $r)) { Write-Host "  AVISO: no existe '$r'" -ForegroundColor Yellow } }
    $suyos = @($pendientes | Where-Object {
        $a = $_
        $entra = $b.Todo -or ($b.Rutas | Where-Object { Test-Dentro $a $_ })
        $entra -and -not ($b.Fuera | Where-Object { Test-Dentro $a $_ })
      })
    foreach ($a in $suyos) { $pendientes.Remove($a) }
    Write-Host ("{0,2}. {1}  [{2} archivos]" -f $n, $b.Mensaje, $suyos.Count)
    if ($suyos.Count -eq 0) { Write-Host '  AVISO: este commit quedaria sin archivos' -ForegroundColor Yellow }
    foreach ($e in $b.Etiquetas) { Write-Host "    etiqueta: $e" -ForegroundColor Cyan }
  }
  Write-Host ("Archivos: {0}. Sin commit: {1}." -f @($archivos).Count, $pendientes.Count)
  foreach ($a in $pendientes) { Write-Host "  sin commit: $a" -ForegroundColor Yellow }
  exit 0
}

# --- Comprobaciones ---------------------------------------------------------------------------
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host 'No se encuentra Git. Para instalarlo:  winget install --id Git.Git -e   (y abre una terminal nueva)'
  exit 1
}
if (Test-Path -LiteralPath (Join-Path $raiz '.git')) {
  Write-Host 'Esta carpeta ya es un repositorio de Git: no se toca nada.'
  exit 1
}

function Invoke-Git {
  & git @args
  if ($LASTEXITCODE -ne 0) { throw "Ha fallado: git $($args -join ' ')" }
}

Invoke-Git init -q -b main
# Rutas largas: en Windows, Git las necesita permitidas si el proyecto esta en una carpeta profunda.
Invoke-Git config core.longpaths true
if ($Nombre -ne '') { Invoke-Git config user.name $Nombre }
if ($Correo -ne '') { Invoke-Git config user.email $Correo }
$nombreGit = (& git config user.name)
$correoGit = (& git config user.email)
if (-not $nombreGit -or -not $correoGit) {
  Remove-Item -Recurse -Force -LiteralPath (Join-Path $raiz '.git')
  Write-Host 'Git no sabe a nombre de quien firmar los commits. Dos maneras de decirselo:'
  Write-Host '  a) solo para este repositorio:  scripts/iniciar-git.ps1 -Nombre "Tu nombre" -Correo "tu@correo"'
  Write-Host '  b) para todos tus repositorios: git config --global user.name "Tu nombre"'
  Write-Host '                                  git config --global user.email "tu@correo"'
  exit 1
}

# --- Commits ----------------------------------------------------------------------------------
$temporal = [System.IO.Path]::GetTempFileName()
try {
  foreach ($b in $bloques) {
    if ($b.Todo) { Invoke-Git add -A }
    $rutas = @($b.Rutas | Where-Object { Test-Path -LiteralPath $_ })
    if ($rutas.Count -gt 0) {
      $fuera = @($b.Fuera | ForEach-Object { ':(exclude)' + $_ })
      Invoke-Git add -- @rutas @fuera
    }
    & git diff --cached --quiet
    if ($LASTEXITCODE -eq 0) {
      Write-Host "Sin cambios para: $($b.Mensaje)" -ForegroundColor Yellow
    } else {
      [System.IO.File]::WriteAllText($temporal, $b.Mensaje + "`n`n" + $firma + "`n", $utf8)
      Invoke-Git commit -q -F $temporal
      Write-Host "commit  $($b.Mensaje)"
    }
    foreach ($e in $b.Etiquetas) {
      Invoke-Git tag $e
      Write-Host "etiqueta  $e" -ForegroundColor Cyan
    }
  }
} finally {
  Remove-Item -Force -LiteralPath $temporal -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host "Repositorio creado: $(& git rev-list --count HEAD) commits, etiquetas $((& git tag) -join ', ')."
