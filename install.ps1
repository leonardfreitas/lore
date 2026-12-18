# Installs Lore on Windows, and updates it: a clone of the repository at its latest release, the `lore` command on
# the PATH, and Lore Desktop built on this machine. Download this file from the repository's page and run it once:
#
#   powershell -ExecutionPolicy Bypass -File install.ps1             installs, or brings an install up to the latest release
#   powershell -ExecutionPolicy Bypass -File install.ps1 -Update     the same, on the clone this copy lives in
#
# Lore Desktop runs the update in two steps, since it cannot replace itself while it runs:
#   -KeepApp                   builds everything, and leaves the app where it was built
#   -InstallApp -Wait <pid>    once that process is gone, puts the built app in place and opens it
#
# For a test: -Source <url or path> clones from there instead of GitHub, -Ref <ref> installs that ref instead of the
# latest tag, and -SkipDesktop leaves the app out. LORE_HOME and LORE_BIN move the clone and the command.
# -Resume <commit> is this script handing over to the copy of itself in the release it just checked out.
param(
  [switch]$Update,
  [switch]$KeepApp,
  [switch]$InstallApp,
  [switch]$SkipDesktop,
  [int]$Wait = 0,
  # Over HTTPS, with the credentials Git already has for GitHub: Git Credential Manager or gh.
  [string]$Source = 'https://github.com/leonardfreitas/lore.git',
  [string]$Ref = '',
  [string]$Resume = ''
)

# Native commands write progress to stderr, which Windows PowerShell turns into errors when its output is redirected,
# as Lore Desktop's is: failures are read from exit codes instead, and the cmdlets that must stop say so themselves.
$ErrorActionPreference = 'Continue'

# Run from an editor's terminal, the script may inherit ELECTRON_RUN_AS_NODE from the editor, which would make Lore
# Desktop start as plain Node and quit at once.
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue

$NodeFloor = [version]'22.23.4'
$Release = '^v\d+\.\d+\.\d+$'
$Root = if ($env:LORE_HOME) { $env:LORE_HOME } else { Join-Path $env:LOCALAPPDATA 'Lore\lore' }
# The clone's own copy updates the clone it lives in.
if ($Update) { $Root = $PSScriptRoot }
$DoneWord = if ($Update) { 'updated' } else { 'installed' }
$BinDir = if ($env:LORE_BIN) { $env:LORE_BIN } else { Join-Path $env:LOCALAPPDATA 'Lore\bin' }
$DesktopDir = Join-Path $env:LOCALAPPDATA 'Lore\Desktop'
$Shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) 'Lore Desktop.lnk'
# `lore learn` keeps what it read here; an update carries it over instead of calling the clone changed.
$Record = 'learned.json'

function Say([string]$Text) { Write-Host $Text }
function Fail([string]$Text) { Write-Host "Lore was not ${DoneWord}: $Text" -ForegroundColor Red; exit 1 }

function Invoke-Git { & git.exe -C $Root @args }

function Invoke-Pnpm {
  Push-Location $Root
  try { & pnpm @args } finally { Pop-Location }
}

# A native command that failed stops the work, which the caller undoes.
function Run([scriptblock]$Command, [string]$Failure) {
  & $Command
  if ($LASTEXITCODE -ne 0) { throw $Failure }
}

# Built beside the old one and swapped in, retried while Windows still holds a file of the app that just quit, such
# as a helper process or a terminal's console host.
function Place-App {
  $built = Get-ChildItem (Join-Path $Root 'desktop\out') -Directory -Filter 'Lore Desktop-*' -ErrorAction SilentlyContinue |
    Select-Object -First 1
  if (-not $built) { Fail 'Lore Desktop was not built: run the installer again.' }

  $staged = "$DesktopDir.new"
  if (Test-Path $staged) { Remove-Item $staged -Recurse -Force -ErrorAction Stop }
  New-Item -ItemType Directory -Force -Path (Split-Path $DesktopDir) -ErrorAction Stop | Out-Null
  Copy-Item $built.FullName $staged -Recurse -ErrorAction Stop

  for ($try = 1; Test-Path $DesktopDir; $try++) {
    Remove-Item $DesktopDir -Recurse -Force -ErrorAction SilentlyContinue
    if (-not (Test-Path $DesktopDir)) { break }
    if ($try -ge 60) { Fail "$DesktopDir is still in use; close Lore Desktop and run this again." }
    Start-Sleep -Seconds 1
  }
  Rename-Item $staged (Split-Path $DesktopDir -Leaf) -ErrorAction Stop

  $link = (New-Object -ComObject WScript.Shell).CreateShortcut($Shortcut)
  $link.TargetPath = Join-Path $DesktopDir 'Lore Desktop.exe'
  $link.WorkingDirectory = $DesktopDir
  $link.Save()
  Say 'Lore Desktop is in the Start menu.'
}

