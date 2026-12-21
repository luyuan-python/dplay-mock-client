#!/usr/bin/env python3
"""DPlay Mock 客户端自动化单元测试（验证算分、连消、免费局、封顶、幂等、冲突、Web 服务与 CLI）"""

from __future__ import annotations

import json
import os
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

from mock_engine import CRUISE_CODE, VOYAGE_CODE, MockEngine, parse_minor  # noqa: E402
from server import make_handler  # noqa: E402


class TestMockEngine(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = MockEngine(seed=42)
        self.member = self.engine.members[1]

    def test_voyage_cascade_and_idempotency_and_conflict(self) -> None:
        self.engine.handle_set_scenario({"scenario": "big_cascade"})
        st, body = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-1", "sku": "voyageNormalSize100Level1"})
        self.assertEqual(st, 200)
        self.assertEqual(body["code"], "ok")
        data = body["data"]
        self.assertGreater(len(data["spin"]["cascades"]), 0)
        self.assertGreater(parse_minor(data["win"]), 0)

        # 同单同参幂等重放
        st2, body2 = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-1", "sku": "voyageNormalSize100Level1"})
        self.assertEqual(st2, 200)
        self.assertEqual(body2["data"], data)

        # 同单换档冲突 409
        st3, body3 = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-1", "sku": "voyageNormalSize5Level1"})
        self.assertEqual(st3, 409)
        self.assertEqual(body3["code"], "order_conflict")

        # 未知字段 game_code 拒绝 400
        st4, body4 = self.engine.handle_spin(VOYAGE_CODE, self.member, {"order_id": "t-v-2", "sku": "voyageNormalSize100Level1", "game_code": VOYAGE_CODE})
        self.assertEqual(st4, 400)
        self.assertEqual(body4["code"], "invalid_request")

    def test_cruise_free_spin_lifecycle_and_reconnect_and_lump_sum(self) -> None:
        bal_start = self.member["balance_minor"]
        self.engine.handle_set_scenario({"scenario": "free_spin"})
        st, body = self.engine.handle_spin(CRUISE_CODE, self.member, {"order_id": "c-base-1", "sku": "cruiseNormalSize100Level1"})
        self.assertEqual(st, 200)
        d = body["data"]
        self.assertEqual(d["mode"], "base")
        awarded = d["free_spins_awarded"]
        self.assertGreaterEqual(awarded, 8)
        self.assertEqual(awarded, 8 + (d["scatters"] - 4) * 2)
        self.assertTrue(d["free_spin"]["active"])
        # 触发免费局时只扣 1.00 本金，暂不派主转奖金
        self.assertEqual(self.member["balance_minor"], bal_start - 100)

        # 模拟退出再重连 /enter，应完整恢复免费局现场与 last_board
        st_l, _ = self.engine.handle_leave(CRUISE_CODE, self.member)
        self.assertEqual(st_l, 200)
        st_e, body_e = self.engine.handle_enter(CRUISE_CODE, self.member)
        self.assertEqual(st_e, 200)
        self.assertTrue(body_e["data"]["free_spin"]["active"])
        self.assertIn("last_board", body_e["data"]["free_spin"])

        # 免费局期间不允许换付费档位
        st_bad, body_bad = self.engine.handle_spin(CRUISE_CODE, self.member, {"order_id": "c-bad-1", "sku": "cruiseNormalSize500Level10"})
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
                self.assertEqual(self.member["balance_minor"], bal_start - 100)

        assert last_reply is not None
        self.assertFalse(last_reply["free_spin"]["active"])
        self.assertEqual(last_reply["free_spin"]["remaining_spins"], 0)
        total_win_minor = parse_minor(last_reply["free_spin"]["total_win"])
        self.assertEqual(self.member["balance_minor"], bal_start - 100 + total_win_minor)

        # 整局明细应包含 1 + awarded 条单转快照，且包含投注前/结算后余额字段
        st_det, body_det = self.engine.handle_bet_detail(self.member, {"order_id": [d["order_id"]]})
        self.assertEqual(st_det, 200)
        details = body_det["data"]["details"]
        self.assertEqual(len(details), 1 + awarded)
        self.assertIn("balanceBefore", details[0]["snapshot"])
        self.assertEqual(details[-1]["snapshot"]["balanceAfter"], last_reply["balance"])

    def test_cruise_2500x_cap_freeze_board(self) -> None:
        self.engine.handle_set_scenario({"scenario": "capped"})
        st, body = self.engine.handle_spin(CRUISE_CODE, self.member, {"order_id": "c-cap-1", "sku": "cruiseNormalSize100Level1"})
        self.assertEqual(st, 200)
        d = body["data"]
        self.assertTrue(d.get("capped"))
        self.assertEqual(d["win"], "2500.00")
        last_c = d["spin"]["cascades"][-1]
        self.assertEqual(last_c["removed"], [])
        self.assertEqual(last_c["moves"], [])
        self.assertEqual(last_c["placed"], [])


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
            for asset in ("/styles.css", "/json-inspector.js", "/onboarding-guide.js", "/rule-guide.js", "/replay-studio.js", "/app.js", "/symbols.png", "/favicon.svg"):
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
            st_rf, body_rf = post_json("/mock-api/api/member/refresh", {}, auth_h)
            self.assertEqual(st_rf, 200)
            self.assertTrue(body_rf["data"]["access_token"])
            # 5. 离线模拟 API 正常工作
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/mock-api/api/lobby/games") as r:
                data = json.loads(r.read().decode("utf-8"))
                self.assertEqual(data["code"], "ok")
                self.assertEqual(len(data["data"]["items"]), 2)
        finally:
            srv.shutdown()
            srv.server_close()

    def test_cli_smoke_and_idempotency_and_stress(self) -> None:
        cli = os.path.join(ROOT, "cli.py")
        for sub in (
            ["smoke", "--offline", "--game", VOYAGE_CODE, "--json"],
            ["smoke", "--offline", "--game", CRUISE_CODE, "--json"],
            ["idempotency", "--offline", "--game", VOYAGE_CODE, "--json"],
            ["demo", "--offline", "--game", CRUISE_CODE, "--scenario", "free_spin"],
            ["stress", "--offline", "--game", CRUISE_CODE, "--spins", "10", "--json"],
        ):
            r = subprocess.run([sys.executable, cli, *sub], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, msg=f"CLI failed for {sub}: {r.stdout}\n{r.stderr}")


if __name__ == "__main__":
    unittest.main()
