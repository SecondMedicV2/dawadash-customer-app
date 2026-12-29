import { ITEMS, PROFILES, RATES_CHECKED_ON, TEST_NAMES } from './thyrocareRates.js';

export { RATES_CHECKED_ON };

// Everyday names for tests people look for; Thyrocare's own name stays searchable and shows in the details.
const EVERYDAY_NAMES = {
  f80: 'Complete Blood Count (CBC)',
  t2: 'Fasting Blood Sugar',
  t13: 'Random Blood Sugar',
  t24: 'Post-Meal Blood Sugar (PP)',
  f6: 'Thyroid Profile (T3, T4, TSH)',
  f4: 'Thyroid Profile (FT3, FT4, TSH)',
  t343: 'TSH (Thyroid Stimulating Hormone)',
  t61: 'Vitamin D (25-OH, Total)',
  f51: 'Kidney Function Test (KidPro)',
  f91: 'Liver Function Test (LFT)',
  p248: 'Vegetarian or Vegan Care Package',
};

// Full-body packages Thyrocare features on its home page and checkup page, everyday ones first.
const POPULAR_PACKAGES = ['p245', 'p274', 'p152', 'p221', 'p228', 'p223', 'p246', 'p261'];
const POPULAR_TESTS = ['f80', 'f6', 't34', 't2', 'f97', 'f91', 'f51', 't61', 't350', 'f88'];

const SMALL = new Set(['and', 'with', 'of', 'for', 'by', 'or', 'in', 'to', 'on', 'under']);
const MIXED = { IGG: 'IgG', IGM: 'IgM', IGA: 'IgA', IGE: 'IgE', HBSAG: 'HBsAg', HBEAG: 'HBeAg', DSDNA: 'dsDNA', PROBNP: 'proBNP' };
const CAPS = new Set(`ABG ACE ACL ACCP ACTH AHBC AIDS AMA AMH ANA ANCA APCA APL APO APTT ASMA ASO ATG AAT BOH BUN CA CBC CCP CD CEA CLIA CK CMV CPK CRP
COVID DHEA DHEAS DHT DNA DOA DSDNA ECG ELISA ESR FAIN FIB FMF FSH FT GGT GLP HAV HAVM HBA HBC HBEAG HBS HBSAG HBV HCG HCV HCVAB HDL HEV HGH HIV HLA HMPV
HOMA HPLC HS HSV IG IGA IGE IGG IGM II INR IPF KETO LDH LDL LFT LH LP LPA MB MCH MCHC MCV MMR MPO MPV NIL NK NS NT OH PAS PCO PCOD PCOS PCR PCT PCV PDW PH PLA PLCR PLGF
PP PR PRL PROBNP PSA PT PTH RBC RDW RF RH RNA ROMA RPR RT SD SGOT SGPT SHBG SLE SM STD TB TC TG TIBC TORCH TPAB TPO TSH TTG UA UIBC USTSH UTSH VDRL VLDL WBC XDR XL`.split(/\s+/));

/** Thyrocare lists most names in capitals; this makes them readable without touching abbreviations. */
export function readableName(raw) {
  const name = String(raw).replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').replace(/(\S)\(BY /g, '$1 (BY ').trim();
  let first = true;
  return name.replace(/[A-Za-z0-9'’]+/g, (word) => {
    const start = first;
    first = false;
    if (/[a-z]/.test(word)) return word;
    if (MIXED[word]) return MIXED[word];
    if (CAPS.has(word) || /\d/.test(word) || word.length === 1) return word;
    if (!start && SMALL.has(word.toLowerCase())) return word.toLowerCase();
    return word[0] + word.slice(1).toLowerCase();
  });
}

const rowByKey = new Map(ITEMS.map((row) => [row[0] + row[1], row]));
const nameOf = (key, raw) => EVERYDAY_NAMES[key] || readableName(raw);
const testRow = (id) => {
  const own = rowByKey.get(`t${id}`);
  return { name: nameOf(`t${id}`, own ? own[2] : TEST_NAMES[id]), price: own ? own[3] : null };
};

/** What a profile or package contains: groups of tests, each with Thyrocare's own rate, or null if not sold on its own. */
function groupsFor(profileIds, testIds) {
  const groups = profileIds.map((id) => {
    const own = rowByKey.get(`f${id}`);
    const [raw, ids] = PROFILES[id];
    return { name: nameOf(`f${id}`, own ? own[2] : raw), price: own ? own[3] : null, tests: ids.map(testRow) };
  });
  if (testIds.length) {
    groups.push({ name: groups.length ? 'Other tests' : 'Tests included', price: null, tests: testIds.map(testRow) });
  }
  return groups;
}

function toItem([kind, id, raw, price, mrp, hours, fasting, sample, count, profileIds, testIds]) {
  const key = kind + id;
  const groups = groupsFor(profileIds, testIds);
  const tests = groups.length ? [...new Set(groups.flatMap((g) => g.tests.map((t) => t.name)))] : [nameOf(key, raw)];
  const name = nameOf(key, raw);
  return {
    id: `tc-${key}`,
    kind: kind === 'p' ? 'package' : 'test',
    name,
    labName: raw,
    price,
    mrp,
    percentOff: mrp > price ? Math.round((1 - price / mrp) * 100) : 0,
    reportTime: hours >= 72 ? `${Math.ceil(hours / 24)} days` : `${hours} hours`,
    reportHours: hours,
    fasting: fasting === 1,
    sample: sample.replace('Ecg', 'ECG').replace('Mer', 'Medical check').split(',').join(' and ').replace('and Urine', 'and urine').replace('and Throat', 'and throat'),
    homeCollection: sample.split(',').every((s) => s === 'Blood' || s === 'Urine'),
    testCount: count || 1,
    groups,
    tests,
    nameText: `${name} ${raw}`.toLowerCase(),
    allText: `${name} ${raw} ${tests.join(' ')}`.toLowerCase(),
  };
}

const all = ITEMS.map(toItem);
const byId = new Map(all.map((item) => [item.id, item]));
const popularFirst = (items, keys) => {
  const top = keys.map((key) => byId.get(`tc-${key}`));
  return [...top, ...items.filter((item) => !top.includes(item))];
};

export const POPULAR_CHECKUPS = POPULAR_PACKAGES.map((key) => byId.get(`tc-${key}`));
export const CHECKUP_PACKAGES = popularFirst(all.filter((item) => item.kind === 'package'), POPULAR_PACKAGES);
export const LAB_TESTS = popularFirst(all.filter((item) => item.kind === 'test'), POPULAR_TESTS);

/** Every word must match. Items whose own name matches come before those that only contain the test. */
export function searchLabItems(items, query) {
  const words = String(query || '').toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);
  if (!words.length) return items;
  const inName = [];
  const inside = [];
  for (const item of items) {
    if (words.every((w) => item.nameText.includes(w))) inName.push(item);
    else if (words.every((w) => item.allText.includes(w))) inside.push(item);
  }
  return [...inName, ...inside];
}
