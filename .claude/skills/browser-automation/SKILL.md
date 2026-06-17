# Browser Automation Skill

浏览器自动化全能工具集 — 网页采集、自动登录、数据提取、反检测隐身。

## When to Use
- 需要采集网页数据（电商、新闻、搜索、表格等）
- 需要模拟登录并保持会话
- 需要自动化填表、提交、翻页等操作
- 需要提取网页内容为结构化数据（JSON/CSV/Markdown）
- 需要绕过常见反爬检测（webdriver 标记、指纹检测）
- 用户说"帮我采集这个网站"、"自动登录"、"爬数据"、"浏览器自动化"

## 架构概览

```
.claude/skills/browser-automation/
├── SKILL.md                  ← 你在这里
├── scripts/
│   ├── browser-config.js     ← Stealth 浏览器 + 会话 + 人类行为模拟
│   ├── scrape-page.js        ← 通用网页采集（单页/分页/Markdown导出）
│   ├── auto-login.js         ← 自动登录 + Cookie 持久化
│   └── extract-data.js       ← 高级提取（表格/列表/无限滚动/电商）
├── examples/
│   └── demo-ecommerce.js     ← 完整电商采集 Demo
├── sessions/                 ← Cookie 持久化存储
├── screenshots/              ← 自动截图留底
└── output/                   ← 采集结果输出
```

## 核心能力对照表

| 需求 | 用哪个脚本 | 调用方式 |
|------|-----------|---------|
| 采集网页全文 | `scrape-page.js` | `node scrape-page.js --url <URL> --text` |
| 导出为 Markdown | `scrape-page.js` | `node scrape-page.js --url <URL> --markdown` |
| 按选择器提取字段 | `scrape-page.js` | `node scrape-page.js --url <URL> --config fields.json` |
| 分页自动翻页 | `scrape-page.js` | 在 config 中加 `nextSelector` |
| 自动登录 | `auto-login.js` | `node auto-login.js --config login.json` |
| 恢复登录会话 | `auto-login.js` | `node auto-login.js --config login.json --restore-only` |
| 提取 HTML 表格 | `extract-data.js` | `node extract-data.js --url <URL> --mode table` |
| 电商数据采集 | `extract-data.js` | `node extract-data.js --url <URL> --mode ecom --platform jd` |
| 无限滚动加载 | `extract-data.js` | 编程调用 `scrollToLoadMore()` |
| MCP 轻量操作 | 直接使用 MCP 工具 | `puppeteer_navigate` / `puppeteer_click` / `puppeteer_fill` |

## Workflow

### Phase 1: 判断采集策略

根据目标网站类型选择策略：

```
目标网站
├── 无需登录，静态内容 → scrape-page.js 直接采集
├── 无需登录，动态加载（滚动/点击更多）→ extract-data.js + scrollToLoadMore
├── 需要登录 → auto-login.js 先登录，再采集
├── 需要绕过反爬 → browser-config.js 的 createStealthBrowser()
└── 简单操作（填表/点击/截图）→ MCP puppeteer 工具
```

### Phase 2: 配置提取规则

**通用提取配置模板** (`fields.json`):

```json
{
  "container": ".product-item",
  "waitForSelector": ".product-item",
  "fields": [
    { "name": "标题", "selector": ".title", "attr": "" },
    { "name": "价格", "selector": ".price", "attr": "", "regex": "[\\d.]+" },
    { "name": "链接", "selector": "a", "attr": "href" },
    { "name": "图片", "selector": "img", "attr": "src" }
  ]
}
```

**分页配置** — 加上 `nextSelector`:

```json
{
  "container": ".result-item",
  "nextSelector": ".pagination .next:not(.disabled)",
  "maxPages": 10,
  "fields": [...]
}
```

### Phase 3: 执行采集

