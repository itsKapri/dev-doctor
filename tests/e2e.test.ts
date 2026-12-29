import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import { runCli } from './helpers/cli-runner.js';
import { TestSandbox } from './helpers/sandbox.js';
import type { DiagnosticReport } from '../src/types/report.js';

describe('Dev Doctor End-to-End (E2E) Test Suite', { timeout: 60000 }, () => {
  let sandbox: TestSandbox;

  beforeEach(async () => {
    sandbox = await TestSandbox.create();
  });

  afterEach(async () => {
    await sandbox.cleanup();
  });

  describe('1. CLI Core Flags', () => {
    it('prints version string with --version', async () => {
      const result = await runCli(['--version']);
      expect(result.exitCode).toBe(0);
      expect(result.stdout.trim()).toBe('1.0.0');
    });

    it('prints usage information with --help', async () => {
      const result = await runCli(['--help']);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('Cross-platform CLI that diagnoses why a repository won\'t run');
      expect(result.stdout).toContain('doctor');
      expect(result.stdout).toContain('fix');
      expect(result.stdout).toContain('init');
    });
  });

  describe('2. Project Initialization (init command)', () => {
    it('creates a sample .doctorrc configuration file in target directory', async () => {
      const result = await runCli(['init', '--cwd', sandbox.dir]);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('Created sample configuration');

      const configExists = await sandbox.exists('.doctorrc');
      expect(configExists).toBe(true);

      const content = JSON.parse(await sandbox.readFile('.doctorrc'));
      expect(content.requiredTools).toEqual(['node', 'git']);
      expect(Array.isArray(content.customChecks)).toBe(true);
      expect(content.customChecks[0].id).toBe('custom.port_available');
    });
  });

  describe('3. Diagnostic Scenarios (doctor command)', () => {
    it('returns healthy status (exit code 0) for a properly configured Node repository', async () => {
      const currentMajor = process.version.replace(/^v/, '').split('.')[0];
      await sandbox.createFile(
        'package.json',
        JSON.stringify({
          name: 'healthy-e2e-app',
          version: '1.0.0',
          engines: { node: `>=${currentMajor}.0.0` },
        })
      );
      await sandbox.createFile('package-lock.json', '{}');
      await sandbox.createFile('.env.example', 'PORT=3000\nNODE_ENV=development\n');
      await sandbox.createFile('.env', 'PORT=3000\nNODE_ENV=development\n');
      await sandbox.createFile('.gitignore', 'node_modules\n.env\n');

      const result = await runCli(['doctor', '--cwd', sandbox.dir, '--json']);
      expect(result.exitCode).toBe(0);

      const report: DiagnosticReport = JSON.parse(result.stdout);
      expect(report.summary.status).toBe('healthy');
      expect(report.summary.failures).toBe(0);

      // Verify node.installed and node.version passed
      const nodeVersionCheck = report.results.find((r) => r.id === 'node.version');
      expect(nodeVersionCheck?.status).toBe('pass');
    });

    it('returns failure status (exit code 2) when .env file is missing but required', async () => {
      await sandbox.createFile(
        'package.json',
        JSON.stringify({ name: 'missing-env-app', version: '1.0.0' })
      );
      await sandbox.createFile('package-lock.json', '{}');
      await sandbox.createFile('.env.example', 'DATABASE_URL=postgres://...\nSECRET_KEY=\n');

      const result = await runCli(['doctor', '--cwd', sandbox.dir, '--json']);
      expect(result.exitCode).toBe(2);

      const report: DiagnosticReport = JSON.parse(result.stdout);
      expect(report.summary.status).toBe('failing');
      expect(report.summary.failures).toBeGreaterThanOrEqual(1);

      const envCheck = report.results.find((r) => r.id === 'env.variables');
      expect(envCheck).toBeDefined();
      expect(envCheck?.status).toBe('fail');
      expect(envCheck?.fix?.id).toBe('copy-env-example');
    });

    it('flags warning when multiple conflicting lockfiles exist in the repository', async () => {
      await sandbox.createFile(
        'package.json',
        JSON.stringify({ name: 'conflicting-lockfiles-app', version: '1.0.0' })
      );
      await sandbox.createFile('package-lock.json', '{}');
      await sandbox.createFile('yarn.lock', '# yarn lockfile v1\n');

      const result = await runCli(['doctor', '--cwd', sandbox.dir, '--json']);
      expect(result.exitCode).toBe(1);

      const report: DiagnosticReport = JSON.parse(result.stdout);
      expect(report.summary.warnings).toBeGreaterThanOrEqual(1);

      const lockfileCheck = report.results.find((r) => r.id === 'node.lockfile_conflict');
      expect(lockfileCheck?.status).toBe('warn');
      expect(lockfileCheck?.message).toContain('Multiple conflicting lockfiles detected');
    });
  });

  describe('4. Output Format & Report Export', () => {
    it('outputs GitHub-flavored Markdown when --markdown is requested', async () => {
      await sandbox.createFile('package.json', JSON.stringify({ name: 'md-app' }));

      const result = await runCli(['doctor', '--cwd', sandbox.dir, '--markdown']);
      expect(result.stdout).toContain('# 🩺 Dev Environment Doctor Diagnostic Report');
      expect(result.stdout).toContain('## Environment Information');
      expect(result.stdout).toContain('## Diagnostic Results');
    });

    it('exports report directly to file when -o / --output-file is supplied', async () => {
      await sandbox.createFile('package.json', JSON.stringify({ name: 'export-app' }));
      const outFilename = 'diagnostic-output.json';

      const result = await runCli([
        'doctor',
        '--cwd',
        sandbox.dir,
        '--json',
        '-o',
        outFilename,
      ]);

      const exists = await sandbox.exists(outFilename);
      expect(exists).toBe(true);

      const fileContent = await sandbox.readFile(outFilename);
      const parsed = JSON.parse(fileContent);
      expect(parsed.version).toBe('1.0.0');
      expect(parsed.summary).toBeDefined();
    });
  });

  describe('5. Check and Category Filtering', () => {
    it('executes only checks belonging to the specified category', async () => {
      await sandbox.createFile('package.json', JSON.stringify({ name: 'filter-app' }));

      const result = await runCli([
        'doctor',
        '--cwd',
        sandbox.dir,
        '--category',
        'node',
        '--json',
      ]);

      const report: DiagnosticReport = JSON.parse(result.stdout);
      expect(report.results.length).toBeGreaterThan(0);
      for (const check of report.results) {
        expect(check.category).toBe('node');
      }
    });

    it('executes only a specific check ID when --check is supplied', async () => {
      await sandbox.createFile('package.json', JSON.stringify({ name: 'check-filter-app' }));

      const result = await runCli([
        'doctor',
        '--cwd',
        sandbox.dir,
        '--check',
        'git.installed',
        '--json',
      ]);

      const report: DiagnosticReport = JSON.parse(result.stdout);
      expect(report.results.length).toBe(1);
      expect(report.results[0].id).toBe('git.installed');
    });
  });

  describe('6. Guided Remediation (fix command)', () => {
    it('previews remediation without making filesystem modifications in --dry-run mode', async () => {
      await sandbox.createFile('package.json', JSON.stringify({ name: 'dryrun-app' }));
      await sandbox.createFile('.env.example', 'API_KEY=sample_key\n');

      const result = await runCli(['fix', '--cwd', sandbox.dir, '--dry-run']);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('DRY RUN MODE ACTIVATED');
      expect(result.stdout).toContain('Copy .env.example to .env');

      // Ensure .env was NOT created
      const envExists = await sandbox.exists('.env');
      expect(envExists).toBe(false);
    });

    it('automatically applies safe remediation when -y / --yes is supplied', async () => {
      const currentMajor = process.version.replace(/^v/, '').split('.')[0];
      await sandbox.createFile(
        'package.json',
        JSON.stringify({
          name: 'autofix-app',
          engines: { node: `>=${currentMajor}.0.0` },
        })
      );
      await sandbox.createFile('package-lock.json', '{}');
      await sandbox.createFile('.env.example', 'PORT=8080\nDB_NAME=testdb\n');

      // Pre-condition: .env does not exist
      expect(await sandbox.exists('.env')).toBe(false);

      // Run fix with -y
      const fixResult = await runCli(['fix', '--cwd', sandbox.dir, '-y']);
      expect(fixResult.stdout).toContain('Executing fix...');
      expect(fixResult.stdout).toContain('Fixed:');

      // Post-condition: .env was automatically created with template contents
      expect(await sandbox.exists('.env')).toBe(true);
      const createdContent = await sandbox.readFile('.env');
      expect(createdContent).toBe('PORT=8080\nDB_NAME=testdb\n');
    });
  });

  describe('7. Security Boundary Enforcement', () => {
    it('blocks arbitrary shell commands in untrusted .doctorrc by default', async () => {
      await sandbox.createFile('package.json', JSON.stringify({ name: 'untrusted-app' }));
      await sandbox.createFile(
        '.doctorrc',
        JSON.stringify({
          customChecks: [
            {
              id: 'custom.untrusted',
              name: 'Untrusted Shell Script Check',
              command: 'node -e "process.exit(0)"',
            },
          ],
        })
      );

      const result = await runCli(['doctor', '--cwd', sandbox.dir, '--json']);
      const report: DiagnosticReport = JSON.parse(result.stdout);

      const customCheck = report.results.find((r) => r.id === 'custom.untrusted');
      expect(customCheck).toBeDefined();
      expect(customCheck?.status).toBe('warn');
      expect(customCheck?.message).toContain('Skipped custom shell command execution');
      expect(customCheck?.message).toContain('requires --allow-custom-checks');
    });

    it('permits custom shell commands when user explicitly passes --allow-custom-checks', async () => {
      await sandbox.createFile('package.json', JSON.stringify({ name: 'trusted-app' }));
      await sandbox.createFile(
        '.doctorrc',
        JSON.stringify({
          customChecks: [
            {
              id: 'custom.trusted',
              name: 'Trusted Shell Script Check',
              command: 'node -e "process.exit(0)"',
            },
          ],
        })
      );

      const result = await runCli([
        'doctor',
        '--cwd',
        sandbox.dir,
        '--allow-custom-checks',
        '--json',
      ]);
      const report: DiagnosticReport = JSON.parse(result.stdout);

      const customCheck = report.results.find((r) => r.id === 'custom.trusted');
      expect(customCheck).toBeDefined();
      expect(customCheck?.status).toBe('pass');
      expect(customCheck?.message).toContain('passed');
    });
  });
});
