import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import '../app.js';

const api = globalThis.NiceOrNaughty;

// Faithful verbatim baseline structures & helpers from original app.js (pre-optimization)
const BASELINE_QUESTIONS_EN = [
  { q: 'Q1', opts: [{ t: 'a1', pts: 15, note: 'n1a' }, { t: 'a2', pts: 10, note: 'n1b' }, { t: 'a3', pts: 4, note: 'n1c' }, { t: 'a4', pts: 0, note: 'n1d' }] },
  { q: 'Q2', opts: [{ t: 'b1', pts: 15, note: 'n2a' }, { t: 'b2', pts: 9, note: 'n2b' }, { t: 'b3', pts: 4, note: 'n2c' }, { t: 'b4', pts: 1, note: 'n2d' }] },
  { q: 'Q3', opts: [{ t: 'c1', pts: 14, note: 'n3a' }, { t: 'c2', pts: 10, note: 'n3b' }, { t: 'c3', pts: 3, note: 'n3c' }, { t: 'c4', pts: 0, note: 'n3d' }] },
  { q: 'Q4', opts: [{ t: 'd1', pts: 14, note: 'n4a' }, { t: 'd2', pts: 9, note: 'n4b' }, { t: 'd3', pts: 2, note: 'n4c' }] },
  { q: 'Q5', opts: [{ t: 'e1', pts: 15, note: 'n5a' }, { t: 'e2', pts: 12, note: 'n5b' }, { t: 'e3', pts: 5, note: 'n5c' }] },
  { q: 'Q6', opts: [{ t: 'f1', pts: 13, note: 'n6a' }, { t: 'f2', pts: 9, note: 'n6b' }, { t: 'f3', pts: 1, note: 'n6c' }] },
  { q: 'Q7', opts: [{ t: 'g1', pts: 14, note: 'n7a' }, { t: 'g2', pts: 8, note: 'n7b' }, { t: 'g3', pts: 5, note: 'n7c' }] },
];

function baselineGetVerdictEn(pct) {
  if (pct >= 88) return { title: '😇 Certified North Pole Saint', color: '#34d399' };
  if (pct >= 70) return { title: '🎄 Official Nice List VIP', color: '#38bdf8' };
  if (pct >= 48) return { title: '😏 Chaotic Good Elf (Borderline!)', color: '#fbbf24' };
  if (pct >= 25) return { title: '😈 Naughty List Rising Star', color: '#fb7185' };
  return { title: '🪨 Professional Coal Collector', color: '#ef4444' };
}

function baselineParseFriend(search) {
  const params = new URLSearchParams(search);
  const name = (params.get('friend') || '').replace(/[<>]/g, '').slice(0, 20);
  const nice = parseInt(params.get('nice') || '-1', 10);
  return name && nice >= 0 && nice <= 100 ? { name, nice } : null;
}

function baselineScoreChoices(choices) {
  let totalPts = 0;
  for (let i = 0; i < BASELINE_QUESTIONS_EN.length; i++) {
    totalPts += BASELINE_QUESTIONS_EN[i].opts[choices[i]].pts;
  }
  const finalPct = Math.max(5, Math.min(100, Math.round((totalPts / 100) * 100)));
  return { totalPts, finalPct, verdict: baselineGetVerdictEn(finalPct) };
}

function baselineEnumeratePercentile(targetPct) {
  let total = 0;
  let leq = 0;
  const qs = BASELINE_QUESTIONS_EN;
  for (let a = 0; a < qs[0].opts.length; a++)
    for (let b = 0; b < qs[1].opts.length; b++)
      for (let c = 0; c < qs[2].opts.length; c++)
        for (let d = 0; d < qs[3].opts.length; d++)
          for (let e = 0; e < qs[4].opts.length; e++)
            for (let f = 0; f < qs[5].opts.length; f++)
              for (let g = 0; g < qs[6].opts.length; g++) {
                const s = qs[0].opts[a].pts + qs[1].opts[b].pts + qs[2].opts[c].pts +
                  qs[3].opts[d].pts + qs[4].opts[e].pts + qs[5].opts[f].pts + qs[6].opts[g].pts;
                total++;
                if (s <= targetPct) leq++;
              }
  return (leq * 100) / total;
}

