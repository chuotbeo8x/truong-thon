import React, { useState } from 'react';
import {
  Settings,
  DollarSign,
  FileText,
  Copy,
  Check,
  Building,
  Droplet,
  Flame,
  Shield,
  Send,
  RefreshCw,
  FileSpreadsheet,
} from 'lucide-react';
import { OffCanvas } from './ui/OffCanvas';
import { Alert } from './ui/Alert';
import { CommunityContext, VillageHeadProfile } from '../types';

interface CommunitySettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  community: CommunityContext;
  profile: VillageHeadProfile;
  onTriggerBatchReminder: () => void;
  onOpenConfirmDialog: () => void;
  onExportReport: () => void;
}

export const CommunitySettingsDrawer: React.FC<CommunitySettingsDrawerProps> = ({
  isOpen,
  onClose,
  community,
  profile,
  onTriggerBatchReminder,
  onOpenConfirmDialog,
  onExportReport,
}) => {
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [waterPrice, setWaterPrice] = useState('12.000');
  const [trashFee, setTrashFee] = useState('50.000');
  const [lightFee, setLightFee] = useState('30.000');

  const defaultBroadcastNotice = `📢 THÔNG BÁO TỔ DÂN PHỐ (${community.period})
Kính gửi các hộ gia đình thuộc ${community.name},
Ban cán sự tổ dân phố thông báo kỳ thu tiền phí sinh hoạt & tiền nước ${community.period}:
- Đơn giá nước sạch: ${waterPrice}đ/m³
- Phí vệ sinh & thu gom rác: ${trashFee}đ/hộ
- Tiền điện chiếu sáng cầu thang: ${lightFee}đ/hộ

Đề nghị các hộ hoàn thành trước ngày 30 hàng tháng.
Trân trọng cảm ơn!
Trưởng thôn: ${profile.name} (P.${profile.room} - ĐT: ${profile.phone})`;

  const handleCopyNotice = () => {
    navigator.clipboard.writeText(defaultBroadcastNotice);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  return (
    <OffCanvas
      isOpen={isOpen}
      onClose={onClose}
      title="Sổ Bộ & Cài Đặt Tổ Dân Phố"
      subtitle={community.name}
      icon={<Settings className="w-4 h-4" />}
      width="md"
    >
      <div className="space-y-4">
        {/* Context Alert */}
        <Alert variant="info" title="Thông tin kỳ hiện tại">
          Kỳ hoạt động: <strong>{community.period}</strong> · Tổng cộng{' '}
          <strong>{community.totalHouseholds} hộ gia đình</strong>.
        </Alert>

        {/* Pricing Rules Section */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-xs">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            <span>Biểu phí định mức hàng tháng</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 flex items-center gap-1.5">
                <Droplet className="w-3.5 h-3.5 text-sky-500" />
                Tiền nước sinh hoạt
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={waterPrice}
                  onChange={(e) => setWaterPrice(e.target.value)}
                  className="w-20 px-2 py-1 text-right text-xs bg-slate-50 border border-slate-200 rounded font-medium text-slate-900 outline-none"
                />
                <span className="text-slate-500">đ/m³</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-600 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                Phí rác & vệ sinh
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={trashFee}
                  onChange={(e) => setTrashFee(e.target.value)}
                  className="w-20 px-2 py-1 text-right text-xs bg-slate-50 border border-slate-200 rounded font-medium text-slate-900 outline-none"
                />
                <span className="text-slate-500">đ/hộ</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-600 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-500" />
                Điện cầu thang & sân
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={lightFee}
                  onChange={(e) => setLightFee(e.target.value)}
                  className="w-20 px-2 py-1 text-right text-xs bg-slate-50 border border-slate-200 rounded font-medium text-slate-900 outline-none"
                />
                <span className="text-slate-500">đ/hộ</span>
              </div>
            </div>
          </div>
        </div>

        {/* Broadcast message generator */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-900 font-semibold text-xs flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              Mẫu thông báo nhóm Zalo tổ dân phố
            </span>
          </div>

          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-[11px] text-slate-700 leading-relaxed font-mono whitespace-pre-wrap">
            {defaultBroadcastNotice}
          </div>

          <button
            type="button"
            onClick={handleCopyNotice}
            className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-98"
          >
            {copiedNotice ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                <span>Đã sao chép tin nhắn thông báo!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép bản tin Zalo chung</span>
              </>
            )}
          </button>
        </div>

        {/* Quick Operations */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-2">
          <span className="text-slate-900 font-semibold text-xs block mb-1">
            Thao tác dữ liệu & Kỳ thu
          </span>

          <button
            type="button"
            onClick={onExportReport}
            className="w-full py-2 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              Xuất sổ thu chi {community.period}
            </span>
            <span className="text-[10px] text-slate-400">Excel / Báo cáo</span>
          </button>

          <button
            type="button"
            onClick={onOpenConfirmDialog}
            className="w-full py-2 px-3 rounded-lg bg-rose-50 hover:bg-rose-100/80 border border-rose-200/70 text-rose-800 text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 text-rose-600" />
              Chốt kỳ & Khởi tạo kỳ thu mới
            </span>
            <span className="text-[10px] text-rose-500">Thao tác an toàn</span>
          </button>
        </div>

        {/* Security & Responsibility note */}
        <div className="p-3 bg-slate-50 rounded-xl text-slate-500 text-[11px] leading-relaxed flex items-start gap-2">
          <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>
            Sổ tay Trưởng Thôn tự động lưu trữ và đồng bộ cục bộ để đảm bảo an
            toàn thông tin đời sống cư dân khu tập thể.
          </span>
        </div>
      </div>
    </OffCanvas>
  );
};
