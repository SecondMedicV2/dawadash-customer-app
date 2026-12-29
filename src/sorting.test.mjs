import assert from 'node:assert/strict';
import test from 'node:test';
import { CHECKUP_PACKAGES, LAB_TESTS } from './labCatalog.js';
import { bookedFirst, labSortKeys, productSortKeys, sortLabItems, sortProducts } from './sorting.mjs';

const med = (id, price, mrp, extra) => ({ id, finalUnitPricePaise: price, mrpPaise: mrp, orderRank: null, ...extra });
const ids = (items) => items.map((i) => i.id).join('');

test('products sort by orders, price and discount; what cannot be ordered is last', () => {
  const list = [med('a', 500, 1000), med('b', 100, 100), med('c', 900, 1000, { orderRank: 2 }), med('d', 50, 500, { notOrderable: true }), med('e', 500, 550, { orderRank: 1 })];
  assert.equal(sortProducts(list, 'relevance'), list);
  assert.equal(ids(sortProducts(list, 'mostOrdered')), 'ecabd');
  assert.equal(ids(sortProducts(list, 'priceLow')), 'baecd');
  assert.equal(ids(sortProducts(list, 'priceHigh')), 'caebd');
  assert.equal(ids(sortProducts(list, 'discount')), 'acebd');
  assert.equal(ids(list), 'abcde', 'the original list is not changed');
});

test('"most ordered" is offered only when there are orders', () => {
  assert.ok(!productSortKeys([med('a', 1, 1)]).includes('mostOrdered'));
  assert.ok(productSortKeys([med('a', 1, 1, { orderRank: 1 })]).includes('mostOrdered'));
});

test('lab tests sort by price, discount, report time and number of tests', () => {
  const rising = (items, value) => items.filter((i) => i.homeCollection).every((item, i, all) => !i || value(all[i - 1]) <= value(item));
  for (const items of [LAB_TESTS, CHECKUP_PACKAGES]) {
    assert.ok(rising(sortLabItems(items, 'priceLow'), (i) => i.price));
    assert.ok(rising(sortLabItems(items, 'priceHigh'), (i) => -i.price));
    assert.ok(rising(sortLabItems(items, 'discount'), (i) => -i.percentOff));
    assert.ok(rising(sortLabItems(items, 'fastest'), (i) => i.reportHours));
    assert.ok(rising(sortLabItems(items, 'mostTests'), (i) => -i.testCount));
    const sorted = sortLabItems(items, 'priceLow');
    assert.equal(sorted.length, items.length);
    assert.ok(sorted.findIndex((i) => !i.homeCollection) === -1 || sorted.slice(sorted.findIndex((i) => !i.homeCollection)).every((i) => !i.homeCollection));
  }
  assert.ok(!labSortKeys(false).includes('mostTests') && labSortKeys(true).includes('mostTests'));
});

test('booked tests come first, the rest keep their order', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  assert.equal(ids(bookedFirst(list, ['d', 'gone', 'b'])), 'dbac');
  assert.equal(ids(bookedFirst(list, [])), 'abcd');
});