```bash
# 单页采集
node .claude/skills/browser-automation/scripts/scrape-page.js \
  --url "https://search.jd.com/Search?keyword=笔记本电脑" \
  --config fields.json \
  --output result.json

# 全文采集
node .claude/skills/browser-automation/scripts/scrape-page.js \
  --url "https://example.com/article/123" \
  --markdown

# 电商模式
node .claude/skills/browser-automation/scripts/extract-data.js \
  --url "https://search.jd.com/Search?keyword=..." \
  --mode ecom --platform jd --max-items 100
```

### Phase 4: 登录流程（如需要）

**第一步 — 生成登录配置模板：**
```bash
node .claude/skills/browser-automation/scripts/auto-login.js \
  --gen-template "京东"
```
这会生成 `login-config.template.json`，你需要：
1. 打开目标网站登录页，F12 查看元素
2. 找到用户名输入框、密码输入框、提交按钮的 CSS 选择器
3. 找到登录成功后才会出现的元素（如用户头像 `.user-avatar`）
4. 填入配置

**第二步 — 填写真实配置** (`jd-login.json`):
```json
{
  "sessionName": "jd",
  "loginUrl": "https://passport.jd.com/new/login.aspx",
  "loggedInCheckUrl": "https://www.jd.com",
  "usernameSelector": "#loginname",
  "passwordSelector": "#nloginpwd",
  "submitSelector": "#loginsubmit",
  "username": "你的手机号",
  "password": "你的密码",
  "loggedInSelector": ".user-menu, .nickname",
  "extraSteps": [
    { "description": "切换到密码登录", "selector": ".login-tab-r" }
  ],
  "waitAfterLogin": 3
}
```

**第三步 — 执行登录：**
```bash
node .claude/skills/browser-automation/scripts/auto-login.js --config jd-login.json
```
登录成功后 cookies 会自动保存到 `sessions/jd.cookies.json`，下次运行自动恢复。

### Phase 5: 数据分析 & 报告生成

采集到的 JSON 数据交给 Claude 分析：

```
请分析 output/jd_笔记本电脑_result.json，提取：
1. 价格区间分布
2. 评论数 TOP 5 商品
3. 各品牌占有率
4. 性价比推荐
生成一份 Markdown 竞品分析报告
```

## 反检测最佳实践

### 已内置的隐身措施（browser-config.js）

| 检测维度 | 隐身措施 |
|---------|---------|
| `navigator.webdriver` | CDP 注入 → 设为 undefined |
| `navigator.plugins` | 伪装 5 个插件 |
| `navigator.hardwareConcurrency` | 设为 8 |
| User-Agent | 随机轮换中国常用 UA |
| 视口尺寸 | 随机 +-40px 抖动 |
| 语言/时区 | 固定 zh-CN / Asia/Shanghai |
| `--disable-blink-features` | 禁用 AutomationControlled 标记 |

### 进阶隐身（按需叠加）

1. **代理 IP** — `createStealthBrowser({ proxy: "http://user:pass@host:port" })`
2. **持久化 userDataDir** — `createStealthBrowser({ sessionName: "my-session" })`
3. **增加操作延迟** — 用 `randomDelay(500, 2000)` 和 `humanType()`
4. **避免 headless** — 开发时始终用 headed 模式，headless 触发更多检测
5. **TLS 指纹** — 对高防网站，用 curl_cffi 做 API 调用（浏览器只做登录）

### 被检测到的信号

如果遇到验证码或被封：
1. 检查是否 headless → 改为 headed
2. 检查代理 IP 质量 → 换住宅代理
3. 减小请求频率 → 增加 `randomDelay` 间隔
4. 检查 UA 和视口一致性 → 不要用手机 UA + 桌面视口

## 使用 MCP Puppeteer 工具（轻量操作）

当只需要简单操作（导航、截图、点击、填表）时，可以直接用 MCP 工具：

