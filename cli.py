#!/usr/bin/env python3
"""
DPlay Mock 客户端命令行工具（纯 Python 3 标准库，零外部依赖）

支持两种目标：
  - --offline           直接跑内置离线仿真引擎（无需启动后端/数据库，非程序员也能直接运行看懂！）
  - --base-url URL      连任意真实 DPlay 后端（如 http://127.0.0.1:8090 或内网测试服）

支持两种输出：
  - 默认（--plain）     大白话中文报表 + 表格，产品/策划/测试/非程序员一眼看懂
  - --json              结构化 JSON，方便程序员脚本解析与 CI 集成

常用示例：
  python3 cli.py demo --offline --game casual-cascade-voyage
  python3 cli.py demo --offline --game casual-cascade-cruise --scenario free_spin
  python3 cli.py smoke --base-url http://127.0.0.1:8090 --member-id 1
  python3 cli.py idempotency --offline --game casual-cascade-voyage
  python3 cli.py stress --offline --game casual-cascade-cruise --spins 30
"""

from __future__ import annotations

import argparse
import json
import secrets
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

from mock_engine import CRUISE_CODE, GEMFALL_CODE, GEMFALL_ID, VOYAGE_CODE, MockEngine, format_minor, parse_minor

GAME_IDS: Dict[str, int] = {
    VOYAGE_CODE: 10,
    CRUISE_CODE: 11,
    GEMFALL_CODE: GEMFALL_ID,
}

SYMBOL_LABELS: Dict[str, str] = {
    "H1": "🛥️ 游艇(H1)",
    "H2": "🥂 香槟(H2)",
    "H3": "💎 钻戒(H3)",
    "H4": "🧭 舵轮(H4)",
    "H5": "🎩 船长帽(H5)",
    "A": "💎 红宝石(A)",
    "B": "💠 蓝宝石(B)",
    "C": "💚 祖母绿(C)",
    "D": "💜 紫水晶(D)",
    "E": "🧡 黄水晶(E)",
    "F": "🩵 海蓝宝(F)",
    "G": "🩷 粉碧玺(G)",
    "H": "🤍 白月光(H)",
    "A_GOLD": "✨镀金红宝(A_GOLD)",
    "B_GOLD": "✨镀金蓝宝(B_GOLD)",
    "C_GOLD": "✨镀金祖母绿(C_GOLD)",
    "D_GOLD": "✨镀金紫晶(D_GOLD)",
    "E_GOLD": "✨镀金黄晶(E_GOLD)",
    "F_GOLD": "✨镀金海蓝(F_GOLD)",
    "G_GOLD": "✨镀金碧玺(G_GOLD)",
    "H_GOLD": "✨镀金月光(H_GOLD)",
    "K": "👑 K",
    "Q": "👸 Q",
    "J": "🃏 J",
    "T": "🔟 10(T)",
    "N": "9️⃣ 9(N)",
    "W": "🌈 百搭(W)",
    "S": "🌟 夺宝(S)",
    "demo_A": "🅰️ A",
    "demo_K": "👑 K",
    "demo_Q": "👸 Q",
    "demo_J": "🃏 J",
    "demo_P": "🔮 蓝色宝珠",
    "demo_Y": "🪙 金元宝",
    "demo_B": "🔔 金铃",
    "demo_D": "🏺 金色玉饰",
    "demo_Scatter": "🌟 Scatter",
}


def sym_cn(sym: str) -> str:
    return SYMBOL_LABELS.get(sym, sym)


