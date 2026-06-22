/** Allowed fetch origins — hardcoded allowlist per security plan */
export const ALLOWED_ORIGINS = [
  'https://www.youtube.com',
  'https://youtube.com',
  'https://*.googlevideo.com',
  'https://generativelanguage.googleapis.com',
] as const;

function originMatchesPattern(origin: string, pattern: string): boolean {
  if (pattern.includes('*')) {
    const [scheme, hostPattern] = pattern.split('://');
    if (!hostPattern) return false;
    const suffix = hostPattern.replace('*', '');
    return origin.startsWith(`${scheme}://`) && origin.endsWith(suffix);
  }
  return origin === pattern;
}

export function isAllowedUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ALLOWED_ORIGINS.some((pattern) => originMatchesPattern(parsed.origin, pattern));
  } catch {
    return false;
  }
}

export async function allowedFetch(
  url: string,
  init?: RequestInit
): Promise<Response> {
  if (!isAllowedUrl(url)) {
    throw new Error('Request blocked: URL not in allowlist');
  }
  return fetch(url, init);
}

export function sanitizeError(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes('API key') || msg.includes('api_key') || msg.includes('x-goog-api-key')) {
      return 'API request failed. Check your API key in extension settings.';
    }
    if (msg.includes('quota') || msg.includes('429')) {
      return 'API quota exceeded. Please try again later.';
    }
    if (msg.includes('403') || msg.includes('permission')) {
      return 'API access denied. Verify your Gemini API key is valid and enabled.';
    }
    return msg.length > 200 ? msg.slice(0, 200) + '…' : msg;
  }
  return 'An unexpected error occurred.';
}
