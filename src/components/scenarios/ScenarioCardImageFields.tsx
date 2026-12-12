import React from 'react';

type Props = {
  faceImage?: string;
  backImage?: string;
  onChangeFace: (dataUrl: string | undefined) => void;
  onChangeBack: (dataUrl: string | undefined) => void;
};

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export const ScenarioCardImageFields: React.FC<Props> = ({
  faceImage,
  backImage,
  onChangeFace,
  onChangeBack,
}) => {
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="rounded-xl border border-slate-200 dark:border-white/10 p-2 space-y-1.5 cursor-pointer">
        <span className="text-[0.7rem] font-bold text-slate-700 dark:text-slate-200">تصویر روی کارت</span>
        {faceImage ? (
          <img src={faceImage} alt="" className="w-full aspect-[3/4] object-cover rounded-lg" />
        ) : (
          <div className="w-full aspect-[3/4] rounded-lg bg-slate-100 dark:bg-[#1A1714] flex items-center justify-center text-[0.65rem] text-slate-500">
            انتخاب فایل
          </div>
        )}
        <input
          type="file"
          accept="image/*"
          className="text-[0.65rem] w-full"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            onChangeFace(await fileToDataUrl(f));
          }}
        />
        {faceImage && (
          <button type="button" className="text-[0.65rem] text-rose-600" onClick={() => onChangeFace(undefined)}>
            حذف
          </button>
        )}
      </label>
      <label className="rounded-xl border border-slate-200 dark:border-white/10 p-2 space-y-1.5 cursor-pointer">
        <span className="text-[0.7rem] font-bold text-slate-700 dark:text-slate-200">پشت کارت</span>
        {backImage ? (
          <img src={backImage} alt="" className="w-full aspect-[3/4] object-cover rounded-lg" />
        ) : (
          <div className="w-full aspect-[3/4] rounded-lg bg-slate-100 dark:bg-[#1A1714] flex items-center justify-center text-[0.65rem] text-slate-500">
            انتخاب فایل
          </div>
        )}
        <input
          type="file"
          accept="image/*"
          className="text-[0.65rem] w-full"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            onChangeBack(await fileToDataUrl(f));
          }}
        />
        {backImage && (
          <button type="button" className="text-[0.65rem] text-rose-600" onClick={() => onChangeBack(undefined)}>
            حذف
          </button>
        )}
      </label>
    </div>
  );
};

export default ScenarioCardImageFields;
