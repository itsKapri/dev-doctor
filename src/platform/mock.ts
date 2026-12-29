import type { CommandResult, ExecOptions, PlatformAdapter, PlatformType } from '../types/platform.js';

export interface MockAdapterOptions {
  platform?: PlatformType;
  homedir?: string;
  username?: string;
  hostname?: string;
  osVersion?: string;
  arch?: string;
  shell?: string;
  env?: Record<string, string>;
  files?: Record<string, string>;
  bins?: Record<string, string>;
  commands?: Record<string, { exitCode?: number; stdout?: string; stderr?: string }>;
}

export class MockPlatformAdapter implements PlatformAdapter {
  platform: PlatformType;
  homedir: string;
  username: string;
  hostname: string;
  osVersion: string;
  arch: string;
  shell: string;

  private env: Record<string, string>;
  private files: Map<string, string>;
  private bins: Map<string, string>;
  private commands: Map<string, { exitCode: number; stdout: string; stderr: string }>;
  public executedCommands: string[] = [];

  constructor(options: MockAdapterOptions = {}) {
    this.platform = options.platform || 'linux';
    this.homedir = options.homedir || (this.platform === 'windows' ? 'C:\\Users\\testuser' : '/home/testuser');
    this.username = options.username || 'testuser';
    this.hostname = options.hostname || 'testhost';
    this.osVersion = options.osVersion || 'TestOS 1.0';
    this.arch = options.arch || 'x64';
    this.shell = options.shell || (this.platform === 'windows' ? 'powershell.exe' : '/bin/bash');
    this.env = { ...(options.env || {}) };
    this.files = new Map(Object.entries(options.files || {}));
    this.bins = new Map(Object.entries(options.bins || {}));
    this.commands = new Map();

    if (options.commands) {
      for (const [cmd, res] of Object.entries(options.commands)) {
        this.commands.set(cmd, {
          exitCode: res.exitCode ?? 0,
          stdout: res.stdout ?? '',
          stderr: res.stderr ?? '',
        });
      }
    }
  }

  get isWindows(): boolean {
    return this.platform === 'windows';
  }

  get isMac(): boolean {
    return this.platform === 'macos';
  }

  get isLinux(): boolean {
    return this.platform === 'linux' || this.platform === 'wsl';
  }

  get isWSL(): boolean {
    return this.platform === 'wsl';
  }

  normalizePath(p: string): string {
    return p.replace(/\\/g, '/');
  }

  setFile(filePath: string, content: string): void {
    this.files.set(this.normalizePath(filePath), content);
  }

  removeFile(filePath: string): void {
    this.files.delete(this.normalizePath(filePath));
  }

  setBin(bin: string, path: string): void {
    this.bins.set(bin, path);
  }

  setCommand(cmd: string, res: { exitCode?: number; stdout?: string; stderr?: string }): void {
    this.commands.set(cmd, {
      exitCode: res.exitCode ?? 0,
      stdout: res.stdout ?? '',
      stderr: res.stderr ?? '',
    });
  }

  async exec(cmd: string, args: string[] = [], _options: ExecOptions = {}): Promise<CommandResult> {
    const fullCommand = args.length > 0 ? `${cmd} ${args.join(' ')}` : cmd;
    this.executedCommands.push(fullCommand);

    // Exact match or prefix match
    let found = this.commands.get(fullCommand);
    if (!found) {
      for (const [pattern, res] of this.commands.entries()) {
        if (fullCommand.startsWith(pattern) || fullCommand.includes(pattern)) {
          found = res;
          break;
        }
      }
    }

    if (found) {
      return {
        exitCode: found.exitCode,
        stdout: found.stdout,
        stderr: found.stderr,
        command: fullCommand,
        durationMs: 5,
      };
    }

    return {
      exitCode: 1,
      stdout: '',
      stderr: `Mock command not found: ${fullCommand}`,
      command: fullCommand,
      durationMs: 5,
    };
  }

  async which(bin: string): Promise<string | null> {
    return this.bins.get(bin) || null;
  }

  getEnv(name: string): string | undefined {
    return this.env[name];
  }

  setEnv(name: string, value: string): void {
    this.env[name] = value;
  }

  getAllEnv(): Record<string, string | undefined> {
    return { ...this.env };
  }

  async fileExists(filePath: string): Promise<boolean> {
    const norm = this.normalizePath(filePath);
    if (this.files.has(norm)) return true;
    const dirPrefix = norm.endsWith('/') ? norm : `${norm}/`;
    for (const key of this.files.keys()) {
      if (key.startsWith(dirPrefix)) return true;
    }
    return false;
  }

  async readFile(filePath: string): Promise<string | null> {
    return this.files.get(this.normalizePath(filePath)) ?? null;
  }

  async readDir(dirPath: string): Promise<string[]> {
    const normDir = this.normalizePath(dirPath).replace(/\/$/, '') + '/';
    const entries = new Set<string>();
    for (const key of this.files.keys()) {
      if (key.startsWith(normDir)) {
        const sub = key.slice(normDir.length);
        const firstSegment = sub.split('/')[0];
        if (firstSegment) entries.add(firstSegment);
      }
    }
    return Array.from(entries);
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    this.files.set(this.normalizePath(filePath), content);
  }
}
