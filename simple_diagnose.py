import requests
import time

try:
    print("1. 检查服务器是否响应...")
    response = requests.get('http://localhost:3000/', timeout=10)
    print(f"   状态码: {response.status_code}")
    print(f"   内容类型: {response.headers.get('Content-Type', '未知')}")
    print(f"   内容长度: {len(response.content)} bytes")
    
    # 检查HTML内容
    if '<html' in response.text:
        print("   ✅ HTML内容存在")
        
        # 检查关键元素
        if 'id="root"' in response.text:
            print("   ✅ Root元素存在")
        else:
            print("   ❌ Root元素不存在")
            
        if 'index.tsx' in response.text:
            print("   ✅ TypeScript脚本引用存在")
        else:
            print("   ❌ TypeScript脚本引用不存在")
    else:
        print("   ❌ 不是有效的HTML内容")
        
except Exception as e:
    print(f"   ❌ 服务器连接失败: {e}")

print("\n2. 检查JavaScript模块加载...")
try:
    js_response = requests.get('http://localhost:3000/index.tsx', timeout=10)
    print(f"   TypeScript文件状态码: {js_response.status_code}")
    print(f"   内容类型: {js_response.headers.get('Content-Type', '未知')}")
    
    if js_response.status_code == 200:
        if 'import' in js_response.text or 'export' in js_response.text:
            print("   ✅ TypeScript模块内容正常")
        else:
            print("   ❌ TypeScript文件可能返回了HTML内容")
            print(f"   内容预览: {js_response.text[:200]}")
    else:
        print("   ❌ TypeScript文件加载失败")
        
except Exception as e:
    print(f"   ❌ TypeScript文件检查失败: {e}")

print("\n3. 诊断建议:")
print("   - 如果HTML和JS都正常，问题可能在JavaScript执行阶段")
print("   - 请打开浏览器开发者工具(F12)，查看Console标签页的错误信息")
print("   - 检查Network标签页的资源加载状态")
print("   - 查看Application标签页的JavaScript错误日志")
