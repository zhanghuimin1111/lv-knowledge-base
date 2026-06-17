/**
 * 电商采集 V2 — 实战优化版
 *
 * 策略调整（针对各平台反爬）：
 *   京东: 首页 → 搜索框输入 → 采集（模拟真实用户路径）
 *   淘宝: 移动版 m.taobao.com → 搜索 → 采集
 *   拼多多: 移动版 mobile.yangkeduo.com → 搜索 → 采集
 *
 * 用法: node ecom-v2.js --keyword "蓝牙耳机" --platform all
 */

const {
  createStealthBrowser,
  screenshot,
  randomDelay,
  humanType,
  humanScroll,
} = require("./browser-config");
const fs = require("fs");
const path = require("path");

// ============== 平台配置 V2（首页 + 搜索模式） ==============

const PLATFORMS = {
  jd: {
    name: "京东",
    home: "https://www.jd.com",
    searchSelector: "#key",
    searchBtn: "#search button, .button, .search-btn",
    // 等搜索结果加载
    waitResult: ".gl-item, .goods-list-v2 .gl-item, li[data-sku]",
    // 可从搜索结果页提取
    productSelector: ".gl-item, li[data-sku]",
    extractProducts: function () {
      // 在页面上下文中执行
      const items = document.querySelectorAll(
        ".gl-item, li[data-sku], .J_goodsList > li"
      );
      return Array.from(items)
        .slice(0, 30)
        .map((el) => {
          const getText = (sel) =>
            el.querySelector(sel)?.textContent?.trim() || "";
          const getHref = (sel) => el.querySelector(sel)?.href || "";
          const getSrc = (sel) => el.querySelector(sel)?.src || "";
          const getAttr = (sel, attr) =>
            el.querySelector(sel)?.getAttribute(attr) || "";
          return {
            title:
              getText(".p-name a em, .p-name em") ||
              getText(".p-name") ||
              getText("[class*=name]"),
            price:
              getText(".p-price i") ||
              getText(".p-price") ||
              getAttr(".p-price strong", "data-price") ||
              getText("[class*=price]"),
            shop: getText(".p-shop") || getText(".J_im_icon > a"),
            comments: getText(".p-commit a, .p-commit strong"),
            link: getHref(".p-name a") || getHref("a[href*='item.jd']"),
            image:
              getSrc(".p-img img") ||
              getAttr(".p-img img", "data-lazy-img") ||
              getAttr(".p-img img", "src"),
          };
        })
        .filter((p) => p.title.length > 2);
    },
    nextBtn: ".pn-next",
    maxPages: 3,
  },

  taobao: {
    name: "淘宝",
    // 淘宝公开搜索页（相对好访问）
    home: "https://www.taobao.com",
    searchSelector: "#q",
    searchBtn: ".btn-search, button[type=submit], .search-button",
    waitResult: ".item, .J_MouserOnverReq, [class*=item]",
    productSelector: ".item, .J_MouserOnverReq",
    extractProducts: function () {
      const items = document.querySelectorAll(
        ".item, .J_MouserOnverReq, .items > div, [class*=Card]"
      );
      return Array.from(items)
        .slice(0, 30)
        .map((el) => {
          const getText = (sel) =>
            el.querySelector(sel)?.textContent?.trim() || "";
          const getHref = (sel) => el.querySelector(sel)?.href || "";
          const getSrc = (sel) => el.querySelector(sel)?.src || "";
          return {
            title:
              getText(".title a") ||
              getText(".J_ClickStat") ||
              getText("[class*=title]"),
            price:
              getText(".price") ||
              getText("[class*=price]") ||
              getText("strong"),
            shop: getText(".shopname") || getText("[class*=shop]"),
            sales: getText(".deal-cnt") || getText("[class*=sale]"),
            location: getText(".location"),
            link: getHref(".title a") || getHref(".J_ClickStat"),
            image: getSrc(".pic img") || getSrc("img"),
          };
        })
        .filter((p) => p.title.length > 2);
    },
    nextBtn: ".next:not(.disable), .pagination-next",
    maxPages: 2,
  },

  pdd: {
    name: "拼多多",
    // 拼多多移动版
    home: "https://mobile.yangkeduo.com",
    searchSelector: "input[placeholder*='搜索'], .search-input input",
    searchBtn: ".search-btn, button.search-icon",
    waitResult: ".goods-item, li, .list-item",
    productSelector: ".goods-item, li, .list-item",
    extractProducts: function () {
      const items = document.querySelectorAll(
        ".goods-item, li[data-active], .list-item, a[href*='goods']"
      );
      return Array.from(items)
        .slice(0, 30)
        .map((el) => {
          const getText = (sel) =>
            el.querySelector(sel)?.textContent?.trim() || "";
          const getHref = (sel) => el.querySelector(sel)?.href || "";
          const getSrc = (sel) => el.querySelector(sel)?.src || "";
          return {
            title: getText(".goods-title, .title, [class*=name]"),
            price: getText(".goods-price, .price, [class*=price]"),
            sales: getText(".goods-sales, [class*=sales], [class*=sold]"),
            link: getHref("a"),
            image: getSrc("img"),
          };
        })
        .filter((p) => p.title.length > 2);
    },
    nextBtn: ".next:not(.disabled)",
    maxPages: 2,
  },
};

