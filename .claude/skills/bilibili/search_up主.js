// search_up主.js — Search Bilibili for an UP主, list their videos
// Usage: node search_up主.js "<UP主名称>"
const puppeteer = require('puppeteer');

const query = process.argv[2];
if (!query) { console.error('Usage: node search_up主.js "<UP主名称>"'); process.exit(1); }

(async () => {
  const browser = await puppeteer.launch({ headless: false, defaultViewport: null, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36');

  // Step 1: search
  console.log(`[1] 搜索"${query}"...`);
  const searchUrl = 'https://search.bilibili.com/all?keyword=' + encodeURIComponent(query);
  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise(r => setTimeout(r, 5000));
  await page.screenshot({ path: 'bilibili_search_result.png', fullPage: false });

  // Step 2: extract page info
  const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 5000));
  console.log('\n===== 搜索结果 =====');
  console.log(bodyText);

  // Step 3: extract video cards
  const cards = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.bili-video-card, [class*="video-card"]'))
      .slice(0, 15).map(el => ({
        text: el.textContent?.trim()?.substring(0, 300),
        href: el.querySelector('a')?.href || ''
      }))
  );
  console.log('\n===== 视频卡片 =====');
  cards.forEach((c, i) => { if (c.href) console.log(`${i + 1}. ${c.text}\n   链接: ${c.href}`); });

  // Step 4: find UP主 space
  const uid = await page.evaluate(() => {
    const links = document.querySelectorAll('a[href*="space.bilibili.com"]');
    for (const l of links) { if (l.textContent?.includes(RegExp.$1) || l.href?.includes('space')) return l.href.match(/\d+/)?.[0]; }
    return null;
  });
  if (!uid) {
    // Fallback: search user tab
    const match = bodyText.match(/space\/(\d+)/) || bodyText.match(/space\.bilibili\.com\/(\d+)/);
    const fallbackUid = match?.[1];
    if (fallbackUid) {
      console.log(`\n找到UP主UID: ${fallbackUid}`);
      await page.goto(`https://space.bilibili.com/${fallbackUid}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise(r => setTimeout(r, 5000));
      await page.screenshot({ path: 'bilibili_space.png', fullPage: false });
      console.log('空间截图: bilibili_space.png');
    }
  } else {
    console.log(`\nUP主空间: https://space.bilibili.com/${uid}`);
    await page.goto(`https://space.bilibili.com/${uid}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 5000));
    await page.screenshot({ path: 'bilibili_space.png', fullPage: false });
  }

  console.log('\n✅ 完成! 浏览器保持打开。');
})();
