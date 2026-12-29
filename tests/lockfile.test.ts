import { describe, it, expect } from 'vitest';
import { LockfileDetector } from '../src/project/lockfile.js';
import { MockPlatformAdapter } from '../src/platform/mock.js';

describe('LockfileDetector', () => {
  it('detects a single package-lock.json', async () => {
    const mock = new MockPlatformAdapter({
      files: {
        '/test/package-lock.json': '{}',
      },
    });

    const lockfiles = await LockfileDetector.detectLockfiles('/test', mock);
    expect(lockfiles.length).toBe(1);
    expect(lockfiles[0].name).toBe('package-lock.json');
    expect(lockfiles[0].type).toBe('npm');

    const conflict = LockfileDetector.getConflicts(lockfiles);
    expect(conflict.hasConflict).toBe(false);
  });

  it('detects conflicting lockfiles (e.g. yarn.lock + package-lock.json)', async () => {
    const mock = new MockPlatformAdapter({
      files: {
        '/test/package-lock.json': '{}',
        '/test/yarn.lock': '# yarn lockfile',
      },
    });

    const lockfiles = await LockfileDetector.detectLockfiles('/test', mock);
    expect(lockfiles.length).toBe(2);

    const conflict = LockfileDetector.getConflicts(lockfiles);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.types).toContain('npm');
    expect(conflict.types).toContain('yarn');
  });
});
