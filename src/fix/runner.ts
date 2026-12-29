import pc from 'picocolors';
import { confirm } from '@inquirer/prompts';
import type { CheckResult, FixAction } from '../types/check.js';
import type { DoctorContext } from '../types/context.js';
import type { DiagnosticReport } from '../types/report.js';

export interface AuditLogEntry {
  timestamp: string;
  checkId: string;
  fixTitle: string;
  command?: string;
  dryRun: boolean;
  status: 'applied' | 'skipped' | 'failed';
  message: string;
}

export class FixRunner {
  private auditLog: AuditLogEntry[] = [];

  getAuditLog(): AuditLogEntry[] {
    return [...this.auditLog];
  }

  async run(context: DoctorContext, report: DiagnosticReport): Promise<{ applied: number; skipped: number; failed: number }> {
    const isDryRun = Boolean(context.options.dryRun);
    const autoConfirm = Boolean(context.options.yes);

    console.log('');
    if (isDryRun) {
      console.log(pc.bold(pc.yellow('🔍 DRY RUN MODE ACTIVATED — No system or file changes will be made.')));
      console.log('');
    }

    const fixableIssues = report.results.filter(
      (r) => (r.status === 'fail' || r.status === 'warn') && r.fix
    );

    if (fixableIssues.length === 0) {
      console.log(pc.green('✔ No automated fixes needed. Your environment has no fixable warnings or errors.'));
      return { applied: 0, skipped: 0, failed: 0 };
    }

    console.log(
      pc.bold(
        `Found ${pc.cyan(fixableIssues.length.toString())} issue(s) with available remediation steps:\n`
      )
    );

    let applied = 0;
    let skipped = 0;
    let failed = 0;

    for (let i = 0; i < fixableIssues.length; i++) {
      const issue = fixableIssues[i];
      const fix = issue.fix!;
      const indexStr = pc.bold(`[${i + 1}/${fixableIssues.length}]`);

      console.log(
        pc.bold(pc.cyan(`── ${indexStr} ${fix.title} `) + '─'.repeat(Math.max(2, 50 - fix.title.length)))
      );
      console.log(`  ${pc.bold('Problem:')}     ${pc.red(issue.message)}`);
      console.log(`  ${pc.bold('Severity:')}    ${issue.status === 'fail' ? pc.red('ERROR (Blocker)') : pc.yellow('WARNING')}`);
      console.log(`  ${pc.bold('Description:')} ${fix.description}`);
      console.log(`  ${pc.bold('Risk Level:')}  ${this.formatRisk(fix.risk)}`);

      if (fix.suggestedVersionManager) {
        console.log(`  ${pc.bold('Tool:')}        Prefers version manager: ${pc.green(fix.suggestedVersionManager)}`);
      }

      if (fix.command) {
        console.log(`  ${pc.bold('Will run:')}    ${pc.green(pc.bold(`$ ${fix.command}`))}`);
      }

      if (fix.manualInstructions && fix.manualInstructions.length > 0) {
        console.log(`  ${pc.bold('Manual Steps:')}`);
        for (const step of fix.manualInstructions) {
          console.log(`    ${pc.dim('• ' + step)}`);
        }
      }

      // If dry run, log and continue
      if (isDryRun) {
        this.auditLog.push({
          timestamp: new Date().toISOString(),
          checkId: issue.id,
          fixTitle: fix.title,
          command: fix.command,
          dryRun: true,
          status: 'skipped',
          message: 'Dry run preview only',
        });
        console.log(pc.dim('  (Dry run: skipped execution)\n'));
        skipped++;
        continue;
      }

      // If manual only, don't execute automatically
      if (!fix.command && !fix.execute) {
        console.log(pc.yellow('  ℹ This fix requires manual steps. Follow the instructions above.\n'));
        skipped++;
        continue;
      }

      // Ask for confirmation unless -y/--yes
      let proceed = autoConfirm;
      if (!autoConfirm) {
        try {
          proceed = await confirm({
            message: `Apply this fix now?`,
            default: true,
          });
        } catch {
          // If input interrupted
          proceed = false;
        }
      }

      if (!proceed) {
        console.log(pc.dim('  ⏩ Skipped by user.\n'));
        this.auditLog.push({
          timestamp: new Date().toISOString(),
          checkId: issue.id,
          fixTitle: fix.title,
          command: fix.command,
          dryRun: false,
          status: 'skipped',
          message: 'User declined to apply fix',
        });
        skipped++;
        continue;
      }

      // Execute fix
      console.log(pc.cyan('  ⚙ Executing fix...'));
      try {
        let success = false;
        let message = '';

        if (fix.execute) {
          const res = await fix.execute(context);
          success = res.success;
          message = res.message;
        } else if (fix.command) {
          const res = await context.platform.exec(fix.command, [], { cwd: context.cwd });
          success = res.exitCode === 0;
          message = success ? (res.stdout || 'Command succeeded') : (res.stderr || `Exit code ${res.exitCode}`);
        }

        if (success) {
          console.log(pc.green(`  ✔ Fixed: ${message}\n`));
          this.auditLog.push({
            timestamp: new Date().toISOString(),
            checkId: issue.id,
            fixTitle: fix.title,
            command: fix.command,
            dryRun: false,
            status: 'applied',
            message,
          });
          applied++;
        } else {
          console.log(pc.red(`  ✖ Failed: ${message}\n`));
          this.auditLog.push({
            timestamp: new Date().toISOString(),
            checkId: issue.id,
            fixTitle: fix.title,
            command: fix.command,
            dryRun: false,
            status: 'failed',
            message,
          });
          failed++;
        }
      } catch (err: any) {
        console.log(pc.red(`  ✖ Execution error: ${err.message}\n`));
        this.auditLog.push({
          timestamp: new Date().toISOString(),
          checkId: issue.id,
          fixTitle: fix.title,
          command: fix.command,
          dryRun: false,
          status: 'failed',
          message: err.message,
        });
        failed++;
      }
    }

    // Print summary
    console.log(pc.bold(pc.cyan('═══════════════════════════ FIX EXECUTION SUMMARY ═══════════════════════════')));
    console.log(`  Applied: ${pc.green(applied.toString())}  •  Skipped: ${pc.yellow(skipped.toString())}  •  Failed: ${pc.red(failed.toString())}`);
    console.log(pc.bold(pc.cyan('═════════════════════════════════════════════════════════════════════════════\n')));

    return { applied, skipped, failed };
  }

  private formatRisk(risk: 'safe' | 'moderate' | 'manual'): string {
    switch (risk) {
      case 'safe':
        return pc.green('SAFE (Non-destructive local adjustment)');
      case 'moderate':
        return pc.yellow('MODERATE (Modifies configuration or workspace files)');
      case 'manual':
        return pc.magenta('MANUAL (Requires manual intervention or admin rights)');
    }
  }
}
