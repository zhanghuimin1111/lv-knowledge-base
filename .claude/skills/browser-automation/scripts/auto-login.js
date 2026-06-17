/**
 * 自动化登录 & 会话管理
 *
 * 核心能力：
 * - 根据配置自动填写登录表单并提交
 * - 登录成功/失败自动检测
 * - Cookie 持久化（下次免登录）
 * - 验证码检测 & 人工介入提示
 *
 * 调用方式：
 *   node auto-login.js --config login-config.json
 *   node auto-login.js --config login-config.json --restore-only
 */

const {
  createStealthBrowser,
  saveSession,
  screenshot,
  randomDelay,
  humanType,
  SESSION_DIR,
} = require("./browser-config");
const fs = require("fs");
const path = require("path");

// ============== 登录流程 ==============

/**
 * 检查页面是否已登录
 */
async function checkLoggedIn(page, loggedInSelector) {
  try {
    await page.waitForSelector(loggedInSelector, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * 检测验证码
 */
async function detectCaptcha(page) {
  const captchaPatterns = [
    'iframe[src*="captcha"]',
    'iframe[src*="turnstile"]',
    'iframe[src*="recaptcha"]',
    "#captcha",
    ".captcha",
    ".verification",
    '[id*="captcha"]',
    '[class*="captcha"]',
  ];

  for (const sel of captchaPatterns) {
    const el = await page.$(sel);
    if (el) {
      const isVisible = await el.boundingBox();
      if (isVisible) return { detected: true, selector: sel };
    }
  }
  return { detected: false };
}

/**
 * 执行登录
 *
 * @param {Page} page
 * @param {Object} config - 登录配置
 * @param {string} config.loginUrl - 登录页面 URL
 * @param {string} config.usernameSelector
 * @param {string} config.passwordSelector
 * @param {string} config.submitSelector
 * @param {string} config.username - 用户名
 * @param {string} config.password - 密码
 * @param {string} config.loggedInSelector - 登录成功后页面才有的元素
 * @param {string} [config.extraSteps] - 额外步骤（如：先点"密码登录"tab）
 * @param {number} [config.waitAfterLogin] - 登录后等待秒数，默认 3
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function performLogin(page, config) {
  const {
    loginUrl,
    usernameSelector,
    passwordSelector,
    submitSelector,
    username,
    password,
    loggedInSelector,
    extraSteps = [],
    waitAfterLogin = 3,
  } = config;

  // 1. 导航到登录页
  console.log(`[login] 导航到登录页: ${loginUrl}`);
  await page.goto(loginUrl, {
    waitUntil: "networkidle2",
    timeout: 30000,
  });
  await randomDelay(1000, 2000);

  // 2. 执行额外步骤（如切换登录方式、同意协议等）
  for (const step of extraSteps) {
    console.log(`[login] 额外步骤: ${step.description || step.selector}`);
    if (step.selector) {
      await page.waitForSelector(step.selector, { timeout: 5000 });
      await page.click(step.selector);
      await randomDelay(500, 1500);
    }
  }

  // 3. 填写用户名
  console.log("[login] 填写用户名...");
  await humanType(page, usernameSelector, username);

  // 4. 填写密码
  console.log("[login] 填写密码...");
  await humanType(page, passwordSelector, password);

  await screenshot(page, "login_before_submit");

  // 5. 点击提交
  console.log("[login] 提交登录...");
  await page.waitForSelector(submitSelector, { visible: true });
  await page.click(submitSelector);

  // 6. 等待登录结果
  await randomDelay(waitAfterLogin * 1000, (waitAfterLogin + 2) * 1000);

  // 7. 检测验证码
  const captcha = await detectCaptcha(page);
  if (captcha.detected) {
    await screenshot(page, "captcha_detected");
    console.warn(
      "[login] ⚠️ 检测到验证码！请手动完成验证，或使用 2Captcha 服务。"
    );
    // 等待人工处理（最多 120 秒）
    console.log("[login] 等待验证码处理（最多 120 秒）...");
    try {
      await page.waitForFunction(
        (sel) => !document.querySelector(sel),
        { timeout: 120000 },
        captcha.selector
      );
      console.log("[login] 验证码已通过");
    } catch {
      return { success: false, error: "验证码超时" };
    }
  }

  // 8. 验证登录状态
  const isLoggedIn = await checkLoggedIn(page, loggedInSelector);
  if (isLoggedIn) {
    console.log("[login] ✅ 登录成功!");
    await screenshot(page, "login_success");
    return { success: true };
  } else {
    // 检查错误提示
    const errorText = await page.evaluate(() => {
      const errorEls = document.querySelectorAll(
        ".error, .alert, .warning, [class*=error], [class*=warning]"
      );
      return Array.from(errorEls)
        .map((el) => el.textContent.trim())
        .filter(Boolean)
        .join(" | ");
    });
    console.error(`[login] ❌ 登录失败: ${errorText || "未知错误"}`);
    await screenshot(page, "login_failed");
    return { success: false, error: errorText || "登录验证未通过" };
  }
}

// ============== 完整登录流程（含会话恢复） ==============

/**
 * 智能登录：先尝试恢复会话，失败则执行登录
 *
 * @param {Object} config - 登录配置（同 performLogin）
 * @param {boolean} restoreOnly - 仅尝试恢复会话，不执行登录
 * @returns {Promise<{browser: Browser, page: Page, loggedIn: boolean}>}
 */
async function smartLogin(config, restoreOnly = false) {
  const sessionName = config.sessionName || "default";

  // 先检查是否有已存会话
  const cookieFile = path.join(SESSION_DIR, `${sessionName}.cookies.json`);
  const hasSession = fs.existsSync(cookieFile);

  if (hasSession) {
    console.log(`[login] 发现已存会话: ${sessionName}，尝试恢复...`);
    const { browser, page } = await createStealthBrowser({
      headless: config.headless || false,
      sessionName,
    });

    try {
      await page.goto(config.loggedInCheckUrl || config.loginUrl, {
        waitUntil: "networkidle2",
        timeout: 30000,
      });
      await randomDelay(1000, 2000);

      const isLoggedIn = await checkLoggedIn(
        page,
        config.loggedInSelector
      );
      if (isLoggedIn) {
        console.log("[login] ✅ 会话有效，已恢复登录状态");
        return { browser, page, loggedIn: true, recovered: true };
      }
      console.log("[login] 会话已过期，需要重新登录");
    } catch (e) {
      console.log(`[login] 会话检查失败: ${e.message}`);
    }
    await browser.close();
  }

  if (restoreOnly) {
    console.log("[login] --restore-only 模式，不执行登录");
    const { browser, page } = await createStealthBrowser({
      headless: config.headless || false,
    });
    return { browser, page, loggedIn: false, recovered: false };
  }

  // 执行登录
  const { browser, page } = await createStealthBrowser({
    headless: config.headless || false,
    sessionName,
  });

  const result = await performLogin(page, config);

  if (result.success) {
    await saveSession(page, sessionName);
    return { browser, page, loggedIn: true, recovered: false };
  }

  return { browser, page, loggedIn: false, recovered: false, error: result.error };
}

// ============== 登录配置模板生成 ==============

/**
 * 生成一个登录配置文件模板
 */
function generateConfigTemplate(platform, url) {
  const template = {
    _comment: `${platform} 登录配置 — 填写后保存为 JSON`,
    sessionName: platform.toLowerCase().replace(/\s+/g, "-"),
    loginUrl: url || "https://...",
    loggedInCheckUrl: url || "https://...",
    usernameSelector: "#username 或 input[name='username']",
    passwordSelector: "#password 或 input[name='password']",
    submitSelector: "button[type='submit'] 或 .login-btn",
    username: "你的用户名",
    password: "你的密码",
    loggedInSelector: ".user-avatar 或 .user-menu（登录后才出现的元素）",
    extraSteps: [
      // { description: "点击'密码登录'tab", selector: ".tab-password" }
    ],
    waitAfterLogin: 3,
  };
  return template;
}

// ============== CLI ==============

async function main() {
  const args = require("minimist")(process.argv.slice(2), {
    string: ["config", "session"],
    boolean: ["restore-only", "headless", "gen-template"],
    default: {},
  });

  if (args["gen-template"]) {
    const tmpl = generateConfigTemplate(
      args["gen-template"] || "未命名平台",
      args.url || ""
    );
    const outFile = args.config || "login-config.template.json";
    fs.writeFileSync(outFile, JSON.stringify(tmpl, null, 2));
    console.log(`[login] 配置模板已生成: ${outFile}`);
    process.exit(0);
  }

  if (!args.config) {
    console.error("用法: node auto-login.js --config <login-config.json>");
    console.error("       node auto-login.js --config <...> --restore-only");
    console.error("       node auto-login.js --gen-template <平台名>");
    process.exit(1);
  }

  const config = JSON.parse(fs.readFileSync(args.config, "utf-8"));
  if (args.headless) config.headless = true;

  const result = await smartLogin(config, args["restore-only"]);
  console.log(
    `[login] 结果: loggedIn=${result.loggedIn}, recovered=${result.recovered}`
  );

  // 不关闭浏览器，让调用者继续操作
  if (!result.loggedIn && !args["restore-only"]) {
    console.error("[login] 登录失败:", result.error);
    await result.browser.close();
    process.exit(1);
  }

  // 保持浏览器打开（等待 Ctrl+C）
  console.log("[login] 浏览器保持打开，按 Ctrl+C 退出...");
  process.on("SIGINT", async () => {
    console.log("\n[login] 正在关闭...");
    await result.browser.close();
    process.exit(0);
  });
}

if (require.main === module) {
  main().catch((err) => {
    console.error("[login] 致命错误:", err.message);
    process.exit(1);
  });
}

module.exports = {
  performLogin,
  smartLogin,
  checkLoggedIn,
  detectCaptcha,
  generateConfigTemplate,
};
