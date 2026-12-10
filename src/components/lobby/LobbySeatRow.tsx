import React, { memo } from 'react';
import { GripVertical, X } from 'lucide-react';
import type { HomeLobbyPlayer } from '../../types/game';
import { toPersianDigits } from '../../utils/persian';

export type LobbySeatRowProps = {
  player: HomeLobbyPlayer;
  index: number;
  isReorderMode: boolean;
  isSelectedForMove: boolean;
  showClearBtn: boolean;
  isLast: boolean;
  onOpenPicker: () => void;
  onClearOrRemove: () => void;
  onReorderTap: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  children?: React.ReactNode; // checks / order columns area
};

export const LobbySeatRow = memo(function LobbySeatRow({
  player,
  index,
  isReorderMode,
  isSelectedForMove,
  showClearBtn,
  isLast,
  onOpenPicker,
  onClearOrRemove,
  onReorderTap,
  children,
}: LobbySeatRowProps) {
  return (
    <div
      className={`flex items-center gap-1 sm:gap-1.5 py-1 border-b border-slate-200/80 dark:border-white/8 last:border-0 ${
        isSelectedForMove ? 'bg-amber-500/10 rounded-lg' : ''
      }`}
    >
      <div className="min-w-0 flex items-center gap-1 flex-1">
        {isReorderMode ? (
          <button
            type="button"
            onClick={onReorderTap}
            className={`min-w-0 flex-1 text-right flex items-center gap-1.5 py-0.5 px-1 rounded-md transition-colors cursor-pointer ${
              isSelectedForMove
                ? 'text-[0.6875rem] sm:text-xs font-extrabold text-amber-700 dark:text-amber-300'
                : player.isSeatPlaceholder
                ? 'text-[0.6875rem] sm:text-xs font-medium text-slate-400 dark:text-slate-500 hover:bg-amber-500/10'
                : 'text-[0.6875rem] sm:text-xs font-bold text-slate-900 dark:text-slate-100 hover:bg-amber-500/10'
            }`}
            aria-label={`انتخاب ${player.name} برای جابه‌جایی`}
          >
            <GripVertical className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="min-w-[1.25rem] text-center font-extrabold tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
              {toPersianDigits(index + 1)}
            </span>
            <span className="truncate">
              {player.isSeatPlaceholder ? 'انتخاب بازیکن' : player.name}
            </span>
          </button>
        ) : (
          <>
            {showClearBtn && (
              <button
                type="button"
                onClick={onClearOrRemove}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-red-500/25 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                aria-label={`حذف ${player.name}`}
                title="حذف / خالی کردن صندلی"
              >
                <X className="w-4 h-4" strokeWidth={2.4} />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPicker}
              className="min-w-0 flex-1 text-right flex items-center gap-1.5 py-0.5 px-1 rounded-lg hover:bg-amber-500/10 transition-colors cursor-pointer"
            >
              <span
                className={`min-w-[1.375rem] h-6 px-1 rounded-md text-[0.6875rem] sm:text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                  player.isSeatPlaceholder
                    ? 'bg-slate-100 dark:bg-white/6 text-slate-500 dark:text-slate-400'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {toPersianDigits(index + 1)}
              </span>
              <span
                className={`truncate text-[0.6875rem] sm:text-xs ${
                  player.isSeatPlaceholder
                    ? 'font-medium text-slate-400 dark:text-slate-500'
                    : 'font-bold text-slate-900 dark:text-slate-100'
                }`}
              >
                {player.isSeatPlaceholder ? 'انتخاب بازیکن' : player.name}
              </span>
            </button>
          </>
        )}
      </div>
      {children}
    </div>
  );
});
