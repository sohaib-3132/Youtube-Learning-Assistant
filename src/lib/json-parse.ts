/** Extract and parse JSON from Gemini responses (may include markdown fences). */
export function parseJsonFromAi<T>(text: string): T {
  const trimmed = text.trim();

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const jsonStr = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    const objectMatch = jsonStr.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (objectMatch) {
      return JSON.parse(objectMatch[0]) as T;
    }
    throw new Error('Failed to parse AI response as JSON.');
  }
}