# The second step of Lore Desktop's update: the app that asked has quit, so its files can be replaced.
if ($InstallApp) {
  if ($Wait -gt 0) {
    while (Get-Process -Id $Wait -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 500 }
  }
  Place-App
  Start-Process (Join-Path $DesktopDir 'Lore Desktop.exe')
  exit 0
}

# What Lore needs before anything is downloaded, each said with how to get it.
if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) { Fail 'Git is missing: https://git-scm.com/download/win' }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail "Node $NodeFloor or later is missing: https://nodejs.org" }

$nodeVersion = [version]((& node --version).TrimStart('v'))
if ($nodeVersion -lt $NodeFloor) { Fail "Lore needs Node $NodeFloor or later; this one is $nodeVersion." }

# pnpm through corepack, at the version the repository names, put on the PATH for this run only, since the
# repository's own scripts call pnpm too; a pnpm on the PATH where Node no longer ships corepack.
if (Get-Command corepack -ErrorAction SilentlyContinue) {
  $shims = Join-Path ([IO.Path]::GetTempPath()) "lore-pnpm-$([guid]::NewGuid())"
  New-Item -ItemType Directory -Force -Path $shims | Out-Null
  & corepack enable --install-directory $shims pnpm
  if ($LASTEXITCODE -ne 0) { Fail 'corepack could not provide pnpm.' }
  $env:Path = "$shims;$env:Path"
  $env:COREPACK_ENABLE_DOWNLOAD_PROMPT = '0'
} elseif (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
  Fail 'pnpm is missing, and this Node has no corepack to bring it: npm install --global corepack'
}

if (-not $SkipDesktop) {
  $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
  $tools = if (Test-Path $vswhere) {
    & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
  }
  if (-not $tools) {
    Fail 'Lore Desktop is built here and needs the Visual Studio Build Tools, with "Desktop development with C++": https://visualstudio.microsoft.com/visual-cpp-build-tools/'
  }
}

