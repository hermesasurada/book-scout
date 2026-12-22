import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "../../../db";
import { books, checks, purchases, watchlist } from "../../../db/schema";
import { ensureBookForItem } from "../../../lib/catalog";
import { checkBook } from "../../../lib/watchCheck";
import { unwatch } from "../../../lib/watchlist";

const ADD_CHECK_TIMEOUT_MS = 15_000;

export async function GET() {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: books.id,
        isbn13: books.isbn13,
        title: books.title,
        author: books.author,
        publisher: books.publisher,
        cover: books.cover,
        aladinLink: books.aladinLink,
        aladinItemId: books.aladinItemId,
        pubDate: books.pubDate,
        category: books.category,
        priceSales: books.priceSales,
        salesPoint: books.salesPoint,
        reviewRank: books.reviewRank,
        commentCount: books.commentCount,
        reviewCount: books.reviewCount,
        createdAt: watchlist.addedAt,
        checkedAt: checks.checkedAt,
        aladinStatus: checks.aladinStatus,
        aladinPrice: checks.aladinPrice,
        aladinCount: checks.aladinCount,
        // First in-stock check since the last out-of-stock one.
        stockedAt: sql<string | null>`CASE WHEN ${checks.aladinStatus} = 'in_stock' THEN (
          SELECT min(c.checked_at) FROM checks c WHERE c.book_id = ${books.id} AND c.aladin_status = 'in_stock'
            AND c.checked_at > (SELECT max(o.checked_at) FROM checks o WHERE o.book_id = ${books.id} AND o.aladin_status = 'out_of_stock')
        ) END`,
        checkAladinLink: checks.aladinLink,
        libraryStatus: checks.libraryStatus,
        libraryDueDate: checks.libraryDueDate,
        libraryLocation: checks.libraryLocation,
        libraryLink: checks.libraryLink,
      })
      .from(watchlist)
      .innerJoin(books, eq(books.id, watchlist.bookId))
      .leftJoin(checks, sql`${checks.id} = (SELECT id FROM checks WHERE book_id = ${books.id} ORDER BY checked_at DESC, id DESC LIMIT 1)`)
      .orderBy(desc(watchlist.addedAt), desc(books.id));
    return Response.json({ books: rows });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "목록을 불러오지 못했습니다." }, { status: 500 });
  }
}

// Watch a book: { bookId } when it is already in the catalog, { itemId } for
// an Aladin search hit.
export async function POST(request: Request) {
  try {
    const input = (await request.json().catch(() => ({}))) as { bookId?: unknown; itemId?: unknown };
    const db = await getDb();
    const bookId = Number(input.bookId) || (input.itemId ? await ensureBookForItem(db, String(input.itemId)) : null);
    const [book] = bookId ? await db.select().from(books).where(eq(books.id, bookId)) : [];
    if (!book) return Response.json({ error: "알라딘에서 도서 정보를 찾지 못했습니다." }, { status: 404 });
    // Owned books are not watched — there is nothing left to find.
    const [owned] = await db.select({ id: purchases.id }).from(purchases).where(eq(purchases.bookId, book.id)).limit(1);
    if (owned) return Response.json({ error: "이미 보유한 책입니다." }, { status: 409 });
    const [watched] = await db.insert(watchlist).values({ bookId: book.id }).onConflictDoNothing().returning();
    if (!watched) return Response.json({ error: "이미 관심도서에 있습니다." }, { status: 409 });
    // Check right away so the book doesn't sit unknown until the next daily run.
    // The book is already saved: a slow or failed check is left to that run.
    await Promise.race([
      checkBook(db, book, false).catch(() => null),
      new Promise((resolve) => setTimeout(resolve, ADD_CHECK_TIMEOUT_MS)),
    ]);
    return Response.json({ book }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "도서를 저장하지 못했습니다." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return Response.json({ error: "잘못된 도서 번호입니다." }, { status: 400 });
  await unwatch(await getDb(), id);
  return Response.json({ ok: true });
}
