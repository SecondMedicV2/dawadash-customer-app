// What kind of product a name describes. The item master has no dosage form yet, so the name is all there is.
// The key is also the drawing (drawings.mjs) of a product that has no photo: the right kind of pack, never a photo of another product.
// The first match wins, so narrow words come before broad ones.
const KINDS = [
  ['pregnancytest', 'Test kit', /pregnancy|preg ?(kit|card|test)/i],
  ['sugartest', 'Sugar test', /test strips?|gluco-?one|accusure simple|gluneo|lancets?\b|glucomet|glucose met/i],
  ['wipes', 'Wipes', /\bwipes?\b/i],
  ['diaper', 'Diapers', /\b(diapers?|pampers?|mamy ?poko|huggies|teddyy|lifree)\b|adult pant/i],
  ['condom', 'Condoms', /condom|^(?!.*(\btab|\d ?mg\b|\blube|\bdeo)).*\b(ks|kamasutra|manforce|skore)\b/i],
  ['pads', 'Pads', /^(?!.*heating).*\b(whisper|stayfree|sofy|pantyliner|sanit[ao]ry|pads?|pro ease|men(str|s)ual cup)\b|venus xxl/i],
  ['razor', 'Shaving', /\b(razor|gill?ette|shav|venus\b)/i],
  ['toothcare', 'Dental care', /tooth|brush|sensodyne|colgate|manjan|dant kanti|dadanti|hiora|gum care|floss|vithoba.*past/i],
  ['thermometer', 'Thermometer', /thermometer/i],
  ['syringe', 'Syringe', /syring|needle/i],
  ['support', 'Support', /\b(tynor|mad?e move|brace|splint|elbow support|collar|anklet|lumbo|elastomul)\b/i],
  ['gauze', 'Dressing', /gauze|gamjee|g dressing|medigrip|micropor|\bbuds\b|cotton/i],
  ['bandage', 'Dressing', /bandage|bandeg|band aid|plaster|flamiplast|relief patch/i],
  ['skincare', 'Skin care', /collagen mask|peel off/i],
  ['mask', 'Mask', /\b(n-?95|surgical|nebuli[sz]er)\b.*mask|mask n-?95|face mask/i],
  ['gloves', 'Gloves', /gloves/i],
  ['urinecare', 'Urine care', /catheter|urine? bag|uro ?bag/i],
  ['device', 'Device', /heating pad|nebuli[sz]er|vapori[sz]er|oximeter|respirometer|weigh|\bb\.?p\.? ?(monit|machine|app)|blood pressure monitor/i],
  ['injection', 'Injection', /\b(inj|ijn|injection|vial|amp|ampoule|i\.?v\.?)\b/i],
  ['inhaler', 'Inhaler', /inhaler|rotacap|respule|trans(cap|haler)/i],
  ['babycare', 'Baby', /soother|teether|pacifier|feeding bottle/i],
  ['home', 'Home', /air fresh?ner|room fresh?ner|odonil|all out|duracell|water bott|hot water bag|tide jar|toilet seat/i],
  ['drops', 'Drops', /\bdrops?\b/i],
  ['spray', 'Spray', /spray|\bdeo\b|deodorant|perfum/i],
  ['nutrition', 'Nutrition', /cerelac|lacto[gz]en|dexolac|nan pro|pediasure|caregrow|centrum recharge|macprot|nurture van|threptin|kaloree|glucon d|glucosmart|isabgol/i],
  ['honey', 'Jar', /\bhon(ey|iy)\b(?! (&|and))|chya[wv]an|chyanprakash/i],
  ['lozenge', 'Lozenges', /lozenge|strepsils|vicks goli/i],
  ['tea', 'Drink', /\btea\b(?! tree)|n[ae]scafe/i],
  ['snack', 'Food', /candy|kitkat|munch|\bbar\b|wafer|gummies|maaza/i],
  ['wash', 'Wash', /shampoo|shmp|soap|fa(ce|sh) ?wash|f\/w|hand ?wash|sanitizer|\bh&s\b|cleanser/i],
  ['skincare', 'Skin care', /face (pack|scrub)|neem scrub|facial kit|fair & lovely|glow and lovely|garnier|gulabari|wrinkle|nose strips/i],
  ['sachet', 'Sachet', /\bsach(et)?s?\b|granules|^eno (?!.*jar)|electral(?!.*ml)|frutolyte|lemon fizz|hot sip/i],
  ['powder', 'Powder', /powder|pwdr|\bpow\b|(churn|churan|cjurn)a?n?\b|talc|\beno\b|menthol regular|triphala \d+ ?g/i],
  ['tube', 'Cream', /\b(cream|crm|gel|emulgel|ultragel|skin gen|removal cr|oint(ment)?|lotion|ltn|jelly|balm|serum|vaporub|iodex|oral paste|glycerine)\b/i],
  ['liquid', 'Liquid', /\b(syp|syrup|susp(ension)?|liq(uid)?|sol|solution|oil|tonic|juice|shot|nanoshots|ns 100)\b|\d ?ml\b/i],
  ['capsule', 'Capsule', /cap(s|sules?)?\b|\bcp\./i],
  ['tablet', 'Tablet', /tab(s|lets?)?(\b|\d)|\bvati\b|\bhard?e\b|pellets|\d (atb|abt)\b|\b1 ?[x*] ?\d+|\d ?mc?g\b|\b(10|15|20|30) ?s\b|\b(xr|er|xl|sr|mf|nt) \d|\d (xr|er|sr)\b/i],
  // A medicine that names only a small weight in grams is a cream or ointment.
  ['tube', 'Cream', /\b([5-9]|[1-5]\d) ?gm?\b/i],
];

// The shop's tabs. SM-ERP has no product category yet, so they follow the kind of pack.
export const PRODUCT_TABS = [
  ['all', 'view-grid', null],
  ['tablets', 'pill', ['tablet', 'capsule', 'lozenge']],
  ['syrups', 'bottle-tonic-plus-outline', ['liquid', 'sachet']],
  ['creams', 'lotion-plus-outline', ['tube']],
  ['drops', 'eyedropper', ['drops', 'spray', 'inhaler']],
  ['care', 'toothbrush-paste', ['wash', 'toothcare', 'razor', 'powder', 'condom', 'skincare']],
  ['baby', 'human-baby-changing-table', ['diaper', 'pads', 'wipes', 'babycare']],
  ['firstaid', 'medical-bag', ['bandage', 'syringe', 'mask', 'gloves', 'thermometer', 'gauze', 'support', 'sugartest', 'device', 'urinecare', 'pregnancytest']],
  ['more', 'dots-horizontal-circle-outline', ['injection', 'nutrition', 'honey', 'tea', 'snack', 'home', 'other']],
].map(([key, icon, kinds]) => ({ key, icon, kinds }));

/** The tab a product is in (besides "all"). */
export function productTab(item) {
  if (item?.isDevice || String(item?.category || '').toLowerCase() === 'device') return 'firstaid';
  const { key } = productKind(item);
  return PRODUCT_TABS.find((tab) => tab.kinds?.includes(key))?.key || 'more';
}

export function productKind(item) {
  const text = [item?.name || item?.medicineName, item?.dosageForm].filter(Boolean).join(' ');
  const hit = KINDS.find(([, , pattern]) => pattern.test(text));
  if (hit) return { key: hit[0], label: hit[1] };
  return item?.isDevice ? { key: 'device', label: 'Device' } : { key: 'other', label: '' };
}
