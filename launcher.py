"""
自动化启动器 — 浏览器采集 + 桌面操控

用法:
  python launcher.py browser "搜索京东蓝牙耳机，提取前10条"
  python launcher.py desktop "打开记事本写Hello World"
  python launcher.py wechat "给王文硕发你好"
"""

import sys
import os
from pathlib import Path
from dotenv import load_dotenv

# 加载配置（D盘）
load_dotenv("D:/桌面/automation-config/.env")

DEEPSEEK_KEY = os.getenv("DEEPSEEK_API_KEY")
DEEPSEEK_URL = os.getenv("DEEPSEEK_BASE_URL")
DEEPSEEK_MODEL = os.getenv("DEEPSEEK_MODEL")

CHROME_PATH = "D:/桌面/puppeteer-cache/chrome/win64-149.0.7827.22/chrome-win64/chrome.exe"


async def run_browser(task):
    """浏览器自动化 — browser-use + DeepSeek 原生 API"""
    from langchain_openai import ChatOpenAI
    from browser_use import Agent, Browser, BrowserConfig

    print(f"\n🌐 浏览器任务: {task}\n")

    browser = Browser(
        config=BrowserConfig(
            chrome_instance_path=CHROME_PATH,
            headless=False,  # 能看到浏览器操作
        )
    )

    agent = Agent(
        task=task,
        llm=ChatOpenAI(
            model="deepseek-chat",  # V3 — 支持 function calling，V4 Pro 的 thinking 模式冲突
            base_url=DEEPSEEK_URL,
            api_key=DEEPSEEK_KEY,
            temperature=0.1,
        ),
        browser=browser,
        use_vision=False,  # DeepSeek 不支持视觉
    )

    result = await agent.run()
    print(f"\n✅ 完成: {result}")
    return result


async def run_desktop(task):
    """桌面自动化 — 预留 zagents/Friday 接口"""
    print(f"\n🖥️ 桌面任务: {task}")
    print("  (桌面 Agent 接口 — 待 zagents 安装后启用)")
    # TODO: 集成 zagents CLI 或 Friday
    return None


# ============== CLI ==============
if __name__ == "__main__":
    import asyncio

    if len(sys.argv) < 3:
        print("用法: python launcher.py <browser|desktop|wechat> <任务描述>")
        print("示例: python launcher.py browser '搜索京东蓝牙耳机'")
        sys.exit(1)

    mode = sys.argv[1]
    task = " ".join(sys.argv[2:])

    if mode == "browser":
        asyncio.run(run_browser(task))
    elif mode == "desktop":
        asyncio.run(run_desktop(task))
    else:
        print(f"未知模式: {mode}")
        sys.exit(1)
