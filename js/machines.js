// Detailed side-view drawings of the haul trucks and loading units (original artwork, not OEM imagery).
// All drawings share ONE scale: 8 drawing units = 1 m, origin on the ground at the machine's centre, facing right
// (user 2026-12-03: realistic detail, and sizes true to the real machines so a mixed fleet shows which truck is bigger).
// Each class is drawn at the true proportions of a reference model and scaled to the model's real length / weight.

export const U_PER_M = 8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const f = n => (+n).toFixed(1);
const brandOf = m => ({ CAT: 'cat', 'John Deere': 'jd', Komatsu: 'kom', 'P&H': 'kom', Volvo: 'volvo', Hitachi: 'hit', Liebherr: 'lieb' }[m.brand] || 'other');
const fill = m => `var(--b-${brandOf(m)})`;
const isADT = m => m.cls === 'adt';

// polygon of a beam from p to q, width w1 at p and w2 at q
function beam(p, q, w1, w2 = w1) {
  const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const pts = [[p[0] + nx * w1 / 2, p[1] + ny * w1 / 2], [q[0] + nx * w2 / 2, q[1] + ny * w2 / 2], [q[0] - nx * w2 / 2, q[1] - ny * w2 / 2], [p[0] - nx * w1 / 2, p[1] - ny * w1 / 2]];
  return 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' L') + ' Z';
}
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
// hydraulic cylinder: barrel from a, chrome rod to b
function cyl(a, b, w = 3.2) {
  const m = lerp(a, b, 0.58);
  return `<path d="M${f(a[0])},${f(a[1])} L${f(m[0])},${f(m[1])}" class="cyl" style="stroke-width:${w}"/><path d="M${f(m[0])},${f(m[1])} L${f(b[0])},${f(b[1])}" class="rod" style="stroke-width:${(w * 0.5).toFixed(2)}"/>` +
    `<circle cx="${f(a[0])}" cy="${f(a[1])}" r="${(w * 0.45).toFixed(2)}" class="pin"/><circle cx="${f(b[0])}" cy="${f(b[1])}" r="${(w * 0.45).toFixed(2)}" class="pin"/>`;
}
const pin = (p, r = 1.6) => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" class="pin"/>`;

// tyre with tread blocks, sidewall, rim, bolt circle and hub; dual = a second tyre showing behind
function tyre(x, y, r, opts = {}) {
  const rimR = r * (opts.rim || 0.52), bolts = [];
  for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; bolts.push(`<circle cx="${f(x + Math.cos(a) * rimR * 0.62)}" cy="${f(y + Math.sin(a) * rimR * 0.62)}" r="${(r * 0.035).toFixed(2)}" class="bolt"/>`); }
  const tread = (2 * Math.PI * (r - 0.9)) / 28;
  return `<g class="tyre">${opts.dual ? `<circle cx="${f(x - r * 0.16)}" cy="${f(y)}" r="${f(r)}" class="tw tw-back"/>` : ''}
    <circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" class="tw"/>
    <circle cx="${f(x)}" cy="${f(y)}" r="${f(r - 0.9)}" class="tread" style="stroke-width:${(r * 0.16).toFixed(2)};stroke-dasharray:${(tread * 0.55).toFixed(2)} ${(tread * 0.45).toFixed(2)}"/>
    <circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.74)}" class="sidewall"/>
    <circle cx="${f(x)}" cy="${f(y)}" r="${f(rimR)}" class="rim"/>
    <circle cx="${f(x)}" cy="${f(y)}" r="${f(rimR * 0.78)}" class="rim-in"/>${bolts.join('')}
    <circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.17)}" class="hub"/></g>`;
}

