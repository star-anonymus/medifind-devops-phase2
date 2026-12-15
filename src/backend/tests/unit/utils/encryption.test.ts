import { decrypt, encrypt } from '../../../src/utils/encryption';

describe('field encryption', () => {
  const original = process.env.ENCRYPTION_KEY;
  afterEach(() => { process.env.ENCRYPTION_KEY = original; });

  it.each([
    ['64 hexadecimal characters', 'ab'.repeat(32)],
    ['a base64 key, as Render generates', 'q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA='],
  ])('encrypts and decrypts with %s', (_name, key) => {
    process.env.ENCRYPTION_KEY = key;
    const stored = encrypt('penicillin allergy');
    expect(stored).not.toContain('penicillin');
    expect(decrypt(stored)).toBe('penicillin allergy');
  });

  it('refuses a short key instead of storing plain text', () => {
    process.env.ENCRYPTION_KEY = 'short';
    expect(() => encrypt('x')).toThrow(/too short/);
  });
});
