"use client";

import type { SortDirection } from "../../lib/listSort";
import { Icon, type IconName } from "./Icon";

// Filter, search, sort and view controls shared by 독서 기록, 내 서재, 관심도서 and 통계.

export function FilterTabs<K extends string>({ label, items, value, counts, onChange }: {
  label: string;
  items: Array<{ key: K; label: string }>;
  value: K;
  counts?: Record<K, number>;
  onChange: (key: K) => void;
}) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      <div className="seg" role="group" aria-label={label}>
        {items.map((item) => (
          <button key={item.key} aria-pressed={value === item.key} onClick={() => onChange(item.key)}>
            {item.label}
            {counts && <span className="count">{counts[item.key]}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative min-w-40 flex-1 sm:max-w-64">
      <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
      <input className="field w-full pl-8 pr-7" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={label} />
      {value && (
        <button className="icon-btn absolute right-0.5 top-1/2 size-7 -translate-y-1/2" onClick={() => onChange("")} aria-label="검색어 지우기">
          <Icon name="x" className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function SortControl<K extends string>({ options, sort, dir, onSort, onDir }: {
  options: Array<[K, string]>;
  sort: K;
  dir: SortDirection;
  onSort: (sort: K) => void;
  onDir: (dir: SortDirection) => void;
}) {
  const asc = dir === "asc";
  return (
    <div className="flex items-center">
      <select className="field rounded-r-none" value={sort} onChange={(event) => onSort(event.target.value as K)} aria-label="정렬 기준">
        {options.map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </select>
      <button
        className="field -ml-px grid w-8 place-items-center rounded-l-none px-0 hover:bg-sunken"
        onClick={() => onDir(asc ? "desc" : "asc")}
        aria-label={asc ? "오름차순 (눌러서 내림차순)" : "내림차순 (눌러서 오름차순)"}
        title={asc ? "오름차순" : "내림차순"}
      >
        <Icon name={asc ? "arrowUp" : "arrowDown"} className="size-3.5" />
      </button>
    </div>
  );
}

export const LIST_OR_GRID: Array<{ key: "list" | "grid"; label: string; icon: IconName }> = [
  { key: "list", label: "목록 보기", icon: "list" },
  { key: "grid", label: "표지 보기", icon: "grid" },
];

export function ViewToggle<K extends string>({ options, value, onChange }: { options: Array<{ key: K; label: string; icon: IconName }>; value: K; onChange: (view: K) => void }) {
  return (
    <div className="seg ml-auto shrink-0" role="group" aria-label="보기 방식">
      {options.map((option) => (
        <button key={option.key} aria-pressed={value === option.key} onClick={() => onChange(option.key)} aria-label={option.label} title={option.label}>
          <Icon name={option.icon} className="size-4" />
        </button>
      ))}
    </div>
  );
}
