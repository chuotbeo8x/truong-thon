import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
}) => {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const titleSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-base';
  const subtitleSize = size === 'sm' ? 'text-[9px]' : size === 'lg' ? 'text-xs' : 'text-[10px]';

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      {/* Brand Icon Badge */}
      <div
        className={`${iconSize} rounded-xl bg-slate-900 text-white flex items-center justify-center relative overflow-hidden shadow-xs shrink-0 border border-slate-800`}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-5 h-5 text-white"
        >
          {/* Stylized Village Roof / Community Structure */}
          <path
            d="M5 14.5L16 6L27 14.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Home / Community Pillar */}
          <path
            d="M8 13.5V24C8 24.5523 8.44772 25 9 25H23C23.5523 25 24 24.5523 24 24V13.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-slate-400"
          />
          {/* Central Community Node / Water Leaf Dot */}
          <circle
            cx="16"
            cy="18.5"
            r="3"
            className="fill-emerald-400 stroke-slate-900"
            strokeWidth="1.2"
          />
          <path
            d="M16 11V13.5"
            stroke="#34d399"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-1.5 leading-tight">
            <span className={`font-bold font-display text-slate-900 ${titleSize} tracking-tight`}>
              Trưởng Thôn
            </span>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded-sm bg-emerald-50 text-emerald-800 text-[10px] font-medium border border-emerald-200/60">
              Khu dân cư
            </span>
          </div>
          <span className={`text-slate-500 font-medium ${subtitleSize} leading-tight`}>
            Sổ tay quản lý xóm & tổ dân phố
          </span>
        </div>
      )}
    </div>
  );
};
