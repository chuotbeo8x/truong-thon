import React from 'react';
import { CheckSquare, Users, Droplet } from 'lucide-react';

export type TabType = 'home' | 'money' | 'contacts';

interface BottomBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  pendingCount: number;
  onQuickAction: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  activeTab,
  onTabChange,
  pendingCount,
  onQuickAction,
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 max-w-[390px] mx-auto z-40 bg-slate-900 pt-3 pb-3 px-6 select-none sm:rounded-b-[38px] shadow-2xl border-t border-slate-800">
      <nav className="flex justify-between items-center text-white">
        {/* Tab 1: Cần làm (Home) */}
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className={`flex flex-col items-center gap-1 transition-all active:scale-95 cursor-pointer ${
            activeTab === 'home'
              ? 'opacity-100 font-bold text-white'
              : 'opacity-40 hover:opacity-75 text-slate-300'
          }`}
        >
          <div className="relative">
            <CheckSquare className="w-5 h-5" />
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-2.5 px-1 min-w-4 h-4 rounded-full bg-amber-500 text-slate-900 text-[9px] font-extrabold flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </div>
          <span className="text-[10px] tracking-tight">Cần làm</span>
        </button>

        {/* Center Quick Action: Ghi số nước */}
        <button
          type="button"
          onClick={onQuickAction}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white shadow-lg text-xs font-bold transition-all cursor-pointer"
          title="Ghi nhanh số nước"
        >
          <Droplet className="w-3.5 h-3.5 fill-white" />
          <span>Ghi số nước</span>
        </button>

        {/* Tab 2: Danh bạ 42 hộ */}
        <button
          type="button"
          onClick={() => onTabChange('contacts')}
          className={`flex flex-col items-center gap-1 transition-all active:scale-95 cursor-pointer ${
            activeTab === 'contacts'
              ? 'opacity-100 font-bold text-white'
              : 'opacity-40 hover:opacity-75 text-slate-300'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Danh bạ 42 hộ</span>
        </button>
      </nav>

      {/* Modern Phone Home Bar */}
      <div className="w-24 h-1 bg-slate-700 rounded-full mx-auto mt-3" />
    </div>
  );
};

