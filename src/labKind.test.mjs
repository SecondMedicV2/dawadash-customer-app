import assert from 'node:assert/strict';
import test from 'node:test';
import { drawingKeys, drawingUri } from './drawings.mjs';
import { CHECKUP_PACKAGES, LAB_TESTS } from './labCatalog.js';
import { labKind } from './labKind.mjs';

test('every test and package has a drawing', () => {
  for (const item of [...LAB_TESTS, ...CHECKUP_PACKAGES]) assert.ok(drawingKeys.includes(labKind(item)), item.name);
});

test('tests get the drawing of what they check', () => {
  for (const [name, key] of [
    ['Complete Blood Count (CBC)', 'bloodcells'], ['Lipid Profile', 'lipid'], ['Anti Phospholipid Antibody (APL) - IgG', 'immunity'], ['TSH (Thyroid Stimulating Hormone)', 'thyroid'],
    ['Intact Parathyroid Hormone (PTH)', 'bone'], ['Jaanch Male Infertility Package', 'men'], ['Infertility Basic', 'women'], ['Jaanch Cancer Screening Male Basic', 'cancer'],
    ['Dengue NS1 Antigen - ELISA', 'mosquito'], ['Urine Pregnancy Rapid Test', 'pregnancy'], ['Complete Urine Analysis', 'urine'], ['Lead', 'minerals'], ['Protein - Total', 'bloodtube'],
  ]) assert.equal(labKind({ name, kind: 'test' }), key, name);
  assert.equal(labKind({ name: 'Aarogyam 1.3 with UTSH', kind: 'package' }), 'checkup');
  assert.equal(labKind({ name: 'Complete Health Check with Vitamins', kind: 'package' }), 'checkupvitamin');
});

test('an unknown drawing is the plain medicine box', () => {
  assert.equal(drawingUri('nothing'), drawingUri('other'));
  assert.match(drawingUri('heart'), /^data:image\/svg\+xml,%3Csvg/);
});
