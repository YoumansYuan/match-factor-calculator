import { TRUCKS, LOADERS, MATERIALS, ROADS, SURFACES, GRADING, SKY, VIS_SRC, MONTHLY_TEMP_C, SETUPS, KOM_CYCLE_FACTOR, CONDITIONS, ROAD_SRC, SOURCES, GRADERS, GRADER_SRC, looseOf } from './data/equipment.js?v=202612010220';
import { unit, fmt, fmtU, toDisp } from './units.js?v=202612010220';
import { steadySpeed } from './engine.js?v=202612010220';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const est = '<span class="badge est">estimate</span>';
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const docCharts = {};

function srcList(src) { return Object.entries(src).map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join(''); }
function table(rows) { return `<table class="tbl"><tbody>${rows.map(([a, b, flag]) => `<tr><td>${a}</td><td>${b}${flag ? ' ' + est : ''}</td></tr>`).join('')}</tbody></table>`; }

// ---------------------------------------------------------------- Equipment data: filter bar + one compact row per machine
const EQ_CLASSES = [
  { id: 'rigid', name: 'Rigid body trucks', group: 'truck' }, { id: 'adt', name: 'Articulated trucks (ADT)', group: 'truck' },
  { id: 'backhoe', name: 'Hydraulic excavators (backhoe)', group: 'loader' }, { id: 'shovel', name: 'Shovels (rope / face)', group: 'loader' },
  { id: 'grader', name: 'Motor graders', group: 'grader' },
];
const brandKey = b => ({ CAT: 'cat', 'John Deere': 'jd', Komatsu: 'kom', 'P&H': 'kom', Volvo: 'volvo' }[b] || 'other');
let eqFilter = (() => { try { return JSON.parse(localStorage.getItem('mfc-eq-filter')) || {}; } catch (e) { return {}; } })();
const saveEqFilter = () => { try { localStorage.setItem('mfc-eq-filter', JSON.stringify(eqFilter)); } catch (e) { /* ignore */ } };

