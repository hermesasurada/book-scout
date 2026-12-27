// Shared shapes, labels and small helpers for book rows on the client and in
// server components. No runtime-specific imports here.

export type Book = {
  id: number;
  isbn13: string;
  title: string;
  author: string;
  publisher: string;
  cover: string;
  aladinLink: string;
  pubDate?: string | null;
  category?: string | null;
  priceSales?: number | null;
  salesPoint?: number | null;
  reviewRank?: number | null;
  commentCount?: number | null;
  reviewCount?: number | null;
  checkedAt?: string | null;
  aladinStatus?: string | null;
  aladinPrice?: number | null;
  aladinCount?: number | null;
  /** When the current stock arrived; null if it was already there when first checked. */
  stockedAt?: string | null;
  checkAladinLink?: string | null;
  libraryStatus?: string | null;
  libraryDueDate?: string | null;
  libraryLocation?: string | null;
  libraryLink?: string | null;
};

export const aladinLabels: Record<string, string> = {
  in_stock: "재고 있음",
  out_of_stock: "재고 없음",
  unconfigured: "키 설정 필요",
  error: "확인 실패",
};

export const libraryLabels: Record<string, string> = {
  available: "대출 가능",
  loaned: "대출 중",
  not_found: "검색 안 됨",
  other_available: "다른 판본 · 대출 가능",
  other_loaned: "다른 판본 · 대출 중",
  other_edition: "다른 판본 있음",
  error: "확인 실패",
};

type Tone = "good" | "warn" | "bad" | "muted";

export function statusTone(status?: string | null): Tone {
  if (status === "in_stock" || status === "available" || status === "other_available") return "good";
  if (status === "loaned" || status === "other_loaned" || status === "other_edition" || status === "unconfigured") return "warn";
  if (status === "error") return "bad";
  return "muted";
}

// A book counts as library-available/loaned whether the match is the exact
// edition or a verified different edition of the same work.
export function libraryAvailable(status?: string | null) {
  return status === "available" || status === "other_available";
}

export function aladinStatusLabel(book: Pick<Book, "aladinStatus" | "aladinCount">) {
  if (book.aladinStatus === "in_stock" && book.aladinCount != null) return `재고 있음(${book.aladinCount.toLocaleString()}권)`;
  return aladinLabels[book.aladinStatus ?? ""] || "확인 전";
}

export function libraryStatusLabel(book: Pick<Book, "libraryStatus">) {
  return libraryLabels[book.libraryStatus ?? ""] || "확인 전";
}

// Aladin HTML-escapes ampersands in its URLs. React writes href values
// verbatim, so decode here too — rows stored before the provider fix still
// carry "&amp;".
export function cleanUrl(url?: string | null) {
  return (url || "").replace(/&amp;/g, "&");
}

// Deep link to the Bojeong library results for this title (mirrors the query
// the daily checker sends). Books without a checked availability have no
// library detail page, so only the search results are linkable.
function libraryUrl(title: string) {
  const params = new URLSearchParams({
    searchType: "SIMPLE",
    searchCategory: "BOOK",
    searchKey: "TITLE",
    searchKeyword: title.replace(/\s*[-–—].*$/, "").trim(),
    searchLibraryArr: "NU",
  });
  return `https://lib.yongin.go.kr/bojeong/menu/14328/program/30012/plusSearchResultList.do?${params}`;
}

export function aladinStoreHref(book: Pick<Book, "aladinStatus" | "checkAladinLink" | "aladinLink">) {
  if (book.aladinStatus !== "in_stock") return "";
  return cleanUrl(book.checkAladinLink || book.aladinLink);
}

export function libraryHref(book: Pick<Book, "libraryLink" | "libraryStatus" | "title">) {
  if (book.libraryLink) return book.libraryLink;
  return book.libraryStatus === "available" ? libraryUrl(book.title) : "";
}

