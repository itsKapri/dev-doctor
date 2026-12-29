import { BasePlatformAdapter } from './base.js';
import type { PlatformType } from '../types/platform.js';

export class MacAdapter extends BasePlatformAdapter {
  readonly platform: PlatformType = 'macos';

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
    return `${this.homedir}/Library/Android/sdk`;
  }
}
