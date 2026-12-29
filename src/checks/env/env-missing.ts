import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';
import { EnvChecker } from '../../project/env-checker.js';

export const envMissingCheck: CheckDefinition = {
  id: 'env.variables',
  name: 'Environment Variables (.env)',
  category: 'environment',
  severity: 'fail',
  isApplicable: (ctx: DoctorContext) =>
    Boolean(ctx.project.envExamplePath || ctx.project.envPath || ctx.config.envExample || ctx.config.envFile),
  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const diagnosis = await EnvChecker.diagnose(
      ctx.cwd,
      ctx.platform,
      ctx.config.envExample,
      ctx.config.envFile
    );

    if (!diagnosis) {
      return {
        id: 'env.variables',
        name: 'Environment Variables (.env)',
        category: 'environment',
        status: 'pass',
        severity: 'warn',
        message: 'No environment template file found (.env.example)',
        explanation: 'The project does not contain a template file defining expected environment variables.',
        durationMs: Date.now() - startTime,
      };
    }

    // If target .env does not exist at all:
    if (!diagnosis.targetEnvFile) {
      const templateName = diagnosis.templateFile || '.env.example';
      return {
        id: 'env.variables',
        name: 'Environment Variables (.env)',
        category: 'environment',
        status: 'fail',
        severity: 'fail',
        message: `Missing .env file! Expected based on ${templateName}`,
        explanation:
          `This project provides ${templateName} containing ${diagnosis.totalExpected} environment variables, but no .env file exists. The application will likely crash or fail to connect to databases/APIs without its configuration.`,
        detectedValue: 'No .env file found',
        expectedValue: `.env created from ${templateName}`,
        fix: {
          id: 'copy-env-example',
          title: `Copy ${templateName} to .env`,
          description: `Create a starting .env file by copying ${templateName} so you can fill in values`,
          command: ctx.platform.isWindows
            ? `Copy-Item "${templateName}" -Destination ".env"`
            : `cp "${templateName}" .env`,
          manualInstructions: [`Copy ${templateName} to .env and populate the required API keys and credentials`],
          risk: 'safe',
          execute: async (context: DoctorContext) => {
            const template = await context.platform.readFile(`${context.cwd}/${templateName}`);
            if (!template) {
              return { success: false, message: `Could not read ${templateName}` };
            }
            await context.platform.writeFile(`${context.cwd}/.env`, template);
            return {
              success: true,
              message: `Created .env from ${templateName}. Please remember to fill in the required secret values!`,
            };
          },
        },
        durationMs: Date.now() - startTime,
      };
    }

    // Target .env exists, verify missing and empty
    const issues: string[] = [];
    if (diagnosis.missing.length > 0) {
      issues.push(`Missing variables (${diagnosis.missing.length}): ${diagnosis.missing.join(', ')}`);
    }
    if (diagnosis.empty.length > 0) {
      issues.push(`Empty variables (${diagnosis.empty.length}): ${diagnosis.empty.join(', ')}`);
    }
    if (diagnosis.placeholders.length > 0) {
      const placeholderKeys = diagnosis.placeholders.map((p) => p.key);
      issues.push(`Placeholder values remaining (${placeholderKeys.length}): ${placeholderKeys.join(', ')}`);
    }

    if (issues.length > 0) {
      const hasMissing = diagnosis.missing.length > 0;
      return {
        id: 'env.variables',
        name: 'Environment Variables (.env)',
        category: 'environment',
        status: hasMissing ? 'fail' : 'warn',
        severity: hasMissing ? 'fail' : 'warn',
        message: `${issues.length} environment variable issue(s) detected in ${diagnosis.targetEnvFile}`,
        explanation:
          `Comparing ${diagnosis.targetEnvFile} against ${diagnosis.templateFile}: ${issues.join('. ')}. (Note: Actual secret values are never printed for security).`,
        detectedValue: issues.join(' | '),
        expectedValue: `All ${diagnosis.totalExpected} variables populated with valid values`,
        fix: {
          id: 'fill-missing-env-vars',
          title: `Update ${diagnosis.targetEnvFile} with required variables`,
          description: `Add the missing variables to your ${diagnosis.targetEnvFile} file`,
          manualInstructions: [
            `Open ${diagnosis.targetEnvFile} and ensure the following keys are set:`,
            ...diagnosis.missing.map((k) => `  - ${k}`),
            ...diagnosis.empty.map((k) => `  - ${k} (currently empty)`),
            ...diagnosis.placeholders.map((p) => `  - ${p.key} (currently placeholder)`),
          ],
          risk: 'safe',
        },
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'env.variables',
      name: 'Environment Variables (.env)',
      category: 'environment',
      status: 'pass',
      severity: 'fail',
      message: `All ${diagnosis.totalExpected} environment variables from ${diagnosis.templateFile} are configured in ${diagnosis.targetEnvFile}`,
      explanation: 'No missing, empty, or placeholder variables were found.',
      detectedValue: `${diagnosis.validCount}/${diagnosis.totalExpected} variables set`,
      durationMs: Date.now() - startTime,
    };
  },
};