// ============== 单平台采集 V2 ==============

async function scrapePlatformV2(platformId, keyword, maxItems) {
  const config = PLATFORMS[platformId];
  if (!config) throw new Error("未知平台: " + platformId);

  console.log(`\n${"=".repeat(55)}`);
  console.log(`  📦 ${config.name} — "${keyword}" [V2 策略]`);
  console.log(`${"=".repeat(55)}`);

  const { browser, page } = await createStealthBrowser({
    headless: false, // 必须 headed 模式
    sessionName: `ecomv2-${platformId}`,
  });

  try {
    // Step 1: 访问首页（预热 cookies + 避开直接搜索反爬）
    console.log("  ① 访问首页...");
    try {
      await page.goto(config.home, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
    } catch {
      console.log("     首页导航超时，继续...");
    }
    await randomDelay(2000, 3500);
    await screenshot(page, `${platformId}_home`);

    // Step 2: 搜索
    console.log("  ② 输入搜索词...");
    try {
      await page.waitForSelector(config.searchSelector, {
        visible: true,
        timeout: 10000,
      });
      await page.click(config.searchSelector, { clickCount: 3 });
      await randomDelay(300, 600);
      // 清除已有内容
      await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (el) el.value = "";
      }, config.searchSelector);
      // 逐字输入
      await humanType(page, config.searchSelector, keyword);
      await randomDelay(500, 1000);
      await page.click(config.searchBtn);
    } catch (e) {
      console.log(`     ⚠️ 搜索框交互失败: ${e.message}`);
      // 尝试直接导航到搜索页（作为后备）
      const encoded = encodeURIComponent(keyword);
      const fallbackUrls = {
        jd: `https://search.jd.com/Search?keyword=${encoded}&enc=utf-8`,
        taobao: `https://s.taobao.com/search?q=${encoded}`,
        pdd: `https://mobile.yangkeduo.com/search_result.html?search_key=${encoded}`,
      };
      try {
        await page.goto(fallbackUrls[platformId], {
          waitUntil: "domcontentloaded",
          timeout: 20000,
        });
      } catch {
        console.log("     后备 URL 也失败");
      }
    }

    // Step 3: 等结果加载
    console.log("  ③ 等待搜索结果...");
    await randomDelay(3000, 5000);
    await humanScroll(page, 400);

    // 尝试等待商品元素
    try {
      await page.waitForSelector(config.waitResult, { timeout: 15000 });
    } catch {
      console.log("     ⚠️ 等待超时，尝试直接提取...");
    }

    await screenshot(page, `${platformId}_search`);

    // Step 4: 提取数据
    console.log("  ④ 提取商品数据...");
    const allProducts = [];
    let pageNum = 0;
    const maxPages = config.maxPages;

    while (pageNum < maxPages) {
      pageNum++;
      await randomDelay(1000, 2000);

      const products = await page.evaluate(config.extractProducts);
      allProducts.push(...products);
      console.log(`     第${pageNum}页: ${products.length} 条, 累计 ${allProducts.length}`);

      if (allProducts.length >= maxItems) break;

      // 翻页
      try {
        const hasNext = await page.evaluate((sel) => {
          const btn = document.querySelector(sel);
          return btn && !btn.classList.contains("disabled");
        }, config.nextBtn);

        if (!hasNext) {
          console.log("     无更多页");
          break;
        }

        await page.click(config.nextBtn);
        await randomDelay(2000, 3500);
        await humanScroll(page, 300);
      } catch {
        console.log("     翻页失败");
        break;
      }
    }

    // 去重
    const seen = new Set();
    const cleaned = allProducts.filter((p) => {
      if (!p.title || p.title.length < 2) return false;
      if (seen.has(p.title)) return false;
      seen.add(p.title);
      return true;
    });

    console.log(`  ✅ ${config.name}: ${cleaned.length} 条有效商品`);
    return cleaned;
  } catch (err) {
    console.error(`  ❌ ${config.name} 失败:`, err.message);
    return [];
  } finally {
    await browser.close();
  }
}

