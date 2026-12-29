import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

let version = '1.0.0';
try {
  const pkg = require('../package.json') as { version?: string };
  if (pkg.version) version = pkg.version;
} catch {
  // Fall back to the bundled version if package.json cannot be read
}

export const VERSION = version;
