// Seasonal schedule (pure functions, testable in Node).
// Turns the monthly climate of the site into a mix of "day types" (heavy snowfall, light snowfall, rain,
// dry with a snow-packed road, dry) for each calendar month, so the production of every day type can be
// computed with the normal engine and then weighted by how many days of that type the month has.
//
// The cautious ↔ optimistic slider moves every monthly value from its median (P50) towards the value of a
// 1-in-10 bad year (P90 of snow/rain days, P10 of temperature) or a 1-in-10 good year (the opposite).
// Values never go outside the range seen in the station's own records.
import { CLIMATE } from './data/equipment.js?v=202612031827';

export const LAPSE_C_PER_M = 0.006; // standard environmental lapse rate, °C per m of elevation
export const CLIMATE_KEYS = ['tmean', 'pr02', 'sn02', 'sn5', 'sog1', 'fog'];
export const CLIMATE_LABELS = {
  tmean: 'Mean temperature (°C)', pr02: 'Days with rain or snow (≥ 0.2 mm)', sn02: 'Days with snowfall (≥ 0.2 cm)',
  sn5: 'Heavy-snow days (in a storm of ≥ 5 cm total)', sog1: 'Days with snow on the ground', fog: 'Dense-fog days (work stops part of the day)',
};
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // m = 0..11

// Climate of month m (0..11) at slider level (−1 optimistic … 0 typical … +1 cautious).
// overrides[m+1][key] replaces the typical (P50) value; the P10–P90 spread moves with it.
export function climateMonth(m, level = 0, overrides = {}, climate = CLIMATE) {
  const row = climate.months[m], ov = overrides[m + 1] || overrides[String(m + 1)] || {};
  const L = Math.max(-1, Math.min(1, +level || 0));
  const out = {};
  Object.keys(row).forEach(k => {
    const [p10, p50, p90] = row[k];
    const mid = ov[k] !== '' && ov[k] != null && isFinite(+ov[k]) ? +ov[k] : p50;
    const shift = mid - p50;
    // cautious = colder and more snow/rain days; optimistic = the opposite
    const bad = (k === 'tmean' ? p10 : p90) + shift, good = (k === 'tmean' ? p90 : p10) + shift;
    out[k] = L >= 0 ? mid + (bad - mid) * L : mid + (good - mid) * -L;
  });
  return out;
}

// How rare is the chosen slider level? Plain-language label.
export function levelLabel(level) {
  const L = +level || 0, a = Math.abs(L);
  if (a < 0.05) return 'Typical year (median of the station record)';
  // P50 → P90 linearly: the chance of a worse (or better) year falls from 50 % to 10 %
  const pct = Math.round(50 - 40 * a);
  return L > 0 ? `Cautious: only about ${pct} % of years had worse weather` : `Optimistic: only about ${pct} % of years had better weather`;
}

// Split the days of a month into day types. Each type sets the sky (visibility) and the road surface.
export function dayMix(c, days, breakup = 0) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const snow = clamp(c.sn02, 0, days);
  const heavy = clamp(c.sn5, 0, snow), light = snow - heavy;
  const rain = clamp(c.pr02 - snow, 0, days - snow); // precipitation days that were not snow
  const dryAll = Math.max(0, days - snow - rain);
  // snow stays on the ground between snowfalls: those dry days still have a packed-snow road
  const packedAll = clamp(c.sog1 - snow, 0, dryAll);
  // dense fog comes on days without precipitation; its road is packed snow when most dry days are
  const fog = clamp(c.fog || 0, 0, dryAll);
  const packedShare = dryAll > 0 ? packedAll / dryAll : 0;
  let packed = packedAll * (1 - (dryAll > 0 ? fog / dryAll : 0));
  // spring break-up (thawing rock-fill road with a soft wearing course) takes days from the dry and snow-packed days
  let dry = dryAll - fog - packed;
  const brk = clamp(breakup, 0, dry + packed);
  if (brk > 0) { const f = 1 - brk / (dry + packed); dry *= f; packed *= f; }
  const T = [
    { key: 'fog', label: 'Dense fog', skyId: 'fog', surfaceId: packedShare > 0.5 ? 'packedsnow' : 'dry', days: fog },
    { key: 'heavy', label: 'Heavy snow (storm ≥ 5 cm)', skyId: 'snowing', surfaceId: 'loosesnow', days: heavy },
    { key: 'light', label: 'Light snowfall', skyId: 'overcast', surfaceId: 'packedsnow', days: light },
    { key: 'rain', label: 'Rain', skyId: 'rain', surfaceId: 'wet', days: rain },
    { key: 'packed', label: 'Dry, snow-packed road', skyId: 'clear', surfaceId: 'packedsnow', days: packed },
    { key: 'thaw', label: 'Spring break-up (road thawing)', skyId: 'overcast', surfaceId: 'thaw', days: brk },
    { key: 'dry', label: 'Dry', skyId: 'clear', surfaceId: 'dry', days: dry },
  ];
  return T.filter(t => t.days > 1e-6).map(t => ({ ...t, share: t.days / days }));
}