class DPlayClient:
    """统一封装：可连真实 HTTP 后端，也可直接调用内置 MockEngine。"""

    def __init__(
        self,
        offline: bool = False,
        base_url: str = "http://127.0.0.1:8090",
        access_token: str = "",
        member_id: Optional[int] = None,
        insecure: bool = False,
        seed: Optional[int] = None,
    ) -> None:
        self.offline = offline
        self.base_url = base_url.rstrip("/")
        self.access_token = access_token.strip()
        self.member_id = member_id
        self.insecure = insecure
        self.engine = MockEngine(seed=seed) if offline else None

    def request(
        self,
        method: str,
        path: str,
        query: Optional[Dict[str, Any]] = None,
        body: Optional[Dict[str, Any]] = None,
        extra_headers: Optional[Dict[str, str]] = None,
        include_content_type: bool = True,
    ) -> Dict[str, Any]:
        q: Dict[str, str] = {}
        if query:
            for k, v in query.items():
                if v is not None and v != "":
                    q[k] = str(v)
        if self.access_token and path.startswith("/api/") and path != "/api/lobby/games":
            q.setdefault("access_token", self.access_token)

        headers: Dict[str, str] = {"X-Trace-Id": f"cli-{secrets.token_hex(8)}"}
        if self.member_id is not None and not self.access_token:
            headers["X-Dplay-Member-Id"] = str(self.member_id)
        if body is not None and include_content_type:
            headers["Content-Type"] = "application/json"
        if extra_headers:
            headers.update(extra_headers)

        start = time.monotonic()
        if self.offline:
            assert self.engine is not None
            q_multi = {k: [v] for k, v in q.items()}
            status, resp_json = self._dispatch_offline(method, path, q_multi, headers, body)
            dur_ms = int((time.monotonic() - start) * 1000)
            return {
                "status": status,
                "duration_ms": dur_ms,
                "trace_id": headers["X-Trace-Id"],
                "body": resp_json,
                "url": f"offline://{path}" + (f"?{urllib.parse.urlencode(q)}" if q else ""),
            }

        url = self.base_url + path
        if q:
            url += "?" + urllib.parse.urlencode(q)
        raw = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
        req = urllib.request.Request(url, data=raw, headers=headers, method=method)
        ctx = ssl._create_unverified_context() if (self.insecure and url.startswith("https://")) else None
        try:
            with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
                text = resp.read().decode("utf-8", errors="replace")
                status = resp.getcode() or 200
                trace_id = resp.headers.get("X-Trace-Id", "")
        except urllib.error.HTTPError as e:
            text = e.read().decode("utf-8", errors="replace")
            status = e.code
            trace_id = e.headers.get("X-Trace-Id", "") if e.headers else ""
        except Exception as e:
            return {
                "status": 0,
                "duration_ms": int((time.monotonic() - start) * 1000),
                "trace_id": "",
                "body": {"code": "network_error", "msg": str(e)},
                "url": url,
            }
        dur_ms = int((time.monotonic() - start) * 1000)
        try:
            parsed = json.loads(text) if text else {}
        except Exception:
            parsed = {"raw": text}
        return {"status": status, "duration_ms": dur_ms, "trace_id": trace_id, "body": parsed, "url": url}

    def _dispatch_offline(
        self,
        method: str,
        path: str,
        query: Dict[str, List[str]],
        headers: Dict[str, str],
        body: Optional[Dict[str, Any]],
    ) -> Tuple[int, Dict[str, Any]]:
        assert self.engine is not None
        if path == "/api/lobby/games":
            return self.engine.handle_lobby_games()
        if path == "/api/member/login":
            return self.engine.handle_login(body or {})
        if path == "/core/account/add":
            return self.engine.handle_account_add(body or {})
        if path == "/mock/scenario":
            return self.engine.handle_set_scenario(body or {})
        member, err = self.engine.authenticate(headers, query)
        if err:
            return err
        assert member is not None
        if path == "/api/member/account":
            return self.engine.handle_member_account(member)
        if path == "/api/game/history":
            return self.engine.handle_history(member, query)
        if path == "/api/bet/detail":
            return self.engine.handle_bet_detail(member, query)
        if path.startswith("/api/game/"):
            parts = [p for p in path[len("/api/game/"):].split("/") if p]
            if len(parts) == 2:
                gc, act = parts
                if act == "enter":
                    return self.engine.handle_enter(gc, member)
                if act == "spin":
                    return self.engine.handle_spin(gc, member, body)
                if act == "leave":
                    return self.engine.handle_leave(gc, member)
        return self.engine.fail(404, "not_found", "未知接口路径")

    def login(self, merchant: str, member: str, password: str) -> Dict[str, Any]:
        res = self.request("POST", "/api/member/login", body={"merchant": merchant, "member": member, "password": password})
        if res["status"] == 200 and res["body"].get("code") == "ok":
            tok = res["body"].get("data", {}).get("access_token", "")
            if tok:
                self.access_token = tok
        return res


