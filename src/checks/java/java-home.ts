import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const javaHomeCheck: CheckDefinition = {
  id: 'java.home',
  name: 'JAVA_HOME Environment Variable',
  category: 'java',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) => ctx.project.hasJava,
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const javaHome = ctx.platform.getEnv('JAVA_HOME');

    if (!javaHome) {
      // Look if java binary exists to suggest the right path
      const whichJava = await ctx.platform.which('java');
      let suggestedPath = '';
      if (ctx.platform.isMac) {
        const macHomeRes = await ctx.platform.exec('/usr/libexec/java_home');
        if (macHomeRes.exitCode === 0) suggestedPath = macHomeRes.stdout.trim();
      }

      return {
        id: 'java.home',
        name: 'JAVA_HOME Environment Variable',
        category: 'java',
        status: 'fail',
        severity: 'fail',
        message: 'JAVA_HOME is not set',
        explanation:
          'Many build tools (like Gradle, Maven, and Android build scripts) require the JAVA_HOME environment variable to locate the JDK installation directory, even if java is on PATH.',
        detectedValue: 'Not set',
        expectedValue: 'Valid JDK root directory',
        fix: {
          id: 'set-java-home',
          title: 'Set the JAVA_HOME environment variable',
          description: 'Define JAVA_HOME in your environment profile or system settings',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'On Windows: Run [System.Environment]::SetEnvironmentVariable("JAVA_HOME", "<path-to-jdk>", "User") in PowerShell, or set it via System Properties > Environment Variables'
              : ctx.platform.isMac
              ? `On macOS: Add this to ~/.zshrc:\nexport JAVA_HOME=$(/usr/libexec/java_home)`
              : 'On Linux: Add to ~/.bashrc or ~/.zshrc:\nexport JAVA_HOME="/usr/lib/jvm/java-17-openjdk"',
            suggestedPath ? `Detected JDK path: ${suggestedPath}` : '',
          ].filter(Boolean),
          risk: 'moderate',
        },
        durationMs: Date.now() - startTime,
      };
    }

    // JAVA_HOME is set, verify directory exists
    const exists = await ctx.platform.fileExists(javaHome);
    if (!exists) {
      return {
        id: 'java.home',
        name: 'JAVA_HOME Environment Variable',
        category: 'java',
        status: 'fail',
        severity: 'fail',
        message: `JAVA_HOME points to a non-existent path: ${ctx.platform.normalizePath(javaHome)}`,
        explanation:
          `The JAVA_HOME environment variable is currently set to '${javaHome}', but that directory does not exist on your computer. This happens when a previous JDK version was updated or uninstalled.`,
        detectedValue: javaHome,
        expectedValue: 'Existing JDK directory',
        fix: {
          id: 'fix-invalid-java-home',
          title: 'Update JAVA_HOME to a valid JDK path',
          description: 'Reconfigure JAVA_HOME to point to your currently installed JDK directory',
          manualInstructions: ['Verify where your active JDK is installed and update JAVA_HOME accordingly.'],
          risk: 'moderate',
        },
        durationMs: Date.now() - startTime,
      };
    }

    // Check if bin/java or bin\java.exe exists inside JAVA_HOME
    const javaBinPath = ctx.platform.isWindows
      ? `${javaHome}\\bin\\java.exe`
      : `${javaHome}/bin/java`;
    const binExists = await ctx.platform.fileExists(javaBinPath);

    if (!binExists) {
      return {
        id: 'java.home',
        name: 'JAVA_HOME Environment Variable',
        category: 'java',
        status: 'warn',
        severity: 'warn',
        message: `JAVA_HOME directory exists but no java executable found at ${ctx.platform.normalizePath(javaBinPath)}`,
        explanation:
          'JAVA_HOME might be pointing to a JRE or an incomplete JDK folder missing bin/java.',
        detectedValue: javaHome,
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'java.home',
      name: 'JAVA_HOME Environment Variable',
      category: 'java',
      status: 'pass',
      severity: 'fail',
      message: `JAVA_HOME is valid: ${ctx.platform.normalizePath(javaHome)}`,
      explanation: 'JAVA_HOME points to a valid JDK containing bin/java.',
      detectedValue: javaHome,
      durationMs: Date.now() - startTime,
    };
  },
};
