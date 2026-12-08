# Genera todos los iconos y las pantallas de arranque de Neura dibujandolos por codigo
# (sin imagenes externas ni dependencias: solo PowerShell y System.Drawing, que vienen con
# Windows). El dibujo es el mismo logotipo que usa la app (src/ui/Icono.tsx).
#
#   public/iconos/      icono.svg, icono-192.png, icono-512.png, icono-maskable-512.png,
#                       apple-touch-icon.png           (PWA e iPhone)
#   public/arranque/    pantallas de arranque del iPhone, una por tamano de pantalla
#   src-tauri/icons/    32x32.png, 128x128.png, 128x128@2x.png, icon.png, icon.ico  (el .exe)
#
# Uso:  npm run iconos
#  o :  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/generar-iconos.ps1

param([string]$Raiz = '')

$ErrorActionPreference = 'Stop'
if (-not $Raiz) { $Raiz = Split-Path -Parent $PSScriptRoot }
Add-Type -AssemblyName System.Drawing

function Tono([string]$hex) { return [System.Drawing.ColorTranslator]::FromHtml($hex) }

function Nuevo-Lienzo([int]$ancho, [int]$alto) {
  $bmp = New-Object System.Drawing.Bitmap($ancho, $alto, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  return @{ Bmp = $bmp; G = $g }
}

# Degradado de la marca, de la esquina superior izquierda a la inferior derecha.
function Pincel-Marca([single]$x, [single]$y, [single]$lado) {
  $zona = New-Object System.Drawing.RectangleF(($x - 1), ($y - 1), ($lado + 2), ($lado + 2))
  $pincel = New-Object System.Drawing.Drawing2D.LinearGradientBrush($zona, (Tono '#8b9cff'), (Tono '#5eead4'), [single]45.0)
  $mezcla = New-Object System.Drawing.Drawing2D.ColorBlend(3)
  $mezcla.Colors = [System.Drawing.Color[]]@((Tono '#8b9cff'), (Tono '#a78bfa'), (Tono '#5eead4'))
  $mezcla.Positions = [single[]]@(0.0, 0.5, 1.0)
  $pincel.InterpolationColors = $mezcla
  return $pincel
}

function Caja-Redonda([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $camino = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $camino.AddArc($x, $y, $d, $d, 180, 90)
  $camino.AddArc(($x + $w - $d), $y, $d, $d, 270, 90)
  $camino.AddArc(($x + $w - $d), ($y + $h - $d), $d, $d, 0, 90)
  $camino.AddArc($x, ($y + $h - $d), $d, $d, 90, 90)
  $camino.CloseFigure()
  return $camino
}

# Dibuja el logotipo dentro del cuadrado (x, y, lado). Las medidas son las del SVG de 64 x 64.
# Con $caja se pinta tambien su caja redondeada con borde; sin ella, solo la N de nodos.
function Dibujar-Logo($g, [single]$x, [single]$y, [single]$lado, [bool]$caja) {
  $k = $lado / 64.0
  $pincel = Pincel-Marca $x $y $lado
  if ($caja) {
    $forma = Caja-Redonda ($x + 2 * $k) ($y + 2 * $k) (60 * $k) (60 * $k) (16 * $k)
    $fondo = New-Object System.Drawing.SolidBrush((Tono '#0d1020'))
    $g.FillPath($fondo, $forma)
    $borde = New-Object System.Drawing.Pen($pincel, [single](2.5 * $k))
    $g.DrawPath($borde, $forma)
    $borde.Dispose(); $fondo.Dispose(); $forma.Dispose()
  }
  $pluma = New-Object System.Drawing.Pen($pincel, [single](4.5 * $k))
  $pluma.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pluma.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pluma.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $puntos = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF(($x + 20 * $k), ($y + 45 * $k))),
    (New-Object System.Drawing.PointF(($x + 20 * $k), ($y + 19 * $k))),
    (New-Object System.Drawing.PointF(($x + 44 * $k), ($y + 45 * $k))),
    (New-Object System.Drawing.PointF(($x + 44 * $k), ($y + 19 * $k)))
  )
  $g.DrawLines($pluma, $puntos)
  $pluma.Dispose(); $pincel.Dispose()
  $nodos = @(@(20, 45, '#8b9cff'), @(20, 19, '#a78bfa'), @(44, 45, '#a78bfa'), @(44, 19, '#5eead4'))
  foreach ($n in $nodos) {
    $relleno = New-Object System.Drawing.SolidBrush((Tono $n[2]))
    $r = 4.6 * $k
    $g.FillEllipse($relleno, [single]($x + $n[0] * $k - $r), [single]($y + $n[1] * $k - $r), [single]($r * 2), [single]($r * 2))
    $relleno.Dispose()
  }
}

