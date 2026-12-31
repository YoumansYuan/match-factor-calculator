// Method & Sources page: content (with typeset formulas and numbered in-line citations) and its search.
// Formulas are written in a small TeX subset (js/mathml.js) and rendered as native MathML.
// Every number quoted here must match the engine; tables marked "live" are generated from js/data/equipment.js.
import { mb, m, texText } from './mathml.js?v=202612312104';
import { ROADS, SURFACES, SKY, GRADING, MATERIALS, CONDITIONS, SWING_PROD, JOB_SWING_REF, KOM_CYCLE_FACTOR, GRADERS, CRUSHED_ROCK, looseOf } from './data/equipment.js?v=202612312104';
import { FROST } from './season.js?v=202612312104';

const T = String.raw;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------------------------------------------------------- references (numbered in order of first citation)
export const REFS = {
  BURT07: 'Burt, C. N. & Caccetta, L. (2007). Match factor for heterogeneous truck and loader fleets. International Journal of Mining, Reclamation and Environment, 21(4).',
  BURT08: 'Burt, C. N. & Caccetta, L. (2008). Corrigendum: Match factor for heterogeneous truck and loader fleets. International Journal of Mining, Reclamation and Environment, 22(1). Corrects the formula of §4 of the 2007 paper (eq. 16); worked example MF = 0.928.',
  MORGAN: 'Morgan, W. C. & Peterson, L. L. (1968). Determining shovel–truck productivity. Mining Engineering, 20(12).',
  MIME3: 'Mitri, H. & Sasmito, A. (2025). MIME 333 Materials Handling, Chapter 3: Loading and Haulage Equipment. McGill University (course notes; Table 3.4 rolling resistance, Table 3.5 traction, §3.7.6 altitude, §3.7.9 retarders, Example 1).',
  MIME2: 'Mitri, H. & Sasmito, A. (2025). MIME 333 Materials Handling, Chapter 2: Earthmoving Fundamentals (swell, bank and loose volume, weather effects). McGill University.',
  MIMEFS: 'MIME 333 Materials Handling — Formula sheet, final exam (Winter 2025): travel time with acceleration, match factor, fuel consumption CF = Pβρ/γ, CO₂ factor. McGill University.',
  MIMEA1: 'MIME 333 Assignment 1 and solution workbook (Winter 2025); Tutorial 1. McGill University.',
  CAT47: 'Caterpillar Inc. (2017). Caterpillar Performance Handbook, Edition 47. Peoria, IL.',
  KOM32: 'Komatsu Ltd. Specifications & Application Handbook, Edition 32. Tokyo.',
  SME: 'Darling, P. (ed.) (2011). SME Mining Engineering Handbook, 3rd edition. Englewood, CO: Society for Mining, Metallurgy, and Exploration.',
  SME103: 'Humphrey, J. D. & Wagner, J. D. (2011). Mechanical extraction, loading, and hauling. In SME Mining Engineering Handbook, 3rd ed., ch. 10.3 (Table 10.3-2 swing vs production after P&H 2006; one- vs two-sided loading; payload policy).',
  SME104: 'Berkhimer, E. N. (2011). Selection and sizing of excavating, loading, and hauling equipment. In SME Mining Engineering Handbook, 3rd ed., ch. 10.4 (Table 10.4-1 after Atkinson 1992; passes; truck-exchange factor; efficiency; availability).',
  SME106: 'Thompson, R. J. (2011). Mine haul road design, construction, and maintenance management. In SME Mining Engineering Handbook, 3rd ed., ch. 10.6 (rolling resistance, speed sensitivity, road width, grader productivity; Long 1968 grader ratio).',
  SME66: 'SME Mining Engineering Handbook, 3rd ed. (2011), ch. 6.6 Comparison of surface mining methods — binomial availability of shovel–truck fleets (Table 6.6-2).',
  SME49: 'SME Mining Engineering Handbook, 3rd ed. (2011), ch. 4.9 Cost estimating for surface mines — Examples 3 and 4 (loader–truck cycle).',
  TANNANT: 'Tannant, D. D. & Regensburg, B. (2001). Guidelines for Mine Haul Road Design. School of Mining and Petroleum Engineering, University of Alberta.',
  ECCC: 'Environment and Climate Change Canada. Historical climate data: Fording River Cominco (Climate ID 1152899, 1,585 m), daily data 1970–2007 and 1981–2010 normals. climate.weather.gc.ca.',
  NOAA: 'NOAA Global Monitoring Laboratory. Solar calculation details (sunrise/sunset approximation, equation of time, solar declination).',
  PAVINT: 'Pavement Interactive. Frost action — modified Berggren formula and frost-depth calculation (thermal conductivity, latent heat, n-factors, λ coefficient). pavementinteractive.org.',
  KERSTEN: 'Kersten, M. S. (1949). Thermal Properties of Soils. University of Minnesota Engineering Experiment Station, Bulletin 28.',
  FOLLUM: 'Follum, M. L. et al. (2018). A modified Berggren frost-depth model. Hydrology and Earth System Sciences, 22, 2669–2688.',
  SHARRATT: 'Sharratt, B. S. & McCool, D. K. (2005). Frost depth. In Micrometeorology in Agricultural Systems, Agronomy Monograph 47. ASA–CSSA–SSSA.',
  CRREL: 'US Army Cold Regions Research and Engineering Laboratory (1976). CRREL Report 76-36 — strength of frozen soil from ice cementation.',
  FM5434: 'US Army (2000). FM 5-434 Earthmoving Operations, Table 2-4 material correction factors (frozen ground 0.7–0.8).',
  CATBENCH: 'Caterpillar (2021). Tips for truck loading from a bench (cat.com); Bennink, C. (2006). Optimize earthmover operations. ForConstructionPros.',
  TEREX: 'Tegtmeier, Terex O&K. Reaching maximum potential — bench height, slew angle and truck spotting for hydraulic shovels. Agg-Net.',
  LITVIN: 'Litvin, O. & Litvin, Y. (2020). Evaluation of effect of the excavator cycle duration on its productivity. E3S Web of Conferences 174, 01010.',
  MOLAEI: 'Molaei, F., Geimer, M. & Kolu, A. (2023). Evaluation of deterministic models for the excavator\'s theoretical productivity estimation. EC3 2023.',
  OEMT: 'Truck specifications: Cat 745 (cat.com) and 797F (AEHQ5884-09); John Deere 460 P-Tier (MT460PAU); Volvo A40 (20064352_D, A40J 20064387_B) and A60H (20062762_A) product guides; Komatsu 830E-5 (AESS924-01), 930E-5 (AESS921-01), 980E-5 (AESS932-01) brochures.',
  LIEB: 'Liebherr: R 9600 Generation 8 brochure; R 9800 brochures (backhoe, face shovel); job reports R 9600 Curragh North (2021, average cycle 29.9 s with a 40 m³ bucket) and R 9800 Kalimantan and New South Wales. liebherr.com.',
  OEML: 'Loader specifications: Cat 395 (AEXQ2935-04 and 2020 technical specifications), 390F L (CAT47, specalog AEHQ7250-03) and 385C L specalog; John Deere 470 P-Tier (ME470PAU) and 870 P-Tier (ME870PAJ); Hitachi ZX470LC-6 (brochure 17-08), ZX490LC-7H (KS-EN591-NA-US) and ZX690LC-7H (KS-EN656NA-US-R); Komatsu P&H 4800XPC (EN-4800XPCSP01), 4100XPC AC (EN-4100XPCAC01) and 4100XPC AC-90 (EN-4100XPCAC9001) sheets.',
  SITE: 'Site data supplied by the user: till moisture content (six samples, 4.9–14.9 %, mean 9.4 %), till in-situ density and swell planning values, haul-road elevation profiles.',
};
const refOrder = [];
// in-line citation: [n] or [n, p.10-49]
export function c(key, loc = '') {
  if (!REFS[key]) throw new Error(`unknown reference ${key}`);
  if (!refOrder.includes(key)) refOrder.push(key);
  return `<a class="cite" href="#ref-${key}" data-ref="${key}"${loc ? ` data-loc="${esc(loc)}"` : ''}>[<span class="cite-n"></span>${loc ? `, ${esc(loc)}` : ''}]</a>`;
}

