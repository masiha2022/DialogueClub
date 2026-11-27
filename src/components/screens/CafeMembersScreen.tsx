import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  CheckCheck,
  Coffee,
  Copy,
  Download,
  FileText,
  FileUp,
  GitMerge,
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
import { CafeMember, HomeLobbyPlayer } from '../../types/game';
import { compressImageFileToDataUrl } from '../../utils/backdrop';
import {
  downloadCafeMembersBackup,
  parseCafeMembersImport,
  serializeCafeMembersBackup,
} from '../../utils/cafeMembersBackup';
import { triggerHaptic } from '../../utils/haptics';
import {
  generateLocalId,
  normalizePhoneForMatch,
  toPersianDigits,
} from '../../utils/persian';

interface CafeMembersScreenProps {
  members: CafeMember[];
  lobbyPlayers: HomeLobbyPlayer[];
  hapticEnabled?: boolean;
  onAddMember: (
    name: string,
    phone: string,
    alsoAddToLobby: boolean,
    avatarUrl?: string,
    notes?: string
  ) => void;
  onUpdateMember: (member: CafeMember) => void;
  onDeleteMember: (memberId: string) => void;
  onImportMembers: (
    incoming: CafeMember[],
    mode: 'merge' | 'replace'
  ) => { addedCount: number; updatedCount: number; totalCount: number };
  onToggleLobbyMember: (member: CafeMember) => void;
  onAddAllToLobby: () => void;
  onClearLobby: () => void;
  onBack: () => void;
  onStartScenarioSetup: () => void;
}

