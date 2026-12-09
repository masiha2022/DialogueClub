import fs from 'node:fs';

const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // ۱. ارتقای منطق خواندن CSV برای پشتیبانی از تمام جزئیات کامل (FullDataJSON)
  const applyMarkerStart = 'const applyImportedCsvByKind =';
  const applyMarkerEnd = 'const handleRestoreFromSharedLink =';
  const aStart = cm.indexOf(applyMarkerStart);
  const aEnd = cm.indexOf(applyMarkerEnd);

  if (aStart !== -1 && aEnd !== -1 && aEnd > aStart) {
    const richApplyLogic = `const applyImportedCsvByKind = (kind: 'members' | 'menu' | 'scenarios' | 'roles', txt: string) => {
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
        const rawBal = balIdx !== -1 ? Number(String(cols[balIdx] ?? '').replace(/[^\\d.-]/g, '')) : NaN;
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
      setAudioStatusMsg('سناریوها با تمام جزئیات بازیابی شدند (' + toPersianDigits(nextScenarios.length) + ' سناریو).');
    } else if (kind === 'roles') {
      const nextRoles = rows.slice(1).filter((r) => r[1]).map((r, i) => {
        if (jsonColIdx !== -1 && r[jsonColIdx]) {
          try { return JSON.parse(r[jsonColIdx]); } catch {}
        }
        return {
          id: r[0] || ('role-' + Date.now() + '-' + i),
          name: r[1].trim(),
          team: (r[2] === 'mafia' || r[2] === 'independent' ? r[2] : 'citizen') as 'citizen' | 'mafia' | 'independent',
          description: r[3] || '',
        };
      });
      onRestoreFullBackup({ scenarios, customBankRoles: nextRoles, cafeMembers, cafeOrderColumns: orderColumns, cafeMenu, homeLobbyPlayers, preferences });
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      setAudioStatusMsg('بانک نقش‌ها با تمام جزئیات بازیابی شد (' + toPersianDigits(nextRoles.length) + ' نقش).');
    }
  };

  `;
    cm = cm.slice(0, aStart) + richApplyLogic + cm.slice(aEnd);
  }
  // ۲. افزودن ستون FullJSON به خروجی هر ۴ بخش + اتصال دکمه «پیست» به پل بومی اندروید
  const cardsStart = cm.indexOf('{/* مرکز یکپارچه پشتیبان، بازیابی، کپی و پیست CSV */}');
  const cardsEnd = cm.indexOf('{/* Mobile Permissions (Minimal) */}');

  if (cardsStart !== -1 && cardsEnd !== -1 && cardsEnd > cardsStart) {
    const richCardsSection = `{/* مرکز یکپارچه پشتیبان، بازیابی، کپی و پیست CSV با تمام جزئیات */}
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
                      title: '۱. بانک اعضا، مانده حساب و تراکنش‌ها',
                      count: toPersianDigits(cafeMembers.length) + ' عضو',
                      fileName: 'GodClub-Members.csv',
                      label: 'بانک اعضا و تراکنش‌ها',
                      rows: [
                        ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Des', 'ID', 'FullJSON'],
                        ...cafeMembers.map((m) => [
                          m.name,
                          (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '',
                          m.gender || '',
                          m.birthDate || '',
                          m.accountBalance ?? 0,
                          m.notes || '',
                          m.id,
                          JSON.stringify(m),
                        ]),
                      ],
                    },
                    {
                      kind: 'menu' as const,
                      title: '۲. منوی کافه (با تمام جزئیات)',
                      count: toPersianDigits(cafeMenu.length) + ' آیتم',
                      fileName: 'GodClub-CafeMenu.csv',
                      label: 'منوی کافه',
                      rows: [
                        ['Name', 'Category', 'Price', 'ID', 'FullJSON'],
                        ...cafeMenu.map((item) => [item.name, item.category, item.price, item.id, JSON.stringify(item)]),
                      ],
                    },
                    {
                      kind: 'scenarios' as const,
                      title: '۳. سناریوها (با تنظیمات و نقش‌ها)',
                      count: toPersianDigits(scenarios.length) + ' سناریو',
                      fileName: 'GodClub-Scenarios.csv',
                      label: 'سناریوها',
                      rows: [
                        ['ID', 'Name', 'Description', 'RolesJSON', 'FullJSON'],
                        ...scenarios.map((s) => [s.id, s.name, s.description || '', JSON.stringify(s.roles || []), JSON.stringify(s)]),
                      ],
                    },
                    {
                      kind: 'roles' as const,
                      title: '۴. بانک نقش‌ها (کامل)',
                      count: toPersianDigits(allRolesList.length) + ' نقش',
                      fileName: 'GodClub-RoleBank.csv',
                      label: 'بانک نقش‌ها',
                      rows: [
                        ['ID', 'Name', 'Team', 'Description', 'FullJSON'],
                        ...allRolesList.map((r: any) => [r.id, r.name, r.team, r.description || '', JSON.stringify(r)]),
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
                              applyImportedCsvByKind(box.kind, clipText.replace(/^\\uFEFF/, ''));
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
                  ));
                })()}
              </section>

              `;
    cm = cm.slice(0, cardsStart) + richCardsSection + cm.slice(cardsEnd);
  }

  fs.writeFileSync(cmPath, cm);
}
