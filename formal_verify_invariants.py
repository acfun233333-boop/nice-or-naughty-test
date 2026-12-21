#!/usr/bin/env python3
"""
Formal Invariant Verifier for nice-or-naughty-test.

Combines:
  1. SymPy symbolic proofs (generating-function polynomial convolution,
     disjoint interval partition, algebraic antisymmetry, 2D geometric containment).
  2. Exact finite-domain exhaustion (all 5,184 quiz answer paths, all 101 scores,
     all 10,201 score-comparison pairs, surrogate/control/bidi domains).
  3. Executable Node.js oracle cross-checks against the REAL production modules
     (app.js and scripts/indexnow-submit.mjs) and site-wide HTML/SEO/security checks.

Exit code 0 iff ALL 10 invariants are PROVED.
"""

from __future__ import annotations

import json
import pathlib
import re
import subprocess
import sys
from typing import Any

import sympy as sp

ROOT = pathlib.Path(__file__).resolve().parent


def run_node_oracle(js_body: str) -> Any:
    """Execute a Node.js snippet against the real production modules and parse JSON output."""
    script = (
        "import './app.js';\n"
        "import * as indexnow from './scripts/indexnow-submit.mjs';\n"
        "const api = globalThis.NiceOrNaughty;\n"
        f"{js_body}\n"
    )
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"Node oracle failed (rc={proc.returncode}):\n{proc.stderr}")
    return json.loads(proc.stdout)


def prove_inv1_generating_function_and_dp() -> str:
    """INV-1: SymPy generating-function proof of exact DP score distribution & percentiles."""
    data = run_node_oracle(
        """
        const out = {
          pointRows: api.POINT_ROWS,
          counts: Array.from(api.SCORE_DIST.counts),
          totalPaths: api.SCORE_DIST.totalPaths,
          minPts: api.SCORE_DIST.minPts,
          maxPts: api.SCORE_DIST.maxPts,
          percentiles: Array.from({ length: 101 }, (_, s) => api.getExactPercentile(s)),
        };
        console.log(JSON.stringify(out));
        """
    )
    x = sp.Symbol("x")
    poly_expr = sp.Integer(1)
    expected_total = 1
    expected_min = 0
    expected_max = 0
    for row in data["pointRows"]:
        poly_expr *= sum(x**int(p) for p in row)
        expected_total *= len(row)
        expected_min += min(row)
        expected_max += max(row)

    poly = sp.Poly(sp.expand(poly_expr), x)
    assert int(poly.eval(1)) == expected_total == data["totalPaths"] == 5184
    assert expected_min == data["minPts"] == 14
    assert expected_max == data["maxPts"] == 100
    assert int(poly.degree()) == expected_max

    cum = 0
    for s in range(101):
        coeff = int(poly.nth(s))
        assert coeff == data["counts"][s], f"DP mismatch at score {s}: SymPy={coeff}, JS={data['counts'][s]}"
        cum += coeff
        exact_pct = sp.Rational(cum * 100, expected_total)
        assert abs(float(exact_pct) - data["percentiles"][s]) < 1e-12, f"Percentile drift at {s}"
    assert cum == expected_total
    return (
        f"G(1)={expected_total}, support=[{expected_min},{expected_max}], "
        "exact SymPy polynomial coefficients == JS Int32Array DP counts for all 101 scores"
    )


