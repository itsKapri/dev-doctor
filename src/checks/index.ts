import type { CheckDefinition } from '../types/check.js';
import type { DoctorConfig } from '../types/context.js';

// Node checks
import { nodeInstalledCheck } from './node/node-installed.js';
import { nodeVersionCheck } from './node/node-version.js';
import { packageManagerCheck } from './node/package-manager.js';
import { lockfileConflictCheck } from './node/lockfile-conflict.js';

// Java checks
import { javaInstalledCheck } from './java/java-installed.js';
import { javaVersionCheck } from './java/java-version.js';
import { javaHomeCheck } from './java/java-home.js';

// Android checks
import { androidSdkCheck } from './android/android-sdk.js';
import { androidPathCheck } from './android/android-path.js';

// Git checks
import { gitInstalledCheck } from './git/git-installed.js';
import { gitConfigCheck } from './git/git-config.js';
import { gitLineEndingsCheck } from './git/git-line-endings.js';

// Docker checks
import { dockerInstalledCheck } from './docker/docker-installed.js';
import { dockerDaemonCheck } from './docker/docker-daemon.js';

// Python checks
import { pythonCheck } from './python/python-check.js';

// Environment checks
import { envMissingCheck } from './env/env-missing.js';
import { envGitIgnoredCheck } from './env/env-git-ignored.js';

// Custom checks
import { createCustomCheck } from './custom/custom-runner.js';

export const BUILTIN_CHECKS: CheckDefinition[] = [
  // Git
  gitInstalledCheck,
  gitConfigCheck,
  gitLineEndingsCheck,

  // Node & Package Managers
  nodeInstalledCheck,
  nodeVersionCheck,
  packageManagerCheck,
  lockfileConflictCheck,

  // Environment & Secrets
  envMissingCheck,
  envGitIgnoredCheck,

  // Java & Android
  javaInstalledCheck,
  javaVersionCheck,
  javaHomeCheck,
  androidSdkCheck,
  androidPathCheck,

  // Docker
  dockerInstalledCheck,
  dockerDaemonCheck,

  // Python
  pythonCheck,
];

export function getAllChecks(config?: DoctorConfig): CheckDefinition[] {
  const checks = [...BUILTIN_CHECKS];

  // Add custom checks defined in .doctorrc
  if (config?.customChecks) {
    for (const custom of config.customChecks) {
      checks.push(createCustomCheck(custom));
    }
  }

  // Filter out ignored checks
  if (config?.ignoreChecks && config.ignoreChecks.length > 0) {
    const ignoredSet = new Set(config.ignoreChecks);
    return checks.filter((c) => !ignoredSet.has(c.id));
  }

  return checks;
}
