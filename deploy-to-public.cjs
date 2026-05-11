#!/usr/bin/env node

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 8081;
const DIST_DIR = path.join(__dirname, 'dist');

// 简单的HTTP服务器
function startServer() {
  const server = http.createServer((req, res) => {
    let filePath = req.url === '/' ? '/index.html' : req.url;
    filePath = path.join(DIST_DIR, filePath);
    
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('File not found');
        return;
      }
      
      const ext = path.extname(filePath);
      const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.gif': 'image/gif',
        '.wav': 'audio/wav',
        '.mp4': 'video/mp4',
        '.woff': 'application/font-woff',
        '.ttf': 'application/font-ttf',
        '.eot': 'application/vnd.ms-fontobject',
        '.otf': 'application/font-otf',
        '.svg': 'image/svg+xml'
      };
      
      const mimeType = mimeTypes[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mimeType });
      res.end(data);
    });
  });
  
  server.listen(PORT, () => {
    console.log(`🚀 本地服务器已启动:`);
    console.log(`   http://localhost:${PORT}`);
    console.log(`   http://127.0.0.1:${PORT}`);
    console.log(`\n📡 正在启动公网隧道...`);
    startNgrokTunnel();
  });
}

// 启动ngrok公网隧道
function startNgrokTunnel() {
  const ngrok = spawn('ngrok', ['http', PORT.toString()]);
  
  ngrok.stdout.on('data', (data) => {
    const output = data.toString();
    console.log('ngrok:', output);
    
    // 解析ngrok输出获取公网URL
    if (output.includes('url=')) {
      const match = output.match(/url=(https?:\/\/[^\s]+)/);
      if (match) {
        console.log(`\n🌐 公网访问地址: ${match[1]}`);
        console.log(`🔗 分享此链接即可让外网用户访问你的游戏！`);
      }
    }
  });
  
  ngrok.stderr.on('data', (data) => {
    console.error('ngrok error:', data.toString());
  });
  
  ngrok.on('close', (code) => {
    console.log(`ngrok进程退出，代码: ${code}`);
  });
}

// 检查dist目录是否存在
if (!fs.existsSync(DIST_DIR)) {
  console.error('❌ 错误: dist目录不存在，请先运行 npm run build');
  process.exit(1);
}

console.log('🎮 Diner Rush V12 游戏部署工具');
console.log('================================');
startServer();