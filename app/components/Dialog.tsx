"use client";

import { type ReactNode, type RefObject, useEffect } from "react";
import { Icon } from "./Icon";

// Modal shell: opens on mount, closes on Escape or a click outside. Close it
// with `ref.current?.close()`; onClose then unmounts it.
export function Dialog({ ref, onClose, width, children }: { ref: RefObject<HTMLDialogElement | null>; onClose: () => void; width: string; children: ReactNode }) {
  useEffect(() => {
    ref.current?.showModal();
  }, [ref]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      className="m-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
      style={{ width: `min(${width}, calc(100vw - 24px))` }}
    >
      {children}
    </dialog>
  );
}

export function DialogHeader({ label, title, note }: { label: string; title: string; note?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12px] text-muted">{label}</p>
        <h2 className="truncate text-[16px] font-bold">{title}</h2>
        {note && <p className="truncate text-[12.5px] text-muted">{note}</p>}
      </div>
      <button type="button" className="icon-btn" onClick={(event) => event.currentTarget.closest("dialog")?.close()} aria-label="닫기">
        <Icon name="x" />
      </button>
    </div>
  );
}
