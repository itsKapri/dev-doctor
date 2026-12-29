import dotenv from 'dotenv';
import type { PlatformAdapter } from '../types/platform.js';

export interface EnvVarStatus {
  key: string;
  isSet: boolean;
  isEmpty: boolean;
  isPlaceholder: boolean;
  source: 'env-file' | 'process-env' | 'missing';
  placeholderHint?: string;
}

export interface EnvDiagnosis {
  templateFile: string | null;
  targetEnvFile: string | null;
  totalExpected: number;
  missing: string[];
  empty: string[];
  placeholders: Array<{ key: string; hint: string }>;
  validCount: number;
  isEnvFileTrackedInGit?: boolean;
}

const PLACEHOLDER_PATTERNS = [
  /^your[-_].*here$/i,
  /^insert[-_].*here$/i,
  /^change[-_]?me$/i,
  /^replace[-_]?me$/i,
  /^todo$/i,
  /^xxx+$/i,
  /^<.*>$/,
  /^\[.*\]$/,
  /^sample[-_]?key$/i,
  /^dummy[-_]?value$/i,
  /^fake[-_]?secret$/i,
];

export class EnvChecker {
  static readonly TEMPLATE_NAMES = [
    '.env.example',
    '.env.template',
    '.env.sample',
    '.env.dist',
    '.env.local.example',
  ];

  static readonly ENV_NAMES = [
    '.env',
    '.env.local',
  ];

  static parseEnvString(content: string): Record<string, string> {
    try {
      return dotenv.parse(content);
    } catch {
      // Fallback simple line parser
      const result: Record<string, string> = {};
      const lines = content.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const key = trimmed.slice(0, eqIdx).trim();
          let val = trimmed.slice(eqIdx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          result[key] = val;
        }
      }
      return result;
    }
  }

  static isPlaceholderValue(val: string): boolean {
    const trimmed = val.trim();
    if (!trimmed) return false;
    return PLACEHOLDER_PATTERNS.some((p) => p.test(trimmed));
  }

  static async findTemplateFile(cwd: string, adapter: PlatformAdapter, configuredName?: string): Promise<string | null> {
    if (configuredName) {
      const customPath = `${cwd}/${configuredName}`;
      if (await adapter.fileExists(customPath)) return customPath;
    }
    for (const name of this.TEMPLATE_NAMES) {
      const fullPath = `${cwd}/${name}`;
      if (await adapter.fileExists(fullPath)) return fullPath;
    }
    return null;
  }

  static async findEnvFile(cwd: string, adapter: PlatformAdapter, configuredName?: string): Promise<string | null> {
    if (configuredName) {
      const customPath = `${cwd}/${configuredName}`;
      if (await adapter.fileExists(customPath)) return customPath;
    }
    for (const name of this.ENV_NAMES) {
      const fullPath = `${cwd}/${name}`;
      if (await adapter.fileExists(fullPath)) return fullPath;
    }
    return null;
  }

  static async diagnose(
    cwd: string,
    adapter: PlatformAdapter,
    customTemplate?: string,
    customEnv?: string
  ): Promise<EnvDiagnosis | null> {
    const templatePath = await this.findTemplateFile(cwd, adapter, customTemplate);
    if (!templatePath) {
      return null;
    }

    const templateContent = (await adapter.readFile(templatePath)) || '';
    const expectedVars = this.parseEnvString(templateContent);
    const expectedKeys = Object.keys(expectedVars);

    const envPath = await this.findEnvFile(cwd, adapter, customEnv);
    const envContent = envPath ? (await adapter.readFile(envPath)) || '' : '';
    const actualVars = this.parseEnvString(envContent);

    const missing: string[] = [];
    const empty: string[] = [];
    const placeholders: Array<{ key: string; hint: string }> = [];
    let validCount = 0;

    for (const key of expectedKeys) {
      // Check .env first, then system environment
      const hasInFile = Object.prototype.hasOwnProperty.call(actualVars, key);
      const valInFile = actualVars[key];
      const valInProc = adapter.getEnv(key);

      const val = hasInFile ? valInFile : valInProc;
      const isPresent = hasInFile || typeof valInProc !== 'undefined';

      if (!isPresent) {
        missing.push(key);
      } else if (!val || val.trim().length === 0) {
        empty.push(key);
      } else if (this.isPlaceholderValue(val)) {
        placeholders.push({ key, hint: val.slice(0, 16) });
      } else {
        validCount++;
      }
    }

    return {
      templateFile: templatePath.split('/').pop() || templatePath,
      targetEnvFile: envPath ? (envPath.split('/').pop() || envPath) : null,
      totalExpected: expectedKeys.length,
      missing,
      empty,
      placeholders,
      validCount,
    };
  }
}
