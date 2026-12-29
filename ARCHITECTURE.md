# 📐 Dev Environment Doctor: Architecture & Implementation Guide

This document provides a comprehensive technical breakdown of **Dev Environment Doctor** (`devdoc-cli`), detailing the system design, subsystem mechanics, check catalog, test strategy, and implementation decisions.

---

## 1. System Overview & Philosophy

**Dev Environment Doctor** is an autonomous, cross-platform CLI tool engineered to diagnose why a repository fails to build or run on a developer's workstation. 

### Core Design Principles
1. **Read-Only by Default**: The doctor never mutates environment variables, installs global packages, or touches project files without explicit user confirmation.
2. **Zero-Secret Exposure**: Environment variable audits never print, log, or leak sensitive credentials, tokens, or connection strings.
3. **Cross-Platform Uniformity**: Windows (PowerShell/CMD), macOS (Zsh/Bash), Linux, and WSL share an identical diagnostic interface behind abstract platform adapters.
4. **Junior-Friendly Explanations**: Every warning and failure answers three questions: *What failed?*, *Why does it matter?*, and *How do I fix it?*
5. **Version-Manager Preference**: Fixes prioritize isolated version managers (`fnm`, `nvm`, `volta`, `sdkman`, `asdf`, `corepack`) rather than destructive global installations.

---

## 2. Directory & Component Structure

