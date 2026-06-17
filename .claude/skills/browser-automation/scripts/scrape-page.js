/**
 * 通用网页采集器
 *
 * 支持：
 * - 单页数据提取（CSS 选择器 / XPath / JS 表达式）
 * - 分页自动翻页采集
 * - 动态内容等待
 * - 表格 / 列表结构化提取
 * - 导出 JSON / CSV
 *
 * 调用方式：
 *   node scrape-page.js --url "https://..." --config config.json
 *   或在代码中 require('./scrape-page') 编程调用
 */

const {
  createStealthBrowser,
  randomDelay,
  humanScroll,
  screenshot,
} = require("./browser-config");
const fs = require("fs");
const path = require("path");

// ============== 提取器核心 ==============

/**
 * 从页面提取结构化数据
 *
 * @param {Page} page - Puppeteer Page 实例
 * @param {Object} extractConfig - 提取配置
 * @param {string} extractConfig.container - 列表容器选择器（如 ".product-list > li"）
 * @param {Object[]} extractConfig.fields - 字段定义
 * @param {string} extractConfig.fields[].name - 字段名
 * @param {string} extractConfig.fields[].selector - CSS 选择器
 * @param {string} [extractConfig.fields[].attr] - 提取属性（默认 textContent）
 * @param {string} [extractConfig.fields[].regex] - 可选的提取正则
 * @returns {Promise<Object[]>}
 */
async function extractItems(page, extractConfig) {
  const { container, fields, waitForSelector } = extractConfig;

  if (waitForSelector) {
    await page.waitForSelector(waitForSelector, { timeout: 15000 });
  }

  const items = await page.evaluate((config) => {
    const containers = document.querySelectorAll(config.container);
    const results = [];

    containers.forEach((el) => {
      const item = {};
      config.fields.forEach((field) => {
        const subEl = el.querySelector(field.selector);
        if (!subEl) {
          item[field.name] = "";
          return;
        }

        let value;
        if (field.attr === "href") {
          value = subEl.href || subEl.getAttribute("href") || "";
        } else if (field.attr === "src") {
          value = subEl.src || subEl.getAttribute("src") || "";
        } else if (field.attr) {
          value = subEl.getAttribute(field.attr) || "";
        } else {
          value = subEl.textContent || "";
        }

        // 正则提取
        if (field.regex && value) {
          const match = value.match(new RegExp(field.regex));
          value = match ? match[1] || match[0] : value;
        }

        item[field.name] = value.trim();
      });
      results.push(item);
    });

    return results;
  }, extractConfig);

  return items;
}

/**
 * 从单个页面提取指定文本/属性
 *
 * @param {Page} page
 * @param {Object} schema - { fieldName: "selector@attr" }，@attr 可选
 * @returns {Promise<Object>}
 */
async function extractFields(page, schema) {
  const result = {};
  for (const [name, spec] of Object.entries(schema)) {
    const [selector, attr] = spec.split("@");
    try {
      await page.waitForSelector(selector, { timeout: 5000 });
      result[name] = await page.evaluate(
        (sel, attribute) => {
          const el = document.querySelector(sel);
          if (!el) return "";
          if (attribute === "href") return el.href || el.getAttribute("href");
          if (attribute === "src") return el.src || el.getAttribute("src");
          if (attribute) return el.getAttribute(attribute);
          return el.textContent.trim();
        },
        selector,
        attr || ""
      );
    } catch {
      result[name] = "";
    }
  }
  return result;
}

// ============== 分页采集 ==============

/**
 * 自动翻页采集
 *
 * @param {Page} page
 * @param {Object} config
 * @param {string} config.nextSelector - "下一页"按钮选择器
 * @param {number} config.maxPages - 最大采集页数（默认 10）
 * @param {Function} config.onPage - 每页回调，参数 (page, pageNum)
 * @returns {Promise<Array>} 所有页面数据的合并结果
 */
async function scrapeAllPages(page, config) {
  const { nextSelector, maxPages = 10, onPage, extractConfig } = config;
  const allResults = [];
  let pageNum = 0;

  while (pageNum < maxPages) {
    pageNum++;
    console.log(`[scrape] 第 ${pageNum} 页...`);

    // 等待内容加载
    await randomDelay(1000, 2500);

    // 提取当前页
    const pageData = extractConfig
      ? await extractItems(page, extractConfig)
      : await onPage(page, pageNum);
    allResults.push(...pageData);
    console.log(`[scrape] 已采集 ${allResults.length} 条`);

    // 尝试翻页
    const hasNext = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      if (!btn) return false;
      if (btn.disabled || btn.classList.contains("disabled")) return false;
      return true;
    }, nextSelector);

    if (!hasNext) {
      console.log("[scrape] 已到最后一页");
      break;
    }

    // 点击下一页
    await page.click(nextSelector);
    await randomDelay(1500, 3000);
  }

  return allResults;
}

