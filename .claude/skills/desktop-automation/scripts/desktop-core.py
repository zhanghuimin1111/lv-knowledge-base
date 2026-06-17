"""
桌面自动化核心引擎

统一封装 PyAutoGUI + EasyOCR + pygetwindow + mss，
提供人类级别的桌面操控 API。

核心设计原则：
- 智能定位优先（OCR 文字 → 坐标），避免硬编码
- 人类行为模拟（贝塞尔移动、随机延迟、打字波动）
- 自适应等待（屏幕变化检测替代固定 sleep）
- Fail-safe 保护（鼠标四角立即中止）

依赖: pyautogui, easyocr, pygetwindow, mss, pillow, opencv-python, numpy
"""

import pyautogui
import time
import random
import math
import os
import sys
import json
from pathlib import Path
from datetime import datetime

# Fail-safe: 鼠标移到屏幕四角立即中止
pyautogui.FAILSAFE = True
pyautogui.PAUSE = 0.1

# 路径
SCRIPT_DIR = Path(__file__).parent
SKILL_DIR = SCRIPT_DIR.parent
SCREENSHOT_DIR = SKILL_DIR / "screenshots"
SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)

# --------------- 延迟加载大型库 ---------------

_ocr_reader = None
_pygetwindow = None
_mss = None


def _get_ocr():
    global _ocr_reader
    if _ocr_reader is None:
        try:
            import easyocr
            _ocr_reader = easyocr.Reader(["ch_sim", "en"], gpu=False, verbose=False)
            print("[desktop-core] EasyOCR 已加载")
        except Exception as e:
            print(f"[desktop-core] EasyOCR 加载失败: {e}")
            _ocr_reader = False
    return _ocr_reader if _ocr_reader is not False else None


def _get_gw():
    global _pygetwindow
    if _pygetwindow is None:
        import pygetwindow as gw
        _pygetwindow = gw
    return _pygetwindow


def _get_mss():
    global _mss
    if _mss is None:
        import mss
        _mss = mss.mss
    return _mss


# --------------- 截图 ---------------

def screenshot(name=None, region=None):
    """截屏并保存"""
    if name is None:
        name = datetime.now().strftime("%H%M%S")
    filepath = SCREENSHOT_DIR / f"{name}.png"
    img = pyautogui.screenshot(region=region)
    img.save(str(filepath))
    return str(filepath), img


def screenshot_fast(name=None):
    """高速截屏 (mss, ~10x faster)"""
    mss_cls = _get_mss()
    if name is None:
        name = datetime.now().strftime("%H%M%S")
    filepath = SCREENSHOT_DIR / f"{name}.png"
    with mss_cls() as sct:
        sct.shot(output=str(filepath))
    return str(filepath)


# --------------- OCR: 看懂屏幕 ---------------

def see(region=None, confidence=0.5):
    """
    截屏 + OCR → 返回屏幕上所有文字及坐标
    Returns: [{'text': '微信', 'box': (left,top,right,bottom), 'conf': 0.95}, ...]
    """
    reader = _get_ocr()
    if not reader:
        print("[desktop-core] OCR 不可用")
        return []

    filepath, img = screenshot("ocr_temp", region=region)
    import numpy as np
    img_array = np.array(img)
    results = reader.readtext(img_array)

    texts = []
    for box, text, conf in results:
        if conf < confidence:
            continue
        (tl, tr, br, bl) = box
        left = int(tl[0])
        top = int(tl[1])
        right = int(br[0])
        bottom = int(br[1])
        texts.append({"text": text, "box": (left, top, right, bottom), "conf": conf})

    return texts


def find_text(target, confidence=0.5):
    """
    在屏幕上搜索文字 → 返回中心坐标
    Returns: (x, y) 或 None
    """
    texts = see(confidence=confidence)
    for t in texts:
        if target in t["text"]:
            box = t["box"]
            cx = (box[0] + box[2]) // 2
            cy = (box[1] + box[3]) // 2
            return (cx, cy)
    return None


def click_text(target, confidence=0.5):
    """找到屏幕上的文字并点击"""
    pos = find_text(target, confidence)
    if pos:
        move_to(pos[0], pos[1])
        pyautogui.click()
        print(f"[desktop-core] 点击 '{target}' @ {pos}")
        return True
    print(f"[desktop-core] 未找到 '{target}'")
    return False