// Month list from a start date: [{y, m, from, to, days}] (from/to = day of month, inclusive).
export function monthsFrom(startISO, endISO, maxMonths = 36) {
  const s = new Date(`${startISO}T12:00:00Z`); if (isNaN(s)) return [];
  const e = endISO ? new Date(`${endISO}T12:00:00Z`) : null;
  const out = [];
  let y = s.getUTCFullYear(), m = s.getUTCMonth(), from = s.getUTCDate();
  for (let k = 0; k < maxMonths; k++) {
    const dim = daysInMonth(y, m);
    let to = dim;
    if (e && !isNaN(e)) {
      if (Date.UTC(y, m, from) > e.getTime()) break;
      if (e.getUTCFullYear() === y && e.getUTCMonth() === m) to = e.getUTCDate();
    }
    out.push({ y, m, from, to, days: to - from + 1, dim });
    if (e && !isNaN(e) && e.getUTCFullYear() === y && e.getUTCMonth() === m) break;
    m++; if (m > 11) { m = 0; y++; } from = 1;
  }
  return out;
}

// Run the schedule. dayTonnes(type, month) must return tonnes per working day for that day type.
// Returns month rows with tonnes, cumulative tonnes and (if a target is given) the finish date.
export function runSchedule({ start, end, level = 0, overrides = {}, targetT = 0, workFrac = 1, elevM, dayTonnes, climate = CLIMATE, frostMat = null, frost = true, frostP = null }) {
  const months = monthsFrom(start, end, end ? 60 : 36);
  const tAdj = elevM != null && isFinite(elevM) ? -LAPSE_C_PER_M * (elevM - climate.elevM) : 0;
  const rows = []; let cum = 0, finish = null;
  // frozen dig face (only with a moisture content) and road break-up (always) from the same monthly temperatures
  const fr = frost ? frostSeries(months, (y, m) => climateMonth(m, level, overrides, climate).tmean + tAdj, frostMat, frostP || FROST) : [];
  for (const [i, mo] of months.entries()) {
    const c = climateMonth(mo.m, level, overrides, climate);
    const tempC = c.tmean + tAdj;
    const f = fr[i] || { digM: 0, roadM: 0, breakupDays: 0, days: mo.days };
    const mix = dayMix(c, mo.dim, f.days ? f.breakupDays / f.days * mo.dim : 0);
    const types = mix.map(t => ({ ...t, dayT: dayTonnes(t, { ...mo, tempC, frostDepthM: f.digM }) }));
    const perDay = types.reduce((s, t) => s + t.share * t.dayT, 0);
    const workDays = mo.days * workFrac;
    const monthT = perDay * workDays;
    const row = { ...mo, c, tempC, types, perDay, workDays, monthT, cumStart: cum, frost: f };
    if (!finish && targetT > 0 && cum + monthT >= targetT && perDay > 0) {
      const needDays = (targetT - cum) / (perDay * workFrac); // calendar days into this month
      const d = new Date(Date.UTC(mo.y, mo.m, mo.from)); d.setUTCDate(d.getUTCDate() + Math.max(0, Math.ceil(needDays - 1e-6) - 1));
      finish = { date: d.toISOString().slice(0, 10), workDays: rows.reduce((s, r) => s + r.workDays, 0) + needDays * workFrac };
      row.monthT = targetT - cum; row.partial = true; row.days = Math.ceil(needDays - 1e-6); row.workDays = needDays * workFrac;
    }
    cum += row.monthT; row.cum = cum;
    rows.push(row);
    if (finish) break;
  }
  return { rows, total: cum, finish, tAdj, reached: !!finish };
}

