import React from 'react';
import { Link2, Share2, Camera } from 'lucide-react';

type Props = {
  onShareFullBackup: () => void;
  onReceiveFromLink: () => void;
  onShowQr: () => void;
};

/**
 * سه اقدام پرتکرار بکاپ همکاران — بالای مرکز داده.
 */
export const BackupQuickStrip: React.FC<Props> = ({
  onShareFullBackup,
  onReceiveFromLink,
  onShowQr,
}) => {
  const btn =
    'min-h-11 flex-1 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-[0.7rem] font-extrabold text-amber-900 dark:text-amber-100 inline-flex flex-col items-center justify-center gap-0.5 cursor-pointer px-1';
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-2 space-y-1.5">
      <p className="text-[0.65rem] font-bold text-slate-600 dark:text-slate-300 px-0.5">
        پشتیبان همکاران — سه اقدام سریع
      </p>
      <div className="flex gap-1.5">
        <button type="button" className={btn} onClick={onShareFullBackup}>
          <Share2 className="w-4 h-4" />
          اشتراک بکاپ
        </button>
        <button type="button" className={btn} onClick={onReceiveFromLink}>
          <Link2 className="w-4 h-4" />
          از لینک
        </button>
        <button type="button" className={btn} onClick={onShowQr}>
          <Camera className="w-4 h-4" />
          QR
        </button>
      </div>
    </div>
  );
};

export default BackupQuickStrip;