def wait_for_text(target, timeout=30, interval=1):
    """等待屏幕上出现某个文字（自适应等待）"""
    start = time.time()
    while time.time() - start < timeout:
        pos = find_text(target)
        if pos:
            return pos
        time.sleep(interval)
    return None


# --------------- 窗口管理 ---------------

def list_windows(contains=""):
    """列出所有窗口"""
    gw = _get_gw()
    windows = gw.getAllWindows()
    result = []
    for w in windows:
        if w.title and (contains.lower() in w.title.lower() or not contains):
            result.append(
                {
                    "title": w.title,
                    "left": w.left,
                    "top": w.top,
                    "width": w.width,
                    "height": w.height,
                }
            )
    return result


def focus_window(title_contains):
    """按标题查找窗口并激活"""
    gw = _get_gw()
    windows = gw.getWindowsWithTitle(title_contains)
    if not windows:
        print(f"[desktop-core] 未找到窗口: '{title_contains}'")
        return None
    win = windows[0]
    try:
        win.activate()
        time.sleep(0.5)
        # 如果窗口最小化，恢复
        if win.isMinimized:
            win.restore()
            time.sleep(0.3)
        print(f"[desktop-core] 已激活: '{win.title}'")
        return win
    except Exception as e:
        print(f"[desktop-core] 激活失败: {e}")
        return None


def get_active_window():
    """获取当前活动窗口"""
    gw = _get_gw()
    return gw.getActiveWindow()


# --------------- 人类行为模拟 ---------------

def _bezier_curve(p0, p1, p2, p3, steps=50):
    """三次贝塞尔曲线"""
    points = []
    for t in range(steps + 1):
        t = t / steps
        x = (
            (1 - t) ** 3 * p0[0]
            + 3 * (1 - t) ** 2 * t * p1[0]
            + 3 * (1 - t) * t**2 * p2[0]
            + t**3 * p3[0]
        )
        y = (
            (1 - t) ** 3 * p0[1]
            + 3 * (1 - t) ** 2 * t * p1[1]
            + 3 * (1 - t) * t**2 * p2[1]
            + t**3 * p3[1]
        )
        points.append((int(x), int(y)))
    return points


def move_to(x, y, duration=0.3):
    """贝塞尔曲线移动鼠标（模拟人类）"""
    start_x, start_y = pyautogui.position()

    # 如果距离很近，直接移动
    dist = math.sqrt((x - start_x) ** 2 + (y - start_y) ** 2)
    if dist < 50:
        pyautogui.moveTo(x, y, duration=min(duration, 0.1))
        return

    # 生成两个随机控制点
    cp1_x = start_x + (x - start_x) * random.uniform(0.3, 0.5) + random.randint(-50, 50)
    cp1_y = start_y + (y - start_y) * random.uniform(0.2, 0.4) + random.randint(-30, 30)
    cp2_x = start_x + (x - start_x) * random.uniform(0.6, 0.8) + random.randint(-40, 40)
    cp2_y = start_y + (y - start_y) * random.uniform(0.5, 0.7) + random.randint(-20, 20)

    curve = _bezier_curve(
        (start_x, start_y), (cp1_x, cp1_y), (cp2_x, cp2_y), (x, y), steps=30
    )

    step_duration = duration / len(curve)
    for px, py in curve:
        pyautogui.moveTo(px, py, duration=step_duration * 0.5)


def type_like_human(text, wpm=60):
    """模拟人类打字速度（wpm: 字/分钟）"""
    # 平均每个单词 5 个字符，wpm 转 cpm
    cpm = wpm * 5
    avg_delay = 60.0 / cpm

    for char in text:
        pyautogui.typewrite(char)
        # 加入自然波动
        delay = avg_delay * random.uniform(0.5, 1.8)
        # 空格和标点后稍微停顿
        if char in " ,.!?;:，。！？；：":
            delay *= random.uniform(1.5, 3.0)
        time.sleep(delay)


def random_sleep(min_ms=300, max_ms=1500):
    """随机延迟"""
    time.sleep(random.uniform(min_ms, max_ms) / 1000.0)


# --------------- 屏幕变化检测 ---------------