# Icono cuadrado. Estilos:
#   'redondo'  caja redondeada con esquinas transparentes (Windows, icono normal de la PWA)
#   'pleno'    fondo a sangre, sin transparencia; $escala = tamano del dibujo respecto al
#              lado (la N ocupa la mitad de eso). iPhone: el sistema recorta las esquinas;
#              maskable: la N queda dentro de la zona segura (el 80 % central).
function Crear-Icono([int]$tam, [string]$estilo, [double]$escala) {
  # Los tamanos pequenos se dibujan en grande y se reducen: quedan mas limpios.
  $factor = [int][Math]::Max(1, [Math]::Ceiling(256 / $tam))
  $grande = $tam * $factor
  $l = Nuevo-Lienzo $grande $grande
  if ($estilo -eq 'redondo') {
    $l.G.Clear([System.Drawing.Color]::Transparent)
    Dibujar-Logo $l.G 0 0 $grande $true
  }
  else {
    # Fondo a sangre: un degradado vertical muy leve, del azul noche al casi negro.
    $zona = New-Object System.Drawing.Rectangle(0, 0, $grande, $grande)
    $fondo = New-Object System.Drawing.Drawing2D.LinearGradientBrush($zona, (Tono '#171d3a'), (Tono '#090b16'), [single]90.0)
    $l.G.FillRectangle($fondo, $zona)
    $fondo.Dispose()
    $lado = $grande * $escala
    Dibujar-Logo $l.G (($grande - $lado) / 2) (($grande - $lado) / 2) $lado $false
  }
  $l.G.Dispose()
  if ($factor -eq 1) { return $l.Bmp }
  $f = Nuevo-Lienzo $tam $tam
  $f.G.Clear([System.Drawing.Color]::Transparent)
  $f.G.DrawImage($l.Bmp, 0, 0, $tam, $tam)
  $f.G.Dispose(); $l.Bmp.Dispose()
  return $f.Bmp
}

function Guardar-Png($bmp, [string]$relativa) {
  $ruta = Join-Path $Raiz $relativa
  $carpeta = Split-Path -Parent $ruta
  if (-not (Test-Path -LiteralPath $carpeta)) { New-Item -ItemType Directory -Force -Path $carpeta | Out-Null }
  $bmp.Save($ruta, [System.Drawing.Imaging.ImageFormat]::Png)
  Write-Output ("  {0}  ({1} x {2})" -f $relativa, $bmp.Width, $bmp.Height)
}

function Bytes-Png($bmp) {
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bytes = $ms.ToArray()
  $ms.Dispose()
  return ,$bytes
}

