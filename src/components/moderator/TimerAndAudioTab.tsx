import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Music,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppPreferences,
  CustomNightTrack,
  LastMoveCard,
  NightTrackId,
} from '../../types/game';
import { saveCustomAudioFile, deleteCustomAudioFile } from '../../utils/audioStorage';
import { triggerHaptic } from '../../utils/haptics';
import { fairShuffle, generateLocalId, toPersianDigits } from '../../utils/persian';
import {
  playLastWordsAlarm,
  unlockAudioContext,
} from '../../utils/soundEngine';

interface TimerAndAudioTabProps {
  durationSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  isMuted: boolean;
  preferences: AppPreferences;
  onUpdatePreferences: (next: AppPreferences) => void;
  onToggleMute: () => void;
  onSelectPreset: (secs: number) => void;
  onTogglePlayPause: () => void;
  onResetTimer: () => void;
  isAmbientPlaying: boolean;
  ambientVolume: number;
  onToggleAmbient: () => void;
  onChangeAmbientVolume: (vol: number) => void;
  onSelectNightTrack: (trackId: NightTrackId) => void;
  lastMoveCards: LastMoveCard[];
  usedLastMoveCardIds: string[];
  onDrawLastMoveCard: (cardId: string) => void;
  onUndoUsedLastMoveCard: (cardId: string) => void;
  onResetLastMoveDeck: () => void;
  onOpenLastMoveSettings?: () => void;
}

function formatCountdown(secs: number) {
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(rem).padStart(2, '0');
  return `${toPersianDigits(mm)}:${toPersianDigits(ss)}`;
}

