#!/usr/bin/env python3
"""
DPlay 离线仿真后端引擎（纯 Python 3 标准库，零外部依赖）

用途：
1. 让没有启动本地 MySQL / Redis / Go 服务的非程序员和程序员，也能完整体验和验证 DPlay 7 个玩家接口；
2. 严格对齐 docs/contracts/client-game-api.md 与 docs/contracts/games/casual-cascade-cruise.md 契约；
3. 自动优先读取本机真实游戏 config.json（dplay-royale / dplay-cruise），若找不到则回落内置完整配置。
"""

from __future__ import annotations

import copy
import json
import os
import random
import re
import secrets
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

ORDER_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,40}$")
DPLAY_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "dplay"))

VOYAGE_CODE = "casual-cascade-voyage"
CRUISE_CODE = "casual-cascade-cruise"

FALLBACK_VOYAGE_CONFIG: Dict[str, Any] = {
    "version": "voyage-config-1",
    "rows": 4,
    "reels": 6,
    "symbols": [
        {"id": "H1", "kind": "normal", "rarity": "SSR", "name": "高分 1"},
        {"id": "H2", "kind": "normal", "rarity": "SR", "name": "高分 2"},
        {"id": "H3", "kind": "normal", "rarity": "SR", "name": "高分 3"},
        {"id": "H4", "kind": "normal", "rarity": "S", "name": "高分 4"},
        {"id": "H5", "kind": "normal", "rarity": "S", "name": "高分 5"},
        {"id": "A", "kind": "normal", "rarity": "N", "name": "A"},
        {"id": "K", "kind": "normal", "rarity": "N", "name": "K"},
        {"id": "Q", "kind": "normal", "rarity": "N", "name": "Q"},
        {"id": "J", "kind": "normal", "rarity": "N", "name": "J"},
        {"id": "T", "kind": "normal", "rarity": "N", "name": "10"},
        {"id": "N", "kind": "normal", "rarity": "N", "name": "9"},
        {"id": "W", "kind": "wild", "rarity": "SSR", "name": "百搭"},
    ],
    "initialBoard": [
        ["H1", "T", "H3", "H3", "T", "H1"],
        ["N", "H4", "K", "Q", "H4", "N"],
        ["Q", "H2", "J", "J", "H2", "Q"],
        ["H5", "A", "H1", "H1", "A", "H5"],
    ],
    "weights": {
        "H1": [30, 30, 30, 30, 30, 30],
        "H2": [40, 40, 40, 40, 40, 40],
        "H3": [50, 50, 50, 50, 50, 50],
        "H4": [60, 60, 60, 60, 60, 60],
        "H5": [70, 70, 70, 70, 70, 70],
        "A": [120, 120, 120, 120, 120, 120],
        "K": [120, 120, 120, 120, 120, 120],
        "Q": [140, 140, 140, 140, 140, 140],
        "J": [140, 140, 140, 140, 140, 140],
        "T": [160, 160, 160, 160, 160, 160],
        "N": [160, 160, 160, 160, 160, 160],
        "W": [0, 25, 25, 25, 25, 0],
    },
    "top": {
        "firstReel": 1,
        "length": 4,
        "weights": {
            "H1": 30, "H2": 40, "H3": 50, "H4": 60, "H5": 70,
            "A": 120, "K": 120, "Q": 140, "J": 140, "T": 160, "N": 160, "W": 40,
        },
        "initial": ["W", "A", "A", "W"],
    },
    "rule": {
        "version": "voyage-rule-1",
        "evaluator": "ways",
        "minMatch": 3,
        "paytable": {
            "H1": {"3": 8, "4": 20, "5": 40, "6": 80},
            "H2": {"3": 6, "4": 12, "5": 20, "6": 30},
            "H3": {"3": 5, "4": 10, "5": 15, "6": 25},
            "H4": {"3": 4, "4": 8, "5": 12, "6": 18},
            "H5": {"3": 3, "4": 6, "5": 10, "6": 15},
            "A": {"3": 2, "4": 3, "5": 5, "6": 8},
            "K": {"3": 2, "4": 3, "5": 5, "6": 8},
            "Q": {"3": 1, "4": 2, "5": 4, "6": 6},
            "J": {"3": 1, "4": 2, "5": 4, "6": 6},
            "T": {"3": 1, "4": 2, "5": 3, "6": 5},
            "N": {"3": 1, "4": 2, "5": 3, "6": 5},
        },
        "ladder": [1],
    },
    "bets": {
        "sizes": ["0.05", "0.10", "0.20", "0.50", "1.00", "2.00", "5.00"],
        "levels": [1, 2, 3, 5, 10],
        "defaultSize": "1.00",
        "defaultLevel": 1,
    },
}

FALLBACK_CRUISE_CONFIG: Dict[str, Any] = {
    "version": "cruise-base-1",
    "rows": 4,
    "reels": 6,
    "symbols": [
        {"id": "demo_A", "kind": "normal", "name": "A"},
        {"id": "demo_K", "kind": "normal", "name": "K"},
        {"id": "demo_Q", "kind": "normal", "name": "Q"},
        {"id": "demo_J", "kind": "normal", "name": "J"},
        {"id": "demo_P", "kind": "normal", "name": "蓝色宝珠"},
        {"id": "demo_Y", "kind": "normal", "name": "金元宝"},
        {"id": "demo_B", "kind": "normal", "name": "金铃"},
        {"id": "demo_D", "kind": "normal", "name": "金色玉饰"},
        {"id": "demo_Scatter", "kind": "scatter", "name": "Scatter"},
    ],
    "initialBoard": [
        ["demo_D", "demo_B", "demo_Y", "demo_Y", "demo_B", "demo_D"],
        ["demo_A", "demo_P", "demo_K", "demo_Q", "demo_P", "demo_A"],
        ["demo_Q", "demo_J", "demo_A", "demo_K", "demo_J", "demo_Q"],
        ["demo_B", "demo_K", "demo_D", "demo_D", "demo_A", "demo_B"],
    ],
    "rule": {
        "version": "cruise-rule-1",
        "evaluator": "ways",
        "minMatch": 3,
        "ladder": [1],
        "maxWin": 25000000,
        "paytable": {
            "demo_A": {"3": 2000, "4": 5000, "5": 10000, "6": 15000},
            "demo_K": {"3": 2000, "4": 5000, "5": 10000, "6": 15000},
            "demo_Q": {"3": 3000, "4": 5000, "5": 10000, "6": 20000},
            "demo_J": {"3": 3000, "4": 5000, "5": 10000, "6": 20000},
            "demo_P": {"3": 5000, "4": 10000, "5": 15000, "6": 25000},
            "demo_Y": {"3": 5000, "4": 10000, "5": 15000, "6": 25000},
            "demo_B": {"3": 10000, "4": 15000, "5": 20000, "6": 35000},
            "demo_D": {"3": 20000, "4": 45000, "5": 80000, "6": 200000},
        },
    },
    "freeSpins": {
        "scatterThreshold": 4,
        "initialFreeSpins": 8,
        "extraSpinsPerScatter": 2,
    },
    "bets": {
        "sizes": ["0.05", "0.10", "0.20", "0.50", "1.00", "2.00", "5.00"],
        "levels": [1, 2, 3, 5, 10],
        "defaultSize": "1.00",
        "defaultLevel": 1,
    },
    "strips": {
        "base": [
            ["demo_Q", "demo_A", "demo_Y", "demo_Q", "demo_B", "demo_K", "demo_P", "demo_D", "demo_Scatter", "demo_J"] * 5
            for _ in range(6)
        ],
        "free": [
            ["demo_Q", "demo_A", "demo_Y", "demo_Q", "demo_B", "demo_K", "demo_P", "demo_D", "demo_J", "demo_B"] * 5
            for _ in range(6)
        ],
    },
}