// ------------------------------------------------------------------ trucks
// rigid reference = CAT 777E (10.3 m long, 5.2 m high, wheelbase 4.6 m, 27.00R49 tyres ⌀ 2.7 m)
// ADT reference  = John Deere 460 P-Tier (10.6 m long, 3.9 m high, 875/65R29 tyres ⌀ 1.75 m)
const REF_LEN = { rigid: 10.3, adt: 10.64 };
const REF_GMW = { rigid: 163360, adt: 73520 };
export function truckScale(m) {
  const k = isADT(m) ? 'adt' : 'rigid';
  const s = m.lengthM ? m.lengthM / REF_LEN[k] : Math.cbrt((m.gmwKg || REF_GMW[k]) / REF_GMW[k]);
  return clamp(s, 0.6, 1.8);
}
// geometry the scene needs (drawing units at scale 1): body centre, height, front / rear ends
export const truckGeom = m => (isADT(m) ? { body: -16, h: 32, front: 43, rear: -43 } : { body: -14, h: 42, front: 41, rear: -43 });

function rigidSVG(m) {
  const c = fill(m), b = brandOf(m), elec = m.brand === 'Komatsu';
  // frame, drivetrain, fuel tank, hoist cylinder
  const under = `
    <path d="M-38,-19 L30,-19 L33,-15 L-36,-15 Z" class="md"/>
    <rect x="-30" y="-14.5" width="44" height="2.5" class="md2"/>
    <path d="M-6,-14 L-2,-22" class="md-line"/>
    <rect x="-2" y="-22" width="13" height="8" rx="1.2" class="md2"/><path d="M0,-20 H9 M0,-17.5 H9" class="seam"/>
    ${cyl([-3, -15], [-11, -28], 3)}
    <path d="M24,-15 L26,-24 M27,-15 L29,-24" class="strut"/>`;
  // dump body with canopy over the cab, side ribs, rock ejectors, load
  const body = `<g class="tb" data-pivot="-36,-19">
      <path class="tb-load" d="M-40,-34 Q-28,-46 -14,-47 Q2,-48 14,-36 Z"/>
      <path d="M-43,-34 L14,-34 L16,-37 L39,-43 L40,-40 L17,-31 L14,-22 L-30,-19 L-38,-21 L-43,-28 Z" fill="${c}" class="pnl"/>
      <path d="M-43,-34 L14,-34 L16,-37 L39,-43" class="edge"/>
      <path d="M-43,-31.5 L14,-31.5" class="seam"/>
      <path d="M-33,-33.5 L-31,-20 M-22,-33.5 L-21,-20.5 M-11,-33.5 L-10.5,-21 M0,-33.5 L0.5,-21.5 M10,-33.5 L10.5,-22" class="rib"/>
      <path d="M-43,-28 L-38,-21 L-30,-19" class="edge"/>
      <path d="M17,-35.5 L38,-41.5 L38.5,-40 L17.5,-33.8 Z" class="shade"/>
      <rect x="-42" y="-30" width="3" height="2" class="lamp-r"/>
    </g>`;
  // deck, cab, radiator, ladder, rails, lights, exhaust (or the electric drive's grid box on Komatsu)
  const front = `
    <path d="M14,-31 L37,-31 L37,-28.5 L14,-28.5 Z" class="md"/>
    <path d="M30,-28.5 L39,-28.5 L40,-13 L30,-13 Z" fill="${c}" class="pnl"/>
    <path d="M31.5,-27 V-15 M33.5,-27 V-15 M35.5,-27 V-15 M37.5,-27 V-15" class="grille"/>
    <rect x="38.6" y="-27" width="1.6" height="3" class="lamp"/><rect x="38.6" y="-21" width="1.6" height="3" class="lamp"/>
    <path d="M29,-13 L41,-13 L41,-10.5 L29,-10.5 Z" class="md"/>
    <path d="M16,-31 L16,-38.5 L27,-38.5 L28.5,-31 Z" fill="${c}" class="pnl"/>
    <path d="M17.2,-37.4 L22,-37.4 L22,-32 L17.2,-32 Z M23,-37.4 L26.6,-37.4 L27.6,-32 L23,-32 Z" class="gl"/>
    <path d="M28.6,-36 L30,-36 L30,-34" class="rail"/>
    ${elec ? `<rect x="29" y="-38.5" width="8" height="7.5" rx=".6" class="md2"/><path d="M30.5,-37.5 V-32 M32.5,-37.5 V-32 M34.5,-37.5 V-32" class="vent"/>`
      : `<rect x="29.5" y="-36" width="1.4" height="5" class="md"/>`}
    <path d="M14,-31 L14,-35 M14,-35 H16 M37,-31 V-34.5" class="rail"/>
    <path d="M29,-11 L35,-28.5 M30.4,-14.5 H33.8 M31.5,-18 H34.7 M32.6,-21.5 H35.8 M33.8,-25 H36.9" class="rail"/>
    <path d="M14,-19 L14,-28.5" class="md-line"/>`;
  return `<g class="brand-${b} truck-rigid">${under}${tyre(-15, -10.8, 10.8, { dual: true })}${tyre(22, -10.8, 10.8)}
    <path d="M10,-19 Q22,-29.5 34,-19" class="fender"/>${body}${front}</g>`;
}

