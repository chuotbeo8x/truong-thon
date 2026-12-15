import React from 'react';
import {
  Calendar,
  ChevronDown,
  CheckCircle2,
  Droplet,
  Users,
  Settings,
  Wallet,
  Lock,
} from 'lucide-react';
import { VillageHeadProfile } from '../types';
import { getInitials } from '../utils/format';
import { Logo } from './ui/Logo';

interface HeaderProps {
  communityName: string;
  period: string;
  isClosedPeriod?: boolean;
  totalNeeded: number;
  profile?: VillageHeadProfile;
  onPeriodClick?: () => void;
  onOpenWaterModal?: () => void;
  onOpenDirectory?: () => void;
  onOpenExpenses?: () => void;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  communityName,
  period,
  isClosedPeriod = false,
  totalNeeded,
  profile,
  onPeriodClick,
  onOpenWaterModal,
  onOpenDirectory,
  onOpenExpenses,
  onOpenProfile,
  onOpenSettings,
}) => {
  return (
    <header className="pt-1 pb-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
        {/* Brand Logo & Community Status */}
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <Logo size="sm" />
            {isClosedPeriod && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold">
                <Lock className="w-2.5 h-2.5" />
                Đã chốt sổ
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            {communityName}
          </h1>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
            {isClosedPeriod ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-slate-600 font-medium">
                  Sổ kỳ {period} đã lưu trữ (chế độ xem lại)
                </span>
              </>
            ) : totalNeeded > 0 ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>
                  Còn <strong className="font-semibold text-slate-900">{totalNeeded} việc</strong> cần xử lý trong {period}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-800 font-medium">
                  Đã xong tất cả việc {period}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Action Controls & Profile */}
        <div className="flex items-center flex-wrap gap-2 shrink-0 self-start md:self-center">
          {/* Desktop Quick Water Action */}
          {onOpenWaterModal && !isClosedPeriod && (
            <button
              onClick={onOpenWaterModal}
              type="button"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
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
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 active:scale-95 text-slate-700 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
            >
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>Danh bạ</span>
            </button>
          )}

          {/* Desktop Quick Expenses Action */}
          {onOpenExpenses && (
            <button
              onClick={onOpenExpenses}
              type="button"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 active:scale-95 text-slate-700 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
            >
              <Wallet className="w-3.5 h-3.5 text-slate-500" />
              <span>Sổ chi</span>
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
                {getInitials(profile.name)}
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
              aria-label="Mở cài đặt sổ bộ"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