def now_ms() -> int:
    return int(time.time() * 1000)


def now_rfc3339() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def parse_minor(amount_str: str) -> int:
    """将 '20.00' 转为分整数 2000，禁止浮点误差。"""
    s = amount_str.strip()
    if not re.match(r"^\d+(\.\d{1,2})?$", s):
        raise ValueError(f"invalid amount: {amount_str}")
    if "." in s:
        whole, frac = s.split(".", 1)
        frac = frac.ljust(2, "0")
    else:
        whole, frac = s, "00"
    return int(whole) * 100 + int(frac)


def format_minor(minor: int) -> str:
    sign = "-" if minor < 0 else ""
    v = abs(minor)
    return f"{sign}{v // 100}.{v % 100:02d}"


def load_game_config(rel_path: str, fallback: Dict[str, Any]) -> Tuple[Dict[str, Any], str]:
    full = os.path.join(DPLAY_ROOT, rel_path)
    if os.path.isfile(full):
        try:
            with open(full, "r", encoding="utf-8") as f:
                return json.load(f), full
        except Exception:
            pass
    return copy.deepcopy(fallback), "embedded-fallback"


def build_skus(prefix: str, base: int, bets_cfg: Dict[str, Any]) -> List[Dict[str, Any]]:
    sizes = bets_cfg.get("sizes", ["0.05", "0.10", "0.20", "0.50", "1.00", "2.00", "5.00"])
    levels = bets_cfg.get("levels", [1, 2, 3, 5, 10])
    default_size = bets_cfg.get("defaultSize", "1.00")
    default_level = bets_cfg.get("defaultLevel", 1)
    skus: List[Dict[str, Any]] = []
    for size_str in sizes:
        size_minor = parse_minor(size_str)
        for level in levels:
            total_minor = base * size_minor * int(level)
            item: Dict[str, Any] = {
                "sku": f"{prefix}NormalSize{size_minor}Level{level}",
                "mode": "normal",
                "total": format_minor(total_minor),
                "enabled": True,
                "spec": {
                    "bet_size": format_minor(size_minor),
                    "bet_level": int(level),
                    "base": base,
                },
            }
            if size_str == default_size and int(level) == int(default_level):
                item["default"] = True
            skus.append(item)
    return skus


def weighted_pick(rng: random.Random, weights: List[Tuple[str, int]]) -> str:
    total = sum(w for _, w in weights)
    r = rng.randrange(total)
    acc = 0
    for sym, w in weights:
        acc += w
        if r < acc:
            return sym
    return weights[-1][0]


