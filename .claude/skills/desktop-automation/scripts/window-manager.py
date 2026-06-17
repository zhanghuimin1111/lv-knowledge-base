"""
窗口管理器 — 高级窗口操控
"""

import sys
import time
import json
import io
from pathlib import Path

# Fix GBK encoding on Windows
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

try:
    import pygetwindow as gw
except ImportError:
    print("需要安装 pygetwindow: pip install pygetwindow")
    sys.exit(1)

SCRIPT_DIR = Path(__file__).parent
SKILL_DIR = SCRIPT_DIR.parent
SCREENSHOT_DIR = SKILL_DIR / "screenshots"
SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)


def list_all(contains=""):
    """列出所有窗口"""
    windows = gw.getAllWindows()
    result = []
    for w in windows:
        if not w.title or w.title in ("", " "):
            continue
        if contains and contains.lower() not in w.title.lower():
            continue
        result.append(
            {
                "title": w.title,
                "left": w.left,
                "top": w.top,
                "width": w.width,
                "height": w.height,
                "visible": w.visible,
                "minimized": w.isMinimized,
            }
        )
    return result


def find_window(title_contains):
    """查找窗口"""
    wins = gw.getWindowsWithTitle(title_contains)
    if not wins:
        print(f"未找到: '{title_contains}'")
        return None
    w = wins[0]
    return {
        "title": w.title,
        "left": w.left,
        "top": w.top,
        "width": w.width,
        "height": w.height,
    }


def focus(title_contains):
    """激活窗口"""
    wins = gw.getWindowsWithTitle(title_contains)
    if not wins:
        print(f"未找到: '{title_contains}'")
        return False
    w = wins[0]
    if w.isMinimized:
        w.restore()
    w.activate()
    time.sleep(0.5)
    print(f"已激活: '{w.title}'")
    return True


def move_resize(title_contains, left, top, width, height):
    """移动并缩放窗口"""
    wins = gw.getWindowsWithTitle(title_contains)
    if not wins:
        print(f"未找到: '{title_contains}'")
        return False
    w = wins[0]
    w.moveTo(left, top)
    w.resizeTo(width, height)
    print(f"已移动: '{w.title}' → ({left},{top}) {width}x{height}")
    return True


def tile_windows(layout="left-right"):
    """平铺窗口"""
    windows = [w for w in gw.getAllWindows() if w.title and w.visible and not w.isMinimized]
    # 按面积排序，取前 2 个最大的
    windows.sort(key=lambda w: w.width * w.height, reverse=True)
    windows = windows[:2]

    if len(windows) < 2:
        print("至少需要 2 个可见窗口")
        return

    screen_w, screen_h = gw.getScreenSize()

    if layout == "left-right":
        move_resize(windows[0].title, 0, 0, screen_w // 2, screen_h)
        move_resize(windows[1].title, screen_w // 2, 0, screen_w // 2, screen_h)
    elif layout == "top-bottom":
        move_resize(windows[0].title, 0, 0, screen_w, screen_h // 2)
        move_resize(windows[1].title, 0, screen_h // 2, screen_w, screen_h // 2)

    print(f"已平铺: {layout}")


def screenshot_window(title_contains, name=None):
    """截取指定窗口"""
    import pyautogui

    wins = gw.getWindowsWithTitle(title_contains)
    if not wins:
        print(f"未找到: '{title_contains}'")
        return
    w = wins[0]
    region = (w.left, w.top, w.width, w.height)
    if name is None:
        name = title_contains.replace(" ", "_")
    path = SCREENSHOT_DIR / f"{name}.png"
    img = pyautogui.screenshot(region=region)
    img.save(str(path))
    print(f"已截图: {path}")
    return str(path)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="窗口管理器")
    sub = parser.add_subparsers(dest="cmd")

    sub.add_parser("list", help="列出所有窗口").add_argument("--contains", default="")

    p_find = sub.add_parser("find", help="查找窗口")
    p_find.add_argument("title")

    p_focus = sub.add_parser("focus", help="激活窗口")
    p_focus.add_argument("title")

    p_move = sub.add_parser("move", help="移动/缩放窗口")
    p_move.add_argument("title")
    p_move.add_argument("--left", type=int, default=0)
    p_move.add_argument("--top", type=int, default=0)
    p_move.add_argument("--width", type=int, default=800)
    p_move.add_argument("--height", type=int, default=600)

    p_tile = sub.add_parser("tile", help="平铺窗口")
    p_tile.add_argument("--layout", default="left-right", choices=["left-right", "top-bottom"])

    p_ss = sub.add_parser("screenshot", help="截取窗口")
    p_ss.add_argument("title")
    p_ss.add_argument("--name", default=None)

    args = parser.parse_args()

    if args.cmd == "list":
        wins = list_all(args.contains)
        for w in wins:
            status = "[*]" if not w["minimized"] else "[_]"
            print(f"{status} [{w['width']}x{w['height']}] {w['title']}")

    elif args.cmd == "find":
        w = find_window(args.title)
        if w:
            print(json.dumps(w, indent=2))

    elif args.cmd == "focus":
        focus(args.title)

    elif args.cmd == "move":
        move_resize(args.title, args.left, args.top, args.width, args.height)

    elif args.cmd == "tile":
        tile_windows(args.layout)

    elif args.cmd == "screenshot":
        screenshot_window(args.title, args.name)

    else:
        parser.print_help()