if ($Resume) {
  # Handed over by the installer of the release this one replaces, which already checked this release out.
  $previous = $Resume
  $target = Invoke-Git rev-parse HEAD
} else {
  # The clone: made the first time, and an installed one is always detached at a release. A clone on a branch is
  # someone's working copy, which only git updates.
  $existing = Test-Path (Join-Path $Root '.git')
  if ($existing) {
    & git.exe -C $Root symbolic-ref -q HEAD | Out-Null
    if ($LASTEXITCODE -eq 0) { Fail "$Root is on a branch, so it is a working copy, not an install: update it with git." }
    if (Invoke-Git status --porcelain -- . ":(exclude)$Record") {
      Fail "$Root has changes of its own: an install is never edited. Undo them, then run this again."
    }
    Say "Fetching Lore's releases into $Root..."
    Invoke-Git fetch --quiet --tags --force origin
    if ($LASTEXITCODE -ne 0) { Fail 'GitHub refused the fetch. Check that Git on this machine is signed in to a GitHub account with access to the repository.' }
  } else {
    Say "Cloning Lore into $Root..."
    New-Item -ItemType Directory -Force -Path (Split-Path $Root) | Out-Null
    & git.exe clone --quiet $Source $Root
    if ($LASTEXITCODE -ne 0) {
      Fail 'GitHub refused the clone. Sign Git in to a GitHub account with access to the repository, as with gh auth login: https://docs.github.com/en/get-started/git-basics/caching-your-github-credentials-in-git'
    }
  }

  $previous = Invoke-Git rev-parse HEAD

  if (-not $Ref) {
    # Releases only, as Lore Desktop reads them: a tag such as v1.4.0-rc.1 is not one.
    $Ref = Invoke-Git tag --list 'v*' --sort=-version:refname | Where-Object { $_ -match $Release } | Select-Object -First 1
    if (-not $Ref) { Fail 'The repository has no release yet.' }

    # Never back to an older release: an install made from a later ref keeps it until a later release is out.
    if ($existing) {
      $installed = [version](Get-Content (Join-Path $Root 'package.json') -Raw | ConvertFrom-Json).version
      if ($installed -ge [version]$Ref.TrimStart('v')) { $Ref = $previous }
    }
  }

  $target = Invoke-Git rev-parse --verify --quiet "$Ref^{commit}"
  if ($LASTEXITCODE -ne 0 -or -not $target) { Fail "$Ref is not a commit of the repository." }

  # What `lore learn` recorded rides over the checkout.
  $recordPath = Join-Path $Root $Record
  $kept = if (Test-Path $recordPath) { [IO.File]::ReadAllText($recordPath) }
  Invoke-Git checkout --quiet -- $Record 2>$null

  Invoke-Git checkout --quiet --detach $target
  if ($LASTEXITCODE -ne 0) { Fail 'The release could not be checked out.' }
  # Without the byte-order mark Windows PowerShell's own UTF-8 adds, which Node's JSON.parse refuses.
  if ($null -ne $kept) { [IO.File]::WriteAllText($recordPath, $kept) }

  # The release's own installer finishes the work, so a fix in it reaches this install now, not one release later.
  $own = Join-Path $Root 'install.ps1'
  if (Test-Path $own) {
    $flags = @('-Update', '-Resume', $previous)
    if ($KeepApp) { $flags += '-KeepApp' }
    if ($SkipDesktop) { $flags += '-SkipDesktop' }
    $shell = (Get-Process -Id $PID).Path
    & $shell -NoProfile -ExecutionPolicy Bypass -File $own @flags
    exit $LASTEXITCODE
  }
}

try {
  $version = (Get-Content (Join-Path $Root 'package.json') -Raw | ConvertFrom-Json).version
  $bin = Join-Path $BinDir 'lore.cmd'

  if ($previous -eq $target -and (Test-Path $bin)) {
    Say "Lore $version is installed; bringing its dependencies and the app up to date."
  } else {
    Say "Installing Lore $version..."
  }

  Run { Invoke-Pnpm install --frozen-lockfile } 'Installing the dependencies failed.'

  # The command: a launcher that runs the clone's sources with this Node, so `lore` is always the installed release.
  # Written in the code page cmd reads, so a folder with an accent in its name stays the same folder.
  New-Item -ItemType Directory -Force -Path $BinDir -ErrorAction Stop | Out-Null
  Set-Content -Path $bin -Encoding oem -ErrorAction Stop -Value @(
    '@echo off',
    "rem Written by Lore's installer. It runs the release in $Root.",
    "node `"$Root\cli\src\cli.ts`" %*"
  )

  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (($userPath -split ';') -contains $BinDir)) {
    [Environment]::SetEnvironmentVariable('Path', "$BinDir;$userPath", 'User')
    Say "$BinDir was added to your PATH; open a new terminal for ``lore`` to be found."
  }

  if (-not $SkipDesktop) {
    Say 'Building Lore Desktop on this machine; this takes a few minutes...'
    $out = Join-Path $Root 'desktop\out'
    if (Test-Path $out) { Remove-Item $out -Recurse -Force -ErrorAction Stop }
    Run { Invoke-Pnpm --filter desktop package } 'Building Lore Desktop failed.'
    if (-not $KeepApp) { Place-App }
  }
} catch {
  # A failure after the checkout puts the clone back where it was, so `lore` keeps working.
  Write-Host "Something failed; Lore stays as it was. $_" -ForegroundColor Red
  if ($previous -ne $target) {
    Invoke-Git checkout --quiet --detach $previous
    Invoke-Pnpm install --frozen-lockfile | Out-Null
  }
  exit 1
}

Say "Lore $version is installed. Run ``lore --help``, or open Lore Desktop."
