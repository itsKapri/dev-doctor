import fs from 'node:fs';
import { BasePlatformAdapter } from './base.js';
import type { PlatformType } from '../types/platform.js';

export class LinuxAdapter extends BasePlatformAdapter {
  readonly platform: PlatformType;

  constructor() {
    super();
    this.platform = this.detectWSL() ? 'wsl' : 'linux';
  }

  private detectWSL(): boolean {
    if (process.env.WSL_DISTRO_NAME) return true;
    try {
      if (fs.existsSync('/proc/version')) {
        const proc = fs.readFileSync('/proc/version', 'utf8').toLowerCase();
        return proc.includes('microsoft') || proc.includes('wsl');
      }
    } catch {
      // ignore
    }
    return false;
  }

  async which(bin: string): Promise<string | null> {
    try {
      const res = await this.exec(`which ${bin}`);
      if (res.exitCode === 0 && res.stdout) {
        return res.stdout.split('\n')[0].trim() || null;
      }
      return null;
    } catch {
      return null;
    }
  }

  getDefaultAndroidSdkPath(): string {
    return `${this.homedir}/Android/Sdk`;
  }
}
