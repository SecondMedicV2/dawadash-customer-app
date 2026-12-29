// "Sort by" for the shop and the lab tests. The first option keeps the list as it comes.
const byNumber = (value) => (a, b) => value(a) - value(b);
// The whole percent the customer sees, so items that all say "10% OFF" keep their normal order.
const percentOff = (mrp, price) => (mrp > price ? Math.round((1 - price / mrp) * 100) : 0);

const PRODUCT_SORTS = {
  relevance: null,
  mostOrdered: byNumber((m) => m.orderRank || Infinity),
  priceLow: byNumber((m) => m.finalUnitPricePaise),
  priceHigh: byNumber((m) => -m.finalUnitPricePaise),
  discount: byNumber((m) => -percentOff(m.mrpPaise, m.finalUnitPricePaise)),
};
const LAB_SORTS = {
  popular: null,
  priceLow: byNumber((i) => i.price),
  priceHigh: byNumber((i) => -i.price),
  discount: byNumber((i) => -percentOff(i.mrp, i.price)),
  fastest: byNumber((i) => i.reportHours),
  mostTests: byNumber((i) => -i.testCount),
};

/** Sorted copy; what cannot be ordered goes last, and equal ones keep their place. */
function sortBy(items, compare, blocked) {
  if (!compare) return items;
  // Infinity - Infinity is NaN, which means "equal" here.
  return [...items].sort((a, b) => blocked(a) - blocked(b) || compare(a, b) || 0);
}

/** "Most ordered" shows only when the store has orders to count. */
export const productSortKeys = (items) => Object.keys(PRODUCT_SORTS).filter((key) => key !== 'mostOrdered' || items.some((m) => m.orderRank));
export const sortProducts = (items, key) => sortBy(items, PRODUCT_SORTS[key], (m) => Number(Boolean(m.isOutOfStock || m.notOrderable)));

/** Only packages hold more than a few tests. */
export const labSortKeys = (packages) => Object.keys(LAB_SORTS).filter((key) => key !== 'mostTests' || packages);
export const sortLabItems = (items, key) => sortBy(items, LAB_SORTS[key], (i) => Number(!i.homeCollection));

/** Tests people really booked come first, in that order; then the list as it was. */
export function bookedFirst(items, bookedIds) {
  const place = new Map(bookedIds.map((id, i) => [id, i]));
  return [...items].sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity) || 0);
}
