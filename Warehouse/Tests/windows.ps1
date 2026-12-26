# Run from Warehouse on a test PC with a self-contained win-x64 publish and Node 24.
param([string]$Executable = ".\publish\NivoWarehouse.exe")
$ErrorActionPreference = 'Stop'
if (Get-NetTCPConnection -LocalPort 5187 -State Listen -ErrorAction SilentlyContinue) { throw 'Close other Nivo services before testing' }
$exe = (Resolve-Path $Executable).Path
$scratch = Join-Path ([System.IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
$test = Join-Path $scratch 'warehouse-test'
$old = @($env:NIVO_DIR,$env:NIVO_TEST_DIR,$env:NIVO_WEB_ORDERS,$env:NIVO_SMOKE)
$process = $null
try {
 $env:NIVO_DIR = $test
 $env:NIVO_TEST_DIR = $test
 $env:NIVO_WEB_ORDERS = '1'
 $env:NIVO_SMOKE = '1'
 $process = Start-Process -FilePath $exe -PassThru
 $ready = Join-Path $test 'desktop-ready.txt'
 for($i=0; $i -lt 100; $i++){
  if($process.HasExited) { throw 'Desktop exited before rendering' }
  if(Test-Path $ready) { break }
  Start-Sleep -Milliseconds 500
 }
 if(!(Test-Path $ready)) { throw 'WebView2 did not confirm the first dashboard render' }
 Write-Output 'PASS Windows Forms / WebView2 / local C# service / first dashboard'
 foreach($file in 'views.cjs','api.mjs','v2.mjs') {
  node (Join-Path 'Tests' $file)
  if($LASTEXITCODE -ne 0){throw "Test failed $file"}
 }
} finally {
 if($process -and !$process.HasExited){
  [void]$process.CloseMainWindow()
  if(!$process.WaitForExit(8000)) { Stop-Process -Id $process.Id }
 }
 $env:NIVO_DIR,$env:NIVO_TEST_DIR,$env:NIVO_WEB_ORDERS,$env:NIVO_SMOKE = $old
 # WebView2 can continue flushing its private profile briefly after closing the form.
 for($tryNumber = 0; $tryNumber -lt 24; $tryNumber++){
  if(!(Test-Path -LiteralPath $scratch)){break}
  Start-Sleep -Milliseconds 750
  try {
   Remove-Item -Recurse -Force -LiteralPath $scratch -ErrorAction Stop
   break
  } catch {
   if($tryNumber -eq 23){throw}
  }
 }
 if(Test-Path -LiteralPath $scratch){throw 'Temporary test directory still exists'}
 Write-Output 'PASS Windows teardown and isolated database cleanup' 
}
