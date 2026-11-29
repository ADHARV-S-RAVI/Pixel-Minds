import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  CANONICAL_PRODUCTION_ORIGIN,
  getCanonicalOrigin,
  getAuthRedirectUrl
} from '../utils/authRedirect';

describe('Auth Redirect & Canonical Domain Resolution', () => {
  it('returns canonical production origin for pixel-minds.tech and www.pixel-minds.tech', () => {
    assert.strictEqual(
      getCanonicalOrigin({ hostname: 'pixel-minds.tech', origin: 'https://pixel-minds.tech' }),
      CANONICAL_PRODUCTION_ORIGIN
    );
    assert.strictEqual(
      getCanonicalOrigin({ hostname: 'www.pixel-minds.tech', origin: 'https://www.pixel-minds.tech' }),
      CANONICAL_PRODUCTION_ORIGIN
    );
    assert.strictEqual(
      getAuthRedirectUrl('/', { hostname: 'www.pixel-minds.tech', origin: 'https://www.pixel-minds.tech' }),
      'https://pixel-minds.tech/'
    );
    assert.strictEqual(
      getAuthRedirectUrl('reset-password', { hostname: 'pixel-minds.tech', origin: 'https://pixel-minds.tech' }),
      'https://pixel-minds.tech/reset-password'
    );
  });

  it('preserves localhost and 127.0.0.1 during local development', () => {
    assert.strictEqual(
      getAuthRedirectUrl('/', { hostname: 'localhost', origin: 'http://localhost:5173' }),
      'http://localhost:5173/'
    );
    assert.strictEqual(
      getAuthRedirectUrl('/reset-password', { hostname: '127.0.0.1', origin: 'http://127.0.0.1:4173' }),
      'http://127.0.0.1:4173/reset-password'
    );
  });

  it('preserves Vercel preview deployment origins so PKCE stays same-origin', () => {
    assert.strictEqual(
      getAuthRedirectUrl('/', {
        hostname: 'pixel-minds-git-auth-fix.vercel.app',
        origin: 'https://pixel-minds-git-auth-fix.vercel.app'
      }),
      'https://pixel-minds-git-auth-fix.vercel.app/'
    );
  });

  it('falls back to https://pixel-minds.tech when window.location is unavailable', () => {
    assert.strictEqual(getCanonicalOrigin(null), 'https://pixel-minds.tech');
    assert.strictEqual(getAuthRedirectUrl('/', null), 'https://pixel-minds.tech/');
  });

  it('always resolves to canonical origin on pixel-minds.tech even if VITE_SITE_URL has an incorrect Vercel URL', () => {
    assert.strictEqual(
      getCanonicalOrigin(
        { hostname: 'pixel-minds.tech', origin: 'https://pixel-minds.tech' },
        'https://pixelmindss.vercel.app'
      ),
      CANONICAL_PRODUCTION_ORIGIN
    );
    assert.strictEqual(
      getAuthRedirectUrl(
        '/',
        { hostname: 'www.pixel-minds.tech', origin: 'https://www.pixel-minds.tech' },
        'https://pixelmindss.vercel.app'
      ),
      'https://pixel-minds.tech/'
    );
  });
});
