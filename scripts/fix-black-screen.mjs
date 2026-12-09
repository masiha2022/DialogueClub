import fs from 'node:fs';

const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // ۱. حذف هرگونه ایمپورت اضافی که ممکن است در بالای فایل تزریق شده باشد
  cm = cm.replace(/^import\s+\{[^}]*ROLE[^}]*\}\s+from\s+['"][^'"]+['"];\r?\n/gm, '');

  // ۲. حذف ClipboardPaste و جایگزینی با آیکون مطمئن FileUp
  cm = cm.replace(/ClipboardPaste,?\s*/g, '');
  cm = cm.replaceAll('<ClipboardPaste ', '<FileUp ');

  // ۳. بازنویسی تمیز و بدون خطای بخش ۴ کارت (پشتیبان، بازیابی، کپی، پیست)
  const startMarker = cm.includes('{/* مرکز یکپارچه پشتیبان، بازیابی، کپی و پیست CSV */}')
    ? '{/* مرکز یکپارچه پشتیبان، بازیابی، کپی و پیست CSV */}'
    : '{/* مرکز یکپارچه پشتیبان و بازیابی CSV روی Google Drive */}';
  const endMarker = '{/* Mobile Permissions (Minimal) */}';

  const sIdx = cm.indexOf(startMarker);
  const eIdx = cm.indexOf(endMarker);

  if (sIdx !== -1 && eIdx !== -1 && eIdx > sIdx) {
    const safeCardsSection = `{/* مرکز یکپارچه پشتیبان، بازیابی، کپی و پیست CSV */}
              <section className="space-y-2.5">
                {(() => {
                  const roleMap = new Map<string, any>();
                  for (const sc of scenarios) {
                    for (const rl of (sc.roles || [])) {
                      if (rl?.name && !roleMap.has(rl.name)) {
                        roleMap.set(rl.name, { id: rl.id || rl.name, name: rl.name, team: rl.team || 'citizen', description: rl.description || '' });
                      }
                    }
                  }
                  for (const cr of customBankRoles) {
                    if (cr?.name) roleMap.set(cr.name, cr);
                  }
                  const allRolesList = Array.from(roleMap.values());

                  const boxes = [
                    {
                      kind: 'members' as const,
                      title: '۱. بانک اعضا و مانده حساب',
                      count: toPersianDigits(cafeMembers.length) + ' عضو',
                      fileName: 'GodClub-Members.csv',
                      label: 'بانک اعضا و مانده حساب',
                      rows: [
                        ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Des', 'ID'],
                        ...cafeMembers.map((m) => [m.name, (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '', m.gender || '', m.birthDate || '', m.accountBalance ?? 0, m.notes || '', m.id]),
                      ],
                    },
                    {
                      kind: 'menu' as const,
                      title: '۲. منوی کافه',
                      count: toPersianDigits(cafeMenu.length) + ' آیتم',
                      fileName: 'GodClub-CafeMenu.csv',
                      label: 'منوی کافه',
                      rows: [
                        ['Name', 'Category', 'Price', 'ID'],
                        ...cafeMenu.map((item) => [item.name, item.category, item.price, item.id]),
                      ],
                    },
                    {
                      kind: 'scenarios' as const,
                      title: '۳. سناریوها',
                      count: toPersianDigits(scenarios.length) + ' سناریو',
                      fileName: 'GodClub-Scenarios.csv',
                      label: 'سناریوها',
                      rows: [
                        ['ID', 'Name', 'Description', 'RolesJSON'],
                        ...scenarios.map((s) => [s.id, s.name, s.description || '', JSON.stringify(s.roles || [])]),
                      ],
                    },
                    {
                      kind: 'roles' as const,
                      title: '۴. بانک نقش‌ها',
                      count: toPersianDigits(allRolesList.length) + ' نقش',
                      fileName: 'GodClub-RoleBank.csv',
                      label: 'بانک نقش‌ها',
                      rows: [
                        ['ID', 'Name', 'Team', 'Description'],
                        ...allRolesList.map((r: any) => [r.id, r.name, r.team, r.description || '']),
                      ],
                    },
                  ];

                  return boxes.map((box) => (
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
                            try { applyImportedCsvByKind(box.kind, txt); }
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
                            setAudioStatusMsg('اطلاعات «' + box.label + '» در حافظه کپی شد؛ آماده ارسال است.');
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
                              const clipText = await navigator.clipboard.readText();
                              if (!clipText || !clipText.trim()) { setAudioStatusMsg('حافظه کلیپ‌بورد خالی است.'); return; }
                              applyImportedCsvByKind(box.kind, clipText.replace(/^\uFEFF/, ''));
                            } catch (e: any) {
                              setAudioStatusMsg(e?.message || 'متن کپی‌شده در حافظه معتبر نیست یا دسترسی کلیپ‌بورد داده نشد.');
                            }
                          }}
                          className="min-h-10 px-1.5 rounded-xl border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <FileUp className="w-3.5 h-3.5 shrink-0" />
                          <span>پیست</span>
                        </button>
                      </div>
                    </div>
                  ));
                })()}
              </section>

              `;
    cm = cm.slice(0, sIdx) + safeCardsSection + cm.slice(eIdx);
  }

  fs.writeFileSync(cmPath, cm);
}
