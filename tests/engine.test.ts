import { describe, it, expect } from 'vitest';
import { DoctorEngine } from '../src/engine/runner.js';
import { MockPlatformAdapter } from '../src/platform/mock.js';

describe('DoctorEngine', () => {
  it('returns healthy status (exit code 0) when all checks pass', async () => {
    const mock = new MockPlatformAdapter({
      bins: {
        git: '/usr/bin/git',
        node: '/usr/bin/node',
        npm: '/usr/bin/npm',
      },
      commands: {
        'git --version': { stdout: 'git version 2.40.0' },
        'git config --get user.name': { stdout: 'Jane Doe' },
        'git config --get user.email': { stdout: 'jane@example.com' },
        'node -v': { stdout: 'v20.10.0' },
        'npm --version': { stdout: '10.2.0' },
        'git rev-parse --is-inside-work-tree': { stdout: 'true' },
      },
      files: {
        '/test/package.json': JSON.stringify({ name: 'my-app' }),
        '/test/package-lock.json': '{}',
      },
    });

    const engine = new DoctorEngine({ cwd: '/test', platform: mock });
    const report = await engine.run();

    expect(report.exitCode).toBe(0);
    expect(report.summary.status).toBe('healthy');
    expect(report.summary.failures).toBe(0);
  });

  it('returns failure status (exit code 2) when a required check fails', async () => {
    const mock = new MockPlatformAdapter({
      bins: {
        // Missing Node and Git
      },
      files: {
        '/test/package.json': JSON.stringify({ name: 'broken-app' }),
      },
    });

    const engine = new DoctorEngine({ cwd: '/test', platform: mock });
    const report = await engine.run();

    expect(report.exitCode).toBe(2);
    expect(report.summary.status).toBe('failing');
    expect(report.summary.failures).toBeGreaterThan(0);
  });

  it('filters checks by category', async () => {
    const mock = new MockPlatformAdapter({
      bins: { node: '/usr/bin/node', npm: '/usr/bin/npm' },
      commands: { 'node -v': { stdout: 'v20.10.0' }, 'npm --version': { stdout: '10.0.0' } },
      files: { '/test/package.json': '{}' },
    });

    const engine = new DoctorEngine({ cwd: '/test', platform: mock });
    const report = await engine.run({ filterCategory: 'node' });

    for (const res of report.results) {
      expect(res.category).toBe('node');
    }
  });
});
