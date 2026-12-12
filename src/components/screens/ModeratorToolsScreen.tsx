import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  SlidersHorizontal,
} from 'lucide-react';
import { useWakeLock } from '../../hooks/useWakeLock';
import {
  ActiveGameSession,
  AppPreferences,
  LastMoveCard,
  NightTrackId,
} from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import { sendMobileNotification } from '../../utils/mobileNotifications';
import {
  nightAmbient,
  playLastWordsAlarm,
  playTimerEndAlarm,
  unlockAudioContext,
} from '../../utils/soundEngine';
import { TimerAndAudioTab } from '../moderator/TimerAndAudioTab';
import { NightManagerTab, type NightResolutionPayload } from '../moderator/NightManagerTab';
import { DayManagerTab, type DayVotePayload } from '../moderator/DayManagerTab';
import type { GameLogEntry, ModeratorMatchState, PlayerTrackerState } from '../../types/game';
import { generateLocalId } from '../../utils/persian';
import {
  loadModeratorMatchState,
  saveModeratorMatchState,
} from '../../utils/storage';
import { Gavel, Moon, Timer } from 'lucide-react';

interface ModeratorToolsScreenProps {
  session: ActiveGameSession | null;
  preferences: AppPreferences;
  lastMoveCards: LastMoveCard[];
  usedLastMoveCardIds: string[];
  onDrawLastMoveCard: (cardId: string) => void;
  onUndoUsedLastMoveCard: (cardId: string) => void;
  onResetLastMoveDeck: () => void;
  onUpdatePreferences: (next: AppPreferences) => void;
  onOpenCustomization: () => void;
  onBack: () => void;
  onOpenRules?: () => void;
  onOpenGuide?: () => void;
}

