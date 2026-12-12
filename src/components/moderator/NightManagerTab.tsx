import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Crosshair,
  HeartPulse,
  Lock,
  Moon,
  RefreshCw,
  Search,
  Shield,
  Skull,
  Sparkles,
} from 'lucide-react';
import type { ActiveGameSession, PlayerTrackerState, RoleDefinition } from '../../types/game';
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
  onSwitchRole?: (playerNumber: number, role: RoleDefinition) => void;
}

type PlayerSelectValue = number | null;

export const NightManagerTab: React.FC<NightManagerTabProps> = ({
  session,
  roundNumber,
  players,
  defaultSniperPenalty,
  onApplyNightOutcome,
  onSwitchRole,
}) => {
  // یکتایی بر اساس شماره صندلی
  const alivePlayers = useMemo(() => {
    const map = new Map<number, PlayerTrackerState>();
    for (const p of players) {
      if (!p.isAlive) continue;
      if (!map.has(p.playerNumber)) map.set(p.playerNumber, p);
    }
    return Array.from(map.values()).sort((a, b) => a.playerNumber - b.playerNumber);
  }, [players]);

  const roleByNumber = useMemo(() => {
    const map = new Map<number, RoleDefinition | undefined>();
    session?.deck?.forEach((d) => map.set(d.playerNumber, d.role));
    return map;
  }, [session?.deck]);

  /** فقط شهروندان در لیست شلیک مافیا */
  const citizenTargets = useMemo(
    () =>
      alivePlayers.filter((p) => {
        const role = roleByNumber.get(p.playerNumber);
        if (!role) return true;
        return inferRoleTeam(role) === 'citizen';
      }),
    [alivePlayers, roleByNumber]
  );

  const [mafiaShot, setMafiaShot] = useState<PlayerSelectValue>(null);
  const [lecterSave, setLecterSave] = useState<PlayerSelectValue>(null);
  const [doctorSave, setDoctorSave] = useState<PlayerSelectValue>(null);
  const [detectiveTarget, setDetectiveTarget] = useState<PlayerSelectValue>(null);
  const [sniperShot, setSniperShot] = useState<PlayerSelectValue>(null);
  const [silenceTarget, setSilenceTarget] = useState<PlayerSelectValue>(null);
  const [sniperSelfPenalty, setSniperSelfPenalty] = useState(defaultSniperPenalty);
  const [switchSeat, setSwitchSeat] = useState<PlayerSelectValue>(null);
  const [switchRoleId, setSwitchRoleId] = useState('');

  const rolesCatalog = useMemo(() => {
    const byId = new Map<string, RoleDefinition>();
    (session?.rolesUsed?.length
      ? session.rolesUsed
      : session?.deck.map((d) => d.role) ?? []
    ).forEach((r) => {
      if (r?.id) byId.set(r.id, r);
    });
    return Array.from(byId.values());
  }, [session]);

  const formatPlayer = (num: number) => {
    const found = alivePlayers.find((p) => p.playerNumber === num)
      || players.find((p) => p.playerNumber === num);
    const role = roleByNumber.get(num);
    const name = (found?.playerName || 'بازیکن').replace(/^\d+[\.\s]*/, '').trim();
    const roleName = role?.name ?? '—';
    return `${toPersianDigits(num)} ${name} · ${roleName}`;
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
        const targetRole = roleByNumber.get(sniperShot);
        const isCitizen = targetRole ? inferRoleTeam(targetRole) === 'citizen' : false;
        if (isCitizen && sniperSelfPenalty) {
          const sniperPlayer = session?.deck.find((d) =>
            /تک.?تیر|اسنایپر|حرفه‌ای|کماندو/i.test(d.role?.name ?? '')
          );
          if (sniperPlayer) eliminatedSet.add(sniperPlayer.playerNumber);
          summaryLines.push(`تیر خطا به شهروند — جریمه تک‌تیرانداز.`);
        } else {
          eliminatedSet.add(sniperShot);
          summaryLines.push(`«${getPlayerLabel(sniperShot)}» با تیر تک‌تیرانداز خارج شد.`);
        }
      }
    }

    if (detectiveTarget !== null) {
      summaryLines.push(
        `استعلام «${getPlayerLabel(detectiveTarget)}»: ${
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
    onApplyNightOutcome(computeNightPreview());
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
    <div className="flex items-center gap-1.5 min-h-9 w-full min-w-0">
      <span className={`flex items-center gap-1 text-[0.65rem] font-extrabold shrink-0 w-[5.5rem] ${accent}`}>
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className="flex-1 min-w-0 min-h-9 max-w-full rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#1A1714] px-1.5 text-[0.65rem] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500/60 cursor-pointer"
      >
        <option value="">—</option>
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
    <div className="space-y-2.5 w-full min-w-0 overflow-x-hidden">
      <section className="rounded-2xl border border-[color:var(--gc-gold-border)] bg-white dark:bg-[color:var(--gc-night-panel)] p-2.5 sm:p-3 space-y-2 w-full min-w-0">
        <div className="flex items-center gap-1.5">
          <Moon className="w-4 h-4 text-blue-500 shrink-0" />
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
            شب {toPersianDigits(roundNumber)}
          </h2>
        </div>

        <div className="space-y-1.5 w-full min-w-0">
          {renderRow(
            'شلیک مافیا',
            <Skull className="w-3.5 h-3.5 text-rose-500 shrink-0" />,
            mafiaShot,
            setMafiaShot,
            citizenTargets.length ? citizenTargets : alivePlayers,
            'text-rose-700 dark:text-rose-300'
          )}
          {renderRow(
            'سیو لکتر',
            <Shield className="w-3.5 h-3.5 text-red-500 shrink-0" />,
            lecterSave,
            setLecterSave,
            alivePlayers,
            'text-red-700 dark:text-red-300'
          )}
          {renderRow(
            'سیو پزشک',
            <HeartPulse className="w-3.5 h-3.5 text-emerald-500 shrink-0" />,
            doctorSave,
            setDoctorSave,
            alivePlayers,
            'text-emerald-700 dark:text-emerald-300'
          )}
          {renderRow(
            'تیر تک‌تیر',
            <Crosshair className="w-3.5 h-3.5 text-cyan-500 shrink-0" />,
            sniperShot,
            setSniperShot,
            alivePlayers,
            'text-cyan-700 dark:text-cyan-300'
          )}
          {renderRow(
            'استعلام',
            <Search className="w-3.5 h-3.5 text-blue-500 shrink-0" />,
            detectiveTarget,
            setDetectiveTarget,
            alivePlayers,
            'text-blue-700 dark:text-blue-300'
          )}
          {renderRow(
            'سایلنت',
            <Lock className="w-3.5 h-3.5 text-violet-500 shrink-0" />,
            silenceTarget,
            setSilenceTarget,
            alivePlayers,
            'text-violet-700 dark:text-violet-300'
          )}
        </div>

        {detectiveTarget !== null && detectiveResult && (
          <p
            className={`text-[0.65rem] font-bold px-0.5 ${
              detectiveResult.isPositive ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            استعلام: {detectiveResult.label}
          </p>
        )}

        <label className="flex items-center gap-1.5 text-[0.6rem] text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={sniperSelfPenalty}
            onChange={(e) => setSniperSelfPenalty(e.target.checked)}
            className="w-3.5 h-3.5 accent-amber-500 rounded"
          />
          جریمه تیر خطا به شهروند
        </label>

        {/* تعویض نقش — مینیمال داخل شب */}
        {onSwitchRole && rolesCatalog.length > 0 && (
          <div className="pt-1.5 border-t border-slate-200 dark:border-white/10 space-y-1.5">
            <div className="flex items-center gap-1 text-[0.65rem] font-extrabold text-slate-700 dark:text-slate-200">
              <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
              تعویض نقش
            </div>
            <div className="flex gap-1.5 min-w-0">
              <select
                value={switchSeat ?? ''}
                onChange={(e) => setSwitchSeat(e.target.value ? Number(e.target.value) : null)}
                className="flex-1 min-w-0 min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#1A1714] px-1.5 text-[0.65rem] cursor-pointer"
              >
                <option value="">صندلی</option>
                {alivePlayers.map((p) => (
                  <option key={p.playerNumber} value={p.playerNumber}>
                    {formatPlayer(p.playerNumber)}
                  </option>
                ))}
              </select>
              <select
                value={switchRoleId}
                onChange={(e) => setSwitchRoleId(e.target.value)}
                className="flex-1 min-w-0 min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#1A1714] px-1.5 text-[0.65rem] cursor-pointer"
              >
                <option value="">نقش</option>
                {rolesCatalog.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={switchSeat === null || !switchRoleId}
                onClick={() => {
                  const role = rolesCatalog.find((r) => r.id === switchRoleId);
                  if (switchSeat !== null && role && onSwitchRole) {
                    onSwitchRole(switchSeat, role);
                    setSwitchSeat(null);
                    setSwitchRoleId('');
                  }
                }}
                className="min-h-9 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-[0.65rem] font-extrabold cursor-pointer shrink-0"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-2.5 space-y-2 w-full min-w-0">
        <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          صبح
        </h3>
        <p className="text-[0.7rem] font-bold text-amber-900 dark:text-amber-200 break-words">
          {preview.announcementText}
        </p>
        <ul className="space-y-1">
          {preview.summaryLines.map((line, i) => (
            <li key={i} className="flex gap-1 text-[0.6rem] text-slate-600 dark:text-slate-300 min-w-0">
              <AlertCircle className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
              <span className="min-w-0 break-words">{line}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={handleConfirmNight}
          className="w-full min-h-11 rounded-xl bg-[color:var(--gc-gold)] hover:bg-[color:var(--gc-gold-bright)] text-slate-950 text-sm font-extrabold cursor-pointer"
        >
          تأیید شب
        </button>
      </section>
    </div>
  );
};

export default NightManagerTab;
