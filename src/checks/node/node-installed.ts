import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const nodeInstalledCheck: CheckDefinition = {
  id: 'node.installed',
  name: 'Node.js Runtime Installed',
  category: 'node',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) => ctx.project.hasNode || (ctx.config.requiredTools?.includes('node') ?? true),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const nodePath = await ctx.platform.which('node');

    if (!nodePath) {
      return {
        id: 'node.installed',
        name: 'Node.js Runtime Installed',
        category: 'node',
        status: 'fail',
        severity: 'fail',
        message: 'Node.js is not installed or not in your system PATH',
        explanation:
          'This repository requires Node.js to execute JavaScript/TypeScript and install dependencies. Without Node.js, you cannot run scripts or start dev servers.',
        detectedValue: 'Not installed',
        expectedValue: 'Node.js >=18.0.0',
        fix: {
          id: 'install-node',
          title: 'Install Node.js via Version Manager',
          description: 'Install Node.js using fnm (Fast Node Manager) or nvm',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'Install fnm with: winget install Schniz.fnm\nThen run: fnm install --lts'
              : 'Install fnm with: curl -fsSL https://fnm.vercel.app/install | bash\nThen run: fnm install --lts',
            'Alternatively, download the LTS installer from https://nodejs.org',
          ],
          suggestedVersionManager: 'fnm',
          risk: 'safe',
        },
        docsUrl: 'https://nodejs.org/en/download',
        durationMs: Date.now() - startTime,
      };
    }

    const versionRes = await ctx.platform.exec('node -v');
    const version = versionRes.stdout.trim();

    return {
      id: 'node.installed',
      name: 'Node.js Runtime Installed',
      category: 'node',
      status: 'pass',
      severity: 'fail',
      message: `Node.js is installed (${version}) at ${ctx.platform.normalizePath(nodePath)}`,
      explanation: 'Node.js executable is present and responsive on your system PATH.',
      detectedValue: version,
      durationMs: Date.now() - startTime,
    };
  },
};