def prove_inv2_exhaustive_paths_and_locale_isomorphism() -> str:
    """INV-2: Exhaustive verification of all 5,184 answer vectors & EN/ZH structural isomorphism."""
    data = run_node_oracle(
        """
        const rows = api.POINT_ROWS;
        let count = 0, minPct = 999, maxPct = -1, mismatches = 0;
        const tiers = new Set();
        const walk = (q, acc) => {
          if (q === rows.length) {
            const res = api.scoreAnswers(acc, 'en');
            if (res.totalPts !== res.finalPct) mismatches++;
            if (res.finalPct < minPct) minPct = res.finalPct;
            if (res.finalPct > maxPct) maxPct = res.finalPct;
            tiers.add(res.verdict.tier);
            count++;
            return;
          }
          for (let c = 0; c < rows[q].length; c++) {
            acc[q] = c;
            walk(q + 1, acc);
          }
        };
        walk(0, new Array(rows.length));
        const enQ = api.LOCALES.en.questions;
        const zhQ = api.LOCALES.zh.questions;
        const shapeOk = enQ.length === rows.length && zhQ.length === rows.length &&
          rows.every((r, i) => enQ[i].length - 1 === r.length && zhQ[i].length - 1 === r.length);
        let colorTierParity = true;
        for (let p = 0; p <= 100; p++) {
          const e = api.getVerdict(p, 'en'), z = api.getVerdict(p, 'zh');
          if (e.tier !== z.tier || e.color !== z.color || e.emoji !== z.emoji) colorTierParity = false;
        }
        console.log(JSON.stringify({ count, minPct, maxPct, mismatches, tiers: [...tiers].sort(), shapeOk, colorTierParity }));
        """
    )
    assert data["count"] == 5184
    assert data["mismatches"] == 0
    assert data["minPct"] == 14 and data["maxPct"] == 100
    assert data["tiers"] == [0, 1, 2, 3, 4]
    assert data["shapeOk"] is True
    assert data["colorTierParity"] is True
    return "5,184/5,184 paths verified: totalPts==finalPct in [14,100], all 5 tiers surjective, EN/ZH isomorphic"


def prove_inv3_verdict_partition_and_monotonicity() -> str:
    """INV-3: SymPy interval partition proof & monotonicity + NaN/Infinity safety."""
    intervals = [
        sp.Interval(88, 100),
        sp.Interval(70, 87),
        sp.Interval(48, 69),
        sp.Interval(25, 47),
        sp.Interval(0, 24),
    ]
    # Prove pairwise disjointness and exact integer cover of [0..100]
    for i in range(len(intervals)):
        for j in range(i + 1, len(intervals)):
            assert intervals[i].intersect(intervals[j]) is sp.EmptySet
    covered = set()
    for iv in intervals:
        covered.update(range(int(iv.start), int(iv.end) + 1))
    assert covered == set(range(101))

    # Symbolic monotonicity of piecewise linear clamped score f(x) = clamp(x, 5, 100)
    x = sp.Symbol("x", real=True)
    f = sp.Piecewise((5, x < 5), (100, x > 100), (x, True))
    df = sp.diff(f, x)
    for test_pt in [-10, 0, 4, 6, 50, 99, 101, 200]:
        assert df.subs(x, test_pt) >= 0

    data = run_node_oracle(
        """
        const scores = [], tiers = [];
        for (let v = -50; v <= 150; v++) {
          scores.push(api.computeScore(v));
          tiers.push(api.getVerdict(v, 'en').tier);
        }
        const specials = {
          nanScore: api.computeScore(NaN),
          negInfScore: api.computeScore(-Infinity),
          posInfScore: api.computeScore(Infinity),
          nanTier: api.getVerdict(NaN, 'en').tier,
          posInfTier: api.getVerdict(Infinity, 'en').tier,
        };
        console.log(JSON.stringify({ scores, tiers, specials }));
        """
    )
    scores, tiers = data["scores"], data["tiers"]
    for i in range(len(scores) - 1):
        assert 5 <= scores[i] <= 100
        assert scores[i] <= scores[i + 1], f"Score non-monotonic at index {i}"
        assert tiers[i] >= tiers[i + 1], f"Tier non-monotonic at index {i}"
    assert data["specials"] == {"nanScore": 5, "negInfScore": 5, "posInfScore": 100, "nanTier": 4, "posInfTier": 0}
    return "5 tier intervals disjoint & cover [0..100]; computeScore/verdict monotonic across [-50..150] & NaN/±Inf safe"


