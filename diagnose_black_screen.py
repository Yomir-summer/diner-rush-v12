from playwright.sync_api import sync_playwright
import time

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    
    # 监听控制台错误
    console_errors = []
    def console_listener(msg):
        if msg.type == 'error':
            console_errors.append(msg.text)
            print(f"Console Error: {msg.text}")
    
    page.on("console", console_listener)
    
    # 监听页面错误
    page_errors = []
    def page_error_listener(error):
        page_errors.append(error)
        print(f"Page Error: {error}")
    
    page.on("pageerror", page_error_listener)
    
    print("正在访问 http://localhost:3000/...")
    page.goto('http://localhost:3000/')
    
    # 等待页面加载完成
    print("等待网络空闲...")
    page.wait_for_load_state('networkidle')
    
    # 等待额外时间确保JS执行完成
    time.sleep(3)
    
    # 检查页面内容
    print("检查页面内容...")
    html_content = page.content()
    
    # 检查是否有root元素
    root_element = page.locator('#root')
    if root_element.count() > 0:
        print("✅ Root元素存在")
        root_html = root_element.inner_html()
        print(f"Root元素内容: {root_html[:200]}...")
    else:
        print("❌ Root元素不存在")
    
    # 检查body背景色
    body_bg = page.evaluate('''() => {
        const body = document.body;
        const computedStyle = window.getComputedStyle(body);
        return {
            backgroundColor: computedStyle.backgroundColor,
            width: computedStyle.width,
            height: computedStyle.height
        };
    }''')
    print(f"Body样式: {body_bg}")
    
    # 截图诊断
    print("生成诊断截图...")
    page.screenshot(path='diagnostic_screenshot.png', full_page=True)
    
    # 输出错误汇总
    print(f"\n=== 诊断结果 ===")
    print(f"控制台错误数量: {len(console_errors)}")
    for error in console_errors:
        print(f"  - {error}")
    
    print(f"页面错误数量: {len(page_errors)}")
    for error in page_errors:
        print(f"  - {error}")
    
    if len(console_errors) == 0 and len(page_errors) == 0:
        print("✅ 未发现JavaScript错误")
    else:
        print("❌ 发现JavaScript错误，可能是黑屏原因")
    
    browser.close()
    print("诊断完成，截图已保存为 diagnostic_screenshot.png")
