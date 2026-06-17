import pyautogui, time, os, sys

# ===== 环境变量（PaddleOCR用D盘模型）=====
os.environ['PADDLE_PDX_HOME'] = 'D:/桌面/paddlex-models'
os.environ['PADDLE_PDX_MODEL_DIR'] = 'D:/桌面/paddlex-models'
os.environ['KMP_DUPLICATE_LIB_OK'] = 'TRUE'

pyautogui.FAILSAFE = True
OUTPUT = 'd:/桌面/lv老师的知识库'

def screenshot(name):
    path = f'{OUTPUT}/{name}.png'
    pyautogui.screenshot(path)
    print(f'[screenshot] {name}')

def main():
    print('[1/5] Alt+Tab to WeChat')
    pyautogui.keyDown('alt')
    pyautogui.press('tab')
    pyautogui.keyUp('alt')
    time.sleep(1.5)
    screenshot('s1_focused')

    print('[2/5] Ctrl+F search')
    pyautogui.hotkey('ctrl', 'f')
    time.sleep(1)
    pyautogui.hotkey('ctrl', 'a')
    pyautogui.write('张咏江', interval=0.1)
    time.sleep(2)
    screenshot('s2_search')

    print('[3/5] Open chat')
    pyautogui.press('enter')
    time.sleep(1.5)
    screenshot('s3_chat')

    print('[4/5] Type message')
    pyautogui.write('你好, 这是一条自动化测试消息', interval=0.05)
    time.sleep(0.3)
    screenshot('s4_typed')

    print('[5/5] Send')
    pyautogui.press('enter')
    time.sleep(0.5)
    screenshot('s5_sent')

    # OCR验证
    print("\n[OCR] Verify send status")
    try:
        from paddleocr import PaddleOCR
        ocr = PaddleOCR(lang='ch')
        result = ocr.ocr(f'{OUTPUT}/s5_sent.png')
        if result and result[0]:
            texts = [line[1][0] for line in result[0] if line[1][1] > 0.3]
            print("Screen texts:", texts)
            if any('你' in t for t in texts):
                print("[OK] Message appears sent")
        else:
            print("未识别出文字")
    except Exception as e:
        print(f"OCR跳过: {e}")

    print("\n✅ 完成! 请检查微信")

if __name__ == '__main__':
    main()