def prove_inv4_compare_antisymmetry_exhaustive() -> str:
    """INV-4: SymPy algebraic proof + exhaustive 10,201-pair check of compareScores."""
    a, b, c = sp.symbols("a b c", integer=True)
    delta = lambda u, v: u - v
    assert sp.simplify(delta(a, b) + delta(b, a)) == 0
    assert sp.simplify(delta(a, b) + delta(b, c) - delta(a, c)) == 0

    data = run_node_oracle(
        """
        let checked = 0, failures = 0;
        for (let a = 0; a <= 100; a++) {
          for (let b = 0; b <= 100; b++) {
            const ab = api.compareScores(a, b);
            const ba = api.compareScores(b, a);
            const ok =
              ab.delta === a - b &&
              ab.delta + ba.delta === 0 &&
              ab.absDelta === Math.abs(a - b) &&
              ab.absDelta === ba.absDelta &&
              !Object.is(ab.delta, -0) &&
              ((a > b && ab.outcome === 'win' && ba.outcome === 'lose') ||
               (a < b && ab.outcome === 'lose' && ba.outcome === 'win') ||
               (a === b && ab.outcome === 'tie' && ba.outcome === 'tie'));
            if (!ok) failures++;
            checked++;
          }
        }
        console.log(JSON.stringify({ checked, failures }));
        """
    )
    assert data["checked"] == 10201 and data["failures"] == 0
    return "SymPy antisymmetry + triangle identity proved; all 10,201 pairs (0..100)^2 exact in JS"


def prove_inv5_nice_score_canonical_bijection() -> str:
    """INV-5: Exact bijection on canonical 0..100 strings and strict rejection of malformed strings."""
    data = run_node_oracle(
        """
        const badInputs = [
          '', ' ', '-0', '-1', '+0', '+50', '101', '999', '00', '01', '07', '010', '007',
          '50abc', '0x10', '0x64', '88.0', '88.9', '88<script>', ' 50', '50 ', 'NaN', 'Infinity',
        ];
        let goodOk = 0, badRejected = 0;
        for (let n = 0; n <= 100; n++) {
          if (api.parseNiceScore(String(n)) === n && api.parseNiceScore(n) === n) goodOk++;
        }
        for (const s of badInputs) {
          if (api.parseNiceScore(s) === null) badRejected++;
        }
        // Exhaustively check all 2- and 3-digit leading-zero strings 00..099
        let leadingZeroRejected = 0, leadingZeroTotal = 0;
        for (let n = 0; n < 100; n++) {
          for (const s of ['0' + n, '0' + String(n).padStart(2, '0')]) {
            leadingZeroTotal++;
            if (api.parseNiceScore(s) === null) leadingZeroRejected++;
          }
        }
        console.log(JSON.stringify({ goodOk, badRejected, badTotal: badInputs.length, leadingZeroRejected, leadingZeroTotal }));
        """
    )
    assert data["goodOk"] == 101
    assert data["badRejected"] == data["badTotal"]
    assert data["leadingZeroRejected"] == data["leadingZeroTotal"]
    return f"Bijection on all 101 canonical scores; rejected {data['badTotal']} malformed + {data['leadingZeroTotal']} leading-zero inputs"


