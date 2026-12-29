import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const gitConfigCheck: CheckDefinition = {
  id: 'git.user_config',
  name: 'Git User Identity Config',
  category: 'git',
  severity: 'warn',
  isApplicable: async (ctx: DoctorContext) =>
    ctx.project.isGitRepo && Boolean(await ctx.platform.which('git')),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();

    const nameRes = await ctx.platform.exec('git config --get user.name', [], { cwd: ctx.cwd });
    const emailRes = await ctx.platform.exec('git config --get user.email', [], { cwd: ctx.cwd });

    const userName = nameRes.stdout.trim();
    const userEmail = emailRes.stdout.trim();

    const missingFields: string[] = [];
    if (!userName) missingFields.push('user.name');
    if (!userEmail) missingFields.push('user.email');

    if (missingFields.length > 0) {
      return {
        id: 'git.user_config',
        name: 'Git User Identity Config',
        category: 'git',
        status: 'warn',
        severity: 'warn',
        message: `Git identity is incomplete (missing: ${missingFields.join(', ')})`,
        explanation:
          'When you create git commits or merge branches, Git requires an author name and email. If missing, commit attempts will error out with "Please tell me who you are".',
        detectedValue: `name: ${userName || '[NOT SET]'}, email: ${userEmail || '[NOT SET]'}`,
        expectedValue: 'Configured user.name and user.email',
        fix: {
          id: 'configure-git-user',
          title: 'Configure Git identity',
          description: 'Set your name and email in global Git configuration',
          manualInstructions: [
            'Run: git config --global user.name "Your Full Name"',
            'Run: git config --global user.email "your.email@example.com"',
          ],
          risk: 'safe',
        },
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'git.user_config',
      name: 'Git User Identity Config',
      category: 'git',
      status: 'pass',
      severity: 'warn',
      message: `Git identity is configured (${userName} <${userEmail}>)`,
      explanation: 'Git user.name and user.email are properly configured.',
      detectedValue: `${userName} <${userEmail}>`,
      durationMs: Date.now() - startTime,
    };
  },
};