```
d:\Developer\dev-doctor\
├── AGENTS.md                     # High-density, token-optimized context guide for AI agents
├── llms.txt                      # Universal machine-readable index for LLMs and AI crawlers
├── ARCHITECTURE.md               # Technical breakdown, system design, and security boundaries
├── CONTRIBUTING.md               # Guide for authors writing new checks
├── LICENSE                       # MIT License
├── package.json                  # Dependencies, bin mappings, engines, scripts
├── README.md                     # User guide, usage examples, quickstart
├── SAMPLE_REPORT.json            # Machine-readable output sample
├── SAMPLE_REPORT.md              # Markdown output sample (healthy & failing scenarios)
├── tsconfig.json                 # Strict TypeScript configuration
├── tsup.config.ts                # Dual ESM / DTS high-speed bundle configuration
│
├── docs/                         # Extended documentation
│   ├── CHECK_CATALOG.md          # Comprehensive index of all 18 diagnostic rules & fixes
│   └── DEVELOPER_GUIDE.md        # Contributor workflow, testing patterns, and mock guide
│
├── src/                          # TypeScript source codebase
│   ├── cli.ts                    # Commander CLI interface (doctor, fix, init)
│   ├── index.ts                  # Public library exports for programmatic API use
│   │
│   ├── types/                    # Type definitions and interfaces
│   │   ├── check.ts              # CheckDefinition, CheckResult, FixAction, Severity
│   │   ├── context.ts            # DoctorContext, ProjectInfo, DoctorConfig
│   │   ├── platform.ts           # PlatformAdapter, CommandResult, ExecOptions
│   │   └── report.ts             # DiagnosticReport, DiagnosticSummary schema
│   │
│   ├── platform/                 # OS abstraction layer
│   │   ├── base.ts               # BasePlatformAdapter (execution, FS, env)
│   │   ├── windows.ts            # WindowsAdapter (where.exe, %LOCALAPPDATA%)
│   │   ├── macos.ts              # MacAdapter (which, ~/Library paths)
│   │   ├── linux.ts              # LinuxAdapter (which, WSL detection via /proc/version)
│   │   ├── adapter.ts            # Factory & singleton getter/setter
│   │   └── mock.ts               # MockPlatformAdapter for cross-platform unit tests
│   │
│   ├── project/                  # Repository analysis and parsing
│   │   ├── detector.ts           # Detects stacks, files, frameworks, lockfiles
│   │   ├── version-parser.ts     # Multi-source version parser & SemVer comparator
│   │   ├── lockfile.ts           # Lockfile detector & conflict analyzer
│   │   └── env-checker.ts        # .env vs .env.example parser & placeholder checker
│   │
│   ├── config/                   # Project configuration
│   │   └── loader.ts             # .doctorrc / doctor.config.json loader
│   │
│   ├── checks/                   # Diagnostic rules engine
│   │   ├── index.ts              # Registry of all built-in checks
│   │   ├── node/
│   │   │   ├── node-installed.ts     # Binary check
│   │   │   ├── node-version.ts       # Version mismatch detection
│   │   │   ├── package-manager.ts    # npm/yarn/pnpm/corepack validation
│   │   │   └── lockfile-conflict.ts  # Conflicting lockfiles warning
│   │   ├── java/
│   │   │   ├── java-installed.ts     # JDK binary check
│   │   │   ├── java-version.ts       # Gradle/Maven version conflict
│   │   │   └── java-home.ts          # JAVA_HOME path and bin/java validation
│   │   ├── android/
│   │   │   ├── android-sdk.ts        # ANDROID_HOME & platform/build-tools
│   │   │   └── android-path.ts       # adb on system PATH
│   │   ├── git/
│   │   │   ├── git-installed.ts      # Git version check
│   │   │   ├── git-config.ts         # user.name and user.email check
│   │   │   └── git-line-endings.ts   # core.autocrlf / .gitattributes check
│   │   ├── docker/
│   │   │   ├── docker-installed.ts   # Docker CLI presence
│   │   │   └── docker-daemon.ts      # Docker daemon socket responsiveness
│   │   ├── python/
│   │   │   └── python-check.ts       # Python 3 and virtualenv status
│   │   ├── env/
│   │   │   ├── env-missing.ts        # Missing or empty variables
│   │   │   └── env-git-ignored.ts    # Secret leak & .gitignore validation
│   │   └── custom/
│   │       └── custom-runner.ts      # Custom checks from .doctorrc
│   │
│   ├── fix/                      # Remediation subsystem
│   │   └── runner.ts             # Interactive / dry-run fix executor & audit logger
│   │
│   ├── report/                   # Formatting & security redaction
│   │   ├── redactor.ts           # Redacts home directories, users, tokens, keys
│   │   ├── terminal.ts           # ANSI colored terminal renderer
│   │   ├── markdown.ts           # GitHub-flavored Markdown generator
│   │   └── json.ts               # Machine-readable JSON serializer
│   │
│   └── engine/
│       └── runner.ts             # Core orchestrator executing checks & exit codes
│
└── tests/                        # Automated test suites (46 tests total)
    ├── helpers/
    │   ├── cli-runner.ts         # Child process execution helper for real CLI tests
    │   └── sandbox.ts            # Temp filesystem sandbox manager for E2E tests
    ├── e2e.test.ts               # End-to-End CLI test suite (14 child process tests)
    ├── checks.test.ts            # Unit tests for all check rules (11 tests)
    ├── engine.test.ts            # Unit tests for engine orchestration & exit codes (3 tests)
    ├── env-checker.test.ts       # Unit tests for environment diagnosis (2 tests)
    ├── fix-runner.test.ts        # Unit tests for dry-run and fix execution (2 tests)
    ├── lockfile.test.ts          # Unit tests for single and multi-lockfile scenarios (2 tests)
    ├── redactor.test.ts          # Unit tests for secret and path redaction (3 tests)
    └── version-parser.test.ts    # Unit tests for .nvmrc, Gradle, Maven, SemVer (8 tests)
```

---

## 2.1 System Data Flow Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer / CI
    participant CLI as CLI (src/cli.ts)
    participant Engine as DoctorEngine (src/engine/runner.ts)
    participant Project as ProjectDetector (src/project/detector.ts)
    participant Platform as PlatformAdapter (src/platform/)
    participant Checks as CheckCatalog (src/checks/)
    participant Redactor as Redactor (src/report/redactor.ts)
    participant Fix as FixRunner (src/fix/runner.ts)
    participant Out as Terminal / MD / JSON

    Dev->>CLI: devdoc-cli doctor [options]
    CLI->>Engine: engine.run(options)
    Engine->>Platform: detect OS & platform capabilities
    Engine->>Project: inspect repository files & lockfiles
    Engine->>Checks: evaluate isApplicable(ctx) for each check
    loop For each applicable check
        Checks->>Platform: which / exec / fileExists
        Checks-->>Engine: CheckResult (status, evidence, fix)
    end
    Engine->>Redactor: sanitize paths, usernames, hostnames, secrets
    Engine-->>CLI: DiagnosticReport (results, summary, exitCode)
    CLI->>Out: render Terminal / Markdown / JSON
    
    opt If devdoc-cli fix is executed
        CLI->>Fix: fixRunner.run(context, report)
        Fix->>Dev: preview (--dry-run) or prompt confirmation
        Fix->>Platform: execute safe fix commands
        Fix->>Engine: re-run checks to verify resolution
    end
