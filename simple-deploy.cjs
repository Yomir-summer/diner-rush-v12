#!/usr/bin/env node

console.log('🎮 Diner Rush V12 游戏部署工具');
console.log('================================');
console.log('');

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 8081;
const DIST_DIR = path.join(__dirname, 'dist');

// 检查dist目录是否存在
if (!fs.existsSync(DIST_DIR)) {
  console.log('❌ 错误: dist目录不存在');
  console.log('   请先运行: npm run build');
  process.exit(1);
}

console.log('✅ 项目已构建完成，开始部署...');
console.log('');

console.log(' 本地访问地址:');
console.log(`   http://localhost:${PORT}`);
console.log(`   http://127.0.0.1:${PORT}`);
console.log('');
console.log('🌐 公网部署选项:');
console.log('   1. 使用 ngrok (推荐):');
console.log('      - 新开终端运行: ngrok http 8081');
console.log('      - 获取公网URL分享给他人');
console.log('');
console.log('   2. 使用 Vercel:');
console.log('      - 运行: vercel login');
console.log('      - 然后运行: vercel --prod');
console.log('');
console.log('   3. 使用 Netlify:');
console.log('      - 运行: npm install -g netlify-cli');
console.log('      - 然后运行: netlify deploy --prod --dir=dist');
console.log('');
console.log('� 启动本地服务器...');
console.log('   服务器将在新窗口中启动');
console.log('');

// 在新窗口中启动服务器
const serverProcess = spawn('powershell', [
  '-Command',
  `Start-Process powershell -ArgumentList \"-Command cd '${DIST_DIR}'; http-server -p ${PORT}\" -WindowStyle Normal`
]);

serverProcess.on('close', (code) => {
  console.log(`✅ 服务器已启动在端口 ${PORT}`);
  console.log('🔗 游戏现在可以在本地访问了！');
});

// 处理退出信号
process.on('SIGINT', () => {
  console.log('\n🛑 停止部署工具...');
  process.exit(0);
});