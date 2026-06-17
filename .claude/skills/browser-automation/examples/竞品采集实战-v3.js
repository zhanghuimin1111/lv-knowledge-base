/**
 * 竞品采集 V3 — 基于页面诊断结果修正选择器
 *
 * SMZDM 搜索页结构 (2026-06-16 实测):
 *   - 搜索结果标题: .feed-block-title a 或 .feed-ver-title a
 *   - 价格: .z-highlight 或 .feed-block-extras
 *   - 卡片链接含 /p/ 模式的产品详情页
 *   - 页面是 SPA，内容通过 Ajax 动态加载
 *
 * 多数据源策略:
 *   1. SMZDM (什么值得买) — 聚合京东/淘宝/天猫真实价格
 *   2. 1688 (阿里巴巴) — B2B 批发，反爬较轻
 *   3. 百度爱采购 — B2B 平台
 */
const {
  createStealthBrowser,
  screenshot,
  randomDelay,
  humanScroll,
  saveSession,
} = require("../scripts/browser-config");
const fs = require("fs");
const path = require("path");

const KEYWORD = process.argv[2] || "蓝牙耳机";
const OUTPUT_DIR = path.join(__dirname, "..", "output");

// ==== SMZDM 采集 ====

async function scrapeSMZDM(page, keyword) {
  console.log("\n━━━ 什么值得买 ━━━");

  const url = `https://search.smzdm.com/?c=home&s=${encodeURIComponent(keyword)}&order=score`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

  // SPA 页面，等待动态内容渲染
  console.log("  等待内容渲染...");
  await randomDelay(3000, 5000);

  // 滚动触发生肖加载
  for (let i = 0; i < 4; i++) {
    await humanScroll(page, 500);
  }

  // 等待实际的商品卡片出现
  try {
    await page.waitForSelector(".feed-block-title, .feed-ver-title", {
      timeout: 10000,
    });
  } catch {
    console.log("  ⚠️ 未检测到商品标题元素");
  }

  await screenshot(page, "smzdm_v3");

  const products = await page.evaluate(() => {
    const items = [];

    // 策略：找所有含 /p/ 链接的产品详情链接，向上找父容器提取其他信息
    const productLinks = document.querySelectorAll('a[href*="/p/"]');

    const seen = new Set();
    productLinks.forEach((link) => {
      try {
        const href = link.href;
        if (seen.has(href)) return;
        seen.add(href);

        const title =
          link.textContent.trim() ||
          link.querySelector("span")?.textContent?.trim() ||
          "";
        if (!title || title.length < 3) return;

        // 向上找父级容器
        let container = link.parentElement;
        for (let i = 0; i < 5; i++) {
          if (!container) break;
          if (
            container.className &&
            (container.className.includes("feed-block") ||
              container.className.includes("feed-row") ||
              container.className.includes("card"))
          ) {
            break;
          }
          container = container.parentElement;
        }

        const searchScope = container || document;

        // 价格
        const priceEl =
          searchScope.querySelector(
            ".z-highlight, .feed-block-extras .z-highlight, .red, [class*=price]"
          );
        const price = priceEl?.textContent?.trim() || "";

        // 来源
        const mallEl = searchScope.querySelector(
          ".mall, .z-mall, [class*=mall], .feed-block-extras a"
        );
        const mall = mallEl?.textContent?.trim() || "";

        // 值得/不值
        const worthEl = searchScope.querySelector(
          "[class*=worth], .feed-ver-worth, .rating"
        );
        const worth = worthEl?.textContent?.trim() || "";

        // 描述
        const descEl =
          searchScope.querySelector(".feed-block-desc, [class*=desc]") ||
          searchScope.querySelector("p");
        const desc = descEl?.textContent?.trim() || "";

        items.push({
          title: title.substring(0, 80),
          price,
          link: href,
          mall,
          worth,
          desc: desc.substring(0, 100),
        });
      } catch {
        // skip
      }
    });

    return items;
  });

  console.log(`  提取到 ${products.length} 条`);
  return products;
}

// ==== 1688 采集 ====

async function scrape1688(page, keyword) {
  console.log("\n━━━ 1688 阿里巴巴 ━━━");

  try {
    const url = `https://s.1688.com/selloffer/offer_search.htm?keywords=${encodeURIComponent(keyword)}&n=y`;
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await randomDelay(3000, 5000);

    const products = await page.evaluate(() => {
      const items = [];
      const cards = document.querySelectorAll(
        ".offer-list-item, .sm-offer-item, [class*=offer], .list-item, .item"
      );

      cards.forEach((el) => {
        const title =
          el.querySelector(".title, .offer-title, a[class*=title]")?.textContent?.trim() ||
          el.querySelector("a[href*='offer']")?.textContent?.trim() ||
          "";
        if (!title || title.length < 4) return;

        const price =
          el.querySelector(".price, .sm-offer-priceNum, [class*=price]")?.textContent?.trim() || "";
        const link =
          el.querySelector("a[href*='offer']")?.href || "";

        items.push({ title: title.substring(0, 80), price, link, source: "1688" });
      });

      return items;
    });

    console.log(`  提取到 ${products.length} 条`);
    return products;
  } catch (e) {
    console.log(`  1688 失败: ${e.message}`);
    return [];
  }
}