def validate_spin_contract(game_code: str, spin_data: Dict[str, Any]) -> List[str]:
    """自动核对单转响应是否满足契约不变量，返回错误列表（空表示全部通过）。"""
    errs: List[str] = []
    if spin_data.get("game_code") != game_code:
        errs.append(f"game_code 不匹配: 期望 {game_code}, 实际 {spin_data.get('game_code')}")
    cascades = spin_data.get("spin", {}).get("cascades", [])

    def read_minor(value: Any, field: str) -> int:
        try:
            minor = parse_minor(value)
            if format_minor(minor) == value:
                return minor
        except (TypeError, ValueError):
            pass
        errs.append(f"{field} 金额应为 2～4 位小数的规范字符串，收到 {value!r}")
        return 0

    read_minor(spin_data.get("balance"), "balance")
    sum_minor = 0
    for c in cascades:
        c_minor = read_minor(c.get("win"), "cascades[].win")
        sum_minor += c_minor
        w_sum = sum(read_minor(w.get("pay"), "wins[].pay") for w in c.get("wins", []))
        if not spin_data.get("capped"):
            mult = int(c.get("multiplier", 1))
            if game_code == GEMFALL_CODE:
                # 宝石狂潮锁定公式：wins[j].pay 已在 128-bit 域乘完当轮倍率后独立向下取整，故 Σ wins[].pay == cascade.win
                if w_sum != c_minor:
                    errs.append(f"第 {c.get('index', 0)+1} 轮各中奖项之和({format_minor(w_sum)})与本轮 win({format_minor(c_minor)})不一致")
                odds_seq = [int(w.get("odds", 0)) for w in c.get("wins", [])]
                if odds_seq != sorted(odds_seq):
                    errs.append(f"第 {c.get('index', 0)+1} 轮 wins 未按基础赔率从小到大排列: {odds_seq}")
            else:
                if w_sum * mult != c_minor:
                    errs.append(f"第 {c.get('index', 0)+1} 轮各中奖项之和与本轮 win 不一致")
    win_minor = read_minor(spin_data.get("win"), "win")
    if sum_minor != win_minor:
        errs.append(f"各轮消除奖金合计({format_minor(sum_minor)}) != 单转总奖金({format_minor(win_minor)})")
    fs = spin_data.get("free_spin")
    if isinstance(fs, dict):
        if int(fs["completed_spins"]) + int(fs["remaining_spins"]) != int(fs["total_spins"]):
            errs.append("free_spin 次数不守恒: completed + remaining != total")
        if "initial_spins" in fs and "extra_spins" in fs:
            if int(fs["initial_spins"]) + int(fs["extra_spins"]) != int(fs["total_spins"]):
                errs.append("free_spin 累计次数不守恒: initial_spins + extra_spins != total_spins")
        if (read_minor(fs.get("base_win"), "base_win") + read_minor(fs.get("free_win"), "free_win")
                != read_minor(fs.get("total_win"), "total_win")):
            errs.append("free_spin 奖金不守恒: base_win + free_win != total_win")
    return errs


def explain_spin_plain(spin_data: Dict[str, Any], bet_total: str) -> str:
    """把一局开奖结果翻译成非程序员一眼能看懂的大白话。"""
    lines: List[str] = []
    mode_cn = "免费转" if spin_data.get("mode") == "free" else "普通下注"
    win_str = spin_data.get("win", "0.00")
    cur = spin_data.get("currency", "SC")
    cascades = spin_data.get("spin", {}).get("cascades", [])
    bet_show = "0.00（免费）" if spin_data.get("mode") == "free" else bet_total
    lines.append(f"  单号：{spin_data.get('order_id')} | 类型：{mode_cn} | 投入：{bet_show} {cur} | 本转赢：{win_str} {cur} | 余额：{spin_data.get('balance')} {cur}")
    if not cascades:
        lines.append("  结果：本转未连成 3 列以上，无消除（0.00）。")
    else:
        for c in cascades:
            step_no = int(c.get("index", 0)) + 1
            mult = int(c.get("multiplier", 1))
            parts = []
            for w in c.get("wins", []):
                cc = "×".join(str(x) for x in w.get("col_counts", []))
                parts.append(f"「{sym_cn(w['symbol'])}」连{w['count']}列（各列 {cc} = {w['ways']}路）赢 {w['pay']}")
            lines.append(f"  第 {step_no} 轮消除（×{mult}倍）：{'；'.join(parts)} → 本轮小计 {c.get('win')} {cur}")
            if c.get("wild_assignments"):
                wa_txt = "，".join(
                    f"({a['cell']['row']+1}行{a['cell']['col']+1}列)W→{sym_cn(a['as'])}"
                    for a in c["wild_assignments"]
                )
                lines.append(f"    ↳ 百搭分配：{wa_txt}")
            if c.get("transforms"):
                tr_txt = "，".join(
                    f"({t['cell']['row']+1}行{t['cell']['col']+1}列){t['from']}→原地翻转为{t['to']}"
                    for t in c["transforms"]
                )
                lines.append(f"    ↳ 镀金转换：{tr_txt}（不消除，随重力下落）")
    if spin_data.get("capped"):
        lines.append("  ⚠️ 触发 2,500× 单转封顶停盘！本轮保留盘面不再消除。")
    if spin_data.get("free_spins_awarded"):
        lines.append(f"  🎉 终盘出现 {spin_data.get('scatters')} 个夺宝(Scatter)，赠送 {spin_data.get('free_spins_awarded')} 次免费旋转！")
    fs = spin_data.get("free_spin")
    if isinstance(fs, dict):
        if fs.get("active"):
            lines.append(f"  免费局进度：已完成 {fs['completed_spins']}/{fs['total_spins']} 次，剩余 {fs['remaining_spins']} 次，累计待派发 {fs['total_win']} {cur}")
        else:
            lines.append(f"  🏁 免费局全部结束！一次性合并派奖 {fs['total_win']} {cur}（主转 {fs['base_win']} + 免费转 {fs['free_win']}）。")
    return "\n".join(lines)