```

---

## 3. Subsystem Architecture

### A. Platform Abstraction Layer (`src/platform/`)
To ensure seamless execution on Windows, macOS, Linux, and WSL without platform leaks:
- `PlatformAdapter` abstracts path normalization, shell execution (`powershell.exe` on Windows, `/bin/sh` on Unix), binary location (`where.exe` vs `which`), and file I/O.
- `LinuxAdapter` automatically detects WSL environments by parsing `/proc/version` for `microsoft` or `WSL`.
- `MockPlatformAdapter` enables running the entire unit test suite in-memory with simulated command outputs, file systems, and environment variables.

### B. Project Detection & Version Parsing (`src/project/`)
Extracts what versions the repository expects across diverse ecosystems:
- **Node.js**: Parses `.nvmrc` (exact versions, ranges, and LTS names like `lts/iron`), `.node-version`, `.tool-versions`, and `package.json` (`engines.node`, `volta.node`).
- **Package Managers**: Inspects `package.json#packageManager` (e.g. `pnpm@9.1.0`), `engines.pnpm`/`yarn`/`npm`, and active lockfiles.
- **Java / JVM**: Inspects `.java-version`, `.tool-versions`, Gradle (`jvmToolchain`, `targetCompatibility`, `sourceCompatibility`), and Maven `pom.xml` (`<java.version>`, `<release>`).
- **Conflicting Lockfiles**: Flags repository states where multiple lockfiles coexist (e.g., `package-lock.json` AND `yarn.lock`), explaining why this causes non-deterministic installs.

### C. Environment Variable Auditing (`src/project/env-checker.ts`)
- Automatically discovers `.env.example`, `.env.template`, `.env.sample`, or `.env.dist`.
- Compares expected keys against local `.env` and `process.env`.
- Detects:
  - Missing variables
  - Blank variables (`KEY=`)
  - Placeholder values (`YOUR_API_KEY_HERE`, `TODO`, `CHANGEME`, `<insert-key>`)
- **Zero Secret Exposure**: Values are never printed or revealed. Only keys and masked placeholder hints are reported.
- **Git Security**: Verifies `.env` is listed in `.gitignore` and not tracked in the Git index.

### D. Redaction Engine (`src/report/redactor.ts`)
Before any report is printed to the terminal, exported to Markdown, or serialized to JSON, it passes through the Redactor:
- User home folders (`C:\Users\nilesh\...` or `/home/alex/...`) -> `~/...`
- Usernames (`nilesh`) -> `[user]`
- Machine hostnames -> `[host]`
- AWS Access Keys (`AKIA...`) -> `[REDACTED_AWS_KEY]`
- GitHub Tokens (`ghp_...`, `github_pat_...`) -> `[REDACTED_GITHUB_TOKEN]`
- Slack Tokens (`xoxb-...`) -> `[REDACTED_SLACK_TOKEN]`
- JWT Tokens (`eyJ...`) -> `[REDACTED_JWT]`
- Bearer Tokens (`Bearer ...`) -> `Bearer [REDACTED_TOKEN]`
- Private Keys (`-----BEGIN RSA PRIVATE KEY-----`) -> `[REDACTED_PRIVATE_KEY]`

### E. Guided Remediation Engine (`src/fix/runner.ts`)
When `devdoc-cli fix` is executed:
1. Gathers all checks reporting `fail` or `warn` that have an actionable `fix`.
2. Categorizes each action by risk level:
   - `safe`: Non-destructive (e.g. copying `.env.example` to `.env`, adding `.env` to `.gitignore`).
   - `moderate`: Modifies configuration or repo state.
   - `manual`: Requires administrator privileges or manual user input.
