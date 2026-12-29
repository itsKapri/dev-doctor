import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const androidPathCheck: CheckDefinition = {
  id: 'android.adb',
  name: 'Android Debug Bridge (adb) in PATH',
  category: 'android',
  severity: 'warn',
  isApplicable: (ctx: DoctorContext) =>
    ctx.project.hasAndroid || (ctx.config.requiredTools?.includes('android') ?? false),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const adbPath = await ctx.platform.which('adb');

    if (!adbPath) {
      return {
        id: 'android.adb',
        name: 'Android Debug Bridge (adb) in PATH',
        category: 'android',
        status: 'warn',
        severity: 'warn',
        message: 'adb is not in your system PATH',
        explanation:
          'While Gradle can build APKs without adb on PATH, you will not be able to run "adb devices", deploy apps to emulators or phones directly from terminal, or inspect logcat.',
        detectedValue: 'Not in PATH',
        expectedValue: 'adb in PATH',
        fix: {
          id: 'add-adb-to-path',
          title: 'Add Android platform-tools to PATH',
          description: 'Add $ANDROID_HOME/platform-tools to your system PATH environment variable',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'Add "%ANDROID_HOME%\\platform-tools" to your User or System PATH in Windows Environment Variables'
              : 'Add to ~/.zshrc or ~/.bashrc:\nexport PATH=$PATH:$ANDROID_HOME/platform-tools',
          ],
          risk: 'safe',
        },
        durationMs: Date.now() - startTime,
      };
    }

    const versionRes = await ctx.platform.exec('adb --version');
    const firstLine = versionRes.stdout.split('\n')[0] || 'adb installed';

    return {
      id: 'android.adb',
      name: 'Android Debug Bridge (adb) in PATH',
      category: 'android',
      status: 'pass',
      severity: 'warn',
      message: `adb is accessible in PATH (${firstLine})`,
      explanation: 'Android Debug Bridge (adb) is properly configured on system PATH.',
      detectedValue: firstLine,
      durationMs: Date.now() - startTime,
    };
  },
};
