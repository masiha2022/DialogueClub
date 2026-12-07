import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  Copy,
  Download,
  FileUp,
  GitMerge,
  Link2,
  Maximize2,
  MessageCircle,
  MessageCircleMore,
  MessageSquare,
  Minus,
  Moon,
  Music,
  Palette,
  Pause,
  Pencil,
  Phone,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Upload,
  Users,
  UtensilsCrossed,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import { CAFE_MENU_CATEGORIES, DEFAULT_CAFE_MENU } from '../../data/defaultCafeMenu';
import { DEFAULT_LAST_MOVE_CARDS } from '../../data/lastMoveCards';
import {
  AppPreferences,
  BaristaMessageMethod,
  CafeMember,
  CafeMenuCategory,
  CafeMenuItem,
  CafeOrderColumn,
  CustomNightTrack,
  HomeLobbyPlayer,
  LastMoveCard,
  MemberContactMethod,
  NightTrackId,
  RoleBankItem,
  Scenario,
} from '../../types/game';
import { deleteCustomAudioFile, saveCustomAudioFile } from '../../utils/audioStorage';
import {
  downloadCafeMembersBackup,
  parseCafeMembersImport,
  serializeCafeMembersBackup,
  serializeCafeMembersCsv,
} from '../../utils/cafeMembersBackup';
import {
  downloadCafeMenuCsv,
  parseCafeMenuImport,
} from '../../utils/cafeMenuBackup';
import {
  downloadFullCafeBackup,
  FullCafeBackupData,
  FullCafeBackupPayload,
  parseFullCafeBackup,
  serializeFullCafeBackup,
} from '../../utils/fullCafeBackup';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout as googleLogout,
} from '../../utils/googleAuth';
import {
  executeGoogleSheetSyncPlan,
  GoogleSheetsAuthExpiredError,
  GoogleSheetSyncPlan,
  isGoogleSheetsUrl,
  prepareGoogleSheetSyncPlan,
} from '../../utils/googleSheetsSync';
import { triggerHaptic } from '../../utils/haptics';
import { copyTextToClipboard } from '../../utils/mobileClipboard';
import { readTextFileFromInput } from '../../utils/mobileFiles';
import {
  getAllMobilePermissionItems,
  getBackendApiBaseUrl,
  MOBILE_PERMISSIONS_EVENT,
  MobilePermissionItem,
  MobilePermissionKey,
  requestEssentialMobilePermissions,
  resolveBackendApiUrl,
} from '../../utils/mobilePermissions';
import { NativeServices } from '../../services/nativeServices';
import {
  formatTomanPrice,
  generateLocalId,
  hexToRgba,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/persian';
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

type SettingsTab = 'general' | 'cafe' | 'game' | 'data';

interface CustomizationModalProps {
  preferences: AppPreferences;
  orderColumns: CafeOrderColumn[];
  cafeMenu: CafeMenuItem[];
  lastMoveCards: LastMoveCard[];
  scenarios: Scenario[];
  customBankRoles: RoleBankItem[];
  cafeMembers: CafeMember[];
  homeLobbyPlayers: HomeLobbyPlayer[];
  savedRostersCount?: number;
  onUpdatePreferences: (next: AppPreferences) => void;
  onUpdateOrderColumns: (next: CafeOrderColumn[]) => void;
  onUpdateCafeMenu: (next: CafeMenuItem[]) => void;
  onUpdateLastMoveCards: (next: LastMoveCard[]) => void;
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
  cafeMenu,
  lastMoveCards,
  scenarios,
  customBankRoles,
  cafeMembers,
  homeLobbyPlayers,
  savedRostersCount = 0,
  onUpdatePreferences,
  onUpdateOrderColumns,
  onUpdateCafeMenu,
  onUpdateLastMoveCards,
  onImportCafeMembers,
  onRestoreFullBackup,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [previewingNight, setPreviewingNight] = useState(false);
  const [newPresetSec, setNewPresetSec] = useState('120');
  const [audioStatusMsg, setAudioStatusMsg] = useState<string | null>(null);
  const [editingIconColIndex, setEditingIconColIndex] = useState<number | null>(null);
  const [showCafeMenuEditor, setShowCafeMenuEditor] = useState(false);
  const [menuEditorCategory, setMenuEditorCategory] = useState<'all' | CafeMenuCategory>('all');
  const [newMenuItemName, setNewMenuItemName] = useState('');
  const [newMenuItemCategory, setNewMenuItemCategory] = useState<CafeMenuCategory>('hot');
  const [newMenuItemPrice, setNewMenuItemPrice] = useState('');
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);
  const [editMenuName, setEditMenuName] = useState('');
  const [editMenuCategory, setEditMenuCategory] = useState<CafeMenuCategory>('hot');
  const [editMenuPrice, setEditMenuPrice] = useState('');
  const [menuImportError, setMenuImportError] = useState<string | null>(null);
  const menuImportFileInputRef = useRef<HTMLInputElement | null>(null);
  const [showLastMoveEditor, setShowLastMoveEditor] = useState(false);
  const [newLastMoveTitle, setNewLastMoveTitle] = useState('');
  const [newLastMoveDesc, setNewLastMoveDesc] = useState('');
  const [editingLastMoveId, setEditingLastMoveId] = useState<string | null>(null);
  const [editLastMoveTitle, setEditLastMoveTitle] = useState('');
  const [editLastMoveDesc, setEditLastMoveDesc] = useState('');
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

  // URL sync & export-to-link state
  const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? '');
  const [isEditingSyncUrl, setIsEditingSyncUrl] = useState(
    !(preferences.membersSyncUrl ?? '').trim()
  );
  const [isSyncingUrl, setIsSyncingUrl] = useState(false);
  const [urlSyncError, setUrlSyncError] = useState<string | null>(null);
  const [pendingUrlMembers, setPendingUrlMembers] = useState<CafeMember[] | null>(null);
  const [pendingPushConfirm, setPendingPushConfirm] = useState(false);
  const [isPushingUrl, setIsPushingUrl] = useState(false);

  // Google Sheets OAuth & two-way sync state
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isLoggingInGoogle, setIsLoggingInGoogle] = useState(false);
  const [pendingGoogleSheetPlan, setPendingGoogleSheetPlan] =
    useState<GoogleSheetSyncPlan | null>(null);
  const [isApplyingGoogleSheetSync, setIsApplyingGoogleSheetSync] = useState(false);

  // Persistent & editable shareable export link state
  const savedExportSlug = preferences.membersExportSlug ?? '';
  const exportLinkFormat = preferences.membersExportFormat ?? 'csv';
  const [isCreatingExportLink, setIsCreatingExportLink] = useState(false);
  const [isEditingExportSlug, setIsEditingExportSlug] = useState(false);
  const [exportSlugDraft, setExportSlugDraft] = useState(savedExportSlug);
  const [copiedExportLink, setCopiedExportLink] = useState(false);

  // Mobile permissions state
  const [mobilePermissions, setMobilePermissions] = useState<MobilePermissionItem[]>([]);
  const [isRequestingPermissions, setIsRequestingPermissions] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPermissions = () => {
      void getAllMobilePermissionItems().then((items) => {
        if (active) setMobilePermissions(items);
      });
    };
    loadPermissions();
    window.addEventListener(MOBILE_PERMISSIONS_EVENT, loadPermissions);
    return () => {
      active = false;
      window.removeEventListener(MOBILE_PERMISSIONS_EVENT, loadPermissions);
    };
  }, []);

  const handleRequestAllMobilePermissions = async () => {
    if (isRequestingPermissions) return;
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setIsRequestingPermissions(true);
    try {
      const res = await requestEssentialMobilePermissions();
      setMobilePermissions(res.items);
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      if (res.deniedCount > 0) {
        setAudioStatusMsg(
          `بررسی مجوزها: ${toPersianDigits(res.grantedCount)} مورد تایید، ${toPersianDigits(res.deniedCount)} مورد رد شده.`
        );
      } else if (res.grantedCount > 0) {
        setAudioStatusMsg(
          `وضعیت مجوزهای موبایل بررسی شد (${toPersianDigits(res.grantedCount)} مورد تایید شده).`
        );
      } else {
        setAudioStatusMsg(
          'در این مرورگر برخی مجوزها تنها هنگام اجرا در اپ اندروید (Capacitor) یا هنگام استفاده مستقیم فعال می‌شوند.'
        );
      }
    } finally {
      setIsRequestingPermissions(false);
    }
  };

  // این بخش برای Capacitor آماده شده: درخواست مجوز همراه با توضیح و بررسی وضعیت مسدودی
  const handleRequestSinglePermission = async (key: MobilePermissionKey) => {
    if (isRequestingPermissions) return;
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setIsRequestingPermissions(true);
    try {
      const res = await NativeServices.permissions.requestWithExplanation(key);
      const updated = await getAllMobilePermissionItems();
      setMobilePermissions(updated);
      triggerHaptic(res.granted ? 'confirm' : 'tap', preferences.hapticFeedbackEnabled);
      if (res.message) {
        setAudioStatusMsg(
          res.shouldOpenSettings ? `${res.message} (${res.settingsHint})` : res.message
        );
      }
    } finally {
      setIsRequestingPermissions(false);
    }
  };

  // این بخش برای Capacitor آماده شده: هدایت کاربر به تنظیمات گوشی در صورت مسدود شدن مجوز
  const handleOpenDeviceSettings = async () => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    const res = await NativeServices.permissions.openAppSettings();
    if (res.message) {
      setAudioStatusMsg(res.message);
    }
  };

  useEffect(() => {
    const saved = preferences.membersSyncUrl ?? '';
    setSyncUrlInput(saved);
    if (!saved.trim()) {
      setIsEditingSyncUrl(true);
    }
  }, [preferences.membersSyncUrl]);

  useEffect(() => {
    setExportSlugDraft(savedExportSlug);
  }, [savedExportSlug]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser) => {
        setGoogleUser(signedInUser);
        setNeedsGoogleAuth(false);
      },
      () => {
        setGoogleUser(null);
        setNeedsGoogleAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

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

  const handleCloseModal = () => {
    nightAmbient.stop();
    const trimmed = syncUrlInput.trim();
    if (
      trimmed !== (preferences.membersSyncUrl ?? '') &&
      (!trimmed || /^https?:\/\//i.test(trimmed))
    ) {
      update({ membersSyncUrl: trimmed });
    }
    onClose();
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

  const handleDownloadFullBackup = async () => {
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    const res = await downloadFullCafeBackup({
      scenarios,
      customBankRoles,
      cafeMembers,
      cafeOrderColumns: orderColumns,
      cafeMenu,
      homeLobbyPlayers,
      preferences,
    });
    if (res.ok) {
      setAudioStatusMsg('فایل بکاپ کامل کافه با موفقیت ذخیره شد.');
    } else if (res.errorMessage) {
      setAudioStatusMsg(res.errorMessage);
    }
  };

  const handleCopyFullBackup = async () => {
    const json = serializeFullCafeBackup({
      scenarios,
      customBankRoles,
      cafeMembers,
      cafeOrderColumns: orderColumns,
      cafeMenu,
      homeLobbyPlayers,
      preferences,
    });
    const res = await copyTextToClipboard(json);
    if (!res.ok) {
      setAudioStatusMsg(res.errorMessage || 'امکان کپی در کلیپ‌بورد وجود ندارد.');
      return;
    }
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setCopiedFullBackup(true);
    window.setTimeout(() => setCopiedFullBackup(false), 2000);
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const readRes = await readTextFileFromInput(file);
    if (!readRes.ok) {
      setPendingBackupRestore(null);
      setBackupRestoreError(readRes.errorMessage || 'خطا در خواندن فایل بکاپ.');
      return;
    }
    try {
      const parsed = parseFullCafeBackup(readRes.content);
      setPendingBackupRestore(parsed);
      setBackupRestoreError(null);
    } catch (err) {
      setPendingBackupRestore(null);
      setBackupRestoreError(
        err instanceof Error ? err.message : 'خطا در خواندن فایل بکاپ.'
      );
    }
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
    const res = await copyTextToClipboard(json);
    if (!res.ok) {
      setAudioStatusMsg(res.errorMessage || 'امکان کپی در کلیپ‌بورد وجود ندارد.');
      return;
    }
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setCopiedMembersJson(true);
    window.setTimeout(() => setCopiedMembersJson(false), 2000);
  };

  const handleSelectMembersImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const readRes = await readTextFileFromInput(file);
    if (!readRes.ok) {
      setMembersImportError(readRes.errorMessage || 'خطا در خواندن فایل انتخاب‌شده.');
      return;
    }
    setMembersImportText(readRes.content);
    setMembersImportError(null);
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

  const runGoogleSheetSyncPlan = async (targetUrl: string, tokenOverride?: string) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setUrlSyncError('در حالت آفلاین امکان اتصال به گوگل‌شیت وجود ندارد.');
      return;
    }
    const token = tokenOverride ?? (await getAccessToken());
    if (!token) {
      setNeedsGoogleAuth(true);
      setUrlSyncError('ابتدا با حساب گوگل وارد شوید.');
      return;
    }

    setIsSyncingUrl(true);
    setUrlSyncError(null);
    setPendingGoogleSheetPlan(null);
    setPendingUrlMembers(null);
    setPendingPushConfirm(false);

    try {
      const plan = await prepareGoogleSheetSyncPlan({
        spreadsheetUrl: targetUrl,
        localMembers: cafeMembers,
        accessToken: token,
      });

      const hasSheetWrites =
        plan.isEmptySheet ||
        plan.rowsToUpdate.length > 0 ||
        plan.rowsToAppend.length > 0;
      const hasLocalChanges =
        plan.addedToLocalCount > 0 || plan.updatedInLocalCount > 0;

      if (!hasSheetWrites && !hasLocalChanges) {
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg(
          `لیست اعضا و شیت «${plan.spreadsheetTitle}» کاملاً همگام هستند.`
        );
        return;
      }

      setPendingGoogleSheetPlan(plan);
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    } catch (err) {
      if (err instanceof GoogleSheetsAuthExpiredError) {
        clearAccessToken();
        setNeedsGoogleAuth(true);
      }
      setUrlSyncError(
        err instanceof Error ? err.message : 'خطا در بررسی فایل گوگل‌شیت.'
      );
    } finally {
      setIsSyncingUrl(false);
    }
  };

  const handleGoogleLogin = async () => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setIsLoggingInGoogle(true);
    setUrlSyncError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setNeedsGoogleAuth(false);
        const trimmedUrl = syncUrlInput.trim();
        if (isGoogleSheetsUrl(trimmedUrl)) {
          update({ membersSyncUrl: trimmedUrl });
          await runGoogleSheetSyncPlan(trimmedUrl, res.accessToken);
        }
      }
    } catch (err) {
      setUrlSyncError(
        err instanceof Error ? err.message : 'ورود با حساب گوگل ناموفق بود.'
      );
    } finally {
      setIsLoggingInGoogle(false);
    }
  };

  const handleGoogleLogout = async () => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    await googleLogout();
    setGoogleUser(null);
    setNeedsGoogleAuth(true);
    setPendingGoogleSheetPlan(null);
  };

  const handleConfirmGoogleSheetSync = async () => {
    if (!pendingGoogleSheetPlan) return;
    const token = await getAccessToken();
    if (!token) {
      setNeedsGoogleAuth(true);
      setUrlSyncError('نشست گوگل منقضی شده است؛ دوباره وارد شوید.');
      return;
    }

    setIsApplyingGoogleSheetSync(true);
    setUrlSyncError(null);
    try {
      await executeGoogleSheetSyncPlan(pendingGoogleSheetPlan, token);
      onImportCafeMembers(pendingGoogleSheetPlan.mergedMembers, 'replace');
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);

      const sheetWrites =
        pendingGoogleSheetPlan.rowsToAppend.length +
        pendingGoogleSheetPlan.rowsToUpdate.length;
      const localUpdates =
        pendingGoogleSheetPlan.addedToLocalCount +
        pendingGoogleSheetPlan.updatedInLocalCount;

      setAudioStatusMsg(
        `سینک گوگل‌شیت انجام شد: ${toPersianDigits(localUpdates)} مورد در برنامه و ${toPersianDigits(sheetWrites)} ردیف در شیت به‌روزرسانی شد.`
      );
      setPendingGoogleSheetPlan(null);
    } catch (err) {
      if (err instanceof GoogleSheetsAuthExpiredError) {
        clearAccessToken();
        setNeedsGoogleAuth(true);
      }
      setUrlSyncError(
        err instanceof Error ? err.message : 'خطا در همگام‌سازی با گوگل‌شیت.'
      );
    } finally {
      setIsApplyingGoogleSheetSync(false);
    }
  };

  const handleFetchMembersFromUrl = async () => {
    const trimmed = syncUrlInput.trim();
    if (!trimmed) {
      setUrlSyncError('لینک را وارد کنید.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      setUrlSyncError('لینک باید با http:// یا https:// شروع شود.');
      return;
    }

    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    update({ membersSyncUrl: trimmed });
    setIsEditingSyncUrl(false);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setUrlSyncError('در حالت آفلاین امکان دریافت اطلاعات از لینک اینترنتی وجود ندارد.');
      return;
    }

    if (isGoogleSheetsUrl(trimmed)) {
      await runGoogleSheetSyncPlan(trimmed);
      return;
    }

    setIsSyncingUrl(true);
    setUrlSyncError(null);
    setPendingUrlMembers(null);
    setPendingGoogleSheetPlan(null);

    try {
      const endpoint = resolveBackendApiUrl('/api/members/fetch-url');
      let rawText = '';

      if (!endpoint) {
        // Direct fetch fallback inside Capacitor native when no backend server URL is configured
        const directRes = await fetch(trimmed);
        if (!directRes.ok) {
          throw new Error(
            'دریافت مستقیم از این لینک در نسخه موبایل امکان‌پذیر نیست یا با خطا مواجه شد.'
          );
        }
        rawText = await directRes.text();
      } else {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: trimmed }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          text?: string;
          error?: string;
        };
        if (!response.ok || typeof payload.text !== 'string') {
          throw new Error(payload.error || 'خطا در دریافت اطلاعات از لینک.');
        }
        rawText = payload.text;
      }

      const parsed = parseCafeMembersImport(rawText);
      setPendingUrlMembers(parsed);
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    } catch (err) {
      setUrlSyncError(
        err instanceof Error ? err.message : 'خطا در دریافت اطلاعات از لینک.'
      );
    } finally {
      setIsSyncingUrl(false);
    }
  };

  const handleSaveSyncUrl = () => {
    const trimmed = syncUrlInput.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      setUrlSyncError('لینک باید با http:// یا https:// شروع شود.');
      return;
    }
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setUrlSyncError(null);
    update({ membersSyncUrl: trimmed });
    setSyncUrlInput(trimmed);
    setIsEditingSyncUrl(!trimmed);
    if (trimmed) {
      setAudioStatusMsg('لینک همگام‌سازی ذخیره شد.');
    }
  };

  const handleConfirmUrlSync = (mode: 'merge' | 'replace') => {
    if (!pendingUrlMembers) return;
    const summary = onImportCafeMembers(pendingUrlMembers, mode);
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setPendingUrlMembers(null);
    setUrlSyncError(null);
    if (mode === 'merge') {
      setAudioStatusMsg(
        `سینک انجام شد: ${toPersianDigits(summary.addedCount)} عضو جدید و ${toPersianDigits(summary.updatedCount)} به‌روزرسانی.`
      );
    } else {
      setAudioStatusMsg(
        `لیست اعضا با ${toPersianDigits(summary.totalCount)} عضو جایگزین شد.`
      );
    }
  };

  const savedExportUrl = useMemo(() => {
    if (!savedExportSlug) return '';
    const origin = getBackendApiBaseUrl();
    if (!origin) return '';
    const ext = exportLinkFormat === 'json' ? 'json' : 'csv';
    return `${origin}/api/members/share/${savedExportSlug}.${ext}`;
  }, [savedExportSlug, exportLinkFormat]);

  const handleCreateOrUpdateExportLink = async (customSlug?: string) => {
    if (cafeMembers.length === 0) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setUrlSyncError('در حالت آفلاین امکان ساخت یا به‌روزرسانی لینک اکسپورت وجود ندارد.');
      return;
    }
    const nextSlug = customSlug !== undefined ? customSlug.trim() : savedExportSlug;
    if (customSlug !== undefined && !/^[A-Za-z0-9_-]{3,64}$/.test(nextSlug)) {
      setUrlSyncError(
        'نام لینک فقط می‌تواند شامل حروف انگلیسی، عدد، - و _ (حداقل ۳ کاراکتر) باشد.'
      );
      return;
    }

    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setIsCreatingExportLink(true);
    setUrlSyncError(null);
    try {
      const endpoint = resolveBackendApiUrl('/api/members/export-link');
      if (!endpoint) {
        throw new Error(
          'ساخت لینک اشتراک آنلاین فقط در نسخه تحت وب فعال است؛ در اپلیکیشن موبایل از خروجی فایل JSON یا CSV استفاده کنید.'
        );
      }
      const jsonText = serializeCafeMembersBackup(cafeMembers);
      const csvText = serializeCafeMembersCsv(cafeMembers);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonText,
          csvText,
          ...(nextSlug ? { slug: nextSlug } : {}),
          ...(savedExportSlug ? { previousToken: savedExportSlug } : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        token?: string;
        jsonPath?: string;
        csvPath?: string;
        error?: string;
      };
      if (
        !response.ok ||
        !payload.token ||
        !payload.jsonPath ||
        !payload.csvPath
      ) {
        throw new Error(payload.error || 'خطا در ساخت لینک اکسپورت.');
      }

      update({
        membersExportSlug: payload.token,
        membersExportFormat: exportLinkFormat,
      });
      setExportSlugDraft(payload.token);
      setIsEditingExportSlug(false);
      setCopiedExportLink(false);
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      if (customSlug !== undefined || savedExportSlug) {
        setAudioStatusMsg('لینک اکسپورت ذخیره و به‌روزرسانی شد.');
      }
    } catch (err) {
      setUrlSyncError(
        err instanceof Error ? err.message : 'خطا در ساخت لینک اکسپورت.'
      );
    } finally {
      setIsCreatingExportLink(false);
    }
  };

  const handleRevokeExportLink = async () => {
    if (!savedExportSlug) return;
    const token = savedExportSlug;
    update({ membersExportSlug: '' });
    setExportSlugDraft('');
    setIsEditingExportSlug(false);
    try {
      const endpoint = resolveBackendApiUrl(
        `/api/members/export-link/${encodeURIComponent(token)}`
      );
      if (endpoint) {
        await fetch(endpoint, {
          method: 'DELETE',
        });
      }
    } catch {
      // ignore network error on cleanup
    }
  };

  const handleCopyGeneratedExportLink = async () => {
    if (!savedExportUrl) return;
    const res = await copyTextToClipboard(savedExportUrl);
    if (!res.ok) {
      setUrlSyncError(res.errorMessage || 'امکان کپی لینک در کلیپ‌بورد وجود ندارد.');
      return;
    }
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setCopiedExportLink(true);
    window.setTimeout(() => setCopiedExportLink(false), 2000);
  };

  const handlePushMembersToUrl = async (format: 'csv' | 'json') => {
    const trimmed = syncUrlInput.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
      setUrlSyncError('لینک مقصد معتبر نیست.');
      setPendingPushConfirm(false);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setUrlSyncError('در حالت آفلاین امکان ارسال به لینک اینترنتی وجود ندارد.');
      setPendingPushConfirm(false);
      return;
    }

    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setIsPushingUrl(true);
    setUrlSyncError(null);
    update({ membersSyncUrl: trimmed });

    try {
      const endpoint = resolveBackendApiUrl('/api/members/push-url');
      if (!endpoint) {
        throw new Error(
          'ارسال مستقیم به لینک از طریق سرور فقط در نسخه تحت وب فعال است؛ از فایل خروجی یا Google Sheets استفاده کنید.'
        );
      }
      const payloadText =
        format === 'csv'
          ? serializeCafeMembersCsv(cafeMembers)
          : serializeCafeMembersBackup(cafeMembers);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed, format, payloadText }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'ارسال به لینک انجام نشد.');
      }
      setPendingPushConfirm(false);
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      setAudioStatusMsg(
        `${toPersianDigits(cafeMembers.length)} عضو به لینک ارسال شد.`
      );
    } catch (err) {
      setUrlSyncError(
        err instanceof Error ? err.message : 'ارسال به لینک انجام نشد.'
      );
    } finally {
      setIsPushingUrl(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/8 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
              تنظیمات
            </h2>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            className="min-h-9 min-w-9 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-center cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Compact Category Tabs */}
        <div className="px-3.5 py-2 border-b border-slate-200 dark:border-white/8 bg-slate-50/90 dark:bg-[#0D1119] shrink-0">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-[#151A26]">
            {(
              [
                { id: 'general' as SettingsTab, label: 'عمومی' },
                { id: 'cafe' as SettingsTab, label: 'کافه و منو' },
                { id: 'game' as SettingsTab, label: 'بازی و صدا' },
                { id: 'data' as SettingsTab, label: 'اعضا و بکاپ' },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-8 px-1.5 rounded-lg text-[0.6875rem] sm:text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                    selected
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
          {audioStatusMsg && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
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

          {activeTab === 'general' && (
            <>
              {/* Theme Mode & UI Scale (2-col on sm+) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200 dark:border-white/8">
                {/* Theme Mode */}
                <section className="space-y-1.5">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    {preferences.themeMode === 'light' ? (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>تم نمایش</span>
                  </h3>

                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10]">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        update({ themeMode: 'light' });
                      }}
                      className={`min-h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        preferences.themeMode === 'light'
                          ? 'bg-amber-500 text-slate-950 shadow-xs font-extrabold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>روز</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        update({ themeMode: 'dark' });
                      }}
                      className={`min-h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        preferences.themeMode !== 'light'
                          ? 'bg-amber-500 text-slate-950 shadow-xs font-extrabold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>شب</span>
                    </button>
                  </div>
                </section>

                {/* Global UI Scale */}
                <section className="space-y-1.5">
                  {(() => {
                    const uiScale = clampUiScale(preferences.uiScale);
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <Maximize2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>مقیاس نمایش</span>
                          </h3>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[0.6875rem] font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                              {toPersianDigits(uiScale)}٪
                            </span>
                            {uiScale !== 100 && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                  update({ uiScale: 100 });
                                }}
                                className="min-h-6 px-1.5 rounded-md border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] text-[0.625rem] font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                              >
                                ۱۰۰٪
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10]">
                          <button
                            type="button"
                            disabled={uiScale <= MIN_UI_SCALE}
                            onClick={() => {
                              triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                              update({
                                uiScale: Math.max(MIN_UI_SCALE, uiScale - UI_SCALE_STEP),
                              });
                            }}
                            className="w-9 h-9 rounded-lg bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/10 hover:border-amber-500/60 disabled:opacity-35 text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
                            aria-label="کوچک‌نمایی"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <div className="flex-1 grid grid-cols-3 gap-1">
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
                                  className={`min-h-9 rounded-lg text-[0.6875rem] font-extrabold tabular-nums transition-colors cursor-pointer ${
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
                            className="w-9 h-9 rounded-lg bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/10 hover:border-amber-500/60 disabled:opacity-35 text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
                            aria-label="بزرگنمایی"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </section>
              </div>

              {/* Member List Contact Method */}
              <section className="space-y-1.5 pb-3 border-b border-slate-200 dark:border-white/8">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>نحوه تماس اعضا</span>
                </h3>

                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10]">
                  {(
                    [
                      {
                        id: 'phone' as MemberContactMethod,
                        label: 'تلفن',
                        icon: <Phone className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'bale' as MemberContactMethod,
                        label: 'بله',
                        icon: <MessageCircleMore className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'telegram' as MemberContactMethod,
                        label: 'تلگرام',
                        icon: <Send className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'whatsapp' as MemberContactMethod,
                        label: 'واتساپ',
                        icon: <MessageCircle className="w-3.5 h-3.5" />,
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
                        className={`min-h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          selected
                            ? 'bg-amber-500 text-slate-950 shadow-xs font-extrabold'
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

              {/* Card Visual Theme */}
              <section className="space-y-2 pb-3 border-b border-slate-200 dark:border-white/8">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>تم کارت‌های نقش</span>
                </h3>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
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
                        className={`rounded-xl border p-1.5 flex flex-col gap-1 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-white dark:bg-[#151A26] text-slate-950 dark:text-white font-extrabold shadow-xs'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#090B10] hover:bg-white dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 font-semibold'
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: previewAccent,
                                boxShadow: `0 0 0 1px ${hexToRgba(previewAccent, 0.35)}`,
                              }
                            : undefined
                        }
                      >
                        <div
                          className="w-full h-6 rounded-md relative overflow-hidden border"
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
                              className="absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center text-slate-950 shadow"
                              style={{ backgroundColor: previewAccent }}
                            >
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <span className="text-[0.625rem] leading-tight text-center truncate w-full">
                          {opt.id === 'auto' ? 'خودکار' : opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Cashier, Entry Fee & Cafe Bank Settings */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>تنظیمات صندوق</span>
                </h3>

                <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="block text-[0.6875rem] font-bold text-slate-700 dark:text-slate-300">
                        ورودی هر بازیکن (تومان)
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={String(preferences.gameEntryUnitFee ?? 5000)}
                        onChange={(e) => {
                          const digits = toEnglishDigits(e.target.value).replace(/\D/g, '');
                          const val = digits ? Number.parseInt(digits, 10) : 0;
                          update({ gameEntryUnitFee: Math.max(0, Math.min(5_000_000, val)) });
                        }}
                        className="w-full min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-2.5 text-xs font-extrabold text-left tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-[0.6875rem] font-bold text-slate-700 dark:text-slate-300">
                        حداقل بانک کافه (تومان)
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={String(preferences.cafeBankAmount ?? 50000)}
                        onChange={(e) => {
                          const digits = toEnglishDigits(e.target.value).replace(/\D/g, '');
                          const val = digits ? Number.parseInt(digits, 10) : 0;
                          update({ cafeBankAmount: Math.max(0, Math.min(10_000_000, val)) });
                        }}
                        className="w-full min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-2.5 text-xs font-extrabold text-left tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        update({ cafeBankEnabled: !(preferences.cafeBankEnabled ?? true) });
                      }}
                      className={`min-h-9 px-2.5 rounded-lg border text-[0.6875rem] font-extrabold flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                        preferences.cafeBankEnabled !== false
                          ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                          : 'border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span>بانک کافه</span>
                      <span>{preferences.cafeBankEnabled !== false ? 'فعال' : 'غیرفعال'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        update({
                          cafeBankDisabledForWomen: !(preferences.cafeBankDisabledForWomen ?? false),
                        });
                      }}
                      className={`min-h-9 px-2.5 rounded-lg border text-[0.6875rem] font-extrabold flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                        preferences.cafeBankDisabledForWomen
                          ? 'border-rose-500/45 bg-rose-500/12 text-rose-700 dark:text-rose-200'
                          : 'border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span>بانوان</span>
                      <span>{preferences.cafeBankDisabledForWomen ? 'معاف' : 'مشمول'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620]">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        update({ cashierSettleImmediately: false });
                      }}
                      className={`min-h-8 px-2 rounded-lg text-[0.6875rem] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                        !preferences.cashierSettleImmediately
                          ? 'bg-amber-500 text-slate-950 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      ثبت در حساب بازیکن
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        update({ cashierSettleImmediately: true });
                      }}
                      className={`min-h-8 px-2 rounded-lg text-[0.6875rem] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                        preferences.cashierSettleImmediately
                          ? 'bg-emerald-500 text-slate-950 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      تسویه فوری در صندوق
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}

          {activeTab === 'cafe' && (
            <>

              {/* Cafe Menu Quick Columns & Full Cafe Menu */}
              <section className="space-y-2 pb-3 border-b border-slate-200 dark:border-white/8">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>ستون‌های منوی کافه</span>
                </h3>

                <div className="grid grid-cols-2 gap-2">
                  {orderColumns.slice(0, 2).map((col, idx) => {
                    const isPickingIcon = editingIconColIndex === idx;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          setEditingIconColIndex(isPickingIcon ? null : idx);
                        }}
                        className={`min-h-10 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          isPickingIcon
                            ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-xs'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] text-amber-600 dark:text-amber-400 hover:border-amber-500/50'
                        }`}
                        aria-label={`ستون ${toPersianDigits(idx + 1)}: تغییر آیکون`}
                        title={`تغییر آیکون ستون ${toPersianDigits(idx + 1)}`}
                      >
                        <CafeColumnIcon icon={col.icon} className="w-3.5 h-3.5 shrink-0" />
                        <span>{col.label}</span>
                      </button>
                    );
                  })}
                </div>

                {editingIconColIndex !== null && orderColumns[editingIconColIndex] && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-2.5 space-y-2">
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
                    <div className="grid grid-cols-8 gap-1">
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
                            className={`min-h-8.5 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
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

              {/* Full Cafe Menu CRUD */}
              <section className="space-y-2 pb-3 border-b border-slate-200 dark:border-white/8">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>منوی کامل کافه</span>
                    <span className="text-[0.6875rem] font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                      ({toPersianDigits(cafeMenu.length)})
                    </span>
                  </h3>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                        setMenuImportError(null);
                        void downloadCafeMenuCsv(cafeMenu).then((res) => {
                          if (res.ok) {
                            setAudioStatusMsg('فایل منوی کافه ذخیره شد.');
                          } else if (res.errorMessage) {
                            setMenuImportError(res.errorMessage);
                          }
                        });
                      }}
                      title="خروجی فایل منو"
                      aria-label="خروجی منو"
                      className="min-h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>خروجی</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        setMenuImportError(null);
                        menuImportFileInputRef.current?.click();
                      }}
                      title="ایمپورت فایل منو"
                      aria-label="ورودی منو"
                      className="min-h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileUp className="w-3 h-3" />
                      <span>ورودی</span>
                    </button>

                    <input
                      ref={menuImportFileInputRef}
                      type="file"
                      accept=".csv,.json,.txt,text/csv,application/json,text/plain"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        const readRes = await readTextFileFromInput(file);
                        if (!readRes.ok) {
                          setMenuImportError(readRes.errorMessage || 'خطا در خواندن فایل منو.');
                          return;
                        }
                        try {
                          const imported = parseCafeMenuImport(readRes.content);
                          onUpdateCafeMenu(imported);
                          setMenuImportError(null);
                          setEditingMenuItemId(null);
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          setAudioStatusMsg(
                            `منوی کافه با ${toPersianDigits(imported.length)} آیتم به‌روزرسانی شد.`
                          );
                        } catch (err) {
                          setMenuImportError(
                            err instanceof Error ? err.message : 'فایل منو معتبر نیست.'
                          );
                        }
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                        setShowCafeMenuEditor((prev) => !prev);
                      }}
                      className="min-h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{showCafeMenuEditor ? 'بستن' : 'ویرایش'}</span>
                      {showCafeMenuEditor ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {menuImportError && (
                  <p className="text-xs font-bold text-red-600 dark:text-red-400">
                    {menuImportError}
                  </p>
                )}

                {showCafeMenuEditor && (
                  <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] p-2.5 space-y-2.5">
                    {/* Add new item */}
                    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] p-2.5 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_8rem_7rem] gap-1.5">
                        <input
                          type="text"
                          value={newMenuItemName}
                          onChange={(e) => setNewMenuItemName(e.target.value)}
                          placeholder="نام آیتم جدید..."
                          className="min-h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] px-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                        />
                        <select
                          value={newMenuItemCategory}
                          onChange={(e) =>
                            setNewMenuItemCategory(e.target.value as CafeMenuCategory)
                          }
                          aria-label="دسته‌بندی آیتم جدید"
                          className="min-h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] px-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          {CAFE_MENU_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          value={newMenuItemPrice}
                          onChange={(e) => setNewMenuItemPrice(e.target.value)}
                          placeholder="قیمت (تومان)"
                          className="min-h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] px-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                            onUpdateCafeMenu(DEFAULT_CAFE_MENU);
                            setEditingMenuItemId(null);
                          }}
                          className="min-h-8 px-2 rounded-lg text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>پیش‌فرض</span>
                        </button>

                        <button
                          type="button"
                          disabled={!newMenuItemName.trim()}
                          onClick={() => {
                            const cleanName = newMenuItemName.trim();
                            if (!cleanName) return;
                            const numericDigits = toEnglishDigits(newMenuItemPrice).replace(/\D/g, '');
                            const parsedPrice = numericDigits ? Number.parseInt(numericDigits, 10) : 0;
                            const safePrice = Number.isFinite(parsedPrice) ? Math.max(0, parsedPrice) : 0;
                            triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                            onUpdateCafeMenu([
                              ...cafeMenu,
                              {
                                id: generateLocalId('menu'),
                                name: cleanName,
                                category: newMenuItemCategory,
                                price: safePrice,
                              },
                            ]);
                            setNewMenuItemName('');
                            setNewMenuItemPrice('');
                          }}
                          className="min-h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>افزودن</span>
                        </button>
                      </div>
                    </div>

                    {/* Category Filter */}
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setMenuEditorCategory('all')}
                        className={`min-h-7 px-2.5 rounded-lg text-[0.6875rem] font-bold whitespace-nowrap cursor-pointer ${
                          menuEditorCategory === 'all'
                            ? 'bg-amber-500 text-slate-950 font-extrabold'
                            : 'bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        همه
                      </button>
                      {CAFE_MENU_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setMenuEditorCategory(cat.id)}
                          className={`min-h-7 px-2.5 rounded-lg text-[0.6875rem] font-bold whitespace-nowrap cursor-pointer ${
                            menuEditorCategory === cat.id
                              ? 'bg-amber-500 text-slate-950 font-extrabold'
                              : 'bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    {/* Items List */}
                    <div className="divide-y divide-slate-200/80 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] max-h-64 overflow-y-auto">
                      {cafeMenu
                        .filter(
                          (item) =>
                            menuEditorCategory === 'all' ||
                            item.category === menuEditorCategory
                        )
                        .map((item) => {
                          const isEditing = editingMenuItemId === item.id;
                          const catLabel =
                            CAFE_MENU_CATEGORIES.find((c) => c.id === item.category)?.label ??
                            '';

                          if (isEditing) {
                            return (
                              <div key={item.id} className="p-2.5 space-y-2 bg-amber-500/6">
                                <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_8rem_7rem] gap-1.5">
                                  <input
                                    type="text"
                                    value={editMenuName}
                                    onChange={(e) => setEditMenuName(e.target.value)}
                                    className="min-h-[34px] rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] px-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                                  />
                                  <select
                                    value={editMenuCategory}
                                    onChange={(e) =>
                                      setEditMenuCategory(e.target.value as CafeMenuCategory)
                                    }
                                    className="min-h-[34px] rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] px-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-amber-500 cursor-pointer"
                                  >
                                    {CAFE_MENU_CATEGORIES.map((cat) => (
                                      <option key={cat.id} value={cat.id}>
                                        {cat.label}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    dir="ltr"
                                    value={editMenuPrice}
                                    onChange={(e) => setEditMenuPrice(e.target.value)}
                                    placeholder="قیمت"
                                    className="min-h-[34px] rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] px-2.5 text-xs text-left tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingMenuItemId(null)}
                                    className="min-h-[30px] px-2.5 rounded-lg border border-slate-300 dark:border-white/12 text-[0.6875rem] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    انصراف
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!editMenuName.trim()}
                                    onClick={() => {
                                      const clean = editMenuName.trim();
                                      if (!clean) return;
                                      const digits = toEnglishDigits(editMenuPrice).replace(/\D/g, '');
                                      const priceVal = digits ? Number.parseInt(digits, 10) : 0;
                                      const safePrice = Number.isFinite(priceVal) ? Math.max(0, priceVal) : 0;
                                      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                                      onUpdateCafeMenu(
                                        cafeMenu.map((m) =>
                                          m.id === item.id
                                            ? {
                                                ...m,
                                                name: clean,
                                                category: editMenuCategory,
                                                price: safePrice,
                                              }
                                            : m
                                        )
                                      );
                                      setEditingMenuItemId(null);
                                    }}
                                    className="min-h-[30px] px-3 rounded-lg bg-amber-500 text-slate-950 text-[0.6875rem] font-extrabold cursor-pointer disabled:opacity-40"
                                  >
                                    ذخیره
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={item.id}
                              className="px-3 py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {item.name}
                                </div>
                                <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 tabular-nums">
                                  {catLabel} · {formatTomanPrice(item.price)}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                    setEditingMenuItemId(item.id);
                                    setEditMenuName(item.name);
                                    setEditMenuCategory(item.category);
                                    setEditMenuPrice(String(item.price));
                                  }}
                                  aria-label={`ویرایش ${item.name}`}
                                  className="w-7.5 h-7.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-amber-500/50 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                    onUpdateCafeMenu(cafeMenu.filter((m) => m.id !== item.id));
                                  }}
                                  aria-label={`حذف ${item.name}`}
                                  className="w-7.5 h-7.5 rounded-lg border border-red-500/25 bg-red-500/8 hover:bg-red-500/18 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </section>

              {/* Barista Order Messaging */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>سفارش باریستا</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-[10rem_minmax(0,1fr)] gap-2 items-center">
                  <input
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={preferences.baristaPhone ?? ''}
                    onChange={(e) => update({ baristaPhone: e.target.value })}
                    placeholder="09123456789"
                    aria-label="شماره باریستا"
                    className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3 text-xs font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                  />

                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#090B10]">
                    {(
                      [
                        {
                          id: 'sms' as BaristaMessageMethod,
                          label: 'پیامک',
                          icon: <MessageSquare className="w-3.5 h-3.5" />,
                        },
                        {
                          id: 'bale' as BaristaMessageMethod,
                          label: 'بله',
                          icon: <MessageCircleMore className="w-3.5 h-3.5" />,
                        },
                        {
                          id: 'telegram' as BaristaMessageMethod,
                          label: 'تلگرام',
                          icon: <Send className="w-3.5 h-3.5" />,
                        },
                        {
                          id: 'whatsapp' as BaristaMessageMethod,
                          label: 'واتساپ',
                          icon: <MessageCircle className="w-3.5 h-3.5" />,
                        },
                      ] as const
                    ).map((opt) => {
                      const selected =
                        (preferences.baristaMessageMethod ?? 'sms') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                            update({ baristaMessageMethod: opt.id });
                          }}
                          className={`min-h-8.5 rounded-lg text-[0.6875rem] font-bold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            selected
                              ? 'bg-amber-500 text-slate-950 shadow-xs font-extrabold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                          }`}
                        >
                          {opt.icon}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            </>
          )}

          {activeTab === 'game' && (
            <>
              {/* Night Cover Music Track Selection */}
              <section className="space-y-2 pb-3 border-b border-slate-200 dark:border-white/8">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>آهنگ شب</span>
                  </h3>
                  <label className="min-h-8 px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-[0.6875rem] font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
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

                {(preferences.nightCustomTrackName ||
                  (preferences.customNightTracks ?? []).length > 0) && (
                  <div className="space-y-1.5">
                    {preferences.nightCustomTrackName && (
                      <div
                        className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 ${
                          preferences.nightTrackId === 'custom'
                            ? 'border-blue-500/50 bg-blue-500/10'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => update({ nightTrackId: 'custom' })}
                          className="flex-1 flex items-center gap-2 text-right min-w-0 cursor-pointer"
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
                            className="min-h-8 min-w-8 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] flex items-center justify-center text-blue-600 dark:text-blue-300 cursor-pointer"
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
                            className="min-h-8 min-w-8 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 flex items-center justify-center cursor-pointer"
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
                          className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 ${
                            selected
                              ? 'border-blue-500/50 bg-blue-500/10'
                              : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => update({ nightTrackId: fullId })}
                            className="flex-1 flex items-center gap-2 text-right min-w-0 cursor-pointer"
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
                              className="min-h-8 min-w-8 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] flex items-center justify-center text-blue-600 dark:text-blue-300 cursor-pointer"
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
                              className="min-h-8 min-w-8 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 flex items-center justify-center cursor-pointer"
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

                <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] px-3 py-2 flex items-center gap-2.5">
                  <span className="text-[0.6875rem] font-bold text-slate-700 dark:text-slate-300 shrink-0">
                    بلندی صدا
                  </span>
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
                    className="flex-1 accent-blue-500 cursor-pointer"
                  />
                  <span className="text-[0.6875rem] font-extrabold text-slate-700 dark:text-slate-300 tabular-nums shrink-0 w-9 text-left">
                    {toPersianDigits(Math.round(preferences.nightVolume * 100))}٪
                  </span>
                </div>
              </section>

              {/* Alarm Sounds (Timer & Last Words) */}
              <section className="space-y-2 pb-3 border-b border-slate-200 dark:border-white/8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* Timer End Alarm */}
                  <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>زنگ تایمر</span>
                      </h3>
                      <label className="min-h-7.5 px-2 rounded-lg border border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-[0.6875rem] font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1 cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>صدا</span>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={handleUploadAlarmAudio}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {preferences.alarmCustomName ? (
                      <div
                        className={`rounded-lg border px-2 py-1.5 flex items-center justify-between gap-1.5 ${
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
                          className="flex-1 flex items-center gap-1.5 text-right min-w-0 cursor-pointer"
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              preferences.alarmSoundId === 'custom'
                                ? 'border-amber-500 bg-amber-500 text-slate-950'
                                : 'border-slate-400 dark:border-slate-600'
                            }`}
                          >
                            {preferences.alarmSoundId === 'custom' && (
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            )}
                          </div>
                          <span className="text-[0.6875rem] font-bold text-slate-900 dark:text-slate-100 truncate">
                            {preferences.alarmCustomName}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void playTimerEndAlarm('custom')}
                            className="w-7 h-7 rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] flex items-center justify-center text-amber-600 dark:text-amber-300 cursor-pointer"
                            title="تست صدا"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={handleClearCustomAlarm}
                            className="w-7 h-7 rounded-md border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 flex items-center justify-center cursor-pointer"
                            title="حذف صدا"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        زنگ استاندارد
                      </div>
                    )}
                  </div>

                  {/* Last Words Alarm */}
                  <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <BellRing className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>زنگ کلام آخر</span>
                      </h3>
                      <label className="min-h-7.5 px-2 rounded-lg border border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-[0.6875rem] font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1 cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>صدا</span>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={handleUploadLastWordsAudio}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {preferences.lastWordsCustomName ? (
                      <div
                        className={`rounded-lg border px-2 py-1.5 flex items-center justify-between gap-1.5 ${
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
                          className="flex-1 flex items-center gap-1.5 text-right min-w-0 cursor-pointer"
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              preferences.lastWordsSoundId === 'custom'
                                ? 'border-amber-500 bg-amber-500 text-slate-950'
                                : 'border-slate-400 dark:border-slate-600'
                            }`}
                          >
                            {preferences.lastWordsSoundId === 'custom' && (
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            )}
                          </div>
                          <span className="text-[0.6875rem] font-bold text-slate-900 dark:text-slate-100 truncate">
                            {preferences.lastWordsCustomName}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void playLastWordsAlarm('custom')}
                            className="w-7 h-7 rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] flex items-center justify-center text-amber-600 dark:text-amber-300 cursor-pointer"
                            title="تست صدا"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={handleClearCustomLastWords}
                            className="w-7 h-7 rounded-md border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 flex items-center justify-center cursor-pointer"
                            title="حذف صدا"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                        زنگ استاندارد
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Timers & Last Words Duration */}
              <section className="space-y-2 pb-3 border-b border-slate-200 dark:border-white/8">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>تایمر</span>
                </h3>
                <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.6875rem] font-bold text-slate-700 dark:text-slate-300">
                        زمان پیش‌فرض
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            update({
                              defaultSpeechSeconds: Math.max(10, preferences.defaultSpeechSeconds - 5),
                            })
                          }
                          className="w-8 h-8 rounded-lg bg-white dark:bg-[#121620] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-14 text-center text-xs font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                          {toPersianDigits(preferences.defaultSpeechSeconds)} ث
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            update({
                              defaultSpeechSeconds: Math.min(300, preferences.defaultSpeechSeconds + 5),
                            })
                          }
                          className="w-8 h-8 rounded-lg bg-white dark:bg-[#121620] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.6875rem] font-bold text-slate-700 dark:text-slate-300">
                        کلام آخر
                      </span>
                      <div className="grid grid-cols-4 gap-1">
                        {([0, 3, 5, 10] as const).map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => update({ warningCountdownSeconds: sec })}
                            className={`min-h-8 px-2 rounded-lg text-[0.6875rem] font-bold cursor-pointer tabular-nums ${
                              preferences.warningCountdownSeconds === sec
                                ? 'bg-amber-500 text-slate-950 font-extrabold'
                                : 'bg-white dark:bg-[#121620] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                            }`}
                          >
                            {sec === 0 ? 'خاموش' : `${toPersianDigits(sec)} ث`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-white/6 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {preferences.customTimerPresets.map((sec) => (
                        <div
                          key={sec}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-2.5 py-1 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 tabular-nums"
                        >
                          <span>{toPersianDigits(sec)} ث</span>
                          {preferences.customTimerPresets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTimerPreset(sec)}
                              className="text-slate-400 hover:text-red-500 cursor-pointer"
                              aria-label="حذف"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}

                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={5}
                          max={600}
                          value={newPresetSec}
                          onChange={(e) => setNewPresetSec(e.target.value)}
                          placeholder="ثانیه"
                          className="w-20 min-h-8 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#121620] px-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500/60"
                        />
                        <button
                          type="button"
                          onClick={handleAddTimerPreset}
                          className="min-h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[0.6875rem] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>افزودن</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Last Move Cards Editor (کارت‌های حرکت آخر شهروند مافیا) */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>کارت‌های حرکت آخر (شهروند مافیا)</span>
                    </h3>
                    <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {toPersianDigits(lastMoveCards.filter((c) => c.enabled).length)} فعال از{' '}
                      {toPersianDigits(lastMoveCards.length)} کارت
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                      setShowLastMoveEditor((prev) => !prev);
                    }}
                    className="min-h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>{showLastMoveEditor ? 'بستن' : 'ویرایش'}</span>
                    {showLastMoveEditor ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                </div>

              {showLastMoveEditor && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] p-3 space-y-3">
                  {/* Add New Last Move Card */}
                  <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] p-2.5 space-y-2">
                    <input
                      type="text"
                      value={newLastMoveTitle}
                      onChange={(e) => setNewLastMoveTitle(e.target.value)}
                      placeholder="نام کارت حرکت آخر جدید (مثلاً: عفو شهر)..."
                      className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] px-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                    />
                    <textarea
                      rows={2}
                      value={newLastMoveDesc}
                      onChange={(e) => setNewLastMoveDesc(e.target.value)}
                      placeholder="توضیح اثر کارت در بازی..."
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                          onUpdateLastMoveCards(DEFAULT_LAST_MOVE_CARDS);
                          setEditingLastMoveId(null);
                          setAudioStatusMsg('کارت‌های حرکت آخر به حالت پیش‌فرض بازگشتند.');
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>پیش‌فرض</span>
                      </button>

                      <button
                        type="button"
                        disabled={!newLastMoveTitle.trim()}
                        onClick={() => {
                          const title = newLastMoveTitle.trim();
                          if (!title) return;
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          onUpdateLastMoveCards([
                            ...lastMoveCards,
                            {
                              id: generateLocalId('lm'),
                              title,
                              description: newLastMoveDesc.trim() || 'کارت حرکت آخر سفارشی',
                              enabled: true,
                              isBuiltIn: false,
                            },
                          ]);
                          setNewLastMoveTitle('');
                          setNewLastMoveDesc('');
                        }}
                        className="min-h-[36px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>افزودن کارت</span>
                      </button>
                    </div>
                  </div>

                  {/* Cards List */}
                  <div className="divide-y divide-slate-200/80 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] max-h-80 overflow-y-auto">
                    {lastMoveCards.length === 0 ? (
                      <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                        کارتی ثبت نشده است. کارت جدید اضافه کنید یا روی «پیش‌فرض» بزنید.
                      </p>
                    ) : (
                      lastMoveCards.map((card) => {
                        const isEditing = editingLastMoveId === card.id;

                        if (isEditing) {
                          return (
                            <div key={card.id} className="p-2.5 space-y-2 bg-amber-500/6">
                              <input
                                type="text"
                                value={editLastMoveTitle}
                                onChange={(e) => setEditLastMoveTitle(e.target.value)}
                                placeholder="نام کارت..."
                                className="w-full min-h-[36px] rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] px-2.5 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                              />
                              <textarea
                                rows={2}
                                value={editLastMoveDesc}
                                onChange={(e) => setEditLastMoveDesc(e.target.value)}
                                placeholder="توضیح کارت..."
                                className="w-full rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                              />
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingLastMoveId(null)}
                                  className="min-h-[30px] px-2.5 rounded-lg border border-slate-300 dark:border-white/12 text-[0.6875rem] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  انصراف
                                </button>
                                <button
                                  type="button"
                                  disabled={!editLastMoveTitle.trim()}
                                  onClick={() => {
                                    const cleanTitle = editLastMoveTitle.trim();
                                    if (!cleanTitle) return;
                                    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                                    onUpdateLastMoveCards(
                                      lastMoveCards.map((c) =>
                                        c.id === card.id
                                          ? {
                                              ...c,
                                              title: cleanTitle,
                                              description: editLastMoveDesc.trim(),
                                            }
                                          : c
                                      )
                                    );
                                    setEditingLastMoveId(null);
                                  }}
                                  className="min-h-[30px] px-3 rounded-lg bg-amber-500 text-slate-950 text-[0.6875rem] font-extrabold cursor-pointer disabled:opacity-40"
                                >
                                  ذخیره
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={card.id}
                            className="px-3 py-2.5 flex items-start justify-between gap-2"
                          >
                            <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={card.enabled}
                                onChange={() => {
                                  triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                  onUpdateLastMoveCards(
                                    lastMoveCards.map((c) =>
                                      c.id === card.id ? { ...c, enabled: !c.enabled } : c
                                    )
                                  );
                                }}
                                className="mt-1 w-4 h-4 accent-amber-500 shrink-0 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  {card.title}
                                </div>
                                {card.description && (
                                  <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                                    {card.description}
                                  </p>
                                )}
                              </div>
                            </label>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                  setEditingLastMoveId(card.id);
                                  setEditLastMoveTitle(card.title);
                                  setEditLastMoveDesc(card.description);
                                }}
                                aria-label={`ویرایش ${card.title}`}
                                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 hover:border-amber-500/50 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                                  onUpdateLastMoveCards(
                                    lastMoveCards.filter((c) => c.id !== card.id)
                                  );
                                }}
                                aria-label={`حذف ${card.title}`}
                                className="w-8 h-8 rounded-lg border border-red-500/25 bg-red-500/8 hover:bg-red-500/18 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </section>
            </>
          )}

          {activeTab === 'data' && (
            <>
              {/* Cafe Members Export & Import / Merge */}
              <section className="space-y-2">
              <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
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
                    className="min-h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-45 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedMembersJson ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span>کپی JSON</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={cafeMembers.length === 0}
                    onClick={() => {
                      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                      void downloadCafeMembersBackup(cafeMembers).then((res) => {
                        if (res.ok) {
                          setAudioStatusMsg('فایل اعضا با موفقیت ذخیره شد.');
                        } else if (res.errorMessage) {
                          setAudioStatusMsg(res.errorMessage);
                        }
                      });
                    }}
                    className="min-h-9.5 px-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white font-extrabold text-[0.6875rem] sm:text-xs inline-flex items-center justify-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>اکسپورت</span>
                  </button>

                  <button
                    type="button"
                    disabled={cafeMembers.length === 0 || isCreatingExportLink}
                    onClick={() => void handleCreateOrUpdateExportLink()}
                    className={`min-h-9.5 px-2 rounded-lg border font-extrabold text-[0.6875rem] sm:text-xs inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors disabled:opacity-45 ${
                      savedExportSlug
                        ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-xs'
                        : 'border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span>لینک اکسپورت</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', preferences.hapticFeedbackEnabled);
                      setMembersImportError(null);
                      setShowMembersImportPanel((prev) => !prev);
                    }}
                    className={`min-h-9.5 px-2 rounded-lg border font-extrabold text-[0.6875rem] sm:text-xs inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                      showMembersImportPanel
                        ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                        : 'border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                    }`}
                  >
                    <FileUp className="w-3.5 h-3.5 shrink-0" />
                    <span>ایمپورت</span>
                  </button>
                </div>

                {savedExportSlug && (
                  <div className="rounded-xl border border-amber-500/40 bg-white dark:bg-[#121620] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10]">
                        {(['csv', 'json'] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => {
                              update({ membersExportFormat: fmt });
                              setCopiedExportLink(false);
                            }}
                            className={`min-h-7 px-2.5 rounded-md text-[0.6875rem] font-extrabold uppercase cursor-pointer ${
                              exportLinkFormat === fmt
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {fmt}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={isCreatingExportLink || cafeMembers.length === 0}
                        onClick={() => void handleCreateOrUpdateExportLink()}
                        className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-white/10 text-[0.6875rem] font-bold text-slate-600 dark:text-slate-300 hover:border-amber-500/50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                        title="به‌روزرسانی محتوای لینک"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${isCreatingExportLink ? 'animate-spin' : ''}`}
                        />
                        <span>به‌روزرسانی</span>
                      </button>
                    </div>

                    {isEditingExportSlug ? (
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 min-w-0 flex items-center rounded-lg border border-amber-500/60 bg-slate-50 dark:bg-[#090B10] px-2.5 min-h-9">
                          <span dir="ltr" className="text-[0.6875rem] text-slate-400 shrink-0">
                            .../share/
                          </span>
                          <input
                            type="text"
                            dir="ltr"
                            value={exportSlugDraft}
                            onChange={(e) => {
                              setExportSlugDraft(e.target.value);
                              if (urlSyncError) setUrlSyncError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleCreateOrUpdateExportLink(exportSlugDraft);
                              }
                            }}
                            placeholder="clubman-club"
                            className="flex-1 min-w-0 bg-transparent px-1 text-xs font-bold text-slate-900 dark:text-slate-100 text-left focus:outline-none"
                          />
                          <span dir="ltr" className="text-[0.6875rem] text-slate-400 shrink-0">
                            .{exportLinkFormat}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={isCreatingExportLink}
                          onClick={() => void handleCreateOrUpdateExportLink(exportSlugDraft)}
                          className="min-h-9 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>ذخیره</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setExportSlugDraft(savedExportSlug);
                            setIsEditingExportSlug(false);
                          }}
                          className="min-h-9 w-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                          aria-label="انصراف"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          readOnly
                          dir="ltr"
                          value={savedExportUrl}
                          onFocus={(e) => e.currentTarget.select()}
                          className="flex-1 min-w-0 min-h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] px-2.5 text-[0.6875rem] text-slate-800 dark:text-slate-200 text-left focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCopyGeneratedExportLink()}
                          className="min-h-9 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {copiedExportLink ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>کپی شد</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>کپی</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setExportSlugDraft(savedExportSlug);
                            setIsEditingExportSlug(true);
                          }}
                          className="min-h-9 w-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-500/60 hover:text-amber-600 dark:hover:text-amber-400 flex items-center justify-center cursor-pointer shrink-0"
                          title="ویرایش لینک"
                          aria-label="ویرایش لینک"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRevokeExportLink()}
                          className="min-h-9 w-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-red-500 flex items-center justify-center cursor-pointer shrink-0"
                          title="حذف لینک"
                          aria-label="حذف لینک"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Minimal URL Sync & Google Sheets Two-Way Sync */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    {isEditingSyncUrl || !(preferences.membersSyncUrl ?? '').trim() ? (
                      <>
                        <div className="relative flex-1 min-w-0">
                          <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="url"
                            dir="ltr"
                            value={syncUrlInput}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setSyncUrlInput(nextVal);
                              if (urlSyncError) setUrlSyncError(null);
                              if (pendingUrlMembers) setPendingUrlMembers(null);
                              if (pendingPushConfirm) setPendingPushConfirm(false);
                              if (pendingGoogleSheetPlan) setPendingGoogleSheetPlan(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveSyncUrl();
                              }
                            }}
                            placeholder="https://... (گوگل‌شیت / CSV / JSON)"
                            className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left focus:outline-none focus:border-amber-500"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveSyncUrl}
                          className="min-h-10 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                          title="ذخیره لینک"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>ذخیره</span>
                        </button>
                        {(preferences.membersSyncUrl ?? '').trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setSyncUrlInput(preferences.membersSyncUrl ?? '');
                              setUrlSyncError(null);
                              setIsEditingSyncUrl(false);
                            }}
                            className="min-h-10 w-9 rounded-xl border border-slate-300 dark:border-white/12 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                            aria-label="انصراف"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex-1 min-w-0 min-h-10 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121620] px-2.5 flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span
                            dir="ltr"
                            className="flex-1 min-w-0 text-xs text-slate-800 dark:text-slate-200 text-left truncate"
                            title={syncUrlInput}
                          >
                            {syncUrlInput}
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsEditingSyncUrl(true)}
                            className="min-h-7 w-7 rounded-lg text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 flex items-center justify-center cursor-pointer shrink-0"
                            title="ویرایش لینک"
                            aria-label="ویرایش لینک"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={
                        isSyncingUrl ||
                        isPushingUrl ||
                        isApplyingGoogleSheetSync ||
                        !syncUrlInput.trim()
                      }
                      onClick={() => {
                        setPendingPushConfirm(false);
                        void handleFetchMembersFromUrl();
                      }}
                      className="min-h-10 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isSyncingUrl ? 'animate-spin' : ''}`}
                      />
                      <span>سینک</span>
                    </button>
                    {!isGoogleSheetsUrl(syncUrlInput) && (
                      <button
                        type="button"
                        disabled={
                          isPushingUrl ||
                          isSyncingUrl ||
                          !syncUrlInput.trim() ||
                          cafeMembers.length === 0
                        }
                        onClick={() => {
                          setUrlSyncError(null);
                          setPendingUrlMembers(null);
                          setPendingPushConfirm((prev) => !prev);
                        }}
                        className="min-h-10 px-2.5 rounded-xl border border-blue-500/40 bg-blue-500/12 hover:bg-blue-500/20 disabled:opacity-45 text-blue-800 dark:text-blue-200 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>ارسال</span>
                      </button>
                    )}
                  </div>

                  {(isGoogleSheetsUrl(syncUrlInput) || (!needsGoogleAuth && googleUser)) && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {needsGoogleAuth ? (
                        <button
                          type="button"
                          disabled={isLoggingInGoogle}
                          onClick={() => void handleGoogleLogin()}
                          className="gsi-material-button"
                        >
                          <div className="gsi-material-button-state" />
                          <div className="gsi-material-button-content-wrapper">
                            <div className="gsi-material-button-icon">
                              <svg
                                version="1.1"
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 48 48"
                                style={{ display: 'block' }}
                              >
                                <path
                                  fill="#EA4335"
                                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                                />
                                <path
                                  fill="#4285F4"
                                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                                />
                                <path
                                  fill="#FBBC05"
                                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                                />
                                <path
                                  fill="#34A853"
                                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                                />
                                <path fill="none" d="M0 0h48v48H0z" />
                              </svg>
                            </div>
                            <span className="gsi-material-button-contents">
                              {isLoggingInGoogle ? 'در حال اتصال...' : 'Sign in with Google'}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div className="w-full rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3 py-1.5 flex items-center justify-between gap-2 text-[0.6875rem]">
                          <span
                            dir="ltr"
                            className="font-bold text-emerald-800 dark:text-emerald-200 truncate"
                          >
                            {googleUser?.email || googleUser?.displayName || 'Google متصل'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleGoogleLogout()}
                            className="text-slate-500 hover:text-red-500 font-bold shrink-0 cursor-pointer"
                          >
                            خروج
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {urlSyncError && (
                    <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-200">
                      {urlSyncError}
                    </div>
                  )}

                  {pendingGoogleSheetPlan && (
                    <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-amber-950 dark:text-amber-200 truncate">
                          {pendingGoogleSheetPlan.spreadsheetTitle} · {pendingGoogleSheetPlan.sheetTitle}
                        </span>
                      </div>

                      <div className="space-y-1 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        <div>
                          از شیت به برنامه: {toPersianDigits(pendingGoogleSheetPlan.addedToLocalCount)} جدید ·{' '}
                          {toPersianDigits(pendingGoogleSheetPlan.updatedInLocalCount)} ویرایش
                        </div>
                        <div>
                          به گوگل‌شیت: {toPersianDigits(pendingGoogleSheetPlan.rowsToAppend.length)} ردیف جدید ·{' '}
                          {toPersianDigits(pendingGoogleSheetPlan.rowsToUpdate.length)} ردیف ویرایش
                        </div>
                        {(pendingGoogleSheetPlan.rowsToAppend.length > 0 ||
                          pendingGoogleSheetPlan.rowsToUpdate.length > 0) && (
                          <div className="text-slate-600 dark:text-slate-400 truncate">
                            {[
                              ...pendingGoogleSheetPlan.rowsToAppend.map((r) => r.memberName),
                              ...pendingGoogleSheetPlan.rowsToUpdate.map((r) => r.memberName),
                            ]
                              .slice(0, 4)
                              .join('، ')}
                            {pendingGoogleSheetPlan.rowsToAppend.length +
                              pendingGoogleSheetPlan.rowsToUpdate.length >
                            4
                              ? ' ...'
                              : ''}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isApplyingGoogleSheetSync}
                          onClick={() => setPendingGoogleSheetPlan(null)}
                          className="min-h-8 px-3 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          انصراف
                        </button>
                        <button
                          type="button"
                          disabled={isApplyingGoogleSheetSync}
                          onClick={() => void handleConfirmGoogleSheetSync()}
                          className="min-h-8 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          {isApplyingGoogleSheetSync ? 'در حال ثبت...' : 'تایید و همگام‌سازی'}
                        </button>
                      </div>
                    </div>
                  )}

                  {pendingPushConfirm && (
                    <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-900 dark:text-blue-200 tabular-nums">
                        ارسال {toPersianDigits(cafeMembers.length)} عضو به لینک
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isPushingUrl}
                          onClick={() => void handlePushMembersToUrl('csv')}
                          className="min-h-8 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer"
                        >
                          CSV
                        </button>
                        <button
                          type="button"
                          disabled={isPushingUrl}
                          onClick={() => void handlePushMembersToUrl('json')}
                          className="min-h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          JSON
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingPushConfirm(false)}
                          className="min-h-8 w-8 rounded-lg border border-slate-300 dark:border-white/15 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                          aria-label="انصراف"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {pendingUrlMembers && (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 tabular-nums">
                        {toPersianDigits(pendingUrlMembers.length)} عضو دریافت شد
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmUrlSync('merge')}
                          className="min-h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <GitMerge className="w-3.5 h-3.5" />
                          <span>مرج</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmUrlSync('replace')}
                          className="min-h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>جایگزینی</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingUrlMembers(null)}
                          className="min-h-8 w-8 rounded-lg border border-slate-300 dark:border-white/15 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                          aria-label="انصراف"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {showMembersImportPanel && (
                  <div className="rounded-xl border border-emerald-500/35 bg-white dark:bg-[#121620] p-3.5 space-y-3">
                    <input
                      ref={membersImportFileInputRef}
                      type="file"
                      accept=".json,.csv,text/csv,application/json,text/plain"
                      onChange={handleSelectMembersImportFile}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => membersImportFileInputRef.current?.click()}
                      className="w-full min-h-10 rounded-xl border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>انتخاب فایل (.json / .csv)</span>
                    </button>

                    <textarea
                      rows={3}
                      dir="ltr"
                      value={membersImportText}
                      onChange={(e) => {
                        setMembersImportText(e.target.value);
                        if (membersImportError) setMembersImportError(null);
                      }}
                      placeholder="یا متن JSON / CSV را اینجا Paste کنید..."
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

            {/* Mobile Permissions (Minimal) */}
            <section className="space-y-2 pt-3 border-t border-slate-200 dark:border-white/8">
              <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      مجوزهای دستگاه
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={isRequestingPermissions}
                    onClick={() => void handleRequestAllMobilePermissions()}
                    className="min-h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-55 text-white font-extrabold text-[0.6875rem] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{isRequestingPermissions ? 'در حال بررسی...' : 'بررسی همه'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {mobilePermissions.map((item) => {
                    const isGranted = item.status === 'granted';
                    const isPermDenied = item.status === 'denied-permanently';
                    const isDenied = item.status === 'denied';
                    const isPrompt = item.status === 'prompt';
                    const statusLabel = isGranted
                      ? 'مجاز'
                      : isPermDenied
                      ? 'مسدود'
                      : isDenied
                      ? 'رد شده'
                      : isPrompt
                      ? 'در انتظار'
                      : 'وب';
                    const statusBadgeClass = isGranted
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : isPermDenied || isDenied
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      : isPrompt
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300';

                    return (
                      <div
                        key={item.key}
                        className="rounded-lg border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#121620] px-2.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                              {item.title}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[0.625rem] font-extrabold shrink-0 ${statusBadgeClass}`}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <p className="text-[0.625rem] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {(isPermDenied || isDenied) && (
                            <button
                              type="button"
                              onClick={() => void handleOpenDeviceSettings()}
                              className="min-h-8 px-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
                              title="باز کردن تنظیمات مجوزهای دستگاه"
                            >
                              تنظیمات
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isRequestingPermissions}
                            onClick={() => void handleRequestSinglePermission(item.key)}
                            className={`min-h-8 px-2.5 rounded-lg text-[0.6875rem] font-extrabold shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                              isGranted
                                ? 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                                : isPermDenied
                                ? 'border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            }`}
                          >
                            {isGranted || isPermDenied ? 'بررسی' : 'تایید'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Full Cafe Backup & Restore */}
            <section className="space-y-2 pt-3 border-t border-slate-200 dark:border-white/8">
              <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>بکاپ کامل</span>
                    </h3>
                    <span className="text-[0.6875rem] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      ({toPersianDigits(scenarios.length)} سناریو · {toPersianDigits(cafeMembers.length)} عضو)
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyFullBackup()}
                    className="min-h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/5 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedFullBackup ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span>کپی JSON</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadFullBackup}
                    className="min-h-9.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>دانلود بکاپ</span>
                  </button>

                  <label className="min-h-9.5 px-3 rounded-lg border border-blue-500/40 bg-blue-500/12 hover:bg-blue-500/20 text-blue-800 dark:text-blue-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <FileUp className="w-3.5 h-3.5 shrink-0" />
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
                  <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-200">
                    {backupRestoreError}
                  </div>
                )}

                {pendingBackupRestore && (
                  <div className="rounded-lg border border-amber-500/45 bg-amber-500/12 p-2.5 space-y-2">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-relaxed tabular-nums">
                      فایل بکاپ شناسایی شد ({toPersianDigits(pendingBackupRestore.data.scenarios.length)}{' '}
                      سناریو و {toPersianDigits(pendingBackupRestore.data.cafeMembers.length)} عضو).
                      تمام اطلاعات فعلی با این بکاپ جایگزین شود؟
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingBackupRestore(null)}
                        className="min-h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmRestoreFullBackup}
                        className="min-h-8 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        تایید و بازیابی کامل
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#0E121B] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              nightAmbient.stop();
              setPreviewingNight(false);
              onUpdatePreferences(DEFAULT_APP_PREFERENCES);
              onUpdateOrderColumns(DEFAULT_CAFE_ORDER_COLUMNS);
              setAudioStatusMsg('تمام تنظیمات به حالت استاندارد کارخانه بازگشت.');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer min-h-9"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازگشت به پیش‌فرض</span>
          </button>

          <button
            type="button"
            onClick={handleCloseModal}
            className="min-h-10 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
          >
            تایید و بستن
          </button>
        </div>
      </div>
    </div>
  );
};