// Lightweight DOM harness to benchmark DOM churn (innerHTML + createElement + listeners vs pooled DOM)
function createBenchDom() {
  const metrics = { creates: 0, appends: 0, listeners: 0, innerHtmlSets: 0 };
  function makeEl(tag, id = '') {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id,
      className: '',
      type: '',
      value: '',
      hidden: false,
      dataset: {},
      style: {},
      children: [],
      _text: '',
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
      },
      get textContent() { return this._text; },
      set textContent(v) { this._text = String(v); if (!v) this.children.length = 0; },
      set innerHTML(v) {
        metrics.innerHtmlSets++;
        this.children.length = 0;
        if (v) {
          // Simulate realistic HTML parsing cost for <li> tags
          const parts = String(v).split('<li>');
          for (let i = 1; i < parts.length; i++) {
            const li = makeEl('li');
            li._text = parts[i].replace('</li>', '');
            this.children.push(li);
          }
        }
      },
      appendChild(child) {
        metrics.appends++;
        if (child.tagName === 'FRAGMENT') {
          for (let i = 0; i < child.children.length; i++) this.children.push(child.children[i]);
          child.children.length = 0;
        } else {
          this.children.push(child);
        }
        return child;
      },
      addEventListener(type, fn) {
        metrics.listeners++;
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      dispatch(type, evt) {
        const list = listeners.get(type) || [];
        for (let i = 0; i < list.length; i++) list[i](evt);
      },
      closest(sel) {
        if (sel === 'button.opt-btn' && this.tagName === 'BUTTON' && this.className === 'opt-btn') return this;
        return null;
      },
    };
    return el;
  }
  const byId = new Map();
  for (const id of ['friendBanner', 'viewStart', 'viewQuiz', 'viewResult', 'nameInput', 'btnStart',
    'progFill', 'qStep', 'qText', 'optList', 'scoreRing', 'verdictTitle', 'compareBox', 'notesList',
    'btnCopyLink', 'btnDownloadCert', 'btnAgain']) {
    byId.set(id, makeEl('div', id));
  }
  byId.get('viewStart').classList.add('active');
  const doc = {
    documentElement: { lang: 'en' },
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => { metrics.creates++; return makeEl(tag); },
    createDocumentFragment: () => makeEl('fragment'),
  };
  return { doc, byId, metrics };
}

// 1) Equivalence Verification across all 101 scores & all 5,184 combinations
for (let p = 0; p <= 100; p++) {
  const basePct = baselineEnumeratePercentile(p);
  const optPct = api.getExactPercentile(p);
  assert.ok(Math.abs(basePct - optPct) < 1e-12, `Percentile mismatch at ${p}: ${basePct} vs ${optPct}`);
  assert.equal(api.getVerdict(p, 'en').title, baselineGetVerdictEn(p).title);
  assert.equal(api.getVerdict(p, 'en').color, baselineGetVerdictEn(p).color);
}

// 2) Benchmark A: Score Distribution & Percentile Queries (Cold DP + Steady-State LUT)
const DP_REPS = 300;
const tA0 = performance.now();
let sinkA1 = 0;
for (let i = 0; i < DP_REPS; i++) sinkA1 += baselineEnumeratePercentile(i % 101);
const baseMsA = performance.now() - tA0;

const tA1 = performance.now();
let sinkA2 = 0;
for (let i = 0; i < DP_REPS; i++) sinkA2 += api.computeScoreDistributionDP().percentileLut[i % 101];
const dpBuildMsA = performance.now() - tA1;

const LUT_REPS = 300_000;
const tA2 = performance.now();
let sinkA3 = 0;
for (let i = 0; i < LUT_REPS; i++) sinkA3 += api.getExactPercentile(i % 101);
const lutMsA = performance.now() - tA2;
const lutScaledMs = (lutMsA / LUT_REPS) * DP_REPS;
assert.ok(Math.abs(sinkA1 - sinkA2) < 1e-9);

// 3) Benchmark B: Full 7-Question Quiz + Result DOM Rendering Cycle (2,000 full quizzes)
const QUIZ_CYCLES = 2000;
const baseDom = createBenchDom();
const tB0 = performance.now();
for (let r = 0; r < QUIZ_CYCLES; r++) {
  let totalPts = 0;
  const pickedNotes = [];
  for (let idx = 0; idx < BASELINE_QUESTIONS_EN.length; idx++) {
    const item = BASELINE_QUESTIONS_EN[idx];
    baseDom.byId.get('progFill').style.width = `${Math.round((idx / 7) * 100)}%`;
    baseDom.byId.get('qStep').textContent = `Question ${idx + 1} of 7`;
    baseDom.byId.get('qText').textContent = item.q;
    const optList = baseDom.byId.get('optList');
    optList.innerHTML = '';
    for (let k = 0; k < item.opts.length; k++) {
      const b = baseDom.doc.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn';
      b.textContent = item.opts[k].t;
      b.addEventListener('click', () => { totalPts += item.opts[k].pts; });
      optList.appendChild(b);
    }
    const pick = (r + idx) % item.opts.length;
    totalPts += item.opts[pick].pts;
    pickedNotes.push(item.opts[pick].note);
  }
  const finalPct = Math.max(5, Math.min(100, Math.round((totalPts / 100) * 100)));
  const v = baselineGetVerdictEn(finalPct);
  baseDom.byId.get('scoreRing').textContent = `${finalPct}% NICE`;
  baseDom.byId.get('verdictTitle').textContent = `Alice: ${v.title}`;
  baseDom.byId.get('notesList').innerHTML = pickedNotes.slice(0, 4).map((n) => `<li>✅ ${n}</li>`).join('');
}
const baseMsB = performance.now() - tB0;

