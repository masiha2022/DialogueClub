import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Coffee,
  Copy,
  Download,
  FileUp,
  GitMerge,
  Image as ImageIcon,
  Maximize2,
  MessageCircle,
  Minus,
  Moon,
  Music,
  Palette,
  Pause,
  Phone,
  Play,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sun,
  Timer,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppPreferences,
  CafeMember,
  CafeOrderColumn,
  CustomNightTrack,
  HomeBackdropId,
  HomeLobbyPlayer,
  MemberContactMethod,
  NightTrackId,
  RoleBankItem,
  Scenario,
} from '../../types/game';
import { deleteCustomAudioFile, saveCustomAudioFile } from '../../utils/audioStorage';
import { compressImageFileToDataUrl, HOME_BACKDROP_OPTIONS } from '../../utils/backdrop';
import {
  downloadCafeMembersBackup,
  parseCafeMembersImport,
  serializeCafeMembersBackup,
} from '../../utils/cafeMembersBackup';
import {
  downloadFullCafeBackup,
  FullCafeBackupData,
  FullCafeBackupPayload,
  parseFullCafeBackup,
  serializeFullCafeBackup,
} from '../../utils/fullCafeBackup';
import { triggerHaptic } from '../../utils/haptics';
import { generateLocalId, hexToRgba, toPersianDigits } from '../../utils/persian';
import {
  getThemePatternBackground,
  getThemePatternSize,
  SCENARIO_THEME_OPTIONS,
  SCENARIO_VISUAL_THEMES,
} from '../../utils/scenarioTheme';
import {
  nightAmbient,
  playLastWordsAlarm,
  playTimerEndAlarm,
} from '../../utils/soundEngine';
import {
  clampUiScale,
  DEFAULT_APP_PREFERENCES,
  DEFAULT_CAFE_ORDER_COLUMNS,
  MAX_UI_SCALE,
  MIN_UI_SCALE,
  UI_SCALE_STEP,
} from '../../utils/storage';
import {
  CAFE_COLUMN_ICON_OPTIONS,
  CafeColumnIcon,
} from '../CafeColumnIcon';
import { HomeBackdropArt } from '../HomeBackdropArt';

interface CustomizationModalProps {
  preferences: AppPreferences;
  orderColumns: CafeOrderColumn[];
  scenarios: Scenario[];
  customBankRoles: RoleBankItem[];
  cafeMembers: CafeMember[];
  homeLobbyPlayers: HomeLobbyPlayer[];
  savedRostersCount?: number;
  onUpdatePreferences: (next: AppPreferences) => void;
  onUpdateOrderColumns: (next: CafeOrderColumn[]) => void;
  onImportCafeMembers: (
    incoming: CafeMember[],
    mode: 'merge' | 'replace'
  ) => { addedCount: number; updatedCount: number; totalCount: number };
  onRestoreFullBackup: (data: FullCafeBackupData) => void;
  onClose: () => void;
}

