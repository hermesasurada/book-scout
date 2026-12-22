"use client";
/* eslint-disable @next/next/no-img-element -- cover URLs are supplied dynamically by Aladin */

import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { AladinSearchBook } from "../../lib/providers";
import { Dialog, DialogHeader } from "./Dialog";
import { toast, toastError } from "./Toaster";
import { send } from "./api";

// Pick the Aladin edition for a reading record imported without a match.
export function LinkEditionDialog({ readingId, title, author, onClose }: { readingId: number; title: string; author: string; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState(title.split(/\s[-–—]\s|\s?\(/)[0]);
  const [results, setResults] = useState<AladinSearchBook[] | null>(null);
  const [busy, setBusy] = useState(false);

  const search = useCallback(async (q: string) => {
    setBusy(true);
    try {
      const { books } = await send<{ books: AladinSearchBook[] }>(`/api/aladin/search?q=${encodeURIComponent(q)}`);
      setResults(books);
    } catch {
      setResults([]);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    // Start with the record's own title so most links are one click.
    const initial = title.split(/\s[-–—]\s|\s?\(/)[0].trim();
    if (initial.length < 2) return;
    const timer = window.setTimeout(() => void search(initial), 0);
    return () => window.clearTimeout(timer);
  }, [search, title]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length >= 2) await search(query.trim());
  }

  async function link(book: AladinSearchBook) {
    setBusy(true);
    try {
      const { bookId } = await send<{ bookId: number }>("/api/books/resolve", "POST", { itemId: book.itemId });
      await send(`/api/readings/${readingId}`, "PATCH", { bookId });
      toast("판본을 연결했습니다.");
      router.refresh();
      dialog.current?.close();
    } catch (error) {
      toastError(error, "연결하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog ref={dialog} onClose={onClose} width="560px">
      <div className="p-5">
        <DialogHeader label="판본 연결" title={title} note={author} />
        <form onSubmit={submit} className="mt-4 flex gap-2">
          <input className="field h-9 flex-1" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="알라딘 검색어" />
          <button className="btn btn-primary h-9" disabled={busy || query.trim().length < 2}>검색</button>
        </form>
        <ul className="mt-3 max-h-[50vh] overflow-y-auto">
          {results?.length === 0 && <li className="py-6 text-center text-[13px] text-muted">검색 결과가 없습니다.</li>}
          {results?.map((book) => (
            <li key={book.itemId}>
              <button
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-sunken disabled:opacity-50"
                onClick={() => void link(book)}
                disabled={busy}
              >
                <span className="cover h-[52px] w-9">{book.cover ? <img src={book.cover} alt="" /> : null}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{book.title}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {[book.author, book.publisher, book.pubDate?.slice(0, 4)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="text-[12px] text-accent">선택</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
