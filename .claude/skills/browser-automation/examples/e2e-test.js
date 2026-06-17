/**
 * 快速烟雾测试：搜索百度 + 提取结果 + 截图
 * 验证 browser-automation skill 链路完整可用
 */
const {
  createStealthBrowser,
  screenshot,
  humanType,
  randomDelay,
} = require("../scripts/browser-config");
const { extractFields } = require("../scripts/scrape-page");

(async () => {
  const { browser, page } = await createStealthBrowser({
    headless: true,
  });

  try {
    // 1. 打开百度
    console.log("[e2e] 1/4 打开百度...");
    await page.goto("https://www.baidu.com", {
      waitUntil: "networkidle2",
      timeout: 30000,
    });
    console.log("[e2e]   标题:", await page.title());

    // 2. 搜索
    console.log("[e2e] 2/4 搜索...");
    await humanType(page, "#kw", "puppeteer 自动化");
    await page.click("#su");
    await randomDelay(2000, 4000);

    // 3. 提取结果
    console.log("[e2e] 3/4 提取搜索结果...");
    const results = await page.evaluate(() => {
      const items = document.querySelectorAll(".result, .c-container");
      return Array.from(items)
        .slice(0, 5)
        .map((el) => ({
          title: el.querySelector("h3")?.textContent?.trim() || "",
          abstract: el.querySelector(".c-abstract")?.textContent?.trim() || "",
          link: el.querySelector("a")?.href || "",
        }));
    });
    results.forEach((r, i) =>
      console.log(`  ${i + 1}. ${r.title.substring(0, 50)}`),
    );

    // 4. 截图
    console.log("[e2e] 4/4 截图...");
    await screenshot(page, "e2e_baidu_search");

    console.log(`[e2e] ✅ 完成! 采集到 ${results.length} 条结果`);
  } catch (err) {
    console.error("[e2e] ❌ 失败:", err.message);
  } finally {
    await browser.close();
    console.log("[e2e] 浏览器已关闭");
  }
})();
