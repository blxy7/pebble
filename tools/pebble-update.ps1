<#
  Pebble updater for Windows.
  Run it by double-clicking "Update Pebble (Windows).bat" in the Pebble folder.

  What it does, in order:
    1. Finds your Firefox profile (the one you used most recently)
    2. Closes Firefox if it's open (asks first)
    3. Backs up your current chrome folder, user.js and prefs.js
    4. Copies in the new chrome folder and user.js
    5. Adds any new pebble.* options to about:config (never overwrites your changes)
    6. Applies my-settings.js (your saved look)
    7. If Pebble Studio has a new version: signs it with your Mozilla key and
       opens it in Firefox so you can click "Update"
    8. Starts Firefox again

  Options:  -ProfilePath <folder>   use this profile instead of guessing
            -NoAddon                skip the add-on step
            -SetupSigning           (re)enter your Mozilla API key
            -Yes                    don't ask questions, take the defaults
#>
[CmdletBinding()]
param(
  [string]$ProfilePath,
  [switch]$NoAddon,
  [switch]$SetupSigning,
  [switch]$Yes
)

$ErrorActionPreference = 'Stop'
$AddonId   = 'pebble-studio@brax.local'
$Root      = Split-Path -Parent $PSScriptRoot
$FirefoxDir = if ($env:PEBBLE_FIREFOX_DIR) { $env:PEBBLE_FIREFOX_DIR } else { Join-Path $env:APPDATA 'Mozilla\Firefox' }
$KeyFile   = if ($env:PEBBLE_KEY_FILE) { $env:PEBBLE_KEY_FILE } else { Join-Path $env:APPDATA 'Pebble\amo-key.xml' }
$Utf8      = New-Object System.Text.UTF8Encoding($false)

function Say($msg, $colour = 'Gray') { Write-Host $msg -ForegroundColor $colour }
function Step($msg) { Write-Host ''; Write-Host "> $msg" -ForegroundColor Cyan }
function Ask($question, $default = 'n') {
  if ($Yes) { return $default -eq 'y' }
  $hint = if ($default -eq 'y') { '[Y/n]' } else { '[y/N]' }
  $a = Read-Host "$question $hint"
  if ([string]::IsNullOrWhiteSpace($a)) { $a = $default }
  return $a.Trim().ToLower().StartsWith('y')
}
function Finish($code) {
  if (-not $Yes) { Write-Host ''; Read-Host 'Press Enter to close' | Out-Null }
  exit $code
}

# ---------- helpers ----------
function Read-Ini($path) {
  $sections = [ordered]@{}; $cur = $null
  foreach ($line in [IO.File]::ReadAllLines($path)) {
    $t = $line.Trim()
    if ($t -match '^\[(.+)\]$') { $cur = $Matches[1]; $sections[$cur] = @{}; continue }
    if ($cur -and $t -match '^([^=;#]+)=(.*)$') { $sections[$cur][$Matches[1].Trim()] = $Matches[2].Trim() }
  }
  return $sections
}

function Resolve-ProfileDir($entryPath, $isRelative) {
  $p = $entryPath -replace '/', [IO.Path]::DirectorySeparatorChar
  if ($isRelative -eq '1' -or ($isRelative -ne '0' -and -not [IO.Path]::IsPathRooted($p))) { $p = Join-Path $FirefoxDir $p }
  return $p
}

function Get-Profiles {
  $ini = Join-Path $FirefoxDir 'profiles.ini'
  if (-not (Test-Path $ini)) { return @() }
  $s = Read-Ini $ini
  $list = @()
  $defaults = @($s.Keys | Where-Object { $_ -like 'Install*' } | ForEach-Object { $s[$_]['Default'] })
  foreach ($k in $s.Keys) {
    if ($k -notlike 'Profile*') { continue }
    $e = $s[$k]
    if (-not $e['Path']) { continue }
    $dir = Resolve-ProfileDir $e['Path'] $e['IsRelative']
    if (-not (Test-Path $dir)) { continue }
    $prefs = Join-Path $dir 'prefs.js'
    $used = if (Test-Path $prefs) { (Get-Item $prefs).LastWriteTime } else { [datetime]::MinValue }
    $list += [pscustomobject]@{
      Name = $e['Name']; Dir = $dir; LastUsed = $used
      IsDefault = ($defaults -contains $e['Path']) -or ($e['Default'] -eq '1')
    }
  }
  return $list
}