// ============== 报告生成 ==============

function generateReport(resultsByPlatform, keyword) {
  let md = [];
  const ts = new Date().toLocaleString("zh-CN");

  md.push(`# 🔍 电商竞品分析报告`);
  md.push("");
  md.push(`> **关键词**: \`${keyword}\``);
  md.push(`> **生成时间**: ${ts}`);
  md.push(`> **采集方式**: Puppeteer + Stealth 浏览器自动化`);
  md.push("");

  // ---- 汇总 ----
  md.push("## 一、各平台数据概览");
  md.push("");

  const allPrices = [];
  const platformStats = {};
  let grandTotal = 0;

  for (const [pid, products] of Object.entries(resultsByPlatform)) {
    const name = PLATFORMS[pid]?.name || pid;
    const prices = [];
    const titles = [];

    products.forEach((p) => {
      titles.push(p.title);
      const pm = (p.price || "").match(/[\d.]+/);
      if (pm) {
        const price = parseFloat(pm[0]);
        if (price > 0.1 && price < 999999) {
          prices.push(price);
          allPrices.push(price);
        }
      }
    });

    const minP = prices.length ? Math.min(...prices).toFixed(2) : "—";
    const maxP = prices.length ? Math.max(...prices).toFixed(2) : "—";
    const avgP = prices.length
      ? (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2)
      : "—";
    const medP = prices.length
      ? prices.sort((a, b) => a - b)[Math.floor(prices.length / 2)].toFixed(2)
      : "—";

    platformStats[pid] = { name, products, prices, minP, maxP, avgP, medP };
    grandTotal += products.length;

    md.push(`### ${name}`);
    md.push(`- **商品数**: ${products.length} 条`);
    md.push(`- **价格区间**: ¥${minP} ~ ¥${maxP}`);
    md.push(`- **均价**: ¥${avgP}  |  **中位数**: ¥${medP}`);
    md.push("");
  }

  md.push(`> 共计采集 **${grandTotal}** 条有效商品`);
  md.push("");

  // ---- TOP 商品 ----
  md.push("## 二、各平台 TOP 5 商品");
  md.push("");

  for (const [pid, stats] of Object.entries(platformStats)) {
    if (!stats.products.length) {
      md.push(`### ${stats.name}`);
      md.push("> ⚠️ 该平台采集失败（反爬拦截），建议手动补充数据");
      md.push("");
      continue;
    }

    md.push(`### ${stats.name}`);
    md.push("");
    md.push("| 排名 | 商品标题 | 价格 | 店铺 | 销量/评论 |");
    md.push("|-----|---------|------|------|----------|");

    stats.products.slice(0, 5).forEach((p, i) => {
      const title = (p.title || "—").substring(0, 45);
      const price = p.price || "—";
      const shop = (p.shop || "—").substring(0, 12);
      const meta = p.sales || p.comments || "—";
      md.push(`| ${i + 1} | ${title} | ${price} | ${shop} | ${meta} |`);
    });
    md.push("");
  }

  // ---- 价格分析 ----
  if (allPrices.length) {
    allPrices.sort((a, b) => a - b);
    md.push("## 三、价格区间分析");
    md.push("");

    const buckets = [
      { label: "¥0-50", min: 0, max: 50 },
      { label: "¥50-100", min: 50, max: 100 },
      { label: "¥100-200", min: 100, max: 200 },
      { label: "¥200-500", min: 200, max: 500 },
      { label: "¥500-1000", min: 500, max: 1000 },
      { label: "¥1000+", min: 1000, max: Infinity },
    ];

    md.push("| 价格区间 | 商品数 | 占比 | 分布 |");
    md.push("|---------|--------|------|------|");

    buckets.forEach((b) => {
      const count = allPrices.filter((p) => p >= b.min && p < b.max).length;
      const pct = ((count / allPrices.length) * 100).toFixed(1);
      const bar = "█".repeat(Math.max(1, Math.round(count / allPrices.length * 30)));
      md.push(`| ${b.label} | ${count} | ${pct}% | ${bar} |`);
    });

    md.push("");
    md.push(`- **整体最低价**: ¥${allPrices[0].toFixed(2)}`);
    md.push(`- **整体最高价**: ¥${allPrices[allPrices.length - 1].toFixed(2)}`);
    md.push(`- **中位数**: ¥${allPrices[Math.floor(allPrices.length / 2)].toFixed(2)}`);
    md.push(
      `- **均价**: ¥${(allPrices.reduce((a, b) => a + b, 0) / allPrices.length).toFixed(2)}`
    );
    md.push("");
  }

  // ---- 竞品建议 ----
  md.push("## 四、竞品策略建议");
  md.push("");

  if (platformStats.jd?.products.length) {
    md.push("### 京东平台洞察");
    const jdTitles = platformStats.jd.products.map((p) => p.title).join(" ");
    const hasANC = /降噪|ANC|主动降噪/i.test(jdTitles);
    const hasPro = /Pro|升级|加强/i.test(jdTitles);
    const hasGame = /游戏|电竞|低延迟|延迟/i.test(jdTitles);
    const hasSport = /运动|跑步|防水|佩戴稳固/i.test(jdTitles);
    const hasBuds = /buds|入耳|半入耳/i.test(jdTitles);

    if (hasANC) md.push("- 🔇 **降噪是核心卖点**: TOP 商品中降噪功能高频出现，建议主图突出降噪 dB 值");
    if (hasPro) md.push("- ⭐ **Pro/升级版流行**: 消费者倾向于购买迭代版本，考虑产品命名加「Pro」「Plus」");
    if (hasGame) md.push("- 🎮 **游戏低延迟细分**: 电竞耳机的低延迟卖点是差异化方向");
    if (hasSport) md.push("- 🏃 **运动场景**: 防水+稳固佩戴是运动耳机的核心差异点");
    if (hasBuds) md.push("- 🎧 **入耳vs半入耳**: 两种形态各有市场，建议双线布局");
    md.push("");
  }

  if (allPrices.length) {
    const cheap = allPrices.filter((p) => p < 100).length;
    const mid = allPrices.filter((p) => p >= 100 && p < 300).length;
    const high = allPrices.filter((p) => p >= 300).length;

    md.push("### 定价建议");
    md.push(`- **低端市场** (¥0-100): ${cheap} 个商品 — ${cheap > mid ? '竞争激烈，利润薄，建议做量' : '还有空间'}`);
    md.push(`- **中端市场** (¥100-300): ${mid} 个商品 — ${mid > cheap ? '主力竞争区，需要差异化卖点' : '相对蓝海'}`);
    md.push(`- **高端市场** (¥300+): ${high} 个商品 — 利润空间大需品牌力`);
    md.push("");
  }

  md.push("### 行动清单");
  md.push("1. 🏷️ 标题优化：融入 TOP 商品中的高频卖点词（降噪/续航/音质/舒适）");
  md.push("2. 📸 主图策略：前 3 张突出核心卖点，后 2 张展示场景和使用效果");
  md.push("3. 💰 定价参考：参考中位数定价，用优惠券制造「占便宜」感");
  md.push("4. 📊 监控建议：每周采集一次 TOP 20，追踪竞品调价和上新节奏");
  md.push("5. 🔍 关键词：投放搜索结果中的长尾词（如「跑步蓝牙耳机 防水 长续航」）");
  md.push("");

  // ---- 数据源 ----
  md.push("## 五、数据采集记录");
  md.push("");
  md.push("| 平台 | 采集状态 | 商品数 | 备注 |");
  md.push("|------|---------|--------|------|");
  for (const [pid, stats] of Object.entries(platformStats)) {
    const status = stats.products.length > 0 ? "✅ 成功" : "❌ 被拦截";
    const note =
      stats.products.length > 0
        ? "正常"
        : "反爬严格，建议手动采集或使用代理";
    md.push(`| ${stats.name} | ${status} | ${stats.products.length} | ${note} |`);
  }
  md.push("");
  md.push(`- **采集工具**: Puppeteer + Stealth Plugin + CDP 反检测注入`);
  md.push(`- **采集时间**: ${ts}`);
  md.push(`- **技术关键**: CDP 注入隐藏 webdriver / 伪装 plugins / UA 轮换 / 人类行为模拟`);
  md.push(`- **免责声明**: 数据来源于各平台公开搜索页，仅供学习和参考`);

  return md.join("\n");
}

