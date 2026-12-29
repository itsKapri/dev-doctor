import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { execFile, exec as execChild } from 'node:child_process';
import { promisify } from 'node:util';
import type { CommandResult, ExecOptions, PlatformAdapter, PlatformType } from '../types/platform.js';

const execAsync = promisify(execChild);

export abstract class BasePlatformAdapter implements PlatformAdapter {
  abstract readonly platform: PlatformType;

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

  get homedir(): string {
    return os.homedir();
  }

  get username(): string {
    try {
      return os.userInfo().username;
    } catch {
      return process.env.USER || process.env.USERNAME || 'unknown';
    }
  }

  get hostname(): string {
    return os.hostname();
  }

  get osVersion(): string {
    return `${os.type()} ${os.release()} (${os.platform()})`;
  }

  get arch(): string {
    return os.arch();
  }

  get shell(): string {
    return process.env.SHELL || (this.isWindows ? process.env.ComSpec || 'powershell.exe' : '/bin/sh');
  }

  async exec(cmd: string, args: string[] = [], options: ExecOptions = {}): Promise<CommandResult> {
    const startTime = Date.now();
    const timeout = options.timeoutMs ?? 15000;
    const fullCommand = args.length > 0 ? `${cmd} ${args.join(' ')}` : cmd;

    try {
      const { stdout, stderr } = await execAsync(fullCommand, {
        cwd: options.cwd || process.cwd(),
        env: { ...process.env, ...options.env },
        timeout,
        maxBuffer: 10 * 1024 * 1024,
        shell: this.isWindows ? 'powershell.exe' : '/bin/sh',
      });

      return {
        exitCode: 0,
        stdout: (stdout || '').trim(),
        stderr: (stderr || '').trim(),
        command: fullCommand,
        durationMs: Date.now() - startTime,
      };
    } catch (err: any) {
      return {
        exitCode: typeof err.code === 'number' ? err.code : 1,
        stdout: (err.stdout || '').trim(),
        stderr: (err.stderr || err.message || '').trim(),
        command: fullCommand,
        durationMs: Date.now() - startTime,
      };
    }
  }

  abstract which(bin: string): Promise<string | null>;

  getEnv(name: string): string | undefined {
    return process.env[name];
  }

  getAllEnv(): Record<string, string | undefined> {
    return { ...process.env };
  }

  async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async readFile(filePath: string): Promise<string | null> {
    try {
      return await fs.readFile(filePath, 'utf8');
    } catch {
      return null;
    }
  }

  async readDir(dirPath: string): Promise<string[]> {
    try {
      return await fs.readdir(dirPath);
    } catch {
      return [];
    }
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, content, 'utf8');
  }

  normalizePath(p: string): string {
    return path.resolve(p).replace(/\\/g, '/');
  }
}