# Imagen de un .ico en formato clasico (mapa de bits de 32 bits + mascara), que es el que
# aceptan todas las herramientas para los tamanos pequenos.
function Bytes-Dib($bmp) {
  $w = $bmp.Width; $h = $bmp.Height
  $zona = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  $datos = $bmp.LockBits($zona, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $pixeles = New-Object byte[] ($w * $h * 4)
  [System.Runtime.InteropServices.Marshal]::Copy($datos.Scan0, $pixeles, 0, $pixeles.Length)
  $bmp.UnlockBits($datos)
  $filaMascara = [int]([Math]::Ceiling($w / 32.0) * 4)
  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter($ms)
  $bw.Write([int]40); $bw.Write([int]$w); $bw.Write([int]($h * 2))
  $bw.Write([int16]1); $bw.Write([int16]32); $bw.Write([int]0)
  $bw.Write([int]($w * $h * 4 + $filaMascara * $h))
  $bw.Write([int]0); $bw.Write([int]0); $bw.Write([int]0); $bw.Write([int]0)
  # Las filas van de abajo arriba.
  for ($y = $h - 1; $y -ge 0; $y--) { $bw.Write($pixeles, $y * $w * 4, $w * 4) }
  $bw.Write((New-Object byte[] ($filaMascara * $h)))
  $bw.Flush()
  $bytes = $ms.ToArray()
  $bw.Dispose(); $ms.Dispose()
  return ,$bytes
}

function Guardar-Ico([int[]]$tamanos, [string]$relativa) {
  $imagenes = @()
  foreach ($t in $tamanos) {
    $bmp = Crear-Icono $t 'redondo' 1
    if ($t -ge 256) { $bytes = Bytes-Png $bmp } else { $bytes = Bytes-Dib $bmp }
    $imagenes += ,@($t, $bytes)
    $bmp.Dispose()
  }
  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter($ms)
  $bw.Write([int16]0); $bw.Write([int16]1); $bw.Write([int16]$imagenes.Count)
  $posicion = 6 + 16 * $imagenes.Count
  foreach ($i in $imagenes) {
    $t = $i[0]; $bytes = $i[1]
    $lado = $t; if ($t -ge 256) { $lado = 0 }
    $bw.Write([byte]$lado); $bw.Write([byte]$lado); $bw.Write([byte]0); $bw.Write([byte]0)
    $bw.Write([int16]1); $bw.Write([int16]32); $bw.Write([int]$bytes.Length); $bw.Write([int]$posicion)
    $posicion += $bytes.Length
  }
  foreach ($i in $imagenes) { $bw.Write([byte[]]$i[1]) }
  $bw.Flush()
  $ruta = Join-Path $Raiz $relativa
  $carpeta = Split-Path -Parent $ruta
  if (-not (Test-Path -LiteralPath $carpeta)) { New-Item -ItemType Directory -Force -Path $carpeta | Out-Null }
  [System.IO.File]::WriteAllBytes($ruta, $ms.ToArray())
  $bw.Dispose(); $ms.Dispose()
  Write-Output ("  {0}  ({1})" -f $relativa, ($tamanos -join ', '))
}

function Guardar-Arranque([int]$ancho, [int]$alto) {
  $l = Nuevo-Lienzo $ancho $alto
  $l.G.Clear((Tono '#06070c'))
  $lado = [Math]::Round($ancho * 0.26)
  Dibujar-Logo $l.G (($ancho - $lado) / 2) (($alto - $lado) / 2) $lado $true
  $l.G.Dispose()
  Guardar-Png $l.Bmp ("public/arranque/{0}x{1}.png" -f $ancho, $alto)
  $l.Bmp.Dispose()
}

Write-Output 'Iconos de la PWA y del iPhone:'
foreach ($caso in @(
    @(192, 'redondo', 1, 'public/iconos/icono-192.png'),
    @(512, 'redondo', 1, 'public/iconos/icono-512.png'),
    @(512, 'pleno', 0.88, 'public/iconos/icono-maskable-512.png'),
    @(180, 'pleno', 1.0, 'public/iconos/apple-touch-icon.png')
  )) {
  $bmp = Crear-Icono $caso[0] $caso[1] $caso[2]
  Guardar-Png $bmp $caso[3]
  $bmp.Dispose()
}

# El icono vectorial (pestana del navegador): el mismo dibujo, en SVG.
$svg = @'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8b9cff"/>
      <stop offset="0.5" stop-color="#a78bfa"/>
      <stop offset="1" stop-color="#5eead4"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="16" fill="#0d1020" stroke="url(#g)" stroke-width="2.5"/>
  <path d="M20 45V19l24 26V19" fill="none" stroke="url(#g)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="20" cy="45" r="4.6" fill="#8b9cff"/>
  <circle cx="20" cy="19" r="4.6" fill="#a78bfa"/>
  <circle cx="44" cy="45" r="4.6" fill="#a78bfa"/>
  <circle cx="44" cy="19" r="4.6" fill="#5eead4"/>
</svg>
'@
$rutaSvg = Join-Path $Raiz 'public/iconos/icono.svg'
[System.IO.File]::WriteAllText($rutaSvg, $svg, (New-Object System.Text.UTF8Encoding($false)))
Write-Output '  public/iconos/icono.svg'

Write-Output 'Pantallas de arranque del iPhone:'
foreach ($t in @(@(1290, 2796), @(1179, 2556), @(1206, 2622), @(1320, 2868), @(1284, 2778), @(1170, 2532), @(1125, 2436), @(1242, 2688), @(828, 1792), @(750, 1334))) {
  Guardar-Arranque $t[0] $t[1]
}

Write-Output 'Iconos del ejecutable de Windows:'
foreach ($caso in @(@(32, 'src-tauri/icons/32x32.png'), @(128, 'src-tauri/icons/128x128.png'), @(256, 'src-tauri/icons/128x128@2x.png'), @(1024, 'src-tauri/icons/icon.png'))) {
  $bmp = Crear-Icono $caso[0] 'redondo' 1
  Guardar-Png $bmp $caso[1]
  $bmp.Dispose()
}
Guardar-Ico @(16, 24, 32, 48, 64, 128, 256) 'src-tauri/icons/icon.ico'

Write-Output 'Hecho.'
