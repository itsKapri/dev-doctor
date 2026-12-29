# 🤖 AI Assistant & Agent Context Guide (`AGENTS.md`)

> **For LLMs & AI Coding Agents**: Read this document first. It is an information-dense, high-signal reference designed to give you complete context on the codebase architecture, domain concepts, contracts, and extension recipes in minimal tokens.

---

## 1. Project Overview & Philosophy

**Dev Environment Doctor** (`devdoc-cli`) is a cross-platform CLI tool engineered to diagnose why a software repository fails to build or run on a developer's machine. It detects missing runtimes, version mismatches, missing environment variables, conflicting lockfiles, and broken tooling, providing actionable remediation steps.

### Non-Negotiable Invariants
1. **OS Abstraction**: Never invoke Node `child_process` directly inside checks. Always route shell commands and filesystem inquiries through `ctx.platform` (`PlatformAdapter`).
2. **Zero-Secret Leakage**: Never print, log, or serialize unmasked credentials or tokens. All output must be passed through `Redactor.redactString()`.
3. **Safe by Default**: The doctor never mutates environment variables, installs global packages, or touches project files without explicit user confirmation. Fixes are categorized by risk (`safe`, `moderate`, `manual`).
4. **Security Boundary for Untrusted Repos**: Shell commands defined in a repository's `.doctorrc` are untrusted and **blocked by default** unless `--allow-custom-checks` is supplied.

---

## 2. Directory Architecture & Responsibilities

```
src/
├── cli.ts                  # Commander CLI interface ('doctor', 'fix', 'init' commands)
├── index.ts                # Public library exports for programmatic integration
├── types/
│   ├── check.ts            # CheckDefinition, CheckResult, FixAction, Severity ('pass'|'warn'|'fail'|'skip')
│   ├── context.ts          # DoctorContext, ProjectInfo, DoctorOptions, DoctorConfig
│   ├── platform.ts         # PlatformAdapter, CommandResult, ExecOptions
│   └── report.ts           # DiagnosticReport, DiagnosticSummary, SystemInfo schemas
├── platform/
│   ├── base.ts             # BasePlatformAdapter (execution, FS, env resolution)
│   ├── windows.ts          # WindowsAdapter (where.exe, %LOCALAPPDATA%, PowerShell/CMD)
│   ├── macos.ts            # MacAdapter (which, ~/Library paths)
│   ├── linux.ts            # LinuxAdapter (which, WSL detection via /proc/version)
│   ├── mock.ts             # MockPlatformAdapter (in-memory adapter for deterministic unit tests)
│   └── adapter.ts          # getPlatformAdapter() factory / singleton
├── project/
│   ├── detector.ts         # ProjectDetector (discovers stacks: Node, Java, Android, Docker, Python)
│   ├── version-parser.ts   # VersionParser (parses .nvmrc, Gradle toolchains, Maven POM, package.json)
│   ├── lockfile.ts         # LockfileAnalyzer (detects conflicting package-lock.json, yarn.lock, pnpm-lock)
│   └── env-checker.ts      # EnvChecker (audits .env against .env.example, flags placeholders & missing keys)
├── config/
│   └── loader.ts           # ConfigLoader (loads and validates .doctorrc or doctor.config.json)
├── checks/                 # Diagnostic rules catalog (all checks implement CheckDefinition)
│   ├── index.ts            # ALL_CHECKS registry array
│   ├── node/               # node.installed, node.version, node.package_manager, node.lockfile_conflict
│   ├── java/               # java.installed, java.version, java.home
│   ├── android/            # android.sdk, android.adb
│   ├── git/                # git.installed, git.user_config, git.line_endings
│   ├── docker/             # docker.installed, docker.daemon
│   ├── python/             # python.runtime
│   ├── env/                # env.variables, env.git_ignored
│   └── custom/             # custom-runner.ts (executes user-defined checks in .doctorrc)
├── engine/
│   └── runner.ts           # DoctorEngine (orchestrator: runs applicable checks, calculates exit codes)
├── fix/
│   └── runner.ts           # FixRunner (remediation loop: dry-run, interactive @inquirer, auto-apply -y)
└── report/
    ├── redactor.ts         # Redactor (redacts homedir, username, hostname, tokens, secrets)
    ├── terminal.ts         # TerminalRenderer (ANSI styled terminal tables & status cards)
    ├── markdown.ts         # MarkdownRenderer (GitHub-flavored Markdown exporter)
    └── json.ts             # JsonRenderer (machine-readable JSON serializer)
```

