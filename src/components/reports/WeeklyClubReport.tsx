import React, { useMemo } from 'react';
import { loadSessionHistory, weeklyAttendanceStats } from '../../utils/sessionHistory';
import { toPersianDigits } from '../../utils/persian';
import type { CafeMember } from '../../types/game';

type Props = { members: CafeMember[] };

export const WeeklyClubReport: React.FC<Props> = ({ members }) => {
  const history = useMemo(() => loadSessionHistory(), []);
  const stats = useMemo(() => weeklyAttendanceStats(history), [history]);
  const debtors = members.filter((m) => (m.accountBalance ?? 0) < 0).length;
  const credit = members.reduce((s, m) => s + Math.max(0, m.accountBalance ?? 0), 0);
  const debt = members.reduce((s, m) => s + Math.min(0, m.accountBalance ?? 0), 0);

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-white/10 p-3 space-y-2">
      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">گزارش هفتگی باشگاه</h3>
      <ul className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
        <li>جلسات ۷ روز: {toPersianDigits(stats.sessions)}</li>
        <li>صندلی‌های پرشده: {toPersianDigits(stats.seats)}</li>
        <li>بدهکاران: {toPersianDigits(debtors)}</li>
        <li>جمع بستانکاری: {toPersianDigits(Math.round(credit).toLocaleString('en-US'))} ت</li>
        <li>جمع بدهی: {toPersianDigits(Math.round(Math.abs(debt)).toLocaleString('en-US'))} ت</li>
      </ul>
    </section>
  );
};

export default WeeklyClubReport;
