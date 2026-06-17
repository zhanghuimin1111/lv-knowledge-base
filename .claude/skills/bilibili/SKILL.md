# Bilibili Skill

Search Bilibili for users/videos, extract video metadata, and transcribe video content.

## When to Use
- User wants to search Bilibili (B站) for an UP主 or video
- User wants to see an UP主's video list, play counts, or space page
- User wants to extract and summarize video content (description, audio transcription)

## Workflow

### Phase 1: Search & List Videos
Run `node search_up主.js "<UP主名称>"` — opens a visible browser, searches, saves screenshots, and prints:
- UP主粉丝数、视频数、认证信息
- 最近视频的标题、播放量、时长、日期、链接

Screenshots saved: `bilibili_search_result.png`, `bilibili_space.png`

### Phase 2: Get Video Details
Run `node video_detail.js "<BV号>"` — fetches via Bilibili public API:
- Title, description, play/danmaku/comment/favorite counts
- Duration, tags
- Whether subtitles exist

### Phase 3: Transcribe Video (if no subtitles)
If the user wants full video content and no subtitles exist:
1. `yt-dlp -x --audio-format mp3 -o "audio.%(ext)s" "https://www.bilibili.com/video/<BV号>/"`
2. `whisper audio.mp3 --model small --language zh --output_format txt`
3. Read and summarize the transcribed text

## Dependencies & Paths (ALL on D: drive)
| 工具 | 位置 | 调用方式 |
|------|------|---------|
| Node.js | `D:\Program Files\nodejs\` | `node` |
| npm global (Claude Code, gh) | `D:\桌面\npm-global\` | `claude`, `gh` |
| npm project (puppeteer) | `d:\桌面\lv老师的知识库\node_modules\` | 项目脚本中 `require()` |
| npm cache | `D:\桌面\npm-cache\` | 自动 |
| Python venv (yt-dlp, whisper, torch) | `D:\桌面\python-env\` | `"D:/桌面/python-env/Scripts/python.exe" -m <module>` |
| pip cache | `D:\桌面\pip-cache\` | 自动 |

Run audio transcription with:
```
"D:/桌面/python-env/Scripts/python.exe" -m yt_dlp -x --audio-format mp3 -o "audio.%(ext)s" "<B站URL>"
"D:/桌面/python-env/Scripts/python.exe" -m whisper "audio.mp3" --model small --language zh --output_format txt
```

## Bilibili API Notes
- Public view API: `https://api.bilibili.com/x/web-interface/view?bvid=<BV>`
- Player/subtitle API: `https://api.bilibili.com/x/player/v2?bvid=<BV>&cid=<cid>`
- Search URL pattern: `https://search.bilibili.com/all?keyword=<encoded>`
- UP主 space URL: `https://space.bilibili.com/<uid>`
- Subtitles require login cookie; most small/medium UP主s don't upload subtitles
- Page selectors: `.nav-search-input` (search box), `.bili-video-card` (video cards)

## Known Gotchas
- `page.waitForTimeout()` removed in Puppeteer v22+ → use `new Promise(r => setTimeout(r, ms))`
- Bilibili search is SPA, no page navigation after search → use `waitUntil: 'domcontentloaded'` + 5s sleep
- Video page description element: `.basic-desc-info` or `script[contains __INITIAL_STATE__]`
- Chinese UA required to avoid bot detection
- The `@kirkdeam/puppeteer-mcp-server` can also be used via MCP (once connected)
