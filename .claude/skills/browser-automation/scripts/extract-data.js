/**
 * 高级数据提取工具集
 *
 * 提供常见网页数据提取模式：
 * - 表格提取（HTML table → JSON）
 * - 列表提取（搜索列表、商品列表）
 * - 分页循环采集
 * - 动态加载内容（滚动加载 / 点击"加载更多"）
 * - 结构化 Schema 提取
 */

const {
  createStealthBrowser,
  randomDelay,
  humanScroll,
  saveSession,
} = require("./browser-config");
const fs = require("fs");
const path = require("path");

// ============== 表格提取 ==============

/**
 * 提取 HTML 表格为 JSON 数组
 * @param {Page} page
 * @param {string} tableSelector - 表格选择器，默认取页面第一个 table
 * @returns {Promise<Object[]>}
 */
async function extractTable(page, tableSelector = "table") {
  return await page.evaluate((sel) => {
    const table = document.querySelector(sel);
    if (!table) return [];

    const headers = [];
    const headerRow = table.querySelector("thead tr, tr:first-child");
    if (headerRow) {
      headerRow.querySelectorAll("th, td").forEach((cell) => {
        headers.push(cell.textContent.trim());
      });
    }

    const rows = [];
    const bodyRows = table.querySelectorAll(
      "tbody tr, tr:not(:first-child)"
    );
    bodyRows.forEach((row) => {
      const cells = row.querySelectorAll("td, th");
      if (cells.length === 0) return;
      const obj = {};
      cells.forEach((cell, i) => {
        const key = headers[i] || `col_${i}`;
        obj[key] = cell.textContent.trim();
      });
      rows.push(obj);
    });

    return rows;
  }, tableSelector);
}

// ============== 列表提取（通用模式） ==============

/**
 * 从搜索结果/商品列表中提取结构化数据
 *
 * 支持淘宝、京东、B站、知乎等常见网站的卡片式列表提取
 *
 * @param {Page} page
 * @param {Object} schema - { 字段名: "选择器@属性" }
 * @param {string} containerSelector - 列表容器选择器
 * @returns {Promise<Object[]>}
 */
async function extractList(page, schema, containerSelector) {
  const containers = await page.$$(containerSelector);
  const results = [];

  for (const container of containers) {
    const item = {};
    for (const [name, spec] of Object.entries(schema)) {
      const [selector, attr] = spec.split("@");
      try {
        const el = await container.$(selector);
        if (!el) {
          item[name] = "";
          continue;
        }
        if (attr === "href") {
          item[name] = await el.evaluate((n) => n.href || "");
        } else if (attr === "src") {
          item[name] = await el.evaluate((n) => n.src || "");
        } else if (attr) {
          item[name] = await el.evaluate(
            (n, a) => n.getAttribute(a) || "",
            attr
          );
        } else {
          item[name] = await el.evaluate((n) => n.textContent.trim());
        }
      } catch {
        item[name] = "";
      }
    }
    results.push(item);
  }

  return results;
}

// ============== 动态加载处理 ==============

/**
 * 滚动加载更多内容（适用于无限滚动页面）
 *
 * @param {Page} page
 * @param {number} maxScrolls - 最大滚动次数
 * @param {number} scrollDistance - 每次滚动距离
 * @param {Function} checkDone - 判断是否已加载完毕，返回 true 停止
 * @returns {Promise<number>} 实际滚动次数
 */
async function scrollToLoadMore(
  page,
  maxScrolls = 20,
  scrollDistance = 500,
  checkDone = null
) {
  let prevHeight = 0;
  let scrolls = 0;

  for (let i = 0; i < maxScrolls; i++) {
    const currentHeight = await page.evaluate(() => document.body.scrollHeight);

    if (currentHeight === prevHeight && i > 2) {
      console.log("[scroll] 页面高度不再变化，停止滚动");
      break;
    }
    prevHeight = currentHeight;

    await page.evaluate((d) => {
      window.scrollBy({ top: d, behavior: "smooth" });
    }, scrollDistance);

    await randomDelay(1000, 2500);
    scrolls++;

    // 检查是否已完成
    if (checkDone) {
      const done = await page.evaluate(checkDone);
      if (done) break;
    }
  }

  return scrolls;
}

/**
 * 循环点击"加载更多"按钮
 *
 * @param {Page} page
 * @param {string} loadMoreSelector - "加载更多"按钮选择器
 * @param {number} maxClicks - 最大点击次数
 * @returns {Promise<number>} 实际点击次数
 */
async function clickLoadMore(page, loadMoreSelector, maxClicks = 20) {
  let clicks = 0;

  for (let i = 0; i < maxClicks; i++) {
    const btn = await page.$(loadMoreSelector);
    if (!btn) {
      console.log("[load-more] 按钮不存在，停止");
      break;
    }

    const isVisible = await btn.boundingBox();
    if (!isVisible) {
      console.log("[load-more] 按钮不可见，停止");
      break;
    }

    await btn.click();
    await randomDelay(1500, 3000);
    clicks++;
  }

  return clicks;
}

// ============== 电商数据采集模板 ==============

