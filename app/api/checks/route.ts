import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { books, watchlist } from "../../../db/schema";
import { checkBook } from "../../../lib/watchCheck";

// Check every watched book, or just { bookId }. Only watched books are
// checked; owned or merely-read books are not.
export async function POST(request: Request) {
  const { bookId } = (await request.json().catch(() => ({}))) as { bookId?: number };
  const db = await getDb();
  const watched = db.select({ book: books }).from(watchlist).innerJoin(books, eq(books.id, watchlist.bookId));
  const targets = bookId ? await watched.where(eq(books.id, bookId)) : await watched;
  for (const { book } of targets) await checkBook(db, book, Boolean(bookId));
  return Response.json({ checked: targets.length });
}
