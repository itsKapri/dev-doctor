import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const gitLineEndingsCheck: CheckDefinition = {
  id: 'git.line_endings',
  name: 'Git Line Endings Configuration',
  category: 'git',
  severity: 'warn',
  isApplicable: async (ctx: DoctorContext) => ctx.project.isGitRepo && Boolean(await ctx.platform.which('git')),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();

    // Check if .gitattributes exists in repo
    const hasGitAttributes = await ctx.platform.fileExists(`${ctx.cwd}/.gitattributes`);
    if (hasGitAttributes) {
      return {
        id: 'git.line_endings',
        name: 'Git Line Endings Configuration',
        category: 'git',
        status: 'pass',
        severity: 'warn',
        message: 'Repository defines .gitattributes for explicit line-ending handling',
        explanation: '.gitattributes ensures consistent LF line endings across Windows, macOS, and Linux.',
        detectedValue: '.gitattributes file present',
        durationMs: Date.now() - startTime,
      };
    }

    // Otherwise check core.autocrlf setting
    const crlfRes = await ctx.platform.exec('git config --get core.autocrlf', [], { cwd: ctx.cwd });
    const autocrlf = crlfRes.stdout.trim().toLowerCase();

    if (ctx.platform.isWindows && autocrlf !== 'true') {
      return {
        id: 'git.line_endings',
        name: 'Git Line Endings Configuration',
        category: 'git',
        status: 'warn',
        severity: 'warn',
        message: `core.autocrlf is '${autocrlf || 'unset'}' on Windows and no .gitattributes found`,
        explanation:
          'On Windows, without core.autocrlf=true or a .gitattributes file, shell scripts and Docker entrypoints can be checked out with Windows CRLF line endings, causing "\\r: command not found" errors when executed in Linux/Docker containers.',
        detectedValue: `core.autocrlf=${autocrlf || 'unset'}`,
        expectedValue: 'core.autocrlf=true or .gitattributes file',
        fix: {
          id: 'configure-autocrlf',
          title: 'Enable core.autocrlf or create .gitattributes',
          description: 'Set core.autocrlf=true in Git to automatically convert CRLF on checkout and LF on commit',
          command: 'git config --global core.autocrlf true',
          manualInstructions: [
            'Option A: Run "git config --global core.autocrlf true"',
            'Option B: Add a .gitattributes file with "* text=auto eol=lf" in the repo root',
          ],
          risk: 'safe',
        },
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'git.line_endings',
      name: 'Git Line Endings Configuration',
      category: 'git',
      status: 'pass',
      severity: 'warn',
      message: `Line endings configured (core.autocrlf=${autocrlf || 'input/false'})`,
      explanation: 'Git line-ending setting is appropriate for this platform.',
      detectedValue: `core.autocrlf=${autocrlf || 'default'}`,
      durationMs: Date.now() - startTime,
    };
  },
};