export const CustomizationModal: React.FC<CustomizationModalProps> = ({
  preferences,
  orderColumns,
  scenarios,
  customBankRoles,
  cafeMembers,
  homeLobbyPlayers,
  savedRostersCount = 0,
  onUpdatePreferences,
  onUpdateOrderColumns,
  onImportCafeMembers,
  onRestoreFullBackup,
  onClose,
}) => {
  const [previewingNight, setPreviewingNight] = useState(false);
  const [newPresetSec, setNewPresetSec] = useState('120');
  const [audioStatusMsg, setAudioStatusMsg] = useState<string | null>(null);
  const [editingIconColIndex, setEditingIconColIndex] = useState<number | null>(null);
  const [pendingBackupRestore, setPendingBackupRestore] = useState<FullCafeBackupPayload | null>(null);
  const [backupRestoreError, setBackupRestoreError] = useState<string | null>(null);
  const [copiedFullBackup, setCopiedFullBackup] = useState(false);

  // Cafe members export / import / merge state
  const [showMembersImportPanel, setShowMembersImportPanel] = useState(false);
  const [copiedMembersJson, setCopiedMembersJson] = useState(false);
  const [membersImportText, setMembersImportText] = useState('');
  const [membersImportMode, setMembersImportMode] = useState<'merge' | 'replace'>('merge');
  const [membersImportError, setMembersImportError] = useState<string | null>(null);
  const membersImportFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewingNight) {
        nightAmbient.stop();
      }
    };
  }, [previewingNight]);

  const update = (patch: Partial<AppPreferences>) => {
    onUpdatePreferences({ ...preferences, ...patch });
  };

  const handlePreviewNightTrack = async (trackId: NightTrackId) => {
    if (previewingNight && nightAmbient.getTrackId() === trackId) {
      nightAmbient.stop();
      setPreviewingNight(false);
      return;
    }
    nightAmbient.stop();
    const ok = await nightAmbient.start(preferences.nightVolume, trackId);
    setPreviewingNight(ok);
  };

  const handleUploadNightAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
        // ignore single failure
      }
    }

    if (addedTracks.length === 0) {
      setAudioStatusMsg('خطا در ذخیره فایل صوتی در حافظه دستگاه.');
      return;
    }

    const nextTracks = [...(preferences.customNightTracks ?? []), ...addedTracks];
    const nextTrackId: NightTrackId = `custom:${addedTracks[0].id}`;
    update({
      customNightTracks: nextTracks,
      nightTrackId: nextTrackId,
    });
    setAudioStatusMsg(
      addedTracks.length === 1
        ? `آهنگ «${addedTracks[0].name}» به فهرست آهنگ‌های دلخواه اضافه شد.`
        : `${toPersianDigits(addedTracks.length)} آهنگ دلخواه به فهرست اضافه شد.`
    );
  };

  const handleUploadAlarmAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await saveCustomAudioFile('timer_alarm', file);
      update({
        alarmSoundId: 'custom',
        alarmCustomName: file.name,
      });
      setAudioStatusMsg(`صدای آلارم «${file.name}» برای استفاده آفلاین ذخیره شد.`);
    } catch {
      setAudioStatusMsg('خطا در ذخیره فایل آلارم.');
    }
  };

  const handleDeleteCustomNightTrack = async (trackId: string) => {
    const targetFullId: NightTrackId = `custom:${trackId}`;
    if (previewingNight && nightAmbient.getTrackId() === targetFullId) {
      nightAmbient.stop();
      setPreviewingNight(false);
    }
    await deleteCustomAudioFile(`night_custom_${trackId}`);
    const nextTracks = (preferences.customNightTracks ?? []).filter((t) => t.id !== trackId);
    const nextSelected: NightTrackId =
      preferences.nightTrackId === targetFullId
        ? nextTracks.length > 0
          ? `custom:${nextTracks[0].id}`
          : 'custom'
        : preferences.nightTrackId;
    update({
      customNightTracks: nextTracks,
      nightTrackId: nextSelected,
    });
  };

  const handleClearLegacyCustomNight = async () => {
    if (previewingNight && nightAmbient.getTrackId() === 'custom') {
      nightAmbient.stop();
      setPreviewingNight(false);
    }
    await deleteCustomAudioFile('night_music');
    const customTracks = preferences.customNightTracks ?? [];
    update({
      nightTrackId:
        preferences.nightTrackId === 'custom'
          ? customTracks.length > 0
            ? `custom:${customTracks[0].id}`
            : 'custom'
          : preferences.nightTrackId,
      nightCustomTrackName: '',
    });
  };

  const handleClearCustomAlarm = async () => {
    await deleteCustomAudioFile('timer_alarm');
    update({
      alarmSoundId: 'bell',
      alarmCustomName: '',
    });
  };

  const handleUploadLastWordsAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await saveCustomAudioFile('last_words_alarm', file);
      update({
        lastWordsSoundId: 'custom',
        lastWordsCustomName: file.name,
      });
      setAudioStatusMsg(`زنگ کلام آخر «${file.name}» برای استفاده آفلاین ذخیره شد.`);
    } catch {
      setAudioStatusMsg('خطا در ذخیره فایل زنگ کلام آخر.');
    }
  };

  const handleClearCustomLastWords = async () => {
    await deleteCustomAudioFile('last_words_alarm');
    update({
      lastWordsSoundId: 'bell',
      lastWordsCustomName: '',
    });
  };

  const handleAddTimerPreset = () => {
    const parsed = parseInt(newPresetSec, 10);
    if (Number.isNaN(parsed) || parsed < 5 || parsed > 600) return;
    if (preferences.customTimerPresets.includes(parsed)) return;
    const nextPresets = [...preferences.customTimerPresets, parsed].sort((a, b) => a - b);
    update({ customTimerPresets: nextPresets });
    setNewPresetSec('');
  };

  const handleRemoveTimerPreset = (sec: number) => {
    if (preferences.customTimerPresets.length <= 1) return;
    update({
      customTimerPresets: preferences.customTimerPresets.filter((s) => s !== sec),
    });
  };

  const handleDownloadFullBackup = () => {
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    downloadFullCafeBackup({
      scenarios,
      customBankRoles,
      cafeMembers,
      cafeOrderColumns: orderColumns,
      homeLobbyPlayers,
      preferences,
    });
    setAudioStatusMsg('فایل بکاپ کامل کافه با موفقیت دانلود شد.');
  };

  const handleCopyFullBackup = async () => {
    const json = serializeFullCafeBackup({
      scenarios,
      customBankRoles,
      cafeMembers,
      cafeOrderColumns: orderColumns,
      homeLobbyPlayers,
      preferences,
    });
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      const el = document.createElement('textarea');
      el.value = json;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setCopiedFullBackup(true);
    window.setTimeout(() => setCopiedFullBackup(false), 2000);
  };

  const handleSelectBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseFullCafeBackup(String(reader.result ?? ''));
        setPendingBackupRestore(parsed);
        setBackupRestoreError(null);
      } catch (err) {
        setPendingBackupRestore(null);
        setBackupRestoreError(
          err instanceof Error ? err.message : 'خطا در خواندن فایل بکاپ.'
        );
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestoreFullBackup = () => {
    if (!pendingBackupRestore) return;
    nightAmbient.stop();
    setPreviewingNight(false);
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    onRestoreFullBackup(pendingBackupRestore.data);
    setPendingBackupRestore(null);
    setBackupRestoreError(null);
    setAudioStatusMsg('بکاپ کامل کافه با موفقیت بازیابی و اعمال شد.');
  };

  const parsedMembersImportPreview = useMemo(() => {
    if (!membersImportText.trim()) return null;
    try {
      return { members: parseCafeMembersImport(membersImportText), error: null };
    } catch (err) {
      return {
        members: null,
        error: err instanceof Error ? err.message : 'فایل معتبر نیست',
      };
    }
  }, [membersImportText]);

  const handleCopyMembersBackup = async () => {
    const json = serializeCafeMembersBackup(cafeMembers);
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      const el = document.createElement('textarea');
      el.value = json;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setCopiedMembersJson(true);
    window.setTimeout(() => setCopiedMembersJson(false), 2000);
  };

  const handleSelectMembersImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setMembersImportText(String(reader.result ?? ''));
      setMembersImportError(null);
    };
    reader.readAsText(file);
  };

  const handleApplyMembersImport = () => {
    try {
      const incoming = parseCafeMembersImport(membersImportText);
      const summary = onImportCafeMembers(incoming, membersImportMode);
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      setShowMembersImportPanel(false);
      setMembersImportText('');
      setMembersImportError(null);
      if (membersImportMode === 'merge') {
        setAudioStatusMsg(
          `مرج اعضا انجام شد: ${toPersianDigits(summary.addedCount)} عضو جدید اضافه و ${toPersianDigits(summary.updatedCount)} عضو به‌روزرسانی شد.`
        );
      } else {
        setAudioStatusMsg(
          `بانک اعضا با ${toPersianDigits(summary.totalCount)} عضو جایگزین شد.`
        );
      }
    } catch (err) {
      setMembersImportError(
        err instanceof Error ? err.message : 'خطا در پردازش فایل پشتیبان اعضا'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/8 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
              تنظیمات
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              nightAmbient.stop();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-center cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {audioStatusMsg && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
              <span>{audioStatusMsg}</span>
              <button
                type="button"
                onClick={() => setAudioStatusMsg(null)}
                className="text-emerald-700 dark:text-emerald-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

              {/* Theme Mode (Day / Night) */}
              <section className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-white/8">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  {preferences.themeMode === 'light' ? (
                    <Sun className="w-4 h-4 text-amber-500" />
                  ) : (
                    <Moon className="w-4 h-4 text-amber-400" />
                  )}
                  <span>تم نمایش</span>
                </h3>

                <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10]">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                      update({ themeMode: 'light' });
                    }}
                    className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      preferences.themeMode === 'light'
                        ? 'bg-amber-500 text-slate-950 shadow-sm font-extrabold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>روز</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                      update({ themeMode: 'dark' });
                    }}
                    className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      preferences.themeMode !== 'light'
                        ? 'bg-amber-500 text-slate-950 shadow-sm font-extrabold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>شب</span>
                  </button>
                </div>
              </section>

              {/* Member List Contact Method */}
              <section className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-white/8">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>نحوه تماس اعضا</span>
                </h3>

                <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10]">
                  {(
                    [
                      {
                        id: 'phone' as MemberContactMethod,
                        label: 'تلفن',
                        icon: <Phone className="w-4 h-4" />,
                      },
                      {
                        id: 'telegram' as MemberContactMethod,
                        label: 'تلگرام',
                        icon: <Send className="w-4 h-4" />,
                      },
                      {
                        id: 'whatsapp' as MemberContactMethod,
                        label: 'واتساپ',
                        icon: <MessageCircle className="w-4 h-4" />,
                      },
                    ] as const
                  ).map((opt) => {
                    const selected =
                      (preferences.memberContactMethod ?? 'phone') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          update({ memberContactMethod: opt.id });
                        }}
                        className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          selected
                            ? 'bg-amber-500 text-slate-950 shadow-sm font-extrabold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Global App Zoom / UI Scale */}
              <section className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-white/8">
                {(() => {
                  const uiScale = clampUiScale(preferences.uiScale);
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                          <Maximize2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          <span>مقیاس نمایش</span>
                        </h3>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                            {toPersianDigits(uiScale)}٪
                          </span>
                          {uiScale !== 100 && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                update({ uiScale: 100 });
                              }}
                              className="min-h-7 px-2 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                            >
                              ۱۰۰٪
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 p-1.5 rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10]">
                        <button
                          type="button"
                          disabled={uiScale <= MIN_UI_SCALE}
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                            update({
                              uiScale: Math.max(MIN_UI_SCALE, uiScale - UI_SCALE_STEP),
                            });
                          }}
                          className="w-10 h-10 rounded-xl bg-white dark:bg-[#121620] border border-slate-300 dark:border-white/10 hover:border-amber-500/60 disabled:opacity-35 text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
                          aria-label="کوچک‌نمایی"
                        >
                          <Minus className="w-4 h-4" />
                        </button>

                        <div className="flex-1 grid grid-cols-3 gap-1.5 px-1">
                          {([85, 100, 115] as const).map((preset) => {
                            const isActive = uiScale === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                  update({ uiScale: preset });
                                }}
                                className={`min-h-10 rounded-xl text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                                  isActive
                                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                                    : 'bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-amber-500/45'
                                }`}
                              >
                                {toPersianDigits(preset)}٪
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          disabled={uiScale >= MAX_UI_SCALE}
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                            update({
                              uiScale: Math.min(MAX_UI_SCALE, uiScale + UI_SCALE_STEP),
                            });
                          }}
                          className="w-10 h-10 rounded-xl bg-white dark:bg-[#121620] border border-slate-300 dark:border-white/10 hover:border-amber-500/60 disabled:opacity-35 text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
                          aria-label="بزرگنمایی"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  );
                })()}
              </section>

              {/* Cafe Menu Order Columns */}
              <section className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-white/8">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Coffee className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>ستون‌های منوی کافه</span>
                </h3>

                <div className="grid grid-cols-4 gap-2">
                  {orderColumns.map((col, idx) => {
                    const isPickingIcon = editingIconColIndex === idx;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          setEditingIconColIndex(isPickingIcon ? null : idx);
                        }}
                        className={`min-h-[48px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                          isPickingIcon
                            ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] text-amber-600 dark:text-amber-400 hover:border-amber-500/50'
                        }`}
                        aria-label={`ستون ${toPersianDigits(idx + 1)}: تغییر آیکون`}
                        title={`تغییر آیکون ستون ${toPersianDigits(idx + 1)}`}
                      >
                        <CafeColumnIcon icon={col.icon} className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>

                {editingIconColIndex !== null && orderColumns[editingIconColIndex] && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>
                        انتخاب آیکون ستون {toPersianDigits(editingIconColIndex + 1)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingIconColIndex(null)}
                        className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        aria-label="بستن انتخاب آیکون"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {CAFE_COLUMN_ICON_OPTIONS.map((opt) => {
                        const selected = orderColumns[editingIconColIndex].icon === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                              onUpdateOrderColumns(
                                orderColumns.map((c, i) =>
                                  i === editingIconColIndex
                                    ? { ...c, icon: opt.id, label: opt.label }
                                    : c
                                )
                              );
                              setEditingIconColIndex(null);
                            }}
                            title={opt.label}
                            aria-label={opt.label}
                            className={`min-h-[38px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                              selected
                                ? 'border-amber-500 bg-amber-500 text-slate-950'
                                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] text-slate-700 dark:text-slate-300 hover:border-amber-500/45'
                            }`}
                          >
                            <CafeColumnIcon icon={opt.id} className="w-4 h-4" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Night Cover Music Track Selection */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Music className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>آهنگ شب</span>
                  </h3>
                  <label className="min-h-[38px] px-3 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>افزودن آهنگ</span>
                    <input
                      type="file"
                      accept="audio/*"
                      multiple
                      onChange={(e) => void handleUploadNightAudio(e)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-3.5 space-y-2.5">
                  {!preferences.nightCustomTrackName &&
                  (preferences.customNightTracks ?? []).length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-1">
                      آهنگی اضافه نشده است
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {preferences.nightCustomTrackName && (
                        <div
                          className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                            preferences.nightTrackId === 'custom'
                              ? 'border-blue-500/50 bg-blue-500/10'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => update({ nightTrackId: 'custom' })}
                            className="flex-1 flex items-center gap-2.5 text-right min-w-0 cursor-pointer"
                          >
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                preferences.nightTrackId === 'custom'
                                  ? 'border-blue-500 bg-blue-500 text-white dark:text-slate-950'
                                  : 'border-slate-400 dark:border-slate-600'
                              }`}
                            >
                              {preferences.nightTrackId === 'custom' && (
                                <Check className="w-3 h-3" strokeWidth={3} />
                              )}
                            </div>
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {preferences.nightCustomTrackName}
                            </span>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handlePreviewNightTrack('custom')}
                              className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] flex items-center justify-center text-blue-600 dark:text-blue-300 cursor-pointer"
                              title="پخش پیش‌نمایش"
                            >
                              {previewingNight && nightAmbient.getTrackId() === 'custom' ? (
                                <Pause className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleClearLegacyCustomNight()}
                              className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 flex items-center justify-center cursor-pointer"
                              title="حذف آهنگ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {(preferences.customNightTracks ?? []).map((trk) => {
                        const fullId: NightTrackId = `custom:${trk.id}`;
                        const selected = preferences.nightTrackId === fullId;
                        const isPlayingThis =
                          previewingNight && nightAmbient.getTrackId() === fullId;

                        return (
                          <div
                            key={trk.id}
                            className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                              selected
                                ? 'border-blue-500/50 bg-blue-500/10'
                                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => update({ nightTrackId: fullId })}
                              className="flex-1 flex items-center gap-2.5 text-right min-w-0 cursor-pointer"
                            >
                              <div
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  selected
                                    ? 'border-blue-500 bg-blue-500 text-white dark:text-slate-950'
                                    : 'border-slate-400 dark:border-slate-600'
                                }`}
                              >
                                {selected && <Check className="w-3 h-3" strokeWidth={3} />}
                              </div>
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                {trk.name}
                              </span>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handlePreviewNightTrack(fullId)}
                                className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] flex items-center justify-center text-blue-600 dark:text-blue-300 cursor-pointer"
                                title={isPlayingThis ? 'توقف پیش‌نمایش' : 'پخش پیش‌نمایش'}
                              >
                                {isPlayingThis ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteCustomNightTrack(trk.id)}
                                className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 flex items-center justify-center cursor-pointer"
                                title="حذف آهنگ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    <span>بلندی صدا</span>
                    <span>{toPersianDigits(Math.round(preferences.nightVolume * 100))}٪</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={preferences.nightVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      update({ nightVolume: val });
                      nightAmbient.setVolume(val);
                    }}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              </section>

              {/* Timer End Alarm Sound */}
              <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/8">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>زنگ تایمر</span>
                  </h3>
                  <label className="min-h-[38px] px-3 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>افزودن صدا</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleUploadAlarmAudio}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-3.5">
                  {!preferences.alarmCustomName ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-1">
                      صدای دلخواه اضافه نشده است
                    </p>
                  ) : (
                    <div
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                        preferences.alarmSoundId === 'custom'
                          ? 'border-amber-500/50 bg-amber-500/12'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          update({
                            alarmSoundId: preferences.alarmSoundId === 'custom' ? 'bell' : 'custom',
                          })
                        }
                        className="flex-1 flex items-center gap-2.5 text-right min-w-0 cursor-pointer"
                      >
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            preferences.alarmSoundId === 'custom'
                              ? 'border-amber-500 bg-amber-500 text-slate-950'
                              : 'border-slate-400 dark:border-slate-600'
                          }`}
                        >
                          {preferences.alarmSoundId === 'custom' && (
                            <Check className="w-3 h-3" strokeWidth={3} />
                          )}
                        </div>
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {preferences.alarmCustomName}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void playTimerEndAlarm('custom')}
                          className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-amber-600 dark:text-amber-300 cursor-pointer"
                          title="تست صدا"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleClearCustomAlarm}
                          className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                          title="حذف صدا"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Last Words Countdown & Bell Sound */}
              <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/8">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>زنگ کلام آخر</span>
                  </h3>
                  <label className="min-h-[38px] px-3 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>افزودن صدا</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleUploadLastWordsAudio}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-3.5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      مدت کلام آخر
                    </span>
                    <div className="grid grid-cols-4 sm:flex items-center gap-1.5">
                      {([0, 3, 5, 10] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => update({ warningCountdownSeconds: sec })}
                          className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold cursor-pointer tabular-nums ${
                            preferences.warningCountdownSeconds === sec
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-white dark:bg-[#121620] text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-white/10'
                          }`}
                        >
                          {sec === 0 ? 'خاموش' : `${toPersianDigits(sec)} ث`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-3.5">
                  {!preferences.lastWordsCustomName ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-1">
                      صدای دلخواه اضافه نشده است
                    </p>
                  ) : (
                    <div
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                        preferences.lastWordsSoundId === 'custom'
                          ? 'border-amber-500/50 bg-amber-500/12'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          update({
                            lastWordsSoundId:
                              preferences.lastWordsSoundId === 'custom' ? 'bell' : 'custom',
                          })
                        }
                        className="flex-1 flex items-center gap-2.5 text-right min-w-0 cursor-pointer"
                      >
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            preferences.lastWordsSoundId === 'custom'
                              ? 'border-amber-500 bg-amber-500 text-slate-950'
                              : 'border-slate-400 dark:border-slate-600'
                          }`}
                        >
                          {preferences.lastWordsSoundId === 'custom' && (
                            <Check className="w-3 h-3" strokeWidth={3} />
                          )}
                        </div>
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {preferences.lastWordsCustomName}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void playLastWordsAlarm('custom')}
                          className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-amber-600 dark:text-amber-300 cursor-pointer"
                          title="تست صدا"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleClearCustomLastWords}
                          className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                          title="حذف صدا"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Timers */}
              <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/8">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Timer className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>تایمر</span>
                </h3>
                <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    زمان پیش‌فرض
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          defaultSpeechSeconds: Math.max(10, preferences.defaultSpeechSeconds - 5),
                        })
                      }
                      className="w-9 h-9 rounded-lg bg-white dark:bg-[#121620] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-16 text-center text-sm font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                      {toPersianDigits(preferences.defaultSpeechSeconds)} ثانیه
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          defaultSpeechSeconds: Math.min(300, preferences.defaultSpeechSeconds + 5),
                        })
                      }
                      className="w-9 h-9 rounded-lg bg-white dark:bg-[#121620] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-white/6 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    زمان‌های آماده
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {preferences.customTimerPresets.map((sec) => (
                      <div
                        key={sec}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums"
                      >
                        <span>{toPersianDigits(sec)} ثانیه</span>
                        {preferences.customTimerPresets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTimerPreset(sec)}
                            className="text-slate-400 hover:text-red-500 cursor-pointer"
                            aria-label="حذف"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={5}
                      max={600}
                      value={newPresetSec}
                      onChange={(e) => setNewPresetSec(e.target.value)}
                      placeholder="ثانیه"
                      className="w-28 min-h-[40px] rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#121620] px-3 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500/60"
                    />
                    <button
                      type="button"
                      onClick={handleAddTimerPreset}
                      className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>افزودن</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Card Visual Theme */}
            <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/8">
              <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>تم کارت‌های نقش</span>
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {SCENARIO_THEME_OPTIONS.map((opt) => {
                    const isDark = preferences.themeMode !== 'light';
                    const isSelected = (preferences.cardVisualTheme ?? 'auto') === opt.id;
                    const previewTheme =
                      opt.id === 'auto'
                        ? SCENARIO_VISUAL_THEMES.godfather
                        : SCENARIO_VISUAL_THEMES[opt.id];
                    const previewAccent = isDark
                      ? previewTheme.accentHex
                      : previewTheme.lightAccentHex;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          update({ cardVisualTheme: opt.id });
                        }}
                        className={`rounded-xl border p-2 text-right flex flex-col gap-1.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'ring-2 bg-white dark:bg-[#151A26] text-slate-950 dark:text-white font-extrabold shadow-sm'
                            : 'border-slate-200 dark:border-white/10 bg-white/75 dark:bg-[#121620] hover:bg-white dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 font-semibold'
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: previewAccent,
                                boxShadow: `0 0 0 2px ${hexToRgba(previewAccent, 0.25)}`,
                              }
                            : undefined
                        }
                      >
                        <div
                          className="w-full h-9 rounded-lg relative overflow-hidden border"
                          style={{
                            background: isDark
                              ? previewTheme.darkCardBg
                              : previewTheme.lightCardBg,
                            borderColor: hexToRgba(previewAccent, 0.45),
                          }}
                        >
                          <div
                            className="absolute inset-0"
                            style={{
                              backgroundImage: getThemePatternBackground(previewTheme, isDark),
                              backgroundSize: getThemePatternSize(previewTheme.pattern),
                            }}
                          />
                          {isSelected && (
                            <span
                              className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full flex items-center justify-center text-slate-950 shadow"
                              style={{ backgroundColor: previewAccent }}
                            >
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            </span>
                          )}
                          {opt.id === 'auto' && (
                            <span className="absolute bottom-1 right-1.5 text-[0.5625rem] font-extrabold text-amber-700 dark:text-amber-300">
                              تصادفی
                            </span>
                          )}
                        </div>
                        <span className="text-[0.6875rem] leading-snug text-center w-full">
                          {opt.id === 'auto' ? 'خودکار' : opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Backdrop */}
            <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-white/8">
              <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#C4161C] dark:text-amber-400" />
                    <span>پس‌زمینه</span>
                  </h3>

                  <label className="min-h-[38px] px-3 rounded-xl bg-[#C4161C] hover:bg-[#AD1217] dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
                    <Upload className="w-3.5 h-3.5" />
                    <span>گالری</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const dataUrl = await compressImageFileToDataUrl(file);
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          update({
                            homeBackdropId: 'custom',
                            homeBackdropCustomDataUrl: dataUrl,
                          });
                          setAudioStatusMsg('تصویر پس‌زمینه ذخیره شد.');
                        } catch {
                          setAudioStatusMsg('خطا در پردازش تصویر.');
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {HOME_BACKDROP_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => {
                    const active = preferences.homeBackdropId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          update({ homeBackdropId: opt.id as HomeBackdropId });
                        }}
                        className={`rounded-2xl border overflow-hidden text-right cursor-pointer transition-all ${
                          active
                            ? 'border-[#C4161C] dark:border-amber-500 ring-2 ring-[#C4161C]/25 dark:ring-amber-500/25'
                            : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                        }`}
                      >
                        <div className="h-24 w-full bg-white dark:bg-[#121620] relative overflow-hidden">
                          <HomeBackdropArt
                            backdropId={opt.id}
                            isDark={preferences.themeMode !== 'light'}
                            compact
                          />
                          {active && (
                            <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-[#C4161C] dark:bg-amber-500 text-white dark:text-slate-950 flex items-center justify-center shadow">
                              <Check className="w-3.5 h-3.5" strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <div className="px-3 py-2 bg-white dark:bg-[#121620]">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug text-center">
                            {opt.label}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {preferences.homeBackdropCustomDataUrl && (
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        تصویر دلخواه ذخیره‌شده
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          update({ homeBackdropId: 'logo', homeBackdropCustomDataUrl: '' });
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="حذف تصویر دلخواه"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        update({ homeBackdropId: 'custom' });
                      }}
                      className={`w-full h-28 rounded-xl overflow-hidden border relative cursor-pointer block transition-all ${
                        preferences.homeBackdropId === 'custom'
                          ? 'border-[#C4161C] dark:border-amber-500 ring-2 ring-[#C4161C]/25 dark:ring-amber-500/25'
                          : 'border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <img
                        src={preferences.homeBackdropCustomDataUrl}
                        alt="تصویر پس‌زمینه دلخواه"
                        className="w-full h-full object-cover"
                      />
                      {preferences.homeBackdropId === 'custom' && (
                        <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-lg bg-[#C4161C] dark:bg-amber-500 text-white dark:text-slate-950 text-[0.625rem] font-extrabold shadow">
                          فعال
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Cafe Members Export & Import / Merge */}
            <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/8">
              <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>بانک اعضا</span>
                    </h3>
                    <span className="text-[0.6875rem] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      ({toPersianDigits(cafeMembers.length)})
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={cafeMembers.length === 0}
                    onClick={() => void handleCopyMembersBackup()}
                    className="min-h-[36px] px-2.5 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-45 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedMembersJson ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>کپی JSON</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cafeMembers.length === 0}
                    onClick={() => {
                      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                      downloadCafeMembersBackup(cafeMembers);
                      setAudioStatusMsg('فایل پشتیبان بانک اعضا با موفقیت دانلود شد.');
                    }}
                    className="min-h-11 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>اکسپورت اعضا</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                      setMembersImportError(null);
                      setShowMembersImportPanel((prev) => !prev);
                    }}
                    className={`min-h-11 px-3 rounded-xl border font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      showMembersImportPanel
                        ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                        : 'border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                    }`}
                  >
                    <FileUp className="w-4 h-4 shrink-0" />
                    <span>ایمپورت / مرج</span>
                  </button>
                </div>

                {showMembersImportPanel && (
                  <div className="rounded-xl border border-emerald-500/35 bg-white dark:bg-[#121620] p-3.5 space-y-3">
                    <input
                      ref={membersImportFileInputRef}
                      type="file"
                      accept=".json,application/json,text/plain"
                      onChange={handleSelectMembersImportFile}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => membersImportFileInputRef.current?.click()}
                      className="w-full min-h-10 rounded-xl border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>انتخاب فایل پشتیبان اعضا (.json)</span>
                    </button>

                    <textarea
                      rows={3}
                      dir="ltr"
                      value={membersImportText}
                      onChange={(e) => {
                        setMembersImportText(e.target.value);
                        if (membersImportError) setMembersImportError(null);
                      }}
                      placeholder="یا متن JSON فایل پشتیبان اعضا را اینجا Paste کنید..."
                      className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left focus:outline-none focus:border-amber-500 resize-y"
                    />

                    {parsedMembersImportPreview?.members && (
                      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 tabular-nums">
                        {toPersianDigits(parsedMembersImportPreview.members.length)} عضو آماده درون‌ریزی شناسایی شد.
                      </div>
                    )}

                    {(membersImportError ||
                      (membersImportText.trim() && parsedMembersImportPreview?.error)) && (
                      <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-200">
                        {membersImportError || parsedMembersImportPreview?.error}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10]">
                      <button
                        type="button"
                        onClick={() => setMembersImportMode('merge')}
                        className={`min-h-10 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          membersImportMode === 'merge'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                        }`}
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>مرج با لیست فعلی</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMembersImportMode('replace')}
                        className={`min-h-10 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          membersImportMode === 'replace'
                            ? 'bg-amber-500 text-slate-950 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>جایگزینی کامل</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowMembersImportPanel(false);
                          setMembersImportText('');
                          setMembersImportError(null);
                        }}
                        className="min-h-10 px-3.5 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        disabled={!parsedMembersImportPreview?.members}
                        onClick={handleApplyMembersImport}
                        className="flex-1 min-h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs cursor-pointer disabled:cursor-not-allowed"
                      >
                        {membersImportMode === 'merge' ? 'مرج اعضا' : 'جایگزینی اعضا'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Full Cafe Backup & Restore */}
            <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/8">
              <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>بکاپ کامل</span>
                    </h3>
                    <span className="text-[0.6875rem] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      ({toPersianDigits(scenarios.length)} سناریو · {toPersianDigits(cafeMembers.length)} عضو)
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyFullBackup()}
                    className="min-h-[36px] px-2.5 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/5 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedFullBackup ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>کپی JSON</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadFullBackup}
                    className="min-h-11 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>دانلود بکاپ</span>
                  </button>

                  <label className="min-h-11 px-3 rounded-xl border border-blue-500/40 bg-blue-500/12 hover:bg-blue-500/20 text-blue-800 dark:text-blue-200 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <FileUp className="w-4 h-4 shrink-0" />
                    <span>بازیابی فایل</span>
                    <input
                      type="file"
                      accept=".json,application/json,text/plain"
                      onChange={handleSelectBackupFile}
                      className="hidden"
                    />
                  </label>
                </div>

                {backupRestoreError && (
                  <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-200">
                    {backupRestoreError}
                  </div>
                )}

                {pendingBackupRestore && (
                  <div className="rounded-xl border border-amber-500/45 bg-amber-500/12 p-3 space-y-2.5">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-relaxed tabular-nums">
                      فایل بکاپ شناسایی شد ({toPersianDigits(pendingBackupRestore.data.scenarios.length)}{' '}
                      سناریو و {toPersianDigits(pendingBackupRestore.data.cafeMembers.length)} عضو).
                      تمام اطلاعات فعلی با این بکاپ جایگزین شود؟
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingBackupRestore(null)}
                        className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmRestoreFullBackup}
                        className="min-h-[36px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        تایید و بازیابی کامل
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#0E121B] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              nightAmbient.stop();
              setPreviewingNight(false);
              onUpdatePreferences(DEFAULT_APP_PREFERENCES);
              onUpdateOrderColumns(DEFAULT_CAFE_ORDER_COLUMNS);
              setAudioStatusMsg('تمام تنظیمات به حالت استاندارد کارخانه بازگشت.');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازگشت به پیش‌فرض</span>
          </button>

          <button
            type="button"
            onClick={() => {
              nightAmbient.stop();
              onClose();
            }}
            className="min-h-[46px] px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            تایید و بستن
          </button>
        </div>
      </div>
    </div>
  );
};
