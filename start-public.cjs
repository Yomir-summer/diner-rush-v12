#!/usr/bin/env node

console.log('🎮 启动 Diner Rush V12 公网部署...');
console.log('================================');

// 检查是否已构建
const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, 'dist');
if (!fs.existsSync(distDir)) {
  console.log('⚠️  检测到未构建，正在执行构建...');
  const { spawn } = require('child_process');
  
  const build = spawn('npm', ['run', 'build'], { cwd: __dirname });
  
  build.stdout.on('data', (data) => {
    console.log(data.toString());
  });
  
  build.stderr.on('data', (data) => {
    console.error(data.toString());
  });
  
  build.on('close', (code) => {
    if (code === 0) {
      console.log('✅ 构建完成，启动部署...');
      require('./deploy-to-public.cjs');
    } else {
      console.error('❌ 构建失败，请检查错误信息');
    }
  });
} else {
  console.log('✅ 检测到已构建，直接启动部署...');
  require('./deploy-to-public.cjs');
}