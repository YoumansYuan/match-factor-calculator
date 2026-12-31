// Run: node tests/engine.test.mjs
import { readFileSync } from 'node:fs';
import { matchFactor, passCount, steadySpeed, computeScenario, buildSegments, interp, matchPair, passRange } from '../js/engine.js';
import { TRUCKS, LOADERS, MATERIALS, looseOf } from '../js/data/equipment.js';
import { solar, darkHours, waterTruckStatus, siteConditions, clockToH } from '../js/conditions.js';
import { resolveRoad, setupFactor, loaderCycleS, frostEffect } from '../js/engine.js';
import { frostMaterial, frostSeries, monthsFrom, climateMonth, dayMix, kersten } from '../js/season.js';

let fails = 0;
const near = (name, got, exp, tol) => {
  const ok = Math.abs(got - exp) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: got ${(+got).toFixed(4)}, expected ${exp} ± ${tol}`);
};

// 1. MIME 333 Ch.3 Example 1 — 4 × CAT 994H, 10 × 789C (6 passes × 25 s), 30 × 793F (7 × 25 s), CT 1500 s → MF 1.125
near('MIME333 Ch.3 heterogeneous trucks', matchFactor([{ n: 10, ct: 1500 }, { n: 30, ct: 1500 }], [{ n: 4 }], [[150], [175]]), 1.125, 0.0005);

// 2. Burt & Caccetta 2007 §3.1 — 22 trucks (CT 1500), loader B 105 s, loader C 140 s → MF 0.88
near('Burt & Caccetta §3.1 heterogeneous loaders', matchFactor([{ n: 22, ct: 1500 }], [{ n: 1 }, { n: 1 }], [[105, 140]]), 0.88, 0.005);

// 3. Burt & Caccetta corrigendum 2008 §4.1 — 15 A + 7 B trucks, loaders C & D → MF 0.928
near('Burt & Caccetta corrigendum §4.1 fully heterogeneous', matchFactor([{ n: 15, ct: 1500 }, { n: 7, ct: 1500 }], [{ n: 1 }, { n: 1 }], [[105, 120], [140, 180]]), 0.928, 0.001);

// 4. Homogeneous reduces to Morgan & Peterson: MF = N·lt / (L·CT). Tutorial 1: 3 passes × 25 s, travel 4 min → trucks for MF=1
// CT = 75 + 240 = 315 s; MF(N) = N·75/315 → N = 4.2 trucks for MF = 1
near('Tutorial 1 homogeneous (N=4.2 → MF 1)', matchFactor([{ n: 4.2, ct: 315 }], [{ n: 1 }], [[75]]), 1.0, 0.001);

// 5. Pass rule of thumb (Burt & Caccetta): 150/60 → 3, 150/42 → 4, 230/38 → 6, 230/60 → 4
near('passes 150/60', passCount(150 / 60, 'third'), 3, 0);
near('passes 150/42', passCount(150 / 42, 'third'), 4, 0);
near('passes 230/38', passCount(230 / 38, 'third'), 6, 0);
near('passes 230/60', passCount(230 / 60, 'third'), 4, 0);

// 6. Rimpull-speed-gradeability: 777E at max GMW on 10 % total resistance → ≈ 11–13 km/h (chart: 3rd gear)
const t777 = TRUCKS.find(t => t.id === 'cat777e');
const ctx = { rr: 2, mu: 0.6, altitudeM: 0, tempC: 20, powerFactor: 1, speedLimitKmh: 100, downhillLimitKmh: 0, downhillGradePct: -3, hotRetarderDeratePerC: 0.01 };
near('777E loaded, TR 10 % (rimpull)', steadySpeed(t777, 163360, 8, ctx).v, 12, 1.5);
// 7. Retarder: 777E loaded, grade −12 % with RR 2 % → effective −10 % → 16.3 t → 3rd gear ≈ 19.8 km/h
near('777E loaded, eff. grade −10 % (retarder)', steadySpeed(t777, 163360, -12, ctx).v, 19.8, 0.1);
// 8. 777E empty on level, RR 2 % → top speed
near('777E empty, level (≈ top speed)', steadySpeed(t777, 70753, 0, ctx).v, 65, 0.5);

// 9. Rimpull envelope vs power check (777E: 708 kW × 0.85 / v at 40 km/h ≈ 5.5 t)
near('777E rimpull @40 km/h (t)', interp(t777.rimpull, 40), 5.5, 0.7);

// 10. Full scenario on the digitised test profile
const csv = readFileSync(new URL('../data/test-profile.csv', import.meta.url), 'utf8').trim().split('\n').slice(1).map(l => l.split(',').map(Number));
const segs = buildSegments(csv, { segmentM: 100 });
near('profile length (m)', segs.reduce((s, x) => s + x.len, 0), 4500, 1);
const res = computeScenario({
  site: { altitudeM: 1700, tempC: 10, roadId: 'firm', weatherId: 'dry', speedLimitKmh: 50, downhillLimitKmh: 35, downhillGradePct: -3 },
  material: { looseTm3: 2.3, fill: 0.85, frozen: false },
  loaders: [{ modelId: 'cat390fl', count: 1, bucketM3: 4.6, loadHeightM: 9.1, jobCond: 'C', swingDeg: 90, conditionId: 'good' }],
  trucks: [{ modelId: 'cat745', count: 6, conditionId: 'good' }],
  profile: { points: csv, segmentM: 100, reverse: false, loadAreaM: 50, dumpAreaM: 50 },
  ops: { shiftH: 10, shiftsPerDay: 2, daysPerYear: 300, jobEff: 50 / 60, utilization: 0.85, passRule: 'third', loadTimeMethod: 'n', firstPassFrac: 0.2, travelModel: 'sim', mfUseAvailability: false, bunching: 1, brakingDecel: 0.6, massFactor: 1.05, hotRetarderDeratePerC: 0.01, idleLF: 0.15, frozenFillMult: 0.9, frozenCycleMult: 1.1 },
});
const t = res.trucks[0];
console.log(`\nScenario: 745 × 6 with 390F (4.6 m³, blasted rock 2.3 t/m³)`);
console.log(`  passes ${t.pairs[0].n} (raw ${t.pairs[0].raw.toFixed(2)}, ${t.pairs[0].governs}), load ${t.loadT.toFixed(1)} t, loader cycle ${t.pairs[0].tc.toFixed(1)} s, load time ${t.loadTimeS.toFixed(0)} s`);
console.log(`  haul ${(t.haul.t / 60).toFixed(2)} min, return ${(t.ret.t / 60).toFixed(2)} min, cycle ${(t.ct / 60).toFixed(2)} min`);
console.log(`  MF ${res.mf.toFixed(3)}, production ${res.prod.tph.toFixed(0)} t/h, trucks for MF=1: ${res.trucksForMF1.toFixed(1)}`);
console.log(`  fuel ${res.fuel.lPerT.toFixed(3)} L/t, CO2 ${res.fuel.co2KgPerT.toFixed(2)} kg/t`);
console.log('  warnings:', res.warnings);
near('5 passes for 745 + 390F 4.6 m³ in blasted rock', t.pairs[0].n, 5, 0);
const steady = computeScenario({ site: { altitudeM: 1700, tempC: 10, roadId: 'firm', weatherId: 'dry', speedLimitKmh: 50, downhillLimitKmh: 35, downhillGradePct: -3 },
  material: { looseTm3: 2.3, fill: 0.85 }, loaders: [{ modelId: 'cat390fl', count: 1, bucketM3: 4.6, loadHeightM: 9.1, jobCond: 'C', swingDeg: 90, conditionId: 'good' }],
  trucks: [{ modelId: 'cat745', count: 6, conditionId: 'good' }], profile: { points: csv, segmentM: 100, loadAreaM: 50, dumpAreaM: 50 },
  ops: { shiftH: 10, shiftsPerDay: 2, daysPerYear: 300, jobEff: 50 / 60, utilization: 0.85, passRule: 'third', loadTimeMethod: 'n', travelModel: 'steady', bunching: 1, brakingDecel: 0.6, massFactor: 1.05, hotRetarderDeratePerC: 0.01, idleLF: 0.15 } });
const st = steady.trucks[0];
console.log(`  steady-state (textbook) haul ${(st.haul.t / 60).toFixed(2)} min, return ${(st.ret.t / 60).toFixed(2)} min`);
if (!(t.haul.t > st.haul.t)) { fails++; console.log('FAIL  simulation should be slower than steady-state (acceleration)'); } else console.log('PASS  simulation slower than steady-state (accounts for acceleration/braking)');

// 11. Truck body fill factor: 745 (26 m³ heaped) with till 1.8 t/m³, 4.6 m³ bucket × 0.9 → volume governs;
//     body fill 0.85 shrinks usable volume to 22.1 m³ → nV = 22.1 / 4.14 = 5.34 and load capped at 22.1 × 1.8 = 39.8 t
{
  const base = { truckIn: { modelId: 'cat745' }, loader: { bucketM3: 4.6, jobCond: 'C', swingDeg: 90, conditionId: 'good' } };
  const mat = { looseTm3: 1.8, fill: 0.9 };
  const ops = { passRule: 'third', loadTimeMethod: 'n', frozenFillMult: 0.9, frozenCycleMult: 1.1 };
  const t745 = TRUCKS.find(x => x.id === 'cat745'), m390 = LOADERS.find(x => x.id === 'cat390fl');
  const full = matchPair(t745, { ...base.truckIn }, { ...base.loader, conditionId: 'good' }, m390, mat, ops);
  const cut = matchPair(t745, { ...base.truckIn, bodyFill: 0.85 }, { ...base.loader }, m390, mat, ops);
  near('body fill 1.0 → passes by volume nV', full.nV, 26.0 / (4.6 * 0.9), 0.01);
  near('body fill 0.85 → passes by volume nV', cut.nV, 26.0 * 0.85 / (4.6 * 0.9), 0.01);
  if (!(cut.loadT <= 26.0 * 0.85 * 1.8 + 1e-9)) { fails++; console.log('FAIL  body fill should cap carried load'); } else console.log('PASS  body fill 0.85 caps carried load at usable volume');
}

// Site conditions & time model
{
  // Sparwood-area latitude: summer solstice ≈ 16.1 h of daylight, winter solstice ≈ 8.2 h
  near('daylight 21 Jun @ 49.7°N', solar('2026-06-21', 49.7, -114.9).dayLenH, 16.1, 0.25);
  near('daylight 21 Dec @ 49.7°N', solar('2026-12-21', 49.7, -114.9).dayLenH, 8.2, 0.25);
  const s = solar('2026-06-21', 49.7, -114.9); // MDT: sunrise ≈ 05:30, sunset ≈ 21:40
  near('sunrise 21 Jun (MDT clock h)', s.sunrise, 5.5, 0.25);
  near('dark hours in 19:00–07:00 night shift, 21 Jun', darkHours(19, 12, s.sunrise, s.sunset), 24 - s.dayLenH, 0.05);
  near('water truck 10 °C', waterTruckStatus(10).eff, 1, 0); near('water truck 2 °C', waterTruckStatus(2).eff, 0.5, 0); near('water truck -1 °C', waterTruckStatus(-1).eff, 0, 0);
  near('clock 19:30', clockToH('19:30'), 19.5, 0);
  const c = siteConditions({ date: '2026-07-15', skyId: 'clear', surfaceId: 'dry', waterTruck: true },
    { shiftStart: '07:00', shiftEnd: '19:00', shiftsPerDay: 2, nonProdMin: 60, jobEffMin: 55, standby: { faceMin: 20, blastMin: 15, relocMin: 10, fuelMin: 15 } });
  near('shift 07–19 length', c.shiftLenH, 12, 0); near('operating time 12 h − 60 min', c.operatingH, 11, 1e-9);
  near('utilization = 1 − 45 min / 660 min', c.utilization, 1 - 45 / 660, 1e-9);
  near('truck util = 1 − 15 / 660', c.truckUtil, 1 - 15 / 660, 1e-9);
  near('July with water truck: no dust', c.dust, 0, 0);
  const w = siteConditions({ date: '2026-01-15', skyId: 'clear', surfaceId: 'dry', waterTruck: true }, { shiftStart: '07:00', shiftEnd: '19:00' });
  near('January: water truck unavailable → frozen-ground dust 0.4', w.dust, 0.4, 0);
  const f = siteConditions({ date: '2026-07-15', skyId: 'fog', surfaceId: 'wet' }, { shiftStart: '07:00', shiftEnd: '19:00' });
  near('fog visibility cap km/h', f.capKmh, 25, 0);
  const dn = siteConditions({ date: '2026-12-15', skyId: 'clear', surfaceId: 'dry' }, { shiftPattern: 'daynight', shiftStart: '07:00', shiftEnd: '19:00', nightStart: '19:00', nightEnd: '05:00', nonProdMin: 60, jobEffMin: 55, standby: { faceMin: 30 } });
  near('day + night 12 h + 10 h scheduled', dn.schedH, 22, 1e-9); near('night shift operating 10 h − 1 h', dn.shifts[1].operatingH, 9, 1e-9);
  near('average operating hours per shift', dn.operatingH, 10, 1e-9); near('utilization weighted: 1 − 2×30 min / 1200 min', dn.utilization, 1 - 60 / 1200, 1e-9);
  near('night shift in December is all dark', dn.shifts[1].darkFrac, 1, 1e-6);
}
// Materials: loose = dig-face / (1 + swell); blasted rock keeps 2.30 into the truck
{
  near('till loose density 2.10/1.30', looseOf(MATERIALS.find(m => m.id === 'till')), 2.1 / 1.3, 1e-9);
  near('blasted rock loose density', looseOf(MATERIALS.find(m => m.id === 'blasted')), 2.3, 1e-9);
}
// Grader maintenance on loose snow (firm road RR 2 → min 4.5 %): dedicated grader keeps 40 % of the penalty
{
  const none = resolveRoad({ roadId: 'firm', surfaceId: 'loosesnow', gradingId: 'none' });
  const ded = resolveRoad({ roadId: 'firm', surfaceId: 'loosesnow', gradingId: 'dedicated' });
  if (!(ded.rr < none.rr && ded.mu > none.mu)) { fails++; console.log(`FAIL  grader should lower RR and raise traction (none ${none.rr}/${none.mu}, dedicated ${ded.rr}/${ded.mu})`); }
  else console.log(`PASS  grader: no grader RR ${none.rr.toFixed(2)} % μ ${none.mu.toFixed(2)} → dedicated RR ${ded.rr.toFixed(2)} % μ ${ded.mu.toFixed(2)}`);
}

// Digging face setup (Komatsu 15A-10 conversion factor) — 390F L GP 3.4 m stick, max dig depth 8.68 m, condition C 32 s
{
  const m390 = LOADERS.find(x => x.id === 'cat390fl');
  const base = { jobCond: 'C', conditionId: 'new', digDepthM: 8.68, stickM: 3.4 };
  near('bench 4.5 m → 52 % → factor 1.0', setupFactor({ ...base, setup: 'bench', benchHeightM: 4.5 }).factor, 1.0, 0);
  near('bench 3.0 m → 35 % → factor 0.9', setupFactor({ ...base, setup: 'bench', benchHeightM: 3.0 }).factor, 0.9, 0);
  near('floor → factor 1.1', setupFactor({ ...base, setup: 'floor' }).factor, 1.1, 0);
  near('no setup → factor 1 (old inputs unchanged)', setupFactor(base).factor, 1, 0);
  const ops = { frozenCycleMult: 1.1 };
  // swing (P&H table, SME Table 10.3-2): production 90° = 0.92, 60° = 1.07, 110° = 0.8433 → cycle × 0.92 / production
  near('bench cycle (swing 60°) = 32 × 0.92 / 1.07', loaderCycleS({ ...base, setup: 'bench', benchHeightM: 4.5 }, m390, ops, false), 32 * 0.92 / 1.07, 1e-6);
  near('floor cycle (swing 110°) = 32 × 0.92 / 0.8433 × 1.1', loaderCycleS({ ...base, setup: 'floor' }, m390, ops, false), 32 * 0.92 / (0.88 - 0.11 / 3) * 1.1, 1e-6);
  near('swing 90° with condition C = handbook cycle', loaderCycleS({ ...base, swingDeg: 90 }, m390, ops, false), 32, 1e-9);
}

// Loading side: single-side counts spot as loader busy time (Excel / MIME 333), double-side does not (Burt & Caccetta)
{
  const mk = side => computeScenario({
    site: { tempC: 10, roadId: 'firm', surfaceId: 'dry', rrOverride: 3, tractionOverride: 0.36, speedLimitKmh: 40, downhillLimitKmh: 30, downhillGradePct: -2 },
    material: { looseTm3: 1.575, fill: 0.95 },
    loaders: [{ modelId: 'cat390fl', count: 1, bucketM3: 5, loadHeightM: 9.1, jobCond: 'C', conditionId: 'good', availability: 1, cycleOverrideS: 30, loadingSide: side }],
    trucks: [{ modelId: 'jd460p', count: 8, conditionId: 'good', availability: 1, bodyFill: 0.9, spotMin: 1.0, dumpMin: 1.067 }],
    profile: { points: csv, segmentM: 250 },
    ops: { shiftH: 11, shiftsPerDay: 1, daysPerYear: 365, jobEff: 1, utilization: 1, passRule: 'third', loadTimeMethod: 'n', travelModel: 'sim', bunching: 1, brakingDecel: 0.6, massFactor: 1.05, hotRetarderDeratePerC: 0.01, idleLF: 0.15 } });
  const s1 = mk('single'), s2 = mk('double');
  near('Excel scenario 1 cycle 23.83 min (same inputs)', s1.trucks[0].ct / 60, 23.83, 0.3);
  near('single-side MF ≈ Excel 1.175', s1.mf, 1.175, 0.02);
  near('double-side MF = 8 × (2.5 + 0.5 × 1.0 spot) / cycle', s2.mf, 8 * (150 + 30) / s2.trucks[0].ct, 1e-9);
  near('single-side loader capacity = load × 60 / 3.5 min', s1.prod.loaderCapTph, s1.trucks[0].loadT * 60 / 3.5, 0.5);
}

// Seasonal schedule (Fording River climate)
{
  const { climateMonth, dayMix, monthsFrom, runSchedule } = await import('../js/season.js');
  const nov = m => climateMonth(10, m);
  near('Nov typical snow days = station median 10', nov(0).sn02, 10, 1e-9);
  near('Nov cautious snow days = P90 16', nov(1).sn02, 16, 1e-9);
  near('Nov optimistic temperature = P90 −3.0 °C', nov(-1).tmean, -3.0, 1e-9);
  near('edited median moves the range: Nov snow 20 → cautious 26', climateMonth(10, 1, { 11: { sn02: 20 } }).sn02, 26, 1e-9);
  const mix = dayMix(nov(0), 30);
  near('day types add up to the month', mix.reduce((a, t) => a + t.days, 0), 30, 1e-9);
  near('months Sep 10 → Jan 21: 5 months', monthsFrom('2026-09-10', '2027-01-21').length, 5, 0);
  near('first month starts on the 10th (21 days)', monthsFrom('2026-09-10', '2027-01-21')[0].days, 21, 0);
  const sch = runSchedule({ start: '2026-09-01', targetT: 45000, workFrac: 1, dayTonnes: () => 1000 });
  near('1000 t/day, 45 000 t from Sep 1 → finishes Oct 15', +sch.finish.date.slice(5).replace('-', ''), 1015, 0);
}

// Rope shovel: dipper limited by its rated payload per pass; Komatsu says 4 passes for a 360 t truck (4100XPC), 5 for the AC-90
{
  const T = TRUCKS.find(t => t.id === 'kom980e5'), S = LOADERS.find(l => l.id === 'ph4100xpc'), S9 = LOADERS.find(l => l.id === 'ph4100ac90');
  const ops = { passRule: 'third', loadTimeMethod: 'n', frozenFillMult: 0.9, frozenCycleMult: 1.1 };
  const mat = { looseTm3: 2.3, fill: 1.0 };
  const p = matchPair(T, {}, { bucketM3: 61.2, maxPassT: 108.9, setup: 'face', jobCond: 'C', conditionId: 'good' }, S, mat, ops);
  near('4100XPC dipper capped at 108.9 t', p.bucketT, 108.9, 1e-9); near('4100XPC → 980E-5: 3.33 raw passes', p.raw, 362.874 / 108.9, 1e-6); near('… 4 passes when rounding up (Komatsu table)', passCount(p.raw, 'up'), 4, 0);
  near('face shovel: no setup factor', setupFactor({ setup: 'face' }).factor, 1, 0);
  const p9 = matchPair(T, {}, { bucketM3: 49, maxPassT: 82, setup: 'face', jobCond: 'C', conditionId: 'good' }, S9, mat, ops);
  near('4100XPC AC-90 → 980E-5: 5 passes', p9.n, 5, 0);
  const g = TRUCKS.find(t => t.id === 'kom930e5');
  const interpRim = (a, v) => { for (let i = 1; i < a.length; i++) if (v <= a[i][0]) { const [x0, y0] = a[i - 1], [x1, y1] = a[i]; return y0 + (y1 - y0) * (v - x0) / (x1 - x0); } return a[a.length - 1][1]; };
  near('930E-5 continuous retarding at 30 km/h (930E-4 chart, Komatsu Ed.32 p.5A-39) ≈ 31 t', g.retarder.find(r => r[0] === 30)[1], 31, 0.6);
  const f7 = TRUCKS.find(t => t.id === 'cat797f');
  near('797F rimpull at 30 km/h (CAT47 p.10-82) ≈ 31 t-force', interpRim(f7.rimpull, 30), 31, 1.5);
  near('797F stall rimpull ≈ 1 530 kN', f7.rimpull[0][1] * 9.80665, 1530, 30);
  near('797F retarding 7th gear at 60 km/h ≈ 19 t (GW × effective grade)', f7.retarder.filter(r => r[0] <= 60).pop()[1], 19, 0.6);
  const k8 = TRUCKS.find(t => t.id === 'kom830e5');
  near('830E rimpull × speed in the power range ≈ 0.88 × 1 778 kW', interpRim(k8.rimpull, 40) * 9.80665 * 40 / 3.6 / 1778, 0.88, 0.06);
}

// Frozen ground (modified Berggren / Stefan) and spring break-up
{
  const fm = frostMaterial(2.1, 9.4);
  near('till 9.4 % moisture: dry density 1.92 t/m³', fm.dry / 1000, 2.1 / 1.094, 1e-6);
  near('… saturation ≈ 62 % (Gs 2.70)', fm.sat, 0.624, 0.005);
  near('… ice bonding (Sr − 0.2)/0.6 ≈ 0.71', fm.strength, 0.707, 0.005);
  near('Kersten worked example: frozen silt, 100 lb/ft³, 15 % → 0.8 BTU/h·ft·°F (silt-clay form)', (0.01 * 10 ** 2.2 + 0.085 * 10 ** 0.8 * 15) * 0.0833, 0.80, 0.02);
  near('dry material → no bonding', frostMaterial(2.1, 0).strength, 0, 0);
  const months = monthsFrom('2026-09-01', '2027-08-31', 12);
  const fr = frostSeries(months, (y, m) => climateMonth(m, 0).tmean, fm);
  const jan = fr[4], mar = fr[6], apr = fr[7], jul = fr[10];
  // dig face: only the last 30 days of frost (block exposed ~30 d, snow cleared) → about 1 m in January at the station
  near('typical year: dig-face frost ≈ 1 m in January (30-day exposed face)', jan.digM, 1.0, 0.25);
  near('… less in March than in January', mar.digM < jan.digM ? 1 : 0, 1, 0);
  const full = frostSeries(months, (y, m) => climateMonth(m, 0).tmean, fm, { exposeDays: 365 });
  near('… whole-season exposure (undisturbed ground) ≈ 2 m by March', full[6].digM, 2.0, 0.4);
  near('… thawed out by late summer', fr[11].digM, 0, 0.05);
  near('… road break-up in the first half of April (days)', apr.breakupDays, 14, 6);
  near('… none in May', fr[8].breakupDays, 0, 0);
  near('… no break-up in July', jul.breakupDays, 0, 0);
  const fe = frostEffect({ setup: 'bench', benchHeightM: 4 }, { frostDepthM: 2, frostStrength: fm.strength }, {});
  near('2 m frost on a 4 m bench → 50 % frozen', fe.share, 0.5, 1e-9);
  near('… cycle × (1 + 0.25 × 0.5 × 0.71)', fe.cycleMult, 1 + 0.25 * 0.5 * fm.strength, 1e-9);
  near('… fill × (1 − 0.15 × 0.5 × 0.71)', fe.fillMult, 1 - 0.15 * 0.5 * fm.strength, 1e-9);
  near('no frost depth → no effect', frostEffect({ setup: 'bench', benchHeightM: 4 }, { frostDepthM: 0, frostStrength: 1 }, {}).cycleMult, 1, 0);
  const mix = dayMix(climateMonth(3, 0), 30, 20), thaw = mix.find(t => t.key === 'thaw');
  const fogA = mix.find(t => t.key === 'fog')?.days || 0; // fog days come out of the same dry days first
  near('break-up days enter the April day mix (20 − fog days)', thaw ? thaw.days : 0, 20 - fogA, 1e-6);
  near('… and the day mix still sums to the month', mix.reduce((a, t) => a + t.days, 0), 30, 1e-6);
}

// SME Mining Engineering Handbook (2011) cross-checks
{
  const { production, expectedRate, passRange, swingProd } = await import('../js/engine.js');
  const { effGrading, GRADING, MATERIALS: MATS } = await import('../js/data/equipment.js');
  // §4.9 Example 3: 11.5 m³ bucket, 2,400 kg/m³, 55 % swell, fill 0.90 → 16.0 t per bucket
  near('SME Ex.3 bucket load (t)', 11.5 * 2400 / 1.55 * 0.9 / 1000, 16.0, 0.05);
  // Example 4: 60 m³ body / (11.5 × 0.85) = 6.14 → 6 passes; 6 × 42 s = 4.20 min; cycle 29.08 min; 6 trucks → MF 0.866
  near('SME Ex.4 passes (rule of thumb)', passCount(60 / (11.5 * 0.85), 'third'), 6, 0);
  near('SME Ex.4 cycle = 4.20 + 15.37 + 1.20 + 7.51 + 0.80 min', 4.20 + 15.37 + 1.20 + 7.51 + 0.80, 29.08, 1e-9);
  near('SME Ex.4 MF = 6 × 4.20 / 29.08 (loader waits 0.65 min)', matchFactor([{ n: 6, ct: 29.08 * 60 }], [{ n: 1 }], [[4.20 * 60]]), 4.20 / 4.85, 0.001);
  // §6.6 Table 6.6-2: 5 trucks at 70 %, loader able to serve 4 → 3.33 operating trucks
  const tr = [{ n: 5, A: 0.7, loadT: 1, ct: 1 }], ld = [{ count: 1, A: 1 }];
  near('SME Table 6.6-2: 5 units at 70 %, 4 operators → 3.33', expectedRate(tr, ld, [[0.25]]), 3.33, 0.01);
  // one excavator at 88 %, 6 trucks at 88 %, balanced: expected output = 0.88 × simple product
  const t6 = [{ n: 6, A: 0.88, loadT: 1, ct: 6 }], l1 = [{ count: 1, A: 0.88 }];
  const pr = production(t6, l1, [[1]], { jobEff: 1, utilization: 1 });
  near('binomial: balanced 1 × 6 fleet at 88 % loses 12 %', pr.availLoss, 0.12, 0.002);
  near('binomial: availability 100 % → no loss', production([{ ...t6[0], A: 1 }], [{ count: 1, A: 1 }], [[1]], { jobEff: 1, utilization: 1 }).availLoss, 0, 1e-12);
  near('pass range rope shovel 3–5', passRange({ cls: 'shovel' })[1], 5, 0);
  near('pass range excavator 4–7', passRange({ cls: 'backhoe' })[0], 4, 0);
  near('swing table 70° = 100 %', swingProd(70), 1.0, 1e-9);
  // grader shortage: coverage 0 → no grader, 0.5 → half way
  const sh = GRADING.find(g => g.id === 'shift');
  near('grader coverage 0 → keep = no grader', effGrading(sh, 0).keep, 1, 1e-9);
  near('grader coverage 0.5 → rrExtra half way 0.3 → 1.0', effGrading(sh, 0.5).rrExtra, 0.65, 1e-9);
  near('grader coverage 1 → unchanged', effGrading(sh, 1).snowClear, sh.snowClear, 0);
  const p2 = GRADING.find(g => g.id === 'plow2'), tw = GRADING.find(g => g.id === 'twice');
  near('grader shortage on full winter program falls back to twice per shift (c = 0)', effGrading(p2, 0, tw).snowClear, tw.snowClear, 1e-9);
  const sc0 = siteConditions({ date: '2026-01-15', skyId: 'clear', surfaceId: 'loosesnow', gradingId: 'none' }, { shiftStart: '07:00', shiftEnd: '19:00' });
  const sc2 = siteConditions({ date: '2026-01-15', skyId: 'clear', surfaceId: 'loosesnow', gradingId: 'plow2' }, { shiftStart: '07:00', shiftEnd: '19:00' });
  near('loose snow, no grader: surface factor 0.96', sc0.surfF, 0.96, 1e-9);
  near('loose snow, full winter program: surface factor 1 − 0.04 × 0.05', sc2.surfF, 0.998, 1e-9);
  near('dry road: no surface loss', siteConditions({ date: '2026-07-15', skyId: 'clear', surfaceId: 'dry', gradingId: 'none' }, {}).surfF, 1, 0);
  const ice0 = resolveRoad({ roadId: 'firm', surfaceId: 'ice', gradingId: 'none' }), ice1 = resolveRoad({ roadId: 'firm', surfaceId: 'ice', gradingId: 'none', crushedRock: true });
  near('crushed rock on ice, no grader: traction 0.55 − 0.43 × 0.7', ice1.mu, 0.55 - 0.43 * 0.7, 1e-9);
  near('no crushed rock: ice traction 0.12', ice0.mu, 0.12, 1e-9);
  near('coal in-situ 1.30 (user), SME swell factor 1.35', MATS.find(m => m.id === 'coal').digTm3, 1.30, 0);
}

// Liebherr R 9600: published pass match 240 t → 4, 300 t → 5, 330 t → 5–6 (HD bucket, 1.8 t/m³, full bucket)
{
  const L = LOADERS.find(x => x.id === 'liebr9600'), b = L.buckets.find(x => x.id === L.defaultBucket), T = { ...TRUCKS.find(x => x.id === 'cat797f'), heapedM3: 999 };
  const p = kg => matchPair(T, { payloadKg: kg }, { modelId: L.id, bucketM3: b.m3, maxPassT: b.maxT, loadHeightM: b.loadHeightM, digDepthM: b.digDepthM, stickM: b.stickM, benchHeightM: b.stickM, setup: 'bench', jobCond: 'C', conditionId: 'new' }, L, { looseTm3: 1.8, fill: 1 }, { passRule: 'burt' });
  near('R 9600 passes, 240 t truck', p(240000).n, 4, 0); near('R 9600 passes, 300 t truck', p(300000).n, 5, 0); near('R 9600 passes, 330 t truck', p(330000).n, 5, 0);
  near('R 9600 payload per pass t', p(300000).bucketT, 67.5, 1e-9);
  const heavy = matchPair(T, { payloadKg: 300000 }, { modelId: L.id, bucketM3: b.m3, maxPassT: b.maxT, setup: 'face', jobCond: 'C', conditionId: 'new' }, L, { looseTm3: 2.3, fill: 1 }, {});
  near('R 9600 dense rock stops at the rated bucket payload', heavy.bucketT, 67.5, 1e-9);
  for (const l of LOADERS.filter(x => x.brand === 'Liebherr')) {
    near(`${l.name}: pass range 4–7`, passRange(l)[1], 7, 0);
    if (l.cls === 'backhoe' && !l.buckets.every(x => x.stickM && x.digDepthM && x.maxT)) { fails++; console.log(`FAIL  ${l.name} bucket rows`); }
  }
  near('rope shovel pass range 3–5', passRange(LOADERS.find(x => x.id === 'ph4100xpc'))[1], 5, 0);
}

// the coal strategic planner loads js/engine.js from this site: these names, fields and this answer must stay
{
  const e = await import('../js/engine.js');
  for (const k of ['computeScenario', 'matchFactor', 'TRUCKS', 'LOADERS', 'MATERIALS']) if (!e[k]) { fails++; console.log(`FAIL  engine.js no longer exports ${k}`); }
  near('planner: known match factor', e.matchFactor([{ n: 10, ct: 1200 }], [{ n: 2 }], [[150]]), 0.625, 1e-9);
  const face = e.LOADERS.find(l => l.id === 'liebr9600fs'), b = face.buckets.find(x => x.id === face.defaultBucket);
  const r = e.computeScenario({
    site: { roadId: 'firm', surfaceId: 'dry', gradingId: 'shift', tempC: 5, speedLimitKmh: 60, downhillLimitKmh: 35, downhillGradePct: -3 },
    material: { looseTm3: 2.3, fill: 0.85 }, trucks: [{ modelId: 'kom930e5', count: 5, conditionId: 'good' }],
    loaders: [{ modelId: face.id, count: 1, bucketM3: b.m3, maxPassT: b.maxT, loadHeightM: b.loadHeightM, setup: 'face', loadingSide: 'single', jobCond: 'C', conditionId: 'good' }],
    profile: { points: [[0, 1000], [1000, 1000], [2000, 1080], [5000, 1080]], segmentM: 100, loadAreaM: 50, dumpAreaM: 50 },
    ops: { jobEff: 1, utilization: 1, truckUtil: 1, condFactor: 1, bunching: 1, shiftH: 12, shiftsPerDay: 2, daysPerYear: 365, passRule: 'third', loadTimeMethod: 'n', travelModel: 'sim', brakingDecel: 0.6, massFactor: 1.05, idleLF: 0.15, hotRetarderDeratePerC: 0.01, firstPassFrac: 0.2, binomialAvail: false },
  });
  const t = r.trucks[0];
  if (!(t.ct > 600 && t.ct < 2400 && t.loadT > 200 && r.lt[0][0] > 60 && t.truck.ratedPayloadKg > 0 && t.pairs[0].n > 0)) { fails++; console.log('FAIL  planner: haul cycle fields', t.ct, t.loadT, r.lt); }
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
