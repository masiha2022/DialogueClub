import React, { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl',
};

const DEFAULT_PADDING_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'p-1',
  md: 'p-1',
  lg: 'p-2',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const paddingClass = /\bp[xytrbl]?-/.test(className) ? '' : DEFAULT_PADDING_CLASSES[size];

  return (
    <div
      className={`bg-white border border-slate-200 dark:border-[rgba(212,175,55,0.35)] dark:bg-[#141210] shadow-sm flex items-center justify-center overflow-hidden shrink-0 ${SIZE_CLASSES[size]} ${paddingClass} ${className}`}
    >
      {!failed ? (
        <img
          src="/app-icon.png"
          alt="لوگوی GodClub"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain select-none"
        />
      ) : (
        <span className="font-extrabold text-[#C4161C] text-sm sm:text-base tracking-tight">
          C
        </span>
      )}
    </div>
  );
};
