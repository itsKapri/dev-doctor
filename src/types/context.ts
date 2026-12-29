import type { PlatformAdapter } from './platform.js';

export interface ExpectedVersion {
  source: string; // e.g., '.nvmrc', 'package.json engines.node', 'gradle.properties'
  raw: string; // e.g., '>=18.0.0', '20.10.0', '17'
  semverRange?: string; // normalized semver range e.g. '>=18.0.0'
}

export interface ProjectInfo {
  root: string;
  name?: string;
  isGitRepo: boolean;
  hasNode: boolean;
  hasJava: boolean;
  hasAndroid: boolean;
  hasDocker: boolean;
  hasPython: boolean;
  
  // Node / JS
  packageJsonPath?: string;
  packageJson?: Record<string, any>;
  expectedNodeVersion?: ExpectedVersion;
  expectedNpmVersion?: ExpectedVersion;
  expectedYarnVersion?: ExpectedVersion;
  expectedPnpmVersion?: ExpectedVersion;
  lockfiles: Array<{ name: string; path: string; type: 'npm' | 'yarn' | 'pnpm' | 'bun' }>;
  packageManagerField?: string;
  corepackEnabled?: boolean;

  // Java / JVM
  expectedJavaVersion?: ExpectedVersion;
  gradleWrapperPath?: string;
  pomXmlPath?: string;
  buildGradlePath?: string;

  // Environment
  envExamplePath?: string;
  envPath?: string;

  // Docker
  dockerfilePath?: string;
  composeFilePath?: string;

  // Python
  requirementsPath?: string;
  pyprojectPath?: string;
  pythonVersionPath?: string;
}

export interface CustomCheckDefinition {
  id: string;
  name: string;
  category?: string;
  severity?: 'fail' | 'warn';
  description?: string;
  command?: string;
  expectedExitCode?: number;
  expectedOutputRegex?: string;
  fileMustExist?: string;
  fileMustNotExist?: string;
  envMustBeSet?: string;
  explanation?: string;
  fixCommand?: string;
}

export interface DoctorConfig {
  requiredTools?: string[]; // e.g. ['node', 'docker', 'java']
  ignoreChecks?: string[]; // e.g. ['docker.daemon', 'android.sdk']
  envFile?: string;
  envExample?: string;
  customChecks?: CustomCheckDefinition[];
  overrides?: {
    node?: string;
    java?: string;
    packageManager?: string;
  };
}

export interface DoctorOptions {
  cwd?: string;
  configPath?: string;
  dryRun?: boolean;
  fix?: boolean;
  interactive?: boolean;
  yes?: boolean; // non-interactive auto-confirm
  verbose?: boolean;
  json?: boolean;
  markdown?: boolean;
  outputFile?: string;
  filterCategory?: string;
  filterCheck?: string;
  category?: string; // alias for filterCategory
  check?: string; // alias for filterCheck
  allowCustomChecks?: boolean;
  trustConfig?: boolean;
}

export interface DoctorContext {
  cwd: string;
  platform: PlatformAdapter;
  project: ProjectInfo;
  config: DoctorConfig;
  options: DoctorOptions;
}
