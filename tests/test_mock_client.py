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

        # 整局明细应包含 1 + awarded 条单转快照
        st_det, body_det = self.engine.handle_bet_detail(self.member, {"order_id": [d["order_id"]]})
        self.assertEqual(st_det, 200)
        self.assertEqual(len(body_det["data"]["details"]), 1 + awarded)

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
            # 2. 离线模拟 API 正常工作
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
