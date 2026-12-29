import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const dockerInstalledCheck: CheckDefinition = {
  id: 'docker.installed',
  name: 'Docker CLI Installed',
  category: 'docker',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) =>
    ctx.project.hasDocker || (ctx.config.requiredTools?.includes('docker') ?? false),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const dockerPath = await ctx.platform.which('docker');

    if (!dockerPath) {
      return {
        id: 'docker.installed',
        name: 'Docker CLI Installed',
        category: 'docker',
        status: 'fail',
        severity: 'fail',
        message: 'Docker is not installed or not in PATH',
        explanation:
          'This repository contains Docker or container definitions (Dockerfile / docker-compose.yml / .devcontainer). Running or testing local services requires Docker.',
        detectedValue: 'Not installed',
        expectedValue: 'Docker CLI',
        fix: {
          id: 'install-docker',
          title: 'Install Docker Desktop or Docker Engine',
          description: 'Install Docker for your operating system',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'Download Docker Desktop for Windows: https://docs.docker.com/desktop/setup/install/windows-install/ (or winget install Docker.DockerDesktop)'
              : ctx.platform.isMac
              ? 'Download Docker Desktop for Mac: https://docs.docker.com/desktop/setup/install/mac-install/ (or brew install --cask docker)'
              : 'Install Docker Engine on Linux: https://docs.docker.com/engine/install/',
          ],
          risk: 'moderate',
        },
        docsUrl: 'https://docs.docker.com/get-docker/',
        durationMs: Date.now() - startTime,
      };
    }

    const versionRes = await ctx.platform.exec('docker --version');
    const versionOutput = versionRes.stdout.trim() || 'Docker CLI installed';

    return {
      id: 'docker.installed',
      name: 'Docker CLI Installed',
      category: 'docker',
      status: 'pass',
      severity: 'fail',
      message: `${versionOutput} at ${ctx.platform.normalizePath(dockerPath)}`,
      explanation: 'Docker CLI executable is available on your system.',
      detectedValue: versionOutput,
      durationMs: Date.now() - startTime,
    };
  },
};
