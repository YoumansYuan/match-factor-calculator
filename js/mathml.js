// Tiny TeX-subset → MathML Core converter (no dependencies; MathML is rendered natively by current browsers).
// Supported: \frac{a}{b}, \sqrt{x}, x^{y}, x_{y}, \sum/\prod with limits, \min/\max/\ln/\exp (upright),
// \bar \hat \tilde \overline, \text{...}, \mathrm{...}, \lceil \rceil, \left( \right), Greek letters, common operators and spacing.
// Consecutive letters form one identifier (e.g. MF, CT, RR); use spaces or \cdot to separate products.

const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', eta: 'η', theta: 'θ', lambda: 'λ', mu: 'μ', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', omega: 'ω',
  Delta: 'Δ', Phi: 'Φ', Sigma: 'Σ', Omega: 'Ω', Lambda: 'Λ' };
const OPS = { times: '×', cdot: '·', div: '÷', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', approx: '≈', to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', circ: '°', ast: '∗', sim: '∼', equiv: '≡', gg: '≫', ll: '≪', pm: '±', infty: '∞',
  lceil: '⌈', rceil: '⌉', lfloor: '⌊', rfloor: '⌋', ldots: '…', cdots: '⋯', propto: '∝', in: '∈', degree: '°', prime: '′', mid: '|', lvert: '|', rvert: '|' };
const FUNCS = ['min', 'max', 'ln', 'exp', 'log', 'sin', 'cos', 'tan', 'clamp', 'erf'];
const BIG = { sum: '∑', prod: '∏' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function parse(src) {
  let i = 0;
  const peek = () => src[i];
  const readGroup = () => { // {...} or a single token
    skipWs();
    if (src[i] === '{') {
      let depth = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
      const inner = src.slice(i + 1, j); i = j + 1; return inner;
    }
    if (src[i] === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(src.slice(i)); i += m[0].length; return m[0]; }
    return src[i++];
  };
  const readRaw = () => { skipWs(); if (src[i] !== '{') return readGroup(); let depth = 0, j = i; for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } } const s = src.slice(i + 1, j); i = j + 1; return s; };
  const skipWs = () => { while (i < src.length && src[i] === ' ') i++; };
  const sub = s => `<mrow>${parse(s)}</mrow>`;
  const out = [];
  let last = null; // index into out of the last atom (for ^ and _)
  const push = (x, big = false) => { out.push({ x, big }); last = out.length - 1; };
  while (i < src.length) {
    const ch = peek();
    if (ch === ' ') { i++; continue; }
    if (ch === '^' || ch === '_') {
      i++;
      const g = sub(readGroup());
      if (last == null) { push(`<mrow></mrow>`); }
      const a = out[last];
      if (!a.sub && !a.sup) { a.base = a.x; }
      if (ch === '^') a.sup = g; else a.sub = g;
      const tag = a.big ? (a.sub && a.sup ? 'munderover' : a.sub ? 'munder' : 'mover') : (a.sub && a.sup ? 'msubsup' : a.sub ? 'msub' : 'msup');
      a.x = `<${tag}>${a.base}${a.sub ? a.sub : ''}${a.sup ? a.sup : ''}</${tag}>`;
      continue;
    }
    if (ch === '{') { push(sub(readRaw())); continue; }
    if (ch === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(src.slice(i)); i += m[0].length; const cmd = m[1];
      if (cmd === 'frac') { const a = readRaw(), b = readRaw(); push(`<mfrac>${sub(a)}${sub(b)}</mfrac>`); continue; }
      if (cmd === 'bar' || cmd === 'hat' || cmd === 'tilde' || cmd === 'overline') { const acc = { bar: '¯', overline: '¯', hat: '^', tilde: '~' }[cmd]; push(`<mover accent="true">${sub(readRaw())}<mo stretchy="${cmd === 'overline'}">${acc}</mo></mover>`); continue; }
      if (cmd === 'sqrt') { push(`<msqrt>${sub(readRaw())}</msqrt>`); continue; }
      if (cmd === 'text' || cmd === 'mathrm') { const t = readRaw(); push(cmd === 'text' ? `<mtext>${esc(t)}</mtext>` : `<mi mathvariant="normal">${esc(t)}</mi>`); continue; }
      if (cmd === 'mathit') { push(`<mi>${esc(readRaw())}</mi>`); continue; }
      if (cmd === 'left' || cmd === 'right') { skipWs(); const d = src[i] === '\\' ? readGroup() : src[i++]; const sym = d.startsWith('\\') ? (OPS[d.slice(1)] || d.slice(1)) : d; if (sym !== '.') push(`<mo stretchy="true" fence="true">${esc(sym)}</mo>`); continue; }
      if (cmd === ',' ) { push('<mspace width="0.17em"></mspace>'); continue; }
      if (cmd === ';' ) { push('<mspace width="0.28em"></mspace>'); continue; }
      if (cmd === 'quad') { push('<mspace width="1em"></mspace>'); continue; }
      if (cmd === 'qquad') { push('<mspace width="2em"></mspace>'); continue; }
      if (cmd === '%') { push('<mo>%</mo>'); continue; }
      if (cmd === '{' || cmd === '}') { push(`<mo>${cmd}</mo>`); continue; }
      if (GREEK[cmd]) { push(`<mi>${GREEK[cmd]}</mi>`); continue; }
      if (BIG[cmd]) { push(`<mo largeop="true" movablelimits="false">${BIG[cmd]}</mo>`, true); continue; }
      if (FUNCS.includes(cmd)) { push(`<mi mathvariant="normal">${cmd}</mi>`); continue; }
      if (OPS[cmd]) { push(`<mo>${OPS[cmd]}</mo>`); continue; }
      push(`<mi>${esc(cmd)}</mi>`); continue;
    }
    if (/[0-9.]/.test(ch)) { const m = /^[0-9]*\.?[0-9]+|^[0-9]+/.exec(src.slice(i)); i += m[0].length; push(`<mn>${m[0]}</mn>`); continue; }
    if (/[A-Za-z]/.test(ch)) { const m = /^[A-Za-z]+/.exec(src.slice(i)); i += m[0].length; push(m[0].length > 1 ? `<mi mathvariant="italic">${m[0]}</mi>` : `<mi>${m[0]}</mi>`); continue; }
    if (ch === '-') { i++; push('<mo>−</mo>'); continue; }
    if (ch === '*') { i++; push('<mo>·</mo>'); continue; }
    if (ch === "'") { i++; push('<mo>′</mo>'); continue; }
    i++; push(`<mo>${esc(ch)}</mo>`);
  }
  return out.map(a => a.x).join('');
}

// inline math
export const m = tex => `<math>${parse(tex)}</math>`;
// display math
export const mb = tex => `<math display="block"><mrow>${parse(tex)}</mrow></math>`;
// plain-text form for search and screen readers
export function texText(tex) {
  return tex.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)').replace(/\\text\{([^}]*)\}/g, ' $1 ').replace(/\\(mathrm|mathit)\{([^}]*)\}/g, '$2')
    .replace(/\\([A-Za-z]+)/g, (s, c) => GREEK[c] || OPS[c] || BIG[c] || (FUNCS.includes(c) ? c : ' ')).replace(/[{}\\]/g, ' ').replace(/\s+/g, ' ').trim();
}
