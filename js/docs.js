import { TRUCKS, LOADERS, MATERIALS, ROADS, SURFACES, GRADING, SKY, VIS_SRC, MONTHLY_TEMP_C, SETUPS, KOM_CYCLE_FACTOR, CONDITIONS, ROAD_SRC, SOURCES, GRADERS, GRADER_SRC, looseOf } from './data/equipment.js?v=202612022011';
import { unit, fmt, fmtU, toDisp } from './units.js?v=202612022011';
import { steadySpeed } from './engine.js?v=202612022011';
import { DOZERS, DOZER_CLASSES, DOZER_CURVES, DOZER_CURVE_SRC, DOZER_FACTORS, DOZER_FACTOR_SRC } from './data/dozers.js?v=202612022011';
import { methodHTML, buildIndex, search, snippet, SEARCH_SUGGEST } from './method.js?v=202612022011';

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
  { id: 'grader', name: 'Motor graders', group: 'grader' }, ...DOZER_CLASSES,
];
const brandKey = b => ({ CAT: 'cat', 'John Deere': 'jd', Komatsu: 'kom', 'P&H': 'kom', Volvo: 'volvo', Hitachi: 'hit' }[b] || 'other');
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
function dozerDetail(d) {
  const e = d.estimate || {};
  const big = d.blades.filter(b => !b.lgp && !b.est).reduce((a, b) => (b.m3 > a.m3 ? b : a));
  const kpa = d.groundKpa || (d.contactM2 ? d.weightKg * 9.80665 / d.contactM2 / 1000 : null);
  const psi = v => (v * 0.145038).toFixed(1);
  const sp = a => a ? `${a.map(v => fmt('speed', v, 1)).join(' · ')} ${unit('speed')}` : '—';
  const curves = Object.entries(d.curves || {});
  const r = d.ripper;
  return `<div class="eq-kpis">
    <div><span>Net power</span><b>${fmt('power', d.netKw, 0)}</b><i>${unit('power')}${d.netKwRev ? ` · reverse ${fmt('power', d.netKwRev, 0)}` : ''}</i></div>
    <div><span>Operating weight</span><b>${fmt('mass', d.weightKg / 1000, 1)}</b><i>${unit('mass')}</i></div>
    <div><span>Largest blade</span><b>${fmt('vol', big.m3, 1)}</b><i>${unit('vol')} · ${esc(big.code)}</i></div>
    <div><span>Power / weight</span><b>${(d.netKw / (d.weightKg / 1000)).toFixed(1)}</b><i>kW/t</i></div>
    ${d.cls === 'wheeldozer' ? `<div><span>Top speed</span><b>${fmt('speed', d.topKmh, 1)}</b><i>${unit('speed')}</i></div><div><span>Turning radius</span><b>${fmt('len', d.turnM, 1)}</b><i>${unit('len')} with blade</i></div>`
      : `<div><span>Ripper depth</span><b>${r ? fmt('len', r.ssDepthMm / 1000, 2) : '—'}</b><i>${unit('len')} single shank${r && r.est ? ' · estimate' : ''}</i></div><div><span>Ground pressure</span><b>${kpa ? kpa.toFixed(0) : '—'}</b><i>kPa${kpa ? ` · ${psi(kpa)} psi` : ''}${d.groundKpa ? '' : ' · from weight ÷ contact area'}</i></div>`}
  </div>
  <div class="equip-grid"><div>${table([
    ['Model / generation', `${esc(d.model)} — ${esc(d.gen)}`], ['Engine', esc(d.engine)],
    ['Net power', `${fmtU('power', d.netKw, 0)}${d.netKwRev ? ` forward · ${fmtU('power', d.netKwRev, 0)} reverse` : ''}${d.grossKw ? ` · gross ${fmtU('power', d.grossKw, 0)}` : ''}${d.netKwNote ? ` <small>(${esc(d.netKwNote)})</small>` : ''}`],
    ['Operating weight', `${fmtU('kg', d.weightKg, 0)} <small>(${esc(d.weightNote)})</small>`],
    ...(d.cls === 'wheeldozer' ? [['Tyres', esc(d.tyres)], ['Wheelbase', fmtU('len', d.wheelbaseM, 2)], ['Turning radius with blade', fmtU('len', d.turnM, 1)], ['Top speed forward', fmtU('speed', d.topKmh, 1)]]
      : [['Track shoe width', `${d.shoeMm} mm`], ['Track gauge / length on ground', d.gaugeM ? `${fmt('len', d.gaugeM, 2)} / ${fmt('len', d.trackM, 2)} ${unit('len')}` : '—', !!e.undercarriage], ['Ground contact area', d.contactM2 ? `${d.contactM2} m²` : '—', !!e.undercarriage]]),
    ...(r ? [['Ripper, single shank', `max depth ${fmtU('len', r.ssDepthMm / 1000, 2)}${r.ssForceKn ? ` · penetration force ${r.ssForceKn} kN` : ''}${r.pryKn ? ` · pryout ${r.pryKn} kN` : ''}`, !!r.est],
      ...(r.deepMm ? [['Ripper, deep-ripping shank', fmtU('len', r.deepMm / 1000, 2)]] : []), ...(r.msDepthMm ? [['Ripper, multi-shank', `max depth ${fmtU('len', r.msDepthMm / 1000, 2)}`]] : [])] : d.cls === 'dozer' ? [['Ripper', 'not printed on the spec page']] : []),
    ['Transmission', esc(d.trans)], ...(d.fwdKmh ? [['Forward gears', sp(d.fwdKmh)], ['Reverse gears', sp(d.revKmh)]] : []),
    ...(d.lengthM ? [['Overall length', `${fmtU('len', d.lengthM, 2)} <small>(${esc(d.lengthNote)})</small>`]] : []),
    ...(d.widthM ? [['Width', `${fmtU('len', d.widthM, 2)} <small>(${esc(d.widthNote)})</small>`]] : []),
    ...(d.heightM ? [['Height', `${fmtU('len', d.heightM, 2)} <small>(${esc(d.heightNote)})</small>`]] : []),
    ['Fuel tank', fmtU('fuel', d.fuelL, 0)],
  ])}<ul class="note">${srcList(d.src)}${Object.values(e).map(v => `<li>${est} ${esc(v)}</li>`).join('')}${d.note ? `<li>${esc(d.note)}</li>` : ''}</ul></div>
  <div><table class="tbl"><thead><tr><th>Blade (SAE J1265)</th><th>Capacity (${unit('vol')})</th><th>Width (${unit('len')})</th><th>Height (${unit('len')})</th></tr></thead><tbody>${d.blades.map(b => `<tr><td>${esc(b.name)}${b.lgp ? ' <small class="muted">LGP</small>' : ''}</td><td>${fmt('vol', b.m3, 1)}${b.est ? ' ' + est : ''}</td><td>${b.widthM ? fmt('len', b.widthM, 2) : '—'}</td><td>${b.heightM ? fmt('len', b.heightM, 2) : '—'}</td></tr>`).join('')}</tbody></table>
  ${curves.length ? `<figure class="eq-fig"><figcaption><b>Maximum dozing production${e.curves ? ' ' + est : ''}</b><small>Uncorrected loose ${unit('vol')} per 60-min hour vs average dozing distance. Multiply by the job correction factors (reference table below).</small></figcaption><div class="chart-box"><canvas id="eqd-${d.id}"></canvas></div>
    <figcaption><small>${curves.map(([, k]) => esc(DOZER_CURVE_SRC[k])).join(' · ')}</small></figcaption></figure>` : ''}</div></div>`;
}
function drawDozerChart(d) {
  const cv = d && document.getElementById(`eqd-${d.id}`); if (!window.Chart || !cv) return;
  const id = cv.id; if (docCharts[id]) docCharts[id].destroy();
  const col = { U: '--t1', SU: '--t2', CD: '--t4' }, lab = { U: 'Universal (U)', SU: 'Semi-U (SU)', CD: 'Carrydozer (CD)' };
  docCharts[id] = new Chart(cv, { type: 'line', data: { datasets: Object.entries(d.curves).map(([b, k]) => ({ label: lab[b], data: DOZER_CURVES[k].map(([m, q]) => ({ x: toDisp('len', m), y: toDisp('vol', q) })), borderColor: css(col[b]), backgroundColor: 'transparent', pointRadius: 0, borderWidth: 2.5, tension: 0.3, borderDash: b === 'SU' ? [6, 4] : [] })) },
    options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'nearest', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${Math.round(c.parsed.y)} L${unit('vol')}/h at ${c.parsed.x.toFixed(0)} ${unit('len')}` } } },
      scales: { x: { type: 'linear', min: 0, title: { display: true, text: `average dozing distance (${unit('len')})` } }, y: { min: 0, title: { display: true, text: `max production (loose ${unit('vol')}/h)` } } } } });
}
function eqRow(m, kind) {
  if (kind === 'dozer') { const big = m.blades.filter(b => !b.lgp && !b.est).reduce((a, b) => (b.m3 > a.m3 ? b : a)); const n = Object.keys(m.estimate || {}).length;
    return `<details class="eq-row" id="eq-${m.id}" data-cls="${m.cls}" data-brand="${esc(m.brand)}" data-q="${esc(`${m.name} ${m.model} ${m.brand} ${m.type} dozer bulldozer`.toLowerCase())}" data-kind="dozer">
    <summary><span class="eq-sw b-${brandKey(m.brand)}"></span><b>${esc(m.name)}</b><small class="eq-type">${esc(m.type)} · ${esc(m.gen)}</small><span class="eq-facts"><span>${fmtU('power', m.netKw, 0)}</span><span>${fmtU('kg', m.weightKg, 0)}</span><span>blade to ${fmtU('vol', big.m3, 1)}</span></span>${n ? `<span class="badge est">${n} estimated</span>` : ''}</summary>
    <div class="eq-body">${dozerDetail(m)}</div></details>`; }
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
  const brands = [...new Set([...TRUCKS, ...LOADERS, ...GRADERS, ...DOZERS].map(x => x.brand))].sort();
  let h = `<div class="eq-bar"><input type="search" class="eq-q" placeholder="Search model, e.g. 745, 930E, 4100, D11…" value="${esc(eqFilter.q || '')}" aria-label="Search equipment">
    <span class="eq-chips" data-f="cls"><button data-v="">All types</button>${EQ_CLASSES.map(c => `<button data-v="${c.id}">${esc(c.name)}</button>`).join('')}</span>
    <span class="eq-chips" data-f="brand"><button data-v="">All brands</button>${brands.map(b => `<button data-v="${esc(b)}">${esc(b)}</button>`).join('')}</span>
    <span class="eq-count muted"></span></div>`;
  h += `<section class="eq-sec eq-sec-cmp" data-cmp="1">${compareHTML()}</section>`;
  EQ_CLASSES.forEach(c => {
    const list = (c.group === 'truck' ? TRUCKS : c.group === 'grader' ? GRADERS : c.group === 'dozer' ? DOZERS : LOADERS).filter(x => x.cls === c.id).sort((a, b) => a.brand.localeCompare(b.brand) || (c.group === 'dozer' ? b.netKw - a.netKw || a.name.localeCompare(b.name) : a.name.localeCompare(b.name, 'en', { numeric: true })));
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
  h += ref('Dozer production correction factors (track-type)', `<table class="tbl"><thead><tr><th>Condition</th><th>Factor</th></tr></thead><tbody>${DOZER_FACTORS.map(g => `<tr><td colspan="2"><b>${esc(g.group)}</b></td></tr>${g.rows.map(([a, b]) => `<tr><td style="padding-left:18px;white-space:normal">${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}`).join('')}</tbody></table><p class="note">${esc(DOZER_FACTOR_SRC)} Dozers are listed for reference; the calculator does not use them yet.</p>`);
  h += ref('References', `<ul>${Object.values(SOURCES).map(s => `<li>${esc(s)}</li>`).join('')}</ul>`);
  el.innerHTML = h;
  applyEqFilter(el);
  drawCompare();
  if (!el.dataset.wired) {
    el.dataset.wired = '1';
    el.addEventListener('input', e => { if (e.target.classList.contains('eq-q')) { eqFilter.q = e.target.value; saveEqFilter(); applyEqFilter(el); } });
    el.addEventListener('click', e => { const b = e.target.closest('.eq-chips button'); if (!b) return; eqFilter[b.parentElement.dataset.f] = b.dataset.v; saveEqFilter(); applyEqFilter(el); });
    el.addEventListener('toggle', e => { const r = e.target; if (r.classList && r.classList.contains('eq-row') && r.open && r.dataset.kind === 'truck') drawTruckChart(TRUCKS.find(t => `eq-${t.id}` === r.id)); if (r.classList && r.classList.contains('eq-row') && r.open && r.dataset.kind === 'dozer') drawDozerChart(DOZERS.find(t => `eq-${t.id}` === r.id)); }, true);
  }
}

export function renderMethod(el) {
  if (!methodUnlocked()) { el.innerHTML = methodGate(); wireGate(el); return; }
  const chips = SEARCH_SUGGEST.map(t => `<button type="button" class="m-chip" data-q="${esc(t)}">${esc(t)}</button>`).join('');
  el.innerHTML = `<div class="m-layout"><nav class="m-toc" aria-label="Contents"><b>Contents</b><div class="m-toc-links"></div><button class="link m-lock">Lock page</button></nav>
  <div class="m-body">
    <header class="m-head"><h2>Method &amp; sources</h2>
      <p class="m-lede">How every number in the calculator is produced: the formulas in the order the engine applies them, the default values, and where each one comes from. Numbers in square brackets are citations; hover one to see the source, click it to jump to the reference list.</p></header>
    <div class="m-search" role="search">
      <div class="m-search-box"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5"/></svg>
        <input id="m-q" type="search" placeholder="Search the method: rimpull, swell, frost, binomial…" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="m-sugg">
        <kbd title="Press / to search">/</kbd></div>
      <div id="m-sugg" class="m-sugg" role="listbox" hidden></div>
    </div>
    <div class="m-chips"><span>Popular:</span>${chips}</div>
    <div class="m-content">${methodHTML()}</div>
  </div></div><div class="cite-tip" role="tooltip" hidden></div>`;
  const content = el.querySelector('.m-content');
  // contents list from the parts and sections
  const tocLinks = el.querySelector('.m-toc-links');
  tocLinks.innerHTML = [...content.querySelectorAll('h2.m-part, section.m-sec')].map(x => x.matches('h2')
    ? `<a class="toc-part" href="#${x.id}">${esc(x.textContent)}</a>`
    : `<a href="#${x.id}">${esc(x.querySelector('h3').textContent)}</a>`).join('');
  const flash = t => { t.classList.remove('m-flash'); void t.offsetWidth; t.classList.add('m-flash'); setTimeout(() => t.classList.remove('m-flash'), 2200); };
  const go = (t, doFlash = true) => { if (!t) return; t.scrollIntoView({ block: t.matches('section, h2') ? 'start' : 'center', behavior: 'smooth' }); if (doFlash) flash(t); };
  // every in-page link (contents, citations, equation and section cross-references)
  el.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || !el.contains(a)) return;
    const t = el.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); go(t, !a.closest('.m-toc'));
  });
  el.querySelector('.m-lock').onclick = () => { try { localStorage.removeItem('mfc-method-ok'); } catch (e) { /* ignore */ } renderMethod(el); };
  // highlight the section in view
  const links = [...tocLinks.querySelectorAll('a')];
  const obs = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) links.forEach(a => { const on = a.getAttribute('href') === `#${x.target.id}`; a.classList.toggle('on', on); if (on) keepInView(a); }); }), { rootMargin: '-30% 0px -60% 0px' });
  content.querySelectorAll('.m-sec, .m-part').forEach(x => obs.observe(x));
  const toc = el.querySelector('.m-toc');
  function keepInView(a) { const t = a.offsetTop - toc.offsetTop; if (t < toc.scrollTop + 30 || t > toc.scrollTop + toc.clientHeight - 60) toc.scrollTop = t - toc.clientHeight / 3; }
  wireCiteTips(el);
  wireSearch(el, content, go);
}