// ==== 百度搜索作为备选（聚合多平台信息） ====

async function scrapeBaiduShop(page, keyword) {
  console.log("\n━━━ 百度商品搜索 ━━━");

  try {
    // 百度会自然聚合电商信息在搜索结果中
    const url = `https://www.baidu.com/s?wd=${encodeURIComponent(keyword + " 价格 评测")}`;
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    await randomDelay(2000, 3000);

    const products = await page.evaluate(() => {
      const items = [];
      const results = document.querySelectorAll(".result, .c-container");

      results.forEach((el) => {
        const title =
          el.querySelector("h3")?.textContent?.trim() || "";
        const abstract =
          el.querySelector(".c-abstract, .c-span-last")?.textContent?.trim() || "";
        const link = el.querySelector("a")?.href || "";

        if (title && title.length > 4) {
          items.push({
            title: title.substring(0, 80),
            desc: abstract.substring(0, 200),
            link,
            source: "百度",
          });
        }
      });

      return items;
    });

    console.log(`  提取到 ${products.length} 条`);
    return products;
  } catch (e) {
    console.log(`  百度失败: ${e.message}`);
    return [];
  }
}

// ==== 分析报告 ====

function generateReport(allProducts, keyword) {
  const ts = new Date().toLocaleString("zh-CN");
  const flat = allProducts.flat();
  const withPrice = flat.filter(
    (p) => p.price && p.price.match(/[\d.]+/)
  );

  // 提取价格数值
  withPrice.forEach((p) => {
    const m = p.price.match(/[\d.]+/g);
    if (m) p._price = parseFloat(m[0]);
  });

  let md = [];
  md.push(`# 🔍 「${keyword}」竞品分析报告`);
  md.push("");
  md.push(`> 📅 ${ts}  |  🛠️ Puppeteer + Claude Code`);
  md.push(`> 📦 跨平台采集: ${flat.length} 条有效数据`);
  md.push("");

  // 价格分析
  const prices = withPrice.map((p) => p._price).filter((p) => p > 0).sort((a, b) => a - b);

  if (prices.length > 0) {
    md.push("## 一、价格全景");
    md.push("");
    md.push(`| 指标 | 数值 |`);
    md.push(`|------|------|`);
    md.push(`| 最低价 | ¥${prices[0].toFixed(0)} |`);
    md.push(`| 最高价 | ¥${prices[prices.length - 1].toFixed(0)} |`);
    md.push(`| 中位数 | ¥${prices[Math.floor(prices.length / 2)].toFixed(0)} |`);
    md.push(`| 均价 | ¥${(prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(0)} |`);
    md.push("");

    // 价格段
    md.push("### 价格分布");
    md.push("");
    const buckets = [
      { l: "0-50", min: 0, max: 50 },
      { l: "50-100", min: 50, max: 100 },
      { l: "100-200", min: 100, max: 200 },
      { l: "200-500", min: 200, max: 500 },
      { l: "500+", min: 500, max: 999999 },
    ];
    md.push("| 价格段 | 数量 | 占比 |");
    md.push("|--------|------|------|");
    buckets.forEach((b) => {
      const n = prices.filter((p) => p >= b.min && p < b.max).length;
      md.push(`| ¥${b.l} | ${n} | ${((n / prices.length) * 100).toFixed(1)}% |`);
    });
    md.push("");
  }

  // TOP 列表
  md.push("## 二、商品列表");
  md.push("");

  const display = flat.slice(0, 30);
  md.push("| # | 商品 | 价格 | 来源 |");
  md.push("|---|------|------|------|");
  display.forEach((p, i) => {
    const price = p.price || p._price ? `¥${p._price || p.price}` : "—";
    const src = p.source || p.mall || "—";
    md.push(`| ${i + 1} | ${(p.title || "").substring(0, 55)} | ${price} | ${src.substring(0, 12)} |`);
  });
  md.push("");

  // 卖点词云
  md.push("## 三、卖点洞察");
  md.push("");

  const allText = flat.map((p) => p.title + " " + (p.desc || "")).join(" ");
  const features = [
    "降噪", "ANC", "ENC", "Pro", "游戏", "低延迟", "运动", "防水", "入耳", "半入耳",
    "续航", "快充", "无线充", "HiFi", "Hi-Res", "LDAC", "aptX", "透明模式",
    "多设备", "双连", "APP", "触控",
  ];
  md.push("| 卖点 | 提及数 | 热度 |");
  md.push("|------|--------|------|");
  features.forEach((f) => {
    const re = new RegExp(f, "i");
    const n = flat.filter((p) => re.test(p.title)).length;
    if (n > 0) {
      md.push(`| ${f} | ${n} | ${n > flat.length * 0.3 ? "🔥🔥🔥" : n > flat.length * 0.15 ? "🔥🔥" : "🔥"} |`);
    }
  });
  md.push("");

  // 策略
  md.push("## 四、策略建议");
  md.push("");
  md.push("### 💰 定价建议");
  if (prices.length > 0) {
    const q1 = prices[Math.floor(prices.length * 0.25)];
    const q3 = prices[Math.floor(prices.length * 0.75)];
    md.push(`- 中位价 **¥${prices[Math.floor(prices.length / 2)].toFixed(0)}** 是市场主流心理价位`);
    md.push(`- 主力定价区间: ¥${q1.toFixed(0)} ~ ¥${q3.toFixed(0)}`);
    md.push(`- 建议设置引流款(<¥${(q1 * 0.8).toFixed(0)}) + 利润款(¥${q1.toFixed(0)}~${q3.toFixed(0)}) + 形象款(>¥${q3.toFixed(0)})`);
  }
  md.push("");
  md.push("### 🎯 卖点优先级");
  const anc = /降噪|ANC/i.test(allText);
  const game = /游戏|低延迟/i.test(allText);
  const sport = /运动|防水/i.test(allText);
  const batt = /续航|快充|无线充/i.test(allText);
  if (anc) md.push("1. 🥇 **降噪** — 最高频卖点，必须作为核心功能");
  if (batt) md.push("2. 🥈 **续航/充电** — 用户决策关键因素");
  if (game) md.push("3. 🥉 **低延迟** — 游戏场景差异化优势");
  if (sport) md.push("4. 📌 **运动防水** — 垂直场景突破口");
  md.push("");

  md.push("### 📋 执行清单");
  md.push("- [ ] 标题: 格式 = `【品牌】核心卖点 + 场景 + 目标用户`");
  md.push("- [ ] 主图: 前3张突出降噪/续航/音质, 后2张场景实拍");
  md.push("- [ ] 定价: 设定引流/利润/形象三档");
  md.push("- [ ] 监控: 每周自动采集 TOP 30 竞品, 追踪调价");
  md.push("- [ ] 关键词: 投放降噪/长续航/低延迟等长尾词");
  md.push("");

  md.push("## 五、采集记录");
  md.push("");
  md.push("| 平台 | 状态 | 数据量 |");
  md.push("|------|------|--------|");

  // 平台统计
  const sources = {};
  flat.forEach((p) => {
    const s = p.source || p.mall || "未知";
    sources[s] = (sources[s] || 0) + 1;
  });
  Object.entries(sources).forEach(([s, n]) => {
    md.push(`| ${s} | ✅ | ${n} 条 |`);
  });

  md.push("");
  md.push(`> 🛠️ Puppeteer + Stealth + CDP 反检测  |  ${ts}`);
  md.push(`> ⚠️ 京东/淘宝/拼多多搜索页需要登录 → 使用 auto-login.js 先登录再采集`);

  return md.join("\n");
}

