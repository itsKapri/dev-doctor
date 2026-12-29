import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const javaInstalledCheck: CheckDefinition = {
  id: 'java.installed',
  name: 'Java / JDK Installed',
  category: 'java',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) =>
    ctx.project.hasJava || (ctx.config.requiredTools?.includes('java') ?? false),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const javaPath = await ctx.platform.which('java');

    if (!javaPath) {
      return {
        id: 'java.installed',
        name: 'Java / JDK Installed',
        category: 'java',
        status: 'fail',
        severity: 'fail',
        message: 'Java runtime (JDK) is not installed or not in PATH',
        explanation:
          'This repository uses Java or Gradle/Maven/Android, which requires a Java Development Kit (JDK). Without Java, compilation, build tasks, and tests cannot run.',
        detectedValue: 'Not installed',
        expectedValue: 'JDK (Java 17 or 21 recommended)',
        fix: {
          id: 'install-java',
          title: 'Install Java JDK via SDKMAN or Package Manager',
          description: 'SDKMAN or your OS package manager provides easy JDK management without messing up system paths',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'Using winget: winget install EclipseAdoptium.Temurin.17.JDK\nOr install SDKMAN via WSL/Git Bash: curl -s "https://get.sdkman.io" | bash'
              : 'Using SDKMAN: curl -s "https://get.sdkman.io" | bash && sdk install java 17-tem',
            'Download directly: https://adoptium.net',
          ],
          suggestedVersionManager: 'sdkman',
          risk: 'safe',
        },
        docsUrl: 'https://adoptium.net/temurin/releases/',
        durationMs: Date.now() - startTime,
      };
    }

    const versionRes = await ctx.platform.exec('java -version');
    const versionOutput = (versionRes.stderr || versionRes.stdout).split(/\r?\n/)[0] || 'Java installed';

    return {
      id: 'java.installed',
      name: 'Java / JDK Installed',
      category: 'java',
      status: 'pass',
      severity: 'fail',
      message: `Java is installed (${versionOutput}) at ${ctx.platform.normalizePath(javaPath)}`,
      explanation: 'Java runtime executable is present on your system PATH.',
      detectedValue: versionOutput,
      durationMs: Date.now() - startTime,
    };
  },
};