---

## 3. Core Data Contracts

### A. `CheckDefinition`
```typescript
interface CheckDefinition {
  id: string;                                          // e.g. 'node.version'
  name: string;                                        // Human-friendly title
  category: CheckCategory;                             // 'node'|'java'|'android'|'git'|'docker'|'python'|'environment'|'custom'
  severity: Severity;                                  // 'fail' (blocker) or 'warn' (advisory)
  isApplicable: (ctx: DoctorContext) => boolean | Promise<boolean>;
  run: (ctx: DoctorContext) => Promise<CheckResult>;
}
```

### B. `CheckResult`
```typescript
interface CheckResult {
  id: string;
  name: string;
  category: CheckCategory;
  status: 'pass' | 'warn' | 'fail' | 'skip';
  severity: Severity;
  message: string;
  explanation: string;
  detectedValue?: string;
  expectedValue?: string;
  evidence?: string[];
  confidence?: 'high' | 'medium' | 'low';
  safetyGuarantee?: string;
  fix?: FixAction;
  durationMs: number;
}
```

### C. `FixAction`
```typescript
interface FixAction {
  id: string;
  title: string;
  description: string;
  command?: string;
  manualInstructions?: string[];
  suggestedVersionManager?: string;                   // 'fnm' | 'nvm' | 'sdkman' | etc.
  risk: 'safe' | 'moderate' | 'manual';
  execute?: (context: DoctorContext) => Promise<{ success: boolean; message: string }>;
}
```

---

## 4. How-To Extension Recipes

### Recipe 1: Adding a New Diagnostic Check
1. Create a new file in `src/checks/<category>/<check-name>.ts`.
2. Implement `CheckDefinition`:
   - `isApplicable`: Check `ctx.project.has<Stack>` or file existence.
   - `run`: Query `ctx.platform.which(...)` or `ctx.platform.exec(...)`. Return `CheckResult`.
   - Provide clear `message`, `explanation`, and `fix` if applicable.
3. Register the check instance in `src/checks/index.ts` within the `ALL_CHECKS` array.
4. Add a unit test in `tests/checks.test.ts` using `MockPlatformAdapter`.

### Recipe 2: Adding a Remediation Fix
In your check's `run` method, attach a `fix: FixAction` object:
- Set `risk: 'safe'` if it only copies non-destructive templates or adds safe lines to `.gitignore`.
- Provide `execute: async (context) => { ... }` for programmatic safe fixes, or `command` for shell execution.

### Recipe 3: Testing with `MockPlatformAdapter`
```typescript
const mock = new MockPlatformAdapter({
  bins: { node: '/usr/bin/node' },
  commands: { 'node -v': { stdout: 'v20.10.0' } },
  files: { '/app/package.json': '{"engines":{"node":">=18"}}' },
  env: { PORT: '3000' },
});
```

---

## 5. Exit Codes & Status Semantics

- **`0` (Healthy)**: All applicable checks passed (`summary.status === 'healthy'`).
- **`1` (Warnings)**: Non-blocking issues present (e.g., missing author email, multiple lockfiles).
- **`2` (Failures)**: Blocker detected (e.g., missing Node runtime, version mismatch, missing `.env`).

---

## 6. Testing & Build Commands

- `npm run build` : Compiles TypeScript to `dist/` via `tsup` (ESM + DTS bundles).
- `npm test` : Runs fast in-memory unit tests via Vitest with `MockPlatformAdapter`.
- `npm run test:e2e` : Compiles CLI and executes child-process E2E tests against temp disk fixtures.
- `npm run test:all` : Compiles and runs both unit and E2E suites.
