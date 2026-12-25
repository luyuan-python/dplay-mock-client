(() => {
  'use strict';

  // 1:1 移植自 dplay-admin-webapp/src/pages/Players/Rounds/
  // (cascade.ts + CascadeReplay.tsx + RoundMotionModal.tsx + OrderDetail.tsx)
  const MAX_DISPLAY_WAYS = 120;
  const AUTO_EXPAND_WAYS_LIMIT = 24;
  const COLLAPSED_WAYS_COUNT = 12;

  const MOTION_SPEED_OPTIONS = [
    { key: '0.25x', label: '🐢 超慢 0.25×', ms: 5800 },
    { key: '0.5x', label: '🐌 极慢 0.5×', ms: 2900 },
    { key: '0.75x', label: '慢速 0.75×', ms: 1950 },
    { key: '1x', label: '正常 1×', ms: 1450 },
    { key: '1.5x', label: '较快 1.5×', ms: 970 },
    { key: '2x', label: '⚡ 快速 2×', ms: 720 },
    { key: '3x', label: '🚀 极快 3×', ms: 480 },
  ];

  const CASCADE_SYMBOLS = {
    H1: { icon: '🛥️', name: '游艇', cls: 'rg-sym-H1' },
    H2: { icon: '🥂', name: '香槟', cls: 'rg-sym-H2' },
    H3: { icon: '💎', name: '钻戒', cls: 'rg-sym-H3' },
    H4: { icon: '🧭', name: '舵轮', cls: 'rg-sym-H4' },
    H5: { icon: '🎩', name: '船长帽', cls: 'rg-sym-H5' },
    A: { icon: '🅰️', name: 'A', cls: 'rg-sym-A' },
    K: { icon: '👑', name: 'K', cls: 'rg-sym-K' },
    Q: { icon: '👸', name: 'Q', cls: 'rg-sym-Q' },
    J: { icon: '🃏', name: 'J', cls: 'rg-sym-J' },
    T: { icon: '🔟', name: '10', cls: 'rg-sym-T' },
    N: { icon: '9️⃣', name: '9', cls: 'rg-sym-N' },
    W: { icon: '⚓', name: '百搭', cls: 'rg-sym-W' },
    S: { icon: '🧭', name: '夺宝', cls: 'rg-sym-S' },
    demo_D: { icon: '🏺', name: '金色玉饰', cls: 'rg-sym-demo_D' },
    demo_B: { icon: '🔔', name: '金铃', cls: 'rg-sym-demo_B' },
    demo_Y: { icon: '🪙', name: '金元宝', cls: 'rg-sym-demo_Y' },
    demo_P: { icon: '🔮', name: '蓝色宝珠', cls: 'rg-sym-demo_P' },
    demo_A: { icon: '🅰️', name: 'A', cls: 'rg-sym-demo_A' },
    demo_K: { icon: '👑', name: 'K', cls: 'rg-sym-demo_K' },
    demo_Q: { icon: '👸', name: 'Q', cls: 'rg-sym-demo_Q' },
    demo_J: { icon: '🃏', name: 'J', cls: 'rg-sym-demo_J' },
    demo_Scatter: { icon: '🌟', name: 'Scatter', cls: 'rg-sym-demo_Scatter' },
  };

  // 💎 宝石狂潮（casual-cascade-gemfall）专属 18 符号元数据（按 gameCode 隔离，不改动 voyage 的 A/W/S）
  const GEMFALL_BASE = {
    A: { icon: '♦️', name: '绯红宝石', short: '红宝', cls: 'gf-sym-A' },
    B: { icon: '🔷', name: '皇家蓝宝', short: '蓝宝', cls: 'gf-sym-B' },
    C: { icon: '💚', name: '祖母绿晶', short: '绿晶', cls: 'gf-sym-C' },
    D: { icon: '🔮', name: '深邃紫晶', short: '紫晶', cls: 'gf-sym-D' },
    E: { icon: '🔶', name: '璀璨琥珀', short: '琥珀', cls: 'gf-sym-E' },
    F: { icon: '💠', name: '海蓝青金', short: '青金', cls: 'gf-sym-F' },
    G: { icon: '🌸', name: '粉钻玫瑰', short: '粉钻', cls: 'gf-sym-G' },
    H: { icon: '🤍', name: '月光白晶', short: '白晶', cls: 'gf-sym-H' },
  };
  const GEMFALL_SYMBOLS = {
    W: { icon: '🌈', name: '彩虹百搭', short: '百搭W', cls: 'gf-sym-W', gold: false, baseId: 'W' },
    S: { icon: '🌟', name: '星耀夺宝', short: '夺宝S', cls: 'gf-sym-S', gold: false, baseId: 'S' },
  };
  Object.entries(GEMFALL_BASE).forEach(([k, g]) => {
    GEMFALL_SYMBOLS[k] = { ...g, gold: false, baseId: k };
    GEMFALL_SYMBOLS[`${k}_GOLD`] = {
      icon: g.icon,
      name: `镀金${g.short}`,
      short: `金${g.short}`,
      cls: `${g.cls} gf-gold-frame`,
      gold: true,
      baseId: k,
    };
  });

  function isGemfallGame(gameCode = '') {
    return String(gameCode || '').toLowerCase().includes('gemfall');
  }

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function symMeta(code, gameCode = '') {
    const s = String(code || '');
    if (isGemfallGame(gameCode) || GEMFALL_SYMBOLS[s]?.gold || /^[B-H]$/.test(s)) {
      if (GEMFALL_SYMBOLS[s]) return GEMFALL_SYMBOLS[s];
    }
    return CASCADE_SYMBOLS[s] || GEMFALL_SYMBOLS[s] || { icon: '❓', name: String(code || '?'), cls: 'rg-sym-K', gold: false, baseId: s };
  }

  function parseToCents(val) {
    if (val === undefined || val === null || val === '') return null;
    if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val * 100) : null;
    const s = String(val).trim();
    const m = s.match(/^(-)?(\d+)(?:\.(\d+))?$/);
    if (!m) return null;
    const sign = m[1] ? -1 : 1;
    const whole = parseInt(m[2], 10);
    const frac = parseInt((m[3] || '').padEnd(2, '0').slice(0, 2), 10);
    return sign * (whole * 100 + frac);
  }

  function formatFen(fen) {
    if (fen === undefined || fen === null || !Number.isFinite(fen)) return '—';
    const neg = fen < 0;
    const v = Math.abs(Math.round(fen));
    return `${neg ? '-' : ''}${Math.floor(v / 100)}.${String(v % 100).padStart(2, '0')}`;
  }

  function formatScaleMultiplier(odds, scale = 10000) {
    const s = Number(scale || 1) || 1;
    return (Number(odds || 0) / s).toFixed(4).replace(/\.?0+$/, '') || '0';
  }

  function floorScaledCents(totalBetCents, payCoins, scale) {
    const s = Number(scale || 1) || 1;
    return Math.floor((totalBetCents * Number(payCoins || 0)) / s);
  }

  function unitCentsOf(bet) {
    const sz = parseToCents(bet?.size ?? bet?.bet_size ?? '1.00') ?? 100;
    const lvl = Number(bet?.level ?? bet?.bet_level ?? 1) || 1;
    return sz * lvl;
  }

  function totalBetCentsOf(bet) {
    const direct = parseToCents(bet?.total);
    if (direct !== null) return direct;
    const base = Number(bet?.base ?? 1) || 1;
    return unitCentsOf(bet) * base;
  }

  function normalizePreview(row) {
    return Array.isArray(row) && row.length === 5 && row.every((s) => typeof s === 'string' && s.length > 0)
      ? row.slice() : [];
  }

  function normalizeBoard(raw) {
    if (!raw || typeof raw !== 'object') return { topBoard: [], midBoard: [], previewBoard: [] };
    const topRaw = raw.top_board || raw.topBoard || raw.top || [];
    const midRaw = raw.mid_board || raw.midBoard || raw.mid || raw.board || [];
    const topBoard = Array.isArray(topRaw) ? topRaw.slice() : [];
    const midBoard = Array.isArray(midRaw) ? midRaw.map((r) => (Array.isArray(r) ? r.slice() : [])) : [];
    // 预备行独立于计奖主盘和远航顶轴。老版本未记录时不补造符号。
    return { topBoard, midBoard, previewBoard: normalizePreview(raw.preview_board ?? raw.previewBoard) };
  }

  function cellCol(c) {
    return c.col !== undefined ? c.col : (c.reel !== undefined ? c.reel : 0);
  }

  function normalizeCascadeWin(w, rawBoard, betSpec, paytable, multiplier = 1, gameCode = '') {
    const normBoard = normalizeBoard(rawBoard);
    const symbol = w.symbol || '';
    const count = Number(w.count || 0);
    const mainCells = (w.cells || w.mainCells || []).map((c) => ({ row: Number(c.row), col: Number(cellCol(c)) }));
    const topCells = (w.top_cells || w.topCells || []).map((x) => Number(x));
    const cols = normBoard.midBoard[0]?.length || (isGemfallGame(gameCode) ? 5 : 6);
    const isGf = isGemfallGame(gameCode);

    let colCounts = Array.isArray(w.col_counts) && w.col_counts.length
      ? w.col_counts.map((n) => Number(n))
      : [];
    if (!colCounts.length && count > 0) {
      colCounts = [];
      for (let col = 0; col < count; col++) {
        const mCnt = mainCells.filter((c) => c.col === col).length;
        const tCnt = topCells.includes(col) ? 1 : 0;
        colCounts.push(mCnt + tCnt);
      }
    }
    const ways = Number(w.ways || 0) || (colCounts.length ? colCounts.reduce((a, b) => a * (b || 1), 1) : 1);
    const paytableRow = paytable?.[symbol] || null;
    const odds = Number(w.odds || 0) || Number(paytableRow?.[String(count)] || 0);
    const scale = Number(betSpec.scale ?? 1) || 1;
    const unitCents = unitCentsOf(betSpec);
    const totalBetCents = totalBetCentsOf(betSpec);

    // 兼容两种来源：/api/bet/detail 快照（voyage/cruise 为整数，gemfall 为含倍率金额字符串）与 /spin 响应
    let payCoins = Number(w.pay_coins || 0);
    let payText = '';
    if (typeof w.pay === 'string' && w.pay.includes('.')) {
      payText = w.pay;
      if (!payCoins) payCoins = odds * ways;
    } else {
      payCoins = Number(w.pay || 0) || (odds * ways);
      if (scale > 1) {
        const factor = isGf ? Number(multiplier || 1) : 1;
        payText = formatFen(floorScaledCents(totalBetCents, payCoins * factor, scale));
      } else {
        payText = formatFen(payCoins * unitCents);
      }
    }

    const hasTop = topCells.length > 0;
    const hasWild = mainCells.some((c) => normBoard.midBoard[c.row]?.[c.col] === 'W') ||
      topCells.some((col) => normBoard.topBoard[col] === 'W');
    const hasGold = mainCells.some((c) => symMeta(normBoard.midBoard[c.row]?.[c.col], gameCode).gold);

    return {
      symbol,
      count,
      ways,
      colCounts,
      odds,
      payCoins,
      payText,
      mainCells,
      topCells,
      hasTop,
      hasWild,
      hasGold,
      cols,
      paytableRow,
    };
  }

  // 1:1 移植 cascade.ts buildWinWaysDetail（支持识别镀金格与单格 WILD 排他绑定）
  function buildWinWaysDetail(win, board, maxPaths = MAX_DISPLAY_WAYS, gameCode = '') {
    const count = Math.max(0, Number(win.count || 0));
    const topSet = new Set(win.topCells || []);
    const columns = [];
    const isGf = isGemfallGame(gameCode);

    for (let col = 0; col < count; col++) {
      const cells = [];
      if (topSet.has(col)) {
        const rawTop = board.topBoard.length === 6
          ? board.topBoard[col]
          : (board.topBoard.length === 4 && col >= 1 && col <= 4 ? board.topBoard[col - 1] : board.topBoard[col]);
        const sym = rawTop && rawTop !== '#' ? rawTop : win.symbol;
        const symName = symMeta(sym, gameCode).name;
        const isWild = sym === 'W';
        cells.push({
          col,
          row: null,
          isTop: true,
          symbol: sym,
          isWild,
          isGold: false,
          shortLabel: `${col + 1}列顶轴(${symName})`,
          posLabel: isWild ? '顶轴(百搭)' : `顶轴(${symName})`,
        });
      }

      const rowSet = new Set();
      for (const c of (win.mainCells || [])) {
        if (c.col === col && c.row >= 0) rowSet.add(c.row);
      }
      const rows = Array.from(rowSet).sort((a, b) => a - b);
      for (const row of rows) {
        const rawMain = board.midBoard[row]?.[col];
        const sym = rawMain && rawMain !== '#' ? rawMain : win.symbol;
        const meta = symMeta(sym, gameCode);
        const symName = meta.name;
        const isWild = sym === 'W';
        const isGold = Boolean(meta.gold);
        const posLabel = isWild
          ? (isGf ? `主盘${row + 1}行(🌈百搭W→${win.symbol})` : `主盘${row + 1}行(百搭)`)
          : (isGold ? `主盘${row + 1}行(✨${symName}·中奖后转换)` : `主盘${row + 1}行(${symName})`);
        cells.push({
          col,
          row,
          isTop: false,
          symbol: sym,
          isWild,
          isGold,
          shortLabel: `${col + 1}列${row + 1}行(${isWild && isGf ? `W→${win.symbol}` : symName})`,
          posLabel,
        });
      }
      columns.push({ col, colNo: col + 1, cells });
    }

    const missingCoords = count === 0 || columns.some((g) => g.cells.length === 0);
    if (missingCoords) {
      return {
        columns,
        paths: [],
        computedWays: 0,
        totalWays: Number(win.ways || 0),
        truncated: false,
        missingCoords: true,
      };
    }

    const computedWays = columns.reduce((acc, g) => acc * g.cells.length, 1);
    const totalWays = Number(win.ways || 0) || computedWays;
    const limit = Math.max(0, Math.floor(maxPaths));
    const paths = [];
    if (limit > 0) {
      const current = new Array(count);
      const walk = (colIdx) => {
        if (paths.length >= limit) return;
        if (colIdx === count) {
          paths.push(current.slice());
          return;
        }
        for (const node of columns[colIdx].cells) {
          current[colIdx] = node;
          walk(colIdx + 1);
          if (paths.length >= limit) return;
        }
      };
      walk(0);
    }

    return {
      columns,
      paths,
      computedWays,
      totalWays,
      truncated: computedWays > paths.length,
      missingCoords: false,
    };
  }

  // 1:1 移植 cascade.ts formatWinFormula（gemfall 严格把 ×连消倍率 放入 floor 内独立向下取整）
  function formatWinFormula(win, betSpec, multiplier = 1, gameCode = '') {
    const waysExpr = win.colCounts.length > 0 && win.colCounts.every((n) => n > 0)
      ? `${win.ways}(${win.colCounts.join('×')})`
      : String(win.ways);
    const scale = Number(betSpec.scale ?? 1) || 1;
    if (isGemfallGame(gameCode)) {
      return `floor(总注 ${betSpec.total ?? betSpec.size} × 赔率 ${formatScaleMultiplier(win.odds, scale)}×(${win.odds}) × 路数 ${waysExpr} × 连消×${multiplier} ÷ ${scale}) = +${win.payText}`;
    }
    const base = scale > 1
      ? `floor(总注 ${betSpec.total ?? betSpec.size} × 赔率 ${formatScaleMultiplier(win.odds, scale)}×(${win.odds}) × 路数 ${waysExpr} ÷ ${scale}) = +${win.payText}`
      : `投注大小 ${betSpec.size} × 倍数 ${betSpec.level} × 赔率 ${win.odds}(${win.count}连) × 路数 ${waysExpr} = +${win.payText}`;
    return multiplier > 1 ? `${base} · 本轮连消 ×${multiplier}` : base;
  }

  // 1:1 移植 cascade.ts buildReplaySumBreakdown（区分 gemfall 单项已含倍率 vs 旧游戏整轮乘倍率）
  function buildReplaySumBreakdown(replay) {
    const spinWinFen = parseToCents(replay.totalWin) ?? 0;
    const isGf = isGemfallGame(replay.gameCode);
    const rounds = replay.rounds.map((rd, idx) => {
      const winFen = parseToCents(rd.winText) ?? 0;
      let rawSumFen = 0;
      const terms = rd.wins.map((w) => {
        const fen = parseToCents(w.payText) ?? 0;
        rawSumFen += fen;
        const name = symMeta(w.symbol, replay.gameCode).name;
        return `${name}(+${w.payText})`;
      });
      const mult = rd.multiplier || 1;
      if (isGf) {
        const expr = terms.length > 0 ? terms.join(' + ') : `+${rd.winText}`;
        const summaryLine = terms.length <= 1
          ? `第 ${idx + 1} 轮（连消 ×${mult} 已含入单项）：${expr} = +${rd.winText}`
          : `第 ${idx + 1} 轮（连消 ×${mult} 已含入单项）：${expr} = +${rd.winText}`;
        return { roundNo: idx + 1, summaryLine, winFen, winText: rd.winText };
      }
      const cappedHere = replay.capped && rawSumFen * mult > winFen;
      let expr = terms.length > 0 ? terms.join(' + ') : `+${rd.winText}`;
      if (terms.length > 1) expr = `${expr} = ${formatFen(rawSumFen)}`;
      if (mult > 1) expr = terms.length > 1 ? `(${expr}) × 连消倍数 ${mult}` : `${expr} × 连消倍数 ${mult}`;
      const summaryLine = cappedHere
        ? `第 ${idx + 1} 轮：${expr} → 单转封顶实计 +${rd.winText}`
        : (terms.length === 1 && mult <= 1
          ? `第 ${idx + 1} 轮：${terms[0]} = +${rd.winText}`
          : `第 ${idx + 1} 轮：${expr} = +${rd.winText}`);
      return { roundNo: idx + 1, summaryLine, winFen, winText: rd.winText };
    });

    const roundsSumFen = rounds.reduce((acc, r) => acc + r.winFen, 0);
    let spinSumLine;
    if (rounds.length === 0) {
      spinSumLine = `消除 0 轮，本转奖金 +${replay.totalWin}`;
    } else {
      const parts = rounds.map((r) => `第 ${r.roundNo} 轮(+${r.winText})`).join(' + ');
      spinSumLine = replay.capped && roundsSumFen > spinWinFen
        ? `${parts} = +${formatFen(roundsSumFen)} → 单转封顶实计 +${replay.totalWin}`
        : `${parts} = 本转奖金 +${replay.totalWin}`;
    }
    return { rounds, spinSumLine };
  }

  // 1:1 移植 cascade.ts buildRoundMotionFrames（gemfall 自动升级为 5 拍真实过程动图；voyage/cruise 保持 4 拍）
  function buildRoundMotionFrames(round, fallbackAfter, cappedStop = false, gameCode = '') {
    const clone = normalizeBoard;

    const isGf = isGemfallGame(gameCode) ||
      ((round.transforms || []).length > 0) ||
      ((round.wildAssignments || []).length > 0);
    const transforms = round.transforms || [];
    const wildAssignments = round.wildAssignments || [];
    const wildAssignMap = new Map(wildAssignments.map((wa) => [`${wa.cell.row},${wa.cell.col}`, wa.as]));
    const transformSet = new Set(transforms.map((tf) => `${tf.cell.row},${tf.cell.col}`));

    const before = clone(round.board);
    const winMainCells = round.wins.flatMap((w) => w.mainCells);
    const winTopCells = Array.from(new Set(round.wins.flatMap((w) => w.topCells)));
    const hasExplicitRemoved = Boolean(round.hasExplicitRemoved);

    const removedList = hasExplicitRemoved
      ? round.removed
      : (round.removed.length > 0 || round.topRemoved.length > 0 ? round.removed : winMainCells);
    const topRemovedList = Array.from(new Set(
      hasExplicitRemoved
        ? round.topRemoved
        : (round.removed.length > 0 || round.topRemoved.length > 0 ? round.topRemoved : winTopCells)
    ));

    const mainHighlight = new Set([
      ...(removedList.length > 0 || topRemovedList.length > 0 || transforms.length > 0 ? removedList : winMainCells).map((c) => `${c.row},${c.col}`),
      ...transforms.map((tf) => `${tf.cell.row},${tf.cell.col}`),
    ]);
    const topHighlight = new Set(removedList.length > 0 || topRemovedList.length > 0 ? topRemovedList : winTopCells);

    const moves = round.moves || [];
    const topMoves = round.topMoves || [];
    const placed = round.placed || [];
    const topPlaced = round.topPlaced || [];
    const emptyMain = new Set();
    const emptyTop = new Set();
    const emptyMap = new Map();

    const isFrozenNoRemove =
      (cappedStop || hasExplicitRemoved) &&
      removedList.length === 0 &&
      topRemovedList.length === 0 &&
      transforms.length === 0 &&
      moves.length === 0 &&
      topMoves.length === 0 &&
      placed.length === 0 &&
      topPlaced.length === 0;

    if (isFrozenNoRemove) {
      const zeroStats = { mainRemoved: 0, topRemoved: 0, mainMoved: 0, topMoved: 0, mainPlaced: 0, topPlaced: 0, transformed: 0, wildAssigned: 0, scatterCount: 0 };
      const frozenNote = cappedStop
        ? '已触发单转封顶，保留当前盘面停盘结算，不执行消除与补位'
        : '本轮无消除与补位动作，盘面保持原样';
      return [
        {
          kind: 'highlight',
          title: '① 命中高亮',
          caption: `本轮命中主盘 ${mainHighlight.size} 格${topHighlight.size > 0 ? ` + 顶轴 ${topHighlight.size} 格` : ''}${cappedStop ? '（已达单转封顶上限）' : ''}`,
          board: before,
          mainHighlight,
          topHighlight,
          mainTransformed: emptyMain,
          wildAssignMap,
          scatterCells: emptyMain,
          mainMoved: emptyMain,
          topMoved: emptyTop,
          mainPlaced: emptyMain,
          topPlaced: emptyTop,
          stats: zeroStats,
        },
        { kind: 'vanish', title: '② 停盘保留', caption: frozenNote, board: before, mainHighlight: emptyMain, topHighlight: emptyTop, mainTransformed: emptyMain, wildAssignMap: emptyMap, scatterCells: emptyMain, mainMoved: emptyMain, topMoved: emptyTop, mainPlaced: emptyMain, topPlaced: emptyTop, stats: zeroStats },
        { kind: 'move', title: '③ 无需移位', caption: frozenNote, board: before, mainHighlight: emptyMain, topHighlight: emptyTop, mainTransformed: emptyMain, wildAssignMap: emptyMap, scatterCells: emptyMain, mainMoved: emptyMain, topMoved: emptyTop, mainPlaced: emptyMain, topPlaced: emptyTop, stats: zeroStats },
        { kind: 'place', title: '④ 停盘结算', caption: frozenNote, board: before, mainHighlight: emptyMain, topHighlight: emptyTop, mainTransformed: emptyMain, wildAssignMap: emptyMap, scatterCells: emptyMain, mainMoved: emptyMain, topMoved: emptyTop, mainPlaced: emptyMain, topPlaced: emptyTop, stats: zeroStats },
      ];
    }

    // 第 2 拍盘面：普通/百搭中奖格清空留洞（removed，记录碎裂残影），镀金中奖格按 transforms 原地翻转
    const vanishedBoard = clone(before);
    const vanishGhosts = new Map();
    const topVanishGhosts = new Map();
    for (const col of topRemovedList) {
      if (col >= 0 && col < vanishedBoard.topBoard.length) {
        if (vanishedBoard.topBoard[col] && vanishedBoard.topBoard[col] !== '#') {
          topVanishGhosts.set(col, vanishedBoard.topBoard[col]);
        }
        vanishedBoard.topBoard[col] = '';
      }
    }
    for (const c of removedList) {
      if (vanishedBoard.midBoard[c.row] && c.col >= 0 && c.col < vanishedBoard.midBoard[c.row].length) {
        if (vanishedBoard.midBoard[c.row][c.col]) {
          vanishGhosts.set(`${c.row},${c.col}`, vanishedBoard.midBoard[c.row][c.col]);
        }
        vanishedBoard.midBoard[c.row][c.col] = '';
      }
    }
    for (const tf of transforms) {
      if (vanishedBoard.midBoard[tf.cell.row] && tf.cell.col >= 0 && tf.cell.col < vanishedBoard.midBoard[tf.cell.row].length) {
        vanishedBoard.midBoard[tf.cell.row][tf.cell.col] = tf.to;
      }
    }

    const hasExplicit = moves.length > 0 || topMoves.length > 0 || placed.length > 0 || topPlaced.length > 0;
    const movedBoard = clone(vanishedBoard);
    const mainMoved = new Set();
    let movedTransforms = 0;
    const topMoved = new Set();
    const moveDeltaMap = new Map();
    const topMoveDeltaMap = new Map();

    if (hasExplicit) {
      for (const m of topMoves) {
        if (m.from >= 0 && m.from < movedBoard.topBoard.length) movedBoard.topBoard[m.from] = '';
      }
      for (const m of topMoves) {
        if (m.to >= 0 && m.to < movedBoard.topBoard.length && m.from >= 0 && m.from < before.topBoard.length) {
          movedBoard.topBoard[m.to] = vanishedBoard.topBoard[m.from] || before.topBoard[m.from];
          topMoved.add(m.to);
          topMoveDeltaMap.set(m.to, Math.max(1, m.from - m.to));
        }
      }
      for (const m of moves) {
        if (movedBoard.midBoard[m.from.row] && m.from.col >= 0 && m.from.col < movedBoard.midBoard[m.from.row].length) {
          movedBoard.midBoard[m.from.row][m.from.col] = '';
        }
      }
      // 从转换后的盘面读取搬运符号，只有实际移位的转换格才计入下落数。
      for (const m of moves) {
        if (movedBoard.midBoard[m.to.row] && vanishedBoard.midBoard[m.from.row] && m.to.col >= 0 && m.to.col < movedBoard.midBoard[m.to.row].length) {
          if (transformSet.has(`${m.from.row},${m.from.col}`)) movedTransforms++;
          movedBoard.midBoard[m.to.row][m.to.col] = vanishedBoard.midBoard[m.from.row][m.from.col];
          mainMoved.add(`${m.to.row},${m.to.col}`);
          moveDeltaMap.set(`${m.to.row},${m.to.col}`, Math.max(1, m.to.row - m.from.row));
        }
      }
    } else {
      const rows = movedBoard.midBoard.length;
      const cols = rows > 0 ? movedBoard.midBoard[0].length : 0;
      for (let c = 0; c < cols; c++) {
        const survivors = [];
        for (let r = rows - 1; r >= 0; r--) {
          const sym = vanishedBoard.midBoard[r][c];
          if (sym && sym !== '') survivors.push({ sym, fromRow: r });
        }
        for (let r = 0; r < rows; r++) movedBoard.midBoard[r][c] = '';
        let dst = rows - 1;
        for (const s of survivors) {
          movedBoard.midBoard[dst][c] = s.sym;
          if (dst !== s.fromRow) {
            if (transformSet.has(`${s.fromRow},${c}`)) movedTransforms++;
            mainMoved.add(`${dst},${c}`);
            moveDeltaMap.set(`${dst},${c}`, Math.max(1, dst - s.fromRow));
          }
          dst--;
        }
      }
      if (movedBoard.topBoard.length > 0) {
        const validCols = [];
        for (let c = 0; c < before.topBoard.length; c++) {
          if (before.topBoard[c] !== '#') validCols.push(c);
        }
        const survivors = [];
        for (const c of validCols) {
          const sym = vanishedBoard.topBoard[c];
          if (sym && sym !== '') survivors.push({ sym, fromCol: c });
        }
        for (const c of validCols) movedBoard.topBoard[c] = '';
        for (let i = 0; i < survivors.length; i++) {
          const dstCol = validCols[i];
          movedBoard.topBoard[dstCol] = survivors[i].sym;
          if (dstCol !== survivors[i].fromCol) {
            topMoved.add(dstCol);
            topMoveDeltaMap.set(dstCol, Math.max(1, survivors[i].fromCol - dstCol));
          }
        }
      }
    }

    let placedBoard;
    const mainPlaced = new Set();
    const topPlacedSet = new Set();

    if (placed.length > 0 || topPlaced.length > 0) {
      placedBoard = clone(movedBoard);
      for (const p of topPlaced) {
        if (p.col >= 0 && p.col < placedBoard.topBoard.length) {
          placedBoard.topBoard[p.col] = p.symbol;
          topPlacedSet.add(p.col);
        }
      }
      for (const p of placed) {
        if (placedBoard.midBoard[p.cell.row] && p.cell.col >= 0 && p.cell.col < placedBoard.midBoard[p.cell.row].length) {
          placedBoard.midBoard[p.cell.row][p.cell.col] = p.symbol;
          mainPlaced.add(`${p.cell.row},${p.cell.col}`);
        }
      }
    } else {
      const afterCandidate = round.afterBoard || fallbackAfter;
      placedBoard = afterCandidate && afterCandidate.midBoard.length > 0 ? clone(afterCandidate) : clone(movedBoard);
      for (let r = 0; r < movedBoard.midBoard.length; r++) {
        for (let c = 0; c < movedBoard.midBoard[r].length; c++) {
          if (movedBoard.midBoard[r][c] === '' && placedBoard.midBoard[r]?.[c]) mainPlaced.add(`${r},${c}`);
        }
      }
      for (let c = 0; c < movedBoard.topBoard.length; c++) {
        if (movedBoard.topBoard[c] === '' && placedBoard.topBoard[c] && placedBoard.topBoard[c] !== '#') topPlacedSet.add(c);
      }
    }

    const previewLandings = new Map();
    if (isGf) {
      placedBoard.previewBoard = normalizePreview((round.afterBoard || fallbackAfter)?.previewBoard);
      // placed 的数组顺序不代表下落顺序。每列最深的补位格才对应原预备符号。
      if (before.previewBoard.length) {
        for (const { cell: { row, col } } of placed) {
          if (row > (previewLandings.get(col) ?? -1)) previewLandings.set(col, row);
        }
        for (const [col, row] of previewLandings) {
          if (placedBoard.midBoard[row]?.[col] !== before.previewBoard[col]) previewLandings.delete(col);
        }
      }
    }
    const settleBoard = round.afterBoard && round.afterBoard.midBoard.length > 0 ? clone(round.afterBoard) : clone(placedBoard);
    const scatterCells = new Set();
    for (let r = 0; r < settleBoard.midBoard.length; r++) {
      for (let c = 0; c < settleBoard.midBoard[r].length; c++) {
        if (settleBoard.midBoard[r][c] === 'S' || settleBoard.midBoard[r][c] === 'demo_Scatter') {
          scatterCells.add(`${r},${c}`);
        }
      }
    }

    const stats = {
      mainRemoved: removedList.length,
      topRemoved: topRemovedList.length,
      mainMoved: mainMoved.size,
      topMoved: topMoved.size,
      mainPlaced: mainPlaced.size,
      topPlaced: topPlacedSet.size,
      transformed: transforms.length,
      wildAssigned: wildAssignments.length,
      scatterCount: scatterCells.size,
    };

    if (isGf) {
      const wildNote = wildAssignments.length > 0
        ? `；单格 WILD 排他绑定 ${wildAssignments.map((w) => `(${w.cell.row},${w.cell.col})→${symMeta(w.as, gameCode).name}[${w.as}]`).join('、')}`
        : '';
      const targetName = transforms[0]?.to === 'S' ? '夺宝 S' : '百搭 W';
      const tfNote = transforms.length > 0
        ? `，镀金待转${targetName} ${transforms.length} 格`
        : '';
      const scCount = scatterCells.size;
      const scAward = scCount >= 3 ? Math.min(16, 10 + (scCount - 3) * 2) : 0;

      return [
        {
          kind: 'highlight',
          title: '① 命中高亮 & WILD 绑定',
          caption: `本轮共命中 ${mainHighlight.size} 格（普通/百搭待消 ${stats.mainRemoved} 格${tfNote}${wildNote}）`,
          board: before,
          mainHighlight,
          topHighlight,
          mainTransformed: emptyMain,
          wildAssignMap,
          scatterCells: emptyMain,
          mainMoved: emptyMain,
          topMoved: emptyTop,
          mainPlaced: emptyMain,
          topPlaced: emptyTop,
          stats,
        },
        {
          kind: 'vanish',
          title: transforms.length ? `② 消除留洞 & 镀金转${targetName}` : '② 消除留洞',
          caption: transforms.length > 0
            ? `普通/百搭消除留洞 ${stats.mainRemoved} 格（removed）；参与中奖的 ${transforms.length} 颗镀金宝石不消除，原地褪去金框翻转为${targetName}（transforms）！`
            : `普通/百搭消除留洞 ${stats.mainRemoved} 格（removed），本轮无镀金格参与中奖`,
          board: vanishedBoard,
          mainHighlight: emptyMain,
          topHighlight: emptyTop,
          vanishGhosts,
          topVanishGhosts,
          mainTransformed: transformSet,
          wildAssignMap: emptyMap,
          scatterCells: emptyMain,
          mainMoved: emptyMain,
          topMoved: emptyTop,
          mainPlaced: emptyMain,
          topPlaced: emptyTop,
          stats,
        },
        {
          kind: 'move',
          title: movedTransforms ? `③ 旧格下落 · 含 ${movedTransforms} 颗新转出的${targetName}` : '③ 旧格移位',
          caption: stats.mainMoved > 0
            ? `本轮有 ${stats.mainMoved} 颗符号沿本列下落填补空洞（moves ↓）${movedTransforms ? `，其中 ${movedTransforms} 颗是刚转出的${targetName}` : ''}。`
            : '本轮空洞均位于列顶，存留符号无需下落（moves = []）',
          board: movedBoard,
          mainHighlight: emptyMain,
          topHighlight: emptyTop,
          mainTransformed: emptyMain,
          wildAssignMap: emptyMap,
          scatterCells: emptyMain,
          mainMoved,
          topMoved,
          moveDeltaMap,
          topMoveDeltaMap,
          mainPlaced: emptyMain,
          topPlaced: emptyTop,
          stats,
        },
        {
          kind: 'place',
          title: '④ 列顶补入新宝石',
          caption: previewLandings.size
            ? `补入 ${stats.mainPlaced} 格，其中 ${previewLandings.size} 颗来自预备行。每列原预备符号落到本列最下方的补位格，其余空位从上方依次补齐。`
            : `列顶补位 ${stats.mainPlaced} 格（placed）。第 2、3、4 列的普通宝石可以镀金。`,
          previewLandings,
          board: placedBoard,
          mainHighlight: emptyMain,
          topHighlight: emptyTop,
          mainTransformed: emptyMain,
          wildAssignMap: emptyMap,
          scatterCells: emptyMain,
          mainMoved: emptyMain,
          topMoved: emptyTop,
          mainPlaced,
          topPlaced: topPlacedSet,
          stats,
        },
        {
          kind: 'settle',
          title: '⑤ 终盘对账 & 夺宝计数',
          caption: `本轮落定后主盘有 ${scCount} 颗 🌟夺宝 S${settleBoard.previewBoard.length ? '，预备行的 S 不计入' : ''}${scAward > 0 ? `（若停盘可获 ${scAward} 次免费旋转）` : '（停盘满 3/4/5/6+ 颗送 10/12/14/16 次免费转）'}`,
          board: settleBoard,
          mainHighlight: emptyMain,
          topHighlight: emptyTop,
          mainTransformed: emptyMain,
          wildAssignMap: emptyMap,
          scatterCells,
          mainMoved: emptyMain,
          topMoved: emptyTop,
          mainPlaced: emptyMain,
          topPlaced: emptyTop,
          stats,
        },
      ];
    }

    return [
      {
        kind: 'highlight',
        title: '① 命中高亮',
        caption: `本轮命中主盘 ${stats.mainRemoved} 格${stats.topRemoved > 0 ? ` + 顶轴 ${stats.topRemoved} 格` : ''}，准备消除结算`,
        board: before,
        mainHighlight,
        topHighlight,
        mainTransformed: emptyMain,
        wildAssignMap: emptyMap,
        scatterCells: emptyMain,
        mainMoved: emptyMain,
        topMoved: emptyTop,
        mainPlaced: emptyMain,
        topPlaced: emptyTop,
        stats,
      },
      {
        kind: 'vanish',
        title: '② 消除留洞',
        caption: `已消除主盘 ${stats.mainRemoved} 格${stats.topRemoved > 0 ? ` + 顶轴 ${stats.topRemoved} 格` : ''}（removed${stats.topRemoved > 0 ? ' / top_removed' : ''}），原位留出空洞`,
        board: vanishedBoard,
        mainHighlight: emptyMain,
        topHighlight: emptyTop,
        vanishGhosts,
        topVanishGhosts,
        mainTransformed: emptyMain,
        wildAssignMap: emptyMap,
        scatterCells: emptyMain,
        mainMoved: emptyMain,
        topMoved: emptyTop,
        mainPlaced: emptyMain,
        topPlaced: emptyTop,
        stats,
      },
      {
        kind: 'move',
        title: '③ 旧格移位',
        caption: stats.mainMoved + stats.topMoved > 0
          ? `未消除旧格移位：主盘向下沉底 ${stats.mainMoved} 格${stats.topMoved > 0 ? `，顶轴向左推进 ${stats.topMoved} 格` : ''}（moves${stats.topMoved > 0 ? ' / top_moves' : ''}）`
          : '本轮空洞已在顶部/最右，无需旧格移位',
        board: movedBoard,
        mainHighlight: emptyMain,
        topHighlight: emptyTop,
        mainTransformed: emptyMain,
        wildAssignMap: emptyMap,
        scatterCells: emptyMain,
        mainMoved,
        topMoved,
        moveDeltaMap,
        topMoveDeltaMap,
        mainPlaced: emptyMain,
        topPlaced: emptyTop,
        stats,
      },
      {
        kind: 'place',
        title: '④ 新格补位',
        caption: `新符号滑入补满：主盘顶补 ${stats.mainPlaced} 格${stats.topPlaced > 0 ? ` + 顶轴右补 ${stats.topPlaced} 格` : ''}（placed${stats.topPlaced > 0 ? ' / top_placed' : ''}）`,
        board: placedBoard,
        mainHighlight: emptyMain,
        topHighlight: emptyTop,
        mainTransformed: emptyMain,
        wildAssignMap: emptyMap,
        scatterCells: emptyMain,
        mainMoved: emptyMain,
        topMoved: emptyTop,
        mainPlaced,
        topPlaced: topPlacedSet,
        stats,
      },
    ];
  }

  function applyStepToBoard(board, c) {
    // 先在命中后基准盘面 postHit 上应用镀金原地转换（transforms），再应用 removed + moves + placed
    const postHit = board.midBoard.map((r) => r.slice());
    for (const tf of (c.transforms || [])) {
      const tr = Number(tf.cell?.row);
      const tc = Number(cellCol(tf.cell || {}));
      if (postHit[tr] && tc >= 0 && tc < postHit[tr].length) {
        postHit[tr][tc] = tf.to;
      }
    }
    const nextMid = postHit.map((r) => r.slice());
    const nextTop = board.topBoard.slice();
    const removedSet = new Set((c.removed || []).map((x) => `${x.row},${cellCol(x)}`));
    const movedFrom = new Set();
    const movedTo = new Map();
    for (const mv of (c.moves || [])) {
      const fr = mv.from.row;
      const fc = cellCol(mv.from);
      const tr = mv.to.row;
      const tc = cellCol(mv.to);
      movedFrom.add(`${fr},${fc}`);
      if (postHit[fr]) movedTo.set(`${tr},${tc}`, postHit[fr][fc]);
    }
    for (let r = 0; r < nextMid.length; r++) {
      for (let col = 0; col < nextMid[r].length; col++) {
        const k = `${r},${col}`;
        if (movedTo.has(k)) nextMid[r][col] = movedTo.get(k);
        else if (removedSet.has(k) || movedFrom.has(k)) nextMid[r][col] = '';
      }
    }
    for (const pl of (c.placed || [])) {
      const pr = pl.cell.row;
      const pc = cellCol(pl.cell);
      if (nextMid[pr]) nextMid[pr][pc] = pl.symbol;
    }

    if (nextTop.length > 0) {
      const prevTop = board.topBoard.slice();
      const topRem = new Set(c.top_removed || []);
      const topFrom = new Set();
      const topTo = new Map();
      for (const mv of (c.top_moves || [])) {
        topFrom.add(mv.from);
        topTo.set(mv.to, prevTop[mv.from]);
      }
      for (let col = 0; col < nextTop.length; col++) {
        if (prevTop[col] === '#') continue;
        if (topTo.has(col)) nextTop[col] = topTo.get(col);
        else if (topRem.has(col) || topFrom.has(col)) nextTop[col] = '';
      }
      for (const pl of (c.top_placed || [])) {
        const col = pl.col !== undefined ? pl.col : pl.index;
        if (col >= 0 && col < nextTop.length) nextTop[col] = pl.symbol;
      }
    }
    return { topBoard: nextTop, midBoard: nextMid, previewBoard: normalizePreview(c.preview_after) };
  }

  // 把 /api/bet/detail 的某一条 detail 转成 CascadeReplayModel（兼容 mock 与真实 Go 后端）
  function buildReplayFromDetail(detail, order, paytable) {
    const snap = typeof detail.snapshot === 'string'
      ? (() => { try { return JSON.parse(detail.snapshot); } catch { return null; } })()
      : detail.snapshot;
    if (!snap || !snap.spin) return null;

    const resolvedGameCode = order.game_code || (
      order.game_name === 'voyage'
        ? 'casual-cascade-voyage'
        : (order.game_name === 'gemfall' || String(order.order_id || '').startsWith('G')
          ? 'casual-cascade-gemfall'
          : 'casual-cascade-cruise')
    );
    const isGf = isGemfallGame(resolvedGameCode);
    const betRaw = snap.bet || {};
    const betSpec = {
      base: Number(betRaw.base ?? 1) || 1,
      size: String(betRaw.size ?? order.bet_amount ?? '1.00'),
      level: Number(betRaw.level ?? 1) || 1,
      total: String(betRaw.total ?? order.bet_amount ?? '1.00'),
      scale: Number(betRaw.scale ?? (isGf ? 10000 : 1)) || 1,
    };
    const unitCents = unitCentsOf(betSpec);
    const scale = betSpec.scale;
    const totalBetCents = totalBetCentsOf(betSpec);
    const totalWin = String(snap.win ?? detail.win ?? order.win ?? '0.00');
    const spinCapWinCents = parseToCents(totalWin);
    const isCapped = Boolean(snap.spin.capped);

    let accSpinCents = 0;
    let rollingBoard = normalizeBoard(snap.spin.initial || snap.spin.final);
    const rawCascades = snap.spin.cascades || [];

    const rounds = rawCascades.map((c, idx) => {
      const normBoard = normalizeBoard(c.board || rollingBoard);
      const hasExplicitRemoved = c.removed !== undefined || c.top_removed !== undefined;
      const removed = (c.removed || []).map((x) => ({ row: Number(x.row), col: Number(cellCol(x)) }));
      const topRemoved = (c.top_removed || []).slice();
      const moves = (c.moves || []).map((m) => ({
        from: { row: Number(m.from.row), col: Number(cellCol(m.from)) },
        to: { row: Number(m.to.row), col: Number(cellCol(m.to)) },
      }));
      const topMoves = (c.top_moves || []).map((m) => ({ from: Number(m.from), to: Number(m.to) }));
      const placed = (c.placed || []).map((p) => ({
        cell: { row: Number(p.cell.row), col: Number(cellCol(p.cell)) },
        symbol: p.symbol,
      }));
      const topPlaced = (c.top_placed || []).map((p) => ({
        col: Number(p.col !== undefined ? p.col : (p.index || 0)),
        symbol: p.symbol,
      }));

      const transforms = (c.transforms || []).map((tf) => ({
        cell: { row: Number(tf.cell.row), col: Number(cellCol(tf.cell)) },
        from: tf.from,
        to: tf.to,
      }));
      const wildAssignments = (c.wild_assignments || c.wildAssignments || []).map((wa) => ({
        cell: { row: Number(wa.cell.row), col: Number(cellCol(wa.cell)) },
        as: wa.as,
      }));

      const afterBoard = c.after ? normalizeBoard(c.after) : applyStepToBoard(normBoard, c);
      rollingBoard = afterBoard;

      const multiplier = Number(c.multiplier || 1);
      const winCoins = Number(c.win_coins ?? c.win ?? 0);
      const normWins = (c.wins || []).map((w) => normalizeCascadeWin(w, normBoard, betSpec, paytable, multiplier, resolvedGameCode));

      let winText;
      if (typeof c.win === 'string' && c.win.includes('.')) {
        winText = c.win;
      } else if (scale > 1) {
        const rawRoundCents = isGf
          ? normWins.reduce((acc, w) => acc + (parseToCents(w.payText) ?? floorScaledCents(totalBetCents, w.payCoins * multiplier, scale)), 0)
          : normWins.reduce((acc, w) => acc + (parseToCents(w.payText) ?? floorScaledCents(totalBetCents, w.payCoins, scale)), 0) * multiplier;
        const roundCents = isCapped && spinCapWinCents !== null
          ? Math.min(rawRoundCents, Math.max(0, spinCapWinCents - accSpinCents))
          : rawRoundCents;
        accSpinCents += roundCents;
        winText = formatFen(roundCents);
      } else {
        winText = formatFen(winCoins * unitCents);
      }

      return {
        index: idx,
        board: normBoard,
        removed,
        topRemoved,
        hasExplicitRemoved,
        transforms,
        wildAssignments,
        moves,
        topMoves,
        placed,
        topPlaced,
        afterBoard,
        wins: normWins,
        multiplier,
        winCoins,
        winText,
      };
    });

    const orderBetFen = parseToCents(order.bet_amount) ?? totalBetCents;
    const orderWinFen = order.status === 'pending' ? null : (parseToCents(order.win) ?? (parseToCents(totalWin) ?? 0));
    const orderNetFen = orderWinFen !== null ? orderWinFen - orderBetFen : null;

    return {
      orderId: order.order_id || '',
      gameCode: resolvedGameCode,
      gameName: order.game_name || '',
      currency: order.currency || 'SC',
      snapshotVersion: detail.snapshot_version || 1,
      configVersion: detail.config_version || snap.configVersion || '',
      detailType: detail.settlement_type || 'draw',
      seq: detail.seq || 1,
      betSpec,
      orderBetTotal: formatFen(orderBetFen),
      orderWinTotal: orderWinFen !== null ? formatFen(orderWinFen) : totalWin,
      orderNetFen,
      totalWin,
      totalRounds: rounds.length + 1,
      rounds,
      finalBoard: normalizeBoard(snap.spin.final),
      capped: isCapped,
      paytable: paytable || null,
      balanceBefore: snap.balanceBefore || null,
      balanceAfter: snap.balanceAfter || null,
    };
  }

  // 把主界面最新一次 /spin 返回结果转成 CascadeReplayModel，让主界面也能直接点开 4 拍动图 & 逐路拆解
  function buildReplayFromLiveSpin(spinData, enterData, prevBalance) {
    if (!spinData || !spinData.spin) return null;
    const skuObj = (enterData?.sku || []).find((s) => s.sku === spinData.sku);
    const rules = enterData?.rules || {};
    const gcStr = String(spinData.game_code || '');
    const scale = Number(rules.paytable_scale || (gcStr.includes('cruise') || gcStr.includes('gemfall') ? 10000 : 1));
    const betSpec = {
      base: Number(skuObj?.spec?.base ?? 1) || 1,
      size: String(skuObj?.spec?.bet_size ?? '1.00'),
      level: Number(skuObj?.spec?.bet_level ?? 1) || 1,
      total: String(skuObj?.total ?? '1.00'),
      scale,
    };
    const isFree = spinData.mode === 'free';
    const order = {
      order_id: spinData.order_id,
      game_code: spinData.game_code,
      game_name: enterData?.game_name || spinData.game_code,
      currency: spinData.currency || 'SC',
      bet_amount: isFree ? '0.00' : betSpec.total,
      win: spinData.win || '0.00',
      status: spinData.free_spin?.active ? 'pending' : 'settled',
    };
    const syntheticDetail = {
      seq: spinData.seq || 1,
      snapshot_version: isGemfallGame(gcStr) && normalizePreview(spinData.spin.initial?.preview_board).length ? 2 : 1,
      config_version: enterData?.config_version || '',
      settlement_type: isFree ? 'free' : 'draw',
      win: spinData.win || '0.00',
      snapshot: {
        bet: betSpec,
        win: spinData.win || '0.00',
        balanceBefore: prevBalance || null,
        balanceAfter: spinData.balance || null,
        spin: {
          initial: spinData.spin.initial,
          cascades: spinData.spin.cascades || [],
          final: spinData.spin.final,
          capped: Boolean(spinData.capped),
        },
      },
    };
    return buildReplayFromDetail(syntheticDetail, order, rules.paytable || null);
  }

  function buildPaytableRows(paytable, betSpec, gameCode = '') {
    if (!paytable) return [];
    const scale = Number(betSpec?.scale ?? 1) || 1;
    const totalBetCents = totalBetCentsOf(betSpec);
    const unitCents = unitCentsOf(betSpec);
    return Object.entries(paytable).map(([symbol, map]) => {
      const meta = symMeta(symbol, gameCode);
      const cells = {};
      ['3', '4', '5', '6'].forEach((tier) => {
        const odds = map?.[tier];
        if (odds !== undefined && odds !== null) {
          const creditCents = scale > 1 ? floorScaledCents(totalBetCents, odds, scale) : Number(odds) * unitCents;
          cells[tier] = { odds: Number(odds), creditText: formatFen(creditCents) };
        }
      });
      return { symbol, icon: meta.icon, name: meta.name, cls: meta.cls, cells };
    });
  }

  // ------------------------------------------------------------------
  // 嵌套弹窗栈（从注单详情点进 4 拍动图 / 中奖规则 / 玩法指南 / 赔付表后可逐层返回）
  // ------------------------------------------------------------------
  const modalStack = [];

  function ensureStackRoot() {
    let root = document.getElementById('dplay-modal-stack');
    if (!root) {
      root = document.createElement('div');
      root.id = 'dplay-modal-stack';
      document.body.appendChild(root);
    }
    return root;
  }

  function closeTopModal() {
    const top = modalStack.pop();
    if (!top) return;
    if (typeof top.onCleanup === 'function') top.onCleanup();
    top.backdrop.remove();
  }

  function openStackedModal({ title, width = 880, headerExtraHtml = '', mount }) {
    const root = ensureStackRoot();
    const zIndex = 120 + modalStack.length * 10;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.style.zIndex = String(zIndex);
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    backdrop.innerHTML = `
      <div class="modal-box" style="max-width:${width}px;">
        <div class="modal-header">
          <h3>${esc(title)}</h3>
          <div class="btn-group">
            ${headerExtraHtml}
            <button type="button" class="btn btn-ghost btn-sm" data-modal-close>关闭 ✕</button>
          </div>
        </div>
        <div class="modal-body"></div>
      </div>`;

    const bodyEl = backdrop.querySelector('.modal-body');
    const headerEl = backdrop.querySelector('.modal-header');
    const entry = { backdrop, onCleanup: null };

    const closeThis = () => {
      const idx = modalStack.indexOf(entry);
      if (idx >= 0) modalStack.splice(idx, 1);
      if (typeof entry.onCleanup === 'function') entry.onCleanup();
      backdrop.remove();
    };

    backdrop.querySelector('[data-modal-close]').addEventListener('click', closeThis);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeThis();
    });

    root.appendChild(backdrop);
    modalStack.push(entry);

    if (typeof mount === 'function') {
      const cleanup = mount(bodyEl, headerEl, closeThis);
      if (typeof cleanup === 'function') entry.onCleanup = cleanup;
    }
    return { close: closeThis, backdrop, bodyEl };
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalStack.length > 0) {
      closeTopModal();
    }
  });

  // ------------------------------------------------------------------
  // 1. 动态玩法指南弹窗入口
  // ------------------------------------------------------------------
  function openRuleGuideModal(gameCodeOrId) {
    openStackedModal({
      title: '🎬 新手玩法动图指南（含接口字段对照 · 三游戏 13 幕交互动图）',
      width: 900,
      mount(bodyEl) {
        const ctrl = window.DPlayRuleGuide.mountRuleGuide(bodyEl, gameCodeOrId);
        return () => ctrl.destroy();
      },
    });
  }

  // ------------------------------------------------------------------
  // 2. 完整动态赔付表弹窗（按注单当前档位折算金额）
  // ------------------------------------------------------------------
  function openDynamicPaytableModal(replay) {
    const rows = buildPaytableRows(replay.paytable, replay.betSpec, replay.gameCode);
    const scale = Number(replay.betSpec.scale ?? 1) || 1;
    const isScaled = scale > 1;
    const isUnitBase = !isScaled && Number(replay.betSpec.base || 1) === 1;
    const hasTopBoard = replay.finalBoard.topBoard.length > 0;
    const isGf = isGemfallGame(replay.gameCode);
    const cols = replay.finalBoard.midBoard[0]?.length || (isGf ? 5 : 6);
    const tiers = cols === 5 ? ['3', '4', '5'] : ['3', '4', '5', '6'];

    openStackedModal({
      title: `📊 完整动态赔付表 · ${replay.orderId || replay.gameCode}`,
      width: 760,
      mount(bodyEl) {
        if (!rows.length) {
          bodyEl.innerHTML = '<div class="explain-box warn">当前注单未附带赔付表配置，请先在主界面切换到对应游戏点击「进入 / 重连游戏」。</div>';
          return;
        }
        const ruleTail = isGf
          ? '从第 1 列起连续命中 3~5 列按路计奖；第 2/3/4 列每个中奖金边按本轮 transforms 转换一次；单格 🌈W 排他择高绑定；终盘 3/4/5/6+ 颗 🌟S 送 10/12/14/16 次免费转（免费内可无限追加）。'
          : (hasTopBoard
            ? '从第 1 列起相邻列连续命中即奖，顶部横轴计入第 2～5 列，⚓ 百搭替代普通符号。'
            : '从第 1 列起相邻列连续命中即奖（不要求同行），终盘 ≥4 个 🌟 夺宝触发免费旋转。');
        bodyEl.innerHTML = `
          <div class="we-body">
            <div class="we-rule-guide">
              <div><b>当前注单档位：</b>投注大小 ${esc(replay.betSpec.size)} × 倍数 ${esc(replay.betSpec.level)} × 基础注数 ${esc(replay.betSpec.base)} = 总注 <b>${esc(replay.betSpec.total)} ${esc(replay.currency)}</b></div>
              <div><b>表内格式：</b>${isScaled
                ? `总注倍率 = 赔付值 ÷ ${scale}（括号为 ×1 倍率下单路金额 = floor(总注 × 赔付值 ÷ ${scale})，单项向下取整到分）`
                : (isUnitBase ? '单注倍率（当前档位折算积分）' : '基础赔率（当前档位折算积分）')}；${ruleTail}</div>
            </div>
            <div class="we-pt-table-wrap">
              <table class="we-pt-table">
                <thead>
                  <tr><th>符号</th>${tiers.map((t) => `<th>${t} 连</th>`).join('')}</tr>
                </thead>
                <tbody>
                  ${rows.map((row) => `<tr>
                    <td class="we-pt-sym">
                      <span>${row.icon}</span><b>${esc(row.name)}</b>
                      ${row.name !== row.symbol ? `<span class="we-sym-code">${esc(row.symbol)}</span>` : ''}
                    </td>
                    ${tiers.map((tier) => {
                      const cell = row.cells[tier];
                      if (!cell) return '<td class="we-pt-empty">—</td>';
                      const multText = isScaled ? `${formatScaleMultiplier(cell.odds, scale)}×` : (isUnitBase ? `${cell.odds}×` : `${cell.odds} 倍`);
                      return `<td class="we-pt-val"><span>${multText}</span><b class="we-pt-credit"> (${esc(cell.creditText)})</b></td>`;
                    }).join('')}
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>`;
      },
    });
  }

  // ------------------------------------------------------------------
  // 3. 本轮真实 4 拍 / 5 拍过程动图弹窗（gemfall 支持 5 拍含镀金原地转换 与 WILD 绑定）
  // ------------------------------------------------------------------
  function renderPreviewRow(board, gameCode, landings, dimmed = false) {
    if (!isGemfallGame(gameCode) || !board.previewBoard?.length) return '';
    return `<div class="gf-replay-preview-label">预备行 · 未落入主盘的符号不计奖、不计夺宝</div>
      <div class="gf-replay-preview-row${dimmed ? ' gf-replay-preview-dim' : ''}">
        ${board.previewBoard.map((sym, col) => {
          const meta = symMeta(sym, gameCode);
          const title = esc(`第${col + 1}列预备 · ${meta.name}（${sym}）`);
          return `<div class="gf-replay-preview-tile ${meta.cls}${landings?.has(col) ? ' gf-replay-preview-refill' : ''}" role="img" title="${title}" aria-label="${title}">${meta.icon} ${meta.gold ? '金' : ''}${esc(meta.baseId)}</div>`;
        }).join('')}
      </div>`;
  }

  function renderPreviewTrace(round, landings) {
    const before = round.board.previewBoard;
    if (!before?.length) return '';
    const after = round.afterBoard.previewBoard;
    const trace = before.map((sym, col) => {
      const row = landings?.get(col);
      const hasFill = round.placed.some((p) => p.cell.col === col);
      const action = row !== undefined ? `↓ 主盘第${row + 1}行 (row=${row})`
        : hasFill ? '与最下方补位符号不符' : '本列未补位';
      return `<div>第${col + 1}列 · ${esc(sym)} ${action}，补后预备 ${esc(after[col] || '未记录')}</div>`;
    });
    return `<div>• <code class="rg-dev-code">preview_board</code> 每列预备符号与落点</div>
      ${trace.join('')}`;
  }

  function renderMotionBoardHtml(frame, gameCode = '') {
    const {
      board,
      kind,
      mainHighlight,
      topHighlight,
      vanishGhosts = new Map(),
      topVanishGhosts = new Map(),
      mainTransformed = new Set(),
      wildAssignMap = new Map(),
      scatterCells = new Set(),
      mainMoved,
      topMoved,
      moveDeltaMap = new Map(),
      topMoveDeltaMap = new Map(),
      mainPlaced,
      topPlaced,
    } = frame;
    const cols = board.midBoard[0]?.length || (isGemfallGame(gameCode) ? 5 : 6);
    const maxPlacedByCol = new Map();
    mainPlaced.forEach((k) => {
      const [pr, pc] = k.split(',').map(Number);
      const prev = maxPlacedByCol.get(pc);
      if (prev === undefined || pr > prev) maxPlacedByCol.set(pc, pr);
    });

    let topHtml = '';
    if (board.topBoard.length > 0) {
      topHtml = `
        <div style="margin-bottom:8px;">
          <div class="rm-top-label">
            <span>顶部横轴（top_board[1..4]，消除后向左推进 ←）</span>
            ${kind === 'move' && topMoved.size > 0 ? `<span>← 左移 ${topMoved.size} 格</span>` : ''}
            ${kind === 'place' && topPlaced.size > 0 ? `<span>← 右补 ${topPlaced.size} 格</span>` : ''}
          </div>
          <div class="rm-grid" style="grid-template-columns:repeat(${board.topBoard.length}, minmax(0, 1fr));">
            ${board.topBoard.map((sym, idx) => {
              if (sym === '#') return '<div class="rm-spacer"></div>';
              if (!sym) {
                const gSym = topVanishGhosts.get(idx);
                const gMeta = gSym ? symMeta(gSym, gameCode) : null;
                return `<div class="rm-hole">${gMeta ? `<div class="cell-vanish-ghost ${gMeta.cls}"><span class="rm-icon">${gMeta.icon}</span></div>` : ''}空洞</div>`;
              }
              const meta = symMeta(sym, gameCode);
              const isHl = topHighlight.has(idx);
              const isMv = topMoved.has(idx);
              const isPl = topPlaced.has(idx);
              const dCols = topMoveDeltaMap.get(idx) || 1;
              const styleAttr = isMv ? `style="--slide-px:${dCols * 82}px;"` : (isPl ? 'style="--slide-px:96px;"' : '');
              return `<div class="rm-cell ${meta.cls}${isHl ? ' rm-hit' : ''}${isMv ? ' rm-move rg-anim-slide-left' : ''}${isPl ? ' rm-place rg-anim-slide-left' : ''}" ${styleAttr}>
                ${isMv ? '<span class="rm-badge rm-badge-move">←</span>' : ''}
                ${isPl ? '<span class="rm-badge rm-badge-place">新</span>' : ''}
                <span class="rm-icon">${meta.icon}</span>
                <span class="rm-name">${esc(meta.name)}</span>
              </div>`;
            }).join('')}
          </div>
        </div>`;
    }

    const midCells = [];
    for (let r = 0; r < board.midBoard.length; r++) {
      for (let c = 0; c < board.midBoard[r].length; c++) {
        const sym = board.midBoard[r][c];
        const key = `${r},${c}`;
        if (!sym) {
          const gSym = vanishGhosts.get(key);
          const gMeta = gSym ? symMeta(gSym, gameCode) : null;
          midCells.push(`<div class="rm-hole rm-hole-main">${gMeta ? `<div class="cell-vanish-ghost ${gMeta.cls}"><span class="rm-icon">${gMeta.icon}</span><span class="rm-name">${esc(gMeta.name)}</span></div>` : ''}空洞</div>`);
          continue;
        }
        const meta = symMeta(sym, gameCode);
        const isHl = mainHighlight.has(key);
        const isTf = mainTransformed.has(key);
        const wildAs = wildAssignMap.get(key);
        const isSc = scatterCells.has(key);
        const isMv = mainMoved.has(key);
        const isPl = mainPlaced.has(key);
        const dRows = moveDeltaMap.get(key) || 1;
        let styleAttr = '';
        if (isMv) {
          styleAttr = `style="--drop-px:-${dRows * 58}px;"`;
        } else if (isPl) {
          const maxPr = maxPlacedByCol.get(c) ?? r;
          const span = maxPr + (frame.previewLandings?.has(c) ? 1 : 1.35);
          styleAttr = `style="--drop-px:-${Math.round(span * 58)}px;--drop-delay:${Math.max(0, (maxPr - r) * 45)}ms;"`;
        }
        const fromPreview = frame.previewLandings?.get(c) === r;
        midCells.push(`<div class="rm-cell rm-cell-main ${meta.cls}${isHl ? ' rm-hit' : ''}${isTf ? ' rm-transform' : ''}${isSc ? ' rm-scatter-spot' : ''}${isMv ? ' rm-move rg-anim-drop' : ''}${isPl ? ' rm-place rg-anim-drop' : ''}${fromPreview ? ' gf-replay-preview-drop' : ''}" ${styleAttr}>
          ${wildAs ? `<span class="rm-badge rm-badge-wild">W→${esc(wildAs)}</span>` : ''}
          ${isTf ? `<span class="rm-badge rm-badge-transform">转${esc(sym)}</span>` : ''}
          ${isMv ? '<span class="rm-badge rm-badge-move">↓</span>' : ''}
          ${isPl ? `<span class="rm-badge rm-badge-place">${fromPreview ? '新·预备↓' : '新'}</span>` : ''}
          ${meta.gold ? '<span class="gf-gold-tag">✨金</span>' : ''}
          <span class="rm-icon">${meta.icon}</span>
          <span class="rm-name">${esc(meta.name)}</span>
        </div>`);
      }
    }

    return `
      <div class="rm-board-wrap">
        <div class="rm-board-inner">
          ${topHtml}
          ${renderPreviewRow(board, gameCode, frame.previewLandings)}
          <div class="rm-grid" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr));">
            ${midCells.join('')}
          </div>
        </div>
      </div>`;
  }

  function openRoundMotionModal(replay, initialRoundIdx = 0) {
    if (!replay || !replay.rounds.length) return;
    const totalRounds = replay.rounds.length;
    const isGf = isGemfallGame(replay.gameCode);
    const savedSpeed = (() => {
      try { return localStorage.getItem('dplay-mock-speed') || '1x'; } catch { return '1x'; }
    })();
    const state = {
      roundIdx: Math.max(0, Math.min(initialRoundIdx, totalRounds - 1)),
      beatIdx: 0,
      playing: true,
      speedKey: MOTION_SPEED_OPTIONS.some((o) => o.key === savedSpeed) ? savedSpeed : '1x',
      timer: null,
      destroyed: false,
    };

    openStackedModal({
      title: `🎬 本轮真实 ${isGf ? '5' : '4'} 拍过程动图 · ${replay.orderId}`,
      width: 880,
      mount(bodyEl) {
        const breakdown = buildReplaySumBreakdown(replay);

        function clearTimer() {
          if (state.timer) {
            window.clearTimeout(state.timer);
            state.timer = null;
          }
        }

        function currentMs() {
          return (MOTION_SPEED_OPTIONS.find((o) => o.key === state.speedKey) || MOTION_SPEED_OPTIONS[3]).ms;
        }

        function scheduleNext(framesLen) {
          clearTimer();
          if (state.destroyed || !state.playing || framesLen <= 0) return;
          state.timer = window.setTimeout(() => {
            if (state.destroyed || !state.playing) return;
            state.beatIdx = (state.beatIdx + 1) % framesLen;
            render();
          }, currentMs());
        }

        function render() {
          if (state.destroyed) return;
          const activeRound = replay.rounds[state.roundIdx] || replay.rounds[0];
          const fallbackAfter = state.roundIdx + 1 < totalRounds ? replay.rounds[state.roundIdx + 1].board : replay.finalBoard;
          const isCappedStop = Boolean(replay.capped && activeRound.index === totalRounds - 1);
          const frames = buildRoundMotionFrames(activeRound, fallbackAfter, isCappedStop, replay.gameCode);
          const activeFrame = frames[state.beatIdx] || frames[0];
          const activeSum = breakdown.rounds[state.roundIdx] || breakdown.rounds[0];
          const stats = activeFrame.stats;

          bodyEl.innerHTML = `
            <div class="rg-root">
              ${totalRounds > 1 ? `
                <div class="rg-header-bar">
                  <div class="rg-game-tabs">
                    ${replay.rounds.map((rd, idx) => `<button type="button" class="rg-game-tab${idx === state.roundIdx ? ' active' : ''}" style="padding:4px 10px;font-size:12px;" data-rm-round="${idx}">
                      第 ${idx + 1} 轮 (×${rd.multiplier} · +${esc(rd.winText)})
                    </button>`).join('')}
                  </div>
                  <div class="rg-ctrl-group">
                    <button type="button" class="rg-ctrl-btn" data-rm-nav="prev" ${state.roundIdx <= 0 ? 'disabled' : ''}>◀ 上一轮</button>
                    <button type="button" class="rg-ctrl-btn" data-rm-nav="next" ${state.roundIdx >= totalRounds - 1 ? 'disabled' : ''}>下一轮 ▶</button>
                  </div>
                </div>` : ''}

              <div class="rg-scene-tabs" style="grid-template-columns:repeat(${frames.length}, minmax(0, 1fr));">
                ${frames.map((f, idx) => `<button type="button" class="rg-scene-tab${idx === state.beatIdx ? ' active' : ''}" data-rm-beat="${idx}">
                  <div class="rg-scene-step">步骤 ${idx + 1}/${frames.length}</div>
                  <div class="rg-scene-label">${esc(f.title)}</div>
                </button>`).join('')}
              </div>

              <div class="rg-stage">
                <div class="rg-stage-head">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="rg-stage-title">第 ${activeRound.index + 1}/${totalRounds} 轮 · ${esc(activeFrame.title)}</span>
                    <span class="pill pill-gold">连消 ×${activeRound.multiplier} · +${esc(activeRound.winText)} ${esc(replay.currency)}</span>
                  </div>
                  <span class="rg-stage-pill">${state.playing ? '本轮自动循环播放中' : '已暂停定格'}</span>
                </div>

                ${renderMotionBoardHtml(activeFrame, replay.gameCode)}

                <div class="rg-controls">
                  <div class="rg-caption">${esc(activeFrame.caption)}</div>
                  <div class="rg-controls-row">
                    <div class="rg-ctrl-group">
                      <button type="button" class="rg-ctrl-btn" data-rm-action="toggle">${state.playing ? '⏸ 暂停' : '▶ 继续播放'}</button>
                      <button type="button" class="rg-ctrl-btn" data-rm-action="replay">↻ 重播本轮</button>
                      <label class="rm-speed-label">
                        <span>速度</span>
                        <select class="rm-speed-select" data-rm-speed aria-label="播放速度">
                          ${MOTION_SPEED_OPTIONS.map((opt) => `<option value="${opt.key}"${opt.key === state.speedKey ? ' selected' : ''}>${esc(opt.label)}</option>`).join('')}
                        </select>
                      </label>
                    </div>
                    <div class="rg-dots">
                      ${frames.map((f, idx) => `<button type="button" aria-label="定格到 ${esc(f.title)}" class="rg-dot${idx === state.beatIdx ? ' active' : ''}" data-rm-beat="${idx}"></button>`).join('')}
                    </div>
                    <div class="rm-legend">
                      <span><b style="color:#fcd34d;">金框</b>=命中</span>
                      ${isGf ? '<span><b style="color:#f472b6;">紫色角标</b>=本轮金边转换结果</span>' : ''}
                      <span><b style="color:#7dd3fc;">蓝框↓/←</b>=旧格移位</span>
                      <span><b style="color:#6ee7b7;">绿框新</b>=新格补位</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="rg-explain-grid">
                <div class="rg-explain-plain">
                  <div class="rg-explain-head">本轮真实中奖明细与汇总${isGf ? '（按基础赔率从小到大排列）' : ''}</div>
                  <div class="rm-mono-list">
                    ${activeRound.wins.map((w) => {
                      const meta = symMeta(w.symbol, replay.gameCode);
                      return `<div>• ${meta.icon} ${esc(meta.name)}（${w.count}连·${w.ways}路）：${esc(formatWinFormula(w, replay.betSpec, activeRound.multiplier, replay.gameCode))}</div>`;
                    }).join('')}
                    ${activeSum ? `<div class="rm-sum-divider">${esc(activeSum.summaryLine)} ${esc(replay.currency)}</div>` : ''}
                    <div style="opacity:0.88;">本转汇总：${esc(breakdown.spinSumLine)} ${esc(replay.currency)}</div>
                  </div>
                </div>
                <div class="rg-explain-dev">
                  <div class="rg-explain-head">&lt;/&gt; 本轮接口真实轨迹（开发核对）</div>
                  <div class="rm-mono-list">
                    ${isGf ? `
                      <div>• <code class="rg-dev-code">wild_assignments</code> 单格 WILD 排他绑定 ${stats.wildAssigned} 格${(activeRound.wildAssignments || []).length ? ` [${activeRound.wildAssignments.map((w) => `(${w.cell.row},${w.cell.col})→${w.as}`).join(', ')}]` : ''}</div>
                      <div>• <code class="rg-dev-code">transforms</code> 镀金原地转换 共 ${stats.transformed} 格（不进 removed）${(activeRound.transforms || []).length ? ` [${activeRound.transforms.map((t) => `(${t.cell.row},${t.cell.col}):${t.from}→${t.to}`).join(', ')}]` : ''}</div>
                    ` : ''}
                    <div>• <code class="rg-dev-code">removed</code> 主盘消除 ${stats.mainRemoved} 格${stats.topRemoved > 0 ? ` · top_removed 顶轴 ${stats.topRemoved} 格` : ''}</div>
                    <div>• <code class="rg-dev-code">moves</code> 主盘下落 ${stats.mainMoved} 格${stats.topMoved > 0 ? ` · top_moves 顶轴左推 ${stats.topMoved} 格` : ''}</div>
                    <div>• <code class="rg-dev-code">placed</code> 主盘顶补 ${stats.mainPlaced} 格${stats.topPlaced > 0 ? ` · top_placed 顶轴右补 ${stats.topPlaced} 格` : ''}</div>
                    ${isGf ? renderPreviewTrace(activeRound, frames[3].previewLandings) : ''}
                    ${isGf ? `<div>• <code class="rg-dev-code">after.mid_board</code> 本轮落定后主盘共 ${stats.scatterCount} 颗 🌟夺宝 S</div>` : ''}
                  </div>
                </div>
              </div>
            </div>`;

          bodyEl.querySelectorAll('[data-rm-round]').forEach((btn) => {
            btn.addEventListener('click', () => {
              state.roundIdx = Number(btn.dataset.rmRound);
              state.beatIdx = 0;
              render();
            });
          });
          bodyEl.querySelector('[data-rm-nav="prev"]')?.addEventListener('click', () => {
            state.roundIdx = Math.max(0, state.roundIdx - 1);
            state.beatIdx = 0;
            render();
          });
          bodyEl.querySelector('[data-rm-nav="next"]')?.addEventListener('click', () => {
            state.roundIdx = Math.min(totalRounds - 1, state.roundIdx + 1);
            state.beatIdx = 0;
            render();
          });
          bodyEl.querySelectorAll('[data-rm-beat]').forEach((btn) => {
            btn.addEventListener('click', () => {
              state.playing = false;
              state.beatIdx = Number(btn.dataset.rmBeat);
              render();
            });
          });
          bodyEl.querySelector('[data-rm-action="toggle"]')?.addEventListener('click', () => {
            state.playing = !state.playing;
            render();
          });
          bodyEl.querySelector('[data-rm-action="replay"]')?.addEventListener('click', () => {
            state.beatIdx = 0;
            state.playing = true;
            render();
          });
          bodyEl.querySelector('[data-rm-speed]')?.addEventListener('change', (e) => {
            state.speedKey = e.target.value;
            try { localStorage.setItem('dplay-mock-speed', state.speedKey); } catch { /* ignore */ }
            render();
          });

          scheduleNext(frames.length);
        }

        render();
        return () => {
          state.destroyed = true;
          clearTimer();
        };
      },
    });
  }

  // ------------------------------------------------------------------
  // 4. 中奖规则 & 逐路可点高亮拆解弹窗（1:1 移植 CascadeReplay WinExplainCard，适配 4×5 与镀金/WILD）
  // ------------------------------------------------------------------
  function mountWinExplainCard(container, win, board, multiplier, betSpec, currency, gameCode = '') {
    let pathsExpanded = false;
    let selectedPathIdx = null;
    const isGf = isGemfallGame(gameCode);
    const meta = symMeta(win.symbol, gameCode);
    const mainHit = new Set(win.mainCells.map((c) => `${c.row},${c.col}`));
    const topHit = new Set(win.topCells);
    const rows = board.midBoard.length || 4;
    const cols = board.midBoard[0]?.length || (isGf ? 5 : 6);
    const waysDetail = buildWinWaysDetail(win, board, MAX_DISPLAY_WAYS, gameCode);

    const notes = [`自第 1 列起连续命中 ${win.count} 列`];
    if (win.count < cols) notes.push(`第 ${win.count + 1} 列中断`);
    if (win.hasTop) notes.push('含顶部横轴符号计入对应列');
    if (win.hasWild) notes.push(isGf ? `含单格排他百搭 🌈W 绑定为 ${win.symbol}` : '含百搭 ⚓W 替代');
    if (win.hasGold) notes.push('含第 2/3/4 列 ✨镀金宝石（结算后按本轮记录原地转换，不消除）');

    const scale = Number(betSpec.scale ?? 1) || 1;
    const isScaled = scale > 1;
    const oddsDisplay = isScaled ? `${formatScaleMultiplier(win.odds, scale)}× (${win.odds})` : String(win.odds);
    const canCollapse = waysDetail.paths.length > AUTO_EXPAND_WAYS_LIMIT;
    const ptTiers = cols === 5 ? [5, 4, 3] : [6, 5, 4, 3];

    function render() {
      const activePath = selectedPathIdx !== null ? (waysDetail.paths[selectedPathIdx] || null) : null;
      const activeMainHit = activePath
        ? new Set(activePath.filter((n) => !n.isTop && n.row !== null).map((n) => `${n.row},${n.col}`))
        : null;
      const activeTopHit = activePath
        ? new Set(activePath.filter((n) => n.isTop).map((n) => n.col))
        : null;
      const visiblePaths = canCollapse && !pathsExpanded
        ? waysDetail.paths.slice(0, COLLAPSED_WAYS_COUNT)
        : waysDetail.paths;

      let topRowHtml = '';
      if (board.topBoard.length > 0) {
        topRowHtml = `
          <div class="we-top-row">
            <div class="we-top-frame">
              ${[1, 2, 3, 4].map((col) => {
                const hit = topHit.has(col);
                const sym = board.topBoard[col];
                const isWild = hit && sym === 'W';
                const inPath = activeTopHit ? activeTopHit.has(col) : false;
                const dimmed = hit && activeTopHit !== null && !inPath;
                return `<div class="we-cell${hit ? ' hit' : ''}${inPath ? ' path-focus' : ''}${dimmed ? ' path-dim' : ''}">
                  ${hit ? `<div class="we-token${isWild ? ' wild' : ''}" title="${isWild ? `百搭 W 替代 ${esc(win.symbol)}` : `${esc(win.symbol)} ${esc(meta.name)}`}">
                    ${isWild ? '⚓' : meta.icon}${isWild ? '<span class="we-wild-tag">W</span>' : ''}
                  </div>` : ''}
                </div>`;
              }).join('')}
            </div>
          </div>`;
      }

      const mainCellsHtml = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const hit = mainHit.has(`${r},${c}`);
          const sym = board.midBoard[r]?.[c];
          const cellMeta = symMeta(sym, gameCode);
          const isWild = hit && sym === 'W';
          const isGold = hit && Boolean(cellMeta.gold);
          const inPath = activeMainHit ? activeMainHit.has(`${r},${c}`) : false;
          const dimmed = hit && activeMainHit !== null && !inPath;
          const wildIcon = isGf ? '🌈' : '⚓';
          mainCellsHtml.push(`<div class="we-cell${hit ? ' hit' : ''}${inPath ? ' path-focus' : ''}${dimmed ? ' path-dim' : ''}">
            ${hit ? `<div class="we-token${isWild ? ' wild' : ''}${isGold ? ' gold' : ''}" title="${isWild ? `百搭 W 替代 ${esc(win.symbol)}` : (isGold ? `镀金 ${esc(cellMeta.name)}（中奖原地转换）` : `${esc(win.symbol)} ${esc(meta.name)}`)}">
              ${isWild ? wildIcon : meta.icon}${isWild ? '<span class="we-wild-tag">W</span>' : ''}${isGold ? '<span class="we-gold-tag">金</span>' : ''}
            </div>` : ''}
          </div>`);
        }
      }

      const colPillsHtml = Array.from({ length: cols }).map((_, c) => {
        const inStreak = c < win.colCounts.length;
        const cnt = inStreak ? win.colCounts[c] : 0;
        return `<div class="we-col-pill${inStreak ? ' hit' : ''}">列${c + 1}: ${cnt}</div>`;
      }).join('');

      const step3Formula = isGf
        ? `floor(总注 ${esc(betSpec.total)} × 赔率 ${win.odds} × 路数 ${win.ways} × 连消×${multiplier} ÷ ${scale}) = `
        : (isScaled
          ? `floor(总注 ${esc(betSpec.total)} × 赔率 ${win.odds} × 路数 ${win.ways} ÷ ${scale}) = `
          : `投注大小 ${esc(betSpec.size)} × 倍数 ${esc(betSpec.level)} × 赔率 ${win.odds} × 路数 ${win.ways} = `);

      container.innerHTML = `
        <section class="we-card">
          <div class="we-card-head">
            <div class="we-card-title">
              <span class="we-sym-icon">${meta.icon}</span>
              <strong>${esc(meta.name)}</strong>
              ${win.symbol !== meta.name ? `<span class="we-sym-code">${esc(win.symbol)}</span>` : ''}
              <span class="we-badge">${win.count} 连 · ${win.ways} 路${isGf && multiplier > 1 ? ` · 含连消 ×${multiplier}` : ''}</span>
            </div>
            <strong class="we-amount">+${esc(win.payText)} ${esc(currency)}</strong>
          </div>

          <div class="we-steps-grid">
            <div class="we-step-box">
              <div class="we-step-title">第 1 步 · 看连续命中列数</div>
              <div class="we-step-text">从第 1 列向右连续命中 <b>${win.count} 列</b>，查赔付表得基础赔率 <b>${esc(oddsDisplay)}</b>。</div>
            </div>
            <div class="we-step-box">
              <div class="we-step-title">第 2 步 · 算组合条数（路数）</div>
              <div class="we-step-text">各列命中格数相乘：<b>${win.colCounts.join(' × ')} = ${win.ways} 路</b>（任一组合均可成奖）。</div>
            </div>
            <div class="we-step-box">
              <div class="we-step-title">第 3 步 · 算本符号奖金</div>
              <div class="we-step-text">${step3Formula}<b>+${esc(win.payText)}</b></div>
            </div>
          </div>

          <div class="we-board-shell">
            ${topRowHtml}
            ${renderPreviewRow(board, gameCode, null, Boolean(activePath))}
            <div class="we-main-frame" style="grid-template-columns:repeat(${cols}, 44px);">${mainCellsHtml.join('')}</div>
            <div class="we-col-counts" style="grid-template-columns:repeat(${cols}, 44px);">${colPillsHtml}</div>
          </div>

          <div class="we-formula-box">
            <div class="we-formula-label">路数计算（连续命中各列格数相乘）：</div>
            <div class="we-formula-expr">${win.colCounts.join(' × ')} = ${win.ways} 路</div>
            <div class="we-formula-note">${esc(notes.join(' · '))}</div>
          </div>

          <div class="we-paths-box">
            <div class="we-paths-head">
              <strong>各列命中位置与组成路径（点击单条路径可在上方盘面高亮）</strong>
              <span class="we-paths-count">
                ${selectedPathIdx !== null ? `<button type="button" class="we-reset-path" data-we-reset>显示本轮全部中奖格</button> ` : ''}共 ${waysDetail.totalWays} 路
              </span>
            </div>
            ${waysDetail.missingCoords ? '<div class="we-paths-empty">历史快照未记录完整逐格坐标，暂无法逐条展开组成路径。</div>' : `
              <div class="we-col-detail-list">
                ${waysDetail.columns.map((col) => `<div class="we-col-detail-row">
                  <span class="we-col-detail-tag">第 ${col.colNo} 列（${col.cells.length} 格）</span>
                  <span>${esc(col.cells.map((c) => c.posLabel).join('、'))}</span>
                </div>`).join('')}
              </div>
              <div class="we-path-list">
                ${visiblePaths.map((path, idx) => {
                  const isSel = selectedPathIdx === idx;
                  return `<button type="button" aria-pressed="${isSel}" class="we-path-row${isSel ? ' active' : ''}" data-we-path="${idx}">
                    <span class="we-path-idx">路 ${idx + 1}</span>
                    <span class="we-path-chain">
                      ${path.map((node, ni) => `<span class="we-path-seg">
                        ${ni > 0 ? '<span class="we-path-arrow">→</span>' : ''}
                        <span class="we-path-node${node.isWild ? ' wild' : ''}${node.isGold ? ' gold' : ''}${node.isTop ? ' top' : ''}">${esc(node.shortLabel)}</span>
                      </span>`).join('')}
                    </span>
                  </button>`;
                }).join('')}
              </div>
              ${canCollapse ? `<button type="button" class="we-paths-toggle" data-we-toggle>${pathsExpanded ? `收起至前 ${COLLAPSED_WAYS_COUNT} 路` : `展开全部 ${waysDetail.paths.length} 路`}</button>` : ''}
              ${waysDetail.truncated ? `<div class="we-paths-note">共 ${waysDetail.totalWays} 路（路数较多，展示前 ${waysDetail.paths.length} 路，其余均按上述各列候选格逐列组合）。</div>` : ''}
            `}
          </div>

          <div class="we-bottom">
            <div class="we-paytable-wrap">
              <div class="we-big-token">${meta.icon}</div>
              <div class="we-pt-list">
                ${ptTiers.map((k) => {
                  const val = win.paytableRow?.[String(k)] !== undefined
                    ? win.paytableRow[String(k)]
                    : (k === win.count ? win.odds : '—');
                  const isHit = k === win.count;
                  const valStr = typeof val === 'number' && isScaled ? `${formatScaleMultiplier(val, scale)}× (${val})` : String(val);
                  return `<div class="we-pt-row${isHit ? ' hit' : ''}"><span>${k}连</span><span>${esc(valStr)}${isHit ? ' ◀ 命中' : ''}</span></div>`;
                }).join('')}
              </div>
            </div>
            <div class="we-payout-box">
              <div class="we-payout-title">逐步奖金验算：</div>
              <div class="we-payout-step">基础赔率：<b>${esc(meta.name)}</b> ${win.count} 连 = <b>${esc(oddsDisplay)}</b>（赔付表）</div>
              <div class="we-payout-coins">${isGf
                ? `赔率 ${win.odds} × 路数 ${win.ways} = ${win.payCoins}${multiplier > 1 ? ` · 乘连消×${multiplier} = ${win.payCoins * multiplier} 万分位` : '（万分位）'}`
                : (isScaled
                  ? `赔率 ${win.odds} × 路数 ${win.ways} = ${win.payCoins}（万分位 = ${formatScaleMultiplier(win.payCoins, scale)}×）`
                  : `赔率 ${win.odds} × 路数 ${win.ways} = ${win.payCoins} 基础分`)}</div>
              <div class="we-payout-credits">${isGf
                ? `floor(总注 ${esc(betSpec.total)} × ${win.payCoins} × 连消×${multiplier} ÷ ${scale}) = `
                : (isScaled
                  ? `floor(总注 ${esc(betSpec.total)} × ${win.payCoins} ÷ ${scale}) = `
                  : `投注大小 ${esc(betSpec.size)} × 倍数 ${esc(betSpec.level)} × 赔率 ${win.odds} × 路数 ${win.ways} = `)}<b>+${esc(win.payText)} ${esc(currency)}</b></div>
              ${!isGf && multiplier > 1 ? `<div class="we-mult-note">说明：本轮连消倍数 ×${multiplier} 统一乘入本轮小计</div>` : ''}
            </div>
          </div>
        </section>`;

      container.querySelectorAll('[data-we-path]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.wePath);
          selectedPathIdx = selectedPathIdx === idx ? null : idx;
          render();
        });
      });
      container.querySelector('[data-we-reset]')?.addEventListener('click', () => {
        selectedPathIdx = null;
        render();
      });
      container.querySelector('[data-we-toggle]')?.addEventListener('click', () => {
        pathsExpanded = !pathsExpanded;
        if (!pathsExpanded && selectedPathIdx !== null && selectedPathIdx >= COLLAPSED_WAYS_COUNT) {
          selectedPathIdx = null;
        }
        render();
      });
    }

    render();
  }

  function openWinExplainModal(replay, initialRoundIdx = 0) {
    if (!replay || !replay.rounds.length) return;
    let explainIdx = Math.max(0, Math.min(initialRoundIdx, replay.rounds.length - 1));

    openStackedModal({
      title: `🔍 中奖规则与逐路路径拆解 · ${replay.orderId}`,
      width: 820,
      mount(bodyEl) {
        function render() {
          const rd = replay.rounds[explainIdx] || replay.rounds[0];
          const hasTop = rd.board.topBoard.length > 0;
          const isGf = isGemfallGame(replay.gameCode);
          const sumCoins = rd.wins.reduce((s, w) => s + w.payCoins, 0);
          const scale = Number(replay.betSpec.scale ?? 1) || 1;
          const sumCoinsHtml = scale > 1
            ? ` · 符号合计 <b>${formatScaleMultiplier(sumCoins, scale)}×</b>（${sumCoins}÷${scale}）${rd.multiplier > 1 ? ` × ${rd.multiplier} = ${formatScaleMultiplier(rd.winCoins || sumCoins * rd.multiplier, scale)}×` : ''}`
            : ` · 符号合计 <b>${sumCoins}</b> 基础分${rd.multiplier > 1 ? ` × ${rd.multiplier} = ${rd.winCoins} 基础分` : ''}`;
          const ruleIntro = isGf
            ? '从最左第 1 列起，相同宝石（含第 2/3/4 列 ✨镀金宝石及单格排他绑定的 🌈百搭 W）在相邻各列连续命中 3~5 列即按路计奖（<b>同轮按基础赔率从小到大排列，各单项先乘当轮连消倍率再独立向下取整到分</b>）；参与中奖的 ✨镀金宝石不消除，按本轮 transforms 原地翻转并随重力下落。'
            : `从最左侧第 1 列起，相同符号${hasTop ? '（或百搭 ⚓）' : ''}在相邻各列连续出现即可中奖${hasTop ? '' : '（不含百搭，同一符号只结算最长连轴）'}，<b>不要求排在同一横行</b>；同一列出现多个相同符号时，按「各列命中格数相乘」计算总组合路数。${hasTop ? ' 顶部横轴格归属对应第 2～5 列一并计入。' : ' 终盘 ≥4 个 🌟 Scatter 触发免费旋转。'}`;

          bodyEl.innerHTML = `
            <div class="we-body">
              <div class="we-rule-guide">
                <b>中奖判定说明：</b>${ruleIntro}
              </div>
              <div class="we-tabs-bar">
                <div class="we-tabs">
                  ${replay.rounds.length > 1
                    ? replay.rounds.map((r, i) => `<button type="button" class="we-tab${i === explainIdx ? ' active' : ''}" data-we-round="${i}">第 ${i + 1} 轮 (×${r.multiplier} · +${esc(r.winText)})</button>`).join('')
                    : `<span class="we-tab active">第 1 轮 (×${rd.multiplier} · +${esc(rd.winText)})</span>`}
                </div>
                <button type="button" class="we-motion-btn" data-we-open-motion>🎬 播放第 ${explainIdx + 1} 轮 ${isGf ? '5' : '4'} 拍动图</button>
              </div>
              <div class="we-param-grid">
                <div class="we-param-item"><span>投注大小</span><b>${esc(replay.betSpec.size)}</b></div>
                <div class="we-param-item"><span>投注倍数</span><b>${esc(replay.betSpec.level)}</b></div>
                <div class="we-param-item"><span>基础注数</span><b>${esc(replay.betSpec.base)}</b></div>
                <div class="we-param-item wide">
                  <span>单转总注核算</span>
                  <b>投注大小 ${esc(replay.betSpec.size)} × 倍数 ${esc(replay.betSpec.level)} × 基础注数 ${esc(replay.betSpec.base)} = ${esc(replay.betSpec.total)} ${esc(replay.currency)}</b>
                </div>
                <div class="we-param-item wide">
                  <span>${replay.detailType === 'free' || replay.orderWinTotal !== replay.totalWin
                    ? `整局父单玩家净输赢（玩家视角：整局奖金 − 投注本金，正赢负亏；含主转+免费，本转单独奖金 +${replay.totalWin}）`
                    : '本单玩家净输赢（玩家视角：结算奖金 − 投注本金，正赢负亏）'}</span>
                  <b>${replay.orderNetFen === null ? '待结算' : `结算奖金 ${esc(replay.orderWinTotal)} − 投注本金 ${esc(replay.orderBetTotal)} = <span class="${replay.orderNetFen >= 0 ? 'we-net-plus' : 'we-net-minus'}">${replay.orderNetFen > 0 ? '+' : ''}${formatFen(replay.orderNetFen)} ${esc(replay.currency)}</span>`}</b>
                </div>
              </div>
              <div class="we-round-summary">
                <span>本轮命中 <b>${rd.wins.length}</b> 种符号 · 连消倍数 <b>×${rd.multiplier}</b>${rd.wins.length > 0 ? sumCoinsHtml : ''}${replay.capped && explainIdx === replay.rounds.length - 1 ? ` · 已触发单转封顶，实计 +${esc(rd.winText)}` : ''}</span>
                <strong class="we-amount">本轮小计 +${esc(rd.winText)} ${esc(replay.currency)}（本转 +${esc(replay.totalWin)}）</strong>
              </div>
              <div class="we-cards-host"></div>
            </div>`;

          const host = bodyEl.querySelector('.we-cards-host');
          rd.wins.forEach((w) => {
            const slot = document.createElement('div');
            host.appendChild(slot);
            mountWinExplainCard(slot, w, rd.board, rd.multiplier, replay.betSpec, replay.currency, replay.gameCode);
          });

          bodyEl.querySelectorAll('[data-we-round]').forEach((btn) => {
            btn.addEventListener('click', () => {
              explainIdx = Number(btn.dataset.weRound);
              render();
            });
          });
          bodyEl.querySelector('[data-we-open-motion]')?.addEventListener('click', () => {
            openRoundMotionModal(replay, explainIdx);
          });
        }
        render();
      },
    });
  }

  // ------------------------------------------------------------------
  // 5. CascadeReplay 内嵌盘面回放器（每轮盘面 + 中奖列表 + 逐轮汇总）
  // ------------------------------------------------------------------
  function mountCascadeReplay(container, replay) {
    let roundIdx = 0;
    const sumBreakdown = buildReplaySumBreakdown(replay);
    const hasPaytable = replay.paytable && Object.keys(replay.paytable).length > 0;

    function render() {
      const isGf = isGemfallGame(replay.gameCode);
      const isFinal = roundIdx >= replay.rounds.length;
      const activeRound = isFinal ? null : replay.rounds[roundIdx];
      const board = activeRound ? activeRound.board : replay.finalBoard;
      const cols = board.midBoard[0]?.length || (isGf ? 5 : 6);
      const hasRemoved = activeRound && (activeRound.removed.length > 0 || activeRound.topRemoved.length > 0 || (activeRound.transforms || []).length > 0);
      const removedCells = hasRemoved
        ? [...activeRound.removed, ...(activeRound.transforms || []).map((t) => t.cell)]
        : (activeRound?.wins || []).flatMap((w) => w.mainCells);
      const removedTopCells = hasRemoved ? activeRound.topRemoved : (activeRound?.wins || []).flatMap((w) => w.topCells);
      const removedSet = new Set(removedCells.map((c) => `${c.row},${c.col}`));
      const tfTargets = new Map((activeRound?.transforms || []).map((t) => [`${t.cell.row},${t.cell.col}`, t.to]));
      const topRemovedSet = new Set(removedTopCells);
      const activeRoundSum = !isFinal ? sumBreakdown.rounds[roundIdx] : null;

      const hasTop = board.topBoard.length > 0;
      const topSix = board.topBoard.length === 6
        ? board.topBoard
        : (hasTop ? ['#', board.topBoard[0] || '#', board.topBoard[1] || '#', board.topBoard[2] || '#', board.topBoard[3] || '#', '#'] : []);
      const topOffset = board.topBoard.length === 6 ? 0 : 1;

      let boardHtml = '';
      if (hasTop) {
        boardHtml += topSix.map((sym, idx) => {
          if (sym === '#') return '<div class="cr-cell-spacer"></div>';
          const meta = symMeta(sym, replay.gameCode);
          const hit = topRemovedSet.has(idx - topOffset);
          return `<div class="cr-cell cr-cell-top ${meta.cls}${hit ? ' cr-cell-hit' : ''}" title="顶轴 列${idx + 1}: ${esc(meta.name)} (${esc(sym)})">
            <span>${meta.icon}</span><b>${esc(meta.name)}</b>
          </div>`;
        }).join('') + '<div class="cr-top-divider"></div>';
      }
      for (let r = 0; r < board.midBoard.length; r++) {
        for (let c = 0; c < board.midBoard[r].length; c++) {
          const sym = board.midBoard[r][c];
          const meta = symMeta(sym, replay.gameCode);
          const key = `${r},${c}`;
          const hit = removedSet.has(key);
          const isTf = tfTargets.has(key);
          boardHtml += `<div class="cr-cell ${meta.cls}${hit ? ' cr-cell-hit' : ''}" style="position:relative;" title="第${r + 1}行第${c + 1}列: ${esc(meta.name)} (${esc(sym)})${isTf ? ` · 中奖原地转${esc(tfTargets.get(key))}` : ''}">
            <span>${meta.icon}</span><b>${esc(meta.name)}</b>${isTf ? `<span class="gf-gold-tag">转${esc(tfTargets.get(key))}</span>` : (meta.gold ? '<span class="gf-gold-tag">✨金</span>' : '')}
          </div>`;
        }
      }

      container.innerHTML = `
        <div class="cr-wrap">
          <div class="cr-meta">
            <span class="cr-mono">${esc(replay.orderId)}</span>
            <span class="pill pill-green">cascade/v${replay.snapshotVersion}</span>
            <span class="cr-meta-spec">投注大小 ${esc(replay.betSpec.size)} | 倍数 ${esc(replay.betSpec.level)} | 基础 ${esc(replay.betSpec.base)} | 总注 ${esc(replay.betSpec.total)} | 本转奖金 ${esc(replay.totalWin)} ${esc(replay.currency)}</span>
          </div>

          <div class="cr-nav">
            <button type="button" class="btn btn-ghost btn-sm" data-cr-nav="prev" ${roundIdx <= 0 ? 'disabled' : ''}>◀ 上一轮</button>
            <div class="cr-nav-center">
              <strong>第 ${roundIdx + 1} / ${replay.totalRounds} 轮${isFinal ? '（终盘）' : `（连消 ×${activeRound?.multiplier || 1}）`}</strong>
              ${!isFinal ? `
                <button type="button" class="btn btn-sm cr-motion-btn" data-cr-action="motion">🎬 本轮 ${isGf ? '5' : '4'} 拍动图</button>
                <button type="button" class="btn btn-secondary btn-sm" data-cr-action="explain">🔍 中奖规则与逐路拆解</button>
              ` : ''}
              ${hasPaytable ? '<button type="button" class="btn btn-ghost btn-sm" data-cr-action="paytable">📊 赔付表</button>' : ''}
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-cr-nav="next" ${roundIdx >= replay.totalRounds - 1 ? 'disabled' : ''}>下一轮 ▶</button>
          </div>

          ${replay.totalRounds > 1 ? `
            <div class="cr-round-pills">
              ${replay.rounds.map((r, i) => `<button type="button" class="cr-pill${roundIdx === i ? ' active' : ''}" data-cr-round="${i}">第 ${i + 1} 轮 (×${r.multiplier} · +${esc(r.winText)})</button>`).join('')}
              <button type="button" class="cr-pill${isFinal ? ' active' : ''}" data-cr-round="${replay.rounds.length}">终盘</button>
            </div>` : ''}

          ${renderPreviewRow(board, replay.gameCode)}
          <div class="cr-board-grid" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr));">${boardHtml}</div>

          <div class="cr-payouts">
            ${activeRound && activeRound.wins.length > 0 ? `
              ${activeRound.wins.map((w) => {
                const meta = symMeta(w.symbol, replay.gameCode);
                return `<div class="cr-payout-row">
                  <span class="cr-payout-main">
                    <span>${meta.icon}</span><strong>${esc(meta.name)}</strong>
                    <span>· ${w.count} 连 · ${w.ways} 路 ·</span>
                    <strong class="cr-gold">+${esc(w.payText)}</strong>
                  </span>
                  <button type="button" class="cr-payout-calc-btn" data-cr-action="explain" title="点击查看每列命中位置、全部组成路径与赔付算式">
                    ⓘ ${esc(formatWinFormula(w, replay.betSpec, activeRound.multiplier, replay.gameCode))}
                  </button>
                </div>`;
              }).join('')}
              ${activeRoundSum ? `<div class="cr-round-subtotal">本轮小计 · ${esc(activeRoundSum.summaryLine)} ${esc(replay.currency)}</div>` : ''}
              ${replay.capped && roundIdx === replay.rounds.length - 1 ? `<div class="cr-payout-empty">已触发单转封顶，本轮实计 +${esc(activeRound.winText)} ${esc(replay.currency)}</div>` : ''}
            ` : `<div class="cr-payout-empty">${replay.capped ? '已触发单转封顶，保留当前盘面停盘结算' : '终盘无中奖组合'}</div>`}
          </div>

          <div class="cr-spin-sum-box">
            <div class="cr-spin-sum-title">本转逐轮累加明细</div>
            ${sumBreakdown.rounds.map((rd) => `<div class="cr-spin-sum-line">${esc(rd.summaryLine)}</div>`).join('')}
            <div class="cr-spin-sum-total">本转汇总：${esc(sumBreakdown.spinSumLine)} ${esc(replay.currency)}</div>
          </div>
        </div>`;

      container.querySelector('[data-cr-nav="prev"]')?.addEventListener('click', () => {
        if (roundIdx > 0) { roundIdx -= 1; render(); }
      });
      container.querySelector('[data-cr-nav="next"]')?.addEventListener('click', () => {
        if (roundIdx < replay.totalRounds - 1) { roundIdx += 1; render(); }
      });
      container.querySelectorAll('[data-cr-round]').forEach((btn) => {
        btn.addEventListener('click', () => {
          roundIdx = Number(btn.dataset.crRound);
          render();
        });
      });
      container.querySelector('[data-cr-action="motion"]')?.addEventListener('click', () => {
        openRoundMotionModal(replay, roundIdx);
      });
      container.querySelectorAll('[data-cr-action="explain"]').forEach((btn) => {
        btn.addEventListener('click', () => openWinExplainModal(replay, roundIdx));
      });
      container.querySelector('[data-cr-action="paytable"]')?.addEventListener('click', () => {
        openDynamicPaytableModal(replay);
      });
    }

    render();
  }

  // ------------------------------------------------------------------
  // 6. 完整注单详情弹窗（1:1 移植 OrderDetail.tsx：3 步新手核对 + 多转免费局切换 + 盘面/逐路/4拍动图）
  // ------------------------------------------------------------------
  function openRichOrderDetailModal(order, details, rawResponse, { paytable = null, openMotionImmediately = false } = {}) {
    const safeDetails = Array.isArray(details) ? details : [];
    const replays = safeDetails.map((dt) => buildReplayFromDetail(dt, order, paytable));
    const hasTopBoard = replays.some((rp) => rp && rp.finalBoard.topBoard.length > 0);
    const guideGameId = window.DPlayRuleGuide.resolveRuleGuideGameId(order.game_code || order.game_name, hasTopBoard);

    if (openMotionImmediately) {
      const target = replays.find((rp) => rp && rp.rounds.length > 0);
      if (target) {
        openRoundMotionModal(target, 0);
        return;
      }
    }

    let seqIdx = 0;

    openStackedModal({
      title: `📜 注单超详细回放与核对 · ${order.order_id}`,
      width: 920,
      headerExtraHtml: `<button type="button" class="btn btn-warn btn-sm" data-od-guide>🎬 玩法动图指南</button>`,
      mount(bodyEl, headerEl) {
        headerEl.querySelector('[data-od-guide]')?.addEventListener('click', () => {
          openRuleGuideModal(guideGameId);
        });

        const betFen = parseToCents(order.bet_amount) ?? 0;
        const winFen = order.status === 'pending' ? null : (parseToCents(order.win) ?? 0);
        const netFen = winFen !== null ? winFen - betFen : null;
        const ggrFen = netFen !== null ? -netFen : null;

        const freeDetails = safeDetails.filter((d) => d.settlement_type === 'free');
        const freeCount = freeDetails.length;
        const mainCount = safeDetails.length - freeCount;
        const freeWinFen = freeDetails.reduce((s, d) => s + (parseToCents(d.win) ?? 0), 0);
        const mainWinFen = safeDetails
          .filter((d) => d.settlement_type !== 'free')
          .reduce((s, d) => s + (parseToCents(d.win) ?? 0), 0);
        const detailsSumFen = safeDetails.reduce((s, d) => s + (parseToCents(d.win) ?? 0), 0);

        const firstSnap = replays[0];
        const lastSnap = replays[replays.length - 1];
        const balBefore = firstSnap?.balanceBefore || null;
        const balAfter = lastSnap?.balanceAfter || null;

        function detailTabLabel(d) {
          const awarded = Number(d.settlement_count || d.snapshot?.freeSpinsAwarded || 0);
          if (d.settlement_type === 'free') {
            const idxNo = Math.max(1, (d.seq || 2) - 1);
            return awarded > 0
              ? `🎁 免费 #${idxNo}(+追加${awarded}免 · +${d.win || '0.00'})`
              : `🎁 免费 #${idxNo} (+${d.win || '0.00'})`;
          }
          return awarded > 0 ? `🎯 主游戏(送${awarded}免 · +${d.win || '0.00'})` : `🎯 主游戏 (+${d.win || '0.00'})`;
        }

        function render() {
          const activeDetail = safeDetails[seqIdx] || safeDetails[0];
          const activeReplay = replays[seqIdx] || replays[0];

          bodyEl.innerHTML = `
            <div class="od-root">
              <div class="od-kpi-grid">
                <div class="od-kpi">
                  <small>实际投注（${esc(order.currency || 'SC')}）</small>
                  <strong>${formatFen(betFen)}</strong>
                  ${freeCount > 0 ? `<span class="od-kpi-hint">共 ${safeDetails.length} 转（${mainCount} 主转 + ${freeCount} 免费转，免费转不另扣费）</span>` : ''}
                </div>
                <div class="od-kpi">
                  <small>结算奖金（${esc(order.currency || 'SC')}）</small>
                  <strong class="win-text">${winFen === null ? '待结算' : formatFen(winFen)}</strong>
                  ${freeCount > 0 && winFen !== null ? `<span class="od-kpi-hint">主转 +${formatFen(mainWinFen)} + 免费转 +${formatFen(freeWinFen)}</span>` : ''}
                </div>
                <div class="od-kpi">
                  <small>玩家净输赢（${esc(order.currency || 'SC')}）</small>
                  <strong class="${netFen !== null && netFen >= 0 ? 'profit-pos' : 'profit-neg'}">${netFen === null ? '—' : `${netFen > 0 ? '+' : ''}${formatFen(netFen)}`}</strong>
                  <span class="od-kpi-hint">${winFen !== null ? `结算奖金 ${formatFen(winFen)} − 实际投注 ${formatFen(betFen)}（正赢负亏；平台 GGR ${ggrFen > 0 ? '+' : ''}${formatFen(ggrFen)}）` : '玩家视角：结算奖金 − 实际投注'}</span>
                </div>
              </div>

              <div class="cr-multi-spin-note">
                <div class="cr-note-title">📖 整局逐步汇总与资金变化核对（${safeDetails.length > 1 ? '3 步' : '2 步'}核对，让任何人都能一分不差讲清楚）</div>
                ${safeDetails.length > 1 ? `
                  <div class="cr-note-block">
                    <div class="cr-note-sub">① 整局逐转累加（共 ${safeDetails.length} 转：${freeCount > 0 ? `${mainCount} 主转 + ${freeCount} 免费转，点击可跳转对应盘面` : `${safeDetails.length} 次子结算`}）：</div>
                    <div class="cr-spin-chips">
                      ${safeDetails.map((d, i) => {
                        const aw = Number(d.settlement_count || d.snapshot?.freeSpinsAwarded || 0);
                        const baseLbl = d.settlement_type === 'free' ? `免费#${Math.max(1, (d.seq || 2) - 1)}` : (d.seq === 1 ? '主转' : `第${d.seq}次`);
                        const lbl = d.settlement_type === 'free' && aw > 0 ? `${baseLbl}[+${aw}免]` : baseLbl;
                        const won = (parseToCents(d.win) ?? 0) > 0 || aw > 0;
                        return `<span class="cr-spin-chip-wrap">${i > 0 ? '<span class="cr-spin-plus">+</span>' : ''}<button type="button" class="cr-spin-chip${seqIdx === i ? ' active' : (won ? ' won' : '')}" data-od-seq="${i}">${lbl}(+${esc(d.win || '0.00')})</button></span>`;
                      }).join('')}
                      <strong class="cr-spin-sum-eq">= 整局结算奖金 +${formatFen(detailsSumFen)} ${esc(order.currency || 'SC')}</strong>
                    </div>
                  </div>` : ''}
                <div class="cr-note-block">
                  <div class="cr-note-sub">${safeDetails.length > 1 ? '②' : '①'} 资金变化与净输赢核对（玩家视角）：</div>
                  <div class="cr-note-mono">• 扣除投注本金：−${formatFen(betFen)} ${esc(order.currency || 'SC')}${freeCount > 0 ? `（仅主转扣 1 次，${freeCount} 次免费转不另扣费）` : ''}</div>
                  <div class="cr-note-mono">• 结算派彩入账：${winFen === null ? '待结算' : `+${formatFen(winFen)} ${esc(order.currency || 'SC')}${freeCount > 0 ? `（主转 +${formatFen(mainWinFen)} + ${freeCount} 次免费转 +${formatFen(freeWinFen)}）` : ''}`}</div>
                  <div class="cr-note-mono">• 玩家净输赢：${netFen === null ? '待结算' : `结算奖金 ${formatFen(winFen)} − 投注本金 ${formatFen(betFen)} = <strong class="${netFen >= 0 ? 'profit-pos' : 'profit-neg'}">${netFen > 0 ? '+' : ''}${formatFen(netFen)} ${esc(order.currency || 'SC')}</strong>（正为玩家盈利、负为亏损；平台 GGR ${ggrFen > 0 ? '+' : ''}${formatFen(ggrFen)}）`}</div>
                </div>
                <div class="cr-note-block">
                  <div class="cr-note-sub">${safeDetails.length > 1 ? '③' : '②'} 钱包余额核对：</div>
                  <div class="cr-note-mono">
                    ${balBefore && balAfter
                      ? `<strong>投注前余额 ${esc(balBefore)} ${esc(order.currency || 'SC')} → 结算后余额 ${esc(balAfter)} ${esc(order.currency || 'SC')}</strong>（账变净额 ${netFen !== null ? `${netFen > 0 ? '+' : ''}${formatFen(netFen)}` : '—'} ${esc(order.currency || 'SC')}）`
                      : (balAfter
                        ? `结算后钱包余额：<strong>${esc(balAfter)} ${esc(order.currency || 'SC')}</strong>（注：本快照未记录投注前余额）`
                        : '真实后端 /api/bet/detail 默认不回传流水表，可在实时抓包日志中对照 /spin 前后的 balance 字段。')}
                  </div>
                </div>
              </div>

              ${safeDetails.length > 1 ? `
                <div class="cr-seq-bar">
                  ${safeDetails.map((d, i) => `<button type="button" class="cr-seq-btn${seqIdx === i ? ' active' : ''}" data-od-seq="${i}">${esc(detailTabLabel(d))}</button>`).join('')}
                </div>` : ''}

              <div class="od-replay-host"></div>

              <details class="od-raw-details" style="margin-top:12px;">
                <summary class="od-raw-summary">📦 展开 /api/bet/detail 交互式原始 JSON（支持折叠/全部展开/字段中文注释/搜索/复制）</summary>
                <div class="od-raw-json-host" style="margin-top:8px;"></div>
              </details>
            </div>`;

          const replayHost = bodyEl.querySelector('.od-replay-host');
          if (activeReplay) {
            mountCascadeReplay(replayHost, activeReplay);
          } else {
            replayHost.innerHTML = `<div class="explain-box warn">该转快照暂不支持可视化回放，请展开下方原始 JSON 核对。</div>`;
          }

          const rawHost = bodyEl.querySelector('.od-raw-json-host');
          const rawDetails = bodyEl.querySelector('.od-raw-details');
          if (rawHost && rawDetails) {
            let mounted = false;
            rawDetails.addEventListener('toggle', () => {
              if (rawDetails.open && !mounted) {
                mounted = true;
                if (window.DPlayJsonInspector) {
                  window.DPlayJsonInspector.mountJsonTree(rawHost, rawResponse, {
                    defaultExpandDepth: 2,
                    showComments: true,
                    maxHeight: '420px',
                    showFullscreenBtn: true,
                    fullscreenTitle: `注单原始快照 JSON · ${order.order_id}`,
                  });
                } else {
                  rawHost.innerHTML = `<pre class="json-pre">${esc(JSON.stringify(rawResponse, null, 2))}</pre>`;
                }
              }
            });
          }

          bodyEl.querySelectorAll('[data-od-seq]').forEach((btn) => {
            btn.addEventListener('click', () => {
              seqIdx = Number(btn.dataset.odSeq);
              render();
            });
          });
        }

        render();
      },
    });
  }

  window.DPlayReplayStudio = {
    CASCADE_SYMBOLS,
    GEMFALL_SYMBOLS,
    isGemfallGame,
    symMeta,
    buildWinWaysDetail,
    formatWinFormula,
    buildReplaySumBreakdown,
    buildRoundMotionFrames,
    buildReplayFromDetail,
    buildReplayFromLiveSpin,
    openRuleGuideModal,
    openDynamicPaytableModal,
    openRoundMotionModal,
    openWinExplainModal,
    openRichOrderDetailModal,
    openStackedModal,
    closeTopModal,
  };
})();
