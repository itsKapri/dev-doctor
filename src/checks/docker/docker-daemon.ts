import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const dockerDaemonCheck: CheckDefinition = {
  id: 'docker.daemon',
  name: 'Docker Daemon Running',
  category: 'docker',
  severity: 'fail',
  isApplicable: async (ctx: DoctorContext) =>
    (ctx.project.hasDocker || (ctx.config.requiredTools?.includes('docker') ?? false)) &&
    Boolean(await ctx.platform.which('docker')),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const infoRes = await ctx.platform.exec('docker info', [], { timeoutMs: 8000 });

    if (infoRes.exitCode !== 0) {
      return {
        id: 'docker.daemon',
        name: 'Docker Daemon Running',
        category: 'docker',
        status: 'fail',
        severity: 'fail',
        message: 'Docker daemon is not running',
        explanation:
          'The Docker CLI is installed, but the background Docker service (dockerd or Docker Desktop) is not running. Commands like `docker-compose up` will fail with "Cannot connect to the Docker daemon".',
        detectedValue: 'Stopped / Unreachable',
        expectedValue: 'Docker daemon active',
        fix: {
          id: 'start-docker-daemon',
          title: 'Start Docker daemon / Docker Desktop',
          description: 'Launch the Docker background engine',
          manualInstructions: [
            ctx.platform.isWindows || ctx.platform.isMac
              ? 'Launch Docker Desktop from your applications menu or taskbar and wait for the engine to initialize'
              : 'Run: sudo systemctl start docker',
          ],
          risk: 'safe',
        },
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'docker.daemon',
      name: 'Docker Daemon Running',
      category: 'docker',
      status: 'pass',
      severity: 'fail',
      message: 'Docker daemon is active and responding to API calls',
      explanation: 'Docker engine is running and ready to manage containers.',
      detectedValue: 'Active',
      durationMs: Date.now() - startTime,
    };
  },
};
