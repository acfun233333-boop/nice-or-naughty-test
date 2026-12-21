// 2026 Official Nice or Naughty List Test — Fast Core Engine, Pooled UI, Certificate PNG & Analytics
(function (root) {
  'use strict';

  const POINT_ROWS = [[15, 10, 4, 0], [15, 9, 4, 1], [14, 10, 3, 0], [14, 9, 2], [15, 12, 5], [13, 9, 1], [14, 8, 5]];
  const Q_COUNT = POINT_ROWS.length;
  const MAX_OPT_COUNT = 4, MAX_NAME_LEN = 20, MAX_NOTES = 4, MIN_SCORE_FLOOR = 5, MAX_SCORE = 100;
  const OPT_COUNTS = Uint8Array.from(POINT_ROWS, (r) => r.length);
  const OPT_OFFSETS = new Uint8Array(Q_COUNT);
  const FLAT_POINTS = Uint8Array.from(POINT_ROWS.flat());
  let minPossiblePts = 0, maxPossiblePts = 0;
  for (let i = 0, off = 0; i < Q_COUNT; i++) {
    OPT_OFFSETS[i] = off;
    off += OPT_COUNTS[i];
    minPossiblePts += Math.min(...POINT_ROWS[i]);
    maxPossiblePts += Math.max(...POINT_ROWS[i]);
  }
  const TIER_META = [[88, '😇', '#34d399'], [70, '🎄', '#38bdf8'], [48, '😏', '#fbbf24'], [25, '😈', '#fb7185'], [0, '🪨', '#ef4444']];
  const TIER_THRESHOLDS = TIER_META.map((t) => t[0]);
  const VERDICT_IDX_LUT = Uint8Array.from({ length: MAX_SCORE + 1 }, (_, p) => TIER_META.findIndex((t) => p >= t[0]));

  const LOCALES = {
    en: {
      defaultUser: 'You', fallbackFriend: 'MyFriend', copiedLabel: '✅ Challenge Link Copied!',
      certHeader: 'OFFICIAL NORTH POLE 2026 AUDIT CERTIFICATE', certFooter: 'Compare your 2026 Nice Score at:',
      scoreText: (p) => `${p}% NICE`, stepText: (i) => `Question ${i + 1} of ${Q_COUNT}`,
      bannerText: (n, p) => `🎅 ${n} scored ${p}% NICE on the 2026 List! Take the 15-second test to see if you're nicer than ${n}!`,
      compareText: (n, d, p) => d > 0 ? `🏆 You are ${d}% NICER than ${n}! Send your link back to rub it in!`
        : d < 0 ? `😈 ${n} beat you by ${-d}% on the Nice List!` : `🤝 Exact tie! Both you and ${n} scored ${p}% NICE!`,
      shareMsg: (p, t, u) => `🎅 I just scored ${p}% NICE (${t}) on the 2026 Nice or Naughty List! Think you're nicer than me? Compare here: ${u}`,
      tierLabels: ['Certified North Pole Saint', 'Official Nice List VIP', 'Chaotic Good Elf (Borderline!)', 'Naughty List Rising Star', 'Professional Coal Collector'],
      questions: [
        ["1. In 2026, how often did you return your shopping cart to the corral in the rain?",
          ["😇 Always — even during a blizzard", "Shopping cart return champion."],
          ["🙂 Most of the time, unless I'm running late", "Solid citizen energy."],
          ["😅 I leave it nicely propped on a curb", "Mild curb-cart criminal."],
          ["😈 Chaos mode: wherever the wind takes it", "Santa's elves had to dodge your stray cart."]],
        ["2. Be honest: did you leave a friend on 'Read' for 3+ days in 2026?",
          ["😇 Never! I reply within minutes", "Elite text responder."],
          ["🙂 Once or twice because I replied in my head", "Mental-reply offender (forgiven)."],
          ["😬 Monthly habit — social battery permanently at 4%", "Chronic ghosting suspected."],
          ["😈 I turned off Read Receipts to hide the evidence", "Suspiciously stealthy texter."]],
        ["3. Have you secretly eaten holiday cookies or snacks saved for guests?",
          ["😇 Not a single crumb! I even baked extra", "Protected the sacred cookie jar."],
          ["🙂 Only one... for quality control", "Self-appointed snack inspector."],
          ["😬 Half the tray, then rearranged them to look full", "Master of snack camouflage."],
          ["😈 Ate the whole box and blamed the dog", "Framed an innocent pet before Christmas."]],
        ["4. Did you ever skip the intro or spoil a show/movie for a friend this year?",
          ["😇 Zero spoilers — my lips are sealed", "Trusted spoiler vault."],
          ["🙂 I only hinted 'just wait till episode 5...'", "Borderline teaser."],
          ["😈 Accidentally dropped a massive plot twist", "Elves put a spoiler warning on your stocking."]],
        ["5. How do you treat baristas, delivery drivers, and service workers?",
          ["😇 Always polite, generous tips, big thank-yous", "Verified North Pole VIP kindness."],
          ["🙂 Friendly and respectful every time", "Good manners confirmed."],
          ["😬 Usually fine, occasionally grumpy before coffee", "Needs emergency hot cocoa."]],
        ["6. Did you re-gift a mug, candle, or mystery present in 2026?",
          ["😇 Never — every gift is hand-picked", "Thoughtful gift curator."],
          ["🙂 Yes, to someone who actually loved it (eco-friendly!)", "Certified sustainable re-gifter."],
          ["😈 Forgot to remove the original gift tag...", "Caught red-handed with a recycled tag."]],
        ["7. Final check: When you finish this test, will you check if your friends are naughtier?",
          ["😇 Yes! Sharing good holiday vibes", "Spreads festive cheer."],
          ["😈 Only to prove I'm officially better than them", "Competitively festive."],
          ["🤫 Keeping my score top-secret", "Mysterious holiday spirit."]],
      ],
    },
    zh: {
      defaultUser: '你', fallbackFriend: '好友', copiedLabel: '✅ 好友对比链接已复制！',
      certHeader: '2026 北极圣诞老人官方审核证书', certFooter: '测测你的 2026 乖孩子指数：',
      scoreText: (p) => `${p}% 乖孩子`, stepText: (i) => `第 ${i + 1} 题 / 共 ${Q_COUNT} 题`,
      bannerText: (n, p) => `🎅 好友 ${n} 的 2026 乖孩子指数为 ${p}%！花 15 秒测测你是不是比 ${n} 更乖！`,
      compareText: (n, d, p) => d > 0 ? `🏆 你比 ${n} 更乖 ${d}%！快把你的链接发回去炫耀吧！`
        : d < 0 ? `😈 ${n} 在乖孩子榜上领先你 ${-d}%！` : `🤝 完美平局！你和 ${n} 都是 ${p}% 乖孩子！`,
      shareMsg: (p, t, u) => `🎅 我在 2026 圣诞老人乖孩子测试中获得 ${p}% 乖孩子（${t}）！觉得你比我更乖？来测测对比一下：${u}`,
      tierLabels: ['北极认证顶级大圣人', '官方乖孩子榜 VIP', '混乱善良小精灵（及格边缘！）', '淘气鬼榜潜力新星', '专业煤炭收藏家'],
      questions: [
        ["1. 2026 年下雨天去超市，你有多常把购物车乖乖推回指定归还处？",
          ["😇 每次都推回——哪怕外面正在下暴雪", "超市购物车归还模范市民。"],
          ["🙂 大多数时候会推，除非实在赶时间", "靠谱好公民气场拉满。"],
          ["😅 整齐地架在马路牙子上假装很规范", "轻度路边停放惯犯。"],
          ["😈 随缘混沌模式：风吹到哪算哪", "圣诞小精灵被迫躲避你的野生购物车。"]],
        ["2. 说实话：2026 年你有没有对朋友的消息“已读不回”超过 3 天？",
          ["😇 从来没有！几乎都是秒回", "顶级社交秒回王者。"],
          ["🙂 偶尔一两次，因为我在脑子里已经回过了", "意念回复选手（情有可原）。"],
          ["😬 每月常规操作——社交电量常年 4%", "疑似间歇性失踪人口。"],
          ["😈 早就关了已读回执，主打一个毁尸灭迹", "极具侦查意识的潜行回复者。"]],
        ["3. 你有没有偷吃过家里留给客人的节日曲奇或零食？",
          ["😇 一口没碰！甚至还额外多烤了一盘", "神圣饼干罐的忠实守护者。"],
          ["🙂 只吃了一块……纯粹为了质检试毒", "自封首席零食质检官。"],
          ["😬 炫了一大半，然后重新摆盘假装没少", "零食伪装艺术大师。"],
          ["😈 整盒吃光还顺手甩锅给家里的宠物", "在圣诞前夜栽赃无辜小动物。"]],
        ["4. 今年你有没有不小心向朋友剧透热门电影或新剧？",
          ["😇 零剧透——我的嘴比保险箱还严", "值得信赖的防剧透保险库。"],
          ["🙂 只稍微暗示了一句“你看到第 5 集就知道了……”", "边缘吊胃口选手。"],
          ["😈 一激动直接把大结局反转脱口而出", "小精灵给你的圣诞袜贴上了剧透警告。"]],
        ["5. 平时面对咖啡师、外卖骑手和餐饮服务人员，你的态度是？",
          ["😇 永远礼貌道谢、五星好评拉满", "北极认证 VIP 级暖心善意。"],
          ["🙂 每次都很友善客气、互相尊重", "礼貌教养满分确认。"],
          ["😬 平时还行，没喝咖啡前偶尔有点起床气", "急需一杯热可可续命。"]],
        ["6. 2026 年你有没有把别人送的马克杯、香薰或礼盒“借花献佛”转送过？",
          ["😇 从未转送——每份礼物都是亲手挑选", "用心挑礼的宝藏送礼官。"],
          ["🙂 转送给了真正喜欢它的人（绿色环保！）", "认证可持续发展送礼达人。"],
          ["😈 转送了，但忘了撕掉原来的贺卡标签……", "带着原标签被当场抓包。"]],
        ["7. 最后一题：测完之后，你会不会把链接发给朋友看看谁更淘气？",
          ["😇 会呀！一起分享节日快乐氛围", "节日欢乐传播大使。"],
          ["😈 当然会，但只是为了证明我比他们更乖", "胜负欲拉满的节日卷王。"],
          ["🤫 悄悄保存，把分数设为最高机密", "神秘低调的冬日隐士。"]],
      ],
    },
  };

  const VERDICT_OBJECTS = Object.fromEntries(['en', 'zh'].map((k) => [
    k,
    Object.freeze(TIER_META.map(([minPct, emoji, color], tier) => {
      const label = LOCALES[k].tierLabels[tier];
      return Object.freeze({ tier, minPct, emoji, label, title: `${emoji} ${label}`, color });
    })),
  ]));

  const resolveLang = (lang) => typeof lang === 'string' && lang.length >= 2 &&
    (lang.charCodeAt(0) | 32) === 122 && (lang.charCodeAt(1) | 32) === 104 ? 'zh' : 'en';
  const clampPct = (pct) => (typeof pct !== 'number' || Number.isNaN(pct) || pct <= 0) ? 0 : pct >= MAX_SCORE ? MAX_SCORE : Math.round(pct);
  const getVerdict = (pct, lang = 'en') => VERDICT_OBJECTS[resolveLang(lang)][VERDICT_IDX_LUT[clampPct(pct)]];
  function stripQueryHash(url) {
    if (typeof url !== 'string' || !url) return '';
    const q = url.indexOf('?'), h = url.indexOf('#');
    const end = q === -1 ? (h === -1 ? url.length : h) : (h === -1 || q < h ? q : h);
    return end === url.length ? url : url.slice(0, end);
  }

  // Single-pass surrogate-safe sanitizer with zero-allocation ASCII fast path
  function sanitizeName(raw, maxLen = MAX_NAME_LEN) {
    if (typeof raw !== 'string' || !raw.length || maxLen <= 0) return '';
    if (raw.length <= maxLen && raw.charCodeAt(0) > 32 && raw.charCodeAt(raw.length - 1) > 32) {
      let i = 0;
      for (; i < raw.length; i++) {
        const c = raw.charCodeAt(i);
        if (c < 32 || c >= 127 || c === 60 || c === 62) break;
      }
      if (i === raw.length) return raw;
    }
    const trimmed = raw.trim();
    let out = '';
    for (let i = 0; i < trimmed.length && out.length < maxLen; i++) {
      const c = trimmed.charCodeAt(i);
      const bad = c <= 31 || c === 60 || c === 62 || (c >= 127 && c <= 159) ||
        c === 0x200E || c === 0x200F || (c >= 0x202A && c <= 0x202E) || (c >= 0x2066 && c <= 0x2069) || c === 0xFEFF;
      if (bad || (c >= 0xDC00 && c <= 0xDFFF)) continue;
      if (c >= 0xD800 && c <= 0xDBFF) {
        const low = i + 1 < trimmed.length ? trimmed.charCodeAt(i + 1) : 0;
        if (low >= 0xDC00 && low <= 0xDFFF) {
          if (out.length + 2 > maxLen) break;
          out += trimmed[i] + trimmed[++i];
        }
        continue;
      }
      out += trimmed[i];
    }
    return out.trim();
  }

  // Strict canonical integer parser for 0..100 (rejects floats, hex, signs, suffixes, leading zeros)
  function parseNiceScore(raw) {
    if (typeof raw === 'number') return Number.isInteger(raw) && raw >= 0 && raw <= MAX_SCORE ? raw : null;
    if (typeof raw !== 'string' || !raw.length || raw.length > 3 || (raw.length > 1 && raw.charCodeAt(0) === 48)) return null;
    let val = 0;
    for (let i = 0; i < raw.length; i++) {
      const d = raw.charCodeAt(i) - 48;
      if (d < 0 || d > 9) return null;
      val = val * 10 + d;
    }
    return val <= MAX_SCORE ? val : null;
  }

  function decodeQueryVal(s) {
    if (s.indexOf('%') === -1 && s.indexOf('+') === -1) return s;
    try { return decodeURIComponent(s.indexOf('+') === -1 ? s : s.replace(/\+/g, ' ')); }
    catch { return null; }
  }

  function parseFriendChallenge(search) {
    if (typeof search !== 'string' || search.length < 3) return null;
    let rawFriend = null, rawNice = null;
    const len = search.length;
    for (let pos = search.charCodeAt(0) === 63 ? 1 : 0; pos < len && (rawFriend === null || rawNice === null);) {
      let end = search.indexOf('&', pos);
      if (end === -1) end = len;
      const eq = search.indexOf('=', pos);
      if (eq > pos && eq < end) {
        const kLen = eq - pos;
        const c0 = search.charCodeAt(pos);
        if (kLen === 6 && c0 === 102 && rawFriend === null && search.startsWith('friend', pos)) {
          rawFriend = decodeQueryVal(search.slice(eq + 1, end));
        } else if (kLen === 4 && c0 === 110 && rawNice === null && search.startsWith('nice', pos)) {
          rawNice = decodeQueryVal(search.slice(eq + 1, end));
        }
      }
      pos = end + 1;
    }
    const name = rawFriend === null ? '' : sanitizeName(rawFriend);
    const nice = rawNice === null ? null : parseNiceScore(rawNice);
    return name && nice !== null ? { name, nice } : null;
  }

  function computeScore(totalPts, maxPts = maxPossiblePts) {
    if (typeof totalPts !== 'number' || Number.isNaN(totalPts) || totalPts === -Infinity || maxPts <= 0) return MIN_SCORE_FLOOR;
    if (totalPts === Infinity) return MAX_SCORE;
    const pct = Math.round((totalPts * 100) / maxPts);
    return pct < MIN_SCORE_FLOOR ? MIN_SCORE_FLOOR : pct > MAX_SCORE ? MAX_SCORE : pct;
  }

  function computeScoreDistributionDP(rows = POINT_ROWS) {
    let maxP = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      let hi = 0;
      for (let j = 0; j < r.length; j++) if (r[j] > hi) hi = r[j];
      maxP += hi;
    }
    let cur = new Int32Array(maxP + 1), nxt = new Int32Array(maxP + 1), curHi = 0;
    cur[0] = 1;
    for (let q = 0; q < rows.length; q++) {
      const row = rows[q], rLen = row.length;
      let rowHi = 0;
      for (let k = 0; k < rLen; k++) if (row[k] > rowHi) rowHi = row[k];
      nxt.fill(0, 0, curHi + rowHi + 1);
      for (let s = 0; s <= curHi; s++) {
        const w = cur[s];
        if (w) for (let k = 0; k < rLen; k++) nxt[s + row[k]] += w;
      }
      curHi += rowHi;
      const tmp = cur; cur = nxt; nxt = tmp;
    }
    let totalPaths = 0, minPts = -1, maxPts = -1;
    for (let s = 0; s <= maxP; s++) {
      const c = cur[s];
      totalPaths += c;
      if (c > 0) { if (minPts === -1) minPts = s; maxPts = s; }
    }
    const percentileLut = new Float64Array(MAX_SCORE + 1);
    const invTotal = totalPaths > 0 ? 100 / totalPaths : 0;
    for (let s = 0, cum = 0; s <= MAX_SCORE; s++) {
      if (s <= maxP) cum += cur[s];
      percentileLut[s] = cum * invTotal;
    }
    return { counts: cur, percentileLut, totalPaths, minPts, maxPts };
  }

  const SCORE_DIST = computeScoreDistributionDP(POINT_ROWS);
  const getExactPercentile = (pct) => SCORE_DIST.percentileLut[clampPct(pct)];

  function scoreAnswers(choices, lang = 'en') {
    if (!choices || choices.length !== Q_COUNT) throw new RangeError(`Expected ${Q_COUNT} answers`);
    let totalPts = 0;
    for (let q = 0; q < Q_COUNT; q++) {
      const c = choices[q];
      if (!Number.isInteger(c) || c < 0 || c >= OPT_COUNTS[q]) throw new RangeError(`Invalid choice ${c} for Q${q}`);
      totalPts += FLAT_POINTS[OPT_OFFSETS[q] + c];
    }
    const finalPct = totalPts < MIN_SCORE_FLOOR ? MIN_SCORE_FLOOR : totalPts > MAX_SCORE ? MAX_SCORE : totalPts;
    const verdict = VERDICT_OBJECTS[lang === 'en' ? 'en' : resolveLang(lang)][VERDICT_IDX_LUT[finalPct]];
    return { totalPts, finalPct, verdict, percentile: SCORE_DIST.percentileLut[finalPct] };
  }

  const compareScores = (myPct, friendPct) => {
    const delta = clampPct(myPct) - clampPct(friendPct);
    return { delta, absDelta: Math.abs(delta), outcome: delta > 0 ? 'win' : delta < 0 ? 'lose' : 'tie' };
  };

  function buildShareUrl(baseUrl, userName, finalPct, lang = 'en') {
    const loc = LOCALES[resolveLang(lang)], clean = sanitizeName(userName);
    const shareName = (!clean || clean === 'You' || clean === '你') ? loc.fallbackFriend : clean;
    return `${stripQueryHash(baseUrl)}?friend=${encodeURIComponent(shareName)}&nice=${clampPct(finalPct)}`;
  }

  const CERT_OUTER_BORDER = Object.freeze({ x: 20, y: 20, w: 800, h: 420 });
  const CERT_INNER_BORDER = Object.freeze({ x: 32, y: 32, w: 776, h: 396 });

  function getCertificateSpec(userName, finalPct, lang = 'en', pageUrl = '') {
    const k = lang === 'en' ? 'en' : resolveLang(lang), loc = LOCALES[k], pct = clampPct(finalPct);
    const verdict = VERDICT_OBJECTS[k][VERDICT_IDX_LUT[pct]], scoreColor = pct >= 50 ? '#34d399' : '#fb7185';
    return {
      width: 840, height: 460, centerX: 420, maxTextWidth: 740, scoreColor,
      outerBorder: CERT_OUTER_BORDER, innerBorder: CERT_INNER_BORDER,
      filename: `nice-or-naughty-2026-${pct}.png`,
      lines: [
        { text: loc.certHeader, y: 86, font: '900 22px sans-serif', color: '#fbbf24' },
        { text: (sanitizeName(userName) || loc.defaultUser).toUpperCase(), y: 154, font: '900 44px sans-serif', color: '#ffffff' },
        { text: loc.scoreText(pct), y: 248, font: '900 76px sans-serif', color: scoreColor },
        { text: verdict.label, y: 304, font: '800 28px sans-serif', color: '#fde68a' },
        { text: loc.certFooter, y: 366, font: '600 18px sans-serif', color: '#cbd5e1' },
        { text: stripQueryHash(pageUrl), y: 396, font: '700 16px sans-serif', color: '#38bdf8' },
      ],
    };
  }

  function createQuizSession(lang = 'en') {
    const k = resolveLang(lang), loc = LOCALES[k], verdicts = VERDICT_OBJECTS[k];
    const s = { lang: k, state: 'start', userName: loc.defaultUser, idx: 0, totalQuestions: Q_COUNT, progressPct: 0, totalPts: 0, finalPct: 0, verdict: null, notes: [], choices: [] };
    const snap = () => ({ ...s, notes: s.notes.slice(), choices: s.choices.slice() });
    const resetMut = () => {
      s.state = 'start'; s.idx = 0; s.progressPct = 0; s.totalPts = 0; s.finalPct = 0; s.verdict = null;
      s.notes.length = 0; s.choices.length = 0;
      return s;
    };
    const startMut = (rawName) => {
      resetMut();
      s.userName = sanitizeName(rawName) || loc.defaultUser;
      s.state = 'quiz';
      return s;
    };
    const answerMut = (optIndex) => {
      if (s.state !== 'quiz' || s.idx >= Q_COUNT || !Number.isInteger(optIndex) || optIndex < 0 || optIndex >= OPT_COUNTS[s.idx]) return null;
      s.totalPts += FLAT_POINTS[OPT_OFFSETS[s.idx] + optIndex];
      s.notes.push(loc.questions[s.idx][optIndex + 1][1]);
      s.choices.push(optIndex);
      s.idx++;
      s.progressPct = Math.round((s.idx / Q_COUNT) * 100);
      if (s.idx === Q_COUNT) {
        s.finalPct = s.totalPts < MIN_SCORE_FLOOR ? MIN_SCORE_FLOOR : s.totalPts > MAX_SCORE ? MAX_SCORE : s.totalPts;
        s.verdict = verdicts[VERDICT_IDX_LUT[s.finalPct]];
        s.state = 'result';
      }
      return s;
    };
    return {
      start(rawName) { startMut(rawName); return snap(); },
      answer(optIndex) { return answerMut(optIndex) ? snap() : null; },
      reset() { resetMut(); return snap(); },
      getState: snap,
      _startMut: startMut,
      _answerMut: answerMut,
      _resetMut: resetMut,
      _raw: s,
    };
  }

  const RE_GITHUB_SLUG = /github\.io\/([^/?#]+)/;
  const RE_SHARE_LABEL = /download|share|copy|png|export|certificate|challenge|导出|下载|分享|复制|证书/;
  const RE_FORM_TAG = /^(INPUT|SELECT|TEXTAREA)$/;

  function classifyAnalyticsEvent(evt, siteSlug, nowMs, lastToolTs) {
    if (!evt) return null;
    if (evt.kind === 'link') {
      const href = evt.href || '';
      if (!evt.isMatrixLink && (!href.includes('acfun233333-boop.github.io/') || href.includes(`/${siteSlug}/`))) return null;
      const m = RE_GITHUB_SLUG.exec(href);
      return { name: 'matrix_cross_click', params: { site_slug: siteSlug, target_site: m ? m[1] : href, link_text: (evt.text || '').trim().slice(0, 60) }, nextToolTs: lastToolTs };
    }
    const isBtn = evt.kind === 'button';
    if (!isBtn && !(evt.kind === 'change' && RE_FORM_TAG.test(evt.tagName || ''))) return null;
    const actionLabel = (isBtn ? (evt.id || evt.text || '').trim() : (evt.id || evt.name || evt.tagName)).slice(0, 60);
    if (isBtn && RE_SHARE_LABEL.test(`${evt.id || ''} ${evt.text || ''}`.toLowerCase())) {
      return { name: 'share_or_download', params: { site_slug: siteSlug, action_label: actionLabel }, nextToolTs: lastToolTs };
    }
    return nowMs - lastToolTs > 4000 ? { name: 'tool_use', params: { site_slug: siteSlug, action_label: actionLabel }, nextToolTs: nowMs } : null;
  }

  function bindMatrixAnalytics(doc, win) {
    if (win.__matrixGaBound) return;
    win.__matrixGaBound = true;
    const siteSlug = (win.location?.pathname?.split('/').filter(Boolean)[0]) || 'root';
    let lastToolTs = 0;
    const fire = (evt) => {
      const res = classifyAnalyticsEvent(evt, siteSlug, Date.now(), lastToolTs);
      if (!res) return;
      lastToolTs = res.nextToolTs;
      try { if (typeof win.gtag === 'function') win.gtag('event', res.name, res.params); } catch {}
    };
    doc.addEventListener('click', (e) => {
      const a = e.target?.closest?.('a[href]');
      if (a) return fire({ kind: 'link', href: a.getAttribute('href') || '', isMatrixLink: a.hasAttribute('data-matrix-link'), text: a.textContent || '' });
      const btn = e.target?.closest?.('button, [role="button"]');
      if (btn) fire({ kind: 'button', id: btn.id || '', text: btn.textContent || '' });
    }, { passive: true });
    doc.addEventListener('change', (e) => {
      if (e.target) fire({ kind: 'change', tagName: e.target.tagName, id: e.target.id || '', name: e.target.name || '' });
    }, { passive: true });
  }

  function mountQuizUI(doc, win) {
    const $ = (id) => doc.getElementById(id), elBtnStart = $('btnStart');
    if (!elBtnStart) return null;
    const lang = resolveLang(doc.documentElement?.lang), loc = LOCALES[lang], session = createQuizSession(lang);
    const friend = parseFriendChallenge(win.location?.search || '');
    const views = { start: $('viewStart'), quiz: $('viewQuiz'), result: $('viewResult') };
    const elProg = $('progFill'), elStep = $('qStep'), elQText = $('qText'), elOptList = $('optList');
    const elRing = $('scoreRing'), elVerdict = $('verdictTitle'), elCompare = $('compareBox'), elNotes = $('notesList');
    const elBtnCopy = $('btnCopyLink');
    if (friend && $('friendBanner')) { $('friendBanner').textContent = loc.bannerText(friend.name, friend.nice); $('friendBanner').classList.add('show'); }

    const pool = (parent, tag, count, setup) => {
      const items = new Array(count), frag = doc.createDocumentFragment();
      for (let i = 0; i < count; i++) { const n = doc.createElement(tag); setup(n, i); items[i] = n; frag.appendChild(n); }
      parent.textContent = ''; parent.appendChild(frag); return items;
    };
    const optPool = pool(elOptList, 'button', MAX_OPT_COUNT, (b, i) => { b.type = 'button'; b.className = 'opt-btn'; b.dataset.opt = String(i); b.hidden = true; });
    const notePool = pool(elNotes, 'li', MAX_NOTES, () => {});
    const origCopyLabel = elBtnCopy ? elBtnCopy.textContent : '';
    let activeView = 'start', lastProg = '', copyTimer = null, bgCanvas = null, outCanvas = null;

    const showView = (name) => {
      if (activeView === name) return;
      views[activeView]?.classList.remove('active');
      views[name]?.classList.add('active');
      activeView = name;
    };
    const renderQuestion = (snap) => {
      const width = `${snap.progressPct}%`;
      if (width !== lastProg) { elProg.style.width = width; lastProg = width; }
      const row = loc.questions[snap.idx];
      elStep.textContent = loc.stepText(snap.idx);
      elQText.textContent = row[0];
      for (let i = 0; i < MAX_OPT_COUNT; i++) {
        const b = optPool[i], opt = row[i + 1], vis = Boolean(opt);
        if (vis && b.textContent !== opt[0]) b.textContent = opt[0];
        if (b.hidden === vis) b.hidden = !vis;
      }
    };
    const renderResult = (snap) => {
      elRing.textContent = loc.scoreText(snap.finalPct);
      elRing.style.color = snap.verdict.color;
      elVerdict.textContent = `${snap.userName}: ${snap.verdict.title}`;
      for (let i = 0; i < MAX_NOTES; i++) {
        const li = notePool[i], has = i < snap.notes.length;
        if (has) li.textContent = `✅ ${snap.notes[i]}`;
        li.hidden = !has;
      }
      if (friend) { elCompare.textContent = loc.compareText(friend.name, compareScores(snap.finalPct, friend.nice).delta, snap.finalPct); elCompare.classList.add('show'); }
      else elCompare.classList.remove('show');
      showView('result');
    };

    elOptList.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('button.opt-btn');
      const snap = btn && !btn.hidden ? session._answerMut(Number(btn.dataset.opt)) : null;
      if (snap) snap.state === 'result' ? renderResult(snap) : renderQuestion(snap);
    });
    elBtnStart.addEventListener('click', () => { const s = session._startMut($('nameInput')?.value || ''); showView('quiz'); renderQuestion(s); });
    $('btnAgain')?.addEventListener('click', () => { session._resetMut(); showView('start'); });
    elBtnCopy?.addEventListener('click', () => {
      const s = session.getState(), url = buildShareUrl(win.location?.href || '', s.userName, s.finalPct, lang);
      const msg = loc.shareMsg(s.finalPct, s.verdict?.title || '', url);
      win.navigator?.clipboard?.writeText?.(msg).then(() => {
        elBtnCopy.textContent = loc.copiedLabel;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => { elBtnCopy.textContent = origCopyLabel; copyTimer = null; }, 2600);
      }, () => {});
    });
    $('btnDownloadCert')?.addEventListener('click', () => {
      const s = session._raw, spec = getCertificateSpec(s.userName, s.finalPct, lang, win.location?.href || '');
      if (!bgCanvas) {
        bgCanvas = doc.createElement('canvas'); bgCanvas.width = spec.width; bgCanvas.height = spec.height;
        const bg = bgCanvas.getContext('2d'), grad = bg.createLinearGradient(0, 0, spec.width, spec.height);
        grad.addColorStop(0, '#1e0b22'); grad.addColorStop(1, '#0f172a');
        bg.fillStyle = grad; bg.fillRect(0, 0, spec.width, spec.height);
        for (const [box, color, lw] of [[spec.outerBorder, '#fbbf24', 6], [spec.innerBorder, 'rgba(225,29,72,0.7)', 2]]) {
          bg.strokeStyle = color; bg.lineWidth = lw; bg.strokeRect(box.x, box.y, box.w, box.h);
        }
        outCanvas = doc.createElement('canvas'); outCanvas.width = spec.width; outCanvas.height = spec.height;
      }
      const g = outCanvas.getContext('2d'); g.drawImage(bgCanvas, 0, 0); g.textAlign = 'center';
      for (const ln of spec.lines) { g.fillStyle = ln.color; g.font = ln.font; g.fillText(ln.text, spec.centerX, ln.y, spec.maxTextWidth); }
      const a = doc.createElement('a'); a.download = spec.filename; a.href = outCanvas.toDataURL('image/png'); a.click();
    });
    return { session, renderQuestion, renderResult, showView };
  }

  const api = Object.freeze({
    POINT_ROWS, OPT_COUNTS, OPT_OFFSETS, FLAT_POINTS, Q_COUNT, MAX_OPT_COUNT, MAX_NAME_LEN, MAX_NOTES,
    MIN_SCORE_FLOOR, MAX_SCORE, MIN_POSSIBLE_PTS: minPossiblePts, MAX_POSSIBLE_PTS: maxPossiblePts,
    TIER_THRESHOLDS, VERDICT_IDX_LUT, SCORE_DIST, LOCALES,
    resolveLang, sanitizeName, parseNiceScore, parseFriendChallenge, computeScore, clampPct,
    computeScoreDistributionDP, getExactPercentile, getVerdict, scoreAnswers, compareScores,
    stripQueryHash, buildShareUrl, getCertificateSpec, createQuizSession, classifyAnalyticsEvent,
    mountQuizUI, bindMatrixAnalytics,
  });

  if (typeof document !== 'undefined' && typeof window !== 'undefined') { bindMatrixAnalytics(document, window); mountQuizUI(document, window); }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NiceOrNaughty = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
