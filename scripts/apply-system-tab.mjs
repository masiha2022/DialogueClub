import fs from 'node:fs';

const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // ۱. تغییر نام سربرگ به «سیستم»
  cm = cm.replaceAll('پشتیبان و اشتراک', 'سیستم');
  cm = cm.replaceAll('اعضا و بکاپ', 'سیستم');

  // ۲. افزودن State حالت ادغام/جایگزینی و نگاشت دسته‌بندی فارسی منوی کافه
  const stateAnchor = "const [isFetchingSharedLink, setIsFetchingSharedLink] = useState(false);";
  if (cm.includes(stateAnchor) && !cm.includes('importMergeMode')) {
    cm = cm.replace(
      stateAnchor,
      `${stateAnchor}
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
  };`
    );
  }
  // ۳. ارتقای منطق applyFullCsvImport برای پشتیبانی کامل از حالت «ادغام (فقط رکوردهای جدید)» و منوی بدون ID
  const fnStart = cm.indexOf('const applyFullCsvImport =');
  const fnEnd = cm.indexOf('const runSharedLinkRestore =');

  if (fnStart !== -1 && fnEnd !== -1 && fnEnd > fnStart) {
    const updatedApplyFn = `const applyFullCsvImport = (kind: 'members' | 'menu' | 'scenarios', txt: string) => {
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
          const rawBal = balIdx !== -1 ? Number(String(cols[balIdx] ?? '').replace(/[^\\d.-]/g, '')) : NaN;
          return Number.isFinite(rawBal) ? { ...member, accountBalance: rawBal } : member;
        });
      }
      if (importMergeMode === 'merge') {
        const existingPhones = new Set(cafeMembers.map((m) => (m.phone || '').replace(/\\D/g, '').slice(-10)).filter(Boolean));
        const existingNames = new Set(cafeMembers.map((m) => m.name.trim().toLowerCase()));
        const onlyNew = incomingMembers.filter((m) => {
          const ph = (m.phone || '').replace(/\\D/g, '').slice(-10);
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
          const rawPrice = Number(String(priceIdx !== -1 ? r[priceIdx] : r[2] || '0').replace(/[^\\d.-]/g, ''));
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

  `;
    cm = cm.slice(0, fnStart) + updatedApplyFn + cm.slice(fnEnd);
  }
  // ۴. چیدمان نهایی تب «سیستم»: کادر لینک مینیمال + سوئیچ ادغام/جایگزینی + ۳ کارت + نوتیفیکیشن دقیقاً زیر کارت‌ها
  const uiStart = cm.indexOf('{/* بازیابی مستقیم از لینک اشتراک‌گذاری');
  const uiEnd = cm.indexOf('{/* Mobile Permissions (Minimal) */}');

  if (uiStart !== -1 && uiEnd !== -1 && uiEnd > uiStart) {
    const cleanSystemTabUi = `{/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}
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

              {/* انتخابگر حالت بازیابی و پیست: ادغام (فقط موارد جدید) یا جایگزینی کامل */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-[#090B10] px-3 py-2">
                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">حالت بازیابی و پیست:</span>
                <div className="inline-flex rounded-lg bg-white dark:bg-[#121620] p-0.5 border border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setImportMergeMode('merge')}
                    className={\`px-2.5 py-1 rounded-md text-[0.6875rem] font-extrabold cursor-pointer transition-colors \${importMergeMode === 'merge' ? 'bg-amber-500 text-slate-950' : 'text-slate-600 dark:text-slate-400'}\`}
                  >
                    ادغام (فقط جدید)
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMergeMode('replace')}
                    className={\`px-2.5 py-1 rounded-md text-[0.6875rem] font-extrabold cursor-pointer transition-colors \${importMergeMode === 'replace' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-400'}\`}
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
                            applyFullCsvImport(box.kind, clipText.replace(/^\\uFEFF/, ''));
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

              `;
    cm = cm.slice(0, uiStart) + cleanSystemTabUi + cm.slice(uiEnd);
  }

  fs.writeFileSync(cmPath, cm);
}
