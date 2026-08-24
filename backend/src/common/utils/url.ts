/**
 * Validation for user-supplied custom-service URLs.
 *
 * Rejecting private/loopback/link-local targets closes a server-side request
 * forgery vector: without it, a "custom service" could be pointed at cloud
 * metadata endpoints or internal hosts.
 */
const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./, // link-local, incl. cloud metadata 169.254.169.254
  /^::1$/,
  /^\[?fc00:/i,
  /^\[?fe80:/i,
  /\.local$/i,
  /\.internal$/i,
];

export type UrlValidation = { ok: true; normalized: string } | { ok: false; reason: string };

export function validateCustomServiceUrl(input: string): UrlValidation {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { ok: false, reason: 'That does not look like a valid web address.' };
  }

  if (url.protocol !== 'https:') {
    return {
      ok: false,
      reason: 'Only https:// addresses are supported, so your session is always encrypted.',
    };
  }

  if (BLOCKED_HOST_PATTERNS.some((pattern) => pattern.test(url.hostname))) {
    return { ok: false, reason: 'Private and local network addresses cannot be added.' };
  }

  if (url.username || url.password) {
    return {
      ok: false,
      reason: 'Addresses containing credentials are not accepted. Sign in inside the instance instead.',
    };
  }

  url.hash = '';
  return { ok: true, normalized: url.toString() };
}

/** Human-friendly label suggestion derived from a URL, e.g. "app.example.com" → "Example". */
export function suggestLabelFromUrl(input: string): string {
  try {
    const { hostname } = new URL(input);
    const parts = hostname.replace(/^www\./, '').split('.');
    const core = parts.length > 2 ? parts[parts.length - 2] : parts[0];
    return core.charAt(0).toUpperCase() + core.slice(1);
  } catch {
    return 'Web service';
  }
}
