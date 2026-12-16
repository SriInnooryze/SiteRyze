# One-off fix for a forgotten PostgreSQL admin (postgres) password on this laptop.
# Run in PowerShell opened with "Run as administrator", from the SiteRyze folder:
#   powershell -ExecutionPolicy Bypass -File scripts\reset-postgres-password.ps1
#
# What it does:
#   1. Backs up pg_hba.conf, then lets logins from THIS laptop only (127.0.0.1 and ::1)
#      in without a password, and restarts PostgreSQL.
#   2. Creates the SiteRyze user and databases (scripts/create-local-db.sql).
#   3. Asks you for a NEW postgres password (twice).
#   4. ALWAYS puts the original pg_hba.conf back and restarts PostgreSQL, even if a step
#      failed, so passwords are required again.

$ErrorActionPreference = "Stop"
$service = "postgresql-x64-19"
$pgRoot = "C:\Program Files\PostgreSQL\19"
$hba = Join-Path $pgRoot "data\pg_hba.conf"
$backup = "$hba.siteryze-backup"
$psql = Join-Path $pgRoot "bin\psql.exe"
$sql = Join-Path $PSScriptRoot "create-local-db.sql"

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
    Write-Host "Please open PowerShell with 'Run as administrator' and run this again." -ForegroundColor Red
    exit 1
}
if (Test-Path $backup) {
    Write-Host "A backup from an earlier run exists: $backup" -ForegroundColor Red
    Write-Host "Check pg_hba.conf, then delete the backup file and run this again." -ForegroundColor Red
    exit 1
}

Copy-Item $hba $backup
try {
    Write-Host "1/3 Allowing logins from this laptop without a password, for a moment..."
    $lines = Get-Content $hba | ForEach-Object {
        if ($_ -match '^\s*host\s+all\s+all\s+(127\.0\.0\.1/32|::1/128)\s+scram-sha-256\s*$') { $_ -replace 'scram-sha-256', 'trust' } else { $_ }
    }
    Set-Content -Path $hba -Value $lines -Encoding ascii
    Restart-Service $service
    Start-Sleep -Seconds 3

    Write-Host "2/3 Creating the SiteRyze user and databases..."
    & $psql -U postgres -h localhost -p 5432 -d postgres -v ON_ERROR_STOP=1 -f $sql
    if ($LASTEXITCODE -ne 0) { throw "Creating the SiteRyze databases failed (see above)." }

    Write-Host "3/3 Choose a NEW password for the postgres admin user and write it down."
    Write-Host "    Nothing shows while you type. You will be asked twice."
    & $psql -U postgres -h localhost -p 5432 -d postgres -c "\password postgres"
    if ($LASTEXITCODE -ne 0) { throw "Setting the new password failed (see above)." }

    Write-Host "Done. SiteRyze databases are ready and the postgres password is changed." -ForegroundColor Green
}
finally {
    Write-Host "Putting the original login rules back (passwords required again)..."
    Copy-Item $backup $hba -Force
    Remove-Item $backup
    Restart-Service $service
    Write-Host "PostgreSQL restarted with passwords required."
}
