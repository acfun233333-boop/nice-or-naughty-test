// 2026 Official Nice or Naughty List Test — Viral Friend Compare + Certificate PNG Export
(function () {
  const QUESTIONS = [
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

  let userName = 'You';
  let idx = 0;
  let totalPts = 0;
  let pickedNotes = [];
  let finalPct = 0;
  let finalTitle = '';

  if (friendName && friendNice >= 0 && friendNice <= 100) {
    elFriendBanner.textContent = `🎅 ${friendName} scored ${friendNice}% NICE on the 2026 List! Take the 15-second test to see if you're nicer than ${friendName}!`;
    elFriendBanner.classList.add('show');
  }

  function showView(v) {
    [elStartView, elQuizView, elResultView].forEach(el => el.classList.remove('active'));
    v.classList.add('active');
  }

  function renderQuestion() {
    const item = QUESTIONS[idx];
    elProgFill.style.width = `${Math.round((idx / QUESTIONS.length) * 100)}%`;
    elQStep.textContent = `Question ${idx + 1} of ${QUESTIONS.length}`;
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
    elScoreRing.textContent = `${finalPct}% NICE`;
    elScoreRing.style.color = v.color;
    elVerdict.textContent = `${userName}: ${v.title}`;

    elNotes.innerHTML = pickedNotes.slice(0, 4).map(n => `<li>✅ ${n}</li>`).join('');

    if (friendName && friendNice >= 0 && friendNice <= 100) {
      const diff = finalPct - friendNice;
      if (diff > 0) elCompareBox.textContent = `🏆 You are ${diff}% NICER than ${friendName}! Send your link back to rub it in!`;
      else if (diff < 0) elCompareBox.textContent = `😈 ${friendName} beat you by ${Math.abs(diff)}% on the Nice List!`;
      else elCompareBox.textContent = `🤝 Exact tie! Both you and ${friendName} scored ${finalPct}% NICE!`;
      elCompareBox.classList.add('show');
    } else {
      elCompareBox.classList.remove('show');
    }

    showView(elResultView);
  }

  function getShareUrl() {
    const base = window.location.origin + window.location.pathname;
    const cleanName = userName === 'You' ? 'MyFriend' : userName;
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
    g.fillText('OFFICIAL NORTH POLE 2026 AUDIT CERTIFICATE', 420, 86);
    g.fillStyle = '#ffffff'; g.font = '900 44px sans-serif';
    g.fillText(userName.toUpperCase(), 420, 154);
    g.fillStyle = finalPct >= 50 ? '#34d399' : '#fb7185'; g.font = '900 76px sans-serif';
    g.fillText(`${finalPct}% NICE`, 420, 248);
    g.fillStyle = '#fde68a'; g.font = '800 28px sans-serif';
    g.fillText(finalTitle.replace(/^[^\s]+\s/, ''), 420, 304);
    g.fillStyle = '#cbd5e1'; g.font = '600 18px sans-serif';
    g.fillText('Compare your 2026 Nice Score at:', 420, 366);
    g.fillStyle = '#38bdf8'; g.font = '700 16px sans-serif';
    g.fillText(window.location.origin + window.location.pathname, 420, 396);

    const a = document.createElement('a');
    a.download = `nice-or-naughty-2026-${finalPct}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  }

  elBtnStart.addEventListener('click', () => {
    const raw = (elNameInput.value || '').trim().replace(/[<>]/g, '').slice(0, 20);
    userName = raw || 'You';
    idx = 0; totalPts = 0; pickedNotes = [];
    showView(elQuizView);
    renderQuestion();
  });

  elBtnCopy.addEventListener('click', () => {
    const shareMsg = `🎅 I just scored ${finalPct}% NICE (${finalTitle}) on the 2026 Nice or Naughty List! Think you're nicer than me? Compare here: ${getShareUrl()}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareMsg).then(() => {
        elBtnCopy.textContent = '✅ Challenge Link Copied!';
        setTimeout(() => { elBtnCopy.textContent = '🔗 Challenge Friends (Copy Link)'; }, 2600);
      });
    }
  });

  elBtnCert.addEventListener('click', downloadCertificate);
  elBtnAgain.addEventListener('click', () => showView(elStartView));
})();
