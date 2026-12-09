import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { transformSync } from 'esbuild';

const cmPath = 'src/components/modals/CustomizationModal.tsx';

// ۱. یافتن آخرین نسخه کاملاً سالم CustomizationModal.tsx از تاریخچه گیت با تست کامپایل
try {
  const revs = execSync('git rev-list --all -n 25 -- src/components/modals/CustomizationModal.tsx', { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
  for (const rev of revs) {
    const content = execSync(`git show ${rev}:src/components/modals/CustomizationModal.tsx`, { encoding: 'utf8' });
    if (!content.includes('export const CustomizationModal')) continue;
    try {
      transformSync(content, { loader: 'tsx' });
      fs.writeFileSync(cmPath, content);
      break;
    } catch {}
  }
} catch {}

if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // ۲. تغییر نام سربرگ به «پشتیبان و اشتراک»
  cm = cm.replaceAll('اعضا و بکاپ', 'پشتیبان و اشتراک');
  cm = cm.replaceAll('اعضا و پشتیبانی', 'پشتیبان و اشتراک');

  // ۳. اطمینان از عدم وجود ClipboardPaste
  cm = cm.replace(/ClipboardPaste,?\s*/g, '').replaceAll('<ClipboardPaste ', '<FileUp ');

  // ۴. تعریف ایمن تابع کمکی واردسازی با نام یکتا (applyFullCsvImport) برای جلوگیری از هرگونه تداخل
  const anchor = "const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? '');";
  const newLogic = `${anchor}
  const [sharedLinkInput, setSharedLinkInput] = useState('');
  const [sharedLinkKind, setSharedLinkKind] = useState<'members' | 'menu' | 'scenarios'>('members');
  const [isFetchingSharedLink, setIsFetchingSharedLink] = useState(false);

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
        else if (ch === '\\r') { /* skip */ }
        else if (ch === '\\n') { row.push(cell); out.push(row); row = []; cell = ''; }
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
      if (jsonColIdx !== -1) {
        const fullMembers = rows.slice(1).map((r) => {
          try { return r[jsonColIdx] ? JSON.parse(r[jsonColIdx]) : null; } catch { return null; }
        }).filter(Boolean);
        if (fullMembers.length > 0) {
          const summary = onImportCafeMembers(fullMembers, 'replace');
          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
          setAudioStatusMsg('بانک اعضا با تمام جزئیات بازیابی شد (' + toPersianDigits(summary.totalCount) + ' عضو).');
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
      setAudioStatusMsg('سناریوها و نقش‌ها بازیابی شدند (' + toPersianDigits(nextScenarios.length) + ' سناریو).');
    }
  };

  const runSharedLinkRestore = async () => {
    const clean = sharedLinkInput.trim();
    if (!clean) { setAudioStatusMsg('لطفاً لینک اشتراک‌گذاری فایل Google Drive را وارد کنید.'); return; }
    setIsFetchingSharedLink(true);
    try {
      let targetUrl = clean;
      const sheetMatch = clean.match(/\\/spreadsheets\\/d\\/([a-zA-Z0-9-_]+)/);
      const driveMatch = clean.match(/\\/file\\/d\\/([a-zA-Z0-9-_]+)/) || clean.match(/[?&]id=([a-zA-Z0-9-_]+)/);
      if (sheetMatch?.[1]) {
        const gidMatch = clean.match(/[?#&]gid=(\\d+)/);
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
  };`;

  if (cm.includes(anchor) && !cm.includes('applyFullCsvImport')) {
    cm = cm.replace(anchor, newLogic);
  }
  // ۵. جایگزینی بخش کارت‌ها با ۳ بخش اصلی (اعضا، منوی کافه، سناریوها) همراه با دکمه‌های پشتیبان، بازیابی، کپی و پیست
  const cardsStart = cm.indexOf('{/* مرکز یکپارچه پشتیبان');
  const cardsEnd = cm.indexOf('{/* Mobile Permissions (Minimal) */}');

  if (cardsStart !== -1 && cardsEnd !== -1 && cardsEnd > cardsStart) {
    const threeBoxesUi = `{/* مرکز یکپارچه پشتیبان، بازیابی، کپی و پیست CSV (۳ بخش اصلی) */}
              <section className="space-y-2.5">
                {[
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
                    title: '۲. منوی کافه',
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

              `;
    cm = cm.slice(0, cardsStart) + threeBoxesUi + cm.slice(cardsEnd);
  }

  // ۶. افزودن کادر لینک بالای بخش در صورت نبودن و حذف گزینه بانک نقش‌ها
  if (!cm.includes('بازیابی مستقیم از لینک اشتراک‌گذاری')) {
    const firstSec = cm.indexOf('{/* مرکز یکپارچه پشتیبان');
    if (firstSec !== -1) {
      const linkBox = `{/* بازیابی مستقیم از لینک اشتراک‌گذاری همکاران */}
              <section className="rounded-xl border border-emerald-500/35 bg-emerald-500/8 p-3 space-y-2">
                <label className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>بازیابی مستقیم از لینک اشتراک‌گذاری Google Drive / Sheets</span>
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={sharedLinkInput}
                  onChange={(e) => setSharedLinkInput(e.target.value)}
                  placeholder="https://google.com... یا لینک Google Sheets"
                  className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 text-xs text-slate-900 dark:text-slate-100 text-left focus:outline-none focus:border-emerald-500"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={sharedLinkKind}
                    onChange={(e) => setSharedLinkKind(e.target.value as any)}
                    className="min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-2.5 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    <option value="members">بانک اعضا و مانده حساب</option>
                    <option value="menu">منوی کافه</option>
                    <option value="scenarios">سناریوها و نقش‌ها</option>
                  </select>
                  <button
                    type="button"
                    disabled={isFetchingSharedLink}
                    onClick={() => void runSharedLinkRestore()}
                    className="min-h-10 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isFetchingSharedLink ? 'در حال دریافت...' : 'بازیابی از لینک'}</span>
                  </button>
                </div>
              </section>

              `;
      cm = cm.slice(0, firstSec) + linkBox + cm.slice(firstSec);
    }
  }
  cm = cm.replace(/<option value="roles">[^<]*<\/option>\s*/g, '');

  // ۷. حذف بخش اضافی بکاپ کامل در انتهای تب
  const fullSecMatch = cm.match(/<section[^>]*>(?:(?!<\/section>)[\s\S])*?(?:بکاپ و بازیابی کامل|پشتیبان‌گیری کامل|Full App Backup|handleDownloadFullBackup)[\s\S]*?<\/section>/);
  if (fullSecMatch) {
    cm = cm.replace(fullSecMatch[0], '');
  }

  // تست نهایی سینتکس قبل از ذخیره فایل
  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
