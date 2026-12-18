// 2026 Official Nice or Naughty List Test — Viral Friend Compare + Certificate PNG Export
(function () {
  const IS_ZH = (document.documentElement.lang || '').toLowerCase().startsWith('zh');
  const QUESTIONS_EN = [
    {
      q: "1. In 2026, how often did you return your shopping cart to the corral in the rain?",
      opts: [
        { t: "😇 Always — even during a blizzard", pts: 15, note: "Shopping cart return champion." },
        { t: "🙂 Most of the time, unless I'm running late", pts: 10, note: "Solid citizen energy." },
        { t: "😅 I leave it nicely propped on a curb", pts: 4, note: "Mild curb-cart criminal." },
        { t: "😈 Chaos mode: wherever the wind takes it", pts: 0, note: "Santa's elves had to dodge your stray cart." }
      ]
    },
    {
      q: "2. Be honest: did you leave a friend on 'Read' for 3+ days in 2026?",
      opts: [
        { t: "😇 Never! I reply within minutes", pts: 15, note: "Elite text responder." },
        { t: "🙂 Once or twice because I replied in my head", pts: 9, note: "Mental-reply offender (forgiven)." },
        { t: "😬 Monthly habit — social battery permanently at 4%", pts: 4, note: "Chronic ghosting suspected." },
        { t: "😈 I turned off Read Receipts to hide the evidence", pts: 1, note: "Suspiciously stealthy texter." }
      ]
    },
    {
      q: "3. Have you secretly eaten holiday cookies or snacks saved for guests?",
      opts: [
        { t: "😇 Not a single crumb! I even baked extra", pts: 14, note: "Protected the sacred cookie jar." },
        { t: "🙂 Only one... for quality control", pts: 10, note: "Self-appointed snack inspector." },
        { t: "😬 Half the tray, then rearranged them to look full", pts: 3, note: "Master of snack camouflage." },
        { t: "😈 Ate the whole box and blamed the dog", pts: 0, note: "Framed an innocent pet before Christmas." }
      ]
    },
    {
      q: "4. Did you ever skip the intro or spoil a show/movie for a friend this year?",
      opts: [
        { t: "😇 Zero spoilers — my lips are sealed", pts: 14, note: "Trusted spoiler vault." },
        { t: "🙂 I only hinted 'just wait till episode 5...'", pts: 9, note: "Borderline teaser." },
        { t: "😈 Accidentally dropped a massive plot twist", pts: 2, note: "Elves put a spoiler warning on your stocking." }
      ]
    },
    {
      q: "5. How do you treat baristas, delivery drivers, and service workers?",
      opts: [
        { t: "😇 Always polite, generous tips, big thank-yous", pts: 15, note: "Verified North Pole VIP kindness." },
        { t: "🙂 Friendly and respectful every time", pts: 12, note: "Good manners confirmed." },
        { t: "😬 Usually fine, occasionally grumpy before coffee", pts: 5, note: "Needs emergency hot cocoa." }
      ]
    },
    {
      q: "6. Did you re-gift a mug, candle, or mystery present in 2026?",
      opts: [
        { t: "😇 Never — every gift is hand-picked", pts: 13, note: "Thoughtful gift curator." },
        { t: "🙂 Yes, to someone who actually loved it (eco-friendly!)", pts: 9, note: "Certified sustainable re-gifter." },
        { t: "😈 Forgot to remove the original gift tag...", pts: 1, note: "Caught red-handed with a recycled tag." }
      ]
    },
    {
      q: "7. Final check: When you finish this test, will you check if your friends are naughtier?",
      opts: [
        { t: "😇 Yes! Sharing good holiday vibes", pts: 14, note: "Spreads festive cheer." },
        { t: "😈 Only to prove I'm officially better than them", pts: 8, note: "Competitively festive." },
        { t: "🤫 Keeping my score top-secret", pts: 5, note: "Mysterious holiday spirit." }
      ]
    }
  ];

  const QUESTIONS_ZH = [
    {
      q: "1. 2026 年下雨天去超市，你有多常把购物车乖乖推回指定归还处？",
      opts: [
        { t: "😇 每次都推回——哪怕外面正在下暴雪", pts: 15, note: "超市购物车归还模范市民。" },
        { t: "🙂 大多数时候会推，除非实在赶时间", pts: 10, note: "靠谱好公民气场拉满。" },
        { t: "😅 整齐地架在马路牙子上假装很规范", pts: 4, note: "轻度路边停放惯犯。" },
        { t: "😈 随缘混沌模式：风吹到哪算哪", pts: 0, note: "圣诞小精灵被迫躲避你的野生购物车。" }
      ]
    },
    {
      q: "2. 说实话：2026 年你有没有对朋友的消息“已读不回”超过 3 天？",
      opts: [
        { t: "😇 从来没有！几乎都是秒回", pts: 15, note: "顶级社交秒回王者。" },
        { t: "🙂 偶尔一两次，因为我在脑子里已经回过了", pts: 9, note: "意念回复选手（情有可原）。" },
        { t: "😬 每月常规操作——社交电量常年 4%", pts: 4, note: "疑似间歇性失踪人口。" },
        { t: "😈 早就关了已读回执，主打一个毁尸灭迹", pts: 1, note: "极具侦查意识的潜行回复者。" }
      ]
    },
    {
      q: "3. 你有没有偷吃过家里留给客人的节日曲奇或零食？",
      opts: [
        { t: "😇 一口没碰！甚至还额外多烤了一盘", pts: 14, note: "神圣饼干罐的忠实守护者。" },
        { t: "🙂 只吃了一块……纯粹为了质检试毒", pts: 10, note: "自封首席零食质检官。" },
        { t: "😬 炫了一大半，然后重新摆盘假装没少", pts: 3, note: "零食伪装艺术大师。" },
        { t: "😈 整盒吃光还顺手甩锅给家里的宠物", pts: 0, note: "在圣诞前夜栽赃无辜小动物。" }
      ]
    },
    {
      q: "4. 今年你有没有不小心向朋友剧透热门电影或新剧？",
      opts: [
        { t: "😇 零剧透——我的嘴比保险箱还严", pts: 14, note: "值得信赖的防剧透保险库。" },
        { t: "🙂 只稍微暗示了一句“你看到第 5 集就知道了……”", pts: 9, note: "边缘吊胃口选手。" },
        { t: "😈 一激动直接把大结局反转脱口而出", pts: 2, note: "小精灵给你的圣诞袜贴上了剧透警告。" }
      ]
    },
    {
      q: "5. 平时面对咖啡师、外卖骑手和餐饮服务人员，你的态度是？",
      opts: [
        { t: "😇 永远礼貌道谢、五星好评拉满", pts: 15, note: "北极认证 VIP 级暖心善意。" },
        { t: "🙂 每次都很友善客气、互相尊重", pts: 12, note: "礼貌教养满分确认。" },
        { t: "😬 平时还行，没喝咖啡前偶尔有点起床气", pts: 5, note: "急需一杯热可可续命。" }
      ]
    },
    {
      q: "6. 2026 年你有没有把别人送的马克杯、香薰或礼盒“借花献佛”转送过？",
      opts: [
        { t: "😇 从未转送——每份礼物都是亲手挑选", pts: 13, note: "用心挑礼的宝藏送礼官。" },
        { t: "🙂 转送给了真正喜欢它的人（绿色环保！）", pts: 9, note: "认证可持续发展送礼达人。" },
        { t: "😈 转送了，但忘了撕掉原来的贺卡标签……", pts: 1, note: "带着原标签被当场抓包。" }
      ]
    },
    {
      q: "7. 最后一题：测完之后，你会不会把链接发给朋友看看谁更淘气？",
      opts: [
        { t: "😇 会呀！一起分享节日快乐氛围", pts: 14, note: "节日欢乐传播大使。" },
        { t: "😈 当然会，但只是为了证明我比他们更乖", pts: 8, note: "胜负欲拉满的节日卷王。" },
        { t: "🤫 悄悄保存，把分数设为最高机密", pts: 5, note: "神秘低调的冬日隐士。" }
      ]
    }
  ];

  const QUESTIONS = IS_ZH ? QUESTIONS_ZH : QUESTIONS_EN;

  const params = new URLSearchParams(window.location.search);
  const friendName = (params.get('friend') || '').replace(/[<>]/g, '').slice(0, 20);
  const friendNice = parseInt(params.get('nice') || '-1', 10);

  const elFriendBanner = document.getElementById('friendBanner');
  const elStartView = document.getElementById('viewStart');
  const elQuizView = document.getElementById('viewQuiz');
  const elResultView = document.getElementById('viewResult');
  const elNameInput = document.getElementById('nameInput');
  const elBtnStart = document.getElementById('btnStart');
  const elProgFill = document.getElementById('progFill');
  const elQStep = document.getElementById('qStep');
  const elQText = document.getElementById('qText');
  const elOptList = document.getElementById('optList');
  const elScoreRing = document.getElementById('scoreRing');
  const elVerdict = document.getElementById('verdictTitle');
  const elCompareBox = document.getElementById('compareBox');
  const elNotes = document.getElementById('notesList');
  const elBtnCopy = document.getElementById('btnCopyLink');
  const elBtnCert = document.getElementById('btnDownloadCert');
  const elBtnAgain = document.getElementById('btnAgain');

  let userName = IS_ZH ? '你' : 'You';
  let idx = 0;
  let totalPts = 0;
  let pickedNotes = [];
  let finalPct = 0;
  let finalTitle = '';

  if (friendName && friendNice >= 0 && friendNice <= 100) {
    elFriendBanner.textContent = IS_ZH ? `🎅 好友 ${friendName} 的 2026 乖孩子指数为 ${friendNice}%！花 15 秒测测你是不是比 ${friendName} 更乖！` : `🎅 ${friendName} scored ${friendNice}% NICE on the 2026 List! Take the 15-second test to see if you're nicer than ${friendName}!`;
    elFriendBanner.classList.add('show');
  }

  function showView(v) {
    [elStartView, elQuizView, elResultView].forEach(el => el.classList.remove('active'));
    v.classList.add('active');
  }

  function renderQuestion() {
    const item = QUESTIONS[idx];
    elProgFill.style.width = `${Math.round((idx / QUESTIONS.length) * 100)}%`;
    elQStep.textContent = IS_ZH ? `第 ${idx + 1} 题 / 共 ${QUESTIONS.length} 题` : `Question ${idx + 1} of ${QUESTIONS.length}`;
    elQText.textContent = item.q;
    elOptList.innerHTML = '';
    item.opts.forEach(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn';
      b.textContent = opt.t;
      b.addEventListener('click', () => {
        totalPts += opt.pts;
        pickedNotes.push(opt.note);
        idx += 1;
        if (idx >= QUESTIONS.length) showResult();
        else renderQuestion();
      });
      elOptList.appendChild(b);
    });
  }

  function getVerdict(pct) {
    if (IS_ZH) {
      if (pct >= 88) return { title: '😇 北极认证顶级大圣人', color: '#34d399' };
      if (pct >= 70) return { title: '🎄 官方乖孩子榜 VIP', color: '#38bdf8' };
      if (pct >= 48) return { title: '😏 混乱善良小精灵（及格边缘！）', color: '#fbbf24' };
      if (pct >= 25) return { title: '😈 淘气鬼榜潜力新星', color: '#fb7185' };
      return { title: '🪨 专业煤炭收藏家', color: '#ef4444' };
    }
    if (pct >= 88) return { title: '😇 Certified North Pole Saint', color: '#34d399' };
    if (pct >= 70) return { title: '🎄 Official Nice List VIP', color: '#38bdf8' };
    if (pct >= 48) return { title: '😏 Chaotic Good Elf (Borderline!)', color: '#fbbf24' };
    if (pct >= 25) return { title: '😈 Naughty List Rising Star', color: '#fb7185' };
    return { title: '🪨 Professional Coal Collector', color: '#ef4444' };
  }

  function showResult() {
    finalPct = Math.max(5, Math.min(100, Math.round((totalPts / 100) * 100)));
    const v = getVerdict(finalPct);
    finalTitle = v.title;
    elScoreRing.textContent = IS_ZH ? `${finalPct}% 乖孩子` : `${finalPct}% NICE`;
    elScoreRing.style.color = v.color;
    elVerdict.textContent = `${userName}: ${v.title}`;

    elNotes.innerHTML = pickedNotes.slice(0, 4).map(n => `<li>✅ ${n}</li>`).join('');

    if (friendName && friendNice >= 0 && friendNice <= 100) {
      const diff = finalPct - friendNice;
      if (diff > 0) elCompareBox.textContent = IS_ZH ? `🏆 你比 ${friendName} 更乖 ${diff}%！快把你的链接发回去炫耀吧！` : `🏆 You are ${diff}% NICER than ${friendName}! Send your link back to rub it in!`;
      else if (diff < 0) elCompareBox.textContent = IS_ZH ? `😈 ${friendName} 在乖孩子榜上领先你 ${Math.abs(diff)}%！` : `😈 ${friendName} beat you by ${Math.abs(diff)}% on the Nice List!`;
      else elCompareBox.textContent = IS_ZH ? `🤝 完美平局！你和 ${friendName} 都是 ${finalPct}% 乖孩子！` : `🤝 Exact tie! Both you and ${friendName} scored ${finalPct}% NICE!`;
      elCompareBox.classList.add('show');
    } else {
      elCompareBox.classList.remove('show');
    }

    showView(elResultView);
  }

  function getShareUrl() {
    const base = window.location.origin + window.location.pathname;
    const cleanName = (userName === 'You' || userName === '你') ? (IS_ZH ? '好友' : 'MyFriend') : userName;
    return `${base}?friend=${encodeURIComponent(cleanName)}&nice=${finalPct}`;
  }

  function downloadCertificate() {
    const c = document.createElement('canvas');
    c.width = 840; c.height = 460;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 840, 460);
    bg.addColorStop(0, '#1e0b22');
    bg.addColorStop(1, '#0f172a');
    g.fillStyle = bg;
    g.fillRect(0, 0, 840, 460);
    g.strokeStyle = '#fbbf24'; g.lineWidth = 6; g.strokeRect(20, 20, 800, 420);
    g.strokeStyle = 'rgba(225,29,72,0.7)'; g.lineWidth = 2; g.strokeRect(32, 32, 776, 396);

    g.fillStyle = '#fbbf24'; g.font = '900 22px sans-serif'; g.textAlign = 'center';
    g.fillText(IS_ZH ? '2026 北极圣诞老人官方审核证书' : 'OFFICIAL NORTH POLE 2026 AUDIT CERTIFICATE', 420, 86);
    g.fillStyle = '#ffffff'; g.font = '900 44px sans-serif';
    g.fillText(userName.toUpperCase(), 420, 154);
    g.fillStyle = finalPct >= 50 ? '#34d399' : '#fb7185'; g.font = '900 76px sans-serif';
    g.fillText(IS_ZH ? `${finalPct}% 乖孩子` : `${finalPct}% NICE`, 420, 248);
    g.fillStyle = '#fde68a'; g.font = '800 28px sans-serif';
    g.fillText(finalTitle.replace(/^[^\s]+\s/, ''), 420, 304);
    g.fillStyle = '#cbd5e1'; g.font = '600 18px sans-serif';
    g.fillText(IS_ZH ? '测测你的 2026 乖孩子指数：' : 'Compare your 2026 Nice Score at:', 420, 366);
    g.fillStyle = '#38bdf8'; g.font = '700 16px sans-serif';
    g.fillText(window.location.origin + window.location.pathname, 420, 396);

    const a = document.createElement('a');
    a.download = `nice-or-naughty-2026-${finalPct}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  }

  elBtnStart.addEventListener('click', () => {
    const raw = (elNameInput.value || '').trim().replace(/[<>]/g, '').slice(0, 20);
    userName = raw || (IS_ZH ? '你' : 'You');
    idx = 0; totalPts = 0; pickedNotes = [];
    showView(elQuizView);
    renderQuestion();
  });

  elBtnCopy.addEventListener('click', () => {
    const shareMsg = IS_ZH
      ? `🎅 我在 2026 圣诞老人乖孩子测试中获得 ${finalPct}% 乖孩子（${finalTitle}）！觉得你比我更乖？来测测对比一下：${getShareUrl()}`
      : `🎅 I just scored ${finalPct}% NICE (${finalTitle}) on the 2026 Nice or Naughty List! Think you're nicer than me? Compare here: ${getShareUrl()}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareMsg).then(() => {
        elBtnCopy.textContent = IS_ZH ? '✅ 好友对比链接已复制！' : '✅ Challenge Link Copied!';
        setTimeout(() => { elBtnCopy.textContent = IS_ZH ? '🔗 复制好友 PK 挑战链接' : '🔗 Challenge Friends (Copy Link)'; }, 2600);
      });
    }
  });

  elBtnCert.addEventListener('click', downloadCertificate);
  elBtnAgain.addEventListener('click', () => showView(elStartView));
})();
