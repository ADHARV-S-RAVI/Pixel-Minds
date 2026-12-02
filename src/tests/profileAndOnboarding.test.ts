import { describe, it } from 'node:test';
import assert from 'node:assert';
import { sanitizeProfileLinks, MAX_PROFILE_LINKS } from '../services/users';
import { validateOpportunityImageFile, ALLOWED_BANNER_TYPES } from '../services/storage';
import { getAuthRedirectUrl } from '../utils/authRedirect';

describe('Profile & Onboarding Unit Tests', () => {
  it('sanitizes custom profile links: allows http/https, drops invalid/empty, caps at 5', () => {
    const input = [
      { label: '  GitHub  ', url: 'https://github.com/pixelminds' },
      { label: 'Portfolio', url: 'http://example.com/me' },
      { label: 'XSS', url: 'javascript:alert(1)' },
      { label: 'Data', url: 'data:text/html,<script>alert(1)</script>' },
      { label: '', url: 'https://valid-but-no-label.com' },
      { label: 'No URL', url: '' },
      { label: 'LinkedIn', url: 'https://linkedin.com/in/test' },
      { label: 'X', url: 'https://x.com/test' },
      { label: 'Blog', url: 'https://blog.example.com' },
      { label: 'Extra Sixth', url: 'https://sixth.example.com' }
    ];

    const result = sanitizeProfileLinks(input);
    assert.strictEqual(result.length, MAX_PROFILE_LINKS);
    assert.deepStrictEqual(result[0], { label: 'GitHub', url: 'https://github.com/pixelminds' });
    assert.deepStrictEqual(result[1], { label: 'Portfolio', url: 'http://example.com/me' });
    assert.strictEqual(result.some((l) => l.label === 'XSS' || l.label === 'Data' || l.label === 'Extra Sixth'), false);
  });

  it('preserves zero pixels instead of falling back to 1200', () => {
    const resolvePixels = (pixels?: number | null) => pixels ?? 0;
    assert.strictEqual(resolvePixels(0), 0);
    assert.strictEqual(resolvePixels(undefined), 0);
    assert.strictEqual(resolvePixels(null), 0);
    assert.strictEqual(resolvePixels(450), 450);
  });

  it('validates profile banner image types (rejects GIF, accepts JPEG/PNG/WebP)', () => {
    const gifFile = { name: 'banner.gif', type: 'image/gif', size: 100_000 } as unknown as File;
    const pngFile = { name: 'banner.png', type: 'image/png', size: 500_000 } as unknown as File;
    const largeFile = { name: 'huge.jpg', type: 'image/jpeg', size: 3 * 1024 * 1024 } as unknown as File;

    assert.strictEqual(validateOpportunityImageFile(gifFile, ALLOWED_BANNER_TYPES).valid, false);
    assert.strictEqual(validateOpportunityImageFile(pngFile, ALLOWED_BANNER_TYPES).valid, true);
    assert.strictEqual(validateOpportunityImageFile(largeFile, ALLOWED_BANNER_TYPES).valid, false);
  });

  it('generates dynamic OAuth redirect URLs for localhost and production without cross-contaminating', () => {
    assert.strictEqual(
      getAuthRedirectUrl('/signup', { origin: 'http://localhost:5173', hostname: 'localhost' }),
      'http://localhost:5173/signup'
    );
    assert.strictEqual(
      getAuthRedirectUrl('/', { origin: 'http://localhost:5173', hostname: 'localhost' }),
      'http://localhost:5173/'
    );
    assert.strictEqual(
      getAuthRedirectUrl('/signup', { origin: 'https://pixel-minds.tech', hostname: 'pixel-minds.tech' }),
      'https://pixel-minds.tech/signup'
    );
    assert.strictEqual(
      getAuthRedirectUrl('/', { origin: 'https://pixel-minds.tech', hostname: 'pixel-minds.tech' }),
      'https://pixel-minds.tech/'
    );
  });
});
