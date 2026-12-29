import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLI_PATH = path.resolve(__dirname, '../../dist/cli.js');

export interface CliExecutionResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface CliExecutionOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeout?: number;
}

export function runCli(
  args: string[],
  options: CliExecutionOptions = {}
): Promise<CliExecutionResult> {
  return new Promise((resolve, reject) => {
    const cwd = options.cwd || process.cwd();
    const env = { ...process.env, ...options.env };
    const timeout = options.timeout ?? 30000;

    const child = spawn(process.execPath, [CLI_PATH, ...args], {
      cwd,
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`CLI execution timed out after ${timeout}ms: ${args.join(' ')}`));
    }, timeout);

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        exitCode: code ?? 0,
        stdout,
        stderr,
      });
    });
  });
}