export const CafeMembersScreen: React.FC<CafeMembersScreenProps> = ({
  members,
  lobbyPlayers,
  hapticEnabled = false,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onImportMembers,
  onToggleLobbyMember,
  onAddAllToLobby,
  onClearLobby,
  onBack,
  onStartScenarioSetup,
}) => {
  // Add Member modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [avatarInput, setAvatarInput] = useState<string>('');
  const [addToLobbyOnCreate, setAddToLobbyOnCreate] = useState(true);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);

  // Search & Edit Profile modal state
  const [searchQuery, setSearchQuery] = useState('');
  const [editingMember, setEditingMember] = useState<CafeMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editAvatar, setEditAvatar] = useState<string>('');
  const [editingFallbackIdx, setEditingFallbackIdx] = useState(0);

  // Export / Import / Merge modal state
  const [showExportModal, setShowExportModal] = useState(false);
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState<string | null>(null);
  const [backupBanner, setBackupBanner] = useState<string | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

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

  const allMembersInLobby = useMemo(
    () => members.length > 0 && members.every((m) => lobbyMemberIds.has(m.id)),
    [members, lobbyMemberIds]
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        toPersianDigits(m.phone).includes(q)
    );
  }, [members, searchQuery]);

  const membersWithPhone = useMemo(
    () => members.filter((m) => Boolean(normalizePhoneForMatch(m.phone))),
    [members]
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
    setNotesInput('');
    setAvatarInput('');
    setAddToLobbyOnCreate(true);
    setShowAddModal(true);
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
    triggerHaptic('confirm', hapticEnabled);
    onAddMember(
      cleanName,
      cleanPhone,
      addToLobbyOnCreate,
      avatarInput || buildPortraitAvatarDataUrl(members.length),
      cleanNotes || undefined
    );
    setNameInput('');
    setPhoneInput('');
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
    setEditNotes(member.notes ?? '');
    setEditAvatar(member.avatarUrl || buildPortraitAvatarDataUrl(fallbackIndex));
  };

  const handleSaveEditProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    const cleanName = editName.trim();
    if (!cleanName) return;
    triggerHaptic('confirm', hapticEnabled);
    onUpdateMember({
      ...editingMember,
      name: cleanName,
      phone: editPhone.trim(),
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

  const parsedImportPreview = useMemo(() => {
    if (!importText.trim()) return null;
    try {
      return { members: parseCafeMembersImport(importText), error: null };
    } catch (err) {
      return {
        members: null,
        error: err instanceof Error ? err.message : 'فایل معتبر نیست',
      };
    }
  }, [importText]);

  const handleCopyBackup = async () => {
    const json = serializeCafeMembersBackup(members);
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
    triggerHaptic('confirm', hapticEnabled);
    setCopiedBackup(true);
    window.setTimeout(() => setCopiedBackup(false), 2000);
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result ?? ''));
      setImportError(null);
    };
    reader.readAsText(file);
  };

  const handleApplyImport = () => {
    try {
      const incoming = parseCafeMembersImport(importText);
      const summary = onImportMembers(incoming, importMode);
      triggerHaptic('confirm', hapticEnabled);
      setShowImportModal(false);
      setImportText('');
      setImportError(null);
      if (importMode === 'merge') {
        setBackupBanner(
          `مرج انجام شد: ${toPersianDigits(summary.addedCount)} عضو جدید اضافه و ${toPersianDigits(summary.updatedCount)} عضو به‌روزرسانی شد.`
        );
      } else {
        setBackupBanner(
          `بانک اعضا با ${toPersianDigits(summary.totalCount)} عضو جایگزین شد.`
        );
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'خطا در پردازش فایل پشتیبان');
    }
  };

  return (
    <div className="relative z-10 min-h-dvh w-full overflow-x-hidden flex flex-col bg-transparent text-slate-900 dark:text-slate-100 pb-safe pb-24 transition-colors">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-white/85 dark:bg-[#090B10]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-3 sm:px-6">
        <div className="w-full max-w-4xl mx-auto h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onBack();
              }}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="بازگشت به صفحه اصلی"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Coffee className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                کافه و اعضا
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap ml-0.5">
              {toPersianDigits(members.length)} عضو
            </span>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                setShowExportModal(true);
              }}
              className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
              aria-label="اکسپورت بانک اعضا"
              title="اکسپورت بانک اعضا"
            >
              <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                setImportError(null);
                setImportMode('merge');
                setShowImportModal(true);
              }}
              className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
              aria-label="ایمپورت یا مرج بانک اعضا"
              title="ایمپورت یا مرج بانک اعضا"
            >
              <FileUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs transition-colors cursor-pointer shrink-0"
              aria-label="افزودن عضو جدید"
              title="افزودن عضو جدید"
            >
              <Plus className="w-5 h-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 flex-1 flex flex-col gap-4">
        {backupBanner && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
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
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#121620]/95 p-4 sm:p-5 shadow-xs dark:shadow-none space-y-3.5">
          {members.length > 0 && (
            <div className="flex items-center gap-2">
              {members.length >= 4 ? (
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجو بر اساس نام یا شماره موبایل..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] pr-10 pl-3.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                  />
                </div>
              ) : (
                <div className="flex-1" />
              )}

              <button
                type="button"
                onClick={openGroupSmsModal}
                disabled={membersWithPhone.length === 0}
                className="min-h-[44px] px-3 rounded-xl border border-blue-500/35 bg-blue-500/12 hover:bg-blue-500/20 disabled:opacity-45 text-blue-700 dark:text-blue-300 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0"
                aria-label="ارسال پیام گروهی برای همه اعضا"
                title="ارسال پیام گروهی برای همه اعضا"
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span>پیام گروهی</span>
              </button>

              <button
                type="button"
                aria-pressed={allMembersInLobby}
                onClick={() => {
                  triggerHaptic('confirm', hapticEnabled);
                  if (allMembersInLobby) {
                    onClearLobby();
                  } else {
                    onAddAllToLobby();
                  }
                }}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer transition-colors shrink-0 ${
                  allMembersInLobby
                    ? 'border-emerald-500 bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                    : 'border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                }`}
                aria-label={allMembersInLobby ? 'لغو انتخاب همه بازیکنان' : 'تیک برای همه بازیکنان'}
                title={allMembersInLobby ? 'لغو انتخاب همه بازیکنان' : 'تیک برای همه بازیکنان'}
              >
                <CheckCheck className="w-5 h-5" strokeWidth={2.3} />
              </button>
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
              عضوی با این مشخصات یافت نشد.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/8">
              {filteredMembers.map((member, idx) => {
                const isInLobby = lobbyMemberIds.has(member.id);
                const avatarSrc = member.avatarUrl || buildPortraitAvatarDataUrl(idx);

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
                        className={`min-h-[44px] px-2.5 rounded-xl border text-sm truncate min-w-0 flex-1 text-right transition-colors cursor-pointer ${
                          isInLobby
                            ? 'bg-emerald-500/18 dark:bg-emerald-500/22 border-emerald-500/45 text-emerald-900 dark:text-emerald-200 font-extrabold'
                            : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-white/5 text-slate-900 dark:text-slate-100 font-bold'
                        }`}
                      >
                        {member.name}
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
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#090B10]/95 backdrop-blur-md px-4 py-3 pb-safe">
        <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            آماده بازی در صفحه اصلی:{' '}
            <span className="text-amber-600 dark:text-amber-400 font-extrabold">
              {toPersianDigits(readyPlayersCount)} نفر
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onBack();
              }}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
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
                className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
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
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                  />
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
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 text-left tabular-nums focus:outline-none focus:border-amber-500"
                  />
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
      {/* Export Cafe Members Modal */}
      {showExportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowExportModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>اکسپورت بانک اطلاعات اعضا</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
              فایل پشتیبان شامل {toPersianDigits(members.length)} عضو (نام، شماره تماس، عکس پروفایل و توضیحات) برای انتقال یا ادغام در دستگاه دیگر آماده است.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={members.length === 0}
                onClick={() => {
                  triggerHaptic('confirm', hapticEnabled);
                  downloadCafeMembersBackup(members);
                  setShowExportModal(false);
                  setBackupBanner('فایل پشتیبان بانک اعضا دانلود شد.');
                }}
                className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>دانلود فایل (.json)</span>
              </button>

              <button
                type="button"
                disabled={members.length === 0}
                onClick={() => void handleCopyBackup()}
                className="min-h-[46px] rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-45 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedBackup ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>کپی متن پشتیبان</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import / Merge Cafe Members Modal */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowImportModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] p-5 shadow-2xl space-y-3.5 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <FileUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>ایمپورت و مرج بانک اعضا</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              ref={importFileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              onChange={handleImportFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => importFileInputRef.current?.click()}
              className="w-full min-h-[44px] rounded-xl border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileUp className="w-4 h-4" />
              <span>انتخاب فایل پشتیبان (.json)</span>
            </button>

            <textarea
              rows={4}
              dir="ltr"
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                if (importError) setImportError(null);
              }}
              placeholder='یا متن JSON فایل پشتیبان اعضا را اینجا Paste کنید...'
              className="w-full rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] p-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left focus:outline-none focus:border-amber-500 resize-y"
            />

            {parsedImportPreview?.members && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 tabular-nums">
                {toPersianDigits(parsedImportPreview.members.length)} عضو آماده درون‌ریزی شناسایی شد.
              </div>
            )}

            {(importError || (importText.trim() && parsedImportPreview?.error)) && (
              <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-200">
                {importError || parsedImportPreview?.error}
              </div>
            )}

            {/* Mode Switch: Merge vs Replace */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10]">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`min-h-[42px] rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  importMode === 'merge'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                }`}
              >
                <GitMerge className="w-3.5 h-3.5" />
                <span>مرج با لیست فعلی</span>
              </button>

              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`min-h-[42px] rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  importMode === 'replace'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>جایگزینی کامل</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {importMode === 'merge'
                ? 'در حالت مرج، اعضای جدید اضافه می‌شوند و اعضای تکراری (بر اساس شماره تماس یا نام) بدون حذف اطلاعات قبلی ادغام می‌گردند.'
                : 'در حالت جایگزینی کامل، تمام لیست فعلی اعضا با فایل انتخاب‌شده جایگزین می‌شود.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={!parsedImportPreview?.members}
                onClick={handleApplyImport}
                className="min-h-[42px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed"
              >
                {importMode === 'merge' ? 'مرج اعضا' : 'جایگزینی اعضا'}
              </button>
            </div>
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
    </div>
  );
};

export function createCafeMember(
  name: string,
  phone: string,
  avatarUrl?: string,
  fallbackVariant = 0,
  notes?: string
): CafeMember {
  return {
    id: generateLocalId('member'),
    name: name.trim(),
    phone: phone.trim(),
    avatarUrl: avatarUrl || buildPortraitAvatarDataUrl(fallbackVariant),
    notes: notes?.trim() || undefined,
    createdAt: Date.now(),
  };
}