// ---------------------------------------------------------------- building blocks
let eqNo = 0;
// display equation with number, optional title, and a "where" table: [symbol (TeX), meaning, unit / value]
function E(tex, opt = {}) {
  eqNo++;
  const where = opt.where ? `<table class="m-where"><tbody>${opt.where.map(([s, d, u]) => `<tr><td class="m-sym">${m(s)}</td><td>${d}</td><td class="m-unit">${u || ''}</td></tr>`).join('')}</tbody></table>` : '';
  const clean = x => x.replace(/<a class="cite"[^>]*>.*?<\/a>/g, '').replace(/<[^>]+>/g, ' ').replace(/\{\{eq:[^}]+\}\}/g, '').replace(/\s+/g, ' ').trim();
  const desc = clean([(opt.where || []).map(w => `${w[1]}${w[2] && w[2] !== '—' ? ` (${w[2]})` : ''}`).join('; '), opt.note || ''].filter(Boolean).join('. '));
  const text = clean(`${opt.title || ''} ${texText(tex)} ${(opt.where || []).map(w => texText(w[0])).join(' ')} ${desc}`);
  return `<figure class="m-eq${opt.key ? ' key' : ''}" id="eq-${eqNo}" data-kind="formula" data-title="${esc(opt.title || `Equation ${eqNo}`)}" data-text="${esc(text)}" data-desc="${esc(desc)}">
    ${opt.title ? `<figcaption>${opt.title}${opt.cite || ''}</figcaption>` : ''}
    <div class="m-eq-row"><div class="m-eq-math">${mb(tex)}</div><span class="m-eq-no">(${eqNo})</span></div>${where}${opt.note ? `<p class="m-eq-note">${opt.note}</p>` : ''}</figure>`;
}
const S = (id, title, html, kw = '') => `<section class="m-sec" id="m-${id}" data-kw="${esc(kw)}"><h3>${title}</h3>${html}</section>`;
const P = (id, title, intro = '') => `<h2 class="m-part" id="m-${id}">${title}</h2>${intro ? `<p class="m-part-intro">${intro}</p>` : ''}`;
const note = (html, kind = 'info') => `<div class="m-callout m-co-${kind}">${html}</div>`;
const tbl = (head, rows, cls = '') => `<div class="m-tbl-wrap"><table class="tbl m-tbl ${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const pct = x => `${+(x * 100).toFixed(1)} %`;

// ---------------------------------------------------------------- content
function body() {
  eqNo = 0; refOrder.length = 0;
  return [
// ============================================================ OVERVIEW
P('overview', 'Overview', 'What the calculator answers, how the calculation is chained together, and the one formula everything feeds into.'),
S('how', 'How the calculator works', `
<p class="lead">The calculator sizes a truck and loader fleet for a surface mine and estimates its production and finish date. It follows the equipment-selection procedure of McGill MIME 333 ${c('MIME3')}, the estimating methods of the Caterpillar ${c('CAT47')} and Komatsu ${c('KOM32')} handbooks and the SME Mining Engineering Handbook ${c('SME')}, and uses the corrected heterogeneous match factor of Burt &amp; Caccetta ${c('BURT07')}${c('BURT08')} so that mixed fleets are handled exactly.</p>
<ol class="m-steps">
<li><b>Material and loading</b><span>Densities and swell give the load per bucket; payload and body volume give the passes; the handbook cycle, swing, bench and machine condition give the loading time.</span></li>
<li><b>Hauling</b><span>The haul road is cut into short steps; each step's grade, rolling resistance and the truck's rimpull and retarder curves give the speed, with acceleration and braking.</span></li>
<li><b>Match factor</b><span>Truck cycle and loader busy time are combined with Burt &amp; Caccetta's equation for any mix of truck and loader models.</span></li>
<li><b>Shift time</b><span>Each loss is taken off once: meetings, breakdowns, standby, small delays, then weather, dust, darkness and road surface.</span></li>
<li><b>Season</b><span>Each month is split into weather day types from 38 years of station records; frost, spring break-up and road maintenance are added month by month to give the finish date and its range.</span></li>
</ol>
${note(`<b>Planning accuracy.</b> The result is a deterministic, average estimate for budgeting and fleet selection. Replace the planning defaults with site time studies and dispatch data before committing a fleet (see <a href="#m-limits">Assumptions and limitations</a>).`)}
`, 'overview workflow steps procedure'),
S('mf-formula', 'Match factor — the full formula', `
<p>The match factor compares how fast trucks arrive at the loaders with how fast the loaders can serve them. For a fleet with several truck types <i>i</i> and loader types <i>j</i> the corrected form is ${c('BURT08', 'eq. 16')}:</p>
${E(T`MF = \frac{\sum_{i} n_i}{\left( \sum_{j} \frac{m_j}{\sum_{i} n_i \, t_{ij}} \right) \cdot \sum_{i} n_i \, CT_i}`, { key: true, title: 'Heterogeneous match factor', where: [
  [T`n_i`, 'number of trucks of type <i>i</i>', '—'],
  [T`m_j`, 'number of loaders of type <i>j</i>', '—'],
  [T`t_{ij}`, 'time loader type <i>j</i> is busy with one truck of type <i>i</i>: passes × loader cycle + spot (single-side) or + ½ spot (double-side), eq. {{eq:Loader busy time per truck}}', 's'],
  [T`CT_i`, 'cycle time of truck type <i>i</i>: spot + load + loaded haul + dump + empty return, eq. {{eq:Truck cycle time}}', 's'],
  [T`\sum_{i} n_i \, CT_i`, 'total cycle time of all trucks', 's'],
  [T`\frac{m_j}{\sum_{i} n_i t_{ij}}`, 'service rate of loader type <i>j</i>: its units divided by the time to load every truck once', '1/s'],
] })}
<p>With one truck type and one loader type it reduces to the textbook form ${c('MIME3')}${c('MIMEFS')}:</p>
${E(T`MF = \frac{n \cdot t_l}{m \cdot CT}`, { title: 'Homogeneous match factor', where: [[T`n, m`, 'trucks, loaders', '—'], [T`t_l`, 'loader time per truck', 's'], [T`CT`, 'truck cycle time', 's']] })}
<div class="m-gauge"><div><b>MF &lt; 1</b><span>Under-trucked: loaders wait. Loader efficiency ≈ MF.</span></div><div class="mid"><b>MF = 1</b><span>Balanced fleet.</span></div><div><b>MF &gt; 1</b><span>Over-trucked: trucks queue. Truck efficiency ≈ 1/MF.</span></div></div>
<p>The original 2007 paper printed a different formula in §4; the authors corrected it in 2008 and the tool reproduces the corrected worked example (MF = 0.928) ${c('BURT08')}. Queueing and wait times are not part of the match factor ${c('MORGAN')}; the time losses of the shift are applied to production, not to MF (section 10). The headline MF uses the assigned counts; the smaller figure "with availability" next to it multiplies ${m(T`n_i`)} and ${m(T`m_j`)} by each machine's availability (equal truck and excavator availability cancels).</p>
`, 'match factor MF Burt Caccetta corrigendum equation 16 heterogeneous homogeneous balanced under-trucked over-trucked queue'),
S('terms', 'Terms used', `<dl class="m-terms">
<dt id="t-mf">Match factor (MF)</dt><dd>Truck arrival rate ÷ loader service rate. 1 = balanced; below 1 the excavator waits, above 1 the trucks queue.</dd>
<dt>BCM / LCM</dt><dd>Bank cubic metres (in-situ volume dug) / loose cubic metres (volume carried and dumped). LCM = BCM × (1 + swell).</dd>
<dt>Swell</dt><dd>Volume increase from the dig face to the truck. Blasted rock is already swelled in the muck pile ${c('MIME2')}.</dd>
<dt>Fill factor</dt><dd>How full the bucket gets compared with its SAE rating (bucket fill) / how much of the SAE 2:1 heaped body is really used (body fill).</dd>
<dt>RR, GR, TR</dt><dd>Rolling resistance, grade resistance and total resistance, all in % of the truck weight: TR = RR + GR, uphill positive.</dd>
<dt>Effective grade</dt><dd>On a downhill: |grade| − RR, the share of the weight the retarder must hold back.</dd>
<dt>Rimpull</dt><dd>Tractive force at the rim of the driving tyres available at each speed (upper envelope of all gears).</dd>
<dt>Retarder</dt><dd>Continuous braking force the retarder (hydraulic or electric) can hold on a long downhill at each speed.</dd>
<dt>GMW / GVW / EOW</dt><dd>Gross machine (vehicle) weight loaded / empty operating weight.</dd>
<dt>Availability</dt><dd>Share of operating time a machine is mechanically fit to work.</dd>
<dt>Utilization</dt><dd>Share of available time not lost to standby (face clean-up, blasting, relocation, fuelling).</dd>
<dt>Job efficiency</dt><dd>Productive minutes per working hour; small operational delays only.</dd>
<dt>Bunching</dt><dd>Trucks arriving in groups, so the loader idles even when MF ≈ 1; a discount on truck output.</dd>
<dt>P10 / P50 / P90</dt><dd>Percentiles of the station record: 1-in-10 good month, median month, 1-in-10 bad month.</dd>
<dt>Freezing / thawing index</dt><dd>Sum of daily mean temperatures below / above 0 °C over a period (°C·days).</dd></dl>`, 'glossary definitions terms'),

// ============================================================ LOADING
P('loading', 'Loading', 'From the material at the dig face to the loader time per truck.'),
S('material', '1. Material, densities and volumes', `
<p>The material is described at the dig face: its density there and how much it swells on the way into the truck ${c('MIME2')}${c('CAT47', 'p.30-6')}.</p>
${E(T`\rho_l = \frac{\rho_f}{1 + S}`, { title: 'Loose density in the truck', where: [[T`\rho_f`, 'density at the dig face (in-situ for soil, till, overburden and coal; muck-pile density for blasted rock)', 't/m³'], [T`S`, 'swell from the dig face into the truck (blasted rock ≈ 0: already swelled by the blast)', '—']] })}
${E(T`BCM = \frac{W}{\rho_b} \qquad LCM = \frac{W}{\rho_l}`, { title: 'Bank and loose volume of a tonnage', where: [[T`W`, 'tonnes moved', 't'], [T`\rho_b`, 'bank density: in-situ density, or the solid rock density before blasting', 't/m³']] })}
${tbl(['Material', 'Dig-face density', 'Swell', 'Loose density', 'Bank density (BCM)', 'Bucket fill'], MATERIALS.map(x => [esc(x.name), `${x.digTm3.toFixed(2)} t/m³`, `${x.swellPct} %`, `${looseOf(x).toFixed(2)} t/m³`, `${(x.blasted ? x.bankTm3 : x.digTm3).toFixed(2)} t/m³`, x.fill.toFixed(2)]))}
<p class="m-src">Live table from the equipment data. Overburden and soil: CAT bank/loose weights ${c('CAT47', 'p.30-6')}; coal and the cross-checks: SME Table 10.4-1 ${c('SME104')} (wet clay and gravel 1.80 t/m³, swell factor 1.35, fill 0.80; wet earth 2.00 / 1.30 / 0.90; bituminous coal 1.25 / 1.35 / 0.90); till, blasted rock and rehandle densities: site planning values ${c('SITE')}. Replace them with site tests.</p>
`, 'density in-situ bank loose swell BCM LCM blasted rock muck pile till coal overburden material'),
S('passes', '2. Bucket payload and passes', `
${E(T`W_b = \min\left( V_b \, F_b \, \rho_l \, , \; W_{p} \right)`, { title: 'Payload per pass', where: [[T`V_b`, 'bucket (SAE heaped) or dipper (SAE struck) volume', 'm³'], [T`F_b`, 'bucket fill factor of the material (overridable per loader) × frozen-face reduction, eq. {{eq:Effect on digging}}', '—'], [T`W_p`, 'rated payload per pass of a rope-shovel dipper, or bucket capacity × the maximum material density printed for a Liebherr bucket (none for the other excavators)', 't']] })}
${E(T`N_W = \frac{W_t}{W_b} \qquad N_V = \frac{V_t \, F_t}{W_b / \rho_l} \qquad N_{raw} = \min(N_W, N_V)`, { title: 'Passes by weight and by volume', where: [[T`W_t`, 'rated (target) payload of the truck', 't'], [T`V_t`, 'SAE 2:1 heaped body volume', 'm³'], [T`F_t`, 'body fill factor (default 100 %; lower for sticky or blocky material, carry-back, spillage)', '—']] })}
${E(T`N = \lfloor N_{raw} \rfloor + 1 \text{ if } N_{raw} - \lfloor N_{raw} \rfloor \ge \frac{1}{3}, \text{ else } \lfloor N_{raw} \rfloor`, { title: 'Pass rule (default)', cite: c('BURT07'), note: 'Options: this ⅓-bucket rule of thumb, always round up, always round down, or fractional passes.' })}
${E(T`W = \min\left( N \, W_b \, , \; V_t \, F_t \, \rho_l \right)`, { title: 'Load carried', note: 'Material beyond the usable heaped body volume spills, so the carried load is capped by volume.' })}
<p><b>Checks.</b> Pass counts outside <b>4–7 for hydraulic excavators</b> and <b>3–5 for rope shovels</b> are flagged ${c('SME103')}${c('SME104')}; loads more than 10 % over rated are flagged under the Caterpillar 10/10/20 payload policy ${c('CAT47')}${c('SME103')}; a bucket that cannot clear the truck's loading height + 0.5 m (plus the bench height when loading from a bench) is flagged.</p>
`, 'passes bucket payload fill factor body fill heaped struck dipper rule one third rounding overload 10/10/20 loading height'),
S('loader', '3. Loader cycle time', `
${E(T`t_c = t_{c0}(J) \cdot f_{sw} \cdot f_{set} \cdot f_{cond} \cdot f_{fr} \qquad (t_c \ge 8 \text{ s})`, { title: 'Loader cycle', where: [
  [T`t_{c0}(J)`, `handbook cycle of the model for job condition A–E ${c('CAT47')}${c('KOM32')}; rope shovels 30–35 s ${c('SME103')}; Liebherr R 9600 around the 29.9 s average of a mine study, R 9800 one second slower ${c('LIEB')}`, 's'],
  [T`f_{sw}`, 'swing-angle factor, eq. {{eq:Swing-angle factor}}', '—'], [T`f_{set}`, 'dig-face setup factor (bench / floor), table below', '—'],
  [T`f_{cond}`, 'machine-condition cycle multiplier (new 1.00 … worn 1.12), section 14', '—'], [T`f_{fr}`, 'frozen dig face, eq. {{eq:Effect on digging}}', '—']] })}
