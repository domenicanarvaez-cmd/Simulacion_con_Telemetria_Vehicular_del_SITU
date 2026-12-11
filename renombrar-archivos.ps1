# Renombra a lowerCamelCase los archivos .js del proyecto que empiezan con mayuscula
# y actualiza los import que los mencionan.
# Uso (desde la carpeta principal del repositorio):
#   powershell -ExecutionPolicy Bypass -File renombrar-archivos.ps1

$archivos = @(
  "server/src/BufferCircular.js",
  "server/src/Metricas.js",
  "server/src/escenarios/GestorEscenarios.js",
  "server/src/escenarios/Pila.js",
  "server/src/flota/SeguimientoFlota.js",
  "server/src/heap/ColaPrioridad.js",
  "server/src/heap/Heap.js",
  "server/src/ordenamiento/MergeSort.js",
  "server/src/ordenamiento/QuickSort.js",
  "server/src/rutas/AcumuladorTramos.js",
  "server/src/rutas/EvaluadorRutas.js",
  "server/src/rutas/Grafo.js",
  "server/src/rutas/Lineas.js",
  "server/src/rutas/MonticuloMin.js",
  "server/test/AlmacenOrdenado.test.js",
  "server/test/BufferCircular.test.js",
  "server/test/ColaPrioridad.test.js",
  "server/test/EvaluadorRutas.test.js",
  "server/test/GestorEscenarios.test.js",
  "server/test/Heap.test.js",
  "server/test/ListaCircular.test.js",
  "server/test/ListaDoble.test.js",
  "server/test/MergeSort.test.js",
  "server/test/MonticuloMin.test.js",
  "server/test/Pila.test.js",
  "server/test/QuickSort.test.js",
  "server/test/SeguimientoFlota.test.js",
  "shared/ListaCircular.js",
  "shared/ListaDoble.js"
)

$mapa = @{}
foreach ($ruta in $archivos) {
  if (-not (Test-Path $ruta)) { Write-Host "No existe (se omite): $ruta"; continue }
  $carpeta = Split-Path $ruta -Parent
  $nombre = Split-Path $ruta -Leaf
  $nuevo = $nombre.Substring(0, 1).ToLower() + $nombre.Substring(1)
  # Windows no distingue mayusculas: se renombra en dos pasos para que Git registre el cambio.
  git mv $ruta "$carpeta/$nuevo.tmp"
  git mv "$carpeta/$nuevo.tmp" "$carpeta/$nuevo"
  $mapa[$nombre] = $nuevo
  Write-Host "Renombrado: $ruta -> $nuevo"
}

$sinBom = New-Object System.Text.UTF8Encoding $false
$codigo = git ls-files | Where-Object { $_ -match '\.(js|jsx|mjs)$' -and $_ -notmatch 'node_modules' }
foreach ($f in $codigo) {
  $texto = [System.IO.File]::ReadAllText((Resolve-Path $f), [System.Text.Encoding]::UTF8)
  $nuevoTexto = $texto
  foreach ($k in $mapa.Keys) { $nuevoTexto = $nuevoTexto.Replace("/$k", "/$($mapa[$k])") }
  if ($nuevoTexto -cne $texto) {
    [System.IO.File]::WriteAllText((Resolve-Path $f), $nuevoTexto, $sinBom)
    Write-Host "Imports actualizados: $f"
  }
}
Write-Host "Listo. Ejecuta: npm test"
