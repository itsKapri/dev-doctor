import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';
import { LockfileDetector } from '../../project/lockfile.js';

export const lockfileConflictCheck: CheckDefinition = {
  id: 'node.lockfile_conflict',
  name: 'Lockfile Integrity & Conflict',
  category: 'node',
  severity: 'warn',
  isApplicable: (ctx: DoctorContext) => ctx.project.hasNode && ctx.project.lockfiles.length > 0,
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const conflict = LockfileDetector.getConflicts(ctx.project.lockfiles);

    if (conflict.hasConflict) {
      // Determine canonical lockfile if packageManager field exists
      const pmField = ctx.project.packageManagerField;
      let canonical = 'the lockfile matching your primary package manager';
      let deleteTargets = conflict.files;

      if (pmField) {
        if (pmField.startsWith('pnpm')) {
          canonical = 'pnpm-lock.yaml';
          deleteTargets = conflict.files.filter((f) => f !== 'pnpm-lock.yaml');
        } else if (pmField.startsWith('yarn')) {
          canonical = 'yarn.lock';
          deleteTargets = conflict.files.filter((f) => f !== 'yarn.lock');
        } else if (pmField.startsWith('npm')) {
          canonical = 'package-lock.json';
          deleteTargets = conflict.files.filter((f) => f !== 'package-lock.json');
        }
      }

      return {
        id: 'node.lockfile_conflict',
        name: 'Lockfile Integrity & Conflict',
        category: 'node',
        status: 'warn',
        severity: 'warn',
        message: `Multiple conflicting lockfiles detected: ${conflict.files.join(', ')}`,
        explanation:
          `Your project contains multiple lockfiles from different package managers (${conflict.types.join(', ')}). This causes non-deterministic installs, where developers on the same team end up with different dependency trees depending on whether they ran 'npm install', 'yarn', or 'pnpm'. You should keep only ${canonical} and remove redundant lockfiles.`,
        detectedValue: conflict.files.join(', '),
        expectedValue: 'Single canonical lockfile',
        fix: {
          id: 'clean-lockfiles',
          title: `Remove duplicate lockfiles (keep ${canonical})`,
          description: `Delete extraneous lockfiles (${deleteTargets.join(', ')}) to ensure deterministic builds`,
          manualInstructions: deleteTargets.map((file) => `Remove '${file}' from the repository root`),
          risk: 'moderate',
        },
        durationMs: Date.now() - startTime,
      };
    }

    const singleLockfile = ctx.project.lockfiles[0];
    return {
      id: 'node.lockfile_conflict',
      name: 'Lockfile Integrity & Conflict',
      category: 'node',
      status: 'pass',
      severity: 'warn',
      message: `Single consistent lockfile found: ${singleLockfile.name} (${singleLockfile.type})`,
      explanation: 'No conflicting lockfiles were detected in the project root.',
      detectedValue: singleLockfile.name,
      durationMs: Date.now() - startTime,
    };
  },
};