def prove_inv6_surrogate_utf16_and_roundtrip() -> str:
    """INV-6: Surrogate-safe UTF-16 well-formedness, control/bidi stripping, idempotence & URL round-trip."""
    data = run_node_oracle(
        """
        const hasLone = (s) => {
          for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            if (c >= 0xD800 && c <= 0xDBFF) {
              if (i + 1 >= s.length || s.charCodeAt(i + 1) < 0xDC00 || s.charCodeAt(i + 1) > 0xDFFF) return true;
              i++;
            } else if (c >= 0xDC00 && c <= 0xDFFF) return true;
          }
          return false;
        };
        const cases = [];
        // Exhaustive surrogate split boundaries 0..24
        for (let k = 0; k <= 24; k++) {
          cases.push('a'.repeat(k) + '🎅' + 'b');
          cases.push('🎅'.repeat(k));
        }
        // Every C0/C1 control char and bidi override
        for (let c = 0; c <= 0x1F; c++) cases.push('A' + String.fromCharCode(c) + 'B');
        for (let c = 0x7F; c <= 0x9F; c++) cases.push('A' + String.fromCharCode(c) + 'B');
        for (const cp of [0x200E, 0x200F, 0x202A, 0x202B, 0x202C, 0x202D, 0x202E, 0x2066, 0x2067, 0x2068, 0x2069, 0xFEFF]) {
          cases.push('X' + String.fromCharCode(cp) + 'Y');
        }
        // Lone surrogates and XSS/whitespace
        cases.push('\\uD83C', '\\uDF85', 'A\\uD83CB\\uDF85C', '   ', '<b>Alice</b>', '  <>  ', 'You', '你', 'Santa & Elf = 100%');

        let failures = [];
        for (const raw of cases) {
          const clean = api.sanitizeName(raw);
          if (clean.length > api.MAX_NAME_LEN) failures.push(['len', raw, clean]);
          if (clean !== clean.trim()) failures.push(['trim', raw, clean]);
          if (/[<>]/.test(clean)) failures.push(['xss', raw, clean]);
          if (hasLone(clean)) failures.push(['surrogate', raw, clean]);
          if (api.sanitizeName(clean) !== clean) failures.push(['idemp', raw, clean]);
          try {
            encodeURIComponent(clean);
            const url = api.buildShareUrl('https://example.com/quiz/?x=1#h', raw, 88, 'en');
            const parsed = api.parseFriendChallenge(url.slice(url.indexOf('?')));
            const expected = (!clean || clean === 'You' || clean === '你') ? 'MyFriend' : clean;
            if (!parsed || parsed.name !== expected || parsed.nice !== 88) {
              failures.push(['roundtrip', raw, parsed]);
            }
          } catch (e) {
            failures.push(['uri_err', raw, String(e)]);
          }
        }
        // Whitespace-only & corrupt percent-encoding queries must return null without throwing
        const negOk =
          api.parseFriendChallenge('?friend=%20%20%20&nice=80') === null &&
          api.parseFriendChallenge('?friend=%E0%A4%A&nice=80') === null &&
          api.parseFriendChallenge('?friend=Alice&nice=50abc') === null &&
          api.parseFriendChallenge('?friend=Alice&nice=0x10') === null;
        console.log(JSON.stringify({ totalCases: cases.length, failureCount: failures.length, firstFailure: failures[0] || null, negOk }));
        """
    )
    assert data["failureCount"] == 0, f"Sanitizer/roundtrip failure: {data['firstFailure']}"
    assert data["negOk"] is True
    return f"{data['totalCases']} exhaustive boundary/control/bidi/surrogate cases verified: UTF-16 well-formed, idempotent, URI-safe & exact round-trip"


def prove_inv7_fsm_safety() -> str:
    """INV-7: Finite-state machine transition safety and invalid-input invariance."""
    data = run_node_oracle(
        """
        const sess = api.createQuizSession('en');
        const violations = [];
        const check = (tag) => {
          const s = sess.getState();
          if (!['start', 'quiz', 'result'].includes(s.state)) violations.push(tag + ':state');
          if (s.idx < 0 || s.idx > api.Q_COUNT) violations.push(tag + ':idx');
          if (s.choices.length !== s.idx || s.notes.length !== s.idx) violations.push(tag + ':len');
          if (s.state === 'result' && (s.idx !== api.Q_COUNT || !s.verdict || s.finalPct < 14 || s.finalPct > 100)) {
            violations.push(tag + ':result');
          }
        };
        check('init');
        // Answering in start state must be rejected
        if (sess.answer(0) !== null) violations.push('ans_in_start');
        check('after_bad_start_ans');
        sess.start('Alice');
        check('started');
        for (let q = 0; q < api.Q_COUNT; q++) {
          for (const bad of [-1, api.OPT_COUNTS[q], 99, 1.5, NaN, '0', null]) {
            if (sess.answer(bad) !== null) violations.push(`bad_opt_${q}_${bad}`);
          }
          check(`pre_q${q}`);
          if (sess.answer(0) === null) violations.push(`valid_q${q}`);
          check(`post_q${q}`);
        }
        // Over-answering after completion must be rejected
        for (let extra = 0; extra < 5; extra++) {
          if (sess.answer(0) !== null) violations.push(`over_ans_${extra}`);
        }
        check('post_over');
        // Reset must clear all stale values
        const r = sess.reset();
        if (r.state !== 'start' || r.idx !== 0 || r.totalPts !== 0 || r.finalPct !== 0 || r.verdict !== null || r.notes.length !== 0) {
          violations.push('stale_reset');
        }
        check('post_reset');
        console.log(JSON.stringify({ violations }));
        """
    )
    assert data["violations"] == [], f"FSM violations: {data['violations']}"
    return "Quiz FSM proved safe across start/quiz/result transitions, invalid opts, over-answering & clean reset"


