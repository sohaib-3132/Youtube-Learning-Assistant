import { describe, it, expect } from 'vitest';
import { isAllowedUrl, sanitizeError } from '../src/lib/security';

describe('security', () => {
  it('allows YouTube URLs', () => {
    expect(isAllowedUrl('https://www.youtube.com/watch?v=abc')).toBe(true);
    expect(isAllowedUrl('https://www.youtube.com/api/timedtext?v=abc')).toBe(true);
  });

  it('allows Gemini API URLs', () => {
    expect(isAllowedUrl('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent')).toBe(true);
  });

  it('blocks arbitrary URLs', () => {
    expect(isAllowedUrl('https://evil.com/steal')).toBe(false);
    expect(isAllowedUrl('https://api.openai.com/v1/chat')).toBe(false);
  });

  it('sanitizes API key errors', () => {
    const msg = sanitizeError(new Error('Request failed: x-goog-api-key invalid'));
    expect(msg).not.toContain('x-goog-api-key');
    expect(msg).toContain('API key');
  });

  it('truncates long error messages', () => {
    const long = 'x'.repeat(300);
    const msg = sanitizeError(new Error(long));
    expect(msg.length).toBeLessThanOrEqual(201);
  });
});
