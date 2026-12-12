import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Crosshair,
  HeartPulse,
  Lock,
  Moon,
  Search,
  Shield,
  Skull,
  Sparkles,
} from 'lucide-react';
import { ActiveGameSession, PlayerTrackerState } from '../../types/game';
import { computeDetectiveInquiry, inferRoleTeam, toPersianDigits } from '../../utils/persian';

export interface NightResolutionPayload {
  eliminatedNumbers: number[];
  silencedNumber: number | null;
  summaryLines: string[];
  announcementText: string;
}

interface NightManagerTabProps {
  session: ActiveGameSession | null;
  roundNumber: number;
  players: PlayerTrackerState[];
  defaultSniperPenalty: boolean;
  onApplyNightOutcome: (payload: NightResolutionPayload) => void;
}

type PlayerSelectValue = number | null;

export const NightManagerTab: React.FC<NightManagerTabProps> = ({
  session,
  roundNumber,
  players,
  defaultSniperPenalty,
  onApplyNightOutcome,
}) => {
  const alivePlayers = players.filter((p) => p.isAlive);

  const roleByNumber = useMemo(() => {
    const map = new Map<number, string>();
    session?.deck?.forEach((d) => {
      map.set(d.playerNumber, d.role?.name ?? '—');
    });
    return map;
  }, [session?.deck]);

  const teamByNumber = useMemo(() => {
    const map = new Map<number, string>();
    session?.deck?.forEach((d) => {
      map.set(d.playerNumber, inferRoleTeam(d.role));
    });
    return map;
  }, [session?.deck]);

  /** شلیک مافیا: شهروندان در لیست نباشند */
  const mafiaShotTargets = useMemo(
    () =>
      alivePlayers.filter((p) => {
        const team = teamByNumber.get(p.playerNumber);
        return team !== 'citizen';
      }),
    [alivePlayers, teamByNumber]
  );
  // اگر تیم قابل تشخیص نبود، همه زنده‌ها (به‌جز وقتی نقش town صریح است)
  const mafiaOptions =
    mafiaShotTargets.length > 0
      ? mafiaShotTargets
      : alivePlayers.filter((p) => {
          const team = teamByNumber.get(p.playerNumber);
          return team !== 'citizen';
        });

  const [mafiaShot, setMafiaShot] = useState<PlayerSelectValue>(null);
  const [lecterSave, setLecterSave] = useState<PlayerSelectValue>(null);
  const [doctorSave, setDoctorSave] = useState<PlayerSelectValue>(null);
  const [detectiveTarget, setDetectiveTarget] = useState<PlayerSelectValue>(null);
  const [sniperShot, setSniperShot] = useState<PlayerSelectValue>(null);
  const [silenceTarget, setSilenceTarget] = useState<PlayerSelectValue>(null);
  const [sniperSelfPenalty, setSniperSelfPenalty] = useState(defaultSniperPenalty);

  const formatPlayer = (num: number) => {
    const found = players.find((p) => p.playerNumber === num);
    const role = roleByNumber.get(num) ?? '—';
    const name = found?.playerName ?? 'بازیکن';
    return `${toPersianDigits(num)}. ${name} · ${role}`;
  };

  const getPlayerLabel = (num: number | null) => {
    if (num === null) return 'هیچ‌کس';
    return formatPlayer(num);
  };

  const detectiveDealt =
    detectiveTarget !== null
      ? session?.deck.find((d) => d.playerNumber === detectiveTarget)
      : undefined;
  const detectiveResult = detectiveDealt
    ? computeDetectiveInquiry(detectiveDealt.role)
    : null;

  const computeNightPreview = (): NightResolutionPayload => {
    const eliminatedSet = new Set<number>();
    const summaryLines: string[] = [];

    if (mafiaShot !== null) {
      const targetTracker = players.find((p) => p.playerNumber === mafiaShot);
      if (doctorSave === mafiaShot) {
        summaryLines.push(`شلیک مافیا به «${getPlayerLabel(mafiaShot)}» توسط پزشک سیو شد.`);
      } else if (targetTracker?.isShielded) {
        summaryLines.push(`شلیک مافیا به «${getPlayerLabel(mafiaShot)}» با سپر ناکام ماند.`);
      } else {
        eliminatedSet.add(mafiaShot);
        summaryLines.push(`«${getPlayerLabel(mafiaShot)}» با شلیک مافیا خارج شد.`);
      }
    } else {
      summaryLines.push('مافیا امشب شلیکی نداشت.');
    }

    if (sniperShot !== null) {
      if (lecterSave === sniperShot) {
        summaryLines.push(`تیر تک‌تیرانداز به «${getPlayerLabel(sniperShot)}» توسط لکتر سیو شد.`);
      } else {
        const sniperDealt = session?.deck.find((d) => d.playerNumber === sniperShot);
        const sniperCheck = sniperDealt ? computeDetectiveInquiry(sniperDealt.role) : null;
        if (sniperCheck && !sniperCheck.isPositive && sniperSelfPenalty) {
          // حذف خود تک‌تیرانداز اگر در deck قابل یافتن باشد
          const sniperSeat = session?.deck.find((d) => {
            const team = inferRoleTeam(d.role);
            return team === 'citizen';
          });
          // بهتر: بازیکنی که نقش sniper دارد
          const sniperPlayer = session?.deck.find((d) =>
            /تک.?تیر|اسنایپر|حرفه‌ای|کماندو/i.test(d.role?.name ?? '')
          );
          if (sniperPlayer) eliminatedSet.add(sniperPlayer.playerNumber);
          summaryLines.push(
            `تیر خطا به شهروند (${getPlayerLabel(sniperShot)}) — تک‌تیرانداز جریمه/خارج.`
          );
        } else {
          eliminatedSet.add(sniperShot);
          summaryLines.push(`«${getPlayerLabel(sniperShot)}» با تیر تک‌تیرانداز خارج شد.`);
        }
      }
    }

    if (detectiveTarget !== null) {
      summaryLines.push(
        `استعلام کارآگاه از «${getPlayerLabel(detectiveTarget)}»: ${
          detectiveResult ? detectiveResult.label : 'ثبت شد'
        }.`
      );
    }

    if (silenceTarget !== null) {
      summaryLines.push(`«${getPlayerLabel(silenceTarget)}» سایلنت شد.`);
    }

    const eliminatedNumbers = Array.from(eliminatedSet);
    const announcementText =
      eliminatedNumbers.length === 0
        ? 'صبح بخیر شهر! دیشب کشته نداشتیم.'
        : `صبح شد؛ دیشب ${eliminatedNumbers.map((n) => getPlayerLabel(n)).join(' و ')} خارج ${
            eliminatedNumbers.length > 1 ? 'شدند' : 'شد'
          }.`;

    return {
      eliminatedNumbers,
      silencedNumber: silenceTarget,
      summaryLines,
      announcementText,
    };
  };

  const handleConfirmNight = () => {
    const payload = computeNightPreview();
    onApplyNightOutcome(payload);
    setMafiaShot(null);
    setLecterSave(null);
    setDoctorSave(null);
    setDetectiveTarget(null);
    setSniperShot(null);
    setSilenceTarget(null);
  };

  const renderRow = (
    label: string,
    icon: React.ReactNode,
    value: PlayerSelectValue,
    onChange: (v: PlayerSelectValue) => void,
    options: PlayerTrackerState[],
    accent: string
  ) => (
    <div className="flex items-center gap-2 min-h-10">
      <label className={`flex items-center gap-1 text-[0.7rem] font-extrabold shrink-0 w-[7.5rem] sm:w-36 ${accent}`}>
        {icon}
        <span className="truncate">{label}</span>
      </label>
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className="flex-1 min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#1A1714] px-2 text-[0.7rem] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500/60 cursor-pointer"
      >
        <option value="">— انجام نشد —</option>
        {options.map((p) => (
          <option key={p.playerNumber} value={p.playerNumber}>
            {formatPlayer(p.playerNumber)}
          </option>
        ))}
      </select>
    </div>
  );

  const preview = computeNightPreview();

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-[color:var(--gc-gold-border)] bg-white dark:bg-[color:var(--gc-night-panel)] p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Moon className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
            مدیریت شب {toPersianDigits(roundNumber)}
          </h2>
        </div>

        <div className="space-y-2">
          {renderRow(
            'شلیک مافیا',
            <Skull className="w-3.5 h-3.5 text-rose-500" />,
            mafiaShot,
            setMafiaShot,
            mafiaOptions.length ? mafiaOptions : alivePlayers,
            'text-rose-700 dark:text-rose-300'
          )}
          {renderRow(
            'سیو لکتر',
            <Shield className="w-3.5 h-3.5 text-red-500" />,
            lecterSave,
            setLecterSave,
            alivePlayers,
            'text-red-700 dark:text-red-300'
          )}
          {renderRow(
            'سیو پزشک',
            <HeartPulse className="w-3.5 h-3.5 text-emerald-500" />,
            doctorSave,
            setDoctorSave,
            alivePlayers,
            'text-emerald-700 dark:text-emerald-300'
          )}
          {renderRow(
            'تیر تک‌تیر',
            <Crosshair className="w-3.5 h-3.5 text-cyan-500" />,
            sniperShot,
            setSniperShot,
            alivePlayers,
            'text-cyan-700 dark:text-cyan-300'
          )}
          {renderRow(
            'استعلام',
            <Search className="w-3.5 h-3.5 text-blue-500" />,
            detectiveTarget,
            setDetectiveTarget,
            alivePlayers,
            'text-blue-700 dark:text-blue-300'
          )}
          {renderRow(
            'سایلنت',
            <Lock className="w-3.5 h-3.5 text-violet-500" />,
            silenceTarget,
            setSilenceTarget,
            alivePlayers,
            'text-violet-700 dark:text-violet-300'
          )}
        </div>

        {detectiveTarget !== null && detectiveResult && (
          <p
            className={`text-[0.7rem] font-bold px-1 ${
              detectiveResult.isPositive ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            استعلام: {detectiveResult.label}
          </p>
        )}

        <label className="flex items-center gap-2 text-[0.65rem] text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={sniperSelfPenalty}
            onChange={(e) => setSniperSelfPenalty(e.target.checked)}
            className="w-3.5 h-3.5 accent-amber-500 rounded"
          />
          جریمه تیر خطا به شهروند
        </label>
      </section>

      <section className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-3 space-y-2">
        <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          پیش‌نمایش صبح
        </h3>
        <p className="text-xs font-bold text-amber-900 dark:text-amber-200">{preview.announcementText}</p>
        <ul className="space-y-1">
          {preview.summaryLines.map((line, i) => (
            <li key={i} className="flex gap-1.5 text-[0.65rem] text-slate-600 dark:text-slate-300">
              <AlertCircle className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
              {line}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={handleConfirmNight}
          className="w-full min-h-11 rounded-xl bg-[color:var(--gc-gold)] hover:bg-[color:var(--gc-gold-bright)] text-slate-950 text-sm font-extrabold cursor-pointer"
        >
          تأیید و ثبت شب
        </button>
      </section>
    </div>
  );
};

export default NightManagerTab;
