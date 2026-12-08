import { generateGuestName, hashPassword, toAuthUser, verifyPassword } from '../src/auth';

describe('authentication helpers', () => {
  it('hashes and verifies passwords', async () => {
    const hash = await hashPassword('secret-pass');
    expect(hash).not.toBe('secret-pass');
    await expect(verifyPassword('secret-pass', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-pass', hash)).resolves.toBe(false);
  });

  it('creates readable guest names', () => {
    const name = generateGuestName();
    expect(name.split(' ')).toHaveLength(2);
    expect(name.length).toBeGreaterThan(5);
  });

  it('serialises a user without leaking the password hash', () => {
    const user = toAuthUser({
      id: 'u1',
      email: 'demo@example.com',
      displayName: 'Demo',
      isGuest: false,
      passwordHash: 'hidden',
    } as { id: string; email: string | null; displayName: string; isGuest: boolean });
    expect(user).toEqual({
      id: 'u1',
      email: 'demo@example.com',
      displayName: 'Demo',
      isGuest: false,
    });
    expect('passwordHash' in user).toBe(false);
  });
});
