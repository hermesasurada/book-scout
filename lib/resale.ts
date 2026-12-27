import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db";
import { books, resaleQuotes } from "../db/schema";
import { lookupResale } from "./providers";

// Ask Aladin what it pays for every 내 서재 book, or just one. eBooks cannot be
// sold. A failed lookup keeps the previous quote and its date.
export async function refreshResale(db: Db, bookId?: number) {
  const targets = await db
    .select({ id: books.id, isbn13: books.isbn13, itemId: books.aladinItemId })
    .from(books)
    .where(
      and(
        bookId ? eq(books.id, bookId) : undefined,
        sql`EXISTS (SELECT 1 FROM purchases p WHERE p.book_id = ${books.id} AND p.condition <> 'ebook')`,
        sql`NOT EXISTS (SELECT 1 FROM shelf_hidden h WHERE h.book_id = ${books.id})`,
      ),
    );
  let failed = 0;
  for (const book of targets) {
    const quote = await lookupResale(book.isbn13, book.itemId).catch(() => null);
    if (!quote) {
      failed += 1;
      continue;
    }
    const row = { ...quote, checkedAt: sql`CURRENT_TIMESTAMP` };
    await db.insert(resaleQuotes).values({ bookId: book.id, ...row }).onConflictDoUpdate({ target: resaleQuotes.bookId, set: row });
  }
  return { checked: targets.length - failed, failed };
}
