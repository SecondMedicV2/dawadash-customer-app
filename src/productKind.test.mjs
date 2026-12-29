import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawingKeys } from './drawings.mjs';
import { PRODUCT_TABS, productKind, productTab } from './productKind.mjs';

test('real catalogue names get the right kind of pack', () => {
  for (const [name, key] of [
    ['PANTOSEC-DSR 10CAP', 'capsule'], ['PAN 40MG TAB 1X15', 'tablet'], ['CYRA D 1X10', 'tablet'], ['Pantop 40mg Injection', 'injection'],
    ['A TO Z SYP 200ML', 'liquid'], ['ZINCOMIN DROP 15ML', 'drops'], ['TENOVATE-M CREAM 15GM', 'tube'], ['ENO COLA SACHET 1s', 'sachet'],
    ['PAMPERS PANTS M 8s', 'diaper'], ['WHISPER CHOICE XL 18N', 'pads'], ['GILLETTE GUARD RAZOR 1S', 'razor'], ['Hicks Digital Thermometer 1s', 'thermometer'],
    ['WINCOLD OXY NASAL SPRAY', 'spray'], ['DOVE SOAP 50GM', 'wash'], ['SOMETHING', 'other'],
    ['PAMPER RED LG 26N', 'diaper'], ['GLUCO-ONE BG03 25 S', 'sugartest'], ['HIMALAYA GENTLE BABY WIPES 12S', 'wipes'], ['KS MANGO 3\'S', 'condom'], ['VENUS XXL+ 6PCS', 'pads'],
    ['TYNOR ANKLET COMFEEL PAIR L 1PC', 'support'], ['GAUZE SWAB 5X5CM ZENI', 'gauze'], ['LACTOGEN PRO 2', 'nutrition'], ['DABUR HONEY 100G', 'honey'], ['Strepsils Orange Lozenges 1s', 'lozenge'],
    ['Glycinorm M 40 Tablet15S', 'tablet'], ['Antrix plus tab10', 'tablet'], ['BETNOVATE GM 20GM', 'tube'], ['ENO LEMON JAR 100 GM', 'powder'], ['ENO REGULAR 5GM', 'sachet'], ['I Can Pregnancy Kit', 'pregnancytest'],
    ['BLACK FACE MASK 1s', 'mask'], ['FURR GLASS SKIN COLLAGEN MASK', 'skincare'], ['EZ-LIFE NEBULIZER', 'device'], ['FLAMINGO HEATING PAD REGULAR 1PC', 'device'], ['VENUS XXL+ 6PCS', 'pads'],
    ['TEGRITAL-CR 200MG 10TAB', 'tablet'], ['Super Manforce 20mg Tablet', 'tablet'], ['Lupical D3 Softgel Capsule 4s', 'capsule'], ['Ulgel A Syrup 200ml', 'liquid'], ['VENUSIA CREAM 100GM', 'tube'],
    ['Joy Honey and Almonds Skin Cream 15ml', 'tube'], ['HIMALAYA ANTI DENDRUFF TEA TREE SHAMPOO 80ML', 'wash'], ['VITHOBA HAIR OIL 100 ML', 'liquid'], ['SKORE LUBES 50ML', 'liquid'], ['AIMIL TRIPHALA 60CAP', 'capsule'], ['Formoflo 250mcg Transhaler', 'inhaler'],
  ]) {
    const kind = productKind({ name });
    assert.equal(kind.key, key, name);
    assert.ok(drawingKeys.includes(kind.key), `${kind.key} has a drawing`);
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
  assert.ok(kinds.every((key) => drawingKeys.includes(key)));
});
