# 📖 Diagnostic Check Catalog

This catalog documents all built-in diagnostic checks implemented in **Dev Environment Doctor**, including check IDs, categories, trigger conditions, severity levels, and automated remediation support.

---

## Catalog Summary

| Category | Checks Count | Primary Responsibilities |
|---|:---:|---|
| **Node.js** (`node`) | 4 | Runtime presence, version constraints, package manager alignment, lockfile consistency. |
| **Java** (`java`) | 3 | JDK binary presence, Gradle/Maven version alignment, `JAVA_HOME` configuration. |
| **Android** (`android`) | 2 | `ANDROID_HOME` / `ANDROID_SDK_ROOT` presence, `adb` binary PATH resolution. |
| **Git** (`git`) | 3 | Git installation, `user.name` & `user.email` configuration, line ending safety. |
| **Docker** (`docker`) | 2 | Docker CLI client presence, Docker engine daemon socket responsiveness. |
| **Python** (`python`) | 1 | Python 3 runtime presence, virtual environment activation audit. |
| **Environment** (`environment`) | 2 | `.env` vs `.env.example` audit, placeholder detection, `.gitignore` secret leak guard. |
| **Custom** (`custom`) | Dynamic | User-defined repository rules specified in `.doctorrc` / `doctor.config.json`. |

---

## Detailed Check Specifications

### 1. Node.js Ecosystem (`category: "node"`)

#### `node.installed`
- **Name**: Node.js Runtime Installed
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when repository has Node characteristics (`package.json`, `.nvmrc`, etc.) or in default scans.
- **Verification**: Resolves `node` executable on PATH and executes `node -v`.
- **Remediation**: Recommends installation via modern version managers (`fnm`, `nvm`, `volta`).

#### `node.version`
- **Name**: Node.js Version Compatibility
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when repository specifies a version via `.nvmrc`, `.node-version`, `.tool-versions`, or `package.json#engines.node`.
- **Verification**: Evaluates installed version against SemVer range.
- **Remediation**: Suggests version manager switch commands (e.g., `fnm use <version>` or `nvm use`).

#### `node.package_manager`
- **Name**: Package Manager & Corepack
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when `package.json#packageManager` or specific lockfiles are present.
- **Verification**: Verifies that the required package manager (`npm`, `yarn`, `pnpm`, or `bun`) is installed and matches the required version.
- **Remediation**: Guides `corepack enable` or package manager installation.

#### `node.lockfile_conflict`
- **Name**: Lockfile Integrity & Conflict
- **Severity**: `warn` (Advisory)
- **Applicability**: Active when repository contains JavaScript/TypeScript files.
- **Verification**: Checks for coexistence of conflicting lockfiles (e.g., `package-lock.json` AND `yarn.lock`).
- **Remediation**: Flags which lockfiles conflict and explains non-deterministic dependency resolution risks.

---

### 2. Java / JVM Ecosystem (`category: "java"`)

#### `java.installed`
- **Name**: Java / JDK Installed
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when repository contains `build.gradle`, `pom.xml`, `gradlew`, or `.java-version`.
- **Verification**: Resolves `java` on PATH and queries `java -version`.
- **Remediation**: Suggests JDK installation via `sdkman` (`sdk install java 17-tem`) or Adoptium.

#### `java.version`
- **Name**: Java Version Compatibility
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when Gradle toolchain or Maven compiler release version is detected.
- **Verification**: Compares installed Java major version with project target major version.
- **Remediation**: Recommends `sdk use java <version>` or updating build configuration.

#### `java.home`
- **Name**: JAVA_HOME Environment Variable
- **Severity**: `fail` (Blocker)
- **Applicability**: Active for Java repositories.
- **Verification**: Validates that `JAVA_HOME` is defined, points to an existing directory, and contains `bin/java`.
- **Remediation**: Provides OS-specific commands for setting `JAVA_HOME` persistently.

---

### 3. Android Ecosystem (`category: "android"`)

#### `android.sdk`
- **Name**: Android SDK Configuration
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when `android/` directory or Android Gradle plugin is detected.
- **Verification**: Checks `ANDROID_HOME` or `ANDROID_SDK_ROOT` and verifies `platform-tools` existence.
- **Remediation**: Guides Android Studio SDK Manager setup or command-line tools installation.

#### `android.adb`
- **Name**: Android Debug Bridge (adb) in PATH
- **Severity**: `warn` (Advisory)
- **Applicability**: Active for Android / React Native repositories.
- **Verification**: Ensures `adb` executable can be found on system PATH.
- **Remediation**: Guides adding `$ANDROID_HOME/platform-tools` to PATH.

---

### 4. Version Control (`category: "git"`)

#### `git.installed`
- **Name**: Git VCS Installed
- **Severity**: `fail` (Blocker)
- **Applicability**: Always active.
- **Verification**: Checks `git --version`.
- **Remediation**: Links to Git download portal.

#### `git.user_config`
- **Name**: Git User Identity Config
- **Severity**: `warn` (Advisory)
- **Applicability**: Active inside Git repositories.
- **Verification**: Queries `git config --get user.name` and `git config --get user.email`.
- **Remediation**: Provides `git config --global user.name "Your Name"` instructions.

#### `git.line_endings`
- **Name**: Git Line Endings Configuration
- **Severity**: `warn` (Advisory)
- **Applicability**: Active on Windows or repositories with shell scripts.
- **Verification**: Inspects `core.autocrlf` and `.gitattributes` to prevent broken bash scripts (`\r\n` carriage returns).

---

### 5. Docker Ecosystem (`category: "docker"`)

#### `docker.installed`
- **Name**: Docker CLI Installed
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when `Dockerfile` or `docker-compose.yml` is present.
- **Verification**: Queries `docker --version`.
- **Remediation**: Recommends Docker Desktop, OrbStack, or Colima.

#### `docker.daemon`
- **Name**: Docker Daemon Running
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when Docker is installed and required.
- **Verification**: Runs `docker info` to ensure daemon socket is responding.
- **Remediation**: Instructs developer to launch Docker Desktop or start docker service.

---

### 6. Python Ecosystem (`category: "python"`)

#### `python.runtime`
- **Name**: Python Runtime & Virtualenv
- **Severity**: `fail` (Blocker)
- **Applicability**: Active when `requirements.txt`, `pyproject.toml`, or `Pipfile` is present.
- **Verification**: Checks for `python3` / `python` and checks if `VIRTUAL_ENV` or active `.venv` is loaded.
- **Remediation**: Guides creating virtual environment: `python -m venv .venv`.

---

### 7. Environment Auditing (`category: "environment"`)

#### `env.variables`
- **Name**: Environment Variables (.env)
- **Severity**: `fail` (if `.env` missing or keys missing) / `warn` (if placeholders unpopulated)
- **Applicability**: Active when `.env.example`, `.env.template`, or `.env.sample` exists.
- **Verification**: Parses keys without printing secret values. Flags missing keys, empty values, and placeholders.
- **Automated Fix**:
  - `dev-doctor fix` copies `.env.example` -> `.env` safely (`risk: "safe"`).

#### `env.git_ignored`
- **Name**: Secret Leak Protection (.env in .gitignore)
- **Severity**: `fail` (Security Risk)
- **Applicability**: Active when `.env` is present in a Git repository.
- **Verification**: Verifies `.env` is matched in `.gitignore` and not tracked in the Git index via `git check-ignore`.
- **Automated Fix**:
  - Adds `.env` to `.gitignore` and suggests untracking command if staged.
