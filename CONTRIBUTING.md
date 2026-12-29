# Contributing to Dev Environment Doctor 🩺

Thank you for contributing to Dev Environment Doctor! This guide explains the architecture and walks you step-by-step through adding a new check rule.

---

## 🏗 Architecture Overview

Dev Doctor is designed around small, decoupled checks with isolated responsibilities:

```
src/
├── types/
│   ├── check.ts        # CheckDefinition, CheckResult, FixAction interfaces
│   ├── context.ts      # DoctorContext, ProjectInfo
│   └── platform.ts     # PlatformAdapter interface
├── platform/           # Platform abstraction layer (Windows, macOS, Linux, WSL, Mock)
├── project/            # Project detection and version parsing
├── checks/             # Small, modular diagnostic check rules
│   ├── node/
│   ├── java/
│   ├── android/
│   ├── git/
│   ├── docker/
│   ├── python/
│   └── env/
├── engine/             # Orchestrator running checks and generating reports
└── fix/                # Guided interactive remediation runner
```

### The Golden Rule: Platform Adapter Abstraction
**Never import `child_process`, `fs`, or access `process.env` directly inside a check.**
Always use `context.platform`:
- `await context.platform.which('mytool')`
- `await context.platform.exec('mytool --version')`
- `await context.platform.fileExists(path)`
- `await context.platform.readFile(path)`
- `context.platform.getEnv('MY_VAR')`

This allows:
1. Native execution on Windows, macOS, Linux, and WSL.
2. 100% deterministic unit tests using `MockPlatformAdapter` without needing real binaries or third-party tools installed.

---

## 🧩 Step-by-Step: How to Add a New Check

Let's walk through creating a new check for **Rust & Cargo** (`rust.installed`).

### Step 1: Create the Check File
Create a new file in `src/checks/rust/rust-installed.ts`:

```typescript
import type { CheckDefinition, CheckResult } from '../../types/check.js';
import type { DoctorContext } from '../../types/context.js';

export const rustInstalledCheck: CheckDefinition = {
  id: 'rust.installed',
  name: 'Rust & Cargo Toolchain Installed',
  category: 'system',
  severity: 'fail', // 'fail' if it blocks running, 'warn' if it is advisory

  // Only run if the repository uses Rust or config explicitly requires it
  isApplicable: async (ctx: DoctorContext) => {
    return (
      (await ctx.platform.fileExists(`${ctx.cwd}/Cargo.toml`)) ||
      (ctx.config.requiredTools?.includes('rust') ?? false)
    );
  },

  run: async (ctx: DoctorContext): Promise<CheckResult> => {
    const startTime = Date.now();
    const cargoPath = await ctx.platform.which('cargo');

    if (!cargoPath) {
      return {
        id: 'rust.installed',
        name: 'Rust & Cargo Toolchain Installed',
        category: 'system',
        status: 'fail',
        severity: 'fail',
        message: 'Cargo is not installed or not in your system PATH',
        explanation:
          'This repository contains a Cargo.toml file which requires the Rust compiler and Cargo package manager to compile.',
        detectedValue: 'Not installed',
        expectedValue: 'Cargo & rustc installed',
        fix: {
          id: 'install-rustup',
          title: 'Install Rust toolchain via rustup',
          description: 'Rustup is the official installer for Rust that avoids modifying global OS files',
          manualInstructions: [
            ctx.platform.isWindows
              ? 'Download and run rustup-init.exe from https://rustup.rs'
              : 'Run: curl --proto "=https" --tlsv1.2 -sSf https://sh.rustup.rs | sh',
          ],
          suggestedVersionManager: 'asdf',
          risk: 'safe',
        },
        docsUrl: 'https://www.rust-lang.org/tools/install',
        durationMs: Date.now() - startTime,
      };
    }

    const versionRes = await ctx.platform.exec('cargo --version');
    const versionStr = versionRes.stdout.trim() || 'Cargo installed';

    return {
      id: 'rust.installed',
      name: 'Rust & Cargo Toolchain Installed',
      category: 'system',
      status: 'pass',
      severity: 'fail',
      message: `${versionStr} at ${ctx.platform.normalizePath(cargoPath)}`,
      explanation: 'Rust and Cargo are installed and ready to build.',
      detectedValue: versionStr,
      durationMs: Date.now() - startTime,
    };
  },
};
```

---

### Step 2: Register the Check
Open `src/checks/index.ts` and add your check to `BUILTIN_CHECKS`:

```typescript
import { rustInstalledCheck } from './rust/rust-installed.js';

export const BUILTIN_CHECKS: CheckDefinition[] = [
  // ... existing checks
  rustInstalledCheck,
];
```

---

### Step 3: Write Unit Tests with MockPlatformAdapter
Create or update a test in `tests/checks.test.ts`:

```typescript
import { rustInstalledCheck } from '../src/checks/rust/rust-installed.js';

describe('Rust Checks', () => {
  it('passes when Cargo is available', async () => {
    const mock = new MockPlatformAdapter({
      bins: { cargo: '/usr/local/cargo/bin/cargo' },
      commands: { 'cargo --version': { stdout: 'cargo 1.75.0' } },
    });
    const ctx = createMockContext(mock);

    const res = await rustInstalledCheck.run(ctx);
    expect(res.status).toBe('pass');
    expect(res.detectedValue).toContain('1.75.0');
  });

  it('fails with rustup instructions when missing', async () => {
    const mock = new MockPlatformAdapter(); // no cargo
    const ctx = createMockContext(mock);

    const res = await rustInstalledCheck.run(ctx);
    expect(res.status).toBe('fail');
    expect(res.fix?.title).toContain('rustup');
  });
});
```

---

### Step 4: Verify and Build

Run the test suite:
```bash
npm test
```

Build the bundle:
```bash
npm run build
```

---

## 💡 Best Practices for Check Authors

1. **Junior Engineer Clarity**: Write explanations assuming the engineer has never seen this error before. Explain *what* is wrong, *why* it matters, and *what will happen* if not fixed.
2. **Never Expose Secrets**: If your check examines environment variables, auth tokens, or database URLs, never print the values in `message`, `explanation`, or `detectedValue`.
3. **Prefer Version Managers**: When suggesting fixes, prefer `fnm`, `nvm`, `asdf`, `mise`, `sdkman`, or `rustup` over destructive `sudo` or global installer changes.
4. **Safety First**: Mark any destructive action with `risk: 'moderate'` or `risk: 'manual'`. Only non-destructive actions (like creating a local `.env` or adding an entry to `.gitignore`) should be `risk: 'safe'`.

---

## 📜 Pull Request Checklist

- [ ] Check has clear `id`, `name`, `category`, and `severity`.
- [ ] Provides plain-language `explanation` and actionable `fix`.
- [ ] Uses `ctx.platform` exclusively for commands and filesystem operations.
- [ ] Includes unit tests covering both pass and fail states with `MockPlatformAdapter`.
- [ ] All tests pass (`npm test`).
- [ ] Bundle builds without errors (`npm run build`).
