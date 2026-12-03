$ErrorActionPreference='Stop'
$state=Join-Path $PSScriptRoot '.runtime/demo-processes.json'
if(!(Test-Path -LiteralPath $state)){Write-Host 'Khong co phien demo do Start-Demo.ps1 tao.';return}
$processes=Get-Content -Raw -LiteralPath $state|ConvertFrom-Json
foreach($entry in ($processes|Sort-Object {$_.name -eq 'mysql'})){
 $p=Get-Process -Id $entry.id -ErrorAction SilentlyContinue
 if($p -and $p.StartTime.ToUniversalTime().Ticks -eq ([datetime]$entry.started).ToUniversalTime().Ticks){
  if($entry.name -eq 'mysql' -and $entry.port){
   $admin=Join-Path $env:ProgramFiles 'MySQL/MySQL Server 8.0/bin/mysqladmin.exe'
   & $admin --no-defaults --host=127.0.0.1 "--port=$($entry.port)" --user=root --connect-timeout=3 shutdown
   if($LASTEXITCODE -ne 0){throw 'Khong dung duoc MySQL demo; giu nguyen process va du lieu de kiem tra.'}
  }else{Stop-Process -Id $p.Id}
  if(Get-Process -Id $p.Id -ErrorAction SilentlyContinue){Wait-Process -Id $p.Id -Timeout 15 -ErrorAction Stop}
 }
}
Remove-Item -LiteralPath $state
Write-Host 'Da dung cac tien trinh demo. Du lieu MySQL van duoc giu lai.'
