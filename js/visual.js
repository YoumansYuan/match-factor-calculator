// Visual (friendly) mode: a static mine scene you can click to change equipment,
// plus plain-language results. Uses the same state and engine as the detailed calculator.
import { TRUCKS, LOADERS, MATERIALS, ROADS, SURFACES, SKY, GRADING, GRADERS, SETUPS, setupsFor, isRope, TRUCK_CLASSES, LOADER_CLASSES, LOADING_SIDES, CONDITIONS, JOB_CONDITIONS } from './data/equipment.js?v=202612312112';
import { hToClock } from './conditions.js?v=202612312112';
import { truckSVG, truckScale, truckGeom, loaderSVG, loaderScale, loaderGeom } from './machines.js?v=202612312112';
import { byId } from './engine.js?v=202612312112';
import { unit, fmt, fmtU, toDisp, toSI } from './units.js?v=202612312112';

let api = null;           // hooks into app.js
let R = null;             // latest engine result
let popCtx = null;        // what the dialog is editing

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isADT = m => /articulated/i.test(m.type);

// ------------------------------------------------------------------ public
export function initVisual(hooks) {
  api = hooks;
  wire();
  let rw = 0;
  // only redraw while the Visual tab is showing (a hidden tab measures 0 px wide); redraw when it is shown again
  window.addEventListener('resize', () => { if (!sceneVisible()) return; const w = sceneWidth(); if (w !== rw) { rw = w; if (R) buildScene(); } });
  document.addEventListener('click', e => { if (e.target.closest('.tab[data-tab="visual"]')) requestAnimationFrame(() => { if (R && sceneVisible()) { rw = sceneWidth(); buildScene(); } }); });
}

export function updateVisual(result) {
  R = result;
  renderFleetBar();
  renderSummary();
  buildScene();
  refreshPopLive();
}

// ------------------------------------------------------------------ mapping state <-> result
const activeTrucks = () => api.state().trucks.map((t, i) => (+t.count > 0 ? i : -1)).filter(i => i >= 0);
const activeLoaders = () => api.state().loaders.map((l, i) => (+l.count > 0 ? i : -1)).filter(i => i >= 0);

// ------------------------------------------------------------------ brand colours (machine drawings live in machines.js)
const brandOf = m => ({ CAT: 'cat', 'John Deere': 'jd', Komatsu: 'kom', 'P&H': 'kom', Volvo: 'volvo', Hitachi: 'hit', Liebherr: 'lieb' }[m.brand] || 'other');
const brandFill = m => `var(--b-${brandOf(m)})`;
const truckColor = i => { const t = api && api.state().trucks[i]; const m = t && byId(TRUCKS, t.modelId); return m ? brandFill(m) : 'var(--accent)'; };
// ------------------------------------------------------------------ static scene: excavator + a line of trucks
function sceneVisible() { const el = $('#scene-wrap'); return !!(el && el.clientWidth > 0); }
function sceneWidth() { const el = $('#scene-wrap'); const w = el ? el.clientWidth : 1000; return clamp(Math.round(w), 640, 1100); }
const shortName = m => m.name.replace(/^(CAT|John Deere)\s+/i, '');

