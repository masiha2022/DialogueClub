import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkPlus,
  Cake,
  Camera,
  Check,
  CheckCheck,
  Coffee,
  Copy,
  FileText,
  Filter,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { buildPortraitAvatarDataUrl } from '../../data/defaultCafeMembers';
import {
  CafeMember,
  HomeLobbyPlayer,
  MemberGender,
  SavedRoster,
} from '../../types/game';
import { compressImageFileToDataUrl } from '../../utils/backdrop';
import { triggerHaptic } from '../../utils/haptics';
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
  generateLocalId,
  normalizePhoneForMatch,
  toPersianDigits,
} from '../../utils/persian';

type MemberFilterTag =
  | 'ready'
  | 'male'
  | 'female'
  | 'no-phone'
  | 'has-phone'
  | 'no-birthdate'
  | 'has-birthdate';

interface CafeMembersScreenProps {
  members: CafeMember[];
  lobbyPlayers: HomeLobbyPlayer[];
  savedRosters: SavedRoster[];
  hapticEnabled?: boolean;
  onAddMember: (
    name: string,
    phone: string,
    alsoAddToLobby: boolean,
    avatarUrl?: string,
    notes?: string,
    gender?: MemberGender,
    birthDate?: string
  ) => void;
  onUpdateMember: (member: CafeMember) => void;
  onDeleteMember: (memberId: string) => void;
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
  onAddMember,
  onUpdateMember,
  onDeleteMember,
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
  // Add Member modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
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
  const [editPhone, setEditPhone] = useState('');
  const [editGender, setEditGender] = useState<MemberGender | undefined>(undefined);
  const [editBirthDay, setEditBirthDay] = useState('');
  const [editBirthMonth, setEditBirthMonth] = useState('');
  const [editBirthYear, setEditBirthYear] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editAvatar, setEditAvatar] = useState<string>('');
  const [editingFallbackIdx, setEditingFallbackIdx] = useState(0);

  // Saved Lists modal state
  const [showSavedListsModal, setShowSavedListsModal] = useState(false);
  const [rosterNameInput, setRosterNameInput] = useState('');
  const [saveListSource, setSaveListSource] = useState<'ready' | 'filtered'>('ready');
  const [backupBanner, setBackupBanner] = useState<string | null>(null);

  // Group SMS modal state
  const [showGroupSmsModal, setShowGroupSmsModal] = useState(false);
  const [groupMessageText, setGroupMessageText] = useState(
    'سلام! امشب دورهمی بازی مافیا در کافه دیالوگ برقراره. برای رزرو صندلی خبر بدید.'
  );
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [copiedGroupPhones, setCopiedGroupPhones] = useState(false);
  const [copiedGroupText, setCopiedGroupText] = useState(false);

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

  const membersWithPhone = useMemo(
    () => members.filter((m) => Boolean(normalizePhoneForMatch(m.phone))),
    [members]
  );

  const noPhoneCount = useMemo(
    () => members.filter((m) => !normalizePhoneForMatch(m.phone)).length,
    [members]
  );

  const noBirthDateCount = useMemo(
    () => members.filter((m) => !parseBirthDate(m.birthDate)).length,
    [members]
  );

  const hasBirthDateCount = useMemo(
    () => members.length - noBirthDateCount,
    [members.length, noBirthDateCount]
  );

  const todayJalali = useMemo(() => getTodayJalaliInIran(), []);
  const currentWeekJalaliDays = useMemo(() => getCurrentIranWeekJalaliDays(), []);

  const jalaliYears = useMemo(() => {
    const years: number[] = [];
    for (let y = todayJalali.year; y >= 1315; y--) {
      years.push(y);
    }
    return years;
  }, [todayJalali.year]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const wantReady = activeFilters.includes('ready');
    const wantMale = activeFilters.includes('male');
    const wantFemale = activeFilters.includes('female');
    const wantNoPhone = activeFilters.includes('no-phone');
    const wantHasPhone = activeFilters.includes('has-phone');
    const wantNoBirthDate = activeFilters.includes('no-birthdate');
    const wantHasBirthDate = activeFilters.includes('has-birthdate');

    return members.filter((m) => {
      if (wantReady && !lobbyMemberIds.has(m.id)) return false;
      if (wantMale && !wantFemale && m.gender !== 'male') return false;
      if (wantFemale && !wantMale && m.gender !== 'female') return false;
      if (wantMale && wantFemale && m.gender !== 'male' && m.gender !== 'female') {
        return false;
      }
      const hasPhone = Boolean(normalizePhoneForMatch(m.phone));
      if (wantNoPhone && !wantHasPhone && hasPhone) return false;
      if (wantHasPhone && !wantNoPhone && !hasPhone) return false;
      const hasBirthDate = Boolean(parseBirthDate(m.birthDate));
      if (wantNoBirthDate && !wantHasBirthDate && hasBirthDate) return false;
      if (wantHasBirthDate && !wantNoBirthDate && !hasBirthDate) return false;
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
      return (
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        toPersianDigits(m.phone).includes(q)
      );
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
        { key: 'ready', label: 'آماده بازی', count: readyMembers.length },
        { key: 'male', label: 'آقایان', count: maleCount },
        { key: 'female', label: 'خانم‌ها', count: femaleCount },
        { key: 'no-phone', label: 'بدون شماره', count: noPhoneCount },
        { key: 'has-phone', label: 'دارای شماره', count: membersWithPhone.length },
        { key: 'no-birthdate', label: 'بدون تولد', count: noBirthDateCount },
        { key: 'has-birthdate', label: 'دارای تولد', count: hasBirthDateCount },
      ] as const,
    [
      readyMembers.length,
      maleCount,
      femaleCount,
      noPhoneCount,
      membersWithPhone.length,
      noBirthDateCount,
      hasBirthDateCount,
    ]
  );

  const toggleFilterTag = (tag: MemberFilterTag) => {
    triggerHaptic('tap', hapticEnabled);
    setActiveFilters((prev) => {
      const next = prev.includes(tag)
        ? prev.filter((t) => t !== tag)
        : [...prev, tag];
      if (
        tag === 'no-birthdate' &&
        next.includes('no-birthdate') &&
        !next.includes('has-birthdate')
      ) {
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

  const selectedGroupPhones = useMemo(() => {
    const selectedSet = new Set(selectedGroupMemberIds);
    const seen = new Set<string>();
    const phones: string[] = [];
    for (const member of membersWithPhone) {
      if (!selectedSet.has(member.id)) continue;
      const cleanPhone = normalizePhoneForMatch(member.phone);
      if (cleanPhone && !seen.has(cleanPhone)) {
        seen.add(cleanPhone);
        phones.push(cleanPhone);
      }
    }
    return phones;
  }, [membersWithPhone, selectedGroupMemberIds]);

  const groupSmsHref = useMemo(() => {
    if (selectedGroupPhones.length === 0) return '#';
    const recipientList = selectedGroupPhones.join(',');
    const body = groupMessageText.trim();
    return body
      ? `sms:${recipientList}?body=${encodeURIComponent(body)}`
      : `sms:${recipientList}`;
  }, [selectedGroupPhones, groupMessageText]);

  const previewNewAvatar = avatarInput || buildPortraitAvatarDataUrl(members.length);

  const openGroupSmsModal = () => {
    triggerHaptic('tap', hapticEnabled);
    setSelectedGroupMemberIds(membersWithPhone.map((m) => m.id));
    setCopiedGroupPhones(false);
    setCopiedGroupText(false);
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
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement('textarea');
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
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
    setPhoneInput('');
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
    const cleanPhone = phoneInput.trim();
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
      cleanPhone,
      addToLobbyOnCreate,
      avatarInput || buildPortraitAvatarDataUrl(members.length),
      cleanNotes || undefined,
      genderInput,
      birthDate
    );
    setNameInput('');
    setPhoneInput('');
    setGenderInput(undefined);
    setBirthDayInput('');
    setBirthMonthInput('');
    setBirthYearInput('');
    setNotesInput('');
    setAvatarInput('');
    setShowAddModal(false);
  };

  const openEditProfile = (member: CafeMember, fallbackIndex: number) => {
    triggerHaptic('tap', hapticEnabled);
    setEditingMember(member);
    setEditingFallbackIdx(fallbackIndex);
    setEditName(member.name);
    setEditPhone(member.phone);
    setEditGender(member.gender);
    const parsedBirth = parseBirthDate(member.birthDate);
    setEditBirthDay(parsedBirth ? String(parsedBirth.day) : '');
    setEditBirthMonth(parsedBirth ? String(parsedBirth.month) : '');
    setEditBirthYear(parsedBirth?.year ? String(parsedBirth.year) : '');
    setEditNotes(member.notes ?? '');
    setEditAvatar(member.avatarUrl || buildPortraitAvatarDataUrl(fallbackIndex));
  };

  const handleSaveEditProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    const cleanName = editName.trim();
    if (!cleanName) return;
    const birthDate = buildBirthDateString(
      editBirthMonth ? Number(editBirthMonth) : undefined,
      editBirthDay ? Number(editBirthDay) : undefined,
      editBirthYear ? Number(editBirthYear) : undefined
    );
    triggerHaptic('confirm', hapticEnabled);
    onUpdateMember({
      ...editingMember,
      name: cleanName,
      phone: editPhone.trim(),
      gender: editGender,
      birthDate,
      notes: editNotes.trim() || undefined,
      avatarUrl: editAvatar || editingMember.avatarUrl,
    });
    setEditingMember(null);
  };

  const handleDeleteFromEdit = () => {
    if (!editingMember) return;
    triggerHaptic('tap', hapticEnabled);
    onDeleteMember(editingMember.id);
    setEditingMember(null);
  };

  return (
    <div
      className="relative z-10 min-h-dvh w-full overflow-x-hidden flex flex-col bg-transparent text-slate-900 dark:text-slate-100 transition-colors"
      style={{ paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom))' }}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-white/85 dark:bg-[#090B10]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-3 sm:px-6">
        <div className="w-full max-w-4xl mx-auto h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onBack();
              }}
              className="min-h-10 min-w-10 sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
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
                  : 'border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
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

            {/* Group SMS Button */}
            <button
              type="button"
              onClick={openGroupSmsModal}
              disabled={membersWithPhone.length === 0}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-blue-500/35 bg-blue-500/12 hover:bg-blue-500/20 disabled:opacity-45 text-blue-700 dark:text-blue-300 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              aria-label="ارسال پیام گروهی برای همه اعضا"
              title="ارسال پیام گروهی"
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

            {showFilterMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowFilterMenu(false)}
                />
                <div className="absolute left-0 top-full mt-2 z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#121620] p-3 shadow-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Filter className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>فیلتر نمایش (چندانتخابی)</span>
                    </span>
                    {hasAnyListFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', hapticEnabled);
                          setActiveFilters([]);
                          setBirthDateFilter({});
                        }}
                        className="text-[0.6875rem] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        حذف همه
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        setActiveFilters([]);
                        setBirthDateFilter({});
                      }}
                      className={`min-h-10 px-2.5 rounded-xl border text-[0.75rem] font-bold flex items-center justify-between gap-1 cursor-pointer transition-colors tabular-nums ${
                        !hasAnyListFilter
                          ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate">همه</span>
                      <span
                        className={`text-[0.6875rem] ${
                          !hasAnyListFilter
                            ? 'text-slate-900/80'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {toPersianDigits(members.length)}
                      </span>
                    </button>

                    {filterOptions.map((opt) => {
                      const active = activeFilters.includes(opt.key);
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleFilterTag(opt.key)}
                          className={`min-h-10 px-2 rounded-xl border text-[0.75rem] font-bold flex items-center justify-between gap-1 cursor-pointer transition-colors tabular-nums ${
                            active
                              ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                              : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className="flex items-center gap-1 min-w-0">
                            <span
                              className={`w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
                                active
                                  ? 'border-slate-950/35 bg-slate-950 text-amber-400'
                                  : 'border-slate-300 dark:border-white/25'
                              }`}
                            >
                              {active && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                            </span>
                            <span className="truncate">{opt.label}</span>
                          </span>
                          <span
                            className={`text-[0.6875rem] shrink-0 ${
                              active ? 'text-slate-900/80' : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {toPersianDigits(opt.count)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Birth Date Filter */}
                  <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5">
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
                        className={`min-h-8 px-1.5 rounded-lg border text-[0.6875rem] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                          birthDateFilter.preset === 'today'
                            ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                            : 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        <Cake className="w-3 h-3 shrink-0" />
                        <span>تولد امروز</span>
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
                        className={`min-h-8 px-1.5 rounded-lg border text-[0.6875rem] font-bold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap ${
                          birthDateFilter.preset === 'week'
                            ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                            : 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        <span>تولد این هفته</span>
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
                        className={`min-h-8 px-1.5 rounded-lg border text-[0.6875rem] font-bold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap ${
                          birthDateFilter.preset === 'month'
                            ? 'border-amber-500 bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                            : 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        <span>تولد این ماه</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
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
                        className="min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-1.5 text-[0.75rem] font-bold text-slate-800 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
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
                        className="min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-1.5 text-[0.75rem] font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-amber-500"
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
                        className="min-h-9 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-1.5 text-[0.75rem] font-bold text-slate-800 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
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
                    className="w-full min-h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer tabular-nums"
                  >
                    نمایش ({toPersianDigits(filteredMembers.length)} نفر)
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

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
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#121620]/95 p-3 sm:p-4 shadow-xs dark:shadow-none space-y-2.5">
          {members.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجو..."
                    className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] pr-9 pl-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleOpenSavedListsModal}
                  className="min-h-11 px-3 rounded-xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                  aria-label="ذخیره و مدیریت لیست‌ها"
                  title="ذخیره و مدیریت لیست‌ها"
                >
                  <Bookmark className="w-4 h-4 shrink-0" />
                  <span>لیست‌ها</span>
                </button>
              </div>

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
          )}

          {members.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/12 py-8 px-4 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                هنوز عضوی در لیست کافه ثبت نشده است
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                برای ثبت عضو جدید، دکمه + در بالای صفحه را بزنید.
              </p>
            </div>
          ) : filteredMembers.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              عضوی با این فیلتر یافت نشد.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/8">
              {filteredMembers.map((member, idx) => {
                const isInLobby = lobbyMemberIds.has(member.id);
                const avatarSrc = member.avatarUrl || buildPortraitAvatarDataUrl(idx);
                const hasValidBirthDate = Boolean(parseBirthDate(member.birthDate));

                return (
                  <div
                    key={member.id}
                    className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openEditProfile(member, idx)}
                        className="shrink-0 rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                        aria-label={`پروفایل ${member.name}`}
                        title="مشاهده و ویرایش پروفایل"
                      >
                        <img
                          src={avatarSrc}
                          alt={member.name}
                          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border transition-all bg-slate-100 dark:bg-[#161B28] ${
                            isInLobby
                              ? 'border-emerald-500 ring-2 ring-emerald-500/40'
                              : 'border-slate-200 dark:border-white/15'
                          }`}
                        />
                      </button>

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
                          {!hasValidBirthDate && (
                            <span className="inline-flex items-center gap-1 text-[0.625rem] font-semibold text-amber-700/90 dark:text-amber-300/90 leading-tight">
                              <AlertCircle className="w-2.5 h-2.5 shrink-0" />
                              <span>بدون تاریخ تولد</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isBirthdayTodayInIran(member.birthDate, todayJalali) && (
                            <span
                              className="inline-flex items-center justify-center text-rose-600 dark:text-rose-400"
                              title="تولد امروز"
                              aria-label="تولد امروز"
                            >
                              <Cake className="w-4 h-4 shrink-0" />
                            </span>
                          )}
                          {hasBirthdayFilter && member.birthDate && (
                            <span className="text-[0.6875rem] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatBirthDateDisplay(member.birthDate)}
                            </span>
                          )}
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
                      {member.phone && (
                        <a
                          href={`tel:${member.phone}`}
                          role="button"
                          aria-label={`تماس با ${member.name}`}
                          title={`تماس با ${member.name}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center transition-colors shrink-0"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditProfile(member, idx)}
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
                        aria-label={`ویرایش پروفایل ${member.name}`}
                        title="ویرایش پروفایل"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Bottom Ready Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#090B10]/95 backdrop-blur-md px-3.5 py-2.5 pb-safe">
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
              className="min-h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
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
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] p-5 shadow-2xl space-y-4"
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
                  className="w-16 h-16 rounded-full object-cover border-2 border-amber-500/45 shrink-0 bg-slate-100 dark:bg-[#090B10]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer">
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
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    نام و نام خانوادگی
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="مثلاً: سینا راد"
                    autoFocus
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    شماره موبایل
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="0912..."
                    className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                  />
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
                              : 'border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300'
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
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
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
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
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
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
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
                    className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 resize-none"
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

      {/* Member Profile & Edit Modal (includes Notes + Delete) */}
      {editingMember && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setEditingMember(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>پروفایل و ویرایش عضو</span>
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

            <form onSubmit={handleSaveEditProfile} className="space-y-3.5">
              {/* Avatar Picker */}
              <div className="flex items-center gap-3.5">
                <img
                  src={editAvatar || buildPortraitAvatarDataUrl(editingFallbackIdx)}
                  alt={editName || editingMember.name}
                  className="w-16 h-16 rounded-full object-cover border-2 border-amber-500/45 shrink-0 bg-slate-100 dark:bg-[#090B10]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer">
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
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    شماره موبایل
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="0912..."
                    className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 text-left tabular-nums focus:outline-none focus:border-amber-500"
                  />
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
                              : 'border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300'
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
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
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
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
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
                      className="min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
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
                    className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 resize-none"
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
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                  ارسال پیام گروهی به اعضا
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
                      'سلام! امشب دورهمی بازی مافیا در کافه دیالوگ برقراره. برای رزرو صندلی خبر بدید.'
                    )
                  }
                  className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] hover:border-amber-500/50 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  دعوت سانس امشب
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGroupMessageText(
                      'سلام! سانس جدید بازی مافیا تا دقایقی دیگر شروع می‌شود. لطفاً سر میز حاضر باشید.'
                    )
                  }
                  className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] hover:border-amber-500/50 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  شروع سانس جدید
                </button>
              </div>

              {/* Message Textarea */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  متن پیام گروهی
                </label>
                <textarea
                  rows={3}
                  value={groupMessageText}
                  onChange={(e) => setGroupMessageText(e.target.value)}
                  placeholder="متن پیام برای ارسال به اعضا..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              {/* Recipients Controls */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">
                    گیرندگان ({toPersianDigits(selectedGroupPhones.length)} از{' '}
                    {toPersianDigits(membersWithPhone.length)} عضو شماره‌دار)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedGroupMemberIds(membersWithPhone.map((m) => m.id))
                      }
                      className="min-h-[30px] px-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      همه ({toPersianDigits(membersWithPhone.length)})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedGroupMemberIds(
                          membersWithPhone
                            .filter((m) => lobbyMemberIds.has(m.id))
                            .map((m) => m.id)
                        )
                      }
                      className="min-h-[30px] px-2 rounded-lg border border-amber-500/35 bg-amber-500/10 text-[11px] font-bold text-amber-700 dark:text-amber-300 cursor-pointer"
                    >
                      آماده بازی
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedGroupMemberIds([])}
                      className="min-h-[30px] px-2 rounded-lg border border-slate-200 dark:border-white/12 text-[11px] font-bold text-slate-500 dark:text-slate-400 cursor-pointer"
                    >
                      لغو همه
                    </button>
                  </div>
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#090B10]/70">
                  {membersWithPhone.map((member) => {
                    const checked = selectedGroupMemberIds.includes(member.id);
                    return (
                      <label
                        key={member.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-white/5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleGroupMember(member.id)}
                            className="w-4 h-4 accent-blue-600 rounded cursor-pointer shrink-0"
                          />
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {member.name}
                          </span>
                        </div>
                        <span
                          dir="ltr"
                          className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0"
                        >
                          {toPersianDigits(normalizePhoneForMatch(member.phone))}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Copy Helpers + Primary Send SMS */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={selectedGroupPhones.length === 0}
                    onClick={() =>
                      void handleCopyGroupText(selectedGroupPhones.join(', '), 'phones')
                    }
                    className="min-h-[40px] px-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-45 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
                    onClick={() => void handleCopyGroupText(groupMessageText.trim(), 'text')}
                    className="min-h-[40px] px-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-45 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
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

                {selectedGroupPhones.length > 0 ? (
                  <a
                    href={groupSmsHref}
                    onClick={() => triggerHaptic('confirm', hapticEnabled)}
                    className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      ارسال پیامک گروهی ({toPersianDigits(selectedGroupPhones.length)} نفر)
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full min-h-[46px] rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-400 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span>حداقل یک عضو شماره‌دار انتخاب کنید</span>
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
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden"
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
                        : 'border-slate-200 dark:border-white/12 bg-white dark:bg-[#090B10] text-slate-700 dark:text-slate-300'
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
                        : 'border-slate-200 dark:border-white/12 bg-white dark:bg-[#090B10] text-slate-700 dark:text-slate-300'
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
                    className="flex-1 min-w-0 min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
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
                      className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#090B10]/80 p-3 space-y-2"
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
                          className="min-h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161B28] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 font-bold text-xs cursor-pointer whitespace-nowrap"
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
    </div>
  );
};

export function createCafeMember(
  name: string,
  phone: string,
  avatarUrl?: string,
  fallbackVariant = 0,
  notes?: string,
  gender?: MemberGender,
  birthDate?: string
): CafeMember {
  return {
    id: generateLocalId('member'),
    name: name.trim(),
    phone: phone.trim(),
    gender,
    birthDate,
    avatarUrl: avatarUrl || buildPortraitAvatarDataUrl(fallbackVariant),
    notes: notes?.trim() || undefined,
    createdAt: Date.now(),
  };
}