// ==== MAIN ====

(async () => {
  console.clear();
  console.log("🛒 电商竞品采集 V3 — 多源聚合");
  console.log(`   关键词: ${KEYWORD}\n`);

  const { browser, page } = await createStealthBrowser({
    headless: false,
    sessionName: "ecom-v3",
  });

  const allResults = [];

  try {
    // 三个数据源
    const smzdmData = await scrapeSMZDM(page, KEYWORD);
    allResults.push(...smzdmData);

    const b1688Data = await scrape1688(page, KEYWORD);
    allResults.push(...b1688Data);

    const baiduData = await scrapeBaiduShop(page, KEYWORD);
    allResults.push(...baiduData);

    await saveSession(page, "ecom-v3");
  } finally {
    await browser.close();
  }

  // 去重 + 清洗
  const seen = new Set();
  const cleaned = allResults.filter((p) => {
    if (!p.title || p.title.length < 3) return false;
    const key = p.title.substring(0, 30);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  console.log(`\n📊 总计: ${cleaned.length} 条 (去重后)`);

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // 保存数据
  const jsonFile = path.join(OUTPUT_DIR, `${KEYWORD}_raw.json`);
  fs.writeFileSync(jsonFile, JSON.stringify(cleaned, null, 2), "utf-8");

  // 生成报告
  const report = generateReport(cleaned, KEYWORD);
  const reportFile = path.join(OUTPUT_DIR, `${KEYWORD}_竞品报告.md`);
  fs.writeFileSync(reportFile, report, "utf-8");

  console.log(`📄 报告: ${reportFile}`);
  console.log(`📊 数据: ${jsonFile}`);
  console.log(`\n${report}`);
})();