3. In **Interactive Mode**: Shows problem, severity, command, and manual steps; prompts for confirmation via `@inquirer/prompts`.
4. In **Dry-Run Mode (`--dry-run`)**: Displays commands without making any filesystem or shell changes.
5. In **Auto-Confirm Mode (`-y, --yes`)**: Applies automated fixes immediately.
6. **Audit Trail**: Logs every attempted change with timestamp, status (`applied`, `skipped`, `failed`), and output.
7. **Verification**: Re-runs diagnostic checks after applying fixes to confirm resolution.

---

## 4. Test Strategy & Production Verification

Dev Doctor maintains a two-tier testing methodology using **Vitest 3.2.7**:
1. **In-Memory Unit Test Suite (`tests/*.test.ts`)**: Uses `MockPlatformAdapter` to run 100% deterministically in ~2 seconds without touching the host filesystem or executing system commands.
2. **End-to-End (E2E) Test Suite (`tests/e2e.test.ts`)**: Spawns the compiled CLI binary (`dist/cli.js`) in isolated temporary sandboxes (`TestSandbox` in `os.tmpdir()`) to verify real child-process execution, exit codes, file exports, and remediation workflows.
3. **Sandbox Matrix (`scripts/sandbox-matrix.ps1`)**: On Windows, simulates broken developer machines (missing/wrong-version Node, Java, Docker, Python, Android SDK, conflicting lockfiles, untrusted `.doctorrc`) using isolated fixture repos and controlled `PATH` shims.

```
Total Test Suites: 8 passed (8)
Total Tests:       46 passed (46)
  - Unit Tests:    32 passed (32)
  - E2E Tests:     14 passed (14)
```

### A. Unit Test Coverage (32 tests):
1. `tests/version-parser.test.ts` (8 tests): Major version normalization, LTS aliases (`lts/iron`, `lts/jod`), Java `1.8` legacy mapping, SemVer range satisfaction, `.nvmrc` parsing, `.tool-versions` parsing, `package.json` packageManager extraction, Gradle toolchains & Maven XML parsing.
2. `tests/lockfile.test.ts` (2 tests): Single lockfile detection, multi-lockfile conflict detection (`package-lock.json` + `yarn.lock`).
3. `tests/env-checker.test.ts` (2 tests): Placeholder pattern detection, missing/empty variable diagnosis without leaking values.
4. `tests/redactor.test.ts` (3 tests): Windows and Unix home directory redaction, username/hostname redaction, JWT/AWS/GitHub secret redaction, adversarial database URI passwords, and query-string token redaction.
5. `tests/checks.test.ts` (12 tests): Node installed check, Node version mismatch, Java missing check, JAVA_HOME check, Android SDK check, Git identity applicability/check, Docker daemon check, custom check runner, and untrusted repo shell execution security boundary.
6. `tests/fix-runner.test.ts` (2 tests): Dry-run mode verification, automated fix execution with audit logging.
7. `tests/engine.test.ts` (3 tests): Exit code 0 (healthy), exit code 2 (failures), category filtering.

### B. End-to-End (E2E) Test Coverage (14 tests):
1. **CLI Core**: `--version` string validation and `--help` options rendering.
2. **Project Initialization**: `devdoc-cli init` generates valid `.doctorrc` file on disk.
3. **Healthy Repository**: Exit code `0` (`status: 'healthy'`) when all project requirements are met.
4. **Missing Environment Variables**: Exit code `2` (`status: 'failing'`) when `.env.example` exists without `.env`.
5. **Conflicting Lockfiles**: Exit code `1` (`warnings`) when multiple lockfiles coexist.
6. **Export & Formats**: `--markdown` renderer verification and `-o <file>` direct file export.
7. **Filters**: `--category <category>` and `--check <id>` targeted diagnostic runs.
8. **Remediation**: `--dry-run` non-destructive preview vs `-y` auto-apply on disk.
9. **Security Boundaries**: Untrusted custom shell scripts in `.doctorrc` blocked by default, enabled only via `--allow-custom-checks`.

---

## 4.1 AI-First Architecture & Token Optimization

