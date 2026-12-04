param([int]$SmwPort=4317,[int]$BewPort=4318,[int]$SmaPort=4320,[switch]$Seed)
# Compatibility entry point: all apps use the MySQL connection in BEW/.env.
& (Join-Path $PSScriptRoot 'Start-Services.ps1') @PSBoundParameters
