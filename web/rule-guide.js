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
            { field: 'wins[].pay', desc: 'floor(总注万分位整数 × 赔率 × 路数 ÷ 10000) ÷ 10000（单项向下取整到万分位，全部参数可验算）' },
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
    gemfall: {
      id: 'gemfall',
      gameCode: 'casual-cascade-gemfall',
      name: '宝石狂潮',
      icon: '💎',
      tagline: '4×5 宝石盘 · 1024 路 · 第 2/3/4 列镀金原地转百搭 · 双阶梯 · 免费无限追加',
      summaryBadges: ['4×5 共 1024 路', '第 2/3/4 列镀金转 W', '同轮 WILD 统一替代择高', '阶梯 [1,2,3,5]/[2,4,6,10]', '免费无限 Retrigger'],
      scenes: [
        {
          id: 'gf-gold-layout',
          stepNo: 1,
          tabLabel: '主盘、预备行与镀金框',
          title: '第 1 幕 · 4×5 宝石盘面与「第 2/3/4 列专属镀金框」',
          badge: '盘面与镀金',
          plainText:
            '只有下方 5 列 × 4 行计奖。上方露出约三分之一的 5 颗符号正在等候补位，落入主盘前不算路数，夺宝 S 也不计数。每次主转或免费转都重新生成预备行。8 种普通宝石 A～H 只有在第 2、3、4 列才可能镀金，金边与普通宝石合并算路。百搭 W 和夺宝 S 不会镀金。',
          devMapping: [
            { field: 'layout = {rows:4, cols:5}', desc: '主盘 4 行 × 5 列（无顶轴），max_ways = 1024' },
            { field: 'preview_board[col]', desc: '列号 0～4。进桌读 initial_board，重连读 last_board。每次旋转从 spin.initial 开始，停盘看 spin.final。旧局无此字段时只显示主盘。' },
            { field: 'symbols[].base_id & gold', desc: 'A_GOLD 显式下发 base_id:"A", gold:true，前端无需做字符串切分' },
            { field: 'rules.gold_reels = [1,2,3]', desc: '0 起算列下标：仅中间第 2、3、4 列可生成镀金宝石' },
          ],
          stageKind: 'gemfall_gold_layout',
        },
        {
          id: 'gf-ways-order',
          stepNo: 2,
          tabLabel: '1024 路与赔率升序',
          title: '第 2 幕 · 连续列相乘算路 & 同轮按基础赔率从小到大排列',
          badge: '算分公式',
          plainText:
            '左起连续 3~5 列命中同种宝石（普通与镀金合并计数）即中奖。若同一轮同时有多种宝石中奖，严格按该符号当次连数的「基础赔率从小到大」依次排列结算；每一项奖金都先把当轮连消倍率乘进去，再除以 10000 独立向下取整到万分位！',
          devMapping: [
            { field: 'wins[] 排序规则', desc: '同轮多符号按 wins[].odds 从小到大升序排列（同赔率按 symbol 升序）' },
            { field: 'wins[].pay 唯一锁定公式', desc: 'floor(总注万分位整数 × odds × ways × multiplier ÷ 10000) ÷ 10000，单项已含当轮倍率' },
            { field: 'cascades[i].win', desc: '直接等于本轮 Σ wins[].pay（切勿在前端二次再乘 multiplier！）' },
          ],
          stageKind: 'gemfall_ways_order',
        },
        {
          id: 'gf-wild-policy',
          stepNo: 3,
          tabLabel: '同轮 WILD 统一替代',
          title: '第 3 幕 · 同轮多百搭统一变同一种！遍历 A~H 选整轮最高总返奖',
          badge: '百搭策略',
          plainText:
            '同一轮存在 1 颗或多颗 🌈 百搭 W 时，所有 W 只能统一替代同一种普通宝石（严禁一颗替 A、另一颗替 B）！系统先算自然中奖，再遍历全部 W 统一替代 A~H 的 8 种方案，选整轮总返奖最高者（如蓝宝 B 2 路=16000 > 红宝 A 1 路=5000，平局取 A<B<...<H）；没借用 W 的自然 3 连（如绿晶 C=10000）照常独立发奖！',
          devMapping: [
            { field: 'rules.wild_win_policy', desc: '"max_total_pay"：同轮所有 W 统一替代整轮总返奖最高的 1 种符号，平局取小 ID' },
            { field: 'cascades[i].wild_assignments', desc: '显式输出 [{cell:{row:0,col:1}, as:"B"}]，前端直接据此播连线动画' },
            { field: 'rules.allow_pure_wild = false', desc: '连续段内必须包含至少 1 颗真实目标宝石（含镀金）；候选有效时全百搭子路径也计入路数' },
          ],
          stageKind: 'gemfall_wild_policy',
        },
        {
          id: 'gf-transform-drop',
          stepNo: 4,
          tabLabel: '镀金转 W 并下落',
          title: '第 4 幕 · 镀金宝石中奖不消失！原地翻转为 🌈百搭 W 并随重力下落',
          badge: '核心特色',
          plainText:
            '中奖金边先按普通宝石计奖，每颗原地转一个百搭 W。只有 1 颗也转，多路共用同格只转一次，未中奖保留金边。W 随本列下落，下一轮可替代普通宝石，再中奖就消除。每列的预备符号先填最下面的空位，其余符号从上方跟进。若空了两格，预备符号就落到主盘第 2 行，新符号补在第 1 行，列顶再露出下一颗。没有空位的列保持原样。',
          devMapping: [
            { field: 'cascades[i].transforms', desc: '[{cell:{row,col}, from:"A_GOLD", to:"W"}]，镀金中奖格绝不进 removed！' },
            { field: 'cascades[i].moves', desc: '基于转换完成后的盘面搬运，刚翻出的 W 会随下方空洞正常下落' },
            { field: 'cascades[i].placed', desc: '按 cell.col 分组，cell.row 最大的补位格接住该列原预备符号。金边转 W 留场，不占补位名额。' },
            { field: 'cascades[i].preview_after', desc: '/spin 本轮补位后的预备行。/bet/detail 可用 board.preview_board 和 after.preview_board 核对前后变化。' },
          ],
          stageKind: 'gemfall_transform_drop',
        },
        {
          id: 'gf-ladder-retrigger',
          stepNo: 5,
          tabLabel: '双阶梯与无限追加',
          title: '第 5 幕 · 免费局阶梯翻倍 [2,4,6,10] & 无上限 Retrigger 追加',
          badge: '免费与倍增',
          plainText:
            '连消停盘后，场上共有 3 / 4 / 5 / 6+ 颗 🌟夺宝 S（只数终盘主盘的 S，W 不计入）即送 6 / 8 / 10 / 12 次免费旋转。进入免费局后连消倍率阶梯直接从 [×1,×2,×3,×5] 翻倍升级为 [×2,×4,×6,×10]！免费期间某转停盘若再次凑满 ≥3 颗 S，继续追加 +6~+12 次，无上限累加，全部打完一次性派彩入账！',
          devMapping: [
            { field: 'rules.ladder / free_ladder', desc: '主游戏 [1, 2, 3, 5] vs 免费模式 [2, 4, 6, 10]（第 4+ 轮封顶 ×5 / ×10）' },
            { field: 'initial_spins + extra_spins', desc: 'free_spin 显式拆分初始赠送与累计追加次数，总和恒等于 total_spins' },
            { field: '压哨 Retrigger 守恒', desc: '哪怕在 remaining_spins=1 最后一转触发追加，也会无缝续命不提前结单' },
          ],
          stageKind: 'gemfall_ladder_retrigger',
        },
      ],
    },
  };

  const RULE_GUIDE_LIST = [RULE_GUIDE_GAMES.gemfall, RULE_GUIDE_GAMES.cruise, RULE_GUIDE_GAMES.voyage];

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
    gemfall_gold_layout: [
      '① 主盘最多 4×4×4×4×4 = 1,024 路。图中预备行有 1 颗 S，主盘有 1 颗 S，实际只计 1 颗。',
      '② 第 1 列与第 5 列永远只出普通宝石（绝不出现金框）',
      '③ 中间第 2、3、4 列的普通宝石按概率披上 ✨流光金框（A_GOLD~H_GOLD）',
      '④ 算路时 A_GOLD 与普通 A 完全等价合并计数，接口显式带 base_id:"A", gold:true',
    ],
    gemfall_ways_order: [
      '① 同轮同时命中 2 种宝石：🌸粉钻 G（3连 odds=800）与 ♦️红宝 A（3连 odds=1000）',
      '② 严格按基础赔率从小到大排列：先排 🌸粉钻 G(800)，再排 ♦️红宝 A(1000)',
      '③ 单项先乘本轮连消倍率（如 ×2）再独立 ÷10000 向下取整到万分位',
      '④ 本轮奖金 cascades[i].win = Σ wins[].pay（前端切勿二次再乘倍率！）',
    ],
    gemfall_wild_policy: [
      '① 第 2 列出现 1 颗 🌈百搭 W：既能连 ♦️红宝 A，也能连 🔷蓝宝 B',
      '② 候选比大小：帮红宝 A 得 1 路(1000) vs 帮蓝宝 B 得 2 路(1600) → 1600 胜出！',
      '③ W 排他绑定给 🔷蓝宝 B（wild_assignments:[{cell:(0,1), as:"B"}]），红宝断在 2 连',
      '④ 下方 💚绿晶 C 不依赖该 W 自成自然 3 连(600)，照常独立并存发奖！',
    ],
    gemfall_transform_drop: [
      '① 第 2 列命中 2 格：(0,1)✨镀金红宝 A_GOLD 与 (2,1)普通红宝 A',
      '② 分道扬镳：(2,1)普通 A 消除留洞（removed）；(0,1)A_GOLD 原地翻转为 🌈百搭 W（transforms）！',
      '③ 重力下落：刚变出来的 🌈百搭 W 与中间未消旧格一起往下掉填洞（moves ↓）',
      '④ 命中 2 格 − 转 W 留场 1 格 = 补 1 格。预备蓝宝 B 落到 (0,1)，新预备绿晶 C 在列顶等候。',
    ],
    gemfall_ladder_retrigger: [
      '① 停盘集齐 3 / 4 / 5 / 6+ 颗 🌟S → 触发 10 / 12 / 14 / 16 次免费旋转（仅主转扣 1 次本金）',
      '② 免费局连消阶梯直接翻倍：[×1, ×2, ×3, ×5] 升级为 [×2, ×4, ×6, ×10]！',
      '③ 免费内某转停盘再次集齐 ≥3 颗 🌟S → 无限 Retrigger 追加 +10/+12/+14/+16 次！',
      '④ 剩余次数真正归 0 时：主转 + 全部免费转累计奖金一次性合并派入钱包',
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
    if (normalized.includes('gemfall')) return 'gemfall';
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
    else formula = '<div class="rg-anim-pop"><div class="rg-mono-sky">总路数 = 列1(1) × 列2(2) × 列3(1) = 2 路</div><div>奖金 = floor(10000 × 赔率 10000(3连=1×) × 路数 2 ÷ 10000) ÷ 10000 = +2.00 SC</div></div>';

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
    const { parseMinor, formatMinor } = window.DPlayMoney;
    const runningSum = formatMinor(ladder.slice(0, phase + 1).reduce((acc, x) => acc + parseMinor(x.win), 0n));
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

  function renderGemfallGoldLayoutStage(phase) {
    const goldBases = { A_GOLD: 'A', B_GOLD: 'B', C_GOLD: 'C', D_GOLD: 'D' };
    const board = [
      ['A', 'B_GOLD', 'A', 'E', 'F'],
      ['C', 'D', 'C_GOLD', 'W', 'G'],
      ['E', 'A_GOLD', 'F', 'D_GOLD', 'H'],
      ['G', 'H', 'B', 'C', 'S'],
    ];
    const meta = {
      A: { icon: '♦️', name: '红宝A', cls: 'gf-sym-A' },
      B: { icon: '🔷', name: '蓝宝B', cls: 'gf-sym-B' },
      C: { icon: '💚', name: '绿晶C', cls: 'gf-sym-C' },
      D: { icon: '🔮', name: '紫晶D', cls: 'gf-sym-D' },
      E: { icon: '🔶', name: '琥珀E', cls: 'gf-sym-E' },
      F: { icon: '💠', name: '青金F', cls: 'gf-sym-F' },
      G: { icon: '🌸', name: '粉钻G', cls: 'gf-sym-G' },
      H: { icon: '🤍', name: '白晶H', cls: 'gf-sym-H' },
      W: { icon: '🌈', name: '百搭W', cls: 'gf-sym-W' },
      S: { icon: '🌟', name: '夺宝S', cls: 'gf-sym-S' },
    };
    const cells = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const raw = board[r][c];
        const base = goldBases[raw] || raw;
        const isGold = Boolean(goldBases[raw]);
        const m = meta[base];
        const isEdge = c === 0 || c === 4;
        const isMid = c >= 1 && c <= 3;
        const focus = (phase === 1 && isEdge) || (phase >= 2 && isGold) || (phase === 3 && base === 'A');
        const dim = (phase === 1 && isMid) || (phase === 2 && !isGold) || (phase === 3 && base !== 'A');
        cells.push(`<div class="rg-cell ${m.cls}${isGold ? ' gf-gold-frame' : ''}${focus ? ' rg-ring-amber rg-anim-pop' : ''}${dim ? ' rg-cell-dim' : ''}" style="height:40px;position:relative;">
          ${isGold ? '<span class="gf-gold-tag">✨金</span>' : ''}
          <span>${m.icon}</span>
          <span style="font-size:8.5px;">${isGold ? `金${m.name}` : m.name}</span>
        </div>`);
      }
    }
    const colHeaders = ['列1 (无金)', '列2 ✨镀金列', '列3 ✨镀金列', '列4 ✨镀金列', '列5 (无金)'];
    return `
      <div>
        <div class="rg-board-box">
          <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-bottom:6px;">
            ${colHeaders.map((h, ci) => `<div class="rg-col-count ${ci >= 1 && ci <= 3 ? 'ok' : ''}">${h}</div>`).join('')}
          </div>
          <div class="gf-replay-preview-label">预备行 · 不计路数和夺宝</div>
          <div class="gf-replay-preview-row">
            ${['D', 'B', 'S', 'E', 'C'].map((sym) => `<div class="gf-replay-preview-tile ${meta[sym].cls}">${meta[sym].icon} ${sym}</div>`).join('')}
          </div>
          <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;">${cells.join('')}</div>
        </div>
        <div class="rg-formula-bar">
          ${phase === 3
            ? '<span class="rg-mono-sky">算路等价合并：列1 普通♦️A(1格) × 列2 ✨镀金♦️A_GOLD(1格) × 列3 普通♦️A(1格) = <b>红宝 A 3连·1路</b>！</span>'
            : '<span>规则铁律：仅 <code>gold_reels = [1, 2, 3]</code>（第 2/3/4 列）的普通宝石可镀金；第 1/5 列与 W/S 永不镀金。</span>'}
        </div>
      </div>`;
  }

  function renderGemfallWaysOrderStage(phase) {
    const items = [
      { rank: 1, icon: '♦️', name: '绯红宝石 A', streak: '3连 · 2路', odds: 5000, mult: 2, pay: '2.00', cls: 'gf-sym-A' },
      { rank: 2, icon: '🌸', name: '粉钻玫瑰 G', streak: '3连 · 1路', odds: 25000, mult: 2, pay: '5.00', cls: 'gf-sym-G' },
    ];
    return `
      <div class="rg-col-stack">
        <div class="rg-grid2">
          ${items.map((it, idx) => {
            const lit = phase === 0 || (phase === 1 && idx === 0) || (phase >= 2);
            return `<div class="rg-step-card ${lit ? 'active rg-anim-pop' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="pill ${it.cls}">${it.icon} ${it.name}</span>
                <code class="rg-inline-gold">顺位 #${it.rank} · odds=${it.odds}</code>
              </div>
              <div style="margin-top:6px;font-family:ui-monospace,monospace;font-size:11.5px;">
                ${it.streak} · 连消 ×${it.mult}<br/>
                floor(10000 × ${it.odds} × ${idx === 0 ? 2 : 1}路 × ${it.mult} ÷ 10000) ÷ 10000 = <b style="color:#fde047;">+${it.pay} SC</b>
              </div>
            </div>`;
          }).join('')}
        </div>
        <div class="rg-formula-bar">
          <div>① 排序规则：<code>odds=5000 (A) &lt; odds=25000 (G)</code> → <b>wins[0] 必为红宝 A，wins[1] 必为粉钻 G</b>（从小到大依次消除）。</div>
          <div style="color:#6ee7b7;margin-top:4px;">② 本轮小计：<code>cascades[i].win = 2.00 + 5.00 = +7.00 SC</code>（每项已在 floor 内乘过 ×2，绝不二次再乘！）。</div>
        </div>
      </div>`;
  }

  function renderGemfallWildPolicyStage(phase) {
    const grid = [
      ['♦️ A', '🌈 W', '♦️ A', '·', '·'],
      ['🔷 B', '·', '🔷 B', '·', '·'],
      ['🔷 B', '·', '·', '·', '·'],
      ['💚 C', '💚 C', '💚 C', '·', '·'],
    ];
    const cells = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const txt = grid[r][c];
        const isW = r === 0 && c === 1;
        const isA = r === 0 && (c === 0 || c === 2);
        const isB = (r === 1 && (c === 0 || c === 2)) || (r === 2 && c === 0);
        const isC = r === 3 && c <= 2;
        let cls = 'rg-cell';
        if (isW) cls += ' gf-sym-W rg-ring-white rg-anim-pop';
        else if (isB) cls += ` gf-sym-B ${phase >= 1 ? 'rg-ring-amber rg-anim-pop' : ''}`;
        else if (isA) cls += ` gf-sym-A ${phase >= 2 ? 'rg-cell-dim' : ''}`;
        else if (isC) cls += ` gf-sym-C ${phase === 3 ? 'rg-ring-green rg-anim-pop' : ''}`;
        const label = isW && phase >= 2 ? '🌈 W→B' : txt;
        cells.push(`<div class="${cls}" style="height:38px;"><span>${label}</span></div>`);
      }
    }
    return `
      <div>
        <div class="rg-board-box">
          <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;">${cells.join('')}</div>
        </div>
        <div class="rg-formula-bar">
          ${phase === 0 ? '<div>问题：(0,1) 只有 1 颗 🌈W，既能帮 ♦️红宝 A 凑 3 连，也能帮 🔷蓝宝 B 凑 3 连，归谁？</div>' : ''}
          ${phase === 1 ? '<div class="rg-mono-sky">比总赔付：帮 ♦️A = 1×1×1 路 × 5000 + C(10000) = <b>15000</b> vs 帮 🔷B = 2×1×1 路 × 8000 + C(10000) = <b>26000</b> → <b>26000 更高！</b></div>' : ''}
          ${phase === 2 ? '<div>排他裁决：<code>wild_assignments = [{cell:(0,1), as:"B"}]</code>（若总分打平则按 <code>A&lt;B&lt;...&lt;H</code> 取较小 ID）！</div>' : ''}
          ${phase === 3 ? '<div style="color:#6ee7b7;">独立并存：第 4 行 💚绿晶 C 完全没用到这颗 W，自然 3 连照常独立结算！</div>' : ''}
        </div>
      </div>`;
  }

  function renderGemfallTransformDropStage(phase) {
    const colSlots = phase === 0 ? [
      { tag: 'row 0', text: '♦️ 镀金红宝 A_GOLD ✨', cls: 'rg-tile gf-sym-A gf-gold-frame rg-ring-amber' },
      { tag: 'row 1', text: '🔮 紫晶 D（未中奖）', cls: 'rg-tile gf-sym-D' },
      { tag: 'row 2', text: '♦️ 普通红宝 A ✨', cls: 'rg-tile gf-sym-A rg-ring-amber' },
      { tag: 'row 3', text: '🤍 白晶 H（未中奖）', cls: 'rg-tile gf-sym-H' },
    ] : phase === 1 ? [
      { tag: 'transforms', text: '🌈 原地变百搭 W（不消除！）', cls: 'rg-tile gf-sym-W rm-transform' },
      { tag: 'row 1', text: '🔮 紫晶 D（保留）', cls: 'rg-tile gf-sym-D' },
      { tag: 'removed', text: '💥 普通 A 消除留洞', cls: 'rg-tile rg-tile-vanish rg-anim-vanish' },
      { tag: 'row 3', text: '🤍 白晶 H（不动）', cls: 'rg-tile gf-sym-H' },
    ] : phase === 2 ? [
      { tag: '顶部空洞', text: '等待顶补 1 格…', cls: 'rg-tile-hole' },
      { tag: 'moves ↓', text: '🌈 刚转出的百搭 W 下落 ↓', cls: 'rg-tile gf-sym-W rg-ring-sky rg-anim-drop' },
      { tag: 'moves ↓', text: '🔮 紫晶 D 下落 ↓', cls: 'rg-tile gf-sym-D rg-ring-sky rg-anim-drop' },
      { tag: 'row 3', text: '🤍 白晶 H（底部）', cls: 'rg-tile gf-sym-H' },
    ] : [
      { tag: 'placed ↓', text: '🔷 预备蓝宝 B 进入主盘', cls: 'rg-tile gf-sym-B rg-ring-green gf-guide-preview-drop' },
      { tag: '下轮百搭', text: '🌈 百搭 W（下轮可替代）', cls: 'rg-tile gf-sym-W rg-ring-amber' },
      { tag: 'row 2', text: '🔮 紫晶 D', cls: 'rg-tile gf-sym-D' },
      { tag: 'row 3', text: '🤍 白晶 H', cls: 'rg-tile gf-sym-H' },
    ];

    return `
      <div class="rg-two-col">
        <div class="rg-window-box" style="width:228px;">
          <div class="rg-window-head">
            <span>第 2 列（镀金列）单列放大</span>
            <span class="rg-mono">步骤 ${phase + 1}/4</span>
          </div>
          <div class="rg-window-rows gf-guide-preview-column">
            <div class="gf-replay-preview-row">
              ${phase === 3
                ? '<div class="gf-replay-preview-tile gf-sym-C gf-replay-preview-refill">💚 预备绿晶 C</div>'
                : '<div class="gf-replay-preview-tile gf-sym-B">🔷 预备蓝宝 B</div>'}
            </div>
            ${colSlots.map((s) => s.cls === 'rg-tile-hole'
              ? `<div class="rg-tile-hole">${esc(s.text)}</div>`
              : `<div class="${s.cls}"><span class="rg-tile-tag">${esc(s.tag)}</span><span>${esc(s.text)}</span></div>`).join('')}
          </div>
        </div>
        <div class="rg-step-list">
          <div class="rg-step-card${phase === 0 ? ' active' : ''}"><b>① 命中判定：</b>镀金 <code>A_GOLD</code> 与普通 <code>A</code> 同时命中红宝连线。</div>
          <div class="rg-step-card${phase === 1 ? ' active' : ''}"><b>② 转换 vs 消除：</b>普通 <code>A</code> 进 <code>removed</code> 消失；<code>A_GOLD</code> 进 <code>transforms</code> 原地变 <code>W</code>！</div>
          <div class="rg-step-card${phase === 2 ? ' active' : ''}"><b>③ 同步下落：</b>刚变出的 <code>🌈W</code> 与 <code>🔮D</code> 一起按 <code>moves</code> 下落填补 <code>row 2</code> 的空洞。</div>
          <div class="rg-step-card${phase === 3 ? ' active' : ''}"><b>④ 补 1 格。</b> 预备蓝宝 B 进入主盘第 1 行。绿晶 C 接替它，等下一次本列出现空位。</div>
        </div>
      </div>`;
  }

  function renderGemfallLadderRetriggerStage(phase) {
    const baseLadder = [1, 2, 3, 5];
    const freeLadder = [2, 4, 6, 10];
    return `
      <div class="rg-col-stack">
        <div class="rg-grid2">
          <div class="rg-step-card${phase === 0 ? ' active rg-anim-pop' : ''}">
            <div class="rg-gold-bold">① 夺宝触发档位（6+ 封顶 12 次）</div>
            <div style="margin-top:4px;font-family:ui-monospace,monospace;">3颗🌟→6次 · 4颗🌟→8次 · 5颗🌟→10次 · 6+颗🌟→12次</div>
          </div>
          <div class="rg-step-card purple${phase === 1 ? ' active rg-anim-pop' : ''}">
            <div class="rg-gold-bold">② 免费模式阶梯直接 ×2 翻倍</div>
            <div style="margin-top:4px;font-family:ui-monospace,monospace;">
              主游戏：[${baseLadder.map((x) => `×${x}`).join(' → ')}]<br/>
              <span style="color:#fde047;">免费局：[${freeLadder.map((x) => `×${x}`).join(' → ')}]</span>
            </div>
          </div>
          <div class="rg-step-card purple${phase === 2 ? ' active rg-anim-pop' : ''}">
            <div class="rg-gold-bold">③ 免费内无上限 Retrigger 追加</div>
            <div style="margin-top:4px;font-family:ui-monospace,monospace;">
              initial_spins(6) + extra_spins(+6) = total_spins(12)<br/>
              压哨最后 1 转命中：remaining = 1 − 1 + 6 = 6（无缝续命）
            </div>
          </div>
          <div class="rg-step-card${phase === 3 ? ' active rg-anim-pop' : ''}">
            <div class="rg-gold-bold">④ 账务铁律：主转扣 1 次，末转合并派彩</div>
            <div style="margin-top:4px;font-family:ui-monospace,monospace;">
              免费期间不扣费（sku="free"），remaining_spins=0 时一次性结算 base_win + free_win
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderStage(kind, phase) {
    switch (kind) {
      case 'gemfall_gold_layout': return renderGemfallGoldLayoutStage(phase);
      case 'gemfall_ways_order': return renderGemfallWaysOrderStage(phase);
      case 'gemfall_wild_policy': return renderGemfallWildPolicyStage(phase);
      case 'gemfall_transform_drop': return renderGemfallTransformDropStage(phase);
      case 'gemfall_ladder_retrigger': return renderGemfallLadderRetriggerStage(phase);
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

          <div class="rg-scene-tabs" style="grid-template-columns:repeat(${game.scenes.length}, minmax(0, 1fr));">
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
