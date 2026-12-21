import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../app.js';
import { KEY as INDEXNOW_KEY, buildIndexNowPayload } from '../scripts/indexnow-submit.mjs';

const api = globalThis.NiceOrNaughty;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Deterministic Mulberry32 PRNG (zero dependencies)
function createRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(lo, hi) {
      return lo + Math.floor(this.next() * (hi - lo + 1));
    },
    pick(arr) {
      return arr[this.int(0, arr.length - 1)];
    },
  };
}

// Generic shrinking property runner
function shrinkValue(val) {
  const cands = [];
  if (typeof val === 'string') {
    if (val.length > 0) {
      cands.push('');
      cands.push(val.slice(0, Math.floor(val.length / 2)));
      cands.push(val.slice(1));
      cands.push(val.slice(0, -1));
    }
  } else if (typeof val === 'number' && Number.isFinite(val) && val !== 0) {
    cands.push(0);
    if (val < 0) cands.push(-val);
    cands.push(Math.trunc(val / 2));
  } else if (Array.isArray(val) && val.length > 0) {
    cands.push([]);
    cands.push(val.slice(0, Math.floor(val.length / 2)));
    cands.push(val.slice(0, -1));
  }
  return cands;
}

function forAll(label, seed, trials, gen, prop, customShrink = shrinkValue) {
  const rng = createRng(seed);
  for (let t = 0; t < trials; t++) {
    const sample = gen(rng, t);
    try {
      prop(sample);
    } catch (err) {
      let minimal = sample;
      let shrunk = true;
      for (let round = 0; round < 32 && shrunk; round++) {
        shrunk = false;
        for (const cand of customShrink(minimal)) {
          try {
            prop(cand);
          } catch {
            minimal = cand;
            shrunk = true;
            break;
          }
        }
      }
      throw new Error(
        `Property "${label}" failed at trial ${t} (seed=${seed}). Minimal counterexample: ${JSON.stringify(minimal)} -> ${err.message}`,
      );
    }
  }
}

const CHAR_POOL = [
  'a', 'Z', '0', ' ', '\t', '\n', '\r', '\0', '\x1f', '\x7f',
  '<', '>', '&', '=', '?', '#', '%', '+', '"', "'", '/', '\\',
  '你', '好', '🎅', '🎄', '😈', '\uD83C', '\uDF85', '\u202E', '\u2066', '\uFEFF',
];

function genWildString(rng, maxLen = 40) {
  const n = rng.int(0, maxLen);
  let s = '';
  for (let i = 0; i < n; i++) s += rng.pick(CHAR_POOL);
  return s;
}

function hasUnpairedSurrogate(str) {
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF) {
      const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (next < 0xDC00 || next > 0xDFFF) return true;
      i++;
    } else if (c >= 0xDC00 && c <= 0xDFFF) {
      return true;
    }
  }
  return false;
}

