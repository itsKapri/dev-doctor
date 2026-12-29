import os from 'node:os';
import type { PlatformAdapter } from '../types/platform.js';
import { WindowsAdapter } from './windows.js';
import { MacAdapter } from './macos.js';
import { LinuxAdapter } from './linux.js';

let currentAdapter: PlatformAdapter | null = null;

export function getPlatformAdapter(): PlatformAdapter {
  if (currentAdapter) return currentAdapter;

  const currentPlatform = os.platform();
  if (currentPlatform === 'win32') {
    currentAdapter = new WindowsAdapter();
  } else if (currentPlatform === 'darwin') {
    currentAdapter = new MacAdapter();
  } else {
    currentAdapter = new LinuxAdapter();
  }

  return currentAdapter;
}

export function setPlatformAdapter(adapter: PlatformAdapter): void {
  currentAdapter = adapter;
}
