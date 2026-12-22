// Runs after the web build: puts the Android app's version into the download page.
// The APK link ends in ?v=<version>: Cloudflare keeps a copy of the plain link for hours, but never of one with a "?".
import { readFileSync, writeFileSync } from 'node:fs';

const version = /android:versionName="([\d.]+)"/.exec(readFileSync('android/AndroidManifest.xml', 'utf8'))?.[1];
const page = 'web-dist/download/index.html';
const html = readFileSync(page, 'utf8');
if (!version || !html.includes('{{VERSION}}')) throw new Error(`No version for ${page}`);
writeFileSync(page, html.replaceAll('{{VERSION}}', version));
console.log(`Download page: version ${version}`);
