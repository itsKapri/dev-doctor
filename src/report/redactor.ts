import type { PlatformAdapter } from '../types/platform.js';

export class Redactor {
  private homedir: string;
  private homedirNorm: string;
  private username: string;
  private hostname: string;

  constructor(adapter: PlatformAdapter) {
    this.homedir = adapter.homedir;
    this.homedirNorm = adapter.homedir.replace(/\\/g, '/');
    this.username = adapter.username;
    this.hostname = adapter.hostname;
  }

  /**
   * Redacts secrets, tokens, usernames, and home paths from a string
   */
  redactString(input: string): string {
    if (!input) return input;

    let output = input;

    // 1. Redact home directory paths (both \ and /)
    if (this.homedir) {
      output = output.split(this.homedir).join('~');
    }
    if (this.homedirNorm) {
      output = output.split(this.homedirNorm).join('~');
    }

    // 2. Redact Windows-style and Unix-style user home paths generically
    output = output.replace(/[a-zA-Z]:\\Users\\[^\s\\\/:"*?<>|]+/gi, '~');
    output = output.replace(/\/(home|Users)\/[^\s\\\/:"*?<>|]+/gi, '~');

    // Standardize ~/ prefix and normalize backslashes in home-relative paths cross-platform
    output = output.replace(/~[\\\/]/g, '~/');
    output = output.replace(/~[^\s"'`\(\)\[\]<>]+/g, (match) => match.replace(/\\/g, '/'));

    // 3. Redact hostname FIRST if longer than 2 chars (prevents username partial match)
    if (this.hostname && this.hostname.length > 2) {
      const escapedHost = this.hostname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      output = output.replace(new RegExp(`\\b${escapedHost}\\b`, 'gi'), '[host]');
    }

    // 4. Redact username if longer than 2 chars
    if (this.username && this.username.length > 2) {
      const escapedUser = this.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      output = output.replace(new RegExp(`\\b${escapedUser}\\b`, 'gi'), '[user]');
    }

    // 5. Redact Secrets & Tokens:
    // Database and HTTP URI embedded credentials (e.g. postgres://user:password@host/db)
    output = output.replace(/(\b[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^:\s\/]+:)([^@\s]+)(@)/g, '$1[REDACTED_PASSWORD]$3');
    // Query string credentials (e.g. ?token=xyz or &api_key=secret)
    output = output.replace(/([?&](?:api_key|token|access_token|secret|password|auth|client_secret)=)[^&\s'"]+/gi, '$1[REDACTED]');
    // Stripe keys (sk_live_..., sk_test_...)
    output = output.replace(/sk_(?:live|test)_[0-9a-zA-Z]{20,}/g, '[REDACTED_STRIPE_KEY]');
    // OpenAI / Anthropic / AI Provider Keys (sk-ant-..., sk-proj-..., sk-...)
    output = output.replace(/sk-(?:ant-|proj-)?[0-9a-zA-Z_\-]{24,}/g, '[REDACTED_API_KEY]');
    // JWT
    output = output.replace(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[REDACTED_JWT]');
    // AWS Access Key ID
    output = output.replace(/AKIA[0-9A-Z]{16}/g, '[REDACTED_AWS_KEY]');
    // GitHub Tokens
    output = output.replace(/gh[pousr]_[A-Za-z0-9_]{36,255}/g, '[REDACTED_GITHUB_TOKEN]');
    // Slack Tokens
    output = output.replace(/xox[baprs]-[0-9A-Za-z]{10,48}/g, '[REDACTED_SLACK_TOKEN]');
    // Private Keys
    output = output.replace(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]');
    // Bearer Tokens
    output = output.replace(/Bearer\s+[A-Za-z0-9_\-\.]{20,}/gi, 'Bearer [REDACTED_TOKEN]');
    // Generic Key/Password/Secret assignments (e.g. API_KEY=xyz...)
    output = output.replace(/(api[_-]?key|secret|password|auth[_-]?token|access[_-]?token)\s*[:=]\s*['"]?([a-zA-Z0-9_\-\.]{12,})['"]?/gi, '$1=[REDACTED]');

    return output;
  }

  /**
   * Recursively redacts all string fields in an object or array
   */
  redactData<T>(data: T): T {
    if (data === null || data === undefined) return data;

    if (typeof data === 'string') {
      return this.redactString(data) as unknown as T;
    }

    if (Array.isArray(data)) {
      return data.map((item) => this.redactData(item)) as unknown as T;
    }

    if (typeof data === 'object') {
      const res: Record<string, any> = {};
      for (const [key, value] of Object.entries(data)) {
        res[key] = this.redactData(value);
      }
      return res as T;
    }

    return data;
  }
}
