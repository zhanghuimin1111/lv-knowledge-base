/**
 * 多平台电商竞品数据采集器
 *
 * 支持平台：京东 / 淘宝 / 拼多多
 * 核心能力：
 *   1. 关键词搜索 → 商品列表提取
 *   2. 分页自动翻页（最多 5 页）
 *   3. 反检测隐身
 *   4. 实时进度输出
 *   5. 结果导出 JSON + CSV + Markdown 报告
 *
 * 调用方式：
 *   node ecom-scraper.js --keyword "蓝牙耳机" --platform jd --max 50
 *   node ecom-scraper.js --keyword "蓝牙耳机" --platform all --max 30
 *
 * ⚠️ 淘宝/拼多多反爬极强，只能试采集，不保证完整数据
 */

const {
  createStealthBrowser,
  screenshot,
  randomDelay,
  humanType,
  humanScroll,
  saveSession,
} = require("./browser-config");

const fs = require("fs");
const path = require("path");

// ============== 平台配置 ==============

const PLATFORM_CONFIG = {
  jd: {
    name: "京东",
    searchUrl: "https://search.jd.com/Search",
    searchBox: "#key",
    searchBtn: ".button",
    // JD 搜索结果是 SPA，需要等待内容加载
    waitFor: ".gl-item",
    container: ".gl-item",
    fields: {
      title: { sel: ".p-name.p-name-type-2 a em, .p-name a em", attr: "" },
      price: { sel: ".p-price i, .p-price strong", attr: "" },
      shop: { sel: ".p-shop span a, .p-shop", attr: "" },
      link: { sel: ".p-name a", attr: "href" },
      image: { sel: ".p-img img", attr: "src" },
      // 评论数通常在 data 属性或特殊标签
      comments: { sel: ".p-commit strong a, .p-commit a", attr: "" },
    },
    nextSelector: ".pn-next:not(.disabled)",
    // 额外处理：京东价格有时用 data-price
    priceDataAttr: "data-price",
  },

  taobao: {
    name: "淘宝",
    // 淘宝公开搜索页（不需要登录也能看部分内容）
    searchUrl: "https://s.taobao.com/search",
    searchBox: "#q",
    searchBtn: ".btn-search, .search-button button",
    waitFor: ".item, .item.J_MouserOnverReq, [class*=item]",
    container: ".item.J_MouserOnverReq, .items > div, [class*=item]",
    fields: {
      title: {
        sel: ".title a, .J_ClickStat, .row-2.title a",
        attr: "",
      },
      price: { sel: ".price strong, .price em, .price g_price", attr: "" },
      shop: { sel: ".shopname, .seller", attr: "" },
      link: { sel: ".title a, .J_ClickStat", attr: "href" },
      image: { sel: ".pic img, .J_ItemPic img", attr: "src" },
      sales: { sel: ".deal-cnt, .sale-cnt, .monthly-sales", attr: "" },
      location: { sel: ".location", attr: "" },
    },
    nextSelector: ".next:not(.disable)",
    // 淘宝反爬特别强
    hardAntiCrawl: true,
    extraDelay: 3000,
  },

  pdd: {
    name: "拼多多",
    // 拼多多移动版
    searchUrl: "https://mobile.yangkeduo.com/search_result.html",
    searchBox: "input[placeholder*='搜索'], .search-input input",
    searchBtn: ".search-btn, button[type='submit']",
    waitFor: ".goods-item, li[data-active]",
    container: ".goods-item, li",
    fields: {
      title: { sel: ".goods-title, .title", attr: "" },
      price: { sel: ".goods-price, .price", attr: "" },
      sales: { sel: ".goods-sales, .sales", attr: "" },
      link: { sel: "a", attr: "href" },
      image: { sel: "img", attr: "src" },
    },
    nextSelector: ".next-page:not(.disabled)",
    // 移动端
    mobile: true,
    hardAntiCrawl: true,
    extraDelay: 4000,
  },
};

// ============== 商品提取 ==============

/**
 * 从页面提取商品数据
 */
