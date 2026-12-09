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
  const [activeTab, setActiveTab] = useState<SettingsTab>('cafe');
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
  const [importMergeMode, setImportMergeMode] = useState<'merge' | 'replace'>('merge');

  const CAFE_CAT_TO_FA: Record<string, string> = {
    hot: 'نوشیدنی گرم',
    cold: 'نوشیدنی سرد',
    dessert: 'کیک و دسر',
    snack: 'میان‌وعده و غذا',
    hookah: 'قلیان',
    other: 'سایر',
  };
  const normalizeMenuCat = (raw: string): string => {
    const v = String(raw || '').trim();
    const low = v.toLowerCase();
    if (low === 'hot' || v.includes('گرم')) return 'hot';
    if (low === 'cold' || v.includes('سرد')) return 'cold';
    if (low === 'dessert' || v.includes('کیک') || v.includes('دسر')) return 'dessert';
    if (low === 'snack' || v.includes('غذا') || v.includes('اسنک') || v.includes('میان')) return 'snack';
    if (low === 'hookah' || v.includes('قلیان')) return 'hookah';
    return v || 'other';
  };

  const parseFullCsvRows = (text: string): string[][] => {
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

  const applyFullCsvImport = (kind: 'members' | 'menu' | 'scenarios', txt: string) => {
    const rows = parseFullCsvRows(txt);
    if (rows.length < 2) throw new Error('فایل یا متن واردشده خالی یا نامعتبر است.');
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const jsonColIdx = headers.findIndex((h) => h === 'fulljson' || h === 'fulldatajson');

    if (kind === 'members') {
      let incomingMembers: any[] = [];
      if (jsonColIdx !== -1) {
        incomingMembers = rows.slice(1).map((r) => {
          try { return r[jsonColIdx] ? JSON.parse(r[jsonColIdx]) : null; } catch { return null; }
        }).filter(Boolean);
      }
      if (incomingMembers.length === 0) {
        const parsed = parseCafeMembersImport(txt);
        const balIdx = headers.findIndex((h) => h === 'balance' || h.includes('مانده') || h.includes('حساب'));
        incomingMembers = parsed.map((member, idx) => {
          const cols = rows[idx + 1] || [];
          const rawBal = balIdx !== -1 ? Number(String(cols[balIdx] ?? '').replace(/[^\d.-]/g, '')) : NaN;
          return Number.isFinite(rawBal) ? { ...member, accountBalance: rawBal } : member;
        });
      }
      if (importMergeMode === 'merge') {
        const existingPhones = new Set(cafeMembers.map((m) => (m.phone || '').replace(/\D/g, '').slice(-10)).filter(Boolean));
        const existingNames = new Set(cafeMembers.map((m) => m.name.trim().toLowerCase()));
        const onlyNew = incomingMembers.filter((m) => {
          const ph = (m.phone || '').replace(/\D/g, '').slice(-10);
          const nm = (m.name || '').trim().toLowerCase();
          return (ph ? !existingPhones.has(ph) : true) && (nm ? !existingNames.has(nm) : false);
        });
        if (onlyNew.length === 0) {
          setAudioStatusMsg('عضو جدیدی برای افزودن یافت نشد (همه اعضا قبلاً ثبت شده‌اند).');
          return;
        }
        onImportCafeMembers(onlyNew, 'merge');
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg(toPersianDigits(onlyNew.length) + ' عضو جدید به بانک اعضا اضافه شد.');
      } else {
        const summary = onImportCafeMembers(incomingMembers, 'replace');
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg('بانک اعضا جایگزین شد (' + toPersianDigits(summary.totalCount) + ' عضو).');
      }
    } else if (kind === 'menu') {
      const nameIdx = headers.findIndex((h) => h === 'name' || h.includes('نام'));
      const catIdx = headers.findIndex((h) => h === 'category' || h.includes('دسته'));
      const priceIdx = headers.findIndex((h) => h === 'price' || h.includes('قیمت'));
      const incomingMenu = rows.slice(1)
        .filter((r) => (nameIdx !== -1 ? r[nameIdx] : r[0]))
        .map((r, idx) => {
          const itemName = String(nameIdx !== -1 ? r[nameIdx] : r[0]).trim();
          const rawCat = String(catIdx !== -1 ? r[catIdx] : r[1] || '').trim();
          const rawPrice = Number(String(priceIdx !== -1 ? r[priceIdx] : r[2] || '0').replace(/[^\d.-]/g, ''));
          return {
            id: 'menu-' + Date.now() + '-' + idx,
            name: itemName,
            category: normalizeMenuCat(rawCat) as any,
            price: Number.isFinite(rawPrice) ? rawPrice : 0,
          };
        });
      if (importMergeMode === 'merge') {
        const existingNames = new Set(cafeMenu.map((it) => it.name.trim().toLowerCase()));
        const onlyNew = incomingMenu.filter((it) => !existingNames.has(it.name.trim().toLowerCase()));
        if (onlyNew.length === 0) {
          setAudioStatusMsg('آیتم جدیدی در منو یافت نشد (همه موارد قبلاً ثبت شده‌اند).');
          return;
        }
        onUpdateCafeMenu([...cafeMenu, ...onlyNew]);
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg(toPersianDigits(onlyNew.length) + ' آیتم جدید به منوی کافه اضافه شد.');
      } else {
        onUpdateCafeMenu(incomingMenu);
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg('منوی کافه جایگزین شد (' + toPersianDigits(incomingMenu.length) + ' آیتم).');
      }
    } else if (kind === 'scenarios') {
      const incomingScenarios = rows.slice(1).filter((r) => r[1] || r[0]).map((r, i) => {
        if (jsonColIdx !== -1 && r[jsonColIdx]) {
          try { return JSON.parse(r[jsonColIdx]); } catch {}
        }
        return {
          id: r[0] || ('sc-' + Date.now() + '-' + i),
          name: (r[1] || r[0]).trim(),
          description: r[2] || '',
          roles: r[3] ? JSON.parse(r[3]) : [],
        };
      });
      if (importMergeMode === 'merge') {
        const existingNames = new Set(scenarios.map((s) => s.name.trim().toLowerCase()));
        const onlyNew = incomingScenarios.filter((s) => !existingNames.has(s.name.trim().toLowerCase()));
        if (onlyNew.length === 0) {
          setAudioStatusMsg('سناریوی جدیدی یافت نشد (همه سناریوها قبلاً وجود دارند).');
          return;
        }
        onRestoreFullBackup({ scenarios: [...scenarios, ...onlyNew], customBankRoles, cafeMembers, cafeOrderColumns: orderColumns, cafeMenu, homeLobbyPlayers, preferences });
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg(toPersianDigits(onlyNew.length) + ' سناریوی جدید اضافه شد.');
      } else {
        onRestoreFullBackup({ scenarios: incomingScenarios, customBankRoles, cafeMembers, cafeOrderColumns: orderColumns, cafeMenu, homeLobbyPlayers, preferences });
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg('سناریوها جایگزین شدند (' + toPersianDigits(incomingScenarios.length) + ' سناریو).');
      }
    }
  };

  const runSharedLinkRestore = async () => {
    const clean = sharedLinkInput.trim();
    if (!clean) { setAudioStatusMsg('لطفاً لینک اشتراک‌گذاری فایل Google Drive را وارد کنید.'); return; }
    setIsFetchingSharedLink(true);
    try {
      let targetUrl = clean;
      const sheetMatch = clean.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      const driveMatch = clean.match(/\/file\/d\/([a-zA-Z0-9-_]+)/) || clean.match(/[?&]id=([a-zA-Z0-9-_]+)/);
      if (sheetMatch?.[1]) {
        const gidMatch = clean.match(/[?#&]gid=(\d+)/);
        targetUrl = 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');
      } else if (driveMatch?.[1]) {
        targetUrl = 'https://google.com' + driveMatch[1];
      }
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
      applyFullCsvImport(sharedLinkKind, csvText);
    } catch (e: any) {
      setAudioStatusMsg(e?.message || 'خطا در دریافت فایل از لینک اشتراک‌گذاری.');
    } finally {
      setIsFetchingSharedLink(false);
    }
  };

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

  const saveCsvToGoogleDrive = (fileName: string, rows: any[][], label: string) => {
    const csvContent = toCsvString(rows);
    const nb = (window as any).GodClubAndroid;
    if (nb && typeof nb.saveDocument === 'function') {
      const cbId = 'save_' + Date.now();
      (window as any)[cbId] = (ok: boolean, msg: string) => {
        delete (window as any)[cbId];
        if (ok) { triggerHaptic('confirm', preferences.hapticFeedbackEnabled); setAudioStatusMsg('پشتیبان «' + label + '» با موفقیت در Google Drive ذخیره شد.'); }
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
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-[#151A26]">
            {(
              [
                { id: 'cafe' as SettingsTab, label: 'کافه' },
                { id: 'game' as SettingsTab, label: 'بازی و صدا' },
                { id: 'data' as SettingsTab, label: 'سیستم' },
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

          {activeTab === 'cafe' && (
            <>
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
              
            </>
          )}

          {activeTab === 'cafe' && (
            <>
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

          {activeTab === 'data' && (
            <>
            </>
          )}

          {activeTab === 'data' && (
            <>
              {/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}
              <section className="rounded-xl border border-emerald-500/30 bg-emerald-500/6 p-2.5 space-y-2">
                <div className="flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <input
                    type="url"
                    dir="ltr"
                    value={sharedLinkInput}
                    onChange={(e) => setSharedLinkInput(e.target.value)}
                    placeholder="لینک اشتراک‌گذاری Google Drive یا Sheets..."
                    className="flex-1 min-w-0 min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-2.5 text-xs text-slate-900 dark:text-slate-100 text-left focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={sharedLinkKind}
                    onChange={(e) => setSharedLinkKind(e.target.value as any)}
                    className="min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-2 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    <option value="members">بانک اعضا</option>
                    <option value="menu">منوی کافه</option>
                    <option value="scenarios">سناریوها</option>
                  </select>
                  <button
                    type="button"
                    disabled={isFetchingSharedLink}
                    onClick={() => void runSharedLinkRestore()}
                    className="min-h-9 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isFetchingSharedLink ? 'در حال دریافت...' : 'دریافت از لینک'}</span>
                  </button>
                </div>
              </section>

              {/* انتخابگر حالت اعمال اطلاعات: ادغام (فقط موارد جدید) یا جایگزینی کامل */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-[#090B10] px-3 py-2">
                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">حالت بازیابی و پیست:</span>
                <div className="inline-flex rounded-lg bg-white dark:bg-[#121620] p-0.5 border border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setImportMergeMode('merge')}
                    className={`px-2.5 py-1 rounded-md text-[0.6875rem] font-extrabold cursor-pointer transition-colors ${importMergeMode === 'merge' ? 'bg-amber-500 text-slate-950' : 'text-slate-600 dark:text-slate-400'}`}
                  >
                    ادغام (فقط جدید)
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMergeMode('replace')}
                    className={`px-2.5 py-1 rounded-md text-[0.6875rem] font-extrabold cursor-pointer transition-colors ${importMergeMode === 'replace' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}
                  >
                    جایگزینی کامل
                  </button>
                </div>
              </div>
              {/* ۳ بخش پشتیبان، بازیابی، کپی و پیست */}
              <section className="space-y-2.5">
                {[
                  {
                    kind: 'members' as const,
                    title: '۱. بانک اعضا، مانده حساب و تراکنش‌ها',
                    count: toPersianDigits(cafeMembers.length) + ' عضو',
                    fileName: 'GodClub-Members.csv',
                    label: 'بانک اعضا و تراکنش‌ها',
                    rows: [
                      ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Des', 'FullJSON'],
                      ...cafeMembers.map((m) => [
                        m.name,
                        (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '',
                        m.gender || '',
                        m.birthDate || '',
                        m.accountBalance ?? 0,
                        m.notes || '',
                        JSON.stringify(m),
                      ]),
                    ],
                  },
                  {
                    kind: 'menu' as const,
                    title: '۲. منوی کافه',
                    count: toPersianDigits(cafeMenu.length) + ' آیتم',
                    fileName: 'GodClub-CafeMenu.csv',
                    label: 'منوی کافه',
                    rows: [
                      ['نام آیتم', 'دسته‌بندی', 'قیمت'],
                      ...cafeMenu.map((item) => [item.name, CAFE_CAT_TO_FA[item.category] || item.category, item.price]),
                    ],
                  },
                  {
                    kind: 'scenarios' as const,
                    title: '۳. سناریوها و نقش‌ها',
                    count: toPersianDigits(scenarios.length) + ' سناریو',
                    fileName: 'GodClub-Scenarios.csv',
                    label: 'سناریوها و نقش‌ها',
                    rows: [
                      ['ID', 'Name', 'Description', 'RolesJSON', 'FullJSON'],
                      ...scenarios.map((s) => [s.id, s.name, s.description || '', JSON.stringify(s.roles || []), JSON.stringify(s)]),
                    ],
                  },
                ].map((box) => (
                  <div key={box.title} className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      <span>{box.title}</span>
                      <span className="text-[0.6875rem] font-bold text-slate-500 tabular-nums">{box.count}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => saveCsvToGoogleDrive(box.fileName, box.rows, box.label)}
                        className="min-h-10 px-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>پشتیبان</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCsvFromGoogleDrive((txt) => {
                          try { applyFullCsvImport(box.kind, txt); }
                          catch (e: any) { setAudioStatusMsg(e?.message || 'فایل انتخاب‌شده معتبر نیست.'); }
                        })}
                        className="min-h-10 px-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>بازیابی</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await copyTextToClipboard(toCsvString(box.rows));
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          setAudioStatusMsg('اطلاعات کامل «' + box.label + '» در حافظه کپی شد.');
                        }}
                        className="min-h-10 px-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                        <span>کپی</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const nb = (window as any).GodClubAndroid;
                            const clipText = nb && typeof nb.readClipboardText === 'function'
                              ? nb.readClipboardText()
                              : await navigator.clipboard.readText();
                            if (!clipText || !clipText.trim()) { setAudioStatusMsg('حافظه کلیپ‌بورد خالی است.'); return; }
                            applyFullCsvImport(box.kind, clipText.replace(/^\uFEFF/, ''));
                          } catch (e: any) {
                            setAudioStatusMsg(e?.message || 'متن کپی‌شده در حافظه معتبر نیست.');
                          }
                        }}
                        className="min-h-10 px-1.5 rounded-xl border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5 shrink-0" />
                        <span>پیست</span>
                      </button>
                    </div>
                  </div>
                ))}
              </section>

              {/* نوتیفیکشن عملکرد کلیدها دقیقاً زیر کادرهای بازیابی */}
              {audioStatusMsg && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
                  <span>{audioStatusMsg}</span>
                  <button type="button" onClick={() => setAudioStatusMsg(null)} className="text-[0.6875rem] underline opacity-75 cursor-pointer shrink-0">بستن</button>
                </div>
              )}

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
