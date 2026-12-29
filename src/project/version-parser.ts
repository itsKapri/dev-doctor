import semver from 'semver';
import type { PlatformAdapter } from '../types/platform.js';
import type { ExpectedVersion } from '../types/context.js';

export class VersionParser {
  /**
   * Normalizes an arbitrary version string or range into a semver range or clean version.
   * Handles: '20', 'v20.10.0', '>=18.0.0 <21.0.0', 'lts/iron', '17', '1.8'
   */
  static normalizeVersion(raw: string): string {
    const trimmed = raw.trim().replace(/^v/, '');

    // LTS alias mappings for Node
    const ltsMap: Record<string, string> = {
      'lts/*': '>=18.0.0',
      'lts/jod': '>=22.0.0 <23.0.0',
      'lts/iron': '>=20.0.0 <21.0.0',
      'lts/hydrogen': '>=18.0.0 <19.0.0',
      'lts/gallium': '>=16.0.0 <17.0.0',
      'lts/fermium': '>=14.0.0 <15.0.0',
    };

    if (ltsMap[trimmed.toLowerCase()]) {
      return ltsMap[trimmed.toLowerCase()];
    }

    // Single major version number like "20" or "17"
    if (/^\d+$/.test(trimmed)) {
      return `>=${trimmed}.0.0 <${parseInt(trimmed, 10) + 1}.0.0`;
    }

    // Java legacy "1.8" -> "8"
    if (trimmed === '1.8' || trimmed === '1.8.0') {
      return '>=8.0.0 <9.0.0';
    }

    // If valid semver or valid range
    const validRange = semver.validRange(trimmed);
    if (validRange) {
      return validRange;
    }

    // Handle prefixed distribution names like 'temurin-17.0.8' or 'corretto-21'
    const distMatch = trimmed.match(/(\d+(\.\d+)*)/);
    if (distMatch) {
      const extracted = distMatch[1];
      if (/^\d+$/.test(extracted)) {
        return `>=${extracted}.0.0 <${parseInt(extracted, 10) + 1}.0.0`;
      }
      return extracted;
    }

    return trimmed;
  }

  /**
   * Checks if an installed version satisfies the expected version specification
   */
  static satisfies(installed: string, expected: ExpectedVersion): boolean {
    const cleanInstalled = semver.clean(installed) || semver.coerce(installed)?.version;
    if (!cleanInstalled) return false;

    const range = expected.semverRange || this.normalizeVersion(expected.raw);
    try {
      return semver.satisfies(cleanInstalled, range, { loose: true });
    } catch {
      // Fallback loose string/number check
      return cleanInstalled.startsWith(expected.raw.replace(/^v/, ''));
    }
  }

