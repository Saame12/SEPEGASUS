param([int]$SmwPort=4319,[int]$BewPort=4318,[int]$SmaPort=4320,[int]$DatabasePort=43306)
$ErrorActionPreference='Stop'
$projectPath=$PSScriptRoot
$runtimePath=Join-Path $projectPath '.runtime'
$mysqlData=Join-Path (Split-Path $projectPath -Parent) '.mysql-demo/data'
$mysqld=Join-Path $env:ProgramFiles 'MySQL/MySQL Server 8.0/bin/mysqld.exe'
$node=(Get-Command node -ErrorAction Stop).Source
function Port-Open([int]$port){$client=[Net.Sockets.TcpClient]::new();try{$task=$client.ConnectAsync('127.0.0.1',$port);return ($task.Wait(500) -and $client.Connected)}catch{return $false}finally{$client.Dispose()}}
foreach($port in @($SmwPort,$BewPort,$SmaPort,$DatabasePort)){if(Port-Open $port){throw "Cong $port dang duoc su dung. Dung phien demo cu hoac chon cong khac."}}
if(!(Test-Path -LiteralPath $mysqld)){throw 'Can MySQL Server 8.0. Xem README.md de dung MySQL cua ban.'}
New-Item -ItemType Directory -Force $runtimePath,(Split-Path $mysqlData -Parent)|Out-Null
if(!(Test-Path -LiteralPath (Join-Path $mysqlData 'mysql'))){
 & $mysqld --no-defaults --initialize-insecure "--basedir=$env:ProgramFiles/MySQL/MySQL Server 8.0" "--datadir=$mysqlData" --console
 if($LASTEXITCODE -ne 0){throw 'Khong khoi tao duoc database demo.'}
}
$owned=@()
function Start-Owned([string]$file,[string[]]$arguments,[string]$name,[string]$directory){
 $p=Start-Process -FilePath $file -ArgumentList $arguments -WorkingDirectory $directory -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimePath "$name.log") -RedirectStandardError (Join-Path $runtimePath "$name.err.log")
 $script:owned+=@{id=$p.Id;started=$p.StartTime.ToUniversalTime().ToString('o');name=$name}
 return $p
}
try{
 $null=Start-Owned $mysqld @('--no-defaults',"--basedir=`"$env:ProgramFiles/MySQL/MySQL Server 8.0`"","--datadir=`"$mysqlData`"",'--bind-address=127.0.0.1',"--port=$DatabasePort",'--mysqlx=OFF','--console') 'mysql' $projectPath
 $owned[-1].port=$DatabasePort
 for($i=0;$i -lt 60 -and !(Port-Open $DatabasePort);$i++){Start-Sleep -Milliseconds 250}
 if(!(Port-Open $DatabasePort)){throw 'MySQL chua san sang. Xem .runtime/mysql.err.log.'}
 $env:DB_HOST='127.0.0.1';$env:DB_PORT="$DatabasePort";$env:DB_USER='root';$env:DB_PASSWORD='';$env:DB_NAME='v0_store_test_8080'
 Push-Location (Join-Path $projectPath 'BEW')
 try{
  & $node scripts/seed-integration.fixture.mjs
  if($LASTEXITCODE -ne 0){throw 'Khong tao duoc du lieu demo.'}
  & $node scripts/setup-db.js
  if($LASTEXITCODE -ne 0){throw 'Khong chay duoc migration.'}
 }finally{Pop-Location}
 $env:PORT="$BewPort";$env:HOST='127.0.0.1';$env:SMW_PORT="$SmwPort";$env:SMA_PORT="$SmaPort"
 $env:SMW_BEW_URL="http://127.0.0.1:$BewPort";$env:SMA_BEW_URL=$env:SMW_BEW_URL
 $null=Start-Owned $node @('server.js') 'bew' (Join-Path $projectPath 'BEW')
 for($i=0;$i -lt 60 -and !(Port-Open $BewPort);$i++){Start-Sleep -Milliseconds 250}
 if(!(Port-Open $BewPort)){throw 'BEW chua san sang. Xem .runtime/bew.err.log.'}
 $null=Start-Owned $node @('server.mjs') 'smw' (Join-Path $projectPath 'SMW')
 $null=Start-Owned $node @('server/bridge.mjs') 'sma' (Join-Path $projectPath 'SMA')
 $owned|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $runtimePath 'demo-processes.json') -Encoding utf8
 Write-Host "SMW: http://127.0.0.1:$SmwPort  | BEW: http://127.0.0.1:$BewPort  | SMA bridge: http://127.0.0.1:$SmaPort"
 Write-Host 'Tai khoan mau va huong dan Expo: README.md. Dung demo: ./Stop-Demo.ps1'
}catch{
 $owned|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $runtimePath 'demo-processes.json') -Encoding utf8
 Write-Error "Khoi dong chua hoan tat: $_. Chay ./Stop-Demo.ps1 de dung cac tien trinh demo da tao."
}
