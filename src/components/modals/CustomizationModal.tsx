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
  const [sharedLinkInput, setSharedLinkInput] = useState('');
  const [sharedLinkKind, setSharedLinkKind] = useState<'members' | 'menu' | 'scenarios'>('members');
  const [isFetchingSharedLink, setIsFetchingSharedLink] = useState(false);

  const toCsvString = (rows: any[][]) =>
    rows.map((r) => r.map((c) => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');

  const parseCsvRows = (text: string): string[][] => {
    const out: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cell); cell = ''; }
        else if (ch === '\r') { /* skip */ }
        else if (ch === '\n') { row.push(cell); out.push(row); row = []; cell = ''; }
        else cell += ch;
      }
    }
    if (cell.length > 0 || row.length > 0) { row.push(cell); out.push(row); }
    return out;
  };

  const resolveGoogleDirectCsvUrl = (raw: string): string => {
    const clean = raw.trim();
    const sheetMatch = clean.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (sheetMatch?.[1]) {
      const gidMatch = clean.match(/[?#&]gid=(\d+)/);
      return 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');
    }
    const driveMatch = clean.match(/\/file\/d\/([a-zA-Z0-9-_]+)/) || clean.match(/[?&]id=([a-zA-Z0-9-_]+)/);
    if (driveMatch?.[1]) {
      return 'https://google.com' + driveMatch[1];
    }
    return clean;
  };

  const applyImportedCsvByKind = (kind: 'members' | 'menu' | 'scenarios', txt: string) => {
    const rows = parseCsvRows(txt);
    if (rows.length < 2) throw new Error('فایل یا متن واردشده خالی یا نامعتبر است.');
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const jsonColIdx = headers.findIndex((h) => h === 'fulljson' || h === 'fulldatajson');

    if (kind === 'members') {
      if (jsonColIdx !== -1) {
        const fullMembers = rows.slice(1).map((r) => {
          try { return r[jsonColIdx] ? JSON.parse(r[jsonColIdx]) : null; } catch { return null; }
        }).filter(Boolean);
        if (fullMembers.length > 0) {
          const summary = onImportCafeMembers(fullMembers, 'replace');
          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
          setAudioStatusMsg('بانک اعضا با تمام جزئیات و تراکنش‌ها بازیابی شد (' + toPersianDigits(summary.totalCount) + ' عضو).');
          return;
        }
      }
      const parsed = parseCafeMembersImport(txt);
      const balIdx = headers.findIndex((h) => h === 'balance' || h.includes('مانده') || h.includes('حساب'));
      const enriched = parsed.map((member, idx) => {
        const cols = rows[idx + 1] || [];
        const rawBal = balIdx !== -1 ? Number(String(cols[balIdx] ?? '').replace(/[^\d.-]/g, '')) : NaN;
        return Number.isFinite(rawBal) ? { ...member, accountBalance: rawBal } : member;
      });
      const summary = onImportCafeMembers(enriched, 'replace');
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      setAudioStatusMsg('بانک اعضا و مانده حساب بازیابی شد (' + toPersianDigits(summary.totalCount) + ' عضو).');
    } else if (kind === 'menu') {
      if (jsonColIdx !== -1) {
        const fullMenu = rows.slice(1).map((r) => {
          try { return r[jsonColIdx] ? JSON.parse(r[jsonColIdx]) : null; } catch { return null; }
        }).filter(Boolean);
        if (fullMenu.length > 0) {
          onUpdateCafeMenu(fullMenu);
          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
          setAudioStatusMsg('منوی کافه با تمام جزئیات بازیابی شد (' + toPersianDigits(fullMenu.length) + ' آیتم).');
          return;
        }
      }
      const list = parseCafeMenuImport(txt);
      onUpdateCafeMenu(list);
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      setAudioStatusMsg('منوی کافه بازیابی شد (' + toPersianDigits(list.length) + ' آیتم).');
    } else if (kind === 'scenarios') {
      const nextScenarios = rows.slice(1).filter((r) => r[1]).map((r, i) => {
        if (jsonColIdx !== -1 && r[jsonColIdx]) {
          try { return JSON.parse(r[jsonColIdx]); } catch {}
        }
        return {
          id: r[0] || ('sc-' + Date.now() + '-' + i),
          name: r[1].trim(),
          description: r[2] || '',
          roles: r[3] ? JSON.parse(r[3]) : [],
        };
      });
      onRestoreFullBackup({ scenarios: nextScenarios, customBankRoles, cafeMembers, cafeOrderColumns: orderColumns, cafeMenu, homeLobbyPlayers, preferences });
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      setAudioStatusMsg('سناریوها و نقش‌های زیرمجموعه بازیابی شدند (' + toPersianDigits(nextScenarios.length) + ' سناریو).');
    }
  };

  const handleRestoreFromSharedLink = async () => {
    const clean = sharedLinkInput.trim();
    if (!clean) { setAudioStatusMsg('لطفاً لینک اشتراک‌گذاری فایل Google Drive را وارد کنید.'); return; }
    setIsFetchingSharedLink(true);
    try {
      const targetUrl = resolveGoogleDirectCsvUrl(clean);
      const nb = (window as any).GodClubAndroid;
      const csvText = nb && typeof nb.downloadDirectUrl === 'function'
        ? await new Promise<string>((resolve, reject) => {
            const cbId = 'dl_' + Date.now();
            (window as any)[cbId] = (ok: boolean, payload: string) => {
              delete (window as any)[cbId];
              if (ok && payload && !payload.trim().startsWith('<!DOCTYPE')) resolve(payload);
              else reject(new Error('فایل قابل دریافت نیست؛ دسترسی اشتراک فایل را بررسی کنید.'));
            };
            nb.downloadDirectUrl(targetUrl, cbId);
          })
        : await (await fetch(targetUrl)).text();
      applyImportedCsvByKind(sharedLinkKind, csvText);
    } catch (e: any) {
      setAudioStatusMsg(e?.message || 'خطا در دریافت فایل از لینک اشتراک‌گذاری.');
    } finally {
      setIsFetchingSharedLink(false);
    }
  };

  const saveCsvToGoogleDrive = (fileName: string, rows: any[][], label: string) => {
    const csvContent = toCsvString(rows);
    const nb = (window as any).GodClubAndroid;
    if (nb && typeof nb.saveDocument === 'function') {
      const cbId = 'save_' + Date.now();
      (window as any)[cbId] = (ok: boolean, msg: string) => {
        delete (window as any)[cbId];
        if (ok) { triggerHaptic('confirm', preferences.hapticFeedbackEnabled); setAudioStatusMsg('پشتیبان «' + label + '» در Google Drive ذخیره شد.'); }
        else if (msg) setAudioStatusMsg(msg);
      };
      nb.saveDocument(fileName, csvContent, cbId);
      return;
    }
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
  };

  const openCsvFromGoogleDrive = (onLoaded: (text: string) => void) => {
    const nb = (window as any).GodClubAndroid;
    if (nb && typeof nb.openDocument === 'function') {
      const cbId = 'open_' + Date.now();
      (window as any)[cbId] = (ok: boolean, text: string) => {
        delete (window as any)[cbId];
        if (ok && text) onLoaded(text);
        else if (text) setAudioStatusMsg(text);
      };
      nb.openDocument(cbId);
      return;
    }
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.csv,.txt,.json';
    inp.onchange = async () => { const f = inp.files?.[0]; if (f) onLoaded(await f.text()); };
    inp.click();
  };

  
      nb.openDocument(cbId);
      return;
    }
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.csv,.txt,.json';
    inp.onchange = async () => { const f = inp.files?.[0]; if (f) onLoaded(await f.text()); };
    inp.click();
  };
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
                { id: 'data' as SettingsTab, label: 'پشتیبان و اشتراک' },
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