function Pick-Profile {
  if ($ProfilePath) {
    if (-not (Test-Path $ProfilePath)) { throw "Profile folder not found: $ProfilePath" }
    return (Resolve-Path $ProfilePath).Path
  }
  $all = @(Get-Profiles)
  if ($all.Count -eq 0) {
    Say "Couldn't find any Firefox profiles in $FirefoxDir." Red
    Say 'Open Firefox once, or run this with -ProfilePath "<folder from about:support>".' Yellow
    Finish 1
  }
  $pool = @($all | Where-Object IsDefault)
  if ($pool.Count -eq 0) { $pool = $all }
  $best = $pool | Sort-Object LastUsed -Descending | Select-Object -First 1
  Say "Profile: $($best.Name)  (last used $($best.LastUsed.ToString('d MMM yyyy h:mm tt')))" White
  Say "         $($best.Dir)" DarkGray
  if ($all.Count -gt 1 -and -not $Yes) {
    $a = Read-Host 'Press Enter to use this one, or type L to pick another'
    if ($a.Trim().ToUpper() -eq 'L') {
      for ($i = 0; $i -lt $all.Count; $i++) { Say ("  {0}. {1}  (last used {2})" -f ($i + 1), $all[$i].Name, $all[$i].LastUsed.ToString('d MMM yyyy')) }
      $n = [int](Read-Host 'Number')
      if ($n -lt 1 -or $n -gt $all.Count) { throw 'No such profile.' }
      return $all[$n - 1].Dir
    }
  }
  return $best.Dir
}

function Get-PrefName($line) {
  if ($line -match '^\s*user_pref\(\s*"([^"]+)"') { return $Matches[1] }
  return $null
}

function Get-PrefLines($path) {
  if (-not (Test-Path $path)) { return @() }
  return @([IO.File]::ReadAllLines($path) | Where-Object { Get-PrefName $_ } | ForEach-Object { ($_ -replace '\s*//.*$', '').Trim() })
}

function Get-ZipManifestVersion($xpi) {
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [IO.Compression.ZipFile]::OpenRead($xpi)
  try {
    $entry = $zip.GetEntry('manifest.json')
    $reader = New-Object IO.StreamReader($entry.Open())
    try { return ($reader.ReadToEnd() | ConvertFrom-Json).version } finally { $reader.Close() }
  } finally { $zip.Dispose() }
}

function Newer($a, $b) {   # is version a newer than b?
  if (-not $b) { return $true }
  if (-not $a) { return $false }
  return ([version]$a) -gt ([version]$b)
}

function Find-FirefoxExe {
  if ($env:PEBBLE_FIREFOX_EXE) { return $env:PEBBLE_FIREFOX_EXE }
  foreach ($k in 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\firefox.exe',
                 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\firefox.exe') {
    try { $v = (Get-ItemProperty $k -ErrorAction Stop).'(default)'; if ($v -and (Test-Path $v)) { return $v } } catch {}
  }
  foreach ($p in "$env:ProgramFiles\Mozilla Firefox\firefox.exe", "${env:ProgramFiles(x86)}\Mozilla Firefox\firefox.exe", "$env:LOCALAPPDATA\Mozilla Firefox\firefox.exe") {
    if ($p -and (Test-Path $p)) { return $p }
  }
  return $null
}

# ---------- signing ----------
function Clean($t) { if ($null -eq $t) { return '' }; return ($t -replace '\s', '') }

