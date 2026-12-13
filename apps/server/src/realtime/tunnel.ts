import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface TunnelStatus {
  state: 'idle' | 'installing' | 'starting' | 'running' | 'error';
  publicUrl: string | null;
  binaryAvailable: boolean;
  binaryPath: string | null;
  error: string | null;
  installHint: string;
}

const TRY_CLOUDFLARE_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

function resolvePlatformBinaryName(): string {
  return process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
}

function resolveDownloadUrl(): string | null {
  const p = process.platform;
  const a = process.arch;
  if (p === 'win32' && a === 'x64') {
    return 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
  }
  if (p === 'win32' && a === 'ia32') {
    return 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-386.exe';
  }
  if (p === 'linux' && a === 'x64') {
    return 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64';
  }
  if (p === 'linux' && a === 'arm64') {
    return 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64';
  }
  return null;
}

export class QuickTunnelManager {
  private child: ChildProcess | null = null;
  private state: TunnelStatus['state'] = 'idle';
  private publicUrl: string | null = null;
  private error: string | null = null;
  private readonly managedBinaryPath: string;
  private cachedSystemBinary: string | null | undefined = undefined;

  constructor(private readonly dataDir: string) {
    this.managedBinaryPath = join(dataDir, 'bin', resolvePlatformBinaryName());
  }

  private detectBinaryPath(): string | null {
    if (existsSync(this.managedBinaryPath)) {
      return this.managedBinaryPath;
    }
    if (this.cachedSystemBinary !== undefined) {
      return this.cachedSystemBinary;
    }
    try {
      const cmd = process.platform === 'win32' ? 'where.exe' : 'which';
      const res = spawnSync(cmd, ['cloudflared'], { encoding: 'utf8', timeout: 2500 });
      if (res.status === 0 && res.stdout) {
        const firstLine = res.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean) ?? null;
        this.cachedSystemBinary = firstLine;
        return firstLine;
      }
    } catch {
      // ignore PATH lookup issues
    }
    this.cachedSystemBinary = null;
    return null;
  }

  getStatus(): TunnelStatus {
    const binaryPath = this.detectBinaryPath();
    return {
      state: this.state,
      publicUrl: this.publicUrl,
      binaryAvailable: Boolean(binaryPath),
      binaryPath,
      error: this.error,
      installHint:
        process.platform === 'win32'
          ? 'winget install --id Cloudflare.cloudflared'
          : 'brew install cloudflared'
    };
  }

  async installBinary(): Promise<TunnelStatus> {
    const existing = this.detectBinaryPath();
    if (existing) {
      this.error = null;
      return this.getStatus();
    }
    const url = resolveDownloadUrl();
    if (!url) {
      this.state = 'error';
      this.error = `当前平台 (${process.platform}/${process.arch}) 请使用包管理器手动安装 cloudflared。`;
      return this.getStatus();
    }

    this.state = 'installing';
    this.error = null;
    const binDir = join(this.dataDir, 'bin');
    const tmpPath = `${this.managedBinaryPath}.download`;
    try {
      mkdirSync(binDir, { recursive: true });
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(90_000)
      });
      if (!res.ok) {
        throw new Error(`下载失败 (HTTP ${res.status})`);
      }
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.length < 1_000_000) {
        throw new Error('下载的文件体积异常，请检查网络或改用 winget 手动安装');
      }
      writeFileSync(tmpPath, bytes);
      if (process.platform !== 'win32') {
        chmodSync(tmpPath, 0o755);
      }
      renameSync(tmpPath, this.managedBinaryPath);
      this.state = 'idle';
      this.error = null;
      return this.getStatus();
    } catch (err) {
      try {
        if (existsSync(tmpPath)) unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
      this.state = 'error';
      this.error = `自动下载 cloudflared 失败（${err instanceof Error ? err.message : '网络受限'}）。可在终端手动执行 ${this.getStatus().installHint}。`;
      return this.getStatus();
    }
  }

  async start(localPort: number): Promise<TunnelStatus> {
    if (this.state === 'running' && this.publicUrl && this.child && !this.child.killed) {
      return this.getStatus();
    }
    const binaryPath = this.detectBinaryPath();
    if (!binaryPath) {
      this.state = 'error';
      this.error = '尚未检测到 cloudflared 组件，请先点击「一键下载组件」或手动安装。';
      return this.getStatus();
    }

    this.stop();
    this.state = 'starting';
    this.publicUrl = null;
    this.error = null;

    return new Promise<TunnelStatus>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        resolve(this.getStatus());
      };

      const child = spawn(
        binaryPath,
        ['tunnel', '--url', `http://127.0.0.1:${localPort}`, '--no-autoupdate'],
        { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
      );
      this.child = child;

      let recentErr = '';
      const handleChunk = (buf: Buffer) => {
        const text = buf.toString('utf8');
        recentErr = (recentErr + text).slice(-600);
        const match = text.match(TRY_CLOUDFLARE_RE);
        if (match && !this.publicUrl) {
          this.publicUrl = match[0].replace(/\/+$/, '');
          this.state = 'running';
          this.error = null;
          finish();
        }
      };

      child.stdout?.on('data', handleChunk);
      child.stderr?.on('data', handleChunk);

      child.on('error', (err) => {
        this.state = 'error';
        this.publicUrl = null;
        this.error = `无法启动穿透进程：${err.message}`;
        this.child = null;
        finish();
      });

      child.on('exit', (code) => {
        if (this.child === child) {
          this.child = null;
          if (!settled) {
            this.state = 'error';
            this.publicUrl = null;
            this.error = `公网穿透进程提前退出 (code ${code ?? 'unknown'})${recentErr.includes('failed') ? '，请检查网络连接' : ''}`;
            finish();
          } else if (this.state === 'running') {
            this.state = 'idle';
            this.publicUrl = null;
          }
        }
      });

      const timeout = setTimeout(() => {
        if (!settled) {
          this.stop();
          this.state = 'error';
          this.error = '等待 Cloudflare 分配临时加密域名超时（20秒），请检查网络或重试。';
          finish();
        }
      }, 20_000);
    });
  }

  stop(): TunnelStatus {
    if (this.child) {
      try {
        this.child.kill();
      } catch {
        // ignore kill error
      }
      this.child = null;
    }
    this.state = 'idle';
    this.publicUrl = null;
    this.error = null;
    return this.getStatus();
  }
}
