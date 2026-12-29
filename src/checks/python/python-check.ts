import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const pythonCheck: CheckDefinition = {
  id: 'python.runtime',
  name: 'Python Runtime & Virtualenv',
  category: 'python',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) =>
    ctx.project.hasPython || (ctx.config.requiredTools?.includes('python') ?? false),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    let pythonBin = await ctx.platform.which('python3');
    if (!pythonBin) {
      pythonBin = await ctx.platform.which('python');
    }

    if (!pythonBin) {
      return {
        id: 'python.runtime',
        name: 'Python Runtime & Virtualenv',
        category: 'python',
        status: 'fail',
        severity: 'fail',
        message: 'Python is not installed or not in PATH',
        explanation:
          'This repository contains Python project definitions (requirements.txt, pyproject.toml, or Pipfile). You need Python 3 to run the scripts or install packages.',
        detectedValue: 'Not installed',
        expectedValue: 'Python >= 3.9',
        fix: {
          id: 'install-python',
          title: 'Install Python 3',
          description: 'Install Python via official package or pyenv',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'Run: winget install Python.Python.3.12 (or download from python.org)'
              : ctx.platform.isMac
              ? 'Run: brew install python@3.12'
              : 'Run: sudo apt install python3 python3-pip python3-venv',
          ],
          suggestedVersionManager: ctx.platform.isWindows ? 'winget' : ctx.platform.isMac ? 'brew' : 'apt',
          risk: 'safe',
        },
        docsUrl: 'https://www.python.org/downloads/',
        durationMs: Date.now() - startTime,
      };
    }

    const verRes = await ctx.platform.exec(`${pythonBin} --version`);
    const verOutput = verRes.stdout.trim() || verRes.stderr.trim();

    // Check virtualenv
    const inVenv = Boolean(ctx.platform.getEnv('VIRTUAL_ENV') || ctx.platform.getEnv('CONDA_DEFAULT_ENV'));
    const venvMsg = inVenv ? ' (active virtualenv detected)' : '';

    return {
      id: 'python.runtime',
      name: 'Python Runtime & Virtualenv',
      category: 'python',
      status: 'pass',
      severity: 'fail',
      message: `${verOutput} installed at ${ctx.platform.normalizePath(pythonBin)}${venvMsg}`,
      explanation: 'Python runtime is available.',
      detectedValue: verOutput,
      durationMs: Date.now() - startTime,
    };
  },
};