const KIND_LABEL = { section: 'Section', formula: 'Formula', term: 'Term', table: 'Table', reference: 'Reference', text: 'Text', callout: 'Note' };
function wireSearch(el, content, go) {
  const q = el.querySelector('#m-q'), box = el.querySelector('#m-sugg');
  let index = null, hits = [], cur = -1;
  const close = () => { box.hidden = true; q.setAttribute('aria-expanded', 'false'); cur = -1; };
  const pick = i => { const h = hits[i]; if (!h) return; close(); q.blur(); go(h.it.el); };
  const mark = () => box.querySelectorAll('.m-hit').forEach((x, i) => { x.classList.toggle('on', i === cur); x.setAttribute('aria-selected', i === cur); if (i === cur) { if (x.offsetTop < box.scrollTop) box.scrollTop = x.offsetTop - 6; else if (x.offsetTop + x.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = x.offsetTop + x.offsetHeight - box.clientHeight + 6; } });
  const render = () => {
    const v = q.value.trim();
    if (!v) { close(); return; }
    index = index || buildIndex(content);
    hits = search(index, v); cur = hits.length ? 0 : -1;
    box.innerHTML = hits.length ? hits.map(({ it }, i) => {
      const kind = it.el.matches('.m-callout') ? 'callout' : it.kind;
      const own = it.title && it.kind !== 'text';
      const title = own ? it.title : it.sec;
      return `<div class="m-hit" role="option" id="m-hit-${i}" data-i="${i}"><div class="m-hit-top"><span class="m-kind k-${kind}">${KIND_LABEL[kind] || kind}</span><b>${snippetTitle(title, v)}</b>${own && it.kind !== 'section' && it.kind !== 'reference' ? `<span class="m-hit-sec">${esc(it.sec)}</span>` : ''}</div><div class="m-hit-snip">${snippet(it.snip || it.text, v)}</div></div>`;
    }).join('') + `<div class="m-sugg-foot">↑ ↓ to move · Enter to open · Esc to close</div>`
      : `<div class="m-sugg-none">No match for “${esc(v)}”. Try a shorter word, or one of the popular topics.</div>`;
    box.hidden = false; q.setAttribute('aria-expanded', 'true'); mark();
  };
  q.addEventListener('input', render);
  q.addEventListener('focus', () => { if (q.value.trim()) render(); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); if (box.hidden) render(); cur = (cur + 1) % hits.length; mark(); }
    else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); cur = (cur - 1 + hits.length) % hits.length; mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!box.hidden && cur >= 0) pick(cur); else render(); }
    else if (e.key === 'Escape') { if (!box.hidden) { e.preventDefault(); close(); } else q.value = ''; }
  });
  box.addEventListener('mousedown', e => { const h = e.target.closest('.m-hit'); if (h) { e.preventDefault(); pick(+h.dataset.i); } });
  box.addEventListener('mousemove', e => { const h = e.target.closest('.m-hit'); if (h && +h.dataset.i !== cur) { cur = +h.dataset.i; mark(); } });
  q.addEventListener('blur', () => setTimeout(close, 120));
  el.querySelectorAll('.m-chip').forEach(b => b.onclick = () => { q.value = b.dataset.q; q.focus(); render(); });
  // "/" focuses the search while this page is open
  if (!searchKeyBound) {
    searchKeyBound = true;
    document.addEventListener('keydown', e => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const inp = document.getElementById('m-q');
      if (!inp || !inp.offsetParent || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
      e.preventDefault(); inp.focus(); inp.select();
    });
  }
}
let searchKeyBound = false;
function snippetTitle(t, q) { return snippet(t, q, 200).replace(/^…|…$/g, ''); }

