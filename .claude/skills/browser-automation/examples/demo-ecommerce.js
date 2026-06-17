/**
 * 完整演示：电商数据采集 → 登录 → 数据提取 → 导出
 *
 * 演示场景：采集京东 "笔记本电脑" 搜索结果
 *
 * 运行：
 *   node demo-ecommerce.js
 *   node demo-ecommerce.js --keyword "机械键盘" --headless
 *
 * 依赖：项目根目录已有 puppeteer, puppeteer-extra, puppeteer-extra-plugin-stealth
 */

const {
  createStealthBrowser,
  screenshot,
  randomDelay,
  humanType,
  humanScroll,
  saveSession,
} = require("../scripts/browser-config");

const { extractList, extractTable } = require("../scripts/extract-data");
const { extractPageText } = require("../scripts/scrape-page");
const fs = require("fs");
const path = require("path");

// ============== 京东搜索采集 Demo ==============

const JD_CONFIG = {
  searchUrl: "https://www.jd.com",
  searchBox: "#key",
  searchBtn: ".button",
  resultContainer: ".gl-item",
  resultSchema: {
    标题: ".p-name em, .p-name a",
    价格: ".p-price i",
    评论数: ".p-commit strong a",
    店铺: ".p-shop span a, .p-shop",
    链接: ".p-name a@href",
  },
};

async function demoJdSearch(keyword = "笔记本电脑") {
  console.log("=".repeat(60));
  console.log(`  电商采集 Demo — 京东搜索: "${keyword}"`);
  console.log("=".repeat(60));

  const { browser, page } = await createStealthBrowser({
    headless: process.argv.includes("--headless"),
    sessionName: "jd-demo",
  });

  try {
    // ---- Step 1: 打开京东 ----
    console.log("\n[1/5] 打开京东首页...");
    await page.goto(JD_CONFIG.searchUrl, {
      waitUntil: "networkidle2",
      timeout: 60000,
    });
    await screenshot(page, "jd_home");
    console.log("  首页已加载");

    // ---- Step 2: 搜索 ----
    console.log(`\n[2/5] 搜索"${keyword}"...`);
    await humanType(page, JD_CONFIG.searchBox, keyword);
    await randomDelay(300, 600);
    await page.click(JD_CONFIG.searchBtn);
    await randomDelay(3000, 5000);
    await screenshot(page, "jd_search_result");
    console.log("  搜索结果已加载");

    // ---- Step 3: 提取商品列表 ----
    console.log("\n[3/5] 提取商品数据...");
    const items = await extractList(
      page,
      JD_CONFIG.resultSchema,
      JD_CONFIG.resultContainer
    );
    console.log(`  提取到 ${items.length} 条商品`);

    // 过滤空标题
    const validItems = items.filter((it) => it["标题"].length > 2);
    console.log(`  有效商品: ${validItems.length} 条`);

    // ---- Step 4: 人类行为模拟 ----
    console.log("\n[4/5] 模拟浏览行为（滚动商品列表）...");
    await humanScroll(page, 400);
    await randomDelay(1500, 2500);
    await humanScroll(page, 400);
    await screenshot(page, "jd_scrolled");

    // ---- Step 5: 保存结果 ----
    console.log("\n[5/5] 保存结果...");
    const result = {
      keyword,
      timestamp: new Date().toISOString(),
      totalItems: validItems.length,
      items: validItems.slice(0, 20), // 前 20 条
    };

    const outDir = path.join(__dirname, "..", "output");
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    const jsonFile = path.join(outDir, `jd_${keyword}_result.json`);
    fs.writeFileSync(jsonFile, JSON.stringify(result, null, 2), "utf-8");

    // 同时生成简易 Markdown 报告
    const mdFile = path.join(outDir, `jd_${keyword}_report.md`);
    let md = `# 京东 "${keyword}" 采集报告\n\n`;
    md += `> 采集时间: ${result.timestamp}\n`;
    md += `> 有效商品: ${result.totalItems} 条\n\n`;
    md += `| 排名 | 标题 | 价格 | 评论数 | 店铺 |\n`;
    md += `|-----|------|------|--------|------|\n`;
    validItems.slice(0, 20).forEach((item, i) => {
      md += `| ${i + 1} | ${item["标题"]} | ${item["价格"]} | ${item["评论数"]} | ${item["店铺"]} |\n`;
    });
    fs.writeFileSync(mdFile, md, "utf-8");

    console.log(`\n${"=".repeat(60)}`);
    console.log(`  ✅ 演示完成！`);
    console.log(`  JSON: ${jsonFile}`);
    console.log(`  报告: ${mdFile}`);
    console.log(`${"=".repeat(60)}`);

    // 打印前 5 条预览
    console.log("\n📊 前 5 条预览：");
    validItems.slice(0, 5).forEach((item, i) => {
      console.log(
        `  ${i + 1}. [${item["价格"]}] ${item["标题"].substring(0, 40)}...`
      );
    });

    return result;
  } finally {
    await browser.close();
  }
}

// ============== 通用网页采集 Demo ==============

async function demoGenericScrape(url) {
  console.log(`\n📄 通用网页采集: ${url}`);

  const { browser, page } = await createStealthBrowser({
    headless: process.argv.includes("--headless"),
  });

  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 });
    await randomDelay(1000, 2000);

    // 提取页面信息
    const title = await page.title();
    const text = await extractPageText(page);
    const hasTable = await page.$("table");

    const result = {
      url,
      title,
      extractedAt: new Date().toISOString(),
      textLength: text.length,
      textPreview: text.substring(0, 500),
      hasTable: !!hasTable,
    };

    if (hasTable) {
      const tableData = await extractTable(page);
      result.tables = tableData;
    }

    const outDir = path.join(__dirname, "..", "output");
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(
      outDir,
      `scrape_${title.replace(/[^\w一-鿿]/g, "_").substring(0, 30)}.json`
    );
    fs.writeFileSync(outFile, JSON.stringify(result, null, 2), "utf-8");

    console.log(`  标题: ${title}`);
    console.log(`  文本长度: ${text.length} 字符`);
    console.log(`  含表格: ${!!hasTable}`);
    console.log(`  结果保存: ${outFile}`);

    return result;
  } finally {
    await browser.close();
  }
}

// ============== 入口 ==============

async function main() {
  const args = process.argv.slice(2);
  const keywordIndex = args.indexOf("--keyword");
  const keyword = keywordIndex >= 0 ? args[keywordIndex + 1] : "笔记本电脑";

  const urlIndex = args.indexOf("--url");
  const url = urlIndex >= 0 ? args[urlIndex + 1] : null;

  if (url) {
    await demoGenericScrape(url);
  } else {
    await demoJdSearch(keyword);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("Demo 失败:", err.message);
    process.exit(1);
  });
}

module.exports = { demoJdSearch, demoGenericScrape };
