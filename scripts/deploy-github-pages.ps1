param(
  [string]$RepoName = "localbox-studio",
  [switch]$CreateRepo
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

function Invoke-Checked {
  param(
    [string]$StepName,
    [scriptblock]$Command
  )
  & $Command
  if ($LASTEXITCODE -ne 0) {
    throw "ABORT at '$StepName': command exited with code $LASTEXITCODE."
  }
}

Write-Host "1. Checking git tracking and ignore safety..." -ForegroundColor Cyan
$trackedSecrets = & git ls-files -- seller-kit/private-key.json seller-kit/issued-keys.csv
if ($LASTEXITCODE -ne 0) { throw "ABORT: git ls-files failed." }
if ($trackedSecrets) {
  throw "ABORT: Secret files are tracked by git: $trackedSecrets"
}

foreach ($secretPath in @("seller-kit/private-key.json", "seller-kit/issued-keys.csv")) {
  & git check-ignore -q -- $secretPath
  if ($LASTEXITCODE -ne 0) {
    throw "ABORT: '$secretPath' is NOT ignored by .gitignore."
  }
}

Write-Host "2. Running unit tests and fresh production build..." -ForegroundColor Cyan
if (Test-Path "dist") { Remove-Item -Recurse -Force "dist" }
Invoke-Checked "pnpm test" { pnpm test }
Invoke-Checked "pnpm build" { pnpm build }

if (-not (Test-Path "dist/index.html")) {
  throw "Build failed: dist/index.html not found."
}

Write-Host "3. Verifying GitHub CLI auth..." -ForegroundColor Cyan
Invoke-Checked "gh auth status" { gh auth status | Out-Null }

if ($CreateRepo) {
  Write-Host "4. Creating GitHub repository $RepoName..." -ForegroundColor Cyan
  Invoke-Checked "gh repo create" { gh repo create $RepoName --public --source=. --remote=origin }
}

$remoteUrl = & git -C $Root remote get-url origin
if ($LASTEXITCODE -ne 0 -or -not $remoteUrl) {
  throw "No git 'origin' remote found in $Root. Re-run with -CreateRepo or add origin remote first."
}

Write-Host "5. Preparing gh-pages deployment..." -ForegroundColor Cyan
$tempBranchDir = Join-Path $env:TEMP "localbox-gh-pages"
if (Test-Path $tempBranchDir) { Remove-Item -Recurse -Force $tempBranchDir }

try {
  New-Item -ItemType Directory -Path $tempBranchDir | Out-Null
  Copy-Item -Recurse -Force "dist/*" $tempBranchDir
  Set-Location $tempBranchDir
  Invoke-Checked "git init" { git init | Out-Null }
  Invoke-Checked "git checkout -b gh-pages" { git checkout -b gh-pages | Out-Null }
  $gitUser = (& git -C $Root config user.name)
  $gitEmail = (& git -C $Root config user.email)
  if (-not $gitUser) { $gitUser = "FanYUJ1U" }
  if (-not $gitEmail) { $gitEmail = "301218074+FanYUJ1U@users.noreply.github.com" }
  Invoke-Checked "git config user.name" { git config user.name $gitUser }
  Invoke-Checked "git config user.email" { git config user.email $gitEmail }
  Invoke-Checked "git add" { git add . }
  Invoke-Checked "git commit" { git commit -m "Deploy LocalBox Studio web edition" | Out-Null }
  Invoke-Checked "git remote add" { git remote add origin $remoteUrl }
  if ($env:HTTPS_PROXY) {
    Invoke-Checked "git push gh-pages" { git -c http.proxy=$env:HTTPS_PROXY -c https.proxy=$env:HTTPS_PROXY push -f origin gh-pages }
  } else {
    Invoke-Checked "git push gh-pages" { git push -f origin gh-pages }
  }
} finally {
  Set-Location $Root
  if (Test-Path $tempBranchDir) { Remove-Item -Recurse -Force $tempBranchDir }
}

Write-Host "Done! Enable GitHub Pages from branch 'gh-pages' (root) in repository settings if not auto-enabled." -ForegroundColor Green