// hover / focus tooltip with the full reference for each citation
function wireCiteTips(el) {
  const tip = el.querySelector('.cite-tip');
  const show = a => {
    const loc = a.dataset.loc ? `<span class="cite-loc">${esc(a.dataset.loc)}</span>` : '';
    tip.innerHTML = `<b>[${esc(a.querySelector('.cite-n').textContent)}]</b> ${esc(a.dataset.tip || '')}${loc}<span class="cite-hint">Click to go to the reference list</span>`;
    tip.hidden = false;
    const r = a.getBoundingClientRect(), w = Math.min(380, window.innerWidth - 24);
    tip.style.width = `${w}px`;
    const left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2));
    const h = tip.offsetHeight;
    const top = r.top - h - 8 > 70 ? r.top - h - 8 : r.bottom + 8;
    tip.style.left = `${left}px`; tip.style.top = `${top}px`;
  };
  const hide = () => { tip.hidden = true; };
  el.addEventListener('mouseover', e => { const a = e.target.closest('a.cite'); if (a) show(a); });
  el.addEventListener('mouseout', e => { const a = e.target.closest('a.cite'); if (a && !a.contains(e.relatedTarget)) hide(); });
  el.addEventListener('focusin', e => { const a = e.target.closest('a.cite'); if (a) show(a); });
  el.addEventListener('focusout', e => { if (e.target.closest('a.cite')) hide(); });
  window.addEventListener('scroll', hide, { passive: true });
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