async function extractProducts(page, platformConfig) {
  const { container, fields, priceDataAttr } = platformConfig;

  // 等待容器出现
  try {
    await page.waitForSelector(container, { timeout: 15000 });
  } catch {
    console.log(`  ⚠️ 未找到商品列表容器: ${container}`);
    // 截图留底
    await screenshot(page, `no_products_found`);
    return [];
  }

  const products = await page.evaluate(
    (configStr, priceAttr) => {
      const config = JSON.parse(configStr);
      const containers = document.querySelectorAll(config.container);
      const results = [];

      containers.forEach((el) => {
        const item = {};
        for (const [key, fieldConfig] of Object.entries(config.fields)) {
          try {
            const subEl = el.querySelector(fieldConfig.sel);
            if (!subEl) {
              item[key] = "";
              continue;
            }

            let value;
            if (fieldConfig.attr === "href") {
              value = subEl.href || subEl.getAttribute("href") || "";
            } else if (fieldConfig.attr === "src") {
              value =
                subEl.src ||
                subEl.getAttribute("src") ||
                subEl.getAttribute("data-src") ||
                "";
            } else if (fieldConfig.attr) {
              value = subEl.getAttribute(fieldConfig.attr) || "";
            } else {
              value = subEl.textContent || "";
            }

            // 特殊处理：JD 的 data-price
            if (key === "price" && !value && priceAttr) {
              value = subEl.getAttribute(priceAttr) || "";
            }

            item[key] = value.trim();
          } catch {
            item[key] = "";
          }
        }

        // 去重：至少要有标题才保留
        if (item.title && item.title.length > 1) {
          results.push(item);
        }
      });

      return results;
    },
    JSON.stringify({ container, fields }),
    priceDataAttr
  );

  return products;
}

// ============== 单平台采集 ==============

async function scrapePlatform(platform, keyword, maxItems, page) {
  const config = PLATFORM_CONFIG[platform];
  if (!config) throw new Error(`未知平台: ${platform}`);

  console.log(`\n${"=".repeat(55)}`);
  console.log(`  📦 ${config.name} — 搜索: "${keyword}"`);
  console.log(`${"=".repeat(55)}`);

  const allProducts = [];
  let pageNum = 0;
  const maxPages = Math.ceil(maxItems / 20);

  // 构建搜索 URL
  const searchParams = new URLSearchParams();
  if (platform === "jd") {
    searchParams.set("keyword", keyword);
    searchParams.set("enc", "utf-8");
  } else if (platform === "taobao") {
    searchParams.set("q", keyword);
  } else if (platform === "pdd") {
    searchParams.set("search_key", keyword);
  }
  const searchUrl = `${config.searchUrl}?${searchParams.toString()}`;

  console.log(`  URL: ${searchUrl}`);

  // 导航到搜索页
  await page.goto(searchUrl, {
    waitUntil: "networkidle2",
    timeout: 45000,
  });
  await randomDelay(config.extraDelay || 2000, (config.extraDelay || 2000) + 2000);

  // 如果在首页（不是直接搜索），需要输入关键词
  const currentUrl = await page.url();
  if (!currentUrl.includes("keyword") && !currentUrl.includes("search")) {
    console.log("  检测到首页，手动搜索...");
    try {
      await page.waitForSelector(config.searchBox, {
        visible: true,
        timeout: 8000,
      });
      await humanType(page, config.searchBox, keyword);
      await randomDelay(500, 1000);
      await page.click(config.searchBtn);
      await randomDelay(3000, 5000);
    } catch (e) {
      console.log(`  ⚠️ 搜索框不可用: ${e.message}`);
    }
  }

  await screenshot(page, `${platform}_search_result`);

  // 分页循环
  while (pageNum < maxPages) {
    pageNum++;
    console.log(`\n  📄 第 ${pageNum}/${maxPages} 页...`);

    // 等待商品加载
    await randomDelay(1500, 3000);
    await humanScroll(page, 300);

    // 提取
    const products = await extractProducts(page, config);
    allProducts.push(...products);
    console.log(`     → 提取 ${products.length} 条, 累计 ${allProducts.length} 条`);

    // 翻页
    if (pageNum >= maxPages) break;

    const hasNext = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      if (!btn) return false;
      return !btn.classList.contains("disabled");
    }, config.nextSelector);

    if (!hasNext) {
      console.log("  🏁 已到最后一页");
      break;
    }

    console.log("  ⏭️  翻页...");
    try {
      await page.click(config.nextSelector);
    } catch {
      console.log("  ⚠️ 翻页失败，尝试 JS click...");
      await page.evaluate((sel) => {
        document.querySelector(sel)?.click();
      }, config.nextSelector);
    }
    await randomDelay(2000, 4000);
  }

  // 数据清洗
  const cleaned = allProducts
    .filter((p) => p.title && p.title.length > 2)
    // 去重（按标题）
    .filter(
      (p, i, arr) => arr.findIndex((x) => x.title === p.title) === i
    );

  console.log(
    `\n  ✅ ${config.name} 采集完成: ${cleaned.length} 条有效商品`
  );
  return cleaned;
}