// ============== 主入口 ==============

async function main() {
  const args = require("minimist")(process.argv.slice(2), {
    string: ["keyword", "platform", "output"],
    number: ["max"],
    default: {
      keyword: "蓝牙耳机",
      platform: "all",
      max: 30,
      output: "ecom_v2",
    },
  });

  const keyword = args.keyword;
  const maxItems = args.max;
  const platforms =
    args.platform === "all" ? ["jd", "taobao", "pdd"] : args.platform.split(",");
  const outputDir = path.join(__dirname, "..", "output");

  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  console.log("=".repeat(55));
  console.log("  🛒 电商竞品采集 V2 (实战版)");
  console.log("=".repeat(55));
  console.log(`  关键词: "${keyword}"`);
  console.log(`  平台: ${platforms.map((p) => PLATFORMS[p]?.name || p).join(", ")}`);
  console.log(`  策略: 首页预热 → 搜索 → 提取`);
  console.log("=".repeat(55));

  const allResults = {};

  for (const platformId of platforms) {
    if (!PLATFORMS[platformId]) {
      console.log(`  ⚠️ 跳过未知平台: ${platformId}`);
      continue;
    }

    const products = await scrapePlatformV2(platformId, keyword, maxItems);
    allResults[platformId] = products;

    // 保存单平台 JSON
    const jsonFile = path.join(
      outputDir,
      `${args.output}_${platformId}.json`
    );
    fs.writeFileSync(jsonFile, JSON.stringify(products, null, 2), "utf-8");
  }

  // 汇总
  const total = Object.values(allResults).flat().length;
  console.log(`\n📊 采集完毕: 共 ${total} 条`);

  // 生成报告
  const report = generateReport(allResults, keyword);
  const reportFile = path.join(outputDir, `${args.output}_report.md`);
  fs.writeFileSync(reportFile, report, "utf-8");

  // 汇总 JSON
  const summaryFile = path.join(outputDir, `${args.output}_summary.json`);
  fs.writeFileSync(summaryFile, JSON.stringify(allResults, null, 2), "utf-8");

  console.log(`\n📄 报告: ${reportFile}`);
  console.log(`📊 JSON: ${summaryFile}`);

  // 预览
  console.log(`\n${"=".repeat(55)}`);
  console.log(report);
}

if (require.main === module) {
  main().catch((err) => {
    console.error("\n❌ 失败:", err.message);
    process.exit(1);
  });
}

module.exports = { scrapePlatformV2, generateReport, PLATFORMS };
