export interface TimeRange {
  startMs: number;
  endMs: number;
}

/** Parse natural-language time ranges like "minute 5-10", "5:00 to 8:30", "from 2:15" */
export function parseTimeRange(question: string): TimeRange | null {
  const normalized = question.toLowerCase().trim();

  // "minute 5-10" or "minutes 5 to 10"
  const minuteRange = normalized.match(
    /minutes?\s+(\d+)\s*(?:-|to|–|—)\s*(\d+)/
  );
  if (minuteRange) {
    const startMin = parseInt(minuteRange[1], 10);
    const endMin = parseInt(minuteRange[2], 10);
    return {
      startMs: startMin * 60_000,
      endMs: endMin * 60_000,
    };
  }

  // "5:00-8:30" or "5:00 to 8:30" or "from 5:00 to 8:30"
  const clockRange = normalized.match(
    /(?:from\s+)?(\d{1,2}:\d{2}(?::\d{2})?)\s*(?:-|to|–|—)\s*(\d{1,2}:\d{2}(?::\d{2})?)/
  );
  if (clockRange) {
    return {
      startMs: parseClockToMs(clockRange[1]),
      endMs: parseClockToMs(clockRange[2]),
    };
  }

  // "at 5:30" or "around minute 7"
  const singleMinute = normalized.match(/(?:at|around)\s+minute\s+(\d+)/);
  if (singleMinute) {
    const min = parseInt(singleMinute[1], 10);
    return {
      startMs: min * 60_000,
      endMs: (min + 2) * 60_000,
    };
  }

  const singleClock = normalized.match(/(?:at|around)\s+(\d{1,2}:\d{2}(?::\d{2})?)/);
  if (singleClock) {
    const ms = parseClockToMs(singleClock[1]);
    return {
      startMs: Math.max(0, ms - 30_000),
      endMs: ms + 90_000,
    };
  }

  return null;
}

function parseClockToMs(clock: string): number {
  const parts = clock.split(':').map(Number);
  if (parts.length === 2) {
    return (parts[0] * 60 + parts[1]) * 1000;
  }
  if (parts.length === 3) {
    return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }
  return 0;
}

export function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function sliceTranscriptByTime(
  segments: { startMs: number; durationMs: number; text: string }[],
  range: TimeRange
): string {
  const filtered = segments.filter(
    (seg) =>
      seg.startMs < range.endMs &&
      seg.startMs + seg.durationMs > range.startMs
  );
  return filtered.map((s) => `[${formatMs(s.startMs)}] ${s.text}`).join('\n');
}