def pick_default_sku(enter_data: Dict[str, Any]) -> Dict[str, Any]:
    skus = enter_data.get("sku", [])
    for s in skus:
        if s.get("default") and s.get("enabled"):
            return s
    for s in skus:
        if s.get("enabled"):
            return s
    raise RuntimeError("没有可用的 SKU 档位")


def pick_priced_sku(enter_data: Dict[str, Any], code: str) -> Optional[Dict[str, Any]]:
    """指定档位时按实际返回的 total 算成本，不能借用默认档位价格。"""
    if not code:
        return pick_default_sku(enter_data)
    return next((s for s in enter_data["sku"] if s["sku"] == code), None)


def cmd_demo(client: DPlayClient, args: argparse.Namespace) -> int:
    game_code = args.game
    report: Dict[str, Any] = {"mode": "offline" if client.offline else "online", "game_code": game_code, "steps": []}

    if client.offline and args.scenario:
        client.request("POST", "/mock/scenario", body={"scenario": args.scenario})

    games_res = client.request("GET", "/api/lobby/games")
    acct_res = client.request("GET", "/api/member/account")
    enter_res = client.request("GET", f"/api/game/{game_code}/enter")
    if enter_res["status"] != 200 or enter_res["body"].get("code") != "ok":
        if args.json:
            print(json.dumps({"error": "enter failed", "response": enter_res}, ensure_ascii=False, indent=2))
        else:
            print(f"❌ 进游戏失败：HTTP {enter_res['status']} -> {enter_res['body']}")
        return 1

    enter_data = enter_res["body"]["data"]
    sku_obj = pick_priced_sku(enter_data, (enter_data.get("free_spin") or {}).get("sku") or args.sku)
    if sku_obj is None:
        print('{"error": "invalid sku"}' if args.json else "找不到所选档位，请按 /enter 的 sku 列表选择")
        return 1
    sku_code = sku_obj["sku"]

    # 如果断线重连发现有进行中的免费局，先打完或从主转开始
    spins_output: List[Dict[str, Any]] = []
    last_order_id = ""
    if enter_data.get("free_spin", {}).get("active"):
        req_sku = "free"
    else:
        req_sku = sku_code

    first_oid = f"demo-{secrets.token_hex(4)}"
    spin_res = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": first_oid, "sku": req_sku})
    if spin_res["status"] != 200 or spin_res["body"].get("code") != "ok":
        if args.json:
            print(json.dumps({"error": "spin failed", "response": spin_res}, ensure_ascii=False, indent=2))
        else:
            print(f"❌ 下注旋转失败：HTTP {spin_res['status']} -> {spin_res['body']}")
        return 1

    sdata = spin_res["body"]["data"]
    last_order_id = sdata["order_id"]
    spins_output.append({"request_order_id": first_oid, "data": sdata, "contract_errors": validate_spin_contract(game_code, sdata)})

    # 若触发 cruise 免费局，自动逐转打完演示完整闭环
    while isinstance(sdata.get("free_spin"), dict) and sdata["free_spin"].get("active"):
        f_oid = f"demo-fs-{secrets.token_hex(4)}"
        f_res = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": f_oid, "sku": "free"})
        if f_res["status"] != 200:
            break
        sdata = f_res["body"]["data"]
        last_order_id = sdata["order_id"]
        spins_output.append({"request_order_id": f_oid, "data": sdata, "contract_errors": validate_spin_contract(game_code, sdata)})

    game_id = GAME_IDS.get(game_code, 10)
    hist_res = client.request("GET", "/api/game/history", query={"game_id": game_id, "limit": 5, "include_summary": 1})
    detail_res = client.request("GET", "/api/bet/detail", query={"order_id": last_order_id})
    leave_res = client.request("POST", f"/api/game/{game_code}/leave")

    report["lobby_games"] = games_res["body"].get("data", {}).get("items", [])
    report["account"] = acct_res["body"].get("data", {})
    report["enter_summary"] = {
        "game_code": enter_data["game_code"],
        "config_version": enter_data["config_version"],
        "rules_version": enter_data["rules_version"],
        "sku_count": len(enter_data.get("sku", [])),
        "selected_sku": sku_code,
    }
    report["spins"] = spins_output
    history_items = hist_res["body"].get("data", {}).get("items", [])
    report["history_count"] = len(history_items)
    report["has_free_spins"] = next(
        (item.get("has_free_spins") for item in history_items if item["order_id"] == last_order_id), None
    )
    report["detail_turns"] = len(detail_res["body"].get("data", {}).get("details", []))
    report["leave_ok"] = leave_res["status"] == 200 and leave_res["body"].get("code") == "ok"

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0

    acct = report["account"]
    print("=" * 68)
    print(f"🎮 DPlay Mock 客户端全流程演示（{'内置离线仿真' if client.offline else client.base_url}）")
    print("=" * 68)
    print(f"1. 游戏大厅：共发现 {len(report['lobby_games'])} 款上线游戏 -> {', '.join(g['game_code'] for g in report['lobby_games'])}")
    print(f"2. 玩家账户：{acct.get('member')}（商户 {acct.get('merchant')}）| 初始余额：{acct.get('balance')} {acct.get('currency')}")
    print(f"3. 进入游戏：{enter_data['game_code']}（配置 {enter_data['config_version']}，共 {len(enter_data.get('sku', []))} 档筹码，当前选 {sku_code} = {sku_obj['total']}）")
    print(f"4. 开始旋转（共执行 {len(spins_output)} 转）：")
    for idx, item in enumerate(spins_output, 1):
        print(f"  --- 第 {idx} 转 ---")
        print(explain_spin_plain(item["data"], sku_obj["total"]))
        if item["contract_errors"]:
            print(f"  ⚠️ 契约检查告警：{item['contract_errors']}")
    free_label = " · 本单含免费转（FREE），只扣主转本金" if report["has_free_spins"] is True else ""
    print(f"5. 历史记录：已查到 {report['history_count']} 条已结算注单{free_label}")
    print(f"6. 整局明细：单号 {last_order_id} 共 {report['detail_turns']} 条单转快照（含消除前/补位后盘面）")
    print(f"7. 退出游戏：{'✅ 正常退出（不退账号、不丢状态）' if report['leave_ok'] else '❌ 失败'}")
    print("=" * 68)
    return 0