// ---------------------------------------------------------------- frozen ground and spring break-up
// Frost depth by the modified Berggren (Stefan) equation, x = λ·√(2·k·n·F / L), with F the air freezing index summed from the
// monthly mean temperatures (°C·days below 0 from 1 August); thaw from the top uses the thawing index summed from 1 January.
// All parameters are planning values.
export const FROST = {
  lambda: 0.8,        // Berggren sensible-heat correction (< 1; 0.74 in the Pavement Interactive worked example)
  nFreeze: 0.9,       // air → surface freezing index factor, snow-cleared ground / gravel (Pavement Interactive table)
  nThaw: 2.0,         // air → surface thawing index factor, sand and gravel (Pavement Interactive table)
  Gs: 2.70,           // specific gravity of soil solids (assumed; no test in the site data)
  satLo: 0.2, satHi: 0.8, // degree of saturation at which ice bonding starts / is complete (judgement)
  cycleMax: 0.25,     // dig cycle × (1 + 0.25) when the whole face is frozen at full ice bonding (FM 5-434 frozen factor 0.7–0.8)
  fillMax: 0.15,      // bucket fill × (1 − 0.15) at the same (CAT fill: soil 80–100 % vs poorly blasted rock 60–75 %)
  exposeDays: 30,     // the block being dug has lain open (snow cleared) for about this long; frost builds up only over that window
  springC: -3,        // spring starts when the month's mean is above −3 °C: from then on daytime thaw counts (daily spread σ)
  sigmaC: 4.5,        // spread of daily mean temperatures within a month, °C (estimate)
  // rock-fill road (wearing course with fines on rock fill): break-up while the thaw front is 0.25–0.75 m deep
  road: { dryTm3: 2.1, waterPct: 5, kWmK: 2.5, startM: 0.25, drainM: 0.75 },
  seasonStartMonth: 7, // freezing season counted from 1 August
};
const phi = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
// expected thawing degree-days per day for a month with mean T when daily means scatter with σ (warm days above 0 °C count)
export const thawDD = (T, sd = FROST.sigmaC) => sd * phi(T / sd) + T * Phi(T / sd);
// Kersten (1949) thermal conductivity, average of the silt-clay and sand-gravel forms (till sits between them), W/m·K
export function kersten(dryKgM3, wPct, frozen) {
  const g = dryKgM3 * 0.062428, w = Math.max(1, wPct), BTU = 1.7307 * 0.0833;
  const ws = Math.max(7, w);
  const silt = frozen ? 0.01 * 10 ** (0.022 * g) + 0.085 * 10 ** (0.008 * g) * ws : (0.9 * Math.log10(ws) - 0.2) * 10 ** (0.01 * g);
  const gran = frozen ? 0.076 * 10 ** (0.013 * g) + 0.032 * 10 ** (0.0146 * g) * w : (0.7 * Math.log10(w) + 0.4) * 10 ** (0.01 * g);
  return (silt + gran) / 2 * BTU;
}
// Dig-face material: dry density, latent heat, conductivities and ice-bonding strength from moisture + in-situ density
export function frostMaterial(digTm3, wPct, P = FROST) {
  const w = Math.max(0, +wPct || 0) / 100;
  const dry = digTm3 * 1000 / (1 + w);
  const e = P.Gs * 1000 / dry - 1, wSat = Math.max(1e-6, e / P.Gs);
  const sat = Math.min(1, w / wSat);
  const strength = Math.max(0, Math.min(1, (sat - P.satLo) / (P.satHi - P.satLo)));
  return { w, dry, sat, strength, L: 333.7e3 * dry * w, kF: kersten(dry, w * 100, true), kU: kersten(dry, w * 100, false) };
}
const depth = (k, n, ddC, L, P) => (L > 0 && ddC > 0 ? P.lambda * Math.sqrt(2 * k * n * ddC * 86400 / L) : 0);
// Month-by-month frost state for the months of a schedule. tempOf(y, m) returns the month's mean air temperature at the site.
// Returns, per schedule month: dig-face frozen thickness (average over the working window, m), road frost depth and
// spring break-up days (days inside the window when the rock-fill road's thaw front is between startM and drainM / its frost).
export function frostSeries(months, tempOf, mat, P = FROST) {
  if (!months.length) return [];
  P = { ...FROST, ...P, road: { ...FROST.road, ...(P.road || {}) } };
  const R = P.road, rw = R.waterPct / 100, rDry = R.dryTm3 * 1000, rL = 333.7e3 * rDry * rw;
  let y = months[0].y, m = P.seasonStartMonth; if (months[0].m < m) y -= 1;
  const out = new Map(); let FI = 0, TI = 0, spring = false;
  const N = Math.max(1, Math.round(+P.exposeDays || 365));
  const ringF = new Array(N).fill(0), ringT = new Array(N).fill(0); let ri = 0, wF = 0, wT = 0;
  const last = months.at(-1), key = (yy, mm) => yy * 12 + mm;
  while (key(y, m) <= key(last.y, last.m)) {
    if (m === P.seasonStartMonth) { FI = 0; TI = 0; }
    if (m === 0) spring = false;
    const T = tempOf(y, m), dim = daysInMonth(y, m);
    if (m <= 6 && T > P.springC) spring = true;
    const thaw = m <= 6 ? (spring ? thawDD(T, P.sigmaC) : Math.max(0, T)) : 0; // thaw from the top counts from 1 January
    const days = [];
    for (let d = 1; d <= dim; d++) {
      const f = Math.max(0, -T);
      FI += f; TI += thaw;
      // dig face: only the frost built up while the block being dug lay open (last exposeDays days)
      wF += f - ringF[ri]; wT += thaw - ringT[ri]; ringF[ri] = f; ringT[ri] = thaw; ri = (ri + 1) % N;
      const dig = mat && mat.L > 0 ? Math.max(0, depth(mat.kF, P.nFreeze, wF, mat.L, P) - depth(mat.kU, P.nThaw, wT, mat.L, P)) : 0;
      const rX = depth(R.kWmK, P.nFreeze, FI, rL, P), rZ = depth(R.kWmK, P.nThaw, TI, rL, P);
      const brk = rX > R.startM && rZ >= R.startM && rZ < Math.min(rX, R.drainM);
      days.push({ d, dig, rX: Math.max(0, rX - rZ), brk }); // road: frozen layer still left below the thawed top
    }
    out.set(key(y, m), days);
    m += 1; if (m > 11) { m = 0; y += 1; }
  }
  return months.map(mo => {
    const ds = (out.get(key(mo.y, mo.m)) || []).filter(x => x.d >= mo.from && x.d < mo.from + mo.days);
    const n = ds.length || 1;
    return { digM: ds.reduce((s, x) => s + x.dig, 0) / n, roadM: ds.reduce((s, x) => s + x.rX, 0) / n, breakupDays: ds.filter(x => x.brk).length, days: ds.length };
  });
}

// Frozen dig-face thickness on one date (single-day check, and the reference day of the main result)
export function frostAt(dateISO, { level = 0, overrides = {}, tAdj = 0, climate = CLIMATE, frostMat = null, frostP = FROST } = {}) {
  const d = new Date(`${dateISO}T12:00:00Z`); if (isNaN(d) || !frostMat) return 0;
  const mo = { y: d.getUTCFullYear(), m: d.getUTCMonth(), from: d.getUTCDate(), days: 1 };
  return frostSeries([mo], (y, m) => climateMonth(m, level, overrides, climate).tmean + tAdj, frostMat, frostP)[0].digM;
}
