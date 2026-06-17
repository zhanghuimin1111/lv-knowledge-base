// video_detail.js — Get Bilibili video info via API, with optional audio transcription
// Usage: node video_detail.js <BV号> [--transcribe]

const bvid = process.argv[2];
const doTranscribe = process.argv.includes('--transcribe');

if (!bvid) { console.error('Usage: node video_detail.js <BV号> [--transcribe]'); process.exit(1); }

async function main() {
  const headers = { 'Referer': 'https://www.bilibili.com/', 'User-Agent': 'Mozilla/5.0' };

  // 1. Video info
  const infoResp = await fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`, { headers });
  const info = await infoResp.json();
  if (info.code !== 0) { console.error('API error:', info.message); return; }
  const d = info.data;

  console.log(`\n📺 ${d.title}`);
  console.log(`UP主: ${d.owner?.name} | 粉丝: ${d.owner?.follower || 'N/A'}`);
  console.log(`播放: ${d.stat?.view} | 弹幕: ${d.stat?.danmaku} | 评论: ${d.stat?.reply} | 收藏: ${d.stat?.favorite} | 投币: ${d.stat?.coin}`);
  console.log(`时长: ${Math.floor(d.duration/60)}分${d.duration%60}秒 | cid: ${d.cid}`);
  console.log(`\n📝 描述:\n${d.desc}\n`);
  if (d.tag_name) console.log(`标签: ${d.tag_name}`);

  // 2. Check subtitles
  const playerResp = await fetch(`https://api.bilibili.com/x/player/v2?bvid=${bvid}&cid=${d.cid}`, { headers });
  const playerData = await playerResp.json();
  const subtitles = playerData.data?.subtitle?.subtitles;
  const hasSubtitles = subtitles && subtitles.length > 0;

  if (hasSubtitles) {
    console.log(`✅ 有字幕 (${subtitles.length}个语言)`);
    for (const sub of subtitles) {
      const subUrl = (sub.subtitle_url.startsWith('//') ? 'https:' : '') + sub.subtitle_url;
      const subResp = await fetch(subUrl, { headers });
      const subJson = await subResp.json();
      if (subJson.body) {
        console.log(`\n--- ${sub.lan_doc || sub.lan} 字幕 (${subJson.body.length}条) ---`);
        let text = '';
        subJson.body.forEach(item => {
          const mm = String(Math.floor(item.from/60)).padStart(2,'0');
          const ss = String(Math.floor(item.from%60)).padStart(2,'0');
          console.log(`[${mm}:${ss}] ${item.content}`);
          text += item.content + '\n';
        });
        console.log(`\n纯文本:\n${text}`);
      }
    }
  } else {
    console.log('⚠️ 该视频无字幕');
    if (doTranscribe) {
      console.log('\n下载音频并用Whisper转写...');
      const { execSync } = require('child_process');
      const VENV = 'D:/桌面/python-env/Scripts/python.exe';
      const url = `https://www.bilibili.com/video/${bvid}/`;
      // yt-dlp via venv python
      execSync(`"${VENV}" -m yt_dlp -x --audio-format mp3 -o "audio_${bvid}.%(ext)s" "${url}"`, { stdio: 'inherit' });
      // whisper via venv python
      execSync(`"${VENV}" -m whisper "audio_${bvid}.mp3" --model small --language zh --output_format txt`, { stdio: 'inherit' });
      console.log('转写完成!');
    }
  }
}
main();