def cmd_smoke(client: DPlayClient, args: argparse.Namespace) -> int:
    game_code = args.game
    checks: List[Dict[str, Any]] = []

    def record(name: str, ok: bool, detail: str, trace_id: str = "", ms: int = 0) -> None:
        checks.append({"check": name, "pass": ok, "detail": detail, "trace_id": trace_id, "duration_ms": ms})

    r1 = client.request("GET", "/api/lobby/games")
    items = r1["body"].get("data", {}).get("items", []) if r1["status"] == 200 else []
    record("1. GET /api/lobby/games", r1["status"] == 200 and len(items) > 0, f"HTTP {r1['status']}, 游戏数={len(items)}", r1["trace_id"], r1["duration_ms"])

    r2 = client.request("GET", "/api/member/account")
    acct = r2["body"].get("data", {}) if r2["status"] == 200 else {}
    record("2. GET /api/member/account", r2["status"] == 200 and "balance" in acct, f"HTTP {r2['status']}, 余额={acct.get('balance')} {acct.get('currency','')}", r2["trace_id"], r2["duration_ms"])

    r3 = client.request("GET", f"/api/game/{game_code}/enter")
    edata = r3["body"].get("data", {}) if r3["status"] == 200 else {}
    record("3. GET /api/game/<game_code>/enter", r3["status"] == 200 and len(edata.get("sku", [])) > 0, f"HTTP {r3['status']}, sku数={len(edata.get('sku', []))}", r3["trace_id"], r3["duration_ms"])

    if not edata.get("sku"):
        return _print_smoke(checks, args.json)

    sku_obj = pick_default_sku(edata)
    sku_code = args.sku or sku_obj["sku"]

    # 未知字段防呆测试（传 game_code 必须被拒 400）
    r_bad = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": f"bad-{secrets.token_hex(4)}", "sku": sku_code, "game_code": game_code})
    record("4. 未知字段校验 (body 含 game_code 应回 400)", r_bad["status"] == 400 and r_bad["body"].get("code") == "invalid_request", f"HTTP {r_bad['status']} code={r_bad['body'].get('code')}", r_bad["trace_id"], r_bad["duration_ms"])

    # 正常 Spin + 契约检查
    spin_oid = f"smoke-{secrets.token_hex(4)}"
    req_sku = "free" if edata.get("free_spin", {}).get("active") else sku_code
    r4 = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": spin_oid, "sku": req_sku})
    sdata = r4["body"].get("data", {}) if r4["status"] == 200 else {}
    c_errs = validate_spin_contract(game_code, sdata) if sdata else ["spin 未返回 data"]
    record("5. POST /api/game/<game_code>/spin + 契约断言", r4["status"] == 200 and not c_errs, f"HTTP {r4['status']}, win={sdata.get('win')}, 契约告警={len(c_errs)}", r4["trace_id"], r4["duration_ms"])

    # 同单重试幂等
    r5 = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": spin_oid, "sku": req_sku})
    same_reply = r5["status"] == 200 and r5["body"].get("data") == sdata
    record("6. 同单同参幂等重放 (应原样返回 200)", same_reply, f"HTTP {r5['status']}, 返回完全一致={same_reply}", r5["trace_id"], r5["duration_ms"])

    # 若在途免费局则先补完，以便查历史与详情
    parent_order_id = sdata.get("order_id", "")
    cur_data = sdata
    while isinstance(cur_data.get("free_spin"), dict) and cur_data["free_spin"].get("active"):
        fr = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": f"smk-fs-{secrets.token_hex(4)}", "sku": "free"})
        if fr["status"] != 200:
            break
        cur_data = fr["body"].get("data", {})
        parent_order_id = cur_data.get("order_id", parent_order_id)

    game_id = GAME_IDS.get(game_code, 10)
    r6 = client.request("GET", "/api/game/history", query={"game_id": game_id, "limit": 10, "include_summary": 1})
    hitems = r6["body"].get("data", {}).get("items", []) if r6["status"] == 200 else []
    record("7. GET /api/game/history (含汇总)", r6["status"] == 200 and any(x.get("order_id") == parent_order_id for x in hitems), f"HTTP {r6['status']}, 返回条数={len(hitems)}", r6["trace_id"], r6["duration_ms"])

    r7 = client.request("GET", "/api/bet/detail", query={"order_id": parent_order_id})
    details = r7["body"].get("data", {}).get("details", []) if r7["status"] == 200 else []
    record("8. GET /api/bet/detail (整局快照)", r7["status"] == 200 and len(details) >= 1, f"HTTP {r7['status']}, 快照转数={len(details)}", r7["trace_id"], r7["duration_ms"])

    r8 = client.request("POST", f"/api/game/{game_code}/leave")
    record("9. POST /api/game/<game_code>/leave", r8["status"] == 200 and r8["body"].get("code") == "ok", f"HTTP {r8['status']}, code={r8['body'].get('code')}", r8["trace_id"], r8["duration_ms"])

    r9 = client.request("GET", "/api/member/account")
    record("10. 退出后账号仍有效 (不退登录)", r9["status"] == 200 and r9["body"].get("code") == "ok", f"HTTP {r9['status']}, 余额={r9['body'].get('data',{}).get('balance')}", r9["trace_id"], r9["duration_ms"])

    return _print_smoke(checks, args.json)


