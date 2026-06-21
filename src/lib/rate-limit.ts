const MIN_INTERVAL_MS = 3000;
let lastRequestTime = 0;

export async function rateLimited<T>(fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const elapsed = now - lastRequestTime;

  if (elapsed < MIN_INTERVAL_MS) {
    await new Promise((resolve) => setTimeout(resolve, MIN_INTERVAL_MS - elapsed));
  }

  lastRequestTime = Date.now();
  return fn();
}

export function canMakeRequest(): boolean {
  return Date.now() - lastRequestTime >= MIN_INTERVAL_MS;
}

export function msUntilNextRequest(): number {
  const elapsed = Date.now() - lastRequestTime;
  return Math.max(0, MIN_INTERVAL_MS - elapsed);
}