const optDom = createBenchDom();
const winMock = { location: { search: '?friend=Bob&nice=72', href: 'https://example.com/' } };
const ui = api.mountQuizUI(optDom.doc, winMock);
const elBtnStart = optDom.byId.get('btnStart');
const elOptList = optDom.byId.get('optList');
const elBtnAgain = optDom.byId.get('btnAgain');
const elNameInput = optDom.byId.get('nameInput');
elNameInput.value = 'Alice';
const tB1 = performance.now();
for (let r = 0; r < QUIZ_CYCLES; r++) {
  elBtnStart.dispatch('click', { target: elBtnStart });
  for (let idx = 0; idx < api.Q_COUNT; idx++) {
    const pick = (r + idx) % api.OPT_COUNTS[idx];
    elOptList.dispatch('click', { target: elOptList.children[pick] });
  }
  elBtnAgain.dispatch('click', { target: elBtnAgain });
}
const optMsB = performance.now() - tB1;

// 4) Benchmark C: Scoring + Verdict + Sanitization + Friend URL Parsing (50,000 iterations)
const BATCH_N = 50_000;
const sampleSearches = [
  '?friend=Alice&nice=88',
  '?friend=SantaClaus&nice=100',
  '?utm_source=x&friend=Bob&nice=42',
  '?friend=Elf99&nice=14',
];
const sampleChoices = [
  [0, 0, 0, 0, 0, 0, 0],
  [1, 2, 1, 1, 0, 1, 2],
  [3, 3, 3, 2, 2, 2, 2],
  [0, 1, 2, 0, 1, 0, 1],
];

const tC0 = performance.now();
let sinkC1 = 0;
for (let i = 0; i < BATCH_N; i++) {
  const f = baselineParseFriend(sampleSearches[i & 3]);
  const r = baselineScoreChoices(sampleChoices[i & 3]);
  sinkC1 += r.finalPct + (f ? f.nice : 0) + r.verdict.title.length;
}
const baseMsC = performance.now() - tC0;

const tC1 = performance.now();
let sinkC2 = 0;
for (let i = 0; i < BATCH_N; i++) {
  const f = api.parseFriendChallenge(sampleSearches[i & 3]);
  const r = api.scoreAnswers(sampleChoices[i & 3], 'en');
  sinkC2 += r.finalPct + (f ? f.nice : 0) + r.verdict.title.length;
}
const optMsC = performance.now() - tC1;
assert.equal(sinkC1, sinkC2, 'Batch checksum mismatch between baseline and optimized');

// 5) Benchmark D: Pure sanitizeName + O(1) getVerdict LUT vs Baseline Regex + Branching (200,000 evals)
const MICRO_N = 200_000;
const sampleNames = ['Alice', 'Santa2026', 'Bob_Smith', 'Chris', 'ElfVIP', 'Guest01', 'Mia', 'Zoe'];
// Warm-up both paths
for (let i = 0; i < 5000; i++) {
  sampleNames[i & 7].trim().replace(/[<>]/g, '').slice(0, 20);
  baselineGetVerdictEn(i % 101);
  api.sanitizeName(sampleNames[i & 7]);
  api.getVerdict(i % 101, 'en');
}
const tD0 = performance.now();
let sinkD1 = 0;
for (let i = 0; i < MICRO_N; i++) {
  const n = sampleNames[i & 7].trim().replace(/[<>]/g, '').slice(0, 20);
  const v = baselineGetVerdictEn(i % 101);
  sinkD1 += n.length + v.title.length;
}
const baseMsD = performance.now() - tD0;

