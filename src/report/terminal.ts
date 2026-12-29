import pc from 'picocolors';
import type { DiagnosticReport } from '../types/report.js';
import type { CheckResult } from '../types/check.js';

export class TerminalRenderer {
  static render(report: DiagnosticReport, verbose = false): string {
    const lines: string[] = [];

    // Header Banner
    lines.push('');
    lines.push(
      pc.bold(
        pc.cyan('╔═════════════════════════════════════════════════════════════════════════════╗')
      )
    );
    lines.push(
      pc.bold(
        pc.cyan('║') +
          pc.white('                     🩺  DEV ENVIRONMENT DOCTOR v1.0.0                       ') +
          pc.cyan('║')
      )
    );
    lines.push(
      pc.bold(
        pc.cyan('╚═════════════════════════════════════════════════════════════════════════════╝')
      )
    );
    lines.push('');

    // Project & System Info
    lines.push(
      `  ${pc.bold('Project:')} ${pc.green(report.project.name)}  ${pc.gray('(' + report.project.rootRedacted + ')')}`
    );
    lines.push(
      `  ${pc.bold('System:')}  ${pc.magenta(report.system.platform)} (${report.system.arch}) • Node ${report.system.nodeRuntime} • Shell: ${pc.dim(report.system.shell)}`
    );

    if (report.project.detectedTypes.length > 0) {
      lines.push(
        `  ${pc.bold('Detected Stacks:')} ${report.project.detectedTypes.map((t) => pc.bgBlue(pc.white(` ${t} `))).join(' ')}`
      );
    }
    lines.push('');

    // Group checks by category
    const categories: Record<string, CheckResult[]> = {};
    for (const r of report.results) {
      if (!verbose && r.status === 'skip') continue;
      if (!categories[r.category]) categories[r.category] = [];
      categories[r.category].push(r);
    }

    const categoryTitles: Record<string, string> = {
      git: 'Git & Version Control',
      node: 'Node.js & Package Managers',
      environment: 'Environment & Secrets',
      java: 'Java & JVM Ecosystem',
      android: 'Android SDK & Mobile Tools',
      docker: 'Containers & Docker',
      python: 'Python Runtime',
      custom: 'Repository-Specific Custom Checks',
      system: 'Operating System & Tooling',
    };

    for (const [catKey, checks] of Object.entries(categories)) {
      const title = categoryTitles[catKey] || catKey.toUpperCase();
      lines.push(pc.bold(pc.underline(pc.cyan(`── ${title} `) + '─'.repeat(Math.max(2, 60 - title.length)))));

      for (const check of checks) {
        let icon: string;
        let statusText: string;

        switch (check.status) {
          case 'pass':
            icon = pc.green('✔ PASS');
            statusText = pc.dim(check.message);
            break;
          case 'warn':
            icon = pc.yellow('⚠ WARN');
            statusText = pc.yellow(check.message);
            break;
          case 'fail':
            icon = pc.red('✖ FAIL');
            statusText = pc.red(pc.bold(check.message));
            break;
          case 'skip':
            icon = pc.gray('○ SKIP');
            statusText = pc.dim(check.message);
            break;
        }

        lines.push(`  ${icon}  ${pc.bold(check.name)}: ${statusText}`);

        // If warning or failure, provide plain-language explanation, evidence, and fix
        if (check.status === 'fail' || check.status === 'warn') {
          lines.push(`         ${pc.italic(pc.white('Why: ' + check.explanation))}`);

          if (check.confidence) {
            const confColor = check.confidence === 'high' ? pc.green : check.confidence === 'medium' ? pc.yellow : pc.dim;
            lines.push(`         ${pc.dim('Confidence:')} ${confColor(`[${check.confidence.toUpperCase()}]`)}`);
          }

          if (check.evidence && check.evidence.length > 0) {
            lines.push(`         ${pc.bold(pc.cyan('Evidence:'))}`);
            for (const ev of check.evidence) {
              lines.push(`           ${pc.cyan('•')} ${pc.dim(ev)}`);
            }
          }

          if (check.expectedValue && check.detectedValue) {
            lines.push(
              `         ${pc.dim('Expected:')} ${pc.green(check.expectedValue)}  ${pc.dim('Detected:')} ${pc.red(check.detectedValue)}`
            );
          }

          if (check.safetyGuarantee) {
            lines.push(`         ${pc.dim('Safety:')} ${pc.green(check.safetyGuarantee)}`);
          }

          if (check.fix) {
            lines.push(`         ${pc.cyan('👉 Recommended Action:')} ${pc.bold(check.fix.title)}`);
            if (check.fix.command) {
              lines.push(`            ${pc.bgBlack(pc.green(` $ ${check.fix.command} `))}`);
            }
            if (check.fix.manualInstructions && check.fix.manualInstructions.length > 0) {
              for (const instr of check.fix.manualInstructions) {
                const instrLines = instr.split('\n');
                for (const il of instrLines) {
                  lines.push(`            ${pc.dim('• ' + il)}`);
                }
              }
            }
          }

          if (check.docsUrl) {
            lines.push(`         ${pc.dim('Documentation:')} ${pc.blue(pc.underline(check.docsUrl))}`);
          }
          lines.push('');
        }
      }
      lines.push('');
    }

    // Summary Card
    const { total, passed, warnings, failures, skipped, durationMs, status } = report.summary;
    lines.push(pc.bold(pc.cyan('╔═════════════════════════════ DIAGNOSTIC SUMMARY ════════════════════════════╗')));

    let statusBadge = pc.bgGreen(pc.black(' HEALTHY '));
    if (status === 'failing') {
      statusBadge = pc.bgRed(pc.white(pc.bold(' ACTION REQUIRED: REPO UNHEALTHY ')));
    } else if (status === 'warnings') {
      statusBadge = pc.bgYellow(pc.black(pc.bold(' ATTENTION: POTENTIAL ISSUES ')));
    }

    lines.push(`  Status:    ${statusBadge}`);
    lines.push(
      `  Results:   ${pc.green(`✔ ${passed} passed`)}  •  ${pc.yellow(`⚠ ${warnings} warnings`)}  •  ${pc.red(`✖ ${failures} failures`)}  •  ${pc.gray(`○ ${skipped} skipped`)}`
    );
    lines.push(`  Total:     ${total} checks completed in ${(durationMs / 1000).toFixed(2)}s`);

    if (failures > 0) {
      lines.push('');
      lines.push(
        pc.bold(pc.red(`  👉 To automatically review and apply recommended fixes, run: `)) +
          pc.bgBlack(pc.green(pc.bold(' npx --package @itskapri/dev-doctor dev-doctor fix ')))
      );
    }

    lines.push(pc.bold(pc.cyan('╚═════════════════════════════════════════════════════════════════════════════╝')));
    lines.push('');

    return lines.join('\n');
  }
}
