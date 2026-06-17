# Desktop Automation Skill

全面桌面自动化 — AI 直接操控 Windows 桌面、窗口、文件、应用。

## When to Use
- 需要操控桌面应用（微信、Excel、记事本、ERP 等）
- 需要截屏 + OCR 识别屏幕内容
- 需要窗口管理（查找/激活/缩放/关闭窗口）
- 需要模拟人类鼠标键盘操作
- 需要文件批量操作（重命名/分类/整理）
- 用户说"打开xx应用"、"给xx发微信"、"操作桌面"、"操控电脑"

## 三层火力架构

```
┌──────────────────────────────────────────────────┐
│  Layer 3: MCP 桌面控制 (AI 直接操控)              │
│  terminator + windows-mcp + native-devtools-mcp   │
│  → Claude 能"看见"屏幕并操控任何 Windows 应用     │
│  → ~100 个 MCP 工具可用                          │
├──────────────────────────────────────────────────┤
│  Layer 2: Python 脚本引擎 (复杂流程编排)           │
│  PyAutoGUI + EasyOCR + pygetwindow + pynput       │
│  → 微信自动发送、Excel 填表、ERP 操作等            │
├──────────────────────────────────────────────────┤
│  Layer 1: 浏览器自动化 (Web 端)                   │
│  Puppeteer + Stealth + MCP puppeteer               │
│  → 电商采集、自动登录、网页填表                    │
└──────────────────────────────────────────────────┘
```

## MCP 工具速查（Layer 3 — 首选方案）

### terminator（主力 — Playwright 风格的桌面操控）

| 工具 | 功能 | 示例 |
|------|------|------|
| `open_application` | 启动应用 | 打开记事本/微信/Excel |
| `get_windows` | 列出所有窗口 | 找到微信窗口 |
| `click_element` | 点击 UI 元素（按名称/ID/角色） | 点击"发送"按钮 |
| `type_into_element` | 在输入框中打字 | 输入消息内容 |
| `capture_screen` | 截屏（全屏/窗口/元素） | 获取当前屏幕状态 |
| `scroll_element` | 滚动 | 翻页聊天记录 |
| `get_window_tree` | 获取窗口可访问性树（DOM 结构） | 查看窗口内有哪些按钮/输入框 |
| `run_workflow` | 执行录制的 YAML 工作流 | 重复执行固定流程 |

**核心优势**: 不靠 OCR/像素！通过 Windows UIA 辅助功能树精确定位元素，类似 Playwright 的 `page.locator()`。95%+ 成功率。

### windows-mcp（辅助 — PowerShell/剪贴板/注册表）

| 工具 | 功能 |
|------|------|
| `get_system_info` | CPU/内存/磁盘/网络信息 |
| `launch_app` | 从开始菜单启动应用 |
| `switch_window` | 切换窗口 |
| `clipboard_read` / `clipboard_write` | 剪贴板读写 |
| `execute_powershell` | 执行 PowerShell 命令 |
| `list_processes` / `kill_process` | 进程管理 |
| `registry_read` / `registry_write` | 注册表操作 |

### native-devtools（辅助 — OCR/模板匹配/Android）

| 工具 | 功能 |
|------|------|
| `take_screenshot` | 截屏（全屏/窗口/区域） |
| `find_text` | OCR 文字搜索（内置 Windows OCR） |
| `find_image` | 模板匹配（找到屏幕上某个图标的位置） |
| `click` | 坐标点击 |
| `type_text` | 键盘输入 |
| `press_key` | 组合键 (Ctrl+C 等) |
| `list_windows` | 列出窗口 |
| `focus_window` | 激活窗口 |
| `adb_screenshot` / `adb_tap` | Android 设备操控 |

## Python 脚本引擎（Layer 2 — 复杂流程编排）

当 MCP 工具不够（需要复杂逻辑/循环/条件判断），用 Python 脚本。

### 核心引擎: `desktop-core.py`

```python
from scripts.desktop_core import Desktop

d = Desktop()

# 截屏 + OCR 识别所有文字
texts = d.see()  # → [{'text': '微信', 'box': (100,200,200,250)}, ...]

# 点击屏幕上的文字
d.click_text("发送")

# 在输入框中打字（带人类模拟）
d.type_like_human("你好，这是自动化测试")

# 等待屏幕上出现某个文字（自适应等待，不用固定 sleep）
d.wait_for_text("登录成功", timeout=30)

# 找到窗口并激活
d.focus_window("微信")

# 截图保存
d.screenshot("current_state.png")

# 鼠标贝塞尔曲线移动
d.move_to(500, 300, duration=0.5)
```

