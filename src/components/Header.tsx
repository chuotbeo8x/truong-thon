import React from 'react';
import { Calendar, ChevronDown, CheckCircle2, Droplet, Users, Settings } from 'lucide-react';
import { VillageHeadProfile } from '../types';
import { Logo } from './ui/Logo';

interface HeaderProps {
  communityName: string;
  period: string;
  totalNeeded: number;
  profile?: VillageHeadProfile;
  onPeriodClick?: () => void;
  onOpenWaterModal?: () => void;
  onOpenDirectory?: () => void;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  communityName,
  period,
  totalNeeded,
  profile,
  onPeriodClick,
  onOpenWaterModal,
  onOpenDirectory,
  onOpenProfile,
  onOpenSettings,
}) => {
  return (
    <header className="pt-1 pb-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        {/* Brand Logo & Community Status */}
        <div>
          <div className="mb-1.5">
            <Logo size="sm" />
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            {communityName}
          </h1>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
            {totalNeeded > 0 ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>
                  Còn <strong className="font-semibold text-slate-900">{totalNeeded} việc</strong> cần xử lý trong {period}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-800 font-medium">Đã xong tất cả việc tháng này</span>
              </>
            )}
          </div>
        </div>

        {/* Action Controls & Profile */}
        <div className="flex items-center flex-wrap gap-2 shrink-0 self-start sm:self-center">
          {/* Desktop Quick Water Action */}
          {onOpenWaterModal && (
            <button
              onClick={onOpenWaterModal}
              type="button"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
            >
              <Droplet className="w-3.5 h-3.5 fill-white" />
              <span>Ghi số nước</span>
            </button>
          )}

          {/* Desktop Quick Directory Action */}
          {onOpenDirectory && (
            <button
              onClick={onOpenDirectory}
              type="button"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 active:scale-95 text-slate-700 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
            >
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>Danh bạ</span>
            </button>
          )}

          {/* Period Badge Selector */}
          <button
            onClick={onPeriodClick}
            type="button"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-700 text-xs font-medium transition-colors active:scale-95 cursor-pointer shadow-2xs"
            title="Chọn kỳ thu chi"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-slate-900">{period}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {/* Profile Trưởng Thôn Chip */}
          {profile && onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-medium transition-all active:scale-95 cursor-pointer shadow-2xs group"
              title="Xem thông tin Trưởng thôn"
            >
              <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold font-display shrink-0 shadow-2xs">
                {profile.name.charAt(0) + (profile.name.split(' ')[1]?.charAt(0) || '')}
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-[11px] font-semibold text-slate-900 leading-tight">
                  {profile.name}
                </div>
                <div className="text-[10px] text-slate-500 leading-tight">
                  {profile.role} · P.{profile.room}
                </div>
              </div>
            </button>
          )}

          {/* Settings & Ledger Off-canvas Trigger */}
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-2xs"
              title="Sổ bộ & Cài đặt tổ dân phố"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};




