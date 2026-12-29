export { DoctorEngine } from './engine/runner.js';
export { FixRunner } from './fix/runner.js';
export { TerminalRenderer } from './report/terminal.js';
export { MarkdownRenderer } from './report/markdown.js';
export { JsonRenderer } from './report/json.js';
export { Redactor } from './report/redactor.js';
export { ProjectDetector } from './project/detector.js';
export { VersionParser } from './project/version-parser.js';
export { LockfileDetector } from './project/lockfile.js';
export { EnvChecker } from './project/env-checker.js';
export { ConfigLoader } from './config/loader.js';
export { getPlatformAdapter, setPlatformAdapter } from './platform/adapter.js';
export { MockPlatformAdapter } from './platform/mock.js';
export { BUILTIN_CHECKS, getAllChecks } from './checks/index.js';

export type * from './types/check.js';
export type * from './types/context.js';
export type * from './types/platform.js';
export type * from './types/report.js';
