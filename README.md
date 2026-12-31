# DPlay Mock 客户端（网页可视化调试端 + 大厅联调承接页 + 命令行脚本）

> **零外部依赖**：仅需 Mac 自带的 `python3`，无需安装 Node.js、npm、Go 或数据库，**程序员和非程序员（产品 / 策划 / 测试 / 运营）都能直接打开看懂！**

---

## 一、非程序员 30 秒上手（不用敲命令）

1. 在访达打开目录 `/Users/luhailong/work/dplay-mock-client/`，**双击 `start.command`**（或在终端执行 `python3 server.py`）。
2. 浏览器会自动打开 `http://127.0.0.1:8765`。
3. 顶部可一键切换 **3 种视角**：
   - **🧭 小白/策划视角**：隐藏所有代码和 JSON，只看彩色中文盘面、消除动画、免费局进度条、小学算术级「大白话算账」和赔付表。
   - **🌟 双视角对照**：左边玩游戏+大白话算账，右边实时同步原始接口报文。
   - **💻 程序员视角**：重点展示原始 Request/Response JSON、`X-Trace-Id`、耗时、一键复制 `curl`、自动契约断言、异常/幂等一键演练工具箱。
4. **没启动后端也能直接玩**：默认就是 **「🧪 内置离线模拟模式」**（直接读取 `dplay` 仓库里的真实 `config.json` 赔率表和轴带），点击「离线演示剧本」还能一键触发 **必中多轮连消 / 必触发免费局 / 2,500× 封顶停盘** 给团队演示规则！

---

### 看懂历史列表里的 FREE

在邮轮或宝石狂潮选择「必触发免费局」，打完全部免费转后查看「注单历史与明细回放」。整局只显示一行，单号旁的红色 **FREE** 表示本单含免费转。只有主转扣本金，免费转全部零奖也显示标签。点「详细回放」可以逐转核对。

离线模式和真实联调都读取 `GET /api/game/history` 的 `data.items[].has_free_spins`。只有布尔值 `true` 显示标签。`false` 或旧版接口缺字段时隐藏。抓包面板可检查字段类型，详情仍按 `details[].settlement_type = "free"` 区分单次免费转。

## 二、大厅联调承接页怎么用

当从 `dplay-lobby-webapp`（或任意商户 `launchUrl`）跳转到本页时，直接支持标准 URL 参数：

```text
http://127.0.0.1:8765/game/casual-cascade-cruise?access_token=<令牌>&api_base=http://127.0.0.1:8090&lang=zh&return_url=http://127.0.0.1:8310/
```

- 页面会自动识别「**已承接大厅跳转**」，自动提取 URL 里的 `access_token`、`game_code`、`lang`、`return_url`，并行调用 `/api/member/account` + `/api/game/<game_code>/enter`；
- 点击「**退出游戏（调 `/leave`）**」会真实调用 `POST /api/game/<game_code>/leave`（验证不退账号、不丢进行中免费局），并提供一键返回大厅按钮；
- 也可以直接点页面右上角「**模拟大厅跳转 ↗**」一键演练整条跳转链路；
- 如需对接 `dplay-single-edge/configs/dev.json` 里默认的 `game_base_url: http://127.0.0.1:7456`，只需启动时指定端口：
  ```bash
  python3 server.py --port 7456
  ```

---

## 三、程序员联调真实后端（自带防 CORS 与自签证书代理）

### 宝石狂潮（Gemfall Rush）

顶部 5 颗预备宝石只露出约 1/3，下面 4 行 × 5 列才计奖，最多 1,024 路。预备行里的夺宝不计数。每次下注和每次免费转都从本次 `spin.initial.preview_board` 开始。重连显示上一转的停盘画面。

离线选「同轮WILD统一替代择高」剧本，暂停在第一轮补位前。第 1 列消掉了 3 颗，顶部的 G 应落到主盘第 3 行，即 `placed` 中 `col=0, row=2` 的格子。F、E 随后补到第 2 行和第 1 行。核对 `preview_after`，第 4、5 列没有补位，顶部保持原样。历史详情可直接比较每轮 `board.preview_board` 与 `after.preview_board`，旧版无预备行的注单只显示主盘。

