import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  CANONICAL_PRODUCTION_ORIGIN,
  getCanonicalOrigin,
  getAuthRedirectUrl
} from '../utils/authRedirect';

describe('Auth Redirect & Canonical Domain Resolution', () => {
  it('preserves the active official-domain origin so PKCE storage stays same-origin', () => {
    assert.strictEqual(
      getCanonicalOrigin({ hostname: 'pixel-minds.tech', origin: 'https://pixel-minds.tech' }),
      'https://pixel-minds.tech'
    );
    assert.strictEqual(
      getCanonicalOrigin({ hostname: 'www.pixel-minds.tech', origin: 'https://www.pixel-minds.tech' }),
      'https://www.pixel-minds.tech'
    );
    assert.strictEqual(
      getAuthRedirectUrl('/', { hostname: 'www.pixel-minds.tech', origin: 'https://www.pixel-minds.tech' }),
      'https://www.pixel-minds.tech/'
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

  it('keeps the Vercel preview origin even when VITE_SITE_URL points to production', () => {
    assert.strictEqual(
      getAuthRedirectUrl('/', {
        hostname: 'pixel-minds-git-auth-fix.vercel.app',
        origin: 'https://pixel-minds-git-auth-fix.vercel.app'
      }, 'https://pixelminds.tech'),
      'https://pixel-minds-git-auth-fix.vercel.app/'
    );
  });

  it('falls back to the configured canonical domain when window.location is unavailable', () => {
    assert.strictEqual(getCanonicalOrigin(null), CANONICAL_PRODUCTION_ORIGIN);
    assert.strictEqual(getAuthRedirectUrl('/', null), `${CANONICAL_PRODUCTION_ORIGIN}/`);
  });

  it('preserves an official active origin even when VITE_SITE_URL points elsewhere', () => {
    assert.strictEqual(
      getCanonicalOrigin(
        { hostname: 'pixel-minds.tech', origin: 'https://pixel-minds.tech' },
        'https://pixelmindss.vercel.app'
      ),
      'https://pixel-minds.tech'
    );
    assert.strictEqual(
      getAuthRedirectUrl(
        '/',
        { hostname: 'www.pixel-minds.tech', origin: 'https://www.pixel-minds.tech' },
        'https://pixelmindss.vercel.app'
      ),
      'https://www.pixel-minds.tech/'
    );
  });
});
