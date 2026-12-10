import React, { memo } from 'react';
import type { CafeMember } from '../../types/game';

type Props = {
  members: CafeMember[];
  onPick: (member: CafeMember) => void;
};

/** Quick-add bar for members active in the last 7 days. */
export const FrequentPlayersBar = memo(function FrequentPlayersBar({ members, onPick }: Props) {
  if (!members.length) return null;
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-0.5 px-0.5">
      {members.slice(0, 12).map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onPick(m)}
          className="shrink-0 min-h-8 px-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-[0.6875rem] font-bold text-amber-900 dark:text-amber-200 cursor-pointer"
        >
          {m.name}
        </button>
      ))}
    </div>
  );
});
