import { TRUCKS, LOADERS, MATERIALS, ROADS, SURFACES, SKY, GRADING, GRADERS, GRADER_ASSUME, SETUPS, setupsFor, TRUCK_CLASSES, LOADER_CLASSES, LOADING_SIDES, CONDITIONS, JOB_CONDITIONS, ROAD_SRC, SOURCES, looseOf } from './data/equipment.js?v=202612031557';
import { siteConditions, hToClock, clockToH } from './conditions.js?v=202612031557';
import { computeScenario, sweepTrucks, production, resolveRoad, profileFromXYZ, byId, interp, setupFactor, swingOf, frostEffect } from './engine.js?v=202612031557';
import { setSystem, getSystem, unit, toDisp, toSI, fmt, fmtU } from './units.js?v=202612031557';
import { renderEquipment, renderMethod } from './docs.js?v=202612031557';
import { initVisual, updateVisual } from './visual.js?v=202612031557';
import { initProfileEditor, openProfileEditor } from './profile-editor.js?v=202612031557';
import { runSchedule, levelLabel, CLIMATE_KEYS, CLIMATE_LABELS, climateMonth, frostMaterial, frostAt, FROST, LAPSE_C_PER_M } from './season.js?v=202612031557';
import { CLIMATE } from './data/equipment.js?v=202612031557';

// ------------------------------------------------------------------ state
const DEFAULTS = {
  site: { date: '', latitude: 49.7, longitude: -114.9, utcOffsetStd: -7, dst: true, tempC: '', skyId: 'clear', roadId: 'firm', surfaceId: 'dry', gradingId: 'shift', waterTruck: true,
    graderModelId: 'cat16m', graderCount: '', roadWidthM: '', graderRoadSharePct: 75, graderAvailPct: 85, crushedRock: true,
    rrOverride: '', tractionOverride: '', speedLimitKmh: 70, downhillLimitKmh: 35, downhillGradePct: -3 },
  materialId: 'till',
  material: { ...pickMat('till') },
  loaders: [{ modelId: 'cat390fl', bucketId: 'sd46', count: 1, jobCond: 'C', setup: 'bench', loadingSide: 'single', benchHeightM: '', swingDeg: '', conditionId: 'good', availabilityPct: '', cycleOverrideS: '', fillOverride: '' }],
  trucks: [{ modelId: 'cat745', count: 6, conditionId: 'good', availabilityPct: '', payloadKg: '', bodyFillPct: '', spotMin: '', dumpMin: '' }],
  target: { volume: '', basis: 'auto' },
  // seasonal schedule: month-by-month weather from the site climate, from the work date (start) to the end date or the target
  season: { on: true, end: '', level: 0, climate: {}, fogStopH: 4, checkDay: false, checkDate: '' },
  profile: { segmentM: 100, loadAreaM: 50, dumpAreaM: 50, reverse: false, points: null, name: '' },
  ops: { shiftPattern: 'daynight', shiftStart: '07:00', shiftEnd: '19:00', nightStart: '19:00', nightEnd: '07:00', shiftsPerDay: 2, daysPerYear: 365, nonProdMin: 60, jobEffMin: 55,
    standby: { faceMin: 20, blastMin: 15, relocMin: 10, fuelMin: 15 }, assumptions: { dustEffLoss: 0.08, dustCapKmh: 40, darkEffLoss: 0.05 }, bunching: 1, passRule: 'third', loadTimeMethod: 'n', travelModel: 'sim', mfUseAvailability: false,
    brakingDecel: 0.6, massFactor: 1.05, idleLF: 0.15, hotRetarderDeratePerC: 0.01, firstPassFrac: 0.2, frostCycleMax: FROST.cycleMax, frostFillMax: FROST.fillMax, frostExposeDays: FROST.exposeDays },
  units: 'si',
  name: '',
};
function pickMat(id) { const m = byId(MATERIALS, id); return { digTm3: m.digTm3, swellPct: m.swellPct, bankTm3: m.bankTm3 ?? '', fill: m.fill, moisturePct: m.moisturePct ?? '', frostOn: !!m.frostOn }; }
const clone = o => JSON.parse(JSON.stringify(o));
let state = load() || clone(DEFAULTS);
let result = null;
const charts = {};

function load() {
  try { const s = localStorage.getItem('mfc-state-v1'); if (s) return migrate(JSON.parse(s)); } catch (e) { /* storage unavailable */ }
  return null;
}
// Bring a saved scenario from an older version up to the current inputs (deep-merges defaults).
function migrate(saved) {
  const d = clone(DEFAULTS);
  const st = Object.assign(d, saved, {
    site: { ...d.site, ...(saved.site || {}) }, material: { ...d.material, ...(saved.material || {}) },
    ops: { ...d.ops, ...(saved.ops || {}), standby: { ...d.ops.standby, ...((saved.ops || {}).standby || {}) }, assumptions: { ...d.ops.assumptions, ...((saved.ops || {}).assumptions || {}) } },
    profile: { ...d.profile, ...(saved.profile || {}) }, target: { ...d.target, ...(saved.target || {}) }, season: { ...d.season, ...(saved.season || {}) },
  });
  st.ops.mfUseAvailability = false; // checkbox removed 2026-12-02: main MF is always nominal, MF with availability shown beside it
  (st.loaders || []).forEach(l => { if (!l.loadingSide) l.loadingSide = 'single'; if (!l.setup) { l.setup = 'bench'; if (+l.swingDeg === 90) l.swingDeg = ''; } if (+l.benchHeightM === 4.5 && !l.benchSet) l.benchHeightM = ''; });
  if (st.material.digTm3 == null && st.material.looseTm3 != null) { // v1: loose density + swell
    const m = byId(MATERIALS, st.materialId);
    if (m && m.blasted) Object.assign(st.material, { digTm3: +st.material.looseTm3, swellPct: 0, bankTm3: m.bankTm3 });
    else st.material.digTm3 = +(st.material.looseTm3 * (1 + (+st.material.swellPct || 0) / 100)).toFixed(3);
  }
  delete st.material.looseTm3;
  // 2026-11-30: the "frozen / cemented" switch became moisture content + frost effect (frozen depth from the season)
  if (st.material.moisturePct === undefined || (saved.material && saved.material.moisturePct === undefined)) {
    const m = byId(MATERIALS, st.materialId) || {};
    st.material.moisturePct = m.moisturePct ?? ''; st.material.frostOn = !!m.frostOn;
    if (saved.material && saved.material.frozen) { st.material.frostOn = true; if (!(+st.material.moisturePct > 0)) st.material.moisturePct = 15; }
  }
  delete st.material.frozen; delete st.ops.frozenFillMult; delete st.ops.frozenCycleMult;
  // 2026-11-27 new defaults: till 2.1 t/m³ in-situ, swell 30 %; site speed limit 70 km/h (old untouched defaults only)
  if (st.materialId === 'till' && +st.material.digTm3 === 2.2 && +st.material.swellPct === 22) Object.assign(st.material, { digTm3: 2.1, swellPct: 30 });
  if (+st.site.speedLimitKmh === 50) st.site.speedLimitKmh = 70;
  if (st.site.weatherId && !(saved.site || {}).surfaceId) st.site.surfaceId = st.site.weatherId;
  delete st.site.weatherId; delete st.site.altitudeM;
  if (saved.ops && saved.ops.shiftH != null && !saved.ops.shiftStart) { st.ops.shiftEnd = hToClock(7 + +saved.ops.shiftH + st.ops.nonProdMin / 60); if (+saved.ops.jobEffMin === 50) st.ops.jobEffMin = 55; }
  delete st.ops.shiftH; delete st.ops.utilizationPct;
  if (!(saved.ops || {}).shiftPattern) { // 2026-11-27: day / night shifts with their own clock times
    const n = Math.round(+st.ops.shiftsPerDay || 1);
    st.ops.shiftPattern = n >= 2 ? 'daynight' : 'day'; st.ops.nightStart = st.ops.shiftEnd;
    const len = ((clockToH(st.ops.shiftEnd) - clockToH(st.ops.shiftStart)) % 24 + 24) % 24 || 24;
    st.ops.nightEnd = hToClock(clockToH(st.ops.shiftEnd) + len);
  }
  st.season.on = true; // 2026-11-27: weather always comes from the season (one-day check is a separate switch)
  return st;
}
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let lastCond = null, lastOps = null;
function matDerived(m = state.material) {
  const def = byId(MATERIALS, state.materialId) || {};
  const loose = looseOf(m), isBlast = !!def.blasted;
  const bank = isBlast && +m.bankTm3 > 0 ? +m.bankTm3 : +m.digTm3;
  return { loose, bank, isBlast, loadFactor: 1 / (1 + (+m.swellPct || 0) / 100) };
}
function setupTag(l) {
  const f = setupFactor(l); if (!f.setup) return '';
  const side = byId(LOADING_SIDES, l.loadingSide || 'single');
  return `${side ? `${esc(side.short)} loading · ` : ''}${esc(f.setup.short)}${f.setup.id === 'bench' ? ` ${fmtU('len', +l.benchHeightM || 0, 1)} (dig depth ${(f.ratio * 100).toFixed(0)} % of ${fmtU('len', l.digDepthM, 2)} max)` : ''} · swing ${swingOf(l)}° · setup factor <b>×${f.factor.toFixed(2)}</b> <small>(Komatsu ${esc(f.row.name)} / ${esc(f.col.name.split(' (')[0])})</small>`;
}
// Target volume → tonnes → working days (at the production rate of the current inputs)
const BASES = [{ id: 'auto', name: 'Auto (LCM for blasted rock / rehandle, BCM otherwise)' }, { id: 'bcm', name: 'Bank volume dug (BCM)' }, { id: 'lcm', name: 'Loose volume (LCM, as in the truck / at the dump)' }];
function targetCalc(r = result, useSeason = true) {
  const t = state.target || {}, md = matDerived(), def = byId(MATERIALS, state.materialId) || {};
  const basis = t.basis === 'bcm' || t.basis === 'lcm' ? t.basis : (def.blasted ? 'lcm' : 'bcm');
  const V = +t.volume || 0;
  if (!V || !r || !r.prod || !(r.prod.dayT > 0)) return { basis, V, ok: false };
  const dens = basis === 'bcm' ? md.bank : md.loose;
  const tonnes = V * dens, workDays = tonnes / r.prod.dayT;
  const calDays = workDays * 365 / (+state.ops.daysPerYear || 365);
  let finish = '';
  const d0 = state.site.date || todayISO();
  const d = new Date(`${d0}T12:00:00Z`); if (!isNaN(d)) { d.setUTCDate(d.getUTCDate() + Math.ceil(calDays)); finish = d.toISOString().slice(0, 10); }
  // truck loads: split the tonnes between truck types in proportion to what each type hauls per hour
  const rates = r.trucks.map(t => t.n * t.A * t.loadT / t.ct), rsum = rates.reduce((a, b) => a + b, 0) || 1;
  const loads = r.trucks.map((t, i) => ({ name: t.truck.name, loadT: t.loadT, n: Math.ceil(tonnes * rates[i] / rsum / t.loadT) }));
  const totalLoads = loads.reduce((a, x) => a + x.n, 0);
  const out = { basis, V, ok: true, dens, tonnes, workDays, calDays, finish, start: d0, bcm: tonnes / md.bank, lcm: tonnes / md.loose, loads, totalLoads, seasonal: false };
  // with the seasonal schedule on, days and finish date come from the month-by-month weather (follows the slider)
  const sr = useSeason && state.season && state.season.on ? seasonResult : null;
  if (sr && sr.rows.length) {
    out.seasonal = true;
    if (sr.finish) { out.workDays = sr.finish.workDays; out.finish = sr.finish.date; out.calDays = (Date.parse(sr.finish.date) - Date.parse(d0)) / 864e5 + 1; }
    else { out.notReached = true; out.finish = 'not reached in the window'; }
  }
  return out;
}
const volU = b => (getSystem() === 'si' ? (b === 'bcm' ? 'BCM' : 'LCM') : (b === 'bcm' ? 'BCY' : 'LCY'));
function targetText(tc = targetCalc()) {
  if (!tc.ok) return tc.V ? '' : 'Enter a target volume to see how many days the fleet needs.';
  return `${fmt('vol', tc.V, 0)} ${volU(tc.basis)} × ${fmt('dens', tc.dens, 2)} ${unit('dens')} = <b>${fmtU('mass', tc.tonnes, 0)}</b> (${fmt('vol', tc.bcm, 0)} ${volU('bcm')} · ${fmt('vol', tc.lcm, 0)} ${volU('lcm')}) → <b>${tc.workDays.toFixed(1)} working days</b> ${tc.seasonal ? '(month-by-month site weather, see the seasonal schedule)' : `at ${fmtU('mass', result.prod.dayT, 0)}/day`} · about ${Math.ceil(tc.calDays)} calendar days at ${state.ops.daysPerYear} working days/year, finishing around <b>${tc.finish}</b> if started ${tc.start}. Truck loads needed: <b>${tc.totalLoads.toLocaleString('en-US')}</b>${tc.loads.length > 1 ? ` (${tc.loads.map(x => `${x.n.toLocaleString('en-US')} × ${esc(x.name)} at ${fmt('mass', x.loadT, 1)} ${unit('mass')}`).join(' + ')})` : ` at ${fmt('mass', tc.loads[0].loadT, 1)} ${unit('mass')} per load`}.`;
}
// Hours per shift for an average truck: where the scheduled time goes (each loss applied once), for every shift of the day.
function waterfall(r = result, c = lastCond) {
  if (!r || !c) return { shifts: [], dayEff: 0 };
  const A = r.avgA || 1;
  const shifts = c.shifts.map(x => {
    const op = x.operatingH, avail = op * A;
    const afterStandby = avail * x.utilization * x.truckUtil;
    const afterDelays = afterStandby * c.jobEff;
    const cond = c.skyF * c.dustF * (c.surfF ?? 1) * (1 - c.assumptions.darkEffLoss * x.darkFrac);
    const eff = afterDelays * cond;
    return { name: x.name, clock: `${hToClock(x.start)}–${hToClock(x.end)}`, dark: x.darkFrac, eff, rows: [
      { key: 'Scheduled shift', h: x.lenH, total: true },
      { key: 'Meetings, planning, shift change', h: -x.nonProdH },
      { key: 'Mechanical downtime (availability)', h: -(op - avail) },
      { key: 'Standby (face clean-up, blasting, relocation, fuelling)', h: -(avail - afterStandby) },
      { key: 'Small operational delays (job efficiency)', h: -(afterStandby - afterDelays) },
      { key: `Weather, road surface, dust & darkness (${(x.darkFrac * 100).toFixed(0)} % in the dark)`, h: -(afterDelays - eff) },
      { key: 'Effective production time', h: eff, total: true },
    ] };
  });
  return { shifts, dayEff: shifts.reduce((a, x) => a + x.eff, 0), schedH: c.schedH };
}
const bcU = () => (getSystem() === 'si' ? 'BCM' : 'BCY'), lcU = () => (getSystem() === 'si' ? 'LCM' : 'LCY');
// Horizontal waterfall: each loss is a red bar hanging from the running total, totals are solid. One block per shift.
const fmtH = h => { const m = Math.round(Math.abs(h) * 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };
function waterfallHTML(wf) {
  if (!wf || !wf.shifts || !wf.shifts.length) return '';
  const top = Math.max(...wf.shifts.map(x => x.rows[0].h)) || 1;
  const block = sh => {
    let run = sh.rows[0].h;
    return sh.rows.map((r, i) => {
      let left, w, cls;
      if (r.total) { left = 0; w = r.h / top * 100; cls = i ? 'wf-end' : 'wf-tot'; run = r.h; }
      else { w = -r.h / top * 100; run += r.h; left = run / top * 100; cls = 'wf-loss'; }
      return `<div class="wf-row"><span class="wf-k">${esc(r.key)}</span><span class="wf-track"><i class="${cls}" style="left:${left.toFixed(2)}%;width:${Math.max(0.3, w).toFixed(2)}%"></i></span><b class="wf-v">${r.total ? '' : '−'}${fmtH(r.h)}</b></div>`;
    }).join('');
  };
  const many = wf.shifts.length > 1;
  return `<div class="wf">${wf.shifts.map(sh => `${many ? `<h5 class="wf-h">${esc(sh.name)} <small>${sh.clock}</small></h5>` : ''}${block(sh)}`).join('')}
    ${many ? `<div class="wf-row wf-day"><span class="wf-k"><b>Effective production time per day</b></span><span class="wf-track"></span><b class="wf-v">${fmtH(wf.dayEff)} of ${fmtH(wf.schedH)}</b></div>` : ''}
    <p class="note">Per shift, averaged over the truck fleet. Each loss is applied once, in this order, in every shift. Darkness is counted from each shift's own clock times.</p></div>`;
}
function save() { try { localStorage.setItem('mfc-state-v1', JSON.stringify(state)); } catch (e) { /* ignore */ } }

const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, p, v) { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null) a[k] = {}; a = a[k]; }); a[ks.at(-1)] = v; }
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const round = (v, d = 3) => (v === '' || v == null || !isFinite(v) ? '' : +(+v).toFixed(d));
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// ------------------------------------------------------------------ static selects
function fillSelect(el, list, val, label = x => x.name) { el.innerHTML = list.map(x => `<option value="${x.id}">${esc(label(x))}</option>`).join(''); if (val != null) el.value = val; }
function initSelects() {
  fillSelect($('#sel-road'), ROADS, state.site.roadId, r => `${r.name} (RR ${r.rr} %, μ ${r.traction})`);
  $$('.sel-surface').forEach(el => fillSelect(el, SURFACES, state.site.surfaceId));
  $$('.sel-sky').forEach(el => fillSelect(el, SKY, state.site.skyId));
  fillSelect($('#sel-grading'), GRADING, state.site.gradingId);
  fillSelect($('#sel-grader'), GRADERS, state.site.graderModelId);
  $$('.sel-target-basis').forEach(el => fillSelect(el, BASES, (state.target || {}).basis || 'auto'));
  $$('.sel-material').forEach(el => fillSelect(el, MATERIALS, state.materialId));
}

// ------------------------------------------------------------------ binding
function decimalsFor(q) { return { len: 1, temp: 1, speed: 1, dens: getSystem() === 'si' ? 3 : 0, decel: 2, mass: 2 }[q] ?? 3; }
function renderBound() {
  $$('[data-bind]').forEach(el => {
    const p = el.dataset.bind, v = getPath(state, p), q = el.dataset.q;
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = q ? round(toDisp(q, v), decimalsFor(q)) : (v ?? '');
  });
  $$('[data-u]').forEach(el => { el.textContent = `(${unit(el.dataset.u)})`; });
  $$('[data-show]').forEach(el => { el.textContent = getPath(state, el.dataset.show); });
}
function onBoundInput(e) {
  const el = e.target; const p = el.dataset.bind; if (!p) return;
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (el.tagName === 'SELECT') v = el.value;
  else if (['date', 'time', 'text'].includes(el.type)) v = el.value;
  else v = el.value === '' ? '' : (el.dataset.q ? toSI(el.dataset.q, el.value) : +el.value);
  setPath(state, p, v);
  if (p.startsWith('loaders.') || p.startsWith('trucks.')) { if (/(modelId|conditionId|setup)$/.test(p)) { normaliseRows(); renderRows(); } }
  if (p === 'site.skyId') { const sky = byId(SKY, v); if (sky && sky.surface) state.site.surfaceId = sky.surface; }
  schedule();
}

