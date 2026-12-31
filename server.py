#!/usr/bin/env python3
"""
DPlay Mock 客户端 Web 服务（纯 Python 3 标准库，零外部依赖）

功能：
1. 提供网页可视化调试端 + 大厅联调承接页（支持 /、/game/<game_code>、/royale/、/cruise/ 等入口路径）；
2. 提供内置离线仿真接口（/mock-api/...），无需启动 Go/MySQL/Redis 即可演示完整 7 大接口、连消动画与免费局；
3. 提供本地反向代理（/proxy?target=...），彻底解决连本地/测试服时的浏览器 CORS 跨域与测试服自签 HTTPS 证书问题。
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import secrets
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, Optional, Tuple

from mock_engine import MockEngine

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.join(ROOT_DIR, "web")
LOCAL_ENV_PATH = os.path.join(ROOT_DIR, "env.local.json")


def load_env_presets(default_api_base: str) -> list:
    presets = [
        {
            "id": "offline",
            "name": "🧪 离线模拟（内置引擎）",
            "mode": "offline",
            "default_auth": "dev",
            "insecure": True,
            "api_svc": "",
            "api_admin": "",
            "admin_web": "",
            "lobby_web": "",
            "fe_game": "",
            "fe_game_path": "",
        },
        {
            "id": "local",
            "name": "💻 本机后端 (127.0.0.1:8090)",
            "mode": "real",
            "default_auth": "dev",
            "insecure": True,
            "api_svc": default_api_base,
            "api_admin": "http://127.0.0.1:8090",
            "admin_web": "http://127.0.0.1:5173",
            "lobby_web": "http://127.0.0.1:8310",
            "fe_game": "http://127.0.0.1:7456",
            "fe_game_path": "/",
        },
    ]
    if os.path.isfile(LOCAL_ENV_PATH):
        try:
            with open(LOCAL_ENV_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            for item in data.get("env_presets", []):
                if isinstance(item, dict) and item.get("id"):
                    presets.append(item)
        except Exception as e:
            sys.stderr.write(f"[dplay-mock-client] failed to load env.local.json: {e}\n")
    return presets


def make_handler(engine: MockEngine, default_api_base: str):
    class MockClientHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt: str, *args: Any) -> None:
            sys.stderr.write(f"[dplay-mock-client] {self.address_string()} - {fmt % args}\n")

        def _send_bytes(
            self,
            status: int,
            payload: bytes,
            content_type: str = "application/json; charset=utf-8",
            extra_headers: Optional[Dict[str, str]] = None,
        ) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header(
                "Access-Control-Allow-Headers",
                "Content-Type, Authorization, X-Dplay-Member-Id, X-Trace-Id, X-Proxy-Insecure",
            )
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            self.send_header("Access-Control-Expose-Headers", "X-Trace-Id, X-Proxy-Duration-Ms, X-Upstream-Status")
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, v)
            self.end_headers()
            self.wfile.write(payload)

        def _send_json(
            self,
            status: int,
            obj: Any,
            trace_id: Optional[str] = None,
            extra_headers: Optional[Dict[str, str]] = None,
        ) -> None:
            hdrs = dict(extra_headers or {})
            if trace_id:
                hdrs["X-Trace-Id"] = trace_id
            data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self._send_bytes(status, data, "application/json; charset=utf-8", hdrs)

        def _read_body(self) -> bytes:
            length = int(self.headers.get("Content-Length", "0") or "0")
            if length <= 0:
                return b""
            return self.rfile.read(min(length, 1024 * 1024))

        def do_OPTIONS(self) -> None:
            self._send_bytes(204, b"", "text/plain")

        def do_GET(self) -> None:
            self._dispatch("GET")

        def do_POST(self) -> None:
            self._dispatch("POST")

        def _dispatch(self, method: str) -> None:
            parsed = urllib.parse.urlsplit(self.path)
            path = parsed.path
            query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)

            if path == "/healthz":
                self._send_json(200, {"code": "ok", "msg": "ok", "mode": "dplay-mock-client"})
                return

            if path == "/meta":
                self._send_json(200, {
                    "code": "ok",
                    "default_api_base": default_api_base,
                    "voyage_config_source": engine.voyage_cfg_source,
                    "cruise_config_source": engine.cruise_cfg_source,
                    "gemfall_config_source": engine.gemfall_cfg_source,
                    "env_presets": load_env_presets(default_api_base),
                })
                return

            if path == "/probe":
                self._handle_probe(query)
                return

            if path == "/proxy":
                self._handle_proxy(method, query)
                return

            if path.startswith("/mock-api/"):
                self._handle_mock_api(method, path[len("/mock-api"):], query)
                return

            # 静态资源或大厅承接入口路由
            if method != "GET":
                self._send_json(405, {"code": "method_not_allowed", "msg": "Method Not Allowed"})
                return
            self._serve_static_or_spa(path)

        # --------------------------------------------------------------
        # 1. 本地内置离线模拟后端 (/mock-api/...)
        # --------------------------------------------------------------
        def _handle_mock_api(self, method: str, subpath: str, query: Dict[str, Any]) -> None:
            start = time.monotonic()
            trace_id = (self.headers.get("X-Trace-Id") or "").strip()
            if not trace_id or len(trace_id) > 64:
                trace_id = secrets.token_hex(16)

            hdr_map = {k: v for k, v in self.headers.items()}
            status: int
            body_obj: Dict[str, Any]

            if subpath == "/healthz" and method == "GET":
                status, body_obj = engine.ok(None)
            elif subpath == "/api/lobby/games" and method == "GET":
                status, body_obj = engine.handle_lobby_games()
            elif subpath == "/api/member/login" and method == "POST":
                raw = self._read_body()
                try:
                    payload = json.loads(raw.decode("utf-8")) if raw else {}
                except Exception:
                    payload = {}
                status, body_obj = engine.handle_login(payload)
            elif subpath == "/api/member/register" and method == "POST":
                raw = self._read_body()
                try:
                    payload = json.loads(raw.decode("utf-8")) if raw else {}
                except Exception:
                    payload = {}
                status, body_obj = engine.handle_register(payload)
            elif subpath == "/api/member/logout" and method == "POST":
                status, body_obj = engine.ok(None)
            elif subpath == "/core/account/add" and method == "POST":
                raw = self._read_body()
                try:
                    payload = json.loads(raw.decode("utf-8"), parse_float=str) if raw else {}
                except Exception:
                    payload = {}
                status, body_obj = engine.handle_account_add(payload)
            elif subpath == "/mock/scenario" and method == "POST":
                raw = self._read_body()
                try:
                    payload = json.loads(raw.decode("utf-8")) if raw else {}
                except Exception:
                    payload = {}
                status, body_obj = engine.handle_set_scenario(payload)
            elif subpath.startswith("/api/"):
                member, auth_err = engine.authenticate(hdr_map, query)
                if auth_err:
                    status, body_obj = auth_err
                elif subpath == "/api/member/account" and method == "GET":
                    status, body_obj = engine.handle_member_account(member)  # type: ignore[arg-type]
                elif subpath == "/api/member/refresh" and method == "POST":
                    status, body_obj = engine.handle_refresh(member)  # type: ignore[arg-type]
                elif subpath in ("/api/member/account/add", "/api/member/account/del", "/api/member/account/del-all") and method == "POST":
                    raw = self._read_body()
                    try:
                        payload = json.loads(raw.decode("utf-8"), parse_float=str) if raw else {}
                    except Exception:
                        payload = {}
                    action = subpath.rsplit("/", 1)[-1]
                    status, body_obj = engine.handle_member_adjust(member, action, payload)  # type: ignore[arg-type]
                elif subpath == "/api/game/history" and method == "GET":
                    status, body_obj = engine.handle_history(member, query)  # type: ignore[arg-type]
                elif subpath == "/api/bet/detail" and method == "GET":
                    status, body_obj = engine.handle_bet_detail(member, query)  # type: ignore[arg-type]
                elif subpath.startswith("/api/game/"):
                    parts = [p for p in subpath[len("/api/game/"):].split("/") if p]
                    if len(parts) == 2:
                        game_code, action = parts[0], parts[1]
                        if action == "enter" and method == "GET":
                            status, body_obj = engine.handle_enter(game_code, member)  # type: ignore[arg-type]
                        elif action == "leave" and method == "POST":
                            status, body_obj = engine.handle_leave(game_code, member)  # type: ignore[arg-type]
                        elif action == "spin" and method == "POST":
                            ctype = (self.headers.get("Content-Type") or "").lower()
                            if "application/json" not in ctype:
                                status, body_obj = engine.fail(415, "invalid_request", "POST /spin 必须携带 Content-Type: application/json")
                            else:
                                raw = self._read_body()
                                if len(raw) > 4096:
                                    status, body_obj = engine.fail(400, "invalid_request", "请求体超过 4KB 限制")
                                else:
                                    try:
                                        payload = json.loads(raw.decode("utf-8"))
                                    except Exception:
                                        status, body_obj = engine.fail(400, "invalid_request", "JSON 格式非法")
                                    else:
                                        status, body_obj = engine.handle_spin(game_code, member, payload)  # type: ignore[arg-type]
                        else:
                            status, body_obj = engine.fail(404, "not_found", "未知接口路径")
                    else:
                        status, body_obj = engine.fail(404, "not_found", "未知接口路径")
                else:
                    status, body_obj = engine.fail(404, "not_found", "未知接口路径")
            else:
                status, body_obj = engine.fail(404, "not_found", "未知接口路径")

            dur_ms = int((time.monotonic() - start) * 1000)
            self._send_json(status, body_obj, trace_id=trace_id, extra_headers={"X-Proxy-Duration-Ms": str(dur_ms)})

        # --------------------------------------------------------------
        # 1.5 多域名服务连通性探测 (/probe?target=https://...&insecure=1)
        # --------------------------------------------------------------
        def _handle_probe(self, query: Dict[str, Any]) -> None:
            targets = query.get("target", [])
            target = targets[0].strip() if targets else ""
            if not target or not (target.startswith("http://") or target.startswith("https://")):
                self._send_json(400, {"code": "invalid_request", "msg": "target 必须为 http:// 或 https:// 地址"})
                return
            insecure = (query.get("insecure", ["1"])[0] or "1").strip() == "1"
            ctx = ssl._create_unverified_context() if (insecure and target.startswith("https://")) else None
            req = urllib.request.Request(target, headers={"Accept": "application/json, text/html, */*"}, method="GET")
            start = time.monotonic()
            try:
                with urllib.request.urlopen(req, timeout=8, context=ctx) as resp:
                    preview = resp.read(512).decode("utf-8", errors="replace")
                    dur_ms = int((time.monotonic() - start) * 1000)
                    self._send_json(200, {
                        "code": "ok",
                        "data": {
                            "reachable": True,
                            "status": resp.getcode() or 200,
                            "duration_ms": dur_ms,
                            "content_type": resp.headers.get("Content-Type", ""),
                            "url": target,
                            "preview": preview[:160],
                        },
                    })
            except urllib.error.HTTPError as e:
                dur_ms = int((time.monotonic() - start) * 1000)
                self._send_json(200, {
                    "code": "ok",
                    "data": {
                        "reachable": True,
                        "status": e.code,
                        "duration_ms": dur_ms,
                        "content_type": e.headers.get("Content-Type", "") if e.headers else "",
                        "url": target,
                        "preview": f"HTTP {e.code} {e.reason}",
                    },
                })
            except Exception as e:
                dur_ms = int((time.monotonic() - start) * 1000)
                self._send_json(200, {
                    "code": "ok",
                    "data": {
                        "reachable": False,
                        "status": 0,
                        "duration_ms": dur_ms,
                        "url": target,
                        "error": str(e),
                    },
                })

        # --------------------------------------------------------------
        # 2. 真实后端透明代理 (/proxy?target=...)
        # --------------------------------------------------------------
        def _handle_proxy(self, method: str, query: Dict[str, Any]) -> None:
            targets = query.get("target", [])
            target = targets[0].strip() if targets else ""
            if not target or not (target.startswith("http://") or target.startswith("https://")):
                self._send_json(400, {"code": "invalid_request", "msg": "target 必须为 http:// 或 https:// 地址"})
                return

            raw = self._read_body() if method in ("POST", "PUT", "PATCH") else None
            forward_headers: Dict[str, str] = {}
            for key in ("Content-Type", "Authorization", "X-Dplay-Member-Id", "X-Trace-Id", "Accept"):
                val = self.headers.get(key)
                if val:
                    forward_headers[key] = val

            insecure = (self.headers.get("X-Proxy-Insecure") or "").strip() == "1"
            ctx = ssl._create_unverified_context() if (insecure and target.startswith("https://")) else None

            req = urllib.request.Request(target, data=raw, headers=forward_headers, method=method)
            start = time.monotonic()
            try:
                with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
                    resp_body = resp.read()
                    resp_status = resp.getcode() or 200
                    resp_ct = resp.headers.get("Content-Type", "application/json; charset=utf-8")
                    trace_id = resp.headers.get("X-Trace-Id", "")
            except urllib.error.HTTPError as e:
                resp_body = e.read()
                resp_status = e.code
                resp_ct = e.headers.get("Content-Type", "application/json; charset=utf-8") if e.headers else "application/json; charset=utf-8"
                trace_id = e.headers.get("X-Trace-Id", "") if e.headers else ""
            except Exception as e:
                dur_ms = int((time.monotonic() - start) * 1000)
                self._send_json(
                    502,
                    {
                        "code": "proxy_error",
                        "msg": f"无法连接目标后端 ({target}): {e}",
                        "hint": "请确认后端服务已启动，或如果是内网测试服自签证书，请勾选「允许自签名 HTTPS 证书」；若只想演示，可切到「内置离线模拟模式」。",
                    },
                    extra_headers={"X-Proxy-Duration-Ms": str(dur_ms)},
                )
                return

            dur_ms = int((time.monotonic() - start) * 1000)
            extra = {"X-Proxy-Duration-Ms": str(dur_ms), "X-Upstream-Status": str(resp_status)}
            if trace_id:
                extra["X-Trace-Id"] = trace_id
            self._send_bytes(resp_status, resp_body, resp_ct, extra)

        # --------------------------------------------------------------
        # 3. 静态文件与大厅跳转承接入口
        # --------------------------------------------------------------
        def _serve_static_or_spa(self, path: str) -> None:
            rel = path.lstrip("/")
            if not rel or rel.startswith(("game/", "royale", "cruise", "gemfall", "casual-cascade-", "launch")):
                rel = "index.html"
            full = os.path.normpath(os.path.join(WEB_DIR, rel))
            if not full.startswith(WEB_DIR) or not os.path.isfile(full):
                full = os.path.join(WEB_DIR, "index.html")
            mime, _ = mimetypes.guess_type(full)
            if not mime:
                mime = "application/octet-stream"
            if mime.startswith("text/") or mime in ("application/javascript", "application/json"):
                mime = f"{mime}; charset=utf-8"
            with open(full, "rb") as f:
                data = f.read()
            self._send_bytes(200, data, mime)

    return MockClientHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="DPlay Mock 客户端 Web 调试台 & 大厅承接页服务")
    parser.add_argument("--host", default="127.0.0.1", help="监听地址（默认 127.0.0.1；局域网演示可传 0.0.0.0）")
    parser.add_argument("--port", type=int, default=8765, help="监听端口（默认 8765；如需接本地 dev.json 默认 game_base_url 可传 7456）")
    parser.add_argument("--api-base", default="http://127.0.0.1:8090", help="默认真实后端地址")
    args = parser.parse_args()

    engine = MockEngine()
    server = ThreadingHTTPServer((args.host, args.port), make_handler(engine, args.api_base))
    print(f"DPlay Mock Client started at http://{args.host}:{args.port}", flush=True)
    print(f"  Default real API target : {args.api_base}", flush=True)
    print(f"  Voyage config source    : {engine.voyage_cfg_source}", flush=True)
    print(f"  Cruise config source    : {engine.cruise_cfg_source}", flush=True)
    print(f"  Gemfall config source   : {engine.gemfall_cfg_source}", flush=True)
    print("  Press Ctrl+C to stop.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down DPlay Mock Client...", flush=True)
        server.server_close()


if __name__ == "__main__":
    main()
