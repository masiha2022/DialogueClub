import React, { memo } from 'react';
import type { CafeMember } from '../../types/game';
import { findDuplicateMemberGroups } from '../../utils/memberIndex';

type Props = {
  members: CafeMember[];
  onMerge?: (keep: CafeMember, drop: CafeMember) => void;
};

export const DuplicateMembersHint = memo(function DuplicateMembersHint({ members, onMerge }: Props) {
  const groups = findDuplicateMemberGroups(members).slice(0, 3);
  if (!groups.length) return null;
  return (
    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[0.6875rem] space-y-1.5">
      <div className="font-extrabold text-amber-900 dark:text-amber-200">
        احتمال عضو تکراری (شماره یکسان)
      </div>
      {groups.map((g) => (
        <div key={g.map((x) => x.id).join('-')} className="flex flex-wrap items-center gap-1 text-slate-700 dark:text-slate-300">
          {g.map((m, i) => (
            <span key={m.id} className="font-bold">
              {m.name}
              {i < g.length - 1 ? ' · ' : ''}
            </span>
          ))}
          {onMerge && g.length >= 2 && (
            <button
              type="button"
              className="mr-auto px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-extrabold cursor-pointer"
              onClick={() => onMerge(g[0], g[1])}
            >
              ادغام پیشنهادی
            </button>
          )}
        </div>
      ))}
    </div>
  );
});