// ============== 整页内容提取 ==============

/**
 * 提取页面全部文本（用于 AI 分析）
 */
async function extractPageText(page) {
  return await page.evaluate(() => {
    // 移除 script/style 标签
    const clone = document.body.cloneNode(true);
    clone
      .querySelectorAll("script, style, noscript, iframe, nav, footer")
      .forEach((el) => el.remove());
    return clone.textContent.replace(/\s{3,}/g, "\n").trim();
  });
}

/**
 * 提取页面为 Markdown（使用 markitdown 惯用模式）
 */
async function extractPageMarkdown(page) {
  return await page.evaluate(() => {
    const title =
      document.querySelector("h1")?.textContent?.trim() || document.title;
    const url = location.href;

    let md = `# ${title}\n\n> 来源: ${url}\n\n`;

    // 提取所有标题和段落
    const contentEl =
      document.querySelector("article, main, .content, .article") ||
      document.body;
    const walker = document.createTreeWalker(
      contentEl,
      NodeFilter.SHOW_ELEMENT,
      {
        acceptNode: (node) => {
          const tag = node.tagName;
          if (/^H[1-6]$/.test(tag) || tag === "P" || tag === "LI")
            return NodeFilter.FILTER_ACCEPT;
          return NodeFilter.FILTER_SKIP;
        },
      }
    );

    let node;
    while ((node = walker.nextNode())) {
      const tag = node.tagName;
      const text = node.textContent.trim();
      if (!text) continue;

      if (/^H1$/i.test(tag)) md += `\n## ${text}\n\n`;
      else if (/^H2$/i.test(tag)) md += `\n### ${text}\n\n`;
      else if (/^H[3-6]$/i.test(tag)) md += `\n#### ${text}\n\n`;
      else if (tag === "LI") md += `- ${text}\n`;
      else md += `${text}\n\n`;
    }

    return md;
  });
}

// ============== CLI 入口 ==============

async function main() {
  const args = require("minimist")(process.argv.slice(2), {
    string: ["url", "config", "output", "session"],
    boolean: ["headless", "markdown", "text"],
    default: {
      output: "scrape_result.json",
    },
  });

  const url = args.url || args._[0];
  if (!url) {
    console.error("用法: node scrape-page.js --url <URL> [选项]");
    console.error("  --config   JSON 提取配置文件路径");
    console.error("  --output   输出文件路径");
    console.error("  --session  会话名（持久化 cookies）");
    console.error("  --markdown 导出为 Markdown");
    console.error("  --text     导出纯文本");
    console.error("  --headless 无头模式");
    process.exit(1);
  }

  console.log(`[scrape] 目标: ${url}`);

  const { browser, page } = await createStealthBrowser({
    headless: args.headless,
    sessionName: args.session || "scrape-default",
  });

  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 });
    console.log("[scrape] 页面已加载");

    let result;

    if (args.markdown) {
      result = await extractPageMarkdown(page);
      args.output = args.output.replace(".json", ".md");
    } else if (args.text) {
      result = await extractPageText(page);
      args.output = args.output.replace(".json", ".txt");
    } else if (args.config) {
      const config = JSON.parse(fs.readFileSync(args.config, "utf-8"));
      if (config.nextSelector) {
        // 分页模式
        result = await scrapeAllPages(page, {
          ...config,
          extractConfig: config,
        });
      } else {
        result = await extractItems(page, config);
      }
    } else {
      // 默认：提取标题 + 全文文本
      const title = await page.title();
      result = { title, url: await page.url(), text: await extractPageText(page) };
    }

    // 保存结果
    const outputPath = path.resolve(args.output);
    const ext = path.extname(outputPath);
    const content =
      ext === ".json" ? JSON.stringify(result, null, 2) : String(result);
    fs.writeFileSync(outputPath, content, "utf-8");
    console.log(`[scrape] 结果已保存: ${outputPath} (${content.length} 字符)`);

    // 截图留底
    await screenshot(page, "scrape_final");
  } finally {
    await browser.close();
  }
}

// 直接运行时执行 CLI
if (require.main === module) {
  main().catch((err) => {
    console.error("[scrape] 失败:", err.message);
    process.exit(1);
  });
}

module.exports = {
  extractItems,
  extractFields,
  extractPageText,
  extractPageMarkdown,
  scrapeAllPages,
};