def _print_smoke(checks: List[Dict[str, Any]], as_json: bool) -> int:
    all_ok = all(c["pass"] for c in checks)
    if as_json:
        print(json.dumps({"all_pass": all_ok, "checks": checks}, ensure_ascii=False, indent=2))
        return 0 if all_ok else 1
    print("=" * 72)
    print("🧪 DPlay 7 大接口全链路冒烟检查报告")
    print("=" * 72)
    for c in checks:
        icon = "✅ PASS" if c["pass"] else "❌ FAIL"
        print(f"{icon} | {c['check']}")
        dur = c.get("duration_ms", 0)
        tid = c.get("trace_id") or "-"
        print(f"       说明：{c['detail']}（耗时 {dur}ms，TraceId={tid}）")
    passed = sum(1 for c in checks if c["pass"])
    print("-" * 72)
    print(f"汇总：{passed}/{len(checks)} 项通过 -> {'全部通过 🎉' if all_ok else '存在失败项，请排查！'}")
    print("=" * 72)
    return 0 if all_ok else 1


def cmd_idempotency(client: DPlayClient, args: argparse.Namespace) -> int:
    game_code = args.game
    er = client.request("GET", f"/api/game/{game_code}/enter")
    if er["status"] != 200:
        print(f"❌ 进游戏失败: {er}")
        return 1
    skus = [s["sku"] for s in er["body"]["data"]["sku"] if s.get("enabled")]
    sku1, sku2 = skus[0], skus[1] if len(skus) > 1 else skus[0]
    oid = f"idem-{secrets.token_hex(5)}"

    r1 = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": oid, "sku": sku1})
    r2 = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": oid, "sku": sku1})
    r3 = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": oid, "sku": sku2})
    r4 = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": f"inv-{secrets.token_hex(4)}", "sku": "nonExistentSku999"})

    checks = [
        {"check": "首次下单 (200 ok)", "pass": r1["status"] == 200, "detail": f"HTTP {r1['status']} order_id={r1['body'].get('data',{}).get('order_id')}", "trace_id": r1["trace_id"], "duration_ms": r1["duration_ms"]},
        {"check": "同 order_id + 同 sku 重试 (200 原样返回不重扣)", "pass": r2["status"] == 200 and r2["body"].get("data") == r1["body"].get("data"), "detail": f"HTTP {r2['status']} 完全一致={r2['body'].get('data') == r1['body'].get('data')}", "trace_id": r2["trace_id"], "duration_ms": r2["duration_ms"]},
        {"check": "同 order_id + 不同 sku 重试 (409 order_conflict)", "pass": r3["status"] == 409 and r3["body"].get("code") == "order_conflict", "detail": f"HTTP {r3['status']} code={r3['body'].get('code')}", "trace_id": r3["trace_id"], "duration_ms": r3["duration_ms"]},
        {"check": "无效/下架 sku 下单 (400 invalid_bet)", "pass": r4["status"] == 400 and r4["body"].get("code") == "invalid_bet", "detail": f"HTTP {r4['status']} code={r4['body'].get('code')}", "trace_id": r4["trace_id"], "duration_ms": r4["duration_ms"]},
    ]
    return _print_smoke(checks, args.json)


