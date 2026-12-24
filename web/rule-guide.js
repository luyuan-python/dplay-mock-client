(() => {
  'use strict';

  // 1:1 移植自 dplay-admin-webapp/src/pages/Games/RuleGuide/ (ruleGuideData.ts + GameRuleGuide.tsx)
  const PHASES_PER_SCENE = 4;
  const GUIDE_SPEED_OPTIONS = [
    { key: '0.25x', label: '🐢 超慢 0.25×', ms: 6600 },
    { key: '0.5x', label: '🐌 极慢 0.5×', ms: 3300 },
    { key: '0.75x', label: '慢速 0.75×', ms: 2200 },
    { key: '1x', label: '正常 1×', ms: 1650 },
    { key: '1.5x', label: '较快 1.5×', ms: 1100 },
    { key: '2x', label: '⚡ 快速 2×', ms: 825 },
    { key: '3x', label: '🚀 极快 3×', ms: 550 },
  ];

  const RULE_GUIDE_GAMES = {
    cruise: {
      id: 'cruise',
      gameCode: 'casual-cascade-cruise',
      name: '邮轮连消',
      icon: '🛳️',
      tagline: '6 条实体纸圈轴带 · 4×6 盘面 · 4096 路 · 夺宝免费旋转',
      summaryBadges: ['实体轴带（98格纸圈）', '4×6 共 4096 路', '夺宝送免费转', '单转封顶 2500×'],
      scenes: [
        {
          id: 'cruise-reel',
          stepNo: 1,
          tabLabel: '纸圈小窗户',
          title: '第 1 幕 · 纸圈小窗户是怎么出盘的？（实体轴带 & 停点）',
          badge: '出盘原理',
          plainText:
            '想象一条 98 格首尾相连的大纸圈（门牌号 0～97，97 号后面接回 0 号），套在每次只露 4 格的硬纸板小窗户后面。点击旋转停在 10 号（停点 Index），窗户就正好露出 10、11、12、13 号；6 个纸圈并排，拼成屏幕上的 6 列 × 4 行。',
          devMapping: [
            { field: 'stop = 10', desc: '本列轴带停点索引（0～97 循环）' },
            { field: 'mid_board[0..3][col]', desc: '取轴带连续 4 格 [10, 11, 12, 13] 填入该列' },
          ],
          stageKind: 'cruise_reel',
        },
        {
          id: 'cruise-drop',
          stepNo: 2,
          tabLabel: '消除与上方补位',
          title: '第 2 幕 · 中奖消掉了，新图标从哪里掉下来？',
          badge: '连消补位',
          plainText:
            '假如窗户里的 11 号和 12 号中奖消掉，剩下的 10 号、13 号像俄罗斯方块一样沉到底部，顶上空出 2 个洞。这时藏在窗户正上面排队的 9 号、8 号会顺着滑进洞里（0 号上面绕回 97 号，因为是圆圈）。',
          devMapping: [
            { field: 'cascades[i].removed', desc: '本轮中奖并消除的格子坐标' },
            { field: 'cascades[i].moves', desc: '未消除旧格向下沉底的位移' },
            { field: 'cascades[i].placed', desc: '从停点上方逆序（9→8→7…）滑入补位的新格' },
          ],
          stageKind: 'cruise_drop',
        },
        {
          id: 'cruise-ways',
          stepNo: 3,
          tabLabel: '4096 路怎么算钱',
          title: '第 3 幕 · 不要求排成一横行！连续列相乘算路数',
          badge: '中奖算分',
          plainText:
            '从最左侧第 1 列起，相同图标在相邻各列连续出现 ≥3 列就中奖，完全不要求在同一横行。若第 1 列命中 1 格、第 2 列命中 2 格、第 3 列命中 1 格，总组合条数（路数）= 1 × 2 × 1 = 2 路，每条路都发奖金。',
          devMapping: [
            { field: 'wins[].count & odds', desc: '左起连续命中列数 → 查赔付表得万分位赔率（实际倍率 = odds ÷ 10000）' },
            { field: 'wins[].ways', desc: '各列命中格数相乘（例：1 × 2 × 1 = 2 路）' },
            { field: 'wins[].pay', desc: 'floor(总注 × 赔率 × 路数 ÷ 10000)（单项向下取整到分，全部参数可验算）' },
          ],
          stageKind: 'cruise_ways',
        },
        {
          id: 'cruise-free',
          stepNo: 4,
          tabLabel: '夺宝免费转 & 封顶',
          title: '第 4 幕 · 免费旋转扣几次钱？单转封顶是什么意思？',
          badge: '免费局与账务',
          plainText:
            '终盘停轴后出现 ≥4 个 🌟 Scatter 即触发免费旋转（4→8 次，每多 1 个 +2 次；免费轴仅有 8 种普通图标，次数在触发时固定）。免费旋转期间不扣本金（0.00），赢的奖金先暂存累计，等全部免费转结束后一次性派发到钱包；单转最高赔付封顶 2500×。',
          devMapping: [
            { field: 'free_spins_awarded', desc: '终盘 ≥4 个夺宝触发免费局，仅主转扣 1 次本金' },
            { field: "mode = 'free' / free_spin", desc: '免费局期间 balance 不变，末转一次性入账 total_win' },
            { field: 'capped = true', desc: '触发单转 2500× 封顶，截断并停盘结算' },
          ],
          stageKind: 'cruise_free',
        },
      ],
    },
    voyage: {
      id: 'voyage',
      gameCode: 'casual-cascade-voyage',
      name: '远航连消',
      icon: '🚢',
      tagline: '4×6 主盘 + 顶部 4 格横轴 · 百搭替代 · 递增连消倍数',
      summaryBadges: ['主盘 4×6 + 顶轴 4 格', '按列权重随机出盘', '⚓ 百搭万能替代', '连消倍数递增'],
      scenes: [
        {
          id: 'voyage-layout',
          stepNo: 1,
          tabLabel: '主盘 + 顶轴 4 格',
          title: '第 1 幕 · 远航盘面多了顶部 4 格横轴，它们归哪一列？',
          badge: '双区盘面',
          plainText:
            '远航连消采用「按列权重随机抽取」出盘（不是固定纸圈）。除了下方 6 列 × 4 行主盘，上方还多了一条 4 格横轴，分别对齐并归属主盘第 2、3、4、5 列——算中奖时，这 4 列各自相当于有 5 个格子可以凑连线。',
          devMapping: [
            {
              field: 'top_board[1..4]',
              desc: "长度为 6 的顶轴数组（首尾为 '#' 占位），下标 1～4 与主盘第 2～5 列 1:1 对齐；layout.top_board = {first_col:1, length:4}",
            },
            { field: 'mid_board[0..3][0..5]', desc: '下方 4 行 × 6 列主盘，按列权重独立抽样' },
          ],
          stageKind: 'voyage_layout',
        },
        {
          id: 'voyage-wild',
          stepNo: 2,
          tabLabel: '百搭与顶轴接力',
          title: '第 2 幕 · ⚓ 百搭像扑克牌赖子，顶轴格也能一起连',
          badge: '百搭算路',
          plainText:
            '⚓ 百搭可以当成任意普通图标帮你把相邻列接上。比如第 1 列主盘、第 2 列主盘、第 3 列顶轴的 ⚓ 百搭、第 4 列主盘连续命中，同样算 4 连中奖，顶轴和主盘在同一列同时命中时还会叠乘路数。',
          devMapping: [
            { field: "symbol = 'W'", desc: '百搭符号，替代普通图标参与左起连续列判定' },
            {
              field: 'wins[].cells / top_cells',
              desc: '主盘命中坐标与顶轴命中列下标（0 起算，如 [2] 表示第 3 列）分开记录',
            },
          ],
          stageKind: 'voyage_wild',
        },
        {
          id: 'voyage-refill',
          stepNo: 3,
          tabLabel: '主盘下落 & 顶轴左推',
          title: '第 3 幕 · 消除后怎么补位？主盘往下掉，顶轴往左推！',
          badge: '双向补位',
          plainText:
            '中奖消除后有两个方向的补位动作同时发生：下方主盘未消除的图标向下沉底、新图标从顶部掉入；上方 4 格横轴则是右侧剩余图标往左推进，空出来的最右边滑入新图标。',
          devMapping: [
            { field: 'removed / moves / placed', desc: '主盘 4×6 的消除、下落与顶补轨迹' },
            { field: 'top_removed / top_moves / top_placed', desc: '顶轴 4 格的消除、左移与右补轨迹' },
          ],
          stageKind: 'voyage_refill',
        },
        {
          id: 'voyage-mult',
          stepNo: 4,
          tabLabel: '连消倍数递增',
          title: '第 4 幕 · 同一转连续消除越久，全场倍数涨得越高',
          badge: '倍数阶梯',
          plainText:
            '同一转内只要持续消除不中断，连消倍数就会按阶梯一路上涨（示例：×1 → ×2 → ×3 → ×5）。当前轮所有中奖图标的基础金额先加总，再统一乘以本轮连消倍数；停轴后下一转重置。注：voyage V1 当前线上配置为 [1]（固定 ×1），配置多档阶梯后按此规则递增。',
          devMapping: [
            {
              field: 'rules.ladder',
              desc: '倍数阶梯配置（如多档 [1, 2, 3, 5]；voyage V1 当前线上为 [1]）',
            },
            { field: 'cascades[i].multiplier', desc: '本轮连消倍数，统一乘入本轮符号合计奖金' },
          ],
          stageKind: 'voyage_mult',
        },
      ],
    },
  };

  const RULE_GUIDE_LIST = [RULE_GUIDE_GAMES.cruise, RULE_GUIDE_GAMES.voyage];

  const STRIP_DEMO_SYMBOLS = {
    6: { icon: '👑', name: 'K', tone: 'rg-sym-demo_K' },
    7: { icon: '👸', name: 'Q', tone: 'rg-sym-demo_Q' },
    8: { icon: '🪙', name: '金元宝', tone: 'rg-sym-demo_Y' },
    9: { icon: '🏺', name: '金色玉饰', tone: 'rg-sym-demo_D' },
    10: { icon: '🅰️', name: 'A', tone: 'rg-sym-demo_A' },
    11: { icon: '🔔', name: '金铃', tone: 'rg-sym-demo_B' },
    12: { icon: '🔔', name: '金铃', tone: 'rg-sym-demo_B' },
    13: { icon: '👑', name: 'K', tone: 'rg-sym-demo_K' },
    14: { icon: '🔮', name: '蓝色宝珠', tone: 'rg-sym-demo_P' },
    97: { icon: '🃏', name: 'J', tone: 'rg-sym-demo_J' },
    0: { icon: '🔮', name: '蓝色宝珠', tone: 'rg-sym-demo_P' },
  };

  const PHASE_CAPTIONS = {
    cruise_reel: [
      '① 拨动 98 格大纸圈开始旋转',
      '② 即将停下（路过 9 号）',
      '③ 停在 10 号！小窗户正好露出 10、11、12、13 号',
      '④ 6 个纸圈并排，拼出屏幕上的 6 列 × 4 行',
    ],
    cruise_drop: [
      '① 窗户当前显示 10、11、12、13 号；上面排着 9 号、8 号',
      '② 11 号、12 号金铃中奖闪亮消除，空出 2 个洞',
      '③ 剩下的 10 号、13 号向下沉到底部，顶部空出 2 格',
      '④ 窗户上方排队的 9 号、8 号顺着滑进顶部空位！',
    ],
    cruise_ways: [
      '① 从第 1 列往右连续 3 列出现金铃（不要求在同一横行）',
      '② 组合路径 1：1列2行 → 2列1行 → 3列3行',
      '③ 组合路径 2：1列2行 → 2列4行 → 3列3行',
      '④ 两条路径合并算奖：1 × 2 × 1 = 2 路，每路都发奖金',
    ],
    cruise_free: [
      '① 终盘出现 4 个 🌟 夺宝 → 送 8 次免费旋转（仅主转扣 1 次本金）',
      '② 免费转本金全为 0.00，免费轴仅 8 种普通图标，奖金暂存累加',
      '③ 最后 1 次免费转完成：整局累计奖金一次性派发入账',
      '④ 单转封顶保护：单转最高赔付 2500×，触顶即截断停盘',
    ],
    voyage_layout: [
      '① 下方 4 行 × 6 列主盘（按列权重随机抽取）',
      '② 上方多出 4 格顶部横轴，对应 top_board[1..4] 对齐第 2～5 列',
      '③ 以第 3 列为例：顶轴 1 格 + 主盘 4 格 = 共 5 格参与连线',
      "④ 双区完整盘面：top_board[1..4]（首尾 '#' 占位）+ mid_board(4×6)",
    ],
    voyage_wild: [
      '① 第 1、2 列有 🥂 香槟，第 3 列主盘没有——快断了？',
      '② 第 3 列顶轴的 ⚓ 百搭发光变身，顶替 🥂 香槟接上！',
      '③ 连上第 4 列主盘 🥂 香槟，达成 4 连中奖！',
      '④ 顶轴与百搭共同计入路数，按 4 连赔率结算奖金',
    ],
    voyage_refill: [
      '① 本轮中奖：第 3 列顶轴与第 2 列主盘高亮',
      '② 中奖格消除消失，顶轴与主盘同时空出洞位',
      '③ 双向移位：主盘旧格向下沉底 ↓，顶轴右侧旧格向左推进 ←',
      '④ 双向补新：主盘从顶部掉落新格 ↓，顶轴从最右侧滑入新格 ←',
    ],
    voyage_mult: [
      '① 第 1 轮消除：符号合计 4.00 × 连消倍数 1 = +4.00 SC',
      '② 第 2 轮连消：符号合计 6.00 × 连消倍数 2 = +12.00 SC',
      '③ 第 3 轮连消：符号合计 5.00 × 连消倍数 3 = +15.00 SC',
      '④ 第 4 轮连消：符号合计 4.00 × 连消倍数 5 = +20.00 SC（本转累计 +51.00）',
    ],
  };

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function modPositive(value, modulus) {
    return ((value % modulus) + modulus) % modulus;
  }

  function getStripWindow(stripLen, stopIndex, windowSize) {
    const out = [];
    for (let i = 0; i < windowSize; i++) out.push(modPositive(stopIndex + i, stripLen));
    return out;
  }

  function getAboveQueue(stripLen, stopIndex, count) {
    const out = [];
    for (let i = 1; i <= count; i++) out.push(modPositive(stopIndex - i, stripLen));
    return out;
  }

  function nextSceneIndex(current, total, delta) {
    return total <= 0 ? 0 : modPositive(current + delta, total);
  }

  function advanceGuideStep(sceneIdx, phase, totalScenes, phasesPerScene) {
    if (totalScenes <= 0 || phasesPerScene <= 0) return { sceneIdx: 0, phase: 0 };
    if (phase + 1 < phasesPerScene) return { sceneIdx, phase: phase + 1 };
    return { sceneIdx: nextSceneIndex(sceneIdx, totalScenes, 1), phase: 0 };
  }

  function resolveRuleGuideGameId(gameCode, hasTopBoard) {
    const normalized = String(gameCode || '').trim().toLowerCase();
    if (normalized.includes('voyage')) return 'voyage';
    if (normalized.includes('cruise')) return 'cruise';
    if (hasTopBoard) return 'voyage';
    return 'cruise';
  }

  function stripMeta(idx) {
    return STRIP_DEMO_SYMBOLS[idx] || { icon: '🃏', name: `格${idx}`, tone: 'rg-sym-demo_K' };
  }

  function renderCruiseReelStage(phase) {
    const stop = phase === 0 ? 6 : phase === 1 ? 9 : 10;
    const visible = getStripWindow(98, stop, 4);
    const above = getAboveQueue(98, stop, 2).reverse();
    const reels = [10, 42, 7, 88, 25, 96];

    return `
      <div class="rg-two-col">
        <div class="rg-strip-col">
          <div class="rg-strip-tip">↑ 窗户上方排队（97 ↔ 0 首尾相连）</div>
          <div class="rg-queue-box">
            ${above.map((idx) => {
              const m = stripMeta(idx);
              return `<div class="rg-queue-item"><span class="rg-mono-sky">#${idx} 号</span><span>${m.icon} ${esc(m.name)}</span></div>`;
            }).join('')}
          </div>
          <div class="rg-window-box">
            <div class="rg-window-head">
              <span>硬纸板小窗户（露 4 格）</span>
              <span class="rg-mono">stop=${stop}</span>
            </div>
            <div class="rg-window-rows ${phase === 0 ? 'rg-anim-roll' : ''}">
              ${visible.map((idx, row) => {
                const m = stripMeta(idx);
                const isStopTop = row === 0 && phase >= 2;
                return `<div class="rg-tile ${m.tone}${isStopTop ? ' rg-ring-white rg-anim-pop' : ''}">
                  <span class="rg-tile-tag">#${idx} 号${isStopTop ? ' ← 停点' : ''}</span>
                  <span>${m.icon} ${esc(m.name)}</span>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
        <div class="rg-panel">
          <div class="rg-panel-title">
            <span>6 个大纸圈并排 = 6 列 × 4 行盘面</span>
            <span class="rg-panel-sub">每条轴 98 格循环</span>
          </div>
          <div class="rg-grid6">
            ${reels.map((colStop, ci) => {
              const active = phase === 3 || ci === 0;
              const colWin = getStripWindow(98, colStop, 4);
              return `<div class="rg-mini-reel${active ? ' active rg-anim-pop' : ''}">
                <div class="rg-mini-reel-head">轴${ci + 1}</div>
                <div class="rg-mini-reel-stop">停#${colStop}</div>
                ${colWin.map((slotIdx) => `<div class="rg-mini-reel-slot">${slotIdx}</div>`).join('')}
              </div>`;
            }).join('')}
          </div>
          <div class="rg-panel-foot">
            看最右边的 <b class="rg-mono-sky">轴 6（停在 96 号）</b>：露出门牌是
            <code class="rg-inline-gold">96 → 97 → 0 → 1</code>，因为纸圈首尾相连！
          </div>
        </div>
      </div>`;
  }

  function renderCruiseDropStage(phase) {
    let queueHtml = '';
    if (phase < 3) {
      queueHtml = [8, 9].map((idx) => {
        const m = stripMeta(idx);
        return `<div class="rg-queue-item${phase === 2 ? ' rg-ring-green' : ''}">
          <span class="rg-mono-sky">#${idx} 号</span>
          <span>${m.icon} ${esc(m.name)} ${phase === 2 ? '↓' : ''}</span>
        </div>`;
      }).join('');
    } else {
      queueHtml = `<div class="rg-queue-item"><span class="rg-mono-sky">#7 号</span><span>👸 Q（下一位待补）</span></div>`;
    }

    let winRows = '';
    if (phase === 0) {
      winRows = [10, 11, 12, 13].map((idx) => {
        const m = stripMeta(idx);
        const hit = idx === 11 || idx === 12;
        return `<div class="rg-tile ${m.tone}${hit ? ' rg-ring-amber' : ''}">
          <span class="rg-tile-tag">#${idx} 号</span>
          <span>${m.icon} ${esc(m.name)}${hit ? ' ✨' : ''}</span>
        </div>`;
      }).join('');
    } else if (phase === 1) {
      winRows = [10, 11, 12, 13].map((idx) => {
        const m = stripMeta(idx);
        const hit = idx === 11 || idx === 12;
        return `<div class="${hit ? 'rg-tile rg-tile-vanish rg-anim-vanish' : `rg-tile ${m.tone}`}">
          <span class="rg-tile-tag">#${idx} 号</span>
          <span>${hit ? '💥 消除' : `${m.icon} ${esc(m.name)}`}</span>
        </div>`;
      }).join('');
    } else if (phase === 2) {
      winRows = `
        <div class="rg-tile-hole">空洞 1（等 8 号滑入）</div>
        <div class="rg-tile-hole">空洞 2（等 9 号滑入）</div>
        <div class="rg-tile rg-sym-demo_A rg-ring-sky rg-anim-drop"><span class="rg-tile-tag">#10 号 ↓</span><span>🅰️ A（沉底）</span></div>
        <div class="rg-tile rg-sym-demo_K"><span class="rg-tile-tag">#13 号</span><span>👑 K（不动）</span></div>`;
    } else {
      winRows = `
        <div class="rg-tile rg-sym-demo_Y rg-ring-green rg-anim-drop"><span class="rg-tile-tag">#8 号 新补</span><span>🪙 金元宝</span></div>
        <div class="rg-tile rg-sym-demo_D rg-ring-green rg-anim-drop"><span class="rg-tile-tag">#9 号 新补</span><span>🏺 金色玉饰</span></div>
        <div class="rg-tile rg-sym-demo_A"><span class="rg-tile-tag">#10 号</span><span>🅰️ A</span></div>
        <div class="rg-tile rg-sym-demo_K"><span class="rg-tile-tag">#13 号</span><span>👑 K</span></div>`;
    }

    const steps = [
      { p: 0, tag: '初始', text: '窗户露出 10、11、12、13 号；11 与 12 号命中中奖。' },
      { p: 1, tag: 'removed', text: '11 号与 12 号消除消失，中间腾出 2 个空洞。' },
      { p: 2, tag: 'moves', text: '10 号受重力向下沉到 13 号正上方，2 个空洞集中到顶部。' },
      { p: 3, tag: 'placed', text: '窗户上方排队的 9 号先滑入、8 号紧随其后补满！若退到 0 号上面则接回 97 号。' },
    ];

    return `
      <div class="rg-two-col">
        <div class="rg-strip-col">
          <div class="rg-strip-tip">${phase < 3 ? '窗户上方排队的门牌（按 9→8 下滑）' : '9 号、8 号已滑入窗户，上方轮到 7 号'}</div>
          <div class="rg-queue-box">${queueHtml}</div>
          <div class="rg-window-box">
            <div class="rg-window-head">
              <span>硬纸板小窗户</span>
              <span class="rg-mono">${phase === 0 ? '开局' : phase === 1 ? 'removed' : phase === 2 ? 'moves ↓' : 'placed ↓'}</span>
            </div>
            <div class="rg-window-rows">${winRows}</div>
          </div>
        </div>
        <div class="rg-step-list">
          ${steps.map((it) => `<div class="rg-step-card${phase === it.p ? ' active' : ''}">
            <span class="rg-tile-tag rg-mono-sky" style="margin-right:8px;">${esc(it.tag)}</span>${esc(it.text)}
          </div>`).join('')}
        </div>
      </div>`;
  }

  function renderCruiseWaysStage(phase) {
    const hitSet = new Set(['1-0', '0-1', '3-1', '2-2']);
    const path1 = new Set(['1-0', '0-1', '2-2']);
    const path2 = new Set(['1-0', '3-1', '2-2']);
    const cells = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const key = `${r}-${c}`;
        const isHit = hitSet.has(key);
        const inActive = phase === 1 ? path1.has(key) : phase === 2 ? path2.has(key) : isHit;
        const cls = isHit
          ? `rg-cell rg-sym-demo_B ${inActive ? 'rg-ring-amber rg-anim-pop' : 'rg-cell-dim'}`
          : (c === 3 ? 'rg-cell rg-cell-break' : 'rg-cell');
        const body = isHit
          ? '<span>🔔</span><span style="font-size:8.5px;">金铃</span>'
          : (c === 3 && r === 1 ? '<span style="font-size:9px;">无命中</span>' : '<span>·</span>');
        cells.push(`<div class="${cls}">${body}</div>`);
      }
    }
    const cols = [
      { label: '列1: 1格', cls: 'ok' },
      { label: '列2: 2格', cls: 'ok' },
      { label: '列3: 1格', cls: 'ok' },
      { label: '列4: 中断', cls: 'break' },
      { label: '列5', cls: '' },
      { label: '列6', cls: '' },
    ];
    let formula = '';
    if (phase === 0) formula = '<div>连续命中列数：第 1 列 → 第 2 列 → 第 3 列（共 3 连，第 4 列中断）</div>';
    else if (phase === 1) formula = '<div class="rg-anim-pop">路 1 高亮：1列2行(金铃) → 2列1行(金铃) → 3列3行(金铃)</div>';
    else if (phase === 2) formula = '<div class="rg-anim-pop rg-mono-sky">路 2 高亮：1列2行(金铃) → 2列4行(金铃) → 3列3行(金铃)</div>';
    else formula = '<div class="rg-anim-pop"><div class="rg-mono-sky">总路数 = 列1(1) × 列2(2) × 列3(1) = 2 路</div><div>奖金 = floor(总注 1.00 × 赔率 10000(3连=1×) × 路数 2 ÷ 10000) = +2.00 SC</div></div>';

    return `
      <div>
        <div class="rg-board-box">
          <div class="rg-grid6">${cells.join('')}</div>
          <div class="rg-grid6" style="margin-top:8px;">
            ${cols.map((col) => `<div class="rg-col-count ${col.cls}">${col.label}</div>`).join('')}
          </div>
        </div>
        <div class="rg-formula-bar">${formula}</div>
      </div>`;
  }

  function renderCruiseFreeStage(phase) {
    const steps = [
      {
        title: '① 主游戏触发',
        detail: '扣本金 −1.00 SC · 终盘命中 4 个 🌟 夺宝 → 送 8 次免费转',
        wallet: '钱包变动 −1.00（主转奖金暂存）',
      },
      {
        title: '② 免费转第 1～7 转',
        detail: '扣本金 0.00 SC（免费）· 免费轴仅含 8 种普通图标 · 奖金累计暂存',
        wallet: '钱包变动 0.00（暂存奖金持续累加）',
      },
      {
        title: '③ 最后 1 次免费转完结',
        detail: '整局奖金 = 主转(+3.00) + 免费累计(+25.50) = +28.50 SC',
        wallet: '一次性派彩 +28.50 · 玩家净输赢 = 结算奖金 28.50 − 投注本金 1.00 = +27.50',
      },
      {
        title: '④ 单转封顶保护（2500×）',
        detail: '单转上限 = 总注 1.00（1.00 × 1 × 1）× 封顶 2500 = 2500.00 SC',
        wallet: '超过上限按 2500.00 实计并立即停盘（capped = true）',
      },
    ];
    return `
      <div class="rg-col-stack">
        <div class="rg-scatter-row">
          ${['🌟 夺宝 #1', '🌟 夺宝 #2', '🌟 夺宝 #3', '🌟 夺宝 #4'].map((label) =>
            `<span class="rg-tile ${phase === 0 ? 'rg-sym-demo_Scatter rg-anim-pop' : 'rg-cell-dim rg-scatter-dim'}">${label}</span>`
          ).join('')}
        </div>
        <div class="rg-grid2">
          ${steps.map((s, idx) => `<div class="rg-step-card purple${phase === idx ? ' active rg-anim-pop' : ''}">
            <div class="rg-gold-bold">${s.title}</div>
            <div style="margin-top:3px;line-height:1.45;">${s.detail}</div>
            <div class="rg-wallet-line">${s.wallet}</div>
          </div>`).join('')}
        </div>
      </div>`;
  }

  function renderVoyageLayoutStage(phase) {
    const slots = [
      { idx: 1, col: 2, icon: '🛥️' },
      { idx: 2, col: 3, icon: '⚓' },
      { idx: 3, col: 4, icon: '🥂' },
      { idx: 4, col: 5, icon: '💎' },
    ];
    const mainCells = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const colNo = c + 1;
        const isCol3 = phase === 2 && colNo === 3;
        mainCells.push(`<div class="rg-cell${isCol3 ? ' rg-ring-sky rg-col3-lit' : ''}" style="height:32px;font-family:ui-monospace,monospace;">${isCol3 ? `列3·行${r + 1}` : `${colNo}-${r + 1}`}</div>`);
      }
    }
    return `
      <div>
        <div class="rg-board-box">
          <div class="rg-top-caption">
            <span>顶部横轴有效格（top_board[1..4]，首尾 '#' 占位）</span>
            <span>对齐第 2～5 列</span>
          </div>
          <div class="rg-grid6">
            <div class="rg-cell rg-dashed-cell">[0] '#'</div>
            ${slots.map((slot) => {
              const hl = phase === 1 || (phase === 2 && slot.col === 3) || phase === 3;
              return `<div class="rg-cell${hl ? ' rg-ring-amber rg-anim-pop rg-amber-lit' : ''}">
                <span>${slot.icon}</span>
                <span style="font-size:9px;">[${slot.idx}]→列${slot.col}</span>
              </div>`;
            }).join('')}
            <div class="rg-cell rg-dashed-cell">[5] '#'</div>
          </div>
          <div class="rg-grid6" style="margin-top:8px;">${mainCells.join('')}</div>
        </div>
        <div class="rg-formula-bar" style="text-align:center;color:#e2e8f0;">
          ${phase === 2
            ? '<span class="rg-mono-sky">第 3 列高亮：顶轴 1 格 + 主盘 4 格 = <b>共 5 格</b> 都能参与左起连续中奖！</span>'
            : '<span>按列权重随机抽取（非固定纸圈），顶轴 4 格为第 2～5 列额外增加中奖机会。</span>'}
        </div>
      </div>`;
  }

  function renderVoyageWildStage(phase) {
    const mainHits = new Set(['1-0', '0-1', '2-3']);
    const topCells = ['<div style="height:40px;"></div>'];
    [2, 3, 4, 5].forEach((colNo) => {
      const isWildTop = colNo === 3;
      const lit = isWildTop && phase >= 1;
      const cls = 'rg-cell' + (lit ? ' rg-sym-W rg-ring-white rg-anim-pop' : (isWildTop ? ' rg-sym-W rg-cell-dim' : ''));
      topCells.push(`<div class="${cls}">${isWildTop
        ? `<span>${phase >= 1 ? '⚓→🥂' : '⚓'}</span><span style="font-size:9px;">${phase >= 1 ? '替代香槟' : '顶轴百搭'}</span>`
        : `<span>顶${colNo}</span>`}</div>`);
    });
    topCells.push('<div style="height:40px;"></div>');

    const mainCells = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const key = `${r}-${c}`;
        const isHit = mainHits.has(key);
        const showLit = isHit && (c < 2 || phase >= 2);
        const cls = 'rg-cell' + (showLit ? ' rg-sym-H2 rg-ring-amber rg-anim-pop' : (isHit ? ' rg-sym-H2 rg-cell-dim' : ''));
        mainCells.push(`<div class="${cls}" style="height:34px;">${isHit ? '<span>🥂</span><span style="font-size:8.5px;">香槟</span>' : '<span>·</span>'}</div>`);
      }
    }

    const captions = [
      '列 1、列 2 有 🥂 香槟，列 3 主盘没有香槟……',
      '列 3 顶轴 ⚓ 百搭生效！顶替 🥂 香槟把连续列接起来！',
      '路径连通：1列2行(香槟) → 2列1行(香槟) → 3列顶轴(百搭) → 4列3行(香槟)',
      '判定：4 连 · 1 路（cells 记主盘 3 格 + top_cells:[2] 记第 3 列顶轴）',
    ];
    return `
      <div>
        <div class="rg-board-box">
          <div class="rg-grid6">${topCells.join('')}</div>
          <div class="rg-grid6" style="margin-top:6px;">${mainCells.join('')}</div>
        </div>
        <div class="rg-formula-bar">${captions[phase] || captions[0]}</div>
      </div>`;
  }

  function renderVoyageRefillStage(phase) {
    const topSlots = phase === 0 ? [
      { label: '🛥️ 游艇', tone: 'rg-sym-H1', state: 'normal' },
      { label: '🥂 消除✨', tone: 'rg-sym-H2', state: 'hit' },
      { label: '💎 钻戒', tone: 'rg-sym-H3', state: 'normal' },
      { label: '👑 K', tone: 'rg-sym-K', state: 'normal' },
    ] : phase === 1 ? [
      { label: '🛥️ 游艇', tone: 'rg-sym-H1', state: 'normal' },
      { label: '💥 空洞', tone: '', state: 'vanish' },
      { label: '💎 钻戒', tone: 'rg-sym-H3', state: 'normal' },
      { label: '👑 K', tone: 'rg-sym-K', state: 'normal' },
    ] : phase === 2 ? [
      { label: '🛥️ 游艇', tone: 'rg-sym-H1', state: 'normal' },
      { label: '← 💎 左移', tone: 'rg-sym-H3', state: 'slide' },
      { label: '← 👑 左移', tone: 'rg-sym-K', state: 'slide' },
      { label: '最右空洞', tone: '', state: 'empty' },
    ] : [
      { label: '🛥️ 游艇', tone: 'rg-sym-H1', state: 'normal' },
      { label: '💎 钻戒', tone: 'rg-sym-H3', state: 'normal' },
      { label: '👑 K', tone: 'rg-sym-K', state: 'normal' },
      { label: '← ⚓ 新补', tone: 'rg-sym-W', state: 'newSlide' },
    ];

    const mainCol = phase === 0 ? [
      { label: '🅰️ A', tone: 'rg-sym-A', state: 'normal' },
      { label: '🥂 消除✨', tone: 'rg-sym-H2', state: 'hit' },
      { label: '👑 K', tone: 'rg-sym-K', state: 'normal' },
    ] : phase === 1 ? [
      { label: '🅰️ A', tone: 'rg-sym-A', state: 'normal' },
      { label: '💥 空洞', tone: '', state: 'vanish' },
      { label: '👑 K', tone: 'rg-sym-K', state: 'normal' },
    ] : phase === 2 ? [
      { label: '顶部空洞', tone: '', state: 'empty' },
      { label: '↓ 🅰️ 沉底', tone: 'rg-sym-A', state: 'drop' },
      { label: '👑 K', tone: 'rg-sym-K', state: 'normal' },
    ] : [
      { label: '↓ 💎 新补', tone: 'rg-sym-H3', state: 'newDrop' },
      { label: '🅰️ A', tone: 'rg-sym-A', state: 'normal' },
      { label: '👑 K', tone: 'rg-sym-K', state: 'normal' },
    ];

    const tileCls = (s) => {
      if (s.state === 'vanish') return 'rg-tile rg-tile-vanish rg-anim-vanish';
      if (s.state === 'empty') return 'rg-tile-hole';
      let c = `rg-tile ${s.tone}`;
      if (s.state === 'hit') c += ' rg-ring-amber';
      if (s.state === 'slide') c += ' rg-ring-sky rg-anim-slide-left';
      if (s.state === 'newSlide') c += ' rg-ring-green rg-anim-slide-left';
      if (s.state === 'drop') c += ' rg-ring-sky rg-anim-drop';
      if (s.state === 'newDrop') c += ' rg-ring-green rg-anim-drop';
      return c;
    };

    return `
      <div class="rg-col-stack">
        <div class="rg-panel" style="border-color:rgba(56,189,248,0.35);">
          <div class="rg-mono-sky" style="font-weight:700;margin-bottom:6px;">
            顶轴 4 格：向左推进，最右边补新格（← top_moves / top_placed）
          </div>
          <div class="rg-grid4">
            ${topSlots.map((s) => `<div class="${tileCls(s)}" style="justify-content:center;">${s.label}</div>`).join('')}
          </div>
        </div>
        <div class="rg-two-col">
          <div class="rg-panel" style="border-color:rgba(245,158,11,0.35);">
            <div class="rg-gold-bold" style="text-align:center;margin-bottom:6px;">主盘单列：向下掉落 ↓</div>
            <div class="rg-window-rows">
              ${mainCol.map((s) => `<div class="${tileCls(s)}" style="justify-content:center;">${s.label}</div>`).join('')}
            </div>
          </div>
          <div class="rg-step-list">
            <div class="rg-step-card active">
              <b class="rg-gold-bold">主盘方向（竖向 ↓）</b>：消除后旧格沉底、新格从顶部掉下来（<code class="rg-inline-sky">removed → moves → placed</code>）。
            </div>
            <div class="rg-step-card active">
              <b class="rg-mono-sky">顶轴方向（横向 ←）</b>：消除后右侧旧格往左挤、新格从最右边补入（<code class="rg-inline-sky">top_removed → top_moves → top_placed</code>）。
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderVoyageMultStage(phase) {
    const ladder = [
      { round: 1, mult: 1, raw: '4.00', win: '4.00' },
      { round: 2, mult: 2, raw: '6.00', win: '12.00' },
      { round: 3, mult: 3, raw: '5.00', win: '15.00' },
      { round: 4, mult: 5, raw: '4.00', win: '20.00' },
    ];
    const active = ladder[phase] || ladder[0];
    const runningSum = ladder.slice(0, phase + 1).reduce((acc, x) => acc + Number(x.win), 0).toFixed(2);
    return `
      <div>
        <div class="rg-ladder">
          ${ladder.map((step, idx) => `<div style="display:flex;align-items:center;gap:8px;">
            ${idx > 0 ? '<span style="color:#64748b;">→</span>' : ''}
            <div class="rg-ladder-item${idx === phase ? ' active rg-anim-pop' : (idx < phase ? ' passed' : '')}">
              <span style="font-size:10.5px;">第 ${step.round} 轮</span>
              <span class="rg-ladder-mult">×${step.mult}</span>
            </div>
          </div>`).join('')}
        </div>
        <div class="rg-formula-bar">
          <div>第 ${active.round} 轮算式：本轮符号合计 ${active.raw} × 连消倍数 ${active.mult} = <b>+${active.win} SC</b></div>
          <div style="color:#6ee7b7;margin-top:4px;">
            本转逐轮累计：${ladder.slice(0, phase + 1).map((x) => `第${x.round}轮(+${x.win})`).join(' + ')} = <b>+${runningSum} SC</b>
          </div>
          <div style="color:#94a3b8;font-size:10.5px;margin-top:4px;">
            提示：同一转内连续消除时倍数按阶梯递增，停轴后下一转重置回 ×1（注：voyage V1 当前线上配置为 ladder=[1] 固定 ×1）。
          </div>
        </div>
      </div>`;
  }

  function renderStage(kind, phase) {
    switch (kind) {
      case 'cruise_reel': return renderCruiseReelStage(phase);
      case 'cruise_drop': return renderCruiseDropStage(phase);
      case 'cruise_ways': return renderCruiseWaysStage(phase);
      case 'cruise_free': return renderCruiseFreeStage(phase);
      case 'voyage_layout': return renderVoyageLayoutStage(phase);
      case 'voyage_wild': return renderVoyageWildStage(phase);
      case 'voyage_refill': return renderVoyageRefillStage(phase);
      case 'voyage_mult': return renderVoyageMultStage(phase);
      default: return '';
    }
  }

  // 在任意容器中挂载交互式动态玩法指南（自动清理定时器，支持快慢 7 档实时调速）
  function mountRuleGuide(container, initialGameCodeOrId) {
    const savedSpeed = (() => {
      try { return localStorage.getItem('dplay-mock-speed') || '1x'; } catch { return '1x'; }
    })();
    const state = {
      gameId: resolveRuleGuideGameId(initialGameCodeOrId),
      sceneIdx: 0,
      phase: 0,
      playing: true,
      speedKey: GUIDE_SPEED_OPTIONS.some((o) => o.key === savedSpeed) ? savedSpeed : '1x',
      timer: null,
      destroyed: false,
    };

    function currentMs() {
      return (GUIDE_SPEED_OPTIONS.find((o) => o.key === state.speedKey) || GUIDE_SPEED_OPTIONS[3]).ms;
    }

    function clearTimer() {
      if (state.timer) {
        window.clearTimeout(state.timer);
        state.timer = null;
      }
    }

    function scheduleNext() {
      clearTimer();
      if (state.destroyed || !state.playing) return;
      const game = RULE_GUIDE_GAMES[state.gameId] || RULE_GUIDE_GAMES.cruise;
      state.timer = window.setTimeout(() => {
        if (state.destroyed || !state.playing) return;
        const next = advanceGuideStep(state.sceneIdx, state.phase, game.scenes.length, PHASES_PER_SCENE);
        state.sceneIdx = next.sceneIdx;
        state.phase = next.phase;
        render();
      }, currentMs());
    }

    function render() {
      if (state.destroyed) return;
      const game = RULE_GUIDE_GAMES[state.gameId] || RULE_GUIDE_GAMES.cruise;
      const scene = game.scenes[state.sceneIdx] || game.scenes[0];
      const totalScenes = game.scenes.length;
      const captions = PHASE_CAPTIONS[scene.stageKind] || PHASE_CAPTIONS.cruise_reel;

      container.innerHTML = `
        <div class="rg-root">
          <div class="rg-header-bar">
            <div class="rg-game-tabs">
              ${RULE_GUIDE_LIST.map((g) => `<button type="button" class="rg-game-tab${g.id === state.gameId ? ' active' : ''}" data-rg-game="${g.id}">
                <span>${g.icon}</span>
                <span>${esc(g.name)}</span>
                <span class="rg-game-code">(${esc(g.id)})</span>
              </button>`).join('')}
            </div>
            <div class="rg-badges">
              ${game.summaryBadges.map((b) => `<span class="rg-tag">${esc(b)}</span>`).join('')}
            </div>
          </div>

          <div class="rg-scene-tabs">
            ${game.scenes.map((sc, idx) => `<button type="button" class="rg-scene-tab${idx === state.sceneIdx ? ' active' : ''}" data-rg-scene="${idx}">
              <div class="rg-scene-step">第 ${sc.stepNo} 幕 · ${esc(sc.badge)}</div>
              <div class="rg-scene-label">${esc(sc.tabLabel)}</div>
            </button>`).join('')}
          </div>

          <div class="rg-stage">
            <div class="rg-stage-head">
              <span class="rg-stage-title">${esc(scene.title)}</span>
              <span class="rg-stage-pill">${state.playing ? '自动循环播放中' : '已暂停定格'}</span>
            </div>
            <div class="rg-stage-body">${renderStage(scene.stageKind, state.phase)}</div>
            <div class="rg-controls">
              <div class="rg-caption">${esc(captions[state.phase] || captions[0])}</div>
              <div class="rg-controls-row">
                <div class="rg-ctrl-group">
                  <button type="button" class="rg-ctrl-btn" data-rg-action="toggle">${state.playing ? '⏸ 暂停' : '▶ 继续播放'}</button>
                  <button type="button" class="rg-ctrl-btn" data-rg-action="replay">↻ 重播本幕</button>
                  <label class="rm-speed-label">
                    <span>速度</span>
                    <select class="rm-speed-select" data-rg-speed aria-label="玩法动图播放速度">
                      ${GUIDE_SPEED_OPTIONS.map((opt) => `<option value="${opt.key}"${opt.key === state.speedKey ? ' selected' : ''}>${esc(opt.label)}</option>`).join('')}
                    </select>
                  </label>
                </div>
                <div class="rg-dots">
                  ${captions.map((_, pIdx) => `<button type="button" aria-label="切换到步骤 ${pIdx + 1}" class="rg-dot${pIdx === state.phase ? ' active' : ''}" data-rg-phase="${pIdx}"></button>`).join('')}
                </div>
                <div class="rg-ctrl-group">
                  <button type="button" class="rg-ctrl-btn" data-rg-action="prev">◀ 上一幕</button>
                  <button type="button" class="rg-ctrl-btn" data-rg-action="next">下一幕 ▶</button>
                </div>
              </div>
            </div>
          </div>

          <div class="rg-explain-grid">
            <div class="rg-explain-plain">
              <div class="rg-explain-head">大白话一图懂（新手 / 产品视角）</div>
              <p class="rg-explain-text">${esc(scene.plainText)}</p>
            </div>
            <div class="rg-explain-dev">
              <div class="rg-explain-head">&lt;/&gt; 对应接口字段（新人程序员视角）</div>
              ${scene.devMapping.map((item) => `<div class="rg-dev-row"><code class="rg-dev-code">${esc(item.field)}</code><span>${esc(item.desc)}</span></div>`).join('')}
            </div>
          </div>
        </div>`;

      container.querySelectorAll('[data-rg-game]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.gameId = btn.dataset.rgGame;
          state.sceneIdx = 0;
          state.phase = 0;
          render();
        });
      });
      container.querySelectorAll('[data-rg-scene]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.sceneIdx = Number(btn.dataset.rgScene);
          state.phase = 0;
          render();
        });
      });
      container.querySelectorAll('[data-rg-phase]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.playing = false;
          state.phase = Number(btn.dataset.rgPhase);
          render();
        });
      });
      container.querySelector('[data-rg-action="toggle"]')?.addEventListener('click', () => {
        state.playing = !state.playing;
        render();
      });
      container.querySelector('[data-rg-action="replay"]')?.addEventListener('click', () => {
        state.phase = 0;
        render();
      });
      container.querySelector('[data-rg-speed]')?.addEventListener('change', (e) => {
        state.speedKey = e.target.value;
        try { localStorage.setItem('dplay-mock-speed', state.speedKey); } catch { /* ignore */ }
        render();
      });
      container.querySelector('[data-rg-action="prev"]')?.addEventListener('click', () => {
        state.sceneIdx = nextSceneIndex(state.sceneIdx, totalScenes, -1);
        state.phase = 0;
        render();
      });
      container.querySelector('[data-rg-action="next"]')?.addEventListener('click', () => {
        state.sceneIdx = nextSceneIndex(state.sceneIdx, totalScenes, 1);
        state.phase = 0;
        render();
      });

      scheduleNext();
    }

    render();
    return {
      destroy() {
        state.destroyed = true;
        clearTimer();
      },
    };
  }

  window.DPlayRuleGuide = {
    RULE_GUIDE_GAMES,
    RULE_GUIDE_LIST,
    resolveRuleGuideGameId,
    mountRuleGuide,
  };
})();
