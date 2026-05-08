"""诊断 DinerRushV12 游戏启动界面背景视频的运行状态"""
from playwright.sync_api import sync_playwright
import json

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = context.new_page()

    console_logs = []
    page_errors = []
    page.on('console', lambda msg: console_logs.append(f'[{msg.type}] {msg.text}'))
    page.on('pageerror', lambda err: page_errors.append(str(err)))

    print('=== 导航到 http://localhost:3000/ ===')
    page.goto('http://localhost:3000/', wait_until='networkidle', timeout=20000)
    page.wait_for_timeout(2000)  # 让视频有时间尝试加载并播放

    # 截图
    page.screenshot(path=r'e:\vs code\MyAwesomeProjects\DinerRushV12\screenshot_diag.png', full_page=False)
    print('\n[截图已保存] screenshot_diag.png')

    # 统计 video/img 元素
    all_videos = page.locator('video').count()
    all_imgs_bg = page.locator('img[src*="bg_"]').count()
    print(f'\n[DOM统计] video 数量: {all_videos}, 旧的 bg_ 图片数量: {all_imgs_bg}')

    if all_videos > 0:
        state = page.evaluate('''() => {
            const v = document.querySelector('video');
            if (!v) return null;
            return {
                src: v.src,
                currentSrc: v.currentSrc,
                loop: v.loop,
                muted: v.muted,
                autoplay: v.autoplay,
                paused: v.paused,
                ended: v.ended,
                readyState: v.readyState,       // 0=nothing 1=metadata 2=currentdata 3=futuredata 4=enoughdata
                networkState: v.networkState,   // 0=empty 1=idle 2=loading 3=nosource
                currentTime: v.currentTime,
                duration: v.duration,
                videoWidth: v.videoWidth,
                videoHeight: v.videoHeight,
                offsetWidth: v.offsetWidth,
                offsetHeight: v.offsetHeight,
                error: v.error ? {code: v.error.code, message: v.error.message} : null,
                zIndex: window.getComputedStyle(v).zIndex,
                visibility: window.getComputedStyle(v).visibility,
                display: window.getComputedStyle(v).display,
                opacity: window.getComputedStyle(v).opacity
            };
        }''')
        print('\n[Video 元素状态]')
        print(json.dumps(state, indent=2, ensure_ascii=False))

        # 等2秒再次观察是否在播
        t1 = state['currentTime']
        page.wait_for_timeout(2000)
        t2 = page.evaluate("document.querySelector('video').currentTime")
        print(f'\n[播放进度检测] 2秒前 currentTime={t1}, 2秒后 currentTime={t2} → {"✅ 正在播放" if t2 > t1 else "❌ 未播放/停滞"}')

        # 尝试主动 play
        play_result = page.evaluate('''async () => {
            const v = document.querySelector('video');
            try {
                await v.play();
                return {ok: true};
            } catch(e) {
                return {ok: false, err: e.name + ': ' + e.message};
            }
        }''')
        print(f'\n[手动 play() 结果] {play_result}')

    print(f'\n[Console 日志 {len(console_logs)} 条]')
    for l in console_logs[-20:]:
        print('  ' + l)
    
    print(f'\n[Page Errors {len(page_errors)} 条]')
    for e in page_errors:
        print('  ' + e)

    browser.close()
print('\n=== 诊断完成 ===')
