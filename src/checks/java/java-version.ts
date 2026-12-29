import semver from 'semver';
import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';
import { VersionParser } from '../../project/version-parser.js';

export const javaVersionCheck: CheckDefinition = {
  id: 'java.version',
  name: 'Java Version Compatibility',
  category: 'java',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) => ctx.project.hasJava,
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const javaPath = await ctx.platform.which('java');
    if (!javaPath) {
      return {
        id: 'java.version',
        name: 'Java Version Compatibility',
        category: 'java',
        status: 'skip',
        severity: 'fail',
        message: 'Skipped: Java is not installed',
        explanation: 'Cannot check Java version because Java is not installed.',
        durationMs: Date.now() - startTime,
      };
    }

    const versionRes = await ctx.platform.exec('java -version');
    const fullOutput = versionRes.stderr || versionRes.stdout;
    // Extract version e.g. "17.0.8" or "21.0.1" from: openjdk version "17.0.8" or java version "1.8.0_292"
    const match = fullOutput.match(/version "(?:1\.)?(\d+(?:\.\d+)*)/);
    const installedMajor = match ? match[1].split('.')[0] : null;
    const installedFull = match ? match[1] : 'unknown';

    const expected = ctx.project.expectedJavaVersion;
    if (!expected) {
      return {
        id: 'java.version',
        name: 'Java Version Compatibility',
        category: 'java',
        status: 'pass',
        severity: 'warn',
        message: `Java ${installedFull} (no specific Java constraint found in repository)`,
        explanation: 'No explicit Java version requirement was found in pom.xml, build.gradle, or .java-version.',
        detectedValue: installedFull,
        durationMs: Date.now() - startTime,
      };
    }

    const expectedNormalized = VersionParser.normalizeVersion(expected.raw);
    const satisfies = VersionParser.satisfies(installedFull, expected);

    if (satisfies) {
      return {
        id: 'java.version',
        name: 'Java Version Compatibility',
        category: 'java',
        status: 'pass',
        severity: 'fail',
        message: `Java ${installedFull} satisfies project requirement ${expected.raw} (${expected.source})`,
        explanation: `Your installed Java version meets the repository requirement (${expected.raw}).`,
        detectedValue: installedFull,
        expectedValue: `${expected.raw} (${expected.source})`,
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'java.version',
      name: 'Java Version Compatibility',
      category: 'java',
      status: 'fail',
      severity: 'fail',
      message: `Java version mismatch: installed Java ${installedFull}, but project expects Java ${expected.raw} (${expected.source})`,
      explanation:
        `This repository expects Java ${expected.raw} (configured in ${expected.source}), but your system has Java ${installedFull}. Gradle/Maven builds may fail with class format errors (UnsupportedClassVersionError) or compiler incompatibilities.`,
      evidence: [
        `Project build configuration targets Java ${expected.raw} (detected via ${expected.source})`,
        `Active Java executable reports version ${installedFull}`,
        `JAVA_HOME resolves to: ${ctx.platform.getEnv('JAVA_HOME') || '[NOT SET]'}`,
      ],
      confidence: 'high',
      safetyGuarantee: 'No changes have been made to your system.',
      detectedValue: installedFull,
      expectedValue: `${expected.raw} (from ${expected.source})`,
      fix: {
        id: 'switch-java-version',
        title: `Switch Java to version ${expected.raw} via SDKMAN / asdf`,
        description: 'Use SDKMAN or asdf to easily switch between multiple JDK versions without modifying global system paths',
        manualInstructions: [
          `Using SDKMAN: sdk install java ${expected.raw}-tem && sdk use java ${expected.raw}-tem`,
          `Using asdf: asdf install java temurin-${expected.raw} && asdf local java temurin-${expected.raw}`,
          ctx.platform.isWindows
            ? `Download Temurin ${expected.raw} installer from Adoptium: https://adoptium.net`
            : `Using Homebrew (macOS): brew install openjdk@${expected.raw}`,
        ],
        suggestedVersionManager: 'sdkman',
        risk: 'safe',
      },
      docsUrl: 'https://sdkman.io/usage',
      durationMs: Date.now() - startTime,
    };
  },
};
