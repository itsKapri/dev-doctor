import type { PlatformAdapter } from '../types/platform.js';
import type { ProjectInfo } from '../types/context.js';
import { VersionParser } from './version-parser.js';
import { LockfileDetector } from './lockfile.js';
import { EnvChecker } from './env-checker.js';

export class ProjectDetector {
  static async detect(cwd: string, adapter: PlatformAdapter): Promise<ProjectInfo> {
    const isGitRepo =
      (await adapter.fileExists(`${cwd}/.git`)) ||
      (await adapter.exec('git rev-parse --is-inside-work-tree', [], { cwd })).exitCode === 0;

    // Node detection
    const packageJsonPath = `${cwd}/package.json`;
    const hasPackageJson = await adapter.fileExists(packageJsonPath);
    let packageJson: Record<string, any> | undefined;
    if (hasPackageJson) {
      try {
        const content = await adapter.readFile(packageJsonPath);
        if (content) packageJson = JSON.parse(content);
      } catch {
        // invalid JSON
      }
    }

    const lockfiles = await LockfileDetector.detectLockfiles(cwd, adapter);
    const expectedNodeVersion = await VersionParser.extractNodeExpectation(cwd, adapter, packageJson);
    const pmInfo = VersionParser.extractPackageManager(packageJson);

    // Java detection
    const pomXmlPath = (await adapter.fileExists(`${cwd}/pom.xml`)) ? `${cwd}/pom.xml` : undefined;
    const buildGradlePath = (await adapter.fileExists(`${cwd}/build.gradle`))
      ? `${cwd}/build.gradle`
      : (await adapter.fileExists(`${cwd}/build.gradle.kts`))
      ? `${cwd}/build.gradle.kts`
      : undefined;
    const gradleWrapperPath = (await adapter.fileExists(`${cwd}/gradlew`))
      ? `${cwd}/gradlew`
      : (await adapter.fileExists(`${cwd}/gradlew.bat`))
      ? `${cwd}/gradlew.bat`
      : undefined;
    const expectedJavaVersion = await VersionParser.extractJavaExpectation(cwd, adapter);
    const hasJava = Boolean(pomXmlPath || buildGradlePath || gradleWrapperPath || expectedJavaVersion);

    // Android detection
    const hasAndroid =
      (await adapter.fileExists(`${cwd}/android`)) ||
      (await adapter.fileExists(`${cwd}/app/src/main/AndroidManifest.xml`)) ||
      (await adapter.fileExists(`${cwd}/AndroidManifest.xml`));

    // Docker detection
    const dockerfilePath = (await adapter.fileExists(`${cwd}/Dockerfile`))
      ? `${cwd}/Dockerfile`
      : (await adapter.fileExists(`${cwd}/docker/Dockerfile`))
      ? `${cwd}/docker/Dockerfile`
      : undefined;
    const composeFilePath = (await adapter.fileExists(`${cwd}/docker-compose.yml`))
      ? `${cwd}/docker-compose.yml`
      : (await adapter.fileExists(`${cwd}/docker-compose.yaml`))
      ? `${cwd}/docker-compose.yaml`
      : (await adapter.fileExists(`${cwd}/compose.yaml`))
      ? `${cwd}/compose.yaml`
      : undefined;
    const hasDocker = Boolean(dockerfilePath || composeFilePath || (await adapter.fileExists(`${cwd}/.devcontainer`)));

    // Python detection
    const requirementsPath = (await adapter.fileExists(`${cwd}/requirements.txt`))
      ? `${cwd}/requirements.txt`
      : undefined;
    const pyprojectPath = (await adapter.fileExists(`${cwd}/pyproject.toml`))
      ? `${cwd}/pyproject.toml`
      : undefined;
    const pythonVersionPath = (await adapter.fileExists(`${cwd}/.python-version`))
      ? `${cwd}/.python-version`
      : undefined;
    const hasPython = Boolean(requirementsPath || pyprojectPath || pythonVersionPath || (await adapter.fileExists(`${cwd}/Pipfile`)));

    // Environment files
    const envExamplePath = await EnvChecker.findTemplateFile(cwd, adapter);
    const envPath = await EnvChecker.findEnvFile(cwd, adapter);

    return {
      root: cwd,
      name: packageJson?.name || cwd.split(/[\/\\]/).filter(Boolean).pop(),
      isGitRepo,
      hasNode: Boolean(hasPackageJson || lockfiles.length > 0 || expectedNodeVersion),
      hasJava,
      hasAndroid,
      hasDocker,
      hasPython,

      packageJsonPath: hasPackageJson ? packageJsonPath : undefined,
      packageJson,
      expectedNodeVersion,
      expectedNpmVersion: pmInfo?.name === 'npm' ? pmInfo.expectedVersion : undefined,
      expectedYarnVersion: pmInfo?.name === 'yarn' ? pmInfo.expectedVersion : undefined,
      expectedPnpmVersion: pmInfo?.name === 'pnpm' ? pmInfo.expectedVersion : undefined,
      lockfiles,
      packageManagerField: packageJson?.packageManager,

      expectedJavaVersion,
      gradleWrapperPath,
      pomXmlPath,
      buildGradlePath,

      envExamplePath: envExamplePath || undefined,
      envPath: envPath || undefined,

      dockerfilePath,
      composeFilePath,

      requirementsPath,
      pyprojectPath,
      pythonVersionPath,
    };
  }
}