function buildScene() {
  const svg = $('#scene'); if (!svg || !sceneVisible()) return;
  const st = api.state();
  const W = sceneWidth(), H = 270, y0 = 212;                // one pit row: H high, ground at y0
  const yB = y0 - 58, crest = 160, toe = 168;            // bench top for an excavator standing on the dig face
  const HC = 132, yC = 104;                               // a "line continues" row: trucks only
  const mat = byId(MATERIALS, st.materialId);
  const setupOf = i => st.loaders[i].setup || 'bench';
  const units = [];
  st.loaders.forEach((l, i) => { for (let u = 0; u < (+l.count || 0); u++) units.push(i); });
  // every excavator is drawn (user 2026-12-09): two per pit row, bench units first; more rows below
  const sorted = units.slice().sort((a, b) => (setupOf(a) === 'bench' ? 0 : 1) - (setupOf(b) === 'bench' ? 0 : 1));
  const nPit = Math.max(1, Math.ceil(sorted.length / 2));
  const pitUnits = Array.from({ length: nPit }, (_, r) => sorted.slice(r * 2, r * 2 + 2).sort((a, b) => (setupOf(a) === 'bench' ? 0 : 1) - (setupOf(b) === 'bench' ? 0 : 1)));
  const line = [];
  st.trucks.forEach((t, i) => { for (let k = 0; k < (+t.count || 0); k++) line.push(i); });
  // trucks shared out to the pits in line order, in proportion to their excavators (types stay together)
  const nU = Math.max(1, sorted.length), pitTrucks = []; let taken = 0;
  pitUnits.forEach((pu, r) => { const upto = r === nPit - 1 ? line.length : Math.round(line.length * (r * 2 + pu.length) / nU); pitTrucks.push(line.slice(taken, Math.max(taken, upto))); taken = Math.max(taken, upto); });
  const face = y => `M0,${y + yB - 62} L20,${y + yB - 60} L34,${y + yB - 40} L30,${y + yB - 22} L44,${y + yB} L${crest},${y + yB} L${toe - 3},${y + yB + 30} L${toe},${y + y0} L0,${y + y0} Z`;
  const lm = i => byId(LOADERS, st.loaders[i].modelId);
  const exG = (i, x, y, pose, lblY) => {
    const m = lm(i), ls = loaderScale(m);
    if (lblY < 0) lblY = Math.round((loaderGeom(m, pose).top - 8) * ls);
    return `<g class="hot ex" data-pop="loader:${i}" tabindex="0" role="button" aria-label="Change excavator: ${esc(m.name)} (${setupOf(i) === 'bench' ? 'on a bench' : 'on the floor'})" transform="translate(${x.toFixed(1)},${y})">
      <g transform="scale(${ls.toFixed(3)})">${loaderSVG(m, pose)}</g><text class="lbl-sm" x="0" y="${lblY}" text-anchor="middle">${esc(m.name)}</text></g>`;
  };
  let nShown = 0;
  const truckG = (i, m, sc, g, x, y, loading) => {
    const dir = loading ? 1 : -1, k = nShown++;
    return `<g class="hot truck ${loading ? 'loading' : ''}" data-pop="one:${i}" tabindex="0" role="button" aria-label="Truck ${k + 1}: ${esc(m.name)}${loading ? ' (being loaded)' : ''}" transform="translate(${x.toFixed(1)},${y})">
      <g transform="scale(${(dir * sc).toFixed(3)},${sc.toFixed(3)})">${truckSVG(m)}</g>
      <text class="lbl-xs" x="0" y="15" text-anchor="middle">${esc(shortName(m))}</text>
      <g class="rm-one" data-dec="${i}" role="button" tabindex="0" aria-label="Remove this ${esc(m.name)}" transform="translate(${(dir * -6 * sc).toFixed(1)},${(-(g.h + 9) * sc).toFixed(1)})"><circle r="8.5"/><path d="M-3,-3 L3,3 M3,-3 L-3,3"/></g>
    </g>`;
  };
  const qItem = i => { const m = byId(TRUCKS, st.trucks[i].modelId), sc = truckScale(m), g = truckGeom(m); return { i, m, sc, g, lead: g.front * sc, tail: -g.rear * sc }; };
  const slotW = 70, GAP = 10;
  let body = '', ground = '', yTop = 0, maxRight = W, lastEnd = null;
  pitUnits.forEach((pu, r) => {
    const y = yTop, isLast = r === nPit - 1, mine = pitTrucks[r];
    let ex = '', pads = '', cursor = toe, trucks = '';
    const spots = [];
    const spotFor = (x, m, pose, ls) => {
      if (spots.length >= mine.length) return x + loaderGeom(m, pose).front * ls + 8;
      const t = byId(TRUCKS, st.trucks[mine[spots.length]].modelId), sc = truckScale(t), g = truckGeom(t);
      const tx = x + loaderGeom(m, pose).reach * ls - g.body * sc;
      spots.push(tx); return tx + g.front * sc;
    };
    pu.forEach((u, k) => {
      const m = lm(u), ls = loaderScale(m), gm = loaderGeom(m);
      let x;
      if (setupOf(u) === 'bench') {
        if (k === 0) x = 112;                                   // on the dig-face bench
        else { x = cursor - gm.rear * ls + 14; pads += `<path d="M${(x + gm.rear * ls - 12).toFixed(1)},${y + y0} L${(x + gm.rear * ls - 8).toFixed(1)},${y + yB} L${(x + 48 * ls).toFixed(1)},${y + yB} L${(x + 54 * ls).toFixed(1)},${y + y0} Z" class="face pad"/>`; }
        ex += exG(u, x, y + yB, 'low', -1);
        cursor = spotFor(x, m, 'low', ls);
      } else {
        x = Math.max(toe - gm.rear * ls + 6, cursor - gm.rear * ls + 10);
        ex += exG(u, x, y + y0, 'dump', 17);
        cursor = spotFor(x, m, 'dump', ls);
      }
    });
    if (!pu.length) { const xA = toe + 52; ex = `<g class="hot slot" data-pop="add-loader" tabindex="0" role="button" aria-label="Add an excavator" transform="translate(${xA},${y + y0})"><rect x="-42" y="-70" width="84" height="70" rx="10"/><text x="0" y="-30" text-anchor="middle">+ Excavator</text></g>`; cursor = xA + 50; }
    spots.forEach((x, k) => { const q = qItem(mine[k]); trucks += truckG(q.i, q.m, q.sc, q.g, x, y + y0, true); maxRight = Math.max(maxRight, x + q.g.front * q.sc + 12); });
    maxRight = Math.max(maxRight, cursor + 20);
    // queue: true lengths; whatever does not fit wraps onto a "line continues" row below
    const queue = mine.slice(spots.length).map(qItem);
    const qStart = cursor + 34;
    ground += `<rect x="-4000" y="${y + y0}" width="9000" height="${H - y0}" class="ground"/>`;
    body += `<path d="${face(y)}" class="hot face" data-pop="material" tabindex="0" role="button" aria-label="Change material"/>
      <text class="lbl-face" x="12" y="${y + y0 - 12}">${esc(mat ? mat.name : 'Material')}</text>`;
    if (r === 0) body += `<text class="lbl" x="${qStart - 30}" y="${y + 30}">Truck line · ${line.length} truck${line.length === 1 ? '' : 's'}${sorted.length > 2 ? ` · ${sorted.length} excavators` : ''}</text>
      <text class="lbl-sm" x="${qStart - 30}" y="${y + 48}">${esc(lineSummary(st))}</text>
      <text class="lbl-sm" x="${qStart - 30}" y="${y + 66}">Tap a truck to change it, × to take it out, + to add one.</text>`;
    else body += `<text class="lbl-sm" x="${qStart - 30}" y="${y + 30}">Excavators ${r * 2 + 1}${pu.length > 1 ? `–${r * 2 + pu.length}` : ''} · ${mine.length} truck${mine.length === 1 ? '' : 's'} assigned</text>`;
    let rowY = y + y0, x0 = qStart, right = W - 24 - (isLast ? slotW : 0), qx = null, prevTail = 0;
    queue.forEach(q => {
      let nx = qx == null ? x0 + q.lead : qx + prevTail + q.lead + GAP;
      if (qx != null && nx + q.tail > right) {                 // wrap to a continuation row
        yTop += (yTop === y ? H : HC); rowY = yTop + yC;
        ground += `<rect x="-4000" y="${rowY}" width="9000" height="${HC - yC}" class="ground"/>`;
        body += `<text class="lbl-xs" x="14" y="${rowY - 8}">line continues</text>`;
        nx = 96 + q.lead;
      }
      trucks += truckG(q.i, q.m, q.sc, q.g, nx, rowY, false);
      qx = nx; prevTail = q.tail; maxRight = Math.max(maxRight, nx + q.tail + 12);
    });
    lastEnd = { x: qx == null ? cursor + 16 : qx + prevTail + 8, y: rowY };
    body += pads + ex + trucks;
    yTop += (rowY === y + y0 ? H : HC);
  });
  const sx = lastEnd.x + slotW / 2, slotFits = sx + slotW / 2 + 10 <= Math.max(W, maxRight);
  const slot = `<g class="hot slot" data-pop="add-truck" tabindex="0" role="button" aria-label="Add a truck to the line" transform="translate(${(slotFits ? sx : 96 + slotW / 2).toFixed(1)},${slotFits ? lastEnd.y : yTop + yC})"><rect x="-32" y="-46" width="64" height="46" rx="8"/><text x="0" y="-19" text-anchor="middle">+ Truck</text></g>`;
  if (!slotFits) { ground += `<rect x="-4000" y="${yTop + yC}" width="9000" height="${HC - yC}" class="ground"/>`; yTop += HC; }
  // only a pit wider than the scene (huge shovel + trucks) zooms out; otherwise the scene grows downwards
  const Wv = Math.max(W, maxRight), Hv = yTop * Wv / W;
  svg.setAttribute('viewBox', `0 ${(yTop - Hv).toFixed(1)} ${Wv.toFixed(1)} ${Hv.toFixed(1)}`);
  svg.innerHTML = `
    <defs><linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--sky-1)"/><stop offset="1" stop-color="var(--sky-2)"/></linearGradient></defs>
    <rect y="${(yTop - Hv).toFixed(1)}" width="${Wv.toFixed(1)}" height="${Hv.toFixed(1)}" fill="url(#sky)"/>
    <g>${ground.replace(/x="-4000" (y="[^"]+") width="9000"/g, `x="0" $1 width="${Wv.toFixed(1)}"`)}</g>
    ${body}${slot}`;
  buildRoadStrip();
}
function lineSummary(st) {
  const parts = st.trucks.filter(t => +t.count > 0).map(t => `${+t.count} × ${byId(TRUCKS, t.modelId).name}`);
  return parts.length ? parts.join(' + ') : 'No trucks yet';
}

