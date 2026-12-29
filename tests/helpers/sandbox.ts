import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

export class TestSandbox {
  public readonly dir: string;

  private constructor(dir: string) {
    this.dir = dir;
  }

  public static async create(prefix = 'devdoc-cli-e2e-'): Promise<TestSandbox> {
    const randomSuffix = Math.random().toString(36).slice(2, 9);
    const sandboxDir = path.join(os.tmpdir(), `${prefix}${Date.now()}-${randomSuffix}`);
    await fs.mkdir(sandboxDir, { recursive: true });
    return new TestSandbox(sandboxDir);
  }

  public async createFile(relPath: string, content: string): Promise<string> {
    const fullPath = path.join(this.dir, relPath);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, content, 'utf8');
    return fullPath;
  }

  public async readFile(relPath: string): Promise<string> {
    const fullPath = path.join(this.dir, relPath);
    return await fs.readFile(fullPath, 'utf8');
  }

  public async exists(relPath: string): Promise<boolean> {
    try {
      await fs.access(path.join(this.dir, relPath));
      return true;
    } catch {
      return false;
    }
  }

  public async cleanup(): Promise<void> {
    try {
      await fs.rm(this.dir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup error if already removed
    }
  }
}