  /**
   * Extracts expected Node.js version from files in the repo root
   */
  static async extractNodeExpectation(
    cwd: string,
    adapter: PlatformAdapter,
    packageJson?: Record<string, any>
  ): Promise<ExpectedVersion | undefined> {
    // 1. .nvmrc
    const nvmrc = await adapter.readFile(`${cwd}/.nvmrc`);
    if (nvmrc && nvmrc.trim()) {
      const raw = nvmrc.trim();
      return {
        source: '.nvmrc',
        raw,
        semverRange: this.normalizeVersion(raw),
      };
    }

    // 2. .node-version
    const nodeVersion = await adapter.readFile(`${cwd}/.node-version`);
    if (nodeVersion && nodeVersion.trim()) {
      const raw = nodeVersion.trim();
      return {
        source: '.node-version',
        raw,
        semverRange: this.normalizeVersion(raw),
      };
    }

    // 3. .tool-versions
    const toolVersions = await adapter.readFile(`${cwd}/.tool-versions`);
    if (toolVersions) {
      const match = toolVersions.match(/^nodejs\s+([^\s#]+)/m);
      if (match && match[1]) {
        return {
          source: '.tool-versions',
          raw: match[1],
          semverRange: this.normalizeVersion(match[1]),
        };
      }
    }

    // 4. package.json volta.node
    if (packageJson?.volta?.node) {
      const raw = String(packageJson.volta.node);
      return {
        source: 'package.json (volta.node)',
        raw,
        semverRange: this.normalizeVersion(raw),
      };
    }

    // 5. package.json engines.node
    if (packageJson?.engines?.node) {
      const raw = String(packageJson.engines.node);
      return {
        source: 'package.json (engines.node)',
        raw,
        semverRange: this.normalizeVersion(raw),
      };
    }

    return undefined;
  }

  /**
   * Extracts packageManager specification from package.json or engines
   */
  static extractPackageManager(packageJson?: Record<string, any>): {
    name: 'npm' | 'yarn' | 'pnpm' | 'bun';
    expectedVersion?: ExpectedVersion;
  } | undefined {
    if (!packageJson) return undefined;

    // packageManager field e.g. "pnpm@9.1.0" or "yarn@4.1.0+sha512..."
    if (typeof packageJson.packageManager === 'string') {
      const match = packageJson.packageManager.match(/^(npm|yarn|pnpm|bun)@([^\+\s]+)/);
      if (match) {
        const name = match[1] as 'npm' | 'yarn' | 'pnpm' | 'bun';
        const raw = match[2];
        return {
          name,
          expectedVersion: {
            source: 'package.json (packageManager)',
            raw,
            semverRange: this.normalizeVersion(raw),
          },
        };
      }
    }

    // engines field e.g. engines.pnpm or engines.yarn
    for (const pm of ['pnpm', 'yarn', 'npm'] as const) {
      if (packageJson.engines?.[pm]) {
        const raw = String(packageJson.engines[pm]);
        return {
          name: pm,
          expectedVersion: {
            source: `package.json (engines.${pm})`,
            raw,
            semverRange: this.normalizeVersion(raw),
          },
        };
      }
    }

    return undefined;
  }

  /**
   * Extracts expected Java version from gradle/maven/.java-version/.tool-versions
   */
  static async extractJavaExpectation(
    cwd: string,
    adapter: PlatformAdapter
  ): Promise<ExpectedVersion | undefined> {
    // 1. .java-version
    const javaVersion = await adapter.readFile(`${cwd}/.java-version`);
    if (javaVersion && javaVersion.trim()) {
      const raw = javaVersion.trim();
      return {
        source: '.java-version',
        raw,
        semverRange: this.normalizeVersion(raw),
      };
    }

    // 2. .tool-versions
    const toolVersions = await adapter.readFile(`${cwd}/.tool-versions`);
    if (toolVersions) {
      const match = toolVersions.match(/^java\s+([^\s#]+)/m);
      if (match && match[1]) {
        return {
          source: '.tool-versions',
          raw: match[1],
          semverRange: this.normalizeVersion(match[1]),
        };
      }
    }

    // 3. build.gradle / build.gradle.kts
    const buildGradle = (await adapter.readFile(`${cwd}/build.gradle`)) ||
                         (await adapter.readFile(`${cwd}/build.gradle.kts`)) ||
                         (await adapter.readFile(`${cwd}/app/build.gradle`)) ||
                         (await adapter.readFile(`${cwd}/app/build.gradle.kts`));
    if (buildGradle) {
      // jvmToolchain(17) or JavaLanguageVersion.of(17)
      const toolchainMatch = buildGradle.match(/jvmToolchain\((\d+)\)/) ||
                             buildGradle.match(/JavaLanguageVersion\.of\((\d+)\)/);
      if (toolchainMatch && toolchainMatch[1]) {
        return {
          source: 'build.gradle (toolchain)',
          raw: toolchainMatch[1],
          semverRange: this.normalizeVersion(toolchainMatch[1]),
        };
      }

      // targetCompatibility = JavaVersion.VERSION_17 or '17' or "17"
      const compMatch = buildGradle.match(/(?:sourceCompatibility|targetCompatibility)\s*=\s*(?:JavaVersion\.VERSION_)?['"]?(\d+(?:\.\d+)?)['"]?/);
      if (compMatch && compMatch[1]) {
        return {
          source: 'build.gradle (targetCompatibility)',
          raw: compMatch[1],
          semverRange: this.normalizeVersion(compMatch[1]),
        };
      }
    }

    // 4. pom.xml
    const pomXml = await adapter.readFile(`${cwd}/pom.xml`);
    if (pomXml) {
      const propMatch = pomXml.match(/<(?:java\.version|maven\.compiler\.target|maven\.compiler\.source|maven\.compiler\.release|release)>([^<]+)<\//);
      if (propMatch && propMatch[1]) {
        const raw = propMatch[1].trim();
        return {
          source: 'pom.xml',
          raw,
          semverRange: this.normalizeVersion(raw),
        };
      }
    }

    return undefined;
  }
}