// ============== 生成分析报告 ==============

function generateReport(allResults, keyword) {
  const report = [];
  const ts = new Date().toLocaleString("zh-CN");

  report.push(`# 🔍 电商竞品分析报告`);
  report.push("");
  report.push(`> **搜索关键词**: ${keyword}`);
  report.push(`> **生成时间**: ${ts}`);
  report.push(`> **采集平台**: ${Object.keys(allResults).join(" / ")}`);
  report.push("");

  // 平台概览
  report.push("## 一、数据概览");
  report.push("");
  report.push("| 平台 | 采集商品数 | 价格区间 | 平均价格 |");
  report.push("|------|-----------|---------|---------|");

  const platformStats = {};

  for (const [platform, products] of Object.entries(allResults)) {
    if (!products.length) {
      report.push(
        `| ${PLATFORM_CONFIG[platform]?.name || platform} | 0 | — | — |`
      );
      continue;
    }

    const prices = products
      .map((p) => {
        const match = (p.price || "").match(/[\d.]+/);
        return match ? parseFloat(match[0]) : null;
      })
      .filter(Boolean);

    const minPrice = prices.length ? Math.min(...prices) : null;
    const maxPrice = prices.length ? Math.max(...prices) : null;
    const avgPrice = prices.length
      ? (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2)
      : null;

    platformStats[platform] = { prices, minPrice, maxPrice, avgPrice };

    report.push(
      `| ${PLATFORM_CONFIG[platform]?.name || platform} | ${products.length} | ¥${minPrice || "—"} ~ ¥${maxPrice || "—"} | ¥${avgPrice || "—"} |`
    );
  }
  report.push("");

  // 各平台 TOP 10
  for (const [platform, products] of Object.entries(allResults)) {
    if (!products.length) continue;

    const name = PLATFORM_CONFIG[platform]?.name || platform;
    report.push(`## 二、${name} — TOP 10 商品`);
    report.push("");
    report.push("| 排名 | 商品标题 | 价格 | 店铺 | 评论/销量 |");
    report.push("|-----|---------|------|------|----------|");

    products.slice(0, 10).forEach((p, i) => {
      const title = (p.title || "").substring(0, 40);
      const price = p.price || "—";
      const shop = (p.shop || "").substring(0, 15);
      const sales = p.sales || p.comments || "—";
      report.push(`| ${i + 1} | ${title} | ${price} | ${shop} | ${sales} |`);
    });
    report.push("");
  }

  // 价格分析
  report.push("## 三、价格区间分布");
  report.push("");

  const allProducts = Object.values(allResults).flat();
  const allPrices = allProducts
    .map((p) => {
      const match = (p.price || "").match(/[\d.]+/);
      return match ? parseFloat(match[0]) : null;
    })
    .filter(Boolean);

  if (allPrices.length) {
    const buckets = { "0-50": 0, "50-100": 0, "100-200": 0, "200-500": 0, "500+": 0 };
    allPrices.forEach((p) => {
      if (p < 50) buckets["0-50"]++;
      else if (p < 100) buckets["50-100"]++;
      else if (p < 200) buckets["100-200"]++;
      else if (p < 500) buckets["200-500"]++;
      else buckets["500+"]++;
    });

    report.push("| 价格区间 | 商品数 | 占比 |");
    report.push("|---------|--------|------|");
    for (const [range, count] of Object.entries(buckets)) {
      const pct = ((count / allPrices.length) * 100).toFixed(1);
      const bar = "█".repeat(Math.round(count / allPrices.length * 30));
      report.push(`| ¥${range} | ${count} | ${pct}% ${bar} |`);
    }
    report.push("");

    report.push(`- **最低价**: ¥${Math.min(...allPrices).toFixed(2)}`);
    report.push(`- **最高价**: ¥${Math.max(...allPrices).toFixed(2)}`);
    report.push(
      `- **中位数**: ¥${allPrices.sort((a, b) => a - b)[Math.floor(allPrices.length / 2)].toFixed(2)}`
    );
    report.push(`- **均价**: ¥${(allPrices.reduce((a, b) => a + b, 0) / allPrices.length).toFixed(2)}`);
  }
  report.push("");

  // 竞品关键词分析
  report.push("## 四、标题关键词云");
  report.push("");
  const allTitles = allProducts.map((p) => p.title || "").filter(Boolean);
  const wordFreq = {};
  const stopWords = new Set([
    "的", "了", "在", "是", "我", "有", "和", "就", "不", "人", "都", "一",
    "一个", "上", "也", "很", "到", "说", "要", "去", "你", "会", "着",
    "没有", "看", "好", "自己", "这", "他", "她", "它", "们", "那", "些",
    "2024", "2025", "2026", "新款", "正品", "包邮", "热卖", "促销", "特价",
  ]);
  allTitles.forEach((t) => {
    // 简单分词（按常见分隔符）
    const words = t.split(/[\s,，、/|｜·\-—]+/);
    words.forEach((w) => {
      if (w.length >= 2 && !stopWords.has(w)) {
        wordFreq[w] = (wordFreq[w] || 0) + 1;
      }
    });
  });

  const topWords = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30);

  report.push("| 关键词 | 频次 |");
  report.push("|--------|------|");
  topWords.forEach(([word, count]) => {
    report.push(`| ${word} | ${count} |`);
  });
  report.push("");

  // 竞品建议
  report.push("## 五、竞品策略建议");
  report.push("");
  report.push("### 定价策略");
  report.push("");

  if (allPrices.length) {
    const q1 = allPrices.sort((a, b) => a - b)[Math.floor(allPrices.length * 0.25)];
    const q3 = allPrices.sort((a, b) => a - b)[Math.floor(allPrices.length * 0.75)];

    report.push(`- **低价区** (¥0 ~ ¥${q1?.toFixed(0) || 50}): 建议以量取胜，走性价比路线，利润空间小但流量大`);
    report.push(`- **中价区** (¥${q1?.toFixed(0) || 50} ~ ¥${q3?.toFixed(0) || 200}): 竞争最激烈，需要差异化卖点（赠品/服务/品牌故事）`);
    report.push(`- **高价区** (¥${q3?.toFixed(0) || 200}+): 利润空间大，但需要品牌背书或独特技术优势`);
  }
  report.push("");

  report.push("### 标题优化方向");
  report.push("");
  report.push(`基于关键词分析，标题建议包含这些高频词: ${topWords.slice(0, 8).map((w) => w[0]).join("、")}`);
  report.push("");
  report.push("### 差异化建议");
  report.push("");
  report.push("1. **选品维度**: 关注高销量+中等价格区间的商品，说明市场接受度高");
  report.push("2. **视觉维度**: 收集竞品主图风格和卖点标签，做差异化视觉");
  report.push("3. **服务维度**: 观察竞品差评中的痛点，针对性提升（如发货速度/包装/售后）");
  report.push("4. **流量维度**: 分析 TOP 商品的标题结构，优化自己的搜索关键词");
  report.push("");

  // 数据源
  report.push("## 六、数据采集说明");
  report.push("");
  report.push(`- **采集工具**: Puppeteer + Stealth 浏览器自动化`);
  report.push(`- **采集时间**: ${ts}`);
  report.push(`- **数据范围**: 各平台搜索结果前 ${maxItems || 50} 条`);
  report.push(`- **免责声明**: 数据来自公开搜索结果，仅供学习参考`);

  return report.join("\n");
}

