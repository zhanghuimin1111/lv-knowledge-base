import pyautogui, subprocess, time
pyautogui.FAILSAFE = True

print("=== 聚焦微信窗口 ===")
# Alt+Tab 一次切换到上一个窗口 (大概率是微信)
pyautogui.keyDown('alt')
time.sleep(0.1)
pyautogui.press('tab')
pyautogui.keyUp('alt')
time.sleep(1)

# 截图看当前状态
img = pyautogui.screenshot()
img.save('d:/桌面/lv老师的知识库/step1_focused.png')
print("截图 step1_focused.png")

# OCR识别验证
try:
    from paddleocr import PaddleOCR
    ocr = PaddleOCR(lang='ch')
    result = ocr.ocr('d:/桌面/lv老师的知识库/step1_focused.png')
    if result and result[0]:
        print("屏幕文本:")
        for line in result[0]:
            t = line[1][0]
            c = line[1][1]
            if c > 0.3:
                print(f"  [{t}]")
    else:
        print("(未识别到文字)")
except Exception as e:
    print(f"OCR跳过: {e}")

print("\n=== Ctrl+F 搜索联系人 ===")
pyautogui.hotkey('ctrl', 'f')
time.sleep(1.2)
pyautogui.hotkey('ctrl', 'a')
pyautogui.write('张咏江', interval=0.1)
time.sleep(1.5)

# 截图看搜索结果
pyautogui.screenshot('d:/桌面/lv老师的知识库/step2_search.png')

# 回车选择第一个结果
pyautogui.press('enter')
time.sleep(1)

# 截图看聊天窗口
pyautogui.screenshot('d:/桌面/lv老师的知识库/step3_chat.png')

# 输入并发送
print("=== 输入消息 ===")
pyautogui.write('你好呀，自动化测试消息 ^_^', interval=0.06)
time.sleep(0.3)
pyautogui.press('enter')

time.sleep(0.5)
pyautogui.screenshot('d:/桌面/lv老师的知识库/step4_sent.png')
print("完成! 请查看微信确认")