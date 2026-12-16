#!/usr/bin/env bash
# Builds and signs one of the DawaDash Android shells (a WebView around the web app) on a GitHub runner.
# Linux copy of apps/*/build-apk.ps1: aapt2 -> javac -> d8 -> zipalign -> apksigner, no Gradle.
# The same script is in the dawadash-RetailerRider repo (.github/scripts/build-webview-apk.sh): keep the two the same.
#
#   build-webview-apk.sh <android-dir> <out.apk>
#
#   android-dir  folder with AndroidManifest.xml, res/, src/ and (optional) assets/ = files packed into the APK
#   Signing (env): KEYSTORE_B64 (the release keystore, base64), KEYSTORE_PASS, KEY_PASS, KEY_ALIAS (default dawadash).
#   The keystore must be the one the installed apps were signed with, or phones refuse the update.
set -euo pipefail
ANDROID_DIR=$(cd "$1" && pwd); OUT=$2
: "${KEYSTORE_B64:?secret with the release keystore (base64) is not set}"
: "${KEYSTORE_PASS:?keystore password secret is not set}"
export KEY_PASS=${KEY_PASS:-$KEYSTORE_PASS}; KEY_ALIAS=${KEY_ALIAS:-dawadash}

SDK=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}
BT=$SDK/build-tools/35.0.0
[ -d "$BT" ] || BT=$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)
JAR_ANDROID=$SDK/platforms/android-35/android.jar
[ -f "$JAR_ANDROID" ] || JAR_ANDROID=$(ls "$SDK"/platforms/android-*/android.jar | sort -V | tail -1)
echo "Android build tools: $BT, platform: $JAR_ANDROID"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/gen" "$WORK/obj" "$WORK/dex"

echo "[1/7] aapt2 compile"
"$BT/aapt2" compile --dir "$ANDROID_DIR/res" -o "$WORK/res.zip"
echo "[2/7] aapt2 link"
"$BT/aapt2" link -o "$WORK/base.apk" -I "$JAR_ANDROID" --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  "$WORK/res.zip" --java "$WORK/gen" --auto-add-overlay
echo "[3/7] javac"
find "$WORK/gen" "$ANDROID_DIR/src" -name '*.java' > "$WORK/sources.txt"
javac -encoding UTF-8 -d "$WORK/obj" -cp "$JAR_ANDROID" "@$WORK/sources.txt"
echo "[4/7] d8"
find "$WORK/obj" -name '*.class' > "$WORK/classes.txt"
"$BT/d8" --output "$WORK/dex" --lib "$JAR_ANDROID" --min-api 26 $(cat "$WORK/classes.txt")
echo "[5/7] pack classes.dex and assets"
(cd "$WORK/dex" && jar uf "$WORK/base.apk" classes.dex)
if [ -d "$ANDROID_DIR/assets" ] && [ -n "$(find "$ANDROID_DIR/assets" -type f | head -1)" ]; then
  (cd "$ANDROID_DIR" && jar 0uf "$WORK/base.apk" assets)
fi
echo "[6/7] zipalign"
"$BT/zipalign" -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"
echo "[7/7] sign"
printf '%s' "$KEYSTORE_B64" | base64 -d > "$WORK/release.keystore"
mkdir -p "$(dirname "$OUT")"
"$BT/apksigner" sign --ks "$WORK/release.keystore" --ks-pass env:KEYSTORE_PASS --ks-key-alias "$KEY_ALIAS" \
  --key-pass env:KEY_PASS --out "$OUT" "$WORK/aligned.apk"
"$BT/apksigner" verify --print-certs "$OUT" | grep -i 'SHA-256'
"$BT/aapt2" dump badging "$OUT" | head -1
ls -l "$OUT"
