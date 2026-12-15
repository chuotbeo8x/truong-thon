import React from 'react';
import { CheckSquare, Users, Droplet, Settings, Wallet } from 'lucide-react';

export type TabType = 'home' | 'expenses' | 'contacts' | 'settings';

interface BottomBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  pendingCount: number;
  isClosedPeriod?: boolean;
  onQuickAction: () => void;
  onOpenExpenses: () => void;
  onOpenSettings: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  activeTab,
  onTabChange,
  pendingCount,
  isClosedPeriod = false,
  onQuickAction,
  onOpenExpenses,
  onOpenSettings,
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 select-none md:hidden pb-safe">
      <nav className="max-w-md mx-auto flex justify-between items-center px-2.5 pt-1.5">
        {/* Tab 1: Cần làm */}
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className={`flex flex-col items-center gap-0.5 transition-colors active:scale-95 cursor-pointer py-1 px-2 rounded-lg ${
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
          <span className="text-[10px]">Cần làm</span>
        </button>

        {/* Tab 2: Sổ chi */}
        <button
          type="button"
          onClick={() => {
            onTabChange('expenses');
            onOpenExpenses();
          }}
          className={`flex flex-col items-center gap-0.5 transition-colors active:scale-95 cursor-pointer py-1 px-2 rounded-lg ${
            activeTab === 'expenses'
              ? 'text-emerald-700 font-semibold'
              : 'text-slate-500 hover:text-slate-800 font-normal'
          }`}
        >
          <Wallet className="w-5 h-5" />
          <span className="text-[10px]">Sổ chi</span>
        </button>

        {/* Center Quick Action: Ghi số nước */}
        <button
          type="button"
          onClick={onQuickAction}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer shadow-xs active:scale-95 ${
            isClosedPeriod
              ? 'bg-slate-800 hover:bg-slate-900 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
          title={isClosedPeriod ? 'Xem lại chỉ số nước' : 'Ghi nhanh số nước'}
        >
          <Droplet className="w-3.5 h-3.5 fill-white" />
          <span>{isClosedPeriod ? 'Số nước' : 'Ghi nước'}</span>
        </button>

        {/* Tab 3: Danh bạ */}
        <button
          type="button"
          onClick={() => onTabChange('contacts')}
          className={`flex flex-col items-center gap-0.5 transition-colors active:scale-95 cursor-pointer py-1 px-2 rounded-lg ${
            activeTab === 'contacts'
              ? 'text-emerald-700 font-semibold'
              : 'text-slate-500 hover:text-slate-800 font-normal'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px]">Danh bạ</span>
        </button>

        {/* Tab 4: Sổ bộ & Cài đặt */}
        <button
          type="button"
          onClick={() => {
            onTabChange('settings');
            onOpenSettings();
          }}
          className={`flex flex-col items-center gap-0.5 transition-colors active:scale-95 cursor-pointer py-1 px-2 rounded-lg ${
            activeTab === 'settings'
              ? 'text-emerald-700 font-semibold'
              : 'text-slate-500 hover:text-slate-800 font-normal'
          }`}
          title="Sổ bộ & Cài đặt"
        >
          <Settings className="w-5 h-5" />
          <span className="text-[10px]">Sổ bộ</span>
        </button>
      </nav>
    </div>
  );
};
