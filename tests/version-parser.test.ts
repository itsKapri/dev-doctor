import { describe, it, expect } from 'vitest';
import { VersionParser } from '../src/project/version-parser.js';
import { MockPlatformAdapter } from '../src/platform/mock.js';

describe('VersionParser', () => {
  it('normalizes single major version numbers', () => {
    expect(VersionParser.normalizeVersion('20')).toBe('>=20.0.0 <21.0.0');
    expect(VersionParser.normalizeVersion('17')).toBe('>=17.0.0 <18.0.0');
  });

  it('normalizes LTS aliases', () => {
    expect(VersionParser.normalizeVersion('lts/*')).toBe('>=18.0.0');
    expect(VersionParser.normalizeVersion('lts/iron')).toBe('>=20.0.0 <21.0.0');
    expect(VersionParser.normalizeVersion('lts/jod')).toBe('>=22.0.0 <23.0.0');
  });

  it('normalizes legacy Java version 1.8 to 8', () => {
    expect(VersionParser.normalizeVersion('1.8')).toBe('>=8.0.0 <9.0.0');
  });

  it('evaluates satisfaction correctly', () => {
    expect(VersionParser.satisfies('20.10.0', { source: '.nvmrc', raw: '20' })).toBe(true);
    expect(VersionParser.satisfies('18.19.0', { source: '.nvmrc', raw: '20' })).toBe(false);
    expect(VersionParser.satisfies('22.2.0', { source: 'package.json', raw: '>=18.0.0' })).toBe(true);
    expect(VersionParser.satisfies('16.14.0', { source: 'package.json', raw: '>=18.0.0' })).toBe(false);
  });

  it('extracts node expectation from .nvmrc', async () => {
    const mock = new MockPlatformAdapter({
      files: {
        '/test/.nvmrc': '20.11.0\n',
      },
    });

    const exp = await VersionParser.extractNodeExpectation('/test', mock);
    expect(exp).toBeDefined();
    expect(exp?.source).toBe('.nvmrc');
    expect(exp?.raw).toBe('20.11.0');
  });

  it('extracts node expectation from .tool-versions', async () => {
    const mock = new MockPlatformAdapter({
      files: {
        '/test/.tool-versions': 'nodejs 18.18.2\njava temurin-17.0.8\npython 3.11.2',
      },
    });

    const exp = await VersionParser.extractNodeExpectation('/test', mock);
    expect(exp).toBeDefined();
    expect(exp?.source).toBe('.tool-versions');
    expect(exp?.raw).toBe('18.18.2');
  });

  it('extracts packageManager from package.json', () => {
    const pkg = {
      packageManager: 'pnpm@9.1.0+sha512.xxx',
    };
    const pm = VersionParser.extractPackageManager(pkg);
    expect(pm).toBeDefined();
    expect(pm?.name).toBe('pnpm');
    expect(pm?.expectedVersion?.raw).toBe('9.1.0');
  });

  it('extracts Java expectation from pom.xml and build.gradle', async () => {
    const mockPom = new MockPlatformAdapter({
      files: {
        '/test/pom.xml': '<project><properties><java.version>17</java.version></properties></project>',
      },
    });
    const expPom = await VersionParser.extractJavaExpectation('/test', mockPom);
    expect(expPom?.source).toBe('pom.xml');
    expect(expPom?.raw).toBe('17');

    const mockGradle = new MockPlatformAdapter({
      files: {
        '/test/build.gradle': 'java { jvmToolchain(21) }',
      },
    });
    const expGradle = await VersionParser.extractJavaExpectation('/test', mockGradle);
    expect(expGradle?.source).toBe('build.gradle (toolchain)');
    expect(expGradle?.raw).toBe('21');
  });
});