const tD1 = performance.now();
let sinkD2 = 0;
for (let i = 0; i < MICRO_N; i++) {
  const n = api.sanitizeName(sampleNames[i & 7]);
  const v = api.getVerdict(i % 101, 'en');
  sinkD2 += n.length + v.title.length;
}
const optMsD = performance.now() - tD1;
assert.equal(sinkD1, sinkD2, 'Microbenchmark checksum mismatch');

// 6) Verify Certificate Offscreen Canvas Caching Allocation Reduction (500 repeat exports)
const CERT_REPS = 500;
const optCertDom = createBenchDom();
const certOps = { canvases: 0, gradients: 0, strokeRects: 0, drawImages: 0 };
const origCreate = optCertDom.doc.createElement;
optCertDom.doc.createElement = (tag) => {
  if (tag === 'canvas') {
    certOps.canvases++;
    const ctx = {
      fillStyle: '', strokeStyle: '', lineWidth: 0, font: '', textAlign: '',
      createLinearGradient() { certOps.gradients++; return { addColorStop() {} }; },
      fillRect() {},
      strokeRect() { certOps.strokeRects++; },
      drawImage() { certOps.drawImages++; },
      fillText() {},
    };
    return { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,OK' };
  }
  if (tag === 'a') return { download: '', href: '', click() {} };
  return origCreate(tag);
};
const certUi = api.mountQuizUI(optCertDom.doc, { location: { search: '', href: 'https://example.com/' } });
certUi.session._startMut('Alice');
for (let q = 0; q < api.Q_COUNT; q++) certUi.session._answerMut(0);
const elBtnCert = optCertDom.byId.get('btnDownloadCert');
for (let i = 0; i < CERT_REPS; i++) elBtnCert.dispatch('click', { target: elBtnCert });
assert.equal(certOps.canvases, 2, 'Expected exactly 2 pooled canvases (bg + out) across 500 exports');
assert.equal(certOps.gradients, 1, 'Expected static gradient drawn once across 500 exports');
assert.equal(certOps.strokeRects, 2, 'Expected static borders drawn once across 500 exports');

// Report exact numbers
const speedDpCold = baseMsA / dpBuildMsA;
const speedLut = baseMsA / lutScaledMs;
const speedDom = baseMsB / optMsB;
const speedBatch = baseMsC / optMsC;
const speedMicro = baseMsD / optMsD;

console.log('=== Nice or Naughty Test — Reproducible Hot-Path Benchmarks ===');
console.log(`[A1] Score Distribution (Cold DP vs Naive 5184-path enum, ${DP_REPS} runs):`);
console.log(`     baseline=${baseMsA.toFixed(2)}ms  dp=${dpBuildMsA.toFixed(2)}ms  speedup=${speedDpCold.toFixed(1)}x`);
console.log(`[A2] Exact Percentile Query (Precomputed O(1) LUT vs Naive enum, normalized to ${DP_REPS} queries):`);
console.log(`     baseline=${baseMsA.toFixed(2)}ms  lut=${lutScaledMs.toFixed(4)}ms  speedup=${speedLut.toFixed(0)}x  (sink=${sinkA3.toFixed(1)})`);
console.log(`[B]  Full 7-Q Quiz + Result DOM Render (${QUIZ_CYCLES} cycles):`);
console.log(`     baseline=${baseMsB.toFixed(2)}ms (creates=${baseDom.metrics.creates}, listeners=${baseDom.metrics.listeners}, innerHTML=${baseDom.metrics.innerHtmlSets})`);
console.log(`     pooled  =${optMsB.toFixed(2)}ms (creates=${optDom.metrics.creates}, listeners=${optDom.metrics.listeners}, innerHTML=${optDom.metrics.innerHtmlSets})`);
console.log(`     speedup =${speedDom.toFixed(1)}x`);
console.log(`[C]  URL Parse + Sanitize + Score + Verdict Batch (${BATCH_N} evals):`);
console.log(`     baseline=${baseMsC.toFixed(2)}ms  optimized=${optMsC.toFixed(2)}ms  speedup=${speedBatch.toFixed(1)}x`);
console.log(`[D]  Zero-Alloc ASCII sanitizeName + O(1) VERDICT_IDX_LUT (${MICRO_N} evals):`);
console.log(`     baseline=${baseMsD.toFixed(2)}ms  optimized=${optMsD.toFixed(2)}ms  speedup=${speedMicro.toFixed(1)}x`);
console.log(`[E]  Certificate Canvas Pooling (${CERT_REPS} exports):`);
console.log(`     canvases=${certOps.canvases} (vs ${CERT_REPS} uncached = ${CERT_REPS / certOps.canvases}x fewer), gradients=${certOps.gradients} (vs ${CERT_REPS})`);