/**
 * 电商商品数据采集（通用模板）
 *
 * @param {Object} opts
 * @param {string} opts.url - 搜索/列表页 URL
 * @param {string} opts.platform - 平台: "taobao" | "jd" | "pdd"
 * @param {number} opts.maxItems - 最大采集条数
 * @returns {Promise<Object[]>}
 */
async function scrapeEcommerce(opts) {
  const { url, platform = "generic", maxItems = 100 } = opts;

  // 各平台的选择器预设
  const PLATFORM_SELECTORS = {
    taobao: {
      container: ".item.J_MouserOnverReq, .items > div",
      title: ".title a, .J_ClickStat",
      price: ".price strong, .price em",
      sales: ".deal-cnt",
      shop: ".shopname",
      link: ".title a@href",
    },
    jd: {
      container: ".gl-item",
      title: ".p-name a em, .p-name",
      price: ".p-price i",
      sales: ".p-commit strong a",
      shop: ".p-shop",
      link: ".p-name a@href",
    },
    pdd: {
      container: "li[data-active]",
      title: ".goods-title",
      price: ".goods-price",
      sales: ".goods-sales",
      shop: ".mall-title",
      link: "a@href",
    },
  };

  const sel = PLATFORM_SELECTORS[platform] || PLATFORM_SELECTORS.jd;
  const { browser, page } = await createStealthBrowser({
    sessionName: `ecom-${platform}`,
  });

  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 });
    await randomDelay(2000, 4000);

    // 先判断分页方式
    const hasLoadMore = await page.$(".loading-more, .load-more, .more");
    const hasPagination = await page.$(".pagination, .pager, .next");

    let allItems = [];

    if (hasLoadMore) {
      // 无限滚动 / 加载更多模式
      await clickLoadMore(
        page,
        ".loading-more, .load-more, .more",
        Math.ceil(maxItems / 20)
      );
      allItems = await extractList(page, sel, sel.container);
    } else if (hasPagination) {
      // 分页模式 — 使用 scrapeAllPages 逻辑
      const { scrapeAllPages } = require("./scrape-page");
      allItems = await scrapeAllPages(page, {
        nextSelector: ".next, .pagination .next, .pager-next",
        maxPages: Math.ceil(maxItems / 20),
        extractConfig: { container: sel.container, fields: sel },
      });
    } else {
      // 单页模式
      await humanScroll(page, 5000);
      allItems = await extractList(page, sel, sel.container);
    }

    // 限制条数
    const result = allItems.slice(0, maxItems);
    console.log(`[ecom] 采集完成: ${result.length} 条`);
    return result;
  } finally {
    await browser.close();
  }
}

// ============== 搜索数据采集 ==============

/**
 * 在搜索框中输入关键词并采集结果（通用搜索引擎适配）
 */
async function scrapeSearchResults(page, keyword, searchBoxSelector, resultSchema) {
  // 输入搜索词
  await page.waitForSelector(searchBoxSelector, { visible: true });
  await page.click(searchBoxSelector);
  await randomDelay(300, 800);
  await page.type(searchBoxSelector, keyword, { delay: 100 });
  await page.keyboard.press("Enter");

  // 等待结果加载
  await randomDelay(2000, 4000);

  // 提取结果
  const results = await extractList(page, resultSchema.fields, resultSchema.container);
  return results;
}

// ============== CLI ==============

async function main() {
  const args = require("minimist")(process.argv.slice(2), {
    string: ["url", "platform", "output", "mode"],
    number: ["max-items"],
    default: { maxItems: 50, output: "extracted_data.json", mode: "auto" },
  });

  if (!args.url) {
    console.error("用法: node extract-data.js --url <URL> [选项]");
    console.error("  --platform  taobao | jd | pdd | generic");
    console.error("  --max-items 最大采集条数 (默认 50)");
    console.error("  --output    输出文件");
    console.error("  --mode      auto | table | list | ecom");
    process.exit(1);
  }

  const { browser, page } = await createStealthBrowser({
    sessionName: "extract",
  });

  try {
    await page.goto(args.url, {
      waitUntil: "networkidle2",
      timeout: 60000,
    });

    let result;

    switch (args.mode) {
      case "table":
        result = await extractTable(page);
        break;
      case "ecom":
        result = await scrapeEcommerce({
          url: args.url,
          platform: args.platform || "generic",
          maxItems: args["max-items"],
        });
        break;
      case "list":
        // 需要配置文件
        result = {
          error: "列表模式需要 --config 参数指定字段定义",
        };
        break;
      default:
        // 自动检测：有表格就提取表格，否则提取全文
        const hasTable = await page.$("table");
        result = hasTable
          ? await extractTable(page)
          : { text: await page.evaluate(() => document.body.textContent) };
    }

    const outFile = path.resolve(args.output);
    fs.writeFileSync(outFile, JSON.stringify(result, null, 2), "utf-8");
    console.log(
      `[extract] 完成: ${Array.isArray(result) ? result.length : 1} 条 → ${outFile}`
    );
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("[extract] 错误:", err.message);
    process.exit(1);
  });
}

module.exports = {
  extractTable,
  extractList,
  scrollToLoadMore,
  clickLoadMore,
  scrapeEcommerce,
  scrapeSearchResults,
};
