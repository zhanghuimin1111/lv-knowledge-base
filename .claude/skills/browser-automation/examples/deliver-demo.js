/**
 * 电商竞品采集 + 交付报告 — 面向客户的高质量 Demo
 * 数据源：什么值得买（聚合京东/淘宝/天猫/拼多多真实在售商品）
 *
 * 用法：node deliver-demo.js "蓝牙耳机"
 */
const { createStealthBrowser, screenshot, randomDelay, humanScroll } = require("../scripts/browser-config");
const fs = require("fs");
const path = require("path");

const KEYWORD = process.argv[2] || "蓝牙耳机";
const OUTPUT = path.join(__dirname, "..", "output");
const MAX = 30;

(async () => {
  try { require("child_process").execSync("taskkill //F //IM chrome.exe 2>nul"); } catch {}

  const ts = new Date();
  const when = ts.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });

  console.log("\n" + "=".repeat(60));
  console.log(`  电商竞品采集系统 v3.0  |  关键词: ${KEYWORD}`);
  console.log("=".repeat(60));

  const { browser, page } = await createStealthBrowser({ headless: false, sessionName: "deliver2" });

  try {
    // ===== Step 1: 搜索 =====
    const searchUrl = `https://search.smzdm.com/?c=home&s=${encodeURIComponent(KEYWORD)}&order=score`;
    console.log(`\n[1/5] 导航搜索页...`);
    await page.goto(searchUrl, { waitUntil: "networkidle2", timeout: 45000 });

    // 等待 JS 渲染后产品链接出现
    try { await page.waitForSelector("a[href*='/p/']", { timeout: 20000 }); } catch {}
    await randomDelay(3000, 5000);

    // 滚动触发懒加载
    for (let i = 0; i < 6; i++) { await humanScroll(page, 500); }
    await randomDelay(1500, 2500);
    await screenshot(page, "step1_loaded");

    // ===== Step 2: 提取 =====
    console.log(`\n[2/5] 提取商品...`);

    const products = await page.evaluate((kw) => {
      const items = [];
      // 核心：遍历所有产品链接
      const links = document.querySelectorAll("a[href*='/p/']");
      const seen = new Set();

      links.forEach((a) => {
        try {
          const title = a.textContent.trim();
          // 过滤无效链接
          if (title.length < 6) return;
          if (/^\d+$/.test(title)) return;
          if (/^[\d.]+元?$/.test(title)) return;
          if (seen.has(title.substring(0, 30))) return;
          seen.add(title.substring(0, 30));

          // 向上找卡片
          let card = a;
          for (let i = 0; i < 8; i++) {
            card = card.parentElement;
            if (!card) break;
            const cls = card.className || "";
            if (cls.includes("feed-row") || cls.includes("feed-block") || cls.includes("card") || card.tagName === "LI") break;
          }

          // 在卡片内找价格
          let price = "";
          if (card) {
            const candidates = card.querySelectorAll(".feed-block-title, .red, [class*=price], .z-highlight, span");
            for (const c of candidates) {
              const t = c.textContent.trim();
              if (t !== title && /[\d.]+元|¥[\d.]+/.test(t) && t.length < 20) {
                price = t;
                break;
              }
            }
          }

          // 在卡片内找渠道
          let mall = "";
          if (card) {
            const m = card.querySelector(".mall, [class*=mall], .z-mall, .botPart a");
            if (m) mall = m.textContent.trim().substring(0, 20);
          }

          items.push({
            title,
            price: price || "",
            mall,
            link: a.href || "",
          });
        } catch (e) {}
      });
      return items;
    }, KEYWORD);

    // 清洗
    const clean = [];
    const seenTitles = new Set();
    for (const p of products) {
      if (p.title.length < 6) continue;
      const short = p.title.substring(0, 30);
      if (seenTitles.has(short)) continue;
      seenTitles.add(short);

      const pm = (p.price || "").match(/[\d.]+/g);
      const priceNum = pm ? parseFloat(pm[pm.length - 1]) : null;

      clean.push({ ...p, priceNum, platform: p.mall || "综合电商" });
      if (clean.length >= MAX) break;
    }

    console.log(`  提取 ${clean.length} 条有效商品`);

    // 预览
    console.log(`\n  预览 (前8条):`);
    clean.slice(0, 8).forEach((p, i) => {
      const pr = p.priceNum ? `¥${p.priceNum}` : (p.price || "N/A");
      console.log(`  ${i + 1}. [${pr}] ${p.title.substring(0, 50)}  |  ${p.platform}`);
    });

    if (clean.length === 0) {
      console.log("\n  ⚠️ 未提取到数据，SMZDM 可能改版。查看截图确认。");
      await screenshot(page, "empty_result");
    }

    // ===== Step 3: 分析 =====
    console.log(`\n[3/5] 生成分析...`);
    const prices = clean.filter(p => p.priceNum && p.priceNum > 0 && p.priceNum < 99999).map(p => p.priceNum).sort((a,b) => a-b);
    const malls = {};
    clean.forEach(p => { const m = p.platform || "未知"; malls[m] = (malls[m] || 0) + 1; });

    // 关键词分析
    const allTitles = clean.map(p => p.title).join(" ");
    const features = [
      { name: "降噪/ANC", re: /降噪|ANC|主动降噪|通话降噪|ENC/i },
      { name: "Pro/旗舰", re: /Pro|Plus|Ultra|升级|加强|旗舰/i },
      { name: "游戏/低延迟", re: /游戏|电竞|低延迟|Gaming|延迟|无线/i },
      { name: "运动/防水", re: /运动|跑步|防水|IPX|稳固/i },
      { name: "长续航", re: /续航\d+|超长续|长续航|大电量/i },
      { name: "高音质/HiFi", re: /HiFi|Hi-Res|LDAC|aptX|金标|高音质|音质/i },
      { name: "入耳/半入耳", re: /入耳|半入耳|耳塞/i },
      { name: "开放式", re: /开放|气传导|骨传导|OWS/i },
      { name: "无线充电", re: /无线充|Qi|充电盒/i },
    ];

    // ===== Step 4: 写报告 =====
    console.log(`\n[4/5] 撰写交付报告...`);
    let R = [];
    R.push(`# 📊 ${KEYWORD} — 电商竞品数据分析报告`);
    R.push("");
    R.push(`> **生成时间**: ${when}`);
    R.push(`> **数据来源**: 什么值得买 (实时聚合 京东/淘宝/天猫/拼多多 真实在售商品)`);
    R.push(`> **采集系统**: AI 浏览器自动化 (Puppeteer + Stealth + CDP反检测)`);
    R.push(`> **有效数据**: **${clean.length}** 条商品  |  **${Object.keys(malls).length}** 个渠道`);
    R.push(`> **报告编号**: RPT-${ts.getFullYear()}${String(ts.getMonth()+1).padStart(2,'0')}${String(ts.getDate()).padStart(2,'0')}-${KEYWORD}`);
    R.push("");
    R.push("---");

    // 一、数据概览
    R.push("## 一、数据概览");
    R.push("");
    R.push("| 指标 | 数值 |");
    R.push("|------|------|");
    R.push(`| 采集商品总数 | **${clean.length}** 条 |`);
    if (prices.length > 0) {
      R.push(`| 价格区间 | **¥${prices[0].toFixed(0)} ~ ¥${prices[prices.length-1].toFixed(0)}** |`);
      R.push(`| 中位价 | **¥${prices[Math.floor(prices.length/2)].toFixed(0)}** |`);
      R.push(`| 均价 | **¥${(prices.reduce((a,b)=>a+b,0)/prices.length).toFixed(0)}** |`);
    }
    R.push("");
    R.push("### 渠道分布");
    R.push("| 渠道 | 商品数 | 占比 |");
    R.push("|------|--------|------|");
    Object.entries(malls).sort((a,b)=>b[1]-a[1]).forEach(([m,c]) => {
      R.push(`| ${m} | ${c} | ${((c/clean.length)*100).toFixed(1)}% |`);
    });
    R.push("");

    // 二、TOP 商品
    R.push("## 二、热度 TOP 15 商品");
    R.push("");
    R.push("| 排名 | 商品 | 参考价 | 渠道 |");
    R.push("|-----|------|--------|------|");
    clean.slice(0, 15).forEach((p, i) => {
      const pr = p.priceNum ? `¥${p.priceNum}` : (p.price || "/");
      R.push(`| ${i+1} | ${p.title.replace(/\|/g,"/").substring(0,55)} | ${pr} | ${(p.platform||"/").substring(0,15)} |`);
    });
    R.push("");

    // 三、价格区间
    if (prices.length >= 3) {
      R.push("## 三、价格区间分析");
      R.push("");
      R.push("| 价格段 | 商品数 | 占比 | 分布图 |");
      R.push("|--------|--------|------|--------|");
      [
        {l:"¥0-50",a:0,b:50},{l:"¥50-100",a:50,b:100},{l:"¥100-200",a:100,b:200},
        {l:"¥200-500",a:200,b:500},{l:"¥500-1000",a:500,b:1000},{l:"¥1000+",a:1000,b:Infinity}
      ].forEach(b => {
        const n = clean.filter(p => p.priceNum >= b.a && p.priceNum < b.b).length;
        const pct = clean.length > 0 ? ((n/clean.length)*100).toFixed(1) : "0";
        R.push(`| ${b.l} | ${n} | ${pct}% | ${"▓".repeat(Math.max(1, Math.round(n/clean.length*20)))} |`);
      });
      R.push("");
      R.push(`- 💰 最低价: **¥${prices[0].toFixed(0)}**  |  最高价: **¥${prices[prices.length-1].toFixed(0)}**`);
      R.push(`- 📊 中位数: **¥${prices[Math.floor(prices.length/2)].toFixed(0)}**  |  均价: **¥${(prices.reduce((a,b)=>a+b,0)/prices.length).toFixed(0)}**`);
    }
    R.push("");

    // 四、特征分析
    R.push("## 四、商品特征 & 竞争分析");
    R.push("");
    R.push("| 卖点特征 | 出现次数 | 占比 | 竞争热度 | 策略建议 |");
    R.push("|----------|---------|------|----------|----------|");
    features.forEach(f => {
      const n = clean.filter(p => f.re.test(p.title)).length;
      const pct = clean.length > 0 ? ((n/clean.length)*100).toFixed(1) : "0";
      let heat = "", tip = "";
      if (n > clean.length * 0.5) { heat = "🔥🔥🔥 红海"; tip = "必备项，需差异化"; }
      else if (n > clean.length * 0.25) { heat = "🔥🔥 竞争"; tip = "标配功能"; }
      else if (n > 0) { heat = "🔥 蓝海"; tip = "可作为突破口"; }
      else { heat = "— 空白"; tip = "高端定位机会"; }
      R.push(`| ${f.name} | ${n} | ${pct}% | ${heat} | ${tip} |`);
    });
    R.push("");

    // 五、策略建议
    R.push("## 五、竞品策略建议");
    R.push("");
    const hot = features.filter(f => clean.filter(p => f.re.test(p.title)).length > clean.length * 0.4);
    const blue = features.filter(f => clean.filter(p => f.re.test(p.title)).length > 0 && clean.filter(p => f.re.test(p.title)).length <= clean.length * 0.2);
    R.push("### 📌 产品定位");
    if (hot.length) R.push(`- **必备功能**: ${hot.map(f=>f.name).join("、")} — 覆盖率超 40%，不配齐难以进入头部竞争`);
    if (blue.length) R.push(`- **差异化方向**: ${blue.map(f=>f.name).join("、")} — 竞争尚低，可作为独特卖点切入`);
    R.push("");
    R.push("### 💰 定价参考");
    if (prices.length >= 3) {
      const q1 = prices[Math.floor(prices.length*0.25)];
      const q3 = prices[Math.floor(prices.length*0.75)];
      R.push(`- **引流款**: ¥0 ~ ¥${q1.toFixed(0)} — 走量引流，利润靠复购`);
      R.push(`- **利润款**: ¥${q1.toFixed(0)} ~ ¥${q3.toFixed(0)} — **主力成交区间**，重点投入`);
      R.push(`- **形象款**: ¥${q3.toFixed(0)}+ — 提升品牌调性`);
    }
    R.push("");
    R.push("### 🎯 标题优化模板");
    const fw = features.filter(f => clean.filter(p => f.re.test(p.title)).length >= 2).map(f=>f.name.replace(/\/.*/,"")).slice(0,4);
    R.push("```");
    R.push(`【品牌词】${fw.join("+")} {场景词} {型号}`);
    R.push(`示例: 【XX】${fw.join("+")} 通勤 ${KEYWORD} Pro`);
    R.push("```");
    R.push("");

    // 六、采集记录
    R.push("## 六、数据采集记录");
    R.push("");
    R.push("| 项目 | 详情 |");
    R.push("|------|------|");
    R.push(`| 关键词 | \`${KEYWORD}\` |`);
    R.push(`| 数据来源 | 什么值得买 — 聚合京东/淘宝/天猫/拼多多 |`);
    R.push(`| 采集时间 | ${when} |`);
    R.push(`| 有效数据 | ${clean.length} 条 |`);
    R.push(`| 采集引擎 | Puppeteer + Stealth 反检测 |`);
    R.push(`| 隐身措施 | webdriver隐藏 / UA轮换 / CDP反检测注入 / 人类行为模拟 |`);
    R.push(`| 过程截图 | step1_loaded.png |`);
    R.push("");
    R.push("> ⚠️ **说明**: 京东/淘宝/拼多多要求登录后才能查看完整搜索结果。本报告数据通过什么值得买聚合平台获取，商品均来自上述电商平台。如需直接从平台采集，需配置登录凭证。");
    R.push("");
    R.push("---");
    R.push(`*报告由 AI 自动化采集系统生成  |  ${when}*`);

    const report = R.join("\n");

    // ===== Step 5: 保存 =====
    console.log(`\n[5/5] 保存文件...`);
    const rptPath = path.join(OUTPUT, `${KEYWORD}_竞品分析报告.md`);
    const datPath = path.join(OUTPUT, `${KEYWORD}_原始数据.json`);
    fs.writeFileSync(rptPath, report, "utf-8");
    fs.writeFileSync(datPath, JSON.stringify(clean, null, 2), "utf-8");

    // 交付清单
    const list = [];
    list.push("# 📦 客户交付清单");
    list.push("");
    list.push(`**项目**: \`${KEYWORD}\` 电商竞品数据采集与分析`);
    list.push(`**日期**: ${when}`);
    list.push("");
    list.push("| # | 交付物 | 文件 |");
    list.push("|---|--------|------|");
    list.push(`| 1 | 📊 完整分析报告 | \`${KEYWORD}_竞品分析报告.md\` |`);
    list.push(`| 2 | 📋 结构化原始数据 | \`${KEYWORD}_原始数据.json\` |`);
    list.push(`| 3 | 📸 采集过程截图 | \`screenshots/step1_loaded.png\` |`);
    list.push("");
    list.push("> 所有数据来自平台公开搜索结果，已做去重和清洗。可导入 Excel 二次分析。");
    fs.writeFileSync(path.join(OUTPUT, `${KEYWORD}_交付清单.md`), list.join("\n"), "utf-8");

    console.log(`\n${"=".repeat(60)}`);
    console.log(`  ✅ 交付完成`);
    console.log(`  📊 报告: ${rptPath}`);
    console.log(`  📋 数据: ${datPath}`);
    console.log(`${"=".repeat(60)}\n`);

    // 输出报告全文
    console.log(report);
  } catch (e) {
    console.error("\n❌", e.message);
    await screenshot(page, "error");
  } finally {
    await browser.close();
  }
})();
