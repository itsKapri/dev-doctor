import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const androidSdkCheck: CheckDefinition = {
  id: 'android.sdk',
  name: 'Android SDK Configuration',
  category: 'android',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) =>
    ctx.project.hasAndroid || (ctx.config.requiredTools?.includes('android') ?? false),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    let sdkRoot = ctx.platform.getEnv('ANDROID_HOME') || ctx.platform.getEnv('ANDROID_SDK_ROOT');

    // If not set, check default paths per OS
    let foundInDefault = false;
    if (!sdkRoot) {
      const defaultPath = ctx.platform.isWindows
        ? `${ctx.platform.getEnv('LOCALAPPDATA') || `${ctx.platform.homedir}\\AppData\\Local`}\\Android\\Sdk`
        : ctx.platform.isMac
        ? `${ctx.platform.homedir}/Library/Android/sdk`
        : `${ctx.platform.homedir}/Android/Sdk`;

      if (await ctx.platform.fileExists(defaultPath)) {
        sdkRoot = defaultPath;
        foundInDefault = true;
      }
    }

    if (!sdkRoot) {
      return {
        id: 'android.sdk',
        name: 'Android SDK Configuration',
        category: 'android',
        status: 'fail',
        severity: 'fail',
        message: 'ANDROID_HOME is not set and no Android SDK found in default location',
        explanation:
          'This repository contains an Android app or native mobile project, which requires the Android SDK. Without ANDROID_HOME set, Gradle cannot compile the Android app, package the APK, or launch emulators.',
        detectedValue: 'Not found',
        expectedValue: 'ANDROID_HOME pointing to Android SDK directory',
        fix: {
          id: 'configure-android-sdk',
          title: 'Install Android Studio / SDK and set ANDROID_HOME',
          description: 'Install Android Studio command-line tools or set ANDROID_HOME to your SDK directory',
          manualInstructions: [
            '1. Install Android Studio from https://developer.android.com/studio',
            '2. Open Android Studio > Settings > Languages & Frameworks > Android SDK to download Build Tools and Platforms',
            ctx.platform.isWindows
              ? '3. Set ANDROID_HOME in Environment Variables to: %LOCALAPPDATA%\\Android\\Sdk'
              : ctx.platform.isMac
              ? '3. Add to ~/.zshrc:\nexport ANDROID_HOME=$HOME/Library/Android/sdk'
              : '3. Add to ~/.bashrc:\nexport ANDROID_HOME=$HOME/Android/Sdk',
          ],
          risk: 'moderate',
        },
        docsUrl: 'https://developer.android.com/tools/variables',
        durationMs: Date.now() - startTime,
      };
    }

    // ANDROID_HOME is found, now check essential subfolders
    const sep = ctx.platform.isWindows ? '\\' : '/';
    const platformTools = `${sdkRoot}${sep}platform-tools`;
    const buildTools = `${sdkRoot}${sep}build-tools`;
    const platforms = `${sdkRoot}${sep}platforms`;

    const hasPlatformTools = await ctx.platform.fileExists(platformTools);
    const hasBuildTools = await ctx.platform.fileExists(buildTools);
    const hasPlatforms = await ctx.platform.fileExists(platforms);

    const missingComponents: string[] = [];
    if (!hasPlatformTools) missingComponents.push('platform-tools (adb)');
    if (!hasBuildTools) missingComponents.push('build-tools');
    if (!hasPlatforms) missingComponents.push('platforms');

    if (missingComponents.length > 0) {
      return {
        id: 'android.sdk',
        name: 'Android SDK Configuration',
        category: 'android',
        status: 'warn',
        severity: 'warn',
        message: `Android SDK found at ${ctx.platform.normalizePath(sdkRoot)}, but missing: ${missingComponents.join(', ')}`,
        explanation:
          `Your Android SDK directory is missing essential packages (${missingComponents.join(', ')}). You will not be able to build Android binaries until these are installed via sdkmanager or Android Studio SDK Manager.`,
        detectedValue: `Incomplete SDK: missing ${missingComponents.join(', ')}`,
        expectedValue: 'Complete SDK with platform-tools and build-tools',
        fix: {
          id: 'install-sdk-packages',
          title: 'Install missing Android SDK packages',
          description: 'Use the sdkmanager CLI or Android Studio SDK Manager to install missing tools',
          manualInstructions: [
            'Open Android Studio -> SDK Manager -> SDK Tools tab',
            'Ensure "Android SDK Build-Tools" and "Android SDK Platform-Tools" are checked and installed',
          ],
          risk: 'safe',
        },
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'android.sdk',
      name: 'Android SDK Configuration',
      category: 'android',
      status: 'pass',
      severity: 'fail',
      message: `Android SDK is complete at ${ctx.platform.normalizePath(sdkRoot)}${foundInDefault ? ' (detected in default path)' : ''}`,
      explanation: 'Android SDK root directory exists and contains platform-tools, build-tools, and platforms.',
      detectedValue: sdkRoot,
      durationMs: Date.now() - startTime,
    };
  },
};
