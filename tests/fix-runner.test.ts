import { describe, it, expect } from 'vitest';
import { FixRunner } from '../src/fix/runner.js';
import { MockPlatformAdapter } from '../src/platform/mock.js';
import type { DoctorContext } from '../src/types/context.js';
import type { DiagnosticReport } from '../src/types/report.js';

describe('FixRunner', () => {
  const mockAdapter = new MockPlatformAdapter();

  const mockContext: DoctorContext = {
    cwd: '/workspace',
    platform: mockAdapter,
    project: {
      root: '/workspace',
      isGitRepo: true,
      hasNode: true,
      hasJava: false,
      hasAndroid: false,
      hasDocker: false,
      hasPython: false,
      lockfiles: [],
    },
    config: {},
    options: {
      dryRun: true,
    },
  };

  const sampleReport: DiagnosticReport = {
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    system: {
      platform: 'linux',
      osVersion: 'Linux 5.15',
      arch: 'x64',
      shell: '/bin/bash',
      homedirRedacted: '~',
      usernameRedacted: '[user]',
      hostnameRedacted: '[host]',
      nodeRuntime: 'v20.10.0',
    },
    project: {
      name: 'test-app',
      rootRedacted: '~/repo',
      detectedTypes: ['Node.js'],
      expectedVersions: {},
      lockfiles: [],
    },
    results: [
      {
        id: 'env.variables',
        name: 'Environment Variables (.env)',
        category: 'environment',
        status: 'fail',
        severity: 'fail',
        message: 'Missing .env file! Expected based on .env.example',
        explanation: 'The application requires a .env file to run.',
        fix: {
          id: 'copy-env-example',
          title: 'Copy .env.example to .env',
          description: 'Create a .env file from template',
          command: 'cp .env.example .env',
          risk: 'safe',
        },
        durationMs: 5,
      },
    ],
    summary: {
      total: 1,
      passed: 0,
      warnings: 0,
      failures: 1,
      skipped: 0,
      durationMs: 10,
      status: 'failing',
    },
    exitCode: 2,
  };

  it('runs in dry-run mode without modifying system', async () => {
    const runner = new FixRunner();
    const result = await runner.run(mockContext, sampleReport);

    expect(result.applied).toBe(0);
    expect(result.skipped).toBe(1);

    const log = runner.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].dryRun).toBe(true);
    expect(log[0].checkId).toBe('env.variables');
    expect(log[0].command).toBe('cp .env.example .env');
  });

  it('executes automated fix when confirmed non-interactively with --yes', async () => {
    let executedCallback = false;
    const reportWithCallback: DiagnosticReport = {
      ...sampleReport,
      results: [
        {
          id: 'env.variables',
          name: 'Environment Variables (.env)',
          category: 'environment',
          status: 'fail',
          severity: 'fail',
          message: 'Missing .env',
          explanation: 'Needed for dev',
          fix: {
            id: 'copy-env-example',
            title: 'Copy .env.example to .env',
            description: 'Create a .env file from template',
            risk: 'safe',
            execute: async () => {
              executedCallback = true;
              return { success: true, message: 'File created' };
            },
          },
          durationMs: 5,
        },
      ],
    };

    const runner = new FixRunner();
    const liveContext: DoctorContext = {
      ...mockContext,
      options: {
        dryRun: false,
        yes: true,
      },
    };

    const result = await runner.run(liveContext, reportWithCallback);
    expect(result.applied).toBe(1);
    expect(executedCallback).toBe(true);

    const log = runner.getAuditLog();
    expect(log[0].status).toBe('applied');
    expect(log[0].message).toBe('File created');
  });
});
