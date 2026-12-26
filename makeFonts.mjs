// Makes the small web fonts in assets/fonts: the icon font with only the icons this app names (15 KB, not 1.3 MB), and
// the text fonts with Latin letters only. Run `npm run fonts` after using a new icon; a test fails when one is missing.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const vendor = path.join(path.dirname(require.resolve('@expo/vector-icons/package.json')), 'build/vendor/react-native-vector-icons');
const out = path.join(root, 'assets/fonts');

const sources = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? sources(path.join(dir, f.name))
  : /\.(js|jsx|ts|tsx|mjs|cjs|json)$/.test(f.name) && !/\.test\./.test(f.name) ? [path.join(dir, f.name)] : []));

/** Every quoted text in the app that is also an icon name: { name: code }. */
export function usedIcons() {
  const all = JSON.parse(readFileSync(path.join(vendor, 'glyphmaps/MaterialCommunityIcons.json'), 'utf8'));
  const names = new Set();
  for (const file of [path.join(root, 'App.js'), ...sources(path.join(root, 'src'))]) {
    for (const [, name] of readFileSync(file, 'utf8').matchAll(/['"`]([a-z][a-z0-9-]*)['"`]/g)) if (all[name]) names.add(name);
  }
  return Object.fromEntries([...names].sort().map((name) => [name, all[name]]));
}

const TEXT_FONTS = {
  manrope: ['Manrope', ['600SemiBold', '700Bold', '800ExtraBold']],
  'plus-jakarta-sans': ['PlusJakartaSans', ['400Regular', '500Medium', '600SemiBold', '700Bold', '800ExtraBold']],
};

async function make() {
  const { default: subsetFont } = await import('subset-font');
  mkdirSync(out, { recursive: true });
  const icons = usedIcons();
  writeFileSync(path.join(out, 'icons.json'), `${JSON.stringify(icons, null, 1)}\n`);
  const save = async (name, file, text) => {
    const font = await subsetFont(readFileSync(file), text, { targetFormat: 'woff2' });
    writeFileSync(path.join(out, `${name}.woff2`), font);
    console.log(`${name}.woff2 ${(font.length / 1024).toFixed(1)} KB`);
  };
  await save('icons', path.join(vendor, 'Fonts/MaterialCommunityIcons.ttf'), String.fromCodePoint(...Object.values(icons)));
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)).join('');
  const latin = `${range(0x20, 0x7e)}${range(0xa0, 0x17f)}${range(0x2010, 0x2027)}₹€™−→←↑↓✓`;
  for (const [pkg, [family, weights]] of Object.entries(TEXT_FONTS)) {
    const dir = path.dirname(require.resolve(`@expo-google-fonts/${pkg}/package.json`));
    for (const weight of weights) await save(`${family}_${weight}`, path.join(dir, weight, `${family}_${weight}.ttf`), latin);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await make();
