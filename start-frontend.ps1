# Arranca el frontend (Vite).
#
# Ejecutar desde CUALQUIER carpeta:
#     powershell -File C:\ruta\al\proyecto\start-frontend.ps1
# o, si ya estás en la raíz del proyecto:
#     .\start-frontend.ps1
#
# Igual que start-backend.ps1: relee el PATH del registro (para que encuentre
# npm aunque la terminal se abriera antes de instalar Node) y resuelve las
# rutas desde la ubicación del script, no desde la carpeta actual.
#
# DESDE EL CELULAR
#     .\start-frontend.ps1 -Red
# escucha también en la red local y dice qué dirección abrir en el teléfono,
# conectado a la MISMA red Wi-Fi. La primera vez Windows pregunta si deja pasar
# a Node.js: hay que permitirlo en redes PRIVADAS. Por http, el teléfono la usa
# como página web; para INSTALARLA como aplicación hace falta https (ver
# PROJECT_STATUS.md, «La aplicación en el celular»).

param([switch]$Red)

$ErrorActionPreference = 'Stop'

$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
            [Environment]::GetEnvironmentVariable('Path', 'User')

$frontendDir = Join-Path $PSScriptRoot 'frontend'

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Host "npm no está disponible ni siquiera tras releer el PATH." -ForegroundColor Red
    Write-Host "Instala Node.js con:  winget install OpenJS.NodeJS.LTS" -ForegroundColor Yellow
    exit 1
}

Set-Location $frontendDir

if (-not (Test-Path (Join-Path $frontendDir '.env'))) {
    Copy-Item '.env.example' '.env'
    Write-Host "Creado frontend\.env a partir de .env.example" -ForegroundColor DarkGray
}

if (-not (Test-Path (Join-Path $frontendDir 'node_modules'))) {
    Write-Host "Instalando dependencias (solo la primera vez)..." -ForegroundColor Yellow
    npm install --no-fund --no-audit
}

Write-Host "Frontend en http://localhost:5173" -ForegroundColor Green
if ($Red) {
    # Las direcciones IPv4 de la red local (Wi-Fi o cable), sin las de bucle
    # ni las autoasignadas cuando no hay red (169.254.x.x), ni las redes virtuales
    # de Hyper-V (vEthernet), que el teléfono no puede alcanzar.
    $ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' -and $_.InterfaceAlias -notlike 'vEthernet*' } |
        Select-Object -ExpandProperty IPAddress
    foreach ($ip in $ips) {
        Write-Host "Desde el celular (misma Wi-Fi):  http://${ip}:5173" -ForegroundColor Green
    }
}
Write-Host "Necesita el backend corriendo en el puerto 8000 (.\start-backend.ps1)." -ForegroundColor DarkGray
Write-Host "Ctrl+C para detener." -ForegroundColor DarkGray
Write-Host ""

if ($Red) {
    npm run dev -- --host
} else {
    npm run dev
}
