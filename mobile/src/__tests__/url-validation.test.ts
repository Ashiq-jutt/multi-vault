import { suggestLabelFromUrl, validateCustomServiceUrl } from '../../../backend/src/common/utils/url';

/**
 * The custom-service URL guard is shared logic in spirit with the backend, and
 * it closes a server-side request forgery vector. These cases are the ones that
 * matter most, so they are asserted explicitly.
 */
describe('validateCustomServiceUrl', () => {
  it('accepts a normal https address', () => {
    const result = validateCustomServiceUrl('https://app.example.com/dashboard');
    expect(result.ok).toBe(true);
  });

  it('rejects http, so a session is never sent in the clear', () => {
    const result = validateCustomServiceUrl('http://example.com');
    expect(result.ok).toBe(false);
  });

  it.each([
    ['cloud metadata', 'https://169.254.169.254/latest/meta-data'],
    ['loopback', 'https://127.0.0.1/admin'],
    ['private class A', 'https://10.0.0.5/'],
    ['private class C', 'https://192.168.1.1/'],
    ['localhost', 'https://localhost:8080/'],
    ['mDNS', 'https://printer.local/'],
  ])('rejects %s addresses', (_label, url) => {
    expect(validateCustomServiceUrl(url).ok).toBe(false);
  });

  it('rejects credentials embedded in the URL', () => {
    const result = validateCustomServiceUrl('https://user:secret@example.com');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/credentials/i);
  });

  it('strips the fragment when normalising', () => {
    const result = validateCustomServiceUrl('https://example.com/app#token=abc');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized).not.toContain('#');
  });
});

describe('suggestLabelFromUrl', () => {
  it('derives a readable label from a host', () => {
    expect(suggestLabelFromUrl('https://app.example.com')).toBe('Example');
    expect(suggestLabelFromUrl('https://www.acme.com')).toBe('Acme');
  });

  it('falls back rather than throwing on nonsense', () => {
    expect(suggestLabelFromUrl('not a url')).toBe('Web service');
  });
});
