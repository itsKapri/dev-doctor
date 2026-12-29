#requires -Version 5.1
<#
.SYNOPSIS
  Runs dev-doctor against isolated sandboxed "machines" on Windows.

.DESCRIPTION
  Creates temporary fixture repositories and controlled PATH shims (node.cmd,
  java.cmd, docker.cmd, ...) so each scenario simulates a different developer
  machine: missing runtimes, wrong versions, stopped Docker daemon, missing
  .env, conflicting lockfiles, untrusted .doctorrc commands, etc.

  No VM is required and the host machine's real tools are hidden from the
  simulated PATH (except git, which is passed through for repo detection).

.PARAMETER CliPath
  Path to the built CLI entry point. Defaults to ../dist/cli.js relative to
  this script. Run `npm run build` first.

.PARAMETER Keep
  Keep the generated temporary sandbox directory for inspection.

.EXAMPLE
  npm run build
  powershell -ExecutionPolicy Bypass -File scripts/sandbox-matrix.ps1
#>
param(
  [string]$CliPath = (Join-Path $PSScriptRoot '..\dist\cli.js'),
  [switch]$Keep
)

$ErrorActionPreference = 'Stop'

$CliPath = (Resolve-Path -LiteralPath $CliPath).Path
$nodeExe = (Get-Command node -ErrorAction Stop).Source
$gitDir = Split-Path -Parent (Get-Command git -ErrorAction Stop).Source

