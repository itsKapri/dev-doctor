import type { PlatformAdapter } from '../types/platform.js';

export interface LockfileInfo {
  name: string;
  path: string;
  type: 'npm' | 'yarn' | 'pnpm' | 'bun';
}

export class LockfileDetector {
  static readonly KNOWN_LOCKFILES: Array<{ name: string; type: 'npm' | 'yarn' | 'pnpm' | 'bun' }> = [
    { name: 'package-lock.json', type: 'npm' },
    { name: 'npm-shrinkwrap.json', type: 'npm' },
    { name: 'yarn.lock', type: 'yarn' },
    { name: 'pnpm-lock.yaml', type: 'pnpm' },
    { name: 'bun.lockb', type: 'bun' },
    { name: 'bun.lock', type: 'bun' },
  ];

  static async detectLockfiles(cwd: string, adapter: PlatformAdapter): Promise<LockfileInfo[]> {
    const found: LockfileInfo[] = [];

    for (const lf of this.KNOWN_LOCKFILES) {
      const fullPath = `${cwd}/${lf.name}`;
      if (await adapter.fileExists(fullPath)) {
        found.push({
          name: lf.name,
          path: fullPath,
          type: lf.type,
        });
      }
    }

    return found;
  }

  /**
   * Returns conflicting lockfiles (e.g. more than one distinct package manager lockfile)
   */
  static getConflicts(lockfiles: LockfileInfo[]): {
    hasConflict: boolean;
    types: Array<'npm' | 'yarn' | 'pnpm' | 'bun'>;
    files: string[];
  } {
    const distinctTypes = Array.from(new Set(lockfiles.map((l) => l.type)));
    return {
      hasConflict: distinctTypes.length > 1,
      types: distinctTypes,
      files: lockfiles.map((l) => l.name),
    };
  }
}
