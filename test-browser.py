"""
browser-use + DeepSeek V4 native — smoke test
"""
import asyncio, os, sys, io
from pathlib import Path
from dotenv import load_dotenv

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

load_dotenv("D:/桌面/automation-config/.env")

CHROME = "D:/桌面/puppeteer-cache/chrome/win64-149.0.7827.22/chrome-win64/chrome.exe"
KEY = os.getenv("DEEPSEEK_API_KEY", "")


async def test():
    from browser_use import Agent, Browser, BrowserProfile
    from browser_use.llm.deepseek.chat import ChatDeepSeek

    print("=" * 50)
    print("  browser-use + DeepSeek V4 smoke test")
    print("=" * 50)

    if not Path(CHROME).exists():
        print(f"[FAIL] Chrome not found: {CHROME}")
        return
    print(f"[OK] Chrome ready")
    print(f"[OK] API Key: {KEY[:15]}...{KEY[-4:]}")

    llm = ChatDeepSeek(
        model="deepseek-chat",  # V3 没有强制思考模式，支持 function calling
        api_key=KEY,
        temperature=0.1,
    )

    browser = Browser(
        browser_profile=BrowserProfile(
            chrome_instance_path=CHROME,
            headless=False,
        )
    )

    agent = Agent(
        task="Go to baidu.com, search for 'today weather', tell me the first result title",
        llm=llm,
        browser=browser,
        use_vision=False,
    )

    print("\n[RUN] Starting browser...\n")
    try:
        result = await agent.run()
        print(f"\n[OK] Done! Result: {result}")
    except Exception as e:
        print(f"\n[FAIL] {e}")


if __name__ == "__main__":
    asyncio.run(test())
