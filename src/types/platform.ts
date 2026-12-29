export type PlatformType = 'windows' | 'macos' | 'linux' | 'wsl';

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  command: string;
  durationMs: number;
}

export interface ExecOptions {
  cwd?: string;
  env?: Record<string, string>;
  timeoutMs?: number;
}

export interface PlatformAdapter {
  readonly platform: PlatformType;
  readonly isWindows: boolean;
  readonly isMac: boolean;
  readonly isLinux: boolean;
  readonly isWSL: boolean;
  readonly homedir: string;
  readonly username: string;
  readonly hostname: string;
  readonly osVersion: string;
  readonly arch: string;
  readonly shell: string;

  exec(cmd: string, args?: string[], options?: ExecOptions): Promise<CommandResult>;
  which(bin: string): Promise<string | null>;
  getEnv(name: string): string | undefined;
  getAllEnv(): Record<string, string | undefined>;
  fileExists(filePath: string): Promise<boolean>;
  readFile(filePath: string): Promise<string | null>;
  readDir(dirPath: string): Promise<string[]>;
  writeFile(filePath: string, content: string): Promise<void>;
  normalizePath(p: string): string;
}
