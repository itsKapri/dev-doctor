import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { CustomCheckDefinition, DoctorContext } from '../../types/context.js';

export function createCustomCheck(def: CustomCheckDefinition): CheckDefinition {
  return {
    id: def.id,
    name: def.name,
    category: 'custom',
    severity: def.severity || 'fail',
    isApplicable: () => true,
    run: async (ctx: DoctorContext): Promise<CheckResult> => {
      const startTime = Date.now();

      // 1. File must exist check
      if (def.fileMustExist) {
        const fullPath = `${ctx.cwd}/${def.fileMustExist}`;
        const exists = await ctx.platform.fileExists(fullPath);
        if (!exists) {
          return {
            id: def.id,
            name: def.name,
            category: 'custom',
            status: def.severity === 'warn' ? 'warn' : 'fail',
            severity: def.severity || 'fail',
            message: `Required file '${def.fileMustExist}' was not found`,
            explanation: def.explanation || `This project requires the file ${def.fileMustExist} to be present.`,
            detectedValue: 'Missing',
            expectedValue: `File exists: ${def.fileMustExist}`,
            fix: def.fixCommand
              ? {
                  id: `fix-${def.id}`,
                  title: `Run fix for ${def.name}`,
                  description: `Execute: ${def.fixCommand}`,
                  command: def.fixCommand,
                  risk: 'safe',
                }
              : undefined,
            durationMs: Date.now() - startTime,
          };
        }
      }

      // 2. Env must be set check
      if (def.envMustBeSet) {
        const val = ctx.platform.getEnv(def.envMustBeSet);
        if (!val || val.trim().length === 0) {
          return {
            id: def.id,
            name: def.name,
            category: 'custom',
            status: def.severity === 'warn' ? 'warn' : 'fail',
            severity: def.severity || 'fail',
            message: `Environment variable '${def.envMustBeSet}' is not set`,
            explanation: def.explanation || `The repository configuration requires '${def.envMustBeSet}' to be defined in your environment.`,
            detectedValue: 'Unset',
            expectedValue: `${def.envMustBeSet} is defined`,
            durationMs: Date.now() - startTime,
          };
        }
      }

      // 3. Command check (Requires explicit security approval)
      if (def.command) {
        const isAllowed = ctx.options.allowCustomChecks || ctx.options.trustConfig;
        if (!isAllowed) {
          return {
            id: def.id,
            name: def.name,
            category: 'custom',
            status: 'warn',
            severity: 'warn',
            message: `Skipped custom shell command execution: '${def.command}' (requires --allow-custom-checks)`,
            explanation:
              'For your security, custom shell commands defined in repository .doctorrc are not executed by default on untrusted codebases. Re-run with --allow-custom-checks if you trust this repository.',
            evidence: [
              `Repository configuration defines custom check '${def.id}'`,
              `Check requests execution of: ${def.command}`,
              `Execution blocked pending --allow-custom-checks flag`,
            ],
            confidence: 'high',
            safetyGuarantee: 'Command blocked before execution.',
            detectedValue: 'Blocked (untrusted)',
            expectedValue: 'Explicit user trust via --allow-custom-checks',
            durationMs: Date.now() - startTime,
          };
        }

        const res = await ctx.platform.exec(def.command, [], { cwd: ctx.cwd });
        const expectedCode = def.expectedExitCode ?? 0;

        if (res.exitCode !== expectedCode) {
          return {
            id: def.id,
            name: def.name,
            category: 'custom',
            status: def.severity === 'warn' ? 'warn' : 'fail',
            severity: def.severity || 'fail',
            message: `Command '${def.command}' failed with exit code ${res.exitCode}`,
            explanation: def.explanation || (res.stderr ? `Command output: ${res.stderr.slice(0, 200)}` : 'Custom command returned non-zero exit code.'),
            detectedValue: `Exit code: ${res.exitCode}`,
            expectedValue: `Exit code: ${expectedCode}`,
            fix: def.fixCommand
              ? {
                  id: `fix-${def.id}`,
                  title: `Run custom fix`,
                  description: `Execute: ${def.fixCommand}`,
                  command: def.fixCommand,
                  risk: 'moderate',
                }
              : undefined,
            durationMs: Date.now() - startTime,
          };
        }

        if (def.expectedOutputRegex) {
          const regex = new RegExp(def.expectedOutputRegex);
          const fullOut = `${res.stdout}\n${res.stderr}`;
          if (!regex.test(fullOut)) {
            return {
              id: def.id,
              name: def.name,
              category: 'custom',
              status: def.severity === 'warn' ? 'warn' : 'fail',
              severity: def.severity || 'fail',
              message: `Command output did not match expected pattern '${def.expectedOutputRegex}'`,
              explanation: def.explanation || 'Custom check output validation failed.',
              detectedValue: fullOut.slice(0, 100),
              expectedValue: `Matches /${def.expectedOutputRegex}/`,
              durationMs: Date.now() - startTime,
            };
          }
        }
      }

      return {
        id: def.id,
        name: def.name,
        category: 'custom',
        status: 'pass',
        severity: def.severity || 'fail',
        message: `${def.name} passed`,
        explanation: def.description || 'Custom repository check passed successfully.',
        durationMs: Date.now() - startTime,
      };
    },
  };
}