function loaderDetail(l) {
  const e = l.estimate || {}, shovel = l.cls === 'shovel';
  const ow = l.operatingWeightKg ? (l.operatingWeightKg[0] === l.operatingWeightKg[1] ? fmtU('kg', l.operatingWeightKg[0], 0) : `${fmt('kg', l.operatingWeightKg[0], 0)}–${fmt('kg', l.operatingWeightKg[1], 0)} ${unit('kg')}`) : 'not published';
  return `<div class="equip-grid"><div>${table([
    [l.electric ? 'Drive' : 'Net power', l.electric ? `electric${l.netPowerKw ? ` — main motors ${fmtU('power', l.netPowerKw, 0)} continuous` : ''}` : fmtU('power', l.netPowerKw, 0)], ['Engine / motors', esc(l.engine)],
    ['Operating weight', ow], ['Swing speed', l.swingRpm ? `${l.swingRpm} rpm` : '—'],
    ['Cycle time by job condition (s)', Object.entries(l.cycleS).map(([k, v]) => `${k}: ${v}`).join(' · '), !!e.cycle],
    ['Altitude: power available', l.altitude.map(([a, f]) => `${fmt('len', a, 0)} ${unit('len')} → ${(f * 100).toFixed(1)} %`).join('; '), !!e.altitude],
    ['Engine load factor (fuel)', l.electric ? '— (no diesel)' : l.fuelLoadFactor, !l.electric],
  ])}<ul class="note">${srcList(l.src)}${typeof e.loadHeight === 'string' ? `<li>${est} ${esc(e.loadHeight)}</li>` : ''}${typeof e.cycle === 'string' ? `<li>${est} ${esc(e.cycle)}</li>` : ''}${l.matching ? `<li>${esc(l.matching)}</li>` : ''}</ul></div>
  <div><table class="tbl"><thead><tr><th>${shovel ? 'Dipper' : 'Bucket'}</th><th>${shovel ? 'SAE struck' : 'Heaped'} (${unit('vol')})</th><th>${shovel ? 'Dump height, door open' : 'Max loading height'} (${unit('len')})</th>${shovel ? `<th>Rated payload / pass (${unit('mass')})</th>` : `<th>Stick (${unit('len')})</th>`}</tr></thead><tbody>${l.buckets.map(b => `<tr><td>${esc(b.label)}</td><td>${fmt('vol', b.m3, 1)}</td><td>${fmt('len', b.loadHeightM, 2)}${e.loadHeight ? ' ' + est : ''}</td><td>${shovel ? fmt('mass', b.maxT, 1) : b.stickM ? fmt('len', b.stickM, 2) : '—'}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function graderDetail(g) {
  return `<div class="equip-grid"><div>${table([
    ['Standard blade (moldboard)', `${fmtU('len', g.bladeM, 2)} × ${fmtU('len', g.bladeHm, 2)} high`], ['Net power', `${fmtU('power', g.netKw, 0)} base · VHP ${g.vhpKw} kW <small>(${esc(g.engine)})</small>`],
    ['Operating weight', fmtU('kg', g.weightKg, 0)], ['Tyres', esc(g.tyres)],
    ['Overall width / length', `${fmt('len', g.widthM, 2)} / ${fmt('len', g.lengthM, 2)} ${unit('len')}`], ['Wheelbase', fmtU('len', g.wheelbaseM, 2)], ['Min. turning radius', fmtU('len', g.turnM, 1)],
    ['Top speed forward', fmtU('speed', g.topKmh, 1)], ['Forward gear speeds', `${g.gearsF.map(v => fmt('speed', v, 1)).join(' · ')} ${unit('speed')}`], ['Fuel tank', fmtU('fuel', g.fuelL, 0)],
  ])}<ul class="note"><li>${esc(GRADER_SRC)}</li><li>${esc(g.note)}</li></ul></div>
  <div><p class="note">In the calculator the blade length sets the passes across the haul road: effective blade = blade × cos 30° − 0.6 m overlap (CAT Handbook grader production), blading at 8 km/h (gears 3–4) × 0.8 efficiency — see Method, "Haul-road maintenance and graders".</p></div></div>`;
}
function eqRow(m, kind) {
  if (kind === 'grader') return `<details class="eq-row" id="eq-${m.id}" data-cls="${m.cls}" data-brand="${esc(m.brand)}" data-q="${esc(`${m.name} ${m.model} ${m.brand} ${m.type} grader`.toLowerCase())}" data-kind="grader">
    <summary><span class="eq-sw b-${brandKey(m.brand)}"></span><b>${esc(m.name)}</b><small class="eq-type">${esc(m.type)} · ${esc(m.model)}</small><span class="eq-facts"><span>blade ${fmtU('len', m.bladeM, 2)}</span><span>${fmtU('power', m.netKw, 0)}</span><span>${fmtU('kg', m.weightKg, 0)}</span></span></summary>
    <div class="eq-body">${graderDetail(m)}</div></details>`;
  const isT = kind === 'truck';
  const facts = isT
    ? `<span>${fmtU('kg', m.ratedPayloadKg, 0)}</span><span>${fmtU('vol', m.heapedM3, 0)} heaped</span><span>${fmtU('power', m.netPowerKw, 0)}</span><span>${fmtU('speed', m.topSpeedKmh, 0)}</span>`
    : `<span>${m.cls === 'shovel' ? 'dipper' : 'bucket'} ${fmt('vol', Math.min(...m.buckets.map(b => b.m3)), 1)}–${fmtU('vol', Math.max(...m.buckets.map(b => b.m3)), 1)}</span><span>${m.electric ? 'electric' : fmtU('power', m.netPowerKw, 0)}</span><span>${m.operatingWeightKg ? fmtU('kg', m.operatingWeightKg[0], 0) : ''}</span><span>cycle C ${m.cycleS.C} s</span>`;
  const n = Object.keys(m.estimate || {}).length;
  return `<details class="eq-row" id="eq-${m.id}" data-cls="${m.cls}" data-brand="${esc(m.brand)}" data-q="${esc(`${m.name} ${m.brand} ${m.type}`.toLowerCase())}" data-kind="${kind}">
    <summary><span class="eq-sw b-${brandKey(m.brand)}"></span><b>${esc(m.name)}</b><small class="eq-type">${esc(m.type)}</small><span class="eq-facts">${facts}</span>${n ? `<span class="badge est">${n} estimated</span>` : ''}</summary>
    <div class="eq-body">${isT ? truckDetail(m) : loaderDetail(m)}</div></details>`;
}
// ---- truck performance helpers (sea level, new machine, traction not limiting) — same engine function as the calculator
const PERF_CTX = { mu: 1, altitudeM: 0, powerFactor: 1, tempC: 20, hotRetarderDeratePerC: 0, rr: 0, speedLimitKmh: 0, downhillLimitKmh: 0, downhillGradePct: -99 };
const upV = (t, kg, tr) => { const r = steadySpeed(t, kg, tr, PERF_CTX); return r.flag && /cannot climb/.test(r.flag) ? null : r.v; };
const downV = (t, kg, g) => { const r = steadySpeed(t, kg, -g, PERF_CTX); return r.flag ? null : r.v; };
const TR_LINES = [5, 10, 15, 20];
const RET_LINES = [5, 10, 15];
const PERF_ROWS = [2, 4, 6, 8, 10, 12, 15, 20];
function curveKind(t, k) {
  const e = t.estimate || {};
  if (e[k]) return { txt: typeof e[k] === 'string' ? e[k] : 'generated from published power', est: true };
  if (e.curves) return { txt: 'OEM chart of the previous model (same engine)', est: true };
  return { txt: 'digitised from the OEM chart', est: false };
}
function truckDetail(t) {
  const e = t.estimate || {};
  const emptyT = t.emptyKg / 1000, gmwT = t.gmwKg / 1000;
  const dims = [['length', t.lengthM], ['width', t.widthM], ['height', t.heightM], ['wheelbase', t.wheelbaseM]].filter(([, v]) => v);
  const rim = curveKind(t, 'rimpull'), ret = curveKind(t, 'retarder');
  const peakKw = Math.max(...t.rimpull.filter(([v]) => v > 0).map(([v, f]) => f * 9.80665 * v / 3.6));
  const stall = t.rimpull[0][1];
  const rows = PERF_ROWS.map(g => {
    const uL = upV(t, t.gmwKg, g), uE = upV(t, t.emptyKg, g), dL = downV(t, t.gmwKg, g), dE = downV(t, t.emptyKg, g);
    const c = v => v == null ? '<span class="muted">—</span>' : fmt('speed', v, 1);
    return `<tr><td>${g} %</td><td>${c(uL)}</td><td>${c(uE)}</td><td>${c(dL)}</td><td>${c(dE)}</td></tr>`;
  }).join('');
  return `<div class="eq-kpis">
    <div><span>Payload</span><b>${fmt('mass', t.ratedPayloadKg / 1000, 1)}</b><i>${unit('mass')}</i></div>
    <div><span>Gross weight</span><b>${fmt('mass', gmwT, 1)}</b><i>${unit('mass')}</i></div>
    <div><span>Payload / empty</span><b>${(t.ratedPayloadKg / t.emptyKg).toFixed(2)}</b><i>ratio</i></div>
    <div><span>Net power / GMW</span><b>${(t.netPowerKw / gmwT).toFixed(2)}</b><i>kW/t</i></div>
    <div><span>Stall rimpull</span><b>${(stall / gmwT * 100).toFixed(0)}</b><i>% of GMW</i></div>
    <div><span>Wheel power (peak)</span><b>${fmt('power', peakKw, 0)}</b><i>${unit('power')} · ${(peakKw / t.netPowerKw * 100).toFixed(0)} % of net</i></div>
  </div>
  <div class="equip-grid"><div>${table([
    ['Rated (target) payload', fmtU('kg', t.ratedPayloadKg, 0) + (t.payloadNoLinerKg ? ` <small>(${fmt('kg', t.payloadNoLinerKg, 0)} without liner)</small>` : '')],
    ['Empty operating weight', fmtU('kg', t.emptyKg, 0), !!e.weights], ['Max / target gross machine weight', fmtU('kg', t.gmwKg, 0)],
    ['Body capacity heaped (2:1) / struck', `${fmt('vol', t.heapedM3, 1)} / ${fmt('vol', t.struckM3, 1)} ${unit('vol')}${t.tailgateHeapedM3 ? ` <small>(${fmt('vol', t.tailgateHeapedM3, 1)} with tailgate)</small>` : ''}`],
    ['Engine', t.engine ? esc(t.engine) : '—'],
    ['Net / gross power', `${fmt('power', t.netPowerKw, 0)}${t.grossPowerKw ? ' / ' + fmt('power', t.grossPowerKw, 0) : ''} ${unit('power')}`, typeof e.netPower === 'string'],
    ['Top speed (loaded)', fmtU('speed', t.topSpeedKmh, 1)], ['Gears', `${esc(t.gears)}${t.gearSpeedsKmh && typeof t.gears === 'number' ? ` <small>(${t.gearSpeedsKmh.map(v => fmt('speed', v, 0)).join(' · ')} ${unit('speed')})</small>` : ''}`, !!e.gears],
    ['Driven axles', `${esc(t.driveAxle)} — weight on drivers ${(t.driverWeightFracEmpty * 100).toFixed(0)} % empty / ${(t.driverWeightFracLoaded * 100).toFixed(0)} % loaded`],
    ['Loading height', fmtU('len', t.loadingHeightM, 2), !!e.loadingHeight],
    ...(t.dumpHeightM ? [['Height at full dump', fmtU('len', t.dumpHeightM, 2)]] : []),
    ...(dims.length ? [['Dimensions', `${dims.map(([k, v]) => `${k} ${fmt('len', v, 2)}`).join(' · ')} ${unit('len')}`, !!e.dims]] : []),
    ...(t.turnRadiusM ? [['Turning radius', fmtU('len', t.turnRadiusM, 2), !!e.dims || !!e.curves]] : t.turnCircleM ? [['Clearance turning circle (diameter)', fmtU('len', t.turnCircleM, 1)]] : []),
    ['Tyres', esc(t.tires)], ...(t.fuelTankL ? [['Fuel tank', fmtU('fuel', t.fuelTankL, 0)]] : []),
    ...(t.bodyRaiseS ? [['Body raise / lower', `${t.bodyRaiseS} / ${t.bodyLowerS} s`]] : []),
    ['Default spot / dump time', `${t.defaults.spotMin} / ${t.defaults.dumpMin} min`],
    ['Altitude: power available', t.altitude.map(([a, f]) => `${fmt('len', a, 0)} ${unit('len')} → ${(f * 100).toFixed(1)} %`).join('; '), e.altitude || e.altitudeAbove3050],
    ['Rimpull curve', esc(rim.txt.length > 60 ? 'see note below' : rim.txt), rim.est],
    ['Retarder curve', esc(ret.txt.length > 60 ? 'see note below' : ret.txt) + (t.retarderKw ? ` <small>(published ${fmt('power', t.retarderKw, 0)} ${unit('power')})</small>` : ''), ret.est],
  ])}<ul class="note">${srcList(t.src)}${Object.entries(e).filter(([, v]) => typeof v === 'string').map(([, v]) => `<li>${est} ${esc(v)}</li>`).join('')}${t.matching ? `<li>${esc(t.matching)}</li>` : ''}</ul></div>
  <div class="eq-charts">
    <figure class="eq-fig"><figcaption><b>Rimpull – speed – gradeability</b><small>Dashed lines: rimpull needed at ${fmt('mass', gmwT, 0)} ${unit('mass')} GMW (loaded) for 5–20 % total resistance; dots = top speed on that grade.</small></figcaption><div class="chart-box tall"><canvas id="eqp-${t.id}"></canvas></div></figure>
    <figure class="eq-fig"><figcaption><b>Continuous grade retarding</b><small>Dashed lines: retarding needed loaded for 5–15 % effective downhill grade (grade − rolling resistance); dots = fastest safe speed.</small></figcaption><div class="chart-box"><canvas id="eqr-${t.id}"></canvas></div></figure>
    <table class="tbl eq-perf"><thead><tr><th rowspan="2">Grade %</th><th colspan="2">Uphill, total resistance (${unit('speed')})</th><th colspan="2">Downhill, effective grade (${unit('speed')})</th></tr><tr><th>loaded</th><th>empty</th><th>loaded</th><th>empty</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">Read off the curves above with the calculator's own speed routine: sea level, machine in new condition, traction not limiting, no site speed limit. Uphill = rimpull; downhill = continuous retarder (— beyond the chart: service brakes / lower gear needed). Loaded = ${fmt('mass', gmwT, 0)}, empty = ${fmt('mass', emptyT, 0)} ${unit('mass')}.</p>
  </div></div>`;
}
const trLabelPlugin = {
  id: 'trLabels',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea: a } = chart;
    ctx.save(); ctx.font = '600 10px Inter, system-ui, sans-serif'; ctx.fillStyle = css('--muted'); ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    chart.data.datasets.forEach((d, i) => {
      if (!d.trLabel || !chart.isDatasetVisible(i)) return;
      const y = chart.scales.y.getPixelForValue(d.data[0].y);
      if (y > a.top + 8 && y < a.bottom - 2) ctx.fillText(d.trLabel, a.right - 3, y - 2);
    });
    ctx.restore();
  },
};
function resistanceSets(t, gmwT, list, sign, maxV, fn) {
  const sets = [];
  list.forEach(g => {
    const F = gmwT * g / 100;
    sets.push({ label: `${g} %`, trLabel: `${sign}${g} %`, data: [{ x: 0, y: F }, { x: toDisp('speed', maxV), y: F }], borderColor: css('--muted'), borderDash: [5, 4], borderWidth: 1, pointRadius: 0, tr: true });
    const v = fn(g);
    if (v != null) sets.push({ label: `pt${g}`, data: [{ x: toDisp('speed', v), y: F }], borderColor: css('--ink'), backgroundColor: css('--panel'), pointRadius: 4, pointBorderWidth: 2, showLine: false, tr: true });
  });
  return sets;
}
function drawTruckChart(t) {
  if (!window.Chart || !t) return;
  const gmwT = t.gmwKg / 1000, maxV = Math.ceil(t.topSpeedKmh / 5) * 5;
  const base = (yMax, yTitle) => ({ maintainAspectRatio: false, animation: false, interaction: { mode: 'nearest', intersect: false },
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, filter: i => !i.text.startsWith('pt') && !/^\d+ %$/.test(i.text) } },
      tooltip: { filter: i => !i.dataset.tr, callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(1)} t at ${c.parsed.x.toFixed(1)} ${unit('speed')} (${(c.parsed.y / gmwT * 100).toFixed(1)} % of GMW)` } } },
    scales: { x: { type: 'linear', min: 0, max: toDisp('speed', maxV), title: { display: true, text: `speed (${unit('speed')})` } },
      y: { min: 0, suggestedMax: yMax, title: { display: true, text: yTitle } } } });
  const id = `eqp-${t.id}`, cv = document.getElementById(id);
  if (cv) {
    if (docCharts[id]) docCharts[id].destroy();
    docCharts[id] = new Chart(cv, { type: 'line', plugins: [trLabelPlugin], data: { datasets: [
      { label: 'Rimpull envelope', data: t.rimpull.map(([v, f]) => ({ x: toDisp('speed', v), y: f })), borderColor: css('--bad'), backgroundColor: 'transparent', pointRadius: 0, borderWidth: 2.5, tension: 0 },
      ...resistanceSets(t, gmwT, TR_LINES, '', maxV, g => upV(t, t.gmwKg, g)),
    ] }, options: base(t.rimpull[0][1] * 1.08, 'rimpull (tonnes-force)') });
  }
  const rid = `eqr-${t.id}`, rc = document.getElementById(rid);
  if (rc) {
    if (docCharts[rid]) docCharts[rid].destroy();
    const ret = []; let v0 = 0; t.retarder.forEach(([v, f], i) => { if (i === 0 || (v - v0 > 1.5 && Math.abs(f - t.retarder[i - 1][1]) > 2)) ret.push({ x: toDisp('speed', v0), y: f }); ret.push({ x: toDisp('speed', v), y: f }); v0 = v; });
    docCharts[rid] = new Chart(rc, { type: 'line', plugins: [trLabelPlugin], data: { datasets: [
      { label: 'Continuous retarding', data: ret, borderColor: css('--blue'), pointRadius: 0, borderWidth: 2.5, tension: 0 },
      ...resistanceSets(t, gmwT, RET_LINES, '−', maxV, g => downV(t, t.gmwKg, g)),
    ] }, options: base(Math.max(...t.retarder.map(r => r[1])) * 1.1, 'retarding force (tonnes-force)') });
  }
}
// ---- fleet comparison: rimpull and retarding as % of GMW (= climbable total resistance / holdable effective grade when loaded)
const CMP_COLORS = ['--t1', '--t2', '--t3', '--t4', '--t5', '--b-jd', '--b-volvo', '--bad', '--ink-2'];
function compareHTML() {
  return `<details class="eq-cmp" open><summary><b>Fleet comparison</b> <small class="muted">rimpull and retarding as a share of gross weight: every truck on one scale</small></summary>
    <div class="equip-grid"><figure class="eq-fig"><figcaption><b>Climbing ability, loaded</b><small>Rimpull ÷ GMW = the total resistance (grade + rolling) each truck can hold at that speed.</small></figcaption><div class="chart-box tall"><canvas id="eqc-up"></canvas></div></figure>
    <figure class="eq-fig"><figcaption><b>Braking ability, loaded</b><small>Continuous retarding ÷ GMW = the effective downhill grade each truck can hold at that speed.</small></figcaption><div class="chart-box tall"><canvas id="eqc-down"></canvas></div></figure></div>
    <table class="tbl eq-perf"><thead><tr><th>Truck</th><th>Payload (${unit('mass')})</th><th>kW / t GMW</th><th colspan="3">Loaded uphill speed at total resistance (${unit('speed')})</th><th colspan="2">Loaded downhill speed at effective grade (${unit('speed')})</th></tr>
    <tr><th></th><th></th><th></th><th>5 %</th><th>10 %</th><th>15 %</th><th>−8 %</th><th>−12 %</th></tr></thead><tbody>${TRUCKS.map(t => {
      const c = v => v == null ? '<span class="muted">—</span>' : fmt('speed', v, 1);
      return `<tr><td><span class="eq-sw b-${brandKey(t.brand)}"></span> ${esc(t.name)}</td><td>${fmt('mass', t.ratedPayloadKg / 1000, 0)}</td><td>${(t.netPowerKw / t.gmwKg * 1000).toFixed(2)}</td><td>${c(upV(t, t.gmwKg, 5))}</td><td>${c(upV(t, t.gmwKg, 10))}</td><td>${c(upV(t, t.gmwKg, 15))}</td><td>${c(downV(t, t.gmwKg, 8))}</td><td>${c(downV(t, t.gmwKg, 12))}</td></tr>`;
    }).join('')}</tbody></table>
    <p class="note">Same assumptions as each truck's own table: sea level, new machine, traction not limiting, no site speed limit. A higher line means more grade at the same speed, independent of truck size.</p></details>`;
}
function drawCompare() {
  if (!window.Chart) return;
  const mk = (id, key, title) => {
    const cv = document.getElementById(id); if (!cv) return;
    if (docCharts[id]) docCharts[id].destroy();
    const sets = TRUCKS.map((t, i) => {
      const g = t.gmwKg / 1000; let pts;
      if (key === 'rimpull') pts = t.rimpull.map(([v, f]) => ({ x: toDisp('speed', v), y: f / g * 100 }));
      else { pts = []; let v0 = 0; t.retarder.forEach(([v, f], k) => { if (k === 0 || (v - v0 > 1.5 && Math.abs(f - t.retarder[k - 1][1]) > 2)) pts.push({ x: toDisp('speed', v0), y: f / g * 100 }); pts.push({ x: toDisp('speed', v), y: f / g * 100 }); v0 = v; }); }
      return { label: t.name, data: pts, borderColor: css(CMP_COLORS[i % CMP_COLORS.length]), pointRadius: 0, borderWidth: 2, borderDash: (t.estimate || {})[key] ? [6, 3] : [], tension: 0 };
    });
    docCharts[id] = new Chart(cv, { type: 'line', data: { datasets: sets }, options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'nearest', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(1)} % at ${c.parsed.x.toFixed(1)} ${unit('speed')}` } } },
      scales: { x: { type: 'linear', min: 0, max: toDisp('speed', 70), title: { display: true, text: `speed (${unit('speed')})` } }, y: { min: 0, max: key === 'rimpull' ? 40 : 30, title: { display: true, text: title } } } } });
  };
  mk('eqc-up', 'rimpull', 'rimpull ÷ GMW (% total resistance)');
  mk('eqc-down', 'retarder', 'retarding ÷ GMW (% effective grade)');
}
function applyEqFilter(el) {
  const q = (eqFilter.q || '').trim().toLowerCase();
  let shown = 0;
  el.querySelectorAll('.eq-row').forEach(r => {
    const hide = (q && !r.dataset.q.includes(q)) || (eqFilter.cls && r.dataset.cls !== eqFilter.cls) || (eqFilter.brand && r.dataset.brand !== eqFilter.brand);
    r.hidden = !!hide; if (!hide) shown++;
  });
  el.querySelectorAll('.eq-sec').forEach(g => { g.hidden = g.dataset.cmp ? !!(eqFilter.cls && !['rigid', 'adt'].includes(eqFilter.cls)) || !!(eqFilter.brand || q) : ![...g.querySelectorAll('.eq-row')].some(r => !r.hidden); });
  const c = el.querySelector('.eq-count'); if (c) c.textContent = `${shown} machine${shown === 1 ? '' : 's'}`;
  el.querySelectorAll('.eq-chips').forEach(g => g.querySelectorAll('button').forEach(b => b.classList.toggle('sel', (eqFilter[g.dataset.f] || '') === b.dataset.v)));
}
// open one machine (from a link elsewhere in the app)
export function openEquipment(id) {
  const r = document.getElementById(`eq-${id}`); if (!r) return;
  eqFilter = {}; saveEqFilter(); applyEqFilter(r.closest('#equip-content'));
  r.open = true; r.scrollIntoView({ block: 'start' });
}

export function renderEquipment(el) {
  if (!el) return;
  const brands = [...new Set([...TRUCKS, ...LOADERS, ...GRADERS].map(x => x.brand))].sort();
  let h = `<div class="eq-bar"><input type="search" class="eq-q" placeholder="Search model, e.g. 745, 930E, 4100…" value="${esc(eqFilter.q || '')}" aria-label="Search equipment">
    <span class="eq-chips" data-f="cls"><button data-v="">All types</button>${EQ_CLASSES.map(c => `<button data-v="${c.id}">${esc(c.name)}</button>`).join('')}</span>
    <span class="eq-chips" data-f="brand"><button data-v="">All brands</button>${brands.map(b => `<button data-v="${esc(b)}">${esc(b)}</button>`).join('')}</span>
    <span class="eq-count muted"></span></div>`;
  h += `<section class="eq-sec eq-sec-cmp" data-cmp="1">${compareHTML()}</section>`;
  EQ_CLASSES.forEach(c => {
    const list = (c.group === 'truck' ? TRUCKS : c.group === 'grader' ? GRADERS : LOADERS).filter(x => x.cls === c.id).sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name, 'en', { numeric: true }));
    if (!list.length) return;
    h += `<section class="eq-sec"><h3>${esc(c.name)} <small class="muted">${list.length}</small></h3>${list.map(m => eqRow(m, c.group)).join('')}</section>`;
  });
  const dd = unit('dens') === 't/m³' ? 2 : 0;
  const ref = (title, body) => `<details class="eq-ref"><summary>${title}</summary><div class="equip-card">${body}</div></details>`;
  h += `<h3 class="eq-ref-h">Reference tables used by the calculator</h3>`;
  h += ref('Materials', `<table class="tbl"><thead><tr><th>Material</th><th>Density at dig face (${unit('dens')})</th><th>Swell dig face → truck</th><th>Loose density in truck (${unit('dens')})</th><th>Bank density for BCM (${unit('dens')})</th><th>Fill factor</th><th style="text-align:left">Source</th></tr></thead><tbody>${MATERIALS.map(m => `<tr><td>${esc(m.name)}</td><td>${fmt('dens', m.digTm3, dd)}</td><td>${m.swellPct} %</td><td>${fmt('dens', looseOf(m), dd)}</td><td>${fmt('dens', m.blasted ? m.bankTm3 : m.digTm3, dd)}${m.blasted ? ' <small>(solid, pre-blast)</small>' : ''}</td><td>${m.fill}</td><td style="text-align:left;white-space:normal">${esc(m.src)}</td></tr>`).join('')}</tbody></table><p class="note">${est} Typical values — replace with your own in-situ density and swell tests.</p>`);
  h += ref('Road types', `<table class="tbl"><thead><tr><th>Road type</th><th>Rolling resistance</th><th>Traction (rubber tyres)</th></tr></thead><tbody>${ROADS.map(r => `<tr><td>${esc(r.name)}</td><td>${r.rr} %</td><td>${r.traction}</td></tr>`).join('')}</tbody></table><p class="note">${esc(ROAD_SRC)}</p>`);
  h += ref('Road surface condition', `<table class="tbl"><thead><tr><th>Surface</th><th>RR added</th><th>RR minimum</th><th>Traction ×</th><th>Traction cap</th><th>Speed cap</th><th style="text-align:left">Basis</th></tr></thead><tbody>${SURFACES.map(w => `<tr><td>${esc(w.name)}</td><td>${w.rrAdd} %</td><td>${w.rrMin} %</td><td>${w.tractionMult}</td><td>${w.tractionMax}</td><td>${w.capKmh ? fmtU('speed', w.capKmh, 0) : '—'}</td><td style="text-align:left;white-space:normal">${esc(w.note)}</td></tr>`).join('')}</tbody></table>`);
  h += ref('Grader maintenance', `<table class="tbl"><thead><tr><th>Grading</th><th>Snow penalty removed</th><th>Mud / wet penalty left</th><th>Extra RR</th><th style="text-align:left">Basis</th></tr></thead><tbody>${GRADING.map(g => `<tr><td>${esc(g.name)}</td><td>${Math.round((g.snowClear || 0) * 100)} %</td><td>${(g.keep * 100).toFixed(0)} %</td><td>+${g.rrExtra} %</td><td style="text-align:left;white-space:normal">${esc(g.note)}</td></tr>`).join('')}</tbody></table><p class="note">${est} Planning estimates.</p>`);
  h += ref('Weather (visibility)', `<table class="tbl"><thead><tr><th>Weather</th><th>Speed cap</th><th>Efficiency factor</th><th>Suggested road surface</th><th style="text-align:left">Note</th></tr></thead><tbody>${SKY.map(w => `<tr><td>${esc(w.name)}</td><td>${w.capKmh ? fmtU('speed', w.capKmh, 0) : '—'}</td><td>${w.eff}</td><td>${esc(SURFACES.find(x => x.id === w.surface)?.name || 'unchanged')}</td><td style="text-align:left;white-space:normal">${esc(w.note)}</td></tr>`).join('')}</tbody></table><p class="note">${est} ${esc(VIS_SRC)}</p>`);
  h += ref('Monthly mean air temperature (one-day check default)', `<table class="tbl"><thead><tr>${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(m => `<th>${m}</th>`).join('')}</tr></thead><tbody><tr>${MONTHLY_TEMP_C.map(t => `<td>${fmt('temp', t, 0)}</td>`).join('')}</tr></tbody></table><p class="note">Fording River Cominco 1981–2010 normals in ${unit('temp')}; used for "Check one weather day" when no temperature is typed. The season schedule uses the monthly climate table instead.</p>`);
  h += ref('Digging face setup (excavator cycle-time factor)', `<table class="tbl"><thead><tr><th>Digging depth / max digging depth</th>${KOM_CYCLE_FACTOR.cols.map(c => `<th>${esc(c.name)}</th>`).join('')}</tr></thead><tbody>${KOM_CYCLE_FACTOR.rows.map(r => `<tr><td>${esc(r.name)}</td>${KOM_CYCLE_FACTOR.f[r.id].map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <ul class="note">${SETUPS.map(st => `<li><b>${esc(st.name)}</b> — ${esc(st.note)}</li>`).join('')}</ul>`);
  h += ref('Machine condition (age &amp; reliability)', `<table class="tbl"><thead><tr><th>Condition</th><th>Mechanical availability</th><th>Engine power factor</th><th>Loader cycle multiplier</th></tr></thead><tbody>${CONDITIONS.map(c => `<tr><td>${c.name}</td><td>${(c.availability * 100).toFixed(0)} %</td><td>${c.powerFactor}</td><td>${c.cycleMult}</td></tr>`).join('')}</tbody></table><p class="note">${est} Planning presets — replace with your fleet's maintenance records (availability) where available. The power factor scales rimpull (slower climbing for worn engines/drivetrains).</p>`);
  h += ref('References', `<ul>${Object.values(SOURCES).map(s => `<li>${esc(s)}</li>`).join('')}</ul>`);
  el.innerHTML = h;
  applyEqFilter(el);
  drawCompare();
  if (!el.dataset.wired) {
    el.dataset.wired = '1';
    el.addEventListener('input', e => { if (e.target.classList.contains('eq-q')) { eqFilter.q = e.target.value; saveEqFilter(); applyEqFilter(el); } });
    el.addEventListener('click', e => { const b = e.target.closest('.eq-chips button'); if (!b) return; eqFilter[b.parentElement.dataset.f] = b.dataset.v; saveEqFilter(); applyEqFilter(el); });
    el.addEventListener('toggle', e => { const r = e.target; if (r.classList && r.classList.contains('eq-row') && r.open && r.dataset.kind === 'truck') drawTruckChart(TRUCKS.find(t => `eq-${t.id}` === r.id)); }, true);
  }
}

export function renderMethod(el) {
  if (!el) return;
  if (!methodUnlocked()) { el.innerHTML = methodGate(); wireGate(el); return; }
  const S = (id, title, html) => `<section class="m-sec" id="m-${id}"><h3>${title}</h3>${html}</section>`;
  const P = (id, title) => `<h2 class="m-part" id="m-${id}">${title}</h2>`;
  const body = [
P('overview', 'Overview'),
S('mf-formula', 'Match factor — the full formula', `<div class="eq">MF = ( Σᵢ nᵢ ) ÷ [ ( Σⱼ mⱼ ÷ Σᵢ nᵢ · tᵢⱼ ) × ( Σᵢ nᵢ · CTᵢ ) ]
     (Burt &amp; Caccetta 2008, corrigendum eq. 16)

i    = truck type (e.g. CAT 745, Volvo A60H)
j    = loader type (e.g. CAT 390F L, P&amp;H 4100XPC)
nᵢ   = number of trucks of type i
mⱼ   = number of loaders of type j
tᵢⱼ  = loader busy time per truck of type i at loader type j (s)
     = passes × loader cycle + spot          single-side: loader waits while truck spots
     = passes × loader cycle + 0.5 × spot    double-side: next truck spots during loading
CTᵢ  = truck cycle time of type i (s)
     = spot + load + loaded haul + dump + empty return
       load = passes × loader cycle; haul and return from the
       rimpull / retarder speed simulation along the profile

Σᵢ nᵢ · CTᵢ          = total cycle time of all trucks
Σⱼ mⱼ ÷ Σᵢ nᵢ · tᵢⱼ  = loader service rate (loaders ÷ time to load every truck once)

passes       = min( payload ÷ bucket t , usable body m³ ÷ bucket loose m³ ),
               last pass added only if the remainder ≥ ⅓ bucket (default rule)
bucket t     = bucket m³ × fill factor × loose density
loader cycle = handbook cycle (job condition A–E) × swing factor
               × dig-face setup × machine condition × frozen ground

One truck type, one loader type:  MF = n × t ÷ ( m × CT )   (MIME 333)
MF = 1 balanced · MF &lt; 1 loaders wait for trucks · MF &gt; 1 trucks queue</div>
<p>The time to load is the loader's time per truck, not the truck's time at the face: single-side loading counts the spot because the loader stands idle while the truck backs in. With "Base match factor on available units" ticked, nᵢ and mⱼ are multiplied by the machine availability. The match factor does not include queuing or the time losses of the shift — those are applied to production (see "Match factor and production").</p>`),
S('how', 'What the calculator does', `<p class="lead">The calculator follows the equipment-selection procedure taught in McGill MIME 333 (Materials Handling, Ch.3 Loading &amp; Haulage Equipment) and the estimating methods in the Caterpillar and Komatsu performance handbooks. Mixed fleets use the corrected heterogeneous match factor of Burt &amp; Caccetta.</p>
<ol class="m-flow"><li><b>Inputs</b> — project dates and target, material, fleet (excavators / shovels and trucks), haul road profile, road type and grader, shifts and losses, monthly site climate.</li>
<li><b>One weather day</b> — for each day type (dry, rain, snow-packed, light snow, heavy snow, fog) the engine works out passes, loading time, the haul and return speed along the profile, the truck cycle, the match factor and the tonnes per working day.</li>
<li><b>Season schedule</b> — each calendar month is split into day types from the climate table; tonnes per day are weighted by the number of days of each type and added up month by month until the target is reached.</li>
<li><b>Results</b> — finish date and working days, average production over the project, match factor and cycle for the most common day, fuel, and where the shift time goes.</li></ol>`),
S('terms', 'Terms used', `<dl class="m-terms">
<dt>Match factor (MF)</dt><dd>Truck arrival rate ÷ loader service rate. 1 = balanced; below 1 the excavator waits, above 1 the trucks queue.</dd>
<dt>BCM / LCM</dt><dd>Bank (in-situ) cubic metres dug / loose cubic metres as carried and dumped. LCM = BCM × (1 + swell).</dd>
<dt>Swell</dt><dd>Volume increase from the dig face to the truck. Blasted rock is already swelled at the muck pile.</dd>
<dt>Bucket / body fill factor</dt><dd>How full the bucket gets compared with its SAE rating / how much of the truck's SAE 2:1 heaped body is really used.</dd>
<dt>Rolling resistance (RR), grade (GR), total resistance (TR)</dt><dd>Resistance to motion as % of the truck weight: TR = RR + GR (uphill positive).</dd>
<dt>Rimpull / retarder</dt><dd>Force the drive can push with at each speed / continuous braking force the retarder can hold on a downhill.</dd>
<dt>Availability / utilization / job efficiency</dt><dd>Share of time a machine is mechanically fit / share of available time it is not stopped by standby / productive minutes per working hour.</dd>
<dt>Bunching</dt><dd>Trucks arriving in groups so the loader idles even when MF ≈ 1; applied as a discount on truck output.</dd>
<dt>P10 / P50 / P90</dt><dd>Station-record percentiles: 1-in-10 good, median and 1-in-10 bad month.</dd></dl>`),
P('loading', 'Loading'),
S('material', '1. Material, bucket payload and passes', `<div class="eq">loose density in the truck = density at the dig face / (1 + swell dig face → truck)
   soil, till, overburden, coal: dig-face density = in-situ (bank) density, swell e.g. 20–35 %
   blasted rock: dig-face density = muck-pile density (already swelled by the blast), swell ≈ 0 %
bank volume (BCM) = tonnes / bank density     bank density = in-situ density, or solid rock density before blast
loose volume at dump (LCM) = tonnes / loose density
bucket payload (t) = heaped bucket (m³) × fill factor × loose density (t/m³)
passes by weight  nW = rated truck payload / bucket payload
usable body (m³) = heaped body SAE 2:1 (m³) × body fill factor   (default 100 %)
passes by volume  nV = usable body (m³) / (heaped bucket × fill factor)
raw passes = min(nW, nV)       — the governing limit is shown in the results</div>
<p>Rounding options: Burt &amp; Caccetta rule of thumb (add the last pass only if the remainder ≥ ⅓ bucket), always round up, round down, or fractional. The carried load is capped at the usable body volume (excess spills). The <b>bucket fill factor</b> (per material, overridable per loading unit) is how full the bucket is compared with its SAE heaped rating; the <b>body fill factor</b> (per truck type) is how much of the truck's SAE 2:1 heaped volume can really be used — lower it for sticky or blocky material, carry-back, or when loads are kept off the tailgate and sideboards to avoid spillage. Flagged: pass counts outside the recommended range — <b>4–7 passes for hydraulic excavators, 3–5 for rope shovels</b> (SME Mining Engineering Handbook 2011, ch. 10.3–10.4: "three to five passes as the optimal level"; excavators and loaders 4–7, cable shovels 3–4); loads over +10 % of rated (CAT 10/10/20 payload policy, also in SME 10.3); buckets that cannot clear the truck loading height + 0.5 m. A frozen dig face lowers the fill factor and slows digging — see section 9.</p>
<p>Density, swell and fill defaults agree with SME Table 10.4-1 (Atkinson 1992): e.g. wet clay and gravel bank 1.80 t/m³, swell factor 1.35, fill 0.80; wet earth 2.00 / 1.30 / 0.90; bituminous coal 1.25 / 1.35 / 0.90 (this tool: coal 1.30 in situ per site data); shales and sandstone fill 0.80 (blasted rock here 0.85).</p>`),
S('loader', '2. Loader cycle and truck loading time', `<div class="eq">loader cycle tc = handbook cycle for job condition A–E × swing factor × setup factor × machine-condition multiplier
swing factor = production at the condition's swing ÷ production at the actual swing      (A 45°, B 60°, C 90°, D 120°, E 150°)
   production vs swing (P&amp;H 2006, SME Handbook Table 10.3-2): 45° 126 %, 50° 116 %, 60° 107 %, 70° 100 %, 100° 88 %, 130° 77 %, 180° 70 %
   e.g. condition C at 60° → × 0.86;  at 110° → × 1.09;   blank swing = typical for the setup (bench 60°, floor 110°, rope shovel 90°)
setup factor (Komatsu 15A-10 conversion factor, relative to the 1.0 cell that matches CAT condition C):
   on a bench above the truck: row = bench height ÷ max digging depth, column "Normal (large dump target)"
   on the floor, same level as the truck: row "below 40 %" (digging above the tracks), column "Rather difficult (small dump target)"</div>
<p>Bench loading is the method recommended by CAT, Terex O&amp;K and Komatsu: the bucket is lifted less, the operator sees into the body and the swing is short. Komatsu (3A-131) notes that working on the same floor as the truck "requires a larger swing angle, cycle time is longer" and uses more fuel because of the higher lift; Litvin &amp; Litvin (2020) found the highest productivity with the truck below the excavator. Bench height should be about the truck rail height and not more than the stick length (CAT; Terex O&amp;K; SME Handbook 10.3: "backhoes are generally limited to use where face heights are about equal to the stick length") — the default bench height is the stick length of the selected bucket/stick (CAT47 p.7-116) and the tool warns when a typed bench is higher. On a bench the loading-height check adds the bench height to the bucket's maximum loading height.</p>
<div class="eq">truck loading time = passes × tc                        (MIME 333, Burt &amp; Caccetta)
                or (passes − 1) × tc + first-pass time   (Komatsu Handbook 15A-14)</div>
<p><b>Rope and face shovels</b> (P&amp;H 4800XPC, 4100XPC, 4100XPC AC-90) stand on the pit floor and dig the face in front of them; trucks spot beside the shovel at the same level and the dipper dumps from above. Their cycle times are typical swing-to-truck values for rope shovels (30–35 s at about 90°, flagged as estimates) and no Komatsu setup factor is applied. The dipper is rated by SAE struck volume and by a <b>rated payload per pass</b>: a full dipper of dense material stops at that payload, so the pass count is taken from the smaller of volume and payload. The loading-height check uses the dump height with the door open. Electric shovels burn no diesel; their energy use is not converted to fuel or CO₂.</p>`),
P('hauling', 'Hauling'),
S('travel', '3. Haul and return travel', `<div class="eq">rolling resistance RR (%) = road type RR + surface penalty × share left after grading + grading extra RR
   (snow/ice set a minimum RR instead of an addition)
traction μ = road type μ − (road type μ − surface μ) × share left after grading
grade resistance GR (%) = grade, + uphill / − downhill in the direction of travel
total resistance TR = RR + GR        required rimpull = GMW × g × TR
usable rimpull = traction coefficient × weight on driving wheels   (wheel slip if required &gt; usable)
available rimpull(v) = OEM rimpull envelope(v) × altitude power fraction(segment elevation) × machine power factor
speed caps: speed limits, downhill limit, visibility cap (fog / snow / rain, heavy dust)
downhill (TR &lt; 0): maximum speed from the continuous-retarding curve for effective grade GR − RR</div>
<p><b>Rimpull simulation</b> (default): the road is cut into ≤ 5 m steps; the truck starts from rest at the loader, accelerates with a = (rimpull − resistance) / (GMW × rotating-mass factor), is capped by top speed, speed limits and retarder speed, and brakes (constant deceleration) to stop at the dump. This is the integrated form of the formula-sheet expression t = d/v + v/2a₁ + v/2a₂ and it naturally applies the Komatsu "speed factors" for short sections. <b>Steady speed</b> reproduces the textbook chart-reading method (time = distance / speed, no acceleration) for checking against assignments.</p>
<p>Altitude derating follows MIME 333 §3.7.6: rimpull is multiplied by the fraction of flywheel power available at altitude (CAT altitude deration table). There is no fixed altitude input: each road segment uses its own elevation from the haul profile, and the excavator uses the elevation of the loading point. CAT retarder curves are rated at sea level and 32 °C; above 32 °C the retarding capacity is reduced by the "retarder derate per °C" assumption (heat rejection falls with ambient temperature — Tannant &amp; Regensburg 2001).</p>`),
S('cycle', '4. Truck cycle time', `<div class="eq">truck cycle = spot/exchange + loading + haul (loaded) + maneuver &amp; dump + return (empty)
defaults: CAT typical fixed times — exchange 0.6–0.8 min, maneuver + dump 1.0–1.2 min
Komatsu: dump 0.5–0.7 (favourable) / 1.0–1.3 (average) / 1.5–2.0 min (unfavourable); spot 0.1–0.5 min</div>
<p>Queue and wait time are not included, consistent with the match factor definition (Morgan &amp; Peterson 1968).</p>`),
P('fleet', 'Match factor and production'),
S('mf', '5. Match factor', `<p>Truck loading time here is the time the excavator is busy with one truck. It depends on how trucks are loaded (set per excavator):</p>
<div class="eq">single-side loading:  loading time = spot + passes × bucket cycle   (excavator waits while the truck backs in; MIME 333 "shovel loading time")
double-side loading:  loading time = 0.5 × spot + passes × bucket cycle   (next truck spots on the other side meanwhile, but about half
                      of the exchange is still lost: swinging to the other side, first pass, clean-up)
The truck cycle time always includes spot. The same loading time sets the excavator capacity.</div>
<p>SME Handbook 2011 (10.4) allows for truck exchange with a factor of 0.80 for single-side loading and 0.90 for double-side, i.e. double-side loading still loses about half the exchange time; 10.3 reports that two-sided loading raises production by 5–10 % in practice, the more passes per truck the less benefit. Shovels cycle in 30–35 s while spotting takes 45–60 s, so with single-side loading the shovel waits for every truck.</p>
<div class="eq">homogeneous:  MF = (number of trucks × truck loading time) / (number of loaders × truck cycle time)
heterogeneous (Burt &amp; Caccetta 2008 corrigendum, eq. 16):
   lt_j = Σ_i trucks_i × loading time_i,j          (time for loader type j to serve the whole truck fleet)
   MF   = number of trucks / [ Σ_j (loaders_j / lt_j) × Σ_i (trucks_i × truck cycle time_i) ]</div>
<p>MF &lt; 1: under-trucked, loaders wait (loader efficiency ≈ MF). MF &gt; 1: over-trucked, trucks queue (truck efficiency ≈ 1/MF). Mining fleets are often run slightly under 1 for minimum cost; construction aims at 1. The calculated MF is optimistic because it ignores truck bunching — use the bunching factor to discount truck output. Note: the original 2007 paper's §4 formula was corrected by the authors in 2008; this tool uses the corrected form.</p>`),
S('time', '6. Time model, production and fleet size', `<p>Every loss is applied exactly once, in this order (shown as the "Where the shift time goes" chart):</p>
<div class="eq">scheduled shift  = shift end − shift start                      (e.g. 07:00–19:00 = 12 h)
operating time   = scheduled − meetings / planning / shift change  (e.g. 12 h − 60 min = 11 h)
× availability   = from machine condition (worse condition → more breakdowns), or typed per machine
× utilization    = 1 − (face clean-up + blast clearance + excavator relocation) / operating time   (stops the excavator)
× truck util.    = 1 − truck fuelling / operating time                                           (stops that truck only)
× job efficiency = productive min per hour / 60   (small operational delays only; 55 min/h typical)
× condition      = weather visibility factor × (1 − dust loss × dust level) × (1 − darkness loss × dark fraction)

truck capacity  = Σ trucks_i × availability_i × load_i / cycle_i × bunching × truck util.
loader capacity = Σ_j (loaders_j × availability_j / lt_j) × Σ_i trucks_i × availability_i × load_i
expected rate   = Σ over k (trucks up of each type) and m (excavators up of each type) of
                  P(k, m) × min(truck rate with k trucks, loader rate with m excavators)      P = product of binomials
production (t/operating h) = expected rate × job efficiency × utilization × condition
per shift = production × operating time;  per day = Σ over the day shift and (if used) the night shift, each with its own clock times, meetings, standby, fuelling and darkness;  per year = per day × days per year
target: tonnes = target volume × (bank density if BCM, loose density if LCM);  working days = tonnes / (production per day)
   blasted rock and rehandle default to LCM (muck pile / stockpile volume at 2.3 t/m³), other materials to BCM;
   calendar days = working days × 365 / working days per year, counted from the work date
   truck loads = tonnes split between truck types by their hourly haulage (n × availability × load / cycle) ÷ load per truck, rounded up
trucks for MF = 1 ≈ trucks / MF;   trucks to deploy = that / mean availability   (MIME 333: required fleet = theoretical / availability)</div>
<p><b>Availability of trucks and excavators together.</b> Multiplying each fleet by its own availability and taking the smaller one is optimistic: when an excavator is down its trucks have nothing to do, and on a day with fewer trucks the excavator waits, while spare trucks on a good day cannot make up for it. SME Handbook 2011 (§6.6, Comparison of surface mining methods) works this out with the binomial distribution: e.g. 5 units at 70 % availability with 4 operators give 3.33 operating units, not 3.5. The tool does the same over every combination of trucks and excavators that are up (trucks pooled between excavators, as with dispatch), so with one excavator and 6 trucks at 88 % the output is about 12 % below the simple product. The match factor itself is unchanged; the Volume card shows the loss.</p>
<p><b>Day and night shifts.</b> Pick a day shift only, or a day shift and a night shift, each with its own clock times. Every shift loses its own meetings / shift change, standby and fuelling, and its darkness is worked out from its own clock times; the day total is the sum of the shifts. The engine uses operating-hour-weighted averages of the shifts, so tonnes per day are the same as adding the shifts up.</p>
<p><b>Date and location.</b> Each month of the schedule (or the checked day) sets the air temperature and the sunrise/sunset times at the site latitude/longitude (NOAA approximation, Mountain Time with daylight saving). The dark fraction is the share of all shift hours outside daylight. <b>Water truck rule:</b> mean temperature &gt; 3 °C — available; 0–3 °C — daytime only (half effect, night frost risk); ≤ 0 °C — not available (water freezes on the road). A dry road with no effective water truck raises dust: heavy dust reduces efficiency and caps haul speed; frozen ground raises about half as much dust. Rain or snow removes dust.</p>`),
P('site', 'Site conditions'),
S('season', '7. Seasonal schedule (month-by-month weather)', `<p>Climate: Environment Canada station <b>Fording River Cominco</b> (climate ID 1152899, 1,585 m), at the Fording River operation. For every month the daily records 1970–2007 give the 10th, 50th and 90th percentile of: mean temperature, days with precipitation ≥ 0.2 mm, days with snowfall ≥ 0.2 cm and ≥ 5 cm, and days with snow on the ground. A <b>heavy-snow day</b> is a snow day that belongs to a storm of ≥ 5 cm in total (consecutive snow days added up), so multi-day storms count fully. <b>Dense-fog days</b> come from Cranbrook airport (940 m), the nearest station that records visibility (days with ≥ 3 h below 1 km, hourly data 1985–2012); it likely under-states mountain fog, so enter site values. The default monthly temperature of the work date is the 1981–2010 normal of the same station.</p>
<div class="eq">temperature at the road = station value − 0.006 °C/m × (mean haul-road elevation − 1,585 m)
slider level L (−1 … +1):  value = median + (P90 − median) × L   (L ≥ 0, cautious: more snow/rain days, P10 temperature)
                           value = median + (median − P10) × L   (L &lt; 0, optimistic)
day types per month:  dense fog (from dry days)  → sky Fog, part of the day lost (hours lost per fog day, default 6 h)
                      heavy snow (storm ≥ 5 cm)  → sky Snowing, road Loose snow
                      light snowfall            → sky Overcast, road Packed snow
                      rain = precipitation days − snowfall days → sky Rain, road Wet
                      dry with snow on the ground → sky Clear, road Packed snow
                      dry                        → sky Clear, road Dry (dust / water-truck rule by temperature)
tonnes per working day (month) = Σ day-type share × production of that day type (same fleet, road, shift and darkness for mid-month)
working days = calendar days × working days per year ÷ 365;  finish = day the cumulative tonnes reach the target</div>
<p>The weather is a project-wide input (top bar): start date, optional end date, target and the weather slider. The headline production figures (per hour, per shift, per day, per year) are the <b>average per working day over the schedule</b> = total tonnes ÷ total working days, from the start date to the finish (or end) date. Cycle times, speeds, match factor, fuel and the shift-time waterfall are shown for the <b>most common day type</b> over the schedule (weighted by working days), in the month where it is most common. Ticking <b>Check one weather day</b> shows every result for one chosen day, sky, road surface and temperature instead; the target finish date always uses the month-by-month weather.</p>
<p>Snow and ice roads also cap the speed (packed snow 40, loose snow 30, ice 25 km/h — planning estimates). The grader / snow-clearing program removes part of the snow penalty: snowClear = 0 (no grader), 0.3 (once per shift), 0.45 (twice per shift), 0.6 (dedicated grader), 0.85 (graders clear snow as it falls), 0.95 (full winter program). Graders do all the snow work (no plow trucks). Crushed rock spread by a scraper on ramps and corners is a separate option, independent of the grader count: on packed snow and ice it removes a further 30 % of the traction penalty and raises the speed cap × 1.1 (Tannant 2001: fine, uniform crushed gravel for winter traction; 91 % of surveyed Canadian mines plow, scarify or sand in winter; values are estimates). On snow roads RR and traction penalties are × (1 − snowClear) and the snow speed cap × (1 + 0.6 snowClear); on ice half of that (blading does not remove ice). Snow that is not bladed off in time is packed by the trucks: the dry days after a snowfall that still have snow on the ground are packed-snow days, so a weak program costs on those days too. A snow, ice, mud or break-up surface also costs production because road edges, windrows and berms are hard to see (loose snow 4 %, ice 3 %, mud 3 %, packed snow and break-up 2 %; estimates), and grading removes the same share of that loss. Months are independent: the cautious end assumes every month is a 1-in-10 bad month, which together is rarer than 1 in 10.</p>`),
S('weather', '8. Weather, road surface and machine condition', `<ul>
<li><b>Weather</b> (clear, overcast, rain, snowing, fog) only affects visibility: a speed cap on the haul and an efficiency factor. Choosing a weather suggests a road surface (rain → wet, snowing → loose snow) which you can change.</li>
<li><b>Road surface condition</b> (dry, wet, muddy, packed snow, loose snow, ice, spring thaw) changes rolling resistance and traction. Snow and ice values: CAT traction table; Tannant &amp; Regensburg (2001) — packed snow 0.20–0.55, loose snow 0.10–0.25, smooth ice 0.10–0.25, wet ice 0.05–0.10; loose snow RR 4.5 %, packed snow 2.5 %.</li>
<li><b>Grader maintenance</b> removes part of the snow/mud penalty (RR, traction, speed cap and the surface efficiency loss); with no grader, ruts and spillage add RR. The program can be checked against the grader fleet — see section 10.</li>
<li><b>Temperature</b> affects retarder capacity above 32 °C, the water-truck rule, the frozen dig face (section 9) and spring break-up of the road (section 10).</li>
<li><b>Machine condition</b> (New / Good / Average / Worn) sets mechanical availability, an engine power factor and a loader cycle multiplier. These are planning estimates; override availability with site data.</li>
</ul>`),
S('frost', '9. Frozen ground and moisture content', `<p>Frozen ground is only modelled when <b>Frost effect</b> is ticked and a <b>moisture content</b> is given (gravimetric, % of dry weight). Moisture 0 or blank = no ice to bond the soil, so winter and summer dig the same. Default: till 9.4 % (mean of six site samples, 4.9–14.9 %, supplied by the user); the other materials are off until site data are entered.</p>
<div class="eq">dry density ρd = ρ(dig face) / (1 + w)            void ratio e = Gs·ρw / ρd − 1      (Gs = 2.70 assumed)
saturation Sr = w / (e / Gs)                       ice bonding s = clamp((Sr − 0.2) / 0.6, 0, 1)
latent heat L = 333.7 kJ/kg × ρd × w              conductivity k = mean of Kersten (1949) silt-clay and sand-gravel equations
freezing index of the dig face F_N = Σ max(0, −T_month) over the last N days   (N = days the face lay open, default 30)
thawing index TI_N over the same days = Σ max(0, T_month) in winter; from spring (month mean &gt; −3 °C) the warm part of
   each day counts: thaw per day = σ φ(T/σ) + T Φ(T/σ), σ = 4.5 °C spread of daily means      (T corrected to the haul-road elevation)
frost depth X = λ √(2 k_f n_f F_N / L) − λ √(2 k_u n_t TI_N / L)      λ = 0.8, n_f = 0.9, n_t = 2.0      (modified Berggren / Stefan)
frozen share of the face f = min(1, X / face height)   face = bench height (bench) · 0.4 × max dig depth (floor) · dump height (rope shovel)
dig cycle × (1 + 0.25 · f · s)          bucket fill × (1 − 0.15 · f · s)</div>
<ul><li><b>Why moisture matters.</b> Frozen soil gets its strength from ice cementing the grains; bearing strength rises steeply with ice content (Lovell 1957, in Sharratt &amp; McCool 2005; CRREL 76-36). Dry soil has little ice to bond it. More water also means more latent heat to remove, so wet soil freezes more slowly and less deep but much harder — the Stefan equation captures the first part, the saturation-based bonding factor the second.</li>
<li><b>Frost depth</b> uses the modified Berggren form of the Stefan equation (Pavement Interactive; Follum et al. 2018). λ &lt; 1 corrects for sensible heat (0.74 in the published worked example); n converts air to surface index (0.9 for snow-free ground / gravel when freezing, 2.0 for sand and gravel when thawing). Undisturbed ground frozen all winter would reach about 2 m by March, but the block being dug has not lain open all winter: the excavator keeps advancing and clearing the snow, so frost only builds up over the days the face was exposed. With the default 30 days, the station's typical year and 9.4 % moisture, the face is frozen to about 1 m in December–February, 0.8 m in March and is gone by mid-April. Set the days to 365 to model ground left open all winter.</li>
<li><b>Effect on digging.</b> FM 5-434 (US Army, Earthmoving Operations) uses a material factor of 0.7–0.8 for frozen, hard-to-cut ground, i.e. 20–30 % less output; here that is a dig cycle up to +25 %. The fill loss (up to −15 %) follows the CAT fill-factor table, where frozen till behaves like poorly blasted rock (60–75 %) rather than soil (80–100 %). Both maxima are estimates and editable under Advanced assumptions.</li>
<li><b>Warning.</b> When more than 60 % of the face is frozen with strong bonding, the results flag that the ground may need ripping or blasting — a cycle factor no longer describes it.</li>
<li><b>Limits.</b> The exposed face is treated like bare ground at the bench top (no extra thaw from sun on the face, no snow insulation). The saturation uses the dig-face density in the Material card and an assumed Gs; replace both with test results when available.</li></ul>`),
S('roadseason', '10. Seasonal haul-road condition and spring break-up', `<p>The road type (CAT rolling-resistance table) is the road in <b>normal summer condition with normal maintenance</b>, and it is the same for every material dug. On top of it the schedule adds, month by month: wet road on rain days, packed or loose snow on snow days and while snow lies on the ground, dust on dry days without an effective water truck, and <b>spring break-up</b>.</p>
<div class="eq">road: wearing course with fines on rock fill / blasted bedrock, ρd 2.1 t/m³, w 5 % (average of the top metre), k 2.5 W/m·K (estimates)
road frost depth X_r = λ √(2 k n_f F / L_r)  (whole season from 1 August)      thaw depth z = λ √(2 k n_t TI / L_r)  (from 1 January)
break-up day:  z ≥ 0.25 m  and  z &lt; min(X_r, 0.75 m)      → surface "spring thaw / break-up" (RR +3 %, traction ≤ 0.45)</div>
<ul><li><b>Why rock-fill roads still break up.</b> In the Canadian mine survey of Tannant &amp; Regensburg (2001) spring break-up was a cause of damage to the road <b>surface at 64 %</b> and the <b>base at 54 %</b> of mines, against 18 % for the subgrade. The wearing course (0.3–0.6 m of fine crushed gravel with fines for binding) softens when it thaws on top of still-frozen fill and the melt water cannot drain. The model therefore treats the thaw front passing through the wearing course and the top of the base (0.25–0.75 m) as the break-up period; below that the coarse rock fill drains. Because daytime thaw counts from spring on (see section 9), the typical year gives about two weeks, early to mid April; a cautious year moves it to mid April – 1 May, an optimistic year to March. Dry rock fill holds little ice, so frost goes deep (about 3 m by March in the typical year) but thaws quickly; the depth only decides whether the road under the thawed top is still frozen.</li>
<li>Break-up days replace dry and snow-packed days of the month. The grader program removes part of the penalty, as for wet and muddy roads. Drivers slowing down on rough roads is covered by the higher rolling resistance in the speed simulation (Thompson: +1 % RR cuts speed by 18–26 % on the flat, 10–13 % on ramps).</li>
<li>No paper gives a measured rolling resistance for break-up; +3 % is an estimate to calibrate with site experience.</li></ul>
<h4>Haul-road maintenance and graders</h4>
<div class="eq">running surface W = chosen (35, 22, 16 or 7 m), or Auto = 3.5 × width of the widest truck (two lanes, Thompson in SME Handbook Table 10.6-1)
effective blade = blade length × cos 30° − 0.6 m overlap          passes across the road = ⌈W / effective blade⌉
road bladed per grader hour = 8 km/h × 0.8 / passes              (Thompson, SME Fig. 10.6-17: 8 km/h blading; ≈ 0.75 km/h typical)
hours to blade the whole haul road = road length / road bladed per hour
graders needed = hours per blading / interval / (grader availability, default 85 % × share of grader time on the haul road, default 75 %)
   interval: once per shift = shift operating hours; twice = half; dedicated 4 h; graders clearing snow as it falls 3 h; full winter program 2 h
too few graders: base = the most demanding program they can run in full (at worst No grader), next = the program one step up
   c = (grader hours you have − hours the base needs) / (hours the next program needs − hours the base needs)
   effect = base + c × (next − base)      → any program beyond what the fleet can do gives the same road; more graders never make it worse
check: Long (1968, in SME 10.6) — one grader and one water truck per 45,000 t·km of daily haulage</div>
<p>Grader models: CAT 14M, 16M, 18M and 24M — the number is the moldboard length in feet (4.3, 4.9, 5.5, 7.3 m). Leave the number of graders blank to use the recommended number. Grader availability (default 85 %, the low end of the SME 85–95 % range for mobile equipment) is editable; the time a grader spends on loading areas, dumps and benches is the separate “time on the haul road” share. Too few graders fall back to the best program they can keep up with, so the road keeps more of the wet, mud, snow and break-up penalty and the rut/spillage RR of an unmaintained road. Thompson notes that grader productivity also drops once the road is rough (RDS &gt; 45, ≈ 3 % RR); that second-order effect is not modelled. Cross-check of the blading rate: Thompson gives 0.75 km of maintained road per grader hour as typical (8–18 km per 16 h day); the formula above gives 0.6 km/h for a 35 m road and 1.6 km/h for a 12 m road with a 16M. CAT Ed.47 gives 5–16 km/h for haul-road maintenance and 10–30 km/h for snow removal; the model uses the maintenance speed for every program (cautious for snow).</p>`),
S('fuel', '11. Fuel and CO₂', `<div class="eq">fuel (L/h) = P × β × ρ / γ      β = 0.268 kg/kW·h, γ = 0.85 kg/L      (MIME 333 formula sheet)
ρ (load factor) while hauling = wheel power / (drivetrain efficiency × available net power), from the simulation
ρ while idling / spotting / dumping / retarding = idle load factor;   excavators: ρ from the equipment table
CO₂ = fuel × Cc × OF × 44/12 = fuel × 733 g/L × 0.99 × 44/12 = 2.66 kg / L</div>`),
P('data', 'Data and inputs'),
S('equipment', '12. Equipment data rules', `<ul>
<li>Every number carries a source (spec sheet, brochure or handbook page). Values not published by the manufacturer are flagged <span class="badge est">estimate</span> and the derivation is written next to them on the Equipment data tab.</li>
<li><b>Digitised curves</b> (CAT 777E, CAT 745C, CAT 797F, Komatsu 830E-AC and 930E-4): rimpull and continuous-retarding envelopes read from the handbook charts (the 797F chart is vector artwork, extracted at 300 dpi with stroke-width filtering; the others by colour mask and gridline calibration) and checked against F ≈ η P / v. The Komatsu -5 trucks use the chart of the previous model with the same engine.</li>
<li><b>Scaled curves</b> (Komatsu 980E-5): the 930E-4 chart scaled by net power (rimpull), GVW (stall force) and published retarding power (retarder).</li>
<li><b>Generated rimpull</b> (no published chart: JD 460, Volvo A40 / A60H): F(v) = min(0.59 × GMW, η × net power / v) with η = 0.83, fitted on the digitised CAT 745C curve.</li>
<li><b>Equipment Data charts</b>: each truck shows its rimpull–speed–gradeability chart with the loaded total-resistance lines, its continuous retarding chart with effective-grade lines, and a speed table produced by the same steady-speed routine the calculator uses (sea level, new machine, traction not limiting).</li>
<li><b>Generated retarding</b>: F(v) = continuous retarding power / v, capped at the stall force. Komatsu publishes the electric dynamic retarding power (830E-5 3 207 kW, 930E-5 4 026 kW, 980E-5 4 476 kW); for the 797F it is taken as 1.33 × net power (the 777E ratio).</li>
<li><b>Weights</b>: empty weight = gross weight − payload when the brochure does not print it consistently (830E-5, 797F).</li>
<li><b>Rope shovels</b>: dipper volume = SAE struck nominal, rated payload per pass and dump height (door open) from the Komatsu sheets; cycle times are typical values.</li></ul>`),
S('profile', '13. Haul profile input', `<p>Draw the profile in the built-in editor (drag points, click the line to add a point, type exact values in the table, optionally trace over a screenshot of your elevation chart), or upload a CSV of <code>distance, elevation</code> or a Minesite/Vulcan/Deswik polyline as <code>x, y, z</code> (along-road distance is computed from the x-y path). Points are resampled into equal segments of the chosen length (default 100 m) to remove digitising noise before grades are calculated. The bundled sample is the "EVR ElevBasemap ELK" line digitised from a supplied elevation-profile image (4.5 km, 1 662–1 767 m; accuracy ≈ ±2 m elevation, ±20 m distance).</p>`),
P('checks', 'Checks and limits'),
S('validation', '14. Validation', `<ul>
<li>MIME 333 Ch.3 Example 1 (4 × 994H, 10 × 789C, 30 × 793F): MF = 1.125 ✔</li>
<li>Burt &amp; Caccetta §3.1 heterogeneous loaders: MF = 0.88 ✔; corrigendum §4.1 heterogeneous trucks and loaders: MF = 0.928 ✔</li>
<li>MIME 333 Tutorial 1 (3 passes × 25 s, 4 min travel): 4.2 trucks for MF = 1 ✔</li>
<li>Pass rule examples 150/60 → 3, 150/42 → 4, 230/38 → 6 ✔</li>
<li>777E at max GMW on 10 % total resistance ≈ 11.6 km/h (chart: 3rd gear); on −10 % effective grade = 19.8 km/h (chart: 3rd gear retarding) ✔</li>
<li>Rimpull envelopes cross-checked against power: F ≈ η × P / v within ~10 % between 10 and 40 km/h.</li>
<li>SME Handbook 2011 §4.9 Examples 3–4 (11.5 m³ loader, 6 passes × 42 s = 4.20 min, truck cycle 29.08 min, 6 trucks): loader waits 0.65 min per truck → MF = 4.20 / 4.85 = 0.866 ✔</li>
<li>SME Handbook §6.6 Table 6.6-2: 5 units at 70 % availability, capacity for 4 → 3.33 operating units (binomial) ✔</li>
</ul>
<p class="note">Run <code>node tests/engine.test.mjs</code> in the repository to repeat these checks.</p>`),
S('limits', '15. Assumptions and limitations', `<ul>
<li>Planning-level estimates: calibrate against site time studies and dispatch data before committing a fleet.</li>
<li>Queueing and bunching within a shift are not simulated; the match factor ignores wait time (Morgan &amp; Peterson 1968). Use the bunching factor as a discount. Breakdowns are combined with the binomial distribution (section 6), assuming units fail independently and trucks can move between excavators.</li>
<li>One haul route per scenario; all trucks use the same profile and the same loader mix.</li>
<li>Weather months are independent: the cautious end of the slider assumes every month is a 1-in-10 bad month, which together is rarer than 1 in 10.</li>
<li>Day types within a month are averaged; the order of storms and their effect on later days is not modelled.</li>
<li>Generated curves (marked estimate) are only as good as the power figure behind them; replace them with OEM charts when available.</li>
<li>Electric shovels: power draw and energy cost are not calculated.</li></ul>`),
S('refs', 'References', `<h4>Handbooks and course material</h4><ul><li>${esc(SOURCES.CAT47)}</li><li>${esc(SOURCES.KOM32)}</li><li>${esc(SOURCES.MIME333)}</li>
<li>MIME 333 Formula sheet (final, 2025); Assignment 1 &amp; solution (Winter 2025); Tutorial 1; Ch.2 Earthmoving Fundamentals.</li>
<li>MIME 419 Surface Mining — Haul road design and maintenance (2025); MIME 330 Mining Geotechnics — Mine haul roads (2024).</li></ul>
<h4>SME Mining Engineering Handbook</h4><ul><li>Darling, P. (ed.) (2011). SME Mining Engineering Handbook, 3rd ed. Society for Mining, Metallurgy, and Exploration — ch. 4.9 Cost estimating for surface mines (Examples 3–4); 6.6 Comparison of surface mining methods (binomial fleet availability); 10.3 Humphrey &amp; Wagner, Mechanical extraction, loading and hauling (swing table, one- vs two-sided loading, payload policy); 10.4 Berkhimer, Selection and sizing of equipment (Table 10.4-1, passes, truck-exchange factor, efficiency 0.75–0.90, availability 85–95 %); 10.6 Thompson, Haul roads (rolling resistance 1.5–2 % + 0.6 %/cm penetration, speed sensitivity, road width, grader productivity).</li></ul>
<h4>Frozen ground and haul roads</h4><ul><li>Pavement Interactive — Modified Berggren formula; Calculation of frost depth (Kersten conductivity, latent heat, n-factors).</li><li>Follum, M. L. et al. (2018). Hydrol. Earth Syst. Sci. 22, 2669–2688 (Berggren frost-depth model).</li><li>Sharratt, B. S. &amp; McCool, D. K. (2005). Frost depth. Agronomy Monograph 47, USDA-ARS.</li><li>Hoekstra, P. (1976). CRREL Report 76-36 (frozen ground strength from ice cementation).</li><li>US Army FM 5-434 (2000). Earthmoving Operations, Table 2-4 material correction factors (frozen 0.7–0.8).</li><li>Thompson, R. J. (2009). Ultra-heavy axle loads: design and management strategies for mine pavements; Thompson &amp; Malekzehtab (2018).</li></ul><h4>Manufacturer data</h4><ul>${Object.entries(SOURCES).filter(([k]) => /^(CAT(?!47|BENCH)|JD|KOM(?!32)|VOLVO|PH)/.test(k)).map(([, v]) => `<li>${esc(v)}</li>`).join('')}</ul>
<h4>Papers and guidelines</h4><ul>${Object.entries(SOURCES).filter(([k]) => !/^(CAT|JD|KOM|VOLVO|PH|MIME333)/.test(k) || k === 'CATBENCH').map(([, v]) => `<li>${esc(v)}</li>`).join('')}
<li>Morgan, W. &amp; Peterson, L. (1968) Determining shovel-truck productivity, Mining Engineering.</li></ul>`)
  ].join('');
  const toc = [...body.matchAll(/<h([23]) class="m-part" id="(m-[^"]+)">([^<]+)<\/h2>|<section class="m-sec" id="(m-[^"]+)"><h3>([^<]+)<\/h3>/g)]
    .map(m => (m[2] ? `<a class="toc-part" href="#${m[2]}">${m[3]}</a>` : `<a href="#${m[4]}">${m[5]}</a>`)).join('');
  el.innerHTML = `<div class="m-layout"><nav class="m-toc" aria-label="Contents"><b>Contents</b>${toc}<button class="link m-lock">Lock page</button></nav><div class="m-body"><h2>Method &amp; sources</h2>${body}</div></div>`;
  el.querySelectorAll('.m-toc a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = el.querySelector(a.getAttribute('href')); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
  el.querySelector('.m-lock').onclick = () => { try { localStorage.removeItem('mfc-method-ok'); } catch (e) { /* ignore */ } renderMethod(el); };
  // highlight the section in view
  const links = [...el.querySelectorAll('.m-toc a')];
  const obs = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === `#${x.target.id}`)); }), { rootMargin: '-30% 0px -60% 0px' });
  el.querySelectorAll('.m-sec, .m-part').forEach(x => obs.observe(x));
}

// Simple page lock (not real security: the site is public and its source can be read)
const METHOD_KEY = 'WVk='; // base64 of the password
function methodUnlocked() { try { return localStorage.getItem('mfc-method-ok') === '1'; } catch (e) { return false; } }
function methodGate() {
  return `<div class="m-gate"><h2>Method &amp; sources</h2><p>This page is password protected. <b>Contact Youmans for the password.</b></p>
    <form class="m-gate-form"><input type="password" class="m-pw" placeholder="Password" aria-label="Password" autocomplete="off"><button class="btn" type="submit">Open</button></form><p class="m-gate-err" hidden>Wrong password.</p></div>`;
}
function wireGate(el) {
  const f = el.querySelector('.m-gate-form');
  f.onsubmit = e => {
    e.preventDefault();
    const v = el.querySelector('.m-pw').value.trim();
    let ok = false; try { ok = btoa(v) === METHOD_KEY; } catch (err) { ok = false; }
    if (ok) { try { localStorage.setItem('mfc-method-ok', '1'); } catch (err) { /* ignore */ } renderMethod(el); }
    else el.querySelector('.m-gate-err').hidden = false;
  };
}
