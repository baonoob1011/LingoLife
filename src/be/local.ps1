$ErrorActionPreference='Stop'
$bin="C:/Program Files/PostgreSQL/17/bin"
$dir=Join-Path $env:LOCALAPPDATA 'LingoLife/MapleTaxi'
$data=Join-Path $dir 'pg'
$pass=Join-Path $dir 'password.xml'
if (!(Test-Path $pass)) {
 New-Item -ItemType Directory -Force $dir | Out-Null
 ConvertTo-SecureString ([Guid]::NewGuid().ToString('N')) -AsPlainText -Force | Export-Clixml $pass
}
$env:SPRING_DATASOURCE_PASSWORD=ConvertFrom-SecureString (Import-Clixml $pass) -AsPlainText
if (!(Test-Path "$data/PG_VERSION")) {
 $tmp=New-TemporaryFile
 try {
 Set-Content -LiteralPath $tmp.FullName -Value $env:SPRING_DATASOURCE_PASSWORD
 & "$bin/initdb.exe" -D $data -U maple --auth=scram-sha-256 --pwfile=$($tmp.FullName) -E UTF8 --locale=C
 if ($LASTEXITCODE) {throw 'initdb failed'}
 } finally {Remove-Item -LiteralPath $tmp.FullName}
}
& "$bin/pg_ctl.exe" status -D $data | Out-Null
if ($LASTEXITCODE) {
 & "$bin/pg_ctl.exe" start -D $data -l "$dir/postgres.log" -o "-p 55476 -h 127.0.0.1"
 if ($LASTEXITCODE) {throw 'PostgreSQL start failed'}
}
$env:TAXI_JWT_SECRET=$env:SPRING_DATASOURCE_PASSWORD + '-maple-guest-local'

