#!/usr/bin/env python3
"""DPlay Mock 客户端自动化单元测试（验证算分、连消、免费局、封顶、幂等、冲突、Web 服务与 CLI）"""

from __future__ import annotations

import json
import os
import random
import shutil
import subprocess
import sys
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request
from http.server import ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from mock_engine import CRUISE_CODE, GEMFALL_CODE, VOYAGE_CODE, MockEngine, build_skus, format_minor, parse_minor  # noqa: E402
from cli import GAME_IDS, validate_spin_contract  # noqa: E402
from server import make_handler  # noqa: E402


class TestMockEngine(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = MockEngine(seed=42)
        self.member = self.engine.members[1]

    def test_amount_precision_and_range(self) -> None:
        for raw, minor, display in (
            ("0", 0, "0.00"), ("1.5", 15000, "1.50"), ("-0.5000", -5000, "-0.50"),
            ("0.0030", 30, "0.003"), ("0.0025", 25, "0.0025"),
            ("922337203685477.5807", 2**63 - 1, "922337203685477.5807"),
            ("-922337203685477.5808", -(2**63), "-922337203685477.5808"),
        ):
            self.assertEqual(parse_minor(raw), minor)
            self.assertEqual(format_minor(minor), display)
        for raw in (" 0.01", "0.01 ", "0.", ".1", "+1", "3e-2", "1.00000",
                    "922337203685477.5808", "-922337203685477.5809"):
            with self.assertRaises(ValueError, msg=raw):
                parse_minor(raw)
        self.assertEqual(self.member["balance_minor"], 100_000_000)
        self.assertEqual(self.engine.members[4]["balance_minor"], 100_000)

    def test_wallet_overflow_rejects_without_mutation(self) -> None:
        self.member["balance_minor"] = 2**63 - 1
        for amount in ("0.0001", "-0.0001", "0.00001"):
            status, _ = self.engine.handle_account_add({"member_id": 1, "amount": amount, "request_id": "overflow"})
            self.assertEqual(status, 400)
        self.engine.handle_set_scenario({"scenario": "capped"})
        status, _ = self.engine.handle_spin(CRUISE_CODE, self.member, {
            "order_id": "over", "sku": "cruiseNormalSize10000Level1",
        })
        self.assertEqual(status, 400)
        self.assertEqual(self.member["balance_minor"], 2**63 - 1)
        self.assertEqual(self.engine.settled_orders, [])

    def test_fractional_payout_wallet_history_and_cli(self) -> None:
        # 仅本用例启用 0.02 测试档，真实配置与赔率表保持不变。
        sku = build_skus("gemfall", 1, {"sizes": ["0.02"], "levels": [1]})[0]
        self.assertEqual(sku["sku"], "gemfallNormalSize200Level1")
        self.engine.gemfall_sku_map[sku["sku"]] = sku
        for symbol, odds in {"H": 1500, "C": 625, "D": 3, "A": 1}.items():
            self.engine.gemfall_cfg["rule"]["paytable"][symbol]["3"] = odds
        self.engine.handle_set_scenario({"scenario": "big_cascade"})
        request = {"order_id": "small-bet", "sku": sku["sku"]}
        status, body = self.engine.handle_spin(GEMFALL_CODE, self.member, request)
        self.assertEqual(status, 200)
        spin = body["data"]
        # 200 × 1500 ÷ 10000 = 30，200 × 625 × 2 ÷ 10000 = 25，第 3、4 项各自取整为 0。
        self.assertEqual([step["win"] for step in spin["spin"]["cascades"]],
                         ["0.003", "0.0025", "0.00", "0.00"])
        self.assertEqual(spin["win"], "0.0055")
        self.assertEqual(spin["balance"], "9999.9855")
        self.assertEqual(validate_spin_contract(GEMFALL_CODE, spin), [])
        self.assertTrue(validate_spin_contract(GEMFALL_CODE, {**spin, "win": "0.00550"}))
        _, retry = self.engine.handle_spin(GEMFALL_CODE, self.member, request)
        self.assertEqual(retry["data"], spin)
        self.assertEqual(self.member["balance_minor"], 99_999_855)
        _, history = self.engine.handle_history(self.member, {"include_summary": ["1"]})
        summary = history["data"]["summary"][0]
        self.assertEqual((summary["bet_minor"], summary["win_minor"]), ("200", "55"))
        _, detail = self.engine.handle_bet_detail(self.member, {"order_id": [spin["order_id"]]})
        first = detail["data"]["details"][0]
        self.assertEqual(first["snapshot_version"], 3)
        self.assertEqual(first["snapshot"]["spin"]["cascades"][1]["wins"][0]["pay"], "0.0025")

    def test_voyage_cascade_and_idempotency_and_conflict(self) -> None:
        self.engine.handle_set_scenario({"scenario": "big_cascade"})
        st, body = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-1", "sku": "voyageNormalSize10000Level1"})
        self.assertEqual(st, 200)
        self.assertEqual(body["code"], "ok")
        data = body["data"]
        self.assertGreater(len(data["spin"]["cascades"]), 0)
        self.assertGreater(parse_minor(data["win"]), 0)

        # 同单同参幂等重放
        st2, body2 = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-1", "sku": "voyageNormalSize10000Level1"})
        self.assertEqual(st2, 200)
        self.assertEqual(body2["data"], data)

        # 同单换档冲突 409
        st3, body3 = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-1", "sku": "voyageNormalSize500Level1"})
        self.assertEqual(st3, 409)
        self.assertEqual(body3["code"], "order_conflict")

        # 未知字段 game_code 拒绝 400
        st4, body4 = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-2", "sku": "voyageNormalSize10000Level1", "game_code": VOYAGE_CODE})
        self.assertEqual(st4, 400)
        self.assertEqual(body4["code"], "invalid_request")

    def test_cruise_free_spin_lifecycle_and_reconnect_and_lump_sum(self) -> None:
        bal_start = self.member["balance_minor"]
        self.engine.handle_set_scenario({"scenario": "free_spin"})
        st, body = self.engine.handle_spin(CRUISE_CODE, self.member, {"order_id": "c-base-1", "sku": "cruiseNormalSize10000Level1"})
        self.assertEqual(st, 200)
        d = body["data"]
        self.assertEqual(d["mode"], "base")
        awarded = d["free_spins_awarded"]
        self.assertGreaterEqual(awarded, 8)
        self.assertEqual(awarded, 8 + (d["scatters"] - 4) * 2)
        self.assertTrue(d["free_spin"]["active"])
        # 触发免费局时只扣 1.00 本金，暂不派主转奖金
        self.assertEqual(self.member["balance_minor"], bal_start - 10_000)
        _, pending = self.engine.handle_history(self.member, {})
        self.assertEqual(pending["data"]["items"], [])

        # 模拟退出再重连 /enter，应完整恢复免费局现场与 last_board
        st_l, _ = self.engine.handle_leave(CRUISE_CODE, self.member)
        self.assertEqual(st_l, 200)
        st_e, body_e = self.engine.handle_enter(CRUISE_CODE, self.member)
        self.assertEqual(st_e, 200)
        self.assertTrue(body_e["data"]["free_spin"]["active"])
        self.assertIn("last_board", body_e["data"]["free_spin"])

        # 免费局期间不允许换付费档位
        st_bad, body_bad = self.engine.handle_spin(CRUISE_CODE, self.member, {"order_id": "c-bad-1", "sku": "cruiseNormalSize50000Level10"})
        self.assertEqual(st_bad, 400)
        self.assertEqual(body_bad["code"], "invalid_bet")

        # 逐转打完所有免费转
        last_reply = None
        for i in range(awarded):
            st_f, body_f = self.engine.handle_spin(CRUISE_CODE, self.member, {"order_id": f"c-free-{i}", "sku": "free"})
            self.assertEqual(st_f, 200)
            last_reply = body_f["data"]
            if i < awarded - 1:
                self.assertTrue(last_reply["free_spin"]["active"])
                self.assertEqual(self.member["balance_minor"], bal_start - 10_000)

        assert last_reply is not None
        self.assertFalse(last_reply["free_spin"]["active"])
        self.assertEqual(last_reply["free_spin"]["remaining_spins"], 0)
        total_win_minor = parse_minor(last_reply["free_spin"]["total_win"])
        self.assertEqual(self.member["balance_minor"], bal_start - 10_000 + total_win_minor)

        # 多次免费转只占一行，汇总只计一次主转本金。
        _, history = self.engine.handle_history(self.member, {"include_summary": ["1"]})
        item, = history["data"]["items"]
        self.assertEqual(item["order_id"], d["order_id"])
        self.assertIs(item["has_free_spins"], True)
        self.assertEqual(history["data"]["summary"][0]["count"], 1)
        self.assertEqual(history["data"]["summary"][0]["bet_minor"], "10000")

        # 整局明细应包含 1 + awarded 条单转快照，且包含投注前/结算后余额字段
        st_det, body_det = self.engine.handle_bet_detail(self.member, {"order_id": [d["order_id"]]})
        self.assertEqual(st_det, 200)
        self.assertNotIn("has_free_spins", body_det["data"]["order"])
        details = body_det["data"]["details"]
        self.assertEqual(len(details), 1 + awarded)
        self.assertTrue(all(d["snapshot_version"] == 3 for d in details))
        self.assertIn("balanceBefore", details[0]["snapshot"])
        self.assertEqual(details[-1]["snapshot"]["balanceAfter"], last_reply["balance"])

    def test_cruise_2500x_cap_freeze_board(self) -> None:
        self.engine.handle_set_scenario({"scenario": "capped"})
        st, body = self.engine.handle_spin(CRUISE_CODE, self.member, {"order_id": "c-cap-1", "sku": "cruiseNormalSize10000Level1"})
        self.assertEqual(st, 200)
        d = body["data"]
        self.assertTrue(d.get("capped"))
        self.assertEqual(d["win"], "2500.00")
        last_c = d["spin"]["cascades"][-1]
        self.assertEqual(last_c["removed"], [])
        self.assertEqual(last_c["moves"], [])
        self.assertEqual(last_c["placed"], [])

    def test_gemfall_game_id_in_history_detail_and_cli(self) -> None:
        self.assertEqual(GAME_IDS, {VOYAGE_CODE: 10, CRUISE_CODE: 11, GEMFALL_CODE: 15})
        self.engine.handle_set_scenario({"scenario": "no_win"})
        status, body = self.engine.handle_spin(GEMFALL_CODE, self.member, {
            "order_id": "gemfall-filter", "sku": "gemfallNormalSize10000Level1",
        })
        self.assertEqual(status, 200)
        order_id = body["data"]["order_id"]
        _, history = self.engine.handle_history(self.member, {"game_id": ["15"], "include_summary": ["1"]})
        self.assertEqual([(o["game_id"], o["order_id"]) for o in history["data"]["items"]], [(15, order_id)])
        self.assertIs(history["data"]["items"][0]["has_free_spins"], False)
        self.assertEqual(history["data"]["summary"][0]["game_id"], 15)
        _, old = self.engine.handle_history(self.member, {"game_id": ["12"]})
        self.assertEqual(old["data"]["items"], [])
        _, detail = self.engine.handle_bet_detail(self.member, {"order_id": [order_id]})
        self.assertEqual(detail["data"]["order"]["game_id"], 15)

    def test_gemfall_preview_matches_placements_snapshots_and_reconnect(self) -> None:
        _, enter = self.engine.handle_enter(GEMFALL_CODE, self.member)
        symbols = {s["id"] for s in enter["data"]["symbols"]}

        def check_board(board):
            self.assertNotIn("top_board", board)
            self.assertEqual([len(row) for row in board["mid_board"]], [5] * 4)
            self.assertEqual(len(board["preview_board"]), 5)
            self.assertTrue(all(symbol in symbols for symbol in board["preview_board"]))

        check_board(enter["data"]["initial_board"])
        for index, scenario in enumerate(("wild_choice", "big_cascade", "free_spin", "no_win", "wild_choice")):
            with self.subTest(scenario=scenario, index=index):
                free = index >= 3
                request = {
                    "order_id": f"preview-{index}",
                    "sku": "free" if free else "gemfallNormalSize10000Level1",
                }
                self.engine.handle_set_scenario({"scenario": scenario})
                status, body = self.engine.handle_spin(GEMFALL_CODE, self.member, request)
                self.assertEqual(status, 200)
                data = body["data"]
                self.assertEqual(data["mode"], "free" if free else "base")
                _, retry = self.engine.handle_spin(GEMFALL_CODE, self.member, request)
                self.assertEqual(retry["data"], data)
                _, history = self.engine.handle_bet_detail(self.member, {"order_id": [data["order_id"]]})
                detail = history["data"]["details"][-1]
                self.assertEqual(detail["snapshot_version"], 3)
                spin = data["spin"]
                stored = detail["snapshot"]["spin"]
                for name in ("initial", "final"):
                    check_board(spin[name])
                    self.assertEqual(spin[name], stored[name])

                board = spin["initial"]
                if scenario == "wild_choice":
                    # 首列由上到下补 E、F、G，先入盘的 G 最终落到第 3 行。
                    self.assertEqual(board["preview_board"][:3], ["G", "H", "F"])
                self.assertEqual(len(spin["cascades"]), len(stored["cascades"]))
                for view, snap in zip(spin["cascades"], stored["cascades"]):
                    self.assertEqual(snap["board"], board)
                    check_board(snap["after"])
                    self.assertEqual(view["preview_after"], snap["after"]["preview_board"])
                    for col, symbol in enumerate(board["preview_board"]):
                        fills = [p for p in view["placed"] if p["cell"]["col"] == col]
                        if fills:
                            first = max(fills, key=lambda p: p["cell"]["row"])
                            self.assertEqual(first["symbol"], symbol)
                            self.assertEqual(snap["after"]["mid_board"][first["cell"]["row"]][col], symbol)
                        else:
                            self.assertEqual(view["preview_after"][col], symbol)
                    board = snap["after"]
                self.assertEqual(board, spin["final"])
                if data.get("free_spin", {}).get("active"):
                    _, reconnect = self.engine.handle_enter(GEMFALL_CODE, self.member)
                    self.assertEqual(reconnect["data"]["free_spin"]["last_board"], board)

    def test_gemfall_preview_excluded_from_scoring_and_draw_stream(self) -> None:
        # 无奖剧本只有主盘上的 1 颗 S。即使盘外再有 5 颗 S，也不能触发免费局。
        expected = random.Random(42)
        self.engine.handle_enter(GEMFALL_CODE, self.member)
        self.engine.gemfall_cfg["gold"]["rateNormal"] = [0] * 5
        for symbol in ("S", "A"):
            # 固定剧本的有效盘面不读权重，预备行仍按权重真实抽样。
            self.engine.gemfall_cfg["weights"]["base"] = {symbol: [1] * 5}
            self.engine.handle_set_scenario({"scenario": "no_win"})
            _, body = self.engine.handle_spin(GEMFALL_CODE, self.member, {
                "order_id": f"preview-{symbol}", "sku": "gemfallNormalSize10000Level1",
            })
            data = body["data"]
            self.assertEqual(data["spin"]["initial"]["preview_board"], [symbol] * 5)
            self.assertEqual(data["spin"]["initial"], data["spin"]["final"])
            self.assertEqual(data["spin"]["cascades"], [])
            self.assertEqual(data["win"], "0.00")
            self.assertEqual(data["scatters"], 1)
            self.assertNotIn("free_spins_awarded", data)
            expected.getrandbits(64)  # 固定无奖剧本仅消耗父单 seed。
            self.assertEqual(self.engine._rng.getstate(), expected.getstate())

    def test_gemfall_gold_per_cell_and_wild_reuse(self) -> None:
        _, enter = self.engine.handle_enter(GEMFALL_CODE, self.member)
        self.assertEqual(enter["data"]["rules"]["gold_transform_to"], "W")
        for count in range(1, 5):
            for mode in ("base", "free"):
                with self.subTest(count=count, mode=mode):
                    result = self.engine._gemfall_run_single_spin(mode, 10_000, f"gold_to_wild_{count}")
                    rounds = result["cascades_snap"]
                    first = rounds[0]
                    self.assertEqual([t["to"] for t in first["transforms"]], ["W"] * count)
                    self.assertEqual(first["wins"][0]["ways"], 2 if count in (1, 4) else 1)
                    self.assertEqual(result["scatters"], 0)
                    if count > 1:
                        self.assertEqual(len(rounds[1]["wild_assignments"]), count)
                        self.assertEqual(rounds[1]["transforms"], [])
                    self.assertEqual(len(rounds), 1 if count == 1 else 2)

    def test_gemfall_four_scenarios_retrigger_reconnect_and_post_settle_idempotency(self) -> None:
        # 1. /enter 返回 18 符号（含 base_id / gold）、15 档筹码（最低档 1.00 默认）、双阶梯 [1,2,3,5]/[2,4,6,10]
        st_e0, body_e0 = self.engine.handle_enter(GEMFALL_CODE, self.member)
        self.assertEqual(st_e0, 200)
        e0 = body_e0["data"]
        self.assertEqual(len(e0["symbols"]), 18)
        self.assertEqual(len(e0["sku"]), 15)
        self.assertTrue(e0["sku"][0]["default"])
        self.assertEqual(e0["sku"][0]["total"], "1.00")
        a_gold = next(s for s in e0["symbols"] if s["id"] == "A_GOLD")
        self.assertEqual(a_gold["base_id"], "A")
        self.assertTrue(a_gold["gold"])

        # 2. 剧本 1：big_cascade 连续 4 轮升满 [1x -> 2x -> 3x -> 5x]
        self.engine.handle_set_scenario({"scenario": "big_cascade"})
        st_bc, body_bc = self.engine.handle_spin(GEMFALL_CODE, self.member, {"order_id": "g-bc-1", "sku": "gemfallNormalSize10000Level1"})
        self.assertEqual(st_bc, 200)
        mults = [c["multiplier"] for c in body_bc["data"]["spin"]["cascades"]]
        self.assertEqual(mults, [1, 2, 3, 5])

        # 3. 剧本 2：wild_choice 单格 W 择高绑定 B(2路*8000+C 10000=26000 > C 2路*10000=20000)，且保留无 W 的 C(10000)，按赔率升序排列
        self.engine.handle_set_scenario({"scenario": "wild_choice"})
        st_wc, body_wc = self.engine.handle_spin(GEMFALL_CODE, self.member, {"order_id": "g-wc-1", "sku": "gemfallNormalSize10000Level1"})
        self.assertEqual(st_wc, 200)
        c0 = body_wc["data"]["spin"]["cascades"][0]
        self.assertEqual([w["symbol"] for w in c0["wins"]], ["B", "C"])
        self.assertEqual(c0["wild_assignments"], [{"cell": {"row": 0, "col": 1}, "as": "B"}])

        # 4. 剧本 3 & 4：retrigger（主转由 3 颗自然 S 触发 6 次免费转 + 免费内再次由 3 颗 S 追加 +6 次 = 共 12 次！）
        bal_before = self.member["balance_minor"]
        self.engine.handle_set_scenario({"scenario": "retrigger"})
        st_tr, body_tr = self.engine.handle_spin(GEMFALL_CODE, self.member, {"order_id": "g-rt-base", "sku": "gemfallNormalSize10000Level1"})
        self.assertEqual(st_tr, 200)
        tr_data = body_tr["data"]
        self.assertEqual(tr_data["free_spins_awarded"], 6)
        self.assertEqual(len(tr_data["spin"]["cascades"][0]["transforms"]), 2)
        self.assertEqual(self.member["balance_minor"], bal_before - 10_000)

        # 第一笔免费转自动触发 Retrigger (+6 次 -> initial=6, extra=6, total=12, remaining=11)
        st_fs1, body_fs1 = self.engine.handle_spin(GEMFALL_CODE, self.member, {"order_id": "g-rt-fs-1", "sku": "free"})
        self.assertEqual(st_fs1, 200)
        fs1 = body_fs1["data"]
        self.assertEqual(fs1["free_spins_awarded"], 6)
        self.assertEqual(fs1["free_spin"]["initial_spins"], 6)
        self.assertEqual(fs1["free_spin"]["extra_spins"], 6)
        self.assertEqual(fs1["free_spin"]["total_spins"], 12)
        self.assertEqual(fs1["free_spin"]["remaining_spins"], 11)
        self.assertEqual(fs1["spin"]["cascades"][0]["multiplier"], 2)  # 免费阶梯从 2x 起步

        # 模拟断线退出再 /enter 重连：完整恢复 8 项状态（含 initial_spins/extra_spins 与 last_board）
        self.engine.handle_leave(GEMFALL_CODE, self.member)
        _, body_rec = self.engine.handle_enter(GEMFALL_CODE, self.member)
        rec_fs = body_rec["data"]["free_spin"]
        self.assertTrue(rec_fs["active"])
        self.assertEqual(rec_fs["extra_spins"], 6)
        self.assertIn("last_board", rec_fs)

        # 逐转打完剩余全部免费转（包括若随机再触发 Retrigger 也自动打完）
        cur = fs1
        step_no = 1
        last_fs_oid = "g-rt-fs-1"
        while cur["free_spin"]["active"]:
            step_no += 1
            last_fs_oid = f"g-rt-fs-{step_no}"
            st_step, body_step = self.engine.handle_spin(GEMFALL_CODE, self.member, {"order_id": last_fs_oid, "sku": "free"})
            self.assertEqual(st_step, 200)
            cur = body_step["data"]

        self.assertFalse(cur["free_spin"]["active"])
        self.assertEqual(cur["free_spin"]["remaining_spins"], 0)
        total_win_minor = parse_minor(cur["free_spin"]["total_win"])
        self.assertEqual(self.member["balance_minor"], bal_before - 10_000 + total_win_minor)

        # 关键幂等边界：末次免费转结单删状态后，用原 last_fs_oid 超时重试依然 200 原样返回，绝不误报无免费局！
        st_post, body_post = self.engine.handle_spin(GEMFALL_CODE, self.member, {"order_id": last_fs_oid, "sku": "free"})
        self.assertEqual(st_post, 200)
        self.assertEqual(body_post["data"], cur)
        _, history = self.engine.handle_history(self.member, {"limit": ["1"]})
        self.assertEqual(history["data"]["items"][0]["order_id"], tr_data["order_id"])
        self.assertIs(history["data"]["items"][0]["has_free_spins"], True)


class TestHTTPServerAndCLI(unittest.TestCase):
    def test_http_server_serves_web_and_mock_api(self) -> None:
        engine = MockEngine(seed=7)
        srv = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(engine, "http://127.0.0.1:8090"))
        port = srv.server_address[1]
        t = threading.Thread(target=srv.serve_forever, daemon=True)
        t.start()
        try:
            # 1. 静态首页和大厅承接路由都能返回 HTML
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/game/casual-cascade-cruise?access_token=lobby-demo-1") as r:
                self.assertEqual(r.status, 200)
                html = r.read().decode("utf-8")
                self.assertIn("DPlay Mock 客户端", html)
            # 2. 关键静态资源（JSON 树、零基础导览、动态玩法指南、逐路与 4 拍复盘、图标贴图）均可访问
            for asset in ("/styles.css", "/money.js", "/json-inspector.js", "/onboarding-guide.js", "/rule-guide.js", "/replay-studio.js", "/app.js", "/symbols.png", "/favicon.svg"):
                with urllib.request.urlopen(f"http://127.0.0.1:{port}{asset}") as r:
                    self.assertEqual(r.status, 200)
                    self.assertGreater(len(r.read()), 0, msg=f"Empty asset: {asset}")
            # 3. /meta 返回环境预设，/probe 可正常探测本机地址
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/meta") as r:
                meta = json.loads(r.read().decode("utf-8"))
                self.assertEqual(meta["code"], "ok")
                self.assertGreaterEqual(len(meta.get("env_presets", [])), 2)
            probe_target = urllib.parse.quote(f"http://127.0.0.1:{port}/healthz", safe="")
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/probe?target={probe_target}&insecure=1") as r:
                pr = json.loads(r.read().decode("utf-8"))
                self.assertTrue(pr["data"]["reachable"])
                self.assertEqual(pr["data"]["status"], 200)
            # 4. 离线大厅账号接口（注册 -> 登录 -> 上分 -> 下分 -> 刷新令牌）全链路可用
            def post_json(path: str, payload: dict, headers: dict | None = None):
                req = urllib.request.Request(
                    f"http://127.0.0.1:{port}{path}",
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json", **(headers or {})},
                    method="POST",
                )
                with urllib.request.urlopen(req) as resp:
                    return resp.status, json.loads(resp.read().decode("utf-8"))

            st_r, body_r = post_json("/mock-api/api/member/register", {"merchant": "demo", "member": "newbie01", "password": "secret123", "currency": "SC"})
            self.assertEqual(st_r, 200)
            self.assertEqual(body_r["data"]["member"], "newbie01")
            st_l, body_l = post_json("/mock-api/api/member/login", {"merchant": "demo", "member": "newbie01", "password": "secret123"})
            self.assertEqual(st_l, 200)
            tok = body_l["data"]["access_token"]
            auth_h = {"Authorization": f"Bearer {tok}"}
            st_a, body_a = post_json("/mock-api/api/member/account/add", {"request_id": "adj-add-1", "amount": "500.00"}, auth_h)
            self.assertEqual(st_a, 200)
            self.assertEqual(body_a["data"]["balance"], "10500.00")
            st_d, body_d = post_json("/mock-api/api/member/account/del", {"request_id": "adj-del-1", "amount": "100.00"}, auth_h)
            self.assertEqual(st_d, 200)
            self.assertEqual(body_d["data"]["balance"], "10400.00")
            _, small = post_json("/mock-api/api/member/account/add", {"request_id": "tiny", "amount": 0.0025}, auth_h)
            self.assertEqual(small["data"]["balance"], "10400.0025")
            with self.assertRaises(urllib.error.HTTPError) as invalid:
                post_json("/mock-api/api/member/account/add", {"request_id": "invalid", "amount": "0.00100"}, auth_h)
            self.assertEqual(invalid.exception.code, 400)
            invalid.exception.close()
            _, retry = post_json("/mock-api/api/member/account/del", {"request_id": "valid", "amount": "0.0025"}, auth_h)
            self.assertEqual(retry["data"]["balance"], "10400.00")
            st_rf, body_rf = post_json("/mock-api/api/member/refresh", {}, auth_h)
            self.assertEqual(st_rf, 200)
            self.assertTrue(body_rf["data"]["access_token"])
            # 5. 离线模拟 API 正常工作（包含 voyage / cruise / gemfall 三款游戏）
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/mock-api/api/lobby/games") as r:
                data = json.loads(r.read().decode("utf-8"))
                self.assertEqual(data["code"], "ok")
                self.assertEqual(len(data["data"]["items"]), 3)
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/gemfall?access_token=lobby-demo-1") as r:
                self.assertEqual(r.status, 200)
        finally:
            srv.shutdown()
            srv.server_close()

    def test_cli_smoke_and_idempotency_and_stress(self) -> None:
        cli = os.path.join(ROOT, "cli.py")
        for sub in (
            ["smoke", "--offline", "--game", VOYAGE_CODE, "--json"],
            ["smoke", "--offline", "--game", CRUISE_CODE, "--json"],
            ["smoke", "--offline", "--game", GEMFALL_CODE, "--json"],
            ["idempotency", "--offline", "--game", VOYAGE_CODE, "--json"],
            ["idempotency", "--offline", "--game", GEMFALL_CODE, "--json"],
            ["demo", "--offline", "--game", CRUISE_CODE, "--scenario", "free_spin"],
            ["demo", "--offline", "--game", GEMFALL_CODE, "--scenario", "wild_choice"],
            ["demo", "--offline", "--game", GEMFALL_CODE, "--scenario", "retrigger"],
            ["stress", "--offline", "--game", CRUISE_CODE, "--spins", "10", "--json"],
            ["stress", "--offline", "--game", CRUISE_CODE, "--sku", "cruiseNormalSize500Level1", "--spins", "3", "--json"],
            ["stress", "--offline", "--game", GEMFALL_CODE, "--spins", "15", "--json"],
        ):
            r = subprocess.run([sys.executable, cli, *sub], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, msg=f"CLI failed for {sub}: {r.stdout}\n{r.stderr}")
            if "free_spin" in sub or "retrigger" in sub:
                self.assertIn("本单含免费转（FREE）", r.stdout)

            if "--sku" in sub:
                self.assertEqual(json.loads(r.stdout)["total_bet"], "0.15")

    def test_frontend_js_syntax_and_gemfall_5beat_replay_logic(self) -> None:
        node_bin = shutil.which("node")
        jsc_path = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
        jsc_bin = jsc_path if os.path.exists(jsc_path) else None
        if not node_bin and not jsc_bin:
            self.skipTest("neither node nor macOS jsc installed")

        web_dir = os.path.join(ROOT, "web")
        js_files = ["money.js", "json-inspector.js", "onboarding-guide.js", "rule-guide.js", "replay-studio.js", "app.js"]

        # 构造 Node 与 macOS WebKit JavaScriptCore (jsc) 通用的纯 JS 自检脚本：
        # 1) 对全部前端 JS 文件执行 new Function 语法编译校验（零语法错误）
        # 2) 检验符号隔离、五拍回放中的金边转 W 与历史转 S、公式不二次乘倍率
        shared_assert_js = r"""
var rs = window.DPlayReplayStudio;
var rg = window.DPlayRuleGuide;
var ji = window.DPlayJsonInspector;

if (rs.symMeta('A', 'casual-cascade-voyage').icon !== '🅰️') throw new Error('voyage A polluted');
if (rs.symMeta('A', 'casual-cascade-gemfall').icon !== '♦️') throw new Error('gemfall A mismatch');
if (!rs.symMeta('A_GOLD', 'casual-cascade-gemfall').gold) throw new Error('A_GOLD gold flag missing');

var order = { order_id: 'G1-t1', game_code: 'casual-cascade-gemfall', game_name: 'gemfall', currency: 'SC', bet_amount: '1.00', win: '0.40', status: 'settled' };
var detail = {
  seq: 1,
  snapshot_version: 1,
  settlement_type: 'draw',
  win: '0.40',
  snapshot: {
    bet: { base: 1, size: '1.00', level: 1, total: '1.00', scale: 10000 },
    win: '0.40',
    spin: {
      initial: { mid_board: [['A', 'A_GOLD', 'W', 'E', 'F'], ['D', 'B', 'G', 'H', 'E'], ['F', 'G', 'H', 'D', 'E'], ['G', 'H', 'D', 'E', 'S']] },
      cascades: [{
        index: 0,
        multiplier: 2,
        win: '0.40',
        win_coins: 4000,
        wins: [{ symbol: 'A', count: 3, ways: 1, col_counts: [1, 1, 1], odds: 2000, pay_coins: 2000, pay: '0.40', cells: [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }] }],
        wild_assignments: [{ cell: { row: 0, col: 2 }, as: 'A' }],
        transforms: [{ cell: { row: 0, col: 1 }, from: 'A_GOLD', to: 'S' }],
        removed: [{ row: 0, col: 0 }, { row: 0, col: 2 }, { row: 1, col: 1 }],
        moves: [{ from: { row: 0, col: 1 }, to: { row: 1, col: 1 } }],
        placed: [{ cell: { row: 0, col: 0 }, symbol: 'C' }, { cell: { row: 0, col: 1 }, symbol: 'E' }, { cell: { row: 0, col: 2 }, symbol: 'F' }],
      }],
      final: { mid_board: [['C', 'E', 'F', 'E', 'F'], ['D', 'S', 'G', 'H', 'E'], ['F', 'G', 'H', 'D', 'E'], ['G', 'H', 'D', 'E', 'S']] },
    },
  },
};
var rp = rs.buildReplayFromDetail(detail, order, { A: { '3': 2000, '4': 5000, '5': 10000 } });
if (rp.rounds[0].winText !== '0.40') throw new Error('winText double multiplied: ' + rp.rounds[0].winText);
var frames = rs.buildRoundMotionFrames(rp.rounds[0], rp.finalBoard, false, rp.gameCode);
if (frames.length !== 5) throw new Error('expected 5 beats for gemfall, got ' + frames.length);
if (frames[1].board.midBoard[0][1] !== 'S') throw new Error('beat 2 should flip A_GOLD to S');
if (frames[2].board.midBoard[1][1] !== 'S') throw new Error('beat 3 should drop flipped S to (1,1)');
if (frames[4].stats.scatterCount !== 2) throw new Error('beat 5 scatterCount mismatch: ' + frames[4].stats.scatterCount);

if (!frames[1].caption.includes('夺宝 S') || !frames[2].title.includes('夺宝 S')) throw new Error('missing legacy S caption');
const wildRound = JSON.parse(JSON.stringify(rp.rounds[0]));
wildRound.transforms[0].to = 'W';
wildRound.afterBoard.midBoard[1][1] = 'W';
const wildFrames = rs.buildRoundMotionFrames(wildRound, wildRound.afterBoard, false, rp.gameCode);
if (!wildFrames[1].caption.includes('百搭 W') || !wildFrames[2].title.includes('百搭 W') ||
    wildFrames[1].board.midBoard[0][1] !== 'W' ||
    wildFrames[2].board.midBoard[1][1] !== 'W' || wildFrames[4].stats.scatterCount !== 1)
  throw new Error('W transform, drop or scatter count mismatch');

var cruiseFrames = rs.buildRoundMotionFrames({
  board: { topBoard: [], midBoard: [['demo_B', 'demo_B', 'demo_B', 'demo_K', 'demo_Q', 'demo_J']] },
  wins: [{ mainCells: [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }], topCells: [] }],
  removed: [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }],
  topRemoved: [],
  hasExplicitRemoved: true,
  moves: [],
  topMoves: [],
  placed: [{ cell: { row: 0, col: 0 }, symbol: 'demo_A' }, { cell: { row: 0, col: 1 }, symbol: 'demo_A' }, { cell: { row: 0, col: 2 }, symbol: 'demo_A' }],
  topPlaced: [],
}, { topBoard: [], midBoard: [] }, false, 'casual-cascade-cruise');
if (cruiseFrames.length !== 4) throw new Error('expected 4 beats for cruise, got ' + cruiseFrames.length);

if (rg.RULE_GUIDE_GAMES.gemfall.scenes.length !== 5) throw new Error('expected 5 rule guide scenes for gemfall');
if (!ji.lookupFieldMeaning('transforms', 'data.spin.cascades[0].transforms')) throw new Error('missing transforms doc');
if (!ji.lookupFieldMeaning('has_free_spins', 'data.items[0].has_free_spins')) throw new Error('missing has_free_spins doc');
if (!ji.lookupFieldMeaning('wild_assignments', 'data.spin.cascades[0].wild_assignments')) throw new Error('missing wild_assignments doc');

// 3) 校验主盘面 buildReplayFrames 一步步分解帧：initial -> hit -> vanish -> move -> place -> final
if (typeof window.__dplayBuildReplayFrames !== 'function') throw new Error('missing __dplayBuildReplayFrames');
var liveFrames = window.__dplayBuildReplayFrames({
  free_spins_awarded: 0,
  scatters: 2,
  capped: false,
  spin: detail.snapshot.spin,
}, { reelEnter: true });
var phases = liveFrames.map(function(f) { return f.phase; }).join(',');
if (phases !== 'initial,hit,vanish,move,place,final') throw new Error('unexpected main board phases: ' + phases);
if (!liveFrames[0].reelEnter) throw new Error('initial frame should enable reelEnter');
if (liveFrames[1].winCells.size !== 3) throw new Error('hit frame winCells mismatch');
if (liveFrames[2].vanishGhosts.size !== 3 || !liveFrames[2].flippedCells.has('0,1')) throw new Error('vanish frame holes/flip mismatch');
if (liveFrames[2].mid[0][0] !== '' || liveFrames[2].mid[0][1] !== 'S') throw new Error('vanish board state mismatch');
if (!liveFrames[3].moveDistMap.has('1,1') || liveFrames[3].mid[1][1] !== 'S' || liveFrames[3].mid[0][1] !== '') throw new Error('move frame drop S mismatch');
if (!liveFrames[3].stepHint.includes('夺宝 S')) throw new Error('missing legacy drop label');
if (liveFrames[4].placedCells.size !== 3 || liveFrames[4].mid[0][1] !== 'E') throw new Error('place frame refill mismatch');
"""
        import tempfile
        with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as tf:
            tf_path = tf.name
            tf.write(
                "var window = this;\n"
                """var elements = {};
function makeElement() {
  return {
    addEventListener:function(name,fn){this[name]=fn;}, appendChild:function(){}, querySelectorAll:function(){return [];},
    querySelector:function(selector){return selector === '.jt-body' ? makeElement() : null;},
    classList:{add:function(){},remove:function(){},toggle:function(){}},
    style:{}, dataset:{}, innerHTML:'', textContent:'', value:''
  };
}
var document = {
  addEventListener:function(){}, querySelectorAll:function(){return [];},
  getElementById:function(id){return elements[id] || (elements[id] = makeElement());},
  createElement:makeElement, body:makeElement()
};
// macOS 的 jsc 仅提供 JS 运行时，补齐本测试所需的浏览器 API。
if (typeof URLSearchParams === 'undefined') {
  globalThis.URLSearchParams = function(search) {
    var pairs = {};
    this.get = function(k){return pairs[k] || null;};
    this.set = function(k,v){pairs[k]=v;};
    this.toString = function(){return Object.keys(pairs).map(k=>k+'='+encodeURIComponent(pairs[k])).join('&');};
    if (search) search.slice(1).split('&').forEach(function(pair) {
      var parts = pair.split('=');
      pairs[parts[0]] = decodeURIComponent(parts[1]);
    });
  };
}
if (typeof performance === 'undefined') globalThis.performance = {now: Date.now};
"""
                "var localStorage = { getItem:function(){return null;}, setItem:function(){} };\n"
                "var navigator = {};\n"
                "var location = { search:'', pathname:'/gemfall' };\n"
                "window.location = location;\n"
                "var fetch = function(){ return Promise.resolve({ json: function(){ return Promise.resolve({}); }, text: function(){ return Promise.resolve('{}'); }, headers: { get: function(){ return ''; } }, status: 200 }); };\n"
                "var setTimeout = this.setTimeout || function(){return 1;};\n"
                "var clearTimeout = this.clearTimeout || function(){};\n"
            )
            for jf in js_files:
                with open(os.path.join(web_dir, jf), encoding="utf-8") as fp:
                    src = fp.read()
                # 先对所有文件（含 app.js）做严格语法编译检查并加载执行
                tf.write(f"new Function({json.dumps(src)});\n")
                tf.write(src + "\n")
            tf.write(shared_assert_js + "\n")
            tf.write("if (typeof console !== 'undefined' && console.log) console.log('JS_PROBE_OK'); else print('JS_PROBE_OK');\n")

        try:
            runner = [node_bin, tf_path] if node_bin else [jsc_bin, tf_path]
            pr = subprocess.run(runner, capture_output=True, text=True)
            self.assertEqual(pr.returncode, 0, msg=f"JS probe failed: {pr.stdout}\n{pr.stderr}")
            self.assertIn("JS_PROBE_OK", pr.stdout)
        finally:
            if os.path.exists(tf_path):
                os.remove(tf_path)


if __name__ == "__main__":
    unittest.main()
