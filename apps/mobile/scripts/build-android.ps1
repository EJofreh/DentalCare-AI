param(
  [switch]$SkipSync,
  [switch]$UseMirror
)

# Builds the DentalCare AI Android launcher APK (Capacitor 7, JDK 17).
# Output: apps/mobile/build/DentalCare-AI.apk and <workspace>/DentalCare-AI.apk
$ErrorActionPreference = 'Stop'
$mobileDir = Split-Path -Parent $PSScriptRoot
Set-Location $mobileDir

# --- Toolchain (JDK 17 + Android SDK) ---
$javaHome = 'C:\Users\E_Gholamzadeh\.jdks\jbr-17.0.14'
if (-not (Test-Path $javaHome)) { $javaHome = $env:JAVA_HOME }
if (-not $javaHome -or -not (Test-Path $javaHome)) {
  throw 'JDK 17 not found. Set JAVA_HOME or edit the default path in scripts\build-android.ps1.'
}
$env:JAVA_HOME = $javaHome
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (-not (Test-Path $env:ANDROID_HOME)) { throw "Android SDK not found: $env:ANDROID_HOME" }

# --- Sync Capacitor web assets and patch Java 21 -> 17 ---
if (-not $SkipSync) {
  Write-Host 'Syncing Capacitor...'
  & npx cap sync android
  if ($LASTEXITCODE -ne 0) { throw 'cap sync failed' }
}

& node scripts\patch-java17.mjs
if ($LASTEXITCODE -ne 0) { throw 'patch-java17 failed' }

# --- Build debug APK ---
$gradleArgs = @('assembleDebug', '--no-daemon')
if ($UseMirror) {
  $initScript = Join-Path $mobileDir 'scripts\local-mirror.init.gradle'
  $gradleArgs += @('-I', $initScript)
  Write-Host 'Using local Maven mirror at http://127.0.0.1:8099 (run mirror.exe 8099 in another terminal).'
}

Push-Location (Join-Path $mobileDir 'android')
try {
  & .\gradlew.bat @gradleArgs
  if ($LASTEXITCODE -ne 0) { throw "Gradle build failed with exit code $LASTEXITCODE" }
} finally {
  Pop-Location
}

$apk = Join-Path $mobileDir 'android\app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $apk)) { throw "APK not found: $apk" }

$outDir = Join-Path $mobileDir 'build'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outApk = Join-Path $outDir 'DentalCare-AI.apk'
Copy-Item -Force $apk $outApk

$repoRoot = Split-Path -Parent (Split-Path -Parent $mobileDir)
$workspaceRoot = Split-Path -Parent $repoRoot
$workspaceApk = Join-Path $workspaceRoot 'DentalCare-AI.apk'
Copy-Item -Force $apk $workspaceApk

Write-Host ''
Write-Host "[OK] APK built: $outApk"
Write-Host "[OK] Copied to workspace root: $workspaceApk"