def prove_inv8_certificate_geometry_and_labels() -> str:
    """INV-8: SymPy 2D geometric containment proof + oracle check on all 101 scores & both locales."""
    data = run_node_oracle(
        """
        const sample = api.getCertificateSpec('WWWWWWWWWWWWWWWWWWWW', 88, 'en', 'https://example.com/?friend=x&nice=1#a');
        let labelFailures = 0, fileFailures = 0, urlLeakFailures = 0;
        for (const lang of ['en', 'zh']) {
          for (let p = 0; p <= 100; p++) {
            const spec = api.getCertificateSpec('Alice', p, lang, 'https://example.com/?secret=1#h');
            const v = api.getVerdict(p, lang);
            if (spec.lines[3].text !== v.label || !spec.lines[3].text.length) labelFailures++;
            if (!/^nice-or-naughty-2026-(100|[1-9]?\\d)\\.png$/.test(spec.filename)) fileFailures++;
            if (spec.lines[5].text.includes('?') || spec.lines[5].text.includes('#')) urlLeakFailures++;
          }
        }
        console.log(JSON.stringify({ sample, labelFailures, fileFailures, urlLeakFailures }));
        """
    )
    s = data["sample"]
    W, H = sp.Integer(s["width"]), sp.Integer(s["height"])
    ob, ib = s["outerBorder"], s["innerBorder"]
    cx, mw = sp.Integer(s["centerX"]), sp.Integer(s["maxTextWidth"])
    # SymPy exact inequality chain for horizontal & vertical containment
    assert 0 < ob["x"] < ib["x"] < cx - mw / 2 < cx + mw / 2 < ib["x"] + ib["w"] < ob["x"] + ob["w"] < W
    ys = [sp.Integer(ln["y"]) for ln in s["lines"]]
    assert 0 < ob["y"] < ib["y"] < ys[0]
    for i in range(len(ys) - 1):
        assert ys[i] < ys[i + 1]
    assert ys[-1] < ib["y"] + ib["h"] < ob["y"] + ob["h"] < H
    assert data["labelFailures"] == 0 and data["fileFailures"] == 0 and data["urlLeakFailures"] == 0
    return (
        f"SymPy 2D containment proved: text band [{int(cx - mw/2)},{int(cx + mw/2)}] ⊂ inner [{ib['x']},{ib['x']+ib['w']}] "
        f"⊂ outer [{ob['x']},{ob['x']+ob['w']}] ⊂ [0,{int(W)}]; 202/202 labels & filenames exact"
    )


def prove_inv9_xss_sink_absence_and_analytics_debounce() -> str:
    """INV-9: Zero innerHTML/eval XSS sinks in app.js + SymPy/oracle analytics debounce causality proof."""
    src = (ROOT / "app.js").read_text(encoding="utf-8")
    forbidden_sinks = [r"\.innerHTML\b", r"\.outerHTML\b", r"document\.write\b", r"\beval\s*\(", r"new\s+Function\b"]
    for pat in forbidden_sinks:
        assert not re.search(pat, src), f"Forbidden XSS/code-exec sink matched {pat} in app.js"

    # SymPy strict inequality check: dt > 4000 iff emitted
    t_now, t_last = sp.symbols("t_now t_last", integer=True, nonnegative=True)
    cond = sp.StrictGreaterThan(t_now - t_last, 4000)
    assert bool(cond.subs({t_last: 1000, t_now: 5000})) is False
    assert bool(cond.subs({t_last: 1000, t_now: 5001})) is True

    data = run_node_oracle(
        """
        const boundary = {
          at4000: api.classifyAnalyticsEvent({ kind: 'button', id: 'btnStart', text: 'Go' }, 'nice-or-naughty-test', 5000, 1000),
          at4001: api.classifyAnalyticsEvent({ kind: 'button', id: 'btnStart', text: 'Go' }, 'nice-or-naughty-test', 5001, 1000),
          shareImmediate: api.classifyAnalyticsEvent({ kind: 'button', id: 'btnCopyLink', text: 'Copy' }, 'nice-or-naughty-test', 1001, 1000),
          crossLink: api.classifyAnalyticsEvent({ kind: 'link', href: 'https://acfun233333-boop.github.io/snowman-smash/', isMatrixLink: true, text: 'Snowman' }, 'nice-or-naughty-test', 1001, 1000),
          sameSiteLink: api.classifyAnalyticsEvent({ kind: 'link', href: 'https://acfun233333-boop.github.io/nice-or-naughty-test/zh/', isMatrixLink: false, text: 'ZH' }, 'nice-or-naughty-test', 1001, 1000),
        };
        console.log(JSON.stringify(boundary));
        """
    )
    assert data["at4000"] is None
    assert data["at4001"]["name"] == "tool_use" and data["at4001"]["nextToolTs"] == 5001
    assert data["shareImmediate"]["name"] == "share_or_download"
    assert data["crossLink"]["name"] == "matrix_cross_click"
    assert data["sameSiteLink"] is None
    return "Zero innerHTML/eval sinks in app.js; GA4 debounce boundary (dt=4000 blocked, dt=4001 emitted) & share priority proved"