class MockEngine:
    """线程安全的 DPlay 离线仿真后端。"""

    def __init__(self, seed: Optional[int] = None) -> None:
        self._lock = threading.RLock()
        self._rng = random.Random(seed)
        self.voyage_cfg, self.voyage_cfg_source = load_game_config(
            "dplay-svc/dplay-games/dplay-royale/configs/config.json", FALLBACK_VOYAGE_CONFIG
        )
        self.cruise_cfg, self.cruise_cfg_source = load_game_config(
            "dplay-svc/dplay-games/dplay-cruise/configs/config.json", FALLBACK_CRUISE_CONFIG
        )
        self.voyage_skus = build_skus("voyage", 20, self.voyage_cfg["bets"])
        self.cruise_skus = build_skus("cruise", 1, self.cruise_cfg["bets"])
        self.voyage_sku_map = {s["sku"]: s for s in self.voyage_skus}
        self.cruise_sku_map = {s["sku"]: s for s in self.cruise_skus}
        self.reset_state()

    def reset_state(self) -> None:
        with self._lock:
            self.members: Dict[int, Dict[str, Any]] = {
                1: {"member_id": 1, "member": "demo001", "merchant": "demo", "currency": "SC", "balance_minor": 1000000, "status": "active", "password": "demo-password"},
                2: {"member_id": 2, "member": "demo002", "merchant": "demo", "currency": "SC", "balance_minor": 1000000, "status": "active", "password": "demo-password"},
                3: {"member_id": 3, "member": "demo003", "merchant": "demo", "currency": "SC", "balance_minor": 1000000, "status": "active", "password": "demo-password"},
                4: {"member_id": 4, "member": "poor001", "merchant": "demo", "currency": "SC", "balance_minor": 1000, "status": "active", "password": "demo-password"},
                5: {"member_id": 5, "member": "gold001", "merchant": "demo", "currency": "GC", "balance_minor": 1000000, "status": "active", "password": "demo-password"},
            }
            self.tokens: Dict[str, int] = {
                "demo-token-001": 1,
                "demo-token-poor": 4,
                "demo-token-gc": 5,
            }
            self.next_order_seq = 1
            self.orders_by_id: Dict[str, Dict[str, Any]] = {}
            self.settled_orders: List[Dict[str, Any]] = []  # newest appended at end
            self.details_by_order: Dict[str, List[Dict[str, Any]]] = {}
            # 幂等记录: (member_id, game_code, client_order_id) -> {"sku": ..., "reply": ...}
            self.idempotency: Dict[Tuple[int, str, str], Dict[str, Any]] = {}
            # cruise 在途免费局: member_id -> state dict
            self.cruise_free_spins: Dict[int, Dict[str, Any]] = {}
            # 下一次手动触发的演示剧本: None | "big_cascade" | "free_spin" | "capped" | "no_win"
            self.next_scenario: Optional[str] = None
            # 充值幂等记录
            self.add_requests: Dict[str, int] = {}

    # ------------------------------------------------------------------
    # 鉴权与响应外壳
    # ------------------------------------------------------------------
    @staticmethod
    def ok(data: Any = None, status: int = 200) -> Tuple[int, Dict[str, Any]]:
        body: Dict[str, Any] = {"code": "ok", "msg": "ok", "timestamp": now_ms()}
        if data is not None:
            body["data"] = data
        return status, body

    @staticmethod
    def fail(status: int, code: str, msg: str) -> Tuple[int, Dict[str, Any]]:
        return status, {"code": code, "msg": msg, "timestamp": now_ms()}

    def authenticate(self, headers: Dict[str, str], query: Dict[str, List[str]]) -> Tuple[Optional[Dict[str, Any]], Optional[Tuple[int, Dict[str, Any]]]]:
        norm_headers = {k.lower(): v for k, v in headers.items()}
        q_tokens = query.get("access_token", [])
        if len(q_tokens) > 1:
            return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")
        q_tok = q_tokens[0].strip() if q_tokens else ""
        auth_hdr = norm_headers.get("authorization", "").strip()
        h_tok = ""
        if auth_hdr:
            if not auth_hdr.lower().startswith("bearer "):
                return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")
            h_tok = auth_hdr[7:].strip()
        if q_tok and h_tok and q_tok != h_tok:
            return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")
        tok = q_tok or h_tok
        if tok:
            member_id = self.tokens.get(tok)
            if member_id is None:
                # 离线演示模式下允许任意 demo-* 或 lobby-* token 自动绑定 demo001，方便测试大厅承接页
                if tok.startswith(("demo-", "lobby-", "mock-")):
                    self.tokens[tok] = 1
                    member_id = 1
                else:
                    return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")
            m = self.members.get(member_id)
            if not m or m["status"] != "active":
                return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")
            return m, None

        dev_id = norm_headers.get("x-dplay-member-id", "").strip()
        if dev_id:
            try:
                mid = int(dev_id)
            except ValueError:
                return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")
            m = self.members.get(mid)
            if not m:
                return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")
            return m, None
        return None, self.fail(401, "unauthorized", "登录已失效，请重新登录")

    # ------------------------------------------------------------------
    # 公共接口与账号登录/充值
    # ------------------------------------------------------------------
    def handle_lobby_games(self) -> Tuple[int, Dict[str, Any]]:
        return self.ok({
            "items": [
                {
                    "game_code": VOYAGE_CODE,
                    "game_name": "voyage",
                    "game_type": "cascade",
                },
                {
                    "game_code": CRUISE_CODE,
                    "game_name": "cruise",
                    "game_type": "cascade",
                },
            ]
        })

    def handle_login(self, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            member_name = str(body.get("member", "")).strip()
            merchant = str(body.get("merchant", "demo")).strip() or "demo"
            target = None
            for m in self.members.values():
                if m["member"] == member_name and m["merchant"] == merchant:
                    target = m
                    break
            if not target:
                return self.fail(401, "unauthorized", "账号或密码错误")
            tok = "mock-" + secrets.token_urlsafe(24)
            self.tokens[tok] = target["member_id"]
            return self.ok({"access_token": tok, "member": target["member"], "currency": target["currency"]})

    def handle_register(self, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            member_name = str(body.get("member", "")).strip()
            merchant = str(body.get("merchant", "demo")).strip() or "demo"
            password = str(body.get("password", "")).strip()
            currency = str(body.get("currency", "SC")).strip().upper() or "SC"
            if len(member_name) < 4 or len(member_name) > 20 or len(password) < 6 or currency not in ("SC", "GC"):
                return self.fail(400, "invalid_request", "注册参数不合法（用户名 4~20 位、密码 ≥6 位、币种 SC/GC）")
            for m in self.members.values():
                if m["member"] == member_name and m["merchant"] == merchant:
                    return self.fail(409, "member_exists", "该会员账号已存在")
            new_id = max(self.members.keys(), default=0) + 1
            self.members[new_id] = {
                "member_id": new_id,
                "member": member_name,
                "merchant": merchant,
                "currency": currency,
                "balance_minor": 1000000,
                "status": "active",
            }
            return self.ok({
                "member_id": new_id,
                "member": member_name,
                "merchant": merchant,
                "currency": currency,
                "balance": "10000.00",
            })

    def handle_refresh(self, member: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            tok = "mock-" + secrets.token_urlsafe(24)
            self.tokens[tok] = member["member_id"]
            return self.ok({"access_token": tok, "member": member["member"], "currency": member["currency"]})

    def handle_member_adjust(self, member: Dict[str, Any], action: str, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            req_id = str(body.get("request_id", f"adj-{now_ms()}")).strip()
            if not req_id:
                return self.fail(400, "invalid_request", "request_id 不能为空")
            if req_id in self.add_requests:
                return self.ok({
                    "member_id": member["member_id"],
                    "balance": format_minor(self.add_requests[req_id]),
                    "request_id": req_id,
                })
            if action == "del-all":
                delta = -member["balance_minor"]
                if delta == 0:
                    return self.fail(400, "insufficient_balance", "余额已为 0.00，无可下分金额")
                member["balance_minor"] = 0
            else:
                try:
                    amount_minor = parse_minor(str(body.get("amount", "0")))
                except Exception:
                    return self.fail(400, "bad_request", "金额格式非法")
                if amount_minor <= 0:
                    return self.fail(400, "bad_request", "变动金额必须大于 0")
                if action == "add":
                    member["balance_minor"] += amount_minor
                elif action == "del":
                    if member["balance_minor"] < amount_minor:
                        return self.fail(402, "insufficient_balance", "余额不足，无法下分")
                    member["balance_minor"] -= amount_minor
                else:
                    return self.fail(404, "not_found", "未知资金操作")
            self.add_requests[req_id] = member["balance_minor"]
            return self.ok({
                "member_id": member["member_id"],
                "balance": format_minor(member["balance_minor"]),
                "request_id": req_id,
            })

    def handle_account_add(self, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            try:
                member_id = int(body.get("member_id", 1))
                amount_minor = parse_minor(str(body.get("amount", "1000.00")))
                req_id = str(body.get("request_id", f"add-{now_ms()}"))
            except Exception:
                return self.fail(400, "invalid_request", "请求参数错误")
            m = self.members.get(member_id)
            if not m:
                return self.fail(404, "not_found", "会员不存在")
            if req_id not in self.add_requests:
                m["balance_minor"] += amount_minor
                self.add_requests[req_id] = m["balance_minor"]
            return self.ok({
                "member_id": m["member_id"],
                "balance": format_minor(m["balance_minor"]),
                "request_id": req_id,
            })

    def handle_member_account(self, member: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            return self.ok({
                "member_id": member["member_id"],
                "member": member["member"],
                "merchant": member["merchant"],
                "currency": member["currency"],
                "balance": format_minor(member["balance_minor"]),
                "status": member["status"],
            })

    def handle_set_scenario(self, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            action = str(body.get("scenario", "")).strip()
            if action == "reset":
                self.reset_state()
                return self.ok({"scenario": None, "reset": True})
            if action in ("", "random"):
                self.next_scenario = None
            elif action in ("big_cascade", "free_spin", "capped", "no_win"):
                self.next_scenario = action
            else:
                return self.fail(400, "invalid_request", f"unknown scenario: {action}")
            return self.ok({"scenario": self.next_scenario})

    # ------------------------------------------------------------------
    # /enter 与 /leave
    # ------------------------------------------------------------------
    def handle_enter(self, game_code: str, member: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        with self._lock:
            if game_code == VOYAGE_CODE:
                cfg = self.voyage_cfg
                top_init = ["#"] + list(cfg["top"]["initial"]) + ["#"]
                return self.ok({
                    "game_code": VOYAGE_CODE,
                    "game_name": "voyage",
                    "game_type": "cascade",
                    "config_version": cfg["version"],
                    "rules_version": cfg["rule"]["version"],
                    "layout": {
                        "rows": cfg["rows"],
                        "cols": cfg["reels"],
                        "top_board": {
                            "first_col": cfg["top"]["firstReel"],
                            "length": cfg["top"]["length"],
                        },
                    },
                    "initial_board": {
                        "top_board": top_init,
                        "mid_board": copy.deepcopy(cfg["initialBoard"]),
                    },
                    "symbols": [{"id": s["id"], "kind": s["kind"]} for s in cfg["symbols"]],
                    "sku": copy.deepcopy(self.voyage_skus),
                    "rules": {
                        "evaluator": cfg["rule"]["evaluator"],
                        "min_match": cfg["rule"]["minMatch"],
                        "max_ways": 10000,
                        "ladder": list(cfg["rule"]["ladder"]),
                        "paytable": copy.deepcopy(cfg["rule"]["paytable"]),
                    },
                })

            if game_code == CRUISE_CODE:
                cfg = self.cruise_cfg
                data: Dict[str, Any] = {
                    "game_code": CRUISE_CODE,
                    "game_name": "cruise",
                    "game_type": "cascade",
                    "config_version": cfg["version"],
                    "rules_version": cfg["rule"]["version"],
                    "layout": {"rows": cfg["rows"], "cols": cfg["reels"]},
                    "initial_board": {
                        "mid_board": copy.deepcopy(cfg["initialBoard"]),
                    },
                    "symbols": [{"id": s["id"], "kind": s["kind"]} for s in cfg["symbols"]],
                    "sku": copy.deepcopy(self.cruise_skus),
                    "rules": {
                        "evaluator": cfg["rule"]["evaluator"],
                        "min_match": cfg["rule"]["minMatch"],
                        "max_ways": 4096,
                        "ladder": list(cfg["rule"]["ladder"]),
                        "max_win_multiplier": int(cfg["rule"].get("maxWin", 25000000) // 10000),
                        "paytable_scale": 10000,
                        "paytable": copy.deepcopy(cfg["rule"]["paytable"]),
                    },
                }
                fs = self.cruise_free_spins.get(member["member_id"])
                if fs and fs["remaining_spins"] > 0:
                    data["free_spin"] = {
                        "active": True,
                        "order_id": fs["order_id"],
                        "sku": fs["sku"],
                        "total_spins": fs["total_spins"],
                        "remaining_spins": fs["remaining_spins"],
                        "completed_spins": fs["completed_spins"],
                        "base_win": format_minor(fs["base_win_minor"]),
                        "free_win": format_minor(fs["free_win_minor"]),
                        "total_win": format_minor(fs["base_win_minor"] + fs["free_win_minor"]),
                        "last_board": {"mid_board": copy.deepcopy(fs["last_board"])},
                    }
                return self.ok(data)

            return self.fail(404, "not_found", "游戏不存在或未开放")

    def handle_leave(self, game_code: str, member: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        if game_code not in (VOYAGE_CODE, CRUISE_CODE):
            return self.fail(404, "not_found", "游戏不存在或未开放")
        # 严格遵循契约：不撤销 token，不改动余额，不清免费旋转状态
        return self.ok(None)

    # ------------------------------------------------------------------
    # /spin 入口（严格校验未知字段、幂等与冲突）
    # ------------------------------------------------------------------
    def handle_spin(self, game_code: str, member: Dict[str, Any], body: Any) -> Tuple[int, Dict[str, Any]]:
        if game_code not in (VOYAGE_CODE, CRUISE_CODE):
            return self.fail(404, "not_found", "游戏不存在或未开放")
        if not isinstance(body, dict):
            return self.fail(400, "invalid_request", "请求体必须为 JSON 对象")
        unknown = set(body.keys()) - {"order_id", "sku"}
        if unknown:
            return self.fail(400, "invalid_request", f"请求体包含未知字段: {', '.join(sorted(unknown))}")
        client_order_id = body.get("order_id")
        sku_code = body.get("sku")
        if not isinstance(client_order_id, str) or not ORDER_ID_RE.match(client_order_id):
            return self.fail(400, "invalid_request", "order_id 格式非法（须为 1~40 位字母/数字/_/-）")
        if not isinstance(sku_code, str) or not sku_code.strip():
            return self.fail(400, "invalid_bet", "下注规格 sku 不能为空")

        with self._lock:
            if member["status"] != "active":
                return self.fail(403, "account_disabled", "账户状态异常")
            if game_code == VOYAGE_CODE:
                return self._spin_voyage(member, client_order_id, sku_code)
            return self._spin_cruise(member, client_order_id, sku_code)

    # ------------------------------------------------------------------
    # Voyage (4x6 + top 4) 仿真算法
    # ------------------------------------------------------------------
    def _voyage_col_weights(self, col: int) -> List[Tuple[str, int]]:
        wmap = self.voyage_cfg["weights"]
        return [(sym, int(arr[col])) for sym, arr in wmap.items() if int(arr[col]) > 0]

    def _voyage_top_weights(self) -> List[Tuple[str, int]]:
        wmap = self.voyage_cfg["top"]["weights"]
        return [(sym, int(w)) for sym, w in wmap.items() if int(w) > 0]

    def _voyage_initial_board(self, scenario: Optional[str]) -> Tuple[List[str], List[List[str]]]:
        if scenario == "big_cascade":
            top_board = ["#", "W", "H1", "A", "H2", "#"]
            mid_board = [
                ["H1", "H2", "H1", "H1", "Q", "K"],
                ["H2", "H1", "K", "H2", "J", "T"],
                ["H1", "Q", "H1", "T", "H2", "N"],
                ["N", "N", "N", "A", "J", "H3"],
            ]
            return top_board, mid_board
        if scenario == "no_win":
            top_board = ["#", "H5", "A", "K", "Q", "#"]
            mid_board = [
                ["H1", "H2", "H3", "H4", "H5", "A"],
                ["K", "Q", "J", "T", "N", "H1"],
                ["H3", "H4", "H5", "A", "K", "Q"],
                ["T", "N", "H1", "H2", "H3", "H4"],
            ]
            return top_board, mid_board

        top_w = self._voyage_top_weights()
        top_board = ["#"] + [weighted_pick(self._rng, top_w) for _ in range(4)] + ["#"]
        mid_board = [["" for _ in range(6)] for _ in range(4)]
        for col in range(6):
            cw = self._voyage_col_weights(col)
            for row in range(4):
                mid_board[row][col] = weighted_pick(self._rng, cw)
        return top_board, mid_board

    def _spin_voyage(self, member: Dict[str, Any], client_order_id: str, sku_code: str) -> Tuple[int, Dict[str, Any]]:
        idem_key = (member["member_id"], VOYAGE_CODE, client_order_id)
        if idem_key in self.idempotency:
            rec = self.idempotency[idem_key]
            if rec["sku"] != sku_code:
                return self.fail(409, "order_conflict", "同一 order_id 不允许更换不同 sku 重试")
            return self.ok(copy.deepcopy(rec["reply"]))

        sku_obj = self.voyage_sku_map.get(sku_code)
        if not sku_obj or not sku_obj.get("enabled"):
            return self.fail(400, "invalid_bet", "无效或已下架的下注规格 sku")

        bet_minor = parse_minor(sku_obj["total"])
        if member["balance_minor"] < bet_minor:
            return self.fail(402, "insufficient_balance", "余额不足")

        unit_minor = parse_minor(sku_obj["spec"]["bet_size"]) * int(sku_obj["spec"]["bet_level"])
        paytable = self.voyage_cfg["rule"]["paytable"]
        min_match = int(self.voyage_cfg["rule"]["minMatch"])

        scenario = self.next_scenario
        self.next_scenario = None
        top_board, mid_board = self._voyage_initial_board(scenario)
        initial_top = list(top_board)
        initial_mid = copy.deepcopy(mid_board)

        cascades_view: List[Dict[str, Any]] = []
        cascades_snap: List[Dict[str, Any]] = []
        total_win_minor = 0
        total_win_coins = 0

        for step_idx in range(30):
            board_before_top = list(top_board)
            board_before_mid = copy.deepcopy(mid_board)

            # 评估每个普通符号（可由 W 替代）
            wins_view: List[Dict[str, Any]] = []
            wins_snap: List[Dict[str, Any]] = []
            removed_mid_set = set()
            removed_top_set = set()

            for sym_id, pays in paytable.items():
                col_mid_cells: List[List[Tuple[int, int]]] = []
                col_top_hits: List[bool] = []
                matched_cols = 0
                for col in range(6):
                    m_cells = [(r, col) for r in range(4) if mid_board[r][col] in (sym_id, "W")]
                    t_hit = (1 <= col <= 4) and (top_board[col] in (sym_id, "W"))
                    if len(m_cells) + (1 if t_hit else 0) > 0:
                        matched_cols += 1
                        col_mid_cells.append(m_cells)
                        col_top_hits.append(t_hit)
                    else:
                        break
                if matched_cols < min_match:
                    continue
                # 纯 W 连线不计奖：至少含有一个真实的 sym_id
                has_real = any(
                    mid_board[r][c] == sym_id for cells in col_mid_cells for (r, c) in cells
                ) or any(
                    col_top_hits[c] and top_board[c] == sym_id for c in range(matched_cols)
                )
                if not has_real:
                    continue
                odds = int(pays.get(str(matched_cols), 0))
                if odds <= 0:
                    continue
                col_counts = [len(col_mid_cells[c]) + (1 if col_top_hits[c] else 0) for c in range(matched_cols)]
                ways = 1
                for cc in col_counts:
                    ways *= cc
                pay_coins = odds * ways
                pay_minor = pay_coins * unit_minor

                cells_list = [{"row": r, "col": c} for cells in col_mid_cells for (r, c) in cells]
                top_cells_list = [c for c in range(matched_cols) if col_top_hits[c]]
                for (r, c) in [(x["row"], x["col"]) for x in cells_list]:
                    removed_mid_set.add((r, c))
                for c in top_cells_list:
                    removed_top_set.add(c)

                wins_view.append({
                    "symbol": sym_id,
                    "count": matched_cols,
                    "ways": ways,
                    "col_counts": col_counts,
                    "odds": odds,
                    "pay_coins": pay_coins,
                    "cells": cells_list,
                    "top_cells": top_cells_list,
                    "pay": format_minor(pay_minor),
                })
                wins_snap.append({
                    "symbol": sym_id,
                    "count": matched_cols,
                    "ways": ways,
                    "odds": odds,
                    "cells": cells_list,
                    "top_cells": top_cells_list,
                    "pay": pay_coins,
                })

            if not wins_view:
                break

            step_win_coins = sum(w["pay_coins"] for w in wins_view)
            step_win_minor = sum(parse_minor(w["pay"]) for w in wins_view)
            total_win_coins += step_win_coins
            total_win_minor += step_win_minor

            removed_mid = [{"row": r, "col": c} for (r, c) in sorted(removed_mid_set, key=lambda x: (x[1], x[0]))]
            top_removed = sorted(removed_top_set)

            # 中间主盘面下落与顶部补入
            moves: List[Dict[str, Any]] = []
            placed: List[Dict[str, Any]] = []
            for col in range(6):
                survivors = [(r, mid_board[r][col]) for r in range(4) if (r, col) not in removed_mid_set]
                missing = 4 - len(survivors)
                cw = self._voyage_col_weights(col)
                new_syms = [weighted_pick(self._rng, cw) for _ in range(missing)]
                for idx_new, sym in enumerate(new_syms):
                    mid_board[idx_new][col] = sym
                    placed.append({"cell": {"row": idx_new, "col": col}, "symbol": sym})
                for idx_surv, (old_r, sym) in enumerate(survivors):
                    new_r = missing + idx_surv
                    mid_board[new_r][col] = sym
                    if old_r != new_r:
                        moves.append({"from": {"row": old_r, "col": col}, "to": {"row": new_r, "col": col}})

            # 顶部盘面左推与右侧补入
            top_moves: List[Dict[str, Any]] = []
            top_placed: List[Dict[str, Any]] = []
            if top_removed:
                top_survivors = [(c, top_board[c]) for c in range(1, 5) if c not in removed_top_set]
                tw = self._voyage_top_weights()
                for idx_t, (old_c, sym) in enumerate(top_survivors):
                    new_c = 1 + idx_t
                    top_board[new_c] = sym
                    if old_c != new_c:
                        top_moves.append({"from": old_c, "to": new_c})
                for new_c in range(1 + len(top_survivors), 5):
                    sym = weighted_pick(self._rng, tw)
                    top_board[new_c] = sym
                    top_placed.append({"col": new_c, "symbol": sym})

            cascades_view.append({
                "index": step_idx,
                "wins": wins_view,
                "multiplier": 1,
                "win": format_minor(step_win_minor),
                "removed": removed_mid,
                "top_removed": top_removed,
                "moves": moves,
                "top_moves": top_moves,
                "placed": placed,
                "top_placed": top_placed,
            })
            cascades_snap.append({
                "index": step_idx,
                "board": {"top_board": board_before_top, "mid_board": board_before_mid},
                "wins": wins_snap,
                "multiplier": 1,
                "win": step_win_coins,
                "removed": removed_mid,
                "top_removed": top_removed,
                "moves": moves,
                "top_moves": top_moves,
                "placed": placed,
                "top_placed": top_placed,
                "after": {"top_board": list(top_board), "mid_board": copy.deepcopy(mid_board)},
            })

        # 账务结算
        balance_before_minor = member["balance_minor"]
        member["balance_minor"] = member["balance_minor"] - bet_minor + total_win_minor
        server_order_id = f"R{member['member_id']}-{client_order_id}"
        ts_str = now_rfc3339()
        order_seq_id = self.next_order_seq
        self.next_order_seq += 1

        reply = {
            "game_code": VOYAGE_CODE,
            "order_id": server_order_id,
            "currency": member["currency"],
            "sku": sku_code,
            "win": format_minor(total_win_minor),
            "balance": format_minor(member["balance_minor"]),
            "spin": {
                "initial": {"top_board": initial_top, "mid_board": initial_mid},
                "cascades": cascades_view,
                "final": {"top_board": list(top_board), "mid_board": copy.deepcopy(mid_board)},
            },
        }

        order_record = {
            "_seq_id": order_seq_id,
            "_member_id": member["member_id"],
            "_created_ts": int(time.time()),
            "order_id": server_order_id,
            "game_id": 10,
            "game_name": "voyage",
            "bet_type": "spin",
            "currency": member["currency"],
            "bet_amount": format_minor(bet_minor),
            "win": format_minor(total_win_minor),
            "status": "settled",
            "created_at": ts_str,
            "settled_at": ts_str,
        }
        self.orders_by_id[server_order_id] = order_record
        self.settled_orders.append(order_record)
        self.details_by_order[server_order_id] = [{
            "seq": 1,
            "snapshot_type": "cascade",
            "snapshot_version": 1,
            "config_version": self.voyage_cfg["version"],
            "settlement_type": "draw",
            "win": format_minor(total_win_minor),
            "settlement_count": 0,
            "cascade_count": len(cascades_snap),
            "created_at": ts_str,
            "snapshot": {
                "seed": str(self._rng.getrandbits(64)),
                "configVersion": self.voyage_cfg["version"],
                "rulesVersion": self.voyage_cfg["rule"]["version"],
                "bet": {
                    "base": sku_obj["spec"]["base"],
                    "size": sku_obj["spec"]["bet_size"],
                    "level": sku_obj["spec"]["bet_level"],
                    "total": sku_obj["total"],
                },
                "winCoins": total_win_coins,
                "win": format_minor(total_win_minor),
                "balanceBefore": format_minor(balance_before_minor),
                "balanceAfter": format_minor(member["balance_minor"]),
                "spin": {
                    "attempts": 1,
                    "initial": {"top_board": initial_top, "mid_board": initial_mid},
                    "cascades": cascades_snap,
                    "final": {"top_board": list(top_board), "mid_board": copy.deepcopy(mid_board)},
                    "win": total_win_coins,
                    "scatters": 0,
                },
            },
        }]
        self.idempotency[idem_key] = {"sku": sku_code, "reply": copy.deepcopy(reply)}
        return self.ok(reply)

    # ------------------------------------------------------------------
    # Cruise (4x6 实体轴带 + 2500x封顶 + 逐转免费旋转) 仿真算法
    # ------------------------------------------------------------------
    def _cruise_run_single_spin(
        self, mode: str, bet_minor: int, scenario: Optional[str]
    ) -> Dict[str, Any]:
        cfg = self.cruise_cfg
        strips = cfg["strips"]["free" if mode == "free" else "base"]
        paytable = cfg["rule"]["paytable"]
        min_match = int(cfg["rule"]["minMatch"])
        max_win_units = int(cfg["rule"].get("maxWin", 25000000))  # 2500 * 10000
        cap_minor = (bet_minor * max_win_units) // 10000

        stops = [self._rng.randrange(len(strips[c])) for c in range(6)]
        refill_cursors = [stops[c] for c in range(6)]

        def make_board_from_stops() -> List[List[str]]:
            board = [["" for _ in range(6)] for _ in range(4)]
            for c in range(6):
                st = strips[c]
                n = len(st)
                for r in range(4):
                    board[r][c] = st[(stops[c] + r) % n]
            return board

        if scenario == "free_spin" and mode == "base":
            mid_board = [
                ["demo_Scatter", "demo_A", "demo_Scatter", "demo_Q", "demo_Scatter", "demo_K"],
                ["demo_A", "demo_A", "demo_A", "demo_P", "demo_Y", "demo_B"],
                ["demo_Q", "demo_Scatter", "demo_K", "demo_J", "demo_D", "demo_Q"],
                ["demo_B", "demo_P", "demo_Y", "demo_K", "demo_A", "demo_J"],
            ]
        elif scenario == "big_cascade":
            mid_board = [
                ["demo_B", "demo_B", "demo_B", "demo_B", "demo_Y", "demo_K"],
                ["demo_A", "demo_A", "demo_A", "demo_A", "demo_Q", "demo_J"],
                ["demo_Q", "demo_D", "demo_Q", "demo_P", "demo_K", "demo_A"],
                ["demo_Y", "demo_P", "demo_Y", "demo_K", "demo_J", "demo_Q"],
            ]
        elif scenario == "capped":
            # 6 列全满 demo_D: 4^6 = 4096 路 × 20x = 81920x > 2500x，必触发单转 2500x 封顶停盘！
            mid_board = [["demo_D" for _ in range(6)] for _ in range(4)]
        elif scenario == "no_win":
            mid_board = [
                ["demo_A", "demo_K", "demo_Q", "demo_J", "demo_P", "demo_Y"],
                ["demo_B", "demo_D", "demo_A", "demo_K", "demo_Q", "demo_J"],
                ["demo_P", "demo_Y", "demo_B", "demo_D", "demo_A", "demo_K"],
                ["demo_Q", "demo_J", "demo_P", "demo_Y", "demo_B", "demo_D"],
            ]
        else:
            mid_board = make_board_from_stops()

        initial_mid = copy.deepcopy(mid_board)
        cascades_view: List[Dict[str, Any]] = []
        cascades_snap: List[Dict[str, Any]] = []
        acc_win_minor = 0
        acc_win_coins = 0
        capped = False

        for step_idx in range(30):
            board_before = copy.deepcopy(mid_board)
            wins_view: List[Dict[str, Any]] = []
            wins_snap: List[Dict[str, Any]] = []
            removed_set = set()

            for sym_id, pays in paytable.items():
                col_cells: List[List[Tuple[int, int]]] = []
                matched_cols = 0
                for col in range(6):
                    cells = [(r, col) for r in range(4) if mid_board[r][col] == sym_id]
                    if cells:
                        matched_cols += 1
                        col_cells.append(cells)
                    else:
                        break
                if matched_cols < min_match:
                    continue
                odds = int(pays.get(str(matched_cols), 0))
                if odds <= 0:
                    continue
                col_counts = [len(col_cells[c]) for c in range(matched_cols)]
                ways = 1
                for cc in col_counts:
                    ways *= cc
                pay_coins = odds * ways
                pay_minor = (bet_minor * pay_coins) // 10000
                cells_list = [{"row": r, "col": c} for cs in col_cells for (r, c) in cs]
                for (r, c) in [(x["row"], x["col"]) for x in cells_list]:
                    removed_set.add((r, c))

                wins_view.append({
                    "symbol": sym_id,
                    "count": matched_cols,
                    "ways": ways,
                    "col_counts": col_counts,
                    "odds": odds,
                    "pay_coins": pay_coins,
                    "cells": cells_list,
                    "top_cells": [],
                    "pay": format_minor(pay_minor),
                })
                wins_snap.append({
                    "symbol": sym_id,
                    "count": matched_cols,
                    "ways": ways,
                    "odds": odds,
                    "cells": cells_list,
                    "top_cells": [],
                    "pay": pay_coins,
                })

            if not wins_view:
                break

            step_coins_raw = sum(w["pay_coins"] for w in wins_view)
            step_minor_raw = sum(parse_minor(w["pay"]) for w in wins_view)

            if acc_win_minor + step_minor_raw >= cap_minor or acc_win_coins + step_coins_raw >= max_win_units:
                # 触发 2500x 单转封顶停盘：裁切本轮奖金，不消除、不补落，保留停盘盘面
                remain_minor = max(0, cap_minor - acc_win_minor)
                remain_coins = max(0, max_win_units - acc_win_coins)
                acc_win_minor += remain_minor
                acc_win_coins += remain_coins
                capped = True
                cascades_view.append({
                    "index": step_idx,
                    "wins": wins_view,
                    "multiplier": 1,
                    "win": format_minor(remain_minor),
                    "removed": [],
                    "top_removed": [],
                    "moves": [],
                    "top_moves": [],
                    "placed": [],
                    "top_placed": [],
                })
                cascades_snap.append({
                    "index": step_idx,
                    "board": {"mid_board": board_before},
                    "wins": wins_snap,
                    "multiplier": 1,
                    "win": remain_coins,
                    "removed": [],
                    "top_removed": [],
                    "moves": [],
                    "top_moves": [],
                    "placed": [],
                    "top_placed": [],
                    "after": {"mid_board": copy.deepcopy(mid_board)},
                })
                break

            acc_win_minor += step_minor_raw
            acc_win_coins += step_coins_raw
            removed_list = [{"row": r, "col": c} for (r, c) in sorted(removed_set, key=lambda x: (x[1], x[0]))]

            moves: List[Dict[str, Any]] = []
            placed: List[Dict[str, Any]] = []
            for col in range(6):
                survivors = [(r, mid_board[r][col]) for r in range(4) if (r, col) not in removed_set]
                missing = 4 - len(survivors)
                st = strips[col]
                n = len(st)
                # 沿实体轴带逆序循环补位
                new_syms_top_to_bot: List[str] = []
                for _ in range(missing):
                    refill_cursors[col] = (refill_cursors[col] - 1) % n
                    new_syms_top_to_bot.insert(0, st[refill_cursors[col]])
                for idx_new, sym in enumerate(new_syms_top_to_bot):
                    mid_board[idx_new][col] = sym
                    placed.append({"cell": {"row": idx_new, "col": col}, "symbol": sym})
                for idx_surv, (old_r, sym) in enumerate(survivors):
                    new_r = missing + idx_surv
                    mid_board[new_r][col] = sym
                    if old_r != new_r:
                        moves.append({"from": {"row": old_r, "col": col}, "to": {"row": new_r, "col": col}})

            cascades_view.append({
                "index": step_idx,
                "wins": wins_view,
                "multiplier": 1,
                "win": format_minor(step_minor_raw),
                "removed": removed_list,
                "top_removed": [],
                "moves": moves,
                "top_moves": [],
                "placed": placed,
                "top_placed": [],
            })
            cascades_snap.append({
                "index": step_idx,
                "board": {"mid_board": board_before},
                "wins": wins_snap,
                "multiplier": 1,
                "win": step_coins_raw,
                "removed": removed_list,
                "top_removed": [],
                "moves": moves,
                "top_moves": [],
                "placed": placed,
                "top_placed": [],
                "after": {"mid_board": copy.deepcopy(mid_board)},
            })

        scatters = 0
        if mode == "base":
            scatters = sum(1 for r in range(4) for c in range(6) if mid_board[r][c] == "demo_Scatter")

        return {
            "initial": initial_mid,
            "final": copy.deepcopy(mid_board),
            "cascades_view": cascades_view,
            "cascades_snap": cascades_snap,
            "win_minor": acc_win_minor,
            "win_coins": acc_win_coins,
            "capped": capped,
            "scatters": scatters,
        }

    def _spin_cruise(self, member: Dict[str, Any], client_order_id: str, sku_code: str) -> Tuple[int, Dict[str, Any]]:
        idem_key = (member["member_id"], CRUISE_CODE, client_order_id)
        if idem_key in self.idempotency:
            rec = self.idempotency[idem_key]
            # 免费转幂等重放允许 sku == "free" 或 锁定 sku
            allowed = rec["allowed_skus"]
            if sku_code not in allowed:
                return self.fail(409, "order_conflict", "同一 order_id 不允许更换不同 sku 重试")
            return self.ok(copy.deepcopy(rec["reply"]))

        active_fs = self.cruise_free_spins.get(member["member_id"])
        scenario = self.next_scenario
        self.next_scenario = None

        # 场景 A：免费旋转进行中
        if active_fs and active_fs["remaining_spins"] > 0:
            locked_sku = active_fs["sku"]
            if sku_code not in ("free", locked_sku):
                return self.fail(400, "invalid_bet", "免费旋转期间锁定原档位，请传 sku: \"free\"")
            sku_obj = self.cruise_sku_map[locked_sku]
            bet_minor = parse_minor(sku_obj["total"])
            res = self._cruise_run_single_spin("free", bet_minor, scenario)

            active_fs["completed_spins"] += 1
            active_fs["remaining_spins"] -= 1
            active_fs["free_win_minor"] += res["win_minor"]
            active_fs["last_board"] = res["final"]
            seq = 1 + active_fs["completed_spins"]
            is_last = active_fs["remaining_spins"] == 0
            total_win_minor = active_fs["base_win_minor"] + active_fs["free_win_minor"]

            balance_before_minor = member["balance_minor"]
            if is_last:
                member["balance_minor"] += total_win_minor

            fs_view = {
                "active": not is_last,
                "order_id": active_fs["order_id"],
                "sku": locked_sku,
                "total_spins": active_fs["total_spins"],
                "remaining_spins": active_fs["remaining_spins"],
                "completed_spins": active_fs["completed_spins"],
                "base_win": format_minor(active_fs["base_win_minor"]),
                "free_win": format_minor(active_fs["free_win_minor"]),
                "total_win": format_minor(total_win_minor),
            }
            reply: Dict[str, Any] = {
                "game_code": CRUISE_CODE,
                "order_id": active_fs["order_id"],
                "mode": "free",
                "seq": seq,
                "currency": member["currency"],
                "sku": locked_sku,
                "win": format_minor(res["win_minor"]),
                "balance": format_minor(member["balance_minor"]),
                "free_spin": fs_view,
                "spin": {
                    "initial": {"mid_board": res["initial"]},
                    "cascades": res["cascades_view"],
                    "final": {"mid_board": res["final"]},
                },
            }
            if res["capped"]:
                reply["capped"] = True

            ts_str = now_rfc3339()
            self.details_by_order[active_fs["order_id"]].append({
                "seq": seq,
                "snapshot_type": "cascade",
                "snapshot_version": 1,
                "config_version": self.cruise_cfg["version"],
                "settlement_type": "free",
                "win": format_minor(res["win_minor"]),
                "settlement_count": 0,
                "cascade_count": len(res["cascades_snap"]),
                "created_at": ts_str,
                "snapshot": {
                    "seed": active_fs["seed"],
                    "mode": "free",
                    "seq": seq,
                    "configVersion": self.cruise_cfg["version"],
                    "rulesVersion": self.cruise_cfg["rule"]["version"],
                    "bet": {
                        "base": 1,
                        "size": sku_obj["spec"]["bet_size"],
                        "level": sku_obj["spec"]["bet_level"],
                        "total": sku_obj["total"],
                        "scale": 10000,
                        "maxWinMultiplier": 2500,
                    },
                    "winCoins": res["win_coins"],
                    "win": format_minor(res["win_minor"]),
                    "balanceBefore": format_minor(balance_before_minor),
                    "balanceAfter": format_minor(member["balance_minor"]),
                    "freeSpin": {
                        "active": not is_last,
                        "orderId": active_fs["order_id"],
                        "sku": locked_sku,
                        "totalSpins": active_fs["total_spins"],
                        "remainingSpins": active_fs["remaining_spins"],
                        "completedSpins": active_fs["completed_spins"],
                        "baseWin": format_minor(active_fs["base_win_minor"]),
                        "freeWin": format_minor(active_fs["free_win_minor"]),
                        "totalWin": format_minor(total_win_minor),
                    },
                    "spin": {
                        "attempts": 1,
                        "initial": {"mid_board": res["initial"]},
                        "cascades": res["cascades_snap"],
                        "final": {"mid_board": res["final"]},
                        "win": res["win_coins"],
                        "scatters": 0,
                        "capped": res["capped"],
                    },
                },
            })

            if is_last:
                parent_order = self.orders_by_id[active_fs["order_id"]]
                parent_order["win"] = format_minor(total_win_minor)
                parent_order["status"] = "settled"
                parent_order["settled_at"] = ts_str
                self.settled_orders.append(parent_order)
                del self.cruise_free_spins[member["member_id"]]

            self.idempotency[idem_key] = {
                "allowed_skus": {"free", locked_sku},
                "reply": copy.deepcopy(reply),
            }
            return self.ok(reply)

        # 场景 B：无进行中免费局 -> 主游戏付费旋转
        if sku_code == "free":
            return self.fail(400, "invalid_bet", "当前没有进行中的免费旋转，请重新拉取 /enter 确认状态")
        sku_obj = self.cruise_sku_map.get(sku_code)
        if not sku_obj or not sku_obj.get("enabled"):
            return self.fail(400, "invalid_bet", "无效或已下架的下注规格 sku")

        bet_minor = parse_minor(sku_obj["total"])
        if member["balance_minor"] < bet_minor:
            return self.fail(402, "insufficient_balance", "余额不足")

        res = self._cruise_run_single_spin("base", bet_minor, scenario)
        fs_cfg = self.cruise_cfg.get("freeSpins", {"scatterThreshold": 4, "initialFreeSpins": 8, "extraSpinsPerScatter": 2})
        threshold = int(fs_cfg.get("scatterThreshold", 4))
        awarded = 0
        if res["scatters"] >= threshold:
            awarded = int(fs_cfg.get("initialFreeSpins", 8)) + (res["scatters"] - threshold) * int(fs_cfg.get("extraSpinsPerScatter", 2))

        server_order_id = f"C{member['member_id']}-{client_order_id}"
        seed_str = str(self._rng.getrandbits(64))
        ts_str = now_rfc3339()
        order_seq_id = self.next_order_seq
        self.next_order_seq += 1

        # 扣款；未触发免费局时立即派奖，触发免费局时暂扣本金待末转合并派奖
        balance_before_minor = member["balance_minor"]
        member["balance_minor"] -= bet_minor
        if awarded == 0:
            member["balance_minor"] += res["win_minor"]

        reply = {
            "game_code": CRUISE_CODE,
            "order_id": server_order_id,
            "mode": "base",
            "seq": 1,
            "currency": member["currency"],
            "sku": sku_code,
            "win": format_minor(res["win_minor"]),
            "balance": format_minor(member["balance_minor"]),
            "spin": {
                "initial": {"mid_board": res["initial"]},
                "cascades": res["cascades_view"],
                "final": {"mid_board": res["final"]},
            },
        }
        if res["capped"]:
            reply["capped"] = True
        if res["scatters"] > 0:
            reply["scatters"] = res["scatters"]

        snap_obj: Dict[str, Any] = {
            "seed": seed_str,
            "mode": "base",
            "seq": 1,
            "configVersion": self.cruise_cfg["version"],
            "rulesVersion": self.cruise_cfg["rule"]["version"],
            "bet": {
                "base": 1,
                "size": sku_obj["spec"]["bet_size"],
                "level": sku_obj["spec"]["bet_level"],
                "total": sku_obj["total"],
                "scale": 10000,
                "maxWinMultiplier": 2500,
            },
            "winCoins": res["win_coins"],
            "win": format_minor(res["win_minor"]),
            "balanceBefore": format_minor(balance_before_minor),
            "balanceAfter": format_minor(member["balance_minor"]),
            "spin": {
                "attempts": 1,
                "initial": {"mid_board": res["initial"]},
                "cascades": res["cascades_snap"],
                "final": {"mid_board": res["final"]},
                "win": res["win_coins"],
                "scatters": res["scatters"],
                "capped": res["capped"],
            },
        }

        order_record: Dict[str, Any] = {
            "_seq_id": order_seq_id,
            "_member_id": member["member_id"],
            "_created_ts": int(time.time()),
            "order_id": server_order_id,
            "game_id": 11,
            "game_name": "cruise",
            "bet_type": "spin",
            "currency": member["currency"],
            "bet_amount": format_minor(bet_minor),
            "win": format_minor(res["win_minor"]),
            "status": "pending" if awarded > 0 else "settled",
            "created_at": ts_str,
        }
        if awarded == 0:
            order_record["settled_at"] = ts_str

        if awarded > 0:
            reply["free_spins_awarded"] = awarded
            reply["free_spin"] = {
                "active": True,
                "order_id": server_order_id,
                "sku": sku_code,
                "total_spins": awarded,
                "remaining_spins": awarded,
                "completed_spins": 0,
                "base_win": format_minor(res["win_minor"]),
                "free_win": "0.00",
                "total_win": format_minor(res["win_minor"]),
            }
            snap_obj["freeSpinsAwarded"] = awarded
            snap_obj["freeSpin"] = {
                "active": True,
                "orderId": server_order_id,
                "sku": sku_code,
                "totalSpins": awarded,
                "remainingSpins": awarded,
                "completedSpins": 0,
                "baseWin": format_minor(res["win_minor"]),
                "freeWin": "0.00",
                "totalWin": format_minor(res["win_minor"]),
            }
            self.cruise_free_spins[member["member_id"]] = {
                "order_id": server_order_id,
                "seed": seed_str,
                "sku": sku_code,
                "total_spins": awarded,
                "remaining_spins": awarded,
                "completed_spins": 0,
                "base_win_minor": res["win_minor"],
                "free_win_minor": 0,
                "last_board": res["final"],
            }
        else:
            self.settled_orders.append(order_record)

        self.orders_by_id[server_order_id] = order_record
        self.details_by_order[server_order_id] = [{
            "seq": 1,
            "snapshot_type": "cascade",
            "snapshot_version": 1,
            "config_version": self.cruise_cfg["version"],
            "settlement_type": "draw",
            "win": format_minor(res["win_minor"]),
            "settlement_count": awarded,
            "cascade_count": len(res["cascades_snap"]),
            "created_at": ts_str,
            "snapshot": snap_obj,
        }]
        self.idempotency[idem_key] = {
            "allowed_skus": {sku_code},
            "reply": copy.deepcopy(reply),
        }
        return self.ok(reply)

    # ------------------------------------------------------------------
    # /api/game/history 与 /api/bet/detail
    # ------------------------------------------------------------------
    @staticmethod
    def _public_order(rec: Dict[str, Any]) -> Dict[str, Any]:
        return {k: v for k, v in rec.items() if not k.startswith("_")}

    def handle_history(self, member: Dict[str, Any], query: Dict[str, List[str]]) -> Tuple[int, Dict[str, Any]]:
        def get_int(name: str) -> Tuple[Optional[int], Optional[str]]:
            vals = query.get(name)
            if not vals or not vals[0].strip():
                return None, None
            try:
                return int(vals[0].strip()), None
            except ValueError:
                return None, f"{name} 必须为整数"

        game_id, err = get_int("game_id")
        if err or (game_id is not None and game_id <= 0):
            return self.fail(400, "invalid_request", "game_id 必须为正整数")
        start_time, err = get_int("start_time")
        if err or (start_time is not None and not (1 <= start_time <= 253402300799)):
            return self.fail(400, "invalid_request", "start_time 必须为 Unix 秒级时间戳")
        end_time, err = get_int("end_time")
        if err or (end_time is not None and not (1 <= end_time <= 253402300799)):
            return self.fail(400, "invalid_request", "end_time 必须为 Unix 秒级时间戳")
        if start_time is not None and end_time is not None and start_time >= end_time:
            return self.fail(400, "invalid_request", "start_time 必须小于 end_time")
        cursor, err = get_int("cursor")
        if err or (cursor is not None and cursor < 0):
            return self.fail(400, "invalid_request", "cursor 参数非法")
        limit, err = get_int("limit")
        if err:
            return self.fail(400, "invalid_request", "limit 参数非法")
        limit = 20 if limit is None else limit
        if not (1 <= limit <= 100):
            return self.fail(400, "invalid_request", "limit 范围必须为 1~100")
        include_summary, _ = get_int("include_summary")

        with self._lock:
            mine = [o for o in reversed(self.settled_orders) if o["_member_id"] == member["member_id"]]
            if start_time is not None:
                mine = [o for o in mine if o["_created_ts"] >= start_time]
            if end_time is not None:
                mine = [o for o in mine if o["_created_ts"] < end_time]

            summary_list = None
            if include_summary == 1:
                groups: Dict[Tuple[int, str, str], Dict[str, Any]] = {}
                for o in mine:
                    k = (o["game_id"], o["game_name"], o["currency"])
                    if k not in groups:
                        groups[k] = {
                            "game_id": o["game_id"],
                            "game_name": o["game_name"],
                            "currency": o["currency"],
                            "count": 0,
                            "bet_minor": 0,
                            "win_minor": 0,
                        }
                    groups[k]["count"] += 1
                    groups[k]["bet_minor"] += parse_minor(o["bet_amount"])
                    groups[k]["win_minor"] += parse_minor(o["win"])
                summary_list = [
                    {
                        "game_id": g["game_id"],
                        "game_name": g["game_name"],
                        "currency": g["currency"],
                        "count": g["count"],
                        "bet_minor": str(g["bet_minor"]),
                        "win_minor": str(g["win_minor"]),
                    }
                    for g in groups.values()
                ]

            filtered = mine
            if game_id is not None:
                filtered = [o for o in filtered if o["game_id"] == game_id]
            if cursor and cursor > 0:
                filtered = [o for o in filtered if o["_seq_id"] < cursor]

            page = filtered[:limit]
            has_more = len(filtered) > limit
            next_cursor = page[-1]["_seq_id"] if (has_more and page) else 0

            data: Dict[str, Any] = {
                "items": [self._public_order(o) for o in page],
                "next_cursor": next_cursor,
            }
            if summary_list is not None:
                data["summary"] = summary_list
            return self.ok(data)

    def handle_bet_detail(self, member: Dict[str, Any], query: Dict[str, List[str]]) -> Tuple[int, Dict[str, Any]]:
        vals = query.get("order_id", [])
        order_id = vals[0].strip() if vals else ""
        if not order_id or len(order_id) > 64:
            return self.fail(400, "invalid_request", "order_id 参数非法")
        with self._lock:
            rec = self.orders_by_id.get(order_id)
            if not rec or rec["_member_id"] != member["member_id"]:
                return self.fail(404, "not_found", "注单不存在")
            return self.ok({
                "order": self._public_order(rec),
                "details": copy.deepcopy(self.details_by_order.get(order_id, [])),
            })
