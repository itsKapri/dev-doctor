import { BasePlatformAdapter } from './base.js';
import type { PlatformType } from '../types/platform.js';

export class WindowsAdapter extends BasePlatformAdapter {
  readonly platform: PlatformType = 'windows';

  async which(bin: string): Promise<string | null> {
    try {
      // Use where.exe on Windows
      const res = await this.exec(`where.exe ${bin}`);
      if (res.exitCode === 0 && res.stdout) {
        const firstLine = res.stdout.split(/\r?\n/)[0].trim();
        return firstLine || null;
      }
      return null;
    } catch {
      return null;
    }
  }

  getDefaultAndroidSdkPath(): string | null {
    const localAppData = this.getEnv('LOCALAPPDATA');
    if (localAppData) {
      return `${localAppData}\\Android\\Sdk`;
    }
    return `${this.homedir}\\AppData\\Local\\Android\\Sdk`;
  }
}
