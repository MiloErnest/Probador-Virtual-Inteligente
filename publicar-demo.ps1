<#
Arma la carpeta que se sube al Space de Hugging Face con la demostración, y,
con -Subir, la sube.

    .\publicar-demo.ps1                                  # solo arma despliegue\_space
    .\publicar-demo.ps1 -Subir -Space usuario/trama      # arma y sube

Antes, una vez y cada vez que cambie el catálogo (desde backend\):
    python -m scripts.demo exportar

Para subir hace falta haber iniciado sesión en Hugging Face con un token de
ESCRITURA:  hf auth login . El token lo escribe cada uno en su terminal; nunca
va en este script ni en el chat.

Lo que NO se copia, a propósito: .env (secretos), backend\storage (fotos de
personas y todo lo subido), .venv, node_modules, dist, tests y cachés. Al final
se comprueba que no se haya colado ningún .env.
#>
param(
    [switch]$Subir,
    [string]$Space
)
$ErrorActionPreference = 'Stop'

$raiz = $PSScriptRoot
$destino = Join-Path $raiz 'despliegue\_space'
$plantilla = Join-Path $raiz 'despliegue\huggingface'
$catalogo = Join-Path $raiz 'despliegue\catalogo'

if (-not (Test-Path (Join-Path $catalogo 'catalogo.json'))) {
    throw "Falta el catálogo exportado. Desde backend\:  python -m scripts.demo exportar"
}
if ($Subir -and -not $Space) {
    throw "Con -Subir hay que decir a qué Space:  -Space usuario/nombre"
}

if (Test-Path $destino) { Remove-Item $destino -Recurse -Force }
New-Item -ItemType Directory $destino | Out-Null

function Copiar-Carpeta {
    param([string]$Desde, [string]$Hasta, [string[]]$SinCarpetas = @(), [string[]]$SinArchivos = @())
    # robocopy devuelve 0-7 cuando ha ido bien; 8 o más es un fallo.
    $ErrorActionPreference = 'Continue'
    $argumentos = @($Desde, $Hasta, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP')
    if ($SinCarpetas) { $argumentos += '/XD'; $argumentos += $SinCarpetas }
    if ($SinArchivos) { $argumentos += '/XF'; $argumentos += $SinArchivos }
    robocopy @argumentos | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "robocopy falló copiando $Desde (código $LASTEXITCODE)" }
}

Copiar-Carpeta (Join-Path $raiz 'backend') (Join-Path $destino 'backend') `
    -SinCarpetas @('.venv', 'storage', '__pycache__', '.pytest_cache', 'tests', 'logs', '.ruff_cache') `
    -SinArchivos @('.env', '*.pyc', '*.log')
Copiar-Carpeta (Join-Path $raiz 'frontend') (Join-Path $destino 'frontend') `
    -SinCarpetas @('node_modules', 'dist') `
    -SinArchivos @('.env', '.env.local')
Copiar-Carpeta (Join-Path $raiz 'assets') (Join-Path $destino 'assets')
Copiar-Carpeta $catalogo (Join-Path $destino 'catalogo')

Copy-Item (Join-Path $plantilla 'Dockerfile') $destino
Copy-Item (Join-Path $plantilla 'README.md') $destino
# arrancar.sh con finales de línea LF: con CRLF, bash no lo ejecuta.
$sh = [IO.File]::ReadAllText((Join-Path $plantilla 'arrancar.sh')) -replace "`r`n", "`n"
[IO.File]::WriteAllText((Join-Path $destino 'arrancar.sh'), $sh, (New-Object Text.UTF8Encoding($false)))

$secretos = Get-ChildItem $destino -Recurse -Force -File | Where-Object { $_.Name -eq '.env' }
if ($secretos) { throw "Se ha colado un .env en la carpeta a subir: $($secretos.FullName -join ', ')" }

$archivos = Get-ChildItem $destino -Recurse -File
$mb = [math]::Round(($archivos | Measure-Object Length -Sum).Sum / 1MB, 1)
Write-Output "Carpeta lista: $destino ($($archivos.Count) archivos, $mb MB)."

if ($Subir) {
    $ErrorActionPreference = 'Continue'
    hf upload $Space $destino . --repo-type space --commit-message "Demostración de TRAMA"
    if ($LASTEXITCODE -ne 0) { throw "La subida falló (código $LASTEXITCODE). ¿Has iniciado sesión con hf auth login?" }
    Write-Output "Subida. El Space se construye solo; tarda unos minutos."
}
