(() => {
  'use strict';

  // ------------------------------------------------------------------
  // DPlay 全接口字段中文词典（严格对齐 docs/contracts/client-game-api.md & casual-cascade-cruise.md）
  // 支持按上下文路径精确匹配（如 /bet/detail 快照里的 pay 与 /spin 里的 pay 含义不同）
  // ------------------------------------------------------------------
  const PATH_FIELD_DOCS = [
    {
      match: /details\[\]\.snapshot\.spin\.cascades\[\]\.wins\[\]\.pay$/,
      meaning: '⚠️ 快照单项赔付（voyage=整数 coins，cruise=×10000 倍率整数；gemfall=含当轮倍率独立取整后的 2～4 位小数金额字符串，同时带 pay_coins 整数）',
    },
    {
      match: /details\[\]\.snapshot\.spin\.cascades\[\]\.win$/,
      meaning: '⚠️ 快照本轮奖金（voyage=整数 coins，cruise=×10000 倍率整数；gemfall=2～4 位小数金额字符串，同时带 win_coins 整数）',
    },
    {
      match: /details\[\]\.snapshot\.spin\.win$/,
      meaning: '⚠️ 快照整转总奖金（voyage=整数 coins，cruise=×10000 倍率整数；gemfall=2～4 位小数金额字符串）',
    },
    {
      match: /spin\.cascades\[\]\.wins\[\]\.pay$/,
      meaning: '该中奖符号实计金额字符串（2～4 位小数；gemfall 已在 floor(总注万分位整数×odds×ways×multiplier÷10000) 内含当轮连消倍率，voyage/cruise 为未乘倍率基础金额）',
    },
    {
      match: /spin\.cascades\[\]\.win$/,
      meaning: '本轮消除小计奖金（2～4 位小数字符串；gemfall 等于 Σwins[].pay，voyage/cruise 等于 Σwins[].pay × multiplier，封顶时裁切到上限余额）',
    },
    {
      match: /wild_assignments\[\]\.cell$/,
      meaning: '本轮参与中奖的 WILD 百搭格坐标 {row, col}（同轮所有参与中奖的 WILD 统一替代同 1 种普通宝石）',
    },
    {
      match: /wild_assignments\[\]\.as$/,
      meaning: '该格 WILD 在本轮统一替代的目标普通宝石 ID（同轮所有 WILD 的 as 恒相同，遍历 A~H 选整轮总返奖最高、平局取小 ID A<B<...<H）',
    },
    {
      match: /transforms\[\]\.cell$/,
      meaning: '参与中奖后原地转换（不消除留洞）的镀金宝石坐标 {row, col}（仅出现在第 2/3/4 列）',
    },
    {
      match: /transforms\[\]\.from$/,
      meaning: '原地转换前的镀金宝石符号 ID（如 "A_GOLD" ~ "H_GOLD"）',
    },
    {
      match: /transforms\[\]\.to$/,
      meaning: '原地转换后的目标符号 ID（新局为 "W" 百搭，旧单按实际 to 展示，失去金框并随同列重力下落）',
    },
    {
      match: /free_spin\.order_id$/,
      meaning: '所属父注单号（如 C1-base-01，整局免费转结束后查 /api/bet/detail 传此值）',
    },
    {
      match: /free_spin\.sku$/,
      meaning: '触发免费局时锁定的真实下注档位 SKU（免费期间不可换档）',
    },
    {
      match: /sku\[\]\.sku$/,
      meaning: '下注规格唯一编码（纯驼峰字母数字，下单 /spin 时原样回传，如 voyageNormalSize10000Level1）',
    },
    {
      match: /sku\[\]\.mode$/,
      meaning: '规格玩法模式（normal=普通旋转，buyFeature=购买特色，V1 仅开放 normal）',
    },
    {
      match: /sku\[\]\.total$/,
      meaning: '本档位单次应付总本金 = spec.base × spec.bet_size × spec.bet_level（2～4 位小数字符串）',
    },
    {
      match: /symbols\[\]\.id$/,
      meaning: '符号唯一编码（与盘面和 paytable 一致，如 H1/W/demo_D/demo_Scatter）',
    },
    {
      match: /symbols\[\]\.kind$/,
      meaning: '符号类别：normal=普通赔付符号，wild=百搭，scatter=夺宝触发免费转，special=特殊符号',
    },
    {
      match: /layout\.top_board$/,
      meaning: '顶部横轴布局配置（first_col=起始列下标 1，length=有效格数 4，对齐主盘第 2~5 列）',
    },
    {
      match: /summary\[\]\.count$/,
      meaning: '该游戏+币种在所选时间范围内的已结算注单总数',
    },
    {
      match: /wins\[\]\.count$/,
      meaning: '从第 1 列起向右连续命中的列数（如 3 表示 3 连、6 表示 6 连）',
    },
    {
      match: /details\[\]\.win$/,
      meaning: '该单转的结算奖金金额字符串（主转与每笔免费转各自独立记录）',
    },
    {
      match: /order\.win$/,
      meaning: '整张父注单的最终结算总奖金（免费局含主转 + 全部免费转合并奖金）',
    },
  ];

  const KEY_FIELD_DOCS = {
    // 统一外壳
    code: '业务状态码："ok" 表示成功，其余为错误码（如 invalid_bet / insufficient_balance / order_conflict）',
    msg: '服务端返回的状态/错误说明文案',
    timestamp: '服务端生成响应时的 Unix 毫秒时间戳（int64）',
    data: '业务载荷主体（错误响应时省略）',
    hint: '本地代理/Mock 补充的中文排障建议',

    // 请求包装与头部
    url: '本次实际请求的完整目标 URL（已按开关对 access_token 脱敏）',
    headers: '本次请求携带的 HTTP 请求头字典',
    body: '本次 POST 请求发送的 JSON 请求体（GET 请求为 null）',
    'X-Trace-Id': '全链路追踪号（1~64 位），联调报错时直接发给后端查日志',
    'X-Dplay-Member-Id': '本机开发期免登会员数字 ID（仅 dev_auth: true 生效，严禁公网暴露）',
    'Content-Type': '请求体媒体类型，带 Body 的 POST（如 /spin）必须为 application/json',
    Authorization: 'Bearer 令牌认证头（兼容传参，正式推荐 URL ?access_token=...）',
    'X-Proxy-Insecure': '本地代理专用头："1" 表示允许跳过内网测试服自签 HTTPS 证书校验',

    // 账户与认证
    member_id: '玩家会员数字主键 ID（int64）',
    member: '玩家会员账号名（如 demo001）',
    merchant: '所属商户标识（如 demo）',
    currency: '钱包币种：SC（1 硬币=1 积分）/ GC（1 金币=1000 积分）',
    balance: '当前钱包余额（2～4 位小数积分字符串，严禁用 JS 浮点直接加减，请转成万分位整数）',
    status: '状态标识：账户为 active/disabled；注单为 settled/pending/failed/rejected',
    access_token: '玩家登录或大厅下发的访问令牌（正式环境通过 URL Query 传递）',
    request_id: '内部加减钱或大厅上下分的幂等请求号',
    amount: '变动金额（2～4 位小数积分字符串）',
    remark: '账变备注说明',
    password: '会员登录/注册密码（仅在请求体中传输）',
    reachable: '连通性探测结果（true=端口与服务可达，false=无法连接或超时）',
    duration_ms: '接口耗时（毫秒）',
    content_type: '服务端返回的 Content-Type 响应头',
    preview: '服务端响应前 160 字符摘要预览',

    // 大厅与进游戏 /enter
    items: '列表数组（大厅可用游戏列表或注单历史记录列表）',
    game_code: '三段式游戏唯一编码（分类-玩法-游戏名），如 casual-cascade-voyage / casual-cascade-cruise / casual-cascade-gemfall',
    game_name: '游戏短名称（如 voyage / cruise / gemfall）',
    game_type: '游戏玩法大类（当前均为 cascade 连消）',
    cover_url: '游戏封面图 URL（未配置时省略）',
    config_version: '当前生效的开奖生成配置版本号（如 voyage-config-1 / cruise-base-1 / gemfall-config-1）',
    rules_version: '当前生效的规则与赔付表版本号（如 voyage-rule-1 / cruise-rule-1 / gemfall-rule-2）',
    layout: '盘面几何布局描述（主盘 rows×cols，gemfall 为 4×5，voyage/cruise 为 4×6，voyage 另含 top_board）',
    rows: '中间主盘面行数（当前固定 4 行，row=0..3）',
    cols: '中间主盘面列数（gemfall 为 5 列 col=0..4；voyage/cruise 为 6 列 col=0..5）',
    first_col: '顶部横轴对齐主盘的起始列下标（1 表示对齐第 2 列）',
    length: '顶部横轴有效格子数量（4 格，覆盖 col=1..4）',
    initial_board: '进游戏未旋转时的初始展示盘面（含 mid_board，gemfall 另有 preview_board，voyage 另有 top_board）',
    preview_board: '宝石狂潮预备行，按第 1～5 列保存 5 个符号，约露出 1/3。未落入主盘前不计路数、不计夺宝 S。每次主转和免费转都重新生成，旧注单可省略。',
    preview_after: '/spin 本轮补位后的 5 个预备符号。原预备符号落在 placed 同列 row 最大处，未补位列保持不变。历史详情见 after.preview_board。',
    top_board: '顶部横轴 6 格数组（下标 0 与 5 为 "#" 占位，1..4 与主盘第 2~5 列 1:1 对齐）',
    mid_board: '中间主盘面二维数组 mid_board[row][col]（row=0..3 从上到下，col 从左到右）',
    symbols: '游戏全量符号元数据清单（基础为 {id, kind}；gemfall 镀金符号额外显式下发 base_id 与 gold:true）',
    id: '对象唯一标识 / 符号 ID',
    kind: '符号类型：normal / wild / scatter / special',
    base_id: '镀金衍生符号归属的本体普通宝石 ID（如 A_GOLD -> base_id="A"，前端无需切字符串）',
    gold: '是否为带金框的镀金衍生符号（true 时仅出现在第 2/3/4 列，参与中奖后逐格转 W，多路共用只转一次）',
    sku: '下注规格 SKU（/enter 下发档位列表，gemfall 为 15 档默认 0.02；/spin 请求传所选 SKU 或免费转哨兵 "free"）',
    mode: '运行模式：/enter 档位中为 normal；/spin 响应中 base=主游戏、free=免费旋转',
    total: '本档位单次下注总本金（2～4 位小数字符串 = base × bet_size × bet_level）',
    enabled: '该下注档位当前是否允许新单下注（true=开放，false=运营下架）',
    default: '是否为进游戏默认选中的推荐档位（true）',
    spec: '玩法专属筹码细项：{ bet_size, bet_level, base }',
    bet_size: '单注投注大小（2～4 位小数字符串，如 "0.02" / "1.00"）',
    bet_level: '投注倍数档位（gemfall 一维筹码固定 1；voyage/cruise 为 1/2/3/5/10）',
    base: '基础注数（voyage 固定 20；cruise/gemfall 固定 1）',
    rules: '规则与赔付表配置对象（供动态渲染赔付表与玩法弹窗）',
    evaluator: '判奖引擎类型："ways" 表示左起相邻列按路判奖',
    min_match: '最低起奖连续列数（固定 3，即从第 1 列起至少连续 3 列命中）',
    max_ways: '单盘理论最大中奖路数（voyage=10000，cruise=4096，gemfall=1024）',
    ladder: '主游戏同一转内连续消除的倍数阶梯数组（gemfall=[1,2,3,5]，voyage/cruise=[1]）',
    free_ladder: '免费旋转模式下的连消倍数阶梯数组（gemfall=[2,4,6,10]，翻倍加成）',
    wild_win_policy: '百搭分配判奖策略（gemfall="max_total_pay" 同轮所有 W 统一替代整轮总返奖最高的 1 种普通宝石，同分取小 ID A<B<...<H）',
    allow_pure_wild: '是否允许纯 WILD 连续列独立按最高赔率符号计奖（gemfall=true）',
    gold_reels: '允许出现镀金符号的列下标数组（gemfall=[1,2,3]，即中间第 2/3/4 列，0 起算）',
    gold_transform_to: '镀金符号参与中奖后原地转换的目标符号 ID（新局为 "W" 百搭，历史规则为 "S" 夺宝）',
    free_spin_awards: '终盘夺宝个数到赠送免费旋转次数的映射表（gemfall 为 {"3":10,"4":12,"5":14,"6":16}，6+ 封顶 16）',
    allow_retrigger: '免费旋转期间是否允许再次集齐夺宝无限追加免费次数（gemfall=true，cruise=false）',
    max_win_multiplier: '单转最高赔付封顶倍数（cruise=2500；gemfall 默认不封顶省略）',
    paytable_scale: '赔付表定点整数缩放分母（cruise/gemfall=10000 万分位，实际单路倍率 = 表值 ÷ 10000）',
    paytable: '符号赔付表 { 符号ID: { "3":值, "4":值, "5":值, "6"?:值 } }',

    // /spin 下注与连消轨迹
    order_id: '注单号（请求传客户端幂等短单号；响应回服务端带前缀落库单号 R/C/G{id}-xxx，查明细必用响应单号）',
    seq: '本转在父注单内的序号：主游戏为 1，免费旋转从 2 起依次递增',
    win: '奖金金额（/spin 中为 2～4 位小数积分字符串；快照 spin.win 在 voyage/cruise 为整数，gemfall 为金额字符串）',
    capped: '是否触发单转封顶停盘（true 时末轮保留盘面，removed/moves/placed 皆为空）',
    scatters: '本转终盘夺宝总数（gemfall 只数主盘 4 行，预备行的 S 不计，满 3 颗触发或追加免费转，cruise 主转满 4 颗触发）',
    free_spins_awarded: '本转新触发或免费内 Retrigger 追加赠送的免费旋转次数（gemfall: 3/4/5/6+ -> 10/12/14/16）',
    free_spin: '免费旋转进度对象（主转触发、免费转进行中、末转完结及 /enter 重连恢复时返回）',
    active: '免费旋转是否仍在运行中（true=还有剩余次数；false=末转已完成并一次性合并派奖）',
    initial_spins: '本局主转首次触发免费局时获得的初始免费次数（gemfall 专属，如 10/12/14/16）',
    extra_spins: '免费旋转期间通过 Retrigger 累计追加的额外免费次数（恒满足 initial_spins + extra_spins == total_spins）',
    total_spins: '本局免费旋转当前累计总次数（cruise 固定；gemfall 随 Retrigger 动态累加）',
    remaining_spins: '当前剩余免费旋转次数（压哨 Retrigger 时先 -1 再 +retrigger；真正归 0 时合并派奖）',
    completed_spins: '已完成免费旋转次数（恒满足 completed_spins + remaining_spins == total_spins）',
    base_win: '触发免费局的那一笔主游戏奖金（暂存，待末转与 free_win 合并入账）',
    free_win: '全部已打免费转的累计奖金（暂存，末转一起派入钱包）',
    total_win: '本局免费模式累计总奖金（恒等于 base_win + free_win）',
    last_board: '断线重连恢复现场时的上一次停轴盘面（含保留未消的金框与 S，仅 /enter 进行中免费局下发）',
    spin: '整转盘面与动画数据包：{ initial 初盘, cascades[] 逐轮消除, final 终盘 }',
    initial: '本转刚停轴时的初始盘面（消除前）',
    final: '所有连消全部结束后的最终停轴盘面（无新中奖或封顶停盘盘面）',
    cascades: '逐轮消除步骤数组（未中奖为空数组 []；gemfall 每项含 5 拍：高亮/W绑定 → 消除+镀金转W → 下落 → 补位 → 对账）',
    index: '本轮消除序号（从 0 开始，0 表示第 1 轮消除）',
    wins: '本轮中奖符号明细数组（gemfall 同轮多符号按基础赔率 odds 从小到大排列）',
    wild_assignments: '本轮参与中奖的 WILD 统一替代绑定列表 [{cell:{row,col}, as:"目标普通宝石ID"}]（同轮 as 恒为同一种宝石）',
    as: '该格 WILD 在本轮排他替代的目标普通宝石符号 ID',
    transforms: '本轮中奖金边按坐标去重后的转换列表 [{cell:{row,col}, from:"A_GOLD", to:"W"}]。转换格不进 removed，旧单按实际 to 显示。',
    symbol: '符号编码（如 gemfall 的 A~H / A_GOLD~H_GOLD / W / S，voyage 的 H1~N / W，cruise 的 demo_*）',
    count: '连续命中列数（或汇总记录笔数）',
    ways: '该符号的中奖组合条数（路数 = col_counts 各列命中格数连乘）',
    col_counts: '从第 1 列起每一列参与该符号中奖的格数数组（元素连乘 == ways）',
    odds: '该符号对应连数的赔付表原值（voyage 为基础分 coins；cruise/gemfall 为 ×10000 万分位整数）',
    pay_coins: '该符号未乘档位与连消倍率前的原始总分值 = odds × ways',
    win_coins: '快照中本轮或本转累计万分位分值整数（含连消倍率 Σ(pay_coins × multiplier)）',
    cells: '中间主盘面中奖格子坐标数组 [{row, col}]（含同列命中的普通格、镀金格与绑定的 W 格）',
    top_cells: '顶部横轴参与本次中奖的列号数组（范围 1..4，直接对应 top_board[col]）',
    pay: '该中奖符号奖金（/spin 为 2～4 位小数金额字符串；快照中 voyage/cruise 为整数，gemfall 为金额字符串）',
    multiplier: '本轮连消倍数（gemfall 主转 1/2/3/5、免费 2/4/6/10，在单项取整前乘入）',
    removed: '本轮在主盘面实际消除留洞的格子坐标（注意：gemfall 镀金中奖格走 transforms 按 to 转换，不进 removed！）',
    top_removed: '本轮在顶部横轴实际消除的列号数组（1..4，无顶轴游戏省略或 []）',
    moves: '主盘面存留符号（含刚由镀金转换的符号）向下沉底的位移列表 [{from:{row,col}, to:{row,col}}]',
    top_moves: '顶部横轴未消除旧格向左推进的位移列表 [{from:列号, to:列号}]',
    placed: '主盘补位列表 [{cell:{row,col}, symbol}]。宝石狂潮每列 row 最大的一格由原预备符号补入，其余从上方跟进。第 2/3/4 列可补入 *_GOLD。',
    top_placed: '顶部横轴从最右侧新滑入补位的符号列表 [{col:列号, symbol}]',
    from: '动作起始值：在 moves 中为原位置 {row,col}/列号；在 transforms 中为转换前原符号 ID（如 "A_GOLD"）',
    to: '动作目标值：在 moves 中为目标位置 {row,col}/列号；在 transforms 中为转换后新符号 ID（如 "W"）',
    cell: '格子落定或发生动作的主盘坐标 {row, col}',
    row: '主盘行号下标（0=最顶行，3=最底行）',
    col: '盘面列号下标（0=最左第 1 列；gemfall 最右为 4，voyage/cruise 最右为 5）',

    // /history & /bet/detail & 快照
    next_cursor: '下一页游标 ID（0 表示已到最后一页，非 0 时下次查历史传 ?cursor=该值）',
    summary: '按游戏+币种分组的统计汇总数组（请求传 include_summary=1 时返回）',
    game_id: '游戏数字编号（10=voyage 远航连消，11=cruise 邮轮连消，15=gemfall 宝石狂潮）',
    bet_type: '下注业务类型（连消玩法为 "spin"）',
    has_free_spins: '本单是否含免费转。true 时单号旁显示 FREE，false 时不显示。只要明细中有 settlement_type 为 free 的转就算，零奖也算，只有主转扣本金。',
    bet_amount: '该注单实际扣除的投注本金（2～4 位小数字符串；免费局仅主转扣 1 次）',
    created_at: '注单受理/创建时间（RFC3339 UTC 字符串，前端按本地时区展示）',
    settled_at: '注单最终结算完成时间（RFC3339 UTC 字符串）',
    bet_minor: '汇总总投注额（万分位整数字符串，除以 10000 得积分金额）',
    win_minor: '汇总总派彩额（万分位整数字符串，除以 10000 得积分金额）',
    order: '父注单主记录对象（含总投注、整局总奖金与终态）',
    details: '整局逐转明细快照数组（voyage 为 1 条；cruise 免费局为 1 条主转 + N 条免费转）',
    snapshot_type: '快照协议类型（"cascade" 表示连消盘面回放协议）',
    snapshot_version: '快照版本。邮轮和宝石狂潮 v3 逐项取整到 0.0001，旧明细取整到 0.01。同一注单按每转各自版本复盘，远航连消仍为 v1。',
    settlement_type: '该转结算类型：draw=主游戏付费转，free=免费旋转子结算',
    settlement_count: '主转触发赠送的免费次数（未触发为 0）',
    cascade_count: '该转内一共发生的连消轮数',
    snapshot: '服务端落库的完整单转审计快照 JSON（供客服/后台 100% 复盘）',
    seed: '本局随机数种子字符串（服务端离线重放审计用）',
    configVersion: '快照记录的生成配置版本（驼峰字段）',
    rulesVersion: '快照记录的规则版本（驼峰字段）',
    bet: '快照内记录的下注档位参数快照 { base, size, level, total, scale? }',
    size: '快照下注大小（等同 bet_size）',
    level: '快照下注倍数（等同 bet_level）',
    scale: '快照赔付表缩放分母（cruise=10000，voyage 省略按 1）',
    maxWinMultiplier: '快照记录的单转封顶倍数（2500）',
    winCoins: '快照本转原始总分值整数（voyage=coins，cruise=万分位）',
    balanceBefore: '本转扣款/结算前的钱包余额（Mock 快照补充，便于核对账变）',
    balanceAfter: '本转完成后的钱包余额（便于与前后转逐笔对账）',
    freeSpin: '快照内记录的免费局进度对象（驼峰字段）',
    freeSpinsAwarded: '快照内记录的主转赠送免费次数',
    attempts: '开奖引擎内部尝试次数（正常为 1）',
    board: '快照中该轮消除前的完整盘面（/bet/detail 快照专有，/spin 省略）',
    after: '快照中该轮补位后的完整盘面。宝石狂潮 /bet/detail 的 after.preview_board 对应 /spin 同轮的 preview_after。',
    scenario: '离线 Mock 预设剧本名称（random / big_cascade / free_spin / capped / no_win）',
    reset: '是否执行了离线演示数据重置（true）',
  };

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 把类似 data.spin.cascades[0].wins[1].pay 规范化为 data.spin.cascades[].wins[].pay 便于规则匹配
  function normalizeFieldPath(path) {
    return String(path || '').replace(/\[\d+\]/g, '[]');
  }

  function lookupFieldMeaning(key, fullPath = '') {
    const norm = normalizeFieldPath(fullPath);
    for (const rule of PATH_FIELD_DOCS) {
      if (rule.match.test(norm)) return rule.meaning;
    }
    if (key && Object.prototype.hasOwnProperty.call(KEY_FIELD_DOCS, key)) {
      return KEY_FIELD_DOCS[key];
    }
    // 动态赔付表里的符号键或连数键提示
    if (/paytable\.[^.]+$/.test(norm)) {
      const sym = window.DPlayReplayStudio?.CASCADE_SYMBOLS?.[key];
      return sym ? `符号「${sym.icon} ${sym.name}」各连数赔付配置` : `符号 ${key} 的赔付配置`;
    }
    if (/paytable\.[^.]+\.[3-6]$/.test(norm)) {
      return `从第 1 列起连续命中 ${key} 列时的基础赔付值`;
    }
    return '';
  }

  async function copyText(text, okMsg = '📋 已复制到剪贴板') {
    const str = String(text ?? '');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(str);
      } else {
        throw new Error('clipboard unavailable');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
    }
    const toast = document.getElementById('toast');
    if (toast) {
      toast.textContent = okMsg;
      toast.classList.remove('hidden');
      clearTimeout(copyText._t);
      copyText._t = setTimeout(() => toast.classList.add('hidden'), 2400);
    }
  }

  function isPrimitive(v) {
    return v === null || typeof v !== 'object';
  }

  // 判断短纯值数组（例如 ["H1","T","H3","H3","T","H1"] 或 [1, 2, 1]），单行紧凑展示更易读
  function isCompactPrimitiveArray(arr) {
    if (!Array.isArray(arr) || arr.length === 0 || arr.length > 8) return false;
    return arr.every((x) => isPrimitive(x) && String(x).length <= 14);
  }

  function formatPrimitiveHtml(val) {
    if (val === null) return '<span class="jt-null">null</span>';
    if (typeof val === 'boolean') return `<span class="jt-bool">${val}</span>`;
    if (typeof val === 'number') return `<span class="jt-num">${val}</span>`;
    return `<span class="jt-str">"${esc(val)}"</span>`;
  }

  function typeLabelOf(val) {
    if (val === null) return 'null';
    if (Array.isArray(val)) return `array[${val.length}]`;
    return typeof val;
  }

  function valuePreview(val) {
    if (val === null) return 'null';
    if (typeof val === 'string') return `"${val.length > 36 ? val.slice(0, 36) + '…' : val}"`;
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (Array.isArray(val)) {
      if (val.length === 0) return '[]';
      if (isCompactPrimitiveArray(val)) return JSON.stringify(val);
      return `[ ${val.length} 项 ]`;
    }
    const keys = Object.keys(val);
    return keys.length === 0 ? '{}' : `{ ${keys.length} 字段 }`;
  }

  // 从当前 JSON 对象提取全部字段词典条目（按规范路径去重，保留首次出现的实际值示例）
  function extractFieldGlossary(data, rootLabel = '') {
    const seen = new Map();
    function walk(val, path, keyName) {
      if (keyName) {
        const norm = normalizeFieldPath(path);
        if (!seen.has(norm)) {
          seen.set(norm, {
            path: norm,
            rawPath: path,
            key: keyName,
            type: typeLabelOf(val),
            sample: valuePreview(val),
            meaning: lookupFieldMeaning(keyName, path) || '（接口载荷字段，可对照上方完整 JSON 查看上下文）',
            known: Boolean(lookupFieldMeaning(keyName, path)),
          });
        }
      }
      if (Array.isArray(val)) {
        // 仅采样前 2 项即可覆盖数组内部结构，避免 35 条 SKU 刷屏
        for (let i = 0; i < Math.min(val.length, 2); i++) {
          walk(val[i], `${path}[${i}]`, '');
        }
      } else if (val && typeof val === 'object') {
        for (const [k, v] of Object.entries(val)) {
          const nextPath = path ? `${path}.${k}` : k;
          walk(v, nextPath, k);
        }
      }
    }
    walk(data, rootLabel, '');
    return Array.from(seen.values());
  }

  // ------------------------------------------------------------------
  // 挂载可折叠、可展开、可搜索、带行内中文注释与复制按钮的交互式 JSON 树
  // ------------------------------------------------------------------
  function mountJsonTree(container, data, options = {}) {
    const {
      defaultExpandDepth = 2,
      showComments = true,
      maxHeight = null,
      showFullscreenBtn = false,
      fullscreenTitle = '完整 JSON 结构检查',
    } = options;

    const state = {
      showComments,
      query: '',
      expandMode: 'default', // 'default' | 'all' | 'none'
      collapsedPaths: new Set(),
      nodeValues: new Map(),
    };

    function isDefaultCollapsed(depth, keyName, val) {
      if (depth >= defaultExpandDepth) return true;
      if (Array.isArray(val) && val.length > 6 && (keyName === 'sku' || keyName === 'moves' || keyName === 'placed' || keyName === 'removed' || keyName === 'symbols')) {
        return true;
      }
      return false;
    }

    function snapshotCurrentCollapsed(val, keyName, path, depth) {
      if (isPrimitive(val) || isCompactPrimitiveArray(val)) return;
      const isArr = Array.isArray(val);
      const entries = isArr ? val.map((v, i) => [String(i), v]) : Object.entries(val);
      if (entries.length === 0) return;
      const p = path || '$';
      const currentlyCollapsed = state.expandMode === 'all'
        ? false
        : (state.expandMode === 'none' ? depth >= 1 : isDefaultCollapsed(depth, keyName, val));
      if (currentlyCollapsed) state.collapsedPaths.add(p);
      entries.forEach(([k, childVal]) => {
        const childPath = isArr ? `${path}[${k}]` : (path ? `${path}.${k}` : k);
        snapshotCurrentCollapsed(childVal, isArr ? '' : k, childPath, depth + 1);
      });
    }

    function shouldCollapse(path, depth, keyName, val) {
      if (state.query) return false; // 搜索时自动全部展开命中路径
      if (state.expandMode === 'all') return false;
      if (state.expandMode === 'none') return depth >= 1;
      if (state.expandMode === 'custom') return state.collapsedPaths.has(path);
      return isDefaultCollapsed(depth, keyName, val);
    }

    function matchesQuery(val, keyName, path, meaning) {
      const q = state.query.trim().toLowerCase();
      if (!q) return true;
      if (String(keyName || '').toLowerCase().includes(q)) return true;
      if (String(meaning || '').toLowerCase().includes(q)) return true;
      if (isPrimitive(val) && String(val).toLowerCase().includes(q)) return true;
      if (Array.isArray(val)) {
        return val.some((item, idx) => matchesQuery(item, '', `${path}[${idx}]`, ''));
      }
      if (val && typeof val === 'object') {
        return Object.entries(val).some(([k, v]) => {
          const p = path ? `${path}.${k}` : k;
          return matchesQuery(v, k, p, lookupFieldMeaning(k, p));
        });
      }
      return false;
    }

    function renderNode(val, keyName, path, depth, isLast) {
      const meaning = keyName ? lookupFieldMeaning(keyName, path) : '';
      if (state.query && !matchesQuery(val, keyName, path, meaning)) return '';

      state.nodeValues.set(path || '$', val);
      const q = state.query.trim().toLowerCase();
      const keyHit = q && (
        String(keyName || '').toLowerCase().includes(q) ||
        String(meaning || '').toLowerCase().includes(q) ||
        (isPrimitive(val) && String(val).toLowerCase().includes(q))
      );
      const comma = isLast ? '' : '<span class="jt-punct">,</span>';
      const keyHtml = keyName !== ''
        ? `<span class="jt-key" title="${esc(meaning || path)}">"${esc(keyName)}"</span><span class="jt-punct">: </span>`
        : '';
      const commentHtml = state.showComments && meaning
        ? `<span class="jt-comment" title="${esc(meaning)}">// ${esc(meaning)}</span>`
        : '';
      const copyActionsHtml = `<span class="jt-node-actions">
        ${path ? `<button type="button" class="jt-mini-btn" data-jt-copy-path="${esc(path)}" title="复制字段路径 ${esc(path)}">路径</button>` : ''}
        <button type="button" class="jt-mini-btn" data-jt-copy-val="${esc(path || '$')}" title="复制此节点值 / JSON">复制</button>
      </span>`;

      // 原始值 或 短原始数组（如盘面一行 ["H1","T",...]）单行显示
      if (isPrimitive(val) || isCompactPrimitiveArray(val)) {
        const valHtml = Array.isArray(val)
          ? `<span class="jt-punct">[</span>${val.map((x) => formatPrimitiveHtml(x)).join('<span class="jt-punct">, </span>')}<span class="jt-punct">]</span>`
          : formatPrimitiveHtml(val);
        return `<div class="jt-line${keyHit ? ' jt-hit' : ''}">
          <span class="jt-spacer"></span>${keyHtml}${valHtml}${comma}${commentHtml}${copyActionsHtml}
        </div>`;
      }

      const isArr = Array.isArray(val);
      const entries = isArr ? val.map((v, i) => [String(i), v]) : Object.entries(val);
      const openBr = isArr ? '[' : '{';
      const closeBr = isArr ? ']' : '}';

      if (entries.length === 0) {
        return `<div class="jt-line${keyHit ? ' jt-hit' : ''}">
          <span class="jt-spacer"></span>${keyHtml}<span class="jt-punct">${openBr}${closeBr}</span>${comma}${commentHtml}${copyActionsHtml}
        </div>`;
      }

      const collapsed = shouldCollapse(path || '$', depth, keyName, val);
      const countText = isArr ? `${entries.length} 项` : `${entries.length} 字段`;

      if (collapsed) {
        return `<div class="jt-node">
          <div class="jt-line${keyHit ? ' jt-hit' : ''}">
            <button type="button" class="jt-toggle" data-jt-toggle="${esc(path || '$')}" aria-expanded="false" title="点击展开">▸</button>${keyHtml}<button type="button" class="jt-summary-btn" data-jt-toggle="${esc(path || '$')}">${openBr} … ${countText} ${closeBr}</button>${comma}${commentHtml}${copyActionsHtml}
          </div>
        </div>`;
      }

      const childrenHtml = entries.map(([k, childVal], idx) => {
        const childPath = isArr
          ? `${path}[${k}]`
          : (path ? `${path}.${k}` : k);
        return renderNode(childVal, isArr ? '' : k, childPath, depth + 1, idx === entries.length - 1);
      }).join('');

      return `<div class="jt-node">
        <div class="jt-line${keyHit ? ' jt-hit' : ''}">
          <button type="button" class="jt-toggle" data-jt-toggle="${esc(path || '$')}" aria-expanded="true" title="点击折叠">▾</button>${keyHtml}<span class="jt-punct">${openBr}</span><span class="jt-count">${countText}</span>${commentHtml}${copyActionsHtml}
        </div>
        <div class="jt-children">${childrenHtml}</div>
        <div class="jt-line"><span class="jt-spacer"></span><span class="jt-punct">${closeBr}</span>${comma}</div>
      </div>`;
    }

    container.innerHTML = `
      <div class="jt-wrap">
        <div class="jt-toolbar">
          <div class="jt-toolbar-left">
            <button type="button" class="jt-tool-btn" data-jt-act="expand-all">📂 全部展开</button>
            <button type="button" class="jt-tool-btn" data-jt-act="collapse-all">📁 全部折叠</button>
            <button type="button" class="jt-tool-btn${state.showComments ? ' active' : ''}" data-jt-act="toggle-comments">💬 字段中文注释：${state.showComments ? '开' : '关'}</button>
          </div>
          <div class="jt-toolbar-right">
            <input type="text" class="jt-search" data-jt-search placeholder="🔍 搜字段/含义/值..." value="" />
            <button type="button" class="jt-tool-btn" data-jt-act="copy-all">📋 复制 JSON</button>
            ${showFullscreenBtn ? '<button type="button" class="jt-tool-btn jt-tool-accent" data-jt-act="fullscreen">⛶ 全屏放大</button>' : ''}
          </div>
        </div>
        <div class="jt-body"${maxHeight ? ` style="max-height:${maxHeight};"` : ''}></div>
      </div>`;

    const bodyEl = container.querySelector('.jt-body');
    const toggleCommentsBtn = container.querySelector('[data-jt-act="toggle-comments"]');

    function renderBody() {
      state.nodeValues.clear();
      const treeHtml = renderNode(data, '', '', 0, true) || '<div class="empty-cell">没有匹配该关键字的字段或数值</div>';
      bodyEl.innerHTML = treeHtml;
      if (toggleCommentsBtn) {
        toggleCommentsBtn.classList.toggle('active', state.showComments);
        toggleCommentsBtn.textContent = `💬 字段中文注释：${state.showComments ? '开' : '关'}`;
      }

      bodyEl.querySelectorAll('[data-jt-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = btn.dataset.jtToggle;
          if (state.expandMode !== 'custom') {
            state.collapsedPaths.clear();
            snapshotCurrentCollapsed(data, '', '', 0);
            state.expandMode = 'custom';
          }
          if (state.collapsedPaths.has(p)) state.collapsedPaths.delete(p);
          else state.collapsedPaths.add(p);
          renderBody();
        });
      });

      bodyEl.querySelectorAll('[data-jt-copy-path]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const p = btn.dataset.jtCopyPath;
          copyText(p, `📋 已复制路径：${p}`);
        });
      });

      bodyEl.querySelectorAll('[data-jt-copy-val]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const p = btn.dataset.jtCopyVal;
          const v = state.nodeValues.get(p);
          const text = typeof v === 'string' ? v : JSON.stringify(v, null, 2);
          copyText(text, `📋 已复制节点 ${p === '$' ? '全部 JSON' : p}`);
        });
      });
    }

    container.querySelector('[data-jt-act="expand-all"]')?.addEventListener('click', () => {
      state.expandMode = 'all';
      state.collapsedPaths.clear();
      renderBody();
    });
    container.querySelector('[data-jt-act="collapse-all"]')?.addEventListener('click', () => {
      state.expandMode = 'none';
      state.collapsedPaths.clear();
      renderBody();
    });
    toggleCommentsBtn?.addEventListener('click', () => {
      state.showComments = !state.showComments;
      renderBody();
    });
    container.querySelector('[data-jt-act="copy-all"]')?.addEventListener('click', () => {
      copyText(JSON.stringify(data, null, 2), '📋 已复制完整格式化 JSON');
    });
    container.querySelector('[data-jt-act="fullscreen"]')?.addEventListener('click', () => {
      openFullscreenJsonModal(fullscreenTitle, data);
    });
    container.querySelector('[data-jt-search]')?.addEventListener('input', (e) => {
      state.query = e.target.value;
      renderBody();
    });

    renderBody();
  }

  // ------------------------------------------------------------------
  // 挂载当前接口的「字段含义速查表」（自动提取本条请求+响应里所有字段与实值）
  // ------------------------------------------------------------------
  function mountFieldGlossary(container, resBody, reqData) {
    const resFields = extractFieldGlossary(resBody, '');
    const reqFields = reqData ? extractFieldGlossary(reqData, 'request') : [];
    const allFields = [...resFields, ...reqFields];
    let filterText = '';

    container.innerHTML = `
      <div class="fg-wrap">
        <div class="fg-bar">
          <span class="muted small">共识别 <strong>${allFields.length}</strong> 个字段（点字段名可复制路径，点实值可复制数值）</span>
          <input type="text" class="jt-search" data-fg-search placeholder="🔍 过滤字段名或中文含义..." value="" />
        </div>
        <div class="fg-table-wrap">
          <table class="data-table fg-table">
            <thead>
              <tr>
                <th style="width:28%;">字段路径</th>
                <th style="width:18%;">当前实值</th>
                <th>中文含义与联调说明</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>`;

    const tbody = container.querySelector('tbody');

    function renderRows() {
      const q = filterText.trim().toLowerCase();
      const rows = q
        ? allFields.filter((f) =>
          f.path.toLowerCase().includes(q) ||
          f.key.toLowerCase().includes(q) ||
          f.meaning.toLowerCase().includes(q) ||
          f.sample.toLowerCase().includes(q)
        )
        : allFields;

      tbody.innerHTML = rows.length ? rows.map((f) => `<tr>
        <td>
          <button type="button" class="fg-copy-chip" data-fg-copy="${esc(f.rawPath)}" title="点击复制路径 ${esc(f.rawPath)}"><code>${esc(f.path)}</code></button>
          <div class="fg-type">${esc(f.type)}</div>
        </td>
        <td>
          <button type="button" class="fg-val-chip" data-fg-copy="${esc(f.sample.replace(/^"|"$/g, ''))}" title="点击复制实值">${esc(f.sample)}</button>
        </td>
        <td class="${f.known ? 'fg-meaning' : 'muted'}">${esc(f.meaning)}</td>
      </tr>`).join('') : '<tr><td colspan="3" class="empty-cell">没有匹配的字段</td></tr>';

      tbody.querySelectorAll('[data-fg-copy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const txt = btn.dataset.fgCopy;
          copyText(txt, `📋 已复制：${txt}`);
        });
      });
    }

    container.querySelector('[data-fg-search]')?.addEventListener('input', (e) => {
      filterText = e.target.value;
      renderRows();
    });

    renderRows();
  }

  function openFullscreenJsonModal(title, data) {
    if (window.DPlayReplayStudio?.openStackedModal) {
      window.DPlayReplayStudio.openStackedModal({
        title: `🔍 ${title}`,
        width: 1080,
        mount(bodyEl) {
          mountJsonTree(bodyEl, data, {
            defaultExpandDepth: 3,
            showComments: true,
            maxHeight: '72vh',
            showFullscreenBtn: false,
          });
        },
      });
    }
  }

  window.DPlayJsonInspector = {
    lookupFieldMeaning,
    extractFieldGlossary,
    mountJsonTree,
    mountFieldGlossary,
    openFullscreenJsonModal,
    copyText,
  };
})();
