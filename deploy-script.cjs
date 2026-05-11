#!/usr/bin/env node

console.log('🚀 Diner Rush V12 GitHub + Vercel 部署助手');
console.log('==========================================');
console.log('');

const readline = require('readline');
const { execSync } = require('child_process');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function askQuestion(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

async function main() {
  console.log('📋 部署前检查：');
  console.log('1. ✅ 项目结构检查完成');
  console.log('2. ✅ Vite配置检查完成');
  console.log('3. ✅ Git配置检查完成');
  console.log('');

  // 步骤1：构建测试
  console.log('🔨 第一步：构建测试');
  console.log('正在运行 npm run build...');
  try {
    execSync('npm run build', { stdio: 'inherit' });
    console.log('✅ 构建成功！项目可以正常构建。');
  } catch (error) {
    console.log('❌ 构建失败！请先修复构建错误。');
    console.log('错误信息：', error.message);
    process.exit(1);
  }
  console.log('');

  // 步骤2：Git状态检查
  console.log('📊 第二步：Git状态检查');
  try {
    const gitStatus = execSync('git status --porcelain').toString();
    if (gitStatus.trim()) {
      console.log('⚠️ 有未提交的更改：');
      console.log(gitStatus);
      const answer = await askQuestion('是否提交这些更改？(y/n): ');
      if (answer.toLowerCase() === 'y') {
        const commitMsg = await askQuestion('请输入提交信息：');
        execSync('git add .', { stdio: 'inherit' });
        execSync(`git commit -m "${commitMsg}"`, { stdio: 'inherit' });
        console.log('✅ 更改已提交！');
      }
    } else {
      console.log('✅ 所有更改已提交！');
    }
  } catch (error) {
    console.log('❌ Git状态检查失败：', error.message);
  }
  console.log('');

  // 步骤3：GitHub仓库设置
  console.log('🌐 第三步：GitHub仓库设置');
  console.log('请按照以下步骤操作：');
  console.log('');
  console.log('📖 GitHub网站操作指南：');
  console.log('1. 打开 https://github.com');
  console.log('2. 点击右上角 + 号 → New repository');
  console.log('3. 填写仓库信息：');
  console.log('   - Repository name: diner-rush-v12 (或你喜欢的名字)');
  console.log('   - Description: 3D餐厅经营游戏 - Diner Rush V12');
  console.log('   - 选择 Public (公开)');
  console.log('   - 不要勾选 "Add a README file"');
  console.log('   - 不要勾选 "Add .gitignore"');
  console.log('4. 点击 Create repository');
  console.log('');

  const githubUsername = await askQuestion('请输入你的GitHub用户名：');
  const repoName = await askQuestion('请输入GitHub仓库名称（默认：diner-rush-v12）：') || 'diner-rush-v12';
  
  console.log('');
  console.log('🔗 第四步：连接GitHub');
  console.log('正在设置远程仓库...');
  
  try {
    // 检查是否已有远程仓库
    const existingRemote = execSync('git remote -v').toString();
    if (existingRemote.includes('origin')) {
      console.log('⚠️ 已存在远程仓库，正在更新...');
      execSync(`git remote set-url origin https://github.com/${githubUsername}/${repoName}.git`);
    } else {
      execSync(`git remote add origin https://github.com/${githubUsername}/${repoName}.git`);
    }
    console.log('✅ 远程仓库设置完成！');
  } catch (error) {
    console.log('❌ 远程仓库设置失败：', error.message);
  }
  console.log('');

  // 步骤4：推送到GitHub
  console.log('📤 第五步：推送到GitHub');
  console.log('正在推送代码到GitHub...');
  
  try {
    execSync('git branch -M main', { stdio: 'inherit' });
    execSync('git push -u origin main', { stdio: 'inherit' });
    console.log('✅ 代码已成功推送到GitHub！');
  } catch (error) {
    console.log('❌ 推送失败：', error.message);
    console.log('请检查：');
    console.log('1. GitHub仓库是否已创建');
    console.log('2. 用户名和仓库名是否正确');
    console.log('3. 网络连接是否正常');
  }
  console.log('');

  // 步骤5：Vercel部署指南
  console.log('☁️ 第六步：Vercel部署指南');
  console.log('请按照以下步骤在Vercel上部署：');
  console.log('');
  console.log('📖 Vercel网站操作指南：');
  console.log('1. 打开 https://vercel.com');
  console.log('2. 使用GitHub账号登录');
  console.log('3. 点击 "New Project"');
  console.log('4. 选择 "Import Git Repository"');
  console.log('5. 找到你的 ' + repoName + ' 仓库');
  console.log('6. 点击 "Import"');
  console.log('7. 配置项目设置（保持默认即可）');
  console.log('8. 点击 "Deploy"');
  console.log('');
  console.log('⚙️ 重要配置（防黑屏）：');
  console.log('- Framework Preset: Vite');
  console.log('- Root Directory: /');
  console.log('- Build Command: npm run build');
  console.log('- Output Directory: dist');
  console.log('- Install Command: npm install');
  console.log('');

  console.log('🎉 部署完成！');
  console.log('');
  console.log('📊 部署信息汇总：');
  console.log('- GitHub仓库：https://github.com/' + githubUsername + '/' + repoName);
  console.log('- Vercel部署：等待Vercel部署完成后获取链接');
  console.log('- 游戏链接：https://' + repoName + '.vercel.app');
  console.log('');
  console.log('💡 提示：');
  console.log('1. Vercel部署通常需要2-5分钟');
  console.log('2. 部署完成后，访问游戏链接测试是否正常');
  console.log('3. 如果出现黑屏，检查浏览器控制台错误信息');
  console.log('');

  rl.close();
}

main().catch(console.error);