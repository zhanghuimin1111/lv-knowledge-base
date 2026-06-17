/**
 * 快速诊断 SMZDM 搜索页 DOM
 */
const {
  createStealthBrowser,
  screenshot,
  randomDelay,
} = require("../scripts/browser-config");
const path = require("path");
const fs = require("fs");

(async () => {
  const { browser, page } = await createStealthBrowser({
    headless: false,
    sessionName: "diag-smzdm",
  });

  try {
    const url = "https://search.smzdm.com/?c=home&s=蓝牙耳机&order=score";
    console.log("导航到:", url);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await randomDelay(3000, 5000);

    const data = await page.evaluate(() => {
      // 1. 探测所有可能的商品链接
      const links = Array.from(document.querySelectorAll("a[href]"));
      const productLinks = links.filter(
        (a) =>
          a.href.includes("/p/") ||
          a.href.includes("item") ||
          a.href.includes("goods") ||
          a.href.includes("detail")
      );

      // 2. 探测 class 模式
      const allClasses = new Set();
      document.querySelectorAll("*").forEach((el) => {
        if (el.className && typeof el.className === "string") {
          el.className.split(/\s+/).forEach((c) => {
            if (c.length > 3 && c.length < 50) allClasses.add(c);
          });
        }
      });

      // 3. 探测含「耳机」文字的元素
      const headphoneEls = [];
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_ELEMENT
      );
      let node;
      while ((node = walker.nextNode())) {
        if (
          node.textContent &&
          node.textContent.includes("耳机") &&
          node.children.length === 0
        ) {
          const parent = node.parentElement;
          if (parent && !headphoneEls.find((h) => h.parent === parent.className)) {
            headphoneEls.push({
              tag: node.tagName,
              text: node.textContent.trim().substring(0, 60),
              parentTag: parent.tagName,
              parentClass: parent.className?.substring(0, 60) || "",
            });
          }
        }
      }

      // 4. 页面 head title
      const title = document.title;

      // 5. 所有 a 标签列表
      const allLinks = Array.from(document.querySelectorAll("a"))
        .slice(0, 100)
        .map((a) => ({
          text: (a.textContent || "").trim().substring(0, 40),
          href: (a.href || "").substring(0, 100),
          class: a.className?.substring(0, 40),
        }));

      return {
        title,
        totalLinks: links.length,
        productLinkCount: productLinks.length,
        sampleProductLinks: productLinks
          .slice(0, 5)
          .map((a) => ({
            href: a.href.substring(0, 100),
            text: a.textContent.trim().substring(0, 50),
            parentClass: a.parentElement?.className?.substring(0, 50),
          })),
        classCount: allClasses.size,
        headphoneMentions: headphoneEls.slice(0, 10),
        allLinks: allLinks.slice(0, 20),
        bodyStart: document.body.innerHTML.substring(0, 5000),
      };
    });

    console.log("Page Title:", data.title);
    console.log("Product Links:", data.productLinkCount);
    console.log("\nHeadphone mentions:");
    data.headphoneMentions.forEach((h) => {
      console.log(`  [${h.parentClass}] ${h.text}`);
    });
    console.log("\nSample product links:");
    data.sampleProductLinks.forEach((l) => {
      console.log(`  [${l.parentClass}] ${l.text.substring(0, 50)}`);
    });

    // Dump raw HTML to file
    const htmlFile = path.join(__dirname, "..", "output", "smzdm_dump.html");
    fs.writeFileSync(htmlFile, data.bodyStart, "utf-8");
    console.log("\nHTML dump:", htmlFile);

    await screenshot(page, "smzdm_diagnose");
  } finally {
    await browser.close();
  }
})();
