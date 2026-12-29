// Which drawing (drawings.mjs) a lab test or package gets: the organ or subject it checks, read from its name.
// The first match wins, so narrow words come before broad ones. No match: a blood tube for a test, a checkup for a package.
const KINDS = [
  ['ecg', /electrocardiogram|\becg\b/i],
  ['cancer', /cancer|\bca[- ]?(125|15\.3|19\.9|72\.4)|carcino embryonic|chromogranin/i],
  ['drugs', /drug panel \d|\bdoa\b|cocaine|ketamine|methadone|methamphetamine|amphetamine|morphine|methaqualone|opiates|phencyclidine|propoxyphene|tetrahydrocannabinol|barbiturates|benzodiazepines/i],
  ['smoking', /smok|cotinine|nicotine/i],
  ['alcohol', /alcohol|ethanol/i],
  ['pregnancy', /pregnan|antenatal|postpartum|delivery|preeclampsia|obstetric|beta hcg|(double|triple|quadruple) marker|placental|estriol|fms-like|torch/i],
  ['food', /allergy.*(food|nut|veg|egg|milk|fish|chicken|millet|gluten)|food intolerance|celiac|gliadin|transglutaminase|vegetarian|paleo|diet|nutrition|nutra/i],
  ['allergy', /allerg|immunoglobulin e|total ige/i],
  ['lungsair', /pollution/i],
  ['mosquito', /malaria|dengue|chikungunya|filaria/i],
  ['lungs', /\btb\b|genexpert|quantiferon|adenosine deaminase|respiratory|influenza|h3n2|hmpv|covid|antitrypsin/i],
  ['fever', /fever|widal|typhoid|leptospira|heat shield/i],
  ['stomach', /helicobacter|gastrin|gastro|parietal|amylase|lipase/i],
  ['virus', /hepatitis (a|b|c|e)\b|hepatitis panel|hiv|herpes|cytomegalo|epstein|measles|mumps|rubella|varicella|viral|\bmmr\b|h3t|triple h/i],
  ['bacteria', /culture|std|syphilis|treponema|chlamydia|gonorrh|toxo|echinococcus|streptolysin|procalcitonin|infection checkup/i],
  ['sugar', /sugar|hba1c|glucose tolerance|insulin(?! like)|diabet|c-peptide|fructosamine|anhydroglucitol|ketone|glp 1/i],
  ['heart', /heart|cardiac|troponin|homocysteine|lp-pla2|cpk mb|creatine phosphokinase muscle|probnp|digoxin|hypertension|renin|angiotensin|hydroxybutyrate/i],
  ['lipid', /\blipid|cholesterol|triglyceride|lipoprotein|apolipo/i],
  ['bone', /\bbone\b|parathyroid|ionic calcium|phosphorous/i],
  ['thyroid', /thyroid|\btsh\b|\bft?[34]\b|thyro(xine|globulin| genemap)|triiodothyronine|calcitonin|ustsh-lh/i],
  ['liver', /liver|fibrosis|bilirubin|sgot|sgpt|aminotransferase|transaminase|glutamyl|alkaline phosphatase|albumin - serum|globulin ratio|serum globulin|cholinesterase|mitochondrial|smooth muscle|ceruloplasmin/i],
  ['kidney', /kidney|creatinine|urea|cystatin|microalbumin|uric acid/i],
  ['urine', /urine|urinary/i],
  ['joint', /arthritis|rheumatoid|\bccp\b|hla b27/i],
  ['vitamin', /^(?!.*(aarogyam|checkup|check with|package with)).*(vitamin|folate|folic)/i],
  ['skin', /skin|hairfall/i],
  ['weight', /obesity|weight management/i],
  ['muscle', /sports|creatine phosphokinase|myoglobin|aldolase|lactate|pyruvate|acetylcholine/i],
  ['brain', /healthy mind|carbamazepine|phenytoin|valproic|lithium/i],
  ['surgery', /pre-operative/i],
  ['women', /female|wom[ae]n|stree|pcod|pcos|menopause|mullerian|\bamh\b|estradiol|progesterone|prolactin|luteinising|follicle|^(?!.*\bmale\b).*infertility/i],
  ['men', /\bmale\b|\bmens?\b|purush|testosterone|prostate|\bpsa\b|androgen/i],
  ['hormone', /hormone|androstenedione|cortisol|adreno|dhea|aldosterone|steroid|insulin like|fertility|marital|sexual/i],
  ['genes', /genome|electrophoresis|thalassemia|amino acid/i],
  ['bloodcells', /blood count|hemoglobin|platelet|reticulocyte|iron|ferritin|transferrin|anemia|sickle|coombs|haptoglobin|erythro|coagulation|glucose-6/i],
  ['immunity', /immun|autoimmune|complement|antinuclear|\bana\b|anca|dsdna|smith|\bsle\b|phospholipid|cardiolipin|glycoprotein|microglobulin|c-reactive|interleukin|light chain|t-cell|nk cell|microsomes|tacrolimus|methotrexate/i],
  ['minerals', /electrolyte|elements|magnesium|sodium|potassium|chloride|bicarbonate|zinc|copper|barium|beryllium|bismuth|chromium|manganese|molybdenum|\blead\b|antimony|selenium|\btin\b/i],
];

/** The drawing key for a test, a package or a group inside a package. */
export function labKind({ name, kind }) {
  const hit = KINDS.find(([, pattern]) => pattern.test(String(name || '')));
  if (hit) return hit[0];
  if (kind !== 'package') return 'bloodtube';
  return /vitamin/i.test(name) ? 'checkupvitamin' : 'checkup';
}
