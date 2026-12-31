(() => {
  'use strict';

  // =====================================================================
  // 零基础新手导览（把策划、测试、运营、程序员都当“第一天入职完全不懂”来讲清楚）
  // 包含：
  // 1. 5 大服务架构分工图（api-svc / api-admin / admin / lobby / fe 谁管什么）
  // 2. 一局游戏 7 步全链路（策划看动作 vs 程序员看接口）
  // 3. 可搜索黑话翻译词典（SKU / 路数 / 万分位 / 幂等 / RTP / GGR / 快照差异等）
  // 4. 报错排障急救手册（400 / 401 / 402 / 403 / 404 / 409 / 415 / 500）
  // =====================================================================

  const SERVICES_ARCH = [
    {
      icon: '🏛',
      role: '玩家大厅 Web',
      key: 'lobby_web',
      example: 'lobby.<域名>',
      who: '玩家 / 策划 / 测试',
      desc: '玩家先打开这里登录、注册、上下分（充值/提现）、看游戏列表；点击某个游戏后，带着 access_token 跳转到游戏前端。',
      apis: '内部调用业务 API：/api/lobby/games、/api/member/login|register|account|add|del',
    },
    {
      icon: '🎮',
      role: '游戏前端 H5',
      key: 'fe_game',
      example: 'fe.<域名>',
      who: '玩家 / 前端 / 美术 / 策划',
      desc: '真正玩转盘/连消动画的画面页面！从网址 ?access_token=... 读出玩家令牌，只负责播动画和发请求，所有输赢算账全由服务端算。',
      apis: '内部调用业务 API：/api/game/<game_code>/enter、/spin、/leave、/api/game/history、/api/bet/detail',
    },
    {
      icon: '🔌',
      role: '业务 API 网关（核心大脑）',
      key: 'api_svc',
      example: 'api-svc.<域名>',
      who: '前后端程序员 / 测试',
      desc: '所有玩家接口的总入口：负责校验登录令牌、扣下注本金、执行开奖与连消算分、管理免费旋转、记账并保存审计快照。本 Mock 调试台连的就是它！',
      apis: '全部 /api/* 玩家接口 + /v1/game/launch 商户启动接口',
    },
    {
      icon: '📊',
      role: '运营管理端 Web',
      key: 'admin_web',
      example: 'admin.<域名>',
      who: '策划 / 运营 / 客服',
      desc: '给内部人员查玩家注单历史、看每轮盘面复盘、核对 RTP/GGR、修改赔付/下注档位热更新配置、查账变流水的后台网页。',
      apis: '内部调用管理端 API（api-admin）',
    },
    {
      icon: '🛠',
      role: '管理端 API',
      key: 'api_admin',
      example: 'api-admin.<域名>',
      who: '后台程序员 / 运维',
      desc: '专门服务于运营后台（admin）的后端接口，处理权限控制、注单查询、配置热更新、RTP 校验与审计日志。与玩家业务 API 隔离更安全。',
      apis: '后台管理接口（/admin/*、/players/*、/healthz 等）',
    },
  ];

  const FLOW_7_STEPS = [
    {
      step: 1,
      title: '进大厅拉取上线游戏',
      designer: '打开大厅看到有哪些游戏可以玩（此时还没登录也能看列表）。',
      dev: 'GET /api/lobby/games（公开免鉴权），拿到每个游戏的唯一编码 game_code（如 casual-cascade-voyage / casual-cascade-cruise / casual-cascade-gemfall）。',
    },
    {
      step: 2,
      title: '登录或注册拿「通行证」',
      designer: '输入商户、账号、密码登录（或新注册测试号），拿到进游戏的临时通行证。',
      dev: 'POST /api/member/login（或 /register），从 data.access_token 拿到会话令牌；后续受保护接口用 URL ?access_token=...（或 Bearer 头）携带。',
    },
    {
      step: 3,
      title: '进游戏加载盘面与筹码',
      designer: '点进某款游戏，屏幕显示当前余额、初始盘面、可选筹码档位与赔付表；如果之前免费转没打完，会自动恢复现场。',
      dev: '并行调 GET /api/member/account + GET /api/game/<game_code>/enter（路径已锁死游戏，不要传 game_code 参数）；记住返回的 sku[] 和 rules.paytable。',
    },
    {
      step: 4,
      title: '点「旋转 Spin」下注开奖',
      designer: '选好下注档位点旋转，服务端立刻算出整局所有连消结果与最终余额，前端只是把结果一轮轮播出来。',
      dev: 'POST /api/game/<game_code>/spin，Body 严格只传 {"order_id":"客户端新单号","sku":"档位编码"}（多传 game_code 会 400！）；超时/500 必须用原 order_id + 原 sku 重试防重扣！',
    },
    {
      step: 5,
      title: '免费旋转、无限追加 Retrigger 与封顶（gemfall / cruise）',
      designer: 'gemfall 终盘 ≥3 颗 🌟S 送 6/8/10/12 次免费转（免费内阶梯翻倍 2/4/6/10 且可无限追加 +6~12 次）；cruise 终盘 ≥4 颗夺宝送 8/10/12 次且单转 2500× 封顶。免费转不扣本金，全部打完一次性入账！',
      dev: '免费转请求统一传 sku: "free"（换新 order_id），响应中 free_spin.active=true 期间 balance 不变，直到 remaining_spins=0 合并派发 total_win；gemfall 额外带 initial_spins 与 extra_spins。',
    },
    {
      step: 6,
      title: '查历史记录与单局复盘',
      designer: '单号旁的 FREE 表示本单含免费转，只扣一次主转本金。点开回放可逐转核对盘面、中奖路径、奖金与余额。',
      dev: 'GET /api/game/history 支持 start_time/end_time 秒级时间戳、游标分页和 include_summary=1。data.items[].has_free_spins 为 true 时显示 FREE。按父单号查 GET /api/bet/detail?order_id=<父单号>，逐转核对 details[].settlement_type 是否为 free。'
    },
    {
      step: 7,
      title: '退出当前游戏',
      designer: '点退出返回大厅，账号不会退出登录，未打完的免费转也会安全保留，下次进来接着打。',
      dev: 'POST /api/game/<game_code>/leave（无 Body，不要求 Content-Type），不销毁 access_token，不影响钱包和免费局进度。',
    },
  ];

  const GLOSSARY_ITEMS = [
    {
      term: 'SKU（下注规格编码）',
      cat: '通用',
      plain: '就是玩家选的「下注档位身份证号」，把投注大小、倍数和基础注打包成一个纯字母数字编码。',
      example: 'voyageNormalSize10000Level1 = 单注 1.00 × 1 倍 × 基础 20 = 总注 20.00；免费转请求统一传哨兵值 "free"。',
      field: 'enter.data.sku[].sku / spin.req.sku',
    },
    {
      term: 'order_id（幂等单号 vs 服务端父单号）',
      cat: '程序员必看',
      plain: '下单时客户端自己编一个不重复的单号防手抖重扣；服务端落库后会在前面加前缀（R=voyage，C=cruise，G=gemfall）形成正式单号。',
      example: '请求传 "sp-001" → gemfall 响应回 "G1-sp-001"；后面查 /api/bet/detail 必须传带前缀的 "G1-sp-001"，传短单号会 404！',
      field: 'spin.req.order_id / spin.data.order_id',
    },
    {
      term: '幂等重试（200） vs 同单冲突（409）',
      cat: '程序员必看',
      plain: '网络卡顿超时不知道扣没扣钱时：用「一模一样的单号 + 档位」重发，服务端原样把上次结果吐回来，绝不扣两次钱；但如果拿旧单号换了别的档位，服务端直接报 409 拦截。',
      example: '右边程序员工具箱可以一键点「🔁 同单重试」和「⚡ 同单换档」亲自看效果！',
      field: 'HTTP 200 ok / HTTP 409 order_conflict',
    },
    {
      term: 'Ways（按路中奖 / 路数）',
      cat: '策划必看',
      plain: '不需要图标排成一条直线！只要从最左第 1 列开始，相邻列连续出现相同图标 ≥3 列就中奖；每一列有几个，把各列个数相乘就是「总路数」。',
      example: '第 1 列 1 个、第 2 列 2 个、第 3 列 3 个 → 路数 = 1 × 2 × 3 = 6 路，6 条路径全都发奖金！',
      field: 'wins[].col_counts / wins[].ways',
    },
    {
      term: 'Cascade（连消 / 4 拍动作）',
      cat: '策划必看',
      plain: '中奖图标会炸掉消失，上面的图标掉下来填洞，顶部再补进新图标；如果补完又中奖就继续消，直到没中奖为止，全部算在同一转内！',
      example: '4 拍顺序：① 命中高亮 → ② 消除留洞 (removed) → ③ 旧格移位 (moves ↓ / top_moves ←) → ④ 新格补位 (placed / top_placed)。',
      field: 'spin.cascades[]',
    },
    {
      term: 'paytable_scale = 10000（万分位定点整数）',
      cat: '数值/程序',
      plain: '为了杜绝小数点浮点误差（比如 0.1 + 0.2 = 0.30000000004），cruise 把赔率放大 10,000 倍存成整数，算钱时将总注万分位整数乘以赔率、路数，除以 10,000 后向下取整。',
      example: '例如投注 0.02 积分，赔率 1500 代表 0.15 倍，命中 1 路。先算 floor(200 × 1500 × 1 ÷ 10000) = 30，再算 30 ÷ 10000 = 0.003 积分。',
      field: 'rules.paytable_scale / wins[].odds',
    },
    {
      term: '实体轴带（98 格纸圈） vs 按列权重抽样',
      cat: '策划必看',
      plain: 'cruise 用的是 6 条首尾相连的 98 格大纸圈（停在几号就露出连续 4 格，消除后从上方逆序滑入）；voyage 是每格按权重概率独立随机抽取，外加顶部 4 格横轴。',
      example: '点顶部「🎬 动态玩法指南」第 1 幕，有超直观的纸圈小窗户动图！',
      field: 'strips.base / strips.free vs weights',
    },
    {
      term: '顶部横轴 top_board[1..4]',
      cat: '策划/程序',
      plain: 'voyage 盘面最上方多出的 4 个格子，分别归属主盘第 2、3、4、5 列（首尾下标 0 和 5 是 "#" 空占位）。消除后不是往下掉，而是从右边往左推！',
      example: '有了顶轴，第 2~5 列每列有 5 个格子，所以最高路数 = 4 × 5 × 5 × 5 × 5 × 4 = 10,000 路。',
      field: 'top_board / top_removed / top_moves / top_placed',
    },
    {
      term: '百搭 Wild (W) vs 夺宝 Scatter',
      cat: '策划必看',
      plain: '百搭 ⚓W（voyage 专属）像扑克牌赖子，能顶替任意普通图标帮你接上断掉的列（纯 W 连线不计奖）；夺宝 🌟Scatter（cruise 专属）不连线消除，终盘满 4 个直接送免费转！',
      example: 'cruise 终盘 4 个 Scatter→8 次免费转，5 个→10 次，6 个→12 次（每多 1 个 +2 次）。',
      field: 'symbol="W" / scatters / free_spins_awarded',
    },
    {
      term: '2,500× 单转封顶停盘（capped）',
      cat: '策划/程序',
      plain: '防止单转奖金爆表：cruise 任意一转累计赢到总注的 2,500 倍时，立即把这一轮奖金裁切到上限，并冻结停盘不再继续消除补落。',
      example: '响应返回 capped: true，且最后一轮 removed / moves / placed 全为空数组 []。',
      field: 'data.capped / rules.max_win_multiplier',
    },
    {
      term: '镀金宝石原地转百搭（transforms · gemfall 专属）',
      cat: '策划/程序',
      plain: '宝石狂潮第 2、3、4 列的普通宝石会随机带流光金框（A_GOLD~H_GOLD）。每颗中奖金边按普通宝石计奖后原地变成 🌈 百搭 (W)，随本列下落。多路共用一格只转换一次，W 不计入夺宝。',
      example: '接口里这颗格子出现在 cascades[].transforms（from:"A_GOLD", to:"W"），绝不会出现在 removed 里！',
      field: 'symbols[].gold / cascades[].transforms',
    },
    {
      term: '同轮 WILD 统一替代择高（wild_assignments · gemfall 专属）',
      cat: '策划/程序',
      plain: '宝石狂潮同一轮中不管出现 1 颗还是多颗 🌈 百搭 W，所有 W 只能统一替代同「1 种」普通宝石（严禁一个 W 替 A、另一个 W 替 B）！系统自动遍历全部替代 A~H 共 8 种方案，挑选整轮总返奖最高的那种（平局选字母序更小的 A<B<...<H），其余没借用 W 的自然 3 连照常独立发奖。',
      example: 'cascades[].wild_assignments 会明确写出 [{"cell":{"row":0,"col":1},"as":"B"}]，前端照着播连线特效即可。',
      field: 'rules.wild_win_policy / cascades[].wild_assignments',
    },
    {
      term: '双倍率阶梯与免费无限追加（Retrigger · gemfall 专属）',
      cat: '策划必看',
      plain: '宝石狂潮主游戏连消倍率为 [×1, ×2, ×3, ×5]，进免费局直接翻倍为 [×2, ×4, ×6, ×10]；且免费局内某转停盘再次凑齐 3/4/5/6+ 颗 🌟S，会继续追加 +10/+12/+14/+16 次免费转，次数累加无上限！',
      example: 'free_spin 对象里 initial_spins=10, extra_spins=10, total_spins=20，即使在剩余最后 1 转压哨触发也会无缝续命不提前结单。',
      field: 'rules.free_ladder / free_spin.initial_spins / free_spin.extra_spins',
    },
    {
      term: '/spin 与 /bet/detail 快照字段差异',
      cat: '程序员必看',
      plain: '⚠️ 新人最容易踩的坑！/spin 返回的 win 和 wins[].pay 全是 2～4 位小数金额字符串；而 /api/bet/detail 快照里 voyage 存整数 coins、cruise 存万分位倍率整数、gemfall 存含倍率取整后的金额字符串 + pay_coins 整数！',
      example: '邮轮和宝石狂潮按每条明细的 snapshot_version 判断实付规则。v3 逐项取整到万分位，旧版按分取整，已存的实付金额字符串直接展示。',
      field: 'spin.cascades[].wins[].pay vs snapshot.spin.cascades[].wins[].pay',
    },
    {
      term: '玩家净输赢 vs 平台 GGR vs RTP',
      cat: '策划/运营',
      plain: '玩家净输赢 = 结算奖金 − 投注本金（正数玩家赚、负数玩家亏）；平台 GGR（毛收入）正好相反 = 投注本金 − 结算奖金；RTP（返还率）= 总派彩 ÷ 总投注 × 100%。',
      example: '玩家投 20 赢 282 → 玩家净赢 +262，平台 GGR 为 -262。',
      field: 'win - bet_amount',
    },
    {
      term: 'SC / GC 币种与精度红线',
      cat: '通用',
      plain: 'SC（1 硬币 = 1 积分）、GC（1 金币 = 1000 积分）；余额和奖金都是 2～4 位小数字符串（如 "20.00"、"0.0025"），先用字符串补零转成万分位整数再加减。',
      example: 'history.summary 里的 bet_minor / win_minor 就是万分位整数字符串，例如 "200" 和 "30" 除以 10000 就是投注 0.02、实发 0.003。',
      field: 'currency / bet_minor / win_minor',
    },
    {
      term: 'access_token 与 X-Trace-Id',
      cat: '程序员必看',
      plain: 'access_token 是玩家临时登录凭证（正式走 URL ?access_token=...，闲置 2 小时过期，重复登录旧令牌作废）；X-Trace-Id 是每次请求的追踪编号，线上出 Bug 把它发给后端 1 秒定位日志！',
      example: '在右边抓包检查器选任意一条请求，顶部就能看到它的 X-Trace-Id，还能一键复制完整 curl 发给后端复现！',
      field: 'URL ?access_token=... / Header X-Trace-Id',
    },
  ];

  const ERROR_HANDBOOK = [
    { http: '400', code: 'invalid_request', plain: '参数格式错了，或传了接口禁止的多余字段（最常见：在 /spin 的 Body 里多传了 game_code）。', dev: '检查请求体 JSON 键名与类型，确认 order_id 符合 1~40 位字母数字_-。' },
    { http: '400', code: 'invalid_bet', plain: '选中的筹码档位不存在/被运营热更新下架了，或者当前根本没在免费局却传了 sku: "free"。', dev: '立刻停止自动转 → 重新调 /enter 和 /member/account 刷新最新档位与免费局状态。' },
    { http: '401', code: 'unauthorized', plain: '没登录、令牌过期了，或在别的窗口重新登录把旧令牌挤掉了。', dev: '停止自动转 → 引导玩家重新登录或从大厅重新进入游戏拿新 access_token。' },
    { http: '402', code: 'insufficient_balance', plain: '钱包余额不够支付这一局的下注本金。', dev: '停止自动转 → 提示余额不足并调 /api/member/account 刷新余额（测试可点「+1000 上分」）。' },
    { http: '403', code: 'account_disabled', plain: '该玩家钱包已被风控或管理员禁用。', dev: '停止下注并提示联系客服，不可继续扣款或免费转。' },
    { http: '404', code: 'not_found', plain: '游戏没上线、接口路径写错，或查 /api/bet/detail 时没传带前缀的服务端单号（R1-.../C1-...）。', dev: '核对 game_code 与带前缀 order_id（且只能查当前登录玩家自己的单）。' },
    { http: '409', code: 'order_conflict', plain: '同一个 order_id 换了另一个不同的筹码档位重发（就算两个档位总注一样也会拦！）。', dev: '换一个新的 order_id 重新下单；超时重试必须保持 order_id 与 sku 完全一致。' },
    { http: '415', code: 'invalid_request', plain: 'POST /spin 没带 Content-Type: application/json 请求头。', dev: '给带 JSON 请求体的 POST 请求补上 Content-Type: application/json。' },
    { http: '500', code: 'internal', plain: '服务端内部临时出错，此时前端不确定刚才那笔扣没扣款。', dev: '记下响应头 X-Trace-Id 发给后端查日志；若发生在 /spin，务必用原 order_id + 原 sku 重试！' },
    { http: '502', code: 'proxy_error', plain: '本机代理连不上你填写的后端地址（服务没起、内网 VPN 没连、或域名拼错）。', dev: '点顶部「🩺 一键探测 5 域名」排查连通性；内网测试服自签证书请勾选允许自签 HTTPS。' },
  ];

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ------------------------------------------------------------------
  // 为右侧抓包检查器的任意一条请求，自动生成「零基础一句话大白话解读」
  // ------------------------------------------------------------------
  function explainApiLogEntry(entry) {
    if (!entry) return null;
    const { method, path, status, resBody = {}, reqBody } = entry;
    const code = resBody?.code || '';
    const d = resBody?.data;

    if (status === 0 || status >= 400 || (code && code !== 'ok')) {
      const hit = ERROR_HANDBOOK.find((e) => e.code === code && (String(status) === e.http || e.http === '400'))
        || ERROR_HANDBOOK.find((e) => e.code === code)
        || ERROR_HANDBOOK.find((e) => String(status) === e.http);
      return {
        tone: 'err',
        title: `❌ 请求未成功（HTTP ${status} · code="${code || 'error'}"）`,
        plain: hit ? hit.plain : (resBody?.msg || '服务端返回异常，请核对下方响应体 JSON。'),
        action: hit ? `👉 联调建议：${hit.dev}` : `👉 联调建议：复制 X-Trace-Id (${entry.traceId || '无'}) 或 curl 发给后端排查。`,
      };
    }

    if (path === '/api/lobby/games') {
      const items = d?.items || [];
      const names = items.map((x) => `${x.game_name}(${x.game_code})`).join('、') || '无';
      return {
        tone: 'ok',
        title: '🏛 大厅公开目录查询成功（免登录接口）',
        plain: `返回 ${items.length} 款已上线游戏：${names}。`,
        action: '👉 下一步：前端拿 game_code 去拼 /api/game/<game_code>/enter 进入对应游戏。',
      };
    }
    if (path === '/api/member/login') {
      return {
        tone: 'ok',
        title: '🔑 会员登录成功，已拿到会话通行证 access_token',
        plain: `登录账号 ${d?.member || reqBody?.member || '-'}（币种 ${d?.currency || '-'}），令牌已自动填入顶部认证栏。`,
        action: '👉 规则：同一账号再次登录会使旧令牌立即失效；后续玩家接口都会自动带上它。',
      };
    }
    if (path === '/api/member/register') {
      return {
        tone: 'ok',
        title: '📝 新测试会员注册成功',
        plain: `已创建账号 ${d?.member || reqBody?.member || '-'}（币种 ${d?.currency || 'SC'}），接下来会自动登录拿令牌。`,
        action: '👉 提示：开发服注册成功后，可直接在「🏛 游戏大厅」测试上分、下分与进游戏。',
      };
    }
    if (path === '/api/member/refresh') {
      return {
        tone: 'ok',
        title: '🔄 会话令牌续期成功',
        plain: '服务端已签发新的 access_token 替换旧令牌，延长会话有效期（闲置 2 小时过期）。',
        action: '👉 前端收到 401 时可先尝试调用一次 /refresh，失败再跳登录页。',
      };
    }
    if (path === '/api/member/logout') {
      return {
        tone: 'ok',
        title: '🚪 会员登出成功',
        plain: '当前登录会话已主动销毁，旧 access_token 不再可用。',
        action: '👉 注意区分：退出账号调 /member/logout，只退出当前游戏调 /game/<game_code>/leave。',
      };
    }
    if (path === '/api/member/account') {
      return {
        tone: 'ok',
        title: '💰 玩家账户余额查询成功',
        plain: `玩家 ${d?.member || '-'}（商户 ${d?.merchant || '-'}）当前余额 ${d?.balance || '--'} ${d?.currency || ''}，状态 ${d?.status || '-'}。`,
        action: '👉 提示：/enter 接口不返回余额，前端进游戏时要并行调 /account 和 /enter。',
      };
    }
    if (path.startsWith('/api/member/account/') || path === '/core/account/add') {
      return {
        tone: 'ok',
        title: '💳 钱包资金变动成功',
        plain: `已按 request_id=${reqBody?.request_id || d?.request_id || '-'} 完成上下分操作${d?.balance ? `，最新余额 ${d.balance}` : ''}。`,
        action: '👉 规则：相同 request_id 重试具幂等性，不会重复加减钱。',
      };
    }
    if (path.endsWith('/enter')) {
      const skus = d?.sku?.length || 0;
      const hasFs = Boolean(d?.free_spin?.active);
      return {
        tone: 'ok',
        title: `🎮 进入游戏初始化成功（${d?.game_code || ''}）`,
        plain: `加载了 ${d?.layout?.rows || 4}×${d?.layout?.cols || 6}${d?.layout?.top_board ? '+顶轴4格' : ''} 盘面、${skus} 个下注档位与动态赔付表${hasFs ? `，并恢复了剩余 ${d.free_spin.remaining_spins} 次的进行中免费局！` : '。'}`,
        action: '👉 下一步：选好 sku[] 中的任意编码，POST 到 /spin 开始旋转开奖。',
      };
    }
    if (path.endsWith('/spin')) {
      const cascades = d?.spin?.cascades?.length || 0;
      const isFree = d?.mode === 'free';
      const tfCount = (d?.spin?.cascades || []).reduce((acc, c) => acc + ((c.transforms || []).length), 0);
      const waCount = (d?.spin?.cascades || []).reduce((acc, c) => acc + ((c.wild_assignments || []).length), 0);
      const extraTag = [
        tfCount > 0 ? `✨ 镀金转换 ${tfCount} 格` : '',
        waCount > 0 ? `🌈 WILD 排他绑定 ${waCount} 格` : '',
        d?.capped ? '🔥 触发封顶停盘' : '',
        d?.free_spins_awarded ? (isFree ? `🔄 Retrigger 追加 +${d.free_spins_awarded} 次免费转` : `🎉 触发赠送 ${d.free_spins_awarded} 次免费转`) : '',
      ].filter(Boolean).join(' · ');
      return {
        tone: 'ok',
        title: `${isFree ? '🎁 免费旋转' : '🎰 下注旋转'}开奖完成（父单号 ${d?.order_id || '-'}）`,
        plain: `使用档位 ${d?.sku || reqBody?.sku || '-'}，发生 ${cascades} 轮连消，本转赢 ${d?.win || '0.00'} ${d?.currency || ''}，当前余额 ${d?.balance || '--'}${extraTag ? `（${extraTag}）` : ''}。`,
        action: '👉 程序员重点看 data.spin.cascades[]（逐轮 wins / wild_assignments / transforms / removed / moves / placed），点「📘 字段含义速查」看每个字段定义。',
      };
    }
    if (path.endsWith('/leave')) {
      return {
        tone: 'ok',
        title: '👋 退出当前游戏成功',
        plain: '已通知服务端离开当前游戏（不销毁 access_token，不改余额，未打完的免费转仍保留）。',
        action: '👉 随时可以再调 /enter 重新进游戏或回到大厅选别的游戏。',
      };
    }
    if (path === '/api/game/history') {
      const cnt = d?.items?.length ?? 0;
      return {
        tone: 'ok',
        title: `📜 注单历史列表加载成功（返回 ${cnt} 笔已结算单）`,
        plain: `下一页游标 next_cursor=${d?.next_cursor ?? 0}（0 表示无更多页）${d?.summary?.length ? `，附带 ${d.summary.length} 组汇总统计` : ''}。`,
        action: '👉 免费转结束后整单才进入历史。单号旁的 FREE 表示本单含免费转，只有主转扣本金。',
      };
    }
    if (path === '/api/bet/detail') {
      const detCnt = d?.details?.length ?? 0;
      return {
        tone: 'ok',
        title: `🔍 单局审计快照加载成功（共 ${detCnt} 转快照）`,
        plain: `父单 ${d?.order?.order_id || '-'}：投入 ${d?.order?.bet_amount || '--'}，结算总奖金 ${d?.order?.win || '--'} ${d?.order?.currency || ''}。`,
        action: '👉 特别注意：snapshot.spin 里的 pay/win 是原始整数（非金额字符串），下方 JSON 树已标出黄色提醒！',
      };
    }
    return {
      tone: 'ok',
      title: `✅ ${method} ${path} 调用成功（HTTP ${status}）`,
      plain: '可在下方 JSON 树中展开每个字段查看中文注释，或切到「📘 字段含义速查」看表格。',
      action: '',
    };
  }

  // ------------------------------------------------------------------
  // 打开「🧭 零基础新手导览」弹窗
  // ------------------------------------------------------------------
  function openOnboardingModal(initialTab = 'arch', envDomains = {}) {
    if (!window.DPlayReplayStudio?.openStackedModal) return;
    let activeTab = initialTab;
    let glossaryQuery = '';

    window.DPlayReplayStudio.openStackedModal({
      title: '🧭 零基础新手导览（把策划与程序员都当“第一天入职”讲清楚）',
      width: 960,
      mount(bodyEl) {
        function renderArch() {
          return `
            <div class="og-intro">
              <strong>一句话看懂整套系统：</strong>玩家从 <b>🏛 大厅</b> 登录选游戏 → 带令牌跳到 <b>🎮 游戏前端 H5</b> 玩转盘 → 背后的算分、扣钱、派奖全部由 <b>🔌 业务 API</b> 说了算；策划和运营去 <b>📊 管理端</b> 查单改配置（背后调 <b>🛠 管理端 API</b>）。
            </div>
            <div class="og-arch-flow">
              <div class="og-flow-node">🏛 大厅<br/><small>登录/选游戏</small></div>
              <span class="og-flow-arrow">──带 access_token──▶</span>
              <div class="og-flow-node">🎮 游戏 H5<br/><small>播盘面动画</small></div>
              <span class="og-flow-arrow">──/enter /spin──▶</span>
              <div class="og-flow-node og-flow-core">🔌 业务 API<br/><small>算分/扣钱/落库</small></div>
              <span class="og-flow-arrow">◀──共享数据库──▶</span>
              <div class="og-flow-node">🛠 管理端 API<br/><small>后台接口</small></div>
              <span class="og-flow-arrow">◀──查单/配表──</span>
              <div class="og-flow-node">📊 管理端<br/><small>策划/运营后台</small></div>
            </div>
            <div class="og-arch-grid">
              ${SERVICES_ARCH.map((s) => {
                const liveUrl = (envDomains?.[s.key] || '').trim();
                return `<div class="og-card">
                  <div class="og-card-head">
                    <strong>${s.icon} ${esc(s.role)}</strong>
                    <span class="pill">${esc(s.who)}</span>
                  </div>
                  <div class="og-domain-line">
                    ${liveUrl ? `当前环境：<code>${esc(liveUrl)}</code>` : `域名规律：<code>${esc(s.example)}</code>`}
                  </div>
                  <p class="og-card-desc">${esc(s.desc)}</p>
                  <div class="og-card-api">${esc(s.apis)}</div>
                </div>`;
              }).join('')}
            </div>`;
        }

        function renderFlow() {
          return `
            <div class="og-intro">
              <strong>照着下面 7 步走，你就彻底懂了前后端是怎么配合跑完一局游戏的！</strong>（左边给策划/测试看，右边给程序员写代码对照）
            </div>
            <div class="og-steps">
              ${FLOW_7_STEPS.map((st) => `<div class="og-step-row">
                <div class="og-step-num">${st.step}</div>
                <div class="og-step-content">
                  <div class="og-step-title">第 ${st.step} 步 · ${esc(st.title)}</div>
                  <div class="og-step-cols">
                    <div class="og-role-box og-role-plain">
                      <span class="og-role-tag">🧭 策划 / 小白视角</span>
                      <div>${esc(st.designer)}</div>
                    </div>
                    <div class="og-role-box og-role-dev">
                      <span class="og-role-tag">💻 程序员视角</span>
                      <div>${esc(st.dev)}</div>
                    </div>
                  </div>
                </div>
              </div>`).join('')}
            </div>`;
        }

        function renderGlossaryRows() {
          const q = glossaryQuery.trim().toLowerCase();
          const list = q
            ? GLOSSARY_ITEMS.filter((it) =>
              it.term.toLowerCase().includes(q) ||
              it.plain.toLowerCase().includes(q) ||
              it.example.toLowerCase().includes(q) ||
              it.field.toLowerCase().includes(q) ||
              it.cat.toLowerCase().includes(q)
            )
            : GLOSSARY_ITEMS;
          if (!list.length) return '<div class="empty-cell">没有匹配的黑话词条</div>';
          return list.map((it) => `<div class="og-gloss-card">
            <div class="og-card-head">
              <strong>${esc(it.term)}</strong>
              <span class="pill pill-gold">${esc(it.cat)}</span>
            </div>
            <div class="og-gloss-plain"><b>大白话：</b>${esc(it.plain)}</div>
            <div class="og-gloss-ex"><b>举个例子：</b>${esc(it.example)}</div>
            <div class="og-card-api">对应接口字段：<code>${esc(it.field)}</code></div>
          </div>`).join('');
        }

        function renderErrors() {
          return `
            <div class="og-intro">
              <strong>联调一旦报错不用慌！</strong>对照下表看 HTTP 状态码和 <code>code</code>，一秒分清是前端入参问题、余额/账号状态问题，还是该找后端拿 <code>X-Trace-Id</code> 查日志。
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:70px;">HTTP</th>
                    <th style="width:170px;">业务 code</th>
                    <th>大白话原因（策划/测试看）</th>
                    <th>正确处理方式（程序员看）</th>
                  </tr>
                </thead>
                <tbody>
                  ${ERROR_HANDBOOK.map((e) => `<tr>
                    <td><span class="pill ${e.http === '500' || e.http === '502' ? 'pill-red' : 'pill-gold'}">${e.http}</span></td>
                    <td><code>${esc(e.code)}</code></td>
                    <td>${esc(e.plain)}</td>
                    <td>${esc(e.dev)}</td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>`;
        }

        function render() {
          bodyEl.innerHTML = `
            <div class="og-root">
              <div class="og-tabs">
                <button type="button" class="og-tab${activeTab === 'arch' ? ' active' : ''}" data-og-tab="arch">🗺 5 大服务谁管什么</button>
                <button type="button" class="og-tab${activeTab === 'flow' ? ' active' : ''}" data-og-tab="flow">🔄 一局游戏 7 步全流程</button>
                <button type="button" class="og-tab${activeTab === 'glossary' ? ' active' : ''}" data-og-tab="glossary">📖 策划+程序黑话词典（${GLOSSARY_ITEMS.length}条）</button>
                <button type="button" class="og-tab${activeTab === 'errors' ? ' active' : ''}" data-og-tab="errors">🚨 报错排障急救表</button>
              </div>
              <div class="og-body">
                ${activeTab === 'arch' ? renderArch() : ''}
                ${activeTab === 'flow' ? renderFlow() : ''}
                ${activeTab === 'glossary' ? `
                  <div class="og-search-bar">
                    <input type="text" class="jt-search" style="width:100%;" data-og-search placeholder="🔍 搜任何看不懂的词（例如：SKU、万分位、路数、幂等、GGR、快照、409...）" value="${esc(glossaryQuery)}" />
                  </div>
                  <div class="og-gloss-grid" data-og-gloss-host>${renderGlossaryRows()}</div>
                ` : ''}
                ${activeTab === 'errors' ? renderErrors() : ''}
              </div>
            </div>`;

          bodyEl.querySelectorAll('[data-og-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
              activeTab = btn.dataset.ogTab;
              render();
            });
          });
          bodyEl.querySelector('[data-og-search]')?.addEventListener('input', (e) => {
            glossaryQuery = e.target.value;
            const host = bodyEl.querySelector('[data-og-gloss-host]');
            if (host) host.innerHTML = renderGlossaryRows();
          });
        }

        render();
      },
    });
  }

  window.DPlayOnboardingGuide = {
    openOnboardingModal,
    explainApiLogEntry,
    GLOSSARY_ITEMS,
    ERROR_HANDBOOK,
  };
})();