export const ModeratorToolsScreen: React.FC<ModeratorToolsScreenProps> = ({
  session,
  preferences,
  lastMoveCards,
  usedLastMoveCardIds,
  onDrawLastMoveCard,
  onUndoUsedLastMoveCard,
  onResetLastMoveDeck,
  onUpdatePreferences,
  onOpenCustomization,
  onBack,
  onOpenRules,
  onOpenGuide,
}) => {
  // Timer & Ambient Sound State
  const [durationSeconds, setDurationSeconds] = useState(preferences.defaultSpeechSeconds);
  const [remainingSeconds, setRemainingSeconds] = useState(preferences.defaultSpeechSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isAmbientPlaying, setIsAmbientPlaying] = useState(() => nightAmbient.isRunning());
  const [ambientVolume, setAmbientVolume] = useState(preferences.nightVolume);

  /** ابزار گرداننده: تایمر یا مدیریت شب */
  const [toolsPanel, setToolsPanel] = useState<'timer' | 'night' | 'day'>('timer');

  const buildPlayersFromSession = (): PlayerTrackerState[] => {
    if (!session?.deck?.length) return [];
    return session.deck.map((d) => ({
      playerNumber: d.playerNumber,
      playerName: d.playerName,
      isAlive: true,
      warnings: 0,
      isSilenced: false,
      isShielded: false,
      votes: 0,
    }));
  };

  const [matchState, setMatchState] = useState<ModeratorMatchState>(() => {
    const saved = loadModeratorMatchState();
    if (saved && session && saved.sessionId === session.id) return saved;
    return {
      sessionId: session?.id ?? null,
      phase: 'night',
      roundNumber: 1,
      players: [],
      logs: [],
      usedCardIds: [],
      pickedStarter: null,
    };
  });

  useEffect(() => {
    if (!session) return;
    setMatchState((prev) => {
      if (prev.sessionId === session.id && prev.players.length > 0) return prev;
      const players = buildPlayersFromSession();
      const next: ModeratorMatchState = {
        sessionId: session.id,
        phase: 'night',
        roundNumber: prev.sessionId === session.id ? prev.roundNumber : 1,
        players: players.length ? players : prev.players,
        logs: prev.sessionId === session.id ? prev.logs : [],
        usedCardIds: prev.sessionId === session.id ? prev.usedCardIds : [],
        pickedStarter: prev.sessionId === session.id ? prev.pickedStarter : null,
      };
      saveModeratorMatchState(next);
      return next;
    });
  }, [session?.id]);

  useEffect(() => {
    saveModeratorMatchState(matchState);
  }, [matchState]);

  const handleApplyNightOutcome = (payload: NightResolutionPayload) => {
    setMatchState((prev) => {
      const players = prev.players.map((p) => {
        let next = { ...p };
        if (payload.eliminatedNumbers.includes(p.playerNumber)) {
          next = { ...next, isAlive: false };
        }
        if (payload.silencedNumber === p.playerNumber) {
          next = { ...next, isSilenced: true };
        }
        return next;
      });
      const newLogs: GameLogEntry[] = [
        ...payload.summaryLines.map((text) => ({
          id: generateLocalId('log'),
          round: prev.roundNumber,
          phase: 'night' as const,
          text,
          timestamp: Date.now(),
        })),
        {
          id: generateLocalId('log'),
          round: prev.roundNumber,
          phase: 'night' as const,
          text: payload.announcementText,
          timestamp: Date.now(),
        },
      ];
      return {
        ...prev,
        phase: 'day',
        roundNumber: prev.roundNumber + 1,
        players,
        logs: [...newLogs, ...prev.logs].slice(0, 200),
      };
    });
    setToolsPanel('timer');
  };

  const handleKick = (playerNumber: number) => {
    setMatchState((prev) => {
      const players = prev.players.map((p) =>
        p.playerNumber === playerNumber ? { ...p, isAlive: false } : p
      );
      const name = prev.players.find((p) => p.playerNumber === playerNumber)?.playerName ?? '';
      const log = {
        id: generateLocalId('log'),
        round: prev.roundNumber,
        phase: 'day' as const,
        text: `کیک: صندلی ${playerNumber} (${name}) از بازی خارج شد.`,
        timestamp: Date.now(),
      };
      return { ...prev, players, logs: [log, ...prev.logs].slice(0, 200) };
    });
  };

  const handleSwitchRole = (playerNumber: number, role: import('../../types/game').RoleDefinition) => {
    // نقش روی session.deck در والد نگه داشته می‌شود؛ اینجا فقط لاگ
    setMatchState((prev) => {
      const name = prev.players.find((p) => p.playerNumber === playerNumber)?.playerName ?? '';
      const log = {
        id: generateLocalId('log'),
        round: prev.roundNumber,
        phase: 'day' as const,
        text: `تعویض نقش: صندلی ${playerNumber} (${name}) → ${role.name}`,
        timestamp: Date.now(),
      };
      return { ...prev, logs: [log, ...prev.logs].slice(0, 200) };
    });
  };

  const handleApplyDayVote = (payload: DayVotePayload) => {
    setMatchState((prev) => {
      const players = prev.players.map((p) =>
        payload.eliminated === p.playerNumber ? { ...p, isAlive: false } : p
      );
      const log = {
        id: generateLocalId('log'),
        round: prev.roundNumber,
        phase: 'day' as const,
        text: payload.summary,
        timestamp: Date.now(),
      };
      return {
        ...prev,
        phase: 'night',
        roundNumber: prev.roundNumber + (payload.eliminated !== null ? 0 : 0),
        players,
        logs: [log, ...prev.logs].slice(0, 200),
      };
    });
  };


  // Wall-clock refs to eliminate mobile browser timer drift
  const targetEndMsRef = useRef<number>(0);
  const lastTickedSecRef = useRef<number>(-1);
  const hasPlayedLastWordsBellRef = useRef<boolean>(false);

  // Keep phone screen awake while using timer and night audio
  useWakeLock(isRunning || isAmbientPlaying);

  useEffect(() => {
    setAmbientVolume(preferences.nightVolume);
    nightAmbient.setVolume(preferences.nightVolume);
  }, [preferences.nightVolume]);

  useEffect(() => {
    return () => {
      nightAmbient.stop();
    };
  }, []);

  // Zero-drift wall-clock Countdown Effect with escalating last-10s ticks
  useEffect(() => {
    if (!isRunning) return;

    targetEndMsRef.current = Date.now() + remainingSeconds * 1000;
    lastTickedSecRef.current = remainingSeconds;

    const syncTimer = () => {
      const nextSec = Math.max(0, Math.ceil((targetEndMsRef.current - Date.now()) / 1000));
      setRemainingSeconds(nextSec);

      if (nextSec === 0) {
        setIsRunning(false);
        if (lastTickedSecRef.current !== 0) {
          lastTickedSecRef.current = 0;
          if (!isMuted) {
            void playTimerEndAlarm(preferences.alarmSoundId, 2);
          }
          triggerHaptic('timerEnd', preferences.vibrateOnTimerEnd);
          void sendMobileNotification({
            title: 'پایان زمان — GodClub',
            body: session
              ? `زمان نوبت در سناریوی ${session.scenarioName} به پایان رسید.`
              : 'زمان تایمر به پایان رسید.',
            tag: 'dialogue-timer-end',
          });
        }
        return;
      }

      if (nextSec !== lastTickedSecRef.current) {
        lastTickedSecRef.current = nextSec;
        if (
          preferences.warningCountdownSeconds > 0 &&
          nextSec <= preferences.warningCountdownSeconds &&
          !hasPlayedLastWordsBellRef.current
        ) {
          hasPlayedLastWordsBellRef.current = true;
          if (!isMuted) {
            void playLastWordsAlarm(preferences.lastWordsSoundId);
          }
          triggerHaptic('countdownTick', preferences.vibrateOnTimerEnd);
        }
      }
    };

    const id = window.setInterval(syncTimer, 200);
    document.addEventListener('visibilitychange', syncTimer);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', syncTimer);
    };
    // Intentionally sync only when running state or sound prefs change; remainingSeconds is captured on start/resume
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isRunning,
    isMuted,
    preferences.alarmSoundId,
    preferences.lastWordsSoundId,
    preferences.vibrateOnTimerEnd,
    preferences.warningCountdownSeconds,
  ]);

  // Timer & Audio handlers
  const selectPreset = (secs: number) => {
    unlockAudioContext();
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    hasPlayedLastWordsBellRef.current = false;
    setIsRunning(false);
    setDurationSeconds(secs);
    setRemainingSeconds(secs);
  };

  const togglePlayPause = () => {
    unlockAudioContext();
    if (remainingSeconds === 0) {
      triggerHaptic('timerStart', preferences.hapticFeedbackEnabled);
      const startsInLastWords =
        preferences.warningCountdownSeconds > 0 &&
        durationSeconds <= preferences.warningCountdownSeconds;
      hasPlayedLastWordsBellRef.current = startsInLastWords;
      if (startsInLastWords && !isMuted) {
        void playLastWordsAlarm(preferences.lastWordsSoundId);
      }
      setRemainingSeconds(durationSeconds);
      setIsRunning(true);
      return;
    }

    const nextRunning = !isRunning;
    if (
      nextRunning &&
      preferences.warningCountdownSeconds > 0 &&
      remainingSeconds <= preferences.warningCountdownSeconds &&
      !hasPlayedLastWordsBellRef.current
    ) {
      hasPlayedLastWordsBellRef.current = true;
      if (!isMuted) {
        void playLastWordsAlarm(preferences.lastWordsSoundId);
      }
    }
    triggerHaptic(nextRunning ? 'timerStart' : 'timerPause', preferences.hapticFeedbackEnabled);
    setIsRunning(nextRunning);
  };

  const resetTimer = () => {
    triggerHaptic('timerPause', preferences.hapticFeedbackEnabled);
    hasPlayedLastWordsBellRef.current = false;
    setIsRunning(false);
    setRemainingSeconds(durationSeconds);
  };

  const handleToggleAmbient = async () => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    if (nightAmbient.isRunning()) {
      nightAmbient.stop();
      setIsAmbientPlaying(false);
    } else {
      const started = await nightAmbient.start(ambientVolume, preferences.nightTrackId);
      setIsAmbientPlaying(started);
    }
  };

  useEffect(() => {
    if (isAmbientPlaying && nightAmbient.getTrackId() !== preferences.nightTrackId) {
      void nightAmbient.start(ambientVolume, preferences.nightTrackId).then((started) => {
        setIsAmbientPlaying(started);
      });
    }
  }, [preferences.nightTrackId, isAmbientPlaying, ambientVolume]);

  const handleSelectNightTrack = (trackId: NightTrackId) => {
    onUpdatePreferences({ ...preferences, nightTrackId: trackId });
  };

  const handleChangeAmbientVolume = (vol: number) => {
    setAmbientVolume(vol);
    nightAmbient.setVolume(vol);
    onUpdatePreferences({ ...preferences, nightVolume: vol });
  };

  return (
    <div className="relative z-10 min-h-dvh flex flex-col bg-transparent pb-10 pb-safe transition-colors">
      {/* Compact High-Contrast Top Bar */}
      <header className="sticky top-0 z-30 pt-safe min-h-[calc(3.75rem+env(safe-area-inset-top))] py-1.5 bg-white/85 dark:bg-[#090B10]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/12 px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="بازگشت"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
              {toolsPanel === 'timer' ? 'تایمر و صدا' : toolsPanel === 'night' ? 'مدیریت شب' : 'مدیریت روز'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/18 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 px-3 py-2 min-h-[44px] min-w-[44px] justify-center text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
              aria-label="راهنمای گام‌به‌گام"
              title="راهنمای گام‌به‌گام"
            >
              <GraduationCap className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400" />
              <span className="hidden md:inline">راهنما</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCustomization}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/18 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 px-3 py-2 min-h-[44px] min-w-[44px] justify-center text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
            aria-label="شخصی‌سازی"
            title="شخصی‌سازی آهنگ، آلارم و قوانین"
          >
            <SlidersHorizontal className="w-[18px] h-[18px] text-amber-600 dark:text-amber-400" />
            <span className="hidden sm:inline">شخصی‌سازی</span>
          </button>

          {session && onOpenRules && (
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center justify-center rounded-xl border border-blue-500/35 dark:border-blue-400/35 bg-blue-500/12 dark:bg-blue-500/15 hover:bg-blue-500/20 dark:hover:bg-blue-500/25 min-h-[44px] min-w-[44px] text-blue-800 dark:text-blue-100 cursor-pointer"
              aria-label="قوانین"
              title="قوانین"
            >
              <BookOpen className="w-[18px] h-[18px] text-blue-600 dark:text-blue-300" />
            </button>
          )}
        </div>
      </header>

      {/* Sub-nav: Timer | Night */}
      <div className="w-full max-w-5xl lg:max-w-7xl xl:max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-8 pt-3">
        <div className="inline-flex p-1 rounded-2xl border border-[color:var(--gc-gold-border)] bg-[color:var(--gc-night-panel)]/80 dark:bg-[#141210]/90 shadow-sm gap-1">
          <button
            type="button"
            onClick={() => setToolsPanel('timer')}
            className={`min-h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              toolsPanel === 'timer'
                ? 'bg-[color:var(--gc-gold)] text-slate-950 shadow'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/5'
            }`}
          >
            <Timer className="w-4 h-4" />
            تایمر و صدا
          </button>
          <button
            type="button"
            onClick={() => setToolsPanel('night')}
            className={`min-h-10 px-3 sm:px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              toolsPanel === 'night'
                ? 'bg-[color:var(--gc-gold)] text-slate-950 shadow'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/5'
            }`}
          >
            <Moon className="w-4 h-4" />
            شب
          </button>
          <button
            type="button"
            onClick={() => setToolsPanel('day')}
            className={`min-h-10 px-3 sm:px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              toolsPanel === 'day'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/5'
            }`}
          >
            <Gavel className="w-4 h-4" />
            روز
          </button>
        </div>
      </div>

      <main className="w-full max-w-5xl lg:max-w-7xl xl:max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-safe">
        {toolsPanel === 'timer' ? (
          <TimerAndAudioTab
            durationSeconds={durationSeconds}
            remainingSeconds={remainingSeconds}
            isRunning={isRunning}
            isMuted={isMuted}
            preferences={preferences}
            onUpdatePreferences={onUpdatePreferences}
            onToggleMute={() => setIsMuted((m) => !m)}
            onSelectPreset={selectPreset}
            onTogglePlayPause={togglePlayPause}
            onResetTimer={resetTimer}
            isAmbientPlaying={isAmbientPlaying}
            ambientVolume={ambientVolume}
            onToggleAmbient={() => void handleToggleAmbient()}
            onChangeAmbientVolume={handleChangeAmbientVolume}
            onSelectNightTrack={(t) => void handleSelectNightTrack(t)}
            lastMoveCards={lastMoveCards}
            usedLastMoveCardIds={usedLastMoveCardIds}
            onDrawLastMoveCard={onDrawLastMoveCard}
            onUndoUsedLastMoveCard={onUndoUsedLastMoveCard}
            onResetLastMoveDeck={onResetLastMoveDeck}
            onOpenLastMoveSettings={onOpenCustomization}
          />
        ) : toolsPanel === 'night' ? (
          <div className="space-y-4">
            {!session ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-100">
                برای ثبت شب، جلسه بازی فعال لازم است.
              </div>
            ) : (
              <NightManagerTab
                session={session}
                roundNumber={matchState.roundNumber}
                players={
                  matchState.players.length > 0 ? matchState.players : buildPlayersFromSession()
                }
                defaultSniperPenalty
                onApplyNightOutcome={handleApplyNightOutcome}
              />
            )}
            {matchState.logs.length > 0 && (
              <section className="rounded-2xl border border-white/10 bg-[#141210] p-3 space-y-2">
                <h3 className="text-xs font-extrabold text-slate-100">تاریخچه رویدادها</h3>
                <ul className="space-y-1.5 max-h-[36vh] overflow-y-auto">
                  {matchState.logs.map((log) => (
                    <li key={log.id} className="rounded-lg bg-black/25 px-2.5 py-1.5 text-[0.7rem] text-slate-300">
                      <span className="text-amber-400 font-bold">راند {log.round} · {log.phase === 'night' ? 'شب' : 'روز'}</span>
                      <span className="mx-1 text-slate-600">·</span>
                      {log.text}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {!session ? (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm">جلسه فعال لازم است.</div>
            ) : (
              <DayManagerTab
                session={session}
                roundNumber={matchState.roundNumber}
                players={matchState.players.length > 0 ? matchState.players : buildPlayersFromSession()}
                onKick={handleKick}
                onSwitchRole={handleSwitchRole}
                onApplyDayVote={handleApplyDayVote}
              />
            )}
            {matchState.logs.length > 0 && (
              <section className="rounded-2xl border border-white/10 bg-[#141210] p-3 space-y-2">
                <h3 className="text-xs font-extrabold text-slate-100">تاریخچه رویدادها</h3>
                <ul className="space-y-1.5 max-h-[36vh] overflow-y-auto">
                  {matchState.logs.map((log) => (
                    <li key={log.id} className="rounded-lg bg-black/25 px-2.5 py-1.5 text-[0.7rem] text-slate-300">
                      <span className="text-rose-400 font-bold">راند {log.round} · {log.phase === 'night' ? 'شب' : 'روز'}</span>
                      <span className="mx-1 text-slate-600">·</span>
                      {log.text}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