function adtSVG(m) {
  const c = fill(m), b = brandOf(m);
  return `<g class="brand-${b} truck-adt">
    <path d="M-38,-14 L10,-14 L12,-11 L-36,-11 Z" class="md"/>
    <path d="M-30,-11 L-6,-11" class="md-line"/>
    ${cyl([-10, -12], [-16, -22], 2.6)}
    ${tyre(-27, -7, 7)}${tyre(-10, -7, 7)}${tyre(30, -7, 7)}
    <path d="M-35,-14 Q-27,-21 -19,-14 M-18,-14 Q-10,-21 -2,-14" class="fender"/>
    <g class="tb" data-pivot="-38,-14">
      <path class="tb-load" d="M-40,-27 Q-24,-38 -6,-38 Q6,-38 10,-28 Z"/>
      <path d="M-43,-27 L9,-27 L12,-30 L13,-27 L10,-16 L-34,-14 L-40,-18 Z" fill="${c}" class="pnl"/>
      <path d="M-43,-27 L9,-27 L12,-30" class="edge"/>
      <path d="M-43,-24.5 L9,-24.5" class="seam"/>
      <path d="M-30,-26.5 L-29,-15 M-18,-26.5 L-17.5,-15.2 M-6,-26.5 L-5.5,-15.5" class="rib"/>
      <path d="M-40,-18 L-34,-14" class="edge"/><rect x="-42" y="-23" width="2.4" height="1.8" class="lamp-r"/>
    </g>
    <circle cx="14" cy="-12" r="2.4" class="md2"/><path d="M11,-12 H18" class="md-line"/>
    <path d="M16,-10 L16,-22 L41,-22 L43,-16 L43,-10 Z" fill="${c}" class="pnl"/>
    <path d="M33,-21 V-11 M35,-21 V-11 M37,-21 V-11 M39,-21 V-11" class="grille"/>
    <rect x="41.8" y="-20" width="1.4" height="2.4" class="lamp"/>
    <path d="M17,-22 L18.5,-32 L30.5,-32 L32,-22 Z" fill="${c}" class="pnl"/>
    <path d="M19.5,-30.8 L24,-30.8 L24,-23.5 L18.6,-23.5 Z M25,-30.8 L29.8,-30.8 L30.8,-23.5 L25,-23.5 Z" class="gl"/>
    <rect x="34" y="-27" width="1.3" height="5" class="md"/>
    <path d="M24,-10 Q30,-17 36,-10" class="fender"/>
    <path d="M17,-10 L19,-21 M17.6,-13 H20 M18.2,-16 H20.6 M18.8,-19 H21.2" class="rail"/>
  </g>`;
}
export const truckSVG = m => (isADT(m) ? adtSVG(m) : rigidSVG(m));

