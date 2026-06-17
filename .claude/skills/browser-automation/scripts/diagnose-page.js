/**
 * 页面诊断工具 — 探测目标网站的 DOM 结构和选择器
 *
 * 用法: node diagnose-page.js --url "https://..." [--headed]
 */
const {
  createStealthBrowser,
  screenshot,
  randomDelay,
} = require("./browser-config");

(async () => {
  const args = require("minimist")(process.argv.slice(2), {
    string: ["url"],
    boolean: ["headed"],
  });

  const url = args.url || "https://search.jd.com/Search?keyword=蓝牙耳机&enc=utf-8";
  const headed = args.headed !== false; // 默认 headed

  console.log("=".repeat(60));
  console.log("  🔬 页面诊断工具");
  console.log(`  URL: ${url}`);
  console.log(`  Mode: ${headed ? "headed" : "headless"}`);
  console.log("=".repeat(60));

  const { browser, page } = await createStealthBrowser({
    headless: !headed,
    sessionName: "diagnose",
  });

  try {
    console.log("\n1️⃣ 导航...");
    await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });
    await randomDelay(2000, 3000);

    // 基本信息
    const finalUrl = await page.url();
    const title = await page.title();
    console.log(`   URL: ${finalUrl}`);
    console.log(`   标题: ${title}`);

    // 截图
    await screenshot(page, "diagnose");

    // 查找所有可能的产品容器
    console.log("\n2️⃣ 探测可能的商品容器...");
    const containerCandidates = await page.evaluate(() => {
      const candidates = [
        ".gl-item", ".goods-list-v2 .gl-item", ".gl-warp .gl-item",
        ".product", ".product-item", ".goods-item",
        "[class*=goods]", "[class*=product]", "[class*=item]",
        ".J_goodsList > li", ".m-list li", ".list-item",
        ".result-item", ".search-item",
      ];
      const results = {};
      candidates.forEach((sel) => {
        const els = document.querySelectorAll(sel);
        if (els.length > 0) {
          results[sel] = els.length;
        }
      });
      return results;
    });

    if (Object.keys(containerCandidates).length > 0) {
      console.log("   发现以下匹配容器:");
      Object.entries(containerCandidates)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .forEach(([sel, count]) => {
          console.log(`     ${sel} → ${count} 个元素`);
        });
    } else {
      console.log("   ❌ 未找到任何已知容器!");
    }

    // 探测页面中的 class 模式
    console.log("\n3️⃣ 探测 body 内的顶层 class 模式...");
    const topClasses = await page.evaluate(() => {
      const classes = new Set();
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_ELEMENT
      );
      let node;
      let count = 0;
      while ((node = walker.nextNode()) && count < 5000) {
        count++;
        if (node.className && typeof node.className === "string") {
          node.className
            .split(/\s+/)
            .filter((c) => c.length > 2)
            .forEach((c) => classes.add(c));
        }
      }
      return Array.from(classes).sort().slice(0, 80);
    });
    console.log(`   发现 ${topClasses.length} 个唯一 class（显示前80个）`);
    console.log(`   ${topClasses.join(", ")}`);

    // 探测链接
    console.log("\n4️⃣ 页面上的链接抽样...");
    const links = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("a[href]"))
        .slice(0, 30)
        .map((a) => ({
          text: (a.textContent || "").trim().substring(0, 50),
          href: a.href?.substring(0, 100),
          class: a.className?.substring(0, 50),
        }));
    });
    links.slice(0, 15).forEach((l) => {
      console.log(`   [${l.class || "—"}] ${l.text} → ${l.href}`);
    });

    // 如果有 product/gl-item 相关 class，进一步分析
    console.log("\n5️⃣ 分析第一个可能的商品元素...");
    const firstItemHtml = await page.evaluate(() => {
      const candidates = [
        ".gl-item:first-child",
        ".goods-item:first-child",
        "[class*=product]:first-child",
        "[class*=goods]:first-child",
        ".J_goodsList > li:first-child",
        ".list-item:first-child",
      ];
      for (const sel of candidates) {
        const el = document.querySelector(sel);
        if (el) return el.outerHTML.substring(0, 2000);
      }
      return null;
    });

    if (firstItemHtml) {
      console.log("   第一个商品 HTML:");
      console.log(firstItemHtml.substring(0, 1500));
    } else {
      console.log("   ❌ 未找到任何商品容器");

      // 打印 body 开头部分
      const bodyStart = await page.evaluate(
        () => document.body.innerHTML.substring(0, 3000)
      );
      console.log("\n   body HTML 前 3000 字符:");
      console.log(bodyStart);
    }
  } catch (err) {
    console.error("诊断失败:", err.message);
  } finally {
    await browser.close();
    console.log("\n✅ 诊断完成");
  }
})();