def cmd_stress(client: DPlayClient, args: argparse.Namespace) -> int:
    game_code = args.game
    er = client.request("GET", f"/api/game/{game_code}/enter")
    if er["status"] != 200:
        print(f"❌ enter 失败: {er}")
        return 1
    enter_data = er["body"]["data"]
    sku_obj = pick_priced_sku(enter_data, args.sku)
    if sku_obj is None:
        print('{"error": "invalid sku"}' if args.json else "找不到所选档位，请按 /enter 的 sku 列表选择")
        return 1
    sku_code = sku_obj["sku"]
    bet_minor = parse_minor(sku_obj["total"])

    total_bet_minor = 0
    total_win_minor = 0
    hit_rounds = 0
    free_triggers = 0
    free_spins_played = 0
    capped_count = 0
    max_cascades = 0
    contract_fail = 0
    latencies: List[int] = []

    for i in range(args.spins):
        oid = f"st-{i}-{secrets.token_hex(4)}"
        r = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": oid, "sku": sku_code})
        latencies.append(r["duration_ms"])
        if r["status"] != 200:
            break
        d = r["body"]["data"]
        if validate_spin_contract(game_code, d):
            contract_fail += 1
        total_bet_minor += bet_minor
        round_win = parse_minor(d["win"])
        max_cascades = max(max_cascades, len(d["spin"]["cascades"]))
        if d.get("capped"):
            capped_count += 1
        if d.get("free_spins_awarded"):
            free_triggers += 1
        while isinstance(d.get("free_spin"), dict) and d["free_spin"].get("active"):
            fr = client.request("POST", f"/api/game/{game_code}/spin", body={"order_id": f"stf-{i}-{secrets.token_hex(4)}", "sku": "free"})
            latencies.append(fr["duration_ms"])
            if fr["status"] != 200:
                break
            d = fr["body"]["data"]
            free_spins_played += 1
            if validate_spin_contract(game_code, d):
                contract_fail += 1
            round_win += parse_minor(d["win"])
            max_cascades = max(max_cascades, len(d["spin"]["cascades"]))
            if d.get("capped"):
                capped_count += 1
        total_win_minor += round_win
        if round_win > 0:
            hit_rounds += 1

    played = total_bet_minor // bet_minor if bet_minor else 0
    rtp = (total_win_minor / total_bet_minor * 100.0) if total_bet_minor else 0.0
    hit_rate = (hit_rounds / played * 100.0) if played else 0.0
    lat_sorted = sorted(latencies)
    p50 = lat_sorted[len(lat_sorted) // 2] if lat_sorted else 0
    p95 = lat_sorted[int(len(lat_sorted) * 0.95)] if lat_sorted else 0

    summary = {
        "game_code": game_code,
        "sku": sku_code,
        "rounds_played": played,
        "free_triggers": free_triggers,
        "free_spins_played": free_spins_played,
        "capped_count": capped_count,
        "max_cascades": max_cascades,
        "total_bet": format_minor(total_bet_minor),
        "total_win": format_minor(total_win_minor),
        "net_profit": format_minor(total_win_minor - total_bet_minor),
        "rtp_percent": round(rtp, 2),
        "hit_rate_percent": round(hit_rate, 2),
        "contract_failures": contract_fail,
        "latency_ms_p50": p50,
        "latency_ms_p95": p95,
    }
    if args.json:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return 0 if contract_fail == 0 else 1

    print("=" * 68)
    print(f"📊 DPlay 批量试玩统计（{game_code} | 档位 {sku_code}）")
    print("=" * 68)
    print(f"  实跑主局数   ：{played} 局（触发免费局 {free_triggers} 次，执行免费转 {free_spins_played} 转）")
    print(f"  中奖率       ：{summary['hit_rate_percent']}%（最高单转连消 {max_cascades} 轮，触顶 {capped_count} 次）")
    print(f"  总投入 / 总赢：{summary['total_bet']} / {summary['total_win']}（净盈亏 {summary['net_profit']}）")
    print(f"  实测返奖 RTP ：{summary['rtp_percent']}%（小样本波动大，仅作演示参考）")
    print(f"  响应耗时     ：P50 = {p50}ms，P95 = {p95}ms")
    print(f"  契约断言失败 ：{contract_fail} 次")
    print("=" * 68)
    return 0 if contract_fail == 0 else 1


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="DPlay Mock 客户端命令行工具（程序员 / 非程序员通用）")
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--offline", action="store_true", help="使用内置离线仿真引擎（无需启动后端/数据库）")
    common.add_argument("--base-url", default="http://127.0.0.1:8090", help="真实后端网关地址（默认 http://127.0.0.1:8090）")
    common.add_argument("--token", default="", help="正式玩家 access_token")
    common.add_argument("--member-id", type=int, default=1, help="本地 -dev 或离线模式下的演示会员 ID（1~5，默认 1）")
    common.add_argument("--merchant", default="", help="可选：用账号密码登录时的商户号（如 demo）")
    common.add_argument("--member", default="", help="可选：登录会员名")
    common.add_argument("--password", default="", help="可选：登录密码")
    common.add_argument("--game", default=VOYAGE_CODE, help=f"游戏编码：{VOYAGE_CODE} / {CRUISE_CODE} / {GEMFALL_CODE}")
    common.add_argument("--sku", default="", help="指定下注 SKU 编码（留空自动选默认档位）")
    common.add_argument("--insecure", action="store_true", help="连测试服自签 HTTPS 证书时忽略证书校验")
    common.add_argument("--seed", type=int, default=None, help="离线模式固定随机种子（方便复现）")
    common.add_argument("--json", action="store_true", help="输出原始 JSON（默认输出大白话中文报告）")

    sub = p.add_subparsers(dest="command", required=True)
    sp_demo = sub.add_parser("demo", parents=[common], help="演练完整 7 接口玩家流程（大白话中文讲解）")
    sp_demo.add_argument(
        "--scenario",
        default="",
        choices=["", "big_cascade", "free_spin", "capped", "no_win", "gold_to_wild_1", "gold_to_wild_2", "gold_to_wild_3", "gold_to_wild_4", "wild_choice", "retrigger"],
        help="离线模式预设剧本",
    )
    sub.add_parser("smoke", parents=[common], help="7 大接口 + 未知字段 + 幂等 全链路冒烟验收")
    sub.add_parser("idempotency", parents=[common], help="专项验证同单重放(200)、换档冲突(409)与非法档位(400)")
    sp_stress = sub.add_parser("stress", parents=[common], help="批量跑局统计胜率、连消、免费局、RTP 与耗时")
    sp_stress.add_argument("--spins", type=int, default=20, help="批量主局数（默认 20）")
    return p


def main() -> int:
    args = build_parser().parse_args()
    client = DPlayClient(
        offline=args.offline,
        base_url=args.base_url,
        access_token=args.token,
        member_id=None if args.token else args.member_id,
        insecure=args.insecure,
        seed=args.seed,
    )
    if args.member and args.password:
        lr = client.login(args.merchant or "demo", args.member, args.password)
        if lr["status"] != 200 or lr["body"].get("code") != "ok":
            print(f"❌ 登录失败: {lr}", file=sys.stderr)
            return 1

    if args.command == "demo":
        return cmd_demo(client, args)
    if args.command == "smoke":
        return cmd_smoke(client, args)
    if args.command == "idempotency":
        return cmd_idempotency(client, args)
    if args.command == "stress":
        return cmd_stress(client, args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
