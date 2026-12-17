# Builds the signed DawaDash Customer APK with Gradle.
# Native tools write notes to stderr; failures are caught via $LASTEXITCODE after each step.
$ErrorActionPreference = "Continue"

$AndroidSdk = "C:\Users\DELL\AppData\Local\Android\Sdk"
$JavaHome = @($env:JAVA_HOME) +
    @(Get-ChildItem "$env:USERPROFILE\.jdks" -Directory -Filter "jdk-21*" -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending | ForEach-Object { $_.FullName }) +
    @(Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending | ForEach-Object { $_.FullName }) +
    @(Get-ChildItem "C:\Program Files\Android" -Directory -Filter "Android Studio*" -ErrorAction SilentlyContinue |
        ForEach-Object { Join-Path $_.FullName "jbr" }) |
    Where-Object { $_ -and (Test-Path (Join-Path $_ "bin\java.exe")) } | Select-Object -First 1
if (-not $JavaHome) { throw "No Java found. Install JDK 21 or set JAVA_HOME." }
$apksigner = "$AndroidSdk\build-tools\35.0.0\apksigner.bat"

$appDir = $PSScriptRoot
if (-not $appDir) { $appDir = (Resolve-Path ".").Path }
$androidDir = Join-Path $appDir "android"
$distDir = Join-Path $appDir "dist"
$rootDir = (Resolve-Path "$appDir\..\..").Path
New-Item -ItemType Directory -Path $distDir -Force | Out-Null

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " Building DawaDash Customer Android APK   " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Signing
Write-Host "[1/3] Checking release keystore..." -ForegroundColor Yellow
$keystore = if ($env:KEYSTORE_FILE) { $env:KEYSTORE_FILE } else { "$androidDir\dawadash-release.keystore" }
if (-not (Test-Path $keystore)) {
    throw "Release keystore missing at $keystore! Never generate a new one: installed apps could no longer update."
}
$keystorePass = if ($env:KEYSTORE_PASS) { $env:KEYSTORE_PASS } else { $env:DAWADASH_CUSTOMER_KEYSTORE_PASS }
if (-not $keystorePass) {
    throw "Signing password missing! Set KEYSTORE_PASS (and optionally KEY_PASS) environment variable first."
}
$env:KEYSTORE_FILE = (Resolve-Path $keystore).Path
$env:KEYSTORE_PASS = $keystorePass
if ($env:DAWADASH_CUSTOMER_KEY_PASS -and -not $env:KEY_PASS) { $env:KEY_PASS = $env:DAWADASH_CUSTOMER_KEY_PASS }

# 2. Build and sign with Gradle
Write-Host "[2/3] Building with Gradle..." -ForegroundColor Yellow
$env:JAVA_HOME = $JavaHome
$env:ANDROID_HOME = $AndroidSdk
Push-Location $androidDir
& .\gradlew.bat assembleRelease --no-daemon --console=plain
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw "Gradle build failed with code $code" }

$built = Get-ChildItem "$androidDir\build\outputs\apk\release\*.apk" | Select-Object -First 1
if (-not $built) { throw "Gradle finished but no release APK was found." }

# 3. Verify the signature and copy the APK out
Write-Host "[3/3] Verifying APK signature..." -ForegroundColor Yellow
& $apksigner verify --print-certs --verbose $built.FullName
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed with code $LASTEXITCODE" }

$outputApk = "$distDir\DawaDash-Customer.apk"
Copy-Item -Path $built.FullName -Destination $outputApk -Force

$rootApk = Join-Path $rootDir "DawaDash-Customer.apk"
Copy-Item -Path $outputApk -Destination $rootApk -Force

$releaseApk = Join-Path $appDir "downloads\DawaDash-Customer.apk"
Copy-Item -Path $outputApk -Destination $releaseApk -Force

$apkSizeMB = [math]::Round((Get-Item $outputApk).Length / 1MB, 2)
Write-Host "==========================================" -ForegroundColor Green
Write-Host " BUILD SUCCESSFUL!                        " -ForegroundColor Green
Write-Host " Output APK: $outputApk ($apkSizeMB MB)   " -ForegroundColor Green
Write-Host " Root APK:   $rootApk                     " -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