const DIAL_NUMBERS = [60, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export const TimerAndAudioTab: React.FC<TimerAndAudioTabProps> = ({
  durationSeconds,
  remainingSeconds,
  isRunning,
  isMuted,
  preferences,
  onUpdatePreferences,
  onToggleMute,
  onSelectPreset,
  onTogglePlayPause,
  onResetTimer,
  isAmbientPlaying,
  ambientVolume,
  onToggleAmbient,
  onChangeAmbientVolume,
  onSelectNightTrack,
  lastMoveCards,
  usedLastMoveCardIds,
  onDrawLastMoveCard,
  onUndoUsedLastMoveCard,
  onResetLastMoveDeck,
  onOpenLastMoveSettings,
}) => {
  const progressRatio =
    durationSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / durationSeconds)) : 0;
  const isWarningTime =
    remainingSeconds > 0 &&
    preferences.warningCountdownSeconds > 0 &&
    remainingSeconds <= preferences.warningCountdownSeconds;
  const isTimeUp = remainingSeconds === 0;
  const isTickEnabled = preferences.warningCountdownSeconds > 0;

  // Analog hand angle: 6 degrees per second; continuous without 360->0 jump
  const handAngleDeg = remainingSeconds * 6;
  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);
  const handColor = isTimeUp ? '#EF4444' : isWarningTime ? '#F59E0B' : '#F59E0B';

  const customTracks = preferences.customNightTracks ?? [];
  const selectedCustomId = preferences.nightTrackId.startsWith('custom:')
    ? preferences.nightTrackId.slice('custom:'.length)
    : null;
  const hasPlayableTrack =
    (preferences.nightTrackId === 'custom' && Boolean(preferences.nightCustomTrackName)) ||
    (selectedCustomId !== null && customTracks.some((t) => t.id === selectedCustomId));

  const handleToggleLastWords = () => {
    unlockAudioContext();
    const nextSec = isTickEnabled ? 0 : 10;
    onUpdatePreferences({
      ...preferences,
      warningCountdownSeconds: nextSec,
    });
    if (nextSec > 0 && !isMuted) {
      void playLastWordsAlarm(preferences.lastWordsSoundId);
    }
  };

  const handleUploadCustomTracks = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    const files: File[] = fileList ? Array.from(fileList) : [];
    e.target.value = '';
    if (files.length === 0) return;

    const addedTracks: CustomNightTrack[] = [];
    for (const file of files) {
      const id = generateLocalId('trk');
      try {
        await saveCustomAudioFile(`night_custom_${id}`, file);
        addedTracks.push({
          id,
          name: file.name.replace(/\.[^/.]+$/, '') || file.name,
        });
      } catch {
        // Ignore single file failure
      }
    }

    if (addedTracks.length === 0) return;
    const nextTracks = [...customTracks, ...addedTracks];
    const nextSelected: NightTrackId = `custom:${addedTracks[0].id}`;
    onUpdatePreferences({
      ...preferences,
      customNightTracks: nextTracks,
      nightTrackId: nextSelected,
    });
  };

  const handleDeleteSelectedCustomTrack = async () => {
    if (selectedCustomId) {
      await deleteCustomAudioFile(`night_custom_${selectedCustomId}`);
      const nextTracks = customTracks.filter((t) => t.id !== selectedCustomId);
      const fallbackTrack: NightTrackId =
        nextTracks.length > 0 ? `custom:${nextTracks[0].id}` : 'custom';
      onUpdatePreferences({
        ...preferences,
        customNightTracks: nextTracks,
        nightTrackId: fallbackTrack,
      });
      return;
    }

    if (preferences.nightTrackId === 'custom' && preferences.nightCustomTrackName) {
      await deleteCustomAudioFile('night_music');
      const fallbackTrack: NightTrackId =
        customTracks.length > 0 ? `custom:${customTracks[0].id}` : 'custom';
      onUpdatePreferences({
        ...preferences,
        nightCustomTrackName: '',
        nightTrackId: fallbackTrack,
      });
    }
  };

  // Last Move Cards (شهروند مافیا)
  const [drawnCardId, setDrawnCardId] = useState<string | null>(null);
  const usedSet = useMemo(() => new Set(usedLastMoveCardIds), [usedLastMoveCardIds]);
  const enabledLastMoveCards = useMemo(
    () => lastMoveCards.filter((c) => c.enabled),
    [lastMoveCards]
  );
  const availableLastMoveCards = useMemo(
    () => enabledLastMoveCards.filter((c) => !usedSet.has(c.id)),
    [enabledLastMoveCards, usedSet]
  );
  const usedLastMoveCards = useMemo(
    () => lastMoveCards.filter((c) => usedSet.has(c.id)),
    [lastMoveCards, usedSet]
  );

  const [shuffledDeckIds, setShuffledDeckIds] = useState<string[]>(() =>
    fairShuffle(
      lastMoveCards.filter((c) => c.enabled && !usedLastMoveCardIds.includes(c.id))
    ).map((c) => c.id)
  );

  useEffect(() => {
    const availableIds = new Set(availableLastMoveCards.map((c) => c.id));
    setShuffledDeckIds((prev) => {
      const kept = prev.filter((id) => availableIds.has(id));
      const keptSet = new Set(kept);
      const newlyAdded = availableLastMoveCards
        .filter((c) => !keptSet.has(c.id))
        .map((c) => c.id);
      if (newlyAdded.length === 0 && kept.length === prev.length) {
        return prev;
      }
      if (kept.length === 0) {
        return fairShuffle(availableLastMoveCards.map((c) => c.id));
      }
      return [...kept, ...fairShuffle(newlyAdded)];
    });
  }, [availableLastMoveCards]);

  const drawnCard = useMemo(
    () => (drawnCardId ? lastMoveCards.find((c) => c.id === drawnCardId) ?? null : null),
    [drawnCardId, lastMoveCards]
  );

  const handleDrawRandomCard = () => {
    if (availableLastMoveCards.length === 0) return;
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    const picked = fairShuffle(availableLastMoveCards)[0];
    setDrawnCardId(picked.id);
    onDrawLastMoveCard(picked.id);
  };

  const handlePickMysterySlot = (cardId: string) => {
    if (!availableLastMoveCards.some((c) => c.id === cardId)) return;
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setDrawnCardId(cardId);
    onDrawLastMoveCard(cardId);
  };

  const handleResetDeck = () => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setDrawnCardId(null);
    onResetLastMoveDeck();
    setShuffledDeckIds(fairShuffle(enabledLastMoveCards.map((c) => c.id)));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Timer Card */}
      <section className="lg:col-span-7 rounded-3xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#121620] p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none">
        {/* 1. Analog Timer with Second Hand */}
        <div
          className={`rounded-2xl border p-3.5 sm:p-5 text-center flex flex-col items-center justify-center gap-2.5 transition-colors ${
            isTimeUp
              ? 'border-red-500/70 bg-red-500/10 dark:bg-red-500/12'
              : isWarningTime
              ? 'border-amber-500/70 bg-amber-500/12 dark:bg-amber-500/14'
              : 'border-slate-200 dark:border-white/14 bg-slate-50 dark:bg-[#090B10]'
          }`}
        >
          <div className="relative w-48 h-48 sm:w-60 sm:h-60 select-none" dir="ltr">
            <svg
              viewBox="0 0 240 240"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label={`تایمر آنالوگ: ${formatCountdown(remainingSeconds)}`}
            >
              {/* Dial Outer & Inner Surface */}
              <circle
                cx="120"
                cy="120"
                r="112"
                className="fill-white dark:fill-[#10141E] stroke-slate-200 dark:stroke-white/15"
                strokeWidth="2.5"
              />

              {/* Progress Track */}
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                className="stroke-slate-200/80 dark:stroke-white/8"
                strokeWidth="6"
              />

              {/* Active Remaining Arc */}
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                stroke={handColor}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                transform="rotate(-90 120 120)"
                style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.2s ease' }}
              />

              {/* 60 Second Tick Marks */}
              {Array.from({ length: 60 }, (_, idx) => {
                const angleRad = ((idx * 6 - 90) * Math.PI) / 180;
                const isMajor = idx % 5 === 0;
                const rOuter = 94;
                const rInner = isMajor ? 84 : 89;
                const x1 = 120 + Math.cos(angleRad) * rInner;
                const y1 = 120 + Math.sin(angleRad) * rInner;
                const x2 = 120 + Math.cos(angleRad) * rOuter;
                const y2 = 120 + Math.sin(angleRad) * rOuter;
                return (
                  <line
                    key={idx}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    strokeWidth={isMajor ? 2.2 : 1.1}
                    strokeLinecap="round"
                    className={
                      isMajor
                        ? 'stroke-slate-700 dark:stroke-slate-200'
                        : 'stroke-slate-300 dark:stroke-slate-600'
                    }
                  />
                );
              })}

              {/* Analog Dial Numbers */}
              {DIAL_NUMBERS.map((num, idx) => {
                const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
                const rText = 69;
                const x = 120 + Math.cos(angleRad) * rText;
                const y = 120 + Math.sin(angleRad) * rText;
                const isQuarter = num % 15 === 0;
                return (
                  <text
                    key={num}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={`font-extrabold select-none ${
                      isQuarter
                        ? 'fill-slate-900 dark:fill-white text-[13px]'
                        : 'fill-slate-500 dark:fill-slate-400 text-[11px]'
                    }`}
                  >
                    {toPersianDigits(num)}
                  </text>
                );
              })}

              {/* Subtle remaining time pill inside lower dial */}
              <g transform="translate(120, 157)">
                <rect
                  x="-30"
                  y="-12"
                  width="60"
                  height="24"
                  rx="8"
                  className="fill-slate-100/90 dark:fill-[#1A2030]/95 stroke-slate-200 dark:stroke-white/12"
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={`text-[13px] font-extrabold tabular-nums ${
                    isTimeUp
                      ? 'fill-red-600 dark:fill-red-400'
                      : isWarningTime
                      ? 'fill-amber-700 dark:fill-amber-300'
                      : 'fill-slate-900 dark:fill-slate-100'
                  }`}
                >
                  {formatCountdown(remainingSeconds)}
                </text>
              </g>

              {/* Second Hand (عقربه ثانیه شمار) */}
              <g
                style={{
                  transform: `rotate(${handAngleDeg}deg)`,
                  transformOrigin: '120px 120px',
                  transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {/* Counterweight tail */}
                <line
                  x1="120"
                  y1="140"
                  x2="120"
                  y2="120"
                  stroke={handColor}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Main second hand needle */}
                <line
                  x1="120"
                  y1="120"
                  x2="120"
                  y2="34"
                  stroke={handColor}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Pointer tip */}
                <circle cx="120" cy="36" r="3.5" fill={handColor} />
              </g>

              {/* Center Pivot Cap */}
              <circle
                cx="120"
                cy="120"
                r="7.5"
                fill={handColor}
                className="stroke-white dark:stroke-[#10141E]"
                strokeWidth="2.5"
              />
            </svg>
          </div>

          <p
            className={`text-xs sm:text-sm font-bold ${
              isTimeUp
                ? 'text-red-700 dark:text-red-200'
                : isWarningTime
                ? 'text-amber-800 dark:text-amber-200'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {isTimeUp
              ? 'زمان به پایان رسید!'
              : isWarningTime
              ? `${toPersianDigits(remainingSeconds)} ثانیه تا پایان`
              : isRunning
              ? 'در حال شمارش...'
              : 'آماده شروع'}
          </p>
        </div>

        {/* 2. Primary Start/Pause + Compact Reset */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isRunning ? 'توقف تایمر' : 'شروع تایمر'}
            className="flex-1 min-h-14 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold flex items-center justify-center transition-all cursor-pointer shadow-lg shadow-amber-500/15"
          >
            {isRunning ? (
              <Pause className="w-6 h-6 fill-slate-950" />
            ) : (
              <Play className="w-6 h-6 fill-slate-950" />
            )}
          </button>

          <button
            type="button"
            onClick={onResetTimer}
            className="min-h-14 w-14 rounded-xl border border-slate-300 dark:border-white/18 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 flex items-center justify-center text-slate-900 dark:text-white cursor-pointer shrink-0"
            aria-label="ریست تایمر"
            title="ریست تایمر"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>

        {/* 3. Custom Presets on Single Row */}
        <div
          className={
            preferences.customTimerPresets.length <= 4
              ? 'grid grid-cols-4 gap-1.5'
              : 'flex flex-wrap gap-1.5'
          }
        >
          {preferences.customTimerPresets.map((secs) => {
            const isSelected = durationSeconds === secs && !isRunning;
            return (
              <button
                key={secs}
                type="button"
                onClick={() => onSelectPreset(secs)}
                className={`min-h-11 rounded-xl px-1.5 text-xs sm:text-sm font-extrabold border transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                  preferences.customTimerPresets.length > 4 ? 'flex-1 min-w-[4.5rem]' : ''
                } ${
                  isSelected
                    ? 'border-amber-500 dark:border-amber-400 bg-amber-500/15 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    : 'border-slate-200 dark:border-white/18 bg-slate-100 dark:bg-[#161B28] text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                {toPersianDigits(secs)} ثانیه
              </button>
            );
          })}
        </div>

        {/* 4. Last Words + Manual Bell + Timer Mute Bar (Single Row) */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/14 bg-slate-50 dark:bg-[#0B0E15] p-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLastWords}
            className={`flex-1 min-h-11 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              isTickEnabled
                ? 'border-amber-500/55 bg-amber-500/15 dark:bg-amber-500/18 text-amber-800 dark:text-amber-200'
                : 'border-slate-300 dark:border-white/18 bg-white dark:bg-[#161B28] text-slate-600 dark:text-slate-400'
            }`}
          >
            <BellRing className="w-4 h-4 shrink-0" />
            <span>کلام آخر</span>
          </button>

          <button
            type="button"
            onClick={() => {
              unlockAudioContext();
              triggerHaptic('tap', preferences.hapticFeedbackEnabled);
              void playLastWordsAlarm(preferences.lastWordsSoundId);
            }}
            className="min-h-11 w-11 rounded-xl border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/22 active:scale-95 text-amber-700 dark:text-amber-300 flex items-center justify-center cursor-pointer transition-all shrink-0"
            aria-label="زنگ دستی"
            title="زنگ دستی (صدای کلام آخر)"
          >
            <Bell className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className={`min-h-11 w-11 rounded-xl border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
              isMuted
                ? 'border-red-500/45 bg-red-500/12 dark:bg-red-500/15 text-red-700 dark:text-red-200'
                : 'border-amber-500/45 bg-amber-500/12 text-amber-800 dark:text-amber-200'
            }`}
            aria-label={isMuted ? 'فعال‌سازی صدای تایمر' : 'بی‌صدا کردن تایمر'}
            title={isMuted ? 'تایمر بی‌صدا است' : 'صدای تایمر روشن است'}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </section>

      {/* Column 2: Night Audio */}
      <div className="lg:col-span-5 space-y-4">
        <section className="rounded-3xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#121620] p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Music className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>آهنگ شب</span>
          </h2>

          <div className="space-y-2">
            <select
              value={hasPlayableTrack ? preferences.nightTrackId : ''}
              onChange={(e) => {
                if (e.target.value) {
                  onSelectNightTrack(e.target.value as NightTrackId);
                }
              }}
              className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-white/18 bg-slate-50 dark:bg-[#161B28] px-3 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              {!hasPlayableTrack && (
                <option value="" disabled className="bg-white dark:bg-[#161B28] text-slate-500">
                  {customTracks.length > 0 || preferences.nightCustomTrackName
                    ? 'یک آهنگ دلخواه انتخاب کنید...'
                    : 'آهنگ پیش‌فرض آفلاین (یا افزودن دلخواه)'}
                </option>
              )}

              {preferences.nightCustomTrackName && (
                <option
                  value="custom"
                  className="bg-white dark:bg-[#161B28] text-slate-900 dark:text-white"
                >
                  {preferences.nightCustomTrackName}
                </option>
              )}
              {customTracks.map((trk) => (
                <option
                  key={trk.id}
                  value={`custom:${trk.id}`}
                  className="bg-white dark:bg-[#161B28] text-slate-900 dark:text-white"
                >
                  {trk.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <label className="flex-1 min-h-10 px-3 rounded-xl border border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 shrink-0" />
                <span>افزودن آهنگ دلخواه</span>
                <input
                  type="file"
                  accept="audio/*"
                  multiple
                  onChange={(e) => void handleUploadCustomTracks(e)}
                  className="hidden"
                />
              </label>

              {hasPlayableTrack && (
                <button
                  type="button"
                  onClick={() => void handleDeleteSelectedCustomTrack()}
                  className="min-h-10 min-w-10 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-300 flex items-center justify-center cursor-pointer"
                  aria-label="حذف آهنگ دلخواه انتخاب‌شده"
                  title="حذف آهنگ دلخواه انتخاب‌شده"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              unlockAudioContext();
              onToggleAmbient();
            }}
            className={`w-full min-h-14 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all border cursor-pointer ${
              isAmbientPlaying
                ? 'bg-blue-500/18 dark:bg-blue-500/25 border-blue-500/65 dark:border-blue-400/70 text-blue-900 dark:text-blue-100 hover:bg-blue-500/25 dark:hover:bg-blue-500/30'
                : 'bg-slate-100 dark:bg-[#161B28] border-slate-300 dark:border-white/20 text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10'
            }`}
          >
            {isAmbientPlaying ? (
              <>
                <Pause className="w-5 h-5 text-blue-700 dark:text-blue-200" />
                <span>توقف موزیک شب</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 text-blue-600 dark:text-blue-300" />
                <span>پخش آهنگ شب</span>
              </>
            )}
          </button>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              <span>بلندی صدای شب</span>
              <span>{toPersianDigits(Math.round(ambientVolume * 100))}٪</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={ambientVolume}
              onChange={(e) => onChangeAmbientVolume(Number(e.target.value))}
              className="w-full accent-blue-600 dark:accent-blue-400 cursor-pointer"
            />
          </div>
        </section>

        {/* Last Move Cards Random Picker (کارت حرکت آخر - شهروند مافیا) */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#121620] p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>کارت حرکت آخر</span>
                <span className="text-[0.6875rem] font-bold text-amber-700 dark:text-amber-300">
                  (شهروند مافیا)
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {toPersianDigits(availableLastMoveCards.length)} کارت آماده از{' '}
                {toPersianDigits(enabledLastMoveCards.length)} کارت فعال
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {usedLastMoveCards.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetDeck}
                  className="min-h-[34px] px-2.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  title="برگرداندن همه کارت‌ها به دسته"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>ریست دسته</span>
                </button>
              )}

              {onOpenLastMoveSettings && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                    onOpenLastMoveSettings();
                  }}
                  className="min-h-[34px] min-w-[34px] rounded-xl border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                  aria-label="ویرایش کارت‌های حرکت آخر در تنظیمات"
                  title="ویرایش کارت‌های حرکت آخر"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {enabledLastMoveCards.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/14 p-4 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                هیچ کارت حرکت آخری فعال نیست.
              </p>
              {onOpenLastMoveSettings && (
                <button
                  type="button"
                  onClick={onOpenLastMoveSettings}
                  className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  مدیریت کارت‌ها در تنظیمات
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {availableLastMoveCards.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={handleDrawRandomCard}
                    className="w-full min-h-12 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm shadow-amber-500/20 transition-all cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4 shrink-0" />
                    <span>انتخاب تصادفی کارت حرکت آخر</span>
                  </button>

                  {shuffledDeckIds.length > 1 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
                        <span>یا انتخاب دستی کارت مخفی توسط بازیکن خروجی:</span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                            setShuffledDeckIds((prev) => fairShuffle(prev));
                          }}
                          className="text-amber-700 dark:text-amber-300 hover:underline font-bold cursor-pointer"
                        >
                          بُر زدن مجدد
                        </button>
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
                        {shuffledDeckIds.map((cardId, idx) => (
                          <button
                            key={cardId}
                            type="button"
                            onClick={() => handlePickMysterySlot(cardId)}
                            className="min-h-[42px] rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/22 active:scale-95 text-xs font-extrabold text-amber-800 dark:text-amber-200 tabular-nums flex items-center justify-center cursor-pointer transition-all"
                          >
                            کارت {toPersianDigits(idx + 1)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-amber-500/40 bg-amber-500/8 p-3.5 text-center space-y-2">
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
                    تمام کارت‌های فعال این دست کشیده شده‌اند.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetDeck}
                    className="min-h-[38px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>شروع مجدد دسته کارت‌ها</span>
                  </button>
                </div>
              )}

              {drawnCard && (
                <div className="rounded-2xl border-2 border-amber-500/60 bg-amber-500/12 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.6875rem] font-extrabold text-amber-700 dark:text-amber-300">
                      کارت انتخاب‌شده
                    </span>
                    <div className="flex items-center gap-1.5">
                      {usedSet.has(drawnCard.id) && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                            onUndoUsedLastMoveCard(drawnCard.id);
                            setDrawnCardId(null);
                          }}
                          className="min-h-[28px] px-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-[#161B28] text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          برگرداندن
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDrawnCardId(null)}
                        aria-label="بستن کارت"
                        className="min-h-[28px] min-w-[28px] rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-[#161B28] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-lg font-black text-slate-950 dark:text-white">
                    {drawnCard.title}
                  </div>
                  {drawnCard.description && (
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      {drawnCard.description}
                    </p>
                  )}
                </div>
              )}

              {usedLastMoveCards.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-white/8 space-y-1.5">
                  <div className="text-[0.6875rem] font-bold text-slate-500 dark:text-slate-400">
                    کارت‌های استفاده‌شده در این بازی:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {usedLastMoveCards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          setDrawnCardId(card.id);
                        }}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] text-[0.6875rem] font-semibold text-slate-600 dark:text-slate-300 hover:border-amber-500/40 cursor-pointer"
                        title="مشاهده دوباره یا برگرداندن به دسته"
                      >
                        {card.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