function buildRoadStrip() {
  const svg = $('#road-strip'); if (!svg || !R || !R.segs || !R.segs.length) return;
  const W = sceneWidth(), H = 92, X0 = 70, X1 = W - 70, yT = 30, yB = 74;
  const segs = R.segs; const cum = [0]; segs.forEach(s => cum.push(cum.at(-1) + s.len));
  const zs = [segs[0].z0, ...segs.map(s => s.z1)]; const L = cum.at(-1);
  let zmin = Math.min(...zs), zmax = Math.max(...zs); if (zmax - zmin < 30) { const m = (zmax + zmin) / 2; zmin = m - 15; zmax = m + 15; }
  const P = cum.map((d, k) => [X0 + d / L * (X1 - X0), yB - (zs[k] - zmin) / (zmax - zmin) * (yB - yT)]);
  const path = P.map((p, k) => `${k ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const rise = segs.reduce((s, x) => s + Math.max(0, x.z1 - x.z0), 0), fall = segs.reduce((s, x) => s + Math.max(0, x.z0 - x.z1), 0);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<g class="hot" data-pop="road" tabindex="0" role="button" aria-label="Change haul road">
    <rect width="${W}" height="${H}" class="strip-bg"/>
    <path d="${path} L${X1},${H} L${X0},${H} Z" class="ground"/>
    <path d="${path}" class="road thin"/>
    <circle cx="${P[0][0]}" cy="${P[0][1]}" r="4" class="dot"/><circle cx="${P.at(-1)[0]}" cy="${P.at(-1)[1]}" r="4" class="dot"/>
    <text class="lbl-xs" x="${X0 - 8}" y="${P[0][1] + 4}" text-anchor="end">Load</text>
    <text class="lbl-xs" x="${X1 + 8}" y="${P.at(-1)[1] + 4}">Dump</text>
    <text class="lbl-sm" x="12" y="18">Haul road · ${fmtU('len', L, 0)} one way · ${fmt('len', rise, 0)} ${unit('len')} up, ${fmt('len', fall, 0)} ${unit('len')} down when loaded · ${esc(api.weatherLabel())} · tap to change</text>
  </g>`;
}

const hm = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

// ------------------------------------------------------------------ fleet bar
function renderFleetBar() {
  const st = api.state();
  const lo = st.loaders.map((l, i) => {
    const m = byId(LOADERS, l.modelId); const b = m.buckets.find(x => x.id === l.bucketId) || m.buckets[0];
    return `<button class="chip" data-pop="loader:${i}"><span class="sw" style="background:${brandFill(m)}"></span><b>${esc(m.name)}</b> × ${+l.count || 0}<small>${fmt('vol', b.m3, 1)} ${unit('vol')} ${isRope(m) ? 'dipper' : 'bucket'}</small></button>`;
  }).join('');
  const tr = st.trucks.map((t, i) => {
    const m = byId(TRUCKS, t.modelId);
    return `<span class="chip-wrap"><button class="chip" data-pop="truck:${i}"><span class="sw" style="background:${truckColor(i)}"></span><b>${esc(m.name)}</b> × ${+t.count || 0}<small>${fmtU('kg', m.ratedPayloadKg, 0)} each</small></button><span class="mini-step"><button data-step="trucks.${i}.count" data-d="-1" aria-label="One fewer ${esc(m.name)}">−</button><button data-step="trucks.${i}.count" data-d="1" aria-label="One more ${esc(m.name)}">+</button></span></span>`;
  }).join('');
  $('#fleet-bar').innerHTML = `
    <div class="fb-group"><span class="fb-lbl">Excavators</span>${lo}<button class="chip add" data-pop="add-loader">+ Add excavator</button></div>
    <div class="fb-group"><span class="fb-lbl">Trucks</span>${tr}<button class="chip add" data-pop="add-truck">+ Add trucks</button></div>
    <div class="fb-group"><span class="fb-lbl">Road</span><button class="chip" data-pop="road"><b>Haul road</b><small>${esc((byId(ROADS, st.site.roadId)?.name || '').split(',')[0])} · ${esc((byId(GRADING, st.site.gradingId)?.name || '').split(/[,(]/)[0].trim().toLowerCase())}</small></button></div>`;
}

// ------------------------------------------------------------------ plain-language results
function verdict(mf, prod, nL = 1) {
  const ex = nL > 1 ? 'excavators stand' : 'excavator stands', exW = nL > 1 ? 'excavators wait' : 'excavator waits', exN = nL > 1 ? 'excavators never stop' : 'excavator never stops', exF = nL > 1 ? 'the excavators can' : 'the excavator can';
  const lIdle = Math.round((1 - prod.loaderEff) * 100), tWait = Math.round((1 - prod.truckEff) * 100);
  if (mf < 0.85) return { cls: 'u', title: 'Not enough trucks', text: `The ${ex} idle about ${lIdle} % of the time waiting for the next truck. Adding trucks will raise production.` };
  if (mf < 0.98) return { cls: 'ok', title: 'Good match (slightly short of trucks)', text: `The ${exW} a little (≈ ${lIdle} % of the time). This is usually the cheapest way to run a fleet.` };
  if (mf <= 1.05) return { cls: 'ok', title: 'Well balanced', text: `Trucks arrive about as fast as ${exF} fill them. In real life a little waiting happens on both sides.` };
  if (mf <= 1.2) return { cls: 'o', title: 'Slightly too many trucks', text: `The ${exN}, but trucks wait in line about ${tWait} % of the time.` };
  return { cls: 'o', title: 'Too many trucks', text: `Trucks spend about ${tWait} % of their time queuing. Removing trucks would save cost with little loss of production.` };
}

function renderSummary() {
  const box = $('#v-summary');
  if (!R || !R.trucks.length || !R.loaders.length) { box.innerHTML = `<div class="v-card"><b>Add at least one excavator and one truck to see results.</b></div>`; return; }
  const st = api.state();
  const v = verdict(R.mf, R.prod, R.loaders.reduce((a, l) => a + l.count, 0));
  const N = R.trucks.reduce((s, t) => s + t.n, 0);
  const need = Math.max(1, Math.round(R.trucksForMF1));
  const needA = Math.ceil(R.trucksForMF1WithAvail || 0);
  const diff = need - N;
  const sug = diff === 0 ? `<p>Your ${N} trucks are the right number for this excavator setup.</p>`
    : `<p>About <b>${need}</b> trucks keep the excavator${R.loaders.reduce((s, l) => s + l.count, 0) > 1 ? 's' : ''} busy without long queues${needA > need ? ` (plan for <b>${needA}</b> to cover breakdowns)` : ''}. You have ${N}.</p>
       <button class="btn" data-apply="${diff}">${diff > 0 ? `Add ${diff} truck${diff > 1 ? 's' : ''}` : `Remove ${-diff} truck${diff < -1 ? 's' : ''}`}</button>`;
  const pin = clamp((R.mf - 0.5) * 100, 0, 100);
  const types = R.trucks.map((t, i) => {
    const p = t.pairs[0];
    const idx = activeTrucks()[i];
    const parts = [['Waiting & positioning', t.spotS, 'var(--muted)'], ['Being loaded', t.loadTimeS, 'var(--t5)'], ['Driving loaded', t.haul.t, 'var(--t4)'], ['Dumping', t.dumpS, 'var(--ink-2)'], ['Driving back empty', t.ret.t, 'var(--blue)']];
    const tot = parts.reduce((s, x) => s + x[1], 0);
    return `<div class="v-trip">
      <div class="v-trip-h"><span class="sw" style="background:${truckColor(idx)}"></span><b>${esc(t.truck.name)}</b> × ${t.n}<span class="muted"> — one round trip takes <b>${(t.ct / 60).toFixed(1)} min</b></span></div>
      <div class="stack">${parts.map(([lab, s, c]) => `<span style="flex:${s / tot};background:${c}" title="${lab}: ${(s / 60).toFixed(1)} min"></span>`).join('')}</div>
      <div class="stack-legend">${parts.map(([lab, s, c]) => `<span><i style="background:${c}"></i>${lab} ${(s / 60).toFixed(1)} min</span>`).join('')}</div>
      <p class="v-fill">${R.loaders.map((l, j) => { const q = t.pairs[j]; return `Filled with <b>${(+q.n).toFixed(st.ops.passRule === 'exact' ? 1 : 0)} buckets</b> from the ${esc(l.model.name)} → carries <b>${fmtU('mass', q.loadT, 1)}</b> (${Math.round(100 + q.overloadPct)} % of rated load, ${Math.round(q.volFillPct)} % of body volume).`; }).join('<br>')}</p>
    </div>`;
  }).join('');
  const w = R.warnings;
  box.innerHTML = `
    <div class="v-card verdict ${v.cls}">
      <div class="v-mf"><span class="lbl">Match factor</span><span class="val">${R.mf.toFixed(2)}</span><span class="v-mf-sub" title="Match factor on available units: truck and excavator counts × availability">with availability ${R.mfAvail.toFixed(2)}</span></div>
      <div class="v-text"><h3>${v.title}</h3><p>${v.text}</p>
        <div class="mfbar"><div class="zone u"></div><div class="zone ok"></div><div class="zone o"></div><span class="pin" style="left:${pin}%"></span></div>
        <div class="mfscale"><span>too few trucks</span><span>balanced</span><span>too many</span></div>
      </div>
      <div class="v-sug">${sug}</div>
    </div>
    <div class="v-stats">
      <div class="v-stat"><span class="lbl" title="Operating hour = shift minus meetings / shift change. All other losses are already taken out.">Moved per operating hour${R.season ? ' · season avg' : ''}</span><b>${fmtU('rate', R.prod.tph, 0)}</b><small>${fmtU("mass", R.prod.dayT, 0)} per day · ${api.cond().nShifts > 1 ? "day + night shift" : "day shift"}</small></div>
      <div class="v-stat"><span class="lbl">Volume per operating hour</span><b>${fmt('vol', R.prod.tph / api.matDerived().bank, 0)} ${api.bcU()}</b><small>dug · ${fmt('vol', R.prod.tph / api.matDerived().loose, 0)} ${api.lcU()} at the dump<br>per shift: <b>${fmt('vol', R.prod.shiftT / api.matDerived().bank, 0)} ${api.bcU()}</b> · ${fmt('vol', R.prod.shiftT / api.matDerived().loose, 0)} ${api.lcU()}</small></div>
      ${targetCard()}
      <div class="v-stat"><span class="lbl">Per year</span><b>${fmt('mass', R.prod.yearT / 1e6, 2)} M ${unit('mass')}</b><small>${st.ops.daysPerYear} days · ${st.ops.shiftPattern === 'daynight' ? 'day + night shift' : 'day shift only'}</small></div>
      <div class="v-stat"><span class="lbl">Slowest link</span><b>${/^loaders/.test(R.prod.bottleneck) ? 'Excavator' : 'Trucks'}</b><small>${/^loaders/.test(R.prod.bottleneck) ? 'trucks queue at the excavator' : 'the excavator waits for trucks'}</small></div>
      <div class="v-stat"><span class="lbl">Fuel</span><b>${fmt('fuelpm', R.fuel.lPerT, 2)} ${unit('fuelpm')}</b><small>${fmt('co2pm', R.fuel.co2KgPerT, 2)} ${unit('co2pm')} CO₂</small></div>
    </div>
    <div class="v-card"><h3>Where each truck's time goes</h3>${types}</div>
    <div class="v-card"><h3>Where the shift time goes</h3>${api.waterfallHTML(api.waterfall())}</div>
    ${w.length ? `<div class="warn-box"><b>Worth checking</b><ul>${w.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}`;
}

// ------------------------------------------------------------------ dialog ("popover")
const pct = v => Math.round(v * 100);
function modelCard(m, selected, kind, color) {
  const isT = /truck/.test(kind);
  const icon = isT
    // one frame per class, machines drawn to true scale inside it, so the cards show which machine is bigger
    ? `<svg viewBox="-70 -74 138 80" class="mc-ico"><g transform="scale(${truckScale(m).toFixed(3)})">${truckSVG(m)}</g></svg>`
    : m.cls === 'shovel'
      ? `<svg viewBox="-76 -188 250 194" class="mc-ico"><g transform="scale(${loaderScale(m).toFixed(3)})">${loaderSVG(m)}</g></svg>`
      : m.operatingWeightKg && m.operatingWeightKg[0] > 3e5 ? `<svg viewBox="-76 -188 250 194" class="mc-ico"><g transform="scale(${loaderScale(m).toFixed(3)})">${loaderSVG(m)}</g></svg>`
      : `<svg viewBox="-44 -112 156 118" class="mc-ico"><g transform="scale(${loaderScale(m).toFixed(3)})">${loaderSVG(m)}</g></svg>`;
  const facts = isT
    ? `${fmtU('kg', m.ratedPayloadKg, 0)} payload · ${fmtU('vol', m.heapedM3, 1)} body`
    : `${m.electric ? 'electric' : fmtU('power', m.netPowerKw, 0)} · ${isRope(m) ? 'dipper' : 'buckets'} ${fmt('vol', Math.min(...m.buckets.map(b => b.m3)), 1)}–${fmt('vol', Math.max(...m.buckets.map(b => b.m3)), 1)} ${unit('vol')}`;
  return `<button class="mcard ${selected ? 'sel' : ''}" data-pick="${kind}:${m.id}" data-brand="${esc(m.brand)}" data-cls="${m.cls}" data-q="${esc(`${m.name} ${m.brand} ${m.type}`.toLowerCase())}">${icon}<b>${esc(m.name)}</b><small>${esc(m.type)}</small><small>${facts}</small>${Object.keys(m.estimate || {}).length ? '<span class="badge est">some data estimated</span>' : ''}</button>`;
}
// Model picker for long lists: search + type + brand filters, cards grouped by type
function modelPicker(list, classes, selId, kind, color) {
  const brands = [...new Set(list.map(x => x.brand))].sort();
  const groups = classes.map(c => {
    const items = list.filter(x => x.cls === c.id); if (!items.length) return '';
    return `<div class="mp-group" data-cls="${c.id}"><h5>${esc(c.name)}</h5><div class="mcards">${items.map(x => modelCard(x, x.id === selId, kind, color)).join('')}</div></div>`;
  }).join('');
  return `<div class="mpicker"><div class="mp-bar"><input type="search" class="mp-q" placeholder="Search model…" aria-label="Search models">
    <span class="mp-chips" data-f="cls"><button class="sel" data-v="">All types</button>${classes.filter(c => list.some(x => x.cls === c.id)).map(c => `<button data-v="${c.id}">${esc(c.name.replace(/ \(.*\)$/, ''))}</button>`).join('')}</span>
    <span class="mp-chips" data-f="brand"><button class="sel" data-v="">All brands</button>${brands.map(b => `<button data-v="${esc(b)}">${esc(b)}</button>`).join('')}</span></div>${groups}</div>`;
}
function filterPicker(root) {
  const q = (root.querySelector('.mp-q').value || '').trim().toLowerCase();
  const f = {}; root.querySelectorAll('.mp-chips').forEach(g => { f[g.dataset.f] = g.querySelector('.sel')?.dataset.v || ''; });
  root.querySelectorAll('.mcard').forEach(c => { c.hidden = !!((q && !c.dataset.q.includes(q)) || (f.cls && c.dataset.cls !== f.cls) || (f.brand && c.dataset.brand !== f.brand)); });
  root.querySelectorAll('.mp-group').forEach(g => { g.hidden = ![...g.querySelectorAll('.mcard')].some(c => !c.hidden); });
}
function stepper(path, val, lab) {
  return `<div class="stepper"><span>${lab}</span><button data-step="${path}" data-d="-1" aria-label="Fewer">−</button><output>${val}</output><button data-step="${path}" data-d="1" aria-label="More">+</button></div>`;
}
function slider(path, value, def, min, max, lab, help) {
  const v = value === '' || value == null ? def : value;
  return `<div class="slide"><label>${lab}<span class="sv"><b>${pct(v)} %</b>${value === '' || value == null ? ' <small>(typical)</small>' : ` <button class="link" data-reset="${path}">reset to typical ${pct(def)} %</button>`}</span>
    <input type="range" min="${min}" max="${max}" step="1" value="${pct(v)}" data-slide="${path}"></label><p class="note">${help}</p></div>`;
}

function renderPop() {
  const st = api.state(), d = $('#pop'), body = $('#pop-body'), title = $('#pop-title');
  const [kind, idxS] = popCtx.split(':'); const i = +idxS;
  if (kind === 'loader') {
    const l = st.loaders[i]; if (!l) return closePop();
    const m = byId(LOADERS, l.modelId);
    title.textContent = 'Excavator';
    body.innerHTML = `
      <h4>Model</h4>${modelPicker(LOADERS, LOADER_CLASSES, l.modelId, 'loader')}
      ${stepper(`loaders.${i}.count`, +l.count || 0, 'How many of these excavators')}
      <h4>Where it stands</h4><div class="seg">${setupsFor(byId(LOADERS, l.modelId)).map(x => `<button class="${x.id === (l.setup || 'bench') ? 'sel' : ''}" data-setup="${i}:${x.id}">${esc(x.name)}</button>`).join('')}</div>
      ${(l.setup || 'bench') === 'bench' ? `<label>Bench height <span class="u">(${unit('len')}, blank = stick length, CAT recommendation)</span><input type="number" step="0.5" min="0" data-bind="loaders.${i}.benchHeightM" data-q="len" placeholder="${(() => { const m = byId(LOADERS, l.modelId), b = m.buckets.find(x => x.id === l.bucketId) || m.buckets[0]; return b.stickM ? `${fmt('len', b.stickM, 2)} (stick)` : ''; })()}"></label>` : ''}
      <p class="note" id="pop-live">${setupNote(i)}</p>
      <h4>How trucks are loaded</h4><div class="seg">${LOADING_SIDES.map(x => `<button class="${x.id === (l.loadingSide || 'single') ? 'sel' : ''}" data-side="${i}:${x.id}">${esc(x.name)}</button>`).join('')}</div>
      <p class="note">${esc((LOADING_SIDES.find(x => x.id === (l.loadingSide || 'single')) || LOADING_SIDES[0]).note)}</p>
      <div class="grid g2">
        <label>Bucket<select data-bind="loaders.${i}.bucketId">${m.buckets.map(b => `<option value="${b.id}" ${b.id === l.bucketId ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}</select></label>
        <label>Digging conditions<select data-bind="loaders.${i}.jobCond">${JOB_CONDITIONS.map(x => `<option value="${x.id}" ${x.id === l.jobCond ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Machine condition<select data-bind="loaders.${i}.conditionId">${CONDITIONS.map(x => `<option value="${x.id}" ${x.id === l.conditionId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Availability <span class="u">% (blank = from condition)</span><input type="number" step="1" min="0" max="100" data-bind="loaders.${i}.availabilityPct" placeholder="${pct(byId(CONDITIONS, l.conditionId).availability)}"></label>
        <label>Swing angle to truck <span class="u">° (blank = typical for the setup)</span><input type="number" step="5" data-bind="loaders.${i}.swingDeg" placeholder="${(SETUPS.find(x => x.id === (l.setup || 'bench')) || { swingDeg: 90 }).swingDeg}"></label>
      </div>
      <p class="note">Machine condition sets the availability (worse condition → more breakdowns and repair time), plus a power factor and a slower cycle. Type an availability to override it.</p>
      ${slider(`loaders.${i}.fillOverride`, l.fillOverride === '' ? '' : +l.fillOverride, st.material.fill, 50, 120, 'Bucket fill factor', `How full each bucket really is compared with its rated (heaped) size. Typical for ${esc(byId(MATERIALS, st.materialId)?.name || 'this material')}: ${pct(st.material.fill)} %. Sticky or blocky material fills less; loose, moist soil can fill over 100 %.`)}
      <label>Cycle time override <span class="u">s per bucket</span><input type="number" step="0.5" data-bind="loaders.${i}.cycleOverrideS" placeholder="auto"></label>
      <div class="pop-actions"><button class="btn ghost danger" data-remove="loaders.${i}">Remove this excavator</button></div>`;
  } else if (kind === 'truck' || kind === 'one') {
    const t = st.trucks[i]; if (!t) return closePop();
    const m = byId(TRUCKS, t.modelId);
    const one = kind === 'one';
    title.textContent = one ? `Truck: ${m.name}` : `Trucks: ${m.name}`;
    body.innerHTML = `
      <h4>${one ? 'Change this truck to' : 'Model for all of these trucks'}</h4>${modelPicker(TRUCKS, TRUCK_CLASSES, t.modelId, one ? 'one-truck' : 'truck', truckColor(i))}
      ${one ? `<h4>Settings for every ${esc(m.name)} in the line</h4>` : ''}
      ${stepper(`trucks.${i}.count`, +t.count || 0, `Number of ${esc(m.name)} in the line`)}
      ${slider(`trucks.${i}.bodyFillPct`, t.bodyFillPct === '' || t.bodyFillPct == null ? '' : +t.bodyFillPct / 100, 1, 50, 110, 'Body fill factor', `How much of the truck body's rated heaped volume (${fmtU('vol', m.heapedM3, 1)}, SAE 2:1) you actually use. 100 % = fully heaped. Lower it for sticky or blocky material, carry-back, or if operators keep loads low to avoid spillage.`, true)}
      <div class="grid g2">
        <label>Rated payload <span class="u">(${unit('kg')})</span><input type="number" step="100" data-bind="trucks.${i}.payloadKg" data-q="kg" placeholder="${fmt('kg', m.ratedPayloadKg, 0).replace(/,/g, '')}"></label>
        <label>Machine condition<select data-bind="trucks.${i}.conditionId">${CONDITIONS.map(x => `<option value="${x.id}" ${x.id === t.conditionId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Availability <span class="u">% (blank = from condition)</span><input type="number" step="1" min="0" max="100" data-bind="trucks.${i}.availabilityPct" placeholder="${pct(byId(CONDITIONS, t.conditionId).availability)}"></label>
        <label>Time to position at the excavator <span class="u">min</span><input type="number" step="0.05" data-bind="trucks.${i}.spotMin" placeholder="${m.defaults.spotMin}"></label>
        <label>Time to turn and dump <span class="u">min</span><input type="number" step="0.05" data-bind="trucks.${i}.dumpMin" placeholder="${m.defaults.dumpMin}"></label>
      </div>
      <div class="pop-actions">${one ? `<button class="btn ghost danger" data-dec="${i}">Take this truck out of the line</button>` : `<button class="btn ghost danger" data-remove="trucks.${i}">Remove all ${esc(m.name)}</button>`}</div>`;
  } else if (kind === 'add-truck' || kind === 'add-loader') {
    const isT = kind === 'add-truck';
    title.textContent = isT ? 'Add trucks' : 'Add an excavator';
    body.innerHTML = `<p class="note">Pick a model. You can change the number and details next.</p>${modelPicker(isT ? TRUCKS : LOADERS, isT ? TRUCK_CLASSES : LOADER_CLASSES, '', isT ? 'new-truck' : 'new-loader', truckColor(st.trucks.length))}`;
  } else if (kind === 'material') {
    title.textContent = 'Material being moved';
    const mat = byId(MATERIALS, st.materialId), md = api.matDerived();
    body.innerHTML = `
      <div class="seg">${MATERIALS.map(x => `<button class="${x.id === st.materialId ? 'sel' : ''}" data-mat="${x.id}">${esc(x.name)}</button>`).join('')}</div>
      <div class="grid g2">
        <label>${md.isBlast ? (byId(MATERIALS, st.materialId)?.rehandle ? 'Density of the stockpile (already blasted and dumped once)' : 'Density of the blasted muck pile') : 'In-situ density at the dig face'} <span class="u">(${unit('dens')})</span><input type="number" step="0.01" data-bind="material.digTm3" data-q="dens"></label>
        <label>Swell from dig face to truck <span class="u">%</span><input type="number" step="1" data-bind="material.swellPct"></label>
        ${md.isBlast ? `<label>Solid rock density before blast <span class="u">(${unit('dens')}, for BCM only)</span><input type="number" step="0.01" data-bind="material.bankTm3" data-q="dens"></label>` : ''}
      </div>
      <h4>How much to move</h4>
      <div class="grid g2">
        <label>Target volume <span class="u">(${unit('vol')})</span><input type="number" step="1000" min="0" data-bind="target.volume" data-q="vol" placeholder="e.g. 500000"></label>
        <label>Measured as<select data-bind="target.basis">${[['auto', `Auto (${md.isBlast ? 'LCM for this material' : 'BCM for this material'})`], ['bcm', 'Bank volume dug (BCM)'], ['lcm', 'Loose volume, as at the dump (LCM)']].map(([v, t]) => `<option value="${v}" ${v === ((st.target || {}).basis || 'auto') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <p class="note" id="pop-live">${matNote()}<br>${api.targetText()}</p>
      ${slider('material.fill', st.material.fill, mat ? mat.fill : 0.9, 50, 120, 'Bucket fill factor (all excavators)', 'How full a bucket gets in this material. An excavator can override this in its own settings.')}
      <div class="grid g2"><label class="check"><input type="checkbox" data-bind="material.frostOn"> Frost effect (frozen dig face in winter)</label>
      <label>Moisture content <span class="u">% of dry weight</span><input type="number" step="0.1" min="0" data-bind="material.moisturePct" placeholder="0 = dry"></label></div>
      <p class="note" id="pop-frost">${api.frostText()}</p>
      <p class="note">${mat ? esc(mat.src) : ''}</p>`;
  } else if (kind === 'road') {
    title.textContent = 'Site & haul road';
    const c = api.cond();
    body.innerHTML = `
      <p class="note">Weather, air temperature and road surface come from the month-by-month site weather (slider and <b>Monthly climate</b> in the top bar). To look at one particular day, tick <b>Check one weather day</b> there.</p>
      <div class="grid g2">
        <label>Site latitude <span class="u">°N</span><input type="number" step="0.1" data-bind="site.latitude"></label>
        <label>Site longitude <span class="u">°E</span><input type="number" step="0.1" data-bind="site.longitude"></label>
      </div>
      <h4>Road</h4>
      <div class="grid g2">
        <label><span>Road type ${api.infoHTML('road')}</span><select data-bind="site.roadId">${ROADS.map(x => `<option value="${x.id}" ${x.id === st.site.roadId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label><span>Grader maintenance ${api.infoHTML('grading')}</span><select data-bind="site.gradingId">${GRADING.map(x => `<option value="${x.id}" ${x.id === st.site.gradingId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Grader model<select data-bind="site.graderModelId">${GRADERS.map(x => `<option value="${x.id}" ${x.id === st.site.graderModelId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Number of graders<input type="number" min="0" step="1" data-bind="site.graderCount" placeholder="recommended"></label>
        <label>Grader availability <span class="u">%</span><input type="number" min="5" max="100" step="1" data-bind="site.graderAvailPct"></label>
        <p class="note span2" id="pop-grader">${api.graderText()}</p>
        <label class="check"><input type="checkbox" data-bind="site.crushedRock"> Crushed rock spread on ramps and corners (scraper)</label>
        <label class="check"><input type="checkbox" data-bind="site.waterTruck"> Water truck for dust control ${api.infoHTML('water')}</label>
        <label>Speed limit <span class="u">(${unit('speed')})</span><input type="number" step="1" data-bind="site.speedLimitKmh" data-q="speed"></label>
        <label>Downhill speed limit <span class="u">(${unit('speed')})</span><input type="number" step="1" data-bind="site.downhillLimitKmh" data-q="speed"></label>
        <label>Apply it on descents steeper than <span class="u">% (e.g. −9)</span><input type="number" step="0.5" data-bind="site.downhillGradePct"></label>
      </div>
      <p class="note" id="pop-live">${roadNote()}</p>
      <h4>Road shape (distance and elevation)</h4>
      <p class="note">Now using: ${esc(st.profile.name || 'no profile')}. Engine altitude deration uses the elevation along this profile, so there is no separate altitude input.</p>
      <div class="profile-src"><button class="btn" data-ped="1">Draw / edit profile</button><label class="btn ghost file">Upload CSV<input type="file" id="v-profile-file" accept=".csv,.txt"></label><button class="btn ghost" data-sample="1">Use sample road</button></div>`;
  } else if (kind === 'shift') {
    title.textContent = 'Work hours';
    const c = api.cond();
    body.innerHTML = `<div class="grid g2">
      <label>Shift pattern<select data-bind="ops.shiftPattern"><option value="day">Day shift only</option><option value="daynight">Day + night shift</option></select></label>
      <label>Day shift starts<input type="time" data-bind="ops.shiftStart"></label>
      <label>Day shift ends<input type="time" data-bind="ops.shiftEnd"></label>
      <label class="night-only">Night shift starts<input type="time" data-bind="ops.nightStart"></label>
      <label class="night-only">Night shift ends<input type="time" data-bind="ops.nightEnd"></label>
      <label>Working days per year<input type="number" step="1" data-bind="ops.daysPerYear"></label>
      <label>Meetings, planning, shift change <span class="u">min/shift</span><input type="number" step="5" data-bind="ops.nonProdMin"></label>
      <label>Job efficiency <span class="u">productive min per hour</span><input type="number" step="1" max="60" data-bind="ops.jobEffMin"></label>
    </div>
    <h4>Standby (min per shift)</h4>
    <div class="grid g2">
      <label>Face clean-up / dozer support<input type="number" step="5" data-bind="ops.standby.faceMin"></label>
      <label>Blast clearance (any material)<input type="number" step="5" data-bind="ops.standby.blastMin"></label>
      <label>Excavator relocation<input type="number" step="5" data-bind="ops.standby.relocMin"></label>
      <label>Truck fuelling / service <span class="u">each truck</span><input type="number" step="5" data-bind="ops.standby.fuelMin"></label>
    </div>
    <p class="note">Each loss is counted once: meetings come off the clock, breakdowns come from machine condition (availability), standby stops the excavator (fuelling stops only that truck), and job efficiency covers only small delays (55 min/h typical). Weather, dust and darkness are applied last.</p>
    <div id="pop-live">${R && c ? api.waterfallHTML(api.waterfall()) : ''}</div>`;
  }
  api.renderBound();
  if (!d.open) { d.showModal(); }
}
function setupNote(i) {
  const st = api.state(), l = st.loaders[i]; if (!l) return '';
  const m = byId(LOADERS, l.modelId), b = m.buckets.find(x => x.id === l.bucketId) || m.buckets[0];
  const L = { ...l, digDepthM: b.digDepthM, setup: l.setup || 'bench', benchHeightM: l.benchHeightM === '' || l.benchHeightM == null ? b.stickM : +l.benchHeightM };
  const f = api.setupFactor(L); if (!f.setup) return '';
  if (f.setup.id === 'face') { const cyc0 = R && R.trucks[0] ? R.trucks[0].pairs[R.loaders.findIndex(x => x.modelId === l.modelId)] : null; return `${esc(f.setup.note)} Typical swing ${f.setup.swingDeg}°. Rated payload per pass ${b.maxT ? fmtU('mass', b.maxT, 1) : '—'} (a full load of dense material stops at this).${cyc0 ? ` Cycle now <b>${cyc0.tc.toFixed(1)} s</b>.` : ''}`; }
  const cyc = R && R.trucks[0] ? R.trucks[0].pairs[R.loaders.findIndex(x => x.modelId === l.modelId)] : null;
  return `${esc(f.setup.note)} Cycle-time factor <b>×${f.factor.toFixed(2)}</b> (Komatsu: ${f.setup.id === 'bench' ? `digging depth ${(f.ratio * 100).toFixed(0)} % of the ${fmtU('len', b.digDepthM, 2)} maximum → ${esc(f.row.name)}` : 'digging above the tracks → below 40 %'}, ${esc(f.col.name)}), typical swing ${f.setup.swingDeg}°.${f.setup.id === 'bench' && b.stickM && +L.benchHeightM > b.stickM + 0.05 ? ` <b>This bench is higher than the ${b.stickM} m stick</b> — CAT recommends no higher than the stick length.` : ''}${cyc ? ` Bucket cycle now <b>${cyc.tc.toFixed(1)} s</b>.` : ''}`;
}
function targetCard() {
  const tc = api.targetCalc(); if (!tc.ok) return '';
  if (tc.notReached) return `<div class="v-stat"><span class="lbl">Target ${fmt('vol', tc.V, 0)} ${api.volU(tc.basis)}</span><b>Not reached</b><small>before the end date with the season weather · ${tc.totalLoads.toLocaleString('en-US')} truck loads</small></div>`;
  return `<div class="v-stat"><span class="lbl">Target ${fmt('vol', tc.V, 0)} ${api.volU(tc.basis)}</span><b>${tc.workDays.toFixed(1)} days</b><small>working days${tc.seasonal ? ' with the season weather' : ''} · ${tc.totalLoads.toLocaleString('en-US')} truck loads · finishes ≈ ${tc.finish}</small></div>`;
}
function matNote() {
  const st = api.state(), md = api.matDerived(), dd = unit('dens') === 't/m³' ? 2 : 0;
  return `Density in the truck = ${fmt('dens', st.material.digTm3, dd)} ÷ (1 + ${+st.material.swellPct || 0} %) = <b>${fmt('dens', md.loose, dd)} ${unit('dens')}</b>. Each load stops at whichever comes first: the rated payload (weight) or the usable body volume.${md.isBlast ? ' Blasted rock has already swelled in the blast, so swell into the truck is normally 0 %; the solid density is only used to report BCM.' : ''}`;
}
function roadNote() {
  const c = api.cond(); if (!c) return '';
  return `${R && R.season ? `On the most common day (${esc(R.season.ref.label.toLowerCase())}, ${R.season.ref.month}): ` : ""}${esc(c.water.label)} for the water truck at ${fmt('temp', c.tempC, 0)} ${unit('temp')}. Daylight ${hToClock(c.sun.sunrise)}–${hToClock(c.sun.sunset)}, so ${(c.darkFrac * 100).toFixed(0)} % of shift time is in the dark.${c.dust > 0 ? ` Dry road without water: ${c.dust >= 0.5 ? 'heavy' : 'light'} dust.` : ''}${c.capKmh ? ` Visibility speed cap ${fmtU('speed', c.capKmh, 0)}.` : ''} Rolling resistance ${R ? R.road.rr.toFixed(1) : '–'} %, traction ${R ? R.road.mu.toFixed(2) : '–'}.`;
}
// keep the live line in an open dialog current without re-rendering (which would steal input focus)
function refreshPopLive() {
  const el = document.getElementById('pop-live'); if (!el || !popCtx) return;
  const k = popCtx.split(':')[0];
  const pf = document.getElementById('pop-frost'); if (pf) pf.innerHTML = api.frostText();
  const pg = document.getElementById('pop-grader'); if (pg) pg.innerHTML = api.graderText();
  el.innerHTML = k === 'loader' ? setupNote(+popCtx.split(':')[1]) : k === 'material' ? matNote() + `<br>${api.targetText()}` : k === 'road' ? roadNote() : k === 'shift' ? api.waterfallHTML(api.waterfall()) : el.innerHTML;
}
function openPop(ctx) { popCtx = ctx; renderPop(); }
function closePop() { popCtx = null; const d = $('#pop'); if (d.open) d.close(); }

// ------------------------------------------------------------------ events
function setPathNum(path, v) { api.setPath(path, v); }
function wire() {
  document.addEventListener('click', e => {
    const inVisual = e.target.closest('#tab-visual, #pop, #projbar');
    if (!inVisual) return;
    const dec = e.target.closest('[data-dec]');
    if (dec) { decTruck(+dec.dataset.dec); return; }
    const pop = e.target.closest('[data-pop]');
    if (pop) { openPop(pop.dataset.pop); return; }
    const stp = e.target.closest('[data-step]');
    if (stp) {
      const p = stp.dataset.step; const v = Math.max(0, (+api.getPath(p) || 0) + +stp.dataset.d);
      setPathNum(p, v); afterChange(true); return;
    }
    const chip = e.target.closest('.mp-chips button');
    if (chip) { chip.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b === chip)); filterPicker(chip.closest('.mpicker')); return; }
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      const [kind, id] = pick.dataset.pick.split(':'); const st = api.state();
      const [, i] = popCtx ? popCtx.split(':') : [];
      if (kind === 'truck') { st.trucks[+i].modelId = id; }
      else if (kind === 'one-truck') { const j = moveOne(+i, id); popCtx = j >= 0 ? `one:${j}` : null; }
      else if (kind === 'loader') { st.loaders[+i].modelId = id; api.normaliseRows(); }
      else if (kind === 'new-truck') {
        const ex = st.trucks.findIndex(t => t.modelId === id);
        if (ex >= 0) st.trucks[ex].count = (+st.trucks[ex].count || 0) + 1;
        else st.trucks.push({ ...api.newTruck(), modelId: id, count: 1 });
        closePop(); afterChange(); return;
      } else if (kind === 'new-loader') {
        const m = byId(LOADERS, id);
        st.loaders.push({ ...api.newLoader(), modelId: id, bucketId: m.defaultBucket, count: 1 }); popCtx = `loader:${st.loaders.length - 1}`; api.normaliseRows();
      }
      afterChange(true); return;
    }
    const rm = e.target.closest('[data-remove]');
    if (rm) { const [k, i] = rm.dataset.remove.split('.'); api.state()[k].splice(+i, 1); closePop(); afterChange(); return; }
    const rs = e.target.closest('[data-reset]');
    if (rs) { api.setPath(rs.dataset.reset, ''); afterChange(true); return; }
    const mat = e.target.closest('[data-mat]');
    if (mat) { api.setMaterial(mat.dataset.mat); afterChange(true); return; }
    const su = e.target.closest('[data-setup]');
    if (su) { const [i, id] = su.dataset.setup.split(':'); const l = api.state().loaders[+i]; l.setup = id; afterChange(true); return; }
    const sd = e.target.closest('[data-side]');
    if (sd) { const [i, id] = sd.dataset.side.split(':'); api.state().loaders[+i].loadingSide = id; afterChange(true); return; }
    const wx = e.target.closest('[data-sky]');
    if (wx) { const st = api.state(), sk = byId(SKY, wx.dataset.sky); st.site.skyId = sk.id; if (sk.surface) st.site.surfaceId = sk.surface; afterChange(true); return; }
    if (e.target.closest('[data-ped]')) { closePop(); api.editProfile(); return; }
    if (e.target.closest('[data-sample]')) { api.loadSample().then(() => afterChange(true)); return; }
    const ap = e.target.closest('[data-apply]');
    if (ap) {
      const st = api.state(); const diff = +ap.dataset.apply;
      const idx = activeTrucks(); const k = diff > 0 ? idx[0] : idx.reduce((a, b) => ((+st.trucks[b].count) > (+st.trucks[a].count) ? b : a), idx[0]);
      st.trucks[k].count = Math.max(1, (+st.trucks[k].count || 0) + diff); afterChange(); return;
    }
    if (e.target.closest('#v-detail')) { document.querySelector('.tab[data-tab="calc"]').click(); return; }
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#scene [data-pop], #road-strip [data-pop]')) { e.preventDefault(); openPop(e.target.dataset.pop); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#scene [data-dec]')) { e.preventDefault(); decTruck(+e.target.dataset.dec); }
  });
  document.addEventListener('input', e => {
    if (e.target.classList && e.target.classList.contains('mp-q')) { filterPicker(e.target.closest('.mpicker')); return; }
    const s = e.target.dataset && e.target.dataset.slide; if (!s) return;
    const v = +e.target.value;
    api.setPath(s, s.endsWith('bodyFillPct') ? v : v / 100);
    const lab = e.target.closest('.slide').querySelector('.sv b'); if (lab) lab.textContent = `${v} %`;
    api.schedule();
  });
  document.addEventListener('change', e => {
    const b = e.target.dataset && e.target.dataset.bind;
    if (b && popCtx && e.target.closest('#pop') && (e.target.tagName === 'SELECT' || e.target.type === 'checkbox' || e.target.type === 'date')) { setTimeout(() => { if (popCtx) renderPop(); }, 160); }
    if (e.target.id === 'v-profile-file') {
      const f = e.target.files[0]; if (!f) return;
      api.loadProfileFile(f).then(() => afterChange(true)).catch(err => { const n = $('#pop-body .note'); if (n) n.textContent = `⚠ ${err.message}`; });
    }
  });
  $('#pop-close').onclick = closePop;
  $('#pop').addEventListener('click', e => { if (e.target.id === 'pop') closePop(); });
  $('#pop').addEventListener('close', () => { popCtx = null; });
}
function decTruck(i) {
  const st = api.state(); const t = st.trucks[i]; if (!t) return;
  t.count = Math.max(0, (+t.count || 0) - 1);
  if (t.count === 0) st.trucks.splice(i, 1);
  closePop(); afterChange();
}
// move one truck of type i to model id; returns the index of the type it ended up in
function moveOne(i, id) {
  const st = api.state(); const t = st.trucks[i]; if (!t || t.modelId === id) return i;
  t.count = Math.max(0, (+t.count || 0) - 1);
  let j = st.trucks.findIndex((x, k) => k !== i && x.modelId === id);
  if (j >= 0) st.trucks[j].count = (+st.trucks[j].count || 0) + 1;
  else { st.trucks.splice(i, 0, { ...api.newTruck(), modelId: id, count: 1 }); j = i; }
  const ti = st.trucks.indexOf(t);
  if (t.count === 0) { st.trucks.splice(ti, 1); if (j > ti) j--; }
  return j;
}
function afterChange(rerenderPop) {
  api.renderRows();
  if (rerenderPop && popCtx) renderPop();
  api.schedule();
}