// Aladin serves the same cover at several widths; lists only need a thumbnail.
export function thumb(url?: string | null) {
  return (url || "").replace("/cover500/", "/cover200/");
}

export function won(value?: number | null) {
  return value ? `${value.toLocaleString()}원` : "—";
}

// Discount of the 분당서현점 offline-store used copy against the sale price.
// Only in-stock books carry a store price.
export function usedDiscount(book: Pick<Book, "priceSales" | "aladinPrice">): number | null {
  if (!book.priceSales || !book.aladinPrice || book.aladinPrice >= book.priceSales) return null;
  return Math.round((1 - book.aladinPrice / book.priceSales) * 100);
}

const RECENT_STOCK_DAYS = 7;
const kstDay = (date: Date) => Math.floor((date.getTime() + 9 * 3600 * 1000) / 86400000);

// "오늘 입고" / "3일 전 입고" for stock that arrived within a week; "" otherwise.
export function recentStockLabel(book: Pick<Book, "stockedAt">, now = new Date()) {
  const date = parseDbTime(book.stockedAt);
  if (!date) return "";
  const days = kstDay(now) - kstDay(date);
  return days > RECENT_STOCK_DAYS ? "" : days <= 0 ? "오늘 입고" : `${days}일 전 입고`;
}

// Broad category from Aladin's "국내도서>과학>생명과학>…" path — the segment
// after the top mall, used for the category filter.
export function bookCategory(book: Pick<Book, "category">): string {
  const parts = (book.category || "").split(">").map((part) => part.trim()).filter(Boolean);
  return parts[1] ?? parts[0] ?? "";
}

// Aladin's own rating with the two review counts, e.g. "9.8 (11,32)".
export function ratingText(book: Pick<Book, "reviewRank" | "commentCount" | "reviewCount">) {
  if (!book.reviewRank) return "";
  const counts = book.commentCount != null || book.reviewCount != null ? ` (${book.commentCount ?? 0},${book.reviewCount ?? 0})` : "";
  return `${book.reviewRank.toFixed(1)}${counts}`;
}

/** Aladin's "중고 팔기" search for one book; "All" also covers foreign books. */
export function aladinSellLink(isbn13: string) {
  return `https://www.aladin.co.kr/shop/usedshop/wc2b_search.aspx?ActionType=1&SearchTarget=All&KeyWord=${isbn13}`;
}

// "매입가 7,400~9,300원" (중~최상), "매입가 2,400원" when every grade pays the
// same, "매입 불가"; "" when the book has not been looked up.
export function resaleLabel(quote: { resaleStatus: string | null; priceBest: number | null; priceFair: number | null }) {
  if (quote.resaleStatus === "refused") return "매입 불가";
  if (quote.resaleStatus === "unlisted") return "매입 정보 없음";
  if (!quote.priceBest) return "";
  const low = quote.priceFair && quote.priceFair < quote.priceBest ? `${quote.priceFair.toLocaleString()}~` : "";
  return `매입가 ${low}${quote.priceBest.toLocaleString()}원`;
}

// "피터 린치, 존 로스차일드 (지은이), 고영태 (옮긴이)" / "김초엽 지음" → the first
// author alone. (No \b after a role: it never matches next to Hangul.)
export function primaryAuthor(author: string) {
  return author
    .replace(/\([^)]*\)/g, " ")
    .split(/[,;|·]/)[0]
    .replace(/\s+(지음|옮김|엮음|편저|편역|편|저|글|그림|사진|감수|해설|외)\s*$/, "")
    .trim();
}

// SQLite CURRENT_TIMESTAMP is UTC without a zone marker.
export function parseDbTime(value?: string | null) {
  if (!value) return null;
  const date = new Date(value.endsWith("Z") ? value : `${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function relativeTime(value?: string | null) {
  const date = parseDbTime(value);
  if (!date) return "확인 전";
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "방금 전";
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / 1440)}일 전`;
}
