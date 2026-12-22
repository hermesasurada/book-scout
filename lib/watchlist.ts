import { eq } from "drizzle-orm";
import type { Db } from "../db";
import { watchlist } from "../db/schema";

// Take a book off 관심도서. Owned and finished books are not watched, so every
// path that records a purchase or a finish calls this. True if it was watched.
export async function unwatch(db: Db, bookId: number) {
  const removed = await db.delete(watchlist).where(eq(watchlist.bookId, bookId)).returning({ bookId: watchlist.bookId });
  return removed.length > 0;
}