// ------------------------------------------------------------------ fleet rows
function normaliseRows() {
  state.loaders.forEach(l => {
    const m = byId(LOADERS, l.modelId); if (!m.buckets.some(b => b.id === l.bucketId)) l.bucketId = m.defaultBucket;
    const ok = setupsFor(m); if (!ok.some(x => x.id === (l.setup || 'bench'))) { l.setup = ok[0].id; l.swingDeg = ''; }
  });
}
// long model lists: grouped by class, then brand
const optGrouped = (list, classes, v, lab = x => x.name) => classes.map(c => {
  const items = list.filter(x => x.cls === c.id); if (!items.length) return '';
  return `<optgroup label="${esc(c.name)}">${items.slice().sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name, 'en', { numeric: true })).map(x => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc(lab(x))}</option>`).join('')}</optgroup>`;
}).join('');
const opt = (list, v, lab = x => x.name) => list.map(x => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc(lab(x))}</option>`).join('');
function renderRows() {
  $('#loader-rows').innerHTML = state.loaders.map((l, i) => {
    const m = byId(LOADERS, l.modelId);
    const cond = byId(CONDITIONS, l.conditionId);
    return `<div class="row"><button class="rm" data-rm="loaders.${i}" title="Remove">×</button><div class="grid">
      <label>Model<select data-bind="loaders.${i}.modelId">${optGrouped(LOADERS, LOADER_CLASSES, l.modelId)}</select></label>
      <label class="span2">Bucket<select data-bind="loaders.${i}.bucketId">${m.buckets.map(b => `<option value="${b.id}" ${b.id === l.bucketId ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}</select></label>
      <label>Number of units<input type="number" min="0" step="1" data-bind="loaders.${i}.count"></label>
      <label class="span2">Job condition<select data-bind="loaders.${i}.jobCond">${opt(JOB_CONDITIONS, l.jobCond)}</select></label>
      <label class="span2">Truck loading<select data-bind="loaders.${i}.loadingSide">${opt(LOADING_SIDES, l.loadingSide || 'single')}</select></label>
      <label class="span2">Digging face setup<select data-bind="loaders.${i}.setup">${opt(setupsFor(m), l.setup || 'bench')}</select></label>
      ${(l.setup || 'bench') === 'bench' ? `<label>Bench height <span class="u" data-u="len">${unit('len')}</span><input type="number" step="0.5" min="0" data-bind="loaders.${i}.benchHeightM" data-q="len" placeholder="${(() => { const b = m.buckets.find(x => x.id === l.bucketId) || m.buckets[0]; return b.stickM ? `= stick ${round(toDisp('len', b.stickM), 2)}` : ''; })()}"></label>` : ''}
      <label>Swing angle <span class="u">°</span><input type="number" step="5" data-bind="loaders.${i}.swingDeg" placeholder="${(byId(SETUPS, l.setup || 'bench') || { swingDeg: 90 }).swingDeg}"></label>
      <label>Machine condition<select data-bind="loaders.${i}.conditionId">${opt(CONDITIONS, l.conditionId)}</select></label>
      <label>Availability <span class="u">%</span><input type="number" step="1" data-bind="loaders.${i}.availabilityPct" placeholder="${Math.round(cond.availability * 100)}"></label>
      <label>Cycle time override <span class="u">s</span><input type="number" step="0.5" data-bind="loaders.${i}.cycleOverrideS" placeholder="auto"></label>
      <label>Fill factor override<input type="number" step="0.01" data-bind="loaders.${i}.fillOverride" placeholder="${state.material.fill}"></label>
    </div><div class="tag" id="ltag-${i}"></div></div>`;
  }).join('');
  $('#truck-rows').innerHTML = state.trucks.map((t, i) => {
    const m = byId(TRUCKS, t.modelId), cond = byId(CONDITIONS, t.conditionId);
    return `<div class="row"><button class="rm" data-rm="trucks.${i}" title="Remove">×</button><div class="grid">
      <label class="span2">Model<select data-bind="trucks.${i}.modelId">${optGrouped(TRUCKS, TRUCK_CLASSES, t.modelId, x => `${x.name} — ${fmtU('kg', x.ratedPayloadKg, 0)}`)}</select></label>
      <label>Number of trucks<input type="number" min="0" step="1" data-bind="trucks.${i}.count"></label>
      <label>Machine condition<select data-bind="trucks.${i}.conditionId">${opt(CONDITIONS, t.conditionId)}</select></label>
      <label>Availability <span class="u">%</span><input type="number" step="1" data-bind="trucks.${i}.availabilityPct" placeholder="${Math.round(cond.availability * 100)}"></label>
      <label>Rated payload <span class="u">(${unit('kg')})</span><input type="number" step="100" data-bind="trucks.${i}.payloadKg" data-q="kg" placeholder="${round(toDisp('kg', m.ratedPayloadKg), 0)}"></label>
      <label>Body fill factor <span class="u">%</span><input type="number" step="1" min="40" max="110" data-bind="trucks.${i}.bodyFillPct" placeholder="100"></label>
      <label>Spot / exchange <span class="u">min</span><input type="number" step="0.05" data-bind="trucks.${i}.spotMin" placeholder="${m.defaults.spotMin}"></label>
      <label>Maneuver + dump <span class="u">min</span><input type="number" step="0.05" data-bind="trucks.${i}.dumpMin" placeholder="${m.defaults.dumpMin}"></label>
    </div><div class="tag">${esc(m.type)} · rated ${fmtU('kg', m.ratedPayloadKg, 0)} · heaped ${fmtU('vol', m.heapedM3, 1)} · empty ${fmtU('kg', m.emptyKg, 0)} · net ${fmtU('power', m.netPowerKw, 0)} · top ${fmtU('speed', m.topSpeedKmh, 0)}${Object.keys(m.estimate).length ? ' · <span class="badge est">some curves estimated</span>' : ''}</div></div>`;
  }).join('');
  renderBound();
}

// ------------------------------------------------------------------ engine input
// Grader fleet vs the maintenance program (planning model, see Method "Haul-road maintenance and graders").
// Blading the whole road once = road length × passes across the width ÷ (blading speed × efficiency).
function graderPlan() {
  const s = state, A = GRADER_ASSUME, prog = byId(GRADING, s.site.gradingId) || GRADING[0];
  const gm = byId(GRADERS, s.site.graderModelId) || GRADERS[1];
  const pts = s.profile.points || [];
  const roadKm = pts.length > 1 ? Math.abs(pts.at(-1)[0] - pts[0][0]) / 1000 : 0;
  const widest = Math.max(0, ...s.trucks.filter(t => +t.count > 0).map(t => byId(TRUCKS, t.modelId)?.widthM || 0));
  const autoW = widest ? A.laneFactor * widest : 25;
  const widthM = +s.site.roadWidthM > 0 ? +s.site.roadWidthM : autoW;
  const effBlade = Math.max(0.5, gm.bladeM * Math.cos(A.angleDeg * Math.PI / 180) - A.overlapM);
  const passes = Math.ceil(widthM / effBlade - 1e-9);
  const kmPerH = A.speedKmh * A.eff / passes;              // km of full-width road bladed per grader operating hour
  const hPerBlading = roadKm / kmPerH;
  let shiftOpH = 11;
  try { shiftOpH = siteConditions(s.site, s.ops).operatingH || 11; } catch (e) { /* default */ }
  const intervalOf = g => g.intervalH === 'shift' ? shiftOpH : g.intervalH === 'half' ? shiftOpH / 2 : +g.intervalH || 0;
  const interval = intervalOf(prog);
  const share = Math.max(0.05, Math.min(1, (+s.site.graderRoadSharePct || 75) / 100));
  const needH = interval > 0 ? hPerBlading / interval : 0;    // grader hours needed per operating hour
  const gAvail = Math.max(0.05, Math.min(1, (+s.site.graderAvailPct || A.availability * 100) / 100));
  const perGrader = gAvail * share;                 // haul-road hours one grader gives per operating hour
  const need = needH / perGrader;
  const recommend = needH > 0 ? Math.max(1, Math.ceil(need - 1e-9)) : 0;
  const countSet = s.site.graderCount !== '' && s.site.graderCount != null;
  const count = countSet ? Math.max(0, +s.site.graderCount || 0) : recommend;
  // too few graders for the chosen program: the crew runs the best program it can do in full, plus part of the step up
  const availH = count * perGrader, pi = GRADING.indexOf(prog);
  const needOf = g => { const iv = intervalOf(g); return iv > 0 ? hPerBlading / iv : 0; };
  // the left-over hours go to the next program up the ladder, so any program above what the fleet can do gives the same road
  let base = GRADING[0], next = prog, coverage = 1;
  if (needH > 0 && availH < needH) {
    for (let i = 0; i < pi; i++) if (needOf(GRADING[i]) <= availH + 1e-9) base = GRADING[i];
    next = GRADING[Math.min(pi, GRADING.indexOf(base) + 1)];
    const nb = needOf(base), nn = needOf(next);
    coverage = nn > nb ? Math.max(0, Math.min(1, (availH - nb) / (nn - nb))) : 1;
  }
  return { prog, base, next, gm, roadKm, widest, widthM, autoW, effBlade, passes, kmPerH, hPerBlading, interval, share, gAvail, need, recommend, count, countSet, coverage };
}
let gPlan = null;
function graderText(r = result) {
  const g = gPlan; if (!g) return '';
  const tkm = r && r.prod ? r.prod.dayT * g.roadKm : 0;
  const head = `${esc(g.gm.name)}: ${g.passes} pass${g.passes > 1 ? 'es' : ''} across a ${fmt('len', g.widthM, 0)} ${unit('len')} running surface${+state.site.roadWidthM > 0 ? '' : ` (3.5 × widest truck ${fmt('len', g.widest, 1)} ${unit('len')})`} → ${fmt('len', g.kmPerH * 1000, 0)} ${unit('len')} of road per hour; whole ${fmt('len', g.roadKm * 1000, 0)} ${unit('len')} haul road = ${g.hPerBlading.toFixed(1)} h.`;
  if (!g.interval) return `${head} No grading program selected.`;
  const cov = g.coverage < 0.995 ? ` <b class="warn-t">Not enough graders for this program</b> — they can fully run "${esc(g.base.name)}" and ${Math.round(g.coverage * 100)} % of the next step "${esc(g.next.name)}", so the road is in between (more RR, less snow cleared than planned). Choosing a heavier program does not change the road until there are more graders.` : ' The program is fully covered.';
  return `${head}<br>"${esc(g.prog.name)}" needs <b>${g.need.toFixed(2)} graders</b> (blade the road every ${g.interval.toFixed(1)} h; ${Math.round(g.gAvail * 100)} % grader availability, ${Math.round(g.share * 100)} % of grader time on the haul road) → <b>recommended ${g.recommend}</b>. ${g.countSet ? `You have ${g.count}.` : `Using ${g.count} (leave blank = recommended).`}${cov}${tkm > 0 ? `<br><small>Check: Long (1968) — 1 grader + water truck per 45,000 t·km of daily haulage → ${(tkm / GRADER_ASSUME.tkmPerGrader).toFixed(1)} for ${Math.round(tkm).toLocaleString('en-US')} t·km/day.</small>` : ''}`;
}

function toEngineInput(siteIn = null, main = !siteIn) {
  const s = state;
  if (!s.site.date) s.site.date = todayISO();
  if (!gPlan) gPlan = graderPlan();
  siteIn = { ...(siteIn || s.site), graderCoverage: gPlan.coverage, graderBaseId: gPlan.base.id, graderTargetId: gPlan.next.id };
  const c = siteConditions(siteIn, s.ops);
  const cap = c.capKmh || Infinity;
  const site = { ...siteIn, tempC: c.tempC, speedLimitKmh: Math.min(+s.site.speedLimitKmh || Infinity, cap), downhillLimitKmh: Math.min(+s.site.downhillLimitKmh || Infinity, cap) };
  delete site.altitudeM;
  const ops = { ...s.ops, jobEff: c.jobEff, utilization: c.utilization, truckUtil: c.truckUtil, condFactor: main ? c.condFactor : 1, shiftH: c.operatingH, shiftsPerDay: c.nShifts };
  if (main) { lastCond = c; lastOps = ops; }
  const fm = frostMat();
  return {
    site,
    material: { looseTm3: looseOf(s.material), fill: s.material.fill, frostDepthM: fm ? (siteIn.frostDepthM != null ? +siteIn.frostDepthM : frostAt(site.date, frostOpts(fm))) : 0, frostStrength: fm ? fm.strength : 0 },
    loaders: s.loaders.map(l => {
      const m = byId(LOADERS, l.modelId), b = m.buckets.find(x => x.id === l.bucketId) || m.buckets[0];
      return { modelId: l.modelId, count: +l.count || 0, bucketM3: b.m3, maxPassT: b.maxT || 0, loadHeightM: b.loadHeightM, digDepthM: b.digDepthM, stickM: b.stickM, setup: l.setup || 'bench', loadingSide: l.loadingSide || 'single', benchHeightM: l.benchHeightM === '' || l.benchHeightM == null ? (b.stickM || 0) : +l.benchHeightM, jobCond: l.jobCond, swingDeg: l.swingDeg === '' || l.swingDeg == null ? null : +l.swingDeg,
        conditionId: l.conditionId, availability: l.availabilityPct === '' ? '' : +l.availabilityPct / 100, cycleOverrideS: l.cycleOverrideS || '', fillOverride: l.fillOverride || '' };
    }),
    trucks: s.trucks.map(t => ({ modelId: t.modelId, count: +t.count || 0, conditionId: t.conditionId, availability: t.availabilityPct === '' ? '' : +t.availabilityPct / 100,
      payloadKg: t.payloadKg === '' || t.payloadKg == null ? null : +t.payloadKg, bodyFill: t.bodyFillPct === '' || t.bodyFillPct == null ? '' : +t.bodyFillPct / 100, spotMin: t.spotMin === '' ? undefined : +t.spotMin, dumpMin: t.dumpMin === '' ? undefined : +t.dumpMin })),
    profile: { ...s.profile, points: s.profile.points },
    ops,
    cond: c,
  };
}

// ------------------------------------------------------------------ compute & render
let timer = null;
function schedule() { clearTimeout(timer); timer = setTimeout(run, 120); }
// frozen-ground inputs: only when the frost effect is ticked and a moisture content is given
function frostMat() { const m = state.material; return m.frostOn && +m.moisturePct > 0 ? frostMaterial(+m.digTm3, +m.moisturePct) : null; }
let lastSiteAlt = null;
const frostP = () => ({ ...FROST, exposeDays: +state.ops.frostExposeDays > 0 ? +state.ops.frostExposeDays : FROST.exposeDays });
const frostOpts = fm => ({ level: state.season.level, overrides: state.season.climate || {}, tAdj: lastSiteAlt != null ? -LAPSE_C_PER_M * (lastSiteAlt - CLIMATE.elevM) : 0, frostMat: fm, frostP: frostP() });
function run() {
  save();
  renderBound();
  const mat = byId(MATERIALS, state.materialId);
  $('#material-note').textContent = mat ? `Source: ${mat.src}${mat.moistureSrc ? ` ${mat.moistureSrc}` : ''}` : '';
  if (!state.profile.points) return;
  let input;
  try {
    gPlan = graderPlan();
    const se = state.season;
    if (!state.site.date) state.site.date = todayISO();
    // one weather day (check mode) or, normally, a dry clear day first; the schedule then picks the reference day
    input = toEngineInput(se.checkDay ? { ...state.site, date: se.checkDate || state.site.date } : { ...state.site, skyId: 'clear', surfaceId: 'dry', tempC: '' }, true);
    result = computeScenario(input); lastSiteAlt = result.siteAlt;
    seasonResult = seasonCalc(); seasonRangeRes = [-1, 1].map(L => seasonCalc(L));
    if (!se.checkDay && seasonResult && seasonResult.rows.length) {
      const ref = dominantDay(seasonResult);
      result = computeScenario(toEngineInput(ref.site, true));
      applySeasonAverage(result, seasonResult, ref);
    }
  } catch (e) { $('#warnings').innerHTML = `<b>Error:</b> ${esc(e.message)}`; console.error(e); return; }
  { const road = result.road;
    $('#road-resolved').innerHTML = `Used${result.season ? ` on the most common day (${esc(byId(SURFACES, result.season.ref.site.surfaceId)?.name.toLowerCase() || '')})` : ''}: RR <b>${road.rr.toFixed(1)} %</b> · traction <b>${road.mu.toFixed(2)}</b>${road.surface && road.surface.note ? `<br><small>${esc(road.surface.note)}</small>` : ''}`; }
  renderProjBar(); renderInfos(); setHdrH(); document.body.classList.toggle('day-only', state.ops.shiftPattern !== 'daynight');
  renderSiteDerived();
  renderTags(); renderKPIs(); renderTables(); renderCharts(); renderProfileSummary();
  renderSeason(); renderSchedule();
  updateVisual(result);
}

// ------------------------------------------------------------------ seasonal schedule
// For every month from the work date: split the days into weather day types (from the site climate), compute the
// production of each day type with the normal engine (same fleet, road and shift), weight by days, and add up.
let seasonResult = null;
function seasonCalc(level = state.season.level) {
  const se = state.season || {};
  if (!se.on || !result) return null;
  const cache = new Map(), tc = targetCalc(result, false);
  const dayTonnes = (t, mo) => {
    const site = { ...state.site, date: `${mo.y}-${String(mo.m + 1).padStart(2, '0')}-15`, tempC: +mo.tempC.toFixed(1), skyId: t.skyId, surfaceId: t.surfaceId, frostDepthM: Math.round((mo.frostDepthM || 0) * 20) / 20 };
    const inp = toEngineInput(site), c = inp.cond;
    // the engine result only depends on sky/surface (speed caps, RR, traction); darkness, dust and visibility go in condFactor
    const key = `${t.skyId}|${t.surfaceId}|${c.capKmh}|${mo.tempC > 30 ? Math.round(mo.tempC) : 0}|${site.frostDepthM}`;
    if (!cache.has(key)) cache.set(key, computeScenario(inp).prod.dayT);
    // dense fog: work stops for part of the day (hours lost of the scheduled hours per day)
    const stop = t.key === 'fog' ? Math.min(1, (+se.fogStopH || 0) / c.schedH) : 0;
    return cache.get(key) * c.condFactor * (1 - stop);
  };
  const out = runSchedule({ start: state.site.date || todayISO(), end: se.end || '', level, overrides: se.climate || {}, targetT: tc.ok ? tc.tonnes : 0,
    workFrac: (+state.ops.daysPerYear || 365) / 365, elevM: result.siteAlt, dayTonnes, frostMat: frostMat(), frostP: frostP() });
  out.level = level; out.tc = tc;
  return out;
}
// The most common weather day over the schedule (by working days): cycle times, speeds and match factor are shown for it.
function dominantDay(sr) {
  const acc = {}; let total = 0;
  sr.rows.forEach(r => r.types.forEach(t => {
    const k = `${t.skyId}|${t.surfaceId}`, w = t.share * r.workDays; total += w;
    const a = acc[k] || (acc[k] = { w: 0, best: -1, t, row: r });
    a.w += w; if (w > a.best) { a.best = w; a.t = t; a.row = r; }
  }));
  const top = Object.values(acc).sort((a, b) => b.w - a.w)[0], r = top.row;
  return { site: { ...state.site, skyId: top.t.skyId, surfaceId: top.t.surfaceId, tempC: +r.tempC.toFixed(1), date: `${r.y}-${String(r.m + 1).padStart(2, '0')}-15`, frostDepthM: r.frost ? r.frost.digM : 0 },
    label: top.t.label, month: `${MON[r.m]} ${r.y}`, tempC: r.tempC, share: total > 0 ? top.w / total : 1 };
}
// Production figures become the average per working day over the schedule (all day types, all months).
function applySeasonAverage(r, sr, ref) {
  const wd = sr.rows.reduce((s, x) => s + x.workDays, 0);
  if (!(wd > 0) || !(r.prod.dayT > 0)) return;
  const avg = sr.total / wd, f = avg / r.prod.dayT, last = sr.rows.at(-1);
  r.prodRef = r.prod;
  r.prod = { ...r.prod, tph: r.prod.tph * f, shiftT: r.prod.shiftT * f, dayT: avg, yearT: r.prod.yearT * f };
  const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  r.season = { f, ref, wd, from: iso(sr.rows[0].y, sr.rows[0].m, sr.rows[0].from), to: sr.finish ? sr.finish.date : iso(last.y, last.m, last.from + last.days - 1) };
}
// Text for the weather used: season (with the reference day) or the one checked day
function weatherLabel(r = result) {
  if (r && r.season) return `season weather · cycle shown for the most common day: ${r.season.ref.label.toLowerCase()}`;
  return `one day: ${byId(SKY, state.site.skyId)?.name || ''}, ${(byId(SURFACES, state.site.surfaceId)?.name || '').toLowerCase()} road`;
}
// Hover ⓘ tables: what each grader / road type / water-truck option does in the model
function infoHTML(kind) {
  let body = '';
  if (kind === 'grading') {
    body = `<b>Grader maintenance in the model</b><table><tr><th>Option</th><th>Snow penalty removed</th><th>Snow speed cap</th><th>Mud / wet penalty kept</th><th>Extra RR</th><th>Whole road bladed every</th></tr>${GRADING.map(g => `<tr${g.id === state.site.gradingId ? ' class="sel"' : ''}><td>${esc(g.name)}</td><td>${Math.round(g.snowClear * 100)} % <small>(ice ${Math.round(g.snowClear * 50)} %)</small></td><td>× ${(1 + 0.6 * g.snowClear).toFixed(2)}</td><td>${Math.round(g.keep * 100)} %</td><td>+${g.rrExtra} %</td><td>${g.intervalH === 'shift' ? 'shift' : g.intervalH === 'half' ? '½ shift' : g.intervalH ? g.intervalH + ' h' : '—'}</td></tr>`).join('')}</table>
      <small>Snow penalty = extra rolling resistance and lost traction on packed / loose snow. Snow speed caps (packed 40, loose 30, ice 25 km/h) are raised by the factor shown. Planning estimates. With a grader model and number entered, a fleet that cannot keep up runs the best lower program fully and only part of the step up. Graders do the snow work (no plow trucks). Crushed rock from a scraper is a separate tick box: it works whatever the number of graders and, on packed snow and ice, removes a further 30 % of the traction penalty and raises the speed cap × 1.1. Snow, ice, mud and break-up roads also cost 2–4 % production (road edges and berms hard to see), removed by grading in the same share.</small>`;
  } else if (kind === 'road') {
    body = `<b>Road type (dry, base values)</b><table><tr><th>Road</th><th>RR</th><th>Traction μ</th></tr>${ROADS.map(r => `<tr${r.id === state.site.roadId ? ' class="sel"' : ''}><td>${esc(r.name)}</td><td>${r.rr} %</td><td>${r.traction}</td></tr>`).join('')}</table><small>${esc(ROAD_SRC)} Weather and snow add to these month by month.</small>`;
  } else if (kind === 'water') {
    body = `<b>Water truck (dust control)</b><table><tr><th>Day's mean temperature</th><th>Water truck</th></tr><tr><td>above 3 °C</td><td>works all shift → no dust</td></tr><tr><td>0 to 3 °C</td><td>daytime only (night frost) → half the dust</td></tr><tr><td>0 °C or colder</td><td>not used (water would freeze); frozen road → light dust only</td></tr></table>
      <small>Without water on a dry road: dust costs ${Math.round((state.ops.assumptions.dustEffLoss || 0) * 100)} % efficiency and, when heavy, a ${state.ops.assumptions.dustCapKmh} km/h speed cap.</small>`;
  }
  return `<span class="info" tabindex="0" aria-label="What the options mean">ⓘ<span class="info-tip">${body}</span></span>`;
}
function renderInfos() { $$('[data-info]').forEach(el => { el.innerHTML = infoHTML(el.dataset.info); }); }
function shiftSummary() {
  const o = state.ops;
  return o.shiftPattern === 'daynight' ? `day ${esc(o.shiftStart)}–${esc(o.shiftEnd)}, night ${esc(o.nightStart)}–${esc(o.nightEnd)}` : `day ${esc(o.shiftStart)}–${esc(o.shiftEnd)}`;
}
function renderProjBar() {
  const md = matDerived(), st = state, r = result;
  const m = $('#pb-material'); if (m) m.innerHTML = `<b>${esc(byId(MATERIALS, st.materialId)?.name || 'Material')}</b><small>${fmt('dens', md.loose, 2)} ${unit('dens')} in the truck</small>`;
  const sh = $('#pb-shift'); if (sh) sh.innerHTML = `<b>Work hours</b><small>${shiftSummary()} · ${st.ops.daysPerYear} d/yr</small>`;
  const day = $('#pb-day'); if (day) day.hidden = !st.season.checkDay;
  const nm = $('#scn-name'); if (nm) nm.placeholder = autoName();
  const s = $('#pb-status'); if (!s || !r) return;
  const lvl = esc(levelLabel(st.season.level));
  if (r.season) {
    const x = r.season;
    s.innerHTML = `<b>${lvl}.</b> Production figures = average per working day from ${x.from} to ${x.to} with the month-by-month weather. Cycle times, speeds and match factor are shown for the most common day: <b>${esc(x.ref.label)}</b> (${x.ref.month}, ${fmt('temp', x.ref.tempC, 0)} ${unit('temp')}, ${(x.ref.share * 100).toFixed(0)} % of working days).`;
  } else if (st.season.checkDay) {
    const c = lastCond;
    s.innerHTML = `<b>Checking one weather day</b> (${esc(st.season.checkDate || st.site.date)}${c ? `, ${fmt('temp', c.tempC, 0)} ${unit('temp')}` : ''}): all results except the target finish date use this day. The target finish date still uses the month-by-month weather (${lvl.toLowerCase()}).`;
  } else s.innerHTML = lvl;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// optimistic and cautious ends of the slider (computed once per run)
let seasonRangeRes = null;
const seasonRange = () => seasonRangeRes;
function seasonHTML(sr = seasonResult) {
  const se = state.season || {};
  if (!se.on) return '<p class="muted">Seasonal schedule is off. Turn it on to see production month by month with the site weather.</p>';
  if (!sr || !sr.rows.length) return '<p class="muted">Set a work (start) date to see the month-by-month schedule.</p>';
  const md = matDerived(), tc = sr.tc, basis = tc.basis || 'bcm', dens = basis === 'bcm' ? md.bank : md.loose;
  const vol = t => fmt('vol', t / dens, 0);
  const rng = seasonRange();
  const maxT = Math.max(...sr.rows.map(r => r.perDay), 1);
  const typeCol = { fog: '#7d6aa8', heavy: 'var(--blue)', light: '#8fb3d9', rain: '#5aa0a0', packed: '#b9c4cf', dry: 'var(--accent)' };
  const rows = sr.rows.map(r => {
    const mix = r.types.map(t => `<span style="flex:${t.share};background:${typeCol[t.key]}" title="${esc(t.label)}: ${t.days.toFixed(1)} days, ${fmtU('mass', t.dayT, 0)}/day"></span>`).join('');
    return `<tr><td>${MON[r.m]} ${r.y}${r.from > 1 || r.partial || r.to < r.dim ? ` <small class="muted">(${r.partial ? `to day ${r.from + r.days - 1}` : `${r.from}–${r.to}`})</small>` : ''}</td>
      <td>${fmt('temp', r.tempC, 0)}</td><td>${r.c.sn02.toFixed(0)}</td><td>${r.c.sn5.toFixed(0)}</td><td>${(r.c.pr02 - Math.min(r.c.pr02, r.c.sn02)).toFixed(0)}</td><td>${(r.c.fog || 0).toFixed(1)}</td>
      <td><div class="stack mini">${mix}</div></td>
      <td><span class="sbar"><i style="width:${(r.perDay / maxT * 100).toFixed(1)}%"></i></span> ${fmt('mass', r.perDay, 0)}</td>
      <td>${r.workDays.toFixed(1)}</td><td>${vol(r.monthT)}</td><td><b>${vol(r.cum)}</b></td></tr>`;
  }).join('');
  const legend = Object.entries({ fog: 'Dense fog', heavy: 'Heavy snow (storm ≥ 5 cm)', light: 'Light snowfall', rain: 'Rain', packed: 'Dry, snow-packed road', dry: 'Dry' }).map(([k, v]) => `<span><i style="background:${typeCol[k]}"></i>${v}</span>`).join('');
  const fin = sr.finish ? `Finishes around <b>${sr.finish.date}</b> (${sr.finish.workDays.toFixed(0)} working days)` : tc.ok ? `<b>Target not reached</b> by ${se.end || 'the end of the 3-year window'} — ${vol(sr.total)} of ${fmt('vol', tc.V, 0)} ${volU(basis)} done` : `${vol(sr.total)} ${volU(basis)} by ${se.end || 'the end of the window'} (enter a target volume to get a finish date)`;
  const span = rng && rng.every(x => x && x.finish) ? ` · range ${rng[0].finish.date} (optimistic) to ${rng[1].finish.date} (cautious)` : '';
  return `<p class="season-head">${fin}${span}<br><small class="muted">${esc(levelLabel(se.level))} · temperatures corrected from the station (${CLIMATE.elevM} m) to the haul road (${fmt('len', result.siteAlt, 0)} ${unit('len')}): ${sr.tAdj >= 0 ? '+' : ''}${sr.tAdj.toFixed(1)} °C</small></p>
    <div class="tblwrap"><table class="tbl season-tbl"><thead><tr><th>Month</th><th>Temp ${unit('temp')}</th><th>Snow days</th><th>Heavy-snow days</th><th>Rain days</th><th>Fog days</th><th>Weather mix</th><th>${unit('mass')} per working day</th><th>Working days</th><th>${volU(basis)} this month</th><th>Cumulative</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${seasonChart(sr, dens, basis)}
    <div class="stack-legend">${legend}</div>`;
}
// Cumulative volume vs date (inline SVG): the chosen level, plus the optimistic/cautious ends as a band
function seasonChart(sr, dens, basis) {
  const rng = seasonRange() || [], all = [sr, ...rng].filter(Boolean);
  const W = 760, H = 220, PL = 64, PR = 16, PT = 14, PB = 30;
  const pts = x => { const p = [[x.rows[0] ? Date.UTC(x.rows[0].y, x.rows[0].m, x.rows[0].from) : 0, 0]]; x.rows.forEach(r => p.push([Date.UTC(r.y, r.m, r.from + r.days), r.cum])); return p; };
  const series = all.map(pts), t0 = series[0][0][0], t1 = Math.max(...series.map(s => s.at(-1)[0])), yMax = Math.max(sr.tc.ok ? sr.tc.tonnes : 0, ...series.map(s => s.at(-1)[1])) * 1.05 || 1;
  const X = t => PL + (t - t0) / Math.max(1, t1 - t0) * (W - PL - PR), Y = v => H - PB - v / yMax * (H - PT - PB);
  const path = s => s.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  let grid = '';
  for (let k = 0; k <= 4; k++) { const v = yMax / 1.05 * k / 4; grid += `<line x1="${PL}" x2="${W - PR}" y1="${Y(v)}" y2="${Y(v)}" class="pg"/><text x="${PL - 6}" y="${Y(v) + 4}" text-anchor="end" class="pt">${fmt('vol', v / dens / 1000, 0)}k</text>`; }
  // x-axis: start date on the left, finish (or end) date of the chosen level on the right, a few months in between
  const iso = t => new Date(t).toISOString().slice(0, 10), tEnd = series[0].at(-1)[0], xEnd = X(tEnd);
  const months = sr.rows.map(r => Date.UTC(r.y, r.m, 1)).filter(t => X(t) > PL + 70 && X(t) < xEnd - 70);
  const step = Math.max(1, Math.ceil(months.length / 4));
  months.forEach((t, k) => { const x = X(t); grid += `<line x1="${x}" x2="${x}" y1="${PT}" y2="${H - PB}" class="pg"/>${k % step === 0 ? `<text x="${x}" y="${H - PB + 16}" class="pt" text-anchor="middle">${MON[new Date(t).getUTCMonth()]}</text>` : ''}`; });
  grid += `<text x="${PL}" y="${H - PB + 16}" class="pt pdate">${iso(t0)}</text><line x1="${xEnd}" x2="${xEnd}" y1="${PT}" y2="${H - PB}" class="pfinish"/><text x="${xEnd}" y="${H - PB + 16}" class="pt pdate" text-anchor="${xEnd > W - PR - 40 ? 'end' : 'middle'}">${sr.finish ? 'finish ' : ''}${iso(tEnd - 864e5)}</text>`;
  const tgt = sr.tc.ok ? `<line x1="${PL}" x2="${W - PR}" y1="${Y(sr.tc.tonnes)}" y2="${Y(sr.tc.tonnes)}" class="ptarget"/><text x="${W - PR - 4}" y="${Y(sr.tc.tonnes) - 5}" text-anchor="end" class="pt">target</text>` : '';
  return `<svg class="season-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative volume by date">${grid}${tgt}
    ${rng.filter(Boolean).map(x => `<path d="${path(pts(x))}" class="pband"/>`).join('')}<path d="${path(series[0])}" class="pmain"/>
    <text x="14" y="${(PT + H - PB) / 2}" class="pt" transform="rotate(-90 14 ${(PT + H - PB) / 2})" text-anchor="middle">cumulative k ${volU(basis)}</text></svg>
    <p class="note">Solid line: the chosen weather level. Dashed lines: optimistic and cautious ends of the slider.</p>`;
}
function renderSeason() {
  const html = seasonHTML();
  ['#season-out', '#v-season-out'].forEach(id => { const el = $(id); if (el) el.innerHTML = html; });
  const lab = levelLabel(state.season.level);
  $$('.season-level-lbl').forEach(x => { x.textContent = lab; });
}
// Editable monthly climate table (blank = station median); the P10–P90 spread moves with an edited value
function renderClimateTable() {
  const el = $('#climate-rows'); if (!el) return;
  el.innerHTML = CLIMATE.months.map((row, m) => `<tr><td>${MON[m]}</td>${CLIMATE_KEYS.map(k => `<td><input type="number" step="${k === 'tmean' ? 0.5 : 1}" data-bind="season.climate.${m + 1}.${k}" placeholder="${row[k][1]}" title="Station record: P10 ${row[k][0]}, median ${row[k][1]}, P90 ${row[k][2]}"></td>`).join('')}</tr>`).join('');
  $('#climate-head').innerHTML = `<th>Month</th>${CLIMATE_KEYS.map(k => `<th>${esc(CLIMATE_LABELS[k])}</th>`).join('')}`;
}

function renderTags() {
  const active = state.loaders.map((x, i) => (+x.count > 0 ? i : -1)).filter(i => i >= 0);
  state.loaders.forEach((x, i) => { const el = $(`#ltag-${i}`); if (el && !(+x.count > 0)) el.textContent = 'Not in use (0 units).'; });
  result.loaders.forEach((l, j) => {
    const tc = result.trucks[0]?.pairs[j]?.tc;
    const el = $(`#ltag-${active[j]}`);
    if (el) el.innerHTML = `${l.model.electric ? 'Electric drive (no diesel)' : `Net ${fmtU('power', l.model.netPowerKw, 0)}`} · ${l.model.cls === 'shovel' ? 'dipper' : 'bucket'} ${fmtU('vol', l.bucketM3, 1)} · max loading height ${fmtU('len', l.loadHeightM, 1)} · ${setupTag(l)} · cycle used <b>${tc ? tc.toFixed(1) : '—'} s</b> · availability ${(l.A * 100).toFixed(0)} %${Object.keys(l.model.estimate).length ? ' · <span class="badge est">cycle times are handbook estimates</span>' : ''}`;
  });
}

function mfMessage(mf) {
  if (!mf) return ['—', ''];
  if (mf < 0.85) return ['Under-trucked', 'Loaders wait for trucks. Loader efficiency ≈ MF; trucks work at 100 %.'];
  if (mf < 0.98) return ['Slightly under-trucked', 'Usually the lowest-cost zone for mining fleets (Burt & Caccetta).'];
  if (mf <= 1.05) return ['Balanced', 'Truck arrival rate ≈ loader service rate. Real fleets lose a little to bunching.'];
  if (mf <= 1.2) return ['Slightly over-trucked', 'Loaders at 100 %; trucks queue at the loader.'];
  return ['Over-trucked', 'Trucks queue. Truck efficiency ≈ 1 / MF.'];
}
function renderKPIs() {
  const r = result, mf = r.mf;
  const [t, m] = mfMessage(mf);
  $('#mf-val').textContent = mf ? mf.toFixed(2) : '—';
  $('#mf-msg').innerHTML = `<b>${t}</b> — ${m}<br><small>Nominal ${r.mfNominal.toFixed(2)} · on available units ${r.mfAvail.toFixed(2)}</small>`;
  $('#mf-pin').style.left = `${Math.max(0, Math.min(100, (mf - 0.5) * 100))}%`;
  $('#k-tph').textContent = fmtU('rate', r.prod.tph, 0);
  $('#k-tph-sub').innerHTML = `${r.season ? 'season average · ' : ''}${fmtU('mass', r.prod.dayT, 0)} / day · bottleneck: ${r.prod.bottleneck}`;
  $('#k-need').textContent = r.trucksForMF1 ? r.trucksForMF1.toFixed(1) : '—';
  const N = r.trucks.reduce((s, t) => s + t.n, 0);
  $('#k-need-sub').innerHTML = `now ${N} · incl. availability: <b>${Math.ceil(r.trucksForMF1WithAvail || 0)}</b> to deploy`;
  $('#k-fuel').textContent = `${fmt('fuelpm', r.fuel.lPerT, 3)} ${unit('fuelpm')}`;
  $('#k-fuel-sub').textContent = `${fmt('co2pm', r.fuel.co2KgPerT, 2)} ${unit('co2pm')} CO₂ · fleet ${fmt('fuel', r.fuel.truckLph + r.fuel.loaderLph, 0)} ${unit('fuel')}/h`;
  const w = r.warnings;
  $('#warnings').innerHTML = w.length ? `<b>Check ${w.length} item${w.length > 1 ? 's' : ''}</b><ul>${w.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
}

const min = s => (s / 60).toFixed(2);
function renderTables() {
  const r = result;
  let rows = r.trucks.map(t => {
    const tph = t.loadT / t.ct * 3600 * lastOps.jobEff * lastOps.utilization * lastOps.truckUtil * lastOps.condFactor * t.A;
    return `<tr><td>${esc(t.truck.name)}</td><td>${t.n}</td><td>${(t.A * 100).toFixed(0)} %</td><td>${fmt('mass', t.loadT, 1)}</td><td>${min(t.spotS)}</td><td>${min(t.loadTimeS)}</td><td>${min(t.haul.t)}</td><td>${min(t.dumpS)}</td><td>${min(t.ret.t)}</td><td><b>${min(t.ct)}</b></td><td>${fmt('rate', tph, 0)}</td><td>${fmt('fuel', t.fuelL / t.ct * 3600, 0)}</td></tr>`;
  }).join('');
  $('#tbl-trucks').innerHTML = `<thead><tr><th>Truck</th><th>No.</th><th>Avail.</th><th>Load (${unit('mass')})</th><th>Spot</th><th>Load</th><th>Haul</th><th>Dump</th><th>Return</th><th>Cycle (min)</th><th>${unit('rate')} / truck</th><th>Fuel ${unit('fuel')}/h</th></tr></thead><tbody>${rows}</tbody>`;
  rows = '';
  r.trucks.forEach(t => t.pairs.forEach((p, j) => {
    const L = r.loaders[j];
    rows += `<tr><td>${esc(t.truck.name)} × ${esc(L.model.name)}</td><td>${fmt('mass', p.bucketT, 2)}</td><td>${p.raw.toFixed(2)} <small>(${p.governs})</small></td><td><b>${(+p.n).toFixed(state.ops.passRule === 'exact' ? 2 : 0)}</b></td><td>${fmt('mass', p.loadT, 1)}</td>
      <td><span class="pill ${p.overloadPct > 10 ? 'bad' : ''}">${(100 + p.overloadPct).toFixed(0)} %</span></td><td>${p.volFillPct.toFixed(0)} %</td><td>${p.tc.toFixed(1)}</td><td>${p.loadTimeS.toFixed(0)}</td><td><span class="pill ${p.heightOk ? 'ok' : 'bad'}">${p.heightOk ? 'OK' : 'low'}</span></td></tr>`;
  }));
  $('#tbl-pairs').innerHTML = `<thead><tr><th>Pair</th><th>Bucket (${unit('mass')})</th><th>Raw passes</th><th>Passes</th><th>Load (${unit('mass')})</th><th>% rated</th><th>Heaped body used</th><th>Cycle (s)</th><th>Load time (s)</th><th>Height</th></tr></thead><tbody>${rows}</tbody>`;

  const p = r.prod, md = matDerived(), tgt = targetCalc(r);
  const rise = r.segs.reduce((s, x) => s + Math.max(0, x.z1 - x.z0), 0), fall = r.segs.reduce((s, x) => s + Math.max(0, x.z0 - x.z1), 0);
  const kv = [
    [r.season ? 'Production (season average)' : 'Production (operating)', fmtU('rate', p.tph, 0)], ['Per shift', fmtU('mass', p.shiftT, 0)], ['Per day', fmtU('mass', p.dayT, 0)], ['Per year', fmtU('mass', p.yearT / 1e6, 2).replace(unit('mass'), `M ${unit('mass')}`)],
    ['Bank volume dug', `${fmt('vol', p.tph / md.bank, 0)} ${bcU()}/h · ${fmt('vol', p.shiftT / md.bank, 0)} per shift`], ['Loose volume at dump', `${fmt('vol', p.tph / md.loose, 0)} ${lcU()}/h · ${fmt('vol', p.shiftT / md.loose, 0)} per shift`], ['Lost because breakdowns do not line up', `${((p.availLoss || 0) * 100).toFixed(1)} % (binomial availability)`], ['Truck capacity (theoretical)', fmtU('rate', p.truckCapTph, 0)], ['Loader capacity (theoretical)', fmtU('rate', p.loaderCapTph, 0)],
    ['Loader efficiency', `${(p.loaderEff * 100).toFixed(0)} %`], ['Truck efficiency', `${(p.truckEff * 100).toFixed(0)} %`], ['One-way haul', fmtU('len', r.totalHaulM, 0)],
    ['Climb / descent (loaded)', `${fmt('len', rise, 0)} / ${fmt('len', fall, 0)} ${unit('len')}`], ['Rolling resistance · traction', `${r.road.rr.toFixed(1)} % · ${r.road.mu.toFixed(2)}`],
    ...(tgt.ok ? [['Target', `${fmt('vol', tgt.V, 0)} ${volU(tgt.basis)}`], ['Working days to finish', `${tgt.workDays.toFixed(1)} d (≈ ${tgt.finish})`], ['Truck loads needed', tgt.totalLoads.toLocaleString('en-US')]] : []),
  ];
  $('#prod-kv').innerHTML = kv.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  const wf = $('#time-wf'); if (wf) wf.innerHTML = waterfallHTML(waterfall());
}

function chartColors() { return { ink: css('--ink'), muted: css('--muted'), line: css('--line'), accent: css('--accent'), blue: css('--blue'), good: css('--good'), warn: css('--warn'), bad: css('--bad') }; }
function mkChart(id, cfg) {
  if (!window.Chart) return;
  if (charts[id]) { charts[id].destroy(); }
  const c = chartColors();
  Chart.defaults.color = c.muted; Chart.defaults.borderColor = c.line; Chart.defaults.font.family = "'IBM Plex Sans', system-ui, sans-serif";
  charts[id] = new Chart(document.getElementById(id), cfg);
}
function renderCharts() {
  const r = result, c = chartColors();
  // cycle breakdown
  const parts = [['Spot', 'spotS', c.muted], ['Load', 'loadTimeS', c.accent], ['Haul (loaded)', h => h.haul.t, c.bad], ['Dump', 'dumpS', c.ink], ['Return (empty)', h => h.ret.t, c.blue]];
  mkChart('chart-cycle', { type: 'bar', data: { labels: r.trucks.map(t => `${t.truck.name} ×${t.n}`), datasets: parts.map(([lab, k, col]) => ({ label: lab, data: r.trucks.map(t => (typeof k === 'function' ? k(t) : t[k]) / 60), backgroundColor: col, borderRadius: 3 })) },
    options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: x => `${x.dataset.label}: ${x.raw.toFixed(2)} min` } } }, scales: { x: { stacked: true, title: { display: true, text: 'minutes' } }, y: { stacked: true } } } });
  // speed along road
  const sel = $('#sel-speed-truck');
  const prev = sel.value; sel.innerHTML = r.trucks.map((t, i) => `<option value="${i}">${esc(t.truck.name)}</option>`).join(''); if (prev && +prev < r.trucks.length) sel.value = prev;
  const T = r.trucks[+sel.value || 0];
  if (T) {
    const off = Math.min(...r.segs.map(s => s.x0));
    const X = s => toDisp('len', s.x0 + s.len / 2 - off);
    mkChart('chart-speed', { data: { datasets: [
      { type: 'line', label: `Elevation (${unit('len')})`, data: r.segs.map(s => ({ x: X(s), y: toDisp('len', (s.z0 + s.z1) / 2) })), yAxisID: 'z', borderColor: c.muted, backgroundColor: c.line, fill: 'start', pointRadius: 0, borderWidth: 1.5, order: 3 },
      { type: 'line', label: `Loaded speed (${unit('speed')})`, data: T.haul.segs.map(s => ({ x: X(s), y: toDisp('speed', s.vAvg) })), yAxisID: 'v', borderColor: c.bad, pointRadius: 0, borderWidth: 2, stepped: 'middle', order: 1 },
      { type: 'line', label: `Empty speed (${unit('speed')})`, data: T.ret.segs.map(s => ({ x: X(s), y: toDisp('speed', s.vAvg) })).sort((a, b) => a.x - b.x), yAxisID: 'v', borderColor: c.blue, pointRadius: 0, borderWidth: 2, stepped: 'middle', order: 2 },
    ] }, options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } },
      scales: { x: { type: 'linear', title: { display: true, text: `distance from loading point (${unit('len')})` } }, v: { position: 'left', beginAtZero: true, title: { display: true, text: unit('speed') } }, z: { position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: `elevation (${unit('len')})` } } } } });
    const segRows = T.haul.segs.map((s, i) => {
      const e = T.ret.segs[T.ret.segs.length - 1 - i];
      return `<tr><td>${i + 1} <small>${s.zone === 'haul road' ? '' : s.zone}</small></td><td>${fmt('len', s.x0 - off, 0)}–${fmt('len', s.x0 - off + s.len, 0)}</td><td>${s.grade.toFixed(1)} %</td><td>${fmt('speed', s.vAvg, 1)}</td><td><small>${s.reason}</small></td><td>${s.t.toFixed(0)}</td><td>${e ? fmt('speed', e.vAvg, 1) : ''}</td><td><small>${e ? e.reason : ''}</small></td><td>${e ? e.t.toFixed(0) : ''}</td></tr>`;
    }).join('');
    $('#tbl-segs').innerHTML = `<thead><tr><th>#</th><th>From–to (${unit('len')})</th><th>Grade (loaded dir.)</th><th>Loaded ${unit('speed')}</th><th>Limit</th><th>Time s</th><th>Empty ${unit('speed')}</th><th>Limit</th><th>Time s</th></tr></thead><tbody>${segRows}</tbody>`;
  }
  // sweep
  const sw = $('#sel-sweep'); const pv = sw.value;
  sw.innerHTML = r.trucks.map((t, i) => `<option value="${i}">number of ${esc(t.truck.name)}</option>`).join(''); if (pv && +pv < r.trucks.length) sw.value = pv;
  const k = +sw.value || 0;
  if (r.trucks[k]) {
    const maxN = Math.max(10, Math.ceil(r.trucks[k].n * 2.2), Math.ceil(r.trucksForMF1 * 1.6));
    const data = sweepTrucks(r, lastOps, k, maxN);
    mkChart('chart-sweep', { data: { labels: data.map(d => d.k), datasets: [
      { type: 'bar', label: `Production (${unit('rate')})`, data: data.map(d => toDisp('rate', d.tph)), yAxisID: 'p', backgroundColor: data.map(d => (d.k === r.trucks[k].n ? c.accent : c.line)), borderRadius: 3, order: 2 },
      { type: 'line', label: 'Match factor', data: data.map(d => d.mf), yAxisID: 'm', borderColor: c.ink, pointRadius: 2, borderWidth: 2, order: 1 },
      { type: 'line', label: 'MF = 1', data: data.map(() => 1), yAxisID: 'm', borderColor: c.good, borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5, order: 0 },
    ] }, options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } },
      scales: { x: { title: { display: true, text: `number of ${r.trucks[k].truck.name}` } }, p: { position: 'left', beginAtZero: true, title: { display: true, text: unit('rate') } }, m: { position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, title: { display: true, text: 'MF' } } } } });
  }
}

