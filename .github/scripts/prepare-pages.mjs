// node prepare-pages.mjs <built web folder> [--list-files]
// Adds newest-version.js to every app page. --list-files also writes the names and SHA-256 of all app files into index.html:
// the store APK (WebUpdate.java) downloads a new release from that list. Running it twice changes nothing.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [dir, option] = process.argv.slice(2);
const script = `<script>${readFileSync(new URL('./newest-version.js', import.meta.url), 'utf8').trim()}</script></body>`;
const all = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => path.relative(dir, path.join(e.parentPath, e.name)).replaceAll('\\', '/'));

const pages = all.filter((f) => f.endsWith('.html') && readFileSync(path.join(dir, f), 'utf8').includes('_expo/static/js/web/'));
if (!pages.includes('index.html')) throw new Error('no app page found');
for (const page of pages) {
  let html = readFileSync(path.join(dir, page), 'utf8');
  if (html.split('</body>').length !== 2) throw new Error(`${page}: expected one </body>`);
  if (!html.includes("'newest_version'")) html = html.replace('</body>', () => script);
  if (option === '--list-files' && page === 'index.html' && !html.includes('id="app-files"')) {
    const list = all.filter((f) => /^(_expo|assets)\//.test(f)).map((f) => [f, createHash('sha256').update(readFileSync(path.join(dir, f))).digest('hex')]);
    html = html.replace('</head>', () => `<script type="application/json" id="app-files">${JSON.stringify(Object.fromEntries(list))}</script></head>`);
    console.log(`${list.length} app files listed`);
  }
  writeFileSync(path.join(dir, page), html);
}
console.log(`Newest-version check is in ${pages.length} page(s)`);
