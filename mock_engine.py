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
DPLAY_GEMFALL_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "dplay-gemfall"))

VOYAGE_CODE = "casual-cascade-voyage"
CRUISE_CODE = "casual-cascade-cruise"
GEMFALL_CODE = "casual-cascade-gemfall"
GEMFALL_ID = 15
PAYOUT_SNAPSHOT_VERSION = 3  # 邮轮和宝石狂潮从第 3 版起逐项取整到万分位
MONEY_UNIT = 10_000
MAX_MINOR = (1 << 63) - 1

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

FALLBACK_GEMFALL_CONFIG: Dict[str, Any] = {
    "version": "gemfall-v4.5",
    "rows": 4,
    "reels": 5,
    "symbols": [
        {"id": "A", "kind": "normal", "name": "宝石A"},
        {"id": "B", "kind": "normal", "name": "宝石B"},
        {"id": "C", "kind": "normal", "name": "宝石C"},
        {"id": "D", "kind": "normal", "name": "宝石D"},
        {"id": "E", "kind": "normal", "name": "宝石E"},
        {"id": "F", "kind": "normal", "name": "宝石F"},
        {"id": "G", "kind": "normal", "name": "宝石G"},
        {"id": "H", "kind": "normal", "name": "宝石H"},
        {"id": "W", "kind": "wild", "name": "WILD"},
        {"id": "S", "kind": "scatter", "name": "SCATTER"},
    ],
    "initialBoard": [
        ["H", "G_GOLD", "W", "S", "F"],
        ["D", "E", "F_GOLD", "G", "H"],
        ["B", "W", "A", "E", "S"],
        ["F", "C", "D", "C", "B"],
    ],
    "rule": {
        "version": "gemfall-rule-4.5",
        "evaluator": "ways",
        "minMatch": 3,
        "ladder": [1, 2, 3, 5],
        "paytable": {
            "A": {"3": 5000, "4": 10000, "5": 20000},
            "B": {"3": 8000, "4": 15000, "5": 30000},
            "C": {"3": 10000, "4": 20000, "5": 50000},
            "D": {"3": 13000, "4": 25000, "5": 75000},
            "E": {"3": 15000, "4": 30000, "5": 100000},
            "F": {"3": 20000, "4": 40000, "5": 125000},
            "G": {"3": 25000, "4": 50000, "5": 150000},
            "H": {"3": 30000, "4": 75000, "5": 200000},
        },
    },
    "freeLadder": [2, 4, 6, 10],
    "wildWinPolicy": "max_total_pay",
    "allowPureWild": False,
    "gold": {
        "rateNormal": [0, 136, 136, 136, 0],
        "rateFree": [0, 136, 136, 136, 0],
    },
    "freeSpins": {
        "scatterThreshold": 3,
        "initialFreeSpins": 6,
        "extraSpinsPerScatter": 2,
        "maxAwardPerTrigger": 12,
        "allowRetrigger": True,
    },
    "bets": {
        "sizes": [
            "1.00", "2.00", "3.00", "4.00", "5.00",
            "6.00", "8.00", "10.00", "15.00", "20.00",
            "25.00", "30.00", "50.00", "80.00", "100.00",
        ],
        "levels": [1],
        "defaultSize": "1.00",
        "defaultLevel": 1,
    },
    "reelMode": "strips",
    "strips": {
        "base": [
            ["F", "B", "B", "D", "H", "B", "D", "F", "B", "A", "D", "H", "B", "F", "B", "D", "B", "H", "F", "B", "A", "D", "F", "B", "C", "D", "F", "B", "A", "D", "B", "B", "W", "F", "D", "B", "H", "B", "F", "A", "D", "B", "G", "B", "D", "F", "H", "B", "D", "B", "H", "F", "D", "B", "D", "F", "B", "H", "D", "B", "F", "D", "E", "B", "B", "D", "A", "F", "B", "D", "H", "F", "D", "B", "H", "D", "F", "B", "D", "B", "F", "D", "S", "B", "F", "B", "D", "S", "H", "B", "D", "F", "A", "B", "B", "D", "F", "H", "B", "D"],
            ["C", "G", "E", "A", "S", "C", "G", "E", "A", "D", "C", "E", "A", "A", "H", "C", "E", "A", "S", "A", "E", "G", "C", "E", "A", "G", "C", "A", "E", "G", "C", "A", "E", "A", "C", "G", "F", "A", "E", "C", "A", "B", "E", "C", "A", "G", "A", "E", "C", "A", "E", "A", "C", "E", "A", "C", "E", "A", "C", "G", "A", "E", "C", "A", "G", "E", "A", "A", "C", "G", "A", "E", "A", "C", "A", "E", "A", "G", "A", "C", "W", "A", "E", "C", "A", "G", "A", "E", "C", "G", "A", "E", "A", "G", "C", "E", "A", "G", "C", "A"],
            ["F", "H", "B", "D", "B", "F", "B", "A", "D", "F", "B", "D", "B", "A", "H", "D", "F", "B", "D", "B", "F", "S", "D", "B", "H", "F", "D", "B", "H", "W", "D", "B", "F", "B", "A", "H", "D", "B", "C", "B", "D", "F", "H", "B", "B", "D", "G", "B", "D", "B", "F", "D", "H", "B", "D", "F", "E", "B", "D", "F", "S", "B", "D", "F", "D", "B", "H", "F", "B", "D", "F", "B", "D", "B", "F", "D", "A", "B", "H", "D", "A", "F", "B", "D", "B", "H", "F", "B", "D", "B", "F", "D", "A", "B", "H", "F", "B", "D", "S", "B"],
            ["A", "S", "A", "C", "E", "G", "A", "E", "C", "G", "A", "E", "S", "A", "C", "W", "A", "E", "G", "A", "E", "C", "A", "G", "E", "A", "C", "G", "E", "A", "C", "H", "A", "C", "E", "A", "G", "A", "C", "A", "E", "A", "F", "C", "E", "A", "A", "E", "C", "G", "A", "C", "E", "A", "C", "A", "G", "A", "C", "E", "A", "G", "C", "E", "A", "B", "G", "A", "E", "C", "A", "E", "G", "C", "E", "A", "D", "C", "E", "A", "G", "S", "C", "A", "G", "C", "E", "A", "A", "C", "G", "E", "A", "A", "C", "E", "G", "A", "C", "E"],
            ["F", "H", "D", "B", "F", "B", "D", "G", "F", "B", "D", "S", "F", "B", "D", "E", "B", "F", "D", "H", "B", "B", "D", "A", "D", "B", "H", "F", "D", "B", "B", "F", "D", "B", "H", "W", "D", "B", "H", "B", "C", "D", "B", "H", "F", "D", "B", "H", "F", "D", "B", "A", "B", "F", "H", "D", "B", "F", "D", "B", "F", "B", "D", "A", "F", "B", "H", "D", "A", "B", "F", "B", "D", "B", "F", "B", "D", "F", "A", "B", "B", "D", "S", "H", "B", "F", "D", "B", "D", "F", "A", "B", "D", "F", "D", "B", "H", "S", "D", "B"],
        ],
        "free": [
            ["D", "F", "B", "H", "D", "F", "B", "B", "D", "F", "C", "B", "D", "S", "F", "B", "D", "F", "H", "B", "A", "D", "H", "B", "D", "F", "B", "D", "H", "F", "B", "D", "A", "H", "B", "D", "F", "B", "D", "B", "F", "H", "D", "B", "A", "B", "F", "D", "B", "H", "F", "B", "D", "A", "B", "F", "D", "A", "B", "D", "F", "B", "D", "B", "F", "G", "B", "H", "D", "F", "A", "B", "D", "S", "B", "F", "B", "H", "D", "B", "W", "B", "D", "B", "F", "B", "E", "D", "F", "H", "B", "D", "F", "D", "B", "B", "D", "H", "A", "B"],
            ["E", "A", "C", "A", "G", "E", "C", "A", "W", "C", "E", "A", "B", "C", "G", "A", "E", "D", "A", "C", "A", "E", "E", "G", "A", "C", "A", "E", "S", "C", "G", "E", "A", "C", "A", "E", "C", "A", "G", "E", "C", "A", "G", "E", "A", "C", "G", "A", "E", "C", "G", "A", "W", "H", "A", "E", "G", "C", "A", "S", "E", "A", "C", "G", "A", "E", "W", "C", "A", "E", "G", "C", "A", "E", "G", "C", "A", "A", "E", "G", "C", "A", "W", "E", "G", "A", "A", "E", "C", "A", "C", "E", "F", "A", "E", "C", "G", "A", "A", "C"],
            ["F", "B", "B", "A", "F", "B", "D", "H", "B", "D", "F", "H", "B", "D", "E", "F", "B", "H", "D", "F", "B", "B", "S", "D", "F", "B", "B", "D", "A", "B", "D", "H", "F", "B", "D", "H", "B", "F", "B", "D", "C", "B", "F", "D", "A", "B", "F", "D", "H", "B", "F", "D", "B", "A", "F", "D", "D", "B", "A", "D", "F", "B", "A", "H", "D", "B", "B", "F", "D", "H", "S", "B", "D", "H", "F", "B", "D", "B", "F", "H", "D", "B", "B", "F", "D", "G", "B", "D", "F", "B", "D", "W", "A", "B", "D", "F", "W", "B", "H", "D"],
            ["C", "E", "A", "G", "C", "A", "E", "G", "C", "A", "C", "E", "A", "G", "A", "E", "C", "A", "C", "A", "E", "G", "C", "A", "E", "C", "A", "E", "G", "C", "A", "E", "G", "A", "A", "C", "E", "G", "A", "S", "A", "C", "A", "E", "A", "C", "G", "E", "A", "S", "A", "C", "G", "E", "A", "A", "E", "C", "W", "A", "E", "H", "C", "A", "G", "A", "E", "A", "C", "A", "E", "C", "F", "A", "E", "G", "A", "C", "E", "G", "A", "A", "C", "D", "E", "G", "A", "A", "E", "C", "B", "A", "G", "C", "E", "A", "C", "G", "E", "A"],
            ["B", "A", "D", "H", "F", "B", "D", "S", "F", "D", "B", "D", "H", "F", "B", "A", "D", "D", "B", "H", "A", "D", "F", "B", "H", "D", "B", "S", "F", "D", "B", "B", "F", "A", "D", "B", "B", "G", "F", "D", "B", "B", "H", "D", "F", "B", "D", "B", "A", "F", "B", "D", "H", "F", "B", "B", "D", "F", "H", "B", "F", "D", "B", "F", "A", "D", "B", "D", "F", "B", "H", "D", "B", "C", "B", "F", "D", "B", "D", "H", "B", "F", "E", "B", "D", "F", "W", "B", "D", "B", "H", "B", "F", "D", "A", "B", "B", "H", "D", "F"],
        ],
    },
}


