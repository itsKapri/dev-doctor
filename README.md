# 🩺 Dev Environment Doctor (`devdoc-cli`)

> A cross-platform CLI that diagnoses why a repository won't run on a developer's machine, explains the root cause in plain language, and optionally guides automated fixes.

[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-brightgreen)](https://github.com/itsKapri/dev-doctor/actions/workflows/ci.yml)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL-blue)]()
[![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green)]()
[![License](https://img.shields.io/badge/license-MIT-purple)]()

---

## ⚡ Problem

A repository works seamlessly on one engineer's machine but fails on another because of:
- Mismatched Node or Java versions
- Missing or empty environment variables (`.env`)
- Wrong package manager (running `npm` on a `pnpm` or `yarn` repo, or multiple conflicting lockfiles)
- Missing SDKs (`ANDROID_HOME`, `JAVA_HOME`, `platform-tools`, `build-tools`)
- Docker daemon not running or Docker CLI missing
- OS-specific line endings (`CRLF` vs `LF`) breaking Linux/Docker scripts
- Missing Git author identity

New team members hit this during onboarding, and engineering teams lose hours to it. **Dev Environment Doctor** eliminates onboarding friction by detecting blockers in seconds and giving junior-friendly explanations.

---

## 🚀 Quick Start

Run instantly in any repository without installing:

```bash
npx devdoc-cli
```

Or install globally:

```bash
npm install -g devdoc-cli
# Then run anywhere:
devdoc-cli
```

---

## ✨ Core Features

### 1. `doctor` Subcommand (Default)
Scans the current project and machine, reporting `PASS`, `WARN`, `FAIL`, and `SKIP` per check.
- **Categorized output**: Git, Node & Package Managers, Java & JVM, Android SDK, Docker, Python, Environment & Secrets, and Custom repository checks.
- **Plain-language explanations**: Written so a junior engineer immediately understands *why* it failed and what the impact is.
- **Clean exit codes**: `0` = Healthy, `1` = Warnings, `2` = Failures (ideal for CI pipelines or `npm run predev` scripts).

### 2. Comprehensive Tool Checks
- **Node.js**: Detects installation, binary path, and version compatibility.
- **Package Managers**: Validates `npm`, `yarn`, `pnpm`, `bun`, and `corepack` activation.
- **Lockfile Integrity**: Detects dangerous conflicting lockfiles (e.g. `package-lock.json` + `yarn.lock` or `pnpm-lock.yaml`).
- **Java / JDK**: Detects installed JDK, validates `JAVA_HOME`, and detects version mismatches.
- **Android SDK**: Validates `ANDROID_HOME` / `ANDROID_SDK_ROOT`, presence of `platform-tools`, `build-tools`, and `platforms`, plus `adb` in PATH.
- **Git**: Validates Git installation, configured `user.name` and `user.email`, and line-ending settings (`core.autocrlf` and `.gitattributes`).
- **Docker**: Detects Docker CLI installation and verifies that the Docker daemon is actually running.
- **Python**: Detects Python runtime and virtualenv status when Python files are detected.

### 3. Project-Aware Version Conflict Detection
Dev Doctor parses project expectation sources automatically:
- `.nvmrc` (exact versions, ranges, and LTS aliases like `lts/iron`, `lts/*`)
- `.node-version`
- `.tool-versions` (asdf, rtx, mise)
- `package.json` (`engines.node`, `engines.npm`, `engines.yarn`, `engines.pnpm`, `packageManager`, and `volta`)
- `.java-version`
- Gradle (`build.gradle`, `build.gradle.kts`, `gradle/wrapper/gradle-wrapper.properties`, toolchains)
- Maven (`pom.xml` `<java.version>`, `<maven.compiler.target>`, `<release>`)

### 4. Safe Environment Variable Auditing
- Compares `.env.example`, `.env.template`, or `.env.sample` against your local `.env`.
- Reports missing variables, blank variables, and variables still set to placeholder values (`YOUR_API_KEY_HERE`, `TODO`, `CHANGEME`).
- **Zero Secret Exposure**: Values are never printed or leaked in output.
- **Secret Leak Protection**: Checks if `.env` is tracked in Git or excluded in `.gitignore`.

### 5. Shareable Diagnostic Reports
- **Terminal**: Rich, colored ANSI report with badges and remediation hints.
- **Markdown (`--markdown`)**: Clean, formatted GitHub-flavored markdown report ready to paste into GitHub issues or team chats.
- **JSON (`--json`)**: Machine-readable JSON schema for CI, tooling, or automated dashboards.
- **File Export (`-o, --output-file <file>`)**: Writes reports directly to disk.
- **Automatic Redaction**: Redacts user home directories (`~/...`), usernames (`[user]`), machine hostnames (`[host]`), JWT tokens, AWS keys, GitHub tokens, Bearer tokens, and private keys.

### 6. Guided Interactive Fixes (`devdoc-cli fix`)
- Shows exactly what will execute before touching your machine.
- Asks for explicit confirmation for each fix.
- Full `--dry-run` support to preview actions safely.
- **Prefers Version Managers**: Suggests `fnm`, `nvm`, `volta`, or `sdkman` instead of modifying global system installations.
- Automated file creation (e.g., initializing `.env` from template, adding `.env` to `.gitignore`).
- Audit logging of every change attempted and applied.

### 7. Custom Repository Configuration (`.doctorrc`)
Repositories can configure custom checks, ignore irrelevant checks, and define required tools in `.doctorrc` or `doctor.config.json`.

---

## 🖥 Sample Terminal Output

```
╔═════════════════════════════════════════════════════════════════════════════╗
║                     🩺  DEV ENVIRONMENT DOCTOR v1.0.0                       ║
╚═════════════════════════════════════════════════════════════════════════════╝

  Project: fullstack-platform  (~/projects/fullstack-platform)
  System:  macos (arm64) • Node v18.19.0 • Shell: /bin/zsh
  Detected Stacks:  Node.js   Docker 

── Git & Version Control ───────────────────────────────────────
  ✔ PASS  Git VCS Installed: Git is installed (git version 2.43.0) at /usr/bin/git
  ✔ PASS  Git User Identity Config: Git identity is configured (Alex Doe <alex@example.com>)

── Node.js & Package Managers ──────────────────────────────────
  ✔ PASS  Node.js Runtime Installed: Node.js is installed (v18.19.0) at ~/.nvm/versions/node/v18.19.0/bin/node
  ✖ FAIL  Node.js Version Compatibility: Node.js version mismatch: installed v18.19.0, but project expects 20.10.0 (.nvmrc)
         Why: This repository expects Node.js version 20.10.0 (defined in .nvmrc), but your machine has Node.js v18.19.0 active.
         Expected: 20.10.0 (from .nvmrc)  Detected: v18.19.0
         👉 Suggested Fix: Switch Node.js to 20.10.0
            $ fnm use 20.10.0 --install-if-missing
            • Using fnm: fnm use 20.10.0 --install-if-missing
            • Using nvm: nvm install 20.10.0 && nvm use 20.10.0

  ✖ FAIL  Package Manager & Corepack: Required package manager 'pnpm' is not installed
         Why: The repository uses pnpm for managing dependencies (detected via packageManager), but 'pnpm' is not available on your PATH.
         Expected: pnpm  Detected: Not installed
         👉 Suggested Fix: Enable pnpm via Corepack
            $ corepack enable

── Environment & Secrets ───────────────────────────────────────
  ✖ FAIL  Environment Variables (.env): Missing .env file! Expected based on .env.example
         Why: This project provides .env.example containing 6 environment variables, but no .env file exists.
         Expected: .env created from .env.example  Detected: No .env file found
         👉 Suggested Fix: Copy .env.example to .env
            $ cp ".env.example" .env

── Containers & Docker ─────────────────────────────────────────
  ✖ FAIL  Docker Daemon Running: Docker daemon is not running
         Why: The Docker CLI is installed, but the background Docker service is not running. Commands like `docker-compose up` will fail.
         Expected: Docker daemon active  Detected: Stopped / Unreachable
         👉 Suggested Fix: Start Docker daemon / Docker Desktop
            • Launch Docker Desktop from your applications menu and wait for the engine to initialize

╔═════════════════════════════ DIAGNOSTIC SUMMARY ════════════════════════════╗
  Status:     ACTION REQUIRED: REPO UNHEALTHY 
  Results:   ✔ 2 passed  •  ⚠ 0 warnings  •  ✖ 4 failures  •  ○ 7 skipped
  Total:     13 checks completed in 1.42s

  👉 To automatically review and apply recommended fixes, run:  npx devdoc-cli fix 
╚═════════════════════════════════════════════════════════════════════════════╝
```

---

## 🛠 CLI Commands & Usage

### 1. `devdoc-cli` / `devdoc-cli doctor`
Run full diagnostic scan on the repository.

```bash
# Run in current directory
devdoc-cli

# Run in a specific repository path
devdoc-cli --cwd /path/to/other/repo

# Output formats
devdoc-cli --json                     # Machine-readable JSON
devdoc-cli --markdown                 # GitHub-flavored Markdown
devdoc-cli --markdown -o report.md    # Save to file

# Filtering checks
devdoc-cli --category node            # Only run Node checks
devdoc-cli --category env             # Only run Environment checks
devdoc-cli --check node.version       # Only run a specific check

# Show skipped checks
devdoc-cli --verbose
```

### 2. `devdoc-cli fix`
Guided remediation mode.

```bash
# Interactive mode (previews fix, asks for confirmation, executes, logs)
devdoc-cli fix

# Dry run (previews all planned fixes without making changes)
devdoc-cli fix --dry-run

# Non-interactive mode (auto-confirms safe automated fixes, great for onboarding scripts)
devdoc-cli fix --yes
```

### 3. `devdoc-cli init`
Create a `.doctorrc` configuration file in your project:

```bash
devdoc-cli init
```

---

## ⚙ Project Configuration (`.doctorrc` / `doctor.config.json`)

Place a `.doctorrc` or `doctor.config.json` in your repository root to configure custom rules:

```json
{
  "requiredTools": ["node", "pnpm", "docker"],
  "ignoreChecks": ["android.sdk"],
  "envFile": ".env.local",
  "envExample": ".env.example",
  "customChecks": [
    {
      "id": "custom.port_3000",
      "name": "Port 3000 Available",
      "severity": "warn",
      "explanation": "Next.js dev server requires port 3000.",
      "command": "node -e \"const s = require('net').createServer().listen(3000, () => s.close())\""
    },
    {
      "id": "custom.credentials_file",
      "name": "Firebase Service Account Key",
      "severity": "fail",
      "fileMustExist": "config/service-account.json",
      "explanation": "Local authentication tests require the Firebase emulator service account key."
    }
  ]
}
```

---

## 🚦 Exit Codes for CI / Scripts

| Exit Code | Meaning | Use Case |
|:---:|---|---|
| `0` | **Healthy** (All applicable checks passed) | Commit hooks / CI pass |
| `1` | **Warnings** (Potential inconsistencies, non-blocking) | Warning alert in CI |
| `2` | **Failures** (Active blockers preventing repo execution) | Block build / alert engineer |

---

## 📚 API / Library Usage

You can also use Dev Doctor programmatically in Node.js / TypeScript:

```typescript
import { DoctorEngine, TerminalRenderer, MarkdownRenderer } from 'devdoc-cli';

const engine = new DoctorEngine({ cwd: process.cwd() });
const report = await engine.run();

console.log(`Exit code: ${report.exitCode}`);
console.log(`Passed: ${report.summary.passed}, Failures: ${report.summary.failures}`);

if (report.exitCode !== 0) {
  const markdown = MarkdownRenderer.render(report);
  // Post report to GitHub PR or Slack webhook
}
```

---

## 🧪 Testing

```bash
# Unit tests (32 tests using mocked platform adapters)
npm test

# End-to-End tests (builds the CLI and runs 14 real child-process tests)
npm run test:e2e

# Full suite (build + unit + E2E, 46 tests total)
npm run test:all

# Windows sandbox matrix (simulates broken machines using PATH shims)
npm run test:sandbox
```

---

## 🔒 Security

This repository includes the [Cloudflare Security Audit skill](https://github.com/cloudflare/security-audit-skill) in `.opencode/skills/security-audit/` for OpenCode-compatible coding agents.

Ask your agent to run it against changes or the whole codebase:

```text
security review of this branch against main
security audit this codebase
```

The skill is MIT licensed by Cloudflare, Inc.; its license is included inside the skill directory.

---

## 🤝 Contributing

Found a bug or have an idea? [Open an issue](https://github.com/itsKapri/dev-doctor/issues/new/choose) and share the details.

We welcome new checks too! See [CONTRIBUTING.md](CONTRIBUTING.md) for a guide on how to add a new check in 10 minutes.

---

## 📄 License

MIT © Dev Doctor Contributors
