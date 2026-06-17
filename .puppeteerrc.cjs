const {join} = require('path');

/**
 * Puppeteer 配置 — 所有缓存和浏览器都放在 D 盘
 * @see https://pptr.dev/guides/configuration
 */
module.exports = {
  cacheDirectory: join('D:', '桌面', 'puppeteer-cache'),
};
