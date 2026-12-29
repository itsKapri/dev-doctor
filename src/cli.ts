import fs from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';
import pc from 'picocolors';
import { DoctorEngine } from './engine/runner.js';
import { TerminalRenderer } from './report/terminal.js';
import { MarkdownRenderer } from './report/markdown.js';
import { JsonRenderer } from './report/json.js';
import { FixRunner } from './fix/runner.js';
import { getPlatformAdapter } from './platform/adapter.js';
import { ProjectDetector } from './project/detector.js';
import { ConfigLoader } from './config/loader.js';
import { VERSION } from './version.js';
import type { DoctorOptions } from './types/context.js';

const program = new Command();

program
  .name('devdoc-cli')
  .description('🩺 Cross-platform CLI that diagnoses why a repository won\'t run and guides fixes')
  .version(VERSION);

const runDoctor = async (options: DoctorOptions) => {
  try {
    const cwd = options.cwd ? path.resolve(options.cwd) : process.cwd();
    const engine = new DoctorEngine({ cwd });

    const normalizedOptions: DoctorOptions = {
      ...options,
      filterCategory: options.filterCategory || options.category,
      filterCheck: options.filterCheck || options.check,
      configPath: options.configPath || (options as any).config,
    };

    const report = await engine.run(normalizedOptions);

    const isMarkdown = Boolean(options.markdown || (options as any).md);
    let output = '';
    if (options.json) {
      output = JsonRenderer.render(report);
    } else if (isMarkdown) {
      output = MarkdownRenderer.render(report);
    } else {
      output = TerminalRenderer.render(report, options.verbose);
    }

    if (options.outputFile) {
      const outPath = path.resolve(cwd, options.outputFile);
      await fs.writeFile(outPath, output, 'utf8');
      if (!options.json) {
        console.log(pc.green(`✔ Diagnostic report saved to: ${outPath}`));
      }
    } else {
      console.log(output);
    }

    process.exit(report.exitCode);
  } catch (err: any) {
    console.error(pc.red(`\n✖ Fatal error during diagnosis: ${err.message}`));
    if (process.env.DEBUG) console.error(err.stack);
    process.exit(2);
  }
};

program
  .command('doctor', { isDefault: true })
  .description('Diagnose current repository and machine dev environment')
  .option('-c, --cwd <path>', 'Target directory to inspect (default: current directory)')
  .option('--config <path>', 'Custom path to .doctorrc or doctor.config.json')
  .option('--json', 'Output machine-readable JSON report')
  .option('--markdown', 'Output GitHub-flavored Markdown report')
  .option('--md', 'Alias for --markdown')
  .option('-o, --output-file <file>', 'Save output report directly to file')
  .option('--category <category>', 'Filter checks by category (node, java, android, git, docker, python, environment)')
  .option('--check <id>', 'Run only a specific check ID')
  .option('--allow-custom-checks', 'Allow running custom shell commands defined in repository .doctorrc')
  .option('-v, --verbose', 'Include skipped checks and verbose details')
  .action(async (opts) => {
    await runDoctor(opts);
  });

program
  .command('fix')
  .description('Interactive guided remediation for diagnosed problems')
  .option('-c, --cwd <path>', 'Target directory to inspect (default: current directory)')
  .option('--config <path>', 'Custom path to .doctorrc or doctor.config.json')
  .option('--allow-custom-checks', 'Allow running custom shell commands defined in repository .doctorrc')
  .option('--dry-run', 'Preview fixes without making changes')
  .option('-y, --yes', 'Automatically confirm and apply safe fixes')
  .action(async (opts) => {
    try {
      const cwd = opts.cwd ? path.resolve(opts.cwd) : process.cwd();
      const platform = getPlatformAdapter();
      const project = await ProjectDetector.detect(cwd, platform);
      const config = await ConfigLoader.load(cwd, platform, opts.config);

      const context = {
        cwd,
        platform,
        project,
        config,
        options: {
          ...opts,
          fix: true,
        },
      };

      const engine = new DoctorEngine({ cwd });
      const report = await engine.run(context.options);

      const fixRunner = new FixRunner();
      await fixRunner.run(context, report);

      // Re-run diagnostic check summary after fix
      if (!opts.dryRun) {
        console.log(pc.cyan('🔄 Re-running diagnostic checks to verify fixes...\n'));
        const postReport = await engine.run(context.options);
        console.log(TerminalRenderer.render(postReport, false));
        process.exit(postReport.exitCode);
      } else {
        process.exit(0);
      }
    } catch (err: any) {
      console.error(pc.red(`\n✖ Fatal error during fix execution: ${err.message}`));
      process.exit(2);
    }
  });

program
  .command('init')
  .description('Create a sample .doctorrc configuration file in the project')
  .option('-c, --cwd <path>', 'Target directory')
  .action(async (opts) => {
    const cwd = opts.cwd ? path.resolve(opts.cwd) : process.cwd();
    const configPath = path.join(cwd, '.doctorrc');

    const sampleConfig = {
      requiredTools: ['node', 'git'],
      ignoreChecks: [],
      envFile: '.env',
      envExample: '.env.example',
      customChecks: [
        {
          id: 'custom.port_available',
          name: 'Port 3000 Availability',
          severity: 'warn',
          description: 'Ensure port 3000 is not blocked by a leftover zombie process',
          explanation: 'Development server runs on port 3000 by default.',
        },
      ],
    };

    try {
      await fs.writeFile(configPath, JSON.stringify(sampleConfig, null, 2), 'utf8');
      console.log(pc.green(`✔ Created sample configuration at: ${configPath}`));
    } catch (err: any) {
      console.error(pc.red(`✖ Failed to write .doctorrc: ${err.message}`));
      process.exit(1);
    }
  });

program.parse(process.argv);
