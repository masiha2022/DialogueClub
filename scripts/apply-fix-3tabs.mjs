import fs from 'node:fs';
import { transformSync } from 'esbuild';

const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  cm = cm.replace(/const\s*\[\s*activeTab\s*,\s*setActiveTab\s*\]\s*=\s*useState<[^>]+>\([^)]+\);/, "const [activeTab, setActiveTab] = useState<SettingsTab>('cafe');");
  cm = cm.replace('grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/60', 'grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/60');

  // پیدا کردن نقطه شروع تب‌ها (بلافاصله بعد از بسته شدن نوتیفیکیشن بالای بدنه)
  const bodyOpenIdx = cm.indexOf('<div className="flex-1 overflow-y-auto');
  const firstTabIdx = cm.indexOf('{activeTab ===', bodyOpenIdx);
  const footerIdx = cm.indexOf('{/* Footer */}');

  if (firstTabIdx !== -1 && footerIdx !== -1 && footerIdx > firstTabIdx) {
    const raw = cm.slice(firstTabIdx, footerIdx);

    const pTheme = raw.indexOf('{/* Theme Mode & UI Scale');
    const pMemberContact = raw.indexOf('{/* Member List Contact Method */}');
    const pCardTheme = raw.indexOf('{/* Card Visual Theme */}');
    const pCashierEnd = raw.indexOf('{/* Cashier, Entry Fee & Cafe Bank Settings */}');
    const pCafeStart = raw.indexOf('{/* تنظیمات صندوق */}');
    const pNightStart = raw.indexOf('{/* Night Cover Music Track Selection */}');
    const pSystemStart = raw.indexOf('{/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}');
    const pBodyEnd = raw.lastIndexOf('</div>');

    const themePart = (pTheme !== -1 && pMemberContact !== -1) ? raw.slice(pTheme, pMemberContact) : '';
    const cardPart = (pCardTheme !== -1 && pCashierEnd !== -1) ? raw.slice(pCardTheme, pCashierEnd) : '';
    const cafePart = (pCafeStart !== -1 && pNightStart !== -1)
      ? raw.slice(pCafeStart, pNightStart).replace(/<\/>\s*\)\s*\}\s*\{activeTab === 'data' && \(\s*<>/g, '')
      : '';
    const nightPart = (pNightStart !== -1 && pSystemStart !== -1) ? raw.slice(pNightStart, pSystemStart) : '';
    const systemPart = (pSystemStart !== -1 && pBodyEnd !== -1) ? raw.slice(pSystemStart, pBodyEnd) : '';

    if (cafePart && nightPart && systemPart) {
      const rebuilt = `{activeTab === 'cafe' && (
            <>
              ${cafePart.trim()}
            </>
          )}

          {activeTab === 'game' && (
            <>
              ${themePart.trim()}
              ${cardPart.trim()}
              ${nightPart.trim()}
            </>
          )}

          {activeTab === 'data' && (
            <>
              ${systemPart.trim()}
            </>
          )}
        </div>

        `;
      cm = cm.slice(0, firstTabIdx) + rebuilt + cm.slice(footerIdx);
    }
  }

  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
