#!/bin/bash
# 双击即可启动 DPlay Mock 客户端，并自动在默认浏览器打开（Mac 非程序员一键入口）
cd "$(dirname "$0")" || exit 1
PORT=8765
echo "正在启动 DPlay Mock 客户端（http://127.0.0.1:${PORT}）..."
echo "关闭此窗口即可停止服务。"
(sleep 1 && open "http://127.0.0.1:${PORT}") &
exec /usr/bin/python3 server.py --host 127.0.0.1 --port "${PORT}"
