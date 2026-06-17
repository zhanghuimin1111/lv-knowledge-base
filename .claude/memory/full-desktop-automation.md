---
name: full-desktop-automation
description: Three-layer desktop automation architecture: MCP servers + Python scripts + browser automation
metadata:
  type: project
---

# 全面桌面自动化

## 三层火力架构

```
Layer 3: MCP 桌面控制 (AI 直接操控) → terminator + windows-mcp + native-devtools (~100 tools)
Layer 2: Python 脚本引擎 (复杂流程)   → PyAutoGUI + EasyOCR + pygetwindow + pynput
Layer 1: 浏览器自动化 (Web 端)        → Puppeteer + Stealth + MCP puppeteer
```

## MCP 服务器

| 服务器 | 安装命令 | 用途 |
|--------|---------|------|
| terminator | `npx -y terminator-mcp-agent@latest` | 主力 — UIA 桌面操控，40+ tools |
| windows-mcp | `uvx windows-mcp-server` | 辅助 — PowerShell/剪贴板/注册表 |
| native-devtools | `npx -y native-devtools-mcp` | 辅助 — OCR/模板匹配/Android |
| puppeteer | `npx -y @kirkdeam/puppeteer-mcp-server` | 浏览器自动化 |

全部配置在 [d:\桌面\lv老师的知识库\.mcp.json](d:\桌面\lv老师的知识库\.mcp.json)。

## Python 引擎

- `desktop-core.py` — 核心 API: Desktop().see() / find() / click() / type() / focus() / windows()
- `wechat-sender.py` — 微信自动发送（文本/图片/文件）
- `window-manager.py` — 窗口管理（列表/查找/激活/平铺/截图）

Python 环境: `D:/桌面/python-env/Scripts/python.exe`

## 已安装关键包

PyAutoGUI, EasyOCR, pygetwindow, pynput, pywinauto, mss, keyboard, PaddlePaddle, PaddleX

## 安全机制

- FAILSAFE: 鼠标移到屏幕四角立即中止
- 每次操作前自动截图留底
- settings.json deny 规则阻止 rm -rf / sudo / force push

**Why:** 用户要求 AI 能完全操控 Windows 桌面——截屏看懂屏幕、定位 UI 元素、模拟鼠标键盘、管理窗口文件。经过 6 个 GitHub 项目审计后选定 terminator (UIA) + windows-mcp + native-devtools 三合一的 MCP 方案，搭配 PyAutoGUI + EasyOCR 的 Python 脚本引擎作为补充。

**How to apply:** Claude Code 重启后 MCP 服务器自动连接。Python 脚本通过 `D:/桌面/python-env/Scripts/python.exe .claude/skills/desktop-automation/scripts/<script>.py` 调用。MCP 工具由 Claude Agent 自动选择合适的来用。
