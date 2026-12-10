# Builds the signed DawaDash Customer APK with Gradle, offline from this computer's Gradle cache.
# The app itself loads live from Firebase Hosting (android/src/.../MainActivity.java), so no web files are packed in.
# Native tools write notes to stderr; failures are caught via $LASTEXITCODE after each step.
$ErrorActionPreference = "Continue"

$AndroidSdk = "C:\Users\DELL\AppData\Local\Android\Sdk"
# The first Java that is installed: JAVA_HOME if valid, a Temurin JDK, else the one bundled with Android Studio.
$JavaHome = @($env:JAVA_HOME) + @(Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending | ForEach-Object { $_.FullName }) +
    @(Get-ChildItem "C:\Program Files\Android" -Directory -Filter "Android Studio*" -ErrorAction SilentlyContinue |
        ForEach-Object { Join-Path $_.FullName "jbr" }) |
    Where-Object { $_ -and (Test-Path (Join-Path $_ "bin\java.exe")) } | Select-Object -First 1
if (-not $JavaHome) { throw "No Java found. Install a JDK (17 or later) or Android Studio, or set JAVA_HOME." }
$apksigner = "$AndroidSdk\build-tools\35.0.0\apksigner.bat"

$appDir = $PSScriptRoot
if (-not $appDir) { $appDir = (Resolve-Path ".").Path }
$androidDir = Join-Path $appDir "android"
$distDir = Join-Path $appDir "dist"
$rootDir = (Resolve-Path "$appDir\..\..").Path
New-Item -ItemType Directory -Path $distDir -Force | Out-Null

# Gradle 8.14.3 as already installed by Android Studio / earlier builds (no wrapper download).
$gradle = Get-ChildItem "$env:USERPROFILE\.gradle\wrapper\dists\gradle-8.14.3-all" -Directory -ErrorAction SilentlyContinue |
    ForEach-Object { Join-Path $_.FullName "gradle-8.14.3\bin\gradle.bat" } | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $gradle) { throw "Gradle 8.14.3 not found under $env:USERPROFILE\.gradle\wrapper\dists. Open the android folder once in Android Studio." }

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " Building DawaDash Customer Android APK   " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Signing: the same release keystore as every earlier APK, so phones update in place
Write-Host "[1/3] Checking release keystore..." -ForegroundColor Yellow
$keystore = "$androidDir\dawadash-release.keystore"
if (-not (Test-Path $keystore)) {
    throw "Release keystore missing at $keystore! Never generate a new one: installed apps could no longer update."
}
if (-not $env:DAWADASH_CUSTOMER_KEYSTORE_PASS -or -not $env:DAWADASH_CUSTOMER_KEY_PASS) {
    throw "Signing passwords missing! Set the DAWADASH_CUSTOMER_KEYSTORE_PASS and DAWADASH_CUSTOMER_KEY_PASS environment variables first."
}

# 2. Build and sign with Gradle (Firebase push included; google-services.json is read from android/)
Write-Host "[2/3] Building with Gradle (offline)..." -ForegroundColor Yellow
$env:JAVA_HOME = $JavaHome
$env:ANDROID_HOME = $AndroidSdk
Push-Location $androidDir
& $gradle --offline --console=plain assembleRelease
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw "Gradle build failed with code $code" }

$built = Get-ChildItem "$androidDir\build\outputs\apk\release\*.apk" | Select-Object -First 1
if (-not $built) { throw "Gradle finished but no release APK was found." }

# 3. Verify the signature and copy the APK out
Write-Host "[3/3] Verifying APK signature..." -ForegroundColor Yellow
& $apksigner verify --verbose $built.FullName
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed with code $LASTEXITCODE" }

$outputApk = "$distDir\DawaDash-Customer.apk"
Copy-Item -Path $built.FullName -Destination $outputApk -Force

# Copy to root directory for convenient download
$rootApk = Join-Path $rootDir "DawaDash-Customer.apk"
Copy-Item -Path $outputApk -Destination $rootApk -Force

# Release copy: downloads/ is served by Cloudflare (Firebase's free plan forbids .apk files).
# Publish with `npm run deploy:apk`, then update version/size in public/download/index.html.
$releaseApk = Join-Path $appDir "downloads\DawaDash-Customer.apk"
Copy-Item -Path $outputApk -Destination $releaseApk -Force

$apkSizeMB = [math]::Round((Get-Item $outputApk).Length / 1MB, 2)
Write-Host "==========================================" -ForegroundColor Green
Write-Host " BUILD SUCCESSFUL!                        " -ForegroundColor Green
Write-Host " Output APK: $outputApk ($apkSizeMB MB)   " -ForegroundColor Green
Write-Host " Root APK:   $rootApk                     " -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
