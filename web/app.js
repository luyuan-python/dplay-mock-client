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
    lastPrevBalance: null,
    paytablesByGame: {},

    // 消除步进回放状态：frames = [{ label, top, mid, winCells, winTopCells, placedCells, placedTopCols, cascade, isFinal, isCapped }]
    frames: [],
    frameIndex: 0,
    playTimer: null,
    autoSpinRemaining: 0,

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
  function parseMinor(str) {
    const s = String(str || '0').trim();
    const neg = s.startsWith('-');
    const clean = neg ? s.slice(1) : s;
    const [w, f = ''] = clean.split('.');
    const val = parseInt(w || '0', 10) * 100 + parseInt(f.padEnd(2, '0').slice(0, 2), 10);
    return neg ? -val : val;
  }

  function formatMinor(minor) {
    const neg = minor < 0;
    const v = Math.abs(minor);
    return `${neg ? '-' : ''}${Math.floor(v / 100)}.${String(v % 100).padStart(2, '0')}`;
  }

  function symIcon(id) {
    return SYMBOL_META[id]?.icon || '❓';
  }

  function symLabel(id) {
    return SYMBOL_META[id]?.name || id;
  }

  function symClass(id) {
    return SYMBOL_META[id]?.cls || 'rg-sym-K';
  }

  function renderSymbolVisual(sym) {
    if (state.iconMode === 'sprite' && SPRITE_MAP[sym]) {
      const [x, y, w, h] = SPRITE_MAP[sym];
      return `<span class="sprite-wrap"><span class="sprite-icon" style="width:${w}px;height:${h}px;background-position:-${x}px -${y}px;"></span></span>`;
    }
    return `<span class="cell-icon">${escHtml(symIcon(sym))}</span>`;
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
    if (status === 200 && json.code === 'ok' && path.endsWith('/spin') && json.data) {
      const d = json.data;
      const cascades = d.spin?.cascades || [];
      let sum = 0;
      let stepSumOk = true;
      for (const c of cascades) {
        const cm = parseMinor(c.win);
        sum += cm;
        if (!d.capped) {
          const wsum = (c.wins || []).reduce((acc, w) => acc + parseMinor(w.pay), 0);
          if (wsum * (c.multiplier || 1) !== cm) stepSumOk = false;
        }
      }
      const winMinor = parseMinor(d.win);
      ok('各轮消除奖金之和 == 单转总奖金', sum === winMinor, `Σcascades=${formatMinor(sum)} vs data.win=${d.win}`);
      ok('每轮中奖明细之和 == 本轮奖金', stepSumOk, d.capped ? '触发 2500x 封顶裁切，豁免未裁切等式' : (stepSumOk ? '全部吻合，一分不差' : '存在偏差'));
      if (d.free_spin) {
        const fs = d.free_spin;
        ok('免费局次数守恒 (completed + remaining == total)', fs.completed_spins + fs.remaining_spins === fs.total_spins, `${fs.completed_spins} + ${fs.remaining_spins} == ${fs.total_spins}`);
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
      const icon = isVoyage ? '🚢' : (isCruise ? '🛳️' : '🎰');
      const desc = isVoyage
        ? '4×6 主盘 + 顶部 4 格横轴 · 10,000 路 · 百搭 W 替代 · 单转即结'
        : (isCruise ? '纯 4×6 实体纸圈轴带 · 4,096 路 · 夺宝免费转 · 2,500× 封顶' : `玩法类型：${g.game_type}`);
      const coverHtml = g.cover_url
        ? `<img class="lobby-card-cover" src="${escHtml(g.cover_url)}" alt="${escHtml(g.game_name)}" onerror="this.style.display='none'" />`
        : `<div class="lobby-card-art ${isCruise ? 'art-cruise' : 'art-voyage'}"><span>${icon}</span></div>`;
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
    renderSkuSelect(d.sku || []);
    renderFreeSpinBanner();

    const initBoard = state.freeSpin?.last_board || d.initial_board;
    state.frames = [{
      label: state.freeSpin ? '断线重连恢复盘面' : '初始停轴盘面',
      top: initBoard.top_board || null,
      mid: initBoard.mid_board || [],
      winCells: new Set(),
      winTopCells: new Set(),
      placedCells: new Set(),
      placedTopCols: new Set(),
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
      $('plain-explain-body').innerHTML = `
        <div class="explain-box">
          <strong>✅ 已进入 ${escHtml(d.game_code)}</strong><br/>
          盘面为 <strong>${d.layout?.rows} 行 × ${d.layout?.cols} 列</strong>${d.layout?.top_board ? ' + 顶部 4 格横轴' : '（纯实体轴带，无顶轴）'}，共加载 <strong>${(d.sku || []).length}</strong> 个下注档位。点上方绿色按钮<strong>「▶ 旋转 Spin」</strong>即可开奖！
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
    const orderId = customOrderId || genOrderId(isFree ? 'fs' : 'sp');
    const body = customBody || { order_id: orderId, sku: skuCode };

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

    renderAccount();
    renderFreeSpinBanner();
    $('val-last-order').textContent = d.order_id;
    $('kpi-bet').textContent = betDisplay;
    $('kpi-win').textContent = d.win;
    $('kpi-cascades').textContent = String((d.spin?.cascades || []).length);

    // 推演每一步盘面帧（initial -> cascade 0..k-1 -> final）
    state.frames = buildReplayFrames(d);
    state.frameIndex = state.frames.length > 1 ? 1 : 0; // 若有中奖默认先定格在第 1 轮中奖高亮，一目了然！
    renderCurrentFrame();
    renderPlainSpinExplain(d, betDisplay, prevBalance, res.assertions);
    if (state.frames.length > 2) {
      startPlayback();
    }
    loadHistory(true);
    return res;
  }

  function buildReplayFrames(spinReply) {
    const spin = spinReply.spin || {};
    const curTop = spin.initial?.top_board ? [...spin.initial.top_board] : null;
    let curMid = (spin.initial?.mid_board || []).map((row) => [...row]);
    const cascades = spin.cascades || [];
    const frames = [{
      label: '初盘 (initial)',
      top: curTop ? [...curTop] : null,
      mid: curMid.map((r) => [...r]),
      winCells: new Set(),
      winTopCells: new Set(),
      placedCells: new Set(),
      placedTopCols: new Set(),
      cascade: null,
      isFinal: cascades.length === 0,
      isCapped: false,
    }];

    for (let i = 0; i < cascades.length; i++) {
      const c = cascades[i];
      const isLast = i === cascades.length - 1;
      const isCappedRound = !!(spinReply.capped && isLast);
      const winCells = new Set();
      const winTopCells = new Set();
      for (const w of (c.wins || [])) {
        for (const cell of (w.cells || [])) winCells.add(`${cell.row},${cell.col}`);
        for (const tc of (w.top_cells || [])) winTopCells.add(tc);
      }
      frames.push({
        label: isCappedRound ? `第 ${i + 1} 轮（封顶停盘）` : `第 ${i + 1} 轮消除（赢 ${c.win}）`,
        top: curTop ? [...curTop] : null,
        mid: curMid.map((r) => [...r]),
        winCells,
        winTopCells,
        placedCells: new Set(),
        placedTopCols: new Set(),
        cascade: c,
        isFinal: isCappedRound,
        isCapped: isCappedRound,
      });

      if (!isCappedRound) {
        // 应用消除 + 下落 + 补位得到下一轮盘面
        const nextMid = curMid.map((r) => [...r]);
        const removedSet = new Set((c.removed || []).map((x) => `${x.row},${x.col}`));
        const movedFrom = new Set();
        const movedToMap = new Map();
        for (const mv of (c.moves || [])) {
          movedFrom.add(`${mv.from.row},${mv.from.col}`);
          movedToMap.set(`${mv.to.row},${mv.to.col}`, curMid[mv.from.row][mv.from.col]);
        }
        // 先保留既没被删也没移动的格子，再填 moves 和 placed
        for (let r = 0; r < nextMid.length; r++) {
          for (let col = 0; col < nextMid[r].length; col++) {
            const k = `${r},${col}`;
            if (movedToMap.has(k)) nextMid[r][col] = movedToMap.get(k);
            else if (removedSet.has(k) || movedFrom.has(k)) nextMid[r][col] = '';
          }
        }
        const placedCells = new Set();
        for (const pl of (c.placed || [])) {
          nextMid[pl.cell.row][pl.cell.col] = pl.symbol;
          placedCells.add(`${pl.cell.row},${pl.cell.col}`);
        }
        curMid = nextMid;

        const placedTopCols = new Set();
        if (curTop) {
          const prevTop = [...curTop];
          const topRem = new Set(c.top_removed || []);
          const topFrom = new Set();
          const topTo = new Map();
          for (const mv of (c.top_moves || [])) {
            topFrom.add(mv.from);
            topTo.set(mv.to, prevTop[mv.from]);
          }
          for (let col = 1; col <= 4; col++) {
            if (topTo.has(col)) curTop[col] = topTo.get(col);
            else if (topRem.has(col) || topFrom.has(col)) curTop[col] = '';
          }
          for (const pl of (c.top_placed || [])) {
            curTop[pl.col] = pl.symbol;
            placedTopCols.add(pl.col);
          }
        }

        if (isLast) {
          frames.push({
            label: '终盘 (final · 无新中奖)',
            top: spin.final?.top_board ? [...spin.final.top_board] : (curTop ? [...curTop] : null),
            mid: (spin.final?.mid_board || curMid).map((r) => [...r]),
            winCells: new Set(),
            winTopCells: new Set(),
            placedCells,
            placedTopCols,
            cascade: null,
            isFinal: true,
            isCapped: false,
          });
        }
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
      const hint = g.game_code.includes('voyage') ? '远航连消 · 4×6+顶部4格横轴' : (g.game_code.includes('cruise') ? '邮轮实体轴带 · 4×6+免费局' : g.game_type);
      return `<option value="${escHtml(g.game_code)}">${escHtml(g.game_name)} (${escHtml(g.game_code)} · ${hint})</option>`;
    }).join('');
    if (state.games.some((g) => g.game_code === prev)) sel.value = prev;
    state.currentGame = sel.value;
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

  function renderFreeSpinBanner() {
    const fs = state.freeSpin;
    const banner = $('freespin-banner');
    const skuSel = $('sel-sku');
    if (fs && fs.active) {
      banner.classList.remove('hidden');
      $('fs-progress-text').textContent = `已完成 ${fs.completed_spins}/${fs.total_spins} 次 · 剩余 ${fs.remaining_spins} 次`;
      $('fs-base-win').textContent = fs.base_win;
      $('fs-free-win').textContent = fs.free_win;
      $('fs-total-win').textContent = fs.total_win;
      $('fs-sku').textContent = fs.sku;
      $('fs-order-id').textContent = fs.order_id;
      skuSel.value = fs.sku;
      skuSel.disabled = true;
      $('btn-spin').textContent = `🎁 免费旋转 (剩余 ${fs.remaining_spins} 次)`;
    } else {
      banner.classList.add('hidden');
      skuSel.disabled = false;
      $('btn-spin').textContent = '▶ 旋转 Spin';
    }
  }

  function renderCurrentFrame() {
    const frame = state.frames[state.frameIndex];
    if (!frame) return;

    const topWrap = $('top-board-wrap');
    const topGrid = $('top-board-grid');
    if (frame.top && frame.top.length === 6) {
      topWrap.classList.remove('hidden');
      topGrid.innerHTML = frame.top.map((sym, col) => {
        if (sym === '#') {
          return `<div class="cell cell-placeholder"><span class="cell-coord">T${col}</span><span class="cell-id"># 空位</span></div>`;
        }
        const isWin = frame.winTopCells.has(col);
        const isPlaced = frame.placedTopCols.has(col);
        const badge = isWin
          ? `<span class="cell-badge ${frame.isCapped ? 'badge-capped' : 'badge-win'}">${frame.isCapped ? '封顶' : '中奖'}</span>`
          : (isPlaced ? '<span class="cell-badge badge-placed">新</span>' : '');
        return `<div class="cell ${symClass(sym)} ${isWin ? 'cell-win' : ''} ${isPlaced ? 'cell-top-placed' : ''}">
          <span class="cell-coord">T${col}</span>
          ${badge}
          ${renderSymbolVisual(sym)}
          <span class="cell-name">${escHtml(symLabel(sym))}</span>
          <span class="cell-id">${escHtml(sym)}</span>
        </div>`;
      }).join('');
    } else {
      topWrap.classList.add('hidden');
    }

    const midGrid = $('mid-board-grid');
    const cellsHtml = [];
    for (let r = 0; r < frame.mid.length; r++) {
      for (let c = 0; c < frame.mid[r].length; c++) {
        const sym = frame.mid[r][c];
        const key = `${r},${c}`;
        const isWin = frame.winCells.has(key);
        const isPlaced = frame.placedCells.has(key);
        const badge = isWin
          ? `<span class="cell-badge ${frame.isCapped ? 'badge-capped' : 'badge-win'}">${frame.isCapped ? '封顶' : '中奖'}</span>`
          : (isPlaced ? '<span class="cell-badge badge-placed">新</span>' : '');
        cellsHtml.push(`<div class="cell ${symClass(sym)} ${isWin ? 'cell-win' : ''} ${isPlaced ? 'cell-placed' : ''}">
          <span class="cell-coord">${r},${c}</span>
          ${badge}
          ${renderSymbolVisual(sym)}
          <span class="cell-name">${escHtml(symLabel(sym))}</span>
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
    if ($('btn-open-motion')) $('btn-open-motion').disabled = !hasCascadeWin;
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
    const skuObj = (state.enterData?.sku || []).find((s) => s.sku === d.sku);
    const betTotal = skuObj ? skuObj.total : betDisplay;
    const betMinor = parseMinor(betTotal);
    const winMinor = parseMinor(d.win);

    const blocks = [];

    // 1. 一句话总结
    let headline;
    if (d.free_spin && !d.free_spin.active) {
      headline = `🏁 <strong>免费旋转全部完成！</strong>本转赢 <strong>${d.win} ${cur}</strong>，系统已把整局累计的 <strong>${d.free_spin.total_win} ${cur}</strong>（主转 ${d.free_spin.base_win} + 免费转 ${d.free_spin.free_win}）一次性派入钱包！余额变为 <strong>${d.balance} ${cur}</strong>。`;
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
      blocks.push(`<div class="explain-box warn"><strong>🔥 触发单转 2,500× 封顶停盘规则！</strong>本转累计赢额触及单转上限，服务端已将最后一轮奖金裁切到封顶额度并保留当前盘面，不再继续消除与补落。</div>`);
    }

    // 3. 小学算术拆解每一轮消除
    if (cascades.length > 0) {
      const items = cascades.map((c, idx) => {
        const winLines = (c.wins || []).map((w) => {
          const ccText = (w.col_counts || []).join(' × ');
          if (isCruise) {
            const mult = (w.odds / 10000).toFixed(4).replace(/\.?0+$/, '');
            return `「<strong>${escHtml(symLabel(w.symbol))}</strong>」从第 1 列起连了 <strong>${w.count} 列</strong>，各列个数 <code>${ccText} = ${w.ways} 路</code>，单路赔率 <code>${mult}×</code>（万分位 ${w.odds}）→ 向下取整赢 <strong>${w.pay} ${cur}</strong>`;
          }
          const unit = skuObj ? `${skuObj.spec.bet_size} × ${skuObj.spec.bet_level}` : '单注因子';
          return `「<strong>${escHtml(symLabel(w.symbol))}</strong>」从第 1 列起连了 <strong>${w.count} 列</strong>，各列个数 <code>${ccText} = ${w.ways} 路</code>，赔率 <code>${w.odds}</code> × ${w.ways} 路 = <code>${w.pay_coins} 分</code> × (${unit}) → 赢 <strong>${w.pay} ${cur}</strong>`;
        }).join('<br/>');
        const actionDesc = (c.removed || []).length || (c.top_removed || []).length
          ? `消除主盘 ${(c.removed || []).length} 格${(c.top_removed || []).length ? ` + 顶轴 ${(c.top_removed || []).length} 格` : ''}，下落 ${(c.moves || []).length} 格并补入 ${(c.placed || []).length} 个新符号`
          : '封顶停盘（保留盘面不消除）';
        return `<li><strong>第 ${idx + 1} 轮消除（小计 ${c.win} ${cur}）</strong>：${actionDesc}<br/>${winLines}</li>`;
      }).join('');
      blocks.push(`
        <div class="explain-box">
          <div class="card-title-row" style="margin-bottom:6px;">
            <strong>🧮 逐轮算账明细（点击盘面下方「上一轮 / 下一轮」可对应查看高亮格子）：</strong>
            <div class="btn-group">
              <button type="button" class="btn btn-sm cr-motion-btn" data-inline-action="motion">🎬 观看 4 拍消除动图</button>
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
    const nowSec = Math.floor(Date.now() / 1000);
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
        const betM = Number(s.bet_minor || 0);
        const winM = Number(s.win_minor || 0);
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
      const net = parseMinor(o.win) - parseMinor(o.bet_amount);
      const t = o.created_at ? new Date(o.created_at).toLocaleString() : '-';
      return `<tr>
        <td><code>${escHtml(o.order_id)}</code></td>
        <td>${escHtml(o.game_name)} (#${o.game_id})</td>
        <td>${escHtml(o.bet_amount)}</td>
        <td><strong>${escHtml(o.win)}</strong></td>
        <td class="${net >= 0 ? 'profit-pos' : 'profit-neg'}">${net >= 0 ? '+' : ''}${formatMinor(net)}</td>
        <td class="small muted">${escHtml(t)}</td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-view-detail" data-oid="${escHtml(o.order_id)}">🔍 详细回放</button>
            <button class="btn btn-ghost btn-sm btn-view-motion" data-oid="${escHtml(o.order_id)}" title="直接观看本单 4 拍消除/下落/补位真实动图">🎬 4拍动图</button>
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
      : (gameNameOrCode.includes('cruise') ? 'casual-cascade-cruise' : gameNameOrCode);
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
    const betMinor = skuObj ? parseMinor(skuObj.total) : 100;
    const unitMinor = skuObj ? parseMinor(skuObj.spec.bet_size) * Number(skuObj.spec.bet_level) : 100;

    const rows = Object.entries(pt).map(([sym, map]) => {
      const cells = ['3', '4', '5', '6'].map((cnt) => {
        const raw = map[cnt];
        if (raw === undefined) return '<td>-</td>';
        if (scale === 10000) {
          const mult = (raw / 10000).toFixed(4).replace(/\.?0+$/, '');
          const amt = formatMinor(Math.floor((betMinor * raw) / 10000));
          return `<td><strong>${amt}</strong> <span class="muted small">(${mult}×)</span></td>`;
        }
        const amt = formatMinor(raw * unitMinor);
        return `<td><strong>${amt}</strong> <span class="muted small">(${raw}分)</span></td>`;
      }).join('');
      return `<tr><td><span class="pill ${symClass(sym)}">${escHtml(symIcon(sym))} ${escHtml(symLabel(sym))}</span> <code>${escHtml(sym)}</code></td>${cells}</tr>`;
    }).join('');

    const html = `
      <div class="explain-box">
        <strong>游戏规则大白话：</strong><br/>
        • 从最左第 1 列开始，向右连续至少 <strong>${rules.min_match || 3} 列</strong>出现相同图标即中奖，最高 <strong>${rules.max_ways}</strong> 路。<br/>
        • 当前选中档位总注：<strong>${escHtml(skuObj?.total || '--')}</strong>（下表已自动按当前档位折算单路奖金）。<br/>
        ${rules.max_win_multiplier ? `• 单转封顶上限：<strong>${rules.max_win_multiplier}× 总注</strong>（触顶立即停盘不消除）；终盘 ≥4 个夺宝(Scatter) 触发 8/10/12 次免费转。` : '• 顶部横轴 4 格参与第 2~5 列算路，百搭 (W) 可替代任意普通图标，自身纯连线不计奖。'}
      </div>
      <table class="data-table">
        <thead><tr><th>符号</th><th>3 连</th><th>4 连</th><th>5 连</th><th>6 连</th></tr></thead>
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
  // 消除步进动画 & 自动连转
  // ------------------------------------------------------------------
  function stopPlayback() {
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
    }
  }

  function startPlayback() {
    stopPlayback();
    if (state.frames.length <= 1) return;
    state.frameIndex = 0;
    renderCurrentFrame();
    state.playTimer = setInterval(() => {
      if (state.frameIndex < state.frames.length - 1) {
        state.frameIndex += 1;
        renderCurrentFrame();
      } else {
        stopPlayback();
      }
    }, 850);
  }

  function stopAutoSpin() {
    state.autoSpinRemaining = 0;
    $('btn-auto-spin').classList.remove('hidden');
    $('btn-stop-auto').classList.add('hidden');
  }

  async function runAutoSpin(count) {
    state.autoSpinRemaining = count;
    $('btn-auto-spin').classList.add('hidden');
    $('btn-stop-auto').classList.remove('hidden');
    while (state.autoSpinRemaining > 0) {
      state.autoSpinRemaining -= 1;
      const res = await doSpin();
      if (!res || res.status !== 200 || res.resBody?.code !== 'ok') break;
      await new Promise((r) => setTimeout(r, 450));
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

    const h = await apiCall('GET', '/api/game/history', { query: { limit: 5, include_summary: 1 }, label: '[冒烟] 历史列表' });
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
    $('btn-auto-spin').addEventListener('click', () => runAutoSpin(5));
    $('btn-stop-auto').addEventListener('click', stopAutoSpin);

    // 消除步骤播放器
    $('btn-step-init').addEventListener('click', () => { stopPlayback(); state.frameIndex = 0; renderCurrentFrame(); });
    $('btn-step-prev').addEventListener('click', () => { stopPlayback(); if (state.frameIndex > 0) { state.frameIndex -= 1; renderCurrentFrame(); } });
    $('btn-step-next').addEventListener('click', () => { stopPlayback(); if (state.frameIndex < state.frames.length - 1) { state.frameIndex += 1; renderCurrentFrame(); } });
    $('btn-step-final').addEventListener('click', () => { stopPlayback(); state.frameIndex = state.frames.length - 1; renderCurrentFrame(); });
    $('btn-step-play').addEventListener('click', startPlayback);
    $('btn-open-motion')?.addEventListener('click', openCurrentSpinMotion);
    $('btn-open-ways')?.addEventListener('click', openCurrentSpinWays);

    // 离线剧本按钮
    document.querySelectorAll('#scenario-bar .chip').forEach((chip) => {
      chip.addEventListener('click', async () => {
        const sc = chip.dataset.scenario;
        const res = await apiCall('POST', '/mock/scenario', { body: { scenario: sc }, label: `离线剧本: ${sc}` });
        if (res.status === 200) {
          document.querySelectorAll('#scenario-bar .chip').forEach((c) => c.classList.remove('active'));
          if (sc !== 'reset') chip.classList.add('active');
          if (sc === 'reset') {
            showToast('♻️ 离线演示余额与记录已全部重置');
            await refreshLobbyAndAccount();
            await enterGame($('sel-game').value);
            await loadHistory(true);
          } else if (sc === 'free_spin' || sc === 'capped') {
            if ($('sel-game').value !== 'casual-cascade-cruise') {
              await enterGame('casual-cascade-cruise');
            }
            showToast(`🎬 已预设下一转剧本（已自动切到 cruise），点「旋转 Spin」即可触发！`);
          } else {
            showToast(`🎬 已预设下一转剧本，点「旋转 Spin」生效！`);
          }
        }
      });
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

    // 弹窗关闭
    $('modal-close').addEventListener('click', () => $('modal-backdrop').classList.add('hidden'));
    $('modal-backdrop').addEventListener('click', (e) => {
      if (e.target === $('modal-backdrop')) $('modal-backdrop').classList.add('hidden');
    });
  }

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
  }

  init();
})();
