import assert from 'node:assert/strict';
import test from 'node:test';
import { CHECKUP_PACKAGES, LAB_TESTS, POPULAR_CHECKUPS, readableName, searchLabItems } from './labCatalog.js';

const all = [...LAB_TESTS, ...CHECKUP_PACKAGES];
const find = (id) => all.find((item) => item.id === id);

test('the whole Thyrocare list is present, each item once and with a sensible price', () => {
  assert.equal(LAB_TESTS.length, 366);
  assert.equal(CHECKUP_PACKAGES.length, 232);
  assert.equal(new Set(all.map((item) => item.id)).size, 598);
  for (const item of all) {
    assert.ok(item.name && !/undefined/.test(item.allText), item.id);
    assert.ok(Number.isInteger(item.price) && item.price > 0 && item.price <= item.mrp, item.id);
  }
});

test('rates match the Thyrocare price list', () => {
  assert.deepEqual(['tc-f80', 'tc-t2', 'tc-f97', 'tc-t61', 'tc-p245', 'tc-p261'].map((id) => [find(id).price, find(id).mrp]),
    [[330, 528], [80, 128], [620, 992], [1300, 2080], [2199, 3518], [7599, 13598]]);
});

test('popular packages come first', () => {
  assert.equal(POPULAR_CHECKUPS.length, 8);
  assert.deepEqual(CHECKUP_PACKAGES.slice(0, 8), POPULAR_CHECKUPS);
  assert.equal(LAB_TESTS[0].name, 'Complete Blood Count (CBC)');
});

test('a package lists every included test, with its own rate where it is sold on its own', () => {
  const healthy = find('tc-p245');
  assert.equal(healthy.groups.reduce((sum, g) => sum + g.tests.length, 0), healthy.testCount);
  const thyroid = healthy.groups.find((g) => g.name.startsWith('Thyroid Profile'));
  assert.equal(thyroid.price, 420);
  assert.deepEqual(thyroid.tests.map((t) => t.price), [230, 240, 260]);
  const cbc = healthy.groups.find((g) => g.name.includes('CBC'));
  assert.equal(cbc.tests.find((t) => /Hematocrit/.test(t.name)).price, null);
});

test('search finds everyday and Thyrocare names, name matches first', () => {
  assert.equal(searchLabItems(LAB_TESTS, 'cbc')[0].id, 'tc-f80');
  assert.equal(searchLabItems(LAB_TESTS, 'hemogram')[0].id, 'tc-f80');
  assert.ok(searchLabItems(CHECKUP_PACKAGES, 'homocysteine').some((p) => p.id === 'tc-p221'));
  assert.equal(searchLabItems(all, 'zzzz').length, 0);
});

test('names are readable and only blood or urine samples are collected at home', () => {
  assert.equal(readableName('AAROGYAM X WITH UTSH'), 'Aarogyam X with UTSH');
  assert.equal(readableName('HbA1c'), 'HbA1c');
  assert.equal(readableName('CYTOMEGALO VIRUS (CMV) - IgG'), 'Cytomegalo Virus (CMV) - IgG');
  assert.equal(find('tc-t406').homeCollection, false);
  assert.equal(find('tc-f88').homeCollection, true);
});
