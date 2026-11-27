import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Coffee,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CafeMember, HomeLobbyPlayer } from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import { generateLocalId, toPersianDigits } from '../../utils/persian';

interface CafeMembersScreenProps {
  members: CafeMember[];
  lobbyPlayers: HomeLobbyPlayer[];
  hapticEnabled?: boolean;
  onAddMember: (name: string, phone: string, alsoAddToLobby: boolean) => void;
  onUpdateMember: (member: CafeMember) => void;
  onDeleteMember: (memberId: string) => void;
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
  onToggleLobbyMember,
  onAddAllToLobby,
  onClearLobby,
  onBack,
  onStartScenarioSetup,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [addToLobbyOnCreate, setAddToLobbyOnCreate] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const lobbyMemberIds = useMemo(
    () => new Set(lobbyPlayers.map((p) => p.memberId).filter(Boolean) as string[]),
    [lobbyPlayers]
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

  const handleSubmitNewMember = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanPhone = phoneInput.trim();
    if (!cleanName) return;
    triggerHaptic('confirm', hapticEnabled);
    onAddMember(cleanName, cleanPhone, addToLobbyOnCreate);
    setNameInput('');
    setPhoneInput('');
  };

  const startEdit = (member: CafeMember) => {
    triggerHaptic('tap', hapticEnabled);
    setEditingId(member.id);
    setEditName(member.name);
    setEditPhone(member.phone);
  };

  const saveEdit = (member: CafeMember) => {
    const cleanName = editName.trim();
    if (!cleanName) return;
    triggerHaptic('confirm', hapticEnabled);
    onUpdateMember({
      ...member,
      name: cleanName,
      phone: editPhone.trim(),
    });
    setEditingId(null);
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

          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
            {toPersianDigits(members.length)} عضو
          </span>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 flex-1 flex flex-col gap-5">
        {/* Add New Member Card */}
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#121620]/95 p-4 sm:p-5 shadow-xs dark:shadow-none">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>ثبت عضو جدید کافه</span>
          </h2>

          <form onSubmit={handleSubmitNewMember} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="نام و نام خانوادگی یا لقب"
                className="min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
              />
              <input
                type="tel"
                dir="ltr"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="0912..."
                className="min-h-[46px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none min-h-[40px]">
                <input
                  type="checkbox"
                  checked={addToLobbyOnCreate}
                  onChange={(e) => setAddToLobbyOnCreate(e.target.checked)}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
                <span>افزودن هم‌زمان به لیست بازیکنان صفحه اصلی</span>
              </label>

              <button
                type="submit"
                disabled={!nameInput.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت عضو</span>
              </button>
            </div>
          </form>
        </section>

        {/* Members List */}
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#121620]/95 p-4 sm:p-5 shadow-xs dark:shadow-none space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>لیست اعضا و حضور در بازی</span>
            </h2>

            {members.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('confirm', hapticEnabled);
                    onAddAllToLobby();
                  }}
                  className="min-h-[36px] px-3 rounded-lg border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-xs font-bold text-emerald-800 dark:text-emerald-200 cursor-pointer whitespace-nowrap"
                >
                  افزودن همه به بازی
                </button>
                {lobbyPlayers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', hapticEnabled);
                      onClearLobby();
                    }}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    خالی کردن لیست بازی
                  </button>
                )}
              </div>
            )}
          </div>

          {members.length >= 4 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو بر اساس نام یا شماره تماس..."
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] pr-10 pl-3.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
              />
            </div>
          )}

          {members.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/12 py-8 px-4 text-center space-y-1.5">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                هنوز عضوی در لیست کافه ثبت نشده است
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                نام و شماره تماس بازیکنان ثابت کافه را در بالا ثبت کنید تا برای هر سناریو با یک لمس به لیست بازی اضافه شوند.
              </p>
            </div>
          ) : filteredMembers.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              عضوی با این مشخصات یافت نشد.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/8">
              {filteredMembers.map((member) => {
                const isInLobby = lobbyMemberIds.has(member.id);
                const isEditing = editingId === member.id;

                return (
                  <div
                    key={member.id}
                    className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="نام عضو"
                          className="flex-1 min-w-[130px] min-h-[40px] rounded-xl border border-amber-500/60 bg-slate-50 dark:bg-[#090B10] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                        <input
                          type="tel"
                          dir="ltr"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="شماره تماس"
                          className="w-36 min-h-[40px] rounded-xl border border-amber-500/60 bg-slate-50 dark:bg-[#090B10] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 text-left tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(member)}
                          className="min-h-[40px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          ذخیره
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                          aria-label="انصراف"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {member.name}
                          </div>
                          {member.phone ? (
                            <a
                              href={`tel:${member.phone}`}
                              className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 mt-0.5 tabular-nums"
                              dir="ltr"
                            >
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{toPersianDigits(member.phone)}</span>
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              بدون شماره تماس
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap', hapticEnabled);
                              onToggleLobbyMember(member);
                            }}
                            className={`min-h-[42px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              isInLobby
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                : 'border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/22 text-amber-800 dark:text-amber-200'
                            }`}
                          >
                            {isInLobby ? (
                              <>
                                <Check className="w-4 h-4 shrink-0" strokeWidth={2.5} />
                                <span>آماده در لیست</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-4 h-4 shrink-0" />
                                <span>افزودن به بازی</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => startEdit(member)}
                            className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
                            aria-label={`ویرایش ${member.name}`}
                            title="ویرایش"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap', hapticEnabled);
                              onDeleteMember(member.id);
                            }}
                            className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] hover:bg-red-500/10 flex items-center justify-center text-slate-400 hover:text-red-500 cursor-pointer"
                            aria-label={`حذف ${member.name}`}
                            title="حذف عضو"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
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
              {toPersianDigits(lobbyPlayers.length)} نفر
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
            {lobbyPlayers.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('confirm', hapticEnabled);
                  onStartScenarioSetup();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
              >
                انتخاب سناریو ({toPersianDigits(lobbyPlayers.length)})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export function createCafeMember(name: string, phone: string): CafeMember {
  return {
    id: generateLocalId('member'),
    name: name.trim(),
    phone: phone.trim(),
    createdAt: Date.now(),
  };
}
