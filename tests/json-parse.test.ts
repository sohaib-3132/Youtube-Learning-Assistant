import { describe, it, expect } from 'vitest';
import { parseJsonFromAi } from '../src/lib/json-parse';

describe('parseJsonFromAi', () => {
  it('parses raw JSON', () => {
    const result = parseJsonFromAi<{ foo: string }>('{"foo": "bar"}');
    expect(result.foo).toBe('bar');
  });

  it('parses JSON inside markdown fences', () => {
    const input = '```json\n{"questions": [{"type": "mcq"}]}\n```';
    const result = parseJsonFromAi<{ questions: { type: string }[] }>(input);
    expect(result.questions).toHaveLength(1);
  });

  it('extracts JSON object from surrounding text', () => {
    const input = 'Here is the quiz:\n{"questions": []}\nEnjoy!';
    const result = parseJsonFromAi<{ questions: unknown[] }>(input);
    expect(result.questions).toEqual([]);
  });

  it('throws on invalid JSON', () => {
    expect(() => parseJsonFromAi('not json')).toThrow();
  });
});
