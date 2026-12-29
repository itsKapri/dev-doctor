import type { PlatformAdapter } from '../types/platform.js';
import type { CheckResult } from '../types/check.js';
import type { DoctorContext, DoctorOptions } from '../types/context.js';
import type { DiagnosticReport, DiagnosticSummary } from '../types/report.js';
import { getPlatformAdapter } from '../platform/adapter.js';
import { ProjectDetector } from '../project/detector.js';
import { ConfigLoader } from '../config/loader.js';
import { getAllChecks } from '../checks/index.js';
import { Redactor } from '../report/redactor.js';
import { VERSION } from '../version.js';

export class DoctorEngine {
  private platform: PlatformAdapter;
  private cwd: string;

  constructor(options: { platform?: PlatformAdapter; cwd?: string } = {}) {
    this.platform = options.platform || getPlatformAdapter();
    this.cwd = options.cwd || process.cwd();
  }

  async run(options: DoctorOptions = {}): Promise<DiagnosticReport> {
    const totalStart = Date.now();
    const cwd = options.cwd || this.cwd;

    // 1. Detect project characteristics
    const project = await ProjectDetector.detect(cwd, this.platform);

    // 2. Load configuration
    const config = await ConfigLoader.load(cwd, this.platform, options.configPath);

    // 3. Prepare DoctorContext
    const context: DoctorContext = {
      cwd,
      platform: this.platform,
      project,
      config,
      options,
    };

    // 4. Retrieve checks
    const allChecks = getAllChecks(config);

    // 5. Filter checks if specified
    const targetCategory = options.filterCategory || options.category;
    const targetCheck = options.filterCheck || options.check;

    const activeChecks = allChecks.filter((check) => {
      if (targetCategory && check.category !== targetCategory) {
        return false;
      }
      if (targetCheck && check.id !== targetCheck) {
        return false;
      }
      return true;
    });

    const results: CheckResult[] = [];

    // 6. Execute checks
    for (const check of activeChecks) {
      try {
        let isApplicable = true;
        if (check.isApplicable) {
          isApplicable = await check.isApplicable(context);
        }

        if (!isApplicable) {
          results.push({
            id: check.id,
            name: check.name,
            category: check.category,
            status: 'skip',
            severity: check.severity,
            message: 'Not applicable to this repository',
            explanation: `This check is disabled or irrelevant for the current project type.`,
            durationMs: 0,
          });
          continue;
        }

        const res = await check.run(context);
        results.push(res);
      } catch (err: any) {
        results.push({
          id: check.id,
          name: check.name,
          category: check.category,
          status: 'fail',
          severity: 'fail',
          message: `Check execution error: ${err.message}`,
          explanation: `An unexpected exception occurred while running this check: ${err.stack || err.message}`,
          durationMs: 0,
        });
      }
    }

    // 7. Calculate summary
    const passed = results.filter((r) => r.status === 'pass').length;
    const warnings = results.filter((r) => r.status === 'warn').length;
    const failures = results.filter((r) => r.status === 'fail').length;
    const skipped = results.filter((r) => r.status === 'skip').length;
    const durationMs = Date.now() - totalStart;

    let exitCode = 0;
    let status: 'healthy' | 'warnings' | 'failing' = 'healthy';

    if (failures > 0) {
      exitCode = 2;
      status = 'failing';
    } else if (warnings > 0) {
      exitCode = 1;
      status = 'warnings';
    }

    const summary: DiagnosticSummary = {
      total: results.length,
      passed,
      warnings,
      failures,
      skipped,
      durationMs,
      status,
    };

    // 8. Prepare Redactor
    const redactor = new Redactor(this.platform);

    const report: DiagnosticReport = {
      version: VERSION,
      timestamp: new Date().toISOString(),
      system: {
        platform: this.platform.platform,
        osVersion: this.platform.osVersion,
        arch: this.platform.arch,
        shell: this.platform.shell,
        homedirRedacted: '~',
        usernameRedacted: '[user]',
        hostnameRedacted: '[host]',
        nodeRuntime: process.version,
      },
      project: {
        name: project.name || 'unnamed-project',
        rootRedacted: redactor.redactString(project.root),
        detectedTypes: [
          project.hasNode ? 'Node.js' : null,
          project.hasJava ? 'Java' : null,
          project.hasAndroid ? 'Android' : null,
          project.hasDocker ? 'Docker' : null,
          project.hasPython ? 'Python' : null,
          project.isGitRepo ? 'Git' : null,
        ].filter(Boolean) as string[],
        expectedVersions: {
          ...(project.expectedNodeVersion ? { node: `${project.expectedNodeVersion.raw} (${project.expectedNodeVersion.source})` } : {}),
          ...(project.expectedJavaVersion ? { java: `${project.expectedJavaVersion.raw} (${project.expectedJavaVersion.source})` } : {}),
          ...(project.expectedPnpmVersion ? { pnpm: project.expectedPnpmVersion.raw } : {}),
          ...(project.expectedYarnVersion ? { yarn: project.expectedYarnVersion.raw } : {}),
          ...(project.expectedNpmVersion ? { npm: project.expectedNpmVersion.raw } : {}),
        },
        lockfiles: project.lockfiles.map((l) => l.name),
      },
      results: redactor.redactData(results),
      summary,
      exitCode,
    };

    return report;
  }
}
