// What kind of product a name describes. The item master has no dosage form yet, so the name is all there is.
// Used for the picture of a product that has no photo: a drawing of the right pack, never a photo of another product.
const KINDS = [
  ['diaper', 'human-baby-changing-table', 'Diapers', /\b(diapers?|pampers|mamy ?poko|huggies|teddyy|lifree)\b|adult pant/i],
  ['pads', 'flower-outline', 'Pads', /\b(whisper|stayfree|sofy|pantyliner|sanit[ao]ry|pads?)\b/i],
  ['condom', 'shield-check-outline', 'Condoms', /condom/i],
  ['razor', 'razor-double-edge', 'Shaving', /\b(razor|gill?ette|shav)/i],
  ['toothcare', 'toothbrush-paste', 'Dental care', /tooth|brush|sensodyne|colgate|dant manjan|dant kanti/i],
  ['thermometer', 'thermometer', 'Thermometer', /thermometer/i],
  ['syringe', 'needle', 'Syringe', /syring/i],
  ['bandage', 'bandage', 'Dressing', /bandage|bandeg|band aid|plaster|cotton/i],
  ['mask', 'face-mask-outline', 'Mask', /\b(n-?95|surgical|nebuli[sz]er)\b.*mask|mask n-?95/i],
  ['gloves', 'hand-back-right-outline', 'Gloves', /gloves/i],
  ['injection', 'needle', 'Injection', /\b(inj|injection|vial|amp|ampoule|i\.?v\.?)\b/i],
  ['inhaler', 'spray', 'Inhaler', /inhaler|rotacap|respule|transcap/i],
  ['drops', 'eyedropper', 'Drops', /\bdrops?\b/i],
  ['spray', 'spray', 'Spray', /spray|\bdeo\b|deodorant|perfum/i],
  ['wash', 'hand-wash-outline', 'Wash', /shampoo|shmp|soap|face ?wash|f\/w|hand ?wash|sanitizer/i],
  ['sachet', 'package-variant', 'Sachet', /\bsach(et)?s?\b|granules/i],
  ['powder', 'shaker-outline', 'Powder', /powder|pwdr|churna?n?\b|talc/i],
  ['tube', 'lotion-plus-outline', 'Cream', /\b(cream|crm|gel|oint(ment)?|lotion|ltn|jelly|balm|serum)\b/i],
  ['liquid', 'bottle-tonic-plus-outline', 'Liquid', /\b(syp|syrup|susp(ension)?|liq(uid)?|solution|oil|tonic|juice)\b|\d ?ml\b/i],
  ['capsule', 'pill', 'Capsule', /cap(s|sules?)?\b/i],
  ['tablet', 'pill', 'Tablet', /tab(s|lets?)?\b|\b1 ?[x*] ?\d+|\d ?mg\b/i],
];

// The shop's tabs. SM-ERP has no product category yet, so they follow the kind of pack.
export const PRODUCT_TABS = [
  ['all', 'view-grid', null],
  ['tablets', 'pill', ['tablet', 'capsule']],
  ['syrups', 'bottle-tonic-plus-outline', ['liquid', 'sachet']],
  ['creams', 'lotion-plus-outline', ['tube']],
  ['drops', 'eyedropper', ['drops', 'spray', 'inhaler']],
  ['care', 'toothbrush-paste', ['wash', 'toothcare', 'razor', 'powder', 'condom']],
  ['baby', 'human-baby-changing-table', ['diaper', 'pads']],
  ['firstaid', 'medical-bag', ['bandage', 'syringe', 'mask', 'gloves', 'thermometer']],
  ['more', 'dots-horizontal-circle-outline', ['injection', 'other']],
].map(([key, icon, kinds]) => ({ key, icon, kinds }));

/** The tab a product is in (besides "all"). */
export function productTab(item) {
  if (item?.isDevice || String(item?.category || '').toLowerCase() === 'device') return 'firstaid';
  const { key } = productKind(item);
  return PRODUCT_TABS.find((tab) => tab.kinds?.includes(key))?.key || 'more';
}

export function productKind(item) {
  const text = [item?.name || item?.medicineName, item?.dosageForm].filter(Boolean).join(' ');
  const hit = KINDS.find(([, , , pattern]) => pattern.test(text));
  return hit ? { key: hit[0], icon: hit[1], label: hit[2] } : { key: 'other', icon: item?.icon || 'pill', label: '' };
}
