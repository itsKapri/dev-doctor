# 🛠️ Dev Environment Doctor: Developer & Contributor Guide

This guide details development workflows, testing strategies, mocking patterns, and architecture conventions for engineering new features in **Dev Environment Doctor** (`devdoc-cli`).

---

## 1. Quickstart Development Workflow

### Prerequisites
- Node.js >= 18.0.0
- npm >= 9.0.0
- Git

### Installation & Build
```bash
# Install dependencies
npm install

# Build bundles (ESM and TypeScript declarations in dist/)
npm run build

# Watch mode for rapid local iteration
npm run dev
```

### Running Test Suites
```bash
# Run in-memory unit tests (super-fast, ~2 seconds)
npm test

# Run End-to-End (E2E) tests with real child process & disk fixtures
npm run test:e2e

# Run all tests (unit + E2E)
npm run test:all

# Windows only: run the sandbox scenario matrix (simulated broken machines via PATH shims)
npm run test:sandbox
```

---

## 2. Testing with `MockPlatformAdapter`

All unit tests in `tests/` run deterministically in-memory using `MockPlatformAdapter`. This allows you to simulate any OS, any missing binary, and any command response without depending on your workstation's actual configuration.

### Example: Simulating a Missing JDK on Windows
```typescript
import { describe, it, expect } from 'vitest';
import { MockPlatformAdapter } from '../src/platform/mock.js';
import { javaInstalledCheck } from '../src/checks/java/java-installed.js';
import type { DoctorContext } from '../src/types/context.js';

it('flags failure when Java binary is missing on Windows', async () => {
  const mockPlatform = new MockPlatformAdapter({
    platform: 'win32',
    bins: {
      // Intentionally omitting java
      git: 'C:\\Program Files\\Git\\cmd\\git.exe',
    },
    env: {
      PATH: 'C:\\Windows\\system32',
    },
  });

  const context: DoctorContext = {
    cwd: 'D:\\repo',
    platform: mockPlatform,
    project: {
      root: 'D:\\repo',
      isGitRepo: true,
      hasNode: false,
      hasJava: true,
      hasAndroid: false,
      hasDocker: false,
      hasPython: false,
      lockfiles: [],
    },
    config: {},
    options: {},
  };

  const result = await javaInstalledCheck.run(context);
  expect(result.status).toBe('fail');
  expect(result.message).toContain('Java executable was not found');
  expect(result.fix).toBeDefined();
});
```

---

## 3. Step-by-Step: Adding a New Diagnostic Check

### Step 1: Create the Check File
Add your check in `src/checks/<category>/<check-name>.ts`.

```typescript
import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const myNewCheck: CheckDefinition = {
  id: 'mycategory.my_check',
  name: 'Sample Tool Installed',
  category: 'node', // or 'java', 'git', etc.
  severity: 'fail', // 'fail' for blockers, 'warn' for advisories

  isApplicable: async (ctx: DoctorContext): Promise<boolean> => {
    // Only run if the project has relevant files
    return ctx.project.hasNode;
  },

  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const binPath = await ctx.platform.which('sample-tool');

    if (!binPath) {
      return {
        id: 'mycategory.my_check',
        name: 'Sample Tool Installed',
        category: 'node',
        status: 'fail',
        severity: 'fail',
        message: 'sample-tool is not installed on PATH',
        explanation: 'The project requires sample-tool to compile assets.',
        fix: {
          id: 'install-sample-tool',
          title: 'Install sample-tool globally or locally',
          description: 'Install sample-tool using your package manager',
          command: 'npm install -g sample-tool',
          risk: 'moderate',
        },
        durationMs: Date.now() - startTime,
      };
    }

    return {
      id: 'mycategory.my_check',
      name: 'Sample Tool Installed',
      category: 'node',
      status: 'pass',
      severity: 'fail',
      message: `sample-tool is installed at ${binPath}`,
      explanation: 'Required tool is installed and accessible.',
      detectedValue: binPath,
      durationMs: Date.now() - startTime,
    };
  },
};
```

### Step 2: Register in `src/checks/index.ts`
Import your check and append it to the `ALL_CHECKS` array:
```typescript
import { myNewCheck } from './node/my-new-check.js';

export const ALL_CHECKS: CheckDefinition[] = [
  // ... existing checks
  myNewCheck,
];
```

### Step 3: Write Unit Tests
Add test cases in `tests/checks.test.ts` verifying both `pass` and `fail` scenarios using `MockPlatformAdapter`.

---

## 4. End-to-End (E2E) Test Architecture

E2E tests (`tests/e2e.test.ts`) test the compiled CLI (`dist/cli.js`) running in a live Node child process:

1. **`TestSandbox` (`tests/helpers/sandbox.ts`)**:
   - Creates a unique temporary directory in `os.tmpdir()`.
   - Creates real files (`package.json`, `.doctorrc`, `.env.example`).
   - Cleans up recursively in `afterEach()`.
2. **`runCli` (`tests/helpers/cli-runner.ts`)**:
   - Spawns `node dist/cli.js <args>` with captured `stdout`, `stderr`, and `exitCode`.
   - Protects against hanging child processes with configurable timeouts.

---

## 5. Security & Secret Redaction Rules

- **Never display raw secret values**: Even when diagnosing missing environment variables, only report variable names, not their contents.
- **Always redact paths**: Any user path must pass through `Redactor.redactString()`, replacing user home folders with `~` and hostnames with `[host]`.
- **Command execution**: Shell execution from `.doctorrc` is untrusted. Do NOT execute arbitrary user scripts unless `ctx.options.allowCustomChecks` is explicitly enabled.
