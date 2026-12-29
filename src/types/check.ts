import type { DoctorContext } from './context.js';

export type Severity = 'fail' | 'warn' | 'info';

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip';

export type CheckCategory =
  | 'system'
  | 'node'
  | 'java'
  | 'android'
  | 'git'
  | 'docker'
  | 'python'
  | 'environment'
  | 'custom';

export type FixRisk = 'safe' | 'moderate' | 'manual';

export interface FixAction {
  id: string;
  title: string;
  description: string;
  command?: string;
  args?: string[];
  manualInstructions?: string[];
  risk: FixRisk;
  suggestedVersionManager?: 'nvm' | 'fnm' | 'volta' | 'sdkman' | 'asdf' | 'mise' | 'corepack' | 'brew' | 'winget' | 'apt';
  execute?: (context: DoctorContext) => Promise<{ success: boolean; message: string; output?: string }>;
}

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface CheckResult {
  id: string;
  name: string;
  category: CheckCategory;
  status: CheckStatus;
  severity: Severity;
  message: string;
  explanation: string;
  evidence?: string[];
  confidence?: ConfidenceLevel;
  safetyGuarantee?: string;
  detectedValue?: string;
  expectedValue?: string;
  fix?: FixAction;
  docsUrl?: string;
  durationMs: number;
}

export interface CheckDefinition {
  id: string;
  name: string;
  category: CheckCategory;
  severity: Severity;
  isApplicable?: (context: DoctorContext) => Promise<boolean> | boolean;
  run: (context: DoctorContext) => Promise<CheckResult>;
}