${E(T`f_{sw} = \frac{P(\theta_J)}{P(\theta)}`, { title: 'Swing-angle factor', cite: c('SME103', 'Table 10.3-2'), where: [[T`P(\theta)`, 'relative production at swing angle θ (P&amp;H): ' + SWING_PROD.map(([a, p]) => `${a}° ${Math.round(p * 100)} %`).join(', '), '—'], [T`\theta_J`, 'swing assumed by the job condition: ' + Object.entries(JOB_SWING_REF).map(([k, v]) => `${k} ${v}°`).join(', '), '°'], [T`\theta`, 'actual swing; blank = setup default (bench 60°, floor 110°, rope and face shovel 90°)', '°']], note: 'Example: condition C (90°) loaded at 60° → × 0.86; at 110° → × 1.09.' })}
<p><b>Bench or floor.</b> Loading from a bench above the truck is the method recommended by Caterpillar, Terex O&amp;K and Komatsu ${c('CATBENCH')}${c('TEREX')}${c('KOM32', 'p.3A-131')}: less lift, short swing, the operator sees into the body. Komatsu notes that loading on the same floor as the truck "requires a larger swing angle, cycle time is longer" ${c('KOM32', 'p.3A-131')}, and Litvin &amp; Litvin found the highest productivity with the truck below the excavator ${c('LITVIN')}. The setup factor uses Komatsu's excavator conversion-factor table ${c('KOM32', 'p.15A-10')}${c('MOLAEI')}, relative to the 1.0 cell that corresponds to CAT condition C:</p>
${tbl(['Digging depth ÷ max digging depth', ...KOM_CYCLE_FACTOR.cols.map(x => esc(x.name))], KOM_CYCLE_FACTOR.rows.map(r => [esc(r.name), ...KOM_CYCLE_FACTOR.f[r.id].map(v => v.toFixed(1))]))}
<ul><li><b>Bench</b>: row from bench height ÷ max digging depth, column "Normal". The default bench height is the stick length of the selected bucket/stick ${c('CAT47', 'p.7-116')}; SME notes backhoes are limited to faces "about equal to the stick length" ${c('SME103')}, so a typed bench above the stick length is flagged.</li>
<li><b>Floor</b>: row "below 40 %" (digging above the tracks), column "Rather difficult" (lifting over the side of a truck at the same level).</li>
<li><b>Rope shovel</b>: digs the face in front and dumps from above; no conversion factor. Electric shovels burn no diesel.</li></ul>
`, 'loader cycle time excavator shovel job condition swing angle bench floor setup Komatsu conversion factor stick length'),
S('loadtime', '4. Loading time and loading side', `
${E(T`t_l = N \, t_c \qquad \text{or} \qquad t_l = (N - 1 + f_1) \, t_c`, { title: 'Truck loading time', cite: c('MIME3') + c('KOM32', 'p.15A-14'), where: [[T`f_1`, 'first-pass fraction for the Komatsu method (default 0.2)', '—']] })}
${E(T`t_{ij} = t_l + s \cdot t_{s,i} \qquad s = 1 \text{ (single-side)}, \; s = 0.5 \text{ (double-side)}`, { title: 'Loader busy time per truck', where: [[T`t_{s,i}`, 'spot / exchange time of truck type <i>i</i>', 's'], [T`s`, 'share of the spot time the loader loses', '—']] })}
<p>With <b>single-side loading</b> the excavator waits while the next truck backs in, so the spot time is part of its busy time — the "shovel loading time" of MIME 333 ${c('MIME3')}. With <b>double-side loading</b> the next truck spots on the other side, but about half of the exchange is still lost (swinging to the other side, the first pass, clean-up). SME allows for this with a truck-exchange factor of 0.80 single-side and 0.90 double-side, and reports +5–10 % production from two-sided loading in practice ${c('SME104')}${c('SME103')}. Shovels cycle in 30–35 s while spotting takes 45–60 s ${c('SME103')}. The truck's own cycle always includes its spot time.</p>
`, 'loading time single side double side spot exchange first pass truck exchange factor'),

// ============================================================ HAULING
P('hauling', 'Hauling', 'Rolling resistance, traction, rimpull and retarder curves turned into haul and return times.'),
S('profile', '5. Haul profile', `
<p>The profile runs from the loading point (first point) to the dump (last point): the loaded haul goes forward and the empty return comes back. It can be drawn in the built-in editor (drag points, click to insert, type values, trace over a screenshot of an elevation chart), uploaded as a CSV of <code>distance, elevation</code>, or as a Minesite / Vulcan / Deswik polyline <code>x, y, z</code> whose along-road distance is computed from the x–y path.</p>
${E(T`G_k = \frac{z(x_k + \Delta) - z(x_k)}{\Delta} \cdot 100\%`, { title: 'Grade of each segment', where: [[T`\Delta`, 'segment length (default 100 m) — the profile is resampled to remove digitising noise', 'm'], [T`z`, 'elevation interpolated along the profile', 'm']], note: 'Level loading and dump areas (default 50 m each) are added at the two ends. Each segment keeps its own mean elevation for altitude derating; the loader uses the loading-point elevation.' })}
`, 'haul profile road elevation grade segment CSV polyline xyz editor resample'),
S('resist', '6. Rolling resistance, traction and grade', `
${E(T`RR = RR_0 + \Delta RR \cdot k + RR_g`, { title: 'Rolling resistance', where: [[T`RR_0`, `road type in normal summer condition ${c('CAT47', 'p.30-2')}${c('MIME3', 'Table 3.4')}`, '%'], [T`\Delta RR`, 'road-surface penalty (wet, mud, snow, ice, break-up); snow and ice set a minimum RR instead', '%'], [T`k`, 'share of the penalty left after grading, eq. {{eq:Share of the surface penalty left}}', '—'], [T`RR_g`, 'ruts and spillage when there is no grading', '%']] })}
${E(T`\mu = \mu_0 - (\mu_0 - \mu_s) \cdot k \cdot g_c`, { title: 'Traction coefficient', where: [[T`\mu_0`, `road type ${c('CAT47', 'p.30-3')}${c('MIME3', 'Table 3.5')}`, '—'], [T`\mu_s`, `surface value (packed snow ≤ 0.25, loose snow ≤ 0.18, ice ≤ 0.12) ${c('CAT47')}${c('TANNANT')}`, '—'], [T`g_c`, `crushed rock on packed snow and ice: ${1 - CRUSHED_ROCK.tractionClear} (else 1)`, '—']] })}
${E(T`TR = RR + GR \qquad R = M \, g \, \frac{TR}{100}`, { title: 'Total resistance', where: [[T`GR`, 'grade in the direction of travel, uphill positive', '%'], [T`M`, 'gross weight of the truck (empty or loaded)', 'kg'], [T`g`, 'gravity, 9.81', 'm/s²']] })}
${tbl(['Road type (live)', 'Rolling resistance', 'Traction'], ROADS.map(r => [esc(r.name), `${r.rr} %`, r.traction.toFixed(2)]))}
${tbl(['Road surface (live)', 'RR added', 'RR minimum', 'Traction ×', 'Traction cap', 'Speed cap', 'Efficiency loss'], SURFACES.map(w => [esc(w.name), `${w.rrAdd} %`, `${w.rrMin} %`, w.tractionMult, w.tractionMax, w.capKmh ? `${w.capKmh} km/h` : '—', w.effLoss ? pct(w.effLoss) : '—']))}
<p class="m-src">Snow and ice values: CAT traction table ${c('CAT47')}; Tannant &amp; Regensburg — packed snow 0.20–0.55, loose snow 0.10–0.25, smooth ice 0.10–0.25, wet ice 0.05–0.10, loose snow RR 4.5 %, packed snow 2.5 % ${c('TANNANT')}. Thompson: every +1 % RR cuts speed by 18–26 % on the flat and 10–13 % on ramps ${c('SME106')}. Speed caps and efficiency losses are planning estimates.</p>
`, 'rolling resistance RR traction coefficient grade resistance total resistance road type surface snow ice mud crushed rock'),
S('travel', '7. Rimpull, retarder and travel speed', `
${E(T`F_{use}(v) = \min\left( F_{rim}(v) \cdot a(z) \cdot f_p \, , \; \mu \, M_d \, g \right)`, { title: 'Usable drive force', cite: c('MIME3'), where: [[T`F_{rim}(v)`, 'OEM rimpull envelope at speed v (section 22)', 'N'], [T`a(z)`, `share of flywheel power available at the segment elevation ${c('CAT47', 'p.30-12')}${c('MIME3', '§3.7.6')}`, '—'], [T`f_p`, 'machine-condition power factor (new 1.00 … worn 0.90)', '—'], [T`M_d`, 'weight on the driven axles (empty/loaded split from the spec sheet; all wheels for 6×6 ADTs)', 'kg']], note: 'If the required force exceeds the traction limit the wheels slip and the result is flagged.' })}
${E(T`a = \frac{F_{use}(v) - R}{f_m \, M} \qquad v_{k+1}^2 = v_k^2 + 2 \, a \, \Delta x`, { title: 'Acceleration (rimpull simulation)', where: [[T`f_m`, 'rotating-mass factor (default 1.05)', '—'], [T`\Delta x`, 'integration step, ≤ 5 m', 'm']] })}
${E(T`v_k \le \sqrt{v_{k+1}^2 + 2 \, d_b \, \Delta x}`, { title: 'Braking to stop at the dump and the loader', where: [[T`d_b`, 'service-brake deceleration (default 0.6)', 'm/s²']] })}
${E(T`F_{ret}(v) \ge M \, g \, \frac{|GR| - RR}{100}`, { title: 'Downhill speed from the retarder', cite: c('MIME3', '§3.7.9'), where: [[T`F_{ret}(v)`, 'continuous grade-retarding force at speed v; the highest speed that holds the effective grade is used', 'N']], note: `Retarder charts are rated at 32 °C; above that the capacity is reduced by 1 % per °C (heat rejection falls, ${c('TANNANT')}) — editable.` })}
${E(T`v \le \min\left( v_{top}, \, v_{limit}, \, v_{down}, \, v_{sky}, \, v_{surface}, \, v_{dust} \right)`, { title: 'Speed caps', where: [[T`v_{limit}, v_{down}`, 'site speed limit (default 70 km/h) and downhill limit (35 km/h below −3 %)', 'km/h'], [T`v_{sky}, v_{surface}, v_{dust}`, 'visibility, snow/ice surface and heavy-dust caps, section 14', 'km/h']] })}
<p>Integrating these steps is the exact form of the formula-sheet expression ${m(T`t = \frac{d}{v} + \frac{v}{2a_1} + \frac{v}{2a_2}`)} ${c('MIMEFS')} and automatically applies the "speed factors" Komatsu uses for short sections ${c('KOM32')}. The <b>steady-speed</b> option instead reproduces the textbook chart-reading method, ${m(T`t = d / v`)} per segment without acceleration, for checking hand calculations ${c('MIMEA1')}.</p>
`, 'rimpull retarder speed acceleration braking simulation altitude deration wheel slip traction power factor speed limit downhill steady speed travel time'),
S('cycle', '8. Truck cycle time', `
${E(T`CT_i = t_{s} + t_{l} + t_{h} + t_{d} + t_{r}`, { title: 'Truck cycle time', where: [[T`t_s`, 'spot / exchange at the loader (CAT typical 0.6–0.8 min)', 's'], [T`t_l`, 'loading, eq. {{eq:Truck loading time}}', 's'], [T`t_h, t_r`, 'loaded haul and empty return, from section 7', 's'], [T`t_d`, 'manoeuvre and dump (CAT typical 1.0–1.2 min)', 's']] })}
<p class="m-src">Fixed times: Caterpillar typical fixed times for hauling units ${c('CAT47', 'p.10-20')}; Komatsu gives dump 0.5–0.7 min (favourable) / 1.0–1.3 (average) / 1.5–2.0 (unfavourable) and spot 0.1–0.5 min ${c('KOM32')}. Queue and wait time are excluded, as in the match-factor definition ${c('MORGAN')}.</p>
`, 'truck cycle time spot dump fixed times haul return queue'),

// ============================================================ PRODUCTION
P('fleet', 'Match factor and production', 'From one cycle to tonnes per hour, shift, day and project.'),
S('mf', '9. Match factor in practice', `
<p>Equation {{eq:Heterogeneous match factor}} uses ${m(T`t_{ij}`)} from eq. {{eq:Truck loading time}} and ${m(T`CT_i`)} from eq. {{eq:Truck cycle time}}. Mining fleets are often run slightly under 1 for minimum cost per tonne, construction fleets at 1 ${c('MIME3')}. The calculated MF is optimistic because trucks bunch; the bunching factor discounts truck output.</p>
${E(T`n_{MF=1} = \frac{n}{MF} \qquad n_{deploy} = \frac{n_{MF=1}}{\bar A}`, { title: 'Trucks for a balanced fleet', cite: c('MIME3'), where: [[T`\bar A`, 'mean truck availability (required fleet = theoretical fleet ÷ availability)', '—']] })}
`, 'match factor fleet size trucks needed balanced bunching availability'),
S('time', '10. Shift time model', `
<p>Every loss is applied exactly once, in this order (the "Where the shift time goes" chart shows it per shift):</p>
${E(T`T_{op} = T_{sch} - T_{meet}`, { title: 'Operating time', where: [[T`T_{sch}`, 'scheduled shift (e.g. 07:00–19:00 = 12 h)', 'h'], [T`T_{meet}`, 'meetings, planning, shift change (default 60 min)', 'h']] })}
${E(T`U = 1 - \frac{t_{face} + t_{blast} + t_{reloc}}{T_{op}} \qquad U_t = 1 - \frac{t_{fuel}}{T_{op}}`, { title: 'Utilization (standby)', where: [[T`t_{face}, t_{blast}, t_{reloc}`, 'face clean-up, blast clearance, loader relocation — stop the whole fleet (defaults 20, 15, 10 min per shift)', 'min'], [T`t_{fuel}`, 'fuelling — stops that truck only (default 15 min)', 'min']] })}
${E(T`E = \frac{E_{min}}{60} \qquad C = f_{sky} \cdot f_{dust} \cdot f_{dark} \cdot f_{surf}`, { title: 'Job efficiency and site condition factor', where: [[T`E_{min}`, `productive minutes per hour, small delays only (default 55) ${c('KOM32')}${c('SME104')}`, 'min'], [T`f_{dust}`, '1 − 0.08 × dust level', '—'], [T`f_{dark}`, '1 − 0.05 × dark share of the shift', '—'], [T`f_{sky}, f_{surf}`, 'visibility and road-surface factors, section 14', '—']] })}
<p>Availability is applied to the machines, not to the clock (section 11). A day may have a day shift only or a day and a night shift, each with its own clock times; every shift loses its own meetings, standby and fuelling, and its darkness is counted from its own clock times. Per-hour rates are per operating hour.</p>
`, 'shift time operating time meetings utilization standby job efficiency waterfall day night shift darkness dust'),
S('prod', '11. Production and availability', `
${E(T`Q_T(k) = B \, U_t \sum_{i} k_i \frac{W_i}{CT_i} \qquad Q_L(k, l) = \sum_{j} \frac{l_j}{\sum_{i} k_i \, t_{ij}} \sum_{i} k_i W_i`, { title: 'Truck and loader capacity', where: [[T`k_i, l_j`, 'trucks of type i and loaders of type j that are running', '—'], [T`W_i`, 'load carried, eq. {{eq:Load carried}}', 't'], [T`B`, 'bunching factor (default 1)', '—']] })}
${E(T`\bar{Q} = \sum_{k} \sum_{l} P(k) \, P(l) \, \min\left( Q_T(k), \, Q_L(k, l) \right) \qquad P(k) = \frac{n!}{k! \, (n - k)!} A^k (1 - A)^{n - k}`, { title: 'Expected rate with breakdowns (binomial)', cite: c('SME66'), where: [[T`A`, 'mechanical availability of each machine (from its condition, or typed)', '—']] })}
${E(T`P_h = \bar{Q} \cdot E \cdot U \cdot C \qquad P_{shift} = P_h \, T_{op} \qquad P_{day} = \sum_{shifts} P_{shift}`, { title: 'Production', note: 'Per year = per day × working days per year.' })}
<p>Multiplying each fleet by its availability and taking the smaller one is optimistic: when an excavator is down its trucks have nothing to do, and spare trucks on a good day cannot make up for a lost excavator. SME works this out with the binomial distribution — e.g. 5 units at 70 % availability with 4 operators give 3.33 operating units, not 3.5 ${c('SME66', 'Table 6.6-2')}. The tool sums every combination of trucks and excavators that are up (trucks pooled between excavators, as with dispatch). With one excavator and six trucks at 88 % the output is about 12 % below the simple product. The match factor itself is unchanged; the Volume card shows the loss.</p>
`, 'production rate tonnes per hour shift day year binomial availability breakdown expected rate truck capacity loader capacity'),
S('target', '12. Target volume, working days and finish date', `
${E(T`W_{target} = V \cdot \rho \qquad D_{work} = \frac{W_{target}}{P_{day}} \qquad D_{cal} = D_{work} \cdot \frac{365}{D_y}`, { title: 'Working and calendar days', where: [[T`V`, 'target volume in BCM (bank density) or LCM (loose density); blasted rock and rehandle default to LCM', 'm³'], [T`D_y`, 'working days per year', 'd']], note: 'With the seasonal schedule on, the finish date is the day the cumulative month-by-month tonnes reach the target (section 15). Truck loads = tonnes split between truck types by their hourly haulage ÷ load per truck.' })}
`, 'target volume working days calendar days finish date truck loads'),

// ============================================================ SITE
P('site', 'Site conditions', 'Date, daylight, weather, frost and road maintenance.'),
S('daylight', '13. Daylight, temperature, water truck and dust', `
${E(T`\delta = 23.44^{\circ} \sin\left( 2\pi \frac{284 + N}{365} \right) \qquad \cos \omega_s = \frac{\sin(-0.833^{\circ}) - \sin\varphi \, \sin\delta}{\cos\varphi \, \cos\delta}`, { title: 'Sunrise and sunset', cite: c('NOAA'), where: [[T`N`, 'day of the year', '—'], [T`\varphi`, 'site latitude (default 49.7° N, 114.9° W)', '°'], [T`\omega_s`, 'sunset hour angle; day length = 2ω<sub>s</sub>/15 h, centred on solar noon corrected by the equation of time and Mountain Time (DST)', '°']] })}
<p>The dark share of each shift is the part of its clock hours outside daylight. <b>Water truck rule</b> (estimate): mean temperature &gt; 3 °C available; 0–3 °C daytime only (half effect, night frost risk); ≤ 0 °C not available, as water freezes on the road. A dry road without an effective water truck raises dust; frozen ground raises about 40 % as much. Heavy dust (level ≥ 0.5) caps haul speed at 40 km/h; rain and snow remove dust.</p>
`, 'daylight sunrise sunset darkness night latitude water truck dust temperature'),
S('weather', '14. Weather, visibility and machine condition', `
${tbl(['Weather (live)', 'Speed cap', 'Efficiency factor', 'Suggested road surface'], SKY.map(w => [esc(w.name), w.capKmh ? `${w.capKmh} km/h` : '—', w.eff, esc(SURFACES.find(x => x.id === w.surface)?.name || 'unchanged')]))}
${tbl(['Machine condition (live)', 'Availability', 'Engine power factor', 'Loader cycle ×'], CONDITIONS.map(x => [esc(x.name), pct(x.availability), x.powerFactor, x.cycleMult]))}
${E(T`f_{surf} = 1 - e_s \cdot k`, { title: 'Road surface hard to read', where: [[T`e_s`, 'efficiency loss of the surface (loose snow 4 %, ice 3 %, mud 3 %, packed snow and break-up 2 %): edges, windrows and berms hard to see', '—'], [T`k`, 'share left after grading, eq. {{eq:Share of the surface penalty left}}', '—']] })}
<p class="m-src">Weather, visibility, dust, darkness and machine-condition values are planning estimates (no OEM data); edit them under Advanced assumptions when site time studies are available. Availability presets fall in the SME range of 85–95 % for well-maintained mobile equipment ${c('SME104')}.</p>
`, 'weather visibility fog rain snow speed cap efficiency machine condition availability power factor worn new'),
S('season', '15. Seasonal schedule and finish window', `
<p>Climate comes from Environment Canada station <b>Fording River Cominco</b> (1,585 m, at the Fording River operation): for every month, the 10th, 50th and 90th percentile of the daily records 1970–2007 of mean temperature, days with precipitation ≥ 0.2 mm, days with snowfall ≥ 0.2 cm, heavy-snow days and days with snow on the ground ${c('ECCC')}. A heavy-snow day is a snow day in a storm of ≥ 5 cm in total (consecutive snow days added up). Dense-fog days (fog only, snow excluded) are site values: September–November from site shift reports, the other months estimated from site experience; the slider range is ±50 % around them (estimate). No Elk Valley station records visibility (Cranbrook airport shows almost no fog days, far too few for the mine). Every monthly value can be edited.</p>
${E(T`T_{road} = T_{station} - 0.006 \cdot (\bar{z} - 1585)`, { title: 'Temperature at the haul road', where: [[T`\bar{z}`, 'mean haul-road elevation of the profile', 'm'], [T`0.006`, 'environmental lapse rate', '°C/m']] })}
${E(T`x(L) = x_{50} + (x_{90} - x_{50}) \, L \quad (L \ge 0) \qquad x(L) = x_{50} + (x_{50} - x_{10}) \, L \quad (L < 0)`, { title: 'Weather slider', where: [[T`L`, 'slider from −1 (optimistic) through 0 (typical) to +1 (cautious)', '—'], [T`x_{10}, x_{50}, x_{90}`, 'percentiles of each monthly value (for temperature the cautious end is the cold P10)', '—']], note: 'Chance that a year is worse (cautious side) or better (optimistic side) ≈ 50 − 40·|L| %. Months are independent, so a whole cautious year is rarer than 1 in 10.' })}
${tbl(['Day type', 'From', 'Sky', 'Road surface'], [
  ['Dense fog', 'dry days', 'Fog (hours lost per fog day, default 4 h)', 'unchanged'], ['Heavy snow', 'storm ≥ 5 cm', 'Snowing', 'Loose snow'], ['Light snow', 'other snowfall days', 'Overcast', 'Packed snow'],
  ['Rain', 'precipitation days − snowfall days', 'Rain', 'Wet'], ['Snow on the ground', 'dry days with snow cover', 'Clear', 'Packed snow'], ['Break-up', 'dry and packed days in spring, section 17', 'Clear', 'Spring thaw'], ['Dry', 'the rest', 'Clear', 'Dry (dust rule)']])}
