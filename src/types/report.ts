import type { CheckResult } from './check.js';
import type { PlatformType } from './platform.js';

export interface SystemDiagnosticInfo {
  platform: PlatformType;
  osVersion: string;
  arch: string;
  shell: string;
  homedirRedacted: string;
  usernameRedacted: string;
  hostnameRedacted: string;
  nodeRuntime: string;
}

export interface ProjectDiagnosticInfo {
  name: string;
  rootRedacted: string;
  detectedTypes: string[];
  expectedVersions: Record<string, string>;
  lockfiles: string[];
}

export interface DiagnosticSummary {
  total: number;
  passed: number;
  warnings: number;
  failures: number;
  skipped: number;
  durationMs: number;
  status: 'healthy' | 'warnings' | 'failing';
}

export interface DiagnosticReport {
  version: string;
  timestamp: string;
  system: SystemDiagnosticInfo;
  project: ProjectDiagnosticInfo;
  results: CheckResult[];
  summary: DiagnosticSummary;
  exitCode: number; // 0 = healthy, 1 = warnings, 2 = failures
}
