import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const tauriDir = path.join(rootDir, 'apps', 'desktop', 'src-tauri');
const resourcesDir = path.join(tauriDir, 'resources');
const serverEntry = path.join(rootDir, 'apps', 'server', 'dist', 'index.js');
const webDistDir = path.join(rootDir, 'apps', 'web', 'dist');
const serverOutFile = path.join(resourcesDir, 'server', 'server.mjs');
const webOutDir = path.join(resourcesDir, 'web');

if (!fs.existsSync(serverEntry)) {
  throw new Error(`Server build output missing: ${serverEntry}. Run "pnpm build" first.`);
}
if (!fs.existsSync(path.join(webDistDir, 'index.html'))) {
  throw new Error(`Web build output missing: ${webDistDir}. Run "pnpm build" first.`);
}

fs.mkdirSync(path.dirname(serverOutFile), { recursive: true });

await build({
  entryPoints: [serverEntry],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['node:*'],
  sourcemap: false,
  minify: false,
  banner: {
    js: [
      "import { createRequire as __createRequire } from 'node:module';",
      'import { fileURLToPath as __fileURLToPath } from \'node:url\';',
      'import __path from \'node:path\';',
      'const require = __createRequire(import.meta.url);',
      'const __filename = __fileURLToPath(import.meta.url);',
      'const __dirname = __path.dirname(__filename);'
    ].join('\n')
  },
  outfile: serverOutFile
});

fs.rmSync(webOutDir, { recursive: true, force: true });
fs.cpSync(webDistDir, webOutDir, { recursive: true });

const communitySrcDir = path.join(rootDir, 'content', 'community-modules');
const communityOutDir = path.join(resourcesDir, 'community-modules');
fs.rmSync(communityOutDir, { recursive: true, force: true });
if (fs.existsSync(communitySrcDir)) {
  fs.cpSync(communitySrcDir, communityOutDir, { recursive: true });
  const count = fs.readdirSync(communityOutDir).filter((f) => f.endsWith('.trpg.json')).length;
  console.log(`[sidecar] Copied ${count} community modules -> ${path.relative(rootDir, communityOutDir)}`);
}

console.log(`[sidecar] Bundled server -> ${path.relative(rootDir, serverOutFile)}`);
console.log(`[sidecar] Copied static web -> ${path.relative(rootDir, webOutDir)}`);

if (process.argv.includes('--with-node')) {
  const targetArg = process.argv.find((a) => a.startsWith('--target='));
  let triple = targetArg ? targetArg.slice('--target='.length) : '';
  if (!triple) {
    if (process.platform === 'win32') {
      triple = process.arch === 'arm64' ? 'aarch64-pc-windows-msvc' : 'x86_64-pc-windows-msvc';
    } else if (process.platform === 'darwin') {
      triple = process.arch === 'arm64' ? 'aarch64-apple-darwin' : 'x86_64-apple-darwin';
    } else {
      triple = process.arch === 'arm64' ? 'aarch64-unknown-linux-gnu' : 'x86_64-unknown-linux-gnu';
    }
  }
  const ext = triple.includes('windows') ? '.exe' : '';
  const binDir = path.join(tauriDir, 'binaries');
  fs.mkdirSync(binDir, { recursive: true });
  const destBin = path.join(binDir, `tavern-node-${triple}${ext}`);
  fs.copyFileSync(process.execPath, destBin);
  if (process.platform !== 'win32') {
    fs.chmodSync(destBin, 0o755);
  }
  console.log(`[sidecar] Staged Node runtime -> ${path.relative(rootDir, destBin)}`);
}