${E(T`P_{month} = \sum_{d} s_d \, P_{day,d} \qquad D_{work,month} = D_{month} \cdot \frac{D_y}{365}`, { title: 'Month-by-month production', where: [[T`s_d`, 'share of the month that is day type d', '—'], [T`P_{day,d}`, 'production per working day for that day type (full calculation, same fleet)', 't/d']] })}
<p><b>Finish window.</b> The schedule is run at the optimistic end (L = −1) and the cautious end (L = +1); the one-page report shows the two finish dates as a window, with the plan at the current slider position marked, so a target date anywhere inside the window can be chosen. Headline production is the average per working day over the schedule; cycle, speeds, MF, fuel and the time waterfall are shown for the most common day type. The Production schedule tab lists every month (rate per working day, period total, cumulative, % of target, snow and fog days).</p>
`, 'season seasonal schedule climate Fording River station percentile P10 P50 P90 slider optimistic cautious day types fog snow rain lapse rate finish window month'),
S('frost', '16. Frozen ground at the dig face', `
<p>Only modelled when <b>Frost effect</b> is on and a moisture content is given. Frozen soil gets its strength from ice cementing the grains; dry soil has little ice to bond it ${c('CRREL')}${c('SHARRATT')}. Wetter soil freezes more slowly (more latent heat) but much harder.</p>
${E(T`\rho_d = \frac{\rho_f}{1 + w} \qquad e = \frac{G_s \, \rho_w}{\rho_d} - 1 \qquad S_r = \frac{w \, G_s}{e} \qquad s = \text{clamp}\left( \frac{S_r - 0.2}{0.6}, 0, 1 \right)`, { title: 'Saturation and ice bonding', where: [[T`w`, `gravimetric moisture content (till default 9.4 % ${c('SITE')})`, '—'], [T`G_s`, `specific gravity of solids (assumed ${FROST.Gs})`, '—'], [T`S_r`, 'degree of saturation', '—'], [T`s`, 'ice-bonding strength (judgement: starts at 20 %, complete at 80 % saturation)', '—']] })}
${E(T`X = \lambda \sqrt{\frac{2 \, k_f \, n_f \, F_N}{L}} - \lambda \sqrt{\frac{2 \, k_u \, n_t \, TI_N}{L}} \qquad L = 333.7 \, \rho_d \, w`, { title: 'Frost depth (modified Berggren)', cite: c('PAVINT') + c('FOLLUM'), where: [[T`F_N, TI_N`, `freezing and thawing index over the last N days the face lay open (default ${FROST.exposeDays} d)`, '°C·d'], [T`k_f, k_u`, `thermal conductivity frozen / unfrozen, mean of Kersten's silt-clay and sand-gravel equations ${c('KERSTEN')}`, 'W/m·K'], [T`\lambda`, `sensible-heat correction (${FROST.lambda})`, '—'], [T`n_f, n_t`, `air-to-surface factors, freezing ${FROST.nFreeze} / thawing ${FROST.nThaw}`, '—'], [T`L`, 'volumetric latent heat', 'kJ/m³']] })}
${E(T`\Delta TI = \sigma \, \phi\left(\frac{T}{\sigma}\right) + T \, \Phi\left(\frac{T}{\sigma}\right)`, { title: 'Daytime thaw in spring', where: [[T`T`, `monthly mean at the road elevation; applies from the month the mean exceeds ${FROST.springC} °C`, '°C'], [T`\sigma`, `spread of daily means within the month (${FROST.sigmaC} °C, estimate)`, '°C'], [T`\phi, \Phi`, 'standard normal density and cumulative distribution', '—']] })}
${E(T`f = \min\left(1, \frac{X}{H}\right) \qquad t_c \times (1 + 0.25 \, f \, s) \qquad F_b \times (1 - 0.15 \, f \, s)`, { title: 'Effect on digging', where: [[T`H`, 'face height dug: bench height (bench), 0.4 × max dig depth (floor), dump height (rope or face shovel)', 'm']], note: `FM 5-434 uses 0.7–0.8 for frozen ground (20–30 % less output) ${c('FM5434')}; the fill loss follows the CAT fill-factor table, frozen till behaving like poorly blasted rock (60–75 %) rather than soil (80–100 %) ${c('CAT47', 'p.30-2')}. More than 60 % of the face frozen with strong bonding is flagged: it may need ripping or blasting.` })}
<p>With the default 30 days, the typical year and 9.4 % moisture, the face is frozen to about 1 m in December–February and the frost is gone by mid-April. Undisturbed ground frozen all winter would reach about 2 m; set the days to 365 to model a face left open all winter.</p>
`, 'frost frozen ground moisture content saturation ice bonding Berggren Stefan freezing index thawing index Kersten conductivity latent heat dig face winter'),
S('breakup', '17. Haul-road frost and spring break-up', `
<p>The road type is the road in normal summer condition; the schedule adds wet, snow, dust and <b>spring break-up</b> month by month. In the Canadian mine survey of Tannant &amp; Regensburg, spring break-up damaged the road surface at 64 % and the base at 54 % of mines ${c('TANNANT')}: the wearing course softens when it thaws on top of still-frozen fill and melt water cannot drain.</p>
${E(T`X_r = \lambda \sqrt{\frac{2 \, k \, n_f \, F}{L_r}} \qquad z = \lambda \sqrt{\frac{2 \, k \, n_t \, TI}{L_r}} \qquad \text{break-up while } 0.25 \le z < \min(X_r, 0.75)`, { title: 'Road frost and thaw depth', cite: c('PAVINT'), where: [[T`F, TI`, 'freezing index since 1 August, thawing index since 1 January', '°C·d'], [T`k, L_r`, `rock-fill road with a wearing course: ρ<sub>d</sub> ${FROST.road.dryTm3} t/m³, w ${FROST.road.waterPct} %, k ${FROST.road.kWmK} W/m·K (estimates)`, ''], [T`z`, 'thaw-front depth', 'm']], note: 'Break-up days use the surface "Spring thaw / break-up" (RR +3 %, traction ≤ 0.45; estimate). The typical year gives about two weeks in early to mid April; a cautious year moves it to mid April – 1 May.' })}
`, 'spring break-up thaw road frost wearing course rock fill April'),
S('graders', '18. Haul-road maintenance and graders', `
${E(T`b_e = b \cos 30^{\circ} - 0.6 \qquad n_p = \left\lceil \frac{W}{b_e} \right\rceil \qquad r = \frac{8 \times 0.8}{n_p}`, { title: 'Grader blading rate', cite: c('CAT47') + c('SME106', 'Fig. 10.6-17'), where: [[T`b`, `moldboard length: ${GRADERS.map(g => `${esc(g.name)} ${g.bladeM.toFixed(1)} m`).join(', ')}`, 'm'], [T`W`, 'running surface: 35, 22, 16 or 7 m, or Auto = 3.5 × widest truck (two lanes, Thompson Table 10.6-1)', 'm'], [T`r`, 'road length bladed per grader hour (8 km/h blading, 0.8 efficiency)', 'km/h']] })}
${E(T`n_g = \frac{L_{road} / r}{T_{int} \cdot A_g \cdot s_g}`, { title: 'Graders needed for a program', where: [[T`T_{int}`, 'program interval: once per shift = shift hours, twice = half, dedicated 4 h, clear snow as it falls 3 h, full winter program 2 h', 'h'], [T`A_g`, `grader availability (default 85 %, low end of SME 85–95 % ${c('SME104')})`, '—'], [T`s_g`, 'share of grader time on the haul road (default 75 %)', '—']] })}
${E(T`c = \frac{h_{avail} - h_{base}}{h_{next} - h_{base}} \qquad \text{effect} = \text{base} + c \cdot (\text{next} - \text{base})`, { title: 'Too few graders', note: 'Base = the most demanding program the graders can run in full; next = one step up. Choosing a heavier program with the same graders gives the same road, never a worse one. Check: one grader and one water truck per 45,000 t·km of daily haulage (Long 1968, in SME 10.6).' })}
${tbl(['Grading program (live)', 'Snow penalty removed', 'Wet / mud penalty left', 'Extra RR'], GRADING.map(g => [esc(g.name), `${Math.round((g.snowClear || 0) * 100)} %`, `${Math.round(g.keep * 100)} %`, `+${g.rrExtra} %`]))}
${E(T`k_{snow} = 1 - c_s \qquad k_{ice} = 1 - \frac{c_s}{2} \qquad v_{cap} \times (1 + 0.6 \, c_s)`, { title: 'Share of the surface penalty left', where: [[T`c_s`, 'snow cleared by the program (table above)', '—']], note: `Ice: the cap rises by 0.3 c<sub>s</sub>. Graders do all snow work (no plow trucks). Crushed rock spread by a scraper on packed snow and ice removes a further 30 % of the traction penalty and raises the speed cap × 1.1, independent of the grader count ${c('TANNANT')} (estimates). Thompson's typical 0.75 km of road per grader hour cross-checks the blading rate ${c('SME106')}.` })}
`, 'grader grading program blading road maintenance snow clearing crushed rock moldboard road width CAT 16M availability'),

// ============================================================ OUTPUTS
P('outputs', 'Outputs', 'Fuel, the schedule, the one-page report and the truck performance charts.'),
S('fuel', '19. Fuel and CO₂', `
${E(T`Q_f = \frac{P \, \beta \, \rho_{LF}}{\gamma}`, { title: 'Fuel consumption', cite: c('MIMEFS'), where: [[T`P`, 'available net power (altitude and condition applied)', 'kW'], [T`\beta`, 'specific fuel consumption, 0.268', 'kg/kW·h'], [T`\gamma`, 'diesel density, 0.85', 'kg/L'], [T`\rho_{LF}`, 'engine load factor', '—']] })}
${E(T`\rho_{LF} = \frac{E_{wheel}}{\eta_d \, P \, t_{powered}} \qquad CO_2 = Q_f \cdot 0.733 \cdot 0.99 \cdot \frac{44}{12} = 2.66 \text{ kg/L}`, { title: 'Load factor and CO₂', cite: c('MIMEFS'), where: [[T`E_{wheel}`, 'wheel energy from the travel simulation', 'kJ'], [T`\eta_d`, 'drivetrain efficiency (0.85 rigid, 0.83 ADT)', '—']], note: 'Idling, spotting, dumping and retarding use the idle load factor (default 0.15); excavators use the load factor in the equipment table. Electric shovels: no diesel.' })}
`, 'fuel consumption litres CO2 carbon emissions load factor diesel'),
S('report', '20. Schedule, report and finish window', `<ul>
<li><b>Production schedule tab</b>: month by month (climate is monthly), rate per working day, period total, cumulative and % of target; the chart axis starts near the lowest month, with the average dashed.</li>
<li><b>One-page report</b>: BCM per day and shift, LCM and tonnes, target and finish window, fleet and bottleneck, shift-time Gantt chart, haul-road sparkline, BCM per working day by month with period totals, truck cycle table and warnings; scaled to fit one Letter page.</li>
<li><b>Scenario files</b>: Save downloads the inputs as JSON; Open restores them.</li></ul>`, 'production schedule tab one page report PDF print finish window scenario save open'),
S('perf', '21. Truck performance charts', `
<p>Equipment Data shows, for each truck, the rimpull–speed–gradeability chart with the rimpull needed loaded at 5–20 % total resistance, the continuous retarding chart with −5 to −15 % effective grade, and a speed table. All speeds come from the same steady-speed routine as the calculator (sea level, new machine, traction not limiting, no site limit):</p>
${E(T`F_{rim}(v) \ge M g \frac{TR}{100} \;\Rightarrow\; v_{up} \qquad F_{ret}(v) \ge M g \frac{|GR| - RR}{100} \;\Rightarrow\; v_{down}`, { title: 'Speed on a grade' })}
<p>The fleet comparison divides rimpull and retarding by GMW, so every truck shows the total resistance it can climb (and the effective grade it can hold) at each speed on one scale.</p>
`, 'equipment data rimpull chart gradeability retarding chart fleet comparison speed table'),

// ============================================================ DATA
P('data', 'Data and checks', 'Where the equipment numbers come from, every default, the validation and the limits.'),
S('equipment', '22. Equipment data', `<ul>
<li>Every number carries a source (spec sheet, brochure or handbook page) ${c('OEMT')}${c('OEML')}${c('CAT47')}${c('KOM32')}. Values the manufacturer does not publish are flagged <span class="badge est">estimate</span> with the derivation shown.</li>
<li><b>Digitised curves</b>: CAT 777E ${c('CAT47', 'p.10-49/50')}, CAT 745C ${c('CAT47', 'p.1-29/30')}, CAT 797F ${c('CAT47', 'p.10-82/83')}, Komatsu 830E-AC and 930E-4 ${c('KOM32', 'p.5A-37/39')} — rimpull and continuous-retarding envelopes read from the handbook charts and checked against ${m(T`F \approx \eta P / v`)}. Komatsu -5 trucks use the previous model's chart (same engine).</li>
<li><b>Dozers</b> (reference only, not used in the calculation yet): CAT D11, D11T, D11R, D10, D9, D8, D6 and the 854K wheel dozer. Specifications from cat.com and the handbook ${c('CAT47', 'p.19-15…19-70, 22-3')}; maximum dozing production curves digitised from ${c('CAT47', 'p.19-51…19-53')} (uncorrected loose m³/h vs dozing distance, to be multiplied by the job factors of p.19-55). Current models use the curve of the equivalent T-series machine (flagged estimate).</li>
<li><b>Scaled</b>: Komatsu 980E-5 = 930E-4 chart × net power (rimpull), × GVW (stall), × published retarding power (retarder).</li>
<li><b>Generated</b> (no published chart: JD 460, Volvo A40, A60H): ${m(T`F(v) = \min\left(0.59 \, GMW, \; \frac{0.83 \, P}{v}\right)`)}, fitted on the digitised CAT 745C; retarding ${m(T`F = P_r / v`)} with the class-equivalent retarding power.</li>
<li><b>Loaders</b>: bucket/stick rows carry stick length and max digging depth from the OEM range tables ${c('CAT47', 'p.7-116')}${c('OEML')}; rope-shovel dippers carry SAE struck volume, rated payload per pass and dump height. Liebherr R 9600 and R 9800 come as backhoe and as hydraulic face shovel ${c('LIEB')}: both follow the 4–7 pass rule of hydraulic excavators.</li>
<li><b>Graders</b>: CAT 14M3, 16M3, 18M3, 24M full specifications ${c('CAT47', 'p.11-17/18')}.</li></ul>`, 'equipment data sources digitised curves generated estimate OEM spec sheet dozer bulldozer D11 D10 D9 D8 D6 854K blade ripper dozing production'),
S('defaults', '23. Default values and assumptions', tbl(['Input', 'Default', 'Basis'], [
  ['Shifts', 'day 07:00–19:00 + night 19:00–07:00', 'site practice; editable'], ['Working days per year', '365', 'site works every day; editable'], ['Meetings / shift change', '60 min per shift', 'planning value'],
  ['Standby: face / blast / relocation / fuelling', '20 / 15 / 10 / 15 min per shift', 'planning values'], ['Job efficiency', `55 min/h ${c('KOM32')}${c('SME104')}`, 'handbooks (SME E 0.75–0.90)'],
  ['Dust loss / heavy-dust cap / darkness loss', '8 % / 40 km/h / 5 %', 'estimates'], ['Bunching factor', '1.0', 'no discount'], ['Pass rule', `≥ ⅓ bucket ${c('BURT07')}`, 'rule of thumb'],
  ['Travel model', 'rimpull simulation, ≤ 5 m steps', `${c('MIMEFS')}`], ['Rotating-mass factor / braking', '1.05 / 0.6 m/s²', 'estimates'], ['Idle load factor', '0.15', 'estimate'],
  ['Retarder heat derate', '1 % per °C above 32 °C', `${c('TANNANT')}`], ['First-pass fraction (Komatsu)', '0.2', `${c('KOM32', 'p.15A-14')}`],
  ['Site / downhill speed limit', '70 km/h / 35 km/h below −3 %', 'site rule'], ['Segment length; load / dump areas', '100 m; 50 m each', 'noise filter'],
  ['Road type; grading; water truck', 'firm dirt road 2.5 %; once per shift; yes', `${c('CAT47', 'p.30-2')}`], ['Grader', `CAT 16M, 85 % available, 75 % on the haul road`, `${c('SME104')}`], ['Crushed rock on snow and ice; road width', 'yes (scraper); auto = 3.5 × widest truck', 'site practice; estimate'],
  ['Starting fleet and material', '1 × CAT 390F L (bench, single-side loading) + 6 × CAT 745; till', 'example scenario; edit freely'],
  ['Frost', `exposure ${FROST.exposeDays} d, cycle +${FROST.cycleMax * 100} %, fill −${FROST.fillMax * 100} % at full frost`, `${c('FM5434')}${c('PAVINT')}`], ['Fog day', '4 h lost', 'site experience'],
  ['Lapse rate', '0.006 °C/m', 'environmental lapse rate'], ['Weather slider', '0 = median year', `${c('ECCC')}`]]), 'defaults assumptions parameters advanced settings values'),
S('validation', '24. Validation', `<ul class="m-checks">
<li>MIME 333 Ch.3 Example 1 (4 × 994H, 10 × 789C, 30 × 793F): MF = 1.125 ✔ ${c('MIME3')}</li>
<li>Burt &amp; Caccetta §3.1 heterogeneous loaders: MF = 0.88 ✔; corrigendum §4.1 heterogeneous trucks and loaders: MF = 0.928 ✔ ${c('BURT07')}${c('BURT08')}</li>
<li>MIME 333 Tutorial 1 (3 passes × 25 s, 4 min travel): 4.2 trucks for MF = 1 ✔ ${c('MIMEA1')}</li>
<li>The user's earlier Excel workbook: same cycle (23.8 min) and MF (1.175) with its inputs ✔</li>
<li>777E at max GMW: 10 % total resistance ≈ 11.6 km/h, −10 % effective grade = 19.8 km/h, as read from the charts ✔ ${c('CAT47', 'p.10-49/50')}</li>
<li>797F: rimpull ≈ 31 t at 30 km/h, stall ≈ 1,530 kN, retarding ≈ 19 t at 60 km/h, as read from the charts ✔ ${c('CAT47', 'p.10-82/83')}</li>
<li>SME §4.9 Examples 3–4 (6 passes × 42 s, truck cycle 29.08 min, 6 trucks): loader waits 0.65 min → MF = 0.866 ✔ ${c('SME49')}</li>
<li>SME Table 6.6-2: 5 units at 70 % with capacity for 4 → 3.33 operating units ✔ ${c('SME66')}</li></ul>
<p class="m-src">Run <code>node tests/engine.test.mjs</code> in the repository to repeat these and about 150 other checks.</p>`, 'validation checks tests examples verified'),
S('limits', '25. Assumptions and limitations', `<ul>
<li>Planning-level estimates: calibrate against site time studies and dispatch data before committing a fleet.</li>
<li>Queueing and bunching within a shift are not simulated; the match factor ignores wait time ${c('MORGAN')}. Breakdowns are combined binomially, assuming independent failures and trucks free to move between excavators.</li>
<li>One haul route per scenario; all trucks use the same profile and loader mix.</li>
<li>Weather months are independent; day types within a month are averaged (storm order and after-effects are not modelled).</li>
<li>Generated curves are only as good as the power figure behind them; replace them with OEM charts when available.</li>
<li>Cold-temperature effects on operators and machines, grader productivity on rough roads, and electric-shovel energy are not modelled.</li></ul>`, 'limitations assumptions not modelled'),
  ].join('');
}

// ---------------------------------------------------------------- page HTML (body + numbered references)
const refTitle = r => (/^(.*?\(\d{4}[a-z]?\))/.exec(r)?.[1] || r.split(/[.—:]/)[0]).slice(0, 90);
let cached = null;
export function methodHTML() {
  if (cached) return cached;
  eqNo = 0; refOrder.length = 0;
  let html = body();
  // cross-references: {{eq:Title}} → linked equation number; "section N" → link to that section
  const eqs = Object.fromEntries([...html.matchAll(/id="eq-(\d+)" data-kind="formula" data-title="([^"]*)"/g)].map(x => [x[2], x[1]]));
  html = html.replace(/\{\{eq:([^}]+)\}\}/g, (s, t) => { if (!eqs[t]) throw new Error(`no equation titled ${t}`); return `<a class="xref" href="#eq-${eqs[t]}">(${eqs[t]})</a>`; });
  const secs = Object.fromEntries([...html.matchAll(/<section class="m-sec" id="(m-[^"]+)"[^>]*><h3>(\d+)\./g)].map(x => [x[2], x[1]]));
  html = html.replace(/>([^<]+)</g, (s, t) => `>${t.replace(/\bsection (\d+)\b/g, (x, n) => secs[n] ? `<a class="xref" href="#${secs[n]}">section ${n}</a>` : x)}<`);
  const num = Object.fromEntries(refOrder.map((k, i) => [k, i + 1]));
  html = html.replace(/<a class="cite" href="#ref-(\w+)" data-ref="\1"([^>]*)>\[<span class="cite-n"><\/span>/g, (s, k, rest) => `<a class="cite" href="#ref-${k}" data-ref="${k}"${rest} data-tip="${esc(REFS[k])}">[<span class="cite-n">${num[k]}</span>`);
  const used = refOrder.map((k, i) => `<li id="ref-${k}" value="${i + 1}" data-kind="reference" data-title="${esc(refTitle(REFS[k]))}">${esc(REFS[k])}</li>`).join('');
  const unused = Object.keys(REFS).filter(k => !refOrder.includes(k)).map(k => `<li id="ref-${k}" data-kind="reference" data-title="${esc(refTitle(REFS[k]))}">${esc(REFS[k])}</li>`).join('');
  html += S('refs', 'References', `<ol class="m-refs">${used}</ol>${unused ? `<h4>Further reading</h4><ul class="m-refs">${unused}</ul>` : ''}`, 'references bibliography sources citations');
  return (cached = html);
}

// ---------------------------------------------------------------- search
const SYN = {
  rimpull: ['tractive', 'drive force', 'gradeability', 'traction'], retarder: ['braking', 'downhill', 'retarding', 'brake'], mf: ['match factor'], 'match': ['mf'],
  rr: ['rolling resistance'], dozer: ['bulldozer', 'dozing', 'blade', 'ripper'], bulldozer: ['dozer'], ripper: ['dozer', 'rip'], resistance: ['rr', 'grade'], bcm: ['bank', 'in-situ'], lcm: ['loose', 'swell'], swell: ['loose', 'bank'], frost: ['frozen', 'freezing', 'winter'],
  snow: ['winter', 'grader', 'snowfall'], grader: ['grading', 'blading', 'road maintenance'], fuel: ['co2', 'diesel', 'litres'], availability: ['breakdown', 'binomial'],
  cycle: ['cycle time'], passes: ['pass', 'bucket'], speed: ['velocity', 'km/h'], weather: ['climate', 'season'], season: ['monthly', 'climate', 'weather'], thaw: ['break-up', 'spring'],
  shift: ['time', 'utilization', 'efficiency'], density: ['bank', 'loose', 'swell'], altitude: ['elevation', 'derate'], profile: ['haul road', 'elevation'],
};
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[₂]/g, '2');
const words = s => norm(s).split(/[^a-z0-9%.\-/]+/).filter(Boolean);
function lev1(a, b) { // edit distance ≤ 1?
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return e + (a.length - i) + (b.length - j) <= 1;
}
export function buildIndex(root) {
  const items = [];
  root.querySelectorAll('.m-sec').forEach(sec => {
    const title = sec.querySelector('h3').textContent.trim();
    const kw = sec.dataset.kw || '';
    const prose = [...sec.querySelectorAll(':scope > p, :scope > ul > li, :scope > ol > li, :scope > .m-callout')].map(x => x.textContent).join(' ').replace(/\s+/g, ' ').trim();
    items.push({ el: sec, kind: 'section', title, sec: title, text: `${title} ${kw}`, kw, snip: prose || kw });
    sec.querySelectorAll(':scope > p, :scope > ul > li, :scope > ol > li, figure.m-eq, dl.m-terms dt, .m-tbl-wrap, .m-callout, ol.m-refs > li, ul.m-refs > li').forEach(el => {
      let kind = el.dataset.kind || (el.matches('dt') ? 'term' : el.matches('.m-tbl-wrap') ? 'table' : 'text');
      let text = el.dataset.text || el.textContent;
      let t = el.dataset.title || '';
      if (kind === 'term') { t = el.textContent.trim(); text = `${t} ${el.nextElementSibling ? el.nextElementSibling.textContent : ''}`; }
      if (kind === 'table') { t = `Table: ${el.querySelector('th')?.textContent || ''}`; }
      const clean = text.replace(/\s+/g, ' ').trim();
      items.push({ el, kind, title: t, sec: title, text: clean, kw, snip: kind === 'formula' ? (el.dataset.desc || clean) : kind === 'term' ? clean.slice(t.length).trim() : clean });
    });
  });
  items.forEach(it => { it.w = words(it.text); it.tw = words(`${it.title} ${it.kind === 'section' ? it.kw : ''}`); });
  return items;
}
export function search(items, q) {
  const qw = words(q); if (!qw.length) return [];
  const expand = w => [w, ...(SYN[w] || []).flatMap(words)];
  const res = [];
  for (const it of items) {
    let score = 0, all = true;
    for (const w of qw) {
      const alts = expand(w);
      let best = 0;
      for (const a of alts) {
        const syn = a !== w ? 0.6 : 1;
        if (it.tw.some(x => x === a)) best = Math.max(best, 6 * syn);
        else if (it.tw.some(x => x.startsWith(a))) best = Math.max(best, 4.5 * syn);
        if (it.w.some(x => x === a)) best = Math.max(best, 2.2 * syn);
        else if (a.length >= 2 && it.w.some(x => x.startsWith(a))) best = Math.max(best, 1.6 * syn);
        else if (a.length >= 4 && it.w.some(x => lev1(x, a))) best = Math.max(best, 1 * syn);
      }
      if (!best) { all = false; break; }
      score += best;
    }
    if (!all) continue;
    const phrase = norm(it.text).includes(norm(q.trim()));
    if (phrase && qw.length > 1) score += 4;
    score *= { section: 1.25, formula: 1.15, term: 1.2, table: 0.9, reference: 0.7, text: 1 }[it.kind] || 1;
    res.push({ it, score });
  }
  res.sort((a, b) => b.score - a.score);
  // at most two hits per section near the top, so the list covers more of the page
  const out = [], perSec = {};
  for (const r of res) { const k = r.it.sec; perSec[k] = (perSec[k] || 0) + 1; if (perSec[k] <= 3) out.push(r); if (out.length >= 9) break; }
  return out;
}
export function snippet(text, q, len = 150) {
  const qw = words(q).filter(w => w.length > 1);
  const lower = norm(text);
  let at = -1;
  for (const w of qw) { const i = lower.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; }
  let s = at < 0 ? text.slice(0, len) : text.slice(Math.max(0, at - 45), Math.max(0, at - 45) + len);
  if (at > 45) s = '…' + s;
  if (s.length < text.length) s += '…';
  let h = esc(s);
  qw.forEach(w => { h = h.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}[a-z0-9]*)`, 'gi'), '<mark>$1</mark>'); });
  return h;
}
export const SEARCH_SUGGEST = ['Match factor', 'Rimpull', 'Retarder', 'Rolling resistance', 'Passes', 'Swell', 'Binomial availability', 'Frost', 'Spring break-up', 'Graders', 'Weather slider', 'Fuel'];
