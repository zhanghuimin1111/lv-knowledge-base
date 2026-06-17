// transcribe.js — Download Bilibili audio via browser + transcribe with Whisper
// Usage: node transcribe.js <BV号>
const puppeteer = require('puppeteer');
const fs = require('fs');
const { execSync } = require('child_process');
const bvid = process.argv[2];
if (!bvid) { console.error('Usage: node transcribe.js <BV号>'); process.exit(1); }

const VENV_PYTHON = 'D:/桌面/python-env/Scripts/python.exe';
const AUDIO_FILE = `audio_${bvid}.mp3`;

(async () => {
  console.log('启动浏览器...');
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--mute-audio'] });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36');
  await page.goto(`https://www.bilibili.com/video/${bvid}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise(r => setTimeout(r, 8000));

  // Trigger audio loading
  await page.evaluate(() => { const v = document.querySelector('video'); if (v) { v.muted = false; v.play(); } });
  await new Promise(r => setTimeout(r, 8000));

  // Extract cid
  const cid = await page.evaluate(() => {
    for (const s of document.querySelectorAll('script')) {
      const m = (s.textContent||'').match(/"cid":(\d+)/);
      if (m) return m[1];
    }
    return null;
  });
  if (!cid) { console.log('❌ 无法提取cid'); await browser.close(); process.exit(1); }

  // Try 3 methods to get audio URL
  let audioUrl = await page.evaluate(() => {
    try { return window.__playinfo__?.data?.dash?.audio?.[0]?.baseUrl; } catch {}
    return null;
  });

  if (!audioUrl) {
    const wbi = await page.evaluate(async (bvid, cid) => {
      const r = await fetch(`https://api.bilibili.com/x/player/wbi/v2?bvid=${bvid}&cid=${cid}`, { credentials: 'include', headers: { Referer: 'https://www.bilibili.com/' } });
      return (await r.json())?.data?.dash?.audio?.[0]?.baseUrl;
    }, bvid, cid);
    if (wbi) audioUrl = wbi;
  }

  if (!audioUrl) {
    console.log('API无音频 → 用cookies+yt-dlp...');
    const cookies = await page.cookies();
    let txt = '# Netscape HTTP Cookie File\n';
    for (const c of cookies) txt += `.${c.domain}\tTRUE\t${c.path}\t${c.secure?'TRUE':'FALSE'}\t${c.expires||0}\t${c.name}\t${c.value}\n`;
    fs.writeFileSync('bili_cookies.txt', txt);
    console.log(`${cookies.length} cookies → bili_cookies.txt`);
    await browser.close();
    execSync(`"${VENV_PYTHON}" -m yt_dlp -x --audio-format mp3 --cookies bili_cookies.txt -o "${AUDIO_FILE}" "https://www.bilibili.com/video/${bvid}/"`, { stdio: 'inherit', timeout: 120000 });
  }

  // Download audio in browser context
  if (audioUrl) {
    const cleanUrl = audioUrl.startsWith('//') ? 'https:' + audioUrl : audioUrl;
    console.log('下载音频...');
    const data = await page.evaluate(async (url) => {
      const r = await fetch(url, { credentials: 'include', headers: { Referer: 'https://www.bilibili.com/', Range: 'bytes=0-' } });
      if (!r.ok) return null;
      const blob = await r.blob();
      return new Promise(res => { const rd = new FileReader(); rd.onload = () => res(rd.result.split(',')[1]); rd.readAsDataURL(blob); });
    }, cleanUrl);
    if (data) { fs.writeFileSync(AUDIO_FILE, Buffer.from(data, 'base64')); }
    await browser.close();
  }

  const size = fs.existsSync(AUDIO_FILE) ? (fs.statSync(AUDIO_FILE).size/1024/1024).toFixed(1) : 0;
  console.log(`音频: ${AUDIO_FILE} (${size}MB)`);

  // Whisper
  if (fs.existsSync(AUDIO_FILE) && fs.statSync(AUDIO_FILE).size > 50000) {
    console.log('Whisper转写中...');
    execSync(`"${VENV_PYTHON}" -m whisper "${AUDIO_FILE}" --model small --language zh --output_format txt --output_dir .`, { stdio: 'inherit', timeout: 600000 });
    const txtFile = AUDIO_FILE.replace('.mp3', '.txt');
    if (fs.existsSync(txtFile)) {
      console.log('\n========== 转写结果 ==========');
      console.log(fs.readFileSync(txtFile, 'utf-8'));
    }
  } else {
    console.log('❌ 音频获取失败');
  }
})();
