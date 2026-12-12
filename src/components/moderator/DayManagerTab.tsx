import React, { useMemo, useState } from 'react';
import { Gavel, RefreshCw, UserX, Vote } from 'lucide-react';
import type { ActiveGameSession, PlayerTrackerState, RoleDefinition } from '../../types/game';
import { toPersianDigits } from '../../utils/persian';

export type DayVotePayload = {
  nominee: number | null;
  votes: Record<number, number>; // voter -> target
  eliminated: number | null;
  summary: string;
};

interface DayManagerTabProps {
  session: ActiveGameSession | null;
  roundNumber: number;
  players: PlayerTrackerState[];
  onKick: (playerNumber: number) => void;
  onSwitchRole: (playerNumber: number, role: RoleDefinition) => void;
  onApplyDayVote: (payload: DayVotePayload) => void;
}

export const DayManagerTab: React.FC<DayManagerTabProps> = ({
  session,
  roundNumber,
  players,
  onKick,
  onSwitchRole,
  onApplyDayVote,
}) => {
  const alive = players.filter((p) => p.isAlive);
  const [nominee, setNominee] = useState<number | null>(null);
  const [votes, setVotes] = useState<Record<number, number>>({});
  const [switchSeat, setSwitchSeat] = useState<number | null>(null);
  const [switchRoleId, setSwitchRoleId] = useState('');

  const roles = useMemo(() => {
    const list = session?.rolesUsed?.length
      ? session.rolesUsed
      : session?.deck.map((d) => d.role).filter(Boolean) ?? [];
    const byId = new Map<string, RoleDefinition>();
    list.forEach((r) => {
      if (r?.id) byId.set(r.id, r);
    });
    return Array.from(byId.values());
  }, [session]);

  const roleName = (n: number) =>
    session?.deck.find((d) => d.playerNumber === n)?.role?.name ?? '—';

  const label = (n: number) => {
    const p = players.find((x) => x.playerNumber === n);
    return `${toPersianDigits(n)}. ${p?.playerName ?? 'بازیکن'} · ${roleName(n)}`;
  };

  const tally = useMemo(() => {
    const counts: Record<number, number> = {};
    Object.values(votes).forEach((target) => {
      counts[target] = (counts[target] ?? 0) + 1;
    });
    return counts;
  }, [votes]);

  const handleConfirmVote = () => {
    let eliminated: number | null = nominee;
    if (nominee !== null) {
      const v = tally[nominee] ?? 0;
      // اکثریت ساده از زنده‌ها (بدون خودش اختیاری)
      if (v < Math.ceil(alive.length / 2)) {
        eliminated = null;
      }
    }
    const summary =
      eliminated !== null
        ? `روز ${toPersianDigits(roundNumber)}: «${label(eliminated)}» با رأی‌گیری خارج شد.`
        : `روز ${toPersianDigits(roundNumber)}: کسی با رأی خارج نشد.`;
    onApplyDayVote({ nominee, votes, eliminated, summary });
    setNominee(null);
    setVotes({});
  };

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141210] p-3 space-y-2.5">
        <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <Vote className="w-4 h-4 text-rose-500" />
          رأی‌گیری روز {toPersianDigits(roundNumber)}
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-[0.7rem] font-bold w-24 shrink-0 text-slate-600 dark:text-slate-300">
            نامزد خروج
          </span>
          <select
            value={nominee ?? ''}
            onChange={(e) => setNominee(e.target.value ? Number(e.target.value) : null)}
            className="flex-1 min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#1A1714] px-2 text-[0.7rem] cursor-pointer"
          >
            <option value="">— انتخاب نامزد —</option>
            {alive.map((p) => (
              <option key={p.playerNumber} value={p.playerNumber}>
                {label(p.playerNumber)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {alive.map((p) => (
            <div key={p.playerNumber} className="flex items-center gap-2 text-[0.7rem]">
              <span className="w-28 truncate font-bold text-slate-700 dark:text-slate-200">
                {toPersianDigits(p.playerNumber)}. {p.playerName}
              </span>
              <select
                value={votes[p.playerNumber] ?? ''}
                onChange={(e) => {
                  const v = e.target.value ? Number(e.target.value) : NaN;
                  setVotes((prev) => {
                    const next = { ...prev };
                    if (!e.target.value) delete next[p.playerNumber];
                    else next[p.playerNumber] = v;
                    return next;
                  });
                }}
                className="flex-1 min-h-8 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1A1714] px-2 text-[0.65rem] cursor-pointer"
              >
                <option value="">بدون رأی</option>
                {alive
                  .filter((t) => t.playerNumber !== p.playerNumber)
                  .map((t) => (
                    <option key={t.playerNumber} value={t.playerNumber}>
                      → {label(t.playerNumber)}
                    </option>
                  ))}
              </select>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={handleConfirmVote}
          className="w-full min-h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <Gavel className="w-4 h-4" />
          ثبت نتیجه رأی
        </button>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141210] p-3 space-y-2">
        <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
          تعویض نقش
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={switchSeat ?? ''}
            onChange={(e) => setSwitchSeat(e.target.value ? Number(e.target.value) : null)}
            className="flex-1 min-h-9 rounded-lg border border-slate-300 dark:border-white/12 px-2 text-[0.7rem] cursor-pointer bg-white dark:bg-[#1A1714]"
          >
            <option value="">صندلی</option>
            {players.map((p) => (
              <option key={p.playerNumber} value={p.playerNumber}>
                {label(p.playerNumber)}
              </option>
            ))}
          </select>
          <select
            value={switchRoleId}
            onChange={(e) => setSwitchRoleId(e.target.value)}
            className="flex-1 min-h-9 rounded-lg border border-slate-300 dark:border-white/12 px-2 text-[0.7rem] cursor-pointer bg-white dark:bg-[#1A1714]"
          >
            <option value="">نقش جدید</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={switchSeat === null || !switchRoleId}
            onClick={() => {
              const role = roles.find((r) => r.id === switchRoleId);
              if (switchSeat !== null && role) onSwitchRole(switchSeat, role);
              setSwitchSeat(null);
              setSwitchRoleId('');
            }}
            className="min-h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-[0.7rem] font-extrabold cursor-pointer"
          >
            اعمال
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3 space-y-2">
        <h3 className="text-xs font-extrabold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
          <UserX className="w-3.5 h-3.5" />
          کیک (حذف از بازی)
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {alive.map((p) => (
            <button
              key={p.playerNumber}
              type="button"
              onClick={() => onKick(p.playerNumber)}
              className="min-h-9 px-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-[0.65rem] font-bold text-rose-800 dark:text-rose-200 cursor-pointer"
            >
              {toPersianDigits(p.playerNumber)}. {p.playerName}
            </button>
          ))}
          {alive.length === 0 && (
            <p className="text-[0.7rem] text-slate-500">بازیکن زنده‌ای نیست.</p>
          )}
        </div>
      </section>
    </div>
  );
};

export default DayManagerTab;