def now_ms() -> int:
    return int(time.time() * 1000)


def now_rfc3339() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def parse_minor(amount_str: str) -> int:
    """按十进制文本解析成万分位整数，拒绝超精度和 int64 越界。"""
    if not re.fullmatch(r"-?[0-9]+(?:\.[0-9]{1,4})?", amount_str):
        raise ValueError(f"invalid amount: {amount_str}")
    whole, _, fraction = amount_str.partition(".")
    minor = int(whole + fraction.ljust(4, "0"))
    if not -MAX_MINOR - 1 <= minor <= MAX_MINOR:
        raise ValueError("amount exceeds int64 range")
    return minor


def format_minor(minor: int) -> str:
    sign = "-" if minor < 0 else ""
    whole, fraction = divmod(abs(minor), MONEY_UNIT)
    digits = f"{fraction:04d}".rstrip("0").ljust(2, "0")
    return f"{sign}{whole}.{digits}"


def load_game_config(rel_path: str, fallback: Dict[str, Any]) -> Tuple[Dict[str, Any], str]:
    roots = (DPLAY_GEMFALL_ROOT,) if fallback is FALLBACK_GEMFALL_CONFIG else (DPLAY_ROOT, DPLAY_GEMFALL_ROOT)
    for root in roots:
        full = os.path.join(root, rel_path)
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
        self.gemfall_cfg, self.gemfall_cfg_source = load_game_config(
            "dplay-svc/dplay-games/dplay-gemfall/configs/config.json", FALLBACK_GEMFALL_CONFIG
        )
        self.gemfall_cfg = self._normalize_gemfall_config(self.gemfall_cfg)
        self.voyage_skus = build_skus("voyage", 20, self.voyage_cfg["bets"])
        self.cruise_skus = build_skus("cruise", 1, self.cruise_cfg["bets"])
        self.gemfall_skus = build_skus("gemfall", 1, self.gemfall_cfg["bets"])
        self.voyage_sku_map = {s["sku"]: s for s in self.voyage_skus}
        self.cruise_sku_map = {s["sku"]: s for s in self.cruise_skus}
        self.gemfall_sku_map = {s["sku"]: s for s in self.gemfall_skus}
        self.reset_state()

    def reset_state(self) -> None:
        with self._lock:
            self.members: Dict[int, Dict[str, Any]] = {
                1: {"member_id": 1, "member": "demo001", "merchant": "demo", "currency": "SC", "balance_minor": 10_000 * MONEY_UNIT, "status": "active", "password": "demo-password"},
                2: {"member_id": 2, "member": "demo002", "merchant": "demo", "currency": "SC", "balance_minor": 10_000 * MONEY_UNIT, "status": "active", "password": "demo-password"},
                3: {"member_id": 3, "member": "demo003", "merchant": "demo", "currency": "SC", "balance_minor": 10_000 * MONEY_UNIT, "status": "active", "password": "demo-password"},
                4: {"member_id": 4, "member": "poor001", "merchant": "demo", "currency": "SC", "balance_minor": 10 * MONEY_UNIT, "status": "active", "password": "demo-password"},
                5: {"member_id": 5, "member": "gold001", "merchant": "demo", "currency": "GC", "balance_minor": 10_000 * MONEY_UNIT, "status": "active", "password": "demo-password"},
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
            # cruise / gemfall 在途免费局: member_id -> state dict
            self.cruise_free_spins: Dict[int, Dict[str, Any]] = {}
            self.gemfall_free_spins: Dict[int, Dict[str, Any]] = {}
            # 下一次手动触发的演示剧本
            self.next_scenario: Optional[str] = None
            self.gemfall_pending_retrigger_members: set = set()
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
                {
                    "game_code": GEMFALL_CODE,
                    "game_name": "gemfall",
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
                "balance_minor": 10_000 * MONEY_UNIT,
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
                    if member["balance_minor"] > MAX_MINOR - amount_minor:
                        return self.fail(400, "bad_request", "余额超出范围")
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
                if amount_minor <= 0 or m["balance_minor"] > MAX_MINOR - amount_minor:
                    return self.fail(400, "invalid_request", "变动金额必须大于 0 且余额不能超出范围")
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
            elif action in ("big_cascade", "free_spin", "capped", "no_win", "gold_to_wild_1", "gold_to_wild_2", "gold_to_wild_3", "gold_to_wild_4", "wild_choice", "retrigger"):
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

            if game_code == GEMFALL_CODE:
                cfg = self.gemfall_cfg
                syms_out = []
                for s in cfg["symbols"]:
                    item: Dict[str, Any] = {"id": s["id"], "kind": s["kind"]}
                    if s.get("baseId"):
                        item["base_id"] = s["baseId"]
                        item["gold"] = True
                    syms_out.append(item)
                fs_cfg = cfg.get("freeSpins", {})
                thresh = int(fs_cfg.get("scatterThreshold", 3))
                init_fs = int(fs_cfg.get("initialFreeSpins", 6))
                extra_fs = int(fs_cfg.get("extraSpinsPerScatter", 2))
                cap_fs = int(fs_cfg.get("maxAwardPerTrigger", 12))
                awards_map = {}
                for k in range(thresh, thresh + 4):
                    raw_aw = init_fs + (k - thresh) * extra_fs
                    awards_map[str(k)] = min(raw_aw, cap_fs) if cap_fs > 0 else raw_aw

                rules_obj: Dict[str, Any] = {
                    "evaluator": cfg["rule"]["evaluator"],
                    "min_match": cfg["rule"]["minMatch"],
                    "max_ways": int(cfg["rows"]) ** int(cfg["reels"]),
                    "ladder": list(cfg["rule"]["ladder"]),
                    "free_ladder": list(cfg.get("freeLadder", [2, 4, 6, 10])),
                    "wild_win_policy": cfg.get("wildWinPolicy", "max_total_pay"),
                    "allow_pure_wild": bool(cfg.get("allowPureWild", False)),
                    "gold_reels": list(cfg["gold"]["reels"]),
                    "gold_transform_to": cfg["gold"]["transformTo"],
                    "free_spin_awards": awards_map,
                    "allow_retrigger": bool(fs_cfg.get("allowRetrigger", True)),
                    "paytable_scale": 10000,
                    "paytable": copy.deepcopy(cfg["rule"]["paytable"]),
                }
                max_win_bp = int(cfg["rule"].get("maxWin", 0))
                if max_win_bp > 0:
                    rules_obj["max_win_multiplier"] = max_win_bp // 10000

                data = {
                    "game_code": GEMFALL_CODE,
                    "game_name": "gemfall",
                    "game_type": "cascade",
                    "config_version": cfg["version"],
                    "rules_version": cfg["rule"]["version"],
                    "layout": {"rows": cfg["rows"], "cols": cfg["reels"]},
                    "initial_board": {
                        "mid_board": copy.deepcopy(cfg["initialBoard"]),
                        "preview_board": self._gemfall_preview_row("base", f"enter:{cfg['version']}"),
                    },
                    "symbols": syms_out,
                    "sku": copy.deepcopy(self.gemfall_skus),
                    "rules": rules_obj,
                }
                fs = self.gemfall_free_spins.get(member["member_id"])
                if fs and fs["remaining_spins"] > 0:
                    data["free_spin"] = {
                        "active": True,
                        "order_id": fs["order_id"],
                        "sku": fs["sku"],
                        "initial_spins": fs["initial_spins"],
                        "extra_spins": fs["extra_spins"],
                        "total_spins": fs["total_spins"],
                        "remaining_spins": fs["remaining_spins"],
                        "completed_spins": fs["completed_spins"],
                        "base_win": format_minor(fs["base_win_minor"]),
                        "free_win": format_minor(fs["free_win_minor"]),
                        "total_win": format_minor(fs["base_win_minor"] + fs["free_win_minor"]),
                        "last_board": copy.deepcopy(fs["last_board"]),
                    }
                return self.ok(data)

            return self.fail(404, "not_found", "游戏不存在或未开放")

    def handle_leave(self, game_code: str, member: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        if game_code not in (VOYAGE_CODE, CRUISE_CODE, GEMFALL_CODE):
            return self.fail(404, "not_found", "游戏不存在或未开放")
        # 严格遵循契约：不撤销 token，不改动余额，不清免费旋转状态
        return self.ok(None)

    # ------------------------------------------------------------------
    # /spin 入口（严格校验未知字段、幂等与冲突）
    # ------------------------------------------------------------------
    def handle_spin(self, game_code: str, member: Dict[str, Any], body: Any) -> Tuple[int, Dict[str, Any]]:
        if game_code not in (VOYAGE_CODE, CRUISE_CODE, GEMFALL_CODE):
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
            if game_code == GEMFALL_CODE:
                return self._spin_gemfall(member, client_order_id, sku_code)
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
        new_balance = balance_before_minor - bet_minor + total_win_minor
        if new_balance > MAX_MINOR:
            return self.fail(400, "bad_request", "结算后余额超出范围")
        member["balance_minor"] = new_balance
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
                remain_minor = min(step_minor_raw, max(0, cap_minor - acc_win_minor))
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

            total_win_minor = active_fs["base_win_minor"] + active_fs["free_win_minor"] + res["win_minor"]
            is_last = active_fs["remaining_spins"] == 1
            if total_win_minor > MAX_MINOR or (is_last and member["balance_minor"] + total_win_minor > MAX_MINOR):
                return self.fail(400, "bad_request", "免费局奖金或结算后余额超出范围")

            active_fs["completed_spins"] += 1
            active_fs["remaining_spins"] -= 1
            active_fs["free_win_minor"] += res["win_minor"]
            active_fs["last_board"] = res["final"]
            seq = 1 + active_fs["completed_spins"]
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
                "snapshot_version": PAYOUT_SNAPSHOT_VERSION,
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

        if awarded == 0 and member["balance_minor"] - bet_minor + res["win_minor"] > MAX_MINOR:
            return self.fail(400, "bad_request", "结算后余额超出范围")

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
            "snapshot_version": PAYOUT_SNAPSHOT_VERSION,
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

    @staticmethod
    def _normalize_gemfall_config(raw_cfg: Dict[str, Any]) -> Dict[str, Any]:
        cfg = copy.deepcopy(raw_cfg)
        syms = list(cfg.get("symbols") or [])
        has_derived = {s["baseId"] for s in syms if s.get("baseId")}
        auto_derived = []
        last_normal_idx = -1
        for idx, s in enumerate(syms):
            if s.get("kind") == "normal":
                last_normal_idx = idx
                if not s.get("baseId") and s["id"] not in has_derived:
                    item: Dict[str, Any] = {"id": f"{s['id']}_GOLD", "kind": "normal", "baseId": s["id"]}
                    if s.get("name"):
                        item["name"] = f"镀金{s['name']}"
                    auto_derived.append(item)
        if auto_derived:
            pos = last_normal_idx + 1
            cfg["symbols"] = syms[:pos] + auto_derived + syms[pos:]

        reels_n = int(cfg.get("reels", 5))
        gold = dict(cfg.get("gold") or {})
        if "reels" not in gold and reels_n >= 3:
            gold["reels"] = list(range(1, reels_n - 1))
        if not gold.get("transformTo"):
            gold["transformTo"] = "W"
        prob_scale = int(gold.get("probScale") or 10000)
        gold["probScale"] = prob_scale
        sym_rates = dict(gold.get("symbolRates") or {})
        for s in cfg["symbols"]:
            if s.get("kind") == "normal" and not s.get("baseId"):
                sym_rates.setdefault(s["id"], prob_scale)
        gold["symbolRates"] = sym_rates
        cfg["gold"] = gold
        cfg.setdefault("weights", {})
        return cfg

    # ------------------------------------------------------------------
    # Gemfall Rush (4x5 + 单格WILD择高 + 镀金原地转W + 双阶梯 + 可Retrigger免费局)
    # ------------------------------------------------------------------
    def _gemfall_symbol_maps(self) -> Tuple[Dict[str, str], Dict[str, str], List[str]]:
        cfg = self.gemfall_cfg
        base_of: Dict[str, str] = {}
        gold_of_base: Dict[str, str] = {}
        normals: List[str] = []
        for s in cfg["symbols"]:
            sid = s["id"]
            bid = s.get("baseId")
            if bid:
                base_of[sid] = bid
                gold_of_base[bid] = sid
            else:
                base_of[sid] = sid
                if s["kind"] == "normal":
                    normals.append(sid)
        normals.sort()
        return base_of, gold_of_base, normals

    def _gemfall_use_weights(self, mode: str) -> bool:
        mode_key = "free" if mode == "free" else "base"
        w_table = (self.gemfall_cfg.get("weights") or {}).get(mode_key)
        return bool(w_table)

    def _gemfall_strips(self, mode: str) -> List[List[str]]:
        mode_key = "free" if mode == "free" else "base"
        return self.gemfall_cfg["strips"][mode_key]

    def _gemfall_maybe_gold(self, mode: str, col: int, sym: str, rng: random.Random) -> str:
        _, gold_of_base, _ = self._gemfall_symbol_maps()
        gold_cfg = self.gemfall_cfg["gold"]
        if col in gold_cfg["reels"] and sym in gold_of_base:
            prob_scale = int(gold_cfg.get("probScale", 10000))
            rates = gold_cfg["rateFree" if mode == "free" else "rateNormal"]
            col_rate = int(rates[col])
            sym_rate = int(gold_cfg.get("symbolRates", {}).get(sym, prob_scale))
            thresh = (col_rate * sym_rate) // prob_scale
            if thresh > 0 and rng.randrange(prob_scale) < thresh:
                return gold_of_base[sym]
        return sym

    def _gemfall_draw_cell(
        self, mode: str, col: int, existing_col_syms: List[str], rng: random.Random
    ) -> str:
        cfg = self.gemfall_cfg
        w_table = cfg["weights"]["free" if mode == "free" else "base"]
        has_scatter = any(x == "S" for x in existing_col_syms)
        choices: List[Tuple[str, int]] = []
        for sym, arr in w_table.items():
            w = int(arr[col])
            if w <= 0:
                continue
            if sym == "S" and has_scatter:
                continue
            choices.append((sym, w))
        picked = weighted_pick(rng, choices)
        return self._gemfall_maybe_gold(mode, col, picked, rng)

    def _gemfall_preview_row(
        self, mode: str, key: str, strip_cursors: Optional[List[int]] = None
    ) -> List[str]:
        # 进场展示和每转终盘各自独立取样，不消耗开奖随机数；轴带模式直接读取当前停点上方紧邻格。
        rng = random.Random(f"gemfall:preview:{key}")
        cols = int(self.gemfall_cfg["reels"])
        if self._gemfall_use_weights(mode):
            return [self._gemfall_draw_cell(mode, col, [], rng) for col in range(cols)]
        strips = self._gemfall_strips(mode)
        row: List[str] = []
        for col in range(cols):
            strip = strips[col]
            if strip_cursors is not None and col < len(strip_cursors):
                sym = strip[(strip_cursors[col] - 1) % len(strip)]
            else:
                sym = strip[rng.randrange(len(strip))]
            row.append(self._gemfall_maybe_gold(mode, col, sym, rng))
        return row

    def _gemfall_attach_previews(self, result: Dict[str, Any], mode: str, seed: str, seq: int) -> None:
        # 只在本转算完后从终盘倒推。未补位的列沿用同一颗预备符号，金边原地转换也不消耗它。
        strip_cursors = result.pop("_strip_cursors", None)
        preview = self._gemfall_preview_row(mode, f"{seed}:{seq}", strip_cursors)
        result["final"]["preview_board"] = preview.copy()
        for view, snap in zip(reversed(result["cascades_view"]), reversed(result["cascades_snap"])):
            view["preview_after"] = preview.copy()
            snap["after"]["preview_board"] = preview.copy()
            # 最先进入盘面的符号落在同列最深的空位，取目标行号最大的那颗。
            for item in sorted(view["placed"], key=lambda p: p["cell"]["row"]):
                preview[item["cell"]["col"]] = item["symbol"]
            snap["board"]["preview_board"] = preview.copy()
        result["initial"]["preview_board"] = preview

    def _gemfall_evaluate_board(self, mid_board: List[List[str]]) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        cfg = self.gemfall_cfg
        rows = int(cfg["rows"])
        cols = int(cfg["reels"])
        min_match = int(cfg["rule"]["minMatch"])
        paytable = cfg["rule"]["paytable"]
        allow_pure_wild = bool(cfg.get("allowPureWild", False))
        base_of, _, normals = self._gemfall_symbol_maps()

        wild_cells: List[Tuple[int, int]] = [
            (r, c) for c in range(cols) for r in range(rows) if mid_board[r][c] == "W"
        ]

        def eval_with_assignment(assign_map: Dict[Tuple[int, int], str]) -> Tuple[int, Tuple[str, ...], List[Dict[str, Any]], List[Dict[str, Any]]]:
            wins_raw: List[Dict[str, Any]] = []
            used_wilds: List[Tuple[int, int, str]] = []
            for sym in normals:
                pays = paytable.get(sym)
                if not pays:
                    continue
                col_cells: List[List[Tuple[int, int]]] = []
                for c in range(cols):
                    matched = []
                    for r in range(rows):
                        cell_sym = mid_board[r][c]
                        if cell_sym == "W":
                            if assign_map.get((r, c)) == sym:
                                matched.append((r, c))
                        elif base_of.get(cell_sym) == sym:
                            matched.append((r, c))
                    if matched:
                        col_cells.append(matched)
                    else:
                        break
                count = len(col_cells)
                if count < min_match:
                    continue
                if not allow_pure_wild:
                    has_real = any(mid_board[r][c] != "W" for cs in col_cells for (r, c) in cs)
                    if not has_real:
                        continue
                odds = int(pays.get(str(count), 0))
                if odds <= 0:
                    continue
                col_counts = [len(cs) for cs in col_cells]
                ways = 1
                for cc in col_counts:
                    ways *= cc
                pay_coins = odds * ways
                flat_cells = [{"row": r, "col": c} for cs in col_cells for (r, c) in cs]
                for cs in col_cells:
                    for (r, c) in cs:
                        if mid_board[r][c] == "W":
                            used_wilds.append((r, c, sym))
                wins_raw.append({
                    "symbol": sym,
                    "count": count,
                    "ways": ways,
                    "col_counts": col_counts,
                    "odds": odds,
                    "pay_coins": pay_coins,
                    "cells": flat_cells,
                })
            total_coins = sum(w["pay_coins"] for w in wins_raw)
            # 平局时优先按宝石 ID 较小者（A < B < ... < H）获胜
            win_syms_tuple = tuple(w["symbol"] for w in wins_raw)
            used_wilds.sort(key=lambda x: (x[1], x[0]))
            wild_assign_out = [{"cell": {"row": r, "col": c}, "as": s} for (r, c, s) in used_wilds]
            return total_coins, win_syms_tuple, wins_raw, wild_assign_out

        # 1. 先算完全不使用 WILD 的纯自然中奖基准（0 颗 WILD 参与）
        best_coins, _, wins_raw, wild_assign_out = eval_with_assignment({})
        if wild_cells:
            # 2. 同轮存在 1 颗或多颗 WILD 时，所有 WILD 只能统一替代同一种普通宝石（遍历 A~H）：
            #    严格仅在整轮总返奖 > best_coins 时更新，既防止零增益废 W 误消，又保证同总返奖按 A < B < ... < H 取较小 ID。
            for sym in sorted(normals):
                amap = {wc: sym for wc in wild_cells}
                t_coins, _, w_list, wa_list = eval_with_assignment(amap)
                if t_coins > best_coins:
                    best_coins = t_coins
                    wins_raw = w_list
                    wild_assign_out = wa_list

        # 飞书策划 4.2.3 备注 c：同轮多个符号中奖按基础赔率从小到大排列（同赔率按符号 ID 升序）
        wins_raw.sort(key=lambda w: (w["odds"], w["symbol"]))
        return wins_raw, wild_assign_out

    def _gemfall_calc_awarded(self, scatters: int, is_free: bool) -> int:
        fs_cfg = self.gemfall_cfg.get("freeSpins", {})
        if is_free and not bool(fs_cfg.get("allowRetrigger", True)):
            return 0
        thresh = int(fs_cfg.get("scatterThreshold", 3))
        if scatters < thresh:
            return 0
        init_s = int(fs_cfg.get("initialFreeSpins", 6))
        extra_s = int(fs_cfg.get("extraSpinsPerScatter", 2))
        cap_s = int(fs_cfg.get("maxAwardPerTrigger", 12))
        raw = init_s + (scatters - thresh) * extra_s
        return min(raw, cap_s) if cap_s > 0 else raw

    def _gemfall_run_single_spin(
        self, mode: str, bet_minor: int, scenario: Optional[str]
    ) -> Dict[str, Any]:
        cfg = self.gemfall_cfg
        rows = int(cfg["rows"])
        cols = int(cfg["reels"])
        ladder = list(cfg.get("freeLadder", [2, 4, 6, 10])) if mode == "free" else list(cfg["rule"]["ladder"])
        transform_to = cfg["gold"]["transformTo"]
        base_of, gold_of_base, _ = self._gemfall_symbol_maps()
        gold_ids = set(gold_of_base.values())

        scripted_fills: List[List[List[str]]] = []
        strip_cursors: Optional[List[int]] = None
        use_weights = self._gemfall_use_weights(mode)
        if scenario == "big_cascade":
            # 连续 4 轮消除升满阶梯 [1x -> 2x -> 3x -> 5x]（或免费 [2x -> 4x -> 6x -> 10x]），且第 4 轮含镀金转 W！
            mid_board = [
                ["H", "H", "H", "G", "D"],
                ["E", "F", "B", "G", "D"],
                ["E", "F", "B", "G", "D"],
                ["E", "F", "B", "G", "D"],
            ]
            scripted_fills = [
                [["C"], ["C"], ["C"], [], []],
                [["D"], ["D"], ["D"], [], []],
                [["A"], ["A_GOLD"], ["A"], [], []],
                [["E"], [], ["B"], [], []],
            ]
        elif scenario in ("free_spin", "retrigger") or (scenario or "").startswith("gold_to_wild_"):
            # 首轮只有 A 命中。两颗及以上转出的 W 在下一轮替代 B，随后按普通百搭消除。
            give_free = scenario in ("free_spin", "retrigger")
            gold_count = 2 if give_free else int(scenario[-1])
            mid_board = [
                ["A", "A", "A", "A", "A"],
                ["B", "C", "D", "E", "F"],
                ["B", "C", "D", "E", "F"],
                ["B", "C", "D", "E", "F"],
            ]
            if give_free:
                # 三个独立的 S 留在盘面，金边转出的 W 永远不计赠次。
                mid_board[3][2:] = ["S", "S", "S"]
            gold_cells = [(0, 1), (0, 2), (0, 3), (1, 1)]
            for r, c in gold_cells[:gold_count]:
                mid_board[r][c] = gold_of_base["A"]
            if gold_count == 1:
                # 金边下方的普通 A 同时中奖并消除，刚转出的 W 从第 1 行落到第 2 行。
                mid_board[2][1] = "A"
            scripted_fills = [
                [["B"], ["C"] if gold_count == 1 else [], [] if gold_count >= 2 else ["D"],
                 [] if gold_count >= 3 else ["E"], ["F"]],
            ]
            if gold_count >= 2:
                scripted_fills.append([["G"] * 4, ["C"] * (2 if gold_count == 4 else 1),
                                       ["D"], ["E"] if gold_count >= 3 else [], []])
        elif scenario == "wild_choice":
            # (0,1)W 同时可连 A（3连1路=5000）与 B（3连2路=16000），且 C 另有自然 3连(10000) -> W 择高绑定 B（16000+10000=26000 > C 2路=20000），保留自然 C！
            mid_board = [
                ["A", "W", "A", "E", "F"],
                ["B", "F", "B", "G", "H"],
                ["B", "G", "H", "D", "E"],
                ["C", "C", "C", "H", "D"],
            ]
            scripted_fills = [
                [["E", "F", "G"], ["D", "H"], ["E", "F"], [], []],
            ]
        elif scenario == "no_win":
            mid_board = [
                ["A", "E", "A", "E", "A"],
                ["B", "F", "B", "F", "B"],
                ["C", "G", "C", "G", "C"],
                ["D", "H", "D", "H", "S"],
            ]
        elif use_weights:
            mid_board = [["" for _ in range(cols)] for _ in range(rows)]
            for c in range(cols):
                col_syms: List[str] = []
                for r in range(rows):
                    sym = self._gemfall_draw_cell(mode, c, col_syms, self._rng)
                    col_syms.append(sym)
                    mid_board[r][c] = sym
        else:
            strips = self._gemfall_strips(mode)
            strip_cursors = []
            mid_board = [["" for _ in range(cols)] for _ in range(rows)]
            for c in range(cols):
                strip = strips[c]
                stop = self._rng.randrange(len(strip))
                strip_cursors.append(stop)
                for r in range(rows):
                    mid_board[r][c] = strip[(stop + r) % len(strip)]
            for c in range(cols):
                for r in range(rows):
                    mid_board[r][c] = self._gemfall_maybe_gold(mode, c, mid_board[r][c], self._rng)

        initial_mid = copy.deepcopy(mid_board)
        cascades_view: List[Dict[str, Any]] = []
        cascades_snap: List[Dict[str, Any]] = []
        acc_win_minor = 0
        acc_win_coins = 0

        for step_idx in range(40):
            board_before = copy.deepcopy(mid_board)
            wins_raw, wild_assignments = self._gemfall_evaluate_board(mid_board)
            if not wins_raw:
                break

            mult = int(ladder[min(step_idx, len(ladder) - 1)])
            wins_view: List[Dict[str, Any]] = []
            wins_snap: List[Dict[str, Any]] = []
            hit_coords = set()

            for w in wins_raw:
                # 唯一锁定公式：128-bit 语义整数先乘当轮连消倍率再独立 ÷10000 向下取整
                item_minor = (bet_minor * int(w["pay_coins"]) * mult) // 10000
                pay_str = format_minor(item_minor)
                for cell in w["cells"]:
                    hit_coords.add((cell["row"], cell["col"]))
                w_entry = {
                    "symbol": w["symbol"],
                    "count": w["count"],
                    "ways": w["ways"],
                    "col_counts": list(w["col_counts"]),
                    "odds": w["odds"],
                    "pay_coins": w["pay_coins"],
                    "cells": copy.deepcopy(w["cells"]),
                    "pay": pay_str,
                }
                wins_view.append(w_entry)
                wins_snap.append(copy.deepcopy(w_entry))

            step_minor = sum(parse_minor(w["pay"]) for w in wins_view)
            step_coins = sum(int(w["pay_coins"]) * mult for w in wins_view)
            acc_win_minor += step_minor
            acc_win_coins += step_coins

            # 区分镀金原地转 WILD（不进 removed）与普通/WILD 消除
            transforms: List[Dict[str, Any]] = []
            removed_set = set()
            for (r, c) in sorted(hit_coords, key=lambda x: (x[1], x[0])):
                cur_sym = mid_board[r][c]
                if cur_sym in gold_ids:
                    transforms.append({
                        "cell": {"row": r, "col": c},
                        "from": cur_sym,
                        "to": transform_to,
                    })
                    mid_board[r][c] = transform_to
                else:
                    removed_set.add((r, c))

            removed_list = [{"row": r, "col": c} for (r, c) in sorted(removed_set, key=lambda x: (x[1], x[0]))]
            moves: List[Dict[str, Any]] = []
            placed: List[Dict[str, Any]] = []

            script_step = scripted_fills[step_idx] if step_idx < len(scripted_fills) else None
            for col in range(cols):
                survivors = [(r, mid_board[r][col]) for r in range(rows) if (r, col) not in removed_set]
                missing = rows - len(survivors)
                existing_syms = [sym for (_r, sym) in survivors]
                new_syms: List[str] = []
                if script_step is not None and col < len(script_step) and len(script_step[col]) == missing:
                    new_syms = list(script_step[col])
                elif use_weights:
                    for _ in range(missing):
                        ns = self._gemfall_draw_cell(mode, col, existing_syms + new_syms, self._rng)
                        new_syms.append(ns)
                elif missing > 0:
                    strips = self._gemfall_strips(mode)
                    if strip_cursors is None:
                        strip_cursors = [self._rng.randrange(len(s)) for s in strips]
                    strip = strips[col]
                    cur = strip_cursors[col]
                    raw_syms = [""] * missing
                    for k in range(missing - 1, -1, -1):
                        cur = (cur - 1) % len(strip)
                        raw_syms[k] = strip[cur]
                    strip_cursors[col] = cur
                    new_syms = [self._gemfall_maybe_gold(mode, col, s, self._rng) for s in raw_syms]

                for idx_new, sym in enumerate(new_syms):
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
                "multiplier": mult,
                "win": format_minor(step_minor),
                "wild_assignments": wild_assignments,
                "transforms": transforms,
                "removed": removed_list,
                "moves": moves,
                "placed": placed,
            })
            cascades_snap.append({
                "index": step_idx,
                "board": {"mid_board": board_before},
                "wins": wins_snap,
                "multiplier": mult,
                "win_coins": step_coins,
                "win": format_minor(step_minor),
                "wild_assignments": copy.deepcopy(wild_assignments),
                "transforms": copy.deepcopy(transforms),
                "removed": copy.deepcopy(removed_list),
                "moves": copy.deepcopy(moves),
                "placed": copy.deepcopy(placed),
                "after": {"mid_board": copy.deepcopy(mid_board)},
            })

        scatters = sum(1 for r in range(rows) for c in range(cols) if mid_board[r][c] == "S")
        out: Dict[str, Any] = {
            "initial": {"mid_board": initial_mid},
            "final": {"mid_board": copy.deepcopy(mid_board)},
            "cascades_view": cascades_view,
            "cascades_snap": cascades_snap,
            "win_minor": acc_win_minor,
            "win_coins": acc_win_coins,
            "scatters": scatters,
        }
        if strip_cursors is not None:
            out["_strip_cursors"] = strip_cursors
        return out

    def _spin_gemfall(self, member: Dict[str, Any], client_order_id: str, sku_code: str) -> Tuple[int, Dict[str, Any]]:
        mid = member["member_id"]
        idem_key = (mid, GEMFALL_CODE, client_order_id)
        if idem_key in self.idempotency:
            rec = self.idempotency[idem_key]
            if sku_code not in rec["allowed_skus"]:
                return self.fail(409, "order_conflict", "同一 order_id 不允许更换不同 sku 重试")
            return self.ok(copy.deepcopy(rec["reply"]))

        active_fs = self.gemfall_free_spins.get(mid)
        scenario = self.next_scenario
        self.next_scenario = None

        # 场景 A：进行中的免费旋转（支持无上限 Retrigger 与压哨最后一转追加！）
        if active_fs and active_fs["remaining_spins"] > 0:
            locked_sku = active_fs["sku"]
            if sku_code not in ("free", locked_sku):
                return self.fail(400, "invalid_bet", "免费旋转进行中，不能切换下注规格，请传 sku: \"free\"")
            sku_obj = self.gemfall_sku_map[locked_sku]
            bet_minor = parse_minor(sku_obj["total"])

            eff_scenario = scenario
            if eff_scenario is None and mid in self.gemfall_pending_retrigger_members:
                eff_scenario = "retrigger"
                self.gemfall_pending_retrigger_members.discard(mid)

            res = self._gemfall_run_single_spin("free", bet_minor, eff_scenario)
            retrigger = self._gemfall_calc_awarded(res["scatters"], True)
            seq = 2 + active_fs["completed_spins"]  # 主转占第 1 笔，本次免费转尚未累加。
            self._gemfall_attach_previews(res, "free", active_fs["seed"], seq)

            total_win_minor = active_fs["base_win_minor"] + active_fs["free_win_minor"] + res["win_minor"]
            is_last = active_fs["remaining_spins"] == 1 and retrigger == 0
            if total_win_minor > MAX_MINOR or (is_last and member["balance_minor"] + total_win_minor > MAX_MINOR):
                return self.fail(400, "bad_request", "免费局奖金或结算后余额超出范围")

            active_fs["extra_spins"] += retrigger
            active_fs["total_spins"] = active_fs["initial_spins"] + active_fs["extra_spins"]
            active_fs["completed_spins"] += 1
            active_fs["remaining_spins"] = active_fs["remaining_spins"] - 1 + retrigger
            active_fs["free_win_minor"] += res["win_minor"]
            active_fs["last_board"] = res["final"]

            balance_before_minor = member["balance_minor"]
            if is_last:
                member["balance_minor"] += total_win_minor

            fs_view = {
                "active": not is_last,
                "order_id": active_fs["order_id"],
                "sku": locked_sku,
                "initial_spins": active_fs["initial_spins"],
                "extra_spins": active_fs["extra_spins"],
                "total_spins": active_fs["total_spins"],
                "remaining_spins": active_fs["remaining_spins"],
                "completed_spins": active_fs["completed_spins"],
                "base_win": format_minor(active_fs["base_win_minor"]),
                "free_win": format_minor(active_fs["free_win_minor"]),
                "total_win": format_minor(total_win_minor),
            }
            reply: Dict[str, Any] = {
                "game_code": GEMFALL_CODE,
                "order_id": active_fs["order_id"],
                "mode": "free",
                "seq": seq,
                "currency": member["currency"],
                "sku": locked_sku,
                "win": format_minor(res["win_minor"]),
                "balance": format_minor(member["balance_minor"]),
                "free_spin": fs_view,
                "spin": {
                    "initial": copy.deepcopy(res["initial"]),
                    "cascades": res["cascades_view"],
                    "final": copy.deepcopy(res["final"]),
                },
            }
            if res["scatters"] > 0:
                reply["scatters"] = res["scatters"]
            if retrigger > 0:
                reply["free_spins_awarded"] = retrigger

            ts_str = now_rfc3339()
            snap_free: Dict[str, Any] = {
                "seed": active_fs["seed"],
                "mode": "free",
                "seq": seq,
                "configVersion": self.gemfall_cfg["version"],
                "rulesVersion": f"{self.gemfall_cfg['rule']['version']}:free:{self.gemfall_cfg.get('wildWinPolicy', 'max_total_pay')}",
                "bet": {
                    "sku": locked_sku,
                    "mode": "normal",
                    "base": 1,
                    "size": sku_obj["spec"]["bet_size"],
                    "level": sku_obj["spec"]["bet_level"],
                    "total": sku_obj["total"],
                    "scale": 10000,
                },
                "winCoins": res["win_coins"],
                "win": format_minor(res["win_minor"]),
                "balanceBefore": format_minor(balance_before_minor),
                "balanceAfter": format_minor(member["balance_minor"]),
                "freeSpin": {
                    "active": not is_last,
                    "orderId": active_fs["order_id"],
                    "sku": locked_sku,
                    "initialSpins": active_fs["initial_spins"],
                    "extraSpins": active_fs["extra_spins"],
                    "totalSpins": active_fs["total_spins"],
                    "remainingSpins": active_fs["remaining_spins"],
                    "completedSpins": active_fs["completed_spins"],
                    "baseWin": format_minor(active_fs["base_win_minor"]),
                    "freeWin": format_minor(active_fs["free_win_minor"]),
                    "totalWin": format_minor(total_win_minor),
                },
                "spin": {
                    "attempts": 1,
                    "initial": res["initial"],
                    "cascades": res["cascades_snap"],
                    "final": res["final"],
                    "win_coins": res["win_coins"],
                    "win": format_minor(res["win_minor"]),
                    "scatters": res["scatters"],
                },
            }
            if retrigger > 0:
                snap_free["freeSpinsAwarded"] = retrigger

            self.details_by_order[active_fs["order_id"]].append({
                "seq": seq,
                "snapshot_type": "cascade",
                "snapshot_version": PAYOUT_SNAPSHOT_VERSION,
                "config_version": self.gemfall_cfg["version"],
                "settlement_type": "free",
                "win": format_minor(res["win_minor"]),
                "settlement_count": retrigger,
                "cascade_count": len(res["cascades_snap"]),
                "created_at": ts_str,
                "snapshot": snap_free,
            })

            if is_last:
                parent_order = self.orders_by_id[active_fs["order_id"]]
                parent_order["win"] = format_minor(total_win_minor)
                parent_order["status"] = "settled"
                parent_order["settled_at"] = ts_str
                self.settled_orders.append(parent_order)
                del self.gemfall_free_spins[mid]

            self.idempotency[idem_key] = {
                "allowed_skus": {"free", locked_sku},
                "reply": copy.deepcopy(reply),
            }
            return self.ok(reply)

        # 场景 B：无进行中免费局 -> 新开主游戏付费旋转
        if sku_code == "free":
            return self.fail(400, "invalid_bet", "当前没有进行中的免费旋转，请拉取 /enter 确认状态")
        sku_obj = self.gemfall_sku_map.get(sku_code)
        if not sku_obj or not sku_obj.get("enabled"):
            return self.fail(400, "invalid_bet", "无效或已下架的下注规格 sku")

        bet_minor = parse_minor(sku_obj["total"])
        if member["balance_minor"] < bet_minor:
            return self.fail(402, "insufficient_balance", "余额不足")

        if scenario == "retrigger":
            self.gemfall_pending_retrigger_members.add(mid)

        res = self._gemfall_run_single_spin("base", bet_minor, scenario)
        awarded = self._gemfall_calc_awarded(res["scatters"], False)

        if awarded == 0 and member["balance_minor"] - bet_minor + res["win_minor"] > MAX_MINOR:
            return self.fail(400, "bad_request", "结算后余额超出范围")

        server_order_id = f"G{mid}-{client_order_id}"
        seed_str = str(self._rng.getrandbits(64))
        self._gemfall_attach_previews(res, "base", seed_str, 1)
        ts_str = now_rfc3339()
        order_seq_id = self.next_order_seq
        self.next_order_seq += 1

        balance_before_minor = member["balance_minor"]
        member["balance_minor"] -= bet_minor
        if awarded == 0:
            member["balance_minor"] += res["win_minor"]

        reply = {
            "game_code": GEMFALL_CODE,
            "order_id": server_order_id,
            "mode": "base",
            "seq": 1,
            "currency": member["currency"],
            "sku": sku_code,
            "win": format_minor(res["win_minor"]),
            "balance": format_minor(member["balance_minor"]),
            "spin": {
                "initial": copy.deepcopy(res["initial"]),
                "cascades": res["cascades_view"],
                "final": copy.deepcopy(res["final"]),
            },
        }
        if res["scatters"] > 0:
            reply["scatters"] = res["scatters"]

        snap_obj: Dict[str, Any] = {
            "seed": seed_str,
            "mode": "base",
            "seq": 1,
            "configVersion": self.gemfall_cfg["version"],
            "rulesVersion": f"{self.gemfall_cfg['rule']['version']}:base:{self.gemfall_cfg.get('wildWinPolicy', 'max_total_pay')}",
            "bet": {
                "sku": sku_code,
                "mode": "normal",
                "base": 1,
                "size": sku_obj["spec"]["bet_size"],
                "level": sku_obj["spec"]["bet_level"],
                "total": sku_obj["total"],
                "scale": 10000,
            },
            "winCoins": res["win_coins"],
            "win": format_minor(res["win_minor"]),
            "balanceBefore": format_minor(balance_before_minor),
            "balanceAfter": format_minor(member["balance_minor"]),
            "spin": {
                "attempts": 1,
                "initial": res["initial"],
                "cascades": res["cascades_snap"],
                "final": res["final"],
                "win_coins": res["win_coins"],
                "win": format_minor(res["win_minor"]),
                "scatters": res["scatters"],
            },
        }

        order_record: Dict[str, Any] = {
            "_seq_id": order_seq_id,
            "_member_id": mid,
            "_created_ts": int(time.time()),
            "order_id": server_order_id,
            "game_id": GEMFALL_ID,
            "game_name": "gemfall",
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
                "initial_spins": awarded,
                "extra_spins": 0,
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
                "initialSpins": awarded,
                "extraSpins": 0,
                "totalSpins": awarded,
                "remainingSpins": awarded,
                "completedSpins": 0,
                "baseWin": format_minor(res["win_minor"]),
                "freeWin": "0.00",
                "totalWin": format_minor(res["win_minor"]),
            }
            self.gemfall_free_spins[mid] = {
                "order_id": server_order_id,
                "seed": seed_str,
                "sku": sku_code,
                "initial_spins": awarded,
                "extra_spins": 0,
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
            "snapshot_version": PAYOUT_SNAPSHOT_VERSION,
            "config_version": self.gemfall_cfg["version"],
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

            # 标记只加到当前页的副本上。免费转即使没有中奖，也算入该单。
            items = [self._public_order(o) for o in page]
            for item in items:
                item["has_free_spins"] = any(
                    detail["settlement_type"] == "free"
                    for detail in self.details_by_order.get(item["order_id"], [])
                )
            data: Dict[str, Any] = {
                "items": items,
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
