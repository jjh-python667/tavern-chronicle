import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const serverEntry = join(rootDir, 'apps', 'server', 'dist', 'index.js');
const staticDir = join(rootDir, 'apps', 'web', 'dist');
const port = process.env.PORT || '3456';

const child = spawn('node', [serverEntry], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    HOST: '0.0.0.0',
    PORT: port,
    STATIC_DIR: staticDir
  }
});

console.log('\n=== 酒馆编年史 · 局域网 / 虚拟内网开黑房主模式 ===');
console.log(`本机管理入口: http://127.0.0.1:${port}`);
const ifs = networkInterfaces();
for (const entries of Object.values(ifs)) {
  for (const info of entries ?? []) {
    if (info.family === 'IPv4' && !info.internal) {
      const parts = info.address.split('.').map(Number);
      const isTailscale = parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127;
      console.log(`${isTailscale ? '虚拟局域网 (Tailscale/CGNAT)' : '宿舍/路由器局域网'} 同学链接: http://${info.address}:${port}`);
    }
  }
}
console.log('提示：同学直接用手机或电脑浏览器打开上述链接，输入房间邀请码即可加入！\n');

process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 0));
