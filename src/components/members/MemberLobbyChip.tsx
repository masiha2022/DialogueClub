import React, { memo } from 'react';
import type { CafeMember } from '../../types/game';

type Props = {
  member: CafeMember;
  isInLobby: boolean;
  onToggle: () => void;
};

/** Minimal-view name chip for lobby selection. */
export const MemberLobbyChip = memo(function MemberLobbyChip({
  member,
  isInLobby,
  onToggle,
}: Props) {
  return (
    <button
      type="button"
      aria-pressed={isInLobby}
      onClick={onToggle}
      className={`min-h-10 pr-[3px] pl-[3px] pt-1.5 pb-[6px] rounded-xl border text-xs sm:text-sm whitespace-nowrap transition-colors cursor-pointer ${
        isInLobby
          ? 'border-emerald-500/50 bg-emerald-500/18 text-emerald-900 dark:text-emerald-200 font-extrabold'
          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908] hover:bg-slate-100 dark:hover:bg-white/8 text-slate-800 dark:text-slate-100 font-bold'
      }`}
    >
      {member.name}
    </button>
  );
});
