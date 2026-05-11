# 🚀 Diner Rush V12 GitHub + Vercel 部署完整指南

## 📋 准备工作

### 1. 确保项目可以正常构建
```bash
# 在项目目录下运行
npm run build
```
如果构建成功，说明项目配置正确。

### 2. 检查当前Git状态
```bash
git status
```
确保所有重要文件都已提交。

---

## 🌟 第一步：创建GitHub仓库

### 方法一：通过GitHub网站创建（推荐）
1. **打开GitHub网站**：https://github.com
2. **点击右上角 + 号** → **New repository**（新建仓库）
3. **填写仓库信息**：
   - **Repository name**（仓库名称）：`diner-rush-v12`（或你喜欢的名字）
   - **Description**（描述）：`3D餐厅经营游戏 - Diner Rush V12`
   - **选择 Public**（公开）或 **Private**（私有）
   - **不要勾选** "Add a README file"（我们已经有README了）
   - **不要勾选** "Add .gitignore"（我们已经有.gitignore了）
4. **点击 Create repository**（创建仓库）

### 方法二：通过GitHub CLI创建
```bash
# 安装GitHub CLI后使用
gh repo create diner-rush-v12 --description "3D餐厅经营游戏" --public
```

---

## 🌟 第二步：将代码推送到GitHub

### 1. 添加GitHub远程仓库地址
```bash
# 将下面的 YOUR_USERNAME 替换为你的GitHub用户名
git remote add origin https://github.com/YOUR_USERNAME/diner-rush-v12.git
```

### 2. 推送代码到GitHub
```bash
# 推送所有代码到GitHub
git push -u origin main
```

**中文说明**：
- `git remote add origin`：添加远程仓库地址
- `git push -u origin main`：将本地代码推送到GitHub的main分支

---

## 🌟 第三步：在Vercel上部署

### 1. 打开Vercel网站
- 访问：https://vercel.com
- **使用GitHub账号登录**（推荐）

### 2. 导入GitHub仓库
1. **点击 "New Project"**（新建项目）
2. **选择 "Import Git Repository"**（导入Git仓库）
3. **找到你的 `diner-rush-v12` 仓库**
4. **点击 "Import"**（导入）

### 3. 配置项目设置
Vercel会自动检测到这是Vite项目，配置如下：

**重要配置（防黑屏关键）**：
- **Framework Preset**（框架预设）：`Vite`
- **Root Directory**（根目录）：`/`（保持默认）
- **Build Command**（构建命令）：`npm run build`
- **Output Directory**（输出目录）：`dist`
- **Install Command**（安装命令）：`npm install`

### 4. 环境变量配置（可选）
如果你的游戏需要API密钥：
- 在Vercel项目设置中找到 **Environment Variables**（环境变量）
- 添加 `GEMINI_API_KEY` 等环境变量

### 5. 开始部署
- **点击 "Deploy"**（部署）
- 等待部署完成（通常需要2-5分钟）

---

## 🌟 第四步：防黑屏配置（重要！）

### 1. 检查Vercel配置文件
在项目根目录创建 `vercel.json` 文件：

```json
{
  "version": 2,
  "builds": [
    {
      "src": "package.json",
      "use": "@vercel/static-build"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "/index.html"
    }
  ]
}
```

### 2. 更新vite配置（已配置）
你的 `vite.config.ts` 已经正确配置了 `base: './'`，这是防黑屏的关键。

### 3. 检查index.html（已配置）
确保 `index.html` 中的资源路径正确：
```html
<script type="module" src="/src/main.tsx"></script>
```

---

## 🌟 第五步：验证部署成功

### 1. 检查部署状态
- 在Vercel控制台查看部署日志
- 确保没有错误信息

### 2. 访问部署链接
- Vercel会提供一个类似 `https://diner-rush-v12.vercel.app` 的链接
- 打开链接测试游戏是否正常运行

### 3. 常见问题排查

**如果出现黑屏，检查以下问题**：

#### 问题1：资源路径错误
**症状**：控制台显示404错误
**解决**：确保vite配置中 `base: './'` 设置正确

#### 问题2：Three.js加载问题
**症状**：控制台显示WebGL错误
**解决**：检查Three.js版本兼容性，确保所有3D资源正确加载

#### 问题3：环境变量缺失
**症状**：API调用失败
**解决**：在Vercel中正确配置环境变量

---

## 🌟 第六步：自定义域名（可选）

如果你有自己的域名：
1. 在Vercel项目设置中找到 **Domains**（域名）
2. 添加你的自定义域名
3. 按照提示配置DNS记录

---

## 📱 部署成功后的链接

部署成功后，你会得到以下链接：

### 主要链接
- **Vercel部署链接**：`https://diner-rush-v12.vercel.app`
- **GitHub仓库链接**：`https://github.com/YOUR_USERNAME/diner-rush-v12`

### 分享链接格式
你可以这样分享你的游戏：
```
🎮 Diner Rush V12 - 3D餐厅经营游戏
🔗 在线游玩：https://diner-rush-v12.vercel.app
📁 源代码：https://github.com/YOUR_USERNAME/diner-rush-v12
```

---

## 🔄 后续更新流程

### 更新代码后重新部署
1. **本地修改代码**
2. **提交到GitHub**：
   ```bash
   git add .
   git commit -m "更新描述"
   git push origin main
   ```
3. **Vercel自动部署**：Vercel会自动检测GitHub更新并重新部署

### 手动触发部署
如果自动部署失败，可以在Vercel控制台手动点击 **Redeploy**（重新部署）。

---

## 🛠️ 技术支持

### 遇到问题？
1. **查看Vercel部署日志**：在Vercel控制台查看详细错误信息
2. **检查浏览器控制台**：按F12打开开发者工具，查看错误信息
3. **GitHub Issues**：在GitHub仓库创建Issue描述问题

### 常用命令备忘
```bash
# 本地开发
npm run dev

# 构建测试
npm run build

# 预览构建结果
npm run preview

# Git操作
git status
git add .
git commit -m "描述"
git push origin main
```

---

## 🎉 恭喜！

完成以上步骤后，你的Diner Rush V12游戏就成功部署到互联网上了！任何人都可以通过你分享的链接来玩你的游戏。

**记住关键点**：
- ✅ GitHub仓库用于存储代码
- ✅ Vercel用于自动部署和托管
- ✅ `base: './'` 配置防止黑屏
- ✅ 环境变量在Vercel中配置

祝你部署顺利！🎮🚀