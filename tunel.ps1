# Abre la aplicación en internet, con https, para INSTALARLA en un teléfono.
#
#     .\tunel.ps1               # abierto hasta pulsar Enter
#     .\tunel.ps1 -Minutos 30   # se cierra solo a los 30 minutos
#
# Qué hace:
#   1. Compila el frontend (la versión compilada es la única que se instala).
#   2. La sirve con `vite preview` en 127.0.0.1:4173, que reenvía /api y /media
#      al backend.
#   3. Abre un túnel rápido de Cloudflare (gratis, sin cuenta) y escribe la
#      dirección https: se abre en el teléfono y el navegador ofrece instalarla.
#   4. Al terminar, cierra el túnel y el servidor. La dirección deja de existir.
#
# Necesita el backend arrancado (.\start-backend.ps1) y cloudflared instalado:
#     winget install --id Cloudflare.cloudflared --exact
#
# OJO: mientras está abierto, cualquiera que tenga la dirección puede entrar.
# Es aleatoria y temporal, pero no es privada. Ciérralo al terminar la prueba.

param([int]$Minutos = 0)

$ErrorActionPreference = 'Stop'

$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
            [Environment]::GetEnvironmentVariable('Path', 'User')

$frontendDir = Join-Path $PSScriptRoot 'frontend'
$logs = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force $logs | Out-Null

$cloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cloudflared) {
    $porDefecto = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
    if (Test-Path $porDefecto) { $cloudflared = $porDefecto }
}
if (-not $cloudflared) {
    Write-Host "Falta cloudflared. Instálalo con:" -ForegroundColor Red
    Write-Host "    winget install --id Cloudflare.cloudflared --exact"
    exit 1
}

try {
    Invoke-WebRequest 'http://127.0.0.1:8000/api/health' -UseBasicParsing -TimeoutSec 5 | Out-Null
} catch {
    Write-Host "El backend no responde en el puerto 8000. Arráncalo antes con .\start-backend.ps1" -ForegroundColor Red
    exit 1
}

Set-Location $frontendDir
Write-Host "Compilando el frontend..." -ForegroundColor DarkGray
$ErrorActionPreference = 'Continue'
npm run build *> (Join-Path $logs 'tunel-build.log')
$compilado = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($compilado -ne 0) {
    Write-Host "La compilación falló. Detalle en logs\tunel-build.log" -ForegroundColor Red
    exit 1
}

$servidor = $null
$tunel = $null
try {
    $servidor = Start-Process -FilePath 'node' -ArgumentList 'node_modules/vite/bin/vite.js', 'preview' `
        -WorkingDirectory $frontendDir -NoNewWindow -PassThru `
        -RedirectStandardOutput (Join-Path $logs 'tunel-preview.log') `
        -RedirectStandardError (Join-Path $logs 'tunel-preview-error.log')

    $listo = $false
    for ($i = 0; $i -lt 30 -and -not $listo; $i++) {
        Start-Sleep -Milliseconds 500
        try { Invoke-WebRequest 'http://127.0.0.1:4173/' -UseBasicParsing -TimeoutSec 2 | Out-Null; $listo = $true } catch { }
    }
    if (-not $listo) { throw "La versión compilada no arrancó en el puerto 4173 (¿está ocupado?). Mira logs\tunel-preview-error.log" }

    # cloudflared escribe su registro —y la dirección— en stderr.
    $registro = Join-Path $logs 'tunel-cloudflared.log'
    $tunel = Start-Process -FilePath $cloudflared `
        -ArgumentList 'tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:4173' `
        -NoNewWindow -PassThru `
        -RedirectStandardOutput (Join-Path $logs 'tunel-cloudflared-salida.log') `
        -RedirectStandardError $registro

    $direccion = $null
    for ($i = 0; $i -lt 60 -and -not $direccion; $i++) {
        Start-Sleep -Seconds 1
        if (Test-Path $registro) {
            $hallada = Select-String -Path $registro -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' |
                Select-Object -First 1
            if ($hallada) { $direccion = $hallada.Matches[0].Value }
        }
    }
    if (-not $direccion) { throw "Cloudflare no dio una dirección en 60 s. Mira logs\tunel-cloudflared.log" }

    Write-Host ""
    Write-Host "Abre esto en el teléfono:" -ForegroundColor Green
    Write-Host ""
    Write-Host "    $direccion" -ForegroundColor Green
    Write-Host ""
    Write-Host "Android (Chrome): menú de los tres puntos > «Instalar aplicación» o «Añadir a pantalla de inicio»." -ForegroundColor DarkGray
    Write-Host "iPhone (Safari): botón Compartir > «Añadir a pantalla de inicio»." -ForegroundColor DarkGray
    Write-Host "Una dirección nueva puede tardar hasta un minuto en funcionar: si no carga, espera y recarga." -ForegroundColor DarkGray
    Write-Host ""

    if ($Minutos -gt 0) {
        Write-Host "Se cerrará solo en $Minutos min (o con Ctrl+C)." -ForegroundColor Yellow
        Start-Sleep -Seconds ($Minutos * 60)
    } else {
        Read-Host "Pulsa Enter para cerrar el túnel" | Out-Null
    }
} finally {
    # También con Ctrl+C: no queda nada abierto ni la dirección viva.
    foreach ($proceso in @($tunel, $servidor)) {
        if ($proceso -and -not $proceso.HasExited) { Stop-Process -Id $proceso.Id -Force -ErrorAction SilentlyContinue }
    }
    Write-Host "Túnel cerrado." -ForegroundColor DarkGray
}