// ------------------------------------------------------------------ loaders
// backhoe reference = CAT 390F L (86 t; track 6.4 m long, cab 3.8 m high, boom 8.4 m, stick 3.9 m).
// Other excavators scale with the cube root of operating weight. Rope shovel reference = P&H 4100XPC (true size).
export function loaderScale(m) {
  if (m.cls === 'shovel' && !m.hydraulic) return clamp(Math.cbrt(Math.max(...m.buckets.map(b => b.m3)) / 61.2), 0.85, 1.1);
  return m.operatingWeightKg ? clamp(Math.cbrt(m.operatingWeightKg[0] / 86000), 0.7, 2.15) : 1;
}
// reach = bucket centre x; rear / front = footprint ends; top = highest point (all at scale 1, drawing units)
export const loaderGeom = (m, pose = 'dump') => (m.cls === 'shovel' && m.hydraulic
  ? { reach: 66, rear: -33, front: 27, top: -76 } : m.cls === 'shovel'
  ? { reach: 131, rear: -64, front: 50, top: -158 }
  : { reach: 63, rear: -33, front: 27, top: pose === 'low' ? -52 : -86 });

const POSES = {
  // boom foot F, knee K, apex A (stick pivot), bucket pin P
  dump: { F: [6, -16], K: [22, -66], A: [41, -84], P: [71, -58] },
  low: { F: [6, -16], K: [26, -52], A: [50, -44], P: [71, -13] },
};
function excavatorSVG(m, pose = 'dump') {
  const c = fill(m), b = brandOf(m), { F, K, A, P } = POSES[pose] || POSES.dump, big = m.operatingWeightKg && m.operatingWeightKg[0] > 3e5;
  const rollers = [-13, -6.5, 0, 6.5, 13].map(x => `<circle cx="${x}" cy="-2.6" r="2" class="roller"/>`).join('');
  const sprTeeth = Array.from({ length: 9 }, (_, k) => { const a = k * 2 * Math.PI / 9; return `<circle cx="${f(-21 + Math.cos(a) * 4.2)}" cy="${f(-5 + Math.sin(a) * 4.2)}" r=".7" class="md"/>`; }).join('');
  const under = `
    <path d="M-21,0 L21,0 A5,5 0 0 0 21,-10 L-21,-10 A5,5 0 0 0 -21,0 Z" class="track"/>
    <path d="M-21,0 L21,0 A5,5 0 0 0 21,-10 L-21,-10 A5,5 0 0 0 -21,0 Z" class="shoes"/>
    <path d="M-17,-8.2 L17,-8.2 L15,-3.6 L-15,-3.6 Z" class="md2"/>
    <circle cx="-21" cy="-5" r="4.2" class="sprocket"/>${sprTeeth}<circle cx="-21" cy="-5" r="1.4" class="hub"/>
    <circle cx="21" cy="-5" r="4" class="idler"/><circle cx="21" cy="-5" r="1.3" class="hub"/>
    ${rollers}<circle cx="-7" cy="-9" r="1.2" class="roller"/><circle cx="7" cy="-9" r="1.2" class="roller"/>
    <rect x="-9" y="-12.5" width="18" height="2.5" class="md"/>`;
  const house = `
    <path d="M-30,-13 L16,-13 L16,-15.5 L-30,-15.5 Z" class="md"/>
    <path d="M-33,-15 L-33,-24 Q-33,-29 -28,-29 L-18,-29 L-18,-15 Z" fill="${c}" class="pnl"/>
    <path d="M-33,-19 L-18,-19" class="seam"/><path d="M-32,-17 L-19,-17" class="shade-line"/>
    <path d="M-18,-29 L0,-29 L3,-26 L3,-15 L-18,-15 Z" fill="${c}" class="pnl"/>
    <path d="M-12,-28 V-16 M-6,-28 V-16" class="seam"/>
    <path d="M-16.5,-27 H-13 M-16.5,-25 H-13 M-16.5,-23 H-13 M-16.5,-21 H-13 M-10.5,-27 H-7.5 M-10.5,-25 H-7.5 M-10.5,-23 H-7.5" class="vent"/>
    <rect x="-4" y="-34" width="1.6" height="5" class="md"/><rect x="-4.3" y="-34.6" width="2.2" height="1" class="md"/>
    <path d="M-30,-29 V-32 H-2 M-24,-29 V-32 M-16,-29 V-32 M-8,-29 V-32" class="rail"/>`;
  const boom = `
    <path d="${beam(F, K, 10, 9)}" fill="${c}" class="pnl"/><path d="${beam(K, A, 9, 6.2)}" fill="${c}" class="pnl"/>
    <circle cx="${K[0]}" cy="${K[1]}" r="4.5" fill="${c}"/>
    <path d="${beam(lerp(F, K, 0.2), lerp(F, K, 0.92), 3.2)}" class="shade"/>
    <path d="M${f(lerp(F, K, 0.15)[0] + 2)},${f(lerp(F, K, 0.15)[1])} L${f(K[0] + 1.6)},${f(K[1] + 1)} L${f(lerp(K, A, 0.8)[0])},${f(lerp(K, A, 0.8)[1] + 1.6)}" class="hose"/>
    ${cyl([12, -14], lerp(F, K, 0.55), 3.6)}`;
  // stick: from a tail behind the apex down to the bucket pin
  const d = [P[0] - A[0], P[1] - A[1]], L = Math.hypot(...d), u = [d[0] / L, d[1] / L], T = [A[0] - u[0] * 7, A[1] - u[1] * 7];
  const stick = `<path d="${beam(T, P, 7, 4.6)}" fill="${c}" class="pnl"/><path d="${beam(lerp(T, P, 0.15), lerp(T, P, 0.85), 2)}" class="shade"/>
    ${cyl(lerp(K, A, 0.25).map((v, i) => v + [-1, -3.5][i]), T, 3)}
    ${cyl(lerp(T, P, 0.22).map((v, i) => v + [u[1] * -3, u[0] * 3][i]), [P[0] - 4, P[1] - 3], 2.6)}
    ${pin(A, 1.8)}${pin(T, 1.4)}`;
  // backhoe bucket, curled and holding a load: pin on the far (outer) side, lip and teeth curl back towards the machine
  // (the same shape mirrored would be a front shovel — user 2026-12-03)
  const bx = P[0], by = P[1];
  const bucket = `<g transform="translate(${f(bx)},${f(by)}) scale(-1,1)">
      <path class="ex-bload" d="M-1,-1 Q8,-10 17,1 Z"/>
      <path d="M-1.5,-1 L1,11 Q3,16 9,16.5 L13,15.5 L17.5,2 L15,0 Z" class="bucket"/>
      <path d="M1.4,3 Q4,13 10,14" class="shade-line"/>
      <path d="M17.5,2 L19.8,0.4 L17.8,4.2 Z M16.6,5.2 L18.9,3.8 L16.8,7.6 Z M15.6,8.4 L17.8,7 L15.7,10.8 Z" class="tooth"/>
      <path d="M0,0 L4,-3" class="link"/>${pin([0, 0], 1.6)}</g>`;
  // cab (operator side faces the viewer, so it sits in front of the boom foot)
  const cab = `
    <path d="M2,-15 L2,-34 Q2,-36 4,-36 L13.5,-36 L16.5,-30 L16.5,-15 Z" fill="${c}" class="pnl"/>
    <path d="M3.5,-34.6 L9,-34.6 L9,-25 L3.5,-25 Z M10,-34.6 L13,-34.6 L15.4,-29.6 L15.4,-25 L10,-25 Z" class="gl"/>
    <path d="M3.5,-24 L15.4,-24 L15.4,-16.5 L3.5,-16.5 Z" class="shade"/>
    <rect x="8" y="-22" width="2.2" height=".8" class="md"/>
    <path d="M16.5,-33 L18.5,-33 L18.5,-29" class="rail"/><path d="M1,-15 L1,-23 M1,-17 H-1 M1,-20 H-1" class="rail"/>`;
  return `<g class="brand-${b} exc">${under}<g class="ex-up">${big ? miningHouse(c) : house}<!--front-->${boom}${stick}${bucket}<!--front-->${big ? miningCab(c) : cab}</g></g>`;
}

