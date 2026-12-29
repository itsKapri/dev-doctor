import semver from 'semver';
import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const gitInstalledCheck: CheckDefinition = {
  id: 'git.installed',
  name: 'Git VCS Installed',
  category: 'git',
  severity: 'fail',
  isApplicable: () => true, // Git is virtually universal
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const gitPath = await ctx.platform.which('git');

    if (!gitPath) {
      return {
        id: 'git.installed',
        name: 'Git VCS Installed',
        category: 'git',
        status: 'fail',
        severity: 'fail',
        message: 'Git is not installed or not in your system PATH',
        explanation:
          'Git is required to clone submodules, track revisions, run pre-commit hooks, and resolve dependencies from git URLs.',
        detectedValue: 'Not installed',
        expectedValue: 'Git >= 2.25.0',
        fix: {
          id: 'install-git',
          title: 'Install Git',
          description: 'Install Git version control system for your platform',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'Run: winget install Git.Git'
              : ctx.platform.isMac
              ? 'Run: brew install git or xcode-select --install'
              : 'Run: sudo apt-get install git (Debian/Ubuntu) or sudo dnf install git (Fedora)',
          ],
          suggestedVersionManager: ctx.platform.isWindows ? 'winget' : ctx.platform.isMac ? 'brew' : 'apt',
          risk: 'safe',
        },
        docsUrl: 'https://git-scm.com/downloads',
        durationMs: Date.now() - startTime,
      };
    }

    const versionRes = await ctx.platform.exec('git --version');
    const versionOutput = versionRes.stdout.trim();
    const versionMatch = versionOutput.match(/(\d+\.\d+\.\d+)/);
    const cleanVer = versionMatch ? versionMatch[1] : 'unknown';

    return {
      id: 'git.installed',
      name: 'Git VCS Installed',
      category: 'git',
      status: 'pass',
      severity: 'fail',
      message: `Git is installed (${versionOutput}) at ${ctx.platform.normalizePath(gitPath)}`,
      explanation: 'Git is installed and responsive.',
      detectedValue: cleanVer,
      durationMs: Date.now() - startTime,
    };
  },
};