// ============== 主入口 ==============

async function main() {
  const args = require("minimist")(process.argv.slice(2), {
    string: ["keyword", "platform", "output"],
    number: ["max"],
    boolean: ["headless", "report-only"],
    default: {
      platform: "jd",
      max: 50,
      keyword: "蓝牙耳机",
      output: "ecom_result",
    },
  });

  const keyword = args.keyword || args._[0] || "蓝牙耳机";
  const maxItems = args.max;
  const outputDir = path.join(__dirname, "..", "output");

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 确定要采集的平台
  const platforms =
    args.platform === "all"
      ? ["jd", "taobao", "pdd"]
      : args.platform.split(",").map((s) => s.trim());

  console.log("=".repeat(55));
  console.log("  🛒 多平台电商竞品采集器");
  console.log("=".repeat(55));
  console.log(`  关键词: "${keyword}"`);
  console.log(`  平台: ${platforms.map((p) => PLATFORM_CONFIG[p]?.name || p).join(", ")}`);
  console.log(`  单平台最大: ${maxItems} 条`);
  console.log(`  输出目录: ${outputDir}`);
  console.log("=".repeat(55));

  // ⚠️ 对强反爬平台，提示风险
  const riskyPlatforms = platforms.filter(
    (p) => PLATFORM_CONFIG[p]?.hardAntiCrawl
  );
  if (riskyPlatforms.length) {
    console.log(
      `\n  ⚠️  以下平台反爬极强: ${riskyPlatforms.map((p) => PLATFORM_CONFIG[p].name).join(", ")}`
    );
    console.log(
      "  采集可能被拦截（滑块验证/IP限制）。如失败属正常现象。\n"
    );
  }

  const allResults = {};

  // 对每个平台独立采集（复用会话）
  for (const platform of platforms) {
    const config = PLATFORM_CONFIG[platform];
    if (!config) {
      console.log(`  ❌ 未知平台: ${platform}`);
      continue;
    }

    const { browser, page } = await createStealthBrowser({
      headless: args.headless || false,
      sessionName: `ecom-${platform}`,
      width: config.mobile ? 414 : 1366,
      height: config.mobile ? 896 : 768,
    });

    try {
      const products = await scrapePlatform(
        platform,
        keyword,
        maxItems,
        page
      );
      allResults[platform] = products;

      // 保存单平台原始数据
      const jsonFile = path.join(
        outputDir,
        `${args.output}_${platform}.json`
      );
      fs.writeFileSync(jsonFile, JSON.stringify(products, null, 2), "utf-8");
      console.log(`  💾 原始数据: ${jsonFile}`);

      await saveSession(page, `ecom-${platform}`);
    } catch (err) {
      console.error(`  ❌ ${config.name} 采集失败: ${err.message}`);
      allResults[platform] = [];
      await screenshot(page, `${platform}_error`);
    } finally {
      await browser.close();
    }
  }

  // 汇总统计
  const totalItems = Object.values(allResults)
    .flat()
    .filter((p) => p.title).length;
  console.log(`\n${"=".repeat(55)}`);
  console.log(`  📊 采集汇总: 共 ${totalItems} 条有效商品`);
  for (const [platform, products] of Object.entries(allResults)) {
    const validCount = products.filter((p) => p.title).length;
    console.log(
      `     ${PLATFORM_CONFIG[platform]?.name || platform}: ${validCount} 条`
    );
  }
  console.log(`${"=".repeat(55)}`);

  // 保存汇总数据
  const summaryFile = path.join(outputDir, `${args.output}_summary.json`);
  fs.writeFileSync(summaryFile, JSON.stringify(allResults, null, 2), "utf-8");
  console.log(`\n  💾 汇总数据: ${summaryFile}`);

  // 生成报告
  const report = generateReport(allResults, keyword);
  const reportFile = path.join(outputDir, `${args.output}_report.md`);
  fs.writeFileSync(reportFile, report, "utf-8");
  console.log(`  📄 分析报告: ${reportFile}`);

  // 打印报告预览
  console.log(`\n${"=".repeat(55)}`);
  console.log("  📋 报告预览（前 50 行）");
  console.log(`${"=".repeat(55)}`);
  const preview = report.split("\n").slice(0, 50).join("\n");
  console.log(preview);

  console.log(`\n  ✅ 全部完成！`);
  console.log(`  JSON 数据: ${summaryFile}`);
  console.log(`  分析报告: ${reportFile}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error("\n❌ 采集器崩溃:", err.message);
    console.error(err.stack);
    process.exit(1);
  });
}

module.exports = { scrapePlatform, generateReport, PLATFORM_CONFIG };
