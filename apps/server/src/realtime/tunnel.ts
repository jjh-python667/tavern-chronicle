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

function formatCrashHint(recentErr: string): string {
  const lower = recentErr.toLowerCase();
  if (lower.includes('no such host') || lower.includes('lookup') || lower.includes('dns')) {
    return '，DNS 解析失败，请检查网络连接或代理配置';
  }
  if (lower.includes('timeout') || lower.includes('deadline exceeded') || lower.includes('context canceled')) {
    return '，连接 Cloudflare 节点超时，请稍后重试或切换网络';
  }
  if (lower.includes('failed') || lower.includes('err') || lower.includes('unable')) {
    return '，请检查本机防火墙、代理设置或网络连通性';
  }
  return '';
}

function terminateChildProcess(child: ChildProcess): void {
  try {
    child.stdout?.removeAllListeners();
    child.stderr?.removeAllListeners();
    child.removeAllListeners();
  } catch {
    // ignore listener cleanup errors
  }
  if (child.exitCode !== null || child.killed) return;
  try {
    child.kill('SIGTERM');
  } catch {
    // ignore kill error
  }
  // Escalate cleanly if process lingers after SIGTERM
  const pid = child.pid;
  const forceTimer = setTimeout(() => {
    if (child.exitCode === null) {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore SIGKILL error
      }
      if (process.platform === 'win32' && pid) {
        try {
          spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
            stdio: 'ignore',
            timeout: 2000,
            windowsHide: true
          });
        } catch {
          // ignore taskkill failure
        }
      }
    }
  }, 1500);
  forceTimer.unref?.();
}

export class QuickTunnelManager {
  private child: ChildProcess | null = null;
  private state: TunnelStatus['state'] = 'idle';
  private publicUrl: string | null = null;
  private error: string | null = null;
  private readonly managedBinaryPath: string;
  private cachedSystemBinary: string | null | undefined = undefined;
  private finishStart?: () => void;
  private startingPromise: Promise<TunnelStatus> | null = null;
  private processExitHook: (() => void) | null = null;

  constructor(private readonly dataDir: string) {
    this.managedBinaryPath = join(dataDir, 'bin', resolvePlatformBinaryName());
  }

  private bindProcessCleanup(): void {
    if (this.processExitHook) return;
    this.processExitHook = () => {
      if (this.child) {
        terminateChildProcess(this.child);
        this.child = null;
      }
    };
    process.once('exit', this.processExitHook);
  }

  private unbindProcessCleanup(): void {
    if (!this.processExitHook) return;
    process.off('exit', this.processExitHook);
    this.processExitHook = null;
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
      const res = spawnSync(cmd, ['cloudflared'], { encoding: 'utf8', timeout: 2500, windowsHide: true });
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
      this.error = `当前平台 (${process.platform}/${process.arch}) 请使用包管理器手动安装 cloudflared（${this.getStatus().installHint}）。`;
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
        throw new Error('下载的文件体积异常，请检查网络或改用包管理器手动安装');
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
    if (this.state === 'running' && this.publicUrl && this.child && this.child.exitCode === null && !this.child.killed) {
      return this.getStatus();
    }
    if (this.startingPromise) {
      return this.startingPromise;
    }

    const binaryPath = this.detectBinaryPath();
    if (!binaryPath) {
      this.state = 'error';
      this.error = '尚未检测到 cloudflared 组件，请先点击「自动下载组件」或按提示手动安装。';
      return this.getStatus();
    }

    this.stop();
    this.state = 'starting';
    this.publicUrl = null;
    this.error = null;

    const promise = new Promise<TunnelStatus>((resolve) => {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.finishStart = undefined;
        this.startingPromise = null;
        resolve(this.getStatus());
      };

      this.finishStart = finish;
      let child: ChildProcess;
      try {
        child = spawn(
          binaryPath,
          ['tunnel', '--url', `http://127.0.0.1:${localPort}`, '--no-autoupdate'],
          { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
        );
      } catch (err) {
        this.state = 'error';
        this.publicUrl = null;
        this.error = `无法启动异地穿透进程：${err instanceof Error ? err.message : '未知启动异常'}`;
        finish();
        return;
      }

      this.child = child;
      this.bindProcessCleanup();

      let recentErr = '';
      const handleChunk = (buf: Buffer) => {
        if (this.child !== child) return;
        const text = buf.toString('utf8');
        recentErr = (recentErr + text).slice(-800);
        const match = recentErr.match(TRY_CLOUDFLARE_RE);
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
        if (this.child !== child) return;
        this.child = null;
        this.unbindProcessCleanup();
        this.state = 'error';
        this.publicUrl = null;
        this.error = `无法启动穿透进程：${err.message}`;
        finish();
      });

      child.on('exit', (code, signal) => {
        if (this.child !== child) return;
        this.child = null;
        this.unbindProcessCleanup();
        const exitDesc = signal ? `信号 ${signal}` : `退出码 ${code ?? 'unknown'}`;
        if (!settled) {
          this.state = 'error';
          this.publicUrl = null;
          this.error = `异地穿透进程提前退出（${exitDesc}）${formatCrashHint(recentErr)}`;
          finish();
        } else if (this.state === 'running') {
          this.state = 'error';
          this.publicUrl = null;
          this.error = `异地加密通道意外中断（${exitDesc}）${formatCrashHint(recentErr)}，可点击重新开启。`;
        }
      });

      timeout = setTimeout(() => {
        if (!settled && this.child === child) {
          this.child = null;
          terminateChildProcess(child);
          this.unbindProcessCleanup();
          this.state = 'error';
          this.error = '等待 Cloudflare 分配临时加密域名超时（20 秒），请检查网络连接或稍后重试。';
          finish();
        }
      }, 20_000);
      timeout.unref?.();
    });

    if (this.finishStart) this.startingPromise = promise;
    return promise;
  }

  stop(): TunnelStatus {
    this.startingPromise = null;
    if (this.child) {
      const target = this.child;
      this.child = null;
      terminateChildProcess(target);
    }
    this.unbindProcessCleanup();
    this.state = 'idle';
    this.publicUrl = null;
    this.error = null;
    this.finishStart?.();
    return this.getStatus();
  }
}
