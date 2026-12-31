(() => {
  'use strict';

  // 100% 同步 dplay-admin-webapp CASCADE_SYMBOLS（22 款原版图标 + 中文名 + 专属渐变色块）
  const SYMBOL_META = {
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

  // 💎 宝石狂潮（casual-cascade-gemfall）专属 18 符号视觉映射（按 gameCode 严格隔离，绝不污染 voyage 的 A/W/S）
  const GEMFALL_ID = 15;
  const GEMFALL_BASE_GEMS = {
    A: { icon: '♦️', name: '绯红宝石', short: '红宝', cls: 'gf-sym-A' },
    B: { icon: '🔷', name: '皇家蓝宝', short: '蓝宝', cls: 'gf-sym-B' },
    C: { icon: '💚', name: '祖母绿晶', short: '绿晶', cls: 'gf-sym-C' },
    D: { icon: '🔮', name: '深邃紫晶', short: '紫晶', cls: 'gf-sym-D' },
    E: { icon: '🔶', name: '璀璨琥珀', short: '琥珀', cls: 'gf-sym-E' },
    F: { icon: '💠', name: '海蓝青金', short: '青金', cls: 'gf-sym-F' },
    G: { icon: '🌸', name: '粉钻玫瑰', short: '粉钻', cls: 'gf-sym-G' },
    H: { icon: '🤍', name: '月光白晶', short: '白晶', cls: 'gf-sym-H' },
  };
  const GEMFALL_SYMBOL_META = {
    W: { icon: '🌈', name: '彩虹百搭', short: '百搭W', cls: 'gf-sym-W', gold: false, baseId: 'W' },
    S: { icon: '🌟', name: '星耀夺宝', short: '夺宝S', cls: 'gf-sym-S', gold: false, baseId: 'S' },
  };
  Object.entries(GEMFALL_BASE_GEMS).forEach(([k, g]) => {
    GEMFALL_SYMBOL_META[k] = { ...g, gold: false, baseId: k };
    GEMFALL_SYMBOL_META[`${k}_GOLD`] = {
      icon: g.icon,
      name: `镀金${g.short}`,
      short: `金${g.short}`,
      cls: `${g.cls} gf-gold-frame`,
      gold: true,
      baseId: k,
    };
  });

  // 来自 dplay-admin-webapp sampleRecords.ts 的 symbols.png 财神精灵图坐标映射 [x, y, w, h]
  const SPRITE_MAP = {
    H1: [82, 2, 70, 70],
    H2: [156, 2, 64, 63],
    H3: [156, 69, 66, 55],
    H4: [226, 67, 58, 57],
    W: [224, 2, 64, 61],
    S: [2, 2, 76, 78],
    A: [2, 84, 42, 39],
    K: [88, 76, 36, 37],
    Q: [48, 84, 36, 39],
    J: [288, 67, 30, 41],
    demo_D: [82, 2, 70, 70],
    demo_B: [156, 2, 64, 63],
    demo_Y: [156, 69, 66, 55],
    demo_P: [226, 67, 58, 57],
    demo_Scatter: [2, 2, 76, 78],
    demo_A: [2, 84, 42, 39],
    demo_K: [88, 76, 36, 37],
    demo_Q: [48, 84, 36, 39],
    demo_J: [288, 67, 30, 41],
  };

  const ERROR_PLAIN_HINT = {
    invalid_request: '请求参数格式有误或传了接口不允许的多余字段（例如在 /spin 里传了 game_code）。',
    invalid_bet: '当前选中的筹码档位 SKU 无效、已被运营下架，或当前不在免费旋转状态却传了 sku: "free"。建议重新点击「进入/重连游戏」刷新最新档位。',
    unauthorized: '身份令牌无效或已过期（401），请重新登录或从大厅重新进入游戏。',
    insufficient_balance: '玩家钱包余额不足以支付这一局本金（402），可先点「+1000 充值」或换更小档位。',
    account_disabled: '该钱包已被禁用（403），无法扣款或继续免费旋转。',
    not_found: '游戏路径未开放，或查单号不存在/不属于当前玩家（404）。',
    order_conflict: '同一个 order_id 换了不同筹码档位重试（409 冲突保护），应换新的 order_id 下新单。',
    internal: '服务端内部临时异常（500），若发生在 /spin 请务必用原 order_id 和原 sku 重试，并将 X-Trace-Id 发给后端查日志。',
    proxy_error: '本地代理连不上你填写的后端地址。如果还没启动本地 Go 服务，可先切换回「内置离线模拟」体验。',
  };

  const state = {
    mode: 'offline', // 'offline' | 'real'
    apiBase: 'http://127.0.0.1:8090',
    authType: 'dev', // 'dev' | 'token' | 'login'
    memberId: '1',
    accessToken: '',
    insecure: true,
    view: 'both', // 'both' | 'plain' | 'dev'
    theme: localStorage.getItem('dplay-mock-theme') || 'dark',
    iconMode: localStorage.getItem('dplay-mock-icon-mode') || 'emoji', // 'emoji' | 'sprite'

    account: null,
    games: [],
    currentGame: 'casual-cascade-voyage',
    enterData: null,
    freeSpin: null,

    lastClientOrderId: '',
    lastRequestSku: '',
    lastServerOrderId: '',
    lastSpinData: null,
    lastSpinRequestBody: null,
    lastPrevBalance: null,
    paytablesByGame: {},
    skuDrawerOpen: false,
    activeParamsTab: 'enter',

    // 消除步进回放状态：frames = [{ label, top, mid, winCells, winTopCells, placedCells, placedTopCols, cascade, isFinal, isCapped }]
    frames: [],
    frameIndex: 0,
    playTimer: null,
    playbackSpeed: localStorage.getItem('dplay-mock-speed') || '1x',
    autoSpinRemaining: 0,
    autoSpinActive: false,
    activeScenario: 'random',

    // 抓包日志
    logs: [],
    selectedLogId: null,
    activeJsonTab: 'res',

    // 多环境 5 域名预设 & 大厅/游戏视图切换
    envPresets: [],
    activeEnvId: 'offline',
    envDomains: {
      api_svc: 'http://127.0.0.1:8090',
      api_admin: '',
      admin_web: '',
      lobby_web: '',
      fe_game: '',
      fe_game_path: '/game001/index.html',
    },
    domainsPanelOpen: false,
    activeStage: 'game', // 'lobby' | 'game'

    // 大厅跳转承接信息
    landing: null,
  };

  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------
  // 工具函数
  // ------------------------------------------------------------------
  const { MONEY_UNIT, parseMinor, formatMinor, floorPayout } = window.DPlayMoney;

  function compareAmounts(left, right) {
    const a = parseMinor(left);
    const b = parseMinor(right);
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function isGemfallGame(gameCode = state.currentGame) {
    return String(gameCode || '').toLowerCase().includes('gemfall');
  }

  function resolveSymbolMeta(id, gameCode = state.currentGame) {
    const s = String(id || '');
    if (isGemfallGame(gameCode)) {
      const symbol = state.enterData?.symbols?.find((item) => item.id === s);
      const base = GEMFALL_BASE_GEMS[symbol?.base_id || s];
      if (symbol && base) {
        return symbol.gold
          ? { ...base, baseId: symbol.base_id, gold: true, name: `镀金${base.short}`, cls: `${base.cls} gf-gold-frame` }
          : base;
      }
      if (GEMFALL_SYMBOL_META[s]) return GEMFALL_SYMBOL_META[s];
    }
    return SYMBOL_META[s] || GEMFALL_SYMBOL_META[s] || null;
  }

  function symIcon(id, gameCode = state.currentGame) {
    return resolveSymbolMeta(id, gameCode)?.icon || '❓';
  }

  function symLabel(id, gameCode = state.currentGame) {
    return resolveSymbolMeta(id, gameCode)?.name || id;
  }

  function symClass(id, gameCode = state.currentGame) {
    return resolveSymbolMeta(id, gameCode)?.cls || 'rg-sym-K';
  }

  function renderSymbolVisual(sym, gameCode = state.currentGame) {
    if (!isGemfallGame(gameCode) && state.iconMode === 'sprite' && SPRITE_MAP[sym]) {
      const [x, y, w, h] = SPRITE_MAP[sym];
      return `<span class="sprite-wrap"><span class="sprite-icon" style="width:${w}px;height:${h}px;background-position:-${x}px -${y}px;"></span></span>`;
    }
    return `<span class="cell-icon">${escHtml(symIcon(sym, gameCode))}</span>`;
  }

  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    document.body.dataset.theme = state.theme;
    localStorage.setItem('dplay-mock-theme', state.theme);
    const btn = $('btn-theme-toggle');
    if (btn) btn.textContent = state.theme === 'dark' ? '☀️ 切浅色' : '🌙 切深色';
  }

  function genOrderId(prefix = 'mc') {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}-${Date.now().toString(36)}-${rand}`.slice(0, 36);
  }

  function maskUrl(url) {
    if (!$('chk-mask-token').checked) return url;
    return url.replace(/(access_token=)([^&]+)/gi, (_, p1, tok) => {
      if (tok.length <= 8) return `${p1}***`;
      return `${p1}${tok.slice(0, 4)}***${tok.slice(-4)}`;
    });
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ------------------------------------------------------------------
  // 统一 HTTP 请求器（离线走 /mock-api，真实后端走 /proxy）
  // ------------------------------------------------------------------
  async function apiCall(method, path, { query = {}, body = undefined, extraHeaders = {}, sendContentType = true, label = '' } = {}) {
    const q = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });

    const PUBLIC_PATHS = new Set(['/api/lobby/games', '/api/member/login', '/api/member/register']);
    const BEARER_PATHS = new Set([
      '/api/member/refresh',
      '/api/member/logout',
      '/api/member/account/add',
      '/api/member/account/del',
      '/api/member/account/del-all',
    ]);
    const isProtected = path.startsWith('/api/') && !PUBLIC_PATHS.has(path);
    const useBearer = BEARER_PATHS.has(path);
    if (isProtected && state.authType !== 'dev' && state.accessToken && !useBearer) {
      q.set('access_token', state.accessToken);
    }

    const qs = q.toString();
    const fullPath = qs ? `${path}?${qs}` : path;

    const headers = {};
    const traceId = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    headers['X-Trace-Id'] = traceId;
    if (isProtected && state.authType !== 'dev' && state.accessToken && useBearer) {
      headers['Authorization'] = `Bearer ${state.accessToken}`;
    } else if (isProtected && state.authType === 'dev') {
      headers['X-Dplay-Member-Id'] = state.memberId;
    }
    if (body !== undefined && sendContentType) {
      headers['Content-Type'] = 'application/json';
    }
    Object.assign(headers, extraHeaders);

    let fetchUrl;
    let displayUrl;
    if (state.mode === 'offline') {
      fetchUrl = `/mock-api${fullPath}`;
      displayUrl = `offline://mock-engine${fullPath}`;
    } else {
      const target = `${state.apiBase.replace(/\/+$/, '')}${fullPath}`;
      fetchUrl = `/proxy?target=${encodeURIComponent(target)}`;
      displayUrl = target;
      if (state.insecure) headers['X-Proxy-Insecure'] = '1';
    }

    const t0 = performance.now();
    let status = 0;
    let respTrace = traceId;
    let respJson = null;
    let durationMs = 0;
    try {
      const resp = await fetch(fetchUrl, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      status = resp.status;
      respTrace = resp.headers.get('X-Trace-Id') || traceId;
      durationMs = Number(resp.headers.get('X-Proxy-Duration-Ms') || Math.round(performance.now() - t0));
      const text = await resp.text();
      try {
        respJson = text ? JSON.parse(text) : {};
      } catch {
        respJson = { raw: text };
      }
    } catch (e) {
      durationMs = Math.round(performance.now() - t0);
      respJson = { code: 'network_error', msg: String(e) };
    }

    const assertions = runContractAssertions(method, path, status, respJson);
    const logEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: new Date().toLocaleTimeString(),
      method,
      path,
      label: label || `${method} ${path}`,
      displayUrl,
      status,
      durationMs,
      traceId: respTrace,
      reqHeaders: headers,
      reqBody: body,
      resBody: respJson,
      assertions,
    };
    state.logs.unshift(logEntry);
    if (state.logs.length > 60) state.logs.pop();
    state.selectedLogId = logEntry.id;
    renderLogs();
    return logEntry;
  }

  // 自动契约校验：给程序员和非程序员实时打分
  function runContractAssertions(method, path, status, json) {
    const checks = [];
    const ok = (name, pass, detail) => checks.push({ name, pass, detail });
    if (!json || typeof json !== 'object') {
      ok('响应体 JSON 结构', false, '响应不是合法 JSON 对象');
      return checks;
    }
    ok('统一外壳 code/msg/timestamp', typeof json.code === 'string' && typeof json.msg === 'string' && typeof json.timestamp === 'number', `code="${json.code}", timestamp=${json.timestamp}`);
    if (status === 200 && json.code === 'ok' && path === '/api/game/history' && Array.isArray(json.data?.items)) {
      const items = json.data.items;
      const invalid = items.filter(o => typeof o.has_free_spins !== 'boolean').length;
      ok('历史列表 has_free_spins 为布尔值', invalid === 0,
        invalid ? `${invalid} 单缺少标记或类型错误，无法判断是否含免费转` : `本页 ${items.filter(o => o.has_free_spins).length} 单含免费转`);
    }
    if (status === 200 && json.code === 'ok' && path.endsWith('/spin') && json.data) {
      const d = json.data;
      const gemfallMode = isGemfallGame(d.game_code || path);
      const cascades = d.spin?.cascades || [];
      const amounts = [d.balance, d.win, ...cascades.flatMap(c => [c.win, ...(c.wins || []).map(w => w.pay)])];
      if (d.free_spin) amounts.push(d.free_spin.base_win, d.free_spin.free_win, d.free_spin.total_win);
      const validAmounts = amounts.every(value => {
        const minor = parseMinor(value);
        return minor !== null && formatMinor(minor) === value;
      });
      ok('金额精度及格式', validAmounts, '金额为 2～4 位小数字符串，第 3、4 位去尾零');
      if (!validAmounts) return checks;
      let sum = 0n;
      let stepSumOk = true;
      let oddsOrderOk = true;
      for (const c of cascades) {
        const cm = parseMinor(c.win);
        sum += cm;
        if (!d.capped) {
          const wsum = (c.wins || []).reduce((acc, w) => acc + parseMinor(w.pay), 0n);
          // gemfall 的 wins[].pay 已在单项 floor(bet*odds*ways*mult/10000) 内乘过当轮倍率，c.win == Σwins[].pay
          const expectedCm = gemfallMode ? wsum : wsum * BigInt(c.multiplier || 1);
          if (expectedCm !== cm) stepSumOk = false;
        }
        if (gemfallMode && Array.isArray(c.wins) && c.wins.length > 1) {
          for (let i = 1; i < c.wins.length; i++) {
            if (Number(c.wins[i].odds || 0) < Number(c.wins[i - 1].odds || 0)) oddsOrderOk = false;
          }
        }
      }
      const winMinor = parseMinor(d.win);
      ok('各轮消除奖金之和 == 单转总奖金', sum === winMinor, `Σcascades=${formatMinor(sum)} vs data.win=${d.win}`);
      ok('每轮中奖明细之和 == 本轮奖金', stepSumOk, d.capped ? '触发单转封顶裁切，豁免未裁切等式' : (stepSumOk ? '万分位逐项吻合' : '存在偏差'));
      if (gemfallMode) {
        ok('同轮多符号按基础赔率从小到大排列', oddsOrderOk, oddsOrderOk ? 'wins[].odds 单调非递减' : '存在赔率逆序');
        const uniformWildOk = cascades.every((c) => new Set((c.wild_assignments || []).map((w) => w.as)).size <= 1);
        ok('同轮多 WILD 统一替代单一普通宝石', uniformWildOk, uniformWildOk ? '每轮 wild_assignments[].as 均唯一（无跨符号拆分）' : '存在同轮 WILD 拆给多种符号');
        if (d.spin?.initial?.preview_board || d.spin?.final?.preview_board || cascades.some((c) => c.preview_after)) {
          let preview = readPreviewBoard(d.spin.initial?.preview_board);
          const issues = [];
          if (!preview) issues.push('初盘预备行缺失或格式错误');
          cascades.forEach((c, index) => {
            const after = readPreviewBoard(c.preview_after);
            if (!after) issues.push(`第 ${index + 1} 轮 preview_after 缺失或格式错误`);
            const deepestByColumn = deepestPlacements(c.placed);
            preview?.forEach((symbol, col) => {
              const target = deepestByColumn.get(col);
              if (symbol !== (target ? target.symbol : after?.[col])) {
                issues.push(`第 ${index + 1} 轮第 ${col + 1} 列${target ? '最深补位与预备符号不符' : '没有补位却更换了预备符号'}`);
              }
            });
            preview = after;
          });
          const final = readPreviewBoard(d.spin.final?.preview_board);
          if (!final || final.some((symbol, col) => symbol !== preview?.[col])) issues.push('终盘预备行与最后状态不符');
          ok('预备行逐列补位核对', !issues.length, issues.join('，') || '有空位先落入同列最深空位，其余列保持原样');
        }
      }
      if (d.free_spin) {
        const fs = d.free_spin;
        ok('免费局次数守恒 (completed + remaining == total)', fs.completed_spins + fs.remaining_spins === fs.total_spins, `${fs.completed_spins} + ${fs.remaining_spins} == ${fs.total_spins}`);
        if (fs.initial_spins !== undefined && fs.extra_spins !== undefined) {
          ok('免费局追加守恒 (initial + extra == total)', fs.initial_spins + fs.extra_spins === fs.total_spins, `${fs.initial_spins} + ${fs.extra_spins} == ${fs.total_spins}`);
        }
        const bw = parseMinor(fs.base_win);
        const fw = parseMinor(fs.free_win);
        const tw = parseMinor(fs.total_win);
        ok('免费局奖金守恒 (base_win + free_win == total_win)', bw + fw === tw, `${fs.base_win} + ${fs.free_win} == ${fs.total_win}`);
      }
      if (d.capped && cascades.length > 0) {
        const last = cascades[cascades.length - 1];
        const frozen = (last.removed || []).length === 0 && (last.moves || []).length === 0 && (last.placed || []).length === 0;
        ok('封顶停盘规则 (末轮不消除不补落)', frozen, frozen ? '已保留停盘盘面' : '末轮仍有消除动作');
      }
    }
    return checks;
  }

  // ------------------------------------------------------------------
  // 业务流程：大厅、余额、进游戏、Spin、历史、明细、退出
  // ------------------------------------------------------------------
  async function refreshLobbyAndAccount() {
    const [gRes, aRes] = await Promise.all([
      apiCall('GET', '/api/lobby/games', { label: '拉取大厅游戏列表' }),
      apiCall('GET', '/api/member/account', { label: '查询玩家账户余额' }),
    ]);

    if (gRes.status === 200 && gRes.resBody?.code === 'ok') {
      state.games = gRes.resBody.data?.items || [];
      renderGameSelect();
      renderLobbyGamesGrid();
    } else {
      renderLobbyGamesGrid(gRes);
    }
    if (aRes.status === 200 && aRes.resBody?.code === 'ok') {
      state.account = aRes.resBody.data;
      renderAccount();
    } else {
      renderAccountError(aRes);
    }
  }

  // ------------------------------------------------------------------
  // 🏛 可视化游戏大厅 & 多环境 5 域名联调台
  // ------------------------------------------------------------------
  function setActiveStage(stage) {
    state.activeStage = stage === 'lobby' ? 'lobby' : 'game';
    $('lobby-view')?.classList.toggle('hidden', state.activeStage !== 'lobby');
    $('game-view')?.classList.toggle('hidden', state.activeStage !== 'game');
    $('tab-stage-lobby')?.classList.toggle('active', state.activeStage === 'lobby');
    $('tab-stage-game')?.classList.toggle('active', state.activeStage === 'game');
    if (state.activeStage === 'lobby') {
      renderLobbyGamesGrid();
      syncLobbyAccountStrip();
    }
  }

  function syncLobbyAccountStrip() {
    const a = state.account;
    if ($('lobby-val-member')) $('lobby-val-member').textContent = a ? `${a.member} (${a.merchant})` : '未登录 / 未认证';
    if ($('lobby-val-balance')) $('lobby-val-balance').textContent = a ? `${a.balance} ${a.currency}` : '--';
    if ($('lobby-val-count')) $('lobby-val-count').textContent = String(state.games.length);
    const tokPill = $('lobby-token-status');
    if (tokPill) {
      if (state.accessToken) {
        tokPill.className = 'pill pill-green';
        tokPill.textContent = `已持令牌 ${state.accessToken.slice(0, 6)}…`;
      } else if (state.authType === 'dev') {
        tokPill.className = 'pill pill-gold';
        tokPill.textContent = `免登模式 #${state.memberId}`;
      } else {
        tokPill.className = 'pill';
        tokPill.textContent = '未登录（请先登录获取 token）';
      }
    }
    const note = $('lobby-endpoint-note');
    if (note) {
      const base = state.mode === 'offline' ? 'offline://mock-engine' : state.apiBase.replace(/\/+$/, '');
      note.textContent = `当前请求接口：GET ${base}/api/lobby/games（公开免鉴权）`;
    }
  }

  function buildFeLaunchUrl(gameCode) {
    const feBase = (state.envDomains.fe_game || '').trim().replace(/\/+$/, '');
    if (!feBase) return '';
    const path = (state.envDomains.fe_game_path || '/game001/index.html').trim() || '/';
    const url = new URL(path.startsWith('http') ? path : `${feBase}${path.startsWith('/') ? path : '/' + path}`);
    if (state.accessToken) url.searchParams.set('access_token', state.accessToken);
    if (gameCode) url.searchParams.set('game_code', gameCode);
    if (state.envDomains.lobby_web) url.searchParams.set('return_url', state.envDomains.lobby_web);
    return url.toString();
  }

  function renderLobbyGamesGrid(errRes = null) {
    syncLobbyAccountStrip();
    const grid = $('lobby-games-grid');
    if (!grid) return;
    if (errRes && errRes.status !== 200) {
      grid.innerHTML = `<div class="explain-box err" style="grid-column:1/-1;">
        <strong>❌ 拉取大厅游戏列表失败（HTTP ${errRes.status}）</strong><br/>
        ${escHtml(errRes.resBody?.msg || '无法连接目标业务 API 域名')}
        <div class="muted small" style="margin-top:4px;">${escHtml(errRes.resBody?.hint || '请检查顶部业务 API 域名（api-svc）或点「🩺 一键探测 5 域名」排查连通性。')}</div>
      </div>`;
      return;
    }
    if (!state.games.length) {
      grid.innerHTML = '<div class="empty-cell" style="grid-column:1/-1;">大厅返回 0 款已上线游戏，点「🔄 拉取 /api/lobby/games」重试。</div>';
      return;
    }
    const hasFe = Boolean((state.envDomains.fe_game || '').trim());
    grid.innerHTML = state.games.map((g) => {
      const isVoyage = g.game_code.includes('voyage');
      const isCruise = g.game_code.includes('cruise');
      const isGemfall = g.game_code.includes('gemfall');
      const icon = isVoyage ? '🚢' : (isCruise ? '🛳️' : (isGemfall ? '💎' : '🎰'));
      const desc = isVoyage
        ? '4×6 主盘 + 顶部 4 格横轴 · 10,000 路 · 百搭 W 替代 · 单转即结'
        : (isCruise
          ? '纯 4×6 实体纸圈轴带 · 4,096 路 · 夺宝免费转 · 2,500× 封顶'
          : (isGemfall
            ? '4×5 宝石盘 · 1,024 路 · 第 2/3/4 列镀金转百搭 · 双阶梯 [1,2,3,5]/[2,4,6,10] · 免费无限追加'
            : `玩法类型：${g.game_type}`));
      const artCls = isCruise ? 'art-cruise' : (isGemfall ? 'art-gemfall' : 'art-voyage');
      const coverHtml = g.cover_url
        ? `<img class="lobby-card-cover" src="${escHtml(g.cover_url)}" alt="${escHtml(g.game_name)}" onerror="this.style.display='none'" />`
        : `<div class="lobby-card-art ${artCls}"><span>${icon}</span></div>`;
      return `<div class="lobby-game-card">
        ${coverHtml}
        <div class="lobby-card-body">
          <div class="lobby-card-title-row">
            <strong>${icon} ${escHtml(g.game_name.toUpperCase())}</strong>
            <span class="pill pill-gold">${escHtml(g.game_type)}</span>
          </div>
          <code class="lobby-card-code">${escHtml(g.game_code)}</code>
          <p class="lobby-card-desc">${escHtml(desc)}</p>
          <div class="btn-group" style="margin-top:auto;">
            <button type="button" class="btn btn-primary btn-sm" data-lobby-enter="${escHtml(g.game_code)}">🎮 进入模拟测试</button>
            ${hasFe ? `<button type="button" class="btn btn-warn btn-sm" data-lobby-fe="${escHtml(g.game_code)}" title="带当前 access_token 跳转前端游戏域名 ${escHtml(state.envDomains.fe_game)}">↗ 跳前端 H5</button>` : ''}
          </div>
        </div>
      </div>`;
    }).join('');
  }

  function renderEnvPresets() {
    const host = $('env-preset-pills');
    if (!host) return;
    const allPresets = [
      ...state.envPresets,
      { id: 'custom', name: '⚙️ 自定义环境', mode: 'real' },
    ];
    host.innerHTML = allPresets.map((p) =>
      `<button type="button" class="env-pill${p.id === state.activeEnvId ? ' active' : ''}" data-env-id="${escHtml(p.id)}">${escHtml(p.name)}</button>`
    ).join('');
  }

  function syncDomainInputs() {
    const map = {
      'inp-env-api-svc': state.envDomains.api_svc,
      'inp-env-api-admin': state.envDomains.api_admin,
      'inp-env-admin-web': state.envDomains.admin_web,
      'inp-env-lobby-web': state.envDomains.lobby_web,
      'inp-env-fe-game': state.envDomains.fe_game,
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = $(id);
      if (el) el.value = val || '';
    });
    if ($('inp-api-base') && state.envDomains.api_svc) {
      $('inp-api-base').value = state.envDomains.api_svc;
    }
    const isReal = state.mode === 'real';
    $('btn-probe-domains')?.classList.toggle('hidden', !isReal);
    $('env-domains-panel')?.classList.toggle('hidden', !state.domainsPanelOpen);
  }

  function selectEnvPreset(envId, autoRefresh = true) {
    state.activeEnvId = envId;
    localStorage.setItem('dplay-mock-env-id', envId);

    if (envId === 'custom') {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('dplay-mock-custom-env') || 'null'); } catch { /* ignore */ }
      state.mode = 'real';
      $('sel-mode').value = 'real';
      if (saved) Object.assign(state.envDomains, saved);
      state.apiBase = state.envDomains.api_svc || state.apiBase;
      state.domainsPanelOpen = true;
    } else {
      const preset = state.envPresets.find((p) => p.id === envId);
      if (!preset) return;
      state.mode = preset.mode === 'real' ? 'real' : 'offline';
      $('sel-mode').value = state.mode;
      if (preset.mode === 'real') {
        state.envDomains = {
          api_svc: preset.api_svc || 'http://127.0.0.1:8090',
          api_admin: preset.api_admin || '',
          admin_web: preset.admin_web || '',
          lobby_web: preset.lobby_web || '',
          fe_game: preset.fe_game || '',
          fe_game_path: preset.fe_game_path || '/game001/index.html',
        };
        state.apiBase = state.envDomains.api_svc;
        if (preset.insecure !== undefined) {
          state.insecure = Boolean(preset.insecure);
          $('chk-insecure').checked = state.insecure;
        }
        if (preset.default_auth && !state.accessToken) {
          state.authType = preset.default_auth;
          $('sel-auth-type').value = state.authType;
        }
        state.domainsPanelOpen = true;
      } else {
        state.authType = 'dev';
        $('sel-auth-type').value = 'dev';
        state.domainsPanelOpen = false;
      }
    }
    renderEnvPresets();
    syncConfigVisibility();
    syncDomainInputs();
    if (autoRefresh) {
      refreshLobbyAndAccount().then(() => {
        if (state.activeStage === 'game') enterGame($('sel-game').value);
      });
    }
  }

  async function probeSingleDomain(key) {
    const badge = $(`probe-${key}`);
    const base = (state.envDomains[key] || '').trim().replace(/\/+$/, '');
    if (!base) {
      if (badge) { badge.className = 'probe-badge'; badge.textContent = '未配置'; }
      return;
    }
    let target = base;
    if (key === 'api_svc') target = `${base}/api/lobby/games`;
    else if (key === 'api_admin') target = `${base}/healthz`;
    if (badge) { badge.className = 'probe-badge probe-wait'; badge.textContent = '探测中…'; }
    try {
      const resp = await fetch(`/probe?target=${encodeURIComponent(target)}&insecure=${state.insecure ? '1' : '0'}`);
      const json = await resp.json();
      const d = json?.data || {};
      if (d.reachable) {
        const ok = d.status >= 200 && d.status < 400;
        if (badge) {
          badge.className = `probe-badge ${ok ? 'probe-ok' : 'probe-warn'}`;
          badge.textContent = `${ok ? '✅' : '⚠️'} HTTP ${d.status} · ${d.duration_ms}ms`;
          badge.title = `${d.url}\n${d.preview || ''}`;
        }
      } else {
        if (badge) {
          badge.className = 'probe-badge probe-err';
          badge.textContent = `❌ 不通 · ${d.duration_ms || 0}ms`;
          badge.title = d.error || '无法连接';
        }
      }
    } catch (e) {
      if (badge) {
        badge.className = 'probe-badge probe-err';
        badge.textContent = '❌ 探测异常';
        badge.title = String(e);
      }
    }
  }

  async function probeAllDomains() {
    const keys = ['api_svc', 'api_admin', 'admin_web', 'lobby_web', 'fe_game'];
    showToast('🩺 正在并行探测 5 个联调域名连通性...');
    await Promise.all(keys.map((k) => probeSingleDomain(k)));
    showToast('✅ 5 域名连通性探测完成');
  }

  async function enterGame(gameCode) {
    stopPlayback();
    state.currentGame = gameCode || $('sel-game').value;
    $('sel-game').value = state.currentGame;

    const [aRes, eRes] = await Promise.all([
      apiCall('GET', '/api/member/account', { label: '进游戏并行查余额' }),
      apiCall('GET', `/api/game/${state.currentGame}/enter`, { label: `进入游戏 ${state.currentGame}` }),
    ]);

    if (aRes.status === 200 && aRes.resBody?.code === 'ok') {
      state.account = aRes.resBody.data;
      renderAccount();
    } else {
      renderAccountError(aRes);
    }

    if (eRes.status !== 200 || eRes.resBody?.code !== 'ok') {
      renderPlainError('进入游戏失败', eRes);
      return false;
    }

    const d = eRes.resBody.data;
    state.enterData = d;
    if (d.rules?.paytable) {
      state.paytablesByGame[d.game_code] = d.rules.paytable;
      if (d.game_name) state.paytablesByGame[d.game_name] = d.rules.paytable;
    }
    state.freeSpin = d.free_spin && d.free_spin.active ? d.free_spin : null;
    state.lastSpinData = null;
    hideCellPreview();
    renderScenarioBar();
    renderSkuSelect(d.sku || []);
    renderSkuStudio();
    renderFreeSpinBanner();
    renderWinTierBanner(null, 0);
    renderEnterParamsPane();
    setParamsTab('enter');

    const initBoard = state.freeSpin?.last_board || d.initial_board;
    state.frames = [{
      label: state.freeSpin ? '断线重连恢复盘面' : '初始停轴盘面',
      top: initBoard.top_board || null,
      previewBoard: readPreviewBoard(initBoard.preview_board),
      mid: initBoard.mid_board || [],
      winCells: new Set(),
      winTopCells: new Set(),
      placedCells: new Set(),
      placedTopCols: new Set(),
      transformedMap: new Map(),
      wildAssignMap: new Map(),
      cascade: null,
      isFinal: false,
      isCapped: false,
    }];
    state.frameIndex = 0;
    $('board-title').textContent = `${d.game_name.toUpperCase()} (${d.game_code})`;
    $('board-subtitle').textContent = `配置版本 ${d.config_version} · 规则版本 ${d.rules_version} · 最高 ${d.rules?.max_ways || '--'} 路`;
    $('kpi-bet').textContent = getSelectedSkuObj()?.total || '--';
    $('kpi-win').textContent = '0.00';
    $('kpi-cascades').textContent = '0';
    renderCurrentFrame();

    if (state.freeSpin) {
      $('contract-badge').className = 'pill pill-gold';
      $('contract-badge').textContent = '已恢复在途免费局';
      $('plain-explain-body').innerHTML = `
        <div class="explain-box warn">
          <strong>🔄 检测到未完成的免费旋转（断线重连恢复）！</strong><br/>
          系统已自动锁定档位为 <code>${escHtml(state.freeSpin.sku)}</code>，当前剩余 <strong>${state.freeSpin.remaining_spins}/${state.freeSpin.total_spins}</strong> 次免费转，已累计待派奖金 <strong>${escHtml(state.freeSpin.total_win)}</strong>。直接点击「旋转 Spin」即可免费继续！
        </div>`;
    } else {
      $('contract-badge').className = 'pill pill-green';
      $('contract-badge').textContent = '进游戏成功';
      const layoutNote = isGemfallGame(d.game_code)
        ? (d.initial_board?.preview_board ? '，上方预备行只用于补位，落入主盘后才参与判奖' : '（仅主盘计奖）')
        : (d.layout?.top_board ? ' + 顶部 4 格横轴' : '（纯实体轴带，无顶轴）');
      $('plain-explain-body').innerHTML = `
        <div class="explain-box">
          <strong>✅ 已进入 ${escHtml(d.game_code)}</strong><br/>
          盘面为 <strong>${d.layout?.rows} 行 × ${d.layout?.cols} 列</strong>${layoutNote}。共加载 <strong>${(d.sku || []).length}</strong> 个下注档位。点上方绿色按钮<strong>「▶ 旋转 Spin」</strong>即可开奖！
        </div>`;
    }
    return true;
  }

  function getSelectedSkuObj() {
    const code = $('sel-sku').value;
    return (state.enterData?.sku || []).find((s) => s.sku === code) || null;
  }

  async function doSpin({ customOrderId = '', customSku = '', customBody = null, label = '' } = {}) {
    if (!state.enterData) {
      const ok = await enterGame($('sel-game').value);
      if (!ok) return null;
    }
    stopPlayback();

    const isFree = !!(state.freeSpin && state.freeSpin.active);
    const skuCode = customSku || (isFree ? 'free' : $('sel-sku').value);
    const manualOid = ($('inp-custom-oid')?.value || '').trim();
    const orderId = customOrderId || manualOid || genOrderId(isFree ? 'fs' : 'sp');
    const body = customBody || { order_id: orderId, sku: skuCode };
    state.lastSpinRequestBody = { ...body };

    const prevBalance = state.account ? state.account.balance : null;
    const betDisplay = isFree ? '0.00 (免费)' : (getSelectedSkuObj()?.total || '--');

    const res = await apiCall('POST', `/api/game/${state.currentGame}/spin`, {
      body,
      label: label || (isFree ? `免费转 /spin (${orderId})` : `旋转下注 /spin (${orderId})`),
    });

    if (res.status !== 200 || res.resBody?.code !== 'ok') {
      renderPlainError('Spin 请求返回错误', res);
      // 遇 401/402/403/400 自动停止自动转
      stopAutoSpin();
      return res;
    }

    const d = res.resBody.data;
    if (!customBody) {
      state.lastClientOrderId = orderId;
      state.lastRequestSku = skuCode;
    }
    state.lastServerOrderId = d.order_id;
    state.lastSpinData = d;
    state.lastPrevBalance = prevBalance;
    if (state.account) {
      state.account.balance = d.balance;
    }
    state.freeSpin = d.free_spin && d.free_spin.active ? d.free_spin : null;

    const activeSkuObj = (state.enterData?.sku || []).find((s) => s.sku === d.sku) || getSelectedSkuObj();
    const spinBetMinor = activeSkuObj ? parseMinor(activeSkuObj.total) : 0n;

    hideCellPreview();
    renderAccount();
    renderFreeSpinBanner();
    renderSkuStudio();
    renderWinTierBanner(d, spinBetMinor);
    renderSpinParamsPane();
    setParamsTab('spin');
    $('val-last-order').textContent = d.order_id;
    $('kpi-bet').textContent = betDisplay;
    $('kpi-win').textContent = d.win;
    $('kpi-cascades').textContent = String((d.spin?.cascades || []).length);

    // 推演每一步分解动画帧（初盘落轴 -> 每轮 ①命中 -> ②消除留洞/镀金转W -> ③重力下落 -> ④顶补掉落 -> 终盘）
    state.frames = buildReplayFrames(d, { reelEnter: true });
    state.frameIndex = 0;
    renderCurrentFrame();
    renderPlainSpinExplain(d, betDisplay, prevBalance, res.assertions);
    if (state.frames.length > 1) {
      startPlayback(true);
    }
    loadHistory(true);
    return res;
  }

  // 预备行不占计奖坐标，不参与中奖、消除及夺宝计数。旧快照缺失时不推测符号。
  function readPreviewBoard(row) {
    return Array.isArray(row) && row.length === 5 && row.every((id) => typeof id === 'string' && id.length)
      ? [...row] : null;
  }

  function deepestPlacements(placed) {
    const deepestByColumn = new Map();
    for (const item of placed || []) {
      const { row, col } = item.cell;
      if (row > (deepestByColumn.get(col)?.cell.row ?? -1)) deepestByColumn.set(col, item);
    }
    return deepestByColumn;
  }

  function goldTargetLabel(target = state.enterData?.rules?.gold_transform_to) {
    return target === 'S' ? '夺宝 S' : '百搭 W';
  }

  function buildReplayFrames(spinReply, { reelEnter = false } = {}) {
    const spin = spinReply.spin || {};
    let curTop = spin.initial?.top_board ? [...spin.initial.top_board] : null;
    let curMid = (spin.initial?.mid_board || []).map((row) => [...row]);
    const cascades = spin.cascades || [];
    const totalRounds = cascades.length;
    // 每转从本次 initial 开始，不能接着上一转或 /enter 的预备行播放。
    let previewBoard = readPreviewBoard(spin.initial?.preview_board);
    if (!totalRounds && !previewBoard) previewBoard = readPreviewBoard(spin.final?.preview_board);
    const frames = [{
      phase: 'initial',
      previewBoard,
      roundNo: 0,
      totalRounds,
      reelEnter,
      label: totalRounds === 0 ? '初盘停轴（未中奖）' : '🎰 初盘落轴 (initial)',
      stepHint: totalRounds === 0
        ? '本转最左 3 列未连出相同符号，无消除动作。'
        : `初盘落定，共触发 ${totalRounds} 轮连续消除，即将开始一步步分解演示…`,
      top: curTop ? [...curTop] : null,
      mid: curMid.map((r) => [...r]),
      winCells: new Set(),
      winTopCells: new Set(),
      vanishGhosts: new Map(),
      topVanishGhosts: new Map(),
      moveDistMap: new Map(),
      topMoveDistMap: new Map(),
      placedCells: new Set(),
      placedTopCols: new Set(),
      transformedMap: new Map(),
      flippedCells: new Set(),
      wildAssignMap: new Map(),
      scatterReadyCells: new Set(),
      cascade: null,
      isFinal: totalRounds === 0,
      isCapped: false,
    }];

    for (let i = 0; i < cascades.length; i++) {
      const c = cascades[i];
      const roundNo = i + 1;
      const mult = c.multiplier || 1;
      const isLast = i === cascades.length - 1;
      const isCappedRound = !!(spinReply.capped && isLast);
      const winCells = new Set();
      const winTopCells = new Set();
      for (const w of (c.wins || [])) {
        for (const cell of (w.cells || [])) winCells.add(`${cell.row},${cell.col}`);
        for (const tc of (w.top_cells || [])) winTopCells.add(tc);
      }
      const transformedMap = new Map();
      const targetLabel = goldTargetLabel(c.transforms?.[0]?.to);
      for (const tf of (c.transforms || [])) {
        if (tf?.cell) transformedMap.set(`${tf.cell.row},${tf.cell.col}`, tf);
      }
      const wildAssignMap = new Map();
      for (const wa of (c.wild_assignments || [])) {
        if (wa?.cell) wildAssignMap.set(`${wa.cell.row},${wa.cell.col}`, wa.as);
      }

      // 第 ① 拍：命中高亮（标出中奖格、WILD 绑定与待转换的镀金格）
      frames.push({
        phase: 'hit',
        previewBoard,
        roundNo,
        totalRounds,
        reelEnter: false,
        label: isCappedRound
          ? `第 ${roundNo} 轮 · 封顶停盘保留`
          : `第 ${roundNo} 轮 · ① 命中高亮（×${mult} · +${c.win}）`,
        stepHint: isCappedRound
          ? `🔥 本转累计赢额触及封顶上限，锁定当前盘面不再继续消除。`
          : `🎯 第 ${roundNo} 轮第 ① 步【命中高亮】：共命中 ${winCells.size + winTopCells.size} 格（倍率 ×${mult}，本轮赢 +${c.win}）${transformedMap.size ? `，其中 ${transformedMap.size} 颗镀金宝石待翻转为${targetLabel}` : ''}${wildAssignMap.size ? `，${wildAssignMap.size} 颗百搭 W 排他绑定` : ''}。`,
        top: curTop ? [...curTop] : null,
        mid: curMid.map((r) => [...r]),
        winCells,
        winTopCells,
        vanishGhosts: new Map(),
        topVanishGhosts: new Map(),
        moveDistMap: new Map(),
        topMoveDistMap: new Map(),
        placedCells: new Set(),
        placedTopCols: new Set(),
        transformedMap,
        flippedCells: new Set(),
        wildAssignMap,
        scatterReadyCells: new Set(),
        cascade: c,
        isFinal: isCappedRound,
        isCapped: isCappedRound,
      });

      if (isCappedRound) break;

      // 第 ② 拍：普通/百搭中奖格碎裂留出空洞（removed），镀金中奖格原地 3D 按 transforms 指定的目标翻转
      const vanishedMid = curMid.map((r) => [...r]);
      const vanishGhosts = new Map();
      for (const rm of (c.removed || [])) {
        const key = `${rm.row},${rm.col}`;
        if (vanishedMid[rm.row]?.[rm.col]) {
          vanishGhosts.set(key, vanishedMid[rm.row][rm.col]);
          vanishedMid[rm.row][rm.col] = '';
        }
      }
      const flippedCells = new Set();
      for (const tf of (c.transforms || [])) {
        if (tf?.cell && vanishedMid[tf.cell.row]) {
          vanishedMid[tf.cell.row][tf.cell.col] = tf.to;
          flippedCells.add(`${tf.cell.row},${tf.cell.col}`);
        }
      }

      const vanishedTop = curTop ? [...curTop] : null;
      const topVanishGhosts = new Map();
      if (vanishedTop) {
        for (const col of (c.top_removed || [])) {
          if (vanishedTop[col] && vanishedTop[col] !== '#') {
            topVanishGhosts.set(col, vanishedTop[col]);
            vanishedTop[col] = '';
          }
        }
      }

      const removedTotal = vanishGhosts.size + topVanishGhosts.size;
      frames.push({
        phase: 'vanish',
        previewBoard,
        roundNo,
        totalRounds,
        reelEnter: false,
        label: flippedCells.size > 0
          ? `第 ${roundNo} 轮 · ② 消除留洞 & 镀金转${targetLabel} (${flippedCells.size}格)`
          : `第 ${roundNo} 轮 · ② 消除留洞 (${removedTotal}格)`,
        stepHint: flippedCells.size > 0
          ? `💥 第 ${roundNo} 轮第 ② 步【消除 & 镀金转${targetLabel}】：普通/百搭中奖格碎裂留出 ${removedTotal} 个空洞；${flippedCells.size} 颗中奖镀金宝石不消除，原地 3D 翻转为${targetLabel}！`
          : `💥 第 ${roundNo} 轮第 ② 步【消除留洞】：${removedTotal} 个中奖格闪光碎裂消散，盘面留出待填补空洞。`,
        top: vanishedTop ? [...vanishedTop] : null,
        mid: vanishedMid.map((r) => [...r]),
        winCells: new Set(),
        winTopCells: new Set(),
        vanishGhosts,
        topVanishGhosts,
        moveDistMap: new Map(),
        topMoveDistMap: new Map(),
        placedCells: new Set(),
        placedTopCols: new Set(),
        transformedMap: new Map(),
        flippedCells,
        wildAssignMap: new Map(),
        scatterReadyCells: new Set(),
        cascade: c,
        isFinal: false,
        isCapped: false,
      });

      // 第 ③ 拍按转换后的盘面移位。只有下方留洞的转换格才参与下落。
      const movedMid = vanishedMid.map((r) => [...r]);
      const moveDistMap = new Map();
      let movedFlips = 0;
      for (const mv of (c.moves || [])) {
        if (flippedCells.has(`${mv.from.row},${mv.from.col}`)) movedFlips++;
        if (movedMid[mv.from.row]) movedMid[mv.from.row][mv.from.col] = '';
      }
      for (const mv of (c.moves || [])) {
        if (movedMid[mv.to.row] && vanishedMid[mv.from.row]) {
          movedMid[mv.to.row][mv.to.col] = vanishedMid[mv.from.row][mv.from.col];
          moveDistMap.set(`${mv.to.row},${mv.to.col}`, {
            fromRow: mv.from.row,
            toRow: mv.to.row,
            deltaRows: Math.max(1, mv.to.row - mv.from.row),
          });
        }
      }

      const movedTop = vanishedTop ? [...vanishedTop] : null;
      const topMoveDistMap = new Map();
      if (movedTop && vanishedTop) {
        for (const mv of (c.top_moves || [])) {
          movedTop[mv.from] = '';
        }
        for (const mv of (c.top_moves || [])) {
          movedTop[mv.to] = vanishedTop[mv.from];
          topMoveDistMap.set(mv.to, {
            fromCol: mv.from,
            toCol: mv.to,
            deltaCols: Math.max(1, mv.from - mv.to),
          });
        }
      }

      const movedTotal = moveDistMap.size + topMoveDistMap.size;
      frames.push({
        phase: 'move',
        previewBoard,
        roundNo,
        totalRounds,
        reelEnter: false,
        label: movedTotal > 0
          ? `第 ${roundNo} 轮 · ③ 旧格移位 (${movedTotal}格)${movedFlips ? ` · 含 ${movedFlips} 颗新转出的${targetLabel}` : ''}`
          : `第 ${roundNo} 轮 · ③ 旧格移位 (空洞已在顶部，0格需下落)`,
        stepHint: movedTotal > 0
          ? `⬇️ 第 ${roundNo} 轮第 ③ 步【旧格移位】共移动 ${movedTotal} 颗存留符号。${movedFlips ? `其中 ${movedFlips} 颗是刚转出的${targetLabel}，随本列下落。` : ''}`
          : `⬇️ 第 ${roundNo} 轮第 ③ 步【旧格移位检查】：本轮消除的格子本身就在最顶行，下方旧格无需移动，空位已在列顶待补。`,
        top: movedTop ? [...movedTop] : null,
        mid: movedMid.map((r) => [...r]),
        winCells: new Set(),
        winTopCells: new Set(),
        vanishGhosts: new Map(),
        topVanishGhosts: new Map(),
        moveDistMap,
        topMoveDistMap,
        placedCells: new Set(),
        placedTopCols: new Set(),
        transformedMap: new Map(),
        flippedCells: new Set(),
        wildAssignMap: new Map(),
        scatterReadyCells: new Set(),
        cascade: c,
        isFinal: false,
        isCapped: false,
      });

      // 第 ④ 拍：新符号从顶部（及顶轴右侧）滑入补满空洞
      const nextMid = movedMid.map((r) => [...r]);
      const placedCells = new Set();
      for (const pl of (c.placed || [])) {
        if (nextMid[pl.cell.row]) {
          nextMid[pl.cell.row][pl.cell.col] = pl.symbol;
          placedCells.add(`${pl.cell.row},${pl.cell.col}`);
        }
      }
      const nextTop = movedTop ? [...movedTop] : null;
      const placedTopCols = new Set();
      if (nextTop) {
        for (const pl of (c.top_placed || [])) {
          nextTop[pl.col] = pl.symbol;
          placedTopCols.add(pl.col);
        }
      }

      const placedTotal = placedCells.size + placedTopCols.size;
      const deepestByColumn = deepestPlacements(c.placed);
      const previewDrops = new Map();
      for (const [col, item] of deepestByColumn) {
        if (previewBoard && previewBoard[col] === item.symbol) previewDrops.set(col, item.cell.row);
      }
      previewBoard = readPreviewBoard(c.preview_after ?? c.after?.preview_board)
        || (isLast ? readPreviewBoard(spin.final?.preview_board) : null);
      frames.push({
        phase: 'place',
        previewBoard,
        previewDrops,
        deepestByColumn,
        roundNo,
        totalRounds,
        reelEnter: false,
        label: `第 ${roundNo} 轮 · ④ 新格滑入补位 (${placedTotal}格)`,
        stepHint: previewDrops.size
          ? `第 ${roundNo} 轮 · 预备行先落入同列最深空位（${[...previewDrops].map(([col, row]) => `第 ${col + 1} 列 → 第 ${row + 1} 行`).join('，')}），共补入 ${placedTotal} 格。未补位的列保持原样。`
          : isLast
          ? `✨ 第 ${roundNo} 轮第 ④ 步【新格补位】：列顶坠入 ${placedTotal} 颗新符号补满空位，即将校验终盘是否还有新连线…`
          : `✨ 第 ${roundNo} 轮第 ④ 步【新格补位】：列顶坠入 ${placedTotal} 颗新符号补满空位 —— 新盘面继续连上第 ${roundNo + 1} 轮！`,
        top: nextTop ? [...nextTop] : null,
        mid: nextMid.map((r) => [...r]),
        winCells: new Set(),
        winTopCells: new Set(),
        vanishGhosts: new Map(),
        topVanishGhosts: new Map(),
        moveDistMap: new Map(),
        topMoveDistMap: new Map(),
        placedCells,
        placedTopCols,
        transformedMap: new Map(),
        flippedCells: new Set(),
        wildAssignMap: new Map(),
        scatterReadyCells: new Set(),
        cascade: c,
        isFinal: false,
        isCapped: false,
      });

      curMid = nextMid;
      curTop = nextTop;

      if (isLast) {
        const finalMid = (spin.final?.mid_board || curMid).map((r) => [...r]);
        const finalTop = spin.final?.top_board ? [...spin.final.top_board] : (curTop ? [...curTop] : null);
        const scatterReadyCells = new Set();
        if (Number(spinReply.free_spins_awarded || 0) > 0) {
          for (let r = 0; r < finalMid.length; r++) {
            for (let col = 0; col < finalMid[r].length; col++) {
              if (finalMid[r][col] === 'S' || finalMid[r][col] === 'demo_Scatter') {
                scatterReadyCells.add(`${r},${col}`);
              }
            }
          }
        }
        frames.push({
          phase: 'final',
          previewBoard: readPreviewBoard(spin.final?.preview_board) || previewBoard,
          roundNo: totalRounds,
          totalRounds,
          reelEnter: false,
          label: spinReply.free_spins_awarded
            ? `🏁 终盘结算 (集齐 ${spinReply.scatters} 颗夺宝 · 送 +${spinReply.free_spins_awarded} 次免费!)`
            : '🏁 终盘结算 (final · 无新中奖)',
          stepHint: spinReply.free_spins_awarded
            ? `🎉 终盘落定：全盘集齐 ${spinReply.scatters} 颗 🌟夺宝 S，奖励 +${spinReply.free_spins_awarded} 次免费旋转！`
            : `🏁 终盘落定：共完成 ${totalRounds} 轮消除，新盘面无新连线，本转结算完毕（可点上方任一步骤胶囊定格回看）。`,
          top: finalTop,
          mid: finalMid,
          winCells: new Set(),
          winTopCells: new Set(),
          vanishGhosts: new Map(),
          topVanishGhosts: new Map(),
          moveDistMap: new Map(),
          topMoveDistMap: new Map(),
          placedCells: new Set(),
          placedTopCols: new Set(),
          transformedMap: new Map(),
          flippedCells: new Set(),
          wildAssignMap: new Map(),
          scatterReadyCells,
          cascade: null,
          isFinal: true,
          isCapped: false,
        });
      }
    }
    return frames;
  }

  // ------------------------------------------------------------------
  // 渲染函数
  // ------------------------------------------------------------------
  function renderGameSelect() {
    const sel = $('sel-game');
    const prev = state.currentGame || sel.value;
    if (!state.games.length) return;
    sel.innerHTML = state.games.map((g) => {
      const hint = g.game_code.includes('voyage')
        ? '远航连消 · 4×6+顶部4格横轴'
        : (g.game_code.includes('cruise')
          ? '邮轮实体轴带 · 4×6+免费局'
          : (g.game_code.includes('gemfall') ? '宝石狂潮 · 4×5+镀金转百搭+可追加免费' : g.game_type));
      return `<option value="${escHtml(g.game_code)}">${escHtml(g.game_name)} (${escHtml(g.game_code)} · ${hint})</option>`;
    }).join('');
    if (state.games.some((g) => g.game_code === prev)) sel.value = prev;
    state.currentGame = sel.value;
  }

  function renderScenarioBar() {
    const bar = $('scenario-bar');
    if (!bar) return;
    const gemfall = isGemfallGame();
    const scenarios = gemfall
      ? [
        { key: 'random', label: '🎲 随机自然出盘' },
        { key: 'big_cascade', label: '💥 4连消升满×5/×10 (含镀金转W)' },
        ...[1, 2, 3, 4].map((n) => ({ key: `gold_to_wild_${n}`, label: `✨ ${n} 颗金边转 ${n} 个 W` })),
        { key: 'free_spin', label: '🎁 终盘 3 颗 S 送 10 次免费转' },
        { key: 'wild_choice', label: '🌈 同轮WILD统一替代择高' },
        { key: 'retrigger', label: '🔄 免费内Retrigger追加(+10次)' },
        { key: 'no_win', label: '🌫 必不中奖' },
        { key: 'reset', label: '♻️ 重置离线数据', danger: true },
      ]
      : [
        { key: 'random', label: '🎲 随机自然出盘' },
        { key: 'big_cascade', label: '💥 必中多轮连消' },
        { key: 'free_spin', label: '🎁 必触发免费局 (cruise)' },
        { key: 'capped', label: '🔥 触发 2,500× 封顶停盘 (cruise)' },
        { key: 'no_win', label: '🌫 必不中奖' },
        { key: 'reset', label: '♻️ 重置离线数据', danger: true },
      ];
    bar.innerHTML = `<span class="scenario-title">🎬 离线演示剧本（点一下预设下一转结果，方便给非程序员演示规则）：</span>` +
      scenarios.map((s) => `<button type="button" class="chip${s.danger ? ' chip-danger' : ''}${!s.danger && state.activeScenario === s.key ? ' active' : ''}" data-scenario="${s.key}">${escHtml(s.label)}</button>`).join('');
  }

  function renderSkuSelect(skus) {
    const sel = $('sel-sku');
    sel.innerHTML = skus.map((s) => {
      const spec = s.spec || {};
      const tag = s.default ? ' [默认]' : '';
      return `<option value="${escHtml(s.sku)}" ${s.default ? 'selected' : ''}>${escHtml(s.total)}（档位 ${escHtml(spec.bet_size)} × ${spec.bet_level}倍 × 基数${spec.base} · ${escHtml(s.sku)}）${tag}</option>`;
    }).join('');
    if (state.freeSpin?.active) {
      sel.value = state.freeSpin.sku;
      sel.disabled = true;
    } else {
      sel.disabled = false;
    }
    renderSkuStudio();
  }

  // ------------------------------------------------------------------
  // 💰 可视化 SKU 下注筹码台（100% 读取 /enter 下发的 sku[] 动态生成）
  // ------------------------------------------------------------------
  function getEnabledSkusSorted() {
    const skus = (state.enterData?.sku || []).filter((s) => s.enabled !== false);
    return skus.slice().sort((a, b) => compareAmounts(a.total, b.total));
  }

  function selectSkuCode(skuCode) {
    if (!skuCode || state.freeSpin?.active) return;
    const sel = $('sel-sku');
    if (sel) sel.value = skuCode;
    const obj = getSelectedSkuObj();
    if ($('kpi-bet')) $('kpi-bet').textContent = obj?.total || '--';
    renderSkuStudio();
  }

  function renderSkuStudio() {
    const skus = state.enterData?.sku || [];
    const cur = getSelectedSkuObj() || skus[0] || null;
    const locked = Boolean(state.freeSpin?.active);
    const curCurrency = state.account?.currency || '';

    const totalEl = $('sku-current-total');
    const specEl = $('sku-current-spec');
    if (totalEl && specEl) {
      if (!cur) {
        totalEl.textContent = '--';
        specEl.textContent = '请先进入游戏加载 /enter 下注规格';
      } else if (locked) {
        totalEl.textContent = `0.00 ${curCurrency} (免费)`;
        specEl.textContent = `🔒 免费局锁定原档 ${state.freeSpin.sku}（总注 ${cur.total} · 请求自动传 sku="free"）`;
      } else {
        const sp = cur.spec || {};
        totalEl.textContent = `${cur.total} ${curCurrency}`;
        specEl.textContent = `大小 ${sp.bet_size} × 倍数 ${sp.bet_level} × 基础 ${sp.base} · ${cur.sku}${cur.default ? ' ★默认' : ''}`;
      }
    }

    const enabledSorted = getEnabledSkusSorted();
    const curIdx = cur ? enabledSorted.findIndex((s) => s.sku === cur.sku) : -1;
    if ($('btn-sku-min')) $('btn-sku-min').disabled = locked || enabledSorted.length === 0 || curIdx <= 0;
    if ($('btn-sku-prev')) $('btn-sku-prev').disabled = locked || curIdx <= 0;
    if ($('btn-sku-next')) $('btn-sku-next').disabled = locked || curIdx < 0 || curIdx >= enabledSorted.length - 1;
    if ($('btn-sku-max')) $('btn-sku-max').disabled = locked || enabledSorted.length === 0 || curIdx >= enabledSorted.length - 1;
    if ($('btn-sku-default')) $('btn-sku-default').disabled = locked || enabledSorted.length === 0;

    const toggleBtn = $('btn-toggle-sku-drawer');
    if (toggleBtn) {
      toggleBtn.textContent = state.skuDrawerOpen
        ? `🔼 收起 SKU 矩阵（共 ${skus.length} 档）`
        : `🎛 展开全部 SKU 矩阵（共 ${skus.length} 档）`;
    }
    const panel = $('sku-matrix-panel');
    if (panel) panel.classList.toggle('hidden', !state.skuDrawerOpen);

    const body = $('sku-matrix-body');
    if (!body || !state.skuDrawerOpen) return;
    if (!skus.length) {
      body.innerHTML = '<div class="empty-cell">当前未加载 /enter 的 sku[] 规格列表</div>';
      return;
    }

    const activeMode = cur?.mode || skus[0].mode || 'normal';
    const modes = Array.from(new Set(skus.map((s) => s.mode || 'normal')));
    const modeSkus = skus.filter((s) => (s.mode || 'normal') === activeMode);
    const sizes = Array.from(new Set(modeSkus.map((s) => String(s.spec?.bet_size ?? '')))).filter(Boolean)
      .sort(compareAmounts);
    const levels = Array.from(new Set(modeSkus.map((s) => Number(s.spec?.bet_level ?? 0)))).filter((n) => n > 0)
      .sort((a, b) => a - b);
    const baseVal = cur?.spec?.base ?? modeSkus[0]?.spec?.base ?? 1;
    const curSize = String(cur?.spec?.bet_size ?? '');
    const curLevel = Number(cur?.spec?.bet_level ?? 0);

    body.innerHTML = `
      ${locked ? '<div class="explain-box warn" style="margin-bottom:10px;">🔒 当前处于免费旋转进行中：档位已锁定为触发时的规格，禁止换档（/spin 请求统一传 <code>sku: "free"</code>）。</div>' : ''}
      <div class="sku-dim-row">
        <span class="sku-dim-label">玩法模式 (mode)</span>
        ${modes.map((m) => `<button type="button" class="sku-chip${m === activeMode ? ' active' : ''}" data-sku-mode="${escHtml(m)}" ${locked ? 'disabled' : ''}>${escHtml(m)}${m === 'normal' ? ' · 普通转' : (m === 'buyFeature' ? ' · 买免费' : '')}</button>`).join('')}
        <span class="pill" style="margin-left:auto;">基础注数 base = ${escHtml(baseVal)}</span>
      </div>
      <div class="sku-dim-row">
        <span class="sku-dim-label">投注大小 (bet_size)</span>
        ${sizes.map((sz) => `<button type="button" class="sku-chip${sz === curSize ? ' active' : ''}" data-sku-size="${escHtml(sz)}" ${locked ? 'disabled' : ''}>${escHtml(sz)}</button>`).join('')}
      </div>
      <div class="sku-dim-row">
        <span class="sku-dim-label">投注倍数 (bet_level)</span>
        ${levels.map((lv) => `<button type="button" class="sku-chip${lv === curLevel ? ' active' : ''}" data-sku-level="${lv}" ${locked ? 'disabled' : ''}>${lv} 倍</button>`).join('')}
      </div>
      <div class="small muted" style="margin-top:4px;">
        👇 以下是 <code>/enter</code> 下发的全部 <strong>${modeSkus.length}</strong> 档 SKU（点击任意筹码卡片立即选中，已下架 <code>enabled:false</code> 会自动置灰禁用）：
      </div>
      <div class="sku-grid">
        ${modeSkus.map((s) => {
          const sp = s.spec || {};
          const isSel = cur && s.sku === cur.sku;
          const isOff = s.enabled === false;
          return `<button type="button" class="sku-card-btn${isSel ? ' active' : ''}" data-sku-pick="${escHtml(s.sku)}" ${locked || isOff ? 'disabled' : ''}>
            <div class="sku-card-head">
              <span class="sku-card-total">${escHtml(s.total)}</span>
              ${s.default ? '<span class="pill pill-gold" style="font-size:9.5px;padding:0 5px;">默认</span>' : ''}
              ${isOff ? '<span class="pill pill-red" style="font-size:9.5px;padding:0 5px;">已下架</span>' : ''}
            </div>
            <div class="sku-card-meta">${escHtml(sp.bet_size)} × ${escHtml(sp.bet_level)}倍 × ${escHtml(sp.base)}</div>
            <div class="sku-card-code">${escHtml(s.sku)}</div>
          </button>`;
        }).join('')}
      </div>`;
  }

  // ------------------------------------------------------------------
  // 🎛 /enter 与 /spin 全部接口参数可视化渲染（不漏掉任何一个字段）
  // ------------------------------------------------------------------
  function setParamsTab(tab) {
    state.activeParamsTab = tab === 'spin' ? 'spin' : 'enter';
    document.querySelectorAll('.params-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.ptab === state.activeParamsTab);
    });
    $('params-enter-pane')?.classList.toggle('hidden', state.activeParamsTab !== 'enter');
    $('params-spin-pane')?.classList.toggle('hidden', state.activeParamsTab !== 'spin');
  }

  function kvTile(label, field, value, cls = '') {
    return `<div class="ps-kv">
      <div class="ps-k"><span>${escHtml(label)}</span><code>${escHtml(field)}</code></div>
      <div class="ps-v ${cls}">${escHtml(value)}</div>
    </div>`;
  }

  function renderEnterParamsPane() {
    const pane = $('params-enter-pane');
    if (!pane) return;
    const d = state.enterData;
    if (!d) {
      pane.innerHTML = '<div class="empty-cell">进入游戏后，这里会自动展示 /enter 返回的全部配置、规则、符号墙与重连现场。</div>';
      return;
    }
    const layout = d.layout || {};
    const rules = d.rules || {};
    const symbols = d.symbols || [];
    const skus = d.sku || [];
    const enabledCount = skus.filter((s) => s.enabled !== false).length;
    const defaultSku = skus.find((s) => s.default)?.sku || skus[0]?.sku || '--';
    const ptKeys = new Set(Object.keys(rules.paytable || {}));
    const kindMap = { normal: '普通赔付', wild: '百搭替代', scatter: '夺宝触发', special: '特殊符号' };

    let fsHtml = '';
    if (d.free_spin) {
      const fs = d.free_spin;
      fsHtml = `<div class="ps-section" style="border-color:#f59e0b;">
        <div class="ps-section-title">
          <span>🎁 断线重连恢复现场（enter.data.free_spin）</span>
          <span class="pill pill-gold">active = ${String(fs.active)}</span>
        </div>
        <div class="ps-kv-grid">
          ${kvTile('所属父单号', 'order_id', fs.order_id || '--', 'highlight')}
          ${kvTile('锁定档位', 'sku', fs.sku || '--')}
          ${fs.initial_spins !== undefined ? kvTile('初始赠送次数', 'initial_spins', String(fs.initial_spins)) : ''}
          ${fs.extra_spins !== undefined ? kvTile('免费内累计追加', 'extra_spins', `+${fs.extra_spins}`, fs.extra_spins > 0 ? 'highlight' : '') : ''}
          ${kvTile('总免费次数', 'total_spins', String(fs.total_spins ?? '--'))}
          ${kvTile('已完成次数', 'completed_spins', String(fs.completed_spins ?? '--'))}
          ${kvTile('剩余次数', 'remaining_spins', String(fs.remaining_spins ?? '--'), 'highlight')}
          ${kvTile('主转暂存奖金', 'base_win', fs.base_win || '0.00', 'ok')}
          ${kvTile('免费累计奖金', 'free_win', fs.free_win || '0.00', 'ok')}
          ${kvTile('预计合并派奖', 'total_win', fs.total_win || '0.00', 'highlight')}
          ${kvTile('恢复停轴盘面', 'last_board', fs.last_board ? '已下发（见上方盘面）' : '无')}
          ${previewTile('重连预备行', 'last_board.preview_board', fs.last_board?.preview_board)}
        </div>
      </div>`;
    }

    pane.innerHTML = `
      <div class="ps-section">
        <div class="ps-section-title">
          <span>1. 游戏档案与版本标识（enter.data 基础字段）</span>
          <span class="pill pill-green">GET /api/game/${escHtml(d.game_code)}/enter</span>
        </div>
        <div class="ps-kv-grid">
          ${kvTile('游戏唯一编码', 'game_code', d.game_code || '--', 'highlight')}
          ${kvTile('游戏展示名', 'game_name', d.game_name || '--')}
          ${kvTile('玩法大类', 'game_type', d.game_type || '--')}
          ${kvTile('开奖配置版本', 'config_version', d.config_version || '--')}
          ${kvTile('规则与赔付版本', 'rules_version', d.rules_version || '--')}
        </div>
      </div>

      <div class="ps-section">
        <div class="ps-section-title">
          <span>2. 盘面几何布局与核心规则参数（layout & rules & sku 统计）</span>
          <button type="button" class="btn btn-ghost btn-sm" data-ps-open-pt>📊 查看动态赔付表</button>
        </div>
        <div class="ps-kv-grid">
          ${kvTile('主盘行数', 'layout.rows', String(layout.rows ?? '--'))}
          ${kvTile('主盘列数', 'layout.cols', String(layout.cols ?? '--'))}
          ${kvTile('顶部横轴', 'layout.top_board', layout.top_board ? `起始列 ${layout.top_board.first_col} · 长度 ${layout.top_board.length}` : '无顶轴（纯主盘）')}
          ${kvTile('判奖方式', 'rules.evaluator', rules.evaluator || '--')}
          ${kvTile('起奖连续列数', 'rules.min_match', `${rules.min_match ?? 3} 列起奖`)}
          ${kvTile('理论最大路数', 'rules.max_ways', `${rules.max_ways ?? '--'} 路`, 'highlight')}
          ${kvTile('主游戏倍数阶梯', 'rules.ladder', JSON.stringify(rules.ladder || [1]))}
          ${rules.free_ladder ? kvTile('免费局倍数阶梯', 'rules.free_ladder', JSON.stringify(rules.free_ladder), 'highlight') : ''}
          ${rules.wild_win_policy ? kvTile('百搭选奖策略', 'rules.wild_win_policy', `${rules.wild_win_policy}（排他择高）`) : ''}
          ${rules.gold_reels ? kvTile('镀金出没列', 'rules.gold_reels', `${JSON.stringify(rules.gold_reels)} → 转 ${goldTargetLabel(rules.gold_transform_to)}`) : ''}
          ${rules.free_spin_awards ? kvTile('夺宝赠次档位', 'rules.free_spin_awards', `${JSON.stringify(rules.free_spin_awards)} · Retrigger=${String(rules.allow_retrigger)}`) : ''}
          ${kvTile('单转封顶倍数', 'rules.max_win_multiplier', rules.max_win_multiplier ? `${rules.max_win_multiplier}× 总注` : '无封顶')}
          ${kvTile('赔付表缩放分母', 'rules.paytable_scale', rules.paytable_scale ? `${rules.paytable_scale}（万分位）` : '1（基础分 coins）')}
          ${kvTile('下注规格数量', 'sku.length', `共 ${skus.length} 档（开放 ${enabledCount} 档）`)}
          ${kvTile('默认推荐档位', 'sku[default]', defaultSku, 'ok')}
          ${kvTile('初始盘面', 'initial_board', d.initial_board?.top_board ? 'top_board(6) + mid_board(4×6)' : `mid_board(${layout.rows || 4}×${layout.cols || 6})`)}
          ${previewTile('初始预备行', 'initial_board.preview_board', d.initial_board?.preview_board)}
        </div>
      </div>

      <div class="ps-section">
        <div class="ps-section-title">
          <span>3. 全量符号元数据清单（enter.data.symbols[] · 共 ${symbols.length} 个）</span>
          <span class="muted small">镀金符号显式下发 base_id 与 gold:true，客户端无需做字符串切分</span>
        </div>
        <div class="ps-sym-wall">
          ${symbols.map((s) => {
            const hasPay = ptKeys.has(s.id) || (s.base_id && ptKeys.has(s.base_id));
            return `<div class="ps-sym-tile ${symClass(s.id, d.game_code)}" style="position:relative;">
              ${s.gold ? '<span class="gf-gold-tag">✨镀金</span>' : ''}
              <span class="ps-sym-icon">${escHtml(symIcon(s.id, d.game_code))}</span>
              <span class="ps-sym-name">${escHtml(symLabel(s.id, d.game_code))}</span>
              <span class="ps-sym-id">${escHtml(s.id)}${s.base_id ? ` → base:${escHtml(s.base_id)}` : ''}</span>
              <span class="ps-sym-kind">${escHtml(s.kind)} · ${escHtml(kindMap[s.kind] || s.kind)}${hasPay ? '' : '（无赔付表）'}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
      ${fsHtml}`;

    pane.querySelector('[data-ps-open-pt]')?.addEventListener('click', openPaytableModal);
  }

  function previewTile(label, field, data) {
    const row = readPreviewBoard(data);
    return row ? kvTile(label, field, row.join(' · ')) : '';
  }

  function renderSpinParamsPane() {
    const pane = $('params-spin-pane');
    if (!pane) return;
    const d = state.lastSpinData;
    if (!d) {
      pane.innerHTML = '<div class="empty-cell">点击「▶ 旋转 Spin」后，这里会自动展示本次 /spin 的全部请求参数、顶层返回字段与逐轮轨迹明细。</div>';
      return;
    }
    const req = state.lastSpinRequestBody || {};
    const cascades = d.spin?.cascades || [];

    const fmtCell = (c) => `(${c.row},${c.col})`;
    const fmtMove = (m) => `(${m.from.row},${m.from.col})→(${m.to.row},${m.to.col})`;
    const fmtPlaced = (p) => `(${p.cell.row},${p.cell.col})=${symLabel(p.symbol)}[${p.symbol}]`;

    let fsHtml = '';
    if (d.free_spin) {
      const fs = d.free_spin;
      fsHtml = `<div class="ps-section" style="border-color:#f59e0b;">
        <div class="ps-section-title">
          <span>3. 免费旋转进度全字段（spin.data.free_spin）</span>
          <span class="pill ${fs.active ? 'pill-gold' : 'pill-green'}">${fs.active ? '进行中 active=true' : '已结单派奖 active=false'}</span>
        </div>
        <div class="ps-kv-grid">
          ${kvTile('运行状态', 'active', String(fs.active), fs.active ? 'highlight' : 'ok')}
          ${kvTile('所属父单号', 'order_id', fs.order_id || '--')}
          ${kvTile('锁定档位', 'sku', fs.sku || '--')}
          ${fs.initial_spins !== undefined ? kvTile('初始赠送次数', 'initial_spins', String(fs.initial_spins)) : ''}
          ${fs.extra_spins !== undefined ? kvTile('累计追加次数', 'extra_spins', `+${fs.extra_spins}`, fs.extra_spins > 0 ? 'highlight' : '') : ''}
          ${kvTile('免费总次数', 'total_spins', String(fs.total_spins))}
          ${kvTile('已完成次数', 'completed_spins', String(fs.completed_spins))}
          ${kvTile('剩余次数', 'remaining_spins', String(fs.remaining_spins), 'highlight')}
          ${kvTile('主转奖金', 'base_win', fs.base_win, 'ok')}
          ${kvTile('免费累计', 'free_win', fs.free_win, 'ok')}
          ${kvTile('合并总奖金', 'total_win', fs.total_win, 'highlight')}
        </div>
      </div>`;
    }

    pane.innerHTML = `
      <div class="ps-section">
        <div class="ps-section-title">
          <span>1. 本次 /spin 实际请求参数（Request Body）</span>
          <span class="pill">POST /api/game/${escHtml(d.game_code)}/spin</span>
        </div>
        <div class="ps-kv-grid">
          ${kvTile('客户端幂等单号', 'req.order_id', req.order_id || state.lastClientOrderId || '--')}
          ${kvTile('实传下注规格', 'req.sku', req.sku || state.lastRequestSku || '--', (req.sku === 'free') ? 'highlight' : '')}
        </div>
      </div>

      <div class="ps-section">
        <div class="ps-section-title">
          <span>2. /spin 顶层全部返回参数（Response data）</span>
          <div class="btn-group">
            <button type="button" class="btn btn-ghost btn-sm" data-ps-copy-oid="${escHtml(d.order_id)}">📋 复制父单号</button>
            <button type="button" class="btn btn-secondary btn-sm" data-ps-open-detail="${escHtml(d.order_id)}">🔍 查 /api/bet/detail 回放</button>
          </div>
        </div>
        <div class="ps-kv-grid">
          ${kvTile('游戏编码', 'game_code', d.game_code || '--')}
          ${kvTile('服务端落库父单号', 'order_id', d.order_id || '--', 'highlight')}
          ${kvTile('本转模式', 'mode', d.mode || '（省略 · 单转即结）')}
          ${kvTile('父单内序号', 'seq', d.seq !== undefined ? String(d.seq) : '（省略 · 单转）')}
          ${kvTile('币种', 'currency', d.currency || '--')}
          ${kvTile('实际执行/锁定 SKU', 'sku', d.sku || '--')}
          ${kvTile('本转总奖金', 'win', `${d.win} ${d.currency || ''}`, parseMinor(d.win) > 0 ? 'highlight' : '')}
          ${kvTile('结算后余额', 'balance', `${d.balance} ${d.currency || ''}`, 'ok')}
          ${kvTile('触发 2500× 封顶', 'capped', d.capped ? 'true（🔥 封顶停盘）' : 'false（未触顶）', d.capped ? 'warn' : '')}
          ${kvTile('终盘夺宝个数', 'scatters', d.scatters !== undefined ? `${d.scatters} 个 🌟` : '0（未出现）')}
          ${kvTile('赠送免费次数', 'free_spins_awarded', d.free_spins_awarded ? `${d.free_spins_awarded} 次 🎁` : '0（未触发）', d.free_spins_awarded ? 'highlight' : '')}
          ${kvTile('连消总轮数', 'spin.cascades.length', `${cascades.length} 轮`)}
          ${previewTile('本转初盘预备行', 'spin.initial.preview_board', d.spin?.initial?.preview_board)}
          ${previewTile('本转终盘预备行', 'spin.final.preview_board', d.spin?.final?.preview_board)}
        </div>
      </div>

      ${fsHtml}

      <div class="ps-section">
        <div class="ps-section-title">
          <span>${d.free_spin ? '4' : '3'}. 逐轮消除动画全量轨迹参数（spin.initial → cascades[${cascades.length}] → final）</span>
          <span class="muted small">点击「定位到本轮」可联动上方盘面</span>
        </div>
        ${cascades.length === 0
          ? '<div class="empty-cell">本转 0 轮消除（spin.cascades = []，终盘与初盘一致）</div>'
          : cascades.map((c, idx) => `
            <div class="ps-cascade-card">
              <div class="ps-cascade-head">
                <strong>第 ${idx + 1} 轮 · <code>index=${c.index}</code> · <code>multiplier=×${c.multiplier}</code> · <span class="win-text">win=${escHtml(c.win)}</span></strong>
                <div class="btn-group">
                  <button type="button" class="btn btn-ghost btn-sm" data-ps-jump-round="${idx}">🎯 定位到第 ${idx + 1} 轮盘面</button>
                  <button type="button" class="btn btn-sm cr-motion-btn" data-ps-motion-idx="${idx}">🎬 ${isGemfallGame(d.game_code) ? '5拍动图' : '4拍动图'}</button>
                  <button type="button" class="btn btn-warn btn-sm" data-ps-ways-idx="${idx}">🔍 逐路拆解</button>
                </div>
              </div>
              <div class="ps-trace-box" style="margin-bottom:6px;">
                <b>中奖明细 wins[${(c.wins || []).length}]：</b>
                ${(c.wins || []).map((w) => `<div>• <b>${escHtml(symIcon(w.symbol, d.game_code))} ${escHtml(symLabel(w.symbol, d.game_code))} (${escHtml(w.symbol)})</b>：count=${w.count}连 · ways=${w.ways}路 · col_counts=[${(w.col_counts || []).join(',')}] · odds=${w.odds} · pay_coins=${w.pay_coins} · <b>pay=${escHtml(w.pay)}</b> · cells=[${(w.cells || []).map(fmtCell).join(' ')}]${(w.top_cells || []).length ? ` · top_cells=[${w.top_cells.join(',')}]` : ''}</div>`).join('')}
              </div>
              ${((c.wild_assignments || []).length || (c.transforms || []).length) ? `
                <div class="ps-trace-grid" style="margin-bottom:6px;">
                  <div class="ps-trace-box">
                    <b>百搭排他绑定 wild_assignments (${(c.wild_assignments || []).length})：</b><br/>
                    ${(c.wild_assignments || []).map((wa) => `${fmtCell(wa.cell)} W → ${symLabel(wa.as, d.game_code)}[${wa.as}]`).join(' ; ') || '[]'}
                  </div>
                  <div class="ps-trace-box">
                    <b>镀金原地转换 transforms (${(c.transforms || []).length})（不进 removed）：</b><br/>
                    ${(c.transforms || []).map((tf) => `${fmtCell(tf.cell)} ${tf.from} → ${tf.to}`).join(' ; ') || '[]'}
                  </div>
                </div>` : ''}
              <div class="ps-trace-grid">
                <div class="ps-trace-box">
                  <b>消除 removed (${(c.removed || []).length}) / top_removed (${(c.top_removed || []).length})：</b><br/>
                  主盘：${(c.removed || []).map(fmtCell).join(' ') || '[]'}<br/>
                  顶轴：[${(c.top_removed || []).join(', ')}]
                </div>
                <div class="ps-trace-box">
                  <b>移位 moves (${(c.moves || []).length}) / top_moves (${(c.top_moves || []).length})：</b><br/>
                  主盘：${(c.moves || []).map(fmtMove).join(' ; ') || '[]'}<br/>
                  顶轴：${(c.top_moves || []).map((m) => `${m.from}→${m.to}`).join(', ') || '[]'}
                </div>
                <div class="ps-trace-box">
                  <b>补位 placed (${(c.placed || []).length}) / top_placed (${(c.top_placed || []).length})：</b><br/>
                  主盘：${(c.placed || []).map(fmtPlaced).join(' ; ') || '[]'}<br/>
                  顶轴：${(c.top_placed || []).map((p) => `col${p.col}=${symLabel(p.symbol)}[${p.symbol}]`).join(', ') || '[]'}
                </div>
                ${previewTile('补位后预备行（从左到右）', 'preview_after', c.preview_after)}
              </div>
            </div>`).join('')}
      </div>`;

    pane.querySelector('[data-ps-copy-oid]')?.addEventListener('click', (e) => {
      const oid = e.currentTarget.dataset.psCopyOid;
      if (window.DPlayJsonInspector) window.DPlayJsonInspector.copyText(oid, `📋 已复制父单号：${oid}`);
    });
    pane.querySelector('[data-ps-open-detail]')?.addEventListener('click', (e) => {
      openOrderDetail(e.currentTarget.dataset.psOpenDetail, false);
    });
    pane.querySelectorAll('[data-ps-jump-round]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        const roundIdx = Number(btn.dataset.psJumpRound);
        const fi = state.frames.findIndex((f) => f.cascade && f.cascade.index === roundIdx && f.phase === 'hit');
        if (fi >= 0 && fi < state.frames.length) {
          state.frameIndex = fi;
          renderCurrentFrame();
          $('mid-board-grid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });
    pane.querySelectorAll('[data-ps-motion-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rp = window.DPlayReplayStudio?.buildReplayFromLiveSpin(state.lastSpinData, state.enterData, state.lastPrevBalance);
        if (rp) window.DPlayReplayStudio.openRoundMotionModal(rp, Number(btn.dataset.psMotionIdx));
      });
    });
    pane.querySelectorAll('[data-ps-ways-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rp = window.DPlayReplayStudio?.buildReplayFromLiveSpin(state.lastSpinData, state.enterData, state.lastPrevBalance);
        if (rp) window.DPlayReplayStudio.openWinExplainModal(rp, Number(btn.dataset.psWaysIdx));
      });
    });
  }

  function renderAccount() {
    const a = state.account;
    if (!a) return;
    $('val-member').textContent = `${a.member} (#${a.member_id || '-'} · ${a.merchant})`;
    $('val-balance').textContent = `${a.balance} ${a.currency}`;
    const st = $('val-status');
    st.textContent = a.status === 'active' ? '正常 active' : a.status;
    st.className = `pill ${a.status === 'active' ? 'pill-green' : 'pill-red'}`;
    syncLobbyAccountStrip();
  }

  function renderAccountError(res) {
    state.account = null;
    $('val-member').textContent = '未认证 / 连接失败';
    $('val-balance').textContent = '--';
    const st = $('val-status');
    st.textContent = `HTTP ${res.status} ${res.resBody?.code || ''}`;
    st.className = 'pill pill-red';
    syncLobbyAccountStrip();
  }

  function syncSpinButtonLabel() {
    const btn = $('btn-spin');
    if (!btn) return;
    const fs = state.freeSpin;
    if (state.autoSpinActive) {
      if (fs && fs.active) {
        btn.textContent = `🔁 自动旋转 (${state.autoSpinRemaining} 次 · 免剩 ${fs.remaining_spins})`;
      } else {
        btn.textContent = `🔁 自动旋转 (剩余 ${state.autoSpinRemaining} 次)`;
      }
      return;
    }
    if (fs && fs.active) {
      btn.textContent = `🎁 免费旋转 (剩余 ${fs.remaining_spins} 次)`;
    } else {
      btn.textContent = '▶ 旋转 Spin';
    }
  }

  function renderFreeSpinBanner() {
    const fs = state.freeSpin;
    const banner = $('freespin-banner');
    const skuSel = $('sel-sku');
    const rtPill = $('fs-retrigger-pill');
    if (fs && fs.active) {
      banner.classList.remove('hidden');
      $('fs-progress-text').textContent = `已完成 ${fs.completed_spins}/${fs.total_spins} 次 · 剩余 ${fs.remaining_spins} 次`;
      if (rtPill) {
        if (fs.initial_spins !== undefined) {
          rtPill.classList.remove('hidden');
          rtPill.textContent = `初始 ${fs.initial_spins} 次 + 追加 ${fs.extra_spins || 0} 次 = 共 ${fs.total_spins} 次`;
        } else {
          rtPill.classList.add('hidden');
        }
      }
      $('fs-base-win').textContent = fs.base_win;
      $('fs-free-win').textContent = fs.free_win;
      $('fs-total-win').textContent = fs.total_win;
      $('fs-sku').textContent = fs.sku;
      $('fs-order-id').textContent = fs.order_id;
      skuSel.value = fs.sku;
      skuSel.disabled = true;
    } else {
      banner.classList.add('hidden');
      if (rtPill) rtPill.classList.add('hidden');
      skuSel.disabled = false;
    }
    syncSpinButtonLabel();
  }

  function renderGemfallLadderBar(frame) {
    const bar = $('gemfall-ladder-bar');
    if (!bar) return;
    if (!isGemfallGame()) {
      bar.classList.add('hidden');
      return;
    }
    const rules = state.enterData?.rules || {};
    const isFreeMode = Boolean(state.lastSpinData ? state.lastSpinData.mode === 'free' : state.freeSpin?.active);
    const ladder = (isFreeMode ? rules.free_ladder : rules.ladder) || (isFreeMode ? [2, 4, 6, 10] : [1, 2, 3, 5]);
    const activeCascadeIdx = frame?.cascade && typeof frame.cascade.index === 'number' ? frame.cascade.index : -1;
    const activeStepIdx = activeCascadeIdx >= 0 ? Math.min(activeCascadeIdx, ladder.length - 1) : -1;

    bar.className = `gf-ladder-bar${isFreeMode ? ' is-free' : ''}`;
    bar.innerHTML = `
      <span class="gf-ladder-label">
        ${isFreeMode ? '🎁 免费旋转翻倍阶梯' : '💎 主游戏连消倍率阶梯'}
        <span class="muted small">（连续消除逐轮晋升，第 4+ 轮锁定最高档，停盘后下一转重置）</span>
      </span>
      <div class="gf-ladder-steps">
        ${ladder.map((m, idx) => {
          const cls = idx === activeStepIdx ? ' active' : (activeStepIdx > idx ? ' passed' : '');
          const roundHint = idx === ladder.length - 1 ? `第${idx + 1}+轮` : `第${idx + 1}轮`;
          return `<span class="gf-ladder-step${cls}">${roundHint} · ×${m}</span>`;
        }).join('')}
      </div>`;
  }

  function renderWinTierBanner(spinData, betMinor) {
    const el = $('win-tier-banner');
    if (!el) return;
    if (!spinData || !betMinor || betMinor <= 0) {
      el.classList.add('hidden');
      return;
    }
    const winMinor = parseMinor(spinData.win);
    // 严格按万分位整数 >= 压线判定（3.00× / 5.00× / 10.00× 精确命中，差 0.0001 不误触，对齐 B27/B28）
    let tierCls = '';
    let tierTitle = '';
    if (winMinor >= betMinor * 10n) {
      tierCls = 'tier-super';
      tierTitle = '🏆 SUPER MEGA WIN · 超巨奖（≥ 10.00× 总注）';
    } else if (winMinor >= betMinor * 5n) {
      tierCls = 'tier-mega';
      tierTitle = '💎 MEGA WIN · 巨奖（≥ 5.00× 总注）';
    } else if (winMinor >= betMinor * 3n) {
      tierCls = 'tier-big';
      tierTitle = '🎉 BIG WIN · 大奖（≥ 3.00× 总注）';
    } else {
      el.classList.add('hidden');
      return;
    }
    const multText = formatMinor(winMinor * MONEY_UNIT / betMinor);
    el.className = `gf-win-tier ${tierCls}`;
    el.innerHTML = `
      <span>${tierTitle}</span>
      <span>单转实赢 <code>+${escHtml(spinData.win)} ${escHtml(spinData.currency || 'SC')}</code>（实测倍数 <code>${multText}×</code>）</span>`;
  }

  function hideCellPreview() {
    $('cell-preview-card')?.classList.add('hidden');
  }

  function showCellPreview(sym, coordLabel) {
    const card = $('cell-preview-card');
    if (!card || !sym || sym === '#') return;
    const gc = state.currentGame;
    const meta = resolveSymbolMeta(sym, gc) || { icon: '❓', name: sym, gold: false, baseId: sym };
    const rules = state.enterData?.rules || {};
    const pt = rules.paytable || {};
    const scale = Number(rules.paytable_scale || 1);
    const skuObj = getSelectedSkuObj() || (state.enterData?.sku || [])[0];
    const betMinor = skuObj ? parseMinor(skuObj.total) : MONEY_UNIT;
    const unitMinor = skuObj ? parseMinor(skuObj.spec?.bet_size || '1.00') * BigInt(skuObj.spec?.bet_level || 1) : MONEY_UNIT;
    const cur = state.account?.currency || 'SC';

    const lookupSym = meta.baseId && pt[meta.baseId] ? meta.baseId : sym;
    const ptRow = pt[lookupSym] || null;
    const cols = Number(state.enterData?.layout?.cols || 6);
    const tiers = cols === 5 ? ['3', '4', '5'] : ['3', '4', '5', '6'];

    let ruleNote = '';
    if (sym === 'W') {
      ruleNote = isGemfallGame(gc)
        ? '🌈 彩虹百搭 (WILD)：可替代除夺宝 S 外的任意普通/镀金宝石；单格排他择高绑定（同一轮只归属总赔付最高的 1 种宝石，同分取小 ID A<B<...<H）；纯 W 连续 3~5 列独立按最高赔率绯红宝石 A 计奖。'
        : '⚓ 百搭 (WILD)：可替代普通赔付符号参与左起连续列判定（纯 W 连线不独立计奖）。';
    } else if (sym === 'S' || sym === 'demo_Scatter') {
      ruleNote = isGemfallGame(gc)
        ? '🌟 星耀夺宝 (SCATTER)：永不消除留场；本转连消停盘后集齐 3 / 4 / 5 / 6+ 颗即触发（或免费内 Retrigger 追加）10 / 12 / 14 / 16 次免费旋转！'
        : '🌟 夺宝 (SCATTER)：不参与连线消除，主游戏终盘集齐 ≥4 颗触发 8/10/12 次免费旋转。';
    } else if (meta.gold) {
      ruleNote = `✨ 镀金宝石（仅出现在第 2/3/4 列）：与普通「${symLabel(meta.baseId, gc)}」共享同一套赔付表并合并算路；参与中奖后每格只转一次，原地变成${goldTargetLabel()}并随重力下落。未中奖保留金框。`;
    } else {
      ruleNote = `普通赔付符号：从第 1 列起相邻列连续命中 3~${cols} 列即按路中奖（当前总注 ${skuObj?.total || '--'} ${cur}）。`;
    }

    const tiersHtml = ptRow
      ? `<div class="gf-cp-tiers">${tiers.map((t) => {
          const raw = ptRow[t];
          if (raw === undefined) return '';
          if (scale > 1) {
            const mult = (raw / scale).toFixed(4).replace(/\.?0+$/, '');
            const amt = formatMinor(floorPayout(betMinor, raw, scale));
            return `<span class="gf-cp-tier">${t}连：<b>+${amt} ${escHtml(cur)}</b> <span class="muted">(${mult}× · 万分位${raw})</span></span>`;
          }
          const amt = formatMinor(BigInt(raw) * unitMinor);
          return `<span class="gf-cp-tier">${t}连：<b>+${amt} ${escHtml(cur)}</b> <span class="muted">(${raw}分)</span></span>`;
        }).join('')}</div>`
      : '';

    card.classList.remove('hidden');
    card.innerHTML = `
      <div class="gf-cp-head">
        <div>
          <span class="pill ${symClass(sym, gc)}">${escHtml(meta.icon)} ${escHtml(meta.name)}</span>
          <code style="margin-left:6px;">${escHtml(sym)}</code>
          <span class="muted small" style="margin-left:6px;">盘面位置 ${escHtml(coordLabel)}</span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-cell-preview>收起 ✕</button>
      </div>
      ${tiersHtml}
      <div class="small" style="color:#cbd5e1;line-height:1.5;">${escHtml(ruleNote)}</div>`;
    card.querySelector('[data-close-cell-preview]')?.addEventListener('click', hideCellPreview);
  }

  function renderBoardStepStrip(frame) {
    const strip = $('board-step-strip');
    if (!strip) return;
    const totalRounds = Number(frame?.totalRounds || 0);
    if (totalRounds <= 0 || state.frames.length <= 1) {
      strip.classList.add('hidden');
      return;
    }
    strip.classList.remove('hidden');

    const activeRound = frame.roundNo > 0 ? frame.roundNo : 1;
    const roundChips = [];
    for (let r = 1; r <= totalRounds; r++) {
      const hitIdx = state.frames.findIndex((f) => f.roundNo === r && f.phase === 'hit');
      const mult = hitIdx >= 0 && state.frames[hitIdx].cascade ? state.frames[hitIdx].cascade.multiplier : 1;
      roundChips.push(
        `<button type="button" class="bss-round-chip${frame.phase !== 'initial' && frame.phase !== 'final' && activeRound === r ? ' active' : ''}" data-bss-frame="${hitIdx}">第${r}轮 ×${mult}</button>`
      );
    }

    const findPhaseIdx = (ph, rn = activeRound) => {
      if (ph === 'initial') return 0;
      if (ph === 'final') return state.frames.findIndex((f) => f.phase === 'final');
      return state.frames.findIndex((f) => f.roundNo === rn && f.phase === ph);
    };

    const vanishIdx = findPhaseIdx('vanish', activeRound);
    const hasFlip = vanishIdx >= 0 && (state.frames[vanishIdx]?.flippedCells?.size || 0) > 0;
    const beatDefs = [
      { phase: 'initial', idx: 0, text: '🎰 初盘' },
      { phase: 'hit', idx: findPhaseIdx('hit', activeRound), text: '① 命中高亮' },
      { phase: 'vanish', idx: vanishIdx, text: hasFlip ? '② 消除 & 金边转换' : '② 消除留洞' },
      { phase: 'move', idx: findPhaseIdx('move', activeRound), text: '③ 旧格移动 ↓' },
      { phase: 'place', idx: findPhaseIdx('place', activeRound), text: '④ 新格补位 ↓' },
      { phase: 'final', idx: findPhaseIdx('final'), text: '🏁 终盘' },
    ].filter((b) => b.idx >= 0);

    const beatsHtml = beatDefs.map((b, i) => {
      const isCur = b.idx === state.frameIndex;
      const isDone = b.idx < state.frameIndex;
      const cls = isCur ? ' active' : (isDone ? ' done' : '');
      const arrow = i > 0 ? '<span class="bss-arrow">→</span>' : '';
      return `${arrow}<button type="button" class="bss-beat${cls}" data-phase="${b.phase}" data-bss-frame="${b.idx}">${escHtml(b.text)}</button>`;
    }).join('');

    strip.innerHTML = `
      <div class="bss-top">
        <div class="bss-rounds">${roundChips.join('')}</div>
        <div class="bss-beats">${beatsHtml}</div>
      </div>
      <div class="bss-caption">${escHtml(frame.stepHint || frame.label)}</div>`;
  }

  function renderMainPreview(frame, gameCode) {
    const row = $('gf-main-preview-row');
    const preview = isGemfallGame(gameCode) && frame.previewBoard;
    $('mid-board-window').classList.toggle('gf-main-preview-active', Boolean(preview));
    $('gf-main-preview-note').classList.toggle('hidden', !preview);
    row.classList.toggle('hidden', !preview);
    if (!preview) {
      row.innerHTML = '';
      return;
    }
    row.innerHTML = preview.map((symbol, col) => {
      const label = escHtml(`第 ${col + 1} 列预备 · ${symLabel(symbol, gameCode)} [${symbol}]`);
      // 即使前后符号相同，只要这一列补过位，预备格就是新补入的一颗。
      const replacing = frame.previewDrops?.has(col);
      const animation = replacing || frame.reelEnter ? ' gf-main-preview-enter' : '';
      const stepMs = playbackStepMs(replacing ? 'place' : 'initial');
      const delay = replacing ? Math.round(stepMs * 0.62) : col * Math.min(42, Math.round(stepMs * 0.1));
      const duration = Math.round(stepMs * 0.3);
      return `<div class="gf-main-preview-tile ${symClass(symbol, gameCode)}${animation}" role="img" aria-label="${label}" title="${label}" style="--reel-delay:${delay}ms;--preview-duration:${duration}ms">
        ${renderSymbolVisual(symbol, gameCode)}<span>${escHtml(symbol)}</span>
      </div>`;
    }).join('');
  }

  function renderCurrentFrame() {
    const frame = state.frames[state.frameIndex];
    if (!frame) return;
    const gc = state.currentGame;
    renderGemfallLadderBar(frame);
    renderBoardStepStrip(frame);

    const topWrap = $('top-board-wrap');
    const topGrid = $('top-board-grid');
    if (frame.top && frame.top.length === 6) {
      topWrap.classList.remove('hidden');
      topGrid.innerHTML = frame.top.map((sym, col) => {
        if (sym === '#') {
          return `<div class="cell cell-placeholder"><span class="cell-coord">T${col}</span><span class="cell-id"># 空位</span></div>`;
        }
        if (!sym) {
          const ghostSym = frame.topVanishGhosts?.get(col);
          const ghostHtml = ghostSym
            ? `<div class="cell-vanish-ghost ${symClass(ghostSym, gc)}">${renderSymbolVisual(ghostSym, gc)}</div>`
            : '';
          return `<div class="cell cell-hole">
            <span class="cell-coord">T${col}</span>
            ${ghostHtml}
            <span class="cell-hole-label">${ghostSym ? '💥 消除空位' : '⬅️ 待补空位'}</span>
          </div>`;
        }
        const isWin = frame.winTopCells.has(col);
        const isPlaced = frame.placedTopCols.has(col);
        const topMv = frame.topMoveDistMap?.get(col);
        const badge = isWin
          ? `<span class="cell-badge ${frame.isCapped ? 'badge-capped' : 'badge-win'}">${frame.isCapped ? '封顶' : '中奖'}</span>`
          : (topMv
            ? `<span class="cell-badge badge-move">← 左移</span>`
            : (isPlaced ? '<span class="cell-badge badge-placed">新 ←</span>' : ''));
        const slideStyle = topMv
          ? `style="--slide-px:${topMv.deltaCols * 116}px;"`
          : (isPlaced ? 'style="--slide-px:140px;"' : '');
        return `<div class="cell ${symClass(sym, gc)} ${isWin ? 'cell-win' : ''} ${topMv ? 'cell-top-moving' : ''} ${isPlaced ? 'cell-top-placed' : ''}" ${slideStyle} data-cell-sym="${escHtml(sym)}" data-cell-coord="顶轴第${col + 1}列 (T${col})">
          <span class="cell-coord">T${col}</span>
          ${badge}
          ${renderSymbolVisual(sym, gc)}
          <span class="cell-name">${escHtml(symLabel(sym, gc))}</span>
          <span class="cell-id">${escHtml(sym)}</span>
        </div>`;
      }).join('');
    } else {
      topWrap.classList.add('hidden');
    }

    const midGrid = $('mid-board-grid');
    const cols = frame.mid[0]?.length || state.enterData?.layout?.cols || 6;
    const pitchPx = cols === 5 ? 92 : 90;
    midGrid.classList.toggle('grid-5', cols === 5);
    midGrid.classList.toggle('grid-6', cols !== 5);
    const midLabel = $('mid-board-label');
    if (midLabel) {
      midLabel.innerHTML = cols === 5
        ? `宝石主盘面 <code>mid_board[0..3][0..4]</code>（4 行 × 5 列 · 点击任意格子看动态赔率 · 第 2/3/4 列中奖金边逐颗转为${goldTargetLabel(frame.cascade?.transforms?.[0]?.to)}，下方有空位才下落 ↓）`
        : '中间主盘面 <code>mid_board[row][col]</code>（4 行 × 6 列 · 点击任意格子看动态赔率 · 消除后往下掉 ↓，顶部补新符号）';
    }

    renderMainPreview(frame, gc);

    const cellsHtml = [];
    for (let r = 0; r < frame.mid.length; r++) {
      for (let c = 0; c < frame.mid[r].length; c++) {
        const sym = frame.mid[r][c];
        const key = `${r},${c}`;
        if (!sym) {
          const ghostSym = frame.vanishGhosts?.get(key);
          const ghostHtml = ghostSym
            ? `<div class="cell-vanish-ghost ${symClass(ghostSym, gc)}">${renderSymbolVisual(ghostSym, gc)}<span class="cell-name">${escHtml(symLabel(ghostSym, gc))}</span></div>`
            : '';
          cellsHtml.push(`<div class="cell cell-hole">
            <span class="cell-coord">${r},${c}</span>
            ${ghostHtml}
            <span class="cell-hole-label">${ghostSym ? '💥 消除空洞' : '⬆️ 待补空位'}</span>
          </div>`);
          continue;
        }
        const meta = resolveSymbolMeta(sym, gc);
        const isWin = frame.winCells.has(key);
        const isPlaced = frame.placedCells.has(key);
        const fromPreview = isPlaced && frame.previewDrops?.get(c) === r;
        const isFlipped = frame.flippedCells?.has(key);
        const isScatterReady = frame.scatterReadyCells?.has(key);
        const mvInfo = frame.moveDistMap?.get(key);
        const tf = frame.transformedMap?.get(key);
        const wildAs = frame.wildAssignMap?.get(key);

        let badge = '';
        if (isWin) {
          badge = `<span class="cell-badge ${frame.isCapped ? 'badge-capped' : 'badge-win'}">${frame.isCapped ? '封顶' : (tf ? `待转${goldTargetLabel(tf.to)}` : '中奖')}</span>`;
        } else if (isFlipped) {
          badge = `<span class="cell-badge badge-transform">转${goldTargetLabel(sym)}</span>`;
        } else if (mvInfo) {
          badge = `<span class="cell-badge badge-move">↓ ${mvInfo.fromRow + 1}→${mvInfo.toRow + 1}行</span>`;
        } else if (isPlaced) {
          badge = `<span class="cell-badge badge-placed">${fromPreview ? '预备 ↓' : '新 ↓'}</span>`;
        }

        const subTag = wildAs
          ? `<span class="cell-subtag tag-wild-as">W→${escHtml(wildAs)}</span>`
          : (tf ? `<span class="cell-subtag tag-transform">→${escHtml(tf.to)}</span>` : '');
        const goldTag = meta?.gold ? '<span class="gf-gold-tag">✨镀金</span>' : '';

        const extraCls = [
          frame.reelEnter ? 'cell-reel-enter' : '',
          isWin ? 'cell-win' : '',
          isFlipped ? 'cell-transform-flip' : '',
          mvInfo ? 'cell-moving' : '',
          isPlaced ? 'cell-placed' : '',
          fromPreview ? 'gf-main-preview-drop' : '',
          isScatterReady ? 'cell-scatter-ready' : '',
        ].filter(Boolean).join(' ');

        const styleVars = [];
        if (frame.reelEnter) {
          styleVars.push(`--reel-delay:${c * 42 + r * 16}ms`);
        }
        if (mvInfo) {
          styleVars.push(`--drop-px:-${mvInfo.deltaRows * pitchPx}px`);
        } else if (isPlaced) {
          const maxPr = frame.deepestByColumn.get(c).cell.row;
          // 最深的新格从预备行的真实高度起落，同列其他新格依次从其上方进入。
          const hasPreview = frame.previewDrops.has(c);
          const dropRows = maxPr + (hasPreview ? 1 : 1.35);
          const duration = playbackStepMs('place');
          const delayMs = (maxPr - r) * (hasPreview ? Math.round(duration * 0.06) : 48);
          if (hasPreview) styleVars.push(`--drop-duration:${Math.round(duration * 0.6)}ms`);
          styleVars.push(`--drop-px:-${Math.round(dropRows * pitchPx)}px`, `--drop-delay:${delayMs}ms`);
        }
        const styleAttr = styleVars.length ? `style="${styleVars.join(';')};"` : '';

        cellsHtml.push(`<div class="cell ${symClass(sym, gc)} ${extraCls}" ${styleAttr} data-cell-sym="${escHtml(sym)}" data-cell-coord="第${r + 1}行第${c + 1}列 (${r},${c})">
          <span class="cell-coord">${r},${c}</span>
          ${badge}
          ${subTag}
          ${goldTag}
          ${renderSymbolVisual(sym, gc)}
          <span class="cell-name">${escHtml(symLabel(sym, gc))}</span>
          <span class="cell-id">${escHtml(sym)}</span>
        </div>`);
      }
    }
    midGrid.innerHTML = cellsHtml.join('');

    $('step-indicator').textContent = `${state.frameIndex + 1}/${state.frames.length} · ${frame.label}`;
    const hasMulti = state.frames.length > 1;
    $('btn-step-init').disabled = !hasMulti || state.frameIndex === 0;
    $('btn-step-prev').disabled = !hasMulti || state.frameIndex === 0;
    $('btn-step-next').disabled = !hasMulti || state.frameIndex >= state.frames.length - 1;
    $('btn-step-final').disabled = !hasMulti || state.frameIndex >= state.frames.length - 1;
    $('btn-step-play').disabled = !hasMulti;
    const hasCascadeWin = Boolean(state.lastSpinData?.spin?.cascades?.length);
    if ($('btn-open-motion')) {
      $('btn-open-motion').disabled = !hasCascadeWin;
      $('btn-open-motion').textContent = isGemfallGame(gc) ? '🎬 5拍过程动图' : '🎬 4拍过程动图';
      $('btn-open-motion').title = isGemfallGame(gc)
        ? '打开 5 拍回放，核对命中、消除与金边转换、下落、补位和夺宝计数'
        : '打开 4 拍回放，核对命中、消除、移位和补位';
    }
    if ($('btn-open-ways')) $('btn-open-ways').disabled = !hasCascadeWin;
  }

  function renderPlainSpinExplain(d, betDisplay, prevBalance, assertions) {
    const allPass = assertions.every((a) => a.pass);
    const badge = $('contract-badge');
    badge.className = `pill ${allPass ? 'pill-green' : 'pill-red'}`;
    badge.textContent = allPass ? `✅ 契约校验 ${assertions.length}/${assertions.length} 通过` : '⚠️ 契约校验发现异常';

    const cur = d.currency || 'SC';
    const cascades = d.spin?.cascades || [];
    const isFree = d.mode === 'free';
    const isCruise = d.game_code.includes('cruise');
    const isGemfall = isGemfallGame(d.game_code);
    const skuObj = (state.enterData?.sku || []).find((s) => s.sku === d.sku);
    const betTotal = skuObj ? skuObj.total : (isFree ? '0.00' : betDisplay);
    const betMinor = parseMinor(betTotal);
    const winMinor = parseMinor(d.win);
    if (betMinor === null || winMinor === null) {
      $('plain-explain-body').textContent = '金额格式异常，请核对档位与本转奖金原始报文。';
      return;
    }

    const blocks = [];

    // 1. 一句话总结
    let headline;
    if (d.free_spin && !d.free_spin.active) {
      const extraHint = d.free_spin.extra_spins ? `（初始 ${d.free_spin.initial_spins} 次 + Retrigger 追加 ${d.free_spin.extra_spins} 次 = 共 ${d.free_spin.total_spins} 次）` : '';
      headline = `🏁 <strong>免费旋转全部完成！</strong>${extraHint}本转赢 <strong>${d.win} ${cur}</strong>，系统已把整局累计的 <strong>${d.free_spin.total_win} ${cur}</strong>（主转 ${d.free_spin.base_win} + 免费转 ${d.free_spin.free_win}）一次性派入钱包！余额变为 <strong>${d.balance} ${cur}</strong>。`;
    } else if (isFree && d.free_spins_awarded) {
      headline = `🔄 <strong>免费内触发 Retrigger 无限追加！</strong>终盘集齐 <strong>${d.scatters} 颗夺宝 (S)</strong>，额外追加 <strong>+${d.free_spins_awarded} 次免费转</strong>（总免费次数升至 <strong>${d.free_spin?.total_spins}</strong> 次，当前剩余 <strong>${d.free_spin?.remaining_spins}</strong> 次）！本转赢 <strong>${d.win} ${cur}</strong>，累计待派 <strong>${d.free_spin?.total_win} ${cur}</strong>。`;
    } else if (d.free_spins_awarded) {
      headline = `🎉 <strong>触发免费局！</strong>本转投入 <strong>${betTotal} ${cur}</strong>，终盘出现 <strong>${d.scatters} 个夺宝 (Scatter)</strong>，送 <strong>${d.free_spins_awarded} 次免费转</strong>！主转赢的 <strong>${d.win} ${cur}</strong> 暂存在免费局总奖池，全部打完后一起发进钱包。`;
    } else if (isFree) {
      headline = `🎁 <strong>免费转第 ${d.free_spin?.completed_spins || '-'}/${d.free_spin?.total_spins || '-'} 次</strong>（不扣本金）：本转赢 <strong>${d.win} ${cur}</strong>，累计待派 <strong>${d.free_spin?.total_win || d.win} ${cur}</strong>，钱包余额保持 <strong>${d.balance} ${cur}</strong> 不变。`;
    } else if (winMinor > 0) {
      const net = winMinor - betMinor;
      headline = `💰 <strong>中奖啦！</strong>投入 <strong>${betTotal} ${cur}</strong>，经过 <strong>${cascades.length} 轮连消</strong>共赢 <strong>${d.win} ${cur}</strong>（净盈亏 <strong>${net >= 0 ? '+' : ''}${formatMinor(net)} ${cur}</strong>），余额 ${prevBalance ? `${prevBalance} → ` : ''}<strong>${d.balance} ${cur}</strong>。`;
    } else {
      headline = `🌫 <strong>本转未中奖</strong>：投入 <strong>${betTotal} ${cur}</strong>，最左 3 列没有连出相同图标，奖金 <strong>0.00 ${cur}</strong>，余额 ${prevBalance ? `${prevBalance} → ` : ''}<strong>${d.balance} ${cur}</strong>。`;
    }
    blocks.push(`<div class="explain-box ${winMinor > 0 || d.free_spins_awarded ? 'win' : ''}">${headline}</div>`);

    // 2. 封顶提示
    if (d.capped) {
      blocks.push(`<div class="explain-box warn"><strong>🔥 触发单转封顶停盘规则！</strong>本转累计赢额触及单转上限，服务端已将最后一轮奖金裁切到封顶额度并保留当前盘面，不再继续消除与补落。</div>`);
    }

    // 3. 小学算术拆解每一轮消除
    if (cascades.length > 0) {
      const items = cascades.map((c, idx) => {
        const cmult = Number(c.multiplier || 1);
        const winLines = (c.wins || []).map((w) => {
          const ccText = (w.col_counts || []).join(' × ');
          const sLabel = symLabel(w.symbol, d.game_code);
          if (isGemfall) {
            const oddMult = (w.odds / 10000).toFixed(4).replace(/\.?0+$/, '');
            return `「<strong>${escHtml(sLabel)}</strong>」连 <strong>${w.count} 列</strong>，路数 <code>${ccText} = ${w.ways} 路</code> → <code>floor(${betMinor} × ${w.odds}（${oddMult}倍）× ${w.ways}路 × ${cmult} ÷ 10000) ÷ 10000</code> = <strong>+${w.pay} ${cur}</strong>`;
          }
          if (isCruise) {
            const mult = (w.odds / 10000).toFixed(4).replace(/\.?0+$/, '');
            return `「<strong>${escHtml(sLabel)}</strong>」从第 1 列起连了 <strong>${w.count} 列</strong>，各列个数 <code>${ccText} = ${w.ways} 路</code>，单路赔率 <code>${mult}×</code>（万分位 ${w.odds}）→ <code>floor(${betMinor} × ${w.odds} × ${w.ways} ÷ 10000) ÷ 10000</code> = <strong>${w.pay} ${cur}</strong>`;
          }
          const unit = skuObj ? `${skuObj.spec.bet_size} × ${skuObj.spec.bet_level}` : '单注因子';
          return `「<strong>${escHtml(sLabel)}</strong>」从第 1 列起连了 <strong>${w.count} 列</strong>，各列个数 <code>${ccText} = ${w.ways} 路</code>，赔率 <code>${w.odds}</code> × ${w.ways} 路 = <code>${w.pay_coins} 分</code> × (${unit}) → 赢 <strong>${w.pay} ${cur}</strong>`;
        }).join('<br/>');
        const tfList = c.transforms || [];
        const waList = c.wild_assignments || [];
        const extraActions = [
          waList.length ? `🌈 WILD 排他绑定 [${waList.map((wa) => `(${wa.cell.row},${wa.cell.col})→${symLabel(wa.as, d.game_code)}`).join(', ')}]` : '',
          tfList.length ? `✨ 镀金原地转${goldTargetLabel(tfList[0].to)} ${tfList.length} 格 [${tfList.map((t) => `(${t.cell.row},${t.cell.col}):${t.from}→${t.to}`).join(', ')}]` : '',
        ].filter(Boolean).join('；');
        const actionDesc = ((c.removed || []).length || (c.top_removed || []).length || tfList.length)
          ? `消除主盘 ${(c.removed || []).length} 格${(c.top_removed || []).length ? ` + 顶轴 ${(c.top_removed || []).length} 格` : ''}${extraActions ? `（${extraActions}）` : ''}，下落 ${(c.moves || []).length} 格并顶补 ${(c.placed || []).length} 个新符号`
          : '封顶停盘（保留盘面不消除）';
        return `<li><strong>第 ${idx + 1} 轮消除（连消 ×${cmult} · 小计 ${c.win} ${cur}）</strong>：${actionDesc}<br/>${winLines}</li>`;
      }).join('');
      blocks.push(`
        <div class="explain-box">
          <div class="card-title-row" style="margin-bottom:6px;">
            <strong>🧮 逐轮算账明细（点击盘面下方「上一轮 / 下一轮」可对应查看高亮格子）：</strong>
            <div class="btn-group">
              <button type="button" class="btn btn-sm cr-motion-btn" data-inline-action="motion">🎬 观看 ${isGemfall ? '5 拍真实过程动图' : '4 拍消除动图'}</button>
              <button type="button" class="btn btn-warn btn-sm" data-inline-action="ways">🔍 逐路路径高亮拆解</button>
            </div>
          </div>
          <ul class="formula-list">${items}</ul>
        </div>`);
    }

    $('plain-explain-body').innerHTML = blocks.join('');
    $('plain-explain-body').querySelector('[data-inline-action="motion"]')?.addEventListener('click', openCurrentSpinMotion);
    $('plain-explain-body').querySelector('[data-inline-action="ways"]')?.addEventListener('click', openCurrentSpinWays);
  }

  function renderPlainError(title, res) {
    const code = res.resBody?.code || 'unknown';
    const msg = res.resBody?.msg || '请求失败';
    const hint = res.resBody?.hint || ERROR_PLAIN_HINT[code] || '可切到右侧「程序员视角」查看完整 JSON 与 X-Trace-Id。';
    $('contract-badge').className = 'pill pill-red';
    $('contract-badge').textContent = `HTTP ${res.status} · ${code}`;
    $('plain-explain-body').innerHTML = `
      <div class="explain-box err">
        <strong>❌ ${escHtml(title)}（HTTP ${res.status} · <code>${escHtml(code)}</code>）</strong><br/>
        服务端返回：<strong>${escHtml(msg)}</strong><br/>
        <span class="muted">大白话解读：${escHtml(hint)}</span>
      </div>`;
  }

  // ------------------------------------------------------------------
  // 历史记录 & 单局明细弹窗
  // ------------------------------------------------------------------
  async function loadHistory(silent = false) {
    const range = $('sel-history-range').value;
    const query = { limit: 20, include_summary: 1 };
    if (isGemfallGame()) query.game_id = GEMFALL_ID;
    const todayStart = Math.floor(new Date(new Date().setHours(0, 0, 0, 0)).getTime() / 1000);
    if (range === 'today') {
      query.start_time = todayStart;
      query.end_time = todayStart + 86400;
    } else if (range === '7d') {
      query.start_time = todayStart - 6 * 86400;
      query.end_time = todayStart + 86400;
    }
    const res = await apiCall('GET', '/api/game/history', { query, label: silent ? '同步注单历史' : '查询注单历史' });
    if (res.status !== 200 || res.resBody?.code !== 'ok') return;

    const data = res.resBody.data || {};
    const items = data.items || [];
    const summary = data.summary || [];
    const sumBar = $('history-summary-bar');
    if (summary.length) {
      sumBar.classList.remove('hidden');
      sumBar.innerHTML = summary.map((s) => {
        const betM = BigInt(s.bet_minor || 0);
        const winM = BigInt(s.win_minor || 0);
        const net = winM - betM;
        return `<span><strong>${escHtml(s.game_name)}</strong> (${escHtml(s.currency)})：共 ${s.count} 单 · 投注 ${formatMinor(betM)} · 奖金 ${formatMinor(winM)} · 净盈亏 <strong class="${net >= 0 ? 'profit-pos' : 'profit-neg'}">${net >= 0 ? '+' : ''}${formatMinor(net)}</strong></span>`;
      }).join('');
    } else {
      sumBar.classList.add('hidden');
    }

    const tbody = $('history-tbody');
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">当前时间范围暂无已结算注单（注：进行中的免费局会在全部打完结单后出现）</td></tr>';
      return;
    }
    tbody.innerHTML = items.map((o) => {
      const winMinor = parseMinor(o.win);
      const betMinor = parseMinor(o.bet_amount);
      const net = winMinor === null || betMinor === null ? null : winMinor - betMinor;
      const t = o.created_at ? new Date(o.created_at).toLocaleString() : '-';
      const isGf = isGemfallGame(o.game_code || o.game_name);
      const freeBadge = o.has_free_spins === true
        ? '<span class="pill pill-red" title="本单含免费转，仅主转扣本金，免费转不另扣费">FREE</span> '
        : '';
      return `<tr>
        <td>${freeBadge}<code>${escHtml(o.order_id)}</code></td>
        <td>${escHtml(o.game_name)} (#${o.game_id})</td>
        <td>${escHtml(o.bet_amount)}</td>
        <td><strong>${escHtml(o.win)}</strong></td>
        <td class="${net >= 0 ? 'profit-pos' : 'profit-neg'}">${net !== null && net >= 0 ? '+' : ''}${formatMinor(net)}</td>
        <td class="small muted">${escHtml(t)}</td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-view-detail" data-oid="${escHtml(o.order_id)}">🔍 详细回放</button>
            <button class="btn btn-ghost btn-sm btn-view-motion" data-oid="${escHtml(o.order_id)}" title="直接观看本单消除/转换/下落/补位真实动图">🎬 ${isGf ? '5拍动图' : '4拍动图'}</button>
          </div>
        </td>
      </tr>`;
    }).join('');
  }

  function getActiveRoundIndexFromFrames() {
    const frame = state.frames[state.frameIndex];
    if (frame?.cascade && typeof frame.cascade.index === 'number') return frame.cascade.index;
    return 0;
  }

  function openCurrentSpinMotion() {
    const rp = window.DPlayReplayStudio?.buildReplayFromLiveSpin(state.lastSpinData, state.enterData, state.lastPrevBalance);
    if (!rp || !rp.rounds.length) {
      showToast('本转无中奖消除轮次，可先点「💥 必中多轮连消」再旋转');
      return;
    }
    window.DPlayReplayStudio.openRoundMotionModal(rp, getActiveRoundIndexFromFrames());
  }

  function openCurrentSpinWays() {
    const rp = window.DPlayReplayStudio?.buildReplayFromLiveSpin(state.lastSpinData, state.enterData, state.lastPrevBalance);
    if (!rp || !rp.rounds.length) {
      showToast('本转无中奖消除轮次，可先点「💥 必中多轮连消」再旋转');
      return;
    }
    window.DPlayReplayStudio.openWinExplainModal(rp, getActiveRoundIndexFromFrames());
  }

  async function ensurePaytableForGame(gameNameOrCode) {
    if (!gameNameOrCode) return state.enterData?.rules?.paytable || null;
    if (state.paytablesByGame[gameNameOrCode]) return state.paytablesByGame[gameNameOrCode];
    const code = gameNameOrCode.includes('voyage')
      ? 'casual-cascade-voyage'
      : (gameNameOrCode.includes('cruise')
        ? 'casual-cascade-cruise'
        : (gameNameOrCode.includes('gemfall') ? 'casual-cascade-gemfall' : gameNameOrCode));
    if (state.paytablesByGame[code]) return state.paytablesByGame[code];
    const res = await apiCall('GET', `/api/game/${code}/enter`, { label: `补拉赔付表 ${code}` });
    if (res.status === 200 && res.resBody?.data?.rules?.paytable) {
      const pt = res.resBody.data.rules.paytable;
      state.paytablesByGame[code] = pt;
      if (res.resBody.data.game_name) state.paytablesByGame[res.resBody.data.game_name] = pt;
      return pt;
    }
    return state.enterData?.rules?.paytable || null;
  }

  async function openOrderDetail(orderId, openMotionImmediately = false) {
    const res = await apiCall('GET', '/api/bet/detail', { query: { order_id: orderId }, label: `查询注单明细 ${orderId}` });
    if (res.status !== 200 || res.resBody?.code !== 'ok') {
      showToast(`查单失败：${res.resBody?.msg || res.status}`);
      return;
    }
    const { order, details = [] } = res.resBody.data;
    const paytable = await ensurePaytableForGame(order.game_code || order.game_name);
    if (window.DPlayReplayStudio) {
      if (openMotionImmediately) {
        const hasWinRound = details.some((dt) => (dt.snapshot?.spin?.cascades || []).length > 0);
        if (!hasWinRound) {
          showToast('该注单未中奖（0 轮消除），为你打开完整注单详情');
        }
      }
      window.DPlayReplayStudio.openRichOrderDetailModal(order, details, res.resBody, {
        paytable,
        openMotionImmediately,
      });
      return;
    }
    openModal(`单局游戏明细回放 · ${order.order_id}`, `<pre class="json-pre">${escHtml(JSON.stringify(res.resBody, null, 2))}</pre>`);
  }

  function openPaytableModal() {
    const d = state.enterData;
    if (!d) {
      showToast('请先点击「进入 / 重连游戏」加载赔付表');
      return;
    }
    const rules = d.rules || {};
    const pt = rules.paytable || {};
    const scale = Number(rules.paytable_scale || 1);
    const skuObj = getSelectedSkuObj();
    const betMinor = skuObj ? parseMinor(skuObj.total) : MONEY_UNIT;
    const unitMinor = skuObj ? parseMinor(skuObj.spec.bet_size) * BigInt(skuObj.spec.bet_level) : MONEY_UNIT;

    const cols = Number(d.layout?.cols || 6);
    const tiers = cols === 5 ? ['3', '4', '5'] : ['3', '4', '5', '6'];
    const isGf = isGemfallGame(d.game_code);

    const rows = Object.entries(pt).map(([sym, map]) => {
      const cells = tiers.map((cnt) => {
        const raw = map[cnt];
        if (raw === undefined) return '<td>-</td>';
        if (scale === 10000) {
          const mult = (raw / 10000).toFixed(4).replace(/\.?0+$/, '');
          const amt = formatMinor(floorPayout(betMinor, raw, scale));
          return `<td><strong>${amt}</strong> <span class="muted small">(${mult}× · ${raw})</span></td>`;
        }
        const amt = formatMinor(BigInt(raw) * unitMinor);
        return `<td><strong>${amt}</strong> <span class="muted small">(${raw}分)</span></td>`;
      }).join('');
      return `<tr><td><span class="pill ${symClass(sym, d.game_code)}">${escHtml(symIcon(sym, d.game_code))} ${escHtml(symLabel(sym, d.game_code))}</span> <code>${escHtml(sym)}</code></td>${cells}</tr>`;
    }).join('');

    const ruleExtra = isGf
      ? `• <strong>镀金转${goldTargetLabel()}</strong>：第 2/3/4 列镀金宝石参与中奖后不消除，按中奖坐标逐颗转为${goldTargetLabel()}，同格多路只转一次。终盘只统计实际的 S。<br/>
         • <strong>同轮 WILD 统一替代择高</strong>：同一轮所有 🌈W 只能统一替代整轮总返奖最高的 1 种普通宝石（同分取小 ID A&lt;B&lt;...&lt;H，保留其他符号自然连线）；纯 W 连线按红宝 A 独立计奖。<br/>
         • <strong>双阶梯 & 无限追加免费局</strong>：主游戏阶梯 <code>${JSON.stringify(rules.ladder)}</code>，免费模式阶梯 <code>${JSON.stringify(rules.free_ladder)}</code>；终盘 3/4/5/6+ 颗 🌟S 送 10/12/14/16 次免费转，免费内可无上限 Retrigger 追加！`
      : (rules.max_win_multiplier
        ? `• 单转封顶上限：<strong>${rules.max_win_multiplier}× 总注</strong>（触顶立即停盘不消除）；终盘 ≥4 个夺宝(Scatter) 触发 8/10/12 次免费转。`
        : '• 顶部横轴 4 格参与第 2~5 列算路，百搭 (W) 可替代任意普通图标，自身纯连线不计奖。');

    const html = `
      <div class="explain-box">
        <strong>游戏规则大白话：</strong><br/>
        • 从最左第 1 列开始，向右连续至少 <strong>${rules.min_match || 3} 列</strong>出现相同图标即中奖，最高 <strong>${rules.max_ways}</strong> 路。<br/>
        • 当前选中档位总注：<strong>${escHtml(skuObj?.total || '--')}</strong>（下表已自动按当前档位 ×1 倍率折算单路奖金）。<br/>
        ${ruleExtra}
      </div>
      <table class="data-table">
        <thead><tr><th>符号</th>${tiers.map((t) => `<th>${t} 连</th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    openModal(`赔付表与玩法规则 · ${d.game_code}`, html);
  }

  function openModal(title, html) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = html;
    $('modal-backdrop').classList.remove('hidden');
  }

  // ------------------------------------------------------------------
  // 程序员抓包日志渲染 & curl 生成
  // ------------------------------------------------------------------
  function renderLogs() {
    const list = $('log-list');
    if (!state.logs.length) {
      list.innerHTML = '<div class="empty-cell">暂无请求记录</div>';
      $('log-detail').classList.add('hidden');
      return;
    }
    list.innerHTML = state.logs.map((l) => `
      <div class="log-row ${l.id === state.selectedLogId ? 'active' : ''}" data-log-id="${l.id}">
        <span class="method-tag m-${l.method}">${l.method}</span>
        <span class="log-path" title="${escHtml(l.label)}">${escHtml(l.path)}</span>
        <span class="${l.status >= 200 && l.status < 300 ? 'status-ok' : 'status-err'}">${l.status}</span>
        <span class="muted">${l.durationMs}ms</span>
      </div>
    `).join('');
    renderLogDetail();
  }

  function renderLogDetail() {
    const entry = state.logs.find((l) => l.id === state.selectedLogId);
    if (!entry) return;
    $('log-detail').classList.remove('hidden');
    $('detail-headline').textContent = `${entry.method} ${maskUrl(entry.displayUrl)} → HTTP ${entry.status} (${entry.durationMs}ms)`;
    $('detail-trace').textContent = `时间: ${entry.time} · X-Trace-Id: ${entry.traceId || '(无)'} · 用途: ${entry.label}`;

    const summaryEl = $('detail-plain-summary');
    const summaryInfo = window.DPlayOnboardingGuide?.explainApiLogEntry(entry);
    if (summaryEl && summaryInfo) {
      summaryEl.className = `log-plain-summary ${summaryInfo.tone === 'err' ? 'is-err' : 'is-ok'}`;
      summaryEl.innerHTML = `
        <div class="lps-title">${escHtml(summaryInfo.title)}</div>
        <div class="lps-text">${escHtml(summaryInfo.plain)}</div>
        ${summaryInfo.action ? `<div class="lps-action">${escHtml(summaryInfo.action)}</div>` : ''}`;
    } else if (summaryEl) {
      summaryEl.classList.add('hidden');
    }

    const viewer = $('detail-viewer');
    const reqObj = {
      url: maskUrl(entry.displayUrl),
      headers: entry.reqHeaders,
      body: entry.reqBody ?? null,
    };

    if (state.activeJsonTab === 'res') {
      if (window.DPlayJsonInspector) {
        window.DPlayJsonInspector.mountJsonTree(viewer, entry.resBody, {
          defaultExpandDepth: 2,
          showComments: true,
          showFullscreenBtn: true,
          fullscreenTitle: `响应体 JSON · ${entry.method} ${entry.path} (HTTP ${entry.status})`,
        });
      } else {
        viewer.innerHTML = `<pre class="json-pre">${escHtml(JSON.stringify(entry.resBody, null, 2))}</pre>`;
      }
    } else if (state.activeJsonTab === 'req') {
      if (window.DPlayJsonInspector) {
        window.DPlayJsonInspector.mountJsonTree(viewer, reqObj, {
          defaultExpandDepth: 3,
          showComments: true,
          showFullscreenBtn: true,
          fullscreenTitle: `请求体 Request · ${entry.method} ${entry.path}`,
        });
      } else {
        viewer.innerHTML = `<pre class="json-pre">${escHtml(JSON.stringify(reqObj, null, 2))}</pre>`;
      }
    } else if (state.activeJsonTab === 'fields') {
      if (window.DPlayJsonInspector) {
        window.DPlayJsonInspector.mountFieldGlossary(viewer, entry.resBody, reqObj);
      } else {
        viewer.innerHTML = '<div class="empty-cell">字段词典模块未加载</div>';
      }
    } else {
      const checks = entry.assertions || [];
      if (!checks.length) {
        viewer.innerHTML = '<div class="empty-cell">该接口无额外业务契约断言项</div>';
      } else {
        viewer.innerHTML = `<div class="ck-list">${checks.map((a) => `
          <div class="ck-item ${a.pass ? 'ck-pass' : 'ck-fail'}">
            <div class="ck-head">
              <span class="pill ${a.pass ? 'pill-green' : 'pill-red'}">${a.pass ? '✅ PASS' : '❌ FAIL'}</span>
              <strong>${escHtml(a.name)}</strong>
            </div>
            <div class="ck-detail">${escHtml(a.detail)}</div>
          </div>`).join('')}</div>`;
      }
    }
  }

  function buildCurl(entry) {
    const url = entry.displayUrl.replace(/^offline:\/\/mock-engine/, 'http://127.0.0.1:8090');
    const parts = [`curl -i -X ${entry.method}`];
    if (state.insecure && url.startsWith('https://')) parts.push('-k');
    Object.entries(entry.reqHeaders || {}).forEach(([k, v]) => {
      if (k === 'X-Proxy-Insecure') return;
      parts.push(`-H '${k}: ${v}'`);
    });
    if (entry.reqBody !== undefined) {
      parts.push(`-d '${JSON.stringify(entry.reqBody)}'`);
    }
    parts.push(`'${maskUrl(url)}'`);
    return parts.join(' \\\n  ');
  }

  // ------------------------------------------------------------------
  // 消除步进动画 & 自动连转（支持 0.25× 超慢 ~ 3× 极快 7 档实时变速）
  // ------------------------------------------------------------------
  // 7 档播放倍速比例（1x 下每步约 0.76s = 0.48s 物理动画 + 0.28s 落稳停顿，一步接一步清晰分明）
  const PLAYBACK_SPEED_MS = {
    '0.25x': 2600,
    '0.5x': 1420,
    '0.75x': 980,
    '1x': 760,
    '1.5x': 510,
    '2x': 380,
    '3x': 250,
  };

  function playbackStepMs(phase = '') {
    const base = PLAYBACK_SPEED_MS[state.playbackSpeed] || PLAYBACK_SPEED_MS['1x'];
    if (phase === 'initial') return Math.round(base * 0.68);
    if (phase === 'hit') return Math.round(base * 1.08);
    if (phase === 'vanish') return Math.round(base * 1.0);
    if (phase === 'move') return Math.round(base * 0.96);
    if (phase === 'place') return Math.round(base * 1.06);
    return base;
  }

  function updatePlayButtonLabel() {
    const btn = $('btn-step-play');
    if (btn) btn.textContent = state.playTimer ? '⏸ 暂停回放' : '▶ 自动回放';
  }

  function resolvePlaybackWaiters() {
    if (Array.isArray(state._playbackResolvers) && state._playbackResolvers.length) {
      const list = state._playbackResolvers.splice(0);
      list.forEach((fn) => fn());
    }
  }

  function waitForPlaybackDone() {
    if (!state.playTimer) return Promise.resolve();
    if (!state._playbackResolvers) state._playbackResolvers = [];
    return new Promise((resolve) => state._playbackResolvers.push(resolve));
  }

  function stopPlayback() {
    if (state.playTimer) {
      clearTimeout(state.playTimer);
      state.playTimer = null;
    }
    updatePlayButtonLabel();
    resolvePlaybackWaiters();
  }

  function startPlayback(fromBeginning = true) {
    stopPlayback();
    if (state.frames.length <= 1) return;
    if (fromBeginning || state.frameIndex >= state.frames.length - 1) {
      state.frameIndex = 0;
      renderCurrentFrame();
    }
    const scheduleTick = () => {
      const curPhase = state.frames[state.frameIndex]?.phase || '';
      state.playTimer = setTimeout(() => {
        if (state.frameIndex < state.frames.length - 1) {
          state.frameIndex += 1;
          renderCurrentFrame();
          if (state.frameIndex < state.frames.length - 1) {
            scheduleTick();
          } else {
            stopPlayback();
          }
        } else {
          stopPlayback();
        }
      }, playbackStepMs(curPhase));
    };
    scheduleTick();
    updatePlayButtonLabel();
  }

  function stopAutoSpin() {
    state.autoSpinRemaining = 0;
    state.autoSpinActive = false;
    $('btn-auto-spin').classList.remove('hidden');
    $('btn-stop-auto').classList.add('hidden');
    syncSpinButtonLabel();
  }

  async function runAutoSpin(count) {
    const rawWin = ($('inp-auto-stop-win')?.value || '').trim();
    const rawBal = ($('inp-auto-stop-bal')?.value || '').trim();
    const stopWinMinor = rawWin !== '' ? parseMinor(rawWin) : null;
    const stopBalMinor = rawBal !== '' ? parseMinor(rawBal) : null;
    if ((rawWin && stopWinMinor === null) || (rawBal && stopBalMinor === null)) {
      showToast('止盈和止损金额最多 4 位小数，请检查金额范围');
      return;
    }

    state.autoSpinActive = true;
    state.autoSpinRemaining = count;
    $('btn-auto-spin').classList.add('hidden');
    $('btn-stop-auto').classList.remove('hidden');
    syncSpinButtonLabel();

    while (state.autoSpinActive && state.autoSpinRemaining > 0) {
      // 免费局期间不消耗付费自动转次数，等免费局自然打完；普通主转每转扣 1 次自动转额度
      const consumingPaidSpin = !(state.freeSpin && state.freeSpin.active);
      if (consumingPaidSpin) {
        state.autoSpinRemaining -= 1;
      }
      syncSpinButtonLabel();

      const res = await doSpin();
      if (!res || res.status !== 200 || res.resBody?.code !== 'ok') break;
      const d = res.resBody.data;
      syncSpinButtonLabel();

      // 等本转的消除→下落→补位分解动画完整播完再进下一转，不腰斩动画
      await waitForPlaybackDone();

      // 策划 4.2 -> 7 止盈 (>=) / 止损 (<=) 压线精确检查（仅在非进行中免费局检查余额止损，单次赢分随时可触发止盈）
      if (stopWinMinor !== null && parseMinor(d.win) >= stopWinMinor) {
        showToast(`🎯 已达单次赢分止盈阈值（赢 ${d.win} >= ${formatMinor(stopWinMinor)}），自动停止连转`);
        break;
      }
      if (stopBalMinor !== null && !(d.free_spin && d.free_spin.active) && parseMinor(d.balance) <= stopBalMinor) {
        showToast(`🛡 已达余额止损阈值（余额 ${d.balance} <= ${formatMinor(stopBalMinor)}），自动停止连转`);
        break;
      }
      if (!state.autoSpinActive || (state.autoSpinRemaining <= 0 && !state.freeSpin?.active)) {
        break;
      }
      const waitMs = Math.max(220, Math.round(playbackStepMs() * 0.6));
      await new Promise((r) => setTimeout(r, waitMs));
    }
    stopAutoSpin();
  }

  // ------------------------------------------------------------------
  // 程序员一键全链路冒烟
  // ------------------------------------------------------------------
  async function runOneClickSmoke() {
    const box = $('smoke-result-box');
    box.classList.remove('hidden');
    box.innerHTML = '<div>🚀 正在执行 7 大接口全链路冒烟验收...</div>';
    const lines = [];
    const push = (ok, text) => {
      lines.push(`<div class="smoke-line ${ok ? 'smoke-pass' : 'smoke-fail'}">${ok ? '✅ PASS' : '❌ FAIL'} | ${escHtml(text)}</div>`);
      box.innerHTML = lines.join('');
    };

    const g = await apiCall('GET', '/api/lobby/games', { label: '[冒烟] 大厅列表' });
    push(g.status === 200 && (g.resBody?.data?.items?.length || 0) > 0, `GET /api/lobby/games (HTTP ${g.status})`);

    const a = await apiCall('GET', '/api/member/account', { label: '[冒烟] 账户余额' });
    push(a.status === 200 && !!a.resBody?.data?.balance, `GET /api/member/account (余额=${a.resBody?.data?.balance || '-'})`);

    const gc = $('sel-game').value;
    const e = await apiCall('GET', `/api/game/${gc}/enter`, { label: '[冒烟] 进游戏' });
    push(e.status === 200 && (e.resBody?.data?.sku?.length || 0) > 0, `GET /api/game/${gc}/enter (SKU数=${e.resBody?.data?.sku?.length || 0})`);
    if (e.status !== 200) return;
    state.enterData = e.resBody.data;
    renderSkuSelect(e.resBody.data.sku || []);

    const sku = e.resBody.data.free_spin?.active ? 'free' : $('sel-sku').value;
    const bad = await apiCall('POST', `/api/game/${gc}/spin`, {
      body: { order_id: genOrderId('bad'), sku, game_code: gc },
      label: '[冒烟] 未知字段拦截校验',
    });
    push(bad.status === 400 && bad.resBody?.code === 'invalid_request', `未知字段 game_code 拦截 (HTTP ${bad.status} ${bad.resBody?.code})`);

    const oid = genOrderId('smk');
    const sp = await doSpin({ customOrderId: oid, customSku: sku, label: '[冒烟] 正常旋转 Spin' });
    push(sp && sp.status === 200 && sp.assertions.every((x) => x.pass), `POST /spin + 契约断言 (HTTP ${sp?.status}, win=${sp?.resBody?.data?.win})`);

    const replay = await apiCall('POST', `/api/game/${gc}/spin`, {
      body: { order_id: oid, sku },
      label: '[冒烟] 同单幂等重放',
    });
    const same = replay.status === 200 && JSON.stringify(replay.resBody?.data) === JSON.stringify(sp?.resBody?.data);
    push(same, `同 order_id 幂等重放 (HTTP ${replay.status}, 返回一致=${same})`);

    const historyQuery = { limit: 5, include_summary: 1 };
    if (isGemfallGame(gc)) historyQuery.game_id = GEMFALL_ID;
    const h = await apiCall('GET', '/api/game/history', { query: historyQuery, label: '[冒烟] 历史列表' });
    push(h.status === 200 && Array.isArray(h.resBody?.data?.items), `GET /api/game/history (条数=${h.resBody?.data?.items?.length ?? '-'})`);

    const det = await apiCall('GET', '/api/bet/detail', { query: { order_id: sp?.resBody?.data?.order_id }, label: '[冒烟] 单局明细' });
    push(det.status === 200 && (det.resBody?.data?.details?.length || 0) >= 1, `GET /api/bet/detail (快照转数=${det.resBody?.data?.details?.length ?? 0})`);

    const lv = await apiCall('POST', `/api/game/${gc}/leave`, { label: '[冒烟] 退出游戏' });
    push(lv.status === 200 && lv.resBody?.code === 'ok', `POST /api/game/${gc}/leave (HTTP ${lv.status})`);

    const a2 = await apiCall('GET', '/api/member/account', { label: '[冒烟] 退出后验证会话有效' });
    push(a2.status === 200 && a2.resBody?.code === 'ok', `退出后登录态仍有效 (HTTP ${a2.status})`);
  }

  // ------------------------------------------------------------------
  // 大厅 URL 承接解析（/game/<game_code>?access_token=...&lang=zh&return_url=...）
  // ------------------------------------------------------------------
  function parseLandingParams() {
    const params = new URLSearchParams(window.location.search);
    const token = (params.get('access_token') || '').trim();
    const apiBase = (params.get('api_base') || '').trim();
    const lang = (params.get('lang') || '').trim();
    const returnUrl = (params.get('return_url') || '').trim();
    const modeParam = (params.get('mode') || '').trim();

    let gameCode = (params.get('game_code') || '').trim();
    const pathMatch = window.location.pathname.match(/^\/game\/([^/]+)/);
    if (!gameCode && pathMatch) gameCode = decodeURIComponent(pathMatch[1]);
    if (!gameCode && window.location.pathname.startsWith('/royale')) gameCode = 'casual-cascade-voyage';
    if (!gameCode && window.location.pathname.startsWith('/cruise')) gameCode = 'casual-cascade-cruise';
    if (!gameCode && (window.location.pathname.startsWith('/gemfall') || window.location.pathname.startsWith('/casual-cascade-gemfall'))) {
      gameCode = 'casual-cascade-gemfall';
    }

    if (apiBase) {
      state.mode = 'real';
      state.apiBase = apiBase;
      $('sel-mode').value = 'real';
      $('inp-api-base').value = apiBase;
    } else if (modeParam === 'real' || modeParam === 'offline') {
      state.mode = modeParam;
      $('sel-mode').value = modeParam;
    }

    if (token) {
      state.authType = 'token';
      state.accessToken = token;
      $('sel-auth-type').value = 'token';
      $('inp-token').value = token;
    }

    if (gameCode) {
      state.currentGame = gameCode;
      $('sel-game').value = gameCode;
    }

    if (token || gameCode || returnUrl) {
      state.landing = { token, gameCode: gameCode || state.currentGame, lang, returnUrl };
      const banner = $('lobby-landing-banner');
      banner.classList.remove('hidden');
      const masked = token ? `${token.slice(0, 5)}***${token.slice(-4)}` : '(未传 token，走演示会员)';
      $('landing-summary').innerHTML = `来源参数：<strong>game_code</strong>=<code>${escHtml(state.landing.gameCode)}</code> · <strong>access_token</strong>=<code>${escHtml(masked)}</code>${lang ? ` · <strong>lang</strong>=<code>${escHtml(lang)}</code>` : ''}`;
      if (returnUrl) {
        const retBtn = $('btn-return-lobby');
        retBtn.href = returnUrl;
        retBtn.classList.remove('hidden');
      }
    }
  }

  function syncConfigVisibility() {
    const isReal = state.mode === 'real';
    $('wrap-api-base').classList.toggle('hidden', !isReal);
    $('wrap-real-opts').classList.toggle('hidden', !isReal);
    $('scenario-bar').classList.toggle('hidden', isReal);

    $('wrap-member-id').classList.toggle('hidden', state.authType !== 'dev');
    $('wrap-token').classList.toggle('hidden', state.authType !== 'token');
    $('wrap-login').classList.toggle('hidden', state.authType !== 'login');
  }

  // ------------------------------------------------------------------
  // 事件绑定与初始化
  // ------------------------------------------------------------------
  function bindEvents() {
    document.querySelectorAll('.seg-btn[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.seg-btn[data-view]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.view = btn.dataset.view;
        const ws = $('workspace');
        ws.classList.remove('view-plain', 'view-dev');
        if (state.view === 'plain') ws.classList.add('view-plain');
        if (state.view === 'dev') ws.classList.add('view-dev');
      });
    });

    document.querySelectorAll('.icon-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.iconMode === state.iconMode);
      btn.addEventListener('click', () => {
        document.querySelectorAll('.icon-mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.iconMode = btn.dataset.iconMode;
        localStorage.setItem('dplay-mock-icon-mode', state.iconMode);
        renderCurrentFrame();
      });
    });

    $('btn-theme-toggle').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    $('btn-onboarding-guide')?.addEventListener('click', () => {
      window.DPlayOnboardingGuide?.openOnboardingModal('arch', state.envDomains);
    });
    $('btn-rule-guide')?.addEventListener('click', () => {
      window.DPlayReplayStudio?.openRuleGuideModal(state.currentGame);
    });
    $('btn-game-guide')?.addEventListener('click', () => {
      window.DPlayReplayStudio?.openRuleGuideModal(state.currentGame);
    });

    $('sel-mode').addEventListener('change', (e) => {
      state.mode = e.target.value;
      if (state.mode === 'offline') state.activeEnvId = 'offline';
      else if (state.activeEnvId === 'offline') state.activeEnvId = 'local';
      renderEnvPresets();
      syncConfigVisibility();
      syncDomainInputs();
      refreshLobbyAndAccount().then(() => {
        if (state.activeStage === 'game') enterGame($('sel-game').value);
      });
    });

    $('inp-api-base').addEventListener('change', (e) => {
      state.apiBase = e.target.value.trim();
      state.envDomains.api_svc = state.apiBase;
      if ($('inp-env-api-svc')) $('inp-env-api-svc').value = state.apiBase;
    });

    // 环境预设切换与 5 域名面板交互
    $('env-preset-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-env-id]');
      if (!btn) return;
      selectEnvPreset(btn.dataset.envId, true);
    });
    $('btn-toggle-domains')?.addEventListener('click', () => {
      state.domainsPanelOpen = !state.domainsPanelOpen;
      syncDomainInputs();
    });
    $('btn-probe-domains')?.addEventListener('click', probeAllDomains);
    ['api_svc', 'api_admin', 'admin_web', 'lobby_web', 'fe_game'].forEach((key) => {
      const idMap = {
        api_svc: 'inp-env-api-svc',
        api_admin: 'inp-env-api-admin',
        admin_web: 'inp-env-admin-web',
        lobby_web: 'inp-env-lobby-web',
        fe_game: 'inp-env-fe-game',
      };
      $(idMap[key])?.addEventListener('change', (e) => {
        state.envDomains[key] = e.target.value.trim();
        if (key === 'api_svc') {
          state.apiBase = state.envDomains.api_svc;
          $('inp-api-base').value = state.apiBase;
        }
        renderLobbyGamesGrid();
      });
    });
    document.querySelectorAll('[data-probe-key]').forEach((btn) => {
      btn.addEventListener('click', () => probeSingleDomain(btn.dataset.probeKey));
    });
    document.querySelectorAll('[data-open-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const u = (state.envDomains[btn.dataset.openKey] || '').trim();
        if (!u) { showToast('请先填写该域名地址'); return; }
        window.open(u, '_blank', 'noopener');
      });
    });
    $('btn-open-fe-token')?.addEventListener('click', () => {
      const u = buildFeLaunchUrl($('sel-game').value);
      if (!u) { showToast('请先填写游戏前端 H5 域名（fe）'); return; }
      window.open(u, '_blank', 'noopener');
    });
    $('btn-save-custom-env')?.addEventListener('click', () => {
      localStorage.setItem('dplay-mock-custom-env', JSON.stringify(state.envDomains));
      state.activeEnvId = 'custom';
      localStorage.setItem('dplay-mock-env-id', 'custom');
      renderEnvPresets();
      showToast('💾 已保存到浏览器本地自定义环境');
    });

    // 大厅 / 游戏主流程切换与大厅卡片动作
    $('tab-stage-lobby')?.addEventListener('click', () => {
      setActiveStage('lobby');
      refreshLobbyAndAccount();
    });
    $('tab-stage-game')?.addEventListener('click', () => setActiveStage('game'));
    $('btn-open-lobby')?.addEventListener('click', () => {
      setActiveStage('lobby');
      refreshLobbyAndAccount();
    });
    $('btn-lobby-fetch')?.addEventListener('click', () => refreshLobbyAndAccount());
    $('btn-lobby-add')?.addEventListener('click', async () => {
      const res = await apiCall('POST', '/api/member/account/add', {
        body: { request_id: genOrderId('add'), amount: '500.00', remark: 'mock-lobby-deposit' },
        label: '大厅上分 +500.00',
      });
      if (res.status === 200 && res.resBody?.code === 'ok') {
        showToast('✅ 大厅上分 +500.00 成功');
        await refreshLobbyAndAccount();
      } else {
        showToast(`大厅上分失败 (HTTP ${res.status}: ${res.resBody?.code || ''})`);
      }
    });
    $('btn-lobby-del')?.addEventListener('click', async () => {
      const res = await apiCall('POST', '/api/member/account/del', {
        body: { request_id: genOrderId('del'), amount: '100.00', remark: 'mock-lobby-withdraw' },
        label: '大厅下分 -100.00',
      });
      if (res.status === 200 && res.resBody?.code === 'ok') {
        showToast('✅ 大厅下分 -100.00 成功');
        await refreshLobbyAndAccount();
      } else {
        showToast(`大厅下分失败 (HTTP ${res.status}: ${res.resBody?.code || ''})`);
      }
    });
    $('lobby-games-grid')?.addEventListener('click', (e) => {
      const enterBtn = e.target.closest('[data-lobby-enter]');
      if (enterBtn) {
        const gc = enterBtn.dataset.lobbyEnter;
        setActiveStage('game');
        enterGame(gc);
        return;
      }
      const feBtn = e.target.closest('[data-lobby-fe]');
      if (feBtn) {
        const u = buildFeLaunchUrl(feBtn.dataset.lobbyFe);
        if (!u) { showToast('未配置游戏前端 H5 域名'); return; }
        if (!state.accessToken) showToast('⚠️ 当前未持 access_token，已打开不带令牌的前端页面（可先登录再跳）');
        window.open(u, '_blank', 'noopener');
      }
    });

    $('chk-insecure').addEventListener('change', (e) => {
      state.insecure = e.target.checked;
    });

    $('sel-auth-type').addEventListener('change', (e) => {
      state.authType = e.target.value;
      syncConfigVisibility();
    });

    $('sel-member-id').addEventListener('change', (e) => {
      state.memberId = e.target.value;
      enterGame($('sel-game').value);
    });

    $('inp-token').addEventListener('change', (e) => {
      state.accessToken = e.target.value.trim();
    });

    $('btn-login').addEventListener('click', async () => {
      const res = await apiCall('POST', '/api/member/login', {
        body: {
          merchant: $('inp-merchant').value.trim() || 'demo',
          member: $('inp-username').value.trim(),
          password: $('inp-password').value,
        },
        label: '账号密码登录获取 access_token',
      });
      if (res.status === 200 && res.resBody?.code === 'ok' && res.resBody.data?.access_token) {
        state.accessToken = res.resBody.data.access_token;
        $('inp-token').value = state.accessToken;
        showToast('✅ 登录成功，已获取 access_token');
        await refreshLobbyAndAccount();
        if (state.activeStage === 'game') await enterGame($('sel-game').value);
      } else {
        renderPlainError('登录失败', res);
      }
    });

    $('btn-register')?.addEventListener('click', async () => {
      const merchant = $('inp-merchant').value.trim() || 'demo';
      const member = $('inp-username').value.trim();
      const password = $('inp-password').value;
      const reg = await apiCall('POST', '/api/member/register', {
        body: { merchant, member, password, currency: 'SC' },
        label: '注册新测试会员',
      });
      if (reg.status === 200 && reg.resBody?.code === 'ok') {
        showToast('✅ 注册成功，正在自动登录...');
        $('btn-login').click();
      } else {
        renderPlainError('注册失败', reg);
      }
    });

    $('btn-refresh-token')?.addEventListener('click', async () => {
      const res = await apiCall('POST', '/api/member/refresh', { label: '刷新 access_token 令牌' });
      if (res.status === 200 && res.resBody?.data?.access_token) {
        state.accessToken = res.resBody.data.access_token;
        $('inp-token').value = state.accessToken;
        syncLobbyAccountStrip();
        showToast('✅ 令牌续期成功');
      } else {
        showToast(`续期失败 (HTTP ${res.status})`);
      }
    });

    $('btn-logout')?.addEventListener('click', async () => {
      await apiCall('POST', '/api/member/logout', { label: '登出当前账号' });
      state.accessToken = '';
      $('inp-token').value = '';
      state.account = null;
      syncLobbyAccountStrip();
      showToast('已登出并清空本地 access_token');
    });

    $('btn-refresh-lobby').addEventListener('click', () => refreshLobbyAndAccount());

    $('btn-topup').addEventListener('click', async () => {
      if (state.mode === 'real' && state.authType !== 'dev' && state.accessToken) {
        const res = await apiCall('POST', '/api/member/account/add', {
          body: { request_id: genOrderId('add'), amount: '1000.00', remark: 'mock-client-topup' },
          label: '玩家大厅上分 +1000.00',
        });
        if (res.status === 200 && res.resBody?.code === 'ok') {
          showToast('✅ 已上分 +1000.00');
          await refreshLobbyAndAccount();
          return;
        }
        showToast(`上分失败 (HTTP ${res.status}: ${res.resBody?.code || ''})`);
        return;
      }
      const mid = Number(state.account?.member_id || state.memberId || 1);
      const res = await apiCall('POST', '/core/account/add', {
        body: { member_id: mid, request_id: genOrderId('add'), amount: '1000.00', remark: 'mock-client-topup' },
        label: '测试充值 +1000.00',
      });
      if (res.status === 200 && res.resBody?.code === 'ok') {
        showToast('✅ 已充值 +1000.00');
        await refreshLobbyAndAccount();
      } else {
        showToast(`充值失败 (HTTP ${res.status}，真实后端需 -dev 启动或先登录)`);
      }
    });

    $('btn-sim-lobby-launch').addEventListener('click', () => {
      const tok = state.accessToken || 'lobby-demo-token-001';
      const gc = $('sel-game').value;
      const params = new URLSearchParams({
        access_token: tok,
        game_code: gc,
        lang: 'zh',
        mode: state.mode,
        return_url: window.location.origin + '/',
      });
      if (state.mode === 'real') params.set('api_base', state.apiBase);
      const url = `${window.location.origin}/game/${encodeURIComponent(gc)}?${params.toString()}`;
      window.open(url, '_blank');
    });

    $('sel-game').addEventListener('change', (e) => enterGame(e.target.value));
    $('sel-sku').addEventListener('change', () => {
      $('kpi-bet').textContent = getSelectedSkuObj()?.total || '--';
      renderSkuStudio();
    });

    // 可视化 SKU 筹码控制台交互
    $('btn-toggle-sku-drawer')?.addEventListener('click', () => {
      state.skuDrawerOpen = !state.skuDrawerOpen;
      renderSkuStudio();
    });
    $('btn-sku-min')?.addEventListener('click', () => {
      const list = getEnabledSkusSorted();
      if (list.length) selectSkuCode(list[0].sku);
    });
    $('btn-sku-max')?.addEventListener('click', () => {
      const list = getEnabledSkusSorted();
      if (list.length) selectSkuCode(list[list.length - 1].sku);
    });
    $('btn-sku-default')?.addEventListener('click', () => {
      const skus = state.enterData?.sku || [];
      const def = skus.find((s) => s.default && s.enabled !== false) || getEnabledSkusSorted()[0];
      if (def) selectSkuCode(def.sku);
    });
    $('btn-sku-prev')?.addEventListener('click', () => {
      const list = getEnabledSkusSorted();
      const cur = getSelectedSkuObj();
      const idx = cur ? list.findIndex((s) => s.sku === cur.sku) : -1;
      if (idx > 0) selectSkuCode(list[idx - 1].sku);
    });
    $('btn-sku-next')?.addEventListener('click', () => {
      const list = getEnabledSkusSorted();
      const cur = getSelectedSkuObj();
      const idx = cur ? list.findIndex((s) => s.sku === cur.sku) : -1;
      if (idx >= 0 && idx < list.length - 1) selectSkuCode(list[idx + 1].sku);
    });
    $('sku-matrix-body')?.addEventListener('click', (e) => {
      const skus = state.enterData?.sku || [];
      const cur = getSelectedSkuObj() || skus[0];
      const pickBtn = e.target.closest('[data-sku-pick]');
      if (pickBtn) {
        selectSkuCode(pickBtn.dataset.skuPick);
        return;
      }
      const modeBtn = e.target.closest('[data-sku-mode]');
      if (modeBtn) {
        const m = modeBtn.dataset.skuMode;
        const hit = skus.find((s) => (s.mode || 'normal') === m && s.enabled !== false);
        if (hit) selectSkuCode(hit.sku);
        return;
      }
      const sizeBtn = e.target.closest('[data-sku-size]');
      if (sizeBtn && cur) {
        const sz = sizeBtn.dataset.skuSize;
        const lv = Number(cur.spec?.bet_level ?? 1);
        const mode = cur.mode || 'normal';
        const exact = skus.find((s) => (s.mode || 'normal') === mode && String(s.spec?.bet_size) === sz && Number(s.spec?.bet_level) === lv && s.enabled !== false)
          || skus.find((s) => (s.mode || 'normal') === mode && String(s.spec?.bet_size) === sz && s.enabled !== false);
        if (exact) selectSkuCode(exact.sku);
        return;
      }
      const lvBtn = e.target.closest('[data-sku-level]');
      if (lvBtn && cur) {
        const lv = Number(lvBtn.dataset.skuLevel);
        const sz = String(cur.spec?.bet_size ?? '');
        const mode = cur.mode || 'normal';
        const exact = skus.find((s) => (s.mode || 'normal') === mode && String(s.spec?.bet_size) === sz && Number(s.spec?.bet_level) === lv && s.enabled !== false)
          || skus.find((s) => (s.mode || 'normal') === mode && Number(s.spec?.bet_level) === lv && s.enabled !== false);
        if (exact) selectSkuCode(exact.sku);
      }
    });

    // /enter 与 /spin 全参数面板切换
    document.querySelectorAll('.params-tab').forEach((btn) => {
      btn.addEventListener('click', () => setParamsTab(btn.dataset.ptab));
    });
    $('btn-enter').addEventListener('click', () => enterGame($('sel-game').value));
    $('btn-paytable').addEventListener('click', openPaytableModal);

    const handleLeave = async () => {
      const res = await apiCall('POST', `/api/game/${state.currentGame}/leave`, { label: `退出游戏 ${state.currentGame}` });
      if (res.status === 200 && res.resBody?.code === 'ok') {
        showToast('✅ 已退出当前游戏（不退账号，进行中的免费旋转仍保留）');
      } else {
        renderPlainError('退出游戏失败', res);
      }
    };
    $('btn-leave').addEventListener('click', handleLeave);
    $('btn-banner-leave').addEventListener('click', handleLeave);

    $('btn-spin').addEventListener('click', () => doSpin());
    $('btn-auto-spin').addEventListener('click', () => {
      const n = Number($('sel-auto-count')?.value || 10) || 10;
      runAutoSpin(n);
    });
    $('btn-stop-auto').addEventListener('click', stopAutoSpin);

    // 点击盘面任意格子弹出动态折算赔率与特殊机制预览卡（策划 4.2 -> 11）
    const onBoardCellClick = (e) => {
      const cell = e.target.closest('.cell[data-cell-sym]');
      if (!cell) return;
      showCellPreview(cell.dataset.cellSym, cell.dataset.cellCoord || '');
    };
    $('mid-board-grid')?.addEventListener('click', onBoardCellClick);
    $('top-board-grid')?.addEventListener('click', onBoardCellClick);

    // 消除步骤播放器
    $('btn-step-init').addEventListener('click', () => { stopPlayback(); state.frameIndex = 0; renderCurrentFrame(); });
    $('btn-step-prev').addEventListener('click', () => { stopPlayback(); if (state.frameIndex > 0) { state.frameIndex -= 1; renderCurrentFrame(); } });
    $('btn-step-next').addEventListener('click', () => { stopPlayback(); if (state.frameIndex < state.frames.length - 1) { state.frameIndex += 1; renderCurrentFrame(); } });
    $('btn-step-final').addEventListener('click', () => { stopPlayback(); state.frameIndex = state.frames.length - 1; renderCurrentFrame(); });
    $('btn-step-play').addEventListener('click', () => {
      if (state.playTimer) stopPlayback();
      else startPlayback(true);
    });
    const speedSel = $('sel-playback-speed');
    if (speedSel) {
      if (PLAYBACK_SPEED_MS[state.playbackSpeed]) speedSel.value = state.playbackSpeed;
      speedSel.addEventListener('change', (e) => {
        state.playbackSpeed = e.target.value;
        localStorage.setItem('dplay-mock-speed', state.playbackSpeed);
        if (state.playTimer) startPlayback(false);
        showToast(`⏱ 播放速度已切换为 ${speedSel.options[speedSel.selectedIndex]?.text || state.playbackSpeed}`);
      });
    }
    $('btn-open-motion')?.addEventListener('click', openCurrentSpinMotion);
    $('btn-open-ways')?.addEventListener('click', openCurrentSpinWays);

    // 离线剧本按钮（事件委托，支持按当前游戏动态渲染不同专属剧本）
    renderScenarioBar();
    $('scenario-bar')?.addEventListener('click', async (e) => {
      const chip = e.target.closest('.chip[data-scenario]');
      if (!chip) return;
      const sc = chip.dataset.scenario;
      const res = await apiCall('POST', '/mock/scenario', { body: { scenario: sc }, label: `离线剧本: ${sc}` });
      if (res.status !== 200) return;
      if (sc !== 'reset') state.activeScenario = sc;
      else state.activeScenario = 'random';
      renderScenarioBar();

      if (sc === 'reset') {
        showToast('♻️ 离线演示余额与记录已全部重置');
        await refreshLobbyAndAccount();
        await enterGame($('sel-game').value);
        await loadHistory(true);
      } else if (sc === 'capped') {
        if ($('sel-game').value !== 'casual-cascade-cruise') {
          await enterGame('casual-cascade-cruise');
        }
        showToast('🎬 已预设 2500× 封顶剧本（cruise），点「旋转 Spin」即可触发！');
      } else if (sc === 'wild_choice' || sc === 'retrigger' || sc.startsWith('gold_to_wild_')) {
        if (!isGemfallGame($('sel-game').value)) {
          await enterGame('casual-cascade-gemfall');
        }
        const extraHint = sc === 'retrigger' && !state.freeSpin?.active
          ? '（第 1 转先进 10 次免费，下一次免费转自动再送 10 次）'
          : '';
        showToast(`🎬 已预设宝石狂潮剧本「${sc}」${extraHint}，点「旋转 Spin」生效！`);
      } else if (sc === 'free_spin') {
        if (!isGemfallGame($('sel-game').value) && $('sel-game').value !== 'casual-cascade-cruise') {
          await enterGame('casual-cascade-gemfall');
        }
        showToast('🎬 已预设必进免费局剧本，点「旋转 Spin」即可触发！');
      } else {
        showToast('🎬 已预设下一转剧本，点「旋转 Spin」生效！');
      }
    });

    // 历史与详情
    $('btn-load-history').addEventListener('click', () => loadHistory(false));
    $('sel-history-range').addEventListener('change', () => loadHistory(false));
    $('history-tbody').addEventListener('click', (e) => {
      const btnDetail = e.target.closest('.btn-view-detail');
      if (btnDetail) {
        openOrderDetail(btnDetail.dataset.oid, false);
        return;
      }
      const btnMotion = e.target.closest('.btn-view-motion');
      if (btnMotion) {
        openOrderDetail(btnMotion.dataset.oid, true);
      }
    });

    // 程序员异常与幂等演练工具箱
    $('btn-test-idem').addEventListener('click', async () => {
      if (!state.lastClientOrderId) {
        showToast('请先正常点一次「旋转 Spin」，再测试同单重试');
        return;
      }
      const res = await doSpin({
        customOrderId: state.lastClientOrderId,
        customSku: state.lastRequestSku,
        label: `[幂等重试] 重发 ${state.lastClientOrderId}`,
      });
      if (res && res.status === 200) showToast('✅ 幂等重放成功：200 原样返回，未重复扣款');
    });

    $('btn-test-conflict').addEventListener('click', async () => {
      if (!state.lastClientOrderId || !state.enterData?.sku?.length) {
        showToast('请先正常点一次「旋转 Spin」，再测试同单换档冲突');
        return;
      }
      const alt = state.enterData.sku.find((s) => s.sku !== state.lastRequestSku);
      if (!alt) return;
      await doSpin({
        customOrderId: state.lastClientOrderId,
        customSku: alt.sku,
        label: `[冲突测试] 同单 ${state.lastClientOrderId} 换档 ${alt.sku}`,
      });
    });

    $('btn-test-invalid-sku').addEventListener('click', () =>
      doSpin({ customOrderId: genOrderId('inv'), customSku: 'invalidSkuNotExist999', label: '[异常测试] 非法 SKU' })
    );

    $('btn-test-unknown-field').addEventListener('click', () =>
      doSpin({
        customBody: { order_id: genOrderId('unk'), sku: $('sel-sku').value, game_code: state.currentGame },
        label: '[异常测试] 多余未知字段 game_code',
      })
    );

    $('btn-test-reconnect').addEventListener('click', () => enterGame($('sel-game').value));
    $('btn-test-smoke').addEventListener('click', runOneClickSmoke);

    // 抓包日志交互
    $('log-list').addEventListener('click', (e) => {
      const row = e.target.closest('.log-row');
      if (!row) return;
      state.selectedLogId = row.dataset.logId;
      renderLogs();
    });
    document.querySelectorAll('.jtab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.jtab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.activeJsonTab = tab.dataset.jtab;
        renderLogDetail();
      });
    });
    $('chk-mask-token').addEventListener('change', renderLogDetail);
    $('btn-clear-logs').addEventListener('click', () => { state.logs = []; state.selectedLogId = null; renderLogs(); });
    $('btn-expand-json')?.addEventListener('click', () => {
      const entry = state.logs.find((l) => l.id === state.selectedLogId);
      if (!entry || !window.DPlayJsonInspector) return;
      const isReq = state.activeJsonTab === 'req';
      const payload = isReq
        ? { url: maskUrl(entry.displayUrl), headers: entry.reqHeaders, body: entry.reqBody ?? null }
        : entry.resBody;
      window.DPlayJsonInspector.openFullscreenJsonModal(
        `${isReq ? '请求体' : '响应体'} JSON · ${entry.method} ${entry.path} (HTTP ${entry.status})`,
        payload
      );
    });
    $('btn-copy-curl').addEventListener('click', async () => {
      const entry = state.logs.find((l) => l.id === state.selectedLogId);
      if (!entry) return;
      if (window.DPlayJsonInspector) {
        await window.DPlayJsonInspector.copyText(buildCurl(entry), '📋 已复制完整 curl 命令');
      } else {
        await navigator.clipboard.writeText(buildCurl(entry));
        showToast('📋 已复制 curl 命令');
      }
    });
    $('btn-copy-json').addEventListener('click', async () => {
      const entry = state.logs.find((l) => l.id === state.selectedLogId);
      if (!entry) return;
      const isReq = state.activeJsonTab === 'req';
      const payload = isReq
        ? { url: maskUrl(entry.displayUrl), headers: entry.reqHeaders, body: entry.reqBody ?? null }
        : entry.resBody;
      const text = JSON.stringify(payload, null, 2);
      if (window.DPlayJsonInspector) {
        await window.DPlayJsonInspector.copyText(text, `📋 已复制完整${isReq ? '请求' : '响应'} JSON`);
      } else {
        await navigator.clipboard.writeText(text);
        showToast('📋 已复制响应 JSON');
      }
    });

    // 点击主盘面一步步分解动作进度灯带上的任意轮次或步骤胶囊，直接定格重播该步物理动画
    $('board-step-strip')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bss-frame]');
      if (!btn) return;
      const fi = Number(btn.dataset.bssFrame);
      if (!Number.isNaN(fi) && fi >= 0 && fi < state.frames.length) {
        stopPlayback();
        state.frameIndex = fi;
        renderCurrentFrame();
      }
    });

    // 弹窗关闭
    $('modal-close').addEventListener('click', () => $('modal-backdrop').classList.add('hidden'));
    $('modal-backdrop').addEventListener('click', (e) => {
      if (e.target === $('modal-backdrop')) $('modal-backdrop').classList.add('hidden');
    });
  }

  window.__dplayBuildReplayFrames = buildReplayFrames;

  async function init() {
    applyTheme(state.theme);
    bindEvents();
    parseLandingParams();
    syncConfigVisibility();

    try {
      const meta = await fetch('/meta').then((r) => r.json());
      if (Array.isArray(meta?.env_presets) && meta.env_presets.length) {
        state.envPresets = meta.env_presets;
      }
      if (meta?.default_api_base && !state.landing?.apiBase) {
        state.apiBase = meta.default_api_base;
        state.envDomains.api_svc = meta.default_api_base;
        $('inp-api-base').value = meta.default_api_base;
      }
      if (meta?.voyage_config_source) {
        $('meta-source-note').textContent = `离线仿真配置源：已读取本机真实 config.json`;
      }
      renderEnvPresets();
      syncDomainInputs();
    } catch {
      // ignore
    }

    await refreshLobbyAndAccount();
    await enterGame(state.currentGame);
    await loadHistory(true);
    if (window.location.hash === '#history') $('history').scrollIntoView({ block: 'center' });
  }

  init();
})();