```
技能触发后，Agent 可以直接调用：
- puppeteer_navigate  → 导航到 URL
- puppeteer_screenshot → 截图
- puppeteer_click     → 点击元素
- puppeteer_fill      → 填写输入框
- puppeteer_select    → 下拉选择
- puppeteer_evaluate  → 执行 JS 代码
- puppeteer_hover     → 悬停元素
```

⚠️ **MCP 限制**：
- 不支持 puppeteer-extra 的 stealth 插件
- 不支持分页/无限滚动等复杂逻辑
- 适合快速原型，复杂采集用脚本

## 常见采集场景速查

### 场景 1：采集百度搜索结果
```bash
node scrape-page.js --url "https://www.baidu.com/s?wd=关键词" \
  --config baidu-search.json --output baidu_result.json
```

### 场景 2：采集 B站 UP主视频列表
```bash
node scrape-page.js --url "https://space.bilibili.com/<uid>/video" \
  --config bilibili-space.json --output bilibili_videos.json
```

### 场景 3：采集知乎热榜
```bash
node scrape-page.js --url "https://www.zhihu.com/hot" \
  --config zhihu-hot.json --markdown
```

### 场景 4：采集淘宝/京东商品
```bash
node extract-data.js --url "<搜索URL>" --mode ecom --platform jd
```

### 场景 5：自动登录 + 采集（微博/知乎/钉钉）
```bash
# 先登录
node auto-login.js --config weibo-login.json
# 登录后 cookies 自动保存，后续采集自动复用
node scrape-page.js --url "https://weibo.com/..." --session weibo
```

## Dependencies & Paths

| 工具 | 位置 | 说明 |
|------|------|------|
| Node.js | `D:\Program Files\nodejs\` | 运行所有脚本 |
| Puppeteer | `d:\桌面\lv老师的知识库\node_modules\puppeteer` | 浏览器自动化核心 |
| Puppeteer Extra | `d:\桌面\lv老师的知识库\node_modules\puppeteer-extra` | Stealth 插件宿主 |
| Stealth Plugin | `d:\桌面\lv老师的知识库\node_modules\puppeteer-extra-plugin-stealth` | 反检测 |
| Chrome 浏览器 | `D:\桌面\puppeteer-cache\chrome\...` | Puppeteer 下载的 Chromium |
| npm 缓存 | `D:\桌面\npm-cache\` | npm 全局缓存 |
| MCP Server | `@kirkdeam/puppeteer-mcp-server` (npx 自动) | 轻量 MCP 工具 |

### 安装依赖（如果缺少）
```bash
cd "d:\桌面\lv老师的知识库"
npm install puppeteer puppeteer-extra puppeteer-extra-plugin-stealth minimist

# 设置 Chrome 缓存到 D 盘
setx PUPPETEER_CACHE_DIR "D:\桌面\puppeteer-cache"
npx puppeteer browsers install chrome
```

## 登录配置快速指南

### 如何找到正确的 CSS 选择器

1. 打开目标网站登录页
2. F12 打开开发者工具
3. 点击左上角"选择元素"图标（或 Ctrl+Shift+C）
4. 点击用户名输入框 → 右键 → Copy → Copy selector
5. 同样操作获取密码框、提交按钮、登录后标志元素

### 选择器优先级
1. **ID** — `#username`（最稳定）
2. **name 属性** — `input[name='username']`
3. **唯一 class** — `.login-input.username`
4. **data 属性** — `[data-testid='login-username']`
5. **层级路径** — `.login-form > div:nth-child(1) > input`（最不稳定，尽量不用）

## Known Gotchas

### Puppeteer API 变更
- `page.waitForTimeout()` 在 v22+ 已移除 → 用 `new Promise(r => setTimeout(r, ms))` 或 `randomDelay()`
- `headless: true` 在 v23+ 改为 `headless: 'new'`（本脚本已处理）
- `page.setDownloadBehavior()` 已废弃 → 使用 CDP `Browser.setDownloadBehavior`

