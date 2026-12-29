import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const envGitIgnoredCheck: CheckDefinition = {
  id: 'env.git_ignored',
  name: 'Secret Leak Protection (.env in .gitignore)',
  category: 'environment',
  severity: 'fail',
  isApplicable: async (ctx: DoctorContext) =>
    ctx.project.isGitRepo && Boolean(ctx.project.envPath || (await ctx.platform.fileExists(`${ctx.cwd}/.env`))),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();

    // Check if .env is tracked in git index
    const trackedRes = await ctx.platform.exec('git ls-files .env', [], { cwd: ctx.cwd });
    const isTracked = trackedRes.stdout.trim() === '.env';

    if (isTracked) {
      return {
        id: 'env.git_ignored',
        name: 'Secret Leak Protection (.env in .gitignore)',
        category: 'environment',
        status: 'fail',
        severity: 'fail',
        message: 'CRITICAL SECURITY RISK: .env file is tracked in git!',
        explanation:
          'Your .env file is committed or staged in Git. This will leak confidential API keys, database credentials, and secrets to your version control repository.',
        detectedValue: '.env is tracked by Git',
        expectedValue: '.env ignored in .gitignore',
        fix: {
          id: 'untrack-env-file',
          title: 'Untrack .env and add to .gitignore',
          description: 'Remove .env from Git tracking while preserving local file on disk',
          command: 'git rm --cached .env && echo .env >> .gitignore',
          manualInstructions: [
            '1. Run: git rm --cached .env',
            '2. Add ".env" to your .gitignore file',
            '3. Commit the .gitignore update',
          ],
          risk: 'moderate',
        },
        durationMs: Date.now() - startTime,
      };
    }

    // Check if .env is properly ignored
    const ignoreRes = await ctx.platform.exec('git check-ignore .env', [], { cwd: ctx.cwd });
    const isIgnored = ignoreRes.exitCode === 0;

    if (!isIgnored) {
      return {
        id: 'env.git_ignored',
        name: 'Secret Leak Protection (.env in .gitignore)',
        category: 'environment',
        status: 'warn',
        severity: 'warn',
        message: '.env exists but is not listed in .gitignore',
        explanation:
          'While .env is not currently tracked by Git, it is not listed in .gitignore. You risk accidentally staging and committing secrets in future commits.',
        detectedValue: '.env not ignored',
        expectedValue: '.env listed in .gitignore',
        fix: {
          id: 'add-env-to-gitignore',
          title: 'Add .env to .gitignore',
          description: 'Append .env to .gitignore so it cannot be accidentally committed',
          command: ctx.platform.isWindows
            ? 'Add-Content -Path .gitignore -Value "`n.env"'
            : 'echo "\n.env" >> .gitignore',
          manualInstructions: ['Add ".env" to your .gitignore file'],
          risk: 'safe',
          execute: async (context: DoctorContext) => {
            const gitignorePath = `${context.cwd}/.gitignore`;
            const current = (await context.platform.readFile(gitignorePath)) || '';
            const updated = current.endsWith('\n') ? `${current}.env\n` : `${current}\n.env\n`;
            await context.platform.writeFile(gitignorePath, updated);
            return { success: true, message: 'Added .env to .gitignore' };
          },
        },
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'env.git_ignored',
      name: 'Secret Leak Protection (.env in .gitignore)',
      category: 'environment',
      status: 'pass',
      severity: 'fail',
      message: '.env is properly excluded by .gitignore',
      explanation: 'Sensitive environment files are correctly ignored by Git.',
      detectedValue: 'Ignored',
      durationMs: Date.now() - startTime,
    };
  },
};