def wait_for_change(region=None, timeout=30, threshold=0.05):
    """
    等待屏幕指定区域发生变化（自适应替代固定 sleep）
    Returns: True 如果检测到变化, False 如果超时
    """
    import numpy as np
    import cv2

    _, prev_img = screenshot("change_before", region=region)
    prev_array = np.array(prev_img)

    start = time.time()
    while time.time() - start < timeout:
        time.sleep(0.5)
        _, curr_img = screenshot("change_after", region=region)
        curr_array = np.array(curr_img)

        diff = cv2.absdiff(prev_array, curr_array)
        change_pct = np.sum(diff > 30) / diff.size

        if change_pct > threshold:
            return True
        prev_array = curr_array

    return False


# --------------- 键盘操作 ---------------

def hotkey(*keys):
    """按下组合键"""
    pyautogui.hotkey(*keys)


def press(key):
    """按下单个键"""
    pyautogui.press(key)


# --------------- 主类 ---------------

class Desktop:
    """统一桌面操控接口"""

    def __init__(self):
        self.screenshot_dir = SCREENSHOT_DIR

    def see(self, region=None, confidence=0.5):
        return see(region, confidence)

    def find(self, text, confidence=0.5):
        return find_text(text, confidence)

    def click(self, text=None, x=None, y=None):
        if text:
            return click_text(text)
        elif x is not None and y is not None:
            move_to(x, y)
            pyautogui.click()
            return True
        return False

    def type(self, text, wpm=60):
        type_like_human(text, wpm)

    def press(self, key):
        press(key)

    def hotkey(self, *keys):
        hotkey(*keys)

    def move(self, x, y, duration=0.3):
        move_to(x, y, duration)

    def focus(self, title):
        return focus_window(title)

    def windows(self, title_contains=""):
        return list_windows(title_contains)

    def screenshot(self, name=None):
        return screenshot_fast(name)

    def wait_text(self, text, timeout=30):
        return wait_for_text(text, timeout)

    def wait_change(self, region=None, timeout=30):
        return wait_for_change(region, timeout)

    def sleep(self, min_ms=300, max_ms=1500):
        random_sleep(min_ms, max_ms)

    def scroll(self, clicks=-3):
        pyautogui.scroll(clicks)


# --------------- CLI ---------------

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="桌面自动化核心引擎")
    sub = parser.add_subparsers(dest="cmd")

    # see — OCR 识别屏幕文字
    p_see = sub.add_parser("see", help="截屏 + OCR 识别所有文字")
    p_see.add_argument("--conf", type=float, default=0.5)
    p_see.add_argument("--output", type=str, default=None)

    # find — 搜索屏幕文字
    p_find = sub.add_parser("find", help="搜索屏幕上指定文字的位置")
    p_find.add_argument("text")
    p_find.add_argument("--conf", type=float, default=0.5)

    # click — 点击屏幕上的文字
    p_click = sub.add_parser("click", help="点击屏幕上的文字")
    p_click.add_argument("text")

    # windows — 列出窗口
    p_win = sub.add_parser("windows", help="列出窗口")
    p_win.add_argument("--contains", type=str, default="")

    # focus — 激活窗口
    p_focus = sub.add_parser("focus", help="激活窗口")
    p_focus.add_argument("title")

    # type — 打字
    p_type = sub.add_parser("type", help="模拟人类打字")
    p_type.add_argument("text")

    args = parser.parse_args()
    d = Desktop()

    if args.cmd == "see":
        texts = d.see(confidence=args.conf)
        for t in texts:
            print(f"[{t['conf']:.2f}] {t['text']} @ {t['box']}")
        if args.output:
            with open(args.output, "w", encoding="utf-8") as f:
                json.dump(texts, f, ensure_ascii=False, indent=2)

    elif args.cmd == "find":
        pos = d.find(args.text, confidence=args.conf)
        if pos:
            print(f"找到 '{args.text}' @ ({pos[0]}, {pos[1]})")
        else:
            print(f"未找到 '{args.text}'")

    elif args.cmd == "click":
        ok = d.click(args.text)
        print("成功" if ok else "失败")

    elif args.cmd == "windows":
        wins = d.windows(args.contains)
        for w in wins:
            print(f"[{w['width']}x{w['height']}] {w['title']}")

    elif args.cmd == "focus":
        win = d.focus(args.title)
        print(f"已激活" if win else "未找到")

    elif args.cmd == "type":
        d.type(args.text)

    else:
        parser.print_help()