To make this repository optimal for collaboration with LLMs and AI coding assistants:
- **[AGENTS.md](AGENTS.md)**: Acts as the primary AI entry point. It condenses the entire repository's architecture, data contracts, and extension recipes into <200 lines, enabling an AI to gain full context with minimal token consumption.
- **[llms.txt](llms.txt)**: Implements the universal LLM discovery standard, indexing core capabilities and documentation paths.
- **[docs/CHECK_CATALOG.md](docs/CHECK_CATALOG.md)**: Machine-readable reference of all 17 diagnostic rules, eliminating the need for an AI to inspect individual check source files.
- **[docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md)**: Complete guide with mock patterns and debugging recipes.

---

## 5. Security Architecture & Threat Boundaries

Running a diagnostic CLI inside an untrusted repository introduces specific attack vectors that Dev Doctor mitigates:

| Threat Vector | Mitigation in Dev Doctor |
|---|---|
| **Malicious `.doctorrc` Shell Injections** | Custom shell commands defined in repository `.doctorrc` are **blocked by default**. Dev Doctor refuses to execute untrusted scripts unless the user explicitly passes `--allow-custom-checks`. |
| **Credential / Secret Leaks in Reports** | Automated Redaction Engine strips database passwords (`postgresql://user:pass@host`), query parameters (`?token=...`), Stripe/OpenAI/Anthropic keys, AWS keys, JWTs, and private keys. |
| **Accidental Destructive Overwrites** | Guided fixes categorize changes by risk (`safe`, `moderate`, `manual`). `--dry-run` guarantees zero changes; interactive confirmation is mandatory unless `-y` is provided. |
| **Tampering with Global System Runtimes** | Fix suggestions prioritize isolated user-space version managers (`fnm`, `nvm`, `volta`, `sdkman`) rather than running `sudo` or modifying system binaries. |

---

## 6. The Evidence-Based Diagnostics Model

Rather than simply printing blunt `PASS` or `FAIL` assertions, Dev Doctor presents structured evidence for every diagnostic finding:

```
Problem: Gradle requires Java 17, but Java 20 is active.

Evidence:
• Project build configuration targets Java 17 (detected via build.gradle)
• Active Java executable reports version 20.0.2
• JAVA_HOME resolves to: C:\Program Files\Java\jdk-20

Confidence: [HIGH]

Recommended Action: Switch Java to version 17 via SDKMAN / asdf
• Using SDKMAN: sdk install java 17-tem && sdk use java 17-tem
• Download Temurin 17 installer from Adoptium: https://adoptium.net

Safety:
No changes have been made to your system.
```

---

## 7. Exit Codes & CI Integration

| Exit Code | Status | Meaning |
|:---:|---|---|
| `0` | **Healthy** | All applicable checks passed. Safe to proceed with build/dev. |
| `1` | **Warnings** | Non-blocking issues detected (e.g., missing author email, duplicate lockfiles). |
| `2` | **Failures** | Blocker detected (e.g., Node version mismatch, missing `.env`, Docker stopped). |

Continuous cross-platform validation is enforced via [GitHub Actions CI](https://github.com/itsKapri/dev-doctor/actions/workflows/ci.yml): **Ubuntu and Windows** run on Node 18, 20, and 22, while **macOS (Intel)** runs on Node 22. The full unit + E2E test suite runs on every push and pull request.

---

## 8. Production Milestones Roadmap

### Milestone 1: Real-World Repository Validation (Active)
- Benchmark against 10+ varied open-source repositories (Next.js, Spring Boot, React Native, Monorepos).
- Record and eliminate false positives in version parsing.

### Milestone 2: Hardening the Fix Engine (Active)
- Test cancellation (`Ctrl+C`), non-zero command exits, permission denials.
- Implement rollback and safety boundaries for partial fixes.

### Milestone 3: Distribution & Adoption
- Validate `npm pack` clean payload (verified: 11 files, 75.5 kB, zero test/source bloat).
- Publish to npm / GitHub Packages and collect developer feedback.

### Milestone 4: Engineering Evidence & Documentation
- Document architecture decisions, security boundaries, and real troubleshooting cases.
