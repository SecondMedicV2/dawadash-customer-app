import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PRODUCT_TABS, productKind, productTab } from './productKind.mjs';

const glyphs = JSON.parse(readFileSync(new URL('../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json', import.meta.url), 'utf8'));

test('real catalogue names get the right kind of pack', () => {
  for (const [name, key] of [
    ['PANTOSEC-DSR 10CAP', 'capsule'], ['PAN 40MG TAB 1X15', 'tablet'], ['CYRA D 1X10', 'tablet'], ['Pantop 40mg Injection', 'injection'],
    ['A TO Z SYP 200ML', 'liquid'], ['ZINCOMIN DROP 15ML', 'drops'], ['TENOVATE-M CREAM 15GM', 'tube'], ['ENO COLA SACHET 1s', 'sachet'],
    ['PAMPERS PANTS M 8s', 'diaper'], ['WHISPER CHOICE XL 18N', 'pads'], ['GILLETTE GUARD RAZOR 1S', 'razor'], ['Hicks Digital Thermometer 1s', 'thermometer'],
    ['WINCOLD OXY NASAL SPRAY', 'spray'], ['DOVE SOAP 50GM', 'wash'], ['SOMETHING', 'other'],
  ]) {
    const kind = productKind({ name });
    assert.equal(kind.key, key, name);
    assert.ok(glyphs[kind.icon], `icon ${kind.icon} exists`);
  }
});

test('every product is in one tab', () => {
  const tab = (name) => productTab({ name });
  assert.deepEqual(
    ['PAN 40MG TAB 1X15', 'BECOSULES 20CAP', 'APP UP SYRUP 200ML', 'ACNESTAR GEL 22G', 'ASTHALIN INHALER 1X1', 'DUREX CONDOMS AIR 3N', 'KAREMED COMFORT TAPE DIAPER L 10', 'N95 MASK', 'ARACHITOL 3LAC INJ 1ML AMP', 'AMLA CANDY CHATPATA 250G'].map(tab),
    ['tablets', 'tablets', 'syrups', 'creams', 'drops', 'care', 'baby', 'firstaid', 'more', 'more'],
  );
  assert.equal(productTab({ name: 'Omron BP Monitor', isDevice: true }), 'firstaid');
  const kinds = PRODUCT_TABS.flatMap((x) => x.kinds || []);
  assert.equal(new Set(kinds).size, kinds.length);
});
