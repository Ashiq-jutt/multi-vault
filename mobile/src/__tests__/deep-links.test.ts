import { isTrustedDeepLink } from '../navigation/linking';

/**
 * Deep links arrive from outside the app, so anything that does not match the
 * expected shape must be dropped rather than navigated to.
 */
describe('isTrustedDeepLink', () => {
  it('accepts the app scheme', () => {
    expect(isTrustedDeepLink('multivault://vault')).toBe(true);
  });

  it('accepts a universal link on the real domain', () => {
    expect(isTrustedDeepLink('https://multivault.app/settings/devices')).toBe(true);
  });

  it('rejects a look-alike domain', () => {
    expect(isTrustedDeepLink('https://multivault.app.evil.com/vault')).toBe(false);
  });

  it('rejects an unexpected scheme', () => {
    expect(isTrustedDeepLink('javascript:alert(1)')).toBe(false);
    expect(isTrustedDeepLink('file:///etc/passwd')).toBe(false);
  });

  it('requires an instance link to carry a real uuid', () => {
    expect(
      isTrustedDeepLink('multivault://instance/01923f2a-6a1e-7c3a-9f00-1c2d3e4f5a6b'),
    ).toBe(true);
    expect(isTrustedDeepLink('multivault://instance/../../admin')).toBe(false);
    expect(isTrustedDeepLink('multivault://instance/')).toBe(false);
  });
});