test('P1: sanitizeName enforces length, surrogate safety, URI encodability, XSS/bidi/control stripping & idempotence', () => {
  // Explicit historical counterexample: 19 ASCII + 2-unit emoji split at index 20
  const surrogateEdge = 'a'.repeat(19) + '🎅';
  const cleanedEdge = api.sanitizeName(surrogateEdge);
  assert.equal(cleanedEdge, 'a'.repeat(19));
  assert.doesNotThrow(() => encodeURIComponent(cleanedEdge));

  // Explicit whitespace/control/bidi/HTML counterexamples
  assert.equal(api.sanitizeName('   \t\n  '), '');
  assert.equal(api.sanitizeName('<b>Alice\u202E\x00</b>'), 'bAlice/b');
  assert.equal(api.sanitizeName('\uD83Csolo\uDF85'), 'solo');
  assert.equal(api.sanitizeName(null), '');
  assert.equal(api.sanitizeName(undefined), '');
  assert.equal(api.sanitizeName(12345), '');

  forAll('sanitizeName invariants', 202601, 2000, (rng) => genWildString(rng, 48), (raw) => {
    const out = api.sanitizeName(raw);
    assert.ok(out.length <= api.MAX_NAME_LEN, `length ${out.length} > ${api.MAX_NAME_LEN}`);
    assert.equal(out, out.trim(), 'must be trimmed');
    assert.ok(!/[<>]/.test(out), 'must strip angle brackets');
    assert.ok(!/[\x00-\x1F\x7F-\x9F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/.test(out), 'must strip controls/bidi');
    assert.ok(!hasUnpairedSurrogate(out), 'must never emit unpaired surrogate');
    assert.doesNotThrow(() => encodeURIComponent(out), 'must always be URI-encodable');
    assert.equal(api.sanitizeName(out), out, 'must be idempotent');
  });
});

test('P2: parseNiceScore is bijective on canonical 0..100 and rejects all malformed inputs', () => {
  for (let n = 0; n <= 100; n++) {
    assert.equal(api.parseNiceScore(String(n)), n);
    assert.equal(api.parseNiceScore(n), n);
  }
  const bad = [
    '', ' ', '-1', '-0', '+50', '101', '999', '00', '07', '010', '50abc', '0x10', '88.0', '88.9',
    '88<script>', ' 88', '88 ', 'NaN', 'Infinity', null, undefined, {}, [], -1, 101, 50.5, NaN, Infinity, -Infinity,
  ];
  for (const b of bad) assert.equal(api.parseNiceScore(b), null, `expected null for ${String(b)}`);

  forAll('parseNiceScore random strings', 202602, 1500, (rng) => genWildString(rng, 8), (s) => {
    const res = api.parseNiceScore(s);
    if (res !== null) {
      assert.ok(Number.isInteger(res) && res >= 0 && res <= 100);
      assert.equal(String(res), s, 'accepted string must be canonical decimal');
    }
  });
});

test('P3: buildShareUrl -> parseFriendChallenge round-trip & malformed query safety', () => {
  // Explicit historical counterexamples
  assert.equal(api.parseFriendChallenge('?friend=%20%20%20&nice=80'), null);
  assert.equal(api.parseFriendChallenge('?friend=Alice&nice=50abc'), null);
  assert.equal(api.parseFriendChallenge('?friend=Alice&nice=0x10'), null);
  assert.equal(api.parseFriendChallenge('?friend=%E0%A4%A&nice=80'), null);
  assert.equal(api.parseFriendChallenge('?friend=Alice'), null);
  assert.equal(api.parseFriendChallenge('?nice=80'), null);
  assert.deepEqual(api.parseFriendChallenge('?utm=1&friend=Santa+Claus&nice=100'), { name: 'Santa Claus', nice: 100 });

  const langs = ['en', 'zh-CN', 'zh', 'ja', 'es', 'pt', ''];
  forAll('share URL round-trip', 202603, 1500, (rng) => ({
    base: rng.pick([
      'https://acfun233333-boop.github.io/nice-or-naughty-test/',
      'https://acfun233333-boop.github.io/nice-or-naughty-test/zh/?old=1#hash',
      'file:///C:/site/index.html?x=1',
    ]),
    name: genWildString(rng, 35),
    pct: rng.int(-20, 130),
    lang: rng.pick(langs),
  }), ({ base, name, pct, lang }) => {
    const url = api.buildShareUrl(base, name, pct, lang);
    assert.ok(!url.startsWith('null/'), 'never produce null/ origin');
    const qIdx = url.indexOf('?');
    assert.ok(qIdx >= 0);
    const parsed = api.parseFriendChallenge(url.slice(qIdx));
    assert.ok(parsed !== null, `round-trip failed for url=${url}`);
    const k = api.resolveLang(lang);
    const clean = api.sanitizeName(name);
    const expectedName = (!clean || clean === 'You' || clean === '你') ? api.LOCALES[k].fallbackFriend : clean;
    assert.equal(parsed.name, expectedName);
    assert.equal(parsed.nice, api.clampPct(pct));
  });
});

test('P4: Score bounds, monotonicity, NaN/Infinity safety, and exhaustive 5,184-path verification', () => {
  // Edge values
  assert.equal(api.computeScore(NaN), 5);
  assert.equal(api.computeScore(-Infinity), 5);
  assert.equal(api.computeScore(Infinity), 100);
  assert.equal(api.computeScore(-1e9), 5);
  assert.equal(api.computeScore(0), 5);
  assert.equal(api.computeScore(1e9), 100);
  assert.equal(api.getVerdict(NaN, 'en').tier, 4);
  assert.equal(api.getVerdict(Infinity, 'zh').tier, 0);

  // Monotonicity across integer domain [-50..150]
  for (let x = -50; x < 150; x++) {
    assert.ok(api.computeScore(x) <= api.computeScore(x + 1));
    assert.ok(api.getVerdict(x, 'en').tier >= api.getVerdict(x + 1, 'en').tier);
    assert.ok(api.getVerdict(x, 'zh').tier >= api.getVerdict(x + 1, 'zh').tier);
    assert.equal(api.getVerdict(x, 'en').tier, api.getVerdict(x, 'zh').tier);
    assert.equal(api.getVerdict(x, 'en').color, api.getVerdict(x, 'zh').color);
  }

  // Exhaustive enumeration over all 5,184 answer vectors vs DP counts
  const bruteCounts = new Int32Array(101);
  const tiersSeen = new Set();
  let total = 0;
  const rows = api.POINT_ROWS;
  for (let a = 0; a < rows[0].length; a++)
    for (let b = 0; b < rows[1].length; b++)
      for (let c = 0; c < rows[2].length; c++)
        for (let d = 0; d < rows[3].length; d++)
          for (let e = 0; e < rows[4].length; e++)
            for (let f = 0; f < rows[5].length; f++)
              for (let g = 0; g < rows[6].length; g++) {
                const res = api.scoreAnswers([a, b, c, d, e, f, g], 'en');
                assert.equal(res.totalPts, res.finalPct);
                assert.ok(res.finalPct >= api.MIN_POSSIBLE_PTS && res.finalPct <= api.MAX_POSSIBLE_PTS);
                bruteCounts[res.finalPct]++;
                tiersSeen.add(res.verdict.tier);
                total++;
              }
  assert.equal(total, 5184);
  assert.equal(api.SCORE_DIST.totalPaths, 5184);
  assert.equal(tiersSeen.size, 5, 'all 5 North Pole tiers must be reachable');
  for (let s = 0; s <= 100; s++) {
    assert.equal(api.SCORE_DIST.counts[s], bruteCounts[s], `DP count mismatch at score ${s}`);
  }
});

test('P5: DP distribution matches brute-force on random synthetic point matrices & percentile monotonicity', () => {
  for (let s = 0; s < 100; s++) {
    assert.ok(api.getExactPercentile(s) <= api.getExactPercentile(s + 1));
  }
  assert.equal(api.getExactPercentile(0), 0);
  assert.equal(api.getExactPercentile(100), 100);

  forAll('DP vs brute force', 202605, 100, (rng) => {
    const q = rng.int(1, 5);
    const mat = [];
    for (let i = 0; i < q; i++) {
      const k = rng.int(2, 4);
      const row = [];
      for (let j = 0; j < k; j++) row.push(rng.int(0, 15));
      mat.push(row);
    }
    return mat;
  }, (mat) => {
    const dp = api.computeScoreDistributionDP(mat);
    const brute = new Map();
    const walk = (i, sum) => {
      if (i === mat.length) { brute.set(sum, (brute.get(sum) || 0) + 1); return; }
      for (const pts of mat[i]) walk(i + 1, sum + pts);
    };
    walk(0, 0);
    let sumWays = 0;
    for (let s = 0; s < dp.counts.length; s++) {
      assert.equal(dp.counts[s], brute.get(s) || 0);
      sumWays += dp.counts[s];
    }
    assert.equal(sumWays, dp.totalPaths);
  });
});

test('P6: compareScores antisymmetry, triangle conservation & tie reflexivity', () => {
  const shrinkPair = ([a, b]) => [
    ...shrinkValue(a).map((x) => [x, b]),
    ...shrinkValue(b).map((y) => [a, y]),
  ];
  forAll('compareScores algebra', 202606, 1000, (rng) => [rng.int(-30, 130), rng.int(-30, 130)], ([a, b]) => {
    const ab = api.compareScores(a, b);
    const ba = api.compareScores(b, a);
    assert.equal(ab.delta + ba.delta, 0);
    assert.equal(ab.absDelta, ba.absDelta);
    assert.equal(ab.absDelta, Math.abs(ab.delta));
    assert.ok(!Object.is(ab.delta, -0), 'delta must never be -0');
    if (ab.outcome === 'win') assert.equal(ba.outcome, 'lose');
    else if (ab.outcome === 'lose') assert.equal(ba.outcome, 'win');
    else assert.equal(ba.outcome, 'tie');
    const aa = api.compareScores(a, a);
    assert.equal(aa.delta, 0);
    assert.equal(aa.outcome, 'tie');
  }, shrinkPair);
});

test('P7: Quiz FSM safety under arbitrary fuzz sequences (no over-answering, out-of-bounds, or stale state)', () => {
  forAll('FSM fuzzing', 202607, 400, (rng) => {
    const ops = [];
    const n = rng.int(5, 30);
    for (let i = 0; i < n; i++) {
      const kind = rng.pick(['start', 'answer', 'answer', 'answer', 'reset']);
      ops.push({
        kind,
        name: genWildString(rng, 25),
        opt: rng.pick([-2, -1, 0, 1, 2, 3, 4, 99, 1.5, NaN, '0', null]),
      });
    }
    return { lang: rng.pick(['en', 'zh-CN']), ops };
  }, ({ lang, ops }) => {
    const session = api.createQuizSession(lang);
    for (const op of ops) {
      if (op.kind === 'start') {
        const s = session.start(op.name);
        assert.equal(s.state, 'quiz');
        assert.equal(s.idx, 0);
        assert.equal(s.totalPts, 0);
        assert.equal(s.finalPct, 0);
        assert.equal(s.verdict, null);
      } else if (op.kind === 'answer') {
        const before = session.getState();
        const res = session.answer(op.opt);
        const after = session.getState();
        const valid = before.state === 'quiz' && before.idx < api.Q_COUNT &&
          Number.isInteger(op.opt) && op.opt >= 0 && op.opt < api.OPT_COUNTS[before.idx];
        if (!valid) {
          assert.equal(res, null);
          assert.deepEqual(after, before);
        } else {
          assert.ok(res !== null);
          assert.equal(after.idx, before.idx + 1);
          assert.equal(after.choices.length, after.idx);
          assert.equal(after.notes.length, after.idx);
          // Mutate returned snapshot to confirm defensive isolation
          res.notes.push('TAMPERED');
          assert.equal(session.getState().notes.length, after.idx);
        }
      } else {
        const s = session.reset();
        assert.equal(s.state, 'start');
        assert.equal(s.idx, 0);
        assert.equal(s.totalPts, 0);
        assert.equal(s.finalPct, 0);
        assert.equal(s.verdict, null);
        assert.equal(s.notes.length, 0);
      }
      const cur = session.getState();
      assert.ok(['start', 'quiz', 'result'].includes(cur.state));
      assert.ok(cur.idx >= 0 && cur.idx <= api.Q_COUNT);
      assert.ok(cur.progressPct >= 0 && cur.progressPct <= 100);
      if (cur.state === 'result') {
        assert.equal(cur.idx, api.Q_COUNT);
        assert.ok(cur.finalPct >= api.MIN_POSSIBLE_PTS && cur.finalPct <= api.MAX_POSSIBLE_PTS);
        assert.ok(cur.verdict !== null);
        // Over-answering after completion must be rejected cleanly
        assert.equal(session.answer(0), null);
      }
    }
  });
});

test('P8: Certificate geometry containment, non-destructive title labels, and safe filenames', () => {
  forAll('certificate spec invariants', 202608, 600, (rng) => ({
    name: genWildString(rng, 30),
    pct: rng.pick([NaN, -10, 0, 5, 24, 25, 47, 48, 49, 50, 69, 70, 87, 88, 100, 150, Infinity]),
    lang: rng.pick(['en', 'zh-CN', 'ja']),
    url: rng.pick([
      'https://acfun233333-boop.github.io/nice-or-naughty-test/?friend=Secret&nice=99#top',
      'https://acfun233333-boop.github.io/nice-or-naughty-test/zh/',
    ]),
  }), ({ name, pct, lang, url }) => {
    const spec = api.getCertificateSpec(name, pct, lang, url);
    assert.equal(spec.width, 840);
    assert.equal(spec.height, 460);
    // Border containment
    assert.ok(spec.outerBorder.x > 0 && spec.outerBorder.x + spec.outerBorder.w < spec.width);
    assert.ok(spec.outerBorder.y > 0 && spec.outerBorder.y + spec.outerBorder.h < spec.height);
    assert.ok(spec.innerBorder.x > spec.outerBorder.x);
    assert.ok(spec.innerBorder.x + spec.innerBorder.w < spec.outerBorder.x + spec.outerBorder.w);
    // Horizontal text band strictly inside inner border
    const leftEdge = spec.centerX - spec.maxTextWidth / 2;
    const rightEdge = spec.centerX + spec.maxTextWidth / 2;
    assert.ok(leftEdge > spec.innerBorder.x && rightEdge < spec.innerBorder.x + spec.innerBorder.w);
    // Vertical ordering strictly inside inner border
    for (let i = 0; i < spec.lines.length; i++) {
      const y = spec.lines[i].y;
      assert.ok(y > spec.innerBorder.y && y < spec.innerBorder.y + spec.innerBorder.h);
      if (i > 0) assert.ok(y > spec.lines[i - 1].y);
    }
    // Non-empty intact verdict label (no leading word loss)
    const v = api.getVerdict(pct, lang);
    assert.equal(spec.lines[3].text, v.label);
    // Safe filename and stripped query URL
    assert.match(spec.filename, /^nice-or-naughty-2026-(100|[1-9]?\d)\.png$/);
    assert.ok(!spec.lines[5].text.includes('?') && !spec.lines[5].text.includes('#'));
  });
});

test('P9: Pooled DOM UI is XSS-free, preserves JA button label on copy, and safely skips non-quiz pages', async () => {
  // Non-quiz page (like terms.html) must safely return null
  const nonQuizDoc = { getElementById: () => null, addEventListener() {} };
  const nonQuizWin = { location: { pathname: '/nice-or-naughty-test/terms.html' } };
  assert.equal(api.mountQuizUI(nonQuizDoc, nonQuizWin), null);
  assert.doesNotThrow(() => api.bindMatrixAnalytics(nonQuizDoc, nonQuizWin));

  // Quiz page with lang="ja" + friend banner + XSS-free notes check
  let innerHtmlTouches = 0;
  function makeNode(tag, id = '') {
    const classes = new Set();
    const handlers = new Map();
    return {
      tagName: tag.toUpperCase(), id, className: '', type: '', value: '', hidden: false, dataset: {}, style: {}, children: [],
      _text: '',
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
      get textContent() { return this._text; },
      set textContent(v) { this._text = String(v); if (!v) this.children.length = 0; },
      set innerHTML(_v) { innerHtmlTouches++; },
      appendChild(child) {
        if (child.tagName === 'FRAGMENT') { this.children.push(...child.children); child.children.length = 0; }
        else this.children.push(child);
        return child;
      },
      addEventListener(t, fn) { if (!handlers.has(t)) handlers.set(t, []); handlers.get(t).push(fn); },
      fire(t, e) { for (const fn of handlers.get(t) || []) fn(e); },
      closest(sel) { return sel === 'button.opt-btn' && this.className === 'opt-btn' ? this : null; },
    };
  }
  const byId = new Map();
  for (const id of ['friendBanner', 'viewStart', 'viewQuiz', 'viewResult', 'nameInput', 'btnStart',
    'progFill', 'qStep', 'qText', 'optList', 'scoreRing', 'verdictTitle', 'compareBox', 'notesList',
    'btnCopyLink', 'btnDownloadCert', 'btnAgain']) byId.set(id, makeNode('div', id));
  byId.get('viewStart').classList.add('active');
  byId.get('btnCopyLink').textContent = '🔗 友達と比較リンクをコピー';
  byId.get('nameInput').value = '<img src=x onerror=alert(1)>';

  let copiedText = '';
  let scheduledCb = null;
  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;
  globalThis.setTimeout = (fn) => { scheduledCb = fn; return 999; };
  globalThis.clearTimeout = () => {};
  try {
    const doc = {
      documentElement: { lang: 'ja' },
      getElementById: (id) => byId.get(id) || null,
      createElement: (tag) => makeNode(tag),
      createDocumentFragment: () => makeNode('fragment'),
    };
    const win = {
      location: { search: '?friend=Kenji&nice=70', href: 'https://acfun233333-boop.github.io/nice-or-naughty-test/ja/' },
      navigator: { clipboard: { writeText: (s) => { copiedText = s; return Promise.resolve(); } } },
    };
    api.mountQuizUI(doc, win);
    assert.ok(byId.get('friendBanner').classList.contains('show'));
    byId.get('btnStart').fire('click', {});
    for (let q = 0; q < api.Q_COUNT; q++) {
      byId.get('optList').fire('click', { target: byId.get('optList').children[0] });
    }
    assert.ok(byId.get('viewResult').classList.contains('active'));
    assert.equal(innerHtmlTouches, 0, 'mountQuizUI must NEVER write innerHTML');
    assert.equal(byId.get('notesList').children.length, 4);
    assert.ok(!byId.get('verdictTitle').textContent.includes('<'));

    byId.get('btnCopyLink').fire('click', {});
    await Promise.resolve();
    assert.ok(copiedText.includes('nice=100'));
    assert.equal(byId.get('btnCopyLink').textContent, '✅ Challenge Link Copied!');
    assert.ok(typeof scheduledCb === 'function');
    scheduledCb();
    assert.equal(byId.get('btnCopyLink').textContent, '🔗 友達と比較リンクをコピー', 'must restore localized JA button label');
  } finally {
    globalThis.setTimeout = origSetTimeout;
    globalThis.clearTimeout = origClearTimeout;
  }
});

test('P10: classifyAnalyticsEvent respects cross-site links, share priority, and 4000ms debounce', () => {
  // Cross-site link fires matrix_cross_click
  const cross = api.classifyAnalyticsEvent({
    kind: 'link', href: 'https://acfun233333-boop.github.io/snowman-smash/', isMatrixLink: true, text: 'Snowman',
  }, 'nice-or-naughty-test', 1000, 0);
  assert.equal(cross.name, 'matrix_cross_click');
  assert.equal(cross.params.target_site, 'snowman-smash');

  // Same-site non-matrix link returns null
  assert.equal(api.classifyAnalyticsEvent({
    kind: 'link', href: 'https://acfun233333-boop.github.io/nice-or-naughty-test/zh/', isMatrixLink: false, text: 'ZH',
  }, 'nice-or-naughty-test', 1000, 0), null);

  // Share button bypasses 4000ms debounce
  const share = api.classifyAnalyticsEvent({ kind: 'button', id: 'btnDownloadCert', text: 'PNG' }, 'nice-or-naughty-test', 100, 50);
  assert.equal(share.name, 'share_or_download');

  // Regular button respects 4000ms debounce
  forAll('GA debounce', 202610, 500, (rng) => ({ last: rng.int(0, 50000), dt: rng.int(0, 8000) }), ({ last, dt }) => {
    const res = api.classifyAnalyticsEvent({ kind: 'button', id: 'btnStart', text: 'Go' }, 'nice-or-naughty-test', last + dt, last);
    if (dt > 4000) {
      assert.equal(res.name, 'tool_use');
      assert.equal(res.nextToolTs, last + dt);
    } else {
      assert.equal(res, null);
    }
  });
});

test('P11: scripts/indexnow-submit.mjs validates sitemap, deduplicates, enforces same-host & matches key file', () => {
  const realKey = fs.readFileSync(path.join(ROOT, `${INDEXNOW_KEY}.txt`), 'utf8').trim();
  assert.equal(realKey, INDEXNOW_KEY);
  const realSitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const payload = buildIndexNowPayload(realSitemap);
  assert.equal(payload.host, 'acfun233333-boop.github.io');
  assert.equal(payload.keyLocation, `https://acfun233333-boop.github.io/nice-or-naughty-test/${INDEXNOW_KEY}.txt`);
  assert.equal(payload.urlList.length, 7);
  assert.equal(new Set(payload.urlList).size, payload.urlList.length);

  // Deduplication
  const dup = buildIndexNowPayload('<urlset><loc>https://a.example/x</loc><loc>https://a.example/x</loc></urlset>');
  assert.equal(dup.urlList.length, 1);

  // Rejects mixed hosts, bad protocols, empty sitemap, invalid keys
  assert.throws(() => buildIndexNowPayload('<urlset><loc>https://a.example/1</loc><loc>https://b.example/2</loc></urlset>'), /Cross-host/);
  assert.throws(() => buildIndexNowPayload('<urlset><loc>javascript:alert(1)</loc></urlset>'), /Unsupported protocol/);
  assert.throws(() => buildIndexNowPayload('<urlset></urlset>'), /Invalid sitemap URL count/);
  assert.throws(() => buildIndexNowPayload(realSitemap, 'bad'), /Invalid IndexNow key/);
});

test('P12: All SEO/i18n HTML pages preserve H1, ads, relative paths, deduplication & rel=noopener noreferrer', () => {
  const quizPages = ['index.html', 'zh/index.html', 'es/index.html', 'ja/index.html', 'pt/index.html'];
  const allPages = [...quizPages, 'about.html', 'privacy.html', 'terms.html'];

  for (const rel of allPages) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing preserved HTML page: ${rel}`);
    const html = fs.readFileSync(full, 'utf8');
    // Static H1 preserved and never Loading...
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    assert.ok(h1 && h1[1].trim().length > 0 && !/loading/i.test(h1[1]), `Invalid static H1 in ${rel}`);
    // No duplicated inline matrix blocks left behind
    assert.ok(!html.includes('data-matrix-css="1"'), `Duplicated inline CSS still in ${rel}`);
    assert.ok(!html.includes('data-matrix-ga="1"'), `Duplicated inline GA still in ${rel}`);
    // All target=_blank links must have both noopener and noreferrer
    for (const m of html.matchAll(/<a\b[^>]*target\s*=\s*['"]_blank['"][^>]*>/gi)) {
      const relAttr = m[0].match(/rel\s*=\s*['"]([^'"]*)['"]/i);
      const tokens = new Set((relAttr ? relAttr[1] : '').toLowerCase().split(/\s+/));
      assert.ok(tokens.has('noopener') && tokens.has('noreferrer'), `Unsafe target=_blank in ${rel}: ${m[0]}`);
    }
    // Every local href/src must resolve to an existing file
    for (const m of html.matchAll(/(?:href|src)\s*=\s*['"]([^'"#?]+)['"]/gi)) {
      const u = m[1];
      if (/^(https?:|mailto:|data:)/i.test(u)) continue;
      assert.ok(fs.existsSync(path.resolve(path.dirname(full), u)), `Broken local path in ${rel}: ${u}`);
    }
  }
  // All 5 quiz pages must preserve Adsterra ad slots and external app.js/style.css
  for (const rel of quizPages) {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const prefix = rel.includes('/') ? '../' : '';
    assert.ok(html.includes(`href="${prefix}style.css"`), `Missing stylesheet in ${rel}`);
    assert.ok(html.includes(`src="${prefix}app.js"`), `Missing app.js in ${rel}`);
    assert.ok(html.includes('1bdbbdad6a2acc6546c24332c0c0223d'), `Missing Adsterra slot 1 in ${rel}`);
    assert.ok(html.includes('58e7ec0127e7b1b1457c7a83a70e2176'), `Missing Adsterra slot 2 in ${rel}`);
  }
  // Verification & SEO root files strictly preserved
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', '.nojekyll', 'google3d7322812dec8cd5.html', `${INDEXNOW_KEY}.txt`]) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `Missing verification/SEO file: ${f}`);
  }
});