function Save-Key {
  Say ''
  Say 'Mozilla API key setup (lets this script sign Pebble Studio for you).' White
  Say '  1. Sign in at https://addons.mozilla.org/developers/addon/api/key/'
  Say '  2. Click "Generate new credentials". If you already made some, regenerate them,'
  Say '     because Mozilla only shows the secret once.'
  Say '  3. Copy the JWT issuer first, then the JWT secret.'
  $issuer = Clean (Read-Host 'JWT issuer (looks like user:12345:67)')
  $sec = Read-Host 'JWT secret (hidden while you paste)' -AsSecureString
  $secret = Clean ((New-Object System.Management.Automation.PSCredential('x', $sec)).GetNetworkCredential().Password)
  if ($secret -match '^user:\d+:\d+$' -and $issuer -notmatch '^user:') {
    $t = $issuer; $issuer = $secret; $secret = $t
    Say 'Those were the wrong way round, swapped them for you.' Yellow
  }
  if (-not $issuer -or -not $secret) { Say 'Nothing entered, skipping.' Yellow; return $null }
  if ($issuer -notmatch '^user:\d+:\d+$') { Say "The issuer should look like user:12345:67, got `"$issuer`". Try again." Red; return $null }
  if ($secret -notmatch '^[0-9a-f]{64}$') {
    Say "The secret is usually 64 letters/numbers (0-9, a-f). Yours is $($secret.Length) characters, so it may be cut off. Saving anyway." Yellow
  }
  New-Item -ItemType Directory -Force -Path (Split-Path $KeyFile) | Out-Null
  $cred = New-Object System.Management.Automation.PSCredential($issuer, (ConvertTo-SecureString $secret -AsPlainText -Force))
  $cred | Export-Clixml -Path $KeyFile
  Say "Saved to $KeyFile" Green
  return $cred
}

function Sign-Addon($srcDir) {
  $cred = $null
  if (Test-Path $KeyFile) { try { $cred = Import-Clixml $KeyFile } catch { Say 'Saved key could not be read, set it up again.' Yellow } }
  if (-not $cred) {
    if ($Yes) { Say 'No Mozilla key saved yet. Run the updater normally (or with -SetupSigning) to set it up.' Yellow; return $null }
    if (-not (Ask 'Pebble Studio needs signing. Set up automatic signing now?' 'y')) { return $null }
    $cred = Save-Key
    if (-not $cred) { return $null }
  }
  if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
    Say 'Signing needs Node.js. Install the LTS version from https://nodejs.org (or run: winget install OpenJS.NodeJS.LTS), then run the updater again.' Yellow
    return $null
  }
  for ($attempt = 1; $attempt -le 2; $attempt++) {
    $out = Join-Path ([IO.Path]::GetTempPath()) ("pebble-sign-" + [guid]::NewGuid())
    New-Item -ItemType Directory -Path $out | Out-Null
    Say 'Uploading to Mozilla for signing. This usually takes 1 to 5 minutes...' White
    $env:WEB_EXT_API_KEY = Clean $cred.UserName
    $env:WEB_EXT_API_SECRET = Clean $cred.GetNetworkCredential().Password
    $log = @()
    try {
      & npx --yes web-ext@latest sign --channel=unlisted --source-dir "$srcDir" --artifacts-dir "$out" --approval-timeout 900000 2>&1 |
        ForEach-Object { $line = "$_"; $log += $line; Write-Host "   $line" -ForegroundColor DarkGray }
    } finally {
      Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue
    }
    $xpi = Get-ChildItem $out -Filter *.xpi | Select-Object -First 1
    if ($xpi) {
      $dest = Join-Path $Root 'pebble-studio.xpi'
      Copy-Item $xpi.FullName $dest -Force
      Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
      Say 'Signed.' Green
      return $dest
    }
    Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
    $text = $log -join "`n"
    if ($text -match '(?i)decoding signature|401|403|incorrect authentication|invalid.*(key|issuer)') {
      Say "Mozilla didn't accept your API key." Red
      Say '  That usually means the secret was pasted wrong (cut off, or the issuer and secret mixed up).'
      Say '  Mozilla only shows the secret once, so the easy fix is to make a fresh key.'
      if ($attempt -eq 1 -and -not $Yes -and (Ask 'Enter a new key now and try again?' 'y')) {
        $cred = Save-Key
        if ($cred) { continue }
      }
      Say '  You can redo it later by running the updater with -SetupSigning.'
    } elseif ($text -match '(?i)version.*(already|exists)|already been uploaded|duplicate') {
      Say 'Mozilla already has this version number. Bump "version" in pebble-studio\manifest.json and run again.' Red
    } elseif ($text -match '(?i)\biat\b|expired|in the future') {
      Say "Your computer's clock looks off. Turn on automatic date and time, then run again." Red
    } else {
      Say 'Signing failed (see above).' Red
    }
    return $null
  }
  return $null
}

