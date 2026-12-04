param([int]$SmwPort=4317,[int]$BewPort=4318,[int]$SmaPort=4320,[switch]$Seed)
$ErrorActionPreference='Stop'
$projectPath=$PSScriptRoot
$runtimePath=Join-Path $projectPath '.runtime'
$statePath=Join-Path $runtimePath 'demo-processes.json'
$node=(Get-Command node -ErrorAction Stop).Source
$envPath=Join-Path $projectPath 'BEW/.env'
if(!(Test-Path -LiteralPath $envPath)){throw 'Tao BEW/.env voi DB_NAME=pegasus_bew va ket noi MySQL cua ban truoc khi chay.'}
if(@($BewPort,$SmwPort,$SmaPort)|Group-Object|Where-Object Count -gt 1){throw 'BEW, SMW va SMA bridge phai dung cac cong khac nhau.'}
New-Item -ItemType Directory -Force $runtimePath|Out-Null
$owned=@()
if(Test-Path -LiteralPath $statePath){
 foreach($entry in @(Get-Content -Raw -LiteralPath $statePath|ConvertFrom-Json)){
  $p=Get-Process -Id $entry.id -ErrorAction SilentlyContinue
  if($p -and $p.StartTime.ToUniversalTime().Ticks -eq ([datetime]$entry.started).ToUniversalTime().Ticks){$owned+= $entry}
 }
}
function Save-Owned {ConvertTo-Json -InputObject @($script:owned) -Depth 4|Set-Content -LiteralPath $statePath -Encoding utf8}
function Port-Open([int]$port){return @([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()|Where-Object Port -eq $port).Count -gt 0}
function Ready([string]$name,[string]$url){
 try{
  $response=Invoke-WebRequest -Uri $url -TimeoutSec 2 -UseBasicParsing
  if($name -eq 'bew'){$value=$response.Content|ConvertFrom-Json;return $value.ok -eq $true -and $value.database -eq 'mysql'}
  if($name -eq 'smw'){return $response.Content.Contains('data-role="manager"')}
 }catch{
  if($name -eq 'sma' -and $_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401){return $true}
 }
 return $false
}
function Start-Owned([string]$name,[string]$directory,[string[]]$arguments,[int]$port,[string]$url){
 if(Port-Open $port){
  if(!(Ready $name $url)){throw "Cong $port dang do ung dung khac su dung hoac dich vu chua san sang. Khong tu dung process, khong doi cong."}
  Write-Host "Tai su dung $name dang chay tren cong $port."
  return
 }
 $p=Start-Process -FilePath $node -ArgumentList $arguments -WorkingDirectory $directory -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimePath "$name.log") -RedirectStandardError (Join-Path $runtimePath "$name.err.log")
 $script:owned+=@{id=$p.Id;started=$p.StartTime.ToUniversalTime().ToString('o');name=$name;port=$port}
 Save-Owned
 for($i=0;$i -lt 60;$i++){
  $p.Refresh()
  if($p.HasExited){throw "$name da dung. Xem .runtime/$name.err.log."}
  if(Ready $name $url){Write-Host "Da chay $name tren cong $port.";return}
  Start-Sleep -Milliseconds 250
 }
 throw "$name chua san sang. Xem .runtime/$name.err.log."
}
function Run-Bew([string[]]$arguments){
 Push-Location (Join-Path $projectPath 'BEW')
 try{& $node @arguments;if($LASTEXITCODE -ne 0){throw 'Lenh BEW that bai. Kiem tra BEW/.env va thong bao MySQL o tren.'}}
 finally{Pop-Location}
}

# Child processes use BEW/.env; do not leave PORT or DB_* changes in this terminal.
$names=@('DB_HOST','DB_PORT','DB_USER','DB_PASSWORD','DB_NAME','PORT','HOST','SMW_PORT','SMA_PORT','SMW_BEW_URL','SMA_BEW_URL','DOTENV_CONFIG_PATH','DOTENV_CONFIG_OVERRIDE')
$saved=@{}
foreach($name in $names){$saved[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
try{
 foreach($name in @('DB_HOST','DB_PORT','DB_USER','DB_PASSWORD','DB_NAME','DOTENV_CONFIG_OVERRIDE')){[Environment]::SetEnvironmentVariable($name,$null,'Process')}
 $env:DOTENV_CONFIG_PATH=$envPath
 if(Port-Open $BewPort){
  if(!(Ready 'bew' "http://127.0.0.1:$BewPort/api/health")){throw "Cong BEW $BewPort dang bi chiem. Khong dung process hien co."}
 }else{Run-Bew @('scripts/setup-db.js')}
 if($Seed){Run-Bew @('scripts/seed-demo.mjs')}
 $env:PORT="$BewPort";$env:HOST='127.0.0.1';$env:SMW_PORT="$SmwPort";$env:SMA_PORT="$SmaPort"
 $env:SMW_BEW_URL="http://127.0.0.1:$BewPort";$env:SMA_BEW_URL=$env:SMW_BEW_URL
 Start-Owned 'bew' (Join-Path $projectPath 'BEW') @('server.js') $BewPort "http://127.0.0.1:$BewPort/api/health"
 Start-Owned 'smw' (Join-Path $projectPath 'SMW') @('server.mjs') $SmwPort "http://127.0.0.1:$SmwPort/"
 $smaHost=if($env:SMA_HOST -and $env:SMA_HOST -notin @('0.0.0.0','::')){$env:SMA_HOST}else{'127.0.0.1'}
 Start-Owned 'sma' (Join-Path $projectPath 'SMA') @('server/bridge.mjs') $SmaPort "http://${smaHost}:$SmaPort/workspace"
 Save-Owned
 Write-Host "BEW: http://127.0.0.1:$BewPort | SMW: http://127.0.0.1:$SmwPort | SMA bridge: $SmaPort"
 Write-Host 'Database: theo BEW/.env (DB_NAME=pegasus_bew). Nap mau lan dau: npm.cmd --prefix BEW run seed.'
 Write-Host 'Stop-Demo.ps1 chi dung cac process do script nay tao; dich vu da co san duoc giu nguyen.'
}finally{
 Save-Owned
 foreach($name in $names){[Environment]::SetEnvironmentVariable($name,$saved[$name],'Process')}
}
