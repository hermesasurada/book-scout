"use client";
/* eslint-disable @next/next/no-img-element -- cover URLs are supplied dynamically by Aladin */

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import type { AladinSearchBook } from "../../lib/providers";
import { Icon } from "./Icon";
import { notifyBooksChanged, toast, toastError } from "./Toaster";
import { send } from "./api";

// Global "find a book on Aladin" field. It sits in the header on every page so
// adding a book is always the first thing under the menu.
export function AddBookSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AladinSearchBook[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const open = results !== null || error !== "";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
      if (event.key === "Escape") dismiss();
    };
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) dismiss();
    };
    const dismiss = () => {
      setResults(null);
      setError("");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  async function search(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    setSearching(true);
    setError("");
    try {
      const { books } = await send<{ books: AladinSearchBook[] }>(`/api/aladin/search?q=${encodeURIComponent(q)}`);
      setResults(books);
      if (!books.length) setError("알라딘에서 검색 결과를 찾지 못했습니다.");
    } catch (caught) {
      setResults(null);
      setError(caught instanceof Error && caught.message ? caught.message : "검색하지 못했습니다.");
    } finally {
      setSearching(false);
    }
  }

  // Open the book page (reading, owning and watching all start there).
  async function openBook(book: AladinSearchBook) {
    setAdding(book.itemId);
    try {
      const { bookId } = await send<{ bookId: number }>("/api/books/resolve", "POST", { itemId: book.itemId });
      setResults(null);
      router.push(`/books/${bookId}`);
    } catch (caught) {
      toastError(caught, "도서 정보를 불러오지 못했습니다.");
    } finally {
      setAdding(null);
    }
  }

  async function addToWatchlist(book: AladinSearchBook) {
    setAdding(book.itemId);
    try {
      await send("/api/books", "POST", { itemId: book.itemId });
      toast(`‘${book.title}’을 관심도서에 담았습니다.`);
      setResults((current) => current?.filter((item) => item !== book) ?? null);
      notifyBooksChanged();
    } catch (caught) {
      toastError(caught, "저장하지 못했습니다.");
    } finally {
      setAdding(null);
    }
  }

  return (
    <div ref={rootRef} className="relative w-full max-w-xl">
      <form onSubmit={search} className="relative">
        <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <label className="sr-only-x" htmlFor="add-book-query">알라딘에서 책 찾기</label>
        <input
          ref={inputRef}
          id="add-book-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="책 제목, 저자, ISBN으로 알라딘 검색"
          className="field h-9 w-full pl-9 pr-20"
          autoComplete="off"
        />
        <button
          className="btn btn-primary absolute right-1 top-1/2 h-7 -translate-y-1/2 px-2.5 text-[12px]"
          disabled={searching || query.trim().length < 2}
        >
          {searching ? "검색 중" : "검색"}
        </button>
      </form>

      {open && (
        <div className="card absolute inset-x-0 top-11 z-40 max-h-[70vh] overflow-y-auto p-1.5 shadow-xl">
          {error ? (
            <p className="px-3 py-6 text-center text-[13px] text-muted">{error}</p>
          ) : (
            <ul>
              {results?.map((book) => (
                <li key={book.itemId} className="flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-sunken">
                  <div className="cover h-[52px] w-9">{book.cover ? <img src={book.cover} alt="" /> : null}</div>
                  <button className="min-w-0 flex-1 text-left" onClick={() => void openBook(book)} disabled={adding !== null}>
                    <span className="block truncate text-[13.5px] font-semibold hover:underline hover:underline-offset-4">{book.title}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {[book.author, book.publisher, book.pubDate?.slice(0, 4)].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                  <button
                    className="btn h-7 px-2.5 text-[12px]"
                    onClick={() => void addToWatchlist(book)}
                    disabled={adding !== null}
                  >
                    <Icon name="bookmark" />
                    {adding === (book.itemId) ? "담는 중" : "관심도서"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
