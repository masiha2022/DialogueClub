import React, { memo } from 'react';
import { Search, X } from 'lucide-react';

type Props = {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
};

/** Shared search field for club members list (extracted for reuse / lighter parent). */
export const MembersSearchBar = memo(function MembersSearchBar({
  value,
  onChange,
  placeholder = 'جستجوی نام یا شماره…',
}: Props) {
  return (
    <div className="relative flex-1 min-w-0">
      <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] pr-9 pl-9 text-sm font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
      />
      {value.trim() && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          aria-label="پاک کردن جستجو"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
});
