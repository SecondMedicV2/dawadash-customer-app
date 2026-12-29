// The drawings for products without a photo and for lab tests: one for each kind of pack and each kind of test.
// They show WHAT a thing is, never a brand, so nobody takes one for a photo of the pack. Each is a 64 x 64 SVG kept in
// the code: no download, sharp at every size. productKind.mjs and labKind.mjs choose the key.
const T = '#0f766e'; // teal, the main shape
const M = '#5eead4'; // light teal
const W = '#ffffff';
const G = '#cbd5e1'; // grey
const D = '#475569'; // dark grey
const R = '#ef4444';
const P = '#fda4af'; // pink
const Y = '#fbbf24';
const O = '#fb923c';
const B = '#60a5fa';
const V = '#a78bfa';
const I = '#dbe4ee'; // for white things that would vanish on the pale tile
const K = '#f3d9b1'; // bone

const rect = (x, y, w, h, fill, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const oval = (x, y, rx, ry, fill, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const line = (d, color, width = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const turn = (angle, inside) => `<g transform="rotate(${angle} 32 32)">${inside}</g>`;
const plus = (x, y, size, fill) => rect(x - size / 6, y - size / 2, size / 3, size, fill, 1) + rect(x - size / 2, y - size / 6, size, size / 3, fill, 1);
const drop = (x, y, h, fill) => path(`M${x} ${y}C${x + h * 0.2} ${y + h * 0.3} ${x + h * 0.36} ${y + h * 0.46} ${x + h * 0.36} ${y + h * 0.65}a${h * 0.36} ${h * 0.35} 0 0 1-${h * 0.72} 0C${x - h * 0.36} ${y + h * 0.46} ${x - h * 0.2} ${y + h * 0.3} ${x} ${y}z`, fill);
const grid = (draw) => [18, 32, 46].flatMap((y) => [23, 41].map((x) => draw(x, y))).join('');
const cup = (inside) => rect(16, 10, 32, 8, T, 3) + path('M18 20h28l-3 34a3 3 0 0 1-3 3H24a3 3 0 0 1-3-3z', W) + path('M19.200 32h25.600l-1.900 21a3 3 0 0 1-3 2.700H24.100a3 3 0 0 1-3-2.700z', Y) + inside;
const HEART = 'M32 55C14 42 8 33 8 23a12.500 12.500 0 0 1 24-5 12.500 12.500 0 0 1 24 5c0 10-6 19-24 32z';
const PERSON = dot(32, 13, 7, T) + path('M20 25h24a4 4 0 0 1 4 4v14h-6V32h-2v26h-6V44h-4v14h-6V32h-2v11h-6V29a4 4 0 0 1 4-4z', T);

const DRAWINGS = {
  // Products
  tablet: rect(10, 6, 44, 52, G, 5) + grid((x, y) => dot(x, y, 6, W) + rect(x - 4, y - 0.7, 8, 1.4, G)),
  capsule: rect(10, 6, 44, 52, G, 5) + grid((x, y) => rect(x - 7, y - 4, 14, 8, Y, 4) + path(`M${x} ${y - 4}h-3a4 4 0 0 0 0 8h3z`, R)),
  liquid: rect(24, 5, 16, 9, T, 2) + rect(27, 13, 10, 6, '#92400e') + rect(17, 18, 30, 41, '#b45309', 6) + rect(17, 29, 30, 20, W) + plus(32, 39, 12, T),
  tube: rect(24, 50, 16, 9, T, 2) + path('M14 8h36l-6 42H20z', W) + rect(13, 5, 38, 6, G, 1) + path('M16.300 24h31.400l-2 14H18.300z', M) + plus(32, 31, 10, T),
  drops: path('M28 4h8a3 3 0 0 1 3 3v9H25V7a3 3 0 0 1 3-3z', O) + rect(21, 16, 22, 7, D, 2) + rect(17, 23, 30, 36, B, 6) + rect(17, 33, 30, 16, W) + drop(32, 34, 14, B),
  injection: rect(20, 6, 24, 9, B, 2) + rect(24, 15, 16, 6, G) + rect(16, 21, 32, 38, W, 5) + path('M16 36h32v18a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5z', M) + rect(16, 30, 32, 14, T) + plus(32, 37, 9, W),
  syringe: turn(45, rect(24, 14, 16, 30, W, 2) + rect(24, 28, 16, 16, M) + rect(30, 2, 4, 26, D) + rect(24, 0, 16, 4, D, 1) + rect(20, 13, 24, 4, D, 1) + rect(29, 44, 6, 5, T) + rect(31, 49, 2, 14, D)),
  inhaler: path('M20 24h22v24h14v12H26a6 6 0 0 1-6-6z', T) + rect(23, 6, 16, 20, G, 4) + rect(50, 48, 7, 12, M, 1),
  spray: path('M28 5h13v8H28z', D) + line('M20 6l-6-2M20 9h-7M20 12l-6 2', B, 2) + rect(26, 13, 12, 8, G) + path('M24 21h16a8 8 0 0 1 8 8v26a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V29a8 8 0 0 1 8-8z', T) + rect(16, 34, 32, 14, W) + drop(32, 34.5, 12, B),
  sachet: path('M13 8h38v48H13z', O) + rect(13, 6, 38, 6, D, 1) + rect(13, 52, 38, 6, D, 1) + dot(32, 32, 12, W) + plus(32, 32, 13, O),
  powder: rect(18, 6, 28, 12, T, 4) + dot(26, 10, 1.4, W) + dot(32, 10, 1.4, W) + dot(38, 10, 1.4, W) + rect(15, 18, 34, 41, W, 5) + rect(15, 28, 34, 20, M) + plus(32, 38, 12, T),
  bandage: turn(-45, rect(3, 21, 58, 22, '#fdba74', 11) + rect(21, 21, 22, 22, '#ffedd5') + [27, 37].flatMap((x) => [27, 37].map((y) => dot(x, y, 1.8, O))).join('')),
  gauze: oval(32, 32, 24, 24, I) + line('M32 32a4 4 0 0 1 4 4 8 8 0 0 1-12-6 12 12 0 0 1 20-6 16 16 0 0 1-4 22 18 18 0 0 1-24-8', '#94a3b8', 3) + rect(40, 48, 20, 10, I, 1) + line('M44 51v4M49 51v4M54 51v4', '#94a3b8', 1.5),
  mask: line('M14 26C2 24 4 42 16 42M50 26c12-2 10 16-2 16', D, 2) + path('M13 22c12 0 13-5 19-5s7 5 19 5v14c0 9-10 14-19 14s-19-5-19-14z', B) + line('M19 29h26M19 35h26M21 41h22', W, 2),
  gloves: path('M20 58V38l-8-9a4 4 0 0 1 6-5l5 5V11a3.500 3.500 0 0 1 7 0v-3a3.500 3.500 0 0 1 7 0v4a3.500 3.500 0 0 1 7 0v5a3 3 0 0 1 6 0v22l-4 9v10z', B) + rect(18, 52, 30, 7, T, 2),
  thermometer: turn(45, rect(25, 2, 14, 44, I, 7) + rect(28, 10, 8, 14, T, 1) + rect(29, 44, 6, 15, D, 3) + dot(32, 33, 3, T)),
  toothcare: turn(-35, rect(4, 36, 56, 7, T, 3.5) + rect(6, 26, 17, 10, I, 1) + line('M10 28v7M14.500 28v7M19 28v7', B, 1.6)) + path('M36 34c4-3 6-1 8 0 3-1 9-3 10 4 1 5-2 7-3 12-1 6-2 8-4 8-3 0-1-8-4-8s-1 8-4 8c-2 0-3-3-4-8s-3-7-3-10c0-3 2-5 4-6z', I),
  razor: turn(30, rect(12, 8, 40, 14, T, 4) + rect(16, 12, 32, 2, W) + rect(16, 16, 32, 2, W) + rect(28, 22, 8, 38, D, 4) + line('M30 38h4M30 43h4M30 48h4', G, 1.6)),
  wash: rect(29, 5, 6, 12, D) + path('M29 5H17v5h12z', D) + rect(25, 15, 14, 7, T, 1) + rect(16, 22, 32, 37, M, 7) + rect(16, 33, 32, 16, W) + dot(28, 42, 4, B) + dot(36, 39, 3, B) + dot(37, 45, 2, B),
  skincare: rect(13, 18, 38, 12, T, 3) + rect(10, 28, 44, 28, P, 7) + oval(32, 42, 13, 8, W) + drop(32, 34, 14, P),
  condom: rect(9, 13, 38, 38, V, 3, 'transform="rotate(-8 28 32)"') + dot(28, 32, 12, W) + `<circle cx="28" cy="32" r="8" fill="none" stroke="${V}" stroke-width="2.500"/>` + line('M51 12v40', G, 3),
  diaper: path('M7 14h50v14c-12 1-17 9-17 22H24C24 37 19 29 7 28z', W) + rect(7, 12, 50, 7, M) + rect(7, 19, 9, 6, B, 1) + rect(48, 19, 9, 6, B, 1) + dot(32, 31, 4, P),
  pads: path('M32 4c8 0 11 6 11 13 0 4 8 6 8 13s-8 9-8 14c0 9-3 16-11 16s-11-7-11-16c0-5-8-7-8-14s8-9 8-13c0-7 3-13 11-13z', P) + rect(26, 12, 12, 40, W, 6),
  wipes: rect(6, 22, 52, 32, B, 7) + rect(18, 28, 28, 16, W, 5) + path('M24 36c0-12 4-12 6-24 6 6 12 2 12 10 0 6-3 8-3 14z', W) + line('M24 36h15', G, 2),
  babycare: path('M26 4h12v8H26z', O) + rect(20, 12, 24, 8, T, 2) + rect(17, 20, 30, 39, W, 7) + path('M17 36h30v16a7 7 0 0 1-7 7H24a7 7 0 0 1-7-7z', '#fef3c7') + line('M17 29h7M17 36h7M17 43h7', T, 2),
  nutrition: oval(32, 12, 22, 6, G) + rect(10, 12, 44, 44, T) + oval(32, 56, 22, 5, T) + rect(10, 22, 44, 24, W) + line('M23 26v16M20 26v5a3 3 0 0 0 6 0v-5', O, 2) + oval(39, 30, 4, 5, O) + line('M39 33v9', O, 2),
  honey: rect(18, 7, 28, 8, T, 2) + path('M17 15h30c6 4 7 9 7 14v22a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7V29c0-5 1-10 7-14z', Y) + rect(10, 28, 44, 19, W) + path('M32 30l7 4v7l-7 4-7-4v-7z', O),
  snack: path('M12 10l3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3 1-1v42l-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3z', O) + rect(12, 22, 40, 20, W) + path('M32 39c-8-5-9-8-9-10a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 2-1 5-9 10z', R),
  tea: path('M10 24h36v18a13 13 0 0 1-13 13H23a13 13 0 0 1-13-13z', T) + line('M46 29h5a6 6 0 0 1 0 13h-5', T, 4) + line('M20 18c-3-4 3-6 0-10M29 18c-3-4 3-6 0-10M38 18c-3-4 3-6 0-10', G, 2.5),
  lozenge: path('M4 20l14 8v8L4 44zM60 20l-14 8v8l14 8z', P) + dot(32, 32, 16, R) + line('M23 32c3-6 6-6 9 0s6 6 9 0', W, 3),
  sugartest: rect(8, 6, 34, 50, T, 9) + rect(13, 13, 24, 17, W, 2) + line('M18 25l5-6 4 4 5-6', R, 2) + dot(25, 41, 6, M) + rect(20, 56, 10, 5, G) + drop(52, 24, 20, R),
  device: rect(6, 10, 52, 40, T, 7) + rect(12, 16, 28, 28, W, 2) + line('M14 31h6l3-8 5 15 3-7h7', R, 2.4) + dot(49, 23, 4, M) + dot(49, 37, 4, W) + rect(16, 50, 32, 5, D, 2),
  support: path('M22 4h20v18c0 5-3 7-3 12s5 10 5 26H20c0-16 5-21 5-26s-3-7-3-12z', '#fed7aa') + path('M22 18h20l-2.500 10c-1 4 0 9 2 14H22.500c2-5 3-10 2-14z', T) + line('M23 23h18M24 37h16', M, 3),
  urinecare: line('M32 4v10', D, 4) + path('M14 14h36v36a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8z', W) + path('M14 34h36v16a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8z', Y) + line('M18 22h6M18 29h6M18 36h6M18 43h6', D, 1.8),
  pregnancytest: turn(-35, rect(3, 22, 58, 20, I, 8) + rect(3, 22, 16, 20, P, 8) + rect(26, 27, 18, 10, W, 3) + line('M32 28.500v7M38 28.500v7', R, 2.4)),
  home: path('M32 6L4 30h8v26h40V30h8z', T) + path('M32 27c4 5 8 8 8 13a8 8 0 0 1-16 0c0-5 4-8 8-13z', W),
  other: path('M8 20l24-10 24 10v28L32 58 8 48z', T) + path('M8 20l24-10 24 10-24 10z', M) + path('M32 30l24-10v28L32 58z', '#115e59') + plus(20, 38, 12, W),

  // Lab tests
  bloodtube: turn(20, rect(20, 4, 24, 10, V, 3) + path('M23 14h18v36a9 9 0 0 1-18 0z', W) + path('M23 28h18v22a9 9 0 0 1-18 0z', R) + rect(23, 20, 18, 5, G)),
  bloodcells: drop(32, 3, 57, R) + oval(27, 37, 8, 6, P) + oval(27, 37, 3.5, 2.2, R) + oval(39, 46, 6, 4.5, P) + oval(39, 46, 2.5, 1.6, R),
  urine: cup(rect(25, 38, 14, 11, W, 1) + line('M28 42h8M28 45.500h5', D, 1.4)),
  drugs: cup(rect(24, 39, 16, 8, W, 4) + path('M32 39h4a4 4 0 0 1 0 8h-4z', R)),
  sugar: drop(24, 6, 46, R) + rect(34, 34, 13, 13, W, 2, `stroke="${G}" stroke-width="1.500"`) + rect(46, 44, 13, 13, W, 2, `stroke="${G}" stroke-width="1.500"`) + rect(31, 46, 13, 13, W, 2, `stroke="${G}" stroke-width="1.500"`),
  heart: path(HEART, R) + line('M12 31h11l4-9 7 18 4-9h14', W, 3),
  lipid: rect(6, 14, 52, 36, R, 6) + path('M6 24c10 0 12 6 22 6s14-6 30-6v16c-14 0-18-4-28-4S16 42 6 42z', '#fecaca') + oval(23, 22, 8, 5, Y) + oval(42, 43, 9, 5, Y) + dot(33, 33, 2.5, R) + dot(46, 32, 2.5, R) + dot(15, 33, 2.5, R),
  thyroid: rect(26, 4, 12, 56, G, 5) + line('M26 14h12M26 21h12M26 50h12', W, 2) + path('M32 36c-3 0-4 14-12 14C10 50 8 38 11 26c1-6 7-7 10-2 3 6 6 8 11 8s8-2 11-8c3-5 9-4 10 2 3 12 1 24-9 24-8 0-9-14-12-14z', V),
  liver: path('M5 30C5 16 18 12 30 13s22 1 28 6c3 3-1 9-8 13-8 4-12 5-17 11-5 7-13 12-20 9S5 42 5 30z', '#b45309') + line('M33 14c-2 8 1 14 0 27', '#fcd34d', 2) + oval(31, 45, 4, 6, '#65a30d'),
  kidney: path('M24 10C12 8 5 20 6 33s7 22 15 21 9-9 6-14-3-9 0-14 5-15-3-16z', '#be123c') + path('M40 10c12-2 19 10 18 23s-7 22-15 21-9-9-6-14 3-9 0-14-5-15 3-16z', '#be123c') + line('M25 33c5 2 5 12 5 25M39 33c-5 2-5 12-5 25', Y, 2.5),
  vitamin: dot(23, 23, 12, Y) + line('M23 4v3M23 39v3M4 23h3M39 23h3M9.600 9.600l2 2M36.400 9.600l-2 2M9.600 36.400l2-2', Y, 3) + turn(-45, rect(17, 43, 34, 15, W, 7.5) + path('M34 43h9.500a7.500 7.500 0 0 1 0 15H34z', O)),
  minerals: path('M32 5l11 6.500v13L32 31l-11-6.500v-13z', T) + path('M19 31l11 6.500v13L19 57 8 50.500v-13z', B) + path('M45 31l11 6.500v13L45 57l-11-6.500v-13z', Y),
  bone: turn(45, rect(25, 14, 14, 36, K) + [[25, 12], [39, 12], [25, 52], [39, 52]].map(([x, y]) => dot(x, y, 8.5, K)).join('') + line('M32 22v20', '#c8a368', 2)),
  joint: path('M22 3h20v18a10 10 0 0 1-20 0z', K) + path('M22 61h20V44a10 10 0 0 0-20 0z', K) + oval(32, 32, 14, 5, R) + line('M10 24l-5-4M9 32H3M10 40l-5 4M54 24l5-4M55 32h6M54 40l5 4', R, 3),
  hormone: line('M20 20L40 14M20 20l8 20M40 14l10 18M28 40l22-8M28 40l-12 12', D, 3) + dot(20, 20, 8, V) + dot(40, 14, 6, P) + dot(50, 32, 7, B) + dot(28, 40, 8, O) + dot(16, 52, 5, M),
  women: `<circle cx="32" cy="22" r="15" fill="#fff1f2" stroke="#db2777" stroke-width="6"/>` + line('M32 37v22M23 49h18', '#db2777', 6),
  men: `<circle cx="25" cy="39" r="16" fill="#eff6ff" stroke="#2563eb" stroke-width="6"/>` + line('M37 27L55 9M42 8h14v14', '#2563eb', 6),
  pregnancy: dot(29, 11, 7, '#db2777') + path('M22 20h13c4 4 4 7 4 9 8 2 10 8 9 13-1 4-5 6-9 6v13H22z', '#db2777') + path('M36 43c-5-3-6-5-6-7a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 2-1 4-6 7z', W),
  allergy: line('M32 34v26M32 50c-8 0-10-4-11-8M32 54c7 0 9-4 10-8', '#16a34a', 3) + [0, 72, 144, 216, 288].map((a) => `<ellipse cx="32" cy="13" rx="6.500" ry="9" fill="${P}" transform="rotate(${a} 32 24)"/>`).join('') + dot(32, 24, 6, Y) + dot(9, 14, 2, Y) + dot(54, 12, 2.4, Y) + dot(57, 26, 1.8, Y) + dot(8, 30, 1.8, Y),
  food: path('M32 20c6-5 22-5 22 13 0 14-9 25-15 25-3 0-4-2-7-2s-4 2-7 2c-6 0-15-11-15-25 0-18 16-18 22-13z', R) + line('M32 20c0-6 1-9 4-13', '#92400e', 3) + path('M36 13c2-7 9-9 15-8-1 7-8 11-15 8z', '#16a34a') + line('M17 30c0-4 2-6 5-7', P, 3),
  virus: line('M32 5v54M5 32h54M13 13l38 38M51 13L13 51', '#16a34a', 3) + [[32, 5], [32, 59], [5, 32], [59, 32], [13, 13], [51, 51], [51, 13], [13, 51]].map(([x, y]) => dot(x, y, 3.6, '#16a34a')).join('') + dot(32, 32, 17, '#22c55e') + dot(26, 27, 4, '#bbf7d0') + dot(38, 30, 3, '#bbf7d0') + dot(30, 40, 3.4, '#bbf7d0'),
  bacteria: turn(-30, rect(8, 20, 48, 24, '#22c55e', 12) + line('M16 20l-3-8M28 20v-9M40 20l2-9M16 44l-3 8M28 44v9M40 44l2 9M56 32c4-4 5 4 8 0', '#16a34a', 2.6) + dot(22, 30, 3, '#bbf7d0') + dot(34, 35, 4, '#bbf7d0') + dot(45, 29, 2.5, '#bbf7d0')),
  fever: rect(12, 4, 16, 42, I, 8) + dot(20, 48, 12, I) + dot(20, 48, 8, R) + rect(17.5, 18, 5, 30, R, 2.5) + path('M46 20c8 8 12 14 12 22a11 11 0 0 1-22 0c0-6 3-8 5-13 2 3 3 4 4 5 2-5 2-9 1-14z', O) + path('M47 37c4 4 5 6 5 9a5 5 0 0 1-10 0c0-3 3-5 5-9z', Y),
  mosquito: oval(20, 22, 15, 6, B, 'opacity=".7" transform="rotate(35 20 22)"') + oval(44, 22, 15, 6, B, 'opacity=".7" transform="rotate(-35 44 22)"') + line('M29 32L12 38 8 52M35 32l17 6 4 14M29 38L18 48l-2 12M35 38l11 10 2 12', D, 2) + oval(32, 42, 5, 15, D) + line('M28 40h8M28 46h8', R, 2) + dot(32, 25, 5, D) + line('M32 20V7', D, 2),
  immunity: path('M32 4l23 8v18c0 15-10 25-23 30C19 55 9 45 9 30V12z', T) + path('M32 10l17 6v14c0 11-7 19-17 23z', M) + plus(32, 31, 20, W),
  cancer: line('M22 58c4-14 20-30 20-42a10 10 0 0 0-20 0c0 12 16 28 20 42', '#db2777', 8),
  lungs: line('M32 5v20M32 25l-8 6M32 25l8 6', D, 4) + path('M24 18c-10 3-18 18-18 32 0 8 5 9 10 7l8-4c3-2 4-4 4-8V22c0-3-1-5-4-4z', P) + path('M40 18c10 3 18 18 18 32 0 8-5 9-10 7l-8-4c-3-2-4-4-4-8V22c0-3 1-5 4-4z', P),
  stomach: line('M28 4v14', '#e11d48', 8) + path('M24 16h8c2 5 6 6 10 4 9-4 16 4 15 15-1 13-11 22-23 22-10 0-13-5-18-5-4 0-4 5-4 7H6c-1-10 3-15 10-15 5 0 10-4 9-13z', '#fb7185') + line('M46 28c4 6 0 16-9 19', '#fecdd3', 3),
  brain: path('M30 9c-7-4-14 0-14 6-7 1-10 9-6 14-5 5-2 14 5 15 1 8 10 11 15 6z', P) + path('M34 9c7-4 14 0 14 6 7 1 10 9 6 14 5 5 2 14-5 15-1 8-10 11-15 6z', P) + line('M23 20c4 0 4 5 1 7M17 34c4-3 8 0 8 4M41 20c-4 0-4 5-1 7M47 34c-4-3-8 0-8 4', '#e11d48', 2.2),
  muscle: line('M12 32h40', D, 5) + rect(12, 17, 9, 30, T, 3) + rect(43, 17, 9, 30, T, 3) + rect(4, 23, 8, 18, M, 3) + rect(52, 23, 8, 18, M, 3),
  genes: line('M20 4c0 18 24 20 24 28S20 42 20 60', T, 5) + line('M44 4c0 18-24 20-24 28s24 10 24 28', V, 5) + line('M23 11h18M27 18h10M27 46h10M23 53h18', G, 3),
  alcohol: path('M12 8h40c0 18-6 28-20 28S12 26 12 8z', W) + path('M13.500 18h37C48 29 42 33 32 33S16 29 13.500 18z', '#be123c') + line('M32 36v20M20 57h24', D, 4),
  smoking: rect(4, 40, 42, 10, I, 2) + rect(4, 40, 14, 10, O, 2) + rect(46, 40, 7, 10, R, 1) + line('M50 34c0-8-8-6-8-14s8-6 8-14M58 34c0-8-6-8-6-14', '#94a3b8', 3),
  skin: oval(12, 33, 4, 6, '#fdba74') + oval(52, 33, 4, 6, '#fdba74') + oval(32, 33, 19, 24, '#fed7aa') + path('M12 28C10 12 20 5 33 5s22 8 19 23c-4-3-6-6-7-10-8 4-20 3-28 0-1 4-2 7-5 10z', '#92400e') + dot(25, 34, 2, D) + dot(39, 34, 2, D) + line('M26 44c3 3 9 3 12 0', R, 2.4) + dot(20, 41, 3, P) + dot(44, 41, 3, P),
  weight: rect(6, 8, 52, 50, T, 10) + path('M16 28a16 14 0 0 1 32 0z', W) + line('M32 27l6-9', R, 3) + rect(16, 36, 32, 4, M, 2) + rect(16, 44, 32, 4, M, 2),
  surgery: rect(10, 9, 44, 50, T, 5) + rect(15, 15, 34, 39, W, 2) + rect(23, 4, 18, 10, D, 3) + plus(32, 27, 14, R) + line('M21 41h22M21 47h14', G, 3),
  lungsair: path('M16 46a11 11 0 0 1 0-22 16 16 0 0 1 30-3 13 13 0 0 1 2 25z', G) + line('M14 54h22M42 54h8M22 60h20', D, 3) + dot(24, 34, 2, D) + dot(34, 38, 2, D) + dot(41, 31, 2, D),
  checkup: PERSON + dot(47, 47, 13, W) + dot(47, 47, 11, '#16a34a') + line('M41.500 47l4 4 7-8', W, 3),
};
DRAWINGS.checkupvitamin = PERSON + dot(47, 46, 14, W) + dot(47, 46, 7, Y) + line('M47 35v1M47 56v1M36 46h1M57 46h1M39.500 38.500l.7.7M54 53l.7.7M54.700 38.500l-.7.7M40.200 53l-.7.7', Y, 2.6);
DRAWINGS.ecg = rect(5, 10, 54, 40, W, 5) + rect(5, 10, 54, 8, T, 3) + line('M9 36h11l4-9 6 17 5-12 3 4h17', R, 2.8) + rect(22, 52, 20, 5, D, 2);

export const drawingKeys = Object.keys(DRAWINGS);
const ready = new Map();

/** The picture as an image address, or the plain medicine box when the key is unknown. */
export function drawingUri(key) {
  const name = DRAWINGS[key] ? key : 'other';
  if (!ready.has(name)) {
    ready.set(name, `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${DRAWINGS[name]}</svg>`)}`);
  }
  return ready.get(name);
}
