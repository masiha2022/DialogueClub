import React from 'react';
import { scenarioCardBackPath } from '../../utils/scenarioCardAssets';

type Props = {
  scenarioId: string;
  backImage?: string;
  onChangeBack: (pathOrDataUrl: string | undefined) => void;
};

/**
 * پشت کارت مشترک سناریو — روی کارت per-role در ویرایش نقش تنظیم می‌شود.
 */
export const ScenarioCardImageFields: React.FC<Props> = ({
  scenarioId,
  backImage,
  onChangeBack,
}) => {
  const suggested = scenarioCardBackPath(scenarioId || 'scenario-id');

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3 space-y-2">
      <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">تصویر پشت کارت (مشترک)</p>
      <p className="text-[0.65rem] text-slate-500 dark:text-slate-400 leading-relaxed">
        فایل را در ریپو بگذارید: <code className="text-[0.6rem]">{suggested}</code>
        — یا از گالری انتخاب کنید. روی کارت هر نقش جداگانه در ویرایش نقش تنظیم می‌شود و نباید متن داشته باشد.
      </p>
      <div className="flex items-start gap-3">
        <div className="w-20 aspect-[3/4] rounded-lg border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-100 dark:bg-[#1A1714] shrink-0">
          {backImage ? (
            <img src={backImage} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[0.6rem] text-slate-500 p-1 text-center">
              بدون تصویر
            </div>
          )}
        </div>
        <div className="flex-1 space-y-1.5 min-w-0">
          <button
            type="button"
            className="w-full min-h-9 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[0.7rem] font-bold text-amber-900 dark:text-amber-200 cursor-pointer"
            onClick={() => onChangeBack(suggested)}
          >
            استفاده از مسیر استاندارد ریپو
          </button>
          <label className="block w-full min-h-9 rounded-lg border border-slate-300 dark:border-white/12 text-[0.7rem] font-bold text-center leading-9 cursor-pointer">
            انتخاب از فایل
            <input
              type="file"
              accept="image/png,image/webp,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                const r = new FileReader();
                r.onload = () => onChangeBack(String(r.result));
                r.readAsDataURL(f);
              }}
            />
          </label>
          {backImage && (
            <button
              type="button"
              className="text-[0.65rem] text-rose-600 font-bold cursor-pointer"
              onClick={() => onChangeBack(undefined)}
            >
              حذف پشت کارت
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ScenarioCardImageFields;
