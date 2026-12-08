              {/* مرکز یکپارچه پشتیبان و بازیابی CSV روی Google Drive */}
              <section className="space-y-2.5">
                {[
                  {
                    title: '۱. بانک اعضا و مانده حساب',
                    count: toPersianDigits(cafeMembers.length) + ' عضو',
                    rows: [
                      ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Des', 'ID'],
                      ...cafeMembers.map((m) => [m.name, (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '', m.gender || '', m.birthDate || '', m.accountBalance ?? 0, m.notes || '', m.id]),
                    ],
                    fileName: 'GodClub-Members.csv',
                    label: 'بانک اعضا و مانده حساب',
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try { applyImportedCsvByKind('members', txt); }
                      catch (e: any) { setAudioStatusMsg(e?.message || 'فایل اعضا معتبر نیست.'); }
                    }),
                  },
                  {
                    title: '۲. منوی کافه',
                    count: toPersianDigits(cafeMenu.length) + ' آیتم',
                    rows: [
                      ['Name', 'Category', 'Price', 'ID'],
                      ...cafeMenu.map((item) => [item.name, item.category, item.price, item.id]),
                    ],
                    fileName: 'GodClub-CafeMenu.csv',
                    label: 'منوی کافه',
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try { applyImportedCsvByKind('menu', txt); }
                      catch (e: any) { setAudioStatusMsg(e?.message || 'فایل منوی کافه معتبر نیست.'); }
                    }),
                  },
                  {
                    title: '۳. سناریوها',
                    count: toPersianDigits(scenarios.length) + ' سناریو',
                    rows: [
                      ['ID', 'Name', 'Description', 'RolesJSON'],
                      ...scenarios.map((s) => [s.id, s.name, s.description || '', JSON.stringify(s.roles || [])]),
                    ],
                    fileName: 'GodClub-Scenarios.csv',
                    label: 'سناریوها',
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try { applyImportedCsvByKind('scenarios', txt); }
                      catch (e: any) { setAudioStatusMsg(e?.message || 'فایل سناریوها معتبر نیست.'); }
                    }),
                  },
                  {
                    title: '۴. بانک نقش‌ها',
                    count: toPersianDigits(customBankRoles.length) + ' نقش',
                    rows: [
                      ['ID', 'Name', 'Team', 'Description'],
                      ...customBankRoles.map((r) => [r.id, r.name, r.team, r.description || '']),
                    ],
                    fileName: 'GodClub-RoleBank.csv',
                    label: 'بانک نقش‌ها',
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try { applyImportedCsvByKind('roles', txt); }
                      catch (e: any) { setAudioStatusMsg(e?.message || 'فایل بانک نقش‌ها معتبر نیست.'); }
                    }),
                  },
                ].map((box) => (
                  <div key={box.title} className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      <span>{box.title}</span>
                      <span className="text-[0.6875rem] font-bold text-slate-500 tabular-nums">{box.count}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => saveCsvToGoogleDrive(box.fileName, box.rows, box.label)}
                        className="min-h-10 px-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>پشتیبان</span>
                      </button>
                      <button
                        type="button"
                        onClick={box.onRestore}
                        className="min-h-10 px-2 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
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
                        className="min-h-10 px-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                        <span>کپی</span>
                      </button>
                    </div>
                  </div>
                ))}
              </section>