### 微信发送: `wechat-sender.py`

```bash
python wechat-sender.py --contact "张三" --message "你好，自动化测试"
python wechat-sender.py --contact "张三" --image "screenshot.png"
python wechat-sender.py --contact "张三" --file "report.pdf"
```

## 安全机制

| 机制 | 说明 |
|------|------|
| `pyautogui.FAILSAFE = True` | 鼠标移到屏幕左上角立即中止一切操作 |
| 操作前截图留底 | 每次操作前自动保存 `screenshots/before_*.png` |
| 超时保护 | 所有等待操作有 30 秒上限 |
| 禁止操作范围 | `deny` 规则阻止 `rm -rf C:/*`, `sudo`, 强制推送 |
| UIA 定位优先 | terminator 用辅助功能树而非像素坐标，天然更安全 |

## 常见场景配方

### 场景 1: 打开记事本写字

```
用 terminator:
1. open_application("notepad")
2. type_into_element("记事本编辑区", "Hello World")
3. capture_screen()
```

### 场景 2: 给微信好友发消息

```bash
python .claude/skills/desktop-automation/scripts/wechat-sender.py \
  --contact "张三" --message "你好，自动化测试"
```

### 场景 3: 截图 + OCR 获取屏幕内容

```bash
python -c "
from scripts.desktop_core import Desktop
d = Desktop()
texts = d.see()
for t in texts:
    print(f'{t[\"text\"]} @ {t[\"box\"]}')
"
```

### 场景 4: 批量文件整理

```bash
python .claude/skills/desktop-automation/scripts/file-organizer.py \
  --source "D:/下载" --pattern "*.pdf" --dest "D:/文档/PDF"
```

### 场景 5: 浏览器 + 桌面联动

```
1. browser-automation skill: 采集京东商品数据 → product.json
2. desktop-automation: 打开 Excel → 填入数据 → 生成图表 → 截图报告
```

## Dependencies & Paths

| 工具 | 位置 | 说明 |
|------|------|------|
| Python | `D:/桌面/python-env/Scripts/python.exe` | 所有桌面脚本 |
| PyAutoGUI | 已安装 (0.9.54) | 鼠标键盘模拟 |
| EasyOCR | 已安装 (1.7.2) | 屏幕文字识别 |
| pygetwindow | 已安装 (0.0.9) | 窗口查找与激活 |
| pynput | 已安装 (1.8.2) | 键盘鼠标监听 |
| pywinauto | 已安装 (0.6.9) | Windows 控件级自动化 |
| mss | 已安装 (10.2.0) | 高速截图 |
| PaddleOCR 模型 | `D:/桌面/paddlex-models/` | 备用 OCR |
| terminator | `npx -y terminator-mcp-agent@latest` | MCP 主力桌面操控 |
| windows-mcp | `uvx windows-mcp-server` | MCP 辅助 |
| native-devtools | `npx -y native-devtools-mcp` | MCP OCR/模板匹配 |

## Known Gotchas

- **terminator 依赖 Windows UIA** — 老旧程序（如 VB6 写的）可能 UIA 树不完整，此时退回用 PyAutoGUI 坐标点击
- **UIA 树元素名称可能和 UI 显示不一致** — 用 `get_window_tree` 先探查实际结构
- **中文输入法** — 切换到英文模式再 `type_into_element`，否则中文输入法可能拦截
- **管理员权限窗口** — terminator 需要以管理员身份运行才能操控
- **DPI 缩放** — 125%/150% 缩放会影响坐标计算，desktop-core.py 已处理
- **双显示器** — 确认目标窗口在哪个屏幕，坐标偏移需校正

## 与 browser-automation 联动

```
用户: "帮我采集京东'机械键盘'的竞品数据，自动填入 Excel 并截图"

Agent 执行流程:
1. [browser-automation] Puppeteer 采集京东数据 → keyboard_data.json
2. [desktop-automation] terminator: open_application("Excel")
3. [desktop-automation] terminator: 点击单元格 → type_into_element 填入数据
4. [desktop-automation] terminator: capture_screen 生成截图报告
5. 完成！
```

---

*Skill 版本: 1.0 | 创建: 2026-06-16 | 基于 GitHub 审计: terminator, windows-mcp, native-devtools-mcp*
