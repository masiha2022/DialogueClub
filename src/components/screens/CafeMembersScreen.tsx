import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Star,
  BookmarkPlus,
  Cake,
  Camera,
  Check,
  CheckCheck,
  Coffee,
  Contact,
  Copy,
  Download,
  FileText,
  FileUp,
  Filter,
  GitMerge,
  HelpCircle,
  MessageCircle,
  MessageCircleMore,
  MessageSquare,
  Pencil,
  Phone,
  PhoneOff,
  Plus,
  RotateCcw,
  Search,
  Send,
  Share2,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { MemberLobbyChip } from '../members/MemberLobbyChip';
import { DuplicateMembersHint } from '../members/DuplicateMembersHint';
import { MembersSearchBar } from '../members/MembersSearchBar';
import { MembersDetailedVirtualList } from '../members/MembersDetailedVirtualList';
import { buildPortraitAvatarDataUrl } from '../../data/defaultCafeMembers';
import {
  BaristaMessageMethod,
  CafeMember,
  HomeLobbyPlayer,
  MemberAccountTransaction,
  MemberContactMethod,
  MemberGender,
  MembersViewMode,
  SavedRoster,
} from '../../types/game';
import { compressImageFileToDataUrl } from '../../utils/image';
import {
  buildMergedMemberFromGroup,
  downloadCafeMembersBackup,
  downloadCafeMembersCsv,
  findSimilarMemberGroups,
  MemberMergePlan,
  parseCafeMembersImport,
  serializeCafeMembersBackup,
  serializeCafeMembersCsv,
  serializeCafeMembersReadableText,
} from '../../utils/cafeMembersBackup';
import { triggerHaptic } from '../../utils/haptics';
import { copyTextToClipboard } from '../../utils/mobileClipboard';
import { pickContactsFromDevice } from '../../utils/mobileContacts';
import { readTextFileFromInput } from '../../utils/mobileFiles';
import {
  classifyDeviceError,
  getCapacitorPlugins,
  getNativeAndroidBridge,
  initiatePhoneCall,
} from '../../utils/mobilePermissions';
import {
  canSendDirectSmsInApp,
  sendBatchPersonalizedSms,
  sendGroupBroadcastSms,
} from '../../utils/mobileSms';
import { NativeServices } from '../../services/nativeServices';
import {
  BirthDateFilterValue,
  buildBirthDateString,
  formatBirthDateDisplay,
  formatBirthDateFilterLabel,
  getCurrentIranWeekJalaliDays,
  getJalaliMonthDays,
  getTodayJalaliInIran,
  hasActiveBirthDateFilter,
  isBirthdayTodayInIran,
  JALALI_MONTH_NAMES,
  matchesBirthDateFilter,
  parseBirthDate,
} from '../../utils/jalali';
import {
  buildDirectMessageHref,
  buildMemberContactHref,
  formatTomanPrice,
  generateLocalId,
  getMemberPhones,
  getMemberPrimaryPhone,
  memberHasPhone,
  memberMatchesPhoneQuery,
  normalizePhoneForMatch,
  parsePhoneListInput,
  syncMemberPhoneFields,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/persian';

type MemberFilterTag =
  | 'ready'
  | 'not-ready'
  | 'debtor'
  | 'creditor'
  | 'settled'
  | 'male'
  | 'female'
  | 'has-phone'
  | 'no-phone'
  | 'multi-phone'
  | 'has-birthdate'
  | 'no-birthdate'
  | 'has-notes';

const SMART_MESSAGE_TOKENS = [
  { token: '{نام}', label: 'نام' },
  { token: '{نام_خانوادگی}', label: 'نام خانوادگی' },
  { token: '{نام_کامل}', label: 'نام کامل' },
  { token: '{عنوان}', label: 'عنوان (آقای/خانم)' },
  { token: '{مانده_حساب}', label: 'مانده حساب' },
  { token: '{شماره}', label: 'شماره تماس' },
] as const;

function hasSmartMessageTokens(template: string): boolean {
  return /\{(نام|نام_خانوادگی|نام_کامل|عنوان|مانده_حساب|شماره)\}/.test(template);
}

function renderSmartGroupMessage(
  template: string,
  member: CafeMember,
  phone: string
): string {
  const fullName = member.name.trim();
  const parts = fullName ? fullName.split(/\s+/) : [];
  const firstName = parts[0] ?? '';
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  const titlePrefix =
    member.gender === 'male' ? 'آقای' : member.gender === 'female' ? 'خانم' : '';
  const balance = member.accountBalance ?? 0;
  const balanceLabel =
    balance === 0
      ? 'تسویه'
      : `${formatTomanPrice(Math.abs(balance))} ${balance < 0 ? 'بدهکار' : 'بستانکار'}`;
  const cleanPhone = normalizePhoneForMatch(phone) || phone.trim();

  return template
    .replace(/\{نام_خانوادگی\}/g, lastName)
    .replace(/\{نام_کامل\}/g, fullName)
    .replace(/\{نام\}/g, firstName)
    .replace(/\{عنوان\}/g, titlePrefix)
    .replace(/\{مانده_حساب\}/g, balanceLabel)
    .replace(/\{شماره\}/g, cleanPhone)
    .split('\n')
    .map((line) => line.replace(/ {2,}/g, ' ').trim())
    .join('\n')
    .trim();
}

interface CafeMembersScreenProps {
  members: CafeMember[];
  lobbyPlayers: HomeLobbyPlayer[];
  savedRosters: SavedRoster[];
  hapticEnabled?: boolean;
  memberContactMethod?: MemberContactMethod;
  membersViewMode?: MembersViewMode;
  onMembersViewModeChange?: (mode: MembersViewMode) => void;
  onSettleMemberAccount?: (memberId: string) => void;
  onAddMemberTransaction?: (
    memberId: string,
    tx: {
      type: MemberAccountTransaction['type'];
      amount: number;
      note: string;
    }
  ) => void;
  onAddMember: (
    name: string,
    phone: string,
    alsoAddToLobby: boolean,
    avatarUrl?: string,
    notes?: string,
    gender?: MemberGender,
    birthDate?: string,
    phones?: string[]
  ) => void;
  onImportMembers?: (
    incoming: CafeMember[],
    mode: 'merge' | 'replace'
  ) => { addedCount: number; updatedCount: number; totalCount: number };
  onUpdateMember: (member: CafeMember) => void;
  onDeleteMember: (memberId: string) => void;
  onMergeMembers: (plans: MemberMergePlan[]) => void;
  onToggleLobbyMember: (member: CafeMember) => void;
  onToggleMembersBatch: (membersSubset: CafeMember[], shouldAdd: boolean) => void;
  onAddAllToLobby: () => void;
  onClearLobby: () => void;
  onSaveRoster: (name: string, targetMembers: CafeMember[]) => void;
  onApplyRoster: (roster: SavedRoster, mode: 'replace' | 'add') => number;
  onDeleteRoster: (rosterId: string) => void;
  onBack: () => void;
  onStartScenarioSetup: () => void;
}

export const CafeMembersScreen: React.FC<CafeMembersScreenProps> = ({
  members,
  lobbyPlayers,
  savedRosters,
  hapticEnabled = false,
  memberContactMethod = 'phone',
  membersViewMode,
  onMembersViewModeChange,
  onAddMemberTransaction,
  onSettleMemberAccount,
  onAddMember,
  onImportMembers,
  onUpdateMember,
  onDeleteMember,
  onMergeMembers,
  onToggleLobbyMember,
  onToggleMembersBatch,
  onAddAllToLobby,
  onClearLobby,
  onSaveRoster,
  onApplyRoster,
  onDeleteRoster,
  onBack,
  onStartScenarioSetup,
}) => {
  const [localViewMode, setLocalViewMode] = useState<MembersViewMode>(
    membersViewMode ?? 'detailed'
  );
  const currentViewMode = membersViewMode ?? localViewMode;
  const isMinimalView = currentViewMode === 'minimal';
  const setViewMode = (mode: MembersViewMode) => {
    setLocalViewMode(mode);
    onMembersViewModeChange?.(mode);
    if (mode === 'minimal') {
      setShowFilterMenu(false);
    }
  };

  // Add Member modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [phoneInputs, setPhoneInputs] = useState<string[]>(['']);
  const [genderInput, setGenderInput] = useState<MemberGender | undefined>(undefined);
  const [birthDayInput, setBirthDayInput] = useState('');
  const [birthMonthInput, setBirthMonthInput] = useState('');
  const [birthYearInput, setBirthYearInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [avatarInput, setAvatarInput] = useState<string>('');
  const [addToLobbyOnCreate, setAddToLobbyOnCreate] = useState(true);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);

  // Search, Multi-Filter & Edit Profile modal state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilters, setActiveFilters] = useState<MemberFilterTag[]>([]);
  const [birthDateFilter, setBirthDateFilter] = useState<BirthDateFilterValue>({});
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [editingMember, setEditingMember] = useState<CafeMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhoneInputs, setEditPhoneInputs] = useState<string[]>(['']);
  const [editGender, setEditGender] = useState<MemberGender | undefined>(undefined);
  const [editBirthDay, setEditBirthDay] = useState('');
  const [editBirthMonth, setEditBirthMonth] = useState('');
  const [editBirthYear, setEditBirthYear] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editAvatar, setEditAvatar] = useState<string>('');
  const [editingFallbackIdx, setEditingFallbackIdx] = useState(0);
  const [txAmountInput, setTxAmountInput] = useState('');
  const [txNoteInput, setTxNoteInput] = useState('');
  const [callPickerState, setCallPickerState] = useState<{
    member: CafeMember;
    method: MemberContactMethod;
  } | null>(null);

  // Merge Similar Profiles modal state
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [selectedMergeGroupKeys, setSelectedMergeGroupKeys] = useState<string[]>([]);
  const [primaryMemberIdByGroup, setPrimaryMemberIdByGroup] = useState<Record<string, string>>({});

  // Saved Lists modal state
  const [showSavedListsModal, setShowSavedListsModal] = useState(false);
  const [rosterNameInput, setRosterNameInput] = useState('');
  const [saveListSource, setSaveListSource] = useState<'ready' | 'filtered'>('ready');
  const [backupBanner, setBackupBanner] = useState<string | null>(null);

  // Quick Share / Export / Import Members modal state
  const [showMembersToolsMenu, setShowMembersToolsMenu] = useState(false);
  const [showShareMembersModal, setShowShareMembersModal] = useState(false);
  const [showExportMembersModal, setShowExportMembersModal] = useState(false);
  const [showImportMembersModal, setShowImportMembersModal] = useState(false);
  const [memberScope, setMemberScope] = useState<'all' | 'filtered' | 'ready'>('all');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [importTextInput, setImportTextInput] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState<string | null>(null);

  // Group Message modal state
  const [showGroupSmsModal, setShowGroupSmsModal] = useState(false);
  const [groupMessageMethod, setGroupMessageMethod] = useState<BaristaMessageMethod>('sms');
  const [groupMessageText, setGroupMessageText] = useState(
    'سلام! امشب دورهمی بازی مافیا در کلاب برقراره. برای رزرو صندلی خبر بدید.'
  );
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [groupPhoneByMemberId, setGroupPhoneByMemberId] = useState<Record<string, string>>({});
  const [sentGroupMemberIds, setSentGroupMemberIds] = useState<string[]>([]);
  const [copiedGroupPhones, setCopiedGroupPhones] = useState(false);
  const [copiedGroupText, setCopiedGroupText] = useState(false);
  const [groupSmsFeedback, setGroupSmsFeedback] = useState<string | null>(null);
  const [isSendingGroupSms, setIsSendingGroupSms] = useState(false);
  const [isPickingContacts, setIsPickingContacts] = useState(false);
  const [bulkDeleteMode, setBulkDeleteMode] = useState(false);
  const [bulkDeleteIds, setBulkDeleteIds] = useState<string[]>([]);
  const groupMessageTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const lobbyMemberIds = useMemo(
    () =>
      new Set(
        lobbyPlayers
          .filter((p) => !p.isSeatPlaceholder && p.memberId)
          .map((p) => p.memberId as string)
      ),
    [lobbyPlayers]
  );

  const readyPlayersCount = useMemo(
    () => lobbyPlayers.filter((p) => !p.isSeatPlaceholder).length,
    [lobbyPlayers]
  );

  const readyMembers = useMemo(
    () => members.filter((m) => lobbyMemberIds.has(m.id)),
    [members, lobbyMemberIds]
  );

  const notReadyCount = useMemo(
    () => members.length - readyMembers.length,
    [members.length, readyMembers.length]
  );

  const debtorCount = useMemo(
    () => members.filter((m) => (m.accountBalance ?? 0) < 0).length,
    [members]
  );

  const creditorCount = useMemo(
    () => members.filter((m) => (m.accountBalance ?? 0) > 0).length,
    [members]
  );

  const settledCount = useMemo(
    () => members.filter((m) => (m.accountBalance ?? 0) === 0).length,
    [members]
  );

  const maleCount = useMemo(
    () => members.filter((m) => m.gender === 'male').length,
    [members]
  );

  const femaleCount = useMemo(
    () => members.filter((m) => m.gender === 'female').length,
    [members]
  );

  const allMembersInLobby = useMemo(
    () => members.length > 0 && members.every((m) => lobbyMemberIds.has(m.id)),
    [members, lobbyMemberIds]
  );

  const similarGroups = useMemo(() => findSimilarMemberGroups(members), [members]);

  const membersWithPhone = useMemo(
    () => members.filter((m) => memberHasPhone(m)),
    [members]
  );

  const multiPhoneCount = useMemo(
    () => members.filter((m) => getMemberPhones(m).length > 1).length,
    [members]
  );

  const noPhoneCount = useMemo(
    () => members.length - membersWithPhone.length,
    [members.length, membersWithPhone.length]
  );

  const noBirthDateCount = useMemo(
    () => members.filter((m) => !parseBirthDate(m.birthDate)).length,
    [members]
  );

  const hasBirthDateCount = useMemo(
    () => members.length - noBirthDateCount,
    [members.length, noBirthDateCount]
  );

  const hasNotesCount = useMemo(
    () => members.filter((m) => Boolean(m.notes?.trim())).length,
    [members]
  );

  const [todayJalali, setTodayJalali] = useState(() => getTodayJalaliInIran());

  useEffect(() => {
    const refreshToday = () => setTodayJalali(getTodayJalaliInIran());
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshToday();
      }
    };
    const id = window.setInterval(refreshToday, 60_000);
    window.addEventListener('focus', refreshToday);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', refreshToday);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const currentWeekJalaliDays = useMemo(
    () => getCurrentIranWeekJalaliDays(),
    [todayJalali.year, todayJalali.month, todayJalali.day]
  );

  const jalaliYears = useMemo(() => {
    const years: number[] = [];
    for (let y = todayJalali.year; y >= 1315; y--) {
      years.push(y);
    }
    return years;
  }, [todayJalali.year]);

  const liveEditingMember = useMemo(
    () =>
      editingMember
        ? members.find((m) => m.id === editingMember.id) ?? editingMember
        : null,
    [editingMember, members]
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const wantReady = activeFilters.includes('ready');
    const wantNotReady = activeFilters.includes('not-ready');
    const wantDebtor = activeFilters.includes('debtor');
    const wantCreditor = activeFilters.includes('creditor');
    const wantSettled = activeFilters.includes('settled');
    const wantMale = activeFilters.includes('male');
    const wantFemale = activeFilters.includes('female');
    const wantNoPhone = activeFilters.includes('no-phone');
    const wantHasPhone = activeFilters.includes('has-phone');
    const wantMultiPhone = activeFilters.includes('multi-phone');
    const wantNoBirthDate = activeFilters.includes('no-birthdate');
    const wantHasBirthDate = activeFilters.includes('has-birthdate');
    const wantHasNotes = activeFilters.includes('has-notes');

    const filtered = members.filter((m) => {
      const isInLobby = lobbyMemberIds.has(m.id);
      if (wantReady && !isInLobby) return false;
      if (wantNotReady && isInLobby) return false;

      const balance = m.accountBalance ?? 0;
      if (wantDebtor && balance >= 0) return false;
      if (wantCreditor && balance <= 0) return false;
      if (wantSettled && balance !== 0) return false;

      if (wantMale && m.gender !== 'male') return false;
      if (wantFemale && m.gender !== 'female') return false;

      const hasPhone = memberHasPhone(m);
      const phoneCount = getMemberPhones(m).length;
      if (wantHasPhone && !hasPhone) return false;
      if (wantNoPhone && hasPhone) return false;
      if (wantMultiPhone && phoneCount <= 1) return false;

      const hasBirthDate = Boolean(parseBirthDate(m.birthDate));
      if (wantNoBirthDate && hasBirthDate) return false;
      if (wantHasBirthDate && !hasBirthDate) return false;

      if (wantHasNotes && !m.notes?.trim()) return false;

      if (
        !matchesBirthDateFilter(
          m.birthDate,
          birthDateFilter,
          todayJalali,
          currentWeekJalaliDays
        )
      ) {
        return false;
      }
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || memberMatchesPhoneQuery(m, q);
    });

    // نام‌های پرتکرار را به انتهای لیست ببر
    const nameCount = new Map<string, number>();
    for (const m of filtered) {
      const key = m.name.trim().toLowerCase();
      nameCount.set(key, (nameCount.get(key) ?? 0) + 1);
    }
    return [...filtered].sort((a, b) => {
      const ca = nameCount.get(a.name.trim().toLowerCase()) ?? 1;
      const cb = nameCount.get(b.name.trim().toLowerCase()) ?? 1;
      if (ca !== cb) return ca - cb; // rarer names first, frequent at bottom
      return a.name.localeCompare(b.name, 'fa');
    });
  }, [
    members,
    activeFilters,
    birthDateFilter,
    todayJalali,
    currentWeekJalaliDays,
    lobbyMemberIds,
    searchQuery,
  ]);

  const filterOptions = useMemo(
    () =>
      [
        { key: 'ready', label: 'آماده', count: readyMembers.length },
        { key: 'not-ready', label: 'غایب', count: notReadyCount },
        { key: 'debtor', label: 'بدهکار', count: debtorCount },
        { key: 'creditor', label: 'بستانکار', count: creditorCount },
        { key: 'settled', label: 'تسویه', count: settledCount },
        { key: 'male', label: 'آقا', count: maleCount },
        { key: 'female', label: 'خانم', count: femaleCount },
        { key: 'has-phone', label: 'شماره‌دار', count: membersWithPhone.length },
        { key: 'multi-phone', label: 'چندشماره', count: multiPhoneCount },
        { key: 'no-phone', label: 'بی‌شماره', count: noPhoneCount },
        { key: 'has-birthdate', label: 'دارای تولد', count: hasBirthDateCount },
        { key: 'no-birthdate', label: 'بی‌تولد', count: noBirthDateCount },
        { key: 'has-notes', label: 'یادداشت‌دار', count: hasNotesCount },
      ] as const,
    [
      readyMembers.length,
      notReadyCount,
      debtorCount,
      creditorCount,
      settledCount,
      maleCount,
      femaleCount,
      membersWithPhone.length,
      multiPhoneCount,
      noPhoneCount,
      hasBirthDateCount,
      noBirthDateCount,
      hasNotesCount,
    ]
  );

  const filterGroups = useMemo(
    () =>
      [
        {
          id: 'presence',
          options: [
            { key: 'ready' as MemberFilterTag, label: 'آماده', count: readyMembers.length },
            { key: 'not-ready' as MemberFilterTag, label: 'غایب', count: notReadyCount },
          ],
        },
        {
          id: 'balance',
          options: [
            { key: 'debtor' as MemberFilterTag, label: 'بدهکار', count: debtorCount },
            { key: 'creditor' as MemberFilterTag, label: 'بستانکار', count: creditorCount },
            { key: 'settled' as MemberFilterTag, label: 'تسویه', count: settledCount },
          ],
        },
        {
          id: 'gender',
          options: [
            { key: 'male' as MemberFilterTag, label: 'آقا', count: maleCount },
            { key: 'female' as MemberFilterTag, label: 'خانم', count: femaleCount },
          ],
        },
        {
          id: 'phone',
          options: [
            { key: 'has-phone' as MemberFilterTag, label: 'شماره‌دار', count: membersWithPhone.length },
            { key: 'multi-phone' as MemberFilterTag, label: 'چندشماره', count: multiPhoneCount },
            { key: 'no-phone' as MemberFilterTag, label: 'بی‌شماره', count: noPhoneCount },
          ],
        },
        {
          id: 'birthdate',
          options: [
            { key: 'has-birthdate' as MemberFilterTag, label: 'دارای تولد', count: hasBirthDateCount },
            { key: 'no-birthdate' as MemberFilterTag, label: 'بی‌تولد', count: noBirthDateCount },
          ],
        },
      ] as const,
    [
      readyMembers.length,
      notReadyCount,
      debtorCount,
      creditorCount,
      settledCount,
      maleCount,
      femaleCount,
      membersWithPhone.length,
      multiPhoneCount,
      noPhoneCount,
      hasBirthDateCount,
      noBirthDateCount,
    ]
  );

  const toggleFilterTag = (tag: MemberFilterTag) => {
    triggerHaptic('tap', hapticEnabled);
    const conflictGroups: readonly (readonly MemberFilterTag[])[] = [
      ['ready', 'not-ready'],
      ['debtor', 'creditor', 'settled'],
      ['male', 'female'],
      ['has-phone', 'multi-phone', 'no-phone'],
      ['has-birthdate', 'no-birthdate'],
    ];
    const conflictingTags =
      conflictGroups.find((group) => group.includes(tag)) ?? [];

    setActiveFilters((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      const next = [
        ...prev.filter((t) => !conflictingTags.includes(t)),
        tag,
      ];
      if (tag === 'no-birthdate') {
        setBirthDateFilter({});
      }
      return next;
    });
  };

  const hasBirthdayFilter = hasActiveBirthDateFilter(birthDateFilter);
  const hasAnyListFilter = activeFilters.length > 0 || hasBirthdayFilter;
  const isFilterActive = hasAnyListFilter || Boolean(searchQuery.trim());
  const allVisibleInLobby = useMemo(
    () =>
      filteredMembers.length > 0 &&
      filteredMembers.every((m) => lobbyMemberIds.has(m.id)),
    [filteredMembers, lobbyMemberIds]
  );

  const filteredMembersWithPhone = useMemo(
    () => filteredMembers.filter((m) => memberHasPhone(m)),
    [filteredMembers]
  );

  const readyMembersWithPhone = useMemo(
    () => readyMembers.filter((m) => memberHasPhone(m)),
    [readyMembers]
  );

  const groupEligibleMembers = useMemo(
    () =>
      readyMembers.length > 0
        ? readyMembersWithPhone
        : isFilterActive
        ? filteredMembersWithPhone
        : [],
    [readyMembers.length, readyMembersWithPhone, isFilterActive, filteredMembersWithPhone]
  );

  const getSelectedGroupPhone = (member: CafeMember): string => {
    const all = getMemberPhones(member);
    const chosen = groupPhoneByMemberId[member.id];
    if (chosen && all.includes(chosen)) return chosen;
    return all[0] ?? '';
  };

  const selectedGroupPhones = useMemo(() => {
    const selectedSet = new Set(selectedGroupMemberIds);
    const seen = new Set<string>();
    const phones: string[] = [];
    for (const member of groupEligibleMembers) {
      if (!selectedSet.has(member.id)) continue;
      const chosenRaw = groupPhoneByMemberId[member.id];
      const all = getMemberPhones(member);
      const targetRaw = chosenRaw && all.includes(chosenRaw) ? chosenRaw : all[0] ?? '';
      const cleanPhone = normalizePhoneForMatch(targetRaw);
      if (cleanPhone && !seen.has(cleanPhone)) {
        seen.add(cleanPhone);
        phones.push(cleanPhone);
      }
    }
    return phones;
  }, [groupEligibleMembers, selectedGroupMemberIds, groupPhoneByMemberId]);

  const messageUsesSmartTokens = useMemo(
    () => hasSmartMessageTokens(groupMessageText),
    [groupMessageText]
  );

  const selectedGroupRecipients = useMemo(() => {
    const selectedSet = new Set(selectedGroupMemberIds);
    return groupEligibleMembers
      .filter((member) => selectedSet.has(member.id))
      .map((member) => {
        const chosenRaw = groupPhoneByMemberId[member.id];
        const all = getMemberPhones(member);
        const targetRaw = chosenRaw && all.includes(chosenRaw) ? chosenRaw : all[0] ?? '';
        const cleanPhone = normalizePhoneForMatch(targetRaw) || targetRaw.trim();
        return { member, phone: cleanPhone };
      })
      .filter((item) => Boolean(item.phone));
  }, [groupEligibleMembers, selectedGroupMemberIds, groupPhoneByMemberId]);

  const sentGroupSet = useMemo(() => new Set(sentGroupMemberIds), [sentGroupMemberIds]);

  const nextUnsentGroupRecipient = useMemo(
    () => selectedGroupRecipients.find((item) => !sentGroupSet.has(item.member.id)) ?? null,
    [selectedGroupRecipients, sentGroupSet]
  );

  const smartPreviewSample = useMemo(() => {
    if (!messageUsesSmartTokens || !groupMessageText.trim()) return null;
    const sample = nextUnsentGroupRecipient ?? selectedGroupRecipients[0] ?? null;
    if (!sample) return null;
    return {
      name: sample.member.name,
      text: renderSmartGroupMessage(groupMessageText, sample.member, sample.phone),
    };
  }, [messageUsesSmartTokens, groupMessageText, nextUnsentGroupRecipient, selectedGroupRecipients]);

  const insertSmartToken = (token: string) => {
    triggerHaptic('tap', hapticEnabled);
    const el = groupMessageTextareaRef.current;
    if (!el) {
      setGroupMessageText((prev) =>
        prev ? `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${token}` : token
      );
      return;
    }
    const start = el.selectionStart ?? groupMessageText.length;
    const end = el.selectionEnd ?? start;
    const before = groupMessageText.slice(0, start);
    const after = groupMessageText.slice(end);
    const needsLeadSpace = before.length > 0 && !/[\s\n]$/.test(before);
    const needsTrailSpace = after.length > 0 && !/^[\s\n.,،!؟?]/.test(after);
    const inserted = `${needsLeadSpace ? ' ' : ''}${token}${needsTrailSpace ? ' ' : ''}`;
    const nextValue = `${before}${inserted}${after}`;
    setGroupMessageText(nextValue);
    const nextCursor = start + inserted.length;
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleSendGroupSmsAction = async () => {
    if (selectedGroupPhones.length === 0 || isSendingGroupSms) return;
    triggerHaptic('confirm', hapticEnabled);
    setIsSendingGroupSms(true);
    setGroupSmsFeedback(null);
    try {
      // این بخش برای Capacitor آماده شده: مسیر دوگانه ارسال پیامک گروهی (مستقیم اندروید یا Composer)
      const result = messageUsesSmartTokens
        ? await NativeServices.sms.sendBatchAndroid(
            selectedGroupRecipients.map((item) => ({
              id: item.member.id,
              label: item.member.name,
              phone: item.phone,
              message: renderSmartGroupMessage(groupMessageText, item.member, item.phone),
            }))
          )
        : await NativeServices.sms.dispatch({
            phones: selectedGroupPhones,
            message: groupMessageText,
          });
      if (!result.ok) {
        setGroupSmsFeedback(result.errorMessage || 'ارسال پیامک گروهی انجام نشد.');
      } else if (result.mode !== 'intent-fallback') {
        setGroupSmsFeedback(
          `پیامک گروهی مستقیماً برای ${toPersianDigits(result.sentCount)} عضو ارسال شد.`
        );
      }
    } finally {
      setIsSendingGroupSms(false);
    }
  };

  const handleImportFromPhonebook = async () => {
    if (isPickingContacts) return;
    triggerHaptic('tap', hapticEnabled);
    setIsPickingContacts(true);
    try {
      const picked = await pickContactsFromDevice();
      if (!picked.ok || picked.contacts.length === 0) {
        if (picked.message) setBackupBanner(picked.message);
        return;
      }
      if (onImportMembers) {
        const incoming: CafeMember[] = picked.contacts.map((contact, idx) => {
          const synced = syncMemberPhoneFields(contact.phones);
          return {
            id: generateLocalId('member'),
            name: contact.name,
            phone: synced.phone,
            phones: synced.phones,
            avatarUrl: buildPortraitAvatarDataUrl(members.length + idx),
            createdAt: Date.now(),
          };
        });
        const summary = onImportMembers(incoming, 'merge');
        triggerHaptic('confirm', hapticEnabled);
        setBackupBanner(
          `دفترتلفن: ${toPersianDigits(summary.addedCount)} عضو جدید افزوده و ${toPersianDigits(summary.updatedCount)} عضو به‌روزرسانی شد.`
        );
      } else {
        const first = picked.contacts[0];
        setNameInput(first.name);
        setPhoneInputs(first.phones.length > 0 ? first.phones : ['']);
        setShowAddModal(true);
      }
    } finally {
      setIsPickingContacts(false);
    }
  };

  const handleFillNewMemberFromPhonebook = async () => {
    if (isPickingContacts) return;
    triggerHaptic('tap', hapticEnabled);
    setIsPickingContacts(true);
    try {
      const picked = await pickContactsFromDevice();
      if (!picked.ok || picked.contacts.length === 0) {
        if (picked.message) setBackupBanner(picked.message);
        return;
      }
      const first = picked.contacts[0];
      if (!nameInput.trim() && first.name) {
        setNameInput(first.name);
      }
      if (first.phones.length > 0) {
        setPhoneInputs(first.phones);
      }
      triggerHaptic('confirm', hapticEnabled);
    } finally {
      setIsPickingContacts(false);
    }
  };

  const previewNewAvatar = avatarInput || buildPortraitAvatarDataUrl(members.length);

  const markGroupMemberSent = (memberId: string) => {
    triggerHaptic('confirm', hapticEnabled);
    if (groupMessageMethod === 'bale' && groupMessageText.trim()) {
      const target = selectedGroupRecipients.find((item) => item.member.id === memberId);
      const resolved = target
        ? renderSmartGroupMessage(groupMessageText, target.member, target.phone)
        : groupMessageText.trim();
      void copyTextToClipboard(resolved);
    }
    setSentGroupMemberIds((prev) => (prev.includes(memberId) ? prev : [...prev, memberId]));
  };

  const openGroupSmsModal = () => {
    if (groupEligibleMembers.length === 0) return;
    triggerHaptic('tap', hapticEnabled);
    setSelectedGroupMemberIds(groupEligibleMembers.map((m) => m.id));
    setGroupPhoneByMemberId({});
    setSentGroupMemberIds([]);
    setGroupMessageMethod(
      memberContactMethod === 'bale' ||
        memberContactMethod === 'telegram' ||
        memberContactMethod === 'whatsapp'
        ? memberContactMethod
        : 'sms'
    );
    setCopiedGroupPhones(false);
    setCopiedGroupText(false);
    setGroupSmsFeedback(null);
    setShowGroupSmsModal(true);
  };

  const toggleGroupMember = (memberId: string) => {
    triggerHaptic('tap', hapticEnabled);
    setSelectedGroupMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleCopyGroupText = async (value: string, kind: 'phones' | 'text') => {
    if (!value) return;
    const res = await copyTextToClipboard(value);
    if (!res.ok) {
      setGroupSmsFeedback(res.errorMessage || 'امکان کپی متن در این مرورگر وجود ندارد.');
      return;
    }
    triggerHaptic('confirm', hapticEnabled);
    if (kind === 'phones') {
      setCopiedGroupPhones(true);
      window.setTimeout(() => setCopiedGroupPhones(false), 2000);
    } else {
      setCopiedGroupText(true);
      window.setTimeout(() => setCopiedGroupText(false), 2000);
    }
  };

  const handleOpenAddModal = () => {
    triggerHaptic('tap', hapticEnabled);
    setNameInput('');
    setPhoneInputs(['']);
    setGenderInput(undefined);
    setBirthDayInput('');
    setBirthMonthInput('');
    setBirthYearInput('');
    setNotesInput('');
    setAvatarInput('');
    setAddToLobbyOnCreate(true);
    setShowAddModal(true);
  };

  const handleOpenSavedListsModal = () => {
    triggerHaptic('tap', hapticEnabled);
    setRosterNameInput('');
    setSaveListSource(readyMembers.length > 0 ? 'ready' : 'filtered');
    setShowSavedListsModal(true);
  };

  const handleOpenMergeModal = () => {
    triggerHaptic('tap', hapticEnabled);
    setSelectedMergeGroupKeys(similarGroups.map((g) => g.key));
    const initialPrimary: Record<string, string> = {};
    for (const g of similarGroups) {
      initialPrimary[g.key] = g.members[0].id;
    }
    setPrimaryMemberIdByGroup(initialPrimary);
    setShowMergeModal(true);
  };

  const handleConfirmMergeGroups = (targetKeys: string[]) => {
    const targetSet = new Set(targetKeys);
    const plans: MemberMergePlan[] = [];
    let removedTotal = 0;

    for (const group of similarGroups) {
      if (!targetSet.has(group.key) || group.members.length < 2) continue;
      const primaryId = primaryMemberIdByGroup[group.key] ?? group.members[0].id;
      const mergedMember = buildMergedMemberFromGroup(group.members, primaryId);
      const removeIds = group.members
        .map((m) => m.id)
        .filter((id) => id !== mergedMember.id);
      if (removeIds.length > 0) {
        plans.push({
          keepId: mergedMember.id,
          removeIds,
          mergedMember,
        });
        removedTotal += removeIds.length;
      }
    }

    if (plans.length === 0) return;
    triggerHaptic('confirm', hapticEnabled);
    onMergeMembers(plans);
    setSelectedMergeGroupKeys((prev) => prev.filter((k) => !targetSet.has(k)));
    if (plans.length >= similarGroups.length || targetKeys.length >= similarGroups.length) {
      setShowMergeModal(false);
    }
    setBackupBanner(
      `${toPersianDigits(removedTotal)} پروفایل تکراری در ${toPersianDigits(plans.length)} گروه با موفقیت ادغام شد.`
    );
  };

  const scopedMembers = useMemo(() => {
    if (memberScope === 'filtered' && isFilterActive) return filteredMembers;
    if (memberScope === 'ready' && readyMembers.length > 0) return readyMembers;
    return members;
  }, [memberScope, isFilterActive, filteredMembers, readyMembers, members]);

  const parsedImportSummary = useMemo(() => {
    const trimmed = importTextInput.trim();
    if (!trimmed) return { count: 0, error: null as string | null };
    try {
      const list = parseCafeMembersImport(trimmed);
      return { count: list.length, error: null as string | null };
    } catch (err) {
      return {
        count: 0,
        error: err instanceof Error ? err.message : 'فرمت متن واردشده معتبر نیست.',
      };
    }
  }, [importTextInput]);

  const openShareMembersModal = () => {
    triggerHaptic('tap', hapticEnabled);
    setMemberScope(isFilterActive && filteredMembers.length > 0 ? 'filtered' : 'all');
    setShareFeedback(null);
    setShowShareMembersModal(true);
  };

  const openExportMembersModal = () => {
    triggerHaptic('tap', hapticEnabled);
    setMemberScope(isFilterActive && filteredMembers.length > 0 ? 'filtered' : 'all');
    setExportFeedback(null);
    setShowExportMembersModal(true);
  };

  const openImportMembersModal = () => {
    triggerHaptic('tap', hapticEnabled);
    setImportTextInput('');
    setImportMode('merge');
    setImportError(null);
    setShowImportMembersModal(true);
  };

  const handleShareMembersReadable = async () => {
    if (scopedMembers.length === 0) return;
    triggerHaptic('tap', hapticEnabled);
    setShareFeedback(null);
    const text = serializeCafeMembersReadableText(scopedMembers, 'لیست اعضای GodClub');

    const plugins = getCapacitorPlugins();
    if (plugins?.Share?.share) {
      try {
        await plugins.Share.share({
          title: 'لیست اعضای GodClub',
          text,
          dialogTitle: 'اشتراک‌گذاری لیست اعضا',
        });
        triggerHaptic('confirm', hapticEnabled);
        return;
      } catch (err) {
        const classified = classifyDeviceError(err, 'اشتراک‌گذاری');
        if (classified.code === 'cancelled') return;
      }
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'لیست اعضای GodClub',
          text,
        });
        triggerHaptic('confirm', hapticEnabled);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    const copied = await copyTextToClipboard(text);
    if (copied.ok) {
      triggerHaptic('confirm', hapticEnabled);
      setShareFeedback('متن لیست کپی شد؛ می‌توانید در واتساپ، تلگرام یا بله پیست کنید.');
    } else {
      setShareFeedback(copied.errorMessage || 'امکان اشتراک یا کپی در این مرورگر وجود ندارد.');
    }
  };

  const handleCopyMembersReadable = async () => {
    if (scopedMembers.length === 0) return;
    const text = serializeCafeMembersReadableText(scopedMembers, 'لیست اعضای GodClub');
    const copied = await copyTextToClipboard(text);
    if (copied.ok) {
      triggerHaptic('confirm', hapticEnabled);
      setShareFeedback(`متن ${toPersianDigits(scopedMembers.length)} عضو کپی شد.`);
    } else {
      setShareFeedback(copied.errorMessage || 'امکان کپی متن وجود ندارد.');
    }
  };

  const handleShareMembersJsonFile = async () => {
    if (scopedMembers.length === 0) return;
    triggerHaptic('confirm', hapticEnabled);
    const res = await downloadCafeMembersBackup(scopedMembers);
    if (res.ok) {
      setShareFeedback(
        res.mode === 'capacitor-filesystem'
          ? 'فایل لیست آماده ارسال یا ذخیره شد.'
          : 'فایل JSON ذخیره شد؛ می‌توانید از فایل‌ها به اشتراک بگذارید.'
      );
    } else {
      setShareFeedback(res.errorMessage || 'ذخیره یا ارسال فایل ناموفق بود.');
    }
  };

  const handleExportMembersJson = async () => {
    if (scopedMembers.length === 0) return;
    triggerHaptic('confirm', hapticEnabled);
    const res = await downloadCafeMembersBackup(scopedMembers);
    if (res.ok) {
      setExportFeedback(`فایل JSON برای ${toPersianDigits(scopedMembers.length)} عضو ذخیره شد.`);
    } else {
      setExportFeedback(res.errorMessage || 'ذخیره فایل JSON انجام نشد.');
    }
  };

  const handleExportMembersCsv = async () => {
    if (scopedMembers.length === 0) return;
    triggerHaptic('confirm', hapticEnabled);
    const res = await downloadCafeMembersCsv(scopedMembers);
    if (res.ok) {
      setExportFeedback(`فایل CSV (اکسل) برای ${toPersianDigits(scopedMembers.length)} عضو ذخیره شد.`);
    } else {
      setExportFeedback(res.errorMessage || 'ذخیره فایل CSV انجام نشد.');
    }
  };

  const handleCopyMembersData = async (format: 'json' | 'csv') => {
    if (scopedMembers.length === 0) return;
    const payload =
      format === 'json'
        ? serializeCafeMembersBackup(scopedMembers)
        : serializeCafeMembersCsv(scopedMembers);
    const copied = await copyTextToClipboard(payload);
    if (copied.ok) {
      triggerHaptic('confirm', hapticEnabled);
      setExportFeedback(
        format === 'json' ? 'کد JSON اعضا کپی شد.' : 'متن CSV اعضا کپی شد.'
      );
    } else {
      setExportFeedback(copied.errorMessage || 'امکان کپی در کلیپ‌بورد وجود ندارد.');
    }
  };

  const handleImportMembersFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await readTextFileFromInput(file);
    if (!res.ok) {
      setImportError(res.errorMessage || 'خواندن فایل ناموفق بود.');
      return;
    }
    setImportTextInput(res.content);
    setImportError(null);
    triggerHaptic('tap', hapticEnabled);
  };

  const handleConfirmImportMembers = () => {
    if (!onImportMembers) return;
    setImportError(null);
    try {
      const parsed = parseCafeMembersImport(importTextInput);
      const summary = onImportMembers(parsed, importMode);
      triggerHaptic('confirm', hapticEnabled);
      setShowImportMembersModal(false);
      setImportTextInput('');
      setBackupBanner(
        importMode === 'replace'
          ? `لیست اعضا با ${toPersianDigits(summary.totalCount)} عضو جدید جایگزین شد.`
          : `ایمپورت و ادغام: ${toPersianDigits(summary.addedCount)} عضو جدید افزوده و ${toPersianDigits(summary.updatedCount)} عضو به‌روزرسانی شد (جمع: ${toPersianDigits(summary.totalCount)} نفر).`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'ورود اطلاعات با خطا مواجه شد.'
      );
    }
  };

  const handleSaveCurrentRoster = (e: React.FormEvent) => {
    e.preventDefault();
    const targetMembers =
      saveListSource === 'ready' ? readyMembers : filteredMembers;
    const cleanName = rosterNameInput.trim();
    if (!cleanName || targetMembers.length === 0) return;
    triggerHaptic('confirm', hapticEnabled);
    onSaveRoster(cleanName, targetMembers);
    setRosterNameInput('');
    setBackupBanner(
      `لیست «${cleanName}» با ${toPersianDigits(targetMembers.length)} نفر ذخیره شد.`
    );
  };

  const handlePhotoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, 240, 0.82);
      onResult(compressed);
    } catch {
      // ignore invalid image
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleSubmitNewMember = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const syncedPhones = syncMemberPhoneFields(phoneInputs);
    const cleanNotes = notesInput.trim();
    if (!cleanName) return;
    const birthDate = buildBirthDateString(
      birthMonthInput ? Number(birthMonthInput) : undefined,
      birthDayInput ? Number(birthDayInput) : undefined,
      birthYearInput ? Number(birthYearInput) : undefined
    );
    triggerHaptic('confirm', hapticEnabled);
    onAddMember(
      cleanName,
      syncedPhones.phone,
      addToLobbyOnCreate,
      avatarInput || buildPortraitAvatarDataUrl(members.length),
      cleanNotes || undefined,
      genderInput,
      birthDate,
      syncedPhones.phones
    );
    setNameInput('');
    setPhoneInputs(['']);
    setGenderInput(undefined);
    setBirthDayInput('');
    setBirthMonthInput('');
    setBirthYearInput('');
    setNotesInput('');
    setAvatarInput('');
    setShowAddModal(false);
  };

  const formatTxTime = (timestamp: number): string => {
    try {
      return new Intl.DateTimeFormat('fa-IR', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(timestamp));
    } catch {
      return '';
    }
  };

  const openEditProfile = (member: CafeMember, fallbackIndex: number) => {
    triggerHaptic('tap', hapticEnabled);
    setEditingMember(member);
    setEditingFallbackIdx(fallbackIndex);
    setEditName(member.name);
    const memberPhones = getMemberPhones(member);
    setEditPhoneInputs(memberPhones.length > 0 ? memberPhones : ['']);
    setEditGender(member.gender);
    const parsedBirth = parseBirthDate(member.birthDate);
    setEditBirthDay(parsedBirth ? String(parsedBirth.day) : '');
    setEditBirthMonth(parsedBirth ? String(parsedBirth.month) : '');
    setEditBirthYear(parsedBirth?.year ? String(parsedBirth.year) : '');
    setEditNotes(member.notes ?? '');
    setEditAvatar(member.avatarUrl || buildPortraitAvatarDataUrl(fallbackIndex));
    setTxAmountInput('');
    setTxNoteInput('');
  };

  const handleSaveEditProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const baseMember = liveEditingMember;
    if (!baseMember) return;
    const cleanName = editName.trim();
    if (!cleanName) return;
    const syncedPhones = syncMemberPhoneFields(editPhoneInputs);
    const birthDate = buildBirthDateString(
      editBirthMonth ? Number(editBirthMonth) : undefined,
      editBirthDay ? Number(editBirthDay) : undefined,
      editBirthYear ? Number(editBirthYear) : undefined
    );
    triggerHaptic('confirm', hapticEnabled);
    onUpdateMember({
      ...baseMember,
      name: cleanName,
      phone: syncedPhones.phone,
      phones: syncedPhones.phones,
      gender: editGender,
      birthDate,
      notes: editNotes.trim() || undefined,
      avatarUrl: editAvatar || baseMember.avatarUrl,
    });
    setEditingMember(null);
  };

  const handleDeleteFromEdit = () => {
    if (!liveEditingMember) return;
    triggerHaptic('tap', hapticEnabled);
    onDeleteMember(liveEditingMember.id);
    setEditingMember(null);
  };

  return (
    <div
      className="relative z-10 min-h-dvh w-full overflow-x-hidden flex flex-col bg-transparent text-slate-900 dark:text-slate-100 transition-colors"
      style={{ paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom))' }}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-white/85 dark:bg-[#0A0908]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-3 sm:px-6">
        <div className="w-full max-w-4xl mx-auto h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onBack();
              }}
              className="min-h-10 min-w-10 sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="بازگشت به صفحه اصلی"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 min-w-0">
              <Coffee className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600 dark:text-amber-400 shrink-0 hidden sm:block" />
              <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                کافه و اعضا
              </h1>
              <span className="text-[0.6875rem] sm:text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                ({toPersianDigits(members.length)})
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Minimal vs Specialized View Mode Toggle */}
            <div
              role="group"
              aria-label="حالت نمایش اعضا"
              className="inline-flex items-center p-0.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714]"
            >
              <button
                type="button"
                aria-pressed={isMinimalView}
                onClick={() => {
                  triggerHaptic('tap', hapticEnabled);
                  setViewMode('minimal');
                }}
                className={`min-h-8 px-2 sm:px-2.5 rounded-lg text-[0.6875rem] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                  isMinimalView
                    ? 'bg-amber-500 text-slate-950 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                مینیمال
              </button>
              <button
                type="button"
                aria-pressed={!isMinimalView}
                onClick={() => {
                  triggerHaptic('tap', hapticEnabled);
                  setViewMode('detailed');
                }}
                className={`min-h-8 px-2 sm:px-2.5 rounded-lg text-[0.6875rem] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                  !isMinimalView
                    ? 'bg-amber-500 text-slate-950 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                تخصصی
              </button>
            </div>

            {/* Filter Dropdown Button */}
            <button
              type="button"
              disabled={members.length === 0}
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                setShowFilterMenu((prev) => !prev);
              }}
              className={`relative w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 ${
                hasAnyListFilter || showFilterMenu
                  ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-300'
                  : 'border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
              }`}
              aria-label="فیلتر نمایش اعضا"
              aria-expanded={showFilterMenu}
              title="فیلتر نمایش اعضا"
            >
              <Filter className="w-4 h-4" />
              {hasAnyListFilter && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-500" />
              )}
            </button>

            {!isMinimalView && (
              <>

                {/* Group SMS Button (Restricted to Selected Members) */}
                <button
                  type="button"
                  onClick={openGroupSmsModal}
                  disabled={groupEligibleMembers.length === 0}
                  className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-blue-500/35 bg-blue-500/12 hover:bg-blue-500/20 disabled:opacity-45 text-blue-700 dark:text-blue-300 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                  aria-label="ارسال پیام گروهی برای اعضای انتخاب‌شده"
                  title={
                    groupEligibleMembers.length === 0
                      ? 'ابتدا اعضا را انتخاب یا فیلتر کنید'
                      : 'ارسال پیام گروهی برای اعضای انتخاب‌شده'
                  }
                >
                  <MessageSquare className="w-4 h-4" />
                </button>

                {/* Select All / Toggle Visible Members Button */}
                <button
                  type="button"
                  aria-pressed={isFilterActive ? allVisibleInLobby : allMembersInLobby}
                  disabled={filteredMembers.length === 0}
                  onClick={() => {
                    triggerHaptic('confirm', hapticEnabled);
                    if (isFilterActive) {
                      onToggleMembersBatch(filteredMembers, !allVisibleInLobby);
                    } else if (allMembersInLobby) {
                      onClearLobby();
                    } else {
                      onAddAllToLobby();
                    }
                  }}
                  className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors shrink-0 ${
                    (isFilterActive ? allVisibleInLobby : allMembersInLobby)
                      ? 'border-emerald-500 bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                      : 'border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  }`}
                  aria-label={
                    (isFilterActive ? allVisibleInLobby : allMembersInLobby)
                      ? 'لغو انتخاب بازیکنان نمایش‌داده‌شده'
                      : 'انتخاب همه بازیکنان نمایش‌داده‌شده'
                  }
                  title={
                    (isFilterActive ? allVisibleInLobby : allMembersInLobby)
                      ? 'لغو انتخاب همه'
                      : 'انتخاب همه'
                  }
                >
                  <CheckCheck className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.3} />
                </button>

                {/* Add New Member Button */}
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="w-10 h-9 sm:w-11 sm:h-10 flex items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs transition-colors cursor-pointer shrink-0"
                  aria-label="افزودن عضو جدید"
                  title="افزودن عضو جدید"
                >
                  <Plus className="w-5 h-5" strokeWidth={2.5} />
                </button>
              </>
            )}

            {showFilterMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowFilterMenu(false)}
                />
                <div className="absolute left-0 top-full mt-2 z-50 w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#141210] p-2.5 shadow-2xl space-y-2">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="text-[0.6875rem] font-extrabold text-slate-800 dark:text-slate-100">
                      فیلتر نمایش (تک‌حالته در هر بخش)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        setActiveFilters([]);
                        setBirthDateFilter({});
                      }}
                      className={`text-[0.6875rem] font-bold cursor-pointer ${
                        hasAnyListFilter
                          ? 'text-amber-600 dark:text-amber-400 hover:underline'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {hasAnyListFilter ? 'حذف فیلتر' : `همه (${toPersianDigits(members.length)})`}
                    </button>
                  </div>

                  {/* Mutually-exclusive single-state segmented controls per category */}
                  <div className="space-y-1.5">
                    {filterGroups.map((group) => (
                      <div
                        key={group.id}
                        role="radiogroup"
                        className={`grid gap-0.5 p-0.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] ${
                          group.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                        }`}
                      >
                        {group.options.map((opt) => {
                          const active = activeFilters.includes(opt.key);
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => toggleFilterTag(opt.key)}
                              className={`min-h-7 px-1.5 rounded-lg text-[0.6875rem] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors tabular-nums whitespace-nowrap ${
                                active
                                  ? 'bg-amber-500 text-slate-950 font-extrabold shadow-2xs'
                                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              <span
                                className={`text-[0.625rem] ${
                                  active
                                    ? 'text-slate-900/75'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {toPersianDigits(opt.count)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ))}

                    <button
                      type="button"
                      aria-pressed={activeFilters.includes('has-notes')}
                      onClick={() => toggleFilterTag('has-notes')}
                      className={`w-full min-h-7 px-2 rounded-xl text-[0.6875rem] font-bold inline-flex items-center justify-between cursor-pointer transition-colors tabular-nums ${
                        activeFilters.includes('has-notes')
                          ? 'bg-amber-500 text-slate-950 font-extrabold'
                          : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/12'
                      }`}
                    >
                      <span>فقط دارای یادداشت</span>
                      <span
                        className={`text-[0.625rem] ${
                          activeFilters.includes('has-notes')
                            ? 'text-slate-900/75'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {toPersianDigits(hasNotesCount)}
                      </span>
                    </button>
                  </div>

                  {/* Minimal Birth Date Filter */}
                  <div className="pt-2 border-t border-slate-200/80 dark:border-white/8 space-y-1.5">
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        aria-pressed={birthDateFilter.preset === 'today'}
                        onClick={() => {
                          triggerHaptic('tap', hapticEnabled);
                          setActiveFilters((prev) =>
                            prev.filter((t) => t !== 'no-birthdate')
                          );
                          setBirthDateFilter((prev) =>
                            prev.preset === 'today' ? {} : { preset: 'today' }
                          );
                        }}
                        className={`min-h-7 px-1.5 rounded-lg text-[0.6875rem] font-bold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap ${
                          birthDateFilter.preset === 'today'
                            ? 'bg-amber-500 text-slate-950 font-extrabold'
                            : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/12'
                        }`}
                      >
                        تولد امروز
                      </button>

                      <button
                        type="button"
                        aria-pressed={birthDateFilter.preset === 'week'}
                        onClick={() => {
                          triggerHaptic('tap', hapticEnabled);
                          setActiveFilters((prev) =>
                            prev.filter((t) => t !== 'no-birthdate')
                          );
                          setBirthDateFilter((prev) =>
                            prev.preset === 'week' ? {} : { preset: 'week' }
                          );
                        }}
                        className={`min-h-7 px-1.5 rounded-lg text-[0.6875rem] font-bold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap ${
                          birthDateFilter.preset === 'week'
                            ? 'bg-amber-500 text-slate-950 font-extrabold'
                            : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/12'
                        }`}
                      >
                        این هفته
                      </button>

                      <button
                        type="button"
                        aria-pressed={birthDateFilter.preset === 'month'}
                        onClick={() => {
                          triggerHaptic('tap', hapticEnabled);
                          setActiveFilters((prev) =>
                            prev.filter((t) => t !== 'no-birthdate')
                          );
                          setBirthDateFilter((prev) =>
                            prev.preset === 'month' ? {} : { preset: 'month' }
                          );
                        }}
                        className={`min-h-7 px-1.5 rounded-lg text-[0.6875rem] font-bold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap ${
                          birthDateFilter.preset === 'month'
                            ? 'bg-amber-500 text-slate-950 font-extrabold'
                            : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/12'
                        }`}
                      >
                        این ماه
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      <select
                        value={birthDateFilter.day ?? ''}
                        onChange={(e) => {
                          const val = e.target.value ? Number(e.target.value) : undefined;
                          if (val) {
                            setActiveFilters((prev) =>
                              prev.filter((t) => t !== 'no-birthdate')
                            );
                          }
                          setBirthDateFilter((prev) => ({
                            ...prev,
                            preset: undefined,
                            day: val,
                          }));
                        }}
                        aria-label="فیلتر روز تولد"
                        className="min-h-8 rounded-lg border border-transparent bg-slate-100 dark:bg-white/[0.06] px-1.5 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                      >
                        <option value="">روز</option>
                        {Array.from(
                          {
                            length: birthDateFilter.month
                              ? getJalaliMonthDays(birthDateFilter.month, birthDateFilter.year)
                              : 31,
                          },
                          (_, idx) => idx + 1
                        ).map((d) => (
                          <option key={d} value={d}>
                            {toPersianDigits(d)}
                          </option>
                        ))}
                      </select>

                      <select
                        value={birthDateFilter.month ?? ''}
                        onChange={(e) => {
                          const mVal = e.target.value ? Number(e.target.value) : undefined;
                          if (mVal) {
                            setActiveFilters((prev) =>
                              prev.filter((t) => t !== 'no-birthdate')
                            );
                          }
                          setBirthDateFilter((prev) => {
                            const maxD = mVal ? getJalaliMonthDays(mVal, prev.year) : 31;
                            return {
                              ...prev,
                              preset: undefined,
                              month: mVal,
                              day: prev.day && prev.day > maxD ? maxD : prev.day,
                            };
                          });
                        }}
                        aria-label="فیلتر ماه تولد"
                        className="min-h-8 rounded-lg border border-transparent bg-slate-100 dark:bg-white/[0.06] px-1.5 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                      >
                        <option value="">ماه</option>
                        {JALALI_MONTH_NAMES.map((name, idx) => (
                          <option key={name} value={idx + 1}>
                            {name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={birthDateFilter.year ?? ''}
                        onChange={(e) => {
                          const yVal = e.target.value ? Number(e.target.value) : undefined;
                          if (yVal) {
                            setActiveFilters((prev) =>
                              prev.filter((t) => t !== 'no-birthdate')
                            );
                          }
                          setBirthDateFilter((prev) => {
                            const maxD = prev.month ? getJalaliMonthDays(prev.month, yVal) : 31;
                            return {
                              ...prev,
                              preset: undefined,
                              year: yVal,
                              day: prev.day && prev.day > maxD ? maxD : prev.day,
                            };
                          });
                        }}
                        aria-label="فیلتر سال تولد"
                        className="min-h-8 rounded-lg border border-transparent bg-slate-100 dark:bg-white/[0.06] px-1.5 text-[0.6875rem] font-bold text-slate-800 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                      >
                        <option value="">سال</option>
                        {jalaliYears.map((y) => (
                          <option key={y} value={y}>
                            {toPersianDigits(y)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', hapticEnabled);
                      setShowFilterMenu(false);
                    }}
                    className="w-full min-h-8 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer tabular-nums"
                  >
                    نمایش ({toPersianDigits(filteredMembers.length)} نفر)
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-2">
        <DuplicateMembersHint
          members={members}
          onMerge={(keep, drop) => {
            onMergeMembers([
              {
                keepId: keep.id,
                removeIds: [drop.id],
                mergedMember: keep,
              },
            ]);
            setBackupBanner(`پروفایل «${drop.name}» در «${keep.name}» ادغام شد.`);
          }}
        />
      </div>


      <main className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-3.5 flex-1 flex flex-col gap-3">
        {backupBanner && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
            <span>{backupBanner}</span>
            <button
              type="button"
              onClick={() => setBackupBanner(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              aria-label="بستن اعلان"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Members List */}
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#141210]/95 p-3 sm:p-4 shadow-xs dark:shadow-none space-y-2.5">
          <div className="space-y-2">
            {members.length > 0 && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <MembersSearchBar value={searchQuery} onChange={setSearchQuery} placeholder="جستجو..." />

                {!isMinimalView && (
                  <button
                    type="button"
                    onClick={handleOpenSavedListsModal}
                    className="min-h-9 w-9 px-0 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/18 text-amber-800 dark:text-amber-300 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    aria-label="ذخیره و مدیریت لیست‌ها"
                    title="لیست‌ها"
                  >
                    <Bookmark className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
                {!isMinimalView && members.length > 0 && (
                  <button type="button" onClick={() => { setBulkDeleteMode((p) => !p); setBulkDeleteIds([]); }} className={`min-h-9 w-9 rounded-lg border inline-flex items-center justify-center cursor-pointer shrink-0 ${bulkDeleteMode ? 'border-rose-500 bg-rose-600 text-white' : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'}`} aria-label={bulkDeleteMode ? 'لغو انتخاب' : 'حذف گروهی'} title={bulkDeleteMode ? 'لغو انتخاب' : 'حذف گروهی'}><Trash2 className="w-3.5 h-3.5 shrink-0" /></button>
                )}
                {/* Tools hub (star) — same row as search */}
                {!isMinimalView && (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMembersToolsMenu((p) => !p)}
                    className={`relative min-h-9 w-9 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                      showMembersToolsMenu
                        ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                        : 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/18 text-amber-800 dark:text-amber-200'
                    }`}
                    aria-label="ابزار اعضا: اشتراک، اکسپورت، ایمپورت، ادغام، دفترتلفن"
                    aria-expanded={showMembersToolsMenu}
                    title="ابزار اعضا"
                  >
                    <Star className={`w-3.5 h-3.5 ${showMembersToolsMenu ? 'fill-current' : ''}`} />
                    {similarGroups.length > 0 && (
                      <span className="absolute -top-1 -left-1 min-w-4 h-4 px-1 rounded-full bg-violet-600 text-white text-[0.625rem] font-extrabold flex items-center justify-center tabular-nums">
                        {toPersianDigits(similarGroups.length)}
                      </span>
                    )}
                  </button>

                  {showMembersToolsMenu && (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-40 cursor-default"
                        aria-label="بستن منوی ابزار"
                        onClick={() => setShowMembersToolsMenu(false)}
                      />
                      <div
                        className="absolute left-0 top-full mt-1.5 z-50 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-xl p-1.5 space-y-0.5"
                        role="menu"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          disabled={members.length === 0}
                          onClick={() => {
                            setShowMembersToolsMenu(false);
                            openShareMembersModal();
                          }}
                          className="w-full min-h-11 px-3 rounded-xl text-right text-xs font-extrabold text-sky-800 dark:text-sky-200 hover:bg-sky-500/10 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Share2 className="w-4 h-4 shrink-0" />
                          <span>اشتراک‌گذاری</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={members.length === 0}
                          onClick={() => {
                            setShowMembersToolsMenu(false);
                            openExportMembersModal();
                          }}
                          className="w-full min-h-11 px-3 rounded-xl text-right text-xs font-extrabold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>اکسپورت</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowMembersToolsMenu(false);
                            openImportMembersModal();
                          }}
                          className="w-full min-h-11 px-3 rounded-xl text-right text-xs font-extrabold text-amber-800 dark:text-amber-200 hover:bg-amber-500/10 inline-flex items-center gap-2 cursor-pointer"
                        >
                          <FileUp className="w-4 h-4 shrink-0" />
                          <span>ایمپورت</span>
                        </button>
                        {onImportMembers && (
                          <button
                            type="button"
                            role="menuitem"
                            disabled={isPickingContacts}
                            onClick={() => {
                              setShowMembersToolsMenu(false);
                              void handleImportFromPhonebook();
                            }}
                            className="w-full min-h-11 px-3 rounded-xl text-right text-xs font-extrabold text-teal-800 dark:text-teal-200 hover:bg-teal-500/10 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Contact className="w-4 h-4 shrink-0" />
                            <span>دفترتلفن گوشی</span>
                          </button>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          disabled={members.length < 2}
                          onClick={() => {
                            setShowMembersToolsMenu(false);
                            handleOpenMergeModal();
                          }}
                          className="w-full min-h-11 px-3 rounded-xl text-right text-xs font-extrabold text-violet-800 dark:text-violet-200 hover:bg-violet-500/10 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <GitMerge className="w-4 h-4 shrink-0" />
                          <span className="flex-1">ادغام پروفایل‌های مشابه</span>
                          {similarGroups.length > 0 && (
                            <span className="min-w-5 h-5 px-1.5 rounded-full bg-violet-600 text-white text-[0.625rem] font-extrabold flex items-center justify-center tabular-nums">
                              {toPersianDigits(similarGroups.length)}
                            </span>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
                )}
              </div>
            )}

            {hasAnyListFilter && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs">
                <span className="font-bold text-amber-900 dark:text-amber-200 tabular-nums truncate">
                  فیلتر:{' '}
                  {[
                    ...filterOptions
                      .filter((f) => activeFilters.includes(f.key))
                      .map((f) => f.label),
                    hasBirthdayFilter
                      ? `تولد ${formatBirthDateFilterLabel(birthDateFilter)}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}{' '}
                  ({toPersianDigits(filteredMembers.length)} نفر)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', hapticEnabled);
                    setActiveFilters([]);
                    setBirthDateFilter({});
                  }}
                  className="text-amber-700 dark:text-amber-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 font-bold cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>حذف</span>
                </button>
              </div>
            )}
          </div>

          {(() => {
            const visibleMembers = filteredMembers;
            if (members.length === 0) {
              return (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/12 py-8 px-4 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    هنوز عضوی در لیست کافه ثبت نشده است
                  </p>
                  {!isMinimalView && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      برای ثبت عضو جدید، دکمه + در بالای صفحه را بزنید.
                    </p>
                  )}
                </div>
              );
            }

            if (visibleMembers.length === 0) {
              return (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                  عضوی یافت نشد.
                </p>
              );
            }

            if (isMinimalView) {
              return (
                <div className="flex flex-wrap items-center gap-1.5 leading-relaxed">
                  {visibleMembers.map((member) => (
                    <MemberLobbyChip
                      key={member.id}
                      member={member}
                      isInLobby={lobbyMemberIds.has(member.id)}
                      onToggle={() => {
                        triggerHaptic('tap', hapticEnabled);
                        onToggleLobbyMember(member);
                      }}
                    />
                  ))}
                </div>
              );
            }

            return (
              <>
              {bulkDeleteMode && (
              <div className="mx-3 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setBulkDeleteIds(
                        bulkDeleteIds.length === filteredMembers.length
                          ? []
                          : filteredMembers.map((m) => m.id)
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-white dark:bg-[#141210] border border-rose-500/30 font-bold text-rose-700 dark:text-rose-300 cursor-pointer shrink-0"
                  >
                    {bulkDeleteIds.length === filteredMembers.length ? 'لغو همه' : 'انتخاب همه'}
                  </button>
                  <span className="font-extrabold text-rose-800 dark:text-rose-200 tabular-nums truncate">
                    {toPersianDigits(bulkDeleteIds.length)} نفر انتخاب شده
                  </span>
                </div>
                <button
                  type="button"
                  disabled={bulkDeleteIds.length === 0}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `آیا از حذف ${toPersianDigits(bulkDeleteIds.length)} عضو انتخاب‌شده مطمئن هستید؟`
                      )
                    )
                      return;
                    bulkDeleteIds.forEach((id) => onDeleteMember(id));
                    setBackupBanner(
                      `${toPersianDigits(bulkDeleteIds.length)} عضو با موفقیت حذف شدند.`
                    );
                    setBulkDeleteIds([]);
                    setBulkDeleteMode(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-extrabold cursor-pointer inline-flex items-center gap-1 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف انتخاب‌شده‌ها</span>
                </button>
              </div>
            )}
              <MembersDetailedVirtualList
                members={visibleMembers}
                rowHeight={isMinimalView ? 64 : 92}
                renderRow={(member, idx) => {
                  const isInLobby = lobbyMemberIds.has(member.id);
                  const hasValidBirthDate = Boolean(parseBirthDate(member.birthDate));
                  const memberPhones = getMemberPhones(member);
                  const balance = member.accountBalance ?? 0;

                  return (
                    <div
                      key={member.id}
                      className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">{bulkDeleteMode && (<input type="checkbox" checked={bulkDeleteIds.includes(member.id)} onChange={() => setBulkDeleteIds((prev) => prev.includes(member.id) ? prev.filter((x) => x !== member.id) : [...prev, member.id])} className="w-5 h-5 accent-rose-600 rounded cursor-pointer shrink-0" />)}
                        {memberPhones.length === 0 ? (
                          <button
                            type="button"
                            disabled
                            aria-label={`شماره تماس برای ${member.name} ثبت نشده`}
                            title="بدون شماره تماس"
                            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.03] text-slate-300 dark:text-slate-600 flex items-center justify-center cursor-not-allowed shrink-0"
                          >
                            <PhoneOff className="w-4 h-4" />
                          </button>
                        ) : memberPhones.length === 1 ? (
                          <a
                            href={buildMemberContactHref(memberPhones[0], 'phone')}
                            onClick={(e) => {
                              if (getNativeAndroidBridge()?.makeCall) {
                                e.preventDefault();
                                void initiatePhoneCall(memberPhones[0]);
                              }
                            }}
                            role="button"
                            aria-label={`تماس تلفنی با ${member.name}`}
                            title={`تماس تلفنی با ${member.name}`}
                            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition-colors shrink-0"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap', hapticEnabled);
                              setCallPickerState({ member, method: 'phone' });
                            }}
                            aria-label={`انتخاب شماره تماس با ${member.name}`}
                            title={`تماس تلفنی (${toPersianDigits(memberPhones.length)} شماره)`}
                            className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            <Phone className="w-4 h-4" />
                            <span className="absolute -top-0.5 -left-0.5 min-w-4 h-4 px-1 rounded-full bg-emerald-600 text-white text-[0.625rem] font-extrabold flex items-center justify-center tabular-nums">
                              {toPersianDigits(memberPhones.length)}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          aria-pressed={isInLobby}
                          aria-label={
                            isInLobby
                              ? `${member.name} آماده بازی است (برای حذف کلیک کنید)`
                              : `افزودن ${member.name} به لیست آماده بازی`
                          }
                          onClick={() => {
                            triggerHaptic('tap', hapticEnabled);
                            onToggleLobbyMember(member);
                          }}
                          className={`min-h-11 px-2.5 py-1 rounded-xl border text-sm min-w-0 flex-1 flex items-center justify-between gap-1.5 text-right transition-colors cursor-pointer ${
                            isInLobby
                              ? 'bg-emerald-500/18 dark:bg-emerald-500/22 border-emerald-500/45 text-emerald-900 dark:text-emerald-200 font-extrabold'
                              : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-white/5 text-slate-900 dark:text-slate-100 font-bold'
                          }`}
                        >
                          <div className="min-w-0 text-right">
                            <span className="block truncate">{member.name}</span>
                            {balance !== 0 && (
                              <span
                                className={`block text-[0.6875rem] font-extrabold tabular-nums truncate ${
                                  balance < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {balance < 0 ? 'بدهکار ' : 'بستانکار '}
                                {formatTomanPrice(Math.abs(balance))}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!hasValidBirthDate ? (
                              <span
                                className="inline-flex items-center justify-center text-amber-600/85 dark:text-amber-400/85"
                                title="بدون تاریخ تولد"
                                aria-label="بدون تاریخ تولد"
                              >
                                <HelpCircle className="w-4 h-4 shrink-0" />
                              </span>
                            ) : isBirthdayTodayInIran(member.birthDate, todayJalali) ? (
                              <span
                                className="inline-flex items-center justify-center text-rose-600 dark:text-rose-400"
                                title="تولد امروز"
                                aria-label="تولد امروز"
                              >
                                <Cake className="w-4 h-4 shrink-0" />
                              </span>
                            ) : null}
                            {member.gender && (
                              <span
                                className={`text-[0.6875rem] font-bold ${
                                  member.gender === 'male'
                                    ? 'text-sky-600 dark:text-sky-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {member.gender === 'male' ? 'آقا' : 'خانم'}
                              </span>
                            )}
                          </div>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {memberContactMethod !== 'phone' &&
                          (() => {
                            const contactIcon =
                              memberContactMethod === 'bale' ? (
                                <MessageCircleMore className="w-4 h-4" />
                              ) : memberContactMethod === 'telegram' ? (
                                <Send className="w-4 h-4" />
                              ) : (
                                <MessageCircle className="w-4 h-4" />
                              );
                            const contactActionLabel =
                              memberContactMethod === 'bale'
                                ? 'بله'
                                : memberContactMethod === 'telegram'
                                ? 'تلگرام'
                                : 'واتساپ';
                            const activeColorClass =
                              memberContactMethod === 'bale'
                                ? 'border-teal-500/35 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300'
                                : memberContactMethod === 'telegram'
                                ? 'border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300'
                                : 'border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300';
                            const badgeColorClass =
                              memberContactMethod === 'bale'
                                ? 'bg-teal-500 text-white'
                                : memberContactMethod === 'telegram'
                                ? 'bg-sky-500 text-white'
                                : 'bg-emerald-500 text-white';

                            if (memberPhones.length === 0) {
                              return (
                                <button
                                  type="button"
                                  disabled
                                  aria-label={`شماره تماس برای ${member.name} ثبت نشده`}
                                  title="بدون شماره تماس"
                                  className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-white/8 bg-slate-100/70 dark:bg-white/[0.03] text-slate-300 dark:text-slate-600 flex items-center justify-center cursor-not-allowed shrink-0"
                                >
                                  {contactIcon}
                                </button>
                              );
                            }

                            if (memberPhones.length === 1) {
                              const href = buildMemberContactHref(
                                memberPhones[0],
                                memberContactMethod
                              );
                              return (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  role="button"
                                  onClick={(e) => {
                                    // این بخش برای Capacitor آماده شده
                                    if (!NativeServices.runtime.isNative()) return;
                                    e.preventDefault();
                                    if (memberContactMethod === 'phone') {
                                      void NativeServices.phone.call(memberPhones[0]);
                                    } else {
                                      void NativeServices.browser.openExternal(href);
                                    }
                                  }}
                                  aria-label={`${contactActionLabel} با ${member.name}`}
                                  title={`${contactActionLabel} با ${member.name}`}
                                  className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${activeColorClass}`}
                                >
                                  {contactIcon}
                                </a>
                              );
                            }

                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tap', hapticEnabled);
                                  setCallPickerState({ member, method: memberContactMethod });
                                }}
                                aria-label={`انتخاب شماره ${contactActionLabel} ${member.name}`}
                                title={`انتخاب از ${toPersianDigits(memberPhones.length)} شماره`}
                                className={`relative min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${activeColorClass}`}
                              >
                                {contactIcon}
                                <span
                                  className={`absolute -top-1 -left-1 min-w-4 h-4 px-1 rounded-full text-[0.625rem] font-extrabold flex items-center justify-center tabular-nums ${badgeColorClass}`}
                                >
                                  {toPersianDigits(memberPhones.length)}
                                </span>
                              </button>
                            );
                          })()}

                        <button
                          type="button"
                          onClick={() => openEditProfile(member, idx)}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
                          aria-label={`ویرایش پروفایل ${member.name}`}
                          title="ویرایش پروفایل"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                }}
              />
              </>
            );
          })()}
        </section>
      </main>

      {/* Bottom Ready Bar */}
      <div className="fixed bottom-keyboard-safe left-0 right-0 z-30 border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0A0908]/95 backdrop-blur-md px-3.5 py-2.5 pb-keyboard-safe">
        <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
            آماده:{' '}
            <span className="text-amber-600 dark:text-amber-400 font-extrabold">
              {toPersianDigits(readyPlayersCount)} نفر
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onBack();
              }}
              className="min-h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              صفحه اصلی
            </button>
            {readyPlayersCount >= 2 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('confirm', hapticEnabled);
                  onStartScenarioSetup();
                }}
                className="min-h-12 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap shadow-sm"
              >
                انتخاب سناریو ({toPersianDigits(readyPlayersCount)})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Add Member Modal triggered from top header + button */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>افزودن عضو جدید</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewMember} className="space-y-3.5">
              {/* Avatar Picker */}
              <div className="flex items-center gap-3.5">
                <img
                  src={previewNewAvatar}
                  alt="پروفایل عضو جدید"
                  className="w-16 h-16 rounded-full object-cover border-2 border-amber-500/45 shrink-0 bg-slate-100 dark:bg-[#0A0908]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>{isCompressingPhoto ? 'در حال آماده‌سازی...' : 'انتخاب عکس پروفایل'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoSelect(e, setAvatarInput)}
                    />
                  </label>
                  {avatarInput && (
                    <button
                      type="button"
                      onClick={() => setAvatarInput('')}
                      className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>آواتار پیش‌فرض</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      نام و نام خانوادگی
                    </label>
                    <button
                      type="button"
                      disabled={isPickingContacts}
                      onClick={() => void handleFillNewMemberFromPhonebook()}
                      className="text-[0.6875rem] font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Contact className="w-3.5 h-3.5" />
                      <span>انتخاب از دفترتلفن</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="مثلاً: سینا راد"
                    autoFocus
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      شماره تماس (امکان ثبت چند شماره)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        setPhoneInputs((prev) => [...prev, '']);
                      }}
                      className="text-[0.6875rem] font-bold text-amber-700 dark:text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>افزودن شماره دیگر</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {phoneInputs.map((val, pIdx) => (
                      <div key={pIdx} className="flex items-center gap-1.5">
                        <input
                          type="tel"
                          dir="ltr"
                          value={val}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setPhoneInputs((prev) =>
                              prev.map((item, i) => (i === pIdx ? nextVal : item))
                            );
                          }}
                          placeholder={
                            pIdx === 0
                              ? '0912... (شماره اصلی)'
                              : `شماره ${toPersianDigits(pIdx + 1)}`
                          }
                          className="flex-1 min-w-0 min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                        />
                        {phoneInputs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap', hapticEnabled);
                              setPhoneInputs((prev) => prev.filter((_, i) => i !== pIdx));
                            }}
                            aria-label={`حذف شماره ${toPersianDigits(pIdx + 1)}`}
                            className="min-h-11 min-w-11 rounded-xl border border-red-500/25 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-300 flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    جنسیت
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: 'male', label: 'آقا' },
                        { key: 'female', label: 'خانم' },
                      ] as const
                    ).map((opt) => {
                      const checked = genderInput === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => {
                            triggerHaptic('tap', hapticEnabled);
                            setGenderInput((prev) => (prev === opt.key ? undefined : opt.key));
                          }}
                          className={`min-h-11 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                            checked
                              ? opt.key === 'male'
                                ? 'border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200'
                                : 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200'
                              : 'border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border ${
                              checked
                                ? opt.key === 'male'
                                  ? 'border-sky-500 bg-sky-500 text-white'
                                  : 'border-rose-500 bg-rose-500 text-white'
                                : 'border-slate-300 dark:border-white/25'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      <Cake className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>تاریخ تولد (هجری شمسی)</span>
                    </span>
                    {(birthDayInput || birthMonthInput || birthYearInput) && (
                      <button
                        type="button"
                        onClick={() => {
                          setBirthDayInput('');
                          setBirthMonthInput('');
                          setBirthYearInput('');
                        }}
                        className="text-[0.6875rem] font-bold text-slate-500 hover:text-red-500 cursor-pointer"
                      >
                        پاک کردن
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={birthDayInput}
                      onChange={(e) => setBirthDayInput(e.target.value)}
                      aria-label="روز تولد"
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                    >
                      <option value="">روز</option>
                      {Array.from(
                        {
                          length: birthMonthInput
                            ? getJalaliMonthDays(
                                Number(birthMonthInput),
                                birthYearInput ? Number(birthYearInput) : undefined
                              )
                            : 31,
                        },
                        (_, idx) => idx + 1
                      ).map((d) => (
                        <option key={d} value={String(d)}>
                          {toPersianDigits(d)}
                        </option>
                      ))}
                    </select>

                    <select
                      value={birthMonthInput}
                      onChange={(e) => {
                        const nextM = e.target.value;
                        setBirthMonthInput(nextM);
                        if (nextM && birthDayInput) {
                          const maxD = getJalaliMonthDays(
                            Number(nextM),
                            birthYearInput ? Number(birthYearInput) : undefined
                          );
                          if (Number(birthDayInput) > maxD) {
                            setBirthDayInput(String(maxD));
                          }
                        }
                      }}
                      aria-label="ماه تولد"
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                    >
                      <option value="">ماه</option>
                      {JALALI_MONTH_NAMES.map((mName, idx) => (
                        <option key={mName} value={String(idx + 1)}>
                          {mName}
                        </option>
                      ))}
                    </select>

                    <select
                      value={birthYearInput}
                      onChange={(e) => {
                        const nextY = e.target.value;
                        setBirthYearInput(nextY);
                        if (birthMonthInput && birthDayInput) {
                          const maxD = getJalaliMonthDays(
                            Number(birthMonthInput),
                            nextY ? Number(nextY) : undefined
                          );
                          if (Number(birthDayInput) > maxD) {
                            setBirthDayInput(String(maxD));
                          }
                        }
                      }}
                      aria-label="سال تولد"
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                    >
                      <option value="">سال (اختیاری)</option>
                      {jalaliYears.map((y) => (
                        <option key={y} value={String(y)}>
                          {toPersianDigits(y)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    توضیحات پروفایل (در لیست نمایش داده نمی‌شود)
                  </label>
                  <textarea
                    rows={3}
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder="یادداشت درباره بازیکن، سفارش همیشگی یا نکات شخصی..."
                    className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none min-h-[40px]">
                <input
                  type="checkbox"
                  checked={addToLobbyOnCreate}
                  onChange={(e) => setAddToLobbyOnCreate(e.target.checked)}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
                <span>افزودن به لیست آماده بازی در صفحه اصلی</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={!nameInput.trim() || isCompressingPhoto}
                  className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت عضو</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Member Profile & Edit Modal (includes Account Ledger + Notes + Delete) */}
      {liveEditingMember && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setEditingMember(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>پروفایل و حساب بازیکن</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Player Account Ledger (حساب بازیکن) */}
            {(() => {
              const balance = liveEditingMember.accountBalance ?? 0;
              const txs = liveEditingMember.accountTransactions ?? [];
              const parsedAmt = (() => {
                const digits = toEnglishDigits(txAmountInput).replace(/\D/g, '');
                const num = digits ? Number.parseInt(digits, 10) : 0;
                return Number.isFinite(num) ? Math.max(0, num) : 0;
              })();

              return (
                <div className="rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        حساب بازیکن
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                          balance < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : balance > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {balance < 0
                          ? `بدهکار ${formatTomanPrice(Math.abs(balance))}`
                          : balance > 0
                          ? `بستانکار ${formatTomanPrice(balance)}`
                          : 'تسویه (۰ تومان)'}
                      </span>

                      {balance !== 0 && (onSettleMemberAccount || onAddMemberTransaction) && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('confirm', hapticEnabled);
                            if (onSettleMemberAccount) {
                              onSettleMemberAccount(liveEditingMember.id);
                            } else if (onAddMemberTransaction) {
                              onAddMemberTransaction(liveEditingMember.id, {
                                type: balance < 0 ? 'payment' : 'charge',
                                amount: balance < 0 ? Math.abs(balance) : -Math.abs(balance),
                                note: 'تسویه کامل حساب',
                              });
                            }
                          }}
                          className="min-h-7 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[0.6875rem] font-extrabold cursor-pointer whitespace-nowrap"
                        >
                          تسویه و پاک‌سازی فیش
                        </button>
                      )}
                    </div>
                  </div>

                  {onAddMemberTransaction && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-white/8">
                      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          value={txAmountInput}
                          onChange={(e) => setTxAmountInput(e.target.value)}
                          placeholder="مبلغ (تومان)"
                          className="min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] px-2.5 text-xs text-slate-900 dark:text-slate-100 text-left tabular-nums focus:outline-none focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={txNoteInput}
                          onChange={(e) => setTxNoteInput(e.target.value)}
                          placeholder="توضیح (مثلاً کارت به کارت)..."
                          className="min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] px-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={parsedAmt <= 0}
                          onClick={() => {
                            if (parsedAmt <= 0) return;
                            triggerHaptic('confirm', hapticEnabled);
                            onAddMemberTransaction(liveEditingMember.id, {
                              type: 'payment',
                              amount: parsedAmt,
                              note: txNoteInput.trim() || 'واریز / پرداخت',
                            });
                            setTxAmountInput('');
                            setTxNoteInput('');
                          }}
                          className="min-h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[0.6875rem] font-extrabold cursor-pointer disabled:cursor-not-allowed"
                        >
                          ثبت پرداخت (+)
                        </button>
                        <button
                          type="button"
                          disabled={parsedAmt <= 0}
                          onClick={() => {
                            if (parsedAmt <= 0) return;
                            triggerHaptic('confirm', hapticEnabled);
                            onAddMemberTransaction(liveEditingMember.id, {
                              type: 'charge',
                              amount: -parsedAmt,
                              note: txNoteInput.trim() || 'ثبت بدهی دستی',
                            });
                            setTxAmountInput('');
                            setTxNoteInput('');
                          }}
                          className="min-h-8 px-2.5 rounded-lg border border-rose-500/40 bg-rose-500/12 hover:bg-rose-500/20 disabled:opacity-40 text-rose-700 dark:text-rose-300 text-[0.6875rem] font-extrabold cursor-pointer disabled:cursor-not-allowed"
                        >
                          ثبت بدهی (-)
                        </button>
                      </div>
                    </div>
                  )}

                  {txs.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-white/8 divide-y divide-slate-200/80 dark:divide-white/8 max-h-36 overflow-y-auto">
                      {txs.map((tx) => {
                        const lineItems: { label: string; amount?: number }[] = [];
                        if (tx.entryFee) lineItems.push({ label: 'ورودی بازی', amount: tx.entryFee });
                        if (tx.cafeBankFee) lineItems.push({ label: 'بانک کافه', amount: tx.cafeBankFee });
                        if (tx.cafeOrderDetail) {
                          // detail like «چای ×۲ · آب ×۱» — split into rows when possible
                          const parts = String(tx.cafeOrderDetail)
                            .split(/[·|،]/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          if (parts.length > 0) {
                            parts.forEach((p) => lineItems.push({ label: p }));
                          } else if (tx.cafeOrdersTotal) {
                            lineItems.push({ label: tx.cafeOrderDetail, amount: tx.cafeOrdersTotal });
                          }
                        } else if (tx.cafeOrdersTotal) {
                          lineItems.push({ label: 'سفارش کافه', amount: tx.cafeOrdersTotal });
                        }
                        const title =
                          formatTxTime(tx.createdAt) ||
                          (tx.amount >= 0 ? 'پرداخت' : 'بدهکار');
                        return (
                          <div key={tx.id} className="py-1.5 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-[0.6875rem] font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                {title}
                              </div>
                              <span
                                dir="ltr"
                                className={`text-[0.6875rem] font-extrabold tabular-nums shrink-0 ${
                                  tx.amount >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {tx.amount >= 0 ? '+' : '-'}
                                {toPersianDigits(Math.abs(tx.amount).toLocaleString('en-US'))} ت
                              </span>
                            </div>
                            {lineItems.length > 0 && (
                              <ul className="space-y-0.5 pr-0.5">
                                {lineItems.map((item, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-center justify-between gap-2 text-[0.625rem] text-slate-600 dark:text-slate-300"
                                  >
                                    <span className="min-w-0 truncate">{item.label}</span>
                                    {typeof item.amount === 'number' && (
                                      <span className="tabular-nums shrink-0 text-slate-500 dark:text-slate-400">
                                        {formatTomanPrice(item.amount)}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {tx.note &&
                              tx.note !== 'ثبت میز' &&
                              !tx.note.startsWith('ثبت میز') && (
                                <p className="text-[0.6rem] text-slate-500 dark:text-slate-400 truncate">
                                  {tx.note}
                                </p>
                              )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            <form onSubmit={handleSaveEditProfile} className="space-y-3.5">
              {/* Avatar Picker */}
              <div className="flex items-center gap-3.5">
                <img
                  src={editAvatar || buildPortraitAvatarDataUrl(editingFallbackIdx)}
                  alt={editName || liveEditingMember.name}
                  className="w-16 h-16 rounded-full object-cover border-2 border-amber-500/45 shrink-0 bg-slate-100 dark:bg-[#0A0908]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>{isCompressingPhoto ? 'در حال آماده‌سازی...' : 'تغییر عکس پروفایل'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoSelect(e, setEditAvatar)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditAvatar(buildPortraitAvatarDataUrl(editingFallbackIdx))}
                    className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>آواتار پیش‌فرض</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    نام و نام خانوادگی
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="نام عضو"
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      شماره تماس (امکان ثبت چند شماره)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        setEditPhoneInputs((prev) => [...prev, '']);
                      }}
                      className="text-[0.6875rem] font-bold text-amber-700 dark:text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>افزودن شماره دیگر</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {editPhoneInputs.map((val, pIdx) => (
                      <div key={pIdx} className="flex items-center gap-1.5">
                        <input
                          type="tel"
                          dir="ltr"
                          value={val}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setEditPhoneInputs((prev) =>
                              prev.map((item, i) => (i === pIdx ? nextVal : item))
                            );
                          }}
                          placeholder={
                            pIdx === 0
                              ? '0912... (شماره اصلی)'
                              : `شماره ${toPersianDigits(pIdx + 1)}`
                          }
                          className="flex-1 min-w-0 min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                        />
                        {editPhoneInputs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap', hapticEnabled);
                              setEditPhoneInputs((prev) => prev.filter((_, i) => i !== pIdx));
                            }}
                            aria-label={`حذف شماره ${toPersianDigits(pIdx + 1)}`}
                            className="min-h-11 min-w-11 rounded-xl border border-red-500/25 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-300 flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    جنسیت
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: 'male', label: 'آقا' },
                        { key: 'female', label: 'خانم' },
                      ] as const
                    ).map((opt) => {
                      const checked = editGender === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => {
                            triggerHaptic('tap', hapticEnabled);
                            setEditGender((prev) => (prev === opt.key ? undefined : opt.key));
                          }}
                          className={`min-h-11 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                            checked
                              ? opt.key === 'male'
                                ? 'border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200'
                                : 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200'
                              : 'border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border ${
                              checked
                                ? opt.key === 'male'
                                  ? 'border-sky-500 bg-sky-500 text-white'
                                  : 'border-rose-500 bg-rose-500 text-white'
                                : 'border-slate-300 dark:border-white/25'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      <Cake className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>تاریخ تولد (هجری شمسی)</span>
                    </span>
                    {(editBirthDay || editBirthMonth || editBirthYear) && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditBirthDay('');
                          setEditBirthMonth('');
                          setEditBirthYear('');
                        }}
                        className="text-[0.6875rem] font-bold text-slate-500 hover:text-red-500 cursor-pointer"
                      >
                        پاک کردن
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={editBirthDay}
                      onChange={(e) => setEditBirthDay(e.target.value)}
                      aria-label="روز تولد"
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                    >
                      <option value="">روز</option>
                      {Array.from(
                        {
                          length: editBirthMonth
                            ? getJalaliMonthDays(
                                Number(editBirthMonth),
                                editBirthYear ? Number(editBirthYear) : undefined
                              )
                            : 31,
                        },
                        (_, idx) => idx + 1
                      ).map((d) => (
                        <option key={d} value={String(d)}>
                          {toPersianDigits(d)}
                        </option>
                      ))}
                    </select>

                    <select
                      value={editBirthMonth}
                      onChange={(e) => {
                        const nextM = e.target.value;
                        setEditBirthMonth(nextM);
                        if (nextM && editBirthDay) {
                          const maxD = getJalaliMonthDays(
                            Number(nextM),
                            editBirthYear ? Number(editBirthYear) : undefined
                          );
                          if (Number(editBirthDay) > maxD) {
                            setEditBirthDay(String(maxD));
                          }
                        }
                      }}
                      aria-label="ماه تولد"
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                    >
                      <option value="">ماه</option>
                      {JALALI_MONTH_NAMES.map((mName, idx) => (
                        <option key={mName} value={String(idx + 1)}>
                          {mName}
                        </option>
                      ))}
                    </select>

                    <select
                      value={editBirthYear}
                      onChange={(e) => {
                        const nextY = e.target.value;
                        setEditBirthYear(nextY);
                        if (editBirthMonth && editBirthDay) {
                          const maxD = getJalaliMonthDays(
                            Number(editBirthMonth),
                            nextY ? Number(nextY) : undefined
                          );
                          if (Number(editBirthDay) > maxD) {
                            setEditBirthDay(String(maxD));
                          }
                        }
                      }}
                      aria-label="سال تولد"
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                    >
                      <option value="">سال (اختیاری)</option>
                      {jalaliYears.map((y) => (
                        <option key={y} value={String(y)}>
                          {toPersianDigits(y)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    توضیحات (در لیست نمایش داده نمی‌شود)
                  </label>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="یادداشت درباره عضو، سفارش همیشگی یا نکات پروفایل..."
                    className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={handleDeleteFromEdit}
                  className="min-h-[44px] px-3.5 rounded-xl border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-xs font-bold text-red-600 dark:text-red-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف عضو</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMember(null)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={!editName.trim() || isCompressingPhoto}
                    className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed"
                  >
                    ذخیره
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Group SMS Modal for All Members */}
      {showGroupSmsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowGroupSmsModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                  ارسال پیام گروهی (اعضای انتخاب‌شده)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGroupSmsModal(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
              {/* Quick Template Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setGroupMessageText(
                      'سلام {نام} عزیز! امشب دورهمی بازی مافیا در کلاب برقراره. برای رزرو صندلی خبر بدید.'
                    )
                  }
                  className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] hover:border-amber-500/50 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  دعوت سانس امشب
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGroupMessageText(
                      'سلام {نام} عزیز! سانس جدید بازی مافیا تا دقایقی دیگر شروع می‌شود. لطفاً سر میز حاضر باشید.'
                    )
                  }
                  className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] hover:border-amber-500/50 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  شروع سانس جدید
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGroupMessageText(
                      'سلام {عنوان} {نام_کامل} عزیز، وضعیت حساب شما در کلاب: {مانده_حساب}.'
                    )
                  }
                  className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] hover:border-amber-500/50 text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  یادآوری حساب
                </button>
              </div>

              {/* Messaging App Selector */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                  برنامه ارسال پیام
                </span>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908]">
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
                    const selected = groupMessageMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', hapticEnabled);
                          setGroupMessageMethod(opt.id);
                        }}
                        className={`min-h-[36px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          selected
                            ? 'bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                {groupMessageMethod === 'bale' && (
                  <p className="text-[0.6875rem] text-teal-700 dark:text-teal-300 font-medium">
                    هنگام ارسال در بله، متن پیام خودکار کپی می‌شود تا در چت الصاق کنید.
                  </p>
                )}
              </div>

              {/* Message Textarea + Smart Placeholders */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    متن پیام گروهی
                  </label>
                  <span className="text-[0.625rem] font-bold text-slate-400 dark:text-slate-500">
                    لمس برای افزودن کلمه هوشمند
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {SMART_MESSAGE_TOKENS.map((item) => (
                    <button
                      key={item.token}
                      type="button"
                      onClick={() => insertSmartToken(item.token)}
                      className="min-h-7 px-2 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-[0.6875rem] font-extrabold text-amber-800 dark:text-amber-300 inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                      title={`افزودن ${item.token}`}
                    >
                      <Plus className="w-3 h-3 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>

                <textarea
                  ref={groupMessageTextareaRef}
                  rows={3}
                  value={groupMessageText}
                  onChange={(e) => setGroupMessageText(e.target.value)}
                  placeholder="متن پیام برای ارسال به اعضا..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 resize-none"
                />

                {smartPreviewSample && (
                  <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-[#0A0908]/90 px-3 py-2 text-[0.6875rem] leading-relaxed text-slate-600 dark:text-slate-300">
                    <span className="font-extrabold text-amber-700 dark:text-amber-300">
                      نمونه ({smartPreviewSample.name}):{' '}
                    </span>
                    <span className="whitespace-pre-line">{smartPreviewSample.text}</span>
                  </div>
                )}
              </div>

              {/* Recipients Controls (Restricted to Selected Members) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">
                    گیرندگان ({toPersianDigits(selectedGroupPhones.length)} از{' '}
                    {toPersianDigits(groupEligibleMembers.length)} عضو انتخاب‌شده)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedGroupMemberIds(groupEligibleMembers.map((m) => m.id))
                      }
                      className="min-h-[30px] px-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-[0.6875rem] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer tabular-nums"
                    >
                      انتخاب همه ({toPersianDigits(groupEligibleMembers.length)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedGroupMemberIds([])}
                      className="min-h-[30px] px-2 rounded-lg border border-slate-200 dark:border-white/12 text-[0.6875rem] font-bold text-slate-500 dark:text-slate-400 cursor-pointer"
                    >
                      لغو همه
                    </button>
                  </div>
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0A0908]/70">
                  {groupEligibleMembers.map((member) => {
                    const checked = selectedGroupMemberIds.includes(member.id);
                    const memberPhones = getMemberPhones(member);
                    const chosenPhone = getSelectedGroupPhone(member);
                    const isSent = sentGroupSet.has(member.id);
                    const personalizedText = messageUsesSmartTokens
                      ? renderSmartGroupMessage(groupMessageText, member, chosenPhone)
                      : groupMessageText;
                    const directHref = buildDirectMessageHref(
                      chosenPhone,
                      groupMessageMethod,
                      personalizedText
                    );
                    const showPerRowLink =
                      checked &&
                      Boolean(directHref) &&
                      (groupMessageMethod !== 'sms' ||
                        (messageUsesSmartTokens && !canSendDirectSmsInApp()));

                    return (
                      <div
                        key={member.id}
                        className={`px-3 py-2 flex flex-col gap-1.5 hover:bg-slate-100/70 dark:hover:bg-white/5 ${
                          isSent && (groupMessageMethod !== 'sms' || messageUsesSmartTokens)
                            ? 'bg-emerald-500/8'
                            : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleGroupMember(member.id)}
                              className="w-4 h-4 accent-blue-600 rounded cursor-pointer shrink-0"
                            />
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {member.name}
                            </span>
                          </label>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              dir="ltr"
                              className="text-[0.6875rem] text-slate-500 dark:text-slate-400 tabular-nums shrink-0"
                            >
                              {toPersianDigits(normalizePhoneForMatch(chosenPhone))}
                            </span>
                            {showPerRowLink && (
                              <a
                                href={directHref}
                                target={groupMessageMethod === 'sms' ? undefined : '_blank'}
                                rel={groupMessageMethod === 'sms' ? undefined : 'noopener noreferrer'}
                                onClick={() => markGroupMemberSent(member.id)}
                                className={`min-h-[28px] px-2 rounded-lg text-[0.6875rem] font-bold inline-flex items-center gap-1 transition-colors ${
                                  isSent
                                    ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : groupMessageMethod === 'bale'
                                    ? 'bg-teal-600 hover:bg-teal-500 text-white'
                                    : groupMessageMethod === 'telegram'
                                    ? 'bg-sky-500 hover:bg-sky-400 text-white'
                                    : groupMessageMethod === 'sms'
                                    ? 'bg-blue-600 hover:bg-blue-500 text-white'
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                }`}
                              >
                                {isSent ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>ارسال شد</span>
                                  </>
                                ) : (
                                  <span>ارسال</span>
                                )}
                              </a>
                            )}
                          </div>
                        </div>
                        {memberPhones.length > 1 && (
                          <div className="pr-6 flex flex-wrap items-center gap-1">
                            {memberPhones.map((optPhone, optIdx) => {
                              const active = optPhone === chosenPhone;
                              return (
                                <button
                                  key={`${member.id}-${optIdx}`}
                                  type="button"
                                  dir="ltr"
                                  onClick={() => {
                                    triggerHaptic('tap', hapticEnabled);
                                    setGroupPhoneByMemberId((prev) => ({
                                      ...prev,
                                      [member.id]: optPhone,
                                    }));
                                  }}
                                  className={`px-1.5 py-0.5 rounded-md border text-[0.625rem] font-bold tabular-nums cursor-pointer transition-colors ${
                                    active
                                      ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                      : 'border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {toPersianDigits(optPhone)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Copy Helpers + Primary Send */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={selectedGroupPhones.length === 0}
                    onClick={() =>
                      void handleCopyGroupText(selectedGroupPhones.join(', '), 'phones')
                    }
                    className="min-h-[40px] px-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-45 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedGroupPhones ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>شماره‌ها کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی شماره‌ها</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!groupMessageText.trim()}
                    onClick={() =>
                      void handleCopyGroupText(
                        smartPreviewSample ? smartPreviewSample.text : groupMessageText.trim(),
                        'text'
                      )
                    }
                    className="min-h-[40px] px-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-45 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedGroupText ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>متن کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی متن پیام</span>
                      </>
                    )}
                  </button>
                </div>

                {groupSmsFeedback && (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
                    <span>{groupSmsFeedback}</span>
                    <button
                      type="button"
                      onClick={() => setGroupSmsFeedback(null)}
                      className="text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      aria-label="بستن"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {selectedGroupPhones.length === 0 ? (
                  <button
                    type="button"
                    disabled
                    className="w-full min-h-[46px] rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-400 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span>حداقل یک عضو شماره‌دار انتخاب کنید</span>
                  </button>
                ) : groupMessageMethod === 'sms' &&
                  (!messageUsesSmartTokens || canSendDirectSmsInApp()) ? (
                  <button
                    type="button"
                    disabled={isSendingGroupSms}
                    onClick={() => void handleSendGroupSmsAction()}
                    className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-55 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {canSendDirectSmsInApp()
                        ? `ارسال مستقیم پیامک گروهی (${toPersianDigits(selectedGroupPhones.length)} نفر)`
                        : `ارسال پیامک گروهی (${toPersianDigits(selectedGroupPhones.length)} نفر)`}
                    </span>
                  </button>
                ) : nextUnsentGroupRecipient ? (
                  <a
                    href={buildDirectMessageHref(
                      nextUnsentGroupRecipient.phone,
                      groupMessageMethod,
                      messageUsesSmartTokens
                        ? renderSmartGroupMessage(
                            groupMessageText,
                            nextUnsentGroupRecipient.member,
                            nextUnsentGroupRecipient.phone
                          )
                        : groupMessageText
                    )}
                    target={groupMessageMethod === 'sms' ? undefined : '_blank'}
                    rel={groupMessageMethod === 'sms' ? undefined : 'noopener noreferrer'}
                    onClick={(e) => {
                      const targetRecipient = nextUnsentGroupRecipient;
                      const resolvedText = messageUsesSmartTokens
                        ? renderSmartGroupMessage(
                            groupMessageText,
                            targetRecipient.member,
                            targetRecipient.phone
                          )
                        : groupMessageText;
                      markGroupMemberSent(targetRecipient.member.id);
                      // این بخش برای Capacitor آماده شده
                      if (groupMessageMethod === 'sms') {
                        e.preventDefault();
                        void NativeServices.sms.openComposer({
                          phones: [targetRecipient.phone],
                          message: resolvedText,
                        });
                      } else if (NativeServices.runtime.isNative()) {
                        e.preventDefault();
                        void NativeServices.browser.openExternal(
                          buildDirectMessageHref(
                            targetRecipient.phone,
                            groupMessageMethod,
                            resolvedText
                          )
                        );
                      }
                    }}
                    className={`w-full min-h-[46px] rounded-xl text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors ${
                      groupMessageMethod === 'bale'
                        ? 'bg-teal-600 hover:bg-teal-500'
                        : groupMessageMethod === 'telegram'
                        ? 'bg-sky-500 hover:bg-sky-400'
                        : groupMessageMethod === 'sms'
                        ? 'bg-blue-600 hover:bg-blue-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    {groupMessageMethod === 'bale' ? (
                      <MessageCircleMore className="w-4 h-4" />
                    ) : groupMessageMethod === 'telegram' ? (
                      <Send className="w-4 h-4" />
                    ) : groupMessageMethod === 'sms' ? (
                      <MessageSquare className="w-4 h-4" />
                    ) : (
                      <MessageCircle className="w-4 h-4" />
                    )}
                    <span>
                      {groupMessageMethod === 'bale'
                        ? `ارسال در بله به: ${nextUnsentGroupRecipient.member.name}`
                        : groupMessageMethod === 'telegram'
                        ? `ارسال در تلگرام به: ${nextUnsentGroupRecipient.member.name}`
                        : groupMessageMethod === 'sms'
                        ? `ارسال پیامک به: ${nextUnsentGroupRecipient.member.name}`
                        : `ارسال در واتساپ به: ${nextUnsentGroupRecipient.member.name}`}
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', hapticEnabled);
                      setSentGroupMemberIds([]);
                    }}
                    className="w-full min-h-[46px] rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      ارسال برای {toPersianDigits(selectedGroupRecipients.length)} عضو انجام شد (ارسال مجدد)
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Lists Modal */}
      {showSavedListsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowSavedListsModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Bookmark className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                  لیست‌های ذخیره‌شده
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSavedListsModal(false)}
                className="min-h-10 min-w-10 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
              {/* Save Current List Form */}
              <form
                onSubmit={handleSaveCurrentRoster}
                className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 space-y-2.5"
              >
                <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BookmarkPlus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>ذخیره لیست جدید</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSaveListSource('ready')}
                    className={`min-h-9 px-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                      saveListSource === 'ready'
                        ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold'
                        : 'border-slate-200 dark:border-white/12 bg-white dark:bg-[#0A0908] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    آماده بازی ({toPersianDigits(readyMembers.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaveListSource('filtered')}
                    className={`min-h-9 px-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                      saveListSource === 'filtered'
                        ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold'
                        : 'border-slate-200 dark:border-white/12 bg-white dark:bg-[#0A0908] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    لیست فعلی ({toPersianDigits(filteredMembers.length)})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={rosterNameInput}
                    onChange={(e) => setRosterNameInput(e.target.value)}
                    placeholder="نام لیست (مثلاً: سانس امشب)"
                    className="flex-1 min-w-0 min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#0A0908] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={
                      !rosterNameInput.trim() ||
                      (saveListSource === 'ready'
                        ? readyMembers.length === 0
                        : filteredMembers.length === 0)
                    }
                    className="min-h-11 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    ذخیره
                  </button>
                </div>
              </form>

              {/* Saved Lists */}
              <div className="space-y-2">
                {savedRosters.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-5">
                    هنوز لیستی ذخیره نشده است.
                  </p>
                ) : (
                  savedRosters.map((roster) => (
                    <div
                      key={roster.id}
                      className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#0A0908]/80 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {roster.name}
                        </span>
                        <span className="text-[0.6875rem] font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                          {toPersianDigits(roster.players.length)} نفر
                        </span>
                      </div>

                      <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">
                        {roster.players.join('، ')}
                      </p>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('confirm', hapticEnabled);
                            const count = onApplyRoster(roster, 'replace');
                            setShowSavedListsModal(false);
                            setBackupBanner(
                              `لیست «${roster.name}» (${toPersianDigits(count)} نفر) در آماده بازی قرار گرفت.`
                            );
                          }}
                          className="flex-1 min-h-10 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                        >
                          انتخاب در آماده
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('confirm', hapticEnabled);
                            const count = onApplyRoster(roster, 'add');
                            setShowSavedListsModal(false);
                            setBackupBanner(
                              `${toPersianDigits(count)} نفر از «${roster.name}» به آماده بازی اضافه شدند.`
                            );
                          }}
                          className="min-h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#1A1714] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 font-bold text-xs cursor-pointer whitespace-nowrap"
                        >
                          افزودن
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', hapticEnabled);
                            onDeleteRoster(roster.id);
                          }}
                          aria-label={`حذف لیست ${roster.name}`}
                          className="min-h-10 w-10 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-300 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Multi-Phone Call Picker Modal */}
      {callPickerState && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setCallPickerState(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {callPickerState.method === 'bale' ? (
                  <MessageCircleMore className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                ) : callPickerState.method === 'telegram' ? (
                  <Send className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                ) : callPickerState.method === 'whatsapp' ? (
                  <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {callPickerState.method === 'bale'
                    ? `بله با ${callPickerState.member.name}`
                    : callPickerState.method === 'telegram'
                    ? `تلگرام با ${callPickerState.member.name}`
                    : callPickerState.method === 'whatsapp'
                    ? `واتساپ با ${callPickerState.member.name}`
                    : `تماس با ${callPickerState.member.name}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCallPickerState(null)}
                className="min-h-9 min-w-9 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {getMemberPhones(callPickerState.member).map((phoneItem, pIdx) => {
                const method = callPickerState.method;
                const href = buildMemberContactHref(phoneItem, method);
                const isExternal = method !== 'phone';
                const rowTheme =
                  method === 'bale'
                    ? 'border-teal-500/35 bg-teal-500/10 hover:bg-teal-500/20'
                    : method === 'telegram'
                    ? 'border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20'
                    : 'border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20';
                const labelTheme =
                  method === 'bale'
                    ? 'text-teal-800 dark:text-teal-300'
                    : method === 'telegram'
                    ? 'text-sky-800 dark:text-sky-300'
                    : 'text-emerald-800 dark:text-emerald-300';

                return (
                  <a
                    key={`${phoneItem}-${pIdx}`}
                    href={href}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    onClick={(e) => {
                      // این بخش برای Capacitor آماده شده
                      if (!isExternal && (getNativeAndroidBridge()?.makeCall || NativeServices.runtime.isNative())) {
                        e.preventDefault();
                        void NativeServices.phone.call(phoneItem);
                      } else if (isExternal && NativeServices.runtime.isNative()) {
                        e.preventDefault();
                        void NativeServices.browser.openExternal(href);
                      }
                      setCallPickerState(null);
                    }}
                    className={`w-full min-h-11 px-3 rounded-xl border flex items-center justify-between gap-2 text-slate-900 dark:text-slate-100 transition-colors ${rowTheme}`}
                  >
                    <span className={`text-xs font-bold ${labelTheme}`}>
                      {pIdx === 0 ? 'شماره اصلی' : `شماره ${toPersianDigits(pIdx + 1)}`}
                    </span>
                    <span dir="ltr" className="text-sm font-extrabold tabular-nums">
                      {toPersianDigits(phoneItem)}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Merge Similar Profiles Confirmation Modal */}
      {showMergeModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowMergeModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <GitMerge className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  ادغام پروفایل‌های مشابه
                </h2>
                {similarGroups.length > 0 && (
                  <span className="text-xs font-bold text-violet-600 dark:text-violet-300 tabular-nums shrink-0">
                    ({toPersianDigits(similarGroups.length)} گروه)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="min-h-9 min-w-9 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              {similarGroups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/12 py-8 px-4 text-center space-y-1.5">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    پروفایل مشابهی یافت نشد
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    هیچ دو عضوی با شماره تماس یکسان یا نام یکسان وجود ندارد.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    پروفایل‌های زیر نام یا شماره تماس مشابه دارند. پروفایل اصلی را انتخاب کنید و در صورت تأیید، شماره‌ها، تاریخ تولد و یادداشت‌ها در یک پروفایل تجمیع می‌شوند:
                  </p>

                  {similarGroups.map((group) => {
                    const isChecked = selectedMergeGroupKeys.includes(group.key);
                    const primaryId =
                      primaryMemberIdByGroup[group.key] ?? group.members[0].id;
                    const reasonLabel =
                      group.hasSameName && group.hasSamePhone
                        ? 'نام و شماره یکسان'
                        : group.hasSamePhone
                        ? 'شماره تماس یکسان'
                        : 'نام یکسان';

                    return (
                      <div
                        key={group.key}
                        className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                          isChecked
                            ? 'border-violet-500/45 bg-violet-500/6'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0A0908]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                triggerHaptic('tap', hapticEnabled);
                                setSelectedMergeGroupKeys((prev) =>
                                  prev.includes(group.key)
                                    ? prev.filter((k) => k !== group.key)
                                    : [...prev, group.key]
                                );
                              }}
                              className="w-4 h-4 accent-violet-600 rounded cursor-pointer shrink-0"
                            />
                            <span className="text-xs font-extrabold text-violet-700 dark:text-violet-300">
                              {reasonLabel}
                            </span>
                            <span className="text-[0.6875rem] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                              ({toPersianDigits(group.members.length)} پروفایل)
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={() => handleConfirmMergeGroups([group.key])}
                            className="min-h-8 px-2.5 rounded-lg border border-violet-500/40 bg-violet-500/15 hover:bg-violet-500/25 text-violet-800 dark:text-violet-200 text-[0.6875rem] font-extrabold cursor-pointer shrink-0"
                          >
                            ادغام همین گروه
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {group.members.map((m, idx) => {
                            const isPrimary = m.id === primaryId;
                            const phones = getMemberPhones(m);
                            const birthDisplay = m.birthDate
                              ? formatBirthDateDisplay(m.birthDate)
                              : '';
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tap', hapticEnabled);
                                  setPrimaryMemberIdByGroup((prev) => ({
                                    ...prev,
                                    [group.key]: m.id,
                                  }));
                                }}
                                className={`w-full px-2.5 py-2 rounded-lg border text-right flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                  isPrimary
                                    ? 'border-amber-500/60 bg-amber-500/10'
                                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#141210] hover:border-slate-300 dark:hover:border-white/20'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <img
                                    src={m.avatarUrl || buildPortraitAvatarDataUrl(idx)}
                                    alt={m.name}
                                    className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-white/15 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                        {m.name}
                                      </span>
                                      {isPrimary && (
                                        <span className="text-[0.625rem] font-extrabold text-amber-700 dark:text-amber-300 shrink-0">
                                          (اصلی)
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                                      {[
                                        phones.length > 0
                                          ? phones.map(toPersianDigits).join('، ')
                                          : 'بدون شماره',
                                        birthDisplay || 'بدون تولد',
                                      ].join(' · ')}
                                    </div>
                                  </div>
                                </div>
                                {m.gender && (
                                  <span
                                    className={`text-[0.6875rem] font-bold shrink-0 ${
                                      m.gender === 'male'
                                        ? 'text-sky-600 dark:text-sky-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {m.gender === 'male' ? 'آقا' : 'خانم'}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            {similarGroups.length > 0 && (
              <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0E121B] flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowMergeModal(false)}
                  className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  disabled={selectedMergeGroupKeys.length === 0}
                  onClick={() => handleConfirmMergeGroups(selectedMergeGroupKeys)}
                  className="min-h-11 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed tabular-nums"
                >
                  <GitMerge className="w-4 h-4" />
                  <span>
                    تأیید و ادغام ({toPersianDigits(selectedMergeGroupKeys.length)} گروه)
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Minimal Share Members Modal */}
      {showShareMembersModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowShareMembersModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Share2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  اشتراک‌گذاری لیست اعضا
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowShareMembersModal(false)}
                className="min-h-9 min-w-9 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {(isFilterActive || readyMembers.length > 0) && (
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908]">
                  <button
                    type="button"
                    onClick={() => setMemberScope('all')}
                    className={`min-h-8 px-2 rounded-lg text-[0.7rem] font-extrabold cursor-pointer transition-colors tabular-nums ${
                      memberScope === 'all'
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    همه ({toPersianDigits(members.length)})
                  </button>
                  <button
                    type="button"
                    disabled={!isFilterActive}
                    onClick={() => setMemberScope('filtered')}
                    className={`min-h-8 px-2 rounded-lg text-[0.7rem] font-extrabold cursor-pointer disabled:opacity-35 transition-colors tabular-nums ${
                      memberScope === 'filtered'
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    فیلتر ({toPersianDigits(filteredMembers.length)})
                  </button>
                  <button
                    type="button"
                    disabled={readyMembers.length === 0}
                    onClick={() => setMemberScope('ready')}
                    className={`min-h-8 px-2 rounded-lg text-[0.7rem] font-extrabold cursor-pointer disabled:opacity-35 transition-colors tabular-nums ${
                      memberScope === 'ready'
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    آماده ({toPersianDigits(readyMembers.length)})
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={scopedMembers.length === 0}
                  onClick={() => void handleShareMembersReadable()}
                  className="w-full min-h-11 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                >
                  <Share2 className="w-4 h-4" />
                  <span>ارسال مستقیم در پیام‌رسان‌ها ({toPersianDigits(scopedMembers.length)} نفر)</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={scopedMembers.length === 0}
                    onClick={() => void handleCopyMembersReadable()}
                    className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] hover:border-sky-500/45 text-xs font-extrabold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>کپی متن لیست</span>
                  </button>

                  <button
                    type="button"
                    disabled={scopedMembers.length === 0}
                    onClick={() => void handleShareMembersJsonFile()}
                    className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] hover:border-emerald-500/45 text-xs font-extrabold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>اشتراک فایل JSON</span>
                  </button>
                </div>
              </div>

              {shareFeedback && (
                <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-800 dark:text-sky-200">
                  {shareFeedback}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Minimal Export Members Modal */}
      {showExportMembersModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowExportMembersModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  اکسپورت لیست اعضا
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowExportMembersModal(false)}
                className="min-h-9 min-w-9 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {(isFilterActive || readyMembers.length > 0) && (
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908]">
                  <button
                    type="button"
                    onClick={() => setMemberScope('all')}
                    className={`min-h-8 px-2 rounded-lg text-[0.7rem] font-extrabold cursor-pointer transition-colors tabular-nums ${
                      memberScope === 'all'
                        ? 'bg-emerald-500 text-slate-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    همه ({toPersianDigits(members.length)})
                  </button>
                  <button
                    type="button"
                    disabled={!isFilterActive}
                    onClick={() => setMemberScope('filtered')}
                    className={`min-h-8 px-2 rounded-lg text-[0.7rem] font-extrabold cursor-pointer disabled:opacity-35 transition-colors tabular-nums ${
                      memberScope === 'filtered'
                        ? 'bg-emerald-500 text-slate-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    فیلتر ({toPersianDigits(filteredMembers.length)})
                  </button>
                  <button
                    type="button"
                    disabled={readyMembers.length === 0}
                    onClick={() => setMemberScope('ready')}
                    className={`min-h-8 px-2 rounded-lg text-[0.7rem] font-extrabold cursor-pointer disabled:opacity-35 transition-colors tabular-nums ${
                      memberScope === 'ready'
                        ? 'bg-emerald-500 text-slate-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    آماده ({toPersianDigits(readyMembers.length)})
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={scopedMembers.length === 0}
                  onClick={() => void handleExportMembersJson()}
                  className="min-h-11 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>فایل JSON (کامل)</span>
                </button>

                <button
                  type="button"
                  disabled={scopedMembers.length === 0}
                  onClick={() => void handleExportMembersCsv()}
                  className="min-h-11 px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 disabled:opacity-45 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>فایل CSV (اکسل)</span>
                </button>

                <button
                  type="button"
                  disabled={scopedMembers.length === 0}
                  onClick={() => void handleCopyMembersData('json')}
                  className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] hover:border-emerald-500/45 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی کد JSON</span>
                </button>

                <button
                  type="button"
                  disabled={scopedMembers.length === 0}
                  onClick={() => void handleCopyMembersData('csv')}
                  className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] hover:border-emerald-500/45 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی جدول CSV</span>
                </button>
              </div>

              {exportFeedback && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  {exportFeedback}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Minimal Import Members Modal */}
      {showImportMembersModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowImportMembersModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FileUp className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  ایمپورت و ادغام اعضا
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowImportMembersModal(false)}
                className="min-h-9 min-w-9 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-2">
                <label className="min-h-10 px-3 rounded-xl border border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>انتخاب فایل JSON / CSV</span>
                  <input
                    type="file"
                    accept=".json,.csv,.txt,application/json,text/csv,text/plain"
                    onChange={(e) => void handleImportMembersFileChange(e)}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  disabled={isPickingContacts}
                  onClick={() => {
                    setShowImportMembersModal(false);
                    void handleImportFromPhonebook();
                  }}
                  className="min-h-10 px-3 rounded-xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 disabled:opacity-45 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Contact className="w-4 h-4 shrink-0" />
                  <span>دفترتلفن گوشی</span>
                </button>
              </div>

              <textarea
                rows={4}
                dir="auto"
                value={importTextInput}
                onChange={(e) => {
                  setImportTextInput(e.target.value);
                  if (importError) setImportError(null);
                }}
                placeholder="محتوای فایل JSON یا CSV اعضا را اینجا پیست کنید یا از بالا فایل انتخاب کنید..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] p-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 resize-y"
              />

              {importTextInput.trim() && !importError && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs font-bold tabular-nums ${
                    parsedImportSummary.error
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                  }`}
                >
                  {parsedImportSummary.error
                    ? parsedImportSummary.error
                    : `${toPersianDigits(parsedImportSummary.count)} عضو معتبر آماده ایمپورت است.`}
                </div>
              )}

              {importError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                  {importError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908]">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`min-h-9 px-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    importMode === 'merge'
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ادغام با لیست فعلی
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`min-h-9 px-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    importMode === 'replace'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  جایگزینی کل لیست
                </button>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0E121B] flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowImportMembersModal(false)}
                className="min-h-10 px-4 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={!importTextInput.trim() || Boolean(parsedImportSummary.error)}
                onClick={handleConfirmImportMembers}
                className="min-h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed tabular-nums"
              >
                <FileUp className="w-4 h-4" />
                <span>
                  {importMode === 'merge' ? 'ایمپورت و ادغام' : 'جایگزینی اعضا'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { createCafeMember } from '../../utils/cafeMemberFactory';
