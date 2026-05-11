#!/usr/bin/env node

console.log('🌐 获取ngrok公网链接工具');
console.log('========================');
console.log('');

const { exec } = require('child_process');

const PORT = 8081;

console.log('📡 当前本地服务器运行在:');
console.log(`   http://localhost:${PORT}`);
console.log(`   http://127.0.0.1:${PORT}`);
console.log('');

console.log('🚀 启动ngrok隧道...');
console.log('   注意: ngrok会在新窗口中启动，请查看新窗口中的公网链接');
console.log('');

// 在新窗口中启动ngrok
exec(`start cmd /k "ngrok http ${PORT} && pause"`, (error, stdout, stderr) => {
  if (error) {
    console.error('❌ 启动ngrok失败:', error.message);
    console.log('');
    console.log('💡 替代方案:');
    console.log('   1. 手动打开命令提示符');
    console.log('   2. 运行: ngrok http 8081');
    console.log('   3. 复制显示的Forwarding URL');
    return;
  }
  
  console.log('✅ ngrok已在新窗口中启动');
  console.log('🔗 请查看新窗口中的Forwarding URL作为公网链接');
});

console.log('📋 获取公网链接的步骤:');
console.log('   1. 等待新窗口出现ngrok界面');
console.log('   2. 查找 "Forwarding" 行，格式如: https://xxx-xxx-xxx-xxx.ngrok-free.app -> http://localhost:8081');
console.log('   3. 复制 https:// 开头的URL就是你的公网链接');
console.log('   4. 分享此链接即可让任何人访问你的游戏！');