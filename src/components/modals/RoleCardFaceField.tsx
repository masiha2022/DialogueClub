import React from 'react';
import { roleNameToCardSlug, scenarioRoleFacePath } from '../../utils/scenarioCardAssets';

type Props = {
  scenarioId?: string;
  roleName: string;
  roleId: string;
  cardFaceImage?: string;
  onChange: (v: string | undefined) => void;
};

export const RoleCardFaceField: React.FC<Props> = ({
  scenarioId,
  roleName,
  roleId,
  cardFaceImage,
  onChange,
}) => {
  const slug = roleNameToCardSlug(roleName) || roleNameToCardSlug(roleId);
  const suggested = scenarioId ? scenarioRoleFacePath(scenarioId, slug) : undefined;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 p-2.5 space-y-1.5">
      <p className="text-[0.7rem] font-extrabold text-slate-800 dark:text-slate-100">تصویر روی کارت این نقش</p>
      <p className="text-[0.6rem] text-slate-500 dark:text-slate-400">
        بدون نوشته روی فایل. با انتخاب تصویر، متن نقش روی کارت نشان داده نمی‌شود.
      </p>
      <div className="flex gap-2 items-start">
        <div className="w-14 aspect-[3/4] rounded-md overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#1A1714] shrink-0">
          {cardFaceImage ? (
            <img src={cardFaceImage} alt="" className="w-full h-full object-cover" />
          ) : null}
        </div>
        <div className="flex-1 space-y-1">
          {suggested && (
            <button
              type="button"
              className="w-full min-h-8 rounded-lg border border-amber-500/35 bg-amber-500/10 text-[0.65rem] font-bold cursor-pointer"
              onClick={() => onChange(suggested)}
            >
              مسیر استاندارد ({slug}.png)
            </button>
          )}
          <label className="block w-full min-h-8 rounded-lg border border-slate-300 dark:border-white/12 text-[0.65rem] font-bold text-center leading-8 cursor-pointer">
            از فایل
            <input
              type="file"
              accept="image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                const r = new FileReader();
                r.onload = () => onChange(String(r.result));
                r.readAsDataURL(f);
              }}
            />
          </label>
          {cardFaceImage && (
            <button type="button" className="text-[0.6rem] text-rose-600 font-bold" onClick={() => onChange(undefined)}>
              حذف تصویر
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default RoleCardFaceField;
