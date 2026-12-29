import type { PlatformAdapter } from '../types/platform.js';
import type { DoctorConfig } from '../types/context.js';

export class ConfigLoader {
  static readonly CONFIG_NAMES = [
    '.doctorrc',
    '.doctorrc.json',
    'doctor.config.json',
  ];

  static async load(cwd: string, adapter: PlatformAdapter, customConfigPath?: string): Promise<DoctorConfig> {
    if (customConfigPath) {
      const fullPath = customConfigPath.startsWith('/') || /^[a-zA-Z]:/.test(customConfigPath)
        ? customConfigPath
        : `${cwd}/${customConfigPath}`;
      const content = await adapter.readFile(fullPath);
      if (content) {
        try {
          return JSON.parse(content) as DoctorConfig;
        } catch (err: any) {
          throw new Error(`Failed to parse custom configuration file at ${customConfigPath}: ${err.message}`);
        }
      } else {
        throw new Error(`Configuration file not found at ${customConfigPath}`);
      }
    }

    for (const name of this.CONFIG_NAMES) {
      const fullPath = `${cwd}/${name}`;
      if (await adapter.fileExists(fullPath)) {
        const content = await adapter.readFile(fullPath);
        if (content) {
          try {
            return JSON.parse(content) as DoctorConfig;
          } catch (err: any) {
            console.warn(`Warning: Could not parse ${name}: ${err.message}`);
          }
        }
      }
    }

    return {};
  }
}