$root = Join-Path ([IO.Path]::GetTempPath()) ("dd-sandbox-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null

$systemPathDirs = @(
  (Join-Path $env:SystemRoot 'System32'),
  $env:SystemRoot,
  (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0'),
  (Join-Path $env:SystemRoot 'System32\Wbem'),
  $gitDir
) | Select-Object -Unique

function Write-Utf8NoBom([string]$Path, [string]$Content) {
  $dir = Split-Path -Parent $Path
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  [IO.File]::WriteAllText($Path, $Content, (New-Object System.Text.UTF8Encoding($false)))
}

function New-Fixture([string]$Name, [hashtable]$Files) {
  $dir = Join-Path $root ("fixtures\" + $Name)
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  foreach ($rel in $Files.Keys) {
    Write-Utf8NoBom (Join-Path $dir $rel) $Files[$rel]
  }
  return $dir
}

function New-ShimDir([string]$Name, [hashtable]$Shims) {
  $dir = Join-Path $root ("shims\" + $Name)
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  foreach ($tool in $Shims.Keys) {
    Write-Utf8NoBom (Join-Path $dir ($tool + '.cmd')) ("@echo off`r`n" + $Shims[$tool] + "`r`n")
  }
  return $dir
}

function Invoke-SandboxDoctor {
  param(
    [string]$FixtureDir,
    [string[]]$PathDirs,
    [hashtable]$EnvVars = @{},
    [string[]]$ExtraArgs = @()
  )

  $savedPath = $env:PATH
  $savedEnv = @{}
  $envKeys = @('JAVA_HOME', 'ANDROID_HOME', 'ANDROID_SDK_ROOT', 'VIRTUAL_ENV', 'CONDA_DEFAULT_ENV') + @($EnvVars.Keys)
  foreach ($key in ($envKeys | Select-Object -Unique)) {
    $savedEnv[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
  }

  try {
    $env:PATH = ($PathDirs -join ';')
    foreach ($key in $savedEnv.Keys) {
      [Environment]::SetEnvironmentVariable($key, $null, 'Process')
    }
    foreach ($key in $EnvVars.Keys) {
      [Environment]::SetEnvironmentVariable($key, [string]$EnvVars[$key], 'Process')
    }

    $allArgs = @($CliPath, 'doctor', '--cwd', $FixtureDir, '--json') + $ExtraArgs
    $raw = & $nodeExe @allArgs 2>&1 | Out-String
    $exitCode = $LASTEXITCODE
    $parsed = $null
    try { $parsed = $raw | ConvertFrom-Json } catch {}
    return [pscustomobject]@{ ExitCode = $exitCode; Raw = $raw; Json = $parsed }
  } finally {
    $env:PATH = $savedPath
    foreach ($key in $savedEnv.Keys) {
      [Environment]::SetEnvironmentVariable($key, $savedEnv[$key], 'Process')
    }
  }
}

$scenarios = @()

function Add-Scenario {
  param(
    [string]$Name,
    [string]$FixtureDir,
    [string[]]$PathDirs,
    [hashtable]$EnvVars = @{},
    [int]$ExpectExit,
    [hashtable]$ExpectChecks = @{},
    [string[]]$ExtraArgs = @()
  )
  $script:scenarios += [pscustomobject]@{
    Name = $Name; FixtureDir = $FixtureDir; PathDirs = $PathDirs
    EnvVars = $EnvVars; ExpectExit = $ExpectExit
    ExpectChecks = $ExpectChecks; ExtraArgs = $ExtraArgs
  }
}

# ---------- fixtures ----------
$nodeHealthyFixture = New-Fixture 'node-healthy' @{
  'package.json' = '{"name":"node-healthy","version":"1.0.0","engines":{"node":">=18.0.0"}}'
  'package-lock.json' = '{}'
  '.env.example' = "PORT=3000`nNODE_ENV=development`n"
  '.env' = "PORT=3000`nNODE_ENV=development`n"
  '.gitignore' = "node_modules`n.env`n"
}

$nodeMismatchFixture = New-Fixture 'node-mismatch' @{
  'package.json' = '{"name":"node-mismatch","version":"1.0.0"}'
  '.nvmrc' = "20.10.0`n"
  'package-lock.json' = '{}'
}

$nodeMissingFixture = New-Fixture 'node-missing' @{
  'package.json' = '{"name":"node-missing","version":"1.0.0","engines":{"node":">=18.0.0"}}'
  'package-lock.json' = '{}'
}

$javaMismatchFixture = New-Fixture 'java-mismatch' @{
  'build.gradle' = "plugins { id 'java' }`njava { toolchain { languageVersion = JavaLanguageVersion.of(17) } }`n"
  '.java-version' = "17`n"
}

$javaMissingFixture = New-Fixture 'java-missing' @{
  'build.gradle' = "plugins { id 'java' }`njava { toolchain { languageVersion = JavaLanguageVersion.of(17) } }`n"
}

$dockerStoppedFixture = New-Fixture 'docker-stopped' @{
  'Dockerfile' = "FROM node:20-alpine`n"
  'docker-compose.yml' = "services: {}`n"
}

$dockerMissingFixture = New-Fixture 'docker-missing' @{
  'Dockerfile' = "FROM node:20-alpine`n"
}

$pythonMissingFixture = New-Fixture 'python-missing' @{
  'requirements.txt' = "requests==2.32.0`n"
}

$lockConflictFixture = New-Fixture 'lock-conflict' @{
  'package.json' = '{"name":"lock-conflict","version":"1.0.0"}'
  'package-lock.json' = '{}'
  'yarn.lock' = "# yarn lockfile v1`n"
}

$envMissingFixture = New-Fixture 'env-missing' @{
  'package.json' = '{"name":"env-missing","version":"1.0.0"}'
  'package-lock.json' = '{}'
  '.env.example' = "DATABASE_URL=postgres://user:pass@localhost/db`nAPI_KEY=`n"
}

$androidMissingFixture = New-Fixture 'android-missing' @{
  'android/.keep' = ""
  '.java-version' = "17`n"
}

$customFixture = New-Fixture 'custom-check' @{
  'package.json' = '{"name":"custom-check","version":"1.0.0"}'
  'package-lock.json' = '{}'
  '.doctorrc' = '{"customChecks":[{"id":"custom.trusted","name":"Trusted Check","command":"node -e \"process.exit(0)\""}]}'
}

# ---------- fake JDK dir for JAVA_HOME pass scenario ----------
$fakeJdk = Join-Path $root 'fake-jdk'
Write-Utf8NoBom (Join-Path $fakeJdk 'bin\java.exe') ''

# Empty global git config to simulate CI runners with no git user identity
$emptyGitConfig = Join-Path $root 'empty-gitconfig'
Write-Utf8NoBom $emptyGitConfig ''

# ---------- shim sets ----------
$node20Shims = New-ShimDir 'node20' @{
  node = 'echo v20.10.0'
  npm = 'echo 10.8.0'
}
$node18Shims = New-ShimDir 'node18' @{
  node = 'echo v18.19.0'
  npm = 'echo 10.2.0'
}
$java11Shims = New-ShimDir 'java11' @{
  java = 'echo openjdk version "11.0.22" 2024-01-16 1>&2'
}
$dockerStoppedShims = New-ShimDir 'docker-stopped' @{
  docker = @'
if "%1"=="--version" (
  echo Docker version 27.0.0, build abc123
  exit /b 0
)
if "%1"=="info" (
  echo Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running? 1>&2
  exit /b 1
)
exit /b 0
'@
}
$pythonShims = New-ShimDir 'python312' @{
  python = 'echo Python 3.12.0'
}

function Base-Path([string[]]$ExtraShimDirs = @()) {
  return @($ExtraShimDirs | Where-Object { $_ }) + $systemPathDirs
}

# ---------- scenarios ----------
Add-Scenario -Name 'Healthy Node repo (Node 20 shim)' -FixtureDir $nodeHealthyFixture `
  -PathDirs (Base-Path $node20Shims) -ExpectExit 0 `
  -ExpectChecks @{ 'node.installed' = 'pass'; 'node.version' = 'pass'; 'node.package_manager' = 'pass'; 'env.variables' = 'pass' }

Add-Scenario -Name 'Healthy non-git repo with no global git identity (CI-like)' -FixtureDir $nodeHealthyFixture `
  -PathDirs (Base-Path $node20Shims) -EnvVars @{ GIT_CONFIG_GLOBAL = $emptyGitConfig } -ExpectExit 0 `
  -ExpectChecks @{ 'git.user_config' = 'skip'; 'node.version' = 'pass' }

Add-Scenario -Name 'Node version mismatch (.nvmrc 20, Node 18 shim)' -FixtureDir $nodeMismatchFixture `
  -PathDirs (Base-Path $node18Shims) -ExpectExit 2 `
  -ExpectChecks @{ 'node.installed' = 'pass'; 'node.version' = 'fail'; 'node.package_manager' = 'pass' }

Add-Scenario -Name 'Node missing from PATH' -FixtureDir $nodeMissingFixture `
  -PathDirs (Base-Path) -ExpectExit 2 `
  -ExpectChecks @{ 'node.installed' = 'fail'; 'node.package_manager' = 'fail' }

Add-Scenario -Name 'Java version mismatch (project 17, Java 11 shim)' -FixtureDir $javaMismatchFixture `
  -PathDirs (Base-Path $node20Shims, $java11Shims) -EnvVars @{ JAVA_HOME = $fakeJdk } -ExpectExit 2 `
  -ExpectChecks @{ 'java.installed' = 'pass'; 'java.version' = 'fail'; 'java.home' = 'pass' }

Add-Scenario -Name 'Java missing from PATH and JAVA_HOME unset' -FixtureDir $javaMissingFixture `
  -PathDirs (Base-Path $node20Shims) -ExpectExit 2 `
  -ExpectChecks @{ 'java.installed' = 'fail'; 'java.home' = 'fail' }

Add-Scenario -Name 'Docker CLI present but daemon stopped' -FixtureDir $dockerStoppedFixture `
  -PathDirs (Base-Path $dockerStoppedShims) -ExpectExit 2 `
  -ExpectChecks @{ 'docker.installed' = 'pass'; 'docker.daemon' = 'fail' }

Add-Scenario -Name 'Docker CLI missing' -FixtureDir $dockerMissingFixture `
  -PathDirs (Base-Path) -ExpectExit 2 `
  -ExpectChecks @{ 'docker.installed' = 'fail'; 'docker.daemon' = 'skip' }

Add-Scenario -Name 'Python missing (requirements.txt)' -FixtureDir $pythonMissingFixture `
  -PathDirs (Base-Path $node20Shims) -ExpectExit 2 `
  -ExpectChecks @{ 'python.runtime' = 'fail' }

Add-Scenario -Name 'Python present (shim)' -FixtureDir $pythonMissingFixture `
  -PathDirs (Base-Path $node20Shims, $pythonShims) -ExpectExit 0 `
  -ExpectChecks @{ 'python.runtime' = 'pass' }

Add-Scenario -Name 'Conflicting lockfiles' -FixtureDir $lockConflictFixture `
  -PathDirs (Base-Path $node20Shims) -ExpectExit 1 `
  -ExpectChecks @{ 'node.lockfile_conflict' = 'warn' }

Add-Scenario -Name 'Missing .env file' -FixtureDir $envMissingFixture `
  -PathDirs (Base-Path $node20Shims) -ExpectExit 2 `
  -ExpectChecks @{ 'env.variables' = 'fail' }

Add-Scenario -Name 'Android SDK missing' -FixtureDir $androidMissingFixture `
  -PathDirs (Base-Path $node20Shims, $java11Shims) -EnvVars @{ JAVA_HOME = $fakeJdk } -ExpectExit 2 `
  -ExpectChecks @{ 'android.sdk' = 'fail'; 'android.adb' = 'warn' }

Add-Scenario -Name 'Custom .doctorrc command blocked by default' -FixtureDir $customFixture `
  -PathDirs (Base-Path $node20Shims) -ExpectExit 1 `
  -ExpectChecks @{ 'custom.trusted' = 'warn' }

Add-Scenario -Name 'Custom .doctorrc command allowed with flag' -FixtureDir $customFixture `
  -PathDirs (Base-Path $node20Shims) -ExtraArgs @('--allow-custom-checks') -ExpectExit 0 `
  -ExpectChecks @{ 'custom.trusted' = 'pass' }

# ---------- run ----------
$rows = @()
$failed = 0
foreach ($s in $scenarios) {
  $res = Invoke-SandboxDoctor -FixtureDir $s.FixtureDir -PathDirs $s.PathDirs -EnvVars $s.EnvVars -ExtraArgs $s.ExtraArgs
  $problems = @()

  if ($res.ExitCode -ne $s.ExpectExit) {
    $problems += "exit expected $($s.ExpectExit) got $($res.ExitCode)"
  }
  if (-not $res.Json) {
    $problems += 'output was not valid JSON'
  } else {
    foreach ($checkId in $s.ExpectChecks.Keys) {
      $check = @($res.Json.results | Where-Object { $_.id -eq $checkId })[0]
      $expectedStatus = $s.ExpectChecks[$checkId]
      if (-not $check) {
        $problems += "missing check $checkId"
      } elseif ($check.status -ne $expectedStatus) {
        $problems += "$checkId expected '$expectedStatus' got '$($check.status)'"
      }
    }
  }

  if ($problems.Count -eq 0) {
    $rows += [pscustomobject]@{ Scenario = $s.Name; Result = 'PASS'; Exit = $res.ExitCode; Details = '' }
  } else {
    $failed++
    $rows += [pscustomobject]@{ Scenario = $s.Name; Result = 'FAIL'; Exit = $res.ExitCode; Details = ($problems -join '; ') }
  }
}

$rows | Format-Table -AutoSize -Wrap

Write-Output ''
Write-Output ("Sandbox root: " + $root)
if ($failed -gt 0) {
  Write-Output ("FAILED: $failed of $($scenarios.Count) scenarios")
  if (-not $Keep) { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue }
  exit 1
} else {
  Write-Output ("ALL PASSED: $($scenarios.Count) / $($scenarios.Count) sandbox scenarios")
  if (-not $Keep) { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue }
  exit 0
}
