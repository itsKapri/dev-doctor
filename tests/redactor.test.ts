import { describe, it, expect } from 'vitest';
import { Redactor } from '../src/report/redactor.js';
import { MockPlatformAdapter } from '../src/platform/mock.js';

describe('Redactor', () => {
  const mockAdapter = new MockPlatformAdapter({
    homedir: 'C:\\Users\\alice',
    username: 'alice',
    hostname: 'alice-laptop',
  });

  const redactor = new Redactor(mockAdapter);

  it('redacts home directory and usernames', () => {
    const raw = 'Error at C:\\Users\\alice\\projects\\repo\\index.ts for alice on alice-laptop';
    const redacted = redactor.redactString(raw);

    expect(redacted).not.toContain('alice');
    expect(redacted).not.toContain('C:\\Users\\alice');
    expect(redacted).toContain('~/projects/repo/index.ts');
    expect(redacted).toContain('[user]');
    expect(redacted).toContain('[host]');
  });

  it('redacts secrets like JWT, AWS keys, GitHub tokens, and private keys', () => {
    const textWithSecrets = [
      'Token: ghp_1234567890abcdefghijklmnopqrstuvwxyzAB',
      'AWS: AKIAIOSFODNN7EXAMPLE',
      'Bearer: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    ].join('\n');

    const result = redactor.redactString(textWithSecrets);
    expect(result).not.toContain('ghp_1234567890abcdefghijklmnopqrstuvwxyzAB');
    expect(result).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(result).toContain('[REDACTED_GITHUB_TOKEN]');
    expect(result).toContain('[REDACTED_AWS_KEY]');
  });

  it('redacts adversarial inputs: database URI passwords, query tokens, and Stripe/AI keys', () => {
    const stripeKey = ['sk_', 'live_', 'syntheticredactorfixturevalue1234567890'].join('');
    const raw = [
      'Database: postgresql://admin:super_secret_db_password_999@cluster.rds.internal:5432/maindb',
      'Query URL: https://services.internal/webhook?token=secret_query_param_token_123&client_id=myclient',
      `Stripe: ${stripeKey}`,
      'Anthropic: sk-ant-api03-abcdef1234567890abcdef1234567890abcdef1234567890',
    ].join('\n');

    const redacted = redactor.redactString(raw);
    expect(redacted).not.toContain('super_secret_db_password_999');
    expect(redacted).toContain('postgresql://admin:[REDACTED_PASSWORD]@cluster.rds.internal:5432/maindb');
    expect(redacted).not.toContain('secret_query_param_token_123');
    expect(redacted).toContain('?token=[REDACTED]');
    expect(redacted).not.toContain(stripeKey);
    expect(redacted).toContain('[REDACTED_STRIPE_KEY]');
    expect(redacted).not.toContain('sk-ant-api03-abcdef1234567890abcdef1234567890abcdef1234567890');
    expect(redacted).toContain('[REDACTED_API_KEY]');
  });
});
