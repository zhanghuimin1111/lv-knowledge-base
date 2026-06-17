/**
 * 京东快速采集 — 多个入口尝试，找到能用的
 * 尝试: 移动搜索 / PC列表页 / 直达商品链接
 */
const {
  createStealthBrowser,
  screenshot,
  randomDelay,
  humanType,
} = require("./browser-config");
const fs = require("fs");
const path = require("path");

const KEYWORD = process.argv[2] || "蓝牙耳机";
const OUTPUT = path.join(__dirname, "..", "output", `jd_${KEYWORD}.json`);

(async () => {
  const { browser, page } = await createStealthBrowser({
    headless: false,
    sessionName: "jd-quicktest",
  });

  try {
    // ============ 尝试 1: 京东移动版搜索 ============
    console.log("[尝试1] JD 移动版搜索...");
    const mobileUrl = `https://so.m.jd.com/ware/search.action?keyword=${encodeURIComponent(KEYWORD)}&sf=11&as=0`;
    try {
      await page.goto(mobileUrl, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
      await randomDelay(2000, 3000);
    } catch (e) {
      console.log(`  导航失败: ${e.message}`);
    }

    const url1 = await page.url();
    const title1 = await page.title();
    console.log(`  URL: ${url1.substring(0, 80)}`);
    console.log(`  Title: ${title1}`);

    // 提取移动版商品
    let products = await page.evaluate(() => {
      const items = [];
      // 移动版选择器
      document.querySelectorAll(
        ".search-item, .goods-item, li, .pro-item, .ware-item, [class*=item], [class*=goods]"
      ).forEach((el) => {
        const title =
          el.querySelector(".title, [class*=name], [class*=title], h3, a")?.textContent?.trim() || "";
        const price =
          el.querySelector(".price, [class*=price], span")?.textContent?.trim() || "";
        const link = el.querySelector("a")?.href || "";
        items.push({ title, price, link });
      });
      return items.filter((i) => i.title.length > 4 && i.price);
    });

    console.log(`  提取到 ${products.length} 条`);

    if (products.length >= 5) {
      await screenshot(page, "jd_mobile_success");
      console.log("  ✅ 移动版可用！");
    } else {
      console.log("  ❌ 移动版无结果，尝试 PC 版...");

      // ============ 尝试 2: PC 搜索页 (s_new) ============
      console.log("\n[尝试2] JD PC 搜索...");
      const pcUrl = `https://search.jd.com/Search?keyword=${encodeURIComponent(KEYWORD)}&enc=utf-8&page=1`;
      try {
        await page.goto(pcUrl, {
          waitUntil: "domcontentloaded",
          timeout: 20000,
        });
      } catch (e) {
        console.log(`  导航失败: ${e.message}`);
      }
      await randomDelay(3000, 4000);
      const url2 = await page.url();
      console.log(`  URL: ${url2.substring(0, 80)}`);

      products = await page.evaluate(() => {
        const items = [];
        document.querySelectorAll(
          ".gl-item, .J_goodsList li, [data-sku], .goods-list > div, .mc > .list > li"
        ).forEach((el) => {
          const title =
            el.querySelector(".p-name em, .p-name a, [class*=name]")?.textContent?.trim() ||
            el.querySelector("a")?.textContent?.trim() ||
            "";
          const price =
            el.querySelector(".p-price i, .p-price, [class*=price]")?.textContent?.trim() || "";
          const link = el.querySelector("a")?.href || "";
          items.push({ title, price, link });
        });
        return items.filter((i) => i.title.length > 4 && i.price);
      });

      console.log(`  提取到 ${products.length} 条`);
    }

    // ============ 尝试 3: 如果还不行，去苏宁 ============
    if (products.length < 3) {
      console.log("\n[尝试3] 苏宁易购...");
      const snUrl = `https://search.suning.com/${encodeURIComponent(KEYWORD)}/`;
      try {
        await page.goto(snUrl, {
          waitUntil: "domcontentloaded",
          timeout: 20000,
        });
        await randomDelay(3000, 4000);
      } catch (e) {
        console.log(`  导航失败: ${e.message}`);
      }

      products = await page.evaluate(() => {
        const items = [];
        document.querySelectorAll(
          ".product, .item-wrap, .res-item, li.product, .general-item"
        ).forEach((el) => {
          const title =
            el.querySelector(".title-selling-point, .title, [class*=name] a")?.textContent?.trim() || "";
          const price =
            el.querySelector(".def-price, .price, [class*=price]")?.textContent?.trim() || "";
          const link = el.querySelector("a")?.href || "";
          items.push({ title, price, link });
        });
        return items.filter((i) => i.title.length > 4 && i.price);
      });

      console.log(`  提取到 ${products.length} 条`);
      if (products.length > 0) {
        await screenshot(page, "suning_success");
      }
    }

    // 打印结果
    console.log(`\n${"=".repeat(50)}`);
    console.log(`  最终结果: ${products.length} 条商品`);
    if (products.length > 0) {
      products.slice(0, 8).forEach((p, i) => {
        console.log(
          `  ${i + 1}. [${(p.price || "").substring(0, 15)}] ${(p.title || "").substring(0, 50)}`
        );
      });
    } else {
      console.log("  ⚠️ 所有入口均被拦截");
      console.log("  建议: 手动登录 JD 后再采集，或使用代理 IP");
    }

    fs.writeFileSync(OUTPUT, JSON.stringify(products, null, 2), "utf-8");
    console.log(`\n  💾 已保存: ${OUTPUT}`);
  } catch (err) {
    console.error("失败:", err.message);
  } finally {
    await browser.close();
  }
})();
