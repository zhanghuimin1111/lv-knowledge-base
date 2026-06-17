/**
 * 浏览器自动化 — 统一配置 & Stealth 引擎
 *
 * 集中管理 Puppeteer 的反检测配置、代理设置、会话持久化。
 * 所有脚本引用此模块获取预配置的 browser/page 实例。
 *
 * @see https://pptr.dev/guides/configuration
 * @see https://github.com/berstend/puppeteer-extra
 */

const puppeteer = require("puppeteer-extra");
const StealthPlugin = require("puppeteer-extra-plugin-stealth");
const fs = require("fs");
const path = require("path");

// --------------- 常量 ---------------
const CACHE_DIR =
  process.env.PUPPETEER_CACHE_DIR ||
  path.join("D:", "桌面", "puppeteer-cache");

const SESSION_DIR = path.join(__dirname, "..", "sessions");
const SCREENSHOT_DIR = path.join(__dirname, "..", "screenshots");

// 确保目录存在
[SESSION_DIR, SCREENSHOT_DIR].forEach((d) => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

// --------------- 中国常用 UA 池 ---------------
const UA_POOL = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
];

// --------------- 核心：Stealth 浏览器启动 ---------------

/**
 * 创建一个预配置了反检测的浏览器实例
 *
 * @param {Object} opts
 * @param {boolean} opts.headless - 默认 false（开发时可见）
 * @param {string}  opts.proxy    - 代理地址，如 "http://user:pass@host:port"
 * @param {string}  opts.sessionName - 会话名，用于持久化 cookies
 * @param {number}  opts.width    - 视口宽度，默认 1366
 * @param {number}  opts.height   - 视口高度，默认 768
 * @param {boolean} opts.useStealth - 启用 stealth 插件，默认 true
 * @returns {Promise<{browser: Browser, page: Page}>}
 */
async function createStealthBrowser(opts = {}) {
  const {
    headless = false,
    proxy = null,
    sessionName = null,
    width = 1366,
    height = 768,
    useStealth = true,
  } = opts;

  // Stealth 插件
  if (useStealth) {
    try {
      puppeteer.use(StealthPlugin());
    } catch (e) {
      console.warn(
        "[warn] puppeteer-extra-plugin-stealth 未安装，跳过 stealth"
      );
    }
  }

  // 浏览器启动参数
  const launchArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-blink-features=AutomationControlled",
    "--disable-dev-shm-usage",
    "--disable-infobars",
    "--window-size=" + width + "," + height,
    "--lang=zh-CN",
  ];

  if (proxy) {
    launchArgs.push(`--proxy-server=${proxy}`);
  }

  const launchOpts = {
    headless: headless,
    args: launchArgs,
    defaultViewport: null, // 由页面自行设置
    // 不指定 executablePath，让 Puppeteer 从 PUPPETEER_CACHE_DIR 自动发现
  };

  // 如果指定了会话名，使用持久化 userDataDir
  if (sessionName) {
    const userDataDir = path.join(SESSION_DIR, sessionName);
    launchOpts.userDataDir = userDataDir;
    console.log(`[session] 使用持久会话: ${sessionName}`);
  }

  const browser = await puppeteer.launch(launchOpts);
  const page = await browser.newPage();

  // ---- 注入反检测脚本（在任何页面脚本之前执行） ----
  const cdpSession = await page.target().createCDPSession();
  await cdpSession.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      // 隐藏 webdriver 标记
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });

      // 伪装硬件信息
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
      Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });

      // 伪装插件数量（真实 Chrome 通常有几个内置插件）
      Object.defineProperty(navigator, 'plugins', {
        get: () => {
          const plugins = [1, 2, 3, 4, 5];
          plugins.item = (i) => plugins[i];
          plugins.namedItem = () => null;
          plugins.refresh = () => {};
          return plugins;
        }
      });

      // 伪装 languages
      Object.defineProperty(navigator, 'languages', {
        get: () => ['zh-CN', 'zh', 'en-US', 'en']
      });

      // 移除 PhantomJS 痕迹
      delete window.callPhantom;
    `,
  });

  // 随机 UA
  const ua = UA_POOL[Math.floor(Math.random() * UA_POOL.length)];
  await page.setUserAgent(ua);

  // 视口 + 微随机化
  const jitterW = Math.floor(Math.random() * 40);
  const jitterH = Math.floor(Math.random() * 30);
  await page.setViewport({
    width: width + jitterW,
    height: height + jitterH,
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  });

  // 设置中文语言和时区
  await page.setExtraHTTPHeaders({
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
  });
  await page.emulateTimezone("Asia/Shanghai");

  // 如果会话名存在且有已存 cookies，恢复之
  if (sessionName) {
    const cookieFile = path.join(SESSION_DIR, `${sessionName}.cookies.json`);
    if (fs.existsSync(cookieFile)) {
      const cookies = JSON.parse(fs.readFileSync(cookieFile, "utf-8"));
      await page.setCookie(...cookies);
      console.log(`[session] 已恢复 ${cookies.length} 个 cookies`);
    }
  }

  return { browser, page };
}

// --------------- 会话管理 ---------------

/**
 * 保存当前页面的 cookies 到磁盘
 */
async function saveSession(page, sessionName) {
  const cookies = await page.cookies();
  const cookieFile = path.join(SESSION_DIR, `${sessionName}.cookies.json`);
  fs.writeFileSync(cookieFile, JSON.stringify(cookies, null, 2));
  console.log(`[session] 已保存 ${cookies.length} 个 cookies → ${cookieFile}`);
}

/**
 * 清除指定会话
 */
function clearSession(sessionName) {
  const cookieFile = path.join(SESSION_DIR, `${sessionName}.cookies.json`);
  if (fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile);
  const userDir = path.join(SESSION_DIR, sessionName);
  if (fs.existsSync(userDir)) {
    fs.rmSync(userDir, { recursive: true, force: true });
  }
  console.log(`[session] 已清除: ${sessionName}`);
}

// --------------- 截图辅助 ---------------

/**
 * 截图并保存到 screenshots 目录
 */
async function screenshot(page, name) {
  const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `${ts}_${name}.png`;
  const filepath = path.join(SCREENSHOT_DIR, filename);
  // 避免 fullPage 在 headless 下卡死
  await page.screenshot({ path: filepath, fullPage: false });
  console.log(`[screenshot] ${filepath}`);
  return filepath;
}

// --------------- 人类行为模拟 ---------------

/**
 * 随机延迟（模拟人类操作间隔）
 */
function randomDelay(min = 500, max = 2000) {
  const ms = Math.floor(Math.random() * (max - min) + min);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 模拟人类打字（逐字输入，带随机间隔）
 */
async function humanType(page, selector, text) {
  const el = await page.waitForSelector(selector, { visible: true });
  await el.click({ clickCount: 3 }); // 全选
  await el.press("Backspace");
  for (const char of text) {
    await el.type(char, { delay: 50 + Math.random() * 150 });
  }
  console.log(`[type] 已输入: ${text.length} 字符`);
}

/**
 * 模拟人类滚动
 */
async function humanScroll(page, distance = 300) {
  await page.evaluate((d) => {
    window.scrollBy({ top: d, behavior: "smooth" });
  }, distance);
  await randomDelay(800, 2000);
}

module.exports = {
  createStealthBrowser,
  saveSession,
  clearSession,
  screenshot,
  randomDelay,
  humanType,
  humanScroll,
  SESSION_DIR,
  SCREENSHOT_DIR,
};
