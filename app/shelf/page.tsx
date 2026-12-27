import { desc, eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "../../db";
import { books, purchases, resaleQuotes } from "../../db/schema";
import { SHELF_VIEW_COOKIE, shelfViewFrom } from "../../lib/shelfView";
import { Shelf, type ShelfBook } from "./Shelf";

export const metadata = { title: "내 서재" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ShelfPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const db = await getDb();
  const rows = await db
    .select({
      id: books.id,
      title: books.title,
      author: books.author,
      publisher: books.publisher,
      cover: books.cover,
      pubDate: books.pubDate,
      salesPoint: books.salesPoint,
      reviewRank: books.reviewRank,
      commentCount: books.commentCount,
      reviewCount: books.reviewCount,
      resaleStatus: resaleQuotes.status,
      priceBest: resaleQuotes.priceBest,
      priceFair: resaleQuotes.priceFair,
      purchasedAt: sql<string>`max(${purchases.purchasedAt})`,
      purchaseCount: sql<number>`count(*)`,
      condition: sql<string>`(SELECT condition FROM purchases p2 WHERE p2.book_id = ${books.id} ORDER BY p2.purchased_at DESC, p2.id DESC LIMIT 1)`,
      readState: sql<string>`CASE
        WHEN EXISTS (SELECT 1 FROM readings r WHERE r.book_id = ${books.id} AND r.status = 'reading') THEN 'reading'
        WHEN EXISTS (SELECT 1 FROM readings r WHERE r.book_id = ${books.id} AND r.status = 'finished') THEN 'finished'
        WHEN EXISTS (SELECT 1 FROM readings r WHERE r.book_id = ${books.id} AND r.status = 'stopped') THEN 'stopped'
        ELSE 'unread' END`,
    })
    .from(purchases)
    .innerJoin(books, eq(books.id, purchases.bookId))
    .leftJoin(resaleQuotes, eq(resaleQuotes.bookId, books.id))
    // 내 서재 holds every owned book, read or not; only books removed by hand stay out.
    .where(sql`NOT EXISTS (SELECT 1 FROM shelf_hidden h WHERE h.book_id = ${books.id})`)
    .groupBy(books.id)
    .orderBy(desc(sql`max(${purchases.purchasedAt})`), desc(books.id));
  const view = shelfViewFrom((await cookies()).get(SHELF_VIEW_COOKIE)?.value);
  const one = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "");
  return <Shelf books={rows.map((row) => ({ ...row, purchaseCount: Number(row.purchaseCount) })) as ShelfBook[]} initial={{ state: one("state"), year: one("year"), resale: one("resale"), q: one("q"), sort: one("sort"), dir: one("dir"), view }} />;
}