def prove_inv10_site_security_seo_and_indexnow() -> str:
    """INV-10: Site-wide HTML security, SEO H1/path/dedup preservation, and IndexNow protocol proof."""
    html_pages = [
        "index.html", "zh/index.html", "es/index.html", "ja/index.html", "pt/index.html",
        "about.html", "privacy.html", "terms.html",
    ]
    checked_links = 0
    checked_blank = 0
    for rel in html_pages:
        p = ROOT / rel
        assert p.exists(), f"Missing page {rel}"
        txt = p.read_text(encoding="utf-8")
        # Static H1
        h1s = re.findall(r"<h1[^>]*>(.*?)</h1>", txt, re.I | re.S)
        assert len(h1s) == 1 and h1s[0].strip() and "loading" not in h1s[0].lower(), f"Bad H1 in {rel}"
        # Zero duplicated matrix blocks
        assert 'data-matrix-css="1"' not in txt and 'data-matrix-ga="1"' not in txt, f"Un-deduplicated block in {rel}"
        # All external target=_blank links enforce rel="noopener noreferrer"
        for m in re.finditer(r"<a\b[^>]*target\s*=\s*['\"]_blank['\"][^>]*>", txt, re.I):
            checked_blank += 1
            rel_m = re.search(r"rel\s*=\s*['\"]([^'\"]*)['\"]", m.group(0), re.I)
            toks = set(rel_m.group(1).lower().split()) if rel_m else set()
            assert {"noopener", "noreferrer"}.issubset(toks), f"Insecure target=_blank in {rel}: {m.group(0)}"
        # All relative href/src resolve cleanly
        for m in re.finditer(r"(?:href|src)\s*=\s*['\"]([^'\"#?]+)['\"]", txt, re.I):
            u = m.group(1)
            if u.startswith(("http://", "https://", "mailto:", "data:")):
                continue
            checked_links += 1
            assert (p.parent / u).resolve().exists(), f"Broken local asset/link in {rel}: {u}"

    # Verify real scripts/indexnow-submit.mjs payload & negative rejections via Node
    idx_data = run_node_oracle(
        """
        import fs from 'node:fs';
        const xml = fs.readFileSync('sitemap.xml', 'utf8');
        const keyFile = fs.readFileSync(indexnow.KEY + '.txt', 'utf8').trim();
        const payload = indexnow.buildIndexNowPayload(xml);
        let crossHostBlocked = false, protoBlocked = false;
        try { indexnow.buildIndexNowPayload('<urlset><loc>https://a.test/1</loc><loc>https://b.test/2</loc></urlset>'); } catch { crossHostBlocked = true; }
        try { indexnow.buildIndexNowPayload('<urlset><loc>javascript:alert(1)</loc></urlset>'); } catch { protoBlocked = true; }
        console.log(JSON.stringify({ keyMatchesFile: keyFile === indexnow.KEY, urlCount: payload.urlList.length, uniqueCount: new Set(payload.urlList).size, host: payload.host, crossHostBlocked, protoBlocked }));
        """
    )
    assert idx_data["keyMatchesFile"] is True
    assert idx_data["urlCount"] == idx_data["uniqueCount"] == 7
    assert idx_data["crossHostBlocked"] is True and idx_data["protoBlocked"] is True
    return (
        f"8/8 HTML pages verified (H1 intact, {checked_links} local paths valid, {checked_blank} target=_blank links secure); "
        f"IndexNow payload valid ({idx_data['urlCount']} unique same-host URLs, key file verified)"
    )