function shovelSVG(m) {
  const c = fill(m), b = brandOf(m);
  const rollers = [-36, -24, -12, 0, 12, 24, 36].map(x => `<circle cx="${x}" cy="-4.5" r="3.6" class="roller"/>`).join('');
  return `<g class="brand-${b} shovel">
    <path d="M-42,0 L42,0 A11,11 0 0 0 42,-22 L-42,-22 A11,11 0 0 0 -42,0 Z" class="track"/>
    <path d="M-42,0 L42,0 A11,11 0 0 0 42,-22 L-42,-22 A11,11 0 0 0 -42,0 Z" class="shoes" style="stroke-width:3.6;stroke-dasharray:4.5 2"/>
    <path d="M-38,-18 L38,-18 L34,-6 L-34,-6 Z" class="md2"/>
    <circle cx="-42" cy="-11" r="9" class="sprocket"/><circle cx="-42" cy="-11" r="3" class="hub"/>
    <circle cx="42" cy="-11" r="9" class="idler"/><circle cx="42" cy="-11" r="3" class="hub"/>${rollers}
    <rect x="-26" y="-30" width="52" height="8" class="md"/>
    <g class="ex-up">
      <path d="M-64,-30 L34,-30 L34,-33 L-64,-33 Z" class="md"/>
      <path d="M-64,-33 L-64,-72 L-2,-72 L30,-72 L34,-66 L34,-33 Z" fill="${c}" class="pnl"/>
      <path d="M-64,-50 L34,-50" class="seam"/><path d="M-64,-40 L34,-40" class="shade-line"/>
      <path d="M-58,-68 V-54 M-53,-68 V-54 M-48,-68 V-54 M-43,-68 V-54 M-38,-68 V-54 M-33,-68 V-54" class="vent"/>
      <path d="M-20,-48 H6 V-34 H-20 Z" class="shade"/><path d="M-14,-48 V-34 M-8,-48 V-34 M-2,-48 V-34" class="seam"/>
      <path d="M-64,-72 V-77 H34 M-50,-72 V-77 M-30,-72 V-77 M-10,-72 V-77 M10,-72 V-77" class="rail"/>
      <path d="M-62,-33 L-70,-20 M-66,-27 H-60 M-68,-23.5 H-62" class="rail"/>
      <path d="${beam([-38, -72], [-14, -124], 4)}" class="md2"/><path d="${beam([4, -72], [-14, -124], 4)}" class="md2"/>
      <path d="${beam([30, -34], [104, -146], 11, 7)}" fill="${c}" class="pnl"/>
      <path d="M33,-38 L101,-141" class="seam"/>
      <path d="M-14,-124 L106,-152" class="rope"/><path d="M-14,-120 L104,-148" class="rope"/>
      <circle cx="108" cy="-148" r="9" class="sprocket"/><circle cx="108" cy="-148" r="2.6" class="hub"/>
      <path d="M115,-146 L134,-114" class="rope"/><path d="M113,-143 L130,-114" class="rope"/>
      <path d="${beam([46, -74], [116, -98], 6, 6)}" class="md"/>
      <rect x="60" y="-92" width="12" height="9" rx="1.5" transform="rotate(-19 66 -87)" class="md2"/>
      <path d="M112,-116 L150,-116 Q153,-116 153,-112 L151,-78 L118,-74 Q110,-90 112,-116 Z" fill="${c}" class="pnl"/>
      <path d="M115,-110 L149,-110" class="seam"/><path d="M118,-74 L151,-78" class="md-line"/>
      <path d="M151,-110 L157,-111 L152,-105 Z M151.6,-100 L157.6,-101 L152.4,-95 Z M152.2,-90 L158,-91 L152.8,-85 Z" class="tooth"/>
      <path d="M126,-116 L132,-122 L138,-116" class="rail"/>
      <path class="ex-bload" d="M113,-114 Q132,-130 152,-113 Z"/>
      <path d="M16,-84 L42,-84 L44,-72 L14,-72 Z" fill="${c}" class="pnl"/>
      <path d="M18,-82.5 L28,-82.5 L28,-74 L16.5,-74 Z M29,-82.5 L41,-82.5 L42.2,-74 L29,-74 Z" class="gl"/>
    </g></g>`;
}
// Mining-size superstructure (reference: Liebherr R 9600, eye level 8.4 m): tall machinery house, small cab on a pedestal
function miningHouse(c) {
  return `
    <path d="M-31,-13 L16,-13 L16,-15.5 L-31,-15.5 Z" class="md"/>
    <path d="M-34,-15 L-34,-32 L-19,-32 L-19,-15 Z" fill="${c}" class="pnl"/>
    <path d="M-19,-15 L-19,-32 L2,-32 L2,-15 Z" fill="${c}" class="pnl"/>
    <path d="M-34,-21 L2,-21" class="seam"/><path d="M-26.5,-32 V-15 M-12,-32 V-15 M-5,-32 V-15" class="seam"/>
    <path d="M-32.5,-30 H-28 M-32.5,-28 H-28 M-32.5,-26 H-28 M-32.5,-24 H-28 M-25,-30 H-20.5 M-25,-28 H-20.5 M-25,-26 H-20.5 M-25,-24 H-20.5 M-17.5,-30 H-13.5 M-17.5,-28 H-13.5 M-17.5,-26 H-13.5" class="vent"/>
    <rect x="-16" y="-37" width="1.8" height="5" class="md"/><rect x="-11" y="-37" width="1.8" height="5" class="md"/>
    <path d="M-34,-32 V-34.6 H0 M-28,-32 V-34.6 M-22,-32 V-34.6 M-7,-32 V-34.6 M0,-32 V-34.6" class="rail"/>
    <path d="M-34,-15 L-38,-7 M-36,-11 H-33 M-37,-9 H-34" class="rail"/>`;
}
function miningCab(c) {
  return `
    <path d="M2,-15 L2,-29.5 L14,-29.5 L14,-15 Z" fill="${c}" class="pnl"/><path d="M3.5,-27.5 H12.5 V-17 H3.5 Z" class="shade"/>
    <path d="M4,-29.5 L4,-38 L13,-38 L15.2,-33 L15.2,-29.5 Z" fill="${c}" class="pnl"/>
    <path d="M5,-36.9 L9,-36.9 L9,-31 L5,-31 Z M9.8,-36.9 L12.4,-36.9 L14.2,-32.8 L14.2,-31 L9.8,-31 Z" class="gl"/>
    <path d="M2,-29.5 V-32 H4 M15.2,-29.5 H17 V-32.5" class="rail"/>`;
}
// Hydraulic face shovel: boom and stick push the bucket forward and up, teeth away from the machine, load drops through the bottom flap
function faceShovelSVG(m) {
  const base = excavatorSVG(m, 'dump').split('<!--front-->'), c = fill(m);
  const F = [8, -17], A = [38, -57], P = [59, -44];
  const front = `
    <path d="${beam(F, A, 11, 8)}" fill="${c}" class="pnl"/><path d="${beam(lerp(F, A, 0.18), lerp(F, A, 0.88), 3)}" class="shade"/>
    ${cyl([15, -14], lerp(F, A, 0.68), 3.6)}
    <path d="${beam(A, P, 7.5, 6)}" fill="${c}" class="pnl"/>${cyl(lerp(F, A, 0.42), lerp(A, P, 0.62), 3)}${cyl(lerp(F, A, 0.9), [P[0] + 3, P[1] - 8], 2.6)}
    ${pin(A, 2)}
    <path class="ex-bload" d="M59,-57 Q70,-67 82,-56 Z"/>
    <path d="M57,-57 L83,-56 L80,-41 Q72,-36 60,-38 Z" class="bucket"/><path d="M66,-56.5 L65,-38" class="shade-line"/>
    <path d="M83,-56 L87,-57.5 L82.4,-52.6 Z M82.2,-51.6 L86,-53 L81.6,-48.4 Z M81.3,-47.4 L85,-48.6 L80.6,-44.2 Z" class="tooth"/>${pin(P, 1.8)}`;
  return base[0] + front + base[2];
}
export const loaderSVG = (m, pose) => (m.cls === 'shovel' ? (m.hydraulic ? faceShovelSVG(m) : shovelSVG(m)) : excavatorSVG(m, pose));
