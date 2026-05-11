# 🌐 获取ngrok公网链接的完整指南

## 📋 方法一：直接启动ngrok（推荐）

### 步骤：
1. **打开命令提示符**（以管理员身份运行）
2. **运行命令**：
   ```bash
   ngrok http 8081
   ```
3. **等待启动**：ngrok会显示类似以下信息：
   ```
   Forwarding                    https://abc123-xyz-456.ngrok-free.app -> http://localhost:8081
   ```
4. **复制公网链接**：复制 `https://` 开头的URL

## 📋 方法二：使用配置文件

### 创建配置文件（可选）：
1. 在用户目录创建 `%USERPROFILE%\.ngrok2\ngrok.yml`
2. 添加内容：
   ```yaml
   authtoken: your_auth_token_here
   tunnels:
     diner-rush:
       proto: http
       addr: 8081
       bind_tls: true
   ```
3. 运行：`ngrok start diner-rush`

## 📋 方法三：通过API获取

### 如果ngrok已运行：
1. **检查ngrok状态**：
   ```powershell
   Invoke-RestMethod -Uri "http://localhost:4040/api/tunnels" -UseBasicParsing
   ```

2. **解析返回的JSON**，查找 `public_url` 字段

## 📋 方法四：查看ngrok仪表板

1. 访问：https://dashboard.ngrok.com/
2. 登录你的ngrok账户
3. 查看正在运行的隧道和对应的公网URL

## 🔧 故障排除

### 如果ngrok无法启动：
1. **检查安装**：
   ```bash
   ngrok version
   ```

2. **重新安装**：
   ```bash
   npm install -g ngrok
   ```

3. **认证**（如果需要）：
   ```bash
   ngrok authtoken YOUR_AUTH_TOKEN
   ```

### 如果端口8081被占用：
- 使用其他端口：`ngrok http 8082`
- 检查端口占用：`netstat -ano | findstr :8081`

## 🌐 公网链接使用说明

### 你的游戏公网链接格式：
```
https://随机字符串.ngrok-free.app
```

### 分享链接：
- **直接分享**：将上述链接发送给任何人
- **访问测试**：在浏览器中打开链接，应该能看到你的游戏

### 注意事项：
- ngrok免费版链接会在2小时后过期
- 每次重启ngrok会生成新的随机链接
- 付费版可以设置自定义子域名

## 🚀 快速启动脚本

我已经为你创建了启动脚本：
- **`get-ngrok-link.cjs`** - 自动启动ngrok并获取链接

运行方式：
```bash
node get-ngrok-link.cjs
```

## 📞 技术支持

如果以上方法都不行，可以：
1. 访问ngrok官方文档：https://ngrok.com/docs
2. 检查防火墙设置
3. 尝试使用其他端口

---

**总结**：最简单的方法是直接运行 `ngrok http 8081`，然后复制显示的Forwarding URL作为你的公网链接！