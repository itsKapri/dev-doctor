import semver from 'semver';
import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';
import { VersionParser } from '../../project/version-parser.js';

export const packageManagerCheck: CheckDefinition = {
  id: 'node.package_manager',
  name: 'Package Manager & Corepack',
  category: 'node',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) => ctx.project.hasNode,
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const pm = VersionParser.extractPackageManager(ctx.project.packageJson);

    // Determine target package manager from package.json or lockfiles
    let targetPM: 'npm' | 'yarn' | 'pnpm' | 'bun' = 'npm';
    if (pm) {
      targetPM = pm.name;
    } else if (ctx.project.lockfiles.length > 0) {
      targetPM = ctx.project.lockfiles[0].type;
    }

    const binPath = await ctx.platform.which(targetPM);

    if (!binPath) {
      // Package manager not found!
      const canCorepack = targetPM === 'pnpm' || targetPM === 'yarn';
      return {
        id: 'node.package_manager',
        name: 'Package Manager & Corepack',
        category: 'node',
        status: 'fail',
        severity: 'fail',
        message: `Required package manager '${targetPM}' is not installed`,
        explanation:
          `The repository uses ${targetPM} for managing dependencies (detected via ${pm ? pm.expectedVersion?.source : 'lockfile'}), but '${targetPM}' is not available on your PATH. Installing packages with the wrong tool (e.g. using npm instead of ${targetPM}) will break the lockfile and cause missing dependencies.`,
        detectedValue: 'Not installed',
        expectedValue: targetPM,
        fix: {
          id: `install-${targetPM}`,
          title: canCorepack ? `Enable ${targetPM} via Corepack` : `Install ${targetPM}`,
          description: canCorepack
            ? 'Corepack is bundled with Node.js and manages Yarn/pnpm automatically without global npm packages.'
            : `Install ${targetPM} globally or via official installer`,
          command: canCorepack ? 'corepack enable' : `npm install -g ${targetPM}`,
          manualInstructions: [
            canCorepack
              ? 'Run: corepack enable\n(You might need administrative/sudo privileges on some systems)'
              : `Run: npm install -g ${targetPM}`,
          ],
          suggestedVersionManager: canCorepack ? 'corepack' : undefined,
          risk: 'safe',
        },
        docsUrl: canCorepack ? 'https://nodejs.org/api/corepack.html' : undefined,
        durationMs: Date.now() - startTime,
      };
    }

    // Binary exists, check version if specified
    const verRes = await ctx.platform.exec(`${targetPM} --version`);
    const installedVer = verRes.stdout.trim().replace(/^v/, '');

    if (pm?.expectedVersion) {
      const satisfies = VersionParser.satisfies(installedVer, pm.expectedVersion);
      if (!satisfies) {
        return {
          id: 'node.package_manager',
          name: 'Package Manager & Corepack',
          category: 'node',
          status: 'warn',
          severity: 'warn',
          message: `${targetPM} version mismatch: installed v${installedVer}, expected ${pm.expectedVersion.raw}`,
          explanation:
            `The project specifies ${targetPM}@${pm.expectedVersion.raw} in ${pm.expectedVersion.source}, but you have v${installedVer} installed. This may result in lockfile format divergence.`,
          detectedValue: `v${installedVer}`,
          expectedValue: pm.expectedVersion.raw,
          fix: {
            id: `update-${targetPM}`,
            title: `Activate ${targetPM}@${pm.expectedVersion.raw} with Corepack`,
            description: 'Corepack will pin and activate the exact version for this repository',
            command: `corepack prepare ${targetPM}@${pm.expectedVersion.raw} --activate`,
            manualInstructions: [`Run: corepack prepare ${targetPM}@${pm.expectedVersion.raw} --activate`],
            risk: 'safe',
          },
          durationMs: Date.now() - startTime,
        };
      }
    }

    return {
      id: 'node.package_manager',
      name: 'Package Manager & Corepack',
      category: 'node',
      status: 'pass',
      severity: 'fail',
      message: `${targetPM} is installed (v${installedVer}) at ${ctx.platform.normalizePath(binPath)}`,
      explanation: `The required package manager (${targetPM}) is properly installed and matches project expectations.`,
      detectedValue: `${targetPM} v${installedVer}`,
      durationMs: Date.now() - startTime,
    };
  },
};