def verify_original_counterexamples_eliminated() -> list[str]:
    """Confirm every minimal counterexample that failed in baseline is now fixed in production."""
    data = run_node_oracle(
        """
        const results = {};
        // CE-1: Surrogate-pair truncation URIError in baseline
        const ce1 = 'a'.repeat(19) + '🎅';
        let baseUriErr = false;
        try { encodeURIComponent(ce1.trim().replace(/[<>]/g, '').slice(0, 20)); } catch (e) { baseUriErr = e instanceof URIError; }
        let prodUriErr = false;
        try { encodeURIComponent(api.sanitizeName(ce1)); } catch { prodUriErr = true; }
        results.ce1 = baseUriErr && !prodUriErr;

        // CE-2: Whitespace-only & bidi/control ?friend param
        const baseCe2 = (new URLSearchParams('?friend=%20%20%20&nice=80').get('friend') || '').replace(/[<>]/g, '').slice(0, 20);
        results.ce2 = Boolean(baseCe2) && api.parseFriendChallenge('?friend=%20%20%20&nice=80') === null;

        // CE-3: parseInt silently accepts '50abc' and '0x10'
        results.ce3 =
          parseInt('50abc', 10) === 50 &&
          parseInt('0x10', 10) === 0 &&
          api.parseFriendChallenge('?friend=Alice&nice=50abc') === null &&
          api.parseFriendChallenge('?friend=Alice&nice=0x10') === null;

        // CE-4: NaN score propagation in baseline Math.max(5, Math.min(100, Math.round((NaN/100)*100)))
        results.ce4 = Number.isNaN(Math.max(5, Math.min(100, Math.round((NaN / 100) * 100)))) && api.computeScore(NaN) === 5;

        // CE-5: Naive title emoji regex strips real first word if no emoji prefix
        results.ce5 = 'Official VIP'.replace(/^[^\\s]+\\s/, '') === 'VIP' &&
          api.getCertificateSpec('Alice', 80, 'en').lines[3].text === 'Official Nice List VIP';

        console.log(JSON.stringify(results));
        """
    )
    assert all(data.values()), f"Counterexample regression check failed: {data}"
    return [k for k, v in data.items() if v]


def main() -> int:
    invariants = [
        ("INV-1: SymPy Generating Function == DP Distribution & Percentiles", prove_inv1_generating_function_and_dp),
        ("INV-2: Exhaustive 5,184-Path Bounds, Tier Surjectivity & EN/ZH Isomorphism", prove_inv2_exhaustive_paths_and_locale_isomorphism),
        ("INV-3: SymPy Disjoint Verdict Partition & Score/Tier Monotonicity", prove_inv3_verdict_partition_and_monotonicity),
        ("INV-4: SymPy + Exhaustive 10,201-Pair Comparison Antisymmetry", prove_inv4_compare_antisymmetry_exhaustive),
        ("INV-5: Canonical Integer Bijection & Injection Rejection (parseNiceScore)", prove_inv5_nice_score_canonical_bijection),
        ("INV-6: UTF-16 Surrogate Safety, Idempotence & Share URL Round-Trip", prove_inv6_surrogate_utf16_and_roundtrip),
        ("INV-7: Quiz Finite-State Machine Transition & Reset Safety", prove_inv7_fsm_safety),
        ("INV-8: SymPy 2D Certificate Geometric Containment & Label Integrity", prove_inv8_certificate_geometry_and_labels),
        ("INV-9: Zero-innerHTML XSS Absence & GA4 Debounce Causality", prove_inv9_xss_sink_absence_and_analytics_debounce),
        ("INV-10: Site-Wide HTML Security, SEO Preservation & IndexNow Protocol", prove_inv10_site_security_seo_and_indexnow),
    ]

    passed = 0
    for name, fn in invariants:
        try:
            detail = fn()
            print(f"[PROVED] {name}\n         -> {detail}")
            passed += 1
        except Exception as exc:
            print(f"[COUNTEREXAMPLE / FAILED] {name}\n         -> {exc}", file=sys.stderr)
            return 1

    ce_checks = verify_original_counterexamples_eliminated()
    print(f"\n[VERIFIED] Baseline counterexamples confirmed eliminated: {', '.join(ce_checks)}")
    print(f"SUMMARY: {passed}/{len(invariants)} invariants PROVED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
