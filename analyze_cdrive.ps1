$user = $env:USERPROFILE
Write-Host "========== User Profile Analysis: $user =========="
Write-Host ""

# Top-level user dirs
Write-Host "--- User Folders (>5MB) ---"
Get-ChildItem -Path $user -Directory -Force -EA SilentlyContinue | ForEach-Object {
    $name = $_.Name
    $size = 0
    try { $size = (Get-ChildItem -Path $_.FullName -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum } catch {}
    $mb = [math]::Round($size/1MB,1)
    if ($mb -gt 5) {
        Write-Host ("  " + $mb.ToString().PadLeft(7) + " MB  " + $name)
        # Dig deeper for big folders
        if ($mb -gt 100) {
            Get-ChildItem -Path $_.FullName -Directory -Force -EA SilentlyContinue | ForEach-Object {
                $sub = 0
                try { $sub = (Get-ChildItem -Path $_.FullName -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum } catch {}
                $smb = [math]::Round($sub/1MB,1)
                if ($smb -gt 10) {
                    Write-Host ("      " + $smb.ToString().PadLeft(7) + " MB  " + $_.Name)
                }
            }
        }
    }
}

Write-Host ""
Write-Host "--- AppData Sub-folders ---"
$appdata = "$user\AppData"
Get-ChildItem -Path $appdata -Directory -Force -EA SilentlyContinue | ForEach-Object {
    $name = $_.Name
    $size = 0
    try { $size = (Get-ChildItem -Path $_.FullName -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum } catch {}
    $mb = [math]::Round($size/1MB,1)
    if ($mb -gt 5) {
        Write-Host ("  " + $mb.ToString().PadLeft(7) + " MB  AppData\" + $name)
        if ($mb -gt 50) {
            Get-ChildItem -Path $_.FullName -Directory -Force -EA SilentlyContinue | ForEach-Object {
                $sub = 0
                try { $sub = (Get-ChildItem -Path $_.FullName -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum } catch {}
                $smb = [math]::Round($sub/1MB,1)
                if ($smb -gt 5) {
                    Write-Host ("        " + $smb.ToString().PadLeft(7) + " MB  " + $_.Name)
                }
            }
        }
    }
}

Write-Host ""
Write-Host "--- C Drive Root Folders (>10MB hidden/system) ---"
Get-ChildItem -Path C:\ -Directory -Force -EA SilentlyContinue | ForEach-Object {
    $name = $_.Name
    if ($name -in @('Windows','Program Files','Program Files (x86)','ProgramData')) { return }
    $size = 0
    try { $size = (Get-ChildItem -Path $_.FullName -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum } catch {}
    $mb = [math]::Round($size/1MB,1)
    if ($mb -gt 10) {
        Write-Host ("  " + $mb.ToString().PadLeft(7) + " MB  C:\" + $name)
    }
}

Write-Host ""
Write-Host "--- Python related ---"
$pipCache = "$env:LOCALAPPDATA\pip"
if (Test-Path $pipCache) {
    $s = (Get-ChildItem $pipCache -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  pip cache: " + [math]::Round($s/1MB,1) + " MB")
}
$paddlex = "$user\.paddlex"
if (Test-Path $paddlex) {
    $s = (Get-ChildItem $paddlex -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  .paddlex: " + [math]::Round($s/1MB,1) + " MB")
}
$paddle = "$user\.paddle"
if (Test-Path $paddle) {
    $s = (Get-ChildItem $paddle -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  .paddle: " + [math]::Round($s/1MB,1) + " MB")
}

Write-Host ""
Write-Host "--- Claude Code related (on C:) ---"
$claude = "$user\.claude"
if (Test-Path $claude) {
    $s = (Get-ChildItem $claude -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  .claude: " + [math]::Round($s/1MB,1) + " MB")
    # sessions can be big
    $sess = "$claude\sessions"
    if (Test-Path $sess) {
        $ss = (Get-ChildItem $sess -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
        Write-Host ("    .claude\sessions: " + [math]::Round($ss/1MB,1) + " MB")
    }
    $proj = "$claude\projects"
    if (Test-Path $proj) {
        $ps = (Get-ChildItem $proj -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
        Write-Host ("    .claude\projects: " + [math]::Round($ps/1MB,1) + " MB")
    }
}

Write-Host ""
Write-Host "--- npm leftovers on C: ---"
$npm = "$env:APPDATA\npm"
if (Test-Path $npm) {
    $s = (Get-ChildItem $npm -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  Roaming\npm: " + [math]::Round($s/1MB,1) + " MB")
}
$npmCache = "$env:LOCALAPPDATA\npm-cache"
if (Test-Path $npmCache) {
    $s = (Get-ChildItem $npmCache -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  Local\npm-cache: " + [math]::Round($s/1MB,1) + " MB")
}

Write-Host ""
Write-Host "--- Temp ---"
$temp = "$env:LOCALAPPDATA\Temp"
if (Test-Path $temp) {
    $s = (Get-ChildItem $temp -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  Local\Temp: " + [math]::Round($s/1MB,1) + " MB")
}
$winTemp = "C:\Windows\Temp"
if (Test-Path $winTemp) {
    $s = (Get-ChildItem $winTemp -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  Windows\Temp: " + [math]::Round($s/1MB,1) + " MB")
}

Write-Host ""
Write-Host "--- Browser caches (Chrome/Edge) ---"
$chrome = "$env:LOCALAPPDATA\Google\Chrome\User Data"
if (Test-Path $chrome) {
    $s = (Get-ChildItem $chrome -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  Chrome: " + [math]::Round($s/1MB,1) + " MB")
}
$edge = "$env:LOCALAPPDATA\Microsoft\Edge\User Data"
if (Test-Path $edge) {
    $s = (Get-ChildItem $edge -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    Write-Host ("  Edge: " + [math]::Round($s/1MB,1) + " MB")
}

Write-Host ""
Write-Host "--- Total C Drive Usage ---"
$total = (Get-ChildItem -Path $user -Recurse -File -EA SilentlyContinue | Measure-Object -Property Length -Sum).Sum
$totalGB = [math]::Round($total/1GB,1)
Write-Host ("  C:\Users\21763 total: $totalGB GB")

Write-Host ""
Write-Host "========== DONE =========="