# ==================================================================
Say ''
Say '  Pebble updater' White
Say '  --------------' DarkGray

if ($SetupSigning) { Save-Key | Out-Null; Finish 0 }

foreach ($need in 'chrome\userChrome.css', 'user.js', 'tools\pebble-defaults.js') {
  if (-not (Test-Path (Join-Path $Root $need))) { Say "Missing $need. Run this from inside the Pebble folder." Red; Finish 1 }
}

Step 'Finding your Firefox profile'
$ProfDir = Pick-Profile

# ---------- close Firefox ----------
Step 'Checking Firefox is closed'
$ff = @(Get-Process -Name firefox -ErrorAction SilentlyContinue)
if ($ff.Count -gt 0) {
  if (-not (Ask 'Firefox is open. Close it now? Your tabs come back when it restarts.' 'y')) { Say 'Close Firefox and run this again.' Yellow; Finish 1 }
  $ff | ForEach-Object { try { [void]$_.CloseMainWindow() } catch {} }
  for ($i = 0; $i -lt 20 -and @(Get-Process -Name firefox -ErrorAction SilentlyContinue).Count -gt 0; $i++) { Start-Sleep -Seconds 1 }
  if (@(Get-Process -Name firefox -ErrorAction SilentlyContinue).Count -gt 0) {
    if (Ask 'Firefox is still running. Force it to close?' 'n') { Get-Process -Name firefox -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }
    else { Say 'Close Firefox and run this again.' Yellow; Finish 1 }
  }
}
Say 'Firefox is closed.' Green

# ---------- backup ----------
Step 'Backing up your current setup'
$bkRoot = Join-Path $ProfDir 'pebble-backups'
$bk = Join-Path $bkRoot (Get-Date -Format 'yyyy-MM-dd_HHmmss')
New-Item -ItemType Directory -Force -Path $bk | Out-Null
foreach ($item in 'chrome', 'user.js', 'prefs.js') {
  $src = Join-Path $ProfDir $item
  if (Test-Path $src) { Copy-Item $src (Join-Path $bk $item) -Recurse -Force }
}
Get-ChildItem $bkRoot -Directory | Sort-Object Name -Descending | Select-Object -Skip 5 | Remove-Item -Recurse -Force
Say "Backup saved in $bk" Green

# ---------- chrome folder ----------
Step 'Installing the theme files'
$chromeDst = Join-Path $ProfDir 'chrome'
New-Item -ItemType Directory -Force -Path $chromeDst | Out-Null
Get-ChildItem (Join-Path $Root 'chrome') -File | ForEach-Object { Copy-Item $_.FullName (Join-Path $chromeDst $_.Name) -Force; Say "  $($_.Name)" DarkGray }

# ---------- user.js ----------
$ourJs = [IO.File]::ReadAllText((Join-Path $Root 'user.js'))
$dstJs = Join-Path $ProfDir 'user.js'
$keep = ''
if (Test-Path $dstJs) {
  $old = [IO.File]::ReadAllText($dstJs)
  if ($old -match '>>> PEBBLE START') {
    $keep = [regex]::Replace($old, '(?s)// >>> PEBBLE START.*?// <<< PEBBLE END\r?\n?', '')
  } elseif ($old -notmatch 'Pebble user\.js') {
    $keep = $old   # someone else's user.js: keep it and add ours below
  }
}
$keep = $keep.TrimEnd()
$newJs = if ($keep) { $keep + "`n`n" + $ourJs } else { $ourJs }
[IO.File]::WriteAllText($dstJs, $newJs, $Utf8)
Say '  user.js' DarkGray

