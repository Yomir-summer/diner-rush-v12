// 诊断 DinerRushV12 启动界面背景视频状态
import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();

  const logs = [];
  const errors = [];
  page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', e => errors.push(String(e)));

  console.log('=== 打开 http://localhost:3000/ ===');
  try {
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 20000 });
  } catch (e) {
    console.log('❌ 打开失败:', e.message);
    await browser.close();
    return;
  }
  await page.waitForTimeout(2500);

  await page.screenshot({ path: 'screenshot_diag.png' });
  console.log('\n[截图] screenshot_diag.png 已保存');

  const videoCount = await page.locator('video').count();
  const imgBgCount = await page.locator('img[src*="bg_"]').count();
  console.log(`\n[DOM] video 元素数: ${videoCount}, 旧 bg_ 图片数: ${imgBgCount}`);

  if (videoCount > 0) {
    const state = await page.evaluate(() => {
      const v = document.querySelector('video');
      if (!v) return null;
      const cs = getComputedStyle(v);
      return {
        src: v.src,
        currentSrc: v.currentSrc,
        loop: v.loop,
        muted: v.muted,
        autoplay: v.autoplay,
        paused: v.paused,
        ended: v.ended,
        readyState: v.readyState,
        networkState: v.networkState,
        currentTime: v.currentTime,
        duration: v.duration,
        videoWidth: v.videoWidth,
        videoHeight: v.videoHeight,
        offsetWidth: v.offsetWidth,
        offsetHeight: v.offsetHeight,
        error: v.error ? { code: v.error.code, message: v.error.message } : null,
        display: cs.display,
        visibility: cs.visibility,
        opacity: cs.opacity,
        zIndex: cs.zIndex
      };
    });
    console.log('\n[Video 状态]');
    console.log(JSON.stringify(state, null, 2));

    const t1 = state.currentTime;
    await page.waitForTimeout(2000);
    const t2 = await page.evaluate(() => document.querySelector('video').currentTime);
    const playing = t2 > t1;
    console.log(`\n[播放检测] 2秒前: ${t1}s, 2秒后: ${t2}s => ${playing ? '✅ 正在播放' : '❌ 停滞/未播放'}`);

    // 试试主动 play
    const playRes = await page.evaluate(async () => {
      const v = document.querySelector('video');
      try { await v.play(); return { ok: true }; }
      catch (e) { return { ok: false, err: e.name + ': ' + e.message }; }
    });
    console.log(`\n[手动 play()] ${JSON.stringify(playRes)}`);

    await page.waitForTimeout(1500);
    const t3 = await page.evaluate(() => document.querySelector('video').currentTime);
    console.log(`[play 之后 currentTime] ${t3}s`);
  }

  console.log(`\n[Console 日志 ${logs.length} 条]`);
  logs.slice(-25).forEach(l => console.log('  ' + l));
  console.log(`\n[Page Error ${errors.length} 条]`);
  errors.forEach(e => console.log('  ' + e));

  await browser.close();
  console.log('\n=== 诊断完成 ===');
})();
