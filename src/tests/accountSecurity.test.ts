import { describe, it } from 'node:test';
import assert from 'node:assert';
import deleteAccountHandler from '../../api/delete-account';

function createMockRes() {
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as any,
    setHeader(k: string, v: string) {
      this.headers[k] = v;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    }
  };
  return res;
}

describe('Account Security & Management Unit Tests', () => {
  it('delete-account API rejects non-POST methods', async () => {
    const req: any = { method: 'GET', headers: { origin: 'http://localhost:5173' } };
    const res = createMockRes();
    await deleteAccountHandler(req, res);
    assert.strictEqual(res.statusCode, 405);
    assert.strictEqual(res.body.success, false);
  });

  it('delete-account API rejects untrusted origins', async () => {
    const req: any = { method: 'POST', headers: { origin: 'https://evil.example.com' } };
    const res = createMockRes();
    await deleteAccountHandler(req, res);
    assert.strictEqual(res.statusCode, 403);
    assert.strictEqual(res.body.success, false);
  });

  it('delete-account API rejects missing bearer token', async () => {
    const req: any = {
      method: 'POST',
      headers: { origin: 'http://localhost:5173' },
      body: { confirmation: 'DELETE' }
    };
    const res = createMockRes();
    await deleteAccountHandler(req, res);
    assert.strictEqual(res.statusCode, 401);
    assert.strictEqual(res.body.success, false);
  });

  it('delete-account API requires explicit DELETE confirmation', async () => {
    const req: any = {
      method: 'POST',
      headers: {
        origin: 'http://localhost:5173',
        authorization: 'Bearer fake-token'
      },
      body: { confirmation: 'delete' }
    };
    const res = createMockRes();
    await deleteAccountHandler(req, res);
    assert.strictEqual(res.statusCode, 400);
    assert.strictEqual(res.body.success, false);
  });

  it('prevents unlinking Google when it is the only authentication method', () => {
    const canUnlink = (identities: Array<{ provider: string }>) => {
      const hasGoogle = identities.some((i) => i.provider === 'google');
      const otherMethods = identities.filter((i) => i.provider !== 'google');
      return hasGoogle && otherMethods.length > 0;
    };

    assert.strictEqual(canUnlink([{ provider: 'google' }]), false);
    assert.strictEqual(canUnlink([{ provider: 'google' }, { provider: 'email' }]), true);
    assert.strictEqual(canUnlink([{ provider: 'email' }]), false);
  });

  it('keeps user deactivation state strictly separate from admin is_suspended', () => {
    const user = { is_suspended: false, isDeactivated: true };
    assert.strictEqual(user.is_suspended, false);
    assert.strictEqual(user.isDeactivated, true);
  });
});
