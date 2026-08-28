import React from 'react';
import { CheckSquare, Users, Droplet, Settings } from 'lucide-react';

export type TabType = 'home' | 'money' | 'contacts' | 'settings';

interface BottomBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  pendingCount: number;
  onQuickAction: () => void;
  onOpenSettings?: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  activeTab,
  onTabChange,
  pendingCount,
  onQuickAction,
  onOpenSettings,
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 select-none md:hidden">
      <nav className="max-w-md mx-auto flex justify-between items-center px-4 py-2">
        {/* Tab 1: Cần làm (Home) */}
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className={`flex flex-col items-center gap-1 transition-colors active:scale-95 cursor-pointer py-1 px-2.5 rounded-lg ${
            activeTab === 'home'
              ? 'text-emerald-700 font-semibold'
              : 'text-slate-500 hover:text-slate-800 font-normal'
          }`}
        >
          <div className="relative">
            <CheckSquare className="w-5 h-5" />
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-2 px-1 min-w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </div>
          <span className="text-[11px]">Cần làm</span>
        </button>

        {/* Center Quick Action: Ghi số nước */}
        <button
          type="button"
          onClick={onQuickAction}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
          title="Ghi nhanh số nước"
        >
          <Droplet className="w-3.5 h-3.5 fill-white" />
          <span>Ghi số nước</span>
        </button>

        {/* Tab 2: Danh bạ */}
        <button
          type="button"
          onClick={() => onTabChange('contacts')}
          className={`flex flex-col items-center gap-1 transition-colors active:scale-95 cursor-pointer py-1 px-2.5 rounded-lg ${
            activeTab === 'contacts'
              ? 'text-emerald-700 font-semibold'
              : 'text-slate-500 hover:text-slate-800 font-normal'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[11px]">Danh bạ</span>
        </button>

        {/* Tab 3: Sổ bộ & Cài đặt */}
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex flex-col items-center gap-1 transition-colors active:scale-95 cursor-pointer py-1 px-2.5 rounded-lg text-slate-500 hover:text-slate-800 font-normal"
            title="Sổ bộ & Cài đặt"
          >
            <Settings className="w-5 h-5" />
            <span className="text-[11px]">Sổ bộ</span>
          </button>
        )}
      </nav>
    </div>
  );
};