- 离线演练可打开 [宝石狂潮离线版](http://127.0.0.1:8765/gemfall?mode=offline)。抓包会显示 `offline://mock-engine`，可选 1～4 颗中奖金边的固定剧本（`gold_to_wild_1` 至 `gold_to_wild_4`）。每格只转一个 W，未中奖金边保留。`free_spin` 和 `retrigger` 由终盘三个独立 S 触发。
- 后端在本机 8090 端口运行时，打开 [宝石狂潮联调版](http://127.0.0.1:8765/gemfall?mode=real&api_base=http://127.0.0.1:8090)。联调测试服时，切换顶部预设或在业务 API 输入框填入测试服地址，再按该服要求认证。私有域名仅保存在本机 `env.local.json`。
- 请先核对抓包中的目标地址和 `/api/game/casual-cascade-gemfall/enter` 返回值。确认使用测试账号后再点「旋转」或「一键冒烟」，真实模式会产生实际注单。结算后按 `game_id=15` 查询历史，再用返回的 `order_id` 打开详情逐拍核对。

### 通用设置

1. 在页面顶部将「运行模式」切为 **「🌐 连接真实 DPlay 后端」**，填好后端地址（如 `http://127.0.0.1:8090` 或内网测试服 `https://...`）。
2. 所有请求自动经由本地 `/proxy` 透明转发，**彻底绕过浏览器 CORS 跨域拦截**；如果测试服是自签名 HTTPS 证书，勾选「允许测试服自签名 HTTPS 证书」即可。
3. 支持三种认证方式：
   - **演示会员免登**（`X-Dplay-Member-Id: 1~5`，适配 `-dev` 模式，支持一键 `+1000 充值`）；
   - **大厅令牌**（`?access_token=...`）；
   - **账号密码登录**（直接调 `POST /api/member/login` 获取令牌）。
4. 右侧内置 **6 个一键边界测试按钮**：
   - 同单重试测幂等（期望 `200` 原样重放不重扣）；
   - 同单换档测冲突（期望 `409 order_conflict`）；
   - 非法 SKU（期望 `400 invalid_bet`）；
   - 多余未知字段 `game_code`（期望 `400 invalid_request`）；
   - 模拟断线重连（重拉 `/enter` 恢复免费局现场）；
   - 一键全链路 10 项冒烟验收。

---

## 四、命令行脚本 `cli.py` 用法

默认输出**大白话中文报表**（非程序员也看得懂）；加 `--json` 输出**结构化 JSON**（方便程序员接脚本/CI）。

```bash
cd /Users/luhailong/work/dplay-mock-client

# 1. 离线大白话演示（远航连消 / 邮轮免费局）
python3 cli.py demo --offline --game casual-cascade-voyage --scenario big_cascade
python3 cli.py demo --offline --game casual-cascade-cruise --scenario free_spin
python3 cli.py smoke --offline --game casual-cascade-gemfall --json

# 2. 7 大接口全链路冒烟检查（连本地真实后端 -dev 模式）
python3 cli.py smoke --base-url http://127.0.0.1:8090 --member-id 1 --game casual-cascade-voyage

# 3. 连测试服（带 access_token 且允许自签 HTTPS 证书）
python3 cli.py smoke --base-url https://测试服地址 --token <你的token> --insecure --game casual-cascade-cruise

# 4. 幂等重试(200) + 同单换档冲突(409) + 非法档位(400) 专项验收
python3 cli.py idempotency --offline --game casual-cascade-voyage

# 5. 批量跑局统计（中奖率、连消、免费局、实测 RTP、P50/P95 延迟）
python3 cli.py stress --offline --game casual-cascade-cruise --spins 50
python3 cli.py stress --offline --game casual-cascade-cruise --spins 50 --json

# 6. 运行项目自带单元测试
python3 -m unittest discover -s tests -v
```
