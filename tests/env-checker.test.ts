import { describe, it, expect } from 'vitest';
import { EnvChecker } from '../src/project/env-checker.js';
import { MockPlatformAdapter } from '../src/platform/mock.js';

describe('EnvChecker', () => {
  it('identifies placeholder values', () => {
    expect(EnvChecker.isPlaceholderValue('YOUR_API_KEY_HERE')).toBe(true);
    expect(EnvChecker.isPlaceholderValue('change-me')).toBe(true);
    expect(EnvChecker.isPlaceholderValue('TODO')).toBe(true);
    expect(EnvChecker.isPlaceholderValue('xxxxxx')).toBe(true);
    expect(EnvChecker.isPlaceholderValue('<insert-token>')).toBe(true);
    expect(EnvChecker.isPlaceholderValue('sk_live_9381729381029381')).toBe(false);
  });

  it('detects missing and empty variables without exposing values', async () => {
    const mock = new MockPlatformAdapter({
      files: {
        '/test/.env.example': 'PORT=3000\nDATABASE_URL=postgres://...\nSTRIPE_KEY=your_key_here\nOPTIONAL_SETTING=\n',
        '/test/.env': 'PORT=8080\nSTRIPE_KEY=your_key_here\nOPTIONAL_SETTING=\n',
      },
    });

    const diagnosis = await EnvChecker.diagnose('/test', mock);
    expect(diagnosis).toBeDefined();
    expect(diagnosis?.totalExpected).toBe(4);
    expect(diagnosis?.missing).toContain('DATABASE_URL');
    expect(diagnosis?.empty).toContain('OPTIONAL_SETTING');
    expect(diagnosis?.placeholders.some((p) => p.key === 'STRIPE_KEY')).toBe(true);
    expect(diagnosis?.validCount).toBe(1); // PORT
  });
});
