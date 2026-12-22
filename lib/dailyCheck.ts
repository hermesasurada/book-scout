// The daily run takes minutes, so allow a margin past 24 hours before calling it late.
const STALE_AFTER_MS = 26 * 60 * 60 * 1000;

// checked_at is SQLite CURRENT_TIMESTAMP: UTC, "YYYY-MM-DD HH:MM:SS".
export function isDailyCheckStale(lastRunAt: string | null, now = new Date()): boolean {
  if (!lastRunAt) return false;
  return now.getTime() - Date.parse(`${lastRunAt.replace(" ", "T")}Z`) > STALE_AFTER_MS;
}

const REFRESH_CYCLE_DAYS = 7;

// The seventh of the watched books whose Aladin details are oldest: refreshing
// them on each full run keeps ratings, reviews and sales points within a week.
export function dueForRefresh(books: Array<{ id: number; detailsAt: string | null }>): Set<number> {
  const oldestFirst = [...books].sort((a, b) => (a.detailsAt ?? "").localeCompare(b.detailsAt ?? "") || a.id - b.id);
  return new Set(oldestFirst.slice(0, Math.ceil(books.length / REFRESH_CYCLE_DAYS)).map((book) => book.id));
}