function renderProfileSummary() {
  const pts = state.profile.points; if (!pts || !window.Chart) return;
  const c = chartColors();
  mkChart('chart-profile-mini', { type: 'line', data: { datasets: [{ data: pts.map(p => ({ x: toDisp('len', p[0]), y: toDisp('len', p[1]) })), borderColor: c.accent, backgroundColor: c.accent + '22', fill: 'start', pointRadius: 0, borderWidth: 2 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { type: 'linear', title: { display: true, text: unit('len') } }, y: { title: { display: false } } } } });
  const segs = result ? result.segs.filter(s => s.zone === 'haul road') : [];
  const L = pts.at(-1)[0] - pts[0][0];
  const zs = pts.map(p => p[1]);
  const maxUp = Math.max(...segs.map(s => s.grade)), maxDn = Math.min(...segs.map(s => s.grade));
  $('#profile-summary').innerHTML = [
    ['Points', pts.length], ['Length', fmtU('len', L, 0)], ['Elevation range', `${fmt('len', Math.min(...zs), 0)}–${fmt('len', Math.max(...zs), 0)} ${unit('len')}`],
    ['Steepest loaded up / down', `${maxUp.toFixed(1)} % / ${maxDn.toFixed(1)} %`],
  ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
}

// ------------------------------------------------------------------ profile import
function parseProfile(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const cells = line.trim().split(/[,;\t ]+/).filter(Boolean);
    const nums = cells.map(Number);
    if (nums.length >= 2 && nums.every(n => isFinite(n))) rows.push(nums);
  }
  if (rows.length < 2) throw new Error('Could not find at least two numeric rows in the file.');
  const cols = Math.min(...rows.map(r => r.length));
  const conv = v => toSI('len', v);
  if (cols >= 3) return { points: profileFromXYZ(rows.map(r => [conv(r[0]), conv(r[1]), conv(r[2])])), kind: 'x, y, z polyline' };
  return { points: rows.map(r => [conv(r[0]), conv(r[1])]), kind: 'distance, elevation' };
}
async function loadSample() {
  try {
    const txt = await (await fetch('data/sample-profile-evr.csv')).text();
    const prevSys = getSystem(); setSystem('si');
    const p = parseProfile(txt); setSystem(prevSys);
    state.profile.points = p.points; state.profile.name = 'Sample: EVR ElevBasemap profile (digitised, 4.5 km)';
    $('#profile-name').textContent = state.profile.name; run();
  } catch (e) { $('#profile-name').textContent = 'Could not load sample profile.'; }
}

// ------------------------------------------------------------------ export / io
function exportCSV() {
  const r = result; if (!r) return;
  const L = [];
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  L.push(['Match Factor Calculator export', new Date().toISOString()].map(q).join(','));
  L.push(['Units', getSystem() === 'si' ? 'Metric' : 'Imperial'].map(q).join(','));
  L.push(['Match factor', r.mf.toFixed(3), 'nominal', r.mfNominal.toFixed(3), 'available units', r.mfAvail.toFixed(3)].map(q).join(','));
  L.push(['Production', fmt('rate', r.prod.tph, 1), unit('rate'), 'bottleneck', r.prod.bottleneck].map(q).join(','));
  L.push(['Trucks for MF=1', r.trucksForMF1.toFixed(2), 'with availability', r.trucksForMF1WithAvail.toFixed(2)].map(q).join(','));
  L.push('');
  L.push(['Truck', 'No.', 'Availability', `Load (${unit('mass')})`, 'Spot min', 'Load min', 'Haul min', 'Dump min', 'Return min', 'Cycle min', `Fuel ${unit('fuel')}/cycle`].map(q).join(','));
  r.trucks.forEach(t => L.push([t.truck.name, t.n, t.A, fmt('mass', t.loadT, 2), min(t.spotS), min(t.loadTimeS), min(t.haul.t), min(t.dumpS), min(t.ret.t), min(t.ct), fmt('fuel', t.fuelL, 2)].map(q).join(',')));
  L.push('');
  L.push(['Pair', `Bucket ${unit('mass')}`, 'Raw passes', 'Passes', `Load ${unit('mass')}`, 'Loader cycle s', 'Load time s'].map(q).join(','));
  r.trucks.forEach(t => t.pairs.forEach((p, j) => L.push([`${t.truck.name} x ${r.loaders[j].model.name}`, fmt('mass', p.bucketT, 2), p.raw.toFixed(2), p.n, fmt('mass', p.loadT, 2), p.tc.toFixed(1), p.loadTimeS.toFixed(1)].map(q).join(','))));
  r.trucks.forEach(t => {
    L.push(''); L.push([`Segments — ${t.truck.name}`].map(q).join(','));
    L.push(['From', 'Length', 'Grade %', `Loaded avg ${unit('speed')}`, 'Loaded limit', 'Loaded s', `Empty avg ${unit('speed')}`, 'Empty limit', 'Empty s'].map(q).join(','));
    t.haul.segs.forEach((s, i) => { const e = t.ret.segs[t.ret.segs.length - 1 - i]; L.push([fmt('len', s.x0, 0), fmt('len', s.len, 0), s.grade.toFixed(2), fmt('speed', s.vAvg, 2), s.reason, s.t.toFixed(1), fmt('speed', e.vAvg, 2), e.reason, e.t.toFixed(1)].map(q).join(',')); });
  });
  download('match-factor-results.csv', L.join('\n'), 'text/csv');
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

// Plain-language frost note for the material card and the Visual material popup
function frostText() {
  const m = state.material;
  if (!m.frostOn) return 'Frost effect off: the dig face is treated as unfrozen all year.';
  if (!(+m.moisturePct > 0)) return 'Moisture 0 % or blank: dry material has no ice to bond it, so winter and summer dig the same.';
  const fm = frostMaterial(+m.digTm3, +m.moisturePct);
  let s = `${(fm.sat * 100).toFixed(0)} % saturated (dry density ${fmt('dens', fm.dry / 1000, 2)} ${unit('dens')}, solids G<sub>s</sub> ${FROST.Gs}) → ice bonding when frozen <b>${(fm.strength * 100).toFixed(0)} %</b>.`;
  const sr = seasonResult, L0 = result && result.loaders[0];
  if (sr && sr.rows.length && L0) {
    const deep = sr.rows.reduce((a, r) => ((r.frost?.digM || 0) > (a.frost?.digM || 0) ? r : a), sr.rows[0]);
    const fe = frostEffect(L0, { frostDepthM: deep.frost.digM, frostStrength: fm.strength }, state.ops);
    s += deep.frost.digM > 0.01 ? ` Deepest frost in the schedule: <b>${fmt('len', deep.frost.digM, 1)} ${unit('len')}</b> (${MON[deep.m]} ${deep.y}) → ${(fe.share * 100).toFixed(0)} % of the ${fmt('len', fe.faceH, 1)} ${unit('len')} face frozen → dig cycle × ${fe.cycleMult.toFixed(2)}, fill × ${fe.fillMult.toFixed(2)}.` : ' No frozen ground in the schedule window.';
  }
  return s;
}

// ------------------------------------------------------------------ production schedule tab
const isoD = ms => new Date(ms).toISOString().slice(0, 10);
const shortD = iso => { const d = new Date(`${iso}T12:00:00Z`); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`; };
// Calendar months with tonnes per working day from the season schedule (the climate data are monthly)
function schedRows(sr = seasonResult) {
  if (!sr || !sr.rows.length) return null;
  const md = matDerived(), target = sr.tc && sr.tc.ok ? sr.tc.tonnes : 0;
  let rows = sr.rows.map(r => {
    const f = r.days / r.dim, mix = {}; r.types.forEach(t => { mix[t.key] = t.days * f; });
    return { label: `${MON[r.m]} ${r.y}`, mon: MON[r.m], from: isoD(Date.UTC(r.y, r.m, r.from)), to: isoD(Date.UTC(r.y, r.m, r.from + r.days - 1)), days: r.days,
      wd: r.workDays, t: r.monthT, temp: r.tempC, mix, sog: Math.min(r.days, r.c.sog1 * f), partial: r.days < r.dim, frostM: r.frost ? r.frost.digM : 0, roadFrostM: r.frost ? r.frost.roadM : 0, brk: r.frost ? r.frost.breakupDays : 0, frozenShare: frozenShareOf(r) };
  });
  let cum = 0;
  rows.forEach(r => { if (target) r.t = Math.max(0, Math.min(r.t, target - cum)); cum += r.t; r.cum = cum; r.tpd = r.wd > 0 ? r.t / r.wd : 0; });
  if (target) rows = rows.filter((r, i) => r.t > 0 || i === 0);
  const wd = rows.reduce((s, r) => s + r.wd, 0), tot = rows.reduce((s, r) => s + r.t, 0);
  return { rows, md, target, wd, tot, avg: wd ? tot / wd : 0, finish: sr.finish, sr };
}
function frozenShareOf(r) {
  const fm = frostMat(), L0 = result && result.loaders[0];
  if (!fm || !L0 || !r.frost) return 0;
  return frostEffect(L0, { frostDepthM: r.frost.digM, frostStrength: fm.strength }, state.ops).share;
}
const niceStep = span => { const raw = span / 4, p = 10 ** Math.floor(Math.log10(raw)), n = raw / p; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p; };
const dd = v => (v < 0.05 ? '0' : v < 10 ? v.toFixed(1) : v.toFixed(0));
// Hover card for one month: rate, weather assumed (temperature and day counts) and progress
function schedTip(r, s) {
  const { md } = s, m = r.mix, row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  const vsAvg = s.avg ? (r.tpd / s.avg - 1) * 100 : 0;
  return `<b>${esc(r.label)}</b> <small>${shortD(r.from)} – ${shortD(r.to)}${r.partial ? ` (${r.days} d)` : ''}</small>
    <div class="st-big">${fmt('vol', r.tpd / md.bank, 0)} ${bcU()}/day <small>${vsAvg >= 0 ? '+' : '−'}${Math.abs(vsAvg).toFixed(1)} % vs average</small></div>
    <table>${row('Loose / tonnes', `${fmt('vol', r.tpd / md.loose, 0)} ${lcU()} · ${fmtU('mass', r.tpd, 0)} per day`)}
    ${row('Working days', r.wd.toFixed(1))}${row('Air temperature', `${fmt('temp', r.temp, 1)} ${unit('temp')} (mean)`)}</table>
    <div class="st-h">Weather assumed (days in the period)</div>
    <table>${row('Heavy snow (storm ≥ 5 cm)', dd(m.heavy || 0))}${row('Light snowfall', dd(m.light || 0))}${row('Rain', dd(m.rain || 0))}${row('Dense fog', dd(m.fog || 0))}
    ${row('Spring break-up (road thawing)', dd(m.thaw || 0))}${row('Dry, snow-packed road', dd(m.packed || 0))}${row('Dry road', dd(m.dry || 0))}${row('Snow on the ground', dd(r.sog))}</table>
    <div class="st-h">Frozen ground</div><table>${frostMat() ? `${row('Frost depth at the dig face', `${fmt('len', r.frostM, 1)} ${unit('len')}`)}${row('Face frozen (first excavator)', `${(r.frozenShare * 100).toFixed(0)} %`)}` : row('Dig face', 'frost effect off')}${row('Road frost depth (rock fill)', `${fmt('len', r.roadFrostM, 1)} ${unit('len')}`)}</table>
    <div class="st-h">Progress</div><table>${row(`Moved this month`, `${fmt('vol', r.t / md.bank, 0)} ${bcU()}`)}${row('Cumulative', `${fmt('vol', r.cum / md.bank, 0)} ${bcU()}${s.target ? ` · ${(r.cum / s.target * 100).toFixed(0)} % of target` : ''}`)}</table>`;
}
// Fixed axis for the month bar charts (bank m³ per working day, SI), kept per browser so it survives opening another scenario
const AXIS_KEY = 'mfc-axis-lock';
function axisLock() { try { const o = JSON.parse(localStorage.getItem(AXIS_KEY) || 'null'); return o && o.hi > o.lo ? o : null; } catch { return null; } }
function setAxisLock(o) { try { if (o) localStorage.setItem(AXIS_KEY, JSON.stringify(o)); else localStorage.removeItem(AXIS_KEY); } catch { /* storage blocked */ } }
function renderSchedule() {
  const el = $('#sched-out'); if (!el) return;
  const s = schedRows();
  if (!s) { el.innerHTML = '<p class="note">Set a start date in the top bar to see the schedule.</p>'; return; }
  const { rows, md } = s, bc = t => fmt('vol', t / md.bank, 0), lc = t => fmt('vol', t / md.loose, 0);
  // zoomed axis: from just below the lowest month to just above the highest, so month-to-month changes are visible
  const vals = rows.map(r => toDisp('vol', r.tpd / md.bank)), avgV = toDisp('vol', s.avg / md.bank);
  const vmin = Math.min(...vals), vmax = Math.max(...vals), span = Math.max(vmax - vmin, vmax * 0.04, 1);
  let st = niceStep(span * 1.6), lo = Math.max(0, Math.floor((vmin - span * 0.35) / st) * st), hi = Math.ceil((vmax + span * 0.25) / st) * st;
  // locked axis (user 2026-12-03): same scale for every scenario, so changing one input shows as a real move of the bars
  const lock = axisLock(), autoLH = { lo: toSI('vol', lo * 0.75), hi: toSI('vol', hi * 1.15) }; // room for about ±20 % changes before the lock has to widen
  let lockGrew = false;
  if (lock) {
    let a = toDisp('vol', lock.lo), b = toDisp('vol', lock.hi);
    if (vmin < a || vmax > b) { lockGrew = true; a = Math.min(a, vmin); b = Math.max(b, vmax); }
    st = niceStep((b - a) * 0.9); lo = Math.max(0, Math.floor(a / st) * st); hi = Math.ceil(b / st) * st;
  }
  const W = 1000, H = 230, L = 58, T = 14, B = 34, bw = (W - L - 8) / rows.length, Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let grid = ''; for (let v = lo; v <= hi + 1e-9; v += st) grid += `<line x1="${L}" x2="${W - 8}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="g"/><text x="${L - 6}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">${Math.round(v).toLocaleString('en-US')}</text>`;
  const bars = rows.map((r, i) => {
    const v = vals[i], x = L + i * bw, y = Y(v), below = v < avgV - 1e-9, wbar = Math.min(bw * 0.7, 90), xb = x + (bw - wbar) / 2;
    return `<g class="sb" data-i="${i}"><rect class="hit" x="${x.toFixed(1)}" y="${T}" width="${bw.toFixed(1)}" height="${H - T - B}"/>
      <rect class="bar ${below ? 'lo' : ''}" x="${xb.toFixed(1)}" y="${y.toFixed(1)}" width="${wbar.toFixed(1)}" height="${(H - B - y).toFixed(1)}" rx="2"/>
      <text class="v" x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle">${Math.round(v).toLocaleString('en-US')}</text>
      <text x="${(x + bw / 2).toFixed(1)}" y="${H - B + 15}" text-anchor="middle">${r.mon}</text>
      <text class="t" x="${(x + bw / 2).toFixed(1)}" y="${H - B + 28}" text-anchor="middle">${fmt('temp', r.temp, 0)}°</text></g>`;
  }).join('');
  const avgLine = `<line x1="${L}" x2="${W - 8}" y1="${Y(avgV).toFixed(1)}" y2="${Y(avgV).toFixed(1)}" class="avg"/><text class="avgt" x="${W - 10}" y="${(Y(avgV) - 5).toFixed(1)}" text-anchor="end">average ${Math.round(avgV).toLocaleString('en-US')}</text>`;
  const fin = s.finish ? `finishes <b>${s.finish.date}</b> after <b>${s.finish.workDays.toFixed(0)} working days</b>` : (s.target ? '<b>target not reached</b> by the end of the window' : `${s.wd.toFixed(0)} working days in the window`);
  const best = rows.reduce((a, r) => (r.tpd > a.tpd ? r : a)), worst = rows.reduce((a, r) => (r.tpd < a.tpd ? r : a));
  el.innerHTML = `<div class="sched-sum">
      <div><span>Start</span><b>${shortD(rows[0].from)}</b></div><div><span>${s.finish ? 'Finish' : 'Window ends'}</span><b>${shortD(rows.at(-1).to)}</b></div>
      <div><span>Working days</span><b>${s.wd.toFixed(0)}</b></div><div><span>Average per working day</span><b>${bc(s.avg)} ${bcU()}</b><small>${lc(s.avg)} ${lcU()} · ${fmtU('mass', s.avg, 0)}</small></div>
      <div><span>Total moved</span><b>${bc(s.tot)} ${bcU()}</b><small>${lc(s.tot)} ${lcU()} · ${fmtU('mass', s.tot, 0)}</small></div></div>
    <p class="note">${esc(levelLabel(state.season.level))} · ${fin}. Production per working day already includes every shift of the day and all time losses.${rows.length > 1 ? ` Best month ${esc(best.label)} (${bc(best.tpd)}), worst ${esc(worst.label)} (${bc(worst.tpd)}): ${((best.tpd / worst.tpd - 1) * 100).toFixed(1)} % apart.` : ''}</p>
    <div class="sched-chart-wrap"><svg viewBox="0 0 ${W} ${H}" class="sched-chart" role="img" aria-label="${bcU()} per working day by month">
      <text x="10" y="${T + (H - T - B) / 2}" transform="rotate(-90 10 ${T + (H - T - B) / 2})" text-anchor="middle" class="ax">${bcU()} per working day</text>
      ${grid}${bars}${avgLine}</svg><div class="sched-tip" hidden></div>
      <p class="note"><label class="axis-lock"><input type="checkbox" id="sched-lock"${lock ? ' checked' : ''}> Lock axis for comparing scenarios</label> ${lock ? `Axis locked at ${Math.round(lo).toLocaleString('en-US')} – ${Math.round(hi).toLocaleString('en-US')} (also used by the print reports), so a change in availability or any other input moves the bars by its real amount.${lockGrew ? ' <b>This scenario is outside the locked range; the axis was widened to fit.</b>' : ''} Untick to fit the axis to this scenario again.` : `The axis starts at ${Math.round(lo).toLocaleString('en-US')}, not zero, and is fitted to this scenario, so it moves when you change an input. Tick the box to keep it fixed.`} Faded bars are below the schedule average. Hover a month for the weather assumed.</p></div>
    <div class="tblwrap"><table class="tbl sched-tbl"><thead><tr><th>Month</th><th>Dates</th><th>Working days</th><th>Air temp (${unit('temp')})</th><th>Snow days</th><th>Fog days</th><th>Break-up days</th><th>Frost depth (${unit('len')})</th><th>${bcU()} / day</th><th>${lcU()} / day</th><th>${unit('mass')} / day</th><th>Month ${bcU()}</th><th>Cumulative ${bcU()}</th>${s.target ? '<th>% of target</th>' : ''}</tr></thead><tbody>
      ${rows.map((r, i) => `<tr data-i="${i}"><td>${esc(r.label)}</td><td>${shortD(r.from)} – ${shortD(r.to)}</td><td>${r.wd.toFixed(1)}</td><td>${fmt('temp', r.temp, 0)}</td><td>${dd((r.mix.heavy || 0) + (r.mix.light || 0))}</td><td>${dd(r.mix.fog || 0)}</td><td>${dd(r.mix.thaw || 0)}</td><td>${frostMat() ? fmt('len', r.frostM, 1) : '—'}</td><td><b>${bc(r.tpd)}</b></td><td>${lc(r.tpd)}</td><td>${fmt('mass', r.tpd, 0)}</td><td>${bc(r.t)}</td><td>${bc(r.cum)}</td>${s.target ? `<td>${(r.cum / s.target * 100).toFixed(0)} %</td>` : ''}</tr>`).join('')}
      </tbody><tfoot><tr><td>Whole schedule</td><td>${shortD(rows[0].from)} – ${shortD(rows.at(-1).to)}</td><td>${s.wd.toFixed(0)}</td><td></td><td>${dd(rows.reduce((a, r) => a + (r.mix.heavy || 0) + (r.mix.light || 0), 0))}</td><td>${dd(rows.reduce((a, r) => a + (r.mix.fog || 0), 0))}</td><td>${dd(rows.reduce((a, r) => a + (r.mix.thaw || 0), 0))}</td><td></td><td><b>${bc(s.avg)}</b></td><td>${lc(s.avg)}</td><td>${fmt('mass', s.avg, 0)}</td><td>${bc(s.tot)}</td><td></td>${s.target ? '<td></td>' : ''}</tr></tfoot></table></div>`;
  // hover: chart month or table row → tooltip + highlight both
  el.querySelector('#sched-lock').addEventListener('change', e => { setAxisLock(e.target.checked ? autoLH : null); renderSchedule(); });
  const wrap = el.querySelector('.sched-chart-wrap'), tip = wrap.querySelector('.sched-tip');
  const hl = i => { el.querySelectorAll('.sb').forEach(g => g.classList.toggle('on', +g.dataset.i === i)); el.querySelectorAll('.sched-tbl tbody tr').forEach(t => t.classList.toggle('on', +t.dataset.i === i)); };
  el.querySelectorAll('.sb').forEach(g => {
    g.addEventListener('mouseenter', () => { const i = +g.dataset.i; tip.innerHTML = schedTip(rows[i], s); tip.hidden = false; hl(i);
      const gb = g.querySelector('.hit').getBoundingClientRect(), wb = wrap.getBoundingClientRect(), tw = tip.offsetWidth;
      let x = gb.left - wb.left + gb.width / 2 + 14; if (x + tw > wb.width) x = gb.left - wb.left + gb.width / 2 - tw - 14;
      tip.style.left = `${Math.max(0, x)}px`; tip.style.top = '10px'; });
    g.addEventListener('mouseleave', () => { tip.hidden = true; hl(-1); });
  });
  el.querySelectorAll('.sched-tbl tbody tr').forEach(t => { t.addEventListener('mouseenter', () => hl(+t.dataset.i)); t.addEventListener('mouseleave', () => hl(-1)); });
}

// ------------------------------------------------------------------ scenario name + one-page report
let printTitle = '';
// name typed by the user, else a descriptive default: loaders · trucks · material · start date
function autoName() {
  const short = n => n.replace(/^(CAT|John Deere|Komatsu|Volvo|P&H)\s+/i, '');
  const L = state.loaders.filter(x => +x.count > 0).map(x => `${+x.count}x${short(byId(LOADERS, x.modelId)?.name || '')}`).join('+');
  const T = state.trucks.filter(x => +x.count > 0).map(x => `${+x.count}x${short(byId(TRUCKS, x.modelId)?.name || '')}`).join('+');
  return `${L} ${T} ${byId(MATERIALS, state.materialId)?.name.split(' ')[0] || ''} ${state.site.date || todayISO()}`.replace(/\s+/g, ' ').trim();
}
const scenarioName = () => (String(state.name || '').trim() || autoName());
const fileSafe = s => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100) || 'scenario';
function profileSVG(r) {
  const segs = r.segs; if (!segs || !segs.length) return '';
  const x0 = segs[0].x0, x1 = segs.at(-1).x0 + segs.at(-1).len, zs = segs.flatMap(s => [s.z0, s.z1]);
  const zmin = Math.min(...zs), zmax = Math.max(...zs), dz = Math.max(zmax - zmin, 10), W = 330, H = 78;
  const X = x => 26 + (x - x0) / (x1 - x0) * (W - 34), Y = z => 8 + (1 - (z - zmin) / dz) * (H - 22);
  const d = segs.map((s, i) => `${i ? 'L' : 'M'}${X(s.x0).toFixed(1)},${Y(s.z0).toFixed(1)} L${X(s.x0 + s.len).toFixed(1)},${Y(s.z1).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-prof"><path d="${d} L${X(x1)},${H - 14} L${X(x0)},${H - 14} Z" class="pr-prof-a"/><path d="${d}" class="pr-prof-l"/>
    <text x="2" y="${Y(zmax) + 3}">${fmt('len', zmax, 0)}</text><text x="2" y="${Y(zmin) + 3}">${fmt('len', zmin, 0)}</text>
    <text x="${X(x0)}" y="${H - 3}">Load</text><text x="${X(x1)}" y="${H - 3}" text-anchor="end">Dump · ${fmtU('len', r.totalHaulM, 0)}</text></svg>`;
}
// Shift-time Gantt for the report: one block per shift, losses hang from the running total (same numbers as the waterfall card)
function reportGantt(wf, W = 340) {
  if (!wf.shifts.length) return '';
  const top = Math.max(...wf.shifts.map(x => x.rows[0].h)) || 1, short = ['Scheduled', 'Meetings, shift change', 'Mechanical downtime', 'Standby (face, blast, move, fuel)', 'Small delays (job eff.)', 'Weather, road, dust, dark', 'Effective'];
  const L = 118, R = 46, rowH = 12.5;
  const block = sh => {
    const H = sh.rows.length * rowH + 4; let run = sh.rows[0].h;
    const bars = sh.rows.map((r, i) => {
      let x0, w, cls;
      if (r.total) { x0 = 0; w = r.h; run = r.h; cls = i ? 'g-eff' : 'g-tot'; } else { w = -r.h; run += r.h; x0 = run; cls = 'g-loss'; }
      const X = v => L + v / top * (W - L - R), y = 2 + i * rowH;
      return `<text x="0" y="${y + 8.6}" class="g-k${r.total ? ' b' : ''}">${short[i] || esc(r.key)}</text><rect x="${L}" y="${y + 2}" width="${W - L - R}" height="8" class="g-bg"/>
        <rect x="${X(x0).toFixed(1)}" y="${y + 2}" width="${Math.max(0.8, X(x0 + w) - X(x0)).toFixed(1)}" height="8" rx="1.5" class="${cls}"/>
        <text x="${W}" y="${y + 8.6}" text-anchor="end" class="g-v${r.total ? ' b' : ''}">${r.total ? '' : '−'}${fmtH(r.h)}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="pr-gantt">${bars}</svg>`;
  };
  const many = wf.shifts.length > 1;
  return `<div class="${many ? 'pr-g2' : ''}">${wf.shifts.map(sh => `<div>${many ? `<div class="pr-gh">${esc(sh.name)} · ${sh.clock}</div>` : `<div class="pr-gh">${esc(sh.name)} · ${sh.clock}</div>`}${block(sh)}</div>`).join('')}</div>
    <p class="pr-note">Effective <b>${fmtH(wf.dayEff)}</b> of ${fmtH(wf.schedH)} scheduled per day (${(wf.dayEff / (wf.schedH || 1) * 100).toFixed(0)} %), averaged over the truck fleet; each loss counted once.</p>`;
}
// Bank volume per working day, month by month (quarters when the schedule is long)
function reportMonths(sr, md, avgBcm) {
  if (!sr || !sr.rows.length) return '';
  let cols = sr.rows.map(x => ({ lab: MON[x.m], y: String(x.y).slice(2), v: x.perDay / md.bank, d: x.workDays, t: x.tempC, tot: x.monthT / md.bank }));
  const byQ = cols.length > 18;
  if (byQ) { const q = {}; sr.rows.forEach(x => { const k = `Q${Math.floor(x.m / 3) + 1}`, kk = k + x.y; const o = (q[kk] = q[kk] || { lab: k, y: String(x.y).slice(2), vd: 0, d: 0, t: 0, n: 0 }); o.vd += x.perDay / md.bank * x.workDays; o.d += x.workDays; o.tot = (o.tot || 0) + x.monthT / md.bank; o.t += x.tempC; o.n++; }); cols = Object.values(q).map(o => ({ ...o, v: o.d ? o.vd / o.d : 0, t: o.t / o.n })); }
  cols = cols.slice(0, 24);
  const W = 520, H = 134, padL = 4, padB = 34, top = 12, vals = cols.map(c => c.v), lk = axisLock();
  let vmax = Math.max(...vals, avgBcm) * 1.08, vmin = Math.max(0, Math.min(...vals) * 0.8);
  if (lk) { vmin = Math.min(lk.lo, Math.min(...vals)); vmax = Math.max(lk.hi, Math.max(...vals, avgBcm) * 1.03); }
  const bw = (W - padL) / cols.length, Y = v => top + (1 - (v - vmin) / (vmax - vmin || 1)) * (H - padB - top);
  const bars = cols.map((c, i) => {
    const x = padL + i * bw + bw * 0.14, w = bw * 0.72, y = Y(c.v);
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${(H - padB - y).toFixed(1)}" rx="1.5" class="${c.v < avgBcm * 0.985 ? 'm-lo' : 'm-hi'}"/>
      <text x="${(x + w / 2).toFixed(1)}" y="${(y - 2.5).toFixed(1)}" text-anchor="middle" class="m-v">${fmt('vol', c.v, 0)}</text>
      <text x="${(x + w / 2).toFixed(1)}" y="${H - padB + 9}" text-anchor="middle" class="m-l">${c.lab} ${c.y}</text>
      <text x="${(x + w / 2).toFixed(1)}" y="${H - padB + 18}" text-anchor="middle" class="m-t">${fmt('temp', c.t, 0)}°</text>
      <text x="${(x + w / 2).toFixed(1)}" y="${H - padB + 27}" text-anchor="middle" class="m-t">${c.tot >= 1e5 ? `${fmt('vol', c.tot / 1000, 0)}k` : fmt('vol', c.tot, 0)} · ${c.d.toFixed(1)} d</text>`;
  }).join('');
  const ya = Y(avgBcm);
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-months-svg${cols.length > 10 ? ' many' : ''}">${bars}<line x1="0" x2="${W}" y1="${ya.toFixed(1)}" y2="${ya.toFixed(1)}" class="m-avg"/></svg>
    <p class="pr-note">${bcU()} per working day${byQ ? ' (quarter averages)' : ''}, all shifts and losses included (bar label) · under each bar: mean air temperature, then the period total ${bcU()} and its working days · dashed line = average ${fmt('vol', avgBcm, 0)} · lighter bars are below average · axis starts at ${fmt('vol', vmin, 0)}, not zero${lk ? ' (locked axis, same for every scenario)' : ''}.</p>`;
}
// Finish window for the report: optimistic (slider −1) to cautious (+1) finish date, with the current slider position marked
function finishWindow(tgt) {
  const R = seasonRangeRes, se = state.season, cur = seasonResult && seasonResult.finish;
  const [lo, hi] = R ? R.map(x => x && x.finish) : [null, null];
  if (!lo || !cur) return `<div class="pr-tile pr-win"><span>Finish</span><b>${esc(tgt.finish)}</b><small>${tgt.workDays.toFixed(0)} working days from ${esc(tgt.start)}</small></div>`;
  const d = x => Date.parse(x.date), span = hi ? d(hi) - d(lo) : 0, pos = span > 0 ? Math.max(0, Math.min(1, (d(cur) - d(lo)) / span)) : 0.5;
  return `<div class="pr-tile pr-win"><span>Finish window · weather range</span>
    <b>${esc(lo.date)} <i>→</i> ${hi ? esc(hi.date) : `after ${esc(se.end || 'the schedule end')}`}</b>
    <div class="pr-wbar"><i style="left:${(pos * 100).toFixed(1)}%"></i></div><div class="pr-wlab"><span>optimistic · ${lo.workDays.toFixed(0)} d</span><span>cautious · ${hi ? hi.workDays.toFixed(0) : '?'} d</span></div>
    <small>Marker = this plan: <em>${esc(cur.date)}</em>, ${cur.workDays.toFixed(0)} working days from ${esc(tgt.start)} (${esc(levelLabel(se.level).toLowerCase())})</small></div>`;
}
// Fit the report to one page (Summary: Letter 7.6 × 10.1 in printable; Detailed: Tabloid landscape 16.1 × 10.1 in):
// measure it off-screen at print width and zoom it (widening by the same factor so it still fills the page width).
// Summary only shrinks; Detailed may also grow (≤ 1.3) to fill the sheet. The zoom used is always one that was measured to fit.
function fitReport(mode = printMode) {
  const el = $('#print-report'); if (!el) return;
  const pg = PAGES[mode] || PAGES.letter, pageW = pg.w * 96, pageH = pg.h * 96, zMax = mode === 'tabloid' ? 1.3 : 1;
  const height = z => { el.style.cssText = `display:block;position:absolute;left:-20000px;top:0;visibility:hidden;width:${pageW / z}px`; const h = el.scrollHeight * z; el.style.cssText = ''; return h; };
  let lo = 0.6, hi = zMax;                       // bisect for the largest zoom that fits
  if (height(hi) <= pageH) lo = hi;
  else for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (height(m) <= pageH) lo = m; else hi = m; }
  const z = lo;
  el.style.width = `${pageW / z}px`; el.style.setProperty('--pr-zoom', z.toFixed(3));
}
// ---- Detailed (Tabloid landscape) report: same numbers as the Summary, plus the "why" behind them
const PAGES = { letter: { size: 'letter', w: 7.6, h: 10.1 }, tabloid: { size: '17in 11in', w: 16.1, h: 10.1 } };
let printMode = 'letter';
function setPage(mode) {
  printMode = PAGES[mode] ? mode : 'letter';
  let s = $('#pr-page'); if (!s) { s = document.createElement('style'); s.id = 'pr-page'; document.head.appendChild(s); }
  s.textContent = `@page { size: ${PAGES[printMode].size}; margin: 0.4in 0.45in; }`;
}
const niceMax = v => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => n <= x + 1e-9)) * p; };
// Truck cycle as stacked bars (minutes), one bar per truck type
function reportCycleBars(r) {
  const parts = [['Spot', t => t.spotS, '#8c9099'], ['Load', t => t.loadTimeS, '#c99a2e'], ['Haul loaded', t => t.haul.t, '#b8483f'], ['Dump', t => t.dumpS, '#6b6b6b'], ['Return empty', t => t.ret.t, '#3d6f9e']];
  const W = 500, L = 130, R = 40, rowH = 21, maxC = Math.max(...r.trucks.map(t => t.ct)) || 1, H = r.trucks.length * rowH + 18;
  const X = s => L + s / maxC * (W - L - R);
  const rows = r.trucks.map((t, i) => {
    let acc = 0; const y = 2 + i * rowH;
    const segs = parts.map(([, f, col]) => { const v = f(t), x0 = X(acc); acc += v; const w = X(acc) - x0;
      return `<rect x="${x0.toFixed(1)}" y="${y}" width="${Math.max(0.5, w).toFixed(1)}" height="14" fill="${col}"/>${w > 26 ? `<text x="${(x0 + w / 2).toFixed(1)}" y="${y + 10.5}" text-anchor="middle" class="c-in">${min(v)}</text>` : ''}`; }).join('');
    return `<text x="0" y="${y + 10.5}" class="c-k">${esc(t.truck.name)} ×${t.n}</text>${segs}<text x="${W}" y="${y + 10.5}" text-anchor="end" class="c-v">${min(t.ct)}</text>`;
  }).join('');
  let lx = L; const leg = parts.map(([k, , col]) => { const s = `<rect x="${lx}" y="${H - 9}" width="8" height="8" fill="${col}"/><text x="${lx + 11}" y="${H - 2}" class="c-l">${k}</text>`; lx += 16 + k.length * 5; return s; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-svg">${rows}<text x="${W}" y="${H - 2}" text-anchor="end" class="c-l">cycle, min</text>${leg}</svg>`;
}
// Haul road: elevation (shaded, right scale) with loaded and empty speed of the first truck type along the road
function reportSpeedSVG(r) {
  const T = r.trucks[0], segs = r.segs; if (!T || !segs || !segs.length) return '';
  const W = 500, H = 150, pl = 30, pr = 34, pt = 16, pb = 18, off = segs[0].x0, x1 = segs.at(-1).x0 + segs.at(-1).len - off;
  const zs = segs.flatMap(s => [s.z0, s.z1]), zmin = Math.min(...zs), zmax = Math.max(...zs), dz = Math.max(zmax - zmin, 10);
  const vmax = niceMax(Math.max(...T.haul.segs.map(s => s.vAvg), ...T.ret.segs.map(s => s.vAvg)) * 1.05);
  const X = x => pl + x / x1 * (W - pl - pr), Yz = z => pt + (1 - (z - zmin) / dz) * (H - pt - pb) * 0.55 + (H - pt - pb) * 0.42, Yv = v => pt + (1 - v / vmax) * (H - pt - pb);
  const el = segs.map((s, i) => `${i ? 'L' : 'M'}${X(s.x0 - off).toFixed(1)},${Yz(s.z0).toFixed(1)} L${X(s.x0 - off + s.len).toFixed(1)},${Yz(s.z1).toFixed(1)}`).join(' ');
  const step = arr => arr.slice().sort((a, b) => a.x0 - b.x0).map((s, i) => `${i ? 'L' : 'M'}${X(s.x0 - off).toFixed(1)},${Yv(s.vAvg).toFixed(1)} L${X(s.x0 - off + s.len).toFixed(1)},${Yv(s.vAvg).toFixed(1)}`).join(' ');
  // grade labels on long runs of similar grade
  const runs = []; segs.forEach(s => { const g = Math.round(s.grade); const last = runs.at(-1); if (last && last.g === g) { last.len += s.len; } else runs.push({ g, x0: s.x0 - off, len: s.len, z: Math.max(s.z0, s.z1) }); });
  const gl = runs.filter(u => u.len > x1 * 0.09 && Math.abs(u.g) >= 1).map(u => `<text x="${X(u.x0 + u.len / 2).toFixed(1)}" y="${(Yz(zmax) - 3).toFixed(1)}" text-anchor="middle" class="s-g">${u.g > 0 ? '+' : '−'}${Math.abs(u.g)} %</text>`).join('');
  const vt = [0, 0.5, 1].map(f => `<line x1="${pl}" x2="${W - pr}" y1="${Yv(vmax * f).toFixed(1)}" y2="${Yv(vmax * f).toFixed(1)}" class="s-grid"/><text x="${pl - 3}" y="${(Yv(vmax * f) + 2.5).toFixed(1)}" text-anchor="end" class="s-ax">${fmt('speed', vmax * f, 0)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-svg">${vt}
    <path d="${el} L${X(x1)},${H - pb} L${X(0)},${H - pb} Z" class="pr-prof-a"/><path d="${el}" class="pr-prof-l"/>${gl}
    <path d="${step(T.ret.segs)}" class="s-e"/><path d="${step(T.haul.segs)}" class="s-l"/>
    <text x="${W - pr + 3}" y="${(Yz(zmax) + 2.5).toFixed(1)}" class="s-ax">${fmt('len', zmax, 0)}</text><text x="${W - pr + 3}" y="${(Yz(zmin) + 2.5).toFixed(1)}" class="s-ax">${fmt('len', zmin, 0)}</text>
    <text x="${pl}" y="${H - 5}" class="s-ax">Load</text><text x="${W - pr}" y="${H - 5}" text-anchor="end" class="s-ax">Dump · ${fmtU('len', x1, 0)}</text>
    <text x="${pl - 3}" y="7" text-anchor="end" class="s-ax">${unit('speed')}</text><text x="${W - pr + 3}" y="7" class="s-ax">elev. ${unit('len')}</text>
    <line x1="${W / 2 - 70}" x2="${W / 2 - 58}" y1="${H - 7.5}" y2="${H - 7.5}" class="s-l"/><text x="${W / 2 - 55}" y="${H - 5}" class="s-ax">loaded</text>
    <line x1="${W / 2 - 18}" x2="${W / 2 - 6}" y1="${H - 7.5}" y2="${H - 7.5}" class="s-e"/><text x="${W / 2 - 3}" y="${H - 5}" class="s-ax">empty (${esc(T.truck.name)})</text></svg>`;
}
// Production vs number of trucks of the largest truck group (scaled to a working day like the headline), with the match factor
function reportSweep(r, md) {
  const p = r.prod; if (!r.trucks.length || !(p.tph > 0)) return '';
  const k = r.trucks.reduce((b, t, i) => (t.n > r.trucks[b].n ? i : b), 0), cur = r.trucks[k].n;
  const maxN = Math.min(30, Math.max(8, Math.ceil(cur * 2), Math.ceil(r.trucksForMF1 * 1.5)));
  const data = sweepTrucks(r, lastOps, k, maxN).filter(d => d.k >= 1), perDay = p.dayT / p.tph / md.bank;
  const W = 500, H = 128, pl = 30, pr = 24, pt = 10, pb = 22, vmax = niceMax(Math.max(...data.map(d => d.tph * perDay)) * 1.08), mmax = Math.max(1.2, niceMax(Math.max(...data.map(d => d.mf))));
  const bw = (W - pl - pr) / data.length, Yv = v => pt + (1 - v / vmax) * (H - pt - pb), Ym = m => pt + (1 - m / mmax) * (H - pt - pb);
  const bars = data.map((d, i) => { const x = pl + i * bw + bw * 0.15, v = d.tph * perDay, on = d.k === cur;
    return `<rect x="${x.toFixed(1)}" y="${Yv(v).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${(H - pb - Yv(v)).toFixed(1)}" rx="1" class="${on ? 'w-on' : 'w-bar'}"/>
      ${on || bw > 22 ? `<text x="${(x + bw * 0.35).toFixed(1)}" y="${(Yv(v) - 2).toFixed(1)}" text-anchor="middle" class="${on ? 'w-von' : 'w-v'}">${fmt('vol', v / 1000, 1)}k</text>` : ''}
      <text x="${(x + bw * 0.35).toFixed(1)}" y="${H - pb + 9}" text-anchor="middle" class="s-ax">${d.k}</text>`; }).join('');
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${(pl + (i + 0.5) * bw).toFixed(1)},${Ym(d.mf).toFixed(1)}`).join(' ');
  const after = data.find(d => d.k === cur + 1), now = data.find(d => d.k === cur);
  const gain = after && now && now.tph > 0 ? (after.tph / now.tph - 1) * 100 : 0;
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-svg">${bars}
    <line x1="${pl}" x2="${W - pr}" y1="${Ym(1).toFixed(1)}" y2="${Ym(1).toFixed(1)}" class="w-mf1"/><text x="${W - pr + 2}" y="${(Ym(1) + 2.5).toFixed(1)}" class="s-ax">MF 1</text>
    <path d="${line}" class="w-mf"/>${data.map((d, i) => `<circle cx="${(pl + (i + 0.5) * bw).toFixed(1)}" cy="${Ym(d.mf).toFixed(1)}" r="1.6" class="w-dot"/>`).join('')}
    <text x="${pl - 3}" y="${(Yv(vmax) + 3).toFixed(1)}" text-anchor="end" class="s-ax">${fmt('vol', vmax / 1000, 0)}k</text><text x="${pl - 3}" y="${H - pb + 2}" text-anchor="end" class="s-ax">0</text>
    <text x="${(W - pl - pr) / 2 + pl}" y="${H - 3}" text-anchor="middle" class="s-ax">number of ${esc(r.trucks[k].truck.name)}${r.trucks.length > 1 ? ' (other trucks unchanged)' : ''}</text></svg>
    <p class="pr-note">Bars: ${bcU()} per working day (season average); line: match factor. Now ${cur} trucks. ${after ? `One more adds <b>${gain >= 0 ? '+' : ''}${gain.toFixed(1)} %</b>` : ''}${now && cur > 1 ? `, one fewer ${(((data.find(d => d.k === cur - 1)?.tph || 0) / now.tph - 1) * 100).toFixed(1)} %.` : '.'}</p>`;
}
// Cumulative bank volume over time: optimistic, this plan, cautious (weather slider −1 / current / +1)
function reportCum(md, tgt) {
  const sets = [[seasonRangeRes && seasonRangeRes[0], 'optimistic', 'u-o'], [seasonResult, 'this plan', 'u-p'], [seasonRangeRes && seasonRangeRes[1], 'cautious', 'u-c']]
    .map(([sr, lab, cls]) => { const s = sr && schedRows(sr); return s ? { lab, cls, pts: [{ t: Date.parse(s.rows[0].from), v: 0 }, ...s.rows.map(x => ({ t: Date.parse(x.to) + 864e5, v: x.cum / md.bank }))] } : null; }).filter(Boolean);
  if (!sets.length) return '';
  const W = 600, H = 130, pl = 40, pr = 110, pt = 8, pb = 20, t0 = Math.min(...sets.map(s => s.pts[0].t)), t1 = Math.max(...sets.map(s => s.pts.at(-1).t));
  const target = tgt && tgt.ok ? tgt.tonnes / md.bank : 0, vmax = niceMax(Math.max(target, ...sets.map(s => s.pts.at(-1).v)) * 1.04);
  const X = t => pl + (t - t0) / (t1 - t0 || 1) * (W - pl - pr), Y = v => pt + (1 - v / vmax) * (H - pt - pb);
  const months = []; for (let d = new Date(t0); d.getTime() <= t1; d.setUTCMonth(d.getUTCMonth() + 1, 1)) months.push(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const every = Math.max(1, Math.ceil(months.length / 10));
  const ticks = months.filter((m, i) => m >= t0 && i % every === 0).map(m => { const d = new Date(m); return `<line x1="${X(m).toFixed(1)}" x2="${X(m).toFixed(1)}" y1="${pt}" y2="${H - pb}" class="s-grid"/><text x="${X(m).toFixed(1)}" y="${H - pb + 9}" text-anchor="middle" class="s-ax">${MON[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}</text>`; }).join('');
  const ends = sets.map(s => ({ s, y: Y(s.pts.at(-1).v), x: X(s.pts.at(-1).t) })).sort((a, b) => a.x - b.x);
  ends.forEach((e, i) => { e.ly = i ? Math.max(e.y + 2.5, ends[i - 1].ly + 8) : e.y + 2.5; });
  const lines = sets.map(s => `<path d="${s.pts.map((q, i) => `${i ? 'L' : 'M'}${X(q.t).toFixed(1)},${Y(q.v).toFixed(1)}`).join(' ')}" class="${s.cls}"/>`).join('')
    + ends.map(e => `<text x="${(e.x + 3).toFixed(1)}" y="${e.ly.toFixed(1)}" class="s-ax ${e.s.cls}-t">${e.s.lab} · ${shortD(isoD(e.s.pts.at(-1).t - 864e5))}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-svg">${ticks}
    ${[0.5, 1].map(f => `<text x="${pl - 3}" y="${(Y(vmax * f) + 2.5).toFixed(1)}" text-anchor="end" class="s-ax">${fmt('vol', vmax * f / 1e6, vmax >= 2e6 ? 1 : 2)}M</text>`).join('')}
    ${target ? `<line x1="${pl}" x2="${W - pr}" y1="${Y(target).toFixed(1)}" y2="${Y(target).toFixed(1)}" class="u-t"/><text x="${pl + 2}" y="${(Y(target) - 2.5).toFixed(1)}" class="s-ax">target ${fmt('vol', target, 0)} ${bcU()}</text>` : ''}
    <line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" class="s-base"/>${lines}</svg>
    <p class="pr-note">Cumulative ${bcU()} with the weather slider at optimistic (P10 weather), this plan and cautious (P90). Lines stop at the target or the schedule end.</p>`;
}
// Month-by-month table (quarters when long): weather days, frozen face, rates per working day, totals, fuel
function reportMonthTable(md) {
  const s = schedRows(); if (!s) return '';
  const lPerT = result && result.fuel ? result.fuel.lPerT : 0;
  let rows = s.rows.map(x => ({ lab: x.label, wd: x.wd, temp: x.temp, snow: (x.mix.heavy || 0) + (x.mix.light || 0), fog: x.mix.fog || 0, brk: x.mix.thaw || 0, fz: x.frozenShare || 0, t: x.t, cum: x.cum, n: 1 }));
  if (rows.length > 24) {
    const q = []; s.rows.forEach((x, i) => { const k = `Q${Math.floor(MON.indexOf(x.mon) / 3) + 1} ${x.label.slice(-4)}`; let o = q.at(-1);
      if (!o || o.lab !== k) q.push(o = { lab: k, wd: 0, temp: 0, snow: 0, fog: 0, brk: 0, fz: 0, t: 0, cum: 0, n: 0 });
      const r = rows[i]; o.wd += r.wd; o.temp += r.temp; o.snow += r.snow; o.fog += r.fog; o.brk += r.brk; o.fz = Math.max(o.fz, r.fz); o.t += r.t; o.cum = r.cum; o.n++; });
    rows = q.map(o => ({ ...o, temp: o.temp / o.n }));
  }
  const hasFz = rows.some(x => x.fz > 0.005), d0 = v => (v < 0.05 ? '–' : v < 10 ? v.toFixed(1) : v.toFixed(0)), pd = (x, dens) => (x.wd > 0 ? fmt('vol', x.t / x.wd / dens, 0) : '–');
  const fu = v => fmt('fuel', v / 1000, v >= 1e5 ? 0 : 1);
  const body = rows.map(x => `<tr><td>${esc(x.lab)}</td><td>${x.wd.toFixed(1)}</td><td>${fmt('temp', x.temp, 0)}</td><td>${d0(x.snow)}</td><td>${d0(x.fog)}</td><td>${d0(x.brk)}</td>${hasFz ? `<td>${x.fz > 0.005 ? (x.fz * 100).toFixed(0) : '–'}</td>` : ''}
    <td><b>${pd(x, md.bank)}</b></td><td>${pd(x, md.loose)}</td><td>${x.wd > 0 ? fmt('mass', x.t / x.wd, 0) : '–'}</td><td>${fmt('vol', x.t / md.bank, 0)}</td><td>${fmt('vol', x.cum / md.bank, 0)}</td>${s.target ? `<td>${(x.cum / s.target * 100).toFixed(0)}</td>` : ''}<td>${fu(x.t * lPerT)}</td></tr>`).join('');
  const tot = { wd: s.wd, t: s.tot };
  return `<table class="pr-t pr-mt"><thead><tr><th>${rows.length < s.rows.length ? 'Quarter' : 'Month'}</th><th>Work d</th><th>${unit('temp')}</th><th>Snow d</th><th>Fog d</th><th>Break-up d</th>${hasFz ? '<th>Face frozen %</th>' : ''}<th>${bcU()}/day</th><th>${lcU()}/day</th><th>${unit('mass')}/day</th><th>Period ${bcU()}</th><th>Cumulative</th>${s.target ? '<th>% target</th>' : ''}<th>Fuel k${unit('fuel')}</th></tr></thead>
    <tbody>${body}</tbody><tfoot><tr><td>Total</td><td>${s.wd.toFixed(0)}</td><td></td><td></td><td></td><td></td>${hasFz ? '<td></td>' : ''}<td><b>${fmt('vol', s.avg / md.bank, 0)}</b></td><td>${fmt('vol', s.avg / md.loose, 0)}</td><td>${fmt('mass', s.avg, 0)}</td><td>${fmt('vol', tot.t / md.bank, 0)}</td><td></td>${s.target ? `<td>${(tot.t / s.target * 100).toFixed(0)}</td>` : ''}<td>${fu(tot.t * lPerT)}</td></tr></tfoot></table>
    <p class="pr-note">Weather days assumed in each period (snow = heavy + light snowfall). ${hasFz ? 'Face frozen = share of the first excavator\'s face in frozen ground. ' : ''}Rates per working day, all shifts and losses included. Fuel = trucks + loaders at the reference-day rate per tonne.</p>`;
}
// From fleet capacity to actual output, one loss at a time (reference day, per operating hour)
function reportLosses(r, md) {
  const o = lastOps; if (!o || !r.lt) return '';
  const pRef = r.prodRef || r.prod, one = x => ({ ...x, A: 1 });
  const step = (tr, ld, x) => production(tr, ld, r.lt, { ...o, ...x }).tph;
  const off = { bunching: 1, truckUtil: 1, utilization: 1, jobEff: 1, condFactor: 1 };
  const v = [
    ['All machines up, no delays', step(r.trucks.map(one), r.loaders.map(one), { ...off, binomialAvail: false }), 'fleet capacity: the slower of trucks and loaders'],
    ['Mechanical availability', step(r.trucks, r.loaders, off), 'each machine at its availability; breakdowns that do not line up (binomial)'],
    ['Bunching and truck fuelling', step(r.trucks, r.loaders, { ...off, bunching: o.bunching, truckUtil: o.truckUtil }), ''],
    ['Standby (face, blasting, relocation)', step(r.trucks, r.loaders, { ...off, bunching: o.bunching, truckUtil: o.truckUtil, utilization: o.utilization }), ''],
    ['Small delays (job efficiency)', step(r.trucks, r.loaders, { ...off, bunching: o.bunching, truckUtil: o.truckUtil, utilization: o.utilization, jobEff: o.jobEff }), `${o.jobEffMin ?? state.ops.jobEffMin} min/h`],
    ['Weather, dust, darkness', pRef.tph, 'reference day'],
  ];
  if (r.season) v.push(['Season average (all weather days)', r.prod.tph, 'schedule average per operating hour']);
  const top = v[0][1] || 1, W = 500, L = 182, R = 86, rowH = 18, H = v.length * rowH + 2;
  const X = x => L + x / top * (W - L - R);
  const rows = v.map(([k, t, note], i) => {
    const y = 1 + i * rowH, prev = i ? v[i - 1][1] : t, loss = prev > 0 ? (t / prev - 1) * 100 : 0, last = i === v.length - 1;
    return `<text x="0" y="${y + 11.5}" class="l-k${i === 0 || last ? ' b' : ''}">${k}</text><rect x="${L}" y="${y + 3}" width="${(W - L - R)}" height="11" class="g-bg"/>
      <rect x="${L}" y="${y + 3}" width="${Math.max(0.5, X(t) - L).toFixed(1)}" height="11" rx="1.5" class="${i === 0 ? 'g-tot' : last ? 'g-eff' : 'l-bar'}"/>
      ${i ? `<rect x="${X(t).toFixed(1)}" y="${y + 3}" width="${Math.max(0, X(prev) - X(t)).toFixed(1)}" height="11" class="g-loss"/>` : ''}
      <text x="${W - R + 4}" y="${y + 11.5}" class="l-v">${fmt('vol', t / md.bank, 0)}</text><text x="${W}" y="${y + 11.5}" text-anchor="end" class="l-p">${i ? `${loss >= 0 ? '+' : '−'}${Math.abs(loss).toFixed(1)} %` : ''}</text>`;
  }).join('');
  const opH = lastCond ? lastCond.operatingH * lastCond.nShifts : 0;
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-svg pr-loss">${rows}</svg>
    <p class="pr-note">${bcU()} per operating hour (shift minus meetings). Overall ${(v.at(-1)[1] / top * 100).toFixed(0)} % of fleet capacity. × ${fmtH(opH)} operating per day = ${fmt('vol', r.prod.dayT / md.bank, 0)} ${bcU()}/day. Bottleneck: ${esc(r.prod.bottleneck)} (loaders ${(r.prod.loaderEff * 100).toFixed(0)} % busy, trucks ${(r.prod.truckEff * 100).toFixed(0)} %).</p>`;
}
// One row per weather day type in the schedule: days, then cycle / MF / output on such a day (in its most typical month)
function reportDayTypes(md) {
  const sr = seasonResult; if (!sr || !sr.rows.length || !result) return '';
  const acc = {}; let tot = 0;
  sr.rows.forEach(r => r.types.forEach(t => { const w = (t.share || 0) * r.workDays; if (!(w > 0)) return; tot += w;
    const a = acc[t.key] || (acc[t.key] = { t, w: 0, best: -1, row: r }); a.w += w; if (w > a.best) { a.best = w; a.row = r; a.t = t; } }));
  const order = ['dry', 'packed', 'light', 'heavy', 'rain', 'fog', 'thaw'];
  const list = Object.values(acc).sort((a, b) => order.indexOf(a.t.key) - order.indexOf(b.t.key));
  const rows = list.map(a => {
    const r = a.row, site = { ...state.site, skyId: a.t.skyId, surfaceId: a.t.surfaceId, tempC: +r.tempC.toFixed(1), date: `${r.y}-${String(r.m + 1).padStart(2, '0')}-15`, frostDepthM: r.frost ? r.frost.digM : 0 };
    let res = null, inp = null; try { inp = toEngineInput(site); res = computeScenario(inp); } catch (e) { return ''; }
    const stop = a.t.key === 'fog' ? Math.min(1, (+state.season.fogStopH || 0) / inp.cond.schedH) : 0;
    const day = res.prod.dayT * inp.cond.condFactor * (1 - stop), T = res.trucks[0];
    return { a, r, res, day, T, sp: T ? `${fmt('speed', res.totalHaulM / T.haul.t * 3.6, 0)} / ${fmt('speed', res.totalHaulM / T.ret.t * 3.6, 0)}` : '' };
  }).filter(Boolean);
  const best = Math.max(...rows.map(x => x.day)) || 1;
  const body = rows.map(x => `<tr><td class="nw">${esc(x.a.t.label.replace(' (storm ≥ 5 cm)', '').replace(' (road thawing)', ''))}</td><td>${x.a.w.toFixed(0)}</td><td>${(x.a.w / tot * 100).toFixed(0)}</td><td>${MON[x.r.m]}</td>
    <td>${x.T ? min(x.T.ct) : '–'}</td><td>${x.sp}</td><td>${x.res.mf.toFixed(2)}</td><td><b>${fmt('vol', x.day / md.bank, 0)}</b></td><td>${((x.day / best - 1) * 100).toFixed(0)}</td></tr>`).join('');
  return `<table class="pr-t"><thead><tr><th>Day type</th><th>Work d</th><th>% days</th><th>Month</th><th>Cycle min</th><th>Speed L / E</th><th>MF</th><th>${bcU()}/day</th><th>% vs best</th></tr></thead><tbody>${body}</tbody></table>
    <p class="pr-note">Working days of each type over the schedule; cycle, speed (${unit('speed')}, ${esc(result.trucks[0]?.truck.name || '')}), MF and output for one such day in its most typical month. Fog days also lose ${+state.season.fogStopH || 0} h.</p>`;
}
// What moves the answer: each input ±10 % on the reference day, change in output
function reportSensitivity(md) {
  const r = result; if (!r || !r.season) { /* single day: still fine */ }
  const ref = r && r.season ? r.season.ref.site : state.site, saved = state;
  const run = mut => { state = clone(saved); try { mut(state); gPlan = null; const inp = toEngineInput(ref); const x = computeScenario(inp); return x.prod.tph * inp.cond.condFactor; } catch (e) { return NaN; } finally { state = saved; gPlan = null; } };
  const base = run(() => {}); if (!(base > 0)) return '';
  const A = { l: r.loaders.map(l => l.A), t: r.trucks.map(t => t.A) };
  const items = [
    ['Bucket fill factor', f => s => { s.material.fill = +s.material.fill * f; }],
    ['Haul distance (same grades)', f => s => { const p = s.profile.points, x0 = p[0][0], z0 = p[0][1]; s.profile.points = p.map(([x, z, ...rest]) => [x0 + (x - x0) * f, z0 + (z - z0) * f, ...rest]); }],
    ['Site speed limit', f => s => { s.site.speedLimitKmh = +s.site.speedLimitKmh * f; }],
    ['Job efficiency (min/h)', f => s => { s.ops.jobEffMin = Math.min(60, +s.ops.jobEffMin * f); }],
    ['Availability (all machines)', f => s => { s.loaders.filter(l => +l.count > 0).forEach((l, j) => { l.availabilityPct = Math.min(100, A.l[j] * 100 * f); }); s.trucks.filter(t => +t.count > 0).forEach((t, j) => { t.availabilityPct = Math.min(100, A.t[j] * 100 * f); }); }],
    ['Spot + dump time', f => s => { s.trucks.forEach((t, j) => { const T = r.trucks.find(x => x.tIn && x.tIn.modelId === t.modelId) || r.trucks[j]; if (!T) return; t.spotMin = T.spotS / 60 * f; t.dumpMin = T.dumpS / 60 * f; }); }],
  ];
  if (!state.profile.points || state.profile.points.length < 2) items.splice(1, 1);
  const res = items.map(([k, mk]) => ({ k, lo: run(mk(0.9)) / base - 1, hi: run(mk(1.1)) / base - 1 })).filter(x => isFinite(x.lo) && isFinite(x.hi))
    .sort((a, b) => Math.max(Math.abs(b.lo), Math.abs(b.hi)) - Math.max(Math.abs(a.lo), Math.abs(a.hi)));
  gPlan = graderPlan();  // the runs above cleared the cached grader plan
  const m = Math.max(0.02, ...res.flatMap(x => [Math.abs(x.lo), Math.abs(x.hi)])), W = 500, L = 172, rowH = 18, H = res.length * rowH + 16, mid = L + (W - L) / 2, half = (W - L) / 2 - 48;
  const X = d => mid + d / m * half, pc = d => `${d >= 0 ? '+' : '−'}${Math.abs(d * 100).toFixed(1)} %`;
  const bars = res.map((x, i) => { const y = 14 + i * rowH;
    const bar = (d, cls, dy) => { const x0 = Math.min(X(0), X(d)), w = Math.abs(X(d) - X(0)); return `<rect x="${x0.toFixed(1)}" y="${y + dy}" width="${Math.max(0.5, w).toFixed(1)}" height="6.5" rx="1" class="${cls}"/>`; };
    const lab = (d, txt) => `<text x="${(d >= 0 ? X(d) + 3 : X(d) - 3).toFixed(1)}" y="${y + 11.5}" text-anchor="${d >= 0 ? 'start' : 'end'}" class="l-p">${txt}</text>`;
    const same = Math.sign(x.lo) === Math.sign(x.hi) || Math.abs(x.lo) < 5e-4 || Math.abs(x.hi) < 5e-4;
    const far = Math.abs(x.lo) > Math.abs(x.hi) ? x.lo : x.hi;
    return `<text x="0" y="${y + 11.5}" class="l-k">${esc(x.k)}</text>${bar(x.lo, 't-lo', 2.5)}${bar(x.hi, 't-hi', 9.5)}${same ? lab(far, `${pc(x.lo)} / ${pc(x.hi)}`) : lab(x.lo, pc(x.lo)) + lab(x.hi, pc(x.hi))}`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="pr-svg pr-loss"><rect x="${L}" y="3" width="8" height="6.5" class="t-lo"/><text x="${L + 11}" y="10" class="s-ax">input −10 %</text><rect x="${L + 80}" y="3" width="8" height="6.5" class="t-hi"/><text x="${L + 91}" y="10" class="s-ax">input +10 %</text>
    <line x1="${mid}" x2="${mid}" y1="13" y2="${H}" class="s-base"/>${bars}</svg>
    <p class="pr-note">Change in ${bcU()} per day when one input moves 10 % (reference day, everything else fixed); labels read −10 % / +10 %. Biggest lever on top. Passes are whole numbers, so bucket fill can step the wrong way. Availability is capped at 100 %, job efficiency at 60 min/h.</p>`;
}
function detailedReport(c) {
  const { r, p, md, tgt, st, o, verdict, N, nL, rise, fall, mat, kv, bcmDay, bcmShift, nSh, dates, tile } = c;
  const sr = seasonResult, f = r.fuel, s = st.site, g = gPlan, pr = (+o.passRule === 0 || o.passRule === 'exact') ? 1 : 0;
  const sn = n => n.replace(/^(CAT|John Deere|Komatsu|Volvo|P&H)\s+/i, '');
  const pairRows = r.trucks.flatMap(t => t.pairs.map((q, j) => { const l = r.loaders[j], sf = setupFactor(l);
    return `<tr><td class="wrap">${esc(sn(l.model.name))} → ${esc(sn(t.truck.name))}</td><td>${fmt('vol', q.bucketM3, 1)} <small>${Math.round((q.ff || 0) * 100)} %</small></td><td>${fmt('mass', q.bucketT, 1)}</td>
      <td>${(+q.nW).toFixed(1)} / ${(+q.nV).toFixed(1)}</td><td><b>${(+q.n).toFixed(pr)}</b> <small>${q.governs === 'weight' ? 'wt' : q.governs === 'volume' ? 'vol' : esc(q.governs || '')}</small></td><td>${fmt('mass', q.loadT, 1)}${q.overloadPct > 0.5 ? ` <b>+${q.overloadPct.toFixed(0)}%</b>` : ''}</td>
      <td>${swingOf(l)}° · ${sf.factor.toFixed(2)}</td><td>${q.frost && q.frost.share > 0.005 ? `${(q.frost.share * 100).toFixed(0)} %` : '–'}</td><td>${q.tc.toFixed(1)}</td><td><b>${min(q.loadTimeS)}</b></td></tr>`; })).join('');
  const truckRows = r.trucks.map(t => { const q = t.pairs[0] || {};
    return `<tr><td class="nw">${esc(t.truck.name)}</td><td>${t.n}</td><td>${(t.A * 100).toFixed(0)}</td><td>${fmt('mass', q.ratedT || 0, 1)}</td><td>${fmt('mass', t.loadT, 1)}</td><td>${q.volFillPct ? q.volFillPct.toFixed(0) : '–'}</td>
      <td>${fmt('mass', t.gmwLoaded / 1000, 0)}</td><td>${min(t.spotS)}</td><td>${min(t.dumpS)}</td><td><b>${min(t.ct)}</b></td><td>${fmt('fuel', t.fuelL / t.ct * 3600, 0)}</td></tr>`; }).join('');
  const inRows = [
    ['Material', `${esc(mat?.name || '')} · ${fmt('dens', md.bank, 2)} ${unit('dens')} in situ · swell ${(+st.material.swellPct || 0).toFixed(0)} % · ${fmt('dens', md.loose, 2)} loose · fill ${Math.round((+st.material.fill || 0) * 100)} %${st.material.frostOn && +st.material.moisturePct > 0 ? ` · frost on, ${+st.material.moisturePct} % moisture` : ''}`],
    ['Dates', `${esc(s.date || todayISO())} → ${esc(st.season.end || 'target')} · weather ${esc(levelLabel(st.season.level).toLowerCase())} · fog stop ${+st.season.fogStopH || 0} h`],
    ['Shifts', `${shiftSummary()} · meetings ${o.nonProdMin} min · job eff. ${o.jobEffMin} min/h · ${o.daysPerYear} d/yr`],
    ['Standby', `face ${o.standby.faceMin} · blast ${o.standby.blastMin} · relocation ${o.standby.relocMin} · fuelling ${o.standby.fuelMin} min per shift`],
    ['Method', `passes: ${o.passRule === 'third' ? 'last pass if ≥ ⅓ bucket' : esc(o.passRule)} · travel: ${o.travelModel === 'sim' ? 'rimpull simulation' : 'steady speed'} · bunching ${o.bunching} · binomial availability ${o.binomialAvail === false ? 'off' : 'on'}`],
  ];
  const inputs = `<table class="pr-kv">${kv(inRows.slice(0, 3))}</table><table class="pr-kv">${kv(inRows.slice(3))}</table>`;
  const roadKv = kv([
    ['Profile', `${fmtU('len', r.totalHaulM, 0)} · climb ${fmt('len', rise, 0)} / descent ${fmt('len', fall, 0)} ${unit('len')} loaded · max ${Math.max(...r.segs.map(x => x.grade)).toFixed(1)} % / ${Math.min(...r.segs.map(x => x.grade)).toFixed(1)} %`],
    ['Road', `${esc(byId(ROADS, s.roadId)?.name.split(',')[0] || '')} · RR ${r.road.rr.toFixed(1)} % · μ ${r.road.mu.toFixed(2)} (reference day) · limit ${fmtU('speed', s.speedLimitKmh, 0)}, downhill ${fmtU('speed', s.downhillLimitKmh, 0)}`],
    ['Graders', `${esc(byId(GRADING, s.gradingId)?.name || '')}${g && g.interval ? ` · ${g.count} × ${esc(g.gm.name)}${g.countSet ? '' : ' (recommended)'} · every ${fmtH(g.interval)}${g.coverage < 0.995 ? ` · covers ${Math.round(g.coverage * 100)} % of the step up` : ''}` : ''} · ${s.crushedRock ? 'crushed rock' : 'no crushed rock'} · ${s.waterTruck ? 'water truck' : 'no water truck'}`],
  ]);
  return `<header class="pr-head"><div><small>Match Factor Calculator · detailed production scenario</small><h1>${esc(scenarioName())}</h1>
      <p>${esc(mat?.name || '')} · ${esc(dates)} · ${fmtU('len', r.totalHaulM, 0)} one-way haul · ${shiftSummary()} · ${nL} loader${nL > 1 ? 's' : ''} · ${N} trucks</p></div>
      <div class="pr-mf"><span>Match factor</span><b>${r.mf.toFixed(2)}</b><em>with availability ${r.mfAvail.toFixed(2)}</em><small>${esc(verdict)}</small></div></header>
    <section class="pr-hero pr-hero-t">
      ${tile(`${bcU()} per day`, fmt('vol', bcmDay, 0), r.season ? 'season average per working day' : 'per working day', 'hero')}
      ${tile(`${bcU()} per shift`, fmt('vol', bcmShift, 0), `${nSh} shift${nSh > 1 ? 's' : ''}/day`)}
      ${tile(`${lcU()} / tonnes per day`, `${fmt('vol', p.dayT / md.loose, 0)} · ${fmt('mass', p.dayT, 0)}`, `swell ${(+st.material.swellPct || 0).toFixed(0)} %`)}
      ${tile('Fuel · CO₂ per day', `${fmt('fuel', f.lPerT * p.dayT, 0)} ${unit('fuel')} · ${fmt('mass', f.co2KgPerT * p.dayT / 1000, 1)} ${unit('mass')}`, `${fmt('fuel', f.lPerT * md.bank, 2)} ${unit('fuel')}/${bcU()}`)}
      ${tgt.ok ? tile('Target', `${fmt('vol', tgt.V, 0)} ${volU(tgt.basis)}`, `${tgt.totalLoads.toLocaleString('en-US')} truck loads`) : tile('Per year', `${fmt('vol', p.yearT / md.bank / 1e6, 2)} M ${bcU()}`, `${o.daysPerYear} working days`)}
      ${tgt.ok ? finishWindow(tgt) : ''}
    </section>
    <div class="pr-3">
      <div>
        ${sr && sr.rows.length ? `<section><h2>Production schedule — ${bcU()} per working day</h2>${reportMonths(sr, md, bcmDay)}</section>
        <section><h2>Month by month</h2>${reportMonthTable(md)}</section>
        <section><h2>Cumulative progress and weather range</h2>${reportCum(md, tgt)}</section>` : ''}
      </div>
      <div>
        <section><h2>From fleet capacity to actual output</h2>${reportLosses(r, md)}</section>
        <section><h2>Loading — each excavator and truck pair</h2><table class="pr-t"><thead><tr><th>Excavator → truck</th><th>Bucket ${unit('vol')} · fill</th><th>${unit('mass')}/pass</th><th>Passes wt / vol</th><th>Used</th><th>Load ${unit('mass')}</th><th>Swing · setup ×</th><th>Frozen</th><th>Bucket s</th><th>Load min</th></tr></thead><tbody>${pairRows}</tbody></table>
          <p class="pr-note">Passes by weight (payload ÷ t/pass) and by volume (body ÷ bucket); the rule that limits first governs (wt / vol). Setup × = bucket-cycle factor for bench / floor; frozen = share of the face in frozen ground.</p></section>
        <section><h2>Trucks</h2><table class="pr-t"><thead><tr><th>Truck</th><th>No.</th><th>Avail. %</th><th>Rated ${unit('mass')}</th><th>Carried ${unit('mass')}</th><th>Body %</th><th>Loaded GMW</th><th>Spot</th><th>Dump</th><th>Cycle min</th><th>Fuel ${unit('fuel')}/h</th></tr></thead><tbody>${truckRows}</tbody></table></section>
        <section><h2>Truck cycle (min)</h2>${reportCycleBars(r)}</section>
        <section><h2>How many trucks?</h2>${reportSweep(r, md)}</section>
      </div>
      <div>
        ${sr && sr.rows.length ? `<section><h2>Weather day types</h2>${reportDayTypes(md)}</section>` : ''}
        <section><h2>What moves the answer — inputs ±10 %</h2>${reportSensitivity(md)}</section>
        <section><h2>Haul road — elevation and speed</h2>${reportSpeedSVG(r)}<table class="pr-kv">${roadKv}</table></section>
      </div>
    </div>
    <div class="pr-bot">
      <section><h2>Inputs</h2><div class="pr-kv2">${inputs}</div></section>
      ${r.warnings.length ? `<section class="pr-warn"><h2>Check (${r.warnings.length})</h2><ul>${r.warnings.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : '<section></section>'}
    </div>
    <footer><span>Printed ${todayISO()} · ${getSystem() === 'si' ? 'metric' : 'imperial'} units · match factor Burt &amp; Caccetta (2008) · values marked estimate are listed in Equipment Data · method and sources on the Method &amp; Sources tab</span><span>youmansyuan.github.io/match-factor-calculator</span></footer>`;
}
function buildReport(mode = printMode) {
  const el = $('#print-report'), r = result; if (!el || !r) return;
  const p = r.prod, md = matDerived(), tgt = targetCalc(r), wf = waterfall(), st = state, o = st.ops, sr = seasonResult;
  const [verdict] = mfMessage(r.mf), N = r.trucks.reduce((s, t) => s + t.n, 0);
  const rise = r.segs.reduce((s, x) => s + Math.max(0, x.z1 - x.z0), 0), fall = r.segs.reduce((s, x) => s + Math.max(0, x.z0 - x.z1), 0);
  const mat = byId(MATERIALS, st.materialId), kv = rows => rows.filter(Boolean).map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
  const active = st.loaders.filter(x => +x.count > 0), nL = active.reduce((s, x) => s + +x.count, 0);
  const bcmDay = p.dayT / md.bank, bcmShift = p.shiftT / md.bank, nSh = lastCond ? lastCond.nShifts : 1;
  const opH = lastCond ? lastCond.operatingH : 0;
  const dates = r.season ? `${r.season.from} → ${r.season.to}` : (st.site.date || todayISO());
  // fleet cards
  const loaderCards = r.loaders.map((l, j) => {
    const raw = active[j] || {}, b = l.model.buckets.find(x => x.id === raw.bucketId) || {}, f = setupFactor(l), side = byId(LOADING_SIDES, l.loadingSide || 'single');
    const tc = r.trucks[0]?.pairs[j]?.tc;
    return `<div class="pr-unit"><div class="pr-n">${+raw.count || 1}<small> ×</small></div><div><b>${esc(l.model.name)}</b><small>${fmtU('vol', l.bucketM3, 1)} ${l.model.cls === 'shovel' ? 'dipper' : 'bucket'}${b.maxT ? ` (≤ ${fmtU('mass', b.maxT, 0)}/pass)` : ''} · cycle ${tc ? tc.toFixed(1) : '—'} s · ${esc(f.setup ? f.setup.short : '')}${f.setup && f.setup.id === 'bench' ? ` ${fmtU('len', +l.benchHeightM || 0, 1)}` : ''} · ${esc(side ? side.short : '')} · avail.&nbsp;${(l.A * 100).toFixed(0)}&nbsp;%</small></div></div>`;
  }).join('');
  const truckCards = r.trucks.map(t => `<div class="pr-unit"><div class="pr-n">${t.n}<small> ×</small></div><div><b>${esc(t.truck.name)}</b><small>${fmtU('mass', t.loadT, 1)} per load · ${t.pairs.map(x => (+x.n).toFixed(o.passRule === 'exact' ? 1 : 0)).join(' / ')} passes · cycle ${min(t.ct)} min · avail.&nbsp;${(t.A * 100).toFixed(0)}&nbsp;%</small></div></div>`).join('');
  const cyc = r.trucks.map(t => `<tr><td class="nw"><b>${esc(t.truck.name)}</b></td><td>${min(t.spotS)}</td><td>${min(t.loadTimeS)}</td><td>${min(t.haul.t)}</td><td>${min(t.dumpS)}</td><td>${min(t.ret.t)}</td><td><b>${min(t.ct)}</b></td><td>${fmt('speed', r.totalHaulM / t.haul.t * 3.6, 0)} / ${fmt('speed', r.totalHaulM / t.ret.t * 3.6, 0)} ${unit('speed')}</td></tr>`).join('');
  const warn = r.warnings.slice(0, 3);
  const tile = (k, v, s, cls = '') => `<div class="pr-tile ${cls}"><span>${k}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const cycSec = `<section><h2>Truck cycle (min)</h2><table class="pr-t"><thead><tr><th>Truck</th><th>Spot</th><th>Load</th><th>Haul</th><th>Dump</th><th>Return</th><th>Cycle</th><th>Speed L / E</th></tr></thead><tbody>${cyc}</tbody></table>
        <p class="pr-note">Cycle shown for ${r.season ? `the most common day: ${esc(r.season.ref.label.toLowerCase())} (${esc(r.season.ref.month)})` : 'the checked day'}.</p></section>`;
  const inpSec = `<section><h2>Inputs</h2><table class="pr-kv">${kv([
        ['Material', `${fmt('dens', md.bank, 2)} ${unit('dens')} in situ · ${fmt('dens', md.loose, 2)} loose${st.material.frostOn && +st.material.moisturePct > 0 ? ` · frost on (${+st.material.moisturePct} % moisture)` : ''}`],
        ['Weather', r.season ? esc(levelLabel(st.season.level)) : esc(weatherLabel(r))],
        ['Time', `${fmtH(opH)} operating per shift · job eff. ${o.jobEffMin} min/h · ${o.daysPerYear} d/yr`],
      ])}</table></section>`;
  const roadSec = `<section><h2>Haul road</h2>${profileSVG(r)}<table class="pr-kv">${kv([
        ['Profile', `${fmtU('len', r.totalHaulM, 0)} · climb ${fmt('len', rise, 0)} / descent ${fmt('len', fall, 0)} ${unit('len')} loaded`],
        ['Road', `${esc(byId(ROADS, st.site.roadId)?.name.split(',')[0] || '')} · RR ${r.road.rr.toFixed(1)} % · μ ${r.road.mu.toFixed(2)}`],
        ['Graders', `${esc(byId(GRADING, st.site.gradingId)?.name || '')}${gPlan && gPlan.interval ? ` · ${gPlan.count} × ${esc(gPlan.gm.name)}${gPlan.coverage < 0.995 ? ` (${Math.round(gPlan.coverage * 100)} % of the step up)` : ''}` : ''}${st.site.crushedRock ? ' · crushed rock' : ''}${st.site.waterTruck ? ' · water truck' : ''}`],
        ['Limits', `site ${fmtU('speed', st.site.speedLimitKmh, 0)}`],
      ])}</table></section>`;
  el.classList.toggle('pr-tab', mode === 'tabloid');
  if (mode === 'tabloid') { el.innerHTML = detailedReport({ r, p, md, tgt, wf, st, o, verdict, N, nL, rise, fall, mat, kv, bcmDay, bcmShift, nSh, dates, loaderCards, truckCards, tile }); return; }
  el.innerHTML = `<header class="pr-head"><div><small>Match Factor Calculator · production scenario</small><h1>${esc(scenarioName())}</h1>
      <p>${esc(mat?.name || '')} · ${esc(dates)} · ${fmtU('len', r.totalHaulM, 0)} one-way haul · ${shiftSummary()}</p></div>
      <div class="pr-mf"><span>Match factor</span><b>${r.mf.toFixed(2)}</b><em>with availability ${r.mfAvail.toFixed(2)}</em><small>${esc(verdict)}</small></div></header>
    <section class="pr-hero">
      ${tile(`${bcU()} per day`, fmt('vol', bcmDay, 0), r.season ? 'season average per working day' : 'per working day', 'hero')}
      ${tile(`${bcU()} per shift`, fmt('vol', bcmShift, 0), `${nSh} shift${nSh > 1 ? 's' : ''} per day · ${fmt('vol', p.tph / md.bank, 0)} ${bcU()}/operating h`)}
      ${tile(`${lcU()} per day`, fmt('vol', p.dayT / md.loose, 0), `at the dump · swell ${(+st.material.swellPct || 0).toFixed(0)} %`)}
      ${tile('Tonnes per day', fmt('mass', p.dayT, 0), `${fmtU('rate', p.tph, 0)} · ${fmt('mass', p.yearT / 1e6, 2)} M ${unit('mass')}/yr`)}
    </section>
    <section class="pr-hero pr-hero2">
      ${tgt.ok ? tile('Target', `${fmt('vol', tgt.V, 0)} ${volU(tgt.basis)}`, `${tgt.totalLoads.toLocaleString('en-US')} truck loads`) : tile('Target', '—', 'not set')}
      ${tgt.ok ? finishWindow(tgt) : tile('Per year', `${fmt('vol', p.yearT / md.bank / 1e6, 2)} M ${bcU()}`, `${o.daysPerYear} working days`)}
      ${tile('Fleet', `${nL} loader${nL > 1 ? 's' : ''} · ${N} trucks`, `MF = 1 at ${r.trucksForMF1 ? r.trucksForMF1.toFixed(1) : '—'} trucks · deploy ${Math.ceil(r.trucksForMF1WithAvail || 0)} incl. availability`)}
      ${tile('Bottleneck', esc(p.bottleneck), `loaders ${(p.loaderEff * 100).toFixed(0)} % busy · trucks ${(p.truckEff * 100).toFixed(0)} % · breakdown loss ${((p.availLoss || 0) * 100).toFixed(0)} %`)}
    </section>
    <div class="pr-fleet"><section><h2>Loading units</h2>${loaderCards}</section><section><h2>Trucks</h2>${truckCards}</section></div>
    ${wf.shifts.length > 1 ? `<section><h2>Where the shift time goes</h2>${reportGantt(wf)}</section>` : `<div class="pr-cols"><section><h2>Where the shift time goes</h2>${reportGantt(wf)}</section>${roadSec}</div>`}
    ${sr && sr.rows.length ? `<section><h2>Production schedule — ${bcU()} per working day</h2>${reportMonths(sr, md, bcmDay)}</section>` : ''}
    <div class="pr-cols pr-cols2">
      ${wf.shifts.length > 1 ? `<div>${cycSec}${inpSec}</div>${roadSec}` : `${cycSec}${inpSec}`}
    </div>
    ${warn.length ? `<section class="pr-warn"><h2>Check</h2><ul>${warn.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}
    <footer><span>Printed ${todayISO()} · ${getSystem() === 'si' ? 'metric' : 'imperial'} units · match factor Burt &amp; Caccetta (2008) · values marked estimate are listed in Equipment Data</span><span>youmansyuan.github.io/match-factor-calculator</span></footer>`;
}

// ------------------------------------------------------------------ events
function wire() {
  document.addEventListener('input', e => { if (e.target.dataset.bind) onBoundInput(e); });
  document.addEventListener('change', e => { if (e.target.dataset.bind && (e.target.tagName === 'SELECT' || e.target.type === 'checkbox')) onBoundInput(e); });
  document.addEventListener('click', e => { if (e.target.closest('.info')) e.preventDefault(); }, true);
  document.addEventListener('mouseover', e => { const i = e.target.closest && e.target.closest('.info'); if (i) i.classList.toggle('flip', i.getBoundingClientRect().left > innerWidth / 2); });
  document.addEventListener('click', e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { const [k, i] = rm.dataset.rm.split('.'); state[k].splice(+i, 1); renderRows(); schedule(); }
  });
  document.addEventListener('change', e => { if (e.target.classList && e.target.classList.contains('sel-material')) { setMaterial(e.target.value); renderRows(); renderMaterialFields(); schedule(); } });
  const cd = $('#climate-dlg');
  document.addEventListener('click', e => { if (e.target.closest('#climate-open, [data-climate-open]')) { renderBound(); cd.showModal(); } });
  $('#climate-close').onclick = () => cd.close();
  cd.addEventListener('click', e => { if (e.target === cd) cd.close(); });
  $('#climate-reset').onclick = () => { state.season.climate = {}; renderBound(); schedule(); };
  $('#add-loader').onclick = () => { state.loaders.push({ ...clone(DEFAULTS.loaders[0]), modelId: 'cat385cl', bucketId: 'hb46' }); renderRows(); schedule(); };
  $('#add-truck').onclick = () => { state.trucks.push({ ...clone(DEFAULTS.trucks[0]), modelId: 'jd460p', count: 2 }); renderRows(); schedule(); };
  $('#profile-sample').onclick = loadSample;
  $('#profile-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const p = parseProfile(await f.text()); state.profile.points = p.points; state.profile.name = `${f.name} (${p.kind}, ${p.points.length} points)`; $('#profile-name').textContent = state.profile.name; run(); }
    catch (err) { $('#profile-name').textContent = `⚠ ${err.message}`; }
    e.target.value = '';
  };
  $('#sel-speed-truck').onchange = () => renderCharts();
  $('#sel-sweep').onchange = () => renderCharts();
  $$('.unit-toggle button').forEach(b => b.onclick = () => { state.units = b.dataset.units; setSystem(b.dataset.units); $$('.unit-toggle button').forEach(x => x.classList.toggle('active', x === b)); renderRows(); renderDocs(); run(); });
  $$('.tab').forEach(b => b.onclick = () => switchView(() => {
    $$('.tab').forEach(x => x.classList.toggle('active', x === b)); $$('.tabpanel').forEach(p => p.classList.toggle('active', p.id === `tab-${b.dataset.tab}`));
    $('#projbar').hidden = !['visual', 'calc', 'sched'].includes(b.dataset.tab); setHdrH();
    if (b.dataset.tab === 'equip') renderDocs(); try { localStorage.setItem('mfc-tab', b.dataset.tab); } catch (e) { /* ignore */ }
  }));
  $$('#calc-sub button').forEach(b => b.onclick = () => switchView(() => setSub(b.dataset.sub)));
  window.addEventListener('resize', setHdrH);
  $('#btn-export').onclick = exportCSV;
  $('#sched-csv').onclick = () => { const s = schedRows(); if (!s) return; const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const L = [['Month', 'From', 'To', 'Working days', `Avg air temp (${unit('temp')})`, 'Snow days', 'Fog days', 'Break-up days', `Dig-face frost depth (${unit('len')})`, `${unit('mass')}/day`, `${bcU()}/day`, `${lcU()}/day`, `Month ${unit('mass')}`, `Month ${bcU()}`, `Month ${lcU()}`, `Cumulative ${unit('mass')}`, '% of target'].map(q).join(',')];
    s.rows.forEach(r => L.push([r.label, r.from, r.to, r.wd.toFixed(1), fmt('temp', r.temp, 1), dd((r.mix.heavy || 0) + (r.mix.light || 0)), dd(r.mix.fog || 0), dd(r.mix.thaw || 0), fmt('len', r.frostM, 2), fmt('mass', r.tpd, 0), fmt('vol', r.tpd / s.md.bank, 0), fmt('vol', r.tpd / s.md.loose, 0), fmt('mass', r.t, 0), fmt('vol', r.t / s.md.bank, 0), fmt('vol', r.t / s.md.loose, 0), fmt('mass', r.cum, 0), s.target ? (r.cum / s.target * 100).toFixed(1) : ''].map(q).join(',')));
    download(`${fileSafe(scenarioName())} - production schedule.csv`, L.join('\n'), 'text/csv'); };
  $('#btn-print').onclick = () => { setPage('letter'); window.print(); };
  $('#btn-print-tab').onclick = () => { setPage('tabloid'); window.print(); };
  window.addEventListener('beforeprint', () => { buildReport(); fitReport(); printTitle = document.title; document.title = scenarioName(); });
  window.addEventListener('afterprint', () => { if (printTitle) document.title = printTitle; setPage('letter'); });
  $('#btn-save').onclick = () => { state.name = scenarioName(); renderBound(); save(); download(`${fileSafe(state.name)}.json`, JSON.stringify(state, null, 1), 'application/json'); };
  $('#scenario-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { state = migrate(JSON.parse(await f.text())); state.name = f.name.replace(/\.json$/i, ''); boot(); $('#scn-name').value = state.name; } catch (err) { alertBox(`Could not open scenario: ${err.message}`); }
    e.target.value = '';
  };
  $('#btn-reset').onclick = () => { const pts = state.profile.points, nm = state.profile.name; state = clone(DEFAULTS); state.profile.points = pts; state.profile.name = nm; boot(); };
}
// Each tab (and each Detailed section) keeps its own scroll position
let curSub = (() => { try { return localStorage.getItem('mfc-sub') || 'equip'; } catch (e) { return 'equip'; } })();
const scrollMem = {};
const viewKey = () => { const t = document.querySelector('.tab.active')?.dataset.tab || 'visual'; return t === 'calc' ? `calc:${curSub}` : t; };
function switchView(fn) { scrollMem[viewKey()] = window.scrollY; fn(); const y = scrollMem[viewKey()] || 0; requestAnimationFrame(() => window.scrollTo(0, y)); }
function setSub(id) {
  curSub = id;
  $$('#calc-sub button').forEach(b => b.classList.toggle('active', b.dataset.sub === id));
  $$('[data-sec]').forEach(el => { el.hidden = id !== 'all' && el.dataset.sec !== id; });
  try { localStorage.setItem('mfc-sub', id); } catch (e) { /* ignore */ }
}
function setHdrH() { const h = document.querySelector('.topbar'); if (h) document.documentElement.style.setProperty('--hdr-h', `${h.offsetHeight}px`); }
function setMaterial(id) { state.materialId = id; state.material = { ...pickMat(id) }; $$('.sel-material').forEach(s => { s.value = id; }); renderMaterialFields(); }
function renderMaterialFields() { const b = $('#bank-field'); if (b) b.hidden = !matDerived().isBlast; }
function renderSiteDerived() {
  const c = lastCond, md = matDerived(); if (!c) return;
  const el = $('#site-derived');
  if (el) el.innerHTML = `${result && result.season ? `Most common day (${esc(result.season.ref.label)}, ${result.season.ref.month}): ` : 'Checked day: '}${result && result.season ? `Air <b>${fmt("temp", c.tempC, 0)} ${unit("temp")}</b> (month average at the haul road)` : `Month average <b>${fmt("temp", c.tempAuto, 0)} ${unit("temp")}</b>${state.site.tempC === "" ? " (used)" : ""}`} · daylight ${hToClock(c.sun.sunrise)}–${hToClock(c.sun.sunset)} (${c.sun.dayLenH.toFixed(1)} h) · dark ${(c.darkFrac * 100).toFixed(0)} % of shift time<br>Water truck: <b>${esc(c.water.label)}</b>${c.dust > 0 ? ` · dust ${c.dust >= 0.5 ? 'heavy' : 'light'} (speed cap ${c.capKmh ? fmtU('speed', c.capKmh, 0) : 'none'})` : ''}${c.sky.capKmh ? ` · visibility cap ${fmtU('speed', c.sky.capKmh, 0)}` : ''}`;
  const gEl = $('#grader-derived'); if (gEl) gEl.innerHTML = graderText();
  const fEl = $('#frost-derived');
  if (fEl) fEl.innerHTML = frostText();
  const mEl = $('#material-derived');
  if (mEl) mEl.innerHTML = `Loose density in the truck <b>${fmt('dens', md.loose, getSystem() === 'si' ? 3 : 0)} ${unit('dens')}</b> (load factor ${md.loadFactor.toFixed(3)})${md.isBlast ? ` · BCM uses solid rock ${fmt('dens', md.bank, getSystem() === 'si' ? 2 : 0)} ${unit('dens')}` : ''}`;
  const tEl = $('#time-derived');
  if (tEl) tEl.innerHTML = `${c.shifts.map(x => `${esc(x.name)} ${hToClock(x.start)}–${hToClock(x.end)} = <b>${x.lenH.toFixed(1)} h</b>, operating ${x.operatingH.toFixed(2)} h, ${(x.darkFrac * 100).toFixed(0)} % dark`).join('<br>')}<br>Utilization <b>${(c.utilization * 100).toFixed(1)} %</b> (trucks ${(c.utilization * c.truckUtil * 100).toFixed(1)} %) · condition factor <b>${c.condFactor.toFixed(3)}</b>`;
  const tg = $('#target-derived'); if (tg) tg.innerHTML = targetText();
  renderMaterialFields();
}
async function loadProfileFile(f) {
  const p = parseProfile(await f.text()); state.profile.points = p.points; state.profile.name = `${f.name} (${p.kind}, ${p.points.length} points)`; $('#profile-name').textContent = state.profile.name;
}
function alertBox(msg) { $('#warnings').innerHTML = `<b>${esc(msg)}</b>`; }
function renderDocs() { renderEquipment($('#equip-content')); renderMethod($('#method-content')); }

function boot() {
  setSystem(state.units || 'si');
  $$('.unit-toggle button').forEach(x => x.classList.toggle('active', x.dataset.units === getSystem()));
  setSub(curSub);   initSelects(); renderClimateTable(); normaliseRows(); renderRows(); renderDocs();
  $('#profile-name').textContent = state.profile.name || '';
  if (!state.profile.points) loadSample(); else run();
}
function setProfile(pts, name) { state.profile.points = pts; if (name) state.profile.name = name; $('#profile-name').textContent = state.profile.name; schedule(); }
// The editor always shows loading point on the left: if "Reverse direction" was ticked, flip the stored points once.
function editProfile() {
  const pr = state.profile;
  if (pr.reverse && pr.points && pr.points.length > 1) { const L = pr.points.at(-1)[0]; pr.points = pr.points.map(p => [L - p[0], p[1]]).reverse(); pr.reverse = false; renderBound(); }
  openProfileEditor();
}
wire();
initProfileEditor({ state: () => state, setProfile, schedule });
$('#profile-edit').onclick = editProfile;
initVisual({
  state: () => state, getPath: p => getPath(state, p), setPath: (p, v) => setPath(state, p, v), schedule, renderRows, renderBound, normaliseRows, setMaterial,
  newTruck: () => clone(DEFAULTS.trucks[0]), newLoader: () => clone(DEFAULTS.loaders[0]), loadSample, loadProfileFile,
  cond: () => lastCond, matDerived, weatherLabel, shiftSummary, infoHTML, waterfall, targetCalc, targetText, volU, setupFactor, swingOf, waterfallHTML, bcU, lcU, setProfile, editProfile, frostText, graderText,
});
boot();
try { const t = localStorage.getItem('mfc-tab'); if (t) document.querySelector(`.tab[data-tab="${t}"]`)?.click(); } catch (e) { /* ignore */ }