# ---------- prefs.js: new defaults + my-settings ----------
Step 'Updating Pebble options'
$prefsPath = Join-Path $ProfDir 'prefs.js'
$prefs = New-Object System.Collections.Generic.List[string]
if (Test-Path $prefsPath) { [IO.File]::ReadAllLines($prefsPath) | ForEach-Object { $prefs.Add($_) } }
$have = @{}; foreach ($l in $prefs) { $n = Get-PrefName $l; if ($n) { $have[$n] = $true } }

$added = 0
foreach ($l in Get-PrefLines (Join-Path $Root 'tools\pebble-defaults.js')) {
  $n = Get-PrefName $l
  if (-not $have.ContainsKey($n)) { $prefs.Add($l); $have[$n] = $true; $added++ }
}
Say "  $added new option(s) added to about:config" DarkGray

$mySettings = Join-Path $Root 'my-settings.js'
if (-not (Test-Path $mySettings) -and (Test-Path (Join-Path $Root 'my-settings.example.js'))) {
  Copy-Item (Join-Path $Root 'my-settings.example.js') $mySettings
  Say '  created my-settings.js (put your saved look in there)' DarkGray
}
$mine = @(Get-PrefLines $mySettings)
if ($mine.Count -gt 0) {
  $names = @($mine | ForEach-Object { Get-PrefName $_ })
  $kept = @($prefs | Where-Object { $names -notcontains (Get-PrefName $_) })
  $prefs = New-Object System.Collections.Generic.List[string]
  $kept | ForEach-Object { $prefs.Add($_) }
  $mine | ForEach-Object { $prefs.Add($_) }
  Say "  applied $($mine.Count) setting(s) from my-settings.js" DarkGray
}
[IO.File]::WriteAllText($prefsPath, (($prefs -join "`n") + "`n"), $Utf8)
Say 'Theme updated.' Green

# ---------- add-on ----------
$openXpi = $null
if (-not $NoAddon -and (Test-Path (Join-Path $Root 'pebble-studio\manifest.json'))) {
  Step 'Checking Pebble Studio'
  $srcVer = (Get-Content (Join-Path $Root 'pebble-studio\manifest.json') -Raw | ConvertFrom-Json).version
  $instVer = $null
  $extJson = Join-Path $ProfDir 'extensions.json'
  if (Test-Path $extJson) {
    try { $instVer = ((Get-Content $extJson -Raw | ConvertFrom-Json).addons | Where-Object { $_.id -eq $AddonId } | Select-Object -First 1).version } catch {}
  }
  $xpiPath = Join-Path $Root 'pebble-studio.xpi'
  $xpiVer = $null
  if (Test-Path $xpiPath) { try { $xpiVer = Get-ZipManifestVersion $xpiPath } catch {} }
  Say ("  installed: {0}   newest: {1}   signed copy: {2}" -f ($(if ($instVer) { $instVer } else { 'none' })), $srcVer, ($(if ($xpiVer) { $xpiVer } else { 'none' }))) DarkGray

  if ($instVer -and -not (Newer $srcVer $instVer)) {
    Say 'Pebble Studio is up to date.' Green
  } else {
    if (-not $xpiVer -or (Newer $srcVer $xpiVer)) { $xpiPath = Sign-Addon (Join-Path $Root 'pebble-studio') }
    if ($xpiPath -and (Test-Path $xpiPath)) { $openXpi = $xpiPath }
    else { Say 'Skipped Pebble Studio this time. Everything else is updated.' Yellow }
  }
}

# ---------- start Firefox ----------
Step 'Starting Firefox'
$exe = Find-FirefoxExe
if (-not $exe) {
  Say 'All done. Start Firefox yourself.' Green
  if ($openXpi) { Say "Then drag this file into Firefox to install Pebble Studio: $openXpi" Yellow }
  Finish 0
}
$ffArgs = @('-profile', "`"$ProfDir`"")
if ($openXpi) { $ffArgs += "`"$openXpi`"" }
Start-Process -FilePath $exe -ArgumentList $ffArgs
if ($openXpi) { Say 'Firefox will ask to add or update Pebble Studio. Click Add / Update.' Yellow }
Say 'All done.' Green
Finish 0