### 反检测相关
- `puppeteer-extra` + `stealth` 不一定 100% 隐身 — Cloudflare Turnstile、极验滑块仍可能触发
- 遇到验证码：先截图留底，暂停等待人工处理（auto-login.js 已内置 120 秒等待）
- 不要大量并发请求同一域名 — 保持间隔 2-5 秒
- SPA 页面（React/Vue）搜索后不会刷新页面 — 用 `waitForSelector` 而非 `waitForNavigation`

### 平台特定坑
- **京东**：搜索后是 SPA，需要用 `waitForSelector('.gl-item')` 等待结果
- **淘宝**：需要登录才能看到完整价格，反爬严格
- **拼多多**：反爬极强，建议用手机版 m.pinduoduo.com
- **知乎**：未登录只能看少量内容，需要先登录
- **微博**：API 反爬严格，频率过高直接封 IP

### 会话管理
- Cookies 通常 24 小时过期，过期后需重新登录
- `userDataDir` 持久化的会话更稳定（包含 localStorage）
- 不要在不同网站间共享浏览器 context

### Windows 特定
- 路径用正斜杠 `/` 或双反斜杠 `\\`
- Chrome 必须装到 D 盘（`PUPPETEER_CACHE_DIR=D:\桌面\puppeteer-cache`）
- 长时间运行注意内存 — 每个 Chrome 实例约 300-500MB

## 完整示例：从零到采集报告

以下演示了从登录京东到生成竞品分析报告的完整链路：

```bash
# Step 1: 生成京东登录配置
node .claude/skills/browser-automation/scripts/auto-login.js --gen-template 京东

# Step 2: 编辑 jd-login.json，填入用户名密码和选择器

# Step 3: 执行登录（浏览器会打开，手动完成验证码）
node .claude/skills/browser-automation/scripts/auto-login.js --config jd-login.json

# Step 4: 采集数据（登录已恢复，直接采集）
node .claude/skills/browser-automation/scripts/extract-data.js \
  --url "https://search.jd.com/Search?keyword=笔记本电脑&page=1" \
  --mode ecom --platform jd --max-items 50 \
  --output jd_laptops.json

# Step 5: 让 Claude 分析数据
# 将 jd_laptops.json 的内容贴给 Claude：
# "请分析这些京东笔记本电脑数据，生成竞品分析报告"
```

也可以直接运行完整 Demo：
```bash
node .claude/skills/browser-automation/examples/demo-ecommerce.js
node .claude/skills/browser-automation/examples/demo-ecommerce.js --keyword "机械键盘"
```

## 通过 MCP 工具调用（推荐给 Agent）

当本 Skill 被加载后，Agent 可以直接通过 MCP puppeteer 工具进行轻量操作：

```javascript
// Agent 内部调用示例（非用户直接输入）
// 1. 导航
puppeteer_navigate({ url: "https://example.com" })
// 2. 截图验证
puppeteer_screenshot({ name: "page_loaded" })
// 3. 提取数据
puppeteer_evaluate({ script: "document.querySelector('.title').textContent" })
```

对于复杂任务（登录、分页、滚动加载），Agent 应调用对应的 Node.js 脚本，因为 MCP 工具不具备这些高级能力。

## 变现应用

基于本 Skill 你可以直接交付以下服务（详见 `AI自动化工作流变现全景报告-2026.md`）：

| 服务 | 技术实现 | 定价参考 |
|------|---------|---------|
| 电商竞品数据采集 | `extract-data.js --mode ecom` | ¥300-800/份报告 |
| 月度数据监控 | 脚本 + cron 定时运行 | ¥2000-5000/月 |
| 自动登录 + 数据采集 | `auto-login.js` + `scrape-page.js` | ¥5000-20000 定制 |
| 网页内容转 Markdown | `scrape-page.js --markdown` | ¥50-200/次 |

---

*Skill 版本: 1.0 | 创建日期: 2026-06-16 | 适用于 Windows + Node.js 环境*
