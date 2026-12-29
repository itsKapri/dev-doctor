import semver from 'semver';
import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';
import { VersionParser } from '../../project/version-parser.js';

export const nodeVersionCheck: CheckDefinition = {
  id: 'node.version',
  name: 'Node.js Version Compatibility',
  category: 'node',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) => ctx.project.hasNode,
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const versionRes = await ctx.platform.exec('node -v');
    if (versionRes.exitCode !== 0) {
      return {
        id: 'node.version',
        name: 'Node.js Version Compatibility',
        category: 'node',
        status: 'skip',
        severity: 'fail',
        message: 'Skipped: Node.js is not installed or unreachable',
        explanation: 'Cannot check Node.js version because Node.js is not available.',
        durationMs: Date.now() - startTime,
      };
    }

    const currentVersion = versionRes.stdout.trim().replace(/^v/, '');
    const expected = ctx.project.expectedNodeVersion;

    if (!expected) {
      return {
        id: 'node.version',
        name: 'Node.js Version Compatibility',
        category: 'node',
        status: 'pass',
        severity: 'warn',
        message: `Node.js v${currentVersion} (no specific version constraint found in repo)`,
        explanation: 'No .nvmrc, .node-version, or package.json engines.node constraint was found in this project.',
        detectedValue: `v${currentVersion}`,
        durationMs: Date.now() - startTime,
      };
    }

    const satisfies = VersionParser.satisfies(currentVersion, expected);

    if (satisfies) {
      return {
        id: 'node.version',
        name: 'Node.js Version Compatibility',
        category: 'node',
        status: 'pass',
        severity: 'fail',
        message: `Node.js v${currentVersion} satisfies ${expected.source} (${expected.raw})`,
        explanation: `Your installed Node version (${currentVersion}) meets the repository requirement (${expected.raw}).`,
        detectedValue: `v${currentVersion}`,
        expectedValue: `${expected.raw} (via ${expected.source})`,
        durationMs: Date.now() - startTime,
      };
    }

    // Version mismatch!
    const fnmPath = await ctx.platform.which('fnm');
    const nvmPath = await ctx.platform.which('nvm');
    const voltaPath = await ctx.platform.which('volta');

    let suggestedVm: 'fnm' | 'nvm' | 'volta' = 'fnm';
    let fixCmd: string | undefined;

    if (fnmPath) {
      suggestedVm = 'fnm';
      fixCmd = `fnm use ${expected.raw} --install-if-missing`;
    } else if (voltaPath) {
      suggestedVm = 'volta';
      fixCmd = `volta install node@${expected.raw}`;
    } else if (nvmPath) {
      suggestedVm = 'nvm';
      fixCmd = `nvm install ${expected.raw} && nvm use ${expected.raw}`;
    }

    return {
      id: 'node.version',
      name: 'Node.js Version Compatibility',
      category: 'node',
      status: 'fail',
      severity: 'fail',
      message: `Node.js version mismatch: installed v${currentVersion}, but project expects ${expected.raw} (${expected.source})`,
      explanation:
        `This repository expects Node.js version ${expected.raw} (defined in ${expected.source}), but your machine has Node.js v${currentVersion} active. Running with the wrong Node version can cause build errors, subtle API incompatibility, or syntax failures.`,
      evidence: [
        `Repository configuration specifies Node.js ${expected.raw} via ${expected.source}`,
        `System PATH resolves 'node' executable to active version v${currentVersion}`,
        `SemVer evaluation confirmed v${currentVersion} does not satisfy constraint ${expected.raw}`,
      ],
      confidence: 'high',
      safetyGuarantee: 'No changes have been made to your system.',
      detectedValue: `v${currentVersion}`,
      expectedValue: `${expected.raw} (from ${expected.source})`,
      fix: {
        id: 'switch-node-version',
        title: `Switch Node.js to ${expected.raw}`,
        description: `Use a version manager (${suggestedVm}) to switch to the required Node version without touching global system files`,
        command: fixCmd,
        manualInstructions: [
          `Using fnm: fnm use ${expected.raw} --install-if-missing`,
          `Using nvm: nvm install ${expected.raw} && nvm use ${expected.raw}`,
          `Using volta: volta install node@${expected.raw}`,
        ],
        suggestedVersionManager: suggestedVm,
        risk: 'safe',
      },
      docsUrl: 'https://github.com/nvm-sh/nvm or https://github.com/Schniz/fnm',
      durationMs: Date.now() - startTime,
    };
  },
};